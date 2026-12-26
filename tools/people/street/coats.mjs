// Jackets: tracksuit tops, puffers and gilets, open or closed, from the hem to the collar.
import { Form, around } from './cloth.mjs';
import { SLEEVE, armBand, folds, sleeve } from './limbs.mjs';
import { sewnIn } from './shape.mjs';

const TAU = Math.PI * 2;
export const side = (s, limb) => `${limb}${s > 0 ? 'R' : 'L'}`;

/** The trunk in a loose top, from the thighs to the neck. */
export const TOP = new Form([[0.84, 0.198, 0.155, 0.164, 2.5], [0.925, 0.19, 0.15, 0.156, 2.5], [0.985, 0.183, 0.145, 0.148, 2.5], [1.05, 0.174, 0.138, 0.138, 2.5], [1.1, 0.17, 0.136, 0.132, 2.45], [1.17, 0.175, 0.142, 0.135, 2.5], [1.25, 0.188, 0.154, 0.146, 2.6], [1.33, 0.199, 0.157, 0.152, 2.6], [1.385, 0.2, 0.147, 0.149, 2.5], [1.425, 0.188, 0.126, 0.135, 2.35], [1.46, 0.15, 0.1, 0.113, 2.15], [1.487, 0.092, 0.079, 0.09, 2]]);
/** The same with a belly. */
export const STOUT = new Form([[0.84, 0.202, 0.166, 0.166, 2.5], [0.925, 0.197, 0.167, 0.159, 2.5], [0.985, 0.192, 0.17, 0.152, 2.5], [1.05, 0.185, 0.176, 0.142, 2.45], [1.1, 0.183, 0.184, 0.138, 2.4], [1.17, 0.188, 0.19, 0.143, 2.4], [1.25, 0.197, 0.186, 0.15, 2.5], [1.33, 0.204, 0.17, 0.153, 2.6], [1.385, 0.202, 0.151, 0.149, 2.5], [1.425, 0.189, 0.128, 0.135, 2.35], [1.46, 0.15, 0.101, 0.113, 2.15], [1.487, 0.092, 0.08, 0.09, 2]]);
/** Collars are cut on this. */
export const NECK = new Form([[1.42, 0.13, 0.112, 0.12, 2.1, -0.002], [1.452, 0.094, 0.088, 0.098, 2, -0.002], [1.485, 0.077, 0.075, 0.083, 2, 0], [1.54, 0.079, 0.079, 0.085, 2, 0.002]]);

const mix = (y, [y0, a], [y1, b]) => a + ((b - a) * (y - y0)) / (y1 - y0);

/** What one sees when looking up under a hem: the inside of a coat or a skirt, closed towards the body. */
export function inside(c, form, hem, color, seg = 20, more = () => 0) {
  const angles = Array.from({ length: c.sides(seg) }, (_, i, n = c.sides(seg)) => (i / n) * TAU - Math.PI);
  const rows = [[hem, 0.001], [hem + 0.04, 0.03], [hem + 0.13, 0.11]];
  const deep = (y) => (y < rows[1][0] ? mix(y, rows[0], rows[1]) : mix(y, rows[1], rows[2]));
  c.on(sewnIn(deep), () => c.grid(rows.map(([y, d]) => angles.flatMap((a) => form.point(a, y, more(a) - d))), color, { closed: true, flip: true, top: 'flat', name: 'lining', fine: 0.3, care: 0.3, until: 1 }));
}

/** Ribbing for cuffs and hems. */
export const ribs = ({ u }) => Math.sin(u * 420) * 0.0006;
const SOFT = folds([1.0, 0.0035, 1.1, 0.4, 0.05], [1.13, 0.003, 0.9, -0.5, 0.06]);

/**
 * A smooth top with folds at the waist. The hem is turned under. high: where it may end, because something else hides the rest.
 * tuck: how much narrower it is at the hem, where a band goes over it, see `sleeve`.
 */
export function top(c, color, { form = TOP, hem = 0.925, high = 0, tuck = 0, seg = 20, low = color, fold = SOFT, ...o } = {}) {
  const rings = form.rings.filter((r) => r[0] > hem + (tuck ? 0.036 : 0.012) && (!high || r[0] < high - 0.01));
  if (tuck) rings.unshift(form.at(hem + 0.027));
  if (high) { const [, w, f, b, n] = form.at(high); rings.push([high, w - 0.025, f - 0.025, b - 0.025, n, 0, 0]); }
  const [w, f, b, n] = form.at(hem).slice(1).map((v, i) => (i < 3 ? v - tuck : v));
  c.loft({ rings: [[hem + 0.03, w - 0.03, f - 0.03, b - 0.03, n, 0, 0], [hem, w - 0.006, f - 0.006, b - 0.006, n, 0, 0], [hem + 0.008, w, f, b, n, 0, 0], ...rings] }, low, { to: color, seg, base: null, top: high ? null : 'round', fold, name: 'top', care: 5, ...o });
  return form;
}

/**
 * A collar that stands round the neck, open at the front by `gap` radians on each side, with a lining to look into.
 *   puff   swells like a roll, `rolls` of them      flare   leans out at the top      dip   how much lower it is at the throat
 */
export function collar(c, color, { form = NECK, y0 = 1.448, y1 = 1.505, lift = 0.02, gap = 0.45, to, lining = 'lining', flare = 0.004, puff = 0, dip = 0.018, seg = 16, bone = 'trunk', rolls = 1, ...o } = {}) {
  const n = c.sides(seg);
  const rows = [];
  const hard = [];
  const add = (y, l) => rows.push(Array.from({ length: n + 1 }, (_, i) => {
    const a = gap + (i / n) * (TAU - 2 * gap);
    return form.point(a, y - dip * ((y - y0) / (y1 - y0)) * Math.max(0, Math.cos(a)), i === 0 || i === n ? Math.min(l, lift * 0.3) : l);
  }).flat());
  for (let r = 0; r < rolls; r++) {
    const [a, b] = [y0 + ((y1 - y0) * r) / rolls, y0 + ((y1 - y0) * (r + 1)) / rolls];
    const lean = (flare * r) / rolls;
    if (r) hard.push(rows.length);
    add(a, r ? lift - puff * 0.1 + lean : lift - 0.012);
    if (puff) { add(a + (b - a) * 0.25, lift + puff * 0.75 + lean); add(a + (b - a) * 0.7, lift + puff + lean); } else add(a + (b - a) * 0.4, lift + flare * 0.4);
  }
  add(y1, lift + flare + puff * 0.35);
  add(y1 + 0.003, lift + flare - 0.006);
  hard.push(rows.length - 1);
  add(y1 - 0.012, lift * 0.35);
  add(y0 + 0.01, 0);
  c.on(bone, () => c.grid(rows, color, { to, hard, name: 'collar', paint: lining ? (p) => (p.nz * p.z + p.nx * p.x < -0.2 * Math.hypot(p.x, p.z) && p.y < y1 ? lining : null) : undefined, ...o }));
}

/** Heights of the seams of a quilted piece. */
export const seams = (y0, y1, n) => Array.from({ length: n + 1 }, (_, i) => y0 + ((y1 - y0) * i) / n);

/** A zip down the middle, printed on: tape, teeth and a puller. */
export function zip(c, F, y0, y1, { color = 'silver', tape = 'mainLo', lift = 0.004, wide = 0.02 } = {}) {
  const line = [[0, y0], [0, (y0 + y1) / 2], [0, y1]];
  c.stroke(F, line, wide, tape, { lift, bone: 'trunk' });
  c.stroke(F, line, wide * 0.4, color, { lift: lift + 0.002, bone: 'trunk', gloss: 0.6 });
  puller(c, F, y1, color, lift);
}
/** The same as cloth of its own, for a zip that is only there when a hood is up. */
export const zipOn = (c, F, y0, y1, { color = 'silver', tape = 'mainLine', wide = 0.017, lift = 0.0045 } = {}) => c.patch(F, [y0, y0 + (y1 - y0) * 0.35, y0 + (y1 - y0) * 0.7, y1].map((y) => [-wide / 2, y, wide / 2, y]), tape, { lift, thick: 0.007, across: 2, bone: 'trunk', name: 'zip', care: 5, even: true, fine: 1.3, paint: ({ x }) => (Math.abs(x) < wide * 0.2 ? color : null) });
const puller = (c, F, y1, color, lift) => c.patch(F, [[-0.006, y1 - 0.055, 0.006, y1 - 0.055], [-0.0045, y1 - 0.01, 0.0045, y1 - 0.01]], color, { lift: lift + 0.012, thick: 0.009, bone: 'trunk', until: 0, gloss: 0.6, fine: 0.7, name: 'puller' });

/** The zip of a quilted jacket: a tape that bridges the rolls. */
function tape(c, F, y0, y1, color, teeth) {
  const ys = [y0, ...F.rings.map((r) => r[0]).filter((y) => y > y0 + 0.03 && y < y1 - 0.03), y1];
  c.on('skirt', () => c.sweep(ys.map((y) => [...F.point(0, y, 0), 0.0125, 0.0075]), color, { seg: 6, face: [0, 0, 1], name: 'zip', fine: 1.1, care: 6, paint: ({ x }) => (Math.abs(x) < 0.0045 ? teeth : null) }));
  puller(c, F, y1, teeth, 0);
}

/**
 * A down jacket: rolls that swell between seams, on the body, the arms and the collar.
 *   yoke   colour of the shoulders and upper arms, or null       hem, rows   where it ends, how many rolls below the shoulders
 *   arms   quilted sleeves or none: then it is a gilet            open        (y) => half width of the opening at the front, as an angle
 */
export function puffer(c, { form = TOP, yoke = null, yokeHi = yoke, hem = 0.925, rows = 4, arms = true, cloth = 'main', low = 'mainSoft', zipper = 'silver', band = null, collarTop = 1.54, gap = 0.5, fat = 0.033, cuff = 'mainLo', rib = 'mainLo', open = null, lining = null, gloss, collarBone = 'trunk' } = {}) {
  const split = 1.345;
  const swell = (y) => (y > 1.42 ? [0.002, 0.02] : y > split ? [0.004, 0.028] : [0.005, y < hem + 0.02 ? fat * 0.8 : fat]);
  const lower = seams(hem, split, rows);
  const upper = [split, 1.424, 1.487];
  const arc = open ? (y) => [open(y), TAU - open(y)] : undefined;
  c.on('skirt', () => {
    if (yoke) {
      c.quilt(form, lower, swell, low, { to: cloth, seg: 20, base: null, top: null, arc, name: 'puffer', gloss });
      c.quilt(form, upper, swell, yoke, { to: yokeHi, seg: 20, base: null, top: open ? null : 'round', arc, name: 'yoke', gloss });
    } else c.quilt(form, [...lower, ...upper.slice(1)], swell, low, { to: cloth, seg: 20, base: null, top: open ? null : 'round', arc, name: 'puffer', gloss });
    // The hem is gathered and closes the jacket from below.
    if (rib) {
      const at = (y, l) => { const [, w, f, b, n] = form.at(hem); return [y, w + l, f + l, b + l, n, 0, 0]; };
      const [a0, a1] = open ? arc(hem) : [-Math.PI, Math.PI];
      const n = 18;
      const angles = Array.from({ length: open ? n + 1 : n }, (_, i) => a0 + (i / n) * (a1 - a0));
      if (hem < 0.8) inside(c, form, hem, lining || 'mainLo');
      c.grid([[hem + 0.02, -0.03], [hem - 0.013, -0.004], [hem - 0.009, 0.006], [hem + 0.003, 0.004]].map(([y, l]) => angles.flatMap((a) => around(at(y, l), a))), rib, { closed: !open, name: 'hem', fine: 0.7 });
    }
  });
  collar(c, yoke || low, { to: yoke ? yokeHi : cloth, y0: 1.45, y1: collarTop, lift: 0.014, puff: 0.018, rolls: 2, gap: open ? Math.max(gap, open(1.45)) : gap, dip: 0.022, lining: lining || (yoke ? 'lining' : 'mainLo'), gloss, bone: collarBone });
  const F = form.wider(0.026);
  if (!open) tape(c, F, hem + 0.004, 1.43, band || (yoke ? 'downHi' : 'mainLo'), zipper);
  else c.both(() => c.on('skirt', () => c.sweep(seams(hem - 0.004, 1.45, 7).map((y) => [...form.point(-open(y), y, 0.016), 0.013, 0.0085]), yoke || low, { seg: 6, face: [0, 0, 1], name: 'zip', fine: 0.8, paint: ({ x, y }) => (Math.abs(x) < Math.abs(form.point(open(y), y, 0.016)[0]) - 0.004 ? zipper : null) })));
  const o = { name: 'sleeve', care: 0.7, gloss };
  if (arms) c.both((s) => c.on(side(s, 'arm'), () => {
    const all = seams(0.93, 1.302, 4);
    const puff = [0, 0.024];
    if (yoke) {
      sleeve(c, low, { to: cloth, seams: all, puff, top: null, ...o });
      sleeve(c, yoke, { to: yokeHi, seams: [1.302, 1.408, 1.515], puff, base: null, ...o });
    } else sleeve(c, low, { to: cloth, seams: [...all, 1.408, 1.515], puff, ...o });
    if (cuff) armBand(c, 0.897, 0.94, 0.004, cuff, { name: 'cuff', care: 2.5, fine: 0.7, sink: 0.02 });
  }));
  return F;
}

/** Plain sleeves, with a ribbed cuff or without. */
export function sleeves(c, color = 'main', { low = 'mainMid', cuff = 'mainLo', deep = 0.042, form = SLEEVE, fold = folds([1.14, 0.0042, 1.1, 0.9, 0.05], [0.985, 0.0034, 1.3, 0.3, 0.035], [1.3, 0.0026, 0.9, -0.8, 0.05]), ...o } = {}) {
  c.both((s) => c.on(side(s, 'arm'), () => {
    sleeve(c, low, { to: color, form, y0: cuff ? 0.918 : 0.9, tuck: cuff ? 0.015 : 0, fold, name: 'sleeve', ...o });
    if (cuff) armBand(c, 0.897, 0.897 + deep, 0.0065, cuff, { form, name: 'cuff', care: 2.5, fine: 0.7, fold: ribs, sink: 0.02 });
  }));
}

/** Tracksuit top: body, ribbed hem, zip, pockets. */
export function trackTop(c, { form = TOP, hem = 0.925, zipTop = 1.45, zipper = 'silver', cloth = 'main', low = 'mainMid', rib = 'mainLo', pockets = 'mainLine', ...o } = {}) {
  c.on('trunk', () => {
    top(c, cloth, { form, hem: hem + 0.02, tuck: rib ? 0.006 : 0, low, ...o });
    if (rib) c.band(form, hem - 0.004, hem + 0.046, 0.0075, rib, { seg: 18, sink: 0.02, name: 'hem', care: 12, fold: ribs, fine: 0.7 });
    if (zipper) zip(c, form, hem + 0.004, zipTop, { color: zipper, tape: 'mainLine', wide: 0.017 });
    if (pockets) for (const s of [-1, 1]) c.stroke(form, [[s * 0.137, hem + 0.065], [s * 0.114, hem + 0.137]], 0.009, pockets);
  });
  return form;
}
