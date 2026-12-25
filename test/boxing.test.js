// Bare hands: five punches, two fists, a guard, and a head that does not stay where it was.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BTN, DT, PART } from '../shared/constants.js';
import { BOX } from '../shared/fighter.js';
import { BOTTLE } from '../shared/injury.js';
import { SIDE, block, dodge, duel, press, release, walk } from './duel.js';

const START = 0.6;
const LINE = {
  straight: { kind: 'tap', ax: 0, ay: 0.72 },
  body: { kind: 'tap', ax: 0, ay: 0.2 },
  hookR: { kind: 'slash', ax: 0.45, ay: 0.72, bx: -0.45, by: 0.72 },
  hookL: { kind: 'slash', ax: -0.45, ay: 0.72, bx: 0.45, by: 0.72 },
  bodyHook: { kind: 'slash', ax: 0.45, ay: 0.15, bx: -0.45, by: 0.15 },
  uppercut: { kind: 'slash', ax: 0, ay: 0.2, bx: 0, by: 0.95 },
  overhand: { kind: 'slash', ax: 0, ay: 1, bx: 0, by: 0.3 },
};
const punch = (name) => (o) => o.gestures.push({ ...LINE[name], yaw: o.yaw });
const box = (o) => duel({ a: 'fists', b: 'fists', d: 0.95, secs: 1.6, ...o });
const lands = (name) => box({ A: [[START, punch(name)]] }).first('hit').t;
const all = Object.keys(LINE);

test('five punches, by the stroke: each lands where it is meant to, in its own time, from its own distance', () => {
  const kinds = {};
  for (const name of all) {
    let act = null;
    const r = box({ A: [[START, punch(name)]], setup: (sim, a) => {
      const step = sim.step.bind(sim);
      sim.step = () => {
        step();
        if (a.act?.punch) act = a.act;
      };
    } });
    const hit = r.first('hit');
    kinds[name] = act.punch;
    assert.equal(hit.part === 0, !name.startsWith('body'), `${name} lands on part ${hit.part}`);
  }
  assert.deepEqual(kinds, { straight: 'jab', body: 'jab', hookR: 'hook', hookL: 'hook', bodyHook: 'hook', uppercut: 'uppercut', overhand: 'overhand' });
  assert.ok(lands('straight') < lands('hookR') && lands('hookR') < lands('overhand'), 'the harder, the slower');
  const reaches = (name, d) => box({ d, A: [[START, punch(name)]] }).saw('hit');
  assert.ok(reaches('straight', 1.35) && !reaches('hookR', 1.35) && !reaches('uppercut', 1.35), 'a jab keeps hooks away');
});

test('one, two: the left first, then the right, and the second one comes quicker', () => {
  const hands = [];
  const r = box({ secs: 1.4, A: [[START, punch('straight')], [START + 0.25, punch('straight')]], setup: (sim, a) => {
    const step = sim.step.bind(sim);
    sim.step = () => {
      step();
      if (a.act?.punch && hands.at(-1)?.[0] !== a.act.punch) hands.push([a.act.punch, a.hand]);
    };
  } });
  assert.deepEqual(hands, [['jab', -1], ['cross', 1]]);
  const hits = r.log.filter((e) => e.k === 'hit').map((e) => e.t);
  assert.ok(hits.length === 2 && hits[1] - hits[0] < 0.45, `${hits}`);
});

test('hands up keep out straights and hooks at the price of puff, but an uppercut goes through', () => {
  for (const name of ['straight', 'hookR', 'hookL', 'overhand', 'bodyHook']) {
    const r = box({ A: [[START, punch(name)]], B: [[0, block()]] });
    assert.ok(r.b.blood === 100 && r.saw('block') , name);
  }
  assert.ok(box({ A: [[START, punch('uppercut')]], B: [[0, block()]] }).b.blood < 95);
});

/** Hands are up; the head moves `early` seconds before the punch would land. */
const slip = (name, side, early) => box({ A: [[START, punch(name)]], B: [[0.1, block()], [lands(name) - early, block(side)]] });

test('a head that moves in time is not there: to the side of straights, under or away from hooks', () => {
  const clear = { straight: [SIDE.right, SIDE.left, SIDE.up], hookR: [SIDE.left, SIDE.up, SIDE.low], hookL: [SIDE.right, SIDE.up, SIDE.low], uppercut: [SIDE.right, SIDE.left], overhand: [SIDE.right, SIDE.left] };
  for (const [name, sides] of Object.entries(clear)) for (const side of sides) {
    const r = slip(name, side, 0.16);
    assert.equal(r.b.blood, 100, `${name}, ${side}`);
    assert.ok(r.saw('shave', r.b) && r.b.bottle >= BOTTLE.shave && r.b.riposte >= 0, `${name}, ${side} opens them up`);
  }
});

test('moved the wrong way, into the punch, it hurts more', () => {
  const still = 100 - box({ A: [[START, punch('hookR')]] }).b.blood;
  assert.ok(100 - slip('hookR', SIDE.right, 0.16).b.blood > still);
  assert.ok(100 - slip('hookL', SIDE.left, 0.16).b.blood > still);
});

test('leaning over all the time is no defence: the next punch goes to where the head is', () => {
  for (const name of ['straight', 'hookR', 'overhand']) for (const side of [SIDE.right, SIDE.left, SIDE.low, SIDE.up]) {
    const r = box({ d: 0.85, A: [[1.2, punch(name)]], secs: 2.2, B: [[0.1, block(side)]] });
    assert.ok(!r.saw('shave'), `${name}, ${side}`);
    if (name === 'straight') assert.ok(r.b.blood < 100, `${name}, ${side} should land`);
  }
});

test('swaying back and forth does not count more than once every so often, and it tires', () => {
  const B = [[0.1, block()]];
  for (let i = 0; i < 12; i++) B.push([0.3 + i * 0.1, block(i % 2 ? SIDE.right : SIDE.left)]);
  const r = box({ d: 3, secs: 1.6, B });
  const n = r.log.filter((e) => e.k === 'slip').length;
  assert.ok(n >= 2 && n <= Math.ceil(1.3 / BOX.again) + 1, `${n} slips`);
  assert.ok(r.b.puff < 95);
});

test('body work takes the puff away', () => {
  const r = box({ A: [[START, punch('bodyHook')]], secs: 1.2 });
  const head = box({ A: [[START, punch('hookR')]], secs: 1.2 });
  assert.ok(r.b.puff < head.b.puff - 6);
});

test('held back it becomes a haymaker, with the hand on the side of the finger', () => {
  const swing = (ax) => {
    const r = box({ secs: 0.6, A: [[0.1, press(BTN.HOLD, { ax, ay: 0.6 })]] });
    assert.equal(r.a.act.kind, 'cock');
    return r.a.hand;
  };
  assert.equal(swing(0.4), 1);
  assert.equal(swing(-0.4), -1);
  const big = box({ secs: 2, A: [[0.1, press(BTN.HOLD, { ax: 0.4, ay: 0.7 })], [0.8, release(BTN.HOLD)], [0.8, punch('hookR')]] });
  assert.ok(100 - big.b.blood > 2 * (100 - box({ A: [[START, punch('hookR')]] }).b.blood));
});

test('one hand is enough to box with, and none leaves the boots', () => {
  const lose = (...parts) => (sim, a) => {
    for (const part of parts) sim.sever(a, part, [0, 1, 0], [0, 0, 1], -1, 0);
    a.blood = 100;
    a.inj.gush = 0;
  };
  for (const part of [PART.FORE_R, PART.ARM_L]) {
    const r = box({ setup: lose(part), A: [[START, punch('straight')], [START + 0.6, punch('hookR')]], secs: 2 });
    assert.ok(r.log.filter((e) => e.k === 'hit').length >= 2, `without ${part}`);
  }
  assert.ok(box({ setup: lose(PART.ARM_R, PART.ARM_L), A: [[START, punch('straight')]] }).saw('hit'));
});

test('bare hands against a blade: the arms are no guard, but the head can still get out of the way', () => {
  const cut = { kind: 'slash', ax: 0.5, ay: 0.55, bx: -0.5, by: 0.55 };
  const stab = { kind: 'tap', ax: 0, ay: 0.72 };
  const steel = (g, B) => duel({ b: 'fists', d: 1.6, secs: 1.8, A: [[START, (o) => o.gestures.push({ ...g, yaw: o.yaw })]], B });
  assert.ok(steel(cut, [[0, block()]]).b.blood < 95);
  const when = steel(stab, []).first('hit').t;
  assert.equal(steel(stab, [[0.1, block()], [when - 0.16, block(SIDE.right)]]).b.blood, 100);
  const high = steel(cut, []).first('hit').t;
  assert.equal(steel(cut, [[0.1, block()], [high - 0.2, block(SIDE.low)]]).b.blood, 100);
});
