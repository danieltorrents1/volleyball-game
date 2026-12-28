// Camlock, under the railway: what is behind the ten arches. Seven are shut (stores with something on the shutter, a recording
// studio, two walls for the crews to paint), three are open: Big Kev's gym, Arch 4 Repairs, Kicks and Mortar.
import { ARCHES } from '../../../shared/town.js';
import { shade } from '../kit.js';
import { car } from './town-high-motors.js';
import { recess } from './town-high-house.js';
import { bead, lampshade } from './town-high-shapes.js';
import { BACK, FRONT, LOW, SPRING, curve, sheet } from './town-rail-shape.js';

const HALF_PI = Math.PI / 2;
const STEEL = '#b9bfc6';
const RUBBER = '#1a1a1c';
const IRON = '#26282a';
const LIT = { bevel: 0, glow: 0.18 };

/** What is on the closed ones, from west to east: [tint of the steel, sign, art, its size and height, and a small tag]. */
const CLOSED = {
  '-50.5': { steel: '#7a5a9a', sign: 'a-one', art: ['art-fox', 3.3, 1.9, 1.3], tag: 'tag-allow' },
  '9.5': { steel: '#8f969c', sign: 'a-six', art: ['art-birds', 3.2, 1.9, 1.32], tag: 'tag-peak' },
  35: { steel: '#b0543c', sign: 'a-nine', art: ['art-bob', 4.2, 1.6, 1.4], tag: null },
  '43.5': { steel: '#4a7a8a', sign: 'a-ten', art: ['art-heron', 1.7, 2.5, 1.36], tag: 'tag-bare' },
};
const AT = -29.3; // the front of a shutter

const mid = (a) => (a.x0 + a.x1) / 2;
const find = (what) => ARCHES.find((a) => a.what === what);

/** A board on the brickwork over an arch, with a lamp bent over it. */
function sign(f, name, x, y, town, { w, h, tone = '#17181c' }) {
  f.box(w + 0.16, h + 0.14, 0.09, tone, { p: [x, y, FRONT + 0.045], bevel: 0, mat: 'wood' });
  f.picture(name, { p: [x, y, FRONT + 0.096], w, h, glow: 0.6 });
  for (const k of w > 3 ? [-0.28, 0.28] : [0]) {
    const q = x + k * w;
    f.pipe([[q, y + h / 2 + 0.06, FRONT + 0.05], [q, y + h / 2 + 0.34, FRONT + 0.26], [q, y + h / 2 + 0.24, FRONT + 0.6]], 0.022, IRON, { seg: 5, sides: 4 });
    lampshade(f, 0.04, 0.14, 0.13, IRON, { p: [q, y + h / 2 + 0.17, FRONT + 0.63], r: [-0.4, 0, 0] });
    bead(f, 0.065, '#fff0cc', { p: [q, y + h / 2 + 0.12, FRONT + 0.63], glow: 1.6 });
    town.halo([q, y + h / 2 + 0.1, FRONT + 0.68], 0.5, 'door');
  }
}

export function shutters(f, arches, town, detail, n) {
  for (const a of arches) {
    const [m, c] = [mid(a), curve(a.x0, a.x1, n)];
    if (a.open) {
      const [name, w] = { gym: ['a-gym', 3.4], garage: ['a-garage', 3.6], trainers: ['a-kicks', 4] }[a.what];
      sign(f, name, m, 5.66, town, { w, h: 0.62 });
      continue;
    }
    // What fills the arch stands back by a foot: sides, vault, and the wall itself.
    for (const s of [0, 1]) f.card(0.3, SPRING, '#6e3c2e', { p: [s ? a.x1 : a.x0, SPRING / 2, -29.15], r: [0, s ? -HALF_PI : HALF_PI, 0], mat: 'brick' });
    sheet(f, c.map(([x, y]) => [x, y, AT]), c.map(([x, y]) => [x, y, FRONT]), '#5a3226', { mat: 'brick' });
    const infill = (tone, mat, y0 = 0) => {
      f.card(a.x1 - a.x0, SPRING - y0, tone, { p: [m, (SPRING + y0) / 2, AT], nx: 5, ny: 2, mat });
      sheet(f, c.map(([x]) => [x, SPRING, AT]), c.map(([x, y]) => [x, y, AT]), tone, { mat });
    };
    if (a.what === 'mural') {
      infill('#b9b2a4', 'plaster');
      f.box(a.x1 - a.x0, 0.3, 0.06, '#5a5650', { p: [m, 0.15, AT + 0.02], bevel: 0, mat: 'concrete' });
      for (const k of [-1.1, 1.1]) { // light for whoever paints here
        f.box(0.34, 0.2, 0.16, IRON, { p: [m + k, 3.62, AT + 0.06], r: [0.5, 0, 0], bevel: 0 });
        f.box(0.28, 0.02, 0.12, '#ffe9c0', { p: [m + k, 3.52, AT + 0.11], r: [0.5, 0, 0], bevel: 0, glow: 1.5 });
        town.halo([m + k, 3.48, AT + 0.18], 0.6, 'door');
      }
    } else if (a.what === 'studio') studio(f, m, infill, town, detail);
    else {
      const it = CLOSED[a.x0];
      infill('#7c4234', 'brick', 2.6);
      f.card(a.x1 - a.x0, 2.7, '#7c4234', { p: [m, 1.35, AT - 0.012], mat: 'brick', nx: 4 });
      const w = 5.6;
      f.group([m - w / 2, 0.06, AT + 0.03], null, () => f.tiled('ribs', w, 2.64, { tint: it.steel, mat: 'paint', wet: 0.3, cell: 1 }));
      f.box(w + 0.3, 0.42, 0.26, shade(it.steel, 0.7), { p: [m, 2.86, AT + 0.1], bevel: 0, mat: 'paint' });
      f.box(w, 0.08, 0.08, '#2a2c2e', { p: [m, 0.05, AT + 0.05], bevel: 0 });
      for (const s of [-1, 1]) f.box(0.12, 2.7, 0.08, '#4a4d50', { p: [m + s * (w / 2 + 0.03), 1.35, AT + 0.03], bevel: 0, mat: 'metal' });
      f.decal(it.art[0], { p: [m, it.art[3], AT + 0.05], w: it.art[1], h: it.art[2], glow: 0.1 });
      if (it.tag) f.decal(it.tag, { p: [m + 2.1, 0.7, AT + 0.054], glow: 0.1 });
      sign(f, it.sign, m, 5.62, town, { w: 2.6, h: 0.5 });
      if (detail) f.picture(['p-taps', 'p-pigeon', 'p-fight', 'p-room'][Math.abs(Math.round(m)) % 4], { p: [a.x0 + 0.4, 1.66, AT + 0.01], w: 0.5, h: 0.7, r: [0, 0, 0.04], glow: 0.1 });
    }
  }
}

/** Studio 2: a thick black door, no window, a red lamp. One feels the bass in one's feet. */
function studio(f, m, infill, town, detail) {
  infill('#24212a', 'plaster');
  f.box(1.5, 2.5, 0.06, '#0e0d12', { p: [m - 0.6, 1.25, AT + 0.02], bevel: 0 });
  f.box(1.24, 2.26, 0.1, '#3a2630', { p: [m - 0.6, 1.16, AT + 0.05], bevel: detail ? 0.02 : 0, mat: 'leather' });
  for (let i = 0; i < 3; i++) for (let k = 0; k < 4; k++) f.box(0.05, 0.05, 0.02, '#d9b25a', { p: [m - 0.98 + i * 0.38, 0.4 + k * 0.5, AT + 0.105], bevel: 0, mat: 'metal' });
  f.box(0.05, 0.5, 0.07, STEEL, { p: [m - 0.12, 1.1, AT + 0.13], bevel: 0, mat: 'metal' });
  f.box(0.84, 0.36, 0.1, '#120e12', { p: [m - 0.6, 2.82, AT + 0.05], bevel: 0 });
  f.picture('hush', { p: [m - 0.6, 2.82, AT + 0.104], glow: 1.05 });
  town.halo([m - 0.6, 2.82, AT + 0.2], 1.1, 'neon');
  f.box(1.5, 0.6, 0.05, '#ff5f9a', { p: [m + 1.7, 2.3, AT + 0.012], bevel: 0, glow: 0.8 }); // a high window, and whoever is behind it has not been home since Tuesday
  for (let i = 0; i < 7; i++) f.box(0.03, 0.66, 0.03, IRON, { p: [m + 1.07 + i * 0.21, 2.3, AT + 0.06], bevel: 0 });
  f.picture('p-pigeon', { p: [m + 1.3, 1.36, AT + 0.012], glow: 0.18 });
  f.picture('p-taps', { p: [m + 2.06, 1.32, AT + 0.012], r: [0, 0, -0.03], glow: 0.18 });
  f.picture('p-pigeon', { p: [m - 2.2, 1.5, AT + 0.012], r: [0, 0, 0.03], glow: 0.18 });
  sign(f, 'a-studio', m, 5.62, town, { w: 2.4, h: 0.5 });
}

// ------------------------------------------------------------------------------------------------
// The three one can walk into

const GYM = [1, 0.9, 0.74];
const SHOP = [1, 0.92, 0.84];
const WORK = [1, 0.76, 0.44];
export function interiorLamps() {
  const [g, m, k] = [mid(find('garage')), mid(find('gym')), mid(find('trainers'))];
  return [
    ...[-30.6, -33.2, -35.2].map((z) => ({ p: [m, 3.5, z], c: GYM, k: 1.9, reach: 2.4 })),
    { p: [g - 0.6, 3.1, -32.2], c: WORK, k: 2.4, reach: 2.3 }, { p: [g + 1.6, 2.6, -34.9], c: WORK, k: 2.4, reach: 1.9 }, { p: [g - 1.6, 2.6, -35], c: WORK, k: 1.6, reach: 1.7 },
    ...[-30.4, -33.4].flatMap((z) => [-1.9, 1.9].map((x) => ({ p: [k + x, 3.4, z], c: SHOP, k: 2.1, reach: 2.4 }))), { p: [k, 2.2, -34.8], c: [1, 0.86, 0.6], k: 1.4, reach: 1.6 },
    ...[m, g, k].map((x) => ({ p: [x, 2.6, -27.6], c: x === g ? WORK : GYM, k: 1.1, reach: 2.2 })), // what falls out on to the cobbles
  ];
}

export function interiors(town, atlas, detail) {
  for (const [what, draw] of [['gym', gym], ['garage', garage], ['trainers', kicks]]) {
    const f = town.flat(atlas);
    const a = find(what);
    draw(f, a, town, detail);
    town.piece(f, { fill: 0.12, far: detail > 1 ? 42 : detail ? 32 : 24 }).name = what;
  }
}

/** The bare room: two walls, back wall and vault. */
function room(f, a, { wall, low, vault, floor, mat = 'brick', lowMat = 'paint', at = 1.2, floorMat = 'wood', back = true }) {
  const D = FRONT - BACK;
  const n = 10;
  const c = curve(a.x0, a.x1, n);
  const side = (p, yaw, w) => f.group(p, [0, yaw, 0], () => {
    f.card(w, at, low, { p: [w / 2, at / 2, 0], nx: 5, ny: 1, mat: lowMat });
    f.card(w, SPRING - at, wall, { p: [w / 2, (SPRING + at) / 2, 0], nx: 5, ny: 1, mat });
  });
  side([a.x0, 0, FRONT], HALF_PI, D);
  side([a.x1, 0, BACK], -HALF_PI, D);
  if (back) {
    side([a.x0, 0, BACK], 0, a.x1 - a.x0);
    sheet(f, c.map(([x]) => [x, SPRING, BACK]), c.map(([x, y]) => [x, y, BACK]), wall, { mat });
  }
  for (let k = 0; k < 4; k++) sheet(f, c.map(([x, y]) => [x, y, BACK + (D * k) / 4]), c.map(([x, y]) => [x, y, BACK + (D * (k + 1)) / 4]), vault, { mat, glow: 0.04 });
  f.card(a.x1 - a.x0, D, floor, { p: [mid(a), 0.008, (FRONT + BACK) / 2], r: [-HALF_PI, 0, 0], nx: 5, ny: 5, mat: floorMat, wet: 0.2 });
}

/** A tube of light under the vault. */
function tube(f, town, x, z, l, turn = 0, y = 4.2) {
  f.group([x, y, z], [0, turn, 0], () => {
    f.box(l, 0.05, 0.12, '#e9e6dc', { bevel: 0 });
    f.box(l - 0.06, 0.035, 0.06, '#fff6e4', { p: [0, -0.04, 0], bevel: 0, glow: 1.6 });
  });
  town.halo([x, y - 0.1, z], 0.9, 'door');
}

function gym(f, a, town, detail) {
  const m = mid(a);
  room(f, a, { wall: '#d9d0bc', low: '#8a2226', vault: '#c9c0ac', floor: '#6a5236', back: false });
  // Back wall: mirrors on the left, and on the right a niche where the bags hang.
  const [n0, n1, top] = [-12.35, -10, 2.55];
  f.card(n0 - a.x0, 1.2, '#8a2226', { p: [(a.x0 + n0) / 2, 0.6, BACK], nx: 3, mat: 'paint' });
  f.card(n0 - a.x0, SPRING - 1.2, '#d9d0bc', { p: [(a.x0 + n0) / 2, (SPRING + 1.2) / 2, BACK], nx: 3, mat: 'brick' });
  f.card(a.x1 - n1, SPRING, '#8a2226', { p: [(a.x1 + n1) / 2, SPRING / 2, BACK], mat: 'paint' });
  f.card(n1 - n0, SPRING - top, '#d9d0bc', { p: [(n0 + n1) / 2, (SPRING + top) / 2, BACK], mat: 'brick' });
  const c = curve(a.x0, a.x1, 10);
  sheet(f, c.map(([x]) => [x, SPRING, BACK]), c.map(([x, y]) => [x, y, BACK]), '#d9d0bc', { mat: 'brick' });
  f.group([n0, 0, BACK], null, () => {
    const w = n1 - n0;
    recess(f, w, 0, top, 1.0, { side: '#a89c84', floor: '#4a3826', top: '#b8ac94', mat: 'brick', nx: 1, light: 0.06 });
    f.card(w, top, '#a89c84', { p: [w / 2, top / 2, -1], nx: 2, ny: 2, mat: 'brick' });
    for (const [x, tone, r, l] of [[0.62, '#a3262b', 0.19, 1.05], [1.66, '#26282c', 0.17, 0.86]]) {
      f.cyl(0.012, 0.012, top - 0.42 - l, STEEL, { p: [x, top - (top - 0.42 - l) / 2, -0.5], seg: 4 });
      for (let i = 0; i < 3; i++) { const q = (i / 3) * Math.PI * 2; f.box(0.012, 0.26, 0.012, STEEL, { p: [x + Math.cos(q) * r * 0.5, 0.42 + l + 0.1, -0.5 + Math.sin(q) * r * 0.5], r: [-Math.sin(q) * 0.6, 0, Math.cos(q) * 0.6], bevel: 0 }); }
      f.capsule(r, l - r, tone, { p: [x, 0.42 + l / 2, -0.5], seg: detail > 1 ? 12 : 8, mat: 'leather', glow: 0.06 });
      f.cyl(r + 0.004, r + 0.004, 0.14, '#e9e2d2', { p: [x, 0.42 + l * 0.6, -0.5], seg: detail > 1 ? 12 : 8, open: true, mat: 'cloth' }); // tape, where most of them hit it
    }
  });
  // Mirrors, so that everybody can see themselves being brave.
  for (const x of [-15.1, -13.4]) {
    f.box(1.6, 1.96, 0.05, '#4a3a2c', { p: [x, 1.5, BACK + 0.02], bevel: 0, mat: 'wood' });
    f.card(1.48, 1.84, '#5f7480', { p: [x, 1.5, BACK + 0.05], mat: 'glass', wet: 1, glow: 0.25, to: '#93a6ac', nx: 2, ny: 2 });
    f.slab([[-0.5, -0.9], [-0.2, -0.9], [0.5, 0.9], [0.2, 0.9]], 0.004, '#b9c9ce', { p: [x, 1.5, BACK + 0.053], glow: 0.3 });
  }
  // The mat, with the corner everybody ends up in.
  f.box(5.2, 0.1, 5, '#1f4a7a', { p: [-13, 0.05, -32.5], bevel: 0.02, mat: 'plastic', wet: 0.2 });
  for (const [w, d, x, z] of [[5, 0.16, 0, 2.3], [5, 0.16, 0, -2.3], [0.16, 4.7, 2.42, 0], [0.16, 4.7, -2.42, 0]]) f.box(w, 0.006, d, '#d8232a', { p: [-13 + x, 0.102, -32.5 + z], bevel: 0 });
  f.group([-13, 0.108, -32.5], [-HALF_PI, 0, 0], () => { f.torus(0.95, 0.06, '#e9e2d2', { seg: detail > 1 ? 26 : 16, tseg: 3, s: [1, 1, 0.05] }); });
  // Weights in their rack, sorted by who can lift them.
  f.group([-16.1, 0, -34.5], [0, HALF_PI, 0], () => {
    for (const s of [-1, 1]) f.box(0.07, 1.1, 0.56, IRON, { p: [s * 1.04, 0.55, 0], bevel: 0 });
    for (const [y, z, r] of [[0.28, 0.06, 0.125], [0.64, 0.0, 0.1], [0.98, -0.08, 0.08]]) {
      f.box(2.1, 0.04, 0.34, '#3a3d42', { p: [0, y, z], r: [0.24, 0, 0], bevel: 0 });
      for (let i = 0; i < 6; i++) { const x = -0.86 + i * 0.344; for (const s of [-1, 1]) f.cyl(r, r, 0.09, i % 2 ? '#26282c' : '#8a2226', { p: [x + s * 0.075, y + r + 0.02, z], r: [0, 0, HALF_PI], seg: 6 }); f.cyl(0.022, 0.022, 0.12, STEEL, { p: [x, y + r + 0.02, z], r: [0, 0, HALF_PI], seg: 5, mat: 'metal' }); }
    }
  });
  // West wall: posters. East wall: lockers, ropes, gloves on a nail.
  f.group([a.x0, 0, FRONT], [0, HALF_PI, 0], () => {
    f.picture('p-fight', { p: [1.0, 1.86, 0.012], w: 0.84, h: 1.19, glow: 0.24 });
    f.picture('p-fight', { p: [2.0, 1.8, 0.012], r: [0, 0, 0.03], w: 0.7, h: 0.99, glow: 0.2 });
    f.picture('p-shoe', { p: [2.86, 1.7, 0.012], r: [0, 0, -0.05], glow: 0.2 });
    ropes(f, 3.9, 2.2);
    ropes(f, 4.5, 2.1);
  });
  f.group([a.x1, 0, BACK], [0, -HALF_PI, 0], () => {
    for (let i = 0; i < 6; i++) {
      const x = 0.5 + i * 0.46;
      f.box(0.44, 1.86, 0.07, ['#2f6a9a', '#2f6a9a', '#c9a227', '#2f6a9a', '#8a2226', '#2f6a9a'][i], { p: [x, 0.96, 0.03], bevel: 0, mat: 'paint', wet: 0.3 });
      for (let k = 0; k < 3; k++) f.box(0.2, 0.02, 0.01, '#17181c', { p: [x, 1.68 - k * 0.05, 0.07], bevel: 0 });
      f.box(0.03, 0.12, 0.03, STEEL, { p: [x + 0.15, 1.0, 0.075], bevel: 0 });
    }
    for (const [x, t] of [[3.7, '#d8232a'], [4.6, '#24508c'], [5.5, '#d8232a']]) glovesOn(f, x, 1.86, t, detail);
    f.box(3.0, 0.07, 0.05, '#6a4a2c', { p: [4.6, 2.12, 0.02], bevel: 0, mat: 'wood' });
  });
  for (const z of [-30.6, -33.4]) tube(f, town, m, z, 2.2, 0, 4.3);
}
function ropes(f, x, y) {
  f.box(0.05, 0.05, 0.08, STEEL, { p: [x, y, 0.04], bevel: 0 });
  for (const k of [0, 1]) f.torus(0.17 - k * 0.03, 0.014, k ? '#e9e2d2' : '#d8232a', { p: [x + k * 0.03, y - 0.42, 0.04], seg: 12, tseg: 4, s: [0.62, 2.4, 1] });
}
function glovesOn(f, x, y, tone, detail) {
  for (const s of [-1, 1]) {
    f.ball(0.12, tone, { p: [x + s * 0.1, y - 0.2, 0.055], s: [0.86, 1.15, 0.6], seg: detail > 1 ? 9 : 6, mat: 'leather', glow: 0.1 });
    f.box(0.13, 0.1, 0.07, '#e9e2d2', { p: [x + s * 0.1, y - 0.03, 0.04], bevel: 0 });
  }
}

function garage(f, a, town, detail) {
  const m = mid(a);
  room(f, a, { wall: '#8a5a44', low: '#5a4a40', vault: '#6e4636', floor: '#5c5a56', lowMat: 'brick', floorMat: 'concrete' });
  // Oil that has soaked in: darkest in the middle.
  for (const [x, z, w, d] of [[-20.4, -31.6, 1.5, 1.1], [-22.6, -29.8, 1.1, 0.8], [-19.3, -33.9, 0.9, 1.2]]) {
    f.disc(0.5, '#4e4c49', { p: [x, 0.012, z], s: [w, 1, d], seg: 14 });
    f.disc(0.5, '#403e3c', { p: [x + 0.06, 0.016, z - 0.04], s: [w * 0.68, 1, d * 0.62], seg: 12 });
  }
  // The board where every tool has its place, and one of them is always missing.
  f.box(5.3, 1.4, 0.04, '#4a5a5c', { p: [-21.5, 1.76, BACK + 0.02], bevel: 0, mat: 'wood' });
  f.picture('pegs', { p: [-21.5, 1.76, BACK + 0.045], w: 5.2, h: 1.24, glow: 0.24 });
  // Bench: a door that was one before, on boxes that were something else.
  f.box(5, 0.08, 0.8, '#9a6c3a', { p: [-21.5, 0.86, BACK + 0.4], bevel: 0.01, mat: 'wood' });
  f.box(4.96, 0.74, 0.5, '#3a4a50', { p: [-21.5, 0.41, BACK + 0.28], bevel: 0, mat: 'paint' });
  for (let i = 0; i < 6; i++) { f.box(0.76, 0.66, 0.03, i % 3 === 1 ? '#c3472f' : '#46585f', { p: [-23.55 + i * 0.82, 0.42, BACK + 0.545], bevel: 0, mat: 'paint' }); f.box(0.24, 0.03, 0.03, STEEL, { p: [-23.55 + i * 0.82, 0.62, BACK + 0.57], bevel: 0 }); }
  const top = 0.9;
  // Vice, grinder (see `sparks` in town-rail-train.js), jars, a kettle for the customers, a radio for himself.
  f.group([-22.9, top, BACK + 0.5], null, () => { f.box(0.16, 0.12, 0.3, '#2f5d8a', { p: [0, 0.06, 0], bevel: 0.01, mat: 'metal' }); for (const z of [-0.08, 0.05]) f.box(0.24, 0.12, 0.07, '#2f5d8a', { p: [0, 0.18, z], bevel: 0.01, mat: 'metal' }); f.cyl(0.013, 0.013, 0.34, STEEL, { p: [0, 0.1, 0.2], r: [0, 0, HALF_PI], seg: 5 }); });
  f.group([-19.55, top, BACK + 0.45], null, () => {
    f.box(0.18, 0.1, 0.2, '#26282a', { p: [0, 0.05, 0], bevel: 0 });
    f.cyl(0.085, 0.085, 0.26, '#c3472f', { p: [0, 0.18, 0], r: [0, 0, HALF_PI], seg: 9, mat: 'paint' });
    for (const s of [-1, 1]) f.cyl(0.13, 0.13, 0.04, '#8f8a80', { p: [s * 0.19, 0.18, 0], r: [0, 0, HALF_PI], seg: 12, mat: 'concrete' });
  });
  for (let i = 0; i < 5; i++) { f.cyl(0.055, 0.055, 0.13, ['#b9bfc6', '#c9a227', '#b06a34', '#8f969f', '#7a8a5a'][i], { p: [-22.3 + i * 0.15, top + 0.065, BACK + 0.16], seg: 7, glow: 0.12 }); f.cyl(0.058, 0.058, 0.02, '#c3272c', { p: [-22.3 + i * 0.15, top + 0.14, BACK + 0.16], seg: 7 }); }
  f.box(0.42, 0.22, 0.14, '#3a2a24', { p: [-20.35, top + 0.11, BACK + 0.16], bevel: 0.02, mat: 'plastic' });
  f.box(0.2, 0.05, 0.01, '#ffb43a', { p: [-20.3, top + 0.15, BACK + 0.232], bevel: 0, glow: 1 });
  f.cyl(0.075, 0.075, 0.012, '#8f969f', { p: [-20.45, top + 0.1, BACK + 0.236], r: [HALF_PI, 0, 0], seg: 9 });
  for (const [x, r, t] of [[-21.2, 0.1, '#e9e2d2'], [-20.95, 0.4, STEEL]]) f.box(0.3, 0.04, 0.05, t, { p: [x, top + 0.02, BACK + 0.55], r: [0, r, 0], bevel: 0, mat: 'metal' });
  // The patient. It has been here longer than the lease.
  f.group([-22.7, 0.14, -32.3], [0, -HALF_PI, 0], () => car(f, { x: 0, z: 0, along: true, tone: '#c9772c', bare: true }, detail), [0.9, 0.86, 1.02]);
  for (const [x, z] of [[-23.35, -31.0], [-22.05, -31.0], [-23.35, -33.5], [-22.05, -33.5]]) { f.cyl(0.05, 0.14, 0.34, '#c3272c', { p: [x, 0.17, z], seg: 6, mat: 'paint' }); f.box(0.12, 0.05, 0.16, STEEL, { p: [x, 0.36, z], bevel: 0 }); }
  // Tyres on hooks, high up; a lamp on a cable over the open bonnet; belts and hoses.
  f.group([a.x0, 0, FRONT], [0, HALF_PI, 0], () => {
    for (let i = 0; i < 5; i++) f.torus(0.27, 0.1, RUBBER, { p: [1.5 + i * 0.72, 2.86, 0.14], seg: detail > 1 ? 14 : 9, tseg: 6, mat: 'rubber' });
    f.box(3.7, 0.06, 0.2, '#6a4a2c', { p: [2.95, 2.56, 0.1], bevel: 0, mat: 'wood' });
    f.picture('sorry', { p: [1.1, 1.7, 0.012], w: 0.9, h: 0.6, glow: 0.2 });
  });
  f.group([a.x1, 0, BACK], [0, -HALF_PI, 0], () => {
    f.picture('p-cat', { p: [2.4, 1.6, 0.012], glow: 0.2 });
    for (let i = 0; i < 4; i++) f.torus(0.2, 0.022, i % 2 ? RUBBER : '#4a3a34', { p: [3.4 + i * 0.4, 1.66, 0.03], seg: 12, tseg: 4, s: [0.6, 1.5, 1] });
    f.box(1.9, 0.05, 0.05, '#6a4a2c', { p: [4, 1.98, 0.02], bevel: 0, mat: 'wood' });
  });
  for (const [x, z, y] of [[-22.7, -32.2, 2.72], [-20.4, -34.6, 2.62]]) {
    f.cyl(0.008, 0.008, LOW - 0.2 - y, '#17181a', { p: [x, (y + LOW - 0.2) / 2, z], seg: 3 });
    lampshade(f, 0.06, 0.26, 0.2, '#2f5d46', { p: [x, y, z], mat: 'paint', glow: 0.1 });
    bead(f, 0.1, '#ffe2a4', { p: [x, y - 0.06, z], fine: 1, glow: 1.7 });
    town.halo([x, y - 0.08, z], 1, 'door');
  }
}

function kicks(f, a, town, detail) {
  const m = mid(a);
  room(f, a, { wall: '#e9e6df', low: '#e9e6df', vault: '#f1ede4', floor: '#b98a5a', mat: 'plaster', lowMat: 'plaster', at: 0.3 });
  // Boxes up to the vault on both sides. He knows what is in every one of them.
  const wall = (p, yaw) => f.group(p, [0, yaw, 0], () => {
    f.group([0.5, 0.06, 0.05], null, () => f.tiled('boxes', 5.4, 2.4, { cell: 1.2, glow: 0.12 }));
    f.box(5.5, 0.07, 0.07, '#d9b25a', { p: [3.2, 2.5, 0.02], bevel: 0 });
    for (const x of [0.47, 5.93]) f.box(0.07, 2.5, 0.07, '#f4f1e8', { p: [x, 1.25, 0.02], bevel: 0 });
    f.box(5.4, 0.03, 0.03, '#fff0d0', { p: [3.2, 2.56, 0.04], bevel: 0, glow: 1.4 });
  });
  wall([a.x0, 0, FRONT], HALF_PI);
  wall([a.x1, 0, BACK], -HALF_PI);
  // The shelf: every shoe on its own, in its own light.
  const D = 0.5;
  f.group([a.x0, 0, BACK + D], null, () => {
    const w = a.x1 - a.x0;
    const [cols, rows] = [7, 3];
    const [cw, ch] = [w / cols, 0.68];
    f.box(w, 0.5, D, '#f4f1e8', { p: [w / 2, 0.25, -D / 2], bevel: 0, mat: 'plastic' });
    f.box(w, 0.06, D, '#f4f1e8', { p: [w / 2, 2.57, -D / 2], bevel: 0, mat: 'plastic' });
    const tones = ['#e2538a', '#38a08a', '#e98a3a', '#24508c', '#d8232a', '#7a3f9a', '#17181c', '#c9a227'];
    for (let j = 0; j < rows; j++) {
      const y = 0.5 + j * ch;
      f.card(w, ch, j === 1 ? '#ffe2b0' : '#f6d9a8', { p: [w / 2, y + ch / 2, -D + 0.02], glow: 0.62, nx: 7, to: '#fff6e0' });
      f.box(w, 0.045, D, '#fbf8f0', { p: [w / 2, y, -D / 2], bevel: 0, mat: 'plastic' });
      f.box(w, 0.02, 0.03, '#fff4d8', { p: [w / 2, y + ch - 0.05, -0.08], bevel: 0, glow: 1.5 });
      for (let i = 0; i < cols; i++) {
        const x = (i + 0.5) * cw;
        const saint = i === 3 && j === 1;
        f.box(0.03, ch, D, '#fbf8f0', { p: [i * cw + 0.015, y + ch / 2, -D / 2], bevel: 0 });
        if (saint) f.torus(0.24, 0.022, '#ffd76a', { p: [x, y + 0.37, -D + 0.06], seg: 18, tseg: 4, glow: 1.3 });
        shoe(f, [x, y + (saint ? 0.16 : 0.05), -0.26], (i * 2 + j) % 3 ? 0.35 : -0.4, saint ? '#f0c23a' : tones[(i * 3 + j * 5) % 8], saint ? 1.15 : 1);
        if (saint) f.cyl(0.2, 0.22, 0.1, '#fbf8f0', { p: [x, y + 0.07, -0.26], seg: 12 });
      }
    }
  });
  f.card(a.x1 - a.x0, 0.7, '#e9e6df', { p: [m, 2.95, BACK + 0.01], mat: 'plaster', nx: 3, glow: 0.1 });
  f.picture('a-kicks', { p: [m, 3.42, BACK + 0.03], w: 3.4, h: 0.53, glow: 0.6 });
  // Counter: glass at the front, tissue paper, a till, the pair somebody is thinking about.
  f.group([21.5, 0, -32.65], null, () => {
    f.box(4.2, 0.94, 0.62, '#f4f1e8', { p: [0, 0.47, 0], bevel: 0, mat: 'plastic', wet: 0.2 });
    f.box(4.2, 0.06, 0.7, '#b98a5a', { p: [0, 0.97, 0], bevel: 0.01, mat: 'wood' });
    f.box(3.9, 0.5, 0.02, '#ffdf9e', { p: [0, 0.56, 0.32], bevel: 0, glow: 0.72 });
    for (let i = 0; i < 5; i++) shoe(f, [-1.56 + i * 0.78, 0.36, 0.33], 0, tones5[i], 0.8);
    f.box(4.2, 0.05, 0.02, '#e2538a', { p: [0, 0.1, 0.32], bevel: 0, glow: 0.5 });
    f.box(0.34, 0.24, 0.3, '#26282c', { p: [1.6, 1.12, -0.02], bevel: 0.02 });
    f.box(0.26, 0.14, 0.01, '#8ff0d0', { p: [1.6, 1.17, -0.176], bevel: 0, glow: 0.9 });
    for (let i = 0; i < 3; i++) f.box(0.36, 0.13, 0.26, ['#d8232a', '#f4f1e8', '#24508c'][i], { p: [-1.6 + (i % 2) * 0.03, 1.065 + i * 0.132, -0.05], r: [0, i * 0.1, 0], bevel: 0, ...LIT });
    shoe(f, [-0.86, 1.02, 0.05], 0.5, '#38e0b0', 1.05);
    shoe(f, [-0.66, 1.02, -0.12], 0.62, '#38e0b0', 1.05);
  });
  for (const z of [-30.4, -33.4]) for (const x of [-1.6, 1.6]) tube(f, town, m + x, z, 1.7, 0, 4.0);
}
const tones5 = ['#e98a3a', '#24508c', '#e2538a', '#2f7a5a', '#17181c'];

/** One trainer on its sole, toe towards +x after `turn`. */
function shoe(f, p, turn, tone, k = 1) {
  f.group(p, [0, turn, 0], () => {
    f.box(0.32, 0.045, 0.115, '#fdfaf2', { p: [0, 0.022, 0], bevel: 0.012, glow: 0.3 });
    f.box(0.2, 0.075, 0.1, tone, { p: [0.05, 0.08, 0], r: [0, 0, -0.16], bevel: 0.025, glow: 0.24 });
    f.box(0.13, 0.15, 0.1, tone, { p: [-0.08, 0.115, 0], bevel: 0.025, glow: 0.24 });
    f.box(0.09, 0.02, 0.104, '#fdfaf2', { p: [0.0, 0.12, 0], r: [0, 0, -0.5], bevel: 0, glow: 0.3 });
  }, k);
}
