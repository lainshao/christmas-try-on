// Reject empty video buffers, including black with #171717 fitFrame bars.
// Read a low-resolution sample locally. No frames are retained or uploaded.
export function visibleFrame(pixels: Uint8ClampedArray) {
  let lit = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    const v = Math.max(pixels[i], pixels[i + 1], pixels[i + 2]);
    if (v > 26 && ++lit >= pixels.length / 400) return true;
  }
  return false;
}
export function frameReader() {
  const canvas = document.createElement("canvas");
  canvas.width = 32;
  canvas.height = 18;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  return (video: HTMLVideoElement) => {
    ctx.drawImage(video, 0, 0, 32, 18);
    return visibleFrame(ctx.getImageData(0, 0, 32, 18).data);
  };
}

// play() can succeed even when Continuity Camera supplies only black frames.
// A pending getUserMedia cannot be cancelled, so dispose any late result.
export function connectCamera(
  capture: () => Promise<MediaStream>,
  video: HTMLVideoElement,
  signal: AbortSignal,
  timeout = 7500,
  read = frameReader(),
): Promise<MediaStream> {
  return new Promise((resolve, reject) => {
    let finished = false,
      frames = 0,
      last = -1,
      empty = false;
    let stream: MediaStream | undefined;
    let poll: ReturnType<typeof setInterval> | undefined;
    const timer = setTimeout(
      () => fail(new Error(empty ? "相机持续黑屏" : "未收到相机画面")),
      timeout,
    );
    function abort() {
      fail(new DOMException("Cancelled", "AbortError"));
    }
    function finish() {
      finished = true;
      clearTimeout(timer);
      clearInterval(poll);
      signal.removeEventListener("abort", abort);
    }
    function fail(error: unknown) {
      if (finished) return;
      finish();
      video.srcObject = null;
      stream?.getTracks().forEach((t) => t.stop());
      reject(error);
    }
    if (signal.aborted) return abort();
    signal.addEventListener("abort", abort, { once: true });
    async function start() {
      const next = await capture();
      if (finished) {
        next.getTracks().forEach((t) => t.stop());
        return;
      }
      stream = next;
      const track = next.getVideoTracks()[0];
      video.muted = true;
      video.playsInline = true;
      video.srcObject = next;
      await video.play();
      if (finished) return;
      poll = setInterval(() => {
        try {
          if (track.readyState === "ended")
            return fail(new Error("相机连接已断开"));
          if (track.muted || !video.videoWidth || video.readyState < 2) {
            frames = 0;
            return;
          }
          if (video.currentTime === last) return;
          last = video.currentTime;
          empty = !read(video);
          frames = empty ? 0 : frames + 1;
          if (frames >= 3) {
            finish();
            resolve(next);
          }
        } catch (error) {
          fail(error);
        }
      }, 65);
    }
    void start().catch(fail);
  });
}

export async function openComputerCamera(
  media: MediaDevices,
  video: MediaTrackConstraints,
  signal?: AbortSignal,
) {
  const findBuiltIn = async () => {
    const devices = await media.enumerateDevices?.().catch(() => []);
    return devices?.find(
      (d) =>
        d.kind === "videoinput" &&
        d.deviceId &&
        /MacBook|FaceTime HD|built[ -]?in camera|内建摄像头|内置摄像头/i.test(
          d.label,
        ),
    )?.deviceId;
  };
  const check = (stream: MediaStream) => {
    if (signal?.aborted) {
      stream.getTracks().forEach((track) => track.stop());
      signal.throwIfAborted();
    }
    return stream;
  };
  const open = async (id?: string) => {
    signal?.throwIfAborted();
    return check(
      await media.getUserMedia({
        audio: false,
        video: id ? { ...video, deviceId: { exact: id } } : video,
      }),
    );
  };
  const id = await findBuiltIn();
  if (id) return open(id);

  // Browsers may hide camera labels until the first permission grant.
  const initial = await open();
  const preferred = await findBuiltIn();
  check(initial);
  if (
    !preferred ||
    initial.getVideoTracks()[0]?.getSettings().deviceId === preferred
  )
    return initial;
  initial.getTracks().forEach((track) => track.stop());
  return open(preferred);
}

// Repainting an old picture into a captureStream would make a frozen OK
// gesture look like fresh observations. Clear the canvas once on a stall.
export function frameGate() {
  let previous = -1,
    last = 0,
    blanked = false;
  return (frame: number, now: number) => {
    if (frame >= 0 && frame !== previous) {
      previous = frame;
      last = now;
      blanked = false;
      return "draw";
    }
    if (!blanked && (frame < 0 || now - last > 300)) {
      blanked = true;
      return "blank";
    }
    return "skip";
  };
}
