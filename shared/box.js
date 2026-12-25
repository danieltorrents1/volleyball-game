// One solid box of a map: from corner to corner, in metres. mover: the moving part it belongs to; gate: weapons, shots and
// eyes go through it, people do not.
export const box = (tag, x0, x1, y0, y1, z0, z1, extra) => ({
  tag,
  c: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2],
  h: [(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2],
  q: [0, 0, 0, 1],
  mover: null,
  ...extra,
});

/** A slope between x0 and x1 whose top runs from height y0 at z0 to y1 at z1 (z0 < z1). */
export function ramp(tag, x0, x1, z0, y0, z1, y1, thick = 0.3) {
  const l = Math.hypot(z1 - z0, y1 - y0);
  const a = -Math.asin((y1 - y0) / l);
  return {
    tag,
    c: [(x0 + x1) / 2, (y0 + y1) / 2 - (Math.cos(a) * thick) / 2, (z0 + z1) / 2 - (Math.sin(a) * thick) / 2],
    h: [(x1 - x0) / 2, thick / 2, l / 2],
    q: [Math.sin(a / 2), 0, 0, Math.cos(a / 2)],
    mover: null,
  };
}
