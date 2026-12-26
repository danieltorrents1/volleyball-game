// How a room under Boarded Row fits together: how far it has come, where things hang on its rack and clothes on its rail. Weapons in a row at the
// height of the eyes, armour on stands below, whatever is too long for the board beside it. Only sums, so that both sides put them in the same places:
// the page in client/render/arenas/town-room*.js, Roblox in tools/roblox/place/homes.luau.
import { ROOM } from '../../shared/town.js';
import { CLOTH, PIECES, SLOTS } from '../../shared/wear.js';

/** All levels of a room together: 0 to 19. house: see HOUSE in shared/trade.js. */
export const comfortOf = (house) => house.reduce((n, k) => n + k, 0);
/** What its walls look like: 0 bare, 1 painted, 2 somebody lives here. */
export const finishOf = (comfort) => (comfort < 4 ? 0 : comfort < 11 ? 1 : 2);

/** How wide the board is, per level of the shelves. In metres, like everything here. */
export const RACK = [1.7, 2.3, 2.9, 3.5, 3.8];
export const MIDDLE = -0.2; // of the board, along the wall: the telly needs the other corner
export const [EYE, SHELF] = [1.72, 0.2]; // heights: middle of the weapons, and what the armour stands on
const HIGH = 0.76; // no stand is higher than this
const LEGS = 3; // what one wears on the legs stands by itself, everything else needs somebody made of wood

/** The tallest in the middle, the others to both sides of it. */
function crown(list) {
  const [left, right] = [[], []];
  [...list].sort((a, b) => b.half[1] - a.half[1]).forEach((t, i) => (i % 2 ? right : left).push(t));
  return [...left.reverse(), ...right];
}

/** Spreads things over a board of width w: `x` is their middle along it, `k` how much smaller they have to be to fit. */
function spread(list, w) {
  const need = list.reduce((n, t) => n + t.half[0] * 2, 0);
  const k = Math.min(1, (w - 0.05 * (list.length + 1)) / need);
  const gap = (w - need * k) / (list.length + 1);
  let x = -w / 2;
  for (const t of list) {
    x += gap + t.half[0] * k;
    t.x = MIDDLE + x;
    t.k = k;
    x += t.half[0] * k;
  }
  return list;
}

/**
 * things: [{ key, slot: of GEAR or -1 for a weapon, half: [x, y, z] of its box as it hangs }], free: how many places wait for something.
 * Answers with { up, down, long }, lists of { key, slot, half, x, y, z: its middle on the wall, seen from the middle of the room: x to the right, z out
 * into the room; k: its size; lean }, and `free` instead of a key where nothing is.
 */
export function hung(level, things, free) {
  const w = RACK[level];
  const [up, down, long] = [[], [], []];
  const at = (t, half) => ({ key: t.key, slot: t.slot, whole: t.half, half, free: false, x: 0, y: 0, z: 0, k: 1, lean: 0 });
  for (const t of things) {
    const s = t.slot < 0 ? 1 : Math.min(1, HIGH / 2 / t.half[1]);
    (t.slot >= 0 ? down : t.half[1] > 0.7 ? long : up).push(at(t, [t.half[0] * s, t.half[1] * s, t.half[2] * s]));
  }
  const waits = Math.ceil(free * 0.55);
  const none = { key: '', slot: -1, half: [0.13, 0.2, 0.1] };
  for (let i = 0; i < waits; i++) up.push({ ...at(none, none.half), free: true });
  for (let i = 0; i < free - waits; i++) down.push({ ...at(none, none.half), free: true });
  const [above, below] = [spread(crown(up), w - 0.1), spread(crown(down), w - 0.1)];
  const z = level < 2 ? 0.03 : 0.04;
  for (const t of above) {
    t.y = EYE;
    t.z = z + t.half[2] + 0.004;
  }
  for (const t of below) {
    const [high, deep] = [t.half[1] * t.k, t.half[2] * t.k];
    t.y = t.slot === LEGS ? SHELF + high + 0.004 : Math.max(SHELF + high + 0.1, 0.62);
    t.z = 0.06 + deep;
    t.k *= t.half[1] / t.whole[1];
  }
  long.forEach((t, i) => {
    t.x = MIDDLE - w / 2 - 0.16 - i * 0.16;
    t.y = t.half[1] + 0.01;
    t.z = 0.1;
    t.lean = 0.03;
  });
  return { up: above, down: below, long };
}

// ---------------------------------------------------------------- the rail beside the door

/** It goes from x0 to x1, seen from the middle of the room: heights of the bar and of the board over it. */
export const RAIL = { x0: 1.4, x1: 2.8, bar: 1.84, board: 2 };
const THICK = ['puffer', 'gilet', 'cropped', 'longcoat']; // cuts that take more room than others
const TOPS = [...THICK, 'track', 'retro', 'storm', 'rider', 'parka', 'polo', 'leather', 'sheepskin'];
const HATS = { bally: 'bally', three: 'bally', bonnet: 'bally', beanie: 'beanie', cap: 'cap', flatcap: 'cap', bucket: 'bucket', pigeon: 'pigeon', helmet: 'helmet' };

/** What somebody's piece looks like there: many cuts hang alike. */
export function hangs(how, piece) {
  const { cut } = PIECES[piece];
  if (how === 'face' || how === 'side') return `${how}-${TOPS.includes(cut) ? cut : 'zip'}`;
  if (how === 'pair') return `pair-${cut === 'boot' || cut === 'runner' ? cut : 'shoe'}`;
  if (how === 'hat') return `hat-${HATS[cut] || 'rollers'}`;
  return how;
}

/**
 * What hangs and stands there, out of the wardrobe of the save: the dearest thing with sleeves faces the room, all others hang sideways, hats and two pairs
 * of shoes stand on the board above, the other pairs below. A list of { how: 'face', 'chain' (goes round it), 'side', 'legs', 'pair', 'hat' or 'free'
 * (a hanger that waits), what: see hangs(), piece: a number in PIECES, color: a number in CLOTH or -1 for the player's own, x, y, z: from the middle of the
 * room }.
 */
export function railOf(wardrobe) {
  const list = wardrobe.filter((o) => PIECES[o.id] && PIECES[o.id].price > 0).map((o) => ({ piece: o.id, color: CLOTH[o.color]?.hex ? o.color : -1 }))
    .sort((a, b) => PIECES[b.piece].price - PIECES[a.piece].price || a.piece - b.piece);
  const of = (slot) => list.filter((o) => PIECES[o.piece].slot === SLOTS.indexOf(slot));
  const out = [];
  const wall = -ROOM.half[1];
  const put = (how, o, x, y, z) => out.push({ how, what: hangs(how, o.piece), piece: o.piece, color: o.color, x, y, z: wall + z });
  const [tops, pairs] = [of('top'), of('feet')];
  if (tops.length > 0) {
    put('face', tops[0], RAIL.x0 + 0.36, RAIL.bar - 0.055, 0.4);
    const chain = of('extra').find((o) => PIECES[o.piece].cut === 'chain');
    if (chain) put('chain', chain, RAIL.x0 + 0.36, RAIL.bar - 0.055, 0.4);
  }
  let x = RAIL.x0 + (tops.length > 0 ? 0.74 : 0.12);
  for (const [how, some] of [['side', tops.slice(1)], ['legs', of('legs')]]) {
    for (const o of some) {
      if (x >= RAIL.x1 - 0.1) break;
      const thick = how === 'legs' ? 0.05 : THICK.includes(PIECES[o.piece].cut) ? 0.115 : 0.07;
      put(how, o, x + thick / 2, RAIL.bar - 0.055, 0.29);
      x += thick + 0.022;
    }
  }
  // One hanger waits for the next thing.
  if (x < RAIL.x1 - 0.12) put('free', { piece: 0, color: -1 }, x + 0.1, RAIL.bar - 0.055, 0.29);
  pairs.slice(0, 2).forEach((o, i) => put('pair', o, RAIL.x0 + 0.14 + i * 0.32, RAIL.board + 0.028, 0.15));
  pairs.slice(2, 5).forEach((o, i) => put('pair', o, RAIL.x0 + 0.86 + i * 0.27, 0, 0.24));
  const from = RAIL.x0 + (pairs.length > 1 ? 0.78 : pairs.length > 0 ? 0.48 : 0.14);
  of('head').slice(0, Math.floor((RAIL.x1 - from) / 0.29) + 1).forEach((o, i) => put('hat', o, from + i * 0.29, RAIL.board + 0.028, 0.15));
  return out;
}
