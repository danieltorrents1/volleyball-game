// What is inside a person: every bone, organ, artery, tendon and muscle a blow can reach, where it sits, and what it is
// called. The rules know twelve kinds of injury (see injury.js); this table says which bone it was that broke, so that
// the news, the X-ray, the open wound and the chart after the fight all tell the same story.
//
// Positions are metres in the bind pose of constants.js: y up, facing +z, the right hand at -x. Every entry is a capsule
// from a to b with radius r, which is all the rules need. They are measured on the model that players see, client/assets/anatomy.glb;
// test/anatomy.test.js checks that both still agree.
import { PARTS } from './constants.js';
import { REGION_OF, WOUND } from './injury.js';

const NONE = -1; // reached by no injury of its own, but there to be seen

/** [key, proper name, plain name, kind, part, injury bit (0 = artery), a, b, r] for things there is one of. */
const MIDDLE = [
  ['skull', 'Skull', 'skull', 'bone', 0, NONE, [0, 1.65, 0], [0, 1.65, 0], 0.085],
  ['jaw', 'Mandible', 'jaw', 'bone', 0, NONE, [-0.03, 1.548, 0.068], [0.03, 1.548, 0.068], 0.018],
  ['brain', 'Brain', 'brain', 'organ', 0, NONE, [0, 1.67, -0.035], [0, 1.67, 0.035], 0.054],
  ['windpipe', 'Trachea', 'windpipe', 'organ', 0, WOUND.THROAT, [0, 1.495, 0.026], [0, 1.415, 0.01], 0.012],
  ['neckbone', 'Cervical spine', 'neck bone', 'bone', 0, NONE, [0, 1.572, -0.01], [0, 1.48, -0.013], 0.021],
  ['breastbone', 'Sternum', 'breastbone', 'bone', 1, WOUND.RIBS, [0, 1.425, 0.075], [0, 1.3, 0.138], 0.02],
  ['heart', 'Heart', 'heart', 'organ', 1, NONE, [-0.005, 1.36, 0.035], [0.05, 1.325, 0.06], 0.04],
  ['aorta', 'Aorta', 'main artery', 'vessel', 1, NONE, [0.015, 1.4, 0], [0.007, 1.07, 0.048], 0.011],
  ['spine', 'Thoracic spine', 'spine', 'bone', 1, NONE, [0, 1.465, -0.02], [0, 1.19, -0.022], 0.028],
  ['liver', 'Liver', 'liver', 'organ', 2, WOUND.GUT, [-0.09, 1.2, 0.04], [0.04, 1.25, 0.08], 0.055],
  ['stomach', 'Stomach', 'stomach', 'organ', 2, WOUND.GUT, [0.075, 1.225, 0.07], [0, 1.18, 0.085], 0.038],
  ['spleen', 'Spleen', 'spleen', 'organ', 2, WOUND.GUT, [0.092, 1.205, -0.01], [0.105, 1.195, 0.045], 0.025],
  ['smallGut', 'Small intestine', 'small gut', 'organ', 2, WOUND.GUT, [-0.03, 1.08, 0.07], [0.03, 0.98, 0.07], 0.055],
  ['largeGut', 'Colon', 'large gut', 'organ', 2, WOUND.GUT, [-0.11, 0.97, 0.03], [0.11, 1.06, 0.03], 0.035],
  ['bladder', 'Bladder', 'bladder', 'organ', 2, WOUND.GUT, [0, 0.928, 0.015], [0, 0.928, 0.015], 0.025],
  ['lowerSpine', 'Lumbar spine', 'lower back', 'bone', 2, NONE, [0, 1.18, -0.005], [0, 1.03, -0.01], 0.028],
  ['pelvis', 'Pelvis', 'hip bone', 'bone', 2, NONE, [-0.13, 1, 0], [0.13, 1, 0], 0.05],
];

/** The same for what there is on either side, written down for the right one. `part` is the right-hand part. */
const PAIRS = [
  ['eye', 'Eye', 'eye', 'organ', 0, NONE, [-0.029, 1.619, 0.0725], [-0.029, 1.619, 0.0725], 0.012],
  ['carotid', 'Carotid artery', 'neck artery', 'vessel', 0, WOUND.THROAT, [-0.028, 1.565, 0.01], [-0.02, 1.46, 0.028], 0.006],
  ['jugular', 'Jugular vein', 'neck vein', 'vessel', 0, WOUND.THROAT, [-0.037, 1.565, 0.004], [-0.028, 1.46, 0.029], 0.007],
  ['collarbone', 'Clavicle', 'collarbone', 'bone', 1, WOUND.RIBS, [-0.02, 1.44, 0.063], [-0.195, 1.47, -0.018], 0.012],
  ['shoulderBlade', 'Scapula', 'shoulder blade', 'bone', 1, WOUND.RIBS, [-0.16, 1.44, -0.06], [-0.09, 1.32, -0.08], 0.03],
  ['upperRibs', 'Upper ribs', 'upper ribs', 'bone', 1, WOUND.RIBS, [-0.085, 1.4, 0.06], [-0.135, 1.35, 0], 0.035],
  ['lowerRibs', 'Lower ribs', 'lower ribs', 'bone', 1, WOUND.RIBS, [-0.12, 1.25, 0.075], [-0.14, 1.23, -0.02], 0.04],
  ['lung', 'Lung', 'lung', 'organ', 1, WOUND.LUNG, [-0.06, 1.42, 0.01], [-0.075, 1.23, 0.01], 0.045],
  ['kidney', 'Kidney', 'kidney', 'organ', 2, WOUND.GUT, [-0.055, 1.165, 0.008], [-0.07, 1.11, 0.012], 0.026],
  ['humerus', 'Humerus', 'upper arm bone', 'bone', 3, WOUND.BONE_ARM_R, [-0.237, 1.43, 0.001], [-0.235, 1.15, 0], 0.017],
  ['biceps', 'Biceps', 'biceps', 'muscle', 3, NONE, [-0.222, 1.38, 0.022], [-0.236, 1.19, 0.02], 0.024],
  ['triceps', 'Triceps', 'triceps', 'muscle', 3, NONE, [-0.228, 1.38, -0.022], [-0.235, 1.18, -0.03], 0.024],
  ['bicepsTendon', 'Biceps tendon', 'elbow tendon', 'tendon', 3, WOUND.TENDON_ARM_R, [-0.232, 1.19, 0.03], [-0.242, 1.105, 0.011], 0.006],
  ['tricepsTendon', 'Triceps tendon', 'back of the elbow', 'tendon', 3, WOUND.TENDON_ARM_R, [-0.235, 1.255, -0.035], [-0.225, 1.135, -0.028], 0.008],
  ['brachial', 'Brachial artery', 'arm artery', 'vessel', 3, 0, [-0.212, 1.39, 0.004], [-0.23, 1.145, 0.018], 0.007],
  ['radius', 'Radius', 'forearm bone', 'bone', 4, WOUND.BONE_ARM_R, [-0.253, 1.12, 0.002], [-0.237, 0.9, 0.009], 0.012],
  ['ulna', 'Ulna', 'elbow bone', 'bone', 4, WOUND.BONE_ARM_R, [-0.23, 1.14, -0.008], [-0.236, 0.905, -0.021], 0.01],
  ['fingerFlexors', 'Flexor tendons', 'finger tendons', 'tendon', 4, WOUND.TENDON_ARM_R, [-0.217, 1.01, 0.014], [-0.218, 0.875, 0.001], 0.011],
  ['fingerExtensors', 'Extensor tendons', 'back of the hand', 'tendon', 4, WOUND.TENDON_ARM_R, [-0.253, 1.01, -0.013], [-0.251, 0.875, 0.001], 0.01],
  ['radial', 'Radial artery', 'wrist artery', 'vessel', 4, 0, [-0.235, 1.12, 0.015], [-0.224, 0.9, 0.018], 0.005],
  ['femur', 'Femur', 'thigh bone', 'bone', 7, WOUND.BONE_LEG_R, [-0.12, 0.92, -0.004], [-0.1, 0.53, -0.004], 0.022],
  ['quads', 'Quadriceps', 'thigh muscle', 'muscle', 7, NONE, [-0.12, 0.88, 0.04], [-0.1, 0.57, 0.035], 0.04],
  ['hamstring', 'Hamstring', 'hamstring', 'tendon', 7, WOUND.TENDON_LEG_R, [-0.08, 0.84, -0.035], [-0.1, 0.5, -0.035], 0.03],
  ['femoral', 'Femoral artery', 'thigh artery', 'vessel', 7, 0, [-0.066, 0.92, 0.055], [-0.085, 0.6, 0.015], 0.009],
  ['kneecap', 'Patella', 'kneecap', 'bone', 8, WOUND.BONE_LEG_R, [-0.11, 0.513, 0.036], [-0.11, 0.513, 0.036], 0.02],
  ['tibia', 'Tibia', 'shin bone', 'bone', 8, WOUND.BONE_LEG_R, [-0.1, 0.475, 0], [-0.093, 0.085, 0.003], 0.02],
  ['fibula', 'Fibula', 'calf bone', 'bone', 8, WOUND.BONE_LEG_R, [-0.138, 0.465, -0.018], [-0.123, 0.08, -0.014], 0.009],
  ['calf', 'Calf muscle', 'calf', 'muscle', 8, NONE, [-0.1, 0.46, -0.04], [-0.095, 0.25, -0.04], 0.033],
  ['kneeTendon', 'Patellar tendon', 'knee tendon', 'tendon', 8, WOUND.TENDON_LEG_R, [-0.109, 0.495, 0.036], [-0.102, 0.445, 0.035], 0.009],
  ['achilles', 'Achilles tendon', 'heel tendon', 'tendon', 8, WOUND.TENDON_LEG_R, [-0.092, 0.24, -0.043], [-0.09, 0.05, -0.05], 0.01],
  ['tibial', 'Tibial artery', 'shin artery', 'vessel', 8, 0, [-0.1, 0.46, -0.02], [-0.082, 0.09, -0.022], 0.006],
];

const entry = ([key, name, plain, what, part, wound, a, b, r], side) => ({ key, name, plain, what, part, wound, a, b, r, side, region: REGION_OF[part] });
const mirror = ([x, y, z]) => [-x, y, z];

/**
 * Everything, in an order that never changes: an index into this list travels over the wire in one byte.
 * side: 0 = there is only one, 1 = the right one, -1 = the left one.
 */
export const INSIDES = [];
for (const o of MIDDLE) INSIDES.push(entry(o, 0));
for (const o of PAIRS) {
  const right = entry(o, 1);
  const left = entry(o, -1);
  if (right.part >= 3) {
    // The limbs: the left one hangs on the next part but one, and its injuries are the next bit up.
    left.part = right.part + 2;
    left.region = REGION_OF[left.part];
    if (right.wound > 0) left.wound = right.wound * 2;
  }
  left.a = mirror(right.a);
  left.b = mirror(right.b);
  INSIDES.push(right);
  INSIDES.push(left);
}
INSIDES.forEach((o, i) => {
  o.id = i;
});

/** Index of a thing by its key; side as above. -1 if there is none. */
export function insideId(key, side = 0) {
  for (const o of INSIDES) if (o.key === key && o.side === side) return o.id;
  return -1;
}

/** 'Right tibia', 'Heart'. plain: in everyday words, 'Right shin bone'. */
export function insideName(id, plain = false) {
  const o = INSIDES[id];
  if (!o) return '';
  const name = plain ? o.plain : o.key === 'achilles' ? o.name : o.name.toLowerCase(); // he was somebody
  if (o.side === 0) return name.charAt(0).toUpperCase() + name.slice(1);
  return (o.side > 0 ? 'Right ' : 'Left ') + name;
}

/** Distance from point (x, y, z), in the bind pose, to the surface of a thing. Negative inside it. */
export function insideDistance(o, x, y, z) {
  const ux = o.b[0] - o.a[0];
  const uy = o.b[1] - o.a[1];
  const uz = o.b[2] - o.a[2];
  const vx = x - o.a[0];
  const vy = y - o.a[1];
  const vz = z - o.a[2];
  const n = ux * ux + uy * uy + uz * uz;
  let t = n > 0 ? (vx * ux + vy * uy + vz * uz) / n : 0;
  t = Math.min(1, Math.max(0, t));
  const dx = vx - ux * t;
  const dy = vy - uy * t;
  const dz = vz - uz * t;
  return Math.sqrt(dx * dx + dy * dy + dz * dz) - o.r;
}

/**
 * What exactly an injury has ruined: of everything in that region this injury can mean, whatever lies nearest to the
 * point of the blow. wound: the bit of the injury, 0 for an artery. part: the body part that was struck, and (x, y, z)
 * the point in its own axes, measured from its centre. The same blow always finds the same thing. -1 = nothing fits.
 */
export function insideAt(wound, region, part, x, y, z) {
  const at = PARTS[part].pos;
  let best = -1;
  let least = 0;
  for (const o of INSIDES) {
    if (o.wound !== wound || o.region !== region) continue;
    // What sits in the part that was struck comes before its neighbours.
    const d = insideDistance(o, at[0] + x, at[1] + y, at[2] + z) + (o.part === part ? 0 : 0.2);
    if (best < 0 || d < least) {
      best = o.id;
      least = d;
    }
  }
  return best;
}
