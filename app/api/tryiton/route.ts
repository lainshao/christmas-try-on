import { isLocalRequest } from "@/lib/local-request";
import { garmentImage } from "@/lib/garment-image";
import { TryItOn } from "tryiton";
import { PRODUCTS } from "@/lib/products";
import { createFittingRoom, explainFailure } from "@/lib/tryiton-server";

const apiKey = process.env.TRYITON_API_KEY?.trim();
const room = apiKey
  ? createFittingRoom(new TryItOn({ apiKey }), garmentImage)
  : null;
const reply = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(request: Request) {
  if (!isLocalRequest(request.headers))
    return reply({ error: "请从本机试衣页打开" }, 403);
  const input = await request.json().catch(() => null);
  if (input?.action === "available") return reply({ available: !!room });
  if (!["budget", "start", "prepare"].includes(input?.action))
    return reply({ error: "请求无效" }, 400);
  const product = PRODUCTS.find((p) => p.id === input.product);
  if (["start", "prepare"].includes(input.action) && !product)
    return reply({ error: "款式不存在" }, 404);
  if (!room)
    return reply({ error: "未配置 TryItOn 密钥", missingKey: true }, 503);
  try {
    if (input.action === "budget") return reply(await room.budget());
    if (input.action === "prepare")
      return reply({ id: await room.prepare(product!) });
    return reply(await room.start(product!, request.signal));
  } catch (error) {
    return reply({ error: explainFailure(error) }, 502);
  }
}
