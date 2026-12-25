// The tailor's doll: what armour, bandages and the hats of the birds are cut on. Measures are metres, with the arms and legs
// hanging straight down (see PARTS): feet at y = 0, facing +z, the right side of the body at -x. The people themselves are
// files (client/assets/people): how much wider or narrower than the doll each of them is says `fit` in their file.
import { ANKLE, HAND, PARTS } from '../../shared/constants.js';
import { Form } from './tailor.js';

/** Bones 0 to 10 are the physical parts themselves. */
export const BONE = {
  HEAD: 0, CHEST: 1, PELVIS: 2, ARM: 3, FORE: 4, THIGH: 7, SHIN: 8, // the left limbs follow two later
  FIST: 11, // right, left
  FOOT: 13,
  COLLAR: 15, // turns with the neck, and stays on the shoulders without a head
  JOINT: 16, // what sits on a joint: one per part, 0 to 10
  BAND: 27, // bandages: neck, chest, belly, right and left arm, right and left leg (as REGION)
  SPLINT: 34, // right and left forearm, right and left shin
};
export const BONES = 38;

/** Where each bone sits on the doll. */
export const ORIGIN = (() => {
  const o = Array.from({ length: BONES }, () => [0, 0, 0]);
  const at = (i, y = 0) => [PARTS[i].pos[0], PARTS[i].pos[1] + y, PARTS[i].pos[2]];
  PARTS.forEach((p, i) => {
    o[i] = p.pos;
    o[BONE.JOINT + i] = p.joint;
  });
  [4, 6].forEach((i, k) => (o[BONE.FIST + k] = at(i, HAND[1])));
  [8, 10].forEach((i, k) => (o[BONE.FOOT + k] = at(i, ANKLE[1])));
  o[BONE.COLLAR] = PARTS[0].joint;
  [0, 1, 2, 3, 5, 7, 9].forEach((p, i) => (o[BONE.BAND + i] = i ? PARTS[p].pos : PARTS[0].joint));
  [4, 6, 8, 10].forEach((p, i) => (o[BONE.SPLINT + i] = PARTS[p].pos));
  return o;
})();

/** Heads are drawn at natural size and then blown up from the chin: from far away one sees nothing but the head. */
const HEAD_SCALE = 1.12;
const CHIN = 1.556;
export function bigHead(c, fn) {
  c.group([0, CHIN, 0], null, () => c.group([0, -CHIN, 0], null, fn), HEAD_SCALE);
}

/** The body without clothes. Limbs are the right ones. */
export const FORMS = {
  chest: new Form([[1.015, 0.08, 0.065, 0.065, 2.2], [1.045, 0.134, 0.106, 0.106, 2.3], [1.09, 0.153, 0.121, 0.119, 2.4], [1.16, 0.167, 0.137, 0.131, 2.5], [1.25, 0.187, 0.154, 0.146, 2.6], [1.33, 0.2, 0.157, 0.151, 2.6], [1.39, 0.207, 0.147, 0.147, 2.5], [1.43, 0.203, 0.124, 0.133, 2.4], [1.46, 0.166, 0.1, 0.112, 2.2], [1.485, 0.1, 0.078, 0.09, 2]]),
  hips: new Form([[0.88, 0.196, 0.152, 0.16, 2.5], [0.96, 0.187, 0.147, 0.151, 2.5], [1.04, 0.174, 0.138, 0.138, 2.5], [1.1, 0.161, 0.127, 0.125, 2.4], [1.145, 0.143, 0.108, 0.11, 2.3]]),
  upperArm: new Form([[1.128, 0.05], [1.15, 0.058], [1.22, 0.062], [1.31, 0.066, 0.069], [1.385, 0.067, 0.071], [1.425, 0.056, 0.06], [1.444, 0.036, 0.04]], { x: -0.235 }),
  foreArm: new Form([[0.9, 0.054], [0.96, 0.057], [1.04, 0.062, 0.064], [1.1, 0.063, 0.065], [1.14, 0.057], [1.155, 0.045]], { x: -0.235 }),
  thigh: new Form([[0.482, 0.058], [0.51, 0.068, 0.072], [0.6, 0.077, 0.084, 0.079], [0.72, 0.088, 0.094, 0.092], [0.85, 0.098, 0.1, 0.104], [0.93, 0.09, 0.092, 0.1], [0.97, 0.06, 0.064, 0.07]], { x: -0.1 }),
  shin: new Form([[0.092, 0.069, 0.077, 0.07], [0.15, 0.063, 0.067, 0.066], [0.28, 0.066, 0.063, 0.076], [0.37, 0.069, 0.066, 0.081], [0.45, 0.066, 0.07, 0.072], [0.49, 0.059, 0.063, 0.061], [0.506, 0.044]], { x: -0.1 }),
};

/** How far the thickest coat stands off the body, off the arms and off the legs: armour is cut to go over that. */
export const COAT = 0.035;
export const SLEEVE = 0.02;
export const TROUSER = 0.016;

/** Where people are measured for it: [form, coat, from, to, the middle of the limb, how deep half of it is]. */
export const SIZES = {
  chest: [FORMS.chest, COAT, 1.12, 1.36, 0, 0.185],
  hips: [FORMS.hips, COAT, 0.93, 1.09, 0, 0.18],
  arm: [FORMS.upperArm, SLEEVE, 1.17, 1.38, -0.235, 0.087],
  fore: [FORMS.foreArm, SLEEVE, 0.92, 1.1, -0.235, 0.082],
  thigh: [FORMS.thigh, TROUSER, 0.55, 0.8, -0.1, 0.105],
  shin: [FORMS.shin, TROUSER, 0.12, 0.45, -0.1, 0.085],
};
