// The screens of the streets, worked out once: what one player's side knows of the town (`see`), which boards are open, what stands on them, what
// stands in the world and what the lines on the screen say. Plain data and pure sums. The page draws it with HTML (client/street/), Roblox with
// ScreenGuis: both only pass on messages and what is pressed, and neither knows a word, a price or a condition.
//
//   const see = newSee();
//   meet(see, id, players)        who is who, whenever the room says so
//   hear(see, msg)                every message mine, town, tell and talk
//   frame(see, { me, near, t }, dt)   about ten times a second: where we are, who is near, the clock of the town
//   boardsOf(see)                 the boards to draw now, none to two of them
//   linesOf(see), signsOf(see)    the lines on the screen, and what stands in the world
//   press(see, act)               a button or a sign has been pressed. Returns the message for the rules, or null
//
// act of a button: { say: message for the rules } | { open: { key, tab, pick } } | { close: true } | { go: where the arrow is to point } | { look: what to change
// about oneself }. pick is a list of whole numbers whose meaning only the board knows.
import { COLORS } from './constants.js';
import { crewName } from './crews.js';
import { DONER, TROLLEY, WALL, cool, payFor } from './jobs.js';
import { LIFE } from './life.js';
import { KINDS, RING } from './ring.js';
import { CAGE, DOORS, PARTS_OF_TOWN, PLACES, ROOMS, SUNK, partAt, zoneAt } from './town.js';
import { TOWN } from './streets.js';
import { NAMES, catchUp, newTalk } from './word.js';
import { counterOf, hasBoard, myName, open, say, seenOf, whoIs } from './counters.js';
import { SPOTS, indoorsOf, isIndoors } from './indoors.js';
import { callOf, crewAskOf, flooredOf, overOf, personOf, talkOf } from './meet.js';
import { goalOf, isMate, phoneOf, warmth } from './phone.js';
import { capital, clockOf, count, icon, money, placeOf } from './blocks.js';
import { WEAPON_LIST } from './weapons.js';
import { FIRST_SIGNS, WHY, ZONES, fill, said, spoken, toUs } from './words.js';

/** How long things stay: seconds a line stands there at least and per letter, a bubble, a crossing, one of the first signs. */
const STAYS = { least: 2.2, letter: 0.045, most: 6, bubble: 5, crossing: 2.5, sign: 7, purse: 3 };
const HURTS = 2; // so much blood gone between two looks is a blow and no bleeding
const NEAR = 12; // metres from which a name over a head can be read
const PERSON = 2.2; // metres: so near one is beside somebody
const PAST = 0.6; // metres one may step back from a counter before the board closes
const NEWS = 12; // so much of what the town talks about is remembered
const QUEUE = 5; // so many lines wait for the one place at the top

/**
 * What one player's side knows. id: our own number. who: everybody by name { id, name, color, hat, skin, team }. mine, town: the last word of the rules, see docs/STREETS.md.
 * me: our own body, near: the others within sight. t: the clock of the town. at: the board we have opened. goal: where the arrow points. keys: what does what on this machine.
 */
export const newSee = () => ({
  id: -1, who: [], mine: null, town: newTalk(), t: 0,
  me: { x: 0, y: 0, z: 0, yaw: 0, away: true, floor: 0, blood: 100, lost: 0, wounds: 0, alive: true }, near: [],
  at: null, visit: 0, goal: '',
  lines: [], news: [], heard: 0, bubbles: [],
  beaten: null, down: 0, over: null, purse: { by: 0, left: 0 },
  zone: '', part: '', crossing: null, lesson: { n: FIRST_SIGNS.length, t: 0, walked: 0 },
  keys: { walk: 'W A S D', look: 'the mouse', use: 'E', phone: 'M' },
});

// ------------------------------------------------------------------------------------------------
// What comes in

/** id: which of them is us. players: those of the room's news. */
export function meet(see, id, players) {
  see.id = id;
  see.who = players;
}

export function hear(see, msg) {
  if (msg.m === 'mine') mine(see, msg);
  else if (msg.m === 'town') catchUp(see.town, msg);
  else if (msg.m === 'tell') told(see, msg);
  else if (msg.m === 'talk') {
    see.bubbles = see.bubbles.filter((b) => b.id !== msg.id);
    see.bubbles.push({ id: msg.id, line: msg.line, left: STAYS.bubble });
  }
}

/** Has this life only just begun? */
const isNew = (save) => save.age < 1 && save.stats.lives === 0 && save.stats.fights === 0 && save.stats.earned === 0;
/** On Roblox people are there a moment before their things. Until those have come their hands are empty, and what comes then is nothing they have earned just now. */
const isGuest = (save) => isNew(save) && save.cash === 0;

function mine(see, msg) {
  const before = see.mine;
  see.mine = msg;
  const { save } = msg;
  if (before === null || isGuest(before.save)) {
    // Somebody who has never been here gets three short signs, one after the other, while they walk about.
    if (isNew(save) && !isGuest(save)) see.lesson = { n: 0, t: 0, walked: 0 };
    return;
  }
  const by = save.cash - before.save.cash;
  if (by !== 0) see.purse = { by: see.purse.left > 0 ? see.purse.by + by : by, left: STAYS.purse };
  if (before.at !== msg.at) see.at = null;
}

function told(see, msg) {
  const { k } = msg;
  if (k === 'beaten') {
    see.beaten = { who: msg.who, id: msg.id }; // the board for whoever is on the floor says the rest
    return;
  }
  if (k === 'freed' || k === 'gone' || k === 'over') see.beaten = null;
  if (k === 'over') {
    see.over = { who: msg.who, w: msg.w, nights: msg.nights, wins: msg.wins, kills: msg.kills, spared: msg.spared, lost: msg.lost };
    see.at = null;
    return;
  }
  const { text: news, tone, all } = said(msg);
  if (news === '') return;
  if (all) {
    see.news.push({ n: see.heard, text: news });
    see.heard++;
    if (see.news.length > NEWS) see.news.shift();
  }
  const text = all ? toUs(msg, myName(see), news) : news;
  // Whoever has only just arrived reads how to walk before they read who is about.
  if (text === '' || (all && see.lesson.n < FIRST_SIGNS.length)) return;
  // Why something did not work wants to be read now, what concerns them comes before what the town talks about, and the same thing is not said twice.
  const line = { k, text, tone, all, left: Math.min(STAYS.most, STAYS.least + text.length * STAYS.letter) };
  const rest = see.lines.filter((l) => l.text !== text);
  const town = rest.findIndex((l) => l.all);
  const at = Object.hasOwn(WHY, k) ? 0 : all || town < 0 ? rest.length : town;
  rest.splice(at, 0, line);
  // Too much to say: the oldest news goes first, it stands on the notice board anyway.
  const old = rest.findIndex((l, i) => i > 0 && l.all);
  if (rest.length > QUEUE) rest.splice(old < 0 ? 1 : old, 1);
  see.lines = rest;
}

// ------------------------------------------------------------------------------------------------
// Time goes by

const metres = (see, x, z) => Math.hypot(see.me.x - x, see.me.z - z);
const less = (o, dt) => {
  if (o !== null) o.left = Math.max(0, o.left - dt);
};

/** now: { me, near, t }, see newSee. dt: seconds since the last time. */
export function frame(see, { me, near, t }, dt) {
  const hurt = me.blood < see.me.blood - HURTS;
  see.lesson.walked += Math.min(1, Math.hypot(me.x - see.me.x, me.z - see.me.z));
  if (me.floor > 0 && see.me.floor === 0) see.down = LIFE.floor;
  see.me = me;
  see.near = near;
  see.t = t;
  clocks(see, dt);
  if (see.mine === null) return;
  borders(see);
  if (see.at !== null && (hurt || me.floor > 0 || !me.alive || !stays(see, see.at))) see.at = null;
  // Whoever has got there needs no arrow any more.
  const to = see.goal === '' ? null : goalOf(see);
  if (see.goal !== '' && see.mine.job === null && see.mine.wanted === null && (to === null || metres(see, to.x, to.z) < 2)) see.goal = '';
}

function clocks(see, dt) {
  see.bubbles = see.bubbles.filter((b) => {
    b.left -= dt;
    return b.left > 0;
  });
  // Pat's word at the gate is over once one stands in one's corner.
  if (see.lines.length > 0 && see.lines[0].k === 'cageUp' && inBout(see)) see.lines.shift();
  if (see.lines.length > 0 && !waits(see)) {
    // With more to say it goes a little quicker.
    see.lines[0].left -= see.lines.length > 1 ? dt * 1.5 : dt;
    if (see.lines[0].left <= 0) see.lines.shift();
  }
  see.purse.left = Math.max(0, see.purse.left - dt);
  see.down = Math.max(0, see.down - dt);
  if (see.crossing !== null) {
    see.crossing.left -= dt;
    if (see.crossing.left <= 0) see.crossing = null;
  }
  const { lesson } = see;
  if (lesson.n < FIRST_SIGNS.length && see.lines.length === 0 && see.at === null && see.me.away) {
    lesson.t += dt;
    if (lesson.t > STAYS.sign && (lesson.n > 0 || lesson.walked > 4)) see.lesson = { n: lesson.n + 1, t: 0, walked: 0 };
  }
  if (see.mine === null) return;
  // Between two messages the clocks run on by themselves.
  const { job, rest, call, wanted, crewAsk, ring } = see.mine;
  less(call, dt);
  less(wanted, dt);
  less(crewAsk, dt);
  if (ring.up !== null && ring.up.left > 0) ring.up.left = Math.max(0, ring.up.left - dt);
  if (rest !== null) rest.secs = Math.max(0, rest.secs - dt);
  if (job !== null && job.key === 'doner') cool(job, dt);
}

const inBout = (see) => see.town.cage !== null && see.town.cage.on !== null && (see.town.cage.on.a.id === see.id || see.town.cage.on.b.id === see.id);
/** Whoever is reading a board hears what they have done there, and nobody reads the paper with a weapon in their hand: what the town talks about can wait until they look up. */
const waits = (see) => see.lines[0].all && (see.at !== null || !see.me.away || inBout(see));

// From one street into another: one line for two seconds.
function borders(see) {
  const { me } = see;
  if (see.mine.at !== '' || !me.alive) {
    see.crossing = null;
    see.zone = 'safe';
    see.part = '';
    return;
  }
  const zone = zoneAt(me.x, me.y, me.z);
  const part = zone === 'cage' ? 'cage' : partAt(me.x, me.z).key;
  const first = see.part === '';
  if (zone === see.zone && part === see.part) return;
  const changed = zone !== see.zone;
  see.zone = zone;
  see.part = part;
  if (first && see.lesson.n < FIRST_SIGNS.length) return;
  if (!changed && see.crossing !== null && see.crossing.tone !== '') {
    see.crossing.text = partAt(me.x, me.z).name; // whether it is safe there is what counts, and nobody has read it yet
    return;
  }
  see.crossing = { text: zone === 'cage' ? ZONES.cage[0] : partAt(me.x, me.z).name, note: changed || first ? `${capitals(zone)}${ZONES[zone][1]}` : wallWords(see, part), tone: changed || first ? zone : '', left: STAYS.crossing };
}
const capitals = (zone) => (zone === 'cage' ? '' : `${ZONES[zone][0]}: `);
function wallWords(see, part) {
  const a = PARTS_OF_TOWN.find((p) => p.key === part);
  const by = see.town.walls[part];
  if (a.wall.by === 'cage') return by ? `${by.name} holds the Cage` : '';
  return !by ? 'Nobody has painted the wall yet' : by.crew ? `The wall belongs to ${crewName(by.crew)}` : '';
}

/** Is it their colour that is on that wall already? */
const paintedBy = (by, name) => !!by && !!by.crew && by.crew[0] === name[0] && by.crew[1] === name[1];

/** May this board stay open where we are now? */
function stays(see, at) {
  const { me } = see;
  if (at.key === 'phone' || at.key === 'talk') return true;
  if (at.key === 'person') return see.near.some((p) => at.pick.includes(p.id) && p.alive && metres(see, p.x, p.z) < TOWN.beside + 1.5);
  if (isIndoors(at.key)) {
    const spot = spotAt(see, at.key);
    return spot !== null && metres(see, spot[0], spot[1]) < TOWN.reach + PAST;
  }
  const p = placeOf(at.key);
  return p !== null && me.away && metres(see, p.p[0], p.p[2]) < p.r + PAST;
}

// ------------------------------------------------------------------------------------------------
// Indoors

/** The middle of the room we are in: the nearest one. */
const roomOf = (see) => ROOMS.reduce((best, r) => (metres(see, r[0], r[2]) < metres(see, best[0], best[2]) ? r : best), ROOMS[0]);
function spotAt(see, key) {
  if (see.mine.at === '') return null;
  const [x, z] = [roomOf(see)[0], roomOf(see)[2]];
  const s = SPOTS.find((o) => o[0] === key);
  return s ? [x + s[1][0], z + s[1][2]] : null;
}
const atOwn = (see) => see.mine.at === `bando${see.mine.home}`;

const INDOORS = { out: 'Out', tin: 'The tin', shelf: 'The shelves', bench: 'The bench', bed: 'The bed', weights: 'The weights', sofa: 'The sofa', rail: 'Your clothes' };
/** In a room of somebody else only what anybody may use. */
const SHARED = ['out', 'bed', 'bench', 'weights'];

function useIndoors(see) {
  const room = roomOf(see);
  let best = null;
  let near = TOWN.reach;
  for (const [key, p] of SPOTS) {
    if (!atOwn(see) && !SHARED.includes(key)) continue;
    const d = metres(see, room[0] + p[0], room[2] + p[2]);
    if (d >= near) continue;
    near = d;
    best = sign(key, INDOORS[key], '', [room[0] + p[0], room[1] + p[1], room[2] + p[2]], key === 'out' ? say('use', { place: 'out' }) : open(key));
  }
  return best;
}

// ------------------------------------------------------------------------------------------------
// What is in front of us

const VERB = { food: 'Eat', arms: 'Buy', armour: 'Try on', garms: 'Try on', boot: 'Have a look', trade: 'Trade', sell: 'Sell', gym: 'Train', care: 'Mend', looks: 'Sit down', cage: 'Step up', board: 'Read' };
const sign = (key, text, note, [x, y, z], act) => ({ key, text, note, x, y, z, act });

/** What Use would do right here: { key, text, note, x, y, z, act }, or null. The nearest thing that makes sense, in the order in which the rules look at it. */
export function useOf(see) {
  const { me, mine: own, town } = see;
  if (own === null || !me.alive || !me.away || me.floor > 0) return null;
  if (own.at !== '') return useIndoors(see);
  const { job } = own;
  const use = (place) => say('use', { place });
  if (job !== null && job.key === 'doner') {
    const door = DOORS[job.n];
    if (metres(see, door.p[0], door.p[2]) < DONER.near) return sign('door', 'Hand it over', door.name, door.p, use('door'));
  }
  if (job === null) {
    const bag = town.bags.find((b) => metres(see, b.p[0], b.p[2]) < TOWN.reach);
    if (bag) return sign('bag', bag.key === 'doner' ? 'Pick up the bag' : 'Take the trolley', 'Somebody has lost it', bag.p, use('bag'));
    const k = SUNK.findIndex(([x, z], i) => town.sunk[i] === true && metres(see, x, z) < TROLLEY.near);
    if (k >= 0) return sign('sunk', 'Pull it out', `${count(payFor({ key: 'trolley', n: k, heat: 1, secs: 0 }))} Ps at Basko`, [SUNK[k][0], -0.5, SUNK[k][1]], use('sunk'));
  }
  const place = PLACES.find((p) => metres(see, p.p[0], p.p[2]) <= p.r && Math.abs(me.y - p.p[1]) < 1.6);
  if (place) {
    if (hasBoard(place.kind)) return sign(place.key, VERB[place.kind], place.name, place.p, open(place.key));
    if (place.kind === 'rack' && job !== null && job.key === 'trolley') return sign('rack', 'Hand it in', `${count(payFor(job))} Ps`, place.p, use('rack'));
    if (place.kind === 'bando') {
      if (place.n === own.home) return sign(place.key, 'Go in', 'Home', place.p, use(place.key));
      const mate = town.people.find((p) => p.home === place.n && isMate(see, p.id));
      if (mate && whoIs(see, mate.id) !== null) return sign(place.key, 'Go in', `At ${whoIs(see, mate.id).name}'s`, place.p, use(place.key));
    }
  }
  if (job === null && own.rest === null && own.save.crew !== null) {
    const wall = PARTS_OF_TOWN.find((a) => a.wall.by === 'paint' && metres(see, a.wall.stand[0], a.wall.stand[2]) < WALL.near);
    if (wall && !paintedBy(town.walls[wall.key], own.save.crew.name)) return sign('wall', 'Paint the wall', `${WALL.secs} seconds, both hands`, wall.wall.stand, use('wall'));
  }
  const beside = besideOf(see);
  return beside === null ? null : sign('person', 'Talk', whoIs(see, beside.id) === null ? '' : whoIs(see, beside.id).name, [beside.x, beside.y + 0.2, beside.z], open('person', '', [beside.id]));
}

/** Whoever stands near enough to be talked to, with their weapon away. */
function besideOf(see) {
  let best = null;
  let near = PERSON;
  for (const p of see.near) {
    const d = metres(see, p.x, p.z);
    if (p.id === see.id || !p.alive || !p.away || p.floor > 0 || Math.abs(p.y - see.me.y) > 1.5 || d >= near) continue;
    near = d;
    best = p;
  }
  return best;
}

// ------------------------------------------------------------------------------------------------
// Which boards are open

/** A board out of what somebody has opened, or null. at: { key, tab, pick }. */
export function boardOf(see, at) {
  if (at === null || see.mine === null) return null;
  if (at.key === 'phone') return phoneOf(see, at);
  if (at.key === 'talk') return talkOf(see, at);
  if (at.key === 'person') return personOf(see, at);
  if (isIndoors(at.key)) return indoorsOf(see, at);
  const place = placeOf(at.key);
  return place !== null && hasBoard(place.kind) ? counterOf(see, at, place) : null;
}

/** Everything to be drawn: what they have opened, and what has come up by itself. Never two in the same place. */
export function boardsOf(see) {
  if (see.mine === null) return [];
  if (see.over !== null) return [overOf(see)];
  if (see.me.floor > 0 && see.me.alive) return [flooredOf(see)];
  const mineOf = boardOf(see, see.at);
  const theirs = see.mine.call !== null ? callOf(see) : see.mine.crewAsk !== null ? crewAskOf(see) : null;
  const list = [];
  if (mineOf !== null && (theirs === null || mineOf.where !== theirs.where)) list.push(mineOf);
  if (theirs !== null) list.push(theirs);
  return list;
}

export function press(see, act) {
  if (act === null) return null;
  if (act.open) {
    if (see.at === null || see.at.key !== act.open.key) see.visit++;
    see.at = act.open;
    return null;
  }
  if (act.close) {
    see.over = null;
    see.at = null;
    return null;
  }
  if (act.go) {
    see.goal = see.goal === act.go ? '' : act.go;
    return null;
  }
  if (act.look) return { m: 'look', ...act.look };
  const { a, key } = act.say;
  // Some things end the talking, and nobody wants to say 'Sure?' twice about something that has gone.
  if (a === 'line' || a === 'call' || a === 'ask' || (a === 'job' && key !== null)) see.at = null;
  else if (a === 'sell' || a === 'quit') see.at = { key: see.at.key, tab: see.at.tab, pick: [] };
  if (a === 'answer') see.mine.call = null;
  if (a === 'join') see.mine.crewAsk = null;
  return act.say;
}

/** Use has been pressed. Whoever is reading something closes it. Returns the message for the rules, or null. */
export function use(see) {
  if (see.over !== null || see.at !== null) return press(see, { close: true });
  const it = useOf(see);
  return it === null ? null : press(see, it.act);
}
/** The keys for phone and talking open and shut them. */
export const flip = (see, key) => press(see, see.at !== null && see.at.key === key ? { close: true } : open(key));

// ------------------------------------------------------------------------------------------------
// Lines on the screen

const line = (key, where, text, more = {}) => ({ key, where, text, note: '', tone: '', value: -1, icon: null, ...more });

/**
 * [{ key, where, text, note, tone, value, icon }], value 0 to 1 = a bar, -1 = none; icon: null or as on the boards. where: 'corner' = beside one's own health, 'task' = what one is in the middle of,
 * 'bout' = the fight in the Cage, 'top' = the one line at the top.
 */
export function linesOf(see) {
  if (see.mine === null) return [];
  const { mine: own, purse, me } = see;
  const { job, rest, wanted, ring, save } = own;
  const list = [line('purse', 'corner', money(save.cash), { note: purse.left > 0 ? (purse.by > 0 ? `+${count(purse.by)}` : `-${count(-purse.by)}`) : '', tone: purse.left > 0 ? (purse.by > 0 ? 'good' : 'bad') : '' })];
  if (see.zone !== '') list.push(line('zone', 'corner', see.zone === 'safe' ? 'Safe' : see.zone === 'road' ? 'On road' : 'The Cage', { tone: see.zone === 'cage' ? 'gold' : see.zone }));
  if (me.away) list.push(line('coat', 'corner', WEAPON_LIST[save.life.weapon].name, { note: 'In the coat', icon: icon('thing', WEAPON_LIST[save.life.weapon].key) }));
  if (job !== null) {
    if (job.key === 'doner') list.push(line('job', 'task', DOORS[job.n].name, { note: `${warmth(job.heat)}, ${money(payFor(job))}`, value: job.heat, tone: job.heat > 0.5 ? 'good' : 'bad' }));
    else list.push(line('job', 'task', 'Push it home to Basko', { note: money(payFor(job)) }));
  } else if (rest !== null) list.push(line('rest', 'task', rest.what === 'bed' ? 'Asleep' : 'Painting', { note: `${count(Math.ceil(rest.secs))} s`, tone: 'good' }));
  const bout = boutOf(see);
  if (bout !== null) list.push(bout);
  else if (wanted !== null) list.push(line('wanted', 'task', `${wanted.name} waits at the Cage`, { note: clockOf(wanted.left), tone: 'gold' }));
  else if (ring.up !== null) list.push(line('up', 'task', `On the list: ${KINDS[ring.up.kind]}`, { note: ring.up.left < 0 ? 'After the next one' : `${count(Math.ceil(ring.up.left))} s. Stay near the gate`, tone: 'gold' }));
  const top = topOf(see);
  if (top !== null && me.alive) list.push(top);
  return list;
}

/** Whoever is in it or stands near enough to see it reads who fights whom. */
function boutOf(see) {
  const { cage } = see.town;
  if (cage === null || cage.on === null) return null;
  const { a, b, kind, phase, left, won } = cage.on;
  const inIt = inBout(see);
  const { x, z } = see.me;
  if (!inIt && Math.hypot(x - (CAGE.x0 + CAGE.x1) / 2, z - (CAGE.z0 + CAGE.z1) / 2) > RING.sees / 2) return null;
  const best = won === 0 ? a : b;
  const note = phase === 'over' ? (won < 0 ? 'Nobody won' : best.id === see.id ? 'You win' : `${best.name} wins`) : phase === 'count' ? `${count(Math.ceil(left))}` : clockOf(left);
  // Whoever is in it has the name of the other one before their eyes anyway.
  if (inIt) return line('bout', 'bout', capital(KINDS[kind]), { note, tone: 'gold' });
  return line('bout', 'bout', `${a.name} against ${b.name}`, { note: `${capital(KINDS[kind])}, ${note}`, tone: 'gold' });
}

function topOf(see) {
  const { lines, lesson, crossing, keys } = see;
  if (lines.length > 0 && !waits(see)) return line(`told${lines[0].text}`, 'top', lines[0].text, { tone: lines[0].tone });
  if (see.at !== null || see.me.floor > 0) return null; // the rest can wait until they look up again, or are on their feet
  if (lesson.n < FIRST_SIGNS.length && see.me.away) return line(`first${lesson.n}`, 'top', fill(FIRST_SIGNS[lesson.n], keys), { tone: 'gold' });
  return crossing === null ? null : line(`crossing${crossing.text}`, 'top', crossing.text, { note: crossing.note, tone: crossing.tone });
}

// ------------------------------------------------------------------------------------------------
// What stands in the world

/**
 * [{ kind, key, x, y, z, text, note, color, tone, far, who }]. who: over whose head it stands, -1 = our own or nobody's. kind: 'name' = over a head, 'bubble' = what somebody says, 'use' = what the Use key does here, 'goal' = where to go: with
 * far it is shown at the edge of the screen as well, as an arrow; note = metres.
 */
export function signsOf(see) {
  const { me, mine: own, near } = see;
  const list = [];
  if (own === null || !me.alive) return list;
  for (const p of near) {
    const w = whoIs(see, p.id);
    if (p.id === see.id || w === null || !p.alive || Math.abs(p.y - me.y) > 3) continue;
    const d = metres(see, p.x, p.z);
    const bubble = see.bubbles.find((b) => b.id === p.id);
    if (bubble && d < TOWN.hears) list.push(post('bubble', `bubble${p.id}`, p.x, p.y + 1.35, p.z, spoken(bubble.line), { who: p.id }));
    if (!me.away || d > NEAR) continue;
    const s = seenOf(see, p.id);
    const crew = s === null || s.crew < 0 ? undefined : see.town.crews.find((c) => c.team === s.crew);
    list.push(post('name', `name${p.id}`, p.x, p.y + 1.05, p.z, w.name, { note: s !== null && s.nick >= 0 ? `"${NAMES[s.nick].name}"` : '', color: COLORS[crew ? crew.color : w.color].hex, who: p.id }));
  }
  const ours = see.bubbles.find((b) => b.id === see.id);
  if (ours) list.push(post('bubble', 'bubbleMe', me.x, me.y + 1.35, me.z, spoken(ours.line)));
  const it = see.at === null ? useOf(see) : null;
  if (it !== null) list.push(post('use', `use${it.key}`, it.x, it.y + 1.1, it.z, it.text, { note: it.note }));
  const to = goalOf(see);
  if (to !== null && metres(see, to.x, to.z) > 2) list.push(post('goal', 'goal', to.x, to.y + 2.2, to.z, to.text, { note: `${count(Math.round(metres(see, to.x, to.z)))} m`, tone: 'gold', far: true }));
  return list;
}
const post = (kind, key, x, y, z, text, more = {}) => ({ kind, key, x, y, z, text, note: '', color: '', tone: '', far: false, who: -1, ...more });
