// The skin of a face: one sheet from the chin to the hairline, with nose, lips, brow and cheeks shaped out of it, the
// inside of the mouth, the teeth, the ears and the neck. What tells two people apart are numbers: see faces.mjs.
//
// Heads are drawn at natural size and blown up from the chin (`grown`): this game lives on its faces.
import { Form, cross, unit } from './cloth.mjs';
import { relight, weld } from './light.mjs';

const TAU = Math.PI * 2;
const BIG = 1.12;
const CHIN = 1.556;

/** What a face can do, in the order of the morphs. See folk.mjs for what 1 means. */
export const MOODS = ['shutLeft', 'shutRight', 'open', 'angry', 'pain', 'teeth', 'gazeLeft', 'gazeUp'];

export const step = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** 1 in the middle, soft towards r. */
export const soft = (d, r) => Math.exp(-(d * d) / (r * r));
/** Noise that is the same every time. */
export const rnd = (x, y = 0) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };

/** Whatever fn draws at natural size becomes as large as heads are in this game. */
export const grown = (c, fn) => c.group([0, CHIN, 0], null, () => c.group([0, -CHIN, 0], null, fn), BIG);
/** A painted point { x, y, z } back at natural size. */
export const natural = (p) => [p.x / BIG, CHIN + (p.y - CHIN) / BIG, p.z / BIG];

/** Moves everything that fn draws: `move` takes a point at natural size and returns where it goes. */
export function stirred(c, move, fn) {
  const from = c.pos.length;
  fn();
  for (let i = from; i < c.pos.length; i += 3) {
    const [x, y, z] = move([c.pos[i] / BIG, CHIN + (c.pos[i + 1] - CHIN) / BIG, c.pos[i + 2] / BIG]);
    c.pos[i] = x * BIG;
    c.pos[i + 1] = CHIN + (y - CHIN) * BIG;
    c.pos[i + 2] = z * BIG;
  }
  return c;
}

/**
 * Where a point of the face goes in mood m. side: 1 = hangs on the lower jaw, -1 = on the skull, 0 = found from its height.
 * Beards, masks and scarves use the same function, so that they go where the skin below them goes.
 */
export function feelings(P, m) {
  const { y: my, w: mw } = P.mouth;
  return ([x, y, z], side = 0) => {
    const ax = Math.abs(x);
    const s = Math.sign(x);
    let [dx, dy, dz] = [0, 0, 0];
    if (m.open) {
      const by = 1 - step(my - 0.035, my + 0.045, y);
      const q = Math.max(0, 1 - (ax / mw) ** 2.5);
      const w = (side > 0 ? by + (1 - by) * q : side < 0 ? by * (1 - q) : by) * step(-0.05, 0.07, z) * m.open;
      dx -= x * 0.08 * w;
      dy -= 0.036 * w * (0.4 + 0.6 * Math.min(1, Math.max(0, z) / 0.15));
      dz -= 0.01 * w;
    }
    if (m.teeth) {
      const low = side ? side > 0 : y < my;
      const near = (1 - step(0.004, low ? 0.038 : 0.046, Math.abs(y - my))) * step(0.02, 0.09, z) * m.teeth;
      const q = Math.max(0, 1 - (ax / mw) ** 3);
      const wide = step(0, mw, ax) * (1 - step(mw * 1.15, mw * 2.5, ax));
      dx += s * 0.011 * wide * near;
      dy += ((low ? -0.011 : 0.0095) * q + 0.003 * wide) * near;
      dz -= 0.005 * wide * near;
      const cheek = soft(Math.hypot(ax - 0.068, y - my - 0.042), 0.026) * step(0.02, 0.08, z) * m.teeth;
      dy += 0.005 * cheek;
      dz += 0.005 * cheek;
    }
    if (m.angry) {
      const brow = soft(Math.hypot((ax - 0.03) / 1.6, y - 1.79), 0.022) * m.angry;
      dy -= 0.008 * brow;
      dz += 0.002 * brow;
      const wing = soft(Math.hypot(ax - 0.036, y - 1.668), 0.016) * step(0.1, 0.14, z) * m.angry;
      dx += s * 0.003 * wing;
      dy += 0.003 * wing;
    }
    if (m.pain) {
      const brow = soft(Math.hypot((ax - 0.02) / 1.4, y - 1.79), 0.02) * m.pain;
      dy += 0.006 * brow;
      const cheek = soft(Math.hypot(ax - 0.074, y - 1.665), 0.028) * step(0.02, 0.08, z) * m.pain;
      dy += 0.005 * cheek;
      dz += 0.003 * cheek;
      const corner = soft(Math.hypot(ax - mw, y - my), 0.018) * step(0.02, 0.09, z) * m.pain;
      dy -= 0.005 * corner;
      dx += s * 0.003 * corner;
    }
    return [x + dx, y + dy, z + dz];
  };
}

/** Where the columns of the sheet stand, from the middle to the side; behind them come angles. */
const X = [0, 0.012, 0.025, 0.037, 0.05, 0.07, 0.094, 0.117, 0.137];
const K = X.length - 1;

/** The shape of a head without the things that stick out of it. */
export const skullOf = (P) => new Form(P.skull, { steps: 3 });

/** Bumps and hollows of every face: [x, y, width, height, how far]. A person adds more with `relief`. */
const RELIEF = [[0.045, 1.787, 0.05, 0.014, 0.005], [0.053, 1.728, 0.042, 0.036, -0.005], [0.098, 1.662, 0.028, 0.02, 0.003]];

/** Everything about the surface of a face that others need too. */
export function surface(P) {
  const F = skullOf(P);
  const { mouth: M } = P;
  const lo = F.rings[0][0];
  const relief = [...RELIEF, [0, lo + 0.018, 0.034, 0.015, P.chin ?? 0.005], [0, M.y - 0.018, 0.026, 0.008, -0.0025], ...(P.relief || [])];
  /** The mouth is no ruler: how far its line is lifted at x. */
  const smirk = (x) => {
    const t = Math.min(1, Math.abs(x) / M.w);
    return (x < 0 ? M.up[0] : M.up[1]) * t * t * (1 - step(M.w, 0.1, Math.abs(x)));
  };
  /** The jaw rises from the chin towards the ears. */
  const rise = (a, y) => (P.jaw ?? 0.045) * 0.5 * (1 - Math.cos(a)) * (1 - step(lo, lo + 0.1, y));
  const at = (a, y) => {
    const p = F.point(a, y);
    const n = F.normal(a, y);
    let d = 0;
    if (p[2] > 0) for (const [x, v, w, h, k] of relief) d += k * Math.exp(-(((Math.abs(p[0]) - x) / w) ** 2) - ((y - v) / h) ** 2);
    return [p[0] + n[0] * d, y + rise(a, y), p[2] + n[2] * d];
  };
  const on = (x, y) => at(F.angle(x, y), y);
  const normal = (a, y) => { const [p, q, r, s] = [at(a - 0.03, y), at(a + 0.03, y), at(a, y - 0.004), at(a, y + 0.004)]; return unit(cross(q.map((v, k) => v - p[k]), s.map((v, k) => v - r[k]))); };
  return { F, at, on, normal, lo, smirk };
}

/** Where the points of a mouth stand, from its middle (0) to its corner (1). */
const LIP = [0, 0.32, 0.6, 0.83, 1];
const NOSE = [0, 0.48, 0.84, 1];

/**
 * The sheet of skin, all the way round. A head is drawn in pieces, because hats, hoods and masks hide some of them:
 * pick = 'eyes': the front from under the nose up, 'chin': the front below that, 'sides': everything else.
 */
export function skin(c, P, S, move, pick) {
  const { F, at, normal, lo, smirk } = S;
  const { mouth: M, nose: N, eye: E } = P;
  // A point that lies on the plain skin knows the light there; only noses and lips have to work theirs out.
  const skinAt = (a, y, plain = true) => { const p = at(a, y); if (plain) p.light = normal(a, y); return p; };
  const on = (x, y, plain) => skinAt(F.angle(x, y), y, plain);
  const angles = [1.26, 1.6, 2.02, 2.5, Math.PI];
  const last = K + angles.length;
  const ks = Array.from({ length: last * 2 }, (_, i) => i - last);
  // The two edges of the mouth cross over a little, so that nothing shows between closed lips.
  const rows = [
    { y: lo + 0.008, under: 0.45 }, { y: lo }, { y: lo + 0.012 }, { y: lo + 0.03 },
    { y: M.y - 0.015, lip: 0.4 }, { y: M.y - 0.0075, lip: 1, full: M.full[1], side: 1 }, { y: M.y, lip: 1, full: M.full[1] * 0.5 - 0.0012, side: 1, cross: 0.0006 },
    { y: M.y, lip: 1, full: M.full[0] * 0.6, side: -1, cross: -0.0006 }, { y: M.y + 0.0068, lip: 1, full: M.full[0], side: -1 }, { y: M.y + 0.0145, lip: 0.4, side: -1 },
    ...N.map(([y, hw, out]) => ({ y, hw, out })),
    { y: 1.785 }, { y: 1.814 }, { y: 1.85 }, ...(P.high ? [{ y: 1.874 }] : []),
  ];
  const lower = 6; // the lower edge of the mouth; the next row is the upper one
  const spot = (row, i) => {
    const k = Math.abs(i);
    const s = i < 0 ? -1 : 1;
    if (row.under) { const p = F.point(k > K ? s * angles[k - K - 1] : F.angle(s * X[k] * 0.35, lo), lo); return [p[0] * row.under, row.y, F.rings[0][5] + (p[2] - F.rings[0][5]) * row.under]; }
    if (k > K) return skinAt(s * angles[k - K - 1], row.y);
    const fit = Math.min(1, F.at(row.y)[1] / 0.15);
    let x = X[k] * fit;
    const own = row.lip ? M.w * LIP[Math.min(k, 4)] : row.hw ? (k < 4 ? row.hw * NOSE[k] : row.hw + 0.012) : x;
    const four = row.hw ? row.hw + 0.012 : M.w;
    if (row.lip || row.hw) x += ((k <= 4 ? own : four + ((X[k] - X[4]) / (X[K] - X[4])) * (X[K] * fit - four)) - x) * (row.lip === 0.4 ? 0.6 : 1);
    if (row.lip) {
      // Lips grow thin towards the corners, where all rows meet.
      const t = x / M.w;
      const thin = t < 1 ? 0.3 + 0.7 * Math.sqrt(1 - t * t) : 0.3 + 0.7 * step(M.w, M.w + 0.05, x);
      const p = on(s * x, M.y + (row.y - M.y) * thin + (k < 4 ? row.cross || 0 : 0) + smirk(s * x) * (row.lip === 0.4 ? 0.88 : 1), k > 4 || row.lip === 0.4);
      if (row.full && t < 1) p[2] += row.full * Math.sqrt(1 - t * t);
      return p;
    }
    const p = on(s * x, row.y, !row.out || k > 3);
    if (row.hw && k < 3) p[2] += row.out * (1 - NOSE[k] ** 2.3) ** 0.52;
    return p;
  };
  const list = rows.map((row) => ks.map((i) => spot(row, i)));
  const behind = (p) => Math.hypot((Math.abs(p[0]) - E.x) / 0.92, p[1] - E.y, p[2] - E.z) < E.r * 0.95;
  const from = c.pos.length / 3;
  const n = ks.length;
  c.grid(list.map((l, r) => l.flatMap((p) => move(p, rows[r].side || 0))), 'skin', {
    name: 'face', closed: true, fine: pick === 'sides' ? 0.75 : 1.7, care: 4, paint: complexion(P, S),
    skip: (r, i) => {
      if (r === lower) return true;
      const j = (i + 1) % n;
      const mine = Math.max(Math.abs(ks[i]), Math.abs(ks[j])) > K + 1 ? 'sides' : rows[r].y < N[0][0] - 1e-6 ? 'chin' : 'eyes';
      return mine !== pick || [list[r][i], list[r][j], list[r + 1][i], list[r + 1][j]].every(behind);
    },
  });
  relight(c, from, n + 1, { closed: true, cut: lower });
  const wide = n + 1;
  list.forEach((l, r) => { for (let i = 0; i < wide; i++) if (l[i % n].light) for (let k = 0; k < 3; k++) c.nor[(from + r * wide + i) * 3 + k] = l[i % n].light[k]; });
  weld(c, from);
}

/** The colours of a face, as factors of the player's own skin. */
function complexion(P, { lo, smirk }) {
  const { mouth: M, nose: N, eye: E } = P;
  const tip = N.reduce((a, b) => (b[2] > a[2] ? b : a));
  const base = N[1];
  return (q) => {
    const [x, y, z] = natural(q);
    const ax = Math.abs(x);
    const f = [1, 1, 1];
    const mix = (t, r, g, b) => { f[0] += (r - f[0]) * t; f[1] += (g - f[1]) * t; f[2] += (b - f[2]) * t; };
    const front = step(0.0, 0.08, z);
    mix(0.6 * step(lo + 0.055, lo - 0.004, y), 0.72, 0.6, 0.59); // the jaw turns away from the light
    mix(0.35 * step(0.072, 0.05, Math.hypot(ax - E.x, y - E.y)) * front, 0.78, 0.62, 0.62); // round the eyes
    mix((P.blush ?? 0.62) * step(0.031, 0.014, Math.hypot((ax - 0.1) * 0.85, (y - 1.656) * 1.3)) * front, 1.14, 0.7, 0.65);
    mix((P.red ?? 0.6) * step(tip[1] * 1.3, tip[1] * 0.55, Math.hypot(ax, (y - tip[0]) * 1.15)) * step(0.155, 0.175, z), 1.13, 0.74, 0.68);
    // Under the nose it is dark.
    mix(0.3 * step(base[0] + 0.007, base[0] - 0.002, y) * step(tip[1] * 1.2, tip[1] * 0.7, ax) * step(M.y + 0.016, M.y + 0.026, y), 0.62, 0.48, 0.46);
    if (P.stubble) mix(P.stubble * front * step(1.655, 1.625, y - 0.3 * Math.max(0, ax - 0.06)) * step(0.0075, 0.012, Math.abs(y - M.y - smirk(x)) + 0.012 * step(M.w, M.w * 1.2, ax)), 0.66, 0.66, 0.72);
    if (P.lines) mix(0.75 * age(ax, y) * front, 0.62, 0.5, 0.48);
    P.marks?.(mix, x, y, z);
    // Lips, and the shadow below them.
    const d = y - M.y - smirk(x);
    const t = Math.min(1, ax / M.w);
    const half = (d > 0 ? 0.0088 : 0.0098) * (0.25 + 0.75 * Math.sqrt(1 - t * t));
    mix((M.lip ?? 0.4) * front * step(half + 0.0018, half - 0.0022, Math.abs(d)) * step(1.05, 0.92, ax / M.w), 0.86, 0.48, 0.5);
    mix(0.35 * front * soft((d + 0.0165) / 0.8, 0.006) * step(M.w * 0.7, M.w * 0.3, ax), 0.72, 0.6, 0.6);
    return { skin: f };
  };
}

/** Lines that years of laughing leave: from the nose to the mouth, and at the corners of the eyes. */
const near = (px, py, ax, ay, bx, by) => { const [vx, vy] = [bx - ax, by - ay]; const t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / (vx * vx + vy * vy))); return Math.hypot(px - ax - vx * t, py - ay - vy * t); };
const LINES = [[0.045, 1.66, 0.06, 1.637], [0.06, 1.637, 0.064, 1.61], [0.114, 1.736, 0.134, 1.746], [0.115, 1.724, 0.134, 1.719], [0.012, 1.822, 0.06, 1.827]];
const age = (x, y) => { let d = 1; for (const l of LINES) d = Math.min(d, near(x, y, ...l)); return step(0.0046, 0.0016, d); };

/** What is inside a mouth, and the dark line between closed lips: it hangs on the upper lip, so that it is crisp from far away. */
export function mouthful(c, P, S, move) {
  const { mouth: M } = P;
  const ks = [-4, -3, -2, -1, 0, 1, 2, 3, 4];
  const lipAt = (k, y, out) => {
    const x = Math.sign(k) * M.w * LIP[Math.abs(k)];
    const p = S.on(x, M.y + y + S.smirk(x));
    p[2] += out * Math.sqrt(1 - LIP[Math.abs(k)] ** 2);
    return p;
  };
  // The pocket behind the lips.
  const wall = (y, deep, edge, side) => ks.flatMap((k) => {
    const p = lipAt(k, 0, edge);
    if (Math.abs(k) < 4) { p[0] *= 1 - deep * 5; p[1] += y; p[2] -= deep; }
    return move(p, side);
  });
  const [low, high] = [M.full[1] * 0.5 - 0.0012, M.full[0] * 0.6];
  c.grid([wall(0.0006, 0, low, 1), wall(-0.014, 0.034, 0, 1), wall(0.012, 0.034, 0, -1), wall(-0.0006, 0, high, -1)], 'mouth', { name: 'pocket', even: true, fine: 0.4, care: 2, bare: true });
  // The line.
  const half = M.line ?? 0.0043;
  const edge = (s) => ks.flatMap((k) => { const t = LIP[Math.abs(k)]; const p = lipAt(k, 0, high); p[1] += s * half * (0.45 + 0.55 * Math.sqrt(1 - t * t)); p[2] += 0.0012; return move(p, -1); });
  c.grid([edge(-1), edge(1)], { skin: [0.13, 0.06, 0.06] }, { name: 'line', even: true, fine: 0.5, care: 30, gloss: 0.2, bare: true });
  if (M.up[1] > 0.005) {
    // A small dimple across the end of a smile.
    const p = lipAt(4, 0, 0);
    const at = (dx, dy) => { const q = S.on(p[0] + dx, p[1] + dy); q[2] += 0.0012; return move(q, -1); };
    c.grid([[...at(0.0006, -0.0052), ...at(0.0042, -0.0042)], [...at(-0.0026, 0.0048), ...at(0.0008, 0.0058)]], { skin: [0.2, 0.1, 0.1] }, { name: 'line', even: true, fine: 0.5, care: 100, until: 0, bare: true });
  }
  const n = 5;
  const row = (y, deep, w) => Array.from({ length: n + 1 }, (_, i) => {
    const x = (i / n * 2 - 1) * M.w * w;
    const p = S.on(x, M.y);
    return [x, y + S.smirk(x) * 0.5, p[2] - deep - 0.004 * (x / M.w) ** 2];
  });
  const paint = (p) => { const [x] = natural(p); const d = Math.abs(((x / 0.0125 + 100.5) % 1) - 0.5); return ['#a3938c', 0.8 * step(0.4, 0.5, d)]; };
  const o = { fine: 1, care: 8, gloss: 0.5, paint, until: 1, even: true, name: 'teeth', bare: true };
  const jaw = (p) => { const q = move([p[0], M.y - 0.03, p[2]], 1); return [p[0], p[1] + q[1] - M.y + 0.03, q[2]]; };
  c.grid([row(M.y - 0.0035, 0.0085, 0.86), row(M.y + 0.012, 0.0095, 0.86)].map((r) => r.flat()), 'tooth', o);
  c.grid([row(M.y - 0.017, 0.0115, 0.8), row(M.y - 0.0042, 0.01, 0.8)].map((r) => r.flatMap(jaw)), 'tooth', o);
  const z = S.on(0, M.y)[2];
  const tongue = [[-0.0135, -0.015], [-0.0095, -0.02], [-0.0085, -0.036], [-0.013, -0.05]].map(([y, d], i) => [-1, 0, 1].flatMap((t) => jaw([t * M.w * [0.35, 0.55, 0.62, 0.55][i], M.y + y - 0.004 * t * t, z + d])));
  c.grid(tongue, 'tongue', { name: 'tongue', fine: 0.5, gloss: 0.5, care: 4, until: 0, even: true, bare: true });
}

/** An ear: a rolled rim round a hollow, standing off at the back. */
export function ear(c, s, { size = 1, y = 1.7, x = 0.152, out = 0.4 } = {}) {
  const n = 9;
  const ring = (k, h) => Array.from({ length: n }, (_, i) => {
    const a = (i / n) * TAU;
    const v = Math.sin(a);
    const u = Math.cos(a) * (v < 0 ? 1 - 0.38 * v * v : 1);
    const z = u * 0.026 * k * size;
    return [s * (x + h * size + Math.max(0, -z + 0.012) * out), y + (v * 0.038 * k - (v < -0.5 ? 0.004 * k : 0)) * size, -0.008 + z];
  });
  const rows = [ring(0.8, -0.018), ring(1, 0.007), ring(0.83, 0.0135), ring(0.52, 0.006)];
  c.grid(rows.map((r) => (s > 0 ? r.reverse() : r).flat()), 'skin', {
    name: 'ear', closed: true, top: 'round', fine: 0.8, care: 2.6,
    paint: (p) => ({ skin: p.v > 0.052 * size ? [0.72, 0.5, 0.48] : [1.02, 0.86, 0.84] }),
  });
}

/** The neck. Its lower end stays on the shoulders, its upper end goes with the head. */
export function neck(c, { r = 0.066 } = {}) {
  c.on('neck', () => c.loft([[1.43, r + 0.012], [1.475, r], [1.54, r], [1.615, r]], 'skin', {
    name: 'neck', seg: 11, base: null, top: null, fine: 0.8, z: -0.004,
    paint: (p) => { const t = step(1.5, 1.565, p.y); return { skin: [1 - 0.24 * t, 1 - 0.34 * t, 1 - 0.36 * t] }; },
  }));
}
