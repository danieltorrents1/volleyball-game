// What the things in a bando say when one stands in front of them: tin, shelf, bed, bench, weights, sofa and the rail with one's clothes. What
// each of them can do, and what it could do when done up. The numbers are those of HOUSE in trade.js.
import { CARE, MOST, bodySum } from './grind.js';
import { KNIFE, thingsOf } from './life.js';
import { BANDOS, ROOM } from './town.js';
import { HOUSE, PAIR, homeOf, priceOf, shelved, upPrice, whyNotPut, whyNotTake, whyNotUp } from './trade.js';
import { PIECES, SLOTS, packOutfit, putOn, readOutfit, waysOf } from './wear.js';
import { PAINT, SLOT_NAMES, bodyRows, careRows, garmRow, mirrorOf, open, ownHex, say, short, swatch, wornBy } from './counters.js';
import { bar, board, button, capital, count, either, grid, head, icon, money, nameOf, plural, row, small, sortOf, text, thingIcon, wearIcon } from './blocks.js';
import { GARMS_WARNING, why } from './words.js';

/** What one can stand in front of in a room: [key, metres from the middle of it]. The rail hangs beside the door, see town-room-rail.js in the page. */
export const SPOTS = [
  ['out', ROOM.door], ['tin', ROOM.tin], ['shelf', ROOM.shelf], ['bench', ROOM.bench], ['bed', ROOM.bed], ['weights', ROOM.weights], ['sofa', ROOM.sofa], ['rail', [1.5, 0, -2.2]],
];

/** What a part of the house does at one of its levels. */
const does = {
  door: (n) => `${money(n)} fit into the tin`,
  shelves: (n) => plural(n, 'place', 'places'),
  bed: (n) => `Sleep everything off in ${n} s`,
  bench: (n) => (n === 0 ? 'Not there yet' : `Mends up to ${CARE[n].name}, a fifth cheaper than Arch 4`),
  weights: (n) => (n === 0 ? 'Not there yet' : `Every step costs ${n}% less Graft`),
  sofa: (n) => `Room for a crew of ${n}`,
};
const ABOUT = {
  door: 'The better the door, the more is safe behind it.', shelves: 'What hangs here nobody can take off you, and everybody who comes in can see it.',
  bed: 'Nobody bleeds to death in their own bed.', bench: 'Mend and sharpen at home.', weights: 'Train at home, for less.', sofa: 'Whoever founds a crew needs somewhere for it to sit.',
};

/** One line for doing up part `key`: how it is, how it would be, and what that costs. Pocket and tin pay together. */
export function upRow(see, key) {
  const { save } = see.mine;
  const h = HOUSE.find((o) => o.key === key);
  const level = save.house[HOUSE.indexOf(h)];
  const now = does[key](h.does[level]);
  const price = upPrice(save, key);
  const top = level >= h.prices.length;
  return row(`up${key}`, h.name, top ? `${now}. Better it does not get` : `${now}. Next: ${lower(does[key](h.does[level + 1]))}`, {
    icon: icon('sign', key), value: level / h.prices.length,
    buttons: [button(top ? 'Done' : money(price), say('up', { what: key }), { note: top ? '' : 'Do it up', why: top ? why('top') : short(whyNotUp(save, key), price, save.cash + save.tin) })],
  });
}
const lower = (s) => (s.startsWith('Not') ? s : small(s));

const own = (see) => see.mine.at === `bando${see.mine.home}`;
const inside = (see, at, title, items, more = {}) => board(at.key, title, { color: PAINT.home, note: money(see.mine.save.cash), items, ...more });

function tinBoard(see, at) {
  const { cash, tin } = see.mine.save;
  const most = homeOf(see.mine.save, 'door');
  const room = most - tin;
  const put = (n) => button(count(n), say('tin', { n }), { note: 'Put in', why: cash < n ? why('poor') : room < n ? why('full') : '' });
  const take = (n) => button(count(n), say('tin', { n: -n }), { note: 'Take', why: tin < n ? 'Not in there' : '' });
  const all = Math.min(cash, room);
  return inside(see, at, 'The tin', [
    bar('tin', 'In the tin', `${count(tin)} of ${money(most)}`, tin / most, { tone: 'good' }),
    bar('pocket', 'In your pocket', money(cash), Math.min(1, cash / most), { note: 'This is what can be taken off you' }),
    grid('put', 'Put away', [button(all > 0 ? `All ${count(all)}` : 'All', say('tin', { n: cash }), { note: 'Put in', main: all > 0, why: cash < 1 ? 'Nothing in your pocket' : room < 1 ? why('full') : '' }), put(50), put(200)]),
    grid('take', 'Take out', [take(50), take(200), button('All', say('tin', { n: -tin }), { note: 'Take', why: tin < 1 ? 'It is empty' : '' })]),
    upRow(see, 'door'), text('about', ABOUT.door, 'dim'),
  ]);
}

function shelfBoard(see, at) {
  const { save } = see.mine;
  const { life } = save;
  const places = homeOf(save, 'shelves');
  const items = [bar('places', 'On the shelves', `${count(shelved(save))} of ${plural(places, 'place', 'places')}`, shelved(save) / places)];
  const stash = [];
  for (let id = 0; id < KNIFE; id++) if ((save.stash & (1 << id)) !== 0) stash.push(id);
  for (const id of stash) {
    const no = whyNotTake(save, id);
    items.push(row(`thing${id}`, nameOf(id), `${sortOf(id)}. ${CARE[save.shelf[id]].name}`, { icon: thingIcon(id), buttons: [button('Take', say('take', { thing: id }), { why: why(no) })] }));
  }
  if (save.shelfPairs > 0) items.push(row('pairs', plural(save.shelfPairs, 'pair of trainers', 'pairs of trainers'), 'To trade with', { icon: icon('thing', 'pair'), buttons: [button('Take one', say('take', { thing: PAIR }), { why: why(whyNotTake(save, PAIR)) })] }));
  if (stash.length === 0 && save.shelfPairs === 0) items.push(text('empty', 'Nothing on them yet.'));
  items.push(head('On you', 'This can be taken off you'));
  const mine = thingsOf(life);
  for (const t of mine) items.push(row(`mine${t.id}`, t.name, `Worth ${money(priceOf(t.id))}`, { icon: thingIcon(t.id), buttons: [button('Put away', say('put', { thing: t.id }), { main: true, why: why(whyNotPut(save, t.id)) })] }));
  if (save.pairs > 0) items.push(row('minePairs', plural(save.pairs, 'pair of trainers', 'pairs of trainers'), 'To trade with. Four of them take up one place', { icon: icon('thing', 'pair'), buttons: [button('Put one away', say('put', { thing: PAIR }), { why: why(whyNotPut(save, PAIR)) })] }));
  if (mine.length === 0 && save.pairs === 0) items.push(text('bare', 'Nothing but the kitchen knife, and that nobody wants.'));
  items.push(upRow(see, 'shelves'), text('about', ABOUT.shelves, 'dim'));
  return inside(see, at, 'The shelves', items);
}

function bedBoard(see, at) {
  const { me } = see;
  const { rest } = see.mine;
  const well = me.blood > 99 && me.lost === 0 && me.wounds === 0;
  const items = [bar('blood', 'Your blood', `${count(Math.round(me.blood))} of 100`, me.blood / 100, { tone: me.blood < 40 ? 'bad' : '' })];
  if (me.lost + me.wounds > 0) items.push(text('wounds', `${me.lost > 0 ? `${plural(me.lost, 'limb', 'limbs')} gone. ` : ''}${me.wounds > 0 ? plural(me.wounds, 'wound', 'wounds') : ''}`, 'bad'));
  if (rest !== null && rest.what === 'bed') items.push(text('rest', `Asleep. ${count(Math.ceil(rest.secs))} s to go. Move and you are up.`, 'gold'));
  else {
    const secs = own(see) ? ` in ${homeOf(see.mine.save, 'bed')} s` : '';
    items.push(row('lie', 'Lie down', `All of it healed${secs}, limbs and all`, { icon: icon('sign', 'bed'), buttons: [button('Sleep', say('use', { place: 'bed' }), { main: true, why: well ? why('fit') : '' })] }));
  }
  if (own(see)) items.push(upRow(see, 'bed'));
  items.push(text('about', ABOUT.bed, 'dim'));
  return inside(see, at, 'The bed', items);
}

const noBench = (key) => text('none', key === 'bench' ? 'Boards on two crates. Do it up and you can mend things here.' : 'A broom handle and two tins of paint. Do it up and you can train here.');

function benchBoard(see, at) {
  if (!own(see)) return inside(see, at, 'The bench', [text('theirs', 'Not your bench, but you may use it: what it can do depends on whose it is.'), ...careRows(see, 1)]);
  const bench = homeOf(see.mine.save, 'bench');
  return inside(see, at, 'The bench', [upRow(see, 'bench'), ...(bench === 0 ? [noBench('bench')] : careRows(see, bench))]);
}

function weightsBoard(see, at) {
  const less = own(see) ? homeOf(see.mine.save, 'weights') : 0;
  const note = `${count(see.mine.save.life.graft)} Graft`;
  if (!own(see)) return inside(see, at, 'The weights', [text('theirs', 'Not your weights, but you may use them. What it costs depends on whose they are.'), ...bodyRows(see, 0)], { note });
  if (less > 0) return inside(see, at, 'The weights', [upRow(see, 'weights'), ...bodyRows(see, less)], { note });
  const { life } = see.mine.save;
  return inside(see, at, 'The weights', [upRow(see, 'weights'), noBench('weights'), bar('body', 'Your body', `${count(bodySum(life))} of ${MOST} steps`, bodySum(life) / MOST)], { note });
}

const sofaBoard = (see, at) => inside(see, at, 'The sofa', [...(own(see) ? [upRow(see, 'sofa')] : []), text('about', ABOUT.sofa), row('crew', 'Your crew', 'Found one, ask people in, see who is about', { icon: icon('sign', 'crew'), buttons: [button('Open', open('phone', 'crew'))] })]);

/** One's own clothes. A press puts something on at once: at home everything goes. */
function railBoard(see, at) {
  const { save } = see.mine;
  const tab = at.tab === '' ? 'top' : at.tab;
  const worn = wornBy(see);
  const now = readOutfit(worn);
  const slot = SLOTS.indexOf(tab);
  const tabs = SLOTS.map((s) => button(SLOT_NAMES[s], open(at.key, s), { on: s === tab }));
  const items = [mirrorOf(worn, tab)];
  const on = now[slot];
  const ways = waysOf(on.id);
  if (ways.length > 1) items.push(grid('ways', 'How you wear it', ways.map((id) => button(PIECES[id].name, dress(now, id, on.color), { on: id === on.id }))));
  const mine = save.wardrobe.filter((w) => PIECES[w.id].slot === slot);
  mine.sort((a, b) => either(PIECES[b.id].price - PIECES[a.id].price, either(a.id - b.id, a.color - b.color)));
  if (mine.length > 0) items.push(head('Yours'));
  for (const w of mine) {
    const p = PIECES[w.id];
    const wears = PIECES[on.id].way === w.id && on.color === w.color;
    items.push(garment(see, now, w.id, w.color, wears, w.from === '' ? p.how : `This was ${w.from}'s`, money(p.price)));
  }
  items.push(head('Free'));
  for (const p of PIECES) {
    if (p.slot !== slot || p.price > 0 || p.way !== p.id) continue;
    const wears = PIECES[on.id].way === p.id;
    items.push(garment(see, now, p.id, wears ? on.color : p.colors[0], wears, p.how, ''));
    if (wears && p.colors.length > 1) items.push(grid('colors', 'Colour', p.colors.map((c) => ({ ...swatch(see, at, worn, p.id, c, on.color), act: dress(now, p.id, c) }))));
  }
  items.push(text('warning', GARMS_WARNING, 'dim'));
  return inside(see, at, 'Your clothes', items, { tabs, note: plural(save.wardrobe.length, 'piece', 'pieces') });
}
const dress = (now, id, color) => say('dress', { outfit: packOutfit(putOn(now, id, color)) });
function garment(see, now, id, color, wears, note, words) {
  return row(`${PIECES[id].key}${color}`, PIECES[id].name, capital(note), { icon: wearIcon(PIECES[id], color, ownHex(see)), text: words, on: wears, act: dress(now, id, color) });
}

const BY_KEY = { tin: tinBoard, shelf: shelfBoard, bed: bedBoard, bench: benchBoard, weights: weightsBoard, sofa: sofaBoard, rail: railBoard };
export const isIndoors = (key) => Object.hasOwn(BY_KEY, key);
/** The board of one of the SPOTS. */
export const indoorsOf = (see, at) => BY_KEY[at.key](see, at);

/** What is at home, in one line: '600 Ps in the tin, 3 things on the shelves' . */
export function atHome(save) {
  const things = shelved(save);
  const parts = [];
  if (save.tin > 0) parts.push(`${money(save.tin)} in the tin`);
  if (things > 0) parts.push(`${plural(things, 'thing', 'things')} on the shelves`);
  if (save.wardrobe.length > 0) parts.push(`${plural(save.wardrobe.length, 'piece', 'pieces')} on the rail`);
  return parts.length === 0 ? 'Nothing at home yet' : capital(parts.join(', '));
}
export const doorOf = (home) => (home > 0 ? BANDOS.find((b) => b.n === home) : null);
