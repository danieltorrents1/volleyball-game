// The phone: the map of the district, what work there is, the crew, one's own things, and what they say. It is read while one walks about.
import { COLORS } from './constants.js';
import { CREW_WORDS, crewName, isName, roomFor } from './crews.js';
import { CARE } from './grind.js';
import { DONER, ROUTES, payFor } from './jobs.js';
import { FIRST, KNIFE, THINGS, thingsOf } from './life.js';
import { CAGE, CANAL, DOORS, HOUSES, PARTS_OF_TOWN, PLACES, SAFE, SUNK } from './town.js';
import { isBroken } from './trade.js';
import { LOCALS } from './wander.js';
import { PIECES, putOn, packOutfit, readOutfit, waysOf } from './wear.js';
import { NAMES } from './word.js';
import { PAINT, hasBoard, myColor, myName, noticeItems, open, ownHex, say, seenOf, whoIs, wornBy } from './counters.js';
import { atHome, doorOf } from './indoors.js';
import { bar, board, button, capital, count, faceIcon, grid, head, icon, item, money, nameOf, plural, row, sortOf, text, thingIcon, wearIcon } from './blocks.js';
import { why } from './words.js';

// ------------------------------------------------------------------------------------------------
// The map

/** The whole district in metres: x from west to east, z from north to south. */
export const EDGES = { x0: -52, x1: 52, z0: -42, z1: 42 };
/** What never changes on the map, from the bottom to the top: boxes { what, x0, x1, z0, z1 }. what: 'road' (all of it), 'safe', 'water', 'bridge', 'cage', 'house'. */
export const PLAN = [
  { what: 'road', ...EDGES },
  ...SAFE.map((a) => ({ what: 'safe', x0: a.x0, x1: a.x1, z0: a.z0, z1: a.z1 })),
  { what: 'water', x0: EDGES.x0, x1: EDGES.x1, z0: CANAL.z0, z1: CANAL.z1 },
  { what: 'bridge', x0: -6, x1: 6, z0: CANAL.z0, z1: CANAL.z1 },
  { what: 'cage', x0: CAGE.x0, x1: CAGE.x1, z0: CAGE.z0, z1: CAGE.z1 },
  ...HOUSES.map((h) => ({ what: 'house', x0: h.x0, x1: h.x1, z0: h.z0, z1: h.z1 })),
];
/** Places on the map, in the order of their numbers. */
export const NUMBERED = PLACES.filter((p) => hasBoard(p.kind));

const mark = (sign, x, z, name = '', tone = '', yaw = 0) => ({ sign, x, z, name, tone, yaw });

/** Everything that moves or belongs to somebody. */
function marksOf(see) {
  const { me, town, mine } = see;
  // Names stand where nothing else does: north of the canal at the top edge, south of it on the towpath, and the High Street at its lower end.
  const marks = PARTS_OF_TOWN.map((a) => mark('part', middle(a)[0], a.z0 < CANAL.z0 ? a.z0 + 3 : a.key === 'high' ? a.z1 - 2.5 : CANAL.z1 + 2.4, a.name));
  for (const a of PARTS_OF_TOWN) {
    const by = town.walls[a.key];
    marks.push(mark('wall', a.wall.p[0], a.wall.p[2], '', by ? COLORS[by.color].hex : ''));
  }
  NUMBERED.forEach((p, i) => marks.push(mark('place', p.p[0], p.p[2], `${i + 1}`, see.goal === p.key ? 'gold' : '')));
  const door = doorOf(mine.home);
  if (door !== null) marks.push(mark('home', door.door[0], door.door[2], 'Home'));
  if (mine.job === null) sunkNow(see).forEach(([x, z]) => marks.push(mark('trolley', x, z)));
  for (const p of see.near) if (isMate(see, p.id)) marks.push(mark('mate', p.x, p.z, whoIs(see, p.id) === null ? '' : whoIs(see, p.id).name, COLORS[myCrewColor(see)].hex));
  const to = goalOf(see);
  if (to !== null) marks.push(mark('goal', to.x, to.z, to.text, 'gold'));
  // Down in a room one is at one's own front door, as far as the map is concerned.
  const [x, z] = mine.at === '' || door === null ? [me.x, me.z] : [door.door[0], door.door[2]];
  marks.push(mark('me', x, z, '', '', me.yaw));
  return marks;
}
const sunkNow = (see) => SUNK.filter((_, k) => see.town.sunk[k] === true);

function mapItems(see) {
  const go = (p, i) => button(p.name, { go: p.key }, { note: `${i + 1}`, on: see.goal === p.key });
  const buttons = NUMBERED.map(go);
  if (see.mine.home > 0) buttons.push(button('Home', { go: 'home' }, { sign: 'home', on: see.goal === 'home' }));
  return [item('map', 'map', { list: marksOf(see) }), grid('places', 'Press one, and an arrow shows the way', buttons), text('zones', 'Green: safe, weapons stay in the coat. Dark: on road, anybody can start on you. Gold: the Cage.', 'dim')];
}

// ------------------------------------------------------------------------------------------------
// Where they want to go

const partName = (key) => (key === '' ? 'nowhere' : PARTS_OF_TOWN.find((a) => a.key === key).name);
const middle = (a) => [(a.x0 + a.x1) / 2, (a.z0 + a.z1) / 2];

/** Where the arrow points: { x, y, z, text }, or null. First the job, then a fight that waits, then whatever they have pressed on the phone. */
export function goalOf(see) {
  const { mine, goal, town } = see;
  if (mine === null || mine.at !== '') return null;
  if (mine.job !== null) {
    if (mine.job.key === 'doner') return spot(DOORS[mine.job.n].p, DOORS[mine.job.n].name);
    return spot(PLACES.find((p) => p.key === 'rack').p, 'Basko');
  }
  if (mine.wanted !== null) return spot(PLACES.find((p) => p.key === 'cage').p, 'The Cage');
  if (goal === '') return null;
  if (goal === 'home') return doorOf(mine.home) === null ? null : spot(doorOf(mine.home).door, 'Home');
  if (goal === 'trolley') {
    const near = nearestSunk(see);
    return near === null ? null : { x: near[0], y: 0, z: near[1], text: 'Trolley' };
  }
  if (goal === 'trouble') {
    if (town.trouble === null) return null;
    const seen = see.near.find((p) => p.id === town.trouble.id);
    if (seen) return { x: seen.x, y: seen.y, z: seen.z, text: town.trouble.name };
    const part = PARTS_OF_TOWN.find((a) => a.key === town.trouble.part);
    return part ? { x: middle(part)[0], y: 0, z: middle(part)[1], text: town.trouble.name } : null;
  }
  if (goal.startsWith('wall:')) {
    const part = PARTS_OF_TOWN.find((a) => goal === `wall:${a.key}`);
    return spot(part.wall.stand, 'Wall');
  }
  const place = PLACES.find((p) => p.key === goal);
  return place ? spot(place.p, place.name) : null;
}
const spot = (p, words) => ({ x: p[0], y: p[1], z: p[2], text: words });
export function nearestSunk(see) {
  let best = null;
  for (const [x, z] of sunkNow(see)) if (best === null || Math.hypot(x - see.me.x, z - see.me.z) < Math.hypot(best[0] - see.me.x, best[1] - see.me.z)) best = [x, z];
  return best;
}

// ------------------------------------------------------------------------------------------------
// Work

const showMe = (see, key) => button(see.goal === key ? 'Arrow is on' : 'Show me', { go: key }, { on: see.goal === key });

function workItems(see) {
  const { mine, town } = see;
  const { job, save } = mine;
  const items = [];
  if (job !== null) {
    items.push(head('Just now'));
    items.push(bar('job', job.key === 'doner' ? DOORS[job.n].name : 'Push it home to Basko', `${money(payFor(job))} as it is`, job.key === 'doner' ? job.heat : 1, { tone: job.heat > 0.5 ? 'good' : 'bad', note: job.key === 'doner' ? warmth(job.heat) : 'Slow, and both hands full' }));
    items.push(grid('drop', '', [button(job.key === 'doner' ? 'Leave the bag here' : 'Leave it here', say('job', { key: null }))]));
  }
  const door = save.stats.doners % DOORS.length;
  const sunk = sunkNow(see).length;
  items.push(head('What pays'));
  items.push(row('doner', 'Hot doners', `Next door: ${DOORS[door].name}, ${count(Math.round(ROUTES[door].metres))} m from Organ Doner`, {
    icon: icon('sign', 'bag'), text: `${count(Math.round(ROUTES[door].pay * DONER.cold))} to ${count(Math.round(ROUTES[door].pay * (DONER.cold + DONER.hot)))} Ps`, buttons: [showMe(see, 'doner')],
  }));
  items.push(row('trolley', 'Trolleys', sunk === 0 ? 'None in the canal just now. Somebody will throw one in' : `${plural(sunk, 'one lies', 'of them lie')} in the canal. Wade in, push it to Basko on the High Street`, {
    icon: icon('sign', 'trolley'), text: '31 to 46 Ps', buttons: sunk === 0 ? [] : [showMe(see, 'trolley')],
  }));
  if (town.prices.length > 3) {
    const [asks, pays, asks2, pays2] = town.prices;
    items.push(row('pairs', 'Trainers by the pair', `Lace Up asks ${count(asks)} and pays ${count(pays)}. Kicks and Mortar asks ${count(asks2)} and pays ${count(pays2)}`, {
      icon: icon('thing', 'pair'), text: 'Buy low', buttons: [showMe(see, asks <= asks2 ? 'laces' : 'kicks')],
    }));
  }
  if (town.trouble !== null) items.push(row('trouble', 'Trouble', `${town.trouble.name}, weapon out, near ${partName(town.trouble.part)}`, { icon: icon('sign', 'trouble'), text: money(town.trouble.pay), buttons: [showMe(see, 'trouble')] }));
  else items.push(row('trouble', 'Trouble', 'All quiet. Somebody from out of town turns up every few minutes', { icon: icon('sign', 'trouble') }));
  if (town.cage !== null) items.push(row('cage', 'The Cage', town.cage.on !== null ? `${town.cage.on.a.name} against ${town.cage.on.b.name} just now` : 'Step up at the gate, or call somebody out', { icon: icon('sign', 'bout'), text: 'A purse', buttons: [showMe(see, 'cage')] }));
  const wall = save.crew === null ? null : PARTS_OF_TOWN.find((p) => p.wall.by === 'paint' && (!town.walls[p.key] || !sameName(town.walls[p.key].crew, save.crew.name)));
  items.push(row('mural', 'Murals', save.crew === null ? 'Work for a crew. A painted wall brings a little every minute' : wall ? `${wall.name} is not yours yet. Five seconds, both hands` : 'All four walls are yours', { icon: icon('sign', 'paint'), text: '4 Ps a minute', buttons: wall ? [showMe(see, `wall:${wall.key}`)] : [] }));
  return items;
}
export const warmth = (heat) => (heat > 0.75 ? 'Piping hot' : heat > 0.5 ? 'Hot' : heat > 0.25 ? 'Lukewarm' : heat > 0 ? 'Nearly cold' : 'Cold. They will still take it');
const sameName = (a, b) => a !== null && a !== undefined && a[0] === b[0] && a[1] === b[1];

// ------------------------------------------------------------------------------------------------
// The crew

const teamOf = (see) => (seenOf(see, see.id) === null ? -1 : seenOf(see, see.id).crew);
export const isMate = (see, id) => id !== see.id && teamOf(see) >= 0 && seenOf(see, id) !== null && seenOf(see, id).crew === teamOf(see);
const myCrewColor = (see) => (see.mine.save.crew === null ? myColor(see) : see.mine.save.crew.color);

function crewItems(see, at) {
  const { save } = see.mine;
  if (save.crew === null) return foundItems(see, at);
  const { name, color, own } = save.crew;
  const mates = see.town.people.filter((p) => p.id !== see.id && isMate(see, p.id));
  const items = [
    row('crew', crewName(name), own ? `Yours. Room for ${roomFor(save)}, says the sofa` : 'You are one of them', { icon: icon('sign', 'crew'), tone: 'good' }),
    head('About just now', plural(mates.length + 1, 'of you', 'of you')),
  ];
  items[0].icon.color = COLORS[color].hex;
  for (const p of mates) items.push(personRow(see, p, p.part === '' ? 'Indoors' : partName(p.part)));
  if (mates.length === 0) items.push(text('alone', own ? 'Only you. Stand beside somebody and press Use to ask them in. People come if they have heard of you.' : 'Nobody else is about.'));
  items.push(head('Walls'));
  items.push(...wallRows(see));
  const sure = at.pick.length > 0 && at.pick[0] === 1;
  items.push(grid('quit', '', [button(sure ? 'Yes, I am off' : own ? 'Give up the crew' : 'Leave the crew', sure ? say('quit') : open('phone', 'crew', [1]), { on: sure })]));
  return items;
}
function personRow(see, p, note) {
  const w = whoIs(see, p.id);
  if (w === null) return row(`person${p.id}`, 'Somebody', note);
  return row(`person${p.id}`, w.name, p.nick >= 0 ? `"${NAMES[p.nick].name}". ${note}` : note, { icon: faceIcon(w.hat, w.color, w.skin, p.outfit) });
}
function wallRows(see) {
  const rows = [];
  for (const a of PARTS_OF_TOWN) {
    const by = see.town.walls[a.key];
    const whose = !by ? 'Nobody yet' : by.crew ? crewName(by.crew) : by.name;
    rows.push(row(`wall${a.key}`, a.name, a.wall.by === 'cage' ? 'Shows whoever holds the Cage' : a.wall.by === 'most' ? 'Goes to whoever has most of the others' : '', { icon: { ...icon('sign', 'wall'), color: by ? COLORS[by.color].hex : '' }, text: whose }));
  }
  return rows;
}

/** pick: [first word, second word, colour] */
function foundItems(see, at) {
  const [i, j, color] = at.pick.length === 3 ? at.pick : [2, 0, myColor(see)];
  const pick = (a, b, c) => open('phone', 'crew', [a, b, c]);
  const taken = sameName(LOCALS.name, [i, j]) || see.town.crews.some((c) => sameName(c.name, [i, j]));
  return [
    text('how', 'Two to five people, one colour, nobody hurts anybody. They go in and out of each other\'s places and paint the same walls.'),
    row('name', crewName([i, j]), taken ? 'Another crew goes by that name' : 'Nobody is called that yet', { icon: { ...icon('sign', 'crew'), color: COLORS[color].hex }, buttons: [button('Found it', say('crew', { name: [i, j], color }), { main: true, why: taken || !isName([i, j]) ? why('name') : '' })] }),
    grid('first', 'The', CREW_WORDS[0].map((w, k) => button(w, pick(k, j, color), { on: k === i }))),
    grid('second', '', CREW_WORDS[1].map((w, k) => button(w, pick(i, k, color), { on: k === j }))),
    grid('color', 'Colour', COLORS.map((c, k) => button('', pick(i, j, k), { color: c.hex, on: k === color }))),
    head('Walls'), ...wallRows(see),
  ];
}

// ------------------------------------------------------------------------------------------------
// One's own things

function thingItems(see) {
  const { save } = see.mine;
  const { life } = save;
  const me = seenOf(see, see.id);
  const w = whoIs(see, see.id);
  const items = [row('me', myName(see), me !== null && me.nick >= 0 ? `"${NAMES[me.nick].name}"` : '', { icon: faceIcon(w === null ? 0 : w.hat, myColor(see), w === null ? 0 : w.skin, wornBy(see)), text: money(save.cash) })];
  items.push(head('In the coat', 'Can be taken off you'));
  const arms = [];
  for (const t of thingsOf(life)) if (t.slot < 0) arms.push(t.id);
  arms.push(KNIFE);
  for (const id of arms) {
    const n = id === KNIFE ? FIRST : THINGS[id].n;
    const uses = life.weapon === n;
    items.push(row(`thing${id}`, nameOf(id), `${sortOf(id)}. ${CARE[life.care[id]].name}`, { icon: thingIcon(id), on: uses, buttons: [button(uses ? 'In use' : 'Use it', uses ? null : say('wear', { kit: life.kit, weapon: n }), { on: uses })] }));
  }
  const armour = thingsOf(life).filter((t) => t.slot >= 0);
  if (armour.length > 0) items.push(head('Armour'));
  for (const t of armour) {
    const on = life.kit[t.slot] === t.n;
    const broken = isBroken(save, t.id);
    const kit = life.kit.map((n, slot) => (slot === t.slot ? (on ? 0 : t.n) : n));
    items.push(row(`thing${t.id}`, t.name, broken ? 'Come apart. Arch 4 can mend it' : `${sortOf(t.id)}. ${CARE[life.care[t.id]].name}`, { icon: thingIcon(t.id), on, tone: broken ? 'bad' : '', buttons: [button(on ? 'Take it off' : 'Put it on', say('wear', { kit, weapon: life.weapon }))] }));
  }
  if (save.pairs > 0) items.push(row('pairs', plural(save.pairs, 'pair of trainers', 'pairs of trainers'), 'To trade with', { icon: icon('thing', 'pair') }));
  items.push(head('What you wear'));
  const worn = readOutfit(wornBy(see));
  for (const o of worn) {
    const p = PIECES[o.id];
    if (p.key === 'nothing' || p.key === 'bare') continue;
    const other = waysOf(o.id).filter((id) => id !== o.id);
    const flip = (id) => button(PIECES[id].hood === 'up' ? 'Hood up' : p.hood === 'up' ? 'Hood down' : 'Other way', say('dress', { outfit: packOutfit(putOn(worn, id, o.color)) }));
    items.push(row(`wear${p.key}`, p.name, p.price > 0 ? `${money(p.price)}. Can be taken off you` : capital(p.how), { icon: wearIcon(p, o.color, ownHex(see)), buttons: other.map(flip) }));
  }
  items.push(head('At home', 'Safe'));
  items.push(text('home', see.mine.home > 0 ? `${see.mine.home} Boarded Row. ${atHome(save)}.` : 'You have no place of your own yet. All sixteen are taken.'));
  return items;
}
// ------------------------------------------------------------------------------------------------

const TABS = [['map', 'Map'], ['work', 'Work'], ['crew', 'Crew'], ['things', 'My things'], ['news', 'News']];
const ITEMS = { map: mapItems, work: workItems, crew: crewItems, things: thingItems, news: noticeItems };

export function phoneOf(see, at) {
  const tab = at.tab === '' ? 'map' : at.tab;
  return board('phone', partAtMe(see), {
    color: PAINT.phone, note: money(see.mine.save.cash), tabs: TABS.map(([key, name]) => button(name, open('phone', key), { on: key === tab })), items: ITEMS[tab](see, at),
  });
}
function partAtMe(see) {
  const { me, mine } = see;
  if (mine.at !== '') return mine.at === `bando${mine.home}` ? 'Home' : `${mine.at.slice(5)} Boarded Row`;
  const a = PARTS_OF_TOWN.find((p) => me.x >= p.x0 && me.x < p.x1 && me.z >= p.z0 && me.z < p.z1);
  return a ? a.name : 'Camlock';
}
