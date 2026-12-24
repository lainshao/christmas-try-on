import test from "node:test";
import assert from "node:assert/strict";
import { connectLiveTryOn } from "tryiton-live";

for (const exit of ["return", "hidden"]) {
  test("an unfinished video connection closes on " + exit, async () => {
    const { liveVisibility } = await import("../lib/live-visibility.ts");
    const page = Object.assign(new EventTarget(), {
      visibilityState: "visible",
    });
    const { visibility, close } = liveVisibility(page);
    const events = [];
    const start = {
      session: { id: "fixture" },
      clientSecret: "mock",
      connection: { provider: "fake" },
      garment: { input: {} },
    };
    const camera = { getVideoTracks: () => [{ readyState: "live" }] };
    // Simulate an SDK connection that never delivers a first frame.
    void connectLiveTryOn(
      start,
      { camera },
      {
        pageEvents: null,
        visibility,
        connectMedia: () => {
          events.push("connecting");
          return {
            send() {},
            close() {
              events.push("closed");
            },
          };
        },
        api: {
          end: async ({ reason }) => {
            events.push(reason);
            return null;
          },
        },
      },
    );
    await new Promise((resolve) => setImmediate(resolve));
    assert.deepEqual(events, ["connecting"]);
    if (exit === "hidden") {
      page.visibilityState = "hidden";
      page.dispatchEvent(new Event("visibilitychange"));
    } else close();
    assert.deepEqual(events, ["connecting", "closed", "hidden"]);
    close();
    assert.equal(events.length, 3);
  });
}
