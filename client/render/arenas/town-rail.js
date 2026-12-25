// Camlock, the railway: a brick viaduct on ten arches, the iron bridge over the High Street with the name of the place on it,
// and a train now and then. What is under the arches is in town-rail-arches.js, the train in town-rail-train.js. See town.js.
import { ARCHES } from '../../../shared/town.js';
import { THREE, shade } from '../kit.js';
import { levelOf, sharedPaint, twice } from './town-high-levels.js';
import { pictures } from './town-high-paint.js';
import { bead, lampshade } from './town-high-shapes.js';
import { interiors, interiorLamps, shutters } from './town-rail-arches.js';
import { north } from './town-rail-north.js';
import { BACK, FRONT, HIGH, LOW, SPRING, curve, fern, sheet } from './town-rail-shape.js';
import { TRACKS, sparks, train } from './town-rail-train.js';

const HALF_PI = Math.PI / 2;
const BRICK = '#8a4a38';
const SOOT = '#5a372c';
const STONE = '#9a958a';
const IRON = '#2f6653';
const CUT = 25.75; // a pier
const END = 62; // where the train comes out of one tunnel, and goes into the other
const TAGS = new Set(['pier', 'viaduct', 'back', 'shutter', 'bench', 'motor', 'mat', 'weights', 'counter', 'shelf']);

export const draws = (b) => TAGS.has(b.tag) || (b.tag === 'house' && b.key === 'north');

const WARM = [1, 0.76, 0.46];
export function lamps() {
  const list = interiorLamps();
  for (const a of ARCHES) list.push({ p: [(a.x0 + a.x1) / 2, 5.4, FRONT + 1], c: WARM, k: a.what === 'mural' ? 1.9 : 1.5, reach: 2 }); // over every sign
  for (const s of [-1, 1]) for (const z of [-30.6, -34.4]) list.push({ p: [s * 5.1, 3.9, z], c: WARM, k: 1.6, reach: 2 }); // under the bridge
  for (const z of [FRONT + 1.3, BACK - 1.3]) for (const x of [-3, 0, 3]) list.push({ p: [x, 7.6, z], c: [1, 0.86, 0.6], k: 1.5, reach: 1.9 });
  return list;
}

export function build(town) {
  const atlas = pictures(town.quality);
  const { detail } = levelOf(town);
  const { paint, done } = sharedPaint(town, atlas);
  // The viaduct in four pieces, cut in the middle of a pier: the two next to the street, the two beyond them. On `low` in two.
  for (const s of [-1, 1]) {
    for (const [name, a, b] of detail ? [['', 6, CUT], [' end', CUT, 52]] : [['', 6, 52]]) {
      twice(town, atlas, `viaduct ${s < 0 ? 'west' : 'east'}${name}`, (f, d, near, halos) => {
        const [x0, x1] = s < 0 ? [-b, -a] : [a, b];
        viaduct(f, s, x0, x1, halos, d);
        north(f, s, x0, x1, d);
      }, { paint, fill: 0.1, ground: 0, metres: detail ? 0 : -14 }); // half of it is a ball so large that one is always near: only its middle counts
    }
  }
  twice(town, atlas, 'bridge', (f, d, near, halos) => bridge(f, halos, d), { paint, fill: 0.1 });
  done();
  interiors(town, atlas, detail);
  const runs = train(town, atlas, END);
  const flies = sparks(town);
  return {
    update(t, dt, { time }) {
      runs(t || 0);
      flies(time);
    },
  };
}

/** The viaduct from x0 to x1, seen from the south; its north side is hidden behind houses. s: -1 west of the street, 1 east of it. */
function viaduct(f, s, x0, x1, town, detail) {
  const n = detail > 1 ? 14 : detail ? 10 : 7;
  const arches = ARCHES.filter((a) => a.x0 >= x0 && a.x1 <= x1);
  const last = Math.max(-x0, x1) === 52;
  const wall = (a, b, y0, y1, tint = BRICK, cell = 1.75, z = FRONT) => f.group([a, y0, z], null, () => f.tiled('red', b - a, y1 - y0, { tint, cell }));
  // Piers, sooty at their feet.
  const edges = [x0, ...arches.flatMap((a) => [a.x0, a.x1]), x1];
  for (let i = 0; i < edges.length; i += 2) {
    wall(edges[i], edges[i + 1], 0, SPRING, BRICK, 1.35);
    wall(edges[i], edges[i + 1], SPRING, LOW, BRICK, 1.9);
    f.box(edges[i + 1] - edges[i] + 0.1, 0.16, 0.12, STONE, { p: [(edges[i] + edges[i + 1]) / 2, SPRING, FRONT + 0.03], bevel: 0, mat: 'concrete' });
    f.box(edges[i + 1] - edges[i] + 0.06, 0.34, 0.08, SOOT, { p: [(edges[i] + edges[i + 1]) / 2, 0.17, FRONT + 0.03], bevel: 0, mat: 'brick' });
  }
  for (const a of arches) {
    // The wall between two arches, down to where they begin.
    const c = curve(a.x0, a.x1, n);
    sheet(f, c.map(([x, y]) => [x, y, FRONT]), c.map(([x]) => [x, LOW, FRONT]), BRICK, { mat: 'brick' });
    // A ring of bricks set on edge, standing out a little: far away nearly flat, because there it has no edges to close the slit behind it.
    const far = f.least > 0.15;
    const ring = curve(a.x0, a.x1, n, 0.42);
    const out = FRONT + (far ? 0.015 : 0.05);
    sheet(f, c.map(([x, y]) => [x, y, out]), ring.map(([x, y]) => [x, y, out]), '#9c5a42', { mat: 'brick' });
    if (!far) { // its edges: a hand wide, and dark
      sheet(f, ring.map(([x, y]) => [x, y, FRONT + 0.05]), ring.map(([x, y]) => [x, y, FRONT]), SOOT, { mat: 'brick' });
      sheet(f, c.map(([x, y]) => [x, y, FRONT]), c.map(([x, y]) => [x, y, FRONT + 0.05]), '#7a4636', { mat: 'brick' });
    }
    f.box(0.42, 0.62, 0.14, STONE, { p: [(a.x0 + a.x1) / 2, LOW + 0.18, FRONT + 0.05], bevel: detail ? 0.03 : 0, mat: 'concrete' });
  }
  wall(x0, x1, LOW, HIGH + 0.5, BRICK, 2.3);
  // Ledges, a row of teeth, the coping: big enough to be read from the other end of the market.
  const ledge = (y, h, out, tone, o = {}) => f.box(x1 - x0, h, out, tone, { p: [(x0 + x1) / 2, y, FRONT + out / 2 - 0.02], bevel: 0, mat: 'concrete', ...o });
  ledge(6.62, 0.16, 0.16, '#9c5a42', { mat: 'brick' });
  ledge(HIGH + 0.02, 0.18, 0.24, STONE);
  f.box(x1 - x0, 0.16, 0.5, STONE, { p: [(x0 + x1) / 2, HIGH + 0.56, FRONT - 0.13], bevel: 0, mat: 'concrete' });
  if (detail > 1) for (let x = x0 + 0.35; x < x1; x += 0.92) f.box(0.34, 0.34, 0.18, '#7a4030', { p: [x, 7.14, FRONT + 0.07], bevel: 0, mat: 'brick' });
  f.group([x1, HIGH, FRONT - 0.26], [0, Math.PI, 0], () => f.card(x1 - x0, 0.5, SOOT, { p: [(x1 - x0) / 2, 0.25, 0], mat: 'brick' }));
  // Wet has come through for a hundred and fifty years, and things have started to grow on it.
  const rnd = (i) => ((Math.sin(i * 127.1 + s * 3) * 43758.5) % 1 + 1) % 1;
  for (let i = 0; i < edges.length; i += 2) {
    const m = (edges[i] + edges[i + 1]) / 2;
    f.box(0.5, 2.1, 0.012, '#4a2c24', { p: [m + (rnd(i) - 0.5) * 0.6, 5.7, FRONT + 0.004], bevel: 0, mat: 'brick', to: '#6e3c2e' });
    if (detail) fern(f, m + (rnd(i + 9) - 0.5) * 0.9, 4.72, FRONT + 0.03, 0.42 + rnd(i) * 0.2, detail);
    if (detail && i % 4 === 0) fern(f, m + 0.4, HIGH + 0.62, FRONT - 0.05, 0.5, detail);
    if (i % 4 === 2 || Math.abs(m) > 45) { f.cyl(0.06, 0.06, LOW + 1.9, '#26282a', { p: [m + 0.5, (LOW + 1.9) / 2, FRONT + 0.07], seg: 6, open: true, mat: 'paint' }); f.box(0.24, 0.24, 0.16, '#26282a', { p: [m + 0.5, LOW + 1.95, FRONT + 0.08], bevel: 0, mat: 'paint' }); }
  }
  // Up there: ballast, two pairs of rails, and the wall on the far side.
  f.card(x1 - x0, 6.6, '#4a463f', { p: [(x0 + x1) / 2, HIGH + 0.1, -32.4], r: [-HALF_PI, 0, 0], mat: 'asphalt', nx: 4 });
  for (const z of TRACKS) for (const k of [-0.72, 0.72]) f.box(x1 - x0, 0.12, 0.07, '#9aa0a8', { p: [(x0 + x1) / 2, HIGH + 0.2, z + k], bevel: 0, mat: 'metal' });
  f.box(x1 - x0, 0.9, 0.3, SOOT, { p: [(x0 + x1) / 2, HIGH + 0.4, BACK + 0.15], bevel: 0, mat: 'brick' });
  if (last) { // The line goes on for a bit, into a goods shed as big as a street. That is where the trains go to think.
    const e = s * 52;
    f.box(END - 52 + 0.1, HIGH, 7, BRICK, { p: [e + s * 5, HIGH / 2, -32.5], bevel: 0, mat: 'brick' });
    f.box(END - 52, 0.7, 0.3, SOOT, { p: [e + s * 5, HIGH + 0.3, FRONT - 0.15], bevel: 0, mat: 'brick' });
    shed(f, s);
  }
  shutters(f, arches, town, detail, n);
  // An open arch whose room is too far away to be drawn still is a room with a light on.
  for (const a of arches) if (a.open) f.card(8, LOW, '#7a6248', { p: [(a.x0 + a.x1) / 2, LOW / 2, BACK - 1.1], glow: 0.5 });
}

function shed(f, s) {
  // Its end wall has a hole for the train; the rest is brick, with a light on somewhere.
  f.group([s * END, 0, -32.5], [0, -s * HALF_PI, 0], () => {
    const shape = new THREE.Shape([[-13, 0], [13, 0], [13, 12], [7, 14.5], [-7, 14.5], [-13, 12]].map((q) => new THREE.Vector2(...q)));
    shape.holes.push(new THREE.Path([[-3.6, HIGH], [3.6, HIGH], [3.6, 11.2], [2, 12.4], [-2, 12.4], [-3.6, 11.2]].map((q) => new THREE.Vector2(...q))));
    f.add(new THREE.ShapeGeometry(shape), '#5a3a30', { mat: 'brick' });
    f.card(7.4, 5.2, '#08080a', { p: [0, 10, -0.9] });
    f.box(7.8, 0.4, 0.5, STONE, { p: [0, 12.6, 0.1], bevel: 0, mat: 'concrete' });
    for (const x of [-10, -7, 7, 10]) for (const y of [3.4, 8]) f.picture((x + y) % 2 > 1 ? 'w-store' : 'w-dark', { p: [x, y, 0.03], w: 1.6, h: 2.4, glow: 0.5 });
    f.box(18, 14.6, 25.8, '#4a3028', { p: [0, 7.2, -10], r: [0, HALF_PI, 0], bevel: 0, mat: 'brick', s: [1, 0.98, 1] });
  });
}

/** Two great iron girders, one towards the shops and one towards nowhere, the name on both. */
function bridge(f, town, detail) {
  const [y0, y1] = [LOW, 8.1];
  for (const s of [1, -1]) {
    f.group([0, 0, s > 0 ? FRONT : BACK], [0, s > 0 ? 0 : Math.PI, 0], () => {
      f.box(12, y1 - y0, 0.14, IRON, { p: [0, (y0 + y1) / 2, -0.1], bevel: 0, mat: 'paint', to: shade(IRON, 1.1) });
      for (const [y, h, d] of [[y0 + 0.09, 0.18, 0.5], [y1, 0.16, 0.5], [y0 + 0.42, 0.1, 0.16]]) f.box(12, h, d, shade(IRON, 0.86), { p: [0, y, -0.06], bevel: 0, mat: 'paint' });
      for (let i = 0; i <= 12; i++) if (i < 2 || i > 10 || detail > 1) f.box(0.1, y1 - y0 - 0.2, 0.16, shade(IRON, 0.8), { p: [-5.95 + i * 0.992, (y0 + y1) / 2, 0.0], bevel: 0, mat: 'paint' });
      if (detail > 1) for (let i = 0; i < 24; i++) f.box(0.05, 0.05, 0.03, shade(IRON, 1.3), { p: [-5.7 + i * 0.496, y0 + 0.26, 0.05], bevel: 0 });
      // The board, and four lamps that somebody still changes the bulbs of.
      f.box(9, 1.66, 0.1, '#d9a83c', { p: [0, 6.42, 0.1], bevel: 0, mat: 'paint' });
      f.picture('camlock', { p: [0, 6.42, 0.158], w: 8.8, h: 1.46, glow: 0.62, nx: 6, ny: 1 });
      for (const x of [-3.3, -1.1, 1.1, 3.3]) {
        f.pipe([[x, y1 + 0.02, 0], [x, y1 + 0.24, 0.3], [x, y1 + 0.14, 0.72]], 0.025, '#1d2422', { seg: 6, sides: 4 });
        lampshade(f, 0.05, 0.16, 0.16, '#1d2422', { p: [x, y1 + 0.06, 0.76], r: [-0.4, 0, 0] });
        bead(f, 0.08, '#fff0cc', { p: [x, y1, 0.76], glow: 1.6 });
        town.halo([x * s, y1 - 0.02, (s > 0 ? FRONT : BACK) + s * 0.8], 0.6, 'door');
      }
      // Rust has run down from every bolt, and pigeons do the rest.
      for (const [x, h] of [[-5.2, 1.1], [-4.75, 0.7], [4.8, 1.3], [5.4, 0.8]]) f.box(0.14, h, 0.01, '#6b4030', { p: [x, y1 - 0.1 - h / 2, -0.024], bevel: 0, mat: 'rust', to: '#8a4a2c' });
    });
  }
  // Seen from below: cross beams, and between them the dark.
  f.card(12, 6.8, '#1c2422', { p: [0, LOW + 0.3, -32.5], r: [HALF_PI, 0, 0], nx: 6, ny: 4, mat: 'paint' });
  for (let i = 0; i < 6; i++) f.box(12, 0.34, 0.16, '#2a4a40', { p: [0, LOW + 0.18, -30.2 - i * 0.93], bevel: 0, mat: 'paint' });
  for (const x of [-4, 0, 4]) f.box(0.16, 0.2, 6.8, '#24423a', { p: [x, LOW + 0.24, -32.5], bevel: 0, mat: 'paint' });
  f.card(12, 6.8, '#4a463f', { p: [0, HIGH + 0.1, -32.5], r: [-HALF_PI, 0, 0], mat: 'asphalt' });
  for (const z of TRACKS) for (const k of [-0.72, 0.72]) f.box(12, 0.12, 0.07, '#9aa0a8', { p: [0, HIGH + 0.2, z + k], bevel: 0, mat: 'metal' });
  // The walls it rests on: white glazed bricks, once. West belongs to whoever painted it last, so it stays free.
  for (const s of [-1, 1]) {
    f.group([s * 6, 0, s < 0 ? FRONT : BACK], [0, s < 0 ? HALF_PI : -HALF_PI, 0], () => {
      const card = (a, b, tone, o = {}) => f.card(7.4, b - a, tone, { p: [s < 0 ? 3.7 : 3.3, (a + b) / 2, 0], nx: 6, ny: Math.max(1, Math.round((b - a) / 0.8)), mat: 'tile', wet: 0.35, ...o });
      card(0, 0.7, '#4c3a32');
      card(0.7, 3.5, '#cfc6b0');
      card(3.5, 3.64, '#2f6653');
      card(3.64, LOW + 0.3, '#8a5a44', { mat: 'brick', wet: 0 });
      for (const x of [1.6, 5.4]) {
        f.box(0.4, 0.24, 0.14, '#1d2422', { p: [x, 3.92, 0.07], bevel: 0 });
        f.box(0.3, 0.16, 0.05, '#ffe0a0', { p: [x, 3.9, 0.15], bevel: 0, glow: 1.5 });
        town.halo([s * 5.75, 3.88, s < 0 ? FRONT - x : BACK + x], 0.7, 'door');
      }
      if (s > 0) {
        f.decal('art-lock', { p: [3.4, 1.95, 0.02], w: 5.4, h: 1.77, glow: 0.12 });
        f.picture('p-fight', { p: [6.5, 1.72, 0.02], r: [0, 0, 0.02], glow: 0.1 });
      }
    });
  }
}
