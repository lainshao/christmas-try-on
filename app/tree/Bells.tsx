import { useCallback, useEffect, useRef, useState } from "react";

const preference = "noel-sound";
type Status = "playing" | "muted" | "locked" | "unsupported";

// Short, slightly inharmonic partials give the strike a glassy edge.
// All notes go to the speakers only, never to the camera stream.
function strike(
  ctx: AudioContext,
  pitch: number,
  at: number,
  level: number,
  decay: number,
) {
  for (const [multiple, volume, length] of [
    [1, 1, 1],
    [2.01, 0.27, 0.58],
    [3.94, 0.09, 0.23],
  ]) {
    const tone = ctx.createOscillator();
    const envelope = ctx.createGain();
    const end = at + decay * length;
    tone.frequency.value = pitch * multiple;
    envelope.gain.setValueAtTime(0, at);
    envelope.gain.linearRampToValueAtTime(level * volume, at + 0.008);
    envelope.gain.exponentialRampToValueAtTime(0.00001, end);
    tone.connect(envelope).connect(ctx.destination);
    tone.start(at);
    tone.stop(end + 0.01);
  }
}

export function useBells() {
  const audio = useRef<AudioContext | null>(null);
  const [status, setStatus] = useState<Status>("locked");
  const last = useRef({ angle: 0, tick: -Infinity, pick: -Infinity });

  const open = useCallback(() => {
    try {
      const ctx = new AudioContext();
      audio.current = ctx;
      const sync = () => {
        if (audio.current === ctx)
          setStatus(ctx.state === "running" ? "playing" : "locked");
      };
      ctx.onstatechange = sync;
      sync();
      return ctx;
    } catch {
      setStatus("unsupported");
      return null;
    }
  }, []);

  const close = useCallback(() => {
    const ctx = audio.current;
    audio.current = null;
    if (ctx) {
      ctx.onstatechange = null;
      void ctx.close().catch(() => {});
    }
  }, []);

  useEffect(() => {
    let muted = false;
    try {
      muted = localStorage.getItem(preference) === "off";
    } catch {}
    if (muted) setStatus("muted");
    else open();
    const unlock = (e: Event) => {
      if ((e.target as Element)?.closest?.(".bell-switch")) return;
      const ctx = audio.current;
      if (ctx && ctx.state !== "running") void ctx.resume().catch(() => {});
    };
    document.addEventListener("pointerdown", unlock, true);
    document.addEventListener("keydown", unlock, true);
    document.addEventListener("touchend", unlock, true);
    return () => {
      document.removeEventListener("pointerdown", unlock, true);
      document.removeEventListener("keydown", unlock, true);
      document.removeEventListener("touchend", unlock, true);
      close();
    };
  }, [open, close]);

  const rotateSound = useCallback((angle: number) => {
    const state = last.current;
    const travel = angle - state.angle;
    if (Math.abs(travel) < Math.PI / 8) return;
    state.angle = angle;
    const now = performance.now();
    const ctx = audio.current;
    if (
      !ctx ||
      ctx.state !== "running" ||
      document.hidden ||
      now - state.tick < 145 ||
      now - state.pick < 480
    )
      return;
    state.tick = now;
    strike(ctx, travel > 0 ? 987.77 : 783.99, ctx.currentTime, 0.038, 0.34);
  }, []);

  const pickSound = useCallback(() => {
    const ctx = audio.current;
    const now = performance.now();
    if (
      !ctx ||
      ctx.state !== "running" ||
      document.hidden ||
      now - last.current.pick < 230
    )
      return;
    last.current.pick = now;
    const at = ctx.currentTime;
    [659.26, 783.99, 987.77, 1318.51].forEach((pitch, i) =>
      strike(ctx, pitch, at + i * 0.078, 0.068 - i * 0.009, 0.72),
    );
  }, []);

  function toggle() {
    const mute = status === "playing";
    try {
      localStorage.setItem(preference, mute ? "off" : "on");
    } catch {}
    if (mute) {
      close();
      setStatus("muted");
    } else {
      const ctx = audio.current ?? open();
      if (ctx)
        void ctx
          .resume()
          .then(() => {
            if (audio.current === ctx)
              strike(ctx, 987.77, ctx.currentTime, 0.045, 0.46);
          })
          .catch(() => {});
    }
  }
  const on = status === "playing";
  const label = on ? "关闭音效" : "开启音效";
  const button =
    status === "unsupported" ? null : (
      <button
        className="bell-switch"
        aria-label={label}
        title={label}
        onClick={toggle}
      >
        <svg
          width="19"
          height="19"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="1.6"
          aria-hidden="true"
        >
          <path d="M3 9h4l5-4v14l-5-4H3z" />
          {on ? (
            <path d="M16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14" />
          ) : (
            <path d="m16 10 5 5m0-5-5 5" />
          )}
        </svg>
        {status === "locked" && <span>开启音效</span>}
      </button>
    );
  return { button, rotateSound, pickSound };
}
