// Camlock High Street, what has wheels: cars that have not moved for years, and number 24, which goes nowhere. Bodies are smooth
// skins over a few cross sections; glass, lamps, doors and plates are pictures out of town-high-motors-art.js. That way a car
// looks like one and still costs about 600 triangles, and a third of that from far away. Everything fills its box of shared/town.js.
import { CARS } from '../../../shared/town.js';
import { THREE, shade } from '../kit.js';
import { lid, sheetOf, skin, strut } from './town-high-shapes.js';

const HALF_PI = Math.PI / 2;
const RUBBER = '#1a1a1c';
const BLACK = '#1e1f23';
const WET = 0.75;
const COAT = 'plastic'; // smoother than the paint on doors and walls, which shows its brush

// ------------------------------------------------------------------------------------------------
// Cars

const PAINTS = ['#2f8a9c', '#d9a51f', '#8794a3', '#c8432e', '#4f7a52', '#e4dfd2', '#7a5490'];
const WHEELS = ['wheel', 'wheel-flash', 'wheel-steel', 'wheel', 'wheel-steel', 'wheel', 'wheel'];
/** Which of them is a saloon with a boot, a hatchback, an estate. */
const BUILDS = ['hatch', 'saloon', 'saloon', 'estate', 'hatch', 'estate', 'hatch'];
/** Cabin seen from the side: its foot from tail to nose, and its roof. deck: how high the lid of the boot lies. */
const CABINS = {
  saloon: { foot: [-1.24, 1.04], roof: [-0.78, 0.3], deck: 0.9 },
  hatch: { foot: [-1.7, 1.04], roof: [-1.12, 0.34], deck: 0.88 },
  estate: { foot: [-1.92, 1.04], roof: [-1.66, 0.34], deck: 0.88 },
};
const AXLES = [-1.27, 1.27];
const R = 0.315; // of a wheel
const SIDE = 0.845; // half its width where the doors are

/** The body in cross sections from tail to nose: [x, half width, underside, shoulder]. */
const body = (deck) => [
  [-2.0, 0.69, 0.4, deck - 0.14], [-1.955, 0.785, 0.3, deck - 0.045], [-1.6, SIDE, 0.22, deck], [-0.9, SIDE, 0.2, 0.895], [0.5, SIDE, 0.2, 0.885],
  [1.05, SIDE, 0.2, 0.865], [1.6, 0.835, 0.22, 0.79], [1.9, 0.775, 0.3, 0.71], [1.975, 0.69, 0.4, 0.645],
];
const section = ([x, w, y0, y1]) => {
  const half = [[y0, 0.9], [Math.min(y0 + 0.1, 0.42), 1], [y1 - 0.12, 1], [y1 - 0.03, 0.95], [y1 + 0.006, 0.8]];
  return [...half.map(([y, k]) => [x, y, w * k]), [x, y1 + 0.025, 0], ...[...half].reverse().map(([y, k]) => [x, y, -w * k])];
};

/** i: number of a car of the map, or { x, z, along, tone, bare }: bare = somebody has had its wheels off. */
export function car(f, i, detail) {
  const own = typeof i === 'object';
  const { x, z, along, tone = PAINTS[i % PAINTS.length], bare = false } = own ? i : CARS[i];
  const build = own ? 'saloon' : BUILDS[i];
  // Built with its nose towards +x, then turned into its parking space.
  const turned = i % 2 ? Math.PI : 0;
  f.group([x, 0, z], [0, along ? turned : turned - HALF_PI, 0], () => {
    const { foot, roof, deck } = CABINS[build];
    const rows = body(deck).map(section);
    skin(f, detail ? rows : rows.filter((_, k) => k !== 3 && k !== 5), tone, { wet: WET, mat: COAT, to: shade(tone, 1.1) });
    for (const k of [0, rows.length - 1]) lid(f, rows[k], shade(tone, 0.8), { mid: [0, 0.5, 0], wet: WET, mat: COAT });
    f.box(3.5, 0.3, 1.36, '#0c0c0e', { p: [0, 0.32, 0], bevel: 0 });
    cabin(f, foot, roof, tone, detail);
    wheels(f, i, bare, tone, detail);
    bumper(f, 1, tone, detail);
    bumper(f, -1, tone, detail);
    // Lamps and doors.
    const lit = { mat: 'glass', wet: 0.8, glow: 0.34 };
    f.picture('car-face', { p: [1.992, 0.545, 0], r: [0, HALF_PI, 0], w: 1.34, h: 0.2, ...lit });
    f.picture('car-tail', { p: [-2.012, deck - 0.25, 0], r: [0, -HALF_PI, 0], w: 1.38, h: 0.25, tint: shade(tone, 0.9), wet: 0.8, glow: 0.2 });
    for (const s of [-1, 1]) f.picture('car-doors', { p: [0, 0.535, s * (SIDE + 0.002)], r: [0, s > 0 ? 0 : Math.PI, 0], s: [s > 0 ? -1 : 1, 1, 1], tint: tone, mat: COAT, wet: WET });
    const reg = `plate-${own ? 5 : i}`;
    if (!f.least || f.least < 0.15) {
      f.picture(reg, { p: [2.052, 0.375, 0], r: [0, HALF_PI, 0], glow: 0.24 });
      f.picture(reg, { p: [-2.052, 0.375, 0], r: [0, -HALF_PI, 0], tint: '#f0c23a', glow: 0.24 });
    }
    LIFE[i]?.(f, tone, detail);
  });
}

/** Eight posts round, the roof over them, and panes let in between. */
function cabin(f, foot, roof, tone, detail) {
  const ring = ([a, b], y, w, c) => [[b, y, w - c], [b - c, y, w], [a + c, y, w], [a, y, w - c], [a, y, c - w], [a + c, y, -w], [b - c, y, -w], [b, y, c - w]];
  const [low, high] = [ring(foot, 0.86, 0.765, 0.14), ring(roof, 1.345, 0.6, 0.1)];
  const crown = ring([roof[0] + 0.1, roof[1] - 0.1], 1.392, 0.5, 0.1);
  skin(f, [low, high, crown], tone, { wrap: true, wet: WET, mat: COAT, mid: [0, 1, 0] });
  lid(f, crown, tone, { mid: [0, 1, 0], wet: WET, mat: COAT });
  // A pane in the face between two posts, `u` from left to right and `v` from below, a finger's breadth in front of it.
  const at = (i, j, u, v) => [0, 1, 2].map((k) => (low[i][k] * (1 - u) + low[j][k] * u) * (1 - v) + (high[i][k] * (1 - u) + high[j][k] * u) * v);
  const glass = (name, i, j, [u0, u1], out, [v0, v1] = [0.1, 0.94]) => {
    const push = (p) => p.map((q, k) => q + out[k]);
    sheetOf(f, name, [at(i, j, u0, v0), at(i, j, u1, v0), at(i, j, u1, v1), at(i, j, u0, v1)].map(push), { mat: 'glass', wet: 0.95, glow: 0.12 });
  };
  glass('car-screen', 0, 7, [-0.02, 1.02], [0.006, 0.004, 0]);
  glass('car-back', 4, 3, [-0.02, 1.02], [-0.006, 0.004, 0]);
  const long = foot[1] - foot[0] > 2.5; // a third window
  for (const s of [0, 1]) {
    const [i, j] = s ? [6, 5] : [2, 1]; // from left to right as one stands before it
    const out = [0, 0.003, s ? -0.006 : 0.006];
    const cuts = long ? [[0.03, 0.31], [0.36, 0.66], [0.71, 0.97]] : [[0.03, 0.48], [0.53, 0.97]];
    for (const [a, b] of cuts) glass('car-win', i, j, s ? [1 - b, 1 - a] : [a, b], out);
    if (detail) f.box(0.12, 0.1, 0.13, BLACK, { p: [foot[1] - 0.3, 0.95, (s ? -1 : 1) * 0.81], bevel: 0 }); // mirrors
  }
  if (detail > 1) strut(f, [roof[0] + 0.12, 1.38, -0.4], [roof[0] - 0.24, 1.78, -0.42], 0.007, BLACK, { seg: 3 });
}

const round = new Map();
/** A disc seen from +z that a picture fits on. */
function disc(r, n) {
  const key = `${r},${n}`;
  if (!round.has(key)) round.set(key, new THREE.CircleGeometry(r, n));
  return round.get(key);
}

function wheels(f, i, bare, tone, detail) {
  const n = detail > 1 ? 16 : detail ? 12 : 9;
  for (const x of AXLES) for (const s of [-1, 1]) {
    f.group([x, R, s * SIDE], [0, s > 0 ? 0 : Math.PI, 0], () => {
      // The dark under the wing, and its lip, which catches the light of the lamps.
      const arc = (r, z, from = 0, k = detail ? 9 : 6) => Array.from({ length: k + 1 }, (_, q) => { const a = from + ((Math.PI - from * 2) * q) / k; return [Math.cos(a) * r, Math.sin(a) * r, z]; });
      lid(f, arc(0.4, 0.003, -0.32), '#08080a', { mid: [0, 0, -1] });
      if (detail) skin(f, [arc(0.395, 0.018), arc(0.455, 0.002)], shade(tone, 0.94), { mid: [0, 0, -1], mat: COAT, wet: WET });
      if (bare) return;
      f.cyl(R, R, 0.2, RUBBER, { p: [0, 0, -0.088], r: [HALF_PI, 0, 0], seg: n, open: true, mat: 'rubber' });
      f.paint(typeof i === 'object' ? 'wheel-steel' : WHEELS[i], disc(R, n), { p: [0, 0, 0.012], r: [0, 0, x + s], mat: 'rubber', glow: 0.06 });
    });
  }
}

/** Black, bent round the corners, and scratched by people who park by ear. */
function bumper(f, s, tone, detail) {
  const w = 0.862;
  const plan = detail ? [[1.62, -w], [1.86, -w], [2.0, -w + 0.12], [2.045, -0.4], [2.045, 0.4], [2.0, w - 0.12], [1.86, w], [1.62, w]] : [[1.62, -w], [1.9, -w], [2.045, -0.5], [2.045, 0.5], [1.9, w], [1.62, w]];
  const rows = [[0.27, 0.985], [0.3, 1], [0.44, 1], [0.468, 0.98]].map(([y, k]) => plan.map(([x, z]) => [s * x * k, y, z * k]));
  skin(f, detail ? rows : [rows[0], rows[2], rows[3]], BLACK, { mid: [0, 0.36, 0], mat: 'plastic', wet: 0.5 });
  lid(f, rows[3], shade(BLACK, 1.12), { mid: [0, -1, 0], mat: 'plastic', wet: 0.5 });
}

const GLUED = { bevel: 0, glow: 0.25 };
/** What makes each of them somebody's. */
const LIFE = [
  // A ticket for every week it has stood here.
  (f) => { for (let k = 0; k < 6; k++) f.box(0.13, 0.008, 0.18, k % 2 ? '#f0c23a' : '#f4f1e8', { p: [0.93 - (k % 3) * 0.075, 0.955 + (k % 3) * 0.055, -0.44 + k * 0.16], r: [0.1 * (k % 2), k * 0.5, -0.6], ...GLUED }); },
  // Three stripes too many and a wing that makes it no faster.
  (f) => {
    for (const s of [-1, 1]) f.box(0.07, 0.22, 0.03, '#17181a', { p: [-1.84, 0.98, s * 0.52], bevel: 0 });
    f.box(0.3, 0.03, 1.5, '#17181a', { p: [-1.86, 1.1, 0], r: [0, 0, 0.12], bevel: 0 });
    for (const z of [-0.17, 0.17]) { f.box(0.84, 0.006, 0.2, '#17181a', { p: [1.42, 0.853, z], r: [0, 0, -0.15], bevel: 0 }); f.box(0.9, 0.006, 0.2, '#17181a', { p: [-0.24, 1.42, z], bevel: 0 }); }
  },
  // Window: a bin bag. Door: from another car.
  (f) => {
    f.box(0.86, 0.42, 0.02, '#17181c', { p: [0.36, 1.1, 0.7], r: [-0.33, 0, 0], bevel: 0, mat: 'nylon', wet: 0.6 });
    for (const [x, r] of [[0.02, 0.4], [0.66, -0.3]]) f.box(0.05, 0.22, 0.006, '#d9c79a', { p: [x, 1.13, 0.706], r: [-0.33, 0, r], bevel: 0 });
    f.picture('car-doors', { p: [0.405, 0.535, SIDE + 0.006], s: [-0.5, 1, 1], tint: '#d9d4c6', mat: COAT, wet: 0.4 });
  },
  // Everything he owns, on the roof. He is only waiting for the bus to move.
  (f, tone, detail) => {
    f.box(1.5, 0.2, 1.06, '#d9cfba', { p: [-0.5, 1.52, 0], r: [0, 0.06, 0], bevel: detail ? 0.05 : 0, mat: 'cloth' });
    f.box(0.5, 0.36, 0.7, '#8a5a34', { p: [-0.8, 1.8, 0.1], r: [0, 0.3, 0], bevel: 0, mat: 'wood' });
    f.box(0.44, 0.24, 0.5, '#3f6a8a', { p: [-0.1, 1.74, -0.16], r: [0, -0.2, 0], bevel: 0, mat: 'paint' });
    if (detail) { f.cyl(0.16, 0.1, 0.24, '#e9b13f', { p: [-0.12, 1.98, -0.2], seg: 8, glow: 0.1 }); for (const x of [-0.95, 0.0]) f.box(0.05, 0.24, 1.12, '#c3472f', { p: [x, 1.53, 0], bevel: 0 }); }
  },
  (f) => { for (let k = 0; k < 4; k++) f.box(0.13, 0.008, 0.18, '#f0c23a', { p: [0.9, 0.98 + (k % 2) * 0.05, -0.3 + k * 0.2], r: [0, k * 0.4, -0.6], ...GLUED }); },
  // A box for every one of the last three jobs.
  (f) => { for (const [x, z, h] of [[-1.1, -0.2, 0.34], [-0.5, 0.12, 0.26], [-0.9, 0.3, 0.2]]) f.box(0.5, h, 0.44, '#a87a45', { p: [x, 1.41 + h / 2, z], r: [0, x + z, 0], bevel: 0, mat: 'plaster' }); },
  (f) => { for (const s of [-1, 1]) f.card(1.7, 0.08, '#f4f1e8', { p: [0, 0.72, s * (SIDE + 0.004)], r: [0, s > 0 ? 0 : Math.PI, 0] }); },
];

// ------------------------------------------------------------------------------------------------
// Number 24

const RED = '#c8282c';
const [W, L, H] = [1.25, 5.25, 4.3]; // half its width, half its length, how high it is

/** Outline at one height, `d` smaller than it is wide, with round corners; its forehead leans back by `lean`. */
function outline(y, d, lean, n) {
  const r = 0.3;
  const ring = [];
  for (const [sx, sz, from] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) {
    for (let k = 0; k <= n; k++) {
      const a = (from + k / n) * HALF_PI;
      ring.push([sx * (W - r) + Math.cos(a) * (r - d), y, sz * (L - r) + Math.sin(a) * (r - d) - (sz > 0 ? lean : 0)]);
    }
  }
  return ring;
}

export function bus(f, detail) {
  f.group([2.1, 0, 27.75], null, () => { // its nose points south, +z
    const n = detail > 1 ? 4 : detail ? 3 : 2;
    const band = (levels, tone, o = {}) => skin(f, levels.map(([y, d, lean = 0]) => outline(y, d, lean, n)), tone, { wrap: true, mat: 'paint', wet: 0.7, mid: [0, 2, 0], ...o });
    band([[0.3, 0.05], [0.42, 0.006], [0.5, 0]], shade(RED, 0.6));
    band([[0.5, 0], [2.17, 0]], RED);
    band([[2.17, 0], [2.18, -0.016], [2.32, -0.016], [2.33, 0]], '#f0e4c8');
    band([[2.33, 0], [2.6, 0], [3.86, 0, 0.09], [4.1, 0.035, 0.12], [4.23, 0.13, 0.15], [H - 0.01, 0.28, 0.17]], RED);
    lid(f, outline(H - 0.01, 0.28, 0.17, n), shade(RED, 0.94), { mid: [0, 0, 0], mat: 'paint', wet: 0.8 });
    f.box(2.2, 0.3, 9.9, '#0c0c0e', { p: [0, 0.32, 0], bevel: 0 });

    const glass = { mat: 'glass', wet: 0.95, glow: 0.16 };
    for (const s of [-1, 1]) {
      const yaw = s * HALF_PI;
      const X = s * (W + 0.006);
      // Upstairs one long row, downstairs with a gap for the doors on the side of the pavement.
      for (let i = 0; i < 7; i++) f.picture(i % 3 ? 'bus-bay' : 'bus-bay2', { p: [X, 3.06, -4.2 + i * 1.4], r: [0, yaw, 0], w: 1.33, h: 0.86, ...glass });
      for (let i = 0; i < 6; i++) if (!(s > 0 && (i === 5 || i === 2))) f.picture(i % 2 ? 'bus-bay' : 'bus-bay2', { p: [X, 1.55, -3.7 + i * 1.42], r: [0, yaw, 0], w: 1.35, h: 0.92, ...glass });
      f.picture('busad', { p: [s * (W + 0.02), 2.25, 0.4], r: [0, yaw, 0], w: 3.4, h: 0.6, glow: 0.2 });
      // Seams of the panels it is made of, and a moulding that has been hit by everything.
      f.box(0.012, 0.045, 9.8, shade(RED, 0.7), { p: [s * W, 0.98, 0], bevel: 0 });
      if (detail) for (const z of [-4.36, -2.3, -0.9, 0.5, 2.9]) f.box(0.006, 0.5, 0.014, shade(RED, 0.5), { p: [s * W, 0.72, z], bevel: 0 });
    }
    // Doors, folded shut.
    for (const z of [3.42, -0.86]) f.picture('bus-door', { p: [W + 0.012, 1.28, z], r: [0, HALF_PI, 0], w: 1.26, h: 1.88, ...glass });

    // Its face: the driver's pane, the blind, somebody's front room upstairs, lamps that are off.
    const Z = L + 0.008;
    f.picture('bus-cab', { p: [0, 1.6, Z], w: 1.98, h: 1.12, ...glass });
    f.box(2.06, 0.5, 0.05, '#0d0d10', { p: [0, 2.5, L - 0.005], bevel: 0 });
    f.picture('blind', { p: [0, 2.5, Z + 0.016], w: 1.86, h: 0.44, glow: 0.92 });
    f.picture('bus-lodger', { p: [0, 3.24, Z - 0.044], r: [-0.071, 0, 0], w: 1.98, h: 0.88, ...glass, glow: 0.42 });
    f.picture('bus-snout', { p: [0, 0.76, Z], w: 1.98, h: 0.46, glow: 0.24, wet: 0.6 });
    f.box(2.1, 0.13, 0.1, BLACK, { p: [0, 0.45, L], bevel: detail ? 0.03 : 0, mat: 'plastic' });
    for (const s of [-1, 1]) {
      f.box(0.04, 0.04, 0.26, BLACK, { p: [s * 1.16, 2.24, L - 0.02], bevel: 0 });
      f.box(0.19, 0.4, 0.07, BLACK, { p: [s * 1.17, 2.02, L + 0.1], bevel: detail ? 0.03 : 0, mat: 'plastic' });
    }
    // Its back: engine, number, the lamps one sees when one has just missed it.
    f.group([0, 0, -L - 0.008], [0, Math.PI, 0], () => {
      f.picture('bus-stern', { p: [0, 1.36, 0], w: 1.96, h: 1.62, glow: 0.24 });
      f.picture('bus-bay', { p: [0, 3.08, 0], w: 1.96, h: 0.84, ...glass });
      f.picture('p-room', { p: [0.56, 2.6, 0.004], r: [0, 0, 0.06], w: 0.3, h: 0.36, glow: 0.12 });
      f.box(2.1, 0.13, 0.1, BLACK, { p: [0, 0.45, -0.01], bevel: 0, mat: 'plastic' });
    });
    const k = detail > 1 ? 18 : detail ? 12 : 9;
    for (const z of [1.94, -3.2]) for (const s of [-1, 1]) {
      f.group([s * W, 0.5, z], [0, s * HALF_PI, 0], () => {
        const arc = (r, y) => Array.from({ length: 9 }, (_, q) => { const a = -0.2 + ((Math.PI + 0.4) * q) / 8; return [Math.cos(a) * r, Math.sin(a) * r, y]; });
        lid(f, arc(0.63, 0.004), '#08080a', { mid: [0, 0, -1] });
        if (detail) skin(f, [arc(0.625, 0.026), arc(0.7, 0.003)], shade(RED, 0.86), { mid: [0, 0, -1], mat: 'paint', wet: 0.7 });
        f.cyl(0.5, 0.5, 0.3, RUBBER, { p: [0, 0, -0.13], r: [HALF_PI, 0, 0], seg: k, open: true, mat: 'rubber' });
        f.paint('wheel-steel', disc(0.5, k), { p: [0, 0, 0.021], r: [0, 0, z], mat: 'rubber', tint: '#c9ced4', glow: 0.06 });
      });
    }
    // Nobody has come to fetch it, and somebody has moved in upstairs.
    f.box(1.3, 0.16, 1.9, '#d9cfba', { p: [0.1, H + 0.08, -1.4], r: [0, 0.12, 0], bevel: detail ? 0.05 : 0, mat: 'cloth' });
    f.box(1.32, 0.05, 1.1, '#3a5a8a', { p: [0.08, H + 0.18, -1.0], r: [0, 0.12, 0], bevel: 0, mat: 'cloth' });
    f.box(0.6, 0.4, 0.5, '#a87a45', { p: [0.2, H + 0.18, 0.5], r: [0, 0.5, 0], bevel: 0, mat: 'plaster' });
  });
}
