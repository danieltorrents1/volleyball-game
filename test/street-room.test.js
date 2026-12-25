// The room as the host of the open streets: what a page says to it and what it gets back, with players that are not really there.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MODES, PHASE, PROTOCOL } from '../shared/constants.js';
import { THINGS, owns } from '../shared/life.js';
import { ALSO, packInput, readSnapshot } from '../shared/protocol.js';
import { Room } from '../shared/room.js';
import { TOWN } from '../shared/streets.js';
import { PARTS_OF_TOWN, PLACES } from '../shared/town.js';
import { fitStreet } from '../shared/trade.js';
import { catchUp, newTalk } from '../shared/word.js';
import { known } from './evening.js';

const STEP = 1000 / 60;
const BAT = THINGS.findIndex((t) => t.key === 'bat');

/** A room whose clock we turn ourselves, with somebody in it who hears everything. */
function setup(keep = null) {
  let now = 1000;
  const room = new Room({ clock: () => now, keep });
  const run = (secs, each = () => {}) => {
    for (let t = 0; t < secs * 1000; t += STEP) {
      now += STEP;
      each();
      room.tick(now);
    }
  };
  const join = (name, more = {}) => {
    const me = { heard: [], shots: [], longest: 0, town: newTalk() };
    me.link = {
      send(data) {
        if (typeof data !== 'string') return me.shots.push(readSnapshot(data));
        const msg = JSON.parse(data);
        if (msg.m === 'mine' || msg.m === 'town') me.longest = Math.max(me.longest, data.length);
        if (msg.m === 'town') catchUp(me.town, msg);
        me.heard.push(msg);
      },
      buffered: () => 0, rtt: () => 9, close: (code, why) => (me.closed = why),
    };
    me.client = room.connect(me.link);
    me.say = (m, rest) => room.receive(me.client, JSON.stringify({ m, ...rest }));
    me.wants = (a, rest) => me.say('do', { a, ...rest });
    me.walk = (mx, mz) => room.receive(me.client, packInput({ time: now, seen: 0, mx, mz, buttons: 0, target: -1, yaw: Math.atan2(mx, mz), ax: 0, ay: 0, guard: null, gestures: [] }));
    me.last = (m) => me.heard.findLast((x) => x.m === m);
    me.told = (k) => me.heard.some((x) => x.m === 'tell' && x.k === k);
    me.say('hello', { protocol: PROTOCOL, token: name, look: { name, color: 3, hat: 1, skin: 2 }, ...more });
    me.id = me.last('welcome').id;
    return me;
  };
  return { room, run, join };
}

/** Puts somebody somewhere, as a test may. */
function put(room, me, key) {
  const { p } = PLACES.find((o) => o.key === key);
  room.match.seat(me.id).body.place([p[0], p[1] + 0.12, p[2]], 0);
}

test('the streets open: somebody arrives, sees who is near, walks, shops, and is told what is theirs', () => {
  const { room, run, join } = setup();
  const me = join('Ayaan', { street: JSON.parse(JSON.stringify(known(500))) });
  me.say('settings', { mode: 'streets' });
  assert.equal(room.settings.mode, 'streets');
  assert.equal(MODES.streets.name, 'The Streets');
  me.say('start');
  run(0.5);
  assert.equal(me.last('room').phase, PHASE.FIGHT);
  assert.equal(me.last('room').map, 'town');
  assert.equal(me.last('mine').save.cash, 500);
  assert.ok(me.town.prices.length > 0 && me.town.people.some((p) => p.id === me.id));
  const mine = me.shots.at(-1).fighters.find((f) => f.pid === me.id);
  assert.ok(mine && (mine.also & ALSO.AWAY) !== 0, 'whoever arrives has empty hands');
  const { x } = room.match.seat(me.id).body.pelvis;
  run(3, () => me.walk(-1, 0));
  assert.ok(room.match.seat(me.id).body.pelvis.x < x - 3, 'they do not walk');
  put(room, me, 'tools');
  run(0.3);
  me.wants('buy', { thing: BAT });
  run(0.3);
  assert.ok(me.told('bought'), JSON.stringify(me.heard.filter((x) => x.m === 'tell')));
  assert.ok(owns(me.last('mine').save.life, BAT) && me.last('mine').save.cash === 360);
  // Nonsense does nothing.
  for (const what of [{ a: 'fly' }, { a: 'buy', thing: 'all' }, {}, { a: ['buy'] }]) me.say('do', what);
  run(0.2);
  assert.equal(me.last('mine').save.cash, 360);
});

test('the town fills up by itself, everybody has a name on the board, and nobody hears of what is far away', () => {
  const { room, run, join } = setup();
  const me = join('Bea');
  me.say('settings', { mode: 'streets' });
  me.say('bot', { level: 2 });
  me.say('start');
  me.say('bot', { level: 2 });
  run(1);
  assert.equal(room.players.length, 1, 'only people have a seat in this room');
  run(TOWN.crowd * 8);
  const { players } = me.last('room');
  assert.ok(players.length >= TOWN.crowd, `${players.length} in town`);
  assert.equal(new Set(players.map((p) => p.id)).size, players.length);
  for (const p of players) assert.ok(p.name.length > 0 && p.kit.length === 4 && Number.isInteger(p.color) && (p.bot === null) === (p.id === me.id), JSON.stringify(p));
  const { pelvis } = room.match.seat(me.id).body;
  const snapshot = me.shots.at(-1);
  for (const f of snapshot.fighters) {
    const b = room.match.seat(f.pid).body.pelvis;
    assert.ok(Math.hypot(b.x - pelvis.x, b.z - pelvis.z) < TOWN.sight + 1, 'somebody far away is in the packet');
  }
  assert.ok(snapshot.fighters.length >= 1 && snapshot.fighters.length <= players.length);
  assert.ok(me.longest < 4000, `a message of ${me.longest} letters`);
  // A second person takes a place as well, sees everybody at once, and goes again.
  const two = join('Cem');
  run(1);
  assert.equal(room.match.seats.filter((s) => s.bot === null).length, 2);
  assert.deepEqual(two.town.people.map((p) => p.id).sort(), room.match.seats.map((s) => s.id).sort());
  assert.equal(two.last('mine').save.v, 1);
  two.say('bye');
  run(0.2);
  assert.equal(two.last('saved').save.word, 900);
  assert.equal(room.match.seats.filter((s) => s.bot === null).length, 1);
});

test('whoever drops out in the middle of a fight can still be finished for a while; back in time they have their body again', () => {
  const { room, run, join } = setup();
  const [a, b] = [join('Dev', { street: known(300, 'machete') }), join('Ela', { street: known(200, 'sword') })];
  a.say('settings', { mode: 'streets' });
  a.say('start');
  run(TOWN.shield + 0.5);
  const seat = (p) => room.match.seat(p.id);
  // Not in a fight: gone at once. Back again: from the station, with everything they had.
  room.disconnect(b.client);
  run(0.1);
  assert.equal(seat(b), null);
  const again = join('Ela', { street: known(999999) });
  assert.equal(again.id, b.id);
  run(0.2);
  assert.equal(seat(b).save.cash, 200, 'what the room knows counts, not what the page says');
  // In a fight: the body stays, and they get it back.
  const fight = () => {
    room.match.fights.splice(0, 9, { a: a.id, b: b.id, last: room.match.clock, open: true, started: a.id });
    seat(b).save.out = 1;
    seat(b).struck = room.match.clock;
  };
  fight();
  run(1.1);
  assert.equal(seat(b).save.out, 1);
  const { body } = seat(b);
  room.disconnect(again.client);
  run(2);
  assert.equal(seat(b).body, body);
  const third = join('Ela');
  run(0.2);
  assert.equal(seat(b).body, body);
  assert.equal(third.last('mine').save.cash, 200);
  run(0.6);
  const knows = (p) => ({ ...p.town, people: [...p.town.people].sort((x, y) => x.id - y.id) });
  assert.deepEqual(knows(third), knows(a), 'whoever is back is told everything afresh');
  // Out for too long: nobody is there any more, nothing breaks, and the place in the room goes as well.
  fight();
  room.disconnect(third.client);
  run(TOWN.fight + 3);
  assert.equal(seat(b), null);
  assert.ok(a.town.people.length === room.match.seats.length && !a.town.people.some((p) => p.id === b.id), 'and everybody else has heard that they have gone');
  assert.deepEqual(room.players.map((p) => p.name), ['Dev']);
});

test('calling it off sends everybody home with what they own; the town remembers its walls the next time', () => {
  let kept = null;
  const keep = { load: () => kept, save: (town) => (kept = JSON.parse(JSON.stringify(town))) };
  const evening = setup(keep);
  const me = evening.join('Femi', { street: known(700) });
  me.say('settings', { mode: 'streets' });
  me.say('start');
  evening.run(0.3);
  me.wants('crew', { name: [1, 2], color: 4 });
  const { key, wall } = PARTS_OF_TOWN.find((a) => a.wall.by === 'paint');
  evening.run(0.2);
  evening.room.match.seat(me.id).body.place([wall.stand[0], wall.stand[1] + 0.12, wall.stand[2]], 0);
  evening.run(0.3);
  me.wants('use', { place: 'wall' });
  evening.run(6);
  assert.ok(kept !== null, 'the town has nothing to remember');
  assert.equal(kept.walls.find((w) => w.key === key).by.color, 4);
  me.say('stop');
  evening.run(0.2);
  assert.equal(evening.room.match, null);
  const { save } = me.last('saved');
  assert.deepEqual(JSON.parse(JSON.stringify(fitStreet(save))).crew, save.crew);
  assert.equal(me.last('room').phase, PHASE.LOBBY);
  const morning = setup(keep);
  const other = morning.join('Gita');
  other.say('settings', { mode: 'streets' });
  other.say('start');
  morning.run(0.7);
  const { walls } = other.heard.find((x) => x.m === 'town' && x.walls);
  assert.equal(Object.keys(walls).length, PARTS_OF_TOWN.length);
  assert.equal(walls[key].color, 4);
});
