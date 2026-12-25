// Who wears what: the eighteen looks of `HATS`, as body, face and clothes. `clothes(body)` gives the pieces of CONTRACT "Clothes".
import { measures, over } from './fit.mjs';
import { smooth, trim, underJacket } from './cut.mjs';
import { puffer } from './puffer.mjs';
import { trousers } from './trousers.mjs';
import { bangles, coat, scarf } from './coat.mjs';
import { gown, wrap } from './gown.mjs';
import { beard, combed, earrings, fade, kufi, turban } from './head.mjs';
import { hijab } from './hood.mjs';
import { trainers } from './shoes.mjs';

const MAN = 'universal-male-young-averagemuscle-averageweight', FIT = 'universal-male-young-maxmuscle-averageweight', WOMAN = 'universal-female-young-averagemuscle-averageweight';
const GREY = [0.2, 0.205, 0.22];
const EYES = ['eyes_high-poly', 'eyelashes_eyelashes01'];

/** A garment and what is worn over it. */
const on = (m, inner, ...outer) => { const all = [...inner]; for (const f of outer) { m = over(m, all.slice(all.done || 0)); all.done = all.length; all.push(...f(m)); } return all; };

/** Takes away what is out of sight: `rules` = { part of a name: covered(x, y, z) }. */
const sparse = (pieces, rules) => pieces.map((p) => { const k = Object.keys(rules).find((q) => p.name.startsWith(q) && !p.name.includes('sleeve')); return k ? trim(p, rules[k]) : p; });

/** mix: shapes of the source for body and face. skin: texture and its shade. items: hair, eyes, brows of the source. */
export const LOOKS = {
  turban: {
    mix: { 'caucasian-male-young': 0.62, 'african-male-young': 0.18, 'asian-male-young': 0.2, [MAN]: 0.7, [FIT]: 0.3, 'nose/nose-hump-incr': 0.3, 'nose/nose-scale-vert-incr': 0.2, 'chin/chin-width-incr': 0.3, 'expression/units/caucasian/mouth-corner-puller': 0.2, 'cheek/l-cheek-bones-incr': 0.3 },
    skin: { skin_young_caucasian_male: 0.5, skin_young_african_male: 0.5 }, items: [...EYES, 'eyebrows_eyebrow001'], eyes: 'eyes_darkbrown',
    clothes: (b, m) => [turban(b), ...beard(b, { long: 0.045, thick: 0.015 }), ...on(m, trousers(b, { m, color: GREY }), (o) => puffer(b, { m: o, neck: 1.522 })), ...bangles(b, { m, count: 1, sides: 'right', color: [0.72, 0.73, 0.75], thick: 0.004 }), ...trainers(b)],
  },
  kurta: {
    mix: { 'caucasian-male-young': 0.5, 'african-male-young': 0.25, 'asian-male-young': 0.25, [MAN]: 1, 'head/head-oval': 0.4, 'chin/chin-prominent-incr': 0.3, 'nose/nose-width1-incr': 0.2, 'expression/units/caucasian/mouth-corner-puller': 0.35, 'eyebrows/eyebrows-angle-down': 0.4, 'cheek/l-cheek-volume-decr': 0.4 },
    skin: { skin_young_caucasian_male2: 0.45, skin_young_african_male: 0.55 }, items: [...EYES, 'eyebrows_eyebrow001'], eyes: 'eyes_darkbrown',
    clothes: (b, m) => [...fade(b, { top: 0.016, curl: 0.6 }), ...on(m, trousers(b, { m, color: [0.72, 0.69, 0.62], cuff: false, wide: 1.02, long: 1.04, ease: 0.007, hem: 0.075, patch: false }), (o) => gown(b, { m: o, hem: 0.5, under: 0.002 }), (o) => puffer(b, { m: o, sleeves: false, open: 0.05, under: 0.002, fat: 0.016, hem: 0.95, tinted: 'none', tone: [0.05, 0.052, 0.058], neck: 1.53, part: 0.55 })), ...trainers(b, { panel: [0.7, 0.71, 0.73] })],
    trim: { kurta: underJacket(0.95, 0.15), trousers: (x, y) => y > 0.86 },
  },
  thobe: {
    mix: { 'caucasian-male-young': 0.6, 'african-male-young': 0.32, 'asian-male-young': 0.08, [MAN]: 1, 'head/head-rectangular': 0.4, 'nose/nose-hump-incr': 0.25, 'chin/chin-width-incr': 0.3, 'expression/units/caucasian/mouth-corner-puller': 0.2 },
    skin: { skin_young_caucasian_male: 0.75, skin_young_african_male: 0.25 }, items: [...EYES, 'eyebrows_eyebrow001'], eyes: 'eyes_darkbrown',
    clothes: (b, m) => [kufi(b), ...fade(b, { top: 0 }), ...beard(b, { long: 0.004, thick: 0.006, cheek: 0.3, ragged: 0.15, color: [0.1, 0.078, 0.062] }), ...on(m, trousers(b, { m, color: [0.75, 0.75, 0.72], cuff: false, wide: 1.02, long: 1.02, ease: 0.006, patch: false }), (o) => gown(b, { m: o, style: 'thobe', color: [0.8, 0.8, 0.77], hem: 0.17, slit: null, sleeves: false, flare: 0.025, under: 0.002, wide: 1.1, seed: 9 }), (o) => puffer(b, { m: o, open: 0.075, under: 0.002 })), ...trainers(b, { upper: [0.1, 0.1, 0.11], panel: [0.2, 0.2, 0.22], lace: [0.85, 0.85, 0.85] })],
    trim: { thobe: underJacket(0.915, 0.16), trousers: (x, y) => y > 0.36 },
  },
  hijab: {
    mix: { 'african-female-young': 0.62, 'caucasian-female-young': 0.38, [WOMAN]: 0.8, 'universal-female-young-maxmuscle-averageweight': 0.2, 'head/head-oval': 0.6, 'nose/nose-width2-decr': 0.5, 'nose/nose-scale-vert-incr': 0.2, 'cheek/l-cheek-bones-incr': 0.5, 'eyes/l-eye-scale-incr': 0.1, 'expression/units/african/mouth-corner-puller': 0.4 },
    skin: { skin_young_african_female: 1 }, items: [...EYES, 'eyebrows_eyebrow008'], eyes: 'eyes_darkbrown',
    clothes: (b, m) => [hijab(b), ...on(m, trousers(b, { m, color: [0.1, 0.1, 0.112], cuff: false, wide: 1.18, long: 1.06, ease: 0.02, stripes: [0.88, 0.87, 0.84], gloss: 0.4, patch: false }), (o) => puffer(b, { m: o, tinted: 'none', tone: [0.72, 0.68, 0.61], dark: [0.72, 0.68, 0.61], under: 0.005, hem: 0.84, neck: 1.535 })), ...trainers(b)],
  },
  auntie: {
    mix: { 'caucasian-female-young': 0.36, 'caucasian-female-old': 0.36, 'african-female-old': 0.13, 'asian-female-old': 0.15, 'universal-female-old-averagemuscle-maxweight': 0.45, [WOMAN]: 0.55, 'head/head-round': 0.4, 'nose/nose-width2-incr': 0.2, 'expression/units/caucasian/mouth-corner-puller': 0.3, 'eyebrows/eyebrows-angle-down': 0.1 },
    skin: { skin_middleage_caucasian_female: 0.5, skin_middleage_african_female: 0.5 }, items: [...EYES, 'eyebrows_eyebrow008'], eyes: 'eyes_darkbrown',
    clothes: (b, m) => [...combed(b, { grey: 0.32 }), ...earrings(b, { size: 0.009, thick: 0.0022 }), ...on(m, trousers(b, { m, color: [0.78, 0.74, 0.66], cuff: false, wide: 1.12, long: 1.04, ease: 0.014, patch: false }), (o) => gown(b, { m: o, style: 'kameez', hem: 0.47, slit: 0.82, under: 0.002, sleeves: false, neck: 0 }), (o) => coat(b, { m: o, style: 'cardigan', open: 0.045, vee: 1.2, color: [0.33, 0.1, 0.17], second: [0.75, 0.62, 0.36] }), (o) => puffer(b, { m: o, sleeves: false, open: 0.085, under: 0.001, fat: 0.013, hem: 0.96, tinted: 'none', tone: [0.1, 0.12, 0.17], dark: [0.1, 0.12, 0.17], neck: 1.52, part: 0.62 })), ...bangles(b, { m }), ...trainers(b, { panel: [0.7, 0.66, 0.7] })],
    trim: { kameez: underJacket(0.96, 0.15), cardigan: underJacket(0.96, 0.17), trousers: (x, y) => y > 0.78 || (y > 0.54 && Math.abs(x) < 0.16) },
  },
  adeer: {
    mix: { 'african-male-old': 0.55, 'caucasian-male-old': 0.35, 'african-male-young': 0.1, 'universal-male-old-averagemuscle-minweight': 0.6, 'universal-male-old-averagemuscle-averageweight': 0.4, 'head/head-oval': 0.6, 'nose/nose-width2-decr': 0.4, 'cheek/l-cheek-bones-incr': 0.5, 'cheek/l-cheek-volume-decr': 0.4, 'expression/units/african/mouth-corner-puller': 0.35 },
    skin: { skin_old_african_male: 1 }, items: [...EYES, 'eyebrows_eyebrow002'], eyes: 'eyes_darkbrown',
    clothes: (b, m) => [kufi(b, { kind: 'embroidered' }), ...fade(b, { top: 0, color: [0.42, 0.41, 0.4], high: 0.7 }), ...beard(b, { long: 0.03, thick: 0.011, cheek: 0.3, color: [0.36, 0.17, 0.085], tip: [0.6, 0.36, 0.21] }), ...on(m, wrap(b, { m }), (o) => gown(b, { m: o, style: 'thobe', color: [0.82, 0.82, 0.8], hem: 0.93, slit: null, sleeves: false, flare: 0, under: 0.0, wide: 1.02 }), (o) => coat(b, { m: o, style: 'suit', open: 0.004, vee: 1.16, color: [0.27, 0.225, 0.18] }), (o) => scarf(b, { m: o })), ...trainers(b, { upper: [0.82, 0.82, 0.8], sock: [0.86, 0.85, 0.82] })],
    trim: { thobe: (x, y, z) => y < 1.03 || underJacket(0.7, 0.13)(x, y, z) },
  },
};
export function clothes(key, body) { const l = LOOKS[key]; return sparse(l.clothes(body, smooth(measures(body))), l.trim || {}); }
