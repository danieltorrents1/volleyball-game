// The room: joining, settings, playing and leaving, with players that are not really there.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MAX_PLAYERS, PHASE, PROTOCOL } from '../shared/constants.js';
import { packInput, readSnapshot } from '../shared/protocol.js';
import { Room } from '../shared/room.js';

const STEP = 1000 / 60;

/** A room whose clock we turn ourselves. */
function setup() {
  let now = 1000;
  const room = new Room({ clock: () => now });
  const run = (ms) => {
    for (let t = 0; t < ms; t += STEP) {
      now += STEP;
      room.tick(now);
    }
  };
  /** Joins and remembers everything it hears. */
  const join = (name, { token = name, protocol = PROTOCOL, look = {} } = {}) => {
    const heard = [];
    const shots = [];
    const me = { heard, shots, closed: null, waiting: 0 };
    me.link = {
      send: (data) => (typeof data === 'string' ? heard.push(JSON.parse(data)) : shots.push(readSnapshot(data))),
      buffered: () => me.waiting,
      rtt: () => 12,
      close: (code, why) => (me.closed = why),
    };
    me.client = room.connect(me.link);
    me.say = (m, more) => room.receive(me.client, JSON.stringify({ m, ...more }));
    me.input = (more) => room.receive(me.client, packInput({ time: now, seen: 0, mx: 0, mz: 0, buttons: 0, target: -1, yaw: 0, ax: 0, ay: 0, guard: null, gestures: [], ...more }));
    me.last = (m) => heard.findLast((x) => x.m === m);
    me.leave = () => room.disconnect(me.client);
    me.say('hello', { protocol, token, look: { name, ...look } });
    me.id = me.last('welcome')?.id;
    return me;
  };
  return { room, run, join, seat: (p) => room.match.seat(p.id) };
}

test('people join, get names and colours of their own, and the first is the host', () => {
  const { run, join } = setup();
  const a = join('Ann', { look: { color: 3, hat: 2, skin: 1 } });
  const b = join('ann', { token: 'other', look: { color: 3 } });
  const c = join('  \u202eA very\nlong name indeed <b>', { token: 'c' });
  run(50);
  const { players, hostId, phase } = b.last('room');
  assert.equal(phase, PHASE.LOBBY);
  assert.equal(hostId, a.id);
  assert.deepEqual(players.map((p) => p.name), ['Ann', 'ann 2', 'A very long na']);
  assert.deepEqual([players[0].color, players[0].hat, players[0].skin], [3, 2, 1]);
  assert.equal(new Set(players.map((p) => p.color)).size, 3);
  assert.ok(!JSON.stringify(c.heard).includes('other'), 'tokens stay secret');
});

test('an old page and a full room are turned away, but a bot makes way for a person', () => {
  const { run, join } = setup();
  assert.equal(join('Old', { protocol: PROTOCOL + 1 }).closed, 'old');
  const host = join('Host');
  for (let i = 1; i < MAX_PLAYERS; i++) host.say('bot', { level: 2 });
  run(50);
  assert.equal(host.last('room').players.length, MAX_PLAYERS);
  for (let i = 1; i < MAX_PLAYERS; i++) assert.ok(join(`P${i}`).id);
  run(50);
  assert.ok(host.last('room').players.every((p) => p.bot === null));
  assert.equal(join('Late').closed, 'full');
});

test('only the host decides, and only what makes sense', () => {
  const { room, run, join } = setup();
  const a = join('A');
  const b = join('B');
  b.say('settings', { mode: 'rush' });
  b.say('kick', { id: a.id });
  a.say('settings', { mode: 'constructor', target: 10 });
  run(50);
  assert.deepEqual(a.last('room').settings, { mode: 'last', target: 10, map: 'rotate', arms: 'all', kit: 'none' });
  a.say('settings', { mode: 'rush', map: 'tube', arms: 'blades', target: 7, kit: 'light' });
  run(50);
  assert.deepEqual(a.last('room').settings, { mode: 'rush', target: 15, map: 'tube', arms: 'blades', kit: 'light' });
  a.say('settings', { kit: 'tank' });
  run(50);
  assert.equal(a.last('room').settings.kit, 'light');
  for (const junk of ['', 'null', '[]', '{', '{"m":"settings","mode":{}}', '{"m":7}', 'x'.repeat(5000)]) room.receive(a.client, junk);
  a.say('kick', { id: b.id });
  assert.equal(b.closed, 'kicked');
  assert.equal(join('B').closed, 'kicked', 'and cannot come straight back');
});

test('everybody wears what they chose, as far as the match allows it, and can change between lives', () => {
  const { room, run, join } = setup();
  const a = join('A');
  const b = join('B');
  a.say('look', { kit: [1, 3, 2, 3] });
  b.say('look', { kit: ['x', 99, -1, {}] });
  a.say('settings', { kit: 'light' });
  a.say('start');
  run(100);
  const body = (p) => room.match.seat(p.id).body;
  assert.deepEqual(body(a).kit, [1, 0, 0, 0], 'collar, but the cuirass is too heavy for this match');
  assert.deepEqual(body(b).kit, [0, 0, 0, 0]);
  assert.deepEqual(a.last('room').players[0].kit, [1, 3, 2, 3], 'the choice itself is kept');
  a.say('look', { kit: [0, 2, 0, 0] });
  run(50);
  assert.deepEqual(body(a).kit, [1, 0, 0, 0], 'nobody changes clothes in the middle of a fight');
  assert.deepEqual(room.match.seat(a.id).kit, [0, 2, 0, 0]);
});

test('a match runs, takes inputs, and shows everybody their own fighter', () => {
  const { room, run, join, seat } = setup();
  const a = join('A');
  const b = join('B');
  a.say('start');
  run(3600);
  assert.equal(a.last('room').phase, PHASE.FIGHT);
  const [sa, sb] = [a.shots.at(-1), b.shots.at(-1)];
  assert.equal(sa.tick, sb.tick);
  assert.notEqual(sa.body, sb.body);
  assert.equal(sa.fighters.find((f) => f.id === sa.body).pid, a.id);
  assert.equal(sa.round, a.last('room').serial);
  // Walking: a tap of a button shorter than a step is not lost, and a gesture sent three times counts once.
  const { body } = seat(a);
  const x = body.pelvis.x;
  a.input({ mx: 9, buttons: 8 });
  a.input({ mx: 9, buttons: 0 });
  run(STEP);
  for (let i = 0; i < 25; i++) {
    a.input({ mx: 1 });
    run(STEP);
  }
  assert.ok(body.pelvis.x > x + 0.8, 'walks');
  const gesture = { n: 1, kind: 'slash', ax: 0.5, ay: 0.3, bx: -0.5, by: 0.3, yaw: 0 };
  const swings = () => a.heard.filter((m) => m.m === 'ev').flatMap((m) => m.e).filter((e) => e.k === 'swing' && e.f === body.id).length;
  for (let i = 0; i < 80; i++) {
    if (i < 12) a.input({ gestures: [gesture] });
    run(STEP);
  }
  assert.equal(swings(), 1);
  assert.equal(a.shots.at(-1).gesture, 1);
  assert.ok(room.playing);
});

test('somebody who drops out stops walking, can come back to their place, and is dropped after a while', () => {
  const { room, run, join, seat } = setup();
  const a = join('A');
  const b = join('B');
  const c = join('C');
  a.say('start');
  run(3600);
  a.input({ mx: 1 });
  run(700);
  assert.equal(seat(a).input.mx, 0, 'no news for half a second');
  a.leave();
  run(6000);
  assert.equal(b.last('room').hostId, b.id, 'somebody else is the host');
  assert.equal(b.last('room').players[0].connected, false);
  const again = join('A');
  assert.equal(again.id, a.id);
  assert.equal(room.players.length, 3);
  c.leave();
  run(26000);
  assert.equal(room.players.length, 2);
});

test('a second page with the same token takes over from the first', () => {
  const { join, room } = setup();
  const a = join('A');
  const b = join('A');
  assert.equal(a.closed, 'moved');
  assert.equal(b.id, a.id);
  a.leave();
  assert.equal(room.playerCount, 1);
});

test('when everybody has gone the room is empty again', () => {
  const { room, run, join } = setup();
  const a = join('A');
  a.say('bot', { level: 3 });
  a.say('start');
  run(5000);
  a.say('bye');
  assert.deepEqual([room.players.length, room.match, room.hostId], [0, null, -1]);
  assert.equal(join('B').id > 0, true);
  run(50);
  assert.equal(room.hostId, room.players[0].id);
});

test('alone against nobody: a bot steps in; latecomers join in the next round or at once', () => {
  const { room, run, join, seat } = setup();
  const a = join('A');
  a.say('start');
  run(4000);
  assert.equal(room.players.length, 2);
  const b = join('B');
  run(500);
  assert.equal(seat(b).body, null);
  assert.ok(b.shots.at(-1).birds.some((x) => x.pid === b.id), 'flies about as a pigeon meanwhile');
  a.say('stop');
  a.say('settings', { mode: 'rush' });
  a.say('start');
  run(4000);
  const c = join('C');
  run(1000);
  assert.ok(seat(c).body.alive);
});

test('teams: both sides have somebody, and people can change sides before the match', () => {
  const { room, run, join, seat } = setup();
  const a = join('A');
  const b = join('B');
  a.say('settings', { mode: 'teams' });
  a.say('team', { team: 1 });
  b.say('team', { team: 1 });
  b.say('team', { id: a.id, team: 0 });
  assert.deepEqual(room.players.map((p) => p.team), [1, 1], 'nobody can move somebody else');
  a.say('start');
  run(100);
  assert.deepEqual([seat(a).team, seat(b).team], [0, 1]);
});

test('a slow line gets fewer snapshots, and chatter is cut off', () => {
  const { run, join, room } = setup();
  const a = join('A');
  a.say('start');
  run(500);
  a.waiting = 1e6;
  const n = a.shots.length;
  run(500);
  assert.equal(a.shots.length, n);
  for (let i = 0; i < 500; i++) a.say('look', { hat: i < 100 ? 1 : 2 });
  assert.equal(room.players[0].hat, 1, 'most of that was ignored');
});
