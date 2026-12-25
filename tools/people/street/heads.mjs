// The heads of the street style: everything above the collar, for all eighteen looks of HATS.
//
//   import { drawHead, MOODS, REST } from './heads.mjs';
//   drawHead(c, 'turban');                 at rest
//   drawHead(c, 'turban', 'angry');        in one mood, the same points in the same order
//
// mood is the name of one of MOODS (that one at 1), or numbers by name { angry: 0.5, open: 1 }, or a list in the order of MOODS.
//
// What 1 means, and what the page should feed the morphs with (f = `state.face` of shared/figure.js, order in the contract):
//   shutLeft, shutRight   the lid of THEIR left (right) eye lies on the lower one        f[2] and f[3], at least 0.35 * f[9] (squint), at least 0.55 * f[8] (slack)
//   open                  the jaw is down as far as a shout takes it                     min(1, f[4] + 0.35 * f[8])
//   angry                 inner ends of the brows down over the nose                     f[5]
//   pain                  inner ends up                                                  f[6]
//   teeth                 lips parted and pulled wide, both rows of teeth show           f[7]
//   gazeLeft, gazeUp      the eyes as far as they go, -1 = right, down                   f[0] / 0.6 and f[1] / 0.4
import { MOODS, ear, feelings, grown, mouthful, neck, skin, step, surface } from './face.mjs';
import { brows, eyes } from './eyes.mjs';
import { FACES } from './faces.mjs';
import { beard, curls, moustache, plait, scalp } from './hair.mjs';
import { beanie, bucket, cap, flatcap, koofiyad, kufi, turban } from './hats.mjs';
import { bally, drape, hijab, hood, parka, snood } from './hoods.mjs';
import { helmet, pigeon } from './masks.mjs';
import { bun, drops, glasses, hoops, rollers } from './trinkets.mjs';

export { MOODS };
export const REST = Object.freeze(Object.fromEntries(MOODS.map((k) => [k, 0])));

/** Any way to name a mood, as numbers by name. */
const moodOf = (m) => (typeof m === 'string' ? { ...REST, [m]: 1 } : Array.isArray(m) || ArrayBuffer.isView(m) ? Object.fromEntries(MOODS.map((k, i) => [k, m[i] || 0])) : { ...REST, ...m });

/** The middle of a face as far as a hood lets it show. */
const oval = (y0, y1, w) => (x, y, z) => z > 0 && y > y0 && y < y1 && Math.abs(Math.atan2(x, z)) < w;

const CARE = 5;
const under = (y) => (_, v) => v < y;
const HENNA = '#a8481c';
/** The hairline of somebody whose hair is drawn back tightly. */
const SLEEK = [[0, 1.858], [0.35, 1.855], [0.7, 1.843], [0.98, 1.818], [1.16, 1.785], [1.27, 1.745], [1.33, 1.712], [1.39, 1.702], [1.47, 1.722], [1.58, 1.748], [1.75, 1.752], [1.92, 1.728], [2.1, 1.66], [2.5, 1.616], [Math.PI, 1.61]];

/**
 * What a look adds to the bare face: wear(c, P, S, move, m).
 *   shows   which skin is not covered      back  true: the skin goes all the way round
 *   mouth, face  false: there is none to be seen
 */
const WEAR = {
  bally: { shows: oval(1.645, 1.83, 1.05), mouth: false, wear: bally },
  hood: { shows: oval(1.5, 1.85, 1.02), wear: (...a) => { hood(...a); snood(...a); } },
  cap: { shows: under(1.815), wear: (c, P, S) => { cap(c); scalp(c, P, S, { open: true, top: 1.835, temple: 1.22, burns: 1.672, wide: 0.13, ear: 1.75, nape: 1.605, jag: 0.012, lift: 0.0115, light: '#8a5c3a' }); } },
  beanie: { shows: under(1.8), wear: (c, P, S) => { beanie(c); scalp(c, P, S, { open: true, top: 1.8, temple: 1.24, burns: 1.7, wide: 0.13, ear: 1.75, nape: 1.625, lift: 0.009 }); } },
  bucket: { shows: under(1.8), wear: (c, P, S, move) => { bucket(c); scalp(c, P, S, { open: true, top: 1.81, temple: 1.14, burns: 1.59, ear: null, nape: 1.572, jag: 0.02, lift: 0.019 }); moustache(c, P, S, move, { wide: 0.055, thick: 0.0145, drop: 0.027, y: 1.6325 }); } },
  parka: { shows: oval(1.5, 1.86, 1.08), wear: parka },
  trim: { back: true, wear: (c, P) => flattop(c, P) },
  hoops: { shows: under(1.88), wear: (c, P, S) => { scalp(c, P, S, { edge: SLEEK, rows: 4, lift: (a, y) => 0.0055 + 0.007 * step(0.9, 1.6, a) + 0.003 * step(1.84, 1.88, y), light: '#6d5550' }); bun(c, P.hair, '#6d5550'); hoops(c); } },
  helmet: { shows: oval(1.5, 1.83, 1.25), wear: helmet },
  pigeon: { face: false, mouth: false, wear: (c, P, S, move, m) => pigeon(c, m, drape) },
  nan: { shows: under(1.82), wear: (c, P, S) => { rollers(c, P.hair); scalp(c, P, S, { open: true, top: 1.83, temple: 1.15, burns: 1.61, ear: null, nape: 1.602, jag: 0.014, lift: 0.018, light: '#ffffff' }); glasses(c); } },
  gaffer: { shows: under(1.82), wear: (c, P, S, move) => { flatcap(c); scalp(c, P, S, { open: true, top: 1.82, temple: 1.18, burns: 1.645, wide: 0.17, ear: 1.748, nape: 1.605, jag: 0.012, lift: 0.0125, light: '#e4e0de' }); moustache(c, P, S, move, { wide: 0.066, thick: 0.0215, drop: 0.047, y: 1.6365, light: '#e4e0de' }); } },
  turban: { shows: under(1.835), back: true, wear: (c, P, S, move) => { turban(c); beard(c, P, S, move, { long: 0.05, thick: 0.017, cheek: 0.6, point: 0.45 }); moustache(c, P, S, move, { wide: 0.058, thick: 0.0145, drop: 0.021 }); } },
  kurta: { back: true, wear: (c, P, S, move) => { crop(c, P, S); beard(c, P, S, move, { long: 0.006, thick: 0.0075, cheek: 0.35, point: 0.2 }); moustache(c, P, S, move, { wide: 0.049, thick: 0.0088, drop: 0.021, y: 1.6335 }); } },
  thobe: { shows: under(1.825), wear: (c, P, S, move) => { kufi(c); scalp(c, P, S, { open: true, top: 1.82, temple: 1.14, burns: 1.655, wide: 0.15, ear: 1.75, nape: 1.62, lift: 0.0065 }); beard(c, P, S, move, { long: 0.026, thick: 0.0135, cheek: 0.45, point: 0.35 }); moustache(c, P, S, move, { wide: 0.052, thick: 0.0105, drop: 0.022, y: 1.6335 }); } },
  hijab: { shows: oval(1.5, 1.85, 1.12), wear: hijab },
  auntie: { shows: under(1.88), wear: auntie },
  adeer: { shows: under(1.825), wear: (c, P, S, move) => { koofiyad(c); scalp(c, P, S, { open: true, top: 1.82, temple: 1.16, burns: 1.668, wide: 0.15, ear: 1.75, nape: 1.615, lift: 0.0085, light: '#e0dcda' }); beard(c, P, S, move, { long: 0.034, thick: 0.0155, cheek: 0.3, point: 0.75, color: HENNA, light: '#f08a3c' }); moustache(c, P, S, move, { wide: 0.05, thick: 0.0112, drop: 0.024, y: 1.6325, color: HENNA, light: '#f08a3c' }); } },
};

/** Short hair with a straight front and a flat top; the fade below it is painted on the skin. */
function flattop(c, P) {
  c.loft([[1.79, 0.149, 0.138, 0.158, 2.3, 0.01], [1.812, 0.1535, 0.1445, 0.1625, 2.5, 0.01], [1.85, 0.1535, 0.148, 0.1625, 2.7, 0.01], [1.892, 0.147, 0.144, 0.156, 2.8, 0.01], [1.916, 0.128, 0.126, 0.136, 2.6, 0.01], [1.926, 0.075, 0.074, 0.08, 2.2, 0.01]], P.hair, { seg: 20, steps: 2, base: null, name: 'hair', gloss: 0.2, fold: curls(0.0035, 210), care: 1.5, paint: (p) => ['#54433c', 0.35 * Math.max(0, Math.sin(p.u * 190 + Math.sin(p.v * 130)) * Math.sin(p.v * 200 + Math.sin(p.u * 120)))], dip: (a, y) => 0.034 * step(1.86, 1.79, y) * Math.max(0, Math.cos(a)) ** 0.5 });
}

/** Short on top, brushed forward and up, over sides that fade into the skin. */
function crop(c, P, S) {
  const edge = [[0, 1.834], [0.28, 1.836], [0.55, 1.832], [0.78, 1.818], [0.98, 1.79], [1.3, 1.787], [1.75, 1.79], [2.2, 1.782], [2.7, 1.772], [Math.PI, 1.768]];
  const tuft = (a, y) => 0.0045 * Math.sin(a * 9 + y * 60) * Math.sin(a * 4.3 + 1);
  scalp(c, P, S, { edge, rows: 5, shade: false, light: '#5a4a43', fold: curls(0.004, 150), lift: (a, y) => { const t = step(1.775, 1.87, y); return 0.004 + t * (0.017 + 0.016 * Math.max(0, Math.cos(a)) ** 2 + tuft(a, y)); } });
}

/** Hair parted in the middle, streaked with grey and drawn back into a plait over her shoulder, with gold in ears and nose. */
function auntie(c, P, S) {
  const grey = '#8d8482';
  const streak = (p) => {
    const front = step(0.0, 0.08, p.z);
    if (Math.abs(p.x) < 0.0032 && p.z > 0.02) return { skin: [0.78, 0.66, 0.64] };
    // Strands run from the parting to the ears; the grey ones begin at the temples.
    return [grey, 0.8 * front * step(0.72, 1, Math.sin(p.v * 330 + 1.5 * Math.sin(p.u * 25))) * step(0.02, 0.06, Math.abs(p.x))];
  };
  const edge = [[0, 1.854], [0.16, 1.85], [0.42, 1.836], [0.68, 1.81], [0.9, 1.774], [1.1, 1.738], [1.28, 1.712], [1.44, 1.73], [1.64, 1.746], [1.86, 1.726], [2.05, 1.66], [2.35, 1.615], [2.75, 1.612], [Math.PI, 1.612]];
  scalp(c, P, S, { edge, rows: 5, light: '#4f423d', paint: streak, fold: (p) => 0.0014 * Math.sin(p.v * 330 + 1.5 * Math.sin(p.u * 25)), lift: (a, y) => 0.0125 + 0.007 * step(1.7, 1.86, y) - 0.009 * Math.exp(-((a / 0.07) ** 2)) });
  c.orb([0, 1.655, -0.166], [0.056, 0.048, 0.036], P.hair, { seg: 9, name: 'hair', fine: 0.8, gloss: 0.25, fold: (p) => 0.0016 * Math.sin(p.u * 180 + p.v * 90) });
  plait(c, drape(1.42, 1.56), [[0.03, 1.632, -0.186], [0.092, 1.585, -0.15], [0.138, 1.54, -0.09], [0.15, 1.498, -0.008], [0.138, 1.452, 0.07], [0.122, 1.398, 0.13], [0.115, 1.338, 0.162], [0.112, 1.276, 0.174]], 0.037, P.hair, '#6a5a54', 'brass');
  drops(c);
  const [x, y, z] = S.on(0.0225, 1.6735);
  c.orb([x + 0.0035, y, z + 0.032], [0.0042, 0.0042, 0.0042], 'brassHi', { seg: 4, name: 'stud', gloss: 0.8, metal: true, fine: 0.4, until: 0 });
}

export function drawHead(c, key, mood = REST) {
  const P = FACES[key];
  const m = moodOf(mood);
  const S = surface(P);
  const move = feelings(P, m);
  const W = WEAR[key];
  const first = c.shapes.length;
  c.on('head', () => grown(c, () => {
    if (W.face !== false) skin(c, P, S, move, { shows: W.shows, back: W.back });
    if (W.mouth !== false) mouthful(c, P, S, move);
    if (P.ears) for (const s of [-1, 1]) ear(c, s, P.ears);
    eyes(c, P, m);
    brows(c, P, S, m);
    W.wear?.(c, P, S, move, m);
  }));
  neck(c); // nobody sees it under a mask, until the head comes off
  // People look at faces: when a mesh is made lighter, a head gives up less than a coat.
  for (const s of c.shapes.slice(first)) s.o = { ...s.o, care: (s.o.care ?? 1) * CARE };
}
