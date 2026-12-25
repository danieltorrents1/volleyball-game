// Are all weapons and all arenas fair? A net for big mistakes, like bots.test.js. The fine measuring: tools/balance.mjs, tools/tourney.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MAP_LIST } from '../shared/maps.js';
import { WEAPON_LIST } from '../shared/weapons.js';
import { bout, series } from '../tools/tourney.mjs';

const pc = (v) => `${Math.round(v * 100)}%`;

test('no weapon is hopeless against the sword, and none makes it hopeless', () => {
  const total = { won: 0, of: 0 };
  for (const w of WEAPON_LIST.slice(1)) {
    if (w.key === 'sword') continue;
    const r = series({ level: 3, weapon: w.key }, { level: 3 }, { bouts: 2, rounds: 6, seed: 6 });
    assert.ok(r.share >= 0.1 && r.share <= 0.9, `${w.key} won ${pc(r.share)}`);
    total.won += r.share * r.of;
    total.of += r.of;
  }
  const all = total.won / total.of;
  assert.ok(all > 0.35 && all < 0.65, `all others together won ${pc(all)}`);
});

test('in every arena somebody is left standing, and it is people who end most lives', () => {
  for (const { key } of MAP_LIST) {
    const r = bout({ who: [2, 2, 2].map((level) => ({ level })), rounds: 5, map: key, arms: 'all', seed: 12 });
    assert.ok(r.draws <= 1, `${key}: ${r.draws} of ${r.n} rounds without a winner`);
    const own = Object.entries(r.deaths).filter(([k]) => /thames|road|fall|train|hand|sign|nicked/.test(k)).reduce((sum, [, n]) => sum + n, 0);
    const all = Object.values(r.deaths).reduce((sum, n) => sum + n, 0);
    assert.ok(own <= all * 0.5, `${key}: ${own} of ${all} were killed by the place itself`);
  }
});
