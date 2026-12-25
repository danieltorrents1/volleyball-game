// What has happened to somebody, in words: kept while the match runs, shown by the chart afterwards. No drawing in here, so
// that it costs nothing until somebody looks.
import { INSIDES, insideId, insideName } from '../../shared/anatomy.js';
import { PARTS } from '../../shared/constants.js';
import { ARTERY, INJURIES, WOUND } from '../../shared/injury.js';

const LIMBS = { 0: 'Head', 3: 'Right arm', 4: 'Right forearm', 5: 'Left arm', 6: 'Left forearm', 7: 'Right leg', 8: 'Right shin', 9: 'Left leg', 10: 'Left shin' };
const GONE = {
  0: 'That is the end of it.',
  arm: 'Whatever the hand held falls with it. You fight on with the other one.',
  leg: 'You go down, and get about on what is left.',
};
const MOST = 40; // injuries kept: a long match in one tab must not grow for ever

/** What happened to a thing, by what it is: 'broken', 'cut' and so on. */
export function verdict(o) {
  if (o.wound === WOUND.RIBS) return o.key.endsWith('Ribs') ? 'cracked' : 'broken';
  if (o.wound === WOUND.LUNG) return 'punctured';
  if (o.what === 'bone') return 'broken';
  if (o.what === 'tendon' || o.wound === WOUND.THROAT) return 'cut';
  return o.what === 'vessel' ? 'open' : 'ruptured';
}

const middle = (o) => o.a.map((v, k) => (v + o.b[k]) / 2);
const does = (o) => (o.wound === 0 ? ARTERY : INJURIES.find((j) => j.bit === o.wound))?.does ?? '';

/** The everyday word for a thing, or nothing if its proper name says as much. */
export const plainly = (id) => (insideName(id).toLowerCase().includes(INSIDES[id].plain) ? '' : INSIDES[id].plain);

/** One line of the chart: { title, plain, does, id, part, what, at }. at: the place in somebody who stands still. */
export function injured(id) {
  const o = INSIDES[id];
  return { title: `${insideName(id)}, ${verdict(o)}`, plain: plainly(id), does: does(o), id, part: o.part, what: o.what, at: middle(o) };
}
export function severed(part) {
  const p = PARTS[part];
  return { title: `${LIMBS[part]}, cut off`, plain: 'clean through', does: GONE[part] ?? (part < 7 ? GONE.arm : GONE.leg), id: -1, part, what: 'cut', at: [...p.joint] };
}

/** Everything that can go wrong, once each, for the help. */
export const WORST = [
  ['humerus', 1], ['bicepsTendon', -1], ['brachial', 1], ['lowerRibs', -1], ['lung', 1], ['liver', 0], ['carotid', -1], ['tibia', -1], ['hamstring', -1], ['femoral', 1],
].map(([key, side]) => injured(insideId(key, side)));

/** Keeps what happened to one player in one match. */
export class Harm {
  constructor() {
    this.list = [];
  }

  clear() {
    this.list = [];
  }

  /** Every event of the simulation that happened to the player this is about. */
  event(e) {
    if (this.list.length >= MOST) return;
    if (e.k === 'injury' && !e.s && e.o >= 0) this.list.push(injured(e.o));
    else if (e.k === 'sever' && LIMBS[e.part]) this.list.push(severed(e.part));
  }
}
