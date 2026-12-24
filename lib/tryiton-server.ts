import { TryItOn, TryItOnError } from "tryiton";
import type { Product } from "./products";

export function createFittingRoom(
  api: TryItOn,
  image: (p: Product) => Promise<string> = async (p) => p.image,
) {
  // The provider also caches by image and instructions across server restarts.
  const garments = new Map<string, Promise<string>>();
  async function prepareLook(product: Product) {
    const { pair, prompt } = product;
    const options = { instructions: prompt, enhancePrompt: false };
    if (!pair)
      return api.prepareLiveGarment({
        category: "clothing",
        subcategory: product.action === "outfit" ? "dresses" : "tops",
        garmentImage: await image(product),
        ...options,
      });
    const [baseImage, extraImage] = await Promise.all([
      image({ ...product, image: pair.baseImage ?? product.image }),
      image({ ...product, image: pair.image }),
    ]);
    const [base, extra] = await Promise.all([
      api.prepareLiveGarment({
        category: "clothing",
        subcategory: pair.base,
        garmentImage: baseImage,
      }),
      api.prepareLiveGarment({
        category: pair.subcategory === "gloves" ? "accessories" : "clothing",
        subcategory: pair.subcategory,
        garmentImage: extraImage,
        description: pair.description,
      }),
    ]);
    return api.prepareLiveOutfit({
      garmentIds: [base.id, extra.id],
      ...options,
    });
  }
  function prepare(product: Product) {
    const key = JSON.stringify([product.image, product.prompt, product.pair]);
    const existing = garments.get(key);
    if (existing) return existing;
    const request = prepareLook(product)
      .then(({ id }) => {
        if (!id) throw new Error("Missing garment id");
        return id;
      })
      .catch((error) => {
        garments.delete(key);
        throw error;
      });
    garments.set(key, request);
    return request;
  }
  async function start(product: Product, signal: AbortSignal) {
    const garmentId = await prepare(product);
    signal.throwIfAborted();
    const live = await api.startLiveSession({
      garmentId,
      providers: ["vidu", "ikawn"],
      endUserId: "local-christmas-wardrobe",
    });
    if (signal.aborted) {
      await api.stopLiveSession(live.session.id);
      signal.throwIfAborted();
    }
    return live;
  }
  async function budget() {
    const [config, credits] = await Promise.all([
      api.getLiveConfig(),
      api.getCredits(),
    ]);
    const available = Math.max(
      0,
      credits.subscription + credits.purchased - credits.reserved,
    );
    const { enabled, minCredits, secondsPerCredit, maxSeconds } = config;
    const totalSeconds = available * secondsPerCredit;
    const sessionSeconds =
      enabled && available >= minCredits
        ? Math.min(totalSeconds, maxSeconds)
        : 0;
    return {
      enabled,
      available,
      minCredits,
      secondsPerCredit,
      totalSeconds,
      sessionSeconds,
    };
  }
  return { prepare, start, budget };
}

export function explainFailure(error: unknown) {
  if (error instanceof TryItOnError) {
    if (
      error.status === 402 ||
      error.code === "OUT_OF_CREDITS" ||
      error.errorName === "OutOfCredits"
    )
      return "TryItOn 可用积分不足";
    if (error.status === 401 || error.status === 403)
      return "TryItOn 密钥无效或未获授权";
    if (error.status === 429) return "TryItOn 暂时繁忙，请稍后重试";
    if (error.status === 400 || error.status === 422)
      return "TryItOn 无法处理这件衣服";
    if (error.status === 503) return "TryItOn 实时试穿暂不可用";
  }
  return "无法连接 TryItOn，请稍后重试";
}
