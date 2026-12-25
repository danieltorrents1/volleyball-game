// Hosting from a phone, in browsers, networks and minutes that are not really there. The signalling server is the strict
// stand-in from tools/broker.mjs; tools/peer.mjs checks the same with real pages.
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { Host, peerLine } from '../client/net/peer.js';
import { Session } from '../client/net/session.js';
import { PROTOCOL } from '../shared/constants.js';
import { Room } from '../shared/room.js';
import { Broker } from '../tools/broker.mjs';

const PREFIX = 'london-sim-v2-';

// ------------------------------------------------------------------------------------------------
// Time that passes when we say so

let now = 1000;
let jobs = [];
let serial = 0;
const later = (job, ms = 0, every = 0) => {
  jobs.push({ id: ++serial, at: now + ms, every, job });
  return serial;
};
const cancel = (id) => (jobs = jobs.filter((j) => j.id !== id));

async function pass(ms) {
  const end = now + ms;
  for (;;) {
    await new Promise(setImmediate); // promises come first
    let next = null;
    for (const j of jobs) if (j.at <= end && (!next || j.at < next.at)) next = j;
    if (!next) break;
    now = Math.max(now, next.at);
    if (next.every) next.at = now + next.every;
    else cancel(next.id);
    next.job();
  }
  now = end;
}

// ------------------------------------------------------------------------------------------------
// The world outside

const world = { broker: null, internet: true, wifi: true, silence: false, dials: [], phones: [] };

/** A WebSocket to the signalling server. */
class Socket {
  static open = new Set();

  constructor(url) {
    this.readyState = 0;
    world.dials.push(now);
    later(() => {
      if (this.readyState) return;
      if (!world.internet) return this.cut();
      this.readyState = 1;
      Socket.open.add(this);
      this.onopen?.();
      this.page = world.broker.connect(String(url), { send: (data) => later(() => this.onmessage?.({ data })), close: () => later(() => this.cut()) });
    }, 20);
  }

  send(text) {
    later(() => this.readyState === 1 && this.page.hear(text));
  }

  close() {
    this.onclose = null;
    this.cut();
  }

  cut() {
    if (this.readyState === 3) return;
    this.readyState = 3;
    Socket.open.delete(this);
    this.page?.gone();
    this.onclose?.();
  }
}

/** Half of a data channel: what goes in here comes out at `twin`, a moment later and in order. */
class Channel {
  readyState = 'connecting';
  bufferedAmount = 0;

  send(data) {
    const copy = typeof data === 'string' ? data : data.slice().buffer;
    if (!world.silence) later(() => this.twin.readyState === 'open' && this.twin.onmessage?.({ data: copy }), 1);
  }

  close() {
    if (this.readyState === 'closed') return;
    this.readyState = 'closed';
    if (this.twin && !world.silence) later(() => this.twin.hangUp(), 1);
  }

  hangUp() {
    if (this.readyState === 'closed') return;
    this.close();
    this.onclose?.();
  }
}

/** Two of these meet when each has got the other's number. */
class Connection {
  connectionState = 'new';
  channels = [];

  constructor() {
    this.number = world.phones.push(this) - 1;
  }

  createDataChannel(label, { id }) {
    return (this.channels[id] = new Channel());
  }

  createOffer = async () => ({ type: 'offer', sdp: `number ${this.number}` });
  createAnswer = async () => ({ type: 'answer', sdp: `number ${this.number}` });

  async setLocalDescription(description) {
    this.localDescription = description;
    later(() => this.onicecandidate?.({ candidate: { candidate: `candidate:${this.number}` } }), 5);
  }

  async setRemoteDescription({ sdp }) {
    this.other = world.phones[/^number (\d+)$/.exec(sdp)[1]];
    if (this.other.other !== this || !world.wifi) return;
    this.channels.forEach((c, i) => {
      const twin = this.other.channels[i];
      Object.assign(c, { twin, readyState: 'open' });
      Object.assign(twin, { twin: c, readyState: 'open' });
      later(() => twin.onopen?.(), 2);
      later(() => c.onopen?.(), 2);
    });
  }

  addIceCandidate = async () => {};
  close() {}
}

/** The clock of a hidden page. */
class Beat {
  constructor() {
    this.id = later(() => this.onmessage(), 0, 1000 / 60);
  }

  terminate() {
    cancel(this.id);
  }
}

const events = { visibilitychange: new Set(), online: new Set() };
const listening = { addEventListener: (type, f) => events[type].add(f), removeEventListener: (type, f) => events[type].delete(f) };
const page = { hidden: false, ...listening };
const look = (hidden) => {
  page.hidden = hidden;
  for (const f of events.visibilitychange) f();
};
const drawer = new Map();

Object.entries({
  setTimeout: (job, ms, ...args) => later(() => job(...args), ms),
  setInterval: (job, ms) => later(job, ms, ms),
  clearTimeout: cancel,
  clearInterval: cancel,
  performance: { now: () => now },
  WebSocket: Socket,
  RTCPeerConnection: Connection,
  Worker: Beat,
  document: page,
  location: { href: 'https://example.org/pub/?utm_source=chat&door=static#OLD' },
  sessionStorage: { getItem: (k) => drawer.get(k) ?? null, setItem: (k, v) => drawer.set(k, v) },
  ...listening,
}).forEach(([name, value]) => Object.defineProperty(globalThis, name, { value, configurable: true, writable: true }));

beforeEach(() => {
  for (const list of Object.values(events)) list.clear();
  jobs = [];
  Socket.open.clear();
  drawer.clear();
  page.hidden = false;
  Object.assign(world, { broker: new Broker(), internet: true, wifi: true, silence: false, dials: [], phones: [] });
});

// ------------------------------------------------------------------------------------------------
// The people

/** A room in a page that others can join, and somebody in it. */
async function open() {
  const room = new Room();
  const states = [];
  const host = new Host({ room, onState: (state) => states.push(state) });
  const me = room.connect({ send() {}, buffered: () => 0, rtt: () => 0, close() {} });
  room.receive(me, JSON.stringify({ m: 'hello', protocol: PROTOCOL, token: 'host', look: { name: 'Host' } }));
  await pass(200);
  return { room, host, states, code: room.joinInfo?.code, names: () => room.players.map((p) => p.name) };
}

function join(code, name = 'Ann') {
  const guest = { states: [], away: [], welcomes: 0, refused: null };
  const hooks = {
    welcome: () => guest.welcomes++,
    room() {},
    join() {},
    state: (state) => guest.states.push(state),
    refused: (why) => (guest.refused = why),
    other: (msg) => guest.away.push(msg.away),
  };
  guest.session = new Session({ open: peerLine(code), look: { name }, token: name, hooks });
  return guest;
}

/** Somebody else at the signalling server, who does nothing but be there. */
const stranger = (name, token = 'theirs') => world.broker.connect(`/?key=peerjs&id=${name}&token=${token}`, { send() {}, close() {} });

test('friends get in by the code, however they type it, and by an address without anything else in it', async () => {
  const { room, code, names, states } = await open();
  assert.match(code, /^[B-DF-HJ-NP-TV-XZ]{4}$/);
  assert.deepEqual(room.joinInfo, { kind: 'code', code, url: `https://example.org/pub/?door=static#${code}` });
  const ann = join(` ${code.toLowerCase()}`);
  await pass(300);
  assert.deepEqual([ann.states, ann.welcomes, names()], [['ok'], 1, ['Host', 'Ann']]);
  assert.equal(world.broker.pages.size, 1, 'who is in has no more business with the server');
  assert.deepEqual(new Set(world.broker.passed), new Set(['OFFER', 'ANSWER', 'CANDIDATE']));
  ann.session.leave();
  await pass(50);
  assert.deepEqual(names(), ['Host']);
  assert.deepEqual(states, ['open']);
});

test('a code that somebody else has, or takes over, is exchanged for another', async () => {
  drawer.set('london-simulator.host', '{"code":"KXQP","key":"mine"}');
  stranger(`${PREFIX}KXQP`);
  const { room, states } = await open();
  assert.equal(room.joinInfo, null);
  await pass(1500);
  const { code } = room.joinInfo;
  assert.notEqual(code, 'KXQP');
  const { key } = JSON.parse(drawer.get('london-simulator.host'));
  stranger(PREFIX + code, key); // a copy of this very tab, for example
  await pass(1500);
  assert.notEqual(room.joinInfo.code, code);
  assert.deepEqual(states, ['open']);
});

test('without the server the game goes on, and we try to get back to it at growing intervals, or as soon as somebody looks', async () => {
  const { code, room, states } = await open();
  const ann = join(code);
  await pass(300);
  world.internet = false;
  for (const s of [...Socket.open]) s.cut();
  world.dials = [];
  const from = now;
  await pass(100000);
  assert.deepEqual(world.dials.map((t) => Math.round((t - from) / 1000)), [1, 3, 7, 15, 31, 61, 91]);
  assert.deepEqual([states, ann.states], [['open', 'offline'], ['ok']]);
  world.internet = true;
  look(false);
  await pass(100);
  assert.deepEqual([states.at(-1), room.joinInfo.code], ['open', code]);
});

test('whoever cannot get in hears why', async () => {
  const why = async (code, ms) => {
    const guest = join(code);
    await pass(ms - 100);
    assert.equal(guest.refused, null, 'not so fast');
    await pass(200);
    return guest.refused;
  };
  const { code } = await open();
  assert.equal(await why('NONE', 100), 'code');
  stranger(`${PREFIX}NAPS`);
  const early = join('NAPS');
  await pass(3000);
  assert.deepEqual(early.away, [true], 'the host is there, but does not answer');
  assert.equal(await why('NAPS', 45020), 'away');
  world.wifi = false;
  assert.equal(await why(code, 20120), 'apart', 'after the second attempt');
  world.internet = false;
  assert.equal(await why(code, 100), 'offline');
});

test('whoever knocks while the page of the host is asleep gets in as soon as it wakes up', async () => {
  const { code, names } = await open();
  const door = world.broker.pages.get(PREFIX + code);
  const { line } = door;
  door.line = { send() {}, close() {} };
  const ann = join(code);
  await pass(20000);
  assert.deepEqual([ann.away, ann.states, ann.refused], [[true], [], null]);
  door.line = line;
  await pass(2500);
  assert.deepEqual([ann.away, ann.states, names()], [[true, false], ['ok'], ['Host', 'Ann']]);
});

test('when nothing is heard from the host any more, that is said, and after some time the line is given up', async () => {
  const { code, room } = await open();
  const ann = join(code);
  await pass(1000);
  world.silence = true;
  await pass(3500);
  assert.deepEqual(ann.away, [true]);
  world.silence = false;
  await pass(600);
  assert.deepEqual([ann.away, ann.states], [[true, false], ['ok']]);
  world.silence = true;
  await pass(12500);
  assert.deepEqual(ann.states, ['ok', 'retrying']);
  assert.equal(room.players[1].client, null, 'the host has noticed it, too');
  world.silence = false;
  await pass(3000);
  assert.deepEqual([ann.states.at(-1), ann.welcomes, room.players.length], ['ok', 2, 2]);
});

test('a host who reloads the page keeps the code, and everybody finds back; one who does not come back is given up', async () => {
  const { code, room } = await open();
  const ann = join(code);
  await pass(300);
  // The page is gone, without a goodbye.
  const crash = async () => {
    for (const s of [...Socket.open]) s.close();
    for (const p of world.phones) for (const c of p.channels) c.close();
    for (const list of Object.values(events)) list.clear();
    await pass(100000);
  };
  await crash();
  assert.deepEqual(ann.states, ['ok', 'retrying']);
  assert.equal(room.players[1].client, null);
  const again = await open();
  assert.equal(again.code, code);
  await pass(8000);
  assert.deepEqual([ann.states.at(-1), again.names()], ['ok', ['Host', 'Ann']]);
  await crash();
  assert.equal(ann.states.at(-1), 'retrying');
  await pass(100000);
  assert.equal(ann.states.at(-1), 'lost', 'three minutes after the line went dead');
});

test('strangers cannot take all the lines, nor do any harm with nonsense', async () => {
  const { code, names } = await open();
  const ann = join(code);
  await pass(300);
  const say = (from, type, payload) => stranger(from).hear(JSON.stringify({ type, dst: PREFIX + code, payload: { type: 'data', connectionId: 'dc_x', label: 'x', serialization: 'raw', reliable: true, ...payload } }));
  const before = world.phones.length;
  for (let i = 0; i < 30; i++) say(`mute${i}`, 'OFFER', { sdp: { type: 'offer', sdp: `number ${i % 2}` } });
  await pass(100);
  assert.equal(world.phones.length - before, 11, 'twelve lines, and one of them is Ann\'s');
  await pass(16000);
  say('junk', 'OFFER', { sdp: { type: 'offer', sdp: 'nonsense' } });
  say('junk', 'CANDIDATE', { candidate: { candidate: 'nonsense' } });
  await pass(100);
  const bob = join(code, 'Bob');
  await pass(300);
  assert.deepEqual([ann.states, bob.states, names()], [['ok'], ['ok'], ['Host', 'Ann', 'Bob']]);
  // Somebody who gets through, but does not say hello
  let gone = 0;
  peerLine(code)({ up() {}, data() {}, down: () => (gone = now) });
  const from = now;
  await pass(10000);
  assert.ok(gone - from > 8000 && gone - from < 8300, `hung up after ${gone - from} ms`);
});

test('while nobody looks at the page of the host it keeps the time itself, but only if others are playing', async () => {
  const { code, room, host } = await open();
  let ticks = 0;
  room.tick = () => ticks++;
  look(true);
  await pass(1000);
  assert.equal(ticks, 0);
  look(false);
  const ann = join(code);
  await pass(300);
  look(true);
  await pass(1000);
  assert.ok(ticks >= 59 && ticks <= 61, `${ticks} ticks`);
  look(false);
  ticks = 0;
  await pass(1000);
  assert.equal(ticks, 0);
  look(true);
  host.close();
  await pass(1000);
  assert.equal(ticks, 0);
  assert.deepEqual([ann.refused, room.joinInfo, room.playerCount], ['closed', null, 1]);
  assert.equal(world.broker.pages.size, 0);
});
