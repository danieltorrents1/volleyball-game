// What blows do to bodies: three kinds of force, injuries with consequences, armour, and the few places where one
// good blow is the end.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BTN, PART, PARTS } from '../shared/constants.js';
import { GEAR, KITS, NO_KIT, SLOTS, coveredBy, fitKit, letsThrough, weightOf } from '../shared/gear.js';
import { AID, ARTERY, BLEED, FATAL, FORCE, INJURIES, Injuries, MADE_OF, REGION, WOUND, condition, madeOf, placeName } from '../shared/injury.js';
import { WEAPONS } from '../shared/weapons.js';
import { attack, duel, heavy, press, release, walk } from './duel.js';

/** One blow of a given kind straight into a part, with nobody else around. */
function struck(blows, { kit, secs = 0.02, b = 'sword' } = {}) {
  return duel({
    d: 6, secs, b,
    setup: (sim, a, v) => {
      if (kit) v.dress(kit);
      for (const o of blows) sim.wound(v, { p: v.parts[o.part].point([0, 0, 0], [0, 0, 0]), d: [1, 0, 0], by: a.id, w: 2, kind: 'cut', ...o });
    },
  });
}

/** Points of damage with a blow of this kind that make so many points of that force: the numbers may change, the rules not. */
const worth = (kind, force, points) => Math.ceil(points / madeOf(kind)[force]) + 1;
const need = (bit) => INJURIES.find((j) => j.bit === bit).need;

test('three kinds of force do three kinds of harm', () => {
  const cut = struck([{ part: PART.ARM_R, dmg: worth('cut', FORCE.CUT, need(WOUND.TENDON_ARM_R)) }]);
  assert.equal(cut.b.inj.wounds, WOUND.TENDON_ARM_R);
  const stab = struck([{ part: PART.THIGH_L, dmg: worth('stab', FORCE.DEEP, BLEED.artery), kind: 'stab' }]);
  assert.equal(stab.b.inj.wounds, 0);
  assert.equal(stab.b.inj.gush, 1 << REGION.LEG_L, 'an artery');
  const bat = struck([{ part: PART.THIGH_L, dmg: worth('blunt', FORCE.CRUSH, need(WOUND.BONE_LEG_L)), kind: 'blunt' }]);
  assert.equal(bat.b.inj.wounds, WOUND.BONE_LEG_L);
  assert.equal(bat.b.inj.flow(bat.b.bleed), 0, 'broken bones do not bleed');
  assert.ok(cut.b.inj.flow(cut.b.bleed) > 0.5);
  assert.deepEqual(madeOf('fall').slice(0, 2), [0, 0], 'whatever is not listed only crushes');
  assert.ok(MADE_OF.stab[1] > MADE_OF.stab[0] && MADE_OF.cut[0] > MADE_OF.cut[1]);
});

test('every injury has a number that never changes: one point less and nothing happens', () => {
  for (const j of INJURIES) {
    const neck = j.key === 'throat';
    const force = [0, 0, 0];
    force[j.force] = j.need - 0.5;
    const near = new Injuries();
    assert.equal(near.add(j.region, neck, ...force).filter((n) => n.bit === j.bit).length, 0, `${j.name} too soon`);
    force[j.force] = j.need;
    const now = new Injuries();
    const news = now.add(j.region, neck, ...force);
    assert.ok(news.some((n) => n.bit === j.bit && n.region === j.region), j.name);
    assert.ok(now.wounds & j.bit);
    assert.equal(!!(now.gush & (1 << j.region)), !!j.gush || (j.force === 1 && j.region >= 3 && j.need >= BLEED.artery));
    // Small blows add up to the same thing.
    const slowly = new Injuries();
    for (let i = 0; i < 8; i++) {
      force[j.force] = j.need / 8 + 0.01;
      if (force[j.force] < 2) force[j.force] = 2;
      slowly.add(j.region, neck, ...force);
    }
    assert.ok(slowly.wounds & j.bit, `${j.name} bit by bit`);
    assert.ok(j.call && j.does && j.name);
  }
  assert.ok(ARTERY.call);
});

test('injuries change what somebody can do, only the worst of a sort counts, and most of everything is left', () => {
  const fresh = condition(new Injuries(), 1, false, false);
  for (const k of ['draw', 'force', 'guard', 'second', 'run', 'step', 'leap', 'leapCost', 'regen']) assert.equal(fresh[k], 1, k);
  assert.ok(!fresh.slack);
  const wrecked = new Injuries();
  for (let r = 0; r < 7; r++) wrecked.add(r, false, 60, 60, 60);
  const c = condition(wrecked, 1, true, false);
  assert.ok(c.draw <= 1.25 && c.force >= 0.7 && c.run >= 0.7 && c.step >= 0.7 && c.leap >= 0.7 && c.regen >= 0.7 && c.guard <= 1.4, 'still dangerous');
  assert.ok(c.slack);
  const one = new Injuries();
  one.add(REGION.LEG_R, false, 20, 0, 0);
  const two = new Injuries();
  two.add(REGION.LEG_R, false, 20, 0, 0);
  two.add(REGION.LEG_L, false, 20, 0, 0);
  assert.equal(condition(one, 1, false, false).run, condition(two, 1, false, false).run);
  // An injury to the arm that holds nothing does not weaken the blow.
  const off = new Injuries();
  off.add(REGION.ARM_L, false, 0, 0, 40);
  assert.equal(condition(off, 1, false, false).force, 1);
  assert.ok(condition(off, 1, false, false).second > 1);
  assert.ok(condition(off, -1, false, false).force < 1, 'unless that is the hand they fight with');
});

test('first aid halves an injury; a proper blow to the same place undoes it', () => {
  const inj = new Injuries();
  inj.add(REGION.ARM_R, false, 20, 0, 0);
  const bad = { ...condition(inj, 1, false, false) };
  inj.bind(inj.next(0));
  const better = { ...condition(inj, 1, false, false) };
  assert.ok(better.draw > 1 && better.draw < bad.draw);
  assert.equal(inj.next(0), null);
  assert.deepEqual(inj.add(REGION.ARM_R, false, AID.tears - 1, 0, 0), []);
  const again = inj.add(REGION.ARM_R, false, AID.tears, 0, 0);
  assert.ok(again.length === 1 && again[0].again);
  assert.equal(condition(inj, 1, false, false).draw, bad.draw);
  assert.deepEqual(inj.next(3), { bit: 0, region: -1 }, 'what bleeds comes first');
});

test('limping, and slower steps: a hamstring shows', () => {
  const run = (setup) => duel({ d: 5, secs: 1.2, setup, B: [[0, walk(0, 1)]] }).b.pelvis.z;
  const fine = run();
  const lame = run((sim, a, b) => {
    b.inj.add(REGION.LEG_R, false, 20, 0, 0);
    b.refresh();
  });
  assert.ok(lame < fine * 0.85 && lame > fine * 0.6, `${lame} of ${fine}`);
});

test('a broken arm hits less hard', () => {
  const blow = (setup) => 100 - duel({ setup, A: [[0.1, attack('neckR')]] }).b.blood;
  const weak = blow((sim, a) => {
    a.inj.add(REGION.ARM_R, false, 0, 0, 30);
    a.refresh();
  });
  assert.ok(weak < blow() * 0.85 && weak > blow() * 0.6);
});

test('the heart: a charged stab at the right spot is the end, beside it is not', () => {
  for (const w of ['sword', 'knife', 'pike', 'umbrella']) {
    const d = { knife: 1.2, pike: 2.2, umbrella: 1.6 }[w] || 1.7;
    const r = duel({ a: w, d, secs: 2, A: heavy(0, 'heart') });
    assert.ok(!r.b.alive && r.first('die').how === 'heart', w);
    assert.ok(duel({ a: w, d, secs: 1.3, A: heavy(0, 'chest') }).b.alive, `${w}, a hand's breadth beside it`);
    assert.ok(duel({ a: w, d, secs: 1.3, A: [[0, attack('heart')]] }).b.alive, `${w}, a quick jab`);
  }
});

test('the head: a point goes to the brain, a bat knocks it for six, and knocks add up until it is lights out', () => {
  const pike = duel({ a: 'pike', d: 2.2, secs: 2, A: heavy(0, 'head') });
  assert.ok(!pike.b.alive && pike.first('die').how === 'brain' && !(pike.b.off & 1));
  const six = struck([{ part: PART.HEAD, dmg: worth('blunt', FORCE.CRUSH, FATAL.cold), kind: 'blunt', heavy: true, w: WEAPONS.bat.id }]);
  assert.ok(!six.b.alive && six.b.off & 1 && six.first('die').head === 1);
  const cold = struck([1, 2, 3, 4].map(() => ({ part: PART.HEAD, dmg: worth('punch', FORCE.CRUSH, FATAL.cold / 4), kind: 'punch', w: 0 })));
  assert.ok(!cold.b.alive && cold.first('die').how === 'cold' && !(cold.b.off & 1));
  // The head clears again.
  const r = struck([{ part: PART.HEAD, dmg: 30, kind: 'punch', w: 0 }]);
  for (let i = 0; i < 600; i++) r.sim.step();
  assert.ok(r.b.inj.harm[2][REGION.HEAD] < 20);
});

test('blood runs out if nobody does anything about it, and the news says what it was', () => {
  const open = [{ part: PART.PELVIS, dmg: worth('stab', FORCE.DEEP, need(WOUND.GUT)), kind: 'stab' }, { part: PART.THIGH_R, dmg: worth('stab', FORCE.DEEP, BLEED.artery), kind: 'stab' }];
  const r = struck(open, { secs: 45 });
  const end = r.first('die');
  assert.ok(end && end.how === 'bled' && end.by === r.a.id);
  assert.ok(end.r === REGION.BELLY || end.r === REGION.LEG_R);
  assert.ok(end.t > 15, `after ${end.t} seconds: time enough to do something about it`);
});

test('losing an arm or a leg replaces its other injuries, and the stump bleeds until it is tied off', () => {
  const r = struck([{ part: PART.ARM_L, dmg: worth('cut', FORCE.CUT, need(WOUND.TENDON_ARM_L)) }, { part: PART.ARM_L, dmg: worth('cut', FORCE.CUT, PARTS[PART.ARM_L].hp) }]);
  assert.ok(r.b.off & (1 << PART.ARM_L));
  assert.equal(r.b.inj.wounds & WOUND.TENDON_ARM_L, 0);
  assert.ok(r.b.inj.gush & (1 << REGION.ARM_L));
  assert.equal(r.b.inj.state(REGION.ARM_L, r.b.off, r.b.hurt), 3);
});

test('a doner puts everything right', () => {
  const r = struck([{ part: PART.ARM_R, dmg: worth('cut', FORCE.CUT, need(WOUND.TENDON_ARM_R)) }, { part: PART.PELVIS, dmg: worth('stab', FORCE.DEEP, need(WOUND.GUT)), kind: 'stab' }]);
  assert.ok(r.b.inj.wounds && r.b.inj.gush);
  r.b.inj.heal();
  r.b.refresh();
  assert.ok(!r.b.inj.wounds && !r.b.inj.gush && r.b.cond.draw === 1);
});

test('armour: good against one thing, poor against another, and it wears out', () => {
  const vest = [0, 2, 0, 0];
  const lost = (o, kit) => 100 - struck([o], { kit }).b.blood;
  const stab = { part: PART.CHEST, dmg: 25, kind: 'stab' };
  const bat = { part: PART.CHEST, dmg: 25, kind: 'blunt' };
  assert.ok(lost(stab, vest) < lost(stab) * 0.5);
  assert.ok(lost(bat, vest) > lost(bat) * 0.7);
  assert.equal(lost({ ...stab, part: PART.ARM_L }, vest), lost({ ...stab, part: PART.ARM_L }), 'it only helps where it is');
  const r = struck([stab, stab, stab, stab, stab, stab, stab], { kit: vest });
  assert.ok(r.saw('armour', r.b) && r.saw('gear', r.b) && r.b.kit[1] === 0 && r.b.load === 0, 'gone');
  // What it stops is felt all the same.
  assert.ok(struck([stab], { kit: vest }).b.stamina < struck([stab]).b.stamina);
  // A speed sign covers the front only.
  const tray = [0, 1, 0, 0];
  assert.equal(coveredBy(tray, PART.CHEST, true), 1);
  assert.equal(coveredBy(tray, PART.CHEST, false), -1);
  assert.equal(coveredBy(NO_KIT, PART.CHEST, true), -1);
});

test('a collar saves the neck from one good cut', () => {
  const bare = duel({ A: heavy(0, 'neckR') });
  const collar = duel({ A: heavy(0, 'neckR'), setup: (sim, a, b) => b.dress([1, 0, 0, 0]) });
  assert.ok(!bare.b.alive && collar.b.alive && collar.saw('armour'));
});

test('kits are what a match allows, for everybody alike', () => {
  const full = KITS.find((k) => k.key === 'full').budget;
  const light = KITS.find((k) => k.key === 'light').budget;
  assert.deepEqual(fitKit([2, 3, 2, 3], full), [2, 3, 2, 0]);
  assert.deepEqual(fitKit(null, full), NO_KIT);
  assert.deepEqual(fitKit([99, -1, 'x', 1.5], full), NO_KIT);
  assert.deepEqual(fitKit([1, 1, 1, 1], 0), NO_KIT);
  assert.ok(weightOf(fitKit([2, 3, 2, 3], light)) <= light);
  for (const slot of SLOTS) {
    assert.equal(GEAR[slot][0].key, 'none');
    for (const g of GEAR[slot]) {
      for (const share of letsThrough(g)) assert.ok(share > 0 && share <= 1);
      assert.ok(g.name && g.blurb);
    }
    // Heavier is not simply better: within a slot, more weight always covers more or lasts longer.
    for (let i = 2; i < GEAR[slot].length; i++) assert.ok(GEAR[slot][i].weight > GEAR[slot][i - 1].weight && GEAR[slot][i].life > GEAR[slot][i - 1].life);
  }
});

test('armour is heavy', () => {
  const run = (kit) => duel({ d: 5, secs: 1.2, setup: (sim, a, b) => b.dress(kit), B: [[0, walk(0, 1)]] }).b.pelvis.z;
  const bare = run(NO_KIT);
  const clad = run([0, 3, 0, 3]);
  assert.ok(clad < bare * 0.97 && clad > bare * 0.8, `${clad} of ${bare}`);
});

test('every place on a body has a name for the player who aims at it', () => {
  assert.equal(placeName(PART.HEAD), 'Head');
  assert.equal(placeName(11), 'Neck');
  assert.equal(placeName(PART.FORE_R, 1), 'Weapon arm');
  assert.equal(placeName(PART.FORE_R, -1), 'Off arm');
  assert.equal(placeName(PART.SHIN_L), 'Leg');
});

test('holding a charged blow at the throat and letting go cuts it', () => {
  const r = duel({ a: 'knife', d: 1.2, secs: 1.4, A: [[0, press(BTN.HOLD, { ax: 0.5, ay: 0.55 })], [0.65, release(BTN.HOLD)], [0.65, attack('neckR')]] });
  assert.ok(r.b.inj.wounds & WOUND.THROAT);
  assert.ok(r.log.some((e) => e.k === 'injury' && e.j === WOUND.THROAT && e.f === r.b.id));
});
