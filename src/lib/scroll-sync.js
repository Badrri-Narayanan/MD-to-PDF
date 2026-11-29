/** Piecewise-linear lookup through [x, y] anchor points sorted by x; clamps at both ends. */
export function interpolate(points, x) {
  if (!points.length) return 0;
  if (x <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i++) {
    const [x1, y1] = points[i];
    if (x > x1) continue;
    const [x0, y0] = points[i - 1];
    return x1 === x0 ? y0 : y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
  }
  return points.at(-1)[1];
}

/** Keeps only anchors where both coordinates keep increasing, so the mapping never runs backwards. */
export function monotonic(points) {
  const kept = [];
  for (const point of points) {
    const last = kept.at(-1);
    if (!last || (point[0] >= last[0] && point[1] >= last[1])) kept.push(point);
  }
  return kept;
}

