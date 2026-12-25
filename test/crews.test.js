// Crews on paper: who may found one, ask somebody in, get in and get out. How it goes in the street is in streets.test.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CREW_MOST, CREW_WORDS, belongs, crewName, found, founderOf, isName, roomFor, takeIn, walkOut, whyNotAsk, whyNotFound } from '../shared/crews.js';
import { HOUSE, fitStreet, newStreet } from '../shared/trade.js';

const SOFA = HOUSE.findIndex((h) => h.key === 'sofa');
const twin = (save) => JSON.parse(JSON.stringify(save));

test('a name out of two lists, a colour, and only one crew at a time', () => {
  const save = newStreet();
  assert.equal(crewName([0, 0]), `The ${CREW_WORDS[0][0]} ${CREW_WORDS[1][0]}`);
  assert.equal(new Set(CREW_WORDS[0].flatMap((_, i) => CREW_WORDS[1].map((__, k) => crewName([i, k])))).size, CREW_WORDS[0].length * CREW_WORDS[1].length);
  for (const name of [undefined, null, 'x', [], [0], [0, 1, 2], [-1, 0], [0, 16], [0.5, 1], ['0', 1], [NaN, 0]]) {
    assert.ok(!isName(name));
    assert.equal(whyNotFound(save, name, 1, 10, []), 'none');
  }
  for (const color of [undefined, -1, 10, 1.5, NaN, '2']) assert.equal(whyNotFound(save, [1, 2], color, 10, []), 'none');
  assert.equal(whyNotFound(save, [1, 2], 3, 10, [[1, 2]]), 'name');
  assert.equal(whyNotFound(save, [1, 2], 3, 10, [[2, 1]]), '');
  found(save, 1234567, 17, [1, 2], 3);
  assert.equal(founderOf(save.crew.key), 1234567);
  assert.equal(whyNotFound(save, [1, 3], 3, 10, []), 'crew');
  assert.ok(belongs(save, 1234567, save));
  assert.ok(!belongs(save, 7654321, null), 'a save that says it owns the crew of somebody else');
});

test('the sofa says how many there is room for, and somebody long gone makes room for somebody who is here', () => {
  const boss = newStreet();
  found(boss, 1, 0, [0, 0], 0);
  assert.equal(roomFor(boss), 2);
  const [a, b, c] = [newStreet(), newStreet(), newStreet()];
  const here = [1, 10, 11, 12];
  assert.ok(takeIn(boss, a, 10, here));
  assert.ok(belongs(a, 10, boss) && !belongs(a, 11, boss));
  assert.equal(whyNotAsk(boss, b, 11, here), 'sofa');
  assert.ok(!takeIn(boss, b, 11, here));
  assert.equal(b.crew, null);
  assert.equal(whyNotAsk(a, b, 11, here), 'owner');
  assert.equal(whyNotAsk(boss, a, 10, here), 'mate');
  assert.equal(whyNotAsk(b, c, 12, here), 'nocrew');
  boss.house[SOFA] = 3;
  assert.equal(roomFor(boss), CREW_MOST);
  assert.ok(takeIn(boss, b, 11, here));
  const other = newStreet();
  found(other, 12, 0, [1, 1], 1);
  assert.equal(whyNotAsk(boss, other, 12, here), 'other');
  // 10 has not been seen for days: 12 gets the last place on a sofa for three.
  boss.house[SOFA] = 1;
  assert.ok(takeIn(boss, c, 12, [1, 11, 12]));
  assert.deepEqual(boss.crew.with, [11, 12]);
  assert.ok(!belongs(a, 10, boss), 'and 10 finds out on coming back');
});

test('getting out, and what becomes of a crew when its founder has had enough', () => {
  const [boss, a] = [newStreet(), newStreet()];
  found(boss, 1, 0, [0, 0], 0);
  takeIn(boss, a, 10, [1, 10]);
  assert.ok(belongs(a, 10, null), 'with the founder away their word has to do');
  assert.ok(walkOut(a, 10, boss));
  assert.deepEqual([a.crew, boss.crew.with], [null, []]);
  assert.ok(!walkOut(a, 10, boss));
  takeIn(boss, a, 10, [1, 10]);
  walkOut(boss, 1, boss);
  assert.ok(!belongs(a, 10, boss));
  // Founded again under the same name it is another crew.
  found(boss, 1, 1, [0, 0], 0);
  assert.ok(!belongs(a, 10, boss));
});

test('a crew in a save stays as it was, and a made-up one gets nobody anywhere', () => {
  const [boss, a] = [newStreet(), newStreet()];
  found(boss, 4000000000, 999, [15, 15], 9);
  takeIn(boss, a, 10, [10]);
  assert.deepEqual(twin(fitStreet(twin(boss))), twin(boss));
  assert.deepEqual(twin(fitStreet(twin(a))), twin(a));
  const liar = newStreet();
  liar.crew = { key: boss.crew.key, name: [15, 15], color: 9, own: false, with: [] };
  assert.ok(!belongs(liar, 11, boss));
});
