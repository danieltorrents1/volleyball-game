// Bots against bots without a screen, to check the balance of the game.
//   node tools/tourney.mjs --levels 3,1 [--rounds 60] [--map shop] [--arms fists] [--weapons sword,axe] [--kit none] [--seed 1]
//   node tools/tourney.mjs --suite levels|weapons|tricks|kits|arenas [--rounds 60] [--seed 1]
//   ... --try BLEED.gush=2,WEAPONS.bat.dmg=26 to see what other numbers would do, without touching the files
// Prints who won how often, how long rounds took, what whoever drew first blood made of it, what people died of and
// how often every move came up. The tests use the same functions.
import { pathToFileURL } from 'node:url';
import { BTN, DT, PHASE } from '../shared/constants.js';
import { FEDS, MAP_LIST } from '../shared/maps.js';
import { WEAPON_LIST } from '../shared/weapons.js';
import { KITS, fitKit } from '../shared/gear.js';
import { BUTT, noInput } from '../shared/fighter.js';
import { Bot } from '../shared/bots.js';
import { Sim } from '../shared/sim.js';
import * as weapons from '../shared/weapons.js';
import * as gear from '../shared/gear.js';
import * as injury from '../shared/injury.js';
import * as fighter from '../shared/fighter.js';
import * as bots from '../shared/bots.js';

// ---------------------------------------------------------------- people who know one trick

/** What each of them does whenever it can, and nothing else. They notice things as quickly as a good player. */
export const TRICKS = ['cuts', 'stabs', 'heavies', 'blocks', 'dodges', 'butts', 'kicks'];
const NECK = [{ kind: 'slash', ax: 0.5, ay: 0.55, bx: -0.5, by: 0.55 }, { kind: 'slash', ax: -0.5, ay: 0.55, bx: 0.5, by: 0.55 }];
const CHEST = { kind: 'tap', ax: 0, ay: 0.32, bx: 0, by: 0 };
const NOTICE = 0.2;

export class Trick {
  constructor({ trick, seat }) {
    this.trick = trick;
    this.seat = seat;
    this.seen = null; // their blow, and how long we have been looking at it
    this.age = 0;
    this.wait = 0;
    this.down = 0; // seconds for which a button stays down
    this.bit = 0;
    this.n = 0;
  }

  think({ sim }) {
    const f = this.seat.body;
    const { input } = this.seat;
    input.buttons = 0;
    input.mx = 0;
    input.mz = 0;
    input.guard = null;
    if (!f?.alive) return;
    const foe = sim.fighters.find((o) => o.alive && sim.enemies(f, o));
    if (!foe) return;
    const dx = foe.pelvis.x - f.pelvis.x;
    const dz = foe.pelvis.z - f.pelvis.z;
    const d = Math.hypot(dx, dz) || 0.01;
    const go = (k) => {
      input.mx = (dx / d) * k;
      input.mz = (dz / d) * k;
    };
    input.target = foe.id;
    input.yaw = Math.atan2(dx, dz);
    input.ax = 0.5;
    input.ay = 0.55;
    const blow = foe.act && ['slash', 'stab', 'crouch', 'butt'].includes(foe.act.kind) ? foe.act : foe.kicking ? this.seen : null;
    this.age = blow === this.seen ? this.age + DT : 0;
    this.seen = blow;
    this.wait -= DT;
    this.down -= DT;
    if (this.down > 0) {
      input.buttons |= this.bit;
      if (this.bit === BTN.LEAP) go(1);
      return;
    }
    const reach = f.w.reach[1];
    const strike = (g) => input.gestures.push({ ...g, yaw: input.yaw });
    const swing = () => strike(NECK[this.n++ % 2]);
    const free = !f.busy && !f.act;
    if (this.trick === 'cuts' || this.trick === 'stabs') {
      go(d > reach - 0.6 ? 1 : 0);
      if (d < reach && (!f.act || f.act.phase === 'recover') && f.stamina > 12) {
        if (this.trick === 'cuts') swing();
        else strike(CHEST);
      }
    } else if (this.trick === 'heavies') {
      go(d > reach - 0.6 ? 1 : 0);
      if (f.charge >= 1 && d < reach) swing();
      else if (f.stamina > 25 || f.charge > 0) input.buttons |= BTN.HOLD;
    } else if (this.trick === 'blocks') {
      go(d > reach - 0.5 ? 0.8 : 0);
      const open = foe.act?.kind === 'recoil' || foe.stun > 0.15 || f.riposte > 0.1;
      if (open && d < reach) swing();
      else if (!f.act || f.act.phase === 'recover') input.buttons |= BTN.BLOCK;
      if (blow && blow.a && this.age > NOTICE) input.guard = sideOf(f, blow);
    } else if (this.trick === 'dodges') {
      go(d > reach + 0.3 ? 0.8 : d < reach - 0.2 ? -0.6 : 0);
      if (blow && this.age > NOTICE && f.leapCool <= 0 && free) {
        go(-1);
        input.buttons |= BTN.LEAP;
      } else if ((f.riposte > 0 || foe.act?.phase === 'recover' || foe.stun > 0.1) && free) {
        go(1);
        if (d < reach + 0.2) swing();
      }
    } else if (this.trick === 'butts') {
      go(1);
      if (d < BUTT.range - 0.04 && free && f.stamina > 15 && this.wait <= 0) {
        input.buttons |= BTN.GRAB;
        this.wait = 0.1;
      }
    } else if (this.trick === 'kicks') {
      go(d > 2.6 ? 1 : d < 1.9 ? -1 : 0);
      if (d > 1.8 && d < 2.9 && free && f.grounded && f.leapCool <= 0 && f.stamina > 24) {
        this.bit = BTN.LEAP;
        this.down = 0.2;
        input.buttons |= BTN.LEAP;
        go(1);
      }
    }
  }
}

/** Which side of f a blow comes from, as a guard angle. */
function sideOf(f, { kind, a, b }) {
  const y = f.pelvis.y;
  if (kind !== 'slash') return a[1] < y - 0.1 ? -Math.PI / 2 : null;
  if (Math.max(a[1], b[1]) < y - 0.05) return -Math.PI / 2;
  return Math.atan2(a[1] - b[1], -((b[0] - a[0]) * f.fr.r[0] + (b[2] - a[2]) * f.fr.r[2]));
}

// ---------------------------------------------------------------- rounds

/**
 * Lets two or more of them fight. who: [{ level or trick, weapon, kit }]. Weapons lie about only if `arms` says so.
 * Everybody keeps their seat, but the places they start from go round. Returns what there is to know about it.
 */
export function bout({ who, rounds = 40, map = 'shop', arms = 'fists', seed = 1, limit = 100 }) {
  const seats = who.map((o, i) => {
    const seat = { id: seed * 10 + i, body: null, input: noInput() };
    seat.bot = o.trick ? new Trick({ trick: o.trick, seat }) : new Bot({ level: o.level, seat, seed: seed * 10 + i });
    return seat;
  });
  const maps = map === 'rotate' ? MAP_LIST.map((m) => m.key) : map.split(',');
  const out = { who, n: 0, wins: who.map(() => 0), order: [], draws: 0, times: [], first: 0, firstOf: 0, how: {}, seen: {}, deaths: {}, left: 0 };
  const count = (o, k) => (o[k] = (o[k] || 0) + 1);
  for (let r = 0; r < rounds; r++) {
    const sim = new Sim({ map: maps[r % maps.length], arms, fedsStart: FEDS.start });
    seats.forEach((seat, i) => {
      const p = sim.map.spawns[(i + r) % Math.max(2, who.length)];
      seat.input = noInput();
      seat.body = sim.spawn({ pid: seat.id, p, yaw: Math.atan2(-p[0], -p[2]), weapon: who[i].weapon || 'sword', kit: who[i].kit });
      seat.body.input = seat.input;
    });
    const ring = { sim, phase: PHASE.FIGHT, seats };
    let blood = -1; // who drew it first
    let end = 0;
    while (end === 0 && sim.t < limit) {
      for (const s of seats) s.bot.think(ring);
      sim.step();
      for (const s of seats) s.input.gestures.length = 0;
      for (const e of sim.events) {
        count(out.seen, e.k);
        if (e.k === 'hit' && blood < 0 && e.dmg > 0 && e.by >= 0 && e.by !== e.f) blood = e.by;
        if (e.k === 'die') {
          count(out.how, e.head ? 'head off' : e.how);
          count(out.deaths, `${sim.map.key}:${e.how}`);
        } else if (e.k === 'sever' && e.part > 2) count(out.how, 'limb off');
      }
      sim.events.length = 0;
      if (sim.fighters.filter((f) => f.alive).length < 2) end = sim.t;
    }
    out.n++;
    out.times.push(sim.t);
    const winner = seats.findIndex((s) => s.body.alive);
    if (end === 0 || winner < 0) {
      out.draws++;
      continue;
    }
    out.wins[winner]++;
    out.order.push(winner);
    out.left += seats[winner].body.blood;
    if (blood >= 0) {
      out.firstOf++;
      if (seats[winner].body.id === blood) out.first++;
    }
  }
  out.times.sort((a, b) => a - b);
  out.median = out.times[out.n >> 1];
  out.share = out.wins[0] / Math.max(1, out.order.length); // of the rounds that somebody won, by the first of them
  out.blood = out.first / Math.max(1, out.firstOf);
  return out;
}

/** The same for a whole series of bouts, with every second one the other way round: [share of the first, all of them]. */
export function series(a, b, { bouts = 4, seed = 1, ...o }) {
  const all = Array.from({ length: bouts }, (_, i) => bout({ ...o, who: i % 2 ? [b, a] : [a, b], seed: seed + i }));
  let won = 0;
  let of = 0;
  const times = [];
  let first = 0;
  let firstOf = 0;
  all.forEach((r, i) => {
    won += r.wins[i % 2];
    of += r.order.length;
    times.push(...r.times);
    first += r.first;
    firstOf += r.firstOf;
  });
  times.sort((x, y) => x - y);
  return { share: won / Math.max(1, of), of, median: times[times.length >> 1], blood: first / Math.max(1, firstOf), all };
}

/** How often somebody who wins this share of the rounds is the first to `target` of them. */
export function setsWon(p, target = 5) {
  let sum = 0;
  let ways = 1;
  for (let lost = 0; lost < target; lost++) {
    sum += ways * p ** target * (1 - p) ** lost;
    ways = (ways * (target + lost)) / (lost + 1);
  }
  return sum;
}

// ---------------------------------------------------------------- on the command line

const pc = (v) => `${(v * 100).toFixed(0)}%`.padStart(5);
const NAMES = ['tourist', 'commuter', 'local', 'legend'];

/** Builds that spend a full kit in different ways: head, body, arms and legs, see gear.js. */
export const BUILDS = {
  tank: [1, 3, 0, 3],
  knight: [2, 3, 2, 0],
  butcher: [1, 2, 2, 2],
  guard: [2, 2, 1, 3],
  batsman: [2, 2, 2, 2],
  allround: [1, 3, 1, 2],
};

const SUITES = {
  levels({ rounds, seed, map }) {
    for (let a = 3; a >= 0; a--) {
      for (let b = a; b >= 0; b--) {
        const r = series({ level: a }, { level: b }, { bouts: 4, rounds: Math.ceil(rounds / 4), seed, map: map || 'shop' });
        console.log(`${NAMES[a].padEnd(8)} v ${NAMES[b].padEnd(8)} rounds ${pc(r.share)}  first to five ${pc(setsWon(r.share))}  median ${r.median.toFixed(1)} s  first blood wins ${pc(r.blood)}`);
      }
    }
  },
  weapons({ rounds, seed, map, levels }) {
    for (const level of levels || [3, 2]) {
      console.log(`${NAMES[level]}s, each weapon against the sword`);
      for (const w of WEAPON_LIST) {
        const r = series({ level, weapon: w.key }, { level }, { bouts: 4, rounds: Math.ceil(rounds / 4), seed, map: map || 'shop' });
        console.log(`  ${w.key.padEnd(9)} ${pc(r.share)}  median ${r.median.toFixed(1)} s  first blood wins ${pc(r.blood)}`);
      }
    }
  },
  tricks({ rounds, seed }) {
    const all = [...TRICKS.map((trick) => ({ trick })), { level: 2 }, { level: 1 }];
    const name = (o) => o.trick || NAMES[o.level];
    console.log(`${'wins of'.padEnd(9)} v ${all.map((o) => name(o).padStart(8)).join(' ')}`);
    for (const a of all.slice(0, TRICKS.length)) {
      console.log(`${name(a).padEnd(9)}   ${all.map((b) => (a === b ? '       .' : pc(series(a, b, { bouts: 2, rounds: Math.ceil(rounds / 2), seed }).share).padStart(8))).join(' ')}`);
    }
  },
  kits({ rounds, seed }) {
    const names = Object.keys(BUILDS);
    const kit = (k) => fitKit(BUILDS[k], KITS.find((o) => o.key === 'full').budget);
    console.log(`${'wins of'.padEnd(9)} v ${names.map((k) => k.padStart(8)).join(' ')}   all`);
    for (const a of names) {
      let sum = 0;
      const row = names.map((b) => {
        if (a === b) return '       .';
        const { share } = series({ level: 3, kit: kit(a) }, { level: 3, kit: kit(b) }, { bouts: 2, rounds: Math.ceil(rounds / 2), seed });
        sum += share;
        return pc(share).padStart(8);
      });
      console.log(`${a.padEnd(9)}   ${row.join(' ')} ${pc(sum / (names.length - 1))}`);
    }
  },
  arenas({ rounds, seed }) {
    for (const level of [3, 2, 1, 0]) {
      const r = bout({ who: [level, level, level, level].map((l) => ({ level: l })), rounds, map: 'rotate', arms: 'all', seed });
      const own = Object.entries(r.deaths).filter(([k]) => /thames|road|fall|train|hand|sign|nicked/.test(k));
      console.log(`${NAMES[level].padEnd(8)} ${r.n} rounds of four, median ${r.median.toFixed(1)} s, died of the arena: ${own.map(([k, v]) => `${k} ${v}`).join(', ') || 'nobody'}`);
    }
  },
};

/** BLEED.gush=2 and so on, in the tables of this run only. */
export function tryOut(list) {
  const tables = { ...weapons, ...gear, ...injury, ...fighter, ...bots };
  for (const one of list.split(',')) {
    const [path, value] = one.split('=');
    const keys = path.split('.');
    const last = keys.pop();
    keys.reduce((o, k) => o[k], tables)[last] = +value;
  }
}

function report(r) {
  console.log(`${r.who.map((o) => o.trick || NAMES[o.level]).join(' v ')}  wins ${r.wins}  draws ${r.draws}`);
  console.log(`seconds per round: median ${r.median.toFixed(1)}, shortest ${r.times[0].toFixed(1)}, a quarter under ${r.times[r.n >> 2].toFixed(1)}, a quarter over ${r.times[(r.n * 3) >> 2].toFixed(1)}`);
  console.log(`first blood wins ${pc(r.blood)}, blood the winner has left ${(r.left / r.order.length).toFixed(0)}`);
  console.log('ends', JSON.stringify(r.how));
  console.log('per round', JSON.stringify(Object.fromEntries(Object.entries(r.seen).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, +(v / r.n).toFixed(1)]))));
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const args = {};
  for (let i = 2; i < process.argv.length; i += 2) args[process.argv[i].slice(2)] = process.argv[i + 1];
  const began = performance.now();
  if (args.try) tryOut(args.try);
  const levels = args.levels?.split(',').map(Number);
  const o = { rounds: +(args.rounds || 60), seed: +(args.seed || 1), map: args.map, levels };
  if (args.suite) SUITES[args.suite](o);
  else {
    const arm = (args.weapons || 'sword').split(',');
    const { budget } = KITS.find((k) => k.key === (args.kit || 'none'));
    const who = (levels || [3, 3]).map((level, i) => ({ level, weapon: arm[i % arm.length], kit: Bot.kitFor(o.seed * 10 + i, level, budget) }));
    report(bout({ ...o, who, map: args.map || 'shop', arms: args.arms || 'fists' }));
  }
  console.log(`${((performance.now() - began) / 1000).toFixed(1)} s`);
}
