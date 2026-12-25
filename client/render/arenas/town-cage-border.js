// Where the safe streets of Camlock end: a worn line on the ground, green towards the cameras and red towards the road, words where a
// path crosses it, and a camera with a small yellow sign wherever somebody comes in. The lines and the words are worked out from the
// map (SAFE, zoneAt and WAYS in shared/town.js), so they follow it when it changes. Lamps, and the cameras on them, belong to
// town-high-street.js; those of the Cage hang on its masts, see town-cage.js.
import { SAFE, WAYS, town as MAP, zoneAt } from '../../../shared/town.js';
import { HALF_PI, MADE_OF } from './town-homes-tools.js';
import { watcher } from './town-market-yard.js';

const STEP = 0.25;
const TILE = 3; // metres of line in one picture

/** How high the ground is where one can stand, or null: a wall, water, a slope. */
function floorAt(x, z) {
  let top = null;
  for (const b of MAP.boxes) {
    const [cx, cy, cz] = b.c;
    const [hx, hy, hz] = b.h;
    if (cy < -4 || cy - hy > 2 || Math.abs(x - cx) > hx || Math.abs(z - cz) > hz) continue;
    if (cy + hy > 0.3 || Math.abs(b.q[3]) < 0.9999) return null;
    if (top === null || cy + hy > top) top = cy + hy;
  }
  return top !== null && top > -0.1 ? top : null;
}

/** The four sides of a zone: from, to, and which way is out. */
const sidesOf = ({ x0, x1, z0, z1 }) => [[[x0, z0], [x1, z0], [0, -1]], [[x0, z1], [x1, z1], [0, 1]], [[x0, z0], [x0, z1], [-1, 0]], [[x1, z0], [x1, z1], [1, 0]]];
const isBorder = (x, z, [ox, oz]) => zoneAt(x + ox * 0.1, 0, z + oz * 0.1) === 'road' && zoneAt(x - ox * 0.1, 0, z - oz * 0.1) === 'safe';

/** Every stretch of border one can walk over: [{ a: [x, z], b: [x, z], y, out: [x, z] }]. */
export function borderLines() {
  const list = [];
  for (const zone of SAFE) {
    for (const [p, q, out] of sidesOf(zone)) {
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const n = Math.round(l / STEP);
      const at = (i) => [p[0] + ((q[0] - p[0]) * i) / n, p[1] + ((q[1] - p[1]) * i) / n];
      let run = null;
      for (let i = 0; i <= n; i++) {
        const m = i < n ? at(i + 0.5) : null; // the middle of this piece
        const there = m && isBorder(m[0], m[1], out) && floorAt(m[0] + out[0] * 0.7, m[1] + out[1] * 0.7) !== null; // no line along the water
        const y = there ? floorAt(m[0], m[1]) : null;
        if (run && (y === null || y !== run.y)) {
          run.b = at(i);
          if (Math.hypot(run.b[0] - run.a[0], run.b[1] - run.a[1]) > 0.9) list.push(run);
          run = null;
        }
        if (!run && y !== null) run = { a: at(i), b: null, y, out };
      }
    }
  }
  return list;
}

/** Where paths cross it: [{ p: [x, z], y, out: [x, z] }], no two within four metres, each moved aside until the words have room. */
export function crossings(lines = borderLines()) {
  const list = [];
  for (const [i, j, l] of WAYS.edges) {
    const [p, q] = [WAYS.nodes[i], WAYS.nodes[j]];
    const n = Math.ceil(l / 0.1);
    let was = null;
    for (let k = 0; k <= n; k++) {
      const [x, z] = [p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n];
      const now = zoneAt(x, 0, z);
      if (was && was !== now && (was === 'road' || now === 'road')) {
        const line = lines.find(({ a, b, out }) => (out[0] ? Math.abs(x - a[0]) < 0.2 && z > a[1] - 0.6 && z < b[1] + 0.6 : Math.abs(z - a[1]) < 0.2 && x > a[0] - 0.6 && x < b[0] + 0.6));
        if (line) place(list, line, line.out[0] ? z : x);
      }
      was = now;
    }
  }
  return list;
}

const WORDS = { w: 2.2, h: 0.66, off: 0.62 };
function place(list, { a, b, y, out }, at) {
  const [lo, hi] = out[0] ? [a[1], b[1]] : [a[0], b[0]];
  const point = (u, d) => (out[0] ? [a[0] + out[0] * d, u] : [u, a[1] + out[1] * d]);
  for (const aside of [0, 0.6, -0.6, 1.2, -1.2, 1.8, -1.8]) {
    const u = Math.max(lo + WORDS.w / 2, Math.min(hi - WORDS.w / 2, at + aside));
    if (hi - lo < WORDS.w) return;
    let free = true;
    for (const e of [-1, 0, 1]) for (const d of [-0.95, -0.3, 0.3, 0.95]) if (floorAt(...point(u + (e * WORDS.w) / 2, d)) !== y) free = false;
    if (!free) continue;
    const p = point(u, 0);
    if (!list.some((o) => Math.hypot(o.p[0] - p[0], o.p[1] - p[1]) < 4)) list.push({ p, y, out });
    return;
  }
}

/** A camera and what it says. yaw: which way it looks; sign: how far below it the sign hangs; out: how far both stand off. */
export function watched(f, p, yaw, { sign = -1.6, out = 0.13 } = {}) {
  f.group(p, [0, yaw, 0], () => {
    watcher(f, [0, 0, out - 0.02]);
    f.box(0.44, 0.54, 0.02, '#8f969f', { mat: 'metal', p: [0, sign, out], bevel: 0 });
    f.picture('camera', { p: [0, sign, out + 0.012], glow: 0.42 });
  });
}

/** Cameras on walls where nobody else has hung one: [place, which way it looks, how far below it the sign is]. */
const WATCHERS = [
  [[6.9, 4.1, 4], Math.PI], // down from the bridge, on the eastern pavement
  [[-12, 3.7, 6.2], -HALF_PI], [[12, 3.7, 4.9], HALF_PI], // the towpaths, behind the cafe and behind the kebab shop
  [[12, 3.7, 14.4], HALF_PI], // from Boarded Row
  [[-12, 3.7, 24], -HALF_PI], // from the yard of the Flats
];

/** Where there is nothing to hang a camera on, it has a pole of its own: a box `cctv` in shared/town.js, from the ground up. */
const POLES = MAP.boxes.filter((b) => b.tag === 'cctv');

/** ground(f) lays down what else is painted on the ground round here, so that it takes no mesh of its own. */
export function buildBorders(town, atlas, detail, ground) {
  const f = town.flat(atlas, MADE_OF);
  const all = borderLines();
  const words = crossings(all);
  // Only where somebody can come: a line that a path crosses, or that begins where such a one ends.
  const used = (l) => words.some(({ p }) => Math.abs(p[0] - l.a[0]) + Math.abs(p[1] - l.a[1]) + Math.abs(p[0] - l.b[0]) + Math.abs(p[1] - l.b[1]) < Math.hypot(l.b[0] - l.a[0], l.b[1] - l.a[1]) + 0.1);
  const meet = (l, o) => [l.a, l.b].some((p) => [o.a, o.b].some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.3));
  const lines = all.filter((l) => used(l) || all.some((o) => used(o) && meet(l, o)));
  const flat = ([ox, oz]) => [-HALF_PI, 0, Math.atan2(-ox, -oz)]; // the upper edge of a picture points out
  for (const { a, b, y, out } of lines) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = Math.max(1, Math.round(l / TILE));
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n;
      f.decal('border', { p: [a[0] + (b[0] - a[0]) * u, y + 0.029, a[1] + (b[1] - a[1]) * u], r: flat(out), w: l / n, h: 0.3, glow: 0.2 });
    }
  }
  for (const { p, y, out } of words) {
    const at = (d) => [p[0] + out[0] * d, y + 0.03, p[1] + out[1] * d];
    f.decal('road', { p: at(WORDS.off), r: flat(out), w: WORDS.w, h: WORDS.h, glow: 0.16 });
    f.decal('safe', { p: at(-WORDS.off), r: flat([-out[0], -out[1]]), w: WORDS.w, h: WORDS.h, glow: 0.16 });
  }
  for (const [p, yaw] of WATCHERS) {
    if (detail) watched(f, p, yaw, { out: 0.02, sign: -1.05 });
    else f.group(p, [0, yaw, 0], () => f.decal('camera', { p: [0, -1.05, 0.03], glow: 0.42 }));
    town.halo([p[0] + Math.sin(yaw) * 0.5, p[1] + 0.1, p[2] + Math.cos(yaw) * 0.5], 0.22, 'crane');
  }
  for (const { c: [x, , z], h: [r, half] } of POLES) {
    f.cyl(r, r, half * 2, '#3a3f45', { mat: 'metal', p: [x, half, z], seg: 8 });
    watched(f, [x, half * 2 - 0.3, z], 0, { out: r, sign: -1.3 });
    town.halo([x, half * 2 - 0.2, z + 0.6], 0.22, 'crane');
  }
  ground(f);
  const piece = town.piece(f, { fill: 0.14 });
  piece.traverse((o) => { o.name = 'cage-border'; });
}
