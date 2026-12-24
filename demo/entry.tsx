import { createRoot } from "react-dom/client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Tree, type ViewerProps } from "@/app/tree/Tree";
import { LocalFitting } from "@/app/tree/LocalFitting";
import { dragStep } from "@/lib/pinch";
import { garmentURL } from "@/lib/tree-assets";
import "./style.css";

const wishes: Record<string, string> = {
  "noir-gown": "今晚，把第一支舞留给自己。",
  "blue-sequin": "把星星穿在身上，去走夜路也会发光。",
  "holly-skirt": "今天适合抱一抱好久不见的人。",
  "gold-skirt": "举杯吧，为今年做成的那件小事。",
  "plum-gown": "披好斗篷，去赴一场神秘的约。",
  "cream-jacket": "今晚的口袋里，藏一颗给自己的糖。",
  "pine-suit": "把松林穿上身，去街角挑一束花。",
  "silver-gown": "天还没下雪，你先替它闪一下。",
  "coral-gown": "晚霞刚好，给喜欢的人打个电话吧。",
  "gold-gown": "今天许个大一点的愿望。",
  "poppy-dress": "走到哪儿，哪儿就开一朵花。",
  "spice-suit": "肉桂卷刚出炉，今天慢一点也好。",
  "ruby-gown": "今晚，那句喜欢可以说出口了。",
  "bronze-gown": "转个圈，让裙摆替你放一场烟花。",
  "frost-mini": "今晚出门，记得抬头看月亮。",
  "onyx-gown": "灯暗下来，你的星星就亮了。",
  "rose-gown": "把今年最喜欢的照片寄给明年的自己。",
};

function Wardrobe({
  looks,
  first,
  stream,
  startCamera,
  releaseCamera,
  gestures,
  stepRef,
  soundButton,
  onPick,
  close,
}: ViewerProps) {
  const [index, setIndex] = useState(first);
  const [asking, setAsking] = useState(false);
  const [notice, setNotice] = useState("");
  const drag = useRef<{ x: number; y: number; id: number } | null>(null);
  const rail = useRef<HTMLDivElement>(null);
  const look = looks[index];
  function pick(next: number) {
    if (next === index) return;
    onPick();
    setIndex(next);
  }
  useEffect(() => {
    stepRef.current = (step) =>
      pick((index + step + looks.length) % looks.length);
    const strip = rail.current!;
    const current = strip.children[index] as HTMLElement;
    strip.scrollLeft =
      current.offsetLeft - (strip.clientWidth - current.offsetWidth) / 2;
    return () => {
      stepRef.current = null;
    };
  }, [index, looks.length, onPick, stepRef]);

  const unavailable = useCallback(() => {
    releaseCamera();
    setNotice("试衣镜加载失败，相机已关闭。请检查网络或换浏览器重试。");
  }, [releaseCamera]);
  async function tryOn() {
    setNotice("");
    setAsking(true);
    const feed = await startCamera();
    setAsking(false);
    if (!feed)
      setNotice("相机未开启，仍可换款。试穿请用系统浏览器并允许相机。");
  }

  return (
    <section
      className="mirror gift"
      role="dialog"
      aria-modal="true"
      aria-label="圣诞衣橱"
    >
      <div className="glass">
        <div className="mirror-head">
          <h2>{look.name}</h2>
          {soundButton}
          <button autoFocus onClick={() => close()}>
            返回圣诞树　✕
          </button>
        </div>
        <div
          className={stream ? "reflection" : "unwrapped"}
          onPointerDown={(e) => {
            if (!e.isPrimary || e.button !== 0) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
          }}
          onPointerCancel={() => {
            drag.current = null;
          }}
          onPointerUp={(e) => {
            const d = drag.current;
            drag.current = null;
            if (!d || d.id !== e.pointerId) return;
            const step = dragStep(
              e.clientX - d.x,
              e.clientY - d.y,
              e.currentTarget.clientWidth,
            );
            if (step) stepRef.current?.(step);
          }}
        >
          {process.env.NEXT_PUBLIC_TREE_PLATFORM !== "mini" && stream ? (
            <LocalFitting
              stream={stream}
              id={look.id}
              replay={0}
              onUnavailable={unavailable}
            />
          ) : (
            <figure key={look.id}>
              <img
                draggable={false}
                src={garmentURL(look.id)}
                alt={look.name}
              />
              <figcaption>
                <em>{look.caption}</em>
                {wishes[look.id]}
              </figcaption>
            </figure>
          )}
        </div>
        <div className="swap-instructions">
          <button aria-label="上一件" onClick={() => stepRef.current?.(-1)}>
            ←
          </button>
          <span>
            {index + 1} / {looks.length}　
            {gestures ? "左右挥手换款" : "左右滑动换款"}
          </span>
          <button aria-label="下一件" onClick={() => stepRef.current?.(1)}>
            →
          </button>
        </div>
        <div className="options" ref={rail}>
          {looks.map((item, i) => (
            <button
              key={item.id}
              aria-pressed={i === index}
              aria-label={"换成" + item.name}
              onClick={() => pick(i)}
            >
              <img draggable={false} src={garmentURL(item.id)} alt="" />
            </button>
          ))}
        </div>
        {!stream && (
          <div className="gift-actions">
            {process.env.NEXT_PUBLIC_TREE_PLATFORM !== "mini" && (
              <button className="enable-hand" onClick={tryOn} disabled={asking}>
                {asking ? "等待相机授权…" : "用相机试穿"}
              </button>
            )}
            <button
              className="mode-toggle"
              onClick={() =>
                pick(
                  (index + 1 + Math.floor(Math.random() * (looks.length - 1))) %
                    looks.length,
                )
              }
            >
              再抽一套
            </button>
          </div>
        )}
        {process.env.NEXT_PUBLIC_TREE_PLATFORM !== "mini" && (
          <p className="privacy" role="status">
            {notice ||
              (stream
                ? "相机画面仅在本机处理，返回圣诞树即关闭。"
                : "试穿用本机贴图，相机画面不会上传。")}
          </p>
        )}
      </div>
    </section>
  );
}

const mini = process.env.NEXT_PUBLIC_TREE_PLATFORM === "mini";
createRoot(document.getElementById("root")!).render(
  <Tree
    preview
    hint={
      <small>
        {mini
          ? "17 套节日穿搭，每一套都藏了一句祝福"
          : "选衣后可用相机试穿 · 画面仅在本机处理"}
      </small>
    }
    renderMirror={(props) => <Wardrobe {...props} />}
  />,
);
