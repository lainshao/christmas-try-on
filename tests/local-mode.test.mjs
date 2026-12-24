import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";

test("the sample setup has no keys, local paths or shared network binding", async () => {
  const manifest = JSON.parse(await readFile("package.json", "utf8"));
  for (const command of ["dev", "start"]) {
    assert.match(manifest.scripts[command], /--hostname 127\.0\.0\.1\b/);
  }
  const settings = await readFile("pnpm-workspace.yaml", "utf8");
  assert.doesNotMatch(settings, /storeDir|\/Users\/|\/home\//);
  const env = await readFile(".env.example", "utf8");
  assert.deepEqual(
    env.split("\n").filter((line) => line && !line.startsWith("#")),
    ["TRYITON_API_KEY="],
  );
});

test("only same-origin loopback pages can use the live JSON endpoint", async () => {
  const { isLocalRequest } = await import("../lib/local-request.ts");
  for (const host of ["127.0.0.1:3216", "localhost", "[::1]:3216"]) {
    const base = {
      host,
      origin: "http://" + host,
      "content-type": "application/json; charset=utf-8",
    };
    assert.ok(isLocalRequest(new Headers(base)));
    for (const changed of [
      { origin: "null" },
      { origin: "" },
      { origin: "http://example.org" },
      { host: "example.org", origin: "http://example.org" },
      { "content-type": "text/plain" },
      { "sec-fetch-site": "cross-site" },
    ])
      assert.equal(isLocalRequest(new Headers({ ...base, ...changed })), false);
  }
});

test("the garment loader rejects external references and paths outside the wardrobe", async () => {
  const { localGarmentImage } = await import("../lib/garment-image.ts");
  for (const path of [
    "https://example.org/outfit.jpg",
    "/products/../private.webp",
    "/products/bad.svg",
    "file:///input.jpg",
    "/products/temp.jpg?size=2",
  ]) {
    await assert.rejects(localGarmentImage(path), /Invalid garment path/);
  }
});

test("the default tree neither opens a camera automatically nor prepares cloud garments", async () => {
  const source = await readFile("app/tree/page.tsx", "utf8");
  assert.doesNotMatch(source, /autoStart|checkBudget\(|prepareLook\(/);
  assert.match(source, /\[cloud, setCloud\] = useState\(false\)/);
  assert.match(source, /service=\{cloud \? "tryiton" : "local"\}/);
});
