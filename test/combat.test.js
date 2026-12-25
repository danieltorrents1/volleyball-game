// The rules of the fight, as promises to the players: what every defence stops, what beats it, and
// that nothing is left to luck.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BTN, PART } from '../shared/constants.js';
import { WEAPONS, WEAPON_LIST } from '../shared/weapons.js';
import { SIDE, attack, block, dodge, duel, heavy, kick, press, release, unblock, walk } from './duel.js';

const lands = (o = {}) => duel({ ...o, A: [[0, attack(o.line || 'neckR')]] }).first('hit').t;

test('a quick cut hurts, a fully charged one to the neck takes the head off', () => {
  const light = duel({ A: [[0, attack('neckR')]] });
  assert.ok(light.b.alive && light.b.blood < 95 && light.b.blood > 75, `blood ${light.b.blood}`);
  const big = duel({ A: heavy(0, 'neckR') });
  assert.ok(!big.b.alive && big.b.off & 1, 'head is off');
  assert.equal(big.first('die').head, 1);
});

test('arms and legs come off, and the fighter carries on without them', () => {
  const r = duel({ secs: 0.1, setup: (sim, a, b) => sim.sever(b, PART.ARM_R, [0, 1, 0], [1, 0, 0], a.id, 2) });
  assert.ok(r.b.alive);
  assert.equal(r.b.hand, -1, 'fights on with the other hand');
  assert.ok(!r.b.weapon && r.sim.items.length === 1, 'the weapon fell out of the lost hand');
  const legless = duel({ setup: (sim, a, b) => sim.sever(b, PART.THIGH_L, [0, 1, 0], [1, 0, 0], a.id, 2), secs: 1 });
  assert.ok(legless.b.alive && legless.b.legs === 1);
});

test('a plain guard stops quick blows from every side but the legs, and costs stamina', () => {
  for (const line of ['neckR', 'neckL', 'chop', 'chest', 'head']) {
    const r = duel({ A: [[0.3, attack(line)]], B: [[0, block()]] });
    assert.ok(r.saw('block', r.b) && r.b.blood === 100, line);
    assert.ok(r.b.stamina < 100, `${line} costs stamina`);
  }
  assert.ok(duel({ A: [[0.3, attack('legs')]], B: [[0, block()]] }).b.blood < 97, 'legs are open');
});

test('a guard on the right side is cheap and stops heavy blows; on the wrong side it is no use', () => {
  const plain = duel({ secs: 1, A: [[0.3, attack('neckR')]], B: [[0, block()]] });
  const right = duel({ secs: 1, A: [[0.3, attack('neckR')]], B: [[0, block(SIDE.left)]] });
  assert.ok(100 - right.b.stamina < (100 - plain.b.stamina) * 0.5, 'half the stamina or less');
  const strong = duel({ A: heavy(0, 'neckR'), B: [[0, block(SIDE.left)]] });
  assert.ok(strong.saw('block') && strong.b.blood === 100);
  const wrong = duel({ A: heavy(0, 'neckR'), B: [[0, block(SIDE.right)]] });
  assert.ok(!wrong.b.alive);
  assert.ok(duel({ A: [[0.3, attack('legs')]], B: [[0, block(SIDE.low)]] }).b.blood === 100, 'low guard saves the legs');
  assert.ok(duel({ A: [[0.3, attack('head')]], B: [[0, block(SIDE.low)]] }).b.blood < 95, 'but not the head');
});

test('a heavy blow breaks a plain guard', () => {
  const r = duel({ A: heavy(0, 'neckR'), B: [[0, block()]] });
  assert.ok(r.saw('guard', r.b) && r.b.alive && r.b.blood < 95);
});

test('a guard gives way when the stamina runs out', () => {
  const r = duel({ secs: 5, setup: (sim, a, b) => (b.stamina = 55), A: [0.3, 1.1, 1.9, 2.7, 3.5, 4.3].map((t) => [t, attack('chop')]), B: [[0, block()]] });
  assert.ok(r.log.filter((e) => e.k === 'block').length >= 3);
  assert.ok(r.saw('guard', r.b));
});

test('Block pressed just before the blow lands parries it; too early is only a block, too late is a wound', () => {
  for (const w of ['knife', 'sword', 'axe']) {
    const d = w === 'knife' ? 1.2 : 1.7;
    const t = 0.4 + lands({ a: w, d });
    const at = (early) => duel({ a: w, d, A: [[0.4, attack('neckR')]], B: [[t - early, block()]] });
    assert.ok(at(0.05).saw('parry') && at(0.14).saw('parry'), `${w}: parried`);
    assert.ok(at(0.24).saw('block') && !at(0.24).saw('parry'), `${w}: blocked`);
    assert.ok(at(-0.03).saw('hit') && !at(-0.03).saw('parry'), `${w}: hit`);
  }
});

test('a parry staggers the attacker long enough to be punished; parrying a heavy blow disarms', () => {
  const t = 0.4 + lands();
  const r = duel({ secs: 1.8, A: [[0.4, attack('neckR')], [t + 0.05, block()]], B: [[t - 0.1, block()], [t + 0.1, unblock], [t + 0.2, attack('neckR')]] });
  assert.ok(r.saw('parry', r.b) && r.saw('hit', r.a) && r.a.blood < 95);
  const big = duel({ A: heavy(0, 'neckR'), B: [[1, block()]] });
  assert.ok(big.saw('disarm', big.a) && !big.a.weapon);
  const bare = duel({ b: 'fists', d: 1.5, A: [[0.4, attack('neckR')]], B: [[t - 0.1, block()]] });
  assert.equal(bare.b.w.key, 'sword', 'bare hands catch the blade and keep it');
});

test('tapping Block over and over does not parry', () => {
  const t = 0.8 + lands();
  const taps = [];
  for (let s = 0.2; s < 1.3; s += 0.2) taps.push([s, block()], [s + 0.1, unblock]);
  const late = taps.filter(([s]) => s < t - 0.02);
  assert.ok(!duel({ A: [[0.8, attack('neckR')]], B: late }).saw('parry'));
});

test('a feint baits out the parry', () => {
  const r = duel({
    secs: 2.2,
    A: [[0, press(BTN.HOLD, { ax: 0.5, ay: 0.55 })], [0.5, press(BTN.BLOCK)], [0.55, release(BTN.HOLD)], [0.62, unblock], ...heavy(0.8, 'neckR')],
    B: [[0.55, block()]],
  });
  assert.ok(!r.saw('parry') && r.saw('guard', r.b));
});

test('a dropkick floors people and breaks a guard, but loses to a parry, a step aside and a cut in time', () => {
  const hit = duel({ d: 2.3, A: kick(0.3) });
  assert.ok(hit.saw('down', hit.b) && hit.b.blood < 98);
  assert.ok(duel({ d: 2.3, A: kick(0.4), B: [[0, block()]] }).saw('guard'));
  const t = hit.first('hit').t;
  const parried = duel({ d: 2.3, A: kick(0.3), B: [[t - 0.12, block()]] });
  assert.ok(parried.saw('parry', parried.b) && parried.saw('down', parried.a) && parried.b.blood === 100);
  const dodged = duel({ d: 2.3, A: kick(0.3), B: dodge(t - 0.26, 0, 1) });
  assert.ok(dodged.b.blood === 100 && dodged.saw('down', dodged.a), 'a kick that misses ends on the floor');
  const cut = duel({ d: 2.3, A: kick(0.3), B: [[0.15, attack('chestR')]] });
  assert.ok(cut.b.blood === 100 && cut.a.blood < 98);
});

test('blades that meet clash: equals bounce, a heavy blow goes through a light one', () => {
  const even = duel({ d: 1.9, A: [[0, attack('neckR')]], B: [[0, attack('neckR')]] });
  assert.ok(even.saw('clash') && even.a.blood === 100 && even.b.blood === 100);
  const uneven = duel({ d: 1.9, A: heavy(0, 'neckR'), B: [[0.66, attack('neckL')]] });
  assert.ok(uneven.saw('clash') && uneven.a.blood === 100 && uneven.b.blood < 90);
});

test('whoever lands first wins the exchange', () => {
  const r = duel({ A: [[0, attack('neckR')]], B: [[0.1, attack('neckR')]] });
  assert.ok(r.a.blood === 100 && r.b.blood < 95);
});

test('distance matters: a swing from too far away hits nothing', () => {
  assert.ok(!duel({ d: 3, A: [[0, attack('neckR')]] }).saw('hit'));
  assert.ok(!duel({ A: [[0, attack('neckR')]], B: [[0, walk(1, 0)]] }).saw('hit'), 'stepping back dodges');
});

test('a hit interrupts somebody who is still winding up', () => {
  const r = duel({ secs: 2, A: [[0.25, attack('chestR')]], B: heavy(0, 'neckR') });
  assert.ok(r.b.blood < 95);
  assert.ok(!r.log.some((e) => e.k === 'hit' && e.by === r.b.id && e.h), 'the heavy blow never comes');
});

test('a bullet goes where the gun pointed when it clicked: a step aside gets out of its way, a guard does not', () => {
  const shoot = (B, d = 4, a = 'pistol') => duel({ a, d, secs: 1.4, A: [[0.3, attack('chest')]], B });
  const { raise, sure } = WEAPONS.pistol;
  const open = shoot([]);
  const [click, shot] = ['click', 'shot'].map((k) => open.log.find((e) => e.k === k).t);
  assert.ok(Math.abs(click - 0.3 - raise) < 0.03 && Math.abs(shot - click - sure) < 0.03, `click ${click}, shot ${shot}`);
  assert.ok(open.b.blood < 95);
  assert.ok(shoot([[0, block()]]).b.blood === open.b.blood, 'nobody stops a bullet with a sword');
  for (const t of [0.02, 0.1, 0.16]) assert.equal(shoot(dodge(click + t, 0, 1)).b.blood, 100, `aside ${t} s after the click`);
  const aimed = (B) => duel({ a: 'pistol', d: 4, secs: 1.8, A: heavy(0.25, 'chest'), B });
  assert.ok(aimed(dodge(0.45, 0, 1)).b.blood < 95, 'too soon: the gun comes along');
  assert.ok(shoot(dodge(shot - 0.03, 0, 1)).b.blood < 95, 'too late');
});

test('thrown weapons stick, can be blocked, and bare hands can catch them', () => {
  const toss = [[0.3, press(BTN.GRAB, { ax: 0, ay: 0.32 })], [0.4, release(BTN.GRAB)]];
  const hit = duel({ a: 'knife', d: 4, secs: 1.2, A: toss });
  assert.ok(hit.b.blood < 90 && !hit.a.weapon && hit.sim.items[0].host?.f === hit.b);
  assert.equal(duel({ a: 'knife', d: 4, secs: 1.2, A: toss, B: [[0, block()]] }).b.blood, 100);
  // Out of the air, if the hands come up at the right moment; too early and it only bounces off them.
  const catching = (t) => duel({ a: 'knife', b: 'fists', d: 4, secs: 1.6, A: toss, B: [[t, block()]] }).b.w.key;
  assert.equal(catching(0.76), 'knife');
  assert.equal(catching(0.45), 'fists');
});

test('a doner heals, stops bleeding and puts the last lost limb back on', () => {
  const r = duel({
    secs: 0.3,
    setup: (sim, a, b) => {
      sim.sever(b, PART.FORE_L, [0, 1, 0], [1, 0, 0], a.id, 2);
      b.blood = 40;
      sim.t = 20.2;
      const at = sim.ground.place(sim.map.doners[0]);
      b.shift(at[0] - b.pelvis.x, 0, at[2] - b.pelvis.z);
    },
  });
  assert.ok(r.saw('doner', r.b) && r.b.blood > 70 && r.b.off === 0 && r.b.bleed === 0);
});

test('the same inputs always give exactly the same fight', () => {
  const state = (w) => {
    let seed = 5;
    const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const A = [];
    const B = [];
    for (let t = 0; t < 8; t += 0.13) {
      for (const plan of [A, B]) {
        const x = r();
        if (x < 0.4) plan.push([t, attack(['neckR', 'neckL', 'chop', 'legs', 'chest'][Math.floor(r() * 5)])]);
        else if (x < 0.55) plan.push([t, block()], [t + 0.12, unblock]);
        else if (x < 0.7) plan.push([t, walk(r() * 2 - 1, r() * 2 - 1)]);
        else if (x < 0.8) plan.push([t, press(BTN.LEAP)], [t + 0.05, release(BTN.LEAP)]);
      }
    }
    const { sim, log } = duel({ a: w, b: w, secs: 8, A, B, map: 'ben' });
    return JSON.stringify([log.length, sim.fighters.map((f) => [f.blood, f.stamina, f.parts.map((p) => [p.x, p.y, p.z, p.qw])])]);
  };
  for (const w of ['sword', 'shotgun']) assert.equal(state(w), state(w));
});

test('mashing every button with every weapon never breaks the simulation', () => {
  let seed = 11;
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const w of WEAPON_LIST) {
    const map = ['shop', 'bridge', 'tube', 'ben', 'bus'][w.id % 5];
    duel({
      a: w.key, b: w.key, map, secs: 6, d: 2,
      A: Array.from({ length: 60 }, (_, i) => [i / 10, (o) => {
        o.buttons = Math.floor(r() * 32);
        o.mx = r() * 2 - 1;
        o.mz = r() * 2 - 1;
        o.guard = r() < 0.5 ? null : r() * 6;
        o.gestures.push({ kind: r() < 0.5 ? 'slash' : 'tap', ax: r() - 0.5, ay: r() - 0.3, bx: r() - 0.5, by: r() - 0.3, yaw: o.yaw });
      }]),
    }).sim.fighters.forEach((f) => {
      for (const p of f.parts) assert.ok(Number.isFinite(p.x + p.y + p.z + p.qx + p.qy + p.qz + p.qw + p.vx + p.wx), `${w.key} on ${map}`);
    });
  }
});
