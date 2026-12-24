"use client";
import { useEffect, useRef, useState, type RefObject } from "react";
import type { LiveStartResponse, LiveTryOnSession } from "tryiton-live";
import { liveVisibility } from "@/lib/live-visibility";
import type { Product } from "@/lib/products";

async function request<T>(
  action: "start" | "prepare",
  product: string,
  signal?: AbortSignal,
): Promise<T> {
  const response = await fetch("/api/tryiton", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, product }),
    signal,
  });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || "TryItOn 暂不可用");
  return body;
}

// Share in-flight and recent garment IDs between browsing and switching.
// This endpoint only prepares catalog images. "start" stays behind the OK gate.
const prepared = new Map<
  string,
  { expires: number; request: Promise<{ id: string }> }
>();
export function prepareLook(id: string) {
  const cached = prepared.get(id);
  if (cached && cached.expires > Date.now()) return cached.request;
  const pending = request<{ id: string }>("prepare", id);
  prepared.set(id, { expires: Date.now() + 300000, request: pending });
  void pending.catch(() => {
    if (prepared.get(id)?.request === pending) prepared.delete(id);
  });
  return pending;
}

// connectLiveTryOn returns the session handle only after the first edited frame.
// A user can leave before then. Release the reservation with its scoped secret.
function cancelPending(start: LiveStartResponse) {
  void fetch(
    "https://tryiton.now/api/v1/live/sessions/" +
      encodeURIComponent(start.session.id) +
      "/end",
    {
      method: "POST",
      keepalive: true,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        secret: start.clientSecret,
        reason: "user",
        connected: false,
      }),
    },
  ).catch(() => {});
}

export function useTryItOn(
  stream: MediaStream | null,
  looks: Product[],
  first: number,
  index: number,
  result: RefObject<HTMLVideoElement | null>,
) {
  const [failure, fail] = useState("");
  const [message, describe] = useState("正在准备 TryItOn 款式…");
  const [seconds, count] = useState<number | null>(null);
  const [client, connected] = useState<LiveTryOnSession | null>(null);
  const [sent, setSent] = useState(-1);
  const activeIndex = useRef(first);
  useEffect(() => {
    if (!stream || failure) return;
    const source = stream;
    const remote = result.current!;
    const stop = new AbortController();
    let pending: LiveStartResponse | undefined,
      live: LiveTryOnSession | undefined;
    let detach: (() => void) | undefined;
    const lifetime = liveVisibility(document);
    const outgoing = source.clone();
    async function begin() {
      const sdk = await import("tryiton-live");
      if (stop.signal.aborted || document.hidden) return;
      if (!outgoing.getVideoTracks().some((t) => t.readyState === "live"))
        return fail("请重新开启摄像头");
      // The server awaits the same preparation before reserving a session.
      describe("正在连接 TryItOn，请保持入镜…");
      // Let the start response arrive even after exit, so late sessions are explicitly ended.
      const start = await request<LiveStartResponse>("start", looks[first].id);
      if (stop.signal.aborted || document.hidden) {
        cancelPending(start);
        return;
      }
      pending = start;
      describe("正在等待试穿视频，请保持入镜…");
      const connection = sdk.connectLiveTryOn(
        start,
        {
          camera: outgoing,
          onStream: (s) => {
            if (stop.signal.aborted) return;
            detach?.();
            detach = sdk.attachStream(remote, s);
          },
          onFailover: () => {
            if (!stop.signal.aborted) describe("正在切换备用视频线路…");
          },
          onSecondsLeft: (s) => {
            if (!stop.signal.aborted) count(s);
          },
          onEnd: ({ reason }) => {
            if (stop.signal.aborted) return;
            pending = undefined;
            fail(
              reason === "out_of_credits"
                ? "TryItOn 积分已用完"
                : reason === "time_limit"
                  ? "本次试穿时间已到"
                  : reason === "error"
                    ? "TryItOn 视频连接失败"
                    : "本次试穿已结束",
            );
          },
        },
        {
          visibility: lifetime.visibility,
          getCamera: async () => {
            throw new Error("Camera closed");
          },
        },
      );
      // From here the SDK owns teardown, even while the connection is pending.
      pending = undefined;
      live = await connection;
      if (stop.signal.aborted) {
        void live.end();
        return;
      }
      activeIndex.current = first;
      setSent(first);
      connected(live);
    }
    begin().catch((error) => {
      if (!stop.signal.aborted)
        fail(
          error instanceof Error && /[\u4e00-\u9fff]/.test(error.message)
            ? error.message
            : "TryItOn 视频连接失败",
        );
    });
    return () => {
      stop.abort();
      if (live) void live.end();
      lifetime.close();
      if (pending) cancelPending(pending);
      outgoing.getTracks().forEach((t) => t.stop());
      detach?.();
      remote.srcObject = null;
    };
  }, [stream, failure, first, looks, result]);

  useEffect(() => {
    if (!client || failure || index === activeIndex.current) return;
    const abort = new AbortController();
    describe("正在换上" + looks[index].name + "…");
    prepareLook(looks[index].id)
      .then(async ({ id }) => {
        if (abort.signal.aborted) return;
        await client.switchGarment(id);
        if (!abort.signal.aborted) {
          activeIndex.current = index;
          setSent(index);
        }
      })
      .catch(() => {
        if (!abort.signal.aborted) fail("换款失败，已结束实时试穿");
      });
    return () => abort.abort();
  }, [client, index, failure, looks]);

  // Warm just the adjacent styles so a swipe normally needs only switchGarment.
  useEffect(() => {
    if (!client || failure || sent !== index) return;
    for (const step of [-1, 1]) {
      const i = (index + step + looks.length) % looks.length;
      void prepareLook(looks[i].id);
    }
  }, [client, index, failure, sent, looks]);
  return { sent, failure, fail, message, seconds };
}
