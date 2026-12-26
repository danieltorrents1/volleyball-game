// What the game does -> what you hear. One function for every kind of event.
//
// `s` are the Ears: `s.play(key, p, gain, rate, reach)` is something at a place in the arena, `s.flat(key,
// gain, rate)` right in front of you. The recipes already have the right loudness relative to each other, so
// gains here stay near 1 and only say how hard, how near and how much it matters. Goes to Roblox as it is
// (tools/roblox/translate.mjs): no browser, no regular expressions, chance only through `s.luck()`.
import { PART } from '../../shared/constants.js';
import { GEAR, SLOTS, STUFF } from '../../shared/gear.js';
import { INJURIES } from '../../shared/injury.js';
import { PIECES, outfitOf, readOutfit } from '../../shared/wear.js';
import { WEAPONS } from '../../shared/weapons.js';
import { landsIn } from './timing.js';

const id = (key) => WEAPONS[key].id;
const byWeapon = (table) => {
  const list = [];
  for (const key in table) if (WEAPONS[key]) list[id(key)] = table[key];
  return list;
};

const BAT = id('bat');
const AXE = id('axe');
const MACHETE = id('machete');
const TRIMMER = id('trimmer');
const SWORD = id('sword');
const CROSSBOW = id('musket');

// Guns are clumsy clubs. The disc cutter is not here because its engine does the talking.
const SWING = byWeapon({
  fists: 'fists', knife: 'knife', machete: 'machete', sword: 'sword', axe: 'axe', pike: 'pike', bat: 'bat', umbrella: 'umbrella',
  pistol: 'fists', shotgun: 'bat', smg: 'bat', musket: 'bat',
}).map((kind) => [`swing.${kind}.0`, `swing.${kind}.1`]);

// What a guard is made of.
const GUARD = byWeapon({
  fists: 'soft', knife: 'steel', machete: 'steel', sword: 'steel', axe: 'steel', pike: 'steel', bat: 'tin', umbrella: 'soft', trimmer: 'steel',
  pistol: 'steel', shotgun: 'wood', smg: 'steel', musket: 'wood',
});
const SHOT = byWeapon({ pistol: 'gun.pistol', shotgun: 'gun.shotgun', smg: 'gun.smg', musket: 'gun.musket' });
const GRAB = byWeapon({
  knife: 'grab.blade', machete: 'grab.blade', sword: 'grab.blade', axe: 'grab.blade', pike: 'grab.blade', bat: 'hit.tink', umbrella: 'grab.wood', trimmer: 'grab.gun',
  pistol: 'grab.gun', shotgun: 'grab.gun', smg: 'grab.gun', musket: 'grab.gun',
});
const WOODEN = byWeapon({ umbrella: true, musket: true });
const EDGED = byWeapon({ knife: true, machete: true, sword: true, axe: true, pike: true });
const DART = byWeapon({ pike: true, umbrella: true }); // thrown point first

// What an arena is made of, and the boxes in it that are made of something else (see the tags in maps.js).
const FABRIC = { estate: 'stone', shop: 'stone', bridge: 'stone', tube: 'stone', ben: 'glass', bus: 'metal' };
const METAL = ['rail', 'machine', 'train', 'hub', 'bus', 'bins', 'fence', 'cage'];
const TIMBER = ['bench', 'table', 'bar', 'booth'];
const isOneOf = (tag, list) => list.some((word) => tag.startsWith(word));

// What the warning of a heavy blow was made for: see 'heave' in sounds.js.
const HEAVE_PEAK = 0.43;

const HARM = { tendon: 'injury.tendon', bone: 'injury.bone', ribs: 'injury.ribs', lung: 'injury.lung', gut: 'injury.gut', throat: 'injury.spurt' };
/** The sound of an injury by its bit. Bit 0 is an artery. */
const harmOf = (bit) => HARM[INJURIES.find((o) => o.bit === bit)?.key] || 'injury.spurt';

/** How much of the flesh is still heard when a blow has gone through armour first. */
const THROUGH = { thud: 0.75, chink: 0.6, clang: 0.45 };
/** What a piece of armour sounds like. */
const soundOf = (slot, piece) => STUFF[GEAR[SLOTS[slot]]?.[piece]?.stuff || 'padding'].sound;
// Armour and the blow it took arrive as two events of the same moment, armour first.
const padded = { f: -1, time: -1, sound: 'thud' };
// One swing may go through an arm and the chest behind it, and one barrel holds many pellets: that is heard as one blow.
const blow = { by: -1, time: -1, n: 0 };
const AGAIN = [1, 0.6, 0.4];

const LIMB_PITCH = [1, 1, 1, 1.06, 1.2, 1.06, 1.2, 0.84, 0.95, 0.84, 0.95]; // big parts pop lower, by PART
const SCALE = [0, 2, 3, 5, 7]; // semitones: parries in a row climb the minor scale

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
/** A pitch that is never quite the same twice. */
const about = (s, rate, by = 0.035) => rate * (1 + (s.luck() * 2 - 1) * by);

const O = [0, 0, 0];
const D = [0, 0, 0];

/** What the surface at p, with its normal n, is made of. */
function fabric(view, p, n) {
  const usual = FABRIC[view.map] || 'stone';
  if (!view.ground || !p || !n) return usual;
  for (let i = 0; i < 3; i++) {
    O[i] = p[i] + n[i] * 0.3;
    D[i] = -n[i];
  }
  const tag = view.ground.ray(O, D, 0.6)?.b.tag || '';
  return isOneOf(tag, METAL) ? 'metal' : isOneOf(tag, TIMBER) ? 'wood' : usual;
}

const { HEAD, CHEST, PELVIS, ARM_R, FORE_R, FORE_L, THIGH_R, SHIN_R, SHIN_L } = PART;
/** Where there is nothing but skin between a bone and whatever comes. */
const BONY = [FORE_R, FORE_L, SHIN_R, SHIN_L];

/** What a blow has to go through first: 'skin', 'down' in a padded coat, or 'cloth'. */
function wornAt(f, part) {
  if (part === HEAD || !f) return 'skin';
  if (part >= THIGH_R) return 'cloth';
  const top = PIECES[(f.wear ? readOutfit(f.wear) : outfitOf(f.hat))[1].id];
  return top.stuff === 'down' && !(top.cut === 'gilet' && part >= ARM_R) ? 'down' : 'cloth';
}
/** Whatever is worn there is heard first, by the blade that goes through it. */
function through(s, e, view, sound, gain) {
  const worn = wornAt(s.fighter(view, e.f), e.part);
  if (worn !== 'skin') s.play(worn === 'down' ? 'cloth.down' : sound, e.p, gain, about(s, 1, 0.05), 1);
}
/** Something blunt: what it sounds like depends on what is under it. */
function dull(s, e, hard, deep) {
  if (e.part === HEAD && !e.neck) s.play('bone.skull', e.p, hard, about(s, 1.04 - 0.1 * deep), 1.1);
  else if (BONY.includes(e.part)) s.play('bone.limb', e.p, hard, about(s, 1.04 - 0.1 * deep), 1);
  else {
    s.play('flesh.thud', e.p, hard, about(s, 1.06 - 0.14 * deep), 1);
    if (e.part === CHEST) s.play('bone.limb', e.p, hard * 0.3, about(s, 0.8), 1); // the ribs are not far
  }
}
/** Somebody who is struck in the belly or the ribs cannot help letting out air. */
function gasp(s, e) {
  if ((e.part === CHEST || e.part === PELVIS) && !e.neck && e.dmg >= 8 && blow.n === 0) s.play('winded', e.p, 0.5, about(s, 1.05, 0.05), 1);
}

/** What a blow does to a body, by its kind. `heavy` is 1 for a heavy one, `hard` the loudness it has earned. */
const WOUNDS = {
  cut(s, e, hard, heavy, view) {
    through(s, e, view, 'cloth.rip', 0.7 + 0.3 * hard);
    // Heavy blades are stopped by the bone, light ones go on.
    if (e.w === AXE || (heavy && e.w === MACHETE) || (e.part === HEAD && !e.neck)) s.play('bone.chop', e.p, hard, about(s, 1.05 - 0.12 * heavy), 1.1);
    else s.play('flesh.cut', e.p, hard, about(s, 1.05 - 0.12 * heavy), 1);
    if ((heavy || e.dmg >= 40) && blow.n === 0) s.play('hit.deep', e.p, hard * 0.55, about(s, 1), 1);
    gasp(s, e);
  },
  stab(s, e, hard, heavy, view) {
    through(s, e, view, 'cloth.in', 0.7 + 0.3 * hard);
    if (e.part === HEAD && !e.neck) s.play('bone.chop', e.p, hard * 0.9, about(s, 1.2), 1);
    else s.play('flesh.in', e.p, hard, about(s, 1.05 - 0.12 * heavy), 1);
    if ((heavy || e.dmg >= 40) && blow.n === 0) s.play('hit.deep', e.p, hard * 0.45, about(s, 1.1), 1);
    gasp(s, e);
  },
  blunt(s, e, hard, heavy) {
    dull(s, e, hard, heavy);
    // The tube itself rings, but only on something hard; and a full wind-up that lands is still heard down the road.
    const rings = e.part === HEAD || BONY.includes(e.part) ? 0.5 : 0.18;
    if (e.w === BAT) s.play(heavy ? 'hit.ping' : 'hit.tink', e.p, hard * rings, about(s, heavy ? 0.96 : 1, 0.02), heavy ? 1.4 : 1);
    else s.play('hit.thwack', e.p, hard * 0.45, about(s, 0.88), 1);
    if (heavy) s.play('hit.deep', e.p, hard * 0.4, about(s, 0.95), 1);
  },
  punch(s, e, hard, heavy) {
    s.play('hit.punch', e.p, hard, about(s, 1.06 - 0.2 * heavy), 1);
    if (heavy) dull(s, e, hard * 0.55, 0);
  },
  kick: (s, e, hard) => s.play('hit.kick', e.p, hard, about(s, 1), 1.2),
  shot(s, e, hard) {
    if (e.w === CROSSBOW) {
      s.play('flesh.in', e.p, hard * 1.1, about(s, 0.9), 1.2);
      if (e.part !== PELVIS) s.play('bone.chop', e.p, hard * 0.4, about(s, 1.1), 1);
    } else s.play('hit.shot', e.p, hard, about(s, 1.08 - 0.004 * Math.min(60, e.dmg || 0)), 1);
    if (e.dmg >= 40) s.play('hit.deep', e.p, hard * 0.8, about(s, 1), 1);
  },
  saw: (s, e, hard) => s.play('hit.saw', e.p, hard, about(s, 1, 0.06), 1),
  butt() {}, // has an event of its own, which knows more
  train: (s, e) => s.play('hit.train', e.p, 1, 1, 4),
  hand: (s, e) => s.play('hit.hand', e.p, 1, about(s, 1), 2),
  sign: (s, e) => s.play('hit.sign', e.p, 1, about(s, 1), 2),
};

const CUES = {
  'train-soon': (s) => s.flat('cue.chime', 0.9),
  train: (s) => s.dip(0.5, 1.8),
  'bridge-soon': (s) => s.flat('cue.siren', 0.8),
  'bridge-up': (s) => s.flat('cue.clunk', 0.9),
  'bridge-down': (s) => s.flat('cue.clunk', 0.8, 1.08),
  hands: (s) => s.flat('cue.hands', 0.9),
  bong(s) {
    s.flat('cue.bong', 1);
    s.dip(0.45, 2.5);
  },
  // From the east, where the danger comes from. The number of blasts says which roofs to leave.
  'sign-soon': (s, e) => s.play(e.lanes?.length > 1 ? 'cue.horn2' : 'cue.horn1', [16, 2, 0], 0.9, 1, 5),
};

const REACTIONS = {
  swing(s, e, view) {
    const p = s.body(view, e.f);
    const keys = SWING[e.w];
    if (p && keys) s.play(keys[e.h ? 1 : 0], p, 1, about(s, 1, 0.05), 1);
  },
  charged(s, e, view) {
    const p = s.body(view, e.f);
    if (p) s.play('glint', p, 1, 1, 1.5);
  },
  hit(s, e, view) {
    const muffled = padded.f === e.f && padded.time === view.time ? THROUGH[padded.sound] : 1;
    if (e.by >= 0 && e.by === blow.by && Math.abs(view.time - blow.time) < 0.05) blow.n++;
    else blow.n = 0;
    blow.by = e.by;
    blow.time = view.time;
    const hard = clamp(0.6 + (e.dmg || 0) / 55, 0.65, 1.3) * muffled * (AGAIN[blow.n] || 0);
    if (hard === 0) return;
    if (WOUNDS[e.kind]) WOUNDS[e.kind](s, e, hard, e.h ? 1 : 0, view);
    else s.play('hit.fall', e.p, hard, about(s, 1), 1);
    if (e.neck) s.play('hit.neck', e.p, 1, about(s, 1), 1);
    if (view.me >= 0 && e.f === view.me && e.kind !== 'saw') s.dip(0.55, 0.25);
  },
  sever(s, e) {
    if (e.part === PART.HEAD) s.play('sever.head', e.p, 1, about(s, 1), 2);
    else s.play('sever.limb', e.p, 1, about(s, LIMB_PITCH[e.part] || 1), 1.3);
  },
  // `s` marks a guard turned the right way: a firm, ringing stop instead of a dull one.
  block(s, e, view) {
    const w = s.fighter(view, e.f)?.w ?? 0;
    if (e.w === TRIMMER) {
      s.play('grind', e.p, 0.9, about(s, 1, 0.06), 1.3);
      return;
    }
    const kind = e.w === 0 && GUARD[w] !== 'wood' ? 'soft' : GUARD[w];
    if (kind === 'steel' && EDGED[e.w] && (w === SWORD || e.w === SWORD)) s.play('song.sword', e.p, 1, about(s, 1, 0.02), 1.3);
    const gain = (e.h ? 1.2 : 1) * (e.s ? 1.05 : 0.9);
    s.play(`block.${kind}`, e.p, gain, about(s, (e.h ? 0.92 : 1) * (e.s ? 1.1 : 0.94)), 1);
    if (e.h) s.play('hit.fall', e.p, 0.7, about(s, 0.9), 1); // you feel it in your boots
    if (e.s && kind !== 'soft') s.play(kind === 'wood' ? 'chip.wood' : 'chip.metal', e.p, 0.9, about(s, 1.1), 1);
  },
  parry(s, e, view) {
    const mine = e.f === view.me;
    const pitch = 2 ** (SCALE[s.streak(e.f)] / 12);
    s.play('parry', e.p, mine ? 1 : 0.8, pitch, 2);
    if (e.s) s.play('parry.spot', e.p, mine ? 1 : 0.7, pitch, 2);
    s.dip(0.35, 0.7);
  },
  clash(s, e, view) {
    s.play('clash', e.p, 1, about(s, 1), 1.3);
    if (s.fighter(view, e.f)?.w === SWORD || s.fighter(view, e.by)?.w === SWORD) s.play('song.sword', e.p, 1.2, about(s, 1, 0.02), 1.5);
  },
  guard: (s, e) => s.play('guard.break', e.p, 1, about(s, 1, 0.02), 1.6),
  disarm: (s, e) => s.play(WOODEN[e.w] ? 'disarm.wood' : 'disarm.metal', e.p, 1, about(s, 1), 1.3),
  shot(s, e) {
    if (SHOT[e.w]) s.play(SHOT[e.w], e.p, 0.9, about(s, 1, 0.02), 2);
  },
  dry: (s, e) => s.play('dry', e.p, 1.2, about(s, 1), 1),
  click: (s, e) => s.play('gun.click', e.p, 1, about(s, e.w === CROSSBOW ? 0.8 : 1, 0.01), 2.4), // everybody has to hear this one
  spark(s, e, view) {
    const kind = fabric(view, e.p, e.n);
    if (e.kind === 'shot' && e.w === CROSSBOW) s.play('stick.bolt', e.p, 1, about(s, 1, 0.05), 1.5);
    else if (e.kind === 'shot') s.play(`spark.${kind}`, e.p, 1, about(s, 1, 0.08), 1.2);
    else if (e.kind === 'blunt' && e.w === BAT) s.play('hit.tink', e.p, 0.8, about(s, 1.08), 1);
    else if (e.w === TRIMMER) s.play(kind === 'metal' || kind === 'stone' ? 'grind' : 'hit.saw', e.p, 0.8, about(s, 1, 0.08), 1.2);
    else if (e.kind === 'blunt') s.play(kind === 'metal' ? 'chip.metal' : 'bonk', e.p, 1, about(s, 1, 0.06), 1);
    else if (e.kind === 'thrown' && WOODEN[e.w]) s.play('disarm.wood', e.p, 0.8, about(s, 1), 1);
    else if (e.kind === 'thrown') s.play('disarm.metal', e.p, 0.7, about(s, 1), 1);
    else s.play(`chip.${kind}`, e.p, 1, about(s, 1, 0.06), 1);
  },
  throw: (s, e) => s.play(DART[e.w] ? 'throw.dart' : 'throw.spin', e.p, 1, about(s, 1), 1),
  stick(s, e, view) {
    s.play('stick', e.p, 1, about(s, 1), 1.3);
    if (FABRIC[view.map] !== 'wood') s.play(`chip.${FABRIC[view.map] || 'stone'}`, e.p, 0.7, about(s, 1), 1);
  },
  grab: (s, e) => s.play(GRAB[e.w] || 'grab.wood', e.p, 1, about(s, 1), 1),
  doner: (s, e) => s.play('doner', e.p, 1, 1, 1.3),
  dodge: (s, e, view) => s.play('dodge', e.p, e.f === view.me ? 0.9 : 1.1, about(s, 1), 1.2),
  duck: (s, e, view) => s.play('duck', e.p, e.f === view.me ? 0.9 : 1.1, about(s, 1), 1.2),
  // The one sound that has to be heard over all others by whoever it is meant for.
  heave(s, e, view) {
    const me = s.fighter(view, view.me);
    const forMe = !!me && e.f !== view.me && s.fighter(view, e.f)?.target === me.pid;
    s.play('heave', e.p, forMe ? 1.3 : e.f === view.me ? 0.6 : 0.75, (HEAVE_PEAK / landsIn(e.w)) * Math.max(0.5, view.slow ?? 1), forMe ? 2 : 1);
    if (forMe) s.dip(0.45, 0.5);
  },
  lean: (s, e, view) => s.play('lean', e.p, e.f === view.me ? 0.7 : 1.15, 1, 1.2),
  butt(s, e, view) {
    s.play(e.s === 2 ? 'butt.clonk' : e.s === 1 ? 'butt.guard' : 'butt', e.p, 1, about(s, 1, 0.02), e.s === 2 ? 2 : 1.3);
    if (e.f === view.me || e.s === 2) s.dip(0.5, 0.35);
  },
  shave: (s, e, view) => s.play('shave', e.p, s.weight(e, view), about(s, 1, 0.02), 1.3),
  counter(s, e, view) {
    s.play('counter', e.p, s.weight(e, view), 1, 1.8);
    s.dip(0.4, 0.5);
  },
  winded: (s, e, view) => s.play('winded', e.p, s.weight(e, view), about(s, 1), 1),
  injury: (s, e, view) => s.play(harmOf(e.j), e.p, s.weight(e, view) * (e.s ? 0.7 : 1), about(s, 1), 1.2),
  aid: (s, e, view) => s.play('aid', e.p, e.f === view.me ? 1 : 0.7, about(s, 1), 1),
  hyped(s, e, view) {
    s.play('hyped', e.p, s.weight(e, view), 1, 2);
    s.dip(0.5, 0.9);
  },
  armour(s, e, view) {
    padded.f = e.f;
    padded.time = view.time;
    padded.sound = soundOf(e.r, e.w);
    s.play(`armour.${padded.sound}`, e.p, 1, about(s, 1), 1.2);
  },
  gear: (s, e) => s.play(soundOf(e.r, e.w) === 'thud' ? 'gear.thud' : 'gear.clang', e.p, 1, about(s, soundOf(e.r, e.w) === 'chink' ? 1.3 : 1), 1.4),
  leap: (s, e) => s.play('leap', e.p, 1, about(s, 1, 0.06), 1),
  land(s, e, view) {
    const hard = clamp((e.v || 4) / 6, 0.3, 1.3);
    s.play('land', e.p, hard, about(s, 1.12 - 0.16 * hard), 1);
    s.play(s.soleAt(e.p), e.p, 1.2 + hard, about(s, 0.9), 1);
  },
  // Your own feet are the least interesting thing in the ends. Somebody else's behind you are not.
  step(s, e, view) {
    const g = clamp(0.35 + (e.v || 3) * 0.13, 0.4, 1.2);
    s.play(s.soleAt(e.p), e.p, e.f === view.me ? g * 0.55 : g * 1.2, about(s, 1, 0.06), 1);
  },
  down: (s, e) => s.play('down', e.p, 1, about(s, 1), 1),
  splash: (s, e) => s.play(`splash.${e.kind}`, e.p, 1, about(s, 1, 0.02), 6),
  die(s, e, view) {
    if (e.f === view.me) {
      s.flat('dead', 1);
      s.dip(0.2, 2.2);
      return;
    }
    s.play('die', e.p, e.how === 'bled' ? 0.7 : 1, about(s, 1, 0.05), 1.3);
    if (view.me >= 0 && e.by === view.me) s.flat('kill', 1);
  },
  spawn: (s, e, view) => s.play('spawn', e.p, e.f === view.me ? 1 : 0.5, 1, 1),
  pad: (s, e) => s.play(e.w < 0 ? 'pad.doner' : e.set === 'power' ? 'pad.power' : 'pad.side', e.p, 1, 1, e.set === 'power' ? 3 : 1.5),
  cue: (s, e) => CUES[e.key]?.(s, e),
  feds(s) {
    s.flat('cue.feds', 1);
    s.dip(0.4, 3.4);
  },
  poop: (s, e) => s.play('poop', e.p, 1, about(s, 1, 0.06), 1),
  splat: (s, e) => s.play('splat', e.p, 1, about(s, 1, 0.06), 1),
};

export function react(s, e, view) {
  REACTIONS[e.k]?.(s, e, view);
}
