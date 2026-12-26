// Londoners and all their clothes, drawn in code: no photographs, no files from elsewhere. build.mjs asks for one file at a
// time and gets the pieces it consists of. A person is a face, a pair of hands and whatever shared/wear.js says they wear;
// each of these is a file of its own, all of them on the same skeleton.
import { HATS } from '../../../shared/constants.js';
import { SKELETON } from '../../../shared/skeleton.js';
import { PIECES, SLOTS } from '../../../shared/wear.js';
import { BONES } from '../skeleton.mjs';
import { FEET, LEGS } from './bottoms.mjs';
import { Cloth } from './cloth.mjs';
import { TOP } from './coats.mjs';
import { measure } from './fit.mjs';
import { drawFace, ghost, only } from './folk.mjs';
import { hands } from './hands.mjs';
import { HEADWEAR } from './headwear.mjs';
import { ODDS } from './odds.mjs';
import { sewn } from './shape.mjs';
import { RIDE, TOPS } from './tops.mjs';

export { bake } from './bake.mjs';
export { follow } from './shape.mjs';
/** Names of all files. Two ways of wearing one thing share a file. */
export const ALL = [...HATS.map((h) => `face-${h.key}`), 'hands', ...PIECES.filter((p) => p.way === p.id && !['bare', 'nothing'].includes(p.key)).map((p) => p.key)];

/** The skeleton as build.mjs wants it, from shared/skeleton.js: names of the parents, and each bone's axes as rows. */
export const rest = BONES.map((b, i) => {
  const { rest: at, q, long } = SKELETON[i];
  const [x, y, z, w] = q;
  const frame = [[1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w)], [2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w)], [2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y)]];
  return { ...b, rest: [...at], q: [...q], frame, long };
});

/** Bare limbs: how thick the flesh is at a cut, under whatever they wear. */
function flesh() {
  const c = new Cloth();
  c.both((s) => {
    c.on(s > 0 ? 'armR' : 'armL', () => c.loft([[0.9, 0.032], [0.96, 0.037], [1.06, 0.045], [1.14, 0.046], [1.22, 0.049], [1.32, 0.054], [1.4, 0.059], [1.47, 0.05]], 'skin', { x: -0.235, seg: 16, steps: 3 }));
    c.on(s > 0 ? 'legR' : 'legL', () => c.loft([[0.08, 0.042], [0.2, 0.044], [0.36, 0.056], [0.5, 0.056], [0.6, 0.066], [0.75, 0.078], [0.88, 0.086], [0.96, 0.088]], 'skin', { x: -0.1, seg: 16, steps: 3 }));
  });
  c.on('neck', () => c.loft([[1.44, 0.07], [1.5, 0.06], [1.56, 0.06], [1.62, 0.066]], 'skin', { seg: 16, steps: 5 }));
  const { pieces } = sewn(c);
  const positions = pieces.flatMap((p) => [...p.positions]);
  const faces = [];
  const weights = [];
  let at = 0;
  for (const p of pieces) { for (const v of p.tris) faces.push(v + at); at += p.positions.length / 3; weights.push(...p.weights); }
  return { positions, faces, weights: Float32Array.from(weights) };
}
const BODY = flesh();

/** What a face can do, see folk.mjs; the page mixes these while somebody lives. */
const MOODS = ['shutLeft', 'shutRight', 'open', 'angry', 'pain', 'teeth', 'gazeLeft', 'gazeUp'];
/** And what one piece makes another do, once, when they are put on: something over a nose, a thick hat under a hood, a thick coat under a strap. */
const PUSHES = ['wool', 'hat', 'fat'];

/** Somebody else's shadow: a head over a collar, a hem over trousers, cuffs over hands. Nobody sees these shapes. */
const SHADES = {
  head: (c) => c.on('head', () => c.orb([0, 1.735, 0.01], [0.17, 0.185, 0.175], 'skin', { seg: 12 })),
  top: (c) => c.on('trunk', () => c.loft({ rings: TOP.wider(0.02).rings.filter((r) => r[0] > 0.92 && r[0] < 1.2) }, 'main', { seg: 14, base: null, top: null })),
  collar: (c) => c.on('trunk', () => c.loft([[1.44, 0.12], [1.495, 0.105]], 'main', { seg: 12, base: null, top: null })),
  cuff: (c) => c.both((s) => c.on(s > 0 ? 'armR' : 'armL', () => c.loft([[0.9, 0.06], [1.0, 0.064]], 'main', { x: -0.235, seg: 10, base: null, top: null }))),
  hem: (c) => c.both((s) => c.on(s > 0 ? 'legR' : 'legL', () => c.loft([[0.13, 0.07], [0.26, 0.075]], 'main', { x: -0.1, seg: 10, base: null, top: null }))),
};

/**
 * One file: { body: bare limbs, pieces, flats, morphs, goal: triangles of the finest mesh, bleeds: the cuts at which it brings the flesh,
 *   long: true = trousers, that may be worn under a long coat, extras: { fit: see fit.mjs, ride: see tops.mjs } }.
 */
export function draw(key) {
  const piece = PIECES.find((p) => p.key === key);
  const slot = SLOTS[piece?.slot];
  let [fn, moods, shade, bleeds] = [null, [], [], []];
  if (key.startsWith('face-')) [fn, moods, shade, bleeds] = [(c, m) => drawFace(c, key.slice(5), m), [...MOODS, 'wool'], ['collar'], ['neck']];
  else if (key === 'hands') fn = (c) => only(c, 'hands=bare', () => hands(c));
  else if (slot === 'head') [fn, moods] = [HEADWEAR[key], ['bally', 'three', 'thin', 'stones', 'open', 'hijab', 'pigeon'].includes(key) ? MOODS : []];
  else if (slot === 'top') [fn, moods, shade, bleeds] = [TOPS[key], PIECES.some((p) => p.way === piece.id && p.hood === 'up') ? ['hat'] : [], ['head'], ['shoulder', 'elbow']];
  else if (slot === 'legs') [fn, shade, bleeds] = [LEGS[key], ['top'], ['hip', 'knee']];
  else if (slot === 'feet') [fn, shade] = [FEET[key], ['hem']];
  else [fn, moods, shade] = [ODDS[key], key === 'snood' ? MOODS : ['pouch', 'chain', 'pearls'].includes(key) ? ['fat'] : [], key === 'gloves' ? ['cuff'] : []];
  if (!fn) throw new Error(`Nobody has drawn ${key} yet`);
  const drawing = (mood) => {
    const c = new Cloth();
    fn(c, { ...Object.fromEntries([...MOODS, ...PUSHES].map((name) => [name, 0])), [mood]: 1 });
    for (const s of shade) ghost(c, () => SHADES[s](c));
    return c;
  };
  const made = sewn(drawing(), moods.map((name) => [name, drawing(name)]));
  // People look at faces: when a mesh is made lighter, a head gives up less than a coat.
  const own = made.pieces.filter((p) => !p.drawn.o.ghost);
  const drawn = own.filter((p) => !p.since).reduce((n, p) => n + p.tris.length / 3, 0);
  const share = key.startsWith('face-') ? 0.62 : key === 'hands' || key === 'gloves' ? 0.42 : key === 'three' ? 0.42 : key === 'rollers' ? 0.46 : ['bench', 'deposit'].includes(key) ? 0.44 : { head: 0.8, top: 0.49, legs: 0.64, feet: 0.66, extra: 0.75 }[slot];
  return { body: BODY, ...made, goal: drawn * share, bleeds, long: slot === 'legs', extras: { fit: measure(own), ...(RIDE[key] ? { ride: RIDE[key] } : {}) } };
}
