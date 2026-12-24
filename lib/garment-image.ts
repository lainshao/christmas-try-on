import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { Product } from "./products";

export async function localGarmentImage(path: string) {
  if (!/^\/products\/[a-z0-9-]+\.(?:webp|jpg)$/.test(path))
    throw new Error("Invalid garment path");
  const bytes = await readFile(join(process.cwd(), "public", path));
  const type = path.endsWith(".jpg") ? "image/jpeg" : "image/webp";
  return { bytes, type };
}

export async function garmentImage(product: Product) {
  const { bytes, type } = await localGarmentImage(product.image);
  if (bytes.length > 2_850_000) throw new Error("Image too large");
  return "data:" + type + ";base64," + bytes.toString("base64");
}
