import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { verifiedUpdate } from "../scripts/setup-vision.mjs";

const model = Buffer.from("model bytes");
const checksum = createHash("sha256").update(model).digest("hex");

test("a matching model needs no network or disk update", async () => {
  const update = await verifiedUpdate(model, checksum, () => assert.fail("cache miss"));
  assert.equal(update, null);
});

test("missing and corrupt models get replaced with verified bytes", async () => {
  for (const existing of [null, Buffer.from("incomplete")]) {
    const update = await verifiedUpdate(existing, checksum, async () => model);
    assert.deepEqual(update, model);
  }
});

test("a failed download or a bad checksum returns no replacement", async () => {
  const existing = Buffer.from("old version");
  await assert.rejects(
    verifiedUpdate(existing, checksum, async () => Buffer.from("<!doctype html>")),
    /SHA-256/,
  );
  await assert.rejects(
    verifiedUpdate(existing, checksum, async () => { throw new Error("offline"); }),
    /offline/,
  );
});
