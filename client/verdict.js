// One Life, the moment after: who lies beaten, whose word counts, how long is left, and what each answer would bring.
// It only remembers what the host has said; the choice itself is an ordinary blow or the Grab key.
import { THINGS, bestOf, owns, thingsOf } from '../shared/life.js';

/** What the winner would take, in a few words: { all, best }. */
function spoils(winner, loser) {
  if (!winner || !loser) return { all: '', best: '' };
  const more = thingsOf(loser).filter((t) => !owns(winner, t.id));
  const id = bestOf(loser, winner.owned);
  return { all: more.length > 2 ? `${more.length} things` : more.map((t) => t.name).join(' and '), best: id >= 0 ? THINGS[id].name : '' };
}

export class Verdict {
  constructor() {
    this.open = []; // everybody who waits and has to do with us
  }

  clear() {
    this.open.length = 0;
  }

  event(e, timeline, room) {
    if (e.k === 'die' || e.k === 'spare') this.open = this.open.filter((o) => o.f !== e.f);
    if (e.k === 'beg') for (const o of this.open) if (o.f === e.f) o.begs = e.n;
    if (e.k !== 'beat') return;
    const loser = timeline.who(e.f);
    const winner = timeline.who(e.by);
    if (!loser || !winner || (loser.id !== timeline.meId && winner.id !== timeline.meId)) return;
    const life = (p) => room.players.find((o) => o.id === p.id)?.life;
    const lost = loser.id === timeline.meId;
    this.open.push({ f: e.f, lost, at: timeline.view.t, secs: e.s, begs: 0, name: lost ? winner.name : loser.name, ...spoils(life(winner), life(loser)) });
  }

  /** What to show now, or null: { lost, name, left (1 to 0), near (could we spare them from here?), all, best, begs }. */
  now(view, me) {
    if (!me?.alive) return null;
    // In the Cage nobody is at anybody's mercy unless it is for keeps: whoever was beaten there gets up again, and there is nothing to decide.
    const lies = (v) => view.fighters.some((f) => f.id === v.f && f.floor);
    const o = this.open.findLast((v) => v.lost === !!me.floor && (v.lost || lies(v)));
    if (me.floor) return o ? { ...o, left: this.#left(o, view) } : { lost: true, name: '', left: null, begs: 0 };
    if (o) return { ...o, left: this.#left(o, view), near: me.mercy };
    return me.mercy ? { lost: false, name: '', left: null, near: true, all: '', best: '' } : null;
  }

  #left(o, view) {
    return Math.max(0, 1 - (view.t - o.at) / o.secs);
  }
}
