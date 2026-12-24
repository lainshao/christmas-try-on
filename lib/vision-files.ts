import { visionURL } from "@/lib/tree-assets";
import { FilesetResolver } from "@mediapipe/tasks-vision";

export {
  HandLandmarker,
  ImageSegmenter,
  PoseLandmarker,
} from "@mediapipe/tasks-vision";

export async function visionFiles() {
  const files = await FilesetResolver.forVisionTasks(visionURL());
  return { ...files, assetLoaderPath: visionURL("vision-log.js") };
}
