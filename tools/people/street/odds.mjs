// The small things, by the keys of shared/wear.js: what hangs round a neck, sits on a hand or crosses a chest. `fat` moves
// them outwards, for whoever wears something thick underneath: the page works out how far (`ride`).
import { TOP } from './coats.mjs';
import { bangles } from './extras.mjs';
import { grown } from './face.mjs';
import { COMMON, only } from './folk.mjs';
import { feelings } from './face.mjs';
import { hands, rings } from './hands.mjs';
import { snood } from './hoods.mjs';
import { norf } from './marks.mjs';
import { hoops } from './trinkets.mjs';
import { Form } from './cloth.mjs';

const TAU = Math.PI * 2;

export const ODDS = {
  // High on the chest, the strap short, over the coat.
  pouch(c, m) {
    const F = TOP.wider(0.006 + 0.031 * m.fat);
    c.on('trunk', () => {
      // Close together, because between two points a strap goes straight, and at the side that would be through the coat.
      const dense = (pts) => pts.flatMap((p, i) => (i ? [1, 2, 3].map((k) => p.map((v, j) => pts[i - 1][j] + ((v - pts[i - 1][j]) * k) / 3)) : [p]));
      const line = (pts, back, l) => dense(pts).map(([x, y]) => [...F.point(F.angle(x, y, back), y, l + 0.005), 0.0135, 0.0045]);
      c.sweep([...line([[-0.16, 1.215], [-0.105, 1.255], [-0.04, 1.31], [0.022, 1.365], [0.078, 1.415], [0.106, 1.447]], false, 0.007), [0.12, 1.484 + 0.008 * m.fat, 0, 0.0135, 0.0045], ...line([[0.11, 1.447], [0.078, 1.4], [0.04, 1.355], [0, 1.315], [-0.05, 1.27], [-0.1, 1.235], [-0.16, 1.21]], true, 0.007)], 'mainLo', { care: 2.4, seg: 4, face: [0, 0.4, 0.9], name: 'strap', fine: 0.5 });
      const [, w, , , , , ] = F.at(1.212);
      c.sweep([[-0.16, 1.215], [-0.16, 1.21]].map(([x, y], i) => [...F.point(F.angle(x, y, i > 0), y, 0.012), 0.0135, 0.0045]).flatMap((p, i) => (i ? [p] : [p, [-w * 0.93 - 0.011, 1.2135, 0.07, 0.0135, 0.0045], [-w - 0.011, 1.212, 0, 0.0135, 0.0045], [-w * 0.93 - 0.011, 1.211, -0.07, 0.0135, 0.0045]])), 'mainLo', { seg: 4, face: [1, 0, 0], name: 'strap', fine: 0.5 });
      const at = F.point(F.angle(-0.012, 1.315), 1.315, 0.027);
      c.group(at, [-0.03, -0.05, -0.3], () => {
        c.box(0.168, 0.112, 0.052, 'mainMid', { to: 'main', bevel: 0.015, name: 'bag', care: 1.5 });
        c.box(0.128, 0.054, 0.018, 'main', { p: [0, -0.016, 0.028], bevel: 0.006, name: 'bag', until: 1 });
        c.box(0.136, 0.0075, 0.007, 'silver', { p: [0, 0.031, 0.0265], bevel: 0, until: 0, fine: 0.5, gloss: 0.7, name: 'zip' });
        c.box(0.052, 0.018, 0.004, 'ink', { p: [0, -0.014, 0.038], bevel: 0, until: 0, fine: 2.4, name: 'badge', even: true, paint: ({ x, y }) => (Math.abs(y - 1.301) < 0.0042 && Math.abs(Math.sin((x + 0.012) * 480)) > 0.45 ? 'white' : null) });
      });
    });
  },

  // Cuffs under the sleeves.
  gloves: (c) => hands(c, { skin: 'mainMid', palm: 'mainLo', nails: null, to: 'main', fold: (p) => 0.0007 * Math.sin(p.u * 420) }),

  // Thick, over the tee, with a plate on which three towers stand.
  chain(c, m) {
    const F = TOP.wider(0.031 * m.fat);
    const y = 1.322;
    const p = (x, v, l = 0.012) => [...F.point(F.angle(x, v), v, l), 0.0098];
    const half = [p(0, y, 0.014), p(0.034, y + 0.018), p(0.066, y + 0.062), p(0.087, y + 0.108, 0.011), p(0.098, y + 0.134, 0.008)];
    const link = (q) => ['mainLo', 0.75 * Math.max(0, Math.sin(q.v * 300)) ** 2];
    const o = { gloss: 0.95, until: 1, metal: true };
    c.on('trunk', () => {
      c.sweep([...half.slice(1).reverse().map(([x, ...q]) => [-x, ...q]), ...half], 'mainSoft', { to: 'mainHi', steps: 3, seg: 5, name: 'chain', fine: 1, care: 2, paint: link, fold: (q) => 0.0022 * Math.sin(q.v * 300), ...o });
      const z = F.point(0, y - 0.04, 0.012)[2];
      c.group([0, y - 0.042, z], [-0.08, 0, 0], () => c.box(0.064, 0.058, 0.012, 'main', { to: 'mainHi', bevel: 0.004, name: 'plate', fine: 1.8, care: 2, paint: ({ x, y: v, nz }) => { const k = Math.round(x / 0.018); return nz > 0.6 && Math.abs(k) < 2 && Math.abs(x - k * 0.018) < 0.0058 && v > y - 0.062 && v < y - 0.042 + [0.004, 0.014, -0.004][k + 1] ? 'mainLo' : null; }, ...o }));
    });
  },

  // If a budgie can sit in it, it is big enough.
  hoops: (c) => c.on('head', () => grown(c, () => hoops(c, 'main', 'mainHi'))),

  // Coins on both hands, faces outwards.
  sovs: (c) => rings(c, ['Index', 'Middle', 'Ring', 'Pinky'], 'main', 'mainHi'),

  // Over the coat, or what are they for.
  pearls(c, m) {
    c.on('trunk', () => {
      const B = new Form([[1.42, 0.13, 0.128, 0.12], [1.47, 0.09, 0.1, 0.098], [1.53, 0.086, 0.094, 0.092]]).wider(0.03 * m.fat);
      for (let i = -5; i <= 5; i++) c.orb(B.point(i * 0.172, 1.462 + Math.abs(i) ** 1.5 * 0.0042, 0.004), 0.0118, 'main', { to: 'mainHi', seg: 6, gloss: 0.7, until: i % 2 ? 0 : 1, name: 'pearl', fine: 0.7, care: 60 });
    });
  },

  // Up over the nose.
  snood: (c, m) => { const { P, S } = COMMON; for (const hood of ['down', 'up']) only(c, `hood=${hood}`, () => c.on('head', () => grown(c, () => snood(c, S, feelings(P, m), { half: hood === 'up' })))); },

  // One plain band of steel, on the right.
  bangle: (c) => bangles(c, 1, ['main'], { y: 0.884, lift: -0.012 }),

  // Handed down: three on the right, two on the left.
  bangles(c) {
    bangles(c, 1, ['main', 'mainHi', 'main'], { y: 0.872, lift: -0.011 });
    bangles(c, -1, ['mainHi', 'main'], { y: 0.876, lift: -0.011 });
  },
};
export { TAU, norf };
