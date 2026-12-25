// What the birds wear: a knocked-out player comes back as a pigeon in a tiny copy of what they had on their head. Hats made
// for people are drawn on a head of natural size and shrunk; what is pulled over a head or grows on it is cut for the bird.
import { HATS as LOOKS } from '../../shared/constants.js';
import { bigHead } from './doll.js';
import { Form } from './tailor.js';

const TAU = Math.PI * 2;

/** What people wear for their faith is not for birds: they get something else that suits the clothes. */
const INSTEAD = { turban: 'beanie', kurta: 'beanie', thobe: 'bucket', hijab: 'hood', auntie: 'nan', adeer: 'gaffer' };
export const birdLook = (number) => {
  const { key } = LOOKS[number % LOOKS.length];
  return INSTEAD[key] || key;
};

const DOME = [[1.772, 0.168, 0.176, 0.178, 2.1], [1.81, 0.173, 0.18, 0.183, 2.1], [1.86, 0.166, 0.172, 0.176, 2.1], [1.905, 0.142, 0.147, 0.152, 2.1], [1.938, 0.098, 0.102, 0.106, 2], [1.952, 0.045]];

const LARGE = {
  cap(c) {
    const F = new Form(DOME, { steps: 2 });
    c.loft(F, 'ownMid', { to: 'own', seg: 18 });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + TAU / 12;
      c.grid([1.79, 1.83, 1.87, 1.91, 1.94].map((y) => [...F.point(a - 0.022, y, 0.002), ...F.point(a + 0.022, y, 0.002)]), 'ownLo');
    }
    c.orb([0, 1.956, 0], [0.018, 0.01, 0.018], 'ownLo', { seg: 7 });
    c.patch(F, [[-0.046, 1.808, 0.046, 1.808], [-0.05, 1.84, 0.05, 1.84], [-0.036, 1.873, 0.036, 1.873]], 'white', { lift: 0.007, thick: 0.01, across: 3 });
    peak(c, { y: 1.792, reach: 0.13, bend: 0.055, drop: 0.24, wide: 1.02, color: 'ownLo', to: 'ownMid' });
  },

  beanie(c) {
    const F = new Form([[1.76, 0.17, 0.174, 0.182, 2.1], [1.81, 0.175, 0.179, 0.188, 2.1], [1.87, 0.17, 0.172, 0.185, 2.1, -0.002], [1.925, 0.148, 0.148, 0.166, 2.1, -0.008], [1.965, 0.108, 0.106, 0.128, 2, -0.02], [1.985, 0.06, 0.056, 0.075, 2, -0.035], [1.99, 0.03, 0.028, 0.03, 2, -0.042]], { steps: 1 });
    // Its ribs are part of the shape.
    const n = c.sides(15) * 2;
    c.grid(F.rings.map((r) => Array.from({ length: n }, (_, i) => F.point((i / n) * TAU - Math.PI, r[0], i % 2 ? 0.0035 : -0.0035)).flat()), 'knit', { to: 'knitHi', closed: true, top: 'round', bright: Array.from({ length: n }, (_, i) => (i % 2 ? 1.12 : 0.74)) });
    c.band(F, 1.756, 1.822, 0.019, 'knit', { to: 'knitHi', seg: 22, mids: 1, edge: 0.01, sink: 0, dip: (a) => 0.018 * (1 - Math.cos(a)) * -0.5 });
    c.patch(F, [[-0.036, 1.779, 0.036, 1.779], [-0.036, 1.808, 0.036, 1.808]], 'own', { lift: 0.027, thick: 0.01, across: 2 });
    c.stroke(F, [[-0.022, 1.794], [0.022, 1.794]], 0.008, 'white', { lift: 0.0285 });
  },

  bucket(c) {
    const F = new Form([[1.775, 0.172, 0.178, 0.18, 2.1], [1.82, 0.168, 0.173, 0.175, 2.1], [1.87, 0.158, 0.163, 0.165, 2.15], [1.91, 0.149, 0.153, 0.155, 2.2], [1.921, 0.134, 0.138, 0.14, 2.2]], { steps: 1 });
    c.loft(F, 'ownMid', { to: 'own', seg: 18 });
    const n = c.sides(20);
    const zig = (y, w, color) => {
      const m = 20;
      const row = (d) => Array.from({ length: m + 1 }, (_, i) => F.point((i / m) * TAU, y + d + (i % 2 ? 0.012 : -0.012), 0.004)).flat();
      c.grid([row(-w), row(w)], color);
    };
    zig(1.846, 0.011, 'print');
    zig(1.818, 0.007, 'navyLo');
    const ring = (r, y) => Array.from({ length: n }, (_, i) => {
      const a = (i / n) * TAU - Math.PI;
      const wave = 0.007 * Math.sin(a * 3 + 0.6);
      return [Math.sin(a) * r, y + wave * ((r - 0.16) / 0.07), Math.cos(a) * r * 1.03];
    }).flat();
    c.grid([ring(0.16, 1.782), ring(0.205, 1.762), ring(0.25, 1.735), ring(0.256, 1.742), ring(0.25, 1.75), ring(0.205, 1.776), ring(0.166, 1.8)], 'ownLo', { to: 'own', closed: true });
    for (const [r, y] of [[0.19, 1.7845], [0.222, 1.7675]]) c.grid([ring(r + 0.005, y - 0.0025), ring(r, y + 0.0018)], 'ownLo', { closed: true });
  },

  helmet(c) {
    const F = new Form([[1.585, 0.176, 0.12, 0.17, 2.2], [1.63, 0.194, 0.15, 0.196, 2.2], [1.7, 0.207, 0.18, 0.214, 2.2], [1.78, 0.211, 0.206, 0.22, 2.2], [1.85, 0.203, 0.206, 0.212, 2.15], [1.91, 0.177, 0.181, 0.186, 2.1], [1.955, 0.134, 0.138, 0.142, 2.1], [1.98, 0.082, 0.085, 0.088, 2], [1.987, 0.036]], { steps: 1 });
    const edge = c.cowl(F, 1.585, 1.987, { y: 1.655, h: 0.155, w: 1.02, n: 2.8 }, 'helmetLo', { to: 'helmet', seg: 20 });
    // Rubber along the edge: only the part above the lower rim.
    const m = c.sides(20);
    const lip = [];
    for (let i = 0; i <= m; i++) {
      const [a, y] = edge(-0.31 + (i / m) * 0.62);
      if (y > 1.588) lip.push([...F.point(a, y, 0.0), 0.011]);
    }
    c.sweep(lip, 'ink', { seg: 6 });
    c.band(F, 1.584, 1.606, 0.006, 'ink', { arc: [1.05, TAU - 1.05], seg: 16 });
    // A broad stripe over the top in the wearer's colour, with a thin one on each side.
    const over = (x, w, color) => {
      const pts = [];
      for (const y of [1.83, 1.88, 1.93, 1.965, 1.981]) pts.push(F.point(F.angle(x, y), y, 0.0035));
      for (const y of [1.965, 1.93, 1.87, 1.79, 1.7, 1.62]) pts.push(F.point(F.angle(x, y, true), y, 0.0035));
      c.grid(pts.map(([, y, z]) => [x - w, x + w].map((v) => [v, y - (Math.abs(v) / 0.2) ** 2 * 0.003, z]).flat()), color, { flip: true, up: [0, 1, 0] });
    };
    over(0, 0.034, 'own');
    for (const s of [-1, 1]) over(s * 0.05, 0.006, 'ink');
    // The visor, up, on two round hinges.
    c.group([0, 1.765, 0], [-0.62, 0, 0], () => {
      const V = new Form([[-0.07, 0.226, 0.245, 0.22, 2.1], [0, 0.23, 0.255, 0.223, 2.1], [0.05, 0.228, 0.252, 0.22, 2.1], [0.09, 0.222, 0.242, 0.21, 2.1]]);
      c.band(V, -0.06, 0.082, 0.003, 'visor', { to: 'visorHi', arc: [-1.42, 1.42], seg: 14, mids: 2, sink: 0.004, glow: 0.12 });
      for (const [x, w] of [[-0.09, 0.016], [-0.052, 0.007]]) c.stroke(V, [[x - 0.012, -0.03], [x + 0.016, 0.058]], w, 'white', { lift: 0.006, glow: 0.5 });
    });
    for (const s of [-1, 1]) c.stud(F.point(s * 1.5, 1.762, 0.012), [s, 0, 0.05], 0.026, 'silverLo', { seg: 9, h: 0.014 });
    c.sweep([[-0.17, 1.62, 0.03, 0.012, 0.005], [-0.12, 1.566, 0.09, 0.012, 0.005], [-0.05, 1.538, 0.13, 0.013, 0.005], [0.05, 1.538, 0.13, 0.013, 0.005], [0.12, 1.566, 0.09, 0.012, 0.005], [0.17, 1.62, 0.03, 0.012, 0.005]], 'ink', { seg: 5 });
  },

  nan(c) {
    const H = new Form([[1.79, 0.166, 0.152, 0.175, 2.2, 0.008], [1.83, 0.163, 0.152, 0.172, 2.2, 0.008], [1.872, 0.13, 0.122, 0.138, 2.1, 0.008], [1.9, 0.07, 0.066, 0.075, 2, 0.008], [1.905, 0.03, 0.03, 0.03, 2, 0.008]]);
    c.loft(H, 'net', { to: 'white', seg: 14, dip: (a, y) => (y < 1.8 ? 0.022 * Math.max(0, Math.cos(a)) : 0) });
    const roller = (y, z, r, half, tilt = 0) => {
      for (const s of half > 0.08 ? [-1, 1] : [0]) {
        const L = s ? half * 0.48 : half;
        const x = s * half * 0.52;
        const at = (u) => [x + u * L, y - Math.abs(s ? (x + u * L) / half : u) ** 2 * tilt, z];
        c.sweep([[...at(-1), r * 0.8], [...at(-0.94), r], [...at(0.94), r], [...at(1), r * 0.8]], 'rollerLo', { to: 'roller', seg: 9, base: 'flat', top: 'flat', face: [0, 0, 1] });
        // Its ridges, and dark ends.
        for (const u of [-0.5, 0, 0.5]) c.sweep([[...at(u - 0.05), r * 1.06], [...at(u + 0.05), r * 1.06]], 'rollerLo', { seg: 9, face: [0, 0, 1], base: null, top: null });
        for (const e of [-1, 1]) c.stud(at(e * 1.0), [e, 0, 0], r * 0.42, 'rollerLo', { h: 0.002, seg: 6, rim: false });
      }
    };
    roller(1.868, 0.134, 0.043, 0.13, 0.03);
    roller(1.938, 0.066, 0.046, 0.12, 0.03);
    roller(1.95, -0.03, 0.046, 0.118, 0.03);
    roller(1.893, -0.12, 0.046, 0.12, 0.03);
    roller(1.8, -0.172, 0.043, 0.112, 0.02);
    for (const s of [-1, 1]) for (const [z, y] of [[-0.03, 1.79]]) c.sweep([[s * 0.194, y - 0.066, z, 0.032], [s * 0.195, y - 0.06, z, 0.04], [s * 0.186, y + 0.05, z, 0.04], [s * 0.182, y + 0.056, z, 0.032]], 'rollerLo', { to: 'roller', seg: 8, base: 'flat', top: 'flat' });
    // The net shows as a soft edge round the brow and a few wide meshes.
    const N = new Form([[1.775, 0.176, 0.178, 0.216, 2.2], [1.84, 0.196, 0.184, 0.214, 2.2]]);
    c.sweep(Array.from({ length: 19 }, (_, i) => [...N.point((i / 18) * TAU, 1.795 - 0.055 * (0.5 - 0.5 * Math.cos((i / 18) * TAU)), 0), 0.0085]), 'net', { seg: 5, base: null, top: null });
  },

  gaffer(c) {
    c.group([0, 1.79, 0], [0.045, 0, 0.06], () => {
      const F = new Form([[-0.03, 0.162, 0.168, 0.176, 2.2], [-0.002, 0.174, 0.182, 0.184, 2.3, 0.002], [0.026, 0.188, 0.2, 0.188, 2.4, 0.01], [0.05, 0.186, 0.202, 0.182, 2.4, 0.014], [0.072, 0.16, 0.176, 0.154, 2.3, 0.014], [0.087, 0.104, 0.118, 0.1, 2.2, 0.014], [0.091, 0.04]]);
      c.loft(F, 'tweedLo', { to: 'tweed', seg: 18 });
      const n = 8;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + TAU / 16;
        const row = (y, w) => [...F.point(a - w, y, 0.003), ...F.point(a + w, y, 0.003)];
        c.grid([row(0.026, 0.018), row(0.05, 0.018), row(0.072, 0.022), row(0.087, 0.034)], 'tweedLine');
      }
      c.orb([0, 0.094, 0.014], [0.019, 0.011, 0.019], 'tweed', { seg: 7 });
      const peak = (r, y) => {
        const row = [];
        for (let i = 0; i <= 9; i++) {
          const a = -1.08 + (i / 9) * 2.16;
          row.push(Math.sin(a) * (0.17 + r * 0.42), y - 0.02 * Math.cos(a) - r * 0.2, 0.012 + Math.cos(a) * (0.172 + r));
        }
        return row;
      };
      c.grid([peak(-0.03, -0.012), peak(0.06, -0.014), peak(0.09, -0.012), peak(0.095, -0.003), peak(0.086, 0.007), peak(0.045, 0.014), peak(-0.02, 0.022)], 'tweedLo', { to: 'tweed' });
    });
  },
};

/** A curved peak at the front of a cap. */
function peak(c, { y, reach, bend, drop, wide, color, to }) {
  const row = (r, h) => {
    const out = [];
    for (let i = 0; i <= 10; i++) {
      const a = -wide + (i / 10) * 2 * wide;
      const k = 0.25 + 0.75 * Math.max(0, Math.cos(a * 0.92)) ** 0.6;
      const x = Math.sin(a) * (0.17 + r * 0.3);
      out.push(x, y + h - r * k * drop - bend * (x / 0.17) ** 2 * (0.35 + r * 3), Math.cos(a) * 0.174 + r * k);
    }
    return out;
  };
  c.grid([row(-0.02, -0.006), row(reach * 0.6, -0.007), row(reach * 0.96, -0.005), row(reach, 0), row(reach * 0.95, 0.007), row(reach * 0.55, 0.01), row(-0.02, 0.012)], color, { to });
  c.grid([row(reach * 0.78, 0.0105), row(reach * 0.72, 0.011)], 'ownLo', { up: [0, 1, 0] });
}

/** A ring round the bird's face, wide enough for eyes and beak: what the edge of a hood is sewn to. */
function rim(c, r, color, { to, size = 0.05, z = 0.112, n = 18, bump = 0 } = {}) {
  c.sweep(Array.from({ length: n + 1 }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return [Math.sin(a) * size, 0.322 + Math.cos(a) * size, z - Math.abs(Math.sin(a)) * 0.006 - Math.cos(a) * 0.012, r + (i % 2 ? bump : 0)];
  }), color, { to, seg: 6, base: null, top: null });
}

const hood = (c, color, to) => {
  c.orb([0, 0.322, 0.076], [0.061, 0.064, 0.056], color, { to, seg: 13 });
  c.sweep([[0, 0.372, 0.058, 0.03], [0, 0.384, 0.036, 0.018], [0, 0.385, 0.018, 0.005]], to, { seg: 7 });
  c.loft([[0.262, 0.066, 0.06, 0.062], [0.285, 0.056, 0.05, 0.054], [0.305, 0.05]], color, { z: 0.074, seg: 12 });
};

const SMALL = {
  bally(c) {
    c.orb([0, 0.321, 0.084], [0.056, 0.055, 0.053], 'knit', { to: 'knitHi', seg: 14 });
    c.loft([[0.258, 0.05], [0.28, 0.048], [0.3, 0.044]], 'knitLo', { to: 'knit', z: 0.08, seg: 12 });
    c.sweep([[-0.03, 0.302, 0.136, 0.006], [0, 0.297, 0.146, 0.007], [0.03, 0.302, 0.136, 0.006]], 'knitLo', { seg: 5 });
  },
  hood(c) {
    hood(c, 'mainMid', 'main');
    rim(c, 0.0095, 'mainLo', { to: 'mainMid' });
    for (const s of [-1, 1]) c.sweep([[s * 0.02, 0.272, 0.118, 0.004], [s * 0.024, 0.24, 0.146, 0.004], [s * 0.024, 0.232, 0.148, 0.006]], 'cream', { seg: 5 });
  },
  parka(c) {
    hood(c, 'mainMid', 'main');
    const n = 15;
    rim(c, 0.012, 'pelt');
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const at = (r, z) => [Math.sin(a + r * 1.6) * (0.046 + r), 0.322 + Math.cos(a + r * 1.6) * (0.046 + r), 0.112 + z - Math.cos(a) * 0.012];
      const k = 0.7 + 0.5 * Math.abs(Math.sin(i * 7.3));
      c.sweep([[...at(-0.008, 0.008), 0.009, 0.006], [...at(0.012, 0.012), 0.0125, 0.007], [...at(0.036 * k, 0.002), 0.002]], i % 3 ? 'pelt' : 'peltLo', { to: 'peltHi', seg: 5, face: [0, 0, 1] });
    }
  },
  trim(c) {
    c.loft([[0.341, 0.049, 0.036, 0.052, 2.5], [0.355, 0.046, 0.038, 0.048, 2.6], [0.374, 0.037, 0.033, 0.039, 2.6], [0.381, 0.02]], 'hairLo', { to: 'hair', z: 0.092, seg: 13 });
    for (let i = 0; i < 7; i++) c.orb([Math.sin(i * 2.4) * 0.011 * Math.sqrt(i), 0.378 - i * 0.001, 0.09 + Math.cos(i * 2.4) * 0.011 * Math.sqrt(i)], [0.012, 0.008, 0.012], 'hair', { seg: 6 });
    // The chain hangs over the breast.
    const n = 14;
    c.sweep(Array.from({ length: n + 1 }, (_, i) => {
      const a = (i / n) * Math.PI * 2;
      return [Math.sin(a) * 0.074, 0.228 - 0.024 * Math.cos(a), 0.076 + Math.cos(a) * 0.072, 0.0055];
    }), 'brass', { to: 'brassHi', seg: 5, base: null, top: null });
    c.box(0.032, 0.032, 0.008, 'brass', { p: [0, 0.184, 0.151], to: 'brassHi', bevel: 0.003 });
  },
  hoops(c) {
    c.orb([0, 0.329, 0.078], [0.051, 0.05, 0.05], 'hairLo', { to: 'hair', seg: 13 });
    c.orb([0, 0.378, 0.068], [0.014, 0.007, 0.014], 'own', { seg: 8 });
    c.orb([0, 0.402, 0.066], [0.027, 0.024, 0.027], 'hairLo', { to: 'hair', seg: 10 });
    for (const s of [-1, 1]) {
      c.sweep(Array.from({ length: 13 }, (_, i) => [s * 0.057, 0.288 + Math.cos((i / 12) * Math.PI * 2) * 0.021, 0.086 + Math.sin((i / 12) * Math.PI * 2) * 0.021, 0.0042]), 'brass', { to: 'brassHi', seg: 5, face: [1, 0, 0], base: null, top: null });
      for (const [x, y] of [[0.05, 0.344], [0.058, 0.336]]) c.sweep([[s * (x - 0.012), y, 0.133, 0.0035], [s * x, y + 0.004, 0.136, 0.0025], [s * (x + 0.008), y + 0.012, 0.137, 0.0008]], 'lash', { seg: 4 });
    }
  },
  // A pigeon in a pigeon mask: a second, smaller head on top of the first.
  pigeon(c) {
    c.loft([[0.348, 0.046, 0.042, 0.046], [0.36, 0.034, 0.032, 0.034], [0.378, 0.026], [0.396, 0.024]], 'plum', { to: 'gleam', z: 0.09, seg: 12 });
    c.orb([0, 0.414, 0.096], [0.031, 0.031, 0.034], 'bird', { to: 'birdHi', seg: 12 });
    c.sweep([[0, 0.41, 0.124, 0.011, 0.009], [0, 0.406, 0.14, 0.008, 0.007], [0, 0.398, 0.152, 0.002]], 'beak', { seg: 6, face: [0, 1, 0] });
    for (const s of [-1, 1]) {
      c.orb([s * 0.006, 0.417, 0.129], [0.007, 0.006, 0.007], 'white', { seg: 6 });
      c.group([s * 0.02, 0.423, 0.113], [0, 0.72 * s, 0], () => {
        c.orb([0, 0, 0], [0.013, 0.0135, 0.0095], 'iris', { seg: 8, glow: 0.2 });
        c.orb([0, 0, 0.0055], [0.0062, 0.0068, 0.0052], 'pupil', { seg: 7 });
      });
    }
  },
};

/** How much smaller than a person's a hat is, where it sits on the bird's head and how far it leans back. */
const HAT = { size: 0.33, seat: 1.832, at: [0, 0.35, 0.094], tilt: -0.06 };
/** Where some have to sit differently, so that they do not cover the whole face. */
const FIT = {
  gaffer: { ...HAT, seat: 1.81, tilt: -0.2 },
  cap: { ...HAT, seat: 1.812, tilt: -0.16 },
  beanie: { ...HAT, seat: 1.812, tilt: -0.24 },
  helmet: { ...HAT, size: 0.35, seat: 1.805, at: [0, 0.35, 0.086], tilt: -0.22 },
  nan: { ...HAT, seat: 1.818, tilt: -0.16 },
};
const TIGHT = ['helmet', 'nan'];

/** Puts the hat of look `key` (from birdLook) on the bird drawn on c. */
export function hat(c, key) {
  if (SMALL[key]) return SMALL[key](c);
  const { size, seat, at, tilt } = FIT[key] || HAT;
  return c.group(at, [tilt, 0, 0], () => c.group([0, -seat * size, 0], null, () => bigHead(c, () => {
    if (TIGHT.includes(key)) LARGE[key](c);
    else c.group([0, 1.81, 0], [-0.055, 0, 0], () => c.group([0, -1.79, 0], null, () => LARGE[key](c)));
  }), size));
}
