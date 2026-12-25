// The long way up in One Life: a body to train, hands that learn, things to look after, and Graft (London for hard work)
// to pay for it.
//
// The promise to every player: skill decides, dedication gives an edge. Nothing in here makes a blow hurt more, come
// faster or reach further, and nothing shortens the moment in which the other one can react: wind-up, strike, the click
// before a shot, the time to parry, damage and reach are the same for everybody. What grows is only what fighting costs:
// stamina, the moment after a blow, how firmly the weapon sits in the hand, how long a bandage takes, how well body and
// gear last. So a newcomer can always win, and with the same blows. test/grind.test.js compares the two.
//
// There is no luck in here, nothing can be bought, and nobody is punished for staying away. Pure calculations on plain
// data, like progress.js: a Roblox server would keep the very same numbers in a DataStore.
//
// How long it takes, in nights that go well (see GOOD; one that goes badly brings about half). The test works these sums out
// again, so whoever changes a price has to change them here as well:
//   the first body step: 0.1, which is what merely seeing a night through brings
//   ten body steps: 23.7, twenty: 75.8, all forty: 186. The last one alone: 5.7
//   one weapon: Handy 1.2, Sharp 7.2, Deadly 25.2, Surgeon 66
//   a sword from Rough to Mint: 4.2, everything one can own: 62.3
//   a career that ends with every weapon known inside out: 858
import { DEEDS, MASTERY, PLAYED, WON, stepOf } from './progress.js';
import { WEAPON_LIST, blowOf } from './weapons.js';

const none = (n) => Array.from({ length: n }, () => 0);
const sumOf = (list) => list.reduce((sum, n) => sum + n, 0);

// ------------------------------------------------------------------------------------------------
// The body: seven things to train

export const STEPS = 10; // in each of them, and in knowing a weapon
export const MOST = 40; // body steps in all: nobody gets everything, so everybody chooses what kind of fighter they become

/** What step 10 does: numbers to multiply with. */
export const TOP = {
  regen: 1.15, // stamina that comes back
  run: 1.04,
  step: 0.8, // stamina for a quick step
  blow: 0.92, // and for a blow
  block: 0.9, // and for stopping one
  clear: 1.5, // how fast the head gets over a knock. Quick ones, one after the other, still put anybody out
  bones: 1.33, // what bones and ribs take before they break. It hurts as much as ever
  bleed: 0.8,
  aid: 0.5, // time a bandage takes
};

/** does: [which number of TOP, what to say before the per cent, and after it]. The order never changes: `body` counts by it. */
export const BODY = [
  { key: 'lungs', name: 'Lungs', text: 'You get your breath back sooner.', does: [['regen', 'Stamina comes back', 'faster']] },
  { key: 'legs', name: 'Legs', text: 'You get about quicker, and a step aside takes less out of you.', does: [['run', 'You run', 'faster'], ['step', 'A quick step costs', 'less']] },
  { key: 'arms', name: 'Arms', text: 'They tire later. They hit no harder.', does: [['blow', 'A blow costs', 'less'], ['block', 'Blocking costs', 'less']] },
  { key: 'skull', name: 'Skull', text: 'Your head clears sooner between two knocks.', does: [['clear', 'Your head clears', 'faster']] },
  { key: 'bones', name: 'Bones', text: 'Arms, legs and ribs break later.', does: [['bones', 'Your bones take', 'more']] },
  { key: 'blood', name: 'Blood', text: 'It stays where it belongs for longer.', does: [['bleed', 'Wounds bleed', 'less']] },
  { key: 'hands', name: 'Hands', text: 'Quick with a bandage.', does: [['aid', 'A bandage takes', 'less time']] },
];

/** How much of the whole effect n steps give: the first ones a little more than the last ones, but every one something. */
export const share = (n) => (n * (130 - 3 * n)) / 1000;

const valueAt = (on, n) => 1 + (TOP[on] - 1) * share(n);
const perCent = (part) => Math.round(Math.abs(part) * 1000) / 10;

/** For a screen: what thing number i does at step n, line by line: [words, per cent, words]. */
export const doesAt = (i, n) => BODY[i].does.map(([on, before, after]) => [before, perCent(valueAt(on, n) - 1), after]);

export const bodySum = (life) => sumOf(life.body);

/**
 * What the next body step costs somebody who has taken so many. All seven things cost the same, so that nobody has to
 * reckon which is the bargain. The very first is there for whoever has seen one night through; after the tenth they
 * hardly get any dearer.
 */
const PRICE = { rise: 25, soon: 10, more: 1 };
export const stepPrice = (taken) => PLAYED + PRICE.rise * Math.min(taken, PRICE.soon) + PRICE.more * Math.max(0, taken - PRICE.soon);

/** Why thing number i cannot be trained now: 'most' (all forty steps are taken), 'top' (this one is at ten), 'graft' (too dear). '' = it can. */
export function whyNotTrain(life, i) {
  if (life.body[i] >= STEPS) return 'top';
  if (bodySum(life) >= MOST) return 'most';
  return life.graft < stepPrice(bodySum(life)) ? 'graft' : '';
}

/** One step for the body. what: a key of BODY. */
export function train(life, what) {
  const i = BODY.findIndex((b) => b.key === what);
  if (i < 0 || whyNotTrain(life, i) !== '') return false;
  life.graft -= stepPrice(bodySum(life));
  life.body[i]++;
  return true;
}

// ------------------------------------------------------------------------------------------------
// The hands: every weapon is learned by using it

/** What knowing a weapon inside out (step 10) takes off: the stamina a blow costs, the moment after it, raising a gun, the climb of a burst. */
export const KNOWING = { blow: 0.15, recover: 0.08, raise: 0.15, climb: 0.3 };

/**
 * What they call somebody who has got so far with a weapon, by the names of MASTERY. Each name also means a firmer grip:
 * text says what no longer knocks it out of the hand. Its number in this list is `grip` in a fight, see GRIP.
 */
export const KNOWN = [
  { at: 0, name: MASTERY[0].name, text: 'It flies out of your hand when a heavy blow is parried, or any blow by bare hands.' },
  { at: 1, name: MASTERY[1].name, text: 'With a cut tendon you still hold on to it when you stop a heavy blow.' },
  { at: 3, name: MASTERY[2].name, text: 'With a cut tendon you still hold on to it when a counter-cut beats it aside.' },
  { at: 6, name: MASTERY[3].name, text: 'With a weapon in hand, they have to parry spot on to knock it away.' },
  { at: 10, name: MASTERY[4].name, text: 'With bare hands, they have to parry spot on to take it off you.' },
];

/** How firm a grip has to be to stand it: a heavy blow stopped, or a counter-cut, with a cut tendon; a parry, and one by bare hands, unless it is spot on. */
export const GRIP = { stop: 1, counter: 2, parry: 3, bare: 4 };

/**
 * Points for what is done with a weapon in hand; block: on the right side. apart: seconds between two hits that count, for a
 * blow is one blow, whatever it goes through; clean: the damage a blow has to do to count as a hit; swing, load: see countsWith.
 */
export const POINTS = { hit: 1, block: 1, parry: 2, spot: 3, counter: 3, apart: 0.25, clean: 3, swing: 0.7, load: 40 };

/**
 * How many times over it counts what is done with weapon number w, so that all of them take about equally long to learn. An
 * axe gets in half as many blows in a night as a knife: these points are for a weapon whose blow takes `swing` seconds. And
 * a gun is soon empty: all its shots together are worth `load`, and about every third one hits. shot: was this one?
 */
export function countsWith(w, shot = false) {
  const weapon = WEAPON_LIST[w];
  if (shot) return POINTS.load / (weapon.auto ? (weapon.ammo * weapon.cool) / POINTS.apart : weapon.ammo);
  if (weapon.kind === 'fists' || weapon.kind === 'saw') return 1;
  const { windup, strike, recover } = blowOf(weapon);
  return (windup + strike + recover) / POINTS.swing;
}

/** Points it takes to reach step n. */
export const pointsFor = (n) => 12 * n * (n + 1);

/** Points as steps, with the way to the next one: 4.5 is halfway from the fourth to the fifth. */
export function stepsAt(points) {
  let n = 0;
  while (n < STEPS && points >= pointsFor(n + 1)) n++;
  return n < STEPS ? n + (points - pointsFor(n)) / (pointsFor(n + 1) - pointsFor(n)) : STEPS;
}

/** And the other way round. */
export function pointsAt(steps) {
  const n = Math.min(STEPS, Math.floor(steps));
  return n < STEPS ? Math.floor(pointsFor(n) + (steps - n) * (pointsFor(n + 1) - pointsFor(n))) : pointsFor(STEPS);
}

/** What the hands remember when a life is over: half of the steps. */
export const remembered = (points) => pointsAt(stepsAt(points) / 2);

/** How well they know weapon number w: { step, name, text, points, at, next } with the points of this step and the next one (null at the top). */
export function knowing(life, w) {
  const points = life.skill[w];
  const step = Math.floor(stepsAt(points));
  const { name, text } = KNOWN[stepOf(KNOWN, step).index];
  return { step, name, text, points, at: pointsFor(step), next: step < STEPS ? pointsFor(step + 1) : null };
}

/** For a screen: what knowing weapon number w does at step n, line by line, like doesAt. The grip has a text of its own, see KNOWN. */
export function knowsAt(w, n) {
  const k = share(n);
  const { kind, auto } = WEAPON_LIST[w];
  if (kind === 'saw') return [['Running it costs', perCent(KNOWING.blow * k), 'less']];
  const lines = [['A blow costs', perCent(KNOWING.blow * k), 'less'], ['You are ready again', perCent(KNOWING.recover * k), 'sooner']];
  if (kind === 'gun') lines.push(['It comes up', perCent(KNOWING.raise * k), 'sooner']);
  if (auto) lines.push(['A burst climbs', perCent(KNOWING.climb * k), 'less']);
  return lines;
}

/** The weapon they know best: { w, step, name }, or null for somebody who knows none. That is what gets round about them. */
export function bestKnown(life) {
  let w = 0;
  life.skill.forEach((n, i) => {
    if (n > life.skill[w]) w = i;
  });
  const { step, name } = knowing(life, w);
  return step > 0 ? { w, step, name } : null;
}

// ------------------------------------------------------------------------------------------------
// Things: whatever one owns can be looked after

/** The three steps, and what they do to the stamina a blow and a block cost, and to what armour takes and weighs. The state goes with the thing. */
export const CARE = [
  { name: 'Rough', blow: 1, guard: 1, life: 1, weight: 1 },
  { name: 'Sorted', blow: 0.98, guard: 0.97, life: 1.08, weight: 0.95 },
  { name: 'Solid', blow: 0.965, guard: 0.945, life: 1.16, weight: 0.9 },
  { name: 'Mint', blow: 0.95, guard: 0.92, life: 1.25, weight: 0.85 },
];
const POLISH = [5, 10, 20];

/** For a screen: what a state does for a weapon or a piece of armour, line by line, like doesAt. */
export function caresAt(state, armour) {
  const { blow, guard, life, weight } = CARE[state];
  return armour
    ? [['It takes', perCent(life - 1), 'more'], ['It weighs', perCent(1 - weight), 'less']]
    : [['A blow costs', perCent(1 - blow), 'less'], ['Blocking costs', perCent(1 - guard), 'less']];
}

/** What the next step costs for something worth that much (see THINGS in life.js) and in that state. 0 = there is none. */
export const polishPrice = (worth, state) => (state < POLISH.length ? POLISH[state] * worth : 0);

// ------------------------------------------------------------------------------------------------
// In a fight

/** What a fighter has who has earned nothing. The body: see TOP. */
export const noPerks = () => ({
  regen: 1, run: 1, step: 1, blow: 1, block: 1, clear: 1, bones: 1, bleed: 1, aid: 1,
  hype: 0, backup: 0, // from the stall: see UPGRADES in life.js
  skill: none(WEAPON_LIST.length), // how well they know every weapon, in whole steps
  worn: [0, 0, 0, 0], tool: 0, knife: 0, // the state of the armour, of the weapon they bring along and of the backup knife
});

/** The body's part of it. */
export function trained(perks, body) {
  BODY.forEach((b, i) => {
    for (const [on] of b.does) perks[on] = valueAt(on, body[i]);
  });
}

/** What fighting with weapon number w costs somebody, in numbers to multiply with, and how firmly they hold it. care: the state it is in. */
export function craftOf(perks, w, care) {
  const n = perks.skill[w];
  const k = share(n);
  return {
    blow: perks.blow * (1 - KNOWING.blow * k) * CARE[care].blow,
    guard: perks.block * CARE[care].guard,
    recover: 1 - KNOWING.recover * k,
    raise: 1 - KNOWING.raise * k,
    climb: 1 - KNOWING.climb * k,
    grip: stepOf(KNOWN, n).index,
  };
}

// ------------------------------------------------------------------------------------------------
// What a night is worth: Graft, and points with the weapon in hand
//
// Both come from the same deeds, and only count as much as the other one was worth. How somebody might cheat, and what is
// done about it:
//   beating up newcomers or weak bots   counts a tenth: see countsFor
//   playing the newcomer                Graft that has not been spent counts as what it could buy
//   two friends taking turns            the same face again and again counts less and less, bots about or not: see again
//   standing about until it is over     whoever has not crossed blades with anybody gets nothing
//   a friend who keeps still            every deed has a limit, and so has every night: see NIGHT
//   walking out with the takings        nothing for that night, and the best thing is gone

/** A night that goes well, for every reckoning of how long something takes. */
export const GOOD = { graft: 50, points: 20 };
/** The most that any night brings. */
export const NIGHT = { graft: 75, points: 25 };

const LEVELS = [0, 8, 18, 30]; // what a bot's level counts for, in steps
const FAIR = { near: 6, part: 0.25, fall: 15, least: 0.1 };
const FACES = { last: 12, free: 4, least: 0.05 };

/**
 * How far somebody has come, in steps: those of the body, with whatever Graft they have put by turned into more, and two for
 * every step with the weapon they know best. level: of a bot, or -1.
 */
export function standing(life, level = -1) {
  let steps = bodySum(life);
  let { graft } = life;
  while (steps < MOST && graft >= stepPrice(steps)) {
    graft -= stepPrice(steps);
    steps++;
  }
  const best = bestKnown(life);
  return steps + (best === null ? 0 : 2 * best.step) + (level < 0 ? 0 : LEVELS[level]);
}

/** The share in which a fight against somebody counts: all of it if they have come about as far, next to nothing if they have hardly begun. */
export function countsFor(life, other, level = -1) {
  const mine = standing(life);
  const behind = mine - standing(other, level) - (FAIR.near + FAIR.part * mine);
  return Math.max(FAIR.least, Math.min(1, 1 - behind / FAIR.fall));
}

/**
 * The same for how often they have met lately. face: a number that stands for a person, 0 = a bot, who never gets
 * tired of it. In a crowd everybody meets everybody; two who only ever fight each other soon have nothing left to teach
 * each other, until they have met somebody else or been out on the street alone.
 */
export function again(life, face) {
  if (face === 0) return 1;
  const n = life.met.filter((f) => f === face).length;
  return n <= FACES.free ? 1 : Math.max(FACES.least, 1 - (n - FACES.free) / (FACES.last - FACES.free));
}

/**
 * What somebody does to one other person in the course of a night. counts: the share of it that counts; did: how often, by
 * the names of DEEDS; craft: points with every weapon. A list of these is a tally. Not to be in it means never to have
 * crossed blades.
 */
export const meeting = (id, face, counts) => ({ id, face, counts, did: {}, craft: none(WEAPON_LIST.length) });

/** The points a tally is worth, weapon by weapon, in whole numbers. */
export function learned(tally) {
  const sum = none(WEAPON_LIST.length);
  for (const t of tally) {
    t.craft.forEach((n, w) => {
      sum[w] += n * t.counts;
    });
  }
  const all = sumOf(sum);
  const k = all > NIGHT.points ? NIGHT.points / all : 1;
  return sum.map((n) => Math.round(n * k));
}

/** The Graft a tally is worth: { graft, lines: [{ by, n, graft }] }, where by is 'played', 'won' or a name of DEEDS. */
export function earnings(tally, won) {
  const lines = [];
  if (tally.length === 0) return { graft: 0, lines };
  // What was done to the strongest counts first, so that nobody can spoil a good night by meeting a weak one.
  const sorted = [...tally].sort((a, b) => b.counts - a.counts || a.id - b.id);
  const best = sorted[0].counts;
  let graft = 0;
  const add = (by, n, worth) => {
    const g = Math.round(worth);
    lines.push({ by, n, graft: g });
    graft += g;
  };
  add('played', 1, PLAYED * best);
  if (won) add('won', 1, WON * best);
  for (const d of DEEDS) {
    let left = d.most;
    let worth = 0;
    for (const t of sorted) {
      const n = Math.min(left, t.did[d.by] || 0);
      left -= n;
      worth += n * d.rep * t.counts;
    }
    if (left < d.most) add(d.by, d.most - left, worth);
  }
  return { graft: Math.min(graft, NIGHT.graft), lines };
}

/** The words for a line. */
export const lineName = (by) => (by === 'played' ? 'Saw the night through' : by === 'won' ? 'Won the night' : DEEDS.find((d) => d.by === by).name);

/**
 * The night is over and this is what it has taught them. Changes the life and returns what to tell:
 * { graft, lines, counts: the most that anybody they met counted, skill: [{ w, from, to }] in points }.
 */
export function takeHome(life, tally, won) {
  const { graft, lines } = earnings(tally, won);
  life.graft += graft;
  const skill = [];
  learned(tally).forEach((n, w) => {
    const from = life.skill[w];
    const to = Math.min(from + n, pointsFor(STEPS));
    if (to === from) return;
    life.skill[w] = to;
    skill.push({ w, from, to });
  });
  let counts = 0;
  const faces = [];
  for (const t of tally) {
    counts = Math.max(counts, t.counts);
    if (t.face !== 0) faces.push(t.face);
  }
  // A night alone on the street is a change of company. One with a bot looking on is not.
  if (faces.length === 0 && tally.length > 0) faces.push(0);
  life.met = [...life.met, ...faces];
  if (life.met.length > FACES.last) life.met = life.met.slice(life.met.length - FACES.last);
  life.career++;
  return { graft, lines, counts, skill };
}

// ------------------------------------------------------------------------------------------------
// Out of storage

/** The part of a life that this file looks after. career: nights that have taught them something, in all lives together; met: who they have fought lately. */
export const newGrind = () => ({ career: 0, graft: 0, body: none(BODY.length), skill: none(WEAPON_LIST.length), met: [] });

const whole = (n, most) => (typeof n === 'number' && n > 0 && n <= 2 ** 53 ? Math.min(Math.floor(n), most) : 0);
const HASTE = 3; // body steps for every night: nobody has ever been quicker

/** The same out of whatever was stored: no more than so many nights could have brought. life: with its `nights` in place. */
export function fitGrind(life, v) {
  life.career = whole(v.career, 99999);
  let left = Math.min(MOST, HASTE * (life.nights + 1));
  life.body = BODY.map((_, i) => {
    const n = Math.min(left, whole(Array.isArray(v.body) ? v.body[i] : 0, STEPS));
    left -= n;
    return n;
  });
  life.graft = whole(v.graft, NIGHT.graft * life.nights);
  left = NIGHT.points * life.career;
  life.skill = WEAPON_LIST.map((_, w) => {
    const n = Math.min(left, whole(Array.isArray(v.skill) ? v.skill[w] : 0, pointsFor(STEPS)));
    left -= n;
    return n;
  });
  life.met = Array.isArray(v.met) ? v.met.slice(0, FACES.last).map((f) => whole(f, 2 ** 53)) : [];
}
