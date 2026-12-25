// One fighter: a ragdoll whose muscles are always on. The physics engine moves eleven rigid parts; this
// file decides where they should be (feet, trunk, arms, weapon), lets go of them when they are knocked
// out or cut off, and runs the moves: wind-up, strike, guard, step, duck, leap, headbutt, shoot, throw, first aid.
//
// Who hits whom is decided in sim.js, what that does to a body in injury.js; the shapes of the moves come from pose.js.
import { BTN, GRAVITY, HAND, PART, PARTS, PART_COUNT, TARGETS, clamp, lerp, smooth, wrapAngle } from './constants.js';
import { PUNCHES, WEAPONS, blowOf, lever } from './weapons.js';
import { AID, HYPE, Injuries, REGION_OF, WOUND, condition } from './injury.js';
import { brace, crumple, sink } from './fall.js';
import { CARE, craftOf, noPerks } from './grind.js';
import { GAIT, WALK, WALLS } from './gait.js';
import { meant, newIntent } from './intent.js';
import { GEAR, NO_KIT, SLOTS, WEIGHT } from './gear.js';
import { GRIPS } from './grip.js';
import { Body, Joint } from './physics.js';
import { BRANCH, FOREARM, ORDER, SHIN, THIGH, UPPER_ARM, limb } from './rig.js';
import {
  add, cross, dist, distXZ, dot, len, mad, mix, norm, qConj, qLog, qMix, qMul, qNorm, qRot, qX, qY, qZ, qZY, scale, set, setQ, sub, yawDir, yawOf,
} from './math3.js';
import {
  CARRY, blendHand, blendHold, coatHold, elbowPole, freeHand, guardHold, gunHold, limitHand, makeFrame, makeHold, onBack, pivotOf, punchHold, readyHold, slashEase, slashHold, slashPole,
  pointUp, stabHold, stabPole, stabReach, throwHold, throwPole, trunk, turnAside, twoHanded,
} from './pose.js';

export const MOVE = {
  run: 4.8, strafe: 3.9, back: 3.2, // m/s
  accel: 44, airAccel: 9,
  hip: 0.92, // height of the pelvis when standing ready
  leapUp: 5.8, leapOut: 6.6, leapFar: 3.3, leapTime: 0.46, leapCool: 0.65, leapStamina: 12, // on top of the step it begins with
  turn: 10, // rad/s
};
export const STAMINA = { max: 100, regen: 25, wait: 0.45, guardRegen: 7, hold: 7, feint: 6 };
/**
 * Seconds of parry after pressing Block, how late in them counts as spot on, and the least time between two that
 * count; radians off the right side for a strong and for a useless guard.
 */
export const GUARD = { parry: 0.2, spotOn: 0.09, again: 0.45, side: 1.13, wrong: 1.95 };
/**
 * Seconds of holding before a blow gains weight and until it is full; `heave`: how much longer a full one takes to come down;
 * `cocked`: the share of the wind-up it has already done by then. What a full one costs on top: `cost` in stamina, `after` in
 * time to recover (both as a share of the quick one), and `pace`: how fast one still walks with the weapon drawn back.
 */
export const CHARGE = { start: 0.14, full: 0.62, max: 2.2, heave: 0.11, cocked: 0.35, cost: 1, after: 0.6, pace: 0.5 };
/** A tap on Dodge with the stick pushed: a quick step that way. Held longer than `hold`, it becomes a leap. No magic: the body has to be gone. */
export const STEP = { hold: 0.12, time: 0.19, speed: 6.2, grip: 120, cool: 0.36, stamina: 12 };
/**
 * Where there is nothing below, the feet find the edge: nobody walks or steps over it, or is nudged over it. It takes a leap, or a
 * shove faster than `holds` m/s, or being knocked off one's feet. look: metres ahead, and more per m/s; grip: how hard they brake.
 */
export const EDGE = { look: 0.3, ahead: 0.07, holds: 3.4, grip: 80 };
/** Out of a pit (its floor at least `deep` below that of the arena) by walking at its side for `push` seconds, `lame` with one leg. */
export const CLIMB = { deep: 0.5, high: 1.35, push: 0.14, lame: 0.5, lasts: 0.75, out: 2.4 };
/**
 * Water to the hips. From `deep` metres on it counts in full: pace, step, out: what is left of walking and of a quick step, and what the step costs; drag:
 * how it brakes a fall (1/s); high: how far up one gets out of it, the side of a boat is 1.65 above the bed.
 */
export const WATER = { deep: 0.6, pace: 0.5, step: 0.65, cost: 1.6, drag: 5, high: 1.75 };
/** With the stick at rest: a duck. */
export const DUCK = { time: 0.42, down: 0.38, bend: 0.95, stamina: 7, cool: 0.24 };
/**
 * Dropkick: seconds of crouch, and how far into it the line is fixed: a step aside after that gets out of its way. Then in the air
 * before the boots go out and before they hurt; then time on the floor after a miss.
 */
export const KICK = { crouch: 0.22, sure: 0.07, up: 4.4, tuck: 0.08, reach: 0.09, miss: 0.25, range: 3.6 };
/** Headbutt: beats a guard and a parry, loses to any blow and to a step back. */
export const BUTT = { range: 1.08, reach: 1.02, windup: 0.42, strike: 0.1, recover: 0.24, miss: 0.55, stamina: 15 };
/** A dodge that lets a blow pass within `gap` metres, begun at most `fresh` seconds ago, opens the attacker up for `lasts` seconds. */
export const SHAVE = { gap: 0.42, fresh: 0.36, lasts: 0.65 };
/** A cut begun at most `window` seconds before theirs lands, and swung within `angle` radians of the side it comes from, beats it aside. */
export const COUNTER = { window: 0.16, angle: 0.75, stamina: 6 };
/**
 * Boxing. With bare hands up, the guard's direction moves the head instead: to a side (`tilt`), back (`pull`) or down
 * and under (`roll`, and the knees give by `dip`). It gets out of the way of a punch or a blade if it comes at the
 * right moment: for `fresh` seconds their blow still goes where the head was. Only one every `again` seconds counts,
 * so that nobody can simply keep swaying. `combo`: how soon one hand has to follow the other to be a combination, and
 * `flow`: the share of the wind-up it then takes.
 */
export const BOX = { tilt: 0.78, pull: 0.6, roll: 0.86, dip: 0.34, fresh: 0.34, again: 0.5, stamina: 5, combo: 0.9, flow: 0.65 };
/**
 * Bending down for a weapon: seconds until the hand has it, and until we stand again; `sure`: how long we can still
 * change our mind; `open`: share of the way up during which we can neither guard nor dodge; how deep the hips and the
 * back go; how far in front of the hips it has to lie, and how fast the feet get us there; how fast (rad/s)
 * we can turn round while still bent; how many times harder a blow in the back goes in.
 */
export const STOOP = { down: 0.48, up: 0.52, sure: 0.15, open: 0.7, dip: 0.5, bend: 1.32, near: 0.36, speed: 3.2, turn: 3, back: 2 };
/**
 * The weapon in the coat, the fists down: how people walk about in the open district. Seconds it takes to draw it and to put it away, the
 * share of that until the hand has it; `quiet`: so long after the last blow, given or taken, before it can be put away. Whoever is struck
 * like that loses at most `first` blood by it, has the weapon out and cannot be hurt for `shelter` seconds.
 */
export const AWAY = { draw: 0.35, tuck: 0.4, grasp: 0.42, quiet: 1.5, first: 12, shelter: 0.7 };
/**
 * Walking about. ease: seconds from the fighting stance into it. sway: how quickly the trunk leans into a turn, head: how quickly the head looks round
 * (1/s), quick: m/s with which a foot goes up or down when the ground turns out to be higher or lower than it looked. up, off: m/s² that they set off with, at a stroll and at a jog; stop: that they slow down
 * with, and more per m/s; turn: rad/s they turn round with, standing and at a jog. step: metres that the ground may drop without anybody falling;
 * high: the highest step up; deep: whoever strolls takes a drop of more than this for an edge, unless they push on for `push` seconds.
 */
const EASY = { ease: 0.25, sway: 18, head: 9, quick: 2.5, up: 8, off: 11, stop: 9, more: 0.9, turn: 8, jog: 4.4, step: 1.55, high: 0.43, deep: 0.6, push: 0.55 };
/**
 * Walls, for those who walk about. off: so far from the middle of the hips they stay; high: what is lower is no wall but a step, head: what begins higher they
 * walk under, stairs: what is lower than this may be the next one of several steps; near: metres that they look ahead, and more: seconds on top of it;
 * straight: when more than this share of their way leads right at it they walk up to it and stop, unless they get past it with `round` metres to one side; most: and
 * they never turn away by more than this (radians); stop: m/s² they slow down with, late: by so many m/s the body
 * lags behind what they mean to do, and least: with so many m/s at least they go round something;
 * climb: m/s that they rise on stairs.
 */
const SHY = { off: 0.3, high: 0.445, head: 1.75, stairs: 1.6, near: 0.5, more: 0.35, straight: 0.87, round: 0.7, most: 1.3, stop: 8, late: 0.7, least: 0.9, climb: 1.5 };
/** A foot that stands on its ball: metres from the ankle to there, forwards and down; how long a leg gets. */
const BALL = { ahead: 0.125, sole: 0.075, leg: 0.856 };
const PALMS = 0.088; // two hands side by side on a haft are this far apart
const STRETCH = 0.565; // how far a hand reaches without being torn off what it holds
const SWIVEL = 15; // rad/s that an elbow swings round at most
const INSIDE = 0.34; // a stab from close up begins with the blade this far beside its target
const BODY = 0.26; // the point of a weapon that is only carried stays this far from the middle of whoever stands in front of it
const PLACES = 9; // so many places on a haft are tried for the second hand
const SHOULDER = 0.2; // the hand that reaches hangs this far to one side
const SHOULDERS = { out: Math.abs(PARTS[PART.ARM_R].fromParent[0]), up: PARTS[PART.ARM_R].fromParent[1] };
/**
 * Somebody lying on the ground is further down than an arm is long, so whoever strikes at them goes down on bent knees as far
 * as the weapon in hand makes them. tall: height of a standing shoulder; near: how much of the reach may point downwards;
 * most: lower than this the hips do not go; bend: radians of leaning over for every metre of it.
 */
const KNEEL = { tall: 1.36, near: 0.62, most: 0.5, bend: 1.7 };
const SAW = 0.42; // how far from the shoulder the disc cutter is held at somebody
/** One Life. Seconds between two pleas, and until the backup knife is out. */
const BEG = 0.7;
const BACKUP = 1.2;

const DOWN = [0, -1, 0];
const LOW_CUT = -0.15; // aiming further below the middle than this, we drop into the blow: that can be seen, and hopped over
const DROP = 0.27; // by this much
/** A blow starts at the hips: they are this far ahead of the chest (seconds in the wind-up, share of the strike), and take this much of the turn. */
const HIPS = { lead: 0.07, u: 0.22, share: 0.6 };
const FIRM = 12; // how much harder a tensed limb is to twist than a limp one

/** How far each limp joint can turn, as rotation vectors in the parent's axes. */
const LIMITS = {
  head: [[-0.7, -1.1, -0.5], [0.7, 1.1, 0.5]],
  chest: [[-0.35, -0.6, -0.4], [0.9, 0.6, 0.4]],
  armR: [[-2.7, -0.9, -1.7], [0.9, 0.9, 0.4]],
  armL: [[-2.7, -0.9, -0.4], [0.9, 0.9, 1.7]],
  foreR: [[-2.3, -0.1, -0.1], [0, 0.1, 0.1]],
  foreL: [[-2.3, -0.1, -0.1], [0, 0.1, 0.1]],
  thighR: [[-1.9, -0.4, -0.8], [0.5, 0.4, 0.2]],
  thighL: [[-1.9, -0.4, -0.2], [0.5, 0.4, 0.8]],
  shinR: [[0, -0.08, -0.08], [2.3, 0.08, 0.08]],
  shinL: [[0, -0.08, -0.08], [2.3, 0.08, 0.08]],
};

const RIGHT_LEG = (1 << PART.THIGH_R) | (1 << PART.SHIN_R);
const LEFT_LEG = (1 << PART.THIGH_L) | (1 << PART.SHIN_L);
/** Where the free hand goes to press on a wound, by region. */
const SORE = [PART.CHEST, PART.CHEST, PART.PELVIS, PART.ARM_R, PART.ARM_L, PART.THIGH_R, PART.THIGH_L];
const INTENT = newIntent();
const FACING = makeFrame(0);

/** What somebody who walks about remembers from one moment to the next. */
const newStroll = (id) => ({
  on: false, // are they at ease, and for how many seconds?
  t: 0,
  phase: id * 0.37 % 1, // of the right foot, see gait.js
  rate: 0, // how many of its steps a second
  v: 0, // m/s
  go: 0, // 0 standing to 1 on their way
  pace: 0, // m/s they mean to have now, and in the end
  to: 0,
  way: 0, // where they want to go (yaw), and how fast they turn there
  spin: 0,
  lean: 0, // from speeding up and slowing down
  still: 0, // seconds of standing about
  ride: 0, // height of the ground as the hips follow it, and how fast that changes
  rideV: 0,
  grade: 0, // how much it rises for every metre they walk
  highV: 0, // the same for the hips above it
  short: 1, // the length of a step, against one on the flat
  side: 0, // how far the hips sway to the right
  x: 0, // where they were a moment ago
  z: 0,
  free: 99, // m/s they may have here: there is a wall ahead
  ex: 0, // from where the ground ends back to them, if that is near
  ez: 0,
  nx: 0, // to the nearest thing that stands in their way
  nz: 0,
  push: 0, // seconds of walking against an edge
  stuck: 0, // and against a wall
  steps: false, // are the legs at work?
  hung: -1, // seconds that the arms have been hanging
  curve: 0, // the turning, as the trunk feels it, and what comes before it
  curl: 0,
  surge: 0, // the same for speeding up
  turnV: 0, // rad/s of the head
  nodV: 0,
  body: WALK.newCarriage(),
  from: WALK.newCarriage(), // how far off all that was when they put the weapon away
  hands: [[0, 0, 0], [0, 0, 0]],
});

export const noInput = () => ({ mx: 0, mz: 0, buttons: 0, target: -1, yaw: 0, ax: 0, ay: 0, guard: null, gestures: [] });

export class Fighter {
  /**
   * perks: what they have earned in One Life, see perksOf in life.js. Without it everybody is the same. away: with the weapon in the coat;
   * walk: how they carry themselves then, 0 plain to 4 like nobody else.
   */
  constructor(sim, { id, pid, team = -1, p, yaw = 0, weapon = 'fists', kit = NO_KIT, perks = null, away = false, walk = 0 }) {
    this.sim = sim;
    this.id = id;
    this.pid = pid;
    this.team = team;
    this.input = noInput();
    this.last = 0; // buttons last tick
    this.yaw = yaw;
    this.fr = makeFrame(yaw);

    this.alive = true;
    this.dead = 0; // seconds since death
    this.sinking = 9; // seconds since strength began to leave them, and where they fall: see fall.js
    this.falls = [0, 1];
    this.blood = 100;
    this.stamina = STAMINA.max;
    this.staminaWait = 0;
    this.bleed = 0;
    this.hurt = new Float64Array(PART_COUNT); // damage taken by each part, 1 = off
    this.off = 0; // parts cut through
    this.gone = 0; // those parts and everything beyond them
    this.numb = new Float64Array(PART_COUNT); // how slack each part's muscles are after a blow, 0..1
    this.lost = []; // parts in the order they came off, for a doner to put back
    this.foe = null; // who gets the credit if we die: {f, w, t}
    this.struck = -1; // where the last blow landed, 11 = the neck
    this.inj = new Injuries(); // tendons, bones, arteries: see injury.js
    this.cond = condition(this.inj, 1, false, false); // and what they do to the way we fight
    this.perks = perks || noPerks(); // what fighting costs them less than others, see grind.js
    this.hype = this.perks.hype; // hyped, earned by skill
    this.hyped = 0; // seconds left of being hyped
    this.kit = NO_KIT; // armour worn: a piece of GEAR per slot
    this.life = [0, 0, 0, 0]; // punishment each piece can still take
    this.load = 0; // weight of what is left of it
    this.dress(kit);

    this.away = away; // is the weapon in the coat, and are the fists down?
    this.walk = walk;
    this.fought = -9; // when they last gave or took a blow
    this.shelter = false; // can nobody hurt them because they were struck out of the blue?
    this.weapon = null; // {w, ammo, fuel, care: the state it is in}
    this.coat = null; // the same for the one that is put away
    this.craft = null; // what it costs them to fight with it, see craftOf in grind.js
    this.empty = -9; // when they last lost one
    this.arm(weapon, null, null, this.perks.tool);
    this.refresh();

    this.act = null; // the move in progress
    this.next = null; // a gesture waiting for its turn
    this.charge = 0;
    this.stun = 0; // seconds of not being able to do anything
    this.stunFull = 1;
    this.steady = -9; // until when another stagger is short
    this.flinch = 0;
    this.limp = 0; // seconds left on the floor
    this.floor = 0; // One Life: beaten, and this many seconds left at somebody's mercy
    this.mercy = -1; // whose
    this.begs = 0; // how often they have asked for it
    this.begAt = -9;
    this.spared = false;
    this.rise = 1; // 0..1 getting up
    this.riposte = 0; // seconds left of the quick counter after a parry
    this.protect = 0;
    this.frozen = false;
    this.guard = 0; // 0 no, 1 up, 2 parry window
    this.guardT = 0;
    this.guardAngle = null;
    this.lastGuard = -9;
    this.pressed = -9; // when Block was last pressed
    this.leapCool = 0; // seconds until the next dodge
    this.step = null; // a quick step: {x, z, t}
    this.duck = 0; // seconds left of ducking
    this.dodgeT = -1; // how long Dodge has been held, -1 = it is not, or has become something else
    this.dodged = -9; // when we last got out of the way
    this.grabT = -1; // the same for Grab
    this.aid = 0; // 0..1 how far first aid has got with the wound it is seeing to
    this.job = null; // which wound that is
    this.air = 0; // seconds since the feet left the ground
    this.fall = 0;
    this.dash = 0; // seconds left of a leap's dodge
    this.kicking = false;
    this.kickHit = false;
    this.live = false; // the weapon is cutting this moment; its edge at the start and end of the substep:
    this.grip0 = [0, 0, 0];
    this.tip0 = [0, 0, 0];
    this.grip1 = [0, 0, 0];
    this.tip1 = [0, 0, 0];
    this.grounded = true;
    this.ground = { y: p[1], vx: 0, vy: 0, vz: 0, tag: '' };
    this.shove = 0; // seconds of reduced grip after a knock
    this.brink = false; // is there nothing to stand on where we are going?
    this.against = 0; // seconds of walking against the side of a pit
    this.climb = 0; // seconds left of getting out of it, and which way
    this.climbTo = [0, 0, 0];
    this.touchdown = null; // [x, z] where a leap over an edge is to end
    this.fist = 1; // bare hands: which of them is throwing the punch, 1 = right
    this.punched = -9; // when the last one was thrown
    this.slip = null; // where the head is being moved to: {x: to the right, y: up and back, or down}
    this.slipped = -9; // when that began, if it counts
    this.kick = 0; // recoil 0..1
    this.shotCool = 0;
    this.burst = 0;
    this.lastAim = 0;

    this.vel = [0, 0, 0];
    this.want = [0, 0, 0];
    this.hipY = MOVE.hip;
    this.hold = makeHold();
    this.free = [0, -0.55, 0]; // the other hand, relative to its shoulder, when it holds nothing
    this.both = 0; // 0..1 how firmly the other hand has hold of the weapon
    this.turn = 0; // of the head
    this.nod = 0;
    this.poles = [elbowPole(this.fr, 1, [0, 0, 0]), elbowPole(this.fr, -1, [0, 0, 0])];
    this.spine = { twist: -0.28, bend: 0.08, tilt: 0, hips: -0.1 };
    this.spineTo = { twist: 0, bend: 0, tilt: 0, hips: 0 };
    this.feet = [this.#foot(1), this.#foot(-1)];
    this.stride = 0;
    this.gait = newStroll(id);
    this.gait.way = yaw;
    this.kerb = 0; // how much higher or lower than the ground under them the hips still are after a step, and how fast that changes
    this.kerbV = 0;
    this.wade = 0; // how deep they stand in the water, and seconds until the next splash
    this.splashes = 0;
    this.list = 0; // how much higher the right hip is (radians)
    this.wq = [0, 0, 0, 1];
    this.wp = [0, 0, 0];
    this.slide = 0; // where on the weapon the main hand is, in metres from its origin, and where it was a tick ago
    this.slid = 0;
    this.second = 0; // the same for the other hand
    this.wq0 = [0, 0, 0, 1]; // planned rotation of the weapon at the start and end of the tick
    this.wq1 = [0, 0, 0, 1];
    this.rel = [0, 0, 0, 1]; // weapon relative to the forearm, for when nobody is steering it
    this.pp = [0, 0, 0]; // where pelvis and chest will be at the end of the tick
    this.qp = [0, 0, 0, 1];
    this.pc = [0, 0, 0];
    this.qc = [0, 0, 0, 1];
    this.goal = Array.from({ length: PART_COUNT }, () => [0, 0, 0, 1]);
    this.look = [0, 0, 0];

    this.#build();
    this.place(p, yaw);
  }

  // ---------------------------------------------------------------- body

  #build() {
    const { world } = this.sim;
    this.parts = PARTS.map((p, i) => {
      const spread = i === 1 ? 0.045 : i === 2 ? 0.035 : 0.03;
      const b = world.add(new Body({ mass: p.mass, inertia: p.mass * spread, r: p.r * 0.92, ends: [-p.hl, p.hl], solid: false }));
      b.owner = this;
      b.part = i;
      this.#tighten(b);
      b.friction = 0.7;
      b.spinDrag = 1.2;
      return b;
    });
    PARTS.forEach((p, i) => {
      this.parts[i].anchor = this.parts[i === PART.PELVIS ? PART.CHEST : PART.PELVIS];
    });
    this.joints = PARTS.map((p, i) => {
      if (p.parent < 0) return null;
      const [lo, hi] = LIMITS[p.key];
      return world.join(new Joint(this.parts[p.parent], this.parts[i], p.fromParent, p.toJoint, { lo, hi }));
    });
  }

  /** Stands the whole body up at a point on the floor. */
  place(p, yaw) {
    this.yaw = yaw;
    makeFrame(yaw, this.fr);
    const q = qY(yaw);
    PARTS.forEach((part, i) => {
      const at = qRot(q, part.pos);
      this.parts[i].setPose([p[0] + at[0], p[1] + at[1], p[2] + at[2]], q);
      setQ(this.goal[i], q[0], q[1], q[2], q[3]);
      const b = this.parts[i];
      b.vx = b.vy = b.vz = b.wx = b.wy = b.wz = 0;
      b.sx = b.sy = b.sz = 0;
      b.tx = q[0];
      b.ty = q[1];
      b.tz = q[2];
      b.tw = q[3];
    });
    // Arms hanging, weapon pointing down and forward.
    set(this.hold.h, 0, -0.55, 0);
    qRot(q, [0, -0.8, 0.6], this.hold.z);
    qRot(q, [0, 0.6, 0.8], this.hold.y);
    qZY(this.hold.z, this.hold.y, this.wq1);
    setQ(this.wq0, ...this.wq1);
    this.feet.forEach((f) => {
      f.p = null;
      f.t = 1;
    });
    this.gait.on = false;
    this.#measure();
    this.#foresee(0);
    this.#weaponPose(1);
  }

  remove() {
    for (const b of this.parts) this.sim.world.remove(b);
  }

  // The legs push the pelvis and everything else hangs off it, so its speed is the fighter's speed.
  #measure() {
    const b = this.pelvis;
    set(this.vel, b.vx, b.vy, b.vz);
  }

  /** True when a part, or anything between it and the pelvis, has been cut off. */
  isOff(i) {
    return (this.gone & (1 << i)) !== 0;
  }

  #count() {
    this.gone = 0;
    for (let i = 0; i < PART_COUNT; i++) if (this.off & (1 << i)) this.gone |= BRANCH[i];
  }

  get pelvis() {
    return this.parts[PART.PELVIS];
  }

  get chest() {
    return this.parts[PART.CHEST];
  }

  /** What everybody can see them hold. */
  get w() {
    return this.weapon ? this.weapon.w : WEAPONS.fists;
  }

  /** The weapon that is theirs, in the hand or in the coat, or null: { w, ammo, fuel, care }. */
  get carried() {
    return this.weapon || this.coat;
  }

  /** The hand that holds the weapon or throws the punch: 1 = right, -1 = left, 0 = no hands left. */
  get hand() {
    const left = !this.isOff(PART.FORE_L);
    if (!this.isOff(PART.FORE_R)) return left && !this.weapon ? this.fist : 1;
    return left ? -1 : 0;
  }

  /** Moving the head out of the way right now: whoever is about to strike does not see it coming. */
  get slips() {
    return this.sim.time - this.slipped < BOX.fresh;
  }

  get legs() {
    return (this.off & RIGHT_LEG ? 0 : 1) + (this.off & LEFT_LEG ? 0 : 1);
  }

  get controlled() {
    return this.alive && this.limp <= 0;
  }

  /** Ducking, or not yet all the way up again. */
  get low() {
    return this.duck > 0 || (this.controlled && this.sim.time - this.dodged < DUCK.time + 0.14 && this.hipY < MOVE.hip - 0.1);
  }

  /** Is a blow at the legs on its way? The whole body drops into it, so that it can be seen coming. */
  get aimsLow() {
    const { act } = this;
    if (!act) return false;
    return act.kind === 'cock' ? this.input.ay < LOW_CUT : act.low === true && act.phase !== 'recover';
  }

  /** Bent over a weapon on the ground, with no eye and no hand for anybody else. */
  get bent() {
    const { act } = this;
    return act !== null && act.kind === 'stoop' && act.low > 0.4 && (act.phase === 'windup' ? act.t > STOOP.sure : act.t < act.T.recover * STOOP.open);
  }

  get busy() {
    return this.stun > 0 || this.limp > 0 || this.rise < 1 || !this.alive;
  }

  /** Is the point p in front of this fighter (within about 80 degrees)? */
  faces(p) {
    const dx = p[0] - this.pelvis.x;
    const dz = p[2] - this.pelvis.z;
    const l = Math.hypot(dx, dz);
    return l < 0.05 || (dx * this.fr.f[0] + dz * this.fr.f[2]) / l > 0.17;
  }

  /** Middle of the body, for aiming and distances. */
  middle(out = [0, 0, 0]) {
    const b = this.pelvis;
    return set(out, b.x, b.y, b.z);
  }

  /** Ends of the hit capsule of part i, or of the neck when i is 11. Returns its radius. */
  capsule(i, p0, p1) {
    const b = this.parts[i === PART_COUNT ? PART.HEAD : i];
    const [y0, y1, r] = TARGETS[i];
    b.point([0, y0, 0], p0);
    b.point([0, y1, 0], p1);
    return r;
  }

  /** The same change of velocity for every attached part: moves the body without bending it. */
  shunt(vx, vy, vz) {
    for (const b of this.parts) {
      if (this.isOff(b.part)) continue;
      b.vx += vx;
      b.vy += vy;
      b.vz += vz;
      b.wake();
    }
  }

  shift(x, y, z) {
    for (const b of this.parts) {
      if (this.isOff(b.part)) continue;
      b.x += x;
      b.y += y;
      b.z += z;
    }
  }

  // ---------------------------------------------------------------- armour and injuries

  /** Puts on a kit: four numbers, see gear.js. */
  dress(kit) {
    this.kit = [...kit];
    this.life = SLOTS.map((slot, i) => GEAR[slot][kit[i]].life * CARE[this.perks.worn[i]].life);
    this.#burden();
  }

  /** One piece has had enough. */
  undress(slot) {
    this.kit[slot] = 0;
    this.life[slot] = 0;
    this.#burden();
  }

  // What has been looked after sits better, and weighs less.
  #burden() {
    let sum = 0;
    SLOTS.forEach((slot, i) => {
      sum += GEAR[slot][this.kit[i]].weight * CARE[this.perks.worn[i]].weight;
    });
    this.load = sum * this.sim.ease;
  }

  /** Call this whenever an injury, a missing limb or being hyped has changed what we can do. */
  refresh() {
    const { hand } = this;
    const other = hand < 0 ? PART.FORE_R : PART.FORE_L;
    condition(this.inj, hand || 1, this.isOff(other), this.hyped > 0, this.cond);
    this.cond.run *= this.perks.run;
    this.cond.regen *= this.perks.regen;
  }

  /** Skill has its rewards. */
  earn(hype) {
    this.hype = Math.min(HYPE.max, this.hype + hype);
  }

  // Hyped: up at once, and nothing hurts for a while.
  #steel() {
    this.hype = 0;
    this.hyped = HYPE.lasts;
    this.stun = 0;
    this.flinch = 0;
    if (this.limp > 0) this.limp = 1e-6;
    this.stamina = Math.max(this.stamina, HYPE.stamina);
    this.refresh();
    this.sim.emit({ k: 'hyped', f: this.id, p: this.middle() });
  }

  // ---------------------------------------------------------------- weapon in hand

  /** Theirs from now on, instead of whatever they had. care: the state this very weapon is in, which goes with it from hand to hand. */
  arm(key, ammo = null, fuel = null, care = 0) {
    const w = WEAPONS[key];
    if (this.hold) this.#lead(1); // a weapon always goes into the right hand, if there is one
    const got = !w || w.kind === 'fists' ? null : { w, ammo: ammo ?? w.ammo ?? 0, fuel: fuel ?? w.fuel ?? 0, care };
    this.weapon = this.away ? null : got;
    this.coat = this.away ? got : null;
    const held = this.w;
    this.craft = craftOf(this.perks, held.id, this.weapon ? care : 0);
    this.slide = this.slid = held.grip || 0;
    this.second = held.grip2 ?? 0;
    this.fist = 1;
    this.burst = 0;
    this.shotCool = Math.max(this.shotCool || 0, 0.12);
    // Whatever was being done with the old one is over.
    if (this.act && (this.act.kind === 'saw' || this.act.kind === 'gun' || this.act.kind === 'cock')) this.act = null;
  }

  // ---------------------------------------------------------------- weapon in the coat

  /** Puts the weapon away, or takes the fists down. False if this is no moment for it: later, then. */
  tuck() {
    if (this.away || !this.controlled || this.frozen || this.rise < 1 || this.stun > 0 || this.flinch > 0 || this.guard || !this.grounded || this.act !== null) return false;
    if (this.sim.time - this.fought < AWAY.quiet) return false;
    this.charge = 0;
    this.act = { kind: 'tuck', phase: 'coat', t: 0, T: { coat: AWAY.tuck }, from: this.#keepHold(), done: false, sure: false, w: this.weapon !== null ? this.weapon.w : null };
    this.sim.emit({ k: 'tuck', f: this.id, w: this.w.id, p: this.middle() });
    return true;
  }

  /** Draws it, or puts the fists up. Until that is done one can get out of the way, but neither guard nor strike. */
  pull() {
    if (!this.away || !this.controlled || this.frozen || this.rise < 1 || this.stun > 0 || (this.act !== null && this.act.kind === 'draw')) return false;
    this.#draw(false);
    return true;
  }

  // sure: nothing can stop it.
  #draw(sure) {
    this.aid = 0;
    this.job = null;
    this.grabT = -1;
    this.next = null;
    this.charge = 0;
    this.act = { kind: 'draw', phase: 'coat', t: 0, T: { coat: AWAY.draw }, from: this.#keepHold(), done: false, sure, w: this.coat !== null ? this.coat.w : null };
    this.sim.emit({ k: 'draw', f: this.id, w: this.coat !== null ? this.coat.w.id : 0, p: this.middle() });
  }

  /** What is in the coat is in the hand from now on, if there is a hand to hold it. */
  unwrap() {
    const { coat } = this;
    this.away = false;
    if (coat === null || this.hand === 0) return;
    this.arm(coat.w.key, coat.ammo, coat.fuel, coat.care);
  }

  #stow() {
    if (this.weapon !== null) this.coat = this.weapon;
    this.#lead(1);
    this.weapon = null;
    this.away = true;
    this.craft = craftOf(this.perks, this.w.id, 0);
    this.slide = this.slid = 0;
    this.second = 0;
    this.burst = 0;
  }

  /**
   * Struck by fighter `by` with the weapon in the coat. The sim asks before it works out the wound. Returns the most blood this blow
   * costs; the weapon is on its way out, and nobody can hurt them for a moment. blow: as `wound` in sim.js gets it.
   */
  first(by, blow) {
    const most = this.sim.onFirst(this, by, blow);
    this.protect = Math.max(this.protect, AWAY.shelter);
    this.shelter = true;
    this.#draw(true);
    if (!this.controlled || this.rise < 1) {
      // On the floor there is no time for all that.
      this.act = null;
      this.unwrap();
    }
    return most;
  }

  /** A step further with weapon number w, in the middle of a fight. */
  improve(w, step) {
    this.perks.skill[w] = step;
    if (this.w.id === w) this.craft = craftOf(this.perks, w, this.weapon ? this.weapon.care : 0);
  }

  /** Pose of the weapon part-way (0..1) through the tick, from where the arm really is. */
  #weaponPose(k) {
    const fore = this.parts[this.hand < 0 ? PART.FORE_L : PART.FORE_R];
    fore.point(HAND, this.wp);
    setQ(Q2, fore.qx, fore.qy, fore.qz, fore.qw);
    if (fore.power <= 0) qMul(Q2, this.rel, this.wq);
    else {
      // Where the plan has the weapon now, turned by however far the arm has been knocked off its plan.
      qMix(this.wq0, this.wq1, k, Q1);
      setQ(Q4, -fore.tx, -fore.ty, -fore.tz, fore.tw);
      qNorm(qMul(qMul(Q2, Q4, Q4), Q1, this.wq));
      qMul(qConj(Q2, Q4), this.wq, this.rel);
    }
    // The hand need not be at the weapon's origin.
    mad(this.wp, qRot(this.wq, [0, 0, 1], V1), -lerp(this.slid, this.slide, k), this.wp);
  }

  /** World ends of the part of the weapon that hurts, at fraction k of the tick. */
  edge(k, p0, p1) {
    this.#weaponPose(k);
    const { w } = this;
    qRot(this.wq, [0, 0, 1], V1);
    mad(this.wp, V1, w.edge[0], p0);
    mad(this.wp, V1, w.edge[1], p1);
  }

  // ---------------------------------------------------------------- damage to the body

  /** Cuts part i loose. Returns false if it was already off. */
  sever(i) {
    if (this.off & (1 << i) || !PARTS[i].hp) return false;
    const { hand } = this;
    this.off |= 1 << i;
    this.lost.push(i);
    this.#count();
    if (hand !== 0 && this.hand === -hand) this.#swap(); // the other one has to manage alone
    if (i !== PART.HEAD) this.inj.lose(REGION_OF[i]);
    this.refresh();
    this.sim.world.unjoin(this.joints[i]);
    for (const b of this.parts) {
      if (!(BRANCH[i] & (1 << b.part))) continue;
      this.#loosen(b);
      b.anchor = null;
      b.ghost = true;
      const j = this.joints[b.part];
      if (j && b.part !== i) j.limp = 1;
    }
    return true;
  }

  /** Puts the last lost limb back on (a doner is remarkable stuff). */
  regrow() {
    const i = this.lost.pop();
    if (i === undefined) return null;
    this.off &= ~(1 << i);
    this.#count();
    // Everything beyond it that is not off in its own right comes back too.
    for (const k of [i, ...PARTS.keys()].filter((v, n, a) => BRANCH[i] & (1 << v) && a.indexOf(v) === n)) {
      this.hurt[k] = 0;
      if (this.isOff(k)) continue;
      const parent = this.parts[PARTS[k].parent];
      const b = this.parts[k];
      setQ(Q1, parent.qx, parent.qy, parent.qz, parent.qw);
      parent.point(PARTS[k].fromParent, V1);
      sub(V1, qRot(Q1, PARTS[k].toJoint, V2), V1);
      b.setPose(V1, Q1);
      setQ(this.goal[k], Q1[0], Q1[1], Q1[2], Q1[3]);
      b.vx = parent.vx;
      b.vy = parent.vy;
      b.vz = parent.vz;
      b.wx = b.wy = b.wz = 0;
      b.anchor = this.pelvis;
      b.ghost = false;
      if (this.controlled) this.#tighten(b);
      this.joints[k].limp = this.controlled ? 0 : 1;
      if (k === i) this.sim.world.join(this.joints[k]);
    }
    this.refresh();
    this.sim.returned(this);
    return i;
  }

  #loosen(b) {
    b.power = 0;
    b.gravity = 1;
    b.solid = true;
    b.ii = 1 / b.inertia;
    b.wake();
  }

  // Under muscle control a part turns only as its muscle says: the pull of the joints moves it about
  // but hardly twists it, so weapons go exactly where they were aimed.
  #tighten(b) {
    b.gravity = 0;
    b.solid = false;
    b.power = 1;
    b.ii = 1 / (b.inertia * FIRM);
    b.sx = b.sy = b.sz = 0;
    b.wake();
  }

  /** Beaten, but not dead: on the floor for `t` seconds at most, until fighter `by` has made up their mind. */
  yield(by, t) {
    const up = this.limp <= 0;
    this.knockDown(t);
    if (up) crumple(this, STILL, 0);
    this.floor = t;
    this.mercy = by;
    this.blood = 1;
    this.bleed = 0;
    this.hyped = 0;
    this.stun = 0;
    this.protect = 0;
  }

  // Lying there, any button at all is a plea.
  #beg() {
    this.limp = Math.max(this.limp, 0.5);
    const { time } = this.sim;
    if ((this.input.buttons & ~this.last) === 0 || time - this.begAt < BEG) return;
    this.begAt = time;
    this.begs++;
    this.sim.emit({ k: 'beg', f: this.id, p: [this.parts[0].x, this.parts[0].y, this.parts[0].z], n: this.begs });
  }

  // The other knife.
  #backup() {
    this.perks.backup = 0;
    this.arm('knife', null, null, this.perks.knife);
    this.sim.emit({ k: 'grab', p: [...this.wp], f: this.id, w: this.weapon.w.id });
  }

  /** Off their feet for at least `t` seconds. */
  knockDown(t) {
    if (!this.alive) return;
    const fresh = this.limp <= 0;
    this.limp = Math.max(this.limp, t);
    this.act = null;
    this.next = null;
    this.guard = 0;
    this.charge = 0;
    this.kicking = false;
    this.#stand();
    this.rise = 0;
    if (!fresh) return;
    this.#goLimp();
    this.sim.emit({ k: 'down', f: this.id, p: this.middle() });
  }

  // Whatever the feet were up to is over, and so is first aid.
  #stand() {
    this.step = null;
    this.duck = 0;
    this.dodgeT = -1;
    this.grabT = -1;
    this.aid = 0;
    this.job = null;
  }

  #goLimp() {
    for (const b of this.parts) this.#loosen(b);
    // By number: the pelvis has no joint, and in Luau a list ends at the first gap.
    for (let i = 0; i < PART_COUNT; i++) if (this.joints[i]) this.joints[i].limp = 1;
  }

  die() {
    const up = this.limp <= 0;
    this.alive = false;
    this.blood = 0;
    this.act = null;
    this.next = null;
    this.guard = 0;
    this.charge = 0;
    this.limp = 0;
    this.hyped = 0;
    this.#stand();
    this.#goLimp();
    if (up) crumple(this, STILL, 0);
    for (const b of this.parts) b.ghost = true;
  }

  /**
   * Unable to act for t seconds, arms loose. Nobody can be kept like that: soon after one stagger the next is short,
   * unless it was their own doing (own: a blow of theirs was parried).
   */
  stagger(t, own = false) {
    const { time } = this.sim;
    if (!own && time < this.steady) t = Math.min(t, 0.22);
    this.steady = Math.max(this.steady, time + t + 0.9);
    if (this.act && this.act.kind !== 'recoil') this.act = null;
    this.next = null;
    this.charge = 0;
    this.guard = 0;
    this.kicking = false;
    this.#stand();
    if (t > this.stun) {
      this.stun = t;
      this.stunFull = t;
    }
  }

  spend(stamina) {
    this.stamina = Math.max(0, this.stamina - stamina);
    this.staminaWait = STAMINA.wait;
  }

  // ---------------------------------------------------------------- thinking, once per tick

  tick(dt) {
    this.#measure();
    if (this.sim.open) this.#soak(dt);
    if (!this.alive) {
      this.dead += dt;
      sink(this, dt);
      this.last = this.input.buttons;
      return;
    }
    this.#timers(dt);
    this.#probe();
    if (this.floor > 0) this.#beg();
    else if (this.input.buttons & ~this.last & BTN.HYPE && this.hype >= HYPE.max && !this.frozen && !this.away) this.#steel();
    if (this.perks.backup > 0 && this.controlled && !this.carried && !this.away && this.empty > 0 && this.sim.time - this.empty > BACKUP && this.hand !== 0 && !this.act) this.#backup();
    if (this.limp > 0) this.#floored(dt);
    if (this.controlled) {
      this.#aim(dt);
      if (!this.frozen) this.#decide(dt);
      this.#relax(dt);
      this.#walk(dt);
      this.#pose(dt);
    } else this.gait.on = false;
    this.last = this.input.buttons;
  }

  #timers(dt) {
    this.stun = Math.max(0, this.stun - dt);
    this.flinch = Math.max(0, this.flinch - dt);
    this.riposte = Math.max(0, this.riposte - dt);
    this.protect = Math.max(0, this.protect - dt);
    if (this.protect <= 0) this.shelter = false;
    this.leapCool = Math.max(0, this.leapCool - dt);
    this.shove = Math.max(0, this.shove - dt);
    this.dash = Math.max(0, this.dash - dt);
    this.shotCool = Math.max(-0.02, this.shotCool - dt); // the rest of a tick counts towards the next shot
    this.kick = Math.max(0, this.kick - dt * 7);
    for (let i = 0; i < PART_COUNT; i++) if (this.numb[i] > 0) this.numb[i] = Math.max(0, this.numb[i] - dt * 3.5);
    this.duck = Math.max(0, this.duck - dt);
    if (this.hyped > 0) {
      this.hyped = Math.max(0, this.hyped - dt);
      if (this.hyped <= 0) this.refresh();
    }
    if (this.step) {
      this.step.t += dt;
      if (this.step.t > STEP.time) this.step = null;
    }
    this.inj.rest(dt * this.perks.clear);
    this.staminaWait -= dt;
    if (this.staminaWait <= 0) {
      const rate = this.guard ? STAMINA.guardRegen : STAMINA.regen * this.cond.regen * (1 - WEIGHT.regen * this.load);
      this.stamina = Math.min(STAMINA.max, this.stamina + rate * dt);
    }
  }

  // How deep in the water are they? Falling in makes a splash, and so does running through it.
  #soak(dt) {
    const { ground, pelvis: b, vel } = this;
    const level = this.sim.waterAt(b.x, b.z);
    const feet = !this.controlled ? b.y - 0.1 : this.grounded ? ground.y : b.y - MOVE.hip;
    const deep = clamp(level - feet, 0, 1.3);
    const v = Math.hypot(vel[0], vel[2]);
    this.splashes = Math.max(0, this.splashes - dt);
    if (this.splashes <= 0 && ((this.wade <= 0 && deep > 0 && vel[1] < -1.5) || (deep > 0.3 && this.controlled && this.grounded && v > 1.2))) {
      this.splashes = 0.42;
      this.sim.emit({ k: 'splash', p: [b.x, level, b.z], kind: 'canal', v: this.wade <= 0 ? -vel[1] : v, f: this.id });
    }
    this.wade = deep;
  }

  // 1 on dry land, down to `least` in water to the hips.
  #waded(least) {
    return this.wade > 0 ? lerp(1, least, Math.min(1, this.wade / WATER.deep)) : 1;
  }

  // What is under our feet.
  #probe() {
    const b = this.pelvis;
    const stood = this.grounded && !this.gait.on;
    let hit = this.sim.ground.ray([b.x, b.y + 0.15, b.z], DOWN, 3);
    if (this.gait.on) hit = this.#overGaps(hit);
    const stand = this.#standing();
    this.fall = Math.min(this.vel[1], 0);
    // Whoever stands keeps the ground until a leap takes them off it: coming up out of a duck is quick, but it is no jump.
    const reach = this.gait.on ? EASY.step : this.grounded || this.air > 0.12 || this.vel[1] < 0.5 ? stand + (stood && this.sim.open ? EASY.high : 0.1) : 0;
    if (hit && hit.t - 0.15 < reach) {
      const y = b.y + 0.15 - hit.t;
      this.sim.ground.velocity(hit.b, [b.x, y, b.z], V1);
      if (!this.grounded && this.limp <= 0) {
        const v = this.vel[1] - V1[1];
        if (v < -1.5 && this.wade < 0.3) this.sim.emit({ k: 'land', f: this.id, p: [b.x, y, b.z], v: -v });
        this.dash = 0;
        if (this.kicking) {
          // A dropkick that meets nothing ends on the kicker's back.
          this.kicking = false;
          this.knockDown(KICK.miss);
        }
      }
      // In the streets nobody is jerked up or down a kerb: the feet are there at once, the hips come after them.
      const step = y - this.ground.y;
      if (stood && this.sim.open && Math.abs(step) > 0.03) this.kerb = clamp(this.kerb - step, -EASY.high, EASY.high);
      this.grounded = true;
      this.air = 0;
      this.ground.y = y;
      this.ground.vx = V1[0];
      this.ground.vy = V1[1];
      this.ground.vz = V1[2];
      this.ground.tag = hit.b.tag;
      this.ground.n = hit.n;
    } else {
      this.grounded = false;
    }
  }

  #standing() {
    return this.legs === 2 ? MOVE.hip : this.legs === 1 ? 0.86 : 0.34;
  }

  #floored(dt) {
    const b = this.pelvis;
    if (!sink(this, dt)) brace(this, dt);
    const slow = Math.hypot(b.vx - this.ground.vx, b.vy - this.ground.vy, b.vz - this.ground.vz) < 2.2;
    if (this.limp > dt) this.limp -= dt;
    else if ((slow && this.grounded) || this.limp < -2) {
      // Up again, facing whoever we were fighting.
      this.limp = 0;
      this.rise = 0;
      for (const p of this.parts) {
        if (this.isOff(p.part)) continue;
        this.#tighten(p);
        setQ(this.goal[p.part], p.qx, p.qy, p.qz, p.qw);
        if (this.joints[p.part]) this.joints[p.part].limp = 0;
      }
      this.hipY = clamp(b.y - this.ground.y, 0.15, MOVE.hip);
      this.feet.forEach((f) => {
        f.p = null;
        f.t = 1;
      });
    } else this.limp = 1e-6;
  }

  // Who are we fighting, and which way should we face?
  #aim(dt) {
    const { input } = this;
    const foe = this.sim.byId(input.target);
    this.target = foe && foe !== this && foe.alive ? foe : null;
    if (this.away && (this.act === null || this.act.kind === 'tuck')) return this.#face(dt);
    let want = this.away && this.act.kind === 'stoop' ? this.yaw : input.yaw;
    if (this.target) {
      const m = this.target.middle(V1);
      if (distXZ(m, [this.pelvis.x, 0, this.pelvis.z]) > 0.15) want = Math.atan2(m[0] - this.pelvis.x, m[2] - this.pelvis.z);
      set(this.look, this.target.parts[0].x, this.target.parts[0].y, this.target.parts[0].z);
    } else {
      const d = yawDir(want, V1);
      set(this.look, this.pelvis.x + d[0] * 6, this.pelvis.y + 0.6, this.pelvis.z + d[2] * 6);
    }
    if (this.act?.kind === 'stoop' && this.act.phase === 'windup') {
      // Eyes on what we are picking up.
      const b = this.act.item.body;
      want = this.act.face;
      set(this.look, b.x, b.y, b.z);
    }
    let rate = MOVE.turn;
    if (this.kicking) rate = 0.8; // committed: a kick flies where it was launched
    else if (this.stun > 0) rate = 1.5;
    else if (this.act && this.act.phase === 'strike') rate = this.act.kind === 'gun' ? 8 : 2.2;
    else if (this.rise < 1) rate = 5;
    else if (this.act?.kind === 'stoop' && this.act.phase === 'recover' && this.act.low > 0.4) rate = this.bent ? STOOP.turn : 6;
    this.yaw = wrapAngle(this.yaw + clamp(wrapAngle(want - this.yaw), -rate * dt, rate * dt));
    makeFrame(this.yaw, this.fr);
  }

  /** World point of a gesture's (x, y): metres right of and above the target's middle (or `mid`), as the player saw it. */
  spot(x, y, camYaw, out = [0, 0, 0], mid = null) {
    const c = Math.cos(camYaw);
    const s = Math.sin(camYaw);
    if (mid) set(out, mid[0], mid[1], mid[2]);
    else if (this.target) this.target.middle(out);
    else set(out, this.pelvis.x + s * 2.2, this.pelvis.y, this.pelvis.z + c * 2.2);
    return set(out, out[0] - c * x, out[1] + y, out[2] + s * x);
  }

  // Where the middle of the target is for a blow that is being wound up. It follows them about, but not out of a
  // step, a duck or a leap: a blow keeps coming to where they were, and dodging late enough lets it pass.
  #track(act) {
    const foe = this.target;
    if (!foe) return null;
    const m = foe.middle(V1);
    if (!act.mid || act.midOf !== foe.id) {
      act.mid = [m[0], m[1], m[2]];
      act.midOf = foe.id;
      return act.mid;
    }
    if (!foe.step) {
      act.mid[0] = m[0];
      act.mid[2] = m[2];
    }
    if (!foe.low && !foe.slips && !(foe.dash > 0 && !foe.grounded)) act.mid[1] = m[1];
    return act.mid;
  }

  // ---------------------------------------------------------------- moves

  #decide(dt) {
    const { input, w } = this;
    const held = input.buttons;
    const pressed = held & ~this.last;
    if (input.gestures.length) {
      this.next = { ...input.gestures[input.gestures.length - 1], age: 0 };
      input.gestures.length = 0;
    }
    if (this.next) {
      this.next.age += dt;
      if (this.next.age > 0.3) this.next = null;
    }
    if (this.rise < 1) {
      this.rise = Math.min(1, this.rise + dt / 0.42);
      if (this.rise < 0.75) return;
    }
    if (this.stun > 0) {
      this.guard = 0;
      return;
    }

    if (pressed & BTN.DRAW) {
      if (this.away) this.pull();
      else this.tuck();
    }
    if (this.away && this.next) {
      // Whoever wants to strike has to have something to strike with first.
      this.next = null;
      this.pull();
    }
    this.#block(held, dt);
    this.#dodge(held, pressed, dt);
    this.#hands(held, pressed, dt);
    if (pressed & BTN.FLOP) this.knockDown(0.5);
    if (this.act) this.#advance(dt);
    const free = !this.act || this.act.kind === 'cock' || this.act.kind === 'tuck' || this.act.phase === 'aim' || this.#chains();
    if (free && !this.guard && this.flinch <= 0 && this.next) this.#start(this.next);
    this.#windUp(held, dt, w);
  }

  // Can the next attack flow out of the one that is ending?
  #chains() {
    const { act } = this;
    if (!act || act.phase !== 'recover' || act.kind === 'recoil') return false;
    const other = act.punch && this.unarmed; // the other hand need not wait for this one to come back
    return act.t > act.T.recover * (other ? (act.hit ? 0.08 : 0.4) : act.hit ? 0.3 : 0.62);
  }

  #block(held, dt) {
    const { act } = this;
    const drawing = this.away || (act !== null && act.kind === 'draw');
    const want = held & BTN.BLOCK && this.hand !== 0 && !this.kicking && !this.step && this.duck <= 0 && !drawing; // dodge or guard, not both
    const { time } = this.sim;
    if (held & ~this.last & BTN.BLOCK) this.pressed = time;
    if (want && !this.guard && this.flinch <= 0) {
      // Raising the guard cancels anything that has not started to swing yet: that is a feint.
      const early = !act || act.kind === 'cock' || act.kind === 'tuck' || (act.kind === 'stoop' ? !this.bent : act.phase === 'windup' || (act.phase === 'recover' && act.t > act.T.recover * 0.45));
      if (!early) return;
      if (act && act.phase !== 'recover') this.spend(STAMINA.feint);
      this.act = null;
      this.next = null;
      this.charge = 0;
      // Only a well-timed press parries: not holding the button, nor tapping it over and over.
      this.guard = time - this.lastGuard > GUARD.again ? 2 : 1;
      this.guardT = 0;
      this.lastGuard = time;
    } else if (!want && this.guard && this.guardT > 0.1) {
      this.guard = 0;
      this.lastGuard = Math.max(this.lastGuard, time - 0.12);
    }
    if (this.guard) {
      this.guardT += dt;
      if (this.guard === 2 && time - this.pressed > GUARD.parry) this.guard = 1;
      this.guardAngle = this.input.guard;
      this.next = null;
    }
    this.#weave();
  }

  // Hands up and head moving: where the guard points is where the head goes.
  #weave() {
    const g = this.guard && !this.weapon ? this.guardAngle : null;
    if (g === null) {
      this.slip = null;
      return;
    }
    const x = Math.cos(g);
    const y = Math.sin(g);
    const { slip } = this;
    if (slip && slip.x * x + slip.y * y > 0.55) {
      slip.x = x;
      slip.y = y;
      return;
    }
    this.slip = { x, y };
    const { time } = this.sim;
    if (time - this.slipped < BOX.again || this.stamina < BOX.stamina) return;
    this.slipped = time;
    this.dodged = time;
    this.spend(BOX.stamina);
    this.sim.emit({ k: 'slip', f: this.id, p: [this.parts[0].x, this.parts[0].y, this.parts[0].z] });
  }

  // Holding a finger down draws the weapon back, or keeps an automatic firing.
  #windUp(held, dt, w) {
    const holding = held & BTN.HOLD && !this.guard && this.flinch <= 0 && this.aid <= 0 && !this.away;
    if (!holding) {
      if (this.act?.kind === 'cock') this.act = null;
      if (!this.act) this.charge = 0;
      if (this.act?.phase === 'aim') this.act = null;
      if (this.act?.kind === 'saw' && this.sim.time > this.act.until) this.act = null;
      return;
    }
    if (w.kind === 'gun') {
      // An automatic opens fire; any other gun is raised and takes aim until the finger lifts.
      const g = { ax: this.input.ax, ay: this.input.ay, yaw: this.input.yaw };
      if (this.act) return;
      if (w.auto) this.#fire(g);
      else this.act = { kind: 'gun', phase: 'aim', t: 0, T: { windup: w.raise * this.craft.raise }, from: this.#keepHold(), g, a: [0, 0, 0], b: [0, 0, 0], charge: 0 };
      return;
    }
    if (w.kind === 'saw') {
      if (!this.act) this.#rev(0);
      return;
    }
    if (this.act?.kind !== 'cock') {
      if (this.act || this.hand === 0) return;
      this.#lead(this.input.ax < -0.1 ? -1 : 1);
      this.act = { kind: 'cock', phase: 'cock', t: 0, T: {}, from: this.#keepHold() };
    }
    this.act.t += dt;
    const was = this.charge;
    this.charge = this.stamina > 0 ? clamp((this.act.t - CHARGE.start) / (CHARGE.full - CHARGE.start), 0, 1) : Math.max(0, was - dt);
    if (this.charge > 0) {
      this.stamina = Math.max(0, this.stamina - STAMINA.hold * dt);
      this.staminaWait = Math.max(this.staminaWait, 0.15);
    }
    if (this.charge >= 1 && was < 1) this.sim.emit({ k: 'charged', f: this.id });
    if (this.act.t > CHARGE.max) this.act.t = CHARGE.max;
  }

  // Pulls the trimmer's cord. It runs while the finger is down, and for at least `least` seconds.
  #rev(least) {
    const { w } = this;
    if (this.weapon.fuel <= 0) return;
    this.act = { kind: 'saw', phase: 'windup', t: 0, T: { windup: w.windup, recover: w.recover }, from: this.#keepHold(), until: this.sim.time + least };
  }

  #keepHold() {
    const h = makeHold();
    set(h.h, ...this.hold.h);
    set(h.z, ...this.hold.z);
    set(h.y, ...this.hold.y);
    return h;
  }

  #start(g) {
    const { w } = this;
    this.next = null;
    const charge = this.act?.kind === 'cock' ? this.charge : 0;
    this.charge = 0;
    if (this.kicking) this.kicking = false;
    if (this.shelter) {
      // Nobody strikes from behind it.
      this.shelter = false;
      this.protect = 0;
    }
    if (this.hand === 0) return this.#boot(g);
    if (w.kind === 'gun' && g.kind === 'tap') return this.#fire(g);
    if (w.kind === 'saw') return this.#rev(0.45);
    const slash = g.kind === 'slash';
    const last = this.fist;
    const lately = this.sim.time - this.punched < BOX.combo;
    const punch = this.weapon ? '' : this.#punch(g, charge);
    const follows = lately && this.fist !== last;
    const m = punch ? PUNCHES[punch] : blowOf(w);
    // Whoever has trained pays less, but is as tired as anybody else with as little left: the blow itself is the same.
    const tired = this.stamina < m.stamina * 0.6;
    this.spend(m.stamina * (1 + charge * CHARGE.cost) * this.craft.blow);
    const slow = (tired ? 1.5 : 1) * (w.grip2 !== null ? this.cond.second : 1);
    const quick = this.riposte > 0 ? 0.55 : 1;
    this.riposte = 0;
    this.aid = 0;
    const T = {
      windup: m.windup * slow * quick * (slash ? this.cond.draw : 1),
      strike: m.strike * slow,
      recover: m.recover * (1 + charge * CHARGE.after) * slow * this.craft.recover,
    };
    const act = {
      kind: slash ? 'slash' : 'stab',
      phase: 'windup',
      t: 0,
      T,
      charge,
      heavy: charge > 0.6,
      tired,
      from: this.#keepHold(),
      g,
      a: [0, 0, 0],
      b: [0, 0, 0],
      u: 0,
      drag: 0,
      m,
      punch,
      follows: punch !== '' && follows,
      energy: m.cut * (1 + charge * 0.7),
      reach: m.lunge * (1 + charge * 0.4), // how much further it can still step in
      force: 0, // speed of the blow compared with a clean one, 1 = usual
      peak: 0,
      seen: new Map(), // victim id -> bit mask of parts already hit
      verdict: new Map(), // victim id -> share of the damage their guard lets through
      pushed: new Map(), // victim id -> how hard this blow has pushed them so far
      hit: false,
      born: this.sim.time,
      low: (slash ? (g.ay + g.by) / 2 : g.ay) < LOW_CUT,
      near: 9, // how close the edge has come to whoever it was meant for
      shaved: false,
    };
    if (!slash && !punch) T.windup *= 1.35;
    this.act = act;
    this.#line(act);
    if (charge > 0) {
      // Weight takes time to come down, and everybody can hear it coming.
      T.windup = m.windup * (1 - CHARGE.cocked * charge) * slow + CHARGE.heave * charge;
      if (act.heavy) this.sim.emit({ k: 'heave', f: this.id, p: this.middle(), w: w.id });
      return;
    }
    if (punch) {
      // Each punch has its own rhythm, always the same, and the second one of a combination flows out of the first.
      if (act.follows) act.T.windup *= BOX.flow;
      return;
    }
    // A swing that begins where the weapon already is needs less drawing back: that is how combos flow.
    this.#attackHold(act, 0, HOLD_A);
    const turn = Math.acos(clamp(dot(HOLD_A.z, act.from.z), -1, 1)) / Math.PI;
    act.T.windup *= lerp(0.6, 1.12, turn);
  }

  /** Both hands there, and nothing in them: a boxer. */
  get unarmed() {
    return !this.weapon && !this.isOff(PART.FORE_R) && !this.isOff(PART.FORE_L);
  }

  // Which punch a stroke means, and which hand throws it. A fist that has been drawn back is the one that comes.
  #punch(g, charge) {
    const { time } = this.sim;
    const x = g.kind === 'slash' ? g.bx - g.ax : 0;
    const y = g.kind === 'slash' ? g.by - g.ay : 0;
    let side = 1;
    let punch = 'cross';
    if (g.kind !== 'slash') {
      const two = this.fist < 0 && time - this.punched < BOX.combo;
      if (!two && charge <= 0) {
        side = -1;
        punch = 'jab';
      }
    } else if (Math.abs(x) > Math.abs(y) * 0.9) {
      side = x < 0 ? 1 : -1;
      punch = 'hook';
    } else {
      const mid = (g.ax + g.bx) / 2;
      side = Math.abs(mid) > 0.12 ? Math.sign(mid) : time - this.punched < BOX.combo ? -this.fist : 1;
      punch = y > 0 ? 'uppercut' : 'overhand';
    }
    if (charge <= 0) this.#lead(side);
    this.punched = time;
    return punch;
  }

  // The two fists change places: one goes out, the other guards the chin.
  #lead(side) {
    if (!this.unarmed || side === this.fist) return;
    this.fist = side;
    this.#swap();
    this.refresh();
  }

  // What was the free hand is now the one that matters, and starts from where it is.
  #swap() {
    const { hold, free, fr } = this;
    set(V1, hold.h[0], hold.h[1], hold.h[2]);
    set(hold.h, free[0], free[1], free[2]);
    set(free, V1[0], V1[1], V1[2]);
    for (const v of [hold.z, hold.y]) mad(v, fr.r, -2 * dot(v, fr.r), v);
    qZY(hold.z, hold.y, this.wq1);
    setQ(this.wq0, this.wq1[0], this.wq1[1], this.wq1[2], this.wq1[3]);
  }

  // The attack line in the world, following the target until the strike begins.
  #line(act) {
    const { g } = act;
    const mid = this.#track(act);
    this.spot(g.ax, g.ay, g.yaw, act.a, mid);
    if (g.kind === 'slash') this.spot(g.bx, g.by, g.yaw, act.b, mid);
    else set(act.b, act.a[0], act.a[1], act.a[2]);
    const foe = this.target;
    act.down = 0;
    if (act.fix && foe && act.aimedAt === foe.id && (foe.step || foe.low || foe.slips)) {
      // Halfway through a dodge: stay with what was aimed at before it.
      add(act.a, act.fix, act.a);
      add(act.b, act.fix, act.b);
      return;
    }
    if (foe && foe.bent && act.aimedAt === foe.id && act.aimed >= 0) return this.#follow(act, foe, false);
    const [x, y, z] = act.a;
    this.#assist(act);
    act.fix ||= [0, 0, 0];
    set(act.fix, act.a[0] - x, act.a[1] - y, act.a[2] - z);
    if (!foe || foe.controlled) return;
    if (foe.floor > 0) {
      // Nobody misses somebody who only lies there and waits for it.
      if (act.aimed < 0) act.aimed = PART.CHEST;
      this.#follow(act, foe, true);
    }
    if (act.m) act.down = this.#downTo(act.kind === 'slash' ? (act.a[1] + act.b[1]) / 2 : act.a[1], this.#stretch(act));
  }

  #downTo(y, reach) {
    return clamp(this.ground.y + KNEEL.tall - y - KNEEL.near * reach, 0, KNEEL.most);
  }

  // How far from the shoulder a blow does its work.
  #stretch(act) {
    return act.punch ? act.m.reach : act.kind === 'slash' ? 0.52 + lever(this.w) * 0.82 : stabReach(this.w);
  }

  /** How far down the knees are for somebody on the ground. */
  get kneel() {
    const { act } = this;
    if (!act || !act.down) return 0;
    return act.phase === 'recover' ? act.down * (1 - smooth(act.t / act.T.recover)) : act.down;
  }

  // Somebody who bends down brings the head to where the chest was: the blow still goes to the part it was meant for.
  // middle: with the middle of the stroke, not with whichever end of it is nearest.
  #follow(act, foe, middle) {
    foe.capsule(act.aimed, V1, V2);
    mix(V1, V2, 0.5, V1);
    if (act.kind !== 'slash') {
      set(act.a, V1[0], V1[1], V1[2]);
      set(act.b, V1[0], V1[1], V1[2]);
      return;
    }
    sub(act.b, act.a, V2);
    mad(act.a, V2, middle ? 0.5 : clamp(dot(sub(V1, act.a, V3), V2) / (dot(V2, V2) || 1), 0, 1), V3);
    sub(V1, V3, V1);
    add(act.a, V1, act.a);
    add(act.b, V1, act.b);
  }

  // A line or tap that nearly touches the neck or a limb is nudged onto it: see intent.js.
  #assist(act) {
    const foe = this.target;
    act.aimed = -1;
    act.marks = 0; // parts that take the full force: the one aimed at and the trunk behind the line
    act.aimedAt = foe ? foe.id : -1;
    if (!foe) return;
    meant(act.kind, act.a, act.b, act.g.yaw, (i, p, q) => foe.capsule(i, p, q), (i) => foe.isOff(i), INTENT);
    act.aimed = INTENT.part;
    act.marks = INTENT.marks;
    if (act.aimed < 0) return;
    if (act.kind === 'slash') {
      add(act.a, INTENT.nudge, act.a);
      add(act.b, INTENT.nudge, act.b);
    } else set(act.a, INTENT.at[0], INTENT.at[1], INTENT.at[2]);
    if (act.punch === 'uppercut') {
      // It has to come up right underneath: remember where that is, seen from the line.
      foe.capsule(act.aimed, V1, V2);
      mix(V1, V2, 0.5, V1);
      act.goal = sub(V1, act.a, act.goal || [0, 0, 0]);
    }
  }

  // Where the hand and weapon are at progress u of an attack.
  #attackHold(act, u, out) {
    const side = this.hand || 1;
    const S = this.#shoulder(side, V5);
    if (act.punch === 'uppercut') {
      // At what it is meant for, or the middle of the stroke if that is thin air.
      if (act.goal) add(act.a, act.goal, V6);
      else mix(act.a, act.b, 0.5, V6);
      return punchHold(act.punch, this.fr, sub(V6, S, V6), u, side, out);
    }
    if (act.punch && act.kind === 'stab') return punchHold(act.punch, this.fr, sub(act.a, S, V6), u, side, out);
    if (act.kind === 'slash') return this.#swing(act, S, u, side, out);
    const { target, fr, w } = this;
    if (act.phase === 'windup') act.over = !!target && (target.bent || !target.controlled);
    const over = act.over === true;
    sub(act.a, S, V6);
    stabHold(w, fr, V6, u, side, over, out);
    // A long blade and a near enemy: the point cannot be drawn back any further. So it is held off to the side, or above
    // somebody who is bent double, and comes in from there.
    return turnAside(out, w.tip - (w.grip || 0), V6, INSIDE * (1 - smooth(clamp((u - 0.3) / 0.55, 0, 1))), over ? fr.u : scale(fr.r, side, V8));
  }

  // In close the point goes up, unless it is to be leant on the other one's chest.
  #short(S, hold) {
    const { target, w } = this;
    if (!target || !this.weapon || !target.alive) return;
    const dx = target.chest.x - S[0] - hold.h[0];
    const dz = target.chest.z - S[2] - hold.h[2];
    const d = Math.hypot(dx, dz);
    const ahead = hold.z[0] * dx + hold.z[2] * dz;
    const beside = Math.abs(hold.z[0] * dz - hold.z[2] * dx) / (Math.hypot(hold.z[0], hold.z[2]) || 1); // so far the line passes them by
    if (ahead <= 0 || beside > 0.4) return;
    pointUp(hold, w.tip - (w.grip || 0), Math.max(0, d - BODY), smooth(clamp((0.4 - beside) / 0.15, 0, 1)));
  }

  // A swing along the line of an attack. Not every weapon turns round the shoulder: see pivotOf.
  #swing(act, S, u, side, out) {
    const { w } = this;
    pivotOf(w, this.fr, side, V8);
    add(S, V8, V4);
    slashHold(w, sub(act.a, V4, V6), sub(act.b, V4, V7), u, side, out);
    add(out.h, V8, out.h);
    return out;
  }

  // Works out where the trunk will be at the end of this tick. Limbs are aimed from there: a shoulder
  // moves 8 cm in one tick of a hard swing, and aiming from where it was would miss by as much.
  #foresee(dt) {
    const { pelvis: p, chest: c, pp, pc, qp, qc } = this;
    ahead(p, this.goal[PART.PELVIS], qp);
    ahead(c, this.goal[PART.CHEST], qc);
    set(pp, p.x + p.vx * dt, p.y + p.vy * dt, p.z + p.vz * dt);
    add(pp, qRot(qp, PARTS[PART.CHEST].fromParent, V1), pc);
    sub(pc, qRot(qc, PARTS[PART.CHEST].toJoint, V1), pc);
  }

  #shoulder(side, out) {
    qRot(this.qc, PARTS[side > 0 ? PART.ARM_R : PART.ARM_L].fromParent, out);
    return add(this.pc, out, out);
  }

  #hip(side, out) {
    qRot(this.qp, PARTS[side > 0 ? PART.THIGH_R : PART.THIGH_L].fromParent, out);
    return add(this.pp, out, out);
  }

  // Gives every part the speed its joints call for, so that fast moves do not jerk them apart.
  #flow() {
    for (const i of ORDER) {
      const p = PARTS[i];
      if (p.parent < 0 || this.isOff(i)) continue;
      const a = this.parts[p.parent];
      const b = this.parts[i];
      a.turn(p.fromParent, V1);
      b.turn(p.toJoint, V2);
      b.vx = a.vx + a.wy * V1[2] - a.wz * V1[1] - b.wy * V2[2] + b.wz * V2[1];
      b.vy = a.vy + a.wz * V1[0] - a.wx * V1[2] - b.wz * V2[0] + b.wx * V2[2];
      b.vz = a.vz + a.wx * V1[1] - a.wy * V1[0] - b.wx * V2[1] + b.wy * V2[0];
    }
  }

  #advance(dt) {
    const { act, w } = this;
    if (act.kind === 'cock') return;
    const drag = act.drag ?? 0;
    act.t += dt * (drag > 0 ? 0.3 : 1);
    act.drag = Math.max(0, drag - dt);
    if (act.kind === 'gun') return this.#shooting(act, dt);
    if (act.kind === 'throw') return this.#throwing(act);
    if (act.kind === 'boot') return this.#booting(act);
    if (act.kind === 'butt') return this.#butting(act);
    if (act.kind === 'stoop') return this.#stooping(act);
    if (act.kind === 'recoil') {
      if (act.t > act.T.recover) this.act = null;
      return;
    }
    if (act.kind === 'draw' || act.kind === 'tuck') {
      if (!act.done && act.t >= act.T.coat * (act.kind === 'draw' ? AWAY.grasp : 1 - AWAY.grasp)) {
        act.done = true;
        act.from = this.#keepHold();
        if (act.kind === 'draw') this.unwrap();
        else this.#stow();
      }
      if (act.t >= act.T.coat) this.act = null;
      return;
    }
    if (act.kind === 'crouch') {
      if (this.target && act.t <= KICK.sure) this.target.middle(act.at);
      if (act.t >= act.T.windup) this.#dropkick(act);
      return;
    }
    if (act.kind === 'saw') {
      if (act.phase === 'windup' && act.t > act.T.windup) {
        act.phase = 'strike';
        act.t = 0;
        this.sim.emit({ k: 'swing', f: this.id, w: w.id, h: 0 });
      } else if (act.phase === 'strike') {
        // Holding ten kilos of screaming steel up at somebody is hard work, and it lasts only as long as the arms do.
        this.weapon.fuel = Math.max(0, this.weapon.fuel - dt);
        this.spend(w.stamina * dt * this.craft.blow);
        if (this.weapon.fuel <= 0 || this.stamina <= 0) this.act = null;
      }
      act.down = this.target && !this.target.controlled ? this.#downTo(this.spot(this.input.ax, this.input.ay, this.input.yaw, V6)[1], SAW + w.tip) : 0;
      return;
    }
    if (act.phase === 'windup') {
      this.#line(act);
      if (act.t >= act.T.windup) {
        act.phase = 'strike';
        act.t = 0;
        this.sim.emit({ k: 'swing', f: this.id, w: w.id, h: act.heavy ? 1 : 0 });
      }
    } else if (act.phase === 'strike') {
      if (act.t >= act.T.strike || act.done) {
        if (!act.hit && !act.done) this.sim.passed(this, act);
        act.phase = 'recover';
        act.t = 0;
        act.from = this.#keepHold();
        act.spineFrom = { ...this.spine };
      }
    } else if (act.t >= act.T.recover) this.act = null;
  }

  // Steps in while striking when the target is just out of reach, unless we are backing off on purpose.
  // Each weapon can close only so much distance by itself: judging the rest is up to the player.
  #lunge(act, dt, out) {
    set(out, 0, 0, 0);
    const slash = act.kind === 'slash';
    if (!this.target || act.hit || act.phase === 'recover' || !this.grounded || this.legs < 2) return out;
    const touch = act.T.strike * (slash ? 0.48 : 0.42); // when the blade should arrive
    const left = act.phase === 'windup' ? act.T.windup - act.t + touch : touch - act.t;
    if (left < 0.02) return out;
    // From where the shoulder is halfway through its turn, for that is when a blow lands.
    const { pc } = this;
    const S = mad(set(V1, pc[0], pc[1] + SHOULDERS.up, pc[2]), this.fr.r, SHOULDERS.out * (this.hand || 1), V1);
    const aim = slash ? mix(act.a, act.b, 0.5, V2) : act.a;
    const dx = aim[0] - S[0];
    const dz = aim[2] - S[2];
    const d = Math.hypot(dx, dz) || 1e-3;
    if ((this.input.mx * dx + this.input.mz * dz) / d < -0.3) return out;
    const reach = this.#stretch(act);
    const across = Math.sqrt(Math.max(0.1, reach * reach - (aim[1] - S[1]) ** 2));
    const gap = Math.min(d - across, act.reach);
    if (gap <= 0) return out;
    const v = Math.min(gap / left, 6);
    act.reach -= v * dt;
    return set(out, (dx / d) * v, 0, (dz / d) * v);
  }

  /** Our own blow was stopped: the arm bounces back. */
  recoil(t) {
    this.act = { kind: 'recoil', phase: 'recover', t: 0, T: { recover: t }, from: this.#keepHold(), spineFrom: { ...this.spine } };
    this.next = null;
    this.charge = 0;
  }

  // Dodge: a tap is a quick step the way the stick points, or a duck when it points nowhere. It starts at once, and
  // turns into a leap (or a dropkick, when it is aimed at somebody) if the button is still down a moment later.
  #dodge(held, pressed, dt) {
    if (pressed & BTN.LEAP && this.#nimble() && this.leapCool <= 0) this.#evade();
    if (this.dodgeT < 0) return;
    if (!(held & BTN.LEAP)) this.dodgeT = -1;
    else {
      this.dodgeT += dt;
      if (this.dodgeT < STEP.hold) return;
      this.dodgeT = -1;
      this.#leap();
    }
  }

  // Can the feet do something of their own right now?
  #nimble() {
    const { act } = this;
    if (!this.grounded || this.legs === 0 || this.kicking || this.bent) return false;
    return !act || !(act.phase === 'strike' || act.kind === 'recoil' || act.kind === 'crouch' || act.kind === 'butt');
  }

  #evade() {
    const { input } = this;
    const m = Math.hypot(input.mx, input.mz);
    const quick = m > 0.3;
    const cost = quick ? STEP.stamina * (1 + WEIGHT.step * this.load) * this.perks.step * this.#waded(WATER.cost) : DUCK.stamina;
    const tired = this.stamina < cost * 0.7;
    this.spend(cost);
    this.guard = 0;
    this.aid = 0;
    this.dodgeT = 0;
    this.dodged = this.sim.time;
    if (quick) {
      const k = STEP.speed * this.cond.step * (tired ? 0.6 : 1) * (this.legs === 1 ? 0.7 : 1) * this.#waded(WATER.step);
      this.step = { x: (input.mx / m) * k, z: (input.mz / m) * k, t: 0 };
      this.leapCool = STEP.time + STEP.cool;
      this.sim.emit({ k: 'dodge', f: this.id, p: [this.pelvis.x, this.ground.y, this.pelvis.z], d: [input.mx / m, 0, input.mz / m] });
    } else {
      this.duck = DUCK.time * (tired ? 0.7 : 1);
      this.leapCool = this.duck + DUCK.cool;
      this.sim.emit({ k: 'duck', f: this.id, p: this.middle() });
    }
  }

  #leap() {
    if (!this.#nimble()) return;
    const { input } = this;
    this.step = null;
    this.duck = 0;
    this.guard = 0;
    this.charge = 0;
    const m = Math.hypot(input.mx, input.mz);
    if (m > 0.25 && this.#climbOut(input.mx / m, input.mz / m, 1)) return;
    if (this.wade > 0.3) return;
    // Leaping straight at somebody close is a dropkick. It starts with a crouch that can be read.
    if (this.target && m > 0.25 && !this.away && (this.act === null || this.act.kind !== 'draw')) {
      const to = sub(this.target.middle(V1), this.middle(V2), V3);
      const d = Math.hypot(to[0], to[2]);
      if (d < KICK.range && (to[0] * input.mx + to[2] * input.mz) / (m * (d || 1)) > 0.8) {
        this.act = { kind: 'crouch', phase: 'windup', t: 0, T: { windup: KICK.crouch }, from: this.#keepHold(), at: this.target.middle() };
        this.next = null;
        return;
      }
    }
    this.#jump(m > 0.25 ? input.mx / m : 0, m > 0.25 ? input.mz / m : 0);
  }

  // Off the ground, in direction (dx, dz), or straight up when both are 0.
  #jump(dx, dz, flat = false) {
    const cost = MOVE.leapStamina * this.cond.leapCost;
    const tired = this.stamina < cost * 0.6;
    this.spend(cost);
    this.leapCool = MOVE.leapCool;
    this.dodged = this.sim.time;
    const k = (tired ? 0.7 : 1) * (this.legs === 1 ? 0.75 : 1) * this.cond.leap;
    let out = MOVE.leapOut * k;
    this.touchdown = null;
    if (dx !== 0 || dz !== 0) {
      const far = MOVE.leapFar * k;
      const d = this.#landing(dx, dz, far);
      if (d !== far) {
        out *= d / far;
        this.touchdown = [this.pelvis.x + dx * d, this.pelvis.z + dz * d];
      }
    }
    // From a crouch the legs have further to push, so that the top of the jump is always the same.
    const low = clamp(MOVE.hip - (this.pelvis.y - this.ground.y), 0, 0.5);
    const up = flat ? KICK.up * (k + 1) * 0.5 : Math.sqrt((MOVE.leapUp * (k + 1) * 0.5) ** 2 + 2 * GRAVITY * low);
    this.shunt(dx * out + this.ground.vx - this.vel[0], up + this.ground.vy - this.vel[1], dz * out + this.ground.vz - this.vel[2]);
    this.air = 0.001;
    this.grounded = false;
    this.dash = 0.5;
    this.kicking = false;
    this.sim.emit({ k: 'leap', f: this.id, p: [this.pelvis.x, this.ground.y, this.pelvis.z] });
  }

  // How far a leap in this direction goes. If it would end in thin air or in a pit, a little further or shorter, so that a leap to the
  // next roof ends on that roof. With no floor anywhere on the way it is the leaper's own fault.
  #landing(dx, dz, far) {
    const { x, z } = this.pelvis;
    const { y } = this.ground;
    const { ground } = this.sim;
    const on = (d) => {
      const hit = ground.floor(x + dx * d, z + dz * d, y + 0.9);
      return hit !== null && hit.y > y - 0.6;
    };
    const room = 0.45; // of floor before and behind the spot
    if (on(far) && on(far + room)) return far;
    const pit = !ground.nothing(x + dx * far, z + dz * far, y + 0.9);
    for (let i = 0; i <= 14; i++) {
      const d = far * (1.3 - i * 0.075);
      if (pit && d < far * 0.7) break;
      if (on(d) && on(d + room) && on(d - room)) return d;
    }
    return far;
  }

  #dropkick(act) {
    this.act = null;
    const { target, fr } = this;
    let dx = fr.f[0];
    let dz = fr.f[2];
    if (target) {
      const to = sub(act.at, this.middle(V2), V3);
      const d = Math.hypot(to[0], to[2]) || 1;
      dx = to[0] / d;
      dz = to[2] / d;
    }
    this.#jump(dx, dz, true);
    this.kicking = true;
    this.kickHit = false;
  }

  // Grab does the first of these that makes sense: spare whoever lies beaten at our feet, pick up what is in reach, headbutt whoever is too close, or, when
  // the button is let go again quickly, throw the weapon. Holding it down is first aid.
  #hands(held, pressed, dt) {
    const { act } = this;
    if (pressed & BTN.GRAB && !(act && (act.phase === 'strike' || act.kind === 'recoil' || act.kind === 'butt' || act.kind === 'stoop' || act.kind === 'draw' || act.kind === 'tuck'))) {
      this.grabT = -1;
      const beaten = this.sim.beatenBy(this);
      if (beaten) this.sim.spare(this, beaten);
      else if (this.weapon && this.inFace) this.#butt(); // whoever has a weapon does not look for another one now
      else if (this.hand !== 0 && this.#reach());
      else if (this.inFace && !this.away) this.#butt();
      else this.grabT = 0;
    }
    if (this.grabT < 0) return;
    if (held & BTN.GRAB) {
      this.grabT += dt;
      if (this.grabT > AID.after) this.#nurse(dt);
      return;
    }
    const tap = this.grabT <= AID.after;
    this.grabT = -1;
    this.aid = 0;
    this.job = null;
    if (tap && this.hand !== 0) this.#throw({ kind: 'tap', ax: this.input.ax, ay: this.input.ay, yaw: this.input.yaw });
  }

  // Takes the nearest weapon: at once if it is at hand height, or else by bending down for it.
  #reach() {
    const got = this.sim.reachable(this);
    if (!got) return false;
    this.act = null;
    this.charge = 0;
    this.guard = 0;
    this.next = null;
    const low = got.item ? clamp((this.pelvis.y - 0.12 - got.item.body.y) / 0.7, 0, 1) : 0;
    if (low < 0.15) {
      this.sim.pickUp(this, got);
      return true;
    }
    this.duck = 0;
    // We turn to face it, unless it lies right behind our heels: then we step back over it with our eyes on the enemy.
    const dx = got.item.body.x - this.pelvis.x;
    const dz = got.item.body.z - this.pelvis.z;
    const d = Math.hypot(dx, dz);
    const to = Math.atan2(dx, dz);
    const near = d < 0.15 || (d < 0.7 && Math.abs(wrapAngle(to - this.yaw)) > 1.9);
    const face = near ? this.yaw : to + this.hand * Math.asin(Math.min(0.6, SHOULDER / d));
    this.act = { kind: 'stoop', phase: 'windup', t: 0, T: { windup: STOOP.down * (0.4 + 0.6 * low), recover: STOOP.up * (0.4 + 0.6 * low) }, from: this.#keepHold(), item: got.item, low, face };
    this.sim.emit({ k: 'stoop', f: this.id, p: this.middle(), w: got.item.w.id });
    return true;
  }

  #stooping(act) {
    if (act.phase === 'windup') {
      if (!this.sim.lies(act.item)) this.act = null; // somebody was quicker
      else if (act.t >= act.T.windup) {
        const { body } = act.item;
        act.phase = 'recover';
        act.t = 0;
        // Out of reach after all, because it has been kicked away or we have been held up: empty-handed, then.
        if (Math.hypot(body.x - this.pelvis.x, body.z - this.pelvis.z) < STOOP.near + 0.45) this.sim.pickUp(this, { item: act.item });
        act.from = this.#keepHold();
      }
    } else if (act.t >= act.T.recover) this.act = null;
  }

  /** Is an enemy near enough, and in front, to be headbutted? */
  get inFace() {
    const foe = this.target;
    if (!foe || !this.grounded || this.legs === 0) return false;
    const m = foe.middle(V1);
    return distXZ(m, [this.pelvis.x, 0, this.pelvis.z]) < BUTT.range && Math.abs(m[1] - this.pelvis.y) < 0.5 && this.faces(m);
  }

  #butt() {
    this.spend(BUTT.stamina);
    this.guard = 0;
    this.charge = 0;
    this.next = null;
    this.duck = 0;
    this.act = { kind: 'butt', phase: 'windup', t: 0, T: { windup: BUTT.windup, strike: BUTT.strike, recover: BUTT.miss }, u: 0, hit: false, charge: 0 };
    this.sim.emit({ k: 'lean', f: this.id, p: this.middle() });
  }

  #butting(act) {
    if (act.phase === 'windup') {
      act.u = -smooth(act.t / act.T.windup);
      if (act.t >= act.T.windup) {
        act.phase = 'strike';
        act.t = 0;
        this.shunt(this.fr.f[0] * 1.6, 0, this.fr.f[2] * 1.6);
      }
    } else if (act.phase === 'strike') {
      act.u = -1 + 2 * smooth(act.t / act.T.strike);
      if (!act.hit && act.t >= act.T.strike * 0.5) this.sim.butt(this, act);
      if (this.act === act && act.t >= act.T.strike) {
        act.phase = 'recover';
        act.t = 0;
        if (act.hit) act.T.recover = BUTT.recover;
      }
    } else {
      act.u = 1 - smooth(act.t / act.T.recover);
      if (act.t >= act.T.recover) this.act = null;
    }
  }

  // Ties off whatever bleeds, then sees to tendons and bones: one thing at a time.
  #nurse(dt) {
    if (this.act || this.guard || this.step || this.duck > 0 || !this.grounded || this.hand === 0) {
      this.aid = 0;
      this.job = null;
      return;
    }
    if (!this.job) this.job = this.inj.next(this.bleed);
    if (!this.job) {
      this.aid = 0;
      return;
    }
    this.aid += dt / (AID.takes * this.perks.aid);
    if (this.aid < 1) return;
    const { job } = this;
    this.inj.bind(job);
    if (job.region < 0) this.bleed *= 0.2;
    this.aid = 0;
    this.job = null;
    this.refresh();
    this.sim.emit({ k: 'aid', f: this.id, p: this.middle(), j: job.bit, r: job.region });
  }

  #throw(g) {
    const { w } = this;
    if (!this.weapon) return;
    const charge = this.charge;
    this.charge = 0;
    this.act = { kind: 'throw', phase: 'windup', t: 0, T: { windup: 0.17, strike: 0.09, recover: 0.22 }, from: this.#keepHold(), g, a: [0, 0, 0], b: [0, 0, 0], charge, w };
    this.guard = 0;
  }

  #throwing(act) {
    if (act.phase === 'windup') {
      this.#line(act);
      if (act.t >= act.T.windup) {
        act.phase = 'strike';
        act.t = 0;
      }
    } else if (act.phase === 'strike') {
      if (act.t >= act.T.strike) {
        act.phase = 'recover';
        act.t = 0;
        act.from = this.#keepHold();
        act.spineFrom = { ...this.spine };
        this.sim.launch(this, act);
      }
    } else if (act.t >= act.T.recover) this.act = null;
  }

  // No arms left, but there is always the boot.
  #boot(g) {
    if (this.legs === 0 || !this.grounded) return;
    this.spend(16);
    this.act = { kind: 'boot', phase: 'windup', t: 0, T: { windup: 0.14, strike: 0.16, recover: 0.26 }, g, a: [0, 0, 0], b: [0, 0, 0], u: 0, seen: new Map(), leg: this.off & RIGHT_LEG ? -1 : 1, charge: 0 };
    this.#line(this.act);
  }

  #booting(act) {
    if (act.phase === 'windup') {
      this.#line(act);
      if (act.t >= act.T.windup) {
        act.phase = 'strike';
        act.t = 0;
        this.sim.emit({ k: 'swing', f: this.id, w: 0, h: 0 });
      }
    } else if (act.phase === 'strike') {
      if (act.t >= act.T.strike) {
        act.phase = 'recover';
        act.t = 0;
      }
    } else if (act.t >= act.T.recover) this.act = null;
  }

  // ---------------------------------------------------------------- guns

  #fire(g) {
    const { w } = this;
    if (this.weapon.ammo <= 0) {
      if (this.shotCool <= 0) {
        this.sim.emit({ k: 'dry', f: this.id, p: [...this.wp] });
        this.shotCool = 0.35;
      }
      return;
    }
    const up = this.sim.time - this.lastAim < 0.5; // the gun is already raised
    this.act = { kind: 'gun', phase: 'windup', t: 0, sure: false, T: { windup: (up ? 0 : w.raise * this.craft.raise) + w.sure, recover: w.auto ? 0 : Math.min(0.25, w.cool * 0.5) }, from: this.#keepHold(), g, a: [0, 0, 0], b: [0, 0, 0], charge: 0 };
    this.#line(this.act);
  }

  #shooting(act, dt) {
    const { w } = this;
    if (act.phase === 'aim') {
      act.g.ax = this.input.ax;
      act.g.ay = this.input.ay;
      act.g.yaw = this.input.yaw;
      this.#line(act);
      if (act.t > act.T.windup) this.lastAim = this.sim.time;
    } else if (act.phase === 'windup') {
      this.lastAim = this.sim.time;
      if (!act.sure) {
        if (this.input.buttons & BTN.HOLD) {
          act.g.ax = this.input.ax;
          act.g.ay = this.input.ay;
          act.g.yaw = this.input.yaw;
        }
        this.#line(act);
        if (Math.max(act.T.windup - act.t, this.shotCool) <= w.sure) this.#click(act);
      }
      if (act.t >= act.T.windup && this.shotCool <= 0) this.#bang(act);
    } else {
      this.lastAim = this.sim.time;
      set(V7, act.a[0], act.a[1], act.a[2]);
      this.#line(act);
      const more = w.auto && this.input.buttons & BTN.HOLD && !this.guard;
      if (more) mix(V7, act.a, Math.min(1, (w.sweep * dt) / Math.max(1e-6, dist(V7, act.a))), act.a); // it kicks too much to follow quickly
      if (more && this.weapon.ammo > 0) {
        act.g.ax = this.input.ax;
        act.g.ay = this.input.ay;
        act.g.yaw = this.input.yaw;
        if (this.shotCool <= 0) this.#bang(act);
      } else if (act.t >= Math.max(act.T.recover, 0.12)) {
        this.act = null;
        this.burst = 0;
      }
    }
  }

  // The hammer is back and the finger is on the trigger: from here on the line stays where it is. Somebody who is moving
  // is led, as if they went on like that; a quick step only as far as it still goes, so that stepping too soon does not
  // help. Whoever steps aside now is not where the bullet goes.
  #click(act) {
    const foe = this.target;
    act.sure = true;
    if (foe && act.aimed >= 0) {
      const t = this.w.sure + Math.min(0.4, dist(this.wp, act.a) / this.w.speed);
      const on = foe.step ? Math.min(t, STEP.time - foe.step.t) : t;
      act.a[0] += foe.vel[0] * on;
      act.a[2] += foe.vel[2] * on;
      if (!foe.grounded) act.a[1] += foe.vel[1] * t - 9 * t * t;
    }
    this.sim.emit({ k: 'click', p: [...this.wp], f: this.id, w: this.w.id });
  }

  #bang(act) {
    this.sim.shoot(this, act);
    this.weapon.ammo--;
    this.shotCool += this.w.cool;
    this.kick = 1;
    this.burst++;
    act.phase = 'recover';
    act.t = 0;
  }

  // ---------------------------------------------------------------- walking about

  // Whoever walks about looks where they go and turns there in a curve, the eyes first. Standing they stay as they are, or turn to
  // whoever they talk to.
  #face(dt) {
    const { input, gait: g, pelvis, target } = this;
    const m = this.frozen ? 0 : Math.hypot(input.mx, input.mz);
    let near = 99;
    let there = 0;
    if (target) {
      const dx = target.pelvis.x - pelvis.x;
      const dz = target.pelvis.z - pelvis.z;
      near = Math.hypot(dx, dz);
      there = Math.atan2(dx, dz);
    }
    g.free = 99;
    if (m >= GAIT.walks) this.#past(input.mx / m, input.mz / m);
    else if (m > GAIT.turns) g.way = Math.atan2(input.mx, input.mz);
    else if (near < 2.6 && near > 0.3) g.way = there;
    else g.way = this.yaw;
    let off = wrapAngle(g.way - this.yaw);
    if (m >= GAIT.walks && Math.abs(off) > 1.9) {
      // Turning back: the way round they have begun with, and at a run away from a wall that is beside them.
      const side = off > 0 ? 1 : -1;
      const other = Math.abs(g.spin) > 1.5 ? g.spin * side < 0 : g.v > 0.6 && this.#room(side) < Math.min(0.9, this.#room(-side) - 0.15);
      if (other) off -= side * (2 * Math.PI);
    }
    const most = this.stun > 0 ? 1.5 : this.rise < 1 ? 4 : lerp(EASY.turn, EASY.jog, clamp((g.v - 1) / 4, 0, 1));
    const spin = clamp(off * 10, -most, most);
    g.spin += clamp(spin - g.spin, -60 * dt, 60 * dt);
    this.yaw = wrapAngle(this.yaw + g.spin * dt);
    makeFrame(this.yaw, this.fr);
    // The eyes: where one is going, on whoever is near, where the player looks, or simply round about.
    let look = clamp(off * 0.8, -0.8, 0.8);
    let up = 0.6 + 0.07 * this.walk;
    if (m <= GAIT.turns) {
      const by = wrapAngle(there - this.yaw);
      const eyes = wrapAngle(input.yaw - this.yaw);
      if (near < 6 && Math.abs(by) < 1.3) {
        look = by;
        up = target.parts[0].y - pelvis.y + (near - 6) * 0.13;
      } else look = (Math.abs(eyes) < 1.9 ? clamp(eyes, -1, 1) : 0) + (g.still > 2.5 ? WALK.gazeAt(this.id, this.sim.time) : 0);
    }
    const d = yawDir(this.yaw + look, V1);
    set(this.look, pelvis.x + d[0] * 6, pelvis.y + up, pelvis.z + d[2] * 6);
  }

  // Nobody runs into a wall: whoever comes to one at a slant goes along it, whoever walks straight at it stops in front of it, and one goes
  // round what is only half in the way. Everything near is in the way of some directions; of those that are left they take the one that is
  // nearest to where they want to go. The same goes for the edge of something deep. x, z: where they want to go.
  #past(x, z) {
    const { block, here, things } = WALLS;
    const { gait: g, ground } = this;
    const was = g.way;
    g.way = Math.atan2(x, z);
    // Whoever has begun to go round something goes on with it, or they would dither in front of it.
    const round = Math.abs(wrapAngle(was - g.way)) > 0.2 ? SHY.round * 1.7 : SHY.round;
    this.#middle(here); // they sway, their way does not
    things.length = 0;
    if (ground.y < -CLIMB.deep) return; // out of a pit one goes over its side
    const far = SHY.near + SHY.more * g.v;
    // Already nearer to something than they like? Then all else may be as near as that, or every joint in a wall would stop them.
    const gap = this.#things(x, z, far + SHY.off);
    const r = Math.max(0.1, Math.min(SHY.off, gap - 0.005));
    const near = gap < SHY.off;
    // Along an edge they go unless they walk straight at it.
    const over = -(x * g.ex + z * g.ez);
    const edge = over >= 0.05 && over <= SHY.straight;
    // What do they meet first?
    let first = 99;
    let into = 0;
    for (const b of things) {
      if (!WALLS.meets(block, b, here[0], here[1], x, z, r) || block.t >= Math.min(first, far)) continue;
      first = block.t;
      into = -(x * block.nx + z * block.nz);
    }
    if (first > far && !edge && !near) return this.#brakes(r);
    let turn = into > SHY.straight && this.#broad(x, z, first + 0.6) > round ? 0 : 9;
    for (let look = Math.min(far, first + 0.45 + 0.13 * g.v); look > 0.2 && turn > SHY.most; look *= 0.5) {
      // Where is there nothing? If there is no such direction, then at least one in which it takes a while.
      let n = 0;
      if (edge) {
        const at = Math.atan2(-g.ex, -g.ez);
        this.#shut(n++, wrapAngle(at - g.way) - Math.PI / 2, wrapAngle(at - g.way) + Math.PI / 2);
      }
      for (const b of things) if (WALLS.blocks(block, b, here[0], here[1], x, z, r, look)) this.#shut(n++, block.from, block.to);
      if (near) {
        // And gently away from it.
        const at = wrapAngle(Math.atan2(g.nx, g.nz) - g.way);
        const half = Math.PI / 2 + Math.min(0.2, (SHY.off - gap) * 3);
        this.#shut(n++, at - half, at + half);
      }
      const left = this.#open(n, 1);
      const right = this.#open(n, -1);
      turn = left < right ? left : -right;
      if (Math.abs(turn) > SHY.most) turn = 9;
    }
    if (turn < 9) g.way = wrapAngle(g.way + turn);
    this.#brakes(r);
    if (turn < 9 && turn !== 0) g.free = Math.max(g.free, SHY.least);
  }

  // Not faster than they can still stop in front of what they are looking at.
  #brakes(r) {
    const { block, here, things } = WALLS;
    const { gait: g, fr } = this;
    for (const b of things) {
      if (!WALLS.meets(block, b, here[0], here[1], fr.f[0], fr.f[2], r)) continue;
      const at = -(fr.f[0] * block.nx + fr.f[2] * block.nz);
      if (at <= 0.1) continue;
      const late = SHY.late * at;
      g.free = Math.min(g.free, (Math.sqrt(late * late + 2 * SHY.stop * block.t * at) - late) / at);
    }
  }

  // How far could they go to the left (side 1) or to the right (-1) and half forwards on that side? After #past, which knows what is near.
  #room(side) {
    const { block, here, things } = WALLS;
    const { fr } = this;
    let far = 1.2;
    for (let i = 0; i < 2; i++) {
      const x = i === 0 ? -side * fr.r[0] : (fr.f[0] - side * fr.r[0]) * 0.7071;
      const z = i === 0 ? -side * fr.r[2] : (fr.f[2] - side * fr.r[2]) * 0.7071;
      for (const b of things) if (WALLS.meets(block, b, here[0], here[1], x, z, 0.2)) far = Math.min(far, block.t);
    }
    return far;
  }

  // How far to one side would they have to go to get past everything that stands no further away than `deep` in the direction x, z?
  #broad(x, z, deep) {
    const { here, things } = WALLS;
    let left = 0;
    let right = 0;
    for (let again = 0; again < 4; again++) {
      const l = left;
      const r = right;
      for (const { c, h, ax, az } of things) {
        const dx = c[0] - here[0];
        const dz = c[2] - here[1];
        const ahead = Math.abs(ax[0] * x + ax[2] * z) * h[0] + Math.abs(az[0] * x + az[2] * z) * h[2];
        const at = dx * x + dz * z;
        if (at - ahead > deep || at + ahead < 0) continue;
        const half = Math.abs(ax[0] * z - ax[2] * x) * h[0] + Math.abs(az[0] * z - az[2] * x) * h[2] + SHY.off;
        const side = dx * z - dz * x;
        if (side - half < right + 0.001 && side + half > right) right = side + half;
        if (side + half > left - 0.001 && side - half < left) left = side - half;
      }
      if (l === left && r === right) break;
    }
    return Math.min(-left, right);
  }

  // Fills WALLS.things with all boxes within `far` metres that are too high for a step and not so high that one walks under them. Returns how far the nearest is
  // (gait.nx, nz: in which direction).
  #things(x, z, far) {
    const { here, there, things } = WALLS;
    const { gait: g, fr } = this;
    const { ground } = this.sim;
    things.length = 0;
    let nearest = 99;
    for (let i = 0; i < 2; i++) {
      // The lists of the ground know what is within 2 m.
      if (i > 0 && far <= 2) break;
      const list = ground.near(here[0] + x * 2 * i, here[1] + z * 2 * i, 2);
      if (i > 0 && list === ground.near(here[0], here[1], 2)) break;
      for (const b of list) {
        if (b.src.gate) continue;
        const d = WALLS.awayFrom(b, here[0], here[1], there);
        if (d < 0.001 || d >= far) continue;
        // How high it is there, against the ground that they will have reached by then.
        const dx = there[0] - here[0];
        const dz = there[1] - here[1];
        const ride = g.ride + g.grade * (dx * fr.f[0] + dz * fr.f[2]);
        const tip = b.ay[1] < 0.9999 ? -((there[0] - b.c[0]) * b.ay[0] + (there[1] - b.c[2]) * b.ay[2]) / b.ay[1] : 0;
        const top = b.c[1] + tip + b.h[1] / b.ay[1] - ride;
        if (top <= SHY.high || b.c[1] + tip - b.h[1] / b.ay[1] - ride > SHY.head) continue;
        if (top < SHY.stairs) {
          // Perhaps it is the next one of some stairs.
          const foot = ground.floor(there[0] - (dx / d) * 0.2, there[1] - (dz / d) * 0.2, ride + top - 0.01);
          if (foot !== null && ride + top - foot.y <= SHY.high) {
            // Up some stairs no faster than the hips can follow, or they run into the next step.
            if (dx * x + dz * z > 0.5 * d) g.free = Math.min(g.free, Math.max(SHY.least, ((d - 0.25) * SHY.climb) / (top - SHY.high)));
            continue;
          }
        }
        things.push(b);
        if (d >= nearest) continue;
        nearest = d;
        g.nx = dx / d;
        g.nz = dz / d;
      }
    }
    return nearest;
  }

  // These directions are shut.
  #shut(n, from, to) {
    const { closed } = WALLS;
    if (closed.length <= n) closed.push([0, 0]);
    closed[n][0] = from;
    closed[n][1] = to;
  }

  // How far one has to turn, to the left (side 1) or to the right (-1), until none of the first n is in the way.
  #open(n, side) {
    const { closed } = WALLS;
    let turn = 0;
    for (let again = 0; again <= n; again++) {
      let on = turn;
      for (let i = 0; i < n; i++) {
        const [from, to] = closed[i];
        for (let k = -1; k <= 1; k++) {
          const a = from + k * (2 * Math.PI);
          const b = to + k * (2 * Math.PI);
          if (a < turn * side - 1e-6 && b > turn * side + 1e-6) on = Math.max(on, side > 0 ? b : -a);
        }
      }
      if (on === turn) break;
      turn = on;
    }
    return turn;
  }

  // Hands down and nothing else going on? Then they stand and walk like anybody in the street.
  #relax(dt) {
    const { gait: g, act } = this;
    const on = this.away && this.grounded && this.legs === 2 && this.stun <= 0 && this.flinch <= 0 && this.rise >= 1 && this.duck <= 0 && this.aid <= 0 && this.climb <= 0
      && !this.step && !this.kicking && (act === null || act.kind === 'tuck');
    if (on && g.on) g.t += dt;
    if (on === g.on) return;
    if (!on) return this.#tense();
    const vx = this.vel[0] - this.ground.vx;
    const vz = this.vel[2] - this.ground.vz;
    g.on = true;
    g.t = 0;
    g.ride = this.ground.y + this.kerb;
    g.grade = 0;
    this.kerb = this.kerbV = 0;
    g.x = this.pelvis.x - this.vel[0] * dt;
    g.z = this.pelvis.z - this.vel[2] * dt;
    g.v = g.pace = Math.max(0, vx * this.fr.f[0] + vz * this.fr.f[2]);
    g.go = Math.min(1, g.v);
    g.lean = g.surge = 0;
    g.curve = g.curl = 0;
    g.turnV = g.nodV = 0;
    g.still = 0;
    for (const f of this.feet) {
      // What a foot was doing it finishes first.
      f.s0 = -1;
      f.yaw = this.yaw - f.side * 0.15;
      f.heel = 0;
      if (f.p && f.t < 1) this.#again(f, 0.2 * (1 - f.t) + 0.05);
    }
  }

  // Everything else goes on from where walking has left them.
  #tense() {
    this.gait.on = false;
    this.kerb = clamp(this.gait.ride - this.ground.y, -EASY.high, EASY.high);
    this.kerbV = 0;
    for (const f of this.feet) if (f.p && (f.t < 1 || f.heel > 0.1)) this.#again(f, 0.16);
  }

  // A step from where the foot is this moment.
  #again(f, T) {
    set(f.from, f.now[0], f.now[1], f.now[2]);
    set(f.p, f.now[0], f.now[1], f.now[2]);
    f.t = 0;
    f.T = T;
    f.lift = 0.03;
    f.s0 = -1;
  }

  // Which way and how fast, and what hips and shoulders do meanwhile.
  #wander(dt) {
    const { input, gait: g, fr, ground, want, vel, pelvis, spine: s } = this;
    const m = this.frozen ? 0 : Math.min(1, Math.hypot(input.mx, input.mz));
    // Round a sharp corner one slows down, and turning back begins on the spot.
    const off = Math.abs(wrapAngle(g.way - this.yaw));
    g.to = Math.min(g.free, WALK.paceOf(m) * this.cond.run * (1 - WEIGHT.run * this.load) * (1 - 0.85 * smooth((off - 0.6) / 1.5)) * this.#waded(WATER.pace));
    const up = lerp(EASY.up, EASY.off, WALK.runs(g.to));
    const down = EASY.stop + EASY.more * g.pace + 5 * Math.max(0, g.pace - g.free); // harder in front of a wall
    const was = g.pace;
    g.pace += clamp(g.to - g.pace, -down * dt, up * dt);
    // Against a wall, or somebody else, they still have speed, and it gets them nowhere: what counts is how far they came.
    const real = Math.min(
      (vel[0] - ground.vx) * fr.f[0] + (vel[2] - ground.vz) * fr.f[2],
      ((pelvis.x - g.x) / dt - ground.vx) * fr.f[0] + ((pelvis.z - g.z) / dt - ground.vz) * fr.f[2],
    );
    g.x = pelvis.x;
    g.z = pelvis.z;
    if (g.pace > real + 1) g.pace = Math.max(real + 1, Math.min(g.to, 1)); // something is in the way
    // Nobody walks on the spot in front of a wall: they lean on it a little and stand.
    g.stuck = g.to > 0 && real < 0.2 ? Math.min(0.5, g.stuck + dt) : Math.max(0, g.stuck - 4 * dt);
    if (g.stuck > 0.35) g.pace = Math.min(g.pace, 0.45);
    g.v += (Math.max(0, real) - g.v) * (1 - Math.exp(-22 * dt));
    // The trunk leans into it, but not from one moment to the next.
    const e = 1 - Math.exp(-EASY.sway * dt);
    g.surge += ((g.pace - was) / dt - g.surge) * e;
    g.lean += (g.surge - g.lean) * e;
    g.curl += (g.spin - g.curl) * e;
    g.curve += (g.curl - g.curve) * e;
    g.go += (smooth(g.v / 0.9) - g.go) * (1 - Math.exp(-(g.v > 0.4 ? 14 : 7) * dt));
    g.still = g.pace > 0.05 || g.v > 0.2 ? 0 : g.still + dt;
    this.#stride(dt);

    const weight = WALK.weightAt(this.id, this.sim.time);
    const b = WALK.carriage(g.body, g.phase, g.v, g.go, this.walk);
    WALK.poise(b, weight, 1 - g.go, this.sim.time + this.id * 1.7, this.walk);
    b.bend += clamp(g.lean * 0.011, -0.13, 0.1);
    b.bend += g.grade * 0.3 * g.go; // and into the hill
    b.tilt += clamp(g.v * g.curve * 0.009, -0.17, 0.17); // into the curve
    b.twist += clamp(g.curve * 0.03, -0.14, 0.14);
    if (this.cond.limping > 0) {
      // Not long on the bad leg, and down on it.
      const bad = this.cond.limp > 0 ? g.phase : (g.phase + 0.5) % 1;
      b.high -= 0.06 * this.cond.limping * g.go * smooth(1 - Math.abs(bad - 0.25) * 4);
    }
    const { from } = g;
    if (g.t === 0) {
      from.high = this.hipY - b.high;
      from.twist = s.twist - b.twist;
      from.bend = s.bend - b.bend;
      from.tilt = s.tilt - b.tilt;
      from.hips = s.hips - b.hips;
      from.list = this.list - b.list;
      g.side = b.side;
    }
    const k = 1 - smooth(g.t / EASY.ease);
    g.highV = (b.high + from.high * k - this.hipY) / dt;
    s.twist = b.twist + from.twist * k;
    s.bend = b.bend + from.bend * k;
    s.tilt = b.tilt + from.tilt * k;
    s.hips = b.hips + from.hips * k;
    this.list = b.list + from.list * k;

    let side = (b.side - g.side) / dt;
    g.side = b.side;
    let back = 0;
    const [a, c] = this.feet;
    if (g.still > 0 && a.p && c.p && a.t >= 1 && c.t >= 1) {
      // Standing: the middle stays over the feet.
      const dx = (a.p[0] + c.p[0]) / 2 - pelvis.x;
      const dz = (a.p[2] + c.p[2]) / 2 - pelvis.z;
      side += clamp((dx * fr.r[0] + dz * fr.r[2] + b.side) * 4, -0.3, 0.3);
      back = clamp((dx * fr.f[0] + dz * fr.f[2]) * 4, -0.3, 0.3);
    }
    want[0] = fr.f[0] * (g.pace + back) + fr.r[0] * side + ground.vx;
    want[2] = fr.f[2] * (g.pace + back) + fr.r[2] * side + ground.vz;
    this.#climbs(dt);
  }

  // The legs go on by as much as the body moves, and nobody stops with a foot in the air.
  #stride(dt) {
    const { gait: g } = this;
    const [a, c] = this.feet;
    const busy = (a.t < 1 && a.s0 >= 0) || (c.t < 1 && c.s0 >= 0);
    g.steps = g.stuck < 0.35 && (g.pace > 0.05 || g.v > 0.45);
    if (!busy && g.go < 0.3 && g.v < 0.5 && g.steps) {
      // Setting off: with the foot that is on its way already, or behind, or carries nothing.
      const { f } = this.fr;
      let first = WALK.weightAt(this.id, this.sim.time) > 0 ? -1 : 1;
      if (a.p && c.p) {
        const ahead = (a.p[0] - c.p[0]) * f[0] + (a.p[2] - c.p[2]) * f[2];
        if (Math.abs(ahead) > 0.12) first = -Math.sign(ahead);
      }
      let at = 0.7;
      for (const foot of this.feet) {
        if (foot.t >= 1) continue;
        first = foot.side;
        at = lerp(0.7, 0.98, foot.t);
        foot.s0 = 0.7;
      }
      g.phase = first > 0 ? at : (at + 0.5) % 1;
    }
    // On a steep slope the steps are shorter, and there are more of them.
    g.short = 1 - 0.6 * Math.abs(g.grade);
    g.rate = g.steps || g.v > 0.12 || busy ? g.v / (WALK.strideOf(g.v) * g.short) : 0;
    if (busy || g.steps) g.rate = Math.max(g.rate, 0.95);
    // A foot that has set off late still takes its time.
    for (const f of this.feet) if (f.t < 1 && f.s0 > 0.7) g.rate *= clamp((1 - f.s0) / 0.3, 0.6, 1);
    g.phase = (g.phase + g.rate * dt) % 1;
  }

  // The hips do not jump up a kerb: they follow the feet, and the slope they are on.
  #climbs(dt) {
    const { gait: g, fr, ground, pelvis, vel } = this;
    const { n } = ground;
    const slopes = n && n[1] > 0.5 && n[1] < 0.9999;
    // By how much it goes up for every metre they walk.
    const grade = slopes ? -(fr.f[0] * n[0] + fr.f[2] * n[2]) / n[1] : 0;
    g.grade += (clamp(grade, -0.6, 0.6) - g.grade) * (1 - Math.exp(-9 * dt));
    const rise = ground.vy - (slopes ? ((vel[0] - ground.vx) * n[0] + (vel[2] - ground.vz) * n[2]) / n[1] : 0);
    let low = 99;
    let high = -99;
    let most = 99;
    for (const f of this.feet) {
      // Where this foot stands, or how far it has come from there to the next place, seen from the slope through the hips.
      let at = ground.y;
      if (f.p) {
        const ahead = (f.now[0] - pelvis.x) * fr.f[0] + (f.now[2] - pelvis.z) * fr.f[2];
        at = f.base - g.grade * ahead;
        if (f.t >= 1) most = Math.min(most, f.now[1] + Math.sqrt(Math.max(0.3, BALL.leg * BALL.leg - ahead * ahead)) + 0.09 - this.hipY);
      }
      low = Math.min(low, at);
      high = Math.max(high, at);
    }
    // They go down with the foot that goes down, and up only once it carries them. Downhill the knees stay bent.
    let level = low + 0.25 * (high - low) - Math.abs(g.grade) * (g.grade < 0 ? 0.2 : 0.07);
    level = Math.max(ground.y - 0.45, Math.min(level, ground.y + 0.45, most));
    g.rideV += clamp(rise + clamp((level - g.ride) * 14, -2.2, 2.2) - g.rideV, -14 * dt, 14 * dt);
  }

  #walk(dt) {
    const { input, fr } = this;
    if (this.gait.on) {
      this.#wander(dt);
      this.#mind(dt);
      this.speed = this.gait.v;
      return;
    }
    let mx = this.frozen ? 0 : input.mx;
    let mz = this.frozen ? 0 : input.mz;
    const m = Math.hypot(mx, mz);
    if (m > 1) {
      mx /= m;
      mz /= m;
    }
    const ahead = mx * fr.f[0] + mz * fr.f[2];
    const pace = ahead > 0 ? lerp(MOVE.strafe, MOVE.run, ahead) : lerp(MOVE.strafe, MOVE.back, -ahead);
    let k = this.legs === 2 ? 1 : this.legs === 1 ? 0.62 : 0.3;
    if (this.stun > 0) k *= 0.25;
    else if (this.rise < 1) k *= 0.2;
    else if (this.guard) k *= 0.6;
    else if (this.aid > 0) k *= AID.pace;
    else if (this.duck > 0) k *= 0.55;
    else if (this.act) k *= this.act.kind === 'butt' ? 0.3 : this.act.kind === 'crouch' ? 0.35 : this.act.kind === 'cock' ? CHARGE.pace : this.act.kind === 'gun' ? 0.75 : this.act.kind === 'saw' ? this.w.slow : this.act.phase === 'strike' ? 0.6 : 0.72;
    k *= this.cond.run * (1 - WEIGHT.run * this.load) * (this.weapon ? 1 - WEIGHT.carry * this.w.mass : 1) * this.#waded(WATER.pace);
    this.want[0] = mx * pace * k + (this.grounded ? this.ground.vx : 0);
    this.want[2] = mz * pace * k + (this.grounded ? this.ground.vz : 0);
    if (this.act?.m) {
      const step = this.#lunge(this.act, dt, V3);
      // The step in replaces walking towards the target, it does not add to it.
      const v = Math.hypot(step[0], step[2]);
      if (v > 0.01) {
        const along = Math.max(0, (this.want[0] * step[0] + this.want[2] * step[2]) / v);
        const more = Math.max(0, v - along) / v;
        this.want[0] += step[0] * more;
        this.want[2] += step[2] * more;
      }
    }
    if (this.act?.kind === 'stoop') {
      // The feet go to where the shoulder is right above it, and stand still while the hand comes up.
      const { act } = this;
      const side = (this.hand || 1) * SHOULDER;
      const { f, r } = makeFrame(act.face, FACING);
      const dx = act.item.body.x - f[0] * STOOP.near - r[0] * side - this.pelvis.x;
      const dz = act.item.body.z - f[2] * STOOP.near - r[2] * side - this.pelvis.z;
      const d = Math.hypot(dx, dz);
      const v = act.phase === 'windup' && d > 0.01 ? Math.min(d / Math.max(act.T.windup * 0.75 - act.t, 0.08), STOOP.speed) / d : 0;
      this.want[0] = this.ground.vx + dx * v;
      this.want[2] = this.ground.vz + dz * v;
    }
    if (this.step) {
      this.want[0] = this.step.x + this.ground.vx;
      this.want[2] = this.step.z + this.ground.vz;
    }
    if (this.touchdown) {
      // On the way to the next roof, unless the stick says otherwise or somebody has got in the way.
      const gx = this.touchdown[0] - this.pelvis.x;
      const gz = this.touchdown[1] - this.pelvis.z;
      const left = MOVE.leapTime - this.air;
      if (this.grounded || left < 0.05 || this.shove > 0 || this.stun > 0 || mx * gx + mz * gz < -0.2) this.touchdown = null;
      else {
        this.want[0] = gx / left;
        this.want[2] = gz / left;
      }
    }
    this.#mind(dt);
    this.speed = Math.hypot(this.vel[0] - this.ground.vx, this.vel[2] - this.ground.vz);
    if (!this.grounded) this.air += dt;
  }

  // The feet know where the ground ends, and how to get out of a pit.
  // Nobody falls through a gap that is narrower than a foot is long, as between a boat and the bank.
  #overGaps(hit) {
    const { fr, ground, pelvis: b } = this;
    if (hit && b.y + 0.15 - hit.t > ground.y - EASY.deep) return hit;
    for (let i = 0; i < 4; i++) {
      const d = i < 2 ? fr.f : fr.r;
      const k = i % 2 === 0 ? 0.13 : -0.13;
      const near = this.sim.ground.ray([b.x + d[0] * k, b.y + 0.15, b.z + d[2] * k], DOWN, 3);
      if (near && b.y + 0.15 - near.t > ground.y - EASY.deep) return near;
    }
    return hit;
  }

  #mind(dt) {
    const { ground, want, vel, climbTo: to } = this;
    const { x, z } = this.pelvis;
    this.brink = false;
    if (this.climb > 0) {
      // On the way up: over the side, whatever the stick does meanwhile.
      this.climb = this.grounded && this.climb < CLIMB.lasts - 0.2 ? 0 : this.climb - dt;
      want[0] = to[0] * CLIMB.out;
      want[2] = to[2] * CLIMB.out;
      return;
    }
    if (!this.grounded || this.kicking) return;
    const vx = vel[0] - ground.vx;
    const vz = vel[2] - ground.vz;
    const speed = Math.hypot(vx, vz);
    this.gait.ex = this.gait.ez = 0;
    if (this.shove <= 0 || speed < EDGE.holds) {
      // Which way is there nothing? Not a step further in that direction; along the edge one can walk on.
      const far = EDGE.look + EDGE.ahead * speed;
      const careful = this.gait.on && this.gait.to < 2.6 && this.gait.push < EASY.push;
      let nx = 0;
      let nz = 0;
      for (let i = 0; i < 8; i++) {
        const c = Math.cos((i * Math.PI) / 4);
        const s = Math.sin((i * Math.PI) / 4);
        if (careful ? this.#deep(x + c * far, z + s * far) && this.#deep(x + c * (far + 0.25), z + s * (far + 0.25)) : this.sim.ground.nothing(x + c * far, z + s * far, ground.y + 0.5)) {
          nx += c;
          nz += s;
        }
      }
      const l = Math.hypot(nx, nz);
      if (l > 0.1) {
        nx /= l;
        nz /= l;
        const out = (want[0] - ground.vx) * nx + (want[2] - ground.vz) * nz;
        if (careful) {
          // Whoever keeps on walking straight at it means it.
          const { input, gait: g } = this;
          const at = (input.mx * nx + input.mz * nz) / (Math.hypot(input.mx, input.mz) || 1);
          g.push = at >= SHY.straight ? g.push + dt : Math.max(0, g.push - 2 * dt);
          g.ex = -nx;
          g.ez = -nz;
        }
        if (out > 0) {
          want[0] -= out * nx;
          want[2] -= out * nz;
        }
        this.brink = vx * nx + vz * nz > 0.05;
      }
    }
    // Walking against the side of a pit?
    const dx = want[0] - ground.vx;
    const dz = want[2] - ground.vz;
    const v = Math.hypot(dx, dz);
    if (ground.y > -CLIMB.deep || v < 0.4 || speed > 1 || this.act || this.step || this.stun > 0 || this.legs === 0) {
      this.against = 0;
      return;
    }
    this.against += dt;
    if (this.against > (this.legs === 2 ? CLIMB.push : CLIMB.lame)) this.#climbOut(dx / v, dz / v, 0.6);
  }

  // Is it further down there than anybody steps who is out for a walk?
  #deep(x, z) {
    const { y } = this.ground;
    const floor = this.sim.ground.floor(x, z, y + 0.5);
    return floor === null ? this.sim.ground.nothing(x, z, y + 0.5) : floor.y < y - EASY.deep;
  }

  // Up and over the side of a pit, if there is one in this direction within `near` metres.
  #climbOut(dx, dz, near) {
    const { ground, vel } = this;
    const { x, z } = this.pelvis;
    if (ground.y > -CLIMB.deep) return false;
    const top = this.sim.ground.floor(x + dx * near, z + dz * near, ground.y + (this.wade > 0.3 ? WATER.high : CLIMB.high));
    if (top === null || top.y < ground.y + CLIMB.deep) return false;
    if (this.gait.on) this.#tense();
    this.against = 0;
    this.climb = CLIMB.lasts;
    set(this.climbTo, dx, 0, dz);
    this.spend(MOVE.leapStamina);
    this.leapCool = MOVE.leapCool;
    this.guard = 0;
    this.shunt(ground.vx - vel[0], Math.sqrt(2 * GRAVITY * (top.y - ground.y + (this.wade > 0.3 ? 0.16 : -0.12))) + ground.vy - vel[1], ground.vz - vel[2]);
    this.air = 0.001;
    this.grounded = false;
    this.sim.emit({ k: 'leap', f: this.id, p: [x, ground.y, z] });
    return true;
  }

  /** Whole-body forces, every substep: legs hold us up and push us along. */
  drive(h) {
    if (!this.controlled) return;
    this.#measure();
    const b = this.pelvis;
    let ay;
    if (this.gait.on) {
      const { gait: g } = this;
      this.hipY += g.highV * h;
      g.ride += g.rideV * h;
      ay = clamp(1050 * (g.ride + this.hipY - b.y) - 58 * (this.vel[1] - g.rideV - g.highV), -120, 260);
      this.ground.y += this.ground.vy * h;
    } else if (this.grounded) {
      const stand = this.#standing() * (this.rise < 1 ? lerp(0.45, 1, smooth(this.rise)) : 1);
      const cocked = this.act?.kind === 'cock';
      let dip = this.aimsLow ? DROP * (cocked ? 0.8 : 1) : cocked ? 0.05 * this.charge : this.act?.kind === 'crouch' ? 0.2 : this.guard ? 0.04 : this.step ? 0.07 : this.aid > 0 ? 0.1 : 0;
      if (this.act?.kind === 'stoop') dip = this.act.phase === 'windup' ? STOOP.dip * this.act.low : STOOP.dip * this.act.low * (1 - smooth(this.act.t / this.act.T.recover));
      if (this.slip && this.slip.y < 0 && this.guard) dip += -BOX.dip * this.slip.y;
      dip = Math.max(dip, this.kneel);
      if (this.duck > 0) dip = DUCK.down;
      else if (this.cond.limping > 0 && this.legs === 2 && this.feet[this.cond.limp > 0 ? 1 : 0].t < 1) dip += 0.06 * this.cond.limping; // weight on the bad leg
      this.hipY += (stand - dip - this.hipY) * Math.min(1, h * (this.duck > 0 || this.slip || this.act?.kind === 'stoop' ? 34 : 16));
      if (this.kerb !== 0) {
        this.kerbV += clamp(-clamp(this.kerb * 12, -2.4, 2.4) - this.kerbV, -30 * h, 30 * h);
        this.kerb += this.kerbV * h;
        if (Math.abs(this.kerb) < 0.002) this.kerb = this.kerbV = 0;
      }
      ay = clamp(1050 * (this.ground.y + this.hipY + this.kerb - b.y) - 58 * (this.vel[1] - this.ground.vy - this.kerbV), -120, 260);
      this.ground.y += this.ground.vy * h;
    } else {
      ay = -GRAVITY;
      this.kerb = this.kerbV = 0;
      if (this.wade > 0 && this.climb <= 0) ay -= WATER.drag * Math.min(0, this.vel[1]);
    }
    const grip = this.grounded ? (this.brink ? EDGE.grip : this.step ? STEP.grip : this.shove > 0 ? 9 : MOVE.accel) : this.want[0] || this.want[2] ? MOVE.airAccel : 0;
    const keen = this.step ? 60 : 24;
    let wx = this.want[0];
    let wz = this.want[2];
    const l = Math.hypot(wx, wz);
    if (!this.grounded && !this.touchdown && l > 0.1) {
      // In the air the stick steers. Pushing it the way one is flying is no brake.
      const along = (this.vel[0] * wx + this.vel[2] * wz) / l;
      if (along > l) {
        wx *= along / l;
        wz *= along / l;
      }
    }
    let ax = (wx - this.vel[0]) * keen;
    let az = (wz - this.vel[2]) * keen;
    const a = Math.hypot(ax, az);
    if (a > grip) {
      ax *= grip / a;
      az *= grip / a;
    }
    this.shunt(ax * h, ay * h, az * h);
  }

  // ---------------------------------------------------------------- where every part should be

  #pose(dt) {
    const { fr, act, w } = this;
    if (this.gait.on) {
      const { spine: s } = this;
      qMul(qMul(qY(this.yaw + s.hips, Q1), qX(s.bend * 0.3, Q2), Q3), qZ(-this.list, Q2), Q3);
      this.#steer(PART.PELVIS, Q3, 24, 1400, dt);
      qMul(qY(this.yaw + s.twist, Q1), qMul(qX(s.bend, Q2), qZ(-s.tilt, Q4), Q4), Q3);
      this.#steer(PART.CHEST, Q3, 26, 1700, dt);
      this.#foresee(dt);
      this.#head(dt, 1);
      this.#paces(dt);
      this.#hang(dt);
      this.#flow();
      return;
    }
    const side = this.hand || 1;
    const stance = this.unarmed ? 1 : side; // boxers keep the left in front, whichever hand is busy
    const to = this.spineTo;
    const rest = -CARRY[w.key].turn * stance;
    // Trunk: a bladed stance that coils and uncoils with every blow.
    to.twist = rest;
    to.bend = 0.07 + clamp((this.vel[0] - this.ground.vx) * fr.f[0] + (this.vel[2] - this.ground.vz) * fr.f[2], -4, 6) * 0.03;
    to.tilt = 0;
    let quick = 14;
    let hips = 0.35; // how much of the chest's turn the hips take part in
    let ahead = null; // where the chest will be turned a moment from now: a blow starts at the hips
    if (this.stun > 0) {
      const k = this.stun / this.stunFull;
      to.bend = -0.38 * k + 0.1;
      to.twist = 0.4 * Math.sin(this.sim.time * 9) * k;
      to.tilt = 0.25 * Math.cos(this.sim.time * 7) * k;
      quick = 10;
    } else if (this.kicking) {
      to.bend = -0.75;
      to.twist = -0.5 * side;
    } else if (act && act.kind === 'butt') {
      to.bend = act.u < 0 ? 0.5 * act.u : 0.85 * act.u;
      to.twist = 0;
      quick = act.phase === 'strike' ? 60 : 18;
    } else if (this.duck > 0) {
      to.bend = DUCK.bend;
      quick = 30;
    } else if (this.guard) {
      // Towards whatever is coming, so that both arms get there.
      to.twist = -0.16 * stance - (this.weapon && this.guardAngle !== null ? 0.3 * Math.cos(this.guardAngle) : 0);
      to.bend = 0.12;
      if (this.slip) {
        const { x, y } = this.slip;
        to.tilt = BOX.tilt * x * (y < 0 ? 1 + 0.3 * y : 1);
        to.bend += y < 0 ? -BOX.roll * y : -BOX.pull * y;
        quick = 24;
      }
    } else if (act) {
      if (act.kind === 'slash') {
        const coming = act.phase === 'windup' && act.T.windup - act.t < HIPS.lead;
        ahead = trunk(w, fr, act.a, act.b, coming ? HIPS.u : act.phase === 'strike' ? Math.min(1, act.u + HIPS.u) : act.phase === 'windup' ? 0 : 1, to).twist;
        trunk(w, fr, act.a, act.b, act.phase === 'windup' ? 0 : act.phase === 'strike' ? act.u : 1, to);
        hips = HIPS.share;
        if (act.phase === 'recover') {
          const k = smooth(act.t / act.T.recover);
          to.twist = lerp(to.twist, rest, k);
          to.bend *= 1 - k;
          ahead = to.twist;
          hips = lerp(hips, 0.35, k);
        }
        quick = act.phase === 'strike' ? 40 : 20;
      } else if (act.kind === 'stab') {
        const u = act.phase === 'windup' ? 0 : act.phase === 'strike' ? act.u : 1 - smooth(act.t / act.T.recover);
        // The left is in front already: a jab only sends that shoulder further. The right comes with the whole hip,
        // unless the other hand has to stay on the weapon as well.
        if (side !== stance) to.twist = lerp(0.2, 0.62, u) * side;
        else if (w.key === 'pike') to.twist = lerp(-0.7, -0.15, u) * side;
        else to.twist = (twoHanded(w) ? lerp(-0.34, 0.12, u) : lerp(-0.62, 0.42, u)) * side;
        to.bend = lerp(0, 0.24, u);
        hips = 0.5;
        quick = act.phase === 'strike' ? 36 : 20;
      } else if (act.kind === 'cock') {
        this.#cockLine(act);
        trunk(w, fr, act.a, act.b, 0, to);
        to.twist *= 0.5 + 0.5 * this.charge;
        hips = HIPS.share;
        quick = 16;
      } else if (act.kind === 'throw') {
        const u = act.phase === 'windup' ? 0 : 1;
        to.twist = lerp(-0.75, 0.4, u) * side;
        to.bend = lerp(-0.2, 0.3, u);
        quick = 24;
      } else if (act.kind === 'gun') {
        to.twist = (w.grip2 === null ? -0.05 : -0.55) * side; // a pistol square on, a long gun side on
        to.bend = 0.04 - this.kick * 0.12;
        quick = 22;
      } else if (act.kind === 'boot') {
        to.bend = act.phase === 'strike' ? -0.4 : -0.1;
        to.twist = 0.3 * act.leg;
      } else if (act.kind === 'saw') {
        to.twist = -0.25 * side;
        to.bend = 0.2;
      } else if (act.kind === 'crouch') {
        to.bend = 0.5;
        quick = 26;
      } else if (act.kind === 'stoop') {
        const u = act.low * (act.phase === 'windup' ? smooth(act.t / (act.T.windup * 0.8)) : 1 - smooth(act.t / act.T.recover));
        to.bend = lerp(to.bend, STOOP.bend, u);
        to.twist = lerp(to.twist, -0.35 * side, u); // the shoulder of the hand that reaches goes forward
        quick = 30;
      }
    }
    to.bend += KNEEL.bend * this.kneel;
    if (this.step) {
      // Lean into it.
      to.tilt += (this.step.x * fr.r[0] + this.step.z * fr.r[2]) * 0.045;
      to.bend += (this.step.x * fr.f[0] + this.step.z * fr.f[2]) * 0.03;
      quick = Math.max(quick, 22);
    } else if (this.aid > 0) to.bend += 0.28;
    const e = 1 - Math.exp(-quick * dt);
    this.spine.twist += (to.twist - this.spine.twist) * e;
    this.spine.bend += (to.bend - this.spine.bend) * e;
    this.spine.tilt += (to.tilt - this.spine.tilt) * e;
    to.hips = (ahead === null ? to.twist : ahead) * hips;
    this.spine.hips += (to.hips - this.spine.hips) * e;
    const s = this.spine;

    const soft = this.rise < 1 ? 0.25 + 0.75 * this.rise : 1;
    const flop = this.stun > 0 ? 0.35 : 1;
    qMul(qY(this.yaw + s.hips, Q1), qX(s.bend * 0.25 + (this.kicking ? -0.5 : 0), Q2), Q3);
    if (this.list !== 0) {
      this.list = Math.abs(this.list) < 0.002 ? 0 : this.list * (1 - e);
      qMul(Q3, qZ(-this.list, Q2), Q3);
    }
    this.#steer(PART.PELVIS, Q3, 24 * soft, 1400, dt);
    qMul(qY(this.yaw + s.twist, Q1), qMul(qX(s.bend, Q2), qZ(-s.tilt, Q4), Q4), Q3);
    this.#steer(PART.CHEST, Q3, 26 * soft, 1700, dt);
    this.#foresee(dt);
    this.#head(dt, soft);
    this.#legs(dt, soft);
    this.#arms(dt, soft, flop);
    this.#flow();
  }

  #head(dt, soft) {
    if (this.off & 1) return;
    const h = this.parts[0];
    const d = set(V1, this.look[0] - h.x, this.look[1] - h.y, this.look[2] - h.z);
    const turnTo = clamp(wrapAngle(yawOf(d) - this.yaw), -1, 1);
    const nodTo = clamp(-Math.atan2(d[1], Math.hypot(d[0], d[2])), -0.6, 0.5);
    if (this.gait.on) {
      // At ease a head sets off gently and comes to rest gently.
      const { gait: g } = this;
      g.turnV += (EASY.head * EASY.head * (turnTo - this.turn) - 2 * EASY.head * g.turnV) * dt;
      g.nodV += (EASY.head * EASY.head * (nodTo - this.nod) - 2 * EASY.head * g.nodV) * dt;
      this.turn += g.turnV * dt;
      this.nod += g.nodV * dt;
    } else {
      const e = 1 - Math.exp(-16 * dt);
      this.turn += (turnTo - this.turn) * e;
      this.nod += (nodTo - this.nod) * e;
    }
    const { turn, nod } = this;
    const wob = this.stun > 0 ? 0.35 * Math.sin(this.sim.time * 13) : 0;
    qMul(qY(this.yaw + turn + wob, Q1), qX(nod + (this.stun > 0 ? 0.3 : 0), Q2), Q3);
    this.#steer(0, Q3, 18 * soft, 1100, dt);
  }

  // Sets a part's muscle so that it reaches rotation q at the end of this tick.
  #steer(i, q, omega, torque, dt, zeta = 1) {
    const b = this.parts[i];
    if (this.isOff(i)) return;
    const g = this.goal[i];
    qLog(qMul(q, qConj(g, Q5), Q5), V8);
    const l = len(V8);
    // Follow the plan's own speed, unless the plan jumped.
    const k = l > 1.15 ? 0 : 1 / dt;
    const { sx, sy, sz } = b;
    b.sx = V8[0] * k;
    b.sy = V8[1] * k;
    b.sz = V8[2] * k;
    // ...and its acceleration, so that nothing lags behind.
    b.wx += b.sx - sx;
    b.wy += b.sy - sy;
    b.wz += b.sz - sz;
    const from = k ? g : q;
    b.tx = from[0];
    b.ty = from[1];
    b.tz = from[2];
    b.tw = from[3];
    setQ(g, q[0], q[1], q[2], q[3]);
    // A part that has just been hit hangs loose, then finds its strength again.
    const n = this.numb[i];
    b.omega = omega * (1 - 0.7 * n);
    b.torque = torque * (1 - n) ** 2 + 260;
    b.zeta = zeta;
    b.power = 1;
  }

  /** A blow with impulse k (kg m/s) along d at point p: the part is thrown off course for a moment. */
  jolt(i, d, k, p) {
    const b = this.parts[i];
    if (b.power > 0) {
      // Loose for this one blow: twist it as if it were limp.
      const x = p[0] - b.x;
      const y = p[1] - b.y;
      const z = p[2] - b.z;
      const w = set(V1, y * d[2] - z * d[1], z * d[0] - x * d[2], x * d[1] - y * d[0]);
      const most = 22 / Math.max(len(w) * k * (1 / b.inertia), 22);
      const s = k * (1 / b.inertia) * most;
      b.wx += w[0] * s;
      b.wy += w[1] * s;
      b.wz += w[2] * s;
      this.numb[i] = Math.min(1, this.numb[i] + 0.25 + k * 0.05);
    }
    b.push(d[0] * k, d[1] * k, d[2] * k, p);
  }

  #foot(side) {
    // p: where it is planted, now: where it is this moment, at: the same relative to the hip.
    // Walking about it also has a direction (yaw), a heel that comes up (radians), a share of its way (way), the height of the floor there (base), and
    // s0: at which phase of a step it left the ground, -1 = no such step; mid: where the body was then (x, z), and arc: how far that is now beside the
    // straight line to where the foot comes down; high: the height it comes down at,
    // as far as the foot has taken notice.
    return { side, p: null, now: [0, 0, 0], at: [0, -0.85, 0], from: [0, 0, 0], to: [0, 0, 0], t: 1, T: 0.2, lift: 0.1, yaw: 0, heel: 0, way: 0, base: 0, s0: -1, mid: [0, 0], arc: [0, 0], high: 0 };
  }

  // Legs of somebody who walks about: each foot stands where it stands, rolls over its ball, swings through and comes down in front.
  #paces(dt) {
    const { gait: g, ground } = this;
    for (const f of this.feet) {
      const hip = this.#hip(f.side, V1);
      if (!f.p) {
        f.p = [hip[0] + f.at[0], ground.y + BALL.sole, hip[2] + f.at[2]];
        f.t = 1;
        f.s0 = -1;
      }
      if (f.t >= 1) f.base = f.p[1] - BALL.sole;
      if (ground.vx !== 0 || ground.vy !== 0 || ground.vz !== 0) {
        // On something that moves.
        for (const v of [f.p, f.from]) set(v, v[0] + ground.vx * dt, v[1] + ground.vy * dt, v[2] + ground.vz * dt);
        f.mid[0] += ground.vx * dt;
        f.mid[1] += ground.vz * dt;
      }
      const other = this.feet[f.side > 0 ? 1 : 0];
      const phase = f.side > 0 ? g.phase : (g.phase + 0.5) % 1;
      const moving = g.steps;
      if (f.t >= 1) {
        this.#stands(f, moving && phase < 0.93 ? WALK.heelOf(phase, g.v) * g.go : 0, dt);
        let far = dist(f.now, hip);
        for (let i = 0; i < 6 && far > BALL.leg + 0.001 && f.heel < 1.15; i++) {
          // Too far behind for a leg: up on the ball of the foot, no further than it takes.
          f.heel = Math.min(1.15, f.heel + (far - BALL.leg) / 0.12);
          this.#onBall(f);
          far = dist(f.now, hip);
        }
        const d = WALK.dutyOf(g.v);
        if (moving && ((phase >= d && phase < 0.93 && (other.t >= 1 || WALK.runs(g.v) > 0.05)) || far > BALL.leg + 0.03)) {
          this.#lifts(f, phase >= d && phase < d + 0.04 ? d : Math.min(phase, 0.9));
        } else if (!moving && other.t >= 1) {
          this.#home(f);
          const turned = Math.abs(wrapAngle(this.yaw - f.side * 0.2 - f.yaw));
          const gone = Math.hypot(f.to[0] - f.p[0], f.to[2] - f.p[2]);
          if (gone > 0.13 || turned > 0.6 || f.heel > 0.3) {
            this.#lifts(f, -1);
            f.T = 0.24 + 0.2 * gone;
            f.lift = 0.035 + 0.06 * gone;
          }
        }
      }
      if (f.t < 1) this.#swings(f, phase, dt);
      // The knee looks where the foot does, unless the body has turned too far away from it.
      const turn = f.t >= 1 ? wrapAngle(this.yaw - f.side * 0.15 - f.yaw) : 0;
      const pole = yawDir(f.yaw + turn - clamp(turn, -0.3, 0.3), V2);
      // However the plan changes, a foot takes time to get there.
      sub(f.now, hip, V4);
      const far = Math.hypot(V4[0] - f.at[0], V4[1] - f.at[1], V4[2] - f.at[2]);
      if (far > 15 * dt) mix(f.at, V4, (15 * dt) / far, f.at);
      else set(f.at, V4[0], V4[1], V4[2]);
      add(hip, f.at, V4);
      limb(hip, V4, THIGH, SHIN, pole, 1, QA, QB, V3);
      this.#steer(f.side > 0 ? PART.THIGH_R : PART.THIGH_L, QA, 26, 3200, dt);
      this.#steer(f.side > 0 ? PART.SHIN_R : PART.SHIN_L, QB, 30, 3600, dt);
    }
  }

  #lifts(f, s0) {
    set(f.from, f.now[0], f.now[1], f.now[2]);
    set(f.to, f.p[0], f.p[1], f.p[2]);
    f.t = 0;
    f.s0 = s0;
    f.way = 0;
    this.#middle(f.mid);
  }

  // The middle between the feet, without the sway of the hips.
  #middle(out) {
    const { gait: g, fr, pelvis } = this;
    out[0] = pelvis.x - fr.r[0] * g.side;
    out[1] = pelvis.z - fr.r[2] * g.side;
  }

  #stands(f, heel, dt) {
    f.heel += clamp(heel - f.heel, -6 * dt, 14 * dt);
    this.#onBall(f);
  }

  // The ankle goes round the ball of the foot.
  #onBall(f) {
    const s = Math.sin(f.heel);
    const c = 1 - Math.cos(f.heel);
    const d = yawDir(f.yaw, V3);
    const ahead = BALL.ahead * c + BALL.sole * s;
    set(f.now, f.p[0] + d[0] * ahead, f.p[1] + BALL.ahead * s - BALL.sole * c, f.p[2] + d[2] * ahead);
  }

  // Where a foot belongs when its owner stands about.
  #home(f) {
    const { gait: g, fr, pelvis } = this;
    const out = f.side * (0.115 + 0.008 * this.walk) - g.side;
    const ahead = f.side * (this.id % 2 === 0 ? 0.035 : -0.035);
    this.#onFloor(f, pelvis.x + fr.r[0] * out + fr.f[0] * ahead, pelvis.z + fr.r[2] * out + fr.f[2] * ahead);
  }

  // The ankle's place when the foot comes down at x, z: on what lies there, unless that is too far up or down for a step, from the other foot or
  // from the slope they are on.
  #onFloor(f, x, z) {
    const { ground, pelvis } = this;
    const { n } = ground;
    const { base } = this.feet[f.side > 0 ? 1 : 0];
    const slope = n && n[1] > 0.5 ? ground.y - ((x - pelvis.x) * n[0] + (z - pelvis.z) * n[2]) / n[1] : base;
    const hit = this.sim.ground.ray([x, pelvis.y + 0.3, z], DOWN, 2.4);
    const y = hit ? pelvis.y + 0.3 - hit.t : base;
    set(f.to, x, (y < Math.max(base, slope) + EASY.high && y > Math.min(base, slope) - EASY.deep ? y : base) + BALL.sole, z);
  }

  // A foot in the air, on the way to where the hips will need it.
  #swings(f, phase, dt) {
    const { gait: g, vel, ground, pelvis } = this;
    const fresh = f.t === 0;
    let s;
    let left = 0; // seconds
    let yaw = this.yaw;
    if (f.s0 < 0) {
      f.t = Math.min(1, f.t + dt / f.T);
      left = (1 - f.t) * f.T;
      s = f.t;
      this.#home(f);
      yaw -= f.side * 0.2;
      set(SWING, smooth(s), Math.sin(s * Math.PI) * f.lift, 0);
      f.arc[0] = f.arc[1] = 0;
    } else {
      s = phase >= f.s0 ? (phase - f.s0) / (1 - f.s0) : 1;
      f.t = s;
      left = s < 1 ? (1 - phase) / g.rate : 0;
      const v0 = Math.max(0, g.v);
      const v1 = g.to > g.pace ? Math.min(g.to, g.pace + EASY.up * left) : Math.max(g.to, g.pace - EASY.stop * left);
      const turn = clamp(g.spin * left, -0.9, 0.9);
      const go = yawDir(this.yaw + turn * 0.5, V3);
      const way = (v0 + v1) * 0.5 * left;
      const front = WALK.frontOf(v1) * g.short * smooth(v1 / 0.7);
      const beside = f.side * lerp(0.1, WALK.besideOf(v1), smooth(v1 / 0.8)) - g.side;
      const there = yawDir(this.yaw + turn, V2);
      yaw += turn - f.side * lerp(0.13, 0.05, WALK.runs(g.v));
      const x = pelvis.x + go[0] * way + ground.vx * left + there[0] * front - there[2] * beside;
      const z = pelvis.z + go[2] * way + ground.vz * left + there[2] * front + there[0] * beside;
      this.#onFloor(f, x, z);
      // The body goes round a curve and not straight to that place, and a foot in the air goes with the body.
      const { here } = WALLS;
      this.#middle(here);
      f.arc[0] = here[0] - lerp(f.mid[0], here[0] + go[0] * way + ground.vx * left, s);
      f.arc[1] = here[1] - lerp(f.mid[1], here[1] + go[2] * way + ground.vz * left, s);
      WALK.swingOf(s, g.v, SWING, Math.min(1, (1 - f.s0) / (1 - WALK.dutyOf(g.v))));
    }
    if (f.t >= 1) {
      f.p = [f.to[0], f.to[1], f.to[2]];
      f.base = f.to[1] - BALL.sole;
      f.yaw = yaw;
      f.heel = 0;
      f.s0 = -1;
      set(f.now, f.p[0], f.p[1], f.p[2]);
      return;
    }
    // If it turns out on the way that the foot will come down higher or lower, it goes there quickly, but it does not jump.
    const least = Math.max(EASY.quick * dt, Math.abs(f.to[1] - f.high) * Math.min(1, dt / Math.max(dt, left - 2 * dt)));
    if (fresh) f.high = f.to[1];
    else f.high += clamp(f.to[1] - f.high, -least, least);
    f.to[1] = f.high;
    let k = SWING[0];
    // Along the slope with the body, and over an edge quickly up or late down.
    const hill = this.gait.grade * ((f.to[0] - f.from[0]) * this.fr.f[0] + (f.to[2] - f.from[2]) * this.fr.f[2]);
    const rise = f.to[1] - f.from[1] - hill;
    f.base = f.p[1] - BALL.sole + (f.to[1] - f.p[1]) * k;
    // Up a step the foot goes up first and then over; down a step it is the other way round.
    const ky = rise > 0.02 ? smooth(Math.min(1, s / 0.45)) : rise < -0.12 ? smooth((s - 0.35) / 0.65) : k;
    const y = f.from[1] + hill * k + rise * ky + SWING[1];
    if (f.to[1] - f.p[1] > 0.05 && s < 0.9) {
      // Its edge is in the way until the foot is above it.
      const d = yawDir(f.yaw, V3);
      k = Math.min(k, f.way + 9 * dt);
      const edge = this.sim.ground.floor(lerp(f.from[0], f.to[0], k) + d[0] * 0.17, lerp(f.from[2], f.to[2], k) + d[2] * 0.17, f.to[1] + 0.3);
      // (Up a slope the ground at the toes is higher anyway: that is no edge.)
      const lean = Math.max(0, g.grade * 0.17 * (d[0] * this.fr.f[0] + d[2] * this.fr.f[2]));
      if (edge !== null && edge.y + BALL.sole - lean > y) k = f.way;
    }
    f.way = k;
    const out = f.side * SWING[2];
    const { r } = this.fr;
    set(f.now, lerp(f.from[0], f.to[0], k) + r[0] * out + f.arc[0], y, lerp(f.from[2], f.to[2], k) + r[2] * out + f.arc[1]);
    f.yaw += wrapAngle(yaw - f.yaw) * Math.min(1, dt * 9);
    f.heel = 0;
  }

  // Feet stay planted until the body has moved too far, then step: no skating.
  #legs(dt, soft) {
    const { fr } = this;
    const side = this.unarmed ? 1 : this.hand || 1;
    const vx = this.vel[0] - this.ground.vx;
    const vz = this.vel[2] - this.ground.vz;
    const speed = Math.hypot(vx, vz);
    for (const f of this.feet) {
      const right = f.side > 0;
      const thigh = right ? PART.THIGH_R : PART.THIGH_L;
      const shin = right ? PART.SHIN_R : PART.SHIN_L;
      if (this.isOff(thigh)) continue;
      const hip = this.#hip(f.side, V1);
      const boot = this.act?.kind === 'boot' && this.act.leg === f.side ? this.act : null;
      const pole = mad(fr.f, fr.r, f.side * 0.3, V2);
      let omega = 24 * soft;
      if (boot) {
        const u = boot.phase === 'windup' ? 0 : boot.phase === 'strike' ? smooth(boot.t / boot.T.strike) : 1 - smooth(boot.t / boot.T.recover);
        boot.u = u;
        const d = norm(sub(boot.a, hip, V3), V3, fr.f);
        mad(hip, d, lerp(0.42, 0.84, u), V4);
        if (u < 0.3) V4[1] += 0.1;
        omega = 40;
        f.p = null;
      } else if (!this.grounded || this.kicking) {
        this.#airFoot(f, hip, V4);
        omega = this.kicking ? 32 : 20 * soft;
        f.p = null;
      } else {
        this.#groundFoot(f, hip, dt, speed, vx, vz, side);
        set(V4, f.now[0], f.now[1], f.now[2]);
      }
      // However the plan changes, a foot takes time to get there.
      sub(V4, hip, V4);
      const far = Math.hypot(V4[0] - f.at[0], V4[1] - f.at[1], V4[2] - f.at[2]);
      const most = (boot || this.kicking ? 18 : 15) * dt;
      if (far > most) mix(f.at, V4, most / far, f.at);
      else set(f.at, V4[0], V4[1], V4[2]);
      add(hip, f.at, V4);
      limb(hip, V4, THIGH, SHIN, pole, 1, QA, QB, V3);
      this.#steer(thigh, QA, omega, 3200, dt);
      if (!this.isOff(shin)) this.#steer(shin, QB, omega * 1.15, 3600, dt);
    }
  }

  #airFoot(f, hip, out) {
    const { fr } = this;
    if (this.kicking && this.air < KICK.tuck) {
      mad(hip, fr.f, 0.3, out);
      out[1] -= 0.28;
      return;
    }
    if (this.kicking) {
      // Both boots forward.
      mad(hip, fr.f, 0.78, out);
      mad(out, fr.r, f.side * -0.03, out);
      out[1] += 0.12 + (f.side > 0 ? 0.04 : -0.04);
      return;
    }
    if (this.dash > 0) {
      // Knees up: low cuts pass underneath.
      mad(hip, fr.f, f.side > 0 ? 0.06 : 0.22, out);
      out[1] -= 0.34;
      return;
    }
    const up = clamp(this.vel[1] * 0.05, -0.1, 0.22);
    mad(hip, fr.f, f.side > 0 ? -0.24 : 0.22, out);
    out[1] -= 0.62 - up * (f.side > 0 ? 1.2 : 0.6);
  }

  #groundFoot(f, hip, dt, speed, vx, vz, side) {
    const { fr, ground, pelvis } = this;
    // The home spot: which foot is in front is a matter of the weapon.
    const { lead: front } = CARRY[this.w.key];
    const fwd = (f.side === side ? -front : front) * (speed > 2.5 ? 0.4 : 1);
    const out = 0.15 + (this.legs === 1 ? -0.13 : 0);
    const lead = f.t < 1 ? f.T * (1 - f.t) + 0.11 : 0.11;
    const hx = pelvis.x + fr.r[0] * f.side * out + fr.f[0] * fwd + vx * lead;
    const hz = pelvis.z + fr.r[2] * f.side * out + fr.f[2] * fwd + vz * lead;
    if (!f.p) {
      // Just landed: put it down where it is, and let the next step tidy up.
      f.p = [hip[0] + f.at[0], ground.y + 0.075, hip[2] + f.at[2]];
      f.t = 1;
    }
    // Planted feet ride on whatever moves under them.
    f.p[0] += ground.vx * dt;
    f.p[1] += ground.vy * dt;
    f.p[2] += ground.vz * dt;
    const other = this.feet[f.side > 0 ? 1 : 0];
    const gone = Math.hypot(f.p[0] - hx, f.p[2] - hz);
    if (f.t >= 1) {
      const otherBusy = other.t < 0.55 && this.legs === 2;
      if (gone > 0.13 + speed * 0.03 && !otherBusy) {
        f.t = 0;
        f.T = clamp(0.24 - speed * 0.02, 0.13, 0.24);
        f.lift = 0.07 + speed * 0.018;
        set(f.from, f.p[0], f.p[1], f.p[2]);
      }
    }
    if (f.t < 1) {
      f.t = Math.min(1, f.t + dt / f.T);
      const floor = this.sim.ground.ray([hx, pelvis.y, hz], DOWN, 1.8);
      const under = floor ? pelvis.y - floor.t : ground.y;
      const y = (Math.abs(under - ground.y) < 0.42 ? under : ground.y) + 0.075;
      set(f.to, hx, y, hz);
      const k = smooth(f.t);
      set(f.p, lerp(f.from[0], f.to[0], k), lerp(f.from[1], f.to[1], k), lerp(f.from[2], f.to[2], k));
      set(f.now, f.p[0], f.p[1] + Math.sin(f.t * Math.PI) * f.lift, f.p[2]);
    } else set(f.now, f.p[0], f.p[1], f.p[2]);
  }

  // The line a cocked weapon threatens: from the finger's side of the enemy, through the middle, to the other side.
  #cockLine(act) {
    act.a ||= [0, 0, 0];
    act.b ||= [0, 0, 0];
    let x = this.input.ax;
    let y = this.input.ay;
    const l = Math.hypot(x, y - 0.25);
    if (l < 0.16) {
      x = 0.45 * (this.hand || 1);
      y = 0.6;
    } else {
      x = (x / l) * 0.6;
      y = 0.25 + ((y - 0.25) / l) * 0.6;
    }
    this.spot(x, y, this.input.yaw, act.a);
    this.spot(-x, 0.5 - y, this.input.yaw, act.b);
  }

  // Into the coat for the weapon and up with it, or the other way round. Bare hands only go up.
  #coat(act, S, side, dt) {
    const { fr, hold } = this;
    const { w } = act;
    const k = act.t / act.T.coat;
    const at = act.kind === 'draw' ? AWAY.grasp : 1 - AWAY.grasp;
    if (w === null) return ease(hold, HOLD_B, 16 * dt);
    const first = Math.min(1, k / at);
    const then = clamp((k - at) / (1 - at), 0, 1);
    if (act.kind === 'draw') {
      if (!act.done) return blendHold(act.from, coatHold(w, fr, side, false, HOLD_A), smooth(first), hold);
      if (onBack(w) && then < 0.5) return blendHold(act.from, coatHold(w, fr, side, true, HOLD_A), smooth(then * 2), hold);
      if (onBack(w)) return blendHold(coatHold(w, fr, side, true, HOLD_A), HOLD_B, smooth(then * 2 - 1), hold);
      blendHold(act.from, HOLD_B, smooth(then), hold);
      return mad(hold.h, fr.f, 0.12 * Math.sin(then * Math.PI), hold.h); // out in front, not through the belly
    }
    if (onBack(w) && first < 0.5) return blendHold(act.from, coatHold(w, fr, side, true, HOLD_A), smooth(first * 2), hold);
    if (onBack(w)) return blendHold(coatHold(w, fr, side, true, HOLD_A), coatHold(w, fr, side, false, HOLD_C), smooth(first * 2 - 1), hold);
    blendHold(act.from, coatHold(w, fr, side, false, HOLD_A), smooth(first), hold);
    return mad(hold.h, fr.f, 0.1 * Math.sin(first * Math.PI), hold.h);
  }

  #arms(dt, soft, flop) {
    const { fr, act, w } = this;
    this.gait.hung = -1;
    const side = this.hand;
    const S = this.#shoulder(side || 1, V5);
    const aim = norm(sub(this.look, S, V9), V9, fr.f);
    aim[1] = clamp(aim[1], -0.7, 0.7);
    norm(aim, aim);
    let omega = 26;
    let fling = 0;
    const hold = this.hold;
    readyHold(w, fr, aim, side || 1, HOLD_B);
    this.#short(S, HOLD_B);
    if (this.cond.force < 1 || this.cond.draw > 1) HOLD_B.h[1] -= 0.07; // a bad arm cannot keep it up
    if (this.stun > 0) {
      const k = this.stun / this.stunFull;
      mad(HOLD_B.h, fr.r, (side || 1) * 0.35 * k, HOLD_B.h);
      HOLD_B.h[1] -= 0.12 * k;
      ease(hold, HOLD_B, 9 * dt);
      omega = 13;
      fling = 0.9 * k;
    } else if (this.guard) {
      guardHold(w, fr, aim, this.guardAngle, side || 1, HOLD_B);
      ease(hold, HOLD_B, this.guard === 2 ? 34 * dt : 24 * dt);
      omega = 38;
    } else if (!act || act.kind === 'crouch' || act.kind === 'butt') {
      ease(hold, HOLD_B, 13 * dt);
      if (act) fling = 0.8;
    } else if (act.phase === 'coat') {
      this.#coat(act, S, side || 1, dt);
      omega = 40;
    } else if (act.kind === 'cock') {
      this.#cockLine(act);
      this.#swing(act, S, 0.02, side || 1, HOLD_A);
      const k = smooth(clamp(act.t / 0.2, 0, 1)) * (0.75 + 0.25 * this.charge);
      if (this.charge >= 1) HOLD_A.h[1] += Math.sin(this.sim.time * 70) * 0.004;
      blendHold(HOLD_B, HOLD_A, k, HOLD_A);
      ease(hold, HOLD_A, 22 * dt);
      omega = 32;
      fling = 0.35 * this.charge;
    } else if (act.kind === 'slash' || act.kind === 'stab') {
      if (act.phase === 'windup') {
        const k = smooth(act.t / act.T.windup);
        act.u = 0;
        this.#attackHold(act, 0, HOLD_A);
        blendHold(act.from, HOLD_A, k, hold);
        fling = 0.6 * k;
        omega = 46;
      } else if (act.phase === 'strike') {
        const k = act.t / act.T.strike;
        act.u = act.kind === 'slash' ? slashEase(k) : smooth(Math.min(1, k * 1.5));
        this.#attackHold(act, act.u, hold);
        fling = 0.6 + 0.4 * act.u;
        omega = 62;
      } else {
        blendHold(act.from, HOLD_B, smooth(act.t / act.T.recover), hold);
        fling = 1 - act.t / act.T.recover;
        omega = 32;
      }
    } else if (act.kind === 'recoil') {
      // Bounced off: the weapon is thrown up and back before it can be used again.
      const k = act.t / act.T.recover;
      mad(HOLD_B.h, fr.f, -0.2 * (1 - k), HOLD_B.h);
      mad(HOLD_B.h, fr.r, 0.22 * (side || 1) * (1 - k), HOLD_B.h);
      ease(hold, HOLD_B, 12 * dt);
      omega = 20;
      fling = 1 - k;
    } else if (act.kind === 'throw') {
      const u = act.phase === 'windup' ? 0 : act.phase === 'strike' ? act.t / act.T.strike : 1;
      norm(sub(act.a, S, V6), V6, fr.f);
      throwHold(act.w, fr, V6, u, side || 1, HOLD_A);
      if (act.phase === 'windup') blendHold(act.from, HOLD_A, smooth(act.t / act.T.windup), hold);
      else if (act.phase === 'strike') copyHold(HOLD_A, hold);
      else blendHold(act.from, HOLD_B, smooth(act.t / act.T.recover), hold);
      omega = 52;
      fling = 0.7 * (1 - u);
    } else if (act.kind === 'stoop') {
      if (act.phase === 'windup') {
        // Down to the grip, turned the way it lies, so that it is already in place when the fingers close.
        const { body } = act.item;
        setQ(Q3, body.qx, body.qy, body.qz, body.qw);
        qRot(Q3, [0, 0, 1], HOLD_A.z);
        qRot(Q3, [0, 1, 0], HOLD_A.y);
        mad(set(HOLD_A.h, body.x - S[0], body.y + 0.03 - S[1], body.z - S[2]), HOLD_A.z, act.item.w.grip || 0, HOLD_A.h);
        blendHold(act.from, HOLD_A, smooth(act.t / (act.T.windup * 0.85)), hold);
      } else blendHold(act.from, HOLD_B, smooth(act.t / act.T.recover), hold);
      omega = 40;
    } else if (act.kind === 'gun') {
      norm(sub(act.a, S, V6), V6, fr.f);
      gunHold(w, fr, V6, this.kick, side || 1, HOLD_A);
      const raise = act.T.windup - (act.phase === 'aim' ? 0 : w.sure); // levelled by then, and quite still from the click to the shot
      if (act.phase !== 'recover' && act.t < raise) blendHold(act.from, HOLD_A, smooth(act.t / raise), hold);
      else copyHold(HOLD_A, hold);
      omega = 44;
    } else if (act.kind === 'saw') {
      this.spot(this.input.ax, this.input.ay, this.input.yaw, V6);
      norm(sub(V6, S, V6), V6, fr.f);
      mad(scale(V6, SAW, HOLD_A.h), fr.u, -0.16, HOLD_A.h);
      HOLD_A.h[1] += Math.sin(this.sim.time * 90) * 0.006;
      set(HOLD_A.z, V6[0], V6[1], V6[2]);
      set(HOLD_A.y, 0, 1, 0);
      ease(hold, HOLD_A, 16 * dt);
      omega = 34;
    }
    limitHand(hold.h, fr);
    this.#clearChest(hold, S);
    this.#slip(act, dt);

    // The other hand: on the weapon's second grip if it has one, otherwise free for balance. A pistol has none: there it
    // closes round the fingers of the first, but only to carry and to aim it.
    const other = side ? -side : -1;
    const fore = other > 0 ? PART.FORE_R : PART.FORE_L;
    const { dangling } = this.cond;
    const pair = w.kind === 'gun' && w.grip2 === null;
    const can = side && this.weapon && !this.isOff(fore) && this.stun <= 0 && dangling < 1 && this.aid <= 0;
    const both = can && (pair ? !this.guard && (!act || act.kind === 'gun') : w.grip2 !== null && act?.kind !== 'throw' && act?.kind !== 'tuck' && !(w.kind === 'gun' && act?.kind === 'slash'));
    this.both = clamp(this.both + (both ? 9 : -9) * dt, 0, 1);
    const S2 = this.#shoulder(other, V7);
    const grip = add(S, hold.h, V6);
    if (both && !pair) {
      this.#along(grip, hold.z, S2, act, dt);
      // Both arms have to reach: the shorter way of the two sets the limit.
      sub(mad(grip, hold.z, this.second - this.slide, V9), S2, V9);
      const over = (len(V9) - STRETCH) * smooth(this.both);
      if (over > 0) {
        mad(hold.h, V9, -over / len(V9), hold.h);
        add(S, hold.h, grip);
      }
    }

    qZY(hold.z, hold.y, Q3); // weapon rotation wanted at the end of the tick
    setQ(this.wq0, ...this.wq1);
    setQ(this.wq1, ...Q3);
    const strong = 9000 * flop;
    if (side) this.#arm(side, S, grip, omega * soft * flop, strong, dt);
    if (!this.isOff(other > 0 ? PART.ARM_R : PART.ARM_L)) {
      if (this.guard && w.kind === 'fists') set(V8, ...guardHold(w, fr, aim, this.guardAngle, other, HOLD_A).h);
      else if (this.aid > 0 && this.job) {
        const sore = this.parts[SORE[Math.max(this.job.region, 0)]];
        set(V8, sore.x + fr.f[0] * 0.15 - S2[0], sore.y + (this.job.region <= 0 ? 0.12 : 0) - S2[1], sore.z + fr.f[2] * 0.15 - S2[2]);
      } else if (dangling >= 1) {
        // A broken arm is pressed to the side. One without its tendons hangs.
        const bone = this.inj.wounds & ~this.inj.mended & (other > 0 ? WOUND.BONE_ARM_R : WOUND.BONE_ARM_L);
        if (bone) set(V8, fr.f[0] * 0.2 - fr.r[0] * other * 0.02, -0.41, fr.f[2] * 0.2 - fr.r[2] * other * 0.02);
        else set(V8, fr.r[0] * other * 0.05, -0.57, fr.r[2] * other * 0.05);
      } else {
        freeHand(w, fr, other, fling, V8);
        if (w.kind === 'fists' && side && this.stun <= 0 && (!act || act.punch || act.kind === 'cock')) set(V8, ...readyHold(w, fr, aim, other, HOLD_A).h);
      }
      blendHand(this.free, V8, 1 - Math.exp(-(this.guard ? 26 : 16) * dt), this.free);
      limitHand(this.free, fr);
      add(S2, this.free, V8);
      if (this.both > 0) {
        if (pair) mad(grip, fr.r, other * 0.03, V9);
        else if (w.grip2 === null) set(V9, V8[0], V8[1], V8[2]);
        else mad(grip, hold.z, this.second - this.slide, V9);
        mix(V8, V9, smooth(this.both), V8);
      }
      this.#arm(other, S2, V8, (both ? Math.max(omega, 24) : 20) * soft * flop, both ? strong : 3000, dt);
    }
  }

  // Arms that hang and swing. From wherever the hands were they get there in a moment.
  #hang(dt) {
    const { gait: g, fr, hold } = this;
    if (g.hung < 0) g.hung = 0;
    const fresh = g.hung === 0;
    const k = 1 - smooth(g.hung / EASY.ease);
    g.hung += dt;
    const main = this.hand || 1;
    // They swing in a plane between where the hips and where the shoulders look.
    const d = yawDir(this.yaw + this.spine.twist * 0.6, V9);
    const idle = Math.sin(this.sim.time * 1.5 + this.id) * (1 - g.go);
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? 1 : -1;
      const at = side === main ? hold.h : this.free;
      const off = g.hands[i];
      const phase = side > 0 ? g.phase : (g.phase + 0.5) % 1;
      const bad = this.cond.dangling > 0 && side !== main ? 0.3 : 1;
      const { h, e } = WALK.armOf(ARM, phase, g.v, g.go * bad, this.walk, side > 0, idle * side);
      if (this.wade > 0.3) {
        // Hands out of the water.
        h[1] += 0.07;
        h[2] += 0.3 * (this.wade - 0.3);
      }
      const right = [-d[2] * side, 0, d[0] * side];
      set(V8, d[0] * h[0] + right[0] * h[1], h[2], d[2] * h[0] + right[2] * h[1]);
      if (fresh) sub(at, V8, off);
      mad(V8, off, k, at);
      if (this.isOff(side > 0 ? PART.ARM_R : PART.ARM_L)) continue;
      const S = this.#shoulder(side, V5);
      add(S, at, V6);
      set(V2, d[0] * e[0] + right[0] * e[1], e[2], d[2] * e[0] + right[2] * e[1]);
      limb(S, V6, UPPER_ARM, FOREARM, this.#swivel(side, S, V6, dt), -1, QA, QB, V3);
      this.#steer(side > 0 ? PART.ARM_R : PART.ARM_L, QA, 24, 3000, dt);
      this.#steer(side > 0 ? PART.FORE_R : PART.FORE_L, QB, 29, 3900, dt);
    }
    this.both = Math.max(0, this.both - 9 * dt);
    setQ(this.wq0, this.wq1[0], this.wq1[1], this.wq1[2], this.wq1[3]);
    qZY(hold.z, hold.y, this.wq1);
  }

  // The main hand slides along the haft of an axe: up to the head to lift it, down to the other hand as it falls.
  #slip(act, dt) {
    const { w } = this;
    this.slid = this.slide;
    let to = w.grip || 0;
    let rate = 9;
    if (w.slide && this.weapon) {
      if (this.guard) to = w.slide[0] * 0.85;
      else if (act && act.kind === 'cock') to = w.slide[0];
      else if (act && act.kind === 'slash' && act.phase !== 'recover') {
        to = act.phase === 'windup' ? w.slide[0] : lerp(w.slide[0], w.slide[1], 1 - Math.max(0, 1 - act.u / 0.4) ** 2); // both hands are at the bottom before it lands
        rate = act.phase === 'windup' ? 14 : 60;
      }
    }
    this.slide += (to - this.slide) * (1 - Math.exp(-rate * dt));
  }

  // Works out where the second hand holds on, in metres from the weapon's origin: at its own place, or as near to it as the arm can reach.
  #along(grip, z, S2, act, dt) {
    const { w } = this;
    let want = w.grip2;
    if (w.feed && act && act.kind === 'stab') want = lerp(w.feed[0], w.feed[1], act.phase === 'strike' ? act.u : act.phase === 'recover' ? 1 - smooth(act.t / act.T.recover) : 0);
    const room = GRIPS[w.key][1].slide;
    let to = want;
    if (room) {
      let low = w.grip2 - room[0];
      let high = w.grip2 + room[1];
      if (w.grip2 < this.slide) high = Math.min(high, this.slide - PALMS);
      else low = Math.max(low, this.slide + PALMS);
      want = clamp(want, low, high);
      // Tries places along the haft: not further than the arm is long, not too near its own shoulder, and never inside the body.
      let least = 1e9;
      for (let i = 0; i <= PLACES; i++) {
        const at = i === 0 ? want : lerp(low, high, (i - 1) / (PLACES - 1));
        const k = at - this.slide;
        const x = grip[0] + z[0] * k;
        const y = grip[1] + z[1] * k;
        const v = grip[2] + z[2] * k;
        const d = Math.hypot(x - S2[0], y - S2[1], v - S2[2]);
        const bx = x - this.pc[0];
        const bz = v - this.pc[2];
        const front = bx * this.fr.f[0] + bz * this.fr.f[2];
        const cost = Math.abs(at - want) + 8 * Math.max(0, d - STRETCH) + 4 * Math.max(0, 0.25 - d)
          + (y < this.pc[1] + 0.22 ? 5 * Math.max(0, 0.2 - Math.hypot(bx, bz)) + 3 * Math.max(0, -front) : 0);
        if (cost < least) {
          least = cost;
          to = at;
        }
      }
    }
    this.second += (to - this.second) * (1 - Math.exp(-(act ? 45 : 16) * dt));
  }

  // Keeps the main hand from passing through our own ribs.
  #clearChest(hold, S) {
    const c = this.chest;
    const x = S[0] + hold.h[0] - c.x;
    const y = S[1] + hold.h[1] - c.y;
    const z = S[2] + hold.h[2] - c.z;
    if (Math.abs(y) > 0.36) return;
    const d = Math.hypot(x, z);
    if (d > 0.27) return;
    // Slide round the front rather than the back.
    let nx = x + this.fr.f[0] * 0.12;
    let nz = z + this.fr.f[2] * 0.12;
    const l = Math.hypot(nx, nz) || 1;
    nx /= l;
    nz /= l;
    hold.h[0] += nx * 0.27 - x;
    hold.h[2] += nz * 0.27 - z;
  }

  #arm(side, S, target, omega, torque, dt) {
    const upper = side > 0 ? PART.ARM_R : PART.ARM_L;
    const fore = side > 0 ? PART.FORE_R : PART.FORE_L;
    limb(S, target, UPPER_ARM, FOREARM, this.#elbow(side, S, target, dt), -1, QA, QB, V3);
    this.#steer(upper, QA, omega, torque, dt);
    this.#steer(fore, QB, omega * 1.2, torque * 1.3, dt);
  }

  // The direction an elbow points in. From move to move it swings round the line from shoulder to hand, as an elbow does:
  // never through that line, or it would flip over in an instant.
  #elbow(side, S, target, dt) {
    const { act, fr } = this;
    const main = side === this.hand;
    const swing = act && (act.kind === 'slash' || act.kind === 'cock');
    if (swing && (main || (this.w.grip2 !== null && this.weapon))) {
      slashPole(fr, act.a, act.b, act.phase === 'strike' ? act.u : act.phase === 'recover' ? 1 : 0, side, V2);
      if (act.phase === 'recover') mix(V2, elbowPole(fr, side, V3), smooth(act.t / act.T.recover), V2); // home with the hand, not after it
    } else if (act && (act.kind === 'stab' || act.kind === 'stoop') && main) stabPole(fr, side, V2);
    else if (act && act.kind === 'throw' && main) throwPole(fr, side, V2);
    else elbowPole(fr, side, V2);
    return this.#swivel(side, S, target, dt);
  }

  // Turns an elbow towards V2.
  #swivel(side, S, target, dt) {
    const pole = this.poles[side > 0 ? 0 : 1];
    norm(sub(target, S, V1), V1, DOWN);
    mad(pole, V1, -dot(pole, V1), pole);
    mad(V2, V1, -dot(V2, V1), V2);
    if (len(V2) < 0.1) return norm(pole, pole, this.fr.f); // the arm points that way itself: stay as we are
    norm(V2, V2);
    if (len(pole) < 0.05) return set(pole, V2[0], V2[1], V2[2]);
    norm(pole, pole);
    cross(V1, pole, V3);
    const angle = Math.atan2(dot(V2, V3), dot(V2, pole));
    const by = clamp(angle * (1 - Math.exp(-24 * dt)), -SWIVEL * dt, SWIVEL * dt);
    return mad(scale(pole, Math.cos(by), pole), V3, Math.sin(by), pole);
  }

  /** After the physics: refresh what others look at. */
  settle() {
    this.#measure();
    if (this.hand) this.#weaponPose(1);
  }
}

/** Rotation of body b when its muscle's target reaches `goal`, if it stays as far off target as it is now. */
function ahead(b, goal, out) {
  setQ(Q5, -b.tx, -b.ty, -b.tz, b.tw);
  setQ(out, b.qx, b.qy, b.qz, b.qw);
  return qNorm(qMul(qMul(out, Q5, out), goal, out));
}

function ease(hold, to, k) {
  blendHold(hold, to, 1 - Math.exp(-k), hold);
}

function copyHold(a, b) {
  set(b.h, a.h[0], a.h[1], a.h[2]);
  set(b.z, a.z[0], a.z[1], a.z[2]);
  set(b.y, a.y[0], a.y[1], a.y[2]);
}

const Q1 = [0, 0, 0, 1];
const Q2 = [0, 0, 0, 1];
const Q3 = [0, 0, 0, 1];
const Q4 = [0, 0, 0, 1];
const Q5 = [0, 0, 0, 1];
const QA = [0, 0, 0, 1];
const QB = [0, 0, 0, 1];
const STILL = [0, 0, 0]; // no blow from anywhere
const V1 = [0, 0, 0];
const V2 = [0, 0, 0];
const V3 = [0, 0, 0];
const V4 = [0, 0, 0];
const V5 = [0, 0, 0];
const V6 = [0, 0, 0];
const V7 = [0, 0, 0];
const V8 = [0, 0, 0];
const V9 = [0, 0, 0];
const SWING = [0, 0, 0];
const ARM = WALK.newArm();
const HOLD_A = makeHold();
const HOLD_B = makeHold();
const HOLD_C = makeHold();
