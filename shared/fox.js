// The fox of Camlock. It belongs to nobody and keeps company with somebody: whom, the town decides (`fox` in its message, see word.js). It walks where its person has
// walked, a little behind, so never through a wall; it sits when they stand, keeps well away from a fight and watches. And when its person goes down, it
// makes up its mind in its own time, before everybody's eyes.
//
// Whoever draws it keeps one `newFox`, calls `lives` once a frame and gets fourteen bones from `foxPose`: twelve numbers each, turn (rows) and place, like
// those of a person. The mesh is in client/render/fox.js. Nobody can touch it, and it helps nobody.
import { ROOM, ROOMS, WAYS } from './town.js';
import { clamp, lerp, smooth, wrapAngle } from './constants.js';

// ------------------------------------------------------------------------------------------------
// Bones: a fox that stands and looks along +z, ground = 0

const bone = (name, parent, x, y, z) => ({ name, parent, at: [x, y, z] });
export const FOX_BONES = [
  bone('body', -1, 0, 0.37, -0.22), bone('chest', 0, 0, 0.385, 0.1), bone('neck', 1, 0, 0.43, 0.23), bone('head', 2, 0, 0.55, 0.315),
  bone('brush', 0, 0, 0.4, -0.33), bone('tip', 4, 0, 0.375, -0.53),
  bone('frontUpR', 1, -0.066, 0.36, 0.165), bone('frontLowR', 6, -0.066, 0.2, 0.15), bone('frontUpL', 1, 0.066, 0.36, 0.165), bone('frontLowL', 8, 0.066, 0.2, 0.15),
  bone('hindUpR', 0, -0.07, 0.355, -0.235), bone('hindLowR', 10, -0.07, 0.17, -0.3), bone('hindUpL', 0, 0.07, 0.355, -0.235), bone('hindLowL', 12, 0.07, 0.17, -0.3),
];
const [BODY, CHEST, NECK, HEAD, BRUSH, TIP] = [0, 1, 2, 3, 4, 5];
/** Legs: which bone, where the paw stands, when in a stride it lands at a walk, a trot and a gallop, and is it one in front? */
const LEGS = [
  { up: 6, paw: [-0.062, 0, 0.17], walk: 0.25, trot: 0, gallop: 0.62, front: true }, { up: 8, paw: [0.062, 0, 0.17], walk: 0.75, trot: 0.5, gallop: 0.5, front: true },
  { up: 10, paw: [-0.066, 0, -0.245], walk: 0, trot: 0.5, gallop: 0.1, front: false }, { up: 12, paw: [0.066, 0, -0.245], walk: 0.5, trot: 0, gallop: 0, front: false },
];

// ------------------------------------------------------------------------------------------------
// What it wants

/** heel: metres behind its person; bold: so near it comes when they stand; far: metres from a fight; hears: from how far off a fight frightens it; sees: from how far it watches the end of one. */
const LIKES = { heel: 2, bold: 1.45, far: 6.2, hears: 7, sees: 15, sprint: 6.6, trot: 2.6, walk: 1.05 };
const CRUMB = 0.25; // metres between two places that it remembers
const TRAIL = 64;
const INDOORS = -29; // in the arches (z), and it stays outside

export const newFox = () => ({
  who: -1, old: -1, // whose it is, and whose it was a moment ago
  x: 0, y: 0, z: 0, yaw: 0, v: 0, step: 0, fresh: true, there: false, // there: is it anywhere at all?
  does: 'heel', since: 0, // what it is at, and for how long
  gx: 0, gz: 0, route: [], still: 0, // where it wants to be, and how long its person has not moved
  trail: [], gone: 0, // where its person has walked: [x, z], the last one at the end; metres of that which it has behind it
  sit: 0, curl: 0, low: 0, scratch: 0, look: 0, nod: 0.05, tilt: 0, lean: 0, swish: 0, // how it holds itself
  soft: true, // is there a sofa at home yet?
  trots: 0, runs: 0, // from a walk to a trot, from a trot to a gallop
});

const gap = (x, z, ax, az) => Math.sqrt((x - ax) * (x - ax) + (z - az) * (z - az));
const nears = (v, to, most) => (v < to ? Math.min(to, v + most) : Math.max(to, v - most));

function begins(fox, does) {
  if (fox.does === does) return;
  fox.does = does;
  fox.since = 0;
}

/** Walks towards gx, gz with at most v m/s: round what stands in the way, and slower the nearer it gets. */
function heads(fox, dt, gx, gz, v, free, stop = 0.05) {
  const d = gap(fox.x, fox.z, gx, gz);
  let want = d < stop ? 0 : Math.min(v, 0.35 + (d - stop) * 3.2);
  let yaw = d < stop ? fox.yaw : Math.atan2(gx - fox.x, gz - fox.z);
  // Up first, then off.
  if (fox.sit > 0.35 || fox.curl > 0.2) want = 0;
  if (want > 0) {
    for (const turn of [0, 0.5, -0.5, 1, -1, 1.6, -1.6]) {
      const [nx, nz] = [fox.x + Math.sin(yaw + turn) * 0.34, fox.z + Math.cos(yaw + turn) * 0.34];
      if (!free(nx, nz)) continue;
      yaw += turn;
      break;
    }
  }
  const e = wrapAngle(yaw - fox.yaw);
  // It does not run sideways: first the nose, then the rest.
  if (Math.abs(e) > 0.9) want = Math.min(want, 0.7);
  fox.v = nears(fox.v, want, dt * (want > fox.v ? 7 : 11));
  const quick = (5 + 4 / (0.6 + fox.v)) * dt;
  const turned = clamp(e * 9 * dt, -quick, quick);
  fox.yaw = wrapAngle(fox.yaw + turned);
  fox.lean = lerp(fox.lean, clamp((turned / Math.max(dt, 1e-4)) * 0.05 * fox.v, -0.3, 0.3), 1 - Math.exp(-8 * dt));
  fox.x += Math.sin(fox.yaw) * fox.v * dt;
  fox.z += Math.cos(fox.yaw) * fox.v * dt;
  return d;
}

/** Where to walk next to get to gx, gz without treading on somebody who lies or stands there. */
function round(fox, gx, gz, o, r) {
  const l = gap(fox.x, fox.z, gx, gz);
  if (l < 0.1) return [gx, gz];
  const [ux, uz] = [(gx - fox.x) / l, (gz - fox.z) / l];
  const [dx, dz] = [o.x - fox.x, o.z - fox.z];
  const along = dx * ux + dz * uz;
  const off = dx * uz - dz * ux; // to which side of the straight line they are, and how far
  if (along < 0 || along > l + r * 0.5 || Math.abs(off) > r) return [gx, gz];
  const side = off > 0 ? -1 : 1;
  return [o.x + uz * side * (r + 0.15), o.z - ux * side * (r + 0.15)];
}

/** Stands still and turns on the spot. */
function faces(fox, dt, x, z) {
  fox.v = nears(fox.v, 0, dt * 11);
  const e = gap(x, z, fox.x, fox.z) < 0.05 ? 0 : wrapAngle(Math.atan2(x - fox.x, z - fox.z) - fox.yaw);
  const turned = Math.abs(e) < 0.12 || fox.sit > 0.8 ? 0 : clamp(e * 5 * dt, -4 * dt, 4 * dt);
  fox.yaw = wrapAngle(fox.yaw + turned);
  fox.x += Math.sin(fox.yaw) * fox.v * dt;
  fox.z += Math.cos(fox.yaw) * fox.v * dt;
  fox.step += Math.abs(turned) * 0.35; // little steps
  fox.lean *= Math.exp(-8 * dt);
}

/** The corners of the paths from one place to another, the shortest way: [[x, z], ...], the last one is the place itself. */
export function routeTo(x, z, tx, tz) {
  const n = WAYS.names.length;
  const nearest = (px, pz) => {
    let best = 0;
    for (let i = 1; i < n; i++) if (gap(px, pz, WAYS.nodes[i][0], WAYS.nodes[i][1]) < gap(px, pz, WAYS.nodes[best][0], WAYS.nodes[best][1])) best = i;
    return best;
  };
  const [from, to] = [nearest(x, z), nearest(tx, tz)];
  const far = [];
  const next = [];
  const done = [];
  for (let i = 0; i < n; i++) {
    far.push(i === to ? 0 : 1e9);
    next.push(-1);
    done.push(false);
  }
  for (;;) {
    let at = -1;
    for (let i = 0; i < n; i++) if (!done[i] && far[i] < 1e8 && (at < 0 || far[i] < far[at])) at = i;
    if (at < 0 || at === from) break;
    done[at] = true;
    for (const e of WAYS.from[at]) {
      const [a, b, metres, narrow] = WAYS.edges[e];
      const other = a === at ? b : a;
      if (narrow || far[at] + metres >= far[other]) continue;
      far[other] = far[at] + metres;
      next[other] = at;
    }
  }
  const list = [];
  for (let at = from; at >= 0 && list.length < n; at = next[at]) list.push([WAYS.nodes[at][0], WAYS.nodes[at][1]]);
  list.push([tx, tz]);
  return list;
}

/** A place from where it can watch, not too near and not too far: straight to it, with nothing in between. line(x, z, x, z): is there nothing? */
function perch(fox, x, z, line) {
  let best = null;
  let least = 1e9;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const [px, pz] = [x + Math.sin(a) * LIKES.far, z + Math.cos(a) * LIKES.far];
    const d = gap(fox.x, fox.z, px, pz);
    if (d >= least || !line(fox.x, fox.z, px, pz) || !line(px, pz, x, z)) continue;
    least = d;
    best = [px, pz];
  }
  return best;
}

/** Is it their own flat that they are in? Then there is a sofa. */
function sofaOf(y, x, z) {
  if (y > ROOM.y + 4) return null;
  let best = null;
  for (const r of ROOMS) if (Math.abs(r[0] - x) < 4.5 && Math.abs(r[2] - z) < 4.5) best = r;
  return best;
}

const longOf = (fox) => Math.max(0, (fox.trail.length - 1) * CRUMB);
/** The place on the trail that is so many metres from its beginning. */
function placeOn(fox, s) {
  const k = clamp(s / CRUMB, 0, fox.trail.length - 1);
  const i = Math.min(Math.floor(k), fox.trail.length - 2);
  if (i < 0) return fox.trail[0];
  const [a, b] = [fox.trail[i], fox.trail[i + 1]];
  return [lerp(a[0], b[0], k - i), lerp(a[1], b[1], k - i)];
}
/** A new trail: straight from the fox to its person. */
function leash(fox, x, z) {
  const d = gap(fox.x, fox.z, x, z);
  const n = Math.max(1, Math.round(d / CRUMB));
  fox.trail = [];
  for (let i = 0; i <= n; i++) fox.trail.push([lerp(fox.x, x, i / n), lerp(fox.z, z, i / n)]);
  fox.gone = 0;
}

const looks = { x: 0, z: 0, h: 0, on: false };
const lookAt = (x, z, h) => {
  looks.x = x;
  looks.z = z;
  looks.h = h;
  looks.on = true;
};

/** Goes along its route, as long as there is one. */
function onItsWay(fox, dt, v, free) {
  const [gx, gz] = fox.route[0];
  if (heads(fox, dt, gx, gz, v, free, 0.1) < 0.55 && fox.route.length > 0) fox.route.splice(0, 1);
}

/**
 * One frame. who: `fox` of the town's message, the number of its person or -1. all: everybody who is played, [{ id, x, y: their feet, z, h: their eyes, vx, vz, armed: do they fight or have
 * something in their hand, down: on the floor or dead }]. floor(x, z, y): how high the ground is there, under y; free(x, z): room for a fox? line(x, z, x, z): nothing in between?
 */
export function lives(fox, dt, clock, who, all, floor, free, line) {
  if (who !== fox.who) {
    fox.old = fox.who;
    fox.who = who;
    if (fox.there) begins(fox, 'moment');
    fox.route = [];
  }
  let me = null;
  let was = null;
  for (const o of all) {
    if (o.id === fox.who) me = o;
    if (o.id === fox.old) was = o;
  }
  if (me === null) {
    // Its person has gone. It sits where it is until it has somebody again.
    if (!fox.there) return;
    begins(fox, 'waits');
  } else if (!fox.there) {
    // Good evening.
    fox.there = true;
    fox.does = 'heel';
    const back = Math.atan2(me.vx, me.vz) + Math.PI;
    fox.x = me.x;
    fox.z = me.z;
    for (let i = 0; i < 12; i++) {
      const a = back + (i % 2 === 0 ? 1 : -1) * i * 0.27;
      const [x, z] = [me.x + Math.sin(a) * LIKES.bold, me.z + Math.cos(a) * LIKES.bold];
      if (!free(x, z)) continue;
      fox.x = x;
      fox.z = z;
      break;
    }
    fox.yaw = Math.atan2(me.x - fox.x, me.z - fox.z);
    fox.y = floor(fox.x, fox.z, me.y + 0.6);
    leash(fox, me.x, me.z);
  }
  fox.since += dt;
  looks.on = false;
  let sit = 0;
  let curl = 0;
  let low = 0;
  let scratch = 0;
  let swish = 0.12;

  const flat = me === null ? null : sofaOf(me.y, me.x, me.z);
  if (flat !== null) {
    // At home, and home is where the sofa is.
    begins(fox, 'sofa');
    // As long as there is none, it takes the floor in front of the crate.
    fox.x = flat[0] + ROOM.sofa[0] - (fox.soft ? 0.02 : 0.85);
    fox.y = flat[1] + (fox.soft ? 0.47 : 0);
    fox.z = flat[2] + ROOM.sofa[2] + 0.1;
    fox.yaw = -Math.PI / 2;
    fox.v = 0;
    fox.sit = 0;
    fox.low = 0;
    fox.scratch = 0;
    fox.curl = 1;
    fox.look = 0;
    return;
  }
  if (fox.does === 'sofa') {
    fox.there = false; // out of the door behind its person
    fox.curl = 0;
    lives(fox, dt, clock, who, all, floor, free, line);
    return;
  }

  // Is there a fight near its person or itself?
  let danger = null;
  let least = LIKES.hears;
  for (const o of all) {
    if (!o.armed || (me !== null && o.id === me.id && !fighting(me, all))) continue;
    const d = Math.min(gap(o.x, o.z, fox.x, fox.z), me === null ? 99 : gap(o.x, o.z, me.x, me.z));
    if (d >= least) continue;
    least = d;
    danger = o;
  }

  if (me !== null) remembers(fox, me);
  const d = me === null ? 0 : gap(fox.x, fox.z, me.x, me.z);
  const speed = me === null ? 0 : Math.sqrt(me.vx * me.vx + me.vz * me.vz);
  fox.still = speed > 0.3 ? 0 : fox.still + dt;

  if (fox.does === 'moment') {
    if (me === null) begins(fox, 'waits');
    else if (was === null || !was.down || gap(was.x, was.z, fox.x, fox.z) > LIKES.sees || gap(me.x, me.z, fox.x, fox.z) > LIKES.sees) {
      // Not before its eyes: then it is simply somebody else's from now on.
      begins(fox, 'goes');
    } else decides(fox, dt, was, me, free);
    sit = fox.does === 'moment' && fox.gx < 0.5 ? 1 : 0;
    low = fox.does === 'moment' && (fox.gx > 0.5 && fox.gx < 2.5) ? 0.75 : fox.gx > 3.5 && fox.gx < 4.5 ? 0.55 : 0;
    if (fox.gx > 5.5 && fox.does === 'moment') sit = 1;
    swish = 0;
  } else if (danger !== null && fox.does !== 'goes') {
    const f = middleOf(danger, all);
    const away = gap(fox.x, fox.z, f[0], f[1]);
    if (fox.does !== 'away' && (away < LIKES.far - 1.6 || fox.does !== 'watches')) {
      const spot = away > LIKES.far - 0.8 && away < LIKES.far + 3 ? [fox.x, fox.z] : perch(fox, f[0], f[1], line);
      if (spot !== null) {
        [fox.gx, fox.gz] = spot;
        begins(fox, 'away');
      } else begins(fox, 'watches');
    }
    if (fox.does === 'away' && (heads(fox, dt, fox.gx, fox.gz, LIKES.sprint, free, 0.15) < 0.3 || fox.since > 4)) begins(fox, 'watches');
    else if (fox.does === 'watches') {
      faces(fox, dt, f[0], f[1]);
      sit = fox.since > 0.5 ? 1 : 0;
    }
    lookAt(f[0], f[1], f[2]);
    swish = 0.05;
  } else if (me === null || fox.does === 'waits') {
    // Outside a door, or without anybody.
    faces(fox, dt, me === null ? fox.x : me.x, me === null ? fox.z : me.z);
    begins(fox, 'waits');
    sit = fox.since > 1.2 ? 1 : 0;
    curl = fox.since > 45 ? 1 : 0;
    if (me !== null) lookAt(me.x, me.z, me.h);
    if (me !== null && !outOfReach(me)) begins(fox, 'goes');
  } else if (outOfReach(me)) {
    begins(fox, 'waits');
  } else if (fox.does === 'goes' || fox.does === 'away' || fox.does === 'watches') {
    // To its person, wherever they are: straight there, or along the paths.
    begins(fox, 'goes');
    if (d < 5 && line(fox.x, fox.z, me.x, me.z)) {
      leash(fox, me.x, me.z);
      begins(fox, 'heel');
      fox.route = [];
    } else {
      const end = fox.route.length > 0 ? fox.route[fox.route.length - 1] : null;
      if (end === null || gap(end[0], end[1], me.x, me.z) > 4) {
        fox.route = line(fox.x, fox.z, me.x, me.z) ? [[me.x, me.z]] : routeTo(fox.x, fox.z, me.x, me.z);
        // Not back to a corner that lies behind it.
        if (fox.route.length > 1 && line(fox.x, fox.z, fox.route[1][0], fox.route[1][1])) fox.route.splice(0, 1);
      }
      onItsWay(fox, dt, d > 12 ? 5 : 3.4, free);
    }
    if (d < 9) lookAt(me.x, me.z, me.h);
  } else {
    // At heel.
    const behind = longOf(fox) - fox.gone;
    const rests = fox.still > 0.7 && d < LIKES.heel + 0.5;
    if (rests) {
      begins(fox, 'rests');
      const t = fox.since;
      if (t < 0.9 && d > LIKES.bold + 0.1) heads(fox, dt, me.x, me.z, LIKES.walk, free, LIKES.bold);
      else faces(fox, dt, me.x, me.z);
      sit = t > 1.3 || fox.sit > 0.5 ? 1 : 0;
      curl = t > 42 ? 1 : 0;
      const beat = t % 11;
      const turn = Math.floor(t / 11) % 3;
      if (beat < 4.5) lookAt(me.x, me.z, me.h);
      else if (beat > 7 && beat < 9.4 && turn === 1) scratch = 1;
      else if (beat > 6 && beat < 10 && turn === 2) low = 0.5;
      swish = 0.05;
    } else {
      begins(fox, 'heel');
      // Something it runs after moves along the trail, a little to the side of it where there is room, and waits when it gets too far ahead.
      const want = behind < LIKES.heel - 0.3 ? (d < 1 && speed > 0.4 ? 1.2 : 0) : clamp(speed + (behind - LIKES.heel) * 1.7, 0.5, LIKES.sprint);
      const [tx, tz] = placeOn(fox, fox.gone);
      const [ux, uz] = placeOn(fox, fox.gone + 0.3);
      const l = Math.max(0.01, gap(tx, tz, ux, uz));
      const near = d < 1.1 ? 0.75 : 0.4;
      const [px, pz] = [tx + ((uz - tz) / l) * near, tz - ((ux - tx) / l) * near];
      const beside = l > 0.1 && free(px, pz) && line(tx, tz, px, pz);
      const close = gap(fox.x, fox.z, beside ? px : tx, beside ? pz : tz);
      if (want > 0 && close < 0.45 + want * 0.32) fox.gone = Math.min(longOf(fox), fox.gone + want * dt * 1.15);
      if (want > 0 || close > 0.5) heads(fox, dt, beside ? px : tx, beside ? pz : tz, Math.max(want * 1.3, 0.8), free, 0.12);
      else faces(fox, dt, me.x, me.z);
      if (close > 2.5) begins(fox, 'goes');
      // A sniff at the kerb now and then, when nobody is in a hurry.
      if (fox.v < 1.4 && Math.floor(clock / 7) % 4 === 1) low = 0.8;
      else if (d < 6 && Math.floor(clock / 3) % 3 === 0) lookAt(me.x, me.z, me.h);
    }
  }

  // Nobody treads on it.
  for (const o of all) {
    const e = gap(o.x, o.z, fox.x, fox.z);
    const room = o.down ? 0.5 : 0.62;
    if (e >= room || e < 0.01) continue;
    const k = Math.min(room - e, 3.2 * dt) / e;
    const [x, z] = [fox.x + (fox.x - o.x) * k, fox.z + (fox.z - o.z) * k];
    if (free(x, z)) [fox.x, fox.z] = [x, z];
  }

  // How it holds itself.
  fox.step = (fox.step + (fox.v < 0.05 ? 0 : paceOf(fox.v) * dt)) % 1;
  // Only so much faster, and it changes its step; it does not dither between two.
  fox.trots = nears(fox.trots, fox.v > (fox.trots > 0.5 ? 1.5 : 1.9) ? 1 : 0, dt * 2.6);
  fox.runs = nears(fox.runs, fox.v > (fox.runs > 0.5 ? 3.6 : 4.2) ? 1 : 0, dt * 3);
  fox.sit = nears(fox.sit, sit, dt * (sit > fox.sit ? 2.1 : 3.6));
  fox.curl = nears(fox.curl, curl, dt * (curl > fox.curl ? 0.8 : 2.6));
  fox.low = nears(fox.low, low, dt * 2.4);
  fox.scratch = nears(fox.scratch, scratch * fox.sit, dt * 4);
  fox.swish = nears(fox.swish, swish, dt * 0.3);
  const y = floor(fox.x, fox.z, fox.y + 0.7);
  fox.y = Math.abs(y - fox.y) > 1.2 ? y : lerp(fox.y, y, 1 - Math.exp(-16 * dt));
  let look = 0.18 * Math.sin(clock * 0.7) * (fox.v < 0.3 ? 1 : 0.3);
  let nod = 0.05;
  if (looks.on) {
    const l = Math.max(0.5, gap(looks.x, looks.z, fox.x, fox.z));
    look = clamp(wrapAngle(Math.atan2(looks.x - fox.x, looks.z - fox.z) - fox.yaw), -1.35, 1.35);
    nod = clamp(-Math.atan2(looks.h - (fox.y + 0.55), l), -0.85, 0.5);
  }
  const quick = 1 - Math.exp(-5.5 * dt);
  fox.look += (look - fox.look) * quick;
  fox.nod += (nod - fox.nod) * quick;
  // The head to one side: what is it that they are up to?
  const tilt = looks.on && fox.sit > 0.8 && Math.floor(clock / 2.7) % 4 === 0 ? 0.24 : 0;
  fox.tilt += (tilt - fox.tilt) * quick;
}

/** Strides per second at v m/s: quick, for short legs. */
const paceOf = (v) => 1.1 + 1.6 * Math.sqrt(v);

/** In the arches, down in the canal, or up on something: it waits until they come back. */
const outOfReach = (me) => (me.z < INDOORS && Math.abs(me.x) > 6.5) || me.y < -0.9;

/** Its person has a weapon out: does somebody else as well? With nobody about it is only being carried. */
function fighting(me, all) {
  for (const o of all) if (o.id !== me.id && o.armed && gap(o.x, o.z, me.x, me.z) < 9) return true;
  return false;
}
/** The middle of a fight, and how high to look. */
function middleOf(one, all) {
  let n = 0;
  let [x, z, h] = [0, 0, 0];
  for (const o of all) {
    if (!o.armed || gap(o.x, o.z, one.x, one.z) > 5) continue;
    n++;
    x += o.x;
    z += o.z;
    h += o.h;
  }
  return n === 0 ? [one.x, one.z, one.h] : [x / n, z / n, h / n];
}

/** Keeps in mind where its person goes. */
function remembers(fox, me) {
  if (fox.trail.length === 0) leash(fox, me.x, me.z);
  const { trail } = fox;
  const [lx, lz] = trail[trail.length - 1];
  const d = gap(lx, lz, me.x, me.z);
  if (outOfReach(me)) return;
  if (d > 4) {
    // Out of another door: it has to look for them.
    if (fox.does === 'heel' || fox.does === 'rests') begins(fox, 'goes');
    leash(fox, me.x, me.z);
    return;
  }
  const n = Math.floor(d / CRUMB);
  for (let i = 1; i <= n; i++) trail.push([lerp(lx, me.x, (i * CRUMB) / d), lerp(lz, me.z, (i * CRUMB) / d)]);
  // Whoever walks round in circles does not have to be followed round all of them.
  if (fox.does === 'heel' && trail.length > 14 && gap(fox.x, fox.z, me.x, me.z) < (longOf(fox) - fox.gone) * 0.45) leash(fox, me.x, me.z);
  if (trail.length > TRAIL) {
    const over = trail.length - TRAIL;
    trail.splice(0, over);
    fox.gone = Math.max(0, fox.gone - over * CRUMB);
  }
}

/**
 * Its person lies on the floor, and over there stands the one who did that. gx counts what it is at: 0 it sits and looks, 1 it walks up to them, 2 it stands there with its
 * head low, 3 it looks up at the other one, 4 and once more down, 5 it walks over, 6 it sits down and looks up. Nobody can hurry it.
 */
const TAKES = [1.7, 9, 1.9, 1.7, 1.2, 12, 1.6];
function decides(fox, dt, was, me, free) {
  if (fox.since <= dt * 1.5) {
    fox.gx = 0;
    fox.gz = 0; // seconds of it
  }
  fox.gz += dt;
  const at = Math.round(fox.gx);
  const l = Math.max(0.01, gap(was.x, was.z, me.x, me.z));
  const [ux, uz] = [(me.x - was.x) / l, (me.z - was.z) / l];
  let there = fox.gz > TAKES[at];
  if (at === 0) {
    faces(fox, dt, was.x, was.z);
    lookAt(was.x, was.z, was.y + 0.3);
  } else if (at === 1) {
    // Between the two, and nearer to the one it knows.
    const k = Math.min(0.95, l * 0.42);
    const [gx, gz] = [was.x + ux * k, was.z + uz * k];
    let [nx, nz] = round(fox, gx, gz, was, 0.75);
    if (nx === gx && nz === gz) [nx, nz] = round(fox, gx, gz, me, 0.7);
    there = there || (heads(fox, dt, nx, nz, LIKES.walk, free, 0.12) < 0.3 && nx === gx && nz === gz);
    lookAt(was.x, was.z, was.y + 0.25);
  } else if (at === 2 || at === 4) {
    // Across between them, so that only the head has to turn: it has not made up its mind yet.
    const side = uz * Math.sin(fox.yaw) - ux * Math.cos(fox.yaw) > 0 ? 1 : -1;
    faces(fox, dt, fox.x + uz * side, fox.z - ux * side);
    lookAt(was.x, was.z, was.y + 0.2);
  } else if (at === 3) {
    fox.v = nears(fox.v, 0, dt * 8);
    lookAt(me.x, me.z, me.h);
  } else if (at === 5) {
    there = there || heads(fox, dt, me.x - ux * 1.1, me.z - uz * 1.1, LIKES.walk * 0.9, free, 0.1) < 0.28;
    lookAt(me.x, me.z, me.h);
  } else {
    faces(fox, dt, me.x, me.z);
    lookAt(me.x, me.z, me.h);
  }
  if (!there) return;
  fox.gz = 0;
  fox.gx = at + 1;
  if (at + 1 < TAKES.length) return;
  leash(fox, me.x, me.z);
  begins(fox, 'heel');
}

// ------------------------------------------------------------------------------------------------
// Fourteen bones

const COUNT = FOX_BONES.length;
/** Turns: round x by a (nose down), then round y by b, then round z by c first of all. Rows, nine numbers from `o` on. */
function turn(out, o, a, b, c) {
  const [sa, ca, sb, cb, sc, cc] = [Math.sin(a), Math.cos(a), Math.sin(b), Math.cos(b), Math.sin(c), Math.cos(c)];
  // Ry * Rx * Rz
  out[o] = cb * cc + sb * sa * sc;
  out[o + 1] = -cb * sc + sb * sa * cc;
  out[o + 2] = sb * ca;
  out[o + 3] = ca * sc;
  out[o + 4] = ca * cc;
  out[o + 5] = -sa;
  out[o + 6] = -sb * cc + cb * sa * sc;
  out[o + 7] = sb * sc + cb * sa * cc;
  out[o + 8] = cb * ca;
}
/** Where a point of the resting fox is now, if it hangs on bone b. */
function hang(out, b, p, to) {
  const o = b * 12;
  const r = FOX_BONES[b].at;
  const [x, y, z] = [p[0] - r[0], p[1] - r[1], p[2] - r[2]];
  for (let k = 0; k < 3; k++) to[k] = out[o + k * 3] * x + out[o + k * 3 + 1] * y + out[o + k * 3 + 2] * z + out[o + 9 + k];
}
const P = [0, 0, 0];
function put(out, b, parent) {
  hang(out, parent, FOX_BONES[b].at, P);
  for (let k = 0; k < 3; k++) out[b * 12 + 9 + k] = P[k];
}

const Q = [0, 0, 0];
/** The turn that takes a bone, resting along `rest`, to the direction d, with its side axis as near to sideways as can be. */
function points(out, b, rest, dx, dy, dz) {
  const o = b * 12;
  const frame = (x, y, z) => {
    // x' = across, y' = back along the bone, z' = the rest
    const l = Math.max(1e-6, Math.sqrt(x * x + y * y + z * z));
    const [ux, uy, uz] = [-x / l, -y / l, -z / l];
    const k = ux; // how much of `across` lies along the bone
    let [ax, ay, az] = [1 - ux * k, -uy * k, -uz * k];
    const m = Math.max(1e-6, Math.sqrt(ax * ax + ay * ay + az * az));
    ax /= m;
    ay /= m;
    az /= m;
    return [ax, ux, ay * uz - az * uy, ay, uy, az * ux - ax * uz, az, uz, ax * uy - ay * ux];
  };
  const a = frame(dx, dy, dz);
  const r = frame(rest[0], rest[1], rest[2]);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) out[o + i * 3 + j] = a[i * 3] * r[j * 3] + a[i * 3 + 1] * r[j * 3 + 1] + a[i * 3 + 2] * r[j * 3 + 2];
}

/** One leg: from where it hangs to where the paw is. bx, by, bz: to which side the joint in the middle gives. */
function leg(out, up, parent, paw, bx, by, bz) {
  const low = up + 1;
  put(out, up, parent);
  const h = [out[up * 12 + 9], out[up * 12 + 10], out[up * 12 + 11]];
  const a = FOX_BONES[up].at;
  const b = FOX_BONES[low].at;
  const front = parent === CHEST;
  const end = [a[0], 0, front ? 0.17 : -0.245];
  const r1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const r2 = [end[0] - b[0], end[1] - b[1], end[2] - b[2]];
  const l1 = Math.sqrt(r1[0] * r1[0] + r1[1] * r1[1] + r1[2] * r1[2]);
  const l2 = Math.sqrt(r2[0] * r2[0] + r2[1] * r2[1] + r2[2] * r2[2]);
  let [dx, dy, dz] = [paw[0] - h[0], paw[1] - h[1], paw[2] - h[2]];
  const far = Math.max(1e-4, Math.sqrt(dx * dx + dy * dy + dz * dz));
  const l = clamp(far, Math.abs(l1 - l2) + 0.02, (l1 + l2) * 0.998);
  dx /= far;
  dy /= far;
  dz /= far;
  const along = (l * l + l1 * l1 - l2 * l2) / (2 * l);
  const out1 = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  const dot = bx * dx + by * dy + bz * dz;
  const [ex, ey, ez] = [bx - dx * dot, by - dy * dot, bz - dz * dot];
  const m = Math.max(1e-6, Math.sqrt(ex * ex + ey * ey + ez * ez));
  const j = [h[0] + dx * along + (ex / m) * out1, h[1] + dy * along + (ey / m) * out1, h[2] + dz * along + (ez / m) * out1];
  points(out, up, r1, j[0] - h[0], j[1] - h[1], j[2] - h[2]);
  for (let k = 0; k < 3; k++) out[low * 12 + 9 + k] = j[k];
  points(out, low, r2, h[0] + dx * l - j[0], h[1] + dy * l - j[1], h[2] + dz * l - j[2]);
}

/** The bones as they are now, in the world. floor(x, z, y) as in `lives`. */
export function foxPose(fox, out, clock, floor) {
  const { v } = fox;
  const sit = smooth(fox.sit) * (1 - fox.curl);
  const curl = smooth(fox.curl);
  const up = (1 - sit) * (1 - curl);
  const go = smooth(v / 0.5) * up;
  const trots = smooth(fox.trots);
  const runs = smooth(fox.runs);
  const s = fox.step * Math.PI * 2;
  const breath = Math.sin(clock * 2.3) * 0.004 * (1 - go);
  // The ground under it: does it go up or down?
  const [fx, fz] = [Math.sin(fox.yaw), Math.cos(fox.yaw)];
  const [ya, yb] = [floor(fox.x + fx * 0.25, fox.z + fz * 0.25, fox.y + 0.7), floor(fox.x - fx * 0.25, fox.z - fz * 0.25, fox.y + 0.7)];
  const slope = Math.abs(ya - yb) > 0.5 ? 0 : Math.atan2(ya - yb, 0.5);

  const bounce = go * ((1 - runs) * (0.004 + 0.011 * trots) * Math.cos(s * 2 + 0.6) + runs * 0.032 * Math.sin(s + 0.4));
  const rock = go * runs * 0.15 * Math.sin(s + 1.7);
  const high = up * (0.37 - 0.035 * fox.low - 0.022 * go - 0.012 * runs) + sit * 0.115 + curl * 0.098 + bounce + breath;
  const back = up * -0.22 + sit * -0.15 + curl * -0.1;
  turn(out, 0, up * (rock + 0.06 * fox.low) - sit * 0.72 - slope * (1 - sit), curl * -0.75, fox.lean);
  out[9] = curl * -0.06;
  out[10] = high;
  out[11] = back;
  const about = up * -rock * 1.7 - sit * 0.1; // the back bends when it gallops
  turn(out, CHEST * 12, up * (rock + about + 0.06 * fox.low) - sit * 0.8 - slope * (1 - sit), curl * 0.35 + fox.look * 0.08 * (1 - curl), fox.lean * 0.7);
  put(out, CHEST, BODY);
  // The neck follows the head half the way.
  const down = fox.low * (1 - curl);
  const hy = fox.look * (1 - curl) * (1 - 0.3 * down) + curl * 2.35;
  const hp = lerp(lerp(fox.nod, 0.75, down), 0.25, curl) - 0.02 * go * Math.sin(s * 2) + 0.25 * fox.scratch;
  turn(out, NECK * 12, up * (down * 1.15 + go * 0.18 + runs * 0.35) - sit * 0.35 * (1 - fox.scratch) + sit * down * 0.5 + curl * 1.2 + fox.nod * 0.25 * up, hy * 0.5 + curl * 0.35, -fox.tilt * 0.4);
  put(out, NECK, CHEST);
  turn(out, HEAD * 12, hp, hy, fox.tilt + 0.35 * fox.scratch);
  put(out, HEAD, NECK);
  // The brush: straight out behind when it runs, hanging when it stands, round its feet when it sits, over its nose when it sleeps.
  const wag = Math.sin(clock * 1.9) * fox.swish + go * 0.07 * Math.sin(s);
  const hangs = up * (-0.62 + 0.42 * smooth(v / 2.2) + 0.12 * runs) - fox.low * 0.1 * up;
  turn(out, BRUSH * 12, hangs + sit * 0.02 + curl * 0.02, wag - fox.lean * 1.2 + sit * 0.85 + curl * -1.75, 0);
  put(out, BRUSH, BODY);
  turn(out, TIP * 12, hangs * 0.35 + up * 0.1 + sit * 0.03 + curl * 0.02, wag * 1.9 + sit * 1.75 + curl * -2.9, 0);
  put(out, TIP, BRUSH);

  LEGS.forEach((one, i) => {
    const side = one.paw[0] < 0 ? -1 : 1;
    // Where in its stride this leg is; it stands for `duty` of it and swings for the rest.
    const lands = lerp(lerp(one.walk, one.trot, trots), one.gallop, runs);
    const u = (fox.step + lands) % 1;
    const duty = lerp(lerp(0.62, 0.5, trots), 0.32, runs);
    const long = v < 0.05 ? 0 : v / paceOf(v); // metres per stride
    const stand = u < duty;
    const k = stand ? u / duty : (u - duty) / (1 - duty);
    const reach = long * duty * 0.5;
    const swing = 0.5 - 0.5 * Math.cos(k * Math.PI);
    Q[0] = one.paw[0] * (1 - 0.35 * go * trots);
    Q[1] = stand ? 0 : Math.sin(k * Math.PI) * (0.035 + 0.03 * trots + 0.05 * runs) * go;
    Q[2] = one.paw[2] + go * (stand ? lerp(reach, -reach, k) : lerp(-reach, reach, swing));
    const seat = one.front ? [side * 0.05, 0, 0.165] : [side * 0.105, 0, 0.055];
    const bed = one.front ? [side * 0.03 + 0.17, 0.02, 0.1] : [side * 0.03 + 0.15, 0.02, 0];
    for (let c = 0; c < 3; c++) Q[c] = Q[c] * up + seat[c] * sit + bed[c] * curl;
    // Every paw stands on what is under it: slopes, kerbs, steps.
    const under = floor(fox.x + fz * Q[0] + fx * Q[2], fox.z - fx * Q[0] + fz * Q[2], fox.y + 0.5) - fox.y;
    if (Math.abs(under) < 0.35) Q[1] += under * (1 - curl);
    let [bx, by, bz] = [0, 0, -1];
    if (!one.front) {
      bx = side * 0.45 * sit;
      by = 1.1 * sit;
      bz = -(1 - sit) + 0.25 * sit;
    }
    if (curl > 0) {
      // Asleep: they lie flat beside it.
      bx = lerp(bx, 1, curl);
      by = lerp(by, 0.1, curl);
      bz = lerp(bz, one.front ? -0.5 : 0.7, curl);
    }
    if (i === 2 && fox.scratch > 0) {
      // Behind the ear, quickly.
      const t = Math.sin(clock * 46);
      const c = fox.scratch;
      Q[0] = lerp(Q[0], -0.15, c);
      Q[1] = lerp(Q[1], 0.34 + 0.03 * t, c);
      Q[2] = lerp(Q[2], 0.1 + 0.035 * t, c);
      bx = lerp(bx, -1, c);
    }
    leg(out, one.up, one.front ? CHEST : BODY, Q, bx, by, bz);
  });

  // Out into the world.
  const [sy, cy] = [Math.sin(fox.yaw), Math.cos(fox.yaw)];
  for (let b = 0; b < COUNT; b++) {
    const o = b * 12;
    for (let c = 0; c < 3; c++) {
      const [x, z] = [out[o + c], out[o + 6 + c]];
      out[o + c] = cy * x + sy * z;
      out[o + 6 + c] = -sy * x + cy * z;
    }
    const [x, z] = [out[o + 9], out[o + 11]];
    out[o + 9] = cy * x + sy * z + fox.x;
    out[o + 10] += fox.y;
    out[o + 11] = -sy * x + cy * z + fox.z;
  }
  return out;
}
