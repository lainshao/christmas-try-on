type Pair = {
  base: "bottoms" | "dresses";
  baseImage: string;
  subcategory: "tops" | "gloves";
  image: string;
  description: string;
};

export interface Product {
  id: string;
  name: string;
  caption: string;
  image: string;
  prompt: string;
  action: "outfit" | "look" | "outerwear";
  pair?: Pair;
}

const image = (id: string) => `/products/${id}.webp`;

function garment(
  id: string,
  caption: string,
  name: string,
  details: string,
  extra?: "outerwear" | { top: string } | { gloves: string },
): Product {
  const pair = extra && extra !== "outerwear" ? extra : undefined;
  const gloves = pair && "gloves" in pair;
  const instruction = pair
    ? "Wear both reference pieces together."
    : extra === "outerwear"
      ? "Layer this jacket over the existing clothes."
      : "Change into the illustrated dress.";
  return {
    id,
    caption,
    name,
    image: image(id),
    action: pair ? "look" : extra === "outerwear" ? "outerwear" : "outfit",
    prompt: `${instruction} ${details} Render realistic fabric. Keep the wearer's face, hair, proportions, movements and background unchanged.`,
    pair: pair && {
      base: gloves ? "dresses" : "bottoms",
      baseImage: image(id + "-base"),
      subcategory: gloves ? "gloves" : "tops",
      image: image(id + "-extra"),
      description: "gloves" in pair ? pair.gloves : pair.top,
    },
  };
}

// Tree mounts, thumbnails and gestures share this order.
export const PRODUCTS: Product[] = [
  garment(
    "noir-gown",
    "Noir",
    "黑白鱼尾长裙与长手套",
    "Strapless ivory sweetheart gown with black velvet side panels and a flared train. Black opera gloves on both arms.",
    { gloves: "Fitted black velvet gloves extending above both elbows." },
  ),
  garment(
    "blue-sequin",
    "Midnight",
    "星蓝亮片短裙",
    "Cobalt blue strapless party dress with a star-studded fitted bodice and flared mini skirt.",
  ),
  garment(
    "holly-skirt",
    "Holly",
    "冬青红针织衫与黑色半裙",
    "Scarlet long sleeved knit top tucked into a high waisted black pencil midi skirt with a gold buckle.",
    { top: "Fitted red crew neck sweater with slim sleeves." },
  ),
  garment(
    "gold-skirt",
    "Champagne",
    "白衬衫与香槟金半裙",
    "Ivory collared blouse with elbow length sleeves tucked into a sparkling champagne gold midi skirt.",
    { top: "Ivory button down shirt with a pointed collar and rolled sleeves." },
  ),
  garment(
    "plum-gown",
    "Plum",
    "梅紫单肩斗篷裙",
    "Purple one shoulder gown with a sweeping asymmetric cape and gold star embroidery.",
  ),
  garment(
    "cream-jacket",
    "Crème",
    "奶油色绗缝短外套",
    "Cream quilted hip length jacket with a plush turn down collar and gold buttons.",
    "outerwear",
  ),
  garment(
    "pine-suit",
    "Pine",
    "松绿丝绒外套与阔腿裤",
    "Pine green velvet jacket with a stand collar and gold frog fastenings over matching wide leg trousers.",
    { top: "Emerald velvet jacket with gold frog closures, long sleeves and stand collar." },
  ),
  garment(
    "silver-gown",
    "Silver",
    "银色亮片鱼尾裙",
    "Silver strapless sequined evening dress with a pointed neckline and sweeping fishtail hem.",
  ),
  garment(
    "coral-gown",
    "Coral",
    "珊瑚色斜裹长裙",
    "Coral pink satin wrap gown with a crossover V neck, gathered waist and asymmetric draping.",
  ),
  garment(
    "gold-gown",
    "Gold",
    "鎏金抹胸长裙",
    "Gold strapless sweetheart gown with a sparkling fitted waist and full pleated skirt.",
  ),
  garment(
    "poppy-dress",
    "Poppy",
    "罂粟红花纹中裙",
    "Poppy red sleeveless scoop neck midi dress with a dark floral lace pattern and full skirt.",
  ),
  garment(
    "spice-suit",
    "Spice",
    "肉桂色刺绣上衣与阔腿裤",
    "Cinnamon sleeveless top with floral embroidery and matching wide leg pants with an embroidered sash.",
    { top: "Rust orange sleeveless scoop neck blouse with gold flowers." },
  ),
  garment(
    "ruby-gown",
    "Ruby",
    "红宝石缎面长裙",
    "Ruby red floor length satin ball gown with short sleeves, pearl neckline and gold waist bow.",
  ),
  garment(
    "bronze-gown",
    "Bronze",
    "古铜金百褶长裙",
    "Bronze satin halter gown with a plunging V neck and fan pleats to the floor.",
  ),
  garment(
    "frost-mini",
    "Frost",
    "霜雪蓝长袖短裙",
    "Dark blue long sleeve mini dress with silver stars, soft white cuffs and a fluffy white hem.",
  ),
  garment(
    "onyx-gown",
    "Onyx",
    "黑色单肩星光长裙",
    "Black one shoulder column gown with a diagonal band of gold stars and a flared hem.",
  ),
  garment(
    "rose-gown",
    "Rosé",
    "玫粉渐变长裙",
    "Strapless rose pink ombré gown with a fitted bodice fading to a blush pink full skirt.",
  ),
];
