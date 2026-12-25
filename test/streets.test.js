// The streets as people live through them: arrive, shop, work, fight, lose, start again. Everybody in here knows only what a page
// knows and does only what a page can do (evening.js), with real bodies in the real town.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BTN, PART } from '../shared/constants.js';
import { found, takeIn } from '../shared/crews.js';
import { THINGS, owns } from '../shared/life.js';
import { DONER, HAULS, TROLLEY, WALL, newWalls } from '../shared/jobs.js';
import { TOLD, TOWN } from '../shared/streets.js';
import { BANDOS, DOORS, PARTS_OF_TOWN, PLACES, ROOM, ROOMS, SUNK, zoneAt } from '../shared/town.js';
import { FOOD, PAIR, START, fitStreet, homeOf, priceOf } from '../shared/trade.js';
import { LINES, SAYINGS } from '../shared/wander.js';
import { PIECES, rackOf, readOutfit } from '../shared/wear.js';
import { FOX, MARK, NAMES, WORD, newTalk, newTown } from '../shared/word.js';
import { Evening, OPEN, known, sound, thing } from './evening.js';

const quiet = { crowd: 0, trouble: false };
const [SOUTH, NORTH] = OPEN;
const beside = ([x, y, z], dx) => [x + dx, y, z];
const spot = (key) => PLACES.find((p) => p.key === key).p;
/** In front of a counter. */
const at = (key) => [spot(key)[0], 0.14, spot(key)[2]];
const has = (l, key) => owns(l.save.life, thing(key));
test('arriving: at the station, among friends of nobody, and told everything there is to know about the town once', () => {
  const town = new Evening(quiet);
  const a = town.join(1);
  town.pass(0.6);
  assert.equal(a.seat.zone, 'safe');
  assert.ok(a.body.away && a.body.protect > 2);
  assert.deepEqual([...a.knows].sort(), Object.keys(newTalk()).sort());
  assert.deepEqual(a.town.names, NAMES.map((n) => n.first[0]));
  assert.deepEqual([a.save.cash, a.mine.at, a.mine.job, a.mine.home], [START, '', null, 1]);
  assert.equal(a.save.outfit.length, 10);
  // Nothing happens, so nobody is told anything, but for the prices, which never stand still.
  const { count } = a.bytes;
  town.pass(5);
  assert.ok(a.bytes.count - count < 12, `${a.bytes.count - count} messages in five quiet seconds`);
  sound(town);
});

test('shopping: walk there, pay, and walk out with it in the coat', () => {
  const town = new Evening(quiet);
  const a = town.join(1, { save: known(200) });
  town.play([(function* () {
    yield* a.wants('buy', { thing: thing('bat') });
    assert.equal(a.last().k, 'far');
    assert.ok(yield* a.go('tools'));
    yield* a.wants('buy', { thing: thing('sword') });
    assert.equal(a.last().k, 'none', 'not on this counter');
    yield* a.wants('buy', { thing: thing('axe') });
    assert.equal(a.last().k, 'poor');
    yield* a.wants('buy', { thing: thing('bat') });
    assert.deepEqual([a.last().k, a.save.cash, has(a, 'bat')], ['bought', 60, true]);
    assert.equal(a.save.life.weapon, THINGS[thing('bat')].n, 'whatever one has just bought is what one draws');
    yield* a.wants('buy', { thing: thing('bat') });
    assert.equal(a.last().k, 'own');
    // Quid Pro Quo gives half.
    yield* a.go('quid');
    yield* a.wants('sell', { thing: thing('bat') });
    assert.deepEqual([a.last().k, a.save.cash, has(a, 'bat')], ['sold', 130, false]);
  })()], 90);
  assert.equal(town.streets.books.used.shops, 140);
  assert.ok(a.body.away && a.body.coat.w.key === 'knife');
  sound(town);
});

test('on a safe street the weapon stays in the coat, and out on the road it comes out', () => {
  const town = new Evening(quiet);
  const a = town.join(1, { save: known(50) });
  town.play([a.draws(1)]);
  assert.ok(a.body.away);
  assert.equal(a.last().k, 'safe');
  const b = town.join(2, { save: known(50), at: SOUTH });
  town.play([b.draws()]);
  assert.ok(!b.body.away);
  // By itself it goes away again, and on a safe street sooner.
  town.pass(TOWN.tuck + 1.5);
  assert.ok(b.body.away, 'nobody about, and the weapon still in the hand');
});

test('newcomers have three minutes, and a counter protects whoever stands at it; but whoever draws means it', () => {
  const town = new Evening(quiet);
  const a = town.join(1, { save: known(50, 'bat'), at: beside(SOUTH, -1.6) });
  const b = town.join(2, { at: beside(SOUTH, 0) });
  town.play([(function* () {
    yield* a.fight(b, { secs: 8 });
  })()], 10);
  assert.equal(b.body.blood, 100);
  assert.equal(b.seat.drew, false);
  town.play([b.draws()]);
  town.play([(function* () {
    yield* a.fight(b, { secs: 8 });
  })()], 10);
  assert.ok(b.body.blood < 100);
  // The counter of Quid Pro Quo is out on the road.
  const place = PLACES.find((p) => p.safe > 0 && zoneAt(p.p[0], 1, p.p[2]) === 'road');
  const c = town.join(3, { save: known(500), at: at(place.key) });
  town.pass(0.2);
  assert.ok(c.seat.safe && c.seat.zone === 'road');
});

test('a fair fight, and the loser is let go: the Ps change hands, the things do not, and the town thinks of both what it saw', () => {
  const town = new Evening(quiet);
  const a = town.join(1, { save: known(200, 'bat'), at: beside(SOUTH, -1.6) });
  const b = town.join(2, { save: known(120, 'machete', 'vest'), at: beside(SOUTH, 1.6) });
  town.play([b.draws(), a.draws()]);
  let won = false;
  town.play([(function* () {
    won = yield* a.fight(b);
    assert.equal(b.mine.save.out, 2);
    yield* a.judges(b, true);
  })()], 60, () => sound(town));
  assert.ok(won && b.body.alive && b.body.floor === 0);
  assert.deepEqual([a.save.cash, b.save.cash], [320, 0]);
  assert.ok(has(b, 'machete') && has(b, 'vest') && b.save.stats.lives === 0);
  assert.deepEqual([a.save.word, b.save.word, a.save.fair, b.save.fair], [916, 884, 10, 10]);
  assert.deepEqual([a.save.run, a.save.clean, b.save.run, b.save.clean], [1, 2, 0, 0]);
  assert.equal(a.save.marks[MARK.gent], 1);
  assert.deepEqual([a.last().k, b.last().k, b.last().ps], ['mercy', 'freed', 120]);
  assert.ok(b.body.blood === TOWN.blood && b.body.protect > 5);
  // On their feet again, and out of there on their own two legs.
  let away = false;
  town.play([(function* () {
    yield* b.wait(1.5);
    away = yield* b.walk(SOUTH[0] + 12, SOUTH[2], { secs: 15 });
  })()], 20);
  assert.ok(away && b.body.away !== undefined);
  // When it is over everybody has what is theirs, in the coat and whole.
  town.pass(TOWN.fight + TOWN.tuck);
  assert.deepEqual([a.save.out, b.save.out, a.body.away, b.body.away], [0, 0, true, true]);
  assert.equal(b.body.coat.w.key, 'machete');
  assert.equal(town.streets.sim.items.length, 0);
  assert.deepEqual([a.save.stats.floored, a.save.stats.freed, b.save.stats.beaten], [1, 1, 1]);
  sound(town);
});

test('finished: everything they carried is gone, what is at home stays, and they start again there with a kitchen knife', () => {
  const town = new Evening(quiet);
  const loser = known(120, 'machete', 'vest');
  Object.assign(loser, { tin: 50, stash: 1 << thing('axe'), house: [1, 1, 1, 0, 0, 0], word: 1200, pairs: 2, paid: 90 });
  loser.life.graft = 70;
  loser.life.body[0] = 2;
  loser.life.skill[THINGS[thing('machete')].n] = 400;
  const a = town.join(1, { save: known(10, 'bat'), at: beside(SOUTH, -1.6) });
  const b = town.join(2, { save: loser, at: beside(SOUTH, 1.6) });
  town.play([b.draws(), a.draws()]);
  town.play([(function* () {
    yield* a.fight(b);
    yield* a.judges(b, false);
  })()], 60, () => sound(town));
  assert.ok(!b.body.alive);
  assert.ok(has(a, 'machete') && has(a, 'vest') && a.save.pairs === 2 && a.save.cash === 130);
  assert.deepEqual([a.last('took').cash, a.save.stats.ended, a.save.life.kills], [120, 1, 1]);
  assert.equal(b.last('over').who, 'P1');
  assert.deepEqual([b.save.life.owned, b.save.cash, b.save.pairs, b.save.life.graft, b.save.life.body[0], b.save.stats.lives], [0, 0, 0, 0, 0, 1]);
  assert.ok(b.save.life.skill[THINGS[thing('machete')].n] > 0, 'the hands remember half of it');
  assert.deepEqual([b.save.tin, b.save.stash, b.save.house.join(), b.save.word < 1200 && b.save.word > 1100], [50, 1 << thing('axe'), '1,1,1,0,0,0', true]);
  town.pass(TOWN.back + 0.5);
  assert.ok(b.body.alive && b.body.blood === 100 && b.mine.at === `bando${b.mine.home}`);
  assert.equal(b.body.coat.w.key, 'knife');
  town.play([(function* () {
    yield* b.wants('take', { thing: thing('axe') });
    yield* b.wants('use', { place: 'out' });
  })()]);
  assert.ok(has(b, 'axe') && b.mine.at === '' && b.body.protect > 2);
  assert.ok(b.body.coat.w.key === 'axe' || b.save.life.weapon !== THINGS[thing('axe')].n);
  town.pass(12);
  assert.equal(town.streets.sim.fighters.length, 2, 'the body has been taken away');
  sound(town);
});

test('out of the blue: whoever starts on somebody with the weapon in the coat gets nothing but Ps out of it', () => {
  const town = new Evening(quiet);
  const a = town.join(1, { save: known(0, 'bat'), at: beside(SOUTH, -1.6) });
  const b = town.join(2, { save: known(30, 'machete'), at: beside(SOUTH, 1.6) });
  let first = 0;
  town.play([(function* () {
    yield* a.fight(b);
    yield* a.judges(b, true);
  })()], 60, () => {
    for (const e of town.streets.events) if (e.k === 'hit' && first === 0) first = e.dmg;
  });
  assert.ok(first > 0 && first <= 12, `${first}`);
  assert.deepEqual([a.save.cash, a.save.word, b.save.word, a.save.run, a.save.marks[MARK.gent]], [30, 900, 900, 0, 0]);
  assert.equal(b.save.clean, 0, 'dirty trainers are dirty trainers');
});

test('two against one: nobody finishes them, and it is no fair fight for anybody', () => {
  const town = new Evening(quiet);
  const a = town.join(1, { save: known(0, 'bat'), at: beside(SOUTH, -1.6) });
  const c = town.join(3, { save: known(0, 'machete'), at: beside(NORTH, 0) });
  const b = town.join(2, { save: known(80, 'umbrella'), at: beside(SOUTH, 1.6) });
  c.body.place([SOUTH[0] + 3.2, SOUTH[1], SOUTH[2]], -Math.PI / 2);
  town.play([b.draws(), a.draws(), c.draws()]);
  const both = [a, c].map((l) => (function* () {
    yield* l.fight(b);
    if (l === a) yield* l.judges(b, false);
  })());
  town.play(both, 60);
  town.pass(TOWN.tuck);
  assert.ok(b.body.alive && b.body.floor === 0 && b.save.stats.lives === 0, 'they live');
  assert.ok(b.last('gone').k === 'gone' || b.last('freed').k === 'freed');
  assert.deepEqual([a.save.word, c.save.word, b.save.word], [900, 900, 900]);
  sound(town);
});

test('a fight comes along: no service, no door and no safety for ten seconds after a blow', () => {
  const town = new Evening(quiet);
  const place = PLACES.find((p) => p.key === 'bando1');
  const b = town.join(2, { save: known(300), at: [place.p[0], 0.14, place.p[2]] });
  const a = town.join(1, { save: known(0, 'bat'), at: [place.p[0] - 1.6, 0.14, place.p[2]] });
  assert.equal(b.seat.home, 0);
  town.pass(TOWN.shield + 0.2);
  town.play([a.draws(), b.draws()]);
  let struck = false;
  town.play([(function* () {
    while (!struck) {
      a.seat.input.target = b.body.id;
      yield* a.fight(b, { secs: 0.8 });
    }
    yield* b.wants('use', { place: 'bando1' });
    assert.deepEqual([b.last().k, b.mine.at], ['fight', '']);
    assert.ok(!town.streets.sim.peace(a.body, b.body));
  })()], 20, () => {
    struck ||= town.streets.events.some((e) => e.k === 'hit' && e.f === b.body.id);
  });
  assert.ok(struck);
  town.pass(TOWN.chase);
  town.play([(function* () {
    yield* b.wants('use', { place: 'bando1' });
    assert.equal(b.last().k, 'armed', 'nobody walks in with a weapon in the hand');
    yield* b.tucks();
    yield* b.go('bando1');
    yield* b.wants('use', { place: 'bando1' });
  })()], 20);
  assert.equal(b.mine.at, 'bando1');
  assert.ok(town.streets.sim.peace(a.body, b.body));
});

test('hot doners: a bag, an address, paid once; cold and shaken it brings less; dropped, anybody can have it', () => {
  const town = new Evening(quiet);
  const a = town.join(1, { save: known(0), at: at('doner') });
  const b = town.join(2, { save: known(0), at: at('doner') });
  let got = 0;
  town.play([(function* () {
    yield* a.wants('job', { key: 'doner' });
    assert.deepEqual([a.mine.job.key, a.mine.job.n, a.mine.load], ['doner', 0, 'bag']);
    const full = a.mine.job.pay;
    yield* a.wants('job', { key: 'doner' });
    assert.equal(a.last().k, 'busy');
    yield* a.wants('use', { place: 'door' });
    assert.equal(a.last().k, 'far');
    const [x, , z] = DOORS[0].p;
    yield* a.walk(x, z);
    const before = a.save.cash;
    // Twice in the same breath.
    a.ask('use', { place: 'door' });
    a.ask('use', { place: 'door' });
    yield* a.wait(0.2);
    got = a.save.cash - before;
    assert.ok(got > 0 && got < full, `${got} of ${full}`);
    assert.deepEqual([a.save.stats.doners, a.save.stats.earned, a.mine.job], [1, got, null]);
  })(), b.wait(1)], 60);
  assert.equal(town.streets.books.made.doners, got);
  assert.equal(a.last('called').k, got > 0 && a.town.names[MARK.wheels] === 'P1' ? 'called' : '');
  // The next address is the next one, whoever shops around.
  town.play([(function* () {
    yield* a.go('doner');
    for (let i = 0; i < 3; i++) {
      yield* a.wants('job', { key: 'doner' });
      assert.equal(a.mine.job.n, 1);
      yield* a.wants('job', { key: null });
    }
    yield* b.wants('job', { key: 'doner' });
    assert.equal(b.mine.job.n, 0);
  })()], 60);
  // B gets into trouble with it, and A delivers what is lying there.
  town.streets.leave(2);
  town.pass(0.6);
  assert.equal(a.town.bags.length, 1);
  town.play([(function* () {
    yield* a.wants('use');
    assert.deepEqual([a.mine.job.key, a.mine.job.n], ['doner', 0]);
    assert.equal(a.town.bags.length, 1);
    yield* a.wait(0.6);
    assert.equal(a.town.bags.length, 0);
  })()], 30);
  sound(town);
});

test('trolleys: wade in, push it home slowly, tip it; gone from the canal for everybody until the clock says so', () => {
  const town = new Evening(quiet);
  const a = town.join(1, { save: known(0), at: [HAULS[2].bank[0], 0.02, HAULS[2].bank[1]] });
  let fast = 0;
  town.play([(function* () {
    yield* a.wants('use', { place: 'sunk' });
    assert.equal(a.last().k, 'taken', 'not from the bank');
    yield* a.wade(SUNK[2][0], SUNK[2][1]);
    yield* a.wait(0.4);
    a.ask('use');
    a.ask('use');
    yield* a.wait(0.6);
    assert.deepEqual([a.mine.job.key, a.mine.load, a.town.sunk[2]], ['trolley', 'trolley', false]);
    yield* a.go('rack');
    yield* a.wants('use');
    yield* a.wants('use');
  })()], 90, () => {
    if (a.seat.job !== null) fast = Math.max(fast, Math.hypot(a.body.pelvis.vx, a.body.pelvis.vz));
  });
  assert.deepEqual([a.save.cash, a.save.stats.trolleys, a.save.marks[MARK.skipper]], [HAULS[2].pay, 1, 1]);
  assert.ok(fast < 5.4 * TROLLEY.pace * 1.25, `${fast.toFixed(1)} m/s with a trolley`);
  sound(town);
});

test('the bando: one own door, a bed, a tin, shelves, and everything one does up is paid for', () => {
  const town = new Evening(quiet);
  const a = town.join(1, { save: known(700, 'bat') });
  const b = town.join(2, { save: known(0) });
  assert.deepEqual([a.seat.home, b.seat.home], [0, 1]);
  town.play([(function* () {
    yield* a.wants('up', { what: 'door' });
    assert.equal(a.last().k, 'nothome');
    yield* a.go('bando3');
    yield* a.wants('use');
    assert.equal(a.last().k, 'locked');
    assert.ok(yield* a.goHome());
    yield* a.wants('tin', { n: 400 });
    assert.deepEqual([a.save.cash, a.save.tin], [550, 150]);
    yield* a.wants('tin', { n: 1 });
    assert.equal(a.last().k, 'full');
    yield* a.wants('up', { what: 'door' });
    yield* a.wants('tin', { n: 9999 });
    assert.deepEqual([a.save.house[0], a.save.cash, a.save.tin], [1, 0, 580]);
    yield* a.wants('up', { what: 'bed' });
    assert.deepEqual([a.save.house[2], a.save.tin], [1, 480]);
    yield* a.wants('mend', { thing: thing('bat') });
    assert.equal(a.last().k, 'bench');
    yield* a.wants('put', { thing: thing('bat') });
    assert.ok(!has(a, 'bat') && a.body.coat.w.key === 'knife');
    yield* a.wants('take', { thing: thing('bat') });
    assert.ok(has(a, 'bat'));
    yield* a.wants('put', { thing: PAIR });
    assert.equal(a.last().k, 'none');
    // Slept off, all of it, unless one gets up.
    const { bed } = ROOM;
    const { room } = BANDOS[0];
    a.body.blood = 60;
    a.body.sever(PART.FORE_L, null, 'cut');
    yield* a.wants('use', { place: 'bed' });
    if (a.mine.rest === null) {
      assert.equal(a.last().k, 'far');
      yield* a.wade(room[0] + bed[0], room[2] + bed[2], 3);
      yield* a.wants('use', { place: 'bed' });
    }
    assert.deepEqual([a.mine.rest.what, Math.round(a.mine.rest.secs)], ['bed', homeOf(a.save, 'bed')]);
    yield* a.wait(5);
    a.seat.input.mx = 1;
    yield* a.wants('line', { i: 0 });
    a.stop();
    yield* a.wait(1);
    assert.equal(a.mine.rest, null, 'up again, and nothing healed');
    assert.ok(a.body.blood < 65);
    yield* a.wade(room[0] + bed[0], room[2] + bed[2], 3);
    yield* a.wants('use', { place: 'bed' });
    yield* a.wait(homeOf(a.save, 'bed') + 0.5); // and not bled to death in it
    assert.deepEqual([a.last().k, a.body.blood, a.body.lost.length, a.body.inj.wounds], ['slept', 100, 0, 0]);
  })()], 160);
  assert.equal(town.streets.books.used.house, 220);
  sound(town);
});

test('sixteen people and eight doors: a flat for everybody, two behind each door, and the next one for whoever has had to wait', () => {
  const town = new Evening(quiet);
  const { streets } = town;
  const all = Array.from({ length: 17 }, (_, i) => town.join(i + 1, { save: known(100 + i) }));
  town.pass(0.6);
  assert.deepEqual(all.map((l) => l.mine.home), [...[...BANDOS, ...BANDOS].map((b) => b.n), 0]);
  // The first and the ninth of them live behind the same door, and each gets into their own room, at the same time.
  const [a, b, c] = [all[0], all[8], all[1]];
  const { n, door } = BANDOS[0];
  for (const l of [a, b, c]) l.body.place([door[0], door[1], door[2]], 0);
  town.play([a.wants('use', { place: `bando${n}` }), b.wants('use', { place: `bando${n}` }), c.wants('use', { place: `bando${n}` })]);
  assert.deepEqual([a.mine.at, b.mine.at, c.mine.at, c.last().k], [`bando${n}`, `bando${n}`, '', 'locked']);
  for (const [l, room] of [[a, ROOMS[0]], [b, ROOMS[8]]]) assert.ok(Math.hypot(l.body.pelvis.x - room[0], l.body.pelvis.z - room[2]) < 2, 'in somebody else\'s room');
  town.play([a.wants('tin', { n: 40 }), b.wants('tin', { n: 50 })]);
  assert.deepEqual([a.save.tin, b.save.tin], [40, 50]);
  // From outside one sees the better of the two.
  b.seat.save.house = b.seat.save.house.map(() => 3);
  town.pass(0.6);
  assert.deepEqual(c.town.houses, [4, 0, 0, 0, 0, 0, 0, 0]);
  // One of a crew gets into the flat of a mate, unless their own is behind the same door.
  a.seat.save.house[5] = 1;
  found(a.seat.save, a.seat.face, 1, [1, 2], 3);
  takeIn(a.seat.save, c.seat.save, c.seat.face, [a.seat.face, c.seat.face]);
  streets.leave(17);
  town.join(17, { save: known(116) });
  town.play([c.wants('use', { place: `bando${n}` })]);
  assert.equal(c.mine.at, `bando${n}`);
  assert.ok(Math.hypot(c.body.pelvis.x - ROOMS[0][0], c.body.pelvis.z - ROOMS[0][2]) < 2);
  // Somebody goes for good, and their flat goes to the one who had none.
  streets.leave(5);
  town.pass(0.6);
  assert.equal(town.locals.get(17).mine.home, BANDOS[4].n);
  sound(town);
});

test('crews: founded, asked in, one colour, no blows among them, one house, one wall after the other', () => {
  const town = new Evening(quiet);
  const wall = PARTS_OF_TOWN.find((p) => p.wall.by === 'paint').wall.stand;
  const near = (dx) => [wall[0], 0.14, wall[2] + dx];
  const a = town.join(1, { save: known(200), at: near(0) });
  const b = town.join(2, { save: known(50, 'bat'), at: near(1.5) });
  const c = town.join(3, { save: known(50), at: near(-1.5) });
  const part = PARTS_OF_TOWN.find((p) => p.wall.by === 'paint').key;
  town.play([(function* () {
    yield* a.wants('use', { place: 'wall' });
    assert.equal(a.last().k, 'nocrew');
    yield* a.wants('ask', { id: 2 });
    assert.equal(a.last().k, 'nocrew');
    yield* a.wants('crew', { name: [0, 1], color: 3 });
    assert.deepEqual([a.save.crew.name, a.save.crew.own, a.seat.team > 1], [[0, 1], true, true]);
    yield* a.wants('ask', { id: 2 });
    assert.deepEqual([b.mine.crewAsk.id, b.mine.crewAsk.who], [1, 'P1']);
    yield* c.wants('join', { id: 1 });
    assert.equal(c.last().k, 'none', 'nobody has asked them');
    yield* b.wants('join', { id: 1 });
    assert.ok(b.save.crew.key === a.save.crew.key && b.seat.team === a.seat.team && !b.save.crew.own);
    yield* a.wants('ask', { id: 3 });
    assert.equal(a.last().k, 'sofa', 'there is room for two');
    assert.equal(town.streets.colorOf(2), 3);
    // Nobody hits a friend, however hard they try.
    yield* b.fight(a, { secs: 3 });
    assert.equal(a.body.blood, 100);
    yield* b.tucks();
    // Five seconds with both hands busy.
    if (Math.hypot(a.body.pelvis.x - wall[0], a.body.pelvis.z - wall[2]) > 1) yield* a.walk(wall[0], wall[2]);
    yield* a.wants('use', { place: 'wall' });
    assert.deepEqual([a.mine.rest.what, a.last('wall').k], ['wall', '']);
    yield* a.wait(WALL.secs + 0.7);
    assert.deepEqual([a.last('wall').part, a.last('wall').who, a.town.walls[part].color], [part, 'P1', 3]);
    yield* a.wants('use', { place: 'wall' });
    assert.equal(a.last().k, 'yours');
  })()], 60);
  // That wall and the one in the market bring them Ps, into their tins and only into theirs.
  town.pass(60.5);
  const tins = [a, b, c].map((l) => l.save.tin);
  assert.ok(tins[0] + tins[1] >= 8 && tins[0] + tins[1] <= 10 && Math.abs(tins[0] - tins[1]) <= 1 && tins[2] === 0, tins.join());
  assert.equal(town.streets.books.made.murals, tins[0] + tins[1]);
  // But not in their sleep: after two minutes on one spot nothing more comes in.
  town.pass(TOWN.idle);
  const { murals } = town.streets.books.made;
  town.pass(60);
  assert.equal(town.streets.books.made.murals, murals);
  // One house for all of them, until somebody has had enough.
  town.play([(function* () {
    yield* b.go(`bando${a.mine.home}`);
    yield* b.wants('use');
    assert.equal(b.mine.at, `bando${a.mine.home}`);
    yield* b.wants('up', { what: 'door' });
    assert.equal(b.last().k, 'nothome', 'a guest does not do up the house');
    yield* b.wants('quit');
    assert.deepEqual([b.save.crew, b.mine.at, b.seat.team, a.save.crew.with], [null, '', -1, []]);
  })()], 60);
  sound(town);
});

test('the fox belongs to whoever floors its person, also from behind; it leaves those who hide, and in the end somebody is bronze', () => {
  const town = new Evening({ ...quiet, town: newTown(newWalls()) });
  const { streets } = town;
  const a = town.join(1, { save: known(0, 'bat'), at: beside(SOUTH, -1.6) });
  const b = town.join(2, { save: { ...known(0, 'machete'), word: 1200 }, at: beside(SOUTH, 1.6) });
  town.pass(FOX.gone * 3 + 1);
  assert.equal(streets.fox.id, 2, 'it goes to the best word of those who are there');
  town.play([(function* () {
    yield* a.fight(b);
    yield* a.judges(b, true);
  })()], 60);
  assert.deepEqual([streets.fox.id, a.last('fox').who, a.save.word], [1, 'P1', 900]);
  // Only time on the road and on the move counts, and only with somebody about who could take it.
  town.pass(TOWN.fight);
  const before = a.save.fox;
  town.pass(FOX.still + 5);
  assert.ok(a.save.fox - before <= FOX.still + 2, `${a.save.fox - before} seconds standing about`);
  const kept = streets.town.kept.find((o) => o.face === a.seat.face);
  assert.equal(kept.secs, a.save.fox);
  kept.secs = FOX.first - 3;
  town.play([a.walk(SOUTH[0] - 12, SOUTH[2], { secs: 8 })], 10);
  town.pass(1);
  assert.deepEqual([a.last('statue').who, b.town.statue.name, streets.town.statue.w], ['P1', 'P1', THINGS[thing('bat')].n]);
  assert.ok(streets.kept > 0, 'whoever keeps the memory of the town is told that it has changed');
  // Somebody who sits behind the door with it for four minutes will not have it much longer.
  town.play([a.goHome()], 90);
  town.pass(FOX.bored + 5);
  assert.equal(streets.fox.id, 2);
  // And when they go home, it waits a while and then looks for somebody else.
  town.leave(2);
  town.pass(FOX.gone + 2);
  assert.equal(streets.fox.id, 1);
  sound(town);
});

test('a street name: with bare hands, against people who have a name themselves, and the whole town hears of it', () => {
  const town = new Evening(quiet);
  const a = town.join(1, { save: { ...known(0), marks: [0, 0, 0, 3, 0, 0, 0, 0] }, name: 'Jay', at: beside(SOUTH, -1.4) });
  const b = town.join(2, { save: known(0), at: beside(SOUTH, 1.4) });
  town.streets.seat(1).body.arm('fists');
  town.play([a.draws(), b.draws()]);
  b.body.blood = 25;
  town.play([(function* () {
    yield* a.fight(b, { secs: 40 });
    yield* a.judges(b, true);
  })()], 60);
  assert.deepEqual([a.last('called').who, a.last('called').i, a.save.marks[MARK.hands]], ['Jay', MARK.hands, 4]);
  town.pass(0.6);
  assert.equal(b.town.names[MARK.hands], 'Jay');
  assert.equal(b.town.people.find((p) => p.id === 1).nick, MARK.hands);
});

test('pulling the plug: in a fight the body stays and the Ps are gone; with nothing going on one is simply gone', () => {
  const town = new Evening(quiet);
  const a = town.join(1, { save: known(0, 'bat'), at: beside(SOUTH, -1.6) });
  const b = town.join(2, { save: known(90, 'machete'), at: beside(SOUTH, 1.6) });
  const c = town.join(3, { save: known(70) });
  town.play([b.draws(), a.draws()]);
  town.play([a.fight(b, { secs: 1.4 })], 5);
  assert.equal(b.save.out, 1);
  town.streets.goes(3);
  assert.equal(town.streets.seat(3), null);
  assert.equal(c.save.cash, 70);
  town.streets.goes(2);
  assert.ok(town.streets.seat(2) !== null);
  // Back in time: nothing has happened.
  town.pass(2);
  town.streets.comes(2);
  town.pass(1);
  assert.ok(town.streets.seat(2) !== null && b.seat.left === 0);
  town.streets.goes(2);
  town.play([(function* () {
    yield* a.fight(b);
    yield* a.judges(b, false);
  })()], 60);
  assert.ok(has(a, 'machete') && b.seat.save.life.owned === 0, 'finished all the same');
  town.pass(TOWN.fight + 2);
  assert.equal(town.streets.seat(2), null);
  // And whoever walks out in the middle of one without being beaten: only the Ps.
  const d = town.join(4, { save: known(90, 'sword'), at: beside(NORTH, 1.6) });
  a.body.place([NORTH[0], NORTH[1], NORTH[2]], Math.PI / 2);
  town.play([d.draws(), a.draws()]);
  town.play([a.fight(d, { secs: 1.4 })], 5);
  const { save } = d.seat;
  town.leave(4);
  assert.deepEqual([save.cash, owns(save.life, thing('sword')), save.out], [0, true, 0]);
  sound(town);
});
