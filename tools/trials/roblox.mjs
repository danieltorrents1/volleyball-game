// Two people who press everything, everywhere, in Camlock on Roblox: the real scripts of the place on the stand-in (tools/roblox/place/street.mjs), one with a mouse and one with
// thumbs on a phone with a notch. After every step it looks at both screens: errors, words that are none (nil, NaN), letters over letters or off the screen, somebody who
// is nowhere, things that pile up. Says what it has found, once each, with what had been done just before.
//
//   node tools/trials/roblox.mjs [seed] [minutes of play] [people who live there]        about as long as it plays; nobody has to watch. Needs npm install in tools/roblox
import { performance } from 'node:perf_hooks';
import { BANDOS, DOORS, PARTS_OF_TOWN, PLACES, ROOM, ROOMS, SUNK, WAYS, houseOf } from '../../shared/town.js';
import { known } from '../../test/evening.js';
import { LIVES, streets } from '../roblox/place/street.mjs';

const [seed = 1, minutes = 4, crowd = 4] = process.argv.slice(2).map(Number);
let r = seed * 7919 + 13;
const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
const of = (list) => list[Math.floor(rnd() * list.length)];

const life = (cash, ...things) => ({ v: 1, n: 1, by: '', fights: [], save: known(cash, ...things) });
const st = await streets({ crowd, stores: { [LIVES]: { User_11: life(6000, 'bat', 'vest'), User_12: life(2500, 'umbrella') } } });
const us = [st.visit('Ali', { id: 11, fps: 30 }), st.visit('Bo', { id: 12, size: [844, 390], notch: 47, touch: true, fps: 30 })];
st.pass(1.5);
for (const v of us) v.press('STEP OUT');
st.pass(0.6);

// ---------------------------------------------------------------- where to go

const SPOTS = [
  ...PLACES.filter((p) => p.kind !== 'bando').map((p) => ({ name: p.key, x: p.p[0] - Math.sin(p.yaw) * 0.7, z: p.p[2] - Math.cos(p.yaw) * 0.7, yaw: p.yaw })),
  ...PARTS_OF_TOWN.map((a) => ({ name: `wall of ${a.key}`, x: a.wall.stand[0], z: a.wall.stand[2], yaw: a.wall.stand[3] ?? 0 })),
  ...SUNK.map(([x, z], k) => ({ name: `trolley ${k}`, x: x + 0.3, z, yaw: 0 })),
  { name: 'the road', x: 0, z: -20, yaw: 0 }, { name: 'the road', x: 1, z: -24, yaw: 1 }, { name: 'the gate', x: -27, z: 7.6, yaw: 0 }, { name: 'the gate', x: -26, z: 7.6, yaw: 0 },
];

const done = []; // what has been done, the last things only
const did = (v, what) => {
  done.push(`${v.name} ${what}`);
  if (done.length > 7) done.shift();
};

/** Puts somebody somewhere, unless they are in a room, in a fight or on the floor: that would only find mistakes nobody can make. */
function goes(v) {
  const now = v.sees();
  if (!now.me?.alive || now.floored || now.armed || now.zone === 'cage') return;
  if (now.me.y < -5) {
    const part = of(['tin', 'shelf', 'bench', 'bed', 'weights', 'sofa', 'door']);
    const [x, , z] = ROOM[part];
    const room = ROOMS[st.run(`return MOCK.seat("${v.name}").room`)];
    const far = Math.hypot(x, z);
    const k = Math.max(0, 1 - 0.9 / Math.max(far, 0.9));
    if (!room) return;
    st.run(`MOCK.seat("${v.name}").body:place({ [0] = ${room[0] + x * k}, ${room[1] + 0.14}, ${room[2] + z * k} }, ${Math.atan2(x, z)})`);
    did(v, `goes to the ${part}`);
    return;
  }
  const c = rnd();
  let spot = of(SPOTS);
  if (c < 0.16) {
    const [house] = [BANDOS[houseOf(st.run(`return MOCK.seat("${v.name}").home`))]];
    spot = { name: 'their own door', x: house.door[0], z: house.door[2] + (Math.cos(house.yaw) > 0 ? -0.5 : 0.5), yaw: house.yaw };
  } else if (c < 0.3) {
    const other = us.find((o) => o !== v).sees().me;
    if (other && other.y > -5) spot = { name: 'the other one', x: other.x, z: other.z - 1.3, yaw: 0 };
  } else if (c < 0.36) {
    const n = st.run(`local s = MOCK.seat("${v.name}"); return if s.job and s.job.key == "doner" then s.job.n else -1`);
    if (n >= 0) spot = { name: 'the door for the doner', x: DOORS[n].p[0], z: DOORS[n].p[2], yaw: 0 };
  } else if (c < 0.42) {
    const [x, z] = of(WAYS.nodes);
    spot = { name: `a way at ${x}, ${z}`, x, z, yaw: rnd() * 6 };
  }
  v.put(spot.x, spot.z, spot.yaw);
  did(v, `goes to ${spot.name}`);
}

const buttons = (v) => st.get(`local list = {}
  local shown = MOCK.screens(${v.world})
  for i, e in shown do
    if e.class == "TextButton" then
      local text = e.text or ""
      if text == "" then for k = i + 1, math.min(#shown, i + 4) do if shown[k].text and shown[k].text ~= "" then text = shown[k].text; break end end end
      table.insert(list, { text = text, rect = e.rect, within = e.within })
    end
  end
  return list`);

function presses(v) {
  const { inset } = st.get(`return { inset = MOCK.look(${v.world}).inset }`);
  const list = buttons(v).filter((b) => !b.within || Math.min(b.rect[1] + b.rect[3], b.within[1] + b.within[3]) - Math.max(b.rect[1], b.within[1]) > 6);
  if (list.length === 0) return;
  const b = of(list);
  v.tap(b.rect[0] + v.notch + b.rect[2] * (0.2 + 0.6 * rnd()), b.rect[1] + inset + b.rect[3] / 2);
  did(v, `presses "${b.text}"`);
}

const KEYS = ['E', 'E', 'E', 'M', 'T', 'X', 'Q', 'Space', 'R', 'F', 'H', 'C', 'B', 'V', 'Tab', 'One', 'Two', 'Return', 'LeftShift', 'LeftControl', 'Backspace'];
function acts(v) {
  const c = rnd();
  const { board, busy } = v.sees();
  if (board && c < 0.62) return presses(v);
  if (c < 0.2) return goes(v);
  if (c < 0.42 && !v.touch) {
    const k = of(KEYS);
    v.key(k, true);
    st.pass(0.03 + 0.4 * rnd() ** 3);
    v.key(k, false);
    return did(v, `presses ${k}`);
  }
  if (c < 0.5 || (v.touch && c < 0.56)) return presses(v);
  if (c < 0.74 && !busy) {
    v.turn(rnd() * 6.28 - 3.14);
    v.go(true);
    st.pass(0.3 + rnd() * 1.4);
    v.go(false);
    return did(v, 'walks');
  }
  if (c < 0.92) {
    const at = v.sees().people.sort((a, b) => Math.hypot(a.x - v.sees().me?.x, a.z - v.sees().me?.z) - Math.hypot(b.x - v.sees().me?.x, b.z - v.sees().me?.z))[0];
    if (!at || v.sees().board) return;
    if (v.touch) v.tap(at.px ?? 400, at.py ?? 180);
    else v.strike(at.name);
    return did(v, `strikes at ${at.name}`);
  }
  v.tap(rnd() * v.w, rnd() * v.h);
  did(v, 'taps somewhere');
}

// ---------------------------------------------------------------- what is wrong

const found = new Map();
const told = (key, more) => {
  const k = key.replace(/\d[\d,.:]*/g, '#');
  const n = found.get(k) ?? 0;
  found.set(k, n + 1);
  if (n === 0) console.log(`${(played / 60).toFixed(1)} min: ${key}\n      ${more ?? done.join('; ')}`);
};
const meet = (a, b) => Math.min(Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0]), Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]));
const nowhere = new Map(us.map((v) => [v, 0]));
const boards = new Map();
let played = 0;

function look(v, passed) {
  const now = v.sees();
  const { signs, board, heard } = now;
  boards.set(board ?? '', (boards.get(board ?? '') ?? 0) + 1);
  if (!now.me || ![now.me.x, now.me.y, now.me.z, now.look].every(Number.isFinite)) nowhere.set(v, nowhere.get(v) + passed);
  else nowhere.set(v, now.me.alive || now.over ? 0 : nowhere.get(v) + passed);
  if (nowhere.get(v) > 12) {
    told(`${v.name} is nowhere for ${nowhere.get(v).toFixed(0)} s`);
    nowhere.set(v, 0);
  }
  const loose = new Set(signs.flatMap((s) => [s.text, s.note]));
  if (board) loose.add(heard);
  const words = v.words();
  for (const q of words) if (/undefined|\bnil\b|NaN|\bnull\b|\[object|table: 0x|%[ds]|\binf\b/.test(q.text)) told(`"${q.text}" on the screen of ${v.name}`);
  const open = board || words.some((q) => q.text === 'Go home');
  // What floats in the world (names, bubbles, a word at a wound) may leave the screen and cross: it goes with whoever it is about.
  const list = words.filter((q) => q.name !== 'Word' && !loose.has(q.text) && q.text !== 'London' && !(q.within && meet(q.at, q.within) < q.at[3] - 3));
  list.forEach((a, i) => {
    const [x, y, w, h] = a.at;
    if (!(x > v.notch - 1 && y > -1 && x + w < v.w - v.notch + 1 && y + h < v.h + 1)) told(`"${a.text}" of ${v.name} lies outside: ${a.at.map(Math.round)}`);
    // Boards lie over one another on purpose: what comes in over an open one has a ground of its own.
    for (const b of list.slice(i + 1)) if (meet(a.at, b.at) >= 3 && !open && a.name !== 'Aimed' && b.name !== 'Aimed') told(`"${a.text}" lies on "${b.text}" for ${v.name}`, `${a.at.map(Math.round)} and ${b.at.map(Math.round)}; ${done.join('; ')}`);
  });
}

const things = () => us.map((v) => st.get(`return #${v.world}.workspace:GetDescendants() + #${v.world}.gui:GetDescendants()`));
const t0 = performance.now();
let next = 60;
while (played < minutes * 60) {
  const v = of(us);
  try {
    acts(v);
  } catch (e) {
    told(`the trial broke: ${String(e.message).split('\n')[0].slice(0, 300)}`);
  }
  const pause = 0.15 + 0.6 * rnd();
  st.pass(pause);
  played = st.run('return MOCK.time');
  const errors = [...st.errors(), ...st.get('return MOCK.warnings')];
  if (errors.length > 0) {
    for (const e of errors) told(`error: ${e.split('\n').slice(0, 4).join(' < ')}`);
    st.run('table.clear(MOCK.warnings)');
    st.forget?.();
  }
  for (const o of us) look(o, pause);
  if (played > next) {
    next += 60;
    console.log(`-- ${(played / 60).toFixed(0)} min played in ${((performance.now() - t0) / 60000).toFixed(1)}; things there: ${things().join(' and ')}; ${us.map((o) => { const s = o.sees(); return `${o.name}: ${o.words().find((q) => / Ps$/.test(q.text))?.text}, ${s.zone}`; }).join('; ')}`);
  }
}
console.log(`boards: ${[...boards].map(([k, n]) => `${k || 'none'} ${n}`).join(', ')}`);
console.log(`found: ${found.size}${[...found].map(([k, n]) => `\n  ${n} x ${k}`).join('')}`);
process.exit(0);
