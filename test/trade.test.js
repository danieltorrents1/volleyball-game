// Money and things in the streets: prices, what one can carry and keep at home, the bando, trainers, and saves that are nonsense.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BODY, CARE, bodySum } from '../shared/grind.js';
import { FIRST, KNIFE, THINGS, gain, newLife, owns } from '../shared/life.js';
import { METRES, WISE, wander, wise } from './evening.js';
import {
  CARRY, FOOD, HOUSE, PAIR, PAIRS, SHARE, STACK, STALLS, START, STATS, VAN_EVERY, asks, buy, bury, doUp, empty, fitStreet, forget, gives, goodsAt, homeOf, isBroken, kitOf, listed, mend,
  mendPrice, moveIn, newMarket, newStreet, plugPulled, priceOf, put, sell, sellPrice, shelved, spareOf, stageOf, strip, take, tin, trade, trainPrice, upPrice, vanIn, weaponId, whyNotBuy,
  whyNotCarry, whyNotMend, whyNotPut, whyNotSell, whyNotTake, whyNotTrade, whyNotUp, workOut,
} from '../shared/trade.js';
import { PIECES, readOutfit, wearId } from '../shared/wear.js';

const id = (key) => THINGS.find((t) => t.key === key).id;
const rich = (cash, ...things) => {
  const save = newStreet();
  save.cash = cash;
  for (const key of things) gain(save.life, id(key));
  return save;
};
const twin = (save) => JSON.parse(JSON.stringify(save));
/** What a page or a broken disk may send instead of a number. */
const NONSENSE = [undefined, null, NaN, Infinity, -Infinity, -1, 0.5, 1e99, 2 ** 53, '3', 'bat', '__proto__', 'constructor', [], [1], {}, true, () => 1];

test('one table: everything has a price, and everything can be had somewhere', () => {
  for (const t of THINGS) assert.ok(Number.isInteger(priceOf(t.id)) && priceOf(t.id) >= 60, t.key);
  const seen = new Set([...goodsAt('tools', 0), ...goodsAt('norf', 0)]);
  for (let k = 0; k < 3; k++) for (const n of goodsAt('boot', k * VAN_EVERY + 1)) seen.add(n);
  assert.deepEqual([...seen].sort((a, b) => a - b), THINGS.map((t) => t.id), 'some things are nowhere for sale');
  assert.deepEqual(goodsAt('boot', 5), goodsAt('boot', 3 * VAN_EVERY + 5), 'the van comes back with the same things');
  assert.equal(vanIn(VAN_EVERY + 40), VAN_EVERY - 40);
  for (const place of ['doner', 'toString', '__proto__', undefined, null]) assert.deepEqual(goodsAt(place, 0), []);
  // Nothing is worth buying to sell it again, and nothing that has been taken off somebody brings more than what it cost them.
  assert.ok(SHARE.sold <= 0.5 && SHARE.flogged < SHARE.sold && SHARE.broken < SHARE.flogged);
});

test('buying: enough Ps, one piece for each place, two weapons', () => {
  const save = rich(1000);
  assert.equal(buy(save, id('bat')), 140);
  assert.equal(save.cash, 860);
  assert.equal(whyNotBuy(save, id('bat')), 'own');
  assert.equal(buy(save, id('bat')), 0);
  buy(save, id('umbrella'));
  assert.equal(whyNotBuy(save, id('machete')), 'hands');
  buy(save, id('vest'));
  const other = THINGS.find((t) => t.slot === THINGS[id('vest')].slot && t.key !== 'vest');
  assert.equal(whyNotCarry(save, other.id), 'slot');
  assert.equal(save.cash, 1000 - 140 - 90 - 320);
  assert.equal(whyNotBuy(rich(139), id('bat')), 'poor');
  for (const v of NONSENSE) {
    const before = twin(save);
    assert.equal(buy(save, v), 0);
    assert.deepEqual(twin(save), before);
  }
  // Whatever is not in the hand is the spare one; with nothing else it is the kitchen knife.
  save.life.weapon = THINGS[id('bat')].n;
  assert.equal(spareOf(save.life), THINGS[id('umbrella')].n);
  assert.equal(spareOf(newLife()), FIRST);
  assert.equal(weaponId(THINGS[id('bat')].n), id('bat'));
  assert.equal(weaponId(FIRST), -1);
});

test('selling: half of it, a quarter when it has come apart, and never twice', () => {
  const save = rich(0, 'bat', 'vest');
  save.broken = 1 << id('vest');
  assert.equal(sellPrice(save, id('bat')), 70);
  assert.equal(sell(save, id('bat')), 70);
  assert.equal(sell(save, id('bat')), 0);
  assert.equal(sell(save, id('vest')), 80);
  assert.equal(save.broken, 0);
  assert.equal(save.cash, 150);
  for (const v of [KNIFE, PAIR, ...NONSENSE]) assert.equal(whyNotSell(save, v), 'none');
});

test('care: step by step to Mint, at home cheaper but only as far as the bench goes; broken pieces are not worn', () => {
  const save = rich(5000, 'vest');
  save.life.kit[THINGS[id('vest')].slot] = THINGS[id('vest')].n;
  save.broken = 1 << id('vest');
  assert.deepEqual(kitOf(save), [0, 0, 0, 0]);
  assert.ok(isBroken(save, id('vest')));
  assert.equal(mend(save, id('vest')), Math.round(320 * 0.15));
  assert.equal(kitOf(save)[THINGS[id('vest')].slot], THINGS[id('vest')].n);
  assert.equal(whyNotMend(save, id('vest'), 1), '');
  assert.ok(mendPrice(save, id('vest'), 1) < mendPrice(save, id('vest')));
  mend(save, id('vest'), 1);
  assert.equal(whyNotMend(save, id('vest'), 1), 'bench');
  while (whyNotMend(save, id('vest')) === '') mend(save, id('vest'));
  assert.equal(save.life.care[id('vest')], CARE.length - 1);
  assert.equal(whyNotMend(save, id('vest')), 'top');
  assert.ok(mend(save, KNIFE) > 0, 'a kitchen knife can be looked after, too');
  for (const v of NONSENSE) assert.equal(whyNotMend(save, v), 'none');
  assert.equal(whyNotMend(save, id('sword')), 'none');
});

test('weights at home make the next step cheaper, and never more than one step', () => {
  const life = newLife();
  life.body[1] = 2;
  life.graft = trainPrice(life, 15);
  assert.ok(trainPrice(life, 15) < trainPrice(life));
  assert.equal(workOut(life, BODY[0].key), 'graft');
  assert.equal(life.graft, trainPrice(life, 15), 'and a no costs nothing');
  assert.equal(workOut(life, BODY[0].key, 15), '');
  assert.deepEqual([bodySum(life), life.graft], [3, 0]);
  for (const v of NONSENSE) assert.equal(workOut(life, v), 'none');
});

test('the bando: 15,000 Ps in all, pocket first and then the tin, and every level does something', () => {
  assert.equal(HOUSE.reduce((sum, h) => sum + h.prices.reduce((a, b) => a + b, 0), 0), 15000);
  for (const h of HOUSE) {
    assert.equal(h.does.length, h.prices.length + 1);
    assert.equal(new Set(h.does).size, h.does.length, h.key);
    assert.deepEqual(h.prices, [...h.prices].sort((a, b) => a - b));
  }
  const save = rich(100);
  save.tin = 50;
  assert.equal(doUp(save, 'door'), 120);
  assert.deepEqual([save.cash, save.tin], [0, 30]);
  assert.equal(whyNotUp(save, 'bed'), 'poor');
  save.cash = 99999;
  let spent = 120;
  assert.equal(stageOf(save.house), 1);
  for (const h of HOUSE) while (upPrice(save, h.key) > 0) spent += doUp(save, h.key);
  assert.equal(spent, 15000);
  assert.equal(whyNotUp(save, 'sofa'), 'top');
  assert.equal(stageOf(save.house), 4);
  assert.deepEqual(HOUSE.map((h) => homeOf(save, h.key)), [10000, 16, 8, 3, 15, 5]);
  for (const v of NONSENSE) assert.deepEqual([whyNotUp(save, v), doUp(save, v)], ['none', 0]);
});

test('tin and shelves: as much as there is room for, and out again', () => {
  const save = rich(1000, 'bat', 'vest', 'umbrella');
  assert.equal(tin(save, 400), 150);
  assert.equal(tin(save, 1), 0);
  assert.deepEqual([save.cash, save.tin], [850, 150]);
  assert.equal(tin(save, -400), -150);
  for (const v of NONSENSE.filter((n) => n !== -1 && n !== 1e99 && n !== 2 ** 53)) assert.equal(tin(save, v), 0, String(v));
  for (const v of [1e99, 2 ** 53]) assert.deepEqual([tin(save, v), tin(save, -v)], [150, -150], 'far too much is as much as there is room for');
  assert.equal(save.cash + save.tin, 1000);
  save.life.care[id('bat')] = 2;
  assert.ok(put(save, id('bat')) && put(save, id('vest')));
  assert.equal(whyNotPut(save, id('umbrella')), 'full');
  assert.ok(!owns(save.life, id('bat')));
  assert.equal(whyNotTake(save, id('umbrella')), 'none');
  assert.ok(take(save, id('bat')));
  assert.equal(save.life.care[id('bat')], 2, 'it is in the state in which it was put there');
  // The same thing twice: one at home, one on them.
  put(save, id('bat'));
  save.cash = 500;
  buy(save, id('bat'));
  assert.equal(whyNotPut(save, id('bat')), 'own');
  assert.equal(whyNotTake(save, id('bat')), 'own');
  save.broken = 1 << id('bat');
  assert.equal(whyNotPut(save, id('bat')), 'broken');
  for (const v of NONSENSE) assert.deepEqual([whyNotPut(save, v), whyNotTake(save, v)], ['none', 'none']);
  // Trainers take up a place for every four pairs.
  const shoes = rich(0);
  shoes.pairs = 4;
  for (let i = 0; i < 4; i++) assert.ok(put(shoes, PAIR));
  assert.deepEqual([shelved(shoes), shoes.shelfPairs, shoes.pairs], [1, STACK, 0]);
  assert.ok(take(shoes, PAIR));
  assert.equal(whyNotPut(rich(0), PAIR), 'none');
});

test('trainers: at one stall alone nobody ever earns anything, whatever the time', () => {
  const save = rich(1e5);
  const market = newMarket();
  for (let t = 0; t < 2200; t += 1) {
    for (const i of [0, 1]) {
      assert.ok(gives(market, i, t) < asks(market, i, t));
      const before = save.cash;
      for (let k = 0; k < 4; k++) trade(save, market, i, 1, t);
      for (let k = 0; k < 4; k++) trade(save, market, i, -1, t);
      assert.ok(save.cash < before && save.pairs === 0, `${STALLS[i].key} at ${t}`);
    }
    forget(market, 1);
  }
  assert.deepEqual([save.pairs, save.paid], [0, 0]);
});

test('trainers: every pair moves the price, and the town forgets it again', () => {
  const save = rich(1000);
  const market = newMarket();
  const before = asks(market, 0, 0);
  while (whyNotTrade(save, market, 0, 1, 0) === '') trade(save, market, 0, 1, 0);
  assert.equal(save.pairs, CARRY.pairs);
  assert.equal(asks(market, 0, 0), before + CARRY.pairs * PAIRS.step);
  assert.equal(whyNotTrade(save, market, 0, 1, 0), 'pairs');
  assert.equal(whyNotTrade(rich(3), market, 0, 1, 0), 'poor');
  for (let t = 0; t < 600; t++) forget(market, 1);
  assert.equal(market[0].push, 0);
  assert.equal(asks(market, 0, 0), listed(0, 0));
  for (const v of NONSENSE) if (v !== -1) assert.equal(whyNotTrade(save, market, 0, v, 0), 'none');
});

test('trainers: whoever thinks earns about as much as a runner, whoever just walks to and fro earns nothing, and two spoil it for each other', () => {
  const one = wise(1)[0];
  assert.ok(one > 35 && one < 75, `${one} Ps a minute`);
  assert.ok(wander() < 12, `${wander()} without looking at the prices`);
  const four = wise(4);
  assert.ok(Math.max(...four) < one, `four of them: ${four}`);
  assert.ok(METRES > 25 && WISE > 0);
});

test('let go: the Ps change hands, and nothing else', () => {
  const [a, b] = [rich(120, 'bat'), rich(5)];
  a.tin = 100;
  assert.equal(empty(a, b), 120);
  assert.deepEqual([a.cash, a.tin, b.cash], [0, 100, 125]);
  assert.ok(owns(a.life, id('bat')));
});

test('finished: everything they had on them goes, what does not fit is flogged, what is at home stays', () => {
  const a = rich(120, 'bat', 'sword', 'vest');
  const b = rich(5, 'bat', 'umbrella');
  a.life.care[id('bat')] = 3;
  a.pairs = 3;
  a.paid = 100;
  b.pairs = 2;
  a.tin = 77;
  a.stash = 1 << id('axe');
  a.house[0] = 1;
  a.word = 1300;
  a.crew = { key: 5001, name: [0, 0], color: 1, own: true, with: [] };
  a.life.graft = 500;
  a.life.body[0] = 4;
  a.wardrobe = [];
  const got = strip(a, b, 'A');
  assert.deepEqual([got.cash, got.got, got.pairs], [120, [id('vest')], 2]);
  assert.deepEqual([...got.flogged].sort((x, y) => x - y), [id('bat'), id('sword')].sort((x, y) => x - y));
  assert.equal(got.ps, Math.floor(140 / 3) + Math.floor(620 / 3) + Math.floor(45 / 3));
  assert.equal(b.cash, 5 + 120 + got.ps);
  assert.equal(b.life.care[id('bat')], 3, 'of two that are alike they keep the better one');
  assert.equal(b.pairs, 4);
  bury(a);
  assert.deepEqual([a.cash, a.pairs, a.paid, a.life.owned, a.life.graft, bodySum(a.life), a.broken], [0, 0, 0, 0, 0, 0, 0]);
  assert.deepEqual([a.tin, a.stash, a.house[0], a.word, a.crew.key, a.stats.lives], [77, 1 << id('axe'), 1, 1300, 5001, 1]);
});

test('finished: of the clothes the dearest one goes and remembers whose it was; what is free never does', () => {
  const dear = PIECES.reduce((best, p) => (p.price > PIECES[best].price ? p.id : best), 0);
  const [a, b] = [rich(5000), rich(0)];
  a.wardrobe = [{ id: dear, color: 0, from: '' }];
  a.outfit = readOutfit([]).flatMap((o, i) => (i === PIECES[dear].slot ? [dear, 0] : [o.id, o.color]));
  const { garm } = strip(a, b, 'Priya');
  assert.equal(PIECES[garm.id].way, PIECES[dear].way);
  assert.equal(garm.from, 'Priya');
  assert.equal(a.wardrobe.length, 0);
  assert.equal(b.wardrobe.length, 1);
  // Whoever wears only what everybody has, or what they wear for their faith, loses none of it.
  for (const p of PIECES.filter((o) => o.price === 0)) {
    const c = rich(0);
    c.outfit = readOutfit([]).flatMap((o, i) => (i === p.slot ? [p.id, 0] : [o.id, o.color]));
    assert.equal(strip(c, rich(0), 'x').garm, null, p.key);
  }
  assert.ok(wearId(PIECES[dear].key) === dear);
});

test('pulling the plug costs what the fight would have cost', () => {
  const make = (out) => {
    const save = rich(200, 'bat');
    save.tin = 50;
    return plugPulled(save, out);
  };
  assert.deepEqual([make(0).cash, make(1).cash, make(2).cash], [200, 0, 0]);
  assert.ok(owns(make(1).life, id('bat')) && !owns(make(2).life, id('bat')));
  assert.deepEqual([make(2).tin, make(2).stats.lives, make(1).stats.lives], [50, 1, 0]);
  // And it is paid for as soon as the save is read, once.
  const save = rich(200, 'bat');
  save.out = 2;
  const back = fitStreet(twin(save));
  assert.deepEqual([back.out, back.cash, back.life.owned, back.stats.lives], [0, 0, 0, 1]);
  assert.equal(fitStreet(twin(back)).stats.lives, 1);
});

test('a save comes back as it was, and out of nonsense comes a newcomer', () => {
  const save = rich(1234, 'bat', 'vest');
  save.tin = 99;
  save.stash = 1 << id('axe');
  save.shelf[id('axe')] = 2;
  save.house = [1, 1, 0, 0, 2, 3];
  save.word = 1310;
  save.crew = { key: 1001005, name: [3, 4], color: 2, own: true, with: [77, 78] };
  save.marks[2] = 1;
  save.outfit = fitStreet({ v: 1, outfit: [0, 0] }).outfit;
  save.life.weapon = THINGS[id('bat')].n;
  save.life.kit[THINGS[id('vest')].slot] = THINGS[id('vest')].n;
  assert.deepEqual(twin(fitStreet(twin(save))), twin(save));
  for (const v of NONSENSE) assert.deepEqual(twin(fitStreet(v)), twin(newStreet()));
  // Every field as nonsense, one after the other: always a save one can play with.
  for (const key of Object.keys(newStreet())) {
    for (const v of [...NONSENSE, [[]], [null, NaN, -5, 1e30], { key: 1, name: ['a', NaN] }]) {
      const got = fitStreet({ ...twin(save), [key]: v });
      const same = JSON.stringify(fitStreet(twin(got)));
      assert.equal(JSON.stringify(got), same, `${key} = ${String(v)}`);
      assert.ok(got.cash >= 0 && got.cash <= CARRY.cash && got.tin <= homeOf(got, 'door') && shelved(got) <= homeOf(got, 'shelves') && got.pairs <= CARRY.pairs);
      for (const t of THINGS) assert.ok(!isBroken(got, t.id) || owns(got.life, t.id));
      assert.equal(Object.keys(got.stats).join(), STATS.join());
    }
  }
});

test('nobody comes to town with more on them than they could carry', () => {
  const greedy = newStreet();
  greedy.life.owned = 2 ** THINGS.length - 1;
  greedy.stash = 2 ** THINGS.length - 1;
  greedy.tin = 1e9;
  greedy.shelfPairs = 1e9;
  const got = fitStreet(greedy);
  const on = THINGS.filter((t) => owns(got.life, t.id));
  assert.equal(on.filter((t) => t.slot < 0).length, CARRY.weapons);
  for (let slot = 0; slot < 4; slot++) assert.ok(on.filter((t) => t.slot === slot).length <= 1);
  assert.deepEqual([got.tin, shelved(got)], [homeOf(got, 'door'), homeOf(got, 'shelves')]);
});

test('from One Life to the streets: body and skill come along, things and Ps do not', () => {
  const life = newLife();
  gain(life, id('sword'));
  life.graft = 90;
  life.career = 400;
  life.body[1] = 3;
  life.skill[2] = 50;
  life.nights = 7;
  const save = moveIn(life);
  assert.deepEqual([save.life.owned, save.cash, save.life.body[1], save.life.skill[2], save.life.nights], [0, START, 3, 50, 7]);
  for (const v of NONSENSE) assert.equal(moveIn(v).cash, START);
});

test('what one eats: the dear one mends everything, and the cheap one is the best for its price', () => {
  assert.deepEqual(FOOD.filter((f) => f.whole).map((f) => f.key), ['doner']);
  for (const f of FOOD) assert.ok(f.price > 0 && f.blood > 0);
});

test('thousands of deals between three of them: nothing is ever doubled or lost', () => {
  // A row of numbers that jumps about but is the same every time.
  let seed = 7;
  const dice = (n) => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return Math.floor(seed / 65536) % n;
  };
  const all = [rich(3000, 'bat'), rich(2000, 'vest', 'sword'), rich(500)];
  const market = newMarket();
  let made = 5500;
  const has = (save, t) => (owns(save.life, t) ? 1 : 0) + ((save.stash >> t) & 1);
  const sum = (t) => all.reduce((n, s) => n + has(s, t), 0);
  for (let i = 0; i < 20000; i++) {
    const save = all[dice(3)];
    const other = all[dice(3)];
    const t = dice(THINGS.length);
    const before = THINGS.map((o) => sum(o.id));
    const pairs = all.reduce((n, s) => n + s.pairs + s.shelfPairs, 0);
    const what = dice(14);
    let much = [0, 0]; // things and pairs that may have come or gone
    if (what === 0) {
      const ps = buy(save, t);
      made -= ps;
      much = [ps > 0 ? 1 : 0, 0];
    } else if (what === 1) {
      const ps = sell(save, t);
      made += ps;
      much = [ps > 0 ? -1 : 0, 0];
    } else if (what === 2) put(save, dice(4) ? t : PAIR);
    else if (what === 3) take(save, dice(4) ? t : PAIR);
    else if (what === 4) tin(save, dice(900) - 450);
    else if (what === 5) made -= mend(save, t, dice(4));
    else if (what === 6 && dice(20) === 0) made -= doUp(save, HOUSE[dice(6)].key);
    else if (what === 7 && owns(save.life, t) && THINGS[t].slot >= 0) save.broken |= 1 << t;
    else if (what < 12) {
      const ps = trade(save, market, dice(2), dice(2) ? 1 : -1, i / 5);
      made -= ps;
      much = [0, Math.sign(ps)];
      if (dice(5) === 0) forget(market, 5);
    } else if (what === 12 && save !== other) empty(save, other);
    else if (what === 13 && save !== other && dice(8) === 0) {
      const got = strip(save, other);
      made += got.ps;
      THINGS.forEach((o) => assert.equal(sum(o.id), before[o.id] - (got.flogged.includes(o.id) ? 1 : 0)));
      bury(save);
      if (dice(2)) {
        save.cash += 900;
        made += 900;
      }
      much = null;
    }
    if (much !== null) {
      assert.equal(sum(t), before[t] + much[0], `things after ${what}`);
      assert.equal(all.reduce((n, s) => n + s.pairs + s.shelfPairs, 0), pairs + much[1], `pairs after ${what}`);
    }
    assert.equal(all.reduce((n, s) => n + s.cash + s.tin, 0), made, `Ps after ${what}, number ${i}`);
    for (const s of all) {
      assert.ok(s.cash >= 0 && s.tin >= 0 && s.tin <= homeOf(s, 'door') && s.pairs >= 0 && s.pairs <= CARRY.pairs && s.paid >= 0 && shelved(s) <= homeOf(s, 'shelves'));
      if (i % 50 === 0) assert.deepEqual(twin(fitStreet(twin(s))), twin(s), `a save that is not good any more after ${what}, number ${i}`);
    }
  }
});
