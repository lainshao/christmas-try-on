"use client";

import { useRef, useState } from "react";
import { Mirror } from "./Mirror";
import { Tree } from "./Tree";

// This module and the live SDK are only reachable from the local Next.js app.
export default function Workshop() {
  const [cloud, setCloud] = useState(false);
  const [checkingCloud, setCheckingCloud] = useState(false);
  const [cloudInfo, setCloudInfo] = useState("");
  const modeDialog = useRef<HTMLDialogElement>(null);

  async function changeMode() {
    if (cloud) {
      setCloud(false);
      return;
    }
    setCheckingCloud(true);
    setCloudInfo("");
    modeDialog.current?.showModal();
    try {
      // Only check the local configuration. No provider call or camera access.
      const res = await fetch("/api/tryiton", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "available" }),
      });
      if (!res.ok) throw new Error();
      if (!(await res.json()).available)
        setCloudInfo(
          "先在 .env.local 填写自己的 TRYITON_API_KEY，重启服务后再切换。",
        );
    } catch {
      setCloudInfo("无法读取配置。请从本机地址打开试衣间。");
    } finally {
      setCheckingCloud(false);
    }
  }

  return (
    <>
      <Tree
        modeDialog={modeDialog}
        onHide={() => setCloud(false)}
        controls={(busy) => (
          <button
            className="mode-toggle"
            disabled={busy || checkingCloud}
            onClick={changeMode}
          >
            {cloud ? "切回本地" : "云端试穿"}
          </button>
        )}
        hint={
          <small>
            {cloud
              ? "云端模式 · 开始后视频发往 TryItOn，按时计费"
              : "本地贴图 · 选衣或开启手势时使用摄像头"}
          </small>
        }
        renderMirror={({ stream, close, gestures, ...props }) =>
          stream && (
            <Mirror
              {...props}
              service={cloud ? "tryiton" : "local"}
              gestures={gestures}
              stream={stream}
              close={() => close(gestures && !cloud)}
            />
          )
        }
      >
        <dialog
          className="mode-dialog"
          ref={modeDialog}
          aria-labelledby="cloud-title"
        >
          <h2 id="cloud-title">云端试穿</h2>
          <p>
            使用你自己的 TryItOn
            账户。选衣后查询积分，确认开始后会发送服装图和摄像头画面（含周围环境），按时计费。
          </p>
          <p>开始试穿时，点击按钮或比 OK 保持 1 秒。返回圣诞树即可结束会话。</p>
          {checkingCloud && <p role="status">正在检查本机配置…</p>}
          {cloudInfo && <p role="status">{cloudInfo}</p>}
          <form method="dialog">
            <button autoFocus>继续本地预览</button>
            {!cloudInfo && !checkingCloud && (
              <button className="accept-cloud" onClick={() => setCloud(true)}>
                启用云端模式
              </button>
            )}
          </form>
        </dialog>
      </Tree>
    </>
  );
}
