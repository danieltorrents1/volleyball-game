// Is it a good fight? Bots fight bots, the same fights every time: the better one wins, equals are equal, whoever knows only
// one trick loses, and everything the game can do does happen. Weapons and arenas: fair.test.js, so that both run side by side.
// These are few rounds with wide margins, a net for big mistakes. The fine measuring is done by tools/tourney.mjs and tools/balance.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { bout, series, setsWon } from '../tools/tourney.mjs';

const pc = (v) => `${Math.round(v * 100)}%`;

test('the better one wins, and the bigger the difference, the more often', () => {
  const over = (a, b) => series({ level: a }, { level: b }, { bouts: 2, rounds: 14, seed: 3 }).share;
  const beginner = over(3, 0);
  const middling = over(2, 0);
  assert.ok(beginner > 0.75, `the best against a beginner: ${pc(beginner)}`);
  assert.ok(middling > 0.6, `the second best against a beginner: ${pc(middling)}`);
  assert.ok(setsWon(beginner) > 0.95, 'and over five rounds there is no doubt');
});

test('equals are equal, whoever stands where, and their fights are neither over at once nor endless', () => {
  const r = bout({ who: [{ level: 3 }, { level: 3 }], rounds: 30, seed: 11 });
  assert.ok(r.share > 0.25 && r.share < 0.75, `the first of them won ${pc(r.share)}`);
  assert.ok(r.median > 9 && r.median < 45, `half of the rounds took more than ${r.median.toFixed(1)} s`);
  assert.ok(r.blood < 0.8, `whoever drew first blood won ${pc(r.blood)}: too often to go on fighting`);
  assert.ok(r.draws <= 4, `${r.draws} draws`);
});

test('nobody wins with one trick', () => {
  for (const trick of ['cuts', 'heavies', 'blocks', 'butts', 'kicks', 'dodges', 'stabs']) {
    const { share } = series({ trick }, { level: 3 }, { bouts: 2, rounds: 6, seed: 4 });
    assert.ok(share <= 0.45, `${trick} and nothing else won ${pc(share)}`);
  }
});

test('everything there is to do gets done', () => {
  const seen = {};
  const watch = (o) => {
    for (const [k, n] of Object.entries(bout(o).seen)) seen[k] = (seen[k] || 0) + n;
  };
  watch({ who: [{ level: 3 }, { level: 3 }], rounds: 12, seed: 21 });
  watch({ who: [{ level: 3, weapon: 'fists' }, { level: 3, weapon: 'fists' }], rounds: 6, seed: 22 });
  watch({ who: [3, 2, 2, 1].map((level) => ({ level })), rounds: 6, map: 'rotate', arms: 'all', seed: 23 });
  watch({ who: [{ level: 2, weapon: 'pistol' }, { level: 3 }], rounds: 3, seed: 24 });
  for (const k of ['parry', 'block', 'dodge', 'duck', 'leap', 'butt', 'counter', 'clash', 'heave', 'slip', 'stoop', 'grab', 'disarm', 'sever', 'injury', 'aid', 'hyped', 'shot', 'throw', 'doner']) {
    assert.ok(seen[k] > 0, `nobody ever did it: ${k}. Seen: ${Object.keys(seen).join(' ')}`);
  }
});
