// How somebody goes down. The dead and the beaten neither topple like a plank nor fly: strength leaves a body within half a second. The knees
// give first, forwards; the trunk folds to where the last blow pushed it, or over the wound; the head comes to rest last. Then they lie still.
// Somebody awake who is thrown off their feet tucks the chin in and rolls onto their back, not on over their head.
//
// It works through the muscles of the ragdoll (`muscle` in physics.js), and weakly: the ground, joints and other bodies still win. Nobody who
// stands is touched by it, so it says nothing about who gets that far.
import { PART, PART_COUNT, smooth } from './constants.js';

const { HEAD, CHEST, PELVIS, ARM_R, FORE_R, ARM_L, FORE_L, THIGH_R, SHIN_R, THIGH_L, SHIN_L } = PART;

const FADE = 0.62; // seconds until nothing is left
const DEG = Math.PI / 180;
/** For each part: how far it folds forwards and how far it falls to the side after that, and how strongly it is still held at the beginning. */
const FOLD = [];
FOLD[HEAD] = { fold: 62 * DEG, fall: 85 * DEG, hold: 170 };
FOLD[CHEST] = { fold: 48 * DEG, fall: 90 * DEG, hold: 150 };
FOLD[PELVIS] = { fold: 14 * DEG, fall: 78 * DEG, hold: 130 };
FOLD[ARM_R] = FOLD[ARM_L] = { fold: -22 * DEG, fall: 0, hold: 45 };
FOLD[FORE_R] = FOLD[FORE_L] = { fold: -70 * DEG, fall: 0, hold: 40 };
FOLD[THIGH_R] = FOLD[THIGH_L] = { fold: -72 * DEG, fall: 0, hold: 85 };
FOLD[SHIN_R] = FOLD[SHIN_L] = { fold: 80 * DEG, fall: 0, hold: 85 };

/** Strength begins to leave f. d: the way the last blow went, push: how much it moves somebody (0 = not at all). */
export function crumple(f, d, push) {
  const { f: ahead, r } = f.fr;
  f.sinking = 0;
  // Nobody balances on their knees: over to one side. Hit hard, they go where they are sent.
  const side = d[0] * r[0] + d[2] * r[2] < 0 ? -1 : 1;
  const k = Math.min(1, push / 5);
  const x = (ahead[0] * 0.15 + r[0] * side) * (1 - k) + d[0] * k;
  const z = (ahead[2] * 0.15 + r[2] * side) * (1 - k) + d[2] * k;
  const l = Math.hypot(x, z);
  f.falls[0] = l > 0.01 ? x / l : r[0];
  f.falls[1] = l > 0.01 ? z / l : r[2];
}

/** One step of it. Is there still some strength left? */
export function sink(f, dt) {
  if (f.sinking > FADE) return false;
  f.sinking += dt;
  const t = f.sinking;
  const over = t >= FADE;
  const tone = over ? 0 : 1 - smooth(t / FADE);
  const give = smooth(t / 0.26);
  const { f: ahead } = f.fr;
  // Sent backwards nobody folds over first: they sit down and roll onto their back.
  const back = Math.max(0, -(f.falls[0] * ahead[0] + f.falls[1] * ahead[2]));
  const topple = smooth((t - 0.2 * (1 - back)) / 0.3);
  const cy = Math.cos(f.yaw / 2);
  const sy = Math.sin(f.yaw / 2);
  // Once the knees are down the legs slide out from under them, or they would lie there folded up like a chair.
  const out = 1 - smooth((t - 0.22) / 0.28);
  for (let i = 0; i < PART_COUNT; i++) {
    if (f.isOff(i)) continue;
    const b = f.parts[i];
    const { fold, fall, hold } = FOLD[i];
    // They sink before they drop.
    b.gravity = over ? 1 : 0.3 + 0.7 * smooth(t / 0.4);
    b.power = tone;
    if (over) {
      if (!f.alive && f.joints[i]) f.joints[i].limp = 3; // the dead lie still
      continue;
    }
    // The way they face, tipped forwards...
    const a = (fold * give * (fall > 0 ? 1 - 0.8 * back : i >= THIGH_R ? 0.3 + 0.7 * out : 1)) / 2;
    let s = Math.sin(a);
    let c = Math.cos(a);
    let ax = ahead[2] * s;
    let az = -ahead[0] * s;
    const x = ax * cy - az * sy;
    const y = c * sy;
    const z = az * cy + ax * sy;
    const w = c * cy;
    // ...and then over.
    const o = (fall * topple) / 2;
    s = Math.sin(o);
    c = Math.cos(o);
    ax = f.falls[1] * s;
    az = -f.falls[0] * s;
    b.tx = c * x + ax * w - az * y;
    b.ty = c * y + az * x - ax * z;
    b.tz = c * z + az * w + ax * y;
    b.tw = c * w - ax * x - az * z;
    b.sx = b.sy = b.sz = 0;
    b.omega = 15;
    b.zeta = 1;
    b.torque = hold;
  }
  return !over;
}

/** What stays down of somebody awake who lands on their back, and how far beyond level it may go: the trunk, and knees that would fly over it. */
const DOWN = [[CHEST, -0.02], [PELVIS, -0.02], [THIGH_R, -0.4], [THIGH_L, -0.4]];

/** Awake and off their feet: whoever goes over backwards stays on their back. */
export function brace(f, dt) {
  for (const [i, level] of DOWN) {
    if (f.isOff(i)) continue;
    const b = f.parts[i];
    const uy = 1 - 2 * (b.qx * b.qx + b.qz * b.qz);
    if (uy > level) continue;
    // Which way is it back up?
    const ux = 2 * (b.qx * b.qy - b.qz * b.qw);
    const uz = 2 * (b.qy * b.qz + b.qx * b.qw);
    const l = Math.hypot(ux, uz);
    if (l < 0.05) continue;
    const x = -uz / l;
    const z = ux / l;
    const add = (2 + 6 * (level - uy) - (b.wx * x + b.wz * z)) * Math.min(1, 45 * dt);
    if (add <= 0) continue;
    b.wx += x * add;
    b.wz += z * add;
  }
}
