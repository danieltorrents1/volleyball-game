// The wardrobe: one set of clothes per look. In every one the big garment on top is the player's colour, front, back
// and sleeves, so that you can tell who is who from any side; everything else is a neutral that suits all ten colours.
// All brands are invented: NORF makes puffers, TWO BOB makes tracksuits, with two stripes and never three.
import { BONE, FORMS, hands, joggers, sleeves, trainers } from './doll.js';
import { Form } from './tailor.js';

const PI = Math.PI;
const TAU = PI * 2;

/** Looks that are stout. Everybody else is trim. */
export const STOUT = new Set(['nan', 'gaffer']);
/** Bodies without clothes. The thickest coat stands 3.5 cm off the chest and 2 cm off the arms, and armour is fitted over that. */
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
function coat(c, { build = 'trim', cloth = 'main', low = 'mainMid', hem = 0.88, open = 0.06, lining = 'lining', skirt = true, body = true } = {}) {
  const chest = new Form(BUILD[build]);
  const rings = SKIRT[build].map((r) => [...r]);
  if (hem !== 0.88) rings[0][0] = hem;
  const tail = new Form(rings);
  if (body) c.loft(chest, low, { to: cloth, seg: 20, bone: BONE.CHEST, wear: [1.5, 0.17], hush: (x, y) => (y < 1.11 ? 1 : 0), tint: (x, y) => (y > 1.45 ? 0.82 : 1) });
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

/** The upper lines of a Form, all of it wider by d. */
const wider = (form, d) => new Form(form.rings.map(([y, w, f, b, n, z, x]) => [y, w + d, f + d, b + d, n, z, x]));

/** Heights of the seams of a quilted piece. */
const seams = (y0, y1, n) => Array.from({ length: n + 1 }, (_, i) => y0 + ((y1 - y0) * i) / n);

/**
 * A down jacket: baffles that swell between seams, on the chest, the hips and the arms.
 *   yoke     colour of the shoulders and the upper arms, or null         cropped   ends above the waist
 *   arms     quilted sleeves, or not                                     zip       colour of the zip
 */
function puffer(c, { build = 'trim', yoke = null, yokeHi = yoke, cropped = false, arms = true, cloth = 'main', low = 'mainSoft', zip = 'silver', hem = 0.925, collarTop = 1.538, gap = 0.5, rows = 4 } = {}) {
  const chest = new Form(BUILD[build].map(([y, w, f, b, n]) => (y < 1.06 ? [y, w + 0.018, f + 0.014, b + 0.014, n] : [y, w, f, b, n])));
  const skirt = new Form(SKIRT[build]);
  const split = 1.342;
  const fat = (y) => (y > 1.45 ? [0.002, 0.022] : y > 1.4 ? [0.004, 0.025] : y > 1.3 ? [0.006, 0.031] : [0.007, 0.034]);
  const wear = [1.5, 0.17];
  const start = cropped ? 1.108 : 1.048;
  const low5 = seams(start, split, cropped ? 3 : rows);
  const top = [split, 1.402, 1.452];
  c.on(BONE.CHEST, () => {
    c.quilt(chest, yoke ? low5 : [...low5, ...top.slice(1)], fat, low, { to: cloth, wear, seg: 22, base: cropped ? 'flat' : 'round' });
    if (yoke) c.quilt(chest, top, fat, yoke, { to: yokeHi, wear, seg: 22, ink: 0.014 });
    c.loft([[1.445, 0.172, 0.106, 0.118, 2.2], [1.478, 0.112, 0.092, 0.1, 2.1], [1.49, 0.09, 0.08, 0.088, 2]], yoke ? yokeHi : cloth, { seg: 18, base: null, ink: 0.012 });
  });
  if (!cropped) c.on(BONE.PELVIS, () => {
    c.quilt(skirt, seams(hem + 0.02, 1.062, hem < 0.9 ? 3 : 2), [0.01, 0.027], low, { to: cloth, wear: [1.14, 0.17], seg: 22, base: null, top: null });
    c.band(skirt, hem, hem + 0.026, 0.016, 'mainLo', { seg: 20, ink: 0.012 });
    c.loft([[1.06, 0.172, 0.138, 0.138, 2.4], [1.11, 0.158, 0.128, 0.124, 2.4], [1.13, 0.13, 0.1, 0.1, 2.3]], low, { seg: 14, base: null, ink: false });
  });
  // The collar: two fat rolls, low enough at the front to show the throat.
  c.on(BONE.CHEST, () => {
    c.quilt(NECK, [1.452, 1.497, collarTop], (y) => (y > 1.49 ? [0.016, 0.036] : [0.012, 0.034]), yoke || low, { to: yoke ? yokeHi : cloth, arc: [gap, TAU - gap], seg: 16, ink: 0.012, dip: (a, y) => (y > 1.49 ? -0.02 * Math.max(0, Math.cos(a)) : 0) });
    for (const s of [-1, 1]) c.sweep([[...NECK.point(s * gap, 1.456, 0.016), 0.019], [...NECK.point(s * gap, 1.494, 0.016), 0.018], [...NECK.point(s * gap, collarTop - 0.022, 0.018), 0.017]], yoke || low, { to: yoke ? yokeHi : cloth, seg: 6, ink: 0.01 });
    // The zip.
    const F = wider(chest, 0.0);
    const at = (y) => F.point(0, y, 0.0285);
    c.sweep([[...at(start + 0.004), 0.011, 0.008], [...at(1.15), 0.011, 0.008], [...at(1.25), 0.011, 0.008], [...at(1.35), 0.011, 0.008], [...F.point(0, 1.43, 0.022), 0.011, 0.008]], yoke ? 'downHi' : 'mainLo', { seg: 6, face: [0, 0, 1], ink: 0.006 });
    c.stroke(wider(chest, 0.028), [[0, start + 0.004], [0, 1.33]], 0.0075, zip, { lift: 0.0095 });
    c.stroke(wider(chest, 0.028), [[0, 1.33], [0, 1.425]], 0.0075, zip, { lift: 0.0085 });
    c.patch(wider(chest, 0.033), [[-0.007, 1.375, 0.007, 1.375], [-0.005, 1.41, 0.005, 1.41]], zip, { lift: 0.009, thick: 0.008, ink: 0.006 });
  });
  if (arms) puffySleeves(c, { cloth, low, yoke, yokeHi });
  return { chest: wider(chest, 0.028), skirt: wider(skirt, 0.026), bare: chest };
}

/** Quilted sleeves: rolls on both halves of the arm. The upper ones can be in the colour of a yoke. */
function puffySleeves(c, { cloth = 'main', low = 'mainSoft', yoke = null, yokeHi = yoke, cuff = 'mainLo', fat = [-0.001, 0.02] } = {}) {
  const { upperArm: U, foreArm: L } = FORMS;
  c.both((side) => {
    const k = side > 0 ? 0 : 2;
    c.on(BONE.ARM + k, () => {
      const wear = [1.43, 0.072];
      if (yoke) {
        c.quilt(U, [1.148, 1.226, 1.304], fat, low, { to: cloth, wear, seg: 12 });
        c.quilt(U, [1.304, 1.405], fat, yoke, { to: yokeHi, wear, seg: 12 });
      } else c.quilt(U, [1.148, 1.23, 1.315, 1.405], fat, low, { to: cloth, wear, seg: 12 });
    });
    c.orb([-0.226, 1.404, 0], [0.087, 0.078, 0.091], yoke || cloth, { to: yoke ? yokeHi : cloth, seg: 13, bone: BONE.JOINT + 3 + k });
    c.orb([-0.235, 1.14, -0.002], [0.069, 0.052, 0.073], low, { seg: 11, bone: BONE.JOINT + 4 + k, ink: 0.011 });
    c.on(BONE.FORE + k, () => {
      c.quilt(L, [0.918, 0.988, 1.06, 1.13], fat, low, { to: cloth, wear: [1.14, 0.06], seg: 12, base: 'flat' });
      c.loft([[0.893, 0.05], [0.9, 0.0585], [0.919, 0.0585], [0.926, 0.05]], cuff, { x: -0.235, seg: 12, base: 'flat', ink: 0.009 });
    });
  });
}

/** Plain sleeves with a ribbed cuff. */
function cuffed(c, { cuff = 'mainLo', cloth = 'main', low = 'mainMid', deep = 0.045, pad = 1, tubes = true } = {}) {
  sleeves(c, { cloth, low, cuff, shirt: null, deep, pad, tubes });
}

/**
 * The part of a long coat below the hips. Each half hangs round a thigh and goes where it goes, so that no leg
 * ever pokes through; standing still, the two make one skirt that opens at the front and the back.
 */
function longTail(c, { hem = 0.74, stout = false, quilted = false, cloth = 'main', low = 'mainMid', trim = null, wide = 0, lap = 0.012 } = {}) {
  const f = (stout ? 0.158 : 0.146) + wide;
  const b = 0.154 + wide;
  const w = (stout ? 0.112 : 0.108) + wide * 0.5 + lap * 0.5;
  const T = new Form([[hem, w + 0.004, f + 0.004, b + 0.006, 3.5], [0.8, w, f, b, 3.5], [0.87, w - 0.004, f - 0.01, b - 0.01, 3.4], [0.93, w - 0.026, f - 0.04, b - 0.036, 2.5]], { x: -w + lap });
  c.both((side) => c.on(BONE.THIGH + (side > 0 ? 0 : 2), () => {
    if (quilted) c.quilt(T, seams(hem, 0.93, 3), [-0.002, 0.018], low, { to: cloth, seg: 18, base: null, top: null, wear: [0.93, 0.13] });
    else c.loft(T, low, { to: cloth, seg: 18, base: null, top: null, wear: [0.93, 0.13] });
    if (trim) fleece(c, T, hem - 0.008, hem + 0.05, { lift: 0.012, seg: 16 });
    else c.band(T, hem - 0.004, hem + 0.016, 0.006, 'mainLo', { seg: 18, ink: 0.01 });
  }));
  return T;
}

/** Woolly edging. */
function fleece(c, F, y0, y1, { lift = 0.014, seg = 18, arc, bone, low = 'creamLo', color = 'cream' } = {}) {
  c.band(F, y0, y1, lift, low, { to: color, seg, arc, bone, mids: 1, edge: 0.008, ink: 0.012, flare: (k, a) => 0.01 * Math.sin(PI * k) + 0.004 * Math.sin(a * 11 + k * 5) });
}

/** A dark patch with the word NORF beside three towers of rising height. x, y: its middle; size: height of the letters. */
function norf(c, F, x, y, size, { back = false, lift = 0.009, bone = BONE.CHEST, patch = 'ink', color = 'white' } = {}) {
  const dir = back ? -1 : 1;
  const w = size * 2.75;
  if (patch) c.patch(F, [[x - w, y - size * 0.95, x + w, y - size * 0.95], [x - w, y + size * 0.95, x + w, y + size * 0.95]], patch, { back, lift, thick: 0.007, across: 2, ink: 0.004, bone });
  [0.55, 0.85, 1.15].forEach((h, i) => {
    const u = x - dir * size * (2.2 - i * 0.42);
    c.stroke(F, [[u, y - size * 0.5], [u, y + size * (h - 0.5)]], size * 0.27, i === 2 ? 'own' : color, { back, lift: lift + 0.002, bone });
  });
  letters(c, F, 'NORF', { x: x + dir * size * 0.72, y, size, width: size * 0.23, gap: 0.2, back, lift: lift + 0.002, color, bone });
}

/** A short open zip pocket on the hip. */
function pockets(c, F, { x = 0.115, y0 = 0.985, y1 = 1.045, bone = BONE.PELVIS, color = 'mainLine', lift = 0.004 } = {}) {
  for (const s of [-1, 1]) c.stroke(F, [[s * (x + 0.02), y0], [s * x, y1]], 0.009, color, { lift, bone });
}

/** Tracksuit top: body, ribbed hem, zip. */
function trackTop(c, { hem = 0.935, zipTop = 1.45, zip = 'silver', cloth = 'main', low = 'mainMid', rib = 'mainLo' } = {}) {
  const made = coat(c, { open: 0, hem, cloth, low });
  c.band(made.skirt, hem - 0.004, hem + 0.044, 0.007, rib, { seg: 20, bone: BONE.PELVIS, ink: 0.01 });
  c.stroke(made.chest, [[0, 1.12], [0, zipTop]], 0.016, 'mainLine', { lift: 0.004, bone: BONE.CHEST });
  c.stroke(made.chest, [[0, 1.12], [0, zipTop]], 0.007, zip, { lift: 0.006, bone: BONE.CHEST });
  c.stroke(made.skirt, [[0, 0.985], [0, 1.09]], 0.007, zip, { lift: 0.005, bone: BONE.PELVIS });
  pockets(c, made.skirt);
  return made;
}

/** The two stripes of TWO BOB, over the shoulder and down the sleeve. */
function twoStripes(c, color, width = 0.011, ats = [-0.24, 0.24]) {
  sleeveStripes(c, color, width, ats);
  c.both((s) => c.on(BONE.JOINT + (s > 0 ? 3 : 5), () => {
    for (const z of [-0.0165, 0.0165]) c.sweep([[-0.16, 1.455, z, 0.0095, 0.004], [-0.21, 1.4685, z, 0.0095, 0.004], [-0.262, 1.4555, z, 0.0095, 0.004], [-0.2965, 1.412, z, 0.0095, 0.004], [-0.3, 1.38, z, 0.0095, 0.004]], color, { seg: 4, face: [-0.5, 1, 0], ink: false });
  }));
}

/** A row of zigzag along [x, y] points: strokes with sharp corners. */
const zag = (c, F, pts, w, color, o) => c.stroke(F, pts, w, color, o);

/** A zigzag band round a limb. */
function limbZag(c, F, y, h, color, lift = 0.006, n = 12) {
  const row = (d) => Array.from({ length: n + 1 }, (_, i) => F.point((i / n) * TAU, y + d + (i % 2 ? 0.016 : -0.016), lift)).flat();
  c.grid([row(-h / 2), row(h / 2)], color, { ink: false });
}

/** A pale strip that throws light back, with a yellow edge. */
function reflective(c, F, y, bone, seg, lift = 0.006, h = 0.026) {
  c.band(F, y - h, y + h, lift, 'flashEdge', { seg, bone, ink: 0.005 });
  const n = c.sides(seg);
  c.grid([-0.52, 0.52].map((k) => Array.from({ length: n }, (_, i) => F.point((i / n) * TAU, y + h * k, lift + 0.003)).flat()), 'flash', { closed: true, bone, ink: false, glow: 0.25 });
}

/** A gold chain that lies on the chest, with a pendant that swings. */
function chain(c, F, { y = 1.352, r = 0.0105 } = {}) {
  const p = (x, v, l = 0.014) => [...F.point(F.angle(x, v), v, l), r];
  const half = [p(0, y, 0.016), p(0.034, y + 0.02), p(0.066, y + 0.068), p(0.084, y + 0.11, 0.012)];
  const all = [...half.slice(1).reverse().map(([x, ...q]) => [-x, ...q]), ...half];
  c.sweep(all, 'brass', { to: 'brassHi', steps: 3, seg: 5, ink: 0.009, bone: BONE.CHEST });
  // Three towers on a plate.
  c.on(BONE.TIE, () => {
    const z = F.point(0, y - 0.04, 0.02)[2];
    c.sweep([[0, y - 0.004, z, 0.008], [0, y - 0.018, z + 0.003, 0.008]], 'brassHi', { seg: 5, ink: 0.007 });
    c.group([0, y - 0.05, z], [-0.08, 0, 0], () => {
      c.box(0.07, 0.062, 0.012, 'brass', { to: 'brassHi', ink: 0.01, bevel: 0.004 });
      [0.022, 0.032, 0.044].forEach((h, i) => c.box(0.012, h, 0.008, 'ownLo', { p: [(i - 1) * 0.018, -0.026 + h / 2, 0.008], ink: false, bevel: 0 }));
    });
  });
}

/** A collar standing round the neck, open at the front by `gap` radians each side. */
function collar(c, { y0 = 1.445, y1 = 1.503, lift = 0.016, gap = 0.55, color = 'mainLo', to, flare = 0, dip = 0 } = {}) {
  c.band(NECK, y0, y1, lift, color, { to, arc: [gap, TAU - gap], seg: 14, mids: 1, ink: 0.01, bone: BONE.CHEST, flare: () => flare, edge: 0.006, dip: (a) => dip * Math.max(0, Math.cos(a)) });
}

/** Pocket flaps on the hips or the breast. */
function flap(c, F, x, y, w, h, bone, { color = 'mainLo', button = null, tilt = 0 } = {}) {
  c.patch(F, [[x - w, y - h - tilt, x + w, y - h + tilt], [x - w * 1.04, y - tilt, x + w * 1.04, y + tilt]], color, { lift: 0.008, thick: 0.01, across: 2, ink: 0.006, bone });
  if (button) c.on(bone, () => c.button(F, x, y - h * 0.62, 0.008, button, { lift: 0.01 }));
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

/** The alphabet of backs and badges, painted with a broad brush: lines in a box one unit high. */
const GLYPHS = {
  A: [0.54, [[0, 0], [0.27, 1], [0.54, 0]], [[0.1, 0.34], [0.44, 0.34]]],
  B: [0.5, [[0, 0], [0, 1], [0.36, 0.96], [0.44, 0.76], [0.3, 0.55], [0.02, 0.52]], [[0.3, 0.54], [0.5, 0.34], [0.42, 0.06], [0, 0]]],
  C: [0.52, [[0.52, 0.84], [0.28, 1], [0.04, 0.78], [0, 0.42], [0.12, 0.1], [0.32, 0], [0.52, 0.14]]],
  D: [0.52, [[0, 0], [0, 1], [0.36, 0.86], [0.52, 0.5], [0.36, 0.13], [0, 0]]],
  E: [0.42, [[0.42, 1], [0, 1], [0, 0], [0.42, 0]], [[0, 0.52], [0.34, 0.52]]],
  F: [0.42, [[0.42, 1], [0, 1], [0, 0]], [[0, 0.52], [0.34, 0.52]]],
  G: [0.56, [[0.54, 0.84], [0.28, 1], [0.04, 0.78], [0, 0.42], [0.12, 0.08], [0.34, 0], [0.56, 0.16], [0.56, 0.46], [0.32, 0.46]]],
  H: [0.5, [[0, 0], [0, 1]], [[0.5, 0], [0.5, 1]], [[0, 0.5], [0.5, 0.5]]],
  I: [0.16, [[0.08, 0], [0.08, 1]]],
  K: [0.5, [[0, 0], [0, 1]], [[0.48, 1], [0.04, 0.46], [0.5, 0]]],
  L: [0.42, [[0, 1], [0, 0], [0.42, 0]]],
  M: [0.66, [[0, 0], [0, 1], [0.33, 0.36], [0.66, 1], [0.66, 0]]],
  N: [0.54, [[0, 0], [0, 1], [0.54, 0], [0.54, 1]]],
  O: [0.62, [[0.31, 1], [0.05, 0.8], [0, 0.45], [0.1, 0.12], [0.32, 0], [0.54, 0.14], [0.62, 0.5], [0.55, 0.84], [0.31, 1]]],
  P: [0.48, [[0, 0], [0, 1], [0.38, 0.94], [0.46, 0.72], [0.36, 0.5], [0.02, 0.46]]],
  R: [0.5, [[0, 0], [0, 1], [0.38, 0.94], [0.46, 0.72], [0.3, 0.5], [0.02, 0.48]], [[0.24, 0.48], [0.5, 0]]],
  S: [0.48, [[0.46, 0.88], [0.24, 1], [0.03, 0.8], [0.1, 0.57], [0.4, 0.43], [0.47, 0.18], [0.24, 0], [0, 0.13]]],
  T: [0.52, [[0, 1], [0.52, 1]], [[0.26, 1], [0.26, 0]]],
  U: [0.54, [[0, 1], [0.02, 0.26], [0.27, 0], [0.52, 0.26], [0.54, 1]]],
  V: [0.54, [[0, 1], [0.27, 0], [0.54, 1]]],
  W: [0.76, [[0, 1], [0.18, 0], [0.38, 0.7], [0.58, 0], [0.76, 1]]],
  X: [0.52, [[0, 0], [0.52, 1]], [[0, 1], [0.52, 0]]],
  Y: [0.54, [[0, 1], [0.27, 0.5], [0.54, 1]], [[0.27, 0.5], [0.27, 0]]],
  Z: [0.48, [[0, 1], [0.48, 1], [0, 0], [0.48, 0]]],
  0: [0.58, [[0.29, 1], [0.04, 0.78], [0, 0.45], [0.09, 0.12], [0.29, 0], [0.5, 0.14], [0.58, 0.5], [0.52, 0.82], [0.29, 1]]],
  1: [0.36, [[0.02, 0.74], [0.24, 1], [0.24, 0]]],
  2: [0.5, [[0.02, 0.78], [0.22, 1], [0.46, 0.82], [0.42, 0.54], [0, 0], [0.5, 0]]],
  3: [0.48, [[0.03, 0.86], [0.24, 1], [0.44, 0.8], [0.18, 0.54], [0.46, 0.3], [0.26, 0], [0, 0.13]]],
  '!': [0.16, [[0.08, 0.36], [0.08, 1]], [[0.08, 0], [0.08, 0.12]]],
  ' ': [0.2],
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

/** Each look dresses the whole body from the neck down, and names the cloth that shows at a cut. */
export const OUTFITS = {
  // The poster boy: boxy puffer with a black yoke, joggers, bubbly trainers.
  bally(c) {
    joggers(c);
    legStripe(c, 'jogLo');
    const { chest: F } = puffer(c, { yoke: 'down', yokeHi: 'downHi' });
    hands(c);
    trainers(c);
    norf(c, F, 0.098, 1.372, 0.021);
    norf(c, F, -0.108, 1.372, 0.021, { back: true });
    return { trouser: 'jog' };
  },

  // Matching tracksuit, legs a shade darker, two cream stripes everywhere.
  hood(c) {
    joggers(c, { cloth: 'mainLeg', mid: 'mainLeg', low: 'mainLegLo', cuff: 'mainLo' });
    legStripes(c, 'print', 0.0105, [-0.19, 0.19]);
    cuffed(c);
    twoStripes(c, 'print');
    hands(c);
    trainers(c, { upper: 'knit', shine: 'knitHi', guard: 'knitLo', flash: 'cream', lace: 'cream' });
    const { chest: F } = trackTop(c);
    collar(c, { y0: 1.44, y1: 1.488, lift: 0.028, gap: 0.45, color: 'mainMid', to: 'main', flare: 0.006 });
    for (const s of [-1, 1]) c.stroke(F, [[s * 0.075, 1.12], [s * 0.1, 1.25], [s * 0.13, 1.42]], 0.007, 'mainLine', { back: true, lift: 0.004, bone: BONE.CHEST });
    letters(c, F, 'TWO BOB', { y: 1.295, size: 0.056, width: 0.0145, gap: 0.24, color: 'print', lift: 0.0075 });
    letters(c, F, 'TWO BOB', { x: 0.116, y: 1.345, size: 0.0165, width: 0.0046, back: false, color: 'print', lift: 0.0105 });
    return { trouser: 'mainLegLo' };
  },

  // Retro track top with a big collar open over a white tee, cross-body bag.
  cap(c) {
    joggers(c, { cloth: 'navy', mid: 'navyMid', low: 'navyLo', cuff: null });
    legStripes(c, 'white', 0.0105, [-0.19, 0.19]);
    cuffed(c, { cuff: 'navyLo' });
    twoStripes(c, 'print', 0.013, [-0.27, 0.27]);
    hands(c);
    trainers(c, { upper: 'shoe', guard: 'marl', flash: 'own' });
    const { chest: F, skirt: S } = trackTop(c, { rib: 'navyLo', zipTop: 1.33 });
    tee(c, F, { y0: 1.315, half: 0.056 });
    openCollar(c, F, { y0: 1.315, color: 'navyLo', to: 'navy' });
    // A panel across the shoulders, with a stripe under it.
    c.stroke(F, [[-0.165, 1.352], [0, 1.325], [0.165, 1.352]], 0.012, 'print', { back: true, lift: 0.005, bone: BONE.CHEST });
    c.stroke(F, [[-0.168, 1.33], [0, 1.303], [0.168, 1.33]], 0.007, 'print', { back: true, lift: 0.005, bone: BONE.CHEST });
    bag(c, F, S);
    return { trouser: 'navy' };
  },

  // Quilted gilet over a hoodie dyed to match, its grey hood hanging out, gloves.
  beanie(c) {
    joggers(c, { cloth: 'marl', mid: 'marl', low: 'marlLo', cuff: 'marlLo' });
    cuffed(c, { cuff: 'marlLo', cloth: 'mainMid', low: 'mainMid', pad: 1.02 });
    c.both((s) => {
      const k = s > 0 ? 0 : 2;
      c.band(FORMS.upperArm, 1.215, 1.268, 0.0045, 'main', { seg: 12, bone: BONE.ARM + k, ink: 0.004 });
      // The bound armhole of the gilet.
      c.on(BONE.CHEST, () => c.sweep(Array.from({ length: 13 }, (_, i) => {
        const a = (i / 12) * TAU;
        return [-0.186 - 0.012 * Math.cos(a), 1.394 + Math.cos(a) * 0.083, Math.sin(a) * 0.088, 0.015];
      }), 'mainLo', { seg: 6, base: null, top: null, ink: 0.01 }));
    });
    hands(c, { skin: 'knit', low: 'knitLo', palm: 'knitHi', palmLo: 'knit' });
    trainers(c, { upper: 'marlHi', shine: 'white', guard: 'marlLo', flash: 'own' });
    const { chest: F } = puffer(c, { arms: false, zip: 'white', gap: 0.62, collarTop: 1.522 });
    // The hood of the hoodie lies on the back.
    c.on(BONE.CHEST, () => c.loft([[1.365, 0.03, 0.012, 0.012, 2.2, -0.16], [1.385, 0.09, 0.022, 0.028, 2.2, -0.154], [1.42, 0.126, 0.04, 0.044, 2.3, -0.142], [1.46, 0.13, 0.056, 0.054, 2.3, -0.122], [1.505, 0.116, 0.06, 0.046, 2.2, -0.098], [1.522, 0.092, 0.05, 0.03, 2.2, -0.092]], 'marlLo', { to: 'marlHi', seg: 14, top: 'flat' }));
    norf(c, F, 0.1, 1.372, 0.02);
    return { trouser: 'marl', sleeve: 'mainLo' };
  },

  // Nineties shell suit: rustling panels in zigzags of own colour, white and dark.
  bucket(c) {
    joggers(c, { cloth: 'mainLeg', mid: 'mainLeg', low: 'mainLegLo', cuff: 'navyLo' });
    puffySleeves(c, { fat: [0.006, 0.012], cloth: 'main', low: 'mainMid', cuff: 'navyLo' });
    const { chest: F, skirt: S } = trackTop(c, { rib: 'navyLo', zip: 'white' });
    hands(c);
    trainers(c, { upper: 'white', guard: 'navy', flash: 'own' });
    collar(c, { y0: 1.44, y1: 1.516, lift: 0.024, gap: 0.42, color: 'navyLo', to: 'navy', flare: 0.008 });
    // Three teeth across the chest, and again across the back.
    const teeth = (y, h, n, x) => Array.from({ length: n * 2 + 1 }, (_, i) => [-x + (i / (n * 2)) * 2 * x, y + (i % 2 ? h : -h)]);
    for (const back of [false, true]) {
      zag(c, F, teeth(1.318, 0.03, 3, 0.172), 0.052, 'print', { back, lift: 0.006, bone: BONE.CHEST });
      zag(c, F, teeth(1.285, 0.03, 3, 0.172), 0.022, 'navyLo', { back, lift: 0.0085, bone: BONE.CHEST });
      zag(c, F, teeth(1.19, 0.026, 3, 0.155), 0.016, 'mainLo', { back, lift: 0.006, bone: BONE.CHEST });
    }
    c.both((s) => {
      const k = s > 0 ? 0 : 2;
      c.on(BONE.ARM + k, () => {
        limbZag(c, FORMS.upperArm, 1.312, 0.036, 'print', 0.0145);
        limbZag(c, FORMS.upperArm, 1.285, 0.015, 'navyLo', 0.0155);
      });
      c.on(BONE.SHIN + k, () => {
        limbZag(c, FORMS.shin, 0.315, 0.034, 'print', 0.0205);
        limbZag(c, FORMS.shin, 0.291, 0.014, 'navyLo', 0.0212);
      });
    });
    c.stroke(F, [[0, 1.12], [0, 1.45]], 0.008, 'white', { lift: 0.0105, bone: BONE.CHEST });
    // A back pocket's worth of attitude: the brand on the hem.
    letters(c, S, 'TWO BOB', { y: 0.957, size: 0.026, width: 0.0068, gap: 0.24, color: 'white', lift: 0.009, bone: BONE.PELVIS });
    return { trouser: 'mainLegLo' };
  },

  // The parka: long, with big pockets and a storm flap.
  parka(c) {
    joggers(c);
    puffyParka(c);
    hands(c, { skin: 'knit', low: 'knitLo', palm: 'knitHi', palmLo: 'knit' });
    trainers(c, { upper: 'tan', shine: 'tan', guard: 'leatherHi', flash: 'leather', lace: 'cream' });
    return { trouser: 'jog' };
  },

  // Track jacket half open over a tee, gold chain.
  trim(c) {
    joggers(c, { cloth: 'jogHi', mid: 'jog' });
    legStripes(c, 'mainMid', 0.0105, [-0.19, 0.19]);
    cuffed(c, { cuff: 'down' });
    twoStripes(c, 'print');
    hands(c);
    trainers(c, { upper: 'white', guard: 'shoe', flash: 'white', lace: 'marl' });
    const { chest: F } = trackTop(c, { rib: 'down', zipTop: 1.24 });
    tee(c, F, { y0: 1.215, half: 0.082 });
    openCollar(c, F, { y0: 1.215, color: 'down', to: 'downHi', wide: 0.036 });
    chain(c, F, { y: 1.338 });
    // The brand, big, between the shoulders.
    letters(c, F, 'TWO', { y: 1.355, size: 0.058, width: 0.015, gap: 0.24, color: 'print' });
    letters(c, F, 'BOB', { y: 1.278, size: 0.058, width: 0.015, gap: 0.24, color: 'print' });
    c.stroke(F, [[-0.075, 1.232], [0.075, 1.232]], 0.009, 'print', { back: true, bone: BONE.CHEST });
    c.stroke(F, [[-0.075, 1.214], [0.075, 1.214]], 0.009, 'print', { back: true, bone: BONE.CHEST });
    return { trouser: 'jog' };
  },

  // Cropped puffer, black leggings, chunky trainers.
  hoops(c) {
    joggers(c, { slim: true, cloth: 'down', mid: 'down', low: 'jogLo', cuff: null });
    c.both((s) => {
      const k = s > 0 ? 0 : 2;
      c.loft([[0.1, 0.0665, 0.071, 0.071], [0.106, 0.073, 0.078, 0.077], [0.142, 0.07, 0.073, 0.074], [0.15, 0.062]], 'white', { x: -0.1, seg: 12, bone: BONE.SHIN + k, ink: 0.009, base: null });
      side(c, FORMS.thigh, 0.52, 0.86, BONE.THIGH + k, 'main', 0.02);
      side(c, FORMS.shin, 0.17, 0.49, BONE.SHIN + k, 'main', 0.02);
    });
    // A dark top shows under the jacket.
    c.on(BONE.CHEST, () => c.loft([[1.02, 0.08, 0.066, 0.066, 2.2], [1.045, 0.137, 0.108, 0.108, 2.3], [1.09, 0.155, 0.122, 0.12, 2.4], [1.14, 0.158, 0.128, 0.122, 2.5]], 'knit', { to: 'knitHi', seg: 18, ink: 0.012 }));
    c.on(BONE.PELVIS, () => c.band(FORMS.seat, 1.0, 1.062, 0.008, 'knitHi', { seg: 18, ink: 0.009 }));
    const { chest: F } = puffer(c, { cropped: true, zip: 'brass', collarTop: 1.546 });
    c.band(new Form(BUILD.trim), 1.098, 1.122, 0.018, 'mainLo', { seg: 20, bone: BONE.CHEST, ink: 0.01 });
    hands(c);
    trainers(c, { upper: 'white', guard: 'mainMid', flash: 'own' });
    norf(c, F, 0.1, 1.372, 0.02);
    norf(c, F, 0, 1.372, 0.03, { back: true });
    return { trouser: 'down' };
  },

  // Riding jacket with padded shoulders and elbows, strips that shine, knee pads.
  helmet(c) {
    joggers(c, { cloth: 'jog', mid: 'jog', low: 'jogLo', cuff: null, sock: null });
    c.both((s) => {
      const k = s > 0 ? 0 : 2;
      c.on(BONE.SHIN + k, () => {
        c.sweep([[-0.1, 0.548, 0.052, 0.034, 0.014], [-0.1, 0.51, 0.072, 0.053, 0.022], [-0.1, 0.45, 0.076, 0.052, 0.019], [-0.1, 0.385, 0.068, 0.036, 0.012]], 'knit', { to: 'downHi', seg: 9, face: [0, 0, 1], ink: 0.011 });
        for (const y of [0.505, 0.462]) c.sweep([[-0.14, y - 0.006, 0.083, 0.005], [-0.1, y + 0.005, 0.0965, 0.007], [-0.06, y - 0.006, 0.083, 0.005]], 'jogLo', { seg: 4, ink: false });
        c.loft([[0.07, 0.062, 0.064, 0.068], [0.12, 0.071, 0.073, 0.079], [0.19, 0.082, 0.084, 0.094], [0.2, 0.076, 0.078, 0.086]], 'knitLo', { to: 'knit', x: -0.1, seg: 12, top: 'flat' });
        reflective(c, FORMS.shin, 0.262, BONE.SHIN + k, 12, 0.009, 0.013);
      });
    });
    cuffed(c, { cuff: 'down', pad: 1.06, deep: 0.05 });
    c.both((s) => {
      const k = s > 0 ? 0 : 2;
      // Hard caps on the shoulders and elbows.
      c.on(BONE.JOINT + 3 + k, () => {
        c.orb([-0.232, 1.414, 0], [0.081, 0.073, 0.087], 'down', { to: 'downHi', seg: 13, lat: [0.05, 1], ink: 0.013 });
        c.sweep([[-0.2, 1.488, 0.03, 0.007], [-0.262, 1.476, 0.034, 0.007], [-0.3, 1.436, 0.036, 0.007]], 'jogLo', { seg: 4, ink: false });
        c.sweep([[-0.2, 1.488, -0.03, 0.007], [-0.262, 1.476, -0.034, 0.007], [-0.3, 1.436, -0.036, 0.007]], 'jogLo', { seg: 4, ink: false });
      });
      c.orb([-0.24, 1.142, -0.026], [0.05, 0.058, 0.052], 'down', { to: 'downHi', seg: 9, bone: BONE.JOINT + 4 + k, ink: 0.01 });
      reflective(c, FORMS.upperArm, 1.256, BONE.ARM + k, 12, 0.006, 0.02);
      reflective(c, FORMS.foreArm, 1.02, BONE.FORE + k, 12, 0.006, 0.016);
    });
    hands(c, { skin: 'knit', low: 'knitLo', palm: 'downHi', palmLo: 'down' });
    trainers(c, { upper: 'knit', shine: 'knitHi', guard: 'knitLo', flash: 'own', sole: 'marlHi' });
    const { chest: F, skirt: S } = coat(c, { open: 0, hem: 0.945 });
    c.on(BONE.PELVIS, () => {
      c.quilt(S, [0.95, 0.99, 1.03, 1.07], [0.005, 0.013], 'mainMid', { to: 'main', seg: 20, base: null, top: null, ink: 0.012 });
      c.band(S, 0.938, 0.956, 0.012, 'down', { seg: 20, ink: 0.011 });
    });
    collar(c, { y0: 1.44, y1: 1.512, lift: 0.024, gap: 0.4, color: 'down', to: 'downHi', flare: 0.004 });
    c.on(BONE.CHEST, () => {
      // A slanting zip and quilted flanks.
      c.stroke(F, [[-0.012, 1.09], [0.004, 1.25], [0.052, 1.43]], 0.02, 'mainLine', { lift: 0.005 });
      c.stroke(F, [[-0.012, 1.09], [0.004, 1.25], [0.052, 1.43]], 0.008, 'silver', { lift: 0.007 });
      c.patch(F, [[-0.15, 1.345, 0.15, 1.345], [-0.17, 1.41, 0.17, 1.41], [-0.13, 1.45, 0.13, 1.45]], 'down', { back: true, lift: 0.006, thick: 0.008, across: 6, ink: 0.006 });
    });
    // The strip round the chest makes a V at the back.
    reflective(c, F, 1.205, BONE.CHEST, 20, 0.009, 0.021);
    for (const s of [-1, 1]) {
      c.stroke(F, [[s * 0.15, 1.23], [s * 0.012, 1.315]], 0.034, 'flashEdge', { back: true, lift: 0.006, bone: BONE.CHEST });
      c.stroke(F, [[s * 0.15, 1.23], [s * 0.012, 1.315]], 0.017, 'flash', { back: true, lift: 0.008, bone: BONE.CHEST, glow: 0.25 });
    }
    letters(c, F, 'ORGAN DONER', { y: 1.397, size: 0.03, width: 0.0076, gap: 0.22, color: 'cream', lift: 0.009 });
    return { trouser: 'jog' };
  },

  // Tracksuit with a loaf's worth of bread in the pocket.
  pigeon(c) {
    joggers(c, { cloth: 'marl', mid: 'marl', low: 'marlLo', cuff: 'marlLo' });
    legStripes(c, 'mainMid', 0.0105, [-0.19, 0.19]);
    cuffed(c);
    twoStripes(c, 'print');
    hands(c);
    trainers(c, { upper: 'tan', shine: 'tan', guard: 'slipper', flash: 'own' });
    const { chest: F, skirt: S } = trackTop(c, { zip: 'white' });
    collar(c, { y0: 1.44, y1: 1.49, lift: 0.02, gap: 0.3, color: 'mainLo', to: 'mainMid' });
    letters(c, F, 'COO', { y: 1.27, size: 0.105, width: 0.026, gap: 0.26, color: 'print' });
    // The bag of bread, hanging out of the right pocket.
    c.on(BONE.PELVIS, () => {
      const p = S.point(S.angle(-0.135, 1.0), 1.0, 0.016);
      c.group(p, [0.12, -0.6, 0.12], () => {
        c.box(0.082, 0.088, 0.034, 'white', { p: [0, -0.01, 0], ink: 0.01, bevel: 0.01, to: 'cream' });
        c.box(0.084, 0.026, 0.036, 'own', { p: [0, -0.014, 0], ink: false, bevel: 0.01 });
        for (const [x, y, t] of [[-0.018, 0.05, 0.2], [0.02, 0.056, -0.25]]) {
          c.group([x, y, 0], [0, 0, t], () => {
            c.box(0.052, 0.056, 0.014, 'tan', { ink: 0.009, bevel: 0.006 });
            c.box(0.042, 0.046, 0.017, 'bread', { ink: false, bevel: 0.004 });
          });
        }
      });
    });
    return { trouser: 'marl' };
  },

  // Nan: a NORF coat down to the knees, thick tights, slippers.
  nan(c) {
    joggers(c, { cloth: 'tan', mid: 'tanLo', low: 'tan', cuff: null, sock: null, slim: true });
    const { chest: F } = puffer(c, { build: 'stout', hem: 0.872, zip: 'brass', gap: 0.5, rows: 4 });
    longTail(c, { hem: 0.66, stout: true, quilted: true, cloth: 'main', low: 'mainSoft', lap: 0.042 });
    hands(c);
    slippers(c);
    norf(c, F, 0.1, 1.372, 0.021);
    norf(c, F, 0, 1.318, 0.043, { back: true });
    // Pearls.
    c.on(BONE.CHEST, () => {
      const B = new Form([[1.47, 0.09, 0.098, 0.098], [1.53, 0.086, 0.094, 0.092]]);
      for (let i = -3; i <= 3; i++) c.orb(B.point(i * 0.2, 1.487 + Math.abs(i) * 0.004, 0.002), 0.0125, 'pearl', { seg: 7, ink: 0.006 });
    });
    return { trouser: 'tanLo' };
  },

  // The Gaffer: sheepskin with a cream collar, polo neck, gold ring.
  gaffer(c) {
    joggers(c, { cloth: 'charcoal', mid: 'charcoal', low: 'knitLo', cuff: null, slim: true, sock: null });
    cuffed(c, { cuff: null, pad: 1.1 });
    c.both((s) => fleece(c, FORMS.foreArm, 0.897, 0.955, { lift: 0.01, seg: 12, bone: BONE.FORE + (s > 0 ? 0 : 2) }));
    hands(c);
    c.on(BONE.HAND + 1, () => c.orb([0.262, 0.801, 0.0], [0.03, 0.017, 0.05], 'brass', { to: 'brassHi', seg: 8, ink: 0.008 }));
    trainers(c, { upper: 'leather', shine: 'leatherHi', guard: 'leather', flash: 'leatherHi', sole: 'tan', lace: 'tan' });
    const { chest: F, skirt: S } = coat(c, { build: 'stout', open: 0.0, hem: 0.89 });
    longTail(c, { hem: 0.745, stout: true, trim: 'cream', lap: 0.034 });
    c.on(BONE.CHEST, () => {
      // Polo neck.
      c.loft([[1.44, 0.092, 0.09, 0.096], [1.49, 0.078, 0.082, 0.086], [1.52, 0.081, 0.086, 0.09], [1.548, 0.081, 0.086, 0.09], [1.552, 0.07]], 'knit', { to: 'knitHi', seg: 14, base: null, ink: 0.01 });
      c.patch(F, [[-0.004, 1.2, 0.004, 1.2], [-0.03, 1.29, 0.03, 1.29], [-0.06, 1.39, 0.06, 1.39], [-0.07, 1.462, 0.07, 1.462]], 'knit', { lift: 0.006, across: 4 });
      // Broad woolly lapels.
      for (const s of [-1, 1]) {
        const at = (x, y, l, r, t) => [...F.point(F.angle(s * x, y), y, l), r, t];
        c.sweep([at(0.008, 1.175, 0.006, 0.012, 0.009), at(0.036, 1.24, 0.01, 0.028, 0.014), at(0.066, 1.32, 0.012, 0.043, 0.017), at(0.098, 1.4, 0.014, 0.046, 0.019), at(0.108, 1.45, 0.016, 0.036, 0.018)], 'creamLo', { to: 'cream', seg: 8, steps: 2, face: [0, 0, 1], ink: 0.012 });
      }
      fleece(c, NECK, 1.43, 1.53, { lift: 0.042, seg: 16, arc: [0.85, TAU - 0.85] });
      c.stroke(F, [[0.014, 1.1], [0.012, 1.17]], 0.03, 'creamLo', { lift: 0.007 });
      for (const y of [1.105, 1.165]) c.button(F, -0.012, y, 0.016, 'leatherHi', { lift: 0.011 });
      for (const s of [-1, 1]) c.stroke(F, [[s * 0.075, 1.13], [s * 0.1, 1.25], [s * 0.13, 1.4]], 0.011, 'creamLo', { back: true, lift: 0.0065 });
      c.stroke(F, [[-0.19, 1.37], [0, 1.352], [0.19, 1.37]], 0.011, 'creamLo', { back: true, lift: 0.007 });
    });
    c.on(BONE.PELVIS, () => {
      c.stroke(S, [[0.014, 1.09], [0.012, 0.9]], 0.034, 'creamLo', { lift: 0.006 });
      c.button(S, -0.012, 1.04, 0.016, 'leatherHi', { lift: 0.009 });
      for (const s of [-1, 1]) {
        c.patch(S, [[s * 0.062, 0.92, s * 0.165, 0.92], [s * 0.062, 1.0, s * 0.165, 1.0]], 'mainMid', { lift: 0.012, thick: 0.014, across: 3, ink: 0.009 });
        c.patch(S, [[s * 0.058, 0.996, s * 0.168, 0.996], [s * 0.058, 1.018, s * 0.168, 1.018]], 'creamLo', { lift: 0.018, thick: 0.014, across: 3, ink: 0.008 });
      }
    });
    return { trouser: 'charcoal' };
  },
};

/** A darker seam down the outside of the joggers. */
function legStripe(c, color) {
  legStripes(c, color, 0.006, [0]);
}

/** A T-shirt in the opening of a jacket, with a round neck. */
function tee(c, F, { y0, half, color = 'white', low = 'cream' }) {
  const at = (t) => y0 + (1.455 - y0) * t;
  c.patch(F, [[-0.004, y0, 0.004, y0], ...[[0.35, 0.5], [0.7, 0.85], [1, 1]].map(([t, k]) => [-half * k, at(t), half * k, at(t)])], color, { lift: 0.0075, across: 4, bone: BONE.CHEST });
  c.on(BONE.CHEST, () => c.sweep(Array.from({ length: 9 }, (_, i) => {
    const u = i / 4 - 1;
    const x = u * 0.066;
    const y = 1.412 + 0.05 * Math.abs(u) ** 2.4;
    return [...F.point(F.angle(x, y), y, 0.0105), 0.0075, 0.005];
  }), low, { seg: 5, ink: 0.006 }));
  // The throat above it.
  c.patch(F, [[-0.03, 1.415, 0.03, 1.415], [-0.05, 1.43, 0.05, 1.43], [-0.062, 1.455, 0.062, 1.455], [-0.064, 1.474, 0.064, 1.474]], 'skinLo', { lift: 0.0095, across: 4, bone: BONE.CHEST });
}

/** The two halves of an open zip and the collar they end in, folded outwards. */
function openCollar(c, F, { y0, color, to, wide = 0.03 }) {
  c.on(BONE.CHEST, () => {
    for (const s of [-1, 1]) {
      const at = (x, y, l, r, t) => [...F.point(F.angle(s * x, y), y, l), r, t];
      const k = (1.43 - y0) / 0.215;
      c.sweep([at(0.004, y0, 0.006, 0.008, 0.006), at(0.034 * k, y0 + 0.09 * k, 0.01, wide * 0.5, 0.009), at(0.062 * k + 0.014, y0 + 0.17 * k, 0.012, wide, 0.011), at(0.1, 1.44, 0.012, wide * 0.95, 0.012)], color, { to, seg: 7, steps: 2, face: [0, 0, 1], ink: 0.009 });
    }
  });
  collar(c, { y0: 1.442, y1: 1.505, lift: 0.024, gap: 0.8, color, to, flare: 0.012 });
}

/** A small bag worn across the chest, its strap over the left shoulder. */
function bag(c, F, S) {
  c.on(BONE.CHEST, () => {
    const front = [[-0.118, 1.13], [-0.06, 1.22], [0.012, 1.32], [0.075, 1.41], [0.102, 1.45]].map(([x, y]) => [...F.point(F.angle(x, y), y, 0.017), 0.0125, 0.005]);
    const back = [[0.102, 1.45], [0.06, 1.38], [-0.02, 1.27], [-0.1, 1.15], [-0.14, 1.12]].map(([x, y]) => [...F.point(F.angle(x, y, true), y, 0.012), 0.0125, 0.005]);
    c.sweep([...front, [0.112, 1.485, 0, 0.0125, 0.005], ...back], 'ink', { seg: 6, face: [0, 0.4, 0.9], ink: 0.006 });
    const p = F.point(F.angle(-0.058, 1.19), 1.19, 0.034);
    c.group(p, [0.02, -0.36, -0.42], () => {
      c.box(0.15, 0.1, 0.05, 'knit', { to: 'knitHi', bevel: 0.014, ink: 0.013 });
      c.box(0.11, 0.05, 0.018, 'knitHi', { p: [0, -0.012, 0.028], bevel: 0.006, ink: 0.007 });
      c.box(0.12, 0.007, 0.006, 'silver', { p: [0, 0.028, 0.026], bevel: 0, ink: false });
      c.box(0.01, 0.02, 0.008, 'own', { p: [0.054, 0.018, 0.029], bevel: 0, ink: 0.005 });
    });
  });
}

/** The parka from the shoulders to the thighs: smooth, thick cloth with a storm flap and four pockets. */
function puffyParka(c) {
  const { chest: F, skirt: S } = coat(c, { hem: 0.885, open: 0, skirt: false, body: false });
  const wide = wider(F, 0.0);
  cuffed(c, { cuff: 'down', pad: 1.12, deep: 0.052, tubes: false });
  c.both((s) => {
    const k = s > 0 ? 0 : 2;
    c.loft(new Form([[1.165, 0.062, 0.064], [1.2, 0.073, 0.077], [1.28, 0.079, 0.083], [1.36, 0.08, 0.084], [1.41, 0.066, 0.07]], { x: -0.235 }), 'main', { seg: 13, bone: BONE.ARM + k, wear: [1.43, 0.072] });
    c.loft(new Form([[0.94, 0.064], [0.965, 0.072], [1.04, 0.077, 0.079], [1.1, 0.076, 0.078], [1.13, 0.066]], { x: -0.235 }), 'mainMid', { to: 'main', seg: 13, base: 'flat', bone: BONE.FORE + k, wear: [1.14, 0.06] });
  });
  // Padding makes it barrel-shaped.
  c.loft(new Form(BUILD.trim.slice(1).map(([y, w, f, b, n], i) => { const d = [0.014, 0.02, 0.022, 0.02, 0.018, 0.016, 0.012, 0.006, 0.002][i]; return [y, w + d, f + d, b + d, n]; })), 'mainMid', { to: 'main', seg: 20, bone: BONE.CHEST, wear: [1.5, 0.17], hush: (x, y) => (y < 1.09 ? 1 : 0) });
  c.loft(new Form(SKIRT.trim.map(([y, w, f, b, n]) => [y - (y < 0.9 ? 0.01 : 0), w + 0.018, f + 0.018, b + 0.018, n])), 'mainMid', { to: 'main', seg: 20, bone: BONE.PELVIS, base: null, wear: [1.14, 0.17], ink: 0.012, hush: (x, y) => (y < 0.9 || y > 1.08 ? 1 : 0) });
  longTail(c, { hem: 0.665, wide: 0.018, lap: 0.034 });
  const O = wider(wide, 0.02);
  const P = wider(S, 0.018);
  c.stroke(O, [[0.012, 1.09], [0.012, 1.44]], 0.046, 'mainMid', { lift: 0.008, bone: BONE.CHEST });
  c.stroke(O, [[0.035, 1.09], [0.035, 1.44]], 0.006, 'mainLine', { lift: 0.0085, bone: BONE.CHEST });
  c.stroke(P, [[0.012, 0.88], [0.012, 1.1]], 0.046, 'mainMid', { lift: 0.008, bone: BONE.PELVIS });
  c.stroke(P, [[0.035, 0.88], [0.035, 1.1]], 0.006, 'mainLine', { lift: 0.0085, bone: BONE.PELVIS });
  c.on(BONE.CHEST, () => {
    for (const y of [1.15, 1.27, 1.39]) c.button(O, 0.012, y, 0.011, 'silver', { lift: 0.0105 });
    for (const s of [-1, 1]) c.patch(O, [[s * 0.07, 1.26, s * 0.15, 1.26], [s * 0.07, 1.33, s * 0.15, 1.33]], 'mainMid', { lift: 0.009, thick: 0.012, across: 3, ink: 0.008 });
    for (const s of [-1, 1]) flap(c, O, s * 0.11, 1.345, 0.043, 0.026, BONE.CHEST, { button: 'silver' });
    c.stroke(O, [[-0.19, 1.372], [0, 1.35], [0.19, 1.372]], 0.009, 'mainLo', { back: true, lift: 0.004 });
    c.stroke(O, [[0, 1.08], [0, 1.35]], 0.008, 'mainLo', { back: true, lift: 0.004 });
  });
  c.on(BONE.PELVIS, () => {
    c.button(P, 0.012, 1.03, 0.011, 'silver', { lift: 0.0105 });
    c.band(P, 1.052, 1.068, 0.005, 'mainLo', { seg: 20, ink: false });
    for (const s of [-1, 1]) {
      c.patch(P, [[s * 0.066, 0.905, s * 0.178, 0.905], [s * 0.066, 1.0, s * 0.178, 1.0]], 'mainMid', { lift: 0.016, thick: 0.018, across: 3, ink: 0.01 });
      c.patch(P, [[s * 0.062, 0.985, s * 0.182, 0.985], [s * 0.062, 1.022, s * 0.182, 1.022]], 'mainLo', { lift: 0.022, thick: 0.014, across: 3, ink: 0.008 });
    }
  });
  norf(c, O, -0.105, 1.415, 0.018, { back: true, lift: 0.006 });
  // What is left of the hood's edge at the neck.
  collar(c, { y0: 1.44, y1: 1.492, lift: 0.036, gap: 0.5, color: 'mainMid', to: 'main', flare: 0.006 });
}

/** Fluffy slippers. */
function slippers(c) {
  c.both((side) => c.on(BONE.FOOT + (side > 0 ? 0 : 1), () => {
    c.loft([[0, 0.063, 0.142, 0.08, 2.6], [0.012, 0.069, 0.148, 0.086, 2.6], [0.028, 0.069, 0.148, 0.086, 2.6]], 'cream', { x: -0.1, z: 0.05, seg: 14, base: 'flat', ink: 0.012 });
    c.group([-0.1, 0.06, 0.004], [PI / 2, 0, 0], () => c.loft([[-0.08, 0.044, 0.032, 0.02, 2.4], [-0.05, 0.06, 0.036, 0.034, 2.4], [0.03, 0.063, 0.036, 0.046, 2.4], [0.1, 0.068, 0.036, 0.046, 2.4], [0.16, 0.063, 0.034, 0.036, 2.4], [0.194, 0.042, 0.03, 0.02, 2.3]], 'slipper', { to: 'slipperHi', seg: 12, ink: 0.013 }));
    // A woolly cuff and a pompom.
    c.sweep(Array.from({ length: 13 }, (_, i) => [-0.1 + Math.sin((i / 12) * TAU) * 0.052, 0.088 + 0.012 * Math.cos((i / 12) * TAU), 0.006 + Math.cos((i / 12) * TAU) * 0.062, i % 2 ? 0.02 : 0.016]), 'cream', { to: 'white', seg: 6, base: null, top: null, ink: 0.01 });
    c.orb([-0.1, 0.112, 0.122], [0.029, 0.027, 0.029], 'cream', { to: 'white', seg: 8, ink: 0.01 });
  }));
}
