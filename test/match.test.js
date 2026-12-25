// Whole matches, played by nobody or by bots: rounds, scores, draws, people who leave, and no luck anywhere.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DT, PHASE } from '../shared/constants.js';
import { Match, TIMES, stopsOf } from '../shared/match.js';

const seats = (n, o = {}) => Array.from({ length: n }, (_, i) => ({ id: i + 1, bot: null, ...o, team: o.teams ? i % 2 : -1 }));
const until = (m, done, most = 60) => {
  for (let i = 0; i < most / DT && !done(m); i++) m.step();
  assert.ok(done(m), `gave up in phase ${m.phase} after ${most} s`);
};
const fight = (m) => until(m, () => m.phase === PHASE.FIGHT, TIMES.countdown + 1);
const kill = (m, id, by = -1) => m.sim.kill(m.seat(id).body, 'cut', by < 0 ? -1 : m.seat(by).body.id, 2);

test('last orders: a point for the last one standing, and whoever has enough of them wins', () => {
  const m = new Match({ mode: 'last', target: 3, map: 'shop', seats: seats(3) });
  assert.equal(m.phase, PHASE.COUNTDOWN);
  for (let r = 1; r <= 3; r++) {
    fight(m);
    assert.equal(m.round, r);
    kill(m, 1, 2);
    m.step();
    assert.equal(m.phase, PHASE.FIGHT, 'two are left');
    kill(m, 3, 2);
    m.step();
    assert.equal(m.phase, PHASE.ROUND_OVER);
    assert.deepEqual(m.winner, { id: 2, team: -1, kind: 'round' });
    assert.equal(m.seat(2).score, r);
    if (r < 3) until(m, () => m.phase === PHASE.COUNTDOWN, TIMES.over + 1);
  }
  until(m, () => m.phase === PHASE.MATCH_OVER, TIMES.over + 1);
  assert.deepEqual(m.winner, { id: 2, team: -1, kind: 'match' });
  assert.equal(m.seat(2).stats.kills, 6);
  assert.ok(Array.isArray(m.awards));
});

test('both gone in the same moment: nobody gets the point', () => {
  const m = new Match({ mode: 'last', target: 3, map: 'shop', seats: seats(2) });
  fight(m);
  kill(m, 1, 2);
  kill(m, 2, 1);
  m.step();
  assert.equal(m.phase, PHASE.ROUND_OVER);
  assert.equal(m.winner, null);
  assert.deepEqual(m.seats.map((s) => s.score), [0, 0]);
});

test('teams: the whole side gets the point, and friends cannot hurt each other', () => {
  const m = new Match({ mode: 'teams', target: 3, map: 'shop', seats: seats(4, { teams: true }) });
  fight(m);
  const [a, , c] = m.seats.map((s) => s.body);
  assert.equal(a.team, c.team);
  assert.ok(!m.sim.enemies(a, c));
  kill(m, 2, 1);
  kill(m, 4, 1);
  m.step();
  assert.deepEqual(m.seats.map((s) => s.score), [1, 0, 1, 0]);
  assert.equal(m.winner.team, 0);
});

test('rush hour: back after a moment, protected for a moment, and the kills count', () => {
  const m = new Match({ mode: 'rush', target: 10, map: 'shop', seats: seats(2) });
  fight(m);
  for (let k = 1; k <= 10; k++) {
    kill(m, 1, 2);
    m.step();
    assert.equal(m.seat(2).score, k);
    if (k === 10) break;
    until(m, () => m.seat(1).body.alive, TIMES.respawn + 1);
    assert.ok(m.seat(1).body.protect > 0);
  }
  assert.equal(m.phase, PHASE.ROUND_OVER);
  until(m, () => m.phase === PHASE.MATCH_OVER, TIMES.over + 1);
  assert.equal(m.winner.id, 2);
});

test('zone dash: every kill is the next stop and its weapon; a careless death is one stop back', () => {
  const m = new Match({ mode: 'ladder', target: 6, map: 'shop', seats: seats(2) });
  const stops = stopsOf(6);
  fight(m);
  assert.equal(m.seat(2).body.w.key, stops[0].weapon);
  kill(m, 1, 2);
  m.step();
  assert.equal(m.seat(2).body.w.key, stops[1].weapon);
  kill(m, 2);
  m.step();
  assert.equal(m.seat(2).score, 0);
});

test('people come and go in the middle of it', () => {
  const m = new Match({ mode: 'last', target: 3, map: 'shop', seats: seats(3) });
  fight(m);
  m.leave(3);
  m.step();
  assert.equal(m.phase, PHASE.FIGHT);
  m.join({ id: 9 });
  assert.equal(m.seat(9).body, null, 'waits for the next round');
  m.leave(1);
  m.step();
  assert.equal(m.phase, PHASE.ROUND_OVER);
  assert.equal(m.winner.id, 2);
  until(m, () => m.phase === PHASE.FIGHT, 12);
  assert.ok(m.seat(9).body.alive);
  m.leave(2);
  m.leave(9);
  for (let i = 0; i < 900; i++) m.step();
  assert.equal(m.phase, PHASE.MATCH_OVER, 'an empty house closes');
});

test('the same start gives the same match, down to the last bone', () => {
  const play = () => {
    const m = new Match({ mode: 'last', target: 3, map: 'shop', seats: [{ id: 1, bot: 2 }, { id: 2, bot: 1 }] });
    let sum = 0;
    for (let i = 0; i < 1500; i++) {
      m.step();
      for (const f of m.sim.fighters) for (const b of f.parts) sum = (sum * 31 + b.x * 1000 + b.y * 100 + b.qw) % 1e9;
    }
    return [sum, m.round, ...m.seats.map((s) => s.stats.damage)];
  };
  assert.deepEqual(play(), play());
});
