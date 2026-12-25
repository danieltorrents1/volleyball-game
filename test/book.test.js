// The book of One Life on the device: what is written down when, and that closing the page never pays.
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { PHASE } from '../shared/constants.js';
import { THINGS, copyOf, gain, newLife, owns, settle } from '../shared/life.js';
import { Life } from '../client/life.js';

const store = new Map();
beforeEach(() => {
  store.clear();
  globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
});

const thing = (key) => THINGS.find((t) => t.key === key).id;
const rich = () => {
  const life = newLife();
  for (const k of ['vest', 'sword']) gain(life, thing(k));
  life.nights = life.picks = 3;
  return life;
};
const message = (phase, life, more = {}) => ({ phase, serial: 1, settings: { mode: 'life' }, news: null, players: [{ id: 1, name: 'Zara', life, alive: true }, { id: 2, name: 'Nan', life: newLife(), alive: true }], ...more });
/** Somebody who owns a vest and a sword, out in a fight. */
const outside = (street = true) => {
  const book = new Life();
  book.book.life = rich();
  book.room(message(PHASE.COUNTDOWN, rich()), 1, street);
  return book;
};

test('a night begins: written down at once, and closing the page costs the best thing', () => {
  assert.equal(outside().out, 1);
  const again = new Life();
  assert.deepEqual([again.out, again.notice], [0, { lost: thing('sword'), over: false }]);
  assert.ok(!owns(again.life, thing('sword')) && owns(again.life, thing('vest')));
  assert.equal(new Life().notice, null, 'paid once');
});

test('closing the page on the floor costs the life', () => {
  const book = outside();
  book.watch({ floor: true });
  assert.equal(book.out, 2);
  const again = new Life();
  assert.ok(again.notice.over && again.life.owned === 0 && again.past[0].how === 'left');
});

test('a place that the room has kept: nothing has been paid', () => {
  outside(false).watch({ floor: true });
  const again = new Life();
  again.room(message(PHASE.FIGHT, rich()), 1, false);
  assert.deepEqual([again.out, again.notice, again.past.length, owns(again.life, thing('sword'))], [2, null, 0, true]);
  assert.equal(JSON.parse(store.get('london-simulator.life')).out, 2, 'and that is written down too');
});

test('a place that the room has given away: the price, and it is told', () => {
  const book = outside(false);
  const left = book.bring();
  assert.ok(!owns(left, thing('sword')) && owns(book.life, thing('sword')));
  book.room(message(PHASE.LOBBY, left), 1, false);
  assert.deepEqual([book.out, book.notice.lost], [0, thing('sword')]);
});

test('finished: buried once, with the name of whoever did it and how', () => {
  const book = outside();
  const [mine, theirs] = [rich(), newLife()];
  const news = settle([{ id: 1, life: mine, how: 'dead', by: 2 }, { id: 2, life: theirs, how: 'won', by: -1 }]);
  const over = message(PHASE.ROUND_OVER, mine, { news });
  book.room(over, 1, true);
  book.event({ k: 'die', f: 7, how: 'heart' }, new Map([[7, 1]]), 1);
  book.room({ ...over, phase: PHASE.MATCH_OVER }, 1, true);
  assert.deepEqual([book.out, book.past.length, book.past[0].by, book.past[0].how, book.life.owned], [0, 1, 'Nan', 'heart', 0]);
  assert.ok(book.morning.over && book.morning.others[0].how === 'won');
  const again = new Life();
  again.room({ ...over, phase: PHASE.MATCH_OVER }, 1, true);
  assert.equal(again.past.length, 1);
});

test('other games leave the book alone, and it works where storage is blocked', () => {
  globalThis.localStorage = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } };
  const book = new Life();
  book.book.life = rich();
  book.room({ ...message(PHASE.FIGHT, null), settings: { mode: 'last' } }, 1, false);
  assert.deepEqual([book.out, copyOf(book.life)], [0, rich()]);
  assert.equal(book.walkOut(), null);
});
