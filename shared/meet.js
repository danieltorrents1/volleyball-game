// Boards that have to do with other people: what one can say and do to somebody, being called out or asked into a crew, lying on the
// floor, and the end of a life.
import { COLORS } from './constants.js';
import { crewName } from './crews.js';
import { LIFE, thingsOf } from './life.js';
import { KINDS } from './ring.js';
import { SAYINGS } from './wander.js';
import { WEAPON_LIST } from './weapons.js';
import { NAMES } from './word.js';
import { PAINT, myName, say, seenOf, whoIs } from './counters.js';
import { atHome } from './indoors.js';
import { bar, board, button, capital, clockOf, count, grid, icon, listed, money, plural, row, text } from './blocks.js';
import { SET_LINES, STAKES, obituary, why } from './words.js';

const CLOSE = { close: true };
const faceOf = (w) => ({ hat: w.hat, color: w.color, skin: w.skin });

// ------------------------------------------------------------------------------------------------
// Talking

const DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];
/** The set lines, on the figures of a keyboard. */
export const talkOf = (see, at) => board(at.key, 'Say something', {
  where: 'low', color: PAINT.people,
  items: [grid('lines', '', Array.from({ length: SAYINGS }, (_, i) => button(SET_LINES[i], say('line', { i }), { key: DIGITS[i], sign: i === 8 ? 'nod' : i === 9 ? 'wave' : '' })))],
});

/** Beside somebody. pick: [their number] */
export function personOf(see, at) {
  const id = at.pick.length > 0 ? at.pick[0] : -1;
  const w = whoIs(see, id);
  const p = seenOf(see, id);
  if (w === null || p === null) return null;
  const { save, wanted } = see.mine;
  const crew = see.town.crews.find((c) => p.crew >= 0 && c.team === p.crew);
  const mate = save.crew !== null && crew && crew.name[0] === save.crew.name[0] && crew.name[1] === save.crew.name[1];
  const items = [];
  if (!mate) STAKES.forEach(([name, note], kind) => items.push(row(`call${kind}`, name, note, { icon: icon('sign', `kind${kind}`), buttons: [button('Call out', say('call', { id, kind }), { main: kind === 0, why: wanted !== null ? 'You have a fight already' : '' })] })));
  else items.push(text('mate', 'One of yours. You cannot hurt each other. "Follow me" and "Need help!" work on them.'));
  const foot = [];
  if (!mate) foot.push(button('Into my crew', say('ask', { id }), { why: save.crew === null ? why('nocrew') : !save.crew.own ? why('owner') : crew ? why('other') : '' }));
  foot.push(button(SET_LINES[8], say('line', { i: 8 }), { sign: 'nod' }), button(SET_LINES[9], say('line', { i: 9 }), { sign: 'wave' }));
  return board(at.key, w.name, {
    color: crew ? COLORS[crew.color].hex : PAINT.people, face: faceOf(w), says: p.nick >= 0 ? `They say this is ${NAMES[p.nick].name}.` : '', note: crew ? crewName(crew.name) : '', items, foot,
  });
}

// ------------------------------------------------------------------------------------------------
// Somebody wants something: these come up by themselves

/** Somebody calls them out. */
export function callOf(see) {
  const { by, name, kind, left } = see.mine.call;
  const w = whoIs(see, by);
  return board('call', `${name} calls you out`, {
    where: 'low', color: '#8f1d22', face: w === null ? null : faceOf(w), note: clockOf(left),
    items: [text('what', `${capital(KINDS[kind])}. ${STAKES[kind][1]}`, kind === 2 ? 'bad' : '')],
    foot: [button('Yes, at the Cage', say('answer', { yes: true }), { key: 'Y', main: true }), button('No', say('answer', { yes: false }), { key: 'N' })],
  });
}

/** Somebody asks them into a crew. */
export function crewAskOf(see) {
  const { id, who, name, color, left } = see.mine.crewAsk;
  const w = whoIs(see, id);
  return board('crewAsk', `${who} asks you in`, {
    where: 'low', color: COLORS[color].hex, face: w === null ? null : faceOf(w), note: clockOf(left),
    items: [text('what', `${crewName(name)}. One colour, one wall after the other, and nobody in it can hurt you.`)],
    foot: [button('I am in', say('join', { id }), { key: 'Y', main: true }), button('No', say('join', { id: -1 }), { key: 'N' })],
  });
}

/** What they stand to lose, in one line. */
function carried(save) {
  const list = [];
  if (save.cash > 0) list.push(money(save.cash));
  for (const t of thingsOf(save.life)) list.push(t.name);
  if (save.pairs > 0) list.push(plural(save.pairs, 'pair of trainers', 'pairs of trainers'));
  return list.length === 0 ? 'nothing but a kitchen knife' : listed(list);
}

/** On the floor. */
export function flooredOf(see) {
  const { save } = see.mine;
  const { beaten, down } = see;
  return board('floored', beaten === null ? 'You are down' : `${beaten.who} has you on the floor`, {
    where: 'low', color: '#8f1d22', face: beaten === null || whoIs(see, beaten.id) === null ? null : faceOf(whoIs(see, beaten.id)),
    items: [
      beaten === null ? text('alone', 'Nobody is near. You will be up again in a moment.')
        : bar('left', 'They decide now: let you go, or finish you', `${count(Math.ceil(down))} s`, down / LIFE.floor, { tone: 'bad', note: 'Press anything to beg' }),
      row('stake', 'On you', capital(carried(save)), { icon: icon('sign', 'coat'), tone: 'bad' }),
      row('home', 'Safe', atHome(save), { icon: icon('sign', 'home'), tone: 'good' }),
    ],
  });
}

/** The end of a life: one line for the paper, what is gone and what is still there. */
export function overOf(see) {
  const { over } = see;
  const { save } = see.mine;
  const name = myName(see);
  const w = whoIs(see, see.id);
  const items = [
    text('line', obituary({ name, nights: over.nights, wins: over.wins, kills: over.kills, spared: over.spared })),
    row('by', `Finished by ${over.who}`, over.w > 0 ? `With the ${WEAPON_LIST[over.w].name}` : 'With bare hands', { icon: icon('thing', WEAPON_LIST[over.w].key) }),
    row('gone', 'Gone', `${over.lost > 0 ? `${money(over.lost)}, e` : 'E'}verything you had on you, and what your body had learned`, { icon: icon('sign', 'coat'), tone: 'bad' }),
    row('stays', 'Still there', `${atHome(save)}${save.crew !== null ? `. ${crewName(save.crew.name)}` : ''}. Your hands remember half of what they knew`, { icon: icon('sign', 'home'), tone: 'good' }),
  ];
  return board('over', name, { where: 'middle', color: '#15171d', note: count(save.stats.lives) === '1' ? 'First life' : `Life ${count(save.stats.lives)}`, face: w === null ? null : faceOf(w), items, foot: [button('Go home', CLOSE, { key: 'E', main: true })] });
}
