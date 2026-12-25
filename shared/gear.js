// Armour. Every piece is a choice and not a present: it covers some places and leaves others bare, it is good against
// one kind of force and poor against another, it weighs something, and it comes off when it has taken enough. Where a
// blow lands decides everything; there is no chance of a lucky deflection.
//
// Pure data and two small functions, so that the same table can be used by a shop, a wardrobe or another game engine.
import { PART, PART_COUNT } from './constants.js';

const { HEAD, CHEST, PELVIS, ARM_R, FORE_R, ARM_L, FORE_L, THIGH_R, SHIN_R, THIGH_L, SHIN_L } = PART;
const NECK = PART_COUNT;

/** What each stuff lets through: [cut, deep, crush]. What it stops turns into a shove and lost stamina. */
export const STUFF = {
  padding: { lets: [0.6, 0.8, 0.5], sound: 'thud' },
  mail: { lets: [0.28, 0.65, 0.85], sound: 'chink' },
  plate: { lets: [0.12, 0.25, 0.7], sound: 'clang' },
};
/** Share of what armour stops that is taken from the wearer's stamina. */
export const WINDED = 0.35;

export const SLOTS = ['head', 'body', 'arms', 'legs'];

/**
 * covers: parts it protects (11 = the neck). front: only from the front. weight: see WEIGHT. life: points of damage it
 * stops before it falls off; at half of that it is visibly battered. The first piece of every slot is wearing nothing.
 */
export const GEAR = {
  head: [
    { key: 'none', name: 'Nothing', weight: 0, life: 0, covers: [], stuff: 'padding', blurb: 'Fresh air.' },
    { key: 'collar', name: 'Cut-Proof Snood', weight: 1, life: 9, covers: [NECK], stuff: 'mail', lets: [0.72, 0.65, 0.9], blurb: 'Keeps one good cut from your neck.' },
    { key: 'grille', name: 'Hockey Mask', weight: 2, life: 50, covers: [HEAD], stuff: 'mail', lets: [0.2, 0.35, 0.42], blurb: 'For the face. The neck stays bare.' },
  ],
  body: [
    { key: 'none', name: 'Nothing', weight: 0, life: 0, covers: [], stuff: 'padding', blurb: 'Room to breathe.' },
    { key: 'tray', name: 'Speed Sign', weight: 2, life: 26, covers: [CHEST], stuff: 'plate', front: true, blurb: 'Borrowed from a 20 zone. Solid, but only at the front.' },
    { key: 'vest', name: 'Stab Vest', weight: 3, life: 34, covers: [CHEST, PELVIS], stuff: 'padding', lets: [0.55, 0.3, 0.75], blurb: 'Does what it says. Bats do not care.' },
    { key: 'cuirass', name: 'Nicked Riot Gear', weight: 5, life: 50, covers: [CHEST, PELVIS], stuff: 'plate', blurb: 'Stops nearly everything. Weighs nearly everything.' },
  ],
  arms: [
    { key: 'none', name: 'Nothing', weight: 0, life: 0, covers: [], stuff: 'padding', blurb: 'Sleeves rolled up.' },
    { key: 'mitts', name: 'Goalie Gloves', weight: 1, life: 18, covers: [FORE_R, FORE_L], stuff: 'padding', blurb: 'Saves your fingers from the bat.' },
    { key: 'sleeves', name: 'Cut-Proof Sleeves', weight: 3, life: 28, covers: [ARM_R, FORE_R, ARM_L, FORE_L], stuff: 'mail', blurb: 'Blades slide off. Points go through.' },
  ],
  legs: [
    { key: 'none', name: 'Nothing', weight: 0, life: 0, covers: [], stuff: 'padding', blurb: 'Quick on your feet.' },
    { key: 'wellies', name: 'Shin Pads', weight: 1, life: 18, covers: [SHIN_R, SHIN_L], stuff: 'padding', blurb: 'Under the football socks. The ref never checks.' },
    { key: 'pads', name: 'Moto Pads', weight: 2, life: 28, covers: [THIGH_R, SHIN_R, THIGH_L, SHIN_L], stuff: 'padding', front: true, blurb: 'Made for hard knocks from the front.' },
    { key: 'greaves', name: 'Riot Leg Guards', weight: 3, life: 44, covers: [THIGH_R, SHIN_R, THIGH_L, SHIN_L], stuff: 'plate', blurb: 'Fell off the back of a riot van. Do not run.' },
  ],
};

/**
 * What one point of weight costs: walking speed, how fast stamina comes back, and the price of a step. carry: what every
 * kilo in the hand costs in walking speed. Somebody with a knife can dance round somebody with an axe.
 */
export const WEIGHT = { run: 0.012, regen: 0.025, step: 0.03, carry: 0.035 };

/** How much weight a match allows. Everybody gets the same, whatever they own. */
export const KITS = [
  { key: 'none', name: 'No armour', budget: 0 },
  { key: 'light', name: 'Light kit', budget: 4 },
  { key: 'full', name: 'Full kit', budget: 10 },
];

/** A kit is four numbers: which piece of GEAR in each of the SLOTS. */
export const NO_KIT = [0, 0, 0, 0];

export const weightOf = (kit) => SLOTS.reduce((sum, slot, i) => sum + GEAR[slot][kit[i]].weight, 0);

/** A kit that exists and that this budget allows: pieces are left out from the last slot on until it does. */
export function fitKit(kit, budget) {
  const out = SLOTS.map((slot, i) => {
    const n = Array.isArray(kit) ? kit[i] : 0;
    return Number.isInteger(n) && n > 0 && n < GEAR[slot].length ? n : 0;
  });
  for (let i = SLOTS.length - 1; i >= 0 && weightOf(out) > budget; i--) out[i] = 0;
  return out;
}

const COVER = SLOTS.map((slot) => GEAR[slot].map((g) => {
  let mask = 0;
  for (const p of g.covers) mask |= 1 << p;
  return mask;
}));

/** The slot whose armour covers this part (11 = neck), or -1. kit: see NO_KIT; front: does the blow come from the front? */
export function coveredBy(kit, part, front) {
  for (let i = 0; i < SLOTS.length; i++) {
    if ((COVER[i][kit[i]] & (1 << part)) !== 0 && (front || GEAR[SLOTS[i]][kit[i]].front !== true)) return i;
  }
  return -1;
}

export const letsThrough = (piece) => piece.lets || STUFF[piece.stuff].lets;
