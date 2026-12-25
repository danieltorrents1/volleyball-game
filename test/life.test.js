// One Life: what is on offer, what a night costs, and the moment when somebody lies on the floor and somebody else decides.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BTN, DT, PART, PHASE } from '../shared/constants.js';
import { MAPS } from '../shared/maps.js';
import { WEAPONS } from '../shared/weapons.js';
import { Match, TIMES } from '../shared/match.js';
import {
  FIRST, LEARN, LIFE, THINGS, UPGRADES, bestOf, botLife, bury, choose, comeHome, copyOf, due, fitBook, fitLife, gain, isFresh, isKind, letsGo, lose,
  newBook, newLife, offerOf, owns, perksOf, settle, streetOf, thingsOf, wear, worthOf,
} from '../shared/life.js';
import { attack, duel, heavy, tap, walk } from './duel.js';

const thing = (key) => THINGS.find((t) => t.key === key).id;
const rich = (...keys) => {
  const life = newLife();
  for (const k of keys) gain(life, thing(k));
  return life;
};

// ---------------------------------------------------------------- what somebody owns

test('a life begins with a kitchen knife and one choice out of three', () => {
  const life = newLife();
  assert.ok(isFresh(life) && worthOf(life) === 0);
  assert.equal(life.weapon, WEAPONS.knife.id);
  assert.equal(due(life), 1);
  const offer = offerOf(life);
  assert.equal(offer.length, 3);
  assert.ok(!choose(life, 40), 'only what is on offer');
  assert.ok(choose(life, offer[1]));
  assert.equal(due(life), 0);
  assert.ok(!choose(life, offerOf(life)[0]), 'and only once a night');
});

test('there is no luck in what is on offer, nothing twice, and everything in the end', () => {
  const play = () => {
    const life = newLife();
    const seen = [];
    for (let i = 0; i < 100 && offerOf(life).length > 0; i++) {
      const offer = offerOf(life);
      assert.equal(new Set(offer).size, offer.length);
      for (const c of offer) assert.ok(c >= LEARN ? (life.upgrades & (1 << (c - LEARN))) === 0 : !owns(life, c), 'they have it already');
      seen.push(offer.join());
      assert.ok(choose(life, offer[i % offer.length]));
      life.nights++;
    }
    assert.equal(due(life), 0, 'nothing left to choose');
    assert.equal(thingsOf(life).length, THINGS.length);
    assert.equal(life.upgrades, 2 ** UPGRADES.length - 1);
    return seen;
  };
  assert.deepEqual(play(), play());
});

test('what is new goes on, and when it is gone the best of the rest takes its place', () => {
  const life = rich('collar', 'grille', 'bat');
  assert.deepEqual([life.kit[0], WEAPONS.bat.id], [1, life.weapon], 'the first one stays on');
  wear(life, [2, 0, 0, 0], WEAPONS.sword.id);
  assert.deepEqual([life.kit[0], life.weapon], [2, FIRST], 'nobody carries what they do not own');
  wear(life, [2, 0, 0, 0], WEAPONS.bat.id);
  lose(life, thing('grille'));
  lose(life, thing('bat'));
  assert.deepEqual([life.kit[0], life.weapon], [1, FIRST]);
});

test('whatever a page sends, nobody gets more than they could have', () => {
  assert.deepEqual(fitLife(null), newLife());
  assert.deepEqual(fitLife({ owned: 'all', upgrades: -4, kit: 'x', weapon: {} }), newLife());
  const life = fitLife({ nights: 3, wins: 99, picks: 50, owned: 1e12, upgrades: 1e12, kit: [9, 1, 1, 1], weapon: 77 });
  assert.ok(life.wins <= 3 && life.picks <= 4 && life.upgrades < 2 ** UPGRADES.length && life.kit[0] === 0 && life.weapon === FIRST);
  const good = rich('vest', 'axe');
  good.nights = 4;
  good.picks = 2;
  assert.deepEqual(fitLife(JSON.parse(JSON.stringify(good))), good);
});

test('every upgrade changes something, and nothing changes without one', () => {
  const none = perksOf(0);
  for (const k of ['regen', 'run', 'step', 'skull', 'bones', 'bleed', 'aid']) assert.equal(none[k], 1);
  UPGRADES.forEach((u, i) => assert.notDeepEqual(perksOf(1 << i), none, u.key));
});

// ---------------------------------------------------------------- the morning after

test('finished: the winner takes everything, and the life is over', () => {
  const [a, b] = [rich('bat'), rich('vest', 'axe')];
  b.nights = 5;
  const news = settle([{ id: 2, life: b, how: 'dead', by: 1 }, { id: 1, life: a, how: 'won', by: -1 }]);
  assert.deepEqual(b, newLife());
  assert.ok(owns(a, thing('vest')) && owns(a, thing('axe')) && a.kills === 1 && a.wins === 1 && a.nights === 1);
  assert.equal(news[0].over.nights, 5);
  assert.deepEqual(news[1].got, news[0].lost);
});

test('spared: one thing changes hands, the best that the winner does not have', () => {
  const [a, b] = [rich('axe'), rich('vest', 'axe')];
  settle([{ id: 2, life: b, how: 'spared', by: 1 }, { id: 1, life: a, how: 'won', by: -1 }]);
  assert.ok(owns(a, thing('vest')) && !owns(b, thing('vest')) && owns(b, thing('axe')));
  assert.ok(a.spared === 1 && a.kills === 0 && b.nights === 1 && isKind(a));
});

test('an accident costs the best thing and never the life; a draw costs nothing', () => {
  const [a, b] = [rich('vest', 'collar'), rich('axe')];
  const news = settle([{ id: 1, life: a, how: 'lost', by: -1 }, { id: 2, life: b, how: 'away', by: -1 }]);
  assert.deepEqual([news[0].lost, news[1].lost], [[thing('vest')], []]);
  assert.ok(owns(a, thing('collar')) && owns(b, thing('axe')) && news[0].over === null);
});

test('whoever takes everything can lose it all the same night', () => {
  const [a, b, c] = [rich('vest'), rich('axe'), newLife()];
  settle([{ id: 1, life: a, how: 'dead', by: 2 }, { id: 2, life: b, how: 'dead', by: 3 }, { id: 3, life: c, how: 'won', by: -1 }]);
  assert.ok(owns(c, thing('vest')) && owns(c, thing('axe')) && c.kills === 1);
  assert.deepEqual([a, b], [newLife(), newLife()]);
});

test('the street: ten nights in real places, the boss at the end, and harder every time round', () => {
  for (let n = 0; n < 40; n++) {
    const night = streetOf(n);
    assert.ok(MAPS[night.map], `${night.map} exists`);
    assert.equal(night.boss, n % 10 === 9);
    assert.ok(night.who.length >= 1 && night.who.every((w) => w.level >= 0 && w.level <= 3 && w.life.weapon >= 0));
    assert.deepEqual(night, streetOf(n), 'no luck');
  }
  assert.ok(streetOf(10).who[0].level > streetOf(0).who[0].level);
  for (let l = 1; l < 4; l++) assert.ok(worthOf(botLife(l)) > worthOf(botLife(l - 1)));
});

test('word gets round: who is let go depends on what they have done', () => {
  const [cold, kind, killer] = [newLife(), { ...newLife(), spared: 2 }, { ...newLife(), kills: 3, spared: 1 }];
  assert.ok(letsGo(0, killer, 0), 'a tourist never finishes anybody');
  assert.ok(!letsGo(1, cold, 0) && letsGo(1, cold, 1) && letsGo(1, kind, 0));
  assert.ok(!letsGo(2, cold, 3) && letsGo(2, kind, 1) && !letsGo(2, kind, 0) && !letsGo(2, killer, 5));
  assert.ok(!letsGo(3, { ...kind, kills: 1 }, 9) && letsGo(3, kind, 1));
});

test('the book remembers the last lives and the best one, and pulling the plug does not help', () => {
  const book = newBook();
  for (let i = 1; i <= LIFE.past + 3; i++) bury(book, { ...rich('vest'), wins: i === 4 ? 50 : i, nights: 60 }, 'Kev', 'cut');
  assert.equal(book.past.length, LIFE.past);
  assert.ok(book.best.wins === 50 && book.past[0].wins === LIFE.past + 3);
  book.life = rich('vest', 'axe');
  assert.equal(comeHome(book), null, 'was at home');
  book.out = 1;
  assert.deepEqual([comeHome(book), owns(book.life, thing('axe')), book.out], [{ lost: thing('axe'), over: false }, false, 0]);
  book.out = 2;
  assert.ok(comeHome(book).over && isFresh(book.life) && book.past[0].how === 'left');
  assert.deepEqual(fitBook(JSON.parse(JSON.stringify(book))), book);
  assert.deepEqual(fitBook({ life: 7, past: 'x', best: [], out: 9 }).past, []);
});

// ---------------------------------------------------------------- on the floor

const beaten = (o = {}) => duel({ mercy: LIFE.floor, secs: 1.2, A: heavy(0, 'neckR'), ...o });

test('a blow that would kill only floors them: alive, head on, at the mercy of whoever did it', () => {
  const r = beaten();
  const beat = r.first('beat');
  assert.ok(beat && beat.f === r.b.id && beat.by === r.a.id && beat.s === LIFE.floor);
  assert.ok(r.b.alive && r.b.floor > 0 && r.b.mercy === r.a.id && (r.b.off & 1) === 0 && !r.saw('die'));
  assert.ok(r.sim.beatenBy(r.a) === r.b);
  assert.ok(r.sim.beatenBy(r.b) === null);
});

test('the next blow of the winner ends it', () => {
  const r = beaten({ secs: 3.4, A: [...heavy(0, 'neckR'), [1.6, attack('legs')], [2.4, attack('legs')]] });
  const end = r.first('die');
  assert.ok(end && end.f === r.b.id && end.by === r.a.id && !r.b.alive, 'finished');
  assert.ok(end.t > r.first('beat').t + 0.3);
});

test('the swing that floors somebody finishes nobody, however far it goes', () => {
  for (const [a, A] of [['axe', heavy(0, 'neckR')], ['sword', heavy(0, 'neckR')], ['pike', [[0, attack('chest')]]], ['shotgun', [[0, attack('chest')]]]]) {
    const r = beaten({ a, A, secs: 1.4, setup: (sim, f, v) => (v.blood = 1) });
    assert.ok(r.saw('beat') && !r.saw('die') && r.b.floor > 0, a);
  }
});

test('Grab beside them lets them go, but not from across the street', () => {
  const r = duel({ mercy: LIFE.floor, d: 1.7, secs: 0.7, setup: (sim, a, b) => (b.blood = 1), A: [[0, attack('chest')]] });
  const { sim, a, b } = r;
  const grab = () => {
    a.input.buttons |= BTN.GRAB;
    sim.step();
    a.input.buttons &= ~BTN.GRAB;
    sim.step();
  };
  assert.ok(sim.beatenBy(a) === null, 'the stab has thrown them too far');
  grab();
  assert.ok(b.floor > 0 && !b.spared);
  for (let i = 0; i < 3 / DT && !sim.beatenBy(a); i++) {
    const [x, , z] = b.middle();
    const d = Math.hypot(x - a.pelvis.x, z - a.pelvis.z);
    walk((x - a.pelvis.x) / d, (z - a.pelvis.z) / d)(a.input);
    sim.step();
  }
  assert.ok(sim.beatenBy(a) === b);
  sim.events.length = 0;
  grab();
  const spare = sim.events.find((e) => e.k === 'spare');
  assert.ok(spare && spare.f === b.id && spare.by === a.id);
  assert.ok(!b.alive && b.spared && !sim.events.some((e) => e.k === 'die'));
});

test('nobody makes up their mind: they get away with it', () => {
  const r = beaten({ secs: LIFE.floor + 1.6 });
  const spare = r.first('spare');
  assert.ok(spare && spare.by === -1 && Math.abs(spare.t - r.first('beat').t - LIFE.floor) < 0.1);
});

test('nobody else can hurt them or finish them, and they do not bleed to death meanwhile', () => {
  const r = beaten({ secs: 1.2 });
  const c = r.sim.spawn({ pid: 3, p: [r.b.pelvis.x + 1.2, 0, r.b.pelvis.z + 1], weapon: 'axe' });
  const { blood } = r.b;
  r.sim.wound(r.b, { part: PART.CHEST, dmg: 90, kind: 'cut', d: [1, 0, 0], p: r.b.middle(), by: c.id, w: WEAPONS.axe.id, heavy: true, knock: 2 });
  for (let i = 0; i < 1 / DT; i++) r.sim.step();
  assert.ok(r.b.alive && r.b.floor > 0 && r.b.blood === blood);
});

/** Somebody lies on the floor, the winner walks up to d metres from them and strikes: how many blows until it is over? */
function blowsToFinish(a, blow, d, setup) {
  let n = 0;
  let end = 0;
  duel({ a, d: 1.5, secs: 4.4, mercy: LIFE.floor, setup: (sim, f, foe) => {
    sim.kill(foe, 'cut', f.id, WEAPONS.sword.id);
    setup?.(sim, f);
    const step = sim.step.bind(sim);
    let t = 0;
    sim.step = () => {
      t += DT;
      const { input } = f;
      const dx = foe.chest.x - f.pelvis.x;
      const dz = foe.chest.z - f.pelvis.z;
      const gap = Math.hypot(dx, dz);
      const k = t < 1.1 ? Math.max(-1, Math.min(1, (gap - d) * 3)) : 0;
      Object.assign(input, { target: foe.id, yaw: Math.atan2(dx, dz), mx: (dx / gap) * k, mz: (dz / gap) * k });
      if (t > 1.2 && foe.alive && !f.act && n < 3 && t > 1.2 + n * 0.9) {
        input.gestures.push({ ...blow, yaw: input.yaw });
        n++;
      }
      step();
      if (!foe.alive && !end) end = n;
    };
  } });
  return end || 9;
}

test('whatever the winner holds, a blow at somebody on the floor reaches them: they go down on a knee for it', () => {
  const stab = { kind: 'tap', ax: 0, ay: 0.2 };
  const cut = { kind: 'slash', ax: 0.45, ay: 0.3, bx: -0.45, by: 0.1 };
  const down = { kind: 'slash', ax: 0, ay: 0.95, bx: 0, by: 0 };
  for (const [key, w] of Object.entries(WEAPONS)) {
    if (w.kind === 'bomb') continue; // it goes off a second later, wherever it has rolled to
    for (const d of [0.9, 1.3]) for (const blow of [stab, cut, down]) {
      const n = blowsToFinish(key, blow, d);
      assert.ok(n <= (key === 'fists' ? 2 : 1), `${key}, ${blow.kind} from ${d} m: ${n} blows`);
    }
  }
  const lose = (...parts) => (sim, f) => parts.forEach((i) => sim.sever(f, i, [f.chest.x, f.chest.y, f.chest.z], [0, -1, 0], -1, 0));
  assert.ok(blowsToFinish('knife', stab, 1, lose(PART.FORE_L)) <= 1, 'one arm');
  assert.ok(blowsToFinish('knife', stab, 1, lose(PART.FORE_L, PART.FORE_R)) <= 2, 'none: that leaves the boot');
});

test('any button on the floor is a plea, but not every one of a hundred', () => {
  const B = [];
  for (let t = 1; t < 3; t += 0.1) B.push(...tap(t, BTN.GRAB).map(([at, act], i) => [at + i * 0.0, act]));
  const r = beaten({ secs: 3, B });
  const begs = r.log.filter((e) => e.k === 'beg');
  assert.ok(begs.length >= 2 && begs.length <= 4, `${begs.length} pleas`);
  assert.equal(r.b.begs, begs.length);
  assert.ok(r.b.floor > 0, 'and they do not get up by themselves');
});

test('an accident is an accident: the river asks nobody', () => {
  const r = duel({ mercy: LIFE.floor, secs: 0.2, setup: (sim, a, b) => sim.kill(b, 'thames', a.id, 0) });
  assert.ok(!r.b.alive && r.saw('die') && !r.saw('beat'));
});

test('if the winner goes down before deciding, the beaten one is off the hook', () => {
  const r = beaten({ secs: 1.2 });
  r.sim.kill(r.a, 'fall', -1, 0);
  r.sim.step();
  assert.ok(r.b.spared && !r.b.alive);
});

test('without One Life beaten is dead, as ever', () => {
  const r = duel({ secs: 1.2, A: heavy(0, 'neckR') });
  assert.ok(!r.b.alive && r.saw('die') && !r.saw('beat'));
});

test('a backup knife comes out once, with whatever hand is left', () => {
  const r = duel({ secs: 2.4, setup: (sim, a, b) => {
    b.perks.backup = 1;
    sim.sever(b, PART.ARM_R, [0, 1, 0], [1, 0, 0], a.id, 2);
  } });
  assert.deepEqual([r.b.weapon?.w.key, r.b.hand, r.b.perks.backup], ['knife', -1, 0]);
});

// ---------------------------------------------------------------- a whole night

const night = (lives) => {
  const m = new Match({ mode: 'life', target: 1, map: 'pub', seats: lives.map((life, i) => ({ id: i + 1, team: -1, bot: null, life })) });
  for (let i = 0; i < (TIMES.countdown + 1) / DT && m.phase !== PHASE.FIGHT; i++) m.step();
  assert.equal(m.phase, PHASE.FIGHT);
  return m;
};
const steps = (m, secs, done = () => false) => {
  for (let i = 0; i < secs / DT && !done(); i++) m.step();
};
const floor = (m, id, by) => m.sim.kill(m.seat(id).body, 'cut', m.seat(by).body.id, WEAPONS.sword.id);

test('a night: everybody brings what they own, one round, and the lives are settled at once', () => {
  const lives = [rich('vest', 'sword'), rich('axe')];
  const m = night(lives);
  assert.deepEqual(m.seats.map((s) => s.body.weapon.w.key), ['sword', 'axe']);
  assert.ok(m.sim.items.length === 0 && m.seat(1).body.kit[1] > 0);
  floor(m, 2, 1);
  m.step();
  assert.equal(m.phase, PHASE.FIGHT, 'the winner still has to decide');
  m.sim.kill(m.seat(2).body, 'cut', m.seat(1).body.id, 1, false, true);
  m.step();
  assert.equal(m.phase, PHASE.ROUND_OVER);
  assert.ok(owns(lives[0], thing('axe')) && isFresh(lives[1]));
  assert.deepEqual(m.news.map((n) => [n.id, n.how, n.by]), [[2, 'dead', 1], [1, 'won', -1]]);
  assert.deepEqual([m.seat(1).stats.beaten, m.seat(1).stats.spared], [1, 0]);
  steps(m, TIMES.over + 1, () => m.phase === PHASE.MATCH_OVER);
  assert.equal(m.phase, PHASE.MATCH_OVER, 'one round is one night');
});

test('there is no way out of a night that costs nothing: not before the first blow, and not by calling it off', () => {
  const lives = [rich('bat'), rich('axe', 'vest'), rich('sword')];
  const m = new Match({ mode: 'life', map: 'pub', seats: lives.map((life, i) => ({ id: i + 1, life })) });
  m.step();
  assert.equal(m.phase, PHASE.COUNTDOWN);
  m.leave(2);
  steps(m, TIMES.countdown + 0.5, () => false);
  floor(m, 3, 1);
  m.sim.kill(m.seat(3).body, 'cut', m.seat(1).body.id, 1, false, true);
  m.step();
  assert.equal(m.phase, PHASE.ROUND_OVER);
  assert.ok(!owns(lives[1], thing('axe')) && owns(lives[1], thing('vest')), 'saw who was there and went home: lost the axe');
});

test('with only bots left on the street the night is soon over', () => {
  const lives = [rich('bat'), newLife(), newLife()];
  const m = new Match({ mode: 'life', map: 'pub', seats: lives.map((life, i) => ({ id: i + 1, life, bot: i ? 0 : null })) });
  for (const s of m.seats) if (s.bot) s.bot.think = () => {};
  steps(m, TIMES.countdown + 0.5, () => false);
  m.sim.kill(m.seat(1).body, 'thames', -1, 0, false, true);
  m.step();
  assert.equal(m.phase, PHASE.FIGHT, 'time to see what happened');
  steps(m, TIMES.alone + 0.2, () => m.phase === PHASE.ROUND_OVER);
  assert.equal(m.phase, PHASE.ROUND_OVER);
  assert.ok(m.seats.slice(1).every((s) => s.body.alive));
});

test('letting somebody go counts, and walking out costs', () => {
  const lives = [rich('bat'), rich('axe', 'vest'), rich('sword', 'collar'), rich('cuirass')];
  const before = lives.map(copyOf);
  const m = night(lives);
  floor(m, 2, 1);
  m.step();
  m.sim.spare(m.seat(1).body, m.seat(2).body);
  m.step();
  assert.equal(m.seat(1).stats.spared, 1);
  m.leave(3);
  assert.equal(m.phase, PHASE.FIGHT);
  floor(m, 4, 1);
  m.step();
  m.leave(4);
  m.step();
  assert.equal(m.phase, PHASE.ROUND_OVER);
  assert.ok(!owns(lives[1], thing('axe')) && owns(lives[1], thing('vest')), 'spared: gave the axe');
  assert.ok(!owns(lives[2], thing('sword')) && owns(lives[2], thing('collar')), 'walked out: lost the sword');
  assert.ok(isFresh(lives[3]) && owns(lives[0], thing('cuirass')), 'walked out on the floor: lost it all');
  assert.ok(worthOf(lives[0]) > worthOf(before[0]));
});
