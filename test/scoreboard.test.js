// The board over the gates of the Cage (shared/scoreboard.js) and the border of the safe streets as it is drawn (town-cage-border.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { scoreboardOf } from '../shared/scoreboard.js';
import { WAYS, zoneAt } from '../shared/town.js';
import { borderLines, crossings } from '../client/render/arenas/town-cage-border.js';

const champ = { id: 5, name: 'Gurpreet', run: 3, look: 12, skin: 2, color: 1 };
const on = (o) => ({ a: { id: 1, name: 'Ayaan', color: 6, run: 0 }, b: { id: 5, name: 'Gurpreet', color: 1, run: 3 }, kind: 1, phase: 'fight', left: 97, won: -1, crowd: 9, purse: 84, show: false, ...o });
const board = (o) => scoreboardOf({ on: null, list: [], open: [], champ, fence: [], shut: false, ...o });

test('the board says who holds the Cage, who fights and what comes next', () => {
  const quiet = board({});
  assert.deepEqual([quiet.sides.length, quiet.holder.name, quiet.holder.note, quiet.light, quiet.clock], [0, 'Gurpreet', '3 in a row', 'go', '']);
  assert.match(quiet.foot, /step up/i);
  assert.match(board({ list: [{ a: 'Hodan', b: 'Late Lola', kind: 0 }] }).foot, /^Next: Hodan v Late Lola, /);
  assert.equal(board({ on: on({ phase: 'count', left: 3 }) }).light, 'wait');
  const fight = board({ on: on({}) });
  assert.deepEqual([fight.light, fight.clock, fight.late, fight.small, fight.sides.map((s) => s.name)], ['stop', '1:37', false, '84 Ps', ['Ayaan', 'Gurpreet']]);
  assert.ok(fight.lit > quiet.lit, 'the floodlights go up for a bout');
  assert.deepEqual([board({ on: on({ left: 9 }) }).clock, board({ on: on({ left: 9 }) }).late], ['0:09', true]);
});

test('once it is over the board points at whoever won, and at nobody after a draw', () => {
  const won = board({ on: on({ phase: 'over', left: 4, won: 0 }) });
  assert.deepEqual([won.winner, won.clock, won.sides.map((s) => s.won)], [0, '', [1, -1]]);
  const drawn = board({ on: on({ phase: 'over', left: 4 }) });
  assert.deepEqual([drawn.winner, drawn.big, drawn.sides.map((s) => s.won)], [-1, 'Nobody', [0, 0]]);
});

test('wherever a path leaves the safe streets, the ground says so', () => {
  const words = crossings();
  const far = [];
  for (const [i, j, l] of WAYS.edges) {
    const [p, q] = [WAYS.nodes[i], WAYS.nodes[j]];
    let was = null;
    for (let k = 0; k <= l * 10; k++) {
      const at = [p[0] + ((q[0] - p[0]) * k) / (l * 10), p[1] + ((q[1] - p[1]) * k) / (l * 10)];
      const now = zoneAt(at[0], 0, at[1]);
      if (was !== null && was !== now && (was === 'road' || now === 'road') && !words.some((w) => Math.hypot(w.p[0] - at[0], w.p[1] - at[1]) < 4.2)) far.push(at);
      was = now;
    }
  }
  assert.deepEqual(far, []);
  for (const { a, b, out } of borderLines()) {
    const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    assert.equal(zoneAt(m[0] + out[0] * 0.2, 0, m[1] + out[1] * 0.2), 'road');
    assert.equal(zoneAt(m[0] - out[0] * 0.2, 0, m[1] - out[1] * 0.2), 'safe');
  }
});
