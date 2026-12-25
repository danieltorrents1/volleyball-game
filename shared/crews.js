// Crews: two to five people who wear one colour, cannot hurt each other, go in and out of each other's bandos and paint the
// same walls. Pure functions on the saves of trade.js; who stands beside whom is for streets.js to know.
//
// Whoever founds a crew owns it: their sofa says how many there is room for, and their save says who the others are
// (`with`: their faces, see faceOf in room.js). Everybody else's save only says which crew they are in. So when both are in town the one
// can be checked against the other, and nobody can walk in with a crew they were never asked into.
import { homeOf } from './trade.js';

/** What a crew can be called: one word out of each list. No real one is called anything like it, and nobody would dare. */
export const CREW_WORDS = [
  ['Lockside', 'Midnight', 'Proper', 'Soggy', 'Golden', 'Upstairs', 'Night Bus', 'Silent', 'Boarded', 'Concrete', 'Canal', 'Double', 'Corner Shop', 'Royal', 'Drizzle', 'Second Hand'],
  ['Foxes', 'Swans', 'Kettles', 'Pigeons', 'Umbrellas', 'Aunties', 'Trolleys', 'Herons', 'Commuters', 'Neighbours', 'Postmen', 'Choir', 'Barbers', 'Night Shift', 'Tea Break', 'Lodgers'],
];
export const CREW_MOST = 5;
const KEYS = 1000; // crews one person can found before the numbers begin again

const isIndex = (i, list) => Number.isInteger(i) && i >= 0 && i < list.length;
export const isName = (name) => Array.isArray(name) && name.length === 2 && isIndex(name[0], CREW_WORDS[0]) && isIndex(name[1], CREW_WORDS[1]);
export const crewName = (name) => `The ${CREW_WORDS[0][name[0] % CREW_WORDS[0].length]} ${CREW_WORDS[1][name[1] % CREW_WORDS[1].length]}`;

/** Whose crew is this? The face of whoever founded it. */
export const founderOf = (key) => Math.floor(key / KEYS);
/** How many there is room for, with whoever owns the sofa. */
export const roomFor = (save) => homeOf(save, 'sofa');

/** taken: names that other crews in town have. colors: how many there are. */
export function whyNotFound(save, name, color, colors, taken) {
  if (save.crew !== null) return 'crew';
  if (!isName(name) || !Number.isInteger(color) || color < 0 || color >= colors) return 'none';
  return taken.some((o) => o[0] === name[0] && o[1] === name[1]) ? 'name' : '';
}

/** face: of whoever founds it. n: a number they have not used for a crew lately. */
export function found(save, face, n, name, color) {
  save.crew = { key: face * KEYS + (n % KEYS), name: [name[0], name[1]], color, own: true, with: [] };
}

/** Can whoever owns the crew `save` ask in somebody else? here: faces of everybody in town. '' = yes. */
export function whyNotAsk(save, other, face, here) {
  if (save.crew === null) return 'nocrew';
  if (!save.crew.own) return 'owner';
  if (other.crew !== null) return other.crew.key === save.crew.key ? 'mate' : 'other';
  if (save.crew.with.length + 1 < roomFor(save)) return '';
  // Somebody who has not been seen for a while makes room, if it has to be.
  return save.crew.with.some((f) => !here.includes(f)) ? '' : 'sofa';
}

/** They have said yes. Whoever has been away and has to go makes room first. */
export function takeIn(save, other, face, here) {
  if (whyNotAsk(save, other, face, here) !== '') return false;
  const { crew } = save;
  crew.with = crew.with.filter((f) => f !== face);
  while (crew.with.length + 1 >= roomFor(save)) {
    const i = crew.with.findIndex((f) => !here.includes(f));
    if (i < 0) return false;
    crew.with.splice(i, 1);
  }
  crew.with.push(face);
  other.crew = { key: crew.key, name: [crew.name[0], crew.name[1]], color: crew.color, own: false, with: [] };
  return true;
}

/** Somebody goes. owner: the save of whoever founded it, if they are in town. When that is themselves, the crew is over: see belongs. */
export function walkOut(save, face, owner) {
  if (save.crew === null) return false;
  if (owner !== null && owner !== save && owner.crew !== null && owner.crew.key === save.crew.key) owner.crew.with = owner.crew.with.filter((f) => f !== face);
  save.crew = null;
  return true;
}

/** Are they still in the crew their save speaks of? owner: the save of whoever founded it, or null if they are not in town: then their word has to do. */
export function belongs(save, face, owner) {
  if (save.crew === null) return false;
  if (save.crew.own) return founderOf(save.crew.key) === face;
  if (owner === null) return true;
  return owner.crew !== null && owner.crew.key === save.crew.key && owner.crew.with.includes(face);
}
