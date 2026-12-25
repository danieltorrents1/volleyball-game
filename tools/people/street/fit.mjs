// How wide everybody is in their clothes where armour and bandages go, against the doll that those are cut on
// (client/render/doll.js). It is written into their file, and client/render/people/worn.js makes the pieces fit.
import { SIZES } from '../../../client/render/doll.js';

const LIMB = { arm: 'armR', fore: 'armR', thigh: 'legR', shin: 'legR' };
/** Of a hundred points of the clothes so many are inside: a button or a pocket may stick out. */
const MOST = 0.92;

/** { chest: [to the sides, to the front, to the back], ..., hem: the lower end of what hangs round both legs, 0 = nothing does }. 1 = as wide as the doll in its thickest coat. */
export function measure(pieces) {
  const fit = {};
  for (const [name, [form, coat, from, to, middle]] of Object.entries(SIZES)) {
    const found = [[], [], []];
    for (const { drawn: { old, chain } } of pieces) {
      const on = typeof chain === 'function' ? chain.limb : chain;
      if (LIMB[name] ? on !== LIMB[name] : on !== 'trunk' && on !== 'skirt') continue;
      for (let i = 0; i < old.length; i += 3) {
        const [x, y, z] = [old[i] - middle, old[i + 1], old[i + 2]];
        if (y < from || y > to) continue;
        const a = Math.atan2(x, z);
        const side = Math.abs(Math.sin(a)) > 0.75;
        if (side && LIMB[name] && name !== 'shin' && x > 0) continue; // towards the body, where sleeves are cut wide and nothing fits in between
        const p = form.point(a, y, coat);
        found[side ? 0 : z > 0 ? 1 : 2].push(Math.hypot(x, z) / Math.hypot(p[0] - middle, p[2]));
      }
    }
    fit[name] = found.map((l) => (l.length ? +l.sort((a, b) => a - b)[Math.floor(l.length * MOST)].toFixed(2) : 0)); // 0 = nothing of it there
  }
  let low = 9;
  for (const { drawn: { old, chain } } of pieces) if (chain === 'skirt') for (let i = 1; i < old.length; i += 3) low = Math.min(low, old[i]);
  fit.hem = low < 0.8 ? +low.toFixed(2) : 0;
  return fit;
}
