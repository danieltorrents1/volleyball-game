// Scripted fights for the tests: two fighters face each other and press buttons at exact moments.
import { Sim } from '../shared/sim.js';
import { BTN, DT } from '../shared/constants.js';

/** Lines and points to aim at, in metres right of and above the middle of the enemy, as the attacker sees it. */
export const LINES = {
  neckR: { kind: 'slash', ax: 0.5, ay: 0.55, bx: -0.5, by: 0.55 },
  neckL: { kind: 'slash', ax: -0.5, ay: 0.55, bx: 0.5, by: 0.55 },
  chestR: { kind: 'slash', ax: 0.5, ay: 0.32, bx: -0.5, by: 0.32 },
  legs: { kind: 'slash', ax: 0.5, ay: -0.35, bx: -0.5, by: -0.35 },
  chop: { kind: 'slash', ax: 0, ay: 0.95, bx: 0, by: 0 },
  head: { kind: 'tap', ax: 0, ay: 0.72 },
  chest: { kind: 'tap', ax: 0, ay: 0.32 },
};

/** Guard angles: which side of the defender is covered. */
export const SIDE = { right: 0, up: Math.PI / 2, left: Math.PI, low: -Math.PI / 2 };

/** A runs plan A, B runs plan B: lists of [seconds, action, ...]. Returns {sim, a, b, log} with every event timed. */
export function duel({ a = 'sword', b = 'sword', d = 1.7, map = 'pub', secs = 1.6, A = [], B = [], setup } = {}) {
  const sim = new Sim({ map });
  const fa = sim.spawn({ pid: 0, p: [-d / 2, 0, 0], yaw: Math.PI / 2, weapon: a });
  const fb = sim.spawn({ pid: 1, p: [d / 2, 0, 0], yaw: -Math.PI / 2, weapon: b });
  fa.input.target = fb.id;
  fb.input.target = fa.id;
  fa.input.yaw = fa.yaw;
  fb.input.yaw = fb.yaw;
  for (let i = 0; i < 45; i++) sim.step();
  sim.events.length = 0;
  setup?.(sim, fa, fb);
  const todo = [...A.map((s) => [...s, fa]), ...B.map((s) => [...s, fb])].sort((x, y) => x[0] - y[0]);
  const log = [];
  for (let i = 0; i < secs / DT; i++) {
    while (todo.length && todo[0][0] <= i * DT + 1e-9) {
      const step = todo.shift();
      step[1](step[2].input);
    }
    sim.step();
    for (const e of sim.events) log.push({ t: (i + 1) * DT, ...e });
    sim.events.length = 0;
  }
  return { sim, a: fa, b: fb, log, saw: (k, f) => log.some((e) => e.k === k && (f === undefined || e.f === f.id)), first: (k) => log.find((e) => e.k === k) };
}

export const attack = (name) => (o) => o.gestures.push({ ...LINES[name], yaw: o.yaw });
export const block = (angle = null) => (o) => {
  o.buttons |= BTN.BLOCK;
  o.guard = angle;
};
export const unblock = (o) => {
  o.buttons &= ~BTN.BLOCK;
};
export const press = (bit, extra = {}) => (o) => {
  o.buttons |= bit;
  Object.assign(o, extra);
};
export const release = (bit) => (o) => {
  o.buttons &= ~bit;
};
export const walk = (mx, mz) => (o) => {
  o.mx = mx;
  o.mz = mz;
};
/** A fully charged blow that is let go at time t + 0.65. */
export const heavy = (t, name) => [
  [t, press(BTN.HOLD, { ax: LINES[name].ax, ay: LINES[name].ay })],
  [t + 0.65, release(BTN.HOLD)],
  [t + 0.65, attack(name)],
];
/** Leap with both boots at an enemy who stands at +x. */
export const kick = (t) => [
  [t, walk(1, 0)],
  [t, press(BTN.LEAP)],
  [t + 0.08, release(BTN.LEAP)],
  [t + 0.35, walk(0, 0)],
];
