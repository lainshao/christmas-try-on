import assert from "node:assert/strict";
import { test } from "node:test";
import { PRODUCTS } from "../lib/products.ts";
import { bundle, checkFiles } from "../scripts/build-demo.mjs";

for (const target of ["web", "mini"]) {
  test(
    target + " includes only public assets, with no billing path",
    async () => {
      const { scripts, files, html, inputs } = await bundle(target);
      assert.doesNotMatch(
        inputs.join("\n"),
        /tryiton|LiveCheck|\/api\/|tree\/Mirror\./i,
      );
      assert.doesNotMatch(
        scripts,
        /\/api\/|tryiton|\.env\.local|API_KEY|pnpm setup|云端试穿/i,
      );
      assert.doesNotMatch(html, /<script(?! src=)|https?:|src="\//i);
      assert.equal(files.filter((x) => x.endsWith(".webp")).length, 17);
      for (const product of PRODUCTS) {
        assert.ok(files.includes(product.image.slice(1)));
      }
      if (target === "mini") {
        assert.doesNotMatch(
          scripts,
          /WebAssembly|AudioContext|\bfetch\(|getUserMedia|RTCPeerConnection|new Function\(|\beval\(/,
        );
        assert.doesNotMatch(
          inputs.join("\n"),
          /mediapipe|useCamera|LocalFitting/,
        );
        assert.ok(files.every((x) => x.endsWith(".webp")));
        assert.match(html, /connect-src 'none'/);
      } else {
        assert.match(html, /connect-src 'self'/);
        assert.match(scripts, /getUserMedia/);
        assert.ok(files.includes("hand/pose.task"));
        assert.ok(files.includes("hand/hand_landmarker.task"));
      }
    },
  );
}

test("do not ship stale files or incomplete demos", () => {
  const expected = ["app.js", "products/holly-skirt.webp", "index.html"];
  checkFiles(expected.toReversed(), expected);
  for (const extra of [
    ".env.local",
    "../config",
    "hand/pose.task",
    "assets/old.js.map",
  ])
    assert.throws(
      () => checkFiles([...expected, extra], expected),
      /Unexpected demo file/,
    );
  assert.throws(
    () => checkFiles(expected.slice(1), expected),
    /Missing demo file/,
  );
});
