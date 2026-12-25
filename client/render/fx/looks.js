// The effects' recipe cards: what every flash, puff, chip and trail looks like. Tune here first.
import { COLORS } from '../../../shared/constants.js';
import { THREE } from '../kit.js';
import { ribbon } from './ribbons.js';
import { solid } from './solids.js';
import { look } from './sprites.js';

/** A colour twice: `screen` for sprites, which are painted as they are, `light` for solids, which the arena lights. */
export function tint(hex) {
  const c = new THREE.Color(hex);
  const n = parseInt(hex.slice(1), 16);
  return { screen: [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255], light: [c.r, c.g, c.b] };
}
const on = (hex) => tint(hex).screen;

export const PLAYER = COLORS.map((c) => tint(c.hex));
export const WHITE = tint('#ffffff');
export const PAPER = tint('#fff8ea');
export const BLOOD = tint('#e3141f');
export const DARK_BLOOD = tint('#b00e1c');
export const WATER = tint('#d4f0fb');
export const BRASS = tint('#ffc24a');
export const CARTRIDGE = tint('#e23a34');
export const TIN = tint('#c3ccd8');
export const STEEL = tint('#dfeaf5');
export const GOLD = tint('#ffd451');
export const SOOT = tint('#2a2430');
export const VOLT = tint('#fff02a');
export const FED = tint('#3f8cff');
export const HAIR = tint('#4a3226');
export const BONE = tint('#f6efdc');
export const BANDAGE = tint('#ffc94d');
export const LIME = tint('#fbfaf2');

/** Firework colours, three to a burst. */
export const FIREWORKS = [
  ['#ff4358', '#ffd23c', '#ff8a1c'],
  ['#3fa9ff', '#7ff0ff', '#ff5fa2'],
  ['#62dc42', '#ffd23c', '#3fd9c4'],
  ['#b36bff', '#ff6fd0', '#ffe066'],
].map((set) => set.map(on));

/** What each arena is made of: [chips, dust] by the box that was struck, or for everything else. */
const WOOD = [tint('#a9703c'), tint('#dcc09a')];
const PLASTER = [tint('#ece0c8'), tint('#f1e8d6')];
const BRICK = [tint('#a5553f'), tint('#c9a184')];
const CONCRETE = [tint('#a7a59e'), tint('#c4c3bd')];
const ASPHALT = [tint('#4b4e5c'), tint('#9a9ca8')];
const STONE = [tint('#c9c1b0'), tint('#ddd6c8')];
const TILE = [tint('#f2f4ef'), tint('#e6e9e6')];
const ROAD = [tint('#5b5d69'), tint('#c0bab2')];
const STEELWORK = [tint('#5f93bd'), tint('#c8d3dc')];
const REDPAINT = [tint('#dc2b2f'), tint('#dccac2')];
const ENAMEL = [tint('#f4ecd6'), tint('#eee4cc')];
export const MATTER = {
  estate: { any: ASPHALT, wall: BRICK, table: CONCRETE, cube: CONCRETE, bench: WOOD, bins: STEELWORK },
  pub: { any: TILE, bar: STEELWORK, table: PLASTER, booth: REDPAINT, barrel: STEELWORK },
  bridge: { any: ROAD, gate: STONE, kerb: STONE, rail: STEELWORK },
  tube: { any: STONE, wall: TILE, pillar: TILE, bench: WOOD, machine: STEELWORK, pit: ROAD, train: REDPAINT },
  ben: { any: ENAMEL, hub: [tint('#e0b54a'), tint('#eadcb0')] },
  bus: { any: REDPAINT },
  studio: { any: STONE },
};

const PUFFS = ['puffA', 'puffB', 'puffC', 'puffD'];
const TURN = [-0.5, 0.5]; // smoke is never upside down: its shadow stays underneath

export const LOOK = {
  // Blows ---------------------------------------------------------------------------------------
  flare: look({ pic: 'glow', life: 0.14, size: [1, 0.7], heat: 0.8, fade: 0.8, lift: -1, layer: 'back' }),
  spark: look({ pic: 'streak', way: 'along', life: [0.12, 0.42], size: [0.045, 0.01], long: [0.05, 0.03], stretch: 0.032, fall: 15, drag: 2.6, fade: 0.35, heat: 0.1, lift: 0.15, color: on('#ffd15a') }),
  splash: look({ pic: ['splashA', 'splashB'], way: 'along', life: [0.16, 0.22], size: [0.34, 0.5], long: [0.4, 0.82], grow: 3, k: [0, 1], fade: 0.1, lift: 0.35, layer: 'front' }),
  proud: look({ pic: 'ring', way: 'flat', size: 1, k: 0.12, lift: 0.1, layer: 'now', color: on('#fff02a') }),
  // The feds: a light on a roof, and the beam that has found somebody.
  beacon: look({ pic: 'glow', size: 1, heat: 0.5, lift: 0.4, layer: 'now' }),
  wanted: look({ pic: 'ring', way: 'flat', size: 1, k: 0.1, lift: 0.1, layer: 'now', color: on('#ff3b2f') }),
  search: look({ pic: 'glow', way: 'flat', size: 1, heat: 0.3, lift: 0.1, layer: 'now', color: on('#bcd8ff') }),
  breath: look({ pic: PUFFS, life: [0.24, 0.34], size: [0.1, 0.04], grow: 2, turn: TURN, k: [0, 1], fade: 0.3, alpha: 0.35, matte: 1, lift: 0.4, layer: 'front', color: on('#e8e6e2') }),
  shimmer: look({ pic: 'glint', size: 0.2, heat: 0.4, lift: 0.25, layer: 'now' }),

  // Guns ----------------------------------------------------------------------------------------
  wisp: look({ pic: PUFFS, life: [0.35, 0.65], size: [0.08, 0.26], grow: 2.4, turn: TURN, spin: [-0.7, 0.7], k: [0, 1], drag: 4, fall: -0.9, fade: 0.2, alpha: 0.3, matte: 1, layer: 'back', color: on('#ece8e4'), lift: 0.1 }),
  stuck: look({ pic: 'quarrel', way: 'along', life: 2.6, size: 0.1, fade: 0.1, lift: 0.05, matte: 1 }),
  // Drawn afresh every frame while the thing they belong to exists.
  tracer: look({ pic: 'streak', way: 'along', size: 1, long: 1, lift: 0.1, layer: 'now' }),
  quarrel: look({ pic: 'quarrel', way: 'along', size: 1, long: 1, lift: 0.12, layer: 'now' }),
  slug: look({ pic: 'glow', size: 1, heat: 0.4, lift: 0.12, layer: 'now' }),
  warning: look({ pic: 'ring', size: 1, k: 0.16, lift: 0.5, layer: 'now', color: on('#ff3b2f') }),
  danger: look({ pic: 'ring', way: 'flat', size: 1, k: 0.02, lift: 0.1, layer: 'now', color: on('#ff3b2f') }),

  // Air and ground ------------------------------------------------------------------------------
  dust: look({ pic: PUFFS, life: [0.3, 0.6], size: [0.1, 0.34], grow: 2.6, turn: TURN, spin: [-0.7, 0.7], k: [0.3, 1], drag: 5, fall: -0.4, fade: 0.15, alpha: 0.32, matte: 1, layer: 'back', lift: 0.35 }),
  smoke: look({ pic: PUFFS, life: [0.6, 1.05], size: [0.4, 1], grow: 2.6, turn: TURN, spin: [-0.7, 0.7], k: [0, 1], drag: 3.4, fall: -1.3, fade: 0.2, alpha: 0.42, matte: 1, layer: 'back', lift: -1 }),
  steam: look({ pic: PUFFS, life: [0.45, 0.85], size: [0.35, 1], grow: 3, turn: TURN, spin: [-0.7, 0.7], k: [0, 1], drag: 5, fall: -1.6, fade: 0.2, alpha: 0.4, matte: 1, layer: 'back', color: on('#ffffff'), lift: -1 }),
  fire: look({ pic: PUFFS, life: [0.3, 0.5], size: [0.4, 1], grow: 4, turn: TURN, spin: [-0.7, 0.7], k: [0, 1], heat: 1, drag: 6, fall: -2, fade: 0.05, layer: 'mid', color: on('#ff5a1f'), lift: -1 }),
  ember: look({ pic: 'streak', way: 'along', life: [0.5, 1], size: [0.12, 0.03], long: [0.16, 0.05], stretch: 0.05, fall: 4.5, drag: 5.2, fade: 0.3, lift: 0.2 }),
  shock: look({ pic: 'ring', way: 'flat', life: 0.42, size: [0.3, 2], grow: 5, k: [0.3, 0.035], fade: 0.45, lift: 0.12, layer: 'back' }),
  ripple: look({ pic: 'ring', way: 'flat', life: 0.9, size: [0.3, 1], grow: 2.4, k: [0.24, 0.03], fade: 0.7, lift: 0.05, layer: 'back', color: on('#eefaff') }),
  jet: look({ pic: 'jet', way: 'along', life: [0.5, 0.75], size: [0.08, 0.3], long: [0.2, 1], grow: 0, fade: 0.08, lift: 0.05, layer: 'mid', matte: 1 }),
  feather: look({ pic: 'feather', life: [1.3, 2.3], size: [0.17, 0.17], turn: 'any', spin: [-1, 1], fall: 1.5, drag: 2.6, sway: 0.1, floor: 1, fade: 0.2, lift: 0.05, matte: 1 }),

};

export const DROP = {
  blood: solid({ life: [0.7, 1.3], size: [0.045, 0.05, 0.045], stretch: 0.11, vary: 0.45, drag: 0.5, lands: 'stain' }),
  fleck: solid({ life: [0.35, 0.7], size: [0.026, 0.03, 0.026], stretch: 0.12, vary: 0.4, drag: 0.8, lands: 'end' }),
  water: solid({ life: [0.8, 1.5], size: [0.05, 0.055, 0.05], stretch: 0.09, vary: 0.5, drag: 0.4, lands: 'end' }),
};

export const CHIP = {
  paper: solid({ life: [1.6, 3], size: [0.105, 0.008, 0.075], vary: 0.25, fall: 5, drag: 2.7, sway: 1.4, spin: 11, bounce: 0, lands: 'stain' }),
  chip: solid({ life: [0.7, 1.5], size: [0.05, 0.036, 0.062], vary: 0.55, spin: 17, bounce: 0.34 }),
  splinter: solid({ life: [0.7, 1.4], size: [0.026, 0.02, 0.12], vary: 0.5, spin: 19, bounce: 0.3 }),
  shard: solid({ life: [0.6, 1.2], size: [0.085, 0.014, 0.12], vary: 0.5, spin: 16, bounce: 0.3, drag: 0.8 }),
  plaster: solid({ life: [1.3, 2.1], size: [0.05, 0.008, 0.15], vary: 0.15, fall: 3.4, drag: 2.9, sway: 1.5, spin: 8, bounce: 0 }),
  hair: solid({ life: [0.8, 1.4], size: [0.01, 0.01, 0.09], vary: 0.4, fall: 3.2, drag: 3, sway: 1.2, spin: 9, bounce: 0 }),
  link: solid({ life: [0.7, 1.3], size: [0.034, 0.012, 0.034], vary: 0.2, spin: 20, bounce: 0.4 }),
  brass: solid({ life: [1.4, 2.2], size: [0.026, 0.026, 0.066], vary: 0.05, spin: 24, bounce: 0.46 }),
  shell: solid({ life: [1.6, 2.4], size: [0.042, 0.042, 0.09], vary: 0.05, spin: 18, bounce: 0.42 }),
};

/** What the eye sees of something fast: a smear of grey, never a colour. */
export const RIBBON = {
  swing: ribbon({ style: 'blade', life: 0.09, alpha: 0.26 }),
  heavySwing: ribbon({ style: 'blade', life: 0.12, alpha: 0.4 }),
  thrust: ribbon({ style: 'line', life: 0.09, width: [0.05, 0], alpha: 0.35 }),
  flight: ribbon({ style: 'line', life: 0.16, width: [0.05, 0], alpha: 0.3 }),
  rocket: ribbon({ style: 'smoke', life: 0.6, width: [0.08, 0.36], alpha: 0.45, rise: 0.25 }),
  musket: ribbon({ style: 'line', life: 0.26, width: [0.035, 0], alpha: 0.8 }),
};
