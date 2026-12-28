// The weapon that has met something, and the arm behind it: where it stops, how it goes in and comes out, how it goes home without
// passing through anybody, and how hands and boots get to where they are wanted. The other half of contact.js, which calls it.
import { ANKLE, HAND, PART, PARTS, PART_COUNT, clamp, smooth } from './constants.js';
import { BUTT, CUT, FAR, KICK, SAW, SOLE, STAB, STOP, fighterOf, thickOf, tipOf } from './landing.js';
import { cross, dot, len, mad, mix, norm, qConj, qFromTo, qMul, qRot, qRotInv, set, setQ, sub, vectorQ } from './math3.js';
import { FOREARM, SHIN, THIGH, UPPER_ARM, fk, onPart, partQ } from './rig.js';
import {
  A, ARMS, B, C, D, FRONT, HALF, LEGS, LONG, N, NEAR, P0, P1, POS, Q, R, S0, S1, SKIN, UP, X, Y, Z, about, airTo, entryOf, far1, limb, nearest, newPlace, onPlace,
  place, swell, turnPart,
} from './touch.js';
import { WEAPON_LIST } from './weapons.js';

const { HEAD, CHEST, PELVIS, FORE_R, FORE_L, THIGH_R, SHIN_R, THIGH_L, SHIN_L } = PART;
const XX = [1, 0, 0];
const NIL = [0, 0, 0];
const TIP = [0, 0, 0];
const GOAL = [0, 0, 0];
const QC = [0, 0, 0, 1];
const QH = [0, 0, 0, 1];
const TRUE = new Float64Array(PART_COUNT * 3);

/** The weapon is where the main hand is. */
export function grip(f) {
  const fore = f.hand < 0 ? FORE_L : FORE_R;
  onPart(f.pos, f.rot, fore, HAND, A);
  qRot(f.wq, LONG, Z);
  mad(A, Z, -f.slide, f.wp);
}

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
export function armTo(p, f, k, to) {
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
export function held2(p, f) {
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
export function boots(f, fighters) {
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
export function carry(p, f, at) {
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

export function strike(p, f, fighters, dt) {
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
    const air = airTo(p.touch.p, p.touch.q, p.lo, p.hi, p.thick, foe.pos, foe.rot, p.part) + p.deep;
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
export function aside(p, f, fighters, dt) {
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
export function pastHead(p, f) {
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
