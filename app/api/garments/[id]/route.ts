import { localGarmentImage } from "@/lib/garment-image";
import { PRODUCTS } from "@/lib/products";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const garment = PRODUCTS.find((item) => item.id === id);
  if (!garment) return new Response("Garment not found", { status: 404 });
  try {
    const { bytes, type } = await localGarmentImage(garment.image);
    return new Response(new Uint8Array(bytes), {
      headers: { "Content-Type": type, "Cache-Control": "no-cache" },
    });
  } catch {
    return new Response("Garment image unavailable", { status: 404 });
  }
}
