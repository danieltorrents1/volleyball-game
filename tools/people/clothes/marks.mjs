// Small things sewn onto clothes: labels in letters made of strokes (no fonts, no real brands), zips, stitches, ribs, weaves.
import { clamp, line, noise, step } from './cloth.mjs';

// Letters as strokes on a field 4 wide and 6 high.
const LETTERS = {
  N: [[0, 6, 0, 0], [0, 0, 4, 6], [4, 6, 4, 0]], O: [[0, 1, 0, 5], [0, 5, 1, 6], [1, 6, 3, 6], [3, 6, 4, 5], [4, 5, 4, 1], [4, 1, 3, 0], [3, 0, 1, 0], [1, 0, 0, 1]],
  R: [[0, 6, 0, 0], [0, 0, 3, 0], [3, 0, 4, 1.5], [4, 1.5, 3, 3], [3, 3, 0, 3], [2, 3, 4, 6]], F: [[0, 6, 0, 0], [0, 0, 4, 0], [0, 3, 3, 3]],
  T: [[2, 6, 2, 0], [0, 0, 4, 0]], W: [[0, 0, 1, 6], [1, 6, 2, 2], [2, 2, 3, 6], [3, 6, 4, 0]], B: [[0, 0, 0, 6], [0, 0, 3, 0], [3, 0, 4, 1.5], [4, 1.5, 3, 3], [0, 3, 3, 3], [3, 3, 4, 4.5], [4, 4.5, 3, 6], [3, 6, 0, 6]],
  U: [[0, 0, 0, 5], [0, 5, 1, 6], [1, 6, 3, 6], [3, 6, 4, 5], [4, 5, 4, 0]], L: [[0, 0, 0, 6], [0, 6, 4, 6]], E: [[4, 0, 0, 0], [0, 0, 0, 6], [0, 6, 4, 6], [0, 3, 3, 3]], S: [[4, 0, 1, 0], [1, 0, 0, 1.5], [0, 1.5, 1, 3], [1, 3, 3, 3], [3, 3, 4, 4.5], [4, 4.5, 3, 6], [3, 6, 0, 6]],
};
const seg = (x, y, [a, b, c, d]) => { const ex = c - a, ey = d - b, t = clamp(((x - a) * ex + (y - b) * ey) / (ex * ex + ey * ey || 1)); return Math.hypot(x - a - ex * t, y - b - ey * t); };
/** 1 inside the letters of `text`; x, y in letter heights from the left top corner. */
export function letters(text, x, y, thick = 0.62) {
  x *= 6; y *= 6; const i = Math.floor(x / 5.6); if (i < 0 || i >= text.length || y < -1 || y > 7) return 0;
  const s = LETTERS[text[i]]; if (!s) return 0; let d = 9; for (const q of s) d = Math.min(d, seg(x - i * 5.6, y, q)); return 1 - step(thick - 0.25, thick + 0.25, d);
}

/** The NORF patch: the word beside three bars of rising height. x, y in metres from its middle; writes into m and says whether the point was on it. */
export function norf(m, x, y, w = 0.062, back = [0.93, 0.92, 0.89], front = [0.07, 0.07, 0.08]) {
  const h = w * 0.42; if (Math.abs(x) > w / 2 || Math.abs(y) > h / 2) return false;
  const X = x / w + 0.5, Y = y / h + 0.5, rim = Math.min(w / 2 - Math.abs(x), h / 2 - Math.abs(y));
  let on = letters('NORF', (X - 0.36) / 0.147 * 0.98, (Y - 0.3) / 0.42, 0.75);
  for (let i = 0; i < 3; i++) if (X > 0.09 + i * 0.08 && X < 0.14 + i * 0.08 && Y > 0.62 - i * 0.18 && Y < 0.76) on = 1;
  for (let c = 0; c < 3; c++) m.color[c] = back[c] + (front[c] - back[c]) * on;
  m.tint = 0; m.rough = 0.75; m.metal = 0; m.h += 0.0012 * step(0, 0.0015, rim) + on * 0.0004; m.shade *= rim < 0.0016 ? 0.8 : 1; return true;
}

/** A zip along x = 0; d = metres across, s = metres along. */
export function zip(m, d, s, tape = 0.011, color = [0.05, 0.05, 0.055]) {
  if (Math.abs(d) > tape) return false;
  for (let c = 0; c < 3; c++) m.color[c] = color[c]; m.tint = 0; m.rough = 0.7; m.h -= 0.001;
  if (Math.abs(d) < 0.0034) { const k = Math.sin(s * 1400 + (d > 0 ? Math.PI : 0)); m.metal = 0.7; m.rough = 0.35; for (let c = 0; c < 3; c++) m.color[c] = 0.28 + 0.22 * Math.max(0, k); m.h += 0.0025 + 0.0007 * k; }
  return true;
}
export const stitch = (d, s, w = 0.0011) => line(d, w) * step(-0.35, 0.1, Math.sin(s * 1500));
/** Ribbed cuffs and hems: x across the ribs in metres. */
export const rib = (x, n = 330) => Math.abs(Math.sin(x * n)) * 0.0011;
/** Cloth seen close: threads as far as the texture can show them. */
export const weave = (s, t, k = 0.00012) => noise(s * 900, t * 900, 3) * k + noise(s * 260, t * 420, 5) * k;
