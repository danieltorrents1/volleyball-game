// Small things on a head: glasses, earrings, a bun, rollers under a net.
import { Form } from './cloth.mjs';
import { step } from './face.mjs';
import { grooves, strands } from './hair.mjs';

const TAU = Math.PI * 2;

/** Big round glasses on a chain. */
export function glasses(c) {
  for (const s of [-1, 1]) {
    const n = 12;
    const r = 0.064;
    c.sweep(Array.from({ length: n + 1 }, (_, i) => {
      const a = ((i % n) / n) * TAU;
      return [s * (0.063 + Math.sin(a) * r), 1.727 + Math.cos(a) * r * 0.92, 0.186 - Math.max(0, Math.sin(a)) ** 2 * 0.026, 0.0088];
    }), 'ownMid', { to: 'own', seg: 4, face: [0.7, 0, 0.7], base: null, top: null, name: 'glasses', gloss: 0.6, fine: 0.5, care: 8 });
    c.sweep([[s * 0.125, 1.735, 0.158, 0.008], [s * 0.158, 1.74, 0.09, 0.007], [s * 0.178, 1.738, 0.0, 0.006]], 'ownMid', { seg: 4, name: 'glasses', gloss: 0.6, fine: 0.4, care: 4, until: 1 });
    c.sweep([[0.13, 1.726, 0.155], [0.158, 1.67, 0.13], [0.168, 1.61, 0.09], [0.158, 1.555, 0.045], [0.12, 1.518, 0], [0.065, 1.505, -0.045]].map(([x, y, z]) => [s * x, y, z, 0.0042]), 'brass', { seg: 3, name: 'chain', gloss: 0.7, metal: true, fine: 0.4, care: 4, until: 0 });
  }
  c.sweep([[-0.012, 1.735, 0.189, 0.0072], [0, 1.742, 0.192, 0.0072], [0.012, 1.735, 0.189, 0.0072]], 'own', { seg: 4, name: 'glasses', gloss: 0.6, fine: 0.4, care: 4 });
}

/** Big gold hoops in both ears. */
export function hoops(c) {
  for (const s of [-1, 1]) {
    const m = 12;
    c.sweep(Array.from({ length: m + 1 }, (_, i) => { const a = ((i % m) / m) * TAU; return [s * (0.181 + 0.012 * Math.sin(a) ** 2), 1.606 + Math.cos(a) * 0.054, 0.004 + Math.sin(a) * 0.05, 0.0088]; }), 'brass', { to: 'brassHi', seg: 4, base: null, top: null, face: [0.7, 0.7, 0], name: 'earring', gloss: 0.75, metal: true, fine: 0.5, care: 6 });
  }
}

/** Gold drops that swing from the ears: a stud, a bell and a pearl under it. */
export function drops(c) {
  for (const s of [-1, 1]) {
    const x = s * 0.172;
    c.orb([x, 1.664, 0.004], [0.009, 0.009, 0.009], 'brassHi', { seg: 5, name: 'earring', gloss: 0.8, metal: true, fine: 0.5, care: 6, until: 1 });
    c.group([x, 0, 0.004], null, () => c.loft([[1.623, 0.0185], [1.64, 0.015], [1.65, 0.0055], [1.658, 0.003]], 'brass', { to: 'brassHi', seg: 7, base: 'flat', care: 6, name: 'earring', gloss: 0.8, metal: true, fine: 0.7, until: 1, fold: (p) => 0.0012 * Math.cos(p.u * 340) }));
    c.orb([x, 1.616, 0.004], [0.0065, 0.0065, 0.0065], 'pearl', { seg: 4, name: 'earring', gloss: 0.6, fine: 0.4, care: 6, until: 0 });
  }
}

/** A high bun in a band of the wearer's colour. */
export function bun(c, color, light) {
  c.loft([[1.878, 0.036], [1.888, 0.047], [1.902, 0.047], [1.911, 0.036]], 'ownMid', { to: 'own', seg: 10, z: -0.052, name: 'band', fine: 0.6, fold: (p) => 0.0015 * Math.cos(p.u * 260) });
  c.orb([0, 1.966, -0.06], [0.082, 0.072, 0.08], color, { seg: 13, name: 'bun', gloss: 0.3, fine: 1, care: 1.5, fold: (p) => 0.003 * Math.sin(p.u * 70 + p.v * 60), paint: (p) => [light, 0.45 * step(0.2, 1, Math.sin(p.u * 70 + p.v * 60 + 1))] });
}

/** Hair in pink rollers under a net. */
export function rollers(c, hair) {
  const H = new Form([[1.79, 0.166, 0.152, 0.175, 2.2, 0.008], [1.83, 0.163, 0.152, 0.172, 2.2, 0.008], [1.872, 0.13, 0.122, 0.138, 2.1, 0.008], [1.9, 0.07, 0.066, 0.075, 2, 0.008], [1.906, 0.03, 0.03, 0.03, 2, 0.008]]);
  c.loft(H, hair, { seg: 14, base: null, name: 'hair', fine: 0.8, gloss: 0.25, fold: grooves(), paint: strands('#ffffff'), dip: (a, y) => (y < 1.8 ? 0.022 * Math.max(0, Math.cos(a)) : 0) });
  /** One roller from p to q: ridges round it, dark ends. */
  const one = (p, q, r) => c.sweep([[...p, r], [...q, r]], 'roller', { seg: 8, base: 'flat', top: 'flat', name: 'roller', fine: 0.7, care: 1.2, face: [0.1, 0.2, 1], fold: (v) => 0.0025 * Math.cos(v.v * 330), paint: (v) => (Math.max(Math.abs(v.nx) * (Math.abs(p[1] - q[1]) < 0.05 ? 1 : 0), Math.abs(v.ny) * (Math.abs(p[1] - q[1]) < 0.05 ? 0 : 1)) > 0.93 ? ['rollerLo', 0.9] : ['rollerLo', 0.42 * step(0.2, 0.9, -Math.cos(v.v * 330))]) });
  const pair = (y, z, r, half, tilt) => {
    for (const s of [-1, 1]) { const at = (x) => [s * x, y - (x / half) ** 2 * tilt, z]; const e = [at(0.004), at(half)]; one(...(s > 0 ? e : e.reverse()), r); }
  };
  pair(1.868, 0.134, 0.043, 0.13, 0.026);
  pair(1.938, 0.066, 0.046, 0.12, 0.026);
  pair(1.95, -0.03, 0.046, 0.118, 0.026);
  pair(1.893, -0.12, 0.046, 0.12, 0.026);
  pair(1.8, -0.172, 0.043, 0.112, 0.018);
  for (const s of [-1, 1]) one([s * 0.195, 1.724, -0.03], [s * 0.184, 1.846, -0.03], 0.04);
  // The net shows as a soft edge round the brow.
  const N = new Form([[1.775, 0.176, 0.178, 0.216, 2.2], [1.84, 0.196, 0.184, 0.214, 2.2]]);
  const n = 14;
  c.sweep(Array.from({ length: n + 1 }, (_, i) => { const a = ((i % n) / n + 0.5) * TAU; return [...N.point(a, 1.795 - 0.055 * (0.5 - 0.5 * Math.cos(a)), 0), 0.0085]; }), 'net', { seg: 4, base: null, top: null, name: 'net', care: 2, fine: 0.5 });
}
