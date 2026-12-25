// What a fighter only wears now and then, as one more piece that is drawn when it is needed: a bandage for every
// region, splints for broken bones, and the moustache and monocle of a stiff upper lip.
import { BONE, FORMS, bigHead } from './doll.js';
import { BUILD, SKIRT } from './outfits.js';
import { Form } from './tailor.js';

const TAU = Math.PI * 2;

/** Strips of lint laid over each other, with a loose end. slant: how far each strip climbs on its way round. */
function wrap(c, F, y0, y1, { strips = 2, lift = 0.014, slant = 0.014, seg = 12, knot = 0.6 } = {}) {
  const h = (y1 - y0) / strips;
  for (let i = 0; i < strips; i++) {
    const s = i % 2 ? -1 : 1;
    c.band(F, y0 + i * h - 0.003, y0 + (i + 1) * h + 0.003, lift + (i % 2) * 0.003, 'lintLo', { to: 'lint', seg, ink: 0.009, dip: (a) => s * slant * Math.sin(a + 0.6) });
  }
  const p = F.point(knot, (y0 + y1) / 2, lift + 0.004);
  const n = F.normal(knot, (y0 + y1) / 2);
  for (const s of [-1, 1]) c.sweep([[p[0], p[1], p[2], 0.009, 0.006], [p[0] + n[0] * 0.014 + s * 0.02, p[1] + 0.012, p[2] + n[2] * 0.014, 0.013, 0.006], [p[0] + n[0] * 0.018 + s * 0.034, p[1] - 0.014, p[2] + n[2] * 0.018, 0.008, 0.005]], 'lint', { seg: 5, ink: 0.007 });
}

export function aid(c, build) {
  const chest = new Form(BUILD[build]);
  const skirt = new Form(SKIRT[build]);
  c.on(BONE.BAND, () => wrap(c, new Form([[1.45, 0.086, 0.092, 0.092], [1.58, 0.082, 0.086, 0.086]]), 1.487, 1.562, { seg: 14, slant: 0.006, knot: 1.2 }));
  c.on(BONE.BAND + 1, () => {
    wrap(c, chest, 1.2, 1.335, { strips: 3, lift: 0.02, seg: 18, knot: -0.7 });
    // One turn over the shoulder.
    const over = [[-0.12, 1.33, 1], [-0.02, 1.4, 1], [0.075, 1.452, 1]].map(([x, y]) => [...chest.point(chest.angle(x, y), y, 0.017), 0.027, 0.008]);
    const down = [[0.08, 1.45], [0.0, 1.39], [-0.1, 1.32]].map(([x, y]) => [...chest.point(chest.angle(x, y, true), y, 0.017), 0.027, 0.008]);
    c.sweep([...over, [0.095, 1.489, 0, 0.027, 0.008], ...down], 'lintLo', { to: 'lint', seg: 6, face: [0, 0.5, 0.86], ink: 0.009 });
  });
  c.on(BONE.BAND + 2, () => wrap(c, skirt, 1.0, 1.115, { lift: 0.024, seg: 18, knot: 0.5 }));
  c.both((side) => {
    const k = side > 0 ? 0 : 1;
    c.on(BONE.BAND + 3 + k, () => wrap(c, FORMS.upperArm, 1.205, 1.335, { strips: 3, seg: 10, knot: -1.1 }));
    c.on(BONE.BAND + 5 + k, () => wrap(c, FORMS.thigh, 0.6, 0.76, { strips: 3, seg: 11, knot: -0.6 }));
    // Two wooden spoons for an arm, two rulers for a leg.
    c.on(BONE.SPLINT + k, () => {
      for (const [x, z] of [[-0.305, 0], [-0.235, -0.078]]) {
        c.sweep([[x, 0.895, z, 0.012, 0.01], [x, 1.1, z, 0.012, 0.01], [x, 1.13, z, 0.024, 0.012], [x, 1.17, z, 0.028, 0.012], [x, 1.2, z, 0.012, 0.008]], 'stickLo', { to: 'stick', seg: 6, face: x < -0.3 ? [1, 0, 0] : [0, 0, 1], ink: 0.009 });
      }
      for (const y of [0.945, 1.075]) c.band(FORMS.foreArm, y - 0.017, y + 0.017, 0.024, 'lintLo', { to: 'lint', seg: 10, ink: 0.008 });
    });
    c.on(BONE.SPLINT + 2 + k, () => {
      for (const s of [-1, 1]) {
        c.box(0.014, 0.36, 0.044, 'stick', { p: [-0.1 + s * 0.086, 0.3, 0], ink: 0.01 });
        for (let i = 0; i < 6; i++) c.box(0.003, 0.004, i % 2 ? 0.014 : 0.024, 'leather', { p: [-0.1 + s * 0.094, 0.16 + i * 0.055, 0.012], ink: false, bevel: 0 });
      }
      for (const y of [0.2, 0.4]) c.band(FORMS.shin, y - 0.02, y + 0.02, 0.029, 'lintLo', { to: 'lint', seg: 10, ink: 0.008 });
    });
  });
  c.on(BONE.LIP, () => bigHead(c, () => {
    for (const s of [-1, 1]) {
      c.sweep([[0, 1.652, 0.182, 0.018], [s * 0.03, 1.648, 0.186, 0.029, 0.023], [s * 0.066, 1.634, 0.176, 0.027, 0.02], [s * 0.104, 1.632, 0.156, 0.018, 0.015], [s * 0.136, 1.658, 0.146, 0.011], [s * 0.146, 1.694, 0.147, 0.0075], [s * 0.128, 1.716, 0.152, 0.006], [s * 0.112, 1.704, 0.155, 0.004]], 'wax', { to: 'waxHi', seg: 8, steps: 2, ink: 0.01, face: [0, 1, 0.1] });
    }
    // The monocle, with its cord down to the collar.
    const [x, y, z, r] = [0.055, 1.728, 0.186, 0.057];
    c.sweep(Array.from({ length: 15 }, (_, i) => [x + Math.sin((i / 14) * TAU) * r, y + Math.cos((i / 14) * TAU) * r, z - Math.max(0, Math.sin((i / 14) * TAU)) * 0.03, 0.0075]), 'brass', { to: 'brassHi', seg: 6, ink: 0.007, face: [0, 0, 1] });
    c.sweep([[x + r * 0.9, y - 0.02, z - 0.03, 0.004], [x + r * 1.5, 1.66, 0.13, 0.004], [x + r * 1.5, 1.58, 0.13, 0.004], [x + r, 1.545, 0.14, 0.004]], 'brass', { seg: 4, ink: 0.005 });
    c.sweep([[x - 0.026, y + 0.012, z + 0.004, 0.0015], [x - 0.01, y + 0.034, z + 0.004, 0.005, 0.002], [x + 0.008, y + 0.042, z + 0.002, 0.0015]], 'white', { seg: 4, ink: false, glow: 0.9, face: [0, 0, 1] });
  }));
}
