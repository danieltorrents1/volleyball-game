// The open district: can everybody get everywhere, and do shops, doors and murals stand where one can reach them?
import test from 'node:test';
import assert from 'node:assert/strict';
import { Ground, MAPS } from '../shared/maps.js';
import { ARCHES, BANDOS, DOORS, PARTS_OF_TOWN, PLACES, ROOM, ROOMS, ROUNDS, SUNK, WAYS, houseOf, partAt, town, zoneAt } from '../shared/town.js';

const ground = new Ground(town);
const HIP = 0.78; // whatever is lower than this can be stepped on
const SHOULDER = 1.3;

/** What stands within r of a point on the ground, or ''. */
function near([x, , z], r = 0.3) {
  const floor = ground.floor(x, z, 2.2);
  if (!floor) return 'nothing to stand on';
  if (floor.y > 0.5) return `stands on ${floor.b.tag}`;
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const hit = ground.ray([x, floor.y + HIP, z], [Math.sin(a), 0, Math.cos(a)], r);
    if (hit) return `${hit.b.tag} in the way`;
  }
  return '';
}

test('the town is a map like any other, but not one of the rotation', () => {
  assert.equal(MAPS.town, town);
  assert.ok(town.boxes.length < 320, `${town.boxes.length} boxes`);
  for (const b of town.boxes) for (const i of [0, 1, 2]) assert.ok(b.h[i] > 0, `${b.tag} is inside out`);
  for (const b of town.boxes) assert.ok(Math.abs(b.c[0]) - 60 < 0 && Math.abs(b.c[2]) < 60);
});

test('every way can be walked, by somebody with shoulders', () => {
  for (const [a, b, l] of WAYS.edges) {
    const [p, q] = [WAYS.nodes[a], WAYS.nodes[b]];
    const name = `${WAYS.names[a]} to ${WAYS.names[b]}`;
    const [dx, dz] = [(q[0] - p[0]) / l, (q[1] - p[1]) / l];
    let y = ground.floor(p[0], p[1], 2.2)?.y ?? NaN;
    const from = y;
    for (let s = 0; s <= l; s += 0.25) {
      const floor = ground.floor(p[0] + dx * s, p[1] + dz * s, y + 0.6);
      assert.ok(floor && Math.abs(floor.y - y) < 0.4, `${name}: no way on after ${s} m`);
      y = floor.y;
    }
    for (const side of [-0.33, 0, 0.33]) {
      for (const h of [HIP, SHOULDER]) {
        const [o, e] = [[p[0] - dz * side, from + h, p[1] + dx * side], [q[0] - dz * side, y + h, q[1] + dx * side]];
        assert.ok(ground.clear(o, e), `${name}: something in the way`);
      }
    }
  }
  const seen = new Set([0]);
  const todo = [0];
  while (todo.length) {
    const n = todo.pop();
    for (const e of WAYS.from[n]) {
      const o = WAYS.edges[e][0] === n ? WAYS.edges[e][1] : WAYS.edges[e][0];
      if (!seen.has(o)) todo.push(o);
      seen.add(o);
    }
  }
  assert.equal(seen.size, WAYS.nodes.length, 'every corner is connected');
});

test('passers-by never have to jump', () => {
  const linked = (a, b) => WAYS.edges.some(([p, q, , thin]) => !thin && ((p === a && q === b) || (p === b && q === a)));
  for (const round of ROUNDS) {
    const list = round.split(' ').map((n) => WAYS.names.indexOf(n));
    list.forEach((a, i) => assert.ok(a >= 0 && linked(a, list[(i + 1) % list.length]), `${WAYS.names[a]} in ${round}`));
  }
});

test('one can stand at every counter, front door and wall', () => {
  for (const p of PLACES) assert.equal(near(p.p), '', p.key);
  for (const d of DOORS) assert.equal(near(d.p), '', d.name);
  for (const a of PARTS_OF_TOWN) assert.equal(near(a.wall.stand), '', a.key);
  town.spawns.forEach((p, i) => assert.equal(near(p), '', `spawn ${i}`));
  for (const [x, z] of SUNK) assert.equal(ground.floor(x, z, 0.3)?.b.tag, 'bed', `trolley at ${x}, ${z}`);
  assert.equal(new Set(PLACES.map((p) => p.key)).size, PLACES.length);
  assert.ok(ARCHES.some((a) => a.what === 'gym' && a.open));
});

test('eight bandos of two flats each, and every flat a room of its own that nobody gets into', () => {
  assert.equal(BANDOS.length, 8);
  assert.equal(new Set(BANDOS.map((b) => b.n)).size, 8);
  assert.equal(ROOMS.length, 16);
  BANDOS.forEach((b, i) => assert.ok(b.room === ROOMS[i] && houseOf(i) === i && houseOf(i + 8) === i));
  for (const [x, y, z] of ROOMS) {
    assert.equal(zoneAt(x, y + 1, z), 'safe');
    assert.equal(ROOMS.filter((r) => Math.hypot(r[0] - x, r[2] - z) < 8).length, 1, 'two rooms in one');
    for (const spot of ['door', 'tin', 'shelf', 'bench', 'bed', 'weights', 'sofa']) {
      const p = ROOM[spot];
      assert.equal(ground.floor(x + p[0], z + p[2], y + 1)?.y, y, spot);
    }
    for (const d of [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]]) assert.ok(ground.ray([x, y + 1, z], d, 4), 'a wall all round');
  }
});

test('the whole district belongs to one part of town or another', () => {
  for (const p of PLACES) assert.ok(partAt(p.p[0], p.p[2]).name);
  assert.equal(partAt(-30, -20).key, 'market');
  assert.equal(partAt(30, 22).key, 'row');
  assert.equal(partAt(0, 20).key, 'high');
});
