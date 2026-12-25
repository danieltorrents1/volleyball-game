// Camlock, the ground: road, pavements, yards, towpaths, puddles. Three pieces, the High Street and what lies west and east of
// it, and over all of them one see-through skin with paint, drains and lamplight. The canal and all below the street is in
// town-water.js.
import { CANAL, CARS } from '../../../shared/town.js';
import { KERB, court, footOf, lay, pools, puddles, roadPaint, streetBits, stripe, under, wheels } from './town-high-ground.js';
import { levelOf, sharedPaint, twice } from './town-high-levels.js';
import { pictures } from './town-high-paint.js';
import { car } from './town-high-motors.js';
import { lamps as posts } from './town-high-street.js';

const WET = 0.95;
const ROAD = 3.5;
const EDGE = 0.32; // width of a kerbstone
const FAR = 84; // how far the ground goes on beyond the last houses

const FAR_OFF = 0.15; // a flat that leaves out more than this is the far version: no joints between the stones there
export const draws = (b) => b.tag === 'floor' || b.tag === 'pavement' || b.tag === 'bridge';

export const lamps = () => [];

export function build(town) {
  const atlas = pictures(town.quality);
  const { detail } = levelOf(town);
  const fine = [2, 1.3, 1][detail];
  const boxes = town.map.boxes.filter((b) => !b.tag.startsWith('wall'));
  const { paint, done } = sharedPaint(town, atlas);
  const f = town.flat(atlas);
  f.glass = paint;
  street(f, fine, boxes);
  f.glass = null;
  town.piece(f, { fill: 0.1 }).name = 'ground street';
  // The yards on both sides are only seen through gaps from the street: from there a coarse version of them will do.
  for (const [make, right] of [[west, false], [east, true]]) {
    twice(town, atlas, `ground ${make.name}`, (g, d, near) => {
      make(g, near ? fine : 3, boxes);
      // The lamps and cars out here share the mesh of the ground they stand on.
      const mine = (x) => (right ? x > 7 : x < -7);
      posts(g, mine, d);
      CARS.forEach((c, i) => { if (mine(c.x)) car(g, i, d); });
    }, { paint, fill: 0.1, east: right, at: right ? 7 : -7, metres: 999 });
  }
  done();
}

/** Kerbstones, each about `stone` long, from a to b along x or z, with the pavement on the side `s`; each stone a shade of its own. */
function kerb(f, axis, at, a, b, s, stone, y = KERB) {
  const n = f.least > FAR_OFF ? 1 : Math.max(1, Math.round((b - a) / stone));
  for (let i = 0; i < n; i++) {
    const [p, q] = [a + ((b - a) * i) / n, a + ((b - a) * (i + 1)) / n];
    const tone = ['#8f8d88', '#868580', '#989690', '#7f7e7a'][(i * 7 + (i >> 2)) % 4];
    const [x, z, yaw] = axis === 'z' ? [at, (p + q) / 2, s > 0 ? -Math.PI / 2 : Math.PI / 2] : [(p + q) / 2, at, s > 0 ? Math.PI : 0];
    f.group([x, 0, z], [0, yaw, 0], () => {
      f.card(q - p - 0.012, y, tone, { p: [0, y / 2, 0], mat: 'concrete', wet: 0.5 });
      f.card(q - p - 0.012, EDGE, tone, { p: [0, y, -EDGE / 2], r: [-Math.PI / 2, 0, 0], mat: 'concrete', wet: 0.6 });
    });
  }
  if (n === 1) return;
  // What shows between the stones.
  const [x, z, yaw] = axis === 'z' ? [at, (a + b) / 2, s > 0 ? -Math.PI / 2 : Math.PI / 2] : [(a + b) / 2, at, s > 0 ? Math.PI : 0];
  f.group([x, 0, z], [0, yaw, 0], () => {
    f.card(b - a, y - 0.006, '#2f2e2c', { p: [0, (y - 0.006) / 2, -0.008] });
    f.card(b - a, EDGE, '#2f2e2c', { p: [0, y - 0.008, -EDGE / 2], r: [-Math.PI / 2, 0, 0] });
  });
}

/** Foot shadows of the boxes of one kind of thing within an area. */
function feet(f, boxes, within, tags, sides) {
  for (const b of boxes) {
    if (!tags.includes(b.tag) || b.c[1] < -5 || !within(b.c[0], b.c[2])) continue;
    const [x, z, hx, hz] = [b.c[0], b.c[2], b.h[0], b.h[2]];
    const y = b.c[1] - b.h[1] > 0.05 ? KERB : 0;
    if (Math.max(hx, hz) > 2.3) footOf(f, x - hx, x + hx, z - hz, z + hz, y, sides);
    else under(f, x, z, hx * 2, hz * 2, y);
  }
}

function street(f, fine, boxes) {
  // North of the bridge the peace ends, and there everything is a shade darker and colder. The red teeth on the road hide the seam.
  lay(f, 'tarmac', -ROAD, ROAD, -42, CANAL.z1, 0, { wet: WET, tint: '#43464f', cell: 1.2 * fine });
  lay(f, 'tarmac', -ROAD, ROAD, CANAL.z1, 42, 0, { wet: WET, tint: '#5e5c5b', cell: 1.2 * fine });
  for (const s of [-1, 1]) lay(f, 'tarmac', -ROAD, ROAD, s < 0 ? -FAR : 42, s < 0 ? -42 : FAR, 0, { wet: WET, tint: s < 0 ? '#43464f' : '#5e5c5b', cell: 7 });
  // Where it has been dug up and closed again, by people in a hurry.
  for (const [x0, x1, z0, z1, k] of [[-3.1, -1.2, 5.2, 13.6, 0], [0.4, 2.2, -13.4, -8.2, 1], [-0.9, 0.5, 26, 33.5, 1], [1.3, 3, 8.4, 11.4, 1], [-3.2, -2, -34, -23, 0], [-1.6, 0.2, -24, -21.6, 1]]) {
    lay(f, 'tarmac', x0, x1, z0, z1, 0.0025, { wet: 0.7, tint: k ? '#3f4147' : '#676970', cell: 2.4 });
    for (const q of [[[x0, z0], [x1, z0]], [[x0, z1], [x1, z1]], [[x0, z0], [x0, z1]], [[x1, z0], [x1, z1]]]) stripe(f, 'white', ...q, 0.045, 0.0032, { tint: '#141416' });
  }
  for (const s of [-1, 1]) {
    const [a, b] = s < 0 ? [-6, -ROAD - EDGE] : [ROAD + EDGE, 6];
    lay(f, 'slab', a, b, -42, CANAL.z1, KERB, { wet: 0.5, cell: 0.9 * fine, tint: '#a4a5b2' });
    lay(f, 'slab', a, b, CANAL.z1, 42, KERB, { wet: 0.5, cell: 0.9 * fine });
    kerb(f, 'z', s * ROAD, -42, 42, s, 1.15 * fine);
    for (const t of [-1, 1]) lay(f, 'slab', a, b, t < 0 ? -FAR : 42, t < 0 ? -42 : FAR, KERB, { wet: 0.5, cell: 9, tint: t < 0 ? '#8d8e99' : '#b8b8b8' });
    // The step down to the lanes that lead off the street.
    for (const [z0, z1] of s < 0 ? [[-21, -15], [-10, 4], [14, 17]] : [[-17, -14], [-10, 4], [15, 18], [33.5, 41.4]]) f.group([s * 6, 0, (z0 + z1) / 2], [0, (s * Math.PI) / 2, 0], () => f.card(z1 - z0, KERB, '#77756f', { p: [0, KERB / 2, 0], mat: 'concrete' }));
  }
  lay(f, 'slab', 6, 6.6, 33, 33.5, KERB, { wet: 0.5, cell: 2 });
  lay(f, 'slab', 6, 6.6, 41.4, 42, KERB, { wet: 0.5, cell: 2 });
  // The lanes.
  lay(f, 'cobble', -12, -6, -21, -15, 0, { wet: 0.7, cell: 1.2 * fine });
  lay(f, 'cobble', -12, -6, -10, CANAL.z0, 0, { wet: 0.7, cell: 1.2 * fine });
  lay(f, 'cobble', -12, -6, CANAL.z1, 4, 0, { wet: 0.7, cell: 1.2 * fine });
  lay(f, 'tarmac', -12, -6, 14, 17, 0, { wet: WET, cell: 1.5 * fine });
  lay(f, 'concrete', 6, 12, -17, -14, 0, { wet: 0.6, cell: 1.5 * fine });
  lay(f, 'cobble', 6, 12, -10, CANAL.z0, 0, { wet: 0.7, cell: 1.2 * fine });
  lay(f, 'cobble', 6, 12, CANAL.z1, 4, 0, { wet: 0.7, cell: 1.2 * fine });
  lay(f, 'tarmac', 6, 12, 15, 18, 0, { wet: WET, cell: 1.5 * fine });
  // Where the bridge begins and ends: a steel seam that every wheel says something to.
  for (const z of [CANAL.z0, CANAL.z1]) f.box(ROAD * 2, 0.006, 0.12, '#6f7378', { p: [0, 0.003, z], bevel: 0, mat: 'metal', wet: 0.6 });

  roadPaint(f);
  streetBits(f);
  pools(f, (x) => Math.abs(x) < 4.5, [[[-ROAD, ROAD, -60, 60], 0], [[-6, -ROAD, -60, 60], KERB], [[ROAD, 6, -60, 60], KERB]]);
  wheels(f, (x) => Math.abs(x) < 4);
  const near = (x) => Math.abs(x) < 7;
  // Along the shops, but not where the lanes open.
  for (const s of [-1, 1]) for (const [z0, z1] of s < 0 ? [[-42, -21], [-15, -10], [4, 14], [17, 42]] : [[-42, -17], [-14, -10], [4, 15], [18, 33.5]]) footOf(f, s < 0 ? -12 : 6, s < 0 ? -6 : 12, z0, z1, KERB, s < 0 ? 'e' : 'w', 0.7);
  for (const s of [-1, 1]) footOf(f, s < 0 ? -6.3 : 6, s < 0 ? -6 : 6.3, CANAL.z0, CANAL.z1, KERB, s < 0 ? 'e' : 'w', 0.4);
  feet(f, boxes, near, ['kiosk', 'works', 'shelter']);
  for (const b of boxes) if (b.tag === 'lamp' && near(b.c[0])) under(f, b.c[0], b.c[2], 0.3, 0.3, KERB);
  under(f, 2.1, 27.75, 2.6, 10.6);
  puddles(f, [
    [-2.2, 14.1, 1.05, 0.55, 1], [1.5, 9.7, 1.3, 0.62, 2], [-2.9, 4.4, 0.5, 1.5, 3], [2.9, 1.8, 0.42, 1.6, 4], [0.2, 19.6, 0.9, 1.3, 5], [-2.95, 33, 0.42, 1.9, 6], [2.95, -8.8, 0.42, 1.9, 7], [-1.2, -4.2, 1.1, 0.7, 8],
    [-2.9, -17.6, 0.5, 1.4, 9], [0.8, -24.6, 0.8, 1.2, 10], [-0.4, 38.6, 1.4, 0.8, 11], [2.8, -33, 0.5, 1.8, 12], [-0.6, -36.6, 1.3, 0.8, 13], [0.9, 13.2, 0.5, 0.35, 14], [-9.6, -18, 1.2, 0.7, 15], [9, 16.8, 1.3, 0.6, 16],
    [5.3, 13.4, 0.5, 0.8, 17, KERB + 0.004], [-4.6, 21.8, 0.4, 0.9, 18, KERB + 0.004], [-5.3, -11.6, 0.4, 0.8, 19, KERB + 0.004],
  ]);
}

/** Coping stones along the water, light and worn. */
function edge(f, x0, x1, z0, z1) {
  const n = f.least > FAR_OFF ? 1 : Math.round((x1 - x0) / 1.9);
  for (let i = 0; i < n; i++) {
    const [a, b] = [x0 + ((x1 - x0) * i) / n, x0 + ((x1 - x0) * (i + 1)) / n];
    lay(f, 'concrete', a + 0.012, b - 0.012, z0, z1, 0.004, { tint: ['#8a877e', '#7d7a72', '#94918a'][(i * 5) % 3], wet: 0.6, cell: 4 });
  }
  if (n === 1) return;
  lay(f, 'white', x0, x1, z0, z1, -0.002, { tint: '#26251f', cell: 40 });
}

function towpaths(f, x0, x1, fine) {
  lay(f, 'cobble', x0, x1, -10, CANAL.z0 - 0.42, 0, { wet: 0.7, cell: 1.6 * fine });
  edge(f, x0, x1, CANAL.z0 - 0.42, CANAL.z0);
  lay(f, 'cobble', x0, x1, CANAL.z1 + 0.42, 4, 0, { wet: 0.7, cell: 1.6 * fine });
  edge(f, x0, x1, CANAL.z1, CANAL.z1 + 0.42);
}

/** Lawns that have given up: grass on a low kerb, with mud where everybody cuts across. */
function lawn(f, x0, x1, z0, z1, path) {
  const y = 0.03;
  lay(f, 'white', x0 - 0.1, x1 + 0.1, z0 - 0.1, z1 + 0.1, y - 0.014, { tint: '#8d8b86', mat: 'concrete', cell: 20 });
  lay(f, 'white', x0, x1, z0, z1, y, { tint: '#4c5a34', mat: 'foliage', cell: 1.2, wet: 0.2 });
  if (path) stripe({ glass: f }, 'white', ...path, 0.75, y + 0.006, { tint: '#5a4a34', mat: 'asphalt', wet: 0.7, cell: 1 });
}

function west(f, fine, boxes) {
  const within = (x) => x < -12;
  lay(f, 'cobble', -52, -12, -29, -10, 0, { wet: 0.7, cell: 1.6 * fine });
  lay(f, 'concrete', -50.5, -9.5, -36, -29, 0, { wet: 0.25, tint: '#7d7a74', cell: 1.5 * fine });
  towpaths(f, -52, -12, fine);
  // A gutter of flat stones down the middle of the yard, as in every stable.
  if (f.least > FAR_OFF) lay(f, 'concrete', -50, -12.8, -18.2, -17.8, 0.004, { tint: '#777570', wet: 0.8, cell: 9 });
  else for (let i = 0; i < 24; i++) lay(f, 'concrete', -50 + i * 1.55, -50 + i * 1.55 + 1.5, -18.2, -17.8, 0.004, { tint: i % 3 ? '#7c7a73' : '#6c6a64', wet: 0.8, cell: 4 });
  // The Flats.
  lay(f, 'tarmac', -52, -12, 4, 42, 0, { wet: WET, tint: '#5c5d60', cell: 2 * fine });
  court(f, 0.8);
  lawn(f, -38, -28, 25, 33, [[-28, 25.6], [-37.6, 32.8]]);
  lawn(f, -19.4, -14.9, 10, 20.4, [[-19.2, 19.6], [-15, 10.6]]);
  lawn(f, -43.4, -40.2, 9.6, 13.2, null);
  lay(f, 'slab', -13.3, -12, 17, 33, 0.02, { wet: 0.5, cell: 2 });
  for (const [x0, x1, z0, z1] of [[-24.6, -18, 5.4, 7], [-42, -40.4, 15, 21], [-24.4, -16, 21.6, 23.2]]) lay(f, 'tarmac', x0, x1, z0, z1, 0.0025, { wet: 0.7, tint: '#45474c', cell: 2.4 });
  for (let i = 0; i < 4; i++) stripe(f, 'line', [-22.6 + i * 1.86, 23.4], [-22.6 + i * 1.86, 25], 0.09, 0.004); // where one may park in front of the lock-ups, and nobody can
  outside(f, -1);
  pools(f, within, [[[-52, -12, -36, CANAL.z0], 0], [[-52, -12, CANAL.z1, 42], 0]]);
  feet(f, boxes, within, ['house', 'pier', 'lockups', 'bins', 'planter', 'seat', 'stall', 'fox', 'gatepost', 'steps', 'mast', 'lamp', 'fence']);
  for (const b of boxes) if (b.tag === 'shutter' && within(b.c[0])) footOf(f, b.c[0] - b.h[0], b.c[0] + b.h[0], b.c[2], b.c[2] + 0.1, 0, 's', 0.7);
  puddles(f, [
    [-16.4, -13.2, 1.5, 0.7, 1], [-28.6, -18.6, 1.7, 0.8, 2], [-35.2, -25.4, 1.4, 0.9, 3], [-46.6, -18.2, 1.3, 0.8, 4], [-22, -26.6, 1.6, 0.6, 5], [-41, -12.2, 1.2, 0.6, 6], [-14.2, -24.4, 0.9, 1.2, 7],
    [-14, 6.8, 1.2, 0.8, 8], [-32, 7.4, 1.8, 0.7, 9], [-41.9, 21, 0.7, 1.7, 10], [-25.6, 28.6, 0.5, 1.6, 11], [-34, 22.8, 1.6, 0.6, 12], [-15.4, 23.4, 1.3, 0.6, 13], [-33.4, 13, 1.1, 0.7, 14, 0.017], [-28, 17.6, 0.9, 0.6, 15, 0.017], [-20, 3, 1.5, 0.5, 16], [-44, -8.6, 1.5, 0.5, 17],
  ]);
}

function east(f, fine, boxes) {
  const within = (x) => x > 12;
  // The Wharf: concrete in bays, and rails that lead to where the crane used to be busy.
  lay(f, 'concrete', 12, 52, -29, -10, 0, { wet: 0.6, tint: '#83817b', cell: 1.7 * fine });
  lay(f, 'concrete', 9.5, 50.5, -36, -29, 0, { wet: 0.25, tint: '#7d7a74', cell: 1.5 * fine });
  for (let x = 17; x < 52; x += 5) stripe(f, 'white', [x, -28.9], [x, -10], 0.05, 0.003, { tint: '#2a2927' });
  for (const z of [-24.2, -19.4, -14.6]) stripe(f, 'white', [12, z], [52, z], 0.05, 0.003, { tint: '#2a2927' });
  for (const x of [34.7, 36.1]) {
    lay(f, 'white', x - 0.12, x + 0.12, -29, -10.2, 0.003, { tint: '#23211f', cell: 9 });
    lay(f, 'white', x - 0.035, x + 0.035, -29, -10.2, 0.007, { tint: '#8d8f94', mat: 'metal', cell: 3, wet: 0.5 });
  }
  for (let i = 0; i < 6; i++) stripe(f, 'yellow', [39.2, -13.6 + i * 0.6], [42, -13.6 + i * 0.6], 0.14, 0.004); // keep clear of the crane
  towpaths(f, 12, 52, fine);
  // Boarded Row: the yard in front, the road between the two terraces, their pavements.
  lay(f, 'tarmac', 12, 52, 4, 42, 0, { wet: WET, tint: '#57585c', cell: 1.9 * fine });
  for (const [z0, z1, s] of [[17, 19, -1], [25, 27, 1]]) {
    lay(f, 'slab', 18, 48, s < 0 ? z0 : z0 + EDGE, s < 0 ? z1 - EDGE : z1, KERB, { wet: 0.5, cell: 1.1 * fine });
    kerb(f, 'x', s < 0 ? z1 : z0, 18, 48, s < 0 ? 1 : -1, 1.15 * fine);
    for (const x of [18, 48]) f.group([x, 0, (z0 + z1) / 2], [0, x < 20 ? -Math.PI / 2 : Math.PI / 2, 0], () => f.card(2, KERB, '#77756f', { p: [0, KERB / 2, 0], mat: 'concrete' }));
    pools(f, (x, z) => within(x) && z > z0 - 6 && z < z1 + 6, [[[18, 48, z0, z1], KERB]]);
  }
  for (const [x0, x1, z0, z1, k] of [[20, 27, 20.6, 22], [30.5, 32.4, 19.4, 24.6, 1], [38, 46, 22.2, 23.8, 1], [13, 16, 11, 16]]) lay(f, 'tarmac', x0, x1, z0, z1, 0.0025, { wet: 0.7, tint: k ? '#3f4147' : '#696b71', cell: 2.4 });
  for (let i = 0; i < 6; i++) stripe(f, 'line', [22 + i * 5, 22], [24 + i * 5, 22], 0.1, 0.004);
  outside(f, 1);
  pools(f, within, [[[12, 52, -36, CANAL.z0], 0], [[12, 52, CANAL.z1, 17], 0], [[12, 18, 17, 27], 0], [[48, 52, 17, 27], 0], [[18, 48, 19, 25], 0], [[12, 52, 27, 42], 0]]);
  wheels(f, within);
  feet(f, boxes, within, ['pier', 'container', 'van', 'crate', 'crane', 'bins', 'skip', 'planter', 'lamp']);
  footOf(f, 18, 48, 6, 17, KERB, 's', 0.7);
  footOf(f, 18, 48, 27, 42, KERB, 'n', 0.7);
  footOf(f, 18, 48, 6, 42, 0, 'ew', 0.7);
  footOf(f, 6, 12, 4, 33, 0, 'e', 0.7);
  for (const b of boxes) if (b.tag === 'shutter' && within(b.c[0])) footOf(f, b.c[0] - b.h[0], b.c[0] + b.h[0], b.c[2], b.c[2] + 0.1, 0, 's', 0.7);
  puddles(f, [
    [15.2, -12.4, 1.4, 0.7, 1], [22.6, -23.4, 1.6, 1, 2], [38.6, -20.2, 1.3, 1.6, 3], [29.6, -11.8, 1.6, 0.7, 4], [47, -22.6, 1.4, 1, 5], [34.4, -17, 1.1, 0.8, 6], [20.6, 21.6, 1.5, 0.7, 7], [28.6, 24.3, 1.8, 0.42, 8], [37, 21.2, 1.4, 0.8, 9], [45, 24.4, 1.5, 0.4, 10],
    [16.4, 12.4, 1, 1.4, 11], [15.4, 19.4, 1.3, 0.8, 12], [50, 28, 0.8, 1.5, 13], [22, 2.9, 1.6, 0.5, 14], [40, -8.7, 1.5, 0.5, 15], [16.6, 34, 0.6, 1.6, 16],
  ]);
}

/** Beyond the last houses: only so much that nobody sees where the world ends. */
function outside(f, s) {
  const o = { wet: 0.8, tint: '#46474a', cell: 12 };
  const side = (a, b) => (s < 0 ? [-b, -a] : [a, b]);
  lay(f, 'tarmac', ...side(52, FAR), -42, CANAL.z0, -0.01, o);
  lay(f, 'tarmac', ...side(52, FAR), CANAL.z1, 42, -0.01, o);
  lay(f, 'tarmac', ...side(6, FAR), -FAR, -42, -0.01, o);
  lay(f, 'tarmac', ...side(6, FAR), 42, FAR, -0.01, o);
}
