// Camlock: the one canvas with every painted picture of the High Street, the railway and the ground. Painted once, shared by all.
import { Atlas } from './estate-flat.js';
import { defineArt } from './town-high-art.js';
import { defineInside } from './town-high-inside.js';
import { defineSigns } from './town-high-signs.js';

const made = new Map();

/** quality: 'low' gets the same pictures with a quarter of the pixels. */
export function pictures(quality) {
  const scale = quality === 'low' ? 0.5 : 1;
  if (!made.has(scale)) {
    const a = new Atlas(2048, 2048, scale);
    defineArt(a);
    defineInside(a);
    defineSigns(a);
    made.set(scale, a.paint());
  }
  return made.get(scale);
}
