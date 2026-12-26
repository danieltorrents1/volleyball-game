// What is on the board of every shop, of the gate of the Cage and of the notice board: rows, prices, reasons, as plain data (see blocks.js). Nothing in here
// changes anything. The rules are asked with the very functions the streets ask, so a button that can be pressed also works.
import { COLORS } from './constants.js';
import { BODY, CARE, KNOWN, MOST, STEPS, bodySum, caresAt, doesAt, knowing, knowsAt, whyNotTrain } from './grind.js';
import { ROUTES } from './jobs.js';
import { KNIFE, THINGS, thingsOf, toolOf } from './life.js';
import { REGULARS } from './regulars.js';
import { HANDS, KEEPS, KINDS, STRAIGHT } from './ring.js';
import { DOORS, PARTS_OF_TOWN } from './town.js';
import {
  CARRY, FOOD, PAIRS, STALLS, goodsAt, isBroken, listed as asked, mendPrice, priceOf, sellPrice, trainPrice, vanIn, whyNotBuy, whyNotMend,
} from './trade.js';
import { PIECES, SLOTS, packOutfit, putOn, rackOf, readOutfit, wearWorth, whyNotBuyWear } from './wear.js';
import { WEAPONS, WEAPON_LIST } from './weapons.js';
import { NAMES } from './word.js';
import {
  bar, blurbOf, board, button, capital, clockOf, count, effects, either, faceIcon, factsOf, grid, head, hexOf, icon, isArmour, item, keeperOf, money, nameOf, plural, row, sortOf, stateOf, text, thingIcon, wearIcon,
} from './blocks.js';
import { GARMS_WARNING, HELLO, NOTICED, RUMOURS, STAKES, fill, why } from './words.js';

/** What the sign over each door is painted with. */
export const PAINT = {
  doner: '#a51f27', cafe: '#1d6550', tools: '#28557f', norf: '#1b2836', barber: '#434a94', quid: '#82560f', gym: '#33343d', garage: '#7a3b18', laces: '#76305f', vintage: '#9c3866',
  bally: '#3a4a30', kicks: '#2c6338', boot: '#7d5e17', cage: '#8f1d22', board: '#4a3827', phone: '#1f2633', home: '#4c3b2f', people: '#1f2633',
};

export const open = (key, tab = '', pick = []) => ({ open: { key, tab, pick } });
export const say = (a, more = {}) => ({ say: { m: 'do', a, ...more } });
const tabOf = (at, name, key) => button(name, open(at.key, key), { on: at.tab === key });

/** What everybody can see of somebody: an entry of `people`, or null. */
export const seenOf = (see, id) => see.town.people.find((p) => p.id === id) || null;
/** Who is that? { id, name, color, hat, skin, team }, or null. */
export const whoIs = (see, id) => see.who.find((p) => p.id === id) || null;
export const myName = (see) => (whoIs(see, see.id) === null ? 'You' : whoIs(see, see.id).name);
export const myColor = (see) => (whoIs(see, see.id) === null ? 0 : whoIs(see, see.id).color);
export const ownHex = (see) => COLORS[myColor(see)].hex;

/** The ten numbers of what they have on. */
export function wornBy(see) {
  const me = seenOf(see, see.id);
  return me !== null && me.outfit.length > 0 ? me.outfit : see.mine.save.outfit;
}

/** 'Not enough Ps' says less than how many are missing. */
export const short = (k, price, have) => (k === 'poor' ? `${money(price - have)} short` : why(k));

// ------------------------------------------------------------------------------------------------
// How they say hello

/** 0 = nobody has heard of them, 3 = everybody has. */
const knownAs = (word) => [1000, 1150, 1350].filter((n) => word >= n).length;

/** What there is to say about somebody who comes in: keys of NOTICED. */
function noticed(see) {
  const { save } = see.mine;
  const me = seenOf(see, see.id);
  const list = [];
  if (see.town.fox === see.id) list.push('fox');
  if (see.town.cage !== null && see.town.cage.champ.id === see.id) list.push('champ');
  if (see.town.statue !== null && see.town.statue.name === myName(see)) list.push('statue');
  if (me !== null && me.nick >= 0) list.push('nick');
  if (save.clean === 0 && save.stats.fights > 0) list.push('dirty');
  if (save.clean > 2) list.push('spotless');
  return list;
}

/** One line of whoever stands there. It stays the same for as long as the board is open: see.visit counts how often one has been. */
export function greeting(see, key) {
  const { visit } = see;
  const me = seenOf(see, see.id);
  const signs = noticed(see);
  const notice = signs.length > 0 && visit % 3 !== 0;
  const about = notice ? NOTICED[signs[visit % signs.length]] : HELLO[key][knownAs(see.mine.save.word)];
  return fill(about[visit % about.length], { name: myName(see), nick: me !== null && me.nick >= 0 ? NAMES[me.nick].name : '' });
}

const shop = (see, at, place, items, more = {}) => board(at.key, place.name, {
  color: PAINT[place.key], face: keeperOf(place), says: greeting(see, place.key), note: money(see.mine.save.cash), items, ...more,
});

// ------------------------------------------------------------------------------------------------
// Weapons and armour

function goodsRows(see, at, ids) {
  const { save } = see.mine;
  const { life } = save;
  const picked = at.pick.length > 0 && ids.includes(at.pick[0]) ? at.pick[0] : ids[0];
  const rows = [];
  for (const id of ids) {
    const no = whyNotBuy(save, id);
    const price = priceOf(id);
    const on = id === picked;
    const mine = isArmour(id) ? THINGS.find((t) => t.slot === THINGS[id].slot && life.kit[t.slot] === t.n) : null;
    const note = (save.stash & (1 << id)) !== 0 ? `${sortOf(id)}. You have one at home` : sortOf(id);
    rows.push(row(`thing${id}`, nameOf(id), note, {
      icon: thingIcon(id), on, act: open(at.key, at.tab, [id]), list: on ? factsOf(id, isArmour(id) ? (mine ? mine.id : -1) : toolOf(life)) : [], text: '',
      buttons: [button(money(price), say('buy', { thing: id }), { note: 'Buy', main: on, why: short(no, price, save.cash) })],
    }));
    if (on) rows.push(text('about', blurbOf(id)));
  }
  return rows;
}

const armsBoard = (see, at, place) => shop(see, at, place, goodsRows(see, at, goodsAt(place.key, see.t)));

const bootBoard = (see, at, place) => shop(see, at, place, [
  ...goodsRows(see, at, goodsAt(place.key, see.t)), text('van', `Three things at a time. The next lot in ${clockOf(vanIn(see.t))}.`, 'dim'),
]);

// ------------------------------------------------------------------------------------------------
// Clothes

export const SLOT_NAMES = { head: 'Head', top: 'Top', legs: 'Legs', feet: 'Feet', extra: 'Extra' };

/** pick for clothes: [piece, colour, and the ten numbers of the outfit as one sees oneself in the mirror]. */
export const triedOn = (at, now) => (at.pick.length === 12 ? at.pick.slice(2) : now);
export const tryOn = (at, outfit, id, color) => open(at.key, at.tab, [id, color, ...packOutfit(putOn(readOutfit(outfit), id, color))]);

/** One piece of clothing. outfit: what the mirror shows. worth: what stands on the right. */
export function garmRow(see, at, outfit, id, color, words, on, note) {
  const p = PIECES[id];
  return row(`${p.key}${color}`, p.name, capital(note), { icon: wearIcon(p, color, ownHex(see)), text: words, on, act: tryOn(at, outfit, id, color) });
}
export const aboutGarm = (p) => (p.mark === '' ? p.text : `${p.text} ${p.mark}.`);

function garmsBoard(see, at, place) {
  const { save } = see.mine;
  const rack = rackOf(place.key);
  const slots = SLOTS.filter((_, i) => rack.some((id) => PIECES[id].slot === i));
  const first = place.kind === 'trade' ? 'trade' : slots[0];
  const now = { ...at, tab: at.tab === '' ? first : at.tab };
  const tabs = [];
  if (place.kind === 'trade') tabs.push(tabOf(now, 'Buy and sell', 'trade'));
  for (const s of slots) tabs.push(tabOf(now, SLOT_NAMES[s], s));
  if (place.kind === 'armour') tabs.push(tabOf(now, 'Armour', 'armour'));
  tabs.push(tabOf(now, 'Free', 'free'));
  if (now.tab === 'trade') return shop(see, now, place, tradeItems(see, place), { tabs });
  if (now.tab === 'armour') return shop(see, now, place, goodsRows(see, now, goodsAt(place.key, see.t)), { tabs });
  if (now.tab === 'free') return freeBoard(see, now, place, tabs);

  const worn = wornBy(see);
  const outfit = triedOn(now, worn);
  const ids = rack.filter((id) => SLOTS[PIECES[id].slot] === now.tab);
  const picked = now.pick.length === 12 && ids.includes(PIECES[now.pick[0]].way) ? now.pick[0] : -1;
  const color = picked < 0 ? 0 : now.pick[1];
  const items = [mirrorOf(outfit, now.tab)];
  if (picked >= 0) {
    const p = PIECES[picked];
    items.push(grid('colors', 'Colour', p.colors.map((c) => swatch(see, now, outfit, picked, c, color))));
    items.push(text('about', aboutGarm(p)));
  }
  for (const id of ids) {
    const p = PIECES[id];
    const mine = save.wardrobe.some((w) => w.id === id);
    items.push(garmRow(see, now, outfit, id, id === PIECES[picked < 0 ? 0 : picked].way ? color : p.colors[0], money(p.price), picked >= 0 && PIECES[picked].way === id, mine ? 'Yours in one colour or another' : p.how));
  }
  if (save.wardrobe.length === 0) items.push(text('warning', GARMS_WARNING, 'dim'));
  if (picked < 0) return shop(see, now, place, items, { tabs });
  const way = PIECES[picked].way;
  const no = whyNotBuyWear(save, way, color);
  const { price } = PIECES[way];
  const words = no === 'own' ? 'Yours already' : no === 'full' ? 'No hanger left at home' : short(no, price, save.cash);
  return shop(see, now, place, items, {
    tabs,
    foot: [
      button(`Buy and wear, ${money(price)}`, say('buy', { wear: way, color, on: true }), { main: true, why: words }),
      button('Send it home', say('buy', { wear: way, color, on: false }), { why: words === '' ? '' : ' ' }),
    ],
  });
}

export const swatch = (see, at, outfit, id, c, color) => button('', tryOn(at, outfit, id, c), { color: hexOf(c, ownHex(see)), on: c === color });
/** near: so near that one sees the shoes, or the face. */
export const mirrorOf = (outfit, tab) => item('mirror', 'mirror', { list: outfit, value: tab === 'head' ? 1 : 0 });

/** The plain set, and what people wear for their faith: free for everybody, at every mirror. */
function freeBoard(see, at, place, tabs) {
  const worn = wornBy(see);
  const outfit = triedOn(at, worn);
  const picked = at.pick.length === 12 ? at.pick[0] : -1;
  const color = picked < 0 ? 0 : at.pick[1];
  const items = [mirrorOf(outfit, '')];
  if (picked >= 0) items.push(grid('colors', 'Colour', PIECES[picked].colors.map((c) => swatch(see, at, outfit, picked, c, color))));
  items.push(text('free', 'Free for everybody, at every mirror. Nobody can take any of it off you.'));
  items.push(...freeRows(see, at, outfit, picked, color));
  if (picked < 0) return shop(see, at, place, items, { tabs });
  // Only this piece: whatever else has been tried on has not been paid for.
  const next = packOutfit(putOn(readOutfit(worn), picked, color));
  return shop(see, at, place, items, { tabs, foot: [button('Put it on', say('dress', { outfit: next }), { main: true, why: isOn(worn, picked, color) ? 'You have it on' : '' })] });
}
export const isOn = (outfit, id, color) => readOutfit(outfit).some((o) => o.id === id && o.color === color);

function freeRows(see, at, outfit, picked, color) {
  const rows = [];
  SLOTS.forEach((s, i) => {
    rows.push(head(SLOT_NAMES[s]));
    for (const p of PIECES) if (p.slot === i && p.price === 0 && p.way === p.id) rows.push(garmRow(see, at, outfit, p.id, p.id === picked ? color : p.colors[0], '', p.id === picked, p.how));
  });
  return rows;
}

// ------------------------------------------------------------------------------------------------
// Trainers by the pair

const POINTS = 31;
const SPAN = 300; // seconds the curve looks back
const LOW = PAIRS.base - PAIRS.swing - 6;
const HIGH = PAIRS.base + PAIRS.swing + 6;
const share = (ps) => Math.max(0, Math.min(1, (ps - LOW) / (HIGH - LOW)));

function tradeItems(see, place) {
  const { save } = see.mine;
  if (see.town.prices.length < 4) return [text('wait', 'The prices are being chalked up. One moment.', 'dim')];
  const i = STALLS.findIndex((s) => s.key === place.key);
  const [costs, brings] = [see.town.prices[i * 2], see.town.prices[i * 2 + 1]];
  const each = save.pairs > 0 ? Math.round(save.paid / save.pairs) : 0;
  const curve = Array.from({ length: POINTS }, (_, k) => share(asked(i, see.t - SPAN + (k * SPAN) / (POINTS - 1))));
  // Whether somebody may trade is asked with the prices everybody can see, not with those only the rules know.
  const noBuy = save.pairs >= CARRY.pairs ? 'pairs' : save.cash < costs ? 'poor' : '';
  return [
    item('curve', 'curve', { name: 'What a pair cost in the last five minutes', list: curve, value: each > 0 ? share(each) : -1, note: each > 0 ? `You paid ${count(each)} each` : '', text: `${count(costs)} now` }),
    row('buy', 'A pair costs', `${plural(save.pairs, 'pair', 'pairs')} on you, four at most`, { icon: icon('thing', 'pair'), buttons: [button(money(costs), say('trade', { n: 1 }), { note: 'Buy one', main: true, why: short(noBuy, costs, save.cash) })] }),
    row('sell', 'A pair brings', each > 0 ? (brings >= each ? `${count(brings - each)} more than you paid` : `${count(each - brings)} less than you paid`) : 'You have none with you', {
      icon: icon('sign', 'purse'), buttons: [button(money(brings), say('trade', { n: -1 }), { note: 'Sell one', main: save.pairs > 0, why: save.pairs < 1 ? 'None on you' : '' })],
    }),
    text('how', `There is another stall across the water that does not agree with this one. Prices swing by the clock and move a little with every pair.`, 'dim'),
  ];
}

const tradeBoard = (see, at, place) => (rackOf(place.key).length > 0 ? garmsBoard(see, at, place) : shop(see, at, place, tradeItems(see, place)));

// ------------------------------------------------------------------------------------------------
// Something to eat, and the first work there is

function foodBoard(see, at, place) {
  const { save, job } = see.mine;
  const { me } = see;
  const items = [];
  FOOD.forEach((f, n) => {
    if (f.at !== place.key) return;
    const well = me.blood > 96 && (!f.whole || (me.lost === 0 && me.wounds === 0));
    const no = well ? 'fit' : save.cash < f.price ? 'poor' : '';
    items.push(row(f.key, f.name, f.whole ? `Gives back ${f.blood} blood, closes every wound and puts back what has come off` : `Gives back ${f.blood} blood`, {
      icon: icon('food', f.key), buttons: [button(money(f.price), say('eat', { n }), { note: 'Eat', main: true, why: short(no, f.price, save.cash) })],
    }));
  });
  items.push(bar('blood', 'Your blood', `${count(Math.round(me.blood))} of 100`, me.blood / 100, { tone: me.blood < 40 ? 'bad' : '' }));
  if (place.key !== 'doner') return shop(see, at, place, items);
  const door = save.stats.doners % DOORS.length;
  const { metres, pay } = ROUTES[door];
  items.push(head('Work: hot doners'));
  items.push(text('work', 'Take it to the door before it is cold. The hotter it is, the more they pay. Do not leap, do not get hit.'));
  items.push(row('run', DOORS[door].name, `${count(Math.round(metres))} m from here`, {
    icon: icon('sign', 'bag'), text: `${count(Math.round(pay * 0.25))} to ${count(Math.round(pay * 1.75))} Ps`,
    buttons: [button('Take it', say('job', { key: 'doner' }), { main: true, why: job !== null ? why('busy') : '' })],
  }));
  return shop(see, at, place, items);
}

// ------------------------------------------------------------------------------------------------
// Quid Pro Quo buys anything

function sellBoard(see, at, place) {
  const { save } = see.mine;
  const things = thingsOf(save.life);
  const garms = readOutfit(wornBy(see)).filter((o) => PIECES[o.id].price > 0);
  const items = [text('half', 'Half of what it cost, a quarter if it has come apart. Clothes only off your back.', 'dim')];
  if (things.length > 0) items.push(head('On you'));
  for (const t of things) {
    const sure = at.pick.length === 1 && at.pick[0] === t.id;
    items.push(row(`thing${t.id}`, t.name, stateOf(save.life, save.broken, t.id), {
      icon: thingIcon(t.id), on: sure, buttons: [button(money(sellPrice(save, t.id)), sure ? say('sell', { thing: t.id }) : open(at.key, '', [t.id]), { note: sure ? 'Sure?' : 'Sell', main: sure })],
    }));
  }
  if (garms.length > 0) items.push(head('What you wear'));
  for (const o of garms) {
    const id = PIECES[o.id].way;
    const sure = at.pick.length === 2 && at.pick[0] === id && at.pick[1] === o.color;
    items.push(row(`wear${id}`, PIECES[id].name, PIECES[id].mark, {
      icon: wearIcon(PIECES[id], o.color, ownHex(see)), on: sure,
      buttons: [button(money(wearWorth(id)), sure ? say('sell', { wear: id, color: o.color }) : open(at.key, '', [id, o.color]), { note: sure ? 'Sure?' : 'Sell', main: sure })],
    }));
  }
  if (things.length + garms.length === 0) items.push(text('nothing', 'You have nothing on you that anybody would pay for. The kitchen knife she will not touch.'));
  return shop(see, at, place, items);
}

// ------------------------------------------------------------------------------------------------
// Looking after things and after oneself. The same rows at home, with a bench or weights of one's own

/** bench: 0 = the garage. */
export function careRows(see, bench) {
  const { save } = see.mine;
  const { life } = save;
  const ids = [KNIFE];
  for (const t of thingsOf(life)) if (t.slot < 0) ids.push(t.id);
  for (const t of thingsOf(life)) if (t.slot >= 0) ids.push(t.id);
  return ids.map((id) => {
    const state = life.care[id];
    const broken = id < KNIFE && isBroken(save, id);
    const no = whyNotMend(save, id, bench);
    const price = no === 'top' ? 0 : mendPrice(save, id, bench);
    const note = broken ? 'It has come apart' : effects(caresAt(state, isArmour(id)), no === 'top' ? null : caresAt(state + 1, isArmour(id)));
    return row(`thing${id}`, nameOf(id), note, {
      icon: thingIcon(id), text: broken ? 'Come apart' : CARE[state].name, tone: broken ? 'bad' : '', value: broken ? 0 : state / (CARE.length - 1),
      buttons: [button(no === 'top' ? 'Mint' : money(price), say('mend', { thing: id }), { note: broken ? 'Mend' : no === 'top' ? '' : CARE[state + 1].name, main: broken, why: no === 'top' ? why('top') : short(no, price, save.cash) })],
    });
  });
}
const careBoard = (see, at, place) => shop(see, at, place, [
  text('how', 'Looked after, a weapon tires you less and armour takes more. Whoever takes it off you has it as you left it.', 'dim'), ...careRows(see, 0),
]);

/** less: per cent off, with weights of one's own. */
export function bodyRows(see, less) {
  const { life } = see.mine.save;
  const price = trainPrice(life, less);
  const taken = bodySum(life);
  const rows = [bar('body', 'Your body', `${count(taken)} of ${MOST} steps`, taken / MOST, { note: 'Ten in each, forty in all: nobody is good at everything' })];
  BODY.forEach((b, i) => {
    const step = life.body[i];
    const ends = whyNotTrain(life, i);
    const no = ends === 'top' || ends === 'most' ? ends : life.graft < price ? 'graft' : '';
    rows.push(row(b.key, b.name, effects(doesAt(i, step), no === 'top' || no === 'most' ? null : doesAt(i, step + 1)), {
      icon: icon('body', b.key), value: step / STEPS, text: `${step} of ${STEPS}`,
      buttons: [button(no === 'top' || no === 'most' ? 'Done' : `${count(price)} Graft`, say('train', { what: b.key }), { note: no === '' || no === 'graft' ? 'Train' : '', main: no === '', why: no === 'graft' ? `${count(price - life.graft)} short` : why(no) })],
    }));
  });
  return rows;
}
/** What their hands know. Nobody can buy that. */
export function handsRows(see) {
  const { life } = see.mine.save;
  const rows = [text('how', 'You learn a weapon by using it: clean hits, parries, blocks on the right side. It hits no harder for it. It tires you less, and it sits more firmly in your hand.', 'dim')];
  const known = [];
  life.skill.forEach((n, w) => {
    if (n > 0) known.push(w);
  });
  known.sort((a, b) => either(life.skill[b] - life.skill[a], a - b));
  for (const w of known) {
    const k = knowing(life, w);
    rows.push(row(`arms${w}`, w === 0 ? 'Bare hands' : WEAPON_LIST[w].name, `${effects(knowsAt(w, k.step), k.next === null ? null : knowsAt(w, k.step + 1))}. ${k.text}`, {
      icon: icon('thing', WEAPON_LIST[w].key), text: k.name, value: k.next === null ? 1 : (k.step + (k.points - k.at) / (k.next - k.at)) / STEPS,
    }));
  }
  if (known.length === 0) rows.push(text('none', `Your hands know nothing yet. The first step is called ${KNOWN[1].name}, the last ${KNOWN[KNOWN.length - 1].name}.`));
  return rows;
}

function gymBoard(see, at, place) {
  const now = { ...at, tab: at.tab === '' ? 'body' : at.tab };
  return shop(see, now, place, now.tab === 'body' ? bodyRows(see, 0) : handsRows(see), {
    note: `${count(see.mine.save.life.graft)} Graft`, tabs: [tabOf(now, 'Body', 'body'), tabOf(now, 'Weapons', 'hands')],
  });
}

// ------------------------------------------------------------------------------------------------
// Fresh Trim: how one looks under the clothes. Free, and nobody can take it away

function looksBoard(see, at, place) {
  const color = myColor(see);
  return shop(see, at, place, [
    mirrorOf(wornBy(see), 'head'),
    grid('own', 'Your colour', COLORS.map((c, i) => button('', { look: { color: i } }, { color: c.hex, on: i === color }))),
    text('how', 'Clothes in your own colour change with it, and so does your name over your head. Hats and hoods are sold elsewhere.', 'dim'),
  ]);
}

// ------------------------------------------------------------------------------------------------
// The gate of the Cage

const sideName = (s) => (s.run > 1 ? `${s.name}, ${s.run} in a row` : s.name);

function cageBoard(see, at, place) {
  const { cage } = see.town;
  const { ring, wanted } = see.mine;
  if (cage === null) return shop(see, at, place, [text('wait', 'The board is being wiped. One moment.', 'dim')]);
  const items = [];
  const { champ, on } = cage;
  items.push(row('champ', champ.name, champ.run > 0 ? `Holds the Cage. ${plural(champ.run, 'win', 'wins')} in a row` : 'Holds the Cage', { icon: faceIcon(champ.look, champ.color, champ.skin), tone: 'gold' }));
  if (on !== null) items.push(row('on', `${sideName(on.a)} against ${sideName(on.b)}`, on.show ? 'Two of the regulars, for nothing' : `${capital(KINDS[on.kind])}. The winner gets ${money(on.purse)}`, { icon: icon('sign', 'bout'), text: on.phase === 'fight' ? clockOf(on.left) : on.phase === 'count' ? 'Now' : 'Over' }));
  cage.list.forEach((e, i) => items.push(row(`next${i}`, `${e.a} against ${e.b}`, capital(KINDS[e.kind]), { icon: icon('sign', 'next'), text: i === 0 ? 'Next' : '' })));
  const others = cage.open.filter((o) => o.id !== see.id);
  for (const o of others) items.push(row(`open${o.id}`, `${o.name} waits at the gate`, capital(KINDS[o.kind]), { icon: icon('sign', 'gate'), buttons: ring.up === null ? [button('Take it', say('step', { kind: o.kind }), { main: true })] : [] }));

  if (wanted !== null) {
    items.push(text('wanted', `${wanted.name} is waiting for you: ${KINDS[wanted.kind]}. Stay near the gate, ${clockOf(wanted.left)} left.`, 'gold'));
  } else if (ring.up !== null) {
    const { left, kind } = ring.up;
    items.push(text('up', left < 0 ? `You are on the list: ${KINDS[kind]}. After the next one it is your turn.` : kind === KEEPS ? `You are on the list for keeps. Whoever wants that has ${clockOf(left)} to turn up.` : `You are on the list: ${KINDS[kind]}. If nobody else steps up, a regular climbs in in ${count(left)} s.`, 'gold'));
  } else {
    items.push(head('Step up against whoever comes'));
    for (const kind of [HANDS, STRAIGHT, KEEPS]) items.push(row(`kind${kind}`, STAKES[kind][0], STAKES[kind][1], { icon: icon('sign', `kind${kind}`), buttons: [button('Step up', say('step', { kind }), { main: kind !== KEEPS })] }));
    items.push(head('At the fence just now', 'Pick one'));
    for (const n of cage.fence) {
      if (n < 0) continue;
      const r = REGULARS[n];
      const no = ring.proud.includes(n) ? '"Come back when I have heard of you."' : '';
      items.push(row(`regular${n}`, r.name, r.weapon === 'fists' ? 'Bare hands' : WEAPONS[r.weapon].name, {
        icon: faceIcon(r.hat, r.color, r.skin), buttons: [button('Fight', say('step', { kind: r.weapon === 'fists' ? HANDS : STRAIGHT, who: n }), { why: no })],
      }));
    }
  }
  items.push(text('book', ring.won + ring.lost > 0 ? `In Pat's book: ${count(ring.won)} won, ${count(ring.lost)} lost, ${count(ring.best)} in a row at best, ${money(ring.ps)} from the gate.` : 'Your page in Pat\'s book is empty.', 'dim'));
  const foot = [];
  if (ring.up !== null) foot.push(button('Step down', say('leave')));
  foot.push(button(ring.alone ? 'People may call me out' : 'Nobody is to call me out', say('alone', { yes: !ring.alone }), { on: ring.alone }));
  return shop(see, at, place, items, { foot });
}

// ------------------------------------------------------------------------------------------------
// The notice board: what is new, what they say, and where there is work

/** So many seconds the same three stand there. */
const PINNED = 90;
export function rumoursAt(t, n) {
  const from = Math.floor(t / PINNED) * 3;
  return Array.from({ length: n }, (_, i) => RUMOURS[(from + i * 7) % RUMOURS.length]);
}

/** What anybody can read there. For the board itself and for the phone. */
export function noticeItems(see) {
  const { town, news } = see;
  const items = [];
  if (town.trouble !== null) {
    const { name, pay, part } = town.trouble;
    items.push(row('trouble', name, `Not from here. Weapon out, and last seen near ${part === '' ? 'nowhere' : PARTS_OF_TOWN.find((a) => a.key === part).name}`, { icon: icon('sign', 'trouble'), text: money(pay), tone: 'bad', buttons: [button('Show me', { go: 'trouble' })] }));
  }
  if (news.length > 0) items.push(head('Lately'));
  for (let i = news.length - 1; i >= 0 && i >= news.length - 6; i--) items.push(text(`news${news[i].n}`, news[i].text));
  items.push(head('They say'));
  const known = NAMES.map((n, i) => ({ name: n.name, who: town.names[i] })).filter((o) => o.who);
  if (known.length > 0) {
    const a = known[Math.floor(see.t / PINNED) % known.length];
    items.push(text('street', `${a.who} is ${a.name}. For now.`));
  }
  rumoursAt(see.t, 3).forEach((r, i) => items.push(text(`rumour${i}`, r)));
  return items;
}
const noticeBoard = (see, at) => board(at.key, 'The Notice Board', { color: PAINT.board, items: noticeItems(see) });

// ------------------------------------------------------------------------------------------------

const BY_KIND = { arms: armsBoard, armour: garmsBoard, garms: garmsBoard, boot: bootBoard, food: foodBoard, trade: tradeBoard, sell: sellBoard, care: careBoard, gym: gymBoard, looks: looksBoard, cage: cageBoard, board: noticeBoard };
/** Is there a board to read at this kind of place? */
export const hasBoard = (kind) => Object.hasOwn(BY_KIND, kind);
export const counterOf = (see, at, place) => BY_KIND[place.kind](see, at, place);
