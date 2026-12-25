// Stand-in game states for tools/bench.html, so that art, effects and sound can be built and looked at
// without running a match. Produces the same `view` object that the real client hands to the renderer.
import { ANKLE, PART, PARTS, PART_COUNT, PHASE } from '../shared/constants.js';
import { WEAPONS, WEAPON_LIST } from '../shared/weapons.js';
import { MAPS, Ground, padDelivery, padNext } from '../shared/maps.js';
import { FOREARM, SHIN, THIGH, UPPER_ARM, fk, limb, onPart } from '../shared/rig.js';
import { add, dist, mad, norm, qMul, qRot, qX, qY, qYZ, qZ, qZY, sub, yawDir } from '../shared/math3.js';
import {
  blendHold, elbowPole, freeHand, guardHold, gunHold, limitHold, makeFrame, makeHold, readyHold, slashHold, stabHold, throwHold, trunk,
} from '../shared/pose.js';

const put = (arr, i, v) => arr.set(v, i * v.length);

/**
 * One fighter in a named pose.
 *   pose: 'ready' | 'guard' | 'guardLeft' | 'guardHigh' | 'windup' | 'slash' | 'follow' | 'stab' | 'aim' | 'throw'
 *       | 'run' | 'leap' | 'down' | 'cheer'
 *   o: {id, p: [x,y,z] feet, yaw, w: weapon key, color, hat, skin, name, line: [ax, ay, bx, by], off: [part keys], u,
 *       kit: [head, body, arms, legs], worn: [4 x bool], wounds, mended, gush (bits, see shared/injury.js), nerve: 0..1}
 */
export function mockFighter(pose, o = {}) {
  const w = WEAPONS[o.w || 'sword'];
  const p = o.p || [0, 0, 0];
  const yaw = o.yaw || 0;
  const fr = makeFrame(yaw);
  const pos = new Float32Array(33);
  const rot = new Float32Array(44);
  const legless = (o.off || []).filter((k) => k.startsWith('thigh')).length === 2;
  let hip = pose === 'leap' ? 1.25 : pose === 'run' ? 0.93 : 0.92;
  if (legless) hip = 0.3;
  const pelvis = [p[0], p[1] + hip, p[2]];
  const target = mad(add(p, [0, 1.3, 0]), fr.f, o.range || 1.6);
  const spine = { twist: -0.28, bend: 0.08, tilt: 0 };
  const line = o.line || [-0.5, 0.35, 0.5, -0.25];
  const onPlane = (x, y) => [target[0] + fr.r[0] * x, target[1] + y, target[2] + fr.r[2] * x];
  const A = onPlane(line[0], line[1]);
  const B = onPlane(line[2], line[3]);
  const u = o.u ?? { windup: 0.04, slash: 0.6, follow: 0.96, stab: 1, throw: 0.1 }[pose] ?? 0;
  const swinging = pose === 'windup' || pose === 'slash' || pose === 'follow';
  if (swinging) trunk(w, fr, A, B, u, spine);
  if (pose === 'run') spine.bend = 0.28;
  if (pose === 'leap') spine.bend = -0.25;
  const qp = qY(yaw + spine.twist * 0.35);
  const qc = qMul(qY(yaw + spine.twist), qMul(qX(spine.bend), qZ(-spine.tilt)));
  put(rot, PART.PELVIS, qp);
  put(rot, PART.CHEST, qc);
  put(rot, PART.HEAD, qMul(qY(yaw), qX(0.05)));
  put(pos, PART.PELVIS, pelvis);
  for (let i = 3; i < PART_COUNT; i++) rot[i * 4 + 3] = 1;
  fk(pos, rot);

  const shoulder = (side) => onPart(pos, rot, PART.CHEST, PARTS[side > 0 ? PART.ARM_R : PART.ARM_L].fromParent);
  const S = shoulder(1);
  const aim = norm(sub(target, S));
  const hold = makeHold();
  const rel = (q) => sub(q, S);
  if (pose.startsWith('guard')) guardHold(w, fr, aim, { guard: null, guardLeft: Math.PI * 0.9, guardHigh: Math.PI / 2 }[pose], 1, hold);
  else if (swinging) slashHold(w, rel(A), rel(B), u, 1, hold);
  else if (pose === 'stab') stabHold(w, fr, rel(target), u, 1, false, hold);
  else if (pose === 'aim') gunHold(w, fr, aim, o.kick || 0, 1, hold);
  else if (pose === 'throw') throwHold(w, fr, aim, u, 1, hold);
  else readyHold(w, fr, aim, 1, hold);
  if (pose === 'cheer') {
    hold.h = [fr.r[0] * 0.12, 0.52, fr.r[2] * 0.12];
    hold.z = [0, 1, 0];
    hold.y = [-fr.f[0], 0, -fr.f[2]];
  }
  limitHold(hold);
  const qa = [0, 0, 0, 1];
  const qb = [0, 0, 0, 1];
  const hand = add(S, hold.h);
  const slide = w.grip || 0;
  const wq = qZY(hold.z, hold.y);
  const wp = add(hand, qRot(wq, [0, 0, -slide]));
  limb(S, hand, UPPER_ARM, FOREARM, elbowPole(fr, 1, [0, 0, 0]), -1, qa, qb);
  put(rot, PART.ARM_R, qa);
  put(rot, PART.FORE_R, qb);
  const SL = shoulder(-1);
  const hl = w.grip2 !== null && pose !== 'cheer' ? add(wp, qRot(wq, [0, 0, w.grip2])) : add(SL, pose === 'cheer' ? [-fr.r[0] * 0.2, 0.5, -fr.r[2] * 0.2] : freeHand(w, fr, -1, swinging ? 0.8 : 0, [0, 0, 0]));
  limb(SL, hl, UPPER_ARM, FOREARM, elbowPole(fr, -1, [0, 0, 0]), -1, qa, qb);
  put(rot, PART.ARM_L, qa);
  put(rot, PART.FORE_L, qb);

  const feet = {
    run: [[-0.12, 0.42, -0.42], [0.1, 0.09, 0.4]],
    leap: [[-0.12, 0.95, 0.62], [0.12, 0.8, 0.5]],
  }[pose] || [[-0.17, 0.075, -0.24], [0.15, 0.075, 0.2]];
  [[PART.THIGH_R, PART.SHIN_R, 0], [PART.THIGH_L, PART.SHIN_L, 1]].forEach(([a, b, i]) => {
    const hipJ = onPart(pos, rot, PART.PELVIS, PARTS[a].fromParent);
    const f = feet[i];
    const ankle = [p[0] - fr.r[0] * f[0] + fr.f[0] * f[2], p[1] + f[1], p[2] - fr.r[2] * f[0] + fr.f[2] * f[2]];
    limb(hipJ, ankle, THIGH, SHIN, mad(fr.f, fr.r, i ? -0.25 : 0.25), 1, qa, qb);
    put(rot, a, qa);
    put(rot, b, qb);
  });

  if (pose === 'down') {
    // Flat on the back with loose limbs.
    const lay = qMul(qY(yaw), qX(-Math.PI / 2));
    const loose = [0.2, 0, 0, -0.9, -0.5, 0.7, -0.9, 0.35, 0.5, -0.15, 0.2];
    for (let i = 0; i < PART_COUNT; i++) put(rot, i, qMul(lay, qMul(qZ(i > 2 && i < 7 ? (i < 5 ? 0.9 : -1.1) : loose[i] * 0.4), qX(loose[i] * 0.5))));
    put(pos, PART.PELVIS, [p[0], p[1] + 0.16, p[2]]);
  }
  fk(pos, rot);

  let off = 0;
  for (const key of o.off || []) {
    const i = PART[{ head: 'HEAD', armR: 'ARM_R', foreR: 'FORE_R', armL: 'ARM_L', foreL: 'FORE_L', thighR: 'THIGH_R', shinR: 'SHIN_R', thighL: 'THIGH_L', shinL: 'SHIN_L' }[key]];
    off |= 1 << i;
    // The severed piece lies on the floor beside its owner.
    const q = qMul(qY(yaw + i), qX(Math.PI / 2));
    for (let j = i; j < PART_COUNT; j++) {
      let k = j;
      while (k > i) k = PARTS[k].parent;
      if (k === i && !(i === 0 && j > 0)) put(rot, j, q);
    }
    put(pos, i, [p[0] + Math.sin(i * 2.4) * 0.8, p[1] + PARTS[i].r, p[2] + Math.cos(i * 2.4) * 0.8]);
  }
  fk(pos, rot, off);

  return {
    id: o.id ?? 0, pid: o.id ?? 0, name: o.name || 'Player', color: o.color ?? 0, hat: o.hat ?? 0, skin: o.skin ?? 0, team: o.team ?? -1, me: !!o.me,
    pos, rot, off, hurt: new Float32Array(11).fill(o.hurt || 0), blood: o.blood ?? 100, puff: o.puff ?? 80, charge: pose === 'windup' ? 1 : 0,
    w: w.id, wp, wq, slide, hand: 1, ammo: w.ammo || 0, fuel: 1,
    alive: pose !== 'down', down: pose === 'down', guard: pose.startsWith('guard') ? 1 : 0, stun: !!o.stun, strike: pose === 'slash' || pose === 'stab', heavy: !!o.heavy,
    dash: pose === 'leap', running: !!o.running, protect: false, frozen: false, vel: pose === 'run' ? yawDir(yaw).map((v) => v * 5) : [0, 0, 0], yaw, look: target, dead: 0, air: pose === 'leap', windup: pose === 'windup',
    stepping: false, duck: false, butt: false, kick: false, low: false, slack: false, riposte: false, aiding: !!o.aid, aid: o.aid ?? 0, nerve: o.nerve ?? 0, bottle: o.bottle ?? 0,
    wounds: o.wounds ?? 0, mended: o.mended ?? 0, gush: o.gush ?? 0, doll: o.doll || [0, 0, 0, 0, 0, 0, 0], kit: o.kit || [0, 0, 0, 0], worn: o.worn || [false, false, false, false],
  };
}

/** A complete view: fighters given as [pose, options] pairs, on a named map at clock time t. */
export function mockView({ map = 'pub', t = 5, fighters = [], arms = 'all', items = [] } = {}) {
  const m = MAPS[map];
  const ground = new Ground(m).at(t, 1 / 60);
  return {
    t, time: t, dt: 1 / 60, slow: 1, map, phase: PHASE.FIGHT, arms, fogStart: 45, me: 0, ground,
    fighters: fighters.map(([pose, o], i) => mockFighter(pose, { id: i, color: i, hat: i, skin: i % 6, me: i === 0, ...o })),
    items: items.map((it, i) => ({ id: i, w: WEAPONS[it.w].id, p: it.p, q: it.q || [0, 0, 0, 1], flying: !!it.flying, stuck: !!it.stuck, fuse: it.fuse || 0, near: !!it.near })),
    shots: [],
    birds: [],
    pads: m.pads.map((pad) => {
      const now = padDelivery(pad, t, arms);
      const next = padNext(pad, t, arms);
      return { p: ground.place(pad), set: pad.set, w: now ? WEAPONS[now.key].id : -1, next: next ? WEAPONS[next.key].id : -1, in: next ? next.in : 0 };
    }),
    tea: m.tea.map((c) => ({ p: ground.place(c), on: t > 20, in: Math.max(0, 20 - t) })),
  };
}

export const POSES = ['ready', 'guard', 'guardLeft', 'guardHigh', 'windup', 'slash', 'follow', 'stab', 'aim', 'throw', 'run', 'leap', 'down', 'cheer'];
export const ALL_WEAPONS = WEAPON_LIST.map((w) => w.key);
export { ANKLE, dist, qYZ };
