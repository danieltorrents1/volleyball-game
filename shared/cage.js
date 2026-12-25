// The Cage: the ball court at the Flats where people settle things, with Lollipop Pat to see that it is fair. One calls somebody out anywhere in town, or
// steps up at the gate and takes whoever comes. One bout at a time; the gates are shut, and nobody helps or hurts anybody over the fence. Numbers, words,
// gates and corners are in ring.js, the eight people who are always about in regulars.js.
//
// Streets hosts it (`this.cage`) and calls tick() after every step of the simulation. What the Cage has to know, and what it wants done, it asks of its host:
//   sim                       the simulation. The `pid` of a body is the id of whoever it belongs to
//   person(id)                null or { id, bot, level, kind, name, hat, skin, color, face, word, team, body: null unless alive, hot: in a fight on the street, fresh: new in town, busy: at work }
//   enter(n, p), exit(id)     regular number n climbs in at p: returns their id, or -1 if the town is full; and they are gone again
//   ready(id), square(id)     somebody is called into their corner, whatever they were at; and it is over, they may go on
//   beats(a, b, share)        a has beaten b fairly, and it was not for keeps. share: how much of it counts, because the two keep meeting
//   purse(id, ps)             Ps from the gate
//   send(id, goal, yaw, secs) a bot walks there and waits; goal null = it may go about its day again
//   say(to, k, more), emit(e) a word to somebody or to everybody (-1), k is a key of SAYS; and something to see and hear
//   stir(id), crown(champ)    what tells(id) says has changed; and somebody else holds the Cage: see memory()
//
// Nothing in here depends on luck, and whatever a page sends can be nonsense or a lie: see hears(). How somebody might cheat, and what is done about it:
//   friends who let each other win        the second bout of the same two within ten minutes brings less, the third nothing: no Ps, no word, no row, not even the Cage
//   stepping up only to be beaten         whoever never laid a hand on the other gets nothing, and neither does whoever gives up
//   a fight that is no fight              nobody floored after two minutes: nobody gets anything, both rows are over
//   hiding with the Cage                  every no to somebody who is good enough makes the row shorter, and so does staying away. Who does not come loses it
//   leaving the game before one is beaten counts as beaten
//   help from outside                     blows do not go through the fence, a weapon thrown in ends up in the bucket, and so does one that has gone over the fence
//
// Hands only and straight: nobody dies and nothing is lost. What the two have in them and on them is put aside in the corner and given back afterwards, see
// keep() and restore(). For keeps: they start fit as well, and from then on it is the road: the winner finishes or lets go, and Streets sees to that.
import { HATS } from './constants.js';
import { FENCE, REGULARS, onShift } from './regulars.js';
import {
  DOORS, FIRST, HANDS, KEEPS, MIDDLE, RING, SEATS, STRAIGHT, clearOut, crowdFor, fit, hangGates, keep, keepIn, patch, purseOf, raise, restore, struck, sweep, swing, within,
} from './ring.js';
import { CAGE } from './town.js';

/** By what the Cage knows somebody: a person by their face, everybody else by their name. */
const whoIs = (p) => (p.face > 0 ? p.face : p.name);

// ------------------------------------------------------------------------------------------------
// What the town remembers

const count = (n, most) => (Number.isInteger(n) && n >= 0 && n <= most ? n : 0);

/** Somebody who holds the Cage. id: -1 = not in town. n: number in REGULARS, or -1. run: wins in a row. at: when they last fought for it. */
const holder = (p, n, run, at) => ({ id: p.id, who: whoIs(p), face: p.face, name: p.name, hat: p.hat, skin: p.skin, color: p.color, n, run, at });

function regularAs(n, run, at) {
  const r = REGULARS[n];
  return holder({ id: -1, face: 0, name: r.name, hat: r.hat, skin: r.skin, color: r.color }, n, run, at);
}

/** Who held it the last time, out of something that can be anything. */
function heldBy(c) {
  if (!c || typeof c !== 'object' || typeof c.name !== 'string' || c.name === '' || count(c.run, 999) === 0) return regularAs(FIRST.n, FIRST.run, 0);
  const n = REGULARS.findIndex((r) => r.name === c.name);
  const face = count(c.face, 2 ** 53);
  if (face === 0 && n >= 0) return regularAs(n, c.run, 0);
  return holder({ id: -1, face, name: c.name.slice(0, 24), hat: count(c.hat, HATS.length - 1), skin: count(c.skin, 99), color: count(c.color, 99) }, -1, c.run, 0);
}

/** Pat's book, the same way: [{ face, name, won, lost, row: the longest, ps }], people only, whoever was here last at the end. */
function readBook(list) {
  const book = [];
  if (!Array.isArray(list)) return book;
  for (const o of list.slice(0, RING.book)) {
    if (!o || typeof o !== 'object' || typeof o.name !== 'string' || count(o.face, 2 ** 53) === 0 || book.some((b) => b.face === o.face)) continue;
    book.push({ face: o.face, name: o.name.slice(0, 24), won: count(o.won, 1e6), lost: count(o.lost, 1e6), row: count(o.row, 999), ps: count(o.ps, 1e9) });
  }
  return book;
}

// ------------------------------------------------------------------------------------------------

export class Cage {
  /** kept: what the town remembers, see memory(); null = this town is new. */
  constructor(host, kept = null) {
    const old = kept && typeof kept === 'object' && kept.v === 1 ? kept : { v: 1, champ: null, book: [] };
    this.host = host;
    this.clock = 0;
    this.ticks = 0;
    this.calls = []; // [{ by, to, kind, left }]: two ids, and seconds to answer
    this.list = []; // [{ a, b, kind, left }]: two who have said yes, and seconds to get here
    // At the gate, for whoever comes: [{ id, kind, want, t, free, stays }]. want: only that regular, -1 = anybody; t: since when; free: for so many seconds of it the Cage was free;
    // stays: they have just won.
    this.open = [];
    this.alone = []; // ids of those who do not want to be asked
    this.noes = []; // [{ by, to, n, t }]: who has been turned down by whom, how often, and when last
    this.met = []; // [{ a, b, t }]: who has fought whom in here, and when
    this.rows = []; // [{ who, n, t }]: wins one after the other, and when the last one was; that of whoever holds the Cage is in champ
    this.bout = null; // see #begin
    this.guests = []; // regulars who are in there or on their way back to the fence: [{ id, n, till, out: through the gate already }]
    this.fence = []; // numbers of those who lean on it outside, by place (FENCE), -1 = a gap
    this.idle = 0; // seconds since there was anything to see
    this.acts = 0; // how often the regulars have shown how it is done
    this.watching = []; // ids of those who live here and have come to see somebody's fight
    this.gates = hangGates(host.sim.ground);
    this.champ = heldBy(old.champ);
    this.book = readBook(old.book);
    this.#lean();
  }

  /** What the town should remember. */
  memory() {
    const { champ: c } = this;
    return { v: 1, champ: { face: c.face, name: c.name, hat: c.hat, skin: c.skin, color: c.color, run: c.run }, book: this.book.map((o) => ({ ...o })) };
  }

  /** After every step of the simulation. */
  tick(dt) {
    this.clock += dt;
    this.ticks++;
    if (this.bout !== null) this.#watch();
    if (this.ticks % 6 === 0) this.#slowly(dt * 6);
  }

  // ---------------------------------------------------------------- what the host asks

  /** Is this one of the two who are in there just now? */
  holds(id) {
    return this.#side(id) >= 0;
  }

  /** Is there a fight of theirs still to come, or on? Then nobody sends them home. */
  needs(id) {
    return this.#side(id) >= 0 || this.#wanted(id);
  }

  /** The body that somebody in there has to fight this moment, or -1. */
  foeOf(id) {
    const i = this.#side(id);
    return i < 0 || this.bout.phase !== 'fight' || this.bout.done ? -1 : this.bout.sides[1 - i].f.id;
  }

  /** May a not hurt b? null: that is not for the Cage to say. */
  apart(a, b) {
    const { bout } = this;
    if (bout === null) return null;
    const i = this.#side(a);
    const j = this.#side(b);
    if (i < 0 && j < 0) return null;
    if (i < 0 || j < 0 || bout.phase !== 'fight') return true;
    return bout.done && i !== bout.won; // decided, and for keeps: from now on only the answer counts
  }

  /** The kind of bout that somebody is in, or -1. */
  kindOf(id) {
    return this.#side(id) < 0 ? -1 : this.bout.kind;
  }

  /** Is somebody in there for sport, so that nothing they have is lost or broken? */
  sport(id) {
    return this.bout !== null && this.bout.kind !== KEEPS && this.#side(id) >= 0;
  }

  /** Somebody has gone down, or lies there with nobody left who could say anything. True: that is a matter of the Cage alone, nobody lets them go or finishes them. */
  decides(id) {
    const i = this.#side(id);
    if (i < 0) return false;
    this.bout.sides[i].down = true;
    return this.bout.kind !== KEEPS;
  }

  /**
   * What only this one has to know. call: who calls them out; wanted: with whom they have a fight to come; ring: up: do they stand at the gate, left: until a regular
   * climbs in, -1 = there is a fight before theirs; alone: they do not want to be asked; row: wins one after the other; proud: which of those at the fence do not
   * fight them yet; and what Pat's book says.
   */
  tells(id) {
    const { host } = this;
    const me = host.person(id);
    const c = this.calls.find((o) => o.to === id);
    const by = c === undefined ? null : host.person(c.by);
    const e = this.list.find((o) => o.a === id || o.b === id);
    const other = e === undefined ? null : host.person(e.a === id ? e.b : e.a);
    const o = this.open.find((x) => x.id === id);
    const page = me === null ? undefined : this.book.find((b) => b.face === me.face);
    return {
      call: by === null ? null : { by: by.id, name: by.name, kind: c.kind, left: Math.ceil(c.left) },
      wanted: other === null ? null : { with: other.id, name: other.name, kind: e.kind, left: Math.ceil(e.left) },
      ring: {
        up: o === undefined ? null : { kind: o.kind, want: o.want, stays: o.stays, left: this.bout !== null || this.list.length > 0 ? -1 : Math.max(0, Math.ceil(this.#patience(o) - this.#waited(o))) },
        alone: this.alone.includes(id),
        row: me === null ? 0 : this.#row(whoIs(me)),
        proud: me === null ? [] : this.fence.filter((n) => n >= 0 && REGULARS[n].wants > me.word),
        won: page === undefined ? 0 : page.won, lost: page === undefined ? 0 : page.lost, best: page === undefined ? 0 : page.row, ps: page === undefined ? 0 : page.ps,
      },
    };
  }

  /**
   * What hangs over the gate for everybody to read. on: the bout, or null; phase: 'count', 'fight' or 'over'; won: 0 or 1, -1 = nobody yet; crowd: so many have come from round about;
   * purse: what is in it for the winner as things are; show: two of the regulars, for nothing. list: who is to come; open: who waits at the gate. fence: which regulars lean where.
   */
  shows() {
    const { host, bout, champ } = this;
    const nameOf = (id) => {
      const p = host.person(id);
      return p === null ? '' : p.name;
    };
    const side = (s) => ({ id: s.id, name: s.name, color: s.color, run: this.#row(whoIs(s)) });
    return {
      on: bout === null ? null : {
        a: side(bout.sides[0]), b: side(bout.sides[1]), kind: bout.kind, phase: bout.phase, left: Math.max(0, Math.ceil(bout.until - this.clock)), won: bout.won, crowd: bout.crowd, purse: bout.ps,
        show: bout.show,
      },
      list: this.list.map((e) => ({ a: nameOf(e.a), b: nameOf(e.b), kind: e.kind })),
      open: this.open.map((o) => ({ id: o.id, name: nameOf(o.id), kind: o.kind, stays: o.stays })),
      champ: { id: champ.id, name: champ.name, run: champ.run, look: champ.hat, skin: champ.skin, color: champ.color },
      fence: [...this.fence],
      shut: bout !== null,
    };
  }

  /** Somebody is about to leave town, and their body with them. */
  parted(id) {
    const i = this.#side(id);
    for (const c of this.calls) if (c.by === id || c.to === id) this.host.stir(c.by === id ? c.to : c.by);
    this.calls = this.calls.filter((c) => c.by !== id && c.to !== id);
    for (const e of [...this.list]) if (e.a === id || e.b === id) this.#off(e, id);
    this.open = this.open.filter((o) => o.id !== id);
    this.alone = this.alone.filter((o) => o !== id);
    this.noes = this.noes.filter((o) => o.by !== id && o.to !== id);
    this.guests = this.guests.filter((g) => g.id !== id);
    if (this.champ.id === id) this.champ.id = -1;
    if (i < 0) return;
    const { bout } = this;
    // Before the whistle there is nothing to win. Afterwards they have lost it.
    if (bout.phase === 'fight' && !bout.done) this.#decide(1 - i, true);
    bout.sides[i].gone = true;
    if (bout.phase === 'count') this.#close();
  }

  // ---------------------------------------------------------------- what somebody wants

  /** msg: call { id, kind }, answer { yes }, step { kind, who: number of a regular, or left out }, leave, alone { yes }. */
  hears(id, msg) {
    const { host } = this;
    const me = host.person(id);
    if (me === null) return;
    const { a, kind } = msg;
    if (a === 'answer') this.#answer(me, msg.yes === true);
    else if (a === 'leave') this.#leave(me);
    else if (a === 'alone') {
      this.alone = this.alone.filter((o) => o !== id);
      if (msg.yes === true) this.alone.push(id);
      host.stir(id);
    } else if (!Number.isInteger(kind) || kind < HANDS || kind > KEEPS) host.say(id, 'cageWhat', {});
    else if (a === 'call') this.#call(me, msg.id, kind);
    else if (a === 'step') this.#stepUp(me, kind, msg.who);
  }

  #call(me, id, kind) {
    const { host } = this;
    const you = Number.isInteger(id) && id !== me.id ? host.person(id) : null;
    if (you === null) return host.say(me.id, 'cageNobody', {});
    const why = this.#whyNot(me, you);
    if (why !== '') return host.say(me.id, why, { who: you.name });
    // They have just asked for the same thing: then that is settled. Another kind is an answer as well: now it is their turn to say yes.
    const theirs = this.calls.find((c) => c.by === you.id && c.to === me.id);
    if (theirs !== undefined) {
      this.calls = this.calls.filter((c) => c !== theirs);
      host.stir(me.id);
      if (theirs.kind === kind) return this.#agreed(theirs);
    }
    this.calls.push({ by: me.id, to: you.id, kind, left: RING.ask });
    host.stir(you.id);
    host.say(me.id, 'cageAsked', { who: you.name, kind });
  }

  #whyNot(me, you) {
    if (this.#wanted(me.id) || this.holds(me.id)) return 'cageAlready';
    if (this.calls.some((c) => c.by === me.id)) return 'cageWait';
    const f = me.body;
    const g = you.body;
    if (f === null || !f.controlled || f.floor > 0 || me.hot) return 'cageHot';
    if (g === null) return 'cageNobody';
    if (Math.hypot(g.pelvis.x - f.pelvis.x, g.pelvis.z - f.pelvis.z) > RING.near || Math.abs(g.pelvis.y - f.pelvis.y) > 2) return 'cageFar';
    if (this.#wanted(you.id) || this.holds(you.id) || this.calls.some((c) => c.to === you.id || (c.by === you.id && c.to !== me.id))) return 'cageTaken';
    if (you.kind === 'regular') return 'cageSteps';
    if (you.hot || !g.controlled || g.floor > 0) return 'cageHot';
    if (you.fresh) return 'cageFresh';
    if (this.noes.some((o) => o.by === me.id && o.to === you.id && o.n >= RING.noes)) return 'cageQuiet';
    if (this.alone.includes(you.id)) {
      this.#no(me, you);
      return 'cageAlone';
    }
    return this.list.length >= RING.most ? 'cageFull' : '';
  }

  #answer(me, yes) {
    const c = this.calls.find((o) => o.to === me.id);
    if (c === undefined) return this.host.say(me.id, 'cageNone', {});
    this.calls = this.calls.filter((o) => o !== c);
    this.host.stir(me.id);
    if (yes) this.#agreed(c);
    else this.#refused(c, 'cageNo');
  }

  // A bot says yes or no as anybody could work out who knows it.
  #thinks(c) {
    const me = this.host.person(c.to);
    const by = this.host.person(c.by);
    let why = '';
    if (me.busy || me.hot || me.kind === 'trouble') why = 'cageBusy';
    else if (by.word < me.word - RING.far) why = 'cageNever';
    else if (c.kind === KEEPS && (me.level < 2 || Math.abs(by.word - me.word) > RING.close)) why = 'cageNotKeeps';
    else if (this.#share(whoIs(me), whoIs(by)) <= 0) why = 'cageEnough';
    this.calls = this.calls.filter((o) => o !== c);
    if (why === '') this.#agreed(c);
    else this.#refused(c, why);
  }

  #refused(c, why) {
    const { host } = this;
    const by = host.person(c.by);
    const to = host.person(c.to);
    host.stir(c.to);
    if (by === null || to === null) return;
    this.#no(by, to);
    host.say(c.by, why, { who: to.name });
  }

  // Whoever holds the Cage and does not want to know loses it bit by bit, unless it was somebody who would not have had a chance.
  #no(by, to) {
    this.#noted(by.id, to.id);
    if (this.champ.who === whoIs(to) && by.word >= to.word - RING.below) this.#fade();
  }

  #noted(by, to) {
    const o = this.noes.find((n) => n.by === by && n.to === to);
    if (o === undefined) this.noes.push({ by, to, n: 1, t: this.clock });
    else {
      o.n++;
      o.t = this.clock;
    }
  }

  // Both want it. They have a minute to get here, and everybody knows.
  #agreed(c) {
    const { host } = this;
    const a = host.person(c.by);
    const b = host.person(c.to);
    if (a === null || b === null) return;
    if (a.body === null || b.body === null || a.hot || b.hot || this.list.length >= RING.most) {
      host.say(a.id, 'cageOff', { who: b.name });
      host.say(b.id, 'cageOff', { who: a.name });
      return;
    }
    this.open = this.open.filter((o) => o.id !== a.id && o.id !== b.id);
    // Nobody can have two at once.
    for (const o of this.calls.filter((x) => x.by === a.id || x.to === a.id || x.by === b.id || x.to === b.id)) {
      this.calls = this.calls.filter((x) => x !== o);
      host.stir(o.to);
      const to = host.person(o.to);
      if (o.by !== a.id && o.by !== b.id && to !== null) host.say(o.by, 'cageTaken', { who: to.name });
    }
    this.list.push({ a: a.id, b: b.id, kind: c.kind, left: RING.walk });
    [a, b].forEach((p, i) => {
      host.stir(p.id);
      if (p.bot) host.send(p.id, [DOORS[0][0] + i - 0.5, DOORS[0][1]], 0, RING.walk + RING.fight * 2);
    });
    host.say(-1, 'cageOn', { who: a.name, by: b.name, kind: c.kind, a: a.id, b: b.id });
    this.#news('called', a.id, b.id, c.kind, 0);
    this.#draws();
  }

  // Whoever lives here, is near and has nothing better to do comes and watches.
  #draws() {
    const { host } = this;
    const near = [];
    for (const f of host.sim.fighters) {
      const p = host.person(f.pid);
      if (p === null || p.kind !== 'resident' || p.body !== f || p.busy || p.hot || this.#wanted(p.id) || this.holds(p.id) || this.watching.includes(p.id)) continue;
      near.push({ id: p.id, d: Math.hypot(f.pelvis.x - CAGE.x1, f.pelvis.z - CAGE.z0) });
    }
    near.sort((a, b) => a.d - b.d || a.id - b.id);
    near.slice(0, SEATS.length).forEach((o, n) => {
      host.send(o.id, SEATS[n], -Math.PI / 2, RING.walk + RING.fight);
      this.watching.push(o.id);
    });
  }

  /** Nothing more to see: they go about their day again. */
  #scatter() {
    const { host } = this;
    if (this.list.length > 0) return;
    for (const id of this.watching) if (!this.#wanted(id) && !this.holds(id) && host.person(id) !== null) host.send(id, null, 0, 0);
    this.watching = [];
  }

  #stepUp(me, kind, who) {
    const { host } = this;
    if (this.#wanted(me.id) || this.holds(me.id)) return host.say(me.id, 'cageAlready', {});
    if (me.hot) return host.say(me.id, 'cageHot', {});
    if (!this.#here(me)) return host.say(me.id, 'cageGate', {});
    let want = -1;
    if (Number.isInteger(who) && who >= 0 && who < REGULARS.length) {
      const { name, wants } = REGULARS[who];
      if (kind === KEEPS) return host.say(me.id, 'cageRegular', {});
      if (!this.fence.includes(who)) return host.say(me.id, 'cageAway', { who: name });
      if (wants > me.word) return host.say(me.id, 'cageHeard', { who: name });
      want = who;
    }
    this.open = this.open.filter((o) => o.id !== me.id);
    this.open.push({ id: me.id, kind, want, t: this.clock, free: 0, stays: false });
    host.stir(me.id);
    host.say(me.id, 'cageUp', { kind });
    // One of the good ones has seen them, and lets them know what they think of it.
    const proud = this.fence.find((n) => n >= 0 && REGULARS[n].wants > me.word);
    if (kind !== KEEPS && want < 0 && proud !== undefined) host.say(me.id, 'cageHeard', { who: REGULARS[proud].name });
  }

  #leave(me) {
    const { host, bout } = this;
    const mine = this.calls.find((c) => c.by === me.id);
    const i = this.#side(me.id);
    if (i >= 0) {
      if (bout.phase === 'over') bout.sides[i].stays = false;
      else if (bout.phase === 'count') {
        this.#late(bout.sides[i], bout.sides[1 - i], bout.kind);
        this.#close();
      } else if (bout.kind === KEEPS) host.say(me.id, 'cageKeeps', {});
      else if (!bout.done) this.#decide(1 - i, true);
    } else if (this.calls.some((c) => c.to === me.id)) this.#answer(me, false);
    else if (mine !== undefined) {
      // Taking it back counts like a no: otherwise one could call the same person out all day long.
      this.calls = this.calls.filter((c) => c !== mine);
      this.#noted(mine.by, mine.to);
      const to = host.person(mine.to);
      host.stir(mine.to);
      host.say(me.id, 'cageBack', { who: to === null ? '' : to.name });
    } else if (this.#wanted(me.id)) {
      const e = this.list.find((o) => o.a === me.id || o.b === me.id);
      const other = host.person(e.a === me.id ? e.b : e.a);
      this.#strike(e);
      if (other !== null) this.#late(me, other, e.kind);
    } else if (this.open.some((o) => o.id === me.id)) this.#down(me.id, 'cageDown');
  }

  // ---------------------------------------------------------------- small questions

  /** The number of somebody's corner, or -1 if they are not in there. */
  #side(id) {
    return this.bout === null ? -1 : this.bout.sides.findIndex((s) => s.id === id && !s.gone);
  }

  /** Is their fight still to come? */
  #wanted(id) {
    return this.list.some((e) => e.a === id || e.b === id);
  }

  /** Are they at the Cage, alive? */
  #here(p) {
    if (p === null || p.body === null || p.body.floor > 0) return false;
    const { x, y, z } = p.body.pelvis;
    return y > -5 && within(x, z, RING.round);
  }

  /** Here, on their feet and in no other fight. */
  #fits(p) {
    return this.#here(p) && !p.hot && p.body.controlled;
  }

  #row(who) {
    if (this.champ.who === who) return this.champ.run;
    const r = this.rows.find((o) => o.who === who);
    return r === undefined ? 0 : r.n;
  }

  /** What another bout of these two would be worth: they may have met lately. */
  #share(a, b) {
    const n = this.met.filter((m) => (m.a === a && m.b === b) || (m.a === b && m.b === a)).length;
    return RING.shares[Math.min(n, RING.shares.length - 1)];
  }

  /** How long somebody at the gate waits until something happens. */
  #patience(o) {
    return o.kind === KEEPS ? RING.waits : o.stays ? RING.stays : o.want >= 0 ? RING.asked : RING.alone;
  }

  /** And how long they have waited. For keeps one waits for somebody else, not for the Cage, so what others do in there does not count. */
  #waited(o) {
    return o.kind === KEEPS ? o.free : this.clock - o.t;
  }

  /** How many of the town stand round the Cage and watch. Whoever leans on the fence every evening pays nothing. */
  #fans() {
    let n = 0;
    for (const f of this.host.sim.fighters) {
      const { x, y, z } = f.pelvis;
      if (f.alive && f.floor <= 0 && y > -5 && within(x, z, RING.round) && this.#side(f.pid) < 0 && !this.guests.some((g) => g.id === f.pid)) n++;
    }
    return n;
  }

  #news(what, a, b, kind, ps) {
    this.host.emit({ k: 'cage', p: [MIDDLE[0], MIDDLE[1], MIDDLE[2]], what, a, b, kind, ps });
  }

  // ---------------------------------------------------------------- ten times a second

  #slowly(dt) {
    const { clock, host } = this;
    this.met = this.met.filter((m) => clock - m.t < RING.again);
    this.noes = this.noes.filter((o) => clock - o.t < RING.quiet);
    for (const c of [...this.calls]) this.#asked(c, dt);
    for (const e of [...this.list]) this.#coming(e, dt);
    this.#order();
    this.#next(dt);
    if (this.ticks % 60 === 0) this.#remembers();
    this.#lean();
    // On their way back to the fence, where nobody needs a body to lean on it.
    for (const g of [...this.guests]) if (g.till >= 0) this.#homeward(g);
  }

  /** Somebody has been called out and has not answered yet. */
  #asked(c, dt) {
    if (!this.calls.includes(c)) return; // something before it has settled that
    c.left -= dt;
    const to = this.host.person(c.to);
    if (to !== null && to.bot && c.left < RING.ask - RING.thinks) this.#thinks(c);
    else if (c.left <= 0) {
      this.calls = this.calls.filter((o) => o !== c);
      this.#refused(c, 'cageNo');
    }
  }

  /** Two are on their way. As long as both are here nobody is late, however long the Cage is busy. */
  #coming(e, dt) {
    const { host } = this;
    const a = host.person(e.a);
    const b = host.person(e.b);
    const here = [this.#here(a), this.#here(b)];
    if (here[0] && here[1]) {
      e.left = Math.max(e.left, RING.grace);
      return;
    }
    e.left -= dt;
    if (e.left > 0) return;
    this.#strike(e);
    if (here[0]) this.#late(b, a, e.kind);
    else if (here[1]) this.#late(a, b, e.kind);
    else {
      host.say(-1, 'cageNeither', { who: a.name, by: b.name });
      this.#news('late', a.id, b.id, e.kind, 0);
      for (const p of [a, b]) this.#broken(whoIs(p));
    }
  }

  /** Nobody else is in there during a bout, and the two do not get out. */
  #order() {
    const { host, bout } = this;
    if (bout === null) return;
    const [a, b] = bout.sides;
    for (const s of bout.sides) {
      if (s.gone) continue;
      s.f.team = -1; // their crew may have changed meanwhile
      keepIn(s.f);
    }
    for (const f of clearOut(host.sim, a.f.id, b.f.id, false)) host.say(f.pid, 'cageOut', {});
    sweep(host.sim, [a.f.id, b.f.id]);
    if (bout.phase === 'fight' && !bout.done) bout.ps = this.#purse();
  }

  /** Once a second: rows grow short with time, and whoever holds the Cage may have come back to town. */
  #remembers() {
    const { host, clock, champ, bout } = this;
    this.rows = this.rows.filter((r) => {
      if (clock - r.t < RING.fades) return true;
      r.t = clock;
      r.n--;
      return r.n > 0;
    });
    const fights = bout !== null && bout.sides.some((s) => whoIs(s) === champ.who);
    if (champ.n < 0 && clock - champ.at >= RING.fades && !fights) this.#fade();
    if (this.champ.id >= 0) return;
    for (const f of host.sim.fighters) {
      const p = host.person(f.pid);
      if (p !== null && whoIs(p) === this.champ.who) this.champ.id = p.id;
    }
  }

  /** Who leans on the fence. Whoever is in there leaves a gap. */
  #lean() {
    this.fence = onShift(this.clock, this.champ.n).map((n) => (this.guests.some((g) => g.n === n) ? -1 : n));
  }

  /** A regular on the way back to the fence: out of the gate first, then along it. Whoever is there needs no body any more. */
  #homeward(g) {
    const { host } = this;
    const p = host.person(g.id);
    if (p === null || p.body === null || this.clock > g.till) {
      host.exit(g.id);
      return;
    }
    const { x, z } = p.body.pelvis;
    const [tx, tz] = this.#placeOf(g.n);
    if (g.out && Math.hypot(x - tx, z - tz) < 0.8) host.exit(g.id);
    else if (!g.out && z < CAGE.z0 - 0.2) {
      g.out = true;
      host.send(g.id, [tx, tz], 0, RING.home);
    }
  }

  /** Where a regular leans on the fence. Whoever's evening is over goes a step further. */
  #placeOf(n) {
    const i = onShift(this.clock, this.champ.n).indexOf(n);
    return i < 0 ? [FENCE[2][0] - 1.6, FENCE[2][2]] : [FENCE[i][0], FENCE[i][2]];
  }

  /** The Cage is free: who is next? */
  #next(dt) {
    const { host, bout } = this;
    if (bout !== null && !bout.show) return;
    // Whoever has wandered off does not mean it.
    for (const o of [...this.open]) if (!this.#here(host.person(o.id))) this.#down(o.id, o.stays ? '' : 'cageDown');
    const there = this.open.filter((o) => this.#fits(host.person(o.id)));
    // Those who have called each other out go first, unless somebody at the gate has stood there for as long as a whole bout.
    const e = this.list.find((o) => this.#fits(host.person(o.a)) && this.#fits(host.person(o.b)));
    if (e !== undefined && !there.some((o) => this.clock - o.t > RING.fight)) {
      this.#called(e);
      return;
    }
    if (there.length > 0 && this.bout !== null) this.#close(); // the show is over, here comes somebody who means it
    // First come, first served, whatever kind of fight they are after.
    for (const o of there) if (this.#served(o, there, dt)) return;
    if (e !== undefined) this.#called(e);
    else this.#bored(there.length > 0 ? 0 : dt);
  }

  /** Two who have called each other out get their fight. */
  #called(e) {
    this.list = this.list.filter((o) => o !== e);
    this.#begin(e.a, e.b, e.kind, false);
  }

  /** Is there somebody for whoever waits at the gate? Whoever has stayed on, or else anybody who wants the same, and if nobody else does, one of the regulars. */
  #served(o, there, dt) {
    const { host } = this;
    const same = there.filter((x) => x !== o && x.kind === o.kind && x.want < 0 && o.want < 0);
    const other = same.find((x) => x.stays) ?? same[0];
    if (other !== undefined) {
      this.#begin(o.id, other.id, o.kind, false);
      return true;
    }
    o.free += dt;
    if (this.#waited(o) < this.#patience(o)) return false;
    if (o.kind === KEEPS) {
      this.#down(o.id, 'cageNobodyKeeps');
      return false;
    }
    const n = o.want >= 0 && this.fence.includes(o.want) ? o.want : this.#rival(host.person(o.id));
    const id = n < 0 ? -1 : host.enter(n, CAGE.corners[1]);
    if (id < 0) return false;
    this.guests.push({ id, n, till: -1, out: false });
    this.#begin(o.id, id, o.kind, false);
    return true;
  }

  // Which of those at the fence climbs in: somebody they have not just had, whoever holds the Cage rather than anybody else, and about as good as they are. -1 = nobody.
  #rival(me) {
    let best = -1;
    let least = 1e9;
    for (const n of this.fence) {
      if (n < 0 || REGULARS[n].wants > me.word) continue;
      const far = Math.abs(REGULARS[n].word - me.word) - (this.champ.n === n ? 200 : 0) + (1 - this.#share(whoIs(me), REGULARS[n].name)) * 1000;
      if (far < least) {
        least = far;
        best = n;
      }
    }
    return best;
  }

  // Nothing on, and somebody walks past: two of the regulars show how it is done.
  #bored(dt) {
    const { host } = this;
    this.idle = this.bout !== null || this.list.length > 0 || dt === 0 ? 0 : this.idle + dt;
    if (this.idle < RING.idle) return;
    this.idle = 0;
    const seen = host.sim.fighters.some((f) => {
      const { x, y, z } = f.pelvis;
      if (!f.alive || y < -5 || !within(x, z, RING.sees)) return false;
      const p = host.person(f.pid);
      return p !== null && !p.bot;
    });
    const three = this.fence.filter((n) => n >= 0);
    if (!seen || three.length < 3) return;
    const i = this.acts++ % 3;
    const ids = [];
    for (const n of [three[i], three[(i + 1) % 3]]) {
      const id = host.enter(n, CAGE.corners[ids.length]);
      if (id < 0) continue;
      ids.push(id);
      this.guests.push({ id, n, till: -1, out: false });
    }
    if (ids.length === 2) this.#begin(ids[0], ids[1], this.acts % 2 === 0 ? HANDS : STRAIGHT, true);
    else for (const id of ids) host.exit(id);
  }

  // ---------------------------------------------------------------- lists

  /** Off the list, and whoever was sent here may go about their day again. */
  #strike(e) {
    const { host } = this;
    this.list = this.list.filter((o) => o !== e);
    for (const id of [e.a, e.b]) {
      const p = host.person(id);
      host.stir(id);
      if (p !== null && p.bot) host.send(id, null, 0, 0);
    }
    if (this.bout === null) this.#scatter();
  }

  /** One of the two has left town. */
  #off(e, id) {
    const p = this.host.person(id);
    this.#strike(e);
    this.host.say(e.a === id ? e.b : e.a, 'cageOff', { who: p === null ? '' : p.name });
  }

  #down(id, why) {
    const { host } = this;
    this.open = this.open.filter((o) => o.id !== id);
    host.stir(id);
    if (why !== '') host.say(id, why, {});
  }

  /** Somebody has not come, or has gone before the whistle, and the town hears of it. The other one has not come for nothing. */
  #late(who, other, kind) {
    const { host } = this;
    host.say(-1, 'cageLate', { who: who.name, by: other.name });
    this.#news('late', who.id, other.id, kind, 0);
    if (this.champ.who === whoIs(who)) this.#crown(other, 1);
    this.#broken(whoIs(who));
    if (other.bot || kind === KEEPS) return;
    this.open = this.open.filter((o) => o.id !== other.id);
    this.open.push({ id: other.id, kind, want: -1, wait: 0, stays: false });
    host.stir(other.id);
    host.say(other.id, 'cageHere', { who: who.name });
  }

  // ---------------------------------------------------------------- rows, and who holds the Cage

  #broken(who) {
    this.rows = this.rows.filter((r) => r.who !== who);
  }

  /** The row of whoever holds the Cage gets shorter by one. With nothing left of it the best known of the regulars has it again. */
  #fade() {
    const { host, champ, clock } = this;
    champ.run--;
    champ.at = clock;
    if (champ.run <= 0) {
      this.champ = regularAs(FIRST.n, FIRST.run, clock);
      host.say(-1, 'cageFree', { who: champ.name, by: this.champ.name });
      this.#news('champ', -1, -1, STRAIGHT, 0);
    }
    host.crown(this.champ);
  }

  #crown(p, run) {
    const { host } = this;
    const r = p.bot ? REGULARS.findIndex((o) => o.name === p.name) : -1;
    this.champ = holder(p, r, run, this.clock);
    this.#broken(this.champ.who);
    host.say(-1, 'cageHolds', { who: p.name });
    this.#news('champ', p.id, -1, STRAIGHT, 0);
    host.crown(this.champ);
  }

  /** One more for the winner's row, if it was somebody worth beating, and nothing left of the loser's. Whoever beats the holder or has the longer row holds the Cage. */
  #counts(w, l) {
    const { host, champ, clock } = this;
    const me = whoIs(w);
    const good = l.word >= w.word - RING.below || l.word >= RING.always;
    const n = this.#row(me) + (good ? 1 : 0);
    this.#broken(me);
    this.#broken(whoIs(l));
    if (champ.who === me) {
      champ.run = n;
      champ.at = clock;
      host.crown(champ);
    } else if (champ.who === whoIs(l) || n > champ.run) this.#crown(w, Math.max(1, n));
    else if (n > 0) this.rows.push({ who: me, n, t: clock });
    const page = this.#page(w);
    if (page !== null) page.row = Math.max(page.row, n);
    if (good && n > 1) host.say(w.id, 'cageRow', { n });
  }

  /** The page about somebody in Pat's book, or null: she only writes down people. Whoever has not been here for longest makes room. */
  #page(p) {
    if (p.face <= 0) return null;
    let one = this.book.find((o) => o.face === p.face);
    if (one === undefined) one = { face: p.face, name: p.name, won: 0, lost: 0, row: 0, ps: 0 };
    one.name = p.name;
    this.book = this.book.filter((o) => o !== one);
    this.book.push(one);
    if (this.book.length > RING.book) this.book.shift();
    return one;
  }

  // ---------------------------------------------------------------- the bout

  /** Everybody else out, both into their corners, gates shut. */
  #begin(a, b, kind, show) {
    const { host } = this;
    const { sim } = host;
    if (this.bout !== null) this.#close();
    this.open = this.open.filter((o) => o.id !== a && o.id !== b);
    this.idle = 0;
    host.ready(a);
    host.ready(b);
    const sides = [a, b].map((id) => {
      const p = host.person(id);
      const g = this.guests.find((o) => o.id === id);
      return {
        id, face: p.face, name: p.name, hat: p.hat, skin: p.skin, color: p.color, word: p.word, bot: p.bot, n: g === undefined ? -1 : g.n, f: p.body, was: keep(p.body),
        gone: false, down: false, stays: true,
      };
    });
    for (const f of clearOut(sim, sides[0].f.id, sides[1].f.id, true)) host.say(f.pid, 'cageOut', {});
    sweep(sim, null);
    swing(this.gates, true);
    sides.forEach((s, i) => {
      fit(sim, s.f, kind, i);
      host.stir(s.id);
    });
    const crowd = show ? RING.crowd[0] : crowdFor((sides[0].word + sides[1].word) / 2, Math.max(this.#row(whoIs(sides[0])), this.#row(whoIs(sides[1]))));
    this.bout = { kind, show, sides, phase: 'count', until: this.clock + RING.count, done: false, won: -1, crowd, ps: 0 };
    this.bout.ps = this.#purse();
    this.#news('gates', a, b, kind, 0);
  }

  /** What there is to win as things are. */
  #purse() {
    const { sides, crowd, show } = this.bout;
    return show ? 0 : purseOf(crowd, this.#fans(), this.#share(whoIs(sides[0]), whoIs(sides[1])));
  }

  /** What becomes of the bout in this step. */
  #watch() {
    const { bout, clock } = this;
    const { sides } = bout;
    if (bout.phase === 'over') {
      if (clock >= bout.until) this.#close();
      return;
    }
    if (bout.phase === 'count') {
      if (clock < bout.until) return;
      bout.phase = 'fight';
      bout.until = clock + RING.fight;
      for (const s of sides) s.f.frozen = false;
      this.#news('whistle', sides[0].id, sides[1].id, bout.kind, 0);
      return;
    }
    if (!bout.done) {
      const down = sides.map((s) => s.down || !s.f.alive || s.f.floor > 0);
      if (down[0] && down[1]) this.#decide(-1, false);
      else if (down[0]) this.#decide(1, false);
      else if (down[1]) this.#decide(0, false);
      else if (clock >= bout.until) this.#decide(-1, false);
      return;
    }
    // For keeps: until the winner has said what becomes of the other one.
    const l = sides[1 - bout.won];
    if (l.gone || sides[bout.won].gone || !l.f.alive || l.f.floor <= 0) this.#ends();
  }

  /** Number i has won, -1 = nobody. quits: the other one has given up or left. */
  #decide(i, quits) {
    const { host, bout } = this;
    const { kind, sides, show } = bout;
    bout.done = true;
    bout.won = i;
    if (i >= 0 && !show) this.#pays(sides[i], sides[1 - i], quits);
    else if (!show) {
      bout.ps = 0;
      for (const s of sides) {
        this.#broken(whoIs(s));
        host.say(s.id, 'cageDraw', {});
      }
      // Whoever has the Cage has to win it, not only to keep it.
      if (sides.some((s) => whoIs(s) === this.champ.who) && this.champ.n < 0) this.#fade();
    }
    if (kind !== KEEPS || i < 0 || quits) this.#ends();
  }

  #pays(w, l, quits) {
    const { host, bout } = this;
    const share = this.#share(whoIs(w), whoIs(l));
    const ps = this.#purse();
    const rest = quits || !struck(w.f) ? 0 : Math.round(ps * RING.loser);
    bout.ps = ps;
    this.met.push({ a: whoIs(w), b: whoIs(l), t: this.clock });
    host.say(w.id, ps > 0 ? 'cageWon' : 'cageWonNothing', { who: l.name, ps });
    host.say(l.id, rest > 0 ? 'cageLost' : 'cageLostNothing', { who: w.name, ps: rest });
    // Whoever beats a regular tells it themselves.
    if (w.n < 0 && l.n < 0) host.say(-1, 'cageBeat', { who: w.name, by: l.name, a: w.id, b: l.id });
    for (const [s, got] of [[w, ps], [l, rest]]) {
      const page = this.#page(s);
      if (page === null) continue;
      if (s === w) page.won++;
      else page.lost++;
      page.ps += got;
      if (got > 0) host.purse(s.id, got);
    }
    // For keeps the town has heard of it already, as on the road.
    if (bout.kind !== KEEPS) host.beats(w.id, l.id, share);
    if (share > 0) this.#counts(w, l);
    host.crown(this.champ);
  }

  /** Decided, and nobody can do anybody any more harm. */
  #ends() {
    const { bout } = this;
    const { sides, kind } = bout;
    bout.phase = 'over';
    bout.until = this.clock + RING.over;
    for (const s of sides) {
      if (kind === KEEPS || s.gone) continue;
      patch(s.f);
      if (s.f.floor > 0 || !s.f.alive) raise(s.f, RING.down);
    }
    this.#news('over', sides[0].id, sides[1].id, kind, bout.ps);
  }

  /** The gates open. Whatever was put aside is theirs again, and the winner may stay on. */
  #close() {
    const { host, bout } = this;
    const { sim } = host;
    const { kind, sides, won, show } = bout;
    this.bout = null;
    swing(this.gates, false);
    sweep(sim, null);
    for (const s of sides) {
      if (s.gone) continue;
      const { f } = s;
      const p = host.person(s.id);
      f.frozen = false;
      if (p === null) continue;
      if (kind !== KEEPS || bout.phase === 'count') restore(sim, f, s.was, p.team);
      else f.team = p.team;
      host.square(s.id);
      host.stir(s.id);
    }
    if (won >= 0 && !show) {
      const w = sides[won];
      if (!w.bot && !w.gone && w.stays) {
        this.open.push({ id: w.id, kind, want: -1, t: this.clock, free: 0, stays: true });
        host.say(w.id, 'cageStay', {});
      }
    }
    // The regulars walk back to their place at the fence.
    for (const g of this.guests) {
      if (g.till >= 0 || !sides.some((s) => s.id === g.id)) continue;
      g.till = this.clock + RING.home;
      host.send(g.id, [DOORS[0][0], DOORS[0][1]], 0, RING.home);
    }
    if (!show) this.#scatter();
  }
}
