// The colours of the street style, by name. A colour is { rgb, dye, skin }: `rgb` is linear light, 0 to 1. With dye 1 the
// player's colour shows and rgb only says how light or dark it is there; with skin 1 the skin of the player shows and rgb
// is measured against SKIN_MID. The mask of the finished picture is made of `dye` and `skin`, so every look works in every
// colour and with every skin.
import { SKIN_MID } from '../../../client/render/people/tones.js';

const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
export const hex = (s) => [1, 3, 5].map((i) => lin(parseInt(s.slice(i, i + 2), 16) / 255));
const fixed = (s) => ({ rgb: hex(s), dye: 0, skin: 0 });
/** The player's colour, times this (a little blue goes into the shadows). */
const dyed = (r, g = r, b = r) => ({ rgb: [r, g, b], dye: 1, skin: 0 });
const skinned = (r, g = r, b = r) => ({ rgb: [r * SKIN_MID, g * SKIN_MID, b * SKIN_MID], dye: 0, skin: 1 });

/** How bright the player's colour is at its plainest: above it is room for light edges. */
const MAIN = 0.88;

export const COLOURS = {
  main: dyed(MAIN), mainHi: dyed(1), mainSoft: dyed(0.76, 0.75, 0.77), mainMid: dyed(0.6, 0.58, 0.63), mainLo: dyed(0.3, 0.28, 0.35), mainLine: dyed(0.13, 0.12, 0.17),
  mainLeg: dyed(0.5, 0.49, 0.54), mainLegLo: dyed(0.36, 0.35, 0.4),
  // Suede takes a colour only in part, so that a red coat with white fleece is a coat out of a shop and not one for Christmas.
  suede: { rgb: [0.44, 0.33, 0.23], dye: 0.7, skin: 0 }, suedeMid: { rgb: [0.29, 0.215, 0.15], dye: 0.7, skin: 0 },
  own: dyed(MAIN), ownMid: dyed(0.6, 0.58, 0.63), ownLo: dyed(0.3, 0.28, 0.35), ownHi: dyed(1),
  skin: skinned(1), skinHi: skinned(1.16, 1.14, 1.12), skinLo: skinned(0.62, 0.52, 0.52), skinLid: skinned(0.8, 0.7, 0.7), skinMid: skinned(0.86, 0.79, 0.78),
  nose: skinned(1.08, 0.86, 0.82), blush: skinned(1.1, 0.8, 0.76), lip: skinned(0.92, 0.56, 0.56), palm: skinned(1.12, 0.98, 0.94), nail: skinned(1.3, 1.16, 1.14), shaved: skinned(0.62, 0.6, 0.62), stubble: skinned(0.74, 0.72, 0.74),
};

const PLAIN = {
  ink: '#15131d', white: '#f7f3ea', cream: '#eee2cb', creamLo: '#c4b08c', print: '#f7f3ea', lining: '#2a2433',
  slate: '#5d6182', slateMid: '#50547a', slateLo: '#3c3f60', boot: '#2f2a36', bootHi: '#544f60', sole: '#8a694c', rubber: '#d9cfc0',
  flash: '#e9f0f0', flashEdge: '#dfe96a',
  charcoal: '#3a3646', leather: '#3a2a28', leatherHi: '#6b4a38', tan: '#c08a50', tanLo: '#8a5c34',
  brass: '#e0a92c', brassHi: '#ffdc74', silver: '#d9dfe8', silverLo: '#8d96a8', pearl: '#f7f1e6',
  navy: '#414978', navyMid: '#363d68', navyLo: '#262b4c', navyHi: '#545d92',
  tweed: '#a89175', tweedLo: '#6f5c4c', tweedLine: '#54443c',
  helmet: '#f5f0e4', helmetLo: '#c9c3b8', canvas: '#efe4c4', steel: '#b4c0d0', steelLo: '#76829a', steelHi: '#eef3f9',
  knit: '#2d2a38', knitHi: '#4a4659', knitLo: '#201d28', down: '#33303f', downHi: '#514d63', jog: '#373546', jogHi: '#484559', jogLo: '#272533', marl: '#9b98a5', marlLo: '#716e7d', marlHi: '#bfbcc7',
  shoe: '#e9e4da', shoeHi: '#fbf8f0', shoeLo: '#8f8c9c', bubble: '#f7f2e8', bubbleLo: '#cfc7bb', visor: '#46546f', visorHi: '#a9c9e2', pelt: '#8d8592', peltHi: '#ddd3d4', peltLo: '#5a5361',
  roller: '#ff94bd', rollerLo: '#d0578c', net: '#c9b7c4', slipper: '#e07fa3', slipperHi: '#f9b3c9', bird: '#8d97b0', birdLo: '#636c88', birdHi: '#bcc5d6', gleam: '#4aa389', plum: '#8a5aa4', beak: '#4c4753', beakHi: '#77707f', iris: '#ff9124', bread: '#f3d58a',
  mouth: '#4a0f1c', tongue: '#e0687a', tooth: '#fbf6ea', eye: '#fbfaf6', pupil: '#17141f', lash: '#1b1722',
};
for (const [name, s] of Object.entries(PLAIN)) COLOURS[name] = fixed(s);

const made = new Map();
/** A colour by name, as '#rrggbb', or given outright: { main: [r, g, b] }, { skin: [r, g, b] }, factors of the plain one. */
export function colour(c) {
  if (typeof c !== 'string') return c.rgb ? c : c.skin ? skinned(...c.skin) : dyed(...c.main.map((v) => v * MAIN));
  if (COLOURS[c]) return COLOURS[c];
  if (c[0] !== '#') throw new Error(`No colour called ${c}`);
  if (!made.has(c)) made.set(c, fixed(c));
  return made.get(c);
}

/** For the drawings: a colour between two others, or a darker one. */
export const between = (a, b, t) => { const [p, q] = [colour(a), colour(b)]; const m = (x, y) => x + (y - x) * t; return { rgb: p.rgb.map((v, k) => m(v, q.rgb[k])), dye: m(p.dye, q.dye), skin: m(p.skin, q.skin) }; };
export const darker = (a, k) => { const c = colour(a); return { ...c, rgb: c.rgb.map((v) => v * k) }; };
