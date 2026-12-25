// What is woven, printed or embroidered: functions for `paint`, in metres along the cloth.
const mod = (x, n) => ((x % n) + n) % n;
const step = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** A pattern on a skirt is drawn for somebody who stands with their feet apart, as a fighter does: closer together between the legs. */
export const astride = (pattern, wide = 0.3) => (p) => pattern({ ...p, u: p.u + Math.sign(p.z) * wide * step(1.0, 0.25, p.y) * (step(-0.125, 0.125, p.x) - 0.5) });

/** A check of broad bands and thin lines: big squares of two colours, crossed by a third. */
export const check = (a, b, line, size = 0.075) => ({ u, v }) => {
  const [x, y] = [mod(u / size, 1), mod(v / size, 1)];
  if (Math.abs(x - 0.72) < 0.045 || Math.abs(y - 0.72) < 0.045) return line;
  const bands = (x < 0.44 ? 1 : 0) + (y < 0.44 ? 1 : 0);
  return bands === 2 ? a : bands === 1 ? [a, 0.5] : b;
};

/** Small flowers in a brick pattern. */
export const flowers = (color, size = 0.036, middle = null) => ({ u, v }) => {
  const r = Math.floor(v / size);
  const a = (mod(u / size + (r & 1) * 0.5, 1) - 0.5) * 2;
  const b = (v / size - r - 0.5) * 2;
  const d = Math.hypot(a, b);
  if (d < 0.13 && middle) return middle;
  return d < 0.34 + 0.16 * Math.cos(Math.atan2(b, a) * 5) ? color : null;
};

/** A border of diamonds between two cords; y runs from 0 to 1 across it, s along it in metres. */
export const border = (color, s, y, size = 0.03) => {
  if (y < 0 || y > 1) return null;
  if (y < 0.13 || y > 0.87) return color;
  const k = Math.abs(mod(s / size, 1) - 0.5) * 2;
  const d = k + Math.abs(y - 0.5) * 2.6;
  return d < 0.34 || (d > 0.72 && d < 0.98) ? color : null;
};
