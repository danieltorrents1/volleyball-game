// The line between the page and the room in it: how late things come, what gets lost, and that a fight over it still works.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DT, PHASE } from '../shared/constants.js';
import { Room } from '../shared/room.js';
import { LINES, Line, readLine } from '../client/net/line.js';
import { Session } from '../client/net/session.js';

const STEP = DT * 1000;
const FRAME = 1000 / 75; // a screen that does not keep step with the room

/** Stands in for the room: at every step it sends one snapshot and one piece of news, and it notes what it hears and when. */
function standIn() {
  return {
    n: 0,
    heard: [],
    connect(link) { return (this.link = link); },
    receive(_, data) { this.heard.push([data, this.clock()]); },
    tick() {
      this.link.send(new Uint8Array([this.n & 255, this.n >> 8]));
      this.link.send(String(this.n++));
    },
  };
}

/** Plays for a while over such a line and says a word a frame. Returns what each side got: [number, when]. */
function talk(how, frames = 1200) {
  const room = standIn();
  const got = { news: [], shots: [], room: room.heard };
  const line = new Line(room, (data, at) => (typeof data === 'string' ? got.news : got.shots).push([typeof data === 'string' ? Number(data) : data[0] + data[1] * 256, at]), how, 0);
  line.play(0); // from now on it is a line
  for (let i = 0; i < frames; i++) {
    line.send(`${i}`);
    line.play(FRAME);
  }
  return got;
}
const inOrder = (list) => list.every(([n], i) => Number(n) === i);

test('what stands in the address', () => {
  assert.deepEqual(readLine('80'), { ms: 80, jitter: 0, loss: 0, rate: 60 });
  assert.deepEqual(readLine('80,30,2'), { ms: 80, jitter: 30, loss: 2, rate: 60 });
  assert.deepEqual(readLine(' 80, 30 ,2,20'), { ms: 80, jitter: 30, loss: 2, rate: 20 });
  assert.equal(readLine('far'), LINES.far);
  for (const text of [null, undefined, '', 'fast', '-1', '80,,2', '80,30,100', '1e9', 'toString']) assert.equal(readLine(text), null, String(text));
});

test('without a delay everything arrives at once, and in order', () => {
  const got = talk(LINES.off);
  assert.ok(got.shots.length > 900 && inOrder(got.shots) && inOrder(got.news) && inOrder(got.room));
  assert.ok(got.shots.every(([n, at]) => Math.abs(at - n * STEP) < 1e-6));
  assert.ok(got.room.every(([n, at]) => at - n * FRAME < STEP + 0.01), 'by the next step of the room');
});

test('a delay is shared by both ways, and nothing but snapshots gets lost', () => {
  const how = { ms: 120, jitter: 40, loss: 5, rate: 60 };
  const got = talk(how);
  const late = (list, every) => list.map(([n, at]) => at - n * every);
  for (const [list, every, more] of [[got.shots, STEP, 0], [got.news, STEP, 0], [got.room, FRAME, STEP + 0.01]]) {
    const all = late(list, every);
    assert.ok(Math.min(...all) >= 60 - 1e-6 && Math.max(...all) <= 100 + more, `${Math.min(...all)} to ${Math.max(...all)}`);
  }
  assert.ok(inOrder(got.news) && inOrder(got.room), 'news and wishes all arrive, one after the other');
  assert.ok(!got.shots.every(([n], i) => !i || n > got.shots[i - 1][0]), 'snapshots overtake each other');
  const lost = 1 - got.shots.length / got.news.length;
  assert.ok(lost > 0.03 && lost < 0.07, `${lost} lost`);
  assert.deepEqual(talk(how), got, 'the same packets have the same luck');
});

test('with half the rate every other step is worth a snapshot', () => {
  const got = talk({ ...LINES.off, rate: 30 });
  assert.ok(Math.abs(got.shots.length * 2 - got.news.length) <= 1);
  assert.ok(got.shots.every(([n], i) => !i || n - got.shots[i - 1][0] === 2));
});

test('time stands still, at both ends and under way, unless somebody plays', () => {
  const room = standIn();
  const got = [];
  const line = new Line(room, (data) => got.push(data), { ms: 200, jitter: 0, loss: 0, rate: 60 }, 5000);
  line.send('hello');
  assert.deepEqual(room.heard, [['hello', 5000]], 'before anybody plays there is no way to go');
  line.play(50);
  line.send('later');
  const [n, now] = [room.n, line.now];
  assert.deepEqual([got.length, room.heard.length, line.now, room.n], [0, 1, now, n]);
  line.play(120);
  assert.equal(room.heard.length, 2);
  assert.ok(got.length > 0);
});

/** One person against a bot over such a line. Every half a second they step up and slash. Returns what they have seen. */
function fight(how) {
  const room = new Room();
  const seen = { news: 0, times: [], swings: 0, hits: 0, phases: new Set() };
  const s = new Session({ room, look: { name: 'Zara' }, how, hooks: { room: () => seen.news++ } });
  s.say('settings', { mode: 'last', map: 'shop', arms: 'blades' });
  s.say('bot', { level: 0 });
  s.say('start');
  for (let i = 0; i < 60 * 20; i++) {
    s.play(STEP);
    if (!s.room) continue;
    const view = s.timeline.frame(s.now, DT);
    seen.phases.add(view.phase);
    if (view.phase === PHASE.FIGHT) seen.times.push(view.t);
    for (const e of s.timeline.news) {
      if (e.k === 'swing' && s.timeline.who(e.f)?.id === s.id) seen.swings++;
      if (e.k === 'hit') seen.hits++;
    }
    const me = view.fighters.find((f) => f.pid === s.id);
    const foe = view.fighters.find((f) => f.pid !== s.id);
    if (!me || !foe) continue;
    const yaw = Math.atan2(foe.pos[6] - me.pos[6], foe.pos[8] - me.pos[8]);
    const far = Math.hypot(foe.pos[6] - me.pos[6], foe.pos[8] - me.pos[8]) > 1.2;
    const slash = i % 30 === 0 ? [{ kind: 'slash', yaw, ax: -0.3, ay: 0, bx: 0.3, by: 0, charge: 0 }] : [];
    s.steer({ mx: far ? Math.sin(yaw) : 0, mz: far ? Math.cos(yaw) : 0, buttons: 0, target: foe.id, yaw, ax: 0, ay: 0, guard: null, gestures: slash });
  }
  return seen;
}

test('a fight goes the same way over a bad line, only later: every blow arrives, and time runs evenly', () => {
  for (const how of [LINES.off, LINES.far, { ms: 120, jitter: 40, loss: 3, rate: 60 }]) {
    const seen = fight(how);
    const name = JSON.stringify(how);
    assert.ok(seen.phases.has(PHASE.FIGHT) && seen.news > 1, name);
    assert.ok(seen.hits > 0, `${name}: nobody was hit`);
    assert.ok(seen.swings >= 5, `${name}: only ${seen.swings} blows`);
    const steps = seen.times.slice(1).map((t, i) => t - seen.times[i]).filter((d) => d >= 0); // a new round starts again
    const even = steps.filter((d) => d > DT * 0.5 && d < DT * 1.5).length / steps.length;
    assert.ok(even > 0.9, `${name}: only ${even} of the frames came evenly`);
  }
});
