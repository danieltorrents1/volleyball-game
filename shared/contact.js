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
// weapons with the arms behind them (strike.js), then the hands that have nothing to do (nurse).
import { ANKLE, HAND, PART, PARTS, PART_COUNT, clamp, smooth } from './constants.js';
import { WOUND } from './injury.js';
import { BONES, BUTT, CUT, FAR, KICK, ONE, SAW, broken, copy, earlier, newPerson, personOf, remember, told } from './landing.js';
import { cross, dot, len, mad, mix, norm, qConj, qMix, qMul, qRot, qRotInv, set, setQ, sub, vectorQ } from './math3.js';
import { FOREARM, SHIN, THIGH, UPPER_ARM, fk, onPart, partQ } from './rig.js';
import { armTo, aside, boots, carry, grip, held2, pastHead, strike } from './strike.js';
import {
  A, ARMS, B, C, D, FRONT, LEGS, LIMBS, LONG, N, P0, P1, Q, R, S0, S1, SKIN, UP, Z, about, airTo, apart, between, far1, limb, newPlace, putQ, swell, turnPart, wide,
} from './touch.js';
import { BRUISE, leave, newMarks } from './wounds.js';

const DEG = Math.PI / 180;
const { HEAD, CHEST, PELVIS, ARM_R, FORE_R, ARM_L, FORE_L, THIGH_R, SHIN_R, THIGH_L, SHIN_L } = PART;

/** How far a trunk or a limb is turned at most from how it can be hit (and see FAR). */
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
const SHOULDER = [0, 0, 0];
const AT = newPlace();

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
    if (kind === 'guard') {
      // Stopped with what they hold: the elbows fold, the shoulders take the rest, the knees give a little and the chin goes down.
      const e = swell(t - 0.02, 0.06, 0.05, 0.3) * force;
      tip(FOLD, A, 9 * DEG * e);
      mad(LEAN, A, 0.05 * e, LEAN);
      WHIP[0] += 9 * DEG * e;
      drop += 0.04 * e;
      if (f.w === 0) for (let n = 0; n < 2; n++) mad(DENT[n], A, 0.05 * e, DENT[n]);
      continue;
    }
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
      const round = belly || b.neck ? 0 : kind === 'blunt' ? 1 : kind === 'punch' ? 0.5 : 0;
      let e = slow ? 0.45 * swell(t - 0.02, 0.07, 0.1, 0.3) + 0.55 * swell(t - 0.08, 0.16, belly ? 0.35 : 0.12, 0.55) : swell(t - 0.01, 0.075, 0.06 + 0.18 * round, 0.4 + 0.1 * round);
      e += (swell(t - 0.01, 0.09, 0.75, 0.7) - e) * load;
      const much = (belly ? (slow ? 21 : sharp ? 11 : 17) : b.neck ? 6 : slow ? (kind === 'shot' ? 10 : 7) : sharp ? 8 : kind === 'punch' ? 17 : round ? 26 : 14) + load * (belly ? 14 : 9);
      tip(FOLD, B, much * DEG * Math.min(1.15, 0.45 + force * 0.6) * e);
      mad(LEAN, A, (belly ? 0.1 + 0.03 * load : kind === 'blunt' || kind === 'kick' ? 0.045 : 0.03) * Math.min(1.1, 0.4 + force * 0.65) * e, LEAN);
      // Ribs under a bat or a fist: hips and head stay behind, so the trunk bends round it like a C, and stays bent while they stumble away.
      if (round > 0) tip(TIP, A, 14 * round * DEG * Math.min(1.1, 0.45 + force * 0.6) * e);
      // The head stays behind and looks at it.
      const late = swell(t, 0.05, 0.03, 0.13);
      tip(TILT, B, 11 * DEG * force * late);
      if (front > -0.3) WHIP[0] += (belly ? 15 : 9) * DEG * Math.min(1, 0.4 + force * 0.6) * swell(t - 0.09, 0.14, 0.25, 0.5);
      else WHIP[0] -= 16 * DEG * swell(t - 0.02, 0.08, 0.1, 0.4);
      // Hit beside the middle, the trunk turns with it.
      FOLD[1] += clamp((b.p[2] * C[0] - b.p[0] * C[2]) * 90, -11, 11) * DEG * force * swell(t - 0.01, 0.07, 0.06, 0.35);
      // The knees go soft, and with them the arms.
      if (belly) drop += (0.045 * Math.min(1, 0.5 + force * 0.5) + 0.06 * load) * e;
      else drop += ((0.02 + 0.03 * round) * force + 0.04 * load) * e;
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
    FOLD[1] += clamp(right * C[2] * 9 + C[0] * 3, -9, 9) * DEG * e * (upper ? (kind === 'shot' ? 2.2 : 1) : 0.6); // a bullet throws the shoulder back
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
    for (let m = 0; m < 3; m++) C[m] = (S1[m] - (P0[m] + P1[m]) / 2) * 6 + C[m] * 0.2;
    // A blow drives it aside, never round to the back: from the front it only gives way.
    norm(C, C, FRONT);
    const back = Math.min(0, dot(C, KNEE[n]));
    for (let m = 0; m < 3; m++) C[m] += (KNEE[n][m] - C[m] * back) * 0.5 * k;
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

/** What was held in the way is beaten back, and comes again. */
function giveWay(p, f, dt) {
  if (p.beaten > 1) return;
  p.beaten += dt;
  if (f.w === 0 || p.mode !== 0) return;
  const k = p.gave * (p.snaps ? swell(p.beaten, 0.045, 0.06, 0.24) : swell(p.beaten - 0.03, 0.07, 0.03, 0.18));
  if (Math.abs(k) < 0.001) return;
  mad(f.wp, p.way, k, AT.p);
  // The end nobody holds gives most.
  qRot(f.wq, LONG, Z);
  cross(Z, p.way, C);
  const l = len(C);
  if (l > 0.05) qMul(about(mad(NIL, C, 1 / l, C), k * 2.2, Q), f.wq, AT.q);
  else setQ(AT.q, f.wq[0], f.wq[1], f.wq[2], f.wq[3]);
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
    for (let k = 0; k < 2; k++) {
      const cut = f.wounds & ~f.mended & (k ? WOUND.TENDON_ARM_L : WOUND.TENDON_ARM_R);
      feel.torn[k] = clamp(feel.torn[k] + (cut ? dt / 0.35 : -dt / 0.6), 0, 1);
    }
    feel.pain = f.alive ? painOf(f, p.ouch, feel.marks) : 0;
    if (f.stun) feel.dazed = 1;
    f.feel = feel;
  }
  leave(state, fighters, news, dt);
}
