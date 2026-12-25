// The six arenas: solid boxes, moving parts, timed hazards, spawn points and weapon pads. (The open district is in town.js.)
// Everything that moves is a pure function of the round clock `t` (seconds), so every phone can
// work out where a train is without being told, and every player can learn the timetable.
import { box } from './box.js';
import { clamp, smooth } from './constants.js';
import { ARMOURY } from './weapons.js';
import { town } from './town.js';
import { cross, qConj, qLog, qMul, qRot, qRotInv, qY, qZ, set } from './math3.js';

/** The same box turned half a turn about the middle of the arena. */
const across = (b, tag = b.tag) => ({ ...b, tag, c: [-b.c[0], b.c[1], -b.c[2]] });

/** Area under a line drawn through [t, value] knots, from 0 to t. The last value holds for ever. */
function area(knots, t) {
  let sum = 0;
  for (let i = 0; i < knots.length; i++) {
    const [t0, v0] = knots[i];
    if (t <= t0) break;
    const next = knots[i + 1];
    if (!next) {
      sum += v0 * (t - t0);
      break;
    }
    const [t1, v1] = next;
    const s = Math.min(t, t1) - t0;
    sum += v0 * s + ((v1 - v0) * s * s) / (2 * (t1 - t0));
  }
  return sum;
}
const at = (knots, t) => {
  for (let i = knots.length - 1; i >= 0; i--) {
    const [t0, v0] = knots[i];
    if (t >= t0) {
      const next = knots[i + 1];
      return next ? v0 + ((next[1] - v0) * (t - t0)) / (next[0] - t0) : v0;
    }
  }
  return knots[0][1];
};

const FAR = 500; // where movers wait when they are not in play

// ------------------------------------------------------------------------------------------------
// The Ends: a caged football court between the flats. Nowhere to fall. The home of the game, and the lobby.

const estate = {
  key: 'estate',
  name: 'The Ends',
  place: 'An estate in E21',
  half: [9, 6.5],
  round: false,
  indoor: false,
  killY: -20,
  killKind: 'fall',
  boxes: [
    box('floor', -9.6, 9.6, -1, 0, -7.1, 7.1),
    box('wallN', -9.6, 9.6, 0, 7, -7.1, -6.5),
    box('wallS', -9.6, 9.6, 0, 7, 6.5, 7.1),
    box('wallW', -9.6, -9, 0, 7, -6.5, 6.5),
    box('wallE', 9, 9.6, 0, 7, -6.5, 6.5),
    box('table', -1.37, 1.37, 0, 0.76, -5, -3.5),
    box('bench', -5.4, -3.2, 0, 0.48, 5.9, 6.45),
    box('bench', 3.2, 5.4, 0, 0.48, 5.9, 6.45),
    box('cube', -6.7, -5.6, 0, 0.9, 2.7, 3.7),
    box('cube', 5.6, 6.7, 0, 0.9, 2.7, 3.7),
    box('bins', -7.9, -6.6, 0, 1.05, -5.3, -4.5),
    box('bins', 6.6, 7.9, 0, 1.05, -5.3, -4.5),
  ],
  movers: {},
  spawns: [[-3.4, 0, 0.3], [3.4, 0, 0.3], [0, 0, 3.4], [0, 0, -2.3], [-7.4, 0, 0.6], [7.4, 0, 0.6], [-4.4, 0, -4.6], [4.4, 0, -4.6]],
  pads: [
    { p: [-5.6, 0, 0.4], set: 'side', offset: 0 },
    { p: [5.6, 0, 0.4], set: 'side', offset: 0 },
    { p: [0, 0.76, -4.25], set: 'power', offset: 0 },
  ],
  doners: [{ p: [0, 0, 5.2], offset: 0 }],
  hazards: () => [],
  cues: () => [],
};

// ------------------------------------------------------------------------------------------------
// Organ Doner: an enclosed kebab shop. Nowhere to fall, plenty to climb on.

const shop = {
  key: 'shop',
  name: 'Organ Doner',
  place: 'Kebabs, E21, open late',
  half: [8, 6],
  round: false,
  indoor: true,
  killY: -20,
  killKind: 'fall',
  boxes: [
    box('floor', -8.6, 8.6, -1, 0, -6.6, 6.6),
    box('wallN', -8.6, 8.6, 0, 7, -6.6, -6),
    box('wallS', -8.6, 8.6, 0, 7, 6, 6.6),
    box('wallW', -8.6, -8, 0, 7, -6, 6),
    box('wallE', 8, 8.6, 0, 7, -6, 6),
    box('bar', -3.4, 3.4, 0, 1.1, -4.45, -3.75),
    box('booth', -7.2, -4, 0, 0.48, 5.3, 6),
    box('booth', 4, 7.2, 0, 0.48, 5.3, 6),
    box('table', -6.2, -5, 0, 0.78, 3.5, 4.5),
    box('table', 5, 6.2, 0, 0.78, 3.5, 4.5),
    box('barrel', -6.75, -5.95, 0, 0.98, -2.6, -1.8),
    box('barrel', 5.95, 6.75, 0, 0.98, -2.6, -1.8),
  ],
  movers: {},
  spawns: [[-3.4, 0, 0.3], [3.4, 0, 0.3], [0, 0, 3.6], [0, 0, -2.6], [-6.4, 0, 1], [6.4, 0, 1], [-5, 0, -4.9], [5, 0, -4.9]],
  pads: [
    { p: [-5.3, 0, 0.6], set: 'side', offset: 0 },
    { p: [5.3, 0, 0.6], set: 'side', offset: 0 },
    { p: [0, 1.1, -4.1], set: 'power', offset: 0 },
  ],
  doners: [{ p: [0, 0, 4.9], offset: 0 }],
  hazards: () => [],
  cues: () => [],
};

// ------------------------------------------------------------------------------------------------
// Tower Bridge: the two halves of the road lift on a timetable. Fall off and you are in the Thames.

const BRIDGE = { first: 16, period: 40, rise: 4, hold: 5, fall: 4, max: 0.45, reach: 9 };

/** How far the leaves are lifted at time t, in radians. */
export function bridgeAngle(t) {
  const { first, period, rise, hold, fall, max } = BRIDGE;
  if (t < first) return 0;
  const s = (t - first) % period;
  if (s < rise) return max * smooth(s / rise);
  if (s < rise + hold) return max;
  return max * (1 - smooth((s - rise - hold) / fall));
}

const bridge = {
  key: 'bridge',
  name: 'Tower Bridge',
  place: 'Mind the river',
  half: [14, 4.5],
  round: false,
  indoor: false,
  killY: -7,
  killKind: 'thames',
  boxes: [
    box('roadW', -15, -9, -1, 0, -4.5, 4.5),
    box('roadE', 9, 15, -1, 0, -4.5, 4.5),
    box('gateW', -15, -14, 0, 8, -4.9, 4.9),
    box('gateE', 14, 15, 0, 8, -4.9, 4.9),
    box('kerb', -14, -9.2, 0, 1, -4.8, -4.4),
    box('kerb', -14, -9.2, 0, 1, 4.4, 4.8),
    box('kerb', 9.2, 14, 0, 1, -4.8, -4.4),
    box('kerb', 9.2, 14, 0, 1, 4.4, 4.8),
    // Boxes on a mover are given in the mover's own frame (origin at the hinge).
    box('leafW', 0, 9, -0.7, 0, -4.5, 4.5, { mover: 'leafW' }),
    box('railW', 0.2, 5.6, 0, 1, -4.8, -4.4, { mover: 'leafW' }),
    box('railW', 0.2, 5.6, 0, 1, 4.4, 4.8, { mover: 'leafW' }),
    box('leafE', -9, 0, -0.7, 0, -4.5, 4.5, { mover: 'leafE' }),
    box('railE', -5.6, -0.2, 0, 1, -4.8, -4.4, { mover: 'leafE' }),
    box('railE', -5.6, -0.2, 0, 1, 4.4, 4.8, { mover: 'leafE' }),
  ],
  movers: {
    leafW: (t, m) => {
      set(m.p, -9, 0, 0);
      qZ(bridgeAngle(t), m.q);
    },
    leafE: (t, m) => {
      set(m.p, 9, 0, 0);
      qZ(-bridgeAngle(t), m.q);
    },
  },
  spawns: [[-4, 0, 0], [4, 0, 0], [-7.6, 0, 2.6], [7.6, 0, -2.6], [-7.6, 0, -2.6], [7.6, 0, 2.6], [-11.6, 0, 0], [11.6, 0, 0]],
  pads: [
    { p: [1.6, 0, -3.2], mover: 'leafW', set: 'side', offset: 0 },
    { p: [-1.6, 0, 3.2], mover: 'leafE', set: 'side', offset: 0 },
    { p: [-11.6, 0, 2.6], set: 'side', offset: 3 },
    { p: [11.6, 0, -2.6], set: 'side', offset: 3 },
    { p: [7.9, 0, 0], mover: 'leafW', set: 'power', offset: 0 },
    { p: [-7.9, 0, 0], mover: 'leafE', set: 'power', offset: 0 },
  ],
  doners: [
    { p: [-12.6, 0, -3.2], offset: 0 },
    { p: [12.6, 0, 3.2], offset: 0 },
  ],
  hazards: () => [],
  cues: (t0, t1) => {
    const { first, period, rise, hold } = BRIDGE;
    return [
      ...every(t0, t1, first - 3.2, period, 'bridge-soon'),
      ...every(t0, t1, first, period, 'bridge-up'),
      ...every(t0, t1, first + rise + hold, period, 'bridge-down'),
    ];
  },
};

// ------------------------------------------------------------------------------------------------
// Mind the Gap: two platforms, a pit between them, and a train that does not stop.

const TRAIN = { first: 10, period: 16, speed: 27, from: 46, half: 16.5 };

/** The train passing at time t: {x, dir, k} with x the middle of the train, or null. */
export function trainAt(t) {
  const { first, period, speed, from } = TRAIN;
  if (t < first) return null;
  const k = Math.floor((t - first) / period);
  const s = t - first - k * period;
  const run = -from + speed * s;
  if (run > from) return null;
  const dir = k % 2 ? -1 : 1;
  return { x: dir * run, dir, k };
}

/** Seconds until the front of the next train enters the arena, and which way it runs. */
export function nextTrain(t) {
  const { first, period, speed, from, half } = TRAIN;
  const lead = (from - half - 13) / speed;
  const k = Math.max(0, Math.ceil((t - first - lead) / period));
  return { in: first + k * period + lead - t, dir: k % 2 ? -1 : 1 };
}

const tubeN = [
  box('platformN', -13, 13, -2.6, 0, -7.2, -1.7),
  box('wallN', -13.6, 13.6, 0, 7, -7.8, -7.2),
  box('bench', -7.4, -5, 0, 0.48, -7.1, -6.5),
  box('bench', 5, 7.4, 0, 0.48, -7.1, -6.5),
  box('pillar', -4.45, -3.95, 0, 7, -4.75, -4.25),
  box('pillar', 3.95, 4.45, 0, 7, -4.75, -4.25),
  box('machine', -0.55, 0.55, 0, 1.95, -7.2, -6.45),
];

const endBox = (tag, s, x0, x1, ...rest) => (s > 0 ? box(tag, x0, x1, ...rest) : box(tag, -x1, -x0, ...rest));

const tube = {
  key: 'tube',
  name: 'Mind the Gap',
  place: 'A platform in Zone 1',
  half: [13, 7.2],
  round: false,
  indoor: true,
  killY: -20,
  killKind: 'fall',
  boxes: [
    ...tubeN,
    ...tubeN.map((b) => across(b, b.tag.replace(/N$/, 'S'))),
    box('pit', -13.6, 13.6, -2.6, -1.1, -1.72, 1.72),
    ...[-1, 1].flatMap((s) => [
      // The end walls, with a tunnel mouth in each. The train and the dead go through; the living do not.
      endBox('wallEnd', s, 13, 13.6, -1.1, 7, -7.2, -1.72),
      endBox('wallEnd', s, 13, 13.6, -1.1, 7, 1.72, 7.2),
      endBox('wallEnd', s, 13, 60, 2.65, 7, -1.72, 1.72),
      endBox('tunnel', s, 13.6, 60, -2.6, -1.1, -3.2, 3.2),
      endBox('tunnel', s, 13.6, 60, -1.1, 2.65, -3.8, -3.2),
      endBox('tunnel', s, 13.6, 60, -1.1, 2.65, 3.2, 3.8),
      { ...endBox('gate', s, 13, 13.6, -1.1, 2.65, -1.72, 1.72), gate: true },
    ]),
    box('train', -TRAIN.half, TRAIN.half, -0.95, 2.5, -1.5, 1.5, { mover: 'train' }),
  ],
  movers: {
    train: (t, m) => {
      const tr = trainAt(t);
      set(m.p, tr ? tr.x : 0, tr ? 0 : -FAR, 0);
      set(m.q, 0, 0, 0);
      m.q[3] = 1;
    },
  },
  spawns: [[-3, 0, -3.1], [3, 0, 3.1], [3, 0, -3.1], [-3, 0, 3.1], [-9, 0, -4], [9, 0, 4], [9, 0, -4], [-9, 0, 4]],
  pads: [
    { p: [-8.6, 0, -3], set: 'side', offset: 0 },
    { p: [8.6, 0, 3], set: 'side', offset: 0 },
    { p: [8.6, 0, -3], set: 'side', offset: 3 },
    { p: [-8.6, 0, 3], set: 'side', offset: 3 },
    { p: [0, -1.1, 0], set: 'power', offset: 0 },
  ],
  doners: [
    { p: [0, 0, -5.4], offset: 0 },
    { p: [0, 0, 5.4], offset: 0 },
  ],
  hazards: (t) => {
    const tr = trainAt(t);
    if (!tr) return [];
    return [{ kind: 'train', c: [tr.x, 0.78, 0], h: [TRAIN.half, 1.72, 1.5], q: [0, 0, 0, 1], v: [tr.dir * TRAIN.speed, 0, 0], w: 0, deadly: true, dmg: 200, up: 7 }];
  },
  cues: (t0, t1) => [
    ...every(t0, t1, TRAIN.first - 3, TRAIN.period, 'train-soon', (k) => ({ dir: k % 2 ? -1 : 1 })),
    ...every(t0, t1, TRAIN.first + 0.2, TRAIN.period, 'train', (k) => ({ dir: k % 2 ? -1 : 1 })),
  ],
};

// ------------------------------------------------------------------------------------------------
// Big Ben: the clock face, laid flat, with hands that sweep faster and faster. Jump them.

const FACE = 8.6;
const HAND_SPEED = [[0, 0], [4, 0], [8, 0.75], [60, 1.5]];

/** Angles of the clock hands at time t, as rotations about y. The hands run clockwise seen from above. */
export function handAngles(t) {
  const a = area(HAND_SPEED, t);
  return { minute: Math.PI / 2 - a, hour: -Math.PI / 2 - a / 2.6, speed: at(HAND_SPEED, t) };
}

const discBoxes = (tag, r, y0, y1, n) =>
  Array.from({ length: n }, (_, i) => {
    const half = Math.PI / (2 * n);
    return { ...box(tag, -r * Math.cos(half), r * Math.cos(half), y0, y1, -r * Math.sin(half), r * Math.sin(half)), q: qY((i * Math.PI) / n) };
  });

// What hurts is a little smaller than what is drawn, so that a jump that looks clean is clean.
const HANDS = [
  { key: 'minute', from: 0.6, to: 8.2, y0: 0, y1: 0.36, half: 0.12 },
  { key: 'hour', from: 0.6, to: 5.4, y0: 0, y1: 0.34, half: 0.15 },
];

const ben = {
  key: 'ben',
  name: 'Big Ben',
  place: 'Clocked at midnight',
  half: [FACE, FACE],
  round: true,
  indoor: false,
  killY: -9,
  killKind: 'fall',
  boxes: [
    ...discBoxes('face', FACE, -0.6, 0, 8),
    ...discBoxes('hub', 0.62, 0, 0.95, 2),
  ],
  movers: {
    minute: (t, m) => {
      set(m.p, 0, 0, 0);
      qY(handAngles(t).minute, m.q);
    },
    hour: (t, m) => {
      set(m.p, 0, 0, 0);
      qY(handAngles(t).hour, m.q);
    },
  },
  spawns: [[-3.8, 0, 0], [3.8, 0, 0], [0, 0, 3.8], [0, 0, -3.8], [-4.4, 0, 4.4], [4.4, 0, -4.4], [4.4, 0, 4.4], [-4.4, 0, -4.4]],
  pads: [
    { p: [-6.6, 0, 0], set: 'side', offset: 0 },
    { p: [6.6, 0, 0], set: 'side', offset: 0 },
    { p: [0, 0, -6.6], set: 'side', offset: 3 },
    { p: [0, 0, 6.6], set: 'side', offset: 3 },
    { p: [0, 0.95, 0], set: 'power', offset: 0 },
  ],
  doners: [
    { p: [-4.6, 0, -4.6], offset: 0 },
    { p: [4.6, 0, 4.6], offset: 0 },
  ],
  hazards: (t) => {
    const a = handAngles(t);
    return HANDS.map((h) => {
      const yaw = a[h.key];
      const q = qY(yaw);
      const mid = (h.from + h.to) / 2;
      return {
        kind: 'hand',
        c: qRot(q, [mid, (h.y0 + h.y1) / 2, 0]),
        h: [(h.to - h.from) / 2, (h.y1 - h.y0) / 2, h.half],
        q,
        v: [0, 0, 0],
        w: -(h.key === 'hour' ? a.speed / 2.6 : a.speed),
        deadly: false,
        dmg: 9,
        up: 3.4,
      };
    });
  },
  cues: (t0, t1) => [
    ...once(t0, t1, 3.4, 'hands'),
    ...every(t0, t1, 15, 15, 'bong'),
  ],
};

// ------------------------------------------------------------------------------------------------
// Night Bus N29: three buses side by side at speed. Watch for the low bridge.

const BUS = { half: [5.8, 1.37], lane: 2.73, first: 12, period: 10.5, speed: 17, from: 44, warn: 2.6 };

/** Where the roof of bus `i` (0 = north, 1 = middle, 2 = south) is at time t: [x, z]. */
export function busAt(i, t) {
  if (i === 1) return [1.5 * Math.sin(t * 0.37), 0];
  const s = i === 0 ? 1 : -1;
  return [s * -1.7 * Math.sin(t * 0.29), s * -BUS.lane]; // so close together that nobody falls in between
}

/** The low bridge in play at time t: {x, lanes, k} with x its position, or null. It sweeps towards -x. */
export function signAt(t) {
  const { first, period, speed, from } = BUS;
  if (t < first) return null;
  const k = Math.floor((t - first) / period);
  const x = from - speed * (t - first - k * period);
  if (x < -from) return null;
  return { x, lanes: k % 2 ? [0, 2] : [1], k };
}

/** Seconds until the next low bridge reaches the middle of the arena, and which lanes it sweeps. */
export function nextSign(t) {
  const { first, period, speed, from } = BUS;
  const lead = (from - 6) / speed;
  const k = Math.max(0, Math.ceil((t - first - lead) / period));
  return { in: first + k * period + lead - t, lanes: k % 2 ? [0, 2] : [1] };
}

const roof = (tag, mover) => box(tag, -BUS.half[0], BUS.half[0], -0.5, 0, -BUS.half[1], BUS.half[1], { mover });

const bus = {
  key: 'bus',
  name: 'Night Bus N29',
  place: 'Top deck, outside',
  half: [6.6, 4.9],
  round: false,
  indoor: false,
  killY: -3.6,
  killKind: 'road',
  boxes: [roof('busN', 'busN'), roof('busM', 'busM'), roof('busS', 'busS')],
  movers: Object.fromEntries(
    ['busN', 'busM', 'busS'].map((key, i) => [
      key,
      (t, m) => {
        const [x, z] = busAt(i, t);
        set(m.p, x, 0, z);
        set(m.q, 0, 0, 0);
        m.q[3] = 1;
      },
    ]),
  ),
  spawns: [[-3.6, 0, 0], [3.6, 0, 0], [-3.6, 0, -2.73], [3.6, 0, 2.73], [3.6, 0, -2.73], [-3.6, 0, 2.73], [0, 0, -2.73], [0, 0, 2.73]],
  pads: [
    { p: [-4.4, 0, 0], mover: 'busN', set: 'side', offset: 0 },
    { p: [4.4, 0, 0], mover: 'busS', set: 'side', offset: 0 },
    { p: [4.4, 0, 0], mover: 'busN', set: 'side', offset: 3 },
    { p: [-4.4, 0, 0], mover: 'busS', set: 'side', offset: 3 },
    { p: [0, 0, 0], mover: 'busM', set: 'power', offset: 0 },
  ],
  doners: [
    { p: [0, 0, 0], mover: 'busN', offset: 0 },
    { p: [0, 0, 0], mover: 'busS', offset: 0 },
  ],
  hazards: (t) => {
    const s = signAt(t);
    if (!s) return [];
    return s.lanes.map((lane) => ({
      kind: 'sign',
      c: [s.x, 1.2, busAt(lane, t)[1]],
      h: [0.18, 0.85, 1.25],
      q: [0, 0, 0, 1],
      v: [-BUS.speed, 0, 0],
      w: 0,
      deadly: false,
      dmg: 30,
      up: 3, // it floors you where you stand; it does not sweep you off the bus
      push: 4,
    }));
  },
  cues: (t0, t1) => [
    ...every(t0, t1, BUS.first - 0.4, BUS.period, 'sign-soon', (k) => ({ lanes: k % 2 ? [0, 2] : [1] })),
    ...every(t0, t1, BUS.first + 1.6, BUS.period, 'sign', (k) => ({ lanes: k % 2 ? [0, 2] : [1] })),
  ],
};

/** Where people stand about before a match. */
export const HOME = 'estate';

/** Every map there is. The town is not in the rotation: it is the open district of the streets, see docs/STREETS.md. */
export const MAPS = { estate, shop, bridge, tube, ben, bus, town };
export const MAP_LIST = [estate, shop, bridge, tube, ben, bus];
MAP_LIST.forEach((m, i) => {
  m.id = i;
});

// ------------------------------------------------------------------------------------------------
// Timetables shared by every arena

function every(t0, t1, first, period, key, more = () => ({})) {
  const out = [];
  for (let k = Math.max(0, Math.ceil((t0 - first) / period)); first + k * period <= t1; k++) {
    if (first + k * period > t0) out.push({ t: first + k * period, key, ...more(k) });
  }
  return out;
}
const once = (t0, t1, t, key) => (t > t0 && t <= t1 ? [{ t, key }] : []);

export const FEDS = { start: 45, close: 22, dps: 14 };

/**
 * The part of the arena that is still clear of the feds, as a rounded rectangle centred on the origin:
 * half extents x and z, corner radius r. `on` is false while there are none.
 */
export function clearZone(map, t, fedsStart = FEDS.start) {
  const k = clamp((t - fedsStart) / FEDS.close, 0, 1);
  const x = (map.half[0] + 2) * (1 - k) + 2.3 * k;
  const z = (map.half[1] + 2) * (1 - k) + 2.3 * k;
  return { on: t > fedsStart, x, z, r: map.round ? Math.min(x, z) : Math.min(x, z, 2.3 + (1 - k) * 1.5) };
}

/** How far a point is outside the clear zone, in metres. Negative inside. */
export function pastTape(zone, x, z) {
  const dx = Math.abs(x) - (zone.x - zone.r);
  const dz = Math.abs(z) - (zone.z - zone.r);
  return Math.hypot(Math.max(dx, 0), Math.max(dz, 0)) + Math.min(Math.max(dx, dz), 0) - zone.r;
}

export const PADS = {
  side: { first: 3, period: 14 },
  power: { first: 9, period: 20 },
  doner: { first: 20, period: 25 },
};

/** The delivery a pad makes at or before time t: {n, t, key} with key the weapon, or null before the first. */
export function padDelivery(pad, t, arms = 'all') {
  const list = ARMOURY[arms][pad.set];
  const { first, period } = PADS[pad.set];
  if (!list.length || t < first) return null;
  const n = Math.floor((t - first) / period);
  return { n, t: first + n * period, key: list[(n + pad.offset) % list.length] };
}

/** What a pad will deliver next, and in how many seconds. */
export function padNext(pad, t, arms = 'all') {
  const list = ARMOURY[arms][pad.set];
  const { first, period } = PADS[pad.set];
  if (!list.length) return null;
  const n = t < first ? 0 : Math.floor((t - first) / period) + 1;
  return { in: first + n * period - t, key: list[(n + pad.offset) % list.length] };
}

// ------------------------------------------------------------------------------------------------
// The solid world at one moment

/**
 * The solid boxes of an arena in world space. Call `at(t, dt)` to move the moving parts.
 * Each entry of `boxes`: {c, h, q, ax, ay, az, src, m} with ax/ay/az its unit axes and m its mover (or null).
 * Each mover: {p, q, v, w} position, rotation, velocity and angular velocity.
 */
/** The grid of a big map: metres that a cell is wide, how far round it its list reaches, and up to how many boxes it is quicker to ask them all. */
const CELL = 4;
const NEAR = 2;
const FEW = 40;
const HIT = { b: null, t: 0, axis: 0, sign: 1 };

export class Ground {
  constructor(map) {
    this.map = map;
    this.t = 0;
    this.movers = {};
    for (const key of Object.keys(map.movers)) {
      this.movers[key] = { key, p: [0, 0, 0], q: [0, 0, 0, 1], v: [0, 0, 0], w: [0, 0, 0], p1: [0, 0, 0], q1: [0, 0, 0, 1] };
    }
    this.boxes = map.boxes.map((src, no) => ({
      src,
      no,
      tag: src.tag,
      m: src.mover ? this.movers[src.mover] : null,
      c: [...src.c],
      h: src.h,
      q: [...src.q],
      ax: [1, 0, 0],
      ay: [0, 1, 0],
      az: [0, 0, 1],
      r: Math.hypot(...src.h),
    }));
    this.at(0, 0, true);
    this.#sort();
  }

  // Nobody should have to ask all the boxes of a whole district what is under their feet. Everything that stands still is sorted into square cells, and
  // the list of a cell names, in their old order, all boxes that come nearer than NEAR to it, and those that move, because they may be anywhere.
  #sort() {
    this.x0 = this.z0 = 0;
    this.nx = this.nz = 1;
    this.cells = [this.boxes];
    if (this.boxes.length <= FEW) return;
    const spans = this.boxes.map((b) => {
      const x = Math.abs(b.ax[0]) * b.h[0] + Math.abs(b.ay[0]) * b.h[1] + Math.abs(b.az[0]) * b.h[2] + NEAR + 1e-6;
      const z = Math.abs(b.ax[2]) * b.h[0] + Math.abs(b.ay[2]) * b.h[1] + Math.abs(b.az[2]) * b.h[2] + NEAR + 1e-6;
      return b.m ? [-1e9, 1e9, -1e9, 1e9] : [b.c[0] - x, b.c[0] + x, b.c[2] - z, b.c[2] + z];
    });
    const still = spans.filter((s) => s[1] < 1e8);
    if (still.length === 0) return;
    let [x0, x1, z0, z1] = still[0];
    for (const s of still) {
      x0 = Math.min(x0, s[0]);
      x1 = Math.max(x1, s[1]);
      z0 = Math.min(z0, s[2]);
      z1 = Math.max(z1, s[3]);
    }
    this.x0 = x0;
    this.z0 = z0;
    this.nx = Math.ceil((x1 - x0) / CELL);
    this.nz = Math.ceil((z1 - z0) / CELL);
    this.cells = [];
    for (let j = 0; j < this.nz; j++) {
      for (let i = 0; i < this.nx; i++) {
        const x = x0 + i * CELL;
        const z = z0 + j * CELL;
        this.cells.push(this.boxes.filter((b, no) => spans[no][0] <= x + CELL && spans[no][1] >= x && spans[no][2] <= z + CELL && spans[no][3] >= z));
      }
    }
  }

  /** The number of the cell at x, z. Out in the empty there is nothing that the cells at the edge do not name. */
  #cell(x, z) {
    const i = Math.floor((x - this.x0) / CELL);
    const j = Math.floor((z - this.z0) / CELL);
    return (j > 0 ? Math.min(j, this.nz - 1) : 0) * this.nx + (i > 0 ? Math.min(i, this.nx - 1) : 0);
  }

  /** Every box that comes nearer to x, z than `span` metres on the map, however high or low, and a few more. */
  near(x, z, span) {
    return span > NEAR ? this.boxes : this.cells[this.#cell(x, z)];
  }

  at(t, dt = 0, all = false) {
    this.t = t;
    for (const key in this.movers) {
      const m = this.movers[key];
      this.map.movers[key](t, m);
      set(m.v, 0, 0, 0);
      set(m.w, 0, 0, 0);
      if (dt > 0) {
        const next = { p: m.p1, q: m.q1 };
        this.map.movers[key](t + dt, next);
        const far = Math.abs(next.p[1] - m.p[1]) > 100;
        if (!far) {
          set(m.v, (next.p[0] - m.p[0]) / dt, (next.p[1] - m.p[1]) / dt, (next.p[2] - m.p[2]) / dt);
          qLog(qMul(next.q, qConj(m.q)), m.w);
          set(m.w, m.w[0] / dt, m.w[1] / dt, m.w[2] / dt);
        }
      }
    }
    for (const b of this.boxes) {
      if (b.m) {
        qRot(b.m.q, b.src.c, b.c);
        set(b.c, b.c[0] + b.m.p[0], b.c[1] + b.m.p[1], b.c[2] + b.m.p[2]);
        qMul(b.m.q, b.src.q, b.q);
      } else if (!all) continue;
      qRot(b.q, [1, 0, 0], b.ax);
      qRot(b.q, [0, 1, 0], b.ay);
      qRot(b.q, [0, 0, 1], b.az);
    }
    return this;
  }

  /** Velocity of the surface of box b at world point p. */
  velocity(b, p, out = [0, 0, 0]) {
    if (!b.m) return set(out, 0, 0, 0);
    const { v, w } = b.m;
    const x = p[0] - b.m.p[0];
    const y = p[1] - b.m.p[1];
    const z = p[2] - b.m.p[2];
    return set(out, v[0] + w[1] * z - w[2] * y, v[1] + w[2] * x - w[0] * z, v[2] + w[0] * y - w[1] * x);
  }

  /**
   * First solid surface along a ray from o in unit direction d, no further than `max`.
   * Returns {t, n, b} (distance, surface normal, box) or null. `skip(b)` can leave boxes out.
   */
  ray(o, d, max = 100, skip = null) {
    HIT.b = null;
    HIT.t = max;
    if (this.cells.length === 1 || (d[0] === 0 && d[2] === 0)) this.#among(this.near(o[0], o[2], 0), o, d, skip);
    else {
      // From cell to cell, until the ray has hit something or leaves what the last list knows about.
      let t = 0;
      while (t < HIT.t) {
        const n = this.#cell(o[0] + d[0] * t, o[2] + d[2] * t);
        this.#among(this.cells[n], o, d, skip);
        const i = n % this.nx;
        const j = Math.floor(n / this.nx);
        let on = 1e9;
        if (d[0] > 0 && i < this.nx - 1) on = Math.min(on, (this.x0 + (i + 1) * CELL + NEAR - o[0]) / d[0]);
        if (d[0] < 0 && i > 0) on = Math.min(on, (this.x0 + i * CELL - NEAR - o[0]) / d[0]);
        if (d[2] > 0 && j < this.nz - 1) on = Math.min(on, (this.z0 + (j + 1) * CELL + NEAR - o[2]) / d[2]);
        if (d[2] < 0 && j > 0) on = Math.min(on, (this.z0 + j * CELL - NEAR - o[2]) / d[2]);
        t = Math.max(on, t + 0.5);
      }
    }
    const { b, axis, sign } = HIT;
    if (!b) return null;
    const a = axis === 0 ? b.ax : axis === 1 ? b.ay : b.az;
    return { t: HIT.t, n: [a[0] * sign, a[1] * sign, a[2] * sign], b };
  }

  // The nearest of these boxes that is nearer than HIT.t. Of two at the same distance it is the one that comes first in the map.
  #among(list, o, d, skip) {
    let best = HIT.b;
    let bestT = HIT.t;
    let bestAxis = HIT.axis;
    let bestSign = HIT.sign;
    for (const b of list) {
      if (b.src.gate) continue;
      const rx = o[0] - b.c[0];
      const ry = o[1] - b.c[1];
      const rz = o[2] - b.c[2];
      const along = -(rx * d[0] + ry * d[1] + rz * d[2]);
      if (along < -b.r || along - b.r > bestT) continue;
      if (rx * rx + ry * ry + rz * rz - along * along > b.r * b.r) continue;
      if (skip && skip(b)) continue;
      let t0 = -Infinity;
      let t1 = Infinity;
      let axis = 0;
      let sign = 1;
      for (let i = 0; i < 3; i++) {
        const a = i === 0 ? b.ax : i === 1 ? b.ay : b.az;
        const p = rx * a[0] + ry * a[1] + rz * a[2];
        const v = d[0] * a[0] + d[1] * a[1] + d[2] * a[2];
        const h = b.h[i];
        if (Math.abs(v) < 1e-9) {
          if (Math.abs(p) > h) {
            t0 = Infinity;
            break;
          }
          continue;
        }
        const near = (-Math.sign(v) * h - p) / v;
        const farT = (Math.sign(v) * h - p) / v;
        if (near > t0) {
          t0 = near;
          axis = i;
          sign = -Math.sign(v);
        }
        if (farT < t1) t1 = farT;
      }
      if (t0 > t1 || t0 < 0 || t0 > bestT || (t0 === bestT && (best === null || b.no >= best.no))) continue;
      bestT = t0;
      best = b;
      bestAxis = axis;
      bestSign = sign;
    }
    HIT.b = best;
    HIT.t = bestT;
    HIT.axis = bestAxis;
    HIT.sign = bestSign;
  }

  /** The highest solid surface at or below height y: {y, n, b} or null over a drop. */
  floor(x, z, y = 30) {
    const hit = this.ray([x, y, z], [0, -1, 0], y + 60);
    return hit ? { y: y - hit.t, n: hit.n, b: hit.b } : null;
  }

  /** Is there nothing at all to stand on from height y down? (Inside a wall the way down finds nothing either, so look from the top as well.) */
  nothing(x, z, y) {
    return this.floor(x, z, y) === null && this.floor(x, z) === null;
  }

  /** True when the straight line between two points is free of scenery. */
  clear(a, b) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const l = Math.hypot(...d);
    if (l < 1e-6) return true;
    return !this.ray(a, [d[0] / l, d[1] / l, d[2] / l], l);
  }

  /** World position of a pad, spawn point or teapot, following its mover if it has one. */
  place(spot, out = [0, 0, 0]) {
    const p = spot.p;
    if (!spot.mover) return set(out, p[0], p[1], p[2]);
    const m = this.movers[spot.mover];
    qRot(m.q, p, out);
    return set(out, out[0] + m.p[0], out[1] + m.p[1], out[2] + m.p[2]);
  }
}

/** Is point p inside hazard volume z, grown by r? */
export function inHazard(z, p, r = 0) {
  const d = qRotInv(z.q, [p[0] - z.c[0], p[1] - z.c[1], p[2] - z.c[2]]);
  return Math.abs(d[0]) < z.h[0] + r && Math.abs(d[1]) < z.h[1] + r && Math.abs(d[2]) < z.h[2] + r;
}

/** Velocity of a hazard at world point p. */
export function hazardVelocity(z, p) {
  const spin = cross([0, z.w, 0], [p[0], 0, p[2]]);
  return [z.v[0] + spin[0], z.v[1] + spin[1], z.v[2] + spin[2]];
}
