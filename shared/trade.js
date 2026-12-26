// Money and things in the streets: what everything costs, what somebody owns, and what a done-up bando can do. One table for
// each, and pure functions on plain data: the web page keeps a save on the device, a Roblox server would keep the very same
// one in a DataStore. Where somebody stands, and whether they may do business at all, is for streets.js to say.
//
// Money is called Ps. Nothing in here depends on luck: prices swing on timetables that everybody can learn. What work pays is
// in jobs.js, and test/streets-economy.test.js works out what an hour of it brings.
//
// Things are the THINGS of life.js. What somebody has on them is their `life.owned` and is at stake; what is at home on the
// shelves is `stash` and is safe. A function that says why something cannot be done answers with a key of TOLD in
// streets.js, and with '' if it can.
import { BODY, CARE, STEPS, bodySum, newGrind, stepPrice, train, whyNotTrain } from './grind.js';
import { COLORS, HATS, SKINS } from './constants.js';
import { FIRST, KNIFE, THINGS, fitLife, gain, lose, newLife, nextLife, owns, wear } from './life.js';
import { fitOutfit, fitWardrobe, keepWear, loseWear, packOutfit } from './wear.js';

// ------------------------------------------------------------------------------------------------
// The one table of prices

/** What a thing costs in Ps. No weapon is better than another (see tools/balance.mjs): the dear ones are only rarer, and more talked about. */
const PRICE = {
  umbrella: 90, bat: 140, machete: 190, pike: 260, pistol: 300, trimmer: 380, musket: 420, smg: 450, axe: 520, shotgun: 580, sword: 620,
  collar: 60, mitts: 70, wellies: 80, tray: 110, grille: 150, pads: 240, vest: 320, sleeves: 340, greaves: 480, cuirass: 850,
};
export const priceOf = (id) => (id === KNIFE ? 40 : PRICE[THINGS[id].key]);

/** Shares of that price: what Quid Pro Quo pays, what a thing brings when it has to go on the spot, and what a broken piece brings. */
export const SHARE = { sold: 1 / 2, flogged: 1 / 3, broken: 1 / 4 };
/** What it costs to look after a thing, step by step from Rough to Mint, and to mend one that has come apart, as shares of its price. `home`: at one's own bench. */
export const MEND = { steps: [0.12, 0.2, 0.32], broken: 0.15, home: 0.8 };

/** What newcomers have in their pocket, and what one can carry. */
export const START = 40;
export const CARRY = { weapons: 2, pairs: 4, cash: 99999 };
/** A pair of trainers, wherever a thing is asked for by its number. */
export const PAIR = KNIFE + 1;
/** Pairs that take up one place on the shelf. */
export const STACK = 4;

/** Something to eat: where, what it costs, how much blood it puts back, and whether it also mends wounds and grows back what has come off. */
export const FOOD = [
  { key: 'doner', at: 'doner', name: 'Doner', price: 22, blood: 35, whole: true },
  { key: 'rice', at: 'cafe', name: 'Rice and lamb', price: 14, blood: 35, whole: false },
  { key: 'sambuus', at: 'cafe', name: 'Two sambuus', price: 6, blood: 14, whole: false },
];

const idOf = (key) => THINGS.find((t) => t.key === key).id;
/** What the shops always have, by the keys of PLACES in town.js. */
const GOODS = {
  tools: ['umbrella', 'bat', 'machete', 'pike', 'trimmer', 'axe'].map(idOf),
  norf: ['collar', 'mitts', 'wellies', 'vest', 'pads', 'sleeves'].map(idOf),
};
/** What has fallen off the back of a van: three things at a time, always in the same order. */
const VAN = [['tray', 'pistol', 'greaves'], ['grille', 'smg', 'sword'], ['musket', 'shotgun', 'cuirass']].map((list) => list.map(idOf));
export const VAN_EVERY = 240; // seconds
/** The things one can buy at a counter at time t (seconds since the town opened). */
export function goodsAt(place, t) {
  if (place === 'boot') return VAN[Math.floor(t / VAN_EVERY) % VAN.length];
  return Object.hasOwn(GOODS, place) ? GOODS[place] : [];
}
/** Seconds until there is something else on the blanket of the boot sale. */
export const vanIn = (t) => VAN_EVERY - (t % VAN_EVERY);

// ------------------------------------------------------------------------------------------------
// The bando

/**
 * What one can do up. prices: of every level after the first, which is free and wretched. does: the number that counts at each level.
 *   door     Ps that fit into the tin             shelves  places for things
 *   bed      seconds to sleep off all wounds      bench    the state things can be brought to at home (see CARE), 0 = no bench
 *   weights  per cent less Graft for training     sofa     people in the crew
 * The order never changes: `house` counts by it. Everything together costs 15,000 Ps.
 */
export const HOUSE = [
  { key: 'door', name: 'Door', prices: [120, 600, 2000], does: [150, 600, 2500, 10000] },
  { key: 'shelves', name: 'Shelves', prices: [80, 320, 900, 2200], does: [2, 4, 7, 11, 16] },
  { key: 'bed', name: 'Bed', prices: [100, 500, 1600], does: [40, 25, 15, 8] },
  { key: 'bench', name: 'Bench', prices: [180, 700, 1800], does: [0, 1, 2, 3] },
  { key: 'weights', name: 'Weights', prices: [150, 500, 1350], does: [0, 5, 10, 15] },
  { key: 'sofa', name: 'Sofa', prices: [100, 500, 1300], does: [2, 3, 4, 5] },
];
const PART = Object.fromEntries(HOUSE.map((h, i) => [h.key, i]));
/** What part `key` of this house can do: see HOUSE. */
export const homeOf = (save, key) => HOUSE[PART[key]].does[save.house[PART[key]]];

/** How far a house has come, as one sees it from the street: 0 boarded up, to 4 when somebody has made something of it. */
export function stageOf(house) {
  let spent = 0;
  HOUSE.forEach((h, i) => {
    for (let k = 0; k < house[i]; k++) spent += h.prices[k];
  });
  return [100, 1000, 4000, 9500].filter((n) => spent >= n).length;
}

// ------------------------------------------------------------------------------------------------
// A save

const none = (n) => Array.from({ length: n }, () => 0);

/**
 * Everything the town knows about somebody. This is what the page keeps on the device, and a Roblox server in its DataStore:
 *   life       body, skill, Graft, and what they have on them, as in One Life (life.js)
 *   broken     bits of THINGS: pieces of armour on them that have come apart and cannot be worn until they are mended
 *   cash, tin  Ps in the pocket, and at home
 *   stash      bits of THINGS at home; shelf: the state each of them is in
 *   pairs, shelfPairs   trainers to trade with, on them and at home; paid: what those on them have cost together
 *   house      levels, in the order of HOUSE
 *   look       colour, hat and skin they have chosen, as numbers; empty = they have never chosen any
 *   wardrobe, outfit   their clothes, and which of them they have on (ten numbers): see wear.js. An empty outfit = whatever somebody with their looks comes to town in
 *   crew       null or { key, name: [i, j], color, own: did they found it, with: faces of the others, if they did }, see crews.js
 *   word, run, clean, marks, fair   their name in the streets, see word.js. fox: seconds the fox has kept them company
 *   age        minutes in town
 *   out        0 = nothing is going on, 1 = in the middle of a fight, 2 = beaten and on the floor. Whoever pulls the plug pays for it: see plugPulled
 *   stats      what they have done, all lives together, by the names of STATS
 */
export const newStreet = () => ({
  v: 1, life: newLife(), broken: 0, cash: START, tin: 0, stash: 0, shelf: none(THINGS.length), pairs: 0, shelfPairs: 0, paid: 0, house: none(HOUSE.length),
  look: [], wardrobe: [], outfit: [], crew: null, word: 900, run: 0, clean: 1, marks: none(8), fair: 0, fox: 0, age: 0, out: 0, stats: Object.fromEntries(STATS.map((k) => [k, 0])),
});

/** fights: settled ones; floored: others; beaten: themselves; ended, freed: what they did with those; lives: of their own that are over; earned: Ps from work. */
export const STATS = ['fights', 'floored', 'beaten', 'ended', 'freed', 'lives', 'doners', 'trolleys', 'murals', 'trouble', 'earned'];

const whole = (n, most) => (typeof n === 'number' && n > 0 && n <= 2 ** 53 ? Math.min(Math.floor(n), most) : 0);
const listOf = (v, length, most) => Array.from({ length }, (_, i) => whole(Array.isArray(v) ? v[i] : 0, most));

const EVERY = 2 ** THINGS.length - 1;
const count = (bits) => THINGS.filter((t) => (bits & (1 << t.id)) !== 0).length;
/** Places on the shelves that are taken. */
export const shelved = (save) => count(save.stash) + Math.ceil(save.shelfPairs / STACK);

/** Colour, hat and skin as numbers that exist, or an empty list: all three or none. */
export function fitLook(v) {
  if (!Array.isArray(v) || v.length !== 3) return [];
  return [whole(v[0], COLORS.length - 1), whole(v[1], HATS.length - 1), whole(v[2], SKINS.length - 1)];
}

/** A save out of whatever was stored or sent: what makes no sense is left out, and what nobody could carry or keep. Whoever got out of a fight by pulling the plug pays for it here. */
export function fitStreet(v) {
  const save = newStreet();
  if (!v || typeof v !== 'object' || v.v !== save.v) return save;
  save.life = fitLife(v.life);
  slim(save.life);
  save.broken = whole(v.broken, EVERY) & save.life.owned;
  for (const t of THINGS) if (t.slot < 0) save.broken &= ~(1 << t.id);
  save.house = HOUSE.map((h, i) => whole(Array.isArray(v.house) ? v.house[i] : 0, h.prices.length));
  save.cash = whole(v.cash, CARRY.cash);
  save.tin = whole(v.tin, homeOf(save, 'door'));
  save.pairs = whole(v.pairs, CARRY.pairs);
  save.paid = save.pairs > 0 ? whole(v.paid, 9999) : 0;
  let places = homeOf(save, 'shelves');
  const stash = whole(v.stash, EVERY);
  for (const t of THINGS) {
    if ((stash & (1 << t.id)) === 0 || places === 0) continue;
    save.stash |= 1 << t.id;
    save.shelf[t.id] = whole(Array.isArray(v.shelf) ? v.shelf[t.id] : 0, CARE.length - 1);
    places--;
  }
  save.shelfPairs = whole(v.shelfPairs, places * STACK);
  save.look = fitLook(v.look);
  save.wardrobe = fitWardrobe(v.wardrobe);
  save.outfit = Array.isArray(v.outfit) && v.outfit.length > 0 ? packOutfit(fitOutfit(v.outfit, save.wardrobe)) : [];
  save.word = Math.max(100, whole(v.word, 3000) || save.word);
  save.run = whole(v.run, 9999);
  save.clean = whole(v.clean, 5);
  save.marks = listOf(v.marks, save.marks.length, 9999);
  for (const k of ['fair', 'fox', 'age']) save[k] = whole(v[k], 1e9);
  for (const k of STATS) save.stats[k] = whole(v.stats && typeof v.stats === 'object' ? v.stats[k] : 0, 1e9);
  const c = v.crew;
  if (c && typeof c === 'object' && whole(c.key, 2 ** 53) > 0 && Array.isArray(c.name)) {
    save.crew = {
      key: whole(c.key, 2 ** 53), name: [whole(c.name[0], 99), whole(c.name[1], 99)], color: whole(c.color, 99), own: c.own === true,
      with: Array.isArray(c.with) ? c.with.slice(0, 4).map((f) => whole(f, 2 ** 53)).filter((f) => f > 0) : [],
    };
  }
  return plugPulled(save, v.out);
}

/** One piece of armour for each place, and two weapons: whoever has more on them leaves the cheapest behind. */
function slim(life) {
  for (let slot = -1; slot < 4; slot++) {
    const mine = THINGS.filter((t) => t.slot === slot && owns(life, t.id)).sort((a, b) => priceOf(b.id) - priceOf(a.id));
    for (const t of mine.slice(slot < 0 ? CARRY.weapons : 1)) lose(life, t.id);
  }
  // What nobody buys or chooses in the streets.
  life.upgrades = 0;
  // Whatever one carries one wears.
  const kit = [0, 0, 0, 0];
  for (const t of THINGS) if (t.slot >= 0 && owns(life, t.id)) kit[t.slot] = t.n;
  wear(life, kit, life.weapon);
}

/** Somebody who has played One Life comes to town: body and skill come along, things do not. Once: after that they have a save. */
export function moveIn(v) {
  const save = newStreet();
  if (!v || typeof v !== 'object') return save;
  const life = fitLife(v);
  for (const k of Object.keys(newGrind())) save.life[k] = life[k];
  save.life.nights = life.nights;
  return save;
}

/** What is worn in a fight: everything on them that has not come apart. */
export const kitOf = (save) => save.life.kit.map((n, slot) => (n > 0 && isBroken(save, pieceOf(slot, n)) ? 0 : n));
export const isBroken = (save, id) => (save.broken & (1 << id)) !== 0;
const pieceOf = (slot, n) => THINGS.find((t) => t.slot === slot && t.n === n).id;
/** The number in THINGS of weapon number w, or -1 for the kitchen knife and bare hands. */
export function weaponId(w) {
  const t = THINGS.find((o) => o.slot < 0 && o.n === w);
  return t ? t.id : -1;
}
/** The weapon in the coat besides the one they use: its number in WEAPON_LIST. The kitchen knife if there is none. */
export function spareOf(life) {
  const t = THINGS.find((o) => o.slot < 0 && owns(life, o.id) && o.n !== life.weapon);
  return t ? t.n : FIRST;
}

// ------------------------------------------------------------------------------------------------
// Buying, selling, mending. Ps that change hands with a shop are given back, so that whoever hosts can keep the books

/** Is there room on them for thing number id? 'own' = they have one like it, 'slot' = something else is there, 'hands' = two weapons already. */
export function whyNotCarry(save, id) {
  if (owns(save.life, id)) return 'own';
  const { slot } = THINGS[id];
  const mine = THINGS.filter((t) => t.slot === slot && owns(save.life, t.id)).length;
  if (slot < 0) return mine >= CARRY.weapons ? 'hands' : '';
  return mine > 0 ? 'slot' : '';
}

export function whyNotBuy(save, id) {
  if (!Number.isInteger(id) || id < 0 || id >= THINGS.length) return 'none';
  return whyNotCarry(save, id) || (save.cash < priceOf(id) ? 'poor' : '');
}

/** Returns the Ps it took. */
export function buy(save, id) {
  if (whyNotBuy(save, id) !== '') return 0;
  save.cash -= priceOf(id);
  gain(save.life, id);
  return priceOf(id);
}

/** What Quid Pro Quo pays for it. */
export const sellPrice = (save, id) => Math.floor(priceOf(id) * (isBroken(save, id) ? SHARE.broken : SHARE.sold));

export const whyNotSell = (save, id) => (Number.isInteger(id) && id >= 0 && id < THINGS.length && owns(save.life, id) ? '' : 'none');

/** Returns the Ps it brought. */
export function sell(save, id) {
  if (whyNotSell(save, id) !== '') return 0;
  const ps = sellPrice(save, id);
  save.broken &= ~(1 << id);
  lose(save.life, id);
  save.cash += ps;
  return ps;
}

/** What the next step of care costs, or making it whole again. bench: 0 = at the garage, or the level of the bench at home. */
export function mendPrice(save, id, bench = 0) {
  const share = isBroken(save, id) ? MEND.broken : MEND.steps[save.life.care[id]];
  return Math.max(1, Math.round(priceOf(id) * share * (bench > 0 ? MEND.home : 1)));
}

/** 'top' = it is Mint, 'bench' = the bench at home is not good enough for that. */
export function whyNotMend(save, id, bench = 0) {
  if (!Number.isInteger(id) || id < 0 || id > KNIFE || (id < KNIFE && !owns(save.life, id))) return 'none';
  if (!isBroken(save, id)) {
    if (save.life.care[id] >= CARE.length - 1) return 'top';
    if (bench > 0 && save.life.care[id] >= bench) return 'bench';
  }
  return save.cash < mendPrice(save, id, bench) ? 'poor' : '';
}

/** Returns the Ps it took. */
export function mend(save, id, bench = 0) {
  if (whyNotMend(save, id, bench) !== '') return 0;
  const ps = mendPrice(save, id, bench);
  save.cash -= ps;
  if (isBroken(save, id)) save.broken &= ~(1 << id);
  else save.life.care[id]++;
  return ps;
}

/** What the next step of the body costs in Graft. less: per cent, from the weights at home. */
export const trainPrice = (life, less = 0) => stepPrice(bodySum(life)) - Math.floor((stepPrice(bodySum(life)) * less) / 100);

/** Trains one step for a key of BODY. Returns why not, or ''. */
export function workOut(life, what, less = 0) {
  const i = BODY.findIndex((b) => b.key === what);
  if (i < 0) return 'none';
  const off = stepPrice(bodySum(life)) - trainPrice(life, less);
  life.graft += off;
  const why = whyNotTrain(life, i);
  if (why !== '' || !train(life, what)) {
    life.graft -= off;
    return why === 'top' ? 'top' : why === 'most' ? 'most' : 'graft';
  }
  return '';
}
export const TOP_STEP = STEPS;

// ------------------------------------------------------------------------------------------------
// At home

/** Onto the shelf. thing: a number of THINGS, or PAIR. */
export function whyNotPut(save, id) {
  if (id === PAIR) {
    if (save.pairs < 1) return 'none';
    return save.shelfPairs % STACK !== 0 || shelved(save) < homeOf(save, 'shelves') ? '' : 'full';
  }
  if (whyNotSell(save, id) !== '') return 'none';
  if (isBroken(save, id)) return 'broken';
  if ((save.stash & (1 << id)) !== 0) return 'own';
  return shelved(save) < homeOf(save, 'shelves') ? '' : 'full';
}

export function put(save, id) {
  if (whyNotPut(save, id) !== '') return false;
  if (id === PAIR) {
    movePairs(save, -1);
    save.shelfPairs++;
    return true;
  }
  const care = save.life.care[id];
  lose(save.life, id);
  save.stash |= 1 << id;
  save.shelf[id] = care;
  return true;
}

export function whyNotTake(save, id) {
  if (id === PAIR) return save.shelfPairs < 1 ? 'none' : save.pairs >= CARRY.pairs ? 'pairs' : '';
  if (!Number.isInteger(id) || id < 0 || id >= THINGS.length || (save.stash & (1 << id)) === 0) return 'none';
  return whyNotCarry(save, id);
}

export function take(save, id) {
  if (whyNotTake(save, id) !== '') return false;
  if (id === PAIR) {
    save.shelfPairs--;
    save.pairs++;
    save.paid += PAIRS.base;
    return true;
  }
  save.stash &= ~(1 << id);
  gain(save.life, id, save.shelf[id]);
  save.shelf[id] = 0;
  return true;
}

// Fewer pairs on them. What they paid for the rest goes down with it.
function movePairs(save, n) {
  const each = save.pairs > 0 ? save.paid / save.pairs : 0;
  save.pairs += n;
  save.paid = Math.round(each * save.pairs);
}

/** n Ps into the tin, or out of it if n is less than 0: as many as there are and as there is room for. Returns how many went. */
export function tin(save, n) {
  if (!Number.isInteger(n) || n === 0) return 0;
  const most = n > 0 ? Math.min(n, save.cash, homeOf(save, 'door') - save.tin) : -Math.max(0, Math.min(-n, save.tin, CARRY.cash - save.cash));
  if (most === 0) return 0;
  save.cash -= most;
  save.tin += most;
  return most;
}

/** What the next level of part `key` costs, 0 = there is none. */
export function upPrice(save, key) {
  const i = Object.hasOwn(PART, key) ? PART[key] : -1;
  return i < 0 || save.house[i] >= HOUSE[i].prices.length ? 0 : HOUSE[i].prices[save.house[i]];
}

export function whyNotUp(save, key) {
  if (typeof key !== 'string' || !Object.hasOwn(PART, key)) return 'none';
  const ps = upPrice(save, key);
  if (ps === 0) return 'top';
  return save.cash + save.tin < ps ? 'poor' : '';
}

/** Does it up, one level, with what is in the pocket and then with what is in the tin. Returns the Ps it took. */
export function doUp(save, key) {
  if (whyNotUp(save, key) !== '') return 0;
  const ps = upPrice(save, key);
  const pocket = Math.min(save.cash, ps);
  save.cash -= pocket;
  save.tin -= ps - pocket;
  save.house[PART[key]]++;
  return ps;
}

// ------------------------------------------------------------------------------------------------
// Trainers: two stalls whose prices swing against each other

/**
 * base: what a pair is worth in the long run; swing: how far a stall's timetable takes it up and down; step: what every pair moves it by;
 * calm: seconds in which most of that is forgotten; margin: what the stall keeps between buying and selling.
 */
export const PAIRS = { base: 45, swing: 19, step: 1, calm: 60, margin: 2 };
/** The two of them: seconds from one top to the next, and where in that they are when the town opens. */
export const STALLS = [
  { key: 'laces', every: 300, from: 0 },
  { key: 'kicks', every: 420, from: 0.5 },
];

/** push: how far buying and selling has moved the price lately. */
export const newMarket = () => STALLS.map(() => ({ push: 0 }));

const middle = (market, i, t) => PAIRS.base + PAIRS.swing * Math.sin((t / STALLS[i].every + STALLS[i].from) * Math.PI * 2) + market[i].push;
/** What stall number i asks for a pair at time t, and what it gives for one. */
export const asks = (market, i, t) => Math.max(1, Math.round(middle(market, i, t)));
export const gives = (market, i, t) => Math.max(1, Math.round(middle(market, i, t)) - PAIRS.margin - PAIRS.step);

/** What a stall asks without anybody's doing, for the curve on the screen. */
export const listed = (i, t) => Math.round(PAIRS.base + PAIRS.swing * Math.sin((t / STALLS[i].every + STALLS[i].from) * Math.PI * 2));

/** The prices forget what has been bought and sold. To be called now and then, dt seconds apart. */
export function forget(market, dt) {
  for (const m of market) {
    m.push *= 1 - Math.min(1, dt / PAIRS.calm);
    if (Math.abs(m.push) < 0.01) m.push = 0;
  }
}

export function whyNotTrade(save, market, i, n, t) {
  if (n !== 1 && n !== -1) return 'none';
  if (n < 0) return save.pairs < 1 ? 'none' : '';
  if (save.pairs >= CARRY.pairs) return 'pairs';
  return save.cash < asks(market, i, t) ? 'poor' : '';
}

/** One pair bought (n = 1) or sold (n = -1) at stall number i. Returns the Ps it took, or less than 0 for what it brought. */
export function trade(save, market, i, n, t) {
  if (whyNotTrade(save, market, i, n, t) !== '') return 0;
  if (n > 0) {
    const ps = asks(market, i, t);
    save.cash -= ps;
    save.pairs++;
    save.paid += ps;
    market[i].push += PAIRS.step;
    return ps;
  }
  const ps = gives(market, i, t);
  save.cash += ps;
  movePairs(save, -1);
  market[i].push -= PAIRS.step;
  return -ps;
}

// ------------------------------------------------------------------------------------------------
// When somebody has been beaten

/** All their Ps go to the winner. to: null = nobody is there to take them. Returns how many. */
export function empty(from, to) {
  const ps = from.cash;
  from.cash = 0;
  if (to !== null) to.cash += ps;
  return ps;
}

/**
 * One thing goes from one to the other. What does not fit on the winner any more, or what they have already, is flogged on the spot. Of two that are
 * alike one keeps the better one. Returns the Ps that brought, 0 = they have it on them.
 */
export function handOver(from, to, id) {
  const care = from.life.care[id];
  const broken = isBroken(from, id);
  from.broken &= ~(1 << id);
  lose(from.life, id);
  if (whyNotCarry(to, id) === '') {
    gain(to.life, id, care);
    if (broken) to.broken |= 1 << id;
    return 0;
  }
  if (owns(to.life, id) && !broken) {
    to.life.care[id] = Math.max(to.life.care[id], care);
    to.broken &= ~(1 << id);
  }
  const ps = Math.floor(priceOf(id) * (broken ? SHARE.broken : 1) * SHARE.flogged);
  to.cash += ps;
  return ps;
}

/**
 * Everything they had on them: Ps, weapons, armour, trainers, and of their clothes the dearest piece, which remembers whose it was (name). Returns
 * { cash, got: [things], flogged: [things], ps: what those brought, pairs: that fitted, garm: the piece, or null }. to: null = nobody takes it, it is gone.
 */
export function strip(from, to, name = '') {
  const out = { cash: empty(from, to), got: [], flogged: [], ps: 0, pairs: 0, garm: loseWear(from, name) };
  for (const t of THINGS) {
    if (!owns(from.life, t.id)) continue;
    if (to === null) {
      lose(from.life, t.id);
      continue;
    }
    const ps = handOver(from, to, t.id);
    if (ps > 0) out.flogged.push(t.id);
    else out.got.push(t.id);
    out.ps += ps;
  }
  from.broken = 0;
  if (to !== null) {
    out.pairs = Math.min(from.pairs, CARRY.pairs - to.pairs);
    to.pairs += out.pairs;
    to.paid += out.pairs * PAIRS.base;
    const rest = from.pairs - out.pairs;
    if (rest > 0) {
      const ps = Math.floor(rest * PAIRS.base * SHARE.flogged);
      to.cash += ps;
      out.ps += ps;
    }
  }
  from.pairs = 0;
  from.paid = 0;
  if (to !== null && out.garm !== null) out.ps += keepWear(to, out.garm);
  return out;
}

/** This life is over: body and Graft are gone, and what the hands have learned is halved. The house, what is in it, the crew and the name stay. */
export function bury(save) {
  const over = save.life;
  save.life = nextLife(over);
  save.broken = 0;
  save.marks = save.marks.map(() => 0);
  save.stats.lives++;
  return over;
}

/**
 * Somebody pulled the plug, and the town they were in is gone with them (a game on one's own device). out: 0 = there was nothing going on,
 * 1 = in a fight: the Ps on them are gone, 2 = beaten and on the floor: that life is over, with everything they carried.
 */
export function plugPulled(save, out) {
  if (out === 1) empty(save, null);
  else if (out === 2) {
    strip(save, null);
    bury(save);
  }
  return save;
}
