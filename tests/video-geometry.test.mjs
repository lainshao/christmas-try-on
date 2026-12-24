import test from "node:test";
import assert from "node:assert/strict";
import { fitFrame } from "../lib/video-geometry.ts";

test("4:3 webcam frames keep their proportions in the model's wide frame", () => {
  const fitted = fitFrame(640, 480, 1088, 624);
  assert.equal(fitted.width / fitted.height, 640 / 480);
  assert.equal(fitted.height, 624);
  assert.equal(fitted.x, (1088 - fitted.width) / 2);
});

test("wide webcam frames remain centered without stretching", () => {
  const fitted = fitFrame(1280, 720, 1088, 624);
  assert.equal(fitted.width / fitted.height, 1280 / 720);
  assert.equal(fitted.width, 1088);
  assert.equal(fitted.y, (624 - fitted.height) / 2);
});
