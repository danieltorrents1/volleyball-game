// Camlock, the ground: what lies on it. Paint, puddles, drains, the marks of wheels and the shadow at the foot of things.
import { CAGE, CARS, LAMPS } from '../../../shared/town.js';
import { THREE } from '../kit.js';
import { WIDE } from './town-high-paint.js';
import { SHINES, lampState } from './town-high-street.js';

const TAU = Math.PI * 2;
export const UP = [-Math.PI / 2, 0, 0];
export const KERB = 0.12;

/** A rectangle of ground: `name` is a tile of the atlas, a stuff of estate-flat.js, or 'white' for one plain colour, `tint`. */
export const lay = (f, name, x0, x1, z0, z1, y, o = {}) => f.group([x0, y, z1], UP, () => cover(f, name, x1 - x0, z1 - z0, o));

function cover(f, name, w, h, o) {
  if (name !== 'white') return f.tiled(WIDE.has(name) && f.least > 0.15 ? `${name} wide` : name, w, h, o);
  const cell = o.cell || 6;
  return f.card(w, h, o.tint, { ...o, p: [w / 2, h / 2, 0], nx: Math.ceil(w / cell), ny: Math.ceil(h / cell) });
}

/** Part of a picture lying on the ground: the picture is w x d metres round (x, z), and only what is within `clip` [x0, x1, z0, z1] is laid. */
export function stamp(f, name, x, z, w, d, y, { clip = null, turn = 0, ...o } = {}) {
  let [x0, x1, z0, z1] = [x - w / 2, x + w / 2, z - d / 2, z + d / 2];
  if (clip) [x0, x1, z0, z1] = [Math.max(x0, clip[0]), Math.min(x1, clip[1]), Math.max(z0, clip[2]), Math.min(z1, clip[3])];
  if (x1 - x0 < 0.02 || z1 - z0 < 0.02) return;
  const g = new THREE.BufferGeometry();
  const at = [[x0, z1], [x1, z1], [x1, z0], [x0, z0]];
  const [s, c] = [Math.sin(turn), Math.cos(turn)];
  g.setAttribute('position', new THREE.Float32BufferAttribute(at.flatMap(([a, b]) => [x + (a - x) * c + (b - z) * s, y, z - (a - x) * s + (b - z) * c]), 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(at.flatMap(() => [0, 1, 0]), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(at.flatMap(([a, b]) => [(a - x) / w + 0.5, 0.5 - (b - z) / d]), 2));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  f.glass.paint(name, g, o);
}

/** A line of road paint from a to b, w wide. */
export function stripe(f, name, a, b, w, y, o = {}) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  f.glass.group([a[0], y, a[1]], [0, -Math.atan2(b[1] - a[1], b[0] - a[0]), 0], () => f.glass.group([0, 0, w / 2], UP, () => cover(f.glass, name, l, w, { cell: 6, ...o })));
}

/** The lamps' light on road and pavement, each on its own level. */
export function pools(f, within, levels) {
  LAMPS.forEach(([x, z], i) => {
    const shines = SHINES[lampState(i)];
    if (!shines || !within(x, z)) return;
    for (const [clip, y] of levels) stamp(f, 'pool', x, z, 8, 8, y + 0.008, { clip, glow: 1, tint: shines.pool });
  });
}

/** Darkness at the foot of a box: a strip along each long side that is not up against another wall. */
export function footOf(f, x0, x1, z0, z1, y, sides = 'nesw', deep = 0.6) {
  const strip = (p, yaw, w) => f.glass.group([p[0], y + 0.005, p[1]], [0, yaw, 0], () => f.glass.picture('foot', { p: [0, 0, deep / 2], r: UP, w, h: deep }));
  if (sides.includes('s')) strip([(x0 + x1) / 2, z1], 0, x1 - x0);
  if (sides.includes('n')) strip([(x0 + x1) / 2, z0], Math.PI, x1 - x0);
  if (sides.includes('e')) strip([x1, (z0 + z1) / 2], Math.PI / 2, z1 - z0);
  if (sides.includes('w')) strip([x0, (z0 + z1) / 2], -Math.PI / 2, z1 - z0);
}
/** The same for something small, all round it. */
export const under = (f, x, z, w, d, y = 0, o = {}) => stamp(f, 'shadow', x, z, w + 0.5, d + 0.5, y + 0.005, o);

// ------------------------------------------------------------------------------------------------
// The High Street

export function roadPaint(f) {
  const y = 0.004;
  // Double yellow lines, both sides, all the way: nobody may stop here, and everybody does.
  const gaps = [[14.4, 18.6], [21.6, 34], [-19.4, -13.6]];
  for (const s of [-1, 1]) {
    for (const x of [3.14, 3.32]) {
      let z = -40;
      for (const [a, b] of [...gaps].sort((p, q) => p[0] - q[0])) {
        if (s < 0 && a === 21.6) continue; // the bus stop is on the other side
        stripe(f, 'yellow', [s * x, z], [s * x, a], 0.09, y);
        z = b;
      }
      stripe(f, 'yellow', [s * x, z], [s * x, 41.5], 0.09, y);
    }
  }
  for (let z = -39; z < 41; z += 4.6) if (!(z > 11 && z < 18.6) && !(z > -20.6 && z < -13)) stripe(f, 'line', [0, z], [0, z + 2], 0.12, y);
  // The zebra, with its zigzags.
  for (let i = 0; i < 7; i++) lay(f.glass, 'paint', -3.25 + i, -2.75 + i, 15, 18, y, { cell: 3 });
  for (const [x, z, s, n] of [[0, 14.6, -1, 4], [-2.8, 14.6, -1, 4], [2.8, 14.6, -1, 4], [0, 18.4, 1, 3], [2.8, 18.4, 1, 3]]) {
    const at = (i) => [x + (i % 2 ? 0.17 : -0.17), z + s * i * 1.05];
    for (let i = 0; i < n; i++) stripe(f, 'line', at(i), at(i + 1), 0.1, y);
  }
  // Written where people look anyway, on their way to the kerb.
  for (const s of [-1, 1]) stamp(f, 'look', s * 5.32, 16.6, 1.5, 0.46, KERB + 0.006, { turn: s * (Math.PI / 2) });
  // The yellow box where the market and the wharf meet the street. Wait before it. Nobody does.
  const [a, b] = [-19, -14];
  for (const q of [[[-3.1, a], [3.1, a]], [[-3.1, b], [3.1, b]], [[-3.1, a], [-3.1, b]], [[3.1, a], [3.1, b]]]) stripe(f, 'yellow', ...q, 0.12, y);
  for (let i = -4; i < 6; i++) {
    for (const s of [-1, 1]) {
      // Diagonals, cut to the box.
      let p = [-3.1, a + i * 1.24];
      let q = [3.1, a + i * 1.24 + 6.2];
      if (p[1] < a) p = [p[0] + (a - p[1]), a];
      if (q[1] > b) q = [q[0] - (q[1] - b), b];
      if (q[0] - p[0] < 0.2) continue;
      if (s < 0) stripe(f, 'yellow', [-p[0], p[1]], [-q[0], q[1]], 0.1, y + 0.001);
      else stripe(f, 'yellow', p, q, 0.1, y);
    }
  }
  // The stop, painted for those who do not read signs.
  stamp(f, 'busstop', 2.1, 37.4, 5.4, 1.3, y, { turn: Math.PI / 2 });
  for (const [p, q] of [[[0.6, 34.2], [0.6, 40.6]], [[0.6, 21.8], [0.6, 34.2]], [[0.6, 21.8], [3.2, 21.8]], [[0.6, 34.2], [3.2, 34.2]], [[0.6, 40.6], [3.2, 40.6]]]) stripe(f, 'yellow', p, q, 0.12, y + 0.001);
}

export function streetBits(f) {
  // Red-brown tarmac with teeth across every way out of the safe streets: whoever crosses it has been told.
  for (const [x0, x1, z0, z1] of [[-3.5, 3.5, 0.9, 2.1], [11.2, 12, 15, 18], [-11.8, -11, -20.4, -15.6]]) lay(f, 'tarmac', x0, x1, z0, z1, 0.0035, { wet: 0.7, tint: '#7d3a2c', cell: 1.2 });
  for (let i = 0; i < 7; i++) for (const s of [-1, 1]) lay(f.glass, 'paint', -3.3 + i, -2.9 + i, s < 0 ? 0.35 : 2.2, s < 0 ? 0.8 : 2.65, 0.0045, { cell: 3 });
  for (const [x, z] of [[0.9, 6.4], [-1.1, -8.4], [-0.6, 24.6], [1.2, -27], [-0.9, 38.2]]) stamp(f, 'manhole', x, z, 0.72, 0.72, 0.003);
  for (const [x, z] of [[4.9, 12.6], [-5, 9.6], [-4.8, -16.6], [4.8, -8.8], [5.2, 34.6]]) stamp(f, 'manhole', x, z, 0.62, 0.62, KERB + 0.003);
  for (const s of [-1, 1]) for (const z of [-35, -23.8, -10.4, 3.6, 13.2, 20.4, 35.6]) stamp(f, 'grate', s * 3.3, z, 0.3, 0.7, 0.006, {});
  for (const s of [-1, 1]) lay(f, 'bumps', s < 0 ? -4.66 : 3.86, s < 0 ? -3.86 : 4.66, 15, 18.2, KERB + 0.004, { cell: 1.6 });
  for (const [x, z, t] of [[-0.6, 10.4, 0.12], [1.3, -11.6, -0.2], [-1.6, 34, 0.3], [0.3, -30.4, 0.06]]) stamp(f, 'skid', x, z, 4.6, 1.15, 0.0035, { turn: Math.PI / 2 + t });
  for (const [x, z, t, y] of [[5.5, 15.4, 0, KERB], [-5.5, 14.3, 3.1, KERB], [-5.6, 3.6, 1.5, KERB], [5.6, -14.2, -1.5, KERB], [5.6, 33.1, 2.8, KERB], [-3.1, -39.4, 0, 0], [2.7, -39.4, 0.2, 0], [-2.8, 41, 3.1, 0], [-5.6, -20.6, 1.4, KERB]]) stamp(f, 'leaves', x, z, 1.5, 1.1, y + 0.006, { turn: t });
}

// ------------------------------------------------------------------------------------------------
// Everywhere else

/** The old court: two colours rolled on over asphalt years ago, and the worn lines of three games on top of each other. */
export function court(f, wet) {
  const { x0, x1, z0, z1 } = CAGE;
  const [w, m, n] = [2.4, (z0 + z1) / 2, (x0 + x1) / 2];
  lay(f, 'court', x0 + w, x1 - w, z0, z1, 0.012, { wet, tint: '#3d5f58', cell: 1.3 });
  for (const s of [0, 1]) lay(f, 'court', s ? x1 - w : x0, s ? x1 : x0 + w, z0, z1, 0.012, { wet, tint: '#77443c', cell: 1.3 });
  const y = 0.018;
  const [a, b, c, d] = [x0 + 0.35, x1 - 0.35, z0 + 0.35, z1 - 0.35];
  for (const q of [[[a, c], [b, c]], [[a, d], [b, d]], [[a, c], [a, d]], [[b, c], [b, d]], [[n, c], [n, d]]]) stripe(f, 'line', ...q, 0.1, y);
  for (const s of [-1, 1]) {
    const e = s < 0 ? a : b;
    for (const t of [-1, 1]) stripe(f, 'line', [e, m + t * 2.2], [e - s * 2, m + t * 2.2], 0.1, y);
    stripe(f, 'line', [e - s * 2, m - 2.2], [e - s * 2, m + 2.2], 0.1, y);
  }
  ring(f, n, m, 1.6, y, 28);
}

function ring(f, x, z, r, y, n) {
  for (let i = 0; i < n; i++) {
    const [p, q] = [i, i + 1].map((k) => [x + Math.cos((k / n) * TAU) * r, z + Math.sin((k / n) * TAU) * r]);
    stripe(f, 'line', p, q, 0.1, y);
  }
}

/** Cars, and what they stand on. */
export function wheels(f, within) {
  for (const { x, z, along } of CARS) if (within(x, z)) under(f, x, z, along ? 4.2 : 1.8, along ? 1.8 : 4.2, 0, { tint: '#ffffff' });
}

/** Still water: [x, z, half width, half depth, seed, height]. What it mirrors is the arena's own picture, like every other wet thing. */
export function puddles(f, list) {
  const n = !f.least ? 22 : f.least > 0.15 ? 9 : 14;
  for (const [x, z, rx, rz, seed, y = 0.0045] of list) {
    const pos = [x, y, z];
    const idx = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      const r = 0.82 + 0.16 * Math.sin(a * 2 + seed) + 0.1 * Math.sin(a * 3 + seed * 2.3) + 0.06 * Math.sin(a * 5 + seed * 4.1);
      pos.push(x + Math.cos(a) * rx * r, y, z + Math.sin(a) * rz * r);
      idx.push(0, 1 + ((i + 1) % n), 1 + i);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    f.add(g, '#454840', { mat: 'water', wet: 1 });
  }
}
