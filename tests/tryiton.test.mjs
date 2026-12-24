import test from "node:test";
import assert from "node:assert/strict";
import { TryItOn } from "tryiton";
import { createFittingRoom, explainFailure } from "../lib/tryiton-server.ts";
import { PRODUCTS } from "../lib/products.ts";

function setup(replies) {
  const requests = [];
  const api = new TryItOn({
    apiKey: "local-test-only",
    fetch: async (url, options) => {
      requests.push({
        path: new URL(url).pathname,
        body: JSON.parse(options.body || "{}"),
      });
      const next = replies.shift();
      if (!next) throw new Error("unexpected request");
      return Response.json(next.body, { status: next.status || 200 });
    },
  });
  return { requests, room: createFittingRoom(api) };
}
const prepared = { body: { ok: true, garment: { id: "dress" } } };
const session = {
  body: { ok: true, session: { id: "session" }, clientSecret: "session-only" },
};
const dress = PRODUCTS.find((p) => p.action === "outfit");
test("TryItOn SDK prepares once and only starts on selection", async () => {
  const { requests, room } = setup([prepared, session]);
  const item = dress;
  assert.deepEqual(await Promise.all([room.prepare(item), room.prepare(item)]), ["dress", "dress"]);
  assert.equal(requests.length, 1);
  assert.equal(requests[0].body.garment_image, item.image);
  assert.equal(requests[0].body.subcategory, "dresses");
  assert.equal(requests[0].body.instructions, item.prompt);
  const start = await room.start(item, new AbortController().signal);
  assert.equal(start.clientSecret, "session-only");
  assert.equal(requests[1].body.garment_id, "dress");
  assert.deepEqual(requests[1].body.providers, ["vidu", "ikawn"]);
  assert.deepEqual(
    requests.map((r) => r.path),
    ["/api/v1/live/garments", "/api/v1/live/sessions"],
  );
});
test("dismissing while preparing never starts a session", async () => {
  const { requests, room } = setup([prepared]);
  const abort = new AbortController();
  const start = room.start(dress, abort.signal);
  abort.abort();
  await assert.rejects(start, { name: "AbortError" });
  assert.equal(requests.length, 1);
});
test("a failed garment can be retried and errors never contain the upstream message", async () => {
  const { room } = setup([
    {
      status: 403,
      body: { ok: false, error: { name: "Forbidden", message: "private" } },
    },
    prepared,
    { status: 402, body: { ok: false, error: { name: "OutOfCredits" } } },
  ]);
  await assert.rejects(room.prepare(dress), (e) => explainFailure(e) === "TryItOn 密钥无效或未获授权");
  assert.equal(await room.prepare(dress), "dress");
  await assert.rejects(
    room.start(dress, new AbortController().signal),
    (e) => explainFailure(e) === "TryItOn 可用积分不足",
  );
});

test("read-only live budget uses spendable credits and the current session cap", async () => {
  for (const [subscription, purchased, reserved, secondsPerCredit, total, session] of [
    [60, 0, 0, 5, 300, 180],
    [0, 50, 0, 5, 250, 180],
    [2, 0, 1, 5, 5, 0],
    [3, 2, 1, 3, 12, 12],
  ]) {
    const { requests, room } = setup([
      {
        body: {
          ok: true,
          enabled: true,
          minCredits: 2,
          secondsPerCredit,
          maxSeconds: 180,
        },
      },
      { body: { ok: true, credits: { subscription, purchased, reserved } } },
    ]);
    const budget = await room.budget();
    assert.equal(budget.totalSeconds, total);
    assert.equal(budget.sessionSeconds, session);
    assert.deepEqual(
      requests.map((r) => r.path),
      ["/api/v1/live/config", "/api/v1/credits"],
    );
  }
});

test("Complete looks use paired references and start with the outfit id", async () => {
  for (const [id, base, extra] of [
    ["noir-gown", "dresses", "gloves"],
    ["gold-skirt", "bottoms", "tops"],
    ["pine-suit", "bottoms", "tops"],
    ["spice-suit", "bottoms", "tops"],
    ["holly-skirt", "bottoms", "tops"],
  ]) {
    const { requests, room } = setup([
      prepared,
      { body: { ok: true, garment: { id: "second" } } },
      { body: { ok: true, outfit: { id: "combined" } } },
      session,
    ]);
    const item = PRODUCTS.find((p) => p.id === id);
    assert.equal(await room.prepare(item), "combined");
    assert.deepEqual(
      requests.slice(0, 2).map((r) => r.body.subcategory),
      [base, extra],
    );
    assert.equal(requests[0].body.garment_image, item.pair.baseImage);
    assert.equal(requests[1].body.garment_image, item.pair.image);
    assert.deepEqual(requests[2].body.garment_ids, ["dress", "second"]);
    assert.equal(requests[2].body.instructions, item.prompt);
    assert.doesNotMatch(item.prompt, /no gloves|skirt only|keep the current top/i);
    await room.start(item, new AbortController().signal);
    assert.equal(requests[3].body.garment_id, "combined");
  }
});
