// What one hears in Camlock: from where, when, and nothing that has not been made.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Ears } from '../client/audio/ears.js';
import { soleOf } from '../client/audio/district.js';
import { SOUNDS } from '../client/audio/sounds.js';
import { TRAIN, trainOver } from '../shared/crowd.js';
import { newFox } from '../shared/fox.js';
import { newShow } from '../shared/onlookers.js';

/** Somebody at p for `secs`; change(t, view) may alter what goes on. Returns what was played, [key, when], and what was held at the end. */
function listens(p, secs, change = () => {}, from = 1) {
  const told = [];
  let held = new Map();
  const out = {
    play: (key, at, gain) => { assert.ok(SOUNDS[key], `there is no ${key}`); assert.ok(gain > 0 && gain < 3, `${key} at ${gain}`); told.push([key, now, at && [...at]]); },
    hold: (key, id, at, gain, rate) => { assert.ok(SOUNDS[key]?.loop, `there is no loop ${key}`); assert.ok(gain >= 0 && gain < 3 && rate > 0.5 && rate < 2, `${key} at ${gain}, ${rate}`); held.set(`${key} ${id}`, gain); },
    dip() {}, now: () => now, luck: () => 0.5,
  };
  let now = from;
  const ears = new Ears(out);
  ears.enter('town');
  ears.ear = p;
  const view = { map: 'town', t: from, clock: from, me: -1, fighters: [], pigeons: [], birds: [], fedsStart: Infinity,
    crowd: { x: 0, z: 0, n: 0, at: 0, show: newShow(), shut: false, fox: newFox(), steps: [] } };
  for (; now < from + secs; now += 1 / 30) {
    view.t = view.clock = now;
    view.crowd.steps.length = 0;
    change(now - from, view);
    held = new Map();
    ears.loops.district.frame(ears, view, 1 / 30);
  }
  return { told, held, keys: told.map(([key]) => key) };
}

test('each place of the town has its own sound', () => {
  const lock = listens([-24, 1.7, -9], 1).held;
  assert.ok(lock.has('loop.canal 0') && lock.has('loop.lock -30') && lock.has('loop.lock -18'));
  const gym = listens([-13, 1.7, -25], 1).held;
  assert.ok(gym.has('loop.gym 0') && gym.has('loop.studio 0') && !gym.has('loop.canal 0'));
  const road = listens([0, 1.7, 34], 1).held;
  assert.equal(road.size, 0, [...road.keys()].join(' '));
  assert.ok(listens([-13, 1.7, -32], 1).held.get('loop.gym 0') > gym.get('loop.gym 0'), 'inside it is louder');
  assert.equal(listens([-42, -12, 0], 1, () => {}, 12).held.size, 0, 'at home one hears nothing of it');
});

test('the train is heard while it is to be seen, and only then', () => {
  let [seen, heard] = [0, 0];
  for (let t = 0; t < 80; t += 0.5) {
    const train = trainOver(t);
    if (train) {
      seen++;
      assert.ok(Math.abs(train.front - train.back) > 60 && Math.abs(train.front) <= TRAIN.end + 70);
    }
    if (listens([10, 1.7, -20], 1 / 30, () => {}, t).held.has('loop.rail 0')) heard++;
  }
  assert.equal(seen, heard);
  assert.ok(seen > 40 && seen < 64, `${seen} half seconds of 160`);
});

test('steps sound of what is under them', () => {
  assert.equal(soleOf([0, 0, 20]), 'step.town');
  assert.equal(soleOf([50, 1.5, -3]), 'step.wood');
  assert.equal(soleOf([20, 0.4, -6]), 'step.wood');
  assert.equal(soleOf([20, 0, -8.5]), 'step.wet');
  assert.equal(soleOf([0, 0.6, -3]), 'step.town', 'the road over the canal');
  assert.equal(soleOf([2, -14, 0]), 'step.wood');
  const { told } = listens([0, 1.7, 20], 0.05, (t, view) => view.crowd.steps.push(1, 0, 21));
  assert.equal(told[0][0], 'step.town');
});

test('a bout at the Cage: gates, floodlights one after the other, whistle, what they shout, whistle', () => {
  const { told, keys, held } = listens([-30, 1.7, 9], 20, (t, view) => {
    const { crowd } = view;
    crowd.at = 9;
    crowd.shut = t > 2 && t < 17;
    const phase = t < 3 ? 'called' : t < 7 ? 'count' : t < 15 ? 'fight' : 'over';
    crowd.show.phase = phase;
    if (t > 9 && crowd.show.n === 0) Object.assign(crowd.show, { n: 1, thrill: 'ohh', at: view.t });
    if (t > 11 && crowd.show.n === 1) Object.assign(crowd.show, { n: 2, thrill: 'cheer', at: view.t });
  });
  const count = (key) => keys.filter((k) => k === key).length;
  assert.equal(count('town.gate'), 2);
  assert.equal(count('town.mast'), 4);
  const masts = told.filter(([key]) => key === 'town.mast').map(([, t]) => t);
  assert.ok(masts.every((t, i) => !i || Math.abs(t - masts[i - 1] - 0.26) < 0.05), masts.join(' '));
  assert.equal(count('town.whistle'), 2);
  assert.equal(count('crowd.ohh'), 1);
  assert.equal(count('crowd.cheer'), 2, 'one for the blow, one at the end');
  assert.ok(count('town.drum') >= 8 && count('town.drum') < 24, `${count('town.drum')} on the drum`);
  assert.ok(held.has('loop.crowd 0'));
  // Whoever comes along in the middle of it does not get all of it at once.
  assert.deepEqual(listens([-30, 1.7, 9], 1, (t, view) => Object.assign(view.crowd, { at: 0, shut: true, show: { ...newShow(), phase: 'fight', n: 7, thrill: 'cheer', at: 0 } })).keys, []);
});

test('the fox: a word when it is back, a whine before it goes to somebody else, and the town holds its breath', () => {
  const says = (does, gx) => (t, view) => { Object.assign(view.crowd.fox, { there: true, x: 0, y: 0, z: 20, does: t < 1 ? 'waits' : does, gx }); view.crowd.n = 8; view.crowd.z = 20; };
  assert.deepEqual(listens([0, 1.7, 24], 3, says('heel', 0)).keys, ['fox.yip']);
  const before = listens([0, 1.7, 24], 0.9, says('heel', 0)).held.get('loop.market 0');
  const moment = listens([0, 1.7, 24], 6, says('moment', 4));
  assert.deepEqual(moment.keys, ['fox.whine']);
  assert.ok(moment.held.get('loop.market 0') < before * 0.3);
});
