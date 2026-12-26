// The streets: Camlock with everybody in it, hour after hour. No rounds, no winner: people come and go, shop, work, talk, paint
// walls and fight wherever two of them want to. A room hosts it instead of a Match and sees the same outside: seats with bodies
// and inputs, step() 60 times a second, `events`. What somebody wants comes in through ask(); what they are told goes out through `post`.
//
// Everything is decided in here and nothing in the page: where somebody stands, what they own, whether it is any of their business. The
// rules themselves are pure functions in trade.js (money, things, the bando), jobs.js, crews.js, word.js and wander.js; this file says who, where and when.
//
// Three promises, and where they are kept:
//   a life ends in exactly one place                     #finished
//   Ps and things only ever move from one to another     `books` writes down every Ps that is made or gone; test/street-chaos.test.js plays thousands of actions and counts
//   what somebody carries is what their save says        a weapon on the ground, or in somebody else's hand, is still theirs until they are finished: see #settled
//
// Nothing depends on luck. Whatever a page sends can be nonsense or a lie: see ask().
import { BTN, COLORS, DT, HATS, PART, PHASE } from './constants.js';
import { Bot } from './bots.js';
import { Cage } from './cage.js';
import { personOf } from './cast.js';
import { CREW_MOST, belongs, found, founderOf, roomFor, takeIn, walkOut, whyNotAsk, whyNotFound } from './crews.js';
import { noInput } from './fighter.js';
import { POINTS, again, countsFor, learned, meeting, stepsAt, takeHome } from './grind.js';
import { BEATS, DONER, JOG, ROUTES, TROLLEY, TROUBLE, WALL, cool, isSunk, newBag, newTrolley, newWalls, paint, payFor, shake, strangerAt, wallsOf } from './jobs.js';
import { FIRST, LIFE, THINGS, isAccident, letsGo, owns, perksOf, wear } from './life.js';
import { REGULARS, mannerOf } from './regulars.js';
import { HANDS } from './ring.js';
import { Sim } from './sim.js';
import { BANDOS, DOORS, PARTS_OF_TOWN, PLACES, ROOM, ROOMS, SUNK, WAYS, houseOf, partAt, zoneAt } from './town.js';
import {
  CARRY, FOOD, PAIR, STALLS, asks, buy, bury, doUp, empty, forget, gives, goodsAt, homeOf, kitOf, mend, newMarket, newStreet, put, sell, spareOf, stageOf, strip,
  take, tin, trade, weaponId, whyNotBuy, whyNotMend, whyNotPut, whyNotSell, whyNotTake, whyNotTrade, whyNotUp, workOut,
} from './trade.js';
import {
  LINES, LOCALS, NANS, PACE, RESIDENTS, SAYINGS, SMALL_TALK, answerTo, canWalk, cornersOf, dayOf, errandOf, likeOf, nansDay, onward, setOff, stickFor,
} from './wander.js';
import { PIECES, buyWear, firstOutfit, fitOutfit, outfitOf, packOutfit, rackOf, readOutfit, sellWear, whyNotBuyWear } from './wear.js';
import { FOX, LAST_LEGS, MARK, WORD, claim, dirtied, earnsStatue, foxGoesTo, hear, keeps, nameOf, newTown, stakes, walkOf, won } from './word.js';
import { WEAPON_LIST } from './weapons.js';

export const TOWN = {
  crowd: 8, // so many are about at a time, people and bots together
  sight: 45, // metres: whoever and whatever is further away than that is not told to a player at all
  most: 40, // and nobody of the Cage comes on top if there are that many
  chase: 10, // seconds after a blow in which nobody is safe anywhere, gets served or slips through a door
  fight: 20, // that long without a blow, and a fight is over
  others: 15, // if anybody else has hurt one of the two in that time, it was no fair fight
  tuck: 8, near: 14, // the weapon goes away by itself after so many seconds without an enemy with one in hand within so many metres
  shield: 3, // seconds in which nobody can hurt somebody who comes out of a door, unless they draw
  fresh: 3, rich: 150, // the first minutes in town nobody lays a hand on a newcomer, unless they draw first or carry more Ps than that
  blood: 35, grace: 10, // whoever has been let go gets up with so much, and for so long nobody can hurt them
  back: 5, // seconds until somebody who has been finished is at home again
  body: 9, bodies: 4, // how long a corpse lies there, and how many at most
  loose: 45, // seconds a weapon lies about before it is gone
  lesson: 240, // seconds with a fight in them that count as one night of One Life: see takeHome in grind.js
  hears: 30, lines: 5, span: 10, // metres one can be heard; so many lines in so many seconds
  talks: 4, thinks: 0.9, heel: 2.4, // residents answer whoever stands so near, after so many seconds; that near they stay to whom they follow
  beside: 3, asked: 15, // metres and seconds for asking somebody into a crew
  idle: 120, // whoever has not moved for so long gets nothing from the walls of their crew
  reach: 1.7, // metres to a bed, to the door of a room, to a bag on the ground
};
const SLOW = 6; // steps between two looks at everything that does not matter to a sixtieth of a second
const SECOND = 60;
const NEWS = 30; // steps between two words about the town
const ARRIVES = 7; // seconds between two arrivals at the station
const NAP = 300; // seconds until Nan, if somebody has been rude enough, is up and about again
const LATELY = 12; // faces a life remembers, as in grind.js
const TURN = 0.1; // how far to move the stick to look somewhere: see GAIT in gait.js

/**
 * Every short word that somebody can be told: `k` of a `tell` message. The sentences are in words.js.
 * no: why something did not work. one: news for one person, with what: see where it is said. all: what the whole town talks about.
 */
export const TOLD = {
  no: [
    'safe', 'fight', 'down', 'far', 'none', 'poor', 'own', 'slot', 'hands', 'pairs', 'top', 'most', 'graft', 'bench', 'weights', 'broken', 'full', 'fit', 'nothome', 'locked', 'busy', 'armed',
    'taken', 'yours', 'nocrew', 'crew', 'name', 'owner', 'mate', 'other', 'sofa', 'unheard', 'wait', 'hush', 'later',
    'guest', // on Roblox only: what is theirs has not come yet, see tools/roblox/place/camlock.luau
  ],
  one: [
    'bought', 'sold', 'mended', 'trained', 'done', 'slept', 'bag', 'paid', 'broke', 'beaten', 'gone', 'freed', 'mercy', 'took', 'over', 'theirs', 'learned', 'asked', 'joined', 'mates', 'nomore',
  ],
  all: ['called', 'fox', 'statue', 'trouble', 'dealt', 'wall'],
};

/** Counters out on the road: nobody can hurt or be hurt right beside them. */
const COUNTERS = PLACES.filter((p) => p.safe > 0 && zoneAt(p.p[0], p.p[1], p.p[2]) === 'road');
/** Where clothes hang there is a mirror. */
const MIRRORS = PLACES.filter((p) => rackOf(p.key).length > 0);
/** How far the stick may go for somebody who pushes a trolley. */
const PUSH = stickFor(JOG * TROLLEY.pace);
/** The fields of a `town` message. */
const BOARD = ['crews', 'walls', 'prices', 'van', 'trouble', 'sunk', 'bags', 'fox', 'statue', 'names', 'houses', 'people', 'cage'];
const PLACE = BOARD.filter((k) => k !== 'people');

/** What is counted for everybody, by the names that Match uses. */
const newStats = () => ({
  kills: 0, deaths: 0, limbs: 0, lost: 0, heads: 0, parries: 0, damage: 0, kicks: 0, falls: 0, doners: 0, shots: 0, throws: 0,
  streak: 0, spots: 0, counters: 0, shaves: 0, butts: 0, aids: 0, injuries: 0, beaten: 0, spared: 0, arms: {},
});

const far = (f, x, z) => Math.hypot(f.pelvis.x - x, f.pelvis.z - z);
const tenths = (v) => Math.round(v * 10) / 10;

/** Do two messages say the same? Lists are looked at by their keys as well: in Luau there is no telling them from anything else. */
function alike(a, b) {
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return a === b;
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((k) => alike(a[k], b[k]));
}

/** What stands on the door of a flat. 0 = there is none. */
const numberOf = (home) => (home < 0 ? 0 : BANDOS[houseOf(home)].n);

/** The ten numbers of an outfit, with one piece more on. */
function wearing(outfit, { id, color }) {
  const next = readOutfit(outfit);
  next[PIECES[id].slot] = { id, color };
  return packOutfit(next);
}

const OUT = [0, 0];

export class Streets {
  /**
   * town: what it remembers from the last time (newTown in word.js), changed in place; `kept` goes up when it has. crowd: people and bots
   * together, 0 = nobody lives here. trouble: does anybody come to make some? sim: another simulation, for tests. seats: as for join.
   */
  constructor({ town = null, crowd = TOWN.crowd, trouble = true, sim = null, seats = [] } = {}) {
    this.mode = 'streets';
    this.phase = PHASE.FIGHT;
    this.clock = 0;
    this.round = 1;
    this.map = 'town';
    this.next = 'town';
    this.version = 0; // goes up when somebody comes, goes, or looks different
    this.events = [];
    this.birds = [];
    this.stops = [];
    this.winner = null;
    this.awards = null;
    this.news = null;
    this.seats = [];
    this.post = []; // [{ to: an id, or -1 for everybody, msg }]: whoever hosts this sends it and empties it after every step
    this.town = town || newTown(newWalls());
    this.kept = 0;
    this.crowd = crowd;
    this.sim = sim || new Sim({ map: 'town', arms: 'fists', mercy: LIFE.floor, ease: LIFE.ease, tear: LIFE.tear });
    this.sim.peace = (a, b) => this.#apart(a, b);
    this.bodies = new Map(); // body id -> player id
    this.crews = []; // those of whom somebody is in town: [{ key, name, color, team, n: how many }]
    this.fights = []; // [{ a, b: ids, last: when a blow last counted, open: had both of them a weapon out, started: whose fault it is, or -1 }]
    this.market = newMarket();
    this.fetched = SUNK.map(() => -1); // when somebody last took each trolley out of the canal
    this.bags = []; // lying about: [{ id, p, job, until }]
    this.lastBag = 0;
    this.loose = []; // weapons on the ground: [{ id: of the item, from: whose, w }]
    this.lastItem = 0;
    this.fox = { id: -1, left: 0 }; // who has it; seconds until it finds somebody else
    this.trouble = trouble;
    this.stranger = { n: -1, id: -1 };
    this.cage = new Cage(this, this.town.cage); // the arena. What it asks of the streets is under "what the Cage wants done"
    this.#portrait(this.cage.champ);
    this.books = { made: {}, used: {} }; // Ps that have come into the world and gone out of it, by what for
    this.ticks = 0;
    this.nextIn = 0; // when the next resident comes
    this.lastOne = 0; // and who
    this.nanIn = 0; // from when on Nan may come
    this.turn = 0; // whose turn it is to get a Ps from the walls
    this.talked = 0;
    this.said = null; // the last word about the town
    for (const s of seats) this.join(s);
    this.#open();
  }

  // ---------------------------------------------------------------- who is here

  /**
   * bot: null or a level. save: see trade.js. face: a number for a person, 0 = a bot. who: { name, color, hat, skin }, looked at whenever it is needed.
   * kind: 'person', 'resident', 'nan', 'trouble' or 'regular' (one of the Cage). gear: { weapon, kit } of a bot: not worth anything here, and nobody gets it. at: where to begin.
   */
  join({ id, bot = null, save = null, face = 0, who = null, kind = 'person', gear = null, at = null }) {
    const seat = {
      id, team: -1, bot: null, level: bot ?? -1, kind, body: null, score: 0, stats: newStats(), save: save || newStreet(), face: bot === null ? face : 0,
      input: noInput(), hands: noInput(), // what they press, and what of it the streets let through: see #may
      who: who || { name: 'Londoner', color: 0, hat: 0, skin: 0 }, gear, looks: [], // looks: what their body has on; that of a dead one stays as it was
      home: bot === null ? this.#freeHome() : -1, // their flat, a number of ROOMS: see houseOf
      room: -1, // and of the one they are in
      zone: 'safe', safe: true, // what counts where they stand
      wait: -1, // seconds until they are back
      job: null, // a bag or a trolley, see jobs.js
      rest: null, // something that takes a while: { what: 'bed' or 'wall', t, secs, part }
      struck: -99, hurt: [], judges: [], // when they last gave or took a blow; who has hurt them lately: [{ id, t }]; who has the say when they are down
      fairly: -1, // who has beaten them last in a way that counts
      drew: false, quiet: 0, // have they drawn a weapon in town yet? how long nobody has been a danger
      book: null, tool: 0, hit: -9, // what the fight teaches them: { since, tally, won }, see #learn
      rows: [0, 0], // dodged and parried in this fight, one after the other
      knife: true, borrowed: null, // is there another knife in the coat? a weapon that is somebody else's: { from, w }
      heard: [], told: '', toldAt: -9, // when they said something lately; the last word they were told
      asked: null, // into a crew: { by, left }
      secs: 0, still: { x: 0, z: 0, t: 0 }, bored: 0, // seconds of this minute; how long they have been on one spot, and off the road
      fresh: true, dirty: true, // have they never been told about the town? has something of theirs changed?
      left: 0, // seconds until they are gone for good, if their line is dead: see goes
      done: false, day: [], errand: null, way: null, stay: 0, door: id, lost: 0, // for bots: see #live
      hush: 0, back: { line: -1, left: 0 }, boss: -1, // until they feel like talking; what they are about to answer; whom of their crew they follow
      helps: -1, prey: null, beat: [], corner: 0, part: '',
    };
    if (seat.save.outfit.length === 0) seat.save.outfit = packOutfit(bot === null ? firstOutfit(seat.who.hat) : outfitOf(seat.who.hat));
    if (bot !== null) {
      seat.bot = new Bot({ level: bot, seat, seed: id });
      seat.bot.foes = [];
      seat.bot.path = { mx: 0, mz: 0, yaw: 0 };
    }
    this.seats.push(seat);
    this.#made('came', seat.save.cash + seat.save.tin);
    this.#crewed();
    if (at === null) this.#spawn(seat, this.#platform(), -Math.PI / 2);
    else this.#spawn(seat, at, 0);
    this.version++;
    return seat;
  }

  /** Somebody goes home. In the middle of a fight that costs the Ps in their pocket, as if nobody had made up their mind. */
  leave(id) {
    const seat = this.seat(id);
    if (!seat) return;
    this.cage.parted(id); // as long as they are here to be beaten
    const { save, body } = seat;
    if (save.out > 0 && body !== null && body.alive) this.#gone(seat);
    this.#fall(seat, 0);
    // What has only just begun has taught them nothing yet.
    if (seat.book !== null && this.clock - seat.book.since > TOWN.lesson / 2) this.#lesson(seat);
    save.out = 0;
    if (seat.secs > 0) save.age++; // coming and going does not keep anybody new for ever
    this.#used('went', save.cash + save.tin);
    this.seats = this.seats.filter((s) => s !== seat);
    if (body !== null) {
      this.bodies.delete(body.id);
      this.sim.drop(body);
    }
    this.fights = this.fights.filter((o) => o.a !== id && o.b !== id);
    if (this.fox.id === id) this.fox = { id: -1, left: FOX.gone };
    if (this.stranger.id === id) this.stranger.id = -1;
    if (seat.kind === 'nan') this.nanIn = this.clock + NAP;
    if (seat.home >= 0) for (const o of this.seats) if (o.room === seat.home) this.#through(o, -1); // visitors see themselves out
    // Whoever has had to do without gets it.
    for (const o of this.seats) {
      if (o.bot !== null || o.home >= 0) continue;
      o.home = this.#freeHome();
      o.dirty = true;
    }
    this.#crewed();
    this.version++;
  }

  /**
   * Their line is dead, or they have had enough. In the middle of a fight the body stays a while and can still be finished: nobody gets out of one by pulling the
   * plug. Whoever hosts keeps their save until `seat` says that they have gone.
   */
  goes(id) {
    const seat = this.seat(id);
    if (seat === null) return;
    if (seat.save.out === 0) this.leave(id);
    else if (seat.left <= 0) seat.left = TOWN.fight;
  }

  /** They are back in time. */
  comes(id) {
    const seat = this.seat(id);
    if (seat === null) return;
    seat.left = 0;
    seat.fresh = true;
    seat.dirty = true;
  }

  seat(id) {
    return this.seats.find((s) => s.id === id) || null;
  }

  /** The seat a body belongs to, also long after it has died. */
  owner(body) {
    return this.seat(this.bodies.get(body));
  }

  #freeHome() {
    return ROOMS.findIndex((_, i) => !this.seats.some((s) => s.home === i));
  }

  /** The place in the station with the most room round it. */
  #platform() {
    let best = null;
    let most = -1;
    for (const p of this.sim.map.spawns) {
      let near = 99;
      for (const s of this.seats) if (s.body !== null && s.body.alive) near = Math.min(near, far(s.body, p[0], p[2]));
      if (near > most) {
        most = near;
        best = p;
      }
    }
    return [best[0], best[1], best[2]];
  }

  #spawn(seat, p, yaw) {
    const { save, gear } = seat;
    const f = this.sim.spawn({
      pid: seat.id, team: seat.team, p, yaw, weapon: gear === null ? WEAPON_LIST[save.life.weapon].key : gear.weapon, kit: gear === null ? kitOf(save) : [...gear.kit],
      perks: perksOf(save.life), away: true, walk: this.#walkOf(seat),
    });
    f.input = seat.hands;
    f.protect = TOWN.shield;
    seat.body = f;
    seat.looks = [...save.outfit];
    seat.wait = -1;
    seat.struck = -99;
    seat.hurt = [];
    seat.judges = [];
    this.bodies.set(f.id, seat.id);
    this.#where(seat);
    return f;
  }

  #walkOf(seat) {
    return seat.bot === null ? walkOf(seat.save.word) : seat.level;
  }

  // Into a room, or out of it (-1): they stand there from one moment to the next.
  #through(seat, room) {
    const f = seat.body;
    const b = BANDOS[houseOf(room >= 0 ? room : seat.room)];
    seat.room = room;
    seat.rest = null;
    seat.dirty = true;
    this.version++;
    if (f === null || !f.alive) return;
    if (room >= 0) f.place([ROOMS[room][0], ROOMS[room][1], ROOMS[room][2] - 1.5], 0);
    else {
      f.place([b.door[0] + Math.sin(b.yaw) * 0.5, b.door[1], b.door[2] + Math.cos(b.yaw) * 0.5], b.yaw);
      f.protect = Math.max(f.protect, TOWN.shield);
    }
    this.#where(seat);
  }

  // ---------------------------------------------------------------- one step

  step() {
    const { sim, seats } = this;
    this.clock += DT;
    this.ticks++;
    for (const seat of seats) this.#where(seat);
    seats.forEach((seat, i) => {
      if (seat.bot !== null && (this.ticks + i) % SLOW === 0) this.#live(seat);
    });
    for (const seat of seats) {
      if (seat.bot !== null) seat.bot.think(this);
      this.#may(seat);
      if (seat.body !== null) seat.tool = seat.body.w.id;
    }
    sim.step();
    for (const seat of seats) seat.hands.gestures.length = 0;
    if (sim.nextItem !== this.lastItem) this.#track();
    this.events = sim.events.splice(0);
    const { length } = this.events; // our own news come after these
    for (let i = 0; i < length; i++) this.#happened(this.events[i]);
    for (const seat of seats) this.#after(seat);
    this.cage.tick(DT);
    if (this.ticks % SLOW === 0) this.#slowly(SLOW * DT);
    if (this.ticks % SECOND === 0) this.#everySecond();
    for (const seat of seats) if (seat.done) this.leave(seat.id);
    if (this.ticks % NEWS === 0) this.#say();
    for (const seat of this.seats) if (seat.dirty) this.#mine(seat);
  }

  #where(seat) {
    const f = seat.body;
    if (f === null || !f.alive) return;
    const { x, y, z } = f.pelvis;
    seat.zone = zoneAt(x, y, z);
    seat.safe = seat.zone !== 'road' || COUNTERS.some((c) => Math.hypot(c.p[0] - x, c.p[2] - z) < c.safe);
  }

  /** Seconds since somebody last gave or took a blow. */
  #since(seat) {
    return this.clock - seat.struck;
  }

  #isNew(seat) {
    return seat.kind === 'person' && !seat.drew && seat.save.age < TOWN.fresh && seat.save.cash <= TOWN.rich;
  }

  #inBout(seat) {
    return this.cage.holds(seat.id);
  }

  /** May these two not hurt each other? The simulation asks before every blow. */
  #apart(a, b) {
    const s = this.owner(a.id);
    const o = this.owner(b.id);
    if (s === null || o === null) return false;
    const word = this.cage.apart(s.id, o.id);
    if (word !== null) return word;
    if (s.room >= 0 || o.room >= 0) return true;
    // A fight comes along wherever the two of them go: nobody hits somebody and is safe a step further on.
    const fight = this.#between(s, o);
    if (fight !== null && this.clock - fight.last < TOWN.chase) return false;
    return s.safe || o.safe || this.#isNew(s) || this.#isNew(o);
  }

  #between(s, o) {
    for (const f of this.fights) if ((f.a === s.id && f.b === o.id) || (f.a === o.id && f.b === s.id)) return f;
    return null;
  }

  // What somebody presses goes to their body, but for what the streets do not allow.
  #may(seat) {
    const { input, hands, body: f, job, rest } = seat;
    if (seat.left > 0) Object.assign(input, noInput());
    for (const k of ['mx', 'mz', 'buttons', 'target', 'yaw', 'ax', 'ay', 'guard']) hands[k] = input[k];
    for (const g of input.gestures) hands.gestures.push(g);
    input.gestures.length = 0;
    if (f === null || !f.alive) return;
    // In the Cage nobody puts anything away, and what is in Pat's bucket stays there.
    const kind = this.cage.kindOf(seat.id);
    if (kind >= 0 && (kind === HANDS || f.carried !== null)) hands.buttons &= ~BTN.DRAW;
    const draws = (hands.buttons & BTN.DRAW) !== 0;
    const wants = draws || hands.gestures.length > 0;
    if (rest !== null && (wants || Math.hypot(hands.mx, hands.mz) > 0.3 || f.act !== null || f.floor > 0 || !f.controlled)) {
      seat.rest = null;
      seat.dirty = true;
    }
    if (f.floor > 0) return this.#beaten(seat);
    if (seat.safe && this.#since(seat) > TOWN.chase && !this.#inBout(seat)) {
      // Here weapons stay in the coat, and one that is out is on its way back.
      if (f.away && wants) this.#tell(seat, 'safe');
      hands.gestures.length = 0;
      hands.buttons &= ~(BTN.BLOCK | BTN.HOLD);
      if (f.away) hands.buttons &= ~BTN.DRAW;
    } else if (draws && (f.last & BTN.DRAW) === 0 && !f.away && f.carried === null) this.#another(seat);
    if (job !== null && job.key === 'trolley') {
      const m = Math.hypot(hands.mx, hands.mz);
      if (m > PUSH) {
        hands.mx *= PUSH / m;
        hands.mz *= PUSH / m;
      }
      hands.buttons &= ~BTN.LEAP;
    }
  }

  // On the floor: whoever fought them lately and stands nearest has the say. Several against one can only let them go.
  #beaten(seat) {
    const f = seat.body;
    let near = 1e9;
    for (const id of seat.judges) {
      const j = this.seat(id);
      if (j === null || j.body === null || !j.body.alive || j.body.floor > 0) continue;
      const d = far(j.body, f.pelvis.x, f.pelvis.z);
      if (d < near) {
        near = d;
        f.mercy = j.body.id;
      }
    }
    if (seat.judges.length > 1) f.protect = 1;
  }

  // Both hands empty and X pressed: whatever else is in the coat. A kitchen knife only once in every fight.
  #another(seat) {
    const f = seat.body;
    if (!f.controlled || f.act !== null || f.hand === 0 || f.stun > 0 || f.rise < 1) return;
    const { life } = seat.save;
    const lost = (w) => this.loose.some((o) => o.from === seat.id && o.w === w) || this.seats.some((s) => s.borrowed !== null && s.borrowed.from === seat.id && s.borrowed.w === w);
    let w = -1;
    if (seat.gear === null) for (const n of [life.weapon, spareOf(life)]) if (w < 0 && n !== FIRST && !lost(n)) w = n;
    if (w < 0 && seat.knife) {
      w = FIRST;
      seat.knife = false;
    }
    if (w < 0) return;
    f.away = true;
    f.arm(WEAPON_LIST[w].key, null, null, w === FIRST ? 0 : life.care[weaponId(w)]);
    f.pull();
  }

  // Which weapons lie about, and whose they are.
  #track() {
    const { sim } = this;
    this.lastItem = sim.nextItem;
    for (const it of sim.items) {
      if (this.loose.some((o) => o.id === it.id)) continue;
      const seat = this.owner(it.fist ? it.fist.f.id : it.owner);
      if (seat === null) continue;
      // What they had only borrowed stays whose it was.
      const { borrowed } = seat;
      this.loose.push({ id: it.id, from: borrowed !== null && borrowed.w === it.w.id ? borrowed.from : seat.id, w: it.w.id });
    }
  }

  // Somebody has taken one of them. It is in their hand now, and that is all: see #settled.
  #grabbed(seat, w) {
    const i = this.loose.findIndex((o) => o.w === w && !this.sim.items.some((it) => it.id === o.id));
    if (i < 0) return;
    const o = this.loose[i];
    this.loose.splice(i, 1);
    seat.borrowed = o.from === seat.id ? null : { from: o.from, w };
  }

  // ---------------------------------------------------------------- what has happened

  #happened(e) {
    const { k } = e;
    const seat = this.owner(e.f);
    if (seat === null) return;
    const by = e.by === undefined || e.by < 0 || e.by === e.f ? null : this.owner(e.by);
    if (k === 'draw') return this.#drawn(seat);
    if (k === 'grab') return this.#grabbed(seat, e.w);
    if (k === 'gear') return this.#broke(seat, e);
    if (k === 'leap') {
      if (seat.job !== null) shake(seat.job, DONER.leap);
      return;
    }
    if (k === 'aid') seat.stats.aids++;
    else if (k === 'sever') {
      seat.stats.lost++;
      if (by !== null) by.stats[e.part === 0 ? 'heads' : 'limbs']++;
    } else if (k === 'beat') this.#floored(seat, by);
    else if (k === 'spare') this.#freed(seat, by);
    else if (k === 'die') {
      if (by === null || isAccident(e.how)) this.#fell(seat);
      else this.#finished(seat, by, e.w);
    }
    if (by === null) return;
    if (k === 'hit') this.#hit(seat, by, e);
    else if (k === 'injury') {
      if (!e.s) by.stats.injuries++;
    } else if (k === 'butt') {
      this.#crossed(seat, by, false);
      if (e.s < 2) by.stats.butts++;
    } else if (k === 'block' || k === 'parry' || k === 'counter' || k === 'shave') {
      this.#crossed(seat, by, false);
      if (k === 'counter') seat.stats.counters++;
      else if (k === 'shave') {
        seat.stats.shaves++;
        seat.rows[0] = Math.min(WORD.row, seat.rows[0] + 1);
      } else if (k === 'parry') {
        seat.stats.parries++;
        if (e.s) seat.stats.spots++;
        seat.rows[1] = Math.min(WORD.row, seat.rows[1] + 1);
      }
    }
    this.#learn(seat, by, e);
  }

  /** The two of them are fighting. out: was the weapon of the one who was struck still in the coat? */
  #crossed(seat, by, out) {
    const { clock } = this;
    let o = this.#between(seat, by);
    if (o === null) {
      o = { a: by.id, b: seat.id, last: clock, open: !out, started: out ? by.id : -1 };
      this.fights.push(o);
    }
    o.last = clock;
    for (const s of [seat, by]) {
      s.struck = clock;
      s.rest = null;
      if (s.save.out === 0 && !this.cage.sport(s.id)) {
        s.save.out = 1;
        s.dirty = true;
      }
      if (s.job !== null && s.job.key === 'trolley') this.#fall(s, 0);
    }
  }

  #hit(seat, by, e) {
    const { clock } = this;
    this.#crossed(seat, by, e.first === 1);
    by.stats.damage += e.dmg;
    if (e.kind === 'kick') by.stats.kicks++;
    seat.hurt = [...seat.hurt.filter((h) => h.id !== by.id && clock - h.t < TOWN.fight), { id: by.id, t: clock }];
    if (seat.job !== null) shake(seat.job, DONER.blow);
    // Two rows that are broken off: nothing may touch the Ghost, and no weapon gets past the Wall.
    seat.rows[0] = 0;
    seat.save.marks[MARK.ghost] = 0;
    if (e.kind === 'kick' || e.kind === 'butt') return;
    seat.rows[1] = 0;
    seat.save.marks[MARK.wall] = 0;
  }

  // Whoever draws means it: no hiding behind the door any more, and nobody treats them as a newcomer.
  #drawn(seat) {
    const f = seat.body;
    if (f === null || f.shelter) return; // it was drawn for them
    seat.drew = true;
    seat.quiet = 0;
    f.protect = 0;
    if (seat.job !== null && seat.job.key === 'trolley') this.#fall(seat, 0);
  }

  #broke(seat, e) {
    if (this.cage.sport(seat.id)) return; // Pat has another one
    const t = seat.gear === null ? THINGS.find((o) => o.slot === e.r && o.n === e.w) : undefined;
    if (!t || !owns(seat.save.life, t.id)) return;
    seat.save.broken |= 1 << t.id;
    seat.dirty = true;
    this.#tell(seat, 'broke', { thing: t.id });
  }

  // Something that a street name is given for. n: how much has been added to it.
  #record(seat, key, n) {
    if (seat.bot !== null || n <= 0) return;
    const i = MARK[key];
    const { marks } = seat.save;
    marks[i] = key === 'wheels' ? Math.max(marks[i], n) : marks[i] + n;
    const before = this.town.records[i].n;
    const news = claim(this.town.records, i, seat.who.name, seat.face, marks[i], n);
    if (this.town.records[i].n !== before) this.kept++;
    if (news) this.#shout('called', { i, who: seat.who.name });
  }

  // ---------------------------------------------------------------- beaten: let go or finished

  #rate(seat) {
    return seat.bot === null ? { word: seat.save.word, fair: seat.save.fair, bot: false } : { word: seat.kind === 'regular' ? seat.save.word : WORD.bots[seat.level], fair: 99, bot: true };
  }

  /** On the floor. by: whoever has the say now, null = nobody. */
  #floored(seat, by) {
    if (this.cage.decides(seat.id)) return;
    const { save } = seat;
    const { clock } = this;
    this.#fall(seat, DONER.floored);
    save.stats.beaten++;
    save.out = 2;
    dirtied(save);
    seat.asked = null;
    seat.fairly = -1;
    seat.dirty = true;
    this.version++;
    if (by === null) return;
    by.stats.beaten++;
    by.save.stats.floored++;
    seat.judges = [by.id, ...seat.hurt.filter((h) => h.id !== by.id && clock - h.t < TOWN.fight).map((h) => h.id)];
    this.#tell(seat, 'beaten', { who: by.who.name, id: by.id });
    // It was fair if both were ready for it and nobody else had a hand in it.
    const fight = this.#between(seat, by);
    const alone = (s, o) => !s.hurt.some((h) => h.id !== o.id && clock - h.t < TOWN.others);
    if (fight === null || !alone(seat, by) || !alone(by, seat)) return;
    // The fox does not care who began. Its person would only have to keep their hands in their pockets, and nobody could ever have it off them.
    if (this.fox.id === seat.id) this.#foxTo(by.id);
    if (fight.started === by.id) return; // out of the blue: nothing in it for them, and nobody thinks less of the other one
    this.#fairly(by, seat, again(by.save.life, seat.face));
  }

  /** A fair fight has been decided: what the town thinks of the two of them now. share: what it counts, because they keep meeting. */
  #fairly(by, seat, share) {
    if (by.book !== null) by.book.won = true;
    const { up, down } = stakes(this.#rate(by), this.#rate(seat), share);
    this.#fought(by, seat, share, up);
    this.#fought(seat, by, share, -down);
    if (by.bot !== null || up < WORD.least) return;
    seat.fairly = by.id;
    this.#won(by);
  }

  // One more fair fight that has been decided, for one of the two.
  #fought(seat, other, share, n) {
    if (seat.bot !== null) return;
    const { save } = seat;
    if (other.face !== 0) {
      save.life.met.push(other.face);
      if (save.life.met.length > LATELY) save.life.met.shift();
    }
    if (share === 1) save.fair++;
    hear(save, n);
    seat.dirty = true;
  }

  // A win that counts: trainers, and the names one gets for how one has won.
  #won(by) {
    const f = by.body;
    won(by.save);
    by.stats.streak = Math.max(by.stats.streak, by.save.run);
    this.#record(by, 'ghost', by.rows[0]);
    this.#record(by, 'wall', by.rows[1]);
    by.rows = [0, 0];
    if (f.isOff(PART.FORE_R)) this.#record(by, 'lefty', 1);
    if (f.weapon === null && this.cage.kindOf(by.id) !== HANDS) this.#record(by, 'hands', 1); // boxing is something else
    if (f.blood < LAST_LEGS) this.#record(by, 'lazarus', 1);
  }

  /** The fox has made up its mind. */
  #foxTo(id) {
    const seat = this.seat(id);
    this.fox = { id, left: 0 };
    if (seat === null) return;
    this.town.fox = seat.face;
    this.kept++;
    seat.still.t = 0;
    seat.bored = 0;
    this.#shout('fox', { who: seat.who.name, id });
  }

  /** The way back up: with little blood, but whole enough to walk home. */
  #up(seat) {
    const f = seat.body;
    f.alive = true;
    f.dead = 0;
    f.spared = false;
    f.floor = 0;
    f.mercy = -1;
    f.begs = 0;
    f.blood = TOWN.blood;
    this.#bound(f);
    f.foe = null;
    f.stun = 0;
    f.stamina = 60;
    f.rise = 0;
    f.limp = 0.5;
    f.protect = TOWN.grace;
    for (const b of f.parts) if (!f.isOff(b.part)) b.ghost = false;
    f.refresh();
    seat.hurt = [];
    seat.judges = [];
    seat.rows = [0, 0];
    seat.save.out = 1;
    seat.dirty = true;
    this.version++;
  }

  // Whatever was bleeding has stopped.
  #bound(f) {
    f.bleed = 0;
    for (let i = 0; i < 8 && f.inj.gush !== 0; i++) f.inj.bind(f.inj.next(0));
  }

  // Nobody has made up their mind, or there is nobody: they live, and somebody has been through their pockets meanwhile. Not at home, though.
  #gone(seat) {
    const ps = seat.room >= 0 ? 0 : empty(seat.save, null);
    this.#used('gone', ps);
    seat.dirty = true;
    this.#tell(seat, 'gone', { ps });
  }

  /** Let go: the Ps change hands, everything else stays where it is. by: null = time was up. */
  #freed(seat, by) {
    if (this.cage.decides(seat.id)) return;
    if (by === null) {
      this.#gone(seat);
      // Whoever has floored somebody with a price on their head gets that all the same.
      if (seat.kind === 'trouble' && seat.judges.length > 0) this.#dealtWith(seat, this.seat(seat.judges[0]));
    } else {
      const ps = empty(seat.save, by.save);
      by.stats.spared++;
      by.save.life.spared++;
      by.save.stats.freed++;
      if (seat.fairly === by.id) this.#record(by, 'gent', 1);
      by.dirty = true;
      this.#tell(seat, 'freed', { who: by.who.name, ps });
      this.#tell(by, 'mercy', { who: seat.who.name, ps });
      if (seat.kind === 'trouble') this.#dealtWith(seat, by);
    }
    this.#up(seat);
    if (seat.kind === 'trouble') this.#goHome(seat);
  }

  /** The one place where a life ends. */
  #finished(seat, by, w) {
    const { save } = seat;
    const got = strip(save, by.save, seat.who.name);
    this.#made('flogged', got.ps);
    // Whoever lives here puts it on at once. So it can be had back.
    if (by.bot !== null && got.garm !== null) this.#dresses(by, wearing(by.save.outfit, got.garm), by.save.wardrobe);
    const over = bury(save);
    save.out = 0;
    seat.stats.deaths++;
    by.stats.kills++;
    const { key } = WEAPON_LIST[w] || WEAPON_LIST[0];
    by.stats.arms[key] = (by.stats.arms[key] || 0) + 1;
    by.save.life.kills++;
    by.save.stats.ended++;
    by.save.marks[MARK.gent] = 0;
    by.dirty = true;
    this.#fall(seat, 0);
    this.#tell(by, 'took', { who: seat.who.name, cash: got.cash, got: got.got, flogged: got.flogged, pairs: got.pairs, garm: got.garm, ps: got.ps });
    this.#tell(seat, 'over', { who: by.who.name, w, nights: over.nights, wins: over.wins, kills: over.kills, spared: over.spared, lost: got.cash });
    if (seat.kind === 'trouble') this.#dealtWith(seat, by);
    this.#out(seat);
  }

  // Out of the world by accident, which should not be possible here. It costs the Ps, never the life.
  #fell(seat) {
    this.#gone(seat);
    this.#fall(seat, 0);
    seat.save.out = 0;
    seat.stats.deaths++;
    this.#out(seat);
  }

  #out(seat) {
    seat.wait = TOWN.back;
    seat.book = null;
    seat.borrowed = null;
    seat.rest = null;
    seat.room = -1;
    seat.rows = [0, 0];
    seat.dirty = true;
    this.version++;
  }

  #dealtWith(seat, by) {
    if (by === null || this.stranger.id !== seat.id) return;
    this.stranger.id = -1;
    by.save.stats.trouble++;
    this.#pay(by, strangerAt(this.stranger.n).pay, 'trouble');
    this.#shout('dealt', { who: seat.who.name, by: by.who.name });
  }

  // ---------------------------------------------------------------- after every step

  #after(seat) {
    const f = seat.body;
    if (f === null) return;
    if (!f.alive) {
      seat.wait -= DT;
      if (seat.wait > 0) return;
      if (seat.bot !== null || seat.left > 0) seat.done = true;
      else {
        this.#spawn(seat, this.#platform(), -Math.PI / 2);
        if (seat.home >= 0) this.#through(seat, seat.home);
        seat.knife = true;
        seat.dirty = true;
        this.version++;
      }
      return;
    }
    if (seat.left > 0) {
      seat.left -= DT;
      if (seat.left <= 0 || seat.save.out === 0) seat.done = true;
    }
    if (seat.job !== null && seat.job.key === 'doner') cool(seat.job, DT);
    const { rest } = seat;
    if (rest === null) return;
    rest.t += DT;
    if (rest.t >= rest.secs) this.#rested(seat);
  }

  // It is over. Everybody has their own things again, whatever lay on the ground or was in somebody else's hand, and what the fight has taught them is theirs.
  #settled(seat) {
    seat.save.out = 0;
    seat.save.stats.fights++;
    seat.judges = [];
    seat.rows = [0, 0];
    seat.knife = true;
    if (seat.borrowed !== null) {
      seat.borrowed = null;
      this.#tell(seat, 'theirs');
    }
    for (const it of [...this.sim.items]) {
      const i = this.loose.findIndex((o) => o.id === it.id);
      if (i < 0 || this.loose[i].from !== seat.id || it.flying) continue;
      this.loose.splice(i, 1);
      this.sim.discard(it);
    }
    this.#equip(seat);
    if (seat.book !== null && this.clock - seat.book.since >= TOWN.lesson) this.#lesson(seat);
  }

  /** What their save says they carry goes into the coat, and all of it is whole again. Only when nobody is fighting them. */
  #equip(seat) {
    const { save, gear, body: f } = seat;
    if (f === null || !f.alive) return;
    const { life } = save;
    f.perks = perksOf(life);
    f.dress(gear === null ? kitOf(save) : [...gear.kit]);
    f.arm(gear === null ? WEAPON_LIST[life.weapon].key : gear.weapon, null, null, gear === null ? f.perks.tool : 0);
    f.refresh();
    seat.dirty = true;
    this.version++;
  }

  /** What they have learned since the last time: Graft, and points with what they had in hand. */
  #lesson(seat) {
    const { book, save } = seat;
    seat.book = null;
    if (book === null || seat.bot !== null || book.tally.length === 0) return;
    const { graft, skill } = takeHome(save.life, book.tally, book.won);
    save.life.nights++;
    if (book.won) save.life.wins++;
    seat.dirty = true;
    this.#tell(seat, 'learned', { graft, skill });
  }

  // The same deeds and points as in One Life, see #learn in match.js: who has done what to whom.
  #learn(seat, by, e) {
    const { k } = e;
    if (k === 'hit') {
      this.#met(seat, by);
      const t = this.#met(by, seat);
      if (e.kind === 'kick' || e.kind === 'butt' || e.kind === 'fall') return;
      const glancing = e.dmg < POINTS.clean && e.kind !== 'shot' && e.kind !== 'saw';
      if (glancing || this.sim.time - by.hit < POINTS.apart) return;
      by.hit = this.sim.time;
      this.#practise(by, t, e.w, POINTS.hit);
    } else if (k === 'block') {
      this.#met(by, seat);
      const t = this.#met(seat, by);
      if (e.s) this.#practise(seat, t, seat.tool, POINTS.block);
    } else if (k === 'parry') {
      const t = this.#did(seat, by, 'parries');
      if (e.s) this.#did(seat, by, 'spots');
      this.#practise(seat, t, seat.tool, e.s ? POINTS.spot : POINTS.parry);
    } else if (k === 'counter') this.#practise(seat, this.#did(seat, by, 'counters'), seat.tool, POINTS.counter);
    else if (k === 'shave') this.#did(seat, by, 'shaves');
    else if (k === 'butt') {
      if (e.s < 2) this.#did(by, seat, 'butts');
    } else if (k === 'injury') {
      if (!e.s) this.#did(by, seat, 'injuries');
    } else if (k === 'sever') {
      if (e.part === 0) this.#did(by, seat, 'heads');
    } else if (k === 'spare') this.#did(by, seat, 'spared');
    else if (k === 'die' && !isAccident(e.how)) this.#did(by, seat, 'kills');
  }

  #met(seat, foe) {
    if (seat.book === null) seat.book = { since: this.clock, tally: [], won: false };
    let t = seat.book.tally.find((o) => o.id === foe.id);
    if (!t) {
      t = meeting(foe.id, foe.face, countsFor(seat.save.life, foe.save.life, foe.level) * again(seat.save.life, foe.face));
      seat.book.tally.push(t);
    }
    return t;
  }

  #did(seat, foe, what) {
    const t = this.#met(seat, foe);
    t.did[what] = (t.did[what] || 0) + 1;
    return t;
  }

  #practise(seat, t, w, points) {
    t.craft[w] += points;
    const f = seat.body;
    if (seat.bot !== null || f === null || !f.alive) return;
    const step = Math.floor(stepsAt(seat.save.life.skill[w] + learned(seat.book.tally)[w]));
    if (step <= f.perks.skill[w]) return;
    f.improve(w, step);
    this.events.push({ k: 'skill', p: f.middle(), f: f.id, w, n: step });
  }

  // ---------------------------------------------------------------- ten times a second

  #slowly(dt) {
    const { clock } = this;
    forget(this.market, dt);
    this.bags = this.bags.filter((b) => {
      if (b.job.key === 'doner') cool(b.job, dt);
      return b.until > clock;
    });
    this.fights = this.fights.filter((o) => clock - o.last <= TOWN.fight);
    for (const seat of this.seats) this.#calm(seat, dt);
  }

  // Somebody with the weapon in hand and nobody to use it on: into the coat with it, in a safe street as soon as the chase is over. And after a while the fight is over, too.
  #calm(seat, dt) {
    const f = seat.body;
    if (f === null || !f.alive || f.floor > 0 || this.#inBout(seat)) return;
    const since = this.#since(seat);
    const danger = !seat.safe && this.seats.some((o) => {
      const g = o.body;
      // Fists that have not struck for a while are none: somebody who has been let go may stand there with nothing in them for ever.
      const armed = g !== null && !g.away && (g.carried !== null || this.#since(o) < TOWN.tuck);
      return o !== seat && armed && g.alive && g.floor <= 0 && far(g, f.pelvis.x, f.pelvis.z) < TOWN.near && this.sim.enemies(f, g);
    });
    seat.quiet = danger ? 0 : seat.quiet + dt;
    if (!f.away && seat.kind !== 'trouble' && (seat.safe ? since > TOWN.chase : seat.quiet > TOWN.tuck)) f.tuck();
    if (seat.save.out > 0 && since > TOWN.fight && !danger && f.controlled && f.act === null && (f.away || seat.kind === 'trouble')) this.#settled(seat);
  }

  // ---------------------------------------------------------------- and once a second

  #everySecond() {
    const { sim } = this;
    for (const it of [...sim.items]) if (!it.flying && sim.time - it.born > TOWN.loose) sim.discard(it);
    this.loose = this.loose.filter((o) => sim.items.some((it) => it.id === o.id));
    this.#undertaker();
    for (const seat of this.seats) this.#older(seat);
    this.#foxes();
    if (this.crowd > 0) this.#company();
    if (this.trouble) this.#strangers();
    if (this.ticks % (SECOND * WALL.every) === 0) this.#walls();
  }

  // Corpses go after a while. Not as long as somebody is still looking at their own.
  #undertaker() {
    const { sim } = this;
    const dead = sim.fighters.filter((f) => !f.alive).sort((a, b) => b.dead - a.dead);
    dead.forEach((f, i) => {
      if (f.dead < TOWN.body && dead.length - i <= TOWN.bodies) return;
      const seat = this.owner(f.id);
      if (seat !== null && seat.body === f) return;
      sim.drop(f);
      this.bodies.delete(f.id);
    });
  }

  #older(seat) {
    const { save, asked } = seat;
    if (asked !== null) {
      asked.left--;
      if (asked.left <= 0) {
        seat.asked = null;
        seat.dirty = true;
      }
    }
    if (save.cash > CARRY.cash) {
      // Nobody has pockets that deep.
      this.#used('spilt', save.cash - CARRY.cash);
      save.cash = CARRY.cash;
      seat.dirty = true;
    }
    if (seat.bot !== null) return;
    const { still, body: f } = seat;
    if (f !== null && far(f, still.x, still.z) > 3) {
      still.x = f.pelvis.x;
      still.z = f.pelvis.z;
      still.t = 0;
    } else still.t++;
    seat.secs++;
    if (seat.secs < 60) return;
    seat.secs = 0;
    save.age++;
    seat.dirty = true;
    if (seat.body !== null) seat.body.walk = this.#walkOf(seat);
  }

  // The fox runs off when its person has left, and gets bored with somebody who never goes anywhere.
  #foxes() {
    const { fox } = this;
    const seat = this.seat(fox.id);
    const best = (list) => foxGoesTo(list.map((s) => ({ id: s.id, word: this.#rate(s).word })));
    if (seat === null) {
      fox.left--;
      if (fox.left <= 0 && this.seats.length > 0) this.#foxTo(best(this.seats.filter((s) => s.kind !== 'regular')));
      return;
    }
    const f = seat.body;
    if (seat.bot !== null || f === null) return;
    const { still } = seat;
    const road = !seat.safe && f.alive && f.floor <= 0;
    seat.bored = road ? 0 : seat.bored + 1;
    // Alone in town, or among friends only, there is nobody to show it to.
    const rivals = this.seats.filter((s) => s !== seat && s.kind !== 'regular' && (s.team < 0 || s.team !== seat.team));
    if (rivals.length === 0) return;
    if (road && still.t < FOX.still) {
      seat.save.fox++;
      this.#bronze(seat, keeps(this.town, seat.face, 1));
    }
    if (seat.bored > FOX.bored) this.#foxTo(best(rivals));
  }

  // On the plinth in the market. Once somebody stands there, only their seconds are added.
  #bronze(seat, secs) {
    const { town } = this;
    const { save, who } = seat;
    if (secs % 30 === 0) this.kept++;
    if (town.statue !== null && town.statue.face === seat.face) {
      town.statue.secs = secs;
      return;
    }
    if (!earnsStatue(town.statue, secs)) return;
    town.statue = { who: who.name, face: seat.face, secs, color: this.#colorOf(seat), hat: who.hat, skin: who.skin, w: save.life.weapon, kit: [...save.life.kit], outfit: [...save.outfit] };
    this.kept++;
    this.#shout('statue', { who: who.name });
  }

  // What the walls bring, one Ps after the other, to whoever of the crew is up and about and has room for it in the tin. Nobody gets rich in their sleep.
  #walls() {
    for (const c of this.crews) {
      const n = wallsOf(this.town.walls, c.key);
      const mates = this.seats.filter((s) => s.bot === null && s.team === c.team && s.still.t < TOWN.idle);
      for (let i = 0; i < n; i++) {
        this.turn++;
        for (let k = 0; k < mates.length; k++) {
          const seat = mates[(this.turn + k) % mates.length];
          if (seat.save.tin >= homeOf(seat.save, 'door')) continue;
          seat.save.tin++;
          seat.dirty = true;
          this.#made('murals', 1);
          break;
        }
      }
    }
  }

  // ---------------------------------------------------------------- crews

  /** Who is in which crew, after somebody has come, gone or changed sides. */
  #crewed() {
    const there = [];
    for (const seat of this.seats) {
      const { crew } = seat.save;
      if (crew === null) continue;
      const owner = this.seats.find((s) => s.bot === null && s.face === founderOf(crew.key));
      // Those who live here are in it as long as whoever has asked them is about.
      if (seat.bot === null ? !belongs(seat.save, seat.face, owner ? owner.save : null) : !owner || owner.save.crew === null || owner.save.crew.key !== crew.key) {
        seat.save.crew = null;
        seat.boss = -1;
        seat.helps = -1;
        seat.dirty = true;
        this.#tell(seat, 'nomore');
        continue;
      }
      let c = there.find((o) => o.key === crew.key);
      if (!c) {
        const old = this.crews.find((o) => o.key === crew.key);
        c = { key: crew.key, name: crew.name, color: crew.color, team: old ? old.team : 0, n: 0 };
        there.push(c);
      }
      c.n++;
    }
    // Everybody new gets the first number that is free. 0 and 1 are the two sides of another game.
    for (const c of there) {
      if (c.team > 0) continue;
      let team = 2;
      while (there.some((o) => o.team === team)) team++;
      c.team = team;
    }
    this.crews = there;
    for (const seat of this.seats) {
      const { crew } = seat.save;
      const c = crew === null ? undefined : there.find((o) => o.key === crew.key);
      const mates = c ? this.seats.filter((s) => s !== seat && s.team === c.team).length : 0;
      const team = !c || mates >= CREW_MOST ? -1 : c.team;
      if (team === seat.team) continue;
      seat.team = team;
      if (seat.body !== null) seat.body.team = team;
      this.version++;
    }
    // Nobody stays in a house where they have no business any more.
    for (const seat of this.seats) {
      if (seat.room < 0 || seat.room === seat.home) continue;
      const host = this.#hostOf(seat);
      if (host === null || seat.team < 0 || host.team !== seat.team) this.#through(seat, -1);
    }
  }

  #crewOf(seat) {
    return seat.team < 0 ? null : this.crews.find((c) => c.team === seat.team) || null;
  }

  /** Whose house somebody is in, or null. */
  #hostOf(seat) {
    return seat.room < 0 ? null : this.seats.find((s) => s.home === seat.room) || null;
  }

  #colorOf(seat) {
    const c = this.#crewOf(seat);
    return c === null ? seat.who.color : c.color;
  }

  /** The colour that somebody's crew wears: the host asks, because it paints them. null = their own. */
  colorOf(id) {
    const seat = this.seat(id);
    const c = seat === null ? null : this.#crewOf(seat);
    return c === null ? null : c.color;
  }

  // ---------------------------------------------------------------- those who live here

  // When the town opens everybody is out and about already. If the fox belonged to somebody the last time, it waits a while for them.
  #open() {
    if (this.crowd > 0) {
      const people = this.seats.filter((s) => s.bot === null).length;
      const n = Math.max(1, this.crowd - 1 - people);
      this.#moveIn(-1, 0);
      for (let i = 1; i < n; i++) this.#moveIn(this.lastOne++, i);
    }
    const { fox } = this.town;
    const owner = fox > 0 ? this.seats.find((s) => s.face === fox) : this.seats.find((s) => s.kind === 'nan');
    if (owner) this.fox.id = owner.id;
    else this.fox.left = FOX.gone * 3;
  }

  #freeId() {
    let id = 250;
    while (this.seats.some((s) => s.id === id)) id--;
    return id;
  }

  // n: number in RESIDENTS, -1 = Nan. out: 0 = they come from the station, more = they have been about for a while.
  #moveIn(n, out) {
    const { name, level, weapon, cash } = n < 0 ? { name: NANS, level: 3, weapon: 'umbrella', cash: 20 } : likeOf(n);
    const save = newStreet();
    save.cash = cash;
    save.clean = Math.min(4, 1 + level);
    const id = this.#freeId();
    const day = n < 0 ? nansDay() : dayOf(n, out);
    const first = errandOf(day[0] === 'run' ? 'doner 3' : day[0], id, n + 1);
    const person = personOf(name);
    const seat = this.join({
      id, bot: level, save, kind: n < 0 ? 'nan' : 'resident', who: { name, color: (n + 11) % COLORS.length, hat: person.hat, skin: person.skin }, gear: { weapon, kit: [0, 0, 0, 0] },
      at: out > 0 || (n < 0 && this.ticks === 0) ? [first.goal[0], 0.14, first.goal[1]] : null,
    });
    seat.day = day;
    seat.door = Math.max(0, n) * 5;
    seat.corner = Math.max(0, n);
    return seat;
  }

  // Enough people about? One comes, or one goes home a little earlier.
  #company() {
    const { clock } = this;
    const people = this.seats.filter((s) => s.bot === null).length;
    const living = this.seats.filter((s) => s.kind === 'resident' || s.kind === 'nan');
    const want = Math.max(0, this.crowd - 1 - people);
    if (living.length < want) {
      if (clock < this.nextIn) return;
      this.nextIn = clock + ARRIVES;
      if (clock >= this.nanIn && !living.some((s) => s.kind === 'nan')) {
        this.#moveIn(-1, 0);
        return;
      }
      for (let i = 0; i < RESIDENTS.length; i++) {
        const n = this.lastOne++ % RESIDENTS.length;
        if (this.seats.some((s) => s.who.name === RESIDENTS[n])) continue;
        this.#moveIn(n, 0);
        return;
      }
    } else if (living.length > want && !living.some((s) => s.day.length === 1 && s.day[0] === 'tube')) {
      const idle = living.filter((s) => s.job === null && s.save.out === 0 && s.id !== this.fox.id && !this.cage.needs(s.id));
      const seat = idle.findLast((s) => s.kind === 'resident' && s.save.crew === null) || idle.find((s) => s.kind === 'nan') || idle[0];
      if (seat) this.#goHome(seat);
    }
  }

  #goHome(seat) {
    if (seat.kind === 'trouble') seat.kind = 'resident';
    seat.prey = null;
    seat.boss = -1;
    seat.helps = -1;
    seat.day = ['tube'];
    seat.errand = null;
    seat.way = null;
  }

  // A new face from out of town, every three minutes. The old one has gone by then.
  #strangers() {
    const { stranger, clock } = this;
    const n = Math.floor(clock / TROUBLE.every);
    const late = clock - n * TROUBLE.every > TROUBLE.stays;
    const old = this.seat(stranger.id);
    if (old !== null && (n > stranger.n || late) && old.save.out === 0 && old.prey === null) {
      stranger.id = -1;
      this.#goHome(old);
    }
    if (n <= stranger.n || stranger.id >= 0 || late) return;
    const it = strangerAt(n);
    const beat = cornersOf(BEATS[it.beat]);
    // They turn up round the corner from everybody.
    let corner = 0;
    let most = -1;
    beat.forEach((c, i) => {
      let near = 99;
      for (const s of this.seats) if (s.body !== null) near = Math.min(near, far(s.body, WAYS.nodes[c][0], WAYS.nodes[c][1]));
      if (near > most) {
        most = near;
        corner = i;
      }
    });
    const [x, z] = WAYS.nodes[beat[corner]];
    const save = newStreet();
    save.cash = 0;
    save.clean = Math.min(4, 1 + it.level);
    const id = this.#freeId();
    const seat = this.join({
      id, bot: it.level, save, kind: 'trouble', who: { name: it.name, color: (n * 5 + 2) % COLORS.length, hat: HATS.findIndex((h) => h.key === it.look), skin: it.skin },
      gear: { weapon: it.weapon, kit: it.kit }, at: [x, 0.14, z],
    });
    seat.beat = beat;
    seat.corner = corner;
    seat.part = partAt(x, z).key;
    stranger.n = n;
    stranger.id = id;
    this.#shout('trouble', { who: it.name, part: seat.part, pay: it.pay });
  }

  /** What a bot is up to: whom to fight, or else where to walk. */
  #live(seat) {
    const { bot, body: f } = seat;
    if (f === null || !f.alive || f.floor > 0) return;
    const { path } = bot;
    path.mx = 0;
    path.mz = 0;
    if (this.#inBout(seat)) {
      // In there it is up to the whistle whom one fights, and when.
      const foe = this.cage.foeOf(seat.id);
      bot.foes = foe < 0 ? [] : [foe];
      path.yaw = f.yaw;
      if (foe >= 0 && f.carried === null && this.cage.kindOf(seat.id) !== HANDS) this.#another(seat);
      return;
    }
    bot.foes = this.seats.filter((o) => this.#mustFight(seat, o)).map((o) => o.body.id);
    if (seat.kind === 'trouble') this.#menace(seat);
    if (bot.foes.length > 0) {
      seat.way = null;
      if (f.away) f.pull();
      else if (f.carried === null) this.#another(seat);
      return;
    }
    if (seat.kind === 'trouble') {
      if (f.away) f.pull();
      if (seat.prey === null) this.#prowl(seat);
    } else if (this.#since(seat) > 3) {
      const sent = seat.errand !== null && seat.errand.what === 'sent';
      if (sent || seat.boss < 0 || !this.#follows(seat)) this.#errands(seat);
    }
    this.#answers(seat);
  }

  // At the heels of somebody of their crew, until they are told to leave it. In front of a door they wait.
  #follows(seat) {
    const { bot, body: f } = seat;
    const boss = this.seat(seat.boss);
    if (boss === null || boss.body === null || !boss.body.alive || seat.team < 0 || boss.team !== seat.team) {
      seat.boss = -1;
      seat.helps = -1;
      seat.way = null;
      return false;
    }
    const { x, z } = boss.body.pelvis;
    const d = far(f, x, z);
    bot.path.yaw = Math.atan2(x - f.pelvis.x, z - f.pelvis.z);
    if (boss.room >= 0 || d < TOWN.heel) {
      seat.way = null;
      return true;
    }
    // Whoever they follow does not stand still.
    if (seat.way !== null && Math.hypot(seat.way.goal[0] - x, seat.way.goal[1] - z) > 2) seat.way = null;
    const hurries = d > 6 || Math.hypot(boss.hands.mx, boss.hands.mz) > 0.8;
    this.#walks(seat, [x, z], hurries ? PACE.jog : PACE.stroll);
    return true;
  }

  // Somebody has said something to them.
  #answers(seat) {
    const { back } = seat;
    if (back.line < 0) return;
    back.left -= SLOW * DT;
    if (back.left > 0) return;
    this.#speak(seat, back.line);
    back.line = -1;
  }

  // They defend themselves against whoever has hurt them, and somebody of their crew who has asked for it, as long as that one is near and on their feet.
  #mustFight(seat, o) {
    if (o === seat || o.body === null || !o.body.alive || o.body.floor > 0) return false;
    const friend = seat.helps < 0 ? null : this.seat(seat.helps);
    const lately = (s) => {
      const fight = this.#between(s, o);
      return fight !== null && this.clock - fight.last < TOWN.chase;
    };
    if (!lately(seat) && (friend === null || friend === o || !lately(friend))) return false;
    return far(o.body, seat.body.pelvis.x, seat.body.pelvis.z) < TROUBLE.gives && this.sim.enemies(seat.body, o.body);
  }

  /** Does the one who belongs to this seat let v go who lies there beaten? A bot asks when it stands over them. */
  forgives(seat, v) {
    const o = this.owner(v.id);
    return seat.kind !== 'trouble' || o === null || letsGo(seat.level, o.save.life, v.begs);
  }

  // Whoever makes trouble goes for somebody with full pockets who comes near, always from the front, and says so first.
  #menace(seat) {
    const { bot, body: f, prey } = seat;
    const { x, z } = f.pelvis;
    const facing = (from, to) => {
      const dx = to.pelvis.x - from.pelvis.x;
      const dz = to.pelvis.z - from.pelvis.z;
      return dx * Math.sin(from.yaw) + dz * Math.cos(from.yaw) > -0.2 * Math.hypot(dx, dz);
    };
    if (prey !== null) {
      const o = this.seat(prey.id);
      const g = o === null ? null : o.body;
      if (g === null || !g.alive || g.floor > 0 || o.safe || this.#isNew(o) || far(g, x, z) > TROUBLE.gives) {
        seat.prey = null;
        return;
      }
      prey.left -= SLOW * DT;
      bot.path.yaw = Math.atan2(g.pelvis.x - x, g.pelvis.z - z);
      if (prey.left <= 0 && !bot.foes.includes(g.id)) bot.foes.push(g.id);
      return;
    }
    if (bot.foes.length > 0) return;
    for (const o of this.seats) {
      const g = o.body;
      if (o === seat || g === null || !g.alive || g.floor > 0 || g.protect > 0 || o.safe || o.save.cash < TROUBLE.carries || this.#isNew(o)) continue;
      if (far(g, x, z) > TROUBLE.sees || Math.abs(g.pelvis.y - f.pelvis.y) > 1.5 || !facing(f, g) || !facing(g, f)) continue;
      seat.prey = { id: o.id, left: TROUBLE.warns };
      this.#speak(seat, LINES.pockets);
      return;
    }
  }

  // Round and round, with the weapon in hand.
  #prowl(seat) {
    const { beat } = seat;
    if (!this.#walks(seat, WAYS.nodes[beat[seat.corner]], PACE.prowl)) return;
    seat.corner = (seat.corner + 1) % beat.length;
    seat.way = null;
  }

  /** One tenth of a second on the way to a place. True when they are there. */
  #walks(seat, goal, pace) {
    const { body: f } = seat;
    const { path } = seat.bot;
    const { x, z } = f.pelvis;
    const clear = (nx, nz, thin = false) => canWalk(this.sim.ground, f.pelvis, f.ground.y, nx, nz, thin);
    if (seat.way === null || seat.way.lost) {
      seat.lost = seat.way === null ? 0 : seat.lost + 1;
      seat.way = setOff(x, z, goal, clear);
      seat.way.keep = 0.15 + ((seat.id * 7) % 10) * 0.05;
      // Nobody knows how they got there. If nobody looks, they are somewhere else.
      if (seat.lost > 9 && !this.seats.some((o) => o.bot === null && o.body !== null && far(o.body, x, z) < 25)) seat.done = true;
    }
    if (onward(seat.way, x, z, SLOW * DT, OUT, this.#others(seat), clear)) return true;
    path.mx = OUT[0] * pace;
    path.mz = OUT[1] * pace;
    path.yaw = Math.atan2(OUT[0], OUT[1]);
    return false;
  }

  #others(seat) {
    const list = [];
    const { x, y, z } = seat.body.pelvis;
    for (const o of this.seats) if (o !== seat && o.body !== null && o.body.alive && Math.abs(o.body.pelvis.y - y) < 2 && far(o.body, x, z) < 2.5) list.push([o.body.pelvis.x, o.body.pelvis.z]);
    return list;
  }


  // One thing after the other: walk there, stand about, on to the next.
  #errands(seat) {
    const { bot, body: f } = seat;
    if (seat.errand === null) {
      if (seat.day.length === 0) seat.day = seat.kind === 'nan' ? nansDay() : ['tube'];
      // Nobody goes home while their crew is out.
      if (seat.day[0] === 'tube' && seat.save.crew !== null) seat.day = dayOf(++seat.corner);
      // Whoever is hurt eats first.
      if ((f.blood < 70 || f.lost.length > 0) && seat.day[0] !== 'doner 6') seat.day = ['doner 6', ...seat.day];
      const [text] = seat.day;
      let door = seat.door;
      if (text === 'paint 5') {
        door = this.town.walls.findIndex((w) => w.how === 'paint' && (w.by === null || w.by.key !== LOCALS.key));
        if (door < 0 || seat.save.crew !== null) {
          seat.day = seat.day.slice(1);
          return;
        }
      }
      // For a run: first the shop, then the door.
      seat.errand = errandOf(text === 'run' && seat.job === null ? 'doner 2' : text, seat.id, door);
      seat.stay = seat.errand.secs;
      seat.way = null;
    }
    const { errand } = seat;
    const running = seat.day[0] === 'run' && errand.what !== 'sent';
    if (!this.#walks(seat, errand.goal, running || errand.what === 'sent' ? PACE.jog : PACE.stroll)) return;
    bot.path.yaw = errand.yaw;
    // A stick moved this little only turns them round.
    bot.path.mx = Math.sin(errand.yaw) * TURN;
    bot.path.mz = Math.cos(errand.yaw) * TURN;
    seat.stay -= SLOW * DT;
    this.#smallTalk(seat);
    if (seat.stay > 0) return;
    seat.errand = null;
    if (errand.what === 'sent') return;
    if (running && seat.job === null) {
      seat.job = newBag(seat.door % DOORS.length);
      return;
    }
    if (running) {
      this.#deliver(seat);
      seat.door++;
    } else if (errand.what === 'tube') seat.done = true;
    else if (errand.what === 'paint') {
      const part = partAt(errand.goal[0], errand.goal[1]).key;
      if (!seat.safe) this.#painted(seat, part, LOCALS);
    } else if (seat.day[0] === 'doner 6') this.#feed(f, FOOD[0]);
    seat.day = seat.day.slice(1);
  }

  // Whoever stands beside somebody says something, once in a while.
  #smallTalk(seat) {
    seat.hush -= SLOW * DT;
    if (seat.hush > 0) return;
    const { x, z } = seat.body.pelvis;
    if (!this.seats.some((o) => o !== seat && o.body !== null && o.body.alive && o.room < 0 && far(o.body, x, z) < 3.2)) return;
    seat.hush = 17 + (seat.id % 9);
    this.#speak(seat, SMALL_TALK[(seat.id + this.talked++) % SMALL_TALK.length]);
  }

  // ---------------------------------------------------------------- what the Cage wants done, see cage.js

  /** What it has to know about somebody. */
  person(id) {
    const seat = this.seat(id);
    if (seat === null) return null;
    const { who, body, face, kind, level, team } = seat;
    return {
      id, bot: seat.bot !== null, level, kind, name: who.name, hat: who.hat, skin: who.skin, color: this.#colorOf(seat), face, word: this.#rate(seat).word, team,
      body: body !== null && body.alive ? body : null, hot: this.#since(seat) < TOWN.chase, fresh: this.#isNew(seat), busy: seat.job !== null || seat.rest !== null,
    };
  }

  /** One of the regulars climbs in. They have nothing on them but what they fight with. */
  enter(n, p) {
    if (this.seats.length >= TOWN.most) return -1;
    const { name, hat, skin, color, weapon, kit, rank, word } = REGULARS[n];
    const save = newStreet();
    save.word = word;
    save.cash = 0;
    save.clean = Math.min(4, 1 + rank);
    const seat = this.join({ id: this.#freeId(), bot: rank, save, kind: 'regular', who: { name, color, hat, skin }, gear: { weapon, kit }, at: p });
    seat.bot.level = mannerOf(n);
    return seat.id;
  }

  exit(id) {
    this.leave(id);
  }

  /** Somebody is called into their corner: whatever they were at is over, and everything they own is whole and in their coat. */
  ready(id) {
    const seat = this.seat(id);
    this.#gives(seat);
    seat.rest = null;
    if (seat.save.out > 0) this.#settled(seat);
    else this.#equip(seat);
    this.#forgotten(seat);
  }

  /** And it is over: nothing of it follows them out of the gate. */
  square(id) {
    const seat = this.seat(id);
    if (seat === null) return;
    const { bot, body: f, book, save } = seat;
    this.#forgotten(seat);
    if (bot !== null) {
      bot.foes = [];
      seat.errand = null;
      seat.way = null;
    }
    if (f === null || !f.alive) return;
    if (save.out > 0) this.#settled(seat);
    else {
      seat.knife = true;
      seat.borrowed = null;
      if (book !== null && this.clock - book.since >= TOWN.lesson) this.#lesson(seat);
    }
  }

  // Whatever has been between them and anybody else is over.
  #forgotten(seat) {
    this.fights = this.fights.filter((o) => o.a !== seat.id && o.b !== seat.id);
    seat.struck = -99;
    seat.hurt = [];
    seat.judges = [];
    seat.rows = [0, 0];
    seat.quiet = 0;
  }

  /** a has beaten b in there, where nothing is lost but a name and clean trainers. */
  beats(a, b, share) {
    const by = this.seat(a);
    const seat = this.seat(b);
    seat.save.stats.beaten++;
    by.save.stats.floored++;
    by.stats.beaten++;
    dirtied(seat.save);
    if (this.fox.id === seat.id && by.kind !== 'regular') this.#foxTo(by.id);
    this.#fairly(by, seat, Math.min(share, again(by.save.life, seat.face)));
    seat.dirty = true;
    this.version++;
  }

  purse(id, ps) {
    this.#earns(this.seat(id), ps, 'cage');
  }

  /** Tells a bot to walk somewhere and to wait there for so many seconds, whatever else they were up to. goal: [x, z], null = they may go on with their day. */
  send(id, goal, yaw, secs) {
    const seat = this.seat(id);
    if (seat === null || seat.bot === null) return;
    seat.errand = goal === null ? null : { what: 'sent', goal: [goal[0], goal[1]], secs, yaw };
    seat.stay = secs;
    seat.way = null;
  }

  /** A word to one of them, or to everybody (-1): k is a key of SAYS in ring.js. */
  say(to, k, more) {
    const seat = this.seat(to);
    if (to < 0) this.#shout(k, more);
    else if (seat !== null) this.#tell(seat, k, more);
  }

  emit(e) {
    this.events.push(e);
  }

  /** What tells(id) says about them has changed. */
  stir(id) {
    const seat = this.seat(id);
    if (seat !== null) seat.dirty = true;
  }

  /** Somebody holds the Cage, or has won once more. */
  crown(champ) {
    this.town.cage = this.cage.memory();
    this.kept++;
    this.#portrait(champ);
  }

  // Everybody who comes out of the station sees them on the wall.
  #portrait(champ) {
    const wall = this.town.walls.find((w) => w.how === 'cage');
    wall.by = { key: 0, name: null, color: champ.color, face: champ.face, who: champ.name, hat: champ.hat, skin: champ.skin };
  }

  // ---------------------------------------------------------------- what somebody wants

  /**
   * msg: { a: what they want, and with what }. Every number in it can be nonsense, every claim a lie, and it can come from the middle of a fight or twice at
   * once: whatever is not allowed changes nothing, and they are told why.
   */
  ask(id, msg) {
    const seat = this.seat(id);
    if (seat === null || seat.bot !== null || !msg || typeof msg !== 'object') return;
    const { a } = msg;
    if (a === 'line') return this.#talks(seat, msg);
    if (a === 'call' || a === 'answer' || a === 'step' || a === 'leave' || a === 'alone') return this.cage.hears(id, msg);
    if (a === 'join') return this.#joins(seat, msg);
    if (a === 'quit') return this.#quits(seat);
    const f = seat.body;
    if (f === null || !f.controlled || f.floor > 0) return this.#tell(seat, 'down');
    if (a === 'job' && (msg.key === null || msg.key === undefined)) return this.#gives(seat);
    // Nobody does business in the middle of a fight, and nobody gets away through a door.
    if (this.#since(seat) < TOWN.chase || this.#inBout(seat)) return this.#tell(seat, 'fight');
    if (a === 'use') this.#use(seat, msg.place);
    else if (a === 'job') this.#jobs(seat, msg);
    else if (a === 'crew') this.#founds(seat, msg);
    else if (a === 'ask') this.#invites(seat, msg.id);
    else if (a === 'dress') this.#changes(seat, msg.outfit);
    else if (a === 'put' || a === 'take' || a === 'tin' || a === 'up' || a === 'mend' || a === 'train' || a === 'buy' || a === 'sell' || a === 'eat' || a === 'trade' || a === 'wear') {
      // By the time somebody is served the fight is over, and nothing goes over the counter that is not theirs.
      if (!f.away) return this.#tell(seat, 'armed');
      if (seat.save.out > 0) this.#settled(seat);
      if (a === 'wear') {
        wear(seat.save.life, msg.kit, msg.weapon);
        this.#equip(seat);
      } else if (a === 'put' || a === 'take' || a === 'tin' || a === 'up') this.#atHome(seat, a, msg);
      else if (a === 'mend' || a === 'train') this.#careFor(seat, a, msg);
      else this.#business(seat, a, msg);
    }
  }

  /** Do they stand at this place? */
  #at(f, p) {
    return far(f, p.p[0], p.p[2]) <= p.r && Math.abs(f.pelvis.y - 0.92 - p.p[1]) < 1.2;
  }

  /** The counter in front of them that does this kind of thing, or null. */
  #counter(seat, kinds) {
    return seat.room >= 0 ? null : PLACES.find((p) => kinds.includes(p.kind) && this.#at(seat.body, p)) || null;
  }

  #business(seat, a, { thing, n, wear: garm, color, on }) {
    const { save } = seat;
    if ((a === 'buy' || a === 'sell') && garm !== undefined && garm !== null) return this.#garms(seat, a, garm, color, on);
    const place = this.#counter(seat, a === 'buy' ? ['arms', 'armour', 'boot'] : a === 'sell' ? ['sell'] : a === 'eat' ? ['food'] : ['trade']);
    if (place === null) return this.#tell(seat, 'far');
    if (a === 'eat') return this.#eats(seat, place, n);
    if (a === 'trade') {
      const i = STALLS.findIndex((s) => s.key === place.key);
      const why = whyNotTrade(save, this.market, i, n, this.clock);
      if (why !== '') return this.#tell(seat, why);
      const ps = trade(save, this.market, i, n, this.clock);
      if (ps > 0) this.#used('pairs', ps);
      else this.#made('pairs', -ps);
      seat.dirty = true;
      return;
    }
    if (a === 'buy') {
      const why = goodsAt(place.key, this.clock).includes(thing) ? whyNotBuy(save, thing) : 'none';
      if (why !== '') return this.#tell(seat, why);
      const ps = buy(save, thing);
      this.#used('shops', ps);
      const t = THINGS[thing];
      if (t.slot < 0) wear(save.life, save.life.kit, t.n); // whatever one has just bought one wants to try
      this.#tell(seat, 'bought', { thing, ps });
    } else {
      const why = whyNotSell(save, thing);
      if (why !== '') return this.#tell(seat, why);
      const ps = sell(save, thing);
      this.#made('sold', ps);
      this.#tell(seat, 'sold', { thing, ps });
    }
    this.#equip(seat);
  }

  // Clothes. What is bought hangs at home, unless they walk out in it (on). To sell something they have to come in it.
  #garms(seat, a, id, color, on) {
    const { save, body: f } = seat;
    if (a === 'buy') {
      if (!MIRRORS.some((p) => this.#at(f, p))) return this.#tell(seat, 'far');
      const why = MIRRORS.some((p) => this.#at(f, p) && rackOf(p.key).includes(id)) ? whyNotBuyWear(save, id, color) : 'none';
      if (why !== '') return this.#tell(seat, why);
      const ps = buyWear(save, id, color);
      this.#used('garms', ps);
      if (on === true) this.#dresses(seat, wearing(save.outfit, { id, color }), save.wardrobe);
      this.#tell(seat, 'bought', { wear: id, color, ps });
    } else {
      if (this.#counter(seat, ['sell']) === null) return this.#tell(seat, 'far');
      if (!readOutfit(save.outfit).some((o) => PIECES[o.id].way === id && o.color === color)) return this.#tell(seat, 'none');
      const ps = sellWear(save, id, color);
      if (ps === 0) return this.#tell(seat, 'none');
      this.#made('sold', ps);
      seat.looks = [...save.outfit];
      this.#tell(seat, 'sold', { wear: id, color, ps });
    }
    seat.dirty = true;
  }

  /** From now on they have this on, as far as it is among these pieces or free. */
  #dresses(seat, outfit, pieces) {
    seat.save.outfit = packOutfit(fitOutfit(outfit, pieces));
    seat.looks = [...seat.save.outfit];
    seat.dirty = true;
  }

  /**
   * At home whatever hangs there; at every mirror whatever is free. Out in the street they can only put a hood up or down: nobody saves a coat by taking it off when
   * somebody comes round the corner.
   */
  #changes(seat, outfit) {
    const { save } = seat;
    if (seat.room >= 0 && seat.room === seat.home) return this.#dresses(seat, outfit, save.wardrobe);
    const now = readOutfit(save.outfit);
    const on = now.map((o) => ({ id: PIECES[o.id].way, color: o.color }));
    const mirror = seat.room >= 0 || MIRRORS.some((p) => this.#at(seat.body, p));
    const next = readOutfit(outfit).map((o, i) => (mirror || PIECES[o.id].way === on[i].id ? o : now[i]));
    this.#dresses(seat, next, on);
  }

  #eats(seat, place, n) {
    const { save, body: f } = seat;
    const food = Number.isInteger(n) && n >= 0 && n < FOOD.length ? FOOD[n] : null;
    if (food === null || food.at !== place.key) return this.#tell(seat, 'none');
    if (f.blood > 96 && (!food.whole || (f.lost.length === 0 && f.inj.wounds === 0))) return this.#tell(seat, 'fit');
    if (save.cash < food.price) return this.#tell(seat, 'poor');
    save.cash -= food.price;
    this.#used('food', food.price);
    this.#feed(f, food);
    seat.stats.doners++;
    seat.dirty = true;
  }

  #feed(f, food) {
    f.blood = Math.min(100, f.blood + food.blood);
    f.bleed = 0;
    if (food.whole) {
      f.inj.heal();
      f.regrow();
      f.hurt.forEach((v, k) => {
        if (!f.isOff(k)) f.hurt[k] = Math.max(0, v - 0.5);
      });
    }
    f.refresh();
    this.sim.emit({ k: 'doner', p: f.middle(), f: f.id });
  }

  // The bench and the weights: whoever is in the room may use them.
  #careFor(seat, a, { thing, what }) {
    const { save } = seat;
    const host = this.#hostOf(seat);
    if (a === 'mend') {
      const bench = host === null ? 0 : homeOf(host.save, 'bench');
      if (host === null ? this.#counter(seat, ['care']) === null : bench === 0) return this.#tell(seat, host === null ? 'far' : 'bench');
      const why = whyNotMend(save, thing, bench);
      if (why !== '') return this.#tell(seat, why);
      const ps = mend(save, thing, bench);
      this.#used('mending', ps);
      this.#tell(seat, 'mended', { thing, ps });
      this.#equip(seat);
      return;
    }
    const less = host === null ? 0 : homeOf(host.save, 'weights');
    if (host === null ? this.#counter(seat, ['gym']) === null : less === 0) return this.#tell(seat, host === null ? 'far' : 'weights');
    const why = workOut(save.life, what, less);
    if (why !== '') return this.#tell(seat, why);
    this.#tell(seat, 'trained', { what });
    this.#equip(seat);
  }

  // Shelf, tin and whatever one can do up: only in one's own house.
  #atHome(seat, a, { thing, n, what }) {
    const { save } = seat;
    if (seat.room < 0 || seat.room !== seat.home) return this.#tell(seat, 'nothome');
    if (a === 'tin') {
      if (tin(save, n) === 0) return this.#tell(seat, Number.isInteger(n) && n > 0 && save.cash > 0 ? 'full' : 'none');
      seat.dirty = true;
      return;
    }
    if (a === 'up') {
      const why = whyNotUp(save, what);
      if (why !== '') return this.#tell(seat, why);
      this.#used('house', doUp(save, what));
      seat.dirty = true;
      this.version++;
      this.#tell(seat, 'done', { what });
      return;
    }
    const why = a === 'put' ? whyNotPut(save, thing) : whyNotTake(save, thing);
    if (why !== '') return this.#tell(seat, why);
    if (a === 'put') put(save, thing);
    else take(save, thing);
    if (thing === PAIR) seat.dirty = true;
    else this.#equip(seat);
  }

  // ---------------------------------------------------------------- Grab: whatever is in front of them

  /**
   * place: a key of PLACES (a front door, the rack), 'out' or 'bed' in a room, 'door' (somebody waits for a doner), 'sunk' (a trolley in the
   * canal), 'bag' (something on the ground), 'wall'. Left out: whatever is nearest.
   */
  #use(seat, place) {
    const what = typeof place === 'string' ? place : this.#within(seat);
    const f = seat.body;
    if (seat.room >= 0) {
      if (what === 'out' && this.#inRoom(seat, ROOM.door) < TOWN.reach) this.#through(seat, -1);
      else if (what === 'bed' && this.#inRoom(seat, ROOM.bed) < TOWN.reach + 0.4) this.#lies(seat);
      else this.#tell(seat, 'far');
    } else if (what === 'door') this.#deliver(seat);
    else if (what === 'sunk') this.#wade(seat);
    else if (what === 'bag') this.#pickUp(seat);
    else if (what === 'wall') this.#paints(seat);
    else {
      const p = PLACES.find((o) => o.key === what);
      if (!p || !this.#at(f, p)) this.#tell(seat, p ? 'far' : 'none');
      else if (p.kind === 'bando') this.#enters(seat, BANDOS.findIndex((b) => b.n === p.n));
      else if (p.kind === 'rack') this.#tip(seat);
      else if (p.kind === 'busk') this.#tell(seat, 'later');
    }
  }

  /** Metres to something in the room they are in. spot: from the middle of it, see ROOM. */
  #inRoom(seat, spot) {
    const [x, , z] = ROOMS[seat.room];
    return far(seat.body, x + spot[0], z + spot[2]);
  }

  /** What Grab means where they stand. */
  #within(seat) {
    const { body: f, job } = seat;
    if (seat.room >= 0) return this.#inRoom(seat, ROOM.bed) < this.#inRoom(seat, ROOM.door) ? 'bed' : 'out';
    if (job !== null && job.key === 'doner' && far(f, DOORS[job.n].p[0], DOORS[job.n].p[2]) < DONER.near) return 'door';
    if (job === null && this.bags.some((b) => far(f, b.p[0], b.p[2]) < TOWN.reach)) return 'bag';
    if (job === null && this.#sunkBy(f) >= 0) return 'sunk';
    const p = PLACES.find((o) => this.#at(f, o));
    if (p) return p.key;
    return PARTS_OF_TOWN.some((a) => a.wall.by === 'paint' && far(f, a.wall.stand[0], a.wall.stand[2]) < WALL.near) ? 'wall' : '';
  }

  /** Through the door of a house: to their own flat if it is in there, or to that of a mate. */
  #enters(seat, house) {
    const there = this.seats.filter((s) => s.home >= 0 && houseOf(s.home) === house);
    const host = there.find((s) => s === seat) || there.find((s) => seat.team >= 0 && s.team === seat.team);
    if (!host) this.#tell(seat, 'locked');
    else if (seat.job !== null) this.#tell(seat, 'busy');
    else if (!seat.body.away) this.#tell(seat, 'armed');
    else this.#through(seat, host.home);
  }

  #lies(seat) {
    const f = seat.body;
    if (f.blood > 99 && f.lost.length === 0 && f.inj.wounds === 0) return this.#tell(seat, 'fit');
    this.#bound(f); // nobody bleeds to death in their own bed
    seat.rest = { what: 'bed', t: 0, secs: homeOf(this.#hostOf(seat).save, 'bed'), part: '' };
    seat.dirty = true;
  }

  #rested(seat) {
    const { rest, body: f } = seat;
    seat.rest = null;
    seat.dirty = true;
    if (rest.what === 'wall') {
      const c = this.#crewOf(seat);
      if (c !== null) this.#painted(seat, rest.part, c);
      return;
    }
    // Slept it off, all of it.
    f.blood = 100;
    f.bleed = 0;
    f.inj.heal();
    while (f.lost.length > 0) f.regrow();
    f.hurt.fill(0);
    f.stamina = 100;
    if (seat.save.out > 0) this.#settled(seat);
    else this.#equip(seat);
    this.#tell(seat, 'slept');
  }

  // ---------------------------------------------------------------- work

  #jobs(seat, { key }) {
    if (key !== 'doner') return this.#tell(seat, 'none');
    if (seat.job !== null) return this.#tell(seat, 'busy');
    const place = this.#counter(seat, ['food']);
    if (place === null || place.key !== 'doner') return this.#tell(seat, 'far');
    // The next address is the next address: nobody shops around for a shorter way.
    seat.job = newBag(seat.save.stats.doners % DOORS.length);
    seat.job.own = true; // all the way from the shop: only then can it be the best run there ever was
    seat.dirty = true;
    this.#tell(seat, 'bag', { door: seat.job.n });
  }

  /** They have had enough of it. The shop has the bag back, a trolley stays where it is. */
  #gives(seat) {
    if (seat.job === null) return;
    if (seat.job.key === 'trolley') this.#fall(seat, 0);
    seat.job = null;
    seat.dirty = true;
  }

  /** The bag, or the trolley, lies on the ground, and whoever wants it can have it. much: how badly it has been shaken. */
  #fall(seat, much) {
    const { job, body: f } = seat;
    if (job === null) return;
    seat.job = null;
    seat.dirty = true;
    if (f === null) return;
    if (job.key === 'doner') shake(job, much);
    job.own = false;
    const { x, y, z } = f.pelvis;
    this.bags.push({ id: ++this.lastBag, p: [tenths(x), tenths(f.grounded ? f.ground.y : y - 0.9), tenths(z)], job, until: this.clock + (job.key === 'doner' ? DONER.lies : TROLLEY.lies) });
  }

  #pickUp(seat) {
    const f = seat.body;
    if (seat.job !== null) return this.#tell(seat, 'busy');
    let best = null;
    let near = TOWN.reach;
    for (const b of this.bags) {
      const d = far(f, b.p[0], b.p[2]);
      if (d > near || Math.abs(f.pelvis.y - 0.92 - b.p[1]) > 1.5) continue;
      near = d;
      best = b;
    }
    if (best === null) return this.#tell(seat, 'taken');
    if (best.job.key === 'trolley' && !f.away) return this.#tell(seat, 'armed');
    this.bags = this.bags.filter((b) => b !== best);
    seat.job = best.job;
    seat.dirty = true;
  }

  #deliver(seat) {
    const { job, save, body: f } = seat;
    if (job === null || job.key !== 'doner') return this.#tell(seat, 'none');
    const { p } = DOORS[job.n];
    if (far(f, p[0], p[2]) > DONER.near || Math.abs(f.pelvis.y - 0.92 - p[1]) > 1.2) return this.#tell(seat, 'far');
    seat.job = null;
    save.stats.doners++;
    this.#pay(seat, payFor(job), 'doners');
    if (job.own) this.#record(seat, 'wheels', Math.round((ROUTES[job.n].metres * 100) / job.secs));
  }

  #sunkBy(f) {
    if (f.pelvis.y > 0.2) return -1;
    return SUNK.findIndex(([x, z], k) => far(f, x, z) < TROLLEY.near && isSunk(k, this.fetched[k], this.clock));
  }

  #wade(seat) {
    const f = seat.body;
    if (seat.job !== null) return this.#tell(seat, 'busy');
    if (!f.away) return this.#tell(seat, 'armed');
    const k = this.#sunkBy(f);
    if (k < 0) return this.#tell(seat, 'taken');
    this.fetched[k] = this.clock;
    seat.job = newTrolley(k);
    seat.dirty = true;
  }

  #tip(seat) {
    const { job, save } = seat;
    if (job === null || job.key !== 'trolley') return this.#tell(seat, 'none');
    seat.job = null;
    save.stats.trolleys++;
    this.#pay(seat, payFor(job), 'trolleys');
    this.#record(seat, 'skipper', 1);
  }

  #paints(seat) {
    const f = seat.body;
    const c = this.#crewOf(seat);
    if (c === null) return this.#tell(seat, 'nocrew');
    if (seat.job !== null) return this.#tell(seat, 'busy');
    if (!f.away) return this.#tell(seat, 'armed');
    const part = PARTS_OF_TOWN.find((a) => a.wall.by === 'paint' && far(f, a.wall.stand[0], a.wall.stand[2]) < WALL.near);
    if (!part) return this.#tell(seat, 'far');
    const wall = this.town.walls.find((w) => w.key === part.key);
    if (wall.by !== null && wall.by.key === c.key) return this.#tell(seat, 'yours');
    seat.rest = { what: 'wall', t: 0, secs: WALL.secs, part: part.key };
    seat.dirty = true;
  }

  #painted(seat, part, { key, name, color }) {
    const { name: who, hat, skin } = seat.who;
    if (!paint(this.town.walls, part, { key, name: [name[0], name[1]], color, face: seat.face, who, hat, skin })) return;
    this.kept++;
    seat.save.stats.murals++;
    this.#shout('wall', { part, who, crew: [name[0], name[1]] });
  }

  /** Ps for work. Those who live here send theirs home at once: robbing neighbours is no trade. */
  #pay(seat, ps, why) {
    this.#earns(seat, ps, why);
    this.#tell(seat, 'paid', { ps, why });
  }

  #earns(seat, ps, why) {
    this.#made(why, ps);
    seat.save.stats.earned += ps;
    if (seat.bot !== null) seat.save.tin += ps;
    else seat.save.cash += ps;
    seat.dirty = true;
  }

  // ---------------------------------------------------------------- crews, from the inside

  #founds(seat, { name, color }) {
    const why = whyNotFound(seat.save, name, color, COLORS.length, [LOCALS.name, ...this.crews.map((c) => c.name)]);
    if (why !== '') return this.#tell(seat, why);
    found(seat.save, seat.face, seat.save.age * 60 + Math.floor(this.clock), name, color);
    seat.dirty = true;
    this.#crewed();
  }

  #here() {
    return this.seats.filter((s) => s.bot === null).map((s) => s.face);
  }

  #invites(seat, id) {
    const other = Number.isInteger(id) && id !== seat.id ? this.seat(id) : null;
    if (other === null || (other.bot !== null && other.kind !== 'resident') || other.body === null) return this.#tell(seat, 'none');
    if (seat.room !== other.room || far(seat.body, other.body.pelvis.x, other.body.pelvis.z) > TOWN.beside) return this.#tell(seat, 'far');
    const why = whyNotAsk(seat.save, other.save, other.face, this.#here());
    if (why !== '') return this.#tell(seat, why);
    if (other.bot !== null) return this.#enlists(seat, other);
    if (other.asked !== null) return this.#tell(seat, 'wait');
    other.asked = { by: seat.id, left: TOWN.asked };
    other.dirty = true;
    this.#tell(seat, 'asked', { who: other.who.name });
  }

  // Somebody who lives here joins whoever has at least as good a name as theirs, for as long as both are about. They sit on the sofa like everybody else.
  #enlists(seat, other) {
    const { crew } = seat.save;
    if (this.seats.filter((s) => s.team === seat.team).length >= roomFor(seat.save)) return this.#tell(seat, 'sofa');
    if (seat.save.word < WORD.bots[other.level]) return this.#tell(seat, 'unheard');
    other.save.crew = { key: crew.key, name: [crew.name[0], crew.name[1]], color: crew.color, own: false, with: [] };
    this.#crewed();
    this.#tell(seat, 'mates', { who: other.who.name });
    other.back = { line: LINES.safe, left: TOWN.thinks };
  }

  /** id: of whoever asked them. Anything else is a no. */
  #joins(seat, { id }) {
    const { asked } = seat;
    if (asked === null) return this.#tell(seat, 'none');
    seat.asked = null;
    seat.dirty = true;
    const boss = this.seat(asked.by);
    if (id !== asked.by || boss === null) return;
    if (seat.save.out > 0 || boss.save.out > 0) return this.#tell(seat, 'fight'); // nobody changes sides in the middle of it
    if (!takeIn(boss.save, seat.save, seat.face, this.#here())) return this.#tell(seat, 'sofa');
    boss.dirty = true;
    this.#crewed();
    // Those who live here get up for them.
    const crowded = this.seats.filter((s) => s.team === boss.team).length > roomFor(boss.save);
    const last = crowded ? this.seats.findLast((s) => s.bot !== null && s.team === boss.team) : null;
    if (last) {
      last.save.crew = null;
      this.#crewed();
    }
    this.#tell(seat, 'joined', { name: seat.save.crew.name });
    this.#tell(boss, 'mates', { who: seat.who.name });
  }

  #quits(seat) {
    const { crew } = seat.save;
    if (crew === null) return this.#tell(seat, 'nocrew');
    if (seat.save.out > 0) return this.#tell(seat, 'fight');
    const owner = this.seats.find((s) => s.bot === null && s.face === founderOf(crew.key));
    walkOut(seat.save, seat.face, owner ? owner.save : null);
    seat.dirty = true;
    if (owner) owner.dirty = true;
    this.#crewed();
  }

  // ---------------------------------------------------------------- talk

  #talks(seat, { i }) {
    const { clock } = this;
    if (!Number.isInteger(i) || i < 0 || i >= SAYINGS || seat.body === null) return;
    seat.heard = seat.heard.filter((t) => clock - t < TOWN.span);
    if (seat.heard.length >= TOWN.lines) return this.#tell(seat, 'hush');
    seat.heard.push(clock);
    this.#speak(seat, i);
    // Whoever lives here and stands in front of them says something back, and those of their crew do as they are told.
    const { x, z } = seat.body.pelvis;
    let next = null;
    let near = TOWN.talks;
    for (const o of this.seats) {
      if (o.bot === null || o.kind === 'trouble' || o.body === null || !o.body.controlled || o.body.floor > 0 || seat.room >= 0) continue;
      const d = far(o.body, x, z);
      const mate = seat.team >= 0 && o.team === seat.team;
      if (mate && d < TOWN.hears && (i === LINES.follow || i === LINES.help || i === LINES.leave)) {
        o.boss = i === LINES.leave ? -1 : seat.id;
        o.helps = i === LINES.help ? seat.id : -1;
        o.way = null;
      }
      if (d > near) continue;
      near = d;
      next = o;
    }
    if (next !== null) next.back = { line: answerTo(i, seat.team >= 0 && next.team === seat.team, next.body.blood < 60), left: TOWN.thinks };
  }

  // So far a voice carries, and not through the ceiling of a bando. Nothing of it is kept.
  #speak(seat, line) {
    const f = seat.body;
    if (f === null) return;
    const msg = { m: 'talk', id: seat.id, line };
    for (const o of this.seats) {
      if (o.bot === null && o.body !== null && o.room === seat.room && far(o.body, f.pelvis.x, f.pelvis.z) < TOWN.hears) this.post.push({ to: o.id, msg });
    }
  }

  // ---------------------------------------------------------------- what they are told

  /** A short word to one of them. The same twice within a second is once too often. */
  #tell(seat, k, more = {}) {
    if (seat.bot !== null) return;
    if (seat.told === k && this.clock - seat.toldAt < 1 && TOLD.no.includes(k)) return;
    seat.told = k;
    seat.toldAt = this.clock;
    this.post.push({ to: seat.id, msg: { m: 'tell', k, ...more } });
  }

  /** And one that the whole town talks about. */
  #shout(k, more) {
    this.post.push({ to: -1, msg: { m: 'tell', k, ...more } });
  }

  #made(why, ps) {
    if (ps > 0) this.books.made[why] = (this.books.made[why] || 0) + ps;
  }

  #used(why, ps) {
    if (ps > 0) this.books.used[why] = (this.books.used[why] || 0) + ps;
  }

  /** Everything that is only their own business. */
  #mine(seat) {
    seat.dirty = false;
    if (seat.bot !== null) return;
    const { save, job, rest, asked } = seat;
    const by = asked === null ? null : this.seat(asked.by);
    const { call, wanted, ring } = this.cage.tells(seat.id);
    this.post.push({
      to: seat.id,
      msg: {
        m: 'mine', save, at: seat.room >= 0 ? `bando${numberOf(seat.room)}` : '', home: numberOf(seat.home),
        job: job === null ? null : { key: job.key, n: job.n, heat: job.heat, secs: job.secs, pay: payFor(job) }, load: this.#loadOf(seat),
        rest: rest === null ? null : { what: rest.what, secs: rest.secs - rest.t },
        crewAsk: by === null || by.save.crew === null ? null : { id: by.id, who: by.who.name, name: by.save.crew.name, color: by.save.crew.color, left: asked.left },
        call, wanted, ring,
      },
    });
  }

  #loadOf(seat) {
    return seat.job === null ? '' : seat.job.key === 'doner' ? 'bag' : 'trolley';
  }

  /**
   * What everybody can see or read on the notice board, as far as it has changed: `has` names what is in the message, and of `people` only those are in it of
   * whom there is something new (`gone`: the numbers of those who have left). Whoever is new gets all of it, in two parts (`gone` is null then). catchUp in
   * word.js puts it together again. Nobody gets to know what is in somebody else's pockets.
   */
  #say() {
    const news = this.#about();
    const { said } = this;
    const about = (has) => {
      const msg = { m: 'town', has };
      for (const k of has) msg[k] = news[k];
      return msg;
    };
    const has = said === null ? BOARD : BOARD.filter((k) => !alike(news[k], said[k]));
    this.said = news;
    if (has.length > 0) {
      const msg = about(has);
      if (has.includes('people')) {
        const before = said === null ? [] : said.people;
        msg.people = news.people.filter((p) => !before.some((o) => o.id === p.id && alike(o, p)));
        msg.gone = before.filter((o) => !news.people.some((p) => p.id === o.id)).map((o) => o.id);
      }
      for (const seat of this.seats) if (seat.bot === null && !seat.fresh) this.post.push({ to: seat.id, msg });
    }
    for (const seat of this.seats) {
      if (seat.fresh && seat.bot === null) this.post.push({ to: seat.id, msg: about(PLACE) }, { to: seat.id, msg: { m: 'town', has: ['people'], people: news.people, gone: null } });
      seat.fresh = false;
    }
  }

  #about() {
    const { town, clock, market, stranger } = this;
    const walls = {};
    for (const { key, by } of town.walls) walls[key] = by === null ? null : { name: by.who, crew: by.name, color: by.color, look: { hat: by.hat, skin: by.skin } };
    const s = town.statue;
    const who = this.seat(stranger.id);
    const it = who === null ? null : strangerAt(stranger.n);
    return {
      crews: this.crews.map((c) => ({ team: c.team, name: c.name, color: c.color, n: c.n })),
      walls,
      prices: STALLS.flatMap((_, i) => [asks(market, i, clock), gives(market, i, clock)]),
      van: goodsAt('boot', clock),
      trouble: it === null ? null : { id: who.id, name: it.name, level: it.level, pay: it.pay, part: who.part, beat: it.beat },
      sunk: SUNK.map((_, k) => isSunk(k, this.fetched[k], clock)),
      bags: this.bags.map((b) => ({ id: b.id, key: b.job.key, p: b.p })),
      fox: this.fox.id,
      statue: s === null ? null : { name: s.who, color: s.color, hat: s.hat, skin: s.skin, w: s.w, kit: s.kit, outfit: s.outfit },
      names: town.records.map((r) => r.who),
      // One of the two who live there has made something of it.
      houses: BANDOS.map((_, i) => this.seats.reduce((most, o) => (o.home >= 0 && houseOf(o.home) === i ? Math.max(most, stageOf(o.save.house)) : most), 0)),
      people: this.seats.map((o) => this.#seen(o)),
      cage: this.cage.shows(),
    };
  }

  /** What one can see of somebody by looking at them. */
  #seen(seat) {
    const f = seat.body;
    return {
      id: seat.id, crew: seat.team, clean: seat.save.clean, walk: this.#walkOf(seat), nick: nameOf(this.town.records, seat.who.name, seat.face),
      part: f === null || seat.room >= 0 ? '' : partAt(f.pelvis.x, f.pelvis.z).key, home: numberOf(seat.home), load: this.#loadOf(seat), outfit: seat.looks,
    };
  }
}
