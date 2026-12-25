// What an hour in the streets brings, in sums: a newcomer, somebody who knows the town, and somebody very good who never walks with empty hands.
// Measured with bodies: all twelve addresses run one after the other bring 71 Ps a minute, all eight trolleys 55, trainers carried from stall to
// stall for 35 minutes 57, and how often somebody deals with a stranger who has a price on their head (`wins`, 96 fights). Assumed: how far round
// people go and how long they stop. TELL=1 prints what comes out here; the table in docs/STREETS.md is made of it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DONER, HAULS, JOG, ROUTES, TROLLEY, TROUBLE, WALL, cool, isSunk, newBag, payFor, strangerAt } from '../shared/jobs.js';
import { KNIFE, THINGS } from '../shared/life.js';
import { DOORS, PARTS_OF_TOWN, PLACES, SUNK } from '../shared/town.js';
import { HOUSE, START, bury, newStreet, priceOf, sell, strip } from '../shared/trade.js';
import { metresBetween } from '../shared/wander.js';
import { PIECES } from '../shared/wear.js';
import { wise } from './evening.js';

const at = (key) => {
  const { p } = PLACES.find((o) => o.key === key);
  return [p[0], p[2]];
};
/**
 * round: how much further than they need to they go. stop: seconds lost at either end. wins: how often they floor a stranger of level 0 to 3, measured with the
 * hands of a bot of level 0, 1 and 3, a decent weapon and a vest, three to nine fights each. What a lost fight costs is not in the sums.
 */
const WHO = {
  newcomer: { round: 1.35, stop: 4, wins: [0.78, 0.5, 0.5, 0] },
  knows: { round: 1.05, stop: 1.2, wins: [0.78, 0.83, 0.5, 0.33] },
  best: { round: 1, stop: 0.6, wins: [1, 1, 0.83, 0.67] },
};
const FIGHT = 30; // seconds: those that were won took 13 to 43

/** Ps a minute over two hours for somebody who always does what pays best at that moment, out of these kinds of work. */
function hourly(who, kinds) {
  const { round, stop, wins } = WHO[who];
  const leg = (metres, pace = 1) => (metres * round) / (JOG * pace) + stop;
  const taken = SUNK.map(() => -1);
  let [x, z] = at('board');
  let t = 0;
  let ps = 0;
  let runs = 0;
  let dealt = -1;
  while (t < 7200) {
    const list = [];
    if (kinds.includes('doners')) {
      const n = runs % ROUTES.length;
      const [sx, sz] = at('doner');
      const secs = leg(ROUTES[n].metres);
      const bag = newBag(n);
      cool(bag, secs);
      list.push({ secs: leg(metresBetween(x, z, sx, sz)) + secs, ps: payFor(bag), to: [DOORS[n].p[0], DOORS[n].p[2]], done: () => runs++ });
    }
    if (kinds.includes('trolleys')) {
      SUNK.forEach(([sx, sz], k) => {
        const there = leg(metresBetween(x, z, sx, sz));
        const when = t + there;
        if (isSunk(k, taken[k], when)) list.push({ secs: there + leg(HAULS[k].metres, TROLLEY.pace), ps: HAULS[k].pay, to: at('rack'), done: () => (taken[k] = when) });
      });
    }
    const i = Math.floor(t / TROUBLE.every);
    if (kinds.includes('trouble') && i > dealt && t - i * TROUBLE.every < TROUBLE.stays - 40) {
      const it = strangerAt(i);
      const to = [30, -20.5]; // about the middle of their rounds
      list.push({ secs: leg(metresBetween(x, z, to[0], to[1])) + FIGHT, ps: it.pay * wins[it.level], to, done: () => (dealt = i) });
    }
    const best = list.reduce((a, b) => (a === null || b.ps / b.secs > a.ps / a.secs ? b : a), null);
    if (best === null) {
      t++;
      continue;
    }
    t += best.secs;
    ps += best.ps;
    [x, z] = best.to;
    best.done();
  }
  return (ps / t) * 60;
}

const say = (...what) => process.env.TELL && console.log(...what);

test('no kind of work is much better than another, whoever does it', () => {
  const [trader] = wise(1);
  for (const who of Object.keys(WHO)) {
    const doners = hourly(who, ['doners']);
    const trolleys = hourly(who, ['trolleys']);
    say(who, 'doners', doners.toFixed(0), 'trolleys', trolleys.toFixed(0), 'whatever pays best', hourly(who, ['doners', 'trolleys', 'trouble']).toFixed(0));
    assert.ok(Math.max(doners, trolleys) / Math.min(doners, trolleys) < 1.6, `${who}: doners ${doners.toFixed(1)}, trolleys ${trolleys.toFixed(1)}`);
  }
  const best = hourly('best', ['doners']);
  assert.ok(best / trader < 1.5 && trader / best < 1.5, `doners ${best.toFixed(1)}, trainers ${trader}`);
  say('trainers: one', wise(1).join(), 'two', wise(2).join(), 'four', wise(4).join());
  assert.ok(DONER.metre > 0 && wise(4).reduce((a, b) => a + b) < trader * 1.5, 'the stalls are not a well without a bottom');
});

test('whoever knows the town makes 50 to 75 Ps a minute, the very best not much more, a newcomer a good half of it', () => {
  const all = ['doners', 'trolleys', 'trouble'];
  const [newcomer, knows, best] = Object.keys(WHO).map((who) => hourly(who, all));
  assert.ok(newcomer > 25 && newcomer < 50, `a newcomer ${newcomer}`);
  assert.ok(knows > 50 && knows < 75, `who knows the town ${knows}`);
  assert.ok(best > knows && best < 100, `the best ${best}`);
});

test('how long it takes: a weapon of their own in minutes, a coat in a quarter of an hour, a done-up bando in an evening or two', () => {
  const all = ['doners', 'trolleys', 'trouble'];
  const minutes = (who, ps) => ps / hourly(who, all);
  const weapons = THINGS.filter((t) => t.slot < 0 && priceOf(t.id) > 0).map((t) => priceOf(t.id)).sort((a, b) => a - b);
  const tops = PIECES.filter((p) => p.slot === 1 && p.price > 0).map((p) => p.price).sort((a, b) => a - b);
  const bando = HOUSE.reduce((sum, h) => sum + h.prices.reduce((a, b) => a + b), 0);
  const table = (who) => ({
    'first weapon': minutes(who, weapons[0] - START), 'one like the bat': minutes(who, weapons[1] - START), 'dearest weapon': minutes(who, weapons.at(-1)),
    'a decent coat': minutes(who, tops[Math.floor(tops.length / 2)]), 'the dearest coat': minutes(who, tops.at(-1)), 'every first step of the bando': minutes(who, HOUSE.reduce((s, h) => s + h.prices[0], 0)), 'all of the bando': minutes(who, bando),
  });
  for (const who of Object.keys(WHO)) say(who, Object.entries(table(who)).map(([k, v]) => `${k} ${v < 100 ? `${v.toFixed(0)} min` : `${(v / 60).toFixed(1)} h`}`).join(', '));
  assert.ok(table('newcomer')['one like the bat'] < 6, 'a newcomer walks about with a kitchen knife for too long');
  assert.ok(table('knows')['a decent coat'] < 12);
  assert.ok(table('knows')['dearest weapon'] > 8);
  const { 'all of the bando': hours } = table('knows');
  assert.ok(hours > 3.5 * 60 && hours < 6 * 60, `all of the bando takes ${(hours / 60).toFixed(1)} hours`);
  assert.ok(table('best')['all of the bando'] > 2.5 * 60);
});

test('walls are something on the side: all of them together bring less than one pair of hands', () => {
  const all = (PARTS_OF_TOWN.filter((a) => a.wall.by !== 'cage').length * 60) / WALL.every;
  assert.ok(all < hourly('newcomer', ['doners', 'trolleys']), `${all} a minute`);
});

test('nobody lives off a friend who lets themselves be finished over and over', () => {
  const [me, friend] = [newStreet(), newStreet()];
  for (let i = 0; i < 20; i++) {
    strip(friend, me, 'Jay');
    bury(friend);
    // Not even the kitchen knife of a new life is worth anything to anybody.
    for (let id = 0; id <= KNIFE; id++) assert.equal(sell(me, id), 0);
  }
  assert.equal(me.cash, START * 2, 'what the friend came to town with, once');
  assert.equal(friend.cash + friend.tin, 0);
  assert.deepEqual([me.wardrobe, me.pairs, me.life.owned], [[], 0, newStreet().life.owned]);
});
