// The loud moments: blows, blades meeting, guns, explosions. Each function plays one event with the toolbox `box`.
import { WEAPON_LIST } from '../../../shared/weapons.js';
import { qRot } from '../../../shared/math3.js';
import { BONE, BRASS, CARTRIDGE, CHIP, DROP, FIREWORKS, GOLD, HAIR, LOOK, PAPER, PLAYER, SOOT, STEEL, TIN, WATER, WHITE, WORD } from './looks.js';

const UP = [0, 1, 0];
const D = [0, 0, 0];
const P = [0, 0, 0];

/** How a blow of each kind looks at the moment it lands: size of the star for 30 damage, rays, little stars. */
const BLOW = {
  blunt: [0.62, 8, 3],
  punch: [0.44, 5, 1],
  kick: [0.72, 12, 5],
  train: [1.5, 14, 7],
  hand: [0.85, 9, 4],
  sign: [0.95, 9, 4],
  fall: [0.5, 5, 2],
};

const flat = (d, y) => {
  D[0] = d[0];
  D[1] = y;
  D[2] = d[2];
  return D;
};

/** Bright lines bursting out of p, square to the view: `n` of them starting `r` metres from the middle. */
function rays(box, n, p, r, k, color, look = LOOK.ray) {
  const { eye, sprites } = box;
  const count = box.count(n);
  const turn = box.rnd() * 6.28;
  for (let i = 0; i < count; i++) {
    const a = turn + ((i + box.rnd() * 0.6) / count) * 6.283;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const x = eye.r[0] * c + eye.u[0] * s;
    const y = eye.r[1] * c + eye.u[1] * s;
    const z = eye.r[2] * c + eye.u[2] * s;
    const v = k * box.range(4, 6.5);
    sprites.add(look, p[0] + x * r, p[1] + y * r, p[2] + z * r, x * v, y * v, z * v, k * box.range(0.8, 1.3), color).aim(x, y, z);
  }
}

/** The business end of whatever fighter f is holding. */
export function tipOf(f) {
  const w = WEAPON_LIST[f.w];
  const p = qRot(f.wq, [0, 0, w.edge ? w.edge[1] : w.tip]);
  return [p[0] + f.wp[0], p[1] + f.wp[1], p[2] + f.wp[2]];
}

/** A word from the letterer, above the action and never more than one at a time. */
export function say(box, pic, p, size = 1) {
  const away = box.away(p);
  if (away > 11 || box.time < box.quiet) return;
  box.quiet = box.time + 0.6;
  const k = size * 0.42 * Math.max(0.75, away / 3.2) ** 0.8;
  box.sprites.add(WORD[pic], p[0], p[1] + 0.35 + k * 0.6, p[2], 0, 0.25, 0, k);
}

/** The flash of a blow landing at p along d. */
export function blow(box, e) {
  const { sprites } = box;
  const { p, d, kind } = e;
  const dmg = e.dmg ?? 20;
  const k = Math.min(1.45, 0.66 + dmg / 80 + (e.h ? 0.18 : 0));
  if (kind === 'cut') {
    sprites.add(LOOK.cut, p[0], p[1], p[2], 0, 0, 0, k * 1.15).aim(d[0], d[1], d[2]);
    if (e.h || dmg > 38) rays(box, 7, p, 0.12, 0.8, GOLD.screen);
  } else if (kind === 'stab') {
    sprites.add(LOOK.glint, p[0], p[1], p[2], 0, 0, 0, 0.62 * k);
    sprites.add(LOOK.ring, p[0], p[1], p[2], 0, 0, 0, 0.5 * k);
    rays(box, 5, p, 0.1, 0.7 * k, WHITE.screen);
  } else if (kind === 'shot') {
    sprites.add(LOOK.bang, p[0], p[1], p[2], 0, 0, 0, 0.36 * k);
    rays(box, 4, p, 0.08, 0.5, WHITE.screen);
  } else if (kind === 'saw') {
    box.spray(LOOK.spark, 2, p, d, 0.9, 1.5, 4.5, 0.8);
  } else if (BLOW[kind]) {
    const [size, lines, stars] = BLOW[kind];
    sprites.add(LOOK.bang, p[0], p[1], p[2], 0, 0, 0, size * k);
    rays(box, lines, p, size * k * 0.42, k, GOLD.screen);
    box.spray(LOOK.star, stars * k, p, flat(d, 0.8), 0.8, 2, 4.5, k);
    if (kind === 'train') box.spray(LOOK.dust, 4, p, d, 0.7, 1, 3, 0.9, [WHITE]);
    if (kind === 'kick') boots(box, p, d, k);
  }
  if (kind === 'blunt' && e.h && WEAPON_LIST[e.w]?.key === 'bat' && dmg >= 30) say(box, box.rnd() < 0.6 ? 'ping' : 'peak', p, 1.1);
  if (kind === 'train') say(box, 'gap', p, 1.3);
  if (kind === 'hand') say(box, 'bong', p, 1);
  if (kind === 'sign') say(box, 'duck', p, 1.1);
}

/** Two boots at once: a burst behind the poor soul, a ring driven through them and dust off their coat. */
function boots(box, p, d, k) {
  const { sprites } = box;
  sprites.add(LOOK.halo, p[0], p[1], p[2], 0, 0, 0, 2 * k);
  sprites.add(LOOK.ring, p[0], p[1], p[2], 0, 0, 0, 1.3 * k, WHITE.screen);
  for (let i = box.count(5); i > 0; i--) {
    const c = box.cone(d, 0.3);
    sprites.add(LOOK.farRay, p[0] + c[0] * 0.4, p[1] + c[1] * 0.4, p[2] + c[2] * 0.4, d[0] * 7, d[1] * 7, d[2] * 7, 1.1, WHITE.screen).aim(c[0], c[1], c[2]);
  }
  box.spray(LOOK.dust, 6, p, d, 0.8, 1.5, 4.5, 0.9, [WHITE]);
}

/** A part coming off: a moon of light along the cut. */
export function sever(box, e) {
  const { p, d } = e;
  const head = e.part === 0;
  const k = head ? 1.35 : 1.1;
  box.sprites.add(LOOK.crescent, p[0], p[1], p[2], 0, 0, 0, k).aim(d[0], d[1], d[2]);
  rays(box, head ? 12 : 8, p, 0.22, k, head ? GOLD.screen : WHITE.screen);
  if (head) say(box, box.rnd() < 0.5 ? 'bonce' : 'headsup', p, 1.05);
}

export function clash(box, p) {
  box.sprites.add(LOOK.glow, p[0], p[1], p[2], 0, 0, 0, 0.9, GOLD.screen);
  box.sprites.add(LOOK.glint, p[0], p[1], p[2], 0, 0, 0, 0.75);
  box.spray(LOOK.spark, 18, p, UP, 1.5, 2, 6.5, 1.1);
  box.spray(LOOK.spark, 5, p, UP, 1.2, 1, 3, 1.5, [WHITE]);
}

/** A blow stopped the hard way. `d` is the way the blow was going. */
export function block(box, e) {
  const { p, d } = e;
  const k = e.h ? 1.35 : 1;
  box.sprites.add(LOOK.ring, p[0], p[1], p[2], 0, 0, 0, 0.62 * k, STEEL.screen);
  box.sprites.add(LOOK.glint, p[0], p[1], p[2], 0, 0, 0, 0.4 * k, GOLD.screen);
  D[0] = -d[0] * 0.5;
  D[1] = 0.5;
  D[2] = -d[2] * 0.5;
  if (WEAPON_LIST[e.w]?.key === 'trimmer') {
    grind(box, p, D);
    return;
  }
  if (!e.s) {
    box.spray(LOOK.dullSpark, 7 * k, p, D, 1, 1.5, 4, k);
    return;
  }
  // Guarded on exactly the right side: it costs next to nothing, and it shows.
  box.sprites.add(LOOK.held, p[0], p[1], p[2], 0, 0.3, 0, 0.42 * k);
  box.spray(LOOK.spark, 9 * k, p, D, 1, 2, 5, k, [GOLD, WHITE]);
}

/** A steel disc on something hard: one long fan of sparks, thrown the way the disc turns. */
function grind(box, p, d) {
  box.sprites.add(LOOK.glow, p[0], p[1], p[2], 0, 0, 0, 0.55, GOLD.screen);
  P[0] = d[0];
  P[1] = d[1] + 0.35;
  P[2] = d[2];
  box.spray(LOOK.spark, 13, p, P, 0.3, 4, 9, 1.15);
  box.spray(LOOK.spark, 3, p, P, 0.5, 2, 5, 1.4, [WHITE]);
}

/** The best thing you can do with a sword. */
export function parry(box, e) {
  const { p, d } = e;
  const { sprites } = box;
  // Only the first few frames are solid. After that it is all outlines, because both fighters must be seen:
  // the answer has to be aimed.
  sprites.add(LOOK.coolPop, p[0], p[1], p[2], 0, 0, 0, 1);
  rays(box, 18, p, 0.72, 1.5, WHITE.screen, LOOK.farRay);
  sprites.add(LOOK.fineRing, p[0], p[1], p[2], 0, 0, 0, 2.2, STEEL.screen);
  sprites.add(LOOK.fineRing, p[0], p[1], p[2], 0, 0, 0, 1.4, GOLD.screen).wait(0.05);
  sprites.add(LOOK.glint, p[0], p[1], p[2], 0, 0, 0, 0.8);
  // The attacker gets it back in the face.
  D[0] = -d[0];
  D[1] = -d[1] * 0.5 + 0.25;
  D[2] = -d[2];
  box.spray(LOOK.spark, 24, p, D, 0.55, 3.5, 9, 1.4);
  box.spray(LOOK.spark, 8, p, D, 0.8, 2, 6, 1.7, [WHITE, STEEL]);
  if (e.s) {
    // Spot on: a second, wider and golden burst behind both of them.
    sprites.add(LOOK.coolHalo, p[0], p[1], p[2], 0, 0, 0, 2.3);
    sprites.add(LOOK.fineRing, p[0], p[1], p[2], 0, 0, 0, 3.3, GOLD.screen).wait(0.08);
    rays(box, 12, p, 1, 1.9, GOLD.screen, LOOK.farRay);
    box.spray(LOOK.comet, 6, p, UP, 1.2, 2.5, 5, 0.7, [GOLD, WHITE]);
  }
  say(box, box.rnd() < 0.55 ? 'clang' : 'nah', p, e.s ? 1.25 : 1);
}

/** Their blow beaten aside by one of yours. `d` is the way theirs was going: the sparks go back where it came from. */
export function counter(box, e) {
  const { p, d } = e;
  clash(box, p);
  D[0] = -d[0];
  D[1] = -d[1] * 0.4 + 0.2;
  D[2] = -d[2];
  box.spray(LOOK.spark, 16, p, D, 0.35, 4, 10, 1.7, [GOLD, WHITE]);
  for (let i = box.count(5); i > 0; i--) {
    const c = box.cone(D, 0.4);
    box.sprites.add(LOOK.farRay, p[0] + c[0] * 0.25, p[1] + c[1] * 0.25, p[2] + c[2] * 0.25, c[0] * 6, c[1] * 6, c[2] * 6, 1.1, GOLD.screen).aim(c[0], c[1], c[2]);
  }
  box.sprites.add(LOOK.fineRing, p[0], p[1], p[2], 0, 0, 0, 1.5, GOLD.screen).wait(0.06);
}

/** Forehead first. s: 0 = plain, 1 = through a guard, 2 = both had the same idea. */
export function butt(box, e) {
  const { p, d } = e;
  const { sprites } = box;
  const both = e.s === 2;
  sprites.add(LOOK.halo, p[0], p[1], p[2], 0, 0, 0, both ? 1.7 : 1.1);
  sprites.add(LOOK.bang, p[0], p[1], p[2], 0, 0, 0, both ? 0.7 : 0.5);
  rays(box, both ? 12 : 7, p, 0.3, both ? 1.2 : 0.9, GOLD.screen);
  if (e.s === 1) {
    sprites.add(LOOK.ring, p[0], p[1], p[2], 0, 0, 0, 0.9, STEEL.screen);
    box.under(p);
    box.scatter(box.chips, CHIP.shard, 7, p, flat(d, 0.6), 0.9, 1.5, 4, 0.8, [STEEL, WHITE]);
  }
  box.spray(LOOK.star, both ? 11 : 4, p, UP, both ? 1.1 : 0.9, 1.8, both ? 4.8 : 3.6, both ? 1.3 : 1);
  if (both) say(box, 'bonce', p, 1.05);
}

/** Missed by a whisker: the thin line of the blade that went past, and what it took with it. */
export function shave(box, e, by) {
  const { p } = e;
  P[0] = p[0];
  P[1] = p[1] + 0.34;
  P[2] = p[2];
  // Across the view, leaning the way it came.
  const { r } = box.eye;
  const side = by && (by.pos[3] - p[0]) * r[0] + (by.pos[5] - p[2]) * r[2] > 0 ? -1 : 1;
  box.sprites.add(LOOK.whisker, P[0], P[1], P[2], r[0] * side * 0.9, -0.1, r[2] * side * 0.9, 1, WHITE.screen).aim(r[0] * side, -0.15, r[2] * side);
  box.sprites.add(LOOK.glint, P[0] + r[0] * side * 0.36, P[1], P[2] + r[2] * side * 0.36, 0, 0, 0, 0.5).wait(0.1);
  box.under(p);
  box.scatter(box.chips, CHIP.hair, 7, P, UP, 1.2, 0.6, 1.9, 1, [HAIR]);
}

/** What armour does with its share of a blow. `sound` is what it is made of, as in STUFF. */
export function armour(box, e, sound) {
  const { p, d } = e;
  D[0] = -d[0] * 0.7;
  D[1] = 0.45;
  D[2] = -d[2] * 0.7;
  if (sound === 'thud') {
    box.spray(LOOK.dust, 4, p, D, 0.8, 0.8, 2.2, 0.75, [WHITE, PAPER]);
    return;
  }
  box.sprites.add(LOOK.ring, p[0], p[1], p[2], 0, 0, 0, sound === 'clang' ? 0.6 : 0.42, STEEL.screen);
  box.spray(LOOK.spark, sound === 'clang' ? 11 : 6, p, D, 0.9, 2, 5.5, 1, [WHITE, GOLD]);
  if (sound === 'clang') return;
  box.under(p);
  box.scatter(box.chips, CHIP.link, 4, p, D, 0.8, 1.2, 3, 1, [TIN]);
}

/** A strap has gone. The piece itself is thrown by whoever draws the bodies. */
export function gear(box, e, sound) {
  const { p } = e;
  const hard = sound !== 'thud';
  box.sprites.add(LOOK.fineRing, p[0], p[1], p[2], 0, 0, 0, 1.2, (hard ? STEEL : PAPER).screen);
  rays(box, 8, p, 0.3, 0.9, (hard ? STEEL : PAPER).screen);
  box.under(p);
  box.scatter(box.chips, hard ? CHIP.link : CHIP.splinter, 8, p, UP, 1.2, 1.5, 4, 1.2, hard ? [TIN, STEEL, GOLD] : [PAPER, WHITE]);
  if (!hard) box.spray(LOOK.dust, 4, p, UP, 1, 0.8, 2.2, 0.9, [PAPER]);
}

/** A tendon goes like a string, a bone like a stick. What bleeds is left to the gore. */
export function injury(box, p, key) {
  if (key === 'tendon') {
    // The two ends fly apart.
    for (let i = 0; i < 2; i++) {
      const k = i ? 1 : -1;
      const { r, u } = box.eye;
      D[0] = (r[0] * 0.5 + u[0]) * k;
      D[1] = (r[1] * 0.5 + u[1]) * k;
      D[2] = (r[2] * 0.5 + u[2]) * k;
      box.sprites.add(LOOK.breath, p[0] + D[0] * 0.12, p[1] + D[1] * 0.12, p[2] + D[2] * 0.12, D[0] * 2.4, D[1] * 2.4, D[2] * 2.4, 1.1, WHITE.screen).aim(D[0], D[1], D[2]);
    }
    box.sprites.add(LOOK.glint, p[0], p[1], p[2], 0, 0, 0, 0.5);
  } else {
    rays(box, 6, p, 0.16, 0.8, BONE.screen);
    box.under(p);
    box.scatter(box.chips, CHIP.splinter, 4, p, UP, 1, 1.2, 3, 0.6, [BONE]);
  }
}

/** A guard knocked to pieces: it falls off like glass. */
export function guardBreak(box, p) {
  box.under(p);
  const { eye, sprites } = box;
  sprites.add(LOOK.halo, p[0], p[1], p[2], 0, 0, 0, 1.7);
  sprites.add(LOOK.ring, p[0], p[1], p[2], 0, 0, 0, 1.2, STEEL.screen);
  // Its two halves fall away to either side of whoever was hiding behind it.
  const side = 2.2;
  sprites.add(LOOK.brokenL, p[0], p[1], p[2], -eye.r[0] * side, 1.7, -eye.r[2] * side, 0.62);
  sprites.add(LOOK.brokenR, p[0], p[1], p[2], eye.r[0] * side, 1.7, eye.r[2] * side, 0.62);
  rays(box, 9, p, 0.5, 1.2, GOLD.screen);
  box.scatter(box.chips, CHIP.shard, 18, p, UP, 1.3, 2, 5.5, 1.15, [STEEL, WHITE, PLAYER[1]]);
}

export function disarm(box, p) {
  box.sprites.add(LOOK.glint, p[0], p[1], p[2], 0, 0, 0, 0.7);
  box.sprites.add(LOOK.ring, p[0], p[1], p[2], 0, 0, 0, 0.7, GOLD.screen);
  box.spray(LOOK.spark, 9, p, UP, 0.9, 2, 5);
}

// ------------------------------------------------------------------------------------------------
// Guns

/** [flame height, look, puffs of smoke, their size] */
const MUZZLE = {
  pistol: [0.24, 'flame', 2, 0.75],
  smg: [0.2, 'flame', 1, 0.55],
  shotgun: [0.52, 'wideFlame', 5, 1.15],
  rocket: [0.42, 'wideFlame', 8, 1.5],
};

/** A crossbow lets go: the string snaps straight across the stock, a ring of air, and nothing burns. */
function twang(box, p, d) {
  const { sprites } = box;
  const l = Math.hypot(d[0], d[2]) || 1;
  const x = -d[2] / l;
  const z = d[0] / l;
  P[0] = p[0] - d[0] * 0.12;
  P[1] = p[1] - d[1] * 0.12;
  P[2] = p[2] - d[2] * 0.12;
  sprites.add(LOOK.twang, P[0], P[1], P[2], 0, 0, 0, 1).aim(x, 0, z);
  sprites.add(LOOK.fineRing, p[0], p[1], p[2], 0, 0, 0, 0.5, WHITE.screen);
  for (let i = 0; i < 3; i++) sprites.add(LOOK.ray, p[0] + d[0] * 0.2, p[1] + d[1] * 0.2 + (i - 1) * 0.06, p[2] + d[2] * 0.2, d[0] * 6, d[1] * 6, d[2] * 6, 0.9, WHITE.screen).aim(d[0], d[1], d[2]);
}

/** A gun going off at its muzzle p along d. `f` is the fighter who fired it, if we can see them. */
export function muzzle(box, e, f) {
  const { p, d } = e;
  const w = WEAPON_LIST[e.w] || WEAPON_LIST[8];
  if (w.key === 'musket') {
    twang(box, p, d);
    return;
  }
  const [size, shape, puffs, thick] = MUZZLE[w.key] || MUZZLE.pistol;
  const reach = size * (shape === 'flame' ? 0.62 : 0.4);
  box.sprites.add(LOOK[shape], p[0] + d[0] * reach, p[1] + d[1] * reach, p[2] + d[2] * reach, 0, 0, 0, size * box.range(0.9, 1.15)).aim(d[0], d[1], d[2]);
  box.sprites.add(LOOK.muzzleStar, p[0], p[1], p[2], 0, 0, 0, size * 0.95);
  box.spray(LOOK.wisp, puffs, p, flat(d, d[1] + 0.12), 0.16, 1, 4, thick);
  if (w.key === 'shotgun') box.spray(LOOK.spark, 7, p, d, 0.2, 5, 11, 0.8);
  if (w.key === 'smg' || w.key === 'shotgun') eject(box, p, d, f, w);
}

/** A spent case hops out of the right-hand side. */
function eject(box, p, d, f, w) {
  const back = w.muzzle[0] - 0.08;
  P[0] = p[0] - d[0] * back;
  P[1] = p[1] - d[1] * back + 0.05;
  P[2] = p[2] - d[2] * back;
  const side = f ? f.hand : 1;
  D[0] = -d[2] * side * 0.7;
  D[1] = 0.8;
  D[2] = d[0] * side * 0.7;
  box.under(P);
  const big = w.key === 'shotgun';
  const c = box.cone(D, 0.22);
  const v = box.range(2, 3);
  box.chips.add(big ? CHIP.shell : CHIP.brass, P[0], P[1], P[2], c[0] * v, c[1] * v, c[2] * v, 1, (big ? CARTRIDGE : BRASS).light, box.floor.y, box.floor.index);
}

/** Something hit the scenery: chips and dust along the normal n, and a mark. */
export function spark(box, e) {
  const { p, n, kind } = e;
  // Feel for the surface, to find out what it is made of and whether it moves.
  P[0] = p[0] + n[0] * 0.08;
  P[1] = p[1] + n[1] * 0.08;
  P[2] = p[2] + n[2] * 0.08;
  D[0] = -n[0];
  D[1] = -n[1];
  D[2] = -n[2];
  const hit = box.ground?.ray(P, D, 0.3);
  const [chips, dust] = box.matter(hit?.b);
  box.under(P);
  const bolt = kind === 'shot' && WEAPON_LIST[e.w]?.key === 'musket';
  const heavy = kind === 'blunt' || kind === 'thrown';
  box.spray(LOOK.dust, heavy ? 4 : 2, p, n, 0.5, 0.8, 2.4, heavy ? 1 : 0.62, [dust]);
  box.scatter(box.chips, CHIP.chip, heavy ? 5 : 3, P, n, 0.6, 1.5, 4, 0.8, [chips]);
  if (kind !== 'blunt' && !bolt) box.spray(LOOK.spark, kind === 'blade' ? 8 : 4, p, n, 0.7, 1.5, 5, kind === 'blade' ? 1 : 0.75);
  if (bolt) box.sprites.add(LOOK.stuck, p[0] + n[0] * 0.2, p[1] + n[1] * 0.2, p[2] + n[2] * 0.2, 0, 0, 0, 1).aim(-n[0], -n[1], -n[2]);
  else if (kind === 'shot') box.sprites.add(LOOK.muzzleStar, p[0], p[1], p[2], 0, 0, 0, 0.16);
  if (!hit) return;
  const turn = box.rnd() * 6.28;
  const across = [Math.cos(turn), Math.sin(turn), Math.cos(turn * 2)];
  if (kind === 'shot') box.stains.add(box.rnd() < 0.5 ? 'bulletA' : 'bulletB', p[0], p[1], p[2], hit.n, across, box.range(0.11, 0.15), 0, dust.light, hit.b);
  else if (kind === 'blade' || kind === 'thrown') box.stains.add('gouge', p[0], p[1], p[2], hit.n, across, box.range(0.26, 0.4), 0, dust.light, hit.b);
}

// ------------------------------------------------------------------------------------------------
// Explosions. The ring on the floor and the ring in the air are both exactly the radius that hurts.

export function boom(box, e) {
  const { p, r } = e;
  const { sprites } = box;
  const hit = box.under(p);
  const low = hit && p[1] - hit.y < r;
  if (low) {
    sprites.add(LOOK.shock, p[0], hit.y + 0.03, p[2], 0, 0, 0, r, WEAPON_LIST[e.w]?.key === 'kettle' ? WHITE.screen : GOLD.screen).aim(...hit.n);
  }
  if (WEAPON_LIST[e.w]?.key === 'kettle') kettle(box, p, r, low);
  else firework(box, p, r, low);
}

function firework(box, p, r, low) {
  const { sprites } = box;
  const set = FIREWORKS[Math.floor(box.rnd() * FIREWORKS.length) % FIREWORKS.length];
  // Hot core, over in a blink; flames that boil away; dark smoke left hanging.
  sprites.add(LOOK.flare, p[0], p[1], p[2], 0, 0, 0, r * 2.3, GOLD.screen);
  box.spray(LOOK.smoke, 8, p, UP, 2, r * 0.7, r * 1.9, r * 0.3, [SOOT]);
  box.spray(LOOK.fire, 10, p, UP, 2.4, r * 0.8, r * 3, r * 0.42);
  sprites.add(LOOK.halo, p[0], p[1], p[2], 0, 0, 0, r * 1.35);
  sprites.add(LOOK.sphere, p[0], p[1], p[2], 0, 0, 0, r, GOLD.screen);
  // Stars fly out to the edge of the blast, hang there and fall. Drag stops them at speed / drag metres.
  const { drag } = LOOK.comet;
  const n = box.count(34);
  for (let i = 0; i < n; i++) {
    const c = box.cone(UP, 3);
    const y = low ? Math.abs(c[1]) : c[1];
    const v = r * drag * box.range(0.8, 1.08);
    const color = set[i % set.length];
    sprites.add(LOOK.ember, p[0], p[1], p[2], c[0] * v, y * v, c[2] * v, 1.1, color);
    if (i % 2) sprites.add(LOOK.comet, p[0], p[1], p[2], c[0] * v * 0.97, y * v * 0.97, c[2] * v * 0.97, 1.1, color).wait(0.06);
  }
  if (!low) return;
  box.scatter(box.chips, CHIP.chip, 9, p, UP, 0.8, 3, 8, 1.2, [box.matter(box.floor.box)[0], SOOT]);
  box.ringOf(LOOK.dust, 9, [p[0], box.floor.y, p[2]], r * 0.3, r * 3.2, 1.7, box.matter(box.floor.box)[1]);
  box.mark('scorch', p, r * 0.95, 0.12, WHITE, 0.85);
}

function kettle(box, p, r, low) {
  const { sprites } = box;
  sprites.add(LOOK.coolHalo, p[0], p[1], p[2], 0, 0, 0, r * 1.15);
  sprites.add(LOOK.sphere, p[0], p[1], p[2], 0, 0, 0, r, WHITE.screen);
  box.spray(LOOK.steam, 11, p, UP, 2.2, r * 1.2, r * 3.6, r * 0.34);
  box.spray(LOOK.steam, 6, p, UP, 0.6, r * 0.8, r * 2.4, r * 0.4);
  box.scatter(box.drops, DROP.water, 26, p, UP, 1.5, 3, 9.5, 1.1, [WATER, WHITE, WATER]);
  box.scatter(box.chips, CHIP.shard, 9, p, UP, 1.1, 4, 9, 1.05, [TIN, TIN, PAPER]);
  if (!low) return;
  box.ringOf(LOOK.steam, 10, [p[0], box.floor.y, p[2]], r * 0.3, r * 4.4, r * 0.2, WHITE, 0.12);
  box.mark('puddle', p, r * 0.5, 0.4, WATER, 0.4);
}
