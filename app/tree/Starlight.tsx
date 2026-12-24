import { useEffect, useRef } from "react";

type Context = CanvasRenderingContext2D;
const tau = Math.PI * 2;
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const ease = (v: number) => 1 - (1 - clamp(v)) ** 3;

function glow(c: Context, x: number, y: number, r: number) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, "#fffdef");
  g.addColorStop(0.21, "#ffe7a9ae");
  g.addColorStop(0.55, "#ffad8d44");
  g.addColorStop(1, "#ff8c8000");
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}

// The star is the pivot and the source of the spell. Its handle points
// out of the portrait, leaving the wearer's face clear.
function wand(c: Context) {
  const gold = c.createLinearGradient(-10, 0, 10, 0);
  ["#975324", "#ffcc7d", "#fffde3", "#e9a34e", "#a35b24"].forEach((s, i) =>
    gold.addColorStop(i / 4, s),
  );
  function shape(
    d: string,
    fill: string | CanvasGradient,
    stroke = "#ffd785",
    width = 1.6,
  ) {
    const path = new Path2D(d);
    c.fillStyle = fill;
    c.fill(path);
    c.lineWidth = width;
    c.strokeStyle = stroke;
    c.stroke(path);
  }
  c.lineJoin = "round";
  shape("M-7 30L-4 142Q0 158 4 142L7 30Z", gold, "#a55a27");
  shape("M-4 45L-2 132L2 132L4 45Z", "#c64a66");
  for (let i = 0; i < 7; i++)
    shape("M-4 " + (57 + i * 11) + "l8 -5", "#fff8df");
  shape("M0 136Q14 145 0 157Q-14 145 0 136", "#ef8192");
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    shape(
      "M16 -7Q39 -6 61 -28Q57 -8 40 -3L51 -6Q44 6 32 7L40 8Q30 18 16 11Z",
      "#fff8e7",
      "#d28c45",
      2,
    );
    shape("M1 30Q22 36 23 62L14 55L9 63Q13 47 1 30Z", "#aa2445");
    shape("M0 32Q40 4 32 42Q24 48 0 32Z", "#e25373");
    c.restore();
  }
  c.beginPath();
  c.arc(0, 0, 25, 0, tau);
  c.strokeStyle = gold;
  c.lineWidth = 5;
  c.stroke();
  for (let i = 0; i < 5; i++) {
    c.rotate(tau / 5);
    shape("M0 -38L11 -11L0 0L-11 -11Z", "#fff5c0", "#b57534", 1.3);
    shape("M0 -36L10 -11L0 0Z", "#edb354", "#ffe8a4", 1);
  }
  const gem = c.createRadialGradient(-4, -5, 1, 0, 0, 14);
  gem.addColorStop(0, "#fff");
  gem.addColorStop(0.25, "#ff9baa");
  gem.addColorStop(0.8, "#b31b4a");
  gem.addColorStop(1, "#731637");
  shape("M0 13C-30 -6 -7 -18 0 -9C7 -18 30 -6 0 13Z", gem, "#fff0b7", 2.5);
}

export function Starlight({ ready = true }: { ready?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const arrived = useRef(ready);
  useEffect(() => {
    arrived.current = ready;
  }, [ready]);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const el = canvas.current!,
      c = el.getContext("2d")!;
    const star = new Path2D(
      "M0 -1Q.06 -.07 .73 0Q.06 .07 0 1Q-.06 .07 -.73 0Q-.06 -.07 0 -1",
    );
    function spark(x: number, y: number, r: number, color = "#fffbe4") {
      c.save();
      c.translate(x, y);
      c.scale(r, r);
      c.fillStyle = color;
      c.fill(star);
      c.restore();
    }
    const dust = Array.from({ length: 110 }, (_, i) => ({
      a: i * 2.4,
      dist: 0.36 + Math.random() * 0.7,
      delay: Math.random() * 0.66,
      size: 2 + Math.random() ** 2 * 12,
    }));
    let frame = 0,
      release = -1;
    const start = performance.now();
    function draw(now: number) {
      const t = (now - start) / 1000;
      if (release < 0 && arrived.current) release = Math.max(t, 0.19);
      const u = release < 0 ? 0 : Math.max(0, t - release);
      const h = 600,
        w = (h * el.clientWidth) / Math.max(1, el.clientHeight);
      const density = Math.min(
        2,
        Math.max(1, (el.clientHeight * devicePixelRatio) / h),
      );
      if (
        el.width !== Math.round(w * density) ||
        el.height !== Math.round(h * density)
      ) {
        el.width = Math.round(w * density);
        el.height = Math.round(h * density);
      }
      c.setTransform(density, 0, 0, density, 0, 0);
      c.clearRect(0, 0, w, h);
      if (u > 1.24) return;
      frame = requestAnimationFrame(draw);
      const entry = ease(t / 0.32),
        cast = ease(u / 0.26);
      const x = w * (0.91 - 0.14 * entry - 0.065 * cast);
      const y = -105 + 205 * entry + 26 * cast + 5 * Math.sin(5 * t);
      const scale = Math.min(1, w / 740);
      const cx = w / 2,
        radius = Math.min(256, w * 0.43);
      const visible = clamp((0.78 - u) / 0.32);
      if (visible) {
        c.globalAlpha = visible;
        glow(
          c,
          x,
          y,
          scale * (90 + 12 * Math.sin(t * 6) + 70 * Math.sin(cast * Math.PI)),
        );
        c.save();
        c.translate(x, y);
        c.scale(scale, scale);
        c.rotate(-1.83 + 1.49 * entry - 0.57 * cast + 0.06 * Math.sin(t * 5));
        wand(c);
        c.restore();
        for (let i = 0; i < 14; i++) {
          const a = i * 2.4 + t,
            r = scale * (48 + 28 * Math.sin(i * 6.7 + t * 2));
          spark(
            x + r * Math.cos(a),
            y + r * Math.sin(a),
            scale * (5 + 5 * Math.cos(5 * t + i)),
          );
        }
      }
      if (!u) return;
      c.save();
      c.globalCompositeOperation = "lighter";
      // A short arc from the jewel, then two ribbons orbit down to the hem.
      const p = clamp(u / 0.25);
      c.globalAlpha = clamp((0.4 - u) / 0.19);
      c.beginPath();
      c.moveTo(x, y);
      for (let j = 0; j <= 38; j++) {
        const a = (p * j) / 38;
        const px =
            x + (cx + radius * 0.58 - x) * a + 45 * Math.sin(a * Math.PI),
          py = y + (185 - y) * a;
        c.lineTo(px, py);
        if (j % 6 === 0) spark(px, py, 5 + j * 0.23);
        if (j === 38) glow(c, px, py, 38);
      }
      c.strokeStyle = "#ffce88";
      c.lineWidth = 2;
      c.stroke();
      for (let k = 0; k < 2; k++) {
        const progress = (u - 0.18 - k * 0.07) / 0.69;
        if (progress <= 0) continue;
        for (let i = 0; i < 66; i++) {
          const f = i / 66,
            a = progress - f * 0.37;
          if (a < 0 || a > 1.1) continue;
          const phase = a * 2.1 * tau + k * Math.PI;
          const r = radius * (0.58 + 0.45 * a);
          const px = cx + r * Math.cos(phase),
            py = 185 + 390 * a + 22 * Math.sin(phase);
          c.globalAlpha =
            (1 - f) *
            (0.54 + 0.38 * Math.sin(phase)) *
            clamp((1.16 - progress) * 4);
          if (i === 0) glow(c, px, py, 56);
          c.fillStyle = k ? "#ff719e" : "#ffcd71";
          c.beginPath();
          c.ellipse(px, py, 11, 2 + 4 * (1 - f), -0.12, 0, tau);
          c.fill();
          if (i % 6 === 0) spark(px, py - 6, 13 * (1 - f));
        }
      }
      for (const d of dust) {
        const age = (u - 0.12 - d.delay) / 0.46;
        if (age < 0 || age > 1) continue;
        const px = cx + radius * d.dist * Math.cos(d.a) * (0.68 + age * 0.55);
        const py = 182 + 520 * d.delay + 55 * Math.sin(d.a) - age * 65;
        c.globalAlpha = Math.sin(age * Math.PI) * 0.92;
        if (d.size > 10) glow(c, px, py, d.size * 2);
        spark(px, py, d.size, d.a % 3 < 1 ? "#ffaab1" : "#fff6ac");
      }
      c.restore();
    }
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, []);
  return <canvas ref={canvas} aria-hidden="true" className="spell" />;
}
