// The skeleton that everybody shares, and how a body from the source is brought to it. All people have the same
// joints, because a fight has to be fair; thickness, muscles and faces stay their own.
import { ANKLE, PARTS } from '../../shared/constants.js';

const FOREARM = 0.24; // elbow to wrist; the grip (HAND) is 6 to 7 cm further on, in the palm
const FINGERS = ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'];

export const SEGMENTS = ['LowerTorso', 'UpperTorso', 'Head', 'RightUpperArm', 'RightLowerArm', 'RightHand', 'LeftUpperArm', 'LeftLowerArm', 'LeftHand',
  'RightUpperLeg', 'RightLowerLeg', 'RightFoot', 'LeftUpperLeg', 'LeftLowerLeg', 'LeftFoot'];

/** name, parent, segment, physical part, bones of the source that belong to it, where it begins and ends there. */
function list() {
  const out = [
    ['LowerTorso', null, 'LowerTorso', 2, /^(root|pelvis\..|spine05)$/],
    ['Spine', 'LowerTorso', 'UpperTorso', 1, /^(spine04|spine03)$/],
    ['UpperTorso', 'Spine', 'UpperTorso', 1, /^(spine02|spine01|breast\..)$/],
    ['Neck', 'UpperTorso', 'UpperTorso', 1, /^neck0[12]$/],
    ['Head', 'Neck', 'Head', 0, /^(neck03|head|jaw|special|eye|orbic|oris|risor|tongue|tempor|levator|oculi)/],
  ];
  for (const [S, s, arm, leg] of [['Right', 'R', 3, 7], ['Left', 'L', 5, 9]]) {
    const m = (t) => new RegExp(`^(${t})\\.${s}$`);
    out.push(
      [`${S}Clavicle`, 'UpperTorso', 'UpperTorso', 1, m('clavicle|shoulder01'), `clavicle.${s}`, `upperarm01.${s}`],
      [`${S}UpperArm`, `${S}Clavicle`, `${S}UpperArm`, arm, m('upperarm0[12]'), `upperarm01.${s}`, `lowerarm01.${s}`],
      [`${S}LowerArm`, `${S}UpperArm`, `${S}LowerArm`, arm + 1, m('lowerarm0[12]'), `lowerarm01.${s}`, `wrist.${s}`],
      [`${S}Hand`, `${S}LowerArm`, `${S}Hand`, arm + 1, m('wrist|metacarpal.'), `wrist.${s}`, `finger3-1.${s}`],
    );
    FINGERS.forEach((f, i) => {
      for (let k = 1; k < 4; k++) {
        const b = `finger${i + 1}-${k}.${s}`;
        out.push([`${S}${f}${k}`, k === 1 ? `${S}Hand` : `${S}${f}${k - 1}`, `${S}Hand`, arm + 1, m(`finger${i + 1}-${k}`), b, k < 3 ? `finger${i + 1}-${k + 1}.${s}` : `${b}____tail`]);
      }
    });
    out.push(
      [`${S}UpperLeg`, 'LowerTorso', `${S}UpperLeg`, leg, m('upperleg0[12]'), `upperleg01.${s}`, `lowerleg01.${s}`],
      [`${S}LowerLeg`, `${S}UpperLeg`, `${S}LowerLeg`, leg + 1, m('lowerleg0[12]'), `lowerleg01.${s}`, `foot.${s}`],
      [`${S}Foot`, `${S}LowerLeg`, `${S}Foot`, leg + 1, m('foot|toe.-.'), `foot.${s}`, `toe3-1.${s}`],
    );
  }
  return out.map(([name, parent, segment, part, own, head, tail]) => ({ name, parent, segment, part, own, head, tail }));
}
export const BONES = list();
const INDEX = new Map(BONES.map((b, i) => [b.name, i]));
export const boneIndex = (name) => INDEX.get(name);

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a) => Math.hypot(...a);
const unit = (a) => a.map((v) => v / len(a));
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const V = { sub, add, dot, len, unit, cross };

/** Rows x, y, z of a frame whose -y runs along `down` and whose z is as near to `front` as it can be. */
function frame(down, front) {
  const y = unit(down).map((v) => -v);
  const z = unit(add(front, y, -dot(front, y)));
  return [cross(y, z), y, z];
}

function quat([x, y, z]) {
  // Columns of the rotation are the axes.
  const m = [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]];
  const t = m[0] + m[4] + m[8];
  let q;
  if (t > 0) {
    const s = Math.sqrt(t + 1) * 2;
    q = [(m[7] - m[5]) / s, (m[2] - m[6]) / s, (m[3] - m[1]) / s, s / 4];
  } else {
    const i = m[0] > m[4] && m[0] > m[8] ? 0 : m[4] > m[8] ? 1 : 2;
    const j = (i + 1) % 3;
    const k = (i + 2) % 3;
    const s = Math.sqrt(1 + m[i * 4] - m[j * 4] - m[k * 4]) * 2;
    q = [0, 0, 0, (m[k * 3 + j] - m[j * 3 + k]) / s];
    q[i] = s / 4;
    q[j] = (m[j * 3 + i] + m[i * 3 + j]) / s;
    q[k] = (m[k * 3 + i] + m[i * 3 + k]) / s;
  }
  return q;
}

/** Joints and frames of a body as the source has it. */
function measure(src, p) {
  const at = (n) => src.joint(p, n.includes('____') ? n : `${n}____head`);
  const out = BONES.map((b) => {
    if (!b.head) return null;
    const head = at(b.head);
    const tail = at(b.tail);
    const side = b.name.startsWith('Left') ? 'L' : 'R';
    let front = [0, 0, 1];
    if (b.segment.endsWith('Hand')) {
      front = sub(at(`finger2-1.${side}`), at(`finger5-1.${side}`));
      if (b.name.includes('Thumb')) {
        // A thumb closes towards the middle of the palm, about an axis of its own.
        const palm = add(at(`finger5-1.${side}`), sub(at(`finger3-2.${side}`), at(`finger3-1.${side}`)), 0.5);
        front = cross(sub(tail, head), sub(palm, at(`finger1-2.${side}`)));
        if (side === 'L') front = front.map((v) => -v);
      }
    }
    const down = b.name.endsWith('Foot') ? [0, -1, 0] : sub(tail, head);
    if (b.name.endsWith('Foot')) front = sub(tail, head).map((v, k) => (k === 1 ? 0 : v));
    return { head, long: b.name.endsWith('Foot') ? null : len(sub(tail, head)), frame: frame(down, front) };
  });
  const hips = add(at('upperleg01.L'), at('upperleg01.R')).map((v) => v / 2);
  let low = 1e9;
  for (let v = 0; v < 13380; v++) low = Math.min(low, p[v * 3 + 1]);
  return { bones: out, hips, neck: at('neck01'), skull: at('head'), waist: at('spine04'), chest: at('spine02'), sole: low };
}

const UP = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];

/** The skeleton in the rest pose, made once from the body of an ordinary man. */
export function makeSkeleton(src, p) {
  const m = measure(src, p);
  const at = new Map([['LowerTorso', [0, 0.99, 0]], ['Spine', [0, 1.1, 0]], ['UpperTorso', [0, 1.22, 0]], ['Neck', [0, 1.47, 0]], ['Head', PARTS[0].joint]]);
  const thick = scaleOf(m);
  const rest = BONES.map((b, i) => {
    const s = m.bones[i];
    const S = b.name.startsWith('Left') ? 'Left' : 'Right';
    let f = s ? s.frame : UP;
    let pos = at.get(b.name);
    if (b.name.endsWith('Clavicle')) pos = [S === 'Left' ? 0.03 : -0.03, 1.44, 0.02];
    if (b.name.endsWith('UpperArm') || b.name.endsWith('UpperLeg')) pos = PARTS[b.part].joint;
    if (!pos) {
      const up = INDEX.get(b.parent);
      const from = at.get(b.parent);
      const down = rowsOf(at, b.parent)[1].map((v) => -v);
      if (b.name.endsWith('LowerArm')) pos = add(from, down, PARTS[3].joint[1] - PARTS[4].joint[1]);
      else if (b.name.endsWith('Hand')) pos = add(from, down, FOREARM);
      else if (b.name.endsWith('LowerLeg')) pos = PARTS[b.part].joint;
      else if (b.name.endsWith('Foot')) pos = add(PARTS[b.part].pos, ANKLE);
      else pos = b.name.endsWith('1') ? add(from, sub(s.head, m.bones[up].head), thick) : add(from, down, m.bones[up].long * thick);
    }
    if (/Leg|Foot/.test(b.name)) f = UP;
    if (b.name.endsWith('Clavicle')) f = frame(sub(PARTS[S === 'Left' ? 5 : 3].joint, pos), [0, 0, 1]);
    at.set(b.name, pos);
    FRAMES.set(b.name, f);
    return { ...b, rest: pos, frame: f, q: quat(f), long: s ? s.long * thick : 0 };
  });
  return rest;
}
const FRAMES = new Map();
const rowsOf = (_, name) => FRAMES.get(name);

/** Source metres to ours, so that the legs come out right. */
const scaleOf = (m) => (0.93 / (m.hips[1] - m.sole)) * 1.01;

/**
 * Moves every vertex (and helper) of body p to the shared joints. weights = (v) => [[bone, weight], ...].
 * grow: { head, hands } sizes that differ from the rest of the body.
 */
export function toRest(src, p, rest, weights, { head = 1 } = {}) {
  const m = measure(src, p);
  const k = scaleOf(m);
  const broad = 0.235 / Math.abs(m.bones[INDEX.get('LeftUpperArm')].head[0]);
  const wide = Math.min(broad, k * 1.1);
  const maps = rest.map((b, i) => {
    const s = m.bones[i];
    if (s) {
      const next = rest.find((c) => c.parent === b.name && c.name !== `${b.name}1`);
      const long = b.name.endsWith('Clavicle') ? len(sub(PARTS[b.name[0] === 'L' ? 5 : 3].joint, b.rest)) : /Arm|Leg/.test(b.name) ? len(sub(next.rest, b.rest)) : b.long;
      // The shoulders of the simulation are set wide; a little less muscle on them keeps people from looking padded.
      const slim = b.name.endsWith('Clavicle') ? k * 0.84 : b.name.endsWith('UpperArm') ? k * 0.92 : k;
      const c = b.name.endsWith('Foot') ? [k, (b.rest[1]) / (s.head[1] - m.sole), k] : [slim, long / s.long, slim];
      return { from: s.head, to: b.rest, a: s.frame, b: b.frame, c };
    }
    // The trunk goes straight up: hips, waist, chest, neck and skull each at their height.
    const T = {
      LowerTorso: [m.hips, [0, 0.93, 0], [k, (1.1 - 0.93) / (m.waist[1] - m.hips[1]), k]],
      Spine: [m.waist, [0, 1.1, 0], [k * 0.5 + wide * 0.5, (1.22 - 1.1) / (m.chest[1] - m.waist[1]), k]],
      UpperTorso: [m.chest, [0, 1.22, 0], [wide, (1.48 - 1.22) / (m.neck[1] - m.chest[1]), k]],
      Neck: [m.neck, [0, 1.48, -0.012], [k, (1.618 - 1.48) / (m.skull[1] - m.neck[1]), k]],
      Head: [m.skull, [0, 1.618, 0.002], [k * head, k * head, k * head]],
    }[b.name];
    return { from: T[0], to: T[1], a: UP, b: UP, c: T[2] };
  });
  // Front to back the trunk keeps its own curve: only the shift of the hips is taken out.
  for (const n of ['LowerTorso', 'Spine', 'UpperTorso']) maps[INDEX.get(n)].to = [...maps[INDEX.get(n)].to.slice(0, 2), (maps[INDEX.get(n)].from[2] - (m.bones[INDEX.get('LeftUpperArm')].head[2] + m.hips[2]) / 2) * k];
  const out = new Float64Array(p.length);
  for (let v = 0; v < p.length / 3; v++) {
    const at = [p[v * 3], p[v * 3 + 1], p[v * 3 + 2]];
    for (const [b, w] of weights(v)) {
      const { from, to, a, b: f, c } = maps[b];
      const d = sub(at, from);
      const l = [dot(d, a[0]) * c[0], dot(d, a[1]) * c[1], dot(d, a[2]) * c[2]];
      for (let i = 0; i < 3; i++) out[v * 3 + i] += w * (to[i] + l[0] * f[0][i] + l[1] * f[1][i] + l[2] * f[2][i]);
    }
  }
  return out;
}

/** Weights of the source gathered onto our bones, for every vertex: Float32Array vertices x bones. */
export function gather(src) {
  const own = src.bones.map((s) => BONES.findIndex((b) => b.own.test(s.name)));
  const missing = src.bones.filter((_, i) => own[i] < 0);
  if (missing.length) throw new Error(`nobody wants ${missing.map((b) => b.name)}`);
  const { wOff, wBone, wVal } = src.base;
  const n = BONES.length;
  const W = new Float32Array(src.count * n);
  for (let v = 0; v < src.count; v++) {
    let sum = 0;
    for (let i = wOff[v]; i < wOff[v + 1]; i++) {
      W[v * n + own[wBone[i]]] += wVal[i];
      sum += wVal[i];
    }
    if (sum > 0) for (let b = 0; b < n; b++) W[v * n + b] /= sum;
    else W[v * n] = 1;
  }
  return W;
}

export const listOf = (W) => (v) => {
  const out = [];
  for (let b = 0; b < BONES.length; b++) if (W[v * BONES.length + b] > 0.002) out.push([b, W[v * BONES.length + b]]);
  const sum = out.reduce((s, [, w]) => s + w, 0);
  return out.map(([b, w]) => [b, w / sum]);
};

const num = (v) => String(+v.toFixed(5) || 0);

/** The text of shared/skeleton.js. */
export function skeletonFile(rest) {
  const rows = rest.map((b) => `  bone('${b.name}', ${b.parent ? INDEX.get(b.parent) : -1}, ${INDEX.get(b.segment)}, ${b.part}, [${b.rest.map(num).join(', ')}], [${b.q.map(num).join(', ')}], ${num(b.long)}),`);
  return `// The bones of a person, in the order of the meshes in client/assets/people. Written by tools/people/build.mjs: change it there.
//   parent   index of the bone it hangs on, or -1        segment  index of the bone that carries the R15 segment it belongs to
//   part     which of the eleven physical parts          rest     where it begins in the rest pose, feet on y = 0, facing +z
//   q        its rotation in the rest pose: -y runs along the limb or finger, +z to the front (hands and fingers: to the thumb side)
//   long     length of limb or finger joint, 0 = has none
// A finger closes by turning about its own z: plus on the right hand, minus on the left. The palm of the right hand looks along +x, that of the left along -x.

const bone = (name, parent, segment, part, rest, q, long) => ({ name, parent, segment, part, rest, q, long });

export const SKELETON = [
${rows.join('\n')}
];

export const BONE_COUNT = ${rest.length};
`;
}
