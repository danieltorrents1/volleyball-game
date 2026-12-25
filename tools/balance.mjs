// Every weapon against every other one, bots of equal skill, both ways round: is there one that everybody would have to take?
//   node tools/balance.mjs [--rounds 30] [--level 3] [--weapons knife,sword,...] [--maps shop,estate] [--seed 1] [--cores 3]
//   ... --only bat to see just the pairs with that one in them
//   ... --try WEAPONS.bat.dmg=26,WEAPONS.sword.windup=0.4 to see what other numbers would do, without touching the files
// Prints the share of the rounds the weapon on the left wins against the one above it, and its average against all others.
// Each weapon has its own style, so a single pairing may lean to one side; the averages must not.
// 30 rounds for each of the 66 pairs take about a minute on three cores, and make an average right to within 5%.
import { fork } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { WEAPON_LIST } from '../shared/weapons.js';
import { bout, tryOut } from './tourney.mjs';

/** One pairing: how often a wins and how often b does, and how long the rounds took. */
function pairing({ a, b, rounds, level, maps, seed }) {
  const out = { a, b, won: 0, lost: 0, times: [], how: {} };
  maps.forEach((map, i) => {
    for (const turned of [false, true]) {
      const who = [{ level, weapon: a }, { level, weapon: b }];
      const r = bout({ who: turned ? who.reverse() : who, rounds: Math.max(1, Math.round(rounds / maps.length / 2)), map, seed: seed + i * 7 + (turned ? 3 : 0) });
      out.won += r.wins[turned ? 1 : 0];
      out.lost += r.wins[turned ? 0 : 1];
      out.times.push(...r.times);
    }
  });
  return out;
}

if (process.send) {
  // One of the helpers: does what it is told and asks for more.
  process.on('message', (job) => {
    if (job.list) tryOut(job.list);
    else process.send(pairing(job));
  });
  process.send('ready');
} else if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = {};
  for (let i = 2; i < process.argv.length; i += 2) args[process.argv[i].slice(2)] = process.argv[i + 1];
  const keys = args.weapons ? args.weapons.split(',') : WEAPON_LIST.map((w) => w.key).filter((k) => k !== 'fists');
  const common = { rounds: +(args.rounds || 30), level: +(args.level || 3), maps: (args.maps || 'shop,estate').split(','), seed: +(args.seed || 1) };
  const jobs = [];
  keys.forEach((a, i) => keys.slice(i + 1).forEach((b) => (!args.only || a === args.only || b === args.only) && jobs.push({ ...common, a, b })));
  const share = Object.fromEntries(keys.map((k) => [k, {}]));
  const total = Object.fromEntries(keys.map((k) => [k, { won: 0, of: 0, times: [] }]));
  const began = performance.now();
  const helpers = Math.min(jobs.length, +(args.cores || Math.max(1, availableParallelism() - 1)));
  await Promise.all(Array.from({ length: helpers }, () => new Promise((done, fail) => {
    const child = fork(fileURLToPath(import.meta.url));
    const next = () => {
      if (jobs.length) child.send(jobs.shift());
      else {
        child.disconnect();
        done();
      }
    };
    child.on('error', fail);
    child.on('exit', (code) => code && fail(new Error('a helper has fallen over')));
    child.on('message', (r) => {
      if (r === 'ready') {
        if (args.try) child.send({ list: args.try });
        return next();
      }
      const of = Math.max(1, r.won + r.lost);
      share[r.a][r.b] = r.won / of;
      share[r.b][r.a] = r.lost / of;
      total[r.a].won += r.won;
      total[r.b].won += r.lost;
      for (const k of [r.a, r.b]) {
        total[k].of += r.won + r.lost;
        total[k].times.push(...r.times);
      }
      return next();
    });
  })));
  const pc = (v) => (v === undefined ? '.' : (v * 100).toFixed(0)).padStart(5);
  console.log(`${'wins of'.padEnd(9)} v${keys.map((k) => k.slice(0, 4).padStart(5)).join('')}   all   seconds`);
  for (const a of args.only ? [args.only] : keys) {
    const t = total[a];
    t.times.sort((x, y) => x - y);
    console.log(`${a.padEnd(9)}  ${keys.map((b) => pc(share[a][b])).join('')} ${pc(t.won / Math.max(1, t.of))}   ${t.times[t.times.length >> 1].toFixed(0)}`);
  }
  if (args.only) process.exit();
  const all = keys.map((k) => total[k].won / Math.max(1, total[k].of));
  console.log(`averages from ${pc(Math.min(...all)).trim()} to ${pc(Math.max(...all)).trim()}%, ${((performance.now() - began) / 1000).toFixed(0)} s`);
}
