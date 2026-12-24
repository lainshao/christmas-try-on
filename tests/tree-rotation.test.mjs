import test from "node:test";
import assert from "node:assert/strict";
import { palmRotation, projectTree } from "../lib/tree-rotation.ts";
test("rotation follows travel continuously, reverses and ignores jitter", () => {
  const hand = palmRotation();
  assert.equal(hand.move(0.4, true), 0);
  assert.equal(hand.move(0.406, true), 0);
  const small = hand.move(0.45, true),
    big = hand.move(0.65, true);
  assert.ok(small > 0 && Math.abs(big / small - 4) < 1e-6);
  assert.equal(hand.move(0.65, true), 0);
  assert.ok(hand.move(0.2, true) < 0);
  assert.equal(hand.move(0.6, false), 0);
  assert.equal(hand.move(0.7, true), 0);
  hand.reset();
  assert.equal(hand.move(0.1, true), 0);
});
test("all 17 looks come forward and a full turn restores the start", () => {
  const start = projectTree(0);
  assert.equal(start.length, 17);
  const turns = Array.from({ length: 72 }, (_, i) =>
    projectTree((i * Math.PI) / 36),
  );
  const end = projectTree(Math.PI * 2);
  for (let i = 0; i < 17; i++) {
    assert.equal(start[i].visible, i < 6);
    assert.ok(turns.some((cards) => cards[i].visible && cards[i].depth > 0.99));
    assert.ok(Math.abs(start[i].x - end[i].x) < 1e-6);
  }
  assert.ok(projectTree(0.1)[0].x > start[0].x);
});
