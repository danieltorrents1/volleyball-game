// Eighteen Londoners drawn in code: no photographs, no files from elsewhere. build.mjs asks for one look at a time and gets
// the pieces it consists of.
import { HATS } from '../../../shared/constants.js';
import { SKELETON } from '../../../shared/skeleton.js';
import { BONES } from '../skeleton.mjs';
import { Cloth } from './cloth.mjs';
import { measure } from './fit.mjs';
import { MOODS, drawHead } from './heads.mjs';
import { OUTFITS } from './outfits.mjs';
import { sewn } from './shape.mjs';

export { bake } from './bake.mjs';
export const LOOKS = HATS.map((h) => h.key);
/** Triangles of the three sizes. */
export const GOALS = [5000, 2400, 1000];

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
    c.on(s > 0 ? 'armR' : 'armL', () => c.loft([[0.9, 0.032], [0.96, 0.037], [1.06, 0.045], [1.14, 0.046], [1.22, 0.049], [1.32, 0.054], [1.4, 0.059], [1.47, 0.05]], 'skin', { x: -0.235, seg: 16, steps: 5 }));
    c.on(s > 0 ? 'legR' : 'legL', () => c.loft([[0.08, 0.042], [0.2, 0.044], [0.36, 0.056], [0.5, 0.056], [0.6, 0.066], [0.75, 0.078], [0.88, 0.086], [0.96, 0.088]], 'skin', { x: -0.1, seg: 16, steps: 5 }));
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

/**
 * One look: { body: bare limbs, pieces, flats, morphs, fit: see fit.mjs }.
 */
export function dress(key) {
  const draw = (mood) => {
    const c = new Cloth();
    drawHead(c, key, mood);
    OUTFITS[key](c);
    return c;
  };
  // The clothes are the same in every mood, so the drawings match point for point.
  const made = sewn(draw(), MOODS.map((name, i) => [name, draw(MOODS.map((_, k) => (k === i ? 1 : 0)))]));
  return { body: BODY, ...made, fit: measure(made.pieces) };
}
