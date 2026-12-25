// Little scenes from the real simulation for looking at (tools/figure.html) and for measuring (test/figure.test.js):
// one fighter goes through one move while the other stands there and takes it.
import { BTN, PART } from '../shared/constants.js';
import { Sim } from '../shared/sim.js';
import { WEAPONS } from '../shared/weapons.js';
import { simView } from './simview.js';

const slash = (ax, ay, bx, by) => (f) => f.input.gestures.push({ kind: 'slash', ax, ay, bx, by, yaw: f.input.yaw });
const stab = (ax, ay) => (f) => f.input.gestures.push({ kind: 'tap', ax, ay, yaw: f.input.yaw });
const press = (bit, more) => (f) => {
  f.input.buttons |= bit;
  if (more) Object.assign(f.input, more);
};
const release = (bit) => (f) => {
  f.input.buttons &= ~bit;
};
const walk = (mx, mz) => (f) => Object.assign(f.input, { mx, mz });
/** Somebody beaten lies there and waits for what the winner makes of it. */
const beat = (f, sim) => sim.kill(sim.fighters.find((o) => o !== f), 'cut', f.id, WEAPONS.sword.id);
const LIES = 1.1; // seconds until they lie still
const lose = (d) => (f, sim) => sim.sever(f, PART.FORE_R, [f.parts[4].x, f.parts[4].y, f.parts[4].z], d, 1, 2);

/** By name: what happens when (seconds), how long it lasts, how far apart they stand. */
export const SCENES = {
  stand: { to: 1, do: [] },
  walk: { to: 1.6, d: 4, do: [[0, walk(0.4, 0)], [0.8, walk(0, 1)]] },
  run: { to: 1.4, d: 7, do: [[0, walk(1, 0)]] },
  cutR: { to: 0.9, do: [[0, slash(0.5, 0.32, -0.5, 0.32)]] },
  cutL: { to: 0.9, do: [[0, slash(-0.5, 0.32, 0.5, 0.32)]] },
  chop: { to: 0.9, do: [[0, slash(0, 0.95, 0, 0)]] },
  upper: { to: 0.9, do: [[0, slash(0, -0.3, 0, 0.7)]] },
  low: { to: 0.9, do: [[0, slash(0.5, -0.35, -0.5, -0.35)]] },
  stab: { to: 0.9, do: [[0, stab(0, 0.32)]] },
  heavy: { to: 1.6, do: [[0, press(BTN.HOLD, { ax: 0.5, ay: 0.55 })], [0.8, release(BTN.HOLD)], [0.8, slash(0.5, 0.55, -0.5, 0.55)]] },
  block: { to: 0.6, do: [[0, press(BTN.BLOCK)]] },
  blockR: { to: 0.6, do: [[0, press(BTN.BLOCK, { guard: 0 })]] },
  blockHigh: { to: 0.6, do: [[0, press(BTN.BLOCK, { guard: Math.PI / 2 })]] },
  blockL: { to: 0.6, do: [[0, press(BTN.BLOCK, { guard: 3.1 })]] },
  blockLow: { to: 0.6, do: [[0, press(BTN.BLOCK, { guard: -Math.PI / 2 })]] },
  aim: { to: 0.9, d: 3, do: [[0, press(BTN.HOLD, { ax: 0, ay: 0.4 })]] },
  shoot: { to: 0.9, d: 3, do: [[0, press(BTN.HOLD, { ax: 0, ay: 0.4 })], [0.4, release(BTN.HOLD)], [0.4, stab(0, 0.4)]] },
  throw: { to: 0.9, d: 3, do: [[0, press(BTN.GRAB, { ax: 0, ay: 0.32 })], [0.08, release(BTN.GRAB)]] },
  duck: { to: 0.8, do: [[0, press(BTN.LEAP)], [0.05, release(BTN.LEAP)]] },
  step: { to: 0.7, do: [[0, walk(0, 1)], [0, press(BTN.LEAP)], [0.05, release(BTN.LEAP)], [0.2, walk(0, 0)]] },
  kick: { to: 1.6, d: 2.4, do: [[0, walk(1, 0)], [0, press(BTN.LEAP)], [0.4, release(BTN.LEAP)], [0.4, walk(0, 0)]] },
  butt: { to: 0.9, d: 0.85, do: [[0, press(BTN.GRAB)], [0.05, release(BTN.GRAB)]] },
  fall: { to: 2.6, do: [[0.05, (f) => f.knockDown(0.9)]] },
  die: { to: 1.6, do: [[0.05, (f, sim) => sim.kill(f, null, 0)]] },
  aid: { to: 1.5, d: 7, do: [[0, (f, sim) => sim.sever(f, PART.FORE_L, [f.parts[6].x, f.parts[6].y, f.parts[6].z], [0, 0, 1], 1, 2)], [0.4, press(BTN.GRAB)]] },
  finish: { to: 2, d: 1.5, mercy: 6, from: LIES, do: [[0, beat], [LIES, stab(0, 0.1)]] },
  finishCut: { to: 2, d: 1.5, mercy: 6, from: LIES, do: [[0, beat], [LIES, slash(0.45, 0.4, -0.45, 0)]] },
  noArm: { to: 1.2, do: [[0.1, lose([0, 0, 1])]] },
  pickUp: { to: 2.6, d: 3, do: [[0.1, lose([0, -1, 0])], [1, press(BTN.GRAB)], [1.1, release(BTN.GRAB)]] }, // with the hand that is left
};
/** What each kind of weapon can do. */
export const MOVES_OF = (key) => {
  const { kind } = WEAPONS[key];
  const all = ['stand', 'walk', 'run', 'cutR', 'cutL', 'stab', 'block', 'blockR', 'blockHigh', 'blockL', 'blockLow', 'duck', 'step'];
  if (kind === 'gun') return [...all, 'aim', 'shoot', 'throw'];
  if (kind === 'bomb') return ['stand', 'walk', 'run', 'block', 'duck', 'step', 'throw'];
  return kind === 'fists' ? [...all, 'chop', 'upper', 'heavy'] : [...all, 'chop', 'upper', 'low', 'heavy', 'throw'];
};

/** Sets the scene. step() moves on by one tick and returns the view that the renderer would get. */
export function scene(weapon, name, { other = 'fists', map = 'bridge' } = {}) {
  const { to, d = 1.55, mercy = 0, do: plan } = SCENES[name];
  const sim = new Sim({ map, mercy });
  const A = sim.spawn({ pid: 0, p: [-d / 2, 0, 0], yaw: Math.PI / 2, weapon });
  const B = sim.spawn({ pid: 1, p: [d / 2, 0, 0], yaw: -Math.PI / 2, weapon: other });
  for (const [f, foe] of [[A, B], [B, A]]) {
    f.input.target = foe.id;
    f.input.yaw = f.yaw;
    f.protect = 0;
  }
  for (let i = 0; i < 45; i++) sim.step();
  sim.events.length = 0;
  let t = 0;
  let next = 0;
  return {
    sim, A, B, to,
    step() {
      while (next < plan.length && plan[next][0] <= t + 1e-6) plan[next++][1](A, sim);
      sim.step();
      sim.events.length = 0;
      t += 1 / 60;
      return simView(sim);
    },
    get t() {
      return t;
    },
  };
}
