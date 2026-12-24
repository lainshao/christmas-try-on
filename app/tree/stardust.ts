import { smooth } from "@/lib/tree-intro";

// A pen centreline in a 1000 x 240 box. Weight follows the downstrokes.
// Sampling our own curves keeps the swashes intact on machines without script fonts.
const script = [
  "M82 118 C126 148 202 39 102 64 C22 84 -7 196 96 172 C165 156 180 55 252 24 C223 56 202 109 190 137 C221 101 271 46 309 28 C282 56 185 174 239 157",
  "M245 126 C277 116 291 81 269 91 C245 102 223 163 269 130 Q286 117 303 90 Q289 109 307 104 Q319 101 320 96 C293 132 292 158 331 119 L355 89 Q342 109 356 104 Q365 102 371 96 C344 134 347 157 385 117",
  "M407 90 C353 166 392 145 434 91 C411 128 377 217 317 215 C264 213 292 152 377 158 C452 161 497 227 585 201 C635 185 608 159 553 184",
  "M532 102 C593 95 650 -1 554 28 C442 61 423 185 503 156 C567 133 565 77 526 111 M497 103 C373 85 498 -3 576 39",
  "M543 129 C578 97 653 7 618 31 C595 46 571 99 548 138 C576 100 610 69 591 104 C561 151 590 149 625 97 L630 89 Q618 109 634 103 L648 96 C614 145 642 157 686 91 C638 157 684 144 723 86 C703 103 726 133 699 138 C678 143 695 117 705 128 Q721 143 754 96 L786 51 C742 113 717 171 781 110 M697 68 l5 -6 l-3 6 l-3 -2 M732 80 Q766 73 809 76",
  "M772 122 L798 89 L769 138 C797 96 834 68 810 106 L789 138 C830 80 853 77 828 110 C803 150 837 146 854 117 M889 99 C885 64 815 147 854 137 Q871 132 899 88 C855 156 898 155 940 87 C924 104 947 135 919 138 C892 141 917 102 931 133 C955 159 989 92 962 101 C946 107 1005 179 938 184 C852 190 745 130 625 172",
];
function lettering() {
  const anchors: number[][] = [];
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  for (const [stroke, d] of script.entries()) {
    path.setAttribute("d", d);
    const len = path.getTotalLength();
    let prev = path.getPointAtLength(0);
    for (let i = 1; i < len; i += 1.3) {
      const p = path.getPointAtLength(i);
      const down = Math.max(
        0,
        Math.min(1, (p.y - prev.y) * 0.57 + (prev.x - p.x) * 0.4),
      );
      anchors.push([
        p.x - 500,
        p.y - 120,
        0.7 + down ** 3 * 3.1,
        stroke < 3 ? 0 : 1,
      ]);
      prev = p;
    }
  }
  return anchors;
}

const tau = Math.PI * 2;
const HAT_SCALE = 0.68;
export function makeStardust(glint: HTMLCanvasElement) {
  let seed = 227;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const noise = () => random() + random() + random() - 1.5;
  const ink = lettering();
  const cloud = Array.from({ length: 32500 }, (_, i) => {
    const [tx, ty, width, line] = ink[Math.floor(random() * ink.length)];
    const a = random() * tau;
    const u = random(),
      phase = random() * tau;
    let x,
      y,
      z,
      red = false;
    if (i % 10 < 6) {
      // Swept, pleated velvet cone. Each section is perpendicular to the bend.
      const t = 1 - Math.sqrt(random()),
        b = 1 - t;
      const cx =
        -66 * b ** 3 - 3 * 58 * b * b * t + 3 * 163 * b * t * t + 251 * t ** 3;
      const cy =
        190 * b ** 3 - 3 * 232 * b * b * t - 3 * 383 * b * t * t - 56 * t ** 3;
      const theta = Math.atan2(
        8 * b * b + 442 * b * t + 88 * t * t,
        422 * b * b + 302 * b * t - 327 * t * t,
      );
      const r =
        (249 * b ** 1.29 + 13) *
          (1 +
            0.054 * Math.cos(a * 7 + t * 6) * b +
            0.029 * Math.sin(19 * t + 4 * a)) +
        noise() * 8;
      x = cx + Math.cos(theta) * r * Math.cos(a);
      y = cy + Math.sin(theta) * r * Math.cos(a);
      z = r * Math.sin(a) * 0.87;
      red = true;
    } else if (i % 10 === 6) {
      const r = 76 + noise() * 13,
        d = 2 * random() - 1;
      x = 251 + Math.cos(a) * r * Math.sqrt(1 - d * d);
      y = -14 + r * d;
      z = Math.sin(a) * r * Math.sqrt(1 - d * d);
    } else {
      const v = random() * tau;
      const r = 259 + 32 * Math.cos(v) + noise() * 14;
      x = -66 + r * Math.cos(a);
      z = r * Math.sin(a) * 0.85;
      y = 197 + 43 * Math.sin(v) + noise() * 34 + Math.cos(a) * 12;
    }
    const spread = width * (random() < 0.12 ? 5 : 1);
    return {
      line,
      tx: tx + noise() * spread,
      ty: ty + noise() * spread,
      x,
      y,
      z,
      red,
      phase,
      u,
      a,
      radius: random() ** 2,
      depth: noise(),
      power: random() ** 4,
    };
  });
  function comet(
    ctx: CanvasRenderingContext2D,
    t: number,
    life: number,
    dir: number,
  ) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const l = smooth(t * 5) * smooth((1 - t) * 4);
    for (let i = 0; i < 240; i++) {
      const f = i / 240,
        v = t - f * 0.31;
      const angle = v * 9.4 + dir * 2.5;
      const x = Math.sin(angle) * (452 - 90 * v);
      const y = dir * (252 - 501 * v) + Math.cos(angle) * 72;
      const r = i === 0 ? 37 : 4.4 - 3 * f;
      ctx.globalAlpha = l * life * (1 - f) ** 1.6;
      ctx.drawImage(glint, x - r, y - r, r * 2, r * 2);
      const dust = cloud[i];
      const s = 2 + 3 * dust.u;
      ctx.drawImage(
        glint,
        x + dust.depth * f * 37 - s,
        y + Math.sin(dust.phase) * f * 24 - s,
        s * 2,
        s * 2,
      );
    }
    ctx.restore();
  }
  return (
    ctx: CanvasRenderingContext2D,
    t: number,
    side: number,
    heading: DOMRect,
    stage: DOMRect,
  ) => {
    const unit = side / 1000;
    const cx = (heading.left - stage.left + heading.width / 2) / unit - 500;
    const cy = (heading.top - stage.top + heading.height / 2) / unit - 500;
    const stacked = heading.height > heading.width * 0.24;
    const inkScale = heading.width / unit / (stacked ? 600 : 1110);
    const lineHeight = heading.height / unit;
    const lift = stacked ? lineHeight * 0.246 : 0;
    const inkHeight = Math.min(inkScale, lineHeight / (stacked ? 343 : 183));
    const sweep = t * 870 - 30;
    const spin = 0.13 + 6.22 * smooth((t - 2.22) / 1.94);
    const cos = Math.cos(spin),
      sin = Math.sin(spin);
    ctx.save();
    ctx.translate(side / 2, side / 2);
    ctx.scale(unit, unit);
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < cloud.length; i++) {
      const p = cloud[i];
      const f = smooth(
        (t - 1.32 - 0.37 * (p.tx / 1000 + 0.5) - p.u * 0.34) / 0.85,
      );
      const release = smooth((t - 3.78 - p.u * 0.42 + p.y * 0.00042) / 0.92);
      if (release === 1 || (i > 14200 && !f)) continue;
      const angle = p.a + f * 4 + release * 5;
      const swirl = 4 * f * (1 - f);
      const r =
        (216 + 201 * p.radius) * swirl + release * (245 + 198 * p.radius);
      const z = p.z * cos - p.x * sin;
      const projection = HAT_SCALE * (1 + z / 2600);
      const penX = stacked ? (p.line ? p.tx - 212 : p.tx + 309) : p.tx;
      const penY = p.ty * inkHeight + (p.line ? lift : -lift);
      const x =
        (cx + penX * inkScale) * (1 - f) +
        (p.x * cos + p.z * sin) * projection * f * (1 - release) +
        Math.sin(angle) * r * (0.32 + 0.68 * f);
      const y =
        (cy + penY) * (1 - f) -
        85 * swirl +
        p.y * projection * f * (1 - release) +
        swirl * (110 * p.depth + Math.cos(angle) * 61) +
        release * (225 + 125 * p.depth + Math.cos(angle) * 50);
      const twinkle = Math.sin(t * (3 + p.u * 4) + p.phase);
      const wave = Math.exp(-(((p.tx + 500 - sweep) / 90) ** 2));
      const inkReveal =
        0.17 + 0.83 * smooth((t - (p.tx + 500) * 0.00051 + 0.1) / 0.28);
      const intensity =
        inkReveal * (0.177 + 0.226 * p.power + wave * 0.51) * (1 - f) +
        (0.235 + 0.55 * p.power) * (z < 0 ? 0.55 : 1) * f;
      const alpha =
        intensity *
        (0.78 + 0.22 * twinkle) *
        (1 - release) *
        (i > 14200 ? f : 1);
      const size = (1.15 + p.radius * 1.75) * (1 + f * (1.84 * HAT_SCALE - 1));
      ctx.globalAlpha = alpha;
      ctx.fillStyle =
        p.red && f > 0.76 && release < 0.48
          ? p.power > 0.96
            ? "#ff7c6d"
            : "#f5071a"
          : f > 0.8 && release < 0.5
            ? "#fff0e6"
            : "#ffd18c";
      ctx.fillRect(x - size / 2, y - size / 2, size, size);
      if (i % 39 === 0 && twinkle > 0.72) {
        const s = (twinkle - 0.72) * 23 + 2;
        ctx.globalAlpha = Math.min(1, alpha * 1.8);
        ctx.drawImage(glint, x - s, y - s, 2 * s, 2 * s);
        if (i % 195 === 0) {
          ctx.drawImage(glint, x - s * 2, y - s / 3, 4 * s, (s * 2) / 3);
          ctx.drawImage(glint, x - s / 3, y - s * 2, (s * 2) / 3, 4 * s);
        }
      }
    }
    ctx.restore();
    // A pair of trails sketches the space where the hat is about to form.
    if (t < 2.3) {
      ctx.save();
      ctx.translate(side / 2, side / 2);
      ctx.scale(unit, unit);
      ctx.globalCompositeOperation = "lighter";
      const fade =
        (0.15 + 0.85 * smooth((t - 0.2) / 0.9)) *
        (1 - smooth((t - 1.35) / 0.95));
      for (let i = 0; i < 2600; i++) {
        const p = cloud[i];
        const a = p.a + t * (1.2 + p.u * 0.25);
        const r = 290 - 90 * p.u + 48 * p.depth;
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r * 0.38 - x * 0.22 + (p.u - 0.5) * 310;
        const s = 1.4 + p.power * 7;
        ctx.globalAlpha = fade * (0.3 + p.power * 0.49);
        ctx.drawImage(glint, x - s, y - s, s * 2, s * 2);
      }
      comet(ctx, 0.19 + t * 0.35, fade, 1);
      comet(ctx, 0.19 + t * 0.35, fade * 0.8, -1);
      ctx.restore();
    }
    const travel = t < 3.5 ? (t - 1.27) / 1.6 : (t - 3.78) / 1.38;
    if (travel > 0 && travel < 1) {
      ctx.save();
      ctx.translate(side / 2, side / 2);
      ctx.scale(unit, unit);
      comet(ctx, travel, 1, 1);
      comet(ctx, travel, 0.76, -1);
      ctx.restore();
    }
  };
}

// Small radial fireworks appear in the gaps between the lit coils.
export function fireworks(
  ctx: CanvasRenderingContext2D,
  time: number,
  glow: HTMLCanvasElement,
  opacity: number,
) {
  const palette = ["#ff596a", "#72ffd2", "#ffce75", "#c1ddff"];
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 22; i++) {
    const level = 1 - i / 25;
    const x = 500 + Math.sin(i * 2.43 - 1.1) * level * 285;
    const y = 845 - 30 * i + Math.cos(i * 5) * 18;
    const age = (time - 1.12 - i * 0.041 - (i % 3) * 0.16) % 1;
    if (age < 0) continue;
    const r = (44 + level * 50) * (1 - (1 - age) ** 3);
    ctx.fillStyle = palette[i % 4];
    ctx.globalAlpha = opacity * 0.75 * (1 - age);
    const halo = 21 + 25 * age;
    ctx.drawImage(glow, x - halo, y - halo, 2 * halo, 2 * halo);
    for (let j = 0; j < 104; j++) {
      const a = j * 2.4;
      const dx = Math.cos(a) * Math.sqrt(1 - (j / 52 - 1) ** 2);
      const dy = Math.sin(a) * Math.sqrt(1 - (j / 52 - 1) ** 2);
      const reach = r * (0.78 + 0.21 * Math.sin(j * 13));
      for (let k = 0; k < 6; k++) {
        const length = reach * (1 - k * 0.047);
        ctx.globalAlpha = opacity * (1 - age) ** 1.3 * (1 - k / 6) * 0.89;
        const s = k === 0 ? 4.5 : 3.2;
        ctx.fillRect(x + dx * length, y + dy * length + age ** 2 * 26, s, s);
      }
    }
  }
  ctx.restore();
}
