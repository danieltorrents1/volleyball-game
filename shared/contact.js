// What a blow looks like. The simulation says who is hit, where, how hard, and where everybody is a moment later. It is quick:
// from one picture to the next a bat goes half a metre, through whatever it meets. This file shows what happens in between:
//
//   the stand    the weapon stops where it touches (or as deep as it goes) and both people stand for two to five pictures
//   the wave     the part that is hit gives way first, then its neighbours, then the whole person
//   the answer   the head whips round, the belly folds, knees give, a broken bone bends, a free hand goes to the wound
//
// It only changes the picture: nobody is hit, slowed or moved by it. Whatever can be aimed at stays within FAR and BEND of where it
// can be hit; only an arm that has just struck, and a hand on a wound while nobody attacks, go further, and are back in time.
//
// Pure arithmetic on what a snapshot tells (the fighters of the view) and on the events of this frame: the same input gives the
// same picture, on the page and on Roblox. What has to be remembered is in the state of newContact(). No garbage once it runs.
//
// Order of work in a frame, all of it in `contact` at the end: remember the truth, take in the events, put the bodies up (body), then the
// weapons with the arms behind them (strike), then the hands that have nothing to do (nurse).
import { ANKLE, HAND, PART, PART_COUNT, PARTS, clamp, smooth } from './constants.js';
import { WOUND } from './injury.js';
import { BONES, BUTT, CUT, KICK, ONE, SAW, SOLE, STAB, STOP, broken, copy, earlier, fighterOf, newPerson, personOf, remember, thickOf, tipOf, told } from './landing.js';
import { cross, dot, len, mad, mix, norm, qConj, qFromTo, qMix, qMul, qRot, qRotInv, set, setQ, sub } from './math3.js';
import { FOREARM, SHIN, THIGH, UPPER_ARM, fk, onPart, partQ } from './rig.js';
import {
  A, ARMS, B, C, D, FRONT, HALF, LEGS, LIMBS, LONG, N, NEAR, P0, P1, POS, Q, R, S0, S1, SKIN, UP, X, Y, Z, about, airTo, apart, between, entryOf, far1, limb,
  nearest, newPlace, onPlace, place, putQ, swell, turnPart, wide,
} from './touch.js';
import { WEAPON_LIST } from './weapons.js';
import { BRUISE, leave, newMarks } from './wounds.js';

const DEG = Math.PI / 180;
const { HEAD, CHEST, PELVIS, ARM_R, FORE_R, ARM_L, FORE_L, THIGH_R, SHIN_R, THIGH_L, SHIN_L } = PART;

/** The furthest that a part is drawn from where it can be hit, in metres, and how far a trunk or a limb is turned. */
export const FAR = 0.12;
export const BEND = 25 * DEG;

export const newContact = () => ({ frame: 0, people: [] });

// ---------------------------------------------------------------- the body

const LEAN = [0, 0, 0];
const FOLD = [0, 0, 0]; // turns are added up as vectors: the axis, as long as the angle
const TIP = [0, 0, 0];
const TILT = [0, 0, 0];
const WHIP = [0, 0, 0]; // the head on its neck, in its own space: nod, turn, tilt
const DENT = [[0, 0, 0], [0, 0, 0]]; // how far each hand is driven off
const KNEE = [[0, 0, 0], [0, 0, 0]]; // and where each knee gives way to
const GOAL = [0, 0, 0];

/** Adds the turn that tips something upright towards v. */
const tip = (sum, v, angle) => set(sum, sum[0] + v[2] * angle, sum[1], sum[2] - v[0] * angle);

/** What all that has hit them lately does to their trunk. */
function wave(p, f) {
  set(LEAN, 0, 0, 0);
  set(FOLD, 0, 0, 0);
  set(TIP, 0, 0, 0);
  set(TILT, 0, 0, 0);
  set(WHIP, 0, 0, 0);
  for (let k = 0; k < 2; k++) {
    set(DENT[k], 0, 0, 0);
    set(KNEE[k], 0, 0, 0);
  }
  const { feel } = p;
  feel.dazed = 0;
  feel.shut = 0;
  feel.shrug = 0;
  let drop = 0;
  let sawn = 0;
  for (const b of p.blows) {
    if (b.t > 1.6) continue;
    if (b.kind === 'saw') {
      // It bites again and again: as long as it does they are pulled about and strain away from it.
      const bites = swell(b.t, 0.07, 0.13, 0.35);
      if (bites > sawn) {
        sawn = bites;
        const flat = Math.hypot(b.d[0], b.d[2]) || 1;
        set(GOAL, b.d[0] / flat, 0, b.d[2] / flat);
      }
    }
    const { t, d, force, part, kind } = b;
    const flat = Math.hypot(d[0], d[2]) || 1;
    set(A, d[0] / flat, 0, d[2] / flat);
    set(B, -A[0], 0, -A[2]); // where it came from
    const sharp = kind === 'cut' || kind === 'saw';
    const load = kind === 'shot' ? clamp((b.load - 2) / 3, 0, 1) : 0; // a whole load of shot is something else than one bullet
    // Everybody: eyes shut, head down, shoulders up.
    feel.shut = Math.max(feel.shut, swell(t - 0.015, 0.03, 0.14, 0.2) * (0.6 + force * 0.4));
    feel.shrug = Math.max(feel.shrug, swell(t - 0.05, 0.06, 0.12, 0.4) * Math.min(1, 0.35 + force * 0.6));
    if (part === HEAD && (!b.neck || kind === 'punch' || kind === 'blunt' || kind === 'kick')) {
      partQ(p.base.rot, HEAD, R);
      qRotInv(R, d, C);
      const hard = force * (kind === 'blunt' ? 1.3 : sharp ? 0.45 : kind === 'stab' ? 0.4 : kind === 'shot' ? 0.6 : kind === 'butt' ? 0.8 : 1);
      const e = swell(t, 0.1, 0.05 + hard * 0.08, 0.42 + hard * 0.12);
      const chin = b.p[2] < -0.07 ? -0.5 : 1; // hit behind the ear it turns the other way
      WHIP[0] += clamp(C[2] * 30 - Math.max(0, C[1]) * 34 - Math.min(0, C[1]) * 20, -38, 34) * DEG * hard * e;
      WHIP[1] += clamp(C[0] * 66 * hard, -76, 76) * chin * DEG * e;
      WHIP[2] += clamp(-C[0] * 17 * hard, -24, 24) * DEG * e;
      // The far shoulder follows, then the knees know about it.
      const later = swell(t - 0.055, 0.1, 0.08, 0.4);
      if (hard > 0.7) feel.dazed = Math.max(feel.dazed, swell(t - 0.05, 0.1, 0.3 + 0.3 * hard, 0.6)); // it takes a while to find the other one again
      FOLD[1] += clamp(C[0] * 17 * hard, -22, 22) * DEG * later;
      tip(FOLD, A, 7 * DEG * hard * later);
      drop += Math.min(0.1, 0.075 * hard) * swell(t - 0.06, 0.12, 0.14, 0.45);
      mad(LEAN, A, 0.02 * hard * later, LEAN);
      continue;
    }
    if (part === CHEST || part === PELVIS || b.neck) {
      const belly = part === PELVIS;
      partQ(p.base.rot, CHEST, R);
      qRotInv(R, d, C);
      const front = -C[2]; // 1 = straight from the front
      const slow = kind === 'stab' || kind === 'shot';
      let e = slow ? 0.45 * swell(t - 0.02, 0.07, 0.1, 0.3) + 0.55 * swell(t - 0.08, 0.16, belly ? 0.35 : 0.12, 0.55) : swell(t - 0.01, 0.075, 0.06, 0.4);
      e += (swell(t - 0.01, 0.09, 0.75, 0.7) - e) * load;
      const much = (belly ? (slow ? 21 : sharp ? 11 : 17) : b.neck ? 6 : slow ? (kind === 'shot' ? 10 : 7) : sharp ? 8 : kind === 'punch' ? 10 : 14) + load * (belly ? 14 : 9);
      tip(FOLD, B, much * DEG * Math.min(1.15, 0.45 + force * 0.6) * e);
      mad(LEAN, A, (belly ? 0.1 + 0.03 * load : kind === 'blunt' || kind === 'kick' ? 0.045 : 0.03) * Math.min(1.1, 0.4 + force * 0.65) * e, LEAN);
      // The head stays behind and looks at it.
      const late = swell(t, 0.05, 0.03, 0.13);
      tip(TILT, B, 11 * DEG * force * late);
      if (front > -0.3) WHIP[0] += (belly ? 15 : 9) * DEG * Math.min(1, 0.4 + force * 0.6) * swell(t - 0.09, 0.14, 0.25, 0.5);
      else WHIP[0] -= 16 * DEG * swell(t - 0.02, 0.08, 0.1, 0.4);
      // Hit beside the middle, the trunk turns with it.
      FOLD[1] += clamp((b.p[2] * C[0] - b.p[0] * C[2]) * 90, -11, 11) * DEG * force * swell(t - 0.01, 0.07, 0.06, 0.35);
      // The knees go soft, and with them the arms.
      if (belly) drop += (0.045 * Math.min(1, 0.5 + force * 0.5) + 0.06 * load) * e;
      else drop += (0.02 * force + 0.04 * load) * e;
      if (belly && !p.busy) for (let n = 0; n < 2; n++) DENT[n][1] -= (0.05 + 0.05 * load) * Math.min(1, force) * e;
      continue;
    }
    if (part >= THIGH_R) {
      const right = part === THIGH_R || part === SHIN_R ? 1 : -1;
      const shot = kind === 'shot'; // while a blade is in it the leg cannot get away
      const e = swell(t - 0.035, 0.1, shot ? 0.32 : 0.2, 0.5) * Math.min(1.2, 0.35 + force * 0.8);
      drop += (kind === 'blunt' ? 0.1 : shot ? 0.088 : 0.075) * e;
      // The hip on that side sinks, the shoulders stay over the good leg.
      partQ(p.base.rot, PELVIS, R);
      qRot(R, FRONT, C);
      tip(FOLD, C, (shot ? 14 : 9) * DEG * e);
      mad(TIP, C, right * 8 * DEG * e, TIP);
      mad(FOLD, C, -right * 5 * DEG * e, FOLD);
      WHIP[0] += 12 * DEG * swell(t - 0.09, 0.14, 0.25, 0.5);
      mad(LEAN, A, 0.025 * e, LEAN);
      const leg = right > 0 ? 0 : 1;
      mad(KNEE[leg], A, (shot ? 1 : kind === 'stab' ? 0.5 : 1.3) * Math.min(1.2, force) * swell(t, 0.06, 0.08, 0.45), KNEE[leg]);
      continue;
    }
    // An arm: the shoulder is pulled along, then snatched away.
    const right = part === ARM_R || part === FORE_R ? 1 : -1;
    partQ(p.base.rot, CHEST, R);
    qRotInv(R, d, C);
    const e = swell(t - 0.02, 0.06, 0.03, 0.22) * Math.min(1.2, 0.4 + force * 0.6);
    const upper = part === ARM_R || part === ARM_L;
    const arm = right > 0 ? 0 : 1;
    // It goes with what hits it, a blade as well, and comes back when that has gone.
    const gives = (upper ? 0.045 : kind === 'blunt' ? 0.11 : kind === 'cut' ? 0.095 : 0.06) * Math.min(1, (kind === 'blunt' ? 0.65 : 0.45) + force * 0.6);
    mad(DENT[arm], d, gives * swell(t - 0.008, 0.05, kind === 'cut' ? 0.07 : 0.04, 0.3), DENT[arm]);
    // Then they snatch it in to themselves, unless it is needed.
    if (!p.busy && !(f.off & (1 << (arm === 0 ? FORE_R : FORE_L)))) {
      onPart(f.pos, f.rot, arm === 0 ? FORE_R : FORE_L, HAND, C);
      set(C, f.pos[CHEST * 3] - C[0], f.pos[CHEST * 3 + 1] - 0.08 - C[1], f.pos[CHEST * 3 + 2] - C[2]);
      norm(C, C, UP);
      mad(DENT[arm], C, 0.085 * Math.min(1, 0.55 + force * 0.5) * swell(t - 0.1, 0.12, 0.18, 0.5), DENT[arm]);
      partQ(p.base.rot, CHEST, R);
      qRotInv(R, d, C);
    }
    FOLD[1] += clamp(right * C[2] * 9 + C[0] * 3, -9, 9) * DEG * e * (upper ? 1 : 0.6);
    // Down on that side: into the blow if it comes from above.
    qRot(R, FRONT, D);
    const from = swell(t - 0.015, 0.06, 0.09, 0.4) * Math.max(0.6, force);
    mad(FOLD, D, right * (upper ? 9 : 6) * DEG * from * (kind === 'cut' && d[1] < -0.2 ? 1.6 : 1), FOLD);
    drop += (upper ? 0.045 : 0.02) * from * (d[1] < -0.2 ? 1.6 : 1);
    WHIP[0] += 10 * DEG * swell(t - 0.09, 0.12, 0.25, 0.5) * Math.min(1, force);
    WHIP[1] += -right * 16 * DEG * swell(t - 0.22, 0.16, 0.3, 0.4) * Math.min(1, force); // looks at it
  }
  if (sawn > 0) {
    const shake = Math.sin(p.time * 190) * 0.004;
    mad(LEAN, GOAL, 0.065 * sawn, LEAN);
    LEAN[0] += GOAL[2] * shake * sawn;
    LEAN[1] += Math.cos(p.time * 171) * 0.003 * sawn;
    LEAN[2] -= GOAL[0] * shake * sawn;
    tip(FOLD, GOAL, 9 * DEG * sawn);
    partQ(p.base.rot, CHEST, R);
    qRotInv(R, GOAL, C);
    WHIP[0] -= 8 * DEG * sawn;
    WHIP[1] += clamp(C[0] * 30 + 14, -34, 34) * DEG * sawn; // looks away
    feel.shut = Math.max(feel.shut, 0.75 * sawn);
    feel.shrug = Math.max(feel.shrug, 0.8 * sawn);
    drop += 0.03 * sawn;
  }
  LEAN[1] -= Math.min(drop, 0.105);
}

/** How somebody carries himself who is hurt, as long as nobody makes them forget it. */
function carriage(p, f, dt, busy) {
  const bad = f.wounds & ~f.mended;
  const calm = f.alive && !f.down && !f.stun && !busy;
  const to0 = calm ? (bad & WOUND.GUT ? 20 : p.sore.k > 0.02 && p.sore.part >= THIGH_R ? 15 : bad & WOUND.LUNG ? 12 : bad & WOUND.RIBS ? 9 : f.blood < 30 ? 5 : 0) * DEG : 0;
  const lame = f.gush & 96 || bad & (WOUND.BONE_LEG_R | WOUND.BONE_LEG_L);
  const to1 = calm ? (lame ? 0.035 : bad & WOUND.GUT ? 0.045 : 0) : 0;
  // A broken leg: the weight on the other one, only the toes on the floor. More than 0: the right one.
  const right = bad & WOUND.BONE_LEG_R ? 1 : 0;
  const stands = f.alive && !f.down && !f.stun && !f.kick && !f.duck;
  const to2 = stands && right !== (bad & WOUND.BONE_LEG_L ? 1 : 0) ? (right ? 1 : -1) * (busy ? 0.7 : 1) : 0;
  const k = 1 - Math.exp(-(busy ? 9 : 4) * dt);
  p.stoop[0] += (to0 - p.stoop[0]) * k;
  p.stoop[1] += (to1 - p.stoop[1]) * k;
  p.stoop[2] += (to2 - p.stoop[2]) * k;
  // An arm that hangs pulls its shoulder down, and the head goes with it.
  const arm = (bad & (WOUND.BONE_ARM_R | WOUND.TENDON_ARM_R) ? 1 : 0) - (bad & (WOUND.BONE_ARM_L | WOUND.TENDON_ARM_L) ? 1 : 0);
  p.stoop[3] += ((calm ? arm : 0) - p.stoop[3]) * k;
  const low = p.stoop[3];
  if (Math.abs(low) > 0.01) {
    partQ(p.base.rot, CHEST, R);
    qRot(R, FRONT, C);
    mad(FOLD, C, low * 6 * DEG, FOLD);
    set(A, Math.sin(f.yaw), 0, Math.cos(f.yaw));
    tip(FOLD, A, Math.abs(low) * 4 * DEG);
    WHIP[2] += low * 5 * DEG;
  }
  const spare = p.stoop[2];
  if (Math.abs(spare) > 0.01) {
    partQ(p.base.rot, PELVIS, R);
    qRot(R, XX, C);
    mad(LEAN, C, spare * 0.06, LEAN);
    qRot(R, FRONT, C);
    mad(TIP, C, spare * 7 * DEG, TIP);
    mad(FOLD, C, -spare * 8 * DEG, FOLD);
  }
  if (p.stoop[0] > 0.002) {
    // Whatever they hold gets heavy.
    if (bad & WOUND.GUT) for (let n = 0; n < 2; n++) DENT[n][1] -= p.stoop[0] * 0.32;
    set(A, Math.sin(f.yaw), 0, Math.cos(f.yaw));
    tip(FOLD, A, p.stoop[0]);
    mad(LEAN, A, -p.stoop[0] * 0.3, LEAN);
  }
  LEAN[1] -= p.stoop[1];
}

const vectorQ = (v, k, out) => {
  const a = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]) * k;
  if (a < 1e-6) return setQ(out, 0, 0, 0, 1);
  const s = (Math.sin(a / 2) / a) * k;
  return setQ(out, v[0] * s, v[1] * s, v[2] * s, Math.cos(a / 2));
};
const QP = [0, 0, 0, 1];
const QC = [0, 0, 0, 1];
const QH = [0, 0, 0, 1];
const QW = [0, 0, 0, 1];
const OLD = [0, 0, 0];

/** How far part i is from the one that was hit: that much later it starts. */
const BEHIND = PARTS.map((_, i) => PARTS.map((__, j) => {
  const up = (k) => {
    const list = [];
    for (let n = k; n >= 0; n = PARTS[n].parent) list.push(n);
    return list;
  };
  const a = up(i);
  const b = up(j);
  const meet = a.findIndex((n) => b.includes(n));
  // What hangs on the struck part goes with it at once.
  return a.includes(j) ? 0 : meet + b.indexOf(a[meet]);
}));

/** Puts them up as they are to be seen: held, then after the truth part by part, bent by the wave. */
function body(p, f, dt, busy) {
  const { base, now, held } = p;
  p.since += dt;
  const { since, stand, rise } = p;
  const still = since < stand + rise + 0.09;
  // The rest pose of it: what the simulation says, only later.
  if (p.mode === CUT && p.delay > 0) {
    earlier(p, p.delay, base);
  } else if (still) {
    for (let i = 0; i < PART_COUNT; i++) {
      const wait = p.first < 0 ? stand : BEHIND[i][p.first] === 0 ? 0 : stand * 0.7 + BEHIND[i][p.first] * 0.022;
      // The legs of somebody who is knocked off them trail behind.
      between(held.rot, now.rot, i, smooth((since - wait) / (i >= THIGH_R && p.tall < 1 ? rise * 1.7 : rise)), base.rot);
    }
    const arm = f.hand < 0 ? FORE_L : FORE_R;
    const wait = p.first < 0 ? stand : BEHIND[arm][p.first] === 0 ? 0 : stand * 0.7 + BEHIND[arm][p.first] * 0.022;
    qMix(held.wq, now.wq, smooth((since - wait) / rise), base.wq);
    base.slide = held.slide + (now.slide - held.slide) * smooth((since - wait) / rise);
    set(base.root, now.root[0], now.root[1], now.root[2]);
  } else copy(now, base);
  // The weapon stands, the weight behind it goes on: a trunk is never turned further than BEND from the truth.
  for (let i = CHEST; i <= PELVIS; i++) {
    const o = i * 4;
    const c = Math.abs(base.rot[o] * now.rot[o] + base.rot[o + 1] * now.rot[o + 1] + base.rot[o + 2] * now.rot[o + 2] + base.rot[o + 3] * now.rot[o + 3]);
    const angle = c < 1 ? 2 * Math.acos(c) : 0;
    if (angle > BEND) between(now.rot, base.rot, i, BEND / angle, base.rot);
  }
  // The whole person makes up the way like a weight on a spring: no jerk where the stand ends.
  const { lag, drift } = p;
  if (since < stand) {
    set(OLD, lag[0], lag[1], lag[2]);
    sub(held.root, now.root, lag);
    const l = len(lag);
    if (l > FAR) mad(NIL, lag, FAR / l, lag);
    if (dt > 1e-4) for (let k = 0; k < 3; k++) drift[k] = (lag[k] - OLD[k]) / dt;
    if (len(drift) > 6) mad(NIL, drift, 6 / len(drift), drift);
  } else if (lag[0] !== 0 || lag[1] !== 0 || lag[2] !== 0 || drift[0] !== 0) {
    const w = 26;
    const e = Math.exp(-w * dt);
    let left = 0;
    for (let k = 0; k < 3; k++) {
      const c = drift[k] + w * lag[k];
      lag[k] = (lag[k] + c * dt) * e;
      drift[k] = (drift[k] - c * w * dt) * e;
      left += Math.abs(lag[k]) + Math.abs(drift[k]) * 0.05;
    }
    if (left < 0.0005) {
      set(lag, 0, 0, 0);
      set(drift, 0, 0, 0);
    }
  }
  if (p.mode === CUT && p.delay > 0) set(lag, 0, 0, 0);
  else if (still || lag[0] !== 0 || lag[2] !== 0) mad(base.root, lag, 1, base.root);

  wave(p, f);
  carriage(p, f, dt, busy);
  if (p.tall < 1) mad(NIL, LEAN, p.tall, LEAN);
  const quiet = !still && p.delay <= 0 && len(LEAN) < 0.0005 && len(FOLD) < 0.0005 && len(TIP) < 0.0005 && len(TILT) < 0.0005 && len(WHIP) < 0.0005 && len(lag) < 0.0005;
  if (quiet) return; // most of the time nobody has just been hit
  // Never too far from where they can be hit.
  let k = 1;
  for (let n = 0; n < 4; n++) {
    show(p, f, k);
    let far = 0;
    for (let i = 0; i <= PELVIS; i++) {
      onPart(TRUE, now.rot, i, NIL, A);
      set(B, f.pos[i * 3], f.pos[i * 3 + 1], f.pos[i * 3 + 2]);
      if (!(f.off & (1 << i))) far = Math.max(far, far1(A, B) / FAR);
    }
    if (far <= 1.02) break;
    k *= 0.97 / far;
  }
}
const NIL = [0, 0, 0];
const TRUE = new Float64Array(PART_COUNT * 3);

function show(p, f, k) {
  const { base, now, tall } = p;
  const { rot, pos } = f;
  if (k === 1) for (let i = 0; i < PART_COUNT; i++) if (f.off & (1 << i)) for (let n = 0; n < 3; n++) TRUE[i * 3 + n] = pos[i * 3 + n];
  for (let n = 0; n < 3; n++) TRUE[PELVIS * 3 + n] = now.root[n];
  fk(TRUE, now.rot, f.off);
  for (let i = 0; i < PART_COUNT; i++) if (!(f.off & (1 << i))) for (let n = 0; n < 4; n++) rot[i * 4 + n] = base.rot[i * 4 + n];
  for (let n = 0; n < 3; n++) pos[PELVIS * 3 + n] = now.root[n] + (base.root[n] - now.root[n] + LEAN[n]) * k;
  setQ(f.wq, base.wq[0], base.wq[1], base.wq[2], base.wq[3]);
  f.slide = base.slide;
  const most = (v, angle) => {
    const l = len(v);
    return l * k > angle ? angle / l : k;
  };
  vectorQ(TIP, most(TIP, BEND * 0.6), QP);
  vectorQ(FOLD, most(FOLD, BEND), QC);
  qMul(QP, QC, QC);
  turnPart(rot, PELVIS, QP);
  turnPart(rot, CHEST, QC);
  for (let i = ARM_R; i <= FORE_L; i++) if (!(f.off & (1 << i))) turnPart(rot, i, QC);
  qMul(QC, f.wq, f.wq);
  if (!(f.off & 1)) {
    vectorQ(TILT, k, QH);
    turnPart(rot, HEAD, qMul(QH, QC, QH));
    partQ(rot, HEAD, R);
    qMul(R, about(UP, WHIP[1], Q), R);
    qMul(R, about(XX, WHIP[0] * Math.min(1, k * 1.2), Q), R);
    putQ(rot, HEAD, qMul(R, about(FRONT, WHIP[2] * k, Q), R));
  }
  fk(pos, rot, f.off);
  // The feet stay where they stand while the hips move over them.
  if (tall > 0) for (let n = 0; n < 2; n++) {
    const [thigh, shin] = LEGS[n];
    if (f.off & ((1 << thigh) | (1 << shin))) continue;
    onPart(TRUE, now.rot, shin, ANKLE, GOAL);
    const late = smooth((p.since - p.stand - 0.02) / 0.09);
    if (late < 1 && p.delay <= 0 && p.since < 1) {
      // A foot that is late takes its step in the air.
      const way = far1(p.soles[n], GOAL);
      const left = Math.min(1 - late, 0.35 / Math.max(way, 0.01));
      mix(GOAL, p.soles[n], left, GOAL);
      GOAL[1] += Math.min(0.07, way * 0.5) * Math.sin(Math.PI * late);
    }
    const spare = (n === 0 ? p.stoop[2] : -p.stoop[2]) * k;
    if (spare > 0) {
      // Heel up, and a little nearer to the other foot.
      GOAL[1] += 0.08 * spare;
      onPart(TRUE, now.rot, LEGS[1 - n][1], ANKLE, S1);
      for (let m = 0; m < 3; m += 2) GOAL[m] += (S1[m] - GOAL[m]) * 0.2 * spare;
    }
    if (tall < 1) {
      onPart(pos, rot, shin, ANKLE, S1);
      mix(S1, GOAL, tall, GOAL);
    }
    onPart(pos, rot, PELVIS, PARTS[thigh].fromParent, S0);
    // The knee points where it pointed.
    onPart(TRUE, now.rot, shin, PARTS[shin].toJoint, S1);
    onPart(TRUE, now.rot, thigh, PARTS[thigh].toJoint, P0);
    onPart(TRUE, now.rot, shin, ANKLE, P1);
    partQ(now.rot, thigh, R);
    qRot(R, FRONT, C);
    for (let m = 0; m < 3; m++) C[m] = (S1[m] - (P0[m] + P1[m]) / 2) * 6 + C[m] * 0.2 + KNEE[n][m] * k;
    limb(rot, thigh, shin, S0, GOAL, THIGH, SHIN, C, 1);
  }
  fk(pos, rot, f.off);
  grip(f);
  if (tall > 0) driveOff(p, f, k * tall);
}

/** Arms that were hit. If both hands are on a weapon, all of it goes along. */
function driveOff(p, f, k) {
  const main = f.hand < 0 ? 1 : 0;
  for (let n = 0; n < 2; n++) {
    const v = DENT[n];
    if (Math.abs(v[0]) + Math.abs(v[1]) + Math.abs(v[2]) < 0.002) continue;
    const [upper, fore] = ARMS[n];
    if (f.off & ((1 << upper) | (1 << fore))) continue;
    if (f.w > 0 && f.hand !== 0 && (n === main || held2(p, f))) {
      mad(f.wp, v, n === main ? k : k * 0.7, AT.p);
      setQ(AT.q, f.wq[0], f.wq[1], f.wq[2], f.wq[3]);
      carry(p, f, AT);
      continue;
    }
    onPart(f.pos, f.rot, fore, HAND, GOAL);
    mad(GOAL, v, k, GOAL);
    // Not into their own body.
    for (let i = CHEST; i <= PELVIS; i++) {
      const air = airTo(GOAL, ONE, 0, 0, 0.055, f.pos, f.rot, i);
      if (air < 0) mad(GOAL, N, -air, GOAL);
    }
    armTo(p, f, n, GOAL);
    fk(f.pos, f.rot, f.off);
  }
}
const XX = [1, 0, 0];

/** The weapon is where the main hand is. */
function grip(f) {
  const fore = f.hand < 0 ? FORE_L : FORE_R;
  onPart(f.pos, f.rot, fore, HAND, A);
  qRot(f.wq, LONG, Z);
  mad(A, Z, -f.slide, f.wp);
}

// ---------------------------------------------------------------- the weapon that has met something

const AT = newPlace();
const REAL = newPlace();
const SEE = newPlace();
const SHOULDER = [0, 0, 0];
const HANDS = [[0, 0, 0], [0, 0, 0]];

/** Would the weapon be inside somebody there? */
function clear(p, foe, at, most) {
  for (let i = 0; i < PART_COUNT; i++) {
    if (foe.off & (1 << i)) continue;
    if (airTo(at.p, at.q, p.lo, p.hi, p.thick, foe.pos, foe.rot, i) < -most) return false;
  }
  return true;
}

/** Puts arm k's hand onto point `to`. The elbow stays on the side where it is. */
function armTo(p, f, k, to) {
  const [upper, fore] = ARMS[k];
  if (f.off & ((1 << upper) | (1 << fore))) return;
  onPart(f.pos, f.rot, CHEST, PARTS[upper].fromParent, SHOULDER);
  onPart(f.pos, f.rot, fore, PARTS[fore].toJoint, S1);
  onPart(f.pos, f.rot, fore, HAND, P1);
  partQ(f.rot, upper, R);
  qRot(R, FRONT, C);
  for (let m = 0; m < 3; m++) C[m] = (S1[m] - (SHOULDER[m] + P1[m]) / 2) * 6 - C[m] * 0.2;
  // An arm that has to fold, or that is somewhere else altogether, has its elbow down and out.
  let fold = Math.max(smooth((far1(SHOULDER, P1) - far1(SHOULDER, to) - 0.05) / 0.15), smooth((far1(P1, to) - 0.16) / 0.25));
  if (!p.armed[k]) {
    p.armed[k] = true;
    p.folded[k] = p.fold[k];
  }
  // It takes an elbow a moment to get there, however often the hand is put somewhere else in one picture.
  fold = p.fold[k] = clamp(fold, p.folded[k] - p.dt / 0.12, p.folded[k] + p.dt / 0.12);
  if (fold > 0) {
    // For a hand that goes to the face the elbow comes to the front.
    const high = smooth((to[1] - SHOULDER[1]) / 0.2);
    partQ(f.rot, CHEST, R);
    qRot(R, XX, D);
    for (let m = 0; m < 3; m++) C[m] = C[m] * (1 - fold * 0.8) + D[m] * (k ? 0.6 : -0.6) * fold * (1 - high * 0.4);
    qRot(R, FRONT, D);
    mad(C, D, high * 0.9 * fold, C);
    C[1] -= 0.9 * fold;
  }
  limb(f.rot, upper, fore, SHOULDER, to, UPPER_ARM, FOREARM, C, -1);
}

/** Is the other hand on the weapon as well, as things really are? HANDS[1]: where, as the weapon sees it. */
function held2(p, f) {
  const w = WEAPON_LIST[f.w];
  const other = ARMS[f.hand < 0 ? 0 : 1];
  if (w.grip2 === null || f.hand === 0 || f.off & ((1 << other[0]) | (1 << other[1]))) return false;
  for (let n = 0; n < 3; n++) TRUE[PELVIS * 3 + n] = p.now.root[n];
  fk(TRUE, p.now.rot, 0);
  onPart(TRUE, p.now.rot, other[1], HAND, A);
  sub(A, p.now.wp, A);
  qRotInv(p.now.wq, A, HANDS[1]);
  return Math.abs(HANDS[1][0]) + Math.abs(HANDS[1][1]) < 0.16 && HANDS[1][2] > w.butt - 0.1 && HANDS[1][2] < w.tip;
}

/** Puts leg n's sole as far as k to point `to`. */
function legTo(f, n, to, k) {
  const [thigh, shin] = LEGS[n];
  if (f.off & ((1 << thigh) | (1 << shin))) return;
  onPart(f.pos, f.rot, shin, SOLE, A);
  onPart(f.pos, f.rot, shin, ANKLE, GOAL);
  for (let m = 0; m < 3; m++) GOAL[m] += (to[m] - A[m]) * k;
  onPart(f.pos, f.rot, PELVIS, PARTS[thigh].fromParent, S0);
  onPart(f.pos, f.rot, shin, PARTS[shin].toJoint, S1);
  partQ(f.rot, thigh, R);
  qRot(R, FRONT, C);
  for (let m = 0; m < 3; m++) C[m] = (S1[m] - (S0[m] + GOAL[m]) / 2) * 6 + C[m] * 0.3;
  limb(f.rot, thigh, shin, S0, GOAL, THIGH, SHIN, C, 1);
}

const KICKED = [HEAD, CHEST, PELVIS, THIGH_R, SHIN_R, THIGH_L, SHIN_L];
const KNEES = [0, 0, 0];
const BOOT = [0, 0, 0];
/** Boots that come flying stay in front of whoever they fly at: the blow only counts once they are well inside. */
function boots(f, fighters) {
  for (const g of fighters) {
    if (g === f) continue;
    const x = f.pos[PELVIS * 3] - g.pos[PELVIS * 3];
    const z = f.pos[PELVIS * 3 + 2] - g.pos[PELVIS * 3 + 2];
    const l = Math.hypot(x, z);
    if (l > 1.8 || l < 0.05) continue;
    for (let n = 0; n < 2; n++) {
      const shin = LEGS[n][1];
      if (f.off & (1 << shin)) continue;
      onPart(f.pos, f.rot, shin, PARTS[shin].toJoint, KNEES);
      onPart(f.pos, f.rot, shin, SOLE, BOOT);
      let met = false;
      for (const i of KICKED) {
        if (g.off & (1 << i)) continue;
        const skin = SKIN[i];
        onPart(g.pos, g.rot, i, set(C, 0, skin[0], 0), P0);
        onPart(g.pos, g.rot, i, set(C, 0, skin[1], 0), P1);
        nearest(KNEES, BOOT, P0, P1);
        const r = (skin[2] + skin[3]) / 2 + 0.045;
        if (NEAR.d >= r) continue;
        // To their side of it, as far to the left or right as it was: what is missing at the shin, the boot moves by.
        set(X, x / l, 0, z / l);
        sub(A, B, D);
        const in1 = dot(D, X);
        mad(BOOT, X, Math.sqrt(Math.max(0, r * r - dot(D, D) + in1 * in1)) - in1, BOOT);
        met = true;
      }
      if (met) legTo(f, n, BOOT, 1);
    }
    fk(f.pos, f.rot, f.off);
  }
}

/** Weapon at `at`: both arms that hold it go there, as far as they reach. */
function carry(p, f, at) {
  const main = f.hand < 0 ? 1 : 0;
  const both = held2(p, f);
  // Out of reach it comes nearer.
  qRot(at.q, LONG, Z);
  mad(at.p, Z, f.slide, GOAL);
  onPart(f.pos, f.rot, CHEST, PARTS[ARMS[main][0]].fromParent, SHOULDER);
  let d = far1(GOAL, SHOULDER);
  const most = UPPER_ARM + FOREARM - 0.004;
  if (d > most) for (let k = 0; k < 3; k++) {
    const by = ((SHOULDER[k] - GOAL[k]) * (d - most)) / d;
    at.p[k] += by;
    GOAL[k] += by;
  }
  armTo(p, f, main, GOAL);
  if (both) {
    qRot(at.q, HANDS[1], HANDS[0]);
    mad(at.p, HANDS[0], 1, HANDS[0]);
    onPart(f.pos, f.rot, CHEST, PARTS[ARMS[1 - main][0]].fromParent, SHOULDER);
    d = far1(HANDS[0], SHOULDER);
    if (d > most) for (let k = 0; k < 3; k++) HANDS[0][k] += ((SHOULDER[k] - HANDS[0][k]) * (d - most)) / d;
    armTo(p, f, 1 - main, HANDS[0]);
  }
  fk(f.pos, f.rot, f.off);
  setQ(f.wq, at.q[0], at.q[1], at.q[2], at.q[3]);
  set(f.wp, at.p[0], at.p[1], at.p[2]);
}

function strike(p, f, fighters, dt) {
  if (p.mode === 0) return;
  p.t += dt;
  const { t, mode } = p;
  const foe = fighterOf(fighters, p.foe);
  if (!foe || !f.alive || (f.down && mode !== KICK) || (p.arm < 0 && f.w === 0 && mode !== STOP && mode !== BUTT) || (f.w > 0 && (p.arm === 0 || p.arm === 1))) {
    p.mode = 0;
    p.delay = 0;
    return;
  }
  if (mode === BUTT) {
    lunge(p, f, foe, dt);
    return;
  }
  if (mode === KICK) {
    const k = smooth(t / 0.012) * (1 - smooth((t - p.stand) / 0.12));
    if (t > p.stand + 0.12) p.mode = 0;
    else for (let n = 0; n < 2; n++) legTo(f, n, n ? p.spring.p : p.touch.p, k);
    fk(f.pos, f.rot, f.off);
    return;
  }
  // A new blow of theirs has to be seen at once.
  const anew = f.windup && t > 0.1 ? 1 : 0;
  tipOf(p, p.now, REAL);
  if (mode === CUT) {
    // Through flesh at a third of the pace, then it makes up for it.
    if (t < p.stand) p.delay += dt * 0.67;
    else p.delay = Math.max(0, p.delay - dt * (0.5 + 0.5 * smooth((t - p.stand) / 0.05)));
    shallow(p, f, foe, dt);
    if (p.delay <= 0 && t > p.stand + 0.12 && (p.wound <= 0 || t > 0.6)) p.mode = 0;
    return;
  }
  if (mode === SAW) {
    shallow(p, f, foe, dt);
    // The whole of it shudders.
    AT.p[0] = f.wp[0] + Math.sin(p.time * 210) * 0.0025;
    AT.p[1] = f.wp[1] + Math.cos(p.time * 187) * 0.003;
    AT.p[2] = f.wp[2];
    setQ(AT.q, f.wq[0], f.wq[1], f.wq[2], f.wq[3]);
    if (t < 0.12) carry(p, f, AT);
    if (t > 0.3) p.mode = 0;
    return;
  }
  const { stand } = p;
  if (mode === STOP && t <= dt * 1.5 && p.part >= 0 && !(foe.off & (1 << p.part))) {
    // It meets them where they are to be seen: whoever still reels from the blow before is not quite where the rules have them.
    const air = airTo(p.touch.p, p.touch.q, p.lo, p.hi, p.thick, foe.pos, foe.rot, p.part);
    if (air > 0.012) for (const o of [p.touch, p.spring]) mad(o.p, N, -Math.min(air, FAR), o.p);
  }
  if (mode === STAB && !p.freed) {
    // In as far as it goes, held, and out along its own line: slowly at first.
    const u = clamp((t - stand) / 0.1, 0, 1);
    const deep = t < stand ? p.deep * smooth(t / 0.036) : p.deep - (p.deep + 0.05) * u * u * (1.6 - 0.6 * u);
    p.wound = deep;
    partQ(foe.rot, p.part, Q);
    qRot(Q, p.rel.p, AT.p);
    for (let k = 0; k < 3; k++) AT.p[k] += foe.pos[p.part * 3 + k];
    qMul(Q, p.rel.q, AT.q);
    qRot(AT.q, LONG, Z);
    mad(AT.p, Z, deep, AT.p);
    set(p.spring.p, AT.p[0], AT.p[1], AT.p[2]);
    setQ(p.spring.q, AT.q[0], AT.q[1], AT.q[2], AT.q[3]);
    carry(p, f, AT);
    if (u >= 1) {
      p.freed = true;
      p.home = 0;
      p.last = t;
    }
    return;
  }
  // Back a little way, then home without going through anybody.
  // Steel that is wrenched out of a bone goes straight home: waiting where it sprang back to, it would hang in the air.
  const steel = mode === STOP && p.steel;
  const begin = mode === STAB ? p.last : stand + (steel ? 0 : 0.05);
  if (mode === STAB) place(p.spring, p.spring, 0, AT);
  else {
    const out = smooth((t - stand) / 0.075) * (steel ? 0.3 : 1);
    place(p.touch, p.spring, out, AT);
    if (p.arm < 0) shock(p, t);
  }
  if (p.home <= 0) place(AT, AT, 0, p.at);
  const want = Math.max(smooth((t - begin) / (mode === STAB ? 0.17 : steel ? 0.2 : 0.3)), anew);
  let k = want;
  if (t < 0.36 && !anew) {
    let free = false;
    for (let n = 0; n < 5 && !free; n++) {
      k = p.home + (want - p.home) * (1 - n / 4);
      free = clear(p, foe, backBy(place(p.at, REAL, part1(p.home, k), SEE), p.room), p.deep + 0.006);
      if (free && n > 0) free = k - p.home > 0.3 * (want - p.home); // held up all the same
      if (free) break;
    }
    // Held up behind somebody's arm: it is drawn back along its own line until the way is free.
    p.room = clamp(p.room + (free ? -1.6 : 2.6) * dt, 0, 0.26);
  } else p.room = Math.max(0, p.room - 1.6 * dt);
  // Never faster than an arm: held up behind somebody it does not jump when the way is free.
  k = clamp(Math.min(k, p.home + dt / (p.arm < 0 ? 0.16 : 0.2)), 0, 1);
  place(p.at, REAL, part1(p.home, k), SEE);
  place(SEE, SEE, 0, p.at);
  p.home = k;
  if (mode === STAB) {
    // The elbow goes back first. Whoever sinks to the floor in front of it gets the room.
    const x = p.now.root[0] - foe.pos[PELVIS * 3];
    const z = p.now.root[2] - foe.pos[PELVIS * 3 + 2];
    if (p.room > 0) backBy(SEE, p.room);
    const out = ((foe.alive && !foe.down ? 0.05 : 0.17) * Math.sin(Math.PI * k)) / (Math.hypot(x, z) || 1);
    SEE.p[0] += x * out;
    SEE.p[2] += z * out;
  }
  if (p.arm < 0) carry(p, f, SEE);
  else {
    // From the knuckles back to the palm.
    partQ(f.rot, ARMS[p.arm][1], R);
    qRot(R, set(C, 0, 0.05, 0), C);
    armTo(p, f, p.arm, mad(SEE.p, C, 1, GOAL));
    fk(f.pos, f.rot, f.off);
    if (f.w > 0) grip(f);
  }
  if (p.home >= 0.999) p.mode = 0;
}

/** Forehead to face. What is missing is made up by the neck and the back. */
function lunge(p, f, foe, dt) {
  const { t } = p;
  let want = 0;
  if (t < 0.075 && !(foe.off & 1)) {
    onPart(f.pos, f.rot, HEAD, set(C, 0, 0.03, 0.02), S0);
    onPart(foe.pos, foe.rot, HEAD, set(C, 0, 0.02, 0), S1);
    sub(S1, S0, p.way);
    want = clamp(len(p.way) - 0.385, 0, FAR);
    norm(p.way, p.way, FRONT);
  }
  p.lunge += (want - p.lunge) * (1 - Math.exp(-dt / (want > p.lunge ? 0.008 : 0.06)));
  if (t > 0.4) {
    p.mode = 0;
    p.lunge = 0;
  }
  if (p.lunge < 0.002 || f.off & 1) return;
  const { way } = p;
  for (let k = 0; k < 3; k++) f.pos[PELVIS * 3 + k] += way[k] * p.lunge * 0.3;
  set(X, way[2] * p.lunge * 0.75, 0, -way[0] * p.lunge * 0.75);
  vectorQ(X, 1, QC);
  turnPart(f.rot, CHEST, QC);
  vectorQ(X, 2.2, QH);
  turnPart(f.rot, HEAD, QH);
  fk(f.pos, f.rot, f.off);
  if (f.w > 0) grip(f);
}

/** Held weapons do not hang through people: what would be in somebody is turned aside about the hand that holds it. */
function aside(p, f, fighters, dt) {
  const { turned } = p;
  let deepest = 0;
  set(TIP, 0, 0, 0);
  const passes = (p.mode === CUT && (p.steel || p.t < p.stand + 0.07)) || (p.mode === STAB && !p.freed) || (p.mode === 0 && f.strike);
  if (f.w > 0 && f.hand !== 0 && f.alive && !f.down && !passes) {
    const w = WEAPON_LIST[f.w];
    const thick = thickOf(w);
    qRot(f.wq, LONG, Z);
    mad(f.wp, Z, f.slide, SHOULDER); // the hand
    set(SEE.p, f.wp[0], f.wp[1], f.wp[2]);
    setQ(SEE.q, f.wq[0], f.wq[1], f.wq[2], f.wq[3]);
    for (const g of fighters) {
      if (g === f) continue;
      const x = g.pos[PELVIS * 3] - SHOULDER[0];
      const z = g.pos[PELVIS * 3 + 2] - SHOULDER[2];
      if (x * x + z * z > (w.tip + 0.5) * (w.tip + 0.5)) continue;
      for (let n = 0; n < 3; n++) {
        let worst = -0.004;
        let at = 0;
        for (let i = 0; i < PART_COUNT; i++) {
          if (g.off & (1 << i)) continue;
          const own = g.id !== p.foe ? 0 : p.mode === SAW ? 0.05 : i === p.part && p.mode === STOP ? p.deep : 0;
          let air = airTo(SEE.p, SEE.q, 0.03, w.tip, thick + (i === HEAD ? 0.035 : 0.012), g.pos, g.rot, i) + own;
          if (air >= 0) continue;
          // Once turned to one side it stays there.
          qRot(SEE.q, LONG, Z);
          cross(Z, N, X);
          if (dot(X, turned) < 0 && len(turned) > 0.03) {
            air -= 2 * NEAR.d;
            set(X, -X[0], -X[1], -X[2]);
          }
          if (air >= worst) continue;
          worst = air;
          at = 0.03 + (w.tip - 0.03) * NEAR.s - f.slide;
          set(Y, X[0], X[1], X[2]);
        }
        if (at === 0 || len(Y) < 0.05) break;
        norm(Y, Y);
        about(Y, Math.min(0.5, -worst / Math.max(at, 0.12)), Q);
        qMul(Q, SEE.q, SEE.q);
        qRot(SEE.q, LONG, Z);
        mad(SHOULDER, Z, -f.slide, SEE.p);
        deepest = 1;
      }
    }
    if (deepest) {
      // The whole turn as one vector.
      qMul(SEE.q, qConj(f.wq, R), Q);
      const s = Q[3] < 0 ? -2 : 2;
      set(TIP, Q[0] * s, Q[1] * s, Q[2] * s);
      const l = len(TIP);
      if (l > 0.75) mad(NIL, TIP, 0.75 / l, TIP);
      // A blade that only brushes somebody stays where it is: out of the way of an arm it would be swept through the chest behind it.
      if (inside(TIP, f, fighters, 0) < inside(TIP, f, fighters, 1) + 0.008) {
        set(TIP, 0, 0, 0);
        deepest = 0;
      }
    }
  }
  if (!deepest && turned[0] === 0 && turned[1] === 0 && turned[2] === 0 && len(p.wrist) === 0) return;
  const k = 1 - Math.exp(-dt / (len(TIP) > len(turned) ? (p.mode === SAW ? 0.008 : 0.018) : passes ? 0.02 : 0.09));
  mix(turned, TIP, k, turned);
  if (len(turned) < 0.002) {
    set(turned, 0, 0, 0);
    if (!deepest && len(p.wrist) < 0.004) {
      set(p.wrist, 0, 0, 0);
      set(p.twist, 0, 0, 0);
      return;
    }
  }
  if (f.w === 0 || f.hand === 0 || !f.alive || f.down) {
    set(p.wrist, 0, 0, 0);
    set(p.twist, 0, 0, 0);
    return;
  }
  if (!passes) {
    // On its way from one side of somebody to the other it would go through them: then rather less of it.
    let least = inside(turned, f, fighters, 1);
    let best = 1;
    for (let n = 1; n >= 0 && least > 0.01; n--) {
      const deep = inside(turned, f, fighters, n * 0.5);
      if (deep > least - 0.01) continue;
      least = deep;
      best = n * 0.5;
    }
    if (best < 1) mad(NIL, turned, best + (1 - best) * Math.exp(-dt / (0.025 * Math.min(1, WEAPON_LIST[f.w].tip))), turned); // a short one is round quickly
  }
  follow(p, passes, k, dt);
  turnedBy(p.wrist, f, 1, AT);
  carry(p, f, AT);
}

const SKULL = 0.145; // half as wide as a head, less what a weapon that leans on a hood may be in it
/** A weapon goes round the head of whoever holds it, never through it: on its way back from a blow a bat would. Between two pictures it never jumps. */
function pastHead(p, f) {
  const w = WEAPON_LIST[f.w];
  const tip = w.tip - f.slide; // so far it reaches from the hand
  if (f.w === 0 || f.hand === 0 || !f.alive || f.down || f.off & (1 << HEAD)) {
    p.past1 = 0;
    return;
  }
  qRot(f.wq, LONG, Z);
  mad(f.wp, Z, f.slide, SHOULDER); // the hand
  onPart(f.pos, f.rot, HEAD, set(C, 0, 0.02, 0), S0);
  sub(S0, SHOULDER, S1);
  const d = len(S1);
  const r = SKULL + thickOf(w);
  if (d < r + 0.02 || d - r > tip) {
    p.past1 = 0;
    return;
  }
  mad(NIL, S1, 1 / d, S1); // to the middle of the head
  // The angle at which it only just touches: along its side, or with its tip if it is too short for that.
  const far = Math.sqrt(d * d - r * r);
  const least = far <= tip ? far / d : (tip * tip + d * d - r * r) / (2 * tip * d);
  const c = dot(Z, S1);
  if (c <= least || c > 0.9999) {
    if (c <= least) p.past1 = 0;
    return;
  }
  const sin = Math.sqrt(1 - least * least);
  mad(Z, S1, -c, X); // to which side of the middle it points
  const off = len(X) / sin;
  set(Y, Math.sin(f.yaw), 0, Math.cos(f.yaw));
  mad(Y, S1, -dot(Y, S1), Y);
  norm(Y, Y, UP);
  // In front of the face or behind the head, whichever it has begun with.
  if (p.past1 === 0) p.past1 = dot(X, Y) < -0.02 ? -1 : 1;
  mad(NIL, X, 1 / sin, X);
  mad(X, Y, p.past1 * (1 - off), X);
  norm(X, X, Y);
  mad(NIL, S1, least, C);
  mad(C, X, sin, C);
  qMul(qFromTo(Z, C, Q), f.wq, AT.q);
  mad(SHOULDER, C, -f.slide, AT.p);
  carry(p, f, AT);
}

/** Where a blade ought to be may change from one side of an arm to the other at once. A wrist gets going, goes there and comes to rest. */
function follow(p, passes, k, dt) {
  const { turned, wrist, twist } = p;
  // At the moment of contact wood stands still where it meets the bone.
  if (passes || p.mode === SAW || (p.mode !== 0 && p.t < p.stand)) {
    mix(wrist, turned, passes ? k : 1, wrist);
    set(twist, 0, 0, 0);
    return;
  }
  sub(turned, wrist, S0);
  const far = len(S0);
  const pace = Math.min(far * Math.min(45, 0.9 / Math.max(dt, 1e-3)), 20); // radians a second, easing out
  mad(NIL, S0, pace / Math.max(far, 1e-6), S0);
  const most = (pace > len(twist) ? 600 : 1200) * dt;
  sub(S0, twist, S1);
  mad(twist, S1, Math.min(1, most / Math.max(len(S1), 1e-6)), twist);
  mad(wrist, twist, dt, wrist);
}

/** The weapon, turned about the hand by k times `turned`. */
function turnedBy(turned, f, k, at) {
  qRot(f.wq, LONG, Z);
  mad(f.wp, Z, f.slide, SHOULDER);
  vectorQ(turned, k, Q);
  qMul(Q, f.wq, at.q);
  qRot(at.q, LONG, Z);
  mad(SHOULDER, Z, -f.slide, at.p);
}

/** How deep (m) it would then be in anybody. */
function inside(turned, f, fighters, k) {
  const w = WEAPON_LIST[f.w];
  const thick = thickOf(w);
  turnedBy(turned, f, k, SEE);
  let most = 0;
  for (const g of fighters) {
    if (g === f) continue;
    const x = g.pos[PELVIS * 3] - SHOULDER[0];
    const z = g.pos[PELVIS * 3 + 2] - SHOULDER[2];
    if (x * x + z * z > (w.tip + 0.5) * (w.tip + 0.5)) continue;
    for (let i = 0; i < PART_COUNT; i++) {
      if (!(g.off & (1 << i))) most = Math.max(most, -airTo(SEE.p, SEE.q, 0.03, w.tip, thick, g.pos, g.rot, i));
    }
  }
  return most;
}

/** The same place, only so many metres back along the weapon's own line. */
function backBy(at, m) {
  if (m > 0) mad(at.p, qRot(at.q, LONG, Z), -m, at.p);
  return at;
}

/** Somebody has gone `from` of a way: which part of the rest brings them to `to`? */
const part1 = (from, to) => (from >= 1 ? 1 : clamp((to - from) / (1 - from), 0, 1));

/** The hands go on a little when the weapon stands: it turns about the place where it touches, and springs. */
function shock(p, t) {
  let swing = t < p.stand ? 0.085 * smooth(t / 0.03) : 0.085 * Math.exp(-(t - p.stand) * 26) * Math.cos((t - p.stand) * 75);
  if (p.steel) swing -= 0.2 * swell(t - 0.035, 0.045, 0.01, 0.06); // rocked, to get it out of the bone
  if (Math.abs(swing) < 0.001) return;
  qRot(AT.q, LONG, Z);
  cross(Z, p.n, X);
  if (len(X) < 0.2) return;
  norm(X, X);
  onPlace(AT, p.hi * 0.8, P0);
  about(X, swing, Q);
  sub(AT.p, P0, C);
  add3(P0, qRot(Q, C, C), AT.p);
  qMul(Q, AT.q, AT.q);
}
const add3 = (a, b, out) => set(out, a[0] + b[0], a[1] + b[1], a[2] + b[2]);

/** An edge goes no deeper than an edge goes: the rest of the way it is held back. */
function shallow(p, f, foe, dt) {
  const w = WEAPON_LIST[f.w];
  const saw = p.mode === SAW;
  const lets = smooth((p.t - (saw ? 0.15 : p.stand + 0.03)) / (saw ? 0.15 : 0.09)); // not all of it at once at the end
  const reach = w.tip - w.edge[0];
  set(AT.p, f.wp[0], f.wp[1], f.wp[2]);
  setQ(AT.q, f.wq[0], f.wq[1], f.wq[2], f.wq[3]);
  p.wound = 0;
  let moved = false;
  // Across a body: only the end of the blade is drawn through it. A saw is held against a limb, not run through the body behind it.
  copy3(foe.pos, POS);
  let back = 0;
  for (let i = HEAD; i <= PELVIS; i++) {
    if (foe.off & (1 << i)) continue;
    let deep = saw ? 0.02 : p.t < p.stand + 0.07 ? 0 : -1; // what it has not hit it does not go into
    for (const s of p.slits) if (s.part === i && !s.thin) deep = s.deep;
    if (deep < 0 || airTo(AT.p, AT.q, w.edge[0], w.tip, 0, foe.pos, foe.rot, i) > -deep) continue;
    const entry = entryOf(AT, foe.rot, i, -deep);
    if (HALF.by < 0) back = Math.max(back, w.tip - entry);
    p.wound = deep;
  }
  // Past the body it comes out again as fast as arms can stretch.
  back = p.backed = Math.max(Math.min(back, reach, 0.36), p.backed - 3.5 * dt);
  if (back > 0) {
    moved = true;
    mad(AT.p, qRot(AT.q, LONG, Z), -back * (saw ? 1 - lets : 1), AT.p);
  }
  if (saw) {
    // A disc is round: a limb stops its rim, wherever along it.
    back = 0;
    for (const s of p.slits) if (s.part >= 0 && s.thin && !(foe.off & (1 << s.part))) back = Math.max(back, rim(AT, foe, s.part) - s.deep);
    back = Math.min(back, 0.3);
    if (back > 0) {
      moved = true;
      if (lets < 1) p.wound = 0.03;
      mad(AT.p, qRot(AT.q, LONG, Z), -back * (1 - lets), AT.p);
    }
  }
  // Into a limb, and after the stand on through it.
  for (const s of p.slits) {
    if (s.part < 0 || saw || !s.thin || foe.off & (1 << s.part)) continue;
    const air = airTo(AT.p, AT.q, w.edge[0], w.tip, 0, foe.pos, foe.rot, s.part);
    // Which way out: the side it came in on, and never through to the other one.
    if (Math.abs(s.n[0]) + Math.abs(s.n[1]) + Math.abs(s.n[2]) < 0.5) set(s.n, N[0], N[1], N[2]);
    const over = dot(N, s.n) >= 0 ? -air - s.deep : 2 * NEAR.d - air - s.deep;
    if (lets < 1) p.wound = Math.max(p.wound, Math.min(-air, s.deep));
    if (over <= 0 || lets >= 1) continue;
    mad(AT.p, s.n, Math.min(over, 0.16) * (1 - lets) * (1 - smooth((over - 0.2) / 0.25)), AT.p);
    moved = true;
  }
  if (moved) carry(p, f, AT);
}
const copy3 = (a, out) => {
  for (let i = 0; i < PART_COUNT * 3; i++) out[i] = a[i];
};

const HUB = [-0.012, 0.61]; // of the disc: metres above the hand, and in front of it
const RIM = 0.25;
/** So far has the disc cutter at `at` to be drawn back until its rim only just touches part i, less than 0: there is so much air. */
function rim(at, foe, i) {
  const skin = SKIN[i];
  const r = (skin[2] + skin[3]) / 2;
  let most = -1;
  for (let n = 0; n <= 6; n++) {
    onPart(foe.pos, foe.rot, i, set(C, 0, skin[0] + ((skin[1] - skin[0]) * n) / 6, 0), P0);
    qRotInv(at.q, sub(P0, at.p, D), C);
    const up = C[1] - HUB[0];
    if (Math.abs(C[0]) > r + 0.01 || Math.abs(up) >= RIM + r) continue; // beside it, above or below
    most = Math.max(most, Math.sqrt((RIM + r) * (RIM + r) - up * up) - (C[2] - HUB[1]));
  }
  return most;
}

/** What was held in the way is beaten back, and comes again. */
function giveWay(p, f, dt) {
  if (p.beaten > 1) return;
  p.beaten += dt;
  if (f.w === 0 || p.mode !== 0) return;
  const k = p.gave * swell(p.beaten - 0.03, 0.07, 0.03, 0.18);
  if (k < 0.001) return;
  mad(f.wp, p.way, k, AT.p);
  setQ(AT.q, f.wq[0], f.wq[1], f.wq[2], f.wq[3]);
  carry(p, f, AT);
}

// ---------------------------------------------------------------- hands that go to the wound

/** Is anybody about to strike them? Then the hands are needed. */
function threatened(f, fighters) {
  for (const g of fighters) {
    if (g === f || !g.alive || g.down || !(g.windup || g.strike || g.kick || g.running)) continue;
    const x = g.pos[PELVIS * 3] - f.pos[PELVIS * 3];
    const z = g.pos[PELVIS * 3 + 2] - f.pos[PELVIS * 3 + 2];
    if (x * x + z * z < 16) return true;
  }
  return false;
}

/** Is what has hit them still between them and the one who holds it? No hand goes to a wound through a blade. */
function pinned(state, f) {
  for (const p of state.people) if (p.foe === f.id && p.mode !== 0 && p.mode !== BUTT && p.mode !== KICK && p.t < 0.5 && p.seen === state.frame) return true;
  return false;
}

/** Everything that hurts, as one number: the worst of it. */
function painOf(f, ouch, marks) {
  const { wounds, mended } = f;
  let most = f.gush ? 0.85 : 0;
  const feel = (bit, k) => {
    if (wounds & bit) most = Math.max(most, mended & bit ? k * 0.4 : k);
  };
  feel(BONES, 0.9);
  feel(WOUND.GUT | WOUND.THROAT, 1);
  feel(WOUND.LUNG, 0.8);
  feel(WOUND.RIBS, 0.7);
  feel(15, 0.65); // the four tendons
  if (f.hurt) for (let i = 0; i < PART_COUNT; i++) if (f.hurt[i] > 0.05) most = Math.max(most, (i === 0 ? 0.62 : 0.36) + 0.4 * Math.min(1, f.hurt[i]));
  if (f.off) most = Math.max(most, 0.95);
  if (f.blood < 35) most = Math.max(most, 0.45);
  // And whatever has left a mark on them: a cut for as long as it is there, a bruise for a few seconds.
  if (marks) for (const m of marks.list) {
    const k = ((m.part === 0 ? 0.6 : 0.36) + 0.25 * Math.min(1, m.strong)) * (m.kind === BRUISE ? 1 - clamp((m.age - 3) / 8, 0, 1) : 1);
    most = Math.max(most, k);
  }
  return Math.max(most, ouch);
}

const SORE = [0, 0, 0];
const OUTWARD = [0, 0, 0];
function nurse(p, f, dt, busy) {
  const { sore, feel } = p;
  sore.t += dt;
  // Bandaged or healed it needs no hand any more. News of a wound comes a frame or two before the snapshot that has it.
  if (sore.part >= 0 && (sore.t > sore.lasts || (sore.bit !== 0 && sore.t > 0.2 && (f.mended & sore.bit || !(f.wounds & sore.bit))))) {
    sore.worst = 0;
    sore.bit = 0;
    sore.lasts = 0;
  }
  const { part } = sore;
  const calm = f.alive && !f.down && !busy && sore.lasts > 0 && !f.aiding && !f.stoop;
  const { off } = sore;
  // Which hand is free? The one without a weapon. If that is the arm that hurts, it is held against the body.
  if (sore.k <= 0 && off[0] === 0 && off[1] === 0) {
    sore.arm = -1;
    if (part >= 0 && f.hand !== 0) {
      const spare = f.w > 0 ? (f.hand < 0 ? 0 : 1) : part === ARM_R || part === FORE_R ? 1 : part === ARM_L || part === FORE_L ? 0 : sore.p[0] > 0 ? 1 : 0;
      if (!(f.wounds & ~f.mended & (spare === 0 ? WOUND.BONE_ARM_R : WOUND.BONE_ARM_L))) sore.arm = spare; // a broken one hangs
    }
  }
  feel.press[0] = 0;
  feel.press[1] = 0;
  if (sore.arm < 0) {
    sore.k = 0;
    return;
  }
  const [upper, fore] = ARMS[sore.arm];
  const skin = SKIN[Math.max(part, 0)];
  // From the middle of the part out through the wound to the cloth. Nobody reaches their own back.
  const l = Math.hypot(sore.p[0], sore.p[2]);
  const nx = l > 0.02 ? sore.p[0] / l : 0;
  const nz = l > 0.02 ? sore.p[2] / l : 1;
  const own = part === upper || part === fore;
  const there = part >= 0 && !(f.off & (1 << part)) && (own || !(part <= PELVIS && nz < -0.35));
  sore.k = clamp(sore.k + (calm && there && sore.t > 0.28 ? dt / 0.26 : -dt / 0.13), 0, 1);
  if (f.off & ((1 << upper) | (1 << fore)) || !f.alive) {
    set(off, 0, 0, 0);
    return;
  }
  onPart(f.pos, f.rot, fore, HAND, GOAL);
  const k = smooth(sore.k);
  set(B, 0, 0, 0);
  if (k > 0 && there) {
    partQ(f.rot, own ? CHEST : part, R);
    qRot(R, own ? FRONT : set(C, nx, 0, nz), OUTWARD);
    if (own) onPart(f.pos, f.rot, CHEST, set(C, sore.arm === 1 ? 0.03 : -0.03, -0.13, SKIN[CHEST][3] + 0.05), SORE); // across the belly
    else {
      const r = wide(f.rot, part, OUTWARD) + 0.02;
      onPart(f.pos, f.rot, part, set(C, nx * r, clamp(sore.p[1], skin[0] - 0.03, skin[1] + 0.05), nz * r), SORE);
    }
    onPart(f.pos, f.rot, CHEST, PARTS[upper].fromParent, SHOULDER);
    const d = far1(SORE, SHOULDER);
    const most = UPPER_ARM + FOREARM - 0.03;
    if (d > most) mix(SHOULDER, SORE, most / d, SORE); // as far towards it as the arm is long
    // On the way it goes round the body, not through it.
    for (let m = 0; m < 3; m++) B[m] = (SORE[m] - GOAL[m]) * k + OUTWARD[m] * 0.1 * Math.sin(Math.PI * k);
    set(feel.palm[sore.arm], -OUTWARD[0], -OUTWARD[1], -OUTWARD[2]);
    feel.press[sore.arm] = k;
  }
  // Wherever it is sent, it only moves as fast as a hand.
  const way = far1(B, off);
  mix(off, B, Math.min(1, (5 * dt + far1(GOAL, sore.was)) / Math.max(way, 1e-6)), off);
  set(sore.was, GOAL[0], GOAL[1], GOAL[2]);
  if (Math.abs(off[0]) + Math.abs(off[1]) + Math.abs(off[2]) < 0.002) {
    if (k === 0) set(off, 0, 0, 0);
    return;
  }
  armTo(p, f, sore.arm, mad(GOAL, off, 1, GOAL));
  fk(f.pos, f.rot, f.off);
}

const DANGLES = [0.32, -0.4, 0.2]; // from the middle of the chest: to the side of that arm, up, ahead
/** A forearm that is broken is not carried: the elbow opens and the arm hangs, away from the body, so that everybody sees where it bends. */
function dangle(p, f, dt) {
  for (let k = 0; k < 2; k++) {
    const { hung } = p;
    const holds = f.hand !== 0 && (f.hand < 0 ? 1 : 0) === k && f.w > 0;
    const free = f.alive && !f.down && !f.kick && !holds && p.rest[k * 2 + 1] > 0 && !(f.mended & (k ? WOUND.BONE_ARM_L : WOUND.BONE_ARM_R)) && !(p.sore.arm === k && p.sore.k > 0);
    hung[k] = clamp(hung[k] + (free && p.crack[k * 2 + 1] > 0.07 ? dt / 0.22 : -dt / 0.2), 0, 1);
    if (hung[k] <= 0 || f.off & ((1 << ARMS[k][0]) | (1 << ARMS[k][1]))) continue;
    onPart(f.pos, f.rot, ARMS[k][1], HAND, GOAL);
    const c = Math.cos(f.yaw);
    const s = Math.sin(f.yaw);
    const x = (k ? 1 : -1) * DANGLES[0];
    set(S0, f.pos[CHEST * 3] + x * c + DANGLES[2] * s, f.pos[CHEST * 3 + 1] + DANGLES[1], f.pos[CHEST * 3 + 2] - x * s + DANGLES[2] * c);
    armTo(p, f, k, mix(GOAL, S0, smooth(hung[k]), GOAL));
    fk(f.pos, f.rot, f.off);
  }
}

/** Broken bones: how far each is bent at this moment. */
function bones(p, f, dt) {
  const { feel, crack, rest } = p;
  const have = f.wounds & BONES;
  if (have !== p.bones) {
    for (let k = 0; k < 4; k++) {
      const bit = WOUND.BONE_ARM_R << k;
      if (have & bit && !(p.bones & bit) && rest[k * 2] === 0 && rest[k * 2 + 1] === 0) {
        // It was broken before we came.
        p.struck.part = -1;
        broken(p, k);
        crack[k * 2 + 1] = 9;
      }
      if (!(have & bit)) rest[k * 2] = rest[k * 2 + 1] = 0;
    }
    p.bones = have;
  }
  if (have === 0 && p.gone) return;
  p.gone = have === 0;
  for (let i = 0; i < 8; i++) {
    if (rest[i] === 0) {
      feel.bend[i] = 0;
      feel.loose[i] = 0;
      continue;
    }
    crack[i] += dt;
    const c = crack[i];
    const mended = (f.mended & (WOUND.BONE_ARM_R << (i >> 1))) !== 0;
    const bound = mended ? 0.13 : 1;
    const part = LIMBS[i >> 1][i & 1];
    partQ(f.rot, part, R);
    qRot(R, UP, C);
    // A splint, or a leg that is stood on, holds what is below the break. A forearm that nobody holds swings from it.
    const lower = i === 1 || i === 3;
    const hangs = lower ? smooth((c - 0.055) / 0.11) : 0;
    feel.loose[i] = mended ? 0 : hangs;
    // Round what hits it, back, and it swings out.
    const over = i < 4 ? 20 * DEG : 16 * DEG;
    const at = smooth(c / 0.032) * (rest[i] + over * Math.exp(-Math.max(0, c - 0.05) * (lower ? 6 : 13)) * Math.cos(Math.max(0, c - 0.05) * (lower ? 17 : 27)));
    feel.bend[i] += (at * bound - feel.bend[i]) * (c < 0.5 ? 1 : 1 - Math.exp(-5 * dt));
    // It breaks the way it was struck, and stays like that: a bend to where no elbow bends. What is below it also sinks, so the break is its highest place.
    qRot(R, set(C, p.driven[i * 3], 0, p.driven[i * 3 + 2]), D);
    const sag = i < 4 ? smooth((c - 0.06) / 0.16) * (lower ? 1.1 : 3.2) : 0;
    qRot(R, UP, C);
    mad(D, UP, sag, D);
    mad(D, C, -dot(D, C), D);
    norm(D, D, FRONT);
    feel.side[i * 3] = D[0];
    feel.side[i * 3 + 1] = D[1];
    feel.side[i * 3 + 2] = D[2];
  }
}

/**
 * Whatever happens at once, a second blow while the first one still comes back, say: from one picture to the next nothing that is held, and no hand,
 * goes much further than it really does, or than an arm can throw it.
 */
/** How much of the way home to go in this frame: far is how far it is, at least `slow` and at most `fast` a second, and easing out. */
const homeward = (far, slow, fast, dt) => (far <= slow * dt ? 1 : Math.max(slow * dt, Math.min(fast * dt, far * (1 - Math.exp(-dt / 0.035)))) / far);

/**
 * What a blow has shifted goes home at the pace of an arm. Without this a cut that is over, or a saw that is taken away, would be back where the
 * rules have it from one frame to the next.
 */
function goHome(p, f, dt) {
  const { now, gap } = p;
  sub(f.wp, now.wp, S0);
  qMul(f.wq, qConj(now.wq, R), QW);
  const { q } = gap;
  const far = far1(S0, gap.p);
  const turn = apart(QW, q);
  const quick = p.busy ? 2.5 : 1; // a new blow of theirs has to be seen at once
  const k = len(S0) < len(gap.p) ? homeward(far, 0.9, 3.5 * quick, dt) : 1;
  const a = Math.abs(QW[3]) > Math.abs(q[3]) ? homeward(turn, 3, 10 * quick, dt) : 1;
  if (k === 1 && a === 1) return;
  mix(gap.p, S0, k, S0);
  mad(now.wp, S0, 1, AT.p);
  qMix(q, QW, a, QW);
  qMul(QW, now.wq, AT.q);
  carry(p, f, AT);
}

function steady(p, f, dt) {
  const { drawn, armed, touched, reach } = p;
  const same = f.alive && f.hand !== 0 && p.holds === f.w * 2 + (f.hand < 0 ? 1 : 0);
  const main = f.hand < 0 ? 1 : 0;
  if (same && f.w > 0 && (armed[main] || touched[main])) {
    // A blow on its way is seen where it is, always.
    if (!f.strike && (p.mode === 0 || p.mode === SAW)) goHome(p, f, dt);
    const d = far1(f.wp, drawn.wp);
    const a = apart(f.wq, drawn.wq);
    // Only a blow that lands may throw it about like a whip; what is turned out of somebody's way, or home, is moved by a wrist.
    const lands = f.strike || (p.mode !== 0 && p.t < 0.06);
    const k = Math.min(1, (Math.max(p.pace * 2.2, (lands ? 12 : 7) * dt) + p.stride) / Math.max(d, 1e-6), Math.max(p.spin * 2.2, (lands ? 28 : 13) * dt) / Math.max(a, 1e-6));
    if (k < 0.99) {
      mix(drawn.wp, f.wp, k, AT.p);
      qMix(drawn.wq, f.wq, k, AT.q);
      carry(p, f, AT);
    }
  }
  for (let k = 0; k < 2; k++) {
    const [upper, fore] = ARMS[k];
    if (f.off & ((1 << upper) | (1 << fore))) continue;
    onPart(f.pos, f.rot, fore, HAND, GOAL);
    if (same && (f.w === 0 || k !== main) && (armed[k] || touched[k])) {
      const d = far1(GOAL, reach[k]);
      const most = 13 * dt + p.stride;
      if (d > most) {
        armTo(p, f, k, mix(reach[k], GOAL, most / d, GOAL));
        fk(f.pos, f.rot, f.off);
        onPart(f.pos, f.rot, fore, HAND, GOAL);
      }
    }
    set(reach[k], GOAL[0], GOAL[1], GOAL[2]);
  }
  set(drawn.wp, f.wp[0], f.wp[1], f.wp[2]);
  setQ(drawn.wq, f.wq[0], f.wq[1], f.wq[2], f.wq[3]);
  sub(f.wp, p.now.wp, p.gap.p);
  qMul(f.wq, qConj(p.now.wq, R), p.gap.q);
  p.holds = f.alive && f.hand !== 0 ? f.w * 2 + (f.hand < 0 ? 1 : 0) : -1;
}

/**
 * Turns fighters as they are into fighters as they are to be seen: pos, rot, wp, wq and slide are written over, and each gets `feel`.
 * state: from newContact(), fighters: those of the view, news: what happens in this frame, dt: seconds of the fight since the last one.
 */
export function contact(state, fighters, news, dt) {
  state.frame++;
  for (const f of fighters) {
    let p = personOf(state, f.id);
    if (!p) state.people.push((p = newPerson(f.id)));
    const fresh = p.seen !== state.frame - 1;
    if (fresh && p.seen >= 0) {
      const again = newPerson(f.id);
      state.people[state.people.indexOf(p)] = again;
      p = again;
    }
    p.seen = state.frame;
    if (p.marks === null) {
      p.marks = newMarks();
      p.feel.marks = p.marks;
    }
    remember(p, f, dt, fresh);
    for (const b of p.blows) b.t += dt;
    p.ouch *= Math.exp(-0.9 * dt);
  }
  if (state.people.length > fighters.length + 6) state.people = state.people.filter((p) => p.seen === state.frame);
  told(state, fighters, news);
  for (const f of fighters) {
    const p = personOf(state, f.id);
    const busy = f.strike || f.windup || f.guard !== 0 || f.kick || f.duck || threatened(f, fighters);
    p.busy = busy;
    body(p, f, dt, busy);
    bones(p, f, dt);
  }
  for (const f of fighters) {
    const p = personOf(state, f.id);
    if (p.mode !== 0) strike(p, f, fighters, dt);
    else if (f.kick) boots(f, fighters);
    giveWay(p, f, dt);
    aside(p, f, fighters, dt);
    pastHead(p, f);
    nurse(p, f, dt, p.busy || p.mode !== 0 || pinned(state, f));
    dangle(p, f, dt);
    for (let k = 0; k < 2; k++) {
      if (p.armed[k] || p.fold[k] <= 0) continue;
      if (f.off & ((1 << ARMS[k][0]) | (1 << ARMS[k][1]))) p.fold[k] = 0;
      else {
        onPart(f.pos, f.rot, ARMS[k][1], HAND, GOAL);
        armTo(p, f, k, GOAL);
        fk(f.pos, f.rot, f.off);
      }
    }
    steady(p, f, dt);
    const { feel } = p;
    feel.pain = f.alive ? painOf(f, p.ouch, feel.marks) : 0;
    if (f.stun) feel.dazed = 1;
    f.feel = feel;
  }
  leave(state, fighters, news, dt);
}
