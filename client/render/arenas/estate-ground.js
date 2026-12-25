// The parts of The Ends that are always there: the old football court, the tarmac round it, the furniture
// people climb on and the puddles. Built round the boxes in shared/maps.js: what you see is what you stand on.
import { Batch, THREE, seeded } from '../kit.js';
import { LAMPS, YARD } from './estate-light.js';
import { TONE, wheelieBin } from './estate-props.js';

const HALF_PI = Math.PI / 2;
const TAU = Math.PI * 2;
const FLAT_UP = [-HALF_PI, 0, 0];
const FELT = { green: '#46534f', red: '#6b4440' }; // colour rolled on over asphalt years ago
const WET = { court: 0.8, road: 0.95 };
const D = { x: 2.6, z: 2.5 }; // the red goal areas at both ends

const boxesOf = (map, tag) => map.boxes.filter((b) => b.tag === tag);
const furniture = (map) => map.boxes.filter((b) => b.tag !== 'floor' && !b.tag.startsWith('wall'));

export function layGround(f, map) {
  court(f, map);
  for (const [x, z] of LAMPS) f.decal('pool', { p: [x * 0.86, 0.003, z * 0.62], r: FLAT_UP, w: 7, h: 4.6, glow: 1 });
  markings(f.glass);
  apron(f);
  litter(f);
  for (const b of boxesOf(map, 'table')) table(f, b);
  for (const b of boxesOf(map, 'bench')) bench(f, b);
  for (const b of boxesOf(map, 'cube')) cube(f, b);
  for (const b of boxesOf(map, 'bins')) bins(f, b);
}

function court(f, map) {
  const { x, z } = YARD;
  const near = furniture(map);
  const edges = (axis) => near.flatMap((b) => [-1, 1].flatMap((s) => [0, 0.24].map((k) => b.c[axis] + s * (b.h[axis] + k))));
  const holes = [-1, 1].map((s) => [s < 0 ? 0 : x * 2 - D.x, s < 0 ? D.x : x * 2, z - D.z, z + D.z]);
  f.group([-x, 0, z], FLAT_UP, () => {
    f.tiled('court', x * 2, z * 2, { wet: WET.court, tint: FELT.green, holes, cell: 0.6, cutX: edges(0).map((v) => v + x), cutY: edges(2).map((v) => z - v) });
  });
  for (const s of [-1, 1]) f.group([s < 0 ? -x : x - D.x, 0, D.z], FLAT_UP, () => f.tiled('court', D.x, D.z * 2, { wet: WET.court, tint: FELT.red, cell: 0.6 }));
}

/** What wind and people have left along the fence: leaves, a flat can, chicken boxes, a drain. */
function litter(f) {
  const rnd = seeded(77);
  const { x, z } = YARD;
  for (let i = 0; i < 170; i++) {
    const along = rnd() < 0.6;
    const edge = 0.08 + 1.1 * rnd() ** 3;
    const s = rnd() < 0.5 ? -1 : 1;
    const p = along ? [(rnd() * 2 - 1) * (x - 0.1), 0, s * (z - edge)] : [s * (x - edge), 0, (rnd() * 2 - 1) * (z - 0.1)];
    p[1] = 0.006 + rnd() * 0.012;
    const w = 0.05 + rnd() * 0.06;
    f.card(w, w * 0.8, ['#6b4f22', '#55401f', '#7a5f2a', '#3f3420'][i % 4], { p, r: [-HALF_PI + (rnd() - 0.5) * 0.5, (rnd() - 0.5) * 0.4, rnd() * TAU], mat: 'plaster' });
  }
  for (const [px, pz, turn, c] of [[-8.6, 1.9, 0.4, '#8f2a26'], [6.1, -6.15, 1.2, '#c9c2ae'], [2.2, 6.2, 2.2, '#8f2a26'], [-3.9, -6.2, 0.1, '#b9a36a']]) f.box(0.2, 0.05, 0.15, c, { p: [px, 0.03, pz], r: [0, turn, 0.08], bevel: 0.004, mat: 'plaster' });
  for (const [px, pz, turn] of [[-8.7, -3.2, 1], [8.6, 2.2, 2.4], [0.9, -6.2, 0.4]]) f.cyl(0.033, 0.033, 0.115, '#8f9296', { p: [px, 0.034, pz], r: [HALF_PI, 0, turn], seg: 9, mat: 'metal' });
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) f.box(0.36, 0.006, 0.022, '#17181a', { p: [s * 7.6, 0.004, s * 6.2 + (i - 3) * 0.045], bevel: 0, mat: 'metal' });
}

/** The worn white lines of a five-a-side pitch. */
function markings(g) {
  const y = 0.006;
  const along = (x0, z0, x1, z1) => {
    const l = Math.hypot(x1 - x0, z1 - z0);
    g.group([x0, y, z0], [0, -Math.atan2(z1 - z0, x1 - x0), 0], () => g.group([0, 0, 0.05], FLAT_UP, () => g.tiled('line', l, 0.1, { cell: 3 })));
  };
  const [x, z] = [YARD.x - 0.35, YARD.z - 0.35];
  for (const s of [-1, 1]) {
    along(-x, s * z, x, s * z);
    along(s * x, -z, s * x, z);
    along(s * (YARD.x - D.x), -D.z, s * (YARD.x - D.x), D.z);
    for (const t of [-1, 1]) along(Math.min(s * x, s * (YARD.x - D.x)), t * D.z, Math.max(s * x, s * (YARD.x - D.x)), t * D.z);
  }
  along(0, -z, 0, -1.7);
  along(0, 1.7, 0, z);
  ring(g, 1.7, y, 40);
}

function ring(g, r, y, n) {
  const pos = [];
  const uv = [];
  const idx = [];
  for (let i = 0; i < n; i++) {
    const k = pos.length / 3;
    const u = (i % 4) / 4;
    for (const [a, w, q, v] of [[i, r - 0.05, u, 0], [i + 1, r - 0.05, u + 0.25, 0], [i + 1, r + 0.05, u + 0.25, 1], [i, r + 0.05, u, 1]]) {
      pos.push(Math.cos((a / n) * TAU) * w, y, Math.sin((a / n) * TAU) * w);
      uv.push(q, v);
    }
    idx.push(k, k + 2, k + 1, k, k + 3, k + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  g.paint('line', geo);
}

/** Tarmac and pavement round the cage, out to where the buildings stand. */
function apron(f) {
  const { x, z } = YARD;
  const [w, d] = [34, 40];
  const put = (x0, x1, z0, z1, name, tint, cell, y = -0.012) =>
    f.group([x0, y, z1], FLAT_UP, () => f.tiled(name, x1 - x0, z1 - z0, { tint, cell, wet: WET.road }));
  put(-w, w, -d, -z, 'tarmac', null, 2);
  put(-w, w, z, d, 'tarmac', null, 2);
  put(-w, -x, -z, z, 'tarmac', null, 2);
  put(x, w, -z, z, 'tarmac', null, 2);
  // The kerb the cage stands on.
  for (const s of [-1, 1]) {
    f.box(x * 2 + 0.6, 0.08, 0.3, TONE.concrete, { p: [0, 0, s * (z + 0.17)], bevel: 0.01 });
    f.box(0.3, 0.08, z * 2, TONE.concrete, { p: [s * (x + 0.17), 0, 0], bevel: 0.01 });
  }
  // Tired grass and a path in front of the long block.
  for (const [x0, x1] of [[-16, -3.2], [-1, 8]]) f.box(x1 - x0, 0.14, 1.7, '#35402a', { p: [(x0 + x1) / 2, 0.02, -9.7], bevel: 0.04, to: '#46543a', mat: 'foliage' });
}

// ------------------------------------------------------------------------------------------------
// Things to climb on

/** The concrete table-tennis table: the power pad sits on it. */
function table(f, b) {
  const [w, h, d] = b.h.map((v) => v * 2);
  f.group([b.c[0], 0, b.c[2]], null, () => {
    f.box(w, 0.12, d, TONE.concrete, { p: [0, h - 0.06, 0], bevel: 0.025 });
    f.picture('table', { p: [0, h + 0.003, 0], r: FLAT_UP, w: w - 0.06, h: d - 0.06, nx: 6, ny: 3 });
    f.box(w - 0.24, h - 0.12, d - 0.3, '#5f5e5c', { p: [0, (h - 0.12) / 2, 0], bevel: 0.03 });
    for (const s of [-1, 1]) f.box(0.3, h - 0.12, d - 0.12, TONE.concrete, { p: [s * (w / 2 - 0.42), (h - 0.12) / 2, 0], bevel: 0.03 });
    f.decal('safe', { p: [0, 0.34, d / 2 - 0.145], w: 1.2, h: 0.5 });
    f.decal('tag-gassed', { glow: 0.6, p: [0.1, 0.34, -d / 2 + 0.145], r: [0, Math.PI, 0], w: 0.9, h: 0.3 });
  });
}

function bench(f, b) {
  const [w, h, d] = b.h.map((v) => v * 2);
  f.group([b.c[0], 0, b.c[2]], null, () => {
    for (const s of [-1, 1]) f.box(0.2, h - 0.07, d - 0.04, TONE.concrete, { p: [s * (w / 2 - 0.24), (h - 0.07) / 2, 0], bevel: 0.02 });
    f.box(w - 0.7, h - 0.12, 0.1, '#3c3c3d', { p: [0, (h - 0.12) / 2, 0.05], bevel: 0.01 });
    for (let i = 0; i < 3; i++) f.box(w, 0.07, d / 3 - 0.02, ['#7d5a3e', '#6f4f37', '#866347'][i], { mat: 'wood', p: [0, h - 0.035, (i - 1) * (d / 3)], bevel: 0.015 });
  });
}

/** A concrete block that keeps cars off the grass. */
function cube(f, b) {
  const [w, h, d] = b.h.map((v) => v * 2);
  f.group([b.c[0], 0, b.c[2]], null, () => {
    f.box(w, h, d, '#84827c', { p: [0, h / 2, 0], to: '#97958e', mat: 'concrete', bevel: 0.05 });
    const side = b.c[0] < 0 ? 1 : -1;
    f.decal('e21', { glow: 0.6, p: [0, h * 0.52, -d / 2 - 0.004], r: [0, Math.PI, 0] });
    f.decal('tag-allow', { glow: 0.6, p: [side * (w / 2 + 0.004), h * 0.5, 0], r: [0, side * HALF_PI, 0], w: 0.84, h: 0.28 });
    f.decal('tag-bare', { glow: 0.6, p: [0, h * 0.5, d / 2 + 0.004], w: 0.9, h: 0.3 });
    for (const s of [-1, 1]) f.box(0.12, 0.012, d - 0.12, '#a88c3a', { p: [s * (w / 2 - 0.16), h, 0], bevel: 0 });
  });
}

function bins(f, b) {
  const w = b.h[0];
  const facing = b.c[2] < 0 ? 0 : Math.PI;
  ['#38523f', '#33455c'].forEach((color, i) => {
    f.group([b.c[0] + (i ? 0.5 : -0.5) * w, 0, b.c[2]], [0, facing, 0], () => f.group(null, null, () => wheelieBin(f, color, true), [w / 0.62, (b.h[1] * 2) / 1.0025, 1]));
  });
}

/** Darkening of the floor close to furniture and to the foot of the cage. */
export function footShadow(map) {
  const near = furniture(map);
  return (x, z) => {
    let k = 1;
    for (const b of near) {
      const d = Math.hypot(Math.max(0, Math.abs(x - b.c[0]) - b.h[0]), Math.max(0, Math.abs(z - b.c[2]) - b.h[2]));
      k *= 1 - 0.5 / (1 + (d * d) / 0.03);
    }
    const wall = Math.min(Math.abs(YARD.x - Math.abs(x)), Math.abs(YARD.z - Math.abs(z)));
    return k * (1 - 0.25 / (1 + (wall * wall) / 0.08));
  };
}

// ------------------------------------------------------------------------------------------------
// Puddles

const PUDDLES = [
  [-3.1, 2.5, 1.25, 0.8, 1], [4.4, -1.9, 1.1, 0.75, 2], [1.7, 4.5, 0.75, 0.5, 3], [-6.9, -2.6, 0.9, 0.65, 4], [7.5, 4.9, 0.8, 0.55, 5], [-1.6, -2.6, 0.7, 0.42, 6],
  [-10.8, 3, 1.1, 1.7, 7], [11, -2, 1, 1.8, 8], [3, -8, 1.9, 0.7, 9], [-5, 8.6, 1.8, 0.75, 10], [5, 9, 1.5, 0.6, 11],
];

/** Still water. What it mirrors is the arena's own picture (Stage: `mirror`), like every other wet thing. */
export function makePuddles(kit) {
  const b = new Batch();
  const n = 26;
  for (const [x, z, rx, rz, seed] of PUDDLES) {
    const y = Math.abs(x) < YARD.x && Math.abs(z) < YARD.z ? 0.004 : -0.006;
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
    b.add(g, '#454840', { mat: 'water', wet: 1 });
  }
  const mesh = kit.mesh(b, { cast: false, fixed: true });
  mesh.name = 'puddles';
  return mesh;
}
