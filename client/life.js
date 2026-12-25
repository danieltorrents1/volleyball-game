// The book of One Life on this device: the life that is being lived, the ones that are over, and whether somebody is
// out on the street right now. The rules are all in shared/life.js; this file only decides when they are applied and
// writes down the result at once, so that closing the page in the middle of a fight does not help.
//
// While we are in a room, the room keeps the life and its word counts: the book follows it.
import { PHASE } from '../shared/constants.js';
import { train } from '../shared/grind.js';
import { LEARN, THINGS, bury, choose, comeHome, copyOf, fitBook, fitLife, gain, polish, wear } from '../shared/life.js';
import { load, save } from './ui/store.js';

export class Life {
  constructor() {
    this.book = fitBook(load('life'));
    this.say = () => {}; // tells the room, if there is one: say('pick', { c })
    this.changed = () => {}; // somebody has to draw it again
    this.morning = null; // the last night as it is told afterwards, see #tell
    this.end = null; // how we went down tonight: { how, w }, from the events of the fight
    this.notice = null; // what walking out has cost, until the player has been told
    if (this.book.out > 0) this.walkOut();
  }

  get life() { return this.book.life; }
  get best() { return this.book.best; }
  get past() { return this.book.past; }
  /** 0 = at home, 1 = out in a fight, 2 = beaten, and at somebody's mercy. */
  get out() { return this.book.out; }

  #keep() {
    save('life', this.book);
    this.changed();
  }

  // ---------------------------------------------------------------- at home

  pick(c) {
    if (!choose(this.life, c)) return false;
    this.say('pick', { c });
    this.#keep();
    return true;
  }

  wear(kit, weapon) {
    wear(this.life, kit, weapon);
    this.say('wear', { kit: this.life.kit, weapon: this.life.weapon });
    this.#keep();
  }

  /** One step for the body. what: a key of BODY in grind.js. */
  train(what) {
    if (!train(this.life, what)) return false;
    this.say('train', { what });
    this.#keep();
    return true;
  }

  /** One step of care for a thing: its number in THINGS, or KNIFE. */
  care(thing) {
    if (!polish(this.life, thing)) return false;
    this.say('care', { thing });
    this.#keep();
    return true;
  }

  /** The life as it would be with this choice, to try it on. */
  with(c) {
    const life = copyOf(this.life);
    if (c < LEARN && gain(life, c)) {
      const { slot, n } = THINGS[c];
      if (slot < 0) life.weapon = n;
      else life.kit[slot] = n;
    }
    return life;
  }

  // ---------------------------------------------------------------- out

  /** Every message about the room. id: ours in it. */
  room(room, id) {
    const me = room.players.find((p) => p.id === id);
    if (room.settings.mode !== 'life' || !me?.life) return;
    const news = room.news?.find((n) => n.id === id);
    const was = JSON.stringify(this.book);
    this.book.life = fitLife(me.life);
    if (news) {
      if (this.book.out > 0) this.#read(room, news); // only once, however often the room repeats it
      this.book.out = 0;
    } else if (room.phase === PHASE.COUNTDOWN || room.phase === PHASE.FIGHT) {
      if (me.alive && this.book.out === 0) {
        this.book.out = 1;
        this.end = this.morning = null;
      }
    } else if (room.phase === PHASE.LOBBY) this.book.out = 0;
    if (JSON.stringify(this.book) !== was) this.#keep();
  }

  /** Once a frame during a fight. me: our fighter in the view, or null. */
  watch(me) {
    const { book } = this;
    if (!me || book.out === 0) return;
    const out = me.floor ? 2 : me.spared ? 1 : book.out;
    if (out === book.out) return;
    book.out = out;
    this.#keep();
  }

  /** An event of the fight. owners: whose body is whose, id: ourselves. */
  event(e, owners, id) {
    if (e.k !== 'die' || owners.get(e.f) !== id) return;
    this.end = { how: e.how, w: e.w ?? 0 };
    const { morning } = this;
    if (!morning || morning.end) return;
    // The room settles a night a moment before we see how it ended.
    morning.end = this.end;
    if (!morning.over) return;
    morning.over.how = e.how;
    this.#keep();
  }

  // The night is over: what to tell in the morning, and into the past with a life that has ended.
  #read(room, mine) {
    const name = (id) => room.players.find((p) => p.id === id)?.name || '';
    const how = this.end?.how || mine.how;
    if (mine.over) bury(this.book, mine.over, name(mine.by), how);
    this.morning = {
      how: mine.how, by: name(mine.by), end: this.end, got: mine.got, lost: mine.lost, over: mine.over ? this.past[0] : null,
      finer: mine.finer, earned: mine.earned, // things that are in a better state now, and what the night has taught us
      // Whoever we have sent home ourselves, and what became of everybody else.
      others: room.news.filter((n) => n !== mine).map((n) => {
        const p = room.players.find((o) => o.id === n.id);
        return p && { id: p.id, name: p.name, color: p.color, hat: p.hat, skin: p.skin, kit: n.over ? n.over.kit : p.kit, how: n.how, by: name(n.by), mine: n.by === mine.id };
      }).filter(Boolean),
    };
  }

  /** Away in the middle of it, or the plug was pulled: pays the price. Returns what it was, or null if we were at home. */
  walkOut() {
    if (this.book.out === 0) return null;
    this.notice = comeHome(this.book);
    this.#keep();
    return this.notice;
  }

  /** Read and understood. */
  told() {
    this.notice = null;
  }
}
