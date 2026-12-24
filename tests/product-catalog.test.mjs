import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PRODUCTS } from "../lib/products.ts";
import { patterns, pinRow } from "../lib/local-fit.ts";

test("each tree card has its own complete, local garment reference", async () => {
  assert.equal(PRODUCTS.length, 17);
  assert.equal(new Set(PRODUCTS.map((p) => p.id)).size, 17);
  assert.equal(new Set(PRODUCTS.map((p) => p.caption)).size, 17);
  const images = new Set();
  for (const item of PRODUCTS) {
    assert.ok(item.name && item.caption && item.prompt.length <= 1000);
    assert.equal(item.action === "look", Boolean(item.pair));
    const refs = [item.image];
    if (item.pair) refs.push(item.pair.baseImage, item.pair.image);
    for (const path of refs) {
      assert.match(path, /^\/products\/[a-z0-9-]+\.(webp|jpg)$/);
      const bytes = await readFile(new URL("../public" + path, import.meta.url));
      assert.ok(bytes.length > 0 && bytes.length <= 2_850_000, path);
      images.add(bytes.toString("base64"));
    }
  }
  assert.equal(images.size, 27, "17 cards and 10 distinct component images");
});

test("local fitting covers every card from neckline to hem without inverted rows", () => {
  const body = {
    shoulder: { x: 320, y: 80 },
    height: 144,
    width: 105,
    tilt: 0.05,
    drift: 4,
    leg: 1.2,
    sway: 8,
  };
  for (const { id } of PRODUCTS) {
    const pattern = patterns[id];
    assert.ok(pattern?.outline && pattern.rows.length >= 3, id);
    const pins = pattern.rows.map((row) => pinRow(row, body, pattern.floor));
    for (const [i, pin] of pins.entries()) {
      assert.ok(pin.y >= 0 && pin.y <= 400 && pin.scale > 0, id);
      if (i) assert.ok(pin.y > pins[i - 1].y && pin.top > pins[i - 1].top, id);
    }
  }
});
