// The wardrobe: one costume per hat. In every one the coat is the player's colour, front, back and sleeves,
// so that you can tell who is who from any side; everything else is a neutral that suits all ten colours.
import { BONE, FORMS, boots, hands, legs, sleeves } from './doll.js';
import { Form } from './tailor.js';

const PI = Math.PI;
const TAU = PI * 2;

/** Hats whose wearers are stout. Everybody else is trim. */
export const STOUT = new Set(['bobby', 'crown', 'hardhat']);
export const BUILD = {
  trim: [[1.015, 0.08, 0.065, 0.065, 2.2], [1.045, 0.134, 0.106, 0.106, 2.3], [1.09, 0.153, 0.121, 0.119, 2.4], [1.16, 0.167, 0.137, 0.131, 2.5], [1.25, 0.187, 0.154, 0.146, 2.6], [1.33, 0.2, 0.157, 0.151, 2.6], [1.39, 0.207, 0.147, 0.147, 2.5], [1.43, 0.203, 0.124, 0.133, 2.4], [1.46, 0.166, 0.1, 0.112, 2.2], [1.485, 0.1, 0.078, 0.09, 2]],
  stout: [[1.015, 0.09, 0.09, 0.07, 2.2], [1.045, 0.146, 0.142, 0.112, 2.3], [1.09, 0.17, 0.172, 0.13, 2.35], [1.16, 0.186, 0.19, 0.142, 2.4], [1.25, 0.197, 0.186, 0.15, 2.5], [1.33, 0.204, 0.17, 0.152, 2.6], [1.39, 0.208, 0.15, 0.147, 2.5], [1.43, 0.203, 0.125, 0.133, 2.4], [1.46, 0.166, 0.1, 0.112, 2.2], [1.485, 0.1, 0.078, 0.09, 2]],
};
export const SKIRT = {
  trim: [[0.88, 0.196, 0.152, 0.16, 2.5], [0.96, 0.187, 0.147, 0.151, 2.5], [1.04, 0.174, 0.138, 0.138, 2.5], [1.1, 0.161, 0.127, 0.125, 2.4], [1.145, 0.143, 0.108, 0.11, 2.3]],
  stout: [[0.88, 0.2, 0.162, 0.162, 2.5], [0.96, 0.194, 0.165, 0.153, 2.5], [1.04, 0.184, 0.166, 0.142, 2.5], [1.1, 0.174, 0.16, 0.132, 2.4], [1.145, 0.152, 0.136, 0.114, 2.3]],
};
/** Collars are cut on this. */
export const NECK = new Form([[1.42, 0.13, 0.112, 0.12, 2.1, -0.002], [1.452, 0.094, 0.088, 0.098, 2, -0.002], [1.485, 0.077, 0.075, 0.083, 2, 0], [1.54, 0.079, 0.079, 0.085, 2, 0.002]]);

/** The coat's body and skirt. Returns the Forms that everything else is sewn to. */
function coat(c, { build = 'trim', cloth = 'main', low = 'mainMid', hem = 0.88, open = 0.06, lining = 'lining', skirt = true } = {}) {
  const chest = new Form(BUILD[build]);
  const rings = SKIRT[build].map((r) => [...r]);
  if (hem !== 0.88) rings[0][0] = hem;
  const tail = new Form(rings);
  c.loft(chest, low, { to: cloth, seg: 20, bone: BONE.CHEST, wear: [1.5, 0.17], hush: (x, y) => (y < 1.11 ? 1 : 0), tint: (x, y) => (y > 1.45 ? 0.82 : 1) });
  if (skirt) {
    // The front edges part below the last button. The hem is turned under, which also gives it an ink line.
    const dip = (a, y) => (y < 1 ? open * Math.max(0, 1 - Math.abs(a) / 0.45) : 0);
    const [y, w, f, b, n] = rings[0];
    const under = new Form([[y + 0.004, w - 0.022, f - 0.022, b - 0.022, n], [y, w - 0.002, f - 0.002, b - 0.002, n], ...rings]);
    c.loft(under, low, { to: cloth, seg: 20, bone: BONE.PELVIS, base: null, wear: [1.14, 0.17], dip, ink: 0.014 });
    c.loft([[y + 0.004, w - 0.02, f - 0.02, b - 0.02, n], [y + 0.05, 0.12, 0.09, 0.09, 2.4]], lining, { seg: 20, bone: BONE.PELVIS, base: null, top: null, flip: true, ink: false, dip });
  }
  return { chest, skirt: tail };
}

/** Two flaps at the back that swing, dark on the inside. */
function tails(c, form, { top = 1.075, hem = 0.79, wide = 0.15, narrow = 0.13, gap = 0.004, cloth = 'main', low = 'mainMid', trim = null, lift = 0.014, point = 0.012 } = {}) {
  const long = new Form([[hem - 0.06, form.rings[0][1] + 0.006, 0.16, form.rings[0][3] + 0.012, 2.6], ...form.rings.filter((r) => r[0] > hem + 0.02)]);
  [-1, 1].forEach((s, k) => c.on(BONE.TAIL + k, () => {
    const spot = (x, y, l) => long.point(long.angle(x, y, true), y, l);
    const rows = [];
    const n = 4;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const out = narrow + (wide - narrow) * t;
      const row = [];
      const across = [0, 0.34, 0.68, 1];
      const y = (u) => hem + (top - hem) * t + (1 - t) * point * u;
      for (const u of across) row.push(spot(s * (gap + (out - gap) * u), y(u), lift));
      for (const u of [1, 0]) row.push(spot(s * (gap + (out - gap) * u), y(u), lift - 0.012));
      rows.push((s > 0 ? row.reverse() : row).flat());
    }
    c.grid(rows, low, { to: cloth, closed: true, base: 'flat', ink: 0.012, bright: s > 0 ? [0.35, 0.35, 1, 1, 1, 1] : [1, 1, 1, 1, 0.35, 0.35] });
    if (trim) c.patch(long, [[s * gap, hem - 0.004, s * (narrow + 0.004), hem + point - 0.004], [s * gap, hem + 0.03, s * (narrow + 0.006), hem + point + 0.03]], trim, { back: true, thick: lift, lift: lift + 0.006, across: 3 });
  }));
}

/** Notched or peaked lapels down to the button at y0. */
function lapels(c, F, { y0 = 1.2, x0 = 0.006, wide = 0.062, color = 'mainLo', top = 1.445, notch = true, depth = 0.05 } = {}) {
  [-1, 1].forEach((s) => {
    const v = (y) => x0 + (depth * (y - y0)) / (top - y0); // the edge of the V
    const row = (y, w) => [s * v(y), y, s * (v(y) + w), y];
    const mid = (y0 + top) / 2;
    c.patch(F, [[s * (x0 + 0.002), y0, s * (x0 + 0.004), y0 + 0.004], row(y0 + 0.05, wide * 0.42), row(mid, wide * 0.8), row(top - 0.055, wide * 1.18), [s * v(top - 0.03), top - 0.03, s * (v(top - 0.03) + wide * (notch ? 1.36 : 1)), top - 0.022], [s * v(top - 0.018), top - 0.018, s * (v(top) + wide * 0.62), top - 0.02], [s * v(top), top, s * (v(top) + wide * 0.72), top + 0.004]], color, { lift: 0.011, thick: 0.012, across: 2, ink: 0.007, bone: BONE.CHEST });
  });
}

/** What shows in the V of a jacket. */
function shirtfront(c, F, { y0 = 1.19, half = 0.058, top = 1.465, color = 'cream', lift = 0.004 } = {}) {
  c.patch(F, [[-0.004, y0, 0.004, y0], [-half * 0.45, y0 + 0.08, half * 0.45, y0 + 0.08], [-half * 0.8, y0 + 0.17, half * 0.8, y0 + 0.17], [-half, y0 + 0.25, half, y0 + 0.25], [-half * 1.1, top, half * 1.1, top]], color, { lift, across: 4, bone: BONE.CHEST });
}

/** A collar standing round the neck, open at the front by `gap` radians each side. */
function collar(c, { y0 = 1.445, y1 = 1.503, lift = 0.016, gap = 0.55, color = 'mainLo', to, flare = 0, dip = 0 } = {}) {
  c.band(NECK, y0, y1, lift, color, { to, arc: [gap, TAU - gap], seg: 14, mids: 1, ink: 0.01, bone: BONE.CHEST, flare: () => flare, edge: 0.006, dip: (a) => dip * Math.max(0, Math.cos(a)) });
}

function shirtCollar(c, color = 'white') {
  collar(c, { y0: 1.462, y1: 1.511, lift: 0.005, gap: 0.12, color });
  [-1, 1].forEach((s) => c.patch(NECK, [[s * 0.05, 1.446, s * 0.052, 1.448], [s * 0.022, 1.473, s * 0.066, 1.477], [s * 0.004, 1.499, s * 0.07, 1.506]], color, { lift: 0.014, thick: 0.01, across: 2, ink: 0.006, bone: BONE.CHEST }));
}

/** A knotted tie whose blade swings on its own bone. */
function tie(c, F, { len = 0.24, wide = 0.034, color = 'tie', stripe = null } = {}) {
  const z = (y, l) => F.point(0, y, l)[2];
  c.on(BONE.CHEST, () => c.sweep([[0, 1.486, z(1.468, 0.016), 0.015, 0.011], [0, 1.466, z(1.466, 0.022), 0.02, 0.014], [0, 1.444, z(1.444, 0.02), 0.013, 0.01]], color, { seg: 6, ink: 0.007, face: [0, 0, 1] }));
  c.on(BONE.TIE, () => {
    const rows = [];
    for (let i = 0; i <= 5; i++) {
      const t = i / 5;
      const y = 1.45 - len * (1 - t);
      const w = i === 0 ? 0.003 : wide * (1 - 0.62 * t);
      rows.push([-w, y + (i === 0 ? -0.024 : 0), w, y + (i === 0 ? -0.024 : 0)]);
    }
    c.patch(F, rows, color, { lift: 0.019, thick: 0.01, across: 2, ink: 0.007 });
    if (stripe) for (const y of [1.42, 1.365, 1.31]) c.stroke(F, [[-wide * 0.68, y - 0.018], [wide * 0.68, y + 0.018]], 0.012, stripe, { lift: 0.0205 });
  });
}

/** Rows of buttons. */
const buttons = (c, F, xs, ys, r, color, o) => xs.forEach((x) => ys.forEach((y) => c.button(F, x, y, r, color, { lift: 0.007, ...o })));

/** Seam down the middle of the back, half belt and two buttons. */
function backSeams(c, F, { belt = true, seam = true, color = 'mainLo', button = 'boneLo' } = {}) {
  if (seam) c.stroke(F, [[0, 1.13], [0, 1.435]], 0.0075, 'mainLine', { back: true, lift: 0.004, bone: BONE.CHEST });
  if (belt) {
    c.patch(F, [[-0.105, 1.1, 0.105, 1.1], [-0.108, 1.136, 0.108, 1.136]], color, { back: true, thick: 0.012, lift: 0.011, across: 5, bone: BONE.CHEST });
    c.on(BONE.CHEST, () => buttons(c, F, [-0.078, 0.078], [1.118], 0.012, button, { back: true, lift: 0.013 }));
  }
}

/** A belt with a buckle, worn over the coat. */
function belt(c, F, { y = 1.09, h = 0.044, color = 'leather', buckle = 'brass', bone = BONE.PELVIS, size = 0.03, lift = 0.012 } = {}) {
  c.band(F, y - h / 2, y + h / 2, lift, color, { seg: 20, bone, ink: 0.008 });
  if (!buckle) return;
  c.on(bone, () => {
    c.patch(F, [[-size, y - h * 0.62, size, y - h * 0.62], [-size, y + h * 0.62, size, y + h * 0.62]], buckle, { lift: lift + 0.007, thick: 0.01, across: 2, ink: 0.006 });
    c.patch(F, [[-size * 0.5, y - h * 0.26, size * 0.5, y - h * 0.26], [-size * 0.5, y + h * 0.26, size * 0.5, y + h * 0.26]], color, { lift: lift + 0.0085, across: 1 });
  });
}

/** Pocket flaps on the hips or the breast. */
function flap(c, F, x, y, w, h, bone, { color = 'mainLo', button = null, tilt = 0 } = {}) {
  c.patch(F, [[x - w, y - h - tilt, x + w, y - h + tilt], [x - w * 1.04, y - tilt, x + w * 1.04, y + tilt]], color, { lift: 0.008, thick: 0.01, across: 2, ink: 0.006, bone });
  if (button) c.on(bone, () => c.button(F, x, y - h * 0.62, 0.008, button, { lift: 0.01 }));
}

/** Straps on the shoulders. They ride on the shoulder joint, half way between coat and sleeve. */
function epaulettes(c, color, button) {
  c.both((side) => c.on(BONE.JOINT + (side > 0 ? 3 : 5), () => {
    c.sweep([[-0.152, 1.476, 0, 0.032, 0.008], [-0.205, 1.482, 0, 0.036, 0.009], [-0.256, 1.468, 0, 0.034, 0.009], [-0.287, 1.436, 0, 0.022, 0.007]], color, { seg: 8, face: [0, 1, 0], ink: 0.009 });
    if (button) c.stud([-0.18, 1.491, 0], [0, 1, 0], 0.01, button, { h: 0.006 });
  }));
}

/** Stripes down the outside of the trousers, or of the sleeves. `at` moves them forwards. */
const side = (c, form, y0, y1, bone, color, width, at = 0) => {
  const ys = [y0, ...form.rings.map((r) => r[0]).filter((y) => y > y0 + 0.02 && y < y1 - 0.02), y1];
  const a = -PI / 2 + at;
  const w = width / 0.15;
  c.grid(ys.map((y) => [...form.point(a - w, y, 0.004), ...form.point(a + w, y, 0.004)]), color, { ink: false, bone });
};
function legStripes(c, color, width = 0.022, ats = [0]) {
  c.both((s) => ats.forEach((at) => {
    const k = s > 0 ? 0 : 2;
    side(c, FORMS.thigh, 0.52, 0.86, BONE.THIGH + k, color, width, at);
    side(c, FORMS.shin, 0.1, 0.49, BONE.SHIN + k, color, width, at);
  }));
}
function sleeveStripes(c, color, width, ats) {
  c.both((s) => ats.forEach((at) => {
    const k = s > 0 ? 0 : 2;
    side(c, FORMS.upperArm, 1.15, 1.4, BONE.ARM + k, color, width, at);
    side(c, FORMS.foreArm, 0.95, 1.12, BONE.FORE + k, color, width, at);
  }));
}

/** Knotted kerchief, scarf or cravat round the neck. */
function kerchief(c, { color = 'cream', low = 'creamLo', dots = null, knot = true, y = 1.476, h = 0.05 } = {}) {
  c.on(BONE.CHEST, () => {
    c.band(NECK, y - h / 2, y + h / 2, 0.02, low, { to: color, seg: 14, mids: 1, flare: (k) => 0.012 * Math.sin(PI * k), ink: 0.01 });
    if (knot) {
      c.orb([0, y - 0.012, 0.112], [0.024, 0.02, 0.017], color, { seg: 8, ink: 0.008 });
      for (const s of [-1, 1]) c.sweep([[s * 0.006, y - 0.022, 0.116, 0.012, 0.008], [s * 0.024, y - 0.055, 0.139, 0.021, 0.007], [s * 0.042, y - 0.096, 0.153, 0.004, 0.004]], low, { to: color, seg: 6, face: [0, 0, 1], ink: 0.008 });
    }
    if (dots) for (let i = 0; i < 11; i++) {
      const a = 0.55 + (i / 10) * (TAU - 1.1);
      const v = y + (i % 2 ? 0.01 : -0.012);
      c.stud(NECK.point(a, v, 0.031), NECK.normal(a, v), 0.0065, dots, { seg: 5, h: 0.001, rim: false });
    }
  });
}

/** Lettering for backs, painted with a broad brush. Glyphs are lines in a box one unit high. */
const GLYPHS = {
  O: [0.62, [[0.31, 1], [0.05, 0.8], [0, 0.45], [0.1, 0.12], [0.32, 0], [0.54, 0.14], [0.62, 0.5], [0.55, 0.84], [0.31, 1]]],
  I: [0.16, [[0.08, 0], [0.08, 1]]],
  '!': [0.16, [[0.08, 0.36], [0.08, 1]], [[0.08, 0], [0.08, 0.12]]],
  1: [0.36, [[0.02, 0.74], [0.24, 1], [0.24, 0]]],
  0: [0.58, [[0.29, 1], [0.04, 0.78], [0, 0.45], [0.09, 0.12], [0.29, 0], [0.5, 0.14], [0.58, 0.5], [0.52, 0.82], [0.29, 1]]],
  B: [0.5, [[0, 0], [0, 1], [0.36, 0.96], [0.44, 0.76], [0.3, 0.55], [0.02, 0.52]], [[0.3, 0.54], [0.5, 0.34], [0.42, 0.06], [0, 0]]],
  D: [0.52, [[0, 0], [0, 1], [0.36, 0.86], [0.52, 0.5], [0.36, 0.13], [0, 0]]],
  E: [0.42, [[0.42, 1], [0, 1], [0, 0], [0.42, 0]], [[0, 0.52], [0.34, 0.52]]],
  L: [0.42, [[0, 1], [0, 0], [0.42, 0]]],
  P: [0.48, [[0, 0], [0, 1], [0.38, 0.94], [0.46, 0.72], [0.36, 0.5], [0.02, 0.46]]],
  G: [0.56, [[0.54, 0.84], [0.28, 1], [0.04, 0.78], [0, 0.42], [0.12, 0.08], [0.34, 0], [0.56, 0.16], [0.56, 0.46], [0.32, 0.46]]],
  R: [0.5, [[0, 0], [0, 1], [0.38, 0.94], [0.46, 0.72], [0.3, 0.5], [0.02, 0.48]], [[0.24, 0.48], [0.5, 0]]],
  T: [0.52, [[0, 1], [0.52, 1]], [[0.26, 1], [0.26, 0]]],
  Z: [0.48, [[0, 1], [0.48, 1], [0, 0], [0.48, 0]]],
};
export function letters(c, F, text, { x = 0, y, size, width = size * 0.2, color = 'white', back = true, gap = 0.2, bone = BONE.CHEST, lift = 0.007, slant = 0, bounce = 0 }) {
  const list = [...text].map((ch) => GLYPHS[ch]);
  const total = list.reduce((sum, [w]) => sum + w + gap, -gap);
  let left = -total / 2;
  // On the back, the reader's right is the wearer's right, at -x.
  const dir = back ? -1 : 1;
  list.forEach(([w, ...lines], i) => {
    const up = bounce * (i % 2 ? 1 : -1);
    for (const line of lines) c.stroke(F, line.map(([u, v]) => [x + dir * (left + u + slant * (v - 0.5)) * size, y + (v - 0.5) * size + up]), width, color, { back, lift, bone });
    left += w + gap;
  });
}

/** Each costume dresses the whole body from the neck down, and names the cloth that shows at a cut. */
export const OUTFITS = {
  // City gent: lounge suit, waistcoat, tie, handkerchief.
  bowler(c) {
    legs(c);
    sleeves(c);
    hands(c);
    boots(c);
    const { chest: F, skirt: S } = coat(c, { open: 0.1 });
    shirtfront(c, F, { color: 'white', half: 0.06 });
    c.patch(F, [[-0.006, 1.17, 0.006, 1.17], [-0.03, 1.25, 0.03, 1.25], [-0.047, 1.318, 0.047, 1.318], [-0.05, 1.345, 0.05, 1.345]], 'waistcoat', { lift: 0.007, across: 4, bone: BONE.CHEST });
    c.on(BONE.CHEST, () => buttons(c, F, [0], [1.235, 1.28], 0.0075, 'brass', { lift: 0.01 }));
    shirtCollar(c);
    tie(c, F, { len: 0.12, wide: 0.026 });
    lapels(c, F, { y0: 1.185, wide: 0.066 });
    c.stroke(S, [[0.014, 1.13], [0.012, 1.06], [0.004, 0.985]], 0.007, 'mainLine', { lift: 0.003, bone: BONE.PELVIS });
    collar(c, { gap: 0.8 });
    c.on(BONE.CHEST, () => {
      c.button(F, 0, 1.165, 0.0125, 'boneLo', { lift: 0.006 });
      c.patch(F, [[0.092, 1.352, 0.148, 1.36], [0.09, 1.364, 0.15, 1.372]], 'mainLo', { lift: 0.006, thick: 0.008 });
      c.patch(F, [[0.1, 1.366, 0.142, 1.372], [0.106, 1.388, 0.122, 1.394], [0.108, 1.392, 0.11, 1.394]], 'white', { lift: 0.009, thick: 0.006, ink: 0.005 });
    });
    for (const s of [-1, 1]) flap(c, S, s * 0.128, 1.02, 0.036, 0.024, BONE.PELVIS, { tilt: s * 0.004 });
    backSeams(c, F);
    tails(c, S, { hem: 0.81 });
    return { trouser: 'slate' };
  },

  // Guardsman: white belt and gloves, brass buttons in pairs, dark collar and cuffs piped in white.
  bearskin(c) {
    legs(c, { cloth: 'navy', mid: 'navyMid', low: 'navyLo' });
    legStripes(c, 'own', 0.019);
    sleeves(c, { cuff: 'navy', shirt: null, deep: 0.066 });
    c.both((s) => c.on(BONE.FORE + (s > 0 ? 0 : 2), () => {
      c.band(FORMS.foreArm, 0.962, 0.973, 0.011, 'white', { seg: 12, ink: false, edge: 0.001 });
      for (const y of [0.915, 0.942]) c.button(FORMS.foreArm, -0.27, y, 0.008, 'brass', { lift: 0.01 });
    }));
    hands(c, { skin: 'glove', low: 'gloveLo' });
    boots(c, { sole: 'soleDark' });
    const { chest: F, skirt: S } = coat(c, { open: 0.03 });
    collar(c, { y1: 1.516, gap: 0.05, color: 'navy' });
    collar(c, { y0: 1.507, y1: 1.519, lift: 0.0185, gap: 0.05, color: 'white', mids: 0, ink: 0.004 });
    c.stroke(F, [[0.022, 1.12], [0.022, 1.45]], 0.011, 'white', { lift: 0.005, bone: BONE.CHEST });
    c.stroke(S, [[0.022, 1.07], [0.022, 0.915]], 0.011, 'white', { lift: 0.005, bone: BONE.PELVIS });
    c.on(BONE.CHEST, () => buttons(c, F, [-0.006], [1.158, 1.19, 1.258, 1.29, 1.358, 1.39], 0.0125, 'brass'));
    epaulettes(c, 'navy', 'brass');
    belt(c, S, { color: 'white', y: 1.092, h: 0.048, size: 0.036 });
    c.on(BONE.PELVIS, () => {
      for (const s of [-1, 1]) flap(c, S, s * 0.115, 1.03, 0.032, 0.05, BONE.PELVIS, { color: 'mainMid', button: 'brass' });
      buttons(c, S, [-0.03, 0.03], [1.048], 0.0125, 'brass', { back: true, lift: 0.02 });
    });
    c.on(BONE.CHEST, () => {
      for (const s of [-1, 1]) c.stroke(F, [[s * 0.07, 1.13], [s * 0.1, 1.25], [s * 0.125, 1.4]], 0.0075, 'mainLine', { back: true, lift: 0.004 });
    });
    tails(c, S, { hem: 0.8, trim: 'white', top: 1.06 });
    return { trouser: 'navy' };
  },

  // Police constable: silver buttons, whistle on a chain, duty band, truncheon and handcuffs on the belt.
  bobby(c) {
    legs(c, { cloth: 'navy', mid: 'navyMid', low: 'navyLo' });
    sleeves(c, { cuff: 'mainLo', shirt: null });
    hands(c);
    boots(c, { sole: 'soleDark', shaft: 0 });
    const { chest: F, skirt: S } = coat(c, { build: 'stout', open: 0.03, hem: 0.89 });
    collar(c, { y1: 1.514, gap: 0.05, color: 'mainLo' });
    c.on(BONE.CHEST, () => {
      for (const s of [-1, 1]) {
        c.stud(NECK.point(s * 0.42, 1.485, 0.017), NECK.normal(s * 0.42, 1.485), 0.011, 'silver', { seg: 6 });
        flap(c, F, s * 0.108, 1.345, 0.038, 0.026, BONE.CHEST, { button: 'silver' });
      }
      c.stroke(F, [[0.022, 1.12], [0.022, 1.45]], 0.007, 'mainLine', { lift: 0.004 });
      buttons(c, F, [-0.004], [1.165, 1.235, 1.305, 1.375, 1.435], 0.014, 'silver');
      // Whistle chain from the second button to the breast pocket.
      const link = (x, y, l = 0.014) => [...F.point(F.angle(x, y), y, l), 0.0055];
      c.sweep([link(-0.004, 1.375), link(-0.03, 1.33), link(-0.062, 1.315), link(-0.094, 1.335)], 'silver', { seg: 5, steps: 2, ink: 0.006 });
      for (const s of [-1, 1]) c.stroke(F, [[s * 0.075, 1.13], [s * 0.1, 1.25], [s * 0.125, 1.4]], 0.0075, 'mainLine', { back: true, lift: 0.004 });
    });
    epaulettes(c, 'mainLo', 'silver');
    // The duty band on the left cuff.
    c.on(BONE.FORE + 2, () => c.group(null, null, () => {
      const a = FORMS.foreArm;
      c.band(a, 0.955, 0.997, 0.008, 'white', { seg: 12, ink: 0.005 });
      for (let i = 0; i < 7; i++) {
        const w = (i / 7) * TAU;
        c.grid([0.957, 0.995].map((y) => [...a.point(w - 0.2, y, 0.0105), ...a.point(w + 0.2, y, 0.0105)]), 'navy', { ink: false });
      }
    }, [-1, 1, 1]));
    belt(c, S, { color: 'leather', buckle: 'silver', y: 1.085, h: 0.046, size: 0.034 });
    c.on(BONE.PELVIS, () => {
      // Handcuffs and truncheon.
      for (const [x, y, t] of [[-0.075, 1.03, 0.3], [-0.115, 1.0, -0.4]]) {
        const p = S.point(S.angle(x, y, true), y, 0.026);
        const n = 9;
        c.sweep(Array.from({ length: n + 1 }, (_, i) => [p[0] + Math.sin((i / n) * TAU) * 0.027, p[1] + Math.cos((i / n) * TAU) * 0.03, p[2] + Math.sin((i / n) * TAU) * 0.01 * t, 0.0075]), 'silver', { seg: 5, ink: 0.007 });
      }
      c.sweep([[0.15, 1.095, -0.125, 0.011], [0.168, 1.03, -0.142, 0.012], [0.172, 1.005, -0.147, 0.019], [0.178, 0.9, -0.16, 0.021], [0.181, 0.82, -0.166, 0.018]], 'tanLo', { seg: 7, to: 'leatherHi', ink: 0.01 });
    });
    tails(c, S, { hem: 0.82, top: 1.055 });
    return { trouser: 'navy' };
  },

  // Punk: cropped biker jacket with studs, ripped jeans, tartan patch, big boots, and a message on the back.
  mohawk(c) {
    legs(c, { cloth: 'denim', mid: 'denimMid', low: 'denimLo' });
    c.on(BONE.JOINT + 8, () => {
      c.orb([-0.1, 0.505, 0.012], [0.055, 0.05, 0.068], 'skin', { seg: 9, ink: 0.004 });
      for (const y of [0.485, 0.512, 0.537]) c.sweep([[-0.145, y, 0.057, 0.004], [-0.1, y + 0.006, 0.083, 0.004], [-0.055, y - 0.004, 0.057, 0.004]], 'cream', { seg: 4, ink: false });
    });
    c.on(BONE.THIGH + 2, () => c.group(null, null, () => {
      const T = FORMS.thigh;
      const at = (a, y, l) => T.point(a, y, l);
      const quad = (a0, a1, y0, y1, l, color) => c.grid([[...at(a0, y0, l), ...at((a0 + a1) / 2, y0, l), ...at(a1, y0, l)], [...at(a0, y1, l), ...at((a0 + a1) / 2, y1, l), ...at(a1, y1, l)]], color, { ink: false });
      quad(-0.62, 0.42, 0.665, 0.76, 0.006, 'ink');
      quad(-0.55, 0.35, 0.672, 0.753, 0.008, 'tartan');
      quad(-0.32, -0.16, 0.672, 0.753, 0.0095, 'tartanLo');
      quad(0.04, 0.12, 0.672, 0.753, 0.0095, 'cream');
      quad(-0.55, 0.35, 0.722, 0.735, 0.01, 'tartanLo');
      quad(-0.55, 0.35, 0.69, 0.696, 0.01, 'cream');
    }, [-1, 1, 1]));
    sleeves(c, { cuff: null, shirt: null });
    c.both((s) => {
      c.on(BONE.FORE + (s > 0 ? 0 : 2), () => {
        c.band(FORMS.foreArm, 0.898, 0.917, 0.007, 'mainLo', { seg: 12, ink: 0.006 });
        for (let i = 0; i < 4; i++) c.button(FORMS.foreArm, -0.282, 0.935 + i * 0.022, 0.0065, 'silver', { lift: 0.002, rim: false });
      });
      // Studs over the shoulders.
      c.on(BONE.JOINT + (s > 0 ? 3 : 5), () => {
        for (const [x, y, z] of [[-0.2, 1.466, 0.03], [-0.24, 1.462, 0.028], [-0.273, 1.437, 0.026], [-0.2, 1.466, -0.03], [-0.24, 1.462, -0.028], [-0.273, 1.437, -0.026]]) {
          const n = [(x + 0.224) / 0.074, (y - 1.404) / 0.066, z / 0.076];
          c.stud([x, y, z], n.map((v) => v / Math.hypot(...n)), 0.0125, 'silver', { seg: 6, h: 0.022, ink: 0.005, rim: false });
        }
      });
    });
    hands(c, { palm: 'boot', palmLo: 'boot' });
    boots(c, { leather: 'oxblood', shine: 'oxbloodHi', sole: 'soleDark', shaft: 0.225 });
    c.both((s) => {
      const k = s > 0 ? 0 : 1;
      // Yellow stitching round the welt, and laces.
      c.on(BONE.FOOT + k, () => c.loft([[0.024, 0.0675, 0.0915, 0.0765, 2.7], [0.03, 0.0665, 0.0905, 0.0755, 2.7]], 'brass', { x: -0.1, z: 0.112, seg: 11, base: null, top: null, ink: false }));
      c.on(BONE.SHIN + k * 2, () => {
        for (const y of [0.125, 0.16, 0.195]) c.sweep([[-0.128, y - 0.008, 0.066, 0.0055], [-0.1, y + 0.002, 0.083, 0.0055], [-0.072, y - 0.008, 0.066, 0.0055]], 'brass', { seg: 4, ink: false });
      });
    });
    const { chest: F } = coat(c, { skirt: false });
    const T = FORMS.seat;
    shirtfront(c, F, { color: 'white', half: 0.074, y0: 1.1, top: 1.46 });
    for (const y of [1.19, 1.255, 1.32, 1.385]) c.stroke(F, [[-0.045, y], [0.045, y]], 0.02, 'ink', { lift: 0.0075, bone: BONE.CHEST });
    lapels(c, F, { y0: 1.12, wide: 0.088, depth: 0.066, color: 'mainMid' });
    c.on(BONE.CHEST, () => {
      for (const s of [-1, 1]) {
        c.stroke(F, [[s * 0.012, 1.1], [s * 0.03, 1.22], [s * 0.055, 1.36]], 0.0085, 'silver', { lift: 0.009 });
        c.button(F, s * 0.108, 1.392, 0.009, 'silver', { lift: 0.014 });
        c.stroke(F, [[s * 0.09, 1.17], [s * 0.13, 1.215]], 0.0085, 'silver', { lift: 0.006 });
      }
      c.band(F, 1.052, 1.09, 0.012, 'mainLo', { seg: 20, ink: 0.009, arc: [0.12, TAU - 0.12] });
      letters(c, F, 'OI!', { y: 1.268, size: 0.15, width: 0.032, gap: 0.24, bounce: 0.006, slant: 0.12 });
      c.stroke(F, [[-0.15, 1.375], [0.15, 1.375]], 0.0075, 'mainLine', { back: true, lift: 0.005 });
    });
    collar(c, { gap: 0.75, color: 'mainMid', flare: 0.006 });
    belt(c, T, { color: 'boot', y: 1.02, h: 0.046, buckle: 'silver', lift: 0.012 });
    c.on(BONE.PELVIS, () => {
      for (let i = 1; i < 14; i++) c.stud(T.point((i / 14) * TAU, 1.02, 0.013), T.normal((i / 14) * TAU, 1.02), 0.011, 'silver', { seg: 4, h: 0.01, rim: false });
      // A chain that hangs from the belt to the back pocket.
      const drop = [[-0.09, 1.0, 0.128], [-0.155, 0.93, 0.09], [-0.186, 0.895, 0.0], [-0.16, 0.93, -0.1], [-0.095, 0.995, -0.14]];
      c.sweep(drop.map((p) => [...p, 0.0075]), 'silver', { seg: 5, steps: 3, ink: 0.007 });
    });
    return { trouser: 'denim' };
  },

  // Geezer: donkey jacket with a leather yoke, spotted kerchief, corduroys.
  flatcap(c) {
    legs(c, { cloth: 'cocoa', mid: 'cocoaMid', low: 'cocoaLo' });
    legStripes(c, 'cocoaLo', 0.004, [-1.1, -0.55, 0, 0.55, 1.1]);
    sleeves(c, { cuff: 'mainLo', shirt: null });
    c.both((s) => {
      const k = s > 0 ? 0 : 2;
      c.on(BONE.JOINT + 3 + k, () => c.orb([-0.223, 1.406, 0], [0.078, 0.069, 0.08], 'yoke', { seg: 12, lat: [0.12, 1], ink: 0.012 }));
      c.on(BONE.JOINT + 4 + k, () => c.orb([-0.235, 1.14, -0.02], [0.042, 0.048, 0.05], 'yoke', { seg: 8, ink: 0.006 }));
    });
    hands(c);
    boots(c, { leather: 'leather', shine: 'leatherHi', sole: 'tanLo' });
    const { chest: F, skirt: S } = coat(c, { open: 0.02, hem: 0.86 });
    c.on(BONE.CHEST, () => {
      c.band(F, 1.35, 1.478, 0.0075, 'yoke', { seg: 20, mids: 3, ink: 0.008, sink: 0.002 });
      for (const back of [false, true]) c.stroke(F, [[-0.15, 1.362], [-0.05, 1.362], [0.05, 1.362], [0.15, 1.362]], 0.005, 'yokeHi', { back, lift: 0.0095 });
      c.stroke(F, [[0.024, 1.12], [0.024, 1.45]], 0.007, 'mainLine', { lift: 0.0095 });
      buttons(c, F, [-0.012], [1.17, 1.26, 1.35], 0.0165, 'boneLo', { lift: 0.008 });
      letters(c, F, 'GEEZER', { y: 1.413, size: 0.05, width: 0.0105, color: 'cream', lift: 0.0105 });
    });
    collar(c, { gap: 0.6, color: 'mainLo', flare: 0.012, y1: 1.497, lift: 0.024 });
    kerchief(c, { dots: 'own', y: 1.492, h: 0.042 });
    c.on(BONE.PELVIS, () => {
      buttons(c, S, [-0.012], [1.07], 0.0165, 'boneLo', { lift: 0.008 });
      for (const s of [-1, 1]) c.patch(S, [[s * 0.05, 0.91, s * 0.15, 0.91], [s * 0.05, 1.0, s * 0.15, 1.0], [s * 0.047, 1.025, s * 0.153, 1.025]], 'mainMid', { lift: 0.008, thick: 0.01, across: 3, ink: 0.007 });
      c.stroke(S, [[0, 1.05], [0, 0.87]], 0.0075, 'mainLine', { back: true, lift: 0.004 });
    });
    return { trouser: 'cocoa' };
  },

  // Consulting detective: a caped overcoat in large checks, cravat, pipe, brogues.
  deerstalker(c) {
    legs(c, { cloth: 'tweed', mid: 'tweedMid', low: 'tweedLo' });
    sleeves(c, { cuff: 'mainLo' });
    hands(c);
    boots(c, { leather: 'leatherHi', shine: 'tanLo', sole: 'leather', toe: 'leather' });
    const { chest: F, skirt: S } = coat(c, { open: 0.05, hem: 0.85 });
    shirtfront(c, F, { color: 'cream', y0: 1.3, half: 0.05 });
    lapels(c, F, { y0: 1.29, wide: 0.06, depth: 0.045 });
    collar(c, { gap: 0.55, y1: 1.52, flare: 0.012, color: 'mainLo' });
    kerchief(c, { color: 'cream', low: 'creamLo', y: 1.478, h: 0.04 });
    c.stroke(F, [[0.018, 1.12], [0.01, 1.29]], 0.007, 'mainLine', { lift: 0.004, bone: BONE.CHEST });
    c.on(BONE.CHEST, () => buttons(c, F, [-0.008], [1.16, 1.225, 1.29], 0.013, 'leatherHi', { lift: 0.007 }));
    c.on(BONE.PELVIS, () => {
      buttons(c, S, [-0.008], [1.06, 1.0], 0.013, 'leatherHi', { lift: 0.007 });
      for (const s of [-1, 1]) flap(c, S, s * 0.125, 1.0, 0.038, 0.03, BONE.PELVIS);
    });
    // The cape: a swinging back piece and a short piece over each arm.
    const K = new Form([[1.1, 0.27, 0.2, 0.236, 2.3], [1.2, 0.262, 0.196, 0.222, 2.3], [1.32, 0.245, 0.182, 0.196, 2.3], [1.42, 0.2, 0.14, 0.15, 2.2], [1.47, 0.12, 0.1, 0.112, 2.1], [1.495, 0.092, 0.09, 0.096, 2]]);
    cape(c, K, { from: 1.62, y0: 1.11, y1: 1.488, check: 'mainLo' });
    c.both((s) => c.on(BONE.ARM + (s > 0 ? 0 : 2), () => {
      const A = new Form([[1.235, 0.094, 0.098, 0.094], [1.32, 0.092, 0.095], [1.4, 0.08, 0.084], [1.445, 0.058, 0.062], [1.462, 0.03]], { x: -0.235 });
      c.loft([[1.24, 0.074, 0.078], ...A.rings], 'mainMid', { x: 0, to: 'main', seg: 12, base: null, ink: 0.013 });
      for (const a of [-2.7, -1.57, -0.45]) c.grid([1.24, 1.32, 1.4].map((y) => [...A.point(a - 0.07, y, 0.003), ...A.point(a + 0.07, y, 0.003)]), 'mainLo', { ink: false });
      c.band(A, 1.29, 1.301, 0.003, 'mainLo', { seg: 12, ink: false, edge: 0.001, sink: 0 });
    }));
    tails(c, S, { hem: 0.72, wide: 0.15, narrow: 0.142 });
    return { trouser: 'tweed' };
  },

  // The monarch: ermine, gold chain, breeches and stockings, buckled shoes, and a mantle to trip over.
  crown(c) {
    legs(c, { cloth: 'cream', mid: 'creamMid', low: 'white', knee: 'creamMid' });
    c.both((s) => {
      const k = s > 0 ? 0 : 1;
      c.on(BONE.SHIN + k * 2, () => c.band(FORMS.shin, 0.412, 0.44, 0.009, 'brass', { seg: 12, ink: 0.007 }));
      c.on(BONE.FOOT + k, () => c.patch(new Form([[0.02, 0.06, 0.1, 0.06], [0.12, 0.06, 0.1, 0.06]], { x: -0.1 }), [[-0.125, 0.07, -0.075, 0.07], [-0.125, 0.112, -0.075, 0.112]], 'brass', { lift: 0.004, thick: 0.01, ink: 0.006 }));
    });
    sleeves(c, { cuff: null, shirt: null });
    hands(c);
    boots(c, { sole: 'ruby' });
    const { chest: F, skirt: S } = coat(c, { build: 'stout', open: 0.13, hem: 0.87 });
    c.both((s) => c.on(BONE.FORE + (s > 0 ? 0 : 2), () => ermine(c, FORMS.foreArm, 0.895, 0.958, { lift: 0.02, seg: 12, spots: 5 })));
    shirtfront(c, F, { color: 'cream', y0: 1.12, half: 0.07 });
    c.on(BONE.CHEST, () => {
      buttons(c, F, [0], [1.17, 1.23, 1.29], 0.0105, 'brass', { lift: 0.008 });
      for (const s of [-1, 1]) {
        c.stroke(F, [[s * 0.018, 1.11], [s * 0.05, 1.24], [s * 0.072, 1.38]], 0.017, 'brass', { lift: 0.009 });
        for (const y of [1.15, 1.21, 1.27, 1.33]) c.stroke(F, [[s * (0.03 + (y - 1.11) * 0.2), y], [s * (0.09 + (y - 1.11) * 0.16), y + 0.004]], 0.0095, 'brass', { lift: 0.006 });
      }
      // Lace at the throat.
      for (const [y, w, l] of [[1.36, 0.036, 0.024], [1.4, 0.031, 0.021], [1.435, 0.025, 0.018]]) c.patch(F, [[-w, y - 0.03, w, y - 0.03], [-w * 0.6, y + 0.012, w * 0.6, y + 0.012]], 'white', { lift: l, thick: 0.012, across: 4, ink: 0.007 });
    });
    c.on(BONE.PELVIS, () => {
      ermine(c, S, 0.872, 0.918, { lift: 0.014, seg: 20, spots: 11, arc: [0.5, TAU - 0.5] });
    });
    // The ermine collar lies over the shoulders; the mantle hangs from it.
    const K = new Form([[0.62, 0.3, 0.2, 0.33, 2.4], [0.8, 0.275, 0.2, 0.28, 2.4], [1.0, 0.25, 0.2, 0.232, 2.4], [1.2, 0.24, 0.19, 0.206, 2.4], [1.33, 0.235, 0.18, 0.19, 2.3], [1.42, 0.2, 0.145, 0.16, 2.2], [1.47, 0.125, 0.105, 0.12, 2.1], [1.5, 0.1, 0.096, 0.104, 2]]);
    cape(c, K, { from: 1.98, y0: 0.66, y1: 1.44, trim: 'ermine' });
    c.on(BONE.CHEST, () => {
      ermine(c, K, 1.345, 1.492, { lift: 0.012, seg: 18, spots: 13, rows: 2, arc: [0.42, TAU - 0.42] });
      const link = (x, y, l) => [...K.point(K.angle(x, y), y, l), 0.0095];
      c.sweep([link(-0.15, 1.4, 0.022), link(-0.1, 1.34, 0.022), link(-0.045, 1.285, 0.0), link(0, 1.265, -0.004), link(0.045, 1.285, 0.0), link(0.1, 1.34, 0.022), link(0.15, 1.4, 0.022)], 'brass', { seg: 5, steps: 2, ink: 0.008 });
      const p = K.point(0, 1.25, 0.002);
      c.stud(p, [0, 0, 1], 0.027, 'brass', { seg: 8, h: 0.012, ink: 0.008 });
      c.stud([p[0], p[1], p[2] + 0.012], [0, 0, 1], 0.012, 'ruby', { seg: 6, h: 0.007, rim: false });
    });
    return { trouser: 'creamMid' };
  },

  // Builder: high-visibility jacket with pale bands, tool belt, knee pads, tan boots.
  hardhat(c) {
    legs(c, { cloth: 'navy', mid: 'navyMid', low: 'navyLo' });
    c.both((s) => {
      const k = s > 0 ? 0 : 1;
      c.on(BONE.SHIN + k * 2, () => {
        c.sweep([[-0.1, 0.52, 0.052, 0.036, 0.016], [-0.1, 0.49, 0.07, 0.05, 0.02], [-0.1, 0.44, 0.075, 0.05, 0.018], [-0.1, 0.395, 0.066, 0.038, 0.012]], 'boot', { to: 'bootHi', seg: 8, face: [0, 0, 1], ink: 0.01 });
        c.band(FORMS.shin, 0.2, 0.232, 0.006, 'flash', { seg: 12, ink: 0.005 });
      });
    });
    sleeves(c, { cuff: 'mainLo', shirt: null });
    c.both((s) => {
      const k = s > 0 ? 0 : 2;
      reflective(c, FORMS.upperArm, 1.232, BONE.ARM + k, 12);
      reflective(c, FORMS.foreArm, 1.03, BONE.FORE + k, 12);
    });
    hands(c);
    boots(c, { leather: 'tanLo', shine: 'tan', sole: 'soleDark', toe: 'tan', shaft: 0.17 });
    const { chest: F, skirt: S } = coat(c, { build: 'stout', open: 0, hem: 0.935 });
    collar(c, { gap: 0.35, color: 'mainLo', flare: 0.008, y1: 1.508 });
    c.on(BONE.CHEST, () => {
      c.stroke(F, [[0, 1.12], [0, 1.45]], 0.011, 'silverLo', { lift: 0.005 });
      for (const back of [false, true]) for (const s of [-1, 1]) {
        c.stroke(F, [[s * 0.1, 1.2], [s * 0.105, 1.32], [s * 0.112, 1.44]], 0.043, 'flashEdge', { back, lift: 0.005 });
        c.stroke(F, [[s * 0.1, 1.2], [s * 0.105, 1.32], [s * 0.112, 1.44]], 0.026, 'flash', { back, lift: 0.007 });
      }
    });
    reflective(c, F, 1.17, BONE.CHEST, 20, 0.0085);
    c.patch(F, [[-0.074, 1.29, 0.074, 1.29], [-0.074, 1.356, 0.074, 1.356]], 'helmet', { back: true, lift: 0.008, thick: 0.008, across: 4, ink: 0.006, bone: BONE.CHEST });
    letters(c, F, 'BODGIT', { y: 1.323, size: 0.041, width: 0.009, gap: 0.22, color: 'ink', lift: 0.01 });
    belt(c, S, { color: 'tanLo', buckle: 'silver', y: 1.03, h: 0.044, lift: 0.014 });
    c.on(BONE.PELVIS, () => {
      const pouch = (x, back, w, h, color = 'tan') => {
        c.patch(S, [[x - w * 0.86, 1.012 - h, x + w * 0.86, 1.012 - h], [x - w, 1.02 - h * 0.6, x + w, 1.02 - h * 0.6], [x - w, 1.02, x + w, 1.02]], color, { back, lift: 0.036, thick: 0.036, across: 2, ink: 0.01 });
        c.patch(S, [[x - w * 1.05, 0.985, x + w * 1.05, 0.985], [x - w * 1.05, 1.026, x + w * 1.05, 1.026]], 'tanLo', { back, lift: 0.042, thick: 0.01, across: 2, ink: 0.006 });
      };
      pouch(-0.12, false, 0.036, 0.085);
      pouch(0.115, true, 0.042, 0.095);
      pouch(0.02, true, 0.032, 0.07);
      // The hammer in its loop.
      const h = S.point(S.angle(-0.12, 0.97, true), 0.97, 0.03);
      c.sweep([[h[0], 0.8, h[2] - 0.012, 0.013], [h[0], 1.03, h[2], 0.0115]], 'tan', { seg: 6, ink: 0.009 });
      c.sweep([[h[0] - 0.05, 1.05, h[2] + 0.012, 0.0165], [h[0] - 0.02, 1.056, h[2] + 0.004, 0.02], [h[0] + 0.03, 1.056, h[2] - 0.008, 0.0145], [h[0] + 0.062, 1.038, h[2] - 0.018, 0.005]], 'silverLo', { to: 'silver', seg: 6, ink: 0.01 });
    });
    return { trouser: 'navy' };
  },

  // The toff: tail coat with satin lapels, white waistcoat and gloves, striped trousers, spats.
  topper(c) {
    legs(c, { cloth: 'ash', mid: 'ashMid', low: 'ashLo' });
    legStripes(c, 'charcoal', 0.007, [-1.4, -0.85, -0.28, 0.28, 0.85, 1.4]);
    sleeves(c, { cuff: 'mainLo', shirt: 'white' });
    hands(c, { skin: 'glove', low: 'gloveLo' });
    boots(c, { spat: 'glove' });
    c.both((s) => c.on(BONE.FOOT + (s > 0 ? 0 : 1), () => {
      for (const [y, z] of [[0.066, 0.036], [0.09, 0.026]]) c.stud([-0.156, y, z], [-1, 0, 0.1], 0.0075, 'boot', { rim: false });
    }));
    const { chest: F, skirt: S } = coat(c, { skirt: false });
    c.on(BONE.PELVIS, () => c.band(FORMS.seat, 1.0, 1.09, 0.006, 'glove', { seg: 18, mids: 1, arc: [-1.3, 1.3], ink: 0.009 }));
    shirtfront(c, F, { color: 'white', y0: 1.09, half: 0.076, top: 1.465 });
    c.on(BONE.CHEST, () => {
      c.patch(F, [[-0.05, 1.09, 0.05, 1.09], [-0.056, 1.2, 0.056, 1.2], [-0.066, 1.29, -0.01, 1.235]].map((r, i) => (i === 2 ? [-0.062, 1.27, 0.062, 1.27] : r)), 'gloveLo', { lift: 0.0065, across: 4 });
      buttons(c, F, [0], [1.13, 1.18, 1.23], 0.009, 'pearl', { lift: 0.009 });
      buttons(c, F, [0], [1.33, 1.385], 0.0065, 'brass', { lift: 0.006 });
      c.band(F, 1.052, 1.078, 0.01, 'mainMid', { seg: 20, arc: [0.55, TAU - 0.55], ink: 0.009 });
    });
    lapels(c, F, { y0: 1.09, x0: 0.036, wide: 0.07, depth: 0.045, color: 'charcoal', notch: false });
    shirtCollar(c, 'white');
    collar(c, { gap: 0.85, color: 'charcoal' });
    // White bow tie and a flower.
    c.on(BONE.CHEST, () => {
      const z = F.point(0, 1.455, 0.02)[2];
      for (const s of [-1, 1]) c.sweep([[s * 0.004, 1.468, z, 0.009, 0.009], [s * 0.026, 1.47, z + 0.004, 0.019, 0.009], [s * 0.048, 1.47, z - 0.004, 0.024, 0.009]], 'white', { seg: 7, face: [0, 0, 1], ink: 0.008 });
      c.orb([0, 1.468, z + 0.004], [0.011, 0.013, 0.01], 'white', { seg: 6, ink: 0.007 });
      const p = F.point(F.angle(0.112, 1.375), 1.375, 0.02);
      for (let i = 0; i < 5; i++) c.orb([p[0] + Math.sin((i / 5) * TAU) * 0.014, p[1] + Math.cos((i / 5) * TAU) * 0.014, p[2]], [0.0125, 0.0125, 0.008], 'petal', { seg: 5, ink: 0.007 });
      c.orb([p[0], p[1], p[2] + 0.006], 0.008, 'brass', { seg: 5, ink: false });
    });
    backSeams(c, F, { belt: false });
    c.on(BONE.CHEST, () => {
      for (const s of [-1, 1]) c.stroke(F, [[s * 0.075, 1.09], [s * 0.1, 1.25], [s * 0.125, 1.4]], 0.0075, 'mainLine', { back: true, lift: 0.004 });
    });
    tails(c, S, { hem: 0.55, top: 1.1, wide: 0.15, narrow: 0.07, gap: 0.006, point: 0.03 });
    c.on(BONE.PELVIS, () => buttons(c, S, [-0.05, 0.05], [1.075], 0.013, 'brass', { back: true, lift: 0.016 }));
    return { trouser: 'ash' };
  },

  // The lad: track top with double stripes and a number, hood, track bottoms, white trainers.
  bucket(c) {
    legs(c, { cloth: 'navy', mid: 'navyMid', low: 'navyLo' });
    legStripes(c, 'white', 0.0085, [-0.17, 0.17]);
    sleeves(c, { cuff: 'mainLo', shirt: null });
    sleeveStripes(c, 'white', 0.009, [-0.24, 0.24]);
    c.both((s) => c.on(BONE.JOINT + (s > 0 ? 3 : 5), () => {
      for (const z of [-0.0165, 0.0165]) c.sweep([[-0.16, 1.455, z, 0.009, 0.004], [-0.21, 1.4685, z, 0.009, 0.004], [-0.262, 1.4555, z, 0.009, 0.004], [-0.2965, 1.412, z, 0.009, 0.004], [-0.3, 1.38, z, 0.009, 0.004]], 'white', { seg: 4, face: [-0.5, 1, 0], ink: false });
    }));
    hands(c);
    boots(c, { leather: 'white', shine: 'white', sole: 'rubber', toe: 'cream' });
    c.both((s) => c.on(BONE.FOOT + (s > 0 ? 0 : 1), () => {
      const B = new Form([[0.03, 0.066, 0.1, 0.07, 2.5], [0.1, 0.057, 0.09, 0.065, 2.5]], { x: -0.1, z: 0.05 });
      for (const y of [0.025, 0.05]) c.patch(B, [[-0.18, 0, -0.18, 0], [-0.18, 0, -0.18, 0]].map((_, i) => [-0.157 - 0, 0.04 + i * 0.045, -0.15, 0.04 + i * 0.045]), 'own', { lift: 0.006 + y * 0 });
    }));
    const { chest: F, skirt: S } = coat(c, { build: 'trim', open: 0, hem: 0.94 });
    c.on(BONE.PELVIS, () => c.band(S, 0.935, 0.985, 0.008, 'mainLo', { seg: 20, ink: 0.009 }));
    collar(c, { gap: 0.12, color: 'main', y1: 1.52, flare: 0.006 });
    c.on(BONE.CHEST, () => {
      c.stroke(F, [[0, 1.12], [0, 1.45]], 0.013, 'silverLo', { lift: 0.005 });
      c.patch(F, [[-0.008, 1.37, 0.008, 1.37], [-0.006, 1.4, 0.006, 1.4]], 'silver', { lift: 0.014, thick: 0.01, ink: 0.006 });
      letters(c, F, '10', { y: 1.265, size: 0.17, width: 0.034, gap: 0.24 });
      // Badge.
      c.button(F, 0.1, 1.36, 0.022, 'white', { lift: 0.005, seg: 9, h: 0.003 });
      // The hood, down.
      c.loft([[1.355, 0.02, 0.01, 0.012, 2.2, -0.15], [1.375, 0.1, 0.03, 0.036, 2.2, -0.15], [1.42, 0.142, 0.055, 0.062, 2.3, -0.138], [1.468, 0.142, 0.07, 0.066, 2.3, -0.105], [1.505, 0.118, 0.07, 0.05, 2.2, -0.08], [1.512, 0.1, 0.055, 0.036, 2.2, -0.08]], 'mainMid', { to: 'main', seg: 14, top: 'flat' });
    });
    for (const s of [-1, 1]) c.stroke(S, [[s * 0.085, 1.01], [s * 0.13, 1.07]], 0.009, 'mainLine', { lift: 0.004, bone: BONE.PELVIS });
    return { trouser: 'navy' };
  },
};

/** A pale reflective band with a yellow edge, as worn on building sites. */
function reflective(c, F, y, bone, seg, lift = 0.005) {
  c.band(F, y - 0.027, y + 0.027, lift, 'flashEdge', { seg, bone, ink: 0.005 });
  c.band(F, y - 0.015, y + 0.015, lift + 0.003, 'flash', { seg, bone, ink: false });
}

/** White fur with black tails. */
function ermine(c, F, y0, y1, { lift, seg, spots, rows = 1, arc }) {
  c.band(F, y0, y1, lift, 'ermine', { to: 'white', seg, arc, mids: rows, flare: (k) => 0.012 * Math.sin(PI * k), ink: 0.011 });
  const [a0, a1] = arc || [0, TAU];
  for (let r = 0; r < rows; r++) {
    for (let i = 0; i < spots; i++) {
      const a = a0 + ((i + 0.5 + (r % 2) * 0.5) / (spots + (rows > 1 ? 0.5 : 0))) * (a1 - a0);
      const y = y0 + (y1 - y0) * (rows === 1 ? 0.56 : 0.3 + r * 0.42);
      const w = 0.006 / F.at(y)[1];
      const l = lift + 0.0135;
      c.grid([[...F.point(a - w * 1.3, y - 0.011, l), ...F.point(a + w * 1.3, y - 0.011, l)], [...F.point(a - w * 0.5, y + 0.011, l), ...F.point(a + w * 0.5, y + 0.011, l)]], 'ink', { ink: false });
    }
  }
}

/** A cape on its own bone: open at the front from angle `from`, dark inside, with a wavy lower edge. */
function cape(c, K, { from, y0, y1, check = null, trim = null }) {
  const n = c.sides(14);
  const ys = [y0, ...K.rings.map((r) => r[0]).filter((y) => y > y0 + 0.03 && y < y1 - 0.02), y1];
  const at = (i) => from + (i / n) * (TAU - 2 * from);
  const wave = (a, y) => 0.014 * Math.cos(a * 7) * Math.min(1, (y1 - y) / (y1 - y0));
  const rows = ys.map((y) => {
    const row = [];
    for (let i = 0; i <= n; i++) row.push(...K.point(at(i), y, wave(at(i), y)));
    for (let i = n; i >= 0; i--) row.push(...K.point(at(i), y, wave(at(i), y) - 0.012));
    return row;
  });
  const bright = [...Array(n + 1).fill(1), ...Array(n + 1).fill(0.42)];
  c.on(BONE.CAPE, () => {
    c.grid(rows, 'mainMid', { to: 'main', closed: true, base: 'flat', bright, ink: 0.014 });
    if (check) {
      const line = (pts, w) => c.grid([pts.map(([a, y]) => K.point(a - w[0], y - w[1], wave(a, y) + 0.004)).flat(), pts.map(([a, y]) => K.point(a + w[0], y + w[1], wave(a, y) + 0.004)).flat()].map((r) => r), check, { ink: false, up: [0, 0, -1], flip: w[0] > 0 });
      for (let i = 2; i <= n - 2; i += 2) line(ys.map((y) => [at(i), y]), [0.028, 0]);
      for (const y of [y0 + 0.055, y0 + 0.15, y0 + 0.245]) line(Array.from({ length: n + 1 }, (_, i) => [at(i), y]), [0, 0.0055]);
    }
    if (trim) ermine(c, K, y0 - 0.006, y0 + 0.062, { lift: 0.012, seg: 18, spots: 9, arc: [from - 0.02, TAU - from + 0.02] });
  });
}
