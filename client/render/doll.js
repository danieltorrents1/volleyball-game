// The body under the costume: which bone moves what, and the limbs, hands, trainers and stumps that every
// character shares. All measurements are in the bind pose (see PARTS): feet at y = 0, facing +z,
// the right side of the body at -x. Shapes stay close to the physics capsules, because those are what hits.
import { ANKLE, HAND, PARTS } from '../../shared/constants.js';
import { Form } from './tailor.js';

/** Bones 0 to 10 are the body parts themselves. The rest are extras that the FighterView poses. */
export const BONE = {
  HEAD: 0, CHEST: 1, PELVIS: 2, ARM: 3, FORE: 4, THIGH: 7, SHIN: 8,
  HAND: 11, // palm and back of the hand: right, left
  FIST: 13, // fingers closed round something
  OPEN: 15, // fingers spread
  FOOT: 17,
  EYE: 19, // pupils
  LID: 21, // upper eyelids
  BAG: 23, // both lower eyelids
  BROW: 24,
  DIZZY: 26, // spirals
  CROSS: 28, // both eyes crossed out
  MOUTH: 29, // one bone per mouth, see faces.js
  HAT: 37,
  TIE: 38, // what hangs from a chain
  // 39 to 41 are free
  JOINT: 42, // the ball that fills each joint, hidden when it is cut: one per part, 0 to 10
  STUMP: 53, // the wound on the severed part's side of the cut, one per part
  SOCKET: 64, // the wound on the side of the parent, one per part
  COLLAR: 75, // a stiff collar: turns with the neck, and stays on the shoulders without a head
  // 76 is free
  BAND: 77, // bandages: neck, chest, belly, right and left arm, right and left leg (as REGION)
  SPLINT: 84, // right and left forearm, right and left shin
};
export const BONES = 88;

const at = (i) => PARTS[i].pos;

/** Heads are drawn at natural size and then blown up from the chin: a comic lives on its faces. */
const HEAD_SCALE = 1.12;
const CHIN = 1.556;
export function bigHead(c, fn) {
  c.group([0, CHIN, 0], null, () => c.group([0, -CHIN, 0], null, fn), HEAD_SCALE);
}
const enlarged = ([x, y, z]) => [x * HEAD_SCALE, CHIN + (y - CHIN) * HEAD_SCALE, z * HEAD_SCALE];
export const EYES = { x: 0.053, y: 1.73, z: 0.123, r: 0.052, squash: 0.9 };

/** Where each bone sits in the bind pose. */
export const ORIGIN = (() => {
  const o = Array.from({ length: BONES }, () => [0, 0, 0]);
  PARTS.forEach((p, i) => {
    o[i] = p.pos;
    o[BONE.JOINT + i] = o[BONE.STUMP + i] = o[BONE.SOCKET + i] = p.joint;
  });
  [4, 6].forEach((i, k) => {
    const hand = [at(i)[0], at(i)[1] + HAND[1], at(i)[2]];
    o[BONE.HAND + k] = o[BONE.FIST + k] = o[BONE.OPEN + k] = hand;
  });
  [8, 10].forEach((i, k) => {
    o[BONE.FOOT + k] = [at(i)[0], at(i)[1] + ANKLE[1], at(i)[2]];
  });
  [-1, 1].forEach((s, k) => {
    o[BONE.EYE + k] = o[BONE.LID + k] = o[BONE.DIZZY + k] = enlarged([EYES.x * s, EYES.y, EYES.z]);
    o[BONE.BROW + k] = enlarged([EYES.x * s * 1.1, 1.788, 0.16]);
  });
  o[BONE.BAG] = enlarged([0, EYES.y, EYES.z]);
  o[BONE.CROSS] = enlarged([0, EYES.y, EYES.z + 0.05]);
  for (let i = BONE.MOUTH; i < BONE.HAT; i++) o[i] = enlarged([0, 1.612, 0.15]);
  o[BONE.HAT] = enlarged([0, 1.79, 0]);
  o[BONE.COLLAR] = PARTS[0].joint;
  [0, 1, 2, 3, 5, 7, 9].forEach((p, i) => (o[BONE.BAND + i] = i ? PARTS[p].pos : PARTS[0].joint));
  [4, 6, 8, 10].forEach((p, i) => (o[BONE.SPLINT + i] = PARTS[p].pos));
  o[BONE.TIE] = [0, 1.45, 0.11];
  return o;
})();

/** 1 within `reach` of height y, fading out: hides the ink where two parts of a limb flow into each other. */
const near = (y0, reach = 0.035) => (x, y) => Math.max(0, Math.min(1, 1.5 - Math.abs(y - y0) / reach));
const either = (f, g) => (x, y, z) => Math.max(f(x, y, z), g(x, y, z));

export const FORMS = {
  upperArm: new Form([[1.128, 0.05], [1.15, 0.058], [1.22, 0.062], [1.31, 0.066, 0.069], [1.385, 0.067, 0.071], [1.425, 0.056, 0.06], [1.444, 0.036, 0.04]], { x: -0.235 }),
  foreArm: new Form([[0.9, 0.054], [0.96, 0.057], [1.04, 0.062, 0.064], [1.1, 0.063, 0.065], [1.14, 0.057], [1.155, 0.045]], { x: -0.235 }),
  thigh: new Form([[0.482, 0.058], [0.51, 0.068, 0.072], [0.6, 0.077, 0.084, 0.079], [0.72, 0.088, 0.094, 0.092], [0.85, 0.098, 0.1, 0.104], [0.93, 0.09, 0.092, 0.1], [0.97, 0.06, 0.064, 0.07]], { x: -0.1 }),
  shin: new Form([[0.092, 0.069, 0.077, 0.07], [0.15, 0.063, 0.067, 0.066], [0.28, 0.066, 0.063, 0.076], [0.37, 0.069, 0.066, 0.081], [0.45, 0.066, 0.07, 0.072], [0.49, 0.059, 0.063, 0.061], [0.506, 0.044]], { x: -0.1 }),
  seat: new Form([[0.838, 0.08, 0.07, 0.075, 2.4], [0.862, 0.135, 0.105, 0.115, 2.5], [0.91, 0.16, 0.12, 0.13, 2.5], [0.98, 0.165, 0.124, 0.132, 2.5], [1.05, 0.157, 0.118, 0.122, 2.4], [1.12, 0.13, 0.095, 0.1]]),
};

const JOGGER = new Form([[0.218, 0.056, 0.058, 0.06], [0.232, 0.074, 0.077, 0.079], [0.262, 0.0805, 0.0815, 0.088], [0.32, 0.076, 0.075, 0.087], [0.39, 0.072, 0.07, 0.083], [0.45, 0.067, 0.071, 0.073], [0.49, 0.059, 0.063, 0.061], [0.506, 0.044]], { x: -0.1 });

/**
 * Joggers: loose above a ribbed cuff, with a sock showing. slim: leggings, which end at the ankle.
 * The shade runs on from the thigh to the shin, so that the knee does not show as a step.
 */
export function joggers(c, { cloth = 'jogHi', mid = 'jog', low = 'jog', cuff = 'jogLo', sock = 'white', slim = false, seg = 12 } = {}) {
  c.on(BONE.PELVIS, () => c.loft(FORMS.seat, mid, { to: cloth, seg: 16, wear: [1.1, 0.15], hush: near(1.12, 0.05) }));
  const shin = slim ? FORMS.shin : JOGGER;
  c.both((side) => {
    const k = side > 0 ? 0 : 2;
    c.loft(FORMS.thigh, mid, { to: cloth, seg, bone: BONE.THIGH + k, wear: [0.93, 0.095], hush: either(near(0.49), near(0.96, 0.05)) });
    c.orb([-0.1, 0.5, 0.004], [0.066, 0.066, 0.07], mid, { seg: 10, bone: BONE.JOINT + 8 + k, ink: 0.009 });
    c.orb([-0.1, 0.93, 0], [0.093, 0.09, 0.098], cloth, { seg: 9, bone: BONE.JOINT + 7 + k });
    c.loft(shin, low, { to: mid, seg, base: 'flat', bone: BONE.SHIN + k, wear: [0.5, 0.074], hush: near(0.52) });
    c.on(BONE.SHIN + k, () => {
      if (cuff) c.loft([[0.186, 0.052, 0.054, 0.056], [0.192, 0.0585, 0.0605, 0.0625], [0.228, 0.0595, 0.0615, 0.0635], [0.238, 0.052]], cuff, { x: -0.1, seg, ink: 0.008 });
      if (sock) c.loft([[0.085, 0.05, 0.052, 0.056], [0.2, 0.051, 0.053, 0.055]], sock, { x: -0.1, seg: 10, base: null, top: null, ink: 0.009 });
    });
  });
}

/** Chunky trainers: a sole of bubbles, a mudguard, a padded tongue and collar, laces. */
export function trainers(c, { upper = 'shoe', shine = 'shoeHi', guard = 'shoeLo', flash = 'own', sole = 'bubble', lace = 'white' } = {}) {
  c.both((side) => {
    c.on(BONE.FOOT + (side > 0 ? 0 : 1), () => {
      c.group([-0.1, 0.052, 0.004], [Math.PI / 2, 0, 0], () => {
        c.loft([[-0.088, 0.04, 0.02, 0.05, 2.5], [-0.07, 0.056, 0.024, 0.088, 2.6], [-0.015, 0.06, 0.024, 0.094, 2.5], [0.045, 0.058, 0.024, 0.068, 2.4], [0.1, 0.064, 0.024, 0.045, 2.5], [0.16, 0.061, 0.024, 0.038, 2.5], [0.19, 0.042, 0.02, 0.022, 2.3]], upper, { to: shine, seg: 11, ink: 0.013 });
        c.loft([[0.105, 0.0675, 0.02, 0.036, 2.6], [0.16, 0.0655, 0.02, 0.037, 2.6], [0.194, 0.046, 0.018, 0.022, 2.3]], guard, { seg: 11, base: 'flat', ink: 0.008 });
        c.loft([[-0.094, 0.036, 0.02, 0.06, 2.4], [-0.08, 0.056, 0.02, 0.075, 2.5], [-0.045, 0.0645, 0.02, 0.05, 2.5]], flash, { seg: 11, top: 'flat', ink: 0.008 });
      });
      // The tongue, and laces across it.
      c.sweep([[-0.1, 0.1, 0.118, 0.03, 0.01], [-0.1, 0.128, 0.072, 0.034, 0.013], [-0.1, 0.148, 0.062, 0.03, 0.011]], guard, { to: shine, seg: 7, face: [0, 0.6, 0.8], ink: 0.008 });
      for (const [y, z] of [[0.119, 0.108], [0.137, 0.085]]) c.sweep([[-0.138, y - 0.02, z - 0.008, 0.0065], [-0.1, y + 0.004, z + 0.002, 0.0065], [-0.062, y - 0.02, z - 0.008, 0.0065]], lace, { seg: 4, ink: false });
      // The sole: a ring of bubbles round the edge.
      const n = c.sides(13) * 2;
      const ring = (y, r, b) => Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2 - Math.PI;
        const s = Math.sin(a);
        const k = r + (i % 2 ? b : -b);
        const z = Math.cos(a);
        const waist = 1 - 0.09 * Math.max(0, 1 - Math.abs(z + 0.1) * 2.2);
        return [-0.1 + Math.sign(s) * Math.abs(s) ** 0.75 * (0.066 * waist + k), y, 0.054 + Math.sign(z) * Math.abs(z) ** 0.85 * (0.146 + k)];
      }).flat();
      c.grid([ring(0, -0.005, 0.002), ring(0.014, 0.005, 0.0055), ring(0.04, 0.004, 0.005), ring(0.055, -0.006, 0.001)], 'bubbleLo', { to: sole, closed: true, base: 'flat', top: 'flat', ink: 0.013 });
    });
  });
}

/** Coat sleeves, one tube for each half of the arm and a ball at the shoulder and the elbow. */
export function sleeves(c, { cloth = 'main', low = 'mainMid', cuff = 'mainLo', shirt = 'cream', seg = 12, pad = 1, deep = 0.05, tubes = true } = {}) {
  c.both((side) => {
    const k = side > 0 ? 0 : 2;
    if (tubes) c.loft(FORMS.upperArm, cloth, { seg, bone: BONE.ARM + k, wear: [1.43, 0.072], hush: either(near(1.13), near(1.45, 0.06)) });
    c.orb([-0.224, 1.404, 0], [0.074 * pad, 0.066 * pad, 0.076 * pad], cloth, { seg: 12, bone: BONE.JOINT + 3 + k });
    c.orb([-0.235, 1.14, -0.002], [0.057, 0.057, 0.061], cloth, { seg: 10, bone: BONE.JOINT + 4 + k, ink: 0.009 });
    if (tubes) c.loft(FORMS.foreArm, low, { to: cloth, seg, base: 'flat', bone: BONE.FORE + k, wear: [1.14, 0.06], hush: near(1.16) });
    c.on(BONE.FORE + k, () => {
      if (cuff) c.band(FORMS.foreArm, 0.899, 0.899 + deep, 0.009, cuff, { seg });
      if (shirt) c.loft([[0.874, 0.0475], [0.905, 0.0475]], shirt, { x: -0.235, seg: 10, base: 'flat', top: null, ink: 0.008 });
    });
  });
}

/** Hands: a palm with two sets of fingers, closed and spread, of which one is shown at a time. */
export function hands(c, { skin = 'skin', low = 'skinLo', palm = skin, palmLo = low, wrist = palm } = {}) {
  c.both((side) => {
    const k = side > 0 ? 0 : 1;
    c.loft([[0.855, 0.033, 0.035], [0.9, 0.033, 0.035]], wrist, { x: -0.235, seg: 8, ink: 0.01, top: null, bone: BONE.FORE + k * 2 });
    c.group([-0.235, 0.835, 0], null, () => {
      c.loft([[-0.05, 0.026, 0.036, 0.036, 3, 0, -0.012], [-0.034, 0.037, 0.047, 0.047, 3, 0, -0.01], [0.008, 0.04, 0.05, 0.05, 3, 0, -0.007], [0.038, 0.034, 0.04, 0.038, 2.6, 0, -0.002], [0.052, 0.024, 0.027, 0.027, 2.4]], palmLo, { to: palm, seg: 10, ink: 0.013, bone: BONE.HAND + k });
      [0.036, 0.0125, -0.011, -0.034].forEach((z, i) => {
        const r = [0.0145, 0.0155, 0.015, 0.0135][i];
        c.sweep([[-0.037, -0.022, z, r], [-0.032, -0.056, z, r * 1.08], [0.012, -0.066, z, r * 1.05], [0.032, -0.03, z * 0.97, r * 0.9]], low, { to: skin, seg: 5, bone: BONE.FIST + k });
      });
      c.sweep([[0.01, 0.028, 0.036, 0.017], [0.036, 0.004, 0.056, 0.0185], [0.041, -0.036, 0.044, 0.013]], skin, { seg: 6, bone: BONE.FIST + k });
      [0.034, 0.0115, -0.011, -0.033].forEach((z, i) => {
        const r = [0.015, 0.0155, 0.015, 0.0135][i];
        const long = [0.116, 0.126, 0.12, 0.104][i];
        c.sweep([[-0.022, -0.03, z, r], [-0.017, -0.03 - long * 0.42, z * 1.28, r * 1.05], [0.002, -0.026 - long * 0.92, z * 1.62, r * 0.74]], low, { to: skin, seg: 5, bone: BONE.OPEN + k });
      });
      c.sweep([[0.006, 0.026, 0.03, 0.017], [0.02, 0.0, 0.074, 0.0185], [0.024, -0.034, 0.102, 0.012]], skin, { seg: 6, bone: BONE.OPEN + k });
    }, 1.16);
  });
}

/** A clean comic cut: ragged cloth round a slice of meat and bone, or round a burst of cotton wool. */
function wound(c, bone, p, dir, r, cloth, { stub = 0.012, sock = 0.03, stuffed = false } = {}) {
  const turn = { up: [0, 0, 0], down: [Math.PI, 0, 0], out: [0, 0, Math.PI / 2] }[dir];
  c.on(bone, () => c.group(p, turn, () => {
    if (stuffed) {
      c.loft([[-sock, r * 1.02], [stub, r * 0.98]], 'fleshLo', { seg: 10, top: 'round', base: null, ink: 0.01 });
      for (const [x, y, z, k] of [[0, 0.5, 0, 0.62], [0.5, 0.2, 0.25, 0.5], [-0.42, 0.24, 0.34, 0.48], [0.06, 0.2, -0.52, 0.52], [-0.4, 0.12, -0.3, 0.42]]) c.orb([x * r, stub + y * r, z * r], k * r, 'fleshLo', { to: 'flesh', seg: 7, ink: 0.009 });
    } else {
      c.loft([[-sock, r * 1.02], [stub, r * 1.03]], 'fleshLo', { seg: 14, top: 'flat', base: null, ink: 0.012 });
      c.loft([[stub, r * 0.86], [stub + 0.005, r * 0.78]], 'flesh', { seg: 12, ink: false, base: null, top: 'round' });
      c.loft([[stub, r * 0.36], [stub + 0.024, r * 0.34], [stub + 0.034, r * 0.22]], 'boneLo', { to: 'bone', seg: 8, base: null, ink: 0.008 });
      c.loft([[stub + 0.034, r * 0.14], [stub + 0.0355, r * 0.1]], 'fleshLo', { seg: 6, base: null, ink: false });
    }
    // Torn cloth: a collar whose upper edge zigzags.
    const n = 16;
    const ring = (rad, y, jag) => Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2;
      const j = (i % 2 ? 1 : -0.5) * jag * (1 + 0.4 * Math.sin(i * 2.4));
      return [Math.sin(a) * (rad + j * 0.35), y + j, Math.cos(a) * (rad + j * 0.35)];
    }).flat();
    c.grid([ring(r * 1.02, -sock, 0), ring(r * 1.16, stub - 0.012, 0), ring(r * 1.2, stub + 0.004, 0.014), ring(r * 1.06, stub - 0.002, 0.009)], cloth, { closed: true, ink: 0.01 });
  }));
}

/** Both sides of every possible cut. They stay hidden until the part comes off. */
export function stumps(c, { sleeve = 'mainMid', trouser = 'jogLo', stuffed = false } = {}) {
  c.both((side) => {
    const k = side > 0 ? 0 : 2;
    const x = -0.235;
    const s = { stuffed };
    wound(c, BONE.STUMP + 3 + k, [x, 1.432, 0], 'up', 0.07, sleeve, s);
    wound(c, BONE.SOCKET + 3 + k, [-0.186, 1.415, 0], 'out', 0.07, sleeve, { ...s, sock: 0.05 });
    wound(c, BONE.STUMP + 4 + k, [x, 1.14, 0], 'up', 0.058, sleeve, s);
    wound(c, BONE.SOCKET + 4 + k, [x, 1.14, 0], 'down', 0.058, sleeve, s);
    wound(c, BONE.STUMP + 7 + k, [-0.1, 0.945, 0], 'up', 0.09, trouser, s);
    wound(c, BONE.SOCKET + 7 + k, [-0.1, 0.865, 0], 'down', 0.09, trouser, { ...s, sock: 0.05 });
    wound(c, BONE.STUMP + 8 + k, [-0.1, 0.5, 0], 'up', 0.066, trouser, s);
    wound(c, BONE.SOCKET + 8 + k, [-0.1, 0.5, 0], 'down', 0.066, trouser, s);
  });
  // The neck.
  c.on(BONE.STUMP, () => c.loft([[1.52, 0.064], [1.58, 0.066]], 'skinLo', { seg: 12, base: null, ink: 0.012 }));
  wound(c, BONE.STUMP, [0, 1.52, 0], 'down', 0.06, 'skinLo', { stub: 0.006, sock: 0.02, stuffed });
  wound(c, BONE.SOCKET, [0, 1.53, 0], 'up', 0.06, 'skinLo', { stub: 0.012, sock: 0.06, stuffed });
}
