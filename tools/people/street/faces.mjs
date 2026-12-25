// Who is who: the numbers that make a face. Nobody is a recoloured copy of somebody else.
//   skull   cross-sections from the chin up: [y, half width, front, back, squareness, z]; hats sit on the part above 1.75, which is much the same for all
//   nose    from its base to the bridge: [y, half width, how far it stands out]
//   mouth   y, w: half width, up: how far the right and the left corner are lifted, full: upper and lower lip, line: the dark line, lip: how red
//   eye     see eyes.mjs       brow   see `brows` in eyes.mjs       hair   colour of hair and brows
//   relief  bumps of the skin [x, y, width, height, out]            marks  painted on the skin: (mix, x, y, z) => mix(how much, red, green, blue)
//   high    true: the forehead reaches far up      ears    see `ear` in face.mjs; left out where something covers them     stubble, lines: how much, and the marks of age
import { Form } from './cloth.mjs';
import { step } from './face.mjs';

const SQUARE = [[1.553, 0.055, 0.08, 0.03, 2.5, 0.03], [1.566, 0.098, 0.112, 0.058, 2.6, 0.022], [1.592, 0.127, 0.136, 0.09, 2.6, 0.014], [1.63, 0.142, 0.147, 0.124, 2.4, 0.01], [1.69, 0.151, 0.15, 0.154, 2.3, 0.01], [1.75, 0.157, 0.149, 0.166, 2.3, 0.01], [1.81, 0.148, 0.138, 0.157, 2.3, 0.01], [1.855, 0.115, 0.106, 0.122, 2.2, 0.01], [1.88, 0.06, 0.055, 0.065, 2.1, 0.01], [1.888, 0.02, 0.018, 0.022, 2, 0.01]];
const ROUND = [[1.553, 0.06, 0.076, 0.042, 2.1, 0.028], [1.567, 0.102, 0.11, 0.07, 2.2, 0.02], [1.597, 0.137, 0.14, 0.102, 2.2, 0.012], [1.64, 0.153, 0.152, 0.134, 2.2, 0.01], [1.69, 0.159, 0.153, 0.157, 2.2, 0.01], [1.75, 0.159, 0.15, 0.167, 2.2, 0.01], [1.81, 0.148, 0.138, 0.157, 2.2, 0.01], [1.855, 0.115, 0.106, 0.122, 2.2, 0.01], [1.88, 0.06, 0.055, 0.065, 2.1, 0.01], [1.888, 0.02, 0.018, 0.022, 2, 0.01]];
const NARROW = [[1.547, 0.04, 0.064, 0.022, 2.2, 0.045], [1.561, 0.07, 0.098, 0.05, 2.2, 0.032], [1.592, 0.105, 0.128, 0.086, 2.2, 0.018], [1.632, 0.129, 0.142, 0.123, 2.2, 0.01], [1.69, 0.144, 0.147, 0.152, 2.2, 0.01], [1.75, 0.153, 0.148, 0.165, 2.2, 0.01], [1.81, 0.147, 0.137, 0.156, 2.2, 0.01], [1.855, 0.115, 0.106, 0.122, 2.2, 0.01], [1.88, 0.06, 0.055, 0.065, 2.1, 0.01], [1.888, 0.02, 0.018, 0.022, 2, 0.01]];
const HEART = [[1.549, 0.036, 0.062, 0.024, 2.1, 0.046], [1.563, 0.066, 0.096, 0.05, 2.1, 0.032], [1.594, 0.106, 0.128, 0.088, 2.15, 0.017], [1.634, 0.138, 0.143, 0.124, 2.15, 0.01], [1.69, 0.155, 0.148, 0.154, 2.15, 0.01], [1.75, 0.156, 0.148, 0.166, 2.2, 0.01], [1.81, 0.147, 0.137, 0.156, 2.2, 0.01], [1.855, 0.115, 0.106, 0.122, 2.2, 0.01], [1.88, 0.06, 0.055, 0.065, 2.1, 0.01], [1.888, 0.02, 0.018, 0.022, 2, 0.01]];
const LONG = [[1.54, 0.044, 0.07, 0.022, 2.3, 0.042], [1.555, 0.078, 0.104, 0.05, 2.4, 0.03], [1.59, 0.107, 0.13, 0.086, 2.4, 0.017], [1.634, 0.123, 0.142, 0.122, 2.3, 0.01], [1.69, 0.144, 0.147, 0.152, 2.25, 0.01], [1.75, 0.153, 0.148, 0.165, 2.25, 0.01], [1.81, 0.147, 0.137, 0.156, 2.2, 0.01], [1.855, 0.115, 0.106, 0.122, 2.2, 0.01], [1.88, 0.06, 0.055, 0.065, 2.1, 0.01], [1.888, 0.02, 0.018, 0.022, 2, 0.01]];
/** Between two skulls. */
const half = (a, b, t = 0.5) => a.map((r, i) => r.map((v, k) => v + (b[i][k] - v) * t));

/** A nose with a round tip: height of its middle, half width, half height, depth, how far its middle stands off the skin, and rows of the bridge. */
const ball = (y, w, h, d, off, bridge) => [[y - h, w * 0.55, 0], [y - h * 0.9, w * 0.72, off + d * 0.4], [y - h * 0.5, w * 0.95, off + d * 0.86], [y + h * 0.05, w, off + d], [y + h * 0.55, w * 0.86, off + d * 0.84], ...bridge];
const BUTTON = ball(1.681, 0.0275, 0.0245, 0.026, 0.018, [[1.706, 0.0165, 0.014], [1.722, 0.0115, 0.005], [1.76, 0.011, 0.002]]);
const BULB = ball(1.676, 0.0365, 0.032, 0.034, 0.023, [[1.708, 0.0215, 0.027], [1.734, 0.014, 0.01], [1.76, 0.012, 0.003]]);
const BOXER = ball(1.674, 0.0435, 0.0285, 0.03, 0.019, [[1.703, 0.0235, 0.021], [1.73, 0.0165, 0.011], [1.76, 0.013, 0.004]]);
const HOOK = [[1.647, 0.013, 0], [1.65, 0.0195, 0.03], [1.66, 0.0245, 0.05], [1.677, 0.0255, 0.061], [1.703, 0.0215, 0.055], [1.728, 0.018, 0.04], [1.748, 0.0145, 0.021], [1.765, 0.012, 0.006]];
const PROUD = [[1.645, 0.02, 0], [1.6485, 0.0275, 0.034], [1.66, 0.0335, 0.054], [1.677, 0.0325, 0.061], [1.7, 0.025, 0.05], [1.722, 0.0195, 0.034], [1.743, 0.0155, 0.017], [1.763, 0.0125, 0.005]];
const SLIM = ball(1.679, 0.0232, 0.021, 0.022, 0.017, [[1.702, 0.0145, 0.015], [1.722, 0.011, 0.007], [1.76, 0.0105, 0.002]]);

const BLACK = '#211815';
const DARK = '#33231d';
const GREY = '#a5a09e';

/** What was cut close to the skin: from nothing at the ears to dark at the top, with two lines shaved in on each side. */
const fade = (from, to, lines = false) => (mix, x, y, z) => {
  const a = Math.abs(Math.atan2(x, z));
  const line = lines && a > 1.1 && a < 2.45 && [1.757, 1.783].some((v) => Math.abs(y - v - (a - 1.1) * 0.018) < 0.0045);
  if (!line) mix(0.9 * step(from, to, y) * step(0.98, 1.1, a - 2.2 * Math.max(0, y - 1.79)), 0.17, 0.14, 0.15);
};

const person = (o) => ({ ...o, mouth: { y: 1.609, w: 0.0385, up: [0.002, 0.011], full: [0.0022, 0.0038], ...o.mouth }, eye: { x: 0.053, y: 1.73, z: 0.123, r: 0.052, squash: 0.9, up: 31, low: -47, ...o.eye } });

export const FACES = Object.fromEntries(Object.entries({
  bally: { skull: SQUARE, nose: BOXER, hair: DARK, marks: fade(1.69, 1.8), brow: { thick: 0.0155, arch: 0.004, tilt: 0.007 }, eye: { up: 29 } },
  hood: { skull: NARROW, nose: BUTTON, hair: DARK, marks: fade(1.7, 1.8), brow: { thick: 0.0125, arch: 0.005, tilt: 0.006 }, eye: { up: 28 }, mouth: { w: 0.036 } },
  cap: { skull: half(SQUARE, ROUND, 0.4), nose: BUTTON, hair: '#5b3a22', marks: fade(1.71, 1.81), ears: { size: 1.14, out: 0.75 }, brow: { thick: 0.0125, arch: 0.009, tilt: 0 }, eye: { up: 37 }, mouth: { up: [0.004, 0.014], w: 0.042 } },
  beanie: { skull: ROUND, nose: BULB, hair: DARK, ears: {}, brow: { thick: 0.0142, arch: 0.006 }, eye: { up: 31 }, stubble: 0.55, mouth: { up: [0.004, 0.012], w: 0.041 } },
  bucket: { skull: NARROW, nose: HOOK, hair: BLACK, brow: { thick: 0.0114, arch: 0.011, tilt: 0 }, eye: { up: 19, bend: 9 } },
  parka: { skull: half(ROUND, HEART), nose: BUTTON, hair: BLACK, brow: { thick: 0.012, arch: 0.01 }, eye: { up: 31 }, mouth: { full: [0.004, 0.006], lip: 0.6 } },
  trim: { skull: SQUARE, nose: BOXER, hair: BLACK, ears: {}, brow: { thick: 0.0128, arch: 0.004, tilt: 0.006 }, eye: { up: 30 }, mouth: { full: [0.0032, 0.005], w: 0.041 }, marks: fade(1.67, 1.8, true) },
  hoops: { skull: HEART, high: true, nose: SLIM, hair: BLACK, ears: { size: 0.9 }, brow: { thick: 0.0092, arch: 0.016, fall: 0.003, tilt: 0.005 }, eye: { up: 31, slant: 8, bend: 9, lashes: 1, lash: 9 }, mouth: { full: [0.0045, 0.0068], w: 0.034, lip: 1, up: [0.002, 0.01] } },
  helmet: { skull: half(SQUARE, LONG, 0.35), nose: BOXER, hair: DARK, brow: { thick: 0.0132, arch: 0.003 }, eye: { up: 29 }, stubble: 0.6 },
  pigeon: { skull: half(NARROW, LONG, 0.4), nose: BUTTON, hair: '#9a4f1f', ears: { size: 1.08, out: 0.65 }, brow: { thick: 0.0112, arch: 0.009, tilt: 0, light: '#c98a52' }, eye: { up: 35 }, mouth: { up: [0.003, 0.009], w: 0.036 } },
  nan: { skull: half(ROUND, HEART, 0.3), nose: ball(1.677, 0.03, 0.027, 0.028, 0.019, [[1.705, 0.017, 0.018], [1.73, 0.0125, 0.008], [1.76, 0.0115, 0.002]]), hair: '#dcd6de', brow: { thick: 0.0088, arch: 0.007, light: '#ffffff' }, eye: { up: 31 }, lines: true, mouth: { w: 0.033, lip: 1, full: [0.003, 0.0045] } },
  gaffer: { skull: SQUARE, nose: ball(1.675, 0.0445, 0.03, 0.034, 0.021, [[1.706, 0.0245, 0.024], [1.733, 0.0165, 0.011], [1.76, 0.013, 0.004]]), hair: GREY, ears: { size: 1.16, out: 0.5 }, brow: { thick: 0.0162, arch: 0.004, light: '#dedad8' }, eye: { up: 27, bag: true }, lines: true },
  turban: { skull: SQUARE, nose: PROUD, hair: BLACK, ears: null, brow: { thick: 0.0148, arch: 0.007 }, eye: { up: 31 }, mouth: { up: [0.003, 0.01] } },
  kurta: { skull: half(SQUARE, NARROW, 0.4), nose: PROUD.map(([y, w, o]) => [y, w * 0.92, o * 0.85]), hair: BLACK, ears: { size: 0.98 }, brow: { thick: 0.0135, arch: 0.008 }, eye: { up: 30 }, mouth: { up: [0.001, 0.013] }, marks: fade(1.7, 1.8) },
  thobe: { skull: half(LONG, SQUARE, 0.3), nose: HOOK.map(([y, w, o]) => [y, w * 1.06, o * 0.86]), hair: DARK, ears: { size: 1.02 }, brow: { thick: 0.013, arch: 0.006, tilt: 0.001 }, eye: { up: 33, slant: -3 } },
  hijab: { skull: HEART, nose: SLIM.map(([y, w, o]) => [y, w * 1.08, o]), hair: BLACK, brow: { thick: 0.0098, arch: 0.011, fall: 0.004, tilt: 0.003 }, eye: { up: 32, slant: 6, bend: 10, lashes: 0.7, lash: 9 }, mouth: { full: [0.0045, 0.0068], w: 0.035, lip: 0.9 } },
  auntie: { skull: half(ROUND, HEART, 0.45), high: true, nose: ball(1.678, 0.028, 0.0245, 0.026, 0.021, [[1.705, 0.0165, 0.021], [1.73, 0.0125, 0.01], [1.76, 0.0112, 0.002]]), hair: '#2c2422', ears: { size: 0.98 }, brow: { thick: 0.0102, arch: 0.013 }, eye: { up: 29, slant: 4, lash: 9 }, lines: true, mouth: { full: [0.0038, 0.0058], lip: 1, up: [0, 0.009] } },
  adeer: { skull: LONG, nose: HOOK.map(([y, w, o]) => [y, w * 1.14, o * 0.8]), hair: '#8f8a88', ears: { size: 1.12 }, brow: { thick: 0.0126, arch: 0.007, fall: 0.01, tilt: 0, light: '#d8d2ce' }, eye: { up: 27, bag: true, slant: -5 }, lines: true, relief: [[0.098, 1.664, 0.024, 0.016, 0.007], [0.1, 1.622, 0.026, 0.02, -0.007]] },
}).map(([k, o]) => [k, person(o)]));

/** As wide as the widest of them everywhere: a mask that fits this head goes over every other one. */
const FACE_ROWS = [1.553, 1.566, 1.594, 1.632, 1.69, 1.75, 1.81];
const wide = Object.values(FACES).map((P) => new Form(P.skull, { steps: 3 }));
export const ANY = person({ skull: [...FACE_ROWS.map((y) => { const all = wide.map((f) => f.at(y)); return [y, ...[1, 2, 3].map((k) => Math.max(...all.map((r) => r[k]))), 2.3, 0.01]; }), ...SQUARE.filter((r) => r[0] > 1.82)], nose: BUTTON, hair: DARK });
