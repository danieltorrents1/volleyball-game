// Weapons on the ground: an arm takes its weapon with it, and whoever wants it back has to bend down for it.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BTN, DT, PART } from '../shared/constants.js';
import { STOOP } from '../shared/fighter.js';
import { packSnapshot, readSnapshot } from '../shared/protocol.js';
import { attack, block, dodge, duel, press, tap } from './duel.js';

const run = (sim, secs) => {
  for (let i = 0; i < Math.round(secs / DT); i++) sim.step();
};
/** B loses the right arm at the shoulder, with whatever it holds. */
const armOff = (part = PART.ARM_R) => (sim, a, b) => {
  const fore = b.parts[PART.FORE_R];
  sim.sever(b, part, [fore.x, fore.y, fore.z], [0.2, 0, 0.6], a.id, 2);
  b.blood = 100;
  b.inj.gush = 0;
};
/** Lays a weapon at (x, z) on the ground. */
const lay = (sim, it, x, z, y = 0.06) => {
  it.body.setPose([x, y, z], [0, 0, 0, 1]);
  it.body.vx = it.body.vy = it.body.vz = it.body.wx = it.body.wy = it.body.wz = 0;
  it.owner = -1;
};
/** Moves B's cut-off arm, and what it holds, so that the weapon lies at (x, z). */
const bring = ({ sim, b }, x, z) => {
  const { body } = sim.items[0];
  const dx = x - body.x;
  const dz = z - body.z;
  for (const o of [body, b.parts[PART.ARM_R], b.parts[PART.FORE_R]]) {
    o.x += dx;
    o.z += dz;
  }
};
/** B has been disarmed; the sword lies `x` metres behind (or, below 0, in front of) them, that is further from A. */
const dropped = (x, d) => (sim, a, b) => {
  b.arm('fists');
  sim.kill(sim.spawn({ pid: 5, p: [0, 0, 9], weapon: 'sword' }), 'cut', -1, 0);
  lay(sim, sim.items[0], d / 2 + x, 0);
  b.empty = sim.time;
};

test('an arm that comes off takes its weapon with it, held fast in the fist, and it stays there', () => {
  for (const part of [PART.ARM_R, PART.FORE_R]) {
    const r = duel({ b: 'bat', d: 6, secs: 3, setup: armOff(part) });
    const [it] = r.sim.items;
    assert.ok(it && it.w.key === 'bat' && !r.b.weapon, 'nobody hands it back');
    const fist = r.b.parts[PART.FORE_R].point([0, -0.17, 0]);
    assert.ok(Math.hypot(fist[0] - it.body.x, fist[1] - it.body.y, fist[2] - it.body.z) < 0.01, 'still in the fist');
    assert.ok(it.body.y < 0.3 && it.body.speed < 0.1, 'on the ground, and quiet');
    const s = readSnapshot(packSnapshot(r.sim, { tick: 1, round: 1, phase: 1, clock: 0, birds: [] }));
    assert.equal(s.items[0].fist, true);
  }
});

test('the other hand can take it out of the dead fist, by bending down', () => {
  const r = duel({ b: 'bat', d: 6, secs: 1.5, setup: armOff() });
  const { sim, b } = r;
  bring(r, b.pelvis.x + 0.5, b.pelvis.z + 0.3);
  press(BTN.GRAB)(b.input);
  run(sim, 0.2);
  assert.ok(b.act?.kind === 'stoop' && !b.weapon);
  let low = 9;
  let t = 0.2;
  while (!b.weapon && t < 2) {
    sim.step();
    t += DT;
    low = Math.min(low, b.pelvis.y, b.parts[PART.HEAD].y);
  }
  assert.equal(b.w.key, 'bat');
  assert.equal(b.hand, -1);
  assert.ok(t > 0.42 && t < 0.56, `it takes ${t} s`);
  assert.ok(low < 0.6, `down to ${low} m`);
  run(sim, 0.8);
  assert.ok(!b.act && b.pelvis.y > 0.85, 'and up again');
});

test('one enemy can take the weapon out of the other\'s cut-off hand', () => {
  const r = duel({ a: 'fists', b: 'axe', d: 6, secs: 1.5, setup: armOff() });
  bring(r, r.a.pelvis.x + 0.6, 0);
  press(BTN.GRAB)(r.a.input);
  run(r.sim, 1);
  assert.equal(r.a.w.key, 'axe');
  // B bends down for it as well, and finds nothing there.
  assert.equal(r.sim.items.length, 0);
});

test('whoever bends down can neither guard nor dodge: a quick cut in answer to it lands', () => {
  // A stands close and sees it coming: 0.28 s to react.
  const reply = (B) => duel({ d: 1.9, secs: 1.5, setup: dropped(-0.5, 1.9), B: [...tap(0.1, BTN.GRAB), ...B], A: [[0.1 + 0.28, attack('chop')]] });
  const greedy = reply([]);
  assert.ok(greedy.saw('stoop', greedy.b) && greedy.b.blood < 95);
  assert.ok(reply([[0.3, block()]]).b.blood < 95, 'too late to guard');
  assert.ok(reply(dodge(0.3, 0, 1)).b.blood < 95, 'too late to step away');
  // But in the first moment one can still think better of it.
  const wise = reply(dodge(0.1 + STOOP.sure * 0.7, 1, 0));
  assert.equal(wise.b.blood, 100);
  assert.ok(!wise.b.weapon);
});

test('a stab in the back of somebody who bends down goes in twice as deep', () => {
  const stab = (B) => duel({ d: 1.8, secs: 1.4, setup: dropped(-0.7, 1.8), B, A: [[0.17, attack('chest')]] });
  const bent = stab(tap(0.1, BTN.GRAB));
  const upright = stab([]);
  assert.ok(bent.saw('back', bent.b) && !upright.saw('back'));
  assert.ok(100 - bent.b.blood > 1.5 * (100 - upright.b.blood), `${bent.b.blood} against ${upright.b.blood}`);
});

test('somebody with the weapon right behind their heels steps back over it; for one further off they turn round', () => {
  const turned = (x) => {
    const r = duel({ d: 4, secs: 0.45, setup: dropped(x, 4), B: tap(0.05, BTN.GRAB) });
    return !r.b.faces(r.a.middle());
  };
  assert.equal(turned(0.4), false);
  assert.equal(turned(1.2), true);
});

test('what lies at hand height is taken at once, without bending', () => {
  const r = duel({ a: 'fists', b: 'sword', d: 6, secs: 0.1, setup: (sim, a, b) => {
    sim.kill(b, 'cut', -1, 0);
    lay(sim, sim.items[0], a.pelvis.x + 0.5, 0, 0.95);
    sim.items[0].body.asleep = true;
    sim.items[0].stuck = true;
  } });
  press(BTN.GRAB)(r.a.input);
  run(r.sim, 0.05);
  assert.equal(r.a.w.key, 'sword');
  assert.ok(!r.a.act);
});

test('a doner that puts the arm back on brings the weapon in its fist along', () => {
  const r = duel({ b: 'bat', d: 6, secs: 1, setup: armOff() });
  assert.ok(!r.b.weapon);
  r.b.regrow();
  assert.ok(r.b.hand === 1 && r.b.w.key === 'bat' && r.sim.items.length === 0);
  // With something else in the other hand by then, it stays on the ground.
  const full = duel({ b: 'bat', d: 6, secs: 1, setup: armOff() });
  full.b.arm('knife');
  full.b.regrow();
  assert.ok(full.b.w.key === 'knife' && full.sim.items.length === 1 && !full.sim.items[0].fist);
});

test('nobody picks anything up by walking over it, except from a pad', () => {
  const r = duel({ a: 'fists', b: 'sword', d: 6, secs: 0.1, setup: (sim, a, b) => {
    sim.kill(b, 'cut', -1, 0);
    lay(sim, sim.items[0], a.pelvis.x + 0.1, 0);
  } });
  run(r.sim, 2);
  assert.ok(!r.a.weapon);
  r.sim.pads[0].w = 2;
  const at = r.sim.ground.place(r.sim.map.pads[0]);
  r.a.shift(at[0] - r.a.pelvis.x, at[1] + 0.92 - r.a.pelvis.y, at[2] - r.a.pelvis.z);
  run(r.sim, 0.3);
  assert.ok(r.a.weapon);
});
