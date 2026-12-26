// The people of Camlock whom nobody plays: they get everywhere on foot, through nothing and nobody, and mind whoever is played.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Extras } from '../client/street/extras.js';
import { DAY, KEEPERS, PASSERS, REFEREE, moves, newFolk, newPlace, poses, whereabouts } from '../shared/crowd.js';
import { Ground, MAPS } from '../shared/maps.js';
import { gathers, hears, newShow, referees, thrills, watches } from '../shared/onlookers.js';
import { SKELETON } from '../shared/skeleton.js';
import { WAYS } from '../shared/town.js';

const ground = new Ground(MAPS.town);
const floor = (x, z) => ground.floor(x, z, 2.2)?.y ?? 0;
const free = (x, z) => ground.clear([x, 1.1, z], [x + 0.01, 0.55, z]);
const at = (o) => [o.walker.x, o.walker.z];
const gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** What somebody 0.4 m wide touches there: the first box, or undefined. */
const touches = (x, z, r = 0.2) => ground.boxes.find((b) => {
  const y = floor(x, z);
  if (b.tag === 'ground' || b.tag === 'steps' || b.ay[1] < 0.999 || b.c[1] + b.h[1] < y + 0.35 || b.c[1] - b.h[1] > y + 1.7) return false;
  const [dx, dz] = [x - b.c[0], z - b.c[2]];
  return Math.abs(dx * b.ax[0] + dz * b.ax[2]) < b.h[0] + r && Math.abs(dx * b.az[0] + dz * b.az[2]) < b.h[2] + r;
});

test('everybody walks their round through nothing and nobody, and is back where they were a day later', () => {
  const o = newPlace();
  const track = PASSERS.map((p, n) => {
    const list = [];
    for (let t = 0; t < DAY; t += 0.5) {
      whereabouts(n, t, o);
      const box = o.spot === null ? touches(o.x, o.z) : undefined;
      assert.ok(box === undefined, `${n} ${p.look} walks through ${box?.tag} at ${o.x.toFixed(1)}, ${o.z.toFixed(1)}`);
      list.push([o.x, o.z]);
    }
    whereabouts(n, 17.3, o);
    const then = [o.x, o.z];
    whereabouts(n, 17.3 + DAY, o);
    assert.ok(gap(then, [o.x, o.z]) < 1e-6);
    return list;
  });
  for (let a = 0; a < track.length; a++) {
    for (let b = 0; b < a; b++) track[a].forEach((p, i) => assert.ok(gap(p, track[b][i]) > 0.5, `${a} and ${b} walk through each other at second ${i / 2}`));
  }
});

test('bones keep their length, hands stay on arms, and feet stand where they were put down', () => {
  const o = newFolk(PASSERS[7], 7, 907);
  const out = new Float64Array(49 * 12);
  // Heel and ball of both feet
  const soles = ['RightFoot', 'LeftFoot'].flatMap((name) => [-0.05, 0.1].map((z) => [SKELETON.findIndex((b) => b.name === name) * 12, z]));
  let last = null;
  let slides = 0;
  let pictures = 0;
  for (let t = 20; t < 40; t += 1 / 60) {
    moves(o, 1 / 60, t, [], null, floor, free);
    poses(o, out);
    SKELETON.forEach((bone, i) => {
      if (bone.parent < 0) return;
      const p = SKELETON[bone.parent];
      const rest = Math.hypot(...bone.rest.map((v, k) => v - p.rest[k]));
      const now = Math.hypot(...[9, 10, 11].map((k) => out[i * 12 + k] - out[bone.parent * 12 + k]));
      assert.ok(Math.abs(now - rest) < 0.02, `${bone.name} is ${now.toFixed(3)} m from ${p.name}, and not ${rest.toFixed(3)}`);
    });
    // Heel or ball of one foot or the other always stands.
    const now = soles.map(([b, z]) => [0, 6].map((r) => out[b + r + 1] * -0.07 + out[b + r + 2] * z + out[b + 9 + r / 3]));
    if (last) {
      pictures++;
      const least = Math.min(...now.map((p, i) => gap(p, last[i])));
      assert.ok(Number.isFinite(least));
      if (least > 0.002) slides++;
    }
    last = now;
  }
  assert.ok(slides < pictures * 0.02, `in ${slides} of ${pictures} pictures no foot stands still`);
});

test('whoever is about to be walked into steps aside, and hurries off when a weapon is out', () => {
  // Down the pavement of the High Street, straight at whoever comes.
  const o = newFolk(PASSERS[0], 0, 900);
  const place = newPlace();
  let t = 0;
  while (whereabouts(0, t, place).spot !== null || place.left < 8) t += 0.5;
  for (let k = 0; k < 30; k++) moves(o, 1 / 60, (t += 1 / 60), [], null, floor, free);
  const me = { id: 1, x: 0, z: 0, h: 1.6, vx: -Math.sin(place.yaw) * 2, vz: -Math.cos(place.yaw) * 2, armed: false, name: false };
  whereabouts(0, t + 2, place);
  [me.x, me.z] = [place.x - me.vx * 2, place.z - me.vz * 2];
  let least = 9;
  for (let k = 0; k < 240; k++) {
    me.x += me.vx / 60;
    me.z += me.vz / 60;
    moves(o, 1 / 60, (t += 1 / 60), [me], null, floor, free);
    least = Math.min(least, gap(at(o), [me.x, me.z]));
  }
  assert.ok(least > 0.42, `they come within ${least.toFixed(2)} m`);

  Object.assign(me, { x: o.walker.x + 3, z: o.walker.z + 1, vx: 0, vz: 0, armed: true });
  const before = gap(at(o), [me.x, me.z]);
  for (let k = 0; k < 240; k++) moves(o, 1 / 60, (t += 1 / 60), [me], null, floor, free);
  assert.ok(gap(at(o), [me.x, me.z]) > before + 3, 'they stay where they are');
  // And when it is gone they are back on their round after a while, on foot.
  let last = at(o);
  for (let k = 0; k < 60 * 50; k++) {
    moves(o, 1 / 60, (t += 1 / 60), [], null, floor, free);
    assert.ok(gap(last, at(o)) < 5 / 60, 'they jump');
    last = at(o);
  }
  whereabouts(0, t, place);
  assert.ok(gap(at(o), [place.x, place.z]) < 0.05, 'they never get back');
});

const cage = (phase) => ({ on: phase === '' || phase === 'called' ? null : { phase, crowd: 10, won: phase === 'over' ? 0 : -1 }, list: phase === 'called' ? [1] : [] });
const phaseAt = (u) => (u < 1 ? '' : u < 45 ? 'called' : u < 50 ? 'count' : u < 100 ? 'fight' : u < 106 ? 'over' : '');

test('fourteen people run blindly through the streets: nobody trembles, gets into a wall or steps into the canal, and hardly anybody is run through', () => {
  const extras = new Extras(ground, { passers: PASSERS.length, far: 45, lazy: [] });
  let seed = 777;
  const luck = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; }; // the same every time
  const ways = WAYS.nodes.map(() => []);
  for (const [a, b] of WAYS.edges) { ways[a].push(b); ways[b].push(a); }
  const ends = ways.map((w, i) => i).filter((i) => ways[i].length > 0);
  const run = Array.from({ length: 14 }, (_, i) => {
    const from = ends[Math.floor(luck() * ends.length)];
    const [x, z] = WAYS.nodes[from];
    return { to: from, x, z, pace: 1.6 + luck() * 3.6, body: { id: i + 1, pid: i + 1, alive: true, floor: 0, away: i > 2, pos: new Float32Array(33), vel: [0, 0, 0] } };
  });
  const view = { dt: 1 / 30, t: 0, clock: 0, fighters: run.map((r) => r.body) };
  const was = new Map();
  const seen = { all: 0, trembles: 0, wall: 0, water: 0, jumps: 0, through: 0 };
  for (let n = 0; n < 7200; n++) {
    view.t += view.dt;
    view.clock = view.t;
    for (const r of run) {
      let [dx, dz] = [WAYS.nodes[r.to][0] - r.x, WAYS.nodes[r.to][1] - r.z];
      const d = Math.hypot(dx, dz);
      if (d < 0.8) { r.to = ways[r.to][Math.floor(luck() * ways[r.to].length)]; r.pace = 1.6 + luck() * 3.6; } else [dx, dz] = [dx / d, dz / d];
      const { vel, pos } = r.body;
      vel[0] += (dx * r.pace - vel[0]) * 0.12;
      vel[2] += (dz * r.pace - vel[2]) * 0.12;
      r.x += vel[0] * view.dt;
      r.z += vel[2] * view.dt;
      const y = ground.floor(r.x, r.z, 3)?.y ?? 0;
      pos.set([r.x, y + 1.6, r.z]);
      pos.set([r.x, y + 0.95, r.z], 6);
    }
    extras.look(view, run[0].x + 1.5, 1.8, run[0].z + 2, () => true);
    for (const { i, o, me } of extras.slots) {
      const w = o.walker;
      if (me.x > 1e5 || w.fresh || o.n < 0) { was.delete(i); continue; }
      seen.all++;
      const l = was.get(i) || { x: w.x, z: w.z, ax: o.ax, az: o.az, dx: 0, dz: 0 };
      const now = { x: w.x, z: w.z, ax: o.ax, az: o.az, dx: o.ax - l.ax, dz: o.az - l.az };
      was.set(i, now);
      if (now.dx * l.dx + now.dz * l.dz < -1e-4) seen.trembles++;
      if (Math.hypot(w.x - l.x, w.z - l.z) > 0.25) seen.jumps++;
      if (!ground.clear([w.x, w.y + 1.1, w.z], [w.x + 0.01, w.y + 0.5, w.z])) seen.wall++;
      if ((ground.floor(w.x, w.z, 2.2)?.y ?? -9) < -0.5 && Math.hypot(o.ax, o.az) > 0.05) seen.water++;
      for (const r of run) if (Math.hypot(r.x - w.x, r.z - w.z) < 0.22) seen.through++;
    }
  }
  assert.ok(seen.all > 100000, JSON.stringify(seen));
  assert.deepEqual([seen.wall, seen.water, seen.jumps], [0, 0, 0], JSON.stringify(seen));
  assert.ok(seen.trembles < 250 && seen.through < 15, JSON.stringify(seen)); // it was thousands when they weighed one side against the other anew in every frame
});

test('a bout brings ten of them to the Cage, round the fence and not through it, and then they go home', () => {
  for (const [start, count, most] of [[0, 18, 9], [96, 18, 9], [150, 9, 5], [60, 5, 2]]) {
    const all = PASSERS.slice(0, count).map((who, n) => newFolk(who, n, 900 + n));
    const show = newShow();
    const sight = {};
    const dt = 1 / 20;
    const acts = new Set();
    let there = 0;
    const last = [];
    for (let u = 0; u < 215; u += dt) {
      const t = start + u;
      hears(show, cage(phaseAt(u)), t);
      gathers(show, all, t);
      if (Math.abs(u - 60) < dt / 2) thrills(show, 'cheer', t);
      if (Math.abs(u - 70) < dt / 2) thrills(show, 'nasty', t);
      let now = 0;
      all.forEach((o, i) => {
        const fresh = o.walker.fresh;
        moves(o, dt, t, [], o.goal && !o.goal.home ? watches(show, o, t, sight) : null, floor, free);
        const [x, z] = at(o);
        if (!fresh) assert.ok(gap(last[i], [x, z]) < 2.2 * dt, `${i} jumps at ${u.toFixed(1)} s`);
        last[i] = [x, z];
        if (!o.goal) return;
        assert.ok(!(x > -25 - 14 && x < -25 && z > 10.5 && z < 20.5), `${i} is inside the Cage`);
        if (o.goal.spot && o.place.spot) { now++; acts.add(o.act); }
      });
      if (u < 100) there = Math.max(there, now);
    }
    assert.ok(there >= most, `only ${there} of ${count} come`);
    assert.ok(all.every((o) => o.goal === null), 'everybody is home again');
    if (count === 18) for (const act of ['film', 'cheer', 'clap', 'turnaway']) assert.ok(acts.has(act), `nobody does ${act}`);
  }
});

test('Pat puts her sign up before the whistle, and somebody stands behind every counter', () => {
  const show = newShow();
  const sight = {};
  const pat = newFolk(REFEREE, -1, 939);
  const acts = [];
  for (let u = 40; u < 112; u += 1 / 30) {
    hears(show, cage(phaseAt(u)), u);
    moves(pat, 1 / 30, u, [], referees(show, u, sight), floor, free);
    if (acts.at(-1) !== pat.act) acts.push(pat.act);
    assert.equal(pat.hand, 'sign');
  }
  assert.deepEqual(acts, ['sign', 'stop', 'begin', 'sign', 'over', 'sign']);
  for (const key of ['doner', 'cafe', 'tools', 'norf', 'barber', 'quid', 'gym', 'garage', 'laces', 'vintage', 'bally', 'kicks', 'boot']) assert.ok(KEEPERS.some((k) => k.key === key), key);
});
