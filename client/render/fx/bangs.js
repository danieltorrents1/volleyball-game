// The loud moments: steel on steel, blows that land on something hard, guns, explosions. Each function plays one event with
// the toolbox `box`. What comes out of a body is in ../blood/. Nothing here is drawn on top of a fight: a hit is seen in
// the sparks, threads, dust and blood it throws, and felt in the camera.
import { WEAPON_LIST } from '../../../shared/weapons.js';
import { qRot } from '../../../shared/math3.js';
import { BONE, BRASS, CARTRIDGE, CHIP, DROP, FIREWORKS, GOLD, HAIR, LOOK, PAPER, SOOT, STEEL, TIN, WATER, WHITE } from './looks.js';
import { look } from './sprites.js';

const UP = [0, 1, 0];
const D = [0, 0, 0];
const P = [0, 0, 0];

const HOT = [1, 0.72, 0.36];
/** Burning flakes of steel: a hair wide, long only because they are fast. */
const SPARK = look({ pic: 'streak', way: 'along', life: [0.14, 0.55], size: [0.018, 0.008], long: [0.02, 0.01], stretch: 0.028, fall: 13, drag: 2.4, fade: 0.5, heat: 0.7, lift: 0.1, color: HOT });
const FLECK = look({ pic: 'streak', way: 'along', life: [0.1, 0.26], size: [0.02, 0.008], long: [0.016, 0.008], stretch: 0.02, fall: 13, drag: 4, fade: 0.5, heat: 0.5, lift: 0.1, color: [1, 0.55, 0.22] });
/** Burning stars of a firework, falling and dying. */
const EMBER = look({ pic: 'speck', life: [0.6, 1.3], size: [0.15, 0.05], fall: 5, drag: 4.8, fade: 0.4, heat: 0.7, twinkle: 7, lift: 0.2 });
/** Burning powder at the muzzle, for three or four frames: narrow from a barrel, wide from a sawn-off one. */
const FLAME = look({ pic: 'muzzleA', way: 'along', life: 0.055, size: [0.8, 1], grow: 3, fade: 0.3, lift: 0.4, heat: 0.6, layer: 'front' });
const WIDE = look({ pic: 'muzzleB', way: 'along', life: 0.07, size: [0.8, 1], grow: 3, fade: 0.3, lift: 0.4, heat: 0.6, layer: 'front' });
/** The light where two edges meet, for a frame or two. */
const CONTACT = look({ pic: 'glow', life: 0.07, size: [1, 0.6], fade: 0.9, heat: 0.9, lift: 0.25, layer: 'front', color: [1, 0.86, 0.62] });
/** Air pushed out of a coat, plaster, grit: thin and gone at once. */
const PUFF = look({ pic: ['puffA', 'puffB', 'puffC', 'puffD'], life: [0.25, 0.6], size: [0.07, 0.3], grow: 2.4, turn: 'any', spin: [-0.5, 0.5], k: [0, 1], drag: 5, fall: -0.2, fade: 0.4, alpha: 0.5, matte: 1, layer: 'back', lift: 0.15 });

/** How much dust a blow of each kind beats out of clothes: puffs for 30 damage. */
const BEATS = { blunt: 3, punch: 1, kick: 4, train: 9, hand: 4, sign: 4, fall: 2 };

const flat = (d, y) => {
  D[0] = d[0];
  D[1] = y;
  D[2] = d[2];
  return D;
};
/** Back where it came from, and a little up. */
const back = (d, k, up) => {
  D[0] = -d[0] * k;
  D[1] = -d[1] * k * 0.5 + up;
  D[2] = -d[2] * k;
  return D;
};
const contact = (box, p, size) => box.sprites.add(CONTACT, p[0], p[1], p[2], 0, 0, 0, size);

/** The business end of whatever fighter f is holding. */
export function tipOf(f) {
  const w = WEAPON_LIST[f.w];
  const p = qRot(f.wq, [0, 0, w.edge ? w.edge[1] : w.tip]);
  return [p[0] + f.wp[0], p[1] + f.wp[1], p[2] + f.wp[2]];
}

// ------------------------------------------------------------------------------------------------
// Blows

/** A blow landing at p along d. */
export function blow(box, e) {
  const { p, d, kind } = e;
  const k = Math.min(1.4, 0.6 + (e.dmg ?? 20) / 80);
  if (BEATS[kind]) box.spray(PUFF, BEATS[kind] * k, p, flat(d, 0.2), 0.7, 0.4, kind === 'train' ? 3 : 1.6, k, [PAPER]);
  else if (kind === 'saw') box.spray(FLECK, 2, p, d, 0.7, 1.5, 4.5, 0.8);
}

export function clash(box, p) {
  contact(box, p, 0.3);
  box.spray(SPARK, 22, p, UP, 1.5, 1.5, 6.5, 1.1);
}

/** A blow stopped the hard way. `d` is the way the blow was going. */
export function block(box, e) {
  const { p, d } = e;
  const k = e.h ? 1.35 : 1;
  back(d, 0.5, 0.5);
  if (WEAPON_LIST[e.w]?.key === 'trimmer') {
    // A steel disc: one long fan, thrown the way it turns.
    contact(box, p, 0.4);
    box.spray(SPARK, 20, p, D, 0.28, 4, 9, 1.2);
    return;
  }
  if (!e.s) {
    // Caught badly: a dull knock, splinters and grit.
    box.spray(FLECK, 9 * k, p, D, 1, 1.5, 4, k);
    box.spray(PUFF, 1, p, D, 0.5, 0.3, 0.9, 0.5 * k, [PAPER]);
    return;
  }
  // Guarded on exactly the right side: clean steel, bright sparks.
  contact(box, p, 0.26 * k);
  box.spray(SPARK, 15 * k, p, D, 0.9, 2, 5.5, k);
}

/** The best thing you can do with a sword: twice the sparks of a block, all of them back in the attacker's face. */
export function parry(box, e) {
  const { p, d } = e;
  contact(box, p, e.s ? 0.62 : 0.45);
  box.spray(SPARK, e.s ? 46 : 32, p, back(d, 1, 0.25), 0.5, 3.5, 9.5, 1.3);
  box.spray(FLECK, 12, p, UP, 1.3, 1, 4, 1.3);
}

/** Their blow beaten aside by one of yours. `d` is the way theirs was going: the sparks go back where it came from. */
export function counter(box, e) {
  const { p, d } = e;
  contact(box, p, 0.5);
  box.spray(SPARK, 34, p, back(d, 1, 0.2), 0.35, 4, 10, 1.3);
}

/** Forehead first. s: 0 = plain, 1 = through a guard, 2 = both had the same idea. */
export function butt(box, e) {
  box.spray(PUFF, e.s === 2 ? 4 : 2, e.p, UP, 1, 0.3, 1.1, 0.7, [PAPER]);
  if (e.s === 1) box.spray(FLECK, 9, e.p, back(e.d, 0.6, 0.4), 0.8, 1.5, 4);
}

/** Missed by a whisker: the blade that went past took something with it. */
export function shave(box, e) {
  P[0] = e.p[0];
  P[1] = e.p[1] + 0.34;
  P[2] = e.p[2];
  box.under(e.p);
  box.scatter(box.chips, CHIP.hair, 9, P, UP, 1.2, 0.6, 1.9, 0.7, [HAIR]);
}

/** What armour does with its share of a blow. `sound` is what it is made of, as in STUFF. */
export function armour(box, e, sound) {
  const { p } = e;
  back(e.d, 0.7, 0.45);
  if (sound === 'thud') {
    box.spray(PUFF, 3, p, D, 0.8, 0.5, 1.6, 0.7, [PAPER]);
    return;
  }
  contact(box, p, sound === 'clang' ? 0.2 : 0.12);
  box.spray(SPARK, sound === 'clang' ? 14 : 7, p, D, 0.9, 2, 5.5);
  if (sound === 'clang') return;
  box.under(p);
  box.scatter(box.chips, CHIP.link, 4, p, D, 0.8, 1.2, 3, 0.6, [TIN]);
}

/** A strap has gone. The piece itself is thrown by whoever draws the bodies. */
export function gear(box, e, sound) {
  const { p } = e;
  const hard = sound !== 'thud';
  box.under(p);
  box.scatter(box.chips, hard ? CHIP.link : CHIP.splinter, 7, p, UP, 1.2, 1.5, 4, 0.7, hard ? [TIN, STEEL] : [PAPER, SOOT]);
  box.spray(PUFF, 3, p, UP, 1, 0.4, 1.6, 0.9, [PAPER]);
}

/** A bone goes like a stick: a few white splinters. A tendon shows in how they move; what bleeds is left to the blood. */
export function injury(box, p, key, level) {
  if (key !== 'bone' || level !== 'real') return;
  box.under(p);
  box.scatter(box.chips, CHIP.splinter, 4, p, UP, 1, 1, 2.6, 0.3, [BONE]);
}

/** A guard knocked to pieces: grit and splinters off whatever they held up. */
export function guardBreak(box, p) {
  box.under(p);
  contact(box, p, 0.4);
  box.spray(SPARK, 14, p, UP, 1.3, 2, 6);
  box.scatter(box.chips, CHIP.splinter, 8, p, UP, 1.3, 2, 5, 0.5, [STEEL, SOOT]);
  box.spray(PUFF, 4, p, UP, 1.2, 0.8, 2.4, 1, [PAPER]);
}

export function disarm(box, p) {
  contact(box, p, 0.22);
  box.spray(SPARK, 10, p, UP, 0.9, 2, 5);
}

// ------------------------------------------------------------------------------------------------
// Guns

/** [flame height, look, puffs of smoke, their size] */
const MUZZLE = {
  pistol: [0.24, FLAME, 2, 0.75],
  smg: [0.2, FLAME, 1, 0.55],
  shotgun: [0.52, WIDE, 5, 1.15],
  rocket: [0.42, WIDE, 8, 1.5],
};

/** A crossbow lets go: a breath of dust off the string, and nothing burns. */
function twang(box, p, d) {
  box.spray(PUFF, 1, p, d, 0.3, 0.6, 1.6, 0.45, [PAPER]);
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
  const reach = size * (shape === FLAME ? 0.62 : 0.4);
  box.sprites.add(shape, p[0] + d[0] * reach, p[1] + d[1] * reach, p[2] + d[2] * reach, 0, 0, 0, size * box.range(0.9, 1.15)).aim(d[0], d[1], d[2]);
  contact(box, p, size * 1.5);
  box.spray(LOOK.wisp, puffs, p, flat(d, d[1] + 0.12), 0.16, 1, 4, thick);
  if (w.key === 'shotgun') box.spray(SPARK, 9, p, d, 0.2, 5, 11, 0.9);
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
  box.spray(PUFF, heavy ? 5 : 3, p, n, 0.5, 0.6, 2, heavy ? 1.1 : 0.7, [dust]);
  box.scatter(box.chips, CHIP.chip, heavy ? 6 : 4, P, n, 0.6, 1.5, 4, 0.45, [chips]);
  if (kind !== 'blunt' && !bolt) box.spray(SPARK, kind === 'blade' ? 12 : 6, p, n, 0.7, 1.5, 5, 1);
  if (bolt) box.sprites.add(LOOK.stuck, p[0] + n[0] * 0.2, p[1] + n[1] * 0.2, p[2] + n[2] * 0.2, 0, 0, 0, 1).aim(-n[0], -n[1], -n[2]);
  else if (kind === 'shot') contact(box, p, 0.14);
  if (!hit) return;
  const turn = box.rnd() * 6.28;
  const across = [Math.cos(turn), Math.sin(turn), Math.cos(turn * 2)];
  if (kind === 'shot') box.stains.add(box.rnd() < 0.5 ? 'bulletA' : 'bulletB', p[0], p[1], p[2], hit.n, across, box.range(0.11, 0.15), 0, dust.light, hit.b);
  else if (kind === 'blade' || kind === 'thrown') box.stains.add('gouge', p[0], p[1], p[2], hit.n, across, box.range(0.26, 0.4), 0, dust.light, hit.b);
}

// ------------------------------------------------------------------------------------------------
// Explosions. The stir on the floor is exactly the radius that hurts.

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
  sprites.add(LOOK.flare, p[0], p[1], p[2], 0, 0, 0, r * 1.7, GOLD.screen);
  box.spray(LOOK.smoke, 10, p, UP, 2, r * 0.7, r * 1.9, r * 0.34, [SOOT]);
  box.spray(LOOK.fire, 13, p, UP, 2.4, r * 0.6, r * 2.6, r * 0.34);
  box.spray(SPARK, 30, p, UP, 2.4, r * 2, r * 5, 1.6);
  // Stars fly out to the edge of the blast, hang there and fall. Drag stops them at speed / drag metres.
  const { drag } = EMBER;
  const n = box.count(34);
  for (let i = 0; i < n; i++) {
    const c = box.cone(UP, 3);
    const y = low ? Math.abs(c[1]) : c[1];
    const v = r * drag * box.range(0.8, 1.08);
    const color = set[i % set.length];
    sprites.add(LOOK.ember, p[0], p[1], p[2], c[0] * v, y * v, c[2] * v, 1.1, color);
    if (i % 2) sprites.add(EMBER, p[0], p[1], p[2], c[0] * v * 0.97, y * v * 0.97, c[2] * v * 0.97, 1.1, color).wait(0.06);
  }
  if (!low) return;
  box.scatter(box.chips, CHIP.chip, 9, p, UP, 0.8, 3, 8, 1.2, [box.matter(box.floor.box)[0], SOOT]);
  box.ringOf(LOOK.dust, 9, [p[0], box.floor.y, p[2]], r * 0.3, r * 3.2, 1.7, box.matter(box.floor.box)[1]);
  box.mark('scorch', p, r * 0.95, 0.12, WHITE, 0.85);
}

function kettle(box, p, r, low) {
  box.spray(LOOK.steam, 11, p, UP, 2.2, r * 1.2, r * 3.6, r * 0.34);
  box.spray(LOOK.steam, 6, p, UP, 0.6, r * 0.8, r * 2.4, r * 0.4);
  box.scatter(box.drops, DROP.water, 26, p, UP, 1.5, 3, 9.5, 1.1, [WATER, WHITE, WATER]);
  box.scatter(box.chips, CHIP.shard, 9, p, UP, 1.1, 4, 9, 1.05, [TIN, TIN, PAPER]);
  if (!low) return;
  box.ringOf(LOOK.steam, 10, [p[0], box.floor.y, p[2]], r * 0.3, r * 4.4, r * 0.2, WHITE, 0.12);
  box.mark('puddle', p, r * 0.5, 0.4, WATER, 0.4);
}
