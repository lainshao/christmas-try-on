export function smooth(value: number) {
  const t = Math.min(1, Math.max(0, value));
  return t * t * (3 - 2 * t);
}

export const PART_MS = 420;

// Times are seconds since the first frame or a manual replay.
export function treeIntro(seconds: number, reduced = false) {
  const t = reduced ? 4 : Math.max(0, seconds);
  const travel = Math.min(1, t / 1.72);
  // Move a little faster on the smaller turns near the top.
  const climb = travel * (0.65 + 0.35 * travel);
  const star = smooth((t - 1.64) / 0.21);
  return {
    climb,
    star,
    flare: star * (1 - smooth((t - 1.85) / 0.65)),
    photos: t >= 2,
    done: t >= 3.15,
  };
}

// All phases run in place. The page stays interactive as the lights settle.
export const TREE_START = 4.24;
export const PHOTO_START = 7.72;
export const INTRO_END = PHOTO_START + 1.15;
export function opening(seconds: number, skip = false) {
  const t = skip ? INTRO_END : Math.max(0, seconds);
  const local = t - TREE_START;
  return {
    local,
    title: smooth((t - 1.86) / 0.34),
    settle: smooth((t - (PHOTO_START - 0.44)) / 0.98),
    snow: smooth((t - 2.9) / 1.8),
    ...treeIntro(local),
    photos: t >= PHOTO_START,
    done: t >= INTRO_END,
  };
}
