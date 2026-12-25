// Four people in the streets who press everything at once, with everybody, everywhere, twice, and lie about it. Whatever happens: no Ps out of nowhere,
// no save that does not come back as it was, no word nobody knows, and nothing falls over. TELL=1 prints what they have been up to.
import test from 'node:test';
import assert from 'node:assert/strict';
import { THINGS } from '../shared/life.js';
import { HAULS } from '../shared/jobs.js';
import { TOLD, TOWN } from '../shared/streets.js';
import { DOORS, PARTS_OF_TOWN, PLACES, SUNK } from '../shared/town.js';
import { FOOD, HOUSE, PAIR, fitStreet } from '../shared/trade.js';
import { SAYINGS } from '../shared/wander.js';
import { PIECES, readOutfit } from '../shared/wear.js';
import { Evening, known, sound } from './evening.js';

/** The same row of numbers every time, as long as nobody changes the seed. */
function dice(seed) {
  let s = seed;
  return (n) => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return Math.floor(s / 65536) % n;
  };
}

const NONSENSE = [undefined, null, NaN, -1, 0.5, 1e99, 2 ** 53, '3', 'bat', '__proto__', 'constructor', [], [NaN, 3], {}, true];
/** Somebody who does whatever comes into their head, with everybody, everywhere, and sometimes sends rubbish. */
function* chaos(l, any) {
  const { streets } = l;
  const one = (list) => list[any(list.length)];
  const wants = {
    buy: () => ({ thing: any(THINGS.length + 2) }),
    sell: () => ({ thing: any(THINGS.length + 2) }),
    eat: () => ({ n: any(FOOD.length) }),
    mend: () => ({ thing: any(THINGS.length + 1) }),
    train: () => ({ what: one(['legs', 'lungs', 'arms', 'chin', 'back', 'eyes', 'hands']) }),
    trade: () => ({ n: any(2) ? 1 : -1 }),
    wear: () => ({ kit: [any(5), any(5), any(5), any(5)], weapon: any(16) }),
    dress: () => ({ outfit: Array.from({ length: 10 }, () => any(PIECES.length)) }),
    put: () => ({ thing: any(4) ? any(THINGS.length) : PAIR }),
    take: () => ({ thing: any(4) ? any(THINGS.length) : PAIR }),
    tin: () => ({ n: any(600) - 300 }),
    up: () => ({ what: one(HOUSE).key }),
    job: () => ({ key: one(['doner', null, 'trolley']) }),
    use: () => (any(2) ? {} : { place: one(['out', 'bed', 'door', 'sunk', 'bag', 'wall', 'rack', 'bando1', 'bando3', 'busk']) }),
    crew: () => ({ name: [any(16), any(16)], color: any(10) }),
    ask: () => ({ id: one(streets.seats).id }),
    join: () => ({ id: any(5) }),
    quit: () => ({}),
    line: () => ({ i: any(SAYINGS) }),
    call: () => ({ id: one(streets.seats).id, kind: any(3) }),
    answer: () => ({ yes: any(2) === 0 }),
    step: () => ({ kind: any(3) }),
    leave: () => ({}),
  };
  const names = Object.keys(wants);
  const some = function* (...list) {
    for (let i = 1 + any(5); i > 0; i--) {
      const a = one(list);
      yield* l.wants(a, wants[a]());
    }
  };
  // Things that make sense, more or less.
  const plans = [
    () => l.run(),
    () => l.haul(2 + any(3)),
    function* () {
      if (l.mine.home > 0 && (yield* l.goHome({ secs: 25 }))) yield* some('put', 'take', 'tin', 'up', 'tin', 'dress', 'wear', 'mend', 'train');
      yield* l.wants('use', { place: any(2) ? 'bed' : 'out' });
      yield* l.wait(any(4));
      yield* l.wants('use', { place: 'out' });
    },
    function* () {
      yield* l.go(one(['tools', 'norf', 'boot']), { secs: 25 });
      yield* some('buy', 'buy', 'wear');
      yield* l.wants('buy', { wear: any(PIECES.length), color: any(2), on: any(2) === 0 });
    },
    function* () {
      yield* l.go('quid', { secs: 25 });
      yield* some('sell');
      const worn = one(readOutfit(l.save.outfit));
      yield* l.wants('sell', { wear: worn.id, color: worn.color });
    },
    function* () {
      yield* l.go(one(['laces', 'kicks']), { secs: 25 });
      yield* some('trade');
    },
    function* () {
      yield* l.go(one(['gym', 'garage', 'cafe', 'doner']), { secs: 25 });
      yield* some('train', 'mend', 'eat');
    },
    function* () {
      yield* l.wants('crew', wants.crew());
      const wall = one(PARTS_OF_TOWN).wall.stand;
      yield* l.walk(wall[0], wall[2], { secs: 25 });
      yield* l.wants('use', { place: 'wall' });
      yield* l.wait(5.2);
    },
    function* () {
      const o = one(streets.seats);
      if (o === l.seat || o.body === null) return;
      yield* l.walk(o.body.pelvis.x, o.body.pelvis.z, { secs: 15, near: 2 });
      yield* l.wants('ask', { id: o.id });
      yield* l.wants('call', { id: o.id, kind: any(3) });
    },
    function* () {
      if (l.mine.crewAsk !== null) yield* l.wants('join', { id: l.mine.crewAsk.id });
      if (any(4) === 0) yield* l.wants('quit');
    },
  ];
  for (;;) {
    const what = any(20);
    if (what >= 10) yield* one(plans)();
    else if (what < 3) {
      const p = one([...PLACES.map((o) => o.p), ...DOORS.map((o) => o.p)]);
      yield* l.walk(p[0], p[2], { secs: 12 });
    } else if (what === 3) {
      const k = any(SUNK.length);
      const { x, z } = l.body.pelvis;
      if (Math.hypot(HAULS[k].bank[0] - x, HAULS[k].bank[1] - z) < 20) yield* l.wade(SUNK[k][0], SUNK[k][1], 5);
    } else if (what === 4) {
      const o = streets.seats.find((s) => s !== l.seat && s.body !== null && Math.hypot(s.body.pelvis.x - l.body.pelvis.x, s.body.pelvis.z - l.body.pelvis.z) < 9);
      if (o) {
        yield* l.fight({ get body() { return o.body; } }, { secs: 6 });
        yield* l.judges({ get body() { return o.body; } }, any(3) > 0);
      }
    } else if (what === 5) {
      Object.assign(l.seat.input, { buttons: 1 << any(12), mx: (any(21) - 10) / 10, mz: (any(21) - 10) / 10, yaw: any(7), ax: 0.3, ay: 0.2 });
      for (let i = any(40); i >= 0; i--) yield;
      l.stop();
    } else {
      for (let i = any(5); i >= 0; i--) {
        const a = one(names);
        l.ask(a, wants[a]());
        if (any(3) === 0) l.ask(a, wants[a]()); // twice in one breath
        yield;
      }
    }
    if (any(6) === 0) {
      const a = any(3) ? one(names) : one(NONSENSE);
      const v = () => one(NONSENSE);
      l.ask(a, { thing: v(), n: v(), wear: v(), color: v(), on: v(), what: v(), kit: v(), weapon: v(), outfit: v(), place: v(), key: v(), name: v(), id: v(), i: v(), kind: v(), yes: v() });
      streets.ask(l.id, one([undefined, null, 5, 'x', [], { m: 'do' }]));
      streets.ask(77, { m: 'do', a: 'buy', thing: 1 });
      yield;
    }
  }
}

for (const [seed, crowd] of [[11, 8], [12, 12]]) {
  test(`ten minutes in which four people do everything at once, the wrong way round and twice (${seed})`, () => {
    const town = new Evening({ crowd });
    const { streets } = town;
    const any = dice(seed);
    const people = [1, 2, 3, 4].map((id) => town.join(id, { save: known(1500 * id, ...[['bat', 'vest'], [], ['sword'], ['axe', 'machete']][id - 1]) }));
    let running = people.map((l) => chaos(l, any));
    let most = { mine: 0, town: 0 };
    const heard = {};
    const words = new Set([...TOLD.no, ...TOLD.one, ...TOLD.all]);
    town.pass(600, () => {
      running.forEach((g) => g.next());
      if (streets.ticks % 10 !== 0) return;
      sound(town);
      for (const l of people) {
        if (l.mine === null) continue;
        most = { mine: Math.max(most.mine, JSON.stringify(l.mine).length), town: Math.max(most.town, JSON.stringify(l.town).length) };
        for (const h of l.heard.splice(0)) {
          heard[h.k] = (heard[h.k] || 0) + 1;
          assert.ok(words.has(h.k) || h.k.startsWith('cage'), `a word nobody knows: ${h.k}`); // Pat has her own
        }
      }
      if (streets.ticks % 2700 !== 0) return;
      // Now and then somebody leaves in the middle of it and comes back with what was saved.
      const l = people[any(4)];
      const save = JSON.parse(JSON.stringify(l.seat.save));
      const back = fitStreet(save);
      // Whatever they carry they have on again.
      const plain = (o) => JSON.parse(JSON.stringify({ ...o, life: { ...o.life, kit: [] } }));
      if (save.out === 0) assert.deepEqual(plain(back), plain(save), 'a save that does not come back as it was');
      town.leave(l.id);
      const again = town.join(l.id, { save: back });
      const i = people.indexOf(l);
      people[i] = again;
      running = running.map((g, k) => (k === i ? chaos(again, any) : g));
    });
    if (process.env.TELL) console.log(JSON.stringify(heard), JSON.stringify(streets.books), most, streets.town.walls.map((w) => w.by?.who ?? '-').join());
    const kinds = Object.keys(heard);
    assert.ok(kinds.length > 30, `they have hardly done anything: ${kinds.join()}`);
    assert.ok(most.mine < 4000 && most.town < 4000, `${most.mine} and ${most.town} letters`);
    assert.ok(streets.sim.fighters.length <= streets.seats.length + TOWN.bodies + 1);
    assert.ok(streets.fights.length < 40 && streets.bags.length < 40 && streets.loose.length < 40);
  });
}
