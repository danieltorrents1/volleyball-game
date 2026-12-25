// The moves that take timing: what each of them beats, what beats it, and when it is too early or too late.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BTN } from '../shared/constants.js';
import { BOTTLE, WOUND } from '../shared/injury.js';
import { SIDE, attack, block, dodge, duel, heavy, hop, press, release, tap } from './duel.js';

const START = 0.3;
/** When does this blow land on somebody who just stands there? */
const lands = (line, o = {}) => duel({ secs: 2, ...o, A: o.heavy ? heavy(START, line) : [[START, attack(line)]] }).first('hit').t;
const against = (line, B, o = {}) => duel({ secs: 2, ...o, A: o.heavy ? heavy(START, line) : [[START, attack(line)]], B });

test('a tap on Dodge with the stick pushed is a quick step that way, and it costs puff', () => {
  for (const [mx, mz] of [[1, 0], [0, 1], [0, -1]]) {
    const r = duel({ d: 5, secs: 0.45, B: dodge(0.02, mx, mz) });
    const moved = [r.b.pelvis.x - 2.5, r.b.pelvis.z];
    assert.ok(moved[0] * mx + moved[1] * mz > 1, `${mx},${mz} moved ${moved}`);
    assert.ok(r.saw('dodge', r.b) && !r.saw('leap') && r.b.puff < 95);
  }
});

test('a step gets out of the way of any cut or stab if it comes in time, and not if it comes too late', () => {
  for (const line of ['neckR', 'legs', 'chop', 'chest']) {
    const t = lands(line);
    assert.equal(against(line, dodge(t - 0.24, 0, 1)).b.blood, 100, `${line}, in time`);
    assert.equal(against(line, dodge(t - 0.24, 1, 0)).b.blood, 100, `${line}, backwards`);
    assert.ok(against(line, dodge(t - 0.04, 0, 1)).b.blood < 100, `${line}, too late`);
  }
});

test('a duck lets high cuts pass overhead, but walks into low ones, chops and stabs', () => {
  const t = lands('neckR');
  const r = against('neckR', dodge(t - 0.2));
  assert.ok(r.b.blood === 100 && r.saw('duck', r.b));
  for (const line of ['legs', 'chop', 'chest']) assert.ok(against(line, dodge(lands(line) - 0.2)).b.blood < 100, line);
});

test('holding Dodge with the stick at rest hops over a low cut, but not over a high one', () => {
  const t = lands('legs');
  const r = against('legs', hop(t - 0.34));
  assert.ok(r.b.blood === 100 && r.saw('leap', r.b));
  assert.ok(against('neckR', hop(lands('neckR') - 0.34)).b.blood < 100);
});

test('nobody can guard and dodge at the same time', () => {
  const t = lands('neckR');
  const r = against('neckR', [[t - 0.5, block()], ...dodge(t - 0.02, 0, 1)]);
  assert.ok(!r.saw('block') && !r.saw('parry') && r.b.blood < 100);
});

test('a blow that misses by a whisker is a close shave: a quicker answer, and Bottle', () => {
  const t = lands('neckR');
  const r = against('neckR', dodge(t - 0.2));
  assert.ok(r.saw('shave', r.b) && r.b.bottle === BOTTLE.shave);
  // Being far away when somebody swings is not skill.
  const far = duel({ d: 4, A: [[START, attack('neckR')]], B: dodge(START + 0.1) });
  assert.ok(!far.saw('shave') && far.b.bottle === 0);
  // Standing still while somebody misses is not either.
  const idle = duel({ d: 2.6, A: [[START, attack('neckR')]] });
  assert.ok(!idle.saw('shave'));
});

test('a parry at the very last moment is spot on: the attacker reels for longer and it fills the Bottle faster', () => {
  const t = lands('neckR');
  const early = against('neckR', [[t - 0.16, block()]]);
  const late = against('neckR', [[t - 0.05, block()]]);
  assert.equal(early.first('parry').s, 0);
  assert.equal(late.first('parry').s, 1);
  assert.equal(early.b.bottle, BOTTLE.parry);
  assert.equal(late.b.bottle, BOTTLE.spotOn);
  const reels = (r) => {
    let n = 0;
    while (!r.a.controlled || r.a.stun > 0) {
      r.sim.step();
      if (++n > 200) break;
    }
    return n;
  };
  const quick = (at) => duel({ secs: t + 0.02, A: [[START, attack('neckR')]], B: [[at, block()]] });
  assert.ok(reels(quick(t - 0.05)) > reels(quick(t - 0.16)) + 6);
});

test('the counter-cut: swung at the incoming side at the last moment it beats a blow aside and lands itself', () => {
  // neckR comes in on the defender's left; from where the defender stands, that is a cut towards their own left.
  const t = lands('neckR');
  const at = t - 0.12;
  const towards = duel({ secs: 2, A: [[START, attack('neckR')]], B: [[at, attack('neckR')]] });
  const away = duel({ secs: 2, A: [[START, attack('neckR')]], B: [[at, attack('neckL')]] });
  const right = towards.saw('counter') ? towards : away;
  const wrong = towards.saw('counter') ? away : towards;
  assert.ok(right.saw('counter', right.b), 'one of the two sides counters');
  assert.ok(right.b.blood === 100 && right.a.blood < 95 && right.b.bottle >= BOTTLE.counter, 'and goes on to hit');
  assert.ok(!wrong.saw('counter') && wrong.b.blood < 100, 'the other side is only a cut that comes too late');
});

test('a counter-cut beats heavy blows too, but not one that was begun too early', () => {
  const t = lands('neckR', { heavy: true });
  const best = ['neckR', 'neckL'].find((line) => against('neckR', [[t - 0.12, attack(line)]], { heavy: true }).saw('counter'));
  assert.ok(best);
  const early = against('neckR', [[t - 0.3, attack(best)]], { heavy: true });
  assert.ok(!early.saw('counter'));
});

test('a headbutt goes through a guard and even a parry, but not at somebody who steps back or strikes first', () => {
  const near = { d: 0.9, secs: 1.4 };
  const guard = duel({ ...near, A: tap(0.3, BTN.GRAB), B: [[0, block()]] });
  assert.equal(guard.first('butt').s, 1);
  assert.ok(guard.b.puff < 90 && guard.a.bottle === BOTTLE.butt);
  const parry = duel({ ...near, A: tap(0.3, BTN.GRAB), B: [[0.55, block()]] });
  assert.ok(parry.saw('butt', parry.b) && !parry.saw('parry'));
  const away = duel({ ...near, A: tap(0.3, BTN.GRAB), B: dodge(0.4, 1, 0) });
  assert.ok(!away.saw('butt') && away.b.blood === 100);
  const under = duel({ ...near, A: tap(0.3, BTN.GRAB), B: dodge(0.45) });
  assert.ok(!under.saw('butt'));
  const cut = duel({ ...near, b: 'knife', A: tap(0.3, BTN.GRAB), B: [[0.3, attack('chest')]] });
  assert.ok(!cut.saw('butt') && cut.a.blood < 100, 'a stab in time beats it');
  const both = duel({ ...near, A: tap(0.3, BTN.GRAB), B: tap(0.33, BTN.GRAB) });
  assert.equal(both.first('butt').s, 2, 'clonk');
});

test('a short press on Grab throws the weapon, holding it is first aid, and near an enemy it is a headbutt', () => {
  const thrown = duel({ d: 3, A: tap(0.1, BTN.GRAB) });
  assert.ok(thrown.saw('throw') && !thrown.a.weapon);
  const held = duel({ d: 3, A: [[0.1, press(BTN.GRAB)], [1.2, release(BTN.GRAB)]] });
  assert.ok(!held.saw('throw') && held.a.weapon);
});

test('first aid stops what bleeds, worst first, and any blow interrupts it', () => {
  const cut = (sim, a, b) => {
    b.inj.add(6, false, 0, 20, 0); // an artery in the leg
    b.inj.add(3, false, 20, 0, 0); // and a tendon in the weapon arm
    b.refresh();
  };
  const r = duel({ d: 6, secs: 3, setup: cut, B: [[0.1, press(BTN.GRAB)]] });
  const jobs = r.log.filter((e) => e.k === 'aid');
  assert.deepEqual(jobs.map((e) => e.r), [6, 3], 'the artery before the tendon');
  assert.equal(r.b.inj.gush, 0);
  assert.equal(r.b.inj.mended, WOUND.TENDON_ARM_R);
  assert.ok(r.b.cond.draw > 1 && !r.b.cond.slack, 'a bound tendon is half as bad');
  const seen = duel({ d: 6, secs: 6, setup: cut, B: [[0.1, press(BTN.GRAB)]] });
  const left = duel({ d: 6, secs: 6, setup: cut });
  assert.ok(left.b.blood < seen.b.blood - 5, 'who does nothing bleeds on');
  const hit = duel({ secs: 1.25, setup: cut, B: [[0.1, press(BTN.GRAB)]], A: [[0.6, attack('chest')]] });
  assert.ok(!hit.saw('aid'));
});

test('a full Bottle gives a few seconds in which no injury counts and nothing bleeds', () => {
  const broken = (sim, a, b) => {
    b.inj.add(3, false, 20, 0, 30);
    b.inj.add(2, false, 0, 20, 0);
    b.refresh();
    b.earn(BOTTLE.max);
    b.stagger(1.5);
  };
  const r = duel({ d: 6, secs: 0.5, setup: broken, B: tap(0.05, BTN.NERVE) });
  assert.ok(r.saw('nerve', r.b) && r.b.nerve > 3 && r.b.bottle === 0);
  assert.equal(r.b.cond.force, 1);
  assert.ok(r.b.stun <= 0 && !r.b.cond.slack, 'and it ends a stagger');
  const blood = r.b.blood;
  for (let i = 0; i < 120; i++) r.sim.step();
  assert.equal(r.b.blood, blood);
  for (let i = 0; i < 240; i++) r.sim.step();
  assert.ok(r.b.nerve <= 0 && r.b.cond.force < 1 && r.b.blood < blood, 'it does not last');
  const empty = duel({ d: 6, secs: 0.4, B: tap(0.05, BTN.NERVE) });
  assert.ok(!empty.saw('nerve'));
});

test('nobody can be kept staggering', () => {
  const r = duel({ d: 6, secs: 0.05 });
  r.b.stagger(0.8);
  for (let i = 0; i < 50; i++) r.sim.step();
  assert.ok(r.b.stun <= 0);
  r.b.stagger(0.8);
  assert.ok(r.b.stun <= 0.25, `the second one lasts ${r.b.stun}`);
});

test('a guard on the right side of somebody with a cut tendon stops a heavy blow, but the weapon flies off', () => {
  const t = lands('neckR', { heavy: true });
  const weak = (sim, a, b) => {
    b.inj.add(3, false, 20, 0, 0);
    b.refresh();
  };
  const sides = [SIDE.left, SIDE.right];
  const strong = sides.map((s) => duel({ secs: 2, A: heavy(START, 'neckR'), B: [[t - 0.6, block(s)]] })).findIndex((r) => r.b.blood === 100);
  assert.ok(strong >= 0);
  const well = duel({ secs: 2, A: heavy(START, 'neckR'), B: [[t - 0.6, block(sides[strong])]] });
  const hurt = duel({ secs: 2, setup: weak, A: heavy(START, 'neckR'), B: [[t - 0.6, block(sides[strong])]] });
  assert.ok(well.b.weapon && !well.saw('disarm'));
  assert.ok(hurt.saw('disarm', hurt.b) && !hurt.b.weapon);
});
