type Point = { x: number; y: number };

// Aim while open. Latch the previous target before the fingertip moves toward the thumb.
export function createPinch() {
  let target = -1,
    locked = -1,
    openSince = -1,
    downAt = -1,
    releaseAt = -1;
  let armed = false;
  function reset() {
    target = locked = openSince = downAt = releaseAt = -1;
    armed = false;
  }
  function update(ratio: number, nearest: number, now: number) {
    let pick = -1;
    if (downAt >= 0) {
      if (now - downAt > 3500) reset();
      else if (ratio > 0.58) {
        if (releaseAt < 0) releaseAt = now;
        if (now - releaseAt >= 65) {
          if (releaseAt - downAt >= 150) pick = locked;
          reset();
        }
      } else releaseAt = -1;
    } else if (ratio > 0.58) {
      if (target !== nearest || openSince < 0) openSince = now;
      target = nearest;
      armed = nearest >= 0 && now - openSince >= 120;
    } else if (ratio < 0.32 && armed) {
      downAt = now;
      locked = target;
    }
    return { focus: target, held: locked, pick };
  }
  return { reset, update };
}

export function pinchRatio(p: Point[], aspect: number) {
  const distance = (a: number, b: number) =>
    Math.hypot((p[a].x - p[b].x) * aspect, p[a].y - p[b].y);
  return distance(4, 8) / Math.max(0.001, distance(5, 17), distance(0, 9));
}

// Measure short, horizontal palm travel. After a switch, wait for the hand
// to settle or leave so its return stroke doesn't undo the change.
export function createSwipe() {
  type Sample = { x: number; y: number; time: number };
  const trail: Sample[] = [];
  let cooldown = 0,
    last = -Infinity;
  let settling: Sample | null = null;
  function reset() {
    trail.length = 0;
    settling = null;
  }
  function miss(now: number) {
    if (now - last > 235) reset();
  }
  function update(x: number, open: boolean, now: number, y = 0) {
    miss(now);
    last = now;
    if (!open) {
      reset();
      return 0;
    }
    const point = { x, y, time: now };
    if (settling) {
      if (Math.abs(x - settling.x) > 0.035) settling = point;
      if (now < cooldown || now - settling.time < 165) return 0;
      settling = null;
    }
    if (now < cooldown) return 0;
    while (trail.length && now - trail[0].time > 480) trail.shift();
    trail.push(point);
    const start = trail.find((p) => {
      const dx = Math.abs(x - p.x);
      return (
        now - p.time >= 85 && dx >= 0.175 && dx >= Math.abs(y - p.y) * 1.35
      );
    });
    if (!start) return 0;
    trail.length = 0;
    cooldown = now + 650;
    settling = point;
    return x < start.x ? 1 : -1;
  }
  return { reset, update, miss };
}

export function dragStep(dx: number, dy: number, width: number) {
  const threshold = Math.min(106, Math.max(55, width * 0.12));
  return Math.abs(dx) >= threshold && Math.abs(dx) > Math.abs(dy) * 1.45
    ? dx < 0
      ? 1
      : -1
    : 0;
}
export function isOpenPalm(hand: Point[]) {
  const reach = (i: number) =>
    Math.hypot(hand[i].x - hand[0].x, hand[i].y - hand[0].y);
  return (
    [8, 12, 16, 20].filter((i) => reach(i) > reach(i - 2) * 1.15).length >= 3
  );
}

// An OK sign needs the three other fingers extended, unlike the selection pinch.
export function isOkSign(hand: Point[], aspect: number) {
  if (hand.length !== 21 || pinchRatio(hand, aspect) >= 0.3) return false;
  const reach = (i: number) =>
    Math.hypot((hand[i].x - hand[0].x) * aspect, hand[i].y - hand[0].y);
  return (
    reach(8) > reach(9) * 0.65 &&
    [12, 16, 20].every((i) => reach(i) > reach(i - 2) * 1.13)
  );
}

export type OkRef = { current: ((valid: boolean, now: number) => void) | null };

// Only continuous observations count. Stalled video must never finish a hold.
export function createOkHold() {
  let start = -1,
    previous = -1;
  return (valid: boolean, now: number) => {
    if (!valid || now - previous > 260) start = -1;
    previous = now;
    if (!valid) return 0;
    if (start < 0) start = now;
    return Math.min(1, (now - start) / 1000);
  };
}

// Track both palms by screen position, since the detector may reorder hands.
export function createSpread() {
  let anchor: { left: number; right: number; time: number } | null = null;
  let seen = -Infinity,
    cooldown = -Infinity;
  function reset() {
    anchor = null;
    seen = -Infinity;
  }
  function update(palms: number[], now: number) {
    if (now < cooldown) return false;
    if (now - seen > 480 || (anchor && now - anchor.time > 1800)) reset();
    if (palms.length !== 2) return false;
    seen = now;
    const left = Math.min(...palms),
      right = Math.max(...palms);
    const gap = right - left;
    if (
      anchor &&
      now - anchor.time >= 45 &&
      anchor.left - left >= 0.02 &&
      right - anchor.right >= 0.02 &&
      gap - (anchor.right - anchor.left) >= 0.09
    ) {
      reset();
      cooldown = now + 3600;
      return true;
    }
    if (
      gap >= 0.045 &&
      gap <= 0.6 &&
      (!anchor || gap <= anchor.right - anchor.left + 0.006)
    ) {
      anchor = { left, right, time: now };
    }
    return false;
  }
  return { update, reset };
}
