// From the simulation's eleven stiff parts to a whole person: where every bone of the skeleton is, down to the last finger
// joint. The simulation decides what happens; this file only decides what it looks like: hands close round what they
// hold, wrists stay within what a wrist can do, shoulders follow the arm, feet stand still.
//
// Pure arithmetic on what a snapshot tells about a fighter. The same input gives the same output, nothing is allocated,
// and what has to be remembered between two frames is in the state that the caller keeps (newFigure).
//
// Limbs run along their own -y axis, +z is the front (for hands and fingers the side of the thumb): see skeleton.js.
import { ANKLE, HAND, PART, PARTS, clamp, smooth, wrapAngle } from './constants.js';
import { EASY, FIST, GRIPS, thumb, wrap } from './grip.js';
import { add, cross, dot, len, mad, mix, norm, qBasis, qConj, qFromTo, qMix, qMul, qRot, qYZ, set, setQ, sub } from './math3.js';
import { SKELETON } from './skeleton.js';
import { WEAPON_LIST } from './weapons.js';

export const BONES = SKELETON.length;

const DEG = Math.PI / 180;
const PALM = 0.012; // half the thickness of a palm
const SOLE = 0.07; // height of the ankle over the sole
const SETTLE = 0.11; // seconds from one way of holding something to another
/** How far a wrist goes, in radians: up and down, towards the little finger, towards the thumb. */
export const WRIST = { flex: 66 * DEG, little: 38 * DEG, thumb: 25 * DEG };
/** How far a forearm turns from thumb up: palm down, and palm up. */
const TURN = { in: 78 * DEG, out: 84 * DEG };
/** Where a hand's state of mind differs, its pose is blended. */
const FREE = 0;
const HOLD = 1;
const CLENCH = 2;
const PRESS = 3;
const LIMP = 4;
const REGRIP = 9999;

// ---------------------------------------------------------------- what the skeleton looks like at rest

const INDEX = {};
SKELETON.forEach((b, i) => {
  INDEX[b.name] = i;
});
const find = (name) => INDEX[name] ?? -1;
const restOf = (name) => SKELETON[INDEX[name]].rest;

/** Per bone: turns our idea of its axes at rest into the skeleton's own, as a rotation. */
const FIX = SKELETON.map((b) => [...b.q]);
const KNOWN = SKELETON.map(() => false);

/** Bone `name` is posed by a frame that at rest has its y axis along y and its z axis near z. */
function plan(name, y, z) {
  const i = find(name);
  if (i < 0) return i;
  KNOWN[i] = true;
  qMul(qConj(qYZ(norm(y), z)), SKELETON[i].q, FIX[i]);
  return i;
}

const UP = [0, 1, 0];
const FRONT = [0, 0, 1];
/** Trunk: bones between hips and head, and how far up between pelvis and chest they are. */
const TRUNK = [['LowerTorso', 0], ['Spine', -1], ['UpperTorso', 1]].map(([name, k]) => {
  const bone = plan(name, UP, FRONT);
  if (bone < 0) return null;
  const { rest } = SKELETON[bone];
  return { bone, rest, k: k < 0 ? clamp((rest[1] - 0.93) / 0.3, 0.3, 0.7) : k };
}).filter((t) => t !== null);
const NECK = { bone: plan('Neck', UP, FRONT), rest: find('Neck') < 0 ? null : restOf('Neck') };
const SKULL = { bone: plan('Head', UP, FRONT), rest: restOf('Head') };

const RX = [0, 0, 0];
/** The angle about y from axis z to vector v. */
function rollOf(y, z, v) {
  cross(y, z, RX);
  return Math.atan2(dot(v, RX), dot(v, z));
}

const FINGERS = ['Index', 'Middle', 'Ring', 'Pinky'];
const THICK = [[0.0098, 0.0092, 0.0078], [0.0102, 0.0092, 0.0078], [0.0094, 0.0084, 0.0072], [0.0082, 0.0072, 0.0062]];

const ARMS = [1, -1].map((side) => {
  const name = side > 0 ? 'Right' : 'Left';
  const shoulder = restOf(`${name}UpperArm`);
  const elbow = restOf(`${name}LowerArm`);
  const wrist = restOf(`${name}Hand`);
  const knuckles = FINGERS.map((f) => restOf(`${name}${f}1`));
  const middle = [0, 1, 2].map((i) => (knuckles[0][i] + knuckles[1][i] + knuckles[2][i] + knuckles[3][i]) / 4);
  const across = sub(knuckles[0], knuckles[3]);
  // The hand's own axes.
  const y = norm(sub(wrist, middle));
  const x = norm(cross(y, across));
  const z = cross(x, y);
  const local = (v, out = [0, 0, 0]) => set(out, dot(v, x) * side, dot(v, y), dot(v, z)); // out of the palm, to the wrist, to the thumb
  const u = norm(sub(elbow, shoulder));
  const f = norm(sub(wrist, elbow));
  // The elbow is a hinge: both halves of the arm face the way it bends.
  let bend = mad(f, u, -dot(f, u));
  if (len(bend) < 0.12) bend = [0, 0, 1];
  const inner = mad(bend, f, -dot(bend, f));
  if (dot(inner, bend) < 0) set(inner, -inner[0], -inner[1], -inner[2]);
  const clavicle = find(`${name}Clavicle`);
  const root = clavicle < 0 ? [side * -0.03, 1.44, 0.03] : restOf(`${name}Clavicle`);
  const fingers = FINGERS.map((key, n) => {
    const at = [1, 2, 3].map((k) => restOf(`${name}${key}${k}`));
    const l = [len(sub(at[1], at[0])), len(sub(at[2], at[1])), SKELETON[INDEX[`${name}${key}3`]].long];
    const last = norm(sub(at[2], at[1]));
    const dirs = [sub(at[1], at[0]), sub(at[2], at[1]), last].map((d) => norm(d));
    const knuckle = local(sub(at[0], wrist));
    return {
      bones: dirs.map((d, k) => plan(`${name}${key}${k + 1}`, [-d[0], -d[1], -d[2]], z)),
      p: knuckle[0], y: knuckle[1], z: knuckle[2], l, t: THICK[n],
      splay: clamp(local(dirs[0])[2], -0.3, 0.3),
    };
  });
  const at = [1, 2, 3].map((k) => restOf(`${name}Thumb${k}`));
  const dirs = [norm(sub(at[1], at[0])), norm(sub(at[2], at[1]))];
  dirs.push(dirs[1]);
  const base = local(sub(at[0], wrist));
  // At rest its nail looks to the side of the thumb and a little to the back of the hand.
  const nail = [0, 1, 2].map((i) => z[i] - x[i] * side * 0.5 - y[i] * 0.2);
  const own = local(nail);
  norm(own, own);
  return {
    side, clavicle, root, fingers,
    arm: side > 0 ? PART.ARM_R : PART.ARM_L,
    fore: side > 0 ? PART.FORE_R : PART.FORE_L,
    out: sub(PARTS[side > 0 ? PART.ARM_R : PART.ARM_L].joint, root),
    clav: plan(`${name}Clavicle`, sub(root, PARTS[side > 0 ? PART.ARM_R : PART.ARM_L].joint), FRONT),
    upper: plan(`${name}UpperArm`, [-u[0], -u[1], -u[2]], bend),
    lower: plan(`${name}LowerArm`, [-f[0], -f[1], -f[2]], inner),
    hand: plan(`${name}Hand`, y, z),
    l1: len(sub(elbow, shoulder)),
    l2: len(sub(wrist, elbow)),
    /** How the hand is turned against the forearm at rest. */
    roll: rollOf([-f[0], -f[1], -f[2]], inner, z),
    ky: (fingers[0].y + fingers[1].y + fingers[2].y + fingers[3].y) / 4,
    kz: (fingers[0].z + fingers[3].z) / 2,
    kp: (fingers[0].p + fingers[1].p + fingers[2].p + fingers[3].p) / 4,
    thumb: {
      bones: dirs.map((d, k) => plan(`${name}Thumb${k + 1}`, [-d[0], -d[1], -d[2]], nail)),
      p: base[0], y: base[1], z: base[2],
      l: [len(sub(at[1], at[0])), len(sub(at[2], at[1])), SKELETON[INDEX[`${name}Thumb3`]].long],
      easy: [...local(dirs[0]), ...local(dirs[1]), ...local(dirs[2]), ...own],
    },
  };
});

const LEGS = [1, -1].map((side) => {
  const name = side > 0 ? 'Right' : 'Left';
  const hip = restOf(`${name}UpperLeg`);
  const knee = restOf(`${name}LowerLeg`);
  const ankle = restOf(`${name}Foot`);
  return {
    side,
    thigh: side > 0 ? PART.THIGH_R : PART.THIGH_L,
    shin: side > 0 ? PART.SHIN_R : PART.SHIN_L,
    hip: PARTS[side > 0 ? PART.THIGH_R : PART.THIGH_L].joint,
    upper: plan(`${name}UpperLeg`, sub(hip, knee), FRONT),
    lower: plan(`${name}LowerLeg`, sub(knee, ankle), FRONT),
    foot: plan(`${name}Foot`, UP, FRONT),
    half: side > 0 ? 4 : 6,
    l1: len(sub(knee, hip)),
    l2: len(sub(ankle, knee)),
  };
});

/** Bones that only move with the one they hang from, with a turn of their own at most: eyes, a jaw, toes. */
const RIDERS = SKELETON.map((b, bone) => bone).filter((bone) => !KNOWN[bone]).map((bone) => {
  const b = SKELETON[bone];
  const p = SKELETON[Math.max(b.parent, 0)];
  const back = qConj(p.q);
  return { bone, parent: Math.max(b.parent, 0), at: qRot(back, sub(b.rest, p.rest)), q: qMul(back, b.q), what: b.name === 'Jaw' ? 1 : b.name.endsWith('Eye') ? 2 : 0 };
});

// ---------------------------------------------------------------- what is remembered between two frames

const newHand = () => ({
  mode: -1, // what it was doing, and with which weapon
  since: 1, // seconds since that changed
  q: [0, 0, 0, 1], // the hand against the forearm, as shown last
  p: [0, 0, 0], // middle of the palm in the forearm's space, as shown last
  dq: [0, 0, 0, 1], // how far that was from where it should have been when it changed
  phi: 0, // how far the hand has turned on the handle
  lean: 0, // how far the handle lies across the palm
  roll: 0, // the forearm's turn, counted from the rest pose
  top: [0, 1, 0], // which way the back of the weapon looked
  swing: 0, // how far the elbow has moved out of the way
  ease: 0, // and how far it would like to
  bend: new Float64Array(12), // finger joints
  thumb: [[0, 0, 0, 1], [0, 0, 0, 1], [0, 0, 0, 1]], // its three bones in the space of a right hand
  both: 0,
});
const newFoot = () => ({ down: 0, at: [0, 0, 0], turn: 0, pitch: 0, knee: [0, 0, 1], q: [0, 0, 0, 1], up: 1, shuffle: false });

/** One of these per person, kept by whoever draws them. */
export const newFigure = () => ({
  fresh: true,
  time: 0,
  turn: 0, // which arm looks for a better place for its elbow: one at a time, it is most of the work
  hands: [newHand(), newHand()],
  feet: [newFoot(), newFoot()],
  face: new Float64Array(10), gone: 0,
  ache: 0, // seconds that something has hurt badly
  blink: 1.5,
  blood: 0,
  wince: 0,
  /**
   * The lower half of every long bone, as twelve numbers each: right arm, left arm, right leg, left leg, of each the upper bone first. They are
   * the same as those of the bone itself until it is broken: a mesh that hangs everything below the middle of the bone on its half bends there.
   */
  halves: new Float64Array(8 * 12),
  /** For the test benches: for each arm the wrist (up and down, sideways), how far it fell short, the turn of the forearm; then how askew the weapon sits in each hand. */
  told: new Float64Array(10),
});
const LONE = newFigure();

// ---------------------------------------------------------------- arithmetic without garbage

const X = [0, 0, 0];
const Y = [0, 0, 0];
const Z = [0, 0, 0];
const Q = [0, 0, 0, 1];
const QP = [0, 0, 0, 1];

/** Writes bone b: rotation q of our own axes, at position p. */
function put(out, b, q, p) {
  if (b < 0) return;
  qMul(q, FIX[b], QP);
  write(out, b, QP, p);
}

function write(out, b, q, p) {
  const o = b * 12;
  const [x, y, z, w] = q;
  out[o] = 1 - 2 * (y * y + z * z);
  out[o + 1] = 2 * (x * y - z * w);
  out[o + 2] = 2 * (x * z + y * w);
  out[o + 3] = 2 * (x * y + z * w);
  out[o + 4] = 1 - 2 * (x * x + z * z);
  out[o + 5] = 2 * (y * z - x * w);
  out[o + 6] = 2 * (x * z - y * w);
  out[o + 7] = 2 * (y * z + x * w);
  out[o + 8] = 1 - 2 * (x * x + y * y);
  out[o + 9] = p[0];
  out[o + 10] = p[1];
  out[o + 11] = p[2];
}

/** The rotation with its y axis along y and its z axis as near as possible to z. */
function axes(y, z, out) {
  norm(y, Y, UP);
  cross(Y, z, X);
  if (len(X) < 1e-6) cross(Y, Math.abs(Y[2]) < 0.9 ? FRONT : UP, X);
  norm(X, X);
  cross(X, Y, Z);
  return qBasis(X, Y, Z, out);
}

const partQ = (f, i, out) => setQ(out, f.rot[i * 4], f.rot[i * 4 + 1], f.rot[i * 4 + 2], f.rot[i * 4 + 3]);
/** World place of a point given in the bind pose, carried by part i with rotation q. */
function carried(f, i, q, rest, out) {
  const c = PARTS[i].pos;
  set(out, rest[0] - c[0], rest[1] - c[1], rest[2] - c[2]);
  qRot(q, out, out);
  return set(out, out[0] + f.pos[i * 3], out[1] + f.pos[i * 3 + 1], out[2] + f.pos[i * 3 + 2]);
}
/** The same for a point in the part's own space. */
function onPart(f, i, q, v, out) {
  qRot(q, v, out);
  return set(out, out[0] + f.pos[i * 3], out[1] + f.pos[i * 3 + 1], out[2] + f.pos[i * 3 + 2]);
}

/**
 * Two bones from a to b, bent towards pole: writes the middle joint, and returns how far b is out of reach.
 */
function reach(a, b, l1, l2, pole, joint) {
  sub(b, a, D);
  const far = len(D);
  const d = clamp(far, Math.abs(l1 - l2) + 0.01, l1 + l2 - 0.0008);
  norm(D, D, DOWN);
  mad(pole, D, -dot(pole, D), P);
  norm(P, P, FRONT);
  const c = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
  const s = Math.sqrt(1 - c * c) * l1;
  mad(a, D, c * l1, joint);
  mad(joint, P, s, joint);
  cross(D, P, HINGE);
  return far - d;
}
/** Where a middle joint points: as it is bent, or, when the limb is straight, the way it would bend. */
function bent(a, joint, b, would, out) {
  return set(out, (joint[0] - (a[0] + b[0]) / 2) * 6 + would[0] * 0.2, (joint[1] - (a[1] + b[1]) / 2) * 6 + would[1] * 0.2, (joint[2] - (a[2] + b[2]) / 2) * 6 + would[2] * 0.2);
}

const HINGE = [0, 0, 0]; // the axis that the middle joint turns about
const DOWN = [0, -1, 0];
const D = [0, 0, 0];
const P = [0, 0, 0];

/** Turns q to `want`, by `most` radians at the most. */
function turnTo(q, want, most) {
  const far = 2 * Math.acos(Math.min(1, Math.abs(q[0] * want[0] + q[1] * want[1] + q[2] * want[2] + q[3] * want[3])));
  return qMix(q, want, far > most ? most / far : 1, q);
}

// ---------------------------------------------------------------- the whole person

const QC = [0, 0, 0, 1];
const QH = [0, 0, 0, 1];
const V = [0, 0, 0];

/**
 * Fills `out` with twelve numbers per bone (rotation as three rows, then position) for fighter f as a snapshot holds it.
 * s: the state from newFigure(), dt: seconds since the last call, ground: the map's Ground; without them you get the
 * bare pose, with no blending and with the feet as the shins have them.
 */
export function figure(f, out, s = null, dt = 0, ground = null) {
  const me = s || LONE;
  if (!s) LONE.fresh = true;
  if (me.fresh) dt = 1;
  me.time += me.fresh ? 0 : dt;
  me.turn = 1 - me.turn;
  partQ(f, PART.PELVIS, QP0);
  partQ(f, PART.CHEST, QC);
  trunk(f, out);
  for (let k = 0; k < 2; k++) leg(f, out, me, me.feet[k], LEGS[k], dt, ground, me.fresh);
  for (let k = 0; k < 2; k++) arm(f, out, me, k, dt);
  face(f, me, dt);
  for (const r of RIDERS) ride(out, r, me.face);
  me.fresh = false;
  return out;
}
const QP0 = [0, 0, 0, 1];

function trunk(f, out) {
  for (const t of TRUNK) {
    qMix(QP0, QC, t.k, Q);
    if (t.k >= 1) carried(f, PART.CHEST, QC, t.rest, V);
    else if (t.k <= 0) carried(f, PART.PELVIS, QP0, t.rest, V);
    else {
      carried(f, PART.CHEST, QC, t.rest, V);
      carried(f, PART.PELVIS, QP0, t.rest, P);
      mix(P, V, t.k, V);
    }
    put(out, t.bone, Q, V);
  }
  partQ(f, PART.HEAD, QH);
  if (NECK.bone >= 0) {
    carried(f, PART.CHEST, QC, NECK.rest, V);
    if (f.off & 1) setQ(Q, QC[0], QC[1], QC[2], QC[3]);
    else qMix(QC, QH, 0.45, Q);
    put(out, NECK.bone, Q, V);
  }
  carried(f, PART.HEAD, QH, SKULL.rest, V);
  put(out, SKULL.bone, QH, V);
}

function ride(out, r, looks) {
  const o = r.parent * 12;
  const { at, q } = r;
  for (let i = 0; i < 3; i++) V[i] = out[o + i * 3] * at[0] + out[o + i * 3 + 1] * at[1] + out[o + i * 3 + 2] * at[2] + out[o + 9 + i];
  set(X, out[o], out[o + 3], out[o + 6]);
  set(Y, out[o + 1], out[o + 4], out[o + 7]);
  set(Z, out[o + 2], out[o + 5], out[o + 8]);
  qMul(qBasis(X, Y, Z, Q), q, Q);
  if (r.what === 1) qMul(Q, setQ(QP, Math.sin(looks[4] * 0.2), 0, 0, Math.cos(looks[4] * 0.2)), Q);
  else if (r.what === 2) {
    qMul(Q, setQ(QP, 0, Math.sin(looks[0] / 2), 0, Math.cos(looks[0] / 2)), Q);
    qMul(Q, setQ(QP, Math.sin(-looks[1] / 2), 0, 0, Math.cos(looks[1] / 2)), Q);
  }
  write(out, r.bone, Q, V);
}

// ---------------------------------------------------------------- legs and feet

/** The floor under a point: the highest top face at or just above height y. */
const FLOOR = { y: -1e9, n: [0, 1, 0] };
function floorUnder(ground, x, y, z) {
  FLOOR.y = -1e9;
  for (const b of ground.boxes) {
    const dx = x - b.c[0];
    const dz = z - b.c[2];
    if (dx * dx + dz * dz > b.r * b.r) continue;
    const n = b.ay;
    if (n[1] < 0.5) continue;
    const tx = dx - n[0] * b.h[1];
    const tz = dz - n[2] * b.h[1];
    const ry = -(n[0] * tx + n[2] * tz) / n[1];
    const top = b.c[1] + n[1] * b.h[1] + ry;
    if (top > y + 0.1 || top < FLOOR.y) continue;
    if (Math.abs(tx * b.ax[0] + ry * b.ax[1] + tz * b.ax[2]) > b.h[0] + 0.03) continue;
    if (Math.abs(tx * b.az[0] + ry * b.az[1] + tz * b.az[2]) > b.h[2] + 0.03) continue;
    FLOOR.y = top;
    set(FLOOR.n, n[0], n[1], n[2]);
  }
}

/** Somebody who walks about rolls over the ball of the foot, and the heel comes down first. h: the ankle above the floor. */
function strolls(h, down) {
  const ahead = (FOOT[0] - HIP[0]) * FACING[0] + (FOOT[2] - HIP[2]) * FACING[2];
  if (ahead > 0.06) return down ? 0 : -0.34 * smooth((ahead - 0.06) / 0.16) * smooth((0.26 - h) / 0.1);
  return clamp(Math.asin(Math.min(1, h / 0.146)) - 0.52, 0, 0.95);
}

const HIP = [0, 0, 0];
const KNEE = [0, 0, 0];
const FOOT = [0, 0, 0];
const FACING = [0, 0, 0];
const TOP = [0, 0, 0];
const QT = [0, 0, 0, 1];
const QS = [0, 0, 0, 1];
const PLAY = 0.02; // metres and radians that a planted foot stays where it is although the leg above it sways
const SWAY = 0.16;

function leg(f, out, me, foot, L, dt, ground, fresh) {
  const { thigh, shin } = L;
  partQ(f, thigh, QT);
  partQ(f, shin, QS);
  const cut = f.off & (1 << thigh) || f.off & (1 << shin);
  if (f.off & (1 << thigh)) onPart(f, thigh, QT, PARTS[thigh].toJoint, HIP);
  else carried(f, PART.PELVIS, QP0, L.hip, HIP);
  onPart(f, shin, QS, ANKLE, FOOT);
  let flat = 0;
  let pitch = f.alive ? 0.45 : 0.85;
  set(TOP, 0, 1, 0);
  qRot(QS, FRONT, FACING);
  if (f.alive && !f.down && ground && !cut) {
    floorUnder(ground, FOOT[0], FOOT[1], FOOT[2]);
    const h = FOOT[1] - FLOOR.y;
    if (h < 0.42) {
      flat = 1 - smooth((h - 0.2) / 0.2);
      set(TOP, FLOOR.n[0], FLOOR.n[1], FLOOR.n[2]);
      // Heel up, toes on the ground; and never through the floor.
      pitch += ((f.away ? strolls(h, foot.down > 0) : clamp((h - SOLE - 0.012) * 4.6, 0, 0.8)) - pitch) * flat;
      if (h < SOLE) FOOT[1] += SOLE - h;
      if (h < SOLE + 0.035 && foot.down === 0 && foot.up < 0.11 && Math.abs(FOOT[0] - foot.at[0]) + Math.abs(FOOT[2] - foot.at[2]) < 0.35) {
        // Back before anybody could see it go: it shuffles to its new place.
        foot.down = 1;
        foot.shuffle = true;
      }
      stand(foot, h, dt, fresh);
    } else foot.down = 0;
  } else foot.down = 0;
  if (f.alive && !f.down && !f.kick && !cut && !fresh) lift(foot, dt);
  else foot.up = 1;
  if (cut) {
    onPart(f, thigh, QT, PARTS[shin].fromParent, KNEE);
    put(out, L.upper, QT, HIP);
    onPart(f, shin, QS, PARTS[shin].toJoint, KNEE);
    put(out, L.lower, QS, KNEE);
  } else {
    bent(HIP, onPart(f, shin, QS, PARTS[shin].toJoint, KNEE), FOOT, qRot(QT, FRONT, V), V);
    swing(foot.knee, V, dt, fresh);
    reach(HIP, FOOT, L.l1, L.l2, V, KNEE);
    sub(HIP, KNEE, V);
    cross(V, HINGE, FRONTS);
    if (!broken(f, out, me, L.half, L.upper, HIP, KNEE, L.l1, FRONTS)) put(out, L.upper, axes(V, FRONTS, Q), HIP);
    sub(KNEE, FOOT, V);
    cross(V, HINGE, FRONTS);
    if (!broken(f, out, me, L.half + 1, L.lower, KNEE, FOOT, L.l2, FRONTS)) put(out, L.lower, axes(V, FRONTS, Q), KNEE);
  }
  whole(f, out, me, L.half, L.upper);
  whole(f, out, me, L.half + 1, L.lower);
  // Up: the floor's normal or the shin. Forward: the way the shin faces.
  qRot(QS, UP, V);
  mix(V, TOP, flat, TOP);
  norm(TOP, TOP, UP);
  foot.pitch += (pitch - foot.pitch) * (fresh ? 1 : 1 - Math.exp(-28 * dt));
  mad(FACING, TOP, -dot(FACING, TOP), FACING);
  norm(FACING, FACING, FRONT);
  const c = Math.cos(foot.pitch);
  const sn = Math.sin(foot.pitch);
  set(V, TOP[0] * c + FACING[0] * sn, TOP[1] * c + FACING[1] * sn, TOP[2] * c + FACING[2] * sn);
  // Seen from the shin, an ankle turns no faster than ankles do.
  qMul(qConj(QS, Q), axes(V, FACING, QT), QT);
  put(out, L.foot, qMul(QS, turnTo(foot.q, QT, fresh ? 9 : 20 * dt), Q), FOOT);
}
const FRONTS = [0, 0, 0];

// ---------------------------------------------------------------- broken bones

const M = [0, 0, 0];
const Y1 = [0, 0, 0];
const Y2 = [0, 0, 0];
const TOP2 = [0, 0, 0];
const SLIP = 0.034;
/** Where along each long bone it breaks, 0 at its upper joint: a forearm about its middle: nearer to the elbow one would take the break for the elbow, nearer to the hand for the wrist. (client/render/people/halves.js) */
export const BREAKS = [0.5, 0.46, 0.5, 0.46, 0.5, 0.5, 0.5, 0.5];
/**
 * Draws bone b, from joint a to joint c, bent in its middle if it is broken, and says whether it is. How far and to which side is told by
 * shared/contact.js (f.feel). z: where the front of the limb looks. Afterwards Y2 runs from the lower joint up its half.
 * free: nothing holds the end of this limb, so what is below the break hangs from it, and c is moved to where the lower joint is then.
 */
function broken(f, out, me, half, b, a, c, l, z, free) {
  const bend = f.feel ? f.feel.bend[half] : 0;
  if (bend < 0.01) return false;
  const { side } = f.feel;
  sub(a, c, Y1);
  norm(Y1, Y1, UP);
  set(M, side[half * 3], side[half * 3 + 1], side[half * 3 + 2]);
  mad(M, Y1, -dot(M, Y1), M);
  norm(M, M, FRONT);
  // While it breaks both ends stay on their joints, so the shorter piece turns further. Then the upper piece is back in line with its joint.
  const u = BREAKS[half];
  const loose = free ? f.feel.loose[half] : 0;
  const more = Math.atan2((1 - u) * Math.sin(bend), u + (1 - u) * Math.cos(bend)) * (1 - loose);
  const co = Math.cos(bend - more);
  const si = Math.sin(bend - more);
  set(Y2, Y1[0] * co + M[0] * si, Y1[1] * co + M[1] * si, Y1[2] * co + M[2] * si);
  const cu = Math.cos(more);
  const su = Math.sin(more);
  set(Y1, Y1[0] * cu - M[0] * su, Y1[1] * cu - M[1] * su, Y1[2] * cu - M[2] * su);
  put(out, b, axes(Y1, z, QB), a);
  if (loose > 0) {
    mad(a, Y1, -l * u, TOP2);
    mad(TOP2, Y2, -l * (1 - u), TOP2);
    mix(c, TOP2, loose, c);
  }
  // The ends do not meet any more: the lower one has slipped past the upper one, and that is the lump in the sleeve.
  mad(c, Y2, l, TOP2);
  mad(TOP2, M, -SLIP * Math.min(1, bend * 2), TOP2);
  sub(TOP2, c, Y2);
  norm(Y2, Y2, UP);
  mad(c, Y2, l, TOP2);
  qMul(axes(Y2, z, QB), FIX[b], QB);
  write(me.halves, half, QB, TOP2);
  return true;
}
const QB = [0, 0, 0, 1];
/** A bone in one piece: its lower half is where it is. */
function whole(f, out, me, half, b) {
  if (f.feel && f.feel.bend[half] >= 0.01) return;
  for (let i = 0; i < 12; i++) me.halves[half * 12 + i] = out[b * 12 + i];
}

/** Keeps in `knee` which way a knee points, and lets it go round the leg to where it should be, never through it. */
function swing(knee, pole, dt, fresh) {
  sub(FOOT, HIP, D);
  norm(D, D, DOWN);
  mad(pole, D, -dot(pole, D), P);
  norm(P, P, FRONT);
  mad(knee, D, -dot(knee, D), X);
  norm(X, X, P);
  cross(D, X, Y);
  const far = fresh ? 9 : Math.atan2(dot(P, Y), dot(P, X));
  const most = 14 * dt;
  if (Math.abs(far) <= most || fresh) set(knee, P[0], P[1], P[2]);
  else {
    const a = Math.sign(far) * most;
    const c = Math.cos(a);
    const n = Math.sin(a);
    set(knee, X[0] * c + Y[0] * n, X[1] * c + Y[1] * n, X[2] * c + Y[2] * n);
  }
  set(pole, knee[0], knee[1], knee[2]);
}

/**
 * A foot that was on the ground and is a hand's breadth higher in the next frame waits a moment: the simulation loses
 * touch with the ground for a frame or two when somebody gets up fast, and nobody's foot flickers like that.
 */
function lift(foot, dt) {
  const rise = FOOT[1] - foot.at[1];
  if (foot.down) foot.up = 0;
  else if (foot.up === 0 && rise < 0.08) foot.up = 1;
  if (foot.down || foot.up >= 0.11) return;
  foot.up += dt;
  const k = 1 - smooth((foot.up - 0.05) / 0.06);
  if (k > 0) mix(FOOT, foot.at, k, FOOT);
}

/** A foot that stands keeps its place and its direction while the leg above it moves a little. */
function stand(foot, h, dt, fresh) {
  const yaw = Math.atan2(FACING[0], FACING[2]);
  const low = h < SOLE + 0.035;
  if (!low || fresh || foot.down === 0) {
    foot.down = low ? 1 : 0;
    foot.shuffle = false;
    foot.turn = yaw;
    if (low || fresh) set(foot.at, FOOT[0], FOOT[1], FOOT[2]);
    return;
  }
  const dx = FOOT[0] - foot.at[0];
  const dz = FOOT[2] - foot.at[2];
  const d = Math.sqrt(dx * dx + dz * dz);
  if (d > PLAY) {
    const k = (foot.shuffle ? Math.min(d - PLAY, 0.7 * dt) : d - PLAY) / d;
    foot.at[0] += dx * k;
    foot.at[2] += dz * k;
  }
  const turn = wrapAngle(yaw - foot.turn);
  if (Math.abs(turn) > SWAY) foot.turn += turn - Math.sign(turn) * SWAY;
  foot.at[1] = FOOT[1];
  // Only while it stands: the higher it lifts, the less it is held.
  const k = 1 - smooth((h - SOLE - 0.008) / 0.027);
  FOOT[0] += (foot.at[0] - FOOT[0]) * k;
  FOOT[2] += (foot.at[2] - FOOT[2]) * k;
  const to = yaw + wrapAngle(foot.turn - yaw) * k;
  set(FACING, Math.sin(to), FACING[1], Math.cos(to));
}

// ---------------------------------------------------------------- arms and hands

const S = [0, 0, 0]; // shoulder
const E = [0, 0, 0]; // elbow
const W = [0, 0, 0]; // wrist
const G = [0, 0, 0]; // middle of the palm, or of the handle in it
const POLE = [0, 0, 0];
const QU = [0, 0, 0, 1];
const QF = [0, 0, 0, 1];
const QHAND = [0, 0, 0, 1];
const QW = [0, 0, 0, 1];
const QL = [0, 0, 0, 1];
const AX = [0, 0, 0];
const BX = [0, 0, 0];
const PX = [0, 0, 0];
const EL = [0, 0, 0];
const IN = [0, 0, 0]; // the handle's middle, seen from the wrist, in hand space
const BEND = new Float64Array(12);
const TIPS = new Float64Array(9);
const THUMB = new Float64Array(12);
const NOBODY = [0, 0, 0, 1];

function arm(f, out, me, k, dt) {
  const A = ARMS[k];
  const h = me.hands[k];
  const { side } = A;
  partQ(f, A.arm, QU);
  partQ(f, A.fore, QF);
  const offArm = f.off & (1 << A.arm);
  const cut = offArm || f.off & (1 << A.fore);
  collar(f, out, A, offArm, me);
  onPart(f, A.fore, QF, HAND, G);
  qRot(QF, UP, EL); // from the hand to the elbow
  mad(G, EL, 0.07, W0);
  qRot(QU, FRONT, POLE);
  set(POLE, -POLE[0], -POLE[1], -POLE[2]);
  bent(S, onPart(f, A.fore, QF, PARTS[A.fore].toJoint, E), G, POLE, POLE);
  norm(POLE, POLE, DOWN);

  // What is this hand doing?
  const w = WEAPON_LIST[f.w];
  const main = f.hand !== 0 && (f.hand < 0 ? 1 : 0) === k;
  let grip = f.w > 0 && !cut ? GRIPS[w.key][main ? 0 : 1] : null;
  if (grip && !main) {
    // Only if the arm really is there: with some play, so that it does not let go and grab again all the time.
    if (f.hand === 0 || !f.alive || (f.feel && (f.feel.press[k] > 0.12 || f.feel.bend[k * 2] + f.feel.bend[k * 2 + 1] > 0.6))) grip = null; // a hand on its way to a wound has let go, and so has that of a broken arm
    else {
      qRot(f.wq, FRONT, V);
      let z = w.grip2 ?? 0;
      if (grip.slide) z = clamp(dot(sub(G, f.wp, P), V), z - grip.slide[0], z + grip.slide[1]);
      mad(f.wp, V, z, V);
      const d = Math.hypot(V[0] - G[0], V[1] - G[1], V[2] - G[2]);
      const far = Math.hypot(V[0] - S[0], V[1] - S[1], V[2] - S[2]) - A.l1 - A.l2;
      if (d > (h.both ? 0.17 : 0.1) || (!grip.slide && far > (h.both ? 0.075 : 0.045))) grip = null;
    }
  }
  h.both = grip && !main ? 1 : 0;
  const awake = f.alive && !f.down;
  const { feel } = f;
  const sore = feel ? feel.press[k] : 0; // how far it is on its way to a wound
  const hangs = feel && feel.bend[k * 2] + feel.bend[k * 2 + 1] > 0.05; // nobody closes the fist of a broken arm
  const doing = grip ? HOLD : cut || !awake || hangs ? LIMP : sore > 0.35 || (f.aiding && !main) ? PRESS : f.w === 0 && !f.stun && !f.away && sore === 0 ? CLENCH : FREE;

  if (cut) {
    // What has come off, and what is left of the arm, keeps the shape it had.
    put(out, A.upper, QU, onPart(f, A.arm, QU, PARTS[A.arm].toJoint, S));
    put(out, A.lower, qMul(QF, twist(h.q, A, 0.5), QW), onPart(f, A.fore, QF, PARTS[A.fore].toJoint, E));
    for (let i = 0; i < 12; i++) {
      me.halves[k * 24 + i] = out[A.upper * 12 + i];
      me.halves[k * 24 + 12 + i] = out[A.lower * 12 + i];
    }
    qMul(QF, h.q, QHAND);
    onPart(f, A.fore, QF, h.p, G);
    set(V, (A.kp + PALM) * side, A.ky + 0.02, A.kz);
    sub(G, qRot(QHAND, V, V), W);
    fingers(out, A, h, W, QHAND);
    h.mode = -1;
    return;
  }

  const mode = (grip ? f.w * 8 : 0) + doing;
  const r = grip ? grip.r : 0;
  set(IN, A.kp + PALM + r, A.ky + 0.014 + r * 0.25, A.kz);
  if (grip) {
    // The handle's middle in the world. The main hand may have slid along it.
    let z = grip.at[2] + (main ? f.slide : 0);
    if (grip.slide) {
      // On a long haft the second hand slides to where the arm can reach.
      sub(G, f.wp, V);
      z = clamp(dot(V, qRot(f.wq, FRONT, P)), z - grip.slide[0], z + grip.slide[1]);
    }
    set(V, grip.at[0] * side, grip.at[1], z);
    add(f.wp, qRot(f.wq, V, V), G);
  }
  if (grip) {
    // A weapon that spins in the hand from one frame to the next slides through the fingers; the hand stays and follows.
    qRot(f.wq, FRONT, AX);
    qRot(f.wq, UP, BX);
    cross(BX, AX, PX);
    if (!me.fresh && h.mode === mode) {
      const spin = Math.atan2(dot(h.top, PX) * side, dot(h.top, BX));
      if (Math.abs(spin) > 0.6) {
        if (grip.a[2] === 1) h.phi = wrapAngle(h.phi + spin);
        else h.mode = REGRIP;
      }
    }
    set(h.top, BX[0], BX[1], BX[2]);
  }
  set(EL0, EL[0], EL[1], EL[2]);
  set(POLE0, POLE[0], POLE[1], POLE[2]);
  // The elbow may swing round the line from shoulder to hand as long as wrist and forearm have it easier that way.
  if (me.fresh) {
    h.ease = 0;
    let best = 1e9;
    if (grip) for (let i = -4; i <= 4; i++) {
      const c = attempt(f, A, h, grip, doing, me, i * 0.3, -1, mode);
      if (c < best) {
        best = c;
        h.ease = i * 0.3;
      }
    }
    h.swing = h.ease;
  } else if (!grip) h.ease = 0;
  else if (me.turn === k) {
    const here = attempt(f, A, h, grip, doing, me, h.swing, -1, mode);
    const more = attempt(f, A, h, grip, doing, me, h.swing + 0.1, -1, mode);
    const less = attempt(f, A, h, grip, doing, me, h.swing - 0.1, -1, mode);
    // Downhill, by as much as the slope and the curve say.
    const slope = (more - less) * 5;
    const curve = Math.max((more + less - 2 * here) * 100, 0.6);
    h.ease = clamp(h.swing - clamp(slope / curve, -0.5, 0.5), -1.4, 1.4);
  }
  // Never in a jerk.
  h.swing += clamp((h.ease - h.swing) * (1 - Math.exp(-40 * dt)), -11 * dt, 11 * dt);
  attempt(f, A, h, grip, doing, me, h.swing, dt, mode);
  if (grip) h.phi = wrapAngle(PHI.now);
  if (me.fresh) {
    h.mode = mode;
    h.since = 1;
  }
  // Remember the hand against the forearm.
  qMul(qConj(QF, QL), QHAND, h.q);
  sub(G0, onPart(f, A.fore, QF, NIL, V), V);
  qRot(qConj(QF, QL), V, h.p);

  // The arm itself: the elbow is a hinge, the forearm turns half way with the hand.
  sub(S, E, V);
  cross(HINGE, V, FRONTS);
  if (!broken(f, out, me, k * 2, A.upper, S, E, A.l1, FRONTS, false)) put(out, A.upper, axes(V, FRONTS, QW), S);
  whole(f, out, me, k * 2, A.upper);
  cross(HINGE, EL, FRONTS);
  // Beyond what a forearm can do it gives way again, so that it never jumps from one side to the other.
  const much = Math.abs(h.roll);
  const half = Math.sign(h.roll) * 0.55 * (much < 2 ? much : (2 * (Math.PI - much)) / (Math.PI - 2));
  cross(EL, FRONTS, RX);
  set(V, FRONTS[0] * Math.cos(half) + RX[0] * Math.sin(half), FRONTS[1] * Math.cos(half) + RX[1] * Math.sin(half), FRONTS[2] * Math.cos(half) + RX[2] * Math.sin(half));
  mad(W, EL, A.l2, E);
  // Bent it is shorter: a hand that is free comes closer.
  const kink = f.feel ? f.feel.bend[k * 2 + 1] : 0;
  if (!grip && kink > 0.01) mad(W, EL, A.l2 * 0.96 * (1 - Math.cos(kink / 2)) * (1 - f.feel.loose[k * 2 + 1]), W);
  if (broken(f, out, me, k * 2 + 1, A.lower, E, W, A.l2, V, !grip)) {
    // A hand that holds nothing hangs from the break.
    if (!grip) qMul(qFromTo(EL, Y2, QW), QHAND, QHAND);
  } else put(out, A.lower, axes(EL, V, QW), E);
  whole(f, out, me, k * 2 + 1, A.lower);

  shape(f, A, h, grip, doing, dt, me.fresh, feel ? feel.torn[k] : 0);
  fingers(out, A, h, W, QHAND);
}
/** What a wrist, a forearm and an elbow out of place feel like: nothing within their limits, then more and more. */
const strain = (x, most) => (Math.abs(x) > most ? (Math.abs(x) - most) * (Math.abs(x) - most) : 0);

/**
 * Puts hand, wrist and elbow where they belong with the elbow swung by `swing`, and says how bad that would feel.
 * dt < 0 = only to see; otherwise what has to be remembered moves on.
 */
function attempt(f, A, h, grip, doing, me, swing, dt, mode) {
  const { side } = A;
  sub(W0, S, D);
  norm(D, D, DOWN);
  cross(D, POLE0, V);
  const c = Math.cos(swing);
  const s = Math.sin(swing);
  const along = dot(D, POLE0) * (1 - c);
  set(POLE, POLE0[0] * c + V[0] * s + D[0] * along, POLE0[1] * c + V[1] * s + D[1] * along, POLE0[2] * c + V[2] * s + D[2] * along);
  set(EL, EL0[0], EL0[1], EL0[2]);
  let give = 0;
  let roll = 0;
  // Twice, because the elbow follows from the wrist and the wrist from the elbow.
  for (let n = 0; n < 2; n++) {
    if (grip) grasp(f, A, h, grip, give, dt, me.fresh);
    else loose(f, A, doing, me);
    if (grip) spare();
    if (n && dt >= 0 && !me.fresh) settle(h, mode, dt);
    set(V, IN[0] * side, IN[1], IN[2]);
    sub(G0, qRot(QHAND, V, V), W);
    let short = reach(S, W, A.l1, A.l2, POLE, E);
    if (short > 0 && dt >= 0 && h.both) {
      // The second hand rather gives up its place on the handle than let the arm grow longer.
      mad(W, D, -short, W);
      mad(G0, D, -short, G0);
      short = 0;
    } else if (short > 0 && dt >= 0 && short < 0.06) {
      // The first one never lets go: the shoulder comes after it.
      mad(S, D, short, S);
      short = reach(S, W, A.l1, A.l2, POLE, E);
    }
    sub(E, W, EL);
    norm(EL, EL, UP);
    // How far the forearm has to turn for this hand, counted from thumb up.
    qRot(QHAND, FRONT, V);
    roll = wrapAngle(rollOf(EL, cross(HINGE, EL, FRONTS), V));
    const much = roll * side;
    // Where weapon and forearm are nearly in line, the hand turns on the handle rather than wring the arm.
    if (grip && grip.turn > 0) give = -(much > TURN.in ? much - TURN.in : much < -TURN.out ? much + TURN.out : 0) * smooth((0.75 - PHI.far) / 0.4) * 0.9;
    if (n && dt >= 0) {
      h.roll = wrapAngle(roll - A.roll);
      const at = side > 0 ? 0 : 4;
      me.told[at + 2] = short;
      me.told[at + 3] = much;
    }
  }
  qRot(qConj(QHAND, QL), EL, V);
  const flex = Math.asin(clamp(V[0] * side, -1, 1));
  const across = Math.atan2(-V[2], V[1]);
  if (dt >= 0) {
    const at = side > 0 ? 0 : 4;
    me.told[at] = flex;
    me.told[at + 1] = across;
    me.told[8 + (at >> 2)] = grip ? SKEW.now : 0;
  }
  return strain(roll * side + 0.05, TURN.in) + strain(flex, WRIST.flex * 0.85) + 1.3 * strain(across, WRIST.little * 0.85) + SKEW.now + 0.1 * swing * swing;
}
const EL0 = [0, 0, 0];
const POLE0 = [0, 0, 0];
const PHI = { now: 0, far: 1 };
const G0 = [0, 0, 0]; // where the palm really goes, blends included
const NIL = [0, 0, 0];

/** The front of the forearm, from the direction to the elbow: the side it bends to. */
function inside(y, out) {
  sub(W0, S, D);
  cross(D, POLE, P);
  if (len(P) < 1e-6) set(P, 1, 0, 0);
  norm(P, P);
  cross(P, y, out);
  return norm(out, out, FRONT);
}
const W0 = [0, 0, 0]; // the wrist as the simulation has it

/** The part of a hand's turn against the forearm that the forearm takes over. */
function twist(q, A, k) {
  const l = Math.sqrt(q[1] * q[1] + q[3] * q[3]) || 1;
  const a = wrapAngle(2 * Math.atan2(q[1] / l, q[3] / l) - A.roll) * k * 0.5;
  return setQ(QL, 0, Math.sin(a), 0, Math.cos(a));
}

/** The collarbone lifts and pushes the shoulder after the arm. */
function collar(f, out, A, off, me) {
  // The upper arm's direction in the chest's space.
  qRot(QU, DOWN, V);
  qRot(qConj(QC, QL), V, V);
  const lift = off ? -0.05 : clamp((V[1] + 0.55) * 0.24, 0, 0.3) + (f.feel ? f.feel.shrug * 0.13 : 0) + (f.alive ? 0.012 * Math.sin(me.time * (f.stamina < 25 ? 6.5 : 2.4)) : -0.04);
  const push = off ? 0 : clamp(V[2] * 0.2 - 0.04, -0.12, 0.17);
  // Push turns about the vertical, lift about the axis that runs to the front.
  const a = push * A.side * 0.5;
  const b = -lift * A.side * 0.5;
  setQ(QP, 0, Math.sin(a), 0, Math.cos(a));
  setQ(QL, 0, 0, Math.sin(b), Math.cos(b));
  qMul(QP, QL, QP);
  qMul(QC, QP, QW);
  carried(f, PART.CHEST, QC, A.root, V);
  add(V, qRot(QW, A.out, S), S);
  if (A.clavicle < 0) return;
  // Our axes of this bone at rest are turned already: the turn goes in front of them.
  qMul(QW, COLLARS[A.side > 0 ? 0 : 1], QL);
  put(out, A.clav, QL, V);
}
const COLLARS = ARMS.map((A) => qYZ(norm([-A.out[0], -A.out[1], -A.out[2]]), FRONT));

/** The hand's rotation round a handle. */
function grasp(f, A, h, grip, give, dt, fresh) {
  const { side } = A;
  const { a, b, lean, turn } = grip;
  qRot(f.wq, set(V, a[0] * side, a[1], a[2]), AX);
  qRot(f.wq, set(V, b[0] * side, b[1], b[2]), BX);
  cross(BX, AX, PX);
  set(PX, PX[0] * side, PX[1] * side, PX[2] * side); // out of the palm
  const ea = dot(EL, AX);
  const eb = dot(EL, BX);
  const ep = dot(EL, PX);
  const far = Math.sqrt(eb * eb + ep * ep);
  // How far the elbow is to one side of where the edge wants the hand: what the wrist cannot do, the hand turns on the handle.
  let psi = Math.atan2(ep, eb);
  if (!fresh) psi = h.phi + wrapAngle(psi - h.phi);
  const can = WRIST.flex * 0.8 + 2.2 * smooth((0.62 - far) / 0.42);
  let phi = psi - soft(psi, can);
  phi += (psi - phi) * turn * smooth((far - 0.15) / 0.5);
  phi += give;
  // The hand slides round the handle, it does not jump.
  if (!fresh && dt >= 0) phi = h.phi + clamp(phi - h.phi, -16 * dt, 16 * dt);
  PHI.now = phi;
  PHI.far = far;
  const c = Math.cos(phi);
  const s = Math.sin(phi);
  set(BX, BX[0] * c + PX[0] * s, BX[1] * c + PX[1] * s, BX[2] * c + PX[2] * s);
  // Along the handle: some of the angle to the forearm lies across the palm, the rest is in the wrist.
  const over = Math.atan2(-ea, Math.max(dot(EL, BX), 0.05));
  const tilt = clamp(0.1 + over * 0.6 + Math.max(0, over - 1.05) * 0.4, lean[0], lean[1]);
  const ct = Math.cos(tilt);
  const st = Math.sin(tilt);
  set(Y, BX[0] * ct - AX[0] * st, BX[1] * ct - AX[1] * st, BX[2] * ct - AX[2] * st);
  set(Z, BX[0] * st + AX[0] * ct, BX[1] * st + AX[1] * ct, BX[2] * st + AX[2] * ct);
  cross(Y, Z, X);
  qBasis(X, Y, Z, QHAND);
  h.lean = tilt;
  // Lying across, it moves nearer to the wrist, or the index finger would not get round it.
  IN[1] = A.ky + 0.014 + grip.r * 0.25 + (st / ct) * 0.016;
  set(G0, G[0], G[1], G[2]);
}

/** No wrist bends further than a wrist can: where the weapon asks for more, it sits askew in the hand. */
function spare() {
  qRot(qConj(QHAND, QL), EL, V);
  const across = Math.atan2(-V[2], Math.max(V[1], 0.02));
  const flex = Math.asin(clamp(V[0], -1, 1));
  const a = across - clamp(across, -WRIST.thumb, WRIST.little);
  const b = flex - clamp(flex, -WRIST.flex, WRIST.flex);
  SKEW.now = Math.abs(a) + Math.abs(b);
  if (a !== 0) qMul(QHAND, setQ(QL, Math.sin(-a / 2), 0, 0, Math.cos(a / 2)), QHAND);
  if (b !== 0) qMul(QHAND, setQ(QL, 0, 0, Math.sin(-b / 2), Math.cos(b / 2)), QHAND);
}
const SKEW = { now: 0 };

/** Lets x through as it is while it is small and never lets it get beyond `most`. */
function soft(x, most) {
  const a = Math.abs(x);
  const from = most * 0.7;
  if (a <= from) return x;
  const rest = most - from;
  return Math.sign(x) * (from + rest * (1 - Math.exp(-(a - from) / rest)));
}

/** The rotation of a hand that holds nothing: in line with the forearm, turned the way hands are. */
function loose(f, A, doing, me) {
  const { side } = A;
  inside(EL, FRONTS);
  const stretch = clamp((Math.hypot(G[0] - S[0], G[1] - S[1], G[2] - S[2]) - 0.34) / 0.24, 0, 1);
  // 0 = thumb where the elbow bends to; more = palm down.
  let roll = 0.55;
  let back = 0.12; // bent back
  if (doing === CLENCH) {
    roll = 0.35 + 1.1 * stretch * stretch;
    back = 0.06;
  } else if (doing === LIMP) {
    roll = 0.35;
    back = -0.35;
  }
  cross(EL, FRONTS, RX);
  const a = -roll * side;
  set(Z, FRONTS[0] * Math.cos(a) + RX[0] * Math.sin(a), FRONTS[1] * Math.cos(a) + RX[1] * Math.sin(a), FRONTS[2] * Math.cos(a) + RX[2] * Math.sin(a));
  if (doing === PRESS) {
    // Flat on the wound: the palm looks at the body.
    const i = G[1] > f.pos[PART.PELVIS * 3 + 1] - 0.1 ? (G[1] > f.pos[PART.HEAD * 3 + 1] - 0.22 ? PART.HEAD : PART.CHEST) : PART.THIGH_R;
    const hand = side > 0 ? 0 : 1;
    if (f.feel && f.feel.press[hand] > 0) set(V, f.feel.palm[hand][0], f.feel.palm[hand][1], f.feel.palm[hand][2]);
    else set(V, f.pos[i * 3] - G[0], (f.pos[i * 3 + 1] - G[1]) * 0.3, f.pos[i * 3 + 2] - G[2]);
    // z = palm x wrist, for the right hand
    cross(V, EL, P);
    if (len(P) > 0.02) set(Z, P[0] * side, P[1] * side, P[2] * side);
    back = 0.5;
  }
  mad(Z, EL, -dot(Z, EL), Z);
  norm(Z, Z, FRONT);
  // Bent back about the axis of the thumb.
  cross(EL, Z, X);
  const b = back * side;
  set(V, EL[0] * Math.cos(b) - X[0] * Math.sin(b), EL[1] * Math.cos(b) - X[1] * Math.sin(b), EL[2] * Math.cos(b) - X[2] * Math.sin(b));
  set(P, Z[0], Z[1], Z[2]);
  axes(V, P, QHAND);
  set(G0, G[0], G[1], G[2]);
}

/** Whatever a hand changes to, it gets there in a moment, never at once. */
function settle(h, mode, dt) {
  qMul(qConj(QF, QL), QHAND, QW);
  if (mode !== h.mode) {
    if (h.mode >= 0) {
      h.since = 0;
      qMul(h.q, qConj(QW, QL), h.dq);
    } else h.since = SETTLE;
    h.mode = mode;
  }
  h.since += dt;
  if (h.since < SETTLE) qMul(qMix(NOBODY, h.dq, 1 - smooth(h.since / SETTLE), QL), QW, QW);
  // And no faster than a wrist does, whatever the weapon does in it.
  setQ(QL, h.q[0], h.q[1], h.q[2], h.q[3]);
  qMul(QF, turnTo(QL, QW, 26 * dt), QHAND);
}

/** How the fingers want to be, and how far they have got. */
function shape(f, A, h, grip, doing, dt, fresh, torn) {
  const { side } = A;
  const t = A.thumb;
  let quick = 24;
  if (grip) {
    const tan = Math.tan(h.lean);
    for (let n = 0; n < 4; n++) {
      const F = A.fingers[n];
      wrap(F, IN[0], IN[1] - (F.z - IN[2]) * tan, grip.r, tan, BEND, n * 3);
      // With its tendon cut a hand still holds on, but only with half of it: first the little finger opens, then the next one.
      if (torn > 0 && n > 1) for (let i = 0; i < 3; i++) BEND[n * 3 + i] *= 1 - 0.62 * smooth(torn * 1.6 - (3 - n) * 0.6);
    }
    thumb(t, IN[0], IN[1], IN[2], tan, grip.r, 0.014, TIPS);
    let pull = 0;
    if (grip.pull) {
      // On the trigger while the gun looks at somebody, along the guard while it does not.
      qRot(f.wq, FRONT, V);
      set(P, f.look[0] - f.wp[0], f.look[1] - f.wp[1], f.look[2] - f.wp[2]);
      norm(P, P, V);
      pull = smooth((dot(P, V) - 0.955) / 0.03);
      set(V, grip.pull[0] - grip.at[0], grip.pull[1] - grip.at[1], grip.pull[2] - grip.at[2]);
      qRot(f.wq, V, V);
      qRot(qConj(QHAND, QL), V, V);
      wrap(A.fingers[0], IN[0] + V[0] * side, IN[1] + V[1], 0.006, 0, FINGER, 0);
      BEND[0] = 0.1 + (FINGER[0] - 0.1) * pull;
      BEND[1] = 0.12 + (Math.min(FINGER[1], 1.1) - 0.12) * pull;
      BEND[2] = 0.08 + (Math.min(FINGER[2], 0.6) - 0.08) * pull;
    }
    thumbs(t, IN[0], IN[1], IN[2], tan);
  } else {
    const fist = doing === CLENCH ? 1 : doing === FREE ? 0.42 : doing === PRESS ? 0 : 0.18;
    quick = doing === LIMP ? 9 : 20;
    for (let n = 0; n < 4; n++) for (let i = 0; i < 3; i++) BEND[n * 3 + i] = doing === PRESS ? 0.1 : EASY[n][i] + (FIST[i] - EASY[n][i]) * fist;
    if (doing === CLENCH) {
      // The thumb lies across the outside of the fingers.
      const F = A.fingers[1];
      thumb(t, F.p + 0.024, F.y - 0.004, A.kz, 0.1, 0.017, 0.012, TIPS);
      thumbs(t, F.p + 0.024, F.y - 0.004, A.kz, 0.1);
    } else for (let i = 0; i < 12; i++) THUMB[i] = t.easy[i];
  }
  // Quickly, but no joint faster than a hand can.
  const e = fresh ? 1 : 1 - Math.exp(-quick * dt);
  const most = fresh ? 9 : 18 * dt;
  // A hand that loses its strength lets go one finger after the other, the little one first.
  for (let i = 0; i < 12; i++) h.bend[i] += clamp((BEND[i] - h.bend[i]) * (doing === LIMP && !fresh ? 1 - Math.exp(-(4 + 4 * Math.floor(i / 3)) * dt) : e), -most, most);
  set(SIDE, THUMB[9], THUMB[10], THUMB[11]);
  for (let i = 0; i < 3; i++) {
    const o = i * 3;
    axes(set(DIR, -THUMB[o], -THUMB[o + 1], -THUMB[o + 2]), SIDE, QL);
    qMix(h.thumb[i], QL, e, QL);
    turnTo(h.thumb[i], QL, most);
  }
}
const FINGER = [0, 0, 0];

/** From the places of the thumb's joints to directions; its nail looks away from what it holds. */
function thumbs(t, cp, cy, cz, lean) {
  let p = t.p;
  let y = t.y;
  let z = t.z;
  for (let o = 0; o < 9; o += 3) {
    THUMB[o] = TIPS[o] - p;
    THUMB[o + 1] = TIPS[o + 1] - y;
    THUMB[o + 2] = TIPS[o + 2] - z;
    const l = 1 / (Math.sqrt(THUMB[o] * THUMB[o] + THUMB[o + 1] * THUMB[o + 1] + THUMB[o + 2] * THUMB[o + 2]) || 1);
    THUMB[o] *= l;
    THUMB[o + 1] *= l;
    THUMB[o + 2] *= l;
    p = TIPS[o];
    y = TIPS[o + 1];
    z = TIPS[o + 2];
  }
  const mp = (TIPS[0] + TIPS[3]) / 2 - cp;
  const my = (TIPS[1] + TIPS[4]) / 2 - (cy - (TIPS[2] - cz) * lean);
  const l = Math.sqrt(mp * mp + my * my) || 1;
  THUMB[9] = (mp / l) * 0.8;
  THUMB[10] = (my / l) * 0.8;
  THUMB[11] = 0.45;
}

/** Writes the hand and its fifteen finger bones. */
function fingers(out, A, h, wrist, q) {
  const { side } = A;
  put(out, A.hand, q, wrist);
  for (let n = 0; n < 4; n++) {
    const F = A.fingers[n];
    set(V, F.p * side, F.y, F.z);
    let bend = 0;
    for (let i = 0; i < 3; i++) {
      bend += h.bend[n * 3 + i];
      const c = Math.cos(bend);
      const splay = F.splay * Math.max(c, 0) * 0.6;
      bone(out, F.bones[i], q, wrist, Math.sin(bend) * side, -c, splay, 0, 0, 1, F.l[i]);
    }
  }
  const t = A.thumb;
  set(V, t.p * side, t.y, t.z);
  for (let i = 0; i < 3; i++) {
    const own = h.thumb[i];
    setQ(QL, own[0], own[1] * side, own[2] * side, own[3]);
    qRot(q, V, P);
    put(out, t.bones[i], qMul(q, QL, QW), add(wrist, P, P));
    mad(V, qRot(QL, DOWN, DIR), t.l[i], V);
  }
}
const DIR = [0, 0, 0];
const SIDE = [0, 0, 0];

/** One finger bone at V (hand space, moved on to its end), along (dx, dy, dz), its z axis near (zx, zy, zz). */
function bone(out, b, q, wrist, dx, dy, dz, zx, zy, zz, l) {
  norm(set(DIR, dx, dy, dz), DIR, DOWN);
  qRot(q, set(P, -DIR[0], -DIR[1], -DIR[2]), P);
  qRot(q, set(SIDE, zx, zy, zz), SIDE);
  axes(P, SIDE, QW);
  qRot(q, V, P);
  put(out, b, QW, add(wrist, P, P));
  mad(V, DIR, l, V);
}

// ---------------------------------------------------------------- the face

const LOOKS = new Float64Array(10);

function face(f, me, dt) {
  const { face: now } = me;
  // Where the eyes look, in the head's own space.
  set(V, f.look[0] - f.pos[0], f.look[1] - f.pos[1], f.look[2] - f.pos[2]);
  qRot(qConj(QH, QL), V, V);
  const awake = f.alive && !f.down;
  LOOKS.fill(0);
  if (f.alive && !f.stun) {
    LOOKS[0] = clamp(Math.atan2(V[0], Math.max(0.2, V[2])), -0.6, 0.6);
    LOOKS[1] = clamp(Math.atan2(V[1], Math.hypot(V[0], V[2])), -0.4, 0.4);
  } else LOOKS[1] = 0.35;
  if (me.blood - f.blood > 0.3) me.wince = 0.45;
  me.blood = f.blood;
  me.wince = Math.max(0, me.wince - dt);
  const effort = f.strike || f.butt ? 1 : f.windup ? 0.55 : f.guard ? 0.35 : 0;
  // What hurts stays in the face for as long as it hurts: shared/contact.js adds it up.
  let pain = Math.max(me.wince > 0 ? 1 : 0, f.feel ? f.feel.pain : f.gush ? 0.55 : f.blood < 35 ? 0.35 : 0);
  // Lying there beaten hurts no less than standing.
  if (f.alive && f.down) pain = Math.max(pain, 0.75);
  // Great pain has two faces that take turns: eyes squeezed shut under brows pulled down, and eyes open under brows that go up in the middle. Lids at
  // half height, which is what one gets by mixing the two, look bored. Whoever is striking or on guard keeps them open.
  const bad = smooth((pain - 0.42) / 0.2);
  me.ache = bad > 0 ? me.ache + dt : 0;
  const long = 1.75 + 0.35 * Math.sin(f.id * 2.4);
  const at = (me.ache + (f.feel && f.feel.shut > 0 ? 0 : 0.02)) % long;
  const squeeze = f.alive && !f.stun && effort < 0.3 && at < 0.62 ? bad : 0;
  const tired = f.stamina < 25 ? 1 - f.stamina / 25 : 0;
  LOOKS[5] = Math.max(Math.max(effort * 0.9, awake ? 0.25 : 0) * (1 - pain * 0.5) * (1 - bad), 0.95 * squeeze);
  LOOKS[6] = Math.max(pain, bad) * (1 - 0.55 * squeeze);
  LOOKS[7] = Math.max(effort * 0.7, pain * (0.55 + 0.45 * squeeze));
  LOOKS[4] = Math.max(tired * (0.35 + 0.2 * Math.sin(me.time * 6.5)), pain * (0.55 - 0.3 * squeeze), f.strike ? 0.3 : 0);
  LOOKS[9] = Math.max(effort * 0.4, pain * 0.7) * (1 - bad);
  // Less than nothing: the brows that go up take the lids along, and then the eyes are really open.
  let shut = Math.max(0.06 + LOOKS[9] * 0.3, LOOKS[9] * 0.35) - 0.88 * bad * (1 - squeeze);
  if (squeeze > 0) shut += (1 - shut) * squeeze;
  me.gone = f.alive && !(f.off & 1) ? 0 : me.gone + dt;
  if (me.gone > 0) {
    // The last thing in it is pain, then everything lets go: lids half down for good, a slack jaw, eyes that look at nothing any more.
    const go = smooth((me.gone - 0.14) / 0.4);
    LOOKS.fill(0);
    LOOKS[1] = -0.1 * go;
    LOOKS[4] = 0.2 + 0.25 * go;
    LOOKS[5] = 0.8 * (1 - go);
    LOOKS[6] = 0.5 * (1 - go);
    LOOKS[7] = 0.8 * (1 - go);
    LOOKS[8] = go;
    shut = 1 - 0.36 * go;
  } else if (f.stun) {
    LOOKS[4] = 0.4;
    LOOKS[8] = 0.8;
    shut = 0.45;
  } else if (f.down) {
    LOOKS[8] = 0.3;
    shut = Math.max(shut, 0.5);
  }
  let dazed = 0;
  if (f.feel && awake) {
    shut = Math.max(shut, f.feel.shut);
    // Hit on the head they look past everything for a while.
    dazed = f.feel.dazed;
    LOOKS[0] += (0.42 * Math.sin(me.time * 4.1 + f.id) - LOOKS[0]) * dazed;
    LOOKS[1] += (0.22 - LOOKS[1]) * dazed;
    LOOKS[8] = Math.max(LOOKS[8], 0.55 * dazed);
    LOOKS[6] = Math.max(LOOKS[6], 0.7 * dazed);
    LOOKS[4] = Math.max(LOOKS[4], 0.4 * dazed);
    shut = Math.max(shut, 0.36 * dazed);
  }
  LOOKS[2] = shut;
  LOOKS[3] = shut;
  const e = me.fresh ? 1 : 1 - Math.exp(-20 * dt);
  const eyes = me.fresh ? 1 : 1 - Math.exp(-(20 - 14 * dazed) * dt);
  for (let i = 0; i < 10; i++) now[i] += (LOOKS[i] - now[i]) * (i < 2 ? eyes : e);
  // Blinking: at its own pace, faster in a fight. The gaps follow from the time, so that everybody sees the same.
  me.blink -= dt;
  if (me.blink < 0) me.blink = 2.2 + 1.7 * Math.sin(me.time * 7.3 + f.id * 2.1);
  if (f.alive && me.blink < 0.14) {
    const lid = 1 - Math.abs(me.blink - 0.07) / 0.07;
    now[2] = Math.max(now[2], lid);
    now[3] = Math.max(now[3], lid);
  }
}
