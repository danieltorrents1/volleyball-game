// Out in the streets in the page: everything one's own side has to know and do there is in outing.js, which Roblox runs as well. Here is what only a browser has:
// what is kept while the page is closed, what is written on the keys, and the arena of the page.
// client/main.js asks it; the boards of the streets hang themselves into `paper`.
import { capOn, keys } from '../ui/keys.js';
import { load, save } from '../ui/store.js';
import { Outing } from './outing.js';

/** What one moves with, in the words of the first signs. */
const HANDS = {
  touch: { walk: 'your left thumb', look: 'your right thumb', use: 'The hand', phone: 'The phone' },
  pad: { walk: 'the left stick', look: 'the right stick', use: 'X', phone: 'View' },
};
const hands = (device) => HANDS[device] || {
  walk: ['up', 'left', 'down', 'right'].map((k) => keys.main(k)).join(' '), look: 'the mouse', use: capOn('mouse', 'grab'), phone: capOn('mouse', 'phone'),
};

/** What the town remembers while the page is closed: see `keep` in shared/room.js. */
export const TOWN_KEEPS = { load: () => load('town'), save: (town) => save('town', town) };
/** And what we own there, for the greeting. */
export const ourStreet = () => load('street');

export class Town extends Outing {
  /** say(m, more): to the rules. */
  constructor({ say }) {
    super({ say: ({ m, ...more }) => say(m, more), hands });
    this.drawn = null; // the arena that has been told everything
  }

  hear(msg) {
    super.hear(msg);
    // Kept at every change, so that a closed page loses nothing. Whoever closes it in the middle of a fight pays when they come back: the save says so itself.
    if (msg.m === 'mine' || msg.m === 'saved') save('street', msg.save);
  }

  /** Tells the arena what has changed, or everything when it has only just been put up. people: for their clothes, see Timeline. color: which of COLORS we wear. */
  shows(arena, timeline, color) {
    const says = this.changes(arena !== this.drawn && !!arena?.tell, timeline, color);
    if (!arena?.tell) return;
    this.drawn = arena;
    if (says !== null) arena.tell(says);
  }
}
