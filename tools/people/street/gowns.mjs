// Long and loose: kurta, thobe, kameez, macawiis, and the skirts of long coats. One tube round both legs, cut wide; how it
// follows them is the chain 'skirt' of shape.mjs. Slits are drawn, not cut, so that a kick never shows what is under it.
import { TOP, inside } from './coats.mjs';
import { Form } from './cloth.mjs';

const TAU = Math.PI * 2;
const step = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Below the hips it falls wide. */
const FALL = [[0.14, 0.236, 0.192, 0.198, 2.3], [0.3, 0.229, 0.184, 0.19, 2.35], [0.47, 0.221, 0.176, 0.182, 2.4], [0.62, 0.213, 0.168, 0.174, 2.45], [0.76, 0.205, 0.16, 0.168, 2.5]];
export const GOWN = new Form([...FALL, ...TOP.rings.map(([y, w, f, b, n]) => (y < 0.9 ? [0.87, 0.197, 0.154, 0.163, 2.5] : [y, w, f, b, n]))]);

/** Cut straighter: a kurta. */
export const KURTA = new Form(GOWN.rings.map(([y, w, f, b, n]) => { const k = y < 0.9 ? 1 - 0.3 * (0.93 - y) * 0.45 : 1; return [y, w * k, f * k, b * k, n]; }));

/** Folds that hang from the hips and get deeper towards the hem. */
export const hanging = (from = 0.98, to = 0.5, k = 0.006, waves = 9) => ({ x, y, z }) => {
  const a = Math.atan2(x, z);
  const t = step(from, to, y);
  return t > 0 ? k * t * (Math.sin(a * waves + 1.3) + 0.55 * Math.sin(a * waves * 0.62 + 4 + y * 3)) : 0;
};

/** Here the two halves of a thobe or an abaya meet: both have the same corners there in every size (`hold`), so nobody sees it. */
export const WAIST = 0.962;

/**
 * From the neck (or `top`) to the hem.
 *   waves   how deep the cloth swings at the hem      lining   what one sees from below
 *   under   { hem, open } of a gilet or an open jacket over it, as `puffer` gets them: there the gown is tucked in, and what
 *           nobody can see is left out, because on the lighter meshes it would come through
 */
export function gown(c, color, { form = GOWN, hem = 0.47, top = null, low = color, seg = 20, waves = 0.007, lining = 'mainLo', fold = hanging(), bone = 'skirt', under = null, ...o } = {}) {
  const n = c.sides(seg);
  const angles = Array.from({ length: n }, (_, i) => (i / n) * TAU - Math.PI);
  const tucked = (a, y) => (under ? 0.016 * step(under.hem - 0.01, under.hem + 0.05, y) * step(under.open(y) - 0.04, under.open(y) + 0.12, Math.abs(a)) : 0);
  const row = (y, l = 0) => angles.flatMap((a) => form.point(a, y, l + waves * step(0.95, hem, y) * Math.sin(a * 5 + 0.7) - tucked(a, y)));
  const heights = [hem, ...form.rings.map((r) => r[0]).filter((y) => y > hem + 0.03 && (!top || y < top - 0.01)), ...(top ? [top] : [])];
  const hidden = under && ((r, k) => {
    const [y0, y1] = [heights[r], heights[r + 1]];
    if (y0 < under.hem + 0.045 || y1 > 1.45) return false;
    const seen = Math.max(under.open(y0), under.open(y1)) + 0.13;
    return Math.abs(angles[k]) > seen && Math.abs(angles[(k + 1) % n]) > seen;
  });
  c.on(bone, () => {
    c.grid(heights.map((y) => row(y)), low, { to: color, closed: true, top: top ? null : 'round', fold, name: 'gown', skip: hidden, ...o });
    inside(c, form, hem, lining, seg, (a) => waves * Math.sin(a * 5 + 0.7));
  });
  return form;
}

/** A line of embroidery or a slit down each side, from the hem up to y1. */
export function slits(c, y0, y1, color, { form = GOWN, width = 0.008, ...o } = {}) {
  c.both(() => c.on('skirt', () => {
    const n = 8;
    c.grid(Array.from({ length: n + 1 }, (_, i) => { const y = y0 + ((y1 - y0) * i) / n; return [-1, 1].flatMap((s) => form.point(-Math.PI / 2 + (s * width) / 2 / 0.17, y, 0.012)); }), color, { flat: true, up: [-1, 0, 0], ...o });
  }));
}
