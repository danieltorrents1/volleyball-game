// What a blow does to a body. Three kinds of force do three kinds of harm, always in the same way:
//   cut     opens flesh: it bleeds, tendons go, and in the end the part comes off
//   deep    a point or a bullet reaches arteries and organs: that bleeds until somebody ties it off
//   crush   wood, fists, boots and buses break bones, crack ribs and knock people cold
// There are no dice in here. Every threshold is a fixed number of points of damage, the same for everybody.
//
// Two rules keep a wounded fighter dangerous. An injury changes which moves are best but never takes the winning
// ones away, and injuries of the same sort do not add up: only the worst one counts.
import { PART, PART_COUNT } from './constants.js';

export const REGION = { HEAD: 0, CHEST: 1, BELLY: 2, ARM_R: 3, ARM_L: 4, LEG_R: 5, LEG_L: 6 };
export const REGION_COUNT = 7;
/** The region every part belongs to. The last entry is the neck. */
export const REGION_OF = [0, 1, 2, 3, 3, 4, 4, 5, 5, 6, 6, 0];

export const FORCE = { CUT: 0, DEEP: 1, CRUSH: 2 };
/**
 * How much of each kind of blow cuts, goes deep and crushes: points of that force for every point of damage. Weapons
 * do well below 1: a quick blow is felt at once, but it takes about four of them in the same place, or one heavy one,
 * to do what cannot be mended. Whatever is not listed (falls, clock hands, road signs) only crushes, and with all its
 * weight, as fists do.
 */
export const MADE_OF = {
  cut: [0.45, 0, 0.05],
  saw: [0.45, 0.1, 0],
  stab: [0.15, 0.5, 0],
  blunt: [0, 0, 0.6],
  punch: [0, 0, 1.1],
  kick: [0, 0, 0.7],
  butt: [0, 0, 0.6],
  shot: [0.1, 0.62, 0.2],
  blast: [0.8, 0.5, 1.2],
  train: [1, 1, 1],
};
const CRUSHES = [0, 0, 1.2];
export const madeOf = (kind) => MADE_OF[kind] || CRUSHES;

/** Bits of `wounds` and of `mended`. */
export const WOUND = {
  TENDON_ARM_R: 1, TENDON_ARM_L: 2, TENDON_LEG_R: 4, TENDON_LEG_L: 8,
  BONE_ARM_R: 16, BONE_ARM_L: 32, BONE_LEG_R: 64, BONE_LEG_L: 128,
  RIBS: 256, LUNG: 512, GUT: 1024, THROAT: 2048,
};

const { HEAD, CHEST, BELLY, ARM_R, ARM_L, LEG_R, LEG_L } = REGION;
const { CUT, DEEP, CRUSH } = FORCE;
const ARM_TENDON = 'Weak grip: a parry or a heavy blow on the guard knocks the weapon away. Cuts take longer to draw back.';
const LEG_TENDON = 'Slower on the feet, and a shorter dodge.';
const ARM_BONE = 'Weaker blows, and blocking costs more puff.';
const LEG_BONE = 'Slower, and leaps cost twice as much.';
const LOST_BREATH = 'Puff comes back more slowly.';

/**
 * Everything that can go wrong. need: points of that force which do it, added up over blows. call: what is shown at
 * the wound when it happens. worse: how soon first aid sees to it (higher = first). gush: bleeds until it is tied off.
 */
export const INJURIES = [
  { bit: WOUND.TENDON_ARM_R, key: 'tendon', region: ARM_R, force: CUT, need: 15, name: 'Tendon cut', call: 'Tendon!', does: ARM_TENDON, worse: 6 },
  { bit: WOUND.TENDON_ARM_L, key: 'tendon', region: ARM_L, force: CUT, need: 15, name: 'Tendon cut', call: 'Tendon!', does: ARM_TENDON, worse: 6 },
  { bit: WOUND.TENDON_LEG_R, key: 'tendon', region: LEG_R, force: CUT, need: 18, name: 'Hamstrung', call: 'Hamstring!', does: LEG_TENDON, worse: 5 },
  { bit: WOUND.TENDON_LEG_L, key: 'tendon', region: LEG_L, force: CUT, need: 18, name: 'Hamstrung', call: 'Hamstring!', does: LEG_TENDON, worse: 5 },
  { bit: WOUND.BONE_ARM_R, key: 'bone', region: ARM_R, force: CRUSH, need: 26, name: 'Broken arm', call: 'Broken arm!', does: ARM_BONE, worse: 7 },
  { bit: WOUND.BONE_ARM_L, key: 'bone', region: ARM_L, force: CRUSH, need: 26, name: 'Broken arm', call: 'Broken arm!', does: ARM_BONE, worse: 7 },
  { bit: WOUND.BONE_LEG_R, key: 'bone', region: LEG_R, force: CRUSH, need: 30, name: 'Broken leg', call: 'Kneecapped!', does: LEG_BONE, worse: 4 },
  { bit: WOUND.BONE_LEG_L, key: 'bone', region: LEG_L, force: CRUSH, need: 30, name: 'Broken leg', call: 'Kneecapped!', does: LEG_BONE, worse: 4 },
  { bit: WOUND.RIBS, key: 'ribs', region: CHEST, force: CRUSH, need: 34, name: 'Cracked ribs', call: 'Ribs!', does: LOST_BREATH, worse: 3 },
  { bit: WOUND.LUNG, key: 'lung', region: CHEST, force: DEEP, need: 22, name: 'Punctured lung', call: 'Lung!', does: LOST_BREATH, worse: 3 },
  { bit: WOUND.GUT, key: 'gut', region: BELLY, force: DEEP, need: 16, name: 'Gut wound', call: 'Gutted!', does: 'Bleeds until it is tied off.', worse: 9, gush: true },
  { bit: WOUND.THROAT, key: 'throat', region: HEAD, force: CUT, need: 12, name: 'Throat cut', call: 'Throat!', does: 'Bleeds until it is tied off.', worse: 10, gush: true },
];
/** An artery in an arm or leg, or the stump of one. Not a bit of `wounds`: see `gush`. */
export const ARTERY = { key: 'artery', name: 'Open artery', call: 'Artery!', does: 'Bleeds until it is tied off.' };

/** Tendon and bone of the arms and legs, by region. */
const TENDON = [0, 0, 0, WOUND.TENDON_ARM_R, WOUND.TENDON_ARM_L, WOUND.TENDON_LEG_R, WOUND.TENDON_LEG_L];
const BONE = [0, 0, 0, WOUND.BONE_ARM_R, WOUND.BONE_ARM_L, WOUND.BONE_LEG_R, WOUND.BONE_LEG_L];

/** The places where one good blow is the end. Each kind of force has its own, so every weapon has something to aim at. */
export const FATAL = {
  // Neck: PARTS[0].hp points of cutting take the head off.
  heart: { blow: 32, r: 0.07, x: 0.08, y: 0.01 }, // one blow this deep within r of it: x left of and y above the middle of the chest
  brain: 34, // deep points in the head, added up
  cold: 40, // crushing points in the head, added up: out cold. All in one blow: the head goes flying
  wits: 1.6, // points of that forgotten every second
};

/** Blood lost at once for each point of a force, before the wound even bleeds. */
export const SHOCK = [0.5, 0.52, 0.46];

export const BLEED = {
  cut: 0.06, // blood per second for each point of a cut
  deep: 0.035, // and of a stab
  clot: 0.24, // share of that which dries up every second
  artery: 16, // deep points in an arm or leg that open an artery
  gush: 1.3, // blood per second from an open artery, gut, throat or stump, until it is tied off
  most: 5, // however many holes there are
};

/** First aid: hold Grab. One thing at a time, the worst first; any blow interrupts it. */
export const AID = {
  after: 0.22, // seconds of holding before it starts: shorter is a throw
  takes: 1.05, // seconds each thing takes
  pace: 0.45, // share of the walking speed meanwhile
  left: 0.5, // share of an injury's effect that remains once it is bound
  tears: 6, // points in one blow that undo a bandage
  trickle: 0.8, // blood per second below which a cut is not worth a bandage
};

/** Bottle, as Londoners call nerve: earned only by skill, spent on not falling apart. */
export const BOTTLE = {
  max: 3,
  parry: 0.5, spotOn: 1, counter: 1, shave: 0.5, butt: 0.5,
  lasts: 4, // seconds of a stiff upper lip: no injury counts and nothing bleeds
  puff: 60, // and at least this much puff
};

/** What injuries can do at the very worst. */
const LIMIT = { draw: 0.22, force: 0.3, guardBone: 0.4, guardTendon: 0.2, second: 0.3, run: 0.25, step: 0.3, leap: 0.2, regen: 0.3 };

/** Everything that is wrong with one fighter. */
export class Injuries {
  constructor() {
    this.wounds = 0; // bits of WOUND
    this.mended = 0; // those that have been seen to
    this.gush = 0; // regions with a wound that bleeds until it is tied off, one bit each
    this.harm = [new Float64Array(REGION_COUNT), new Float64Array(REGION_COUNT), new Float64Array(REGION_COUNT)]; // points taken, by force
  }

  /**
   * Adds up a blow. Returns what went wrong because of it: [{ bit, region, again }]; bit 0 is an artery, `again`
   * says that it only undid a bandage. whole: is anything left of that arm or leg?
   */
  add(region, neck, cut, deep, crush, whole = true) {
    const { harm } = this;
    const news = [];
    if (region === HEAD) {
      // Points at the throat and points at the skull are not the same thing.
      if (neck) harm[CUT][HEAD] += cut + deep;
      else harm[DEEP][HEAD] += deep;
      harm[CRUSH][HEAD] += crush;
    } else {
      harm[CUT][region] += cut;
      harm[DEEP][region] += deep;
      harm[CRUSH][region] += crush;
    }
    if (!whole) return news;
    const now = [region === HEAD ? (neck ? cut + deep : 0) : cut, deep, crush];
    for (const j of INJURIES) {
      if (j.region !== region || now[j.force] < 2) continue;
      const had = (this.wounds & j.bit) !== 0;
      if (had ? (this.mended & j.bit) === 0 || now[j.force] < AID.tears : harm[j.force][region] < j.need) continue;
      this.wounds |= j.bit;
      this.mended &= ~j.bit;
      if (j.gush) this.gush |= 1 << region;
      news.push({ bit: j.bit, region, again: had });
    }
    if (region >= ARM_R && deep >= 2 && harm[DEEP][region] >= BLEED.artery && (this.gush & (1 << region)) === 0) {
      this.gush |= 1 << region;
      news.push({ bit: 0, region, again: false });
    }
    return news;
  }

  /** An arm or a leg has come off: what was wrong with it no longer matters, but the stump does. */
  lose(region) {
    this.wounds &= ~(TENDON[region] | BONE[region]);
    this.mended &= this.wounds;
    this.gush |= 1 << region;
  }

  /** Blood lost per second, given how much the ordinary cuts let out. */
  flow(bleed) {
    let sum = bleed;
    for (let r = 0; r < REGION_COUNT; r++) if ((this.gush & (1 << r)) !== 0) sum += BLEED.gush;
    return Math.min(sum, BLEED.most);
  }

  /** What first aid would see to next: { bit, region } or null. bit 0 = something that bleeds; region -1 = the small cuts. */
  next(bleed) {
    if (this.gush !== 0) {
      for (const r of [HEAD, BELLY, LEG_R, LEG_L, ARM_R, ARM_L]) {
        if ((this.gush & (1 << r)) === 0) continue;
        return { bit: r === HEAD ? WOUND.THROAT : r === BELLY ? WOUND.GUT : 0, region: r };
      }
    }
    if (bleed > AID.trickle) return { bit: 0, region: -1 };
    let best = null;
    for (const j of INJURIES) {
      if ((this.wounds & j.bit) !== 0 && (this.mended & j.bit) === 0 && (best === null || j.worse > best.worse)) best = j;
    }
    return best === null ? null : { bit: best.bit, region: best.region };
  }

  /** That has now been seen to. */
  bind({ bit, region }) {
    this.mended |= bit & this.wounds;
    if (region < 0) return;
    if ((this.gush & (1 << region)) !== 0) {
      this.gush &= ~(1 << region);
      this.harm[DEEP][region] = 0;
    }
  }

  /** As good as new. */
  heal() {
    this.wounds = 0;
    this.mended = 0;
    this.gush = 0;
    for (const force of this.harm) force.fill(0);
  }

  /** The head clears with time. */
  rest(dt) {
    this.harm[CRUSH][HEAD] = Math.max(0, this.harm[CRUSH][HEAD] - FATAL.wits * dt);
  }

  /** How badly off a region is: 0 fine, 1 hurt, 2 ruined, 3 gone. off: bits of the parts cut off; hurt: per part, 1 = off. */
  state(region, off, hurt) {
    let worst = 0;
    for (let i = 0; i < PART_COUNT; i++) {
      if (REGION_OF[i] !== region) continue;
      if ((off & (1 << i)) !== 0) return 3;
      if (hurt[i] > 0.2) worst = 1;
    }
    for (const j of INJURIES) {
      if (j.region !== region) continue;
      if ((this.wounds & j.bit) === 0) {
        if (this.harm[j.force][region] > j.need * 0.5) worst = Math.max(worst, 1);
      } else worst = Math.max(worst, (this.mended & j.bit) !== 0 ? 1 : 2);
    }
    return (this.gush & (1 << region)) !== 0 ? 2 : worst;
  }
}

/**
 * What somebody in this state can still do. hand: 1 right, -1 left, 0 none. offArm: the other arm is missing.
 * numb: nothing hurts right now. Returns numbers to multiply with (1 = as good as new) and `slack`: a weapon hand
 * that cannot hold on.
 */
export function condition({ wounds, mended }, hand, offArm, numb, out = {}) {
  const share = (bit) => {
    if (numb || (wounds & bit) === 0) return 0;
    return (mended & bit) === 0 ? 1 : AID.left;
  };
  const mine = hand < 0 ? ARM_L : ARM_R;
  const other = hand < 0 ? ARM_R : ARM_L;
  const tendon = share(TENDON[mine]);
  const bone = share(BONE[mine]);
  const second = Math.max(offArm ? 1 : 0, share(TENDON[other]), share(BONE[other]));
  const legCut = Math.max(share(TENDON[LEG_R]), share(TENDON[LEG_L]));
  const legBroken = Math.max(share(BONE[LEG_R]), share(BONE[LEG_L]));
  out.draw = 1 + LIMIT.draw * tendon; // time to draw a cut back; stabs are not touched
  out.force = 1 - LIMIT.force * bone; // of blows
  out.guard = 1 + Math.max(LIMIT.guardBone * bone, LIMIT.guardTendon * tendon); // puff a block costs
  out.slack = tendon > AID.left;
  out.second = 1 + LIMIT.second * second; // time a two-handed weapon takes
  out.run = 1 - LIMIT.run * Math.max(legCut, legBroken);
  out.step = 1 - LIMIT.step * legCut;
  out.leap = 1 - LIMIT.leap * legBroken; // how far
  out.leapCost = 1 + legBroken; // and at what price
  out.regen = 1 - LIMIT.regen * Math.max(share(WOUND.RIBS), share(WOUND.LUNG));
  // Which limbs show it in the way they move: the worse leg (1 right, -1 left), how badly, and the other arm.
  out.limp = Math.max(share(TENDON[LEG_R]), share(BONE[LEG_R])) >= Math.max(share(TENDON[LEG_L]), share(BONE[LEG_L])) ? 1 : -1;
  out.limping = Math.max(legCut, legBroken);
  out.dangling = Math.max(share(TENDON[other]), share(BONE[other]));
  return out;
}

/** Names of the places a blow can land, for the body part a player aims at. The last one is the neck. */
export const PLACES = ['Head', 'Chest', 'Belly', 'Arm', 'Arm', 'Arm', 'Arm', 'Leg', 'Leg', 'Leg', 'Leg', 'Neck'];

/** The same with the weapon hand called by its name. hand: 1 right, -1 left, of whoever is aimed at. */
export function placeName(part, hand = 1) {
  if (part === PART.ARM_R || part === PART.FORE_R) return hand < 0 ? 'Off arm' : 'Weapon arm';
  if (part === PART.ARM_L || part === PART.FORE_L) return hand < 0 ? 'Weapon arm' : 'Off arm';
  return PLACES[part];
}
