import { PART_MS, smooth, opening } from "@/lib/tree-intro";

import { makeStardust, fireworks } from "./stardust";

// All coordinates are in a 1000-unit square, aligned with the hanging prints.
export function illuminate(
  canvas: HTMLCanvasElement,
  stage: HTMLElement,
  motion: {
    turn: number;
    angle: number;
    x: number;
    y: number;
    burst: number;
    replay: number;
  },
  onRotate: (angle: number) => void,
) {
  const ctx = canvas.getContext("2d")!;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let seed = 1862;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function glow(color: string, ball = false) {
    const c = document.createElement("canvas");
    c.width = c.height = 72;
    const g = c.getContext("2d")!;
    const fill = g.createRadialGradient(
      ball ? 24 : 36,
      ball ? 18 : 36,
      0,
      36,
      36,
      36,
    );
    fill.addColorStop(0, "#fffce6");
    if (ball) {
      fill.addColorStop(0.18, color);
      fill.addColorStop(0.63, "#330e09");
      fill.addColorStop(0.88, color);
      fill.addColorStop(1, "#32180c");
    } else {
      fill.addColorStop(0.09, "#fff7c4");
      fill.addColorStop(0.17, color);
      fill.addColorStop(0.38, color + "50");
      fill.addColorStop(1, color + "00");
    }
    g.fillStyle = fill;
    g.beginPath();
    g.arc(36, 36, 36, 0, Math.PI * 2);
    g.fill();
    return c;
  }
  const light = glow("#ffcc81"),
    ice = glow("#fff6ce"),
    ruby = glow("#cb3048", true),
    gold = glow("#ffc656", true);
  const snow = Array.from({ length: 575 }, () => [
    rand(),
    rand(),
    rand(),
    rand() * 6,
  ]);
  const points = Array.from({ length: 4700 }, (_, i) => {
    const t = Math.sqrt(rand()),
      a = rand() * Math.PI * 2;
    const r =
      (18 + 354 * t) *
      (1 - 0.22 * ((t * 6) % 1)) *
      (0.5 + 0.57 * Math.sqrt(rand()));
    return {
      a,
      r,
      y: 118 + t * 756 + rand() * 28,
      size: 1 + rand() * 3,
      phase: rand() * 6,
      kind: i % 71 === 0 ? 3 : i % 8 === 0 ? 2 : i % 3 === 0 ? 1 : 0,
    };
  });
  const sparks = Array.from({ length: 170 }, () => ({
    angle: rand() * Math.PI * 2,
    range: 35 + rand() * 230,
    age: rand(),
    size: 3 + rand() * 9,
  }));
  const dust = reduced ? null : makeStardust(ice);
  const bloom = document.createElement("canvas");
  const blur = bloom.getContext("2d")!;
  const root = canvas.parentElement!;
  const title = root.querySelector("h1")!;
  const start = performance.now();
  let skip = process.env.NEXT_PUBLIC_TREE_PLATFORM === "mini",
    previousReplay = motion.replay;
  const skipIntro = (event?: MouseEvent) => {
    if (
      event?.target instanceof Element &&
      event.target.closest("button, a, select")
    )
      return;
    if (stage.dataset.lit !== "done") skip = true;
  };
  const key = (e: KeyboardEvent) => {
    if (
      e.code === "Space" &&
      e.target === document.body &&
      stage.dataset.lit !== "done"
    ) {
      skipIntro();
      e.preventDefault();
    }
  };
  root.addEventListener("click", skipIntro);
  window.addEventListener("keydown", key);
  let id = 0,
    last = -100;
  function paint(now: number) {
    id = requestAnimationFrame(paint);
    if (document.hidden || stage.parentElement?.hasAttribute("inert")) return;
    if (motion.replay !== previousReplay) {
      skip = false;
      previousReplay = motion.replay;
    }
    const elapsed = (now - Math.max(start, motion.replay)) / 1000;
    const parting = elapsed < 0 && !reduced;
    const split = parting ? smooth(1 + (elapsed * 1000) / PART_MS) : 0;
    const intro = opening(elapsed, reduced || parting || skip);
    if (now - last < (reduced ? 120 : 15)) return;
    last = now;
    const box = canvas.getBoundingClientRect(),
      st = stage.getBoundingClientRect();
    if (!st.width) return;
    const scale = Math.min(
      devicePixelRatio,
      2,
      2048 / Math.max(box.width, box.height),
    );
    const w = Math.round(box.width * scale),
      h = Math.round(box.height * scale);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const time = reduced ? 2 : (now - start) / 1000;
    ctx.scale(scale, scale);
    const { settle, local } = intro;
    // The greeting occupies the live heading. Both ends follow layout on resize.
    if (!intro.done || parting || stage.dataset.lit !== "done") {
      title.style.opacity = String(parting ? 1 - split : intro.title);
    }
    if (local < 1 && dust) {
      const heading = title.getBoundingClientRect();
      ctx.save();
      ctx.translate(st.left - box.left, st.top - box.top);
      dust(ctx, elapsed, st.width, heading, st);
      ctx.restore();
    }
    for (const [x, y, s, p] of snow) {
      const sx = x * box.width + Math.sin(time * 0.4 + p) * 15,
        sy = (y * box.height + time * (7 + 21 * s)) % box.height;
      ctx.globalAlpha =
        (0.23 + 0.42 * s) * (0.5 + 0.5 * intro.snow) * (x > 0.45 ? 1 : 0.2);
      if (s > 0.76) {
        const radius =
          (4 + s ** 12 * (1 - settle) * 10) * Math.min(1, st.width / 660);
        ctx.drawImage(ice, sx - radius, sy - radius, radius * 2, radius * 2);
      } else {
        ctx.fillStyle = "#fff4cb";
        ctx.fillRect(sx, sy, 0.6 + s * 1.4, 0.6 + s * 1.4);
      }
    }
    function expose() {
      if (settle === 1) return;
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      const intensity = 1 - settle;
      if (intensity > 0) {
        // A downsampled copy gives each grain both a fine core and a broad halo.
        if (
          bloom.width !== Math.ceil(w / 5) ||
          bloom.height !== Math.ceil(h / 5)
        ) {
          bloom.width = Math.ceil(w / 5);
          bloom.height = Math.ceil(h / 5);
        }
        blur.clearRect(0, 0, bloom.width, bloom.height);
        blur.drawImage(canvas, 0, 0, bloom.width, bloom.height);
        ctx.globalCompositeOperation = "lighter";
        for (const size of [4, 18]) {
          ctx.filter = "blur(" + size * scale + "px)";
          ctx.globalAlpha =
            intensity * (0.6 - 0.42 * smooth((local + 0.2) / 0.55));
          ctx.drawImage(bloom, 0, 0, w, h);
        }
        ctx.filter = "none";
      }
      ctx.restore();
    }
    // Single coordinate system for the spiral, the branches and interactive prints.
    ctx.translate(st.left - box.left, st.top - box.top);
    ctx.scale(st.width / 1000, st.width / 1000);
    // Narrow the silhouette slightly until the polaroids need their full width.
    ctx.translate(500, 0);
    ctx.scale(0.89 + 0.11 * settle, 1);
    ctx.translate(-500, 0);
    if (parting) {
      if (stage.dataset.lit !== "part") stage.dataset.lit = "part";
    } else if (intro.photos) {
      const phase = intro.done ? "done" : "reveal";
      if (stage.dataset.lit !== phase) stage.dataset.lit = phase;
    } else if (stage.dataset.lit) delete stage.dataset.lit;
    if (local < 0) {
      expose();
      return;
    }
    const front = 1 - intro.climb;
    const diff = motion.turn - motion.angle;
    if (diff !== 0) {
      motion.angle =
        reduced || Math.abs(diff) < 0.002
          ? motion.turn
          : motion.angle + diff * 0.42;
      onRotate(motion.angle);
    }
    const rot = motion.angle;
    function sprite(
      pic: HTMLCanvasElement,
      x: number,
      y: number,
      r: number,
      alpha = 1,
    ) {
      ctx.globalAlpha = Math.min(1, alpha) * (1 - split);
      ctx.drawImage(pic, x - r, y - r, r * 2, r * 2);
    }
    function star(x: number, y: number, r: number, thin: number) {
      ctx.beginPath();
      for (let i = 0; i < 16; i++) {
        const a = (Math.PI * i) / 8,
          l = r * (i % 2 ? thin : i % 4 ? 0.52 : 1);
        ctx.lineTo(x + Math.sin(a) * l, y + Math.cos(a) * l);
      }
      ctx.closePath();
      ctx.fillStyle = "#fff6c8";
      ctx.fill();
    }
    for (const p of points) {
      // Gather each layer of dust into the tree just behind the climbing light.
      const formed =
        intro.climb === 1
          ? 1
          : smooth(((p.y - 118) / 784 - front + 0.08 + p.phase * 0.018) / 0.18);
      if (!formed) continue;
      const drifting = (1 - formed) ** 2;
      const a = p.a + rot + drifting * 0.85;
      const z = Math.cos(a),
        x =
          500 +
          Math.sin(a) * (p.r + 105 * drifting + split * (240 + p.phase * 51));
      const y =
        p.y +
        z * p.r * 0.115 +
        Math.sin(time + p.phase) * 2 +
        47 * drifting +
        split * (p.phase - 3) * 42;
      const f = 0.6 + 0.4 * Math.sin(time * 2 + p.phase);
      const alpha = (0.66 + 0.34 * z) * formed;
      const near = Math.max(
        0,
        1 - ((motion.x - x) ** 2 + (motion.y - y) ** 2) / 26000,
      );
      if (p.kind === 3)
        sprite(
          p.phase > 2 ? ruby : gold,
          x,
          y,
          (9 + 2 * p.size) * (1 + 0.23 * z),
          alpha * settle * 0.72,
        );
      else if (p.kind === 2) {
        sprite(
          light,
          x,
          y,
          4 + p.size * (2 + f * 3 + near * 5),
          alpha * (0.42 + f + near) * (0.27 + 0.73 * settle),
        );
        if (p.phase > 5.65 && z > 0) star(x, y, 3 + f * 10, 0.1);
      } else {
        ctx.globalAlpha = alpha * (0.45 + 0.52 * f) * (1 - split);
        ctx.fillStyle =
          p.kind === 1 ? "#ffdb83" : p.phase > 3 ? "#ebb193" : "#d18656";
        ctx.fillRect(x, y, p.size, p.size);
      }
    }
    // The comet and the finished strand share the same helical path.
    for (let i = Math.ceil(front * 1250); i < 1250; i++) {
      const t = i / 1250,
        a = t * 29 + rot,
        r = 16 + 394 * t;
      const x = 500 + Math.sin(a) * (r + split * 460),
        z = Math.cos(a),
        y = 115 + 762 * t + z * r * 0.125;
      const wake = intro.done
        ? 0
        : Math.max(0, 1 - (t - front) * 7) * (1 - intro.star);
      const intensity = 0.55 + 0.43 * z + wake * 0.34;
      sprite(
        light,
        x,
        y,
        (6 + (i % 7) * 1.6 + 8 * wake) * (0.61 + 0.28 * settle),
        intensity,
      );
      if (i % 9 === 0)
        sprite(ice, x + Math.sin(i) * 12, y + Math.cos(i) * 13, 8, intensity);
      if (i % 50 === 0 && z > 0.3)
        star(x, y, 12 + 6 * Math.sin(i + time * 3), 0.13);
    }
    ctx.save();
    ctx.translate(500, 920);
    ctx.scale(1, 0.105);
    sprite(
      light,
      0,
      0,
      510,
      intro.done ? 0.26 : smooth(local / 0.35) * (0.26 + 0.06 * (1 - settle)),
    );
    ctx.restore();

    if (intro.star < 1) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      // A narrow trail connects even on displays rendering fewer frames.
      const tail = Math.min(0.16, intro.climb);
      const life = 1 - intro.star;
      for (let i = 0; i < 145; i++) {
        const u = i / 144,
          t = front + tail * u;
        const a = t * 29 + rot,
          radius = 16 + 394 * t;
        const x = 500 + Math.sin(a) * radius;
        const y = 115 + 762 * t + Math.cos(a) * radius * 0.125;
        if (i === 0) {
          sprite(light, x, y, 65, life * 0.65);
          sprite(ice, x, y, 28, life);
          star(x, y, 27, 0.13);
        }
        sprite(ice, x, y, 5 + 6 * (1 - u), life * (1 - u) ** 2 * 0.52);
        const dust = sparks[i];
        sprite(
          light,
          x + Math.cos(dust.angle) * dust.range * u * 0.39,
          y + Math.sin(dust.angle) * dust.range * u * 0.32,
          dust.size,
          life * (1 - u),
        );
      }
      ctx.restore();
    }

    if (settle < 1) {
      fireworks(ctx, local, ice, 1 - settle);
      ctx.save();
      ctx.globalAlpha = smooth(local / 0.5) * (1 - settle) * 0.52;
      ctx.fillStyle = "#ffbb6e";
      for (const p of points) {
        const x = 500 + Math.sin(p.a) * p.r * 1.45;
        const y = 922 + Math.cos(p.phase) * p.r * 0.048;
        ctx.fillRect(x, y, 1.8, 1.3);
      }
      ctx.restore();
    }
    if (intro.star > 0) {
      const { star: lit, flare } = intro;
      const pulse = (1 + 0.08 * Math.sin(time * 2.3)) * lit;
      sprite(
        light,
        500,
        91,
        (143 + 46 * flare) * pulse,
        (0.43 + 0.39 * settle) * lit,
      );
      sprite(ice, 500, 91, (47 + 15 * flare) * lit, lit);
      ctx.save();
      ctx.translate(500, 91);
      ctx.rotate((1 - lit) * 0.6);
      star(0, 0, (46 + 12 * flare + 17 * settle) * pulse, 0.2);
      ctx.scale(1 + flare * 1.8, 1);
      ctx.globalAlpha = 0.8 * lit * (1 - split);
      const glint = ctx.createLinearGradient(-145, 0, 145, 0);
      glint.addColorStop(0, "#ffc86300");
      glint.addColorStop(0.5, "#fffbd9");
      glint.addColorStop(1, "#ffc86300");
      ctx.fillStyle = glint;
      ctx.fillRect(-145, -1, 290, 2);
      ctx.restore();
    }
    if (!intro.done && local > 1.72) {
      // A single spray of sparks falls past the star as the prints settle.
      const age = (local - 1.72) / 1.4;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (const spark of sparks) {
        const t = (age - spark.age * 0.1) * (1 + spark.age * 0.6);
        if (t < 0 || t >= 1) continue;
        const reach = spark.range * (1 - (1 - t) ** 3);
        const x = 500 + Math.sin(spark.angle) * reach * 1.38;
        const y = 91 + Math.cos(spark.angle) * reach * 0.68 + 670 * t * t;
        const alpha = (1 - t) * (0.7 + 0.3 * Math.cos(t * 20 + spark.angle));
        sprite(spark.age > 0.53 ? light : ice, x, y, spark.size, alpha);
        if (spark.size > 10) star(x, y, (1 - t) * 10, 0.1);
      }
      ctx.restore();
    }
    expose();
    const b = (now - motion.burst) / 720;
    if (b >= 0 && b < 1 && !reduced)
      for (let i = 0; i < 120; i++) {
        const r = (1 - (1 - b) ** 3) * (75 + 2.3 * i);
        sprite(
          i % 2 ? light : ice,
          motion.x + r * Math.cos(i * 1.7),
          motion.y + r * Math.sin(i * 1.7),
          14 * (1 - b),
          1 - b,
        );
      }
  }
  paint(start);
  return () => {
    cancelAnimationFrame(id);
    root.removeEventListener("click", skipIntro);
    window.removeEventListener("keydown", key);
  };
}
