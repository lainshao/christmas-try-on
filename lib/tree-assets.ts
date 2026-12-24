// Published copies are static and can live under any path, including /repo/.
// The local app keeps its validated, same-origin garment route.
export function garmentURL(id: string) {
  return process.env.NEXT_PUBLIC_TREE_PLATFORM
    ? `./products/${id}.webp`
    : "/api/garments/" + id;
}

export function visionURL(name = "") {
  const asset = name ? "/hand/" + name : "/hand";
  return process.env.NEXT_PUBLIC_TREE_PLATFORM
    ? new URL("." + asset, document.baseURI).href
    : asset;
}
