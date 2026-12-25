// One Life in words and pictures: what a thing is, what it does in numbers, how a night has ended. All numbers come from
// the rules themselves, so that no card can promise something the fight does not keep.
import { GEAR, SLOTS, WEIGHT, letsThrough } from '../../shared/gear.js';
import { FIRST, LEARN, LIFE, THINGS, UPGRADES } from '../../shared/life.js';
import { WEAPON_LIST } from '../../shared/weapons.js';
import { drawing, el } from './dom.js';

const COVERS = ['Head', 'Chest', 'Belly', 'Upper arms', 'Forearms', 'Upper arms', 'Forearms', 'Thighs', 'Shins', 'Thighs', 'Shins', 'Neck'];
const KIND = { gun: 'Fires', bomb: 'Thrown', saw: 'Saw', blade: 'Blade', blunt: 'Blunt' };
const one = (n) => String(+n.toFixed(1));
const cent = (n) => `${Math.round(n * 100)}%`;

/** A picture for each upgrade: nothing to hold, so a plain drawing. */
const DRAWN = {
  lungs: 'M12 3v8M12 8c-1.6 2-3 2.6-3 5v5.5c0 1.7-5.5 2-5.5-1C3.5 13 6 6 8 6s1 3 1 6M12 8c1.6 2 3 2.6 3 5v5.5c0 1.7 5.5 2 5.5-1C20.5 13 18 6 16 6s-1 3-1 6',
  feet: 'M4 8v9h16c0-3.5-3-4-6-5l-3-5-2 1.5C7 9.5 5.5 9 4 8zM4 20h16M1.5 11H3M.5 14H3',
  skull: 'M12 3c-5 0-8 3.3-8 7.5 0 2.5 1 4 2.5 5V19h11v-3.5c1.5-1 2.5-2.5 2.5-5C20 6.3 17 3 12 3zM9 11v.1M15 11v.1M10 19v-2.5M14 19v-2.5',
  milk: 'M8 3h8v3l2 4v11H6V10l2-4zM6 12.5h12',
  blood: 'M12 3c4 5 6.5 8 6.5 11.5a6.5 6.5 0 0 1-13 0C5.5 11 8 8 12 3zM9 15a3 3 0 0 0 3 3',
  hands: 'M4 9l11-5 5 11-11 5zM8.5 11.5l7-3M10 15l7-3',
  star: 'M13.5 2L5 13.5h6L9.5 22 19 9.5h-6.5z',
  spare: 'M4 15.5L15.5 4c2 1 3 3 2.5 5l-9 8.5zM8.5 17L5 20.5',
};

/** Which piece of armour, weapon or upgrade a choice is: { key, name, slot, n, weapon, gear, upgrade }. */
export function whatIs(c) {
  if (c >= LEARN) return { key: UPGRADES[c - LEARN].key, name: UPGRADES[c - LEARN].name, upgrade: UPGRADES[c - LEARN] };
  const t = THINGS[c];
  return t.slot < 0 ? { ...t, weapon: WEAPON_LIST[t.n] } : { ...t, gear: GEAR[SLOTS[t.slot]][t.n] };
}
export const knife = { key: 'knife', name: WEAPON_LIST[FIRST].name, slot: -1, n: FIRST, weapon: WEAPON_LIST[FIRST] };

export const sketch = (key) => drawing(`<svg class="sketch" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${DRAWN[key]}"/></svg>`);
export const shot = (ui, what, px) => el('span.shot', null, what.upgrade ? sketch(what.key) : ui.picture(what.key, px));

/** Said under the name: what sort of thing it is. */
export function sortOf(what) {
  if (what.upgrade) return 'Learned. Nobody can take it off you';
  if (what.weapon) return `Weapon. ${KIND[what.weapon.kind]}, ${what.weapon.grip2 === null || what.weapon.grip2 === undefined ? 'one hand' : 'two hands'}`;
  return `Armour. ${[...new Set(what.gear.covers.map((p) => COVERS[p]))].join(', ')}${what.gear.front ? ', front only' : ''}`;
}

/** What it does, as [name, number] pairs. */
export function factsOf(what) {
  if (what.gear) {
    const [cut, stab, crush] = letsThrough(what.gear).map((n) => cent(1 - n));
    return [['Stops cuts', cut], ['Stops stabs', stab], ['Stops blows', crush], ['Slows you by', `${one(what.gear.weight * LIFE.ease * WEIGHT.run * 100)}%`]];
  }
  const w = what.weapon;
  if (!w) return [];
  const kilos = ['Weighs', `${one(w.mass || 1.2)} kg`];
  if (w.kind === 'gun') return [['Rounds', w.ammo], ['Harm a shot', Math.round(w.dmg * w.fan.length)], ['Between shots', `${+w.cool.toFixed(2)} s`], kilos];
  if (w.kind === 'bomb') return [['You get', w.ammo], ['Harm', w.dmg], ['Bursts over', `${one(w.blast)} m`], kilos];
  if (w.kind === 'saw') return [['Reach', `${one(w.reach[1])} m`], ['Harm a second', w.dmg], ['Fuel for', `${w.fuel} s`], kilos];
  return [['Reach', `${one(w.reach[1])} m`], ['Swing / stab', `${w.dmg} / ${w.stab}`], ['A blow takes', `${(w.windup + w.strike).toFixed(2)} s`], kilos];
}

export const blurbOf = (what) => what.upgrade?.text || what.gear?.blurb || '';

export const facts = (what) => el('dl.facts', null, factsOf(what).map(([name, n]) => el('div', null, el('dt', null, name), el('dd', null, n))));

/** What walking out costs, in one sentence. */
export const priceOf = (cost) => (cost.over ? 'You left while you were beaten. That life is over.'
  : cost.lost >= 0 ? `You walked out of a fight. It cost you the ${THINGS[cost.lost].name}.` : 'You walked out of a fight. You had nothing to lose, this time.');

const PLACES = {
  thames: 'went into the Thames', road: 'went under the traffic', fall: 'fell too far', train: 'met the train', hand: 'met the clock hands', sign: 'met a low bridge',
  fog: 'got nicked', nicked: 'got nicked', left: 'walked out',
};
/** How somebody went down, to follow their name or "You". null if there is nothing special about it. */
export const accident = (how) => PLACES[how] || null;
const GONE = { bled: 'bled out', heart: 'stabbed through the heart', brain: 'hit in the head', cold: 'knocked out cold', cut: 'cut down', stab: 'stabbed', blunt: 'beaten', saw: 'cut down', thrown: 'hit by a thrown weapon', blast: 'blown up', punch: 'beaten', kick: 'kicked', butt: 'headbutted' };
/** For the certificate. */
export const causeOf = (how) => (how === 'left' ? 'Walked out while beaten' : GONE[how] ? `Finished: ${GONE[how]}` : 'Finished');

export const plural = (n, word, more = `${word}s`) => `${n} ${n === 1 ? word : more}`;
