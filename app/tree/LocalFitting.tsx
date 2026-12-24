import { useEffect, useRef, useState } from "react";
import { paintPerson, newPortraitDetector } from "@/hooks/usePortrait";
import { dressPerson, garmentTexture } from "@/lib/draw-fit";
import { mapPose, type Joint } from "@/lib/local-fit";
import { Starlight } from "./Starlight";

type Props = {
  stream: MediaStream;
  id: string;
  replay: number;
  onUnavailable?: () => void;
};

export function LocalFitting({ stream, id, replay, onUnavailable }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const texture = useRef<Awaited<ReturnType<typeof garmentTexture>> | null>(
    null,
  );
  const [painted, setPainted] = useState("");
  const [hint, setHint] = useState("正在准备本地试衣镜…");
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    let cancelled = false;
    texture.current = null;
    setMissing(false);
    setPainted("");
    garmentTexture(id)
      .then((item) => {
        if (!cancelled) texture.current = item;
      })
      .catch(() => {
        if (!cancelled) setMissing(true);
      });
    return () => {
      cancelled = true;
      texture.current = null;
    };
  }, [id]);
  useEffect(() => {
    const output = canvas.current!.getContext("2d")!;
    const person = document.createElement("canvas");
    person.width = output.canvas.width;
    person.height = output.canvas.height;
    const cutout = person.getContext("2d")!;
    const mask = document.createElement("canvas").getContext("2d")!;
    const input = document.createElement("canvas");
    input.width = input.height = 384;
    const crop = input.getContext("2d")!;
    const video = document.createElement("video");
    video.playsInline = true;
    video.muted = true;
    video.srcObject = stream;
    let detector: Awaited<ReturnType<typeof newPortraitDetector>> | undefined;
    let dead = false,
      frame = 0,
      last = -100,
      seen = -1000,
      previous: Joint[] | undefined;
    const failed = () => {
      if (!dead) {
        setPainted("");
        if (onUnavailable) return onUnavailable();
        setHint(
          process.env.NEXT_PUBLIC_TREE_PLATFORM === "web"
            ? "试衣镜加载失败，请检查网络或换浏览器重试"
            : "请先运行 pnpm setup:vision，再刷新页面重试",
        );
      }
    };
    function tick(now: number) {
      if (dead) return;
      frame = requestAnimationFrame(tick);
      if (now - last < 40) return;
      last = now;
      if (video.readyState < 2 || !video.videoHeight) {
        if (now - seen > 400) {
          setPainted("");
          setHint("请检查摄像头权限");
        }
        return;
      }
      try {
        const edge = video.videoHeight;
        crop.drawImage(
          video,
          (video.videoWidth - edge) / 2,
          0,
          edge,
          edge,
          0,
          0,
          input.width,
          input.height,
        );
        detector!.detectForVideo(input, now, (r) => {
          const raw = r.landmarks[0],
            alpha = r.segmentationMasks?.[0];
          const outfit = texture.current;
          if (!outfit) {
            setHint("正在准备衣服…");
            return;
          }
          const absent = (message: string) => {
            if (now - seen < 260) return;
            previous = undefined;
            setPainted("");
            setHint(message);
          };
          if (
            !raw ||
            !alpha ||
            Math.min(raw[11].visibility, raw[12].visibility) < 0.5
          )
            return absent("请站到镜头中央，露出双肩");
          const mid = (raw[11].x + raw[12].x) / 2;
          if (
            mid < 0.18 ||
            mid > 0.82 ||
            raw[0].y < 0 ||
            Math.abs(raw[11].x - raw[12].x) < 0.08
          )
            return absent("请正对镜头，站到画面中央");
          if (raw[11].y > 0.73 || raw[12].y > 0.73)
            return absent("请往后站，让腰部入镜");
          if (!paintPerson(cutout, mask, alpha, video))
            return absent("请后退一步，让上半身入镜");
          previous = mapPose(raw, person.width, person.height, previous);
          dressPerson(output, person, previous, outfit);
          seen = now;
          setPainted(outfit.id);
        });
      } catch {
        cancelAnimationFrame(frame);
        failed();
      }
    }
    async function start() {
      await video.play();
      if (dead) return;
      detector = await newPortraitDetector("VIDEO");
      if (dead) {
        detector.close();
        return;
      }
      frame = requestAnimationFrame(tick);
    }
    const timeout = onUnavailable
      ? window.setTimeout(failed, 45000)
      : undefined;
    start()
      .catch(failed)
      .finally(() => window.clearTimeout(timeout));
    return () => {
      dead = true;
      window.clearTimeout(timeout);
      cancelAnimationFrame(frame);
      detector?.close();
      video.pause();
      video.srcObject = null;
    };
  }, [stream, onUnavailable]);
  const showing = painted === id && !missing;
  return (
    <>
      <canvas
        ref={canvas}
        width={1280}
        height={720}
        className={
          showing ? "portrait local-fit unveiling" : "portrait local-fit"
        }
        aria-label="本机实时试穿"
      />
      {!missing && <Starlight key={id + replay} ready={showing} />}
      <span role="status">
        {missing
          ? "衣服素材加载失败，请换一件"
          : showing
            ? "本地贴图 · 视频留在浏览器"
            : hint}
      </span>
    </>
  );
}
