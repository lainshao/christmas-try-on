import { useCallback, useEffect, useRef, useState } from "react";

export function CameraPicker({
  cameraId,
  switchCamera,
  open,
  setOpen,
}: {
  cameraId?: string;
  switchCamera: (id: string, signal: AbortSignal) => Promise<void>;
  open: boolean;
  setOpen: (pending: boolean) => void;
}) {
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [error, setError] = useState("");
  const [reading, setReading] = useState(false);
  const [connecting, setConnecting] = useState("");
  const pending = useRef<AbortController | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const version = useRef(0);
  const list = useCallback(async () => {
    const id = ++version.current;
    setReading(true);
    setError("");
    try {
      const all = await navigator.mediaDevices.enumerateDevices();
      if (version.current === id)
        setDevices(
          all.filter(
            (d) =>
              d.kind === "videoinput" && d.deviceId && d.deviceId !== "default",
          ),
        );
    } catch {
      if (version.current === id)
        setError("无法读取列表，请检查浏览器的摄像头权限。");
    } finally {
      if (version.current === id) setReading(false);
    }
  }, []);
  const close = useCallback(() => {
    pending.current?.abort();
    pending.current = null;
    setConnecting("");
    setOpen(false);
  }, [setOpen]);
  useEffect(() => {
    if (!open) return;
    const media = navigator.mediaDevices;
    const outside = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) close();
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        close();
      }
    };
    void list();
    media?.addEventListener?.("devicechange", list);
    window.addEventListener("focus", list);
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape, true);
    return () => {
      version.current++;
      pending.current?.abort();
      media?.removeEventListener?.("devicechange", list);
      window.removeEventListener("focus", list);
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape, true);
    };
  }, [open, list, close]);
  async function choose(id: string) {
    if (!id || connecting) return;

    setError("");
    const controller = new AbortController();
    pending.current = controller;
    setConnecting(id);
    try {
      await switchCamera(id, controller.signal);
      if (!controller.signal.aborted) setOpen(false);
    } catch (reason) {
      if (!controller.signal.aborted)
        setError(
          (reason instanceof Error && reason.message.includes("黑屏")
            ? "相机持续黑屏，未切换。"
            : "未收到有效画面，未切换。") +
            "如使用 iPhone，请用数据线连接，信任 Mac 后锁屏重试。",
        );
    } finally {
      if (!controller.signal.aborted) setConnecting("");
      if (pending.current === controller) pending.current = null;
    }
  }
  return (
    <div className="camera-picker" ref={root}>
      <button
        type="button"
        className="camera-toggle"
        aria-expanded={open}
        onClick={() => (open ? close() : setOpen(true))}
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.65"
          aria-hidden="true"
        >
          <path d="M3 6.5h4l2-3h6l2 3h4a1 1 0 0 1 1 1V19a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V7.5a1 1 0 0 1 1-1Z" />
          <circle cx="12" cy="13" r="4" />
        </svg>
        切换相机
      </button>
      {open && (
        <div className="camera-list" role="group" aria-label="选择摄像头">
          {devices.map((d, i) => (
            <button
              type="button"
              key={d.deviceId}
              aria-pressed={cameraId === d.deviceId}
              disabled={!!connecting}
              onClick={() => void choose(d.deviceId)}
            >
              {d.label || "摄像头 " + (i + 1)}
              <small>
                {connecting === d.deviceId
                  ? "连接中…"
                  : cameraId === d.deviceId
                    ? "当前 · 重连"
                    : ""}
              </small>
            </button>
          ))}
          {error ? (
            <p role="alert">{error}</p>
          ) : (
            !reading &&
            devices.length < 2 && (
              <p>
                浏览器还没发现其他相机。将 iPhone 横放锁屏，靠近 Mac
                或用数据线连接，再点重新检测。
              </p>
            )
          )}
          <button
            type="button"
            disabled={reading || !!connecting}
            onClick={() => void list()}
          >
            {reading ? "正在检测…" : "重新检测"}
          </button>
        </div>
      )}
    </div>
  );
}
