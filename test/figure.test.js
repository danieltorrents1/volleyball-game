// Whole people out of the simulation's stiff parts (shared/figure.js), checked frame by frame: hands hold what they
// hold, joints bend the way joints do, feet stand still, nothing jumps.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PART } from '../shared/constants.js';
import { BONES, WRIST, figure, newFigure } from '../shared/figure.js';
import { GRIPS } from '../shared/grip.js';
import { SKELETON } from '../shared/skeleton.js';
import { WEAPON_LIST } from '../shared/weapons.js';
import { MOVES_OF, scene } from '../tools/figure-scenes.js';

const DEG = 180 / Math.PI;
const AT = Object.fromEntries(SKELETON.map((b, i) => [b.name, i * 12]));

/** Plays one scene and calls see(out, was, fighter as seen, state, scene) for every frame. */
function play(weapon, move, see) {
  const s = scene(weapon, move);
  const state = newFigure();
  const was = new Float64Array(BONES * 12);
  const out = new Float64Array(BONES * 12);
  for (let n = 0; s.t < s.to; n++) {
    const f = s.step().fighters[0];
    figure(f, out, state, 1 / 60, s.sim.ground);
    see(out, n > 0 ? was : null, f, state, s);
    was.set(out);
  }
}
const everything = (see) => {
  for (const { key } of WEAPON_LIST) for (const move of MOVES_OF(key)) play(key, move, (...x) => see(`${key} ${move}`, move, ...x));
};
const point = (out, name) => [out[AT[name] + 9], out[AT[name] + 10], out[AT[name] + 11]];
const minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const size = (a) => Math.sqrt(dot(a, a));
const angle = (a, b) => Math.acos(Math.max(-1, Math.min(1, dot(a, b) / size(a) / size(b)))) * DEG;
/** v seen from the weapon. */
function seen(q, v) {
  const [x, y, z, w] = [-q[0], -q[1], -q[2], q[3]];
  const t = [2 * (y * v[2] - z * v[1]), 2 * (z * v[0] - x * v[2]), 2 * (x * v[1] - y * v[0])];
  return [v[0] + w * t[0] + y * t[2] - z * t[1], v[1] + w * t[1] + z * t[0] - x * t[2], v[2] + w * t[2] + x * t[1] - y * t[0]];
}

test('every number is a number, and the same fight looks the same twice', () => {
  for (const move of ['cutR', 'throw', 'fall', 'noArm']) {
    const runs = [[], []];
    for (const run of runs) play('sword', move, (out, was, f, state) => run.push(...out, ...state.face));
    assert.ok(runs[0].every(Number.isFinite), move);
    assert.deepEqual(runs[0], runs[1], move);
  }
});

test('fingers lie on the handle: neither in it nor off it', () => {
  let frames = 0;
  let off = 0;
  everything((name, move, out, was, f, state, s) => {
    // Handles that run along the weapon; pistol grips are looked at in tools/figure.html. In a throw the weapon turns
    // over in the hand from one frame to the next, there is nothing to measure.
    const grip = f.w > 0 ? GRIPS[WEAPON_LIST[f.w].key][0] : null;
    if (!grip || grip.a[2] !== 1 || f.hand <= 0 || f.down || move === 'throw') return;
    const joints = ['RightMiddle1', 'RightMiddle2', 'RightMiddle3'].map((n) => seen(f.wq, minus(point(out, n), f.wp)));
    let near = 1;
    for (let i = 0; i < 2; i++) {
      for (let k = 0; k <= 1; k += 0.05) {
        const x = joints[i][0] + (joints[i + 1][0] - joints[i][0]) * k;
        const y = joints[i][1] + (joints[i + 1][1] - joints[i][1]) * k;
        near = Math.min(near, Math.hypot(x - grip.at[0], y - grip.at[1]));
      }
    }
    const gap = near - grip.r - 0.0095; // that is how thick a middle finger is, from its bone to the skin
    frames++;
    if (Math.abs(gap) > 0.005) off++;
    assert.ok(Math.abs(gap) < 0.03, `${name} at ${s.t.toFixed(2)} s: ${(gap * 1000).toFixed(1)} mm`);
  });
  assert.ok(off < frames * 0.01, `${off} of ${frames} frames`);
});

test('wrists, elbows and knees only bend the way they can, and no limb grows', () => {
  const long = (a, b) => size(minus(SKELETON[AT[a] / 12].rest, SKELETON[AT[b] / 12].rest));
  const limbs = ['Right', 'Left'].flatMap((side) => [
    [`${side}UpperArm`, `${side}LowerArm`, `${side}Hand`], [`${side}UpperLeg`, `${side}LowerLeg`, `${side}Foot`],
  ]);
  everything((name, move, out, was, f, state, s) => {
    const when = `${name} at ${s.t.toFixed(2)} s`;
    if (move !== 'throw') {
      for (const k of [0, 4]) {
        assert.ok(Math.abs(state.told[k]) < WRIST.flex + 0.35, `${when}: wrist bent by ${Math.round(state.told[k] * DEG)} degrees`);
        assert.ok(Math.abs(state.told[k + 1]) < WRIST.little + 0.35, `${when}: wrist ${Math.round(state.told[k + 1] * DEG)} degrees to the side`);
      }
    }
    if (f.off || f.down) return;
    for (const [a, b, c] of limbs) {
      const [A, B, C] = [point(out, a), point(out, b), point(out, c)];
      assert.ok(Math.abs(size(minus(B, A)) - long(b, a)) < 0.002 && Math.abs(size(minus(C, B)) - long(c, b)) < 0.03, `${when}: ${b} does not meet its neighbours`);
      if (b.endsWith('Leg')) {
        // A knee is in front of the line from hip to ankle.
        const front = [out[AT[a] + 2], out[AT[a] + 5], out[AT[a] + 8]];
        assert.ok(dot(minus(B, A), front) >= dot(minus(C, A), front) * 0.5 - 0.02, `${when}: ${b} bends backwards`);
      }
    }
  });
});

test('whoever stands and fights has their feet on the ground, and there they stay', () => {
  const STAND = new Set(['stand', 'block', 'blockR', 'blockHigh', 'blockL', 'blockLow', 'cutR', 'cutL', 'chop', 'upper', 'stab', 'heavy', 'aim']);
  let slid = 0;
  let frames = 0;
  everything((name, move, out, was, f, state, s) => {
    if (!STAND.has(move)) return;
    [['Right', 0], ['Left', 1]].forEach(([side, k]) => {
      const foot = s.A.feet[k];
      foot.stood = foot.t >= 1 && foot.p ? (foot.stood || 0) + 1 : 0; // frames since the simulation put it down
      const p = point(out, `${side}Foot`);
      if (foot.stood < 5 || !was) return;
      assert.ok(p[1] - s.A.ground.y > 0.055, `${name} at ${s.t.toFixed(2)} s: ${side} foot in the ground`);
      const q = point(was, `${side}Foot`);
      frames++;
      if (Math.hypot(p[0] - q[0], p[2] - q[2]) > 0.005) slid++;
    });
  });
  assert.ok(slid < frames * 0.005, `${slid} of ${frames} frames`);
});

test('nothing jumps from one frame to the next', () => {
  let fast = 0;
  let turns = 0;
  everything((name, move, out, was, f, state, s) => {
    if (!was || f.down || f.stun) return;
    for (const { name: bone } of SKELETON) {
      let trace = 0;
      for (let i = 0; i < 9; i++) trace += out[AT[bone] + i] * was[AT[bone] + i];
      const a = Math.acos(Math.max(-1, Math.min(1, (trace - 1) / 2))) * DEG;
      turns++;
      if (a > 40) fast++;
      assert.ok(a < 75, `${name} at ${s.t.toFixed(2)} s: ${bone} turns by ${Math.round(a)} degrees`);
    }
  });
  assert.ok(fast < turns * 0.001, `${fast} of ${turns} are over 40 degrees`);
});

test('a hand that has come off keeps the shape it had', () => {
  let before = null;
  play('fists', 'noArm', (out, was, f) => {
    const p = minus(point(out, 'RightMiddle3'), point(out, 'RightHand'));
    if (f.off & (1 << PART.FORE_R)) assert.ok(Math.abs(size(p) - before) < 0.004);
    else before = size(p);
  });
});

test('it takes a small part of a frame', () => {
  const s = scene('axe', 'cutR');
  const f = s.step().fighters[0];
  const state = newFigure();
  const out = new Float64Array(BONES * 12);
  let best = 1e9;
  for (let n = 0; n < 20; n++) {
    const t = performance.now();
    for (let i = 0; i < 100; i++) figure(f, out, state, 1 / 60, s.sim.ground);
    best = Math.min(best, (performance.now() - t) / 100);
  }
  assert.ok(best < 0.1, `${best.toFixed(3)} ms per person`);
});
