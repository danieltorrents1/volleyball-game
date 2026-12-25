// One Life: what a player owns until somebody takes it. A life begins with a kitchen knife and nothing else, picks up
// armour and weapons night after night, and is over for good when the one who beat you finishes you. If they spare you,
// you keep your life and nearly everything you have. What one can train, learn and look after on the way is in grind.js.
//
// There is no luck in here. What is on offer depends only on what a life has chosen before, so everybody can plan
// ahead; who waits on the street depends only on how many nights it has won; and bots spare people by fixed rules.
//
// Pure calculations on plain data, like progress.js: the web game keeps a life on the phone, a Roblox server would keep
// the very same one in a DataStore. A life is a handful of numbers:
//   { nights, wins, kills, spared, picks, at: where in the stall the next offer begins, owned: bits of THINGS,
//     upgrades: bits of UPGRADES, kit: what is worn, weapon: its id, care: the state of every thing, and for grind.js
//     career, graft, body: seven numbers, skill: points with every weapon, met: the last people they fought }
import { GEAR, SLOTS } from './gear.js';
import {
  BODY, CARE, GOOD, MOST, STEPS, bodySum, fitGrind, knowing, newGrind, noPerks, pointsFor, polishPrice, remembered, stepPrice, stepsAt, takeHome, trained,
} from './grind.js';
import { WEAPONS, WEAPON_LIST } from './weapons.js';

export const LIFE = {
  floor: 6, // seconds somebody who has been beaten lies there while the winner makes up their mind
  grace: 0.7, // seconds in which no blow counts as an answer: the swing that beat them, and the one after it, finish nobody
  reach: 1.7, // how close the winner has to be to spare them
  ease: 0.4, // share of its weight that armour costs in this mode: what you have earned should be worth having
  tear: 2.5, // and how much sooner than in a quick fight it has had enough: an edge, never the win. See the suite `grind` in tools/tourney.mjs
  past: 8, // how many lives that are over are remembered
};
/** What everybody has at home, and nobody can take away. */
export const FIRST = WEAPONS.knife.id;

/** What things are worth: which one a winner wants most, which one the river takes, and how much of a target you are. */
const WORTH = {
  collar: 2, grille: 3, tray: 3, vest: 5, cuirass: 8, mitts: 2, sleeves: 5, wellies: 2, pads: 4, greaves: 6,
  umbrella: 2, bat: 3, machete: 3, pike: 4, pistol: 4, smg: 5, trimmer: 5, musket: 5, shotgun: 6, axe: 6, sword: 6,
};

/**
 * Everything that can be owned, won and lost: { id, key, name, slot, n, worth }. slot 0 to 3 = armour, piece n of that
 * slot in GEAR; slot -1 = weapon number n. The order never changes: `owned` has one bit for each.
 */
export const THINGS = [];
SLOTS.forEach((slot, s) => {
  GEAR[slot].forEach((g, n) => {
    if (n > 0) THINGS.push({ id: THINGS.length, key: g.key, name: g.name, slot: s, n, worth: WORTH[g.key] });
  });
});
for (const w of WEAPON_LIST) {
  if (w.kind !== 'fists' && w.id !== FIRST) THINGS.push({ id: THINGS.length, key: w.key, name: w.name, slot: -1, n: w.id, worth: WORTH[w.key] });
}
const EVERY_THING = 2 ** THINGS.length - 1;

/** The kitchen knife is none of the THINGS, for nobody can lose it. But it can be looked after like them, under this number. */
export const KNIFE = THINGS.length;
const KNIFE_WORTH = 2;

/** What is picked up at the stall and cannot be taken off anybody, only lost with the life. */
export const UPGRADES = [
  { key: 'star', name: 'Main Character', text: 'Every night starts with one bolt of Hype.', hype: 1 },
  { key: 'spare', name: 'Backup Knife', text: 'Lose your weapon and you pull out another, once a night.', backup: 1 },
];
const EVERY_UPGRADE = 2 ** UPGRADES.length - 1;

/** Everything a life has to say in a fight: see noPerks in grind.js. */
export function perksOf(life) {
  const p = noPerks();
  trained(p, life.body);
  UPGRADES.forEach((u, i) => {
    if (!knows(life, i)) return;
    if (u.hype !== undefined) p.hype += u.hype;
    if (u.backup !== undefined) p.backup = 1;
  });
  p.skill = life.skill.map((n) => Math.floor(stepsAt(n)));
  p.worn = life.kit.map((n, s) => (n > 0 ? life.care[thingId(s, n)] : 0));
  p.tool = life.care[toolOf(life)];
  p.knife = life.care[KNIFE];
  return p;
}

// ------------------------------------------------------------------------------------------------
// One life

export const newLife = () => ({
  v: 2, nights: 0, wins: 0, kills: 0, spared: 0, picks: 0, at: 0, owned: 0, upgrades: 0, kit: [0, 0, 0, 0], weapon: FIRST,
  care: Array.from({ length: THINGS.length + 1 }, () => 0), ...newGrind(),
});

export const copyOf = (life) => ({ ...life, kit: [...life.kit], care: [...life.care], body: [...life.body], skill: [...life.skill], met: [...life.met] });

/** What comes after a life that is over: nothing, except that the hands remember half of what they knew. */
export function nextLife(life) {
  const next = newLife();
  next.career = life.career;
  next.skill = life.skill.map(remembered);
  next.met = [...life.met];
  return next;
}

export const owns = (life, id) => (life.owned & (1 << id)) !== 0;
export const thingsOf = (life) => THINGS.filter((t) => owns(life, t.id));
export const knows = (life, i) => (life.upgrades & (1 << i)) !== 0;
const thingId = (slot, n) => {
  const t = THINGS.find((o) => o.slot === slot && o.n === n);
  return t ? t.id : -1;
};
/** The number under which the weapon they carry is looked after. */
export const toolOf = (life) => (life.weapon === FIRST ? KNIFE : thingId(-1, life.weapon));

/** Is there anything to lose? */
export const isFresh = (life) => life.owned === 0 && life.upgrades === 0 && life.nights === 0;

/** Everything they have, as one number: three for each of the UPGRADES, one for every step of the body. */
export function worthOf(life) {
  let sum = bodySum(life);
  for (const t of THINGS) if (owns(life, t.id)) sum += t.worth;
  UPGRADES.forEach((u, i) => {
    if (knows(life, i)) sum += 3;
  });
  return sum;
}

/** Puts on what they own out of what they ask for. */
export function wear(life, kit, weapon) {
  life.kit = SLOTS.map((_, s) => {
    const n = Array.isArray(kit) ? kit[s] : 0;
    const id = Number.isInteger(n) && n > 0 ? thingId(s, n) : -1;
    return id >= 0 && owns(life, id) ? n : 0;
  });
  const id = Number.isInteger(weapon) ? thingId(-1, weapon) : -1;
  life.weapon = id >= 0 && owns(life, id) ? weapon : FIRST;
}

const whole = (n, most) => (typeof n === 'number' && n > 0 && n < 1e9 ? Math.min(Math.floor(n), most) : 0);

/** A life out of whatever was stored or sent: what makes no sense is left out, and what nobody could have by now. */
export function fitLife(v) {
  const life = newLife();
  if (!v || typeof v !== 'object') return life;
  for (const k of ['nights', 'kills', 'spared', 'picks']) life[k] = whole(v[k], 9999);
  life.wins = Math.min(whole(v.wins, 9999), life.nights);
  life.picks = Math.min(life.picks, life.nights + 1);
  life.owned = whole(v.owned, EVERY_THING);
  if (v.v === 2) {
    life.at = whole(v.at, OFFERS.length - 1);
    life.upgrades = whole(v.upgrades, EVERY_UPGRADE);
    fitGrind(life, v);
  } else carryOver(life, v);
  life.care = life.care.map((_, id) => (id === KNIFE || owns(life, id) ? whole(Array.isArray(v.care) ? v.care[id] : 0, CARE.length - 1) : 0));
  wear(life, v.kit, v.weapon);
  return life;
}

/**
 * Lives from before there was anything to train (v: 1). They had learned eight things at one go, one bit each. Six of
 * them are now ways of ten steps: whoever had one keeps three steps of it, which is a good third of what it did,
 * and gets Graft for every night lived. The other two stay as they are.
 */
const OLD = { body: ['lungs', 'legs', 'skull', 'bones', 'blood', 'hands'], steps: 3, graft: GOOD.graft / 2 };
function carryOver(life, v) {
  const bits = whole(v.upgrades, 255);
  const body = BODY.map((b) => {
    const i = OLD.body.indexOf(b.key);
    return i >= 0 && (bits & (1 << i)) !== 0 ? OLD.steps : 0;
  });
  life.at = (life.picks * 3) % OFFERS.length;
  UPGRADES.forEach((u, i) => {
    if ((bits & (1 << (OLD.body.length + i))) !== 0) life.upgrades |= 1 << i;
  });
  fitGrind(life, { body, graft: OLD.graft * life.nights, career: life.nights });
}

/** Something new. It goes on at once if there is room for it, or if it is better than the kitchen knife. care: the state it is in. */
export function gain(life, id, care = 0) {
  const t = THINGS[id];
  if (!t) return false;
  // Of two that are alike one keeps the better one.
  life.care[id] = Math.max(life.care[id], care);
  if (owns(life, id)) return false;
  life.owned |= 1 << id;
  if (t.slot < 0) {
    if (life.weapon === FIRST) life.weapon = t.n;
  } else if (life.kit[t.slot] === 0) life.kit[t.slot] = t.n;
  return true;
}

/** Something gone. The best of what is left takes its place. */
export function lose(life, id) {
  const t = THINGS[id];
  if (!t || !owns(life, id)) return false;
  life.owned &= ~(1 << id);
  life.care[id] = 0;
  let next = null;
  for (const o of THINGS) if (o.slot === t.slot && owns(life, o.id) && (next === null || o.worth > next.worth)) next = o;
  if (t.slot < 0) {
    if (life.weapon === t.n) life.weapon = next === null ? FIRST : next.n;
  } else if (life.kit[t.slot] === t.n) life.kit[t.slot] = next === null ? 0 : next.n;
  return true;
}

/** The best thing they have, for somebody who owns `have` already (bits). -1 if there is nothing. */
export function bestOf(life, have = 0) {
  let best = -1;
  for (const t of THINGS) {
    if (!owns(life, t.id) || (have & (1 << t.id)) !== 0) continue;
    if (best < 0 || t.worth > THINGS[best].worth) best = t.id;
  }
  return best;
}

/** Walked out in the middle of a fight: that costs the best thing. Returns what it was, or -1. */
export function legIt(life) {
  const id = bestOf(life);
  if (id >= 0) lose(life, id);
  return id;
}

/** Why something cannot be looked after now: 'none' (they do not have it), 'top' (it is Mint), 'graft' (too dear). '' = it can. id: of THINGS, or KNIFE. */
export function whyNotPolish(life, id) {
  if (!Number.isInteger(id) || id < 0 || id > KNIFE || (id < KNIFE && !owns(life, id))) return 'none';
  if (life.care[id] >= CARE.length - 1) return 'top';
  return life.graft < carePrice(life, id) ? 'graft' : '';
}

/** What the next step of care costs for something they own. 0 = there is none left. */
export const carePrice = (life, id) => polishPrice(id === KNIFE ? KNIFE_WORTH : THINGS[id].worth, life.care[id]);

/** Looks after one thing, one step. */
export function polish(life, id) {
  if (whyNotPolish(life, id) !== '') return false;
  life.graft -= carePrice(life, id);
  life.care[id]++;
  return true;
}

/**
 * What is within reach, the nearest first: [{ kind, what, step, nights }]. nights: good nights until then, 0 = now.
 *   kind 'body'   what: a number in BODY. The one they have come furthest with: whoever has begun wants to see it through
 *   kind 'skill'  what: the weapon they carry
 *   kind 'care'   what: a number in THINGS, or KNIFE. The cheapest of what they wear and carry
 */
export function goalsOf(life) {
  const goals = [];
  const nights = (need, each) => Math.max(0, Math.ceil(need / each));
  const taken = bodySum(life);
  let i = -1;
  life.body.forEach((n, k) => {
    if (n < STEPS && (i < 0 || n > life.body[i])) i = k;
  });
  if (taken < MOST) goals.push({ kind: 'body', what: i, step: life.body[i] + 1, nights: nights(stepPrice(taken) - life.graft, GOOD.graft) });
  const { step, points, next } = knowing(life, life.weapon);
  if (next !== null) goals.push({ kind: 'skill', what: life.weapon, step: step + 1, nights: nights(next - points, GOOD.points) });
  const mine = [toolOf(life)];
  life.kit.forEach((n, s) => {
    if (n > 0) mine.push(thingId(s, n));
  });
  let id = -1;
  for (const k of mine) if (life.care[k] < CARE.length - 1 && (id < 0 || carePrice(life, k) < carePrice(life, id))) id = k;
  if (id >= 0) goals.push({ kind: 'care', what: id, step: life.care[id] + 1, nights: nights(carePrice(life, id) - life.graft, GOOD.graft) });
  return goals.sort((a, b) => a.nights - b.nights);
}

// ------------------------------------------------------------------------------------------------
// One thing before the first night, and one after every night you live through

/** How many choices somebody has not made yet. */
export const due = (life) => (offerOf(life).length > 0 ? life.nights + 1 - life.picks : 0);

/** A choice is a number: a thing, or LEARN + an upgrade. */
export const LEARN = 64;
export const choiceName = (c) => (c >= LEARN ? UPGRADES[c - LEARN].name : THINGS[c].name);

/** What is on offer, three at a time, from left to right and then from the beginning again. Whatever somebody has already is passed over. */
const STALL = [
  'wellies', 'bat', 'collar', 'umbrella', 'tray', 'machete', 'mitts', 'pistol', 'vest', 'pike', 'grille', 'smg',
  'pads', 'star', 'sword', 'sleeves', 'spare', 'axe', 'greaves', 'trimmer', 'cuirass', 'musket', 'shotgun',
];
const OFFERS = [];
for (const key of STALL) {
  const t = THINGS.find((o) => o.key === key);
  const u = UPGRADES.findIndex((o) => o.key === key);
  if (t) OFFERS.push(t.id);
  else if (u >= 0) OFFERS.push(LEARN + u);
}

const has = (life, c) => (c >= LEARN ? knows(life, c - LEARN) : owns(life, c));

/**
 * The three things a life can choose from now. ahead: 1 = what it will be next time if nothing changes, without what is
 * on offer now: near the end of the stall that can be fewer than three.
 */
export function offerOf(life, ahead = 0) {
  const n = OFFERS.length;
  const left = [];
  for (let i = 0; i < n; i++) {
    const c = OFFERS[(life.at + i) % n];
    if (!has(life, c)) left.push(c);
  }
  return left.slice(ahead * 3, ahead * 3 + 3);
}

/** Takes one of them. Next time the stall goes on behind the last one. */
export function choose(life, c) {
  const offer = offerOf(life);
  if (due(life) <= 0 || !offer.includes(c)) return false;
  life.at = (OFFERS.indexOf(offer[offer.length - 1]) + 1) % OFFERS.length;
  if (c >= LEARN) life.upgrades |= 1 << (c - LEARN);
  else gain(life, c);
  life.picks++;
  return true;
}

// ------------------------------------------------------------------------------------------------
// The morning after

/** The ways to go that are nobody's decision. They cost the best thing, but never the life. */
const ACCIDENTS = ['thames', 'road', 'fall', 'train', 'hand', 'sign', 'nicked', 'left'];
export const isAccident = (how) => ACCIDENTS.includes(how);

/**
 * Settles a night. seats: [{ id, life, how, by, tally }] in the order in which they went out, the winner last.
 *   how    'won', 'dead' (finished), 'spared', 'lost' (an accident) or 'away' (nobody made up their mind, or a draw)
 *   by     the id of whoever finished or spared them, or -1
 *   tally  what they did and to whom, see grind.js. None for bots, and for those who walked out: they learn nothing
 * Changes the lives; whoever is dead gets a new one. Returns what to tell everybody:
 *   [{ id, how, by, got: [things], lost: [things], finer: [things they had already, but not in such a good state],
 *      over: the life that has ended, or null, earned: what the night has taught them (see takeHome in grind.js), or null }]
 */
export function settle(seats) {
  const news = seats.map((s) => ({ id: s.id, how: s.how, by: s.by, got: [], lost: [], finer: [], over: null, earned: null }));
  // First what everybody has learned, for that is theirs whatever happens next.
  seats.forEach((s, i) => {
    if (s.tally) news[i].earned = takeHome(s.life, s.tally, s.how === 'won');
  });
  // Whoever takes everything off somebody can still lose it all the same night: hence the order.
  seats.forEach((s, i) => {
    const mine = news[i];
    const k = s.by >= 0 ? seats.findIndex((o) => o.id === s.by) : -1;
    const winner = k >= 0 ? seats[k].life : null;
    if (s.how === 'dead') {
      mine.over = copyOf(s.life);
      for (const t of thingsOf(s.life)) {
        mine.lost.push(t.id);
        if (!winner) continue;
        const was = winner.care[t.id];
        if (gain(winner, t.id, s.life.care[t.id])) news[k].got.push(t.id);
        else if (winner.care[t.id] > was) news[k].finer.push(t.id);
      }
      if (winner) winner.kills++;
      Object.assign(s.life, nextLife(s.life));
      return;
    }
    s.life.nights++;
    if (s.how === 'won') s.life.wins++;
    else if (s.how === 'spared') {
      const id = winner ? bestOf(s.life, winner.owned) : -1;
      if (winner) winner.spared++;
      if (id >= 0) {
        gain(winner, id, s.life.care[id]);
        lose(s.life, id);
        mine.lost.push(id);
        news[k].got.push(id);
      }
    } else if (s.how === 'lost') {
      const id = legIt(s.life);
      if (id >= 0) mine.lost.push(id);
    }
  });
  return news;
}

// ------------------------------------------------------------------------------------------------
// The street: who waits for somebody who goes out alone

const [T, L, R, B] = [0, 1, 2, 3]; // Tourist, Local, Roadman, Final Boss
/**
 * One entry a night: the place, and [level, armour, weapon, names] of everybody who is there. The second name is for the
 * second time round, and so on.
 */
const STREET = [
  ['estate', [T, [0, 0, 0, 0], 'fists', ['Dizzy', 'Chantelle']]],
  ['shop', [T, [0, 0, 0, 1], 'bat', ['Big Kev', 'Imran']]],
  ['tube', [L, [1, 0, 0, 0], 'knife', ['Abdi', 'Zaynab']]],
  ['bus', [T, [0, 1, 0, 0], 'umbrella', ['Priya', 'Kacper']], [T, [0, 0, 1, 0], 'knife', ['Lil Dave', 'Dizzy']]],
  ['estate', [L, [0, 2, 0, 1], 'bat', ['Moped Mike', 'Adeer Farah']]],
  ['bridge', [L, [2, 0, 1, 0], 'pike', ['Big Harj', 'Shaz']], [T, [0, 0, 0, 0], 'knife', ['Biscuits', 'Abdi']]],
  ['shop', [R, [1, 0, 0, 2], 'sword', ['Tunde', 'Yusuf']]],
  ['ben', [L, [0, 1, 0, 2], 'pistol', ['Smiley', 'Pigeon Pete']], [L, [0, 0, 1, 1], 'bat', ['Yusuf', 'Priya']]],
  ['tube', [R, [2, 2, 0, 0], 'axe', ['Hodan', 'Big Harj']], [T, [0, 0, 0, 0], 'bat', ['Shaz', 'Big Kev']]],
  ['estate', [B, [2, 3, 2, 3], 'sword', ['Nan', 'Auntie Meena']]],
];

/**
 * What bots train, the first four of each: they too have to choose. Who has trained what depends on the night, so that no
 * two in a row are alike. ahead: how far each level is with that, compared with a player who has won so many nights.
 */
const TRAINED = [
  ['lungs', 'arms', 'legs', 'blood'],
  ['arms', 'bones', 'skull', 'lungs'],
  ['legs', 'lungs', 'hands', 'skull'],
  ['blood', 'hands', 'bones', 'arms'],
];
const AHEAD = [0.3, 0.6, 0.9, 1.1];

/** Gives a bot what somebody who has won so many nights would have by now. */
function grow(life, level, wins) {
  const nights = wins * AHEAD[level];
  let graft = nights * GOOD.graft;
  let taken = 0;
  while (taken < MOST && graft >= stepPrice(taken)) {
    graft -= stepPrice(taken);
    const key = TRAINED[wins % TRAINED.length][taken % 4];
    life.body[BODY.findIndex((b) => b.key === key)]++;
    taken++;
  }
  life.skill[life.weapon] = Math.min(pointsFor(STEPS), Math.floor(nights * GOOD.points));
  // Everything they have on them is in the same state: one step for every ten of the body.
  const state = Math.min(CARE.length - 1, Math.floor(taken / 10));
  for (const t of thingsOf(life)) life.care[t.id] = state;
  life.care[KNIFE] = state;
}

/**
 * The night somebody with that many wins goes out to: { map, who: [{ name, level, life }], boss }. After the last one it starts
 * again, a level harder each time round, and every night they have all trained a little more.
 */
export function streetOf(wins) {
  const n = wins % STREET.length;
  const harder = Math.floor(wins / STREET.length);
  const [map] = STREET[n];
  const who = STREET[n].slice(1);
  return {
    map,
    boss: n === STREET.length - 1,
    who: who.map(([level, kit, weapon, names]) => {
      const life = newLife();
      kit.forEach((k, s) => {
        if (k > 0) gain(life, thingId(s, k));
      });
      const own = thingId(-1, WEAPONS[weapon].id);
      if (own >= 0) gain(life, own);
      life.weapon = WEAPONS[weapon].id;
      life.wins = wins;
      const now = Math.min(level + harder, B);
      grow(life, now, wins);
      return { name: names[harder % names.length], level: now, life };
    }),
  };
}

/** What a bot that plays with people brings along: the better it is, the more it has. */
export const botLife = (level) => streetOf([0, 2, 6, 9][level]).who[0].life;

/** Word gets round: is this somebody who lets more people go than they finish? */
export const isKind = (life) => life.spared > life.kills;

/**
 * Does a bot let somebody with this life go? begs: how often they have asked. By fixed rules, which the help tells
 * everybody: tourists always do. Locals do if you ask, or if you are known to be kind. Roadmen only if you are kind and
 * ask. The Final Boss only if you ask and have never finished anybody.
 */
export function letsGo(level, life, begs) {
  if (level === T) return true;
  if (level === L) return begs > 0 || isKind(life);
  if (level === R) return begs > 0 && isKind(life);
  return begs > 0 && life.kills === 0 && life.spared > 0;
}

// ------------------------------------------------------------------------------------------------
// The book: what is kept from one night to the next, and from one life to the next

/** out: 0 = at home, 1 = in a fight that has not been settled, 2 = beaten and at somebody's mercy. */
export const newBook = () => ({ v: 1, life: newLife(), out: 0, past: [], best: null });

/** One line for a life that is over: how long it lasted, what it was worth and who ended it. */
export const epitaph = (life, by, how) => ({ nights: life.nights, wins: life.wins, kills: life.kills, spared: life.spared, worth: worthOf(life), by, how });

const better = (a, b) => b === null || a.wins > b.wins || (a.wins === b.wins && a.worth > b.worth);

/** The life in the book is over. by: a name, how: a word for it. */
export function bury(book, life, by, how) {
  const line = epitaph(life, by, how);
  book.past = [line, ...book.past].slice(0, LIFE.past);
  if (better(line, book.best)) book.best = line;
}

/** A book out of whatever was stored. */
export function fitBook(v) {
  const book = newBook();
  if (!v || typeof v !== 'object') return book;
  book.life = fitLife(v.life);
  book.out = v.out === 1 || v.out === 2 ? v.out : 0;
  const line = (l) => ({
    nights: whole(l.nights, 9999), wins: whole(l.wins, 9999), kills: whole(l.kills, 9999), spared: whole(l.spared, 9999), worth: whole(l.worth, 9999),
    by: String(l.by ?? '').slice(0, 24), how: String(l.how ?? '').slice(0, 24),
  });
  if (Array.isArray(v.past)) book.past = v.past.filter((l) => l && typeof l === 'object').slice(0, LIFE.past).map(line);
  if (v.best && typeof v.best === 'object') book.best = line(v.best);
  return book;
}

/**
 * Home again without knowing how the night ended, because somebody pulled the plug. Walking out of a fight costs the
 * best thing; walking out while you lie beaten on the floor costs the life. Returns null, or { lost: a thing or -1, over }.
 */
export function comeHome(book) {
  const { out, life } = book;
  book.out = 0;
  if (out === 0) return null;
  if (out === 2) {
    bury(book, life, '', 'left');
    book.life = nextLife(life);
    return { lost: -1, over: true };
  }
  return { lost: legIt(life), over: false };
}
