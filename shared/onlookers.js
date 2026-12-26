// Whoever comes to watch at the Cage. When somebody is called out, passers-by leave their round, take the paths to the fence and to the steps, and once the
// gates are shut they lean in the wire, film, jump, hold their heads and turn away. When it is over they walk home: that is, each of them goes to where the
// clock of the town will have them by then, and the timetable of shared/crowd.js goes on as if nothing had been.
//
// It all follows from what the town says about the Cage (`cage` in its message), from what happens in there, and from the clock. Whoever draws the people
// keeps one `newShow`, tells it what is new (`hears`, `thrills`) and asks it once a frame (`gathers`), and once a frame for everybody (`watches`).
import { CAGE, WAYS } from './town.js';
import { DAYS, EASE, PASSERS, REFEREE, beside, newPlace, pathOf, pick, placeOf, sends, whereabouts } from './crowd.js';
import { clamp } from './constants.js';

const HALF = Math.PI / 2;
const MIDDLE = [(CAGE.x0 + CAGE.x1) / 2, (CAGE.z0 + CAGE.z1) / 2];
const NEAR = 0.55; // metres from the fence at which one leans on it

const cornerOf = (name) => WAYS.names.indexOf(name);
/** Corners round the Cage from which one leaves the paths. */
const DOORS = [cornerOf('a4'), cornerOf('a8'), cornerOf('a10')];
/** door: which of DOORS; way: from there on, on foot; at: where they stand and which way they look; fence: do they lean on it, or stand on the steps? */
const north = (x) => ({ door: 0, way: [[x + 1, 8.25]], at: [x, CAGE.z0 - NEAR, 0], fence: true });
const south = (x) => ({ door: 2, way: [[x - 1, 22.9]], at: [x, CAGE.z1 + NEAR, Math.PI], fence: true });
const steps = (x, z) => ({ door: 1, way: [[-23.86, 21.3], [-24.36, 19.7], [-24.36, z]], at: [x, z, -HALF], fence: false });
/** The best places first. Left free: where the regulars of the town lean and sit (FENCE in shared/cage.js, SEATS in shared/ring.js). */
const STANDS = [
  steps(-23.3, 14), north(-33.2), steps(-22.3, 15.4), south(-31), steps(-23.3, 16.5), north(-34.8), steps(-22.3, 12.9), south(-29), steps(-21.3, 14.2), south(-33),
];
const MOST = STANDS.length;
const LATE = 56; // seconds: whoever would need longer does not set out

/** The paths outside: how far it is from every corner to `root`, and which way. Nobody walks through the Cage. */
function treeTo(root) {
  const n = WAYS.names.length;
  const far = [];
  const next = [];
  const done = [];
  for (let i = 0; i < n; i++) {
    const [x, z] = WAYS.nodes[i];
    far.push(i === root ? 0 : 1e9);
    next.push(-1);
    done.push(x > CAGE.x0 - 1.4 && x < CAGE.x1 + 1.4 && z > CAGE.z0 - 1.4 && z < CAGE.z1 + 1.4);
  }
  for (;;) {
    let at = -1;
    for (let i = 0; i < n; i++) if (!done[i] && far[i] < 1e8 && (at < 0 || far[i] < far[at])) at = i;
    if (at < 0) return { far, next };
    done[at] = true;
    for (const e of WAYS.from[at]) {
      const [a, b, metres, narrow] = WAYS.edges[e];
      const to = a === at ? b : a;
      if (narrow || done[to] || far[at] + metres >= far[to]) continue;
      far[to] = far[at] + metres;
      next[to] = at;
    }
  }
}
const TREES = DOORS.map(treeTo);

const gap = (x, z, ax, az) => Math.sqrt((x - ax) * (x - ax) + (z - az) * (z - az));

/** Between which two corners of their round somebody is: [the one behind them, the one in front of them], as numbers in WAYS. Whoever only stands about: the nearest one, twice. */
function between(n, place) {
  const { corners } = DAYS[n];
  const { x, z, yaw, after } = place;
  if (after >= 0) return [corners[after], corners[(after + 1) % corners.length]];
  let behind = -1;
  let ahead = -1;
  let least = 1e9;
  if (corners.length < 2) {
    for (let i = 0; i < WAYS.nodes.length; i++) {
      const d = gap(x, z, WAYS.nodes[i][0], WAYS.nodes[i][1]);
      if (d >= least || TREES[0].far[i] > 1e8) continue;
      least = d;
      ahead = i;
    }
    return [ahead, ahead];
  }
  for (let i = 0; i < corners.length; i++) {
    const [a, b] = [corners[i], corners[(i + 1) % corners.length]];
    const [p, q] = [WAYS.nodes[a], WAYS.nodes[b]];
    const [dx, dz] = [q[0] - p[0], q[1] - p[1]];
    const l = Math.max(0.01, Math.sqrt(dx * dx + dz * dz));
    const k = clamp(((x - p[0]) * dx + (z - p[1]) * dz) / (l * l), 0, 1);
    // The same path the other way round is another one.
    const wrong = dx * Math.sin(yaw) + dz * Math.cos(yaw) < -0.3 * l ? 1.5 : 0;
    const d = gap(x, z, p[0] + dx * k, p[1] + dz * k) + wrong;
    if (d >= least) continue;
    least = d;
    behind = a;
    ahead = b;
  }
  return [behind, ahead];
}

/** Where there is a lamp or the corner of a house close by one keeps to the middle of the path, see `beside`. */
const CLOSE = ['l1', 'a1', 'a3', 'a8', 'a9', 'w5'].map(cornerOf);
const rounds = (c) => [WAYS.nodes[c][0], WAYS.nodes[c][1], CLOSE.includes(c) ? 0.6 : 0.9];

/** Corners from there to the door of a stand, the first one included. */
function cornersTo(tree, from) {
  const list = [];
  for (let at = from; at >= 0 && list.length < 60; at = tree.next[at]) list.push(at);
  return list;
}

const LAST = (stand) => stand.way.reduce((sum, p, i) => sum + (i === 0 ? 0 : gap(p[0], p[1], stand.way[i - 1][0], stand.way[i - 1][1])), 0) + 3;

/** What is going on at the Cage, as those outside see it. phase: '' nothing, 'called': somebody has been called out, 'count', 'fight', 'over'. */
export const newShow = () => ({
  phase: '', since: 0, crowd: 8, won: -1, looked: -99, thrill: '', at: -99, n: 0, // the last thing that made them jump, when, and how many there have been
  x: MIDDLE[0], z: MIDDLE[1], h: 1.4, // where there is something to see
  takes: STANDS.map(() => -1), // who has each stand, by the number in PASSERS
});

/** cage: `cage` of the message `town`. */
export function hears(show, cage, clock) {
  const phase = cage.on !== null ? cage.on.phase : cage.list.length > 0 ? 'called' : '';
  if (phase !== show.phase) {
    show.phase = phase;
    show.since = clock;
    show.looked = -99;
  }
  show.won = cage.on !== null ? cage.on.won : -1;
  show.crowd = cage.on !== null ? cage.on.crowd : 8;
}

const HARD = { ohh: 1, cheer: 2, nasty: 3 };
/** Something has happened in there: 'ohh' (that must have hurt), 'cheer' (what a blow) or 'nasty' (nobody wanted to see that). */
export function thrills(show, what, clock) {
  if (show.phase !== 'fight' && show.phase !== 'over') return false;
  if (clock - show.at < 1.6 && (show.thrill === '' || HARD[what] <= HARD[show.thrill])) return false;
  show.thrill = what;
  show.at = clock;
  show.n++;
  return true;
}

/** Off to the Cage: they stop, look up, and go. */
function comes(o, stand, k, clock) {
  const p = placeOf(o, clock);
  const [behind, ahead] = between(o.n, p);
  const tree = TREES[stand.door];
  const way = (c) => gap(p.x, p.z, WAYS.nodes[c][0], WAYS.nodes[c][1]) + tree.far[c];
  // On as they were going, unless it is much nearer to turn round.
  const first = way(behind) + 3 < way(ahead) ? behind : ahead;
  const v = p.v;
  const from = { t: clock, x: p.x, z: p.z, yaw: p.yaw, v };
  const start = [p.x + Math.sin(p.yaw) * v * BRAKE * 0.5, p.z + Math.cos(p.yaw) * v * BRAKE * 0.5, 0];
  const list = cornersTo(tree, first).map(rounds);
  const points = [start, ...list, ...stand.way.map((q) => [q[0], q[1], 0.6]), [stand.at[0], stand.at[1], 0]];
  const lane = (k % 2 === 0 ? 1 : -1) * 0.32;
  const fixed = points.map((_, i) => i === 0 || i > list.length);
  const path = pathOf(beside(points, fixed, lane), false);
  sends(o, { path, t: clock + BRAKE + 0.25 * pick(o.id, 3, 9), pace: PASSERS[o.n].pace * 1.12, spot: [stand.at[0], stand.at[1], stand.at[2], 'watch'], brakes: from, home: false, stand });
}
const BRAKE = 0.7; // seconds from a walk to a stand

/** Home again: to where their timetable has them when they get there. */
function leaves(o, clock, wait) {
  const { stand } = o.goal;
  const tree = TREES[stand.door];
  const at = newPlace();
  const pace = PASSERS[o.n].pace;
  const last = LAST(stand);
  let T = 6;
  let from = -1;
  let long = 0;
  for (; T < 230; T += 1) {
    whereabouts(o.n, clock + wait + T, at);
    from = between(o.n, at)[0];
    if (tree.far[from] > 1e8) continue;
    long = last + tree.far[from] + gap(at.x, at.z, WAYS.nodes[from][0], WAYS.nodes[from][1]);
    if (long / (T - EASE) < pace * 1.06) break;
  }
  const list = cornersTo(tree, from).map(rounds);
  list.reverse();
  const back = stand.way.map((q) => [q[0], q[1], 0.6]);
  back.reverse();
  const points = [[stand.at[0], stand.at[1], 0], ...back, ...list, [at.x, at.z, 0]];
  const path = pathOf(beside(points, points.map((_, i) => i <= back.length || i === points.length - 1), 0.3), false);
  const flows = at.spot === null;
  sends(o, { path, t: clock + wait, pace: path.long / (T - (flows ? EASE / 2 : EASE)), spot: null, brakes: null, home: true, flows, stand });
}

/** Once a frame. folk: all those of PASSERS who are out, with their numbers `n`. Who has to come, and who may go home? */
export function gathers(show, folk, clock) {
  if (clock - show.looked < 3) return;
  show.looked = clock;
  if (show.phase === '') {
    if (clock - show.since < 2) return;
    for (const o of folk) {
      // Whoever has only just got there has a look round first, and whoever is still on the way gets there.
      if (o.goal === null || o.goal.home || o.place.spot === null) continue;
      show.takes[STANDS.indexOf(o.goal.stand)] = -1;
      leaves(o, clock, 0.4 + 0.8 * pick(o.id, 5, 11));
    }
    return;
  }
  if (show.phase === 'over') return;
  const want = Math.min(MOST, show.crowd);
  let here = 0;
  for (const t of show.takes) if (t >= 0) here++;
  for (let k = 0; k < MOST && here < want; k++) {
    if (show.takes[k] >= 0) continue;
    // Whoever has the shortest way to this place.
    const stand = STANDS[k];
    let best = null;
    let least = 1e9;
    for (const o of folk) {
      if (o.n < 0 || o.goal !== null || o.gap !== 0) continue; // whoever runs from something does not come
      const p = placeOf(o, clock);
      if (p.spot !== null && p.spot[3] === 'sit') continue;
      const [a, b] = between(o.n, p);
      const { far } = TREES[stand.door];
      const long = Math.min(far[a] + gap(p.x, p.z, WAYS.nodes[a][0], WAYS.nodes[a][1]), far[b] + gap(p.x, p.z, WAYS.nodes[b][0], WAYS.nodes[b][1]));
      if (long >= least || long / (PASSERS[o.n].pace * 1.12) > LATE) continue;
      least = long;
      best = o;
    }
    if (best === null) continue;
    show.takes[k] = best.n;
    comes(best, stand, here, clock);
    here++;
  }
}

/**
 * What they do as long as they watch, for `moves`: fills in { watch: is there anything to look at, act, x, z, h: where }. Everybody jumps a little sooner or later than
 * the one beside them, and not everybody jumps at the same things.
 */
export function watches(show, o, clock, out) {
  out.x = show.x;
  out.z = show.z;
  out.h = show.h;
  out.watch = show.phase !== '' && show.phase !== 'called';
  out.act = '';
  if (!out.watch) return out;
  const fence = o.goal !== null && o.goal.stand !== undefined && o.goal.stand.fence;
  const r = pick(o.id, Math.floor(clock / 9 + o.id * 0.37), 10);
  out.act = fence ? (r < 5 ? 'fence' : r < 8 ? 'film' : 'folded') : r < 4 ? 'film' : r < 6 ? 'folded' : r < 7 ? 'clap' : 'pockets';
  if (show.phase === 'over' && show.won >= 0) {
    const u = clock - show.since - 0.05 * pick(o.id, 7, 9);
    if (u > 0 && u < 6.5) out.act = u < 2.6 && pick(o.id, 11, 5) < 3 ? 'cheer' : 'clap';
  }
  const u = clock - show.at - 0.08 - 0.03 * pick(o.id, show.n, 8);
  const who = pick(o.id + 3, show.n, 6);
  if (show.thrill === 'cheer' && u > 0 && u < 1.6) out.act = who < 3 ? 'cheer' : who < 5 ? 'clap' : out.act;
  else if (show.thrill === 'ohh' && u > 0 && u < 1.3) out.act = who < 3 ? 'ohh' : out.act;
  else if (show.thrill === 'nasty' && u > 0 && u < 2.3) out.act = who < 3 ? 'turnaway' : who < 5 ? 'ohh' : out.act;
  return out;
}

const LOOKS_IN = Math.atan2(MIDDLE[0] - REFEREE.x, MIDDLE[1] - REFEREE.z);
/** Pat: the sign goes up when the gates shut, comes down with the whistle, and waves when it is over. */
export function referees(show, clock, out) {
  const u = clock - show.since;
  out.x = show.x;
  out.z = show.z;
  out.h = show.h;
  out.watch = show.phase === 'count' || show.phase === 'fight' || show.phase === 'over';
  out.act = show.phase === 'count' ? 'stop' : show.phase === 'fight' && u < 1.5 ? 'begin' : show.phase === 'over' && u < 5 ? 'over' : 'sign';
  out.yaw = out.watch ? LOOKS_IN : REFEREE.yaw;
  return out;
}
