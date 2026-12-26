// How clean somebody's trainers are, as anybody can see from across the street: 0 filthy, 1 scuffed, 2 clean, 3 spotless,
// 4 with gold tips on the laces, 5 with gold soles (`clean` in shared/word.js). It lies in the colours of the corners of the
// shoes that they wear anyway, so it costs nothing to draw. The fourth number of a corner says how: up to 127 = so much of its
// own colour shows whatever the picture is dyed with, 255 = polished (people/material.js).
//
// On Roblox a shoe is a part of its own: the same `STATES` give its Color (own colour towards `dirt` by `dyed`) and its Material.
import { SLOTS } from '../../shared/wear.js';
import { REACH } from './people/load.js';

const FEET = SLOTS.indexOf('feet');
const MUD = [92, 74, 52];
const DUST = [138, 130, 118];
const GOLD = [236, 172, 52];
const SOLE = 0.03; // metres above the ground
const GILT = 127;

/** dirt: its colour. dyed, sole: how much of it lies on the upper and on the sole. polish, tips, soles: what is earned. */
export const STATES = [
  { dirt: MUD, dyed: 0.72, sole: 0.8, polish: false, tips: false, soles: false },
  { dirt: DUST, dyed: 0.5, sole: 0.55, polish: false, tips: false, soles: false },
  { dirt: MUD, dyed: 0, sole: 0, polish: false, tips: false, soles: false },
  { dirt: MUD, dyed: 0, sole: 0, polish: true, tips: false, soles: false },
  { dirt: MUD, dyed: 0, sole: 0, polish: true, tips: true, soles: false },
  { dirt: MUD, dyed: 0, sole: 0, polish: true, tips: true, soles: true },
];

/** Where the corners of the shoes of a look are, and which of them are the ends of the laces: worked out once for all who wear it. */
function shoesOf(look) {
  if (look.shoes) return look.shoes;
  const p = look.attributes.position.array;
  const list = [];
  for (let v = 0; v < look.owner.length; v++) if (look.owner[v] === 2 + FEET) list.push({ v, x: (p[v * 4] / 32767) * REACH, y: (p[v * 4 + 1] / 32767) * REACH, z: (p[v * 4 + 2] / 32767) * REACH, tip: false });
  for (const side of [-1, 1]) {
    const foot = list.filter((c) => c.x * side > 0);
    if (!foot.length) continue;
    const middle = (Math.min(...foot.map((c) => c.x)) + Math.max(...foot.map((c) => c.x))) / 2;
    for (const end of [-0.02, 0.02]) {
      const away = (c) => Math.hypot(c.x - middle - end, (c.y - 0.095) * 0.7, c.z - 0.075);
      const near = foot.reduce((a, b) => (away(b) < away(a) ? b : a));
      for (const c of foot) if (Math.hypot(c.x - near.x, c.y - near.y, c.z - near.z) < 0.004) c.tip = true;
    }
  }
  look.shoes = list;
  return list;
}

/** Shows how clean they are on somebody's body. a: the `dye` of their corners, look: what they wear. */
export function shine(a, look, clean) {
  const state = STATES[clean] || STATES[2];
  const list = shoesOf(look);
  if (!list.length) return;
  const to = a.array;
  a.shoe ||= [0, 1, 2].map((k) => to[list[0].v * 4 + k]);
  for (const { v, x, y, z, tip } of list) {
    const sole = y < SOLE;
    const gold = (sole && state.soles) || (tip && state.tips);
    // Dirt comes from below and from the front, and never lies evenly.
    const patch = 0.5 + 0.5 * Math.sin(x * 97 + z * 61) * Math.sin(y * 83 - z * 113 + x * 31);
    const k = Math.min(0.9, (sole ? state.sole : state.dyed) * (0.55 + 0.6 * patch + 2.2 * Math.max(0, 0.09 - y)));
    for (let c = 0; c < 3; c++) to[v * 4 + c] = gold ? GOLD[c] : a.shoe[c] + (state.dirt[c] - a.shoe[c]) * k;
    to[v * 4 + 3] = gold ? GILT : state.polish ? 255 : k * GILT * (sole ? 1 : 0.8);
  }
  a.needsUpdate = true;
}
