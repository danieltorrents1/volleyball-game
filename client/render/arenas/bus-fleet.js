// The three night buses and the traffic they leave behind. Everything that moves by itself is a bone, so three buses,
// their wheels, four cabs and four cyclists cost four draw calls between them.
import { Batch, INK, THREE, blend, shade } from '../kit.js';
import { ROAD, SPEED } from './bus-city.js';
import { Halos, SCENERY, face, haloMaterial } from './tube-tools.js';

const RED = '#c9302f';
const CREAM = '#f3e7cc';
const DARK = '#231d30';
const WARM = '#ffd58a';

/** Half length and half width of a roof: the collision box, and exactly that. */
export const HALF = [5.8, 1.28];

/** North, middle, south: each roof has its own colour and letter so that people can shout about them. */
export const BUSES = [
  { key: 'busN', letter: 'N', roof: '#e4dac0', ink: '#a8524a', edge: '#fff0c2', blind: 'bed', ads: ['adGlue', 'adMoist'] },
  { key: 'busM', letter: 'M', roof: '#c4443f', ink: '#f0c9a4', edge: '#fff0c2', blind: 'kebab', ads: ['adMoist', 'adGlue'] },
  { key: 'busS', letter: 'S', roof: '#8fc3cf', ink: '#2f5f86', edge: '#e2fbff', blind: 'wrong', ads: ['adMoist', 'adGlue'] },
];

/** Meshes that share one set of bones. Shapes for bone i are modelled round that bone's own origin. */
export class Puppet {
  constructor(count) {
    this.group = new THREE.Group();
    this.bones = Array.from({ length: count }, () => new THREE.Bone());
    this.group.add(...this.bones);
    this.skeleton = new THREE.Skeleton(this.bones);
  }

  add(geometry, material) {
    const m = new THREE.SkinnedMesh(geometry, material);
    m.bind(this.skeleton, m.matrixWorld);
    m.frustumCulled = false;
    this.group.add(m);
    return m;
  }

  /** A batch and its outline. The odd rim gives moving things a material of their own: sharing one with still things
   *  would make three.js look the shader up again at every change from one to the other. */
  batch(kit, b, ink) {
    this.add(kit.hullGeometry(b, true), kit.ink(ink));
    return this.add(kit.geometry(b, true), kit.toon({ rim: 0.001 }));
  }
}

// ------------------------------------------------------------------------------------------------
// Buses

/** A flat patch of roof: painted on, so that nobody trips over it. */
const patch = (b, x0, x1, z0, z1, y, color, o) => face(b, [[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]], color, o);

function roof(b, { roof: color, edge }) {
  const [x, z] = HALF;
  // Dark below the lip: from another roof this is all one sees of the gap, and it has to say so.
  b.box(x * 2, 0.1, z * 2, color, { p: [0, -0.05, 0], bevel: 0.035 });
  b.box(x * 2 - 0.08, 0.34, z * 2 - 0.08, blend(INK, color, 0.1), { p: [0, -0.25, 0], bevel: 0, ink: false });
  const dim = shade(color, 0.8);
  // It curves away at the sides, as far as the eye is concerned.
  patch(b, -x + 0.06, x - 0.06, 0.5, z - 0.06, 0.003, dim, { to: color });
  face(b, [[x - 0.06, 0.003, -z + 0.06], [-x + 0.06, 0.003, -z + 0.06], [-x + 0.06, 0.003, -0.5], [x - 0.06, 0.003, -0.5]].reverse(), color, { to: dim });
  for (let i = 1; i < 8; i++) {
    const at = -x + i * 1.45;
    patch(b, at - 0.035, at + 0.035, -z + 0.06, z - 0.06, 0.006, shade(color, 0.74));
    patch(b, at + 0.035, at + 0.075, -z + 0.06, z - 0.06, 0.006, shade(color, 1.22));
    for (let k = -4; k <= 4; k++) patch(b, at - 0.105, at - 0.075, k * 0.27 - 0.015, k * 0.27 + 0.015, 0.006, shade(color, 0.7));
  }
  // Rainwater: the sky in long thin strips.
  const wet = blend(color, '#ffffff', 0.3);
  for (const [at, side, l, w] of [[-4.9, 0.72, 1.5, 0.09], [-4.6, 0.56, 0.7, 0.05], [-1.2, -0.8, 1.7, 0.1], [-0.6, -0.62, 0.8, 0.05], [2.4, 0.78, 1.9, 0.09], [3.2, 0.6, 0.8, 0.05], [4.7, -0.7, 1.2, 0.08]]) {
    face(b, [[at, 0.009, side + w], [at + l, 0.009, side + w], [at + l + 0.18, 0.009, side], [at + 0.18, 0.009, side]], wet);
  }
  // The edge line. Beyond it there is nothing but Tottenham Court Road.
  const e = 0.075;
  for (const s of [1, -1]) {
    patch(b, -x + 0.05, x - 0.05, s * (z - 0.05) - (s > 0 ? e : 0), s * (z - 0.05) + (s > 0 ? 0 : e), 0.012, edge, { glow: 1 });
    patch(b, s * (x - 0.05) - (s > 0 ? e : 0), s * (x - 0.05) + (s > 0 ? 0 : e), -z + 0.05, z - 0.05, 0.012, edge, { glow: 1 });
  }
}

const AXLES = [3.55, -3.35];
const WHEEL = 0.5;

function coach(b, i) {
  const look = BUSES[i];
  b.boneIndex = i;
  roof(b, look);
  b.box(11.5, 3.46, 2.5, shade(RED, 0.72), { p: [0, -2.1, 0], bevel: 0.12, to: RED });
  for (const y of [-1.5, -2.03]) b.box(11.54, 0.07, 2.54, CREAM, { p: [0, y, 0], bevel: 0.01, ink: false });
  b.box(11.2, 0.4, 2.3, DARK, { p: [0, -3.86, 0], bevel: 0.05 });
  for (const x of AXLES) b.cyl(0.68, 0.68, 2.53, '#1b1626', { p: [x, ROAD + 0.62, 0], r: [Math.PI / 2, 0, 0], seg: 16, ink: false });
  front(b, look);
  back(b);
  AXLES.forEach((_, k) => {
    b.boneIndex = 3 + i * 2 + k;
    for (const s of [1, -1]) {
      b.cyl(WHEEL, WHEEL, 0.28, '#2b2438', { p: [0, 0, s * 1.13], r: [Math.PI / 2, 0, 0], seg: 14 });
      b.cyl(0.27, 0.27, 0.3, '#8f88ac', { p: [0, 0, s * 1.14], r: [Math.PI / 2, 0, 0], seg: 10, ink: false });
      for (let n = 0; n < 5; n++) b.box(0.07, 0.07, 0.05, DARK, { p: [Math.cos(n * 1.257) * 0.17, Math.sin(n * 1.257) * 0.17, s * 1.29], bevel: 0, ink: false });
    }
  });
}

function front(b, look) {
  const x = 5.76;
  // Upstairs: the two best seats in London, both taken.
  b.box(0.08, 0.98, 2.24, INK, { p: [x, -0.98, 0], bevel: 0.03 });
  for (const s of [1, -1]) {
    b.box(0.08, 0.84, 1.02, '#ffce7a', { p: [x + 0.02, -0.98, s * 0.54], bevel: 0.03, to: '#fff0c4', glow: 0.85, ink: false });
    b.ball(0.15, '#4b3450', { p: [x + 0.04, -1.08, s * 0.54], s: [0.3, 1.1, 1], seg: 10, ink: false });
    b.ball(0.3, '#4b3450', { p: [x + 0.04, -1.42, s * 0.54], s: [0.2, 0.75, 1], seg: 10, ink: false });
  }
  b.box(0.12, 0.54, 2.2, '#17131f', { p: [x, -1.77, 0], bevel: 0.03 });
  b.box(0.08, 1.04, 2.24, INK, { p: [x, -2.66, 0], bevel: 0.03 });
  b.box(0.08, 0.9, 2.1, '#38446e', { p: [x + 0.02, -2.66, 0], bevel: 0.03, to: '#5b6aa0', ink: false });
  for (const s of [0.5, -0.45]) b.box(0.03, 0.62, 0.04, INK, { p: [x + 0.075, -2.76, s], r: [0.5, 0, 0], bevel: 0, ink: false });
  b.box(0.08, 0.3, 1.1, CREAM, { p: [x + 0.01, -3.42, 0], bevel: 0.03 });
  for (let i = -3; i <= 3; i++) b.box(0.05, 0.2, 0.07, DARK, { p: [x + 0.05, -3.42, i * 0.14], bevel: 0, ink: false });
  for (const s of [1, -1]) {
    b.cyl(0.18, 0.2, 0.1, DARK, { p: [x + 0.02, -3.42, s * 0.88], r: [0, 0, -Math.PI / 2], seg: 12 });
    b.cyl(0.14, 0.14, 0.05, '#fff6d8', { p: [x + 0.08, -3.42, s * 0.88], r: [0, 0, -Math.PI / 2], seg: 12, glow: 1.5, ink: false });
    b.box(0.24, 0.34, 0.1, DARK, { p: [x + 0.14, -2.4, s * 1.33], bevel: 0.03 });
  }
  b.box(0.2, 0.2, 2.46, DARK, { p: [x + 0.02, -3.82, 0], bevel: 0.04 });
  b.box(11.62, 0.1, 2.58, INK, { p: [0, -0.43, 0], bevel: 0.03, ink: false });
}

function back(b) {
  const x = -5.76;
  b.box(0.08, 0.8, 2, INK, { p: [x, -0.98, 0], bevel: 0.03 });
  b.box(0.08, 0.66, 1.86, '#ffce7a', { p: [x - 0.02, -0.98, 0], bevel: 0.03, to: '#fff0c4', glow: 0.8, ink: false });
  b.box(0.07, 0.86, 1.9, shade(RED, 0.62), { p: [x, -3.1, 0], bevel: 0.03 });
  for (let i = 0; i < 5; i++) b.box(0.05, 0.05, 1.6, DARK, { p: [x - 0.03, -2.82 - i * 0.14, 0], bevel: 0, ink: false });
  for (const s of [1, -1]) {
    b.box(0.08, 0.46, 0.18, DARK, { p: [x, -2.55, s * 1.08], bevel: 0.02 });
    b.box(0.06, 0.18, 0.13, '#ff3b30', { p: [x - 0.03, -2.44, s * 1.08], bevel: 0.02, glow: 1.4, ink: false });
    b.box(0.06, 0.16, 0.13, '#ffae34', { p: [x - 0.03, -2.65, s * 1.08], bevel: 0.02, glow: 1.1, ink: false });
  }
  b.box(0.2, 0.2, 2.46, DARK, { p: [x - 0.02, -3.82, 0], bevel: 0.04 });
}

/** Windows that look out on another bus are dimmer, so that the way down stays darker than the roofs. */
const gap = (i, s) => (i === 1 || (i === 0) === s > 0 ? '#a87a8c' : null);

function busPictures(picture, i) {
  const { blind, ads } = BUSES[i];
  for (const s of [1, -1]) {
    const r = [0, s > 0 ? 0 : Math.PI, 0];
    picture('topDeck', { p: [0, -0.98, s * 1.262], r, glow: 0.9, tint: gap(i, s), bone: i });
    picture('lowDeck', { p: [0, -2.6, s * 1.262], r, glow: 0.9, bone: i });
    picture(ads[0], { p: [-2.8, -1.765, s * 1.262], r, glow: 0.25, bone: i }, 0.8);
    picture(ads[1], { p: [2.8, -1.765, s * 1.262], r, glow: 0.25, bone: i }, 0.8);
  }
  picture(blind, { p: [5.826, -1.77, 0], r: [0, Math.PI / 2, 0], glow: 1, bone: i });
  picture(blind, { p: [-5.806, -2.22, 0], r: [0, -Math.PI / 2, 0], glow: 1, bone: i }, 0.55);
  picture('rear', { p: [-5.772, -1.77, 0], r: [0, -Math.PI / 2, 0], glow: 0.2, bone: i }, 0.7);
}

/** The bus's letter twice, each the right way up for whoever is looking at it from the far end of the roof. */
function busStencils(stencil, i) {
  const { letter } = BUSES[i];
  for (const s of [1, -1]) {
    stencil(letter, { p: [s * 2.25, 0.013, 0], r: [-Math.PI / 2, 0, (-s * Math.PI) / 2], bone: i });
    stencil(`say${letter}`, { p: [-s * 2.2, 0.013, s * 1.02], r: [-Math.PI / 2, 0, s > 0 ? 0 : Math.PI], bone: i });
  }
}

function busLights(h, i) {
  const bone = i;
  for (const s of [1, -1]) {
    h.lamp([5.95, -3.42, s * 0.88], 0.95, WARM, 0.8, { bone });
    h.lamp([-5.9, -2.44, s * 1.08], 0.6, '#ff4636', 0.8, { bone });
    // What spills out of the windows and down between the buses.
    h.pool([0, ROAD + 0.04, s * 1.7], [6, 0, 0], [0, 0, 0.62], WARM, 0.32, { bone });
    for (const e of [1, -1]) h.lamp([e * 5.74, -0.06, s * 1.2], 0.2, e > 0 ? '#ffd58a' : '#ff5a44', 0.9, { bone });
  }
  h.pool([9.6, ROAD + 0.04, 0], [4, 0, 0], [0, 0, 1.3], WARM, 0.6, { bone });
  h.pool([-7.4, ROAD + 0.04, 0], [2, 0, 0], [0, 0, 1.3], '#ff4636', 0.4, { bone });
}

// ------------------------------------------------------------------------------------------------
// Traffic, modelled standing on the road and facing +x

function cab(b, bone) {
  b.boneIndex = bone;
  const black = '#2a2440';
  b.box(4.4, 0.56, 1.76, shade(black, 0.8), { p: [0, 0.62, 0], bevel: 0.18, to: blend(black, '#8a86c8', 0.2) });
  b.box(1.3, 0.3, 1.5, black, { p: [1.45, 0.98, 0], bevel: 0.13, to: blend(black, '#a7a3e0', 0.35) });
  b.slab([[-1.72, 0.84], [0.9, 0.84], [0.42, 1.6], [0.1, 1.7], [-1.2, 1.7], [-1.62, 1.5]], 1.56, black, { bevel: 0.09, to: blend(black, '#a7a3e0', 0.4) });
  for (const s of [1, -1]) {
    const side = (pts, color, z, o) => b.slab(pts, 0.02, color, { p: [0, 0, s * z], ink: false, ...o });
    side([[-1.5, 0.98], [-0.52, 0.98], [-0.52, 1.52], [-1.36, 1.52]], '#ffd58a', 0.785, { glow: 0.85 });
    side([[-0.44, 0.98], [0.68, 0.98], [0.3, 1.52], [-0.44, 1.52]], '#ffd58a', 0.785, { glow: 0.85 });
    b.ball(0.13, '#4b3450', { p: [-0.95, 1.24, s * 0.79], s: [1, 1.1, 0.2], seg: 8, ink: false });
    b.box(0.34, 0.3, 0.05, '#4b3450', { p: [-0.95, 1.03, s * 0.785], bevel: 0, ink: false });
    b.box(4.2, 0.05, 1.8, '#8d86b8', { p: [0, 0.52, 0], bevel: 0, ink: false });
    for (const x of [1.42, -1.35]) {
      b.cyl(0.4, 0.4, 0.1, '#171222', { p: [x, 0.42, s * 0.85], r: [Math.PI / 2, 0, 0], seg: 14 });
      b.cyl(0.33, 0.33, 0.12, '#2b2438', { p: [x, 0.34, s * 0.87], r: [Math.PI / 2, 0, 0], seg: 12, ink: false });
      b.cyl(0.18, 0.18, 0.13, '#aaa4c8', { p: [x, 0.34, s * 0.88], r: [Math.PI / 2, 0, 0], seg: 10, ink: false });
    }
    b.cyl(0.13, 0.13, 0.08, '#fff6d8', { p: [2.18, 0.76, s * 0.62], r: [0, 0, -Math.PI / 2], seg: 10, glow: 1.5 });
    b.box(0.06, 0.16, 0.12, '#ff3b30', { p: [-2.2, 0.76, s * 0.7], bevel: 0.02, glow: 1.4, ink: false });
  }
  b.box(0.05, 0.42, 1.2, '#4a5686', { p: [0.72, 1.28, 0], r: [0, 0, 0.56], bevel: 0, ink: false });
  b.box(0.22, 0.2, 0.56, '#2a2036', { p: [0.1, 1.82, 0], bevel: 0.03 });
  b.box(0.06, 0.3, 0.7, '#c9c3dd', { p: [2.21, 0.6, 0], bevel: 0.02 });
}

const wheel = (b, x, r, color) => {
  b.torus(r, 0.028, color, { p: [x, r + 0.03, 0], seg: 18, tseg: 4 });
  for (let i = 0; i < 3; i++) b.box(r * 1.94, 0.012, 0.012, '#aaa4c8', { p: [x, r + 0.03, 0], r: [0, 0, i * 1.047], bevel: 0, ink: false });
};
const limb = (b, from, to, r, color) => {
  const d = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
  const l = Math.hypot(...d);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(d[0] / l, d[1] / l, d[2] / l));
  b.capsule(r, l, color, { p: [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2], q: q.toArray(), seg: 7 });
};

/** Somebody's dinner, on its way to somebody else. */
function courier(b, bone, coat, box) {
  b.boneIndex = bone;
  wheel(b, 0.52, 0.33, DARK);
  wheel(b, -0.52, 0.33, DARK);
  for (const [p, q] of [[[-0.52, 0.36, 0], [-0.08, 0.34, 0]], [[-0.08, 0.34, 0], [0.4, 0.86, 0]], [[-0.2, 0.84, 0], [0.4, 0.84, 0]], [[-0.08, 0.34, 0], [-0.22, 0.9, 0]], [[0.38, 0.98, 0], [0.52, 0.36, 0]]]) limb(b, p, q, 0.022, '#ff6b5a');
  limb(b, [0.36, 1.02, -0.22], [0.36, 1.02, 0.22], 0.02, DARK);
  limb(b, [-0.2, 0.98, 0.1], [0.2, 0.72, 0.12], 0.075, '#3a3558');
  limb(b, [0.2, 0.72, 0.12], [-0.02, 0.24, 0.1], 0.06, '#3a3558');
  limb(b, [-0.2, 0.98, -0.1], [0.14, 0.84, -0.12], 0.075, '#3a3558');
  limb(b, [0.14, 0.84, -0.12], [0, 0.44, -0.1], 0.06, '#3a3558');
  limb(b, [-0.18, 1.06, 0], [0.02, 1.42, 0], 0.15, coat);
  for (const s of [1, -1]) limb(b, [0.04, 1.44, s * 0.17], [0.34, 1.08, s * 0.2], 0.05, coat);
  b.ball(0.13, '#e7b48e', { p: [0.16, 1.68, 0], seg: 10 });
  b.dome(0.15, coat, { p: [0.15, 1.71, 0], s: [1.2, 1, 1], seg: 10 });
  b.box(0.46, 0.5, 0.5, box, { p: [-0.36, 1.42, 0], r: [0, 0, -0.42], bevel: 0.04, to: shade(box, 1.15) });
}

/** A gentleman who has been cycling home since 1884. */
function gent(b, bone) {
  b.boneIndex = bone;
  wheel(b, 0.24, 0.72, '#3b3152');
  wheel(b, -0.72, 0.2, '#3b3152');
  b.pipe([[0.24, 1.6, 0], [-0.2, 1.52, 0], [-0.55, 1, 0], [-0.72, 0.26, 0]], 0.03, '#d9ab4c', { seg: 10, sides: 5 });
  limb(b, [0.24, 0.75, 0], [0.24, 1.72, 0], 0.026, '#d9ab4c');
  limb(b, [0.24, 1.74, -0.3], [0.24, 1.74, 0.3], 0.02, DARK);
  limb(b, [0, 1.62, 0.1], [0.34, 1.3, 0.13], 0.08, '#6f6a94');
  limb(b, [0.34, 1.3, 0.13], [0.28, 0.86, 0.12], 0.06, '#6f6a94');
  limb(b, [0, 1.62, -0.1], [0.36, 1.42, -0.13], 0.08, '#6f6a94');
  limb(b, [0.36, 1.42, -0.13], [0.24, 1.02, -0.12], 0.06, '#6f6a94');
  limb(b, [-0.02, 1.68, 0], [0, 2.1, 0], 0.17, '#4a3f78');
  b.box(0.05, 0.4, 0.3, '#4a3f78', { p: [-0.2, 1.52, 0], r: [0, 0, -0.35], bevel: 0.02 });
  limb(b, [0.02, 2.12, -0.2], [0.26, 1.76, -0.26], 0.05, '#4a3f78');
  limb(b, [0.02, 2.12, 0.2], [0.24, 2.3, 0.2], 0.05, '#4a3f78');
  b.ball(0.14, '#e7b48e', { p: [0.05, 2.42, 0], seg: 10 });
  b.box(0.05, 0.05, 0.22, '#8a6a4a', { p: [0.18, 2.38, 0], bevel: 0.02, ink: false });
  b.cyl(0.13, 0.12, 0.26, DARK, { p: [0.03, 2.66, 0], seg: 10 });
  b.cyl(0.21, 0.21, 0.03, DARK, { p: [0.03, 2.54, 0], seg: 12 });
  // His umbrella has ideas of its own.
  limb(b, [0.24, 2.3, 0.2], [0.04, 3.15, 0.08], 0.018, '#8a6a4a');
  b.dome(0.62, '#d8433f', { p: [0, 3, 0.06], r: [0.16, 0, 0.3], s: [1, 0.55, 1], seg: 8, flat: true });
}

/** [who, lane, speed over the ground, where they start]. */
const TRAFFIC = [
  { make: cab, z: -6.45, v: 11.2, x: 14 },
  { make: cab, z: 6.45, v: 10.6, x: -22 },
  { make: cab, z: -6.45, v: 11.2, x: -40 },
  { make: cab, z: 6.45, v: 10.6, x: 38 },
  { make: (b, bone) => courier(b, bone, '#c8e838', '#ff7a4a'), z: -7.55, v: 7.4, x: 4 },
  { make: gent, z: 7.5, v: 5.4, x: 9 },
  { make: (b, bone) => courier(b, bone, '#ff9ccc', '#46c0b0'), z: 7.55, v: 5.4, x: -52 },
  { make: gent, z: -7.5, v: 7.4, x: -46 },
];
const FAR = 64; // traffic comes and goes in the fog

function trafficLights(h, bone, kind) {
  if (kind === cab) {
    for (const s of [1, -1]) {
      h.lamp([2.35, 0.76, s * 0.62], 0.7, WARM, 0.8, { bone });
      h.lamp([-2.3, 0.76, s * 0.7], 0.42, '#ff4636', 0.8, { bone });
    }
    h.lamp([0.1, 1.84, 0], 0.7, '#ffae34', 0.6, { bone });
    h.pool([4.7, 0.04, 0], [2.9, 0, 0], [0, 0, 1], WARM, 0.55, { bone });
    h.pool([-3.1, 0.04, 0], [1.2, 0, 0], [0, 0, 0.8], '#ff4636', 0.45, { bone });
    return;
  }
  h.lamp([-0.7, 0.9, 0], 0.36, '#ff4636', 1, { bone, beat: 0.4 });
  h.lamp([0.66, 0.96, 0], 0.36, '#fff6d8', 0.9, { bone, beat: 0.9 });
}

// ------------------------------------------------------------------------------------------------

export class Fleet {
  /** `picture(name, place, scale)` and `stencil` put pictures on the two sheets; `cut` turns them into geometry. */
  constructor(kit, { picture, stencil, signs, stencils }) {
    const first = 3 + 6;
    this.puppet = new Puppet(first + TRAFFIC.length);
    this.group = this.puppet.group;
    this.bones = this.puppet.bones;
    const b = new Batch();
    const h = new Halos();
    BUSES.forEach((_, i) => {
      coach(b, i);
      busPictures(picture, i);
      busLights(h, i);
      busStencils(stencil, i);
    });
    this.traffic = TRAFFIC.map(({ make, z, v, x }, i) => {
      const bone = first + i;
      make(b, bone);
      trafficLights(h, bone, make);
      if (make === cab) for (const s of [1, -1]) picture('taxi', { p: [0.1 + s * 0.116, 1.82, 0], r: [0, (s * Math.PI) / 2, 0], glow: 1, bone }, 0.95);
      this.bones[bone].position.set(x, ROAD, z);
      return { bone: this.bones[bone], v: v - SPEED, z, phase: i * 1.7, wheels: make !== cab };
    });
    this.puppet.batch(kit, b, 0.02).receiveShadow = true;
    this.puppet.add(signs.geometry({ skin: true }), signs.material(kit, false));
    const letters = this.puppet.add(stencils.geometry({ skin: true }), stencils.material(kit, true));
    letters.renderOrder = 1;
    letters.receiveShadow = true;
    this.glow = haloMaterial();
    this.puppet.add(h.geometry({ skin: true }), this.glow).renderOrder = SCENERY;
    this.turn = 0;
  }

  update(time, dt, movers) {
    this.glow.uniforms.time.value = time;
    this.turn = (this.turn + (SPEED / WHEEL) * dt) % (Math.PI * 2);
    for (let i = 0; i < 3; i++) {
      const p = movers[BUSES[i].key].p;
      this.bones[i].position.set(p[0], p[1], p[2]);
      for (let k = 0; k < 2; k++) {
        const axle = this.bones[3 + i * 2 + k];
        axle.position.set(p[0] + AXLES[k], ROAD + WHEEL, p[2]);
        axle.rotation.z = -this.turn;
      }
    }
    for (const c of this.traffic) {
      const at = c.bone.position;
      at.x += c.v * dt;
      if (at.x < -FAR) at.x += FAR * 2;
      if (!c.wheels) continue;
      // Pedalling: down on one side, then the other.
      const s = Math.sin(time * 5 + c.phase);
      c.bone.rotation.x = s * 0.07;
      at.z = c.z + s * 0.05;
    }
  }
}
