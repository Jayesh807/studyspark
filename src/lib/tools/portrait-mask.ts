// Use the visible crop to favor the person being framed over objects elsewhere in the photo.
export interface PortraitFocus {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function isolatePortrait({ width, height, data }: ImageData, focus: PortraitFocus) {
  const count = width * height;
  const queue = new Int32Array(count);
  const seen = new Uint8Array(count);
  const solid = 48;
  const centerX = focus.x * width;
  const centerY = focus.y * height;
  const radiusX = focus.width * width * 0.24;
  const radiusY = focus.height * height * 0.32;

  // Flood the solid parts first so faint shadows cannot connect unrelated objects.
  function flood(seed: number, keep: boolean) {
    let end = 0;
    let score = 0;
    function visit(p: number) {
      if (seen[p] || data[p * 4 + 3] < solid) return;
      seen[p] = 1;
      queue[end++] = p;
    }
    visit(seed);
    for (let i = 0; i < end; i++) {
      const p = queue[i];
      const x = p % width;
      if (!keep) {
        const dx = (x - centerX) / radiusX;
        const dy = (Math.floor(p / width) - centerY) / radiusY;
        score += 1 / (1 + dx * dx + dy * dy) ** 2;
      }
      if (x > 0) visit(p - 1);
      if (x + 1 < width) visit(p + 1);
      if (p >= width) visit(p - width);
      if (p + width < count) visit(p + width);
    }
    return { score, end };
  }

  let best = -1, bestScore = 0;
  for (let p = 0; p < count; p++) {
    if (seen[p] || data[p * 4 + 3] < solid) continue;
    const { score } = flood(p, false);
    if (score > bestScore) {
      best = p;
      bestScore = score;
    }
  }
  if (best < 0) return false;
  seen.fill(0);
  let { end } = flood(best, true);

  // Recover the original feathered alpha around hair and clothing, without
  // crossing into another solid object or spreading along distant shadows.
  function edge(p: number) {
    const alpha = data[p * 4 + 3];
    if (seen[p] || alpha < 5 || alpha >= solid) return;
    seen[p] = 1;
    queue[end++] = p;
  }
  let start = 0;
  const padding = Math.max(2, Math.ceil(Math.max(width, height) / 200));
  for (let step = 0; step < padding && start < end; step++) {
    const stop = end;
    while (start < stop) {
      const p = queue[start++];
      if (p % width) edge(p - 1);
      if (p % width < width - 1) edge(p + 1);
      if (p >= width) edge(p - width);
      if (p + width < count) edge(p + width);
    }
  }
  for (let p = 0; p < count; p++) {
    if (!seen[p]) data[p * 4 + 3] = 0;
  }
  return true;
}
