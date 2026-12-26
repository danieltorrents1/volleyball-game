// The heads of the eighteen: everything above the collar that is their own. What sits on a head comes from headwear.mjs and
// fits everybody. A head is drawn in pieces, because hats, hoods and masks hide some of them; `only` says when each is to be seen
// (the words are those of `company` in shared/wear.js).
//
// Moods: what 1 means, and what the page feeds the morphs with (f = `state.face` of shared/figure.js):
//   shutLeft, shutRight   the lid of THEIR left (right) eye lies on the lower one        f[2] and f[3], at least 0.35 * f[9] (squint)
//   open                  the jaw is down as far as a shout takes it                     min(1, f[4] + 0.35 * f[8])
//   angry                 inner ends of the brows down over the nose                     f[5]
//   pain                  inner ends up                                                  f[6]
//   teeth                 lips parted and pulled wide, both rows of teeth show           f[7]
//   gazeLeft, gazeUp      the eyes as far as they go, -1 = right, down                   f[0] / 0.6 and f[1] / 0.4
// `wool` is no mood: somebody pulls something over their nose, and it gives way.
import { ear, feelings, grown, mouthful, neck, skin, step, surface } from './face.mjs';
import { brows, eyes } from './eyes.mjs';
import { ANY, FACES } from './faces.mjs';
import { beard, curls, grooves, moustache, plait, scalp } from './hair.mjs';
import { drape, sheet, rim } from './hoods.mjs';
import { drops, glasses } from './trinkets.mjs';

/** Everything that fn draws is only to be seen when this is true: 'face=bare,sides'. Several conditions with a space in between. */
export function only(c, when, fn) {
  const first = c.shapes.length;
  fn();
  for (const s of c.shapes.slice(first)) s.o = { ...s.o, when };
}
/** Drawn for its shadow on the rest, and left out of the file: somebody else brings it. */
export function ghost(c, fn) {
  const first = c.shapes.length;
  fn();
  for (const s of c.shapes.slice(first)) s.o = { ...s.o, ghost: true };
}

const HENNA = '#a8481c';
/** Hair is pressed flat where a hat sits on it. */
const flat = (k) => (a, y) => k * (1 - 0.55 * step(1.735, 1.79, y));
/** What shows of somebody's hair below a hat. */
const below = (c, P, S, { lift = 0.009, ...o } = {}) => scalp(c, P, S, { open: true, top: 1.835, temple: 1.2, burns: 1.68, wide: 0.15, ear: 1.75, nape: 1.615, shade: false, ...o, lift: flat(lift) });
/** The hairline of somebody whose hair is drawn back tightly. */
const SLEEK = [[0, 1.858], [0.35, 1.855], [0.7, 1.843], [0.98, 1.818], [1.16, 1.785], [1.27, 1.745], [1.33, 1.712], [1.39, 1.702], [1.47, 1.722], [1.58, 1.748], [1.75, 1.752], [1.92, 1.728], [2.1, 1.66], [2.5, 1.616], [Math.PI, 1.61]];
/** One that a barber has drawn: straight in front, a corner at the temple, round the ear. */
const SHARP = [[0, 1.838], [0.4, 1.838], [0.72, 1.834], [0.86, 1.812], [0.98, 1.782], [1.08, 1.742], [1.16, 1.7], [1.3, 1.7], [1.4, 1.735], [1.55, 1.758], [1.75, 1.752], [1.93, 1.72], [2.08, 1.655], [2.4, 1.628], [Math.PI, 1.624]];
/** Long on top, shaved at the sides: what is short there is painted on the skin (`marks` of faces.mjs). */
const HIGH = [[0, 1.834], [0.28, 1.836], [0.55, 1.832], [0.78, 1.818], [0.98, 1.79], [1.3, 1.787], [1.75, 1.79], [2.2, 1.782], [2.7, 1.772], [Math.PI, 1.768]];

/** Short on top, brushed forward and up, over sides that fade into the skin. front: how far it stands up there. */
function crop(c, P, S, { front = 0.016, high = 0.017, light = '#5a4a43', n = 150 } = {}) {
  const tuft = (a, y) => 0.0045 * Math.sin(a * 9 + y * 60) * Math.sin(a * 4.3 + 1);
  scalp(c, P, S, { edge: HIGH, rows: 5, shade: false, light, fold: curls(0.004, n), lift: (a, y) => { const t = step(1.775, 1.87, y); return 0.004 + t * (high + front * Math.max(0, Math.cos(a)) ** 2 + tuft(a, y)); } });
}
/** Loose curls on top. */
function mop(c, P, S) {
  scalp(c, P, S, { edge: HIGH, rows: 6, shade: false, light: '#5d4a40', fold: curls(0.007, 95), lift: (a, y) => { const t = step(1.775, 1.86, y); return 0.004 + t * (0.034 + 0.008 * Math.sin(a * 6 + y * 40) + 0.007 * Math.sin(a * 11 - y * 70) + 0.008 * Math.max(0, Math.cos(a))); } });
}
/** Cut close all over; the waves run round the crown. */
function waves(c, P, S, { lift = 0.0052, light = '#4a3a33', edge = SHARP, high = 0.0012 } = {}) {
  scalp(c, P, S, { edge, rows: 4, shade: false, light, gloss: 0.2, lift: () => lift, fold: (p) => high * Math.sin(Math.hypot(p.x, (p.z + 0.03) * 0.9, (p.y - 1.93) * 0.6) * 620) });
}
/** Straight hair with a parting in the middle that falls over the ears. */
function curtains(c, P, S, o = {}) {
  scalp(c, P, S, { front: 1.834, temple: 0.92, burns: 1.585, ear: null, nape: 1.572, jag: 0.02, rows: 5, shade: false, light: '#4b3a33', ...o, lift: (a, y) => 0.013 + 0.012 * step(1.74, 1.85, y) - 0.01 * Math.exp(-((a / 0.08) ** 2)) + 0.004 * Math.sin(a * 8) * step(1.72, 1.62, y) });
}
/** Flat top; the fade below it is painted on the skin. */
function flattop(c, P) {
  c.loft([[1.79, 0.149, 0.138, 0.158, 2.3, 0.01], [1.812, 0.1535, 0.1445, 0.1625, 2.5, 0.01], [1.85, 0.1535, 0.148, 0.1625, 2.7, 0.01], [1.892, 0.147, 0.144, 0.156, 2.8, 0.01], [1.916, 0.128, 0.126, 0.136, 2.6, 0.01], [1.926, 0.075, 0.074, 0.08, 2.2, 0.01]], P.hair, { seg: 20, steps: 2, base: null, top: 'round', name: 'hair', care: 1.4, fold: curls(0.0034, 210), paint: ({ u, v }) => ['#4c3a33', 0.5 * step(0.2, 1, Math.sin(u * 210 + 1.7 * Math.sin(v * 126)) * Math.sin(v * 210 + 1.7 * Math.sin(u * 115)))] });
}
const sleek = (c, P, S, light, o = {}) => scalp(c, P, S, { edge: SLEEK, rows: 4, shade: false, light, ...o, lift: (a, y) => 0.0055 + 0.007 * step(0.9, 1.6, a) + 0.003 * step(1.84, 1.88, y) });
const knob = (c, P, p, r, light, o = {}) => c.orb(p, r, P.hair, { seg: 11, name: 'bun', gloss: 0.3, care: 2, fold: (q) => 0.003 * Math.sin(q.u * 70 + q.v * 60), paint: (q) => [light, 0.45 * step(0.2, 1, Math.sin(q.u * 70 + q.v * 60 + 1))], ...o });
/** The dome of a skull that nobody has any hair on. */
const bare = (c, S) => c.loft({ rings: [[1.846, ...S.F.at(1.846).slice(1)], ...S.F.rings.filter((r) => r[0] > 1.852)] }, 'skin', { seg: 16, base: null, top: 'round', name: 'crown', gloss: 0.5, fine: 0.8 });

/** Auntie: parted in the middle, streaked with grey and drawn back into a plait over her shoulder, with gold in ears and nose. */
function parted(c, P, S, top = null) {
  const grey = '#8d8482';
  const streak = (p) => {
    const front = step(0.0, 0.08, p.z);
    if (Math.abs(p.x) < 0.0032 && p.z > 0.02) return { skin: [0.78, 0.66, 0.64] };
    // Strands run from the parting to the ears; the grey ones begin at the temples.
    return [grey, 0.8 * front * step(0.72, 1, Math.sin(p.v * 330 + 1.5 * Math.sin(p.u * 25))) * step(0.02, 0.06, Math.abs(p.x))];
  };
  const edge = [[0, 1.854], [0.16, 1.85], [0.42, 1.836], [0.68, 1.81], [0.9, 1.774], [1.1, 1.738], [1.28, 1.712], [1.44, 1.73], [1.64, 1.746], [1.86, 1.726], [2.05, 1.66], [2.35, 1.615], [2.75, 1.612], [Math.PI, 1.612]];
  const o = { shade: false, light: '#4f423d', paint: streak, fold: (p) => 0.0014 * Math.sin(p.v * 330 + 1.5 * Math.sin(p.u * 25)) };
  if (top) below(c, P, S, { ...o, temple: 1.0, burns: 1.71, lift: 0.0125 });
  else scalp(c, P, S, { ...o, edge, rows: 5, lift: (a, y) => 0.0125 + 0.007 * step(1.7, 1.86, y) - 0.009 * Math.exp(-((a / 0.07) ** 2)) });
}
function braid(c, P) {
  c.orb([0, 1.655, -0.166], [0.056, 0.048, 0.036], P.hair, { seg: 9, name: 'hair', fine: 0.8, gloss: 0.25, fold: (p) => 0.0016 * Math.sin(p.u * 180 + p.v * 90) });
  plait(c, drape(1.42, 1.56), [[0.03, 1.632, -0.186], [0.092, 1.585, -0.15], [0.138, 1.54, -0.09], [0.15, 1.498, -0.008], [0.138, 1.452, 0.07], [0.122, 1.398, 0.13], [0.115, 1.338, 0.162], [0.112, 1.276, 0.174]], 0.037, P.hair, '#6a5a54', 'brass');
}

/** A cloth tied tightly over hair that is never cut and stands up in a knot; the ends are tied at the back. */
export function patka(c, P, S, low = 'mainMid', to = 'main') {
  const holy = { holy: true };
  const edge = [[0, 1.822], [0.3, 1.82], [0.6, 1.812], [0.85, 1.795], [1.05, 1.768], [1.25, 1.735], [1.45, 1.715], [1.7, 1.702], [2.0, 1.686], [2.4, 1.664], [2.8, 1.652], [Math.PI, 1.65]];
  // The cloth runs from the brow to the knot and is drawn together behind it.
  const pulls = (p) => { const a = Math.atan2(p.x, p.z); return 0.0016 * Math.sin(a * 22) * step(1.93, 1.86, p.y) + 0.0018 * Math.sin(p.y * 330 + Math.abs(a) * 7) * step(1.2, 2.6, Math.abs(a)); };
  scalp(c, P, S, { edge, rows: 5, shade: false, color: low, to, light: to, paint: (p) => ['mainLo', 0.5 * step(0.0045, 0.002, Math.abs(p.v - 0.012))], gloss: 0.1, fold: pulls, name: 'patka', care: 1.4, fine: 1, lift: (a, y) => 0.0085 + 0.004 * step(1.76, 1.86, y), ...holy });
  c.loft([[1.876, 0.062, 0.062, 0.062, 2, 0.004], [1.9, 0.056, 0.056, 0.056, 2, 0.008], [1.93, 0.054, 0.054, 0.053, 2, 0.01], [1.955, 0.044, 0.044, 0.043, 2, 0.011], [1.97, 0.024, 0.024, 0.024, 2, 0.011]], low, { to, seg: 12, base: null, top: 'round', name: 'knot', fold: (p) => 0.0016 * Math.sin(p.u * 190), ...holy });
  c.sweep([[-0.03, 1.678, -0.176, 0.013, 0.01], [0, 1.68, -0.183, 0.015, 0.013], [0.03, 1.678, -0.176, 0.013, 0.01]], low, { to, seg: 6, name: 'knot', ...holy });
  for (const s of [-1, 1]) c.sweep([[s * 0.012, 1.676, -0.182, 0.011, 0.006], [s * 0.026, 1.645, -0.186, 0.014, 0.005], [s * 0.034, 1.61, -0.178, 0.013, 0.004]], low, { to, seg: 5, name: 'ends', ...holy });
}

/** What some wear below a headscarf, and below any hat: smooth jersey, close round the face and the neck. */
function undercap(c, S) {
  const F = S.F;
  const at = (a, y) => (y > 1.6 ? F.point(a, y, 0.007) : (() => { const t = step(1.6, 1.5, y); const [p, q] = [F.point(a, Math.max(1.56, y), 0.007), [Math.sin(a) * 0.077, y, Math.cos(a) * 0.077 - 0.003]]; return [p[0] + (q[0] - p[0]) * t, y, p[2] + (q[2] - p[2]) * t]; })());
  const o = { to: 'knitHi', holy: true };
  c.on(drape(1.47, 1.56), () => {
    const edge = sheet(c, at, [1.44, 1.49, 1.53, 1.56, 1.585, 1.85, 1.872], { y: 1.694, h: 0.132, w: 0.93, n: 2.2 }, 'knit', { ...o, name: 'cap', seg: 16, fold: (p) => 0.0012 * Math.sin(p.y * 240) * step(1.6, 1.55, p.y) });
    rim(c, at, edge, 0.006, 'knit', { ...o, n: 20, seg: 4, fine: 0.6 });
  });
}

/** Per face: hair without anything on it, what shows below a hat, whatever is always there, and beards. */
const HAIR = {
  bally: { bare: (c, P, S) => crop(c, P, S), below: (c, P, S) => below(c, P, S, { lift: 0.006, burns: 1.715 }) },
  hood: { bare: mop, below: (c, P, S) => below(c, P, S, { lift: 0.009, burns: 1.7 }) },
  cap: { bare: (c, P, S) => crop(c, P, S, { front: 0.026, high: 0.02, light: '#8a5c3a', n: 90 }), below: (c, P, S) => below(c, P, S, { temple: 1.22, burns: 1.672, wide: 0.13, nape: 1.605, jag: 0.012, lift: 0.0115, light: '#8a5c3a' }) },
  beanie: { bare: (c, P, S) => waves(c, P, S), below: (c, P, S) => below(c, P, S, { temple: 1.24, burns: 1.7, wide: 0.13, nape: 1.625, lift: 0.006 }) },
  bucket: { long: true, bare: curtains, below: (c, P, S) => below(c, P, S, { temple: 1.14, burns: 1.59, ear: null, nape: 1.572, jag: 0.02, lift: 0.016 }), beard: (c, P, S, move) => moustache(c, P, S, move, { wide: 0.055, thick: 0.0145, drop: 0.027, y: 1.6325 }) },
  parka: {
    bare: (c, P, S) => { sleek(c, P, S, '#4a3a33'); c.loft([[1.873, 0.05], [1.884, 0.056], [1.896, 0.05]], '#2c2833', { seg: 10, z: -0.03, name: 'band', fine: 0.6 }); knob(c, P, [0, 1.975, -0.032], [0.122, 0.092, 0.115], '#4a3a33', { fold: curls(0.006, 120), seg: 13 }); },
    below: (c, P, S) => { below(c, P, S, { temple: 1.12, burns: 1.71, lift: 0.0075 }); knob(c, P, [0, 1.668, -0.2], [0.07, 0.064, 0.056], '#4a3a33', { fold: curls(0.006, 120), seg: 10 }); },
  },
  trim: { bare: (c, P) => flattop(c, P), below: () => {} },
  hoops: {
    bare: (c, P, S) => { sleek(c, P, S, '#6d5550'); c.loft([[1.878, 0.036], [1.888, 0.047], [1.902, 0.047], [1.911, 0.036]], '#2c2833', { seg: 10, z: -0.052, name: 'band', fine: 0.6, fold: (p) => 0.0015 * Math.cos(p.u * 260) }); knob(c, P, [0, 1.966, -0.06], [0.082, 0.072, 0.08], '#6d5550', { seg: 13 }); },
    below: (c, P, S) => { below(c, P, S, { temple: 1.12, burns: 1.708, lift: 0.0085, light: '#6d5550' }); knob(c, P, [0, 1.66, -0.19], [0.058, 0.054, 0.046], '#6d5550', { seg: 10 }); },
  },
  helmet: { bare: (c, P, S) => waves(c, P, S, { lift: 0.0035, light: '#5a4a44', high: 0.0003 }), below: (c, P, S) => below(c, P, S, { lift: 0.0045 }) },
  pigeon: { bare: (c, P, S) => crop(c, P, S, { front: 0.03, high: 0.024, light: '#c98a52', n: 70 }), below: (c, P, S) => below(c, P, S, { lift: 0.011, burns: 1.67, jag: 0.012, light: '#c98a52' }) },
  nan: {
    long: true, always: glasses,
    bare: (c, P, S) => scalp(c, P, S, { front: 1.822, temple: 1.0, burns: 1.62, ear: null, nape: 1.602, jag: 0.012, rows: 6, shade: false, light: '#ffffff', fold: curls(0.008, 105), lift: (a, y) => 0.022 + 0.012 * step(1.72, 1.84, y) + 0.006 * Math.sin(a * 9 + y * 55) + 0.005 * Math.sin(a * 5 - y * 80) }),
    below: (c, P, S) => below(c, P, S, { temple: 1.15, burns: 1.61, ear: null, nape: 1.602, jag: 0.014, lift: 0.016, light: '#ffffff', fold: curls(0.006, 105) }),
  },
  gaffer: {
    bare: (c, P, S) => { bare(c, S); scalp(c, P, S, { open: true, top: 1.832, temple: 1.18, burns: 1.645, wide: 0.17, ear: 1.748, nape: 1.605, jag: 0.012, shade: false, light: '#e4e0de', lift: (a, y) => 0.0125 * (1 - 0.8 * step(1.8, 1.832, y)) }); },
    below: (c, P, S) => below(c, P, S, { temple: 1.18, burns: 1.645, wide: 0.17, ear: 1.748, nape: 1.605, jag: 0.012, lift: 0.0125, light: '#e4e0de' }),
    beard: (c, P, S, move) => moustache(c, P, S, move, { wide: 0.066, thick: 0.0215, drop: 0.047, y: 1.6365, light: '#e4e0de' }),
  },
  turban: { bare: (c, P, S) => patka(c, P, S, 'navyLo', 'navy'), below: (c, P, S) => patka(c, P, S, 'navyLo', 'navy'), beard: (c, P, S, move) => { beard(c, P, S, move, { long: 0.05, thick: 0.017, cheek: 0.6, point: 0.45 }); moustache(c, P, S, move, { wide: 0.058, thick: 0.0145, drop: 0.021 }); } },
  kurta: { bare: (c, P, S) => crop(c, P, S), below: () => {}, beard: (c, P, S, move) => { beard(c, P, S, move, { long: 0.006, thick: 0.0075, cheek: 0.35, point: 0.2 }); moustache(c, P, S, move, { wide: 0.049, thick: 0.0088, drop: 0.021, y: 1.6335 }); } },
  thobe: { bare: (c, P, S) => scalp(c, P, S, { edge: SHARP, rows: 5, shade: false, light: '#5a463d', lift: (a, y) => 0.0065 + 0.012 * step(1.79, 1.87, y) + 0.004 * Math.max(0, Math.cos(a)) * step(1.82, 1.86, y) }), below: (c, P, S) => below(c, P, S, { temple: 1.14, burns: 1.655, nape: 1.62, lift: 0.0065 }), beard: (c, P, S, move) => { beard(c, P, S, move, { long: 0.026, thick: 0.0135, cheek: 0.45, point: 0.35 }); moustache(c, P, S, move, { wide: 0.052, thick: 0.0105, drop: 0.022, y: 1.6335 }); } },
  hijab: { covered: true },
  auntie: { always: null, bare: (c, P, S) => { parted(c, P, S); braid(c, P); drops(c); }, below: (c, P, S) => { parted(c, P, S, true); braid(c, P); drops(c); } },
  adeer: { bare: (c, P, S) => waves(c, P, S, { lift: 0.0085, light: '#e0dcda', high: 0.0004 }), below: (c, P, S) => below(c, P, S, { temple: 1.16, burns: 1.668, nape: 1.615, lift: 0.0085, light: '#e0dcda' }), beard: (c, P, S, move) => { beard(c, P, S, move, { long: 0.034, thick: 0.0155, cheek: 0.3, point: 0.75, color: HENNA, light: '#f08a3c' }); moustache(c, P, S, move, { wide: 0.05, thick: 0.0112, drop: 0.024, y: 1.6325, color: HENNA, light: '#f08a3c' }); } },
};

/** Where the hair of those who have it all round begins: [angle from the front, height]. */
const LONG = [[0, 1.87], [1.25, 1.87], [1.35, 1.62], [Math.PI, 1.605]];
const HORSESHOE = [[0, 1.9], [1.25, 1.9], [1.45, 1.765], [1.75, 1.755], [2.02, 1.66], [Math.PI, 1.62]];
/** The same for whoever wears a hat: only what it leaves free counts. */
const RIM = [[0, 1.9], [1.22, 1.9], [1.42, 1.768], [1.76, 1.76], [2.05, 1.665], [Math.PI, 1.64]];
const FULL = { beanie: SHARP, helmet: SHARP, thobe: SHARP, adeer: SHARP, parka: SLEEK, hoops: SLEEK, auntie: SLEEK, bucket: LONG, nan: LONG, gaffer: HORSESHOE };
const CROPPED = ['bally', 'hood', 'cap', 'pigeon']; // nothing but skin at the sides, unless a hat presses the hair down
/** Below that hair the skull is a centimetre smaller. bald: the crown is not, because one sees it. */
function drawnBack(move, line, bald, by = 0.085) {
  const at = (a) => {
    let i = 1;
    while (i < line.length - 1 && line[i][0] < a) i++;
    const [[x0, y0], [x1, y1]] = [line[i - 1], line[i]];
    return y0 + (y1 - y0) * Math.min(1, Math.max(0, (a - x0) / (x1 - x0)));
  };
  return (p, side) => {
    const q = move(p, side);
    const y = at(Math.abs(Math.atan2(q[0], q[2])));
    const k = 1 - by * step(y + 0.013, y + 0.042, q[1]) * (bald ? step(1.832, 1.805, q[1]) : 1);
    return [q[0] * k, q[1], q[2] * k];
  };
}

export function drawFace(c, key, m) {
  // Whatever is pulled over a nose presses it flat.
  const P = m.wool ? { ...FACES[key], nose: FACES[key].nose.map(([y, w, out]) => [y, w, out * (1 - 0.62 * m.wool)]) } : FACES[key];
  const S = surface(P);
  const move = feelings(P, m);
  const H = HAIR[key];
  c.on('head', () => grown(c, () => {
    only(c, 'face=bare,sides,face,oval,mouth,eyes', () => { skin(c, P, S, move, 'eyes'); eyes(c, P, m); brows(c, P, S, m); H.always?.(c); });
    only(c, 'chin=bare', () => { skin(c, P, S, move, 'chin'); mouthful(c, P, S, move); });
    if (H.beard) only(c, 'chin=bare face=bare,sides,face,oval', () => H.beard(c, P, S, move));
    if (H.covered) return only(c, 'face=bare,sides,face', () => undercap(c, S));
    // Where hair covers the back of a head the skull below it draws back a little, or it would come through once both are made of few triangles.
    if (FULL[key]) {
      only(c, 'face=sides', () => skin(c, P, S, drawnBack(move, RIM, true, 0.05), 'sides'));
      only(c, 'face=face', () => skin(c, P, S, move, 'sides'));
      only(c, 'face=bare', () => skin(c, P, S, drawnBack(move, FULL[key], key === 'gaffer'), 'sides'));
    } else if (CROPPED.includes(key)) {
      only(c, 'face=sides', () => skin(c, P, S, drawnBack(move, RIM, true, 0.05), 'sides'));
      only(c, 'face=bare,face', () => skin(c, P, S, move, 'sides'));
    } else only(c, 'face=bare,sides,face', () => skin(c, P, S, move, 'sides'));
    // Long hair hides them, and what goes over the ears presses them flat.
    if (!H.long) only(c, 'face=bare,sides', () => { for (const s of [-1, 1]) ear(c, s, P.ears || {}); });
    only(c, 'face=face', () => { for (const s of [-1, 1]) ear(c, s, { size: 0.84, y: 1.686, x: 0.148, out: 0.12 }); });
    only(c, 'face=bare', () => H.bare(c, P, S));
    only(c, 'face=sides', () => H.below(c, P, S));
  }));
  neck(c); // under a mask nobody sees it, until the head comes off
}

/** A head as large as any: what is pulled over a face is drawn on this one. */
export const COMMON = { P: ANY, S: surface(ANY) };
