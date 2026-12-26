// People who need no simulation: passers-by, shopkeepers, whoever watches at the Cage. Some forty numbers say how somebody holds themselves (a
// stance), a walker says where their feet are, and `puppet` makes the same 49 bones of it that shared/figure.js makes of a fighter: twelve
// numbers each, the rotation as three rows, then the place. It costs about a tenth of a fighter, so a street full of people is cheap.
//
// Everything here is seen from the person: x is to their left, y up, z to the front, the ground under them is 0. Hands and elbows are
// told as [out, up, front], out = away from the middle on their own side, so that both arms can be told in the same words.
import { clamp, lerp, smooth, wrapAngle } from './constants.js';
import { besideOf, dutyOf, frontOf, heelOf, runs, strideOf, swingOf } from './gait.js';
import { SKELETON } from './skeleton.js';

// ---------------------------------------------------------------- a stance

/** Where in a stance what is. An arm is fifteen numbers from RIGHT or LEFT on: wrist 3, where the elbow points 3, where the fingers point 3, where the thumb points 3, and then */
export const HIGH = 0; // the hips above the ground
export const SIDE = 1; // and to the right
export const AHEAD = 2; // and to the front
export const HIPS = 3; // turned, the right side forwards
export const LIST = 4; // the right hip higher
export const TWIST = 5; // the shoulders turned
export const TILT = 6; // and leaning to the left
export const BEND = 7; // and forwards
export const LOOK = 8; // the head to the left
export const NOD = 9; // and down
export const COCK = 10; // and on one side
export const HOP = 11; // off the ground, with both feet
export const RIGHT = 12;
export const LEFT = 27;
export const FIRM = 12; // how much the hand goes by these directions; 0 = it simply goes on from the forearm
export const CURL = 13; // fingers: 0 flat, 1 easy, 2 half shut, 3 a fist
export const HANG = 14; // 1 = the wrist is told from the shoulder, 0 = from the ground
export const STANCE = 42;

export const newStance = () => new Float64Array(STANCE);

/** Goes from stance a to stance b by k, 0 to 1, into out. */
export function blend(out, a, b, k) {
  for (let i = 0; i < STANCE; i++) out[i] = a[i] + (b[i] - a[i]) * k;
  return out;
}

/** An arm that hangs and swings, out of what `armOf` in gait.js filled in. arm: RIGHT or LEFT, twist: of the shoulders and hips together. */
export function hangs(s, arm, a, twist) {
  const side = arm === RIGHT ? 1 : -1;
  const c = Math.cos(twist);
  const n = Math.sin(twist) * side;
  const { h, e } = a;
  // The forearm that armOf means goes to the middle of the palm, ours to the wrist.
  s[arm] = (h[1] * c - h[0] * n) * 0.88;
  s[arm + 1] = h[2] * 0.88;
  s[arm + 2] = (h[0] * c + h[1] * n) * 0.88;
  s[arm + 3] = e[1] * c - e[0] * n;
  s[arm + 4] = e[2];
  s[arm + 5] = e[0] * c + e[1] * n;
  for (let i = 6; i < 13; i++) s[arm + i] = 0;
  s[arm + CURL] = 1.15;
  s[arm + HANG] = 1;
}

/** A hand at a place. w: the wrist, e: where the elbow points, f: the fingers, t: the thumb. */
export function reaches(s, arm, w, e, f, t, curl) {
  for (let i = 0; i < 3; i++) {
    s[arm + i] = w[i];
    s[arm + 3 + i] = e[i];
    s[arm + 6 + i] = f[i];
    s[arm + 9 + i] = t[i];
  }
  s[arm + FIRM] = 1;
  s[arm + CURL] = curl;
  s[arm + HANG] = 0;
}

// ---------------------------------------------------------------- the skeleton as it is needed here

const INDEX = {};
SKELETON.forEach((b, i) => {
  INDEX[b.name] = i;
});
const far = (a, b) => Math.sqrt((a[0] - b[0]) * (a[0] - b[0]) + (a[1] - b[1]) * (a[1] - b[1]) + (a[2] - b[2]) * (a[2] - b[2]));

/** Rows of the rotation that a quaternion stands for. */
function rowsOf(q) {
  const [x, y, z, w] = q;
  return [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)];
}
const times = (a, b) => {
  const m = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) m[r * 3 + c] = a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c];
  return m;
};
const back = (m) => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];
const sent = (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];

/** How far the joints of a finger are shut from what they are at rest: flat, easy, half shut, a fist. */
const SHUT = [[-0.2, -0.16, -0.1], [0.12, 0.14, 0.1], [0.55, 0.75, 0.4], [1.05, 1.35, 0.8]];
const THUMB = [[0, 0, 0], [0, 0, 0], [0.12, 0.2, 0.2], [0.3, 0.45, 0.5]];
const FINGERS = ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'];

const HANDS = [1, -1].map((side) => {
  const name = side > 0 ? 'Right' : 'Left';
  const hand = SKELETON[INDEX[`${name}Hand`]];
  const bones = FINGERS.flatMap((f) => [1, 2, 3].map((k) => INDEX[`${name}${f}${k}`]));
  // Per shape and bone twelve numbers, seen from the hand.
  const shapes = SHUT.map((shut, n) => {
    const all = [];
    const made = {};
    bones.forEach((b, i) => {
      const bone = SKELETON[b];
      const parent = SKELETON[bone.parent];
      const up = back(rowsOf(parent.q));
      const a = (i < 3 ? THUMB[n] : shut)[i % 3] * side;
      const turn = times(times(up, rowsOf(bone.q)), [Math.cos(a), -Math.sin(a), 0, Math.sin(a), Math.cos(a), 0, 0, 0, 1]);
      const at = sent(up, [bone.rest[0] - parent.rest[0], bone.rest[1] - parent.rest[1], bone.rest[2] - parent.rest[2]]);
      const on = made[bone.parent];
      let m = turn;
      let p = at;
      if (on !== undefined) {
        m = times(on.m, turn);
        const q = sent(on.m, at);
        p = [on.p[0] + q[0], on.p[1] + q[1], on.p[2] + q[2]];
      }
      made[b] = { m, p };
      for (const v of m) all.push(v);
      for (const v of p) all.push(v);
    });
    return all;
  });
  const clavicle = SKELETON[INDEX[`${name}Clavicle`]];
  const shoulder = SKELETON[INDEX[`${name}UpperArm`]].rest;
  const elbow = SKELETON[INDEX[`${name}LowerArm`]].rest;
  const front = rowsOf(clavicle.q);
  return {
    side, bones, shapes, hand: INDEX[`${name}Hand`], upper: INDEX[`${name}UpperArm`], lower: INDEX[`${name}LowerArm`], clavicle: INDEX[`${name}Clavicle`],
    root: clavicle.rest, shoulder, l1: far(shoulder, elbow), l2: far(elbow, hand.rest), front: [front[2], front[5], front[8]],
  };
});
const LEGS = [1, -1].map((side) => {
  const name = side > 0 ? 'Right' : 'Left';
  return { side, upper: INDEX[`${name}UpperLeg`], lower: INDEX[`${name}LowerLeg`], foot: INDEX[`${name}Foot`] };
});
const [PELVIS, SPINE, CHEST, NECK, HEAD] = ['LowerTorso', 'Spine', 'UpperTorso', 'Neck', 'Head'].map((n) => INDEX[n]);
const THIGH = 0.43;
const SHIN = 0.43;
const LEG = THIGH + SHIN - 0.004;
const [HIP_X, HIP_Y] = [0.1, -0.06]; // a hip joint seen from the middle of the hips
export const SOLE = 0.07; // the ankle over the ground
const BALL = 0.13; // the ball of the foot in front of the ankle

// ---------------------------------------------------------------- arithmetic without garbage

/** Rows of a rotation: first about z, then about x, then about y. */
function turned(m, y, x, z) {
  const a = Math.cos(y);
  const b = Math.sin(y);
  const c = Math.cos(x);
  const d = Math.sin(x);
  const e = Math.cos(z);
  const f = Math.sin(z);
  m[0] = a * e + b * d * f;
  m[1] = b * d * e - a * f;
  m[2] = b * c;
  m[3] = c * f;
  m[4] = c * e;
  m[5] = -d;
  m[6] = a * d * f - b * e;
  m[7] = b * f + a * d * e;
  m[8] = a * c;
  return m;
}

function write(out, bone, m, x, y, z) {
  const o = bone * 12;
  for (let i = 0; i < 9; i++) out[o + i] = m[i];
  out[o + 9] = x;
  out[o + 10] = y;
  out[o + 11] = z;
}

/** Bone with its y axis along (yx, yy, yz), a unit vector, and its z axis as near as possible to (zx, zy, zz). */
function along(out, bone, yx, yy, yz, zx, zy, zz, px, py, pz) {
  let xx = yy * zz - yz * zy;
  let xy = yz * zx - yx * zz;
  let xz = yx * zy - yy * zx;
  const l = 1 / Math.max(1e-9, Math.sqrt(xx * xx + xy * xy + xz * xz));
  xx *= l;
  xy *= l;
  xz *= l;
  const o = bone * 12;
  out[o] = xx;
  out[o + 1] = yx;
  out[o + 2] = xy * yz - xz * yy;
  out[o + 3] = xy;
  out[o + 4] = yy;
  out[o + 5] = xz * yx - xx * yz;
  out[o + 6] = xz;
  out[o + 7] = yz;
  out[o + 8] = xx * yy - xy * yx;
  out[o + 9] = px;
  out[o + 10] = py;
  out[o + 11] = pz;
}

const MP = [1, 0, 0, 0, 1, 0, 0, 0, 1];
const MM = [1, 0, 0, 0, 1, 0, 0, 0, 1];
const MC = [1, 0, 0, 0, 1, 0, 0, 0, 1];
const MN = [1, 0, 0, 0, 1, 0, 0, 0, 1];
const MH = [1, 0, 0, 0, 1, 0, 0, 0, 1];
/** The middle joint of two bones, and the axis it bends about: what `knee` fills in. */
const J = [0, 0, 0, 0, 0, 0];

/** Two bones of lengths a and b from (sx, sy, sz) to (ex, ey, ez), bent towards (px, py, pz). */
function knee(sx, sy, sz, ex, ey, ez, a, b, px, py, pz) {
  let dx = ex - sx;
  let dy = ey - sy;
  let dz = ez - sz;
  const l = Math.max(1e-6, Math.sqrt(dx * dx + dy * dy + dz * dz));
  const d = clamp(l, Math.abs(a - b) + 0.01, a + b - 0.0008);
  dx /= l;
  dy /= l;
  dz /= l;
  const k = px * dx + py * dy + pz * dz;
  let qx = px - dx * k;
  let qy = py - dy * k;
  let qz = pz - dz * k;
  let m = Math.sqrt(qx * qx + qy * qy + qz * qz);
  if (m < 1e-5) {
    qx = 0;
    qy = -dz;
    qz = dy;
    m = Math.max(1e-6, Math.sqrt(qy * qy + qz * qz));
  }
  qx /= m;
  qy /= m;
  qz /= m;
  const c = clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1);
  const s = Math.sqrt(1 - c * c) * a;
  J[0] = sx + dx * c * a + qx * s;
  J[1] = sy + dy * c * a + qy * s;
  J[2] = sz + dz * c * a + qz * s;
  J[3] = dy * qz - dz * qy;
  J[4] = dz * qx - dx * qz;
  J[5] = dx * qy - dy * qx;
}

// ---------------------------------------------------------------- the whole person

/**
 * Fills `out` with twelve numbers for each of the 49 bones, seen from the person. s: a stance, feet: ten numbers from `footing`: of the right
 * foot and then the left the ankle, how far it is turned and how far its heel is up. fine: false = the fingers of whoever is far away do not close by halves.
 */
export function puppet(out, s, feet, fine = true) {
  const hop = s[HOP];
  // The hips are as high as both legs allow.
  turned(MP, s[HIPS], s[BEND] * 0.3, -s[LIST]);
  const px = -s[SIDE];
  const pz = s[AHEAD];
  let high = s[HIGH];
  for (let k = 0; k < 2; k++) {
    const hx = MP[0] * (k === 0 ? -HIP_X : HIP_X) + MP[1] * HIP_Y;
    const hy = MP[3] * (k === 0 ? -HIP_X : HIP_X) + MP[4] * HIP_Y;
    const hz = MP[6] * (k === 0 ? -HIP_X : HIP_X) + MP[7] * HIP_Y;
    const dx = px + hx - feet[k * 5];
    const dz = pz + hz - feet[k * 5 + 2];
    const most = feet[k * 5 + 1] + Math.sqrt(Math.max(0.05, LEG * LEG - dx * dx - dz * dz)) - hy;
    if (high > most) high = most;
  }
  const py = high + hop;
  write(out, PELVIS, MP, px, py, pz);
  turned(MM, (s[HIPS] + s[TWIST]) * 0.5, s[BEND] * 0.65, -(s[LIST] + s[TILT]) * 0.5);
  turned(MC, s[TWIST], s[BEND], -s[TILT]);
  turned(MH, s[LOOK], s[NOD], s[COCK]);
  turned(MN, s[TWIST] * 0.55 + s[LOOK] * 0.45, s[BEND] * 0.55 + s[NOD] * 0.45, -s[TILT] * 0.55 + s[COCK] * 0.45);
  let x = px + MP[1] * 0.11;
  let y = py + MP[4] * 0.11;
  let z = pz + MP[7] * 0.11;
  write(out, SPINE, MM, x, y, z);
  x += MM[1] * 0.12;
  y += MM[4] * 0.12;
  z += MM[7] * 0.12;
  write(out, CHEST, MC, x, y, z);
  const nx = x + MC[1] * 0.25;
  const ny = y + MC[4] * 0.25;
  const nz = z + MC[7] * 0.25;
  write(out, NECK, MN, nx, ny, nz);
  write(out, HEAD, MH, nx + MN[1] * 0.06, ny + MN[4] * 0.06, nz + MN[7] * 0.06);
  arm(out, s, RIGHT, HANDS[0], x, y, z, hop, fine);
  arm(out, s, LEFT, HANDS[1], x, y, z, hop, fine);
  leg(out, LEGS[0], feet, 0, px, py, pz, hop, s[HIPS]);
  leg(out, LEGS[1], feet, 5, px, py, pz, hop, s[HIPS]);
  return out;
}

function arm(out, s, a, H, cx, cy, cz, hop, fine) {
  const { side, root, shoulder, front, l1, l2 } = H;
  // The shoulder at rest, then as far up and forwards as the hand wants it.
  let ox = shoulder[0];
  let oy = shoulder[1] - 1.22;
  let oz = shoulder[2];
  const hang = s[a + HANG];
  const tall = hang * (cy + oy) + s[a + 1] + (1 - hang) * hop;
  const up = 0.06 * smooth((tall - (cy + 0.1)) / 0.5);
  const forth = 0.035 * smooth((s[a + 2] - 0.15) / 0.35);
  ox -= -side * up * 0.35;
  oy += up;
  oz += forth;
  const sx = cx + MC[0] * ox + MC[1] * oy + MC[2] * oz;
  const sy = cy + MC[3] * ox + MC[4] * oy + MC[5] * oz;
  const sz = cz + MC[6] * ox + MC[7] * oy + MC[8] * oz;
  const ry = root[1] - 1.22;
  const bx = cx + MC[0] * root[0] + MC[1] * ry + MC[2] * root[2];
  const by = cy + MC[3] * root[0] + MC[4] * ry + MC[5] * root[2];
  const bz = cz + MC[6] * root[0] + MC[7] * ry + MC[8] * root[2];
  let l = 1 / Math.sqrt((bx - sx) * (bx - sx) + (by - sy) * (by - sy) + (bz - sz) * (bz - sz));
  along(
    out, H.clavicle, (bx - sx) * l, (by - sy) * l, (bz - sz) * l,
    MC[0] * front[0] + MC[1] * front[1] + MC[2] * front[2], MC[3] * front[0] + MC[4] * front[1] + MC[5] * front[2], MC[6] * front[0] + MC[7] * front[1] + MC[8] * front[2], bx, by, bz,
  );

  // The wrist, no further than the arm is long.
  let wx = hang * sx - side * s[a];
  let wy = hang * sy + s[a + 1] + (1 - hang) * hop;
  let wz = hang * sz + s[a + 2];
  const d = Math.sqrt((wx - sx) * (wx - sx) + (wy - sy) * (wy - sy) + (wz - sz) * (wz - sz));
  const most = l1 + l2 - 0.004;
  if (d > most) {
    wx = sx + ((wx - sx) * most) / d;
    wy = sy + ((wy - sy) * most) / d;
    wz = sz + ((wz - sz) * most) / d;
  }
  knee(sx, sy, sz, wx, wy, wz, l1, l2, -side * s[a + 3], s[a + 4], s[a + 5]);
  const [ex, ey, ez, ax, ay, az] = J;
  let yx = (sx - ex) / l1;
  let yy = (sy - ey) / l1;
  let yz = (sz - ez) / l1;
  along(out, H.upper, yx, yy, yz, ay * yz - az * yy, az * yx - ax * yz, ax * yy - ay * yx, sx, sy, sz);
  yx = (ex - wx) / l2;
  yy = (ey - wy) / l2;
  yz = (ez - wz) / l2;
  l = 1 / Math.sqrt(yx * yx + yy * yy + yz * yz);
  yx *= l;
  yy *= l;
  yz *= l;
  // Where the thumb side of the forearm looks when nobody turns it.
  let zx = ay * yz - az * yy;
  let zy = az * yx - ax * yz;
  let zz = ax * yy - ay * yx;
  const firm = s[a + FIRM];
  // The hand.
  const hx = yx * (1 - firm) + side * s[a + 6] * firm;
  const hy = yy * (1 - firm) - s[a + 7] * firm;
  const hz = yz * (1 - firm) - s[a + 8] * firm;
  l = 1 / Math.max(1e-6, Math.sqrt(hx * hx + hy * hy + hz * hz));
  const tx = zx * (1 - firm) - side * s[a + 9] * firm;
  const ty = zy * (1 - firm) + s[a + 10] * firm;
  const tz = zz * (1 - firm) + s[a + 11] * firm;
  along(out, H.hand, hx * l, hy * l, hz * l, tx, ty, tz, wx, wy, wz);
  if (firm > 0) {
    // The forearm turns half way with the hand: two bones turn round each other in there.
    const o = H.hand * 12;
    const k = out[o + 2] * yx + out[o + 5] * yy + out[o + 8] * yz;
    const ux = out[o + 2] - yx * k;
    const uy = out[o + 5] - yy * k;
    const uz = out[o + 8] - yz * k;
    if (ux * zx + uy * zy + uz * zz > -0.75) {
      zx += ux;
      zy += uy;
      zz += uz;
    }
  }
  along(out, H.lower, yx, yy, yz, zx, zy, zz, ex, ey, ez);

  // The fingers.
  const curl = clamp(s[a + CURL], 0, 3);
  let n = Math.floor(fine ? curl : curl + 0.5);
  let k = curl - n;
  if (n > 2 || !fine) {
    n = Math.min(n, 3);
    k = 0;
  }
  const from = H.shapes[n];
  const to = H.shapes[k > 0 ? n + 1 : n];
  const o = H.hand * 12;
  const m0 = out[o];
  const m1 = out[o + 1];
  const m2 = out[o + 2];
  const m3 = out[o + 3];
  const m4 = out[o + 4];
  const m5 = out[o + 5];
  const m6 = out[o + 6];
  const m7 = out[o + 7];
  const m8 = out[o + 8];
  for (let i = 0; i < 15; i++) {
    const q = H.bones[i] * 12;
    const r = i * 12;
    for (let c = 0; c < 3; c++) {
      const u = from[r + c] + (to[r + c] - from[r + c]) * k;
      const v = from[r + 3 + c] + (to[r + 3 + c] - from[r + 3 + c]) * k;
      const w = from[r + 6 + c] + (to[r + 6 + c] - from[r + 6 + c]) * k;
      out[q + c] = m0 * u + m1 * v + m2 * w;
      out[q + 3 + c] = m3 * u + m4 * v + m5 * w;
      out[q + 6 + c] = m6 * u + m7 * v + m8 * w;
    }
    const u = from[r + 9] + (to[r + 9] - from[r + 9]) * k;
    const v = from[r + 10] + (to[r + 10] - from[r + 10]) * k;
    const w = from[r + 11] + (to[r + 11] - from[r + 11]) * k;
    out[q + 9] = m0 * u + m1 * v + m2 * w + wx;
    out[q + 10] = m3 * u + m4 * v + m5 * w + wy;
    out[q + 11] = m6 * u + m7 * v + m8 * w + wz;
  }
}

function leg(out, L, feet, o, px, py, pz, hop, hips) {
  const ox = -L.side * HIP_X;
  const hx = px + MP[0] * ox + MP[1] * HIP_Y;
  const hy = py + MP[3] * ox + MP[4] * HIP_Y;
  const hz = pz + MP[6] * ox + MP[7] * HIP_Y;
  const ax = feet[o];
  const ay = feet[o + 1] + hop;
  const az = feet[o + 2];
  const yaw = feet[o + 3];
  // A knee looks where the foot does, and a little where the hips do.
  const to = yaw * 0.7 + hips * 0.3 - L.side * 0.04;
  knee(hx, hy, hz, ax, ay, az, THIGH, SHIN, Math.sin(to), 0, Math.cos(to));
  const [kx, ky, kz, nx, ny, nz] = J;
  let yx = (hx - kx) / THIGH;
  let yy = (hy - ky) / THIGH;
  let yz = (hz - kz) / THIGH;
  along(out, L.upper, yx, yy, yz, yy * nz - yz * ny, yz * nx - yx * nz, yx * ny - yy * nx, hx, hy, hz);
  yx = kx - ax;
  yy = ky - ay;
  yz = kz - az;
  const l = 1 / Math.max(1e-6, Math.sqrt(yx * yx + yy * yy + yz * yz));
  yx *= l;
  yy *= l;
  yz *= l;
  along(out, L.lower, yx, yy, yz, yy * nz - yz * ny, yz * nx - yx * nz, yx * ny - yy * nx, kx, ky, kz);
  turned(MN, yaw, feet[o + 4], 0);
  write(out, L.foot, MN, ax, ay, az);
}

/** Puts the bones, seen from the person until now, into the world. */
export function settle(out, x, y, z, yaw) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  for (let o = 0; o < SKELETON.length * 12; o += 12) {
    for (let i = 0; i < 3; i++) {
      const a = out[o + i];
      const b = out[o + 6 + i];
      out[o + i] = a * c + b * s;
      out[o + 6 + i] = b * c - a * s;
    }
    const a = out[o + 9];
    const b = out[o + 11];
    out[o + 9] = a * c + b * s + x;
    out[o + 10] += y;
    out[o + 11] = b * c - a * s + z;
  }
  return out;
}

// ---------------------------------------------------------------- somebody on their way

/** One foot: where it stands or is to come down, where it left the ground, and where its ankle is now. */
const newFoot = (side) => ({ side, x: 0, y: 0, z: 0, yaw: 0, fx: 0, fy: 0, fz: 0, fyaw: 0, t: 1, s0: 0, T: 0.3, home: false, heel: 0, heel0: 0, ax: 0, ay: 0, az: 0, ayaw: 0 });

/** What has to be remembered of whoever walks. x, y, z: the ground under them, v: m/s, go: 0 standing to 1 on their way, phase: of the right foot, see gait.js. */
export const newWalker = () => ({ fresh: true, x: 0, y: 0, z: 0, yaw: 0, spin: 0, v: 0, go: 0, phase: 0, moving: false, first: 1, feet: [newFoot(1), newFoot(-1)] });

const SWING = [0, 0, 0];
const WIDE = 0.1; // half of what is between the feet of whoever stands

/** Stands somebody somewhere, without a step. floor(x, z): how high the ground is there. */
export function putDown(w, x, z, yaw, floor) {
  w.fresh = false;
  w.x = x;
  w.z = z;
  w.yaw = yaw;
  w.spin = 0;
  w.v = 0;
  w.go = 0;
  w.moving = false;
  for (const f of w.feet) {
    f.x = x - Math.cos(yaw) * WIDE * f.side;
    f.z = z + Math.sin(yaw) * WIDE * f.side;
    f.y = floor(f.x, f.z);
    f.yaw = yaw - f.side * 0.14;
    f.t = 1;
    f.heel = 0;
    f.home = false;
    f.ax = f.x;
    f.ay = f.y + SOLE;
    f.az = f.z;
    f.ayaw = f.yaw;
  }
  w.y = (w.feet[0].y + w.feet[1].y) / 2;
}

function lifts(f, s0, home, T) {
  f.t = 0;
  f.s0 = s0;
  f.home = home;
  f.T = T;
  f.fx = f.ax;
  f.fy = f.ay - SOLE;
  f.fz = f.az;
  f.fyaw = f.ayaw;
  f.heel0 = f.heel;
}

/**
 * They are at (x, z) now and turn towards yaw; the feet follow by themselves: whichever stands, stands still, and the other one goes where it
 * will be needed. brisk: how quickly they turn.
 */
export function walk(w, dt, x, z, yaw, floor, brisk = 4.5) {
  if (dt <= 0) return;
  const vx = (x - w.x) / dt;
  const vz = (z - w.z) / dt;
  w.x = x;
  w.z = z;
  // Round towards yaw like a door with a good closer: quickly, but never beyond.
  const e = wrapAngle(w.yaw - yaw);
  const c = w.spin + brisk * e;
  const fade = Math.exp(-brisk * dt);
  w.spin = (w.spin - brisk * c * dt) * fade;
  w.yaw = wrapAngle(yaw + (e + c * dt) * fade);
  const speed = Math.sqrt(vx * vx + vz * vz);
  w.v += (Math.min(speed, 6) - w.v) * (1 - Math.exp(-14 * dt));
  w.go += (smooth(w.v / 0.9) - w.go) * (1 - Math.exp(-(w.v > 0.4 ? 14 : 7) * dt));
  const { v } = w;
  const [right, left] = w.feet;
  const duty = dutyOf(v);
  if (!w.moving && v > 0.22) {
    // The first step is taken by the foot that has been left behind.
    const behind = (f) => (x - f.x) * vx + (z - f.z) * vz;
    w.first = behind(right) > behind(left) ? 1 : -1;
    w.phase = w.first > 0 ? duty : duty + 0.5;
    if (w.phase >= 1) w.phase -= 1;
    w.moving = true;
  } else if (w.moving && v < 0.14) w.moving = false;
  if (w.moving) {
    w.phase += (v * dt) / strideOf(v);
    if (w.phase >= 1) w.phase -= Math.floor(w.phase);
  }
  const ux = Math.sin(w.yaw);
  const uz = Math.cos(w.yaw);
  let base = 0;
  for (const f of w.feet) {
    const other = f.side > 0 ? left : right;
    let p = w.phase + (f.side > 0 ? 0 : 0.5);
    if (p >= 1) p -= 1;
    // Where it belongs if they stay here. The right is at (-uz, ux).
    const hx = x - uz * WIDE * f.side;
    const hz = z + ux * WIDE * f.side;
    if (f.t >= 1) {
      const up = w.moving && p < 0.93 ? heelOf(p, v) * w.go : 0;
      f.heel += (up - f.heel) * (1 - Math.exp(-24 * dt));
      if (w.moving) {
        if (p >= duty && p < 0.93 && (other.t >= 1 || runs(v) > 0.05)) lifts(f, p < duty + 0.05 ? duty : p, false, 0);
      } else if (other.t >= 1) {
        const gone = Math.sqrt((hx - f.x) * (hx - f.x) + (hz - f.z) * (hz - f.z));
        const round = Math.abs(wrapAngle(w.yaw - f.side * 0.14 - f.yaw));
        if (gone > 0.11 || round > 0.5) lifts(f, 0, true, 0.27 + 0.22 * Math.min(gone, 0.6));
      }
    }
    if (f.t < 1) {
      if (!f.home && !w.moving) lifts(f, 0, true, 0.24);
      let k = 0;
      let high = 0;
      let out = 0;
      let to = w.yaw;
      if (f.home) {
        f.t = Math.min(1, f.t + dt / f.T);
        k = smooth(f.t);
        const gone = Math.sqrt((hx - f.fx) * (hx - f.fx) + (hz - f.fz) * (hz - f.fz));
        high = Math.sin(f.t * Math.PI) * (0.03 + 0.07 * Math.min(gone, 0.6));
        // It is there when the body is: whoever still moves a little is met.
        const rest = (1 - f.t) * f.T;
        f.x = hx + vx * rest;
        f.z = hz + vz * rest;
        to -= f.side * 0.14;
        f.heel = f.heel0 * (1 - smooth(f.t * 1.6));
      } else {
        const s = p >= f.s0 ? (p - f.s0) / (1 - f.s0) : 1;
        f.t = s;
        const rest = s < 1 ? ((1 - p) * strideOf(v)) / Math.max(0.2, v) : 0;
        const front = frontOf(v) * smooth(v / 0.7);
        const beside = lerp(WIDE, besideOf(v), smooth(v / 0.8)) * f.side;
        const n = 1 / Math.max(0.2, speed);
        f.x = x + vx * rest + vx * n * front - uz * beside;
        f.z = z + vz * rest + vz * n * front + ux * beside;
        to += clamp(w.spin * rest, -0.8, 0.8) - f.side * 0.09;
        swingOf(s, v, SWING, Math.min(1, (1 - f.s0) / Math.max(0.05, 1 - duty)));
        k = SWING[0];
        high = SWING[1];
        out = SWING[2] * f.side;
        // The heel is up when it leaves, and comes down first.
        f.heel = lerp(f.heel0 + 0.25 * w.go * Math.sin(Math.min(1, s * 2.2) * Math.PI), -0.3 * w.go, smooth(s * 1.15));
      }
      f.y = floor(f.x, f.z);
      if (f.t >= 1) f.yaw = to;
      f.ax = f.fx + (f.x - f.fx) * k - uz * out;
      f.az = f.fz + (f.z - f.fz) * k + ux * out;
      // Up a kerb at once, down from it late.
      const rise = f.y > f.fy ? smooth(k * 1.7) : smooth((k - 0.35) * 1.55);
      f.ay = f.fy + (f.y - f.fy) * rise + high + SOLE + (f.heel < 0 ? -f.heel * 0.05 : 0);
      f.ayaw = f.fyaw + wrapAngle(to - f.fyaw) * smooth(f.t);
    } else {
      // On the ground: it rolls over the ball of the foot.
      const n = Math.sin(f.heel);
      const m = Math.cos(f.heel);
      const forth = f.heel > 0 ? BALL - BALL * m + SOLE * n : 0;
      f.ax = f.x + Math.sin(f.yaw) * forth;
      f.az = f.z + Math.cos(f.yaw) * forth;
      f.ay = f.y + (f.heel > 0 ? SOLE * m + BALL * n : SOLE - f.heel * 0.05);
      f.ayaw = f.yaw;
    }
    base += f.t >= 1 ? f.y : lerp(f.fy, f.y, 0.5);
  }
  w.y += (base / 2 - w.y) * (1 - Math.exp(-9 * dt));
}

/** The feet of a walker as `puppet` wants them. */
export function footing(w, out) {
  const c = Math.cos(w.yaw);
  const s = Math.sin(w.yaw);
  for (let k = 0; k < 2; k++) {
    const f = w.feet[k];
    const dx = f.ax - w.x;
    const dz = f.az - w.z;
    out[k * 5] = dx * c - dz * s;
    out[k * 5 + 1] = f.ay - w.y;
    out[k * 5 + 2] = dx * s + dz * c;
    out[k * 5 + 3] = wrapAngle(f.ayaw - w.yaw);
    out[k * 5 + 4] = f.heel;
  }
  return out;
}
