// The people of Camlock whom nobody plays: passers-by, whoever stands behind a counter, whoever comes to watch at the Cage. Where they are and what they
// are at follows from the clock of the town alone (`whereabouts`), so everybody sees the same people in the same place and nothing of it is ever sent.
//
// Whoever draws them keeps a `newFolk` for each of them and calls `moves` once a frame: that makes them follow their timetable on their own feet, step aside
// for players, look at whoever comes near and hurry off when a weapon is out. All of that is in the picture only: nobody can hurt them, or be stopped by
// them. `poses` then gives the 49 bones that shared/figure.js gives for a fighter. Drawn by client/street/crowd.js, and on Roblox by body.luau.
import { CAGE, PLACES, STALLS, WAYS } from './town.js';
import { HATS, clamp, lerp, smooth, wrapAngle } from './constants.js';
import { armOf, carriage, gazeAt, newArm, newCarriage, poise, weightAt } from './gait.js';
import { AHEAD, BEND, COCK, HIGH, HIPS, HOP, LEFT, LIST, LOOK, NOD, RIGHT, SIDE, STANCE, TILT, TWIST, blend, footing, hangs, newStance, newWalker, puppet, putDown, reaches, settle, walk } from './puppet.js';
import { outfitFrom, packOutfit } from './wear.js';

/** So many seconds, and all of them are where they were and do it again. */
export const DAY = 240;

const HALF = Math.PI / 2;
const [SOUTH, EAST, NORTH, WEST] = [0, HALF, Math.PI, -HALF];

// ------------------------------------------------------------------------------------------------
// Where one stops, and what for

/** [x, z, which way they look, what they do there]. */
export const SPOTS = {
  // The High Street: windows, the bus that never leaves, the wall over the canal
  norf: [-5.6, 24.6, WEST, 'window'], tools: [-5.6, 18.5, WEST, 'window'], trim: [-5.6, 32.6, 0.4 + HALF, 'phone'], cafe: [-5.6, 8.7, WEST, 'window'], news: [-5.6, 2.4, WEST, 'read'],
  wallW: [-5.56, -2.2, WEST, 'wall'], wallE: [5.56, -4.4, EAST, 'wall'], vinyl: [-5.6, -23.6, WEST, 'window'], bus: [5.6, 24.8, WEST, 'wait'], bus2: [5.6, 30.2, WEST, 'wait'],
  quid: [5.6, 19.4, EAST, 'window'], sari: [5.6, 12.4, EAST, 'window'], chippy: [5.6, -23.4, EAST, 'window'], tube: [8.2, 36.1, WEST, 'phone'],
  // Old Stables
  chai: [-20.5, -15.45, SOUTH, 'stall'], phones: [-25.2, -15.45, SOUTH, 'stall'], rugs: [-38.2, -15.45, SOUTH, 'stall'], fruit: [-44.3, -15.45, SOUTH, 'stall'],
  records: [-25.3, -20.55, NORTH, 'stall'], plants: [-44.2, -20.55, NORTH, 'stall'], coats: [-37.5, -20.55, NORTH, 'stall'], fox: [-31.4, -16.35, SOUTH, 'gaze'],
  // By the water, in the yards
  water: [31.5, -7.55, SOUTH, 'gaze'], lock: [-13.2, 1.45, NORTH, 'gaze'], crate: [31.1, -14.4, WEST, 'phone'], seat: [-35.9, 27.34, SOUTH, 'sit'], seat2: [-35.2, 31.18, NORTH, 'sit'],
  steps: [-19.6, 12.4, WEST, 'phone'], row: [24.7, 18.35, SOUTH, 'phone'],
  // Two and two, talking
  talkA: [-5.72, 13.45, 0.12, 'chat'], talkB: [-5.68, 14.33, Math.PI + 0.1, 'chat'],
  gateA: [-9.1, -20.15, -1.9, 'chat'], gateB: [-9.95, -20.4, 1.5, 'chat'], flatA: [-15.4, 20.2, 0.3, 'chat'], flatB: [-15.15, 21.05, 0.3 - Math.PI, 'chat'],
};

// ------------------------------------------------------------------------------------------------
// Who they are

const lookOf = (key) => HATS.findIndex((h) => h.key === key);
const worn = (words) => (words === '' ? null : packOutfit(outfitFrom(words)));
/**
 * way: corners of WAYS one after the other, round and round (! = right through it, not beside it), and @ a spot, with the seconds that they stay there. lane: how far to the left of that line they
 * keep. from: seconds that they are ahead of the clock. walk: 0 to 4, how much they make of it. holds: what they carry.
 */
const passer = (look, skin, color, wears, pace, manner, lane, from, holds, way) => ({ look, hat: lookOf(look), skin, color, wear: worn(wears), pace, walk: manner, lane, from, holds, way });

/** Passers-by, the most important first: a phone shows five of them, an ordinary PC twelve, a good one all. */
export const PASSERS = [
  passer('hoops', 4, 7, 'duvet:main leggings:black bubbles:white hoops:gold', 1.36, 1, 0.1, 0, 'bag', 'w1 w2 w3 @norf:16 w4 w5 w6 w7 w8 @wallW:22 w9 w10 w11 w12 e12 e11 e10 e9 e8 e7 e6 e5 @quid:12 e4 e3 e2 e1'),
  passer('kurta', 3, 3, 'kurta:green jeans:navy flats:white', 1.3, 0, 0.3, 60, '', 'm1 m2 m3 @chai:26 m4 @phones:14 m5 @rugs:16 m6 @fruit:12 m7 n6 n5 n4 n3 n2 n1 m2 m1 w11 w10 w9 t1 s1 m2'),
  passer('hijab', 4, 4, '', 1.28, 0, 0.5, 124, 'bag', 'e1! e2 e3 @bus:30 e4 e5 @sari:14 e6 e7 e8 @wallE:18 e9 e10 e11 e12 w12 @vinyl:14 w11 w10 w9 w8 w7 @news:14 w6 w5 w4 w3 w2 w1'),
  passer('trim', 5, 0, 'cap:black tech:grey techs:grey bubbles:black pouch:black', 1, 3, 0, 0, '', '@gateA:240'),
  passer('beanie', 1, 5, 'beanie:black stormUp:orange cargos:black boots:tan', 1, 2, 0, 7, 'cup', '@gateB:240'),
  passer('trim', 3, 2, 'bucket:cream puffer:black techs:grey bubbles:white', 1.34, 2, 0.5, 124, 'bag', 'w7! w6 w5 w4 w3 w2 w1! e1! e2 e3 e4 e5 e6 e7! w7! w6 w5 w4 w3 w2 w1! e1! e2 e3 e4 e5 e6 e7!'),
  passer('gaffer', 0, 6, 'parka:green jeans:navy boots:tan', 1, 0, 0, 40, 'cup', '@talkA:240'),
  passer('hijab', 3, 7, 'hijab:sky duvet:cream abayaSkirt:navy bubbles:white', 1, 0, 0, 110, 'bag', '@talkB:240'),
  passer('adeer', 5, 1, '', 1.16, 0, 0.1, 30, '', 'w2 w3 w4 @tools:12 w5 w6 @cafe:20 w7 e7 e6 e5 e4 e3 e2 @bus2:34 e1! w1'),
  passer('auntie', 3, 6, '', 1.18, 0, 0.3, 100, 'bag', 'm6 @plants:16 m5 @coats:14 m4 @records:12 m3 m2 s1 s2 s3 m4 @fox:16 m5 s4 s5 s6 m7'),
  passer('hood', 3, 8, 'ballyRolled:black tracktopUp:black trackies:black bubbles:white', 1.42, 4, 0.3, 170, '', 'w5 a1 a2 a3 a4 a5 a6 a7 a15 a13 a11 a12 a9 a2 a1 w5 e5 r1 r2 r3 r7 r3 r2 r1 e5'),
  passer('gaffer', 1, 9, '', 1.24, 0, 0.3, 20, '', 'e7 l5 r13 r2 r3 r4 @row:20 r5 r6 f4 l7 l6 l5'),
  passer('turban', 2, 5, 'turban:orange tech:black techs:black bubbles:white bangle:silver', 1.4, 1, 0.3, 200, '', 'e10 h1 h2 h5 h6 @crate:24 h6 t6 @water:26 t6 t5 e9'),
  passer('hijab', 2, 6, 'hijab:cream duvet:black abayaSkirt:black bubbles:white pouch:black', 1.32, 0, 0.3, 84, '', 'w9 w10 w11 m1 m2 n1 n2 n3 n4 m5 m4 m3 m2 s1 t1'),
  passer('bucket', 0, 2, 'bucket:cream shell:sky shells:sky flats:white chain:gold', 1.38, 4, 0.5, 140, '', 'w14 w13 w12 w11 w10 w9 w8 w7 l1 @lock:26 l1 w7 e7 e8 e9 e10 e11 e12 @chippy:14 e13 e14'),
  passer('thobe', 2, 8, 'kufi:white puffer:black thobeSkirt:white bubbles:white', 1.22, 0, 0.3, 40, '', '@seat:240'),
  passer('nan', 1, 4, '', 1, 0, 0, 90, '', '@seat2:240'),
  passer('hoops', 0, 6, 'velour:pink velours:pink fluffies:tan hoops:gold', 1, 1, 0, 12, 'cup', '@flatA:240'),
  passer('cap', 3, 1, 'cap:black retro:navy whites:white flats:white chain:gold', 1, 2, 0, 0, '', '@flatB:240'),
  passer('parka', 4, 8, '', 1.34, 2, 0.5, 170, '', 'station e1! e2 e3 e4 e5 @sari:8 e6 e7 w7! w6 w5 w4 w3 @norf:10 w2 @trim:18 w1 e1! station @tube:30'),
  passer('cap', 0, 3, 'cap:black bench:navy joggers:grey slides:white snood:black', 1.44, 3, 0.3, 220, '', 'a2 a3 a4 a5 a6 a7 a10 a8 a9 a2 @steps:16 a2 a9 a12 a11 a10 a15 a7 a6 a5 a4 a3'),
  // These three never leave the High Street, so that there is always somebody on it.
  passer('kurta', 2, 4, 'kurta:cream jeans:black flats:white', 1.24, 0, 0.5, 225, '', 'e1! e2 e3 e4 e5 e6 e7 e8! w8! w7 w6 w5 w4 w3 w2 w1! e1! e2 e3 e4 e5 e6 e7! w7! w6 w5 w4 w3 w2 w1!'),
  passer('hoops', 5, 8, 'puffer:burgundy jeans:navy bubbles:white hoops:gold', 1.30, 1, 0.1, 134, 'cup', 'w3 w4 w5 w6 w7! e7! e6 e5 e4 e3 e2 e1! w1! w2 w3 w4 w5 w6 w7 w8! e8! e7 e6 e5 e4 e3 e2 e1! w1! w2'),
  passer('beanie', 4, 0, 'beanie:navy duvet:black joggers:grey bubbles:black', 1.38, 3, 0.5, 35, '', 'w8! w7 w6 w5 w4 w3 w2 w1! e1! e2 e3 e4 e5 e6 e7 e8! w8! w7 w6 w5 w4 w3 w2 w1! e1! e2 e3 e4 e5 e6 e7 e8!'),
];

const keeper = (key, name, look, skin, color, wears, x, z, yaw, manner) => ({ key, name, look, hat: lookOf(look), skin, color, wear: worn(wears), x, z, yaw, manner });
/** What shopkeepers are at when nobody comes, and the colour of their clothes. */
const MANNERS = {
  doner: ['wipe', 1], cafe: ['wipe', 4], tools: ['counter', 6], norf: ['counter', 7], barber: ['snip', 0], quid: ['counter', 2], gym: ['folded', 0], garage: ['pockets', 5], laces: ['stall', 3], vintage: ['stall', 6],
  bally: ['stall', 9], kicks: ['counter', 1], boot: ['chat', 2],
};
/** Those with a shop have it in shared/town.js; the others at the market are here. */
export const KEEPERS = PLACES.filter((p) => p.keeper !== null && MANNERS[p.key] !== undefined)
  // Shaz would stand behind her clothes rail.
  .map((p) => ({ ...keeper(p.key, p.keeper.name, p.keeper.look, p.keeper.skin, MANNERS[p.key][1], '', p.keeper.p[0] + (p.key === 'vintage' ? 0.12 : 0), p.keeper.p[2], p.keeper.yaw, MANNERS[p.key][0]), y: p.keeper.p[1] }))
  .concat([['chai', 'turban', 3, 7, 0], ['phones', 'cap', 5, 0, 0], ['rugs', 'adeer', 5, 8, 0], ['fruit', 'gaffer', 1, 3, 1.75], ['vinyl', 'beanie', 4, 2, 0], ['plants', 'nan', 3, 9, 0]].map(([what, look, skin, color, aside]) => {
    const s = STALLS.find((o) => o.what === what);
    const out = s.face === NORTH ? 1 : -1;
    // The mangoes are piled so high that their man stands beside them.
    return { ...keeper(what, '', look, skin, color, '', s.x + aside, s.z + out * (aside === 0 ? 0.86 : 0.1), s.face, aside === 0 ? 'stall' : 'chat'), y: 0 };
  }));

const PAT = PLACES.find((p) => p.key === 'cage').keeper;
/** Lollipop Pat, with her sign. */
export const REFEREE = { ...keeper('cage', PAT.name, PAT.look, PAT.skin, 2, '', PAT.p[0], PAT.p[2], PAT.yaw, 'sign'), y: 0, holds: 'sign' };

// ------------------------------------------------------------------------------------------------
// Ways: straight pieces and round corners

const ROUND = 0.9; // the most that a corner is cut, along either side

/** A way through these points [x, z, the most that this corner is cut]: pieces { s: where it begins, x, z, yaw, k: how much it bends (1 / radius, to the left) }, and how long it is. closed: round and round. */
export function pathOf(points, closed) {
  const n = points.length;
  const pieces = [];
  const sides = [];
  const count = closed ? n : n - 1;
  for (let i = 0; i < count; i++) {
    const a = points[i];
    const b = points[(i + 1) % n];
    sides.push({ yaw: Math.atan2(b[0] - a[0], b[1] - a[1]), l: Math.sqrt((b[0] - a[0]) * (b[0] - a[0]) + (b[1] - a[1]) * (b[1] - a[1])) });
  }
  // How much each corner takes off the two sides that meet in it.
  const cut = points.map((_, i) => {
    if (!closed && (i === 0 || i === n - 1)) return 0;
    const a = sides[(i + count - 1) % count];
    const b = sides[i % count];
    const turn = Math.abs(wrapAngle(b.yaw - a.yaw));
    return turn < 0.02 || turn > 2.7 ? 0 : Math.min(points[i][2], a.l * 0.46, b.l * 0.46);
  });
  let s = 0;
  for (let i = 0; i < count; i++) {
    const a = points[i];
    const next = (i + 1) % n;
    const { yaw, l } = sides[i];
    const straight = l - cut[i] - cut[next];
    if (straight > 1e-6) {
      pieces.push({ s, x: a[0] + Math.sin(yaw) * cut[i], z: a[1] + Math.cos(yaw) * cut[i], yaw, k: 0 });
      s += straight;
    }
    if (cut[next] > 0) {
      const turn = wrapAngle(sides[next % count].yaw - yaw);
      const r = cut[next] / Math.tan(Math.abs(turn) / 2);
      const b = points[next];
      pieces.push({ s, x: b[0] - Math.sin(yaw) * cut[next], z: b[1] - Math.cos(yaw) * cut[next], yaw, k: (turn > 0 ? 1 : -1) / r });
      s += Math.abs(turn) * r;
    }
  }
  if (pieces.length === 0) pieces.push({ s: 0, x: points[0][0], z: points[0][1], yaw: 0, k: 0 });
  return { pieces, long: s, closed };
}

/** Where one is after s metres of it: fills in x, z and yaw. */
export function along(path, s, out) {
  const { pieces, long } = path;
  let at = path.closed && long > 0 ? s - Math.floor(s / long) * long : clamp(s, 0, long);
  let lo = 0;
  let hi = pieces.length - 1;
  while (lo < hi) {
    const m = Math.floor((lo + hi + 1) / 2);
    if (pieces[m].s <= at) lo = m;
    else hi = m - 1;
  }
  const p = pieces[lo];
  at -= p.s;
  if (p.k === 0) {
    out.x = p.x + Math.sin(p.yaw) * at;
    out.z = p.z + Math.cos(p.yaw) * at;
    out.yaw = p.yaw;
  } else {
    const yaw = p.yaw + p.k * at;
    out.x = p.x - (Math.cos(yaw) - Math.cos(p.yaw)) / p.k;
    out.z = p.z + (Math.sin(yaw) - Math.sin(p.yaw)) / p.k;
    out.yaw = wrapAngle(yaw);
  }
  return out;
}

/** The same line, so many metres further to the left of whoever goes along it. Where they stop (fixed) they stop. */
export function beside(points, fixed, lane) {
  const n = points.length;
  return points.map((p, i) => {
    if (fixed[i] || p[2] < ROUND || n < 3) return p;
    const a = points[(i + n - 1) % n];
    const b = points[(i + 1) % n];
    const u = Math.atan2(p[0] - a[0], p[1] - a[1]);
    const v = Math.atan2(b[0] - p[0], b[1] - p[1]);
    const half = wrapAngle(v - u) / 2;
    const mid = u + half;
    const l = lane / Math.max(0.5, Math.cos(half));
    // The left of somebody who looks along +z is +x.
    return [p[0] + Math.cos(mid) * l, p[1] - Math.sin(mid) * l, p[2]];
  });
}

// ------------------------------------------------------------------------------------------------
// Timetables

export const EASE = 0.85; // seconds to get going, and to come to a stop

const pointOf = (name) => {
  const i = WAYS.names.indexOf(name);
  return [WAYS.nodes[i][0], WAYS.nodes[i][1]];
};

/**
 * What a passer-by does all day: { path, corners: numbers in WAYS, one after the other, legs: [{ t: when it begins, T: how long, s: how far along, l: metres to go, spot: null or where they stand meanwhile, after: which of `corners`
 * comes before that spot }] }. */
function dayOf(p) {
  const points = [];
  const fixed = [];
  const stops = [];
  const corners = [];
  for (const word of p.way.split(' ')) {
    if (word.startsWith('@')) {
      const [key, secs] = word.slice(1).split(':');
      const spot = SPOTS[key];
      stops.push({ i: points.length, spot, secs: Number(secs), after: corners.length - 1 });
      points.push([spot[0], spot[1], 0]);
      fixed.push(true);
    } else {
      const tight = word.endsWith('!');
      const name = tight ? word.slice(0, word.length - 1) : word;
      const [x, z] = pointOf(name);
      corners.push(WAYS.names.indexOf(name));
      points.push([x, z, tight ? 0.25 : ROUND]);
      fixed.push(false);
    }
  }
  const path = pathOf(beside(points, fixed, p.lane), points.length > 1);
  if (points.length === 1) return { path, corners, legs: [{ t: 0, T: DAY, s: 0, l: 0, spot: stops[0].spot, after: -1 }] };
  // Where on the way each stop is: a corner that is fixed is not cut, so somewhere on it one really gets there.
  const at = stops.map((stop) => nearest(path, stop.spot));
  const legs = [];
  let t = 0;
  let still = 0;
  const go = (s, l) => {
    legs.push({ t, T: l / p.pace + EASE, s, l, spot: null });
    t += l / p.pace + EASE;
  };
  if (stops.length === 0) {
    legs.push({ t: 0, T: DAY, s: 0, l: path.long, spot: null, steady: true });
    return { path, corners, legs };
  }
  stops.forEach((stop, i) => {
    const next = i + 1 < stops.length ? at[i + 1] : at[0] + path.long;
    legs.push({ t, T: stop.secs, s: at[i], l: 0, spot: stop.spot, after: (stop.after + corners.length) % corners.length });
    t += stop.secs;
    still += stop.secs;
    go(at[i], next - at[i]);
  });
  // The day has as many seconds as everybody's: what is left over they stand about, what is missing they save there.
  const k = (still + DAY - t) / still;
  t = 0;
  for (const leg of legs) {
    leg.t = t;
    if (leg.spot !== null) leg.T *= k;
    t += leg.T;
  }
  return { path, corners, legs };
}

/** How far along a path the place is that comes nearest to p. */
function nearest(path, p) {
  const out = { x: 0, z: 0, yaw: 0 };
  let best = 0;
  let least = 1e9;
  const steps = Math.ceil(path.long / 0.05);
  for (let i = 0; i < steps; i++) {
    along(path, (i / steps) * path.long, out);
    const d = (out.x - p[0]) * (out.x - p[0]) + (out.z - p[1]) * (out.z - p[1]);
    if (d < least) {
      least = d;
      best = (i / steps) * path.long;
    }
  }
  return best;
}

export const DAYS = PASSERS.map(dayOf);

/** Metres gone after u of T seconds on a leg of l metres: from standing to standing. */
function gone(u, T, l) {
  const v = l / Math.max(0.01, T - EASE);
  if (u < EASE) return (v * u * u) / (2 * EASE);
  if (u > T - EASE) return l - (v * (T - u) * (T - u)) / (2 * EASE);
  return v * (u - EASE / 2);
}

/** What `whereabouts` fills in. s: metres along their way, v: m/s along it, spot: where they stand or null, since: for how long already, left: how much longer. */
export const newPlace = () => ({ x: 0, z: 0, yaw: 0, s: 0, v: 0, spot: null, after: -1, since: 0, left: 0 });

/** Where passer-by n should be at this time of the town's clock. */
export function whereabouts(n, clock, out) {
  const day = DAYS[n];
  const t = clock + PASSERS[n].from;
  const at = t - Math.floor(t / DAY) * DAY;
  let i = day.legs.length - 1;
  while (i > 0 && day.legs[i].t > at) i--;
  const leg = day.legs[i];
  const u = at - leg.t;
  if (leg.spot !== null) {
    along(day.path, leg.s, out);
    out.s = leg.s;
    out.v = 0;
    out.yaw = leg.spot[2];
    out.spot = leg.spot;
    out.after = leg.after;
  } else {
    out.s = leg.s + (leg.steady ? (leg.l * u) / leg.T : gone(u, leg.T, leg.l));
    out.v = leg.steady ? leg.l / leg.T : ((leg.l / Math.max(0.01, leg.T - EASE)) * Math.min(1, u / EASE, (leg.T - u) / EASE));
    along(day.path, out.s, out);
    out.spot = null;
    out.after = -1;
  }
  out.since = u;
  out.left = leg.T - u;
  return out;
}

// ------------------------------------------------------------------------------------------------
// What people do with their hands

/** A number from 0 to below n that looks like chance and is none: from who somebody is and how late it is. */
export const pick = (a, b, n) => {
  const x = (a * 7919 + (b + 1000) * 104729) % 9973;
  return ((x * x + a * 373 + b * 5 + 5000) % 9967) % n;
};
const sway = (t, secs) => Math.sin((t / secs) * Math.PI * 2);

// Phone in front of the chest, screen towards the face; and held up to film.
const PHONE = [[0.05, 1.15, 0.36], [0.55, -0.75, -0.3], [-0.42, 0.72, 0.55], [0.85, 0.3, 0.1]];
const FILM = [[0.13, 1.47, 0.47], [0.65, -0.75, 0.1], [-0.12, 0.98, 0.1], [0.98, 0.14, 0]];
const POCKET = [[0.2, 0.945, 0.055], [0.5, 0.1, -0.85], [-0.33, -0.93, 0.06], [0.05, 0.05, 0.99]];
const DOWN = [-0.12, -0.25, 0.95]; // fingers of a hand that lies on something
const INWARD = [-0.95, 0.05, 0.1];

const W = [0, 0, 0];
const E = [0, 0, 0];
const F = [0, 0, 0];
const T = [0, 0, 0];
const at = (o, a, b, c) => {
  o[0] = a;
  o[1] = b;
  o[2] = c;
  return o;
};

function inPockets(s) {
  for (const arm of [RIGHT, LEFT]) reaches(s, arm, POCKET[0], POCKET[1], POCKET[2], POCKET[3], 1);
  s[BEND] += 0.02;
}
function onCounter(s, t) {
  for (const arm of [RIGHT, LEFT]) reaches(s, arm, at(W, 0.27, 1.0, 0.33), at(E, 0.65, -0.2, -0.7), DOWN, INWARD, 0.6);
  s[BEND] += 0.1 + 0.01 * sway(t, 4.4);
  s[AHEAD] -= 0.03;
}

/**
 * The things people do, each of them a few numbers on top of how they stand. s: the stance to change, t: the time, of their own, u: seconds since they began,
 * id: who. More than one of them can be on at once: whoever sits can look at a phone.
 */
const ACTS = {
  phone(s, t) {
    reaches(s, RIGHT, PHONE[0], PHONE[1], PHONE[2], PHONE[3], 2);
    s[RIGHT + 1] += 0.008 * sway(t, 3.7);
    s[NOD] += 0.42;
    s[LOOK] = s[LOOK] * 0.15 - 0.05;
    s[BEND] += 0.04;
  },
  pockets: (s) => inPockets(s),
  folded(s, t) {
    reaches(s, RIGHT, at(W, -0.055, 1.2, 0.25), at(E, 0.75, -0.6, 0.1), at(F, -0.92, 0.22, 0.12), at(T, 0.2, 0.9, 0.3), 1.2);
    reaches(s, LEFT, at(W, -0.02, 1.15, 0.3), at(E, 0.75, -0.6, 0.15), at(F, -0.94, 0.1, -0.2), at(T, 0.1, 0.95, 0.1), 1.2);
    s[RIGHT + 1] += 0.004 * sway(t, 4);
    s[BEND] -= 0.03;
  },
  // Behind a counter: hands on it.
  counter: (s, t) => onCounter(s, t),
  // And wiping it, in small rounds.
  wipe(s, t) {
    onCounter(s, t);
    const a = (t * 0.9 - Math.floor(t * 0.9)) * Math.PI * 2;
    s[RIGHT] = 0.16 + 0.11 * Math.cos(a);
    s[RIGHT + 2] = 0.37 + 0.05 * Math.sin(a);
    s[TWIST] += 0.05 * Math.cos(a);
    s[NOD] += 0.32;
    s[LOOK] = s[LOOK] * 0.3 - 0.12;
  },
  // At a stall: one hand turns over what lies there. Buyers and sellers do the same.
  stall(s, t, u, id) {
    const n = Math.floor(t / 2.6);
    const k = smooth((t / 2.6 - n) * 2.4);
    const spot = (i) => (pick(id, i, 5) - 2) * 0.09;
    const x = lerp(spot(n - 1), spot(n), k);
    const lift = Math.sin(k * Math.PI) * 0.07 + (pick(id + 5, n, 3) === 0 ? 0.16 * smooth((t / 2.6 - n) * 3 - 1) : 0);
    reaches(s, RIGHT, at(W, 0.12 - x, 1.03 + lift, 0.44), at(E, 0.7, -0.4, -0.5), at(F, -0.2, -0.45, 0.88), at(T, -0.85, 0.4, 0.05), 1.5);
    s[BEND] += 0.13;
    s[AHEAD] -= 0.04;
    s[NOD] += 0.4;
    s[LOOK] = s[LOOK] * 0.2 + x * 0.8;
  },
  // Before a window: a look at this and at that, a hand at the chin.
  window(s, t, u, id) {
    const n = Math.floor(t / 5.2 + id * 0.3);
    if (pick(id, n, 3) === 0) {
      reaches(s, RIGHT, at(W, 0.02, 1.36, 0.24), at(E, 0.5, -0.85, 0.15), at(F, -0.35, 0.9, -0.05), at(T, 0.2, 0.3, -0.9), 2);
      reaches(s, LEFT, at(W, -0.09, 1.13, 0.27), at(E, 0.7, -0.6, -0.1), at(F, -0.9, 0.12, 0.1), at(T, 0.1, 0.95, 0.2), 1.2);
    } else inPockets(s);
    s[NOD] += 0.1 + 0.1 * sway(t, 9);
    s[BEND] += 0.03;
  },
  read(s, t, u, id) {
    inPockets(s);
    s[NOD] += 0.12 + 0.12 * sway(t, 7);
    s[LOOK] = 0.2 * sway(t, 3.1);
    if (pick(id, Math.floor(t / 6), 3) === 0) reaches(s, RIGHT, at(W, 0.1, 1.5, 0.36), at(E, 0.6, -0.7, 0), at(F, -0.1, 0.55, 0.83), at(T, -0.9, 0.3, 0), 1.7);
  },
  // Arms on a wall as high as the belly, and a long look over it.
  wall(s, t) {
    for (const arm of [RIGHT, LEFT]) reaches(s, arm, at(W, 0.1, 1.1, 0.46), at(E, 0.75, -0.55, -0.3), at(F, -0.8, -0.12, 0.55), at(T, -0.1, 0.95, 0.2), 1.1);
    s[LEFT] = 0.13;
    s[LEFT + 2] = 0.42;
    s[BEND] += 0.3;
    s[AHEAD] -= 0.1;
    s[NOD] += 0.16;
    s[TILT] += 0.02 * sway(t, 8);
  },
  gaze(s, t, u, id) {
    inPockets(s);
    s[NOD] += id % 2 === 0 ? 0.12 : -0.16;
  },
  sit(s, t, u, id) {
    s[HIGH] = 0.585;
    s[AHEAD] = -0.34;
    s[SIDE] = 0;
    s[LIST] = 0;
    s[HIPS] = 0;
    s[TWIST] = 0;
    s[BEND] = 0.1 + 0.012 * sway(t, 4.1);
    s[TILT] = 0.02;
    for (const arm of [RIGHT, LEFT]) reaches(s, arm, at(W, 0.13, 0.74, 0.0), at(E, 0.75, -0.1, -0.6), at(F, -0.25, -0.35, 0.9), INWARD, 1.1);
    if (pick(id, Math.floor(t / 13), 3) === 0) {
      reaches(s, RIGHT, at(W, 0.0, 1.0, 0.06), at(E, 0.7, -0.7, -0.1), PHONE[2], PHONE[3], 2);
      s[NOD] += 0.44;
    }
  },
  // Two who talk: one says something with the hands, the other listens and nods.
  chat(s, t, u, id) {
    const turn = Math.floor(t / 5.5);
    const mine = (turn + id) % 2 === 0;
    const k = t / 5.5 - turn;
    const on = mine ? smooth(k * 6) * smooth((1 - k) * 6) : 0;
    const how = pick(id, turn, 3);
    const beat = sway(t, 1.15) * on;
    if (how > 0 || !mine) inPockets(s);
    if (on > 0) {
      const w = at(W, 0.2 + 0.05 * beat, 1.12 + 0.09 * on + 0.045 * beat, 0.32);
      reaches(s, how === 1 ? LEFT : RIGHT, w, at(E, 0.6, -0.8, -0.1), at(F, 0.05, 0.35, 0.93), at(T, 0.45, 0.85, -0.25), 1);
      if (how === 0) reaches(s, LEFT, at(W, 0.2 + 0.05 * beat, 1.1 + 0.09 * on - 0.03 * beat, 0.3), at(E, 0.6, -0.8, -0.1), at(F, 0.05, 0.35, 0.93), at(T, 0.45, 0.85, -0.25), 1);
    }
    s[NOD] += mine ? 0.03 + 0.03 * beat : 0.05 + 0.07 * Math.max(0, sway(t, 1.9));
    s[COCK] += mine ? 0.05 * beat : 0.06;
    s[LOOK] = s[LOOK] * 0.35;
  },
  cup(s, t, u, id) {
    const sips = pick(id, Math.floor(t / 7), 2) === 0 ? smooth((t / 7 - Math.floor(t / 7)) * 5) * smooth((0.55 - (t / 7 - Math.floor(t / 7))) * 6) : 0;
    reaches(s, RIGHT, at(W, 0.12 - 0.06 * sips, 1.1 + 0.33 * sips, 0.31 - 0.05 * sips), at(E, 0.6, -0.8, -0.1), at(F, -0.7, 0.15 + 0.2 * sips, 0.7), at(T, 0.1, 0.95, 0.15), 2);
    s[NOD] -= 0.1 * sips;
  },
  wave(s, t) {
    reaches(s, RIGHT, at(W, 0.36 + 0.07 * sway(t, 0.62), 1.6, 0.16), at(E, 0.85, -0.5, -0.2), at(F, 0.3 * sway(t, 0.62), 0.95, 0.1), at(T, -0.95, 0.1, 0), 0.4);
  },
  // Whatever they have in the hand goes over the counter.
  serve(s, t, u) {
    const k = smooth(u * 2.2) * smooth((1.7 - u) * 2.2);
    reaches(s, RIGHT, at(W, 0.16 - 0.06 * k, 1.06 + 0.1 * k, 0.3 + 0.22 * k), at(E, 0.6, -0.7, -0.3), at(F, -0.05, 0.05, 1), at(T, 0.55, 0.8, 0), 1.6);
    s[BEND] += 0.12 * k;
  },
  // Scissors and comb round a head that sits in front of them.
  snip(s, t) {
    const a = sway(t, 6.3);
    reaches(s, RIGHT, at(W, 0.08 + 0.1 * a, 1.34 + 0.04 * sway(t, 1.9), 0.42), at(E, 0.85, -0.45, -0.2), at(F, -0.5, 0.15, 0.85), at(T, 0, 0.95, 0.2), 1.8 + 0.4 * sway(t, 0.35));
    reaches(s, LEFT, at(W, 0.16 - 0.06 * a, 1.36, 0.4), at(E, 0.85, -0.45, -0.2), at(F, -0.7, -0.1, 0.7), at(T, 0, 0.95, 0.2), 1.6);
    s[NOD] += 0.3;
    s[LOOK] *= 0.3;
    s[TWIST] += 0.08 * a;
  },
  afraid(s, t) {
    for (const arm of [RIGHT, LEFT]) reaches(s, arm, at(W, 0.25, 1.42 + 0.012 * sway(t, 0.4), 0.27), at(E, 0.7, -0.7, 0), at(F, 0.1, 0.96, 0.05), at(T, -0.96, 0.1, 0.1), 0.3);
    s[BEND] -= 0.1;
    s[AHEAD] -= 0.05;
  },
  // ---------------------------------------------------------------- at the Cage
  // Fingers in the wire of the fence.
  fence(s, t) {
    for (const arm of [RIGHT, LEFT]) reaches(s, arm, at(W, 0.24, 1.34, 0.37), at(E, 0.7, -0.7, -0.1), at(F, -0.05, 0.93, 0.35), at(T, -0.95, 0.05, 0.05), 1.7);
    s[LEFT + 1] -= 0.09;
    s[BEND] += 0.1 + 0.01 * sway(t, 3.3);
  },
  film(s, t) {
    reaches(s, RIGHT, FILM[0], FILM[1], FILM[2], FILM[3], 2);
    s[RIGHT] += 0.012 * sway(t, 2.7);
    s[RIGHT + 1] += 0.01 * sway(t, 1.9);
    s[LOOK] *= 0.6;
  },
  clap(s, t) {
    const open = 0.5 + 0.5 * Math.cos(t * Math.PI * 2 * 3.1);
    for (const arm of [RIGHT, LEFT]) reaches(s, arm, at(W, 0.035 + 0.11 * open, 1.27, 0.35), at(E, 0.75, -0.65, 0), at(F, -0.12, 0.7, 0.65), at(T, 0, 0.55, -0.8), 0.3);
  },
  // Both arms up, and off the ground.
  cheer(s, t, u) {
    const v = u * 1.75 - Math.floor(u * 1.75);
    const jump = u < 1.7 ? Math.max(0, 4 * v * (1 - v) - 0.25) / 0.75 : 0;
    for (const arm of [RIGHT, LEFT]) reaches(s, arm, at(W, 0.3 + 0.03 * sway(t, 0.5), 1.88 + 0.08 * jump, 0.12), at(E, 0.9, -0.2, 0.1), at(F, -0.1, 0.98, 0.1), at(T, -0.8, 0, -0.5), 3);
    s[HOP] = 0.17 * jump;
    s[HIGH] -= u < 1.7 ? 0.07 * (1 - jump) : 0;
    s[NOD] -= 0.12;
    s[BEND] -= 0.05;
  },
  // Hands at the head: did you see that?
  ohh(s, t) {
    for (const arm of [RIGHT, LEFT]) reaches(s, arm, at(W, 0.235, 1.71, 0.07), at(E, 0.95, -0.1, 0.25), at(F, -0.55, 0.8, 0.1), at(T, 0.05, -0.2, -0.95), 0.8);
    s[BEND] -= 0.07 + 0.01 * sway(t, 1);
    s[NOD] -= 0.05;
  },
  // One cannot look at that.
  turnaway(s) {
    reaches(s, RIGHT, at(W, 0.05, 1.47, 0.23), at(E, 0.6, -0.8, 0.1), at(F, -0.4, 0.85, -0.2), at(T, 0.6, 0.4, -0.6), 0.8);
    s[TWIST] += 0.35;
    s[LOOK] = 0.95;
    s[NOD] += 0.3;
    s[BEND] += 0.08;
  },
  // Pat: the sign stands beside her like a halberd,
  sign(s, t) {
    reaches(s, RIGHT, at(W, 0.33, 1.13, 0.2), at(E, 0.75, -0.55, -0.4), at(F, -0.55, 0, 0.83), at(T, 0, 1, 0.02), 3);
    reaches(s, LEFT, POCKET[0], POCKET[1], POCKET[2], POCKET[3], 1);
    s[RIGHT + 1] += 0.003 * sway(t, 4);
  },
  // goes up, so that everybody sees it: nobody moves,
  stop(s, t) {
    reaches(s, RIGHT, at(W, 0.2, 1.62, 0.34), at(E, 0.8, -0.6, -0.1), at(F, -0.5, 0.1, 0.86), at(T, 0, 1, 0.1 + 0.03 * sway(t, 0.9)), 3);
    reaches(s, LEFT, at(W, 0.2, 1.42, 0.47), at(E, 0.7, -0.7, 0), at(F, 0, 0.98, 0.1), at(T, -0.95, 0, 0), 0.2);
  },
  // comes down with the whistle,
  begin(s, t, u) {
    const k = smooth(u * 3.4);
    reaches(s, RIGHT, at(W, 0.24, 1.62 - 0.42 * k, 0.34 + 0.14 * k), at(E, 0.8, -0.6, -0.1), at(F, -0.5, 0.1 - 0.7 * k, 0.86 - 0.5 * k), at(T, 0, 1 - 0.75 * k, 0.1 + 0.9 * k), 3);
    reaches(s, LEFT, at(W, 0.02, 1.52, 0.23), at(E, 0.6, -0.8, 0.1), at(F, -0.5, 0.65, -0.4), at(T, 0.3, 0.6, -0.5), 2.6);
    s[BEND] += 0.1 * k;
  },
  // and waves from side to side when it is over.
  over(s, t) {
    const a = 0.55 * sway(t, 1.6);
    reaches(s, RIGHT, at(W, 0.18 + 0.12 * a, 1.6, 0.3), at(E, 0.8, -0.6, -0.1), at(F, -0.5, 0.1, 0.86), at(T, a, 1, 0.05), 3);
    reaches(s, LEFT, at(W, 0.34, 1.62, 0.16), at(E, 0.85, -0.5, -0.2), at(F, 0.1, 0.95, 0.1), at(T, -0.95, 0.1, 0), 0.3);
  },
};
/** Which of them can be done on one's way. */
const GOES = ['phone', 'cup', 'pockets'];

/** What somebody who has nothing better to do does with themselves for the next few seconds. */
function idles(id, t, holds) {
  const n = pick(id, Math.floor(t / 9 + id * 0.37), 6);
  if (holds === 'cup') return 'cup';
  return n < 2 ? 'phone' : n < 5 ? 'pockets' : 'folded';
}

// ------------------------------------------------------------------------------------------------
// One of them, from frame to frame

const FEAR = 9; // metres from which a weapon is too near
const NOTICE = 3.6; // and from which one looks at whoever comes
const ROOM = 0.72; // between the middles of two people who pass each other
const ASIDE = 0.95; // as far as this they leave their way for somebody
const FLED = 26; // and as far as this they run from a weapon

/**
 * Somebody whom nobody plays. who: one of PASSERS, KEEPERS or REFEREE, n: the number in PASSERS or -1, id: a number that nobody else has, players included. Then what is to be known about them:
 * walker (where they are), act, hand: what is in the right one now, and carry: in the left.
 */
export const newFolk = (who, n, id) => ({
  who, n, id, walker: newWalker(), place: newPlace(), goal: null, // goal: somewhere else to be than the timetable says, see `sends`
  day: null, gap: 0, v: 0, ax: 0, az: 0, halt: false, way: -1, fear: 0, act: '', since: 0, k: 1, look: 0, nod: 0, near: -1, met: -1, greets: 0, hand: '', carry: who.holds === 'bag' ? 'bag' : '',
  from: newStance(), stance: newStance(), feet: new Float64Array(10),
});

const BODY = newCarriage();
const ARM = newArm();
const SPOT = { x: 0, z: 0, yaw: 0 };
const WANT = newStance();

/** Moves v towards `to` by at most `most`. */
const nears = (v, to, most) => (v < to ? Math.min(to, v + most) : Math.max(to, v - most));

/** The weapon or the fight that frightens them: who of `others` it is, or null. */
function threat(x, z, others) {
  let best = null;
  let least = FEAR * FEAR;
  for (const o of others) {
    if (!o.armed) continue;
    const d = (o.x - x) * (o.x - x) + (o.z - z) * (o.z - z);
    if (d < least) {
      least = d;
      best = o;
    }
  }
  return best;
}

/** Where one can step aside to: nowhere, or into one of eight directions. */
const STEPS = [0, 0, 0, 1, 0.7071, 0.7071, 1, 0, 0.7071, -0.7071, 0, -1, -0.7071, -0.7071, -1, 0, -0.7071, 0.7071];
const WORTH = new Float64Array(STEPS.length); // what each of them is worth, first while walking on, then while stopping
const FORESEES = 1.3; // seconds
const STEP = 0.6; // metres

/** One step aside for whoever strolls past, a jump for whoever runs. uu: the square of how fast they come. */
const hurry = (uu) => Math.min(2.3, 0.75 + Math.sqrt(uu) * 0.3);

/**
 * How near anybody will come to o in the next moment, at most ROOM: standing at (x, z), going on with (vx, vz), and stepping aside with (sx, sz) for the first `until`
 * seconds of it. What is nearer than a fifth of a second is over before anybody can move, so that does not count.
 */
function clearance(o, x, z, vx, vz, sx, sz, until, others) {
  let least = ROOM * ROOM;
  for (const f of others) {
    if (f.id === o.id) continue;
    let rx = x - f.x;
    let rz = z - f.z;
    if (rx * rx + rz * rz > 49) continue;
    let ux = vx + sx - f.vx;
    let uz = vz + sz - f.vz;
    for (let leg = 0; leg < 2; leg++) {
      const long = leg === 0 ? until : FORESEES - until;
      const uu = ux * ux + uz * uz;
      const t = clamp(uu < 1e-4 ? 0 : -(rx * ux + rz * uz) / uu, leg === 0 ? Math.min(0.2, until) : 0, long);
      const cx = rx + ux * t;
      const cz = rz + uz * t;
      least = Math.min(least, cx * cx + cz * cz);
      rx += ux * long;
      rz += uz * long;
      ux -= sx;
      uz -= sz;
    }
  }
  return Math.sqrt(least);
}

/**
 * Whoever is about to walk into them, or stands where they stand: they go aside, in the picture only. free(x, z, fromx, fromz): can one get there and
 * stand there?
 * They try out in their head to go on, to stop (o.halt) and to step aside, and do that in which nobody comes near them. o.way: what they are doing already.
 */
function givesWay(o, x, z, vx, vz, others, free, dt) {
  const bx = x + o.ax;
  const bz = z + o.az;
  const off = Math.sqrt(o.ax * o.ax + o.az * o.az);
  // The normal thing: back to where they belong.
  const back = off > 1e-4 ? 0.55 / off : 0;
  if (clearance(o, bx, bz, vx, vz, -o.ax * back, -o.az * back, Math.max(0.2, Math.min(FORESEES, off / 0.55)), others) >= ROOM - 0.02) {
    o.way = -1;
    if (off === 0) return;
    const near = Math.min(1, 0.3 / off);
    // Unless a post is in the way: then a few steps further on.
    if (!free(bx - o.ax * near, bz - o.az * near, bx, bz) && free(bx, bz, bx, bz)) return;
    const k = Math.min(1, back * dt);
    o.ax -= o.ax * k;
    o.az -= o.az * k;
    return;
  }
  let quick = 0;
  for (const f of others) {
    if (f.id === o.id || (f.x - bx) * (f.x - bx) + (f.z - bz) * (f.z - bz) > 36) continue;
    quick = Math.max(quick, (vx - f.vx) * (vx - f.vx) + (vz - f.vz) * (vz - f.vz));
  }
  const fast = hurry(quick);
  const n = STEPS.length / 2;
  const goes = vx * vx + vz * vz > 0.02;
  for (let i = 0; i < 2 * n; i++) {
    WORTH[i] = -1;
    const stops = i >= n;
    if (stops && !goes) continue;
    const ex = STEPS[(i % n) * 2];
    const ez = STEPS[(i % n) * 2 + 1];
    const moves = i % n !== 0;
    const tx = o.ax + ex * 0.15;
    const tz = o.az + ez * 0.15;
    const to = Math.sqrt(tx * tx + tz * tz);
    if (moves && to > ASIDE && to > off) continue; // too far from their way
    WORTH[i] = clearance(o, bx, bz, stops ? 0 : vx, stops ? 0 : vz, ex * fast, ez * fast, STEP / fast, others)
      - (moves ? 0.04 + to * 0.03 : 0) - (stops ? 0.05 : 0) + (i === o.way ? 0.06 : 0);
  }
  for (let tries = 0; tries < 5; tries++) {
    let best = 0;
    for (let i = 1; i < 2 * n; i++) if (WORTH[i] > WORTH[best]) best = i;
    const ex = STEPS[(best % n) * 2];
    const ez = STEPS[(best % n) * 2 + 1];
    const on = best >= n ? 0 : 0.25; // where their own way takes them meanwhile
    const there = best % n !== 0;
    if (((there || (off > 0.05 && best < n)) && !free(bx + ex * 0.15 + vx * on, bz + ez * 0.15 + vz * on, bx, bz)) || (there && !free(bx + ex * 0.35, bz + ez * 0.35, bx, bz))) {
      WORTH[best] = -1; // a wall there
      continue;
    }
    o.way = best;
    o.halt = best >= n;
    const go = Math.min(0.3, fast * dt); // whoever is far away is only worked out every now and then: no further than has been looked at
    o.ax += ex * go;
    o.az += ez * go;
    return;
  }
  o.way = -1;
}

/**
 * Sends them somewhere: { path, t: when they leave, pace, spot: [x, z, yaw, act] when they are there, brakes: { t, x, z, yaw, v: how they were walking when they heard of it } or
 * null, home: true = at the end of it the timetable goes on, flows: without stopping }, or null: back to the timetable at once.
 */
export function sends(o, goal) {
  o.goal = goal;
}

/** Where they are to be now: by their timetable, by where they were sent, or, behind a counter, where they always are. */
export function placeOf(o, clock) {
  const p = o.place;
  const { goal, who } = o;
  if (goal !== null) {
    const u = clock - goal.t;
    const { long } = goal.path;
    const flows = goal.home && goal.flows;
    const T = long / goal.pace + (flows ? EASE / 2 : EASE);
    if (u < 0 && goal.brakes !== null) {
      // From a walk to a stand.
      const b = goal.brakes;
      const k = Math.min(clock - b.t, 0.7);
      const l = b.v * (k - (k * k) / 1.4);
      p.x = b.x + Math.sin(b.yaw) * l;
      p.z = b.z + Math.cos(b.yaw) * l;
      p.yaw = b.yaw;
      p.s = 0;
      p.v = b.v * (1 - k / 0.7);
      p.spot = null;
      p.since = k;
      p.left = -u;
      return p;
    }
    if (u < T) {
      const v = goal.pace;
      p.s = u <= 0 ? 0 : flows ? (u < EASE ? (v * u * u) / (2 * EASE) : v * (u - EASE / 2)) : gone(u, T, long);
      p.v = u <= 0 ? 0 : v * Math.min(1, u / EASE, flows ? 1 : (T - u) / EASE);
      along(goal.path, Math.min(p.s, long), p);
      p.spot = null;
      p.since = Math.max(0, u);
      p.left = T - u;
      return p;
    }
    if (!goal.home) {
      p.s = long;
      p.v = 0;
      p.x = goal.spot[0];
      p.z = goal.spot[1];
      p.yaw = goal.spot[2];
      p.spot = goal.spot;
      p.since = u - T;
      p.left = 1e9;
      return p;
    }
    o.goal = null;
  }
  if (o.n >= 0) return whereabouts(o.n, clock, p);
  p.x = who.x;
  p.z = who.z;
  p.yaw = who.yaw;
  p.v = 0;
  p.spot = null;
  p.since = clock;
  p.left = 1e9;
  return p;
}

/**
 * One frame. others: the people who are played, [{ id, x, z, h: how high their eyes are, vx, vz, armed: a weapon in the hand or fighting, name: has the street given
 * them one? }]; sees: { act: '' or what to do now, x, z, h: where there is something to see, or watch: false, yaw: which way somebody behind a counter turns for that }; floor(x, z), free(x, z): see `walk` and `givesWay`.
 */
export function moves(o, dt, clock, others, sees, floor, free) {
  const w = o.walker;
  const p = placeOf(o, clock);
  const own = clock + o.id * 1.7;
  const { who } = o;
  const keeps = o.n < 0 && o.goal === null; // behind a counter
  const day = o.goal !== null ? o.goal.path : keeps ? null : DAYS[o.n].path;
  if (o.gap !== 0 && day !== o.day) {
    // Off on another path, and not where they should be: they make that up on the way.
    o.ax = w.x - p.x;
    o.az = w.z - p.z;
    o.gap = 0;
  }
  o.day = day;
  if (w.fresh || dt > 1) {
    o.gap = 0;
    o.v = p.v;
    o.ax = 0;
    o.az = 0;
    putDown(w, p.x, p.z, p.yaw, floor);
    o.k = 1;
    o.act = '';
  }

  // Is there something to run from?
  const danger = threat(w.x, w.z, others);
  o.fear = nears(o.fear, danger !== null ? 1 : 0, dt * (danger !== null ? 4 : 0.45));
  let x = p.x;
  let z = p.z;
  let yaw = keeps && sees !== null && sees.watch ? sees.yaw : p.yaw;
  let walks = p.v > 0.1;
  if (!keeps) {
    let want = p.v;
    if (danger !== null) {
      // Along their way, to the side that leads away from it. That way there is never a wall in front of them.
      along(day, p.s + o.gap, SPOT);
      const away = (w.x - danger.x) * Math.sin(SPOT.yaw) + (w.z - danger.z) * Math.cos(SPOT.yaw);
      want = (away > 0 || (away > -1.5 && o.v > 0.5) ? 1 : -1) * 3.3;
      if (!day.closed && (p.s + o.gap >= day.long || p.s + o.gap <= 0)) want = 0;
    } else if (o.gap !== 0) want = p.v - clamp(o.gap * 0.7, -0.75, p.v > 0.4 ? 0.75 : 1.25);
    if (o.halt) want = 0; // after you
    if (o.gap !== 0 || danger !== null || o.halt) {
      o.v = nears(o.v, want, dt * (o.halt ? 7 : 3.6));
      o.gap = clamp(o.gap + (o.v - p.v) * dt, -FLED, FLED);
      if (Math.abs(o.gap) === FLED) o.v = p.v; // no further than that
      if (danger === null && Math.abs(o.gap) < 0.02 && Math.abs(o.v - p.v) < 0.06) o.gap = 0;
    } else o.v = p.v;
    if (o.gap !== 0) {
      along(day, p.s + o.gap, SPOT);
      x = SPOT.x;
      z = SPOT.z;
      if (Math.abs(o.v) > 0.12) yaw = o.v < 0 ? wrapAngle(SPOT.yaw + Math.PI) : SPOT.yaw;
      else if (Math.abs(o.gap) > 0.4) yaw = w.yaw;
      walks = Math.abs(o.v) > 0.12;
    }
    o.halt = false;
    if (o.ax !== 0 || o.az !== 0 || others.length > 0) {
      const v = walks ? (o.gap !== 0 ? o.v : p.v) : 0;
      const to = o.gap !== 0 ? SPOT.yaw : p.yaw;
      givesWay(o, x, z, Math.sin(to) * v, Math.cos(to) * v, others, free, dt);
      x += o.ax;
      z += o.az;
    }
  }
  if (Math.abs(x - w.x) + Math.abs(z - w.z) > 2.5) putDown(w, x, z, yaw, floor); // the clock has jumped
  walk(w, dt, x, z, yaw, floor, walks ? 9 : 4.2);

  // Whom do they look at?
  let seen = null;
  let least = NOTICE;
  for (const f of others) {
    if (f.id === o.id) continue;
    const dx = f.x - w.x;
    const dz = f.z - w.z;
    const d = Math.sqrt(dx * dx + dz * dz);
    if (d > least || Math.abs(wrapAngle(Math.atan2(dx, dz) - w.yaw)) > 1.9) continue;
    least = d;
    seen = f;
  }
  if (danger !== null && !walks) seen = danger;
  if (seen !== null && seen.id !== o.near) {
    // A face with a name in this town: up goes the hand.
    if (seen.name && o.met !== seen.id && !walks && danger === null) {
      o.greets = 1.5;
      o.met = seen.id;
    }
    o.near = seen.id;
  } else if (seen === null) o.near = -1;
  o.greets = Math.max(0, o.greets - dt);

  // What are they at?
  let act = '';
  const spot = p.spot !== null && Math.abs(o.gap) < 0.35 ? p.spot[3] : '';
  const watch = sees !== null && sees.watch && spot === 'watch';
  if (danger !== null) act = walks ? '' : 'afraid';
  else if (watch) act = sees.act;
  else if (o.greets > 0) act = 'wave';
  else if (keeps) act = sees !== null && sees.act !== '' ? sees.act : seen !== null && (who.manner === 'wipe' || who.manner === 'stall') ? 'counter' : who.manner;
  else if (spot === 'wait' || spot === 'watch') act = idles(o.id, own, who.holds);
  else if (spot === 'chat') act = who.holds === 'cup' ? 'cup' : 'chat';
  else if (spot !== '') act = spot;
  else if (who.holds === 'cup') act = 'cup';
  else if (walks && who.walk < 3 && pick(o.id, Math.floor(own / 14), 4) === 0) act = 'phone';
  if (act !== o.act) {
    for (let i = 0; i < STANCE; i++) o.from[i] = o.stance[i];
    o.k = o.act === '' && o.since === 0 ? 1 : 0;
    o.act = act;
    o.since = 0;
  }
  o.since += dt;
  // cheers come at once, a phone comes out of the pocket slowly
  o.k = Math.min(1, o.k + dt / (act === 'cheer' || act === 'ohh' || act === 'begin' || act === 'afraid' ? 0.26 : 0.55));
  o.hand = act === 'phone' || act === 'film' ? 'phone' : who.holds === 'cup' || who.holds === 'sign' ? who.holds : act === 'sit' && pick(o.id, Math.floor(own / 13), 3) === 0 ? 'phone' : '';

  // How they hold themselves.
  const s = WANT;
  const go = w.go;
  const still = 1 - go;
  carriage(BODY, w.phase, w.v, go, who.walk ?? 0);
  poise(BODY, weightAt(o.id, clock) * (act === 'fence' || act === 'wall' || act === 'counter' ? 0.4 : 1), still, own, who.walk ?? 0);
  s[HIGH] = BODY.high;
  s[SIDE] = BODY.side;
  s[AHEAD] = 0;
  s[HIPS] = BODY.hips;
  s[LIST] = BODY.list;
  s[TWIST] = BODY.twist;
  s[TILT] = BODY.tilt;
  s[BEND] = BODY.bend + o.fear * go * 0.1;
  s[COCK] = 0;
  s[HOP] = 0;
  s[LOOK] = still > 0.5 ? gazeAt(o.id, clock) * 0.8 : gazeAt(o.id, clock) * 0.25;
  s[NOD] = 0.03;
  const twist = BODY.twist * 0.6;
  const idle = Math.sin(own * 1.5) * still;
  hangs(s, RIGHT, armOf(ARM, w.phase, w.v, go, who.walk ?? 0, true, idle), twist);
  hangs(s, LEFT, armOf(ARM, (w.phase + 0.5) % 1, w.v, go, who.walk ?? 0, false, -idle), twist);
  if (o.carry === 'bag') {
    // A full bag pulls the arm straight and leaves it little swing.
    s[LEFT] = s[LEFT] * 0.5 + 0.06;
    s[LEFT + 1] = lerp(s[LEFT + 1], -0.52, 0.8);
    s[LEFT + 2] *= 0.35;
    s[LEFT + 13] = 3;
    s[TILT] -= 0.035;
  }
  if (act !== '' && (go < 0.6 || GOES.includes(act))) {
    ACTS[act](s, own, o.since, o.id);
    if (o.carry === 'bag' && act !== 'sit') {
      hangs(s, LEFT, armOf(ARM, 0, 0, 0, 0, false, 0), 0);
      s[LEFT] = 0.1;
      s[LEFT + 1] = -0.52;
      s[LEFT + 13] = 3;
    }
  }

  // The head: at whoever is there, or at what there is to see.
  const mark = watch || (keeps && sees !== null && sees.watch) ? sees : seen;
  let look = s[LOOK];
  let nod = s[NOD];
  if (mark !== null && act !== 'turnaway' && !(act === 'phone' && mark === seen)) {
    const dx = mark.x - w.x;
    const dz = mark.z - w.z;
    look = clamp(wrapAngle(Math.atan2(dx, dz) - w.yaw), -1.15, 1.15);
    nod = clamp(Math.atan2(w.y + 1.62 - mark.h, Math.max(0.6, Math.sqrt(dx * dx + dz * dz))), -0.5, 0.5);
    s[TWIST] += look * 0.22 * still;
  }
  const quick = 1 - Math.exp(-(mark !== null ? 6.5 : 4) * dt);
  o.look += (look - o.look) * quick;
  o.nod += (nod - o.nod) * quick;
  s[LOOK] = o.look + (s[TWIST] - BODY.twist) * 0.2;
  s[NOD] = o.nod;

  if (o.k >= 1) for (let i = 0; i < STANCE; i++) o.stance[i] = s[i];
  else blend(o.stance, o.from, s, smooth(o.k));
}

/** Their 49 bones in the world, twelve numbers each. */
export function poses(o, out, fine = true) {
  footing(o.walker, o.feet);
  const w = o.walker;
  return settle(puppet(out, o.stance, o.feet, fine), w.x, w.y, w.z, w.yaw);
}

/** Is that inside the fence of the Cage? What happens in there frightens nobody outside. */
export const inCage = (x, z) => x > CAGE.x0 && x < CAGE.x1 && z > CAGE.z0 && z < CAGE.z1;

// ------------------------------------------------------------------------------------------------
// And the train to Nowhere Central, that goes by the same clock: every other one the other way, on the other track.

/** every, waits: seconds; speed: metres a second; coach: how long each is; end: where it comes out of the ground; high: of the rails. */
export const TRAIN = { every: 40, waits: 6, speed: 15, coach: 17.4, coaches: 4, end: 62, high: 7.66, tracks: [-30.9, -34.1] };

/** Where it is at that moment, or null: { front, back: x of both its ends, y, z, way: 1 = to the east }. */
export function trainOver(clock) {
  const n = Math.floor(clock / TRAIN.every);
  const way = n % 2 === 0 ? 1 : -1;
  const gone = (clock - n * TRAIN.every - TRAIN.waits) * TRAIN.speed;
  const long = TRAIN.coach * TRAIN.coaches;
  if (gone <= 0 || gone >= TRAIN.end * 2 + long) return null;
  return { front: (gone - TRAIN.end) * way, back: (gone - TRAIN.end - long) * way, y: TRAIN.high + 1.4, z: TRAIN.tracks[way > 0 ? 0 : 1], way };
}
