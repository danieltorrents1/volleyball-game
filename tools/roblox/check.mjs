// Fights the same fights in JavaScript and in Luau (the real thing, as WebAssembly) and compares every bone.
// Then a career of a hundred matches: Rep, titles and tasks. And One Life: a night among people who have trained for
// years, and the years themselves.
//
//   cd tools/roblox && npm install && node check.mjs [--keep folder]
//
// Both languages calculate with the same 64-bit numbers, so nothing but exactly the same will do. `within` is for what
// JavaScript keeps in 32 bits after reading it from a packet, and Luau in 64.
import { mkdirSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { Lua } from '@luau-rs/luau';
import { CLIENT, MODULES, everything } from './translate.mjs';

// Only a sine or cosine may differ in its very last digit, and the length of a vector, for which V8 takes a longer way
// round. In a fall that digit can decide whether a joint is just at its limit. So here JavaScript borrows Luau's.
const luau = await Lua.create();
for (const name of ['sin', 'cos', 'tan', 'atan2', 'acos', 'asin', 'exp']) {
  const f = luau.execute(`return math.${name}`)[0];
  Math[name] = (...x) => f.call(...x)[0];
}
Math.hypot = (x, y, z = 0, w = 0) => Math.sqrt(x * x + y * y + z * z + w * w);
// The walk of 20 s steers itself: a last digit that JavaScript rounds away to 32 bits, and Luau does not, would lead somewhere else.
if (workerData?.wide) globalThis.Float32Array = Float64Array;
const streets = await import('./evening.js');
const own = await import('./heard.js');
const play = { ...(await import('./fights.js')), ...streets, ...own, ...(await import('./stroll.js')), ...(await import('./folk.js')) };

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const FIGHTS = [
  { name: 'a duel in the kebab shop', map: 'shop', arms: 'all', mode: 'last', level: 3, count: 2, kit: 'none', seconds: 16 },
  { name: 'five in the Underground', map: 'tube', arms: 'all', mode: 'last', level: 2, count: 5, kit: 'light', seconds: 9 },
  { name: 'teams on Tower Bridge', map: 'bridge', arms: 'blades', mode: 'teams', level: 4, count: 4, kit: 'full', seconds: 9 },
  { name: 'rush hour on the bus', map: 'bus', arms: 'guns', mode: 'rush', level: 3, count: 4, kit: 'none', seconds: 9 },
  { name: 'what travels between server and players', what: 'packets', within: 1e-6, map: 'tube', arms: 'all', level: 3, count: 4, seconds: 9 },
  { name: 'how people stand', what: 'poses', within: 1e-12, map: 'bridge', arms: 'all', count: 4, seconds: 9 },
  { name: 'what one player hears of a fight', what: 'heard', within: 4e-6, map: 'bridge', arms: 'all', kit: 'light', level: 3, count: 4, seconds: 24 },
  { name: 'out in the streets', what: 'walkabout', seconds: 8 },
  { name: 'two bouts in the Cage', what: 'bouts', seconds: 53 },
  { name: 'whoever walks past, sells and watches', what: 'folk', seconds: 110 },
  { name: 'six thousand deals in the streets', what: 'deals', rounds: 6000 },
  { name: 'an evening in the streets', what: 'evening', from: 130, seconds: 30 },
  { name: 'every screen of the streets', what: 'screens', presses: 3 },
  { name: 'a career', what: 'career', matches: 100 },
  { name: 'a night in One Life', what: 'night', wins: 17, level: 3, seconds: 12 },
  { name: 'years of training', what: 'years', nights: 150 },
  { name: 'a walk through the streets and into a fight: camera, lock and steering', what: 'stroll', seconds: 20 },
];

/** One piece of Luau that holds all modules, as Roblox would hold them in one folder. */
export function bundle(made) {
  const parts = [`local modules, loaded = {}, {}
local script = { Parent = setmetatable({}, { __index = function(_, name) return name end }) }
local function require(name)
	if loaded[name] == nil then loaded[name] = modules[name]() end
	return loaded[name]
end`];
  const starts = [];
  let line = parts[0].split('\n').length;
  for (const [name, text] of Object.entries(made)) {
    starts.push([line + 1, name]);
    const part = `modules[${JSON.stringify(name)}] = function()\n${text}\nend`;
    parts.push(part);
    line += part.split('\n').length;
  }
  return { text: parts.join('\n'), where: (n) => starts.findLast(([from]) => from <= n) };
}

/** The traceback in the words of the modules. */
const explain = (message, where) => message.replace(/[\w./-]+:\d+:(\d+):?/g, (all, n) => {
  const place = where(Number(n));
  return place ? `${place[1]}.luau:${Number(n) - place[0]}` : all;
});

const table = (o) => `{ ${Object.entries(o).map(([k, v]) => `${k} = ${JSON.stringify(v)}`).join(', ')} }`;

export async function inLuau(made, code) {
  const all = bundle(made);
  const lua = await Lua.create();
  const [ok, answer] = lua.execute(`${all.text}\nreturn xpcall(function()\n${code}\nend, function(e) return tostring(e) .. "\\n" .. debug.traceback() end)`);
  if (!ok) throw new Error(explain(answer, all.where));
  return answer;
}

/** Plays number `n` of the list in both languages and says how they compare. */
async function compare(made, n) {
  const { name, what = 'fight', within = 0, ...how } = FIGHTS[n];
  const t0 = performance.now();
  const here = play[what](how);
  const t1 = performance.now();
  const text = await inLuau(made, `
local told = require("${what in streets ? 'evening' : what in own ? 'heard' : what === 'stroll' || what === 'folk' ? what : 'fights'}").${what}(${table(how)})
local out = table.create(20000)
for i = 0, #told do out[i + 1] = string.format("%.17g", told[i]) end
return table.concat(out, " ")`);
  const t2 = performance.now();
  const there = text.split(' ').map(Number);
  let first = -1;
  let worst = 0;
  for (let i = 0; i < Math.max(here.length, there.length); i++) {
    const d = Math.abs(here[i] - there[i]);
    if (!(d <= within) && first < 0) first = i;
    if (d > worst) worst = d;
  }
  const same = first < 0;
  return {
    same,
    line: `${same ? 'the same' : 'DIFFERENT'}: ${name}: ${here.length} numbers, ${there.length} in Luau${same ? '' : `, from number ${first} on (${here[first]} and ${there[first]}), at worst ${worst} apart`}; ${Math.round(t1 - t0)} ms and ${Math.round(t2 - t1)} ms`,
  };
}

const MINE = fileURLToPath(import.meta.url);
if (!isMainThread && workerData?.check) {
  const answer = await compare(workerData.made, workerData.n).catch((e) => ({ same: false, line: `BROKEN: ${FIGHTS[workerData.n].name}: ${e.message}` }));
  parentPort.postMessage(answer);
} else if (isMainThread && process.argv[1] === MINE) {
  const made = everything([...MODULES, ...CLIENT, ...['fights', 'evening', 'heard', 'stroll', 'folk'].map((name) => path.join(HERE, `${name}.js`))]);
  const keep = process.argv.indexOf('--keep');
  if (keep > 0) {
    mkdirSync(process.argv[keep + 1], { recursive: true });
    for (const [name, text] of Object.entries(made)) writeFileSync(path.join(process.argv[keep + 1], `${name}.luau`), text);
  }
  let bad = 0;
  // Luau gives a script room for 200 names of its own and refuses the whole script when it needs one more. So it has to fit with ten to
  // spare: whoever hears from this cuts the file in two at a seam (as contact.js and strike.js), and the names into MODULES in translate.mjs.
  const spare = Array.from({ length: 10 }, (_, i) => `spare${i}`).join(', ');
  for (const [name, text] of Object.entries(made)) {
    try {
      luau.execute(`return function()\nlocal ${spare}\n${text}\nend`);
    } catch (e) {
      bad++;
      console.log(`BROKEN: ${name}.luau does not load, or has hardly any room left: ${e.message.split('\n')[0]}`);
    }
  }
  // They have nothing to do with each other, so they run side by side.
  let next = 0;
  const helper = async () => {
    while (next < FIGHTS.length) {
      const { same, line } = await new Promise((resolve, reject) => {
        new Worker(MINE, { workerData: { check: true, made, n: next, wide: FIGHTS[next++].what === 'stroll' } }).once('message', resolve).once('error', reject);
      });
      if (!same) bad++;
      console.log(line);
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(3, availableParallelism() - 1)) }, helper));
  process.exitCode = bad ? 1 : 0;
}
