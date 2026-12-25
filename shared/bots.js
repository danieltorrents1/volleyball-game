// Computer players. They press the same buttons as people do and are held back in the same ways: they notice things
// late, they misjudge distances and timing, and they decide once per blow whether to parry, block or step back.
// Their dice are seeded, so the same match always plays out the same way.
import { BTN, DT, PHASE, TAU, clamp, wrapAngle } from './constants.js';
import { WEAPONS, WEAPON_LIST, isMelee } from './weapons.js';
import { busAt, clearZone, fogDepth, handAngles, nextSign, nextTrain, trainAt } from './maps.js';

/**
 * What makes a level. react: seconds before anything new is noticed; slip: seconds by which parries are mistimed;
 * wobble: metres by which cuts go astray; block, parry, away: how often a blow they saw is met that way; side: how
 * often the guard is turned to the right side; heavy, feint, kick, toss: how often they choose to; pause: seconds
 * between attacks, from and to; puff: how much of it they want to have left before attacking; smart: how often they pick the line that is open; care: how often they mind hazards.
 */
export const LEVELS = [
  { react: 0.42, slip: 0.16, wobble: 0.2, block: 0.3, parry: 0.03, away: 0.15, side: 0.15, heavy: 0.18, feint: 0, kick: 0.05, toss: 0.05, pause: [0.9, 1.9], puff: 15, smart: 0.1, care: 0.75 },
  { react: 0.32, slip: 0.1, wobble: 0.13, block: 0.5, parry: 0.12, away: 0.2, side: 0.4, heavy: 0.26, feint: 0.04, kick: 0.12, toss: 0.1, pause: [0.5, 1.2], puff: 25, smart: 0.4, care: 0.9 },
  { react: 0.24, slip: 0.055, wobble: 0.08, block: 0.5, parry: 0.32, away: 0.12, side: 0.7, heavy: 0.32, feint: 0.12, kick: 0.2, toss: 0.16, pause: [0.25, 0.8], puff: 35, smart: 0.75, care: 0.97 },
  { react: 0.18, slip: 0.03, wobble: 0.045, block: 0.36, parry: 0.55, away: 0.07, side: 0.92, heavy: 0.34, feint: 0.2, kick: 0.24, toss: 0.2, pause: [0.1, 0.55], puff: 40, smart: 0.95, care: 1 },
];

/** Cuts and stabs they know, as the attacker sees them. side: where the defender feels them coming from. */
const MOVES = [
  { key: 'neckR', kind: 'slash', ax: 0.5, ay: 0.56, bx: -0.5, by: 0.56, side: Math.PI, worth: 3 },
  { key: 'neckL', kind: 'slash', ax: -0.5, ay: 0.56, bx: 0.5, by: 0.56, side: 0, worth: 3 },
  { key: 'chestR', kind: 'slash', ax: 0.5, ay: 0.3, bx: -0.5, by: 0.3, side: Math.PI, worth: 2 },
  { key: 'chestL', kind: 'slash', ax: -0.5, ay: 0.3, bx: 0.5, by: 0.3, side: 0, worth: 2 },
  { key: 'chop', kind: 'slash', ax: 0.05, ay: 0.95, bx: -0.05, by: 0, side: Math.PI / 2, worth: 2 },
  { key: 'legsR', kind: 'slash', ax: 0.5, ay: -0.35, bx: -0.5, by: -0.35, side: -Math.PI / 2, worth: 1.6 },
  { key: 'legsL', kind: 'slash', ax: -0.5, ay: -0.35, bx: 0.5, by: -0.35, side: -Math.PI / 2, worth: 1.6 },
  { key: 'head', kind: 'tap', ax: 0, ay: 0.72, bx: 0, by: 0, side: Math.PI / 2, worth: 2 },
  { key: 'chest', kind: 'tap', ax: 0, ay: 0.32, bx: 0, by: 0, side: null, worth: 2 },
];

/** How much they want each weapon. */
const VALUE = { fists: 0, knife: 4, kettle: 4.5, umbrella: 5, bat: 5.5, pistol: 5.5, smg: 6, trimmer: 6, musket: 6.5, shotgun: 7, pike: 7, rocket: 7, sword: 7.2, axe: 8 };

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

export class Bot {
  /** seat: whose input it fills in. level: index into LEVELS. */
  constructor({ level, seat, seed }) {
    this.level = LEVELS[clamp(level, 0, LEVELS.length - 1)];
    this.seat = seat;
    this.dice = new Dice(seed * 7919 + level + 1);
    this.body = null;
    this.#forget();
  }

  #forget() {
    this.now = 0;
    this.target = null;
    this.seen = null; // the move of theirs we have noticed
    this.seenAt = 0; // and when we get to react to it
    this.plan = null; // what we do about it
    this.known = { guard: 0, angle: null }; // their guard, as far as we have noticed
    this.changes = []; // and what we are about to notice
    this.ready = 0.4 + this.dice.roll() * 0.4; // when we may attack again
    this.cock = null; // the heavy blow being wound up: { move, until }
    this.fire = null; // a burst: { until }
    this.circle = this.dice.chance(0.5) ? 1 : -1;
    this.turnAt = 0;
    this.blockUntil = 0;
    this.blockAngle = null;
    this.held = 0; // buttons of the last step
    this.errand = null; // something to fetch: { p, grab }
    this.errandAt = 0;
    this.careless = false;
    this.lapse = 0; // how wrong we are about the next clock hand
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
    this.#choose(match);
    if (match.phase === PHASE.FIGHT || this.target) this.#act(f, input);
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
      if (!o.alive || !sim.enemies(f, o)) continue;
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
      this.known = { guard: 0, angle: null };
    }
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
    if (foe) this.#watch(foe);
    if (f.busy) {
      this.cock = null;
      this.fire = null;
      return;
    }

    const want = [0, 0];
    const dodging = this.#hazards(want);
    if (foe && !dodging) {
      if (!this.#defend(f, foe, input, want)) {
        this.#wander(f, foe, want);
        this.#fetch(f, want);
        this.#offend(f, foe, input, want);
      }
    }
    this.#tread(f, want, foe);
    input.mx = want[0];
    input.mz = want[1];
  }

  // Everything about the other one reaches us a moment late.
  #watch(foe) {
    const { react } = this.level;
    const { act } = foe;
    const mine = act && (act.kind === 'slash' || act.kind === 'stab' || act.kind === 'boot' || act.kind === 'crouch' || act.kind === 'throw') && (act.aimedAt === undefined || act.aimedAt === this.body.id || act.aimedAt < 0);
    if (mine && act !== this.seen) {
      this.seen = act;
      this.seenAt = this.now + react * this.dice.from(0.85, 1.25);
      this.plan = null;
    } else if (!mine && !foe.kicking) this.seen = null;
    const last = this.changes.length ? this.changes[this.changes.length - 1] : this.known;
    const guard = foe.guard > 0 ? 1 : 0;
    const turned = foe.guardAngle === null || last.angle === null ? foe.guardAngle !== last.angle : Math.abs(wrapAngle(foe.guardAngle - last.angle)) > 0.35;
    if (guard !== last.guard || (guard && turned)) this.changes.push({ at: this.now + react, guard, angle: guard ? foe.guardAngle : null });
    while (this.changes.length && this.changes[0].at <= this.now) this.known = this.changes.shift();
  }

  // ---------------------------------------------------------------- defence

  #defend(f, foe, input, want) {
    const L = this.level;
    // Something in flight?
    const shot = this.#incoming(f);
    if (shot && this.plan?.of !== shot.of) {
      this.plan = { of: shot.of, ...this.#answer(f, true), land: this.now + shot.in, angle: null };
    }
    const act = this.seen;
    if (act && this.now >= this.seenAt && this.plan?.of !== act) {
      const left = this.#landing(foe, act);
      if (left > 0 && this.dist < this.#threat(foe, act)) this.plan = { of: act, ...this.#answer(f, false), land: this.now + left, angle: this.dice.chance(L.side) ? this.#sideOf(f, foe, act) : null };
      else if (act.phase === 'recover') this.seen = null;
    }
    const { plan } = this;
    if (plan) {
      if (plan.until === undefined) plan.until = plan.land + 0.16;
      if (this.now > plan.until) this.plan = null;
      else if (plan.kind === 'parry') {
        if (this.now >= plan.land - 0.09 + plan.slip) this.press |= BTN.BLOCK;
        else if (f.guard) return true;
        input.guard = plan.angle;
        this.cock = null;
        this.#sway(want, -0.4);
        return true;
      } else if (plan.kind === 'block') {
        this.press |= BTN.BLOCK;
        input.guard = plan.angle;
        this.cock = null;
        this.#sway(want, -0.6);
        return true;
      } else if (plan.kind === 'away') {
        this.#sway(want, -1);
        if (plan.of.kind === 'crouch') this.#sway(want, 0, 1);
        this.cock = null;
        return true;
      }
    }
    // Somebody winds up for a big one: interrupt them if we can reach, or get out of reach.
    if (foe.act?.kind === 'cock' && foe.charge > 0.25 && this.dice.chance(0.04) && this.dist > foe.w.reach[1] - 0.2) this.#sway(want, -1);
    // Keep a guard up now and then when somebody is close and we are not attacking.
    if (this.blockUntil > this.now && !this.cock) {
      this.press |= BTN.BLOCK;
      input.guard = this.blockAngle;
      this.#sway(want, 0.2);
      return true;
    }
    if (!f.act && this.dist < foe.w.reach[1] + 0.3 && f.puff > 40 && this.dice.chance(L.block * 0.35 * DT)) {
      this.blockUntil = this.now + this.dice.from(0.3, 0.9);
      const r = this.dice.roll();
      this.blockAngle = r < 0.3 ? null : r < 0.55 ? 0 : r < 0.8 ? Math.PI : Math.PI / 2;
    }
    return false;
  }

  // What do we do about a blow that is on its way? Decided once.
  #answer(f, flying) {
    const L = this.level;
    const r = this.dice.roll();
    const slip = this.dice.from(-L.slip, L.slip);
    if (f.puff < 12) return { kind: 'away', slip };
    if (r < L.parry * (flying ? 0.6 : 1)) return { kind: 'parry', slip };
    if (r < L.parry + L.block && f.w.kind !== 'fists') return { kind: 'block', slip };
    if (r < L.parry + L.block + L.away) return { kind: 'away', slip };
    return { kind: 'none', slip };
  }

  // Seconds until this blow lands, or less than 0 if it has.
  #landing(foe, act) {
    if (foe.kicking) return Math.max(0.05, (this.dist - 0.8) / 6.6);
    if (act.kind === 'crouch') return act.T.windup - act.t + Math.max(0.12, (this.dist - 0.8) / 6.6);
    if (act.phase === 'windup') return act.T.windup - act.t + act.T.strike * 0.5;
    if (act.phase === 'strike') return act.T.strike * 0.5 - act.t;
    return -1;
  }

  #threat(foe, act) {
    if (act.kind === 'crouch' || foe.kicking) return 4;
    if (act.kind === 'throw') return 12;
    if (act.kind === 'boot') return 1.4;
    return foe.w.reach[1] + (act.heavy ? 0.7 : 0.4);
  }

  // The side of us a blow comes from: 0 = our right, PI/2 = above, PI = our left, -PI/2 = the legs.
  #sideOf(f, foe, act) {
    if (act.kind === 'crouch' || act.kind === 'throw') return null;
    const { a, b } = act;
    const r = f.fr.r;
    const y = f.pelvis.y;
    if (act.kind !== 'slash') {
      if (a[1] < y - 0.1) return -Math.PI / 2;
      return a[1] > y + 0.55 ? Math.PI / 2 : null;
    }
    if (Math.max(a[1], b[1]) < y - 0.05) return -Math.PI / 2;
    return Math.atan2(a[1] - b[1], -((b[0] - a[0]) * r[0] + (b[2] - a[2]) * r[2]));
  }

  // The first bullet or flying weapon that is going to reach us, once we have had time to see it.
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
    for (const s of sim.shots) if (s.owner !== f.id && (s.team < 0 || s.team !== f.team)) look(s, s.p, [s.d[0] * s.v, s.d[1] * s.v, s.d[2] * s.v], s.age);
    for (const it of sim.items) if (it.flying && it.owner !== f.id) look(it, [it.body.x, it.body.y, it.body.z], [it.body.vx, it.body.vy, it.body.vz], sim.time - it.born + 0.17);
    return best;
  }

  // ---------------------------------------------------------------- attack

  #offend(f, foe, input, want) {
    const { w } = f;
    if (this.errand && this.dist > 2.6) return;
    if (this.now < this.blockUntil) return;
    if (w.kind === 'gun' && (!f.weapon || f.weapon.ammo > 0)) return this.#shoot(f, foe, input, want);
    if (w.kind === 'bomb') return this.#lob(f, foe, input);
    if (w.kind === 'saw') {
      if (this.dist < 1.7 && f.weapon.fuel > 0) this.press |= BTN.HOLD;
      this.#sway(want, 1);
      if (f.weapon.fuel <= 0) this.#tap(BTN.GRAB);
      return;
    }
    if (w.kind === 'gun') {
      // Out of bullets: it still flies.
      if (this.dist < 5 && this.now > this.ready && this.#tap(BTN.GRAB)) this.ready = this.now + 0.5;
      return;
    }
    const L = this.level;
    const open = foe.stun > 0.12 || (foe.act?.kind === 'recoil' && foe.act.t < 0.2);
    const reach = w.reach[1];
    // How far apart we will be when a cut that starts now lands, if both of us carry on as we are.
    const [dx, dz] = this.dir;
    const closing = Math.max(f.vel[0] * dx + f.vel[2] * dz, 1.5) * 0.7 - (foe.vel[0] * dx + foe.vel[2] * dz);
    const later = this.dist - closing * (w.windup + w.strike * 0.5);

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
    if (f.riposte > 0.15 && later < reach) return this.#strike(this.#pick(foe), input);
    if (!this.#keen(f, foe) || (this.now < this.ready && !open)) return;

    // Something for the ranges at which no blade reaches.
    if (this.dist > reach + 0.4) {
      if (this.dist < 3.4 && this.dist > 1.9 && f.puff > 45 && f.grounded && this.dice.chance(L.kick * (this.known.guard ? 3 : 1) * DT * 1.6)) {
        this.#sway(want, 1);
        this.kickAt = this.now;
        this.#tap(BTN.LEAP);
        this.ready = this.now + 0.6;
        return;
      }
      if (this.dist > 3 && this.dist < 7 && f.weapon && w.throw && w.throw.stick && f.blood > 30 && !this.sim.reachable(f) && this.dice.chance(L.toss * DT * 0.5)) {
        input.ay = 0.32;
        this.#tap(BTN.GRAB);
        this.ready = this.now + 0.8;
        return;
      }
      // Wind up on the way in.
      if (this.dist < reach + 1.6 && f.puff > 45 && this.dice.chance(L.heavy * DT * 2.2)) this.cock = { move: this.#pick(foe), until: this.now + 1.4 };
      return;
    }
    if (later > reach - 0.15) return;
    if (open && f.puff > 30 && foe.stun > 0.45) {
      this.cock = { move: this.dice.chance(0.6) ? MOVES[0] : MOVES[1], until: this.now + 0.8 };
      return;
    }
    if (this.known.guard && this.known.angle === null && this.dice.chance(L.smart * 0.5)) {
      this.cock = { move: this.#pick(foe), until: this.now + 1.1 }; // breaks a plain guard
      return;
    }
    if (!open && this.dice.chance(L.heavy * 0.4)) {
      this.cock = { move: this.#pick(foe), until: this.now + 1.2 };
      return;
    }
    this.trick = !open && this.dice.chance(L.feint);
    this.#strike(this.#pick(foe), input);
  }

  // A line their guard does not cover, if we are clever enough to look for one.
  #pick(foe) {
    const { guard, angle } = this.known;
    const smart = this.dice.chance(this.level.smart);
    const { w } = this.body;
    const near = this.dist < w.reach[0];
    let sum = 0;
    const odds = MOVES.map((m) => {
      let k = m.worth;
      if (m.key.startsWith('neck') && (foe.off & 1 || this.dist > w.reach[1] - 0.2)) k *= 0.4;
      if (m.key.startsWith('legs') && this.dist > w.reach[1] - 0.3) k *= 0.2;
      if (m.kind === 'tap' && !w.sharp) k *= 0.25;
      if (m.kind === 'slash' && near) k *= 0.15;
      if (smart && guard) {
        if (angle === null) k *= m.side === -Math.PI / 2 ? 4 : 0.5;
        else if (m.side === null) k *= 0.7;
        else k *= Math.abs(wrapAngle(m.side - angle)) > 1.95 ? 4 : m.side === -Math.PI / 2 && Math.abs(wrapAngle(angle + Math.PI / 2)) > 1 ? 3 : 0.15;
      }
      sum += k;
      return k;
    });
    let r = this.dice.roll() * sum;
    for (let i = 0; i < MOVES.length; i++) {
      r -= odds[i];
      if (r <= 0) return MOVES[i];
    }
    return MOVES[2];
  }

  // The guard may have moved while we were winding up.
  #openLine(move) {
    const { guard, angle } = this.known;
    if (!guard || angle === null || move.side === null || Math.abs(wrapAngle(move.side - angle)) > 1.13 || !this.dice.chance(this.level.smart)) return move;
    return MOVES.find((m) => m.side !== null && Math.abs(wrapAngle(m.side - angle)) > 1.95) || move;
  }

  #strike(m, input) {
    const { wobble, pause } = this.level;
    const x = this.dice.from(-wobble, wobble);
    const y = this.dice.from(-wobble, wobble);
    input.gestures.push({ kind: m.kind, ax: m.ax + x, ay: m.ay + y, bx: m.bx + x, by: m.by + y * 0.5, yaw: input.yaw });
    this.ready = this.now + 0.35 + this.dice.from(pause[0], pause[1]);
  }

  #shoot(f, foe, input, want) {
    const { w } = f;
    const { wobble, pause } = this.level;
    const best = w.key === 'shotgun' ? 2 : w.key === 'rocket' ? 5 : 4;
    this.#sway(want, this.dist > best + 1 ? 0.8 : this.dist < best - 1 ? -0.8 : 0, 0.7);
    if (this.dist < 1.2 && this.now > this.ready) return this.#strike(MOVES[2], input);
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

  #lob(f, foe, input) {
    if (this.now < this.ready || this.dist < 2.6 || this.dist > 7) return;
    input.gestures.push({ kind: 'tap', ax: 0, ay: -0.4, bx: 0, by: 0, yaw: input.yaw });
    this.ready = this.now + 1.6;
  }

  // ---------------------------------------------------------------- moving about

  /** Adds a step towards (1) or away from (-1) the enemy, and sideways. */
  #sway(want, ahead, side = 0) {
    const [dx, dz] = this.dir;
    want[0] = dx * ahead - dz * side * this.circle;
    want[1] = dz * ahead + dx * side * this.circle;
  }

  #wander(f, foe, want) {
    if (this.now > this.turnAt) {
      this.turnAt = this.now + this.dice.from(0.7, 2.2);
      if (this.dice.chance(0.5)) this.circle = -this.circle;
    }
    // Stay out of their reach until it is time to go in. Then go all the way.
    if (this.#keen(f, foe)) {
      this.#sway(want, this.dist > this.#close(f) ? 1 : -0.2, 0.15);
      return;
    }
    const gap = this.dist - Math.max(foe.w.reach[1], 1.6) - 0.7;
    this.#sway(want, clamp(gap * 1.5, -0.9, 0.9), Math.abs(gap) < 0.8 ? 0.6 : 0.2);
  }

  /** As near as we want to get: a blade needs room to swing. */
  #close(f) {
    const { w } = f;
    return isMelee(w) ? Math.max(1, w.reach[0] + 0.45) : 1.3;
  }

  /** Is it our turn to attack? */
  #keen(f, foe) {
    if (f.act || this.cock) return true;
    const open = foe.stun > 0.12 || f.riposte > 0;
    return open || (this.now > this.ready - 0.15 && f.puff > this.level.puff);
  }

  // A better weapon, or a cup of tea when it hurts.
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
      if (this.sim.reachable(f)) this.#tap(BTN.GRAB);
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
        best = { p, grab, urgent };
      }
    };
    const empty = f.weapon && f.weapon.w.kind === 'gun' && f.weapon.ammo <= 0;
    const have = empty ? 1 : VALUE[f.w.key];
    sim.map.pads.forEach((spot, i) => {
      if (sim.pads[i].w >= 0) consider(sim.ground.place(spot), VALUE[WEAPON_LIST[sim.pads[i].w].key] - have + 1, true, !f.weapon);
    });
    for (const it of sim.items) {
      if (it.flying || it.fuse || it.host?.f || (it.w.kind === 'gun' && it.ammo <= 0) || it.body.y < -0.6) continue;
      consider([it.body.x, it.body.y, it.body.z], VALUE[it.w.key] - have + 1, true, !f.weapon);
    }
    if (f.blood < 60 || f.lost.length) {
      sim.map.tea.forEach((spot, i) => {
        if (sim.tea[i].on) consider(sim.ground.place(spot), 3 + (100 - f.blood) * 0.06 + f.lost.length * 2, false, f.blood < 35);
      });
    }
    return best;
  }

  // Trains, clock hands, low bridges and fog. True when nothing else matters right now.
  #hazards(want) {
    const { sim, body: f, level } = this;
    const { key } = sim.map;
    const { t } = sim;
    const { x, y, z } = f.pelvis;
    const zone = clearZone(sim.map, t, sim.fogStart);
    if (zone.on && fogDepth(zone, x, z) > -0.8) {
      const d = Math.hypot(x, z) || 1;
      want[0] = -x / d;
      want[1] = -z / d;
      if (fogDepth(zone, x, z) > 0.1) return true;
    }
    if (key === 'tube') {
      const danger = trainAt(t) ? 0 : nextTrain(t).in;
      const soon = danger < 2.6;
      if (soon !== this.warned) {
        this.warned = soon;
        this.careless = !this.dice.chance(level.care);
      }
      if (soon && !this.careless && Math.abs(z) < 2.3) {
        const s = Math.sign(z) || 1;
        want[0] = 0;
        want[1] = s;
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
        if (arrive > 0.6) {
          this.lapse = this.dice.chance(level.care) ? this.dice.from(-level.slip, level.slip) : 1;
          continue;
        }
        if (arrive < 0.24 + this.lapse && arrive > 0.06) {
          // Jump towards the hand, so that it is over sooner.
          want[0] = -z / r;
          want[1] = x / r;
          this.#tap(BTN.LEAP);
          return true;
        }
      }
    } else if (key === 'bus') {
      const s = nextSign(t);
      const lane = z < -1.65 ? 0 : z > 1.65 ? 2 : 1;
      const mine = s.lanes.includes(lane) && s.in < 1.5 && s.in > -0.4;
      if (mine !== this.warned) {
        this.warned = mine;
        this.careless = !this.dice.chance(level.care);
      }
      if (mine && !this.careless) {
        const to = lane === 1 ? (z >= 0 ? 2 : 0) : 1;
        if (s.in < 0.35) {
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

  // Looks where it is going: never over an edge, and jumps a gap when there is something on the other side.
  #tread(f, want, foe) {
    const l = Math.hypot(want[0], want[1]);
    if (l < 0.05 || !f.grounded) return;
    if (l > 1) {
      want[0] /= l;
      want[1] /= l;
    }
    const { x, y, z } = f.pelvis;
    const feet = f.ground.y;
    const { ground, map, t } = this.sim;
    const ux = want[0] / Math.min(l, 1);
    const uz = want[1] / Math.min(l, 1);
    const calm = map.key !== 'tube' || nextTrain(t).in > 2.4;
    const safe = (d, vx, vz) => {
      const hit = ground.floor(x + vx * d, z + vz * d, y + 0.3);
      return hit !== null && hit.y > feet - (calm ? 1.4 : 0.6);
    };
    // Out of a pit: up against its wall, then a leap.
    const step = ground.floor(x + ux * 0.6, z + uz * 0.6, y + 1.2);
    if (step && step.y > feet + 0.6 && step.y < feet + 1.3) {
      if (f.puff > 20) this.#tap(BTN.LEAP);
      return;
    }
    if (safe(0.45 + Math.hypot(f.vel[0], f.vel[2]) * 0.12, ux, uz)) return;
    // Over there, or not at all.
    const far = ground.floor(x + ux * 2.6, z + uz * 2.6, y + 0.6);
    const across = foe && ux * this.dir[0] + uz * this.dir[1] > 0.2;
    if ((across || this.warned) && far && far.y > feet - 0.4 && f.puff > 20) {
      if (!safe(0.35, ux, uz)) this.#tap(BTN.LEAP); // from the very edge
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
