import { useEffect, useState } from "react";
import { createOkHold, type OkRef } from "@/lib/pinch";
import type { createFittingRoom } from "@/lib/tryiton-server";

export type Budget = Awaited<
  ReturnType<ReturnType<typeof createFittingRoom>["budget"]>
>;

async function checkBudget(): Promise<Budget> {
  const response = await fetch("/api/tryiton", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "budget" }),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "暂时无法查询积分");
  return data;
}

function StartButton({
  ready,
  begin,
  okRef,
}: {
  ready: boolean;
  begin: () => void;
  okRef?: OkRef;
}) {
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    if (!ready || !okRef) return;
    const hold = createOkHold();
    okRef.current = (valid, now) => {
      const fraction = hold(valid && !document.hidden, now);
      setProgress(fraction);
      if (fraction === 1) {
        okRef.current = null;
        begin();
      }
    };
    return () => {
      okRef.current = null;
    };
  }, [ready, begin, okRef]);
  return (
    <button
      aria-description="开始后将发送摄像头画面给 TryItOn，按时计费"
      disabled={!ready}
      onClick={begin}
      style={
        progress
          ? {
              background: `linear-gradient(to right, #fff7dc ${progress * 100}%, var(--gold) 0)`,
            }
          : undefined
      }
    >
      {okRef && ready ? (progress ? "保持 OK…" : "OK 1 秒开始") : "开始试穿"}
    </button>
  );
}

export function LiveCheck({
  setBudget,
  budget,
  begin,
  ready,
  hint,
  lookId,
  okRef,
}: {
  budget?: Budget;
  setBudget: (value: Budget | undefined) => void;
  lookId: string;
  okRef?: OkRef;
  begin: () => void;
  ready: boolean;
  hint: string;
}) {
  const [error, setError] = useState("");
  const [revision, refresh] = useState(0);
  useEffect(() => {
    let current = true;
    const budgetRequest = checkBudget();
    budgetRequest.then(
      (value) => {
        if (current) setBudget(value);
      },
      (e) => {
        if (current)
          setError(
            e instanceof Error && /[一-龥]/.test(e.message)
              ? e.message
              : "暂时无法查询积分",
          );
      },
    );
    return () => {
      current = false;
    };
  }, [revision, setBudget]);
  const canStart = budget && budget.sessionSeconds > 0;
  return (
    <>
      {canStart ? (
        <div className="live-check live-ready" aria-live="polite">
          {!ready && (hint.includes("入镜") || hint.includes("全黑")) && (
            <p className="framing-hint">{hint}</p>
          )}
          <p className="framing-hint">开始后会把画面发给 TryItOn，按时计费</p>
          <StartButton
            key={lookId + String(ready) + String(!!okRef)}
            ready={ready && !error}
            begin={begin}
            okRef={okRef}
          />
        </div>
      ) : !(budget || error) ? (
        <span role="status">正在查询积分…</span>
      ) : (
        <div className="live-check" role="alert">
          <b>
            {error ||
              (budget?.enabled ? "积分不足，暂时无法试穿" : "视频试穿暂不可用")}
          </b>
          <button
            onClick={() => {
              setBudget(undefined);
              setError("");
              refresh((v) => v + 1);
            }}
          >
            刷新余额
          </button>
          <a
            href="https://tryiton.now/app/billing"
            target="_blank"
            rel="noopener noreferrer"
          >
            查看 TryItOn 账户 ↗
          </a>
        </div>
      )}
    </>
  );
}
