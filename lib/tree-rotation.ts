// Four, six and seven mounts. The first six form the opening composition.
// Keep the silhouette stable as each new card reaches the front.
const mounts = [
  [0, 14, 29, -5],
  [-30, 23, 50, -8],
  [30, 23, 49, 8],
  [-360 / 7, 35, 72, -7],
  [0, 35, 76, 5],
  [360 / 7, 35, 72, 10],
  [90, 14, 29, 5],
  [150, 23, 50, -6],
  [210, 23, 49, 6],
  [720 / 7, 35, 72, -7],
  [1080 / 7, 35, 76, 4],
  [-1080 / 7, 35, 76, -4],
  [-720 / 7, 35, 72, 7],
  [180, 14, 29, -4],
  [-90, 14, 29, 6],
  [90, 23, 50, -5],
  [-90, 23, 49, 6],
];
export function projectTree(angle: number) {
  return mounts.map(([degrees, radius, y, tilt]) => {
    const a = (degrees * Math.PI) / 180 + angle;
    const depth = Math.cos(a);
    const x = 50 + radius * Math.sin(a);
    return {
      x,
      y: y + radius * 0.1 * (depth - 1),
      tilt,
      depth,
      visible: depth > 0.14,
      alpha: Math.min(1, Math.max(0, (depth - 0.14) * 3.6)),
      scale: 0.62 + 0.38 * Math.max(0, depth),
    };
  });
}

// Use relative travel, so picking up a hand at another position never jumps the tree.
export function palmRotation() {
  let anchor: number | null = null;
  function reset() {
    anchor = null;
  }
  function move(x: number, open: boolean) {
    if (!open) {
      reset();
      return 0;
    }
    if (anchor === null) {
      anchor = x;
      return 0;
    }
    const delta = x - anchor;
    if (Math.abs(delta) < 0.009) return 0;
    anchor = x;
    return delta * Math.PI * 2.2;
  }
  return { reset, move };
}
