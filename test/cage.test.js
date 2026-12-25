// The Cage: calling people out, bouts, purses, who holds it. First its rules alone, with people who only stand there or only fight (Yard), then in the
// streets as people live through it, knowing and doing only what a page can (evening.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { BTN, DT, PART } from '../shared/constants.js';
import { Bot } from '../shared/bots.js';
import { Cage } from '../shared/cage.js';
import { NO_KIT } from '../shared/gear.js';
import { FENCE, REGULARS, SHIFT, mannerOf, onShift } from '../shared/regulars.js';
import { HANDS, KEEPS, KINDS, RING, SAYS, STRAIGHT, crowdFor, purseOf, within } from '../shared/ring.js';
import { TOWN } from '../shared/streets.js';
import { CAGE, zoneAt } from '../shared/town.js';
import { START, newStreet } from '../shared/trade.js';
import { WEAPONS } from '../shared/weapons.js';
import { newTown } from '../shared/word.js';
import { newWalls } from '../shared/jobs.js';
import { Yard } from '../tools/roblox/fights.js';
import { Evening, sound } from './evening.js';

// ------------------------------------------------------------------------------------------------
// The rules alone

const GATE = [-26, 0, 8.4];
const person = (id, name, x, more = {}) => ({ id, name, word: 1000, at: [x, 0, 8.4], weapon: 'machete', kit: [1, 1, 0, 0], brain: null, bot: false, face: id * 11, kind: 'person', ...more });

/** Ada and Ben at the gate, Cem beside them. */
function yard(kept = null, more = {}) {
  const y = new Yard(kept);
  y.add(person(1, 'Ada', -27.5, more));
  y.add(person(2, 'Ben', -26.2, more));
  y.add(person(3, 'Cem', -24.6, more));
  y.step();
  return y;
}

/** Lets time pass, at most secs, until something is so. Returns how long it took. */
function pass(y, secs, until = null) {
  const steps = Math.round(secs / DT);
  for (let i = 0; i < steps; i++) {
    y.step();
    if (until !== null && until()) return i * DT;
  }
  if (until !== null) assert.fail(`not in ${secs} s: ${until}`);
  return secs;
}

const said = (y, to) => y.told.filter((o) => o.to === to).map((o) => o.k);
const last = (y, to) => y.told.findLast((o) => o.to === to) ?? { k: '' };
const phase = (y) => (y.cage.bout === null ? '' : y.cage.bout.phase);
/** The last blow that somebody can take, dealt by somebody. */
const fells = (y, a, b) => y.sim.kill(y.of(b).body, 'cut', y.of(a).body.id, 1);
const strikes = (y, a, b, dmg = 20) => {
  const f = y.of(b).body;
  y.sim.wound(f, { part: PART.CHEST, dmg, p: f.middle(), d: [0, 0, 1], by: y.of(a).body.id, w: 1, kind: 'cut' });
};
const near = (a, b, d = 0.01) => assert.ok(Math.abs(a - b) < d, `${a} is not ${b}`);

/** To the gate with somebody, as if they had walked there. */
function toGate(y, id) {
  const f = y.of(id).body;
  f.shift(-28.9 + id * 1.4 - f.pelvis.x, 0, 8.4 - f.pelvis.z);
}
function agree(y, a, b, kind) {
  y.cage.hears(a, { a: 'call', id: b, kind });
  y.cage.hears(b, { a: 'answer', yes: true });
}
/** Until the whistle. */
function bout(y, a, b, kind) {
  toGate(y, a);
  toGate(y, b);
  agree(y, a, b, kind);
  pass(y, 5, () => phase(y) === 'fight');
}

test('calling out: whoever cannot is told why, and whoever can gets an answer', () => {
  const y = yard();
  const { cage } = y;
  const asks = (id, msg) => {
    cage.hears(id, msg);
    return last(y, id).k;
  };
  for (const kind of [undefined, null, '1', 3, -1, 0.5, NaN]) assert.equal(asks(1, { a: 'call', id: 2, kind }), 'cageWhat');
  for (const id of [undefined, null, 1, 99, '2', 2.5, {}]) assert.equal(asks(1, { a: 'call', id, kind: HANDS }), 'cageNobody');
  cage.hears(77, { a: 'call', id: 2, kind: HANDS });
  assert.equal(asks(1, { a: 'answer', yes: true }), 'cageNone');
  y.of(2).fresh = true;
  assert.equal(asks(1, { a: 'call', id: 2, kind: HANDS }), 'cageFresh');
  y.of(2).fresh = false;
  y.of(2).hot = true;
  assert.equal(asks(1, { a: 'call', id: 2, kind: HANDS }), 'cageHot');
  assert.equal(asks(2, { a: 'call', id: 1, kind: HANDS }), 'cageHot');
  y.of(2).hot = false;
  y.of(2).body.shift(RING.near + 2, 0, 0);
  assert.equal(asks(1, { a: 'call', id: 2, kind: HANDS }), 'cageFar');
  y.of(2).body.shift(-RING.near - 2, 0, 0);
  // Somebody at work may still say yes.
  y.of(2).busy = true;
  assert.equal(asks(1, { a: 'call', id: 2, kind: HANDS }), 'cageAsked');
  assert.deepEqual(cage.tells(2).call, { by: 1, name: 'Ada', kind: HANDS, left: RING.ask });
  assert.equal(asks(1, { a: 'call', id: 3, kind: HANDS }), 'cageWait');
  assert.equal(asks(3, { a: 'call', id: 2, kind: HANDS }), 'cageTaken');
  // Another kind back is an answer as well: now it is Ada's turn. And the same kind back is a yes.
  cage.hears(2, { a: 'call', id: 1, kind: STRAIGHT });
  assert.equal(cage.tells(2).call, null);
  assert.equal(cage.tells(1).call.kind, STRAIGHT);
  cage.hears(1, { a: 'call', id: 2, kind: STRAIGHT });
  assert.equal(y.told.at(-1).k, 'cageOn');
  assert.deepEqual([cage.tells(1).wanted.with, cage.tells(2).wanted.with, cage.tells(1).wanted.kind], [2, 1, STRAIGHT]);
  assert.equal(asks(3, { a: 'call', id: 1, kind: HANDS }), 'cageTaken');
  assert.equal(asks(1, { a: 'call', id: 3, kind: HANDS }), 'cageAlready');
  assert.equal(asks(1, { a: 'step', kind: HANDS }), 'cageAlready');
  assert.equal(y.events.filter((e) => e.what === 'called').length, 1);
});

test('no is no: twice, and there is peace for five minutes; so it is with no answer, and with whoever takes it back', () => {
  const y = yard();
  const { cage } = y;
  cage.hears(1, { a: 'call', id: 2, kind: HANDS });
  cage.hears(2, { a: 'answer', yes: 'true' }); // only a real yes is one
  assert.equal(last(y, 1).k, 'cageNo');
  cage.hears(1, { a: 'call', id: 2, kind: HANDS });
  near(pass(y, 20, () => cage.calls.length === 0), RING.ask, 0.2);
  assert.equal(last(y, 1).k, 'cageNo');
  cage.hears(1, { a: 'call', id: 2, kind: HANDS });
  assert.equal(last(y, 1).k, 'cageQuiet');
  // Everybody else may ask, and so may Ben.
  cage.hears(3, { a: 'call', id: 2, kind: HANDS });
  cage.hears(3, { a: 'leave' });
  assert.equal(last(y, 3).k, 'cageBack');
  cage.hears(3, { a: 'call', id: 2, kind: HANDS });
  cage.hears(3, { a: 'leave' });
  cage.hears(3, { a: 'call', id: 2, kind: HANDS });
  assert.equal(last(y, 3).k, 'cageQuiet');
  cage.clock += RING.quiet; // five minutes later
  pass(y, 0.2);
  cage.hears(1, { a: 'call', id: 2, kind: HANDS });
  assert.equal(last(y, 1).k, 'cageAsked');
  cage.hears(1, { a: 'leave' });
  cage.hears(2, { a: 'alone', yes: true });
  assert.equal(cage.tells(2).ring.alone, true);
  cage.hears(3, { a: 'call', id: 2, kind: HANDS });
  assert.equal(last(y, 3).k, 'cageAlone');
  cage.hears(2, { a: 'alone', yes: false });
  cage.hears(3, { a: 'call', id: 2, kind: HANDS });
  assert.equal(last(y, 3).k, 'cageAsked');
});

test('a minute to get there: who does not come has bottled it, and nobody has come for nothing', () => {
  const y = yard();
  const { cage } = y;
  y.of(2).body.shift(-4, 0, -9); // Ben is round the corner, and stays there
  y.of(1).body.shift(-4, 0, -5);
  agree(y, 1, 2, STRAIGHT);
  y.of(1).body.shift(4, 0, 5);
  near(pass(y, 70, () => cage.list.length === 0), RING.walk, 0.3);
  assert.deepEqual(y.told.filter((o) => o.k === 'cageLate').map((o) => [o.who, o.by]), [['Ben', 'Ada']]);
  assert.equal(last(y, 1).k, 'cageHere');
  assert.deepEqual(y.events.filter((e) => e.what === 'late').map((e) => [e.a, e.b]), [[2, 1]]);
  pass(y, 8, () => phase(y) === 'count');
  assert.equal(cage.bout.sides[0].id, 1);
  assert.ok(cage.bout.sides[1].n >= 0, 'one of the regulars');
  // Nobody comes: both have bottled it. And as long as both are here nobody is late, however long the Cage is busy.
  const z = yard();
  for (const id of [1, 2]) z.of(id).body.shift(0, 0, -9);
  agree(z, 1, 2, STRAIGHT);
  pass(z, 62);
  assert.ok(z.told.some((o) => o.k === 'cageNeither'));
  assert.deepEqual([z.cage.list.length, z.cage.open.length], [0, 0]);
  const w = yard();
  w.add(person(4, 'Dee', -23, {}));
  bout(w, 1, 2, KEEPS);
  agree(w, 3, 4, HANDS);
  pass(w, 100);
  assert.equal(w.cage.list.length, 1);
  fells(w, 1, 2);
  pass(w, 20, () => phase(w) === 'count' && w.cage.bout.sides[0].id === 3);
});

test('a fair start, and afterwards everything is as it was', () => {
  const y = yard();
  const { sim, cage } = y;
  const f = y.of(1).body;
  // Ada comes with one arm, a hole in the leg, a dented helmet and a tired arm. Ben has nothing in his coat.
  sim.sever(f, PART.FORE_L, f.middle(), [0, 0, 1], -1, 1);
  f.arm('machete', null, null, 2);
  f.blood = 41;
  f.stamina = 30;
  f.hype = 40;
  f.life[0] = 0.3;
  f.inj.harm[0][3] = 5;
  f.hurt[PART.THIGH_R] = 0.4;
  y.of(2).body.arm('fists');
  pass(y, 2); // until the arm lies still
  f.bleed = 0;
  const { blood } = f;
  const { wounds, gush } = f.inj;
  const arm = [f.parts[PART.FORE_L].x, f.parts[PART.FORE_L].z];
  agree(y, 1, 2, STRAIGHT);
  pass(y, 1, () => phase(y) === 'count');
  for (const s of cage.bout.sides) {
    const g = s.f;
    assert.deepEqual([g.blood, g.lost.length, g.inj.wounds, g.inj.gush, g.bleed, g.frozen, g.away, g.alive], [100, 0, 0, 0, 0, true, false, true]);
    assert.ok(g.stamina > 99 && [...g.hurt].every((v) => v === 0) && g.kit.join() === '1,1,0,0' && g.life[0] > 1);
  }
  assert.deepEqual([f.w.key, y.of(2).body.w.key], ['machete', 'fists']);
  // Face to face, each in their corner, and the gates are shut.
  cage.bout.sides.forEach((s, i) => near(Math.hypot(s.f.pelvis.x - CAGE.corners[i][0], s.f.pelvis.z - CAGE.corners[i][2]), 0, 0.1));
  assert.ok(f.faces(y.of(2).body.middle()) && y.of(2).body.faces(f.middle()));
  pass(y, 4, () => phase(y) === 'fight');
  assert.ok(!f.frozen);
  strikes(y, 2, 1, 30);
  strikes(y, 1, 2, 30);
  sim.sever(f, PART.FORE_R, f.middle(), [0, 0, 1], y.of(2).body.id, 1);
  pass(y, 1);
  assert.ok(f.blood < 90 && f.weapon === null, 'the machete fell with the arm');
  fells(y, 2, 1);
  pass(y, 6, () => cage.bout === null);
  assert.ok(f.alive && f.floor === 0 && f.team === 3);
  near(f.blood, blood, 0.3);
  near(f.hype, 40, 0.3);
  near(f.life[0], 0.3);
  assert.deepEqual([[...f.lost], f.inj.wounds, f.inj.gush, f.carried.w.key, f.carried.care, f.isOff(PART.FORE_R)], [[PART.FORE_L], wounds, gush, 'machete', 2, false]);
  assert.ok(f.inj.harm[0][3] >= 4.9 && f.hurt[PART.THIGH_R] === 0.4);
  near(Math.hypot(f.parts[PART.FORE_L].x - arm[0], f.parts[PART.FORE_L].z - arm[1]), 0, 0.3); // and the arm lies where it lay
  near(y.of(2).body.blood, 100);
  assert.equal(sim.items.length, 0, 'nothing lies about in there');
  // Boxing: no weapon, no armour, and afterwards both are back.
  const z = yard();
  agree(z, 1, 2, HANDS);
  pass(z, 1, () => phase(z) === 'count');
  for (const s of z.cage.bout.sides) assert.deepEqual([s.f.carried, s.f.kit, s.f.perks.backup], [null, NO_KIT, 0]);
  pass(z, 4, () => phase(z) === 'fight');
  fells(z, 1, 2);
  pass(z, 6, () => z.cage.bout === null);
  for (const id of [1, 2]) assert.deepEqual([z.of(id).body.carried.w.key, z.of(id).body.kit], ['machete', [1, 1, 0, 0]]);
});

test('nobody gets in, nobody gets out, and nothing comes over the fence', () => {
  const y = yard();
  const { sim, cage } = y;
  const clear = (x, z, dz, d) => sim.ground.ray([x, 1, z], [0, 0, dz], d) === null;
  const inTheGates = [[-26, 9.5, 1], [-38, 21.5, -1]];
  for (const [x, z, dz] of inTheGates) assert.ok(clear(x, z, dz, 2), 'open');
  const f = y.of(3).body;
  f.shift(-32 - f.pelvis.x, 0, 13 - f.pelvis.z); // Cem stands in the middle of it, and a machete lies there
  y.step();
  sim.pickUp(f, { pad: { w: 1 } });
  pass(y, 0.5);
  assert.ok(within(sim.items[0].body.x, sim.items[0].body.z, 0));
  bout(y, 1, 2, STRAIGHT);
  for (const [x, z, dz] of inTheGates) assert.ok(!clear(x, z, dz, 2), 'shut');
  assert.equal(last(y, 3).k, 'cageOut');
  assert.ok(!within(f.pelvis.x, f.pelvis.z, 0) && f.pelvis.z < CAGE.z0, 'out by the nearer gate');
  assert.equal(sim.items.length, 0);
  // Nobody can hurt the two, and they can hurt nobody but each other.
  const [a, b] = [y.of(1).body, y.of(2).body];
  assert.deepEqual([sim.enemies(a, b), sim.enemies(b, a), sim.enemies(a, f), sim.enemies(f, a), sim.enemies(f, b)], [true, true, false, false, false]);
  // Over the fence, or through it, whatever has happened: back in, and out again.
  a.shift(0, 0, CAGE.z1 + 1 - a.pelvis.z);
  f.shift(-32 - f.pelvis.x, 0, 13 - f.pelvis.z);
  const { blood } = a;
  pass(y, 0.2);
  assert.ok(within(a.pelvis.x, a.pelvis.z, 0) && !within(f.pelvis.x, f.pelvis.z, 0) && a.blood === blood && phase(y) === 'fight');
  // What somebody throws in is gone, and so is what has gone over the fence. What one of the two has dropped inside stays there.
  const lies = (owner, x, z) => {
    sim.pickUp(owner, { pad: { w: 2 } });
    sim.pickUp(owner, { pad: { w: 2 } });
    const it = sim.items.at(-1);
    it.body.setPose([x, 0.3, z], [0, 0, 0, 1]);
    return it;
  };
  const [thrown, lost, dropped] = [lies(f, -30, 14), lies(a, -30, 8), lies(b, -33, 14)];
  pass(y, 0.3);
  assert.deepEqual([sim.items.includes(thrown), sim.items.includes(lost), sim.items.includes(dropped)], [false, false, true]);
  assert.ok(CAGE.steps.x0 > CAGE.x1 + 1 && zoneAt(CAGE.steps.x0 + 1, 1, 15) === 'safe', 'one watches from a safe place');
});

test('a shot hurts nobody but the other one', () => {
  const y = yard();
  const { sim } = y;
  bout(y, 1, 2, STRAIGHT);
  const w = WEAPONS.pistol;
  /** Does somebody's bullet hurt somebody else from half a metre away, however it has got there? What is thrown asks the same question (#spares in sim.js). */
  const shot = (by, at) => {
    const [f, g] = [y.of(by).body, y.of(at).body];
    const { x, y: h, z } = g.parts[PART.CHEST];
    const { blood } = g;
    sim.shots.push({ id: sim.nextShot++, w, owner: f.id, team: f.team, p: [x, h, z + 0.6], d: [0, 0, -1], v: w.speed, life: w.life, age: 0, muzzle: [x, h, z + 0.6], seen: null });
    pass(y, 0.1);
    return blood - g.blood > 1;
  };
  assert.deepEqual([shot(3, 1), shot(3, 2), shot(1, 3), shot(2, 3)], [false, false, false, false]);
  assert.deepEqual([shot(1, 2), shot(2, 1)], [true, true]);
  assert.equal(phase(y), 'fight');
});

test('nobody stays on top of the fence, and an old wound waits outside', () => {
  const y = yard();
  const { cage } = y;
  const [a, b] = [y.of(1).body, y.of(2).body];
  // Ben has a hole in him that would be the end of him long before the whistle.
  strikes(y, 3, 2, 30);
  b.blood = 9;
  b.bleed = 4;
  bout(y, 1, 2, STRAIGHT);
  assert.deepEqual([b.blood, b.bleed, b.floor], [100, 0, 0]);
  a.shift(0, CAGE.high + 0.2, CAGE.z1 - a.pelvis.z);
  pass(y, 0.6);
  assert.ok(within(a.pelvis.x, a.pelvis.z, -0.1) && a.pelvis.y < 1.6, `${a.pelvis.y} high`);
  pass(y, 5);
  assert.ok(phase(y) === 'fight' && b.alive && b.floor === 0);
  cage.hears(1, { a: 'leave' });
  let left = -1;
  pass(y, 6, () => {
    if (cage.bout === null && left < 0) left = b.blood;
    return cage.bout === null;
  });
  assert.ok(left > 5 && left <= 9 && b.bleed > 3, `${left} blood, bleeding ${b.bleed}`);
});

test('for sport nobody can be finished; for keeps the winner has the say', () => {
  const y = yard();
  const { sim, cage } = y;
  bout(y, 1, 2, STRAIGHT);
  const [a, b] = [y.of(1).body, y.of(2).body];
  fells(y, 1, 2);
  y.step();
  assert.deepEqual([phase(y), cage.bout.won, b.alive, b.floor, b.mercy], ['over', 0, true, 0, -1]);
  assert.ok(b.limp > 1 && b.blood === RING.blood);
  assert.ok(!sim.enemies(a, b) && !sim.enemies(b, a) && cage.foeOf(1) === -1);
  strikes(y, 1, 2, 90);
  assert.ok(pass(y, 6, () => cage.bout === null) > 3.8 && b.alive && b.controlled && !b.isOff(PART.HEAD));
  assert.ok(y.done.some((d) => d.what === 'beats' && d.id === 1 && d.n === 1));
  // For keeps.
  const z = yard();
  bout(z, 1, 2, KEEPS);
  z.cage.hears(2, { a: 'leave' });
  assert.equal(last(z, 2).k, 'cageKeeps');
  const [p, q] = [z.of(1).body, z.of(2).body];
  strikes(z, 2, 1, 25);
  const { blood } = p;
  fells(z, 1, 2);
  z.step();
  assert.deepEqual([phase(z), z.cage.bout.done, q.floor > 5, q.mercy], ['fight', true, true, p.id]);
  assert.ok(z.sim.enemies(p, q) && !z.sim.enemies(q, p), 'only one of them can still do anything');
  pass(z, 1);
  z.sim.spare(p, q);
  z.step();
  assert.equal(phase(z), 'over');
  pass(z, 5, () => z.cage.bout === null);
  assert.ok(p.blood <= blood && p.blood < 100, 'nobody gets their blood back');
  assert.ok(!z.done.some((d) => d.what === 'beats'), 'the road has seen to that');
});

test('both down at once, or nobody after two minutes: nobody gets anything', () => {
  const y = yard();
  const { cage } = y;
  bout(y, 1, 2, STRAIGHT);
  fells(y, 1, 2);
  fells(y, 2, 1);
  y.step();
  assert.deepEqual([phase(y), cage.bout.won, cage.bout.done], ['over', -1, true]);
  assert.deepEqual([last(y, 1).k, last(y, 2).k], ['cageDraw', 'cageDraw']);
  pass(y, 5, () => cage.bout === null);
  for (const id of [1, 2]) assert.ok(y.of(id).body.alive && y.of(id).body.blood === 100 && y.of(id).ps === 0);
  assert.equal(cage.open.length, 0, 'nobody stays on');
  bout(y, 1, 2, HANDS);
  near(pass(y, 130, () => phase(y) === 'over'), RING.fight, 0.1);
  assert.deepEqual([cage.bout.won, y.of(1).ps, y.of(2).ps], [-1, 0, 0]);
  assert.equal(y.done.filter((d) => d.what === 'beats').length, 0);
});

test('giving up and leaving town count as beaten; before the whistle one has bottled it', () => {
  const y = yard();
  const { cage } = y;
  bout(y, 1, 2, STRAIGHT);
  strikes(y, 2, 1, 5);
  cage.hears(2, { a: 'leave' });
  assert.deepEqual([phase(y), cage.bout.won, last(y, 2).k, y.of(2).ps], ['over', 0, 'cageLostNothing', 0]);
  assert.ok(y.of(1).ps >= RING.least);
  pass(y, 5, () => cage.bout === null);
  cage.hears(1, { a: 'leave' });
  assert.equal(last(y, 1).k, 'cageDown');
  // Gone in the middle of it.
  bout(y, 3, 2, STRAIGHT);
  y.exit(3);
  assert.deepEqual([phase(y), cage.bout.won], ['over', 1]);
  assert.deepEqual(y.done.filter((d) => d.what === 'beats').map((d) => d.id), [1, 2]);
  pass(y, 5, () => cage.bout === null);
  // Before the whistle.
  y.of(1).ps = 0;
  cage.hears(2, { a: 'leave' });
  toGate(y, 1);
  toGate(y, 2);
  agree(y, 1, 2, STRAIGHT);
  pass(y, 1, () => phase(y) === 'count');
  cage.hears(1, { a: 'leave' });
  assert.equal(cage.bout, null);
  assert.deepEqual([y.told.findLast((o) => o.k === 'cageLate').who, last(y, 2).k, y.of(2).ps], ['Ada', 'cageHere', y.of(2).ps]);
  // Gone on the way there: nobody's fault that one could tell.
  const z = yard();
  z.of(2).body.shift(0, 0, -9);
  z.of(1).body.shift(0, 0, -6);
  agree(z, 1, 2, STRAIGHT);
  z.exit(2);
  assert.deepEqual([z.cage.list.length, last(z, 1).k, last(z, 1).who], [0, 'cageOff', 'Ben']);
});

test('the purse comes from the gate: more for people one has heard of, for a row, and for those who stand and watch', () => {
  assert.equal(purseOf(crowdFor(800, 0), 0, 1), RING.least);
  assert.equal(purseOf(crowdFor(1150, 0), 0, 1), 40);
  assert.equal(purseOf(crowdFor(1150, 3), 4, 1), 79);
  assert.equal(purseOf(crowdFor(2000, 30), 99, 1), RING.top);
  assert.deepEqual([crowdFor(100, 0), crowdFor(3000, 99)], [RING.crowd[0], RING.crowd[1] + RING.more]);
  const y = yard();
  const { cage } = y;
  const got = [];
  for (let i = 0; i < 3; i++) {
    const before = y.of(1).ps;
    bout(y, 1, 2, STRAIGHT);
    strikes(y, 2, 1);
    fells(y, 1, 2);
    pass(y, 6, () => cage.bout === null);
    got.push(y.of(1).ps - before);
    cage.hears(1, { a: 'leave' });
  }
  // Cem watches. The second time brings less, the third nothing at all: no Ps, no name, no row.
  assert.deepEqual(got, [purseOf(crowdFor(1000, 0), 1, 1), purseOf(crowdFor(1000, 1), 1, 0.6), 0]);
  assert.deepEqual(y.done.filter((d) => d.what === 'beats').map((d) => d.n), [1, 0.6, 0]);
  assert.deepEqual([cage.tells(1).ring.row, cage.tells(1).ring.won, cage.tells(2).ring.lost, cage.tells(1).ring.ps], [2, 3, 3, got[0] + got[1]]);
  assert.deepEqual([last(y, 1).k, y.told.filter((o) => o.k === 'cageWonNothing').length], ['cageDown', 1]);
  assert.equal(y.of(2).ps, Math.round(got[0] / 3) + Math.round(got[1] / 3));
  // Whoever never laid a hand on the other has not turned up for a fight.
  bout(y, 1, 3, STRAIGHT);
  fells(y, 1, 3);
  y.step();
  assert.deepEqual([y.of(3).ps, last(y, 3).k], [0, 'cageLostNothing']);
  // Ten minutes later it is all new.
  cage.clock += RING.again;
  pass(y, 6, () => cage.bout === null);
  cage.hears(1, { a: 'leave' });
  bout(y, 1, 2, STRAIGHT);
  assert.ok(cage.bout.ps >= got[0]);
});

test('winner stays on, wins in a row, and who holds the Cage', () => {
  const y = yard();
  const { cage } = y;
  y.add(person(4, 'Dee', -23.3));
  y.add(person(5, 'Eli', -21.9, { word: 600 }));
  y.step();
  const beats = (a, b) => {
    cage.hears(a, { a: 'leave' });
    cage.hears(b, { a: 'leave' });
    bout(y, a, b, STRAIGHT);
    fells(y, a, b);
    pass(y, 6, () => cage.bout === null);
  };
  assert.deepEqual([cage.champ.name, cage.champ.run, cage.shows().champ.name], ['Gurpreet', 3, 'Gurpreet']);
  beats(1, 2);
  assert.deepEqual(cage.shows().open, [{ id: 1, name: 'Ada', kind: STRAIGHT, stays: true }]);
  assert.equal(last(y, 1).k, 'cageStay');
  beats(1, 3);
  beats(1, 2);
  assert.deepEqual([cage.champ.name, cage.tells(1).ring.row], ['Gurpreet', 3]);
  beats(1, 4); // one more than he had
  assert.deepEqual([cage.champ.name, cage.champ.run, cage.champ.id, cage.tells(1).ring.row], ['Ada', 4, 1, 4]);
  assert.ok(y.told.some((o) => o.to === -1 && o.k === 'cageHolds' && o.who === 'Ada') && y.crowns > 0);
  // Somebody much weaker adds nothing. But whoever beats the holder holds it, whoever they are.
  beats(1, 5);
  assert.equal(cage.champ.run, 4);
  beats(4, 1);
  assert.deepEqual([cage.champ.name, cage.champ.run, cage.tells(1).ring.row], ['Dee', 1, 0]);
  // Whoever does not come loses it to whoever was there.
  cage.hears(4, { a: 'leave' });
  toGate(y, 3);
  toGate(y, 4);
  y.of(3).body.shift(0, 0, -6);
  y.of(4).body.shift(0, 0, -6);
  agree(y, 3, 4, STRAIGHT);
  y.of(3).body.shift(0, 0, 6);
  pass(y, 62, () => cage.list.length === 0);
  assert.deepEqual([cage.champ.name, cage.champ.run], ['Cem', 1]);
});

test('holding the Cage means fighting: every no to somebody good enough costs one, a draw too, and so does staying away', () => {
  const kept = { v: 1, champ: { face: 11, name: 'Ada', hat: 1, skin: 1, color: 1, run: 5 }, book: [] };
  const y = yard(kept);
  const { cage } = y;
  pass(y, 1.1);
  assert.equal(cage.champ.id, 1, 'she is in town');
  cage.hears(2, { a: 'call', id: 1, kind: HANDS });
  cage.hears(1, { a: 'answer', yes: false });
  assert.equal(cage.champ.run, 4);
  y.of(3).word = 600;
  cage.hears(3, { a: 'call', id: 1, kind: HANDS });
  cage.hears(1, { a: 'answer', yes: false });
  assert.equal(cage.champ.run, 4, 'he would not have had a chance');
  cage.hears(2, { a: 'call', id: 1, kind: HANDS });
  cage.hears(2, { a: 'leave' });
  assert.equal(cage.champ.run, 4, 'she has not said no');
  cage.clock += RING.quiet;
  bout(y, 1, 2, HANDS);
  pass(y, 130, () => phase(y) === 'over');
  assert.equal(cage.champ.run, 3);
  for (const run of [2, 1]) {
    cage.clock += RING.fades;
    pass(y, 7);
    assert.equal(cage.champ.run, run);
  }
  cage.clock += RING.fades;
  pass(y, 2);
  assert.deepEqual([cage.champ.name, cage.champ.run], ['Gurpreet', 3]);
  assert.ok(y.told.some((o) => o.k === 'cageFree' && o.who === 'Ada' && o.by === 'Gurpreet'));
  // One who is always there does not lose it by waiting.
  cage.clock += RING.fades * 3;
  pass(y, 2);
  assert.equal(cage.champ.run, 3);
});

test('what the town remembers comes back, and rubbish does no harm', () => {
  const y = yard();
  bout(y, 1, 2, STRAIGHT);
  fells(y, 1, 2);
  y.step();
  const kept = JSON.parse(JSON.stringify(y.cage.memory()));
  assert.deepEqual(kept.book.map((o) => [o.face, o.name, o.won, o.lost]).sort((a, b) => a[0] - b[0]), [[11, 'Ada', 1, 0], [22, 'Ben', 0, 1]]);
  const again = new Yard({ ...kept, champ: { ...kept.champ, face: 22, name: 'Ben', run: 7 } });
  assert.deepEqual([again.cage.champ.name, again.cage.champ.run, again.cage.champ.n], ['Ben', 7, -1]);
  assert.deepEqual(again.cage.memory().book, kept.book);
  for (const bad of [undefined, null, 5, 'x', [], {}, { v: 2 }, { v: 1 }, { v: 1, champ: 4, book: 7 }, { v: 1, champ: { name: 'Z', run: -1 } }, { v: 1, champ: { name: 7, run: 3 }, book: [null, 3, {}, { face: 1 }, { face: -4, name: 'q' }] },
    { v: 1, champ: { name: 'Ifrah', face: 0, run: 1e9 }, book: { length: 3 } }]) {
    const { cage } = new Yard(bad);
    assert.deepEqual([cage.champ.name, cage.champ.run, cage.book.length], ['Gurpreet', 3, 0]);
  }
  const odd = new Yard({ v: 1, champ: { name: 'Mr Okafor', face: 0, run: 12, hat: 'no', skin: 1e9, color: null }, book: [{ face: 9, name: 'x'.repeat(99), won: 1e99, lost: NaN, row: 'q', ps: 3.5 }] });
  assert.deepEqual([odd.cage.champ.n, odd.cage.champ.run, odd.cage.champ.skin], [7, 12, REGULARS[7].skin]);
  assert.deepEqual(odd.cage.book, [{ face: 9, name: 'x'.repeat(24), won: 0, lost: 0, row: 0, ps: 0 }]);
  // The book has only so many pages.
  const full = new Yard({ v: 1, champ: null, book: Array.from({ length: 200 }, (_, i) => ({ face: i + 100, name: `n${i}`, won: 1, lost: 0, row: 1, ps: 1 })) });
  assert.equal(full.cage.book.length, RING.book);
});

test('the regulars: a timetable without luck, a ladder, and opinions', () => {
  const seen = new Set();
  for (let t = 0; t < SHIFT * 8; t += SHIFT) {
    const three = onShift(t, -1);
    assert.equal(new Set(three).size, 3);
    assert.ok(three.filter((n) => REGULARS[n].wants === 0).length >= 2, 'somebody for a beginner, whenever one comes');
    three.forEach((n) => seen.add(n));
    for (let n = 0; n < REGULARS.length; n++) assert.ok(onShift(t, n).includes(n), 'whoever holds the Cage is always about');
  }
  assert.equal(seen.size, REGULARS.length);
  assert.deepEqual(onShift(SHIFT * 8 + 5, -1), onShift(5, -1));
  for (let i = 1; i < REGULARS.length; i++) assert.ok(REGULARS[i].word > REGULARS[i - 1].word && REGULARS[i].rank >= REGULARS[i - 1].rank);
  assert.equal(new Set(REGULARS.map((r) => r.weapon)).size, 7);
  for (const [x, , z] of FENCE) assert.ok(!within(x, z, 0) && within(x, z, 1) && x < CAGE.x1 - CAGE.gap - 0.5, 'not in the way of the gate');

  // Late Lola, Old Frank and Flat Nine are there, and Gurpreet, because he holds it.
  const y = yard();
  const { cage } = y;
  cage.clock = SHIFT;
  pass(y, 0.2);
  assert.deepEqual(cage.shows().fence, [1, 3, 5]);
  cage.champ.n = 6;
  pass(y, 0.2);
  const step = (id, who, kind = STRAIGHT) => {
    cage.hears(id, { a: 'step', kind, who });
    return last(y, id).k;
  };
  assert.equal(step(1, 6), 'cageHeard');
  assert.deepEqual(cage.tells(1).ring.proud, [6]);
  assert.equal(step(1, 0), 'cageAway');
  assert.equal(step(1, 3, KEEPS), 'cageRegular');
  y.of(1).body.shift(0, 0, -9);
  assert.equal(step(1, 3), 'cageGate');
  y.of(1).body.shift(0, 0, 9);
  // Whoever is asked by name comes at once, and leaves a gap at the fence.
  cage.hears(1, { a: 'step', kind: STRAIGHT, who: 3 });
  assert.ok(said(y, 1).includes('cageUp'));
  assert.deepEqual(cage.tells(1).ring.up, { kind: STRAIGHT, want: 3, stays: false, left: RING.asked });
  near(pass(y, 5, () => phase(y) === 'count'), RING.asked, 0.3);
  assert.equal(cage.bout.sides[1].name, 'Old Frank');
  assert.deepEqual(cage.shows().fence, [1, -1, 6]);
  pass(y, 4, () => phase(y) === 'fight');
  fells(y, 1, cage.bout.sides[1].id);
  pass(y, 6, () => cage.bout === null);
  pass(y, 2, () => cage.shows().fence.join() === '1,3,6');
  assert.equal(y.people.length, 3, 'and nobody needs a body to lean on a fence');
  // Nobody by name: somebody about as good, whom one has not just had. For keeps they do not fight.
  cage.hears(1, { a: 'leave' });
  assert.equal(step(1), 'cageHeard', 'Flat Nine has something to say');
  near(pass(y, 8, () => phase(y) === 'count'), RING.alone, 0.3);
  assert.equal(cage.bout.sides[1].name, 'Late Lola');
  cage.hears(1, { a: 'leave' });
  cage.hears(1, { a: 'step', kind: KEEPS });
  near(pass(y, 70, () => cage.open.length === 0), RING.waits, 0.3);
  assert.equal(last(y, 1).k, 'cageNobodyKeeps');
});

test('with nothing on, two of the regulars show how it is done, until somebody means it', () => {
  const y = yard();
  const { cage } = y;
  near(pass(y, 60, () => phase(y) === 'count'), RING.idle, 0.5);
  const { on } = cage.shows();
  assert.ok(on.show && on.purse === 0 && cage.bout.sides.every((s) => s.n >= 0));
  assert.deepEqual(cage.shows().fence.filter((n) => n < 0).length, 2);
  pass(y, 5);
  cage.hears(1, { a: 'step', kind: HANDS });
  pass(y, 1);
  assert.equal(cage.bout, null);
  pass(y, 12, () => phase(y) === 'count');
  assert.equal(cage.bout.sides[0].id, 1);
  // It counts for nothing.
  assert.deepEqual([cage.champ.run, cage.rows.length, cage.met.length, y.told.filter((o) => o.k === 'cageBeat').length], [3, 0, 0, 0]);
  // Two who have called each other out put an end to a show as well, and the regulars go home as they came.
  cage.hears(1, { a: 'leave' });
  cage.clock += RING.quiet;
  pass(y, 60, () => cage.bout !== null && cage.bout.show);
  const actors = cage.bout.sides.map((s) => s.id);
  bout(y, 1, 2, HANDS);
  assert.deepEqual([cage.bout.show, cage.bout.sides.map((s) => s.id)], [false, [1, 2]]);
  pass(y, 14, () => !y.people.some((p) => actors.includes(p.id)));
  assert.equal(phase(y), 'fight');
  // With nobody near there is nobody to show anything to.
  const z = new Yard(null);
  z.add(person(1, 'Ada', 40, {}));
  pass(z, RING.idle + 2);
  assert.equal(z.cage.bout, null);
});

test('every word that the Cage says has a sentence, and every sentence is used', async () => {
  const { readFileSync } = await import('node:fs');
  const text = readFileSync(new URL('../shared/cage.js', import.meta.url), 'utf8');
  const used = new Set(text.match(/'cage[A-Z]\w*'/g).map((k) => k.slice(1, -1)));
  assert.deepEqual([...used].filter((k) => !(k in SAYS)), []);
  assert.deepEqual(Object.keys(SAYS).filter((k) => !used.has(k)), []);
  assert.equal(KINDS.length, 3);
  assert.ok(new Cage(new Yard(null)).tells(5).ring.row === 0, 'somebody who is not there');
});

test('first come, first served: whoever wants another kind of fight is not passed over, and whoever has stayed on takes the next one', () => {
  const y = yard();
  const { cage } = y;
  y.add(person(4, 'Dee', -23.3));
  y.step();
  const up = (id, kind) => {
    toGate(y, id);
    cage.hears(id, { a: 'step', kind });
  };
  const ends = () => {
    const [a, b] = cage.bout.sides;
    pass(y, 4, () => phase(y) === 'fight');
    fells(y, a.id, b.id);
    pass(y, 6, () => cage.bout === null || phase(y) === 'count');
    return [a.id, b.id];
  };
  up(1, STRAIGHT);
  up(2, STRAIGHT);
  pass(y, 1, () => phase(y) === 'count');
  up(3, HANDS);
  up(4, STRAIGHT);
  assert.equal(cage.tells(3).ring.up.left, -1, 'a fight before theirs');
  assert.deepEqual(ends(), [1, 2]);
  // Ada has stayed on, and Dee wants what she wants. But Cem was here before Dee, and has waited long enough.
  pass(y, 1, () => phase(y) === 'count');
  assert.deepEqual([cage.bout.sides[0].id, cage.bout.sides[1].n >= 0, cage.bout.kind], [3, true, HANDS]);
  for (const id of [1, 4]) toGate(y, id);
  ends();
  pass(y, 1, () => phase(y) === 'count');
  assert.deepEqual(cage.bout.sides.map((s) => s.id).sort(), [1, 4]);
  // Two who have called each other out go first, but not for ever.
  const z = yard();
  z.add(person(4, 'Dee', -23.3));
  z.step();
  bout(z, 1, 2, KEEPS);
  toGate(z, 3);
  z.cage.hears(3, { a: 'step', kind: HANDS });
  z.of(4).word = 1000;
  z.cage.list.push({ a: 1, b: 4, kind: STRAIGHT, left: 60 });
  z.cage.clock += RING.fight; // as if they had been at it for so long
  pass(z, 8, () => z.cage.bout === null || phase(z) === 'count');
  for (const id of [1, 4]) toGate(z, id);
  pass(z, 1, () => phase(z) === 'count');
  assert.equal(z.cage.bout.sides[0].id, 3);
});

// ------------------------------------------------------------------------------------------------
// In the streets

const quiet = { crowd: 0, trouble: false };
const beside = (dx) => [GATE[0] + dx, 0, GATE[2]];
const known = (word, more = {}) => ({ ...newStreet(), word, fair: 20, age: 30, ...more });

/** Walks to the gate, until Pat waves them in. */
function* comes(l) {
  const at = l.walk(GATE[0], GATE[2] - 0.6);
  while (!l.streets.cage.holds(l.id) && !at.next().done) yield;
  l.stop();
}

/** Strikes until the bout is decided. */
function* settles(l, other) {
  const at = l.fight(other, { secs: 100 });
  while (l.streets.cage.bout !== null && !l.streets.cage.bout.done) {
    at.next();
    yield;
  }
  l.stop();
}

/** Plays somebody by a bot's rules as soon as the whistle has gone. */
function brain(l, level, seed) {
  const bot = new Bot({ level: 2, seat: l.seat, seed });
  bot.level = level;
  bot.foes = [];
  bot.path = { mx: 0, mz: 0, yaw: 0 };
  return () => {
    const foe = l.streets.cage.foeOf(l.id);
    bot.foes = foe < 0 ? [] : [foe];
    if (l.body === null || !l.streets.cage.holds(l.id)) return;
    bot.path.yaw = l.body.yaw;
    bot.think(l.streets);
  };
}

test('in the streets: straight, and nothing is lost but a name and clean trainers', () => {
  const town = new Evening(quiet);
  const a = town.join(1, { at: beside(-1), save: known(1200, { cash: 90, run: 4, clean: 2 }), name: 'Ada' });
  const b = town.join(2, { at: beside(1), save: known(1200, { cash: 70, run: 5, clean: 3 }), name: 'Ben' });
  const { cage, sim } = town.streets;
  town.pass(0.6);
  town.streets.fox.id = 2;
  a.ask('call', { id: 2, kind: STRAIGHT });
  town.pass(0.1);
  assert.deepEqual([b.mine.call.name, b.mine.call.kind], ['Ada', STRAIGHT]);
  b.ask('answer', { yes: true });
  town.pass(1);
  assert.deepEqual([a.town.cage.on.phase, a.town.cage.shut, a.town.cage.on.a.name], ['count', true, 'Ada']);
  assert.ok(!a.body.away && a.body.frozen);
  // Nobody does business in there.
  a.ask('eat', { n: 0 });
  town.pass(0.1);
  assert.equal(a.last().k, 'fight');
  town.play([settles(a, b)], 125);
  assert.equal(cage.bout.won, 0);
  assert.deepEqual([a.save.out, b.save.out], [0, 0]);
  town.pass(5);
  assert.equal(a.town.cage.on, null);
  const won = a.last('cageWon');
  assert.ok(won.ps >= RING.least && won.who === 'Ben');
  assert.deepEqual([a.save.cash, a.save.run, a.save.clean, a.save.stats.floored], [90 + won.ps, 5, 3, 1]);
  assert.deepEqual([b.save.cash, b.save.run, b.save.clean, b.save.stats.beaten], [70 + b.last('cageLostNothing').ps, 0, 0, 1]);
  assert.ok(a.save.word > 1200 && b.save.word < 1200);
  assert.equal(town.streets.fox.id, 1, 'the fox has seen it');
  assert.ok(b.body.alive && b.body.blood === 100 && b.seat.wait < 0 && b.save.life.wins === 0);
  assert.ok(!sim.enemies(a.body, b.body) && !sim.enemies(b.body, a.body), 'it is over, out here too');
  assert.deepEqual([a.mine.ring.won, a.mine.ring.row, a.mine.ring.up.stays, b.mine.ring.lost], [1, 1, true, 1]);
  sound(town);
});

test('in the streets: for keeps is the road, and leaving town in there helps nobody', () => {
  const play = (kind, mercy) => {
    const town = new Evening(quiet);
    const a = town.join(1, { at: beside(-1), save: known(1200, { cash: 10 }), name: 'Ada' });
    const b = town.join(2, { at: beside(1), save: known(1200, { cash: 70 }), name: 'Ben' });
    town.pass(0.6);
    a.ask('call', { id: 2, kind });
    b.ask('answer', { yes: true });
    town.pass(4);
    if (mercy === null) {
      const { save } = b.seat;
      town.streets.goes(2);
      town.pass(1);
      return { town, a, b, save };
    }
    town.play([a.fight(b, { secs: 60 })], 70);
    town.play([a.judges(b, mercy)], 10);
    town.pass(1);
    return { town, a, b, save: b.seat.save };
  };
  const freed = play(KEEPS, true);
  const ps = freed.a.last('cageWon').ps;
  assert.deepEqual([freed.a.last('mercy').ps, freed.b.last('freed').ps, freed.b.save.cash, freed.a.save.cash], [70, 70, 0, 80 + ps]);
  assert.ok(freed.b.body.alive && freed.b.save.life.kit !== undefined && freed.a.save.word > 1200);
  sound(freed.town);
  const ended = play(KEEPS, false);
  assert.ok(ended.b.heard.some((o) => o.k === 'over') && ended.a.heard.some((o) => o.k === 'took'));
  ended.town.pass(8);
  assert.ok(ended.b.body.alive && ended.town.streets.cage.bout === null && ended.b.body.pelvis.y < -5, 'at home again, with nothing');
  sound(ended.town);
  // Ben pulls the plug: for sport he is gone at once, and beaten; for keeps he has to stand there for it.
  const plug = play(STRAIGHT, null);
  assert.equal(plug.town.streets.seat(2), null);
  assert.ok(plug.save.word < 1200 && plug.save.cash === 70 && plug.a.last('cageWon').who === 'Ben');
});

test('in the streets: what is in the bucket stays there, and nobody hides behind a weapon in the coat', () => {
  const town = new Evening(quiet);
  const a = town.join(1, { at: beside(-1), save: known(1200), name: 'Ada' });
  const b = town.join(2, { at: beside(1), save: known(1200), name: 'Ben' });
  const { cage } = town.streets;
  town.pass(0.6);
  for (const kind of [HANDS, STRAIGHT]) {
    town.play([a.walk(GATE[0] - 1, GATE[2]), b.walk(GATE[0] + 1, GATE[2])], 30);
    a.ask('call', { id: 2, kind });
    b.ask('answer', { yes: true });
    town.pass(4);
    assert.equal(cage.bout.phase, 'fight');
    town.play([a.tucks(2)], 5);
    assert.ok(!a.body.away, 'X does nothing in there');
    assert.equal(a.body.w.key, kind === HANDS ? 'fists' : 'knife');
    a.ask('leave');
    town.pass(5);
    assert.ok(cage.bout === null && a.body.carried.w.key === 'knife');
    b.ask('leave');
    town.pass(0.2);
  }
});

test('in the streets: somebody who lives here is called out, comes, and others come to watch; a newcomer steps up', () => {
  const memory = { v: 1, champ: { face: 1001, name: 'Ada', hat: 2, skin: 3, color: 4, run: 2 }, book: [] };
  const old = { ...newTown(newWalls()), cage: memory };
  const town = new Evening({ crowd: 7, trouble: false, town: old });
  const s = town.streets;
  const a = town.join(1, { save: known(1250), name: 'Ada', at: [-5, 0.14, 12] });
  town.pass(1.2);
  assert.deepEqual([a.town.walls.high.name, a.town.cage.champ.id], ['Ada', 1], 'her face is on the wall of the High Street');
  // Whoever is nearest and has nothing to do.
  const free = s.seats.filter((o) => o.kind === 'resident' && o.job === null && o.day[0] !== 'run');
  const other = free[0];
  a.body.shift(other.body.pelvis.x + 1.4 - a.body.pelvis.x, 0, other.body.pelvis.z - a.body.pelvis.z);
  town.pass(0.2);
  a.ask('call', { id: other.id, kind: STRAIGHT });
  town.pass(RING.thinks + 0.5);
  assert.equal(a.last('cageOn').by, other.who.name, JSON.stringify(a.heard.slice(-3)));
  let most = 0;
  const watching = () => {
    if (s.cage.bout === null) return;
    most = Math.max(most, s.seats.filter((o) => o.body !== null && s.cage.watching.includes(o.id) && within(o.body.pelvis.x, o.body.pelvis.z, RING.round)).length);
  };
  const think = brain(a, mannerOf(5), 3);
  town.play([comes(a)], 60);
  town.pass(100, () => {
    think();
    watching();
  });
  assert.ok(a.mine.ring.won + a.mine.ring.lost > 0, 'they have fought');
  assert.ok(most >= 2, 'and it was seen');
  assert.ok(s.seats.every((o) => o.bot === null || o.errand === null || o.errand.what !== 'sent' || s.cage.needs(o.id) || s.cage.guests.some((g) => g.id === o.id) || s.cage.watching.includes(o.id)));
  sound(town);
});

test('an evening at the Cage: four people step up again and again, with the town about its business', () => {
  const town = new Evening({ crowd: 7 });
  const s = town.streets;
  const { cage, sim } = s;
  const people = [[mannerOf(2), 950], [mannerOf(3), 1050], [mannerOf(5), 1200], [mannerOf(7), 1400]].map(([level, word], i) => {
    const l = town.join(i + 1, { at: beside(i - 1.5), save: known(word, { cash: 40 }), name: `N${i}` });
    return { l, think: brain(l, level, i + 1), kind: i === 1 ? HANDS : STRAIGHT };
  });
  let t = 0;
  let longest = 0;
  let began = 0;
  const kinds = new Set();
  const names = new Set();
  town.pass(300, () => {
    t += DT;
    for (const { l, think, kind } of people) {
      think();
      if (Math.round(t / DT) % 60 !== l.id || cage.needs(l.id) || cage.open.some((o) => o.id === l.id)) continue;
      const { x, z } = l.body.pelvis;
      l.body.shift(GATE[0] + l.id - 2.5 - x, 0, GATE[2] - 1 - z);
      l.ask('step', { kind });
    }
    const { bout } = cage;
    if (bout === null) began = t;
    longest = Math.max(longest, t - began);
    if (bout === null || Math.round(t / DT) % 10 !== 0) return;
    kinds.add(bout.kind);
    for (const o of bout.sides) names.add(o.name);
    const inside = sim.fighters.filter((f) => f.alive && within(f.pelvis.x, f.pelvis.z, -0.2)).map((f) => f.pid).sort();
    assert.deepEqual(inside.filter((id) => !cage.holds(id)), [], 'nobody else is in there');
    for (const o of bout.sides) if (!o.gone) assert.ok(within(o.f.pelvis.x, o.f.pelvis.z, 0.2), 'and the two are');
  });
  assert.ok(longest < RING.count + RING.fight + RING.over + 0.5);
  assert.ok(kinds.has(HANDS) || people[1].l.mine.ring.won + people[1].l.mine.ring.lost === 0);
  const bouts = people.reduce((n, { l }) => n + l.mine.ring.won, 0);
  assert.ok(bouts >= 4, `${bouts} won`);
  assert.ok(names.size >= 4, [...names].join());
  for (const { l } of people) {
    assert.deepEqual([l.save.out, l.body.alive, l.save.life.kills, l.save.stats.ended], [0, true, 0, 0]);
    assert.ok(l.save.cash >= 40, 'nobody has lost a Ps in there');
    assert.equal(l.save.cash - 40, l.mine.ring.ps);
  }
  assert.ok(s.books.made.cage > 0);
  assert.ok(town.locals.get(1).bytes.town / 300 < 3000, `${town.locals.get(1).bytes.town / 300} bytes a second about the town`);
  // Everybody goes home: the Cage goes on without them.
  for (const { l } of people) town.leave(l.id);
  town.pass(20);
  assert.deepEqual([cage.bout, cage.open.length, cage.list.length, s.seats.filter((o) => o.kind === 'regular').length], [null, 0, 0, 0]);
  assert.ok(TOWN.most > 20 && START > 0);
});
