# Third-party notices

## Source and illustrations

The project started from [Decart AI’s e-commerce example](https://github.com/DecartAI/tryon-examples/tree/074ee714a0ba7fba33a376782783b4f6fdf49951/examples/ecommerce). The [original MIT notice](https://github.com/DecartAI/tryon-examples/blob/074ee714a0ba7fba33a376782783b4f6fdf49951/LICENSE) is preserved in [LICENSE](LICENSE). See also [Decart’s dependency notices](https://github.com/DecartAI/tryon-examples/blob/074ee714a0ba7fba33a376782783b4f6fdf49951/THIRD_PARTY_NOTICES.md).

The [gesture tree concept](https://github.com/smile199705/yang-media-skill/tree/main/skills/threejs-gesture-christmas-tree) inspired the interaction. Its template is not bundled. The wardrobe illustrations are drawn by [this project’s rendering script](scripts/draw-wardrobe.mjs) and included under the project MIT license. The preview is a screenshot of this build. No retail product photography or camera captures are included.

## Separately installed components

The project license covers this repository’s contributions. Dependencies, models and services have their own terms.

- [MediaPipe Tasks Vision 0.10.32](https://www.npmjs.com/package/@mediapipe/tasks-vision/v/0.10.32) provides the browser runtime under [Apache-2.0](https://github.com/google-ai-edge/mediapipe/blob/v0.10.32/LICENSE). The [setup script](scripts/setup-vision.mjs) copies the installed runtime and saves its license locally. The script downloads model files from Google separately. Check the relevant model terms before distributing model files yourself.
- The models are [Hand Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker/web_js), [Pose Landmarker Lite](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker/web_js) and [Selfie Segmenter Landscape](https://ai.google.dev/edge/mediapipe/solutions/vision/image_segmenter). Their exact sources and checksums are in the setup script. None of the model files or WASM binaries are checked in.
- [TryItOn Node SDK](https://www.npmjs.com/package/tryiton/v/2.7.0) and [TryItOn Live](https://www.npmjs.com/package/tryiton-live/v/0.5.0) are installed under their MIT licenses. [The optional service](https://docs.tryiton.now/docs/guides/live-tryon-quickstart) requires an account and credits.
- [Next.js](https://github.com/vercel/next.js/blob/canary/license.md), [React](https://github.com/facebook/react/blob/main/LICENSE) and [Tailwind CSS](https://github.com/tailwindlabs/tailwindcss/blob/main/LICENSE) are MIT-licensed. Tailwind’s build tool uses [Lightning CSS](https://github.com/parcel-bundler/lightningcss/blob/master/LICENSE) under MPL-2.0. [Sharp](https://github.com/lovell/sharp) uses [libvips](https://github.com/libvips/libvips/blob/master/LICENSE) under LGPL-3.0-or-later when regenerating the sample artwork. Those binaries are installed separately by the package manager.

See [package.json](package.json) and [pnpm-lock.yaml](pnpm-lock.yaml) for the full dependency versions.

## Static demo distributions

The web demo includes the MediaPipe browser runtime, Hand Landmarker and Pose Landmarker Lite with the [upstream license](https://github.com/google-ai-edge/mediapipe/blob/v0.10.32/LICENSE) in `hand/LICENSE.txt`. See the [maintainer's model license clarification](https://github.com/google-ai-edge/mediapipe/issues/6355#issuecomment-5997480830). The offline mini edition omits the runtime and models. Both editions preserve the MIT notices for this project, React, React DOM and Scheduler inside the script. [esbuild](https://github.com/evanw/esbuild/blob/main/LICENSE.md) is a build-time tool.
