// The Cage at night: what makes a football cage between the flats the arena of the town. The fence, the pitch, the masts and the steps
// are drawn by town-homes-yard.js; here is what the neighbours have brought along: two boards that say who fights and who holds the
// Cage, lamps on strings, bed sheets with something to say, cushions and bags on the steps, Pat's corner, a sound system in a trolley,
// traffic lights over the gates, and the gates. What changes: town-cage-live.js. The borders of the safe streets: town-cage-border.js.
//
// The way to Roblox: every mesh has a name (cage, cage-board, cage-light, cage-gate, cage-border) and stays a part of its own in
// tools/roblox/scenery.mjs; one picture of 1024 x 512 px for all of it. The gate is one mesh used twice: the second is the first,
// turned by half a turn about the middle of the pitch.
import { scoreboardOf } from '../../../shared/scoreboard.js';
import { CAGE } from '../../../shared/town.js';
import { THREE, shade } from '../kit.js';
import { trolley } from './estate-props.js';
import { buildBorders, watched } from './town-cage-border.js';
import { Board, Gates, Lights, MASTS, MIDDLE } from './town-cage-live.js';
import { cageAtlas } from './town-cage-paint.js';
import { homesAtlas } from './town-homes-paint.js';
import { FLAT_UP, HALF_PI, MADE_OF, TONE, block, sagging, strut, through } from './town-homes-tools.js';

const { x0, x1, z0, z1, high, gap, steps } = CAGE;
const YELLOW = '#f0b32c';
const FENCE = '#2f6a60';
const WARM = [1, 0.8, 0.5];

/** Two boards: over the northern gate for whoever arrives, and over the western goal, as large as a van, for the steps and the High Street. */
const GATE_BOARD = { p: [x1 - 1.95, 4.98, z0], w: 3.7, yaw: Math.PI };
const GOAL_BOARD = { p: [x0, 4.86, MIDDLE[1]], w: 6, yaw: HALF_PI };
/** The traffic lights hang beside the signs over the gates: [middle, yaw]. */
const SIGNALS = [[x1 - gap - 0.3, z0], [x0 + gap + 0.3, z1]].flatMap(([x, z]) => [0, Math.PI].map((yaw) => [[x, 3.42, z], yaw]));
/** What stands on the ground has a box of its own in shared/town.js, so that nobody walks through it: `pat` and `sound`. */
const PAT = [-22.7, -20.9, 10.2, 10.95];
const SOUND = [-22.6, -20.9, 20.05, 20.75];

export const draws = (box) => box.tag === 'pat' || box.tag === 'sound' || box.tag === 'cctv';

export const lamps = () => [
  // The boards light the ground before them, the strings everybody under them.
  { p: [GATE_BOARD.p[0], 4.6, z0 - 1.6], c: [1, 0.86, 0.7], k: 1.3, reach: 2.2 }, { p: [x0 + 1.6, 4.2, MIDDLE[1]], c: [1, 0.86, 0.7], k: 1.2, reach: 2.2 },
  { p: [(steps.x0 + steps.x1) / 2, 4.2, steps.z0 + 1.5], c: WARM, k: 1.5, reach: 2.2 }, { p: [(steps.x0 + steps.x1) / 2, 4.2, steps.z1 - 1.5], c: WARM, k: 1.5, reach: 2.2 },
];

// ------------------------------------------------------------------------------------------------
// Over everybody's heads

/** The box a board sits in: planks round the edge, lamps along the top, two legs down to the fence. */
function boardFrame(f, { p, w, yaw }, detail) {
  const h = w / 2;
  f.group(p, [0, yaw, 0], () => {
    f.box(w + 0.04, h + 0.04, 0.12, '#17161c', { mat: 'paint', bevel: 0 });
    for (const s of [-1, 1]) {
      f.box(w + 0.26, 0.13, 0.2, '#8a5a34', { mat: 'wood', p: [0, s * (h / 2 + 0.065), 0], bevel: 0 });
      f.box(0.13, h, 0.2, '#7a4e2c', { mat: 'wood', p: [s * (w / 2 + 0.065), 0, 0], bevel: 0 });
      const foot = high - p[1];
      f.box(0.09, h / 2 - foot - 0.1, 0.09, TONE.steel, { mat: 'metal', p: [s * (w / 2 + 0.1), foot / 2 + h / 4 - 0.05, 0], bevel: 0 });
    }
    const n = detail ? Math.round(w * 2.6) : 0;
    for (let i = 0; i < n; i++) f.box(0.07, 0.08, 0.07, ['#ffe2a4', '#ff8a6a', '#ffe2a4', '#8fdcff'][i % 4], { p: [-w / 2 + ((i + 0.5) * w) / n, h / 2 + 0.17, 0], glow: 1.15, bevel: 0 });
  });
}

/** Red, amber, green: Pat stopped traffic for forty years, and one day she took this home. The lens that is lit is drawn in Lights. */
function trafficLight(f, [x, y, z], detail) {
  f.box(0.24, 0.74, 0.2, '#1b1d20', { mat: 'paint', p: [x, y, z], bevel: 0 });
  f.box(0.07, 0.24, 0.07, TONE.iron, { mat: 'paint', p: [x, y - 0.49, z], bevel: 0 });
  for (const yaw of [0, Math.PI]) {
    f.group([x, y, z], [0, yaw, 0], () => {
      ['#5a1a18', '#5a4014', '#143f28'].forEach((color, i) => {
        f.disc(0.075, color, { p: [0, (1 - i) * 0.21, 0.11], r: [HALF_PI, 0, 0], seg: detail ? 10 : 6, mat: 'glass' });
        if (detail) f.box(0.19, 0.02, 0.09, '#1b1d20', { mat: 'paint', p: [0, (1 - i) * 0.21 + 0.095, 0.14], bevel: 0 });
      });
    });
  }
}

const BULB = [new THREE.OctahedronGeometry(1, 0), new THREE.IcosahedronGeometry(1, 0)]; // from afar, and near by
/** A wire with n lamps on it, each in a colour of its own, a soft glow round every other one. */
function lampsOn(f, town, a, b, sag, n, colors, r) {
  const points = sagging(a, b, sag, 7);
  for (let i = 0; i + 1 < points.length; i++) strut(f, points[i], points[i + 1], 0.012, TONE.rubber, { seg: 3 });
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n;
    const p = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - sag * 4 * u * (1 - u) - r * 1.2, a[2] + (b[2] - a[2]) * u];
    f.add(BULB[r < 0.09 ? 1 : 0], colors[i % colors.length], { p, s: [r, r * 1.5, r], glow: 1.05 });
    if (i % 2 === 0) town.halo(p, 0.6, 'door');
  }
}

/** Lamps on strings from mast to mast, and more over the steps. */
function strings(f, town, detail) {
  const y = 6.3;
  const r = detail ? 0.075 : 0.1;
  const colors = ['#ffc860', '#ff5238', '#ffc860', '#3fb4ff', '#ffc860', '#4fd86a'];
  for (let i = 0; i < 4; i++) {
    const [a, b] = [MASTS[i], MASTS[(i + 1) % 4]];
    const [p, q] = [[a[0], y, a[1]], [b[0], y, b[1]]];
    lampsOn(f, town, p, q, i % 2 ? 0.42 : 0.5, detail ? 13 : 8, colors, r);
  }
  // From the eastern masts to the lamp posts behind the steps there is nothing to hold on to: they hang from pole to pole on the back wall.
  for (const z of [steps.z0 + 0.12, steps.z1 - 0.12]) f.box(0.07, 3.1, 0.07, TONE.iron, { mat: 'paint', p: [steps.x1 - 0.06, 1.2 + 1.55, z], bevel: 0 });
  for (const [a, b] of [[MASTS[1], steps.z0 + 0.12], [MASTS[2], steps.z1 - 0.12]]) lampsOn(f, town, [a[0], y - 0.2, a[1]], [steps.x1 - 0.06, 4.25, b], 0.3, detail ? 5 : 3, colors, r);
  lampsOn(f, town, [steps.x1 - 0.06, 4.25, steps.z0 + 0.12], [steps.x1 - 0.06, 4.25, steps.z1 - 0.12], 0.45, detail ? 11 : 6, colors, r);
}

/** An old bed sheet tied to the fence by its corners. It hangs through between the knots and takes the wind. Seen from both sides. */
function bedSheet(f, name, p, yaw, w, detail) {
  const [nx, ny, h] = [detail ? 10 : 4, 2, 0.92];
  const pos = [];
  const uv = [];
  const idx = [];
  for (let j = 0; j <= ny; j++) {
    for (let i = 0; i <= nx; i++) {
      const [u, v] = [i / nx, j / ny];
      const hang = Math.sin(((u * 2.5) % 1) * Math.PI) * 0.035 * (1 - v * 0.4);
      const pull = Math.abs(u - 0.5) * 0.05 * v;
      pos.push((u - 0.5) * w * (1 - pull), h / 2 - v * h - hang, 0.012 + 0.03 * v * (1 + Math.sin(u * 11 + v * 2)));
      uv.push(u, 1 - v);
      if (i < nx && j < ny) {
        const k = j * (nx + 1) + i;
        idx.push(k, k + nx + 1, k + 1, k + nx + 1, k + nx + 2, k + 1);
      }
    }
  }
  const geometry = (order) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(order);
    g.computeVertexNormals();
    return g;
  };
  f.group(p, [0, yaw, 0], () => {
    f.paint(name, geometry(idx), { mat: 'cloth', glow: 0.16 });
    f.paint(name, geometry(idx.flatMap((_, i) => (i % 3 ? [] : [idx[i], idx[i + 2], idx[i + 1]]))), { mat: 'cloth', glow: 0.16, tint: '#8f8c88' });
    if (detail) for (const s of [-1, 1]) strut(f, [s * (w / 2 - 0.03), h / 2 - 0.02, 0.01], [s * (w / 2 + 0.08), h / 2 + 0.06, -0.05], 0.012, '#e8e2d2', { seg: 3 });
  });
}

// ------------------------------------------------------------------------------------------------
// On the steps: whoever sat here has only gone to get chips

const rise = (i) => 0.4 * (i + 1);
const along = (i) => steps.x0 + i;

/** A cushion from somebody's sofa, flat enough to step over. n: which of the three. */
function cushion(f, i, z, n, turn = 0) {
  f.group([along(i) + 0.66, rise(i) + 0.03, z], [0, turn, 0], () => {
    f.box(0.46, 0.06, 0.46, ['#8a3228', '#1f5f5c', '#a87c24'][n - 1], { mat: 'cloth', p: [0, 0.03, 0], bevel: 0 });
    f.picture(`cushion${n}`, { p: [0, 0.062, 0], r: FLAT_UP, w: 0.44, h: 0.44, mat: 'cloth' });
  });
}

/** A school bag that leans against the next step. */
function rucksack(f, i, z, color, turn) {
  f.group([along(i) + 0.86, rise(i) + 0.03, z], [0, turn - HALF_PI, -0.0], () => {
    f.box(0.32, 0.4, 0.17, color, { mat: 'cloth', p: [0, 0.2, 0], r: [-0.16, 0, 0], bevel: 0.03 });
    f.box(0.25, 0.2, 0.07, shade(color, 0.75), { mat: 'cloth', p: [0, 0.15, 0.115], r: [-0.16, 0, 0], bevel: 0 });
    f.torus(0.05, 0.011, shade(color, 0.6), { p: [0, 0.41, -0.05], seg: 7, tseg: 3 });
  });
}

/** Everything from the corner shop. */
function carrier(f, i, z, turn) {
  f.group([along(i) + 0.84, rise(i) + 0.03, z], [0, turn - HALF_PI, 0], () => {
    for (const [yaw, d, w] of [[0, 0.09, 0.3], [Math.PI, 0.09, 0.3], [HALF_PI, 0.15, 0.18], [-HALF_PI, 0.15, 0.18]]) f.group(null, [0, yaw, 0], () => f.picture('carrier', { p: [0, 0.15, d], r: [-0.05, 0, 0], w, h: 0.3, glow: 0.12 }));
    f.box(0.26, 0.1, 0.13, '#c8743a', { mat: 'plain', p: [0.02, 0.29, 0], r: [0, 0.2, 0.1], bevel: 0 });
    for (const s of [-1, 1]) f.torus(0.07, 0.008, '#f0eee6', { p: [0, 0.33, s * 0.08], r: [s * 0.4, 0, 0], arc: Math.PI, seg: 6, tseg: 3 });
  });
}

/** Something hot, two cups, and a box of what goes with it. */
function flask(f, i, z) {
  const [x, y] = [along(i) + 0.8, rise(i) + 0.03];
  f.cyl(0.052, 0.056, 0.24, '#c8322c', { mat: 'metal', p: [x, y + 0.12, z], seg: 9 });
  f.cyl(0.044, 0.05, 0.07, '#e4e0d4', { mat: 'plastic', p: [x, y + 0.275, z], seg: 9 });
  for (const [dx, dz] of [[-0.16, 0.12], [-0.08, 0.24]]) {
    f.cyl(0.036, 0.028, 0.07, '#f4f1e8', { mat: 'plastic', p: [x + dx, y + 0.035, z + dz], seg: 8 });
    f.disc(0.03, '#6a3a1c', { p: [x + dx, y + 0.066, z + dz], seg: 8 });
  }
}

/** Nan's knitting: it is always the same scarf. */
function knitting(f, i, z) {
  const [x, y] = [along(i) + 0.62, rise(i) + 0.03];
  f.ball(0.075, '#e0567a', { mat: 'cloth', p: [x, y + 0.075, z], seg: 8 });
  for (const s of [-1, 1]) strut(f, [x - 0.12, y + 0.05 + s * 0.02, z + s * 0.03], [x + 0.16, y + 0.14, z - s * 0.05], 0.006, '#d9d6cc', { seg: 3 });
  f.box(0.22, 0.018, 0.6, '#e0567a', { mat: 'cloth', p: [x, y + 0.012, z - 0.34], r: [0, 0.12, 0], bevel: 0 });
  for (let k = 0; k < 3; k++) f.box(0.222, 0.02, 0.06, '#f4d9a0', { mat: 'cloth', p: [x - 0.01, y + 0.013, z - 0.16 - k * 0.17], r: [0, 0.12, 0], bevel: 0 });
}

function onTheSteps(f, detail) {
  cushion(f, 0, 12.3, 1, 0.2);
  cushion(f, 0, 15.2, 3, -0.1);
  cushion(f, 0, 16.1, 2, 0.35);
  cushion(f, 1, 13.4, 2, -0.2);
  cushion(f, 1, 16.9, 1, 0.1);
  cushion(f, 2, 12.1, 3, 0.4);
  cushion(f, 2, 14.7, 1, -0.3);
  cushion(f, 2, 18.6, 2, 0.1);
  rucksack(f, 0, 13.6, '#2f6fa8', 0.3);
  rucksack(f, 1, 18.1, '#3f8a5a', -0.25);
  if (!detail) return;
  carrier(f, 0, 17.2, 0.2);
  carrier(f, 1, 12.4, -0.3);
  flask(f, 1, 14.5);
  knitting(f, 2, 13.5);
}

// ------------------------------------------------------------------------------------------------
// On the ground: Pat's corner and the sound system

/** A garden chair, a first aid box, and the bucket everything goes into when it is hands only. In a group of its own, looking along +z. */
function patsCorner(f, detail) {
  const [a, b, c, d] = PAT;
  const z = (c + d) / 2;
  f.group([a + 0.42, 0, z], [0, -HALF_PI + 0.35, 0], () => {
    const STEEL = '#c9cdd2';
    for (const s of [-0.27, 0.27]) {
      strut(f, [s, 0, 0.27], [s, 0.92, -0.26], 0.014, STEEL, { mat: 'metal', seg: 4 });
      strut(f, [s, 0, -0.26], [s, 0.44, 0.24], 0.014, STEEL, { mat: 'metal', seg: 4 });
      f.box(0.05, 0.03, 0.42, '#e8e2d2', { mat: 'plastic', p: [s, 0.62, 0], bevel: 0 });
    }
    // Woven straps, orange and white, as every garden in this town had them.
    for (let k = 0; k < 5; k++) {
      const color = k % 2 ? '#f0ece0' : '#e8792c';
      f.box(0.54, 0.012, 0.085, color, { mat: 'cloth', p: [0, 0.43 - Math.sin(((k + 0.5) / 5) * Math.PI) * 0.025, -0.17 + k * 0.095], bevel: 0 });
      f.box(0.54, 0.075, 0.012, color, { mat: 'cloth', p: [0, 0.52 + k * 0.086, -0.045 - k * 0.049], r: [-0.52, 0, 0], bevel: 0 });
    }
  });
  // Her sign leans where she can reach it without looking.
  const [sx, sz] = [a + 0.98, d - 0.1];
  strut(f, [sx, 0, sz - 0.16], [sx, 1.62, sz + 0.02], 0.02, '#f4f1e8', { mat: 'paint', seg: 6 });
  if (detail) for (let k = 0; k < 4; k++) strut(f, [sx, 0.2 + k * 0.34, sz - 0.138 + k * 0.038], [sx, 0.36 + k * 0.34, sz - 0.12 + k * 0.038], 0.0215, '#17161a', { mat: 'paint', seg: 6 });
  f.group([sx, 1.86, sz + 0.045], [-0.11, Math.PI, 0], () => {
    f.cyl(0.28, 0.28, 0.022, '#17161a', { mat: 'paint', r: [HALF_PI, 0, 0], seg: 20 });
    for (const t of [0, Math.PI]) f.group(null, [0, t, 0], () => f.paint('stop', new THREE.CircleGeometry(0.278, 20), { p: [0, 0, 0.0125], glow: 0.3 }));
  });
  // First aid.
  f.group([b - 0.68, 0, z + 0.06], [0, Math.PI - 0.2, 0], () => {
    f.box(0.46, 0.3, 0.22, '#1f7a50', { mat: 'plastic', p: [0, 0.15, 0], bevel: 0 });
    f.picture('aid', { p: [0, 0.15, 0.1125], w: 0.44, h: 0.29, glow: 0.12 });
    f.box(0.16, 0.03, 0.03, '#e4e0d4', { p: [0, 0.32, 0], bevel: 0 });
    f.cyl(0.035, 0.035, 0.07, '#f4f1e8', { mat: 'cloth', p: [0.12, 0.337, 0.03], r: [0, 0, HALF_PI], seg: 7 });
  });
  // The bucket: a bat, somebody's brolly and a railing are waiting for their owners.
  f.group([b - 0.24, 0, z - 0.06], [0, 0.4, 0], () => {
    f.cyl(0.19, 0.145, 0.34, '#d8b02c', { mat: 'plastic', p: [0, 0.17, 0], seg: 11, open: true });
    f.disc(0.172, '#2a2418', { p: [0, 0.25, 0], seg: 11 });
    f.torus(0.19, 0.012, '#f0cc4a', { p: [0, 0.34, 0], r: [HALF_PI, 0, 0], seg: 11, tseg: 3 });
    f.group(null, [0, Math.PI, 0], () => f.picture('bucket', { p: [0, 0.19, 0.176], r: [0.13, 0, 0], w: 0.27, h: 0.16, glow: 0.2 }));
    if (!detail) return;
    strut(f, [0.05, 0.2, 0], [0.2, 0.84, 0.05], 0.032, '#c9cdd4', { mat: 'metal', seg: 7 });
    strut(f, [0.2, 0.84, 0.05], [0.24, 1.0, 0.063], 0.018, '#2a2a2e', { mat: 'rubber', seg: 6 });
    strut(f, [-0.04, 0.2, 0.04], [-0.17, 0.78, 0.02], 0.026, '#7a2a5a', { mat: 'cloth', seg: 6 });
    f.torus(0.045, 0.012, '#8a5a34', { mat: 'wood', p: [-0.225, 0.79, 0.02], r: [0, 0, 0.2], arc: Math.PI, seg: 7, tseg: 4 });
    strut(f, [0, 0.2, -0.06], [0.03, 1.2, -0.14], 0.016, '#2c3a35', { mat: 'metal', seg: 5 });
  });
}

/** Two speakers in a trolley a long way from its supermarket, a car battery, and the drum that is beaten when the gates shut. */
function soundSystem(f, detail) {
  const [a, b, c, d] = SOUND;
  const z = (c + d) / 2;
  f.group([a + 0.62, 0, z], [0, 0.05, 0], () => {
    if (detail) trolley(f);
    else f.box(0.86, 0.66, 0.46, '#8a5a34', { mat: 'wood', p: [0, 0.33, 0], bevel: 0 }); // a crate will do
    for (const [x, y, k, turn] of [[-0.17, 0.98, 1, 0.12], [0.2, 0.94, 0.84, -0.16]]) f.group([x, y, 0], [0, turn, 0], () => {
      f.box(0.4 * k, 0.6 * k, 0.32 * k, '#22222a', { mat: 'wood', bevel: 0 });
      f.group(null, [0, Math.PI, 0], () => f.picture('speaker', { p: [0, 0, 0.163 * k], w: 0.38 * k, h: 0.57 * k, glow: 0.12 }));
      f.group(null, null, () => f.picture('speaker', { p: [0, 0, 0.163 * k], w: 0.38 * k, h: 0.57 * k, glow: 0.12 }));
    });
    f.box(0.26, 0.2, 0.17, '#2a3a5a', { mat: 'plastic', p: [0.02, 0.24, 0], bevel: 0 });
  });
  // A dhol, red and gold, on its side, with the sticks on top.
  f.group([b - 0.34, 0.235, z], [0, 0.25, 0], () => {
    const turn = [0, 0, HALF_PI];
    f.lathe([[0.17, -0.3], [0.225, -0.12], [0.235, 0], [0.225, 0.12], [0.17, 0.3]], '#a8321f', { mat: 'wood', r: turn, seg: 12 });
    for (const s of [-1, 1]) {
      f.cyl(0.182, 0.182, 0.035, '#e0a83c', { mat: 'metal', p: [s * 0.29, 0, 0], r: turn, seg: 12 });
      f.cyl(0.166, 0.166, 0.01, '#efe6cf', { mat: 'cloth', p: [s * 0.309, 0, 0], r: turn, seg: 12 });
    }
    for (let k = 0; k < (detail ? 7 : 0); k++) {
      const at = (q) => [Math.cos(q) * 0.24, Math.sin(q) * 0.24];
      const [p, q] = [at((k * 2 * Math.PI) / 7), at(((k + 0.5) * 2 * Math.PI) / 7)];
      strut(f, [-0.27, p[0] * 0.76, p[1] * 0.76], [0, q[0], q[1]], 0.007, '#f4e8c4', { seg: 3 });
      strut(f, [0, q[0], q[1]], [0.27, p[0] * 0.76, p[1] * 0.76], 0.007, '#f4e8c4', { seg: 3 });
    }
    strut(f, [-0.16, 0.25, 0.05], [0.2, 0.245, -0.03], 0.011, '#c89a5a', { mat: 'wood', seg: 4 });
  });
}

// ------------------------------------------------------------------------------------------------

/** The northern gate, shut: a frame that hangs on a rail before the fence, wire in it, a plate that says what it means, and a brace. */
function leaf(f, wire) {
  const [a, b, y0, y1, z] = [x1 - gap + 0.05, x1 - 0.02, 0.07, 2.48, z0 - 0.105];
  const o = { mat: 'paint', bevel: 0 };
  for (const x of [a + 0.03, b - 0.03]) block(f, x - 0.03, x + 0.03, y0, y1, z - 0.025, z + 0.025, FENCE, o);
  for (const y of [y0 + 0.03, 1.12, y1 - 0.03]) block(f, a, b, y - 0.03, y + 0.03, z - 0.024, z + 0.024, FENCE, o);
  strut(f, [a + 0.05, y0 + 0.06, z], [b - 0.05, 1.1, z], 0.02, FENCE, { mat: 'paint', seg: 4 });
  for (const t of [0, Math.PI]) f.picture('shut', { p: [(a + b) / 2, 1.62, z + (t ? -0.032 : 0.032)], r: [0, t, 0], w: 1.7, h: 0.4, glow: 0.4 });
  block(f, a + 0.09, b - 0.09, 1.43, 1.81, z - 0.026, z + 0.026, '#8a1f20', o);
  for (const x of [a + 0.3, b - 0.3]) f.cyl(0.05, 0.05, 0.03, '#c9cdd2', { mat: 'metal', p: [x, y1 + 0.05, z], r: [HALF_PI, 0, 0], seg: 8 });
  for (const s of [-1, 1]) block(f, a + 0.1, a + 0.13, 0.95, 1.3, z + s * 0.045 - 0.012, z + s * 0.045 + 0.012, YELLOW, o);
  wire.group([a, y0, z + 0.006], null, () => wire.tiled('link', b - a, y1 - y0, { cell: 1.2 }));
  wire.group([b, y0, z - 0.006], [0, Math.PI, 0], () => wire.tiled('link', b - a, y1 - y0, { cell: 1.2 }));
}

/** Both ends alike: rails for the gates. half: 0 = the northern one, 1 = the southern one. */
function gateSide(f, half) {
  f.group([half * MIDDLE[0] * 2, 0, half * MIDDLE[1] * 2], [0, half * Math.PI, 0], () => {
    const z = z0 - 0.105;
    block(f, x1 - gap * 2, x1 + 0.02, 2.585, 2.635, z - 0.03, z + 0.03, '#c9cdd2', { mat: 'metal' });
    for (const x of [x1 - gap * 2 + 0.06, x1 - gap - 0.02, x1]) block(f, x - 0.03, x + 0.03, 2.56, 2.66, z, z0, '#8f969f', { mat: 'metal' });
  });
}

/** What lies on the ground here goes into the one mesh with the lines of the safe streets: where one steps up, and dirt under what stands about. */
function onTheGround(f) {
  for (const half of [0, 1]) {
    f.group([half * MIDDLE[0] * 2, 0, half * MIDDLE[1] * 2], [0, half * Math.PI, 0], () => f.decal('step-up', { p: [x1 - gap / 2, 0.026, z0 - 1.86], r: [-HALF_PI, 0, Math.PI], w: 1.9, h: 1.3 }));
  }
  for (const [a, b, c, d] of [PAT, SOUND]) f.decal('foot', { p: [(a + b) / 2, 0.02, (c + d) / 2], r: FLAT_UP, w: (b - a) * 1.4, h: (d - c) * 1.9 });
}

/** Nobody knows anything yet: one of the regulars has it, and the gate is open. */
const QUIET = { on: null, list: [], open: [], champ: { id: -1, name: 'Gurpreet', run: 3, look: 12, skin: 2, color: 1 }, fence: [], shut: false };

export function build(town) {
  const detail = town.quality !== 'low';
  const atlas = cageAtlas(town.quality);
  const f = town.flat(atlas, MADE_OF);
  boardFrame(f, GATE_BOARD, detail);
  boardFrame(f, GOAL_BOARD, detail);
  strut(f, [GATE_BOARD.p[0] + 1.6, 5.4, z0], [MASTS[1][0], 5.4, MASTS[1][1]], 0.03, TONE.steel, { mat: 'metal', seg: 4 });
  for (const i of [0, 2]) trafficLight(f, SIGNALS[i][0], detail);
  strings(f, town, detail);
  // The sheets hang below the rail, so that everybody still sees the fight over them.
  const y = 0.64;
  bedSheet(f, 'stays', [-36.4, y, z0 - 0.06], Math.PI, 3.6, detail);
  bedSheet(f, 'nice', [-31, y, z1 - 0.06], Math.PI, 3.4, detail);
  bedSheet(f, 'son', [x1 - 0.06, y, 12.2], -HALF_PI, 2.5, detail);
  bedSheet(f, 'daughter', [x1 - 0.06, y, 18.8], -HALF_PI, 2.5, detail);
  bedSheet(f, 'nan', [x0 + 0.06, y, 12.2], HALF_PI, 2.5, detail);
  onTheSteps(f, detail);
  patsCorner(f, detail);
  soundSystem(f, detail);
  for (const half of [0, 1]) gateSide(f, half);
  // Cameras: the northern masts watch the way to the canal, the southern ones the yard behind.
  MASTS.forEach(([x, z], i) => watched(f, [x, 4.4, z], i < 2 ? Math.PI : 0));
  MASTS.forEach(([x, z], i) => town.halo([x + 0.045, 4.5, z + (i < 2 ? -0.6 : 0.6)], 0.22, 'crane'));
  // On a weak machine it all goes as soon as one could not read the board any more.
  const far = detail ? 95 : 36;
  const piece = town.piece(f, { far, fill: 0.14 });
  piece.traverse((o) => { o.name = 'cage'; });

  // The gates: baked where they are shut, slid by town-cage-live.js.
  const frame = town.flat(atlas, MADE_OF);
  const net = town.flat(homesAtlas(town));
  through(net, (g) => leaf(frame, g));
  const once = [frame.bake(town.lamps.at, 0.14).mesh(town.kit, { cast: false })];
  once[0].renderOrder = 1;
  if (detail) {
    once.push(net.glass.bake(town.lamps.at, 0.14).mesh(town.kit, { transparent: true, cast: false, receive: false }));
    once[1].renderOrder = 2;
  }
  const gates = new Gates(town, once);
  town.add(gates.group, { far: detail ? 60 : 36 });

  const first = scoreboardOf(QUIET);
  const board = new Board(town, [GATE_BOARD, GOAL_BOARD].flatMap(({ p, w, yaw }) => [0, Math.PI].map((t) => [[p[0] + Math.sin(yaw + t) * 0.068, p[1], p[2] + Math.cos(yaw + t) * 0.068], yaw + t, w])), first);
  town.add(board.mesh, { far });
  const lights = new Lights(town, SIGNALS, first);
  town.add(lights.mesh, { far });
  buildBorders(town, atlas, detail, onTheGround);

  let known = false;
  return {
    update(t, dt, view) {
      board.step(view);
      lights.update(dt, view.time);
      gates.update(dt);
    },
    tell(state) {
      if (!state.cage) return;
      const says = scoreboardOf(state.cage);
      board.tell(says);
      lights.tell(says, !known);
      gates.tell(state.cage.shut, !known);
      known = true;
    },
  };
}
