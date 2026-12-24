import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import test from "node:test";

test("MediaPipe reports successful CPU initialization as info and keeps failures visible", () => {
  const events = [];
  const console = {
    info: (message) => events.push(["info", message]),
    error: (message) => events.push(["error", message]),
  };
  const self = {};
  const loader = new URL("../public/hand/vision-log.js", import.meta.url);
  runInNewContext(readFileSync(loader, "utf8"), { self, console });
  // The two MediaPipe WASM builds use console.error for stderr by default.
  const stderr = self.Module?.printErr ?? console.error;
  const notice = "INFO: Created TensorFlow Lite XNNPACK delegate for CPU.";
  const failure =
    "ERROR: Failed to initialize TensorFlow Lite XNNPACK delegate for CPU.";
  stderr(notice);
  stderr(failure);
  assert.deepEqual(events, [
    ["info", notice],
    ["error", failure],
  ]);
});
