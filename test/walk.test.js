// Out in the streets: walking about with the weapon in the coat, drawing it, the first blow, the canal, and a ground as big as a district.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ANKLE, BTN, DT, PART } from '../shared/constants.js';
import { AWAY } from '../shared/fighter.js';
import { GAIT, paceOf } from '../shared/gait.js';
import { Ground, MAPS } from '../shared/maps.js';
import { Sim } from '../shared/sim.js';
import { attack, block, dodge, duel, hop, press, release, tap } from './duel.js';

const NO_NEWS = ['spawn', 'pad'];
/** Somebody alone in the town, and a way to let time go by: go(secs, mx, mz) returns what has happened, each event with its time. */
function out({ p = [16, 0, -9], yaw = 0, weapon = 'knife', away = true, walk = 0, ...more } = {}) {
  const sim = new Sim({ map: 'town' });
  const f = sim.spawn({ pid: 0, p, yaw, weapon, away, walk, ...more });
  const go = (secs, mx = 0, mz = 0, each = null) => {
    const news = [];
    for (let i = 0; i < Math.round(secs / DT); i++) {
      f.input.mx = mx;
      f.input.mz = mz;
      if (mx || mz) f.input.yaw = Math.atan2(mx, mz);
      sim.step();
      for (const e of sim.events) if (!NO_NEWS.includes(e.k)) news.push({ t: (i + 1) * DT, ...e });
      sim.events.length = 0;
      if (each) each(i);
    }
    return news;
  };
  go(0.3);
  return { sim, f, go };
}
const speed = (f) => Math.hypot(f.pelvis.vx, f.pelvis.vz);
const has = (news, k) => news.some((e) => e.k === k);

/**
 * Sends them along points [x, z] and watches: how far a foot slides that stands flat on the ground, how hard the head is jerked up or down,
 * for how long they do anything but walk, and whether they get there.
 */
function walked({ at, to, m = 0.5, weapon = 'knife', away = true, walk = 0, limit = 30 }) {
  const { sim, f } = out({ p: at, yaw: Math.atan2(to[0][0] - at[0], to[0][1] - at[2]), weapon, away, walk });
  const told = { slid: 0, jerk: 0, off: 0, there: false, secs: 0, f, sim, tops: [] };
  const stood = [null, null];
  const place = [0, 0, 0];
  let n = 0;
  let head = null;
  while (n < to.length && told.secs < limit) {
    const dx = to[n][0] - f.pelvis.x;
    const dz = to[n][1] - f.pelvis.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.25) {
      n++;
      told.tops.push(f.ground.y);
      continue;
    }
    f.input.mx = (dx / d) * m;
    f.input.mz = (dz / d) * m;
    sim.step();
    sim.events.length = 0;
    told.secs += DT;
    if (!f.gait.on) told.off += DT;
    f.feet.forEach((foot, k) => {
      if (!f.gait.on || foot.t < 1 || foot.heel > 0.02) return (stood[k] = null);
      f.parts[k ? PART.SHIN_L : PART.SHIN_R].point(ANKLE, place);
      if (stood[k] === null) return (stood[k] = [...place]);
      return (told.slid = Math.max(told.slid, Math.hypot(place[0] - stood[k][0], place[2] - stood[k][2])));
    });
    const { vy } = f.parts[PART.HEAD];
    if (head !== null) told.jerk = Math.max(told.jerk, Math.abs(vy - head) / DT);
    head = vy;
  }
  told.there = n === to.length;
  return told;
}

// ---------------------------------------------------------------- the weapon in the coat

test('nobody has the weapon in the coat unless a mode says so', () => {
  const sim = new Sim({ map: 'shop' });
  const f = sim.spawn({ pid: 0, p: [0, 0, 0], weapon: 'bat' });
  assert.ok(!f.away && f.walk === 0 && f.w.key === 'bat');
});

test('the weapon comes out of the coat as it went in, in a third of a second, and everybody else sees fists', () => {
  const { sim, f, go } = out({ weapon: 'pistol', away: false });
  f.arm('pistol', 3, null, 2);
  f.weapon.ammo = 3;
  assert.ok(f.tuck());
  assert.deepEqual(sim.events.map((e) => [e.k, e.f, e.w]), [['tuck', f.id, f.w.id]], 'told at once');
  sim.events.length = 0;
  assert.equal(go(AWAY.tuck + 0.02).length, 0, 'and only once');
  assert.ok(f.away && f.w.key === 'fists' && f.weapon === null && f.carried.w.key === 'pistol');
  assert.ok(f.pull());
  assert.equal(sim.events.find((e) => e.k === 'draw').w, f.carried.w.id);
  go(AWAY.draw - 0.05);
  assert.ok(f.act && f.act.kind === 'draw', 'still at it');
  go(0.08);
  assert.ok(!f.away && f.act === null);
  assert.deepEqual([f.weapon.w.key, f.weapon.ammo, f.weapon.care], ['pistol', 3, 2]);
});

test('X puts it away and gets it out again; a stroke only draws, and strikes nobody', () => {
  const { f, go } = out();
  f.input.buttons = BTN.DRAW;
  assert.ok(has(go(0.5), 'draw') && !f.away);
  f.input.buttons = 0;
  go(0.1);
  f.input.buttons = BTN.DRAW;
  assert.ok(has(go(0.5), 'tuck') && f.away);
  f.input.buttons = 0;
  attack('chestR')(f.input);
  const news = go(0.8);
  assert.ok(has(news, 'draw') && !has(news, 'swing') && !f.away);
  attack('chestR')(f.input);
  assert.ok(has(go(0.6), 'swing'), 'the next one does strike');
});

test('bare hands go up and down the same way', () => {
  const { f, go } = out({ weapon: 'fists' });
  const high = () => f.parts[PART.FORE_R].point([0, -0.17, 0])[1] - f.chest.y;
  go(0.5);
  assert.ok(high() < -0.35, 'arms down');
  assert.ok(f.pull());
  go(0.5);
  assert.ok(!f.away && high() > 0, 'fists up');
  assert.ok(f.tuck());
  go(0.9);
  assert.ok(f.away && high() < -0.35);
});

test('there are moments for putting it away, and others', () => {
  const now = (o, secs = 0) => {
    const r = duel({ secs, ...o });
    return r.b.tuck();
  };
  assert.ok(now({}), 'nothing going on');
  assert.ok(!now({ secs: 0.1, B: [[0, attack('chestR')]] }), 'striking');
  assert.ok(!now({ secs: 0.1, B: [[0, block()]] }), 'guard up');
  assert.ok(!now({ secs: 0.3, B: hop(0) }) && !now({ secs: 0.5, B: hop(0) }), 'in the air');
  assert.ok(!now({ setup: (sim, a, b) => b.stagger(0.5) }), 'stunned');
  assert.ok(!now({ setup: (sim, a, b) => b.knockDown(1) }), 'on the floor');
  const after = (secs) => duel({ a: 'fists', d: 1, secs, A: [[0, attack('chest')]] });
  for (const secs of [1, 1.4]) assert.ok(!after(secs).b.tuck() && !after(secs).a.tuck(), 'neither of the two so soon after a blow');
  const r = after(2.4);
  assert.ok(r.saw('hit', r.b) && r.b.tuck() && r.a.tuck());
});

test('a stroke while putting it away takes it back at once', () => {
  const r = duel({ d: 1.4, secs: 1.2, B: [[0, (o) => (o.buttons |= BTN.DRAW)], [0.1, release(BTN.DRAW)], [0.15, attack('chestR')]] });
  assert.ok(r.saw('tuck', r.b) && r.saw('swing', r.b) && !r.b.away);
});

test('with the hands down one can get out of the way, but neither guard nor strike nor shout', () => {
  const { sim, f, go } = out();
  f.earn(9);
  f.input.buttons = BTN.BLOCK | BTN.HYPE;
  assert.equal(go(0.4).length, 0);
  assert.ok(f.guard === 0 && f.hyped === 0);
  f.input.buttons = BTN.HOLD;
  go(0.4);
  assert.ok(f.act === null || f.act.kind !== 'cock', 'nothing to draw back');
  f.input.buttons = 0;
  go(1);
  f.stow = null;
  if (!f.away) {
    f.tuck();
    go(0.6);
  }
  f.input.buttons = BTN.LEAP;
  go(0.05);
  f.input.buttons = 0;
  assert.ok(has(go(0.3), 'duck') || f.duck > 0);
  go(0.8);
  f.input.buttons = BTN.LEAP;
  const step = go(0.05, 0.5, 0);
  f.input.buttons = 0;
  assert.ok(has([...step, ...go(0.2, 0.5, 0)], 'dodge'));
  assert.ok(f.away && sim.fighters.length === 1);
});

test('first aid needs no weapon', () => {
  const { f, go } = out();
  f.inj.add(3, false, 20, 0, 0);
  f.refresh();
  f.input.buttons = BTN.GRAB;
  assert.ok(has(go(3), 'aid') || f.aid > 0 || f.inj.mended > 0);
  assert.ok(f.away);
});

test('whoever loses an arm still has what is in the coat, and draws it with the other', () => {
  const { sim, f, go } = out({ weapon: 'machete' });
  const fore = f.parts[PART.FORE_R];
  sim.sever(f, PART.ARM_R, [fore.x, fore.y, fore.z], [0.2, 0, 0.6], -1, 2);
  f.blood = 100;
  f.inj.gush = 0;
  go(2);
  assert.equal(sim.items.length, 0, 'nothing has fallen');
  f.blood = 100;
  assert.ok(f.pull());
  go(0.5);
  assert.ok(f.w.key === 'machete' && f.hand === -1);
});

// ---------------------------------------------------------------- the first blow, and peace

const calm = (weapon = 'knife') => (sim, a, b) => {
  b.away = true;
  b.arm(weapon);
};

test('the first blow draws their weapon, costs at most 12, cuts nothing off, and then nobody can hurt them for a moment', () => {
  for (const [a, d, plan] of [
    ['sword', 1.5, [[0, attack('neckR')]]], ['axe', 1.4, [[0, press(BTN.HOLD, { ax: 0.5, ay: 0.55 })], [0.7, release(BTN.HOLD)], [0.7, attack('neckR')]]],
    ['bat', 1.3, [[0, attack('head')]]], ['knife', 1, [[0, attack('heart')]]], ['pike', 2.2, [[0, attack('heart')]]],
  ]) {
    const r = duel({ a, b: 'knife', d, secs: 1.5, setup: calm(), A: plan });
    const hit = r.first('hit');
    assert.ok(hit && hit.first === 1 && hit.dmg <= 12, `${a}: ${hit && hit.dmg}`);
    assert.ok(r.b.alive && r.b.off === 0 && !r.saw('down') && r.b.blood > 70, `${a}: ${r.b.blood} left`);
    assert.ok(!r.b.away && r.b.w.key === 'knife' && r.saw('draw', r.b));
    assert.ok(!r.log.some((e) => e.k === 'hit' && e.f === r.b.id && e.t > hit.t + 0.01 && e.t < hit.t + AWAY.shelter - 0.02), 'nobody can hurt them now');
  }
});

test('a mode can say what the first blow costs', () => {
  const r = duel({
    a: 'sword', d: 1.5, secs: 0.8, A: [[0, attack('chestR')]],
    setup: (sim, a, b) => {
      calm()(sim, a, b);
      sim.onFirst = (v, by) => {
        assert.deepEqual([v.id, by.id], [b.id, a.id]);
        return 3;
      };
    },
  });
  const hit = r.first('hit');
  assert.ok(hit.first === 1 && hit.dmg <= 3 && r.b.blood > 90);
});

test('whoever strikes back gives up that moment of safety', () => {
  const struck = { a: 'knife', d: 1.1, secs: 0.8, setup: calm('sword'), A: [[0, attack('chestR')]] };
  assert.ok(duel(struck).b.protect > 0.15, 'as long as they do not');
  const { b } = duel({ ...struck, B: [[0.75, attack('chestR')]] });
  assert.ok(b.act.kind === 'slash' && b.protect === 0);
});

test('where there is peace blades, boots, bullets and things thrown hurt nobody', () => {
  const peace = (sim) => {
    sim.peace = () => true;
  };
  for (const [a, d, plan] of [['sword', 1.5, [[0, attack('chestR')]]], ['pistol', 4, [[0, attack('chest')]]], ['knife', 3, [[0, press(BTN.GRAB)], [0.05, release(BTN.GRAB)]]], ['fists', 0.9, tap(0, BTN.GRAB)]]) {
    const war = duel({ a, d, secs: 1.6, A: plan });
    const quiet = duel({ a, d, secs: 1.6, A: plan, setup: peace });
    assert.ok(war.saw('hit', war.b) && war.b.blood < 100, `${a} does hurt otherwise`);
    assert.ok(!quiet.saw('hit') && !quiet.saw('parry') && quiet.b.blood === 100, `${a} in peace`);
  }
});

// ---------------------------------------------------------------- how they walk

test('a stroll is 1.7 m/s, a jog 5.4, and the way they walk costs nobody any speed', () => {
  assert.equal(paceOf(0.5), GAIT.stroll);
  assert.equal(paceOf(1), GAIT.jog);
  assert.equal(paceOf(0.1), 0);
  for (const [m, v] of [[0.5, GAIT.stroll], [1, GAIT.jog]]) {
    const far = [0, 1, 2, 3, 4].map((walk) => {
      const { f, go } = out({ p: [15, 0, -9.3], yaw: Math.PI / 2, walk });
      go(1.5, m, 0);
      const from = f.pelvis.x;
      go(2, m, 0);
      return f.pelvis.x - from;
    });
    for (const d of far) assert.ok(Math.abs(d / 2 - v) < 0.03 * v, `${d / 2} m/s instead of ${v}`);
    assert.ok(Math.max(...far) - Math.min(...far) < 0.05, `${far}`);
  }
});

test('armed people move as ever', () => {
  const { f, go } = out({ away: false, weapon: 'fists' });
  go(1.5, 1, 0);
  const from = f.pelvis.x;
  go(1, 1, 0);
  assert.ok(Math.abs(f.pelvis.x - from - 4.87) < 0.1 && !f.gait.on, `${f.pelvis.x - from} m/s`);
});

test('with the stick just off the middle one turns round on the spot', () => {
  const { f, go } = out({ yaw: 0 });
  const { x, z } = f.pelvis;
  go(1.2, 0, -0.1);
  assert.ok(Math.cos(f.yaw) < -0.98 && Math.hypot(f.pelvis.x - x, f.pelvis.z - z) < 0.12);
});

const WAYS = {
  'a stroll': { at: [16, 0, -9], to: [[24, -9]], jerk: 12 },
  'a jog': { at: [16, 0, -9], m: 1, to: [[27, -9]], jerk: 18 },
  'there and back': { at: [16, 0, -9], to: [[20, -9], [16, -9]] },
  'round corners': { at: [30, 0, 22], to: [[34, 22], [34, 20.5], [30, 20.5], [30, 23], [36, 23]] },
  'round corners at a jog': { at: [16, 0, -9], m: 1, to: [[22, -9], [22, -14], [16, -14]] },
  'like nobody else': { at: [16, 0, -9], walk: 4, to: [[24, -9]], jerk: 12 },
  'up and down a kerb': { at: [-1, 0, 5], to: [[-5, 5], [-1, 5]] },
  'a kerb at a slant': { at: [-1, 0, 5], to: [[-5, 2], [-1, -4]] },
  'over the footbridge': { at: [50, 0, -16], to: [[50, 11]] },
  'and back': { at: [50, 0, 11], to: [[50, -16]] },
  'on to a boat and off it': { at: [27.5, 0, -9], to: [[27.5, -6], [28.3, -6], [28.3, -9]] },
  'the steps at the Cage': { at: [-23.6, 0, 22.6], to: [[-23.85, 20.7], [-24.35, 19.5], [-24.35, 15], [-21.2, 15], [-24.35, 15]] },
  'the plank of the lock': { at: [-30, 0, -9.5], to: [[-30, 3]] },
  'the other one': { at: [-18, 0, 4.2], to: [[-18, -9.5]] },
};
for (const [name, way] of Object.entries(WAYS)) {
  test(`${name}: no foot slides, no head is jerked, nothing interrupts the walk`, () => {
    const w = walked(way);
    assert.ok(w.there, `still on the way after ${w.secs.toFixed(0)} s, at ${w.f.pelvis.x.toFixed(1)}, ${w.f.pelvis.z.toFixed(1)}`);
    assert.ok(w.slid < 0.02, `a foot slides ${(w.slid * 100).toFixed(1)} cm`);
    assert.ok(w.jerk < (way.jerk || 30), `the head: ${w.jerk.toFixed(0)} m/s2`);
    assert.equal(w.off, 0);
  });
}

test('at a jog too one gets over the footbridge, up kerbs and on to boats', () => {
  for (const way of [{ at: [50, 0, -18], to: [[50, 12]] }, { at: [0, 0, 5], to: [[-5.2, 5], [3, 5]] }, { at: [27.5, 0, -10], to: [[27.5, -6.4], [27.5, -10]] }]) {
    const w = walked({ ...way, m: 1 });
    assert.ok(w.there && w.off === 0 && w.jerk < 60, `${w.there} ${w.off} ${w.jerk}`);
  }
});

test('armed people are no longer jerked up a kerb', () => {
  const w = walked({ at: [-1, 0, 5], to: [[-5, 5], [-1, 5]], m: 0.7, away: false });
  assert.ok(w.there && w.jerk < 60, `${w.jerk.toFixed(0)} m/s2`);
});

test('nobody strolls into the canal unless they mean it, and nobody walks on the spot in front of a wall', () => {
  const { f, go } = out({ p: [-15, 0, 3], yaw: Math.PI });
  go(1.4, 0.35, -0.35);
  assert.ok(f.pelvis.z > 1.1 && f.grounded, 'along the edge');
  const slant = f.pelvis.x;
  go(1.5, 0.35, -0.35);
  assert.ok(f.pelvis.z > 1.1 && f.pelvis.x - slant > 1, 'and on along it');
  go(2, 0, -0.5);
  assert.ok(f.wade > 0.7, 'straight at it for long enough');
  const wall = out({ p: [-9, 0, 15.5], yaw: Math.PI });
  wall.go(3, 0, -0.5);
  const { phase } = wall.f.gait;
  const { z } = wall.f.pelvis;
  assert.ok(z > 14.26 && z < 14.45, `${z}: right in front of it, and not against it`);
  wall.go(1, 0, -0.5);
  assert.ok(Math.abs(wall.f.pelvis.z - z) < 0.01 && wall.f.gait.phase === phase, 'they stand');
});

test('whoever comes to a wall at a slant walks along it, looks where they go, and does not touch it', () => {
  for (const m of [0.5, 1]) {
    for (const deg of [35, 50, 70]) {
      // The houses on the west side of the High Street, x = -6.
      const a = (deg * Math.PI) / 180;
      const { f, go } = out({ p: [-4.6, 0, 5], yaw: -Math.PI / 2 });
      let near = 9;
      let aside = 0;
      let bump = 0;
      let last = null;
      go(1.4, -Math.cos(a) * m, Math.sin(a) * m, (i) => {
        const { vx, vz } = f.pelvis;
        near = Math.min(near, f.pelvis.x + 6);
        if (last && i > 3) bump = Math.max(bump, Math.hypot(vx - last[0], vz - last[1]) / DT);
        if (i > 60) aside = Math.max(aside, Math.abs(Math.sin(Math.atan2(vx, vz) - f.yaw)));
        last = [vx, vz];
      });
      assert.ok(near > 0.265 && bump < 45, `${m} ${deg}: ${near.toFixed(2)} m, ${bump.toFixed(0)} m/s2`);
      assert.ok(aside < 0.25 && Math.cos(f.yaw) > 0.95 && speed(f) > 0.85 * paceOf(m), `${m} ${deg}: along it, facing ${f.yaw.toFixed(2)}, ${speed(f).toFixed(1)} m/s`);
    }
  }
});

test('one goes round a lamp post and the corner of a car without being told', () => {
  for (const [p, x] of [[[-2.4, 0, 3.2], -7.5], [[-2.4, 0, 3.05], -7.5], [[28.5, 0, 23.1], 36], [[28.5, 0, 22.95], 36]]) {
    const way = Math.sign(x - p[0]);
    const { f, go } = out({ p, yaw: (way * Math.PI) / 2 });
    for (let t = 0; t < 7 && (x - f.pelvis.x) * way > 0; t += DT) go(DT, 0.5 * way, 0);
    assert.ok((x - f.pelvis.x) * way <= 0, `still at ${f.pelvis.x.toFixed(1)}, ${f.pelvis.z.toFixed(1)}`);
  }
});

// ---------------------------------------------------------------- the canal

const wet = (to, more) => {
  const { sim, f, go } = out(more);
  const news = [];
  let slowest = 0;
  for (const [x, z, y, m = 0.5] of to) {
    let left = 14;
    while (left > 0 && (Math.hypot(x - f.pelvis.x, z - f.pelvis.z) > 0.35 || (y !== undefined && Math.abs(f.ground.y - y) > 0.05))) {
      const d = Math.hypot(x - f.pelvis.x, z - f.pelvis.z) || 1;
      news.push(...go(DT, ((x - f.pelvis.x) / d) * m, ((z - f.pelvis.z) / d) * m));
      if (f.wade > 0.7 && f.grounded) slowest = Math.max(slowest, speed(f));
      left -= DT;
    }
    assert.ok(left > 0, `never got to ${x}, ${z}: at ${f.pelvis.x.toFixed(1)}, ${f.pelvis.y.toFixed(1)}, ${f.pelvis.z.toFixed(1)}`);
  }
  return { sim, f, go, news };
};

/** How hard the head is jolted to and fro (m/s²) while they go about it: jolt(f)() after every step, and .most. */
function jolt(f) {
  const head = f.parts[PART.HEAD];
  const v = [head.vx, head.vz];
  const told = () => {
    told.most = Math.max(told.most, Math.hypot(head.vx - v[0], head.vz - v[1]) / DT);
    v[0] = head.vx;
    v[1] = head.vz;
  };
  told.most = 0;
  return told;
}

test('a sharp turn at a jog keeps the feet under the hips and the head steady', () => {
  for (const deg of [90, 135, 180]) {
    for (let k = 0; k < 7; k++) {
      const { f, go } = out({ p: [15, 0, -10], yaw: Math.PI / 2 });
      go(1.5 + k * 0.05, 1, 0);
      const a = Math.PI / 2 + (deg * Math.PI) / 180;
      const head = jolt(f);
      let beside = 0;
      go(1.2, Math.sin(a), Math.cos(a), () => {
        head();
        for (const o of f.feet) beside = Math.max(beside, Math.abs((o.now[0] - f.pelvis.x) * f.fr.r[0] + (o.now[2] - f.pelvis.z) * f.fr.r[2]));
      });
      assert.ok(beside < 0.5, `${deg} degrees, begun at ${k}: a foot ${beside} m beside the hips`);
      assert.ok(head.most < 60, `${deg} degrees, begun at ${k}: the head at ${head.most} m/s²`);
      assert.ok(speed(f) > 4.5, 'and on they go');
    }
  }
});

test('up a slope, up kerbs and on to boats no foot stops in the air', () => {
  for (const [name, p, yaw, secs] of [['the footbridge', [50, 0, -16], 0, 7], ['the other way', [50, 0, 11], Math.PI, 7], ['a kerb and a boat', [27.5, 0, -9], 0, 1.8]]) {
    for (const m of [0.5, 1]) {
      const { f, go } = out({ p, yaw });
      const last = [null, null];
      let still = 0;
      let leaps = 0;
      go(m === 1 ? secs * 0.35 : secs, Math.sin(yaw) * m, Math.cos(yaw) * m, () => {
        f.feet.forEach((o, i) => {
          const here = o.t < 0.9 && o.s0 >= 0 && f.gait.on ? [o.now[0], o.now[2], o.t] : null;
          if (here && last[i] && here[2] > last[i][2]) {
            const d = Math.hypot(here[0] - last[i][0], here[1] - last[i][1]);
            if (d < 0.005 && f.gait.v > 1) still++;
            if (d > 0.2) leaps++;
          }
          last[i] = here;
        });
      });
      assert.ok(still <= 4, `${name}, ${m}: a foot in the air stood still in ${still} steps of the simulation`);
      assert.equal(leaps, 0, `${name}, ${m}: a foot leapt`);
    }
  }
});

test('nobody runs into the next step, into a beam or into a pier', () => {
  // From where, with which stick, for how long; how slow they may get after the first moments, and where they are then.
  const ways = [
    ['up the steps at the Cage from the side', [-24.5, 0, 13], 90, 1, 2.6, 0.4, (p) => p.x > -20],
    ['the beam of the lock', [-19.5, 0, 2.2], 90, 1, 1.9, 0, (p) => p.x < -17.5],
    ['a pier between the shutters', [48, 0, -28.6], -105, 0.5, 4.2, 1.2, (p) => p.x < 42],
    ['the same at a jog', [48, 0, -28.6], -105, 1, 1.9, 1, (p) => p.x < 42.5],
    ['a post dead ahead', [1, 0, 3.2], -90, 0.5, 4.2, 1.4, (p) => p.x < -5],
    ['the same at a jog', [1, 0, 3.2], -90, 1, 1.9, 2.5, (p) => p.x < -6],
    ['the inner corner of the yard', [-15.6, 0, 6.4], 137, 1, 1.9, 4, (p) => p.x > -11],
  ];
  for (const [name, p, deg, m, secs, least, there] of ways) {
    const a = (deg * Math.PI) / 180;
    const { f, go } = out({ p, yaw: a });
    const head = jolt(f);
    let slowest = 9;
    go(secs, Math.sin(a) * m, Math.cos(a) * m, (i) => {
      head();
      if (i * DT > 0.6) slowest = Math.min(slowest, f.gait.v);
    });
    assert.ok(head.most < 60, `${name}: the head is jolted with ${head.most} m/s²`);
    assert.ok(slowest >= least, `${name}: down to ${slowest} m/s`);
    assert.ok(there(f.pelvis), `${name}: ends at ${f.pelvis.x}, ${f.pelvis.z}`);
  }
});

test('whoever turns back beside a wall turns away from it', () => {
  // Up and down in front of the row of houses, the stick a little towards it so that the shorter way round would lead into it.
  for (const [z, from, to] of [[3, 0, -175], [13, 180, 5]]) {
    const at = (deg) => [Math.sin((deg * Math.PI) / 180), Math.cos((deg * Math.PI) / 180)];
    const { f, go } = out({ p: [-5.65, 0, z], yaw: (from * Math.PI) / 180 });
    go(1.2, ...at(from));
    const head = jolt(f);
    let east = false;
    go(1, ...at(to), () => {
      head();
      if (f.fr.f[0] > 0.8) east = true;
    });
    assert.ok(east, `from ${from} to ${to}: they looked at the street on the way round`);
    assert.ok(head.most < 60, `from ${from} to ${to}: ${head.most} m/s²`);
  }
});

test('into the canal and out again: at both banks, over both boats and by the planks of the lock', () => {
  for (const away of [true, false]) {
    for (const [p, ...to] of [
      [[-10, 0, 3], [-10, -4], [-10, -9, 0]], [[-10, 0, -9], [-10, -3], [-10, 3, 0]], [[35, 0, 6], [35, -3, undefined, 1], [35, 3, 0, 1]],
      [[22, 0, 3], [22, -2], [27.5, -5.9, 0.4], [27.5, -9, 0]], [[-43, 0, -9], [-43, -4], [-38.5, 0, 0.4], [-38.5, 3, 0]],
      [[-24, 0, 3], [-24, -3], [-18.2, -3, 0.06]], [[-24, 0, 3], [-24, -3], [-29.8, -3, 0.06]],
    ]) {
      const r = wet(to, { p, away });
      assert.ok(has(r.news, 'splash') && r.f.blood === 100 && !has(r.news, 'down'), `${away}, from ${p}`);
    }
  }
});

test('water to the hips: half the pace, a dear step aside, no jump, and it splashes', () => {
  for (const [away, m, dry] of [[true, 0.5, GAIT.stroll], [true, 1, GAIT.jog], [false, 1, 4.8]]) {
    const { f, go } = wet([[-12, -3, undefined, 0.6]], { p: [-12, 0, 3], away, weapon: 'fists' });
    go(0.5);
    const news = go(1.2, -m, 0);
    assert.ok(Math.abs(speed(f) - dry * 0.5) < 0.08 * dry, `${speed(f)} m/s`);
    assert.equal(has(news, 'splash'), m > 0.5);
    if (m > 0.5) assert.ok(news.filter((e) => e.k === 'splash').every((e) => e.f === f.id && e.kind === 'canal' && e.v > 1.2 && Math.abs(e.p[1] + 0.45) < 1e-9));
    go(1);
    const before = f.stamina;
    f.input.buttons = BTN.LEAP;
    go(0.05, 0.5, 0);
    f.input.buttons = 0;
    go(0.05, 0.5, 0);
    assert.ok(before - f.stamina > 18, `${before - f.stamina} stamina for a step`);
    go(1.5);
    f.input.buttons = BTN.LEAP;
    let top = -9;
    const hopped = go(0.6, 0, 0, () => (top = Math.max(top, f.pelvis.y)));
    f.input.buttons = 0;
    assert.ok(!has(hopped, 'leap') && top < -0.2, 'no jump');
  }
});

test('one can be knocked off the plank, falls in, and nobody who is down in the water sinks', () => {
  const r = out({ p: [-30, 0, -3], yaw: 0, away: false });
  assert.ok(Math.abs(r.f.ground.y - 0.06) < 0.01, 'on the plank');
  r.f.shunt(4.5, 0, 0);
  r.f.shove = 0.5;
  assert.ok(has(r.go(1.5), 'splash') && r.f.wade > 0.7);
  r.f.knockDown(1.5);
  r.go(1.4);
  const heads = r.f.parts.map((b) => b.y);
  assert.ok(Math.max(...heads) > -0.6 && Math.min(...heads) > -1.2, 'they float');
  r.go(3);
  assert.ok(r.f.controlled && r.f.rise >= 1 && r.f.grounded, 'and get up again');
  r.sim.kill(r.f, 'cut', -1, 0);
  r.go(3);
  assert.ok(r.f.pelvis.y > -0.85 && r.f.pelvis.y < -0.3, `the dead float too: ${r.f.pelvis.y}`);
});

// ---------------------------------------------------------------- a big ground

test('the ground of a whole district answers as if it had asked every single box', () => {
  const { town } = MAPS;
  const ground = new Ground(town);
  assert.ok(ground.cells.length > 100 && ground.near(16, -9, 0.3).length < 40, `${ground.near(16, -9, 0.3).length} boxes near by`);
  // The same boxes in small heaps, too small to be sorted into cells.
  const heaps = [];
  for (let i = 0; i < town.boxes.length; i += 30) heaps.push(new Ground({ ...town, boxes: town.boxes.slice(i, i + 30) }));
  let n = 99;
  const next = () => (n = (n * 1103515245 + 12345) % 2147483648) / 2147483648;
  let hits = 0;
  for (let i = 0; i < 4000; i++) {
    const o = [next() * 106 - 53, next() * 9 - 1.5, next() * 86 - 43];
    const a = next() * Math.PI * 2;
    const up = i % 3 === 0 ? -1 : next() * 2 - 1;
    const flat = Math.sqrt(1 - up * up);
    const d = [Math.sin(a) * flat, up, Math.cos(a) * flat];
    const max = i % 2 ? 3 : 60;
    const got = ground.ray(o, d, max);
    let best = null;
    for (const heap of heaps) {
      const hit = heap.ray(o, d, max);
      if (hit && (best === null || hit.t < best.t)) best = hit;
    }
    assert.equal(got === null, best === null, `ray ${i}`);
    if (!got) continue;
    hits++;
    assert.equal(got.t, best.t);
    assert.deepEqual([...got.n, got.b.tag], [...best.n, best.b.tag]);
  }
  assert.ok(hits > 1500, `${hits} of them hit something`);
});

test('eight people in the town take less than two milliseconds a step', () => {
  const sim = new Sim({ map: 'town' });
  const all = [[0, 5], [-20, -12], [22, -9], [-30, 3], [50, -14], [-14, 22], [30, 22], [2, -4]].map(([x, z], i) => sim.spawn({ pid: i, p: [x, 0, z], yaw: i, weapon: 'bat', away: i % 2 === 0, walk: i % 5 }));
  const took = [];
  for (let t = 0; t < 600; t++) {
    all.forEach((f, i) => {
      const a = i + Math.floor(t / 90);
      f.input.mx = Math.sin(a) * (i % 3 ? 0.5 : 1);
      f.input.mz = Math.cos(a) * (i % 3 ? 0.5 : 1);
    });
    const t0 = performance.now();
    sim.step();
    took.push(performance.now() - t0);
    sim.events.length = 0;
  }
  // The middle one: a machine that is busy with something else makes single steps long.
  const middle = took.sort((a, b) => a - b)[300];
  assert.ok(middle < 2, `${middle} ms`);
});
