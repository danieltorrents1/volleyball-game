// Long and loose: kurta, thobe, kameez, macawiis, and the skirts of long coats. One tube round both legs, cut wide; how it
// follows them is the chain 'skirt' of shape.mjs. Slits are drawn, not cut, so that a kick never shows what is under it.
import { TOP } from './coats.mjs';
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

/**
 * From the neck (or `top`) to the hem.
 *   waves   how deep the cloth swings at the hem      lining   what one sees from below
 */
export function gown(c, color, { form = GOWN, hem = 0.47, top = null, low = color, seg = 20, waves = 0.007, lining = 'lining', fold = hanging(), bone = 'skirt', ...o } = {}) {
  const n = c.sides(seg);
  const angles = Array.from({ length: n }, (_, i) => (i / n) * TAU - Math.PI);
  const row = (y, l = 0) => angles.flatMap((a) => form.point(a, y, l + waves * step(0.95, hem, y) * Math.sin(a * 5 + 0.7)));
  const heights = [hem, ...form.rings.map((r) => r[0]).filter((y) => y > hem + 0.03 && (!top || y < top - 0.01)), ...(top ? [top] : [])];
  c.on(bone, () => {
    c.grid(heights.map((y) => row(y)), low, { to: color, closed: true, top: top ? null : 'round', fold, name: 'gown', ...o });
    // The inside of the hem.
    c.grid([row(hem, -0.001), row(hem + 0.05, -0.02), row(hem + 0.16, -0.075)], lining, { closed: true, flip: true, top: 'flat', name: 'lining', fine: 0.3, care: 0.3, until: 1 });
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

/** The skirt of a coat below its body, from the hips to the hem. */
export function tail(c, color, { form, hem, low, seg = 20, ...o }) {
  return gown(c, color, { form, hem, top: 0.93, low, seg, waves: 0.004, ...o });
}
