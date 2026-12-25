// A whole match: rounds, scores, respawns, the weapon ladder, pigeons and prizes. It knows nothing about networks,
// screens or what time it is: whoever runs it fills in everybody's inputs and calls step() 60 times a second.
import { BTN, DT, MODES, PHASE, clamp, wrapAngle } from './constants.js';
import { ARMOURY, LADDER, WEAPON_LIST } from './weapons.js';
import { FEDS, MAPS, MAP_LIST } from './maps.js';
import { Sim } from './sim.js';
import { noInput } from './fighter.js';
import { Bot } from './bots.js';
import { awardsFor } from './awards.js';
import { KITS, NO_KIT, fitKit } from './gear.js';
import { POINTS, again, countsFor, countsWith, learned, meeting, stepsAt } from './grind.js';
import { LIFE, isAccident, newLife, perksOf, settle } from './life.js';

export const TIMES = {
  countdown: 3.4, // seconds before a round begins; the last three are counted out loud
  over: 3.6, // after a round, to see what happened
  respawn: 2.2,
  protect: 1.3, // seconds a new arrival cannot be hurt, or until they attack
  limit: 360, // the longest a match with respawns can take
  fedsEach: 6, // the feds wait this much longer for every player beyond the third
  body: 9, // seconds a corpse lies about when people respawn
  alone: 3, // One Life, with only bots left: so much longer, and nobody has to watch how they sort it out
};
const MAX_BODIES = 4;
const SLOW = { rate: 0.3, last: 0.75, head: 0.4 };
const BIRD = { fly: 6, walk: 1.3, climb: 5, fall: 7, roof: 5, every: 0.7 };

/** What is counted for everybody. arms: kills by the key of the weapon. */
const newStats = () => ({
  kills: 0, deaths: 0, limbs: 0, lost: 0, heads: 0, parries: 0, damage: 0, kicks: 0, falls: 0, doners: 0, shots: 0, throws: 0,
  streak: 0, spots: 0, counters: 0, shaves: 0, butts: 0, aids: 0, injuries: 0, beaten: 0, spared: 0, arms: {},
});

/** Which stops a match of `n` stops calls at: evenly spread along the line, the last one always included. */
export const stopsOf = (n) => Array.from({ length: n }, (_, i) => LADDER[Math.round((i * (LADDER.length - 1)) / Math.max(1, n - 1))]);

export class Match {
  /**
   * seats: [{ id, team (-1, 0, 1), bot (null or a level), kit (armour, see gear.js), life (for One Life, see life.js),
   *   face (a number that stands for this person wherever they play, see `again` in grind.js; 0 = a bot) }].
   * map: an arena's key, or 'rotate' to change it every round, starting with number `first`. kit: how much armour is allowed.
   * One Life is a single round. When it is over the lives in the seats have been settled, and `news` says how.
   */
  constructor({ mode = 'last', target = MODES[mode].target, map = 'rotate', arms = 'all', kit = 'none', seats = [], first = 0 }) {
    this.mode = mode;
    this.budget = KITS.find((k) => k.key === kit).budget;
    this.target = target;
    this.arms = arms;
    this.tour = map === 'rotate' ? MAP_LIST.map((_, i) => MAP_LIST[(first + i) % MAP_LIST.length].key) : [map];
    this.respawns = mode === 'rush' || mode === 'ladder';
    this.stops = mode === 'ladder' ? stopsOf(target) : [];
    this.seats = [];
    this.round = 0;
    this.events = []; // what happened during the last step
    this.winner = null; // { id, team, kind: 'round' | 'match' }
    this.awards = null;
    this.news = null; // One Life: what the night has cost and brought everybody
    this.left = []; // and those who walked out of it
    this.version = 0; // goes up whenever scores or the phase have changed
    for (const s of seats) this.join(s);
    this.#begin();
  }

  // ---------------------------------------------------------------- who is in it

  join({ id, team = -1, bot = null, kit = NO_KIT, life = null, face = 0 }) {
    const seat = {
      id, team, kit, life: life || newLife(), fate: null, bot: null, input: noInput(), body: null, score: 0, stats: newStats(), run: 0,
      wait: this.round && this.respawns ? 0.5 : -1, // seconds until they are back, or -1 = not before the next round
      bird: null, sent: 0,
      face: bot === null ? face : 0, level: bot ?? -1,
      tally: [], // One Life: what they have done tonight and to whom, see grind.js
      tool: 0, struck: -9, // which weapon they had in hand before this step, and when a hit of theirs last counted
    };
    if (bot !== null) seat.bot = new Bot({ level: bot, seat, seed: id });
    this.seats.push(seat);
    this.version++;
    return seat;
  }

  leave(id) {
    const seat = this.seat(id);
    if (!seat) return;
    if (this.mode === 'life' && (this.phase === PHASE.FIGHT || this.phase === PHASE.COUNTDOWN) && seat.body) {
      // Walking out costs something, and walking out while you lie beaten on the floor costs everything.
      const judge = seat.body.floor > 0 ? this.owner(seat.body.mercy) : null;
      this.#out(seat, judge ? 'dead' : 'lost', judge);
      seat.tally = null; // and what the night has taught them is gone as well
      this.left.push(seat);
    }
    this.seats = this.seats.filter((s) => s !== seat);
    if (seat.body?.alive) this.sim.kill(seat.body, 'left', -1, 0);
    this.version++;
  }

  seat(id) {
    return this.seats.find((s) => s.id === id) || null;
  }

  /** The seat a body belongs to, also long after it has died. */
  owner(body) {
    return this.seat(this.bodies.get(body));
  }

  /** Those who still count: two of them on one side are one. */
  #side(seat) {
    return this.mode === 'teams' ? `team${seat.team}` : `p${seat.id}`;
  }

  // ---------------------------------------------------------------- rounds

  #begin() {
    this.map = this.tour[this.round % this.tour.length];
    this.next = this.tour[(this.round + 1) % this.tour.length];
    this.round++;
    const n = this.seats.length;
    const fedsStart = this.respawns ? Infinity : FEDS.start + Math.max(0, n - 3) * TIMES.fedsEach;
    const life = this.mode === 'life';
    // One Life: no weapons lie about. What you hold is yours, or you have taken it off somebody.
    const own = life ? { mercy: LIFE.floor, ease: LIFE.ease, tear: LIFE.tear } : {};
    this.sim = new Sim({ map: this.map, arms: life || this.mode === 'ladder' ? 'fists' : this.arms, fedsStart, ...own });
    this.outs = 0; // how many are out of this round
    this.alone = 0; // seconds without anybody who plays
    this.sim.held = true;
    this.bodies = new Map(); // body id -> player id
    this.dead = new Set(); // bodies that had died before this step
    this.winner = null;
    this.slow = 0; // seconds of slow motion left
    this.dropping = [];
    this.#enter(PHASE.COUNTDOWN);
    // Everybody moves up one place each round, so nobody keeps the better spot.
    const spots = this.sim.map.spawns;
    const taken = [0, 0];
    this.seats.forEach((seat, i) => {
      let k = (i + this.round - 1) % Math.max(n, 2);
      if (this.mode === 'teams') k = (seat.team + this.round) % 2 + 2 * taken[seat.team]++;
      this.#spawn(seat, spots[k % spots.length]).frozen = true;
    });
  }

  #enter(phase) {
    this.phase = phase;
    this.clock = 0;
    this.version++;
  }

  #weaponFor(seat) {
    if (this.mode === 'ladder') return this.stops[Math.min(seat.score, this.stops.length - 1)].weapon;
    if (this.mode === 'life') return WEAPON_LIST[seat.life.weapon].key;
    return ARMOURY[this.arms].start;
  }

  #spawn(seat, p) {
    const life = this.mode === 'life';
    const f = this.sim.spawn({
      pid: seat.id, team: seat.team, p, yaw: Math.atan2(-p[0], -p[2]), weapon: this.#weaponFor(seat),
      kit: life ? fitKit(seat.life.kit, Infinity) : fitKit(seat.kit, this.budget), perks: life ? perksOf(seat.life) : null,
    });
    f.input = seat.input;
    seat.body = f;
    seat.bird = null;
    seat.wait = -1;
    seat.run = 0;
    seat.fate = null;
    this.bodies.set(f.id, seat.id);
    return f;
  }

  /** The spawn point furthest from every living enemy, with solid ground under it. */
  #freeSpot(seat) {
    const { map, ground } = this.sim;
    let best = null;
    let far = -1;
    for (const [x, , z] of map.spawns) {
      const floor = ground.floor(x, z, 2);
      if (!floor || floor.y < -0.5 || floor.y > 1) continue;
      let near = 99;
      for (const o of this.seats) {
        if (o === seat || !o.body?.alive || (this.mode === 'teams' && o.team === seat.team)) continue;
        near = Math.min(near, Math.hypot(o.body.pelvis.x - x, o.body.pelvis.z - z));
      }
      if (near > far) {
        far = near;
        best = [x, floor.y, z];
      }
    }
    return best;
  }

  // ---------------------------------------------------------------- one step

  step() {
    const { sim } = this;
    this.clock += DT;
    if (this.phase === PHASE.COUNTDOWN && this.clock >= TIMES.countdown) {
      sim.held = false;
      for (const f of sim.fighters) f.frozen = false;
      this.#enter(PHASE.FIGHT);
    } else if (this.phase === PHASE.ROUND_OVER && this.clock >= TIMES.over) {
      if (this.#champion()) this.#finish();
      else {
        this.#begin();
        this.events = this.sim.events.splice(0);
        return;
      }
    }

    for (const seat of this.seats) {
      if (seat.bot && this.phase !== PHASE.COUNTDOWN) seat.bot.think(this);
      if (!seat.body?.alive) this.#absent(seat);
      else if (seat.body.protect > 0 && seat.body.act) seat.body.protect = 0; // no fighting from behind it
      if (seat.body) seat.tool = seat.body.w.id;
    }
    sim.slow = this.slow > 0 ? SLOW.rate : Math.min(1, sim.slow + DT * 2.5);
    this.slow = Math.max(0, this.slow - DT);
    sim.step();
    for (const seat of this.seats) seat.input.gestures.length = 0;
    this.#droppings();
    this.events = sim.events.splice(0);
    this.#record();
    if (this.mode === 'life' && this.phase === PHASE.FIGHT) this.#learn();
    if (this.phase === PHASE.FIGHT) {
      if (this.mode === 'ladder') this.#ladderWeapons();
      this.#referee();
    }
    if (this.respawns) this.#undertaker();
  }

  // Keeps the books.
  #record() {
    const counts = this.phase === PHASE.FIGHT;
    const fallen = [];
    for (const e of this.events) {
      const by = e.by === undefined || e.by < 0 || e.by === e.f ? null : this.owner(e.by);
      const seat = this.owner(e.f);
      if (e.k === 'die') {
        fallen.push(e.f);
        if (counts) this.#death(seat, by, e);
        if (counts && seat) this.#out(seat, isAccident(e.how) || !by ? 'lost' : 'dead', isAccident(e.how) ? null : by);
      } else if (e.k === 'spare') {
        fallen.push(e.f);
        if (counts && seat) this.#out(seat, by ? 'spared' : 'away', by);
        if (counts && by) by.stats.spared++;
      } else if (e.k === 'beat' && counts) {
        this.version++;
        if (by) by.stats.beaten++;
        if (this.seats.length === 2) this.slow = SLOW.head;
      }
      if (!counts || this.dead.has(e.f)) continue;
      if (e.k === 'hit' && by) {
        by.stats.damage += e.dmg;
        if (e.kind === 'kick') by.stats.kicks++;
      } else if (e.k === 'injury') {
        if (by && !e.s) by.stats.injuries++;
      } else if (e.k === 'butt') {
        if (by && e.s < 2) by.stats.butts++;
      } else if (e.k === 'sever') {
        if (seat) seat.stats.lost++;
        if (by) by.stats[e.part === 0 ? 'heads' : 'limbs']++;
      } else if (seat) {
        if (e.k === 'parry') {
          seat.stats.parries++;
          if (e.s) seat.stats.spots++;
        } else if (e.k === 'counter') seat.stats.counters++;
        else if (e.k === 'shave') seat.stats.shaves++;
        else if (e.k === 'aid') seat.stats.aids++;
        else if (e.k === 'doner') seat.stats.doners++;
        else if (e.k === 'shot') seat.stats.shots++;
        else if (e.k === 'throw') seat.stats.throws++;
      }
    }
    for (const id of fallen) this.dead.add(id);
  }

  // One Life: who has done what to whom, for the morning after. The deeds are those of progress.js, and every weapon is
  // learned by using it. Whoever has crossed blades with somebody, in whatever way, is in their tally from then on.
  #learn() {
    const { events } = this;
    const { length } = events; // our own news come after these
    for (let i = 0; i < length; i++) {
      const e = events[i];
      const by = e.by === undefined || e.by < 0 || e.by === e.f ? null : this.owner(e.by);
      const seat = this.owner(e.f);
      if (!by || !seat) continue;
      if (e.k === 'hit') {
        this.#met(seat, by);
        const t = this.#met(by, seat);
        if (e.kind === 'kick' || e.kind === 'butt' || e.kind === 'fall') continue; // no weapon has anything to do with that
        const glancing = e.dmg < POINTS.clean && e.kind !== 'shot' && e.kind !== 'saw'; // those come in small bites
        if (glancing || this.sim.time - by.struck < POINTS.apart) continue;
        by.struck = this.sim.time;
        this.#practise(by, t, e.w, POINTS.hit, e.kind === 'shot');
      } else if (e.k === 'block') {
        this.#met(by, seat);
        const t = this.#met(seat, by);
        if (e.s) this.#practise(seat, t, seat.tool, POINTS.block);
      } else if (e.k === 'parry') {
        const t = this.#did(seat, by, 'parries');
        if (e.s) this.#did(seat, by, 'spots');
        this.#practise(seat, t, seat.tool, e.s ? POINTS.spot : POINTS.parry);
      } else if (e.k === 'counter') this.#practise(seat, this.#did(seat, by, 'counters'), seat.tool, POINTS.counter);
      else if (e.k === 'shave') this.#did(seat, by, 'shaves');
      else if (e.k === 'butt') {
        if (e.s < 2) this.#did(by, seat, 'butts');
      } else if (e.k === 'injury') {
        if (!e.s) this.#did(by, seat, 'injuries');
      } else if (e.k === 'sever') {
        if (e.part === 0) this.#did(by, seat, 'heads');
      } else if (e.k === 'spare') this.#did(by, seat, 'spared');
      else if (e.k === 'die' && !isAccident(e.how)) this.#did(by, seat, 'kills');
    }
  }

  /** The line about `foe` in somebody's tally. What they are worth to each other is settled at the first blow. */
  #met(seat, foe) {
    let t = seat.tally.find((o) => o.id === foe.id);
    if (!t) {
      t = meeting(foe.id, foe.face, countsFor(seat.life, foe.life, foe.level) * again(seat.life, foe.face));
      seat.tally.push(t);
    }
    return t;
  }

  #did(seat, foe, what) {
    const t = this.#met(seat, foe);
    t.did[what] = (t.did[what] || 0) + 1;
    return t;
  }

  // A step further in the middle of a fight counts from the next blow on.
  #practise(seat, t, w, points, shot = false) {
    t.craft[w] += points * countsWith(w, shot);
    const f = seat.body;
    if (!f || !f.alive) return;
    const step = Math.floor(stepsAt(seat.life.skill[w] + learned(seat.tally)[w]));
    if (step <= f.perks.skill[w]) return;
    f.improve(w, step);
    this.events.push({ k: 'skill', p: f.middle(), f: f.id, w, n: step });
  }

  // Out for tonight: how, and thanks to whom.
  #out(seat, how, by) {
    this.version++;
    if (seat.fate === null) seat.fate = { n: this.outs++, how, by: by ? by.id : -1 };
  }

  #death(seat, by, e) {
    this.version++;
    if (seat) {
      seat.stats.deaths++;
      seat.run = 0;
      if (e.how === 'thames' || e.how === 'road' || e.how === 'fall') seat.stats.falls++;
      if (this.respawns) seat.wait = TIMES.respawn;
      if (this.mode === 'ladder' && !by) seat.score = Math.max(0, seat.score - 1); // careless: back one stop
    }
    if (by) {
      by.stats.kills++;
      const { key } = WEAPON_LIST[e.w] || WEAPON_LIST[0];
      by.stats.arms[key] = (by.stats.arms[key] || 0) + 1;
      by.run++;
      by.stats.streak = Math.max(by.stats.streak, by.run);
      if (this.respawns) by.score++;
      if (this.mode === 'ladder' && by.score < this.target && by.body?.alive) by.body.arm(this.#weaponFor(by));
    }
    // A head coming off is worth a second look, as long as nobody else is in the middle of something.
    if (e.head && this.seats.length === 2) this.slow = SLOW.head;
  }

  // Is it over?
  #referee() {
    if (this.respawns) {
      const best = this.#leader();
      if (best && (best.score >= this.target || this.clock >= TIMES.limit)) this.#decide(best);
      return;
    }
    const left = this.seats.filter((s) => s.body?.alive);
    if (left.some((s) => s.body.floor > 0)) return; // somebody still has to make up their mind
    const sides = new Set(left.map((s) => this.#side(s)));
    if (sides.size > 1) {
      if (this.mode !== 'life' || left.some((s) => !s.bot) || !this.seats.some((s) => !s.bot)) return;
      this.alone += DT;
      if (this.alone < TIMES.alone) return;
    }
    // Both gone in the same instant: nobody gets the point.
    this.#decide(left[0] || null);
  }

  #leader() {
    const [a, b] = [...this.seats].sort((x, y) => y.score - x.score);
    return a && (!b || a.score > b.score) ? a : null;
  }

  #decide(seat) {
    this.slow = SLOW.last;
    if (seat && !this.respawns) for (const s of this.seats) if (this.#side(s) === this.#side(seat)) s.score++;
    this.winner = seat && { id: seat.id, team: this.mode === 'teams' ? seat.team : -1, kind: 'round' };
    if (this.mode === 'life') this.#settle();
    this.#enter(PHASE.ROUND_OVER);
  }

  /** Has somebody won the whole thing? */
  #champion() {
    if (this.seats.length < 2) return true;
    if (this.respawns || this.mode === 'life') return true;
    return this.seats.some((s) => s.score >= this.target);
  }

  #finish() {
    const best = this.#leader() || (this.mode === 'life' ? null : [...this.seats].sort((a, b) => b.score - a.score)[0]);
    this.winner = best ? { id: best.id, team: this.mode === 'teams' ? best.team : -1, kind: 'match' } : null;
    this.awards = awardsFor(this.seats);
    this.#enter(PHASE.MATCH_OVER);
  }

  // Everybody's life takes what the night has done to it. Whoever came too late was not part of it.
  #settle() {
    const there = [...this.seats.filter((s) => s.body !== null), ...this.left];
    for (const s of there) if (s.fate === null) s.fate = { n: this.outs++, how: s.score > 0 ? 'won' : 'away', by: -1 };
    there.sort((a, b) => a.fate.n - b.fate.n);
    this.news = settle(there.map((s) => ({ id: s.id, life: s.life, how: s.fate.how, by: s.fate.by, tally: s.bot === null ? s.tally : null })));
  }

  // ---------------------------------------------------------------- respawns

  // Somebody without a living body: on their way back, or a pigeon.
  #absent(seat) {
    if (this.phase === PHASE.FIGHT && seat.wait >= 0) {
      seat.wait -= DT;
      if (seat.wait <= 0) {
        const p = this.#freeSpot(seat);
        if (p) {
          this.#spawn(seat, p).protect = TIMES.protect;
          return;
        }
        seat.wait = 0.2;
      }
    }
    if (!seat.bot) this.#fly(seat);
  }

  #undertaker() {
    const bodies = this.sim.fighters.filter((f) => !f.alive).sort((a, b) => b.dead - a.dead);
    bodies.forEach((f, i) => {
      if (f.dead > TIMES.body || bodies.length - i > MAX_BODIES) this.sim.drop(f);
    });
  }

  // On the ladder everybody holds the weapon of their stop, and only that.
  #ladderWeapons() {
    const { sim } = this;
    for (const it of [...sim.items]) if (!it.flying && sim.time - it.born > 1.2) sim.discard(it);
    for (const seat of this.seats) {
      const f = seat.body;
      if (!f?.controlled || f.weapon || f.act) continue;
      const key = this.#weaponFor(seat);
      if (key !== 'fists' && sim.time - (f.empty ?? -9) > 0.8) f.arm(key);
    }
  }

  // ---------------------------------------------------------------- pigeons: something to do while you wait

  #fly(seat) {
    const { sim } = this;
    const { input } = seat;
    const from = seat.body ? seat.body.middle() : [0, 2, 0];
    if (!seat.bird) {
      seat.bird = { pid: seat.id, p: [clamp(from[0], -sim.map.half[0], sim.map.half[0]), Math.max(from[1], 0) + 0.6, clamp(from[2], -sim.map.half[1], sim.map.half[1])], v: [0, 3, 0], yaw: input.yaw, air: true };
    }
    const b = seat.bird;
    const { p, v } = b;
    const floor = sim.ground.floor(p[0], p[2], p[1] + 0.3);
    const y = floor ? floor.y : sim.map.killY + 2;
    const speed = b.air ? BIRD.fly : BIRD.walk;
    const k = 1 - Math.exp(-(b.air ? 4 : 12) * DT);
    v[0] += (input.mx * speed - v[0]) * k;
    v[2] += (input.mz * speed - v[2]) * k;
    const up = (input.buttons & BTN.LEAP) !== 0 || p[1] < sim.map.killY + 3;
    v[1] = up ? Math.min(BIRD.climb, v[1] + 22 * DT) : Math.max(-2.4, v[1] - BIRD.fall * DT);
    for (let i = 0; i < 3; i++) p[i] += v[i] * DT;
    p[0] = clamp(p[0], -sim.map.half[0] - 3, sim.map.half[0] + 3);
    p[2] = clamp(p[2], -sim.map.half[1] - 3, sim.map.half[1] + 3);
    p[1] = Math.min(p[1], BIRD.roof);
    b.air = p[1] > y + 0.02 || up;
    if (!b.air) {
      p[1] = y;
      v[1] = 0;
    }
    if (Math.hypot(v[0], v[2]) > 0.3) b.yaw = wrapAngle(b.yaw + clamp(wrapAngle(Math.atan2(v[0], v[2]) - b.yaw), -8 * DT, 8 * DT));
    seat.sent -= DT;
    if (seat.sent <= 0 && input.gestures.length) {
      seat.sent = BIRD.every;
      this.dropping.push({ p: [...p], v: [v[0] * 0.6, -1, v[2] * 0.6] });
      sim.emit({ k: 'poop', p: [...p] });
    }
  }

  #droppings() {
    if (!this.dropping.length) return;
    const { sim } = this;
    this.dropping = this.dropping.filter(({ p, v }) => {
      v[1] -= 12 * DT;
      const step = [v[0] * DT, v[1] * DT, v[2] * DT];
      const l = Math.hypot(...step);
      const wall = sim.ground.ray(p, [step[0] / l, step[1] / l, step[2] / l], l);
      let hit = wall !== null || p[1] < sim.map.killY;
      for (const f of sim.fighters) {
        const h = f.parts[0];
        if (Math.hypot(h.x - p[0], h.y - p[1], h.z - p[2]) < 0.24) hit = true;
      }
      for (let i = 0; i < 3; i++) p[i] += step[i];
      if (hit) sim.emit({ k: 'splat', p: [...p] });
      return !hit;
    });
  }

  get birds() {
    return this.seats.filter((s) => s.bird).map((s) => s.bird);
  }
}

/** The arena a match with these settings begins in. */
export const firstMap = (map, first) => (map === 'rotate' ? MAP_LIST[first % MAP_LIST.length] : MAPS[map]).key;
