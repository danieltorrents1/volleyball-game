// Fingers: what counts as a cut, a stab, a wind-up, and where on the enemy it lands.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cutLine, level, onScreen, onSheet, stabPoint } from '../client/input/aim.js';
import { Strokes } from '../client/input/strokes.js';

/** Moves a finger along points [x, y, t], with a sample every 8 ms in between. */
function trace(s, points, { lift = true } = {}) {
  let [x, y, t] = points[0];
  s.start(x, y, t);
  for (const [x1, y1, t1] of points.slice(1)) {
    const n = Math.max(1, Math.round((t1 - t) / 8));
    for (let i = 1; i <= n; i++) {
      const k = i / n;
      if (x1 !== x || y1 !== y) s.move(x + (x1 - x) * k, y + (y1 - y) * k, t + (t1 - t) * k);
      s.tick(t + (t1 - t) * k);
    }
    [x, y, t] = [x1, y1, t1];
  }
  if (lift) s.end(x, y, t + 1);
  return s.take();
}

const angle = ({ a, b }) => (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;

test('a swipe is one cut along its line, and it does not wait for the finger to lift', () => {
  const s = new Strokes();
  s.start(500, 200, 0);
  let at = null;
  for (let i = 1; i <= 20 && at === null; i++) {
    s.move(500 - i * 12, 200 + i * 3, i * 8);
    if (s.done.length) at = i * 8;
  }
  assert.ok(at <= 40, `known after ${at} ms`);
  const [g] = s.take();
  assert.equal(g.kind, 'slash');
  assert.ok(Math.abs(angle(g) - 166) < 2, `${angle(g)}`);
  for (let i = 5; i <= 20; i++) s.move(500 - i * 12, 200 + i * 3, i * 8);
  s.end(260, 260, 170);
  assert.deepEqual(s.take(), [], 'the rest of the same swipe is not another one');
});

test('a tap is a stab, also with an unsteady thumb; a short flick is still a cut', () => {
  assert.deepEqual(trace(new Strokes(), [[400, 200, 0], [406, 203, 90]]).map((g) => g.kind), ['tap']);
  assert.deepEqual(trace(new Strokes(), [[400, 200, 0], [430, 205, 60]]).map((g) => g.kind), ['slash']);
});

test('hold winds up; then a swipe or letting go strikes', () => {
  const s = new Strokes();
  s.start(400, 200, 0);
  for (let t = 0; t < 700; t += 16) s.tick(t);
  assert.ok(s.holding);
  for (let i = 1; i <= 6; i++) s.move(400 + i * 14, 200, 700 + i * 8);
  assert.equal(s.take()[0].kind, 'slash');
  assert.ok(!s.holding, 'the blow is on its way');
  const [g] = trace(new Strokes(), [[400, 200, 0], [402, 201, 700]]);
  assert.deepEqual(g, { kind: 'tap', a: [402, 201] });
});

test('there and back again without lifting is two cuts', () => {
  const got = trace(new Strokes(), [[600, 200, 0], [440, 200, 110], [600, 240, 230]]);
  assert.deepEqual(got.map((g) => g.kind), ['slash', 'slash']);
  assert.ok(Math.abs(Math.abs(angle(got[0])) - 180) < 3 && Math.abs(angle(got[1]) - 14) < 8, got.map(angle).join());
});

test('a curved swipe goes the way it ended up going, and a finger that rests after a cut winds up again', () => {
  const [g] = trace(new Strokes(), [[600, 200, 0], [590, 215, 40], [500, 215, 100]]);
  assert.ok(Math.abs(Math.abs(angle(g)) - 180) < 32, `${angle(g)}`);
  const s = new Strokes();
  trace(s, [[600, 200, 0], [480, 200, 90], [480, 200, 400]], { lift: false });
  assert.ok(s.holding);
});

test('a slow swipe with few samples is one cut, and lifting a finger that merely lingered is nothing', () => {
  const s = new Strokes();
  s.start(394, 106, 1);
  for (const [x, t] of [[382, 135], [370, 197], [357, 255], [345, 304], [333, 351], [321, 403], [309, 479]]) {
    s.move(x, 106, t);
    for (let i = 0; i < 4; i++) s.tick(t + i * 12);
  }
  s.end(309, 106, 542);
  assert.deepEqual(s.take().map((g) => g.kind), ['slash']);
  assert.deepEqual(trace(new Strokes(), [[600, 200, 0], [480, 200, 90], [480, 200, 420]]).map((g) => g.kind), ['slash'], 'lingering');
  assert.deepEqual(trace(new Strokes(), [[600, 200, 0], [480, 200, 90], [480, 200, 900]]).map((g) => g.kind), ['slash', 'tap'], 'but a real second wind-up counts');
});

test('on a phone that only draws ten pictures a second, a swipe is still a cut and a rest is still a rest', () => {
  const s = new Strokes({ beat: 100 });
  s.start(300, 200, 0);
  for (let i = 1; i <= 6; i++) s.move(300 + i * 30, 200, i * 105);
  s.end(480, 200, 640);
  assert.deepEqual(s.take().map((g) => g.kind), ['slash']);
  const r = new Strokes({ beat: 100 });
  r.start(300, 200, 0);
  r.move(330, 200, 800);
  assert.deepEqual(r.take(), [], 'a finger that has wound up and sets off slowly');
  r.move(390, 200, 900);
  assert.deepEqual(r.take().map((g) => g.kind), ['slash']);
});

test('a slow but deliberate swipe out of a wind-up is a cut, not a stab; the creep of a resting thumb is nothing', () => {
  assert.deepEqual(trace(new Strokes(), [[500, 200, 0], [503, 201, 700], [410, 200, 1150]]).map((g) => g.kind), ['slash']);
  const got = trace(new Strokes(), [[500, 200, 0], [512, 206, 900]]);
  assert.deepEqual(got.map((g) => g.kind), ['tap']);
});

const cam = (() => {
  // Looking level along +z from 3 m away.
  return { p: [0, 1, -3], right: [-1, 0, 0], up: [0, 1, 0], forward: [0, 0, 1], tan: Math.tan((25 * Math.PI) / 180) };
})();
const size = { w: 844, h: 390 };

test('screen and sheet agree with each other, also when the camera looks down', () => {
  const tilt = 0.2;
  const tilted = { ...cam, p: [0, 1.8, -3], up: [0, Math.cos(tilt), Math.sin(tilt)], forward: [0, -Math.sin(tilt), Math.cos(tilt)] };
  for (const c of [cam, tilted]) {
    for (const [x, y] of [[0, 0], [0.4, 0.55], [-0.3, -0.7]]) {
      const { r } = level(0);
      const [px, py] = onScreen([r[0] * x, 0.95 + y, 0], c, size);
      const got = onSheet(px, py, c, size, 0, [0, 0.95, 0]);
      assert.ok(Math.hypot(got[0] - x, got[1] - y) < 1e-6, `${got} for ${x},${y}`);
    }
  }
  const [px] = onScreen([-0.4, 1, 0], cam, size);
  assert.ok(px > 422, 'their left arm is on our right');
});

test('cuts keep their height and angle, and those that miss are brought back to the body', () => {
  const near = (v, w) => assert.ok(Math.abs(v - w) < 0.02, `${v} is not ${w}`);
  let c = cutLine([0.5, 0.2], [-0.3, 0.2]);
  near(c.ay, 0.2);
  near(c.by, 0.2);
  assert.ok(c.ax > 0.4 && c.bx < -0.4);
  c = cutLine([1.4, 0.2], [0.9, 0.2]); // in the empty air on the right
  near((c.ax + c.bx) / 2, 0);
  c = cutLine([0.4, 1.8], [-0.4, 1.8]); // over their head
  assert.ok(c.ay <= 0.75 && c.ay > 0.6, `${c.ay}`);
  c = cutLine([0.4, 0.62], [-0.4, 0.5]); // nearly the throat
  near((c.ay + c.by) / 2, 0.555);
  c = cutLine([0.8, 0.9], [0.8, -0.3]); // straight down beside them
  assert.ok(Math.abs(c.ax) <= 0.25 && c.ay > c.by);
  c = cutLine([-0.6, 0.8], [0.6, -0.4]); // from the shoulder to the hip
  near((c.by - c.ay) / (c.bx - c.ax), -1);
  c = cutLine([0.5, -0.9], [-0.5, -0.9]);
  assert.ok(c.ay >= -0.36, 'not into the floor');
});

test('a tap beside them hits them, a tap far away does not', () => {
  assert.deepEqual(stabPoint([0.5, 0.1]), [0.24, 0.1]);
  assert.deepEqual(stabPoint([1.5, 0.1]), [1.5, 0.1]);
});

// ---------------------------------------------------------------- other browsers

/** Controls out in the streets with the mouse caught, on a stage that is no browser. say(type, event) is what the browser would tell them. */
async function streets(lock) {
  const old = [globalThis.document, globalThis.addEventListener];
  const heard = new Map();
  const listen = (type, f) => heard.set(type, [...(heard.get(type) || []), f]);
  const node = { addEventListener: listen, setPointerCapture() {}, classList: { toggle() {} }, dataset: {}, requestPointerLock: () => lock(node) };
  globalThis.document = { addEventListener: listen, exitPointerLock() {}, pointerLockElement: null };
  globalThis.addEventListener = listen;
  const { Controls } = await import('../client/input/controls.js');
  const c = new Controls(node, { place: (x, y) => [x, y], options: {} });
  c.active = true;
  c.set({ town: true, walking: true, armed: false });
  const say = (type, e = {}) => (heard.get(type) || []).forEach((f) => f({ type, pointerType: 'mouse', button: -1, buttons: 0, movementX: 0, movementY: 0, clientX: 400, clientY: 200, target: {}, timeStamp: 1, preventDefault() {}, ...e }));
  return { c, node, say, end: () => ([globalThis.document, globalThis.addEventListener] = old) };
}

test('one can look round while walking, and quickly, whatever the browser says about the parts of a movement', async () => {
  const { c, node, say, end } = await streets(() => Promise.resolve());
  try {
    document.pointerLockElement = node;
    const flick = Array.from({ length: 10 }, () => [60, 0]);
    const quick = (parts) => {
      c.poll(20);
      say('pointermove', { movementX: 600, getCoalescedEvents: () => parts.map(([movementX, movementY]) => ({ movementX, movementY, clientX: 0, clientY: 0, timeStamp: 1 })) });
      return Math.round(c.poll(40).look[0] * 1000);
    };
    for (const key of [false, true]) {
      if (key) say('keydown', { code: 'KeyW' });
      assert.equal(quick(flick), -1320, 'most of half a turn in one slow picture');
      assert.equal(quick(flick.map(() => [0, 0])), -1320, 'also in Firefox');
      assert.equal(quick([[5, 0], [590, 0], [5, 0]]), -22, 'but a leap no hand makes is none');
    }
    const turned = (parts) => {
      c.poll(20);
      say('pointermove', { movementX: 30, movementY: -8, getCoalescedEvents: () => parts.map(([movementX, movementY]) => ({ movementX, movementY, clientX: 0, clientY: 0, timeStamp: 1 })) });
      const { look, move } = c.poll(40);
      assert.ok(move[1] > 0.9, 'and one walks on');
      return look.map((v) => Math.round(v * 1e4) / 1e4);
    };
    const right = turned([]);
    assert.ok(right[0] < -0.05 && right[1] > 0.01, 'to the right and up');
    assert.deepEqual(turned([[10, -2], [20, -6]]), right, 'told part by part');
    assert.deepEqual(turned([[0, 0], [0, 0], [0, 0]]), right, 'the parts say nothing (Firefox)');
    assert.deepEqual(turned([[412, 208], [430, 200]]), right, 'the parts say where it is, not how far it went (Firefox)');
  } finally {
    end();
  }
});

test('where the browser refuses to catch the mouse, a click strikes all the same, also where it promises nothing', async () => {
  for (const promises of [true, false]) {
    const { c, say, end } = await streets(() => {
      if (promises) return Promise.reject(new Error('no'));
      queueMicrotask(() => say('pointerlockerror'));
      return undefined;
    });
    try {
      c.set({ town: true, walking: false, armed: true });
      for (let i = 0; i < 3; i++) {
        c.poll(20 + i * 40);
        say('pointerdown', { button: 0, buttons: 1, timeStamp: 20 + i * 40 });
        await new Promise((go) => setImmediate(go));
        say('pointerup', { button: 0, buttons: 0, timeStamp: 40 + i * 40 });
        const { strokes } = c.poll(40 + i * 40);
        assert.equal(strokes.length > 0, i === 2, `click ${i + 1}: the first two only ask for the mouse`);
      }
    } finally {
      end();
    }
  }
});

test('just after Esc no browser catches the mouse again: that is no refusal for good, and a click a moment later has it back', async () => {
  let may = true;
  let t = performance.now();
  performance.now = () => t;
  const { c, say, end } = await streets((node) => {
    if (!may) return Promise.reject(new Error('too soon'));
    document.pointerLockElement = node;
    say('pointerlockchange');
    return Promise.resolve();
  });
  const click = async () => {
    say('pointerdown', { button: 0, buttons: 1, timeStamp: t });
    await new Promise((go) => setImmediate(go));
    say('pointerup', { button: 0, buttons: 0, timeStamp: t + 20 });
    return c.poll((t += 40)).strokes.length;
  };
  try {
    assert.equal(await click(), 0);
    assert.ok(c.captured, 'the first click catches it');
    document.pointerLockElement = null; // Esc
    may = false;
    say('pointerlockchange');
    c.active = false;
    c.active = true;
    for (let i = 0; i < 5; i++) assert.equal(await click(), 0, 'nobody draws a weapon by asking for the mouse');
    t += 1500;
    may = true;
    assert.equal(await click(), 0);
    assert.ok(c.captured, 'and has it back');
  } finally {
    delete performance.now;
    end();
  }
});

test('on a phone a tap beside an open board shuts it, on either side; the thumb that walks does not', async () => {
  const { c, say, end } = await streets(() => Promise.resolve());
  try {
    c.layout(size, {});
    let t = 100;
    const finger = (x, y, { by = 0, ms = 80 } = {}) => {
      say('pointerdown', { pointerType: 'touch', pointerId: 7, clientX: x, clientY: y, timeStamp: t });
      if (by !== 0) say('pointermove', { pointerType: 'touch', pointerId: 7, clientX: x, clientY: y - by, timeStamp: t + ms / 2 });
      say('pointerup', { pointerType: 'touch', pointerId: 7, clientX: x, clientY: y - by, timeStamp: (t += ms) });
      return [...c.poll(t).asks];
    };
    const [left, right] = [[size.w * 0.2, size.h * 0.4], [size.w * 0.55, size.h * 0.3]];
    assert.deepEqual(finger(...left), [], 'nothing is open: nothing to shut');
    c.lend(true);
    assert.deepEqual(finger(...left), ['shut']);
    assert.deepEqual(finger(...right), ['shut']);
    assert.deepEqual(finger(...left, { by: 40, ms: 200 }), [], 'a step is no tap');
    assert.deepEqual(finger(...left, { ms: 700 }), [], 'and neither is a thumb that rests there');
    c.lend(false);
    assert.deepEqual(finger(...left), []);
  } finally {
    end();
  }
});
