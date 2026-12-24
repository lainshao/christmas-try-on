// Run with Node from the project root. The generated WebPs are checked in.
// Reuse Next's image optimizer dependency, also with pnpm's isolated layout.
import { createRequire } from "node:module";
import { mkdir } from "node:fs/promises";
import { PRODUCTS } from "../lib/products.ts";
import { patterns } from "../lib/local-fit.ts";

const sharp = createRequire(import.meta.resolve("next/package.json"))("sharp");

// Shadow, midtone, highlight.
const ink = ["#0c0b18", "#1b1928", "#48485d"];
const ivory = ["#bf9f83", "#f1e1c6", "#fffdf4"];
const gold = ["#7b350d", "#d99324", "#fff0aa"];
const ruby = ["#610525", "#c40f34", "#f95055"];
const fabrics = {
  "noir-gown": ivory,
  "blue-sequin": ["#070c50", "#103fa7", "#498eff"],
  "holly-skirt": ruby,
  "gold-skirt": ivory,
  "plum-gown": ["#350b46", "#85176b", "#ce529b"],
  "cream-jacket": ivory,
  "pine-suit": ["#002c2c", "#006855", "#42a785"],
  "silver-gown": ["#37415b", "#9aafc4", "#f8fcff"],
  "coral-gown": ["#a51f39", "#f0524d", "#ffb07b"],
  "gold-gown": gold,
  "poppy-dress": ["#5a0628", "#b61627", "#ff5e36"],
  "spice-suit": ["#6f160d", "#ba4519", "#ff9961"],
  "ruby-gown": ruby,
  "bronze-gown": ["#56220f", "#ae5c20", "#f9bc60"],
  "frost-mini": ["#0b1535", "#203766", "#506a9a"],
  "onyx-gown": ink,
  "rose-gown": ["#76113e", "#d52665", "#ff80b0"],
};

const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join("");
const fill = (id) => `url(#${id})`;
const path = (d, color, edge = "none", width = 1) =>
  `<path d="${d}" fill="${color}" stroke="${edge}" stroke-width="${width}"/>`;
const line = (d, color, width) => path(d, "none", color, width);
const mirror = (art) => art + `<g transform="translate(300 0) scale(-1 1)">${art}</g>`;
const pearl = (x, y, r = 2.5) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#metal)" stroke="#96571d" stroke-width=".6"/>`;
function satin(id, [dark, mid, light]) {
  const colors = [dark, mid, light, mid, dark, mid, light, mid, dark];
  return `<linearGradient id="${id}">${colors
    .map((color, i) => `<stop offset="${i / 8}" stop-color="${color}"/>`)
    .join("")}</linearGradient>`;
}

const star = "M0 -6 Q1 0 4.7 0 Q1 0 0 6 Q-1 0 -4.7 0 Q-1 0 0 -6Z";
const flower = repeat(6, (i) => `<ellipse rx="2.1" ry="4.3" cy="-5" transform="rotate(${i * 60})"/>`);
const motifs = `
<pattern id="stars" width="42" height="49" patternUnits="userSpaceOnUse">
  <g transform="translate(11 8)">${path(star, "#fff4c9")}</g>
  <g transform="translate(33 28) scale(.7)">${path(star, "#fff")}</g>
  <circle cx="18" cy="35" r="1.2" fill="#ffce78"/><circle cx="30" cy="10" r=".8" fill="white"/>
</pattern>
<pattern id="sequin" width="8" height="11" patternUnits="userSpaceOnUse">
  <circle cx="2" cy="3" r="1.7" fill="#ffffe1" opacity=".7"/>
  <circle cx="6" cy="8" r="1.5" fill="#fffffb" opacity=".38"/>
</pattern>
<pattern id="quilt" width="23" height="27" patternUnits="userSpaceOnUse">
  ${line("M0 0L23 27 M23 0L0 27", "#79502a", 0.6)}
  ${line("M0 1L23 28 M23 1L0 28", "#fffdf0", 1.6)}
</pattern>
<pattern id="flowers" width="24" height="24" patternUnits="userSpaceOnUse">
  <g transform="translate(12 12)" fill="#ffdf93">${flower}</g>${pearl(12, 12, 2)}
</pattern>
<linearGradient id="blush" x2="0" y2="1">
  <stop stop-color="#f07d6e" stop-opacity="0"/><stop offset="1" stop-color="#ffcdaf" stop-opacity=".91"/>
</linearGradient>`;

// Use the same silhouette for each flat illustration and its canvas clipping path.
function sleeves(style, frosted) {
  if (!style) return "";
  const [x, y, width] = {
    short: [68, 94, 30],
    elbow: [64, 139, 33],
    long: [58, 210, 22],
    coat: [49, 211, 38],
  }[style];
  return mirror(
    path(`M101 48 Q${x + 10} 53 ${x} ${y - 3} l${width} 6 Q96 110 106 74Z`, fill("silk"), "#4e2233", 0.6) +
      path(
        `M${x} ${y - 9} l${width} 5 -1 12 -${width} -5Z`,
        fill(style === "coat" || frosted ? "cream" : "silk"),
        "#6e4641",
        0.55,
      ),
  );
}
const gloves = (offset = 0) =>
  mirror(
    `<g transform="translate(${offset} 0)">` +
      path(
        "M58 85 L83 91 Q71 142 68 182 L76 201 Q76 208 71 204 L65 196 L65 220 Q62 226 60 216 L59 203 L56 225 Q52 229 52 221 L53 201 L48 221 Q44 225 44 217 L48 200 L42 213 Q38 217 39 210 L49 179Z",
        fill("black"),
      ) +
      line("M58 89 L82 95", fill("metal"), 2) +
      "</g>",
  );

function pleats(dense) {
  const count = dense ? 34 : 14;
  return repeat(count, (i) => {
    const angle = (i + 0.5) / count - 0.5;
    const x = 150 + 77 * angle;
    const end = 150 + 280 * angle;
    return `<g opacity=".24">
      ${path(`M${x} 128 Q${x} 178 ${end} 380 h${120 / count}Z`, "#320727")}
      ${path(`M${x} 128 Q${x} 178 ${end} 380 h-${66 / count}Z`, "#fff9d3")}
    </g>`;
  });
}

const shirtCollar = mirror(path("M130 36 L109 45 L121 75 L149 54Z", fill("cream"), "#b88763"));
const buttonRow = line("M150 49 V170", "#80543a", 1) + repeat(6, (i) => pearl(150, 65 + 21 * i, 3));
const bow =
  mirror(
    path(
      "M151 128 Q112 98 120 139 Q126 143 151 128Z M149 128 L128 166 L127 156 L119 160Z",
      fill("metal"),
      "#956129",
      0.6,
    ),
  ) + pearl(150, 128, 5);
const stars = `<rect width="300" height="400" fill="url(#stars)"/>`;
const diagonal = "M108 44 Q137 87 207 96";

function illustration(id) {
  const { bodice, skirt, outline, sleeves: sleeve } = patterns[id];
  const color = id === "gold-skirt" ? "metal" : id === "holly-skirt" ? "black" : "silk";
  const upper = sleeves(sleeve, id === "frost-mini") + path(bodice, fill("silk"));
  const lower = path(skirt, fill(color));
  const belt = path("M95 123 Q150 129 205 123 V135 Q150 141 95 135Z", fill("metal"));
  const detailing = {
    "noir-gown":
      mirror(path("M91 39 Q108 96 144 126 C99 187 151 332 84 376 H25Z", fill("black"))) + pearl(150, 126, 5),
    "blue-sequin": path(bodice, fill("sequin")) + stars + belt,
    "holly-skirt": line("M130 36 Q150 68 170 36", "#7a0915", 5) + belt + pearl(150, 130, 6),
    "gold-skirt": buttonRow + shirtCollar + path(skirt, fill("sequin")) + belt,
    "plum-gown":
      path("M101 39 Q142 137 54 351 L20 342Z", fill("silk")) + stars + line(diagonal, fill("metal"), 2),
    "cream-jacket":
      path(outline, fill("quilt")) +
      buttonRow +
      shirtCollar +
      mirror(path("M114 142 L140 148 L138 173 Q121 177 115 167Z", fill("cream"), "#ab7343")),
    "pine-suit":
      line("M150 37 V128", "#00232a") +
      repeat(
        4,
        (i) =>
          `<g transform="translate(150 ${53 + 19 * i})">${line("M0 0 Q-24 -8 -18 0 Q-24 8 0 0 Q24 -8 18 0 Q24 8 0 0", "#ebc369", 1.8)}${pearl(0, 0)}</g>`,
      ),
    "silver-gown":
      path(outline, fill("sequin")) +
      stars +
      line("M96 73 Q123 112 195 121 M96 81 Q123 120 195 129", "white", 2),
    "coral-gown":
      path("M188 27 L105 132 Q172 144 207 359 L245 87Z", fill("silk")) +
      line("M186 33 L109 127 Q163 140 203 326", "#ffc487", 2.5) +
      pearl(116, 129, 6),
    "gold-gown": path(bodice, fill("sequin")) + belt + stars,
    "poppy-dress":
      `<g opacity=".53">${path(outline, fill("flowers"))}</g>` +
      path("M95 117 H205 V135 H95Z", fill("black")) +
      pearl(150, 125, 5),
    "spice-suit":
      path(bodice, fill("flowers")) +
      path("M99 126 L195 125 L199 151 L102 185Z M65 327 H235 V356 H65Z", fill("flowers")) +
      belt,
    "ruby-gown": line("M126 35 Q150 76 174 35", "#ffebbf", 5) + bow,
    "bronze-gown": line("M137 34 L150 108 L163 34", fill("metal"), 3) + belt,
    "frost-mini": stars + path("M63 254 Q150 277 237 254 V310 H63Z", fill("cream")),
    "onyx-gown":
      line(diagonal, "#926c30", 13) +
      line(diagonal, "#e7bb6f", 10) +
      repeat(
        7,
        (i) =>
          `<g transform="translate(${114 + 12 * i} ${52 + i * 11 - 0.79 * i * i})">${path(star, "#fffcee")}</g>`,
      ),
    "rose-gown": path(skirt, fill("blush")) + stars + bow,
  };
  const folds = [
    "blue-sequin",
    "gold-skirt",
    "gold-gown",
    "ruby-gown",
    "bronze-gown",
    "rose-gown",
    "poppy-dress",
  ].includes(id)
    ? pleats(id === "bronze-gown")
    : "";
  const render = (clip, parts) => parts + `<g clip-path="url(#${clip})">${folds}${detailing[id]}</g>`;
  const body = render("body", upper + lower) + line(outline, fabrics[id][0], 0.9);
  return {
    main: body + (id === "noir-gown" ? gloves() : ""),
    base: id === "noir-gown" ? body : render("bottom", lower),
    extra: id === "noir-gown" ? gloves(52) : render("top", upper),
  };
}

async function write(product, part, file, frame) {
  const { outline, skirt, bodice } = patterns[product.id];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${frame.join(" ")}" width="900" height="1200" stroke-linejoin="round">
    <defs>
      ${satin("silk", fabrics[product.id])}${satin("cream", ivory)}${satin("metal", gold)}${satin("black", ink)}${motifs}
      <clipPath id="body">${path(outline, "black")}</clipPath>
      <clipPath id="bottom">${path(skirt, "black")}</clipPath>
      <clipPath id="top">${path(bodice, "black")}</clipPath>
      <radialGradient id="paper"><stop stop-color="#fffdf6"/><stop offset="1" stop-color="#f6ecdf"/></radialGradient>
    </defs>
    <rect x="-100" y="-100" width="500" height="600" fill="url(#paper)"/>
    ${part}
  </svg>`;
  await sharp(Buffer.from(svg))
    .webp({ quality: 91 })
    .toFile("public" + file);
}

await mkdir("public/products", { recursive: true });
for (const product of PRODUCTS) {
  const { id, image, pair } = product;
  const { main, base, extra } = illustration(id);
  await write(product, main, image, patterns[id].frame);
  if (!pair) continue;
  const opera = pair.subcategory === "gloves";
  await write(product, base, pair.baseImage, opera ? patterns[id].frame : [36, 90, 228, 304]);
  const frame = {
    "noir-gown": [69, 48, 162, 216],
    "spice-suit": [75, -18, 150, 200],
    "gold-skirt": [42, -54, 216, 288],
  }[id] ?? [36, -26, 228, 304];
  await write(product, extra, pair.image, frame);
}
