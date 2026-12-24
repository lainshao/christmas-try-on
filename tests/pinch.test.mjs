import test from "node:test";
import assert from "node:assert/strict";
import { createPinch } from "../lib/pinch.ts";
test("release selects the aimed photo once, even if thumb moves to a neighbour", () => {
  const { update } = createPinch();
  update(0.9, 2, 0);
  update(0.8, 2, 130);
  assert.equal(update(0.2, 3, 170).held, 2);
  assert.equal(update(0.7, 3, 390).pick, -1);
  assert.equal(update(0.7, 3, 470).pick, 2);
  assert.equal(update(0.7, 3, 550).pick, -1);
});
test("missing hand, brief pinch or starting closed cannot select", () => {
  const { update, reset } = createPinch();
  assert.equal(update(0.2, 3, 0).held, -1);
  update(0.8, 3, 100);
  update(0.8, 3, 250);
  update(0.2, 3, 310);
  update(0.7, 3, 350);
  assert.equal(update(0.7, 3, 430).pick, -1);
  update(0.9, 2, 600);
  update(0.9, 2, 750);
  update(0.1, 2, 800);
  reset();
  update(0.9, 2, 1100);
  assert.equal(update(0.9, 2, 1300).pick, -1);
});

import { createSwipe, dragStep } from "../lib/pinch.ts";
test("palm swipe advances once, ignores the return and allows reverse", () => {
  const { update } = createSwipe();
  assert.equal(update(0.8, true, 0), 0);
  assert.equal(update(0.5, true, 180), 1);
  assert.equal(update(0.85, true, 300), 0);
  assert.equal(update(0.2, true, 1200), 0);
  assert.equal(update(0.5, true, 1400), -1);
});
test("pointing or losing the hand does not swipe", () => {
  const { update } = createSwipe();
  update(0.2, true, 10);
  update(0.3, false, 120);
  assert.equal(update(0.7, true, 280), 0);
  assert.equal(update(0.4, true, 1100), 0);
});
test("deliberate swipes after a pause survive one dropped detection", () => {
  const swipe = createSwipe();
  for (let i = 0; i < 580; i += 60)
    assert.equal(swipe.update(0.52, true, i), 0);
  swipe.miss(600);
  assert.equal(swipe.update(0.32, true, 670), 1);
  assert.equal(swipe.update(0.51, true, 820), 0);
  assert.equal(swipe.update(0.4, true, 1500), 0);
  assert.equal(swipe.update(0.61, true, 1700), -1);
  swipe.update(0.5, true, 2800);
  swipe.miss(3110);
  assert.equal(swipe.update(0.72, true, 3180), 0);
});

import { createOkHold, isOkSign } from "../lib/pinch.ts";
test("OK requires joined fingertips and three extended fingers on either hand", () => {
  const hand = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.5 }));
  hand[0].y = 0.8;
  hand[5].x = 0.4;
  hand[17].x = 0.6;
  hand[4].x = 0.36;
  hand[8].x = 0.37;
  for (const tip of [12, 16, 20]) hand[tip].y = 0.23;
  assert.ok(isOkSign(hand, 16 / 9));
  assert.ok(
    isOkSign(
      hand.map(({ x, y }) => ({ x: 1 - x, y })),
      16 / 9,
    ),
  );
  hand[20].y = 0.63;
  assert.equal(isOkSign(hand, 16 / 9), false);
  hand[20].y = 0.23;
  hand[8].x = 0.54;
  assert.equal(isOkSign(hand, 16 / 9), false);
});
test("OK needs a continuous second, release or stalled camera resets it", () => {
  const hold = createOkHold();
  assert.equal(hold(true, 0), 0);
  assert.equal(hold(true, 200), 0.2);
  assert.equal(hold(false, 300), 0);
  assert.equal(hold(true, 400), 0);
  assert.equal(hold(true, 1600), 0);
  for (let t = 1700; t < 2600; t += 100) assert.ok(hold(true, t) < 1);
  assert.equal(hold(true, 2600), 1);
});

test("mirror ignores drift, diagonal hand lifts and small corrections", () => {
  for (const [x, y] of [
    [0.135, 0],
    [0.26, 0.3],
  ]) {
    const swipe = createSwipe();
    for (let n = 0; n < 6; n++)
      assert.equal(
        swipe.update(0.35 + (n * x) / 5, true, n * 65, 0.4 + (n * y) / 5),
        0,
      );
  }
  const slow = createSwipe();
  for (let n = 0; n < 21; n++)
    assert.equal(slow.update(0.22 + n * 0.015, true, n * 65, 0.45), 0);
});

test("one deliberate sweep and a slow return only change one look", () => {
  const swipe = createSwipe();
  const moves = [
    0.72, 0.65, 0.58, 0.49, 0.43, 0.4, 0.38, 0.39, 0.4, 0.42, 0.46, 0.52, 0.6,
    0.67, 0.72, 0.73,
  ];
  const steps = moves.map((x, i) => swipe.update(x, true, i * 95, 0.44));
  assert.deepEqual(steps.filter(Boolean), [1]);
});

test("mouse or touch needs an intentional horizontal drag", () => {
  assert.equal(dragStep(-48, 5, 850), 0);
  assert.equal(dragStep(-130, 120, 850), 0);
  assert.equal(dragStep(-125, 15, 850), 1);
  assert.equal(dragStep(72, 12, 385), -1);
});
