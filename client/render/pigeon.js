// A knocked-out player comes back as a London pigeon in a tiny copy of what they had on their head and a scarf in their colour.
// Built like the fighters: one mesh and its outline, moved by a small table of bones.
import { HATS, clamp } from '../../shared/constants.js';
import { THREE } from './kit.js';
import { materials } from './fighter-paint.js';
import { colored, palette, sew, strip } from './fighter-looks.js';
import { Rig, hanger, hide, place, rigged, turn } from './fighter-rig.js';
import { hat } from './hats.js';
import { Cloth } from './tailor.js';

// Bones, and where they sit in the bind pose: feet at y = 0, facing +z, right side at -x.
// FOLD is a wing at rest; ARM and TIP are the two halves of the same wing spread out.
const B = { BODY: 0, NECK: 1, HEAD: 2, TAIL: 3, SCARF: 4, LEG: 5, FOLD: 7, ARM: 9, TIP: 11 };
const HOSTS = [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 9, 10];
const PLACE = [
  [0, 0.165, -0.01], [0, 0.25, 0.075], [0, 0.318, 0.098], [0, 0.15, -0.12], [0.03, 0.245, 0.02], [-0.034, 0.1, 0.005], [0.034, 0.1, 0.005],
  [-0.06, 0.2, 0.05], [0.06, 0.2, 0.05], [-0.055, 0.205, 0.02], [0.055, 0.205, 0.02], [-0.19, 0.205, 0.01], [0.19, 0.205, 0.01],
];
const attach = hanger(PLACE, HOSTS);

const FEATHERS = {
  grey: '#9aa3b8', greyLo: '#6d7590', greyHi: '#c3cad8', bar: '#33344a', tail: '#565d78', breast: '#8f7fa6', breastLo: '#7d8aa6', sheen: '#4fa08c', sheenLo: '#7b5b9c',
  crown: '#7d86a0', cere: '#f6f0e6', beak: '#4a4650', leg: '#ee6d6d', legLo: '#c94b57', iris: '#ff9a2e',
};
/** How much smaller than a person's the hat is, and where on the head it sits. */
const HAT = { size: 0.33, seat: 1.832, at: [0, 0.35, 0.094], tilt: -0.06 };
/** Where some of them have to sit differently, so that they do not cover the whole face. */
const FIT = {
  gaffer: { ...HAT, seat: 1.81, tilt: -0.2 },
  cap: { ...HAT, seat: 1.812, tilt: -0.16 },
  beanie: { ...HAT, seat: 1.812, tilt: -0.24 },
  helmet: { ...HAT, size: 0.35, seat: 1.805, at: [0, 0.35, 0.086], tilt: -0.22 },
  nan: { ...HAT, seat: 1.818, tilt: -0.16 },
};

const built = new Map(); // hat key -> cut
const DOWN = [Math.PI / 2, 0, 0];

function cut(key) {
  let made = built.get(key);
  if (made) return made;
  const c = new Cloth(0.8);
  // Body: lofted from tail to breast and tilted up. Its front is the belly.
  c.on(B.BODY, () => {
    c.group([0, 0.165, -0.01], [1.2, 0, 0], () => c.loft([
      [-0.165, 0.022, 0.016, 0.016], [-0.12, 0.05, 0.04, 0.034], [-0.05, 0.079, 0.072, 0.056], [0.02, 0.09, 0.084, 0.066], [0.075, 0.084, 0.076, 0.066], [0.115, 0.06, 0.052, 0.05], [0.135, 0.03, 0.026, 0.026],
    ], 'greyLo', { to: 'breast', seg: 14, ink: 0.009 }));
    // Trousers, as it were.
    for (const s of [-1, 1]) c.orb([0.034 * s, 0.112, 0.004], [0.03, 0.034, 0.034], 'greyLo', { seg: 8, ink: 0.007 });
  });
  c.loft([[0.19, 0.06, 0.05, 0.06], [0.225, 0.054, 0.05, 0.05], [0.27, 0.044, 0.044, 0.04], [0.31, 0.038]], 'sheenLo', { to: 'sheen', z: 0.075, seg: 12, bone: B.NECK, ink: 0.008 });
  // Scarf: a ring round the neck and two ends that fly behind.
  c.on(B.NECK, () => c.group([0, 0.236, 0.075], [0.16, 0, 0], () => {
    c.loft([[-0.02, 0.056], [-0.012, 0.066], [0.006, 0.068], [0.018, 0.058]], 'mainMid', { to: 'main', seg: 14, ink: 0.008 });
  }));
  c.on(B.SCARF, () => {
    c.orb([0.034, 0.24, 0.022], [0.02, 0.018, 0.016], 'main', { seg: 7, ink: 0.007 });
    c.sweep([[0.034, 0.238, 0.016, 0.012, 0.006], [0.044, 0.212, -0.02, 0.019, 0.006], [0.05, 0.176, -0.044, 0.022, 0.006]], 'mainLo', { to: 'main', seg: 6, face: [0.3, 0.5, -0.8], ink: 0.007 });
    c.sweep([[0.03, 0.24, 0.014, 0.012, 0.006], [0.018, 0.226, -0.03, 0.018, 0.006], [0.014, 0.2, -0.066, 0.02, 0.006]], 'mainMid', { to: 'mainHi', seg: 6, face: [0, 0.7, -0.7], ink: 0.007 });
  });
  head(c);
  c.group([0, 0.15, -0.12], [0.18, 0, 0], () => c.group(null, DOWN, () => c.loft([
    [-0.11, 0.046, 0.006, 0.006, 3], [-0.095, 0.05, 0.008, 0.008, 3], [-0.082, 0.049, 0.009, 0.009, 3], [0.0, 0.034, 0.016, 0.016, 2.6], [0.04, 0.03, 0.02, 0.02],
  ], 'bar', { to: 'grey', seg: 10, bone: B.TAIL, ink: 0.008 })));
  [-1, 1].forEach((s, k) => {
    legs(c, s, k);
    wings(c, s, k);
  });
  const own = c.bone.length;
  const lines = c.hull.bone.length;
  const fit = FIT[key] || HAT;
  if (TINY[key]) TINY[key](c);
  else c.group(fit.at, [fit.tilt, 0, 0], () => c.group([0, -fit.seat * fit.size, 0], null, () => hat(c, key), fit.size));
  // Hats are made for people: here every piece of one belongs to the bird's head.
  c.bone.fill(B.HEAD, own);
  c.hull.bone.fill(B.HEAD, lines);
  made = sew(c, PLACE);
  built.set(key, made);
  return made;
}

/** A ring round the bird's face, wide enough for eyes and beak: what the edge of a hood is sewn to. */
function rim(c, r, color, { to, size = 0.05, ink = 0.007, z = 0.112, n = 18, bump = 0 } = {}) {
  c.sweep(Array.from({ length: n + 1 }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return [Math.sin(a) * size, 0.322 + Math.cos(a) * size, z - Math.abs(Math.sin(a)) * 0.006 - Math.cos(a) * 0.012, r + (i % 2 ? bump : 0)];
  }), color, { to, seg: 6, ink, base: null, top: null });
}

const hood = (c, color, to) => {
  c.orb([0, 0.322, 0.076], [0.061, 0.064, 0.056], color, { to, seg: 13, ink: 0.009 });
  c.sweep([[0, 0.372, 0.058, 0.03], [0, 0.384, 0.036, 0.018], [0, 0.385, 0.018, 0.005]], to, { seg: 7, ink: 0.008 });
  c.loft([[0.262, 0.066, 0.06, 0.062], [0.285, 0.056, 0.05, 0.054], [0.305, 0.05]], color, { z: 0.074, seg: 12, ink: 0.008 });
};

/** What is pulled over a head or grows on it would not fit a bird, so these are cut for it. */
const TINY = {
  bally(c) {
    c.orb([0, 0.321, 0.084], [0.056, 0.055, 0.053], 'knit', { to: 'knitHi', seg: 14, ink: 0.009 });
    c.loft([[0.258, 0.05], [0.28, 0.048], [0.3, 0.044]], 'knitLo', { to: 'knit', z: 0.08, seg: 12, ink: 0.008 });
    c.sweep([[-0.03, 0.302, 0.136, 0.006], [0, 0.297, 0.146, 0.007], [0.03, 0.302, 0.136, 0.006]], 'knitLo', { seg: 5, ink: false });
  },
  hood(c) {
    hood(c, 'mainMid', 'main');
    rim(c, 0.0095, 'mainLo', { to: 'mainMid' });
    for (const s of [-1, 1]) c.sweep([[s * 0.02, 0.272, 0.118, 0.004], [s * 0.024, 0.24, 0.146, 0.004], [s * 0.024, 0.232, 0.148, 0.006]], 'cream', { seg: 5, ink: 0.005 });
  },
  parka(c) {
    hood(c, 'mainMid', 'main');
    const n = 15;
    rim(c, 0.012, 'pelt', { ink: 0.007 });
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const at = (r, z) => [Math.sin(a + r * 1.6) * (0.046 + r), 0.322 + Math.cos(a + r * 1.6) * (0.046 + r), 0.112 + z - Math.cos(a) * 0.012];
      const k = 0.7 + 0.5 * Math.abs(Math.sin(i * 7.3));
      c.sweep([[...at(-0.008, 0.008), 0.009, 0.006], [...at(0.012, 0.012), 0.0125, 0.007], [...at(0.036 * k, 0.002), 0.002]], i % 3 ? 'pelt' : 'peltLo', { to: 'peltHi', seg: 5, face: [0, 0, 1], ink: 0.006 });
    }
  },
  trim(c) {
    c.loft([[0.341, 0.049, 0.036, 0.052, 2.5], [0.355, 0.046, 0.038, 0.048, 2.6], [0.374, 0.037, 0.033, 0.039, 2.6], [0.381, 0.02]], 'hairLo', { to: 'hair', z: 0.092, seg: 13, ink: 0.008 });
    for (let i = 0; i < 7; i++) c.orb([Math.sin(i * 2.4) * 0.011 * Math.sqrt(i), 0.378 - i * 0.001, 0.09 + Math.cos(i * 2.4) * 0.011 * Math.sqrt(i)], [0.012, 0.008, 0.012], 'hair', { seg: 6, ink: 0.005 });
    // The chain hangs over the breast.
    const n = 14;
    c.sweep(Array.from({ length: n + 1 }, (_, i) => {
      const a = (i / n) * Math.PI * 2;
      return [Math.sin(a) * 0.074, 0.228 - 0.024 * Math.cos(a), 0.076 + Math.cos(a) * 0.072, 0.0055];
    }), 'brass', { to: 'brassHi', seg: 5, ink: 0.006, base: null, top: null });
    c.box(0.032, 0.032, 0.008, 'brass', { p: [0, 0.184, 0.151], to: 'brassHi', ink: 0.007, bevel: 0.003 });
  },
  hoops(c) {
    c.orb([0, 0.329, 0.078], [0.051, 0.05, 0.05], 'hairLo', { to: 'hair', seg: 13, ink: 0.008 });
    c.orb([0, 0.378, 0.068], [0.014, 0.007, 0.014], 'own', { seg: 8, ink: 0.006 });
    c.orb([0, 0.402, 0.066], [0.027, 0.024, 0.027], 'hairLo', { to: 'hair', seg: 10, ink: 0.008 });
    for (const s of [-1, 1]) {
      c.sweep(Array.from({ length: 13 }, (_, i) => [s * 0.057, 0.288 + Math.cos((i / 12) * Math.PI * 2) * 0.021, 0.086 + Math.sin((i / 12) * Math.PI * 2) * 0.021, 0.0042]), 'brass', { to: 'brassHi', seg: 5, ink: 0.0055, face: [1, 0, 0], base: null, top: null });
      for (const [x, y] of [[0.05, 0.344], [0.058, 0.336]]) c.sweep([[s * (x - 0.012), y, 0.133, 0.0035], [s * x, y + 0.004, 0.136, 0.0025], [s * (x + 0.008), y + 0.012, 0.137, 0.0008]], 'lash', { seg: 4, ink: false });
    }
  },
  // A pigeon in a pigeon mask: a second, smaller head on top of the first.
  pigeon(c) {
    c.loft([[0.348, 0.046, 0.042, 0.046], [0.36, 0.034, 0.032, 0.034], [0.378, 0.026], [0.396, 0.024]], 'plum', { to: 'gleam', z: 0.09, seg: 12, ink: 0.008 });
    c.orb([0, 0.414, 0.096], [0.031, 0.031, 0.034], 'bird', { to: 'birdHi', seg: 12, ink: 0.008 });
    c.sweep([[0, 0.41, 0.124, 0.011, 0.009], [0, 0.406, 0.14, 0.008, 0.007], [0, 0.398, 0.152, 0.002]], 'beak', { seg: 6, face: [0, 1, 0], ink: 0.005 });
    for (const s of [-1, 1]) {
      c.orb([s * 0.006, 0.417, 0.129], [0.007, 0.006, 0.007], 'white', { seg: 6, ink: 0.004 });
      c.group([s * 0.02, 0.423, 0.113], [0, 0.72 * s, 0], () => {
        c.orb([0, 0, 0], [0.013, 0.0135, 0.0095], 'iris', { seg: 8, ink: 0.0045, glow: 0.2 });
        c.orb([0, 0, 0.0055], [0.0062, 0.0068, 0.0052], 'pupil', { seg: 7, ink: false });
      });
    }
  },
};

function head(c) {
  c.on(B.HEAD, () => {
    c.orb([0, 0.318, 0.096], [0.05, 0.05, 0.054], 'sheen', { to: 'crown', seg: 13, ink: 0.009 });
    c.sweep([[0, 0.314, 0.14, 0.018, 0.015], [0, 0.31, 0.162, 0.013, 0.011], [0, 0.3, 0.185, 0.007, 0.007], [0, 0.29, 0.192, 0.003]], 'beak', { seg: 7, ink: 0.006, face: [0, 1, 0] });
    for (const s of [-1, 1]) {
      c.orb([0.008 * s, 0.324, 0.153], [0.011, 0.009, 0.013], 'cere', { seg: 7, ink: 0.004 });
      // Eyes on the sides of the head, but turned forwards enough to look at you.
      c.group([0.031 * s, 0.329, 0.121], [0, 0.72 * s, 0], () => {
        c.orb([0, 0, 0], [0.0215, 0.0225, 0.016], 'white', { seg: 10, ink: 0.005, glow: 0.15 });
        c.orb([-0.003 * s, 0, 0.0085], [0.0145, 0.0155, 0.0095], 'iris', { seg: 9, ink: false, glow: 0.2 });
        c.orb([-0.004 * s, 0, 0.0135], [0.0085, 0.0095, 0.0062], 'pupil', { seg: 8, ink: false });
        // A lid at half mast: seen it all.
        c.orb([0, 0.007, -0.001], [0.0235, 0.0185, 0.02], 'crown', { seg: 9, ink: 0.004, lat: [0.12, 1] });
      });
    }
  });
}

function legs(c, s, k) {
  const x = 0.034 * s;
  c.on(B.LEG + k, () => {
    c.sweep([[x, 0.1, 0.005, 0.0105], [x, 0.055, -0.006, 0.0095], [x, 0.012, 0.004, 0.0095]], 'leg', { seg: 6, ink: 0.006 });
    for (const [dx, dz] of [[-0.02, 0.045], [0.002, 0.052], [0.022, 0.043], [0.002, -0.028]]) c.sweep([[x, 0.011, 0.004, 0.01], [x + dx, 0.007, 0.004 + dz, 0.0065]], 'legLo', { to: 'leg', seg: 5, ink: 0.005 });
  });
}

function wings(c, s, k) {
  // Folded: a long shield against the flank, with the two dark bars of every pigeon in London.
  c.on(B.FOLD + k, () => c.group([0.083 * s, 0.18, -0.03], [1.2, 0, 0.1 * s], () => {
    c.loft([[-0.15, 0.006, 0.012, 0.012], [-0.12, 0.013, 0.026, 0.028], [-0.05, 0.019, 0.045, 0.045], [0.03, 0.02, 0.052, 0.05], [0.075, 0.015, 0.036, 0.036], [0.092, 0.006, 0.014, 0.014]], 'grey', { to: 'greyHi', seg: 10, ink: 0.008 });
    for (const [y, r] of [[-0.1, 0.034], [-0.052, 0.045]]) c.sweep([[0.012 * s, y + 0.012, -r, 0.0085, 0.006], [0.0205 * s, y, 0, 0.0105, 0.006], [0.012 * s, y + 0.014, r, 0.0085, 0.006]], 'bar', { seg: 5, ink: false, face: [s, 0, 0] });
  }));
  const X = (x) => x * s;
  const up = { face: [0, 1, 0], ink: 0.008 };
  c.on(B.ARM + k, () => {
    c.sweep([[X(0.03), 0.205, 0.015, 0.05, 0.016], [X(0.1), 0.207, 0.015, 0.064, 0.015], [X(0.195), 0.205, 0.01, 0.068, 0.012]], 'greyHi', { seg: 8, ...up });
    c.sweep([[X(0.04), 0.207, -0.032, 0.014, 0.009], [X(0.195), 0.205, -0.046, 0.016, 0.008]], 'bar', { seg: 5, ...up });
  });
  c.on(B.TIP + k, () => {
    c.sweep([[X(0.17), 0.205, 0.012, 0.06, 0.011], [X(0.24), 0.204, 0.004, 0.058, 0.01], [X(0.29), 0.203, -0.01, 0.044, 0.009]], 'grey', { seg: 8, ...up });
    // Finger feathers.
    for (const [z, x, r] of [[0.03, 0.375, 0.018], [0.0, 0.392, 0.019], [-0.032, 0.37, 0.018], [-0.06, 0.325, 0.017]]) c.sweep([[X(0.2), 0.203, z * 0.6, r, 0.007], [X(0.3), 0.203, z * 0.9 - 0.006, r, 0.007], [X(x), 0.204, z - 0.03, r * 0.5, 0.005]], 'bar', { seg: 5, ...up });
  });
}

export class BirdView {
  constructor(kit, bird) {
    const mats = materials(kit, 'red');
    const key = HATS[bird.hat % HATS.length].key;
    const made = cut(key);
    this.geometry = colored(made, { ...palette({ color: bird.color, skin: 0, team: bird.team ?? -1 }, key, false), ...FEATHERS });
    this.size = made.triangles;
    this.rig = new Rig(PLACE.length);
    this.sphere = new THREE.Sphere(new THREE.Vector3(), 0.6);
    this.group = new THREE.Group();
    const body = rigged(this.rig, this.sphere, this.geometry, mats.body);
    body.customDepthMaterial = mats.depth;
    body.castShadow = body.receiveShadow = true;
    this.group.add(body, rigged(this.rig, this.sphere, made.line, mats.line));
    this.p = [bird.p[0], bird.p[1], bird.p[2]];
    this.yaw = bird.yaw;
    this.speed = 0; // along the ground
    this.climb = 0;
    this.bank = 0;
    this.step = bird.pid * 0.37; // one unit is one stride
    this.beat = bird.pid * 1.7;
    this.fly = bird.air ? 1 : 0;
    this.glance = 0;
    this.trail = 0;
  }

  update(b, view) {
    const m = this.rig.boneMatrices;
    const dt = view.dt;
    const time = view.time + b.pid * 3.1;
    this.#motion(b, dt);
    const { fly } = this;
    const walk = clamp(this.speed / 0.5, 0, 1) * (1 - fly);

    // On the ground it nods and waddles; in the air it leans into climbs and turns.
    const stride = this.step % 1;
    const pitch = fly * clamp(0.3 - this.climb * 0.16, -0.5, 0.75);
    const roll = this.bank * fly + Math.sin(this.step * Math.PI * 2) * 0.07 * walk;
    const flapping = this.climb > -0.8 ? 1 : 0.35;
    const bob = fly * Math.sin(this.beat) * -0.014 * flapping + walk * 0.004 * Math.sin(this.step * Math.PI * 4);
    this.#stand(m, b, pitch, roll, bob);

    // The head stays where it is while the body walks on, then darts forwards.
    const nod = (stride * 2) % 1;
    const dart = (nod < 0.65 ? 0.5 - nod / 0.65 : (nod - 0.65) / 0.35 - 0.5) * 0.042 * walk;
    const idle = 1 - Math.max(walk, fly);
    const peek = Math.floor(time * 0.8);
    this.glance += ((Math.sin(peek * 12.9) * 0.9 * idle) - this.glance) * (1 - Math.exp(-dt * 26));
    const peck = idle && peek % 5 === 0 ? Math.max(0, Math.sin((time * 0.8 - peek) * Math.PI)) : 0;
    const level = -pitch * 0.75;
    attach(m, B.NECK, turn(level * 0.5 + peck * 0.55, this.glance * 0.3, -roll * 0.5), 0, -peck * 0.02, dart * 0.5 + peck * 0.02);
    attach(m, B.HEAD, turn(level + peck * 0.9, this.glance, -roll * 0.8), 0, -peck * 0.075, dart + peck * 0.075 + fly * 0.012);
    attach(m, B.TAIL, turn(-0.12 * fly + 0.05 * Math.sin(time * 5) * idle, 0, 0, 1 + fly * 0.5, 1, 1));
    const wind = clamp(this.speed * 0.16 + fly * 0.35, 0, 1.15);
    this.trail += (wind - this.trail) * (1 - Math.exp(-dt * 8));
    attach(m, B.SCARF, turn(this.trail + Math.sin(time * 17) * 0.12 * this.trail, 0.1 * Math.sin(time * 9) * this.trail, 0));

    const beat = Math.sin(this.beat);
    const lag = Math.sin(this.beat - 0.9);
    for (let k = 0; k < 2; k++) {
      const s = k ? 1 : -1;
      const swing = Math.sin((this.step + k * 0.5) * Math.PI * 2) * 0.6 * walk;
      attach(m, B.LEG + k, turn(swing + fly * 1.25, 0, 0), 0, fly * 0.012, 0);
      if (fly > 0.3) {
        hide(m, B.FOLD + k);
        attach(m, B.ARM + k, turn(0, 0, s * (0.18 + beat * 0.85 * flapping)));
        attach(m, B.TIP + k, turn(0, s * -0.12, s * (-0.12 + lag * 0.6 * flapping)));
      } else {
        attach(m, B.FOLD + k, turn(0, 0, s * fly * 1.2));
        hide(m, B.ARM + k);
        hide(m, B.TIP + k);
      }
    }
    this.rig.boneTexture.needsUpdate = true;
  }

  /** Works out from the positions alone how fast it goes, because that is all the network sends. */
  #motion(b, dt) {
    const dx = b.p[0] - this.p[0];
    const dy = b.p[1] - this.p[1];
    const dz = b.p[2] - this.p[2];
    this.p[0] = b.p[0];
    this.p[1] = b.p[1];
    this.p[2] = b.p[2];
    let da = b.yaw - this.yaw;
    da -= Math.round(da / (Math.PI * 2)) * Math.PI * 2;
    this.yaw = b.yaw;
    if (dt <= 0 || dx * dx + dy * dy + dz * dz > 1) return;
    const k = 1 - Math.exp(-dt * 10);
    this.speed += (Math.min(6, Math.hypot(dx, dz) / dt) - this.speed) * k;
    this.climb += (clamp(dy / dt, -5, 5) - this.climb) * k;
    this.bank += (clamp((-da / dt) * 0.2, -0.6, 0.6) - this.bank) * k * 0.5;
    this.fly += ((b.air ? 1 : 0) - this.fly) * (1 - Math.exp(-dt * 14));
    this.step += dt * clamp(this.speed * 5.5, 0, 5);
    this.beat += dt * (this.climb > -0.8 ? 27 + this.climb * 3 : 9);
  }

  #stand(m, b, pitch, roll, bob) {
    const sy = Math.sin(b.yaw / 2);
    const cy = Math.cos(b.yaw / 2);
    const sx = Math.sin(pitch / 2);
    const cx = Math.cos(pitch / 2);
    const sz = Math.sin(roll / 2);
    const cz = Math.cos(roll / 2);
    // Yaw, then pitch, then roll.
    const x = cy * sx * cz + sy * cx * sz;
    const y = sy * cx * cz - cy * sx * sz;
    const z = cy * cx * sz - sy * sx * cz;
    const w = cy * cx * cz + sy * sx * sz;
    const at = PLACE[B.BODY];
    place(m, B.BODY, x, y, z, w, b.p[0] + Math.sin(b.yaw) * at[2], b.p[1] + at[1] + bob, b.p[2] + Math.cos(b.yaw) * at[2]);
    this.sphere.center.set(b.p[0], b.p[1] + 0.2, b.p[2]);
  }

  dispose() {
    this.rig.dispose();
    strip(this.geometry);
  }
}
