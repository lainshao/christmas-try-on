import { garmentURL } from "@/lib/tree-assets";
import { measureBody, patterns, pinRow, type Joint } from "./local-fit";

export async function garmentTexture(id: string) {
  const image = new Image();
  image.src = garmentURL(id);
  await image.decode();
  const fabric = document.createElement("canvas");
  fabric.width = 900;
  fabric.height = 1200;
  const ctx = fabric.getContext("2d")!;
  ctx.scale(3, 3);
  ctx.clip(new Path2D(patterns[id].outline));
  ctx.drawImage(image, ...patterns[id].frame);
  return { id, fabric };
}
type Outfit = Awaited<ReturnType<typeof garmentTexture>>;
type Point = { x: number; y: number };

// The illustration is mapped to a surface between measured cross sections.
// Counter-mirror the fabric so the embroidery reads as on the catalogue card.
export function dressPerson(
  ctx: CanvasRenderingContext2D,
  person: HTMLCanvasElement,
  pose: Joint[],
  outfit: Outfit,
) {
  const body = measureBody(pose);
  const pattern = patterns[outfit.id];
  const pins = pattern.rows.map((row) => pinRow(row, body, pattern.floor));
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.drawImage(person, 0, 0);
  ctx.save();
  for (let i = 1; i < pins.length; i++) {
    const a = pins[i - 1],
      b = pins[i];
    const height = b.top - a.top;
    const count = Math.ceil(height / 3);
    for (let j = 0; j < count; j++) {
      const t = j / count;
      const mix = (v: number, w: number) => v + (w - v) * t;
      const scale = mix(a.scale, b.scale);
      const center = mix(a.center, b.center);
      const left = mix(a.x, b.x) + center * scale;
      const slope = Math.tan(mix(a.angle, b.angle)) * scale;
      const sy = mix(a.y, b.y) * 3;
      const sh = ((b.y - a.y) * 3) / count;
      const dh = height / count;
      ctx.setTransform(-scale, -slope, 0, 1, left, mix(a.top, b.top) + center * slope);
      ctx.drawImage(outfit.fabric, 0, sy, 900, sh * (1 + 1.6 / dh), 0, 0, 300, dh + 1.6);
    }
  }
  ctx.restore();

  function sleeve(a: Point, b: Point, r: number) {
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(Math.atan2(a.x - b.x, b.y - a.y));
    ctx.beginPath();
    ctx.roundRect(-r, -r, r * 2, length + r * 1.35, r * 0.8);
    ctx.clip();
    ctx.drawImage(
      outfit.fabric,
      // A swatch inside the left chest, in 3× canvas pixels.
      354,
      246,
      60,
      93,
      -r,
      -r,
      r * 2,
      length + r * 1.35,
    );
    const edge = ctx.createLinearGradient(-r, 0, r, 0);
    edge.addColorStop(0, "#24110265");
    edge.addColorStop(0.38, "#fff8df38");
    edge.addColorStop(1, "#2b1d1040");
    ctx.fillStyle = edge;
    ctx.fillRect(-r, -r, r * 2, length + r * 1.35);
    ctx.restore();
  }
  // Put visible arms back in front of the garment during a wave.
  for (let side = 0; side < 2; side++) {
    const shoulder = pose[11 + side],
      elbow = pose[13 + side],
      wrist = pose[15 + side],
      finger = pose[19 + side];
    const { sleeves } = pattern;
    const longSleeves = sleeves === "long" || sleeves === "coat";
    if (sleeves && elbow.visibility > 0.45) {
      sleeve(
        shoulder,
        sleeves === "short" ? { x: (shoulder.x + elbow.x) / 2, y: (shoulder.y + elbow.y) / 2 } : elbow,
        body.width * (sleeves === "coat" ? 0.22 : 0.158),
      );
      if (longSleeves && wrist.visibility > 0.45)
        sleeve(elbow, wrist, body.width * (sleeves === "coat" ? 0.178 : 0.136));
    }
    if (wrist.visibility < 0.5 || wrist.z > shoulder.z + 0.08) continue;
    ctx.save();
    const area = new Path2D();
    function capsule(a: Point, b: Point, r: number) {
      const segment = new Path2D();
      const len = Math.hypot(a.x - b.x, a.y - b.y);
      segment.roundRect(-r, -r, len + r * 2, 2 * r, r);
      area.addPath(
        segment,
        new DOMMatrix().translate(a.x, a.y).rotate((Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI),
      );
    }
    if (!longSleeves && elbow.visibility > 0.4) capsule(elbow, wrist, body.width * 0.103);
    if (finger.visibility > 0.4) capsule(wrist, finger, body.width * 0.128);
    if (outfit.id === "noir-gown") {
      // Approximate the velvet on the visible arm in local-only preview.
      if (elbow.visibility > 0.4)
        capsule(
          elbow,
          {
            x: elbow.x + (shoulder.x - elbow.x) * 0.25,
            y: elbow.y + (shoulder.y - elbow.y) * 0.25,
          },
          body.width * 0.108,
        );
      ctx.filter = "grayscale(1) brightness(0.14)";
    }
    ctx.clip(area);
    ctx.drawImage(person, 0, 0);
    ctx.restore();
  }
}
