// Little scripted fights for tools/fx.html: who stands where, what they do, and which events happen when.
import { WEAPONS } from '../shared/weapons.js';
import { WOUND } from '../shared/injury.js';
import { slashEase } from '../shared/pose.js';
import { mockFighter, mockView } from './mock.js';

const id = (key) => WEAPONS[key].id;
const D = 2.2; // metres between the two fighters
const CHEST = [D / 2 - 0.16, 1.32, 0];
const ACROSS = [0.12, -0.36, -0.92]; // a slash from the attacker's right to their left, downwards
const AT_HIM = [0.98, -0.05, 0.05];

/** Me on the left, them on the right, as [pose, options]. */
const me = (pose, o = {}) => [pose, { id: 1, me: true, color: 1, hat: 0, p: [-D / 2, 0, 0], yaw: Math.PI / 2, w: 'sword', ...o }];
const foe = (pose, o = {}) => [pose, { id: 2, color: 0, hat: 1, skin: 2, p: [D / 2, 0, 0], yaw: -Math.PI / 2, w: 'axe', ...o }];

/** A blow by me that starts at t0 and takes `long` seconds: wind-up, sweep, follow through. */
const strike = (t, o = {}, t0 = 0.12, long = 0.2) => {
  if (t < t0) return me('windup', o);
  if (t < t0 + long) return me('slash', { ...o, u: 0.04 + 0.92 * slashEase((t - t0) / long) });
  return me('follow', o);
};
const LANDS = 0.23; // when such a blow meets the middle of its line

const hit = (kind, dmg, o = {}) => ({ k: 'hit', p: CHEST, d: ACROSS, f: 2, by: 1, part: 1, w: id('sword'), kind, dmg, h: 0, neck: 0, ...o });
const sever = (part, p, d = ACROSS) => ({ k: 'sever', p, d, f: 2, by: 1, part });
const shot = (w, t, o = {}) => [t, (view) => {
  const f = view.fighters[0];
  const m = WEAPONS[w].muzzle;
  return { k: 'shot', p: [f.wp[0] + m[0], f.wp[1] + m[1], f.wp[2]], d: AT_HIM, f: 1, w: id(w), ...o };
}];
const butt = (s) => ({ k: 'butt', p: [0.75, 1.65, 0], d: [1, 0, 0], f: 2, by: 1, s });
/** A fighter who is also up to something: fields that the poses do not know. */
const state = ([pose, o], also) => [pose, { ...o, also }];
const flying = (w, t, t0, from, d, n = 0) => {
  const gun = WEAPONS[w];
  const age = t - t0;
  if (age < 0 || age > gun.life) return null;
  const run = gun.speed * age + ((gun.accel || 0) * age * age) / 2;
  return { id: 50 + n, w: gun.id, p: [from[0] + d[0] * run, from[1] + d[1] * run, from[2] + d[2] * run], d, v: gun.speed + (gun.accel || 0) * age, age };
};

/**
 * Each scene: f(t) = fighters, ev = [[time, event or function of the view], ...], and optionally
 * shots(t), items(t), birds(t), cam, length, t0 (round clock at the start), map (if it needs one).
 */
export const SCENES = {
  cut: { f: (t) => [strike(t), foe('ready')], ev: [[LANDS, hit('cut', 24)]] },
  heavycut: { f: (t) => [strike(t, { w: 'axe', heavy: true }), foe('ready', { w: 'sword' })], ev: [[LANDS, hit('cut', 60, { h: 1, w: id('axe') })]] },
  stab: { f: (t) => [me('stab', { u: Math.min(1, Math.max(0, (t - 0.1) / 0.12)) }), foe('ready')], ev: [[0.2, hit('stab', 28, { d: AT_HIM })]] },
  bat: { f: (t) => [strike(t, { w: 'bat', heavy: true }), foe('ready')], ev: [[LANDS, hit('blunt', 40, { h: 1, w: id('bat') })]] },
  tap: { f: (t) => [strike(t, { w: 'bat' }), foe('ready')], ev: [[LANDS, hit('blunt', 18, { w: id('bat') })]] },
  punch: { f: () => [me('stab', { w: 'fists' }), foe('ready')], ev: [[0.15, hit('punch', 10, { d: AT_HIM, p: [0.92, 1.62, 0], part: 0 })]] },
  kick: { f: () => [me('leap', { p: [-0.6, 0.1, 0] }), foe('ready')], ev: [[0.15, hit('kick', 20, { d: AT_HIM })]] },
  shothit: { f: () => [me('aim', { w: 'pistol' }), foe('ready')], ev: [[0.15, hit('shot', 22, { d: AT_HIM })]] },
  saw: { f: () => [me('stab', { w: 'trimmer', running: true, u: 0.6 }), foe('ready')], ev: Array.from({ length: 9 }, (_, i) => [0.1 + i * 0.05, hit('saw', 12, { d: [0.5, 0.4, 0.7] })]) },
  hurtme: { f: (t) => [me('ready'), foe('slash', { u: 0.04 + 0.92 * slashEase((t - 0.12) / 0.2) })], ev: [[LANDS, { k: 'hit', p: [-0.95, 1.35, 0], d: [-0.15, -0.3, 0.93], f: 1, by: 2, part: 1, w: id('axe'), kind: 'cut', dmg: 44, h: 0 }]] },

  arm: { f: (t) => [strike(t), foe('ready', { off: t < LANDS ? [] : ['armR'] })], ev: [[LANDS, hit('cut', 40)], [LANDS, sever(3, [D / 2, 1.43, -0.23])]], length: 4.5 },
  head: { f: (t) => [strike(t, { heavy: true }), foe('ready', { off: t < LANDS ? [] : ['head'] })], ev: [[LANDS, hit('cut', 60, { neck: 1, h: 1, p: [D / 2 - 0.06, 1.55, 0] })], [LANDS, sever(0, [D / 2, 1.54, 0], [0.1, -0.05, -0.99])]], length: 4.5 },
  leg: { f: (t) => [strike(t, { line: [-0.5, -0.4, 0.5, -0.8] }), foe('down', { off: t < LANDS ? [] : ['thighR'] })], ev: [[LANDS, hit('cut', 40, { p: [D / 2, 0.8, 0] })], [LANDS, sever(7, [D / 2, 0.9, 0])]], length: 4.5 },

  clash: { f: (t) => [strike(t), foe('slash', { u: 0.6 })], ev: [[LANDS, { k: 'clash', p: [0.1, 1.45, 0], f: 1, by: 2 }]] },
  block: { f: (t) => [strike(t), foe('guard')], ev: [[LANDS, { k: 'block', p: [0.62, 1.4, 0], d: ACROSS, f: 2, by: 1, w: id('sword'), h: 0 }]] },
  cheapblock: { f: (t) => [strike(t), foe('guard')], ev: [[LANDS, { k: 'block', p: [0.62, 1.4, 0], d: ACROSS, f: 2, by: 1, w: id('sword'), h: 0, s: 1 }]] },
  heavyblock: { f: (t) => [strike(t, { w: 'axe', heavy: true }), foe('guard', { w: 'sword' })], ev: [[LANDS, { k: 'block', p: [0.62, 1.4, 0], d: ACROSS, f: 2, by: 1, w: id('axe'), h: 1 }]] },
  parry: { f: (t) => [me('guard'), foe('slash', { u: 0.04 + 0.5 * slashEase((t - 0.12) / 0.2) })], ev: [[LANDS, { k: 'parry', p: [-0.45, 1.45, 0], d: [-0.6, -0.3, 0.74], f: 1, by: 2 }]] },
  guard: { f: (t) => [strike(t, { w: 'axe', heavy: true }), foe(t < LANDS ? 'guard' : 'ready', { stun: t > LANDS, w: 'sword' })], ev: [[LANDS, { k: 'guard', p: [0.7, 1.4, 0], f: 2 }]], length: 2 },
  disarm: { f: (t) => [strike(t), foe('ready', { w: t < LANDS ? 'sword' : 'fists' })], ev: [[LANDS, { k: 'disarm', p: [0.7, 1.3, 0], f: 2, w: id('sword') }]] },
  charge: { f: (t) => [['windup', { ...me('windup')[1], w: 'sword' }], foe('guard')], ev: [[0.5, { k: 'charged', f: 1 }]] },

  pistol: { f: () => [me('aim', { w: 'pistol' }), foe('ready')], ev: [shot('pistol', 0.1)], shots: (t) => [flying('pistol', t, 0.1, [-0.35, 1.45, 0.05], AT_HIM)] },
  smg: { f: () => [me('aim', { w: 'smg', running: true }), foe('ready')], ev: Array.from({ length: 9 }, (_, i) => shot('smg', 0.1 + i * 0.085)), shots: (t) => Array.from({ length: 9 }, (_, i) => flying('smg', t, 0.1 + i * 0.085, [-0.3, 1.42, 0.05], AT_HIM, i)) },
  shotgun: { f: () => [me('aim', { w: 'shotgun' }), foe('ready')], ev: [shot('shotgun', 0.1)], shots: (t) => WEAPONS.shotgun.fan.map(([a, b], i) => flying('shotgun', t, 0.1, [-0.3, 1.42, 0.05], [0.99, b, a], i)) },
  musket: { f: () => [me('aim', { w: 'musket' }), foe('ready', { p: [5, 0, -0.6] })], ev: [shot('musket', 0.1)], shots: (t) => [flying('musket', t, 0.1, [0.2, 1.45, 0.05], [0.995, -0.02, -0.08])], length: 1.6 },
  incoming: { f: () => [me('guard'), foe('aim', { w: 'pistol', p: [5, 0, -1] })], ev: [], shots: (t) => [flying('pistol', t, 0.05, [4.2, 1.45, -0.9], [-0.985, -0.02, 0.17])] },
  incomingball: { f: () => [me('guard'), foe('aim', { w: 'musket', p: [6, 0, -1] })], ev: [], shots: (t) => [flying('musket', t, 0.05, [5, 1.45, -0.9], [-0.985, -0.02, 0.15])] },
  rocket: {
    f: () => [me('aim', { w: 'rocket' }), foe('ready', { p: [6, 0, -1.4], yaw: -1.4 })],
    ev: [shot('rocket', 0.1), [0.5, { k: 'boom', p: [5.6, 1, -1.3], r: 2.6, w: id('rocket') }]],
    shots: (t) => (t < 0.5 ? [flying('rocket', t, 0.1, [0.1, 1.45, 0], [0.97, -0.06, -0.21])] : []),
    length: 2.4,
  },
  incomingrocket: { f: () => [me('guard'), foe('aim', { w: 'rocket', p: [7, 0, -1] })], ev: [], shots: (t) => [flying('rocket', t, 0.05, [6, 1.5, -0.9], [-0.985, -0.03, 0.13])], length: 1.2 },
  boom: { f: () => [me('ready'), foe('ready', { p: [3.4, 0, -0.6] })], ev: [[0.1, { k: 'boom', p: [3, 0.6, -0.5], r: 2.6, w: id('rocket') }]], length: 2 },
  boomfar: { f: () => [me('ready'), foe('ready', { p: [7, 0, -2] })], ev: [[0.1, { k: 'boom', p: [7, 0.3, -2], r: 2.6, w: id('rocket') }]], length: 2 },
  kettle: {
    f: () => [me('ready'), foe('ready', { p: [4.4, 0, -1] })],
    items: (t) => (t < 1.9 ? [{ id: 9, w: id('kettle'), p: [3.4, 0.14, -0.7], q: [0, 0.4, 0, 0.92], flying: false, fuse: 1.9 - t }] : []),
    ev: [[1.9, { k: 'boom', p: [3.4, 0.2, -0.7], r: 2.9, w: id('kettle') }]],
    length: 3.6,
  },
  sparks: { f: () => [me('ready'), foe('ready')], ev: [[0.1, { k: 'spark', p: [0.2, 0, 0.5], n: [0, 1, 0], w: 8, kind: 'shot' }], [0.3, { k: 'spark', p: [0.9, 0, 0.9], n: [0, 1, 0], w: 2, kind: 'blade' }], [0.5, { k: 'spark', p: [-0.3, 0, -0.5], n: [0, 1, 0], w: 5, kind: 'blunt' }]] },
  throw: {
    f: () => [me('throw', { w: 'fists' }), foe('ready', { p: [4.6, 0, -0.7] })],
    ev: [[0.05, { k: 'throw', p: [-0.5, 1.6, 0], d: [0.98, 0.05, -0.1], f: 1, w: id('axe') }], [0.42, { k: 'stick', p: [4.6, 1.2, -0.7], w: id('axe') }]],
    items: (t) => {
      const s = Math.min(Math.max(0, t - 0.05), 0.37);
      const a = s * WEAPONS.axe.throw.spin;
      return [{ id: 7, w: id('axe'), p: [-0.5 + s * 13.8, 1.6 - s, -s * 1.9], q: qYX(Math.PI / 2, a), flying: t > 0.05 && t < 0.42, fuse: 0 }];
    },
  },

  leap: { f: (t) => [me('leap', { p: [-1.4 + t * 4, 0.3, 0] }), foe('ready')], ev: [[0.05, (v) => ({ k: 'leap', p: [-1.4, 0, 0], f: 1, v: v.t })]] },
  land: { f: () => [me('ready'), foe('ready')], ev: [[0.05, { k: 'land', p: [-D / 2, 0, 0], f: 1, v: 5 }], [0.05, { k: 'land', p: [D / 2, 0, 0], f: 2, v: 9.5 }]] },
  down: { f: () => [me('ready'), foe('down')], ev: [[0.05, { k: 'down', p: [D / 2, 0.1, 0], f: 2 }]] },
  corpse: { f: (t) => [me('ready'), foe('down', { off: ['armL'], alive: false })], ev: [[0.05, { k: 'die', p: [D / 2, 0.4, 0], f: 2, by: 1, w: 2, how: 'cut', head: 0 }]], length: 8 },
  drip: { f: () => [me('ready'), foe('ready', { hurt: 0.8, blood: 22 })], ev: [], length: 5 },
  tea: { f: () => [me('cheer'), foe('ready')], ev: [[0.05, { k: 'tea', p: [-D / 2, 1.2, 0], f: 1 }]], length: 1.8 },
  spawn: { f: () => [me('ready'), foe('ready')], ev: [[0.05, { k: 'spawn', p: [D / 2, 0, 0], f: 2 }]], length: 1.2 },
  pad: { f: () => [me('ready'), foe('ready')], ev: [[0.05, { k: 'pad', p: [0.4, 0, 1], w: 2, set: 'side' }], [0.05, { k: 'pad', p: [0.6, 0, -1.2], w: 3, set: 'power' }], [0.6, { k: 'grab', p: [0.4, 0.4, 1], f: 1, w: 2 }]], length: 1.4 },
  bird: { f: () => [me('ready'), foe('ready')], ev: [[0.5, { k: 'poop', p: [0.3, 2.3, 0.4] }], [0.95, { k: 'splat', p: [0.5, 0, 0.4] }]], birds: (t) => [{ pid: 3, color: 3, hat: 2, p: [0.3, t < 0.1 ? 0.1 : Math.min(2.4, 0.1 + (t - 0.1) * 6), 0.4], yaw: 1, air: t > 0.1, vel: [0.5, 0, 0] }], length: 1.8 },

  dodge: { f: (t) => [me('ready', { p: [-D / 2, 0, -Math.min(1.2, Math.max(0, t - 0.05) * 6.2)] }), foe('slash', { u: 0.5 })], ev: [[0.05, { k: 'dodge', p: [-D / 2, 0, 0], d: [0, 0, -1], f: 1 }]] },
  duck: { f: () => [me('ready'), foe('ready')], ev: [[0.05, { k: 'duck', p: [D / 2, 1, 0], f: 2 }]] },
  heave: { f: (t) => [me('guard'), state(foe(t < 0.5 ? 'windup' : 'slash', { u: 0.5 }), { target: 1 })], ev: [[0.05, { k: 'heave', p: [D / 2, 1, 0], f: 2, w: id('axe') }]] },
  low: { f: (t) => [me('ready'), state(foe('windup'), { low: t > 0.05 })], ev: [] },
  crouch: { f: (t) => [me('ready'), state(foe('leap'), { kick: t > 0.05 })], ev: [] },
  lean: { f: () => [me('ready'), foe('ready')], ev: [[0.05, { k: 'lean', p: [D / 2, 1, 0], f: 2 }]] },
  butt: { f: () => [me('ready', { p: [0.3, 0, 0] }), foe('ready')], ev: [[0.05, butt(0)], [0.5, butt(1)], [1, butt(2)]], length: 2 },
  shave: { f: () => [me('ready'), foe('slash', { u: 0.8 })], ev: [[0.05, { k: 'shave', p: [-D / 2, 1.3, 0], f: 1, by: 2 }]] },
  counter: { f: () => [me('slash', { u: 0.5 }), foe('slash', { u: 0.5 })], ev: [[0.05, { k: 'counter', p: [-0.1, 1.45, 0], d: [-0.8, -0.2, 0.5], f: 1, by: 2 }]] },
  spoton: { f: () => [me('guard'), foe('slash', { u: 0.4 })], ev: [[0.05, { k: 'parry', p: [-0.45, 1.45, 0], d: [-0.6, -0.3, 0.74], f: 1, by: 2, s: 1 }]] },
  winded: { f: () => [me('ready'), foe('ready')], ev: [[0.05, { k: 'winded', p: CHEST, f: 2, by: 1 }]] },
  nerve: { f: (t) => [me('ready'), state(foe('ready'), { nerve: t > 0.05 ? 1 - t / 4 : 0 })], ev: [[0.05, { k: 'nerve', p: [D / 2, 1, 0], f: 2 }]], length: 4 },
  aid: { f: () => [me('ready'), foe('ready')], ev: [[0.05, { k: 'aid', p: [D / 2, 1, 0], f: 2, j: WOUND.GUT, r: 2 }]], length: 2 },
  armour: { f: () => [me('follow'), foe('ready')], ev: [[1, 3], [2, 2], [1, 2]].map(([r, w], i) => [0.05 + i * 0.4, { k: 'armour', p: CHEST, d: ACROSS, f: 2, by: 1, r, w }]), length: 1.5 },
  gear: { f: () => [me('follow'), foe('ready')], ev: [[0.05, { k: 'gear', p: CHEST, d: ACROSS, f: 2, by: 1, r: 1, w: 3 }]] },
  injury: { f: () => [me('follow'), foe('ready')], ev: [WOUND.TENDON_ARM_L, WOUND.BONE_ARM_L, WOUND.GUT].flatMap((j, i) => [[0.05 + i * 0.4, hit('punch', 5)], [0.05 + i * 0.4, { k: 'injury', p: CHEST, f: 2, by: 1, j, r: 1, s: 0 }]]), length: 1.5 },
  gush: { f: () => [state(me('ready'), { gush: 1 }), state(foe('ready', { blood: 60 }), { gush: 1 << 2 | 1 << 4 | 1 << 5 })], ev: [], length: 6 },

  thames: { f: () => [me('ready'), foe('ready', { p: [3, 0, -1] })], ev: [[0.05, { k: 'splash', p: [2.4, 0, -0.4], kind: 'thames' }]], length: 1.6, cam: { p: [-3.6, 3, 1.6], look: [2, 1, -0.4], fov: 50 } },
  road: { f: () => [me('ready'), foe('ready', { p: [3, 0, -1] })], ev: [[0.05, { k: 'splash', p: [2.4, 0, -0.4], kind: 'road' }]], length: 1.8, cam: { p: [-3.6, 3, 1.6], look: [2, 1, -0.4], fov: 50 } },
  train: { f: () => [me('ready'), foe('ready')], ev: [[0.05, hit('train', 200, { d: [0, 0.3, -0.95] })]] },
  hand: { f: () => [me('ready'), foe('ready')], ev: [[0.05, hit('hand', 9, { d: [0.3, 0.3, -0.9], p: [D / 2, 0.4, 0] })]] },
  sign: { f: () => [me('ready'), foe('ready')], ev: [[0.05, hit('sign', 30, { d: [-0.95, 0.2, 0], p: [D / 2, 1.5, 0] })]] },
  fog: { f: () => [me('ready'), foe('ready')], ev: [], t0: 58, length: 8 },
  outside: { f: () => [me('ready', { p: [-5.6, 0, 1] }), foe('ready', { p: [-1.5, 0, 0.4] })], ev: [], t0: 66, length: 6, cam: { p: [-8.2, 2.3, 2.6], look: [-3, 1, 0], fov: 55 } },
  cutter: { f: () => [me('aim', { w: 'trimmer', running: true }), foe('guard')], ev: [0.1, 0.2, 0.3, 0.4].map((t) => [t, { k: 'block', p: [0.62, 1.4, 0], d: ACROSS, f: 2, by: 1, w: id('trimmer'), h: 0 }]) },
  bolt: { f: () => [me('aim', { w: 'musket' }), foe('ready', { p: [1.2, 0, -1.4] })], ev: [shot('musket', 0.05), [0.1, { k: 'spark', p: [1.2, 0, 0.6], n: [0, 1, 0], w: id('musket'), kind: 'shot' }]], length: 3 },
};

/** Three explosions, two limbs off and four guns going at once. */
export const WORST = {
  f: (t) => [
    strike(t % 0.5, { heavy: true, p: [-1.1, 0, 0] }),
    foe('ready', { off: t < 0.1 ? [] : ['head', 'armR'], hurt: 0.9, blood: 20 }),
    ['aim', { id: 3, color: 2, p: [-2, 0, -2.4], yaw: 1.2, w: 'smg', running: true }],
    ['aim', { id: 4, color: 3, p: [3, 0, 2], yaw: -2, w: 'smg', running: true }],
    ['aim', { id: 5, color: 4, p: [3.4, 0, -2.6], yaw: -1, w: 'shotgun' }],
    foe('down', { id: 6, p: [0.4, 0, 1.8], off: ['thighR', 'foreL'], alive: false }),
    ['slash', { id: 7, color: 6, p: [-3, 0, 1], yaw: 1.4, w: 'sword', u: (t * 4) % 1 }],
    ['run', { id: 8, color: 7, p: [1, 0, 3], yaw: 2, w: 'pike' }],
  ],
  ev: [
    [0.1, hit('cut', 60, { h: 1 })],
    [0.1, sever(0, [1.1, 1.54, 0])],
    [0.1, sever(3, [1.1, 1.43, -0.23])],
    [0.1, { k: 'boom', p: [2, 0.4, -1], r: 2.6, w: id('rocket') }],
    [0.12, { k: 'boom', p: [-1, 0.4, 2], r: 2.9, w: id('kettle') }],
    [0.14, { k: 'boom', p: [0, 0.4, -3], r: 2.6, w: id('rocket') }],
    ...Array.from({ length: 14 }, (_, i) => [0.05 + i * 0.085, { k: 'shot', p: [-1.4, 1.4, -2], d: [0.93, 0, 0.36], f: 3, w: id('smg') }]),
    ...Array.from({ length: 14 }, (_, i) => [0.08 + i * 0.085, { k: 'shot', p: [2.5, 1.4, 1.8], d: [-0.9, 0, -0.42], f: 4, w: id('smg') }]),
    ...Array.from({ length: 14 }, (_, i) => [0.12 + i * 0.085, { k: 'spark', p: [i * 0.2 - 1, 0, 1], n: [0, 1, 0], w: id('smg'), kind: 'shot' }]),
    ...Array.from({ length: 8 }, (_, i) => [0.1 + i * 0.12, hit('shot', 9, { d: AT_HIM })]),
    [0.2, { k: 'shot', p: [2.9, 1.4, -2.3], d: [-0.84, 0, 0.54], f: 5, w: id('shotgun') }],
    ...Array.from({ length: 10 }, () => [0.22, { k: 'spark', p: [1, 0, -1], n: [0, 1, 0], w: id('shotgun'), kind: 'shot' }]),
  ],
  shots: (t) => Array.from({ length: 16 }, (_, i) => flying(i % 5 ? 'smg' : 'rocket', (t + i * 0.05) % 0.6, 0, [-2, 1.4, i * 0.2 - 2], [0.95, 0, 0.3], i)),
  items: (t) => [
    { id: 7, w: id('axe'), p: [t * 3, 1.6, 0.5], q: qYX(Math.PI / 2, t * 11), flying: true, fuse: 0 },
    { id: 8, w: id('kettle'), p: [2, 0.14, 1], q: [0, 0, 0, 1], flying: false, fuse: 0.9 },
  ],
  length: 2,
};

/** Turned by `yaw`, tumbling end over end by `pitch`. */
function qYX(yaw, pitch) {
  const [a, b, c, d] = [Math.sin(yaw / 2), Math.cos(yaw / 2), Math.sin(pitch / 2), Math.cos(pitch / 2)];
  return [b * c, a * d, -a * c, b * d];
}

/** Gets a scene ready to be stepped through: `step(stage, t, dt)` plays its events up to time t and draws it. */
export function play(scene, map, fov = null) {
  const start = scene.t0 ?? 5;
  const view = mockView({ map: map === 'studio' ? 'pub' : map, t: start, fighters: [] });
  view.map = map;
  if (map === 'studio') {
    view.pads = [];
    view.tea = [];
  }
  view.me = 1;
  const todo = [...scene.ev].sort((a, b) => a[0] - b[0]);
  const cam = { p: [-D / 2 - 2.3, 1.95, 1.15], look: [D / 2 - 0.2, 1.05, -0.35], fov: 50, ...scene.cam };
  if (fov) cam.fov = +fov;
  return {
    length: scene.length || 1,
    step(stage, t, dt) {
      view.t = start + t;
      view.time += dt;
      view.dt = dt;
      view.ground.at(view.t, dt);
      view.fighters = scene.f(t).map(([pose, o]) => Object.assign(mockFighter(pose, o), o.also, o.alive === false && { alive: false, dead: t }));
      view.shots = (scene.shots?.(t) || []).filter(Boolean);
      view.items = scene.items?.(t) || [];
      view.birds = scene.birds?.(t) || [];
      while (todo.length && todo[0][0] <= t) {
        const e = todo.shift()[1];
        stage.event(typeof e === 'function' ? e(view) : e, view);
      }
      stage.draw(view, cam);
    },
  };
}
