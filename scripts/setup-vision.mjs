import { createHash, randomUUID } from "node:crypto";
import { realpathSync } from "node:fs";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";

const version = "0.10.32";
const runtime = join(import.meta.dirname, "../node_modules/@mediapipe/tasks-vision");
const destination = join(import.meta.dirname, "../public/hand");
const models = "https://storage.googleapis.com/mediapipe-models";
const assets = [
  {
    name: "hand_landmarker.task",
    url: `${models}/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task`,
    sha256: "fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1",
  },
  {
    name: "pose.task",
    url: `${models}/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task`,
    sha256: "59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a",
  },
  {
    name: "selfie-landscape.tflite",
    url: `${models}/image_segmenter/selfie_segmenter_landscape/float16/1/selfie_segmenter_landscape.tflite`,
    sha256: "490e9ea734313e0de10fa0cd9e3c6133e36ea4db2b7a49bde9ef019f72796b8e",
  },
  // The npm package declares Apache-2.0 but omits the upstream license file.
  {
    name: "LICENSE.txt",
    url: `https://raw.githubusercontent.com/google-ai-edge/mediapipe/v${version}/LICENSE`,
    sha256: "8707eef0533987efc5b155d64761eeb6e20793f50b9bd1a68dad1cf4719d0ed8",
  },
];

function digest(bytes) {
  return createHash("sha256").update(bytes).digest("hex");
}

export async function verifiedUpdate(existing, checksum, load) {
  if (existing && digest(existing) === checksum) return null;
  const bytes = await load();
  const actual = digest(bytes);
  if (actual !== checksum) {
    throw new Error(`SHA-256 mismatch: expected ${checksum}, got ${actual}`);
  }
  return bytes;
}

async function loadAsset({ name, url }) {
  if (process.env.VISION_ASSET_DIR) {
    return readFile(join(process.env.VISION_ASSET_DIR, name));
  }
  const response = await fetch(url, { signal: AbortSignal.timeout(60_000) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return Buffer.from(await response.arrayBuffer());
}

async function install(name, getUpdate) {
  const path = join(destination, name);
  const existing = await readFile(path).catch((error) => {
    if (error.code === "ENOENT") return null;
    throw error;
  });
  const update = await getUpdate(existing);
  if (update) {
    const temp = `${path}.${randomUUID()}.tmp`;
    await writeFile(temp, update, { flag: "wx" });
    await rename(temp, path);
  }
  console.log(`${update ? "Installed" : "Verified"} public/hand/${name}`);
}

async function setup() {
  await mkdir(destination, { recursive: true });
  try {
    const pkg = JSON.parse(await readFile(join(runtime, "package.json"), "utf8"));
    if (pkg.version !== version) throw new Error(`Found version ${pkg.version}`);
    for (const build of ["vision_wasm_internal", "vision_wasm_nosimd_internal"]) {
      for (const ext of ["js", "wasm"]) {
        const name = `${build}.${ext}`;
        const source = await readFile(join(runtime, "wasm", name));
        await install(name, (existing) => (existing?.equals(source) ? null : source));
      }
    }
  } catch (error) {
    throw new Error(
      `${error.message}\nRun pnpm install --frozen-lockfile for @mediapipe/tasks-vision@${version}.`,
    );
  }

  const results = await Promise.allSettled(
    assets.map((asset) =>
      install(asset.name, (existing) =>
        verifiedUpdate(existing, asset.sha256, () => loadAsset(asset)),
      ),
    ),
  );
  for (const [index, result] of results.entries()) {
    if (result.status === "fulfilled") continue;
    const { name, url } = assets[index];
    console.error(`${name}: ${result.reason.message}\nSource: ${url}`);
    process.exitCode = 1;
  }
  if (process.exitCode) {
    console.error(
      "Retry node scripts/setup-vision.mjs or set VISION_ASSET_DIR to a previously prepared public/hand directory for offline setup.",
    );
  }
}

if (process.argv[1] && realpathSync(process.argv[1]) === import.meta.filename) {
  setup().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
