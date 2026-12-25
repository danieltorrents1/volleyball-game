// Heads: skull, eyes, brows, noses, whiskers, hair and a set of mouths. Everything that changes with the
// expression hangs on its own bone; `expression` picks what to show and `FighterView` poses it.
import { BONE, EYES, bigHead } from './doll.js';
import { Form } from './tailor.js';

export const MOUTH = { CALM: 0, SNARL: 1, GRIT: 2, OH: 3, WOBBLE: 4, DEAD: 5, GRIN: 6 };
export const MOUTHS = 7;

const TAU = Math.PI * 2;

/** Skulls: the shape of the jaw does most of the work of telling two characters apart. */
const SKULLS = {
  square: [[1.553, 0.055, 0.08, 0.03, 2.5, 0.03], [1.566, 0.098, 0.112, 0.058, 2.6, 0.022], [1.592, 0.127, 0.136, 0.09, 2.6, 0.014], [1.63, 0.142, 0.147, 0.124, 2.4, 0.01], [1.69, 0.151, 0.15, 0.154, 2.3, 0.01], [1.75, 0.157, 0.149, 0.166, 2.3, 0.01], [1.81, 0.148, 0.138, 0.157, 2.3, 0.01], [1.855, 0.115, 0.106, 0.122, 2.2, 0.01], [1.88, 0.06, 0.055, 0.065, 2.1, 0.01]],
  round: [[1.553, 0.06, 0.076, 0.042, 2.1, 0.028], [1.567, 0.102, 0.11, 0.07, 2.2, 0.02], [1.597, 0.137, 0.14, 0.102, 2.2, 0.012], [1.64, 0.153, 0.152, 0.134, 2.2, 0.01], [1.69, 0.159, 0.153, 0.157, 2.2, 0.01], [1.75, 0.159, 0.15, 0.167, 2.2, 0.01], [1.81, 0.148, 0.138, 0.157, 2.2, 0.01], [1.855, 0.115, 0.106, 0.122, 2.2, 0.01], [1.88, 0.06, 0.055, 0.065, 2.1, 0.01]],
  narrow: [[1.547, 0.04, 0.064, 0.022, 2.2, 0.045], [1.561, 0.07, 0.098, 0.05, 2.2, 0.032], [1.592, 0.105, 0.128, 0.086, 2.2, 0.018], [1.632, 0.129, 0.142, 0.123, 2.2, 0.01], [1.69, 0.144, 0.147, 0.152, 2.2, 0.01], [1.75, 0.153, 0.148, 0.165, 2.2, 0.01], [1.81, 0.147, 0.137, 0.156, 2.2, 0.01], [1.855, 0.115, 0.106, 0.122, 2.2, 0.01], [1.88, 0.06, 0.055, 0.065, 2.1, 0.01]],
};
export const skull = (kind) => new Form(SKULLS[kind]);

/** A disc lying on a ball of radius R round p, facing `yaw` and `pitch` away from straight ahead. */
function cap(c, p, R, size, color, { yaw = 0, pitch = 0, seg = 9, rows = 2, ...o } = {}) {
  const ring = (a) => Array.from({ length: seg }, (_, i) => {
    const w = (i / seg) * TAU;
    // A cap round +z, then turned.
    const x = Math.sin(a) * Math.cos(w);
    const y = Math.sin(a) * Math.sin(w);
    const z = Math.cos(a);
    const y2 = y * Math.cos(pitch) + z * Math.sin(pitch);
    const z2 = z * Math.cos(pitch) - y * Math.sin(pitch);
    return [p[0] + (x * Math.cos(yaw) + z2 * Math.sin(yaw)) * R, p[1] + y2 * R, p[2] + (z2 * Math.cos(yaw) - x * Math.sin(yaw)) * R];
  }).flat();
  c.grid(Array.from({ length: rows }, (_, i) => ring(size * (1 - (i / rows) * 0.98))), color, { closed: true, top: 'round', ink: false, ...o });
}

/** A line drawn on the front of an eyeball: points in metres from its middle. */
function doodle(c, p, R, points, width, color) {
  const on = (x, y) => [p[0] + x, p[1] + y, p[2] + Math.sqrt(Math.max(1e-6, R * R - x * x - y * y))];
  const left = [];
  const right = [];
  points.forEach(([x, y], i) => {
    const a = points[Math.max(0, i - 1)];
    const b = points[Math.min(points.length - 1, i + 1)];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = (-(b[1] - a[1]) / l) * width * 0.5;
    const ny = ((b[0] - a[0]) / l) * width * 0.5;
    left.push(...on(x + nx, y + ny));
    right.push(...on(x - nx, y - ny));
  });
  c.grid([right, left], color, { ink: false });
}

function eyes(c, { bird = false, lashes = false } = {}) {
  const { x, y, z, r, squash } = EYES;
  [-1, 1].forEach((s, k) => {
    const p = [x * s, y, z];
    const lid = bird ? 'birdLo' : 'skinLid';
    c.orb(p, [r * squash, r, r], bird ? 'iris' : 'white', { seg: 14, bone: BONE.HEAD, ink: 0.006, glow: 0.22 });
    c.on(BONE.EYE + k, () => {
      cap(c, p, r * 1.012, 0.46, 'pupil', { seg: 10 });
      cap(c, p, r * 1.03, 0.13, 'white', { seg: 5, rows: 1, yaw: 0.2 * -1, pitch: 0.2, glow: 0.6 });
    });
    // Eyelids are visors over the front of the eye. The dark rim of the upper one is the lash line.
    const visor = (levels, R, color) => {
      const n = 8;
      const rows = levels.map(([a, q = R]) => Array.from({ length: n + 1 }, (_, i) => {
        const w = (i / n - 0.5) * 3.5;
        const t = Math.cos(a) * q;
        return [p[0] + Math.sin(w) * t * squash * 1.02, p[1] + Math.sin(a) * q, p[2] + Math.cos(w) * t];
      }).flat());
      c.grid(rows, color, { ink: false, up: [0, 1, 0] });
    };
    c.on(BONE.LID + k, () => {
      const R = r * 1.09;
      visor([[0, r * 0.99], [0.0, R], [0.13, R]], R, 'lash');
      visor([[0.13], [0.6], [1.1], [1.5]], R * 1.004, lid);
      if (lashes) for (const w of [0.5, 0.95, 1.35]) {
        const at = (k, up) => [p[0] + s * Math.sin(w) * R * k * squash * 1.02, p[1] + up, p[2] + Math.cos(w) * R * k];
        c.sweep([[...at(0.98, 0.002), 0.0055], [...at(1.16, 0.006), 0.0045], [...at(1.36, 0.022), 0.001]], 'lash', { seg: 4, ink: false });
      }
    });
    c.on(BONE.BAG, () => {
      const R = r * 1.075;
      visor([[-1.5], [-0.9], [-0.35], [0], [0, r * 0.99]], R, lid);
    });
    c.on(BONE.DIZZY + k, () => {
      const turns = 2.1;
      const n = 17;
      doodle(c, p, r * 1.03, Array.from({ length: n }, (_, i) => {
        const t = i / (n - 1);
        const a = t * turns * TAU * s;
        return [Math.cos(a) * r * 0.8 * t * squash, Math.sin(a) * r * 0.8 * t];
      }), 0.0075, 'ink');
    });
    c.on(BONE.CROSS, () => {
      const q = r * 0.62;
      doodle(c, p, r * 1.05, [[-q * squash, -q], [0, 0], [q * squash, q]], 0.014, 'ink');
      doodle(c, p, r * 1.05, [[-q * squash, q], [0, 0], [q * squash, -q]], 0.014, 'ink');
    });
  });
}

function brows(c, { thick = 0.0125, arch = 0.006, long = 1, color = 'hair' } = {}) {
  [-1, 1].forEach((s, k) => {
    const X = (x) => s * x;
    c.sweep([
      [X(0.012), 1.784, 0.174, thick * 0.8, thick * 0.8], [X(0.036), 1.788 + arch * 0.6, 0.174, thick, thick * 0.9], [X(0.068), 1.79 + arch, 0.16, thick * 0.92, thick * 0.8], [X(0.068 + 0.03 * long), 1.782, 0.137, thick * 0.4, thick * 0.4],
    ], color, { seg: 6, bone: BONE.BROW + k, ink: 0.007 });
  });
}

const NOSES = {
  none() {},
  bulb: (c) => {
    c.sweep([[0, 1.736, 0.15, 0.012], [0, 1.714, 0.166, 0.018], [0, 1.69, 0.18, 0.024]], 'skin', { seg: 8, ink: false });
    c.orb([0, 1.675, 0.187], [0.035, 0.031, 0.034], 'skin', { to: 'nose', seg: 12, ink: 0.008 });
  },
  hook: (c) => c.sweep([[0, 1.753, 0.146, 0.012], [0, 1.73, 0.172, 0.017, 0.02], [0, 1.703, 0.194, 0.019, 0.024], [0, 1.676, 0.203, 0.023, 0.022], [0, 1.658, 0.186, 0.021, 0.018], [0, 1.656, 0.165, 0.012]], 'nose', { seg: 9, ink: 0.008 }),
  button: (c) => c.orb([0, 1.68, 0.176], [0.027, 0.023, 0.026], 'skin', { to: 'nose', seg: 11, ink: 0.008 }),
  boxer: (c) => {
    c.sweep([[-0.004, 1.743, 0.15, 0.013], [0.007, 1.718, 0.168, 0.02], [0.002, 1.696, 0.178, 0.022]], 'skin', { seg: 8, ink: false });
    c.orb([-0.002, 1.673, 0.182], [0.042, 0.027, 0.031], 'skin', { to: 'nose', seg: 12, ink: 0.008 });
  },
};

const TACHES = {
  walrus: (c) => half(c, (X) => {
    c.sweep([[X(0.0), 1.654, 0.17, 0.018], [X(0.026), 1.644, 0.174, 0.025, 0.02], [X(0.052), 1.62, 0.163, 0.024, 0.018], [X(0.066), 1.586, 0.148, 0.011, 0.01]], 'hair', { seg: 8, ink: 0.008 });
  }),
  chevron: (c) => half(c, (X) => c.sweep([[X(0.0), 1.65, 0.172, 0.014], [X(0.022), 1.646, 0.172, 0.017, 0.013], [X(0.046), 1.63, 0.16, 0.013, 0.011], [X(0.056), 1.616, 0.15, 0.005]], 'hair', { seg: 7, ink: 0.008 })),
};
const half = (c, fn) => [-1, 1].forEach((s) => fn((x) => x * s));

/** Rows of a shape given as [y, half width (, half width on the other side)] from bottom to top. */
const lens = (list, cx = 0) => list.map(([y, l, r = l]) => [cx - l, y, cx + r, y]);
const grow = (rows, e) => {
  const out = rows.map(([x0, y0, x1, y1]) => [x0 - e, y0, x1 + e, y1]);
  out[0][1] = out[0][3] -= e;
  out[out.length - 1][1] = out[out.length - 1][3] += e;
  return out;
};

function mouths(c, F, lift = 0, only = null) {
  const draw = (rows, color, l, o) => c.patch(F, rows, color, { lift: l + lift, across: 4, ...o });
  const line = (pts, w, color, l = 0.004) => c.stroke(F, pts, w, color, { lift: l + lift });
  const on = (i, fn) => (!only || only.includes(i)) && c.on(BONE.MOUTH + i, fn);
  on(MOUTH.CALM, () => {
    line([[-0.034, 1.612], [-0.016, 1.608], [0.012, 1.609], [0.036, 1.619]], 0.0085, 'ink');
    line([[0.031, 1.628], [0.042, 1.612]], 0.007, 'ink');
    line([[-0.014, 1.591], [0.016, 1.591]], 0.008, 'skinLo', 0.003);
  });
  on(MOUTH.SNARL, () => {
    const hole = lens([[1.578, 0.036], [1.585, 0.049], [1.602, 0.047], [1.622, 0.037], [1.632, 0.026]]);
    draw(grow(hole, 0.007), 'ink', 0.003);
    draw(hole, 'mouth', 0.005);
    draw(lens([[1.619, 0.036], [1.631, 0.026]]), 'tooth', 0.007, { glow: 0.2 });
    draw(lens([[1.58, 0.039], [1.59, 0.046]]), 'tooth', 0.007, { glow: 0.2 });
  });
  on(MOUTH.GRIT, () => {
    const box = lens([[1.586, 0.038], [1.592, 0.047], [1.622, 0.047], [1.628, 0.038]]);
    draw(grow(box, 0.007), 'ink', 0.003);
    draw(box, 'tooth', 0.005, { glow: 0.2 });
    line([[-0.047, 1.607], [0, 1.608], [0.047, 1.607]], 0.005, 'ink', 0.007);
    for (const x of [-0.029, -0.0095, 0.0095, 0.029]) line([[x, 1.588], [x, 1.626]], 0.004, 'ink', 0.007);
  });
  on(MOUTH.OH, () => {
    const o = lens([[1.575, 0.01], [1.583, 0.02], [1.602, 0.027], [1.619, 0.021], [1.629, 0.01]]);
    draw(grow(o, 0.007), 'ink', 0.003);
    draw(o, 'mouth', 0.005);
    draw(lens([[1.577, 0.011], [1.588, 0.018], [1.594, 0.01]]), 'tongue', 0.007);
  });
  on(MOUTH.WOBBLE, () => {
    line([-0.048, -0.034, -0.02, -0.006, 0.008, 0.022, 0.036, 0.05].map((x, i) => [x, 1.606 + (i % 2 ? 0.0085 : -0.0085)]), 0.0095, 'ink');
  });
  on(MOUTH.DEAD, () => {
    const o = lens([[1.584, 0.02], [1.592, 0.034], [1.606, 0.04], [1.616, 0.034]]);
    draw(grow(o, 0.006), 'ink', 0.003);
    draw(o, 'mouth', 0.005);
    const z = F.point(0, 1.592)[2] + lift;
    c.sweep([[0.012, 1.602, z - 0.006, 0.014, 0.006], [0.013, 1.594, z + 0.012, 0.019, 0.008], [0.016, 1.572, z + 0.019, 0.0205, 0.008], [0.018, 1.55, z + 0.011, 0.018, 0.0075], [0.019, 1.534, z + 0.0, 0.008, 0.005]], 'tongue', { seg: 8, ink: 0.007, face: [0, 0.35, 0.94] });
  });
  on(MOUTH.GRIN, () => {
    const o = lens([[1.578, 0.016], [1.586, 0.032], [1.602, 0.047], [1.618, 0.053], [1.624, 0.053]]);
    draw(grow(o, 0.007), 'ink', 0.003);
    draw(o, 'mouth', 0.005);
    draw(lens([[1.609, 0.047], [1.623, 0.051]]), 'tooth', 0.007, { glow: 0.2 });
    draw(lens([[1.58, 0.014], [1.588, 0.026], [1.595, 0.018]]), 'tongue', 0.007);
  });
}

/** Under a mask there are no lips to see: the wool moves with them instead. Only a dead tongue finds its way out. */
function muffled(c, F, lift, color) {
  const line = (i, pts, w = 0.0095) => c.on(BONE.MOUTH + i, () => c.stroke(F, pts, w, color, { lift }));
  const ring = (rx, ry, n = 10) => Array.from({ length: n }, (_, i) => [Math.sin((i / n) * TAU) * rx, 1.603 + Math.cos((i / n) * TAU) * ry]);
  line(MOUTH.CALM, [[-0.034, 1.605], [0, 1.602], [0.036, 1.611]]);
  c.on(BONE.MOUTH + MOUTH.SNARL, () => c.stroke(F, ring(0.044, 0.024), 0.0095, color, { lift, loop: true }));
  line(MOUTH.GRIT, [-0.045, -0.03, -0.015, 0, 0.015, 0.03, 0.045].map((x, i) => [x, 1.603 + (i % 2 ? 0.011 : -0.011)]));
  c.on(BONE.MOUTH + MOUTH.OH, () => c.stroke(F, ring(0.021, 0.027), 0.0095, color, { lift, loop: true }));
  line(MOUTH.WOBBLE, [-0.048, -0.032, -0.016, 0, 0.016, 0.032, 0.048].map((x, i) => [x, 1.605 + (i % 2 ? 0.008 : -0.008)]));
  line(MOUTH.GRIN, [[-0.052, 1.623], [-0.034, 1.602], [0, 1.592], [0.034, 1.602], [0.052, 1.623]], 0.0115);
}

/** A pigeon's beak cannot smile, but it can hang open: the lower half swings on the mouths' bones. */
function beaks(c) {
  const drop = [0.2, 0.75, 0.16, 0.95, 0.4, 1.0, 0.6]; // how far each expression opens it
  drop.forEach((d, i) => c.on(BONE.MOUTH + i, () => {
    const at = (z, y) => [0, 1.652 + y - d * (z - 0.15) * 0.62, z];
    c.sweep([[...at(0.15, -0.012), 0.038, 0.016], [...at(0.2, -0.014), 0.032, 0.014], [...at(0.244, -0.016), 0.021, 0.011], [...at(0.272, -0.017), 0.006, 0.005]], 'beak', { to: 'beakHi', seg: 7, face: [0, 1, 0], ink: 0.009 });
    if (d > 0.5) c.sweep([[...at(0.16, 0.004), 0.018, 0.006], [...at(0.225, 0.004), 0.017, 0.006], [...at(i === MOUTH.DEAD ? 0.3 : 0.246, i === MOUTH.DEAD ? -0.012 : 0.0), 0.01, 0.005]], 'tongue', { seg: 6, face: [0, 1, 0], ink: 0.005 });
  }));
}

/** Big round glasses on a chain. */
function glasses(c) {
  half(c, (X) => {
    const n = 14;
    const r = 0.064;
    c.sweep(Array.from({ length: n + 1 }, (_, i) => {
      const a = (i / n) * TAU;
      return [X(0.063 + Math.sin(a) * r), 1.727 + Math.cos(a) * r * 0.92, 0.186 - Math.max(0, Math.sin(a)) ** 2 * 0.026, 0.0085];
    }), 'ownLo', { to: 'own', seg: 6, ink: 0.007, face: [0, 0, 1], base: null, top: null });
    c.sweep([[X(0.125), 1.735, 0.158, 0.008], [X(0.158), 1.74, 0.09, 0.007], [X(0.178), 1.738, 0.0, 0.006]], 'ownLo', { seg: 5, ink: 0.006 });
    c.sweep([[X(0.13), 1.728, 0.155, 0.004], [X(0.168), 1.64, 0.1, 0.004], [X(0.165), 1.56, 0.04, 0.004], [X(0.12), 1.53, -0.03, 0.004]], 'brass', { seg: 4, steps: 2, ink: 0.005 });
  });
  c.sweep([[-0.012, 1.735, 0.189, 0.007], [0, 1.742, 0.192, 0.007], [0.012, 1.735, 0.189, 0.007]], 'own', { seg: 5, ink: 0.006 });
}

/**
 * Hair round the sides and back, from height y0 (nape) to y1 (under the hat), starting at angle `from`.
 * Its lower edge ends in `locks` points, `jag` metres long.
 */
export function mane(c, F, { y0 = 1.6, y1 = 1.84, from = 1.35, lift = 0.016, flare, color = 'hair', low = 'hairLo', seg = 14, mids = 2, jag = 0.02, locks = 7 } = {}) {
  const dip = (a, k) => {
    const t = (a - from) / (TAU - 2 * from);
    const wave = Math.abs(((t * locks) % 1) - 0.5) * 2;
    return (1 - k) ** 3 * (jag * (0.4 - wave) - 0.012 * Math.sin(Math.PI * t));
  };
  c.band(F, y0, y1, lift, low, { to: color, arc: [from, TAU - from], seg, mids, ink: 0.011, edge: 0.012, flare, dip, bone: BONE.HEAD });
}

/** Sideburns in front of the ears, down to y0. */
function burns(c, F, y0, wide = 0.03) {
  half(c, (X) => {
    const a = (x) => X(x);
    const rows = [[a(0.146), y0, a(0.128), y0 + 0.012], [a(0.158), y0 + 0.03, a(0.158 - wide), y0 + 0.03], [a(0.162), 1.74, a(0.162 - wide * 0.8), 1.745], [a(0.16), 1.8, a(0.14), 1.8]];
    c.patch(F, rows, 'hair', { thick: 0.012, lift: 0.01, across: 2, ink: 0.007 });
  });
}

/**
 * Everything above the collar except the hat. face:
 *   skull, nose, tache, burns (height they reach down to), hair (options for `mane`, or null), stubble, brow, lashes,
 *   lines (of age), glasses, ears: false where the headgear covers them, lift: how thick a mask is,
 *   mask: the colour in which a mouth shows through one, bird: eyes and beak of the rubber pigeon
 */
export function head(c, face) {
  const F = skull(face.skull || 'square');
  bigHead(c, () => features(c, F, face));
  // The neck belongs to the joint: when the head comes off it is replaced by two stumps.
  c.loft([[1.44, 0.068], [1.49, 0.064], [1.56, 0.069], [1.61, 0.064]], 'skinLo', { seg: 11, bone: BONE.JOINT, wear: [1.6, 0.066], ink: 0.013 });
}

function features(c, F, face) {
  c.on(BONE.HEAD, () => {
    c.loft(F, 'skinLo', { to: 'skin', seg: 18, wear: [1.86, 0.15] });
    half(c, (X) => {
      if (face.ears !== false) c.orb([X(0.158), 1.698, -0.008], [0.019, 0.04, 0.028], 'skin', { seg: 9, ink: 0.01 });
      if (face.ears !== false) c.orb([X(0.172), 1.698, 0.0], [0.009, 0.024, 0.016], 'blush', { seg: 6, ink: false });
      // A little colour in the cheeks.
      if (!face.mask) c.patch(F, lens([[1.64, 0.012], [1.65, 0.022], [1.662, 0.022], [1.672, 0.012]], X(0.098)), 'blush', { lift: 0.003, across: 2 });
    });
    if (face.stubble) {
      const jaw = [];
      for (const [y, x] of [[1.546, 0.066], [1.57, 0.108], [1.6, 0.13], [1.63, 0.138]]) jaw.push([-x, y, x, y]);
      c.patch(F, jaw, 'stubble', { lift: 0.002, across: 10 });
    }
    NOSES[face.nose || 'bulb'](c, F);
    if (face.hair !== null) mane(c, F, face.hair);
    if (face.burns) burns(c, F, face.burns, face.burnsWide);
    if (face.tache) TACHES[face.tache](c, F);
  });
  if (face.lines) c.on(BONE.HEAD, () => half(c, (X) => {
    c.stroke(F, [[X(0.046), 1.655], [X(0.062), 1.635], [X(0.066), 1.61]], 0.005, 'skinLo', { lift: 0.003 });
    c.stroke(F, [[X(0.118), 1.735], [X(0.134), 1.742]], 0.0045, 'skinLo', { lift: 0.003 });
    c.stroke(F, [[X(0.118), 1.722], [X(0.134), 1.718]], 0.0045, 'skinLo', { lift: 0.003 });
  }));
  if (face.glasses) c.on(BONE.HEAD, () => glasses(c));
  eyes(c, face);
  brows(c, face.brow);
  if (face.bird) beaks(c);
  else {
    if (face.mask) muffled(c, F, face.lift, face.mask);
    mouths(c, F, face.lift || 0, face.mask ? [MOUTH.DEAD] : null);
  }
}

/** Skin tones, hair and the rest of the colours that belong to a face. */
export function facePalette(hat, skinIndex, skin, { shade, blend }) {
  const dark = skinIndex >= 3;
  const HAIR = {
    bally: ['#4a3630', '#2b2329'], hood: ['#4d3a35', '#2c252b'], cap: ['#5a4238', '#2b2429'], beanie: ['#6a5044', '#2f282d'], bucket: ['#4b3835', '#2b2429'], parka: ['#553d35', '#2b2429'],
    trim: ['#3b3036', '#262028'], hoops: ['#453234', '#2a2229'], helmet: ['#4a3833', '#2c252a'], pigeon: ['#636c88', '#636c88'], nan: ['#dcd6de', '#d2ccd6'], gaffer: ['#a39a98', '#a09796'],
  };
  const hair = HAIR[hat][dark ? 1 : 0];
  return {
    skin,
    skinLo: blend(shade(skin, 0.74), '#7a2f3a', 0.12),
    skinLid: blend(shade(skin, 0.86), '#a04a4a', 0.12),
    nose: blend(skin, '#e2563f', dark ? 0.22 : 0.34),
    blush: blend(skin, '#e0453f', dark ? 0.2 : 0.32),
    stubble: blend(skin, '#4a4048', dark ? 0.3 : 0.24),
    hair,
    hairLo: shade(hair, 0.66),
    hairHi: blend(hair, '#a99bb0', 0.28),
  };
}

/**
 * What a face should look like: writes targets into `out`.
 *   lid     how far the upper lids are down: 0 = wide open, 1 = shut     bag  the same for the lower lids
 *   brow    height     tilt  positive = angry      askew  one brow up, the other down
 *   pupil   size       mouth index
 */
export function expression(out, { alive, dead, down, flying, stun, guard, fierce, wince, tired, happy, sever, butt, pain, proud }) {
  out.lid = 0.24;
  out.bag = 0.08;
  out.brow = 0;
  out.tilt = 0.12;
  out.askew = 0.12;
  out.pupil = 1;
  out.mouth = MOUTH.CALM;
  out.eyes = 0; // 0 = pupils, 1 = spirals, 2 = crosses
  const set = (lid, bag, brow, tilt, askew, pupil, mouth) => {
    out.lid = lid;
    out.bag = bag;
    out.brow = brow;
    out.tilt = tilt;
    out.askew = askew;
    out.pupil = pupil;
    out.mouth = mouth;
  };
  if (!alive) {
    // A moment of plain astonishment before the crosses.
    if (dead < sever) set(0, 0, 0.022, -0.25, 0, 0.5, MOUTH.OH);
    else {
      set(0, 0, 0.012, -0.32, 0.15, 1, MOUTH.DEAD);
      out.eyes = 2;
    }
  } else if (stun) {
    set(0.12, 0.05, 0.012, -0.2, 0.5, 1, MOUTH.WOBBLE);
    out.eyes = 1;
  } else if (butt) set(1, 0.6, -0.014, 0.5, 0, 1, MOUTH.GRIT);
  else if (wince) set(0.92, 0.75, -0.012, 0.42, 0, 1, MOUTH.GRIT);
  else if (down || flying) set(0, 0, 0.022, -0.22, 0, 0.55, MOUTH.OH);
  else if (fierce) set(0.32, 0.22, -0.014, 0.5, 0, 0.78, MOUTH.SNARL);
  else if (guard) set(0.42, 0.34, -0.012, 0.36, 0, 0.9, MOUTH.GRIT);
  else if (proud) set(0.34, 0.2, 0.012, 0.06, 0.45, 0.9, MOUTH.CALM);
  else if (pain) set(0.4, 0.42, 0.006, -0.34, 0.2, 0.8, MOUTH.WOBBLE);
  else if (happy) set(0.2, 0.42, 0.012, -0.05, 0.25, 1.1, MOUTH.GRIN);
  else if (tired) set(0.56, 0.2, 0.004, -0.28, 0, 1, MOUTH.OH);
  return out;
}
