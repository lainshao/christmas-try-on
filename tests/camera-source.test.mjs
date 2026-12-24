import test from "node:test";
import assert from "node:assert/strict";
import {
  visibleFrame,
  connectCamera,
  openComputerCamera,
} from "../lib/camera-source.ts";

const black = new Uint8ClampedArray(32 * 18 * 4);
for (let i = 3; i < black.length; i += 4) black[i] = 255;
const picture = black.map((v, i) => (i % 4 === 3 ? v : 45));
test("opaque black and dark gray padding do not pass as a camera image", () => {
  assert.equal(visibleFrame(black), false);
  assert.equal(
    visibleFrame(black.map((v, i) => (i % 4 === 3 ? v : 23))),
    false,
  );
  assert.equal(visibleFrame(picture), true);
});

function fake(frames) {
  const view = {
    srcObject: null,
    readyState: 4,
    videoWidth: 1280,
    videoHeight: 720,
    currentTime: 0,
    play: async () => {},
  };
  let stopped = false;
  const track = {
    readyState: "live",
    stop() {
      stopped = true;
    },
  };
  const stream = { getTracks: () => [track], getVideoTracks: () => [track] };
  return {
    view,
    stream,
    stopped: () => stopped,
    read: () => {
      view.currentTime += 0.04;
      return frames.shift() ?? false;
    },
  };
}
test("waits through black startup frames to receive consecutive usable frames", async () => {
  const f = fake([false, true, false, true, true, true]);
  const result = await connectCamera(
    () => Promise.resolve(f.stream),
    f.view,
    new AbortController().signal,
    1200,
    f.read,
  );
  assert.equal(result, f.stream);
  assert.equal(f.stopped(), false);
  assert.ok(f.view.currentTime >= 0.23);
});
test("a camera that plays only black is released", async () => {
  const f = fake([]);
  await assert.rejects(
    connectCamera(
      () => Promise.resolve(f.stream),
      f.view,
      new AbortController().signal,
      180,
      f.read,
    ),
    /黑屏/,
  );
  assert.ok(f.stopped());
  assert.equal(f.view.srcObject, null);
});
test("cancelling a pending camera closes even a late stream", async () => {
  const f = fake([]);
  let deliver;
  const controller = new AbortController();
  const pending = connectCamera(
    () =>
      new Promise((resolve) => {
        deliver = resolve;
      }),
    f.view,
    controller.signal,
    2000,
    f.read,
  );
  controller.abort();
  await assert.rejects(pending, { name: "AbortError" });
  deliver(f.stream);
  await Promise.resolve();
  assert.ok(f.stopped());
});

function cameras(hidden) {
  const calls = [];
  return {
    calls,
    async enumerateDevices() {
      return ["Phone Camera", "MacBook Pro Camera (0000:0001)"].map(
        (label, i) => ({
          kind: "videoinput",
          deviceId: String(i),
          label: hidden ? "" : label,
        }),
      );
    },
    async getUserMedia({ video }) {
      hidden = false;
      const deviceId = video.deviceId?.exact ?? "0";
      calls.push(deviceId);
      return {
        getVideoTracks: () => [{ getSettings: () => ({ deviceId }) }],
        getTracks: () => [{ stop: () => calls.push("stop " + deviceId) }],
      };
    },
  };
}

test("selects the MacBook directly even when the phone is listed first", async () => {
  const media = cameras(false);
  await openComputerCamera(media, {});
  assert.deepEqual(media.calls, ["1"]);
});

test("checks labels again after first permission and releases the default camera", async () => {
  const media = cameras(true);
  await openComputerCamera(media, {});
  assert.deepEqual(media.calls, ["0", "stop 0", "1"]);
});

test("cancelling while waiting for camera permission releases a late default device", async () => {
  const request = new AbortController();
  const media = cameras(true);
  const original = media.getUserMedia.bind(media);
  media.getUserMedia = async (options) => {
    const stream = await original(options);
    request.abort();
    return stream;
  };
  await assert.rejects(openComputerCamera(media, {}, request.signal), {
    name: "AbortError",
  });
  assert.deepEqual(media.calls, ["0", "stop 0"]);
});

test("a frozen source frame is blanked before it can count as a one-second OK", async () => {
  const { frameGate } = await import("../lib/camera-source.ts");
  const update = frameGate();
  assert.equal(update(1, 20), "draw");
  assert.equal(update(1, 90), "skip");
  assert.equal(update(1, 430), "blank");
  assert.equal(update(1, 1100), "skip");
  assert.equal(update(2, 1101), "draw");
});
