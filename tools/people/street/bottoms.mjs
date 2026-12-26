// Everything worn on legs and feet, by the keys of shared/wear.js. Trousers go up to the waist; how they lie under a long coat
// is worked out by the page (client/render/people/load.js), the trousers inside a gown are drawn here as they are.
import { Form } from './cloth.mjs';
import { ribs, side } from './coats.mjs';
import { wool } from './extras.mjs';
import { only } from './folk.mjs';
import { GOWN, KURTA, WAIST, gown, hanging, slits } from './gowns.mjs';
import { HIPS, JOGGERS, LEGGINGS, STRAIGHT, folds, legBand, legLine, smooth, trousers } from './limbs.mjs';
import { limbZag } from './marks.mjs';
import { astride, border, check, flowers } from './patterns.mjs';
import { beneath } from './shape.mjs';
import { shoe, slippers, socks } from './shoes.mjs';
import { GOLD, nap } from './tops.mjs';

const KNEE = folds([0.5, 0.0042, 0.9, 0.7, 0.06], [0.27, 0.005, 1.0, 0.4, 0.04], [0.8, 0.0035, 0.8, -0.9, 0.05]);
const CUFF = new Form([[0.17, 0.0615, 0.0635, 0.0655], [0.25, 0.063, 0.065, 0.067]]);
/** Cloth that is too long and lies in rings on the shoe. */
const stack = (...rings) => (p) => { let h = 0; for (const [y, k, tilt] of rings) { const d = (p.y - y - tilt * Math.sin(p.u * 13)) / 0.011; h += k * Math.exp(-d * d); } return h; };

/** Trousers of any cut. cuff: ribbed ends, sock: colour of the socks, under: the hem of a gown over them. */
function legs(c, color = 'main', { low = 'mainMid', leg = JOGGERS, cuff = null, sock = null, under = null, ...o } = {}) {
  c.both((s) => {
    const limb = side(s, 'leg');
    c.on(under === null ? limb : beneath(limb, under), () => trousers(c, low, { to: color, leg, fold: KNEE, name: 'trousers', fine: 0.85, care: 1.5, under, ...o }));
    if (cuff) c.on(limb, () => legBand(c, 0.186, 0.24, 0.003, cuff, { leg: CUFF, seg: 11, name: 'cuff', care: 2.2, fold: ribs, fine: 0.7 }));
  });
  if (sock) socks(c, sock);
}
const lines = (c, list, color, { low = 0.245, leg = JOGGERS, ...o } = {}) => c.both((s) => c.on(side(s, 'leg'), () => { for (const [a, w] of list) legLine(c, -Math.PI / 2 + a, w, low, 1.0, color, { leg, ...o }); }));
/** Pockets at the hip. */
const hips = (c, color, o = {}) => c.on('trunk', () => { for (const s of [-1, 1]) c.stroke(HIPS, [[s * 0.166, 0.905], [s * 0.125, 0.985]], 0.009, color, o); });

/** Narrow from the knee, and too long: folds on the tongue of the trainer. */
const NARROW = new Form([[0.168, 0.06, 0.062, 0.064], [0.19, 0.076, 0.082, 0.08], [0.222, 0.072, 0.077, 0.079], [0.252, 0.076, 0.081, 0.083], [0.3, 0.07, 0.073, 0.081], [0.38, 0.069, 0.069, 0.081], [0.46, 0.068, 0.072, 0.074], [0.5, 0.068, 0.076, 0.07], [0.54, 0.071, 0.079, 0.073], [0.62, 0.077, 0.086, 0.08, 2, 0, 0.003], [0.72, 0.083, 0.094, 0.093, 2.1, 0, 0.009], [0.8, 0.087, 0.1, 0.102, 2.2, 0, 0.013]]);
const CARGO = new Form([[0.05, 0.076, 0.094, 0.08], [0.066, 0.092, 0.112, 0.094], [0.1, 0.099, 0.112, 0.103], [0.16, 0.096, 0.099, 0.103], [0.3, 0.092, 0.09, 0.101], [0.45, 0.087, 0.09, 0.094], [0.5, 0.087, 0.095, 0.091], [0.62, 0.09, 0.1, 0.094, 2, 0, 0], [0.72, 0.093, 0.105, 0.104, 2.1, 0, 0.005], [0.8, 0.093, 0.106, 0.108, 2.2, 0, 0.01]]);
const FLARE = new Form([[0.012, 0.104, 0.142, 0.11], [0.03, 0.106, 0.138, 0.111], [0.12, 0.097, 0.108, 0.101], [0.26, 0.082, 0.085, 0.091], [0.38, 0.071, 0.071, 0.081], [0.46, 0.068, 0.073, 0.073], [0.5, 0.068, 0.076, 0.07], [0.54, 0.071, 0.079, 0.073], [0.62, 0.077, 0.086, 0.08, 2, 0, 0.003], [0.72, 0.083, 0.094, 0.093, 2.1, 0, 0.009], [0.8, 0.087, 0.1, 0.102, 2.2, 0, 0.013]]);
const TUCKED = new Form([[0.272, 0.058, 0.06, 0.066], [0.287, 0.077, 0.079, 0.087], [0.32, 0.083, 0.083, 0.093], [0.38, 0.077, 0.077, 0.089], [0.46, 0.072, 0.076, 0.078], [0.5, 0.071, 0.079, 0.074], [0.54, 0.074, 0.082, 0.076], [0.62, 0.079, 0.088, 0.082, 2, 0, 0.003], [0.72, 0.085, 0.096, 0.095, 2.1, 0, 0.009], [0.8, 0.088, 0.101, 0.103, 2.2, 0, 0.013]]);
const SHALWAR = new Form([[0.108, 0.053, 0.056, 0.058], [0.128, 0.07, 0.074, 0.076], [0.18, 0.086, 0.086, 0.092], [0.3, 0.094, 0.092, 0.102], [0.45, 0.096, 0.098, 0.102], [0.6, 0.097, 0.102, 0.103], [0.72, 0.096, 0.106, 0.107, 2.1, 0, 0.003], [0.8, 0.093, 0.107, 0.11, 2.2, 0, 0.01]]);

/** From the waist down, narrow where a coat goes over it: any jacket fits on top. */
const drawnIn = (form) => new Form([...form.rings.filter((r) => r[0] < 0.8), [0.84, 0.194, 0.149, 0.158, 2.5], [0.89, 0.18, 0.136, 0.143, 2.5], [0.925, 0.163, 0.119, 0.123, 2.5], [0.985, 0.14, 0.1, 0.102, 2.5]]);
/** The lower half of a gown. As one piece with its upper half it hangs straight from the shoulders, and they meet corner to corner. */
function lowerHalf(c, hem, { waves, fold, lining = 'mainLo' }) {
  only(c, 'gown=half', () => gown(c, 'main', { form: drawnIn(GOWN), hem, top: 0.98, low: 'mainMid', lining, waves, fold }));
  only(c, 'gown=whole', () => gown(c, 'main', { hem, top: WAIST, hold: WAIST, low: 'mainMid', lining, waves, fold }));
}

/** Narrow cottons are cut far too long and pushed up into small folds. */
const churi = (o) => ({ leg: LEGGINGS.wider(0.001), fold: (p) => 0.0042 * Math.sin(p.y * 300 + 1.2 * Math.sin(p.u * 15)) * smooth(0.33, 0.2, p.y) + KNEE(p), ...o });

export const LEGS = {
  joggers: (c) => { legs(c, 'main', { cuff: 'mainLo', sock: 'white' }); hips(c, 'mainLine'); c.on('trunk', () => { for (const s of [-1, 1]) c.stroke(HIPS, [[s * 0.018, 1.0], [s * 0.026, 0.945], [s * 0.022, 0.9]], 0.0075, 'white', { lift: 0.006 }); }); },

  // Smooth from the hip to the ankle, then all the rest of it at once.
  techs(c) {
    legs(c, 'main', { leg: NARROW, sock: 'white', fold: stack([0.21, -0.004, 0.003], [0.239, -0.004, -0.003], [0.272, -0.003, 0.004]) });
    c.both((s) => c.on(side(s, 'leg'), () => legBand(c, 0.15, 0.186, 0.003, 'mainMid', { leg: CUFF, seg: 11, name: 'cuff', care: 2.2, fine: 0.7 })));
    lines(c, [[0.62, 0.0065], [-0.62, 0.0065]], 'mainLo', { leg: NARROW, low: 0.29 });
    // The pocket for the phone, with its zip, on the thigh.
    c.both((s) => c.on(side(s, 'leg'), () => { legLine(c, -Math.PI / 2 + 0.1, 0.036, 0.66, 0.83, 'mainMid', { leg: NARROW, lift: 0.0125 }); legLine(c, -Math.PI / 2 + 0.1, 0.009, 0.665, 0.825, 'ink', { leg: NARROW, lift: 0.014 }); }));
  },

  // One thick stripe, one thin.
  trackies: (c) => { legs(c, 'main', { cuff: 'mainLo', sock: 'white' }); lines(c, [[-0.13, 0.022], [0.2, 0.0085]], 'print'); hips(c, 'mainLine'); hips(c, 'silver', { lift: 0.007, gloss: 0.6 }); },

  // Wide, with six pockets, drawn in over the shoe.
  cargos(c) {
    legs(c, 'main', { leg: CARGO, gloss: 0.12, fold: folds([0.5, 0.005, 0.9, 0.7, 0.06], [0.2, 0.0045, 1.0, 0.4, 0.05], [0.8, 0.0035, 0.8, -0.9, 0.05]) });
    hips(c, 'mainLine');
    c.both((s) => c.on(side(s, 'leg'), () => {
      c.group([-0.194, 0.64, 0.004], [0, -Math.PI / 2, 0.02], () => {
        c.box(0.138, 0.16, 0.02, 'mainMid', { to: 'main', bevel: 0.01, name: 'pocket', care: 1.2, paint: ({ z, nx }) => (nx < -0.5 && Math.abs(z + 0.004) < 0.004 ? ['mainLo', 0.7] : null) });
        c.box(0.146, 0.052, 0.026, 'mainMid', { to: 'mainMid', p: [0, 0.066, 0.001], bevel: 0.007, name: 'pocket', until: 1 });
        c.stud([0.0, 0.05, 0.0165], [0, 0, 1], 0.0085, 'silverLo', { rim: 'mainLine', until: 0, gloss: 0.6, name: 'button' });
      });
      // The ends of the cord that draws them in.
      c.sweep([[-0.186, 0.082, 0.03, 0.005], [-0.199, 0.05, 0.036, 0.005], [-0.2, 0.03, 0.038, 0.0075], [-0.2, 0.018, 0.038, 0.005]], 'mainLo', { seg: 4, name: 'cord', until: 0, fine: 0.5 });
    }));
  },

  // White socks pulled up over them.
  leggings(c) {
    legs(c, 'main', { leg: LEGGINGS, gloss: 0.32, fold: folds([0.5, 0.0016, 0.9, 0.7, 0.05]) });
    c.both((s) => c.on(side(s, 'leg'), () => legBand(c, 0.1, 0.248, 0.009, 'cream', { to: 'white', leg: LEGGINGS, seg: 11, mids: 2, sink: 0.007, name: 'sock', care: 2.2, fold: (p) => 0.0011 * Math.sin(p.u * 330) + 0.0016 * Math.sin(p.v * 130) * smooth(0.09, 0.03, p.v) })));
  },

  // Low on the hip, treading on the hem.
  velours(c) {
    legs(c, 'main', { leg: FLARE, paint: nap, fold: folds([0.5, 0.003, 0.9, 0.7, 0.06], [0.16, 0.004, 0.8, 0.3, 0.07], [0.8, 0.003, 0.8, -0.9, 0.05]) });
    c.on('trunk', () => { c.band(HIPS, 0.965, 1.02, 0.004, 'mainMid', { seg: 16, name: 'waistband', fine: 0.6, paint: nap }); for (const s of [-1, 1]) c.sweep([[s * 0.012, 0.985, 0.13, 0.005], [s * 0.034, 0.93, 0.142, 0.005], [s * 0.03, 0.885, 0.14, 0.005]], 'mainSoft', { seg: 4, name: 'cord', until: 0, fine: 0.5 }); });
  },

  // Baggy, with the zigzag at the shin.
  shells(c) {
    const leg = JOGGERS.wider(0.007);
    legs(c, 'main', { leg, cuff: 'navyLo', sock: 'white', gloss: 0.42 });
    c.both((s) => c.on(side(s, 'leg'), () => {
      const at = (a, y, l) => { const p = leg.point(a, y, l); return [p[0] - 0.1, p[1], p[2]]; };
      limbZag(c, at, 0.34, 0.034, 'print', 0.012);
      limbZag(c, at, 0.316, 0.014, 'navyLo', 0.014);
    }));
    hips(c, 'mainLine');
  },

  // Tucked in, socks pulled half way up the shin.
  whites(c) {
    legs(c, 'main', { leg: TUCKED, fold: folds([0.5, 0.0042, 0.9, 0.7, 0.06], [0.33, 0.005, 1.3, 0.2, 0.03], [0.8, 0.0035, 0.8, -0.9, 0.05]) });
    lines(c, [[-0.13, 0.022], [0.2, 0.0085]], 'navy', { leg: TUCKED, low: 0.3 });
    const S = new Form([[0.09, 0.052, 0.056, 0.058], [0.15, 0.054, 0.056, 0.06], [0.22, 0.059, 0.058, 0.068], [0.3, 0.063, 0.062, 0.074]]);
    c.both((s) => c.on(side(s, 'leg'), () => legBand(c, 0.095, 0.302, 0.004, 'cream', { to: 'white', leg: S, seg: 12, mids: 3, sink: 0.006, name: 'sock', care: 1.4, fold: (p) => 0.0013 * Math.sin(p.u * 340) + 0.002 * Math.sin(p.v * 120 + 2) * smooth(0.1, 0.02, p.v), paint: ({ y }) => (Math.abs(y - 0.277) < 0.006 || Math.abs(y - 0.257) < 0.0035 ? 'navy' : null) })));
  },

  // Turned up once.
  jeans(c) {
    const worn = (p) => ['mainHi', 0.5 * smooth(0.1, 0.02, Math.abs(Math.abs(p.x) - 0.105)) * smooth(0.02, 0.07, p.z) * smooth(0.46, 0.6, p.y) * smooth(0.86, 0.72, p.y) + 0.12 * Math.sin(p.u * 260) * Math.sin(p.v * 230)];
    legs(c, 'main', { leg: STRAIGHT.wider(-0.001), paint: worn, fold: folds([0.5, 0.0045, 0.9, 0.7, 0.05], [0.15, 0.0045, 1.0, 0.4, 0.035], [0.83, 0.004, 1.2, -0.9, 0.04]) });
    lines(c, [[0.05, 0.0055], [-0.05, 0.0055]], 'tan', { leg: STRAIGHT, low: 0.12 });
    c.both((s) => c.on(side(s, 'leg'), () => legBand(c, 0.066, 0.113, 0.0065, '#aeb9d2', { to: '#c6cfe2', leg: STRAIGHT, seg: 12, sink: 0.008, name: 'turn-up', fine: 1, paint: ({ x, z, y }) => (Math.abs(y - 0.105) < 0.0024 || (Math.abs(z + 0.0) < 0.004 && Math.abs(x) > 0.1) ? 'tan' : null) })));
    c.on('trunk', () => {
      for (const s of [-1, 1]) {
        c.stroke(HIPS, [[s * 0.075, 1.0], [s * 0.09, 0.965], [s * 0.15, 0.945]], 0.0055, 'tan');
        c.patch(HIPS, [[s * 0.045, 0.905, s * 0.115, 0.905], [s * 0.035, 0.925, s * 0.125, 0.925], [s * 0.035, 0.985, s * 0.125, 0.985]], 'main', { back: true, lift: 0.007, thick: 0.006, across: 2, name: 'pocket', until: 1, paint: ({ v }) => (v > 0.066 && v < 0.071 ? 'tan' : null) });
      }
    });
  },

  // For under a kurta, and for anything else.
  narrow: (c) => legs(c, 'main', churi({})),

  // Wide at the hip, drawn in at the ankle.
  shalwar: (c) => legs(c, 'main', { leg: SHALWAR, fold: folds([0.2, 0.006, 1.4, 0.2, 0.06], [0.42, 0.005, 1.1, 0.5, 0.08], [0.68, 0.005, 1.0, -0.6, 0.09]), paint: ({ y }) => (Math.abs(y - 0.142) < 0.003 ? ['mainLo', 0.7] : null) }),

  kurtaSkirt(c) {
    legs(c, 'cream', { low: 'creamLo', ...churi({ under: 0.47 }) });
    const band = ({ x, z, y }) => border(GOLD, Math.atan2(x, z) * 0.2, (y - 0.485) / 0.046, 0.042);
    const K = drawnIn(KURTA);
    gown(c, 'main', { form: K, hem: 0.47, top: 0.98, low: 'mainMid', waves: 0.005, paint: band });
    slits(c, 0.47, 0.8, 'mainLo', { form: K });
  },

  kameezSkirt(c) {
    legs(c, 'cream', { low: 'creamLo', leg: SHALWAR.wider(-0.012), under: 0.47 });
    const print = flowers('cream', 0.072, GOLD);
    const K = drawnIn(GOWN);
    gown(c, 'main', { form: K, hem: 0.47, top: 0.98, low: 'mainMid', paint: (p) => border(GOLD, Math.atan2(p.x, p.z) * 0.2, (p.y - 0.482) / 0.055, 0.048) || (p.y > 0.55 ? astride(print)(p) : null) });
    slits(c, 0.47, 0.82, GOLD, { width: 0.012, form: K });
  },

  thobeSkirt(c) {
    legs(c, 'white', { low: 'cream', leg: STRAIGHT, fine: 0.4, under: 0.15 });
    lowerHalf(c, 0.15, { waves: 0.009, fold: hanging(0.98, 0.4, 0.008, 8) });
  },

  // Wide enough to run in, with pockets that hold a book.
  abayaSkirt(c) {
    legs(c, 'mainMid', { low: 'mainLo', leg: STRAIGHT, fine: 0.4, under: 0.12 });
    lowerHalf(c, 0.115, { waves: 0.013, fold: hanging(0.98, 0.35, 0.009, 7) });
    // Two pockets sewn on in front, for somebody who has things to do. Printed on: as cloth of their own they came apart when she walks.
    c.on('skirt', () => { for (const s of [-1, 1]) {
      const [x0, x1] = [s * 0.066, s * 0.168];
      c.patch(GOWN, [[x0, 0.672, x1, 0.672], [x0, 0.79, x1, 0.79]], 'mainMid', { to: 'mainHi', lift: 0.006, across: 4 });
      c.stroke(GOWN, [[x0, 0.79], [x0, 0.67], [x1, 0.67], [x1, 0.79]], 0.0065, 'mainLo', { lift: 0.0085 });
      c.stroke(GOWN, [[x0, 0.79], [x1, 0.79]], 0.004, 'mainLo', { lift: 0.0085 });
      c.stroke(GOWN, [[x0, 0.77], [x1, 0.77]], 0.003, 'mainLo', { lift: 0.0085 });
    } });
  },

  // One length of checked cotton, folded over in front.
  macawiis(c) {
    legs(c, 'white', { low: 'cream', leg: LEGGINGS, fine: 0.4, under: 0.19 });
    const W = drawnIn(new Form([[0.14, 0.224, 0.178, 0.186, 2.4], [0.3, 0.219, 0.173, 0.181, 2.4], [0.5, 0.212, 0.167, 0.174, 2.45], [0.7, 0.205, 0.159, 0.167, 2.5], [0.84, 0.196, 0.151, 0.16, 2.5]]));
    gown(c, 'main', { form: W, hem: 0.19, top: 0.97, waves: 0.004, lining: 'mainLo', name: 'macawiis', fold: hanging(1.0, 0.5, 0.005, 7), paint: astride(check('main', 'mainMid', 'cream', 0.115)) });
    c.on('skirt', () => c.stroke(W, [[-0.075, 0.2], [-0.07, 0.6], [-0.055, 0.89]], 0.007, 'mainLo', { lift: 0.01 }));
  },
};

/** Suede: rubbed one way here, the other way there. */
const rubbed = (k = 0.35) => (p) => { const v = Math.sin(p.u * 70 + 2 * Math.sin(p.v * 90)) * Math.sin(p.v * 110 + 1.5 * Math.sin(p.u * 60)); return v > 0 ? ['mainHi', k * v] : ['mainLo', -k * 0.8 * v]; };
/** Fat laces over a tongue. t: their number at this place, or -1. */
const laced = ({ x, z, y }, n = 4, from = 0.05, gap = 0.0195, wide = 0.027, fat = 0.24) => { const across = Math.abs(Math.abs(x) - 0.1); if (z < from || across > wide || y < 0.05) return false; const t = (z - from) / gap; return t < n && Math.abs(t - Math.floor(t) - 0.45) < fat; };
const tongue = ({ x, y, z }, wide = 0.02) => z > 0.03 && y > 0.079 - 0.02 * smooth(0.1, 0.16, z) && Math.abs(Math.abs(x) - 0.1) < wide + 0.006 * smooth(0.05, 0.1, z);

export const FEET = {
  // Canvas, elastic, a sole like a biscuit.
  plimsolls: (c) => shoe(c, { sole: { h: 0.026, color: 'cream', to: 'white', out: 0.002 }, slim: 0.97, low: 0.018, paint: (p) => { const across = Math.abs(Math.abs(p.x) - 0.1); if (p.z > 0.03 && p.z < 0.088 && across > 0.012 && across < 0.034 && p.y > 0.05) return Math.sin(p.z * 1500) > 0 ? 'mainLo' : 'mainLine'; return p.z > 0.15 && p.y < 0.052 ? 'cream' : ['mainMid', 0.25 * Math.max(0, Math.sin(p.u * 420) * Math.sin(p.v * 420))]; } }),

  // A bubble under the heel that one can look into.
  bubbles: (c) => shoe(c, {
    sole: { h: 0.05, color: 'bubbleLo', to: 'white', out: 0.006, gloss: 0.4, paint: ({ x, y, z, u }) => { const heel = z < 0.004 && z > -0.099; const ball = z > 0.108 && z < 0.176; if ((heel || ball) && y > 0.0105 && y < 0.0345 && Math.abs(Math.abs(x) - 0.1) > 0.02) return y > 0.032 || y < 0.013 || Math.abs(Math.sin(u * 118)) < 0.24 ? '#7f97b8' : y > 0.0245 ? '#f4fbff' : '#bfe0f4'; return y > 0.038 && y < 0.0415 ? 'mainSoft' : null; } },
    paint(p) {
      const { x, y, z } = p;
      if (laced(p, 4.1, 0.05, 0.0195, 0.03, 0.2)) return 'white';
      if (tongue(p)) return ['mainMid', 0.9];
      if (z < -0.06 && y < 0.128) return y > 0.09 ? 'mainMid' : 'white';
      // Three waves along the side, and a guard round the toes.
      const wave = 0.062 + 0.012 * Math.sin((z + 0.02) * 32);
      for (const [k, w] of [[0, 0.0034], [0.0125, 0.0034], [0.025, 0.0034]]) if (Math.abs(y - wave - k - Math.max(0, -z) * 0.12) < w && z > -0.06 && z < 0.115 && Math.abs(Math.abs(x) - 0.1) > 0.03) return k ? 'mainLo' : 'white';
      if (y < 0.054 + 0.018 * smooth(0.12, 0.19, z)) return 'mainMid';
      return y > 0.134 ? 'mainMid' : ['mainMid', 0.3 * Math.max(0, Math.sin(p.u * 520) * Math.sin(p.v * 520))];
    },
  }),

  // Fat laces, not one crease.
  flats: (c) => shoe(c, { sole: { h: 0.034, color: 'cream', to: 'white', out: 0.0035, paint: ({ y }) => (Math.abs(y - 0.0265) < 0.0018 ? 'shoeLo' : null) }, gloss: 0.42, slim: 0.99, paint: (p) => {
    if (laced(p, 4.2, 0.05, 0.02, 0.03, 0.31)) return 'white';
    if (laced({ ...p, z: p.z + 0.0036 }, 4.2, 0.05, 0.02, 0.031, 0.34)) return ['mainLo', 0.7];
    if (tongue(p, 0.024)) return ['mainMid', 1];
    const { x, y, z } = p;
    const across = Math.abs(Math.abs(x) - 0.1);
    if (y < 0.041) return ['mainLo', 0.75];
    if (z > 0.142 && z < 0.178 && across < 0.024 && Math.hypot(((z * 100) % 1.2) - 0.6, ((across * 100 + 5) % 1.2) - 0.6) < 0.28) return 'mainLo';
    if (across > 0.031 && across < 0.0345 && z > 0.03 && z < 0.135) return ['mainLo', 0.6];
    if (Math.abs(z + 0.045 + (y - 0.09) * 0.4) < 0.0022 || (z < -0.05 && Math.abs(y - 0.106) < 0.0022)) return ['mainLo', 0.65];
    return z < -0.05 && y > 0.106 ? 'mainMid' : null;
  } }),

  // Slim, on a gum sole.
  suedes: (c) => shoe(c, { sole: { h: 0.03, color: 'tanLo', to: 'tan', out: 0.002, paint: ({ y, u }) => (y < 0.02 && Math.abs(Math.sin(u * 190)) < 0.3 ? 'tanLo' : null) }, gloss: 0, slim: 0.94, low: 0.008, paint: (p) => {
    const { x, y, z } = p;
    const across = Math.abs(Math.abs(x) - 0.1);
    if (laced(p, 4.4, 0.048, 0.0185, 0.026, 0.2)) return 'cream';
    if (tongue(p, 0.018)) return ['mainMid', 0.8];
    if (z < -0.06 && y > 0.07) return 'cream';
    // The T over the toes, and two bars across the side.
    if ((z > 0.145 && across < 0.0115) || (z > 0.142 && z < 0.152)) return 'mainMid';
    if (across > 0.03 && z > -0.012 && z < 0.09 && [0, 0.03].some((k) => Math.abs(z - 0.02 - k - (y - 0.07) * 0.5) < 0.0052) && y < 0.1) return 'cream';
    return rubbed()(p);
  } }),

  // White socks pulled up, one band over the instep.
  slides(c) {
    c.both((s) => c.on(side(s, 'foot'), () => {
      const sock = [[0.034, 0.045, 0.16, -0.078], [0.06, 0.05, 0.158, -0.084], [0.085, 0.046, 0.118, -0.084], [0.105, 0.043, 0.085, -0.082], [0.13, 0.046, 0.062, -0.078], [0.16, 0.052, 0.056, -0.07]];
      const n = Math.round(c.sides(13) / 2) * 2;
      c.grid(sock.map(([y, w, zf, zb]) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2 - Math.PI; const [q, k] = [Math.sin(a), Math.cos(a)]; const z = (zf + zb) / 2 + Math.sign(k) * Math.abs(k) ** 0.9 * ((zf - zb) / 2); return [-0.1 + Math.sign(q) * Math.abs(q) ** 0.8 * w * (z > 0.1 ? 1.06 : 1), y, z]; }).flat()), 'cream', { to: 'white', closed: true, base: 'round', top: null, name: 'sock', care: 2, fold: (p) => 0.0014 * Math.sin(p.v * 210) * smooth(0.1, 0.16, p.y) });
      const band = (z) => Array.from({ length: 9 }, (_, i) => { const a = ((i / 8) * 2 - 1) * 1.62; return [-0.1 + Math.sin(a) * 0.066, 0.032 + Math.max(0, Math.cos(a)) ** 0.62 * (0.058 - (z - 0.07) * 0.24), z + 0.012 * Math.cos(a)]; });
      const rows = [[0.05, -0.004], [0.052, 0.005], [0.09, 0.007], [0.128, 0.005], [0.13, -0.004]].map(([z, l]) => band(z).map(([x, y, q]) => [-0.1 + (x + 0.1) * (1 + l * 9), y + l, q]).flat());
      c.grid(rows, 'mainMid', { to: 'main', name: 'strap', care: 2.5, up: [0, 1, 0], gloss: 0.25, fine: 1.2, paint: (p) => (p.z > 0.074 && p.z < 0.108 && Math.abs(Math.abs(p.x) - 0.1) < 0.034 && [0, 1, 2].some((k) => Math.abs(Math.abs(p.x) - 0.1 - (k - 1) * 0.02) < 0.0055) ? 'print' : null) });
    }));
    shoe(c, { sole: { h: 0.036, color: 'mainMid', to: 'main', out: 0.004, flat: true, paint: ({ y, u }) => (y < 0.03 && y > 0.004 && Math.abs(Math.sin(u * 95)) < 0.18 ? ['mainLo', 0.6] : null) }, upper: false });
  },

  // Laces open, tongue out.
  boots: (c) => {
    shoe(c, { sole: { h: 0.052, color: 'sole', to: 'sole', out: 0.007, paint: ({ y, u }) => (y > 0.043 ? 'tan' : y < 0.022 && Math.abs(Math.sin(u * 105)) < 0.45 ? 'leather' : null) }, gloss: 0, round: 1.05, paint: (p) => { const { x, y, z } = p; const across = Math.abs(Math.abs(x) - 0.1); if (laced(p, 4.1, 0.05, 0.02, 0.026, 0.17)) return 'leatherHi'; if (tongue(p, 0.017)) return ['mainLo', 0.8]; if (Math.abs(z - 0.122 - across * 0.5) < 0.0022 && y > 0.05) return ['mainLo', 0.8]; return rubbed(0.3)(p); } });
    only(c, 'leg=narrow', () => c.both((s) => c.on(side(s, 'leg'), () => {
      const B = new Form([[0.115, 0.062, 0.07, 0.073, 2.2], [0.15, 0.064, 0.068, 0.07, 2.2], [0.195, 0.068, 0.07, 0.074, 2.2], [0.215, 0.072, 0.075, 0.078, 2.2], [0.23, 0.071, 0.074, 0.077, 2.2]]);
      const at = (a, y, l = 0) => { const p = B.point(a, y, l); return [p[0] - 0.1, p[1], p[2] - 0.004]; };
      const open = 0.36;
      const row = (y, l) => Array.from({ length: 13 }, (_, i) => at(open + (i / 12) * (Math.PI * 2 - 2 * open), y, l)).flat();
      c.grid([row(0.112, 0), row(0.15, 0), row(0.19, 0.001), row(0.194, 0.006), row(0.226, 0.007), row(0.233, 0.001), row(0.222, -0.01)], 'mainMid', { to: 'main', name: 'boot', care: 2, paint: (p) => (p.y > 0.194 ? 'mainLo' : rubbed(0.3)(p)) });
      c.grid([[0.108, 0.004], [0.16, 0.006], [0.22, 0.02], [0.258, 0.034]].map(([y, l]) => [-0.5, -0.25, 0, 0.25, 0.5].flatMap((a) => at(a, Math.min(0.23, y), l - Math.abs(a) * 0.012).map((v, k) => (k === 1 ? y : v)))), 'mainMid', { to: 'mainSoft', name: 'tongue', up: [0, 0, 1], care: 1.4 });
      for (const y of [0.15, 0.178]) c.sweep([-0.42, 0, 0.42].map((a) => [...at(a, y, 0.013 - 0.008 * Math.abs(a)), 0.0042]), 'leatherHi', { seg: 4, name: 'lace', until: 0, fine: 0.5 });
    })));
  },

  // Like two hugs, until it rains.
  fluffies(c) {
    shoe(c, { sole: { h: 0.03, color: 'creamLo', to: 'cream', out: 0.004 }, gloss: 0, round: 1.09, paint: (p) => { const { x, y, z } = p; const across = Math.abs(Math.abs(x) - 0.1); if ((z > 0.0 && across < 0.0035) || (z < -0.05 && across < 0.0035) || (Math.abs(z - 0.066 - (y - 0.06) * 0.5) < 0.003 && z < 0.12)) return ['mainLo', 0.7]; return rubbed(0.3)(p); } });
    only(c, 'leg=narrow', () => c.both((s) => c.on(side(s, 'leg'), () => {
      const B = new Form([[0.1, 0.066, 0.076, 0.076], [0.16, 0.069, 0.072, 0.077], [0.24, 0.075, 0.074, 0.085], [0.325, 0.083, 0.081, 0.095]]);
      legBand(c, 0.1, 0.325, 0.002, 'mainMid', { to: 'main', leg: B, seg: 13, mids: 3, sink: 0.004, name: 'boot', care: 1.6, fold: (p) => 0.003 * Math.sin(p.v * 70 + 2 * Math.sin(p.u * 14)), paint: (p) => (Math.abs(Math.abs(p.x) - 0.1) < 0.0035 ? ['mainLo', 0.7] : rubbed(0.3)(p)) });
      legBand(c, 0.308, 0.352, 0.014, 'creamLo', { to: 'cream', leg: B, seg: 13, mids: 1, sink: 0.02, edge: 0.012, name: 'wool', fold: wool, gloss: 0, care: 1.6 });
    })));
  },

  slippers: (c) => slippers(c, { cloth: 'mainMid', light: 'main' }),

  // Polished: one can hear them coming.
  brogues: (c) => shoe(c, { sole: { h: 0.026, color: 'ink', to: 'leather', out: 0.004, heel: 0.01 }, gloss: 0.72, slim: 0.92, low: 0.02, long: 0.006, paint: (p) => {
    const { x, y, z } = p;
    const across = Math.abs(Math.abs(x) - 0.1);
    if (laced(p, 3.2, 0.046, 0.0165, 0.017, 0.2)) return 'ink';
    if (z > 0.036 && z < 0.1 && across < 0.012 && y > 0.06) return ['mainLo', 0.9];
    // Wings over the toes, sewn on with holes punched along the edge.
    const wing = 0.138 - across * 1.15;
    const d = z - wing;
    if (Math.abs(d) < 0.0018) return ['mainLine', 0.9];
    if (Math.abs(d - 0.0068) < 0.0028 && Math.abs(Math.sin(across * 560)) > 0.55) return 'mainLine';
    if (z > 0.17 && Math.hypot(((z * 100) % 1) - 0.5, ((across * 100 + 5) % 1) - 0.5) < 0.24) return 'mainLine';
    if (z < -0.045 && Math.abs(z + 0.048) < 0.002) return ['mainLine', 0.8];
    return d > 0 ? ['mainMid', 0.35] : null;
  } }),
};
