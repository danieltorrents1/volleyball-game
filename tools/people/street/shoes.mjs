// Shoes: chunky trainers with a thick sole, and slippers. One upper, one sole; guards, tongue and laces are painted on them.
const TAU = Math.PI * 2;
const step = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Outline of a foot seen from above at angle a (0 = toes): wide at the ball, narrow in the middle. grow: metres wider, zf and zb: how far it reaches. */
function outline(a, grow, zf, zb, thin = 1) {
  const s = Math.sin(a);
  const c = Math.cos(a);
  const mid = (zf + zb) / 2;
  const half = (zf - zb) / 2 + grow;
  const z = mid + Math.sign(c) * Math.abs(c) ** 0.86 * half;
  const ball = Math.exp(-(((z - 0.125) / 0.075) ** 2));
  const heel = Math.exp(-(((z + 0.045) / 0.06) ** 2));
  const w = (0.05 + 0.0165 * ball + 0.0075 * heel) * thin + grow;
  return [-0.1 + Math.sign(s) * Math.abs(s) ** 0.78 * w, z];
}

/**
 * Any shoe that is laced or slipped on: a sole and an upper; tongue, laces, toecap and heel are painted on.
 *   sole   { h: how thick, color, to, out: how far it stands out, heel: how much higher the heel is, flat: nothing on it, paint, gloss }
 *   slim   1 = as wide as a trainer      low   metres lower at the ankle      long   metres longer at the toes      round   > 1: puffed up
 */
export function shoe(c, { sole = {}, upper = true, color = 'mainMid', to = 'main', gloss = 0.22, slim = 1, low = 0, long = 0, round = 1, paint, fine = 1.8 } = {}) {
  const { h = 0.047, out = 0.006, heel = 0 } = sole;
  c.both((side) => c.on(side > 0 ? 'footR' : 'footL', () => {
    const n = Math.round(c.sides(15) / 2) * 2;
    const ring = (y, grow, zf, zb, thin, tilt = 0) => Array.from({ length: n }, (_, i) => {
      const [x, z] = outline((i / n) * TAU - Math.PI, grow, zf + long, zb, thin * slim);
      return [x, y + tilt * (z - 0.05), z];
    }).flat();
    // The sole swells a little and turns up at the toes; a heel of its own lifts the arch.
    const up = (row, k, arch = 0) => row.map((v, i) => (i % 3 === 1 ? v + k * step(0.13, 0.22, row[i + 1]) + arch * step(-0.035, -0.02, row[i + 1]) * step(0.1, 0.05, row[i + 1]) : v));
    c.grid([up(ring(0, out - 0.012, 0.196, -0.088, 1), 0.012, heel), up(ring(h * 0.26, out, 0.2, -0.092, 1), 0.01, heel * 0.6), up(ring(h * 0.72, out - 0.0005, 0.2, -0.092, 1), 0.006), up(ring(h, out - 0.009, 0.196, -0.088, 1), 0.004)], sole.color, {
      to: sole.to, closed: true, base: 'flat', top: sole.flat ? 'flat' : null, fine: 1.2, care: 2, gloss: sole.gloss ?? 0.2, name: 'sole', paint: sole.paint,
    });
    if (!upper) return;
    // The upper runs up the instep to the ankle.
    const y0 = h - 0.007;
    const y = (v) => Math.max(y0 + (v - 0.04) * 0.4, v - low * step(0.05, 0.12, v));
    const r = (v) => (round - 1) * v;
    const rows = [ring(y0, 0.001 + r(0.05), 0.194, -0.087, 1), ring(y(0.062), 0.0015 + r(0.09), 0.19, -0.089, 1, 0.01), ring(y(0.086), -0.004 + r(0.11), 0.158 + r(0.12), -0.09, 0.98), ring(y(0.107), -0.007 + r(0.1), 0.112 + r(0.2), -0.088, 0.96), ring(y(0.128), -0.007 + r(0.06), 0.082, -0.085, 0.92), ring(y(0.14), -0.004, 0.072, -0.081, 0.94), ring(y(0.143), -0.011, 0.062, -0.072, 0.9), ring(y(0.12), -0.014, 0.056, -0.066, 0.88)];
    c.grid(rows, color, { to, closed: true, base: null, top: null, gloss, name: 'shoe', care: 4, fine, paint });
  }));
}

/** Fluffy slippers. */
export function slippers(c, { cloth = 'slipper', light = 'slipperHi', wool = 'cream' } = {}) {
  c.both((side) => c.on(side > 0 ? 'footR' : 'footL', () => {
    const n = Math.round(c.sides(14) / 2) * 2;
    const ring = (y, grow, zf, zb, thin) => Array.from({ length: n }, (_, i) => { const [x, z] = outline((i / n) * TAU - Math.PI, grow, zf, zb, thin); return [x, y, z]; }).flat();
    c.grid([ring(0, 0, 0.19, -0.086), ring(0.008, 0.005, 0.192, -0.09), ring(0.026, 0.004, 0.192, -0.09)], 'creamLo', { to: 'cream', closed: true, base: 'flat', name: 'sole', fine: 0.7, care: 6 });
    c.grid([ring(0.022, 0.001, 0.19, -0.086), ring(0.056, 0.004, 0.186, -0.09), ring(0.08, -0.001, 0.158, -0.088), ring(0.092, -0.004, 0.1, -0.082, 0.95), ring(0.094, -0.012, 0.075, -0.066, 0.9)], cloth, { to: light, closed: true, name: 'shoe', care: 6 });
    // A woolly cuff and a pompom.
    c.sweep(Array.from({ length: 11 }, (_, i) => [-0.1 + Math.sin((i / 10) * TAU) * 0.05, 0.092 + 0.012 * Math.cos((i / 10) * TAU), 0.004 + Math.cos((i / 10) * TAU) * 0.066, i % 2 ? 0.019 : 0.0155]), wool, { to: 'white', seg: 6, base: null, top: null });
    c.orb([-0.1, 0.11, 0.118], [0.028, 0.026, 0.028], wool, { to: 'white', seg: 8, until: 1 });
  }));
}

/** Socks that show between shoe and trousers. */
export function socks(c, color = 'white', top = 0.24, o = {}) {
  c.both((side) => c.on(side > 0 ? 'legR' : 'legL', () => c.loft([[0.1, 0.05, 0.052, 0.056], [0.15, 0.05, 0.052, 0.055], [top, 0.052, 0.053, 0.056]], color, { x: -0.1, seg: 9, base: null, top: null, fine: 0.6, name: 'sock', ...o })));
}
