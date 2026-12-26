// What the shader in paint.js does for every dot of somebody's picture of wounds, as plain sums: for Roblox, where a script has to paint that
// picture itself (tools/roblox/place/wounds.luau). Both give the same wound; whoever changes one changes the other (test/brush.test.js).
//
// A card paints a wound anew each time it has grown. A script cannot afford that, so here every dot is reckoned once and for all: where it
// lies to the wound never changes, and when the blood will get there can be said in advance. After that somebody who bleeds costs next to nothing.
import { SOAKS, STUMP, BRUISE, lookOf, newLook } from '../../../shared/wounds.js';

const STEPS = 16; // moments at which the reach of the blood is known, close together at first: a power of two
const LOOK = newLook();
const AS = { kind: 0, strong: 0, age: 0, bled: 0, held: false };

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const step = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** Random, but always the same: a number from 0 to 1 for every corner of a grid. */
const hash = (x, y, z) => {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
};
/** The noise of the shader. On Roblox the engine's own is used instead, which costs a tenth: noise is the last argument of dot(). */
export function noise(x, y, z) {
  const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  let [u, v, w] = [x - i, y - j, z - k];
  u = u * u * (3 - 2 * u);
  v = v * v * (3 - 2 * v);
  w = w * w * (3 - 2 * w);
  const row = (b, c) => hash(i, j + b, k + c) * (1 - u) + hash(i + 1, j + b, k + c) * u;
  return (row(0, 0) * (1 - v) + row(1, 0) * v) * (1 - w) + (row(0, 1) * (1 - v) + row(1, 1) * v) * w;
}

/**
 * What all dots of a wound have in common. o: as for Paint.wound(), { n, at, out, along, down, kind, wide, rough, strong, own }, in metres on the
 * resting body; mild: dark stains where it went in, and nothing opens.
 */
export function brushOf(o, mild) {
  const strong = mild ? Math.min(0.4, o.strong) : o.strong;
  const b = {
    n: o.n, at: o.at, out: o.out, along: o.along, down: o.down, kind: o.kind, wide: o.wide, rough: o.rough, strong, own: o.own, open: mild && o.kind !== BRUISE ? 0 : 1,
    when: [], soak: [], run: [], red: [], close: 0, far: 0,
  };
  AS.kind = o.kind;
  AS.strong = o.strong;
  for (let i = 0; i <= STEPS; i++) {
    const t = SOAKS * (i / STEPS) * (i / STEPS);
    AS.age = t;
    AS.bled = t;
    lookOf(AS, LOOK);
    b.when.push(t);
    b.soak.push(LOOK.soak * (mild ? 0.8 : 1));
    b.run.push(LOOK.run * (mild ? 0.3 : 1));
    b.red.push(LOOK.red);
  }
  // So far it gets on all sides, and so far down. Nothing further away gets any of it.
  b.close = o.kind === BRUISE ? o.wide * 1.5 : Math.min(0.3, o.wide * 2 + 0.02 + b.soak[STEPS] * 1.35);
  b.far = o.kind === BRUISE ? b.close : Math.min(0.34, b.close + b.run[STEPS] * 1.1);
  return b;
}

const S = { d2: 0, u: 0, ox: 0, oy: 0, oz: 0, near: 0, full: 0, below: 0, aside: 0, beside: 0, base: 0, lane: 0, rag: 0, thread: 0 };
/** How red this dot is at moment i. */
function redAt(b, i) {
  const soak = b.soak[i];
  const { below } = S;
  let run = 0;
  if (below > 0) {
    const reach = b.run[i] * S.lane;
    if (below < reach + 0.004) {
      const width = (0.004 + 0.011 * b.strong) * (1 - 0.5 * clamp(below / Math.max(0.001, reach), 0, 1));
      run = (1 - step(reach * 0.88, reach + 0.004, below)) * (1 - step(width * 0.6, width * 1.15, S.beside + S.rag * 0.012));
    }
  }
  let sunk = 0;
  if (soak > 0) {
    // It sinks into cloth on all sides, a little further downwards.
    const down = below - clamp(below, 0, b.run[i] * 0.32 + 0.35 * soak);
    const spread = Math.sqrt(S.aside * S.aside + down * down) - S.base;
    sunk = 1 - step(0.5, 1.08, Math.max(0, spread) / soak + S.rag * 0.9 + S.thread * 0.38);
  }
  return Math.max(Math.max(S.near, run * 0.95) * b.red[i], sunk * 0.7) * S.full;
}
/** Seconds that it bleeds until this dot is as red as that, most: how red it is at the end. At the beginning nothing is red. */
function until(b, red, most) {
  let [lo, hi, r0, r1] = [0, STEPS, 0, most];
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    const r = redAt(b, mid);
    if (r >= red) {
      hi = mid;
      r1 = r;
    } else {
      lo = mid;
      r0 = r;
    }
  }
  return b.when[lo] + (b.when[hi] - b.when[lo]) * (r1 > r0 ? (red - r0) / (r1 - r0) : 1);
}

export const newDot = () => ({ open: 0, deep: 0, t1: 0, r1: 0, t2: 0, r2: 0 });
/** Which piece of the line is nearest to this place. */
export function nearest(b, x, y, z) {
  const { n, at } = b;
  let [best, least] = [0, 1e9];
  for (let k = 0; k < n - 1; k++) {
    const i = k * 3;
    const [lx, ly, lz] = [at[i + 3] - at[i], at[i + 4] - at[i + 1], at[i + 5] - at[i + 2]];
    const [px, py, pz] = [x - at[i], y - at[i + 1], z - at[i + 2]];
    const s = clamp((px * lx + py * ly + pz * lz) / Math.max(1e-8, lx * lx + ly * ly + lz * lz), 0, 1);
    const [qx, qy, qz] = [px - lx * s, py - ly * s, pz - lz * s];
    const e = qx * qx + qy * qy + qz * qz;
    if (e < least) {
      least = e;
      best = k;
    }
  }
  return best;
}

/** The nearest place on the line, into S: how far off it is, squared, how far along the line, and the way from there. */
function toLine(b, x, y, z, lo, hi) {
  const { n, at, out, kind } = b;
  // Where exactly the cloth is under this blow is not known: distances out of the body count little.
  let d2 = 81;
  let u = 0.5;
  let [ox, oy, oz] = [9, 9, 9];
  for (let k = lo; k <= hi; k++) {
    const i = k * 3;
    const j = n > 1 ? i + 3 : i;
    const [lx, ly, lz] = [at[j] - at[i], at[j + 1] - at[i + 1], at[j + 2] - at[i + 2]];
    const [px, py, pz] = [x - at[i], y - at[i + 1], z - at[i + 2]];
    const s = clamp((px * lx + py * ly + pz * lz) / Math.max(1e-8, lx * lx + ly * ly + lz * lz), 0, 1);
    let [qx, qy, qz] = [px - lx * s, py - ly * s, pz - lz * s];
    if (kind !== STUMP) {
      let [nx, ny, nz] = [out[i] + (out[j] - out[i]) * s, out[i + 1] + (out[j + 1] - out[i + 1]) * s, out[i + 2] + (out[j + 2] - out[i + 2]) * s];
      const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
      nx /= l;
      ny /= l;
      nz /= l;
      const lift = clamp(qx * nx + qy * ny + qz * nz, -0.075, 0.075);
      qx -= nx * lift;
      qy -= ny * lift;
      qz -= nz * lift;
    }
    const e = qx * qx + qy * qy + qz * qz;
    if (e < d2) {
      d2 = e;
      ox = qx;
      oy = qy;
      oz = qz;
      u = b.along[k] + ((n > 1 ? b.along[k + 1] : b.along[k]) - b.along[k]) * s;
    }
  }
  S.d2 = d2;
  S.u = u;
  S.ox = ox;
  S.oy = oy;
  S.oz = oz;
}

/** How far it gapes there: widest in the middle, running out to nothing at both ends. */
const gapeOf = (b) => b.wide * b.open * (b.n > 1 ? Math.sqrt(Math.max(0, 1 - Math.pow(Math.min(Math.abs(S.u * 2 - 1), 1), 2.4))) : 1);
/** Only how far open the wound is at this place (`open` of dot): that has to be there at once, while the rest is still being reckoned. */
export function opening(b, x, y, z, lo, hi) {
  toLine(b, x, y, z, lo, hi);
  return clamp(1 - Math.max(0, Math.sqrt(S.d2) - gapeOf(b)) / 0.014, 0, 1);
}

/**
 * One dot of the picture, at x, y, z on the resting body. to: { open, deep: the opening (b and a in paint.js), t1, r1: after so many seconds of
 * bleeding it gets so red, t2, r2: and then as red as it will ever be }. Returns false if the wound does not get there.
 * lo, hi: only these pieces of the line are near enough, see nearest().
 */
export function dot(b, x, y, z, noise, to, lo, hi) {
  const { own, kind } = b;
  toLine(b, x, y, z, lo, hi);
  const { d2, ox, oy, oz } = S;
  let d = Math.sqrt(d2);
  if (d > b.far) return false;
  const { down } = b;
  S.below = ox * down[0] + oy * down[1] + oz * down[2];
  S.aside = Math.sqrt(Math.max(0, d2 - S.below * S.below));
  // Further away only what runs down gets there.
  if (d > b.close && (S.below < 0 || S.aside > 0.035 + (kind === STUMP ? b.wide : 0))) return false;
  // What is finer than a dot is left out: in the shader it makes an edge finer, here it would only make it rough.
  const ragged = noise(x * 34 + own, y * 34 + own, z * 34 + own) * 0.68 + noise(x * 92 + own * 2.7, y * 92 + own * 2.7, z * 92 + own * 2.7) * 0.32;
  to.open = 0;
  to.deep = 0;
  if (kind === BRUISE) {
    const r = 0.27 * (1 - step(0.3, 1, d / b.wide + (ragged - 0.5) * 0.7));
    if (r < 0.01) return false;
    to.deep = 0.4;
    to.t1 = 0.15; // red at once, blue after a while
    to.r1 = r * 0.65;
    to.t2 = 2.6;
    to.r2 = r;
    return true;
  }
  let gape = 0;
  if (kind === STUMP) {
    d = Math.max(0, d - b.wide);
    S.base = b.wide;
  } else {
    // Widest in the middle and running out to nothing at both ends, clean where a blade was drawn, torn where it was not sharp.
    gape = gapeOf(b);
    if (d < 0.05 && b.rough > 0.1) d += (noise(x * 120 + own * 3, y * 120 + own * 3, z * 120 + own * 3) - 0.5) * 0.022 * b.rough * step(0, 0.004, gape);
    d = Math.max(0, d - gape);
    if (b.open > 0) {
      to.open = clamp(1 - d / 0.014, 0, 1);
      to.deep = to.open * clamp(0.4 + b.strong * 0.5, 0, 1);
    }
    S.base = gape;
  }
  // Blood: round the edges first, then the cloth draws it, and it runs down in threads that get thinner.
  S.rag = ragged - 0.5;
  S.near = 1 - step(0, 0.005 + 0.012 * b.strong, d + S.rag * 0.012 * step(0, 0.004, d));
  S.near *= 1 + (0.55 + 0.7 * ragged - 1) * step(0.002, 0.012, d);
  S.beside = Math.max(0, S.aside - S.base);
  const lane = noise(x * 58 + z * 31, own, z * 47);
  S.lane = 0.08 + 2.1 * lane * lane * lane + 0.2 * noise(x * 21, own + 4, z * 21);
  S.thread = noise(x * 90, y * 24 + own, z * 90) - 0.5;
  S.full = Math.min(1, 0.7 + b.strong * 0.4);
  const most = redAt(b, STEPS);
  if (most < 0.06) {
    if (to.open < 0.6) return false;
    to.t1 = 1e9;
    to.r1 = 0;
    to.t2 = 1e9;
    to.r2 = 0;
    return true;
  }
  to.t1 = until(b, most * 0.5, most);
  to.r1 = most * 0.8;
  to.t2 = to.t1 * 1.45 + 0.15; // as good as reckoning it, and half the work
  to.r2 = most;
  return true;
}

const mix = (a, b, t) => a + (b - a) * t;
/**
 * The colour of a dot, as COLOUR in worn.js has it. c: [red, green, blue] of the cloth or the skin there, 0 to 1 in linear light, changed in place;
 * r blood, g how wet, open and deep: the opening, bare: 1 on skin, 0 on cloth, which gets no bruises. Returns how much of it is no longer cloth or skin.
 */
export function stain(c, r, g, open, deep, bare) {
  const gash = step(0.7, 0.78, open);
  const lip = step(0.6, 0.7, open) * (1 - gash);
  const blue = deep >= 0.12 ? 1 - step(0.02, 0.1, open) : 0;
  const bloody = Math.max(step(0.3, 0.5, r), step(0.08, 0.5, r) * (1 - blue));
  const bruise = step(0.02, 0.2, r) * (1 - bloody) * blue * bare * 0.9;
  const old = step(0.12, 0.27, r);
  const thick = step(0.66, 1, r) * 0.85;
  const inside = step(0.78, 1, open) * deep;
  const full = step(0.1, 0.65, r);
  for (let k = 0; k < 3; k++) {
    let v = c[k];
    if (bruise > 0) v = mix(v, v * mix(k === 0 ? 0.95 : k === 1 ? 0.42 : 0.38, k === 0 ? 0.5 : k === 1 ? 0.27 : 0.36, old), bruise);
    if (bloody > 0) {
      // Soaked in it is the colour of the cloth, darkened and red; where it lies thick it covers.
      const through = v * (k === 0 ? 0.36 : k === 1 ? 0.02 : 0.018) + (k === 0 ? 0.024 : 0.001);
      const over = mix(k === 0 ? 0.036 : k === 1 ? 0.007 : 0.005, k === 0 ? 0.09 : 0.0025, g);
      v = mix(v, mix(through, over, thick), bloody);
    }
    if (lip > 0) v = mix(v, k === 0 ? 0.33 : k === 1 ? 0.13 : 0.08, lip * 0.6 * (1 - 0.7 * bloody)); // fat and torn edge
    // Cut flesh is pale for a moment, then blood stands in it.
    if (gash > 0) v = mix(v, mix(k === 0 ? 0.46 : k === 1 ? 0.17 : 0.13, mix(k === 0 ? 0.21 : k === 1 ? 0.012 : 0.011, k === 0 ? 0.04 : k === 1 ? 0.0015 : 0.002, inside), full), gash);
    c[k] = v;
  }
  return Math.max(gash, Math.max(lip, Math.max(bloody, bruise)));
}

/**
 * The flats of each blade: half as thick, the middle of it at `from`, how wide, from where to where along it (metres from the hand), slope. Round
 * and toothed ones have none. shape: its outline as it is drawn, for the place, where the wet part is a plate: how far along, from where to where
 * across (the edge is below), half as thick.
 */
export const FLATS = {
  knife: {
    x: 0.0092, y: 0, wide: 0.036, from: 0.07, to: 0.335, lean: 0.01,
    shape: [[0.07, -0.05, 0.036, 0.0093], [0.228, -0.035, 0.032, 0.0079], [0.284, -0.016, 0.026, 0.0057], [0.318, 0.002, 0.02, 0.0032], [0.337, 0.0145, 0.0165, 0.0009]],
  },
  machete: {
    x: 0.0076, y: -0.012, wide: 0.055, from: 0.1, to: 0.535, lean: 0,
    shape: [[0.1, -0.061, 0.04, 0.0083], [0.407, -0.086, 0.043, 0.0077], [0.483, -0.071, 0.034, 0.0077], [0.522, -0.044, 0.038, 0.0076], [0.556, 0.042, 0.046, 0.0076]],
  },
  sword: {
    x: 0.0086, y: -0.008, wide: 0.03, from: 0.14, to: 0.95, lean: 0.045,
    shape: [[0.14, -0.033, 0.023, 0.0096], [0.482, -0.028, 0.024, 0.0096], [0.687, -0.018, 0.032, 0.0096], [0.823, -0.007, 0.041, 0.0096], [0.892, 0.006, 0.045, 0.009], [0.925, 0.025, 0.047, 0.0052], [0.956, 0.044, 0.048, 0.0012]],
  },
  axe: { x: 0.017, y: -0.12, wide: 0.11, from: 0.62, to: 0.86, lean: 0, shape: [[0.625, -0.188, -0.07, 0.0172], [0.7, -0.216, -0.07, 0.0172], [0.76, -0.221, -0.07, 0.0172], [0.84, -0.186, -0.07, 0.0166]] },
  pike: { x: 0.019, y: 0, wide: 0.02, from: 1.44, to: 1.545, lean: 0, thin: 0.17, shape: [[1.44, -0.024, 0.024, 0.0125], [1.486, -0.014, 0.014, 0.008], [1.523, -0.006, 0.006, 0.0038], [1.547, -0.0005, 0.0005, 0.0009]] },
};
