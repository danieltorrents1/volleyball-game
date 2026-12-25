// The streets in both languages: thousands of deals in numbers, and an evening in the town itself, in which four people who
// follow a plan shop, work, fight, found a crew and paint a wall while those who live there go about their day. check.mjs plays both
// in JavaScript and in Luau and compares every number that comes out. Plain code only: this file is translated as well.
import { BTN, DT } from '../../shared/constants.js';
import { found, takeIn, walkOut, whyNotAsk } from '../../shared/crews.js';
import { HAULS, WALL, cool, isSunk, newBag, newTrolley, newWalls, paint, payFor, shake, strangerAt, wallsOf } from '../../shared/jobs.js';
import { THINGS, gain, owns } from '../../shared/life.js';
import { Streets } from '../../shared/streets.js';
import { BANDOS, DOORS, PARTS_OF_TOWN, PLACES, ROOM, SUNK, houseOf } from '../../shared/town.js';
import {
  HOUSE, PAIR, asks, buy, bury, doUp, empty, fitStreet, forget, gives, goodsAt, kitOf, mend, newMarket, newStreet, plugPulled, put, sell, shelved, stageOf, strip, take, tin, trade, workOut,
} from '../../shared/trade.js';
import { canWalk, metresBetween, onward, setOff } from '../../shared/wander.js';
import { PIECES, buyWear, sellWear } from '../../shared/wear.js';
import { catchUp, claim, dirtied, fitTown, foxGoesTo, hear, keeps, newTalk, newTown, stakes, won } from '../../shared/word.js';

const idOf = (key) => THINGS.find((t) => t.key === key).id;

/** Somebody who has been about for a while. */
function known(cash, things) {
  const save = newStreet();
  save.cash = cash;
  save.age = 60;
  save.fair = 9;
  for (const key of things) {
    const t = THINGS[idOf(key)];
    gain(save.life, t.id);
    if (t.slot >= 0) save.life.kit[t.slot] = t.n;
    else save.life.weapon = t.n;
  }
  return save;
}

function noteSave(told, s) {
  told.push(s.cash, s.tin, s.stash, s.broken, s.pairs, s.paid, s.shelfPairs, s.word, s.run, s.clean, s.fair, s.life.owned, s.life.weapon, s.life.graft, shelved(s), stageOf(s.house), s.wardrobe.length);
  for (const n of s.house) told.push(n);
  for (const n of s.outfit) told.push(n);
  for (const n of s.life.care) told.push(n);
  for (const n of kitOf(s)) told.push(n);
}

/** Three people who buy, sell, steal, mend and lose everything they have, in numbers only. */
export function deals({ rounds }) {
  let seed = 5;
  const dice = (n) => {
    seed = (seed * 1103515 + 12345) % 2147483647;
    return Math.floor(seed / 64) % n;
  };
  const told = [];
  let all = [known(9000, ['bat']), known(4000, ['vest', 'sword']), known(900, [])];
  let town = newTown(newWalls());
  const market = newMarket();
  let bag = newBag(0);
  for (let i = 0; i < rounds; i++) {
    const save = all[dice(3)];
    const other = all[dice(3)];
    const t = dice(THINGS.length);
    const what = dice(24);
    let n = 0;
    if (what === 0) n = buy(save, t);
    else if (what === 1) n = sell(save, t);
    else if (what === 2) n = put(save, dice(3) === 0 ? PAIR : t) ? 1 : 0;
    else if (what === 3) n = take(save, dice(3) === 0 ? PAIR : t) ? 1 : 0;
    else if (what === 4) n = tin(save, dice(900) - 450);
    else if (what === 5) n = mend(save, t, dice(4));
    else if (what === 6) n = doUp(save, HOUSE[dice(6)].key);
    else if (what === 7 && owns(save.life, t) && THINGS[t].slot >= 0) save.broken |= 1 << t;
    else if (what < 11) n = trade(save, market, dice(2), dice(2) === 0 ? 1 : -1, i);
    else if (what === 11) forget(market, 1 + dice(20));
    else if (what === 12 && save !== other) n = empty(save, other);
    else if (what === 13 && save !== other && dice(5) === 0) {
      const got = strip(save, other, 'Somebody');
      n = got.ps + got.cash + got.pairs + got.got.length * 10 + got.flogged.length * 100 + (got.garm === null ? 0 : got.garm.id);
      bury(save);
      save.cash += 900;
    } else if (what === 14) {
      const id = dice(PIECES.length);
      n = dice(2) === 0 ? buyWear(save, id, 0) : sellWear(save, id, 0);
    } else if (what === 15) {
      const { up, down } = stakes({ word: save.word, fair: save.fair, bot: false }, { word: other.word, fair: other.fair, bot: dice(3) === 0 }, 1);
      hear(save, up);
      hear(other, -down);
      if (up > 0) won(save);
      dirtied(other);
      n = up - down;
    } else if (what === 16) n = claim(town.records, dice(8), `P${dice(3)}`, dice(3), dice(30), 1 + dice(9)) ? 1 : 0;
    else if (what === 17) n = keeps(town, 1 + dice(30), dice(9)) + foxGoesTo(all.map((s, k) => ({ id: k, word: s.word })));
    else if (what === 18) {
      const by = { key: 1000 + dice(3), name: [dice(9), dice(9)], color: dice(10), face: 5, who: 'Jay', hat: 1, skin: 2 };
      n = (paint(town.walls, PARTS_OF_TOWN[dice(PARTS_OF_TOWN.length)].key, by) ? 100 : 0) + wallsOf(town.walls, 1001);
    } else if (what === 19) {
      if (save.crew === null) found(save, 7 + all.indexOf(save), i, [dice(16), dice(16)], dice(10));
      else if (dice(3) === 0) walkOut(save, 7 + all.indexOf(save), null);
      if (save !== other) n = whyNotAsk(save, other, 7 + all.indexOf(other), [7, 8]).length * 10 + (takeIn(save, other, 7 + all.indexOf(other), [7, 8]) ? 1 : 0);
    } else if (what === 20) {
      cool(bag, dice(9));
      shake(bag, dice(3) / 10);
      n = payFor(bag) + payFor(newTrolley(dice(HAULS.length)));
      if (bag.heat === 0) bag = newBag(dice(DOORS.length));
    } else if (what === 21) n = (isSunk(dice(SUNK.length), dice(400), i) ? 1 : 0) + strangerAt(i).pay + goodsAt('boot', i).length;
    else if (what === 22) {
      save.life.graft += dice(200);
      n = workOut(save.life, ['legs', 'lungs', 'arms', 'chin', 'back', 'none'][dice(6)], dice(16)).length;
    } else if (what === 23 && dice(4) === 0) {
      // Kept, and read again; now and then by somebody who has pulled the plug.
      const k = all.indexOf(save);
      all = all.map((s, j) => (j === k ? fitStreet(s) : s));
      plugPulled(all[k], dice(9) === 0 ? 1 : 0);
      town = fitTown(town, newWalls());
    }
    told.push(what, n, asks(market, 0, i), gives(market, 1, i));
    if (i % 25 === 0) for (const s of all) noteSave(told, s);
  }
  return told;
}

// ------------------------------------------------------------------------------------------------

const spot = (key) => {
  const { p } = PLACES.find((o) => o.key === key);
  return [p[0], p[2]];
};
const wallAt = () => {
  const { stand } = PARTS_OF_TOWN.find((a) => a.wall.by === 'paint').wall;
  return [stand[0], stand[2]];
};

/**
 * What they do, one thing after the other. go: on foot to [x, z]. wade: straight there. ask: something of the streets. wait: seconds. draw. fight: until
 * number so-and-so is on the floor. spare, end: whoever lies in front of them.
 */
const plans = () => [
  {
    save: known(3000, ['bat', 'vest']), at: spot('tools'), does: [
      ['ask', { a: 'buy', thing: idOf('axe') }], ['go', spot('norf')], ['ask', { a: 'buy', wear: 12, color: 0, on: true }], ['ask', { a: 'buy', thing: idOf('mitts') }], ['go', spot('bando1')],
      ['ask', { a: 'use', place: 'bando1' }], ['ask', { a: 'tin', n: 500 }], ['ask', { a: 'up', what: 'door' }], ['ask', { a: 'up', what: 'sofa' }], ['ask', { a: 'put', thing: idOf('bat') }],
      ['ask', { a: 'use', place: 'out' }], ['ask', { a: 'line', i: 1 }], ['go', wallAt()], ['ask', { a: 'crew', name: [1, 2], color: 3 }], ['ask', { a: 'use', place: 'wall' }], ['wait', WALL.secs + 1],
      ['go', spot('quid')], ['ask', { a: 'sell', thing: idOf('axe') }],
    ],
  },
  {
    save: known(120, ['machete']), at: spot('doner'), does: [
      ['ask', { a: 'job', key: 'doner' }], ['go', [DOORS[0].p[0], DOORS[0].p[2]]], ['ask', { a: 'use' }], ['go', [HAULS[2].bank[0], HAULS[2].bank[1]]], ['wade', SUNK[2]], ['wait', 0.5], ['ask', { a: 'use' }],
      ['go', spot('rack')], ['ask', { a: 'use' }], ['go', spot('doner')], ['ask', { a: 'eat', n: 0 }], ['go', spot('gym')], ['ask', { a: 'train', what: 'legs' }],
    ],
  },
  {
    save: known(300, ['sword']), at: [-25.6, 2.6], does: [
      ['wait', 3.2], ['draw'], ['fight', 3], ['spare', 3], ['wait', 12], ['fight', 3], ['end', 3], ['wait', 9], ['go', spot('laces')], ['ask', { a: 'trade', n: 1 }], ['ask', { a: 'trade', n: 1 }],
      ['ask', { a: 'line', i: 9 }], ['go', spot('kicks')], ['ask', { a: 'trade', n: -1 }],
    ],
  },
  { save: known(400, ['umbrella', 'collar']), at: [-22.4, 2.6], does: [['wait', 3.2], ['draw'], ['wait', 60], ['ask', { a: 'use', place: 'out' }], ['go', spot('garage')], ['ask', { a: 'mend', thing: THINGS.length }]] },
];
const BLOWS = [{ kind: 'slash', ax: 0.5, ay: 0.55, bx: -0.5, by: 0.55 }, { kind: 'tap', ax: 0.08, ay: 0.35, bx: 0, by: 0 }, { kind: 'slash', ax: 0, ay: 0.95, bx: 0, by: 0 }];
const OUT = [0, 0];

/** One step of one of them. Returns true when this part of the plan is done. o: { seat, t: seconds spent on it, way, n: blows }. */
function does(town, o, all, step) {
  const { seat } = o;
  const { input, body: f } = seat;
  const [what, v] = step;
  input.buttons = 0;
  input.mx = 0;
  input.mz = 0;
  input.target = -1;
  if (what === 'ask') {
    town.ask(seat.id, v);
    return true;
  }
  if (what === 'wait') return o.t >= v;
  if (f === null || !f.alive) return o.t > 20;
  const { x, z } = f.pelvis;
  if (what === 'go' || what === 'wade') {
    const d = Math.hypot(v[0] - x, v[1] - z);
    if (d < 0.6 || o.t > 40) return true;
    if (what === 'wade') {
      OUT[0] = (v[0] - x) / d;
      OUT[1] = (v[1] - z) / d;
    } else {
      const clear = (nx, nz, thin = false) => canWalk(town.sim.ground, f.pelvis, f.ground.y, nx, nz, thin);
      if (o.way === null || o.way.lost) o.way = setOff(x, z, v, clear);
      if (onward(o.way, x, z, DT, OUT, [], clear)) return true;
    }
    input.mx = OUT[0];
    input.mz = OUT[1];
    input.yaw = Math.atan2(OUT[0], OUT[1]);
    return false;
  }
  const tick = Math.round(o.t / DT);
  if (what === 'draw') {
    if (!f.away || o.t > 2) return true;
    if (tick % 12 < 6) input.buttons = BTN.DRAW;
    return false;
  }
  // Somebody else is what it is about.
  const g = all[v].seat.body;
  if (g === null || !g.alive || o.t > 40) return true;
  const down = g.floor > 0;
  if (what === 'fight' ? down : !down) return true;
  const d = Math.max(0.01, Math.hypot(g.pelvis.x - x, g.pelvis.z - z));
  const near = what === 'fight' ? 1.3 : 0.9;
  input.target = g.id;
  input.yaw = Math.atan2(g.pelvis.x - x, g.pelvis.z - z);
  input.mx = d < near ? 0 : (g.pelvis.x - x) / d;
  input.mz = d < near ? 0 : (g.pelvis.z - z) / d;
  if (f.away) {
    if (tick % 12 < 6) input.buttons = BTN.DRAW;
  } else if (what === 'fight') {
    if (d < 1.4 && tick % 45 === 0) input.gestures.push({ ...BLOWS[o.n++ % BLOWS.length], yaw: input.yaw });
  } else if (o.t > 1 && what === 'spare') {
    if (tick % 16 < 8) input.buttons = BTN.GRAB;
  } else if (o.t > 1 && tick % 45 === 0) input.gestures.push({ kind: 'slash', ax: 0.1, ay: 0.9, bx: -0.1, by: -0.1, yaw: input.yaw });
  return false;
}

// Whatever a program that is not ours could put into a message. A row of ifs, because a list with nothing in some of its places is none in Luau.
const RUBBISH = 17;
function rubbish(n) {
  if (n === 0) return null;
  if (n === 1) return NaN;
  if (n === 2) return -1;
  if (n === 3) return 0.5;
  if (n === 4) return 1e99;
  if (n === 5) return 2 ** 53;
  if (n === 6) return '3';
  if (n === 7) return 'bat';
  if (n === 8) return '__proto__';
  if (n === 9) return 'constructor';
  if (n === 10) return [];
  if (n === 11) return [NaN, 3];
  if (n === 12) return ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'];
  if (n === 13) return {};
  if (n === 14) return true;
  if (n === 15) return 0;
  return 3;
}
// The last one opens doors, and whoever is at home is out of it then.
const WISHES = 'buy sell eat mend train trade wear dress put take tin up job crew ask join line call answer step alone leave quit xyz use'.split(' ');

/** Somebody sends rubbish at every counter and at home. In Luau a comparison of a number with a word is the end of the program, and it must never come to that. */
function nonsense(town, told) {
  const seat = town.join({ id: 50, save: newStreet(), face: 950, who: { name: 'Nobody', color: 1, hat: 1, skin: 1 }, at: [0, 0.14, 20] });
  for (const n of [1, 5, 12]) gain(seat.save.life, n);
  const say = (msg) => {
    seat.told = ''; // the same answer twice is an answer
    seat.heard = [];
    town.ask(seat.id, msg);
    for (const { to, msg: { m, k } } of town.post) told.push(to, m.length, m === 'tell' ? k.length : -1);
    town.post.length = 0;
  };
  const places = PLACES.filter((p) => p.kind !== 'bando');
  for (let i = -1; i <= places.length; i++) {
    const { save, body } = seat;
    Object.assign(save, { cash: 900, tin: 90, out: 0 });
    seat.struck = -99;
    seat.job = null;
    body.away = true;
    if (i === places.length) {
      const { door, n } = BANDOS[houseOf(seat.home)];
      body.place([door[0], door[1], door[2]], 0);
      say({ a: 'use', place: `bando${n}` });
      told.push(seat.room);
    } else if (i >= 0) body.place([places[i].p[0], places[i].p[1] + 0.14, places[i].p[2]], 0);
    for (const a of WISHES) {
      for (let n = 0; n < RUBBISH; n++) {
        const v = rubbish(n);
        say({ a, thing: v, n: v, wear: a === 'buy' && n % 2 === 0 ? null : v, color: v, on: v, what: v, kit: v, weapon: v, outfit: v, place: v, key: v, name: v, id: v, i: v, kind: v, yes: v, who: v });
      }
    }
    told.push(save.cash, save.tin, save.stash, save.pairs, save.life.owned, save.life.weapon, save.wardrobe.length, seat.team, town.sim.fighters.length);
  }
  for (let n = 0; n < RUBBISH; n++) {
    const v = rubbish(n);
    town.ask(seat.id, v);
    town.ask(v, { a: 'buy', thing: 1 });
    say({ a: v });
  }
}

/** The town from a given second of its evening on, with everybody in it, and in the end somebody who only wants to break it. */
export function evening({ from, seconds }) {
  const told = [];
  const town = new Streets({ crowd: 6 });
  town.clock = from;
  const talk = newTalk(); // what the first of them knows of the town
  const all = plans().map((plan, i) => {
    const seat = town.join({ id: i + 1, save: plan.save, face: 100 + i, who: { name: `P${i}`, color: i, hat: i, skin: 1 }, at: [plan.at[0], 0.14, plan.at[1]] });
    return { seat, plan, at: 0, t: 0, way: null, n: 0 };
  });
  for (let i = 0; i < seconds * 60; i++) {
    for (const o of all) {
      const step = o.plan.does[o.at];
      if (step === undefined) continue;
      const done = does(town, o, all, step);
      o.t += DT;
      if (!done) continue;
      o.at++;
      o.t = 0;
      o.way = null;
    }
    town.step();
    for (const { to, msg } of town.post) {
      told.push(to, msg.m.length);
      if (msg.m === 'tell') told.push(msg.k.length, msg.ps ?? 0);
      else if (msg.m === 'talk') told.push(msg.id, msg.line);
      else if (msg.m === 'mine') told.push(msg.save.cash, msg.at.length, msg.load.length, msg.job === null ? -1 : msg.job.heat);
      else {
        told.push(msg.has.length, msg.has.includes('people') ? msg.people.length : -1);
        if (to === town.seats[0].id) catchUp(talk, msg);
      }
    }
    town.post.length = 0;
    for (const e of town.events) told.push(e.k.length, e.f ?? -1, e.w ?? -1);
    if (i % 30 !== 0) continue;
    told.push(town.clock, town.fights.length, town.bags.length, town.loose.length, town.fox.id, town.stranger.id, town.market[0].push, town.sim.items.length, town.crews.length);
    for (const s of town.seats) {
      const f = s.body;
      told.push(s.id, s.room, s.team, s.safe ? 1 : 0, s.save.out, s.save.cash, s.save.tin, s.save.word, s.save.clean, s.save.life.owned, s.struck);
      told.push(f.blood, f.stamina, f.away ? 1 : 0, f.w.id, f.floor, f.pelvis.x, f.pelvis.y, f.pelvis.z, f.chest.qy, f.yaw);
    }
  }
  for (const o of all) {
    noteSave(told, o.seat.save);
    told.push(o.at);
  }
  for (const w of town.town.walls) told.push(w.by === null ? -1 : w.by.key);
  for (const p of talk.people) told.push(p.id, p.crew, p.part.length, p.load.length, p.nick);
  const { room } = BANDOS[0];
  told.push(metresBetween(room[0], room[2] + ROOM.bed[2], 0, 0));
  nonsense(town, told);
  return told;
}
