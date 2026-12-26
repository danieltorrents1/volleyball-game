// What boards are made of (see boards.js): lines, rows, bars and buttons as plain data, and what a thing does in plain numbers.
// Two programs draw them, the page with HTML and Roblox with ScreenGuis, so nothing may ever be missing: it is '' or null or [] instead.
import { HATS } from './constants.js';
import { GEAR, SLOTS, WEIGHT, letsThrough } from './gear.js';
import { CARE } from './grind.js';
import { KNIFE, LIFE, THINGS } from './life.js';
import { PLACES } from './town.js';
import { PAIR } from './trade.js';
import { CLOTH } from './wear.js';
import { WEAPONS, WEAPON_LIST } from './weapons.js';

/** The colours of shared/constants.js as paint for a sign: dark enough for light letters to stand on them. */
export const PAINTED = ['#c12d32', '#2b67b2', '#7d6214', '#227441', '#7e4ebb', '#9e5118', '#a14970', '#12736e', '#686661', '#596e17'];

// ------------------------------------------------------------------------------------------------
// Numbers in words

export const two = (n) => (n < 10 ? `0${n}` : `${n}`);
const three = (n) => (n < 10 ? `00${n}` : n < 100 ? `0${n}` : `${n}`);
/** 2500 -> '2,500'. Whole numbers from 0 on. */
export const count = (n) => (n < 1000 ? `${n}` : `${Math.floor(n / 1000)},${three(n % 1000)}`);
export const money = (n) => `${count(n)} Ps`;
export const clockOf = (s) => `${Math.floor(Math.max(0, s) / 60)}:${two(Math.floor(Math.max(0, s)) % 60)}`;
export const plural = (n, word, more) => `${count(n)} ${n === 1 ? word : more}`;
export const cent = (n) => `${Math.round(n * 100)}%`;
/** One figure after the point, and none if it is a nought. */
export const one = (n) => `${Math.round(n * 10) / 10}`;
const hundredths = (n) => `${Math.round(n * 100) / 100}`;
/** For sorting: the first one that says something. (0 counts as true in Luau, so || will not do.) */
export const either = (a, b) => (a !== 0 ? a : b);
const clamp = (n) => Math.max(0, Math.min(1, n));
export const capital = (s) => `${s.slice(0, 1).toUpperCase()}${s.slice(1)}`;
/** 'You run' in the middle of a sentence. */
export const small = (s) => `${s.slice(0, 1).toLowerCase()}${s.slice(1)}`;
/** ['a bat', 'a vest', 'a hat'] -> 'a bat, a vest and a hat' */
export function listed(names) {
  if (names.length < 2) return names.length === 0 ? '' : names[0];
  return `${names.slice(0, names.length - 1).join(', ')} and ${names[names.length - 1]}`;
}

// ------------------------------------------------------------------------------------------------
// Buttons, lines, boards

/**
 * text: what it says. note: a second, smaller line. sign: a picture, '' = none. key: what presses it on a keyboard, '' = nothing of its own. color: '#rrggbb' if it is
 * there to choose a colour. main: the big one. on: that is how it is now. why: not '' = it does not go, and this is the reason. act: see boards.js.
 */
const BUTTON = { text: '', note: '', sign: '', key: '', color: '', main: false, on: false, why: '', act: null };
export const button = (text, act, more = {}) => ({ ...BUTTON, text, act, ...more });

/**
 * kind    head    a line in small letters over what follows
 *         text    a sentence or two
 *         row     a thing: picture, name, note, text on the right, facts (list of { name, text, than }), buttons. act: what a press on the row itself does
 *         bar     name, text on the right, how full it is
 *         curve   list of 0 to 1 from left to right, value = where to draw a line across, -1 = nowhere
 *         mirror  list = the ten numbers of an outfit, value = how near, 0 = all of them, 1 = the head
 *         map     list of marks { x, z, sign, name, tone, yaw }, drawn over PLAN in phone.js
 *         grid    buttons side by side in lines
 * key: the same as long as it is the same thing. value: 0 to 1, for a bar in a row as well, -1 = there is none. tone: '' or one of TONES. on: chosen, worn or in use.
 */
const ITEM = { kind: 'text', key: '', name: '', note: '', text: '', icon: null, value: -1, list: [], tone: '', on: false, act: null, buttons: [] };
/** Colours by what they mean. Whoever draws says which green. */
export const TONES = ['good', 'bad', 'gold', 'dim', 'safe', 'road'];

export const item = (kind, key, more = {}) => ({ ...ITEM, kind, key, ...more });
export const head = (name, text = '') => item('head', name, { name, text });
export const text = (key, note, tone = '') => item('text', key, { note, tone });
export const row = (key, name, note, more = {}) => item('row', key, { name, note, ...more });
export const bar = (key, name, words, value, more = {}) => item('bar', key, { name, text: words, value: clamp(value), ...more });
export const grid = (key, name, buttons, more = {}) => item('grid', key, { name, buttons, ...more });

/**
 * where: 'side' = on one side of the screen, the street goes on beside it; 'low' = a strip at the bottom; 'middle' = in the middle. title: the name over the door,
 * color: what that sign is painted with. note: on the right of it. face: who stands behind the counter { hat, color, skin }, says: what they say.
 */
const BOARD = { key: '', where: 'side', title: '', note: '', color: '', face: null, says: '', tabs: [], items: [], foot: [] };
export const board = (key, title, more = {}) => ({ ...BOARD, key, title, ...more });

// ------------------------------------------------------------------------------------------------
// Pictures: { kind, id, color, skin, wear }. kind 'thing', 'wear', 'food', 'body', 'sign': id says which; 'face': id is a number of HATS

export const thingIcon = (id) => ({ kind: 'thing', id: keyOf(id), color: '', skin: 0, wear: null });
/** color: a number of CLOTH, own: '#rrggbb' of whoever wears it, for what comes in their own colour. */
export const wearIcon = (piece, color, own) => ({ kind: 'wear', id: piece.key, color: hexOf(color, own), skin: 0, wear: null });
export const icon = (kind, id) => ({ kind, id, color: '', skin: 0, wear: null });
/** color: a number of COLORS. wear: the ten numbers of what they have on, null = the clothes of that look. */
export const faceIcon = (hat, color, skin, wear = null) => ({ kind: 'face', id: hat, color, skin, wear });
export const hexOf = (color, own) => (CLOTH[color].hex === '' ? own : CLOTH[color].hex);

// Behind the counters everybody keeps to one colour, so that one knows them again.
const COLOR_OF = { doner: 0, cafe: 7, tools: 6, norf: 8, barber: 4, quid: 5, gym: 0, garage: 1, laces: 6, vintage: 6, bally: 9, kicks: 3, boot: 5, cage: 9 };
/** Who stands behind the counter of a place: { hat, color, skin }, or null. */
export function keeperOf(place) {
  if (place.keeper === null) return null;
  return { hat: HATS.findIndex((h) => h.key === place.keeper.look), color: COLOR_OF[place.key], skin: place.keeper.skin };
}
export const placeOf = (key) => PLACES.find((p) => p.key === key) || null;

// ------------------------------------------------------------------------------------------------
// What a thing does, in plain numbers. All of them come out of the rules, so that no board can promise what a fight does not keep

export const keyOf = (id) => (id === PAIR ? 'pair' : id === KNIFE ? 'knife' : THINGS[id].key);
export const nameOf = (id) => (id === PAIR ? 'Trainers' : id === KNIFE ? WEAPONS.knife.name : THINGS[id].name);
const weaponOf = (id) => (id === KNIFE ? WEAPONS.knife : THINGS[id].slot < 0 ? WEAPON_LIST[THINGS[id].n] : null);
const gearOf = (id) => (id === KNIFE || THINGS[id].slot < 0 ? null : GEAR[SLOTS[THINGS[id].slot]][THINGS[id].n]);
export const isArmour = (id) => id < KNIFE && THINGS[id].slot >= 0;

const KIND = { gun: 'Fires', saw: 'Saw', blade: 'Blade', blunt: 'Blunt' };
const SPOTS = ['Head', 'Chest', 'Belly', 'Upper arms', 'Forearms', 'Upper arms', 'Forearms', 'Thighs', 'Shins', 'Thighs', 'Shins', 'Neck'];

/** What sort of thing it is: 'Blade, one hand'; 'Chest, belly, front only'. */
export function sortOf(id) {
  const w = weaponOf(id);
  if (w !== null) return `${KIND[w.kind]}, ${w.grip2 ? 'two hands' : 'one hand'}`;
  const g = gearOf(id);
  const spots = [];
  for (const p of g.covers) if (!spots.includes(SPOTS[p])) spots.push(SPOTS[p]);
  return `${spots.join(', ')}${g.front ? ', front only' : ''}`;
}

/** [{ name, text, than }]. than: what the one they have now does, '' = the same, or there is none. */
export function factsOf(id, now = -1) {
  const facts = numbersOf(id);
  const mine = now < 0 || isArmour(now) !== isArmour(id) ? [] : numbersOf(now);
  return facts.map(([name, words]) => {
    const same = mine.find((o) => o[0] === name);
    return { name, text: words, than: same && same[1] !== words ? same[1] : '' };
  });
}

function numbersOf(id) {
  const g = gearOf(id);
  if (g !== null) {
    const lets = letsThrough(g);
    return [['Stops cuts', cent(1 - lets[0])], ['Stops stabs', cent(1 - lets[1])], ['Stops blows', cent(1 - lets[2])], ['Slows you by', `${one(g.weight * LIFE.ease * WEIGHT.run * 100)}%`]];
  }
  const w = weaponOf(id);
  const kilos = ['Weighs', `${one(w.mass ? w.mass : 1.2)} kg`];
  if (w.kind === 'gun') return [['Rounds', `${w.ammo}`], ['Harm a shot', `${Math.round(w.dmg * w.fan.length)}`], ['Between shots', `${hundredths(w.cool)} s`], kilos];
  if (w.kind === 'saw') return [['Reach', `${one(w.reach[1])} m`], ['Harm a second', `${w.dmg}`], ['Fuel for', `${w.fuel} s`], kilos];
  return [['Reach', `${one(w.reach[1])} m`], ['Swing / stab', `${w.dmg} / ${w.stab}`], ['A blow takes', `${hundredths(w.windup + w.strike)} s`], kilos];
}

/** What it is like, in a sentence or two. */
export const blurbOf = (id) => (weaponOf(id) !== null ? weaponOf(id).style : gearOf(id).blurb);

/** The state of a thing: 'Solid', and 'come apart' for armour that has to be mended before anybody can wear it. */
export const stateOf = (life, broken, id) => (id < KNIFE && (broken & (1 << id)) !== 0 ? 'Come apart' : CARE[life.care[id]].name);

const says = ([before, n, after]) => `${before} ${n}% ${after}`;
/**
 * What something does, as one note: 'You run 1% faster (next 1.5%). A quick step costs 5% less (next 7.5%)'. now, next: lists of [words, per cent, words], see doesAt in
 * grind.js; next: null = better it does not get. Whoever has nothing yet reads what the first step brings.
 */
export function effects(now, next) {
  if (next === null) return now.map(says).join('. ');
  if (now.every((l) => l[1] === 0)) return `Next: ${next.map((l) => small(says(l))).join(', ')}`;
  return next.map((l, i) => (i < now.length ? `${says(now[i])} (next ${l[1]}%)` : says(l))).join('. ');
}
