"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { PRODUCTS } from "@/lib/products";
import { useCamera } from "@/hooks/useCamera";
import {
  createPinch,
  pinchRatio,
  createSwipe,
  createSpread,
  isOpenPalm,
  isOkSign,
  type OkRef,
} from "@/lib/pinch";
import { useBells } from "./Bells";
import { PART_MS } from "@/lib/tree-intro";
import { illuminate } from "./lights";
import type { Product } from "@/lib/products";
import { garmentURL, visionURL } from "@/lib/tree-assets";
import "./tree.css";

import { palmRotation, projectTree } from "@/lib/tree-rotation";
// Shared order for tree mounts, the thumbnail rail and swipe gestures.
const looks = PRODUCTS;

export type ViewerProps = {
  first: number;
  looks: Product[];
  stream: MediaStream | null;
  startCamera: () => Promise<MediaStream | null>;
  releaseCamera: () => void;
  cameraId: string;
  switchCamera: (id: string, signal: AbortSignal) => Promise<void>;
  gestures: boolean;
  stepRef: React.MutableRefObject<((step: number) => void) | null>;
  okRef: OkRef;
  soundButton: React.ReactNode;
  onPick: () => void;
  close: (keep?: boolean) => void;
};

type Props = {
  preview?: boolean;
  controls?: (busy: boolean) => React.ReactNode;
  modeDialog?: React.RefObject<HTMLDialogElement | null>;
  onHide?: () => void;
  hint: React.ReactNode;
  children?: React.ReactNode;
  renderMirror: (props: ViewerProps) => React.ReactNode;
};

// The offline container does not load camera code or the vision runtime.
const noop = () => {};
const useTreeSounds =
  process.env.NEXT_PUBLIC_TREE_PLATFORM === "mini"
    ? () => ({ button: null, rotateSound: noop, pickSound: noop })
    : useBells;
const useTreeCamera =
  process.env.NEXT_PUBLIC_TREE_PLATFORM === "mini"
    ? () => ({
        stream: null,
        startCamera: async () => null,
        stopCamera: noop,
        cameraId: "",
        switchCamera: async () => {},
      })
    : useCamera;

export function Tree({
  preview,
  controls,
  modeDialog,
  onHide,
  hint,
  children,
  renderMirror,
}: Props) {
  const { button: soundButton, rotateSound, pickSound } = useTreeSounds();
  const { stream, startCamera, stopCamera, cameraId, switchCamera } =
    useTreeCamera(true);
  const canvas = useRef<HTMLCanvasElement>(null),
    stage = useRef<HTMLDivElement>(null),
    video = useRef<HTMLVideoElement>(null);
  const motion = useRef({
    turn: 0,
    angle: 0,
    x: -999,
    y: -999,
    burst: -10000,
    replay: 0,
  });
  const [focus, setFocus] = useState(-1),
    [held, setHeld] = useState(-1),
    [selected, select] = useState(-1);
  const [gesture, setGesture] = useState(false),
    [loading, setLoading] = useState(false),
    [ready, setReady] = useState(false);
  const [taking, take] = useState(false);
  const [notice, setNotice] = useState("");
  const [twoHands, setTwoHands] = useState(false);
  const cursor = useRef<HTMLDivElement>(null);
  const busy = useRef(false),
    epoch = useRef(0);
  const playing = selected >= 0;
  const positions = useRef(projectTree(0));
  const [angle, setAngle] = useState(0);
  const cards = projectTree(angle);
  const degrees = ((Math.round((angle * 180) / Math.PI) % 360) + 360) % 360;
  const grabbing = useRef(false);

  const mirrorOK = useRef<OkRef["current"]>(null);
  const mirrorStep = useRef<((step: number) => void) | null>(null);
  const drag = useRef<{ x: number; turn: number; dragged: boolean } | null>(
    null,
  );
  const dragEnd = useRef(-Infinity);
  function replayTree() {
    if (
      busy.current ||
      grabbing.current ||
      drag.current ||
      stage.current?.dataset.lit !== "done" ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    highlight(-1);
    motion.current.turn = motion.current.angle;
    motion.current.replay = performance.now() + PART_MS;
  }
  function rotate(step: number) {
    if (busy.current || grabbing.current) return;
    highlight(-1);
    motion.current.turn -= (step * Math.PI) / 3;
  }
  const hovering = useRef(false);
  useEffect(() => {
    const cleanup = illuminate(
      canvas.current!,
      stage.current!,
      motion.current,
      (next) => {
        if (!busy.current) rotateSound(next);
        positions.current = projectTree(next);
        setAngle(next);
      },
    );
    return () => {
      epoch.current++;
      cleanup();
      stopCamera();
    };
  }, [stopCamera, rotateSound]);

  function highlight(i: number) {
    setFocus(i);
    motion.current.x = i < 0 ? -999 : positions.current[i].x * 10;
    motion.current.y = i < 0 ? -999 : positions.current[i].y * 10;
  }
  const releaseCamera = useCallback(() => {
    stopCamera();
    setGesture(false);
    setReady(false);
    setTwoHands(false);
  }, [stopCamera]);

  function close(keep = false) {
    drag.current = null;
    stage.current?.style.removeProperty("--dx");
    stage.current?.style.removeProperty("--dy");
    epoch.current++;
    busy.current = false;
    grabbing.current = false;
    take(false);
    hovering.current = false;
    setTwoHands(false);
    if (!keep) releaseCamera();

    setLoading(false);
    highlight(-1);
    setHeld(-1);
    select(-1);
  }
  async function enable() {
    const run = ++epoch.current;
    setLoading(true);
    setNotice("");
    const s = await startCamera();
    if (run !== epoch.current) return;
    setLoading(false);
    if (s) {
      setGesture(true);
      setNotice("");
    } else {
      setNotice(
        preview
          ? "相机未开启，仍可滑动转树、点选卡片。"
          : "真人试穿需要摄像头，请允许浏览器访问。",
      );
    }
  }
  async function choose(i: number) {
    if (busy.current || modeDialog?.current?.open) return;
    if (loading) {
      setNotice("正在等待摄像头授权，允许后即可试穿。");
      return;
    }
    motion.current.turn = motion.current.angle;
    const run = ++epoch.current;
    busy.current = true;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    pickSound();
    take(true);
    setHeld(i);
    setFocus(i);
    setNotice("");
    const area = stage.current!;
    const card = area.querySelectorAll(".print")[i].getBoundingClientRect();
    const box = area.getBoundingClientRect();
    const x = card.left + card.width / 2,
      y = card.top + card.height / 2;
    motion.current.x = ((x - box.left) * 1000) / box.width;
    motion.current.y = ((y - box.top) * 1000) / box.height;
    if (!reduced) {
      area
        .closest(".noel")!
        .querySelectorAll(".comet")
        .forEach((light, n) => {
          light.animate?.(
            [
              {
                transform: "translate(" + x + "px," + y + "px) scale(.1)",
                opacity: 0,
              },
              {
                transform: "translate(" + x + "px," + y + "px) scale(1)",
                opacity: 1,
                offset: 0.25,
              },
              {
                transform:
                  "translate(" +
                  (x * 0.5 + innerWidth * 0.25) +
                  "px," +
                  ((y + innerHeight * 0.5) * 0.5 - 90 + n * 6) +
                  "px)",
                opacity: 1,
                offset: 0.64,
              },
              {
                transform:
                  "translate(50vw,50dvh) scale(" + (n === 0 ? 8 : 0.25) + ")",
                opacity: 0,
              },
            ],
            { duration: 360, delay: n * 6, easing: "ease-in-out" },
          );
        });
    }
    motion.current.burst = performance.now();
    const [s] = await Promise.all([
      stream || (preview ? null : startCamera()),
      new Promise((r) => setTimeout(r, reduced ? 0 : 220)),
    ]);
    if (run !== epoch.current) return;
    if (!s && !preview) {
      close();
      setNotice("试穿需要摄像头，请允许浏览器访问后再选。");
      return;
    }
    select(i);
  }

  useEffect(
    process.env.NEXT_PUBLIC_TREE_PLATFORM === "mini"
      ? noop
      : () => {
          if (!gesture || !stream) return;
          const feed = video.current!;
          feed.srcObject = stream;
          const pinch = createPinch(),
            swipe = createSwipe(),
            spread = createSpread(),
            turn = palmRotation();
          let dead = false,
            frame = 0,
            last = -100,
            prev = -1,
            sx = 0.5,
            sy = 0.5;
          // At full-body distance a palm can occupy less than 10% of the wide frame.
          // When tracking is lost, also search a square around the upper torso.
          const crop = document.createElement("canvas");
          crop.width = crop.height = 512;
          const cropContext = crop.getContext("2d")!;
          let zoom = false,
            lastWide = -Infinity,
            pairLastSeen = -Infinity,
            paired = false;
          let detector:
            | import("@mediapipe/tasks-vision").HandLandmarker
            | undefined;
          function failed() {
            if (dead) return;
            if (busy.current) {
              setGesture(false);
              setReady(false);
              setNotice(
                process.env.NEXT_PUBLIC_TREE_PLATFORM
                  ? "手势暂不可用，仍可滑动转树、点选卡片。"
                  : "手势不可用，请确认已运行 pnpm setup:vision。",
              );
              return;
            }
            close();
            setNotice(
              process.env.NEXT_PUBLIC_TREE_PLATFORM
                ? "手势暂不可用，仍可滑动转树、点选卡片。"
                : "手势不可用，请确认已运行 pnpm setup:vision。",
            );
          }
          function tick(t: number) {
            if (dead) return;
            frame = requestAnimationFrame(tick);
            if (
              t - last < 55 ||
              feed.readyState < 2 ||
              feed.currentTime === prev
            )
              return;
            last = t;
            prev = feed.currentTime;
            try {
              const w = feed.videoWidth,
                h = feed.videoHeight;
              const side = Math.min(w, h * 0.94);
              const left = (w - side) / 2,
                top = (h - side) / 2;
              if (zoom)
                cropContext.drawImage(
                  feed,
                  left,
                  top,
                  side,
                  side,
                  0,
                  0,
                  crop.width,
                  crop.height,
                );
              const detected = detector!.detectForVideo(
                zoom ? crop : feed,
                t,
              ).landmarks;
              const hands = zoom
                ? detected.map((points) =>
                    points.map(({ x, y }) => ({
                      x: (left + x * side) / w,
                      y: (top + y * side) / h,
                    })),
                  )
                : detected;
              const hand = hands[0];
              // A palm can stay inside the central crop while the other moves out.
              // Recheck the full frame before treating this as a one-hand gesture.
              if (!zoom) lastWide = t;
              if (!hand) zoom = !zoom;
              else if (
                zoom &&
                !busy.current &&
                ((hands.length === 1 && t - lastWide > 250) ||
                  detected.some(
                    (points) => points[9].x < 0.12 || points[9].x > 0.88,
                  ))
              )
                zoom = false;
              const dot = cursor.current!;
              const settled = stage.current?.dataset.lit === "done";
              const canSpread = !busy.current && !drag.current && settled;
              if (!canSpread) {
                spread.reset();
                pairLastSeen = -Infinity;
              } else {
                // Wrist and knuckles stay visible even when fingertips overlap.
                const palms = hands.map(
                  (p) => (p[0].x + p[5].x + p[9].x + p[17].x) / 4,
                );
                if (palms.length === 2) {
                  pairLastSeen = t;
                  if (grabbing.current) {
                    grabbing.current = false;
                    stage.current?.style.removeProperty("--dx");
                    stage.current?.style.removeProperty("--dy");
                  }
                }
                if (spread.update(palms, t)) replayTree();
              }
              // Keep a briefly occluded palm from turning the tree mid-replay.
              const pairActive = canSpread && t - pairLastSeen < 480;
              if (paired !== pairActive) {
                paired = pairActive;
                setTwoHands(paired);
              }
              if (!busy.current && (!settled || pairActive)) {
                pinch.reset();
                turn.reset();
                dot.style.opacity = "0";
                if (hovering.current) {
                  hovering.current = false;
                  highlight(-1);
                  setHeld(-1);
                }
                return;
              }
              const ok = busy.current && !!hand && isOkSign(hand, w / h);
              if (busy.current) {
                mirrorOK.current?.(ok, t);
                const dialog = feed.closest(".noel")?.querySelector(".mirror");
                if (dialog)
                  dialog.toggleAttribute(
                    "data-hand",
                    hands.length === 1 &&
                      !ok &&
                      pinchRatio(hand, w / h) > 0.58 &&
                      isOpenPalm(hand),
                  );
              }
              if (!hand) {
                pinch.reset();
                swipe.miss(t);
                turn.reset();
                grabbing.current = false;
                dot.style.opacity = "0";
                if (hovering.current && !busy.current) {
                  highlight(-1);
                  setHeld(-1);
                  hovering.current = false;
                }
                return;
              }
              const ratio = pinchRatio(
                hand,
                feed.videoWidth / feed.videoHeight,
              );
              const palm = 1 - (hand[5].x + hand[17].x) / 2;
              const open = ratio > 0.58 && isOpenPalm(hand);
              if (busy.current) {
                dot.style.opacity = "0";
                pinch.reset();
                turn.reset();
                if (ok || !mirrorStep.current) {
                  swipe.reset();
                  return;
                }
                const step = swipe.update(
                  1 - (hand[0].x + hand[5].x + hand[9].x + hand[17].x) / 4,
                  open && hands.length === 1,
                  t,
                  (hand[0].y + hand[5].y + hand[9].y + hand[17].y) / 4,
                );
                if (step) mirrorStep.current(step);
                return;
              }
              swipe.reset();
              const delta = turn.move(
                palm,
                open && !grabbing.current && !drag.current,
              );
              if (delta) {
                motion.current.turn += delta;
                highlight(-1);
                pinch.reset();
              }
              if (
                delta ||
                drag.current ||
                Math.abs(motion.current.turn - motion.current.angle) > 0.05
              ) {
                dot.style.opacity = "0";
                return;
              }
              hovering.current = true;
              sx += ((0.5 - hand[8].x) * 1.65 + 0.5 - sx) * 0.52;
              sy += ((hand[8].y - 0.42) * 1.22 + 0.5 - sy) * 0.52;
              dot.style.cssText =
                "left:" + sx * 100 + "%;top:" + sy * 100 + "%;opacity:1";
              let nearest = -1,
                distance = 12;
              positions.current.forEach(({ x, y, visible }, i) => {
                if (!visible) return;
                const d = Math.hypot(x - 100 * sx, y - 100 * sy);
                if (d < distance) {
                  distance = d;
                  nearest = i;
                }
              });
              const state = pinch.update(ratio, nearest, t);

              grabbing.current = state.held >= 0;
              if (grabbing.current) motion.current.turn = motion.current.angle;
              highlight(state.focus);
              setHeld(state.held);
              const area = stage.current!;
              if (state.held >= 0) {
                const { x: cx, y: cy } = positions.current[state.held];
                const step = area.clientWidth / 1.95;
                area.style.setProperty(
                  "--dx",
                  (0.5 + (sx - 0.5) * 0.4 - cx / 100) * step + "px",
                );
                area.style.setProperty(
                  "--dy",
                  (0.5 + (sy - 0.5) * 0.4 - cy / 100) * step + "px",
                );
                motion.current.x = sx * 1000;
                motion.current.y = sy * 1000;
              } else if (state.pick < 0) {
                area.style.removeProperty("--dx");
                area.style.removeProperty("--dy");
              }
              if (state.pick >= 0) void choose(state.pick);
            } catch {
              failed();
            }
          }
          async function init() {
            const { HandLandmarker, visionFiles } = await import(
              "@/lib/vision-files"
            );
            const engine = await visionFiles();
            if (dead) return;
            detector = await HandLandmarker.createFromOptions(engine, {
              minHandDetectionConfidence: 0.4,
              minTrackingConfidence: 0.4,
              minHandPresenceConfidence: 0.4,
              baseOptions: {
                modelAssetPath: visionURL("hand_landmarker.task"),
              },
              runningMode: "VIDEO",
              numHands: 2,
            });
            if (dead) {
              detector.close();
              return;
            }
            setReady(true);
            frame = requestAnimationFrame(tick);
          }
          init().catch(failed);
          return () => {
            dead = true;
            cancelAnimationFrame(frame);
            detector?.close();
            feed.srcObject = null;
          };
        },
    [gesture, stream],
  );

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (modeDialog?.current?.open || e.target instanceof HTMLSelectElement)
        return;
      if (e.key === "Escape") close();
      if (
        e.key.toLowerCase() === "r" &&
        !e.repeat &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey
      )
        replayTree();
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        const step = e.key === "ArrowLeft" ? -1 : 1;
        if (mirrorStep.current) mirrorStep.current(step);
        else rotate(-step);
      }
    };
    const hide = (event: Event) => {
      if (document.hidden || event.type === "pagehide") {
        close();
        onHide?.();
        modeDialog?.current?.close();
      }
    };
    document.addEventListener("keydown", key);
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", hide);
    return () => {
      document.removeEventListener("keydown", key);
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", hide);
    };
  }, [stopCamera]);

  return (
    <main className="noel">
      {Array.from({ length: 12 }, (_, i) => (
        <i className="comet" key={i} />
      ))}
      <canvas ref={canvas} aria-hidden="true" />
      <header inert={playing}>
        <strong>
          The Christmas Edit<span>.</span>
        </strong>
        {!playing && soundButton}
      </header>
      <div className="noel-body" inert={playing}>
        <section className="invitation">
          <div className="edition">
            <i /> HOLIDAY COLLECTION　 /　 2026
          </div>
          <h1>
            Merry
            <br />
            <em>Christmas</em>
          </h1>
          <h2>{focus < 0 ? "今晚，穿成哪一种你？" : looks[focus].name}</h2>
          <p role="status">
            {notice ||
              (held >= 0
                ? busy.current
                  ? preview
                    ? "正在拆开礼物…"
                    : "正在打开试衣镜…"
                  : "松开手指，进入试衣镜"
                : gesture
                  ? ready
                    ? twoHands
                      ? "已识别双手 · 向两侧拨开"
                      : "单手转树 · 捏住松开选衣 · 双手拨开重播"
                    : "正在加载手势识别…"
                  : preview
                    ? "左右滑动转树，点卡片看穿搭。"
                    : "左右滑动转树，点卡片试穿。")}
          </p>
          <div className="hand-controls">
            {preview && (
              <button
                className="enable-hand lucky"
                disabled={loading || taking}
                onClick={() => choose(Math.floor(Math.random() * looks.length))}
              >
                <span aria-hidden="true">✦</span> 抽一套穿搭
              </button>
            )}
            {process.env.NEXT_PUBLIC_TREE_PLATFORM !== "mini" && (
              <button
                className={preview ? "mode-toggle" : "enable-hand"}
                disabled={loading || taking}
                onClick={gesture ? () => close() : enable}
              >
                {!preview && (
                  <svg
                    width="22"
                    height="22"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M7 13V5a1.5 1.5 0 0 1 3 0v6-8a1.5 1.5 0 0 1 3 0v8-6a1.5 1.5 0 0 1 3 0v7-4a1.5 1.5 0 0 1 3 0v7c0 7-9 9-13 3l-3-5c-1-2 1-3 2-2l2 2Z" />
                  </svg>
                )}
                {gesture
                  ? "关闭手势"
                  : loading
                    ? "等待摄像头授权"
                    : "开启手势选衣"}
                {!preview && <span aria-hidden="true">↗</span>}
              </button>
            )}
            {controls?.(loading || taking)}
          </div>
          {hint}
          {gesture && (
            <video
              className="hand-feed"
              aria-hidden="true"
              ref={video}
              autoPlay
              muted
              playsInline
            />
          )}
        </section>
        <div
          className="pine"
          ref={stage}
          onPointerDown={(e) => {
            if (
              !e.isPrimary ||
              busy.current ||
              grabbing.current ||
              (e.target as Element).closest("nav")
            )
              return;
            drag.current = {
              x: e.clientX,
              turn: motion.current.angle,
              dragged: false,
            };
          }}
          onPointerMove={(e) => {
            const d = drag.current;
            if (!d || !e.isPrimary) return;
            const dx = e.clientX - d.x;
            if (!d.dragged && Math.abs(dx) < 6) return;
            if (!d.dragged) {
              e.currentTarget.setPointerCapture(e.pointerId);
              d.dragged = true;
              highlight(-1);
            }
            motion.current.turn =
              d.turn + (dx / e.currentTarget.clientWidth) * Math.PI * 2;
          }}
          onPointerCancel={() => {
            drag.current = null;
          }}
          onPointerUp={() => {
            if (drag.current?.dragged) dragEnd.current = performance.now();
            drag.current = null;
          }}
        >
          <nav className="turn-tree" aria-label="旋转圣诞树">
            <button aria-label="向左转树" onClick={() => rotate(1)}>
              ←
            </button>
            <span>
              {degrees}°　·　{looks.length} 套
            </span>
            <button aria-label="向右转树" onClick={() => rotate(-1)}>
              →
            </button>
          </nav>
          {looks.map((p, i) => (
            <button
              key={p.id}
              inert={!cards[i].visible}
              aria-label={(preview ? "查看" : "试穿") + p.name}
              style={{
                left: cards[i].x.toFixed(3) + "%",
                top: cards[i].y.toFixed(3) + "%",
                rotate: cards[i].tilt + "deg",
                opacity: focus === i ? 1 : Number(cards[i].alpha.toFixed(3)),
                zIndex: focus === i ? 40 : Math.round(12 + 10 * cards[i].depth),
                scale:
                  focus === i ? undefined : Number(cards[i].scale.toFixed(3)),
                animationDelay: ((i % 6) * 0.084).toFixed(3) + "s",
              }}
              className={
                "print" +
                (cards[i].x < 50 ? " left-side" : "") +
                (focus === i ? " lit" : "") +
                (held === i ? " held" : "") +
                (taking && held === i ? " taken" : "") +
                (held >= 0 && held !== i ? " dim" : "")
              }
              onPointerEnter={() => {
                if (!gesture && !busy.current && !drag.current) highlight(i);
              }}
              onPointerLeave={() => {
                if (!gesture && !busy.current) highlight(-1);
              }}
              onFocus={() => {
                if (!busy.current) highlight(i);
              }}
              onBlur={() => {
                if (!busy.current) highlight(-1);
              }}
              onClick={() => {
                if (performance.now() - dragEnd.current > 350) void choose(i);
              }}
            >
              <span>
                <img draggable={false} src={garmentURL(p.id)} alt={p.name} />
              </span>
              <em
                className={p.caption.length > 10 ? "long-caption" : undefined}
              >
                {p.caption}
              </em>
            </button>
          ))}

          {gesture && <div className="fingertip" ref={cursor} />}
        </div>
      </div>
      {children}
      {playing &&
        renderMirror({
          cameraId,
          switchCamera,
          stream,
          startCamera,
          releaseCamera,
          first: selected,
          looks,
          stepRef: mirrorStep,
          okRef: mirrorOK,
          soundButton,
          onPick: pickSound,
          gestures: gesture && ready,
          close,
        })}
    </main>
  );
}
