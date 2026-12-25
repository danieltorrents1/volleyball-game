// Rep, titles and tasks: earned by skill, the same for everybody, and worth nothing in a fight.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEEDS, earn, fitProfile, MASTERY, newProfile, RANKS, stepOf, TASKS, tasksOf, todayOf } from '../shared/progress.js';
import { Match } from '../shared/match.js';

const play = (stats, more = {}) => ({ stats, won: false, day: 20000, against: -1, ...more });

test('titles come in order, and one good match does not make a legend', () => {
  for (const list of [RANKS, MASTERY]) list.forEach((r, i) => i && assert.ok(r.at > list[i - 1].at, r.name));
  assert.deepEqual(stepOf(RANKS, 0), { index: 0, name: 'New Face', at: 0, next: 80 });
  assert.equal(stepOf(RANKS, 80).name, 'Seen About');
  assert.equal(stepOf(RANKS, 1e6).next, null);
  const best = Object.fromEntries(DEEDS.map((d) => [d.by, 1000]));
  const { rep } = earn(newProfile(), play(best, { won: true }));
  assert.ok(rep > 100 && rep < 300, `${rep}`);
});

test('timing earns more than killing, people more than bots, and a hard bot more than a soft one', () => {
  const rep = (stats, more) => earn(newProfile(), play(stats, { day: 20001, ...more })).rep;
  assert.ok(rep({ counters: 3 }) > rep({ kills: 3 }));
  assert.ok(rep({ kills: 5 }) > rep({ kills: 5 }, { against: 3 }));
  assert.ok(rep({ kills: 5 }, { against: 3 }) > rep({ kills: 5 }, { against: 0 }));
  assert.ok(rep({ kills: 5 }, { won: true }) > rep({ kills: 5 }));
});

test('three tasks a day, one of each kind, not the same as the day before, and all of them get their turn', () => {
  const seen = new Set();
  for (let day = 20000; day < 20060; day++) {
    const now = tasksOf(day);
    assert.equal(now.length, 3);
    now.forEach((t, i) => assert.ok(TASKS[i].includes(t)));
    const next = tasksOf(day + 1);
    assert.ok(now.every((t, i) => t !== next[i]), `day ${day}`);
    now.forEach((t) => seen.add(t.key));
  }
  assert.equal(seen.size, 12);
});

test('a task grows over several matches, pays once, and starts again the next day', () => {
  let day = 20000;
  while (!tasksOf(day).some((t) => t.key === 'parry')) day++;
  const p = newProfile();
  const at = tasksOf(day).findIndex((t) => t.key === 'parry');
  assert.equal(earn(p, play({ parries: 6 }, { day })).tasks[at].n, 6);
  assert.equal(todayOf(p, day)[at].n, 6);
  const second = earn(p, play({ parries: 6 }, { day }));
  assert.ok(second.tasks[at].fresh && second.tasks[at].done);
  const third = earn(p, play({ parries: 6 }, { day }));
  assert.ok(third.tasks[at].done && !third.tasks[at].fresh);
  assert.equal(second.rep - third.rep, tasksOf(day)[at].rep);
  assert.equal(todayOf(p, day + 1).reduce((n, t) => n + t.n, 0), 0);
  assert.equal(p.matches, 3);
});

test('what a phone has stored is repaired, not trusted', () => {
  assert.deepEqual(fitProfile(null), newProfile());
  assert.deepEqual(fitProfile('rubbish'), newProfile());
  const p = fitProfile({ rep: -5, wins: 'many', matches: 12.7, arms: { sword: 4, spoon: 9, bat: NaN }, todo: { parry: 1e6, sing: 3 }, day: 20000 });
  assert.equal(p.rep, 0);
  assert.equal(p.wins, 0);
  assert.equal(p.matches, 12);
  assert.deepEqual(p.arms, { sword: 4 });
  assert.deepEqual(p.todo, { parry: 10 });
  const q = newProfile();
  earn(q, play({ kills: 2, arms: { sword: 2 } }, { won: true }));
  assert.deepEqual(fitProfile(JSON.parse(JSON.stringify(q))), q);
});

test('a match keeps every number that progress asks for', () => {
  const { stats } = new Match({ mode: 'last', map: 'tube', target: 3, arms: 'all', seats: [{ id: 1 }, { id: 2 }] }).seats[0];
  for (const by of [...DEEDS.map((d) => d.by), ...TASKS.flat().map((t) => t.by).filter((k) => k !== 'wins')]) assert.ok(by in stats, by);
});
