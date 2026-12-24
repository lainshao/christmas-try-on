import test from "node:test";
import assert from "node:assert/strict";
import { treeIntro, opening, INTRO_END, PHOTO_START, TREE_START } from "../lib/tree-intro.ts";

test("the lights climb before the star shines and the photos appear", () => {
  const first = treeIntro(0);
  assert.equal(first.climb, 0);
  assert.equal(first.star, 0);
  assert.equal(first.photos, false);
  const rising = treeIntro(0.85);
  assert.ok(rising.climb > 0.25 && rising.climb < 0.75);
  assert.equal(rising.star, 0);
  const flash = treeIntro(1.85);
  assert.equal(flash.climb, 1);
  assert.ok(flash.flare > 0.5);
  assert.equal(flash.photos, false);
  assert.ok(treeIntro(2.1).photos);
});

test("reduced motion starts on the stable, fully lit tree", () => {
  const final = treeIntro(4);
  assert.deepEqual(treeIntro(0, true), final);
  assert.equal(final.climb, 1);
  assert.equal(final.star, 1);
  assert.equal(final.flare, 0);
  assert.equal(final.photos, true);
  assert.equal(final.done, true);
});

import { createSpread } from "../lib/pinch.ts";
test("spreading both palms triggers once, independent of hand order or one dropped frame", () => {
  const spread = createSpread();
  assert.equal(spread.update([0.42, 0.58], 0), false);
  assert.equal(spread.update([0.63, 0.37], 95), true);
  assert.equal(spread.update([0.66], 170), false);
  assert.equal(spread.update([0.29, 0.72], 235), false);
  assert.equal(spread.update([0.24, 0.76], 330), false);
  assert.equal(spread.update([0.42, 0.58], 450), false);
  assert.equal(spread.update([0.21, 0.79], 680), false);
  spread.update([0.38, 0.62], 4350);
  assert.equal(spread.update([0.23, 0.77], 4600), true);
});
test("single-hand rotation, parallel travel, a static wide pose and stale hands cannot replay", () => {
  const spread = createSpread();
  for (const [time, hands] of [
    [0, [0.5]],
    [120, [0.16]],
    [230, [0.16, 0.8]],
    [380, [0.12, 0.9]],
    [550, [0.42, 0.58]],
    [720, [0.2, 0.55]],
    [880, [0.2, 0.42]],
    [1560, [0.1, 0.82]],
  ])
    assert.equal(spread.update(hands, time), false);
});

test("a wider starting pose and a short outward pull at recording distance work", () => {
  for (const [start, end] of [
    [
      [0.31, 0.69],
      [0.23, 0.77],
    ],
    [
      [0.43, 0.57],
      [0.38, 0.62],
    ],
    [
      [0.32, 0.68],
      [0.29, 0.75],
    ],
  ]) {
    const spread = createSpread();
    assert.equal(spread.update(start, 0), false);
    assert.equal(spread.update(end, 175), true);
  }
});

test("a partly obscured palm can rejoin the same pull", () => {
  const spread = createSpread();
  spread.update([0.41, 0.59], 0);
  spread.update([0.66], 170);
  assert.equal(spread.update([0.32, 0.68], 385), true);
});

test("two palms following each other or just one moving do not trigger", () => {
  const spread = createSpread();
  for (const [t, p] of [
    [0, [0.38, 0.62]],
    [100, [0.3, 0.54]],
    [225, [0.2, 0.52]],
    [340, [0.18, 0.51]],
  ])
    assert.equal(spread.update(p, t), false);
});

test("lettering and cap clear before the tree lights up in place", () => {
  assert.equal(opening(0).title, 0);
  assert.equal(opening(2.2).title, 1);
  assert.equal(opening(0, true).title, 1);
  assert.equal(opening(TREE_START).climb, 0);
  assert.ok(opening(TREE_START + 0.7).climb > 0);
  const focus = opening(6.2);
  assert.equal(focus.star, 1);
  assert.equal(focus.settle, 0);
  assert.equal(focus.photos, false);
  assert.equal(opening(7.25).settle, 0);
  assert.equal(opening(7.71).photos, false);
  assert.ok(opening(PHOTO_START).settle > 0);
  assert.equal(opening(PHOTO_START).photos, true);
  assert.equal(opening(PHOTO_START + 1.04).done, false);
  assert.deepEqual(opening(0, true), opening(INTRO_END));
  assert.equal(opening(INTRO_END).settle, 1);
  assert.equal(opening(INTRO_END).done, true);
});
