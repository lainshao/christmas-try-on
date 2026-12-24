import { build } from "esbuild";
import {
  copyFile,
  mkdir,
  readdir,
  readFile,
  writeFile,
} from "node:fs/promises";
import { dirname, join, resolve, relative, sep } from "node:path";
import { createRequire } from "node:module";
import { PRODUCTS } from "../lib/products.ts";

const require = createRequire(import.meta.url);
const fromReactDom = createRequire(require.resolve("react-dom"));
const read = (path) => readFile(path, "utf8");
const vision = [
  "LICENSE.txt",
  "hand_landmarker.task",
  "pose.task",
  "vision-log.js",
  "vision_wasm_internal.js",
  "vision_wasm_internal.wasm",
  "vision_wasm_nosimd_internal.js",
  "vision_wasm_nosimd_internal.wasm",
];

export async function bundle(target) {
  if (!["mini", "web"].includes(target)) throw Error("Select web or mini");
  const mini = target === "mini";
  const licenses = await Promise.all([
    read("LICENSE"),
    ...["react", "react-dom", "scheduler"].map(
      async (pkg) =>
        pkg +
        "\n" +
        (await read(join(dirname(fromReactDom.resolve(pkg)), "LICENSE"))),
    ),
  ]);
  const { outputFiles, metafile } = await build({
    entryPoints: ["demo/entry.tsx"],
    outfile: "app.js",
    format: "iife",
    platform: "browser",
    target: mini ? ["es2017", "chrome61"] : ["es2020"],
    define: {
      "process.env.NODE_ENV": '"production"',
      "process.env.NEXT_PUBLIC_TREE_PLATFORM": JSON.stringify(target),
    },
    charset: "utf8",
    minify: true,
    bundle: true,
    write: false,
    metafile: true,
    legalComments: "inline",
    // Both modules only export functions. Drop their entire dependency graphs
    // when the corresponding branches are compiled out of the offline UI.
    plugins: mini
      ? [
          {
            name: "offline",
            setup(builder) {
              builder.onResolve(
                { filter: /^@\/(hooks\/useCamera|app\/tree\/LocalFitting)$/ },
                ({ path }) => ({
                  path: resolve(
                    path.slice(2) +
                      (path.endsWith("useCamera") ? ".ts" : ".tsx"),
                  ),
                  sideEffects: false,
                }),
              );
            },
          },
        ]
      : [],
    banner: { js: "/*!\n" + licenses.join("\n") + "\n*/" },
  });
  const scripts = outputFiles.find((f) => f.path.endsWith(".js")).text;
  const css = outputFiles.find((f) => f.path.endsWith(".css")).text;
  const inputs = Object.values(metafile.outputs).flatMap((output) =>
    Object.keys(output.inputs),
  );
  if (
    /tryiton|LiveCheck|\/api\/|tree\/Mirror\./i.test(inputs.join("\n")) ||
    /\/api\/|tryiton|API_KEY|\.env\.local|云端试穿|pnpm setup/i.test(scripts)
  )
    throw Error("Unexpected local server or provider code in demo");
  if (
    mini &&
    /WebAssembly|\bfetch\(|getUserMedia|RTCPeerConnection|new Function\(|\beval\(/.test(
      scripts,
    )
  )
    throw Error("Offline bundle contains an unsupported feature");
  const files = PRODUCTS.map((p) => p.image.slice(1));
  if (!files.every((f) => /^products\/[a-z0-9-]+\.webp$/.test(f)))
    throw Error("Non-public wardrobe asset");
  if (!mini) files.push(...vision.map((f) => "hand/" + f));
  const csp =
    "default-src 'none'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; base-uri 'none'; form-action 'none'; " +
    (mini
      ? "script-src 'self'; connect-src 'none'"
      : "script-src 'self' 'wasm-unsafe-eval'; media-src 'self' blob:; connect-src 'self'");
  const html = `<!DOCTYPE html>
<html lang="zh-CN"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<meta name="referrer" content="no-referrer">
<meta name="theme-color" content="#210f18">
<title>${mini ? "圣诞穿搭签" : "圣诞树试衣间"} · The Christmas Edit</title>
<meta name="description" content="转动圣诞树，抽一套节日穿搭，拆开一份圣诞祝福。">
<link rel="stylesheet" href="./app.css">
<script src="./app.js" defer></script>
</head><body class="${target}">
<div id="root"><div class="splash"><strong>✦ Merry Christmas</strong><p>圣诞树上藏着 17 份穿搭礼物</p><noscript>请开启 JavaScript 后重试</noscript></div></div>
</body></html>`;
  return { html, css, scripts, files, inputs };
}

export function checkFiles(actual, allowed, complete = true) {
  const seen = new Set(actual);
  const expected = new Set(allowed);
  for (const name of seen)
    if (!expected.has(name)) throw Error("Unexpected demo file: " + name);
  if (complete)
    for (const name of expected)
      if (!seen.has(name)) throw Error("Missing demo file: " + name);
}

async function inspectDirectory(dir, allowed, complete) {
  const actual = [];
  for (const entry of await readdir(dir, {
    recursive: true,
    withFileTypes: true,
  })) {
    if (entry.isDirectory()) continue;
    if (!entry.isFile()) throw Error("Expected regular files only");
    const path = relative(dir, join(entry.parentPath, entry.name))
      .split(sep)
      .join("/");
    actual.push(path);
  }
  checkFiles(actual, allowed, complete);
}

async function publishFiles(target) {
  const { html, css, scripts, files } = await bundle(target);
  const dir = join("out", target);
  const allowed = [...files, "app.js", "app.css", "index.html"];
  if (target === "web") allowed.push(".nojekyll", "NOTICE.txt");
  await mkdir(dir, { recursive: true });
  await inspectDirectory(dir, allowed, false);
  for (const path of files) {
    const dest = join(dir, path);
    await mkdir(dirname(dest), { recursive: true });
    await copyFile(join("public", path), dest);
  }
  await writeFile(join(dir, "app.css"), css);
  await writeFile(join(dir, "app.js"), scripts);
  if (target === "web") {
    await writeFile(join(dir, ".nojekyll"), "");
    await writeFile(
      join(dir, "NOTICE.txt"),
      "Christmas Try-On · lainshao / Decart AI\nMIT notices for the app, React, React DOM and Scheduler are in app.js.\nMediaPipe Tasks Vision 0.10.32, Hand Landmarker and Pose Landmarker Lite by Google. Apache License, Version 2.0, see hand/LICENSE.txt.\n",
    );
  }
  await writeFile(join(dir, "index.html"), html);
  await inspectDirectory(dir, allowed, true);
  console.log("Built", dir);
}

if (process.argv[1] && resolve(process.argv[1]) === import.meta.filename)
  await publishFiles(process.argv[2]);
