// How people get about who do not steer themselves: the shortest way along the net of paths in town.js, and what
// somebody who lives in Camlock does all day. Plain data and pure functions: the streets (streets.js) say where
// everybody is, and get back which way to walk.
//
// There is no luck in it: who goes where, and when, follows from the number of the person and the order of their errands.
import { paceOf } from './gait.js';
import { DOORS, PARTS_OF_TOWN, PLACES, WAYS } from './town.js';

/** How fast they go: share of the stick. A stroll, a jog, and somebody who walks about with a weapon out. */
export const PACE = { stroll: 0.5, jog: 1, prowl: 0.45 };
/** How far to push the stick for so many m/s, with the weapon in the coat. */
export function stickFor(v) {
  let low = 0;
  let high = 1;
  for (let i = 0; i < 24; i++) {
    const m = (low + high) / 2;
    if (paceOf(m) < v) low = m;
    else high = m;
  }
  return high;
}
/** turn: this near to a corner they go on to the next one. there: this near to the end they stand. slow, sure: seconds without getting anywhere
 *  until they try a step aside, and until they look for another way. side: how long such a step lasts. */
const WALK = { turn: 0.6, there: 0.4, slow: 0.7, sure: 4, side: 0.55 };

/** Corners of the net by their names, as ROUNDS in town.js and BEATS in jobs.js have them. */
export const cornersOf = (names) => names.split(' ').map((name) => WAYS.names.indexOf(name));

// ------------------------------------------------------------------------------------------------
// The shortest way

/** For every corner that has ever been a goal: which corner comes next on the way there, and how far it still is. */
const TREES = new Map();

/** thin: may it lead over the gates of the lock? Whoever is not watching their feet keeps off them. */
function treeTo(goal, thin) {
  const key = thin ? goal + 1000 : goal;
  const known = TREES.get(key);
  if (known !== undefined) return known;
  const n = WAYS.nodes.length;
  const next = Array.from({ length: n }, () => -1);
  const far = Array.from({ length: n }, () => Infinity);
  const done = Array.from({ length: n }, () => false);
  far[goal] = 0;
  next[goal] = goal;
  for (let k = 0; k < n; k++) {
    let at = -1;
    for (let i = 0; i < n; i++) if (!done[i] && far[i] < Infinity && (at < 0 || far[i] < far[at])) at = i;
    if (at < 0) break;
    done[at] = true;
    for (const e of WAYS.from[at]) {
      const [a, b, metres, narrow] = WAYS.edges[e];
      if (narrow && !thin) continue;
      const o = a === at ? b : a;
      if (far[at] + metres < far[o]) {
        far[o] = far[at] + metres;
        next[o] = at;
      }
    }
  }
  const tree = { next, far };
  TREES.set(key, tree);
  return tree;
}

/** The corner of the net nearest to a point. clear: (x, z) => can one walk straight there? Left out: every one will do. */
export function cornerAt(x, z, clear = null) {
  let best = -1;
  let near = Infinity;
  let any = 0;
  let nearest = Infinity;
  WAYS.nodes.forEach(([nx, nz], i) => {
    const d = Math.hypot(nx - x, nz - z);
    if (d < nearest) {
      nearest = d;
      any = i;
    }
    if (d < near && d < 14 && (clear === null || clear(nx, nz))) {
      near = d;
      best = i;
    }
  });
  return best < 0 ? any : best;
}

/** The corners from one point to another, in order. */
export function wayBetween(from, to, thin = false) {
  const tree = treeTo(to, thin);
  const list = [from];
  let at = from;
  while (at !== to && tree.next[at] >= 0 && list.length < 200) {
    at = tree.next[at];
    list.push(at);
  }
  return list;
}

/** How many metres it is on foot from one place to another, by the paths. */
export function metresBetween(x, z, tx, tz, thin = false) {
  const a = cornerAt(x, z);
  const b = cornerAt(tx, tz);
  const [ax, az] = WAYS.nodes[a];
  const [bx, bz] = WAYS.nodes[b];
  if (a === b) return Math.hypot(tx - x, tz - z);
  return Math.hypot(ax - x, az - z) + treeTo(b, thin).far[a] + Math.hypot(tx - bx, tz - bz);
}

// ------------------------------------------------------------------------------------------------
// Walking there

/**
 * Somebody on their way: { goal: [x, z], corners: numbers in WAYS still to pass, i: the one they are heading for, and what is
 * needed to notice that they are stuck }.
 */
export function setOff(x, z, goal, clear = null) {
  const from = cornerAt(x, z, clear);
  const to = cornerAt(goal[0], goal[1]);
  let corners = wayBetween(from, to);
  // Straight on if that is nearer than going back to the corner first.
  const direct = Math.hypot(goal[0] - x, goal[1] - z);
  const [fx, fz] = WAYS.nodes[from];
  if (corners.length === 1 && direct < Math.hypot(fx - x, fz - z) + Math.hypot(goal[0] - fx, goal[1] - fz)) corners = [];
  return { goal: [goal[0], goal[1]], corners, i: 0, x, z, still: 0, dodge: 0, turns: 0, side: 1, lost: false };
}

/**
 * Which way now? Fills in `out` (a direction no longer than 1) and says whether they are there. others: [[x, z]] of whoever is near,
 * to go round. After a while without getting anywhere `lost` is true: time to set off again from where they are.
 */
export function onward(way, x, z, dt, out, others = []) {
  let tx = way.goal[0];
  let tz = way.goal[1];
  while (way.i < way.corners.length) {
    const [cx, cz] = WAYS.nodes[way.corners[way.i]];
    if (Math.hypot(cx - x, cz - z) > WALK.turn) {
      tx = cx;
      tz = cz;
      break;
    }
    way.i++;
  }
  let dx = tx - x;
  let dz = tz - z;
  const d = Math.hypot(dx, dz);
  out[0] = 0;
  out[1] = 0;
  if (way.i >= way.corners.length && d < WALK.there) return true;
  dx /= d;
  dz /= d;
  // Not getting anywhere? One step to the side, then to the other.
  if (Math.hypot(x - way.x, z - way.z) > 0.35) {
    way.x = x;
    way.z = z;
    way.still = 0;
    way.turns = 0;
  } else way.still += dt;
  if (way.dodge > 0) way.dodge -= dt;
  else if (way.still > WALK.slow) {
    way.still = 0;
    way.dodge = WALK.side;
    way.side = -way.side;
    way.turns++;
    if (way.turns * (WALK.slow + WALK.side) > WALK.sure) way.lost = true;
  }
  if (way.dodge > 0) {
    out[0] = dx * 0.25 - dz * way.side;
    out[1] = dz * 0.25 + dx * way.side;
  } else {
    // Round whoever stands in the way: always to the right, as people do, so that two who meet do not dance.
    let aside = 0;
    for (const [ox, oz] of others) {
      const ahead = (ox - x) * dx + (oz - z) * dz;
      const beside = (oz - z) * dx - (ox - x) * dz;
      if (ahead > 0 && ahead < 1.6 && Math.abs(beside) < 0.75) aside = Math.max(aside, 1 - ahead / 2);
    }
    out[0] = dx - dz * aside;
    out[1] = dz + dx * aside;
  }
  const l = Math.hypot(out[0], out[1]);
  out[0] /= l;
  out[1] /= l;
  return false;
}

// ------------------------------------------------------------------------------------------------
// What people do all day

/** Those who live here and have no counter to stand behind, by their names in cast.js. */
export const RESIDENTS = ['Priya', 'Abdi', 'Kacper', 'Zaynab', 'Adeer Farah', 'Dizzy', 'Biscuits', 'Chantelle', 'Lil Dave', 'Smiley', 'Pigeon Pete'];
/** What each of them is like: [level, weapon, what they are good for in Ps]. Next to nothing in their pockets: robbing neighbours is no trade. */
const LIKE = [
  [1, 'umbrella', 12], [2, 'knife', 14], [0, 'bat', 8], [2, 'umbrella', 15], [2, 'umbrella', 9], [0, 'knife', 8], [1, 'bat', 11], [1, 'knife', 13], [0, 'fists', 7],
  [2, 'machete', 16], [0, 'knife', 6],
];
export const likeOf = (n) => {
  const [level, weapon, cash] = LIKE[n % LIKE.length];
  return { name: RESIDENTS[n % RESIDENTS.length], level, weapon, cash };
};

/**
 * Days: where they go one after the other, and for how many seconds they stay. 'run' = fetch a bag from the doner shop and take it to a
 * door, at a jog. 'paint' = one of the walls gets the colours of their own crew back. The last stop is always the station, and then somebody else comes.
 */
const DAYS = [
  ['cafe 14', 'laces 12', 'board 8', 'run', 'barber 16', 'tube'],
  ['doner 10', 'busk 14', 'paint 5', 'garage 12', 'run', 'kicks 10', 'tube'],
  ['board 7', 'quid 10', 'cafe 16', 'boot 12', 'run', 'tube'],
  ['norf 12', 'gym 18', 'doner 9', 'laces 11', 'board 6', 'tube'],
  ['run', 'cafe 12', 'tools 11', 'run', 'busk 12', 'tube'],
];
/** What Nan does on a day when the shop minds itself: a round to the statue, where she sits down for a while, and over the bridge to the Wharf, because she likes a bargain. */
const NAN = ['statue 40', 'busk 12', 'boot 16', 'cafe 15', 'kicks 8', 'statue 45', 'laces 9', 'boot 12'];
export const NANS = 'Nan';
/** Where one stands to look at the statue. */
const STATUE = [-32, -12.1];

/** The errands of resident number n, starting somewhere in the middle for those who are out already. */
export function dayOf(n, start = 0) {
  const day = DAYS[n % DAYS.length];
  return day.slice(start % (day.length - 1));
}
export const nansDay = () => [...NAN];

/** The crew of those who live here: The Soggy Pigeons. Nobody founded it, it was always there. It wears the colour of the lock. */
export const LOCALS = { key: 7, name: [3, 3], color: 7 };

/** An errand as { what, goal: [x, z], secs, yaw }. door: which address, for a run; for paint which part of town. n: so that two at one counter stand side by side. */
export function errandOf(text, n, door = 0) {
  const [what, secs] = text.split(' ');
  if (what === 'paint') {
    const { stand, yaw } = PARTS_OF_TOWN[door % PARTS_OF_TOWN.length].wall;
    return { what, goal: [stand[0], stand[2]], secs: Number(secs), yaw: yaw + Math.PI };
  }
  if (what === 'run') {
    const to = DOORS[door % DOORS.length];
    return { what, goal: [to.p[0], to.p[2]], secs: 2, yaw: to.yaw };
  }
  if (what === 'statue') return { what, goal: [STATUE[0] + ((n % 3) - 1) * 0.9, STATUE[1]], secs: Number(secs), yaw: Math.PI };
  const place = PLACES.find((p) => p.key === what);
  const side = ((n % 3) - 1) * 0.85;
  // Beside whoever is being served, along the counter.
  return { what, goal: [place.p[0] + Math.cos(place.yaw) * side, place.p[2] - Math.sin(place.yaw) * side], secs: Number(secs || 4), yaw: place.yaw };
}

// ------------------------------------------------------------------------------------------------
// Talking

/**
 * What one can say without typing, and what the hands can say: numbers for `line`. The words are the page's. People have the first ten (SAYINGS), the
 * rest is for those who live here.
 */
export const LINES = { safe: 0, well: 1, follow: 2, leave: 3, swap: 4, trainers: 5, help: 6, sorry: 7, nod: 8, wave: 9, morning: 10, weather: 11, prices: 12, pockets: 13 };
export const SAYINGS = 10;
/** What they say when they stand beside each other and nobody has asked. */
export const SMALL_TALK = [LINES.morning, LINES.weather, LINES.well, LINES.nod, LINES.prices, LINES.trainers, LINES.safe, LINES.wave];
/** What somebody who lives here says back, line by line: [to somebody of their own crew, to anybody else]. */
const BACK = [
  [LINES.nod, LINES.nod], [LINES.safe, LINES.safe], [LINES.safe, LINES.sorry], [LINES.sorry, LINES.sorry], [LINES.leave, LINES.leave], [LINES.safe, LINES.safe],
  [LINES.safe, LINES.sorry], [LINES.safe, LINES.safe], [LINES.nod, LINES.nod], [LINES.wave, LINES.wave],
];
/** hurt: do they need help themselves? */
export const answerTo = (line, mate, hurt) => (hurt && line === LINES.well ? LINES.help : BACK[line][mate ? 0 : 1]);

/** Does somebody who lives here say yes when they are called out? kind: 0 hands, 1 straight, 2 for keeps. Only the best of them would put their life on it. */
export const takesOn = (level, kind) => kind < 2 || level >= 3;
