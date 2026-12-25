// Smooth light on sheets whose rows stand at uneven distances. `Cloth.grid` looks at both neighbours of a point alike, and a
// row that has one neighbour close by and one far away gets a visible crease. Here the closer neighbour counts for more.
import { cross, unit } from './cloth.mjs';

/**
 * Works out the normals of a grid again that has just been drawn, without `hard` rows: it began at vertex `from`.
 *   cols    points per row, including the last one that lies on the first where the grid is closed
 *   closed  whether it is        cut   a row that has nothing to do with the next one (a mouth)
 *   rows    how many, if more points follow that do not belong to the grid
 */
export function relight(c, from, cols, { closed = false, cut = -1, rows = Math.floor((c.pos.length / 3 - from) / cols) } = {}) {
  const n = closed ? cols - 1 : cols;
  const at = (r, i) => { const o = (from + r * cols + (closed ? (i + n) % n : i)) * 3; return [c.pos[o], c.pos[o + 1], c.pos[o + 2]]; };
  /** The direction of a line through p from one neighbour to the other: the closer one counts for more. */
  const along = (p, before, after) => {
    const a = before && before.map((v, k) => p[k] - v);
    const b = after && after.map((v, k) => v - p[k]);
    const [la, lb] = [a ? Math.hypot(...a) : 0, b ? Math.hypot(...b) : 0];
    if (la < 1e-6 && lb < 1e-6) return null;
    if (la < 1e-6) return b.map((v) => v / lb);
    if (lb < 1e-6) return a.map((v) => v / la);
    return a.map((v, k) => (v / la) * lb + (b[k] / lb) * la);
  };
  const out = new Float32Array(rows * cols * 3);
  for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) {
    const p = at(r, i);
    const [lo, hi] = r <= cut ? [0, cut] : [cut + 1, rows - 1];
    const u = along(p, closed || i > 0 ? at(r, i - 1) : null, closed || i < n - 1 ? at(r, i + 1) : null);
    const v = along(p, r > lo ? at(r - 1, i) : null, r < hi ? at(r + 1, i) : null);
    const o = (from + r * cols + i) * 3;
    const was = [c.nor[o], c.nor[o + 1], c.nor[o + 2]];
    let m = u && v && unit(cross(u, v));
    if (!m) m = was;
    else if (m[0] * was[0] + m[1] * was[1] + m[2] * was[2] < 0) m = m.map((x) => -x);
    out.set(m, (r * cols + i) * 3);
    if (closed && i === 0) out.set(m, (r * cols + n) * 3);
  }
  for (let k = 0; k < out.length; k++) c.nor[from * 3 + k] = out[k];
}

/** Points that lie in the same place share their light: no crease where a sheet closes. */
export function weld(c, from, to = c.pos.length / 3) {
  const at = new Map();
  for (let v = from; v < to; v++) {
    const id = [0, 1, 2].map((k) => Math.round(c.pos[v * 3 + k] * 20000)).join();
    if (at.has(id)) at.get(id).push(v);
    else at.set(id, [v]);
  }
  for (const l of at.values()) {
    if (l.length < 2) continue;
    const s = [0, 1, 2].map((k) => l.reduce((a, v) => a + c.nor[v * 3 + k], 0));
    const d = Math.hypot(...s);
    if (d < 0.4 * l.length) continue;
    for (const v of l) for (let k = 0; k < 3; k++) c.nor[v * 3 + k] = s[k] / d;
  }
}
