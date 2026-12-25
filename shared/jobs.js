// Work in Camlock: hot doners, trolleys out of the canal, trouble with a price on its head, and murals. What each of them
// asks for, what it pays and when there is something to do again. Plain data and pure functions; streets.js knows where
// everybody stands and whose hands are full.
//
// All of it can be done alone and against others, nothing depends on luck: addresses come in the order of DOORS, trolleys
// sink and strangers turn up by the clock. Somebody who knows the town makes about 50 Ps a minute with any of it, the very
// best twice that, by cutting corners and by never walking anywhere with empty hands: test/streets-economy.test.js.
import { CANAL, DOORS, PARTS_OF_TOWN, PLACES, SUNK, WAYS } from './town.js';
import { cornerAt, metresBetween } from './wander.js';

/** m/s of somebody at a jog with the weapon in the coat (MOVE in fighter.js), for working out what is fair. */
export const JOG = 5.4;
const spot = (key) => PLACES.find((p) => p.key === key).p;

// ------------------------------------------------------------------------------------------------
// Hot doners

/**
 * A bag, an address, and a doner that gets cold. start, slack: seconds, and more than the shortest way, that somebody who knows the
 * town needs; when that is up the doner is half warm and brings `flat` Ps and `metre` more for every metre of the way. cold,
 * hot: share of that for a cold one, and how much more for a hot one. leap, blow, floored: what shakes how much of the warmth out
 * of it. near: this close to the door. lies: seconds a bag on the ground stays good.
 */
export const DONER = { start: 2, slack: 1.12, flat: 4, metre: 0.29, cold: 0.25, hot: 1.5, leap: 0.04, blow: 0.12, floored: 0.3, near: 1.7, lies: 45 };

/** For every address of DOORS: how far it is from the shop on foot, how long that takes, and what it pays when the doner arrives half warm. */
export const ROUTES = DOORS.map((d) => {
  const from = spot('doner');
  const metres = metresBetween(from[0], from[2], d.p[0], d.p[2]);
  return { metres, par: DONER.start + (metres * DONER.slack) / JOG, pay: DONER.flat + metres * DONER.metre };
});

/** secs: how long it has been on its way. */
export const newBag = (door) => ({ key: 'doner', n: door, heat: 1, secs: 0 });

/** Time passes, and the doner gets colder. */
export function cool(bag, dt) {
  bag.secs += dt;
  bag.heat = Math.max(0, bag.heat - dt / (2 * ROUTES[bag.n].par));
}

/** It has been shaken. how much: DONER.leap, blow or floored. */
export function shake(bag, much) {
  bag.heat = Math.max(0, bag.heat - much);
}

// ------------------------------------------------------------------------------------------------
// Trolleys

/**
 * They lie in the canal (SUNK), and Basko pays for every one that comes home, more for those from further away. pace: how fast one gets on
 * with a trolley in front of one. Trolley number k is back in the water every `every` seconds, k times `apart` after the first.
 */
export const TROLLEY = { flat: 9, metre: 0.36, pace: 0.62, every: 240, apart: 30, near: 1.8, lies: 45 };

/** For every trolley: where one gets out of the water with it ([x, z] on the towpath), how far it is from there to the rack, and what it brings. */
export const HAULS = SUNK.map(([x, z]) => {
  const to = spot('rack');
  const bank = WAYS.nodes[cornerAt(x, z, (nx, nz) => nz < CANAL.z0 || nz > CANAL.z1)];
  const metres = Math.hypot(bank[0] - x, bank[1] - z) + metresBetween(bank[0], bank[1], to[0], to[2]);
  return { bank: [bank[0], bank[1]], metres, pay: Math.round(TROLLEY.flat + metres * TROLLEY.metre) };
});

/** When trolley number k was last thrown in, at time t. */
const thrown = (k, t) => Math.floor((t - k * TROLLEY.apart) / TROLLEY.every) * TROLLEY.every + k * TROLLEY.apart;
/** Is it there? taken: when somebody last fetched it, -1 = nobody has yet. */
export const isSunk = (k, taken, t) => taken < 0 || (taken <= t && thrown(k, t) > taken);

export const newTrolley = (k) => ({ key: 'trolley', n: k, heat: 1, secs: 0 });

/** What a bag or a trolley brings at its door just now. */
export function payFor(job) {
  if (job.key === 'trolley') return HAULS[job.n].pay;
  return Math.max(1, Math.round(ROUTES[job.n].pay * (DONER.cold + DONER.hot * job.heat)));
}

// ------------------------------------------------------------------------------------------------
// Trouble: somebody from out of town

/**
 * A new one every `every` seconds, who walks a round with the weapon out until somebody has dealt with them, or until `stays` seconds are over.
 * pay: by level. They go for whoever carries at least `carries` Ps and comes within `sees` metres in front of them, on the road only; they say so first, and
 * begin `warns` seconds later. gives: this far from where they saw them they let them run.
 */
export const TROUBLE = { every: 180, stays: 165, pay: [35, 60, 95, 140], carries: 100, sees: 9, warns: 2.2, gives: 18 };

/** Who comes, in this order: [name, look, skin, level, weapon, armour, round]. What they have on them is worth nothing here: only their price is. */
const STRANGERS = [
  ['Tall Paul', 'hood', 0, 0, 'bat', [0, 0, 0, 1], 'row'],
  ['Two Phones', 'cap', 2, 1, 'machete', [0, 2, 0, 0], 'wharf'],
  ['Loud Craig', 'gaffer', 1, 0, 'umbrella', [0, 1, 0, 0], 'bridge'],
  ['Quiet Neil', 'bally', 0, 2, 'sword', [1, 2, 0, 0], 'yard'],
  ['Cousin Vic', 'bucket', 1, 1, 'pike', [2, 0, 0, 1], 'path'],
  ['Bargain Baz', 'parka', 0, 0, 'machete', [0, 0, 1, 0], 'wharf'],
  ['The Lodger', 'beanie', 1, 2, 'axe', [0, 3, 0, 2], 'row'],
  ['Half Past Four', 'helmet', 0, 3, 'sword', [2, 2, 2, 2], 'bridge'],
];
/** Their rounds, as names of WAYS in town.js, all of them on the road; from the last corner they go back to the first. */
export const BEATS = {
  row: 'r3 r4 r5 r6 r11 r10 r9 r8 r7',
  wharf: 'h2 h3 h4 h7 h16 h8 h12 t7 t6 h5',
  bridge: 'w9 w10 w11 w12 e12 e11 e10 e9',
  yard: 'a11 a13 a14 a13 a11 a12',
  path: 'l5 l6 l7 f4 r6 r5 r4 r3 r2 r13',
};

/** Who number n is. */
export function strangerAt(n) {
  const [name, look, skin, level, weapon, kit, beat] = STRANGERS[n % STRANGERS.length];
  return { n, name, look, skin, level, weapon, kit: [...kit], beat, pay: TROUBLE.pay[level] };
}
export const strangers = STRANGERS.length;

// ------------------------------------------------------------------------------------------------
// Murals

/**
 * secs: that long one stands at a wall with both hands busy. every: so many seconds until a wall brings its crew the next Ps, for as long as
 * somebody of them is about. That is 4 a minute; the wall that goes to whoever has the most of the others brings the same.
 */
export const WALL = { secs: 5, every: 15, near: 1.7 };

/** The walls, in the order of PARTS_OF_TOWN: by whom: null, or { key: of the crew, name: [i, j], color, face, who, hat, skin }. */
export const newWalls = () => PARTS_OF_TOWN.map((a) => ({ key: a.key, how: a.wall.by, by: null }));

/** The crew with the most painted walls gets the one in the market as well. Whoever has it keeps it until somebody has more. */
export function countWalls(walls) {
  const painted = walls.filter((w) => w.how === 'paint' && w.by !== null);
  const held = (key) => painted.filter((w) => w.by.key === key).length;
  for (const w of walls) {
    if (w.how !== 'most') continue;
    let best = w.by !== null && held(w.by.key) > 0 ? painted.findLast((o) => o.by.key === w.by.key) : null;
    for (const o of painted) if (best === null || held(o.by.key) > held(best.by.key)) best = o;
    w.by = best === null ? null : best.by;
  }
}

/** Somebody has painted the wall of part `key`. Returns false if it was theirs already. */
export function paint(walls, key, by) {
  const wall = walls.find((w) => w.key === key && w.how === 'paint');
  if (!wall || (wall.by !== null && wall.by.key === by.key)) return false;
  wall.by = by;
  countWalls(walls);
  return true;
}

/** How many walls bring Ps to this crew. */
export const wallsOf = (walls, key) => walls.filter((w) => w.by !== null && w.by.key === key && w.how !== 'cage').length;
