// What people wear on top of their clothes and around them: collars laid open, chains, bags, scarves, bangles, wool, padding.
import { Form } from './cloth.mjs';
import { NECK, collar, side } from './coats.mjs';
import { SLEEVE, armBand, onSleeve } from './limbs.mjs';

const TAU = Math.PI * 2;
const PI = Math.PI;

/** A T-shirt in the opening of a jacket, with a round neck. y0: where the zip ends, half: half its width at the top. */
export function tee(c, F, { y0, half, color = 'white', low = 'cream', thick = 0 }) {
  const at = (t) => y0 + (1.455 - y0) * t;
  c.on('trunk', () => {
    c.patch(F, [[-0.004, y0, 0.004, y0], ...[[0.35, 0.5], [0.7, 0.85], [1, 1]].map(([t, k]) => [-half * k, at(t), half * k, at(t)])], color, { lift: 0.0075, across: 4, thick, care: 2, name: 'tee' });
    c.patch(F, [[-0.03, 1.415, 0.03, 1.415], [-0.05, 1.43, 0.05, 1.43], [-0.062, 1.455, 0.062, 1.455], [-0.064, 1.474, 0.064, 1.474]], 'skinLo', { lift: 0.0095, across: 4, thick, care: 2, name: 'throat' });
    c.sweep(Array.from({ length: 9 }, (_, i) => { const u = i / 4 - 1; const x = u * 0.066; const y = 1.412 + 0.05 * Math.abs(u) ** 2.4; return [...F.point(F.angle(x, y), y, 0.0065), 0.0075, 0.005]; }), low, { seg: 4, until: 0, name: 'neckline', fine: 0.6 });
  });
}

/** The two halves of an open zip and the collar they end in, folded outwards. */
export function openCollar(c, F, { y0, color, to, wide = 0.03 }) {
  c.on('trunk', () => {
    for (const s of [-1, 1]) {
      const at = (x, y, l, r, t) => [...F.point(F.angle(s * x, y), y, l), r, t];
      const k = (1.43 - y0) / 0.215;
      c.sweep([at(0.004, y0, 0.006, 0.008, 0.006), at(0.034 * k, y0 + 0.09 * k, 0.01, wide * 0.5, 0.009), at(0.062 * k + 0.014, y0 + 0.17 * k, 0.012, wide, 0.011), at(0.1, 1.44, 0.012, wide * 0.95, 0.012)], color, { to, seg: 7, steps: 2, face: [0, 0, 1], name: 'lapel', fine: 0.8 });
    }
  });
  collar(c, color, { y0: 1.442, y1: 1.505, lift: 0.024, gap: 0.8, to, flare: 0.012 });
}

/** A gold chain that lies on the chest, with a plate on which three towers stand. */
export function chain(c, F, { y = 1.338, r = 0.0088 } = {}) {
  const p = (x, v, l = 0.012) => [...F.point(F.angle(x, v), v, l), r];
  const half = [p(0, y, 0.014), p(0.034, y + 0.02), p(0.066, y + 0.068), p(0.084, y + 0.11, 0.01)];
  const o = { gloss: 0.95, until: 1 };
  c.on('trunk', () => {
    c.sweep([...half.slice(1).reverse().map(([x, ...q]) => [-x, ...q]), ...half], 'brass', { to: 'brassHi', steps: 2, seg: 5, name: 'chain', fine: 0.7, ...o });
    const z = F.point(0, y - 0.04, 0.012)[2];
    c.group([0, y - 0.042, z], [-0.08, 0, 0], () => {
      c.box(0.062, 0.056, 0.012, 'brass', { to: 'brassHi', bevel: 0.004, name: 'plate', fine: 1.6, paint: ({ x, y: v, nz }) => { const k = Math.round(x / 0.018); return nz > 0.6 && Math.abs(k) < 2 && Math.abs(x - k * 0.018) < 0.0058 && v > y - 0.062 && v < y - 0.042 + [-0.004, 0.004, 0.014][k + 1] ? 'ownLo' : null; }, ...o });
    });
  });
}

/** A small bag worn across the chest, its strap over the left shoulder. */
export function bag(c, F) {
  c.on('trunk', () => {
    const line = (pts, back, l) => pts.map(([x, y]) => [...F.point(F.angle(x, y, back), y, l), 0.0125, 0.0045]);
    c.sweep([...line([[-0.118, 1.13], [-0.06, 1.22], [0.012, 1.32], [0.075, 1.41], [0.102, 1.45]], false, 0.009), [0.112, 1.485, 0, 0.0125, 0.0045], ...line([[0.102, 1.45], [0.074, 1.4], [0.042, 1.35], [0.006, 1.3], [-0.03, 1.25], [-0.066, 1.2], [-0.1, 1.15], [-0.14, 1.12]], true, 0.011)], 'ink', { seg: 4, face: [0, 0.4, 0.9], name: 'strap', fine: 0.4 });
    c.group(F.point(F.angle(-0.058, 1.19), 1.19, 0.03), [0.02, -0.36, -0.42], () => {
      c.box(0.15, 0.1, 0.05, 'knit', { to: 'knitHi', bevel: 0.014, name: 'bag' });
      c.box(0.11, 0.05, 0.018, 'knitHi', { p: [0, -0.012, 0.028], bevel: 0.006, name: 'bag', until: 1 });
      c.box(0.12, 0.007, 0.006, 'silver', { p: [0, 0.028, 0.026], bevel: 0, until: 0, fine: 0.5, gloss: 0.7, name: 'zip' });
    });
  });
}

/** Four slices short of a loaf, hanging out of the right pocket. */
export function bread(c, F) {
  c.on('trunk', () => c.group(F.point(F.angle(-0.135, 1.0), 1.0, 0.014), [0.12, -0.6, 0.12], () => {
    c.box(0.082, 0.088, 0.034, 'white', { p: [0, -0.01, 0], bevel: 0.01, to: 'cream', name: 'bag', paint: ({ y }) => (Math.abs(y - 0.985) < 0.013 ? 'own' : null) });
    for (const [x, y, t] of [[-0.018, 0.05, 0.2], [0.02, 0.056, -0.25]]) c.box(0.052, 0.056, 0.014, 'tan', { p: [x, y, 0], r: [0, 0, t], bevel: 0.006, name: 'slice', until: 1, paint: ({ nz, nx }) => (Math.abs(nz) + Math.abs(nx) > 1.05 ? 'bread' : null) });
  }));
}

/** A string of pearls round the neck. */
export function pearls(c) {
  c.on('trunk', () => {
    const B = new Form([[1.47, 0.09, 0.098, 0.098], [1.53, 0.086, 0.094, 0.092]]);
    for (let i = -3; i <= 3; i++) c.orb(B.point(i * 0.2, 1.487 + Math.abs(i) * 0.004, 0.002), 0.0125, 'pearl', { seg: 6, gloss: 0.7, until: i % 2 ? 0 : 1, name: 'pearl', fine: 0.7, care: 60 });
  });
}

/** Bangles on the wrist. side: 1 right, -1 left. */
export function bangles(c, s, colors, { y = 0.905, form = SLEEVE, lift = -0.012 } = {}) {
  c.group([0, 0, 0], [0, 0, 0], () => c.on(side(s, 'arm'), () => colors.forEach((color, i) => armBand(c, y + i * 0.0105, y + i * 0.0105 + 0.0085, lift, color, { form, seg: 10, sink: 0.028, edge: 0.0025, gloss: 0.9, name: 'bangle', until: i ? 0 : 1, fine: 0.7 }))), [s, 1, 1]);
}

/** Woolly edging round a Form. */
export function fleece(c, F, y0, y1, { lift = 0.014, seg = 16, arc, bone = 'trunk', low = 'creamLo', color = 'cream', ...o } = {}) {
  c.on(bone, () => c.band(F, y0, y1, lift, low, { to: color, seg, arc, mids: 1, edge: 0.008, flare: (k, a) => 0.01 * Math.sin(PI * k) + 0.004 * Math.sin(a * 11 + k * 5), name: 'fleece', fold: wool, gloss: 0, ...o }));
}
export const wool = ({ u, v }) => 0.0022 * Math.sin(u * 210 + Math.sin(v * 170) * 1.4) * Math.sin(v * 230 + Math.sin(u * 120) * 1.7);

/** A knitted scarf: once round the neck, both ends down the front. */
export function scarf(c, F, color = 'main', low = 'mainMid') {
  const knit = ({ v }) => 0.0012 * Math.sin(v * 330);
  c.on('trunk', () => {
    for (const [turn, y, lift, r] of [[0, 1.462, 0.034, 0.026], [0.4, 1.492, 0.026, 0.024]]) {
      c.sweep(Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * TAU; return [...NECK.point(a, y - 0.024 * Math.cos(a - turn), lift), r, 0.02]; }), low, { to: color, seg: 6, face: [0, 0.4, 1], base: null, top: null, name: 'scarf', fold: ({ u }) => 0.0012 * Math.sin(u * 330) });
    }
    for (const [x, x1, y1, l] of [[-0.03, -0.052, 1.09, 0.03], [0.026, 0.047, 1.14, 0.024]]) {
      const at = (t) => { const y = 1.445 + (y1 - 1.445) * t; const X = x + (x1 - x) * t; return [...F.point(F.angle(X, y), y, l - 0.012 * t), 0.036, 0.0095]; };
      c.sweep([at(0), at(0.2), at(0.5), at(0.8), at(1)], low, { to: color, seg: 6, face: [0, 0, 1], name: 'scarf', fold: knit, paint: ({ y }) => (y < y1 + 0.028 && Math.sin(y * 900) > 0.2 ? 'mainLo' : null) });
    }
  });
}

/** Lapels of a jacket that is open at the front, from the button up to the shoulders. */
export function lapels(c, F, y0, color, to, { wide = 0.04, thick = 0.008, x = 0.012, ...o } = {}) {
  c.on('trunk', () => {
    for (const s of [-1, 1]) {
      const at = (X, y, l, r, t) => [...F.point(F.angle(s * X, y), y, l), r, t];
      const h = 1.45 - y0;
      c.sweep([at(x, y0, 0.004, 0.012, thick * 0.6), at(x + 0.026, y0 + 0.25 * h, 0.008, wide * 0.7, thick), at(x + 0.056, y0 + 0.55 * h, 0.01, wide, thick), at(x + 0.086, y0 + 0.83 * h, 0.012, wide * 1.05, thick * 1.1), at(x + 0.094, 1.45, 0.014, wide * 0.8, thick * 1.1)], color, { to, seg: 7, face: [0, 0, 1], name: 'lapel', ...o });
    }
  });
}

/** The hood of a hoodie, lying on the back. */
export function hoodDown(c, low = 'marlLo', to = 'marlHi') {
  c.on('trunk', () => c.loft([[1.365, 0.03, 0.012, 0.012, 2.2, -0.16], [1.385, 0.09, 0.022, 0.028, 2.2, -0.154], [1.42, 0.126, 0.04, 0.044, 2.3, -0.142], [1.46, 0.13, 0.056, 0.054, 2.3, -0.122], [1.505, 0.116, 0.06, 0.046, 2.2, -0.098], [1.522, 0.092, 0.05, 0.03, 2.2, -0.092]], low, { to, seg: 14, top: 'flat', name: 'hood' }));
}

/** A pocket with a flap, sewn on. x0 to x1, y0 to y1; the flap covers the top. */
export function pocket(c, F, x0, x1, y0, y1, { color = 'mainMid', flap = 'mainLo', bone = 'trunk', deep = 0.032, button = null, lift = 0.013 } = {}) {
  c.on(bone, () => {
    c.patch(F, [[x0, y0, x1, y0], [x0, y1, x1, y1]], color, { lift, thick: lift + 0.004, across: 2, name: 'pocket', until: 1 });
    if (flap) c.patch(F, [[x0 - 0.004, y1 - deep, x1 + 0.004, y1 - deep], [x0 - 0.004, y1 + 0.006, x1 + 0.004, y1 + 0.006]], flap, { lift: lift + 0.006, thick: lift + 0.004, across: 2, name: 'pocket', until: 1 });
    if (button) c.button(F, (x0 + x1) / 2, y1 - deep * 0.55, 0.008, button, { lift: lift + 0.007, until: 0 });
  });
}

/** Strips that throw light back, painted on: yellow with a pale line in the middle. */
export function reflective(c, F, y, h, { seg = 20, bone = 'trunk', lift = 0.01 } = {}) {
  const n = c.sides(seg);
  const strip = (k, color, up) => c.grid([-1, 1].map((s) => Array.from({ length: n }, (_, i) => F.point((i / n) * TAU, y + s * h * k, up)).flat()), color, { closed: true, flat: true, gloss: 0.7 });
  c.on(bone, () => { strip(1, 'flashEdge', lift); strip(0.52, 'flash', lift + 0.002); });
}
/** The same round the sleeve. */
export function armStrip(c, y, h, colors = ['flashEdge', 'flash'], { form = SLEEVE, lift = 0.01, gloss = 0.7 } = {}) {
  const n = 16;
  colors.forEach((color, j) => c.grid([-1, 1].map((s) => Array.from({ length: n }, (_, i) => onSleeve(form, y + s * h * (j ? 0.52 : 1), (i / n) * TAU, lift + j * 0.002)).flat()), color, { closed: true, flat: true, gloss }));
}
