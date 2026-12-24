import { visionURL } from "@/lib/tree-assets";
import { frameReader } from "@/lib/camera-source";
import { useEffect, useRef, useState, type RefObject } from "react";

// Use the entire camera frame for the mirror. Pose landmarks are only needed
// for the optional local clothing overlay, not for video calls.
export function usePortrait(
  stream: MediaStream | null,
  remote: RefObject<HTMLVideoElement | null>,
  camera: RefObject<HTMLVideoElement | null>,
  active: boolean,
  started: boolean,
) {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [painted, setPainted] = useState(false);
  const [hint, setHint] = useState("正在打开本地取景…");
  const show = useRef(false);
  const live = useRef(false);
  useEffect(() => {
    show.current = active;
    live.current = started;
  }, [active, started]);
  useEffect(() => {
    if (!stream || error) return;
    // In full-frame mode the browser displays the video directly. Only
    // sample the local feed to guard the OK gesture and stop on absence.
    const local = camera.current ?? document.createElement("video");
    local.muted = true;
    local.playsInline = true;
    local.srcObject = stream;
    const hasImage = frameReader();
    const small = document.createElement("canvas");
    small.width = 320;
    small.height = 180;
    const input = small.getContext("2d")!;
    let segmenter: import("@mediapipe/tasks-vision").ImageSegmenter | undefined;
    let dead = false,
      frame = 0,
      last = 0,
      lastCheck = -1000,
      hits = 0;
    let lastSeen = 0,
      received = false;
    const fail = () => {
      if (!dead) setError("人像识别暂不可用，请刷新页面重试");
    };
    function segment(source: HTMLVideoElement) {
      input.drawImage(source, 0, 0, small.width, small.height);
      let seen = false;
      segmenter!.segment(small, (result) => {
        const confidence = result.confidenceMasks?.[0];
        if (!confidence) return;
        const mask = confidence.getAsFloat32Array();
        let count = 0;
        for (const value of mask) if (value > 0.5) count++;
        seen = usableMask(count, mask.length);
      });
      return seen;
    }
    function tick(now: number) {
      if (dead) return;
      frame = requestAnimationFrame(tick);
      if (now - last < 50) return;
      last = now;
      try {
        if (local.readyState < 2 || !local.videoWidth) {
          if (now - lastSeen > 5000)
            setError("没有收到摄像头画面，请重新开启摄像头");
          return;
        }
        // Keep the free preview visible until a usable edited frame arrives.
        // Once it does, local tracking must never overwrite the AI output.
        if (now - lastCheck >= (received ? 330 : hits >= 3 ? 160 : 55)) {
          lastCheck = now;
          const visible = hasImage(local);
          if (visible && segment(local)) {
            hits++;
            lastSeen = now;
            if (hits >= 3) setReady(true);
            setHint("取景就绪");
          } else {
            hits = 0;
            if (now - lastSeen > 450) {
              setReady(false);
              setHint(
                visible
                  ? "请正对镜头，稍微后退，让头和上半身入镜"
                  : "相机画面全黑，请检查电脑镜头或重新打开试衣镜",
              );
            }
            if (live.current && now - lastSeen > 5000) {
              setError("已离开画面，试穿已停止");
              return;
            }
          }
        }
        const video = remote.current;
        if (
          (show.current || received) &&
          video &&
          video.readyState >= 2 &&
          video.videoWidth
        ) {
          received = true;
          setPainted(true);
        }
      } catch {
        fail();
      }
    }
    const timeout = window.setTimeout(() => {
      if (!dead) setError("摄像头或人像模型加载超时，请重新开启摄像头");
    }, 15000);
    async function init() {
      await local.play();
      if (dead) return;
      const { ImageSegmenter, visionFiles } = await import(
        "@/lib/vision-files"
      );
      const files = await visionFiles();
      if (dead) return;
      segmenter = await ImageSegmenter.createFromOptions(files, {
        baseOptions: { modelAssetPath: visionURL("selfie-landscape.tflite") },
        runningMode: "IMAGE",
        outputConfidenceMasks: true,
        outputCategoryMask: false,
      });
      if (dead) {
        segmenter.close();
        return;
      }
      window.clearTimeout(timeout);
      lastSeen = performance.now();
      frame = requestAnimationFrame(tick);
    }
    void init().catch(fail);
    return () => {
      dead = true;
      window.clearTimeout(timeout);
      cancelAnimationFrame(frame);
      segmenter?.close();
      local.srcObject = null;
    };
  }, [stream, error, remote, camera]);
  return { ready, hint, painted, error };
}

export async function newPortraitDetector(
  runningMode: "VIDEO" | "IMAGE" = "IMAGE",
) {
  const { PoseLandmarker, visionFiles } = await import("@/lib/vision-files");
  const files = await visionFiles();

  return PoseLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: visionURL("pose.task") },
    runningMode,
    outputSegmentationMasks: true,
  });
}
function usableMask(pixels: number, total: number) {
  return total > 0 && pixels >= total * 0.01 && pixels <= total * 0.95;
}

export function paintPerson(
  output: CanvasRenderingContext2D,
  alpha: CanvasRenderingContext2D,
  confidence: import("@mediapipe/tasks-vision").MPMask,
  source: HTMLImageElement | HTMLVideoElement,
  fullWidth = false,
) {
  const mask = alpha.canvas;
  const w = confidence.width,
    h = confidence.height;
  const values = confidence.getAsFloat32Array();
  if (mask.width !== w || mask.height !== h) {
    mask.width = w;
    mask.height = h;
  }
  let n = 0;
  const layer = alpha.createImageData(w, h);
  for (let i = 0; i < values.length; i++) {
    const v = values[i];
    layer.data[i * 4 + 3] = Math.min(255, Math.max(0, (v - 0.22) * 470));
    if (v > 0.5) n++;
  }
  const width = output.canvas.width,
    height = output.canvas.height;
  if (!usableMask(n, w * h)) {
    return false;
  }
  output.clearRect(0, 0, width, height);
  alpha.putImageData(layer, 0, 0);
  output.save();
  const frameWidth =
    source instanceof HTMLVideoElement
      ? width
      : (height * source.naturalWidth) / source.naturalHeight;
  output.drawImage(source, (width - frameWidth) / 2, 0, frameWidth, height);
  output.globalCompositeOperation = "destination-in";
  output.filter = "blur(2px)";
  const mw =
    source instanceof HTMLVideoElement && !fullWidth ? height : frameWidth;
  output.drawImage(mask, (width - mw) / 2, 0, mw, height);
  output.restore();

  return true;
}
