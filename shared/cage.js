// The Cage: the ball court at the Flats where people settle things, with Lollipop Pat to see that it is fair. One calls somebody out anywhere in town, or
// steps up at the gate and takes whoever comes. One bout at a time; the gates are shut, and nobody helps or hurts anybody over the fence.
//
// Streets hosts it (`this.cage`) and calls tick() after every step of the simulation. What the Cage has to know, and what it wants done, it asks of its host:
//   sim                       the simulation
//   person(id)                null or { id, bot, level, kind, name, hat, skin, color, face, word, team, body, hot: in a fight on the street, fresh: new in town, busy: at work }
//   enter(n, p, yaw)          regular number n climbs in at p: returns their id, or -1 if the town is full. exit(id): and out again
//   ready(id), square(id)     somebody is called into their corner, whatever they were at; and it is over, they may go on
//   won(a, b, share)          a has beaten b fairly, and it was not for keeps. share: how much of it counts, because the two keep meeting
//   purse(id, ps)             Ps from the gate. Returns how many they had room for
//   send(id, goal, yaw, secs) a bot walks there and waits
//   say(to, k, more), emit(e) a word to somebody or to everybody (-1), k is a key of SAYS; and something to see and hear
//   stir(id), crown(champ)    what tells(id) says has changed; and somebody else holds the Cage: see memory()
//
// Nothing in here depends on luck, and whatever a page sends can be nonsense or a lie: see hears().
//
// Hands only and straight: nobody dies and nothing is lost. What the two have in them and on them is put aside in the corner and given back afterwards, see
// keep() and restore(). For keeps: they start fit as well, and from then on it is the road: the winner finishes or lets go, and Streets sees to that.
import { box } from './box.js';
import { clamp } from './constants.js';
import { STAMINA } from './fighter.js';
import { NO_KIT } from './gear.js';
import { REGULARS, onShift } from './regulars.js';
import { CAGE } from './town.js';

/** The kinds of a bout: weapons and armour in Pat's bucket; with what one carries, until one is down; and as on the road. */
export const HANDS = 0;
export const STRAIGHT = 1;
export const KEEPS = 2;

/** Every number of the Cage, in seconds, metres and Ps. */
export const RING = {
  near: 6, ask: 15, thinks: 1.5, // calling out: from how near, how long to answer, and how long a bot thinks about it
  noes: 2, quiet: 300, // after so many times no one leaves somebody alone for so long
  walk: 60, most: 6, round: 4.2, // to get here; so many fights may wait; here is no further than this from the fence
  count: 3, fight: 120, over: 4,
  alone: 6, stays: 10, waits: 60, // at the gate: until a regular climbs in, the same after a win, and how long one waits for somebody who wants it for keeps
  down: 1.6, blood: 35, // so long the loser lies there, and gets up with so much
  again: 600, shares: [1, 0.6, 0], // what the first, second and third bout of the same two in so many seconds is worth
  below: 300, always: 1340, fades: 600, // a win counts against whoever is not further below than this, or at least that good; a row fades by one after so long without a bout
  crowd: [3, 12], known: [800, 1500], more: 5, head: 5, fan: 6, fans: 8, least: 15, top: 120, loser: 1 / 3, // the purse, see #crowd and #purse
  idle: 40, sees: 40, // with nothing on for so long and somebody so near, two of the regulars show how it is done
  far: 400, close: 250, // a bot does not fight somebody whose word is so far below theirs, and for keeps only somebody who is about as good
};

/** Whoever holds the Cage when the town is new. */
const FIRST = { n: 5, run: 3 };

/** Everything the Cage can say: `k` of what somebody is told, and how it goes in English. {kind} is one of KINDS. */
export const KINDS = ['hands only', 'a straight fight', 'for keeps'];
export const SAYS = {
  // why something did not work
  cageWhat: 'Pat did not get that.',
  cageNobody: 'There is nobody to call out.',
  cageFar: 'Too far away. Say it to their face.',
  cageHot: 'Not in the middle of another fight.',
  cageAlready: 'You have a fight already.',
  cageWait: 'Wait for the answer first.',
  cageTaken: '{who} has a fight already.',
  cageFresh: '{who} has only just arrived in town. Give them a minute.',
  cageAlone: '{who} wants to be left alone.',
  cageQuiet: '{who} has said no twice. Leave it for now.',
  cageFull: 'Six fights are waiting. Let Pat catch up.',
  cageNone: 'Nobody has asked you anything.',
  cageGate: 'Step up at the gate of the Cage.',
  cageKeeps: 'For keeps is for keeps. There is no way out.',
  cageRegular: 'The regulars do not fight for keeps.',
  cageAway: '{who} is not at the fence just now.',
  cageHeard: '{who}: "Come back when I have heard of you."',
  // for one person
  cageAsked: 'You have called out {who}: {kind}.',
  cageNo: '{who} said no.',
  cageBusy: '{who} has work to do.',
  cageNever: '{who} has never heard of you.',
  cageNotKeeps: '{who} would fight you, but not for keeps.',
  cageEnough: '{who} has had enough of you for today.',
  cageBack: 'You have taken it back.',
  cageOff: 'The fight with {who} is off.',
  cageHere: '{who} never came. Pat finds you somebody else.',
  cageUp: 'You have stepped up: {kind}. Stay near the gate.',
  cageDown: 'You are off the list.',
  cageNobodyKeeps: 'Nobody wants to fight for keeps tonight.',
  cageOut: 'Pat waves you out. The gates are shut.',
  cageWon: 'You beat {who}. {ps} Ps from the gate.',
  cageWonNothing: 'You beat {who}. Nobody pays to see that again.',
  cageLost: '{who} beat you. {ps} Ps for turning up.',
  cageDraw: 'Nobody won. Nobody gets anything.',
  cageStay: 'Winner stays on. Walk away if you have had enough.',
  cageRow: 'That is {n} in a row.',
  // what the whole town hears
  cageOn: '{who} and {by} settle it at the Cage: {kind}.',
  cageLate: '{who} bottled it. {by} was there.',
  cageNeither: '{who} and {by} both bottled it.',
  cageBeat: '{who} beat {by} at the Cage.',
  cageHolds: '{who} holds the Cage.',
  cageFree: 'Nobody holds the Cage any more.',
};

const MIDDLE = [(CAGE.x0 + CAGE.x1) / 2, 1.2, (CAGE.z0 + CAGE.z1) / 2];
const YAWS = [Math.PI / 2, -Math.PI / 2]; // from their corners they look at each other
/** Outside the two gates, and which way is out: [x, z, away from the fence]. */
const DOORS = [[CAGE.x1 - CAGE.gap / 2, CAGE.z0 - 1.5, -1], [CAGE.x0 + CAGE.gap / 2, CAGE.z1 + 1.5, 1]];

/** No further than m from the fence, or inside. */
const within = (x, z, m) => x > CAGE.x0 - m && x < CAGE.x1 + m && z > CAGE.z0 - m && z < CAGE.z1 + m;

// ------------------------------------------------------------------------------------------------
// The gates

const GATES = [
  box('fence', CAGE.x1 - CAGE.gap, CAGE.x1, 0, CAGE.high, CAGE.z0 - 0.05, CAGE.z0 + 0.05),
  box('fence', CAGE.x0, CAGE.x0 + CAGE.gap, 0, CAGE.high, CAGE.z1 - 0.05, CAGE.z1 + 0.05),
];
const BELOW = 40; // an open gate is so far under the street that nobody ever meets it

/** Hangs both gates into the ground of a simulation, open. They only ever go up and down, so its grid, which asks for x and z alone, stays as it is. */
export function hangGates(ground) {
  const gates = GATES.map((src) => {
    const [x, , z] = src.c;
    const b = { src, no: ground.boxes.length, tag: src.tag, m: null, c: [...src.c], h: src.h, q: [...src.q], ax: [1, 0, 0], ay: [0, 1, 0], az: [0, 0, 1], r: Math.hypot(src.h[0], src.h[1], src.h[2]) };
    ground.boxes.push(b);
    for (let i = -4; i <= 4; i++) {
      for (let k = -4; k <= 4; k++) {
        const list = ground.near(x + i, z + k, 0);
        if (!list.includes(b)) list.push(b);
      }
    }
    return b;
  });
  swing(gates, false);
  return gates;
}

export function swing(gates, shut) {
  for (const b of gates) b.c[1] = b.src.c[1] - (shut ? 0 : BELOW);
}

// ------------------------------------------------------------------------------------------------
// What somebody brings along, and gets back if it was not for keeps

function keep(f) {
  const { inj, carried } = f;
  const loose = [];
  f.parts.forEach((b, i) => {
    if (f.isOff(i)) loose.push({ i, p: [b.x, b.y, b.z], q: [b.qx, b.qy, b.qz, b.qw] });
  });
  return {
    blood: f.blood, stamina: f.stamina, bleed: f.bleed, hype: f.hype, foe: f.foe, backup: f.perks.backup,
    hurt: [...f.hurt], harm: inj.harm.map((h) => [...h]), wounds: inj.wounds, mended: inj.mended, gush: inj.gush,
    kit: [...f.kit], life: [...f.life], lost: [...f.lost], loose,
    own: carried === null ? null : { key: carried.w.key, ammo: carried.ammo, fuel: carried.fuel, care: carried.care },
  };
}

// In one piece again, and with nothing left of whatever they were doing. A weapon that is still in a lost fist stays on the ground.
function whole(sim, f) {
  for (const it of [...sim.items]) if (it.fist && it.fist.f === f) sim.unclutch(it);
  while (f.lost.length > 0) f.regrow();
  f.inj.heal();
  f.hurt.fill(0);
  f.numb.fill(0);
  f.bleed = 0;
  f.foe = null;
  f.act = null;
  f.next = null;
  f.step = null;
  f.job = null;
  f.guard = 0;
  f.charge = 0;
  f.duck = 0;
  f.aid = 0;
  f.stun = 0;
  f.flinch = 0;
  f.hyped = 0;
  f.protect = 0;
}

/** Into the corner: fit, rested, armour whole, and with what this kind of bout allows in their hands. */
function fit(sim, f, kind, p, yaw) {
  const { carried } = f;
  whole(sim, f);
  f.blood = 100;
  f.stamina = STAMINA.max;
  f.hype = 0;
  f.team = -1; // friends may want to know as well
  if (kind === HANDS) f.perks.backup = 0;
  f.dress(kind === HANDS ? NO_KIT : f.kit);
  f.away = false;
  if (kind === HANDS || carried === null) f.arm('fists');
  else f.arm(carried.w.key, null, null, carried.care);
  f.refresh();
  f.place(p, yaw);
  f.frozen = true;
}

/** Everything as it was before the first blow, only that they stand where they stand now. */
function restore(sim, f, was, team) {
  whole(sim, f);
  f.blood = was.blood;
  f.stamina = was.stamina;
  f.hype = was.hype;
  f.team = team;
  f.perks.backup = was.backup;
  f.dress(was.kit);
  f.life = [...was.life];
  // Whatever Pat had sewn on for the evening comes off again, and lies where it lay.
  for (const i of was.lost) f.sever(i);
  for (const { i, p, q } of was.loose) {
    const b = f.parts[i].setPose(p, q);
    b.vx = b.vy = b.vz = b.wx = b.wy = b.wz = 0;
    b.asleep = true;
  }
  const { inj } = f;
  inj.wounds = was.wounds;
  inj.mended = was.mended;
  inj.gush = was.gush;
  was.harm.forEach((h, k) => h.forEach((v, r) => {
    inj.harm[k][r] = v;
  }));
  was.hurt.forEach((v, i) => {
    f.hurt[i] = v;
  });
  f.bleed = was.bleed;
  f.foe = was.foe;
  // Their own weapon is in the coat again. If it is in the hand this moment, it goes there by itself.
  const { own } = was;
  const held = own !== null && f.weapon !== null && f.weapon.w.key === own.key;
  f.away = own !== null && !held;
  if (own === null) f.arm('fists');
  else f.arm(own.key, own.ammo, own.fuel, own.care);
  f.away = false;
  f.refresh();
  f.tuck();
}

/** Back on their feet after `t` seconds, however they went down. */
function raise(f, blood, t) {
  f.alive = true;
  f.dead = 0;
  f.spared = false;
  f.floor = 0;
  f.mercy = -1;
  f.begs = 0;
  f.blood = Math.max(f.blood, blood);
  f.rise = 0;
  f.limp = t;
  for (const b of f.parts) {
    b.wake();
    if (!f.isOff(b.part)) b.ghost = false;
  }
}

// ------------------------------------------------------------------------------------------------
// Who holds the Cage

const count = (n, most) => (Number.isInteger(n) && n >= 0 && n <= most ? n : 0);
/** By what the Cage knows somebody: a person by their face, everybody else by their name. */
const whoIs = (p) => (p.face > 0 ? p.face : p.name);

const regularAs = (n, run) => {
  const r = REGULARS[n];
  return { id: -1, who: r.name, face: 0, name: r.name, hat: r.hat, skin: r.skin, color: r.color, n, run, at: 0 };
};

/** Out of what the town remembers from the last time, which can be anything. */
function remembered(kept) {
  if (!kept || typeof kept !== 'object' || kept.v !== 1) return regularAs(FIRST.n, FIRST.run);
  const c = kept.champ;
  if (!c || typeof c !== 'object' || typeof c.name !== 'string' || c.name === '' || count(c.run, 999) === 0) return null;
  const n = REGULARS.findIndex((r) => r.name === c.name);
  const face = count(c.face, 2 ** 53);
  if (face === 0 && n >= 0) return regularAs(n, c.run);
  const name = c.name.slice(0, 24);
  return { id: -1, who: face > 0 ? face : name, face, name, hat: count(c.hat, 99), skin: count(c.skin, 99), color: count(c.color, 99), n: -1, run: c.run, at: 0 };
}

// ------------------------------------------------------------------------------------------------

export class Cage {
  /** kept: what the town remembers, see memory(); null = this town is new. */
  constructor(host, kept = null) {
    this.host = host;
    this.clock = 0;
    this.ticks = 0;
    this.calls = []; // [{ by, to, kind, left }]: two ids, and seconds to answer
    this.list = []; // [{ a, b, kind, left }]: two who have said yes, and seconds to get here
    this.open = []; // [{ id, kind, want, wait, stays }]: at the gate, for whoever comes. want: only that regular, -1 = anybody; stays: they have just won
    this.alone = []; // ids of those who do not want to be asked
    this.noes = []; // [{ by, to, n, t }]: who has been turned down by whom, how often, and when last
    this.met = []; // [{ a, b, t }]: who has fought whom in here, and when
    this.rows = []; // [{ who, n }]: wins one after the other
    this.bout = null; // see #begin
    this.guests = []; // regulars who are in there: [{ id, n }]
    this.fence = []; // numbers of those who stand outside
    this.idle = 0; // seconds since there was anything to see
    this.acts = 0; // how often the regulars have shown how it is done
    this.gates = hangGates(host.sim.ground);
    this.champ = remembered(kept);
  }

  /** What the town should remember. */
  memory() {
    const { champ } = this;
    return { v: 1, champ: champ === null ? null : { face: champ.face, name: champ.name, hat: champ.hat, skin: champ.skin, color: champ.color, run: champ.run } };
  }

  /** After every step of the simulation. */
  tick(dt) {
    this.clock += dt;
    if (this.bout !== null) this.#watch();
    if (this.ticks++ % 6 === 0) this.#slowly(dt * 6);
  }

  // ---------------------------------------------------------------- what the host asks

  /** Is this one of the two who are in there just now? */
  holds(id) {
    return this.#side(id) >= 0;
  }

  /** The body that somebody in there has to fight this moment, or -1. */
  foeOf(id) {
    const i = this.#side(id);
    return i < 0 || this.bout.phase !== 'fight' || this.bout.done ? -1 : this.bout.sides[1 - i].f.id;
  }

  /** The kind of bout that somebody is in, or -1. */
  kindOf(id) {
    return this.#side(id) < 0 ? -1 : this.bout.kind;
  }

  /** May these two not hurt each other? null: that is not for the Cage to say. */
  apart(a, b) {
    const { bout } = this;
    if (bout === null) return null;
    const i = this.#side(a);
    const j = this.#side(b);
    if (i < 0 && j < 0) return null;
    if (i < 0 || j < 0 || bout.phase !== 'fight') return true;
    return bout.done && i !== bout.won; // decided, and for keeps: from now on only the answer counts
  }

  /** Somebody has been floored. Is that a matter of the Cage alone, so that nobody lets anybody go or finishes them? */
  decides(id) {
    const { bout } = this;
    return bout !== null && bout.kind !== KEEPS && this.#side(id) >= 0;
  }

  /** What only this one has to know: who calls them out, and where they are wanted. */
  tells(id) {
    const { host } = this;
    const c = this.calls.find((o) => o.to === id);
    const by = c === undefined ? null : host.person(c.by);
    const e = this.list.find((o) => o.a === id || o.b === id);
    const other = e === undefined ? null : host.person(e.a === id ? e.b : e.a);
    return {
      call: by === null ? null : { by: by.id, name: by.name, kind: c.kind, left: Math.ceil(c.left) },
      wanted: other === null ? null : { with: other.id, name: other.name, kind: e.kind, left: Math.ceil(e.left) },
    };
  }

  /** What hangs over the gate for everybody to read. */
  shows() {
    const { host, bout, champ } = this;
    const nameOf = (id) => {
      const p = host.person(id);
      return p === null ? '' : p.name;
    };
    const side = (s) => ({ id: s.id, name: s.name, color: s.color, run: this.#row(s.who) });
    return {
      on: bout === null ? null : {
        a: side(bout.sides[0]), b: side(bout.sides[1]), kind: bout.kind, phase: bout.phase, left: Math.max(0, Math.ceil(bout.until - this.clock)), won: bout.won, crowd: bout.crowd, show: bout.show,
      },
      list: this.list.map((e) => ({ a: nameOf(e.a), b: nameOf(e.b), kind: e.kind })),
      open: this.open.map((o) => ({ id: o.id, name: nameOf(o.id), kind: o.kind, stays: o.stays })),
      champ: champ === null ? null : { id: champ.id, name: champ.name, run: champ.run, look: champ.hat, skin: champ.skin, color: champ.color },
      fence: [...this.fence],
      shut: bout !== null,
    };
  }

  /** Somebody has left town. Their body has gone with them. */
  parted(id) {
    const i = this.#side(id);
    for (const c of this.calls) if (c.by === id || c.to === id) this.host.stir(c.by === id ? c.to : c.by);
    this.calls = this.calls.filter((c) => c.by !== id && c.to !== id);
    for (const e of [...this.list]) if (e.a === id || e.b === id) this.#off(e, e.a === id ? e.b : e.a);
    this.open = this.open.filter((o) => o.id !== id);
    this.alone = this.alone.filter((o) => o !== id);
    this.noes = this.noes.filter((o) => o.by !== id && o.to !== id);
    this.guests = this.guests.filter((g) => g.id !== id);
    if (this.champ !== null && this.champ.id === id) this.champ.id = -1;
    if (i < 0) return;
    const { bout } = this;
    bout.sides[i].gone = true;
    // Before the whistle there is nothing to win.
    if (bout.phase === 'count') this.#close();
    else if (!bout.done) this.#decide(1 - i);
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
    if (g === null || !g.alive) return 'cageNobody';
    if (Math.hypot(g.pelvis.x - f.pelvis.x, g.pelvis.z - f.pelvis.z) > RING.near || Math.abs(g.pelvis.y - f.pelvis.y) > 2) return 'cageFar';
    if (you.hot || !g.controlled || g.floor > 0) return 'cageHot';
    if (this.#wanted(you.id) || this.holds(you.id) || this.calls.some((c) => c.to === you.id || (c.by === you.id && c.to !== me.id))) return 'cageTaken';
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
    if (me.busy || me.kind === 'trouble') why = 'cageBusy';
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
    const o = this.noes.find((n) => n.by === by.id && n.to === to.id);
    if (o === undefined) this.noes.push({ by: by.id, to: to.id, n: 1, t: this.clock });
    else {
      o.n++;
      o.t = this.clock;
    }
    if (this.champ !== null && this.champ.who === whoIs(to) && by.word >= to.word - RING.below) this.#fade();
  }

  // Both want it. They have a minute to get here, and everybody knows.
  #agreed(c) {
    const { host } = this;
    const a = host.person(c.by);
    const b = host.person(c.to);
    if (a === null || b === null || a.body === null || b.body === null || a.hot || b.hot || this.list.length >= RING.most) {
      if (a !== null && b !== null) {
        host.say(a.id, 'cageOff', { who: b.name });
        host.say(b.id, 'cageOff', { who: a.name });
      }
      return;
    }
    this.open = this.open.filter((o) => o.id !== a.id && o.id !== b.id);
    for (const o of [...this.calls]) {
      if (o.by !== a.id && o.to !== a.id && o.by !== b.id && o.to !== b.id) continue;
      this.calls = this.calls.filter((x) => x !== o);
      host.stir(o.to);
      const to = host.person(o.to);
      if (o.by !== a.id && o.by !== b.id && to !== null) host.say(o.by, 'cageTaken', { who: to.name });
    }
    this.list.push({ a: a.id, b: b.id, kind: c.kind, left: RING.walk });
    for (const p of [a, b]) {
      host.stir(p.id);
      if (p.bot) host.send(p.id, [DOORS[0][0], DOORS[0][1]], 0, RING.walk + RING.fight * 2);
    }
    host.say(-1, 'cageOn', { who: a.name, by: b.name, kind: c.kind });
    this.#news('called', a.id, b.id, c.kind);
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
    this.open.push({ id: me.id, kind, want, wait: 0, stays: false });
    host.say(me.id, 'cageUp', { kind });
    const proud = this.fence.find((n) => REGULARS[n].wants > me.word);
    if (kind !== KEEPS && want < 0 && proud !== undefined) host.say(me.id, 'cageHeard', { who: REGULARS[proud].name });
  }

  #leave(me) {
    const { host } = this;
    const mine = this.calls.find((c) => c.by === me.id);
    const i = this.#side(me.id);
    if (i >= 0) {
      const { bout } = this;
      if (bout.phase === 'count' && !bout.show) {
        this.#late(bout.sides[i], bout.sides[1 - i]);
        this.#close();
      } else if (bout.phase === 'fight' && bout.kind === KEEPS) host.say(me.id, 'cageKeeps', {});
      else if (bout.phase === 'fight') this.#decide(1 - i);
    } else if (this.calls.some((c) => c.to === me.id)) this.#answer(me, false);
    else if (mine !== undefined) {
      // Taking it back counts like a no: otherwise one could call the same person out all day long.
      this.calls = this.calls.filter((c) => c !== mine);
      this.#refused(mine, 'cageBack');
    } else if (this.#wanted(me.id)) {
      const e = this.list.find((o) => o.a === me.id || o.b === me.id);
      const other = host.person(e.a === me.id ? e.b : e.a);
      this.#strike(e);
      if (other !== null) this.#late(me, other);
    } else if (this.open.some((o) => o.id === me.id)) {
      this.open = this.open.filter((o) => o.id !== me.id);
      host.say(me.id, 'cageDown', {});
    }
  }
