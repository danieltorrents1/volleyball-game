// What a player has earned over all their matches: Rep, a title, mastery of weapons, and three tasks a day that teach.
// None of it makes anybody stronger. Pure calculations on plain data: the web game keeps the profile on the phone,
// a Roblox server would keep the very same one in a DataStore.
import { WEAPON_LIST } from './weapons.js';

/** Titles, and the Rep they take. */
export const RANKS = [
  { at: 0, name: 'New Face' },
  { at: 80, name: 'Seen About' },
  { at: 220, name: 'Known' },
  { at: 450, name: 'Rated' },
  { at: 800, name: 'Properly Rated' },
  { at: 1300, name: 'Respected' },
  { at: 2000, name: 'Certified' },
  { at: 3000, name: 'Talk of the Ends' },
  { at: 4500, name: 'Runs the Ends' },
];

/** What earns Rep: the number it goes by, Rep for each, how many count in one match. Timing is worth more than killing. */
export const DEEDS = [
  { by: 'spared', name: 'Let them go', rep: 6, most: 5 },
  { by: 'counters', name: 'Counter-cuts', rep: 5, most: 5 },
  { by: 'spots', name: 'Parries spot on', rep: 4, most: 5 },
  { by: 'shaves', name: 'Close shaves', rep: 3, most: 5 },
  { by: 'butts', name: 'Headbutts', rep: 3, most: 4 },
  { by: 'heads', name: 'Heads off', rep: 3, most: 5 },
  { by: 'kills', name: 'Kills', rep: 2, most: 10 },
  { by: 'parries', name: 'Parries', rep: 1, most: 10 },
  { by: 'injuries', name: 'Injuries dealt', rep: 1, most: 10 },
];

export const PLAYED = 6; // Rep for finishing a match
export const WON = 14; // more for winning it
/** Beating people counts in full, bots by their level. */
export const WORTH = { people: 1, bots: [0.3, 0.45, 0.65, 0.85] };

/** Tasks in three groups. Each day brings one of each: something for the guard, for the blade and for the nerves. */
export const TASKS = [
  [
    { key: 'parry', by: 'parries', need: 10, rep: 25, text: 'Parry 10 blows' },
    { key: 'spot', by: 'spots', need: 4, rep: 30, text: 'Get 4 parries spot on' },
    { key: 'counter', by: 'counters', need: 3, rep: 35, text: 'Land 3 counter-cuts' },
    { key: 'shave', by: 'shaves', need: 4, rep: 30, text: 'Dodge 4 blows by a whisker' },
  ],
  [
    { key: 'limbs', by: 'limbs', need: 4, rep: 25, text: 'Take 4 limbs off' },
    { key: 'heads', by: 'heads', need: 3, rep: 30, text: 'Take 3 heads off' },
    { key: 'hurt', by: 'injuries', need: 12, rep: 25, text: 'Cut, break or open 12 things' },
    { key: 'arms', by: 'arms', need: 3, rep: 30, text: 'Win a kill with 3 different weapons' },
  ],
  [
    { key: 'butt', by: 'butts', need: 3, rep: 25, text: 'Land 3 headbutts' },
    { key: 'kick', by: 'kicks', need: 3, rep: 25, text: 'Land 3 dropkicks' },
    { key: 'aid', by: 'aids', need: 4, rep: 25, text: 'Bandage 4 wounds in a fight' },
    { key: 'win', by: 'wins', need: 2, rep: 30, text: 'Win 2 matches' },
  ],
];

/** Kills it takes to know a weapon that well. */
export const MASTERY = [
  { at: 0, name: 'Clueless' },
  { at: 3, name: 'Handy' },
  { at: 12, name: 'Sharp' },
  { at: 35, name: 'Deadly' },
  { at: 80, name: 'Surgeon' },
];

/** arms: kills by the key of the weapon. day: the day the tasks in `todo` belong to; todo: how far each has come. */
export const newProfile = () => ({ v: 1, rep: 0, matches: 0, wins: 0, arms: {}, day: 0, todo: {}, used: {} });

const whole = (n) => (typeof n === 'number' && n > 0 && n < 1e9 ? Math.floor(n) : 0);

/** A profile out of whatever was stored: anything that makes no sense is left out. */
export function fitProfile(v) {
  const p = newProfile();
  if (!v || typeof v !== 'object') return p;
  for (const k of ['rep', 'matches', 'wins', 'day']) p[k] = whole(v[k]);
  for (const w of WEAPON_LIST) {
    const n = whole(v.arms && v.arms[w.key]);
    if (n > 0) p.arms[w.key] = n;
    if (v.used && v.used[w.key]) p.used[w.key] = 1;
  }
  for (const group of TASKS) {
    for (const t of group) {
      const n = Math.min(whole(v.todo && v.todo[t.key]), t.need);
      if (n > 0) p.todo[t.key] = n;
    }
  }
  return p;
}

/** The step of a list like RANKS that n has reached: { index, name, at, next } where next is null at the top. */
export function stepOf(list, n) {
  let index = 0;
  while (index + 1 < list.length && n >= list[index + 1].at) index++;
  return { index, name: list[index].name, at: list[index].at, next: index + 1 < list.length ? list[index + 1].at : null };
}

/** The three tasks of a day (days since 1970). The same for everybody, never the same twice in a row. */
export function tasksOf(day) {
  const n = whole(day);
  return TASKS.map((group, i) => group[(n * (i === 1 ? 3 : 1) + i * 2 + Math.floor(n / 4) * 2) % group.length]);
}

/**
 * Adds a finished match to a profile. match: { stats, won, day, against } with the numbers a match keeps for everybody
 * (`newStats` in match.js) and against: the level of the best bot, or -1 where people played.
 * Returns what to show: { rep, was, deeds: [{ name, n, rep }], tasks: [{ text, need, n, rep, done, fresh }] }.
 */
export function earn(profile, { stats, won, day, against }) {
  const worth = against < 0 ? WORTH.people : WORTH.bots[Math.min(against, WORTH.bots.length - 1)];
  const was = profile.rep;
  const deeds = [];
  let sum = PLAYED + (won ? WON : 0);
  for (const d of DEEDS) {
    const n = Math.min(whole(stats[d.by]), d.most);
    if (n === 0) continue;
    deeds.push({ name: d.name, n, rep: n * d.rep });
    sum += n * d.rep;
  }
  if (day !== profile.day) {
    profile.day = day;
    profile.todo = {};
    profile.used = {};
  }
  profile.matches++;
  if (won) profile.wins++;
  for (const w of WEAPON_LIST) {
    const n = whole(stats.arms && stats.arms[w.key]);
    if (n === 0) continue;
    profile.arms[w.key] = (profile.arms[w.key] || 0) + n;
    profile.used[w.key] = 1;
  }
  let extra = 0;
  const tasks = tasksOf(day).map((t) => {
    const before = profile.todo[t.key] || 0;
    let n = before + (t.by === 'wins' ? (won ? 1 : 0) : whole(stats[t.by]));
    if (t.by === 'arms') n = WEAPON_LIST.filter((w) => profile.used[w.key]).length;
    n = Math.min(n, t.need);
    if (n > 0) profile.todo[t.key] = n;
    const fresh = n >= t.need && before < t.need;
    if (fresh) extra += t.rep;
    return { text: t.text, need: t.need, n, rep: t.rep, done: n >= t.need, fresh };
  });
  const rep = Math.round(sum * worth) + extra;
  profile.rep += rep;
  return { rep, was, deeds, tasks };
}

/** The tasks of today as they stand, for a screen before the match. */
export const todayOf = (profile, day) => tasksOf(day).map((t) => {
  const n = (profile.day === day && profile.todo[t.key]) || 0;
  return { text: t.text, need: t.need, n, rep: t.rep, done: n >= t.need, fresh: false };
});
