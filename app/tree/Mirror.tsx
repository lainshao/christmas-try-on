import { dragStep, type OkRef } from "@/lib/pinch";
import { useCallback, useEffect, useRef, useState } from "react";
import { usePortrait } from "@/hooks/usePortrait";
import { CameraPicker } from "./CameraPicker";
import { LiveCheck, type Budget } from "./LiveCheck";
import { LocalFitting } from "./LocalFitting";
import { Starlight } from "./Starlight";
import type { Product } from "@/lib/products";
import { useTryItOn } from "@/hooks/useTryItOn";
type Props = {
  stream: MediaStream;
  first: number;
  looks: Product[];
  close: () => void;
  gestures: boolean;
  cameraId?: string;
  switchCamera?: (id: string, signal: AbortSignal) => Promise<void>;
  service?: "local" | "tryiton";
  okRef?: OkRef;
  onPick?: () => void;
  soundButton?: React.ReactNode;
  stepRef: React.MutableRefObject<((step: number) => void) | null>;
};

export function Mirror({
  stream,
  first,
  looks,
  close,
  stepRef,
  okRef,
  onPick,
  soundButton,
  gestures,
  cameraId,
  switchCamera,
  service = "local",
}: Props) {
  const local = service === "local";
  const [budget, setBudget] = useState<Budget>();
  const [cameraOpen, setCameraOpen] = useState(false);
  const [confirmed, confirmLive] = useState(false);
  const begin = useCallback(() => confirmLive(true), []);
  const checking = !local && !confirmed;
  const [index, setIndex] = useState(first);
  const [frameFor, showFrame] = useState(-1);
  const result = useRef<HTMLVideoElement>(null);
  const camera = useRef<HTMLVideoElement>(null);
  const current = looks[index];
  // Browsing stays responsive while the renderer is busy. Send only the
  // latest selection once the previous switch has produced a video frame.
  const [initial, setInitial] = useState<number | null>(null);
  const [requested, requestLook] = useState(first);
  const active = frameFor === index && requested === index;
  const [stopped, setStopped] = useState(false);
  const { ready, hint, painted, error } = usePortrait(
    stopped || local ? null : stream,
    result,
    camera,
    active,
    initial !== null,
  );
  useEffect(() => {
    if (!checking && ready && initial === null && !error) {
      setInitial(index);
      requestLook(index);
    }
  }, [checking, ready, initial, index, error]);
  const live = !local && initial !== null && !error ? stream : null;
  const engine = useTryItOn(live, looks, initial ?? first, requested, result);
  const { sent, fail, seconds } = engine;
  const failure = engine.failure || error;
  useEffect(() => {
    if (failure) setStopped(true);
  }, [failure]);
  // The live SDK reports seconds, not credits. Preserve any balance
  // above the session cap and only deduct complete billing intervals.
  const remaining = seconds ?? budget?.sessionSeconds;
  const credits =
    budget &&
    Math.max(
      0,
      budget.available -
        Math.floor(
          Math.max(0, budget.sessionSeconds - (remaining ?? 0)) /
            Math.max(1, budget.secondsPerCredit),
        ),
    );

  useEffect(() => {
    if (
      !live ||
      failure ||
      index === requested ||
      sent !== requested ||
      frameFor !== requested
    )
      return;
    showFrame(-1);
    requestLook(index);
  }, [live, failure, index, requested, sent, frameFor]);
  const [replay, rerun] = useState(0);
  useEffect(() => {
    if (!live || sent !== requested || failure) return;
    const video = result.current!;
    const play = () => showFrame(requested);
    if (!video.requestVideoFrameCallback) {
      if (video.readyState >= 2) play();
      else video.addEventListener("playing", play, { once: true });
      return () => video.removeEventListener("playing", play);
    }
    const id = video.requestVideoFrameCallback(play);
    // Some browsers throttle frame callbacks for hidden video elements.
    const check = window.setTimeout(() => {
      if (video.readyState >= 2 && video.videoWidth && !video.paused) play();
    }, 650);
    return () => {
      window.clearTimeout(check);
      video.cancelVideoFrameCallback(id);
    };
  }, [live, sent, requested, failure]);
  const showing = active && painted;
  const stage = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const area = stage.current!;
    let last = -Infinity,
      distance = 0,
      handled = false;
    function wheel(e: WheelEvent) {
      if (e.ctrlKey || Math.abs(e.deltaX) <= Math.abs(e.deltaY) * 1.4) return;
      e.preventDefault();
      if (e.timeStamp - last > 300) {
        distance = 0;
        handled = false;
      }
      last = e.timeStamp;
      if (handled) return;
      distance +=
        e.deltaX *
        (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? area.clientWidth : 1);
      if (Math.abs(distance) >= 100) {
        handled = true;
        stepRef.current?.(distance > 0 ? 1 : -1);
      }
    }
    area.addEventListener("wheel", wheel, { passive: false });
    return () => area.removeEventListener("wheel", wheel);
  }, [stepRef]);
  const drag = useRef<{ x: number; y: number; id: number } | null>(null);
  const rail = useRef<HTMLDivElement>(null);

  function change(i: number) {
    if (i === index) {
      rerun((v) => v + 1);
      return;
    }
    rerun(0);
    onPick?.();
    setIndex(i);
  }
  useEffect(() => {
    stepRef.current = (step) =>
      change((index + step + looks.length) % looks.length);
    return () => {
      stepRef.current = null;
    };
  }, [index, looks.length, stepRef, onPick]);
  useEffect(() => {
    const target = rail.current?.children[index] as HTMLElement;
    if (target)
      target.scrollIntoView({
        block: "nearest",
        inline: "center",
        behavior: "smooth",
      });
  }, [index]);
  useEffect(() => {
    if (live && !failure && frameFor !== requested) {
      const timeout = setTimeout(
        () => fail("试穿视频等待超时"),
        sent === -1 ? 35000 : 12000,
      );
      return () => clearTimeout(timeout);
    }
  }, [requested, live, failure, sent, fail, frameFor]);
  useEffect(() => {
    if (!active || !live || failure || painted) return;
    const timeout = setTimeout(() => fail("暂时没有识别到试穿人像"), 6500);
    return () => clearTimeout(timeout);
  }, [active, live, failure, painted, fail]);
  return (
    <section
      className="mirror"
      role="dialog"
      aria-modal="true"
      aria-label="实时试衣镜"
    >
      <div className="glass">
        <div className="mirror-head">
          <h2>{current.name}</h2>
          {soundButton}
          <button autoFocus onClick={close}>
            返回圣诞树　✕
          </button>
        </div>
        <div
          ref={stage}
          className={local ? "reflection" : "reflection full-frame"}
          onPointerDown={(e) => {
            if (
              !e.isPrimary ||
              e.button !== 0 ||
              (e.target as HTMLElement).closest("button, a, .camera-picker")
            )
              return;
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
          }}
          onPointerMove={(e) => {
            const start = drag.current;
            if (!start || start.id !== e.pointerId) return;
            const dx = e.clientX - start.x;
            e.currentTarget.style.setProperty(
              "--pull",
              Math.tanh(dx / 120) * 19 + "px",
            );
          }}
          onLostPointerCapture={(e) => {
            if (drag.current?.id !== e.pointerId) return;
            e.currentTarget.style.removeProperty("--pull");
            drag.current = null;
          }}
          onPointerUp={(e) => {
            const start = drag.current;
            if (!start || start.id !== e.pointerId) return;
            const step = dragStep(
              e.clientX - start.x,
              e.clientY - start.y,
              e.currentTarget.clientWidth,
            );
            if (step) stepRef.current?.(step);
          }}
        >
          {budget && remaining !== undefined && !failure && (
            <output className="live-meter" role="timer">
              {seconds !== null && "≈"}
              {credits} 积分 · {remaining} 秒
            </output>
          )}
          {(local || checking) && switchCamera && (
            <CameraPicker
              cameraId={cameraId}
              switchCamera={switchCamera}
              open={cameraOpen}
              setOpen={setCameraOpen}
            />
          )}
          {failure ? (
            <div className="live-check" role="alert">
              <b>{failure}</b>
              <p>请返回圣诞树重新选衣。</p>
            </div>
          ) : local ? (
            <LocalFitting stream={stream} id={current.id} replay={replay} />
          ) : (
            <>
              <video
                autoPlay
                muted
                playsInline
                ref={camera}
                aria-hidden="true"
                className={painted ? undefined : "direct-feed"}
              />
              <video
                className={painted ? "direct-feed" : undefined}
                autoPlay
                muted
                playsInline
                ref={result}
                aria-hidden="true"
              />
              {checking && replay > 0 && (
                <Starlight key={"preview-" + replay} />
              )}
              {checking ? (
                <LiveCheck
                  budget={budget}
                  setBudget={setBudget}
                  ready={ready && !cameraOpen}
                  hint={hint}
                  begin={begin}
                  lookId={current.id}
                  okRef={gestures ? okRef : undefined}
                />
              ) : (
                <>
                  <Starlight key={index + "-" + replay} ready={showing} />
                  {showing && <span className="ai-mark">AI 试穿</span>}
                  {!ready && !showing && hint.includes("入镜") && (
                    <span role="status">{hint}</span>
                  )}
                </>
              )}
            </>
          )}
        </div>
        <div className="swap-instructions">
          <button aria-label="上一件" onClick={() => stepRef.current?.(-1)}>
            ←
          </button>
          <span>
            {index + 1} / {looks.length}　
            {gestures ? (
              <>
                <i className="signal" aria-hidden="true" />
                左挥下一件 · 右挥上一件
              </>
            ) : (
              "左右滑动换款"
            )}
          </span>
          <button aria-label="下一件" onClick={() => stepRef.current?.(1)}>
            →
          </button>
        </div>
        <div className="options" ref={rail}>
          {looks.map((p, i) => (
            <button
              aria-label={"换成" + p.name}
              aria-pressed={i === index}
              key={p.id}
              onClick={() => change(i)}
            >
              <img src={"/api/garments/" + p.id} alt={p.name} />
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
