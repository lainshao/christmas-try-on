import { FilesetResolver } from "@mediapipe/tasks-vision";

export {
  HandLandmarker,
  ImageSegmenter,
  PoseLandmarker,
} from "@mediapipe/tasks-vision";

export async function visionFiles() {
  const files = await FilesetResolver.forVisionTasks("/hand");
  return { ...files, assetLoaderPath: "/hand/vision-log.js" };
}
