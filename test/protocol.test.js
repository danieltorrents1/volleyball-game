// What is packed on one side must come out the same on the other, and rubbish must do no harm.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BTN, PART, PART_COUNT } from '../shared/constants.js';
import { WOUND } from '../shared/injury.js';
import { ALSO, FLAG, address, assemble, newer, nextNumber, packInput, packSnapshot, readInput, readSnapshot } from '../shared/protocol.js';
import { WEAPONS } from '../shared/weapons.js';
import { attack, block, dodge, duel, heavy, press } from './duel.js';

const close = (a, b, e, what) => assert.ok(Math.abs(a - b) <= e, `${what}: ${a} and ${b}`);
const more = { tick: 123456, round: 7, phase: 2, clock: 12.345, birds: [{ pid: 9, p: [1, 2, 3], yaw: 1, air: true }] };
const seen = (r) => readSnapshot(packSnapshot(r.sim, more));

test('inputs arrive as they were sent', () => {
  const i = {
    time: 70000, seen: 4000000000, mx: -0.5, mz: 1, buttons: BTN.BLOCK | BTN.HYPE, target: 300, yaw: 3, ax: -0.4, ay: 0.72, guard: -Math.PI / 2,
    gestures: [{ n: 255, kind: 'slash', ax: 0.5, ay: 0.5, bx: -0.5, by: 0.1, yaw: -3 }, { n: 1, kind: 'tap', ax: 0.08, ay: 0.35, yaw: 0 }],
  };
  const o = readInput(packInput(i));
  assert.equal(o.time, 70000 & 0xffff);
  assert.equal(o.seen, i.seen);
  assert.equal(o.buttons, i.buttons);
  assert.equal(o.target, 300);
  for (const k of ['mx', 'mz', 'yaw', 'ax', 'ay']) close(o[k], i[k], 0.011, k);
  close(o.guard, i.guard, 0.014, 'guard');
  assert.deepEqual(o.gestures.map((g) => [g.n, g.kind]), [[255, 'slash'], [1, 'tap']]);
  close(o.gestures[1].ax, 0.08, 0.011, 'where a tap points');
  assert.equal(readInput(packInput({ ...i, guard: null })).guard, null);
});

test('gesture numbers go round and round', () => {
  let n = 0;
  for (let i = 0; i < 600; i++) {
    const next = nextNumber(n);
    assert.ok(next >= 1 && next <= 255 && newer(next, n) && !newer(n || 255, next), `${n} -> ${next}`);
    n = next;
  }
  assert.ok(!newer(5, 5));
});

test('a fight in the middle of everything comes out the same', () => {
  const r = duel({
    a: 'axe', b: 'knife', secs: 0.9,
    setup: (sim, a, b) => {
      b.dress([1, 2, 1, 2]);
      sim.sever(b, PART.FORE_L, [0, 1, 0], [1, 0, 0], a.id, 2);
      a.inj.add(3, false, 20, 0, 0);
      a.inj.add(2, false, 0, 20, 0);
      a.refresh();
      a.earn(1.5);
    },
    A: heavy(0.1, 'chestR'), B: [[0.1, block()]],
  });
  const s = seen(r);
  assert.equal(s.tick, more.tick);
  assert.equal(s.phase, 2);
  close(s.clock, 12.345, 0.001, 'clock');
  assert.equal(s.fighters.length, 2);
  for (const [f, g] of [[r.a, s.fighters[0]], [r.b, s.fighters[1]]]) {
    assert.equal(g.id, f.id);
    assert.equal(g.pid, f.pid);
    assert.equal(g.off, f.off);
    assert.equal(g.w, f.w.id);
    close(g.blood, f.blood, 0.51, 'blood');
    close(g.stamina, f.stamina, 0.51, 'stamina');
    assert.equal(!!(g.flags & FLAG.ALIVE), f.alive);
    assert.equal(!!(g.flags & FLAG.GUARD), f.guard > 0);
    assert.equal(g.wounds, f.inj.wounds);
    assert.equal(g.mended, f.inj.mended);
    assert.equal(g.gush, f.inj.gush);
    for (let i = 0; i < 7; i++) assert.equal(g.doll[i], f.inj.state(i, f.off, f.hurt), `region ${i}`);
    assert.equal(g.hype, f.hype);
    assert.deepEqual(g.kit, f.kit);
    const pos = new Float32Array(33);
    const wp = [0, 0, 0];
    assemble(pos, wp, { root: g.root, rot: g.rot, off: g.off, cut: g.cut, left: !!(g.flags & FLAG.LEFT), wq: g.wq, slide: g.slide });
    for (let i = 0; i < PART_COUNT; i++) {
      const b = f.parts[i];
      close(Math.hypot(pos[i * 3] - b.x, pos[i * 3 + 1] - b.y, pos[i * 3 + 2] - b.z), 0, 0.05, `part ${i}`);
    }
    close(Math.hypot(wp[0] - f.wp[0], wp[1] - f.wp[1], wp[2] - f.wp[2]), 0, 0.12, 'the grip');
  }
  assert.ok(s.fighters[0].wounds & WOUND.TENDON_ARM_R && s.fighters[0].also & ALSO.SLACK && s.fighters[0].also & ALSO.SORE);
  assert.deepEqual(s.birds[0].pid, 9);
});

test('every move that has to be seen coming is in the snapshot', () => {
  const also = (o) => seen(duel(o)).fighters[1].also;
  assert.ok(also({ secs: 0.1, B: dodge(0, 0, 1) }) & ALSO.STEP);
  assert.ok(also({ secs: 0.2, B: dodge(0) }) & ALSO.DUCK);
  assert.ok(also({ secs: 0.2, d: 0.9, B: [[0, press(BTN.GRAB)]] }) & ALSO.BUTT);
  assert.ok(also({ secs: 0.1, d: 0.9 }) & ALSO.FACE);
  assert.ok(!(also({ secs: 0.1, d: 1.7 }) & ALSO.FACE));
  assert.ok(also({ secs: 0.15, B: [[0, attack('legs')]] }) & ALSO.LOW);
  assert.ok(!(also({ secs: 0.15, B: [[0, attack('neckR')]] }) & ALSO.LOW));
  const hurt = (sim, a, b) => {
    b.inj.add(5, false, 0, 30, 0);
    b.refresh();
  };
  const nurse = seen(duel({ secs: 0.8, d: 6, setup: hurt, B: [[0, press(BTN.GRAB)]] })).fighters[1];
  assert.ok(nurse.also & ALSO.AID && nurse.aid > 0.3 && nurse.aid < 0.8);
  const brave = seen(duel({ secs: 0.5, d: 6, setup: (sim, a, b) => b.earn(3), B: [[0, press(BTN.HYPE)]] })).fighters[1];
  assert.ok(brave.also & ALSO.HYPED && brave.hyped > 0.8 && brave.hype === 0);
});

test('every player gets their own copy of the private part', () => {
  const r = duel({ secs: 0.05 });
  const bytes = packSnapshot(r.sim, more);
  const mine = readSnapshot(address(bytes, { gesture: 9, time: 77, held: 300, body: r.b.id }));
  assert.deepEqual([mine.gesture, mine.time, mine.held, mine.body], [9, 77, 255, r.b.id]);
  assert.equal(readSnapshot(bytes).body, -1);
});

test('things lying about and flying arrive too', () => {
  const r = duel({ secs: 0.4, d: 5, a: 'pike', A: [[0, press(BTN.GRAB)], [0.05, (o) => (o.buttons &= ~BTN.GRAB)]] });
  const s = seen(r);
  assert.equal(s.items.length, r.sim.items.length);
  assert.ok(s.items.length === 1 && s.items[0].w === WEAPONS.pike.id && s.items[0].flying);
  const b = r.sim.items[0].body;
  close(Math.hypot(s.items[0].p[0] - b.x, s.items[0].p[1] - b.y, s.items[0].p[2] - b.z), 0, 0.01, 'where');
});

test('rubbish from the network is ignored', () => {
  const good = packInput({ time: 1, seen: 1, mx: 0, mz: 0, buttons: 0, target: -1, yaw: 0, ax: 0, ay: 0, guard: null, gestures: [] });
  for (let n = 0; n < good.length; n++) assert.equal(readInput(good.slice(0, n)), null);
  assert.equal(readInput(new Uint8Array(0)), null);
  let x = 12345;
  for (let k = 0; k < 3000; k++) {
    const bytes = new Uint8Array(k % 70);
    for (let i = 0; i < bytes.length; i++) bytes[i] = (x = (x * 1103515245 + 12345) & 0x7fffffff) >> 16;
    if (bytes.length) bytes[0] = 1;
    const o = readInput(bytes);
    if (o === null) continue;
    for (const v of [o.mx, o.mz, o.yaw, o.ax, o.ay]) assert.ok(Number.isFinite(v));
    assert.ok(o.gestures.length <= 6);
  }
});
