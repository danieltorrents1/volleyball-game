// Work in Camlock, in sums: how far, how fast, how much, and when there is something to do again. And the ways everybody walks.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BEATS, DONER, HAULS, JOG, ROUTES, TROLLEY, TROUBLE, WALL, cool, countWalls, isSunk, newBag, newTrolley, newWalls, paint, payFor, shake, strangerAt, strangers, wallsOf,
} from '../shared/jobs.js';
import { HATS } from '../shared/constants.js';
import { GEAR, SLOTS } from '../shared/gear.js';
import { DOORS, PARTS_OF_TOWN, PLACES, ROUNDS, SUNK, WAYS, zoneAt } from '../shared/town.js';
import {
  LINES, NANS, PACE, RESIDENTS, SAYINGS, SMALL_TALK, answerTo, cornerAt, cornersOf, dayOf, errandOf, likeOf, metresBetween, nansDay, onward, setOff, stickFor, takesOn, wayBetween,
} from '../shared/wander.js';
import { WEAPONS } from '../shared/weapons.js';

const spot = (key) => PLACES.find((p) => p.key === key).p;
/** Ps a minute for somebody at a jog who knows every corner, walks 5% more than the shortest way and needs a moment at every door. */
const LEG = (metres, pace = 1) => (metres * 1.05) / (JOG * pace) + 1.2;
function doners() {
  let ps = 0;
  let secs = 0;
  ROUTES.forEach((r, i) => {
    const bag = newBag(i);
    cool(bag, LEG(r.metres));
    ps += payFor(bag);
    secs += LEG(r.metres) * 2;
  });
  return (ps / secs) * 60;
}
function trolleys(hour = 3600) {
  const taken = SUNK.map(() => -1);
  let [x, , z] = spot('rack');
  let ps = 0;
  let t = 0;
  while (t < hour) {
    let best = -1;
    let near = 1e9;
    SUNK.forEach(([sx, sz], k) => {
      const d = metresBetween(x, z, sx, sz);
      if (d < near && isSunk(k, taken[k], t + d / JOG)) [near, best] = [d, k];
    });
    if (best < 0) {
      t++;
      continue;
    }
    t += LEG(near) + 1.3;
    taken[best] = t;
    t += LEG(HAULS[best].metres, TROLLEY.pace) + 1.3;
    ps += HAULS[best].pay;
    [x, , z] = spot('rack');
  }
  return (ps / t) * 60;
}

test('a hot doner: the quicker and the calmer the better, and a cold one still brings something', () => {
  ROUTES.forEach((r, i) => {
    assert.ok(r.metres > 25 && r.metres < 110, `${DOORS[i].name}: ${r.metres} m`);
    const bag = newBag(i);
    const full = payFor(bag);
    for (let t = 0; t < r.par; t += 1 / 60) cool(bag, 1 / 60);
    assert.ok(Math.abs(bag.heat - 0.5) < 0.01 && Math.abs(payFor(bag) - r.pay) <= 1, 'half warm at the time of somebody who knows the town');
    shake(bag, DONER.blow);
    const shaken = payFor(bag);
    shake(bag, 5);
    assert.ok(full > r.pay && shaken < r.pay && payFor(bag) < shaken && payFor(bag) >= 1);
    cool(bag, 1000);
    assert.equal(bag.heat, 0);
  });
  const pays = ROUTES.map((r) => Math.round(r.pay));
  assert.ok(Math.min(...pays) >= 12 && Math.max(...pays) <= 30, pays.join());
});

test('trolleys: each comes back on its own timetable, never two for one, never none for good', () => {
  assert.equal(HAULS.length, SUNK.length);
  for (const h of HAULS) assert.ok(h.pay >= 28 && h.pay <= 50, h.pay);
  for (let k = 0; k < SUNK.length; k++) {
    assert.ok(isSunk(k, -1, 0), 'all of them are there when the town opens');
    let taken = -1;
    let n = 0;
    let last = -1e9;
    for (let t = 0; t < 7200; t++) {
      if (!isSunk(k, taken, t)) continue;
      if (n > 1) assert.ok(t - last >= TROLLEY.every - 1 && t - last <= TROLLEY.every + 1, `trolley ${k} after ${t - last} s`);
      taken = t;
      last = t;
      n++;
    }
    assert.ok(n >= 30 && n <= 32, `trolley ${k}: ${n} times in two hours`);
    assert.ok(!isSunk(k, 500, 400), 'nothing is there before it has been taken');
  }
  assert.equal(payFor(newTrolley(3)), HAULS[3].pay);
});

test('doners and trolleys: 40 to 65 Ps a minute, and neither is much better than the other', () => {
  const [a, b] = [doners(), trolleys()];
  for (const n of [a, b]) assert.ok(n > 40 && n < 65, `${a.toFixed(1)} and ${b.toFixed(1)}`);
  assert.ok(Math.max(a, b) / Math.min(a, b) < 1.5);
});

test('trouble: always the same faces in the same order, on the road only, the harder the dearer', () => {
  const all = Array.from({ length: strangers }, (_, n) => strangerAt(n));
  assert.equal(new Set(all.map((s) => s.name)).size, strangers);
  assert.deepEqual(strangerAt(strangers + 2).name, all[2].name);
  for (const s of all) {
    assert.ok(s.pay === TROUBLE.pay[s.level] && HATS.some((h) => h.key === s.look) && WEAPONS[s.weapon] && BEATS[s.beat], s.name);
    s.kit.forEach((n, slot) => assert.ok(n >= 0 && n < GEAR[SLOTS[slot]].length));
  }
  assert.deepEqual(TROUBLE.pay, [...TROUBLE.pay].sort((a, b) => a - b));
  assert.ok(TROUBLE.stays < TROUBLE.every);
  for (const [key, names] of Object.entries(BEATS)) {
    const beat = cornersOf(names);
    beat.forEach((c, i) => {
      const next = beat[(i + 1) % beat.length];
      const [x, z] = WAYS.nodes[c];
      assert.equal(zoneAt(x, 1, z), 'road', `${key}: ${WAYS.names[c]}`);
      const way = wayBetween(c, next);
      assert.ok(way.every((n) => zoneAt(WAYS.nodes[n][0], 1, WAYS.nodes[n][1]) === 'road'), `${key}: from ${WAYS.names[c]} to ${WAYS.names[next]}`);
    });
  }
});

test('walls: four to paint, the fifth goes to whoever has most of them, the one of the Cage to nobody', () => {
  const walls = newWalls();
  assert.deepEqual(walls.map((w) => w.how).sort(), ['cage', 'most', 'paint', 'paint', 'paint', 'paint']);
  const paints = walls.filter((w) => w.how === 'paint').map((w) => w.key);
  const by = (key) => ({ key, name: [0, 0], color: 0, face: key, who: 'x', hat: 0, skin: 0 });
  const market = () => walls.find((w) => w.how === 'most').by?.key ?? null;
  assert.ok(paint(walls, paints[0], by(1)));
  assert.equal(market(), 1);
  assert.ok(!paint(walls, paints[0], by(1)), 'it is theirs already');
  paint(walls, paints[1], by(2));
  assert.equal(market(), 1, 'as many as somebody else is not more');
  paint(walls, paints[2], by(2));
  assert.equal(market(), 2);
  assert.deepEqual([wallsOf(walls, 1), wallsOf(walls, 2)], [1, 3]);
  for (const key of [undefined, 'nowhere', walls.find((w) => w.how === 'cage').key, walls.find((w) => w.how === 'most').key]) assert.ok(!paint(walls, key, by(3)));
  walls.forEach((w) => {
    w.by = null;
  });
  countWalls(walls);
  assert.equal(market(), null);
  assert.ok(PARTS_OF_TOWN.filter((a) => a.wall.by === 'paint').every((a) => zoneAt(a.wall.stand[0], 1, a.wall.stand[2]) === 'road'));
  // All five for a whole hour bring less than ten minutes of work, whoever holds them.
  assert.ok((5 * 3600) / WALL.every < 10 * 65 * 2);
});

test('every way leads there: from any corner to any other, without the gates of the lock', () => {
  const narrow = new Set(WAYS.edges.filter((e) => e[3]).map((e) => `${Math.min(e[0], e[1])} ${Math.max(e[0], e[1])}`));
  const gate = WAYS.from.map((list) => list.every((e) => WAYS.edges[e][3]));
  assert.equal(gate.filter((g) => g).length, 4);
  for (let a = 0; a < WAYS.nodes.length; a++) {
    // Whoever stands beside a gate starts from the towpath, and whoever wants to go over it can.
    if (gate[a]) assert.ok(!gate[cornerAt(...WAYS.nodes[a])] && wayBetween(cornerAt(-4.9, 20), a, true).length > 3);
    for (let b = 0; b < WAYS.nodes.length; b++) {
      if (gate[a] || gate[b]) continue;
      const way = wayBetween(a, b);
      assert.ok(way[0] === a && way.at(-1) === b, `${WAYS.names[a]} to ${WAYS.names[b]}`);
      for (let i = 1; i < way.length; i++) assert.ok(!narrow.has(`${Math.min(way[i], way[i - 1])} ${Math.max(way[i], way[i - 1])}`));
    }
  }
  for (const round of Object.values(ROUNDS)) assert.ok(cornersOf(typeof round === 'string' ? round : round.way ?? round.join(' ')).every((c) => c >= 0));
  assert.equal(cornerAt(...WAYS.nodes[17]), 17);
});

test('walking: there in the time it takes, round whoever stands in the way, and lost when there is no getting through', () => {
  const walk = (from, to, others = [], wall = null) => {
    let [x, z] = from;
    const way = setOff(x, z, to);
    const out = [0, 0];
    for (let t = 0; t < 60; t += 0.1) {
      if (onward(way, x, z, 0.1, out, others)) return t;
      assert.ok(Math.hypot(...out) < 1 + 1e-9 && Math.hypot(...out) > 0.39);
      if (way.lost) return -t;
      const [nx, nz] = [x + out[0] * JOG * 0.1, z + out[1] * JOG * 0.1];
      if (wall === null || !wall(nx, nz)) [x, z] = [nx, nz];
    }
    return Infinity;
  };
  const [from, to] = [spot('doner'), DOORS[3].p].map((p) => [p[0], p[2]]);
  const secs = walk(from, to);
  assert.ok(secs * JOG < metresBetween(from[0], from[1], to[0], to[1]) * 1.15, `${secs} s`);
  assert.ok(walk([-4.9, 38], [-4.9, 21], [[-4.9, 30]]) < 5);
  const stuck = walk([-4.9, 38], [-4.9, 21], [], (x, z) => z < 30);
  assert.ok(stuck < 0 && stuck > -8, `${stuck}`);
  assert.equal(walk(from, from), 0);
  for (const v of [1, 1.7, 3, 5.4, 7]) assert.ok(stickFor(v) > 0 && stickFor(v) <= 1);
  assert.ok(stickFor(1.7) < stickFor(3) && PACE.stroll < PACE.jog);
});

test('those who live here: a day each, all errands lead somewhere, and everybody goes home in the end', () => {
  const kinds = PLACES.map((p) => p.key);
  for (let n = 0; n < RESIDENTS.length; n++) {
    const who = likeOf(n);
    assert.ok(who.level >= 0 && who.level <= 3 && WEAPONS[who.weapon] && who.cash > 0 && who.cash < 25, who.name);
    for (let start = 0; start < 8; start++) {
      const day = dayOf(n, start);
      assert.equal(day.at(-1), 'tube');
      for (const text of day) {
        const { what, goal, secs, yaw } = errandOf(text, n, n + start);
        assert.ok(what === 'paint' || what === 'run' || what === 'statue' || kinds.includes(what), text);
        assert.ok([goal[0], goal[1], secs, yaw].every(Number.isFinite), text);
      }
    }
  }
  assert.equal(new Set(RESIDENTS).size, RESIDENTS.length);
  assert.ok(!RESIDENTS.includes(NANS));
  nansDay().push('x');
  assert.ok(!nansDay().includes('x'));
  // Whatever is said to them, they have something to say back, and it is one of the lines there are.
  const lines = Object.values(LINES);
  for (let i = 0; i < SAYINGS; i++) for (const mate of [true, false]) for (const hurt of [true, false]) assert.ok(lines.includes(answerTo(i, mate, hurt)));
  assert.ok(SMALL_TALK.every((i) => lines.includes(i)));
  assert.deepEqual([takesOn(0, 1), takesOn(2, 2), takesOn(3, 2)], [true, false, true]);
});
