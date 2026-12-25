// How people walk about when nobody is about to hit them. A step has a phase: 0 when that foot comes down, up to 1 when it comes down
// again. From the phase and the speed follow the places of hips, shoulders, arms and feet. Pure functions: what has to be
// remembered from one moment to the next is in fighter.js.
//
// The numbers come from how people really go: faster means longer steps rather than quicker ones, the hips are highest over the leg
// that carries, the shoulders turn against the hips and the arms swing against the legs; in a run both feet leave the ground.
import { TAU, clamp, lerp, smooth } from './constants.js';
import { FOREARM, UPPER_ARM } from './rig.js';

/**
 * stroll, jog: m/s with the stick half way and all the way. turns: with the stick moved this little one turns round on the spot, walks: from
 * here on one goes. styles: the ways of walking there are, 0 = like everybody.
 */
export const GAIT = { stroll: 1.7, jog: 5.4, turns: 0.03, walks: 0.15, styles: 5 };

/** m/s for a stick pushed this far. The stroll has a wide place on it, so that a thumb finds it. */
export function paceOf(m) {
  if (m < GAIT.walks) return 0;
  if (m < 0.4) return lerp(0.8, GAIT.stroll, (m - GAIT.walks) / (0.4 - GAIT.walks));
  return lerp(GAIT.stroll, GAIT.jog, smooth((m - 0.62) / 0.33));
}

/** 0 = walking, 1 = running. */
export const runs = (v) => smooth((v - 2.1) / 1.2);
/** Metres that two steps cover. At the usual paces they take a whole number of ticks (52 and 40), so that a recorded walk can be played round and round. */
export const strideOf = (v) => 0.496216 + 0.574775 * v;
/** Metres that the body moves on while one foot stands, and the share of a step for which it does. */
const stands = (v) => Math.min(0.64 * strideOf(v), lerp(0.84, 0.78, runs(v)));
export const dutyOf = (v) => stands(v) / strideOf(v);
/** How far in front of the hips a foot comes down, and how far from the middle. */
export const frontOf = (v) => stands(v) * lerp(0.426, 0.34, runs(v));
export const besideOf = (v) => lerp(0.075, 0.045, runs(v));

/** How far up the heel is while the foot still stands on its ball, in radians: it leaves the ground first. */
export function heelOf(phase, v) {
  const d = dutyOf(v);
  const r = runs(v);
  const from = d * lerp(0.73, 0.455, r);
  const u = clamp((phase - from) / (d - from), 0, 1);
  return lerp(Math.min(1, v / 1.5), 0.6, r) * u * u;
}

/**
 * A foot in the air: fills in [share of the way, metres above it, metres to the outside]. s: 0 when it left the ground, 1 when it comes down.
 * It leaves in a hurry, or the hips would run away from it, and is still on its way when it comes down: with these numbers the knee
 * bends and straightens as real ones do, and never comes to a stop against its own end. time: the share of the usual time it has, for a foot
 * that starts late does not come down any faster for it.
 */
export function swingOf(s, v, out, time = 1) {
  const r = runs(v);
  const top = lerp(0.018 + 0.03 * v, 0.3, r);
  const at = lerp(0.358, 0.43, r);
  const t = 1 - s;
  out[0] = s * t * t * time * lerp(0.88, 0.55, r) + s * s * (3 - 2 * s) - s * s * t * time * lerp(0.34, 0.37, r);
  out[1] = top * (s < at ? Math.sin((s / at) * Math.PI * 0.5) : 1 - smooth((s - at) / (1 - at)));
  out[2] = lerp(0.022, 0.012, r) * Math.sin(s * Math.PI);
  return out;
}

/** What `carriage` fills in. */
export const newCarriage = () => ({ high: 0.98, side: 0, hips: 0, list: 0, twist: 0, tilt: 0, bend: 0 });

/**
 * Hips and trunk. phase: of the right foot, v: m/s, go: 0 standing to 1 on one's way, style: 0 to 4.
 *   high, side        the middle of the hips above the ground, and how far it sways to the right (m)
 *   hips, twist       how far hips and shoulders are turned, the right side forwards (radians)
 *   list, tilt        how much higher the right hip is; how far the shoulders lean to the left
 *   bend              how far the trunk leans forwards
 */
export function carriage(out, phase, v, go, style) {
  const r = runs(v);
  const a = phase * TAU;
  const wave = (lag) => Math.cos(a - lag * TAU); // 1 when the right foot is `lag` of a step on its way
  const twice = (lag) => Math.cos(2 * (a - lag * TAU));
  const w = Math.min(1, v / GAIT.stroll);
  // Walking one goes over the leg that stands as over a stilt; running one sinks into it and flies out of it.
  out.high = lerp(0.988 - 0.0165 * v, 0.95, r) + lerp(0.0195 * w * w * twice(0.255), -0.021 * twice(0.107), r);
  out.side = lerp(0.021, 0.006, r) * go * wave(0.3);
  out.hips = lerp(0.085 * w, 0.12, r) * go * wave(0);
  out.list = lerp(0.055 * w, 0.05, r) * go * wave(0.2);
  out.twist = -lerp(0.1 * w, 0.2, r) * go * wave(0.02);
  out.tilt = -lerp(0.022, 0.03, r) * go * wave(0.28);
  out.bend = lerp(0.03 + 0.012 * v, 0.05 + 0.025 * v, r) + 0.02 * r * twice(0.1);
  if (style > 0) {
    // Presence: they dip into every other step, and the shoulders roll after it. Running leaves little time for that.
    const k = (style / 4) * go * (1 - 0.65 * r);
    const dip = 0.5 + 0.5 * wave(0.17);
    out.high -= 0.05 * k * dip;
    out.side += 0.02 * k * wave(0.27);
    out.list -= 0.045 * k * wave(0.17);
    out.twist += 0.13 * k * wave(0.42);
    out.tilt -= 0.115 * k * wave(0.24);
    out.hips += 0.03 * k * wave(0.95);
    out.bend -= 0.06 * k;
  }
  return out;
}

/** What `armOf` fills in: where the hand is, seen from its shoulder, and where the elbow points: [forwards, outwards, up]. */
export const newArm = () => ({ h: [0, 0, 0], e: [0, 0, 0] });

/**
 * An arm that hangs and swings. phase: of the foot on its own side, wide: is it the arm that swings wider when somebody walks with style?
 * idle: -1 to 1, a small movement of their own for those who stand.
 */
export function armOf(out, phase, v, go, style, wide, idle) {
  const r = runs(v);
  const w = Math.min(1.15, v / GAIT.stroll);
  const k = (style / 4) * go * (1 - 0.6 * r);
  const front = -Math.cos((phase - 0.03) * TAU) * go; // 1 = all the way forwards
  let swing = lerp(-0.06 * w * go + 0.33 * w * front, -0.3 + 0.62 * front, r) + 0.02 * idle;
  let elbow = lerp(0.2 + w * go * (0.07 + 0.12 * front), 1.52 + 0.16 * front, r) + 0.03 * idle;
  let away = lerp(0.075, 0.19, r);
  let inside = lerp(0.15 + 0.1 * front, 0.42 + 0.22 * front, r);
  if (wide) {
    swing *= 1 + 0.45 * k;
    away += k * (0.075 - 0.05 * front);
    inside += 0.3 * k * Math.max(0, front);
  } else {
    swing = lerp(swing, swing * 0.7 + 0.06, k);
    elbow += 0.42 * k;
    inside += 0.2 * k;
  }
  const st = Math.sin(swing);
  const ct = Math.cos(swing);
  const sa = Math.sin(away);
  const ca = Math.cos(away);
  const si = Math.sin(inside);
  const ci = Math.cos(inside);
  const se = Math.sin(elbow);
  const ce = Math.cos(elbow);
  // The upper arm, the way the elbow bends (forwards, turned a little towards the middle), and the forearm that follows from both.
  const uf = st * ca;
  const uo = sa;
  const uu = -ct * ca;
  const bf = ct * ci + st * sa * si;
  const bo = -ca * si;
  const bu = st * ci - ct * sa * si;
  out.h[0] = uf * UPPER_ARM + (uf * ce + bf * se) * FOREARM;
  out.h[1] = uo * UPPER_ARM + (uo * ce + bo * se) * FOREARM;
  out.h[2] = uu * UPPER_ARM + (uu * ce + bu * se) * FOREARM;
  out.e[0] = -bf;
  out.e[1] = -bo;
  out.e[2] = -bu;
  return out;
}

/**
 * What somebody does who only stands there, added to `carriage`: weight: on which leg it is, 1 = the right one. That hip goes out and up, the
 * shoulders go against it, the other knee gives. still: 1 standing to 0 on their way, time: of their own, for the breath.
 */
export function poise(b, weight, still, time, style) {
  const k = weight * still;
  b.side += 0.045 * k;
  b.list += 0.085 * k;
  b.tilt -= (0.045 + 0.01 * style) * k;
  b.hips -= 0.08 * k;
  b.twist += 0.05 * k;
  b.bend += (0.012 * Math.sin(time * 1.55) - 0.025 - 0.012 * style) * still;
}

const SHIFT = 8.5; // seconds until the weight goes to the other leg
const LOOK = 3.1; // and until they look somewhere else
/** A number from 0 to below n that looks like chance and is none: it follows from who somebody is and how late it is. */
const pick = (a, b, n) => {
  const x = (a * 7919 + (b + 1000) * 104729) % 9973;
  return ((x * x + a * 373 + b * 5 + 5000) % 9967) % n; // squared, or neighbours would do the same one after the other
};

/** On which leg somebody stands: 1 = the right, -1 = the left, less = nearly on both. */
export function weightAt(id, time) {
  const t = time / SHIFT + id * 0.37;
  const n = Math.floor(t);
  const at = (i) => (pick(id, i, 5) === 0 ? 0.35 : 1) * ((i + id) % 2 === 0 ? 1 : -1);
  return lerp(at(n - 1), at(n), smooth(((t - n) * SHIFT) / 1.1));
}

/** Where somebody who stands about looks: radians to the left of straight ahead. */
export function gazeAt(id, time) {
  const n = Math.floor(time / LOOK + id * 0.61);
  const what = pick(id + 3, n, 9);
  return what < 4 ? 0 : (what - 6) * 0.36 + (what === 6 ? 0.18 : 0);
}

/** What `blocks` and `meets` fill in. */
export const newBlock = () => ({ from: 0, to: 0, t: 0, nx: 0, nz: 0 });

// The point of a box, seen from above, that is nearest to x, z: how far it is in the box's own directions, and how far altogether.
const SEEN = { px: 0, pz: 0, vx: 0, vz: 0, d: 0 };
function sees(b, x, z) {
  const rx = x - b.c[0];
  const rz = z - b.c[2];
  SEEN.px = rx * b.ax[0] + rz * b.ax[2];
  SEEN.pz = rx * b.az[0] + rz * b.az[2];
  SEEN.vx = clamp(SEEN.px, -b.h[0], b.h[0]) - SEEN.px;
  SEEN.vz = clamp(SEEN.pz, -b.h[2], b.h[2]) - SEEN.pz;
  SEEN.d = Math.hypot(SEEN.vx, SEEN.vz);
  return SEEN;
}

/** How far a box is from x, z, seen from above, and the place of it that is nearest: 0 = one stands on it. */
export function awayFrom(b, x, z, at) {
  const { vx, vz, d } = sees(b, x, z);
  at[0] = x + b.ax[0] * vx + b.az[0] * vz;
  at[1] = z + b.ax[2] * vx + b.az[2] * vz;
  return d;
}

/**
 * In which directions is this box in the way of somebody of radius r who stands at x, z and looks as far as `far`? Fills in from and to: radians
 * that one would have to turn away from the direction ux, uz, counted like every yaw. false = in none. All that is seen of a box with round edges of radius r
 * within a circle is one piece, so its ends are where the way just touches an edge, or where the box leaves the circle.
 */
export function blocks(out, b, x, z, ux, uz, r, far) {
  const { px, pz, vx, vz, d } = sees(b, x, z);
  if (d < 0.001 || d - r >= far) return false;
  const a = b.h[0];
  const c = b.h[2];
  const nx = vx / d; // towards the nearest point
  const nz = vz / d;
  let lo = 0;
  let hi = 0;
  const seen = (qx, qz, half) => {
    const w = Math.atan2(qz * nx - qx * nz, qx * nx + qz * nz);
    lo = Math.min(lo, w - half);
    hi = Math.max(hi, w + half);
  };
  if (d <= r) {
    // Touching it: everything that does not lead away from it.
    hi = Math.PI / 2;
    lo = -hi;
  } else {
    for (let i = 0; i < 4; i++) {
      const qx = (i < 2 ? a : -a) - px;
      const qz = (i % 2 === 0 ? c : -c) - pz;
      const l2 = qx * qx + qz * qz;
      const l = Math.sqrt(l2);
      if (l2 - r * r <= far * far) seen(qx, qz, Math.asin(Math.min(1, r / l)));
      else if (l - r < far) seen(qx, qz, Math.acos((l2 + far * far - r * r) / (2 * l * far)));
      // Its sides, r further out, where the circle cuts them.
      const flat = i < 2 ? (i === 0 ? a + r : -a - r) - px : (i === 2 ? c + r : -c - r) - pz;
      if (Math.abs(flat) >= far) continue;
      const w = Math.sqrt(far * far - flat * flat);
      if (i < 2) {
        if (Math.abs(pz + w) <= c) seen(flat, w, 0);
        if (Math.abs(pz - w) <= c) seen(flat, -w, 0);
      } else {
        if (Math.abs(px + w) <= a) seen(w, flat, 0);
        if (Math.abs(px - w) <= a) seen(-w, flat, 0);
      }
    }
  }
  // From the box's own directions to those of the one who walks.
  const wx = b.ax[0] * nx + b.az[0] * nz;
  const wz = b.ax[2] * nx + b.az[2] * nz;
  const mid = Math.atan2(uz * wx - ux * wz, ux * wx + uz * wz);
  const turned = b.ax[0] * b.az[2] - b.ax[2] * b.az[0]; // seen from above its own left may be our right
  out.from = mid + (turned > 0 ? -hi : lo);
  out.to = mid + (turned > 0 ? -lo : hi);
  return true;
}

/**
 * How far can somebody of radius r go from x, z in the direction ux, uz until they touch this box? Fills in t (metres) and the direction nx, nz in which
 * it pushes them back. false = they miss it.
 */
export function meets(out, b, x, z, ux, uz, r) {
  const { px, pz, vx, vz, d } = sees(b, x, z);
  if (d < 0.001) return false;
  let t = 0;
  let nx = -vx / d;
  let nz = -vz / d;
  if (d > r) {
    const dx = ux * b.ax[0] + uz * b.ax[2];
    const dz = ux * b.az[0] + uz * b.az[2];
    let t1 = 99;
    for (let i = 0; i < 2; i++) {
      const p = i === 0 ? px : pz;
      const v = i === 0 ? dx : dz;
      const h = (i === 0 ? b.h[0] : b.h[2]) + r;
      if (Math.abs(v) < 1e-6) {
        if (Math.abs(p) >= h) return false;
        continue;
      }
      const s = v > 0 ? 1 : -1;
      const near = (-s * h - p) / v;
      t1 = Math.min(t1, (s * h - p) / v);
      if (near > t) {
        t = near;
        nx = i === 0 ? -s : 0;
        nz = i === 0 ? 0 : -s;
      }
    }
    if (t >= t1) return false;
    const qx = px + dx * t;
    const qz = pz + dz * t;
    if (Math.abs(qx) > b.h[0] && Math.abs(qz) > b.h[2]) {
      // At a corner, and that is round for them.
      const cx = px - (qx > 0 ? b.h[0] : -b.h[0]);
      const cz = pz - (qz > 0 ? b.h[2] : -b.h[2]);
      const along = cx * dx + cz * dz;
      const w = along * along - (cx * cx + cz * cz - r * r);
      if (w < 0 || -along - Math.sqrt(w) < 0) return false;
      t = -along - Math.sqrt(w);
      nx = (cx + dx * t) / r;
      nz = (cz + dz * t) / r;
    }
  }
  out.t = t;
  out.nx = b.ax[0] * nx + b.az[0] * nz;
  out.nz = b.ax[2] * nx + b.az[2] * nz;
  return true;
}

/**
 * What a fighter needs of all this, by two names: a module in Luau has room for 200 at its top, and shared/fighter.js is not far from that. WALLS also has
 * the notes taken while somebody looks where they are going: here: where they are, there: the nearest place of a box, things: the boxes around them,
 * closed: the directions that are shut (radians, from and to), block: the box they are looking at.
 */
export const WALLS = { awayFrom, blocks, meets, here: [0, 0], there: [0, 0], things: [], closed: [], block: newBlock() };
export const WALK = { armOf, besideOf, carriage, dutyOf, frontOf, gazeAt, heelOf, newArm, newCarriage, paceOf, poise, runs, strideOf, swingOf, weightAt };
