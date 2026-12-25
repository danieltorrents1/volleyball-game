// The people who stand about in the menus.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_PLAYERS } from '../shared/constants.js';
import { Parade } from '../client/parade.js';

test('nobody is hidden behind somebody else, however many they are', () => {
  for (let n = 1; n <= MAX_PLAYERS; n++) {
    const parade = new Parade();
    parade.show(Array.from({ length: n }, (_, i) => ({ id: i + 1, name: `N${i}`, color: i, hat: i, skin: 0, team: -1 })));
    const at = [...parade.people.values()].map((p) => p.home[0]).sort((a, b) => a - b);
    assert.equal(at.length, n);
    for (let i = 1; i < n; i++) assert.ok(at[i] - at[i - 1] > 0.4, `${n} people: two of them ${(at[i] - at[i - 1]).toFixed(2)} m apart, seen from the front`);
    assert.ok(Math.abs(at[0] + at[n - 1]) < 0.01, `${n} people stand in the middle`);
  }
});
