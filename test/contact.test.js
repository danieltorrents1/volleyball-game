// The moment of contact (shared/contact.js, shared/fall.js): the scenes of tools/contact.mjs seen through the page's own Timeline, frame by frame.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Timeline } from '../client/net/timeline.js';
import { HAND, PART, PART_COUNT, PHASE } from '../shared/constants.js';
import { contact, newContact } from '../shared/contact.js';
import { WOUND } from '../shared/injury.js';
import { Bot } from '../shared/bots.js';
import { noInput } from '../shared/fighter.js';
import { FAR } from '../shared/landing.js';
import { packSnapshot, readSnapshot } from '../shared/protocol.js';
import { fk, onPart } from '../shared/rig.js';
import { Sim } from '../shared/sim.js';
import { SKIN, airTo } from '../shared/touch.js';
import { WEAPON_LIST } from '../shared/weapons.js';
import { BRUISE, HOLE, LINE, STUMP, lookOf, newLook, worldOf } from '../shared/wounds.js';
import { SCENES, perform, rehearse, sceneOf } from '../tools/contact.mjs';

const STEP = 1000 / 60;
const DEG = 180 / Math.PI;
const LAG = 50; // milliseconds that the page shows things late
const { HEAD, CHEST, PELVIS, FORE_R, FORE_L } = PART;
const CAST = [{ pid: 1, name: 'A', color: 0, hat: 0, skin: 0, team: -1 }, { pid: 2, name: 'B', color: 1, hat: 1, skin: 0, team: -1 }];
const wire = (e) => JSON.parse(JSON.stringify(e));
const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const at = (pos, i) => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];
const forwards = (q) => [2 * (q[0] * q[2] + q[1] * q[3]), 2 * (q[1] * q[2] - q[0] * q[3]), 1 - 2 * (q[0] * q[0] + q[1] * q[1])];
const turned = (a, b, i) => 2 * DEG * Math.acos(Math.min(1, Math.abs([0, 1, 2, 3].reduce((s, k) => s + a[i * 4 + k] * b[i * 4 + k], 0))));

/** Where they really are: the parts of the simulation, as contact.js has got them. */
function truthOf(p) {
  const pos = new Float64Array(PART_COUNT * 3);
  for (let k = 0; k < 3; k++) pos[PELVIS * 3 + k] = p.now.root[k];
  fk(pos, p.now.rot, 0);
  return { pos, rot: p.now.rot, wp: p.now.wp, wq: p.now.wq };
}

/** Plays a scene of the bench and calls see(ms since the blow, { a, b }, { a, b } of contact.js, view, sim's B, what happens in this frame). */
const TAPES = new Map();
function watch(key, see, until = 1.4) {
  if (!TAPES.has(key)) {
    const told = rehearse(sceneOf(key));
    const steps = [];
    perform(sceneOf(key), ({ i, sim, B, events }) => {
      steps.push({ bytes: packSnapshot(sim, { tick: i + 1, round: 0, phase: 2, clock: 0, birds: [] }), events: events.map(wire), y: B.pelvis.y, v: Math.max(...B.parts.map((b) => Math.hypot(b.vx, b.vy, b.vz))) });
      return i >= told.zero + 150;
    });
    TAPES.set(key, { told, steps });
  }
  const { told, steps } = TAPES.get(key);
  const line = new Timeline();
  line.setRoom({ players: CAST, serial: 0, map: 'shop', arms: 'fists', fedsStart: null }, -1);
  let next = 0;
  for (let i = Math.max(0, told.zero - 40); i <= Math.min(steps.length - 1, told.zero + until * 60); i++) {
    const now = (i + 1) * STEP + LAG;
    while (next < steps.length && (next + 1) * STEP <= now + 0.01) {
      const s = steps[next++];
      line.add(readSnapshot(s.bytes), next * STEP);
      line.tell(next, s.events);
    }
    line.delay = LAG;
    const view = line.frame(now, 1 / 60);
    const [a, b] = [told.a, told.b].map((id) => view.fighters.find((f) => f.id === id));
    const [pa, pb] = [told.a, told.b].map((id) => line.contact.people.find((p) => p.id === id));
    see((i - told.zero) * STEP, { a, b }, { a: pa, b: pb }, view, steps[i], line.news);
  }
}

/** The nearest that two lines come to each other, by trying: a test should not use the sums that it tests. */
function apart(a0, a1, b0, b1) {
  let best = 9;
  for (let i = 0; i <= 60; i++) {
    const p = a0.map((v, k) => v + ((a1[k] - v) * i) / 60);
    const l = b1.map((v, k) => v - b0[k]);
    const t = Math.max(0, Math.min(1, l.reduce((s, v, k) => s + v * (p[k] - b0[k]), 0) / (l[0] ** 2 + l[1] ** 2 + l[2] ** 2)));
    best = Math.min(best, far(p, b0.map((v, k) => v + l[k] * t)));
  }
  return best;
}
/** How deep the weapon stands in part i as it is drawn (metres; less than nothing: that much air). */
function depth(f, g, i, thick) {
  const w = WEAPON_LIST[f.w];
  const z = forwards(f.wq);
  const on = (s) => f.wp.map((v, k) => v + z[k] * s);
  const [from, to, wide, deep] = SKIN[i];
  return Math.min(wide, deep) + thick - apart(on(Math.max(0, w.edge[0])), on(w.tip), onPart(g.pos, g.rot, i, [0, from, 0], [0, 0, 0]), onPart(g.pos, g.rot, i, [0, to, 0], [0, 0, 0]));
}

const ALL = ['knife-belly', 'knife-back', 'knife-thigh', 'sword-chest', 'sword-forearm', 'sword-thrust', 'bat-head', 'bat-forearm', 'bat-ribs', 'bat-knee', 'axe-shoulder', 'axe-arm', 'brolly-wrist', 'railing-belly', 'zombie-thigh', 'jab', 'cross', 'hook-ribs', 'uppercut', 'headbutt', 'block', 'parry', 'pistol-shoulder', 'shotgun-belly', 'dropkick'];

test('whatever can be aimed at is drawn where it can be hit: 12 cm at most, trunk and head', () => {
  const worst = [0, 0, 0, 0];
  for (const key of ALL) {
    watch(key, (ms, who, p) => {
      for (const n of ['a', 'b']) {
        const real = truthOf(p[n]);
        for (const i of [HEAD, CHEST, PELVIS]) {
          const d = far(at(who[n].pos, i), at(real.pos, i));
          if (d > worst[0]) worst.splice(0, 2, d, `${key} ${n} part ${i} at ${ms.toFixed(0)} ms`);
        }
      }
    });
  }
  assert.ok(worst[0] <= FAR * 1.35, `${(worst[0] * 100).toFixed(1)} cm: ${worst[1]}`);
});

test('nor is a trunk turned further than 25 degrees from where it is, whoever strikes and whoever is struck', () => {
  let most = 0;
  let where = '';
  for (const key of ALL) {
    watch(key, (ms, who, p) => {
      for (const n of ['a', 'b']) for (const i of [CHEST, PELVIS]) {
        if (who[n].down) continue;
        const d = turned(who[n].rot, truthOf(p[n]).rot, i);
        if (d > most) [most, where] = [d, `${key} ${n} part ${i} at ${ms.toFixed(0)} ms`];
      }
    });
  }
  assert.ok(most <= 25.5, `${most.toFixed(1)} degrees: ${where}`);
});

test('wood stops at the surface: never more than 2 cm of it in the part it hits', () => {
  for (const [key, thick] of [['bat-head', 0.034], ['bat-forearm', 0.034], ['bat-ribs', 0.034], ['bat-knee', 0.034], ['brolly-wrist', 0.02]]) {
    let most = -9;
    watch(key, (ms, { a, b }, p) => {
      const blow = p.b.blows.find((o) => o.t < 0.15 && o.kind === 'blunt');
      if (ms > -1 && blow) most = Math.max(most, depth(a, b, blow.part, thick));
    }, 0.4);
    assert.ok(most > -0.05 && most <= 0.02, `${key}: ${(most * 100).toFixed(1)} cm`);
  }
});

test('a point goes in, stands where it is for at most 90 ms, and comes out again', () => {
  for (const [key, least] of [['knife-belly', 0.07], ['knife-chest', 0.05], ['knife-back', 0.05], ['knife-thigh', 0.03], ['railing-belly', 0.04], ['sword-thrust', 0.08]]) {
    const w = WEAPON_LIST.find((o) => o.key === sceneOf(key).arms[0]);
    let deepest = 0;
    let slid = 0;
    let first = null;
    let left = null;
    watch(key, (ms, { a, b }, p) => {
      if (p.a.mode === 2) {
        assert.ok(p.a.stand <= 0.0901, `${key} stands ${p.a.stand} s`);
        deepest = Math.max(deepest, p.a.wound);
        // The point as the wounded part sees it.
        if (p.a.t > 0.04 && p.a.t < p.a.stand && !p.a.freed) {
          const { part } = p.a;
          const z = forwards(a.wq);
          const tip = a.wp.map((v, k) => v + z[k] * w.tip);
          const near = far(tip, at(b.pos, part));
          first ??= near;
          slid = Math.max(slid, Math.abs(near - first));
        }
        if (p.a.freed) left ??= ms;
      }
    }, 0.6);
    assert.ok(deepest >= least, `${key}: ${(deepest * 100).toFixed(1)} cm deep`);
    assert.ok(slid < 0.012, `${key} slides ${(slid * 100).toFixed(1)} cm in the wound`);
    assert.ok(left > 100 && left < 260, `${key} comes out after ${left} ms`);
  }
});

test('nobody stands still for longer than 90 ms, whatever hits', () => {
  for (const key of ALL) watch(key, (ms, who, p) => assert.ok(p.a.stand <= 0.0901 && p.b.stand <= 0.0901, key), 0.2);
});

test('the same fight gives the same picture', () => {
  for (const key of ['bat-head', 'sword-chest', 'shotgun-belly']) {
    const seen = () => {
      const all = [];
      watch(key, (ms, { a, b }) => all.push(...a.pos, ...a.rot, ...a.wp, ...b.pos, ...b.rot, ...b.wp, ...b.feel.bend, b.feel.pain), 0.7);
      return all;
    };
    assert.deepEqual(seen(), seen(), key);
  }
});

test('a head goes with a bat, the knees give, and it all comes back', () => {
  let nod = 0;
  let low = 0;
  let end = 9;
  watch('bat-head', (ms, { b }, p) => {
    const real = truthOf(p.b);
    nod = Math.max(nod, turned(b.rot, real.rot, HEAD));
    low = Math.max(low, real.pos[PELVIS * 3 + 1] - b.pos[PELVIS * 3 + 1]);
    end = turned(b.rot, real.rot, HEAD);
  });
  assert.ok(nod > 45 && nod < 95, `${nod.toFixed(0)} degrees`);
  assert.ok(low > 0.03, `${(low * 100).toFixed(1)} cm`);
  assert.ok(end < 3, `${end.toFixed(1)} degrees left at the end`);
});

/** Goes on from the last picture of a scene: everybody stands as they stood, `change` says what is different, for so many frames. */
function goOn(key, until, frames, change, see) {
  let fighters = [];
  let state = null;
  watch(key, (ms, who, p, view) => {
    fighters = view.fighters.map((f) => {
      const real = truthOf(f === who.a ? p.a : p.b);
      return { ...f, real: { pos: [...f.pos], rot: [...real.rot], wp: [...real.wp], wq: [...real.wq], root: [...at(real.pos, PELVIS)] } };
    });
    state = { frame: 0, people: [p.a, p.b] };
  }, until);
  state.frame = Math.max(...state.people.map((p) => p.seen));
  for (let n = 0; n < frames; n++) {
    for (const f of fighters) {
      for (let i = 0; i < f.rot.length; i++) f.rot[i] = f.real.rot[i];
      for (let k = 0; k < 3; k++) f.pos[PELVIS * 3 + k] = f.real.root[k];
      fk(f.pos, f.rot, f.off);
      f.wp = [...f.real.wp];
      f.wq = [...f.real.wq];
    }
    change(fighters, n);
    contact(state, fighters, [], 1 / 60);
    see(fighters, n);
  }
}

test('a broken arm bends at the break and stays bent, a bandage straightens it, and it heals', () => {
  let most = 0;
  let still = 0;
  watch('bat-forearm', (ms, { b }) => {
    most = Math.max(most, ...b.feel.bend);
    still = Math.max(...b.feel.bend);
  });
  assert.ok(most * DEG > 50 && most * DEG < 90, `${(most * DEG).toFixed(0)} degrees`);
  assert.ok(still * DEG > 50, `${(still * DEG).toFixed(0)} degrees a second later`);
  let bound = 0;
  goOn('bat-forearm', 1.2, 240, ([, b], n) => {
    if (n > 60) b.mended = b.wounds;
    if (n > 180) b.wounds = b.mended = 0;
  }, ([, b], n) => {
    const bend = Math.max(...b.feel.bend) * DEG;
    if (n === 60) assert.ok(bend > 15, 'as long as nobody looks after it');
    if (n === 180) bound = bend;
    if (n === 239) assert.equal(bend, 0, 'healed');
  });
  assert.ok(bound > 1 && bound < 10, `${bound.toFixed(1)} degrees under the bandage`);
});

test('pain fades with the wound, not with time', () => {
  goOn('bat-forearm', 1.2, 1200, ([, b], n) => { if (n > 900) b.wounds = b.mended = 0; }, ([, b], n) => {
    if (n === 899) assert.ok(b.feel.pain >= 0.85, `a broken arm hurts after fifteen seconds as well: ${b.feel.pain}`);
    if (n === 1199) assert.ok(b.feel.pain < 0.45, `healed: ${b.feel.pain}`);
  });
  let first = 0;
  let last = 0;
  watch('jab', (ms, { b }) => {
    first = Math.max(first, b.feel.pain);
    last = b.feel.pain;
  });
  assert.ok(first > 0.2 && last < first, 'and a jab is forgotten sooner');
});

test('a free hand goes to the wound, and is back before the next blow comes', () => {
  const at60 = { on: 0, off: 0, away: 0 };
  const hand = (f) => onPart(f.pos, f.rot, FORE_L, HAND, [0, 0, 0]);
  goOn('knife-belly', 1.2, 60, ([a], n) => { a.windup = n >= 30; }, ([, b], n) => {
    const from = far(hand(b), at(b.pos, PELVIS));
    if (n === 29) Object.assign(at60, { on: b.feel.press[1], away: from });
    if (n === 30 + 14) at60.off = b.feel.press[1];
  });
  assert.ok(at60.on > 0.95 && at60.away < 0.32, `the hand is ${(at60.away * 100).toFixed(0)} cm from the middle of the belly`);
  assert.equal(at60.off, 0, 'a quarter of a second after somebody winds up it is where it can block');
});

test('a hurt arm that nobody can hold is held against the body, a broken one hangs', () => {
  let belly = 9;
  let before = 9;
  watch('pistol-shoulder', (ms, { b }, p) => {
    const d = far(onPart(b.pos, b.rot, PART.FORE_L, HAND, [0, 0, 0]), onPart(b.pos, b.rot, PART.CHEST, [0, -0.13, 0.15], [0, 0, 0]));
    if (ms < -100) before = d;
    if (ms > 700 && ms < 900) belly = Math.min(belly, d);
    if (ms > 700 && ms < 900) assert.equal(p.b.sore.arm, 1);
  });
  assert.ok(belly < 0.12 && belly < before - 0.03, `${(belly * 100).toFixed(1)} cm from the belly, ${(before * 100).toFixed(1)} before`);
  watch('bat-forearm', (ms, { b }, p) => {
    if (ms > 100 && b.wounds & (WOUND.BONE_ARM_L | WOUND.BONE_ARM_R)) assert.ok(p.b.sore.arm < 0 || !(b.wounds & (p.b.sore.arm === 1 ? WOUND.BONE_ARM_L : WOUND.BONE_ARM_R)));
  });
});

test('nobody drops their guard for a wound, and a hand with a weapon keeps it', () => {
  goOn('knife-belly', 1.2, 60, ([, b]) => { b.guard = 1; }, ([, b], n) => {
    if (n === 59) assert.equal(b.feel.press[0] + b.feel.press[1], 0);
  });
  watch('bat-head', (ms, { b }) => assert.equal(b.feel.press[b.hand < 0 ? 1 : 0], 0));
});

test('who dies on their feet sinks: no hop, no flight, no plank, and then lies still', () => {
  let from = null;
  let top = 0;
  let low = 9;
  let last = 9;
  watch('dies-standing', (ms, { b }, p, view, step) => {
    if (ms < 0) from = step.y;
    top = Math.max(top, step.y - from);
    if (ms > 350 && ms < 420) low = Math.min(low, b.pos[PELVIS * 3 + 1]);
    last = step.v;
  }, 2.4);
  assert.ok(top < 0.03, `the hips rise ${(top * 100).toFixed(1)} cm`);
  assert.ok(low < 0.55, `after 0.4 s they are at ${low.toFixed(2)} m`);
  assert.ok(last < 0.5, `something still moves at ${last.toFixed(2)} m/s`);
});

test('a limb that is cut off drops, it does not fly', () => {
  for (const part of [FORE_L, FORE_R, PART.SHIN_L, HEAD]) {
    const sim = new Sim({ map: 'shop', arms: 'fists' });
    const f = sim.spawn({ pid: 1, p: [0, 0, 0], yaw: 0, weapon: 'fists' });
    for (let i = 0; i < 40; i++) sim.step();
    const b = f.parts[part];
    const [x, y, z] = [b.x, b.y, b.z];
    sim.sever(f, part, [x, y, z], [0.9, 0.3, 0.3], -1, 0);
    let top = y;
    for (let i = 0; i < 90; i++) {
      sim.step();
      top = Math.max(top, b.y);
    }
    assert.ok(top - y < 0.08, `part ${part} rises ${((top - y) * 100).toFixed(0)} cm`);
    assert.ok(Math.hypot(b.x - x, b.z - z) < 1.6, `part ${part} ends ${Math.hypot(b.x - x, b.z - z).toFixed(1)} m away`);
  }
});

/** Two bots fight for so many seconds, seen through the Timeline. */
function fight(arms, seed, seconds, see) {
  const seats = arms.map((w, i) => {
    const s = { id: 1 + i, body: null, input: noInput() };
    s.bot = new Bot({ level: 3, seat: s, seed: seed * 10 + i });
    return s;
  });
  const sim = new Sim({ map: 'shop', arms: 'fists' });
  seats.forEach((s, i) => {
    const p = sim.map.spawns[i];
    s.body = sim.spawn({ pid: s.id, p, yaw: Math.atan2(-p[0], -p[2]), weapon: arms[i] });
    s.body.input = s.input;
  });
  const line = new Timeline();
  line.setRoom({ players: CAST, serial: 0, map: 'shop', arms: 'fists', fedsStart: null }, -1);
  const ring = { sim, phase: PHASE.FIGHT, seats };
  for (let i = 0; i < 60 * seconds; i++) {
    for (const s of seats) s.bot.think(ring);
    sim.step();
    for (const s of seats) s.input.gestures.length = 0;
    line.add(readSnapshot(packSnapshot(sim, { tick: i + 1, round: 0, phase: 2, clock: 0, birds: [] })), (i + 1) * STEP);
    line.tell(i + 1, sim.events.splice(0).map(wire));
    if (i < 4) continue;
    line.delay = LAG;
    see(line.frame((i + 1) * STEP, 1 / 60), line.contact.people);
  }
}

test('what a blow has shifted goes home at the pace of an arm, never from one picture to the next', () => {
  let n = 0;
  for (const [arms, seed] of [[['machete', 'trimmer'], 4], [['knife', 'bat'], 5], [['axe', 'sword'], 6]]) {
    const last = [null, null, null];
    fight(arms, seed, 15, (view, people) => {
      for (const f of view.fighters) {
        const p = people.find((o) => o.id === f.id);
        const main = f.hand < 0 ? 1 : 0;
        const was = last[f.id];
        last[f.id] = { shown: Array.from(f.wp), rules: Array.from(p.now.wp), w: f.w, hand: f.hand, gap: far(f.wp, p.now.wp) };
        if (!was || was.w !== f.w || was.hand !== f.hand || !f.w || !f.hand || f.strike || p.mode !== 0 || !f.alive || f.down) continue;
        if ((!p.armed[main] && !p.touched[main]) || last[f.id].gap >= was.gap) continue; // nothing has been shifted, or it is not on its way home
        n++;
        // How much further it is seen to move than the rules and one's own step move it.
        const d = far(f.wp, was.shown) - far(p.now.wp, was.rules) - p.stride;
        assert.ok(d < (p.busy ? 0.16 : 0.07), `${WEAPON_LIST[f.w].key} leaps ${(d * 100).toFixed(1)} cm home in one picture`);
      }
    });
  }
  assert.ok(n > 60, `only ${n} pictures looked at`);
  if (process.env.SAY) console.log('SAY', n, 'pictures of a weapon on its way home');
});

test('a weapon that is kept out of somebody does not swing to and fro: a wrist gets going and comes to rest', () => {
  let worst = 0;
  let where = '';
  for (const key of ['knife-chest', 'knife-thigh', 'brolly-wrist', 'sword-thrust']) {
    const was = [];
    watch(key, (ms, { a }, p) => {
      const calm = ms > 150 && !a.strike && a.w > 0 && a.hand !== 0;
      was.push(calm ? [...p.a.wrist] : null);
      const [x, y, z] = was.slice(-3);
      if (!x || !y || !z) return;
      const jerk = Math.hypot(...[0, 1, 2].map((k) => z[k] - 2 * y[k] + x[k])) * (180 / Math.PI);
      if (jerk > worst) [worst, where] = [jerk, `${key} at ${ms.toFixed(0)} ms`];
    });
  }
  if (process.env.SAY) console.log('SAY', worst.toFixed(1), where);
  assert.ok(worst > 0.5 && worst < 21, `${worst.toFixed(1)} degrees more from one picture to the next: ${where}`);
});

test('of a jab and the cross behind it the fist stops that has just come, and it does not leap back', () => {
  const arms = [];
  let worst = 0;
  let was = null;
  let air = 9;
  watch('jab', (ms, { a, b }, p) => {
    const real = truthOf(p.a);
    // Where the fist is, seen from where the rules have it: a fast punch may go fast, what the drawing adds may not leap.
    const jab = p.a.t === 0 && p.a.mode !== 0;
    const [seen, meant] = [a, real].map((f) => onPart(f.pos, f.rot, PART.FORE_R, HAND, [0, 0, 0]));
    const cross = seen.map((v, k) => v - meant[k]);
    if (jab || (p.a.mode !== 0 && p.a.t < 0.017 && ms > 300)) arms.push(p.a.arm);
    if (was && ms > 350 && ms < 450) worst = Math.max(worst, far(cross, was));
    was = cross;
    // The head still reels from the jab: it is not quite where the rules have it, and the fist has to meet it where one sees it.
    if (ms > 395 && ms < 405) air = airTo(onPart(a.pos, a.rot, PART.FORE_R, [0, HAND[1] - 0.05, 0], [0, 0, 0]), [0, 0, 0, 1], 0, 0, p.a.thick, b.pos, b.rot, PART.HEAD);
  });
  assert.equal(arms[arms.length - 1], 0, `the right one lands last: ${arms.join(' ')}`);
  if (process.env.SAY) console.log('SAY', (worst * 100).toFixed(1), (air * 100).toFixed(1));
  assert.ok(worst < 0.1, `${(worst * 100).toFixed(1)} cm more from one picture to the next`);
  assert.ok(Math.abs(air) < 0.03, `the cross stops ${(air * 100).toFixed(1)} cm from the face that one sees`);
});

test('a forearm that breaks lets go and hangs: down from the elbow, away from the weapon', () => {
  const drops = [];
  watch('bat-forearm', (ms, { b }) => {
    if (ms < 600 || !b.alive || b.down) return;
    const elbow = onPart(b.pos, b.rot, FORE_L, [0, 0.12, 0], [0, 0, 0]);
    const hand = onPart(b.pos, b.rot, FORE_L, HAND, [0, 0, 0]);
    drops.push((elbow[1] - hand[1]) / far(elbow, hand));
  }, 1.2);
  const least = Math.min(...drops);
  if (process.env.SAY) console.log('SAY', drops.length, least.toFixed(2));
  assert.ok(drops.length > 20 && least > 0.6, `it still points ${(90 - Math.asin(least) * DEG).toFixed(0)} degrees away from straight down`);
});

test('an axe that takes an arm off goes on through it, it does not stop in the air where the bone was', () => {
  let most = 0;
  watch('axe-arm', (ms, { a }, p) => {
    // From a moment after the blow until the axe is on its way home: as far from where the rules have it as it is drawn.
    if (ms > 60 && ms < 260) most = Math.max(most, far(a.wp, truthOf(p.a).wp));
  }, 0.4);
  if (process.env.SAY) console.log('SAY', (most * 100).toFixed(1));
  assert.ok(most < 0.12, `held back by ${(most * 100).toFixed(1)} cm`);
});

test('nobody swings a weapon through their own head', () => {
  let worst = 0;
  let where = '';
  for (const { key, arms } of SCENES) {
    if (arms[0] === 'fists' || arms[0] === 'pistol') continue;
    watch(key, (ms, who) => {
      for (const f of [who.a, who.b]) {
        if (!f.w || f.hand === 0 || !f.alive || f.down || f.off & 1) continue;
        const w = WEAPON_LIST[f.w];
        const [from, to] = [0.12, w.tip].map((z) => f.wp.map((v, k) => v + forwards(f.wq)[k] * z));
        const deep = 0.13 - apart(from, to, at(f.pos, HEAD), at(f.pos, HEAD).map((v, k) => v + (k === 1 ? 0.001 : 0)));
        if (deep > worst) [worst, where] = [deep, `${w.key} in ${key} at ${ms.toFixed(0)} ms`];
      }
    }, 0.8);
  }
  if (process.env.SAY) console.log('SAY', (worst * 100).toFixed(1), where);
  assert.ok(worst < 0.09, `${(worst * 100).toFixed(1)} cm deep: ${where}`);
});

test('a tendon that is cut opens two fingers, and the hand still holds on', () => {
  const torn = [];
  watch('sword-forearm', (ms, { b }, p) => {
    if (ms > 500) torn.push([...p.b.feel.torn, b.hand]);
  }, 0.7);
  assert.ok(torn.length > 5 && torn.every(([r, l, hand]) => r === 1 && l === 0 && hand !== 0), JSON.stringify(torn[0]));
});

test('an elbow never leaps: neither that of the off hand on a bat nor that of an arm held against the body', () => {
  let worst = 0;
  let where = '';
  for (const key of ['bat-ribs', 'bat-forearm', 'axe-shoulder', 'trimmer-arm']) {
    const was = { a: [], b: [] };
    watch(key, (ms, who, p) => {
      for (const n of ['a', 'b']) {
        const f = who[n];
        const [i, chest] = [PART.FORE_L * 3, PART.CHEST * 3];
        // Against the chest: people who fly do not count. And what the arm does by itself is taken off.
        const real = truthOf(p[n]).pos;
        const seen = [0, 1, 2].map((k) => f.pos[i + k] - f.pos[chest + k] - (real[i + k] - real[chest + k]));
        was[n].push(ms > 120 && f.alive && !f.down && f.hand !== 0 && !(f.off & (1 << PART.FORE_L)) ? seen : null);
        const [x, y, z] = was[n].slice(-3);
        if (!x || !y || !z) continue;
        const jerk = Math.hypot(...[0, 1, 2].map((k) => z[k] - 2 * y[k] + x[k]));
        if (jerk > worst) [worst, where] = [jerk, `${key} ${n} at ${ms.toFixed(0)} ms`];
      }
    }, 2.3);
  }
  if (process.env.SAY) console.log('SAY', (worst * 100).toFixed(1), where);
  assert.ok(worst < 0.11, `${(worst * 100).toFixed(1)} cm more from one picture to the next: ${where}`);
});

test('nobody sees a blow later than it comes, and no number is ever broken', () => {
  let seen = 0;
  const calm = [0, 0, 0]; // pictures since they last touched anybody or were touched
  for (const [arms, seed] of [[['bat', 'sword'], 1], [['knife', 'axe'], 2], [['fists', 'machete'], 3]]) {
    fight(arms, seed, 20, (view, people) => {
      for (const f of view.fighters) {
        const p = people.find((o) => o.id === f.id);
        for (let i = 0; i < PART_COUNT * 3; i++) assert.ok(Number.isFinite(f.pos[i]) && Number.isFinite(f.rot[i]));
        // Somebody strikes who has not just been hit, and has not just hit somebody.
        calm[f.id] = p.mode !== 0 || p.since < 0.4 || p.beaten < 0.4 || p.blows.some((b) => b.t < 1.3) ? 0 : calm[f.id] + 1;
        if (!f.strike || !f.w || !f.alive || f.down || calm[f.id] < 12) continue;
        const w = WEAPON_LIST[f.w];
        const tip = (wp, wq) => forwards(wq).map((v, k) => wp[k] + v * w.tip);
        const d = far(tip(f.wp, f.wq), tip(p.now.wp, p.now.wq));
        seen++;
        assert.ok(d < 0.035, `${w.key} is ${(d * 100).toFixed(1)} cm off in the middle of a blow`);
      }
    });
  }
  assert.ok(seen > 60, `${seen} pictures of blows`);
});

test('it costs next to nothing: 0.05 ms per person and picture', () => {
  // The fight first, then the sums alone, on a copy of what they are given.
  const tape = [];
  fight(['bat', 'sword'], 4, 15, (view, people) => {
    tape.push({ news: view.news ?? [], fighters: view.fighters.map((f) => {
      const p = people.find((o) => o.id === f.id);
      const real = truthOf(p);
      return { ...f, pos: Float32Array.from(f.pos), rot: Float32Array.from(real.rot), wp: [...real.wp], wq: [...real.wq], blows: p.blows.map((b) => ({ ...b })) };
    }) });
  });
  const news = (n) => (n % 45 === 0 ? [{ k: 'hit', p: at(tape[n].fighters[1].pos, CHEST), d: [0, 0, 1], f: 2, part: n % 11, by: 1, w: tape[n].fighters[0].w, kind: n % 2 ? 'blunt' : 'stab', dmg: 9, h: 0, neck: 0 }] : []);
  let best = 9;
  for (let round = 0; round < 6; round++) {
    const state = newContact();
    const t = performance.now();
    for (let n = 0; n < tape.length; n++) contact(state, tape[n].fighters, news(n), 1 / 60);
    best = Math.min(best, (performance.now() - t) / tape.length / 2);
  }
  assert.ok(best < 0.05, `${best.toFixed(4)} ms`);
});

test('a wound is not forgotten because its news come before the snapshot that has it', () => {
  let bit = 0;
  watch('shotgun-belly', (ms, who, p) => { if (ms > 400) bit = p.b.sore.bit; }, 0.8);
  assert.equal(bit, WOUND.GUT);
});

/** How far a place in the world is from the way that the drawn blade has gone since the picture before: `was` and `is` are [hand, forwards]. */
function fromBlade(w, was, is, p) {
  let least = 9;
  for (let i = 0; i <= 12; i++) {
    const [o, z] = [0, 1].map((n) => is[n].map((v, k) => was[n][k] + ((v - was[n][k]) * i) / 12));
    const l = Math.hypot(...z);
    const t = Math.max(0, Math.min(w.tip, z.reduce((s, v, k) => s + (v / l) * (p[k] - o[k]), 0)));
    least = Math.min(least, far(p, o.map((v, k) => v + (z[k] / l) * t)));
  }
  return least;
}
/** [scene, the part that is hit, what is left on it] */
const OPEN = [['knife-belly', PELVIS, HOLE], ['knife-chest', CHEST, HOLE], ['knife-back', CHEST, HOLE], ['railing-belly', PELVIS, HOLE], ['sword-thrust', CHEST, HOLE], ['sword-chest', CHEST, LINE], ['sword-forearm', FORE_R, LINE], ['zombie-thigh', PART.THIGH_L, LINE]];

test('a wound is where the drawn blade went through the cloth', () => {
  for (const [key, part, kind] of OPEN) {
    let seen = 0;
    let worst = 0;
    let points = 0;
    let was = null;
    watch(key, (ms, who) => {
      const m = who.b.feel.marks.list.find((o) => o.part === part && o.kind === kind);
      const is = [[...who.a.wp], forwards(who.a.wq)];
      const before = was || is;
      was = is;
      if (!m || m.n === points) return;
      // Whatever is new in this picture: a point has one place, a line gets longer behind the edge.
      points = m.n;
      seen++;
      let near = 9;
      for (let k = 0; k < m.n; k++) near = Math.min(near, fromBlade(WEAPON_LIST[who.a.w], before, is, worldOf(who.b, m, k, [0, 0, 0])));
      worst = Math.max(worst, near);
    }, 0.5);
    assert.ok(seen > 0, `${key}: nothing is left on part ${part}`);
    assert.ok(worst < 0.03, `${key}: the wound opens ${(worst * 100).toFixed(1)} cm away from the blade`);
  }
});

test('it lies on the cloth, not in the middle of the body, and goes wherever that part goes', () => {
  for (const [key, part, kind] of OPEN) {
    watch(key, (ms, who) => {
      const m = who.b.feel.marks.list.find((o) => o.part === part && o.kind === kind);
      if (!m) return;
      const [, , wide, deep] = SKIN[part];
      for (let k = 0; k < m.n; k++) {
        const out = Math.hypot(m.at[k * 3] / wide, m.at[k * 3 + 2] / deep);
        assert.ok(Math.abs(out - 1) < 0.02, `${key}: point ${k} lies at ${out.toFixed(2)} of the way out`);
        const l = Math.hypot(m.out[k * 3], m.out[k * 3 + 1], m.out[k * 3 + 2]);
        assert.ok(Math.abs(l - 1) < 1e-6);
      }
    });
  }
});

test('a blow on the leg drives the knee aside, never round to the back', () => {
  for (const [key, most] of [['crossbow-thigh', 32], ['knife-thigh', 32], ['bat-knee', 48]]) {
    let start = null;
    let worst = 0;
    watch(key, (ms, who) => {
      if (ms < 0 || ms > 120) return;
      start ??= who.b.rot.slice();
      worst = Math.max(worst, turned(start, who.b.rot, PART.THIGH_L));
    });
    assert.ok(worst < most, `${key}: the thigh turns by ${worst.toFixed(0)} degrees`);
  }
});

test('a stopped blow flashes where the metal meets; who parries goes to meet it, who blocks takes it in arms and shoulders', () => {
  const rod = (f) => {
    const n = forwards(f.wq);
    return [0, WEAPON_LIST[f.w].tip].map((l) => n.map((v, k) => f.wp[k] + v * l));
  };
  for (const [key, bows] of [['block', 4], ['parry', 0]]) {
    let flash = null;
    let beside = 9;
    let apartMost = 9;
    let gave = 0;
    let bent = 0;
    watch(key, (ms, who, p, view, step, news) => {
      const [a, b] = [rod(who.a), rod(who.b)];
      for (const e of news) if (e.k === key) {
        flash = ms;
        beside = apart(a[0], a[1], e.p, e.p.map((v) => v + 1e-4));
      }
      if (flash === null || ms > flash + 300) return;
      if (ms < flash + 60) apartMost = Math.min(apartMost, apart(a[0], a[1], b[0], b[1]));
      gave = Math.max(gave, far(who.b.wp, p.b.now.wp));
      bent = Math.max(bent, turned(who.b.rot, p.b.now.rot, CHEST));
    });
    assert.ok(beside < 0.04, `${key}: it flashes ${(beside * 100).toFixed(1)} cm beside the blade`);
    assert.ok(apartMost < 0.08, `${key}: ${(apartMost * 100).toFixed(1)} cm of air between the two weapons`);
    assert.ok(gave > 0.07, `${key}: the weapon in the way moves ${(gave * 100).toFixed(1)} cm`);
    assert.ok(bent >= bows, `${key}: the shoulders turn by ${bent.toFixed(1)} degrees`);
  }
});

test('it is pale at first, then it fills, soaks into the cloth and runs down, and nothing of it ever goes back', () => {
  for (const [key, part, kind] of OPEN) {
    const look = newLook();
    let last = { open: 0, span: 0, red: 0, soak: 0, run: 0 };
    let pale = 0;
    let end = 0;
    watch(key, (ms, who) => {
      const m = who.b.feel.marks.list.find((o) => o.part === part && o.kind === kind);
      if (!m) return;
      const now = { ...lookOf(m, look) };
      if (now.red === 0) pale++;
      for (const k in last) assert.ok(now[k] >= last[k] - 1e-9, `${key}: ${k} goes back from ${last[k]} to ${now[k]} at ${ms.toFixed(0)} ms`);
      last = now;
      end = m.strong;
    });
    assert.ok(pale >= 2, `${key}: red after ${pale} pictures already`);
    assert.ok(last.red > 0.99 && last.soak > 0.008 + 0.01 * end, `${key}: after 1.4 s the stain reaches ${(last.soak * 100).toFixed(1)} cm`);
  }
});

test('a blade is as wet as it was deep, from the moment that it is out again', () => {
  for (const [key] of OPEN) {
    let before = 0;
    let after = null;
    watch(key, (ms, who) => {
      const { wet, list } = who.a.feel.marks;
      assert.equal(list.length, 0, `${key}: whoever strikes is not hurt`);
      if (ms < 0 && wet.w) before++;
      if (wet.w) after = { ...wet, held: who.a.w };
    });
    const w = after && WEAPON_LIST[after.w];
    assert.equal(before, 0, `${key}: wet before the blow`);
    assert.ok(w && after.w === after.held, `${key}: still clean afterwards`);
    assert.ok(after.from >= 0 && after.from < w.tip - 0.015, `${key}: only ${((w.tip - after.from) * 100).toFixed(1)} cm of it are wet`);
  }
});

test('what is blunt opens nothing but skin over the skull, a stopped blow leaves nothing, and what is off leaves its end', () => {
  const kinds = (key, n = 'b') => {
    let all = [];
    watch(key, (ms, who) => {
      all = who[n].feel.marks.list.map((m) => [m.part, m.kind]);
    });
    return all;
  };
  for (const key of ['bat-forearm', 'bat-ribs', 'bat-knee', 'hook-ribs']) for (const [part, kind] of kinds(key)) assert.ok(kind === BRUISE, `${key}: part ${part} is open`);
  assert.ok(kinds('bat-head').some(([part, kind]) => part === HEAD && kind === LINE), 'the skin over the skull bursts');
  for (const key of ['block', 'parry']) assert.equal(kinds(key).length, 0, key);
  assert.ok(kinds('axe-arm').some(([, kind]) => kind === STUMP));
});
