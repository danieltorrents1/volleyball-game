// Which structure of the source becomes what in the game: its key (as in shared/anatomy.js where the rules know it),
// how it is fitted, where it is cut, and how many triangles it may keep.
import { AT, twist } from './fit.mjs';
import { cord, tube } from './shape.mjs';

const ARM = [['UpperArm', AT.elbow], ['LowerArm', AT.wrist], ['Hand', -1]];
const LEG = [['LowerTorso', AT.hip], ['UpperLeg', AT.knee], ['LowerLeg', AT.ankle], ['Foot', -1]];
const TRUNK = [['Head', AT.neck], ['UpperTorso', AT.waist], ['LowerTorso', -1]];
const only = (segment) => [[segment, -9]];
const back = (c) => c.hi[2] < -0.028;
const big = (size) => (c) => c.size > size;

/**
 * from: names in the source; key, name: ours; kind: bone, muscle, vessel, organ, tendon or skin; tile: its picture in paint.mjs;
 * fit: how it follows the body (fit.mjs); cuts: [segment, down to which height] from the top; tris: how many it may keep;
 * pick: which of its loose pieces; pair: there is one on either side (the source's right one is used for both).
 */
export const LIST = [
  // Bones
  { from: ['skull'], key: 'skull', kind: 'bone', tile: 'bone', cuts: only('Head'), tris: 3400, pick: big(0.045) },
  { from: ['mandible'], key: 'jaw', kind: 'bone', tile: 'bone', cuts: only('Head'), tris: 800 },
  { from: ['teeth'], key: 'teeth', name: 'Teeth', kind: 'bone', tile: 'tooth', cuts: only('Head'), tris: 1100 },
  { from: ['spine_cervical'], key: 'neckbone', kind: 'bone', tile: 'bone', cuts: only('Head'), tris: 1100 },
  { from: ['spine_thoracic'], key: 'spine', kind: 'bone', tile: 'bone', cuts: only('UpperTorso'), tris: 2100 },
  { from: ['spine_lumbar'], key: 'lowerSpine', kind: 'bone', tile: 'bone', cuts: only('LowerTorso'), tris: 1200 },
  { from: ['sternum'], key: 'breastbone', kind: 'bone', tile: 'bone', cuts: only('UpperTorso'), tris: 420 },
  { from: ['pelvis'], key: 'pelvis', kind: 'bone', tile: 'bone', cuts: only('LowerTorso'), tris: 1700 },
  { from: ['ribs_r'], key: 'upperRibs', kind: 'bone', tile: 'bone', cuts: only('UpperTorso'), tris: 1050, pair: true, pick: (c) => c.hi[1] > 1.33 },
  { from: ['ribs_r'], key: 'lowerRibs', kind: 'bone', tile: 'bone', cuts: only('UpperTorso'), tris: 1150, pair: true, pick: (c) => c.hi[1] <= 1.33 },
  { from: ['ribs_r'], key: 'ribGristle', name: 'Rib cartilage', kind: 'bone', tile: 'gristle', cuts: only('UpperTorso'), tris: 900, pair: true, gristle: true },
  { from: ['clavicle_r'], key: 'collarbone', kind: 'bone', tile: 'bone', cuts: only('UpperTorso'), tris: 200, pair: true },
  { from: ['scapula_r'], key: 'shoulderBlade', kind: 'bone', tile: 'bone', cuts: only('UpperTorso'), tris: 520, pair: true },
  { from: ['humerus_r'], key: 'humerus', kind: 'bone', tile: 'bone', fit: 'upperArm', cuts: only('UpperArm'), tris: 640, pair: true },
  { from: ['forearm_r'], key: 'ulna', kind: 'bone', tile: 'bone', fit: 'foreArm', cuts: only('LowerArm'), tris: 220, pair: true, pick: (c) => c.hi[1] > 1.12 },
  { from: ['forearm_r'], key: 'radius', kind: 'bone', tile: 'bone', fit: 'foreArm', cuts: only('LowerArm'), tris: 220, pair: true, pick: (c) => c.hi[1] <= 1.12 },
  { from: ['hand_r'], key: 'handBones', name: 'Bones of the hand', kind: 'bone', tile: 'bone', fit: 'hand', fist: true, cuts: only('Hand'), tris: 1500, pair: true },
  { from: ['femur_r'], key: 'femur', kind: 'bone', tile: 'bone', fit: 'thigh', cuts: only('UpperLeg'), tris: 900, pair: true, pick: big(0.1) },
  { from: ['patella_r'], key: 'kneecap', kind: 'bone', tile: 'bone', fit: 'shin', cuts: only('LowerLeg'), tris: 130, pair: true },
  { from: ['lower_leg_r'], key: 'tibia', kind: 'bone', tile: 'bone', fit: 'shin', cuts: only('LowerLeg'), tris: 420, pair: true, pick: (c) => c.hi[1] > 0.445 },
  { from: ['lower_leg_r'], key: 'fibula', kind: 'bone', tile: 'bone', fit: 'shin', cuts: only('LowerLeg'), tris: 196, pair: true, pick: (c) => c.hi[1] <= 0.445 },
  { from: ['foot_r'], key: 'footBones', name: 'Bones of the foot', kind: 'bone', tile: 'bone', fit: 'foot', cuts: only('Foot'), tris: 1250, pair: true },
  // Organs
  { from: ['brain'], key: 'brain', kind: 'organ', tile: 'brain', cuts: only('Head'), tris: 1500 },
  { from: ['cerebellum', 'brainstem'], key: 'hindbrain', name: 'Cerebellum', kind: 'organ', tile: 'brain', cuts: only('Head'), tris: 420 },
  { from: ['tongue'], key: 'tongue', name: 'Tongue', kind: 'organ', tile: 'heart', cuts: only('Head'), tris: 180 },
  { from: ['larynx'], key: 'larynx', name: 'Larynx', kind: 'organ', tile: 'gristle', cuts: only('Head'), tris: 380, pick: (c) => c.lo[1] > 1.4 && c.size > 0.02 },
  { from: ['trachea'], key: 'windpipe', kind: 'organ', tile: 'gristle', cuts: only('Head'), tris: 300 },
  { from: ['bronchi'], key: 'bronchi', name: 'Bronchi', kind: 'organ', tile: 'gristle', cuts: only('UpperTorso'), tris: 360 },
  { from: ['esophagus'], key: 'gullet', name: 'Oesophagus', kind: 'organ', tile: 'gut', cuts: only('UpperTorso'), tris: 160 },
  { from: ['heart'], key: 'heart', kind: 'organ', tile: 'heart', cuts: only('UpperTorso'), tris: 1200, pick: big(0.03) },
  { from: ['lung_r'], key: 'lung', kind: 'organ', tile: 'lung', cuts: only('UpperTorso'), tris: 1000, pair: true, wrap: true },
  { from: ['diaphragm'], key: 'diaphragm', name: 'Diaphragm', kind: 'muscle', tile: 'muscle', cuts: only('UpperTorso'), tris: 600 },
  { from: ['liver'], key: 'liver', kind: 'organ', tile: 'liver', cuts: only('UpperTorso'), tris: 900, pick: big(0.03) },
  { from: ['gallbladder'], key: 'gall', name: 'Gall bladder', kind: 'organ', tile: 'gall', cuts: only('UpperTorso'), tris: 120 },
  { from: ['stomach'], key: 'stomach', kind: 'organ', tile: 'gut', cuts: only('UpperTorso'), tris: 400 },
  { from: ['spleen'], key: 'spleen', kind: 'organ', tile: 'spleen', cuts: only('UpperTorso'), tris: 260 },
  { from: ['pancreas'], key: 'pancreas', name: 'Pancreas', kind: 'organ', tile: 'pancreas', cuts: only('UpperTorso'), tris: 260 },
  { from: ['small_intestine'], key: 'smallGut', kind: 'organ', tile: 'gut', cuts: only('LowerTorso'), tris: 1900 },
  { from: ['colon', 'appendix'], key: 'largeGut', kind: 'organ', tile: 'colon', cuts: only('LowerTorso'), tris: 1500 },
  { from: ['kidney_r'], key: 'kidney', kind: 'organ', tile: 'spleen', cuts: only('LowerTorso'), tris: 260, pair: true },
  { from: ['bladder'], key: 'bladder', kind: 'organ', tile: 'gall', cuts: [['LowerTorso', 0.905]], tris: 260 },
  // Vessels
  { from: ['aorta'], key: 'aorta', kind: 'vessel', tile: 'artery', cuts: only('UpperTorso'), tris: 460 },
  { from: ['vena_cava_inferior', 'vena_cava_superior'], key: 'cava', name: 'Vena cava', kind: 'vessel', tile: 'vein', cuts: only('UpperTorso'), tris: 260 },
  { from: ['arteries_leg_r'], key: 'femoral', kind: 'vessel', tile: 'artery', fit: 'leg', cuts: LEG.slice(1), tris: 520, pair: true, pick: (c) => c.size > 0.13 && c.lo[1] > 0.34 && c.lo[0] > -0.106 && c.hi[2] < 0.06, split: { LowerLeg: 'tibial', Foot: 'tibial' } },
  { from: ['arteries_leg_r'], key: 'tibial', kind: 'vessel', tile: 'artery', fit: 'leg', cuts: LEG.slice(2), tris: 460, pair: true, pick: (c) => c.size > 0.12 && c.hi[1] < 0.45 },
  { from: ['veins_leg_r'], key: 'legVeins', name: 'Leg vein', kind: 'vessel', tile: 'vein', fit: 'leg', cuts: LEG.slice(1), tris: 520, pair: true, pick: (c) => c.size > 0.29 },
  { from: ['arteries_arm_r'], key: 'brachial', kind: 'vessel', tile: 'artery', fit: 'arm', cuts: ARM.slice(0, 2), tris: 520, pair: true, pick: (c) => c.size > 0.06 && c.hi[1] > 1.05 && c.hi[1] < 1.4 && c.lo[0] > -0.29, split: { LowerArm: 'radial' } },
  { from: ['veins_arm_r'], key: 'armVeins', name: 'Arm vein', kind: 'vessel', tile: 'vein', fit: 'arm', cuts: ARM.slice(0, 2), tris: 460, pair: true, pick: (c) => c.size > 0.2 },
  // Muscles
  { from: ['neck_muscles_r'], key: 'neckMuscles', name: 'Neck muscles', kind: 'muscle', tile: 'muscle', cuts: TRUNK.slice(0, 2), tris: 420, pair: true, pick: big(0.1) },
  { from: ['chest_muscles_r'], key: 'chestMuscle', name: 'Chest muscle', kind: 'muscle', tile: 'muscle', cuts: only('UpperTorso'), tris: 480, pair: true, pick: big(0.05) },
  { from: ['trapezius_r'], key: 'trapezius', name: 'Trapezius', kind: 'muscle', tile: 'muscle', cuts: TRUNK.slice(0, 2), tris: 420, pair: true },
  { from: ['shoulder_muscles_r'], key: 'broadBack', name: 'Muscles of the shoulder blade', kind: 'muscle', tile: 'muscle', cuts: TRUNK, tris: 480, pair: true, pick: big(0.09) },
  { from: ['back_muscles_r'], key: 'backMuscles', name: 'Back muscles', kind: 'muscle', tile: 'muscle', cuts: TRUNK, tris: 560, pair: true, pick: big(0.27) },
  { from: ['abdominal_muscles'], key: 'bellyMuscles', name: 'Belly muscles', kind: 'muscle', tile: 'muscle', cuts: TRUNK.slice(1), tris: 1300, pick: big(0.2) },
  { from: ['deltoid_r'], key: 'deltoid', name: 'Deltoid', kind: 'muscle', tile: 'muscle', fit: 'arm', cuts: only('UpperArm'), tris: 340, pair: true },
  { from: ['upper_arm_muscles_r'], key: 'biceps', kind: 'muscle', tile: 'muscle', fit: 'arm', cuts: only('UpperArm'), tris: 480, pair: true, pick: (c) => c.size > 0.1 && !back(c) },
  { from: ['upper_arm_muscles_r'], key: 'triceps', kind: 'muscle', tile: 'muscle', fit: 'arm', cuts: only('UpperArm'), tris: 360, pair: true, pick: (c) => c.size > 0.1 && back(c) },
  { from: ['forearm_muscles_r'], key: 'forearmMuscles', name: 'Forearm muscles', kind: 'muscle', tile: 'muscle', fit: 'arm', cuts: ARM.slice(0, 2), tris: 900, pair: true, pick: big(0.12) },
  { from: ['gluteal_r'], key: 'gluteal', name: 'Seat muscles', kind: 'muscle', tile: 'muscle', fit: 'leg', cuts: LEG.slice(0, 2), tris: 520, pair: true, pick: big(0.12) },
  { from: ['iliopsoas_r'], key: 'psoas', name: 'Hip flexor', kind: 'muscle', tile: 'muscle', fit: 'leg', cuts: LEG.slice(0, 2), tris: 220, pair: true },
  { from: ['quadriceps_r'], key: 'quads', kind: 'muscle', tile: 'muscle', fit: 'leg', cuts: LEG.slice(0, 2), tris: 680, pair: true, pick: big(0.2) },
  { from: ['adductors_r'], key: 'adductors', name: 'Inner thigh muscles', kind: 'muscle', tile: 'muscle', fit: 'leg', cuts: LEG.slice(0, 2), tris: 340, pair: true, pick: big(0.05) },
  { from: ['hamstrings_r'], key: 'hamstring', kind: 'tendon', tile: 'sinewy', fit: 'leg', cuts: LEG.slice(0, 3), tris: 520, pair: true },
  { from: ['calf_r'], key: 'calf', kind: 'muscle', tile: 'sinewy', fit: 'leg', cuts: LEG.slice(1, 3), tris: 420, pair: true, pick: (c) => c.size > 0.1 && c.hi[1] > 0.43 },
  { from: ['calf_r'], key: 'achilles', kind: 'tendon', tile: 'tendon', fit: 'leg', cuts: only('LowerLeg'), tris: 260, pair: true, pick: (c) => c.hi[2] < -0.044 && c.hi[1] < 0.25 },
  { from: ['shin_muscles_r'], key: 'shinMuscles', name: 'Shin muscles', kind: 'muscle', tile: 'sinewy', fit: 'leg', cuts: [['LowerLeg', AT.ankle]], tris: 420, pair: true, pick: big(0.12) },
  // Skin, for the chart only
  { from: ['skin'], key: 'skin', name: 'Skin', kind: 'skin', tile: 'skin', cuts: null, tris: 5000 },
];

/**
 * The gristle between ribs and breastbone, which the source leaves out. ribs: the fitted ribs, pieces(). The upper seven go to the breastbone,
 * the next three to the gristle above them.
 */
export function ribGristle(ribs) {
  // The front end of every rib is its lowest place.
  const front = [...ribs].sort((a, b) => b.hi[1] - a.hi[1]).slice(0, 10).map((r) => {
    const sum = [0, 0, 0];
    let n = 0;
    for (let i = 0; i < r.positions.length; i += 3) {
      if (r.positions[i + 1] > r.lo[1] + 0.011) continue;
      for (let k = 0; k < 3; k++) sum[k] += r.positions[i + k];
      n++;
    }
    return sum.map((v) => v / n);
  });
  const ends = [];
  return front.map(([x, y, z], i) => {
    const to = i < 7 ? [-0.017 + i * 0.0008, 1.415 - i * 0.0235, 0.092 + i * 0.0068] : ends[i - 1];
    const mid = [x + (to[0] - x) * 0.5, Math.min(y, to[1]) + Math.abs(to[1] - y) * (i > 3 ? 0.22 : 0.45), Math.max(z, to[2]) - 0.002];
    ends.push(mid);
    const bend = (a, b, t) => a.map((v, k) => v + (b[k] - v) * t);
    const from = [x, y, z];
    const line = [from, bend(bend(from, mid, 0.5), bend(mid, to, 0.5), 0.25), bend(bend(from, mid, 0.75), bend(mid, to, 0.25), 0.5), bend(bend(from, mid, 0.5), bend(mid, to, 0.5), 0.75), to];
    return cord(line, 0.0062, 0.0042);
  });
}

/** What the source does not have, or only as a part of something else: drawn here, in our own measurements, for the right side. */
const strands = (z, list, w) => list.map(([x, top, bend]) => tube([
  [x * 0.7 - 0.235, top, z * 1.35, w * 0.8, w * 0.8], [x * 0.8 - 0.235, (top + 0.9) / 2, z * 1.1, w, w * 0.7],
  [x - 0.235, 0.915, z, w, w * 0.65], [x * 1.25 - 0.235, 0.875, z + bend, w, w * 0.6],
], 5));
const turned = (m) => {
  const positions = [];
  for (let i = 0; i < m.positions.length; i += 3) positions.push(...twist(m.positions.slice(i, i + 3)));
  return { positions, index: m.index };
};
const ROW = [[-0.016, 1.0, 0], [-0.006, 1.02, 0], [0.005, 1.02, 0], [0.015, 1.0, 0]];
const NECK_X = 0.029;

const EYE = [-0.0294, 1.619, 0.069];
/** A ball, or only as much of its front as `share` says. */
const ball = ([x, y, z], r, share = 1, rows = 7, cols = 10) => {
  const points = Array.from({ length: rows }, (_, i) => {
    const a = (0.02 + (i / (rows - 1)) * (share * 0.96)) * Math.PI;
    return [x, z + Math.cos(a) * r, y, Math.sin(a) * r, Math.sin(a) * r];
  });
  // Built standing up, then laid on its back so that it looks to the front.
  const m = tube(points, cols);
  const positions = [];
  for (let i = 0; i < m.positions.length; i += 3) positions.push(m.positions[i], m.positions[i + 2], m.positions[i + 1]);
  const index = [];
  for (let i = 0; i < m.index.length; i += 3) index.push(m.index[i], m.index[i + 2], m.index[i + 1]);
  return { positions, index };
};

export const DRAWN = [
  { key: 'eye', kind: 'organ', tile: 'eye', cuts: only('Head'), meshes: () => [ball(EYE, 0.012)] },
  { key: 'iris', name: 'Iris', kind: 'organ', tile: 'liver', cuts: only('Head'), meshes: () => [ball(EYE, 0.0123, 0.14, 3)] },
  { key: 'subclavian', name: 'Shoulder artery', kind: 'vessel', tile: 'artery', cuts: only('UpperTorso'), meshes: () => [cord([[-0.012, 1.425, 0.03], [-0.05, 1.462, 0.02], [-0.12, 1.45, 0.02], [-0.18, 1.42, 0.012], [-0.212, 1.375, 0.004]], 0.0048, 0.0048)] },
  { key: 'iliac', name: 'Pelvic artery', kind: 'vessel', tile: 'artery', cuts: only('LowerTorso'), meshes: () => [cord([[0.004, 1.075, 0.048], [-0.018, 1.04, 0.036], [-0.045, 0.995, 0.026], [-0.062, 0.948, 0.042]], 0.0052, 0.0052)] },
  { key: 'iliacVein', name: 'Pelvic vein', kind: 'vessel', tile: 'vein', cuts: only('LowerTorso'), meshes: () => [cord([[-0.01, 1.078, 0.04], [-0.022, 1.035, 0.028], [-0.042, 0.99, 0.018], [-0.051, 0.938, 0.05]], 0.0058, 0.0058)] },
  { key: 'carotid', kind: 'vessel', tile: 'artery', cuts: only('Head'), meshes: () => [tube([[-0.014, 1.445, 0.03, 0.0042, 0.0042], [-NECK_X + 0.002, 1.483, 0.026, 0.0042, 0.0042], [-NECK_X, 1.52, 0.02, 0.0048, 0.0048], [-NECK_X, 1.56, 0.01, 0.0034, 0.0034], [-0.025, 1.588, 0.004, 0.003, 0.003]])] },
  { key: 'jugular', kind: 'vessel', tile: 'vein', cuts: only('Head'), meshes: () => [tube([[-0.022, 1.445, 0.03, 0.006, 0.006], [-0.035, 1.483, 0.028, 0.006, 0.0055], [-0.039, 1.52, 0.018, 0.0062, 0.0055], [-0.038, 1.56, 0.004, 0.005, 0.0045], [-0.032, 1.588, -0.003, 0.004, 0.004]])] },
  { key: 'bicepsTendon', kind: 'tendon', tile: 'tendon', cuts: only('UpperArm'), meshes: () => [tube([[-0.232, 1.19, 0.03, 0.009, 0.006], [-0.234, 1.165, 0.027, 0.006, 0.004], [-0.238, 1.135, 0.021, 0.0045, 0.0035], [-0.242, 1.105, 0.011, 0.004, 0.003]])] },
  { key: 'tricepsTendon', kind: 'tendon', tile: 'tendon', cuts: only('UpperArm'), meshes: () => [tube([[-0.235, 1.255, -0.035, 0.013, 0.004], [-0.232, 1.2, -0.033, 0.012, 0.004], [-0.226, 1.15, -0.03, 0.009, 0.004], [-0.224, 1.13, -0.026, 0.008, 0.003]])] },
  { key: 'fingerFlexors', kind: 'tendon', tile: 'tendon', cuts: only('LowerArm'), meshes: () => strands(0.017, ROW, 0.0026).map(turned) },
  { key: 'fingerExtensors', kind: 'tendon', tile: 'tendon', cuts: only('LowerArm'), meshes: () => strands(-0.0165, ROW, 0.0024).map(turned) },
  { key: 'kneeTendon', kind: 'tendon', tile: 'tendon', cuts: only('LowerLeg'), meshes: () => [tube([[-0.109, 0.5, 0.036, 0.012, 0.003], [-0.106, 0.475, 0.037, 0.011, 0.0028], [-0.102, 0.445, 0.035, 0.009, 0.003]])] },
];
