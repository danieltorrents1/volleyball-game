// Fits the source body (1.72 m, arms a little out, palms to the front) into ours: the joints of shared/constants.js, arms
// and legs straight down, thumbs to the front, hands closed round a handle. Everything is worked out for the right side
// (-x); the left one is its mirror image. Bones turn stiffly with their joints, whatever crosses a joint bends with it.
import { PARTS } from '../../shared/constants.js';

const joint = (i) => PARTS[i].joint;
const NECK = joint(0)[1];
const WAIST = joint(1)[1];
const SHOULDER = joint(3);
const ELBOW = joint(4);
const HIP = joint(7);
const KNEE = joint(8);
const WRIST = [ELBOW[0], 0.9, 0];
const ANKLE = [KNEE[0], 0.07, 0];

/** The same joints in the source, measured on its bones. */
const FROM = {
  shoulder: [-0.16, 1.392, -0.023], elbow: [-0.212, 1.12, -0.033], wrist: [-0.258, 0.884, 0.018], knuckles: [-0.252, 0.803, 0.028],
  hip: [-0.077, 0.885, -0.022], knee: [-0.072, 0.448, -0.02], ankle: [-0.075, 0.062, -0.028],
};

/** Where the pieces part: heights of the joints in our body. */
export const AT = { neck: 1.475, waist: WAIST, elbow: ELBOW[1], wrist: WRIST[1], hip: HIP[1], knee: KNEE[1], ankle: 0.075 };
/** The middle of every segment's upper joint: the origin of its meshes. */
export const ORIGIN = {
  Head: [0, NECK, 0], UpperTorso: [0, WAIST, 0], LowerTorso: joint(2),
  UpperArm: SHOULDER, LowerArm: ELBOW, Hand: WRIST, UpperLeg: HIP, LowerLeg: KNEE, Foot: ANKLE,
};

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

/** A curve through [from, to] pairs, straight between them. */
const curve = (list) => (x) => {
  let i = 1;
  while (i < list.length - 1 && x > list[i][0]) i++;
  const [[a, b], [c, d]] = [list[i - 1], list[i]];
  return b + ((x - a) / (c - a)) * (d - b);
};
const HEAD_SCALE = 0.98; // as in the people of client/assets/people
const CHIN = [1.5, 1.525];
const height = curve([[0.8, 0.85], [0.885, HIP[1]], [1.06, WAIST], [1.392, SHOULDER[1]], [1.445, 1.475], CHIN, [CHIN[0] + 1, CHIN[1] + HEAD_SCALE]]);
const wideHip = curve([[0, 0], [0.077, 0.1], [0.145, 0.17], [0.3, 0.33]]);
const wideShoulder = curve([[0, 0], [0.11, 0.123], [0.16, 0.235], [0.3, 0.38]]);

export function torso([x, y, z]) {
  const w = Math.abs(x);
  const hip = 1 - smooth(0.95, 1.1, y);
  const shoulder = smooth(1.24, 1.38, y) * (1 - smooth(1.43, 1.47, y));
  const head = smooth(1.45, 1.53, y);
  const plain = w * (1.1 + (HEAD_SCALE - 1.1) * head);
  const wide = plain + (wideHip(w) - plain) * hip + (wideShoulder(w) - plain) * shoulder;
  return [Math.sign(x) * wide, height(y), (z + 0.022) * (1.09 + (HEAD_SCALE - 1.09) * head)];
}

const sub = (a, b) => a.map((v, i) => v - b[i]);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => a.map((v) => v / Math.hypot(...a));

/** A limb between two joints: turned so that it hangs straight down, as long as ours, `thick` times as thick. */
function limb(a, b, to, long, thick) {
  const down = unit(sub(b, a));
  const x = unit(cross(down, [0, 0, 1]).map((v) => -v)); // to the side, square to the limb
  const z = cross(x, down.map((v) => -v));
  const k = long / Math.hypot(...sub(b, a));
  return (p) => {
    const d = sub(p, a);
    return [to[0] + dot(d, x) * thick, to[1] - dot(d, down) * k, to[2] + dot(d, z) * thick];
  };
}
const HAND = 1.18;
const upperArm = limb(FROM.shoulder, FROM.elbow, SHOULDER, SHOULDER[1] - ELBOW[1], 1.12);
const foreArm = limb(FROM.elbow, FROM.wrist, ELBOW, ELBOW[1] - WRIST[1], 1.12);
const hand = limb(FROM.wrist, FROM.knuckles, WRIST, 0.081 * HAND, HAND);
const thigh = limb(FROM.hip, FROM.knee, HIP, HIP[1] - KNEE[1], 1.12);
const shin = limb(FROM.knee, FROM.ankle, KNEE, KNEE[1] - ANKLE[1], 1.12);
const SPLAY = 0.2; // the source stands with its toes turned out further than ours does
const foot = (p) => {
  const [x, z] = [(p[0] - FROM.ankle[0]) * 1.1, (p[2] - FROM.ankle[2]) * 1.12];
  return [ANKLE[0] + x * Math.cos(SPLAY) + z * Math.sin(SPLAY), (p[1] * ANKLE[1]) / FROM.ankle[1], z * Math.cos(SPLAY) - x * Math.sin(SPLAY)];
};

/** The forearm turns the palm inwards: nothing at the elbow, a quarter turn at the wrist. */
export function twist([x, y, z]) {
  const a = (Math.PI / 2) * smooth(ELBOW[1] - 0.02, WRIST[1] + 0.02, y);
  const [s, c] = [Math.sin(a), Math.cos(a)];
  const dx = x - ELBOW[0];
  return [ELBOW[0] + dx * c + z * s, y, z * c - dx * s];
}

/** How the arm and the leg carry whatever belongs to them. stiff: bones, which do not bend at joints. */
export const FIT = {
  torso,
  upperArm, thigh, shin, foot,
  foreArm: (p) => twist(foreArm(p)),
  hand: (p) => twist(hand(p)),
  arm(p) {
    const shoulder = 1 - smooth(1.33, 1.42, p[1]) * smooth(-0.21, -0.15, p[0]);
    const elbow = 1 - smooth(1.09, 1.15, p[1]);
    const wrist = 1 - smooth(0.865, 0.905, p[1]);
    const q = mix(torso(p), upperArm(p), shoulder);
    return twist(mix(mix(q, foreArm(p), elbow), hand(p), wrist));
  },
  leg(p) {
    const hip = 1 - smooth(0.84, 0.93, p[1]);
    const knee = 1 - smooth(0.42, 0.48, p[1]);
    const ankle = 1 - smooth(0.055, 0.1, p[1]);
    return mix(mix(mix(torso(p), thigh(p), hip), shin(p), knee), foot(p), ankle);
  },
};

/** Applies a fit to a mesh. */
export function fitted(mesh, fit) {
  const positions = [];
  for (let i = 0; i < mesh.positions.length; i += 3) positions.push(...fit(mesh.positions.slice(i, i + 3)));
  return { positions, index: mesh.index };
}

const GATHER = [28, 9, -4, -18]; // and how far it leans in, so that all four lie side by side
const TO_PALM = [[62, 80, 38], [66, 84, 40], [70, 86, 42], [74, 86, 44]]; // degrees each finger joint bends: index to little finger

/**
 * Closes the hand. bones: the 27 bones of the hand, already fitted, as pieces(). They are found by where they lie: eight in
 * the wrist, then five rays, each a chain of bones from the wrist outwards.
 */
export function fist(bones) {
  const long = (b) => Math.hypot(...sub(b.hi, b.lo));
  const starts = bones.filter((b) => long(b) > 0.052 && b.hi[1] > WRIST[1] - 0.06);
  const wrist = bones.filter((b) => !starts.includes(b) && b.hi[1] > WRIST[1] - 0.025);
  const free = new Set(bones.filter((b) => !starts.includes(b) && !wrist.includes(b)));
  if (starts.length !== 5 || wrist.length !== 8) throw new Error(`a strange hand: ${starts.length} fingers, ${wrist.length} bones in the wrist`);
  // The rays from the thumb (front) to the little finger (back).
  const rays = starts.sort((a, b) => b.mid[2] - a.mid[2]).map((b) => [b]);
  const tip = (b) => ends(b)[1];
  for (let step = 0; step < 3; step++) {
    for (const ray of rays) {
      if (ray === rays[0] && step === 2) continue; // the thumb has one bone less
      const from = tip(ray[ray.length - 1]);
      let best = null;
      let least = 1;
      for (const b of free) {
        const d = Math.hypot(...sub(ends(b)[0], from));
        if (d < least) [best, least] = [b, d];
      }
      if (best) ray.push(best);
      free.delete(best);
    }
  }
  rays.forEach((ray, i) => {
    if (i === 0) {
      // The thumb lies over the fingers: turned across the palm, then bent at its joint.
      bend(ray, 0, unit([0.35, 0.25, 0.9]), 20);
      bend(ray, 1, unit([0.75, 0.55, 0.35]), 28);
      bend(ray, 2, unit([0.75, 0.55, 0.35]), 34);
      return;
    }
    for (let k = 0; k < 3; k++) bend(ray, k + 1, [0, 0, 1], TO_PALM[i - 1][k]);
    bend(ray, 1, [0, 1, 0], GATHER[i - 1]);
  });
  return [...wrist, ...rays.flat()];
}

/** The upper and the lower end of a small bone. */
function ends(b) {
  const pick = (ok) => {
    const sum = [0, 0, 0];
    let n = 0;
    for (let i = 0; i < b.positions.length; i += 3) {
      if (!ok(b.positions[i + 1])) continue;
      for (let k = 0; k < 3; k++) sum[k] += b.positions[i + k];
      n++;
    }
    return sum.map((v) => v / n);
  };
  const h = b.hi[1] - b.lo[1];
  return [pick((y) => y > b.hi[1] - h * 0.25), pick((y) => y < b.lo[1] + h * 0.25)];
}

/** Turns bone k of a ray and all that follow about the joint above it. */
function bend(ray, k, axis, degrees) {
  if (!ray[k]) return;
  const at = ray[k].top ?? ends(ray[k])[0];
  const a = (degrees * Math.PI) / 180;
  const [s, c] = [Math.sin(a), Math.cos(a)];
  const turn = (p) => {
    const d = sub(p, at);
    const e = cross(axis, d);
    const f = dot(axis, d) * (1 - c);
    return d.map((v, i) => at[i] + v * c + e[i] * s + axis[i] * f);
  };
  for (let i = k; i < ray.length; i++) {
    const b = ray[i];
    b.top = turn(b.top ?? ends(b)[0]);
    for (let j = 0; j < b.positions.length; j += 3) {
      const p = turn(b.positions.slice(j, j + 3));
      for (let q = 0; q < 3; q++) b.positions[j + q] = p[q];
    }
  }
}
