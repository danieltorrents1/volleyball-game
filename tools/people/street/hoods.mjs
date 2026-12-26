// What is pulled over a head and leaves a hole for the face: hoods with and without fur, balaclava, headscarf, snood.
// The upper part goes with the head, the lower end stays on the shoulders (`drape`).
import { Form } from './cloth.mjs';
import { natural, rnd, soft, step, stirred } from './face.mjs';
import { relight, weld } from './light.mjs';

const TAU = Math.PI * 2;
const round = (p) => Math.atan2(p[0], p[2]);

/** Weights for cloth that hangs from the head on to the shoulders: below `low` it stays there, above `high` it goes with the head (true metres). */
export const drape = (low, high) => (x, y) => {
  const up = step(low, high, y);
  const down = step((low + high) / 2 + 0.01, low - 0.01, y);
  return [['Head', up], ['Neck', Math.max(0, 1 - up - down)], ['UpperTorso', down]];
};

/**
 * A sheet round the head with a hole at the front, closed at the crown. at(a, y) is its surface, levels the heights of its
 * rows; hole = { y, h, w, n }: middle, half height, half width as an angle, squareness. Returns edge(t), once round the hole: [angle, height].
 */
export function sheet(c, at, levels, hole, color, { seg = 16, top = null, ...o } = {}) {
  const { y, h, w, n: q = 2.4 } = hole;
  const gap = (v) => w * Math.max(0, 1 - Math.min(1, Math.abs(v - y) / h) ** q) ** (1 / q);
  // Rows beside the hole follow it, see below. The lowest one stays in any case: a helmet ends higher than its hole does.
  const ys = [y, ...levels.filter((v, i) => !i || Math.abs(v - y) > h + 0.006)];
  // Rows where the hole gets wider by even steps: its lower edge is nearly flat, and a row that leaps along it would cut through the chin.
  for (const k of [0, 0.25, 0.48, 0.69, 0.86, 0.965]) for (const s of [-1, 1]) { const v = y + s * h * (1 - k ** q) ** (1 / q); if (v > levels[0] + 0.01) ys.push(v); }
  ys.sort((a, b) => a - b);
  const from = c.pos.length / 3;
  // Only the columns next to the hole give way to it. If all of them did, those of two rows close together would cut the
  // corners of the head in different places, and one saw a ledge all the way round.
  const near = Math.min(2.7, Math.max(1.5 * w, w + 0.4));
  const rows = ys.map((v) => {
    const g = gap(v);
    const side = (a) => (a < near ? g + a * (1 - g / near) : a);
    // Columns stand closer together at the front, where one looks.
    return Array.from({ length: seg + 1 }, (_, i) => { const a = (i / seg - 0.05 * Math.sin((i / seg) * TAU)) * TAU; return at(a < Math.PI ? side(a) : TAU - side(TAU - a), v); }).flat();
  });
  const last = rows[rows.length - 1];
  const mid = top || [0, 1, 2].map((k) => last.reduce((sum, v, i) => sum + (i % 3 === k ? v : 0), 0) / (seg + 1) + (k === 1 ? 0.003 : 0));
  rows.push(Array.from({ length: seg + 1 }, () => mid).flat());
  c.grid(rows, color, o);
  relight(c, from, seg + 1);
  weld(c, from);
  return (t) => {
    const s = Math.sin(t * TAU);
    const k = Math.cos(t * TAU);
    const r = (Math.abs(s) ** q + Math.abs(k) ** q) ** (-1 / q);
    return [s * r * w, y + k * r * h];
  };
}

/** A roll of cloth along the edge of a hole, or along a part of it. */
export function rim(c, at, edge, r, color, { n = 20, seg = 5, thick = r, part = null, lift = 0, ...o } = {}) {
  const [a0, a1] = part || [0, 1];
  const points = Array.from({ length: n + 1 }, (_, i) => {
    const [a, y] = edge(a0 + ((part ? i : i % n) / n) * (a1 - a0));
    const p = at(a, y);
    const l = Math.hypot(p[0], p[2]) || 1;
    return [p[0] + (p[0] / l) * lift, p[1], p[2] + (p[2] / l) * lift, r, thick];
  });
  return c.sweep(points, color, { seg, base: part && 'round', top: part && 'round', name: 'rim', ...o });
}

/** A flat hem along the edge of a hole: it lies on the sheet and is `wide` times as large as the hole outside. */
export function border(c, at, edge, mid, wide, color, { n = 20, thick = 0.005, ...o } = {}) {
  const rows = [[wide, 0], [1 + (wide - 1) * 0.72, thick], [1.0, thick * 0.9], [0.985, -0.005]].map(([k, lift]) => Array.from({ length: n + 1 }, (_, i) => {
    const [a, y] = edge((i % n) / n);
    const p = at(a * k, mid + (y - mid) * k);
    const l = Math.hypot(p[0], p[2]) || 1;
    return [p[0] + (p[0] / l) * lift, p[1], p[2] + (p[2] / l) * lift];
  }).flat());
  const from = c.pos.length / 3;
  c.grid(rows.reverse(), color, { name: 'hem', ...o });
  relight(c, from, n + 1);
  weld(c, from);
}

/** What one sees between the edge of a hood and the face: a strip that runs back to the skin. */
export function lining(c, S, at, edge, color, { n = 16, part = [0, 1], ...o } = {}) {
  const [inner, outer] = [[], []];
  for (let i = 0; i <= n; i++) {
    const [a, y] = edge(part[0] + (i / n) * (part[1] - part[0]));
    outer.push(...at(a, y));
    const v = Math.max(S.lo + 0.01, y - 0.004);
    inner.push(...S.F.point(a * 1.06, v, -0.008));
  }
  c.grid([inner, outer], color, { name: 'lining', fine: 0.5, care: 4, ...o });
}

/** The ribs of knitted wool: a height for `fold`, in metres. */
export const ribs = (n, high = 0.0012) => (p) => high * Math.cos(round(natural(p)) * n);

/** Hood up, cords out. */
const HOOD = new Form([[1.465, 0.114, 0.104, 0.12, 2.1, -0.004], [1.52, 0.134, 0.118, 0.14, 2.1, -0.002], [1.58, 0.161, 0.139, 0.17, 2.2, 0], [1.65, 0.18, 0.157, 0.194, 2.2, 0], [1.73, 0.188, 0.172, 0.207, 2.2, 0.002], [1.81, 0.183, 0.176, 0.211, 2.2, 0.004], [1.87, 0.158, 0.158, 0.2, 2.1, 0.002], [1.915, 0.112, 0.118, 0.172, 2, -0.008], [1.94, 0.062, 0.066, 0.12, 2, -0.034], [1.95, 0.02, 0.022, 0.05, 2, -0.07]], { steps: 3 });
/** Out of a thick collar: it falls over it at the back and goes into it at the throat. */
const OUT = new Form([[1.478, 0.09, 0.07, 0.1, 2.1, -0.01], [1.5, 0.126, 0.086, 0.142, 2.1, -0.008], [1.545, 0.158, 0.114, 0.18, 2.1, -0.006], [1.6, 0.172, 0.142, 0.194, 2.2, -0.002], ...HOOD.rings.filter((r) => r[0] > 1.66)], { steps: 1 });
/** Foam between two layers: it stands off the head and keeps its shape. */
const STIFF = new Form([[1.462, 0.112, 0.102, 0.122, 2.1, -0.004], [1.52, 0.136, 0.122, 0.146, 2.2, -0.002], [1.58, 0.166, 0.146, 0.178, 2.3, 0], [1.65, 0.187, 0.166, 0.202, 2.4, 0], [1.74, 0.194, 0.182, 0.214, 2.5, 0.002], [1.83, 0.19, 0.186, 0.216, 2.5, 0.002], [1.89, 0.17, 0.168, 0.2, 2.4, 0], [1.932, 0.126, 0.124, 0.156, 2.2, -0.008], [1.957, 0.066, 0.064, 0.09, 2, -0.02], [1.963, 0.024, 0.024, 0.04, 2, -0.03]], { steps: 2 });
/**
 * out: it comes from under a jacket with a thick collar      stiff: it has no folds      room: metres more, for whoever has a thick hat on
 * peak: how far a stiff peak stands out over the brow        color, to, edge, inner: of the cloth, its light side, the seam round the face, the inside
 */
export function hood(c, S, { color = 'mainMid', to = 'main', edge: hem = 'mainSoft', inner = 'mainLo', string = 'cream', out = false, stiff = false, room = 0, peak = 0, wide = 0.78, gloss, seam: line = 'mainLo' } = {}) {
  const F = stiff ? STIFF : out ? OUT : HOOD;
  const at = (a, y) => F.point(a, y, room * step(1.56, 1.68, y));
  // Cloth that hangs: long soft folds from the temples to the nape, short ones where it meets the collar.
  const fold = stiff ? null : (p) => {
    const q = natural(p);
    const a = Math.abs(round(q));
    return 0.004 * Math.sin(a * 5 - q[1] * 24) * step(0.85, 1.6, a) * step(1.9, 1.78, q[1]) + 0.003 * Math.sin(a * 8 + 1) * step(1.63, 1.53, q[1]) - 0.004 * step(0.012, 0.0, Math.abs(q[0])) * step(0.02, -0.03, q[2]);
  };
  // The seam that joins its two halves runs over the top; a stiff one has three parts and two seams.
  const seam = (p) => { const q = natural(p); const x = stiff ? Math.abs(Math.abs(q[0]) - 0.052) : Math.abs(q[0]); return [line, 0.55 * step(0.0045, 0.0025, x) * step(0.06, 0.03, stiff ? 0 : q[2])]; };
  const levels = [F.rings[0][0], 1.5, 1.54, 1.875, 1.908, 1.932, 1.946];
  c.on(drape(1.47, 1.6), () => {
    const edge = sheet(c, at, levels, { y: 1.7, h: 0.147, w: wide, n: stiff ? 2.8 : 2.3 }, color, { to, name: 'hood', fold, paint: seam, fine: 0.8, top: [0, (stiff ? 1.965 : 1.95) + room, stiff ? -0.03 : -0.07], care: 1.2, gloss });
    if (stiff) rim(c, at, edge, 0.009, hem, { n: 20, seg: 4, fine: 0.7, care: 3, thick: 0.007, gloss });
    else rim(c, at, edge, 0.0145, hem, { to, n: 18, seg: 5, fine: 0.9, care: 3, fold: (p) => 0.002 * Math.cos(p.u * 137) });
    lining(c, S, at, edge, inner);
    if (peak) {
      const row = (r, lift) => Array.from({ length: 9 }, (_, i) => { const t = i / 8 - 0.5; const [a, y] = edge(t * 0.42); const p = at(a, y); const k = Math.cos(t * Math.PI) ** 0.7; return [p[0] * (1 + r * 0.8), p[1] + lift - r * 0.16, p[2] + 0.004 + r * k]; }).flat();
      const from = c.pos.length / 3;
      c.grid([row(-0.01, -0.006), row(peak * 0.96, -0.004), row(peak, 0.002), row(peak * 0.94, 0.007), row(-0.012, 0.012)], color, { to, name: 'peak', care: 2, fine: 0.8, gloss });
      relight(c, from, 9);
    }
  });
  if (string) cords(c, out ? 0.15 : 0.13, string);
}

/** Two cords with knotted ends that hang from a hood on the chest. */
export function cords(c, z, color) {
  for (const s of [-1, 1]) {
    c.on(drape(1.4, 1.53), () => c.sweep([[s * 0.046, 1.54, z - 0.004, 0.0068], [s * 0.054, 1.485, z + 0.012, 0.0068], [s * 0.05, 1.425, z + 0.028, 0.0068], [s * 0.05, 1.408, z + 0.032, 0.011], [s * 0.05, 1.386, z + 0.034, 0.007]], color, { seg: 4, name: 'cord', care: 9, until: 1, fine: 0.5 }));
  }
}

/** A tube of cloth, pulled up over the nose. It follows the jaw, and the nose pushes it out. half: only as much of it as one sees in a hood. */
export function snood(c, S, move, { y1 = 1.683, color = 'mainMid', to = 'main', half = false } = {}) {
  const w = (y) => S.F.at(y);
  const F = new Form([[1.462, 0.09, 0.092, 0.098, 2.1], [1.5, 0.1, 0.108, 0.104, 2.1, 0.002], [1.535, 0.1, 0.122, 0.102, 2.2, 0.006], ...[1.565, 1.6, 1.64, 1.67, 1.7].map((y) => { const [, a, f, b, n, z] = w(y); return [y, a + 0.017, f + 0.013, b + 0.012, n, z]; })], { steps: 2 });
  const n = 18;
  const top = (a) => y1 - 0.055 * step(0.5, 2.6, Math.abs(a));
  const row = (t, lift) => Array.from({ length: n }, (_, i) => {
    const a = (i / n) * TAU - Math.PI;
    const y = 1.462 + (top(a) - 1.462) * t;
    const p = F.point(a, y, lift + 0.004 * Math.sin(t * 19 + a * 1.5) * step(0.75, 0.4, t) - (half ? 0.011 * Math.max(step(0.55, 0.95, Math.abs(a)), step(1.575, 1.53, y)) : 0));
    if (p[2] > 0.06) p[2] += 0.026 * soft(Math.hypot(p[0] / 1.25, y - 1.667), 0.024);
    return p;
  }).flat();
  const from = c.pos.length / 3;
  c.on(drape(1.475, 1.555), () => stirred(c, move, () => c.grid([...[0, 0.13, 0.27, 0.41, 0.55, 0.68, 0.8, 0.9].map((t) => row(t, 0)), row(1, 0.002), row(1.012, -0.003), row(0.97, -0.012)], color, { to, closed: true, skip: (_, i) => half && Math.abs(((i + 0.5) / n) * TAU - Math.PI) > 0.92, name: 'snood', care: 1.5, fine: 0.9, fold: (p) => 0.0022 * Math.sin(p.v * 105 + 1.4 * Math.sin(p.u * 16)) * step(0.16, 0.08, p.v) + 0.0006 * Math.sin(p.u * 420) })));
  relight(c, from, n + 1, { closed: true });
}

/** The hood of a parka: deep, with a thick ring of fur round the face. */
const PARKA = new Form([[1.465, 0.122, 0.112, 0.132, 2.1, -0.006], [1.52, 0.148, 0.126, 0.158, 2.1, -0.006], [1.59, 0.18, 0.144, 0.192, 2.2, -0.004], [1.67, 0.198, 0.16, 0.216, 2.2, 0], [1.76, 0.204, 0.172, 0.226, 2.2, 0], [1.84, 0.191, 0.17, 0.222, 2.2, 0], [1.9, 0.154, 0.142, 0.194, 2.1, -0.004], [1.938, 0.102, 0.098, 0.145, 2, -0.014], [1.955, 0.04, 0.04, 0.06, 2, -0.03]], { steps: 3 });
export function parka(c, S, room = 0) {
  const at = (a, y) => PARKA.point(a, y, room * step(1.56, 1.68, y));
  const fold = (p) => { const q = natural(p); const a = Math.abs(round(q)); return 0.004 * Math.sin(a * 4.6 - q[1] * 22) * step(0.9, 1.6, a) * step(1.9, 1.8, q[1]); };
  c.on(drape(1.47, 1.6), () => {
    const edge = sheet(c, at, [1.465, 1.5, 1.542, 1.885, 1.918, 1.942], { y: 1.708, h: 0.158, w: 0.86, n: 2.3 }, 'mainMid', { to: 'main', name: 'hood', seg: 14, fine: 0.7, fold, top: [0, 1.957, -0.03], care: 1.2 });
    lining(c, S, at, edge, 'peltLo');
    fur(c, at, edge);
  });
}

/** Fur: a roll with locks that lie over it and point away from the face. The long ones make the outline. */
function fur(c, at, edge) {
  rim(c, at, edge, 0.034, 'peltLo', { to: 'pelt', lift: 0.012, n: 14, seg: 5, fine: 0.6, name: 'fur', fold: (p) => 0.004 * Math.sin(p.v * 160 + 2 * Math.sin(p.u * 60)) });
  const [cx, cy] = [0, 1.708];
  for (const [reach, high, n, first] of [[0.076, 0, 19, 0], [0.05, 0.013, 15, 0.5]]) {
    for (let i = 0; i < n; i++) {
      const [a, y] = edge((i + first) / n);
      const p = at(a, y);
      const d = Math.hypot(p[0] - cx, p[1] - cy) || 1;
      const [dx, dy] = [(p[0] - cx) / d, (p[1] - cy) / d];
      const k = 0.76 + 0.46 * Math.abs(Math.sin(i * 7.3 + first * 4));
      const lean = 0.4 * Math.sin(i * 2.7 + first * 5) + 0.25;
      // out: metres from the edge, away from the face; front: towards whoever looks. A lock is a leaf with a ridge.
      const lock = (out, front, side, wide) => [-1, 0, 1].map((t) => [p[0] + dx * out + dy * (side + t * wide), p[1] + dy * out - dx * (side + t * wide), p[2] + 0.012 + front + (t ? -wide * 0.55 : 0)]);
      const rows = [lock(-0.032, 0.014 + high, 0, 0.012), lock(-0.002, 0.041 + high, 0.002, 0.026), lock(reach * k * 0.55, 0.03 + high, reach * lean * 0.3, 0.023), lock(reach * k * 1.14, -0.002, reach * lean, 0.001)];
      const color = (i + first * 2) % 3 ? 'pelt' : '#736b79';
      c.grid(rows.map((r) => r.flat()), color, { name: 'fur', fine: 0.6, care: 0.7, until: first ? 1 : 2, up: [0, 0, 1], paint: (q) => [(i * 5 + first * 2) % 4 ? 'peltHi' : 'cream', step(0.03, 0.1 * k, q.v)] });
    }
  }
}

/** A balaclava with one hole, wide enough for eyes and brows: one sheet from the crown to the collar. The mouth moves under the wool. */
export function bally(c, P, S, move, m, { hole = { y: 1.737, h: 0.08, w: 0.88, n: 2.7 }, fold = ribs(44), edge: hem = 0.0118, paint = null, gloss, fine = 1.2 } = {}) {
  const { mouth: M } = P;
  const W = new Form([[1.43, 0.088, 0.084, 0.092], [1.475, 0.082, 0.081, 0.088], [1.512, 0.085, 0.089, 0.09, 2.1, 0.001], [1.54, 0.098, 0.108, 0.098, 2.15, 0.006], [1.562, 0.115, 0.13, 0.108, 2.3, 0.01], [1.592, 0.138, 0.147, 0.12, 2.45, 0.012], ...P.skull.filter((r) => r[0] > 1.61).map(([y, w, f, b, n, z]) => [y, w + 0.0125, f + 0.0115, b + 0.0135, n, z]), [1.899, 0.012, 0.012, 0.014, 2, 0.01]].sort((a, b) => a[0] - b[0]), { steps: 3 });
  const at = (a, y) => {
    const q = W.point(a, y);
    if (q[2] > 0.06) {
      // The nose pushes the wool out, the lips press a crease into it, and it is drawn in when somebody shouts.
      q[2] += 0.024 * soft(Math.hypot(q[0] / 1.25, y - 1.664), 0.022);
      q[2] -= 0.007 * soft(y - M.y, 0.009) * step(0.05, 0.03, Math.abs(q[0]));
      q[2] -= (0.014 * m.open + 0.004 * m.teeth) * soft(Math.hypot(q[0] / 1.6, y - M.y + 0.006), 0.02);
    }
    return q;
  };
  const line = (p) => { const [x, y, z] = natural(p); return z > 0 ? ['mainLo', 0.8 * step(0.0062, 0.0035, Math.abs(y - M.y - 0.008 * (x / 0.04) ** 2 * (x > 0 ? 1 : 0.3))) * step(0.043, 0.036, Math.abs(x))] : null; };
  c.on(drape(1.475, 1.56), () => stirred(c, move, () => {
    const edge = sheet(c, at, [1.43, 1.475, 1.515, 1.545, 1.572, 1.594, M.y, 1.626, 1.647, 1.845, 1.87, 1.888], hole, 'mainMid', { to: 'main', name: 'wool', seg: 16, fold, paint: (p) => line(p)?.[1] > 0.1 ? line(p) : paint?.(p) || null, fine, care: 1.6, gloss });
    rim(c, at, edge, hem, 'mainLo', { to: 'mainMid', thick: hem * 0.85, n: 20, seg: 5, care: 3, fine: 0.8, gloss, fold: (p) => 0.0012 * Math.sin(p.v * 420) });
  }));
  return at;
}

/**
 * A headscarf: smooth round the face over a dark band, one end drawn under the chin and over the other shoulder, the rest
 * going into the coat, or falling on the shoulders in soft folds where the collar is low.
 * fall: draws that last part in `fn`, so that it can be left out.
 */
const SCARF = new Form([[1.49, 0.094, 0.102, 0.1, 2.1, 0], [1.53, 0.108, 0.126, 0.112, 2.1, 0.004], [1.57, 0.135, 0.149, 0.14, 2.1, 0.004], [1.62, 0.159, 0.16, 0.172, 2.1, 0.003], [1.69, 0.173, 0.167, 0.195, 2.1, 0.002], [1.76, 0.177, 0.169, 0.208, 2.1, 0], [1.83, 0.169, 0.161, 0.2, 2.1, 0], [1.88, 0.141, 0.135, 0.168, 2.05, -0.003], [1.915, 0.096, 0.091, 0.118, 2, -0.008], [1.93, 0.036, 0.034, 0.044, 2, -0.014]], { steps: 3 });
const FALL = new Form([[1.33, 0.17, 0.198, 0.192, 2.3], [1.4, 0.19, 0.192, 0.19, 2.3], [1.44, 0.196, 0.165, 0.174, 2.25], [1.472, 0.163, 0.139, 0.15, 2.15], [1.5, 0.12, 0.123, 0.126, 2.1, 0.002], [1.525, 0.108, 0.122, 0.114, 2.1, 0.004]], { steps: 2 });
export function hijab(c, S, move, fall = (fn) => fn()) {
  const holy = { holy: true };
  const at = (a, y) => SCARF.point(a, y);
  // Round the head it lies smooth; folds run from the temples down and across under the chin.
  const fold = (p) => {
    const q = natural(p);
    const a = round(q);
    return 0.004 * Math.sin(q[1] * 56 + Math.abs(a) * 4) * step(0.7, 1.4, Math.abs(a)) * step(1.88, 1.74, q[1]) + 0.0045 * Math.sin(q[1] * 95 + a * 2.6) * step(1.6, 1.55, q[1]);
  };
  const follow = (p) => (p[1] < 1.6 && p[2] > 0 ? move(p) : p);
  stirred(c, follow, () => c.on(drape(1.47, 1.58), () => {
    const edge = sheet(c, at, [1.505, 1.54, 1.85, 1.882, 1.908, 1.924], { y: 1.694, h: 0.128, w: 0.74, n: 2.15 }, 'mainMid', { to: 'main', name: 'scarf', fold, top: [0, 1.931, -0.014], care: 1.2, ...holy });
    border(c, at, edge, 1.694, 1.1, 'main', { care: 12, ...holy });
    // The band underneath shows along the forehead; further down one sees the inside of the scarf.
    const n = 18;
    const ring = (fn) => Array.from({ length: n + 1 }, (_, i) => { const [a, y] = edge((i % n) / n); return fn(a, y, Math.max(0, (y - 1.694) / 0.128)); }).flat();
    const on = (a, y, lift) => { const p = S.at(a, y); const l = Math.hypot(p[0], p[2]); return [p[0] + (p[0] / l) * lift, p[1], p[2] + (p[2] / l) * lift]; };
    c.grid([ring((a, y, t) => on(a * 0.97, y - 0.017 * t, -0.003)), ring((a, y, t) => on(a * 0.985, y - 0.015 * t, 0.0035)), ring((a, y) => at(a, y).map((v, k) => (k === 1 ? v : v * 0.985)))], 'mainLo', { name: 'band', fine: 0.6, care: 6, ...holy });
  }));
  // One end is drawn under the chin and round the neck: a ribbon that lies on the rest. [angle, height, half width]
  const way = [[-1.42, 1.652, 0.006], [-1.2, 1.596, 0.024], [-0.8, 1.55, 0.034], [-0.28, 1.523, 0.037], [0.28, 1.511, 0.037], [0.85, 1.507, 0.036], [1.45, 1.514, 0.034], [2.1, 1.53, 0.027], [2.7, 1.55, 0.012]];
  const lies = (a, y, lift = 0) => FALL.point(a, y, 0.004 + 0.008 * step(1.45, 1.48, y) + lift);
  const out = (a, y, lift) => { const [p, q] = [SCARF.point(a, Math.max(1.49, y)), lies(a, y)]; const r = Math.max(Math.hypot(p[0], p[2]), Math.hypot(q[0], q[2]) * step(1.545, 1.52, y)) + lift; return [Math.sin(a) * r, y, Math.cos(a) * r]; };
  const ribbon = [[-1, 0.0035], [-0.8, 0.01], [0, 0.0135], [0.8, 0.0095], [1, 0.002]].map(([t, lift]) => way.flatMap(([a, y, w], i) => {
    const [p, q] = [way[Math.max(0, i - 1)], way[Math.min(way.length - 1, i + 1)]];
    const [dx, dy] = [(q[0] - p[0]) * 0.13, q[1] - p[1]];
    const l = Math.hypot(dx, dy);
    return out(a - (dy / l) * t * w * 7.5, y + (dx / l) * t * w, i && i < way.length - 1 ? lift : -0.004);
  }));
  c.on(drape(1.46, 1.56), () => stirred(c, follow, () => { const from = c.pos.length / 3; c.grid(ribbon, 'mainMid', { to: 'main', name: 'scarf', care: 3, fine: 0.9, fold: (p) => 0.004 * Math.sin(p.v * 250 + p.u * 9), ...holy }); relight(c, from, way.length); }));
  // Long at the front and the back; at the sides it ends at the neck, because the sleeves of a thick coat begin there.
  const n = 22;
  const hem = (a) => { const k = Math.abs(Math.cos(a)); return 1.507 - step(0.2, 0.98, k) * (Math.cos(a) > 0 ? 0.16 : 0.135) + 0.005 * Math.sin(a * 5 + 0.6) * k; };
  const rows = [0, 0.02, 0.3, 0.55, 0.78, 1].map((t, r) => Array.from({ length: n }, (_, i) => {
    const a = (i / n) * TAU - Math.PI;
    const y = hem(a) + (1.522 - hem(a)) * t;
    return lies(a, y, (r === 0 ? -0.01 : 0) + 0.006 * Math.sin(a * 5 + 1) * (1 - t));
  }).flat());
  fall(() => c.on(drape(1.44, 1.56), () => c.grid(rows, 'mainMid', { to: 'main', closed: true, name: 'scarf', fine: 0.9, ...holy, fold: (p) => { const a = round(natural(p)); return 0.0045 * Math.sin(a * 5 + 1 + (p.y - 1.4) * 16) * step(1.5, 1.44, p.y); } })));
}
