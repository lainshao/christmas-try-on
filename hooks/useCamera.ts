"use client";

import { useState, useCallback, useRef } from "react";

import {
  connectCamera,
  openComputerCamera,
  frameGate,
} from "@/lib/camera-source";
import { fitFrame } from "@/lib/video-geometry";

const TRYON_FPS = 30;
const FRAME = { width: 1280, height: 720 };

function capture(fullHeight: boolean, signal: AbortSignal) {
  const video = {
    facingMode: "user",
    width: { ideal: fullHeight ? 1920 : FRAME.width },
    height: { ideal: fullHeight ? 1440 : FRAME.height },
    aspectRatio: { ideal: fullHeight ? 4 / 3 : FRAME.width / FRAME.height },
    ...(fullHeight ? { resizeMode: { ideal: "none" } } : {}),
    frameRate: { ideal: TRYON_FPS },
  };
  if (fullHeight)
    return openComputerCamera(navigator.mediaDevices, video, signal);
  return navigator.mediaDevices.getUserMedia({ audio: false, video });
}

export function useCamera(fullHeight = false) {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [error, setError] = useState<string | null>(null);
  const attempt = useRef<AbortController | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const sourceRef = useRef<MediaStream | null>(null);
  const sourceVideoRef = useRef<HTMLVideoElement | null>(null);
  const animationRef = useRef<number | null>(null);

  const [cameraId, setCameraId] = useState("");
  const switchCamera = useCallback(async (id: string, signal: AbortSignal) => {
    const previous = sourceRef.current;
    if (!previous) throw new Error("摄像头已关闭");
    // Let the selected device negotiate its native aspect ratio. The
    // downstream canvas still fits the entire source into 1280 x 720.
    const view = document.createElement("video");
    const open = (retry: boolean) =>
      connectCamera(
        () =>
          navigator.mediaDevices.getUserMedia({
            audio: false,
            video: {
              deviceId: { exact: id },
              ...(retry
                ? { width: { ideal: 1280 }, height: { ideal: 720 } }
                : {}),
            },
          }),
        view,
        signal,
        retry ? 5500 : 7500,
      );
    let next: MediaStream;
    try {
      next = await open(false);
    } catch (error) {
      if (
        signal.aborted ||
        sourceRef.current !== previous ||
        (error instanceof DOMException &&
          ["NotAllowedError", "NotFoundError", "SecurityError"].includes(
            error.name,
          ))
      )
        throw error;
      next = await open(true);
    }
    if (signal.aborted || previous !== sourceRef.current) {
      view.srcObject = null;
      next.getTracks().forEach((t) => t.stop());
      throw new DOMException("Cancelled", "AbortError");
    }
    const old = sourceVideoRef.current;
    sourceVideoRef.current = view;
    sourceRef.current = next;
    if (old) old.srcObject = null;
    previous.getTracks().forEach((t) => t.stop());
    setCameraId(id);
  }, []);

  const startCamera = useCallback(async () => {
    attempt.current?.abort();
    const request = new AbortController();
    attempt.current = request;
    const { signal } = request;
    try {
      const source = await capture(fullHeight, signal);
      if (signal.aborted) {
        source.getTracks().forEach((track) => track.stop());
        return null;
      }
      setCameraId(source.getVideoTracks()[0]?.getSettings().deviceId ?? "");
      sourceRef.current = source;

      const video = document.createElement("video");
      video.muted = true;
      video.playsInline = true;
      video.srcObject = source;
      sourceVideoRef.current = video;
      await video.play();
      if (signal.aborted) return null;

      const canvas = document.createElement("canvas");
      canvas.width = FRAME.width;
      canvas.height = FRAME.height;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("无法处理摄像头画面");

      const gate = frameGate();
      const draw = () => {
        if (signal.aborted) return;
        const video = sourceVideoRef.current;
        const track = sourceRef.current?.getVideoTracks()[0];
        const fresh =
          video &&
          !track?.muted &&
          track?.readyState === "live" &&
          video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA;
        const frameId = fresh
          ? video.getVideoPlaybackQuality?.().totalVideoFrames ||
            video.currentTime
          : -1;
        const action = gate(frameId, performance.now());
        if (action === "blank") {
          context.fillStyle = "#171717";
          context.fillRect(0, 0, canvas.width, canvas.height);
        } else if (video && action === "draw") {
          const frame = fitFrame(
            video.videoWidth,
            video.videoHeight,
            canvas.width,
            canvas.height,
          );
          context.fillStyle = "#171717";
          context.fillRect(0, 0, canvas.width, canvas.height);
          context.drawImage(video, frame.x, frame.y, frame.width, frame.height);
        }
        animationRef.current = requestAnimationFrame(draw);
      };
      draw();

      const mediaStream = canvas.captureStream(TRYON_FPS);
      streamRef.current = mediaStream;
      setStream(mediaStream);
      setError(null);
      return mediaStream;
    } catch (err) {
      if (signal.aborted) return null;
      if (animationRef.current !== null)
        cancelAnimationFrame(animationRef.current);
      sourceVideoRef.current?.pause();
      sourceVideoRef.current = null;
      sourceRef.current?.getTracks().forEach((track) => track.stop());
      sourceRef.current = null;
      const msg = err instanceof Error ? err.message : "Camera access denied";
      setError(msg);
      return null;
    }
  }, [fullHeight]);

  const stopCamera = useCallback(() => {
    attempt.current?.abort();
    attempt.current = null;
    if (animationRef.current !== null) {
      cancelAnimationFrame(animationRef.current);
      animationRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      setStream(null);
    }
    sourceVideoRef.current?.pause();
    if (sourceVideoRef.current) sourceVideoRef.current.srcObject = null;
    sourceVideoRef.current = null;
    sourceRef.current?.getTracks().forEach((track) => track.stop());
    sourceRef.current = null;
  }, []);

  return { stream, error, startCamera, stopCamera, cameraId, switchCamera };
}
