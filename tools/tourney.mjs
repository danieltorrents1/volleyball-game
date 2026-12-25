// Bots against bots without a screen, to check the balance of the game.
//   node tools/tourney.mjs --levels 3,1 --rounds 40 [--map pub] [--arms all] [--mode last] [--seed 1]
// Prints who won how often, how long rounds took, what people died of and how often guards, parries and so on came up.
import { DT, PHASE } from '../shared/constants.js';
import { Match } from '../shared/match.js';
import { WEAPON_LIST } from '../shared/weapons.js';

const args = {};
for (let i = 2; i < process.argv.length; i += 2) args[process.argv[i].slice(2)] = process.argv[i + 1];
const levels = (args.levels || '3,1').split(',').map(Number);
const rounds = +(args.rounds || 40);
const mode = args.mode || 'last';
const seed = +(args.seed || 1);

const m = new Match({ mode, target: mode === 'last' ? 9999 : 9999, map: args.map || 'rotate', arms: args.arms || 'all', seats: levels.map((bot, i) => ({ id: seed * 10 + i, bot, team: mode === 'teams' ? i % 2 : -1 })) });
const wins = levels.map(() => 0);
const how = {};
const weapons = {};
const seen = {};
const lengths = [];
let draws = 0;
let t = 0;
let slowest = 0;
const began = performance.now();
for (let steps = 0; lengths.length < rounds && steps < rounds * 60 * 120; steps++) {
  const before = performance.now();
  const was = m.phase;
  m.step();
  slowest = Math.max(slowest, performance.now() - before);
  t += DT;
  if (m.phase === PHASE.FIGHT && was !== PHASE.FIGHT) t = 0;
  for (const e of m.events) {
    seen[e.k] = (seen[e.k] || 0) + 1;
    if (e.k === 'die' && m.phase !== PHASE.COUNTDOWN) {
      how[e.how] = (how[e.how] || 0) + 1;
      if (e.head) how.HEAD = (how.HEAD || 0) + 1;
      if (e.by >= 0) weapons[WEAPON_LIST[e.w].key] = (weapons[WEAPON_LIST[e.w].key] || 0) + 1;
    }
  }
  if (m.phase === PHASE.ROUND_OVER && was === PHASE.FIGHT) {
    lengths.push(t);
    if (m.winner) wins[m.seats.findIndex((s) => s.id === m.winner.id)]++;
    else draws++;
  }
}
lengths.sort((a, b) => a - b);
const n = lengths.length;
console.log(`levels ${levels}  wins ${wins}  draws ${draws}  rounds ${n}`);
console.log(`seconds per round: median ${lengths[n >> 1]?.toFixed(1)}, shortest ${lengths[0]?.toFixed(1)}, longest ${lengths[n - 1]?.toFixed(1)}`);
console.log('died of', JSON.stringify(how), 'with', JSON.stringify(weapons));
console.log('per round', JSON.stringify(Object.fromEntries(Object.entries(seen).map(([k, v]) => [k, +(v / n).toFixed(1)]))));
console.log(`${((performance.now() - began) / 1000).toFixed(1)} s, slowest step ${slowest.toFixed(1)} ms`);
