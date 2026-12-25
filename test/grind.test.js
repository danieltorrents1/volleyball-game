// The long way up: nobody hits harder for it, it takes as long as it says, and nobody gets there by cheating.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { BTN, DT, PART, PHASE, PROTOCOL } from '../shared/constants.js';
import {
  BODY, CARE, GOOD, GRIP, KNOWING, KNOWN, MOST, NIGHT, POINTS, STEPS, TOP, again, bestKnown, bodySum, countsFor, countsWith, craftOf, doesAt, earnings, knowing, learned, lineName, meeting,
  noPerks, pointsAt, pointsFor, polishPrice, remembered, share, standing, stepPrice, stepsAt, takeHome, train, trained, whyNotTrain,
} from '../shared/grind.js';
import {
  FIRST, KNIFE, LIFE, THINGS, UPGRADES, botLife, carePrice, copyOf, fitLife, gain, goalsOf, legIt, newLife, offerOf, owns, perksOf, polish, settle, streetOf, whyNotPolish,
} from '../shared/life.js';
import { Match, TIMES } from '../shared/match.js';
import { PLAYED } from '../shared/progress.js';
import { Room } from '../shared/room.js';
import { WEAPONS, WEAPON_LIST, blowOf } from '../shared/weapons.js';
import { SIDE, attack, block, dodge, duel, heavy, press, release } from './duel.js';

const thing = (key) => THINGS.find((t) => t.key === key).id;
const near = (a, b, d, why) => assert.ok(Math.abs(a - b) <= d, `${why}: ${a}, wanted about ${b}`);
/** A life with all of this: things by key, body by key, steps with weapons by key, one state for everything. */
const lived = ({ things = [], body = {}, skill = {}, care = 0, ...more } = {}) => {
  const life = newLife();
  for (const k of things) gain(life, thing(k), care);
  life.care[KNIFE] = care;
  life.body = BODY.map((b) => body[b.key] || 0);
  for (const [k, n] of Object.entries(skill)) life.skill[WEAPONS[k].id] = pointsFor(n);
  return Object.assign(life, more);
};
/** More than anybody can ever have: all seventy steps, every weapon, everything Mint. */
const everything = () => {
  const life = newLife();
  for (const t of THINGS) gain(life, t.id, 3);
  life.care[KNIFE] = 3;
  life.body.fill(STEPS);
  life.skill.fill(pointsFor(STEPS));
  return life;
};
/** Gives a fighter of a scripted duel what this life has earned (null: a new one), and their weapon in that state. */
const grown = (f, life, care = 3) => {
  f.perks = perksOf(life || newLife());
  f.dress(f.kit);
  f.refresh();
  f.arm(f.w.key, null, null, life ? care : 0);
};

// ---------------------------------------------------------------- the promise

/** Everything that a blow is: when it comes, where it lands, what it does. From the click on for guns, which may come up sooner. */
function blowBy(life, key, A, d, victim = null) {
  const r = duel({ a: key, b: 'fists', d, secs: 1.9, A, setup: (sim, a, b) => {
    grown(a, life);
    grown(b, victim);
  } });
  const from = r.first('click')?.t ?? 0;
  return r.log.filter((e) => ['swing', 'hit', 'injury', 'sever', 'die', 'shot', 'heave', 'charged', 'winded'].includes(e.k) && e.by !== r.b.id)
    .map((e) => [e.k, Math.round((e.t - from) / DT), e.part ?? -1, e.dmg ?? -1, e.kind ?? '', e.j ?? -1, e.how ?? '']);
}

test('the promise: with everything there is to earn, no blow of any weapon hurts more, comes sooner or reaches further', () => {
  let blows = 0;
  for (const w of WEAPON_LIST) {
    const gun = w.kind === 'gun';
    const saw = w.kind === 'saw';
    const hold = [[0, press(BTN.HOLD, { ax: 0, ay: 0.3 })], [1.5, release(BTN.HOLD)]];
    const kinds = gun ? [[[0, attack('chest')]], [[0, attack('chestR')]]] : saw ? [hold] : [[[0, attack('chestR')]], [[0, attack('chop')]], [[0, attack('chest')]], [[0, attack('head')]], heavy(0, 'neckR')];
    for (const A of kinds) {
      for (const d of [w.reach[0] + 0.15, (w.reach[0] + w.reach[1]) / 2, w.reach[1], w.reach[1] + 0.15, w.reach[1] + 0.3, w.reach[1] + 0.45]) {
        const plain = blowBy(null, w.key, A, d);
        assert.deepEqual(blowBy(everything(), w.key, A, d), plain, `${w.key} from ${d.toFixed(2)} m`);
        if (plain.some(([k]) => k === 'hit')) blows++;
      }
    }
  }
  assert.ok(blows > 150, `${blows} of them landed`);
});

test('the promise from the other side: every blow takes the same from everybody at once, and what is the end of one is the end of all', () => {
  /** Blow after blow, as quickly as they come: what each one does, and how many it takes. */
  const series = (key, line, victim) => {
    const gap = 0.6;
    const r = duel({ a: key, b: 'fists', d: WEAPONS[key].reach[0] + 0.45, secs: 20 * gap, A: Array.from({ length: 20 }, (_, i) => [i * gap, attack(line)]), setup: (sim, a, b) => {
      a.perks.regen = 9; // whoever strikes has all the breath in the world
      grown(b, victim);
    } });
    const end = r.first('die');
    return { took: r.log.filter((e) => e.k === 'hit' && e.f === r.b.id && e.t <= (end?.t ?? 99)).map((e) => e.dmg), how: end?.how };
  };
  // Between two blows a trained body bleeds less and a trained head clears sooner: that is worth one blow more at the very most.
  for (const [key, line] of [['sword', 'neckR'], ['axe', 'neckR'], ['axe', 'head'], ['knife', 'heart'], ['knife', 'head'], ['pike', 'head'], ['fists', 'head'], ['bat', 'head'], ['machete', 'neckR']]) {
    const [plain, best] = [series(key, line, null), series(key, line, everything())];
    const n = plain.took.length;
    assert.ok(plain.how && best.how, `${key} at the ${line}: that is the end of both (${plain.how}, ${best.how}, ${n} blows)`);
    assert.deepEqual(best.took.slice(0, n), plain.took.slice(0, best.took.length), `${key} at the ${line}`);
    assert.ok(best.took.length <= n + 1, `${key} at the ${line}: ${n} blows, and ${best.took.length}`);
  }
  // One heavy blow that lands is enough for anybody.
  for (const [key, line] of [['bat', 'neckR'], ['axe', 'neckR'], ['sword', 'neckR'], ['sword', 'head'], ['fists', 'chop']]) {
    for (const victim of [null, everything()]) assert.ok(duel({ a: key, d: 1.3, A: heavy(0, line), setup: (sim, a, b) => grown(b, victim) }).saw('die'), `heavy ${key}`);
  }
});

test('nobody has longer to parry, to dodge or to react than anybody else', () => {
  const answer = (life, at, B) => {
    const r = duel({ a: 'sword', b: 'sword', d: 1.6, A: [[0.4, attack('chestR')]], B: B(at), setup: (sim, a, b) => grown(b, life) });
    return r.log.find((e) => ['parry', 'block', 'hit', 'shave', 'counter'].includes(e.k))?.k + (r.saw('hit', r.b) ? ' hit' : '') + (r.log.find((e) => e.k === 'parry')?.s ?? '');
  };
  const seen = new Set();
  for (let at = 0.5; at < 1.1; at += 0.03) {
    for (const B of [(t) => [[t, block(SIDE.left)]], (t) => [[t, block(SIDE.right)]], (t) => dodge(t, 1, 0), (t) => [[t, attack('chestR')]]]) {
      const plain = answer(null, at, B);
      assert.equal(answer(everything(), at, B), plain, `at ${at.toFixed(2)}`);
      seen.add(plain);
    }
  }
  assert.ok(seen.size >= 5, [...seen].join(', '));
});

test('what does change is the price: stamina, the moment after a blow, bandages, blood, bones and gear', () => {
  const life = everything();
  const after = (who) => {
    const r = duel({ a: 'sword', d: 3.4, secs: 0.3, A: [[0, attack('chestR')]], setup: (sim, a) => grown(a, who) });
    return { spent: 100 - r.a.stamina, rest: r.a.act.T.recover, strike: r.a.act.T.strike, windup: r.a.act.T.windup };
  };
  const [plain, best] = [after(null), after(life)];
  near(best.spent / plain.spent, TOP.blow * (1 - KNOWING.blow) * CARE[3].blow, 1e-9, 'stamina for a blow');
  near(best.rest / plain.rest, 1 - KNOWING.recover, 1e-9, 'the moment after it');
  assert.deepEqual([best.strike, best.windup], [plain.strike, plain.windup]);
  // With as little stamina left everybody is as tired as anybody else.
  const spent = (who, stamina) => duel({ a: 'sword', d: 3.4, secs: 0.05, A: [[0, attack('chestR')]], setup: (sim, a) => {
    grown(a, who);
    a.stamina = stamina;
  } }).a.act.tired;
  for (const left of [4, 10, 11, 12, 20]) assert.equal(spent(life, left), spent(null, left), `${left} left`);
  const cost = (who) => {
    const r = duel({ a: 'sword', b: 'sword', d: 1.6, A: [[0.5, attack('chestR')]], B: [[0, block(SIDE.left)]], secs: 1.1, setup: (sim, a, b) => {
      grown(b, who);
      b.staminaWait = 9;
    } });
    assert.ok(r.saw('block'));
    return 100 - r.b.stamina;
  };
  near(cost(life) / cost(null), TOP.block * CARE[3].guard, 1e-9, 'stopping one');
});

test('every step does something, the first a little more than the last, and ten times one is one whole', () => {
  assert.deepEqual([share(0), share(10)], [0, 1]);
  for (let n = 1; n <= STEPS; n++) assert.ok(share(n) > share(n - 1) && (n < 2 || share(n) - share(n - 1) < share(n - 1) - share(n - 2)), `step ${n}`);
  BODY.forEach((b, i) => {
    const p = noPerks();
    trained(p, BODY.map((_, k) => (k === i ? STEPS : 0)));
    const changed = Object.keys(TOP).filter((k) => p[k] !== 1);
    assert.deepEqual(changed.sort(), b.does.map(([on]) => on).sort(), b.key);
    for (const k of changed) assert.equal(p[k], TOP[k]);
    for (let n = 1; n <= STEPS; n++) doesAt(i, n).forEach(([, by], k) => assert.ok(by > doesAt(i, n - 1)[k][1], `${b.key} ${n}`));
  });
  assert.deepEqual(perksOf(newLife()), noPerks(), 'who has earned nothing is like everybody in a quick fight');
  const plain = craftOf(noPerks(), 2, 0);
  assert.deepEqual(plain, { blow: 1, guard: 1, recover: 1, raise: 1, climb: 1, grip: 0 });
  UPGRADES.forEach((u, i) => assert.notDeepEqual(perksOf({ ...newLife(), upgrades: 1 << i }), noPerks(), u.key));
});

test('a grip grows firmer with every name, and is never so firm that a parry at the last moment does not get it', () => {
  const armed = (life, spot, foe, slack = false) => {
    const r = duel({ a: 'sword', b: foe, d: 1.5, secs: 1.3, A: slack ? [[0.3, attack('chestR')]] : heavy(0, 'neckR'), setup: (sim, a, b) => {
      grown(a, life);
      if (slack) {
        a.inj.wounds |= 1;
        a.refresh();
      }
      const step = sim.step.bind(sim);
      sim.step = () => {
        // Whoever stands there parries, spot on or just in time.
        b.guard = 2;
        b.guardT = 0;
        b.input.buttons = BTN.BLOCK;
        b.last = BTN.BLOCK;
        b.pressed = sim.time - (spot ? 0.02 : 0.15);
        step();
      };
    } });
    assert.ok(r.saw('parry'), 'parried');
    return r.a.weapon !== null;
  };
  const knows = (n) => lived({ skill: { sword: n } });
  assert.deepEqual([0, 5, 6, 10].map((n) => armed(knows(n), false, 'sword')), [false, false, true, true], 'a heavy blow');
  assert.deepEqual([0, 6, 9, 10].map((n) => armed(knows(n), false, 'fists')), [false, false, false, true], 'by bare hands');
  for (const foe of ['sword', 'fists']) assert.equal(armed(knows(10), true, foe), false, 'spot on it goes');
  assert.deepEqual(KNOWN.map((k) => k.at), [0, 1, 3, 6, 10]);
  assert.deepEqual(Object.values(GRIP), [1, 2, 3, 4]);
});

// ---------------------------------------------------------------- how long it takes

test('how long it takes: the sums in grind.js are right', () => {
  const nights = (graft) => graft / GOOD.graft;
  const steps = Array.from({ length: MOST }, (_, i) => stepPrice(i));
  steps.forEach((p, i) => assert.ok(i === 0 || p > steps[i - 1], 'every step costs more than the one before'));
  const sum = (list) => list.reduce((a, b) => a + b, 0);
  const one = (n) => String(+n.toFixed(1));
  const known = (n) => pointsFor(n) / GOOD.points;
  const mint = (worth) => sum([0, 1, 2].map((state) => polishPrice(worth, state)));
  const lines = [
    `the first body step: ${one(nights(steps[0]))}, which is what merely seeing a night through brings`,
    `ten body steps: ${one(nights(sum(steps.slice(0, 10))))}, twenty: ${one(nights(sum(steps.slice(0, 20))))}, all forty: ${one(nights(sum(steps)))}. The last one alone: ${one(nights(steps[MOST - 1]))}`,
    `one weapon: ${KNOWN.slice(1).map((k) => `${k.name} ${one(known(k.at))}`).join(', ')}`,
    `a sword from Rough to Mint: ${one(nights(mint(6)))}, everything one can own: ${one(nights(sum(THINGS.map((t) => mint(t.worth)))))}`,
    `a career that ends with every weapon known inside out: ${one(known(STEPS) * WEAPON_LIST.length)}`,
  ];
  const text = readFileSync(new URL('../shared/grind.js', import.meta.url), 'utf8').replace(/\n\/\/ +/g, ' ');
  for (const l of lines) assert.ok(text.includes(l), `the comment should say "${l}"`);
  assert.ok(steps[0] <= PLAYED, 'the first step after the first night, however it ends');
  near(nights(steps[MOST - 1]), 5.5, 0.5, 'one step at the top');
  near(nights(sum(steps)), 200, 25, 'all forty');
  near(known(STEPS), 65, 5, 'one weapon');
  assert.ok(known(STEPS) * WEAPON_LIST.length > 500, 'many hundreds');
});

test('the first ten nights that go well: something new nearly every time, even without the stall', () => {
  const life = newLife();
  let steps = 0;
  let quiet = 0;
  for (let i = 1; i <= 10; i++) {
    const before = knowing(life, life.weapon).step;
    life.graft += GOOD.graft;
    life.skill[life.weapon] += GOOD.points;
    let news = knowing(life, life.weapon).step - before;
    while (train(life, ['legs', 'lungs', 'arms'][bodySum(life) % 3])) {
      news++;
      steps++;
    }
    if (news === 0 && !polish(life, KNIFE)) quiet++;
    life.nights++;
  }
  assert.ok(steps >= 6 && quiet <= 1, `${steps} body steps, nothing on ${quiet} nights`);
});

test('the body: forty steps out of seventy, ten in one thing, paid in Graft', () => {
  const life = lived({ graft: 1e6 });
  const before = life.graft;
  assert.ok(!train(life, 'muscles') && !train(life, 0) && !train(life, undefined) && !train(life, 'constructor'));
  let paid = 0;
  for (let i = 0; i < STEPS; i++) {
    paid += stepPrice(i);
    assert.ok(train(life, 'legs'));
  }
  assert.deepEqual([life.body[1], before - life.graft, whyNotTrain(life, 1), train(life, 'legs')], [STEPS, paid, 'top', false]);
  for (const k of ['arms', 'lungs', 'skull']) for (let i = 0; i < STEPS; i++) assert.ok(train(life, k));
  assert.deepEqual([bodySum(life), whyNotTrain(life, 6), train(life, 'hands')], [MOST, 'most', false]);
  const poor = lived({ graft: stepPrice(0) - 1 });
  assert.deepEqual([whyNotTrain(poor, 0), train(poor, 'lungs'), poor.graft], ['graft', false, stepPrice(0) - 1]);
});

test('things: three steps of care, only for what is mine, and the state goes with the thing', () => {
  const life = lived({ things: ['sword', 'vest'], graft: 5000 });
  for (const junk of [-1, 99, 1.5, 'sword', null, undefined, thing('axe')]) assert.equal(polish(life, junk), false);
  let last = 0;
  for (let i = 1; i < CARE.length; i++) {
    const cost = carePrice(life, thing('sword'));
    assert.ok(cost > last);
    last = cost;
    assert.ok(polish(life, thing('sword')));
  }
  assert.deepEqual([life.care[thing('sword')], whyNotPolish(life, thing('sword')), polish(life, thing('sword'))], [3, 'top', false]);
  assert.ok(polish(life, KNIFE) && polish(life, thing('vest')));
  assert.deepEqual([perksOf(life).tool, perksOf(life).worn, perksOf(life).knife], [3, [0, 1, 0, 0], 1]);
  // Spared: the best thing changes hands, as it was left.
  const winner = lived({ things: ['cuirass'] });
  const loser = copyOf(life);
  settle([{ id: 1, life: loser, how: 'spared', by: 2 }, { id: 2, life: winner, how: 'won', by: -1 }]);
  assert.deepEqual([owns(winner, thing('sword')), winner.care[thing('sword')], loser.care[thing('sword')]], [true, 3, 0]);
  // Finished: everything, and of two alike one keeps the better.
  const other = lived({ things: ['sword'], care: 1 });
  const news = settle([{ id: 1, life: copyOf(life), how: 'dead', by: 2 }, { id: 2, life: other, how: 'won', by: -1 }]);
  assert.deepEqual([other.care[thing('sword')], other.care[thing('vest')], news[1].got, news[1].finer], [3, 1, [thing('vest')], [thing('sword')]]);
  const river = copyOf(life);
  legIt(river);
  assert.equal(river.care[thing('sword')], 0, 'what is lost is lost');
});

test('armour in One Life stops what it always stops, but not for as long, and looking after it makes it last a little', () => {
  // The same stab at a riot vest again and again, with a surgeon on the spot: how many until it falls off, and what got through?
  const until = (own, care) => {
    const through = [];
    duel({ secs: 0.02, setup: (sim, a, b) => {
      Object.assign(sim, own);
      b.perks.worn = [0, care, 0, 0];
      b.dress([0, 3, 0, 0]);
      while (b.kit[1] !== 0) {
        sim.wound(b, { part: PART.CHEST, dmg: 12, kind: 'stab', by: a.id, w: 1, p: b.parts[PART.CHEST].point([0, 0, 0], [0, 0, 0]), d: [1, 0, 0] });
        through.push(100 - b.blood);
        b.blood = 100;
        b.inj.heal();
      }
    } });
    return through;
  };
  const own = { ease: LIFE.ease, tear: LIFE.tear };
  const [quick, rough, mint] = [until({}, 0), until(own, 0), until(own, CARE.length - 1)];
  for (const one of [rough, mint]) assert.deepEqual(one, quick.slice(0, one.length), 'every blow gets through as it always does');
  near(rough.length, quick.length / LIFE.tear, 1, 'blows it takes');
  assert.ok(mint.length > rough.length && mint.length <= rough.length * CARE[3].life + 1, `${mint.length} instead of ${rough.length}`);
  const m = new Match({ mode: 'life', seats: [1, 2].map((id) => ({ id })), map: 'shop' });
  assert.deepEqual([m.sim.tear, m.sim.ease, m.sim.mercy], [LIFE.tear, LIFE.ease, LIFE.floor]);
  assert.equal(new Match({ mode: 'last', seats: [1, 2].map((id) => ({ id })), map: 'shop' }).sim.tear, 1);
});

test('in a fight the state goes from hand to hand as well', () => {
  const r = duel({ a: 'sword', b: 'fists', secs: 0.4, setup: (sim, a, b) => {
    a.arm('sword', null, null, 3);
    sim.sever(a, 4, [0, 1, 0], [1, 0, 0], b.id, 2);
  } });
  const it = r.sim.items.find((i) => i.w.key === 'sword');
  assert.ok(it && it.care === 3 && r.a.weapon === null);
  r.sim.pickUp(r.b, { item: it });
  assert.deepEqual([r.b.weapon.care, r.b.craft.blow], [3, CARE[3].blow]);
  assert.equal(r.a.craft.guard, 1, 'and bare hands have none');
});

test('knowing a weapon: points to steps and back, and half of it is remembered', () => {
  for (let n = 0; n <= STEPS; n++) assert.deepEqual([stepsAt(pointsFor(n)), pointsAt(n)], [n, pointsFor(n)]);
  for (let p = 1; p < pointsFor(STEPS); p += 13) assert.ok(stepsAt(p) > stepsAt(p - 1) && Math.abs(pointsAt(stepsAt(p)) - p) <= 1);
  for (const n of [2, 4, 6, 8, 10]) assert.equal(remembered(pointsFor(n)), pointsFor(n / 2));
  const life = lived({ things: ['sword', 'vest'], body: { arms: 7 }, skill: { sword: 10, bat: 4 }, graft: 900, nights: 80, career: 90 });
  const over = copyOf(life);
  const [news] = settle([{ id: 1, life, how: 'dead', by: 2 }, { id: 2, life: newLife(), how: 'won', by: -1 }]);
  assert.deepEqual(news.over, over);
  assert.deepEqual(life, { ...newLife(), career: 90, skill: over.skill.map(remembered) });
  assert.deepEqual([knowing(life, 2).step, knowing(life, 5).step, bodySum(life), life.graft, life.owned], [5, 2, 0, 0, 0]);
  const spared = copyOf(over);
  settle([{ id: 1, life: spared, how: 'spared', by: 2 }, { id: 2, life: newLife(), how: 'won', by: -1 }]);
  assert.deepEqual([spared.body, spared.skill, spared.graft], [over.body, over.skill, over.graft], 'spared: nothing of it is lost');
  assert.deepEqual([bestKnown(over), bestKnown(newLife())], [{ w: 2, step: 10, name: 'Surgeon' }, null]);
});

test('every weapon takes about as long to learn: a slow blow counts for more, and so does one of few shots', () => {
  const id = (key) => WEAPONS[key].id;
  const slow = (w) => blowOf(w).windup + blowOf(w).strike + blowOf(w).recover;
  for (const w of WEAPON_LIST) {
    const k = countsWith(w.id);
    assert.ok(k > 0.5 && k < 3, `${w.key}: ${k}`);
    if (w.kind !== 'gun') continue;
    // Whatever the magazine holds: all of it, and all of it on target, is worth the same.
    const most = w.auto ? (w.ammo * w.cool) / POINTS.apart : w.ammo;
    near(countsWith(w.id, true) * most, POINTS.load, 1e-9, w.key);
  }
  assert.ok(countsWith(id('axe')) > countsWith(id('sword')) && countsWith(id('sword')) > countsWith(id('knife')));
  // In the same time everybody gets as far, whatever they swing.
  near(countsWith(id('axe')) / slow(WEAPONS.axe), countsWith(id('knife')) / slow(WEAPONS.knife), 1e-9, 'a minute with an axe, and one with a knife');
  assert.equal(countsWith(id('fists')), 1);
});

// ---------------------------------------------------------------- lives out of storage

test('old lives are carried over: three steps for what they had learned, the two perks, and Graft for their nights', () => {
  const old = { v: 1, nights: 12, wins: 8, kills: 2, spared: 3, picks: 12, owned: 1 << thing('axe'), upgrades: 0b11010011, kit: [0, 0, 0, 0], weapon: WEAPONS.axe.id };
  const life = fitLife(old);
  assert.deepEqual(BODY.filter((b, i) => life.body[i] > 0).map((b) => [b.key, life.body[BODY.indexOf(b)]]), [['lungs', 3], ['legs', 3], ['blood', 3]]);
  assert.deepEqual([life.v, life.upgrades, life.graft, life.weapon, life.career, life.wins], [2, 3, 300, WEAPONS.axe.id, 12, 8]);
  assert.equal(offerOf(life).length, 3);
  assert.deepEqual(fitLife(JSON.parse(JSON.stringify(life))), life, 'and once carried over it stays as it is');
  const all = fitLife({ ...old, upgrades: 255 });
  assert.equal(bodySum(all), 18);
  assert.deepEqual(fitLife(JSON.parse(JSON.stringify(all))), all);
});

test('whatever a page sends, nobody has more than their nights could have brought', () => {
  const life = fitLife({ v: 2, nights: 3, body: [99, 99, 99, 9, 9, 9, 9], graft: 1e8, skill: Array(13).fill(1e6), care: Array(22).fill(3), career: 5, met: [1, 'x', -4, 1e12, ...Array(50).fill(9)], at: 1e6 });
  assert.ok(bodySum(life) <= 12 && life.graft <= NIGHT.graft * 3 && life.skill.reduce((a, b) => a + b, 0) <= NIGHT.points * 5);
  assert.ok(life.care.every((n, id) => n === (id === KNIFE ? 3 : 0)), 'nobody looks after what they do not have');
  assert.ok(life.met.length <= 12 && life.met[1] === 0 && life.met[3] === 1e12 && offerOf(life).length === 3);
  for (const junk of [null, 7, 'x', [], { v: 2, body: 'x', skill: null, care: {}, met: 5, graft: NaN, career: -1 }]) assert.deepEqual(fitLife(junk), newLife());
  // Nights that taught nothing (walked out, struck by lightning) count as nights only: the page compares lives, so nothing may be "mended" here.
  const walked = lived({ nights: 9, career: 2, skill: { knife: 1 } });
  assert.deepEqual(fitLife(JSON.parse(JSON.stringify(walked))), walked);
  const good = lived({ things: ['sword', 'vest'], body: { arms: 5, legs: 3 }, skill: { sword: 6, fists: 1 }, care: 2, nights: 60, wins: 40, picks: 20, at: 7, graft: 77, career: 99, met: [4, 0, 4, 9] });
  good.weapon = WEAPONS.sword.id;
  assert.deepEqual(fitLife(JSON.parse(JSON.stringify(good))), good);
  assert.ok(JSON.stringify({ m: 'hello', life: { ...everything(), nights: 9999, met: Array(12).fill(2 ** 53) } }).length < 1200, 'fits into a hello');
});

// ---------------------------------------------------------------- what a night is worth, and to whom

const did = (counts, o, craft = {}) => {
  const t = meeting(7, 0, counts);
  t.did = { ...o };
  for (const [k, n] of Object.entries(craft)) t.craft[WEAPONS[k].id] = n;
  return t;
};

test('a night pays for what was done, in full against an equal, and never more than so much', () => {
  const night = { parries: 4, spots: 2, counters: 1, shaves: 1, injuries: 2, spared: 1 };
  const full = earnings([did(1, night)], true);
  near(full.graft, GOOD.graft, 6, 'a night that goes well');
  assert.equal(full.graft, full.lines.reduce((a, l) => a + l.graft, 0));
  for (const l of full.lines) assert.ok(lineName(l.by).length > 3);
  assert.equal(full.lines[0].graft, PLAYED);
  assert.ok(earnings([did(1, night)], false).graft < full.graft);
  assert.ok(earnings([did(0.1, night)], true).graft <= full.graft * 0.15);
  assert.equal(earnings([did(1, { parries: 99, spots: 99, counters: 99, shaves: 99, butts: 99, injuries: 99 })], true).graft, NIGHT.graft);
  assert.deepEqual(earnings([], true), { graft: 0, lines: [] }, 'whoever has not crossed blades with anybody gets nothing');
  // The weak one does not spoil what was done to the strong one.
  const both = earnings([did(0.1, { spots: 5 }), did(1, { spots: 5 })], false);
  assert.equal(both.graft, earnings([did(1, { spots: 5 })], false).graft);
  assert.deepEqual(learned([did(1, {}, { sword: 5 }), did(0.5, {}, { sword: 6, bat: 2 })]).filter((n) => n > 0), [8, 1]);
  assert.equal(learned([did(1, {}, { sword: 500, bat: 500 })]).reduce((a, b) => a + b, 0), NIGHT.points + 1 - (NIGHT.points % 2 ? 0 : 1), 'however long it goes on');
});

test('worth: equals and betters count in full, beginners next to nothing, and saving up fools nobody', () => {
  const fresh = newLife();
  const mid = lived({ body: { arms: 8, lungs: 4 }, skill: { sword: 4 } });
  const top = lived({ body: { arms: 10, lungs: 10, legs: 10, blood: 10 }, skill: { sword: 10 } });
  assert.deepEqual([countsFor(fresh, fresh), countsFor(top, top), countsFor(fresh, top), countsFor(mid, top)], [1, 1, 1, 1]);
  assert.equal(countsFor(top, fresh), 0.1);
  assert.ok(countsFor(mid, fresh) < 0.7 && countsFor(mid, fresh) > 0.1);
  assert.equal(countsFor(lived({ graft: 9100 }), fresh), 0.1, 'forty steps in the purse are forty steps');
  assert.equal(standing(lived({ graft: stepPrice(0) + stepPrice(1) })), 2);
  // Bots by their level: whoever has come far needs a strong one.
  for (let l = 0; l < 4; l++) assert.equal(countsFor(fresh, botLife(l), l), 1);
  assert.deepEqual([countsFor(top, botLife(0), 0), countsFor(top, botLife(3), 3)], [0.1, 1]);
  assert.ok(countsFor(top, botLife(2), 2) < 0.6);
  // The street keeps pace with whoever goes up it.
  for (let wins = 0; wins < 200; wins += 1) {
    const me = lived({ body: streetOf(wins).who[0].life.body, skill: { sword: Math.min(10, Math.floor(stepsAt(wins * GOOD.points))) } });
    assert.ok(streetOf(wins).who.some((w) => countsFor(me, w.life, w.level) > 0.6), `night ${wins}`);
  }
});

test('two people taking turns soon have nothing left to teach each other; a crowd has, and so has a change of company', () => {
  const bot = { ...did(1, {}), id: 99, face: 0 };
  /** So many nights against the same friends. bots: 'there' = one of them is about as well, 'between' = every second night alone on the street. */
  const play = (friends, bots, nights) => {
    const life = newLife();
    let sum = 0;
    let last = 0;
    for (let i = 0; i < nights; i++) {
      const tally = friends.map((face) => ({ ...did(again(life, face), { spots: 5, counters: 5 }), id: face, face }));
      if (bots === 'there') tally.push(bot);
      last = again(life, friends[0]);
      sum += last;
      takeHome(life, tally, i % 2 === 0);
      if (bots === 'between') takeHome(life, [bot], true);
    }
    return { sum, last };
  };
  for (const bots of ['', 'there']) {
    const two = play([5], bots, 100);
    assert.ok(two.sum < 13 && two.last <= 0.05, `a hundred nights together are worth ${two.sum.toFixed(1)}`);
  }
  assert.equal(play([5], '', 4).last, 1, 'the first few of an evening count in full');
  assert.ok(play([5], 'between', 100).last >= 0.7, 'with the street in between it is most of it');
  for (const friends of [[5, 6, 7], [5, 6, 7, 8, 9, 10, 11]]) assert.equal(play(friends, '', 100).last, 1, `${friends.length + 1} friends all against all`);
});

/** A whole night in which people do exactly this. script: (match, seats) => void once the fight has begun. */
function night(lives, script, more = []) {
  const m = new Match({ mode: 'life', map: 'shop', seats: lives.map((life, i) => ({ id: i + 1, life, face: 100 + i, ...more[i] })) });
  for (const s of m.seats) if (s.bot) s.bot.think = () => {};
  while (m.phase !== PHASE.FIGHT) m.step();
  const wait = (secs) => {
    for (let i = 0; i < secs / DT && m.phase === PHASE.FIGHT; i++) m.step();
  };
  script(m, (id) => m.seat(id).body, wait);
  wait(TIMES.alone + 9);
  return m;
}
const finish = (m, id, by) => {
  m.sim.kill(m.seat(id).body, 'cut', m.seat(by).body.id, m.seat(by).body.w.id);
  m.step();
  m.sim.kill(m.seat(id).body, 'cut', m.seat(by).body.id, m.seat(by).body.w.id, false, true);
  m.step();
};
const hit = (m, by, id, w = WEAPONS.sword.id, dmg = 20) => m.sim.wound(m.seat(id).body, { part: 1, dmg, p: m.seat(id).body.middle(), d: [1, 0, 0], by: m.seat(by).body.id, w, kind: 'cut' });

test('a night in a real match: Graft for the deeds, points for the weapon in hand, and a word when a step is reached', () => {
  const lives = [lived({ things: ['sword'] }), lived({ things: ['bat'] })];
  lives[0].skill[2] = pointsFor(1) - 2;
  const steps = [];
  const m = night(lives, (match, body, wait) => {
    for (let i = 0; i < 3; i++) {
      hit(match, 1, 2);
      hit(match, 1, 2); // the same blow, going on through
      wait(0.3);
      steps.push(...match.events.filter((e) => e.k === 'skill'));
    }
    match.sim.spare(body(1), body(2));
  });
  const [mine, theirs] = [m.news.find((n) => n.id === 1), m.news.find((n) => n.id === 2)];
  const points = Math.round(3 * POINTS.hit * countsWith(2));
  assert.ok(points > 2);
  assert.deepEqual(mine.earned.skill, [{ w: 2, from: pointsFor(1) - 2, to: pointsFor(1) - 2 + points }], 'three blows, and no more');
  assert.equal(m.seat(1).body.perks.skill[2], 1, 'a step counts from the next blow on');
  assert.deepEqual(mine.earned.lines.map((l) => l.by).filter((k) => k !== 'injuries'), ['played', 'won', 'spared']);
  assert.ok(mine.earned.counts === 1 && lives[0].graft === mine.earned.graft && lives[0].career === 1 && lives[0].met[0] === 101);
  assert.deepEqual([theirs.earned.lines, theirs.earned.graft], [[{ by: 'played', n: 1, graft: PLAYED }], PLAYED], 'beaten, but there until the end');
  assert.ok(theirs.earned.graft >= stepPrice(0), 'which is the first step after the first night');
});

test('what does not pay: keeping out of it, walking out, dying with a full purse, and beating somebody who has hardly begun', () => {
  const idle = [newLife(), newLife(), newLife()];
  night(idle, (m) => {
    hit(m, 2, 3);
    finish(m, 3, 2);
    m.sim.spare(m.seat(1).body, m.seat(2).body);
    m.step();
  });
  assert.deepEqual([idle[0].graft > 0, idle[1].graft > 0, idle[2].graft], [true, true, 0]);
  const quiet = [newLife(), newLife(), newLife()];
  night(quiet, (m) => {
    hit(m, 2, 3);
    finish(m, 3, 2);
    m.sim.kill(m.seat(2).body, 'thames', -1, 0, false, true);
    m.step();
  });
  assert.deepEqual([quiet[0].wins, quiet[0].graft, quiet[0].career], [1, 0, 1], 'the last one standing, but only stood');
  const gone = [newLife(), newLife(), newLife()];
  const m = night(gone, (match, body, wait) => {
    for (let i = 0; i < 6; i++) {
      hit(match, 1, 2, 2, 8);
      wait(0.3);
    }
    match.leave(1);
    match.sim.spare(match.seat(3).body, match.seat(2).body);
    match.step();
  });
  assert.deepEqual([gone[0].graft, gone[0].skill[2], m.news.find((n) => n.id === 1).earned], [0, 0, null], 'walked out with the takings');
  const strong = lived({ body: { arms: 10, lungs: 10, legs: 10, skull: 8 }, skill: { sword: 9 }, nights: 200 });
  const lives = [strong, newLife()];
  const before = copyOf(strong);
  night(lives, (match, body, wait) => {
    for (let i = 0; i < 5; i++) {
      hit(match, 1, 2);
      wait(0.3);
    }
    finish(match, 2, 1);
  });
  assert.ok(strong.graft <= 5 && strong.skill[2] - before.skill[2] <= 1, `a tenth: ${strong.graft} Graft`);
});

test('bots learn nothing worth telling, but they do have a body, a trade and gear in keeping with the night', () => {
  const lives = [newLife(), botLife(1)];
  const m = night(lives, (match) => {
    hit(match, 1, 2);
    match.sim.spare(match.seat(1).body, match.seat(2).body);
    match.step();
  }, [{}, { bot: 1 }]);
  assert.equal(m.news.find((n) => n.id === 2).earned, null);
  assert.ok(m.news.find((n) => n.id === 1).earned.graft > 0);
  assert.deepEqual(lives[0].met, [0]);
  const of = (wins) => streetOf(wins).who[0].life;
  assert.deepEqual([bodySum(of(0)), of(0).skill.every((n) => n === 0), Math.max(...of(0).care)], [0, true, 0], 'the first one is as new as we are');
  for (let n = 0; n < 60; n++) {
    assert.ok(bodySum(of(n + 10)) > bodySum(of(n)) || bodySum(of(n)) === MOST, `night ${n}`);
    assert.ok(of(n + 10).skill[of(n + 10).weapon] >= of(n).skill[of(n).weapon]);
    const life = of(n);
    assert.ok(life.body.every((k) => k <= STEPS) && bodySum(life) <= MOST);
  }
  assert.ok(Math.max(...of(149).care) === 3 && bodySum(of(299)) === MOST);
});

test('goals: there is always a next step, the nearest first', () => {
  const life = lived({ things: ['sword', 'vest'], body: { legs: 4, arms: 1 }, skill: { sword: 2 }, graft: 40 });
  life.weapon = WEAPONS.sword.id;
  const goals = goalsOf(life);
  assert.deepEqual(goals.map((g) => g.kind).sort(), ['body', 'care', 'skill']);
  for (let i = 1; i < goals.length; i++) assert.ok(goals[i].nights >= goals[i - 1].nights);
  const legs = goals.find((g) => g.kind === 'body');
  assert.deepEqual([BODY[legs.what].key, legs.step, legs.nights], ['legs', 5, Math.ceil((stepPrice(5) - 40) / GOOD.graft)]);
  assert.deepEqual([goalsOf(newLife())[0].nights <= 1, goalsOf(everything())], [true, []]);
});

// ---------------------------------------------------------------- the room

function setup() {
  let now = 1000;
  const room = new Room({ clock: () => now });
  const run = (ms) => {
    for (let t = 0; t < ms; t += 1000 / 60) room.tick((now += 1000 / 60));
  };
  const join = (token, life) => {
    const heard = [];
    const client = room.connect({ send: (d) => typeof d === 'string' && heard.push(JSON.parse(d)), buffered: () => 0, rtt: () => 1, close: () => {} });
    const say = (m, more) => room.receive(client, JSON.stringify({ m, ...more }));
    say('hello', { protocol: PROTOCOL, token, look: { name: token }, life });
    const { id } = heard.find((m) => m.m === 'welcome');
    return { say, id, heard, life: () => heard.findLast((m) => m.m === 'room').players.find((p) => p.id === id).life };
  };
  return { room, run, join };
}

test('the room: train and care between two nights, by the same rules as the page, and nothing during one', () => {
  const { room, run, join } = setup();
  const life = lived({ things: ['sword'], graft: 300, nights: 20, career: 20 });
  const a = join('a-secret', life);
  const b = join('b-secret');
  a.say('settings', { mode: 'life' });
  run(50);
  a.say('train', { what: 'legs' });
  a.say('care', { thing: thing('sword') });
  run(50);
  const mine = copyOf(life);
  assert.ok(train(mine, 'legs') && polish(mine, thing('sword')));
  assert.deepEqual(a.life(), mine);
  for (const [m, more] of [['train', {}], ['train', { what: 3 }], ['train', { what: { key: 'legs' } }], ['train', { what: '__proto__' }], ['care', {}], ['care', { thing: thing('axe') }], ['care', { thing: -1 }], ['care', { thing: 1e9 }], ['care', { thing: [2] }]]) a.say(m, more);
  b.say('train', { what: 'legs' });
  run(50);
  assert.deepEqual([a.life(), b.life()], [mine, fitLife(null)], 'nothing that is not allowed');
  a.say('start');
  run(200);
  assert.ok(room.playing);
  a.say('train', { what: 'legs' });
  a.say('care', { thing: thing('sword') });
  run(50);
  assert.deepEqual(a.life(), mine, 'not in the middle of a night');
  const faces = room.match.seats.map((s) => s.face);
  assert.ok(faces[0] > 0 && faces[1] > 0 && faces[0] !== faces[1]);
  assert.ok(!JSON.stringify(room.players.map((p) => p.life)).includes('secret') && !JSON.stringify(b.heard).includes('token'), 'and nobody hears a token');
});

