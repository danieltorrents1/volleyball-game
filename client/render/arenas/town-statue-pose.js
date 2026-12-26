// How the bronze in the market stands: chin up, with the weapon they are known for. Only sums, at the origin and looking along +z,
// so that on Roblox the same figure can be posed the same way with the joints of its rig.
import { PART, PARTS, PART_COUNT } from '../../../shared/constants.js';
import { NO_KIT } from '../../../shared/gear.js';
import { add, mad, norm, qMul, qRot, qX, qY, qZ, qZY } from '../../../shared/math3.js';
import { elbowPole, limitHold, makeFrame, makeHold } from '../../../shared/pose.js';
import { FOREARM, SHIN, THIGH, UPPER_ARM, fk, limb, onPart } from '../../../shared/rig.js';
import { WEAPON_LIST } from '../../../shared/weapons.js';

const put = (arr, i, v) => { for (let k = 0; k < v.length; k++) arr[i * v.length + k] = v[k]; }; // Luau has no `set`

/**
 * What is done with the weapon. `planted`: its tip on the ground before the feet, both hands on it (at: how far along it from its
 * grip each hand holds). `cane`: one hand, beside the foot. `staff`: upright beside the shoulder. All others are held up to the sky.
 */
const HOW = { sword: { planted: [0.02, -0.12] }, axe: { planted: [-0.24, -0.35] }, umbrella: { cane: true }, pike: { staff: true } };

/** Somebody standing there for good. held: { w, hat, color, skin, kit, outfit }, see `statue` in docs/STREETS.md. */
export function hero({ w, hat, color, skin, kit, outfit }) {
  const weapon = WEAPON_LIST[w] || WEAPON_LIST[0];
  const how = HOW[weapon.key] || {};
  const fr = makeFrame(0);
  const { f, r } = fr;
  const up = [0, 1, 0];
  const pos = new Float32Array(PART_COUNT * 3);
  const rot = new Float32Array(PART_COUNT * 4);
  for (let i = 0; i < PART_COUNT; i++) rot[i * 4 + 3] = 1;
  // As tall as the legs are long, unless the hands have to reach something that stands on the ground.
  const HIP = how.planted ? 0.935 : how.cane ? 0.915 : 0.962;
  // The weight is on the right leg, the chest turned a little away from the raised arm.
  const twist = how.planted ? 0 : 0.16;
  put(pos, PART.PELVIS, [0.015, HIP, 0]);
  put(rot, PART.PELVIS, qMul(qY(-0.08), qZ(how.planted ? 0 : -0.03)));
  put(rot, PART.CHEST, qMul(qY(twist), qMul(qX(-0.05), qZ(how.planted ? 0 : 0.05))));
  put(rot, PART.HEAD, qMul(qY(how.planted ? 0.18 : -0.2), qX(-0.09)));
  fk(pos, rot);

  const shoulder = (side) => onPart(pos, rot, PART.CHEST, PARTS[side > 0 ? PART.ARM_R : PART.ARM_L].fromParent);
  const S = shoulder(1);
  const hold = makeHold();
  let slide = weapon.grip || 0;
  const from = (p) => [p[0] - S[0], p[1] - S[1], p[2] - S[2]];
  let pole = elbowPole(fr, 1, [0, 0, 0]);
  if (how.planted) {
    slide = how.planted[0];
    hold.h = from([0, weapon.tip - slide + 0.004, 0.24]);
    [hold.z, hold.y] = [[0, -1, 0], [-1, 0, 0]];
    pole = norm(add(mad([0, 0, 0], r, 0.8), [0, -0.1, -0.5]));
  } else if (how.cane) {
    hold.h = from(mad(mad([0, weapon.tip + 0.004, 0], r, 0.36), f, 0.13));
    [hold.z, hold.y] = [[0, -1, 0], [0, 0, -1]];
  } else if (how.staff) {
    hold.h = from(mad(mad([0, slide - weapon.butt + 0.004 + 0.36, 0], r, 0.44), f, 0.16));
    slide += 0.36;
    [hold.z, hold.y] = [up, [0, 0, -1]];
  } else {
    hold.h = mad(mad(mad([0, 0, 0], up, 0.5), r, 0.23), f, 0.07);
    hold.z = norm(mad(mad(up, r, 0.16), f, 0.2));
    hold.y = [0, 0, -1];
    pole = norm([r[0] * 0.9, -0.2, -0.45]);
  }
  limitHold(hold);
  const hand = add(S, hold.h);
  const wq = qZY(hold.z, hold.y);
  const wp = add(hand, qRot(wq, [0, 0, -slide]));
  const [qa, qb] = [[0, 0, 0, 1], [0, 0, 0, 1]];
  limb(S, hand, UPPER_ARM, FOREARM, pole, -1, qa, qb);
  put(rot, PART.ARM_R, qa);
  put(rot, PART.FORE_R, qb);
  // The other fist on the hip, if it is not needed.
  const SL = shoulder(-1);
  const other = how.planted ? add(wp, qRot(wq, [0, 0, how.planted[1]])) : mad(mad([0, HIP + 0.13, 0], r, -0.235), f, 0.045);
  limb(SL, other, UPPER_ARM, FOREARM, norm(add(mad([0, 0, 0], r, how.planted ? -0.8 : -1), [0, how.planted ? -0.1 : 0.12, how.planted ? -0.5 : -0.42])), -1, qa, qb);
  put(rot, PART.ARM_L, qa);
  put(rot, PART.FORE_L, qb);
  for (const [thigh, shin, side, x, z, out] of [[PART.THIGH_R, PART.SHIN_R, 1, 0.14, -0.05, 0.2], [PART.THIGH_L, PART.SHIN_L, -1, 0.17, 0.13, 0.45]]) {
    const hip = onPart(pos, rot, PART.PELVIS, PARTS[thigh].fromParent);
    limb(hip, mad(mad([0, 0.075, 0], r, side * x), f, z), THIGH, SHIN, norm(mad(f, r, side * out)), 1, qa, qb);
    put(rot, thigh, qa);
    put(rot, shin, qb);
  }
  fk(pos, rot);
  return {
    id: 0, color, hat, skin, team: -1, kit: kit || NO_KIT, worn: NO_KIT, outfit, hyped: 0, wounds: 0, mended: 0, gush: 0, pos, rot, off: 0, hurt: new Float32Array(PART_COUNT), blood: 100, stamina: 100, charge: 0,
    w: weapon.id, wp, wq, slide, hand: 1, ammo: 0, fuel: 1, alive: true, down: false, stun: false, guard: 0, strike: false, dash: false, protect: false, happy: true, dead: 0, look: [-0.9, 2.1, 5],
  };
}

/** What is under their feet, as figure() asks for it. */
export const FLOOR = { boxes: [{ c: [0, -1, 0], h: [9, 1, 9], r: 20, ax: [1, 0, 0], ay: [0, 1, 0], az: [0, 0, 1] }] };
