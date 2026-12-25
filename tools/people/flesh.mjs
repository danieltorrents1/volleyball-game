// The inside of a limb, seen on a clean cut: skin edge, fat, muscles in their sheaths, bone with marrow, open
// arteries, flat veins, nerves and tendons. Drawn from anatomical tables, pixel by pixel and without a canvas, so that
// the same pictures come out in Node (baked into the people's atlas) and in a browser (test bench).
//
// The picture shows a circle of radius 1 = the outline of the limb. The FRONT of the body is at the bottom, the OUTER
// side of the limb is on the right: mirror the UVs of a cap for the other half of the body.
//
//   cutTexture(kind, px)  RGBA pixels of the colour
//   cutMaps(kind, px)     { color, normal, rough } RGBA each; rough: r = roughness, g = metal (none)
//   KINDS                 neck, shoulder, elbow, wrist, hip, knee, ankle, waist
//   PLAIN                 one colour for a cut that shows no flesh (blood level `mild`)

export const PLAIN = '#5c201a';

/** Which cut shows when segment `name` (Roblox R15 names) comes off at its upper joint. */
export const CUT_OF = {
  Head: 'neck', LowerTorso: 'waist',
  LeftUpperArm: 'shoulder', RightUpperArm: 'shoulder', LeftLowerArm: 'elbow', RightLowerArm: 'elbow', LeftHand: 'wrist', RightHand: 'wrist',
  LeftUpperLeg: 'hip', RightUpperLeg: 'hip', LeftLowerLeg: 'knee', RightLowerLeg: 'knee', LeftFoot: 'ankle', RightFoot: 'ankle',
};

/**
 * What lies where. Everything as [x, y, radius x, radius y (same if left out), turn in radians]; x to the outer side, y to the front.
 *   fat      thickness of the fat under the skin: at the front, the back, how lumpy
 *   muscles  [x, y, weight]: each one takes the room that is nearest to it, heavier ones take more
 *   bones    shell = thickness of the hard ring, sponge = how much of the inside is honeycomb instead of marrow
 */
const CUTS = {
  shoulder: {
    fat: [0.09, 0.13],
    muscles: [[0.72, -0.05, 0.34], [0.52, 0.6, 0.24], [0.5, -0.62, 0.22], [-0.12, 0.68, 0.24], [-0.42, 0.42, 0.13], [-0.1, -0.66, 0.3], [-0.62, -0.42, 0.24], [-0.12, -0.35, 0.12]],
    bones: [{ at: [0.13, 0.02, 0.27], shell: 0.26, sponge: 0.5 }],
    arteries: [[-0.6, 0.06, 0.085]],
    veins: [[-0.72, 0.2, 0.1, 0.045, 0.7], [-0.45, -0.08, 0.06, 0.025, 0.2], [0.33, 0.85, 0.05, 0.022, 0.4]],
    nerves: [[-0.5, 0.22, 0.05], [-0.78, 0.02, 0.045], [-0.56, -0.16, 0.055]],
    tendons: [[0.02, 0.4, 0.075, 0.04, 0.2]],
  },
  elbow: {
    fat: [0.08, 0.07],
    muscles: [[0.72, 0.36, 0.28], [0.4, 0.68, 0.2], [0.74, -0.2, 0.22], [0.45, -0.66, 0.22], [-0.62, 0.42, 0.26], [-0.28, 0.72, 0.2], [-0.72, -0.1, 0.24], [-0.5, -0.62, 0.2], [0.04, 0.4, 0.15]],
    bones: [{ at: [0.34, 0.02, 0.21, 0.2], shell: 0.32, sponge: 0.35 }, { at: [-0.22, -0.28, 0.27, 0.23, 0.5], shell: 0.3, sponge: 0.55 }],
    arteries: [[-0.02, 0.6, 0.062], [-0.3, 0.2, 0.05]],
    veins: [[0.12, 0.88, 0.075, 0.03, 0.1], [-0.55, 0.78, 0.07, 0.028, -0.6], [-0.42, 0.18, 0.05, 0.022, 0.5]],
    nerves: [[-0.16, 0.56, 0.055], [0.52, 0.32, 0.045], [-0.62, -0.38, 0.045]],
    tendons: [[0.14, 0.24, 0.1, 0.05, -0.4], [-0.1, -0.66, 0.16, 0.045, 0]],
  },
  wrist: {
    fat: [0.07, 0.06],
    muscles: [[0, 0.32, 0.2], [0.02, -0.5, 0.1], [0.55, 0.45, 0.1], [-0.6, 0.34, 0.1]],
    bones: [{ at: [0.36, -0.08, 0.36, 0.27, 0.15], shell: 0.2, sponge: 0.9 }, { at: [-0.48, -0.14, 0.2], shell: 0.26, sponge: 0.8 }],
    arteries: [[0.7, 0.44, 0.06], [-0.68, 0.42, 0.055]],
    veins: [[0.35, -0.86, 0.07, 0.028, 0.3], [-0.3, -0.87, 0.07, 0.028, -0.3], [0.8, 0.3, 0.035, 0.016, 1]],
    nerves: [[0.06, 0.68, 0.075, 0.05], [-0.56, 0.5, 0.05]],
    tendons: [[0.32, 0.62, 0.075, 0.055], [-0.18, 0.52, 0.07], [0.02, 0.48, 0.07], [0.2, 0.45, 0.07], [-0.32, 0.42, 0.07], [-0.14, 0.34, 0.07], [0.08, 0.3, 0.07], [0.26, 0.26, 0.07], [-0.02, 0.84, 0.09, 0.035],
      [0.62, -0.42, 0.075, 0.04, 0.8], [0.4, -0.52, 0.08, 0.04, 0.3], [0.18, -0.6, 0.08, 0.05], [0, -0.55, 0.06, 0.04], [-0.24, -0.58, 0.055, 0.04], [-0.68, -0.3, 0.06, 0.035, 1.2], [0.82, -0.02, 0.05, 0.08]],
  },
  hip: {
    fat: [0.13, 0.17],
    muscles: [[0.05, 0.62, 0.26], [0.55, 0.45, 0.3], [0.3, 0.3, 0.16], [0.75, 0.02, 0.2], [-0.3, 0.42, 0.14], [-0.62, 0.18, 0.24], [-0.4, -0.1, 0.2], [-0.62, -0.28, 0.18], [-0.12, -0.42, 0.18], [-0.32, -0.66, 0.2], [0.18, -0.68, 0.22], [0.58, -0.46, 0.32], [-0.3, 0.72, 0.09]],
    bones: [{ at: [0.24, 0.0, 0.2, 0.19], shell: 0.42, sponge: 0.1 }],
    arteries: [[-0.24, 0.5, 0.07], [-0.12, 0.22, 0.045]],
    veins: [[-0.37, 0.46, 0.085, 0.045, 0.4], [-0.6, 0.62, 0.055, 0.024, -0.7], [-0.2, 0.14, 0.05, 0.022, 0.2]],
    nerves: [[0.04, -0.34, 0.09, 0.055, 0.2], [-0.13, 0.55, 0.035]],
    tendons: [[-0.02, -0.52, 0.07, 0.04, 0.3], [0.66, 0.24, 0.025, 0.12, 0.3]],
  },
  knee: {
    fat: [0.08, 0.1],
    muscles: [[-0.45, -0.66, 0.26], [0.42, -0.66, 0.26], [-0.8, -0.3, 0.14], [0.78, -0.34, 0.14], [-0.74, 0.4, 0.12], [0.02, -0.5, 0.08]],
    bones: [{ at: [0, 0.06, 0.64, 0.38], shell: 0.09, sponge: 1, notch: 0.24 }, { at: [0, 0.68, 0.3, 0.15], shell: 0.16, sponge: 1 }],
    arteries: [[0.03, -0.42, 0.07]],
    veins: [[0.13, -0.53, 0.085, 0.04, 0.4], [-0.72, -0.62, 0.05, 0.022, 0.7]],
    nerves: [[0.0, -0.68, 0.07, 0.05], [0.56, -0.46, 0.05]],
    tendons: [[-0.62, -0.4, 0.05], [-0.7, -0.28, 0.06, 0.04], [0.66, -0.3, 0.07, 0.05], [0, 0.86, 0.26, 0.035], [0.76, 0.12, 0.03, 0.13]],
  },
  ankle: {
    fat: [0.07, 0.09],
    muscles: [[0.18, -0.38, 0.2], [0.5, -0.42, 0.14], [0.3, 0.62, 0.12], [-0.42, -0.36, 0.1]],
    bones: [{ at: [-0.14, 0.18, 0.44, 0.38, 0.3], shell: 0.16, sponge: 0.95 }, { at: [0.6, -0.08, 0.16, 0.19], shell: 0.34, sponge: 0.5 }],
    arteries: [[0.12, 0.7, 0.05], [-0.52, -0.42, 0.06]],
    veins: [[-0.62, 0.62, 0.065, 0.03, -0.7], [-0.62, -0.32, 0.055, 0.025, 0.5], [0.52, -0.72, 0.05, 0.022, 0.6]],
    nerves: [[-0.4, -0.54, 0.06], [0.22, 0.74, 0.035]],
    tendons: [[0, -0.8, 0.2, 0.085], [-0.28, 0.72, 0.1, 0.055, 0.2], [0.02, 0.78, 0.06, 0.04], [0.36, 0.7, 0.09, 0.045, -0.4], [-0.62, -0.12, 0.055], [-0.6, -0.24, 0.045], [0.66, -0.4, 0.06], [0.56, -0.5, 0.05]],
  },
  neck: {
    fat: [0.06, 0.09],
    muscles: [[0.7, 0.36, 0.22], [-0.7, 0.36, 0.22], [0.66, -0.12, 0.16], [-0.66, -0.12, 0.16], [0.3, -0.66, 0.2], [-0.3, -0.66, 0.2], [0.62, -0.56, 0.24], [-0.62, -0.56, 0.24], [0.2, 0.14, 0.09], [-0.2, 0.14, 0.09], [0.28, 0.72, 0.1], [-0.28, 0.72, 0.1], [0.4, 0.42, 0.1], [-0.4, 0.42, 0.1]],
    bones: [{ at: [0, -0.1, 0.28, 0.2], shell: 0.16, sponge: 1 }, { at: [0, -0.4, 0.24, 0.17], shell: 0.42, sponge: 0.8, canal: 1 }, { at: [0.3, -0.26, 0.11, 0.09], shell: 0.4, sponge: 0.6 }, { at: [-0.3, -0.26, 0.11, 0.09], shell: 0.4, sponge: 0.6 }, { at: [0, -0.64, 0.06, 0.14], shell: 0.45, sponge: 0.4 }],
    windpipe: [0, 0.6, 0.205, 0.185],
    gullet: [0, 0.3, 0.15, 0.06],
    arteries: [[0.47, 0.2, 0.075], [-0.47, 0.2, 0.075], [0.31, -0.24, 0.032], [-0.31, -0.24, 0.032]],
    veins: [[0.6, 0.12, 0.11, 0.05, 0.6], [-0.6, 0.12, 0.11, 0.05, -0.6], [0.72, 0.68, 0.05, 0.02, -0.7], [-0.72, 0.68, 0.05, 0.02, 0.7]],
    nerves: [[0.53, 0.05, 0.034], [-0.53, 0.05, 0.034], [0.45, -0.36, 0.045], [-0.45, -0.36, 0.045]],
    tendons: [],
  },
  waist: {
    fat: [0.15, 0.12],
    muscles: [[0.84, 0.1, 0.12], [-0.84, 0.1, 0.12], [0.26, -0.72, 0.24], [-0.26, -0.72, 0.24], [0.42, -0.4, 0.2], [-0.42, -0.4, 0.2], [0.72, -0.52, 0.14], [-0.72, -0.52, 0.14], [0.3, 0.86, 0.12], [-0.3, 0.86, 0.12], [0.7, 0.55, 0.1], [-0.7, 0.55, 0.1]],
    bones: [{ at: [0, -0.32, 0.23, 0.17], shell: 0.12, sponge: 1 }, { at: [0, -0.6, 0.16, 0.12], shell: 0.4, sponge: 0.7, canal: 1 }],
    guts: [[0.42, 0.42, 0.2, 0.15, 0.4], [-0.4, 0.46, 0.2, 0.15, -0.5], [0.02, 0.6, 0.2, 0.13], [0.6, 0.06, 0.15, 0.2], [-0.62, 0.05, 0.16, 0.2], [0.02, 0.3, 0.2, 0.14, 0.2], [0.34, 0.12, 0.14, 0.12], [-0.33, 0.14, 0.15, 0.12]],
    arteries: [[-0.06, -0.06, 0.065]],
    veins: [[0.12, -0.06, 0.09, 0.05, 0.2]],
    nerves: [[0.3, -0.52, 0.03], [-0.3, -0.52, 0.03]],
    tendons: [],
  },
};
export const KINDS = Object.keys(CUTS);

// ------------------------------------------------------------------------------------------------
// Noise that is the same everywhere

const frac = (x) => x - Math.floor(x);
const hash = (x, y) => frac(Math.sin(x * 127.1 + y * 311.7) * 43758.5453);
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
function noise(x, y) {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const u = smooth(0, 1, x - i);
  const v = smooth(0, 1, y - j);
  const a = hash(i, j);
  const b = hash(i + 1, j);
  const c = hash(i, j + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + hash(i + 1, j + 1)) * u * v;
}
const cloud = (x, y) => noise(x, y) * 0.55 + noise(x * 2.1 + 7, y * 2.1) * 0.3 + noise(x * 4.3, y * 4.3 + 3) * 0.15;
/** Cells: [distance to the edge between the two nearest, a number of its own for the nearest]. */
function cells(x, y) {
  const i = Math.floor(x);
  const j = Math.floor(y);
  let d1 = 9;
  let d2 = 9;
  let id = 0;
  for (let a = -1; a <= 1; a++) {
    for (let b = -1; b <= 1; b++) {
      const px = i + a + 0.5 + (hash(i + a, j + b) - 0.5) * 0.85;
      const py = j + b + 0.5 + (hash(i + a + 31, j + b + 17) - 0.5) * 0.85;
      const d = Math.hypot(px - x, py - y);
      if (d < d1) {
        d2 = d1;
        d1 = d;
        id = hash(i + a + 5, j + b + 9);
      } else if (d < d2) d2 = d;
    }
  }
  CELL[0] = d2 - d1;
  CELL[1] = id;
  return CELL;
}
const CELL = [0, 0];

/** 0 in the middle of an ellipse, 1 on its edge. */
function round(at, x, y) {
  const dx = x - at[0];
  const dy = y - at[1];
  const a = at[4] || 0;
  const c = Math.cos(a);
  const s = Math.sin(a);
  return Math.hypot((dx * c + dy * s) / at[2], (dy * c - dx * s) / (at[3] ?? at[2]));
}

// ------------------------------------------------------------------------------------------------
// One point of a cut. Everything writes into P: colour (0..255), height (limb radii), roughness, how much blood sticks.

const P = { r: 0, g: 0, b: 0, h: 0, rough: 0.3, dry: 0 };
function mix(r, g, b, k) {
  P.r += (r - P.r) * k;
  P.g += (g - P.g) * k;
  P.b += (b - P.b) * k;
}
const height = (h, k) => {
  P.h += (h - P.h) * k;
};
const glossy = (v, k) => {
  P.rough += (v - P.rough) * k;
};

function point(cut, x, y, soft) {
  // Nothing in a body is a perfect circle.
  const wx = x + (cloud(x * 3 + 11, y * 3) - 0.5) * 0.07;
  const wy = y + (cloud(x * 3, y * 3 + 23) - 0.5) * 0.07;
  const r = Math.hypot(x, y);
  const angle = Math.atan2(y, x);
  P.dry = 0;

  // Muscles: bundles of fibres seen end-on, each group in a pale sheath.
  let best = 9;
  let next = 9;
  let id = 0;
  for (let i = 0; i < cut.muscles.length; i++) {
    const m = cut.muscles[i];
    const d = Math.hypot(wx - m[0], wy - m[1]) - m[2];
    if (d < best) {
      next = best;
      best = d;
      id = i;
    } else if (d < next) next = d;
  }
  const seam = next - best;
  const tone = hash(id, 3);
  const grain = cells(wx * 13 + id * 3, wy * 13);
  const line = 1 - smooth(0.02, 0.16, grain[0]);
  const bundle = grain[1];
  const fine = noise(x * 60, y * 60);
  P.r = 128 + tone * 24 + bundle * 20 + (fine - 0.5) * 22;
  P.g = 27 + tone * 9 + bundle * 9 + (fine - 0.5) * 12;
  P.b = 27 + tone * 7 + bundle * 7 + (fine - 0.5) * 10;
  mix(176, 92, 82, line * 0.34);
  P.h = 0.035 * Math.min(1, seam * 4) + bundle * 0.012 - line * 0.008 + fine * 0.003;
  P.rough = 0.34 - bundle * 0.06;
  const sheath = 1 - smooth(0.012, 0.012 + soft + 0.022, seam);
  mix(205, 158, 142, sheath * 0.72);
  height(0.0, sheath * 0.6);

  for (const g of cut.guts || []) {
    const d = round(g, wx, wy);
    const inside = 1 - smooth(1 - soft * 5, 1, d);
    if (!inside) continue;
    // A loop of bowel: pale pink wall, a folded lining, dark inside.
    const folds = 0.5 + 0.5 * Math.sin(Math.atan2(wy - g[1], wx - g[0]) * 11 + d * 3);
    mix(196, 126, 112, inside);
    height(0.05 * (1 - d * d), inside);
    mix(172, 74, 68, (1 - smooth(0.7, 0.82, d)) * 0.85);
    const hole = 1 - smooth(0.36 + folds * 0.16, 0.5 + folds * 0.16, d);
    mix(66, 20, 18, hole);
    height(-0.12, hole);
    glossy(0.16, inside);
  }

  for (const t of cut.tendons) {
    const d = round(t, wx, wy);
    const inside = 1 - smooth(1 - soft * 8, 1.06, d);
    if (inside <= 0) continue;
    const f = noise(x * 90, y * 90);
    mix(214 + f * 22, 200 + f * 20, 178 + f * 18, inside);
    mix(150, 84, 74, inside * smooth(0.72, 1, d) * 0.6);
    height(0.05 + f * 0.006, inside);
    glossy(0.3, inside);
    P.dry = Math.max(P.dry, inside * 0.6);
  }

  for (const b of cut.bones) bone(b, wx, wy, x, y, soft);
  if (cut.windpipe) windpipe(cut.windpipe, wx, wy, soft);
  if (cut.gullet) {
    const d = round(cut.gullet, wx, wy);
    const wall = 1 - smooth(1.25, 1.5, d);
    mix(158, 62, 58, wall);
    const lining = 1 - smooth(0.85, 1.02, d);
    mix(206, 140, 126, lining);
    const slit = 1 - smooth(0.24, 0.42, round([cut.gullet[0], cut.gullet[1], cut.gullet[2], cut.gullet[3] * 0.7], wx, wy));
    mix(48, 12, 12, slit);
    height(0.03 - slit * 0.12, wall);
  }

  for (const v of cut.veins) {
    const d = round(v, wx, wy);
    const wall = 1 - smooth(1.05, 1.32, d);
    mix(128, 70, 84, wall * 0.9);
    const hole = 1 - smooth(0.72, 0.98, d);
    mix(44, 6, 14, hole);
    height(0.01 - hole * 0.1, wall);
    glossy(0.12, hole);
  }
  for (const n of cut.nerves) {
    const d = round(n, wx, wy);
    const inside = 1 - smooth(0.95, 1.12, d);
    if (!inside) continue;
    const strands = cells(x * 58, y * 58);
    mix(226, 208, 164, inside);
    mix(176, 134, 106, inside * (1 - smooth(0.05, 0.22, strands[0])) * 0.8);
    height(0.05, inside);
    P.dry = Math.max(P.dry, inside * 0.5);
  }
  for (const a of cut.arteries) {
    const d = round(a, wx, wy);
    const near = 1 - smooth(1.2, 2.3, d);
    mix(110, 10, 12, near * 0.6);
    const wall = 1 - smooth(1.12, 1.26, d);
    mix(222, 156, 138, wall);
    height(0.06, wall);
    const hole = 1 - smooth(0.6, 0.72, d);
    mix(46, 2, 5, hole);
    height(-0.16, hole);
    glossy(0.08, hole);
    P.dry = Math.max(P.dry, wall * 0.5);
  }

  // Fat and skin lie round the lot. Thickness changes round the limb and from lump to lump.
  // Lumps along the rim: two sets of them, one for each half, so that there is no seam where the angle starts again.
  const lump = x > 0 ? cells(angle * 5.5 + 43, r * 7) : cells(Math.atan2(y, -x) * 5.5 + 3, r * 7);
  const [cx, cy] = [x / (r || 1), y / (r || 1)];
  const lumpEdge = 1 - smooth(0.03, 0.2, lump[0]);
  const front = 0.5 + 0.5 * Math.sin(angle);
  const thick = (cut.fat[1] + (cut.fat[0] - cut.fat[1]) * front) * (0.72 + 0.62 * noise(cx * 2.4 + 9, cy * 2.4 + 4)) * 1.05;
  const edge = 0.955 + (noise(cx * 7, cy * 7 + 1) - 0.5) * 0.012;
  const fatIn = edge - thick;
  const fascia = smooth(fatIn - 0.03, fatIn - 0.012, r) * (1 - smooth(fatIn, fatIn + 0.012, r));
  mix(212, 174, 156, fascia * 0.85);
  const fat = smooth(fatIn - 0.004, fatIn + 0.012, r);
  mix(219 + lump[1] * 14, 178 + lump[1] * 18, 104 + lump[1] * 20, fat);
  mix(186, 112, 70, fat * lumpEdge * 0.6);
  height(0.015 + 0.02 * smooth(0, 0.4, lump[0]), fat);
  glossy(0.26, fat);
  const skin = smooth(edge - 0.018, edge, r);
  mix(224, 172, 152, skin);
  height(0.04, skin);
  glossy(0.4, skin);
  mix(158, 98, 80, smooth(0.982, 0.992, r) * 0.8);
}

function bone(b, wx, wy, x, y, soft) {
  let d = round(b.at, wx, wy);
  // The two knuckles of a knee have a dip between them at the back.
  if (b.notch) d += b.notch * 1.4 * Math.exp(-(((wx - b.at[0]) / 0.13) ** 2)) * smooth(0.1, -0.35, wy - b.at[1]);
  const lining = 1 - smooth(1.02, 1.1 + soft, d);
  if (!lining) return;
  mix(196, 128, 116, lining); // the skin of the bone
  const inside = 1 - smooth(1 - soft * 3, 1.02, d);
  const f = noise(x * 45, y * 45);
  mix(231 + f * 10, 218 + f * 10, 190 + f * 12, inside);
  height(0.075, lining);
  glossy(0.42, inside);
  P.dry = Math.max(P.dry, inside * 0.85);
  const core = 1 - smooth(1 - b.shell - 0.05, 1 - b.shell + 0.02, d + (noise(x * 24, y * 24) - 0.5) * 0.1);
  if (!core) return;
  // Marrow: red honeycomb near the ends of a bone, yellow fat in the middle of its shaft.
  const comb = cells(x * 34, y * 34);
  const strut = 1 - smooth(0.06, 0.3, comb[0]);
  const k = b.sponge;
  mix(196 - k * 50 + comb[1] * 24, 122 - k * 66 + comb[1] * 18, 70 - k * 26 + comb[1] * 10, core);
  mix(224, 194, 158, core * strut * (0.12 + 0.62 * k));
  height(0.045 + strut * 0.022 * k, core);
  glossy(0.28, core);
  P.dry *= 1 - core * 0.5;
  if (b.canal) {
    // The spinal cord in its canal.
    const c = round([b.at[0], b.at[1] + b.at[3] * 0.1, 0.105, 0.075], wx, wy);
    const canal = 1 - smooth(0.96, 1.06, c);
    mix(88, 22, 20, canal);
    height(-0.02, canal);
    const cord = 1 - smooth(0.66, 0.78, c);
    mix(232, 214, 180, cord);
    const grey = 1 - smooth(0.05, 0.1, Math.min(Math.abs(Math.abs(wx - b.at[0]) - 0.028) * 1.6, Math.abs(wy - b.at[1]) * 1.4 + Math.max(0, Math.abs(wx) - 0.03) * 4));
    mix(192, 150, 124, cord * grey * 0.7);
    height(0.05, cord);
  }
}

/** A ring of gristle, open towards the gullet, with a pink lining and air inside. */
function windpipe(at, x, y, soft) {
  const d = round(at, x, y);
  const outer = 1 - smooth(1.14, 1.24, d);
  if (!outer) return;
  mix(170, 88, 80, outer);
  const open = smooth(0.62, 0.8, -(y - at[1]) / at[3]);
  const ring = smooth(0.76, 0.8, d) * (1 - smooth(1.04, 1.1, d)) * (1 - open);
  mix(206, 212, 204, ring);
  height(0.07, ring);
  glossy(0.24, ring);
  P.dry = Math.max(P.dry, ring * 0.7);
  const lining = 1 - smooth(0.74, 0.8, d);
  mix(190, 92, 84, lining);
  const air = 1 - smooth(0.56, 0.72 + soft, d);
  mix(26, 5, 6, air);
  height(-0.2, air);
}

/** Blood on top: a thin film nearly everywhere, thick where it wells up from the vessels and in the hollows. */
function film(cut, x, y) {
  let well = 0;
  for (const a of cut.arteries) {
    const d = Math.hypot(x - a[0], y - a[1]) / a[2];
    well = Math.max(well, Math.exp(-((d / 3.2) ** 2)));
  }
  const patch = smooth(0.5, 0.74, cloud(x * 3.4 + 40, y * 3.4 - 12) + well * 0.34 - P.h * 1.3);
  const k = (0.13 + 0.74 * patch) * (1 - P.dry * 0.72);
  mix(92, 6, 9, k);
  glossy(0.13, k * 0.85);
  height(P.h * 0.5 + 0.02, patch * 0.5 * (1 - P.dry));
}

export function cutMaps(kind, px = 256) {
  const cut = CUTS[kind];
  if (!cut) throw new Error(`No such cut: ${kind}`);
  const color = new Uint8ClampedArray(px * px * 4);
  const normal = new Uint8ClampedArray(px * px * 4);
  const rough = new Uint8ClampedArray(px * px * 4);
  const high = new Float32Array(px * px);
  const soft = 2 / px;
  for (let j = 0, i = 0; j < px; j++) {
    for (let k = 0; k < px; k++, i++) {
      let x = ((k + 0.5) / px) * 2 - 1;
      let y = ((j + 0.5) / px) * 2 - 1;
      // Outside the limb the skin edge goes on, so that no other colour creeps in at the rim.
      const r = Math.hypot(x, y);
      if (r > 1) {
        x /= r;
        y /= r;
      }
      point(cut, x, y, soft);
      film(cut, x, y);
      color[i * 4] = P.r;
      color[i * 4 + 1] = P.g;
      color[i * 4 + 2] = P.b;
      color[i * 4 + 3] = 255;
      rough[i * 4] = P.rough * 255;
      rough[i * 4 + 3] = 255;
      high[i] = P.h;
    }
  }
  const at = (k, j) => high[Math.min(px - 1, Math.max(0, j)) * px + Math.min(px - 1, Math.max(0, k))];
  for (let j = 0, i = 0; j < px; j++) {
    for (let k = 0; k < px; k++, i++) {
      const nx = -(at(k + 1, j) - at(k - 1, j)) * px * 0.25;
      const ny = (at(k, j + 1) - at(k, j - 1)) * px * 0.25;
      const l = Math.hypot(nx, ny, 1);
      normal[i * 4] = (nx / l) * 127.5 + 127.5;
      normal[i * 4 + 1] = (ny / l) * 127.5 + 127.5;
      normal[i * 4 + 2] = (1 / l) * 127.5 + 127.5;
      normal[i * 4 + 3] = 255;
    }
  }
  return { color, normal, rough };
}

export const cutTexture = (kind, px = 256) => cutMaps(kind, px).color;
