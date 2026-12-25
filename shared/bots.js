// Computer players. They press the same buttons as people do and are held back in the same ways: they notice things
// late, they misjudge distances and timing, and they decide once per blow whether to parry, dodge, answer or step back.
// Their dice are seeded, so the same match always plays out the same way.
import { BTN, DT, PART, PART_COUNT, PHASE, TAU, clamp, lerp, wrapAngle } from './constants.js';
import { PUNCHES, WEAPON_LIST, blowOf, isMelee } from './weapons.js';
import { busAt, clearZone, pastTape, handAngles, nextSign, nextTrain, trainAt } from './maps.js';
import { AID, HYPE, REGION, REGION_OF, WOUND, madeOf } from './injury.js';
import { GEAR, SLOTS, coveredBy, fitKit, letsThrough } from './gear.js';
import { BUTT, CHARGE, CLIMB, STEP } from './fighter.js';
import { letsGo } from './life.js';

/**
 * What makes a level.
 *   react   seconds before anything new is noticed       slip    seconds by which timing goes wrong
 *   wobble  metres by which cuts go astray               side    how often the guard is turned to the right side
 *   smart   how often they pick what works best          care    how often they mind hazards
 *   counter, parry, dodge, block, away   how often a blow they saw is met that way; the rest are mistakes
 *   heavy, feint, kick, butt, toss, rush, chain   how often they choose to
 *   wary    how often they go in behind a guard, since nobody can see a quick cut in time to stop it
 *   pause   seconds between attacks, from and to         stamina    how much of it they want to have left before attacking
 *   aid     how readily they see to their wounds         hype    how readily they use their Hype
 *   weave   how often they move their head out of the way of a blow, with nothing in their hands
 *   rash    how often they bend down for a weapon with somebody standing right there
 *   begs    how often a second they ask for mercy        listens seconds they give somebody who is at theirs
 */
export const LEVELS = [
  {
    react: 0.42, slip: 0.16, wobble: 0.22, side: 0.15, smart: 0.1, care: 0.9, counter: 0, parry: 0.03, dodge: 0.06, block: 0.25, away: 0.18,
    heavy: 0.18, feint: 0, kick: 0.05, butt: 0.05, toss: 0.05, rush: 0, chain: 0.1, wary: 0.2, pause: [1, 2.1], stamina: 15, aid: 0.25, hype: 0.2,
    weave: 0.05, rash: 0.7, begs: 1.5, listens: 1.2,
  },
  {
    react: 0.32, slip: 0.1, wobble: 0.13, side: 0.45, smart: 0.5, care: 0.96, counter: 0, parry: 0.13, dodge: 0.14, block: 0.42, away: 0.08,
    heavy: 0.28, feint: 0.04, kick: 0.12, butt: 0.2, toss: 0.1, rush: 0.1, chain: 0.25, wary: 0.5, pause: [0.5, 1.2], stamina: 25, aid: 0.5, hype: 0.5,
    weave: 0.16, rash: 0.4, begs: 0.8, listens: 1.6,
  },
  {
    react: 0.24, slip: 0.05, wobble: 0.07, side: 0.76, smart: 0.78, care: 0.99, counter: 0.05, parry: 0.32, dodge: 0.18, block: 0.34, away: 0,
    heavy: 0.36, feint: 0.12, kick: 0.16, butt: 0.45, toss: 0.14, rush: 0.25, chain: 0.4, wary: 0.6, pause: [0.25, 0.8], stamina: 36, aid: 0.8, hype: 0.8,
    weave: 0.3, rash: 0.15, begs: 0.4, listens: 2,
  },
  {
    react: 0.18, slip: 0.025, wobble: 0.04, side: 0.94, smart: 0.97, care: 1, counter: 0.14, parry: 0.52, dodge: 0.2, block: 0.13, away: 0,
    heavy: 0.5, feint: 0.2, kick: 0.2, butt: 0.7, toss: 0.16, rush: 0.15, chain: 0.3, wary: 0.45, pause: [0.1, 0.45], stamina: 48, aid: 1, hype: 1,
    weave: 0.45, rash: 0.03, begs: 0, listens: 2.4,
  },
];

const NECK = PART_COUNT;
const RIGHT = 0; // sides a blow can come from, as guard angles of the defender
const ABOVE = Math.PI / 2;
const LEFT = Math.PI;
const BELOW = -Math.PI / 2;

/**
 * Cuts and stabs they know, as the attacker sees them. side: where the defender feels them coming from; part: what
 * they are meant for; worth: how much they are liked when nothing else matters; big: the same for a heavy blow.
 */
const MOVES = [
  { key: 'neckR', kind: 'slash', ax: 0.5, ay: 0.56, bx: -0.5, by: 0.56, side: LEFT, part: NECK, worth: 3, big: 4 },
  { key: 'neckL', kind: 'slash', ax: -0.5, ay: 0.56, bx: 0.5, by: 0.56, side: RIGHT, part: NECK, worth: 3, big: 4 },
  { key: 'chestR', kind: 'slash', ax: 0.5, ay: 0.3, bx: -0.5, by: 0.3, side: LEFT, part: PART.CHEST, worth: 1.8, big: 1 },
  { key: 'chestL', kind: 'slash', ax: -0.5, ay: 0.3, bx: 0.5, by: 0.3, side: RIGHT, part: PART.CHEST, worth: 1.8, big: 1 },
  { key: 'chop', kind: 'slash', ax: 0.05, ay: 0.95, bx: -0.05, by: 0, side: ABOVE, part: PART.HEAD, worth: 1.8, big: 1.5 },
  { key: 'arm', kind: 'slash', ax: -0.55, ay: 0.13, bx: 0.1, by: 0.13, side: RIGHT, part: PART.FORE_R, worth: 1.2, big: 0.8 },
  { key: 'legsR', kind: 'slash', ax: 0.5, ay: -0.35, bx: -0.5, by: -0.35, side: BELOW, part: PART.THIGH_L, worth: 1.6, big: 1 },
  { key: 'legsL', kind: 'slash', ax: -0.5, ay: -0.35, bx: 0.5, by: -0.35, side: BELOW, part: PART.THIGH_R, worth: 1.6, big: 1 },
  { key: 'head', kind: 'tap', ax: 0, ay: 0.72, bx: 0, by: 0, side: ABOVE, part: PART.HEAD, worth: 1, big: 2.5 },
  { key: 'throat', kind: 'tap', ax: 0, ay: 0.55, bx: 0, by: 0, side: ABOVE, part: NECK, worth: 1.2, big: 1 },
  { key: 'chest', kind: 'tap', ax: 0, ay: 0.32, bx: 0, by: 0, side: null, part: PART.CHEST, worth: 1.6, big: 0 },
  { key: 'heart', kind: 'tap', ax: 0.08, ay: 0.35, bx: 0, by: 0, side: null, part: PART.CHEST, worth: 0, big: 4 },
  { key: 'belly', kind: 'tap', ax: 0, ay: 0, bx: 0, by: 0, side: null, part: PART.PELVIS, worth: 1.4, big: 1 },
];
const BY_KEY = Object.fromEntries(MOVES.map((m) => [m.key, m]));

/** The same for bare hands. far: from further away than this it does not get there. */
const PUNCHING = [
  { key: 'straight', kind: 'tap', ax: 0, ay: 0.72, bx: 0, by: 0, side: ABOVE, part: PART.HEAD, worth: 4, big: 2.5, far: 1.5 },
  { key: 'body', kind: 'tap', ax: 0, ay: 0.3, bx: 0, by: 0, side: null, part: PART.CHEST, worth: 1.4, big: 0.6, far: 1.45 },
  { key: 'hookR', kind: 'slash', ax: 0.5, ay: 0.72, bx: -0.4, by: 0.72, side: LEFT, part: PART.HEAD, worth: 2.2, big: 3, far: 1.18 },
  { key: 'hookL', kind: 'slash', ax: -0.5, ay: 0.72, bx: 0.4, by: 0.72, side: RIGHT, part: PART.HEAD, worth: 2.2, big: 3, far: 1.18 },
  { key: 'ribsR', kind: 'slash', ax: 0.5, ay: 0.2, bx: -0.4, by: 0.2, side: LEFT, part: PART.CHEST, worth: 1.2, big: 1, far: 1.15 },
  { key: 'ribsL', kind: 'slash', ax: -0.5, ay: 0.2, bx: 0.4, by: 0.2, side: RIGHT, part: PART.CHEST, worth: 1.2, big: 1, far: 1.15 },
  { key: 'uppercut', kind: 'slash', ax: 0.02, ay: 0.1, bx: 0, by: 0.8, side: BELOW, part: PART.HEAD, worth: 1.6, big: 2.6, far: 1.05 },
  { key: 'overhand', kind: 'slash', ax: 0.15, ay: 1, bx: 0, by: 0.6, side: ABOVE, part: PART.HEAD, worth: 1.2, big: 2.2, far: 1.25 },
];
/** Bending down for a weapon and standing up again takes this long: they must be at least a step and a swing away. */
const ROOM = 1.7;

/** How long before a blow lands each way out of it has to begin, at the latest and at best. */
const DODGE_SHOT = 0.17; // and out of the way of a shot
const WAY = { back: [0.12, 0.17], into: [0.17, 0.22], across: [0.24, 0.29], duck: [0.12, 0.2], hop: [0.27, 0.32] };

/** How much they want each weapon. */
const VALUE = { fists: 0, knife: 4, machete: 5, umbrella: 5, bat: 5.5, pistol: 5.5, smg: 6, trimmer: 6, musket: 6.5, shotgun: 7, pike: 7, sword: 7.2, axe: 8 };

/** Numbers that look random but always come in the same order. */
class Dice {
  constructor(seed) {
    this.s = (seed * 48271 + 11) % 2147483647 || 1;
  }

  /** 0 up to 1. */
  roll() {
    this.s = (this.s * 16807) % 2147483647;
    return this.s / 2147483647;
  }

  chance(p) {
    return this.roll() < p;
  }

  from(a, b) {
    return a + (b - a) * this.roll();
  }
}

/** Which of the three buses is this: 0 north, 1 middle, 2 south? */
const laneAt = (z) => (z < -1.365 ? 0 : z > 1.365 ? 2 : 1);

export class Bot {
  /** seat: whose input it fills in. level: index into LEVELS. */
  constructor({ level, seat, seed }) {
    this.rank = clamp(level, 0, LEVELS.length - 1);
    this.level = LEVELS[this.rank];
    this.seat = seat;
    this.dice = new Dice(seed * 7919 + level + 1);
    this.body = null;
    // For the streets (streets.js), where nobody fights just because somebody is there:
    this.foes = null; // the only ones they fight: a list of body ids, null = everybody
    this.path = null; // which way they walk while there is nobody to fight: { mx, mz, yaw }
    this.#forget();
  }

  /**
   * What a bot puts on when a match allows this much weight: four numbers, see gear.js. The good ones look after
   * their neck and chest first, the others take whatever hangs nearest.
   */
  static kitFor(seed, level, budget) {
    const dice = new Dice(seed * 6007 + level * 131 + 7);
    const kit = SLOTS.map(() => 0);
    const order = [0, 1, 2, 3];
    if (!dice.chance(LEVELS[clamp(level, 0, LEVELS.length - 1)].smart)) order.sort((a, b) => ((a * 7 + seed) % 4) - ((b * 7 + seed) % 4));
    let left = budget;
    for (const i of order) {
      const fits = GEAR[SLOTS[i]].map((g, n) => n).filter((n) => n && GEAR[SLOTS[i]][n].weight <= left);
      if (!fits.length || dice.chance(0.12)) continue;
      kit[i] = fits[Math.floor(dice.roll() * fits.length)];
      left -= GEAR[SLOTS[i]][kit[i]].weight;
    }
    return fitKit(kit, budget);
  }

  #forget() {
    this.now = 0;
    this.target = null;
    this.seen = null; // the move of theirs we have noticed
    this.seenAt = 0; // and when we get to react to it
    this.plan = null; // what we do about it
    this.known = { guard: 0, angle: null, busy: 0 }; // what they are up to, as far as we have noticed
    this.changes = []; // and what we are about to notice
    this.heat = 0; // how thick and fast their blows have been coming lately
    this.sides = [null, null, null]; // and from which sides, the latest first
    this.heads = 0; // how much they have been using their head lately
    this.patient = 0; // until when we sit behind our guard and wait for an opening
    this.bounced = null; // our side of the last clash
    this.shy = false; // keeping away from a heavy blow that is being wound up?
    this.wary = this.dice.chance(this.level.wary); // going in behind a guard this time?
    this.expect = null; // and which side it covers
    this.ready = 0.4 + this.dice.roll() * 0.4; // when we may attack again
    this.cock = null; // the heavy blow being wound up: { move, until }
    this.fire = null; // a burst: { until }
    this.trick = false; // is the swing under way a feint?
    this.chained = null; // the last blow of ours that might have been followed up
    this.circle = this.dice.chance(0.5) ? 1 : -1;
    this.turnAt = 0;
    this.blockUntil = 0;
    this.blockAngle = null;
    this.held = 0; // buttons of the last step
    this.spring = null; // a leap being held down: { until, x, z }
    this.nursing = 0; // since when Grab has been held for first aid, 0 = it is not
    this.errand = null; // something to fetch: { p, grab }
    this.errandAt = 0;
    this.careless = false;
    this.lapse = 0; // how wrong we are about the next clock hand
    this.blood = 100;
  }

  /** Decides what to press this step. */
  think(match) {
    const { sim } = match;
    const f = this.seat.body;
    const input = this.seat.input;
    input.mx = 0;
    input.mz = 0;
    input.guard = null;
    this.press = 0;
    if (!f || !f.alive) {
      input.buttons = 0;
      return;
    }
    if (f !== this.body) {
      this.body = f;
      this.#forget();
    }
    this.sim = sim;
    this.now += DT;
    this.#choose();
    if (f.floor > 0) {
      if (this.dice.chance(this.level.begs * DT)) this.#tap(BTN.GRAB); // any button is a plea
    } else if ((match.phase === PHASE.FIGHT || this.target) && !this.#judge(f, input, match)) {
      if (this.path !== null && this.target === null) this.#stroll(f, input);
      else this.#act(f, input);
    }
    input.buttons = this.press;
    this.held = this.press;
  }

  // A button that has to be pressed afresh: let go for a step first if it is down.
  #tap(bit) {
    if (this.held & bit) return false;
    this.press |= bit;
    return true;
  }

  // Whom to fight: the nearest, unless somebody else is much nearer than the one we are busy with.
  #choose() {
    const { sim, body: f } = this;
    let best = null;
    let near = Infinity;
    for (const o of sim.fighters) {
      if (!o.alive || o.floor > 0 || (this.foes !== null && !this.foes.includes(o.id)) || !sim.enemies(f, o)) continue;
      let d = Math.hypot(o.pelvis.x - f.pelvis.x, o.pelvis.z - f.pelvis.z);
      if (o === this.target) d -= 1.2;
      if (o.target === f && o.act) d -= 0.5;
      if (d < near) {
        near = d;
        best = o;
      }
    }
    if (best !== this.target) {
      this.target = best;
      this.seen = null;
      this.plan = null;
      this.changes = [];
      this.known = { guard: 0, angle: null, busy: 0 };
    }
  }

  // Somebody we have beaten lies there and waits: hear them out, then do what our kind does. True while that is all
  // there is to do.
  #judge(f, input, match) {
    const streets = match.mode === 'streets';
    if ((match.mode !== 'life' && !streets) || f.busy) return false;
    const { sim } = this;
    const v = sim.fighters.find((o) => o.floor > 0 && o.mercy === f.id);
    if (!v) return false;
    const { target } = this;
    if (target && Math.hypot(target.pelvis.x - f.pelvis.x, target.pelvis.z - f.pelvis.z) < 4) return false; // not now
    const dx = v.pelvis.x - f.pelvis.x;
    const dz = v.pelvis.z - f.pelvis.z;
    const d = Math.hypot(dx, dz) || 0.01;
    input.target = v.id;
    input.yaw = Math.atan2(dx, dz);
    input.ax = 0;
    input.ay = 0;
    if (d > 1.15) {
      input.mx = (dx / d) * 0.7;
      input.mz = (dz / d) * 0.7;
    }
    if (d > 1.5 || v.floor > sim.mercy - this.level.listens || f.act) return true;
    const seat = streets ? null : match.owner(v);
    if (streets ? match.forgives(this.seat, v) : !seat || letsGo(this.rank, seat.life, v.begs)) this.#tap(BTN.GRAB);
    else input.gestures.push({ kind: 'slash', ax: 0.1, ay: 0.9, bx: -0.1, by: -0.1, yaw: input.yaw });
    return true;
  }

  // Nobody to fight: on their way, wherever that leads them. A wound comes first, and the hands are free for it.
  #stroll(f, input) {
    const { path } = this;
    this.cock = null;
    this.fire = null;
    this.spring = null;
    this.plan = null;
    input.target = -1;
    input.yaw = path.yaw;
    input.ax = 0;
    input.ay = 0.3;
    if (f.busy) {
      this.nursing = 0;
      return;
    }
    input.mx = path.mx;
    input.mz = path.mz;
    const job = f.inj.next(f.bleed);
    if (this.nursing === 0 && job && !f.act && f.hand !== 0 && !(this.held & BTN.GRAB) && !this.sim.reachable(f)) this.nursing = this.now;
    if (this.nursing === 0) return;
    if (job || this.now - this.nursing < AID.after + 0.05) this.press |= BTN.GRAB;
    else this.nursing = 0;
  }

  // ---------------------------------------------------------------- the whole of one step

  #act(f, input) {
    const foe = this.target;
    const px = f.pelvis.x;
    const pz = f.pelvis.z;
    let dx = -px;
    let dz = -pz;
    if (foe) {
      dx = foe.pelvis.x - px;
      dz = foe.pelvis.z - pz;
    }
    const d = Math.hypot(dx, dz) || 0.01;
    dx /= d;
    dz /= d;
    this.dir = [dx, dz];
    this.dist = d;
    input.target = foe ? foe.id : -1;
    input.yaw = Math.atan2(dx, dz);
    input.ax = 0;
    input.ay = 0.3;
    if (foe) this.#watch(f, foe);
    if (foe) this.#steel(f, foe);
    if (f.busy) {
      this.cock = null;
      this.fire = null;
      this.spring = null;
      this.nursing = 0;
      return;
    }

    const want = [0, 0];
    if (this.spring) {
      // On the way up: the button stays down and the stick where it was.
      if (this.now < this.spring.until && !(f.air > 0.05)) {
        this.press |= BTN.LEAP;
        input.mx = this.spring.x;
        input.mz = this.spring.z;
        return;
      }
      this.spring = null;
    }
    if (!f.grounded && !f.kicking) {
      this.#fly(f, want, foe);
      if (foe && !this.plan) this.#offend(f, foe, input, [0, 0]);
      input.mx = want[0];
      input.mz = want[1];
      return;
    }
    const dodging = this.#hazards(want);
    if (foe && !dodging) {
      if (!this.#defend(f, foe, input, want) && !this.#nurse(f, foe, want)) {
        this.#wander(f, foe, input, want);
        this.#fetch(f, want);
        this.#offend(f, foe, input, want);
      }
    }
    // Letting go of Grab too soon would throw the weapon away.
    if (this.nursing && this.now - this.nursing < AID.after + 0.05) this.press |= BTN.GRAB;
    if (this.spring || this.press & BTN.LEAP) {
      // The feet go where they were told to.
    } else this.#tread(f, want, foe);
    input.mx = want[0];
    input.mz = want[1];
  }

  // Everything about the other one reaches us a moment late.
  #watch(f, foe) {
    const { react } = this.level;
    const { act } = foe;
    const mine = act && ((act.phase !== 'recover' && ['slash', 'stab', 'boot', 'throw', 'butt', 'gun', 'saw'].includes(act.kind) && act.phase !== 'aim') || act.kind === 'crouch') && (act.aimedAt === undefined || act.aimedAt === f.id || act.aimedAt < 0);
    this.heat *= 1 - DT / 2.5;
    this.heads *= 1 - DT / 6;
    if (mine && act !== this.seen) {
      if (act.kind === 'butt') this.heads += 1;
      else if (act.kind !== 'crouch') this.heat += 1;
      this.expect = this.#habit(); // a guess: what it really is, we only see after a moment
      this.sides = [this.#sideOf(f, act), this.sides[0], this.sides[1]];
      // Somebody who swings away without a pause tires, and every blow that bounces off is an opening: let them.
      if (this.heat > 2 && this.dice.chance(this.level.smart)) this.patient = this.now + 1.4;
      this.seen = act;
      this.seenAt = this.now + react * this.dice.from(0.85, 1.25);
      this.plan = null;
    } else if (!mine && !foe.kicking) this.seen = null;
    const last = this.changes.length ? this.changes[this.changes.length - 1] : this.known;
    const guard = foe.guard > 0 ? 1 : 0;
    const turned = foe.guardAngle === null || last.angle === null ? foe.guardAngle !== last.angle : Math.abs(wrapAngle(foe.guardAngle - last.angle)) > 0.35;
    // 1 = winding up, 2 = seeing to a wound, 3 = bent down over a weapon, with their back up
    const busy = act?.kind === 'stoop' ? 3 : foe.aid > 0 ? 2 : act?.kind === 'cock' && foe.charge > 0 ? 1 : 0;
    if (guard !== last.guard || busy !== last.busy || (guard && turned)) this.changes.push({ at: this.now + react, guard, angle: guard ? foe.guardAngle : null, busy });
    while (this.changes.length && this.changes[0].at <= this.now) {
      this.known = this.changes.shift();
      // A heavy blow being wound up: a quick one now, and it never comes. But only if it gets there first, for in an exchange
      // the heavy one wins. From further off, or with a slow weapon: back, until it has missed.
      const wise = this.known.busy === 1 && this.dice.chance(this.level.smart);
      this.shy = wise && (this.dist > f.w.reach[1] || !this.#quicker(f, foe));
      if (wise && !this.shy) this.ready = Math.min(this.ready, this.now);
    }
  }

  // Would a quick blow of ours land before the one they are winding up could?
  #quicker(f, foe) {
    const mine = f.weapon ? blowOf(f.w) : PUNCHES.cross;
    const theirs = blowOf(foe.w);
    const left = (1 - foe.charge) * (CHARGE.full - CHARGE.start) + theirs.windup * (1 - CHARGE.cocked) + CHARGE.heave + theirs.strike * 0.5;
    return mine.windup + mine.strike * 0.5 < left - 0.05;
  }

  // Hype: for when it hurts, when we have been caught out, or when it is going badly.
  #steel(f, foe) {
    if (f.hype < HYPE.max || f.hyped > 0) return;
    const hurt = f.stun > 0.25 || f.limp > 0.2 || f.inj.gush !== 0 || f.cond.slack || f.cond.force < 1 || f.blood < Math.min(50, foe.blood - 12);
    if (hurt && this.dice.chance(this.level.hype * 4 * DT)) this.#tap(BTN.HYPE);
  }

  // ---------------------------------------------------------------- defence

  #defend(f, foe, input, want) {
    const L = this.level;
    // Something in flight?
    const shot = this.#incoming(f);
    if (shot && this.plan?.of !== shot.of) this.plan = this.#answer(f, foe, shot.of, shot.in, true);
    const act = this.seen;
    if (act && this.now >= this.seenAt && this.plan?.of !== act) {
      const left = this.#landing(foe, act);
      if (left > 0 && this.dist < this.#threat(foe, act)) this.plan = this.#answer(f, foe, act, left, false);
      else if (act.phase === 'recover') this.seen = null;
    }
    // Their blow has been stopped, one way or another: straight on to the answer.
    if ((foe.act?.kind === 'recoil' || foe.stun > 0.12) && !shot) {
      this.plan = null;
      this.blockUntil = 0;
    }
    // Nothing stops a running saw for long, and those who like to use their head must not come near: a step back, and
    // a cut for them to walk into.
    const crowd = foe.act?.kind === 'saw' ? foe.w.reach[1] + 0.25 : this.heads > 0.5 ? BUTT.range + 0.2 : 0;
    if (this.dist < crowd && foe.stun <= 0 && !f.act && this.dice.chance(L.smart * 8 * DT) && this.#nimble(f) && this.#backOff(want)) {
      this.ready = Math.min(this.ready, this.now + 0.1);
      return true;
    }
    const { plan } = this;
    if (plan && this.now > plan.land + 0.16) this.plan = null;
    else if (plan && this.#answering(f, foe, plan, input, want)) return true;
    // Just been hit: out of the way of the next one.
    const struck = this.blood - f.blood > 4;
    this.blood = f.blood;
    if (struck && !plan && this.dist < foe.w.reach[1] + 0.3 && this.dice.chance(L.dodge * 1.2) && this.#nimble(f) && this.#backOff(want)) return true;
    // A guard for no reason in particular, now and then, when somebody is close and we are not attacking.
    if (this.blockUntil > this.now && !this.cock) {
      this.#shield(f, input, this.blockAngle);
      this.#sway(want, 0.2);
      return true;
    }
    if (f.act?.kind === 'recoil' && foe.act?.kind === 'recoil' && this.bounced !== f.act) {
      // Two blades have met. Most people strike again at once, so those who know it get their guard up first.
      this.bounced = f.act;
      if (this.dice.chance(L.smart * 0.6)) {
        this.patient = this.now + 0.9;
        this.expect = this.#habit();
      }
    }
    if (f.act || this.dist > foe.w.reach[1] + 0.3 || foe.stun > 0 || foe.act?.kind === 'recoil') return false;
    if (this.patient > this.now && f.stamina > 12 && f.riposte <= 0) {
      this.#shield(f, input, this.expect);
      return true;
    }
    if (f.stamina > 40 && this.dice.chance(L.block * 0.35 * DT)) {
      this.blockUntil = this.now + this.dice.from(0.3, 0.9);
      const r = this.dice.roll();
      this.blockAngle = r < 0.3 ? null : r < 0.55 ? RIGHT : r < 0.8 ? LEFT : ABOVE;
    }
    return false;
  }

  // The guard goes up, towards the side they expect it from. Bare hands only go up: a direction would move the head.
  #shield(f, input, angle) {
    this.press |= BTN.BLOCK;
    input.guard = f.w.kind === 'fists' ? null : angle;
  }

  // Which way does the head go to let this blow pass? Under what comes across, beside what comes straight or from
  // above. null: it is not meant for the head, or we have not made it out.
  #lean(f, act) {
    if (!this.dice.chance(this.level.side)) return this.dice.chance(0.5) ? null : this.dice.chance(0.5) ? RIGHT : LEFT;
    const y = f.pelvis.y;
    const high = Math.max(act.a[1], act.b[1]) - y;
    if (act.punch === 'uppercut') return this.dice.chance(0.5) ? ABOVE : LEFT;
    if (act.kind !== 'slash') return high > 0.45 ? (this.circle > 0 || act.punch === '' ? LEFT : RIGHT) : null;
    if (Math.abs(act.a[1] - act.b[1]) > 0.5) return this.circle > 0 ? LEFT : RIGHT;
    return Math.min(act.a[1], act.b[1]) - y > 0.45 ? BELOW : null;
  }

  // What do we do about a blow that is on its way? Decided once. left: seconds until it lands.
  #answer(f, foe, of, left, flying) {
    const L = this.level;
    const slip = this.dice.from(-L.slip, L.slip);
    const land = this.now + left;
    const plan = { of, kind: 'none', at: this.now, land, angle: this.dice.chance(L.side) && !flying ? this.#sideOf(f, of) : null, x: 0, z: 0 };
    const melee = isMelee(f.w) && f.w.kind !== 'saw';
    const blow = !flying && (of.kind === 'slash' || of.kind === 'stab');
    let r = this.dice.roll();
    const take = (share) => {
      r -= share;
      return r < 0;
    };
    const free = (!f.act || f.act.kind === 'cock') && f.flinch <= 0;
    if (of.kind === 'gun') {
      // Nothing stops a bullet. Too soon, and the gun comes along; once it has clicked, a step aside gets out of its way.
      const s = this.circle * (this.#footing(this.dir[1] * this.circle, -this.dir[0] * this.circle) ? 1 : -1);
      if (f.stamina > 8 && take(L.parry + L.dodge * 1.2)) Object.assign(plan, { kind: 'step', x: this.dir[1] * s, z: -this.dir[0] * s, at: land - DODGE_SHOT + slip });
    } else if (blow && free && f.unarmed && f.stamina > 12 && left > 0.1 && take(L.weave)) {
      plan.angle = this.#lean(f, of);
      plan.kind = plan.angle === null ? 'block' : 'weave';
      plan.at = land - 0.18 + slip;
    } else if (blow && melee && free && f.stamina > 20 && (f.weapon || !foe.weapon) && left > 0.06 && take(L.counter)) {
      plan.kind = 'counter';
      plan.at = land - this.dice.from(0.06, 0.12) + slip;
    } else if (of.kind !== 'butt' && !flying && take(L.parry) && left > 0.03) {
      plan.kind = 'parry';
      plan.at = land - 0.09 + slip;
    } else if (f.stamina > 8 && take(L.dodge * (of.kind === 'butt' || of.kind === 'crouch' || (of.heavy && left > 0.15) ? 2.8 : 0.9))) this.#wayOut(f, of, left, plan, slip);
    else if (take(L.block) && (f.w.kind !== 'fists' || !foe.weapon) && of.kind !== 'butt') {
      // A heavy blow goes through a plain guard: whoever has not seen which side it comes from can only try to parry it.
      plan.kind = of.heavy && plan.angle === null && this.dice.chance(L.smart) ? 'parry' : 'block';
      plan.at = land - 0.09 + slip;
    }
    else if (flying && take(L.parry * 0.6)) {
      plan.kind = 'parry';
      plan.at = land - 0.09 + slip;
    } else if (take(L.away)) plan.kind = 'away';
    return plan;
  }

  // Which way out? Low cuts can be hopped over, high ones pass over a duck, and there is always a step: back, or
  // towards the side the blow comes from, where there is less of it to get past.
  #wayOut(f, act, left, plan, slip) {
    const [dx, dz] = this.dir;
    const smart = this.dice.chance(this.level.smart);
    const y = f.pelvis.y;
    const go = (kind, way, x = 0, z = 0) => {
      const [latest, best] = way;
      if (smart && left < latest) return false;
      if (kind === 'step' && !this.#footing(x, z)) return false;
      Object.assign(plan, { kind, x, z, at: plan.land - best + slip * 0.6 });
      return true;
    };
    if (act.kind === 'slash') {
      if (act.low && this.dice.chance(0.6) && go('hop', WAY.hop)) return;
      if (Math.min(act.a[1], act.b[1]) > y + 0.42 && this.dice.chance(0.6) && go('duck', WAY.duck)) return;
      const x = act.a[0] - act.b[0];
      const z = act.a[2] - act.b[2];
      const l = Math.hypot(x, z);
      if (l > 0.3 && this.dice.chance(0.45) && go('step', WAY.into, x / l, z / l)) return;
    } else if (act.kind === 'butt' && this.dice.chance(0.35) && go('duck', WAY.duck)) return;
    const s = this.circle;
    if (act.kind === 'crouch' || act.kind === 'throw' || act.kind === undefined || this.dice.chance(0.3)) {
      if (go('step', WAY.into, dz * s, -dx * s) || go('step', WAY.into, -dz * s, dx * s)) return;
    }
    if (go('step', WAY.back, -dx, -dz) || go('step', WAY.across, dz * s, -dx * s) || go('step', WAY.across, -dz * s, dx * s)) return;
    // Too late for any of that.
    plan.kind = act.kind === 'butt' ? 'away' : f.w.kind === 'fists' || this.dice.chance(this.level.parry) ? 'parry' : 'block';
    plan.at = plan.land - 0.09 + slip;
  }

  // Carries the plan out. True while there is nothing else to be done.
  #answering(f, foe, plan, input, want) {
    if (plan.kind === 'none' || plan.kind === 'done') return false;
    if (plan.kind === 'away') {
      this.#sway(want, -1);
      this.cock = null;
      return true;
    }
    if (plan.kind === 'block' || plan.kind === 'parry') {
      if (plan.kind === 'block' || this.now >= plan.at) this.#shield(f, input, plan.angle);
      else if (f.guard) return true;
      this.cock = null;
      this.#sway(want, plan.kind === 'block' ? -0.6 : -0.4);
      return true;
    }
    if (plan.kind === 'weave') {
      this.cock = null;
      if (this.now >= plan.at) {
        this.press |= BTN.BLOCK;
        input.guard = plan.angle;
        if (this.now > plan.land + 0.05) plan.kind = 'done';
      }
      return true;
    }
    if (plan.kind === 'counter') {
      this.cock = null;
      this.#sway(want, -0.2);
      if (this.now >= plan.at) {
        // Swung at the side it comes from, so that it goes on into the neck.
        const side = plan.angle ?? (this.dice.chance(0.5) ? LEFT : RIGHT);
        const c = Math.cos(side) * 0.5;
        const s = side === BELOW ? 0 : Math.sin(side) * 0.4;
        this.#strike({ kind: 'slash', ax: -c || -0.3, ay: 0.52 - s, bx: c || 0.3, by: 0.52 + s }, input);
        plan.kind = 'done';
      }
      return true;
    }
    // A dodge: the weight stays where it is until the very moment.
    if (this.now < plan.at) {
      if (this.cock) this.press |= BTN.HOLD;
      return true;
    }
    if (!this.#nimble(f)) {
      if (this.now > plan.at + 0.05) plan.kind = 'block';
      return true;
    }
    if (this.cock) this.press |= BTN.HOLD;
    const { kind } = plan;
    plan.kind = 'done';
    if (kind === 'step') return this.#step(want, plan.x, plan.z);
    if (kind === 'hop' || kind === 'leap') return this.#leap(want, plan.x, plan.z);
    return this.#tap(BTN.LEAP); // with the stick at rest: a duck
  }

  // Seconds until this blow lands, or less than 0 if it has.
  #landing(foe, act) {
    if (foe.kicking) return Math.max(0.05, (this.dist - 0.8) / 6.6);
    if (act.kind === 'crouch') return act.T.windup - act.t + Math.max(0.12, (this.dist - 0.8) / 6.6);
    if (act.kind === 'gun') return act.phase === 'windup' ? Math.max(act.T.windup - act.t, foe.shotCool) + this.dist / foe.w.speed : -1;
    // A saw has no moment of its own: it bites when it gets here. That is when it can be beaten aside, and it is heavy.
    if (act.kind === 'saw') return Math.max(act.phase === 'windup' ? act.T.windup - act.t : 0, (this.dist - foe.w.reach[1]) / Math.max(1.5, this.#closing(foe)));
    const at = act.T.strike * (act.kind === 'stab' ? 0.4 : 0.55); // when it touches: a point gets there sooner than an edge
    if (act.phase === 'windup') return act.T.windup - act.t + at;
    if (act.phase === 'strike') return at - act.t;
    return -1;
  }

  // How fast the two of us are coming together (m/s).
  #closing(foe) {
    const { vel } = this.body;
    return (vel[0] - foe.vel[0]) * this.dir[0] + (vel[2] - foe.vel[2]) * this.dir[1];
  }

  #threat(foe, act) {
    if (act.kind === 'crouch' || foe.kicking) return 4;
    if (act.kind === 'throw') return 12;
    if (act.kind === 'gun') return foe.w.key === 'shotgun' ? 6 : 16;
    if (act.kind === 'boot') return 1.4;
    if (act.kind === 'saw') return foe.w.reach[1] + 1.2;
    if (act.kind === 'butt') return BUTT.range + 0.3;
    return foe.w.reach[1] + (act.heavy ? 0.7 : 0.4);
  }

  // The side of us a blow comes from: 0 = our right, PI/2 = above, PI = our left, -PI/2 = the legs.
  #sideOf(f, act) {
    if (act.kind !== 'slash' && act.kind !== 'stab' && act.kind !== 'boot') return null;
    const { a, b } = act;
    const { r } = f.fr;
    const y = f.pelvis.y;
    if (act.kind !== 'slash') {
      if (a[1] < y - 0.1) return BELOW;
      return a[1] > y + 0.55 ? ABOVE : null;
    }
    if (Math.max(a[1], b[1]) < y - 0.05) return BELOW;
    return Math.atan2(a[1] - b[1], -((b[0] - a[0]) * r[0] + (b[2] - a[2]) * r[2]));
  }

  // The side their next blow will come from, if they always do the same or take turns, and if we have noticed. Or else
  // null: a plain guard.
  #habit() {
    const [a, b, c] = this.sides;
    const like = (p, q) => p !== null && q !== null && Math.abs(wrapAngle(p - q)) < 0.6;
    if (!this.dice.chance(this.level.smart)) return null;
    return like(a, b) ? a : like(a, c) ? b : null;
  }

  // The first flying weapon that is going to reach us, once we have had time to see it.
  #incoming(f) {
    const { sim, level } = this;
    const { x, y, z } = f.pelvis;
    let best = null;
    const look = (of, p, v, age) => {
      const speed = Math.hypot(v[0], v[1], v[2]);
      if (speed < 4 || age < level.react) return;
      const to = [x - p[0], y + 0.2 - p[1], z - p[2]];
      const along = (to[0] * v[0] + to[1] * v[1] + to[2] * v[2]) / speed;
      if (along < 0) return;
      const miss = Math.sqrt(Math.max(0, to[0] ** 2 + to[1] ** 2 + to[2] ** 2 - along * along));
      if (miss < 0.8 && along / speed < 0.6 && (!best || along / speed < best.in)) best = { of, in: along / speed };
    };
    for (const it of sim.items) if (it.flying && it.owner !== f.id) look(it, [it.body.x, it.body.y, it.body.z], [it.body.vx, it.body.vy, it.body.vz], sim.time - it.born + 0.17);
    return best;
  }

  // ---------------------------------------------------------------- first aid

  // Whatever bleeds is tied off as soon as they are too far away or too busy to mind. Lesser things can wait until
  // it is quiet.
  #nurse(f, foe, want) {
    const job = f.inj.next(f.bleed);
    const bad = f.inj.gush !== 0 || f.bleed > 2;
    const down = foe.limp > 0.2 || foe.stun > 0.6 || foe.aid > 0;
    const room = this.dist - foe.w.reach[1];
    if (this.nursing) {
      const near = room < 0.5 && !down;
      if (job && !near && !(this.seen && room < 0.8)) {
        this.press |= BTN.GRAB;
        this.#sway(want, -0.8);
        return true;
      }
      if (this.now - this.nursing < AID.after + 0.05) return false; // the button is held for us until then
      this.nursing = 0;
      return false;
    }
    if (!job || f.act || f.guard || f.hand === 0 || this.held & BTN.GRAB) return false;
    if (room < (down ? -0.4 : bad ? 0.9 : 2.2) || foe.act || foe.dash > 0 || f.inFace) return false;
    if (!this.dice.chance(this.level.aid * (bad ? 6 : 2) * DT) || this.sim.reachable(f)) return false;
    this.nursing = this.now;
    this.press |= BTN.GRAB;
    return true;
  }

  // ---------------------------------------------------------------- attack

  #offend(f, foe, input, want) {
    const { w } = f;
    if (this.errand && this.dist > 2.6) return;
    if (this.now < this.blockUntil) return;
    if (w.kind === 'gun' && (!f.weapon || f.weapon.ammo > 0)) return this.#shoot(f, foe, input, want);
    if (w.kind === 'saw') {
      if (f.weapon.fuel > 0) {
        // It eats stamina: with none left it is time to get away from whoever has waited for that.
        const on = f.act?.kind === 'saw';
        if (this.dist < 1.9 && f.stamina > (on ? 12 : 45)) this.press |= BTN.HOLD;
        this.#sway(want, on || f.stamina > 45 ? 1 : -1);
      } else if (f.inFace) this.#sway(want, -1);
      else this.#tap(BTN.GRAB); // it has run dry, but it still flies
      return;
    }
    if (w.kind === 'gun') {
      // Out of bullets: it still flies.
      if (this.dist < 5 && this.now > this.ready && this.#tap(BTN.GRAB)) this.ready = this.now + 0.5;
      return;
    }
    const L = this.level;
    // Reeling, bounced off a guard, on the floor or busy with a bandage: now or never.
    const open = foe.stun > 0.12 || (foe.act?.kind === 'recoil' && foe.act.t < 0.2 && f.act?.kind !== 'recoil') || this.known.busy > 1 || (foe.limp > 0 && foe.limp < 0.4);
    const quick = f.weapon ? w : PUNCHES.cross;
    const reach = w.reach[1];
    // How far apart we will be when a cut that starts now lands, if both of us carry on as we are.
    const [dx, dz] = this.dir;
    const closing = Math.max(f.vel[0] * dx + f.vel[2] * dz, 1.5) * 0.7 - (foe.vel[0] * dx + foe.vel[2] * dz);
    const later = this.dist - closing * (quick.windup + quick.strike * 0.5);

    if (this.cock) {
      // Winding up a heavy blow: hold it until it is worth letting go.
      const { cock } = this;
      input.ax = cock.move.ax;
      input.ay = cock.move.ay;
      this.#sway(want, this.dist > reach - 0.4 ? 1 : 0.1);
      const full = f.charge >= 0.98;
      if ((full && this.dist < reach + 0.1) || this.now > cock.until) {
        this.cock = null;
        if (this.dist < reach + 0.3) this.#strike(this.#openLine(cock.move), input);
        return;
      }
      this.press |= BTN.HOLD;
      return;
    }
    if (f.act && f.act.phase !== 'recover') {
      this.#sway(want, this.dist > this.#close(f) ? 1 : 0);
      // A feint: the swing they are about to parry never comes.
      if (this.trick && f.act.phase === 'windup' && f.act.t > f.act.T.windup * 0.45) {
        this.trick = false;
        this.press |= BTN.BLOCK;
        this.blockUntil = this.now + 0.12;
        this.blockAngle = null;
        this.ready = this.now + 0.3;
      }
      return;
    }
    if (f.riposte > 0.1 && later < reach) return this.#strike(this.#pick(f, foe), input);
    // One that lands is followed by the next while they are still flinching.
    if (f.act?.hit && this.chained !== f.act && f.stamina > 30) {
      this.chained = f.act;
      if (this.dice.chance(f.weapon ? L.chain : L.chain + 0.35)) this.ready = this.now; // fists come in twos and threes
    }
    if (!this.#keen(f, foe) || (this.now < this.ready && !open)) return;

    // Something for the ranges at which no blade reaches.
    if (this.dist > reach + 0.4) {
      const guarded = this.known.guard ? 3 : 1;
      if (this.dist < 3 && this.dist > 1.9 && f.stamina > 45 && this.#nimble(f) && !this.known.busy && this.dice.chance(L.kick * guarded * DT * 1.6) && this.#footing(dx, dz, this.dist) && this.#floorAt(dx, dz, 3.4)) {
        this.#leap(want, dx, dz);
        this.ready = this.now + 0.6;
        return;
      }
      if (this.dist > 3 && this.dist < 7 && f.weapon && w.throw && w.throw.stick && f.blood > 30 && !this.sim.reachable(f) && this.dice.chance(L.toss * DT * 0.5)) {
        input.ay = 0.32;
        this.#tap(BTN.GRAB);
        this.ready = this.now + 0.8;
        return;
      }
      // A quick step takes us in before they have thought about it.
      if (this.dist < reach + 1.1 && f.stamina > 50 && this.#nimble(f) && this.dice.chance(L.rush * (open ? 6 : reach < foe.w.reach[1] - 0.2 ? 9 : 1.5) * DT) && this.#footing(dx, dz, 1.2)) {
        this.#step(want, dx, dz);
        return;
      }
      // Wind up on the way in.
      if (this.dist < reach + 1.6 && f.stamina > 45 && this.dice.chance(L.heavy * DT * 2.2)) this.cock = { move: this.#pick(f, foe, true), until: this.now + 1.4 };
      return;
    }
    // Skull to skull: goes through any guard.
    if (this.dist < BUTT.range - 0.06 && f.stamina > 25 && this.dice.chance(L.butt * (this.known.guard ? 0.5 : 0.06)) && f.inFace && (f.weapon || !this.sim.reachable(f)) && this.#tap(BTN.GRAB)) {
      this.ready = this.now + 0.55;
      return;
    }
    if (later > reach - 0.15) return;
    if (open && f.stamina > 30 && foe.stun > 0.45) {
      this.cock = { move: this.#pick(f, foe, true), until: this.now + 0.8 };
      return;
    }
    if (this.known.guard && this.known.angle === null && this.dice.chance(L.smart * 0.5)) {
      this.cock = { move: this.#pick(f, foe, true), until: this.now + 1.1 }; // breaks a plain guard
      return;
    }
    if (!open && this.known.busy !== 1 && this.dice.chance(L.heavy * 0.4)) {
      this.cock = { move: this.#pick(f, foe, true), until: this.now + 1.2 };
      return;
    }
    this.trick = !open && this.dice.chance(L.feint);
    this.#strike(this.#pick(f, foe), input);
  }

  // What to aim at: a line their guard does not cover, a place their armour leaves bare, and what does the most harm to
  // somebody in their state, if we are clever enough to look for it.
  #pick(f, foe, heavy = false) {
    const { guard, angle } = this.known;
    const smart = this.dice.chance(this.level.smart);
    const { w } = f;
    const blow = blowOf(w);
    const near = this.dist < w.reach[0];
    const blunt = !w.sharp;
    const moves = f.weapon ? MOVES : PUNCHING;
    const flees = foe.vel[0] * this.dir[0] + foe.vel[2] * this.dir[1] > 2;
    let sum = 0;
    const odds = moves.map((m) => {
      const slash = m.kind === 'slash';
      let k = heavy ? m.big : m.worth;
      if (m.far && this.dist > m.far) k = 0;
      const force = slash ? blow.dmg / 27 : blow.stab / 24;
      k *= force * force;
      if (m.part === NECK && foe.off & 1) k = 0;
      if (m.part === NECK && slash && this.dist > w.reach[1] - 0.2) k *= 0.4;
      if (m.side === BELOW && this.dist > w.reach[1] - 0.3) k *= 0.2;
      if (slash && near) k *= 0.15;
      if (blunt && (m.key === 'heart' || m.key === 'throat')) k = 0;
      if (w.swat && slash) k *= 0.3;
      if (smart) {
        k *= this.#purpose(foe, m, { heavy, blunt, flees });
        if (this.known.busy === 3) k *= m.part === PART.CHEST || m.key === 'chop' ? 6 : 1; // the back, while it is up
        if (guard) {
          if (angle === null) k *= m.side === BELOW ? 4 : 0.5; // under it, or an uppercut through the middle
          else if (m.side === null) k *= 0.7;
          else k *= Math.abs(wrapAngle(m.side - angle)) > 1.95 ? 4 : m.side === BELOW && Math.abs(wrapAngle(angle + ABOVE)) > 1 ? 3 : 0.15;
        }
        // Armour: worth it only for as much as it lets through.
        const slot = foe.load > 0 ? coveredBy(foe.kit, m.part, true) : -1;
        if (slot >= 0) {
          const of = madeOf(blunt || (w.swat && slash) ? 'blunt' : slash ? 'cut' : 'stab');
          const lets = letsThrough(GEAR[SLOTS[slot]][foe.kit[slot]]);
          k *= ((of[0] * lets[0] + of[1] * lets[1] + of[2] * lets[2]) / (of[0] + of[1] + of[2])) ** 0.7;
        }
      }
      sum += k;
      return k;
    });
    let r = this.dice.roll() * sum;
    for (let i = 0; i < moves.length; i++) {
      r -= odds[i];
      if (r <= 0) return this.#mirrored(foe, moves[i]);
    }
    return moves[f.weapon ? 2 : 0];
  }

  // How much more (or less) this move is worth against somebody in their state.
  #purpose(foe, m, { heavy, blunt, flees }) {
    const { inj } = foe;
    const region = REGION_OF[m.part];
    if (m.side === BELOW) return (flees ? 3 : 1) * (inj.wounds & (blunt ? WOUND.BONE_LEG_R | WOUND.BONE_LEG_L : WOUND.TENDON_LEG_R | WOUND.TENDON_LEG_L) ? 0.7 : 1.2);
    // The hand that holds the weapon: a cut tendon and one more knock, and it is gone.
    if (m.key === 'arm') return foe.weapon ? (foe.cond.slack ? 1.6 : 1.3) : 0.4;
    // What has been begun is worth finishing: a neck half through, a head that has had a few.
    if (m.part === NECK && m.kind === 'slash') return 1.1 + foe.hurt[PART.HEAD] * 0.6;
    if (region === REGION.HEAD) return blunt ? 1 + inj.harm[2][REGION.HEAD] / 14 : 1.2 + inj.harm[1][REGION.HEAD] / 10;
    if (m.key === 'belly') return inj.gush & (1 << REGION.BELLY) ? 0.5 : 1.5;
    return 1;
  }

  // The weapon arm is on the other side of somebody who fights with their left.
  #mirrored(foe, m) {
    if (m.key !== 'arm' || foe.hand > 0) return m;
    return { ...m, ax: -m.ax, bx: -m.bx, side: LEFT };
  }

  // The guard may have moved while we were winding up.
  #openLine(move) {
    const { guard, angle } = this.known;
    if (!this.body.weapon) return move;
    if (!guard || angle === null || move.side === null || Math.abs(wrapAngle(move.side - angle)) > 1.13 || !this.dice.chance(this.level.smart)) return move;
    const from = move.side === LEFT ? 'neckL' : 'neckR';
    return Math.abs(wrapAngle(BY_KEY[from].side - angle)) > 1.95 ? BY_KEY[from] : BY_KEY.legsR;
  }

  #strike(m, input) {
    const { wobble, pause, wary } = this.level;
    const x = this.dice.from(-wobble, wobble);
    const y = this.dice.from(-wobble, wobble);
    input.gestures.push({ kind: m.kind, ax: m.ax + x, ay: m.ay + y, bx: m.bx + x, by: m.by + y * 0.5, yaw: input.yaw });
    this.ready = this.now + 0.35 + this.dice.from(pause[0], pause[1]);
    this.wary = this.dice.chance(wary);
    this.expect = this.#habit();
  }

  #shoot(f, foe, input, want) {
    const { w } = f;
    const { wobble, pause } = this.level;
    const best = w.key === 'shotgun' ? 2 : 4;
    this.#sway(want, this.dist > best + 1 ? 0.8 : this.dist < best - 1 ? -0.8 : 0, 0.7);
    if (this.dist < 1.2 && this.now > this.ready) return this.#strike(BY_KEY.chestR, input);
    const from = [f.chest.x, f.chest.y, f.chest.z];
    if (this.dist > (w.key === 'shotgun' ? 4.5 : 14) || !this.sim.ground.clear(from, [foe.chest.x, foe.chest.y, foe.chest.z])) return;
    if (this.now > this.ready) {
      const k = 1.4 + this.dist * 0.25;
      this.aim = [this.dice.from(-wobble, wobble) * k, 0.3 + this.dice.from(-wobble, wobble) * k];
      if (w.auto) this.fire = { until: this.now + this.dice.from(0.4, 0.8) };
      else input.gestures.push({ kind: 'tap', ax: this.aim[0], ay: this.aim[1], bx: 0, by: 0, yaw: input.yaw });
      this.ready = this.now + Math.max(w.cool, 0.2) + this.dice.from(pause[0], pause[1]) * 0.7 + (w.auto ? 0.8 : 0);
    }
    if (this.fire) {
      if (this.now > this.fire.until) this.fire = null;
      else {
        this.press |= BTN.HOLD;
        input.ax = this.aim[0];
        input.ay = this.aim[1];
      }
    }
  }

  // Never at our own feet.
  // ---------------------------------------------------------------- moving about

  /** Adds a step towards (1) or away from (-1) the enemy, and sideways. */
  #sway(want, ahead, side = 0) {
    const [dx, dz] = this.dir;
    want[0] = dx * ahead - dz * side * this.circle;
    want[1] = dz * ahead + dx * side * this.circle;
  }

  /** Would a tap on Dodge do anything? */
  #nimble(f) {
    const { act } = f;
    return f.leapCool <= 0 && f.grounded && f.legs > 0 && !(act && (act.phase === 'strike' || act.kind === 'recoil' || act.kind === 'crouch' || act.kind === 'butt'));
  }

  #step(want, x, z) {
    want[0] = x;
    want[1] = z;
    return this.#tap(BTN.LEAP);
  }

  // A quick step back, or to the side if there is nothing to stand on behind us.
  #backOff(want) {
    const [dx, dz] = this.dir;
    if (this.#footing(-dx, -dz)) return this.#step(want, -dx, -dz);
    return this.#footing(dz * this.circle, -dx * this.circle) && this.#step(want, dz * this.circle, -dx * this.circle);
  }

  // Dodge has to be held for a leap. Without a direction it is a hop on the spot.
  #leap(want, x, z) {
    want[0] = x;
    want[1] = z;
    if (!this.#tap(BTN.LEAP)) return false;
    this.spring = { until: this.now + STEP.hold + 0.08, x, z };
    return true;
  }

  /** Is there something to land on this far away? */
  #floorAt(x, z, d) {
    const { sim, body: f } = this;
    const hit = sim.ground.floor(f.pelvis.x + x * d, f.pelvis.z + z * d, f.ground.y + 0.6);
    return hit !== null && hit.y > f.ground.y - 0.6;
  }

  /** Is there floor all the way along a step in this direction, and nothing about to come past? */
  #footing(x, z, far = 1.5) {
    const { sim, body: f } = this;
    const feet = f.ground.y;
    for (let d = Math.min(0.5, far); ; d = Math.min(far, d + 0.5)) {
      const px = f.pelvis.x + x * d;
      const pz = f.pelvis.z + z * d;
      const hit = sim.ground.floor(px, pz, feet + 0.6);
      if (hit === null || hit.y < feet - 0.5) return false;
      if (sim.map.key === 'tube' && Math.abs(pz) < 1.9 && this.#train() < 2) return false;
      if (d >= far) return true;
    }
  }

  /** Seconds until a train is here, 0 while one is passing. */
  #train() {
    const { t } = this.sim;
    return trainAt(t) ? 0 : nextTrain(t).in;
  }

  #wander(f, foe, input, want) {
    if (this.now > this.turnAt) {
      this.turnAt = this.now + this.dice.from(0.7, 2.2);
      // Out near the edge, the way round that leads back to the middle.
      const inward = f.pelvis.x * this.dir[1] - f.pelvis.z * this.dir[0] > 0 ? 1 : -1;
      const out = Math.hypot(f.pelvis.x, f.pelvis.z) > 2.5;
      if (out && this.dice.chance(this.level.care * 0.8)) this.circle = inward;
      else if (this.dice.chance(0.5)) this.circle = -this.circle;
    }
    if (this.shy && !f.act && !this.cock && this.dist < foe.w.reach[1] + 1) return this.#sway(want, -1, 0.3);
    // Stay out of their reach until it is time to go in. Then go all the way.
    if (this.#keen(f, foe)) {
      const over = this.dist - this.#close(f);
      this.#sway(want, over > 0 ? 1 : over < -0.2 ? -0.9 : -0.2, 0.15);
      if (this.wary && !f.act && !this.cock && foe.stun <= 0 && this.dist > f.w.reach[1] - 0.2 && this.dist < foe.w.reach[1] + 0.6) this.#shield(f, input, this.expect);
      return;
    }
    const gap = this.dist - Math.max(foe.w.reach[1], 1.6) - 0.7;
    this.#sway(want, clamp(gap * 1.5, -0.9, 0.9), Math.abs(gap) < 0.8 ? 0.6 : 0.2);
  }

  /**
   * As near as we want to get: a blade needs room to swing, out of reach of a headbutt is a good place to be, and
   * those who look for it stay where they can reach and the other one cannot.
   */
  #close(f) {
    const { w } = f;
    if (!isMelee(w)) return 1.3;
    const near = Math.max(0.95, (w.reach[0] + w.reach[1]) / 2);
    const theirs = this.target ? this.target.w.reach[1] : 0;
    return lerp(near, Math.max(near, Math.min(w.reach[1] - 0.25, theirs + 0.3)), this.level.smart);
  }

  /** Is it our turn to attack? */
  #keen(f, foe) {
    if (f.act || this.cock) return true;
    const open = foe.stun > 0.12 || f.riposte > 0 || this.known.busy > 1;
    if (this.shy && this.known.busy === 1 && !open) return false;
    return open || (this.now > this.ready - 0.15 && f.stamina > this.level.stamina);
  }

  // A better weapon, or a doner when it hurts.
  #fetch(f, want) {
    if (this.now > this.errandAt) {
      this.errandAt = this.now + 0.4;
      this.errand = this.#wish(f);
    }
    const e = this.errand;
    if (!e) return;
    const dx = e.p[0] - f.pelvis.x;
    const dz = e.p[2] - f.pelvis.z;
    const d = Math.hypot(dx, dz);
    if (e.grab && d < 1.1) {
      const found = this.sim.reachable(f);
      if (found && found.item && !e.rash && !this.#room(f)) {
        if (f.weapon) this.errand = null;
        return; // it means bending down with the back open: not while they stand there. Stay near it and fight.
      }
      if (found) this.#tap(BTN.GRAB);
      this.errand = null;
      return;
    }
    if (d < 0.3) {
      this.errand = null;
      return;
    }
    // Not with somebody's blade at our throat, unless we have nothing to answer with.
    if (this.dist < 2.4 && f.weapon && !e.urgent) return;
    want[0] = dx / d;
    want[1] = dz / d;
  }

  /** Would there be time to bend down for something and stand up again before they are here? */
  #room(f) {
    const foe = this.target;
    if (!foe) return true;
    return this.dist > foe.w.reach[1] + ROOM || foe.stun > 0.7 || foe.limp > 0.4 || foe.aid > 0 || foe.bent || !foe.faces([f.pelvis.x, 0, f.pelvis.z]);
  }

  #wish(f) {
    const { sim } = this;
    const { x, z } = f.pelvis;
    let best = null;
    let score = 0.6;
    const consider = (p, value, grab, urgent) => {
      const d = Math.hypot(p[0] - x, p[2] - z);
      const theirs = this.target ? Math.hypot(p[0] - this.target.pelvis.x, p[2] - this.target.pelvis.z) : 9;
      const s = value - d * 0.55 - (theirs < d - 1 ? 1.5 : 0);
      if (s > score) {
        score = s;
        best = { p, grab, urgent, rash: false };
      }
    };
    const empty = f.weapon && f.weapon.w.kind === 'gun' && f.weapon.ammo <= 0;
    const have = empty ? 1 : VALUE[f.w.key];
    sim.map.pads.forEach((spot, i) => {
      if (sim.pads[i].w >= 0) consider(sim.ground.place(spot), VALUE[WEAPON_LIST[sim.pads[i].w].key] - have + 1, true, !f.weapon);
    });
    for (const it of sim.items) {
      if (it.flying || it.host?.f || (it.w.kind === 'gun' && it.ammo <= 0) || it.body.y < -0.6) continue;
      consider([it.body.x, it.body.y, it.body.z], VALUE[it.w.key] - have + 1, true, !f.weapon);
    }
    if (f.blood < 60 || f.lost.length) {
      sim.map.doners.forEach((spot, i) => {
        if (sim.doners[i].on) consider(sim.ground.place(spot), 3 + (100 - f.blood) * 0.06 + f.lost.length * 2, false, f.blood < 35);
      });
    }
    if (best && this.dice.chance(this.level.rash * 0.4)) best.rash = true;
    return best;
  }

  // Trains, clock hands, low bridges and the feds. True when nothing else matters right now.
  #hazards(want) {
    const { sim, body: f, level } = this;
    const { key } = sim.map;
    const { t } = sim;
    const { x, z } = f.pelvis;
    const zone = clearZone(sim.map, t, sim.fedsStart);
    if (zone.on && pastTape(zone, x, z) > -0.8) {
      const d = Math.hypot(x, z) || 1;
      want[0] = -x / d;
      want[1] = -z / d;
      if (pastTape(zone, x, z) > 0.1) return true;
    }
    if (key === 'tube') {
      const soon = this.#train() < 2.8;
      if (soon !== this.warned) {
        this.warned = soon;
        this.careless = !this.dice.chance(level.care);
      }
      if (soon && !this.careless && Math.abs(z) < 2.4) {
        want[0] = 0;
        want[1] = Math.sign(z) || 1;
        return true;
      }
    } else if (key === 'ben' && f.grounded) {
      const r = Math.hypot(x, z);
      const a = Math.atan2(-z, x);
      const hands = handAngles(t);
      for (const [hand, reach, speed] of [['minute', 8.4, hands.speed], ['hour', 5.6, hands.speed / 2.6]]) {
        if (r > reach || r < 0.8 || speed < 0.05) continue;
        // The hands turn clockwise: their angle goes down until it reaches ours.
        const gap = (((hands[hand] - a) % TAU) + TAU) % TAU;
        const arrive = gap / speed;
        if (arrive > 1.2) continue;
        if (arrive > 0.7) {
          this.lapse = this.dice.chance(level.care) ? this.dice.from(-level.slip, level.slip) * 0.8 : 1;
          continue;
        }
        // Straight up, so that the feet are highest when it passes.
        if (arrive < 0.42 + this.lapse && arrive > 0.12 && f.leapCool <= 0) return this.#leap(want, 0, 0);
      }
    } else if (key === 'bus') {
      const s = nextSign(t);
      const lane = laneAt(z);
      const mine = s.lanes.includes(lane) && s.in < 1.7 && s.in > -0.4;
      if (mine !== this.warned) {
        this.warned = mine;
        this.careless = !this.dice.chance(level.care);
      }
      if (mine && !this.careless) {
        const to = lane === 1 ? (z >= 0 ? 2 : 0) : 1;
        if (s.in < 0.4) {
          this.#tap(BTN.FLOP); // too late to change buses: duck
          return true;
        }
        const goal = busAt(to, t)[1];
        want[0] = 0;
        want[1] = Math.sign(goal - z);
        return true;
      }
    }
    return false;
  }

  // In the air there is a little steering left: away from wherever there is nothing to land on.
  #fly(f, want, foe) {
    const { ground } = this.sim;
    const { x, y, z } = f.pelvis;
    const feet = y - 0.92;
    const drop = Math.max(0, feet - f.ground.y);
    const time = (f.vel[1] + Math.sqrt(f.vel[1] ** 2 + 36 * drop)) / 18;
    let best = -1;
    // Nine choices: let it fly, or push one of eight ways.
    for (let i = 0; i < 9; i++) {
      const a = (i / 8) * TAU;
      const px = i === 8 ? 0 : Math.cos(a);
      const pz = i === 8 ? 0 : Math.sin(a);
      const lx = x + f.vel[0] * time + px * 4.5 * time * time;
      const lz = z + f.vel[2] * time + pz * 4.5 * time * time;
      let score = i === 8 ? 0.4 : foe ? (px * this.dir[0] + pz * this.dir[1]) * 0.3 : 0;
      for (const [ox, oz] of [[0, 0], [0.4, 0], [-0.4, 0], [0, 0.4], [0, -0.4]]) {
        const hit = ground.floor(lx + ox, lz + oz, f.ground.y + 1);
        if (hit && hit.y > f.ground.y - 0.6) score += ox || oz ? 1 : 3;
      }
      if (score > best) {
        best = score;
        want[0] = px;
        want[1] = pz;
      }
    }
  }

  // Looks where it is going: never over an edge, and leaps a gap when there is something on the other side.
  #tread(f, want, foe) {
    const l = Math.hypot(want[0], want[1]);
    if (l < 0.05 || !f.grounded) return;
    if (l > 1) {
      want[0] /= l;
      want[1] /= l;
    }
    const { x, y, z } = f.pelvis;
    const feet = f.ground.y;
    const { ground, map } = this.sim;
    if (map.key === 'bus' && laneAt(z) !== laneAt(z + want[1] * 0.6)) {
      // Not onto a roof that is about to pass under a low bridge.
      const s = nextSign(this.sim.t);
      if (s.in < 1.9 && s.in > -0.4 && s.lanes.includes(laneAt(z + want[1] * 0.6))) want[1] = 0;
      if (Math.hypot(want[0], want[1]) < 0.05) return;
    }
    const ux = want[0] / Math.min(l, 1);
    const uz = want[1] / Math.min(l, 1);
    const calm = map.key !== 'tube' || this.#train() > 3;
    const safe = (d, vx, vz) => {
      const hit = ground.floor(x + vx * d, z + vz * d, y + 0.3);
      return hit !== null && hit.y > feet - (calm ? 1.4 : 0.6);
    };
    const step = ground.floor(x + ux * 0.6, z + uz * 0.6, y + 1.2);
    if (step && step.y > feet + 0.6 && step.y < feet + 1.3) {
      // Out of a pit one climbs by walking on; onto anything else it takes a leap.
      if (feet > -CLIMB.deep && f.stamina > 20 && f.leapCool <= 0) this.#leap(want, ux, uz);
      return;
    }
    const speed = Math.hypot(f.vel[0] - f.ground.vx, f.vel[2] - f.ground.vz);
    if (safe(0.45 + speed * 0.12, ux, uz)) return;
    // Over there, or not at all.
    const far = ground.floor(x + ux * 2.4, z + uz * 2.4, y + 0.6);
    const across = foe && ux * this.dir[0] + uz * this.dir[1] > 0.2;
    if ((across || this.warned) && far && far.y > feet - 0.4 && f.stamina > 24) {
      if (f.leapCool <= 0) this.#leap(want, ux, uz); // the step it begins with takes us to the edge
      return;
    }
    // Slide along the edge instead.
    for (const turn of [0.9, -0.9, 1.6, -1.6, 2.4, -2.4]) {
      const c = Math.cos(turn);
      const s = Math.sin(turn);
      const vx = ux * c - uz * s;
      const vz = ux * s + uz * c;
      if (!safe(0.8, vx, vz)) continue;
      want[0] = vx * 0.8;
      want[1] = vz * 0.8;
      return;
    }
    want[0] = 0;
    want[1] = 0;
  }
}
