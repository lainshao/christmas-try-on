// The wardrobe renderer and canvas share a 300 × 400 coordinate system.
// Rows pin a source span to a fraction of shoulder width. Height 0 is
// the shoulder line, 1 the hips, and 2.65 the approximate ankle line.
export type FitRow = [y: number, height: number, sourceWidth: number, width: number, center?: number];

type Sleeves = "short" | "elbow" | "long" | "coat";
export type Pattern = {
  frame: [x: number, y: number, width: number, height: number];
  outline: string;
  bodice: string;
  skirt: string;
  rows: FitRow[];
  floor: boolean;
  sleeves?: Sleeves;
};

// The upper and lower pieces meet at the waist (y = 128). Flat sleeves
// and gloves are separate so they can follow the arms in live preview.
const sweetheart = "Q111 105 102 65 Q109 24 150 61 Q191 24 198 65 Q189 105 187 128";
const scoop = "Q104 83 97 77 Q108 62 105 43 L127 36 Q150 105 173 36 L195 43 Q192 62 203 77 Q196 83 187 128";
const crew = "Q96 85 97 49 L130 36 Q150 68 170 36 L203 49 Q204 85 187 128";
const oneShoulder = "Q104 89 100 46 L124 34 Q145 66 200 79 Q189 108 187 128";
const ball =
  "C210 161 211 256 270 351 Q262 364 218 365 Q190 379 150 369 Q110 379 82 365 Q38 364 30 351 C89 256 90 161 113 128";
const mermaid =
  "C227 196 145 276 253 352 Q237 370 204 365 Q178 377 150 368 Q122 377 96 365 Q63 370 47 352 C155 276 73 196 113 128";
const column = "C212 182 187 291 222 357 Q150 379 78 357 C113 291 88 182 113 128";
const trousers = "Q204 161 203 206 L219 362 L158 365 L150 189 L142 365 L81 362 L97 206 Q96 161 113 128";

function cut(
  top: string,
  bottom: string,
  length: "floor" | "midi" | "mini" | "coat" = "floor",
  sleeves?: Sleeves,
  strapless = false,
): Pattern {
  const [hem, level] = {
    floor: [379, 2.76],
    midi: [336, 2.14],
    mini: [294, 1.56],
    coat: [210, 1.04],
  }[length];
  const bodice = "M113 128 " + top + " Z";
  const skirt = "M187 128 " + bottom + " Z";
  return {
    frame:
      length === "coat"
        ? [24, -42, 252, 336]
        : length === "mini"
          ? [0, -39, 300, 400]
          : length === "midi"
            ? [12, -10, 276, 368]
            : [0, 0, 300, 400],
    bodice,
    skirt,
    outline: "M113 128 " + top + " " + bottom + " Z",
    sleeves,
    floor: length === "floor",
    rows: [
      [30, strapless ? 0.09 : -0.13, 100, 1.16],
      [78, 0.32, 100, 1.16],
      [128, 0.61, 74, length === "coat" ? 1.26 : 0.98],
      length === "coat" ? [175, 0.87, 85, 1.31] : [175, 0.97, 105, 1.26],
      [hem, level, 100, length === "coat" ? 1.55 : bottom === ball ? 1.02 : 1.18],
    ],
  };
}

export const patterns: Record<string, Pattern> = {
  "noir-gown": cut(sweetheart, mermaid, "floor", undefined, true),
  "blue-sequin": cut(
    "Q110 105 97 47 Q150 36 203 47 Q190 105 187 128",
    "C220 154 226 207 269 266 Q240 284 202 280 Q150 300 98 280 Q60 284 31 266 C74 207 80 154 113 128",
    "mini",
    undefined,
    true,
  ),
  "holly-skirt": cut(crew, "Q206 156 195 321 Q150 327 105 321 Q94 156 113 128", "midi", "long"),
  "gold-skirt": cut(crew, "Q207 164 226 316 Q150 341 74 316 Q93 164 113 128", "midi", "elbow"),
  "plum-gown": cut(oneShoulder, "C206 162 196 282 218 354 Q156 381 91 356 Q86 358 35 343 Q89 186 113 128"),
  "cream-jacket": cut(crew, "L194 197 Q150 210 106 197 L113 128", "coat", "coat"),
  "pine-suit": cut("Q98 82 97 49 L129 41 V34 H171 V41 L203 49 Q202 82 187 128", trousers, "floor", "long"),
  "silver-gown": cut("Q102 100 100 35 L150 73 L200 35 Q198 100 187 128", mermaid, "floor", undefined, true),
  "coral-gown": cut("Q106 90 98 48 L121 35 L150 92 L179 35 L202 48 Q194 90 187 128", column),
  "gold-gown": cut(sweetheart, ball, "floor", undefined, true),
  "poppy-dress": cut(scoop, "Q232 190 251 308 Q150 352 49 308 Q68 190 113 128", "midi"),
  "spice-suit": cut(scoop, trousers),
  "ruby-gown": cut(crew, ball, "floor", "short"),
  "bronze-gown": cut("Q101 99 99 83 L134 35 H141 L150 103 L159 35 H166 L201 83 Q199 99 187 128", ball),
  "frost-mini": cut(crew, "Q222 191 224 276 Q150 299 76 276 Q78 191 113 128", "mini", "long"),
  "onyx-gown": cut(oneShoulder, column),
  "rose-gown": cut(
    "Q110 107 99 48 Q116 37 150 50 Q184 37 201 48 Q190 107 187 128",
    ball,
    "floor",
    undefined,
    true,
  ),
};

export type Joint = { x: number; y: number; visibility: number; z: number };
type XY = { x: number; y: number };
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
const mid = (a: XY, b: XY) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

// Pose inference uses the central square. Convert to the full camera in pixels.
export function mapPose(raw: Joint[], w: number, h: number, previous?: Joint[]) {
  return raw.map((p, i) => {
    const x = (w - h) / 2 + p.x * h,
      y = p.y * h;
    const last = previous?.[i];
    const amount = last ? clamp(Math.hypot(x - last.x, y - last.y) / (h * 0.05), 0.32, 1) : 1;
    return {
      ...p,
      x: last ? last.x + (x - last.x) * amount : x,
      y: last ? last.y + (y - last.y) * amount : y,
    };
  });
}

export function measureBody(p: Joint[]) {
  const shoulder = mid(p[11], p[12]),
    hip = mid(p[23], p[24]),
    ankle = mid(p[27], p[28]);
  const shoulderSpan = Math.hypot(p[11].x - p[12].x, p[11].y - p[12].y);
  const height = clamp(hip.y - shoulder.y, shoulderSpan * 1.13, shoulderSpan * 1.96);
  const width = clamp(shoulderSpan, height * 0.57, height * 0.88);
  const tilt = clamp(Math.atan2(p[11].y - p[12].y, p[11].x - p[12].x), -0.35, 0.35);
  const drift = clamp(hip.x - shoulder.x, -width * 0.72, width * 0.72);
  const feet = Math.min(p[27].visibility, p[28].visibility) > 0.45;
  const leg = feet ? clamp((ankle.y - shoulder.y) / height - 1, 1.15, 2.18) : 1.65;
  const sway = feet ? clamp(ankle.x - hip.x, -width * 0.55, width * 0.55) : 0;
  return { shoulder, height, width, tilt, drift, leg, sway };
}

export function pinRow(
  [y, level, span, ratio, center = 150]: FitRow,
  body: ReturnType<typeof measureBody>,
  floor = false,
) {
  const { shoulder, height, width, tilt, drift, leg, sway } = body;
  const t = Math.max(0, level - 1) / 1.65;
  return {
    y,
    center,
    scale: (width * ratio) / span,
    x: shoulder.x + drift * clamp(level, 0, 1) + sway * t,
    top: shoulder.y + height * (level + (floor ? t * (leg - 1.65) : 0)),
    angle: tilt * clamp(1 - level, 0, 1),
  };
}
