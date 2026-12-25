// The streets for a longer while: those who live here and their day, trouble with a price on its head, clothes, and what a step of it costs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { owns } from '../shared/life.js';
import { TROUBLE, strangerAt } from '../shared/jobs.js';
import { TOWN } from '../shared/streets.js';
import { PLACES } from '../shared/town.js';
import { newStreet } from '../shared/trade.js';
import { LINES, SAYINGS, answerTo } from '../shared/wander.js';
import { PIECES, readOutfit, wearWorth } from '../shared/wear.js';
import { Evening, OPEN, known, sound, thing } from './evening.js';

const quiet = { crowd: 0, trouble: false };
const [SOUTH] = OPEN;
const spot = (key) => PLACES.find((p) => p.key === key).p;
const at = (key) => [spot(key)[0], 0.14, spot(key)[2]];
test('the town is full of people from the first moment on, they go about their day, and nobody gets stuck, wet or lost', () => {
  const town = new Evening({ crowd: 12 });
  const { streets } = town;
  assert.ok(streets.seats.length >= 9 && streets.seats.some((s) => s.kind === 'nan'));
  assert.equal(streets.seat(streets.fox.id).kind, 'nan', 'on the first day the fox is with Nan');
  const did = new Set();
  const where = new Map();
  let wet = 0;
  let slow = 0;
  town.pass(420, () => {
    if (streets.ticks % 30 !== 0) return;
    sound(town);
    for (const seat of streets.seats) {
      const { body: f, bot, errand } = seat;
      if (errand !== null) did.add(errand.what);
      if (f.pelvis.y < 0.2) wet++;
      const last = where.get(seat) || { x: 0, z: 0, t: 0 };
      where.set(seat, last);
      const walks = Math.hypot(bot.path.mx, bot.path.mz) > 0.2 && bot.foes.length === 0;
      if (walks && Math.hypot(f.pelvis.x - last.x, f.pelvis.z - last.z) < 0.5) slow = Math.max(slow, ++last.t / 2);
      else Object.assign(last, { x: f.pelvis.x, z: f.pelvis.z, t: 0 });
    }
  });
  assert.ok(did.size >= 12, [...did].join());
  assert.equal(wet, 0, 'somebody has walked into the canal');
  assert.ok(slow < 5, `somebody has not got anywhere for ${slow} s`);
  assert.ok(streets.books.made.doners > 100, 'they work, too');
  assert.ok(streets.town.walls.some((w) => w.by !== null), 'and paint');
  assert.equal(streets.seats.filter((s) => s.save.cash > 25).length, 0, 'nobody of them is worth robbing');
});

test('people come and go, and the town stays about as full as it is meant to be', () => {
  const town = new Evening({ crowd: 8, trouble: false });
  const { streets } = town;
  town.pass(20);
  const living = () => streets.seats.filter((s) => s.kind === 'resident' || s.kind === 'nan').length;
  assert.equal(living(), 7);
  for (let id = 1; id <= 5; id++) town.join(id);
  town.pass(150);
  assert.ok(living() <= 4, `${living()} of them and five people`);
  for (let id = 1; id <= 5; id++) town.leave(id);
  town.pass(60);
  assert.ok(living() >= 6);
  sound(town);
});

test('talking to those who live here: they answer, join whoever has a name, follow, help, and go home when told to', () => {
  const town = new Evening({ crowd: 0, trouble: false });
  const { streets } = town;
  const a = town.join(1, { save: { ...known(100), word: 1100 }, at: [SOUTH[0], SOUTH[1], SOUTH[2]] });
  const seat = streets.join({ id: 200, bot: 1, save: newStreet(), kind: 'resident', who: { name: 'Priya', color: 1, hat: 1, skin: 1 }, gear: { weapon: 'umbrella', kit: [0, 0, 0, 0] }, at: [SOUTH[0] + 1.6, SOUTH[1], SOUTH[2]] });
  streets.send(200, [SOUTH[0] + 1.6, SOUTH[2]], 0, 4);
  let answer = 0;
  town.play([(function* () {
    yield* a.wait(0.5);
    yield* a.wants('line', { i: LINES.well });
    yield* a.wait(TOWN.thinks + 0.5);
    answer = a.lines.filter((l) => l.id === 200 && l.line === answerTo(LINES.well, false, false)).length;
    assert.ok(answer > 0);
    yield* a.wants('crew', { name: [2, 2], color: 4 });
    yield* a.wants('ask', { id: 200 });
    assert.deepEqual([a.last().k, seat.team === a.seat.team], ['mates', true]);
    yield* a.wants('line', { i: LINES.follow });
    yield* a.walk(SOUTH[0] + 14, SOUTH[2]);
    yield* a.wait(4);
    assert.ok(Math.hypot(seat.body.pelvis.x - a.body.pelvis.x, seat.body.pelvis.z - a.body.pelvis.z) < TOWN.heel + 1.5, 'at their heels');
    yield* a.wants('line', { i: LINES.leave });
    assert.equal(seat.boss, -1);
    // Five lines in ten seconds are enough.
    for (let i = 0; i < 6; i++) yield* a.wants('line', { i: LINES.nod });
    assert.equal(a.last().k, 'hush');
    for (const i of [SAYINGS, -1, 0.5, 'x', null]) yield* a.wants('line', { i });
  })()], 60);
  // Without a name nobody joins anybody.
  const b = town.join(2, { save: { ...known(0), word: 900 }, at: at('board') });
  const other = streets.join({ id: 201, bot: 2, save: newStreet(), kind: 'resident', who: { name: 'Abdi', color: 1, hat: 1, skin: 1 }, gear: { weapon: 'knife', kit: [0, 0, 0, 0] }, at: [at('board')[0], 0.14, at('board')[2] + 1.4] });
  town.play([(function* () {
    yield* b.wants('crew', { name: [3, 1], color: 5 });
    yield* b.wants('ask', { id: 201 });
    assert.equal(b.last().k, 'unheard');
  })()], 10);
  assert.equal(other.save.crew, null);
  // Whoever leaves the town leaves nobody behind in their crew.
  town.leave(1);
  assert.equal(seat.save.crew, null);
  sound(town);
});

test('those who live here defend themselves, and let go whoever they beat', () => {
  const town = new Evening({ crowd: 0, trouble: false });
  const a = town.join(1, { save: known(60, 'umbrella'), at: SOUTH });
  const seat = town.streets.join({ id: 200, bot: 3, save: newStreet(), kind: 'resident', who: { name: 'Zaynab', color: 1, hat: 1, skin: 1 }, gear: { weapon: 'sword', kit: [0, 0, 0, 0] }, at: [SOUTH[0] + 2, SOUTH[1], SOUTH[2]] });
  town.streets.send(200, [SOUTH[0] + 2, SOUTH[2]], 0, 90);
  town.pass(TOWN.shield + 0.2);
  town.play([(function* () {
    yield* a.fight({ body: seat.body }, { secs: 2 });
    // And then they only stand there and take it.
    for (let t = 0; t < 40 * 60 && a.body.floor <= 0; t++) yield;
    for (let t = 0; t < 8 * 60 && a.body.floor > 0; t++) yield;
  })()], 60);
  assert.deepEqual([a.save.stats.beaten, a.save.stats.lives, a.save.cash, owns(a.save.life, thing('umbrella'))], [1, 0, 0, true]);
  sound(town);
});

test('trouble: goes for full pockets, says so first, and is worth what the board says to whoever deals with it', () => {
  const town = new Evening({ crowd: 0 });
  const { streets } = town;
  const it = strangerAt(0);
  const a = town.join(1, { save: known(TROUBLE.carries, 'axe', 'vest'), at: at('board') });
  town.pass(2.5);
  assert.deepEqual([a.town.trouble.name, a.town.trouble.pay, a.last('trouble').who], [it.name, it.pay, it.name]);
  const seat = streets.seat(a.town.trouble.id);
  assert.ok(!seat.body.away, 'with the weapon out');
  // In front of them on the road, with a hundred Ps in the pocket.
  const { x, z } = seat.body.pelvis;
  const { yaw } = seat.body;
  let warned = -1;
  let struck = -1;
  a.body.place([x + Math.sin(yaw) * 5, 0.14, z + Math.cos(yaw) * 5], yaw + Math.PI);
  a.body.protect = 0;
  town.play([(function* () {
    yield* a.faces({ body: seat.body }, 1.5);
    yield* a.draws();
    yield* a.fight({ body: seat.body }, { secs: 60, every: 0.6 });
    if (seat.body.floor > 0) yield* a.judges({ body: seat.body }, true);
  })()], 90, () => {
    if (warned < 0 && a.lines.some((l) => l.line === LINES.pockets)) warned = streets.clock;
    if (struck < 0 && streets.events.some((e) => e.k === 'hit' && e.f === a.body.id)) struck = streets.clock;
  });
  assert.ok(warned > 0, 'nobody is jumped without a word');
  assert.ok(struck < 0 || struck - warned >= TROUBLE.warns - 0.2, `${struck - warned} s`);
  if (a.save.stats.floored === 1) {
    assert.equal(streets.books.made.trouble, it.pay);
    assert.deepEqual([a.last('dealt').by, a.save.stats.trouble], ['P1', 1]);
    town.pass(1);
    assert.equal(a.town.trouble, null);
  }
  // The next one comes when the clock says so, and is somebody else.
  while (streets.clock < TROUBLE.every + 1.2) town.pass(1);
  assert.equal(a.town.trouble.name, strangerAt(1).name);
  sound(town);
});

test('clothes: bought where they hang, worn at once or hung up at home, sold only off one\'s own back, a trophy for whoever finishes one', () => {
  const town = new Evening(quiet);
  const a = town.join(1, { save: known(900), at: at('norf') });
  const coat = PIECES.filter((p) => p.at === 'norf' && p.slot === 1 && p.price > 100 && p.price < 500 && p.way === p.id)[0];
  const worn = (l) => readOutfit(l.save.outfit)[coat.slot];
  town.play([(function* () {
    yield* a.wants('buy', { wear: 'x', color: 0 });
    assert.equal(a.last().k, 'none');
    yield* a.wants('buy', { wear: coat.id, color: 0, on: true });
    assert.deepEqual([a.last().k, a.save.cash, worn(a).id, a.save.wardrobe.length], ['bought', 900 - coat.price, coat.id, 1]);
    yield* a.wait(0.6);
    assert.deepEqual(a.town.people[0].outfit, a.save.outfit, 'and everybody sees it');
    // Not for sale to somebody who has not brought it, and not in the street.
    yield* a.wants('sell', { wear: coat.id, color: 0 });
    assert.equal(a.last().k, 'far');
    yield* a.go('quid');
    yield* a.wants('sell', { wear: coat.id, color: 1 });
    assert.equal(a.last().k, 'none');
    yield* a.wants('sell', { wear: coat.id, color: 0 });
    assert.deepEqual([a.last().k, a.last().ps, a.save.wardrobe.length], ['sold', wearWorth(coat.id), 0]);
    assert.notEqual(worn(a).id, coat.id);
  })()], 90);
  // Nobody puts on what they do not own, whatever they send.
  const before = a.save.outfit.join();
  const dear = PIECES.reduce((best, p) => (p.price > PIECES[best].price ? p.id : best), 0);
  town.play([(function* () {
    for (const outfit of [undefined, 5, [], [dear, 0], Array.from({ length: 10 }, () => dear), Array.from({ length: 10 }, () => NaN)]) yield* a.wants('dress', { outfit });
  })()], 10);
  assert.ok(!readOutfit(a.save.outfit).some((o) => o.id === dear), before);
  sound(town);
});

test('a step with sixteen people takes less than a millisecond', () => {
  // The same evening three times over, and of each step only the quickest: whatever else this machine is doing slows down one of them, hardly ever all three.
  const times = new Array(300).fill(1e9);
  for (let play = 0; play < 3; play++) {
    const town = new Evening({ crowd: 16, trouble: true });
    for (let id = 1; id <= 4; id++) town.join(id, { save: known(50, 'bat') });
    town.pass(3);
    assert.ok(town.streets.seats.length >= 16);
    for (let i = 0; i < times.length; i++) {
      const t = performance.now();
      town.streets.step();
      times[i] = Math.min(times[i], performance.now() - t);
      town.streets.post.length = 0;
    }
  }
  const mean = times.reduce((a, b) => a + b, 0) / times.length;
  if (process.env.TELL) console.log(`${mean.toFixed(2)} ms a step`);
  assert.ok(mean < 1, `${mean.toFixed(2)} ms`);
});
