// Everything worn on top, by the keys of shared/wear.js, from the collar to the hem. What is dyed is drawn in the shades of
// `main`: the page gives it the colour that somebody chose. What a hood that is up or down needs is said with `only`.
// How each piece is really worn stands in docs/CLOTHES.md.
import { Form } from './cloth.mjs';
import { STOUT, TOP, collar, puffer, ribs, side, sleeves, top, trackTop, zip, zipOn } from './coats.mjs';
import { armStrip, chain, fleece, hoodDown, lapels, openCollar, pocket, reflective, scarf, tee, wool } from './extras.mjs';
import { grown } from './face.mjs';
import { COMMON, only } from './folk.mjs';
import { GOWN, KURTA, WAIST, gown, hanging, slits } from './gowns.mjs';
import { forearm } from './hands.mjs';
import { cords, hood, parka } from './hoods.mjs';
import { SLEEVE, armBand, armLine, folds, onSleeve, sleeve, smooth } from './limbs.mjs';
import { label, letters, limbZag, norf, teeth } from './marks.mjs';
import { border, flowers, astride } from './patterns.mjs';

export const GOLD = '#e3bd66';
/** The hoodie under a jacket: charcoal, whatever the jacket is. */
const UNDER = { color: 'jog', to: 'jogHi', edge: 'jogHi', inner: 'jogLo', seam: 'jogLo', string: 'marlHi' };
/** Longer than TOP reaches: rings for the skirt of a coat, then those of the trunk, `d` metres wider. */
const coat = (low, d = 0, form = TOP) => new Form([...low, ...form.rings.slice(low.at(-1)[0] >= 0.84 ? 1 : 0).map(([y, w, f, b, n]) => { const k = y < 1.4 ? d : y < 1.47 ? d * 0.6 : d * 0.2; return [y, w + k, f + k, b + k, n]; })]);

/** Somebody's hood, up. */
const up = (c, m, o) => only(c, 'hood=up', () => c.on('head', () => grown(c, () => hood(c, COMMON.S, { room: 0.014 * m.hat, ...o }))));
/** The same hood, down: it lies on the back, and its two edges cross at the throat. out: metres further back, over something thick. */
function down(c, { low = 'mainMid', to = 'main', lining = 'mainLo', y1 = 1.503, lift = 0.024, gap = 0.3, dip = 0.03, out = 0, string = null } = {}) {
  only(c, 'hood=down', () => {
    c.group([0, 0, -out], null, () => hoodDown(c, low, to));
    collar(c, low, { to, y0: 1.438, y1, lift, gap, flare: 0.008, lining, dip });
    if (string) c.on('trunk', () => { for (const s of [-1, 1]) c.sweep([[s * 0.046, 1.468, 0.1, 0.0062], [s * 0.054, 1.42, 0.143, 0.0062], [s * 0.052, 1.36, 0.163, 0.0062], [s * 0.052, 1.345, 0.166, 0.0098], [s * 0.052, 1.326, 0.167, 0.006]], string, { seg: 4, name: 'cord', care: 9, until: 1, fine: 0.5 }); });
  });
}

/** TWO BOB: one thick stripe and one thin, down the arms. */
const stripes = (c, color = 'print') => c.both((s) => c.on(side(s, 'arm'), () => { for (const [a, w] of [[-0.17, 0.022], [0.24, 0.0085]]) armLine(c, -Math.PI / 2 + a, w, 0.945, 1.52, color); }));

/** Velour has a nap: it lies this way here and that way there. */
export const nap = (p) => { const k = Math.sin(p.u * 34 + 2.6 * Math.sin(p.v * 19)) * Math.sin(p.v * 41 + 2.2 * Math.sin(p.u * 23)); return k > 0 ? ['mainHi', 0.55 * k] : ['mainMid', -0.6 * k]; };
/** Little stones: no two throw the light back alike. */
export const stones = (p) => { const [i, j] = [Math.floor(p.x * 210), Math.floor(p.y * 210)]; const r = Math.abs(Math.sin(i * 127.1 + j * 311.7) * 43758.5) % 1; return r > 0.55 ? 'white' : r > 0.25 ? 'silver' : 'silverLo'; };

/** A jacket that hangs open over something light: the strip in the middle, and an edge down each side. wide(y): half the opening. */
function openOver(c, F, hem, wide, { color = 'white', edge = 'mainLo', to = 'mainMid', neck = 1.42, bone = 'trunk' } = {}) {
  c.on(bone, () => {
    const ys = [hem + 0.012, 1.0, 1.12, 1.25, 1.36, 1.455].filter((y) => y > hem);
    c.patch(F, ys.map((y) => [-wide(y), y, wide(y), y]), color, { lift: 0.004, across: 4, name: 'tee' });
    c.patch(F, [[-0.03, neck - 0.005, 0.03, neck - 0.005], [-0.05, neck + 0.012, 0.05, neck + 0.012], [-0.062, neck + 0.035, 0.062, neck + 0.035], [-0.064, 1.474, 0.064, 1.474]], 'skinLo', { lift: 0.007, across: 4 });
    c.sweep(Array.from({ length: 9 }, (_, i) => { const u = i / 4 - 1; const x = u * 0.066; const y = neck - 0.008 + 0.05 * Math.abs(u) ** 2.4; return [...F.point(F.angle(x, y), y, 0.004), 0.0075, 0.005]; }), color === 'white' ? 'cream' : color, { seg: 4, until: 0, name: 'neckline', fine: 0.6 });
    for (const s of [-1, 1]) c.sweep([hem + 0.002, 1.0, 1.12, 1.25, 1.36, 1.44].filter((y, i) => !i || y > hem + 0.02).map((y) => [...F.point(F.angle(s * (wide(y) + 0.006), y), y, 0.004), 0.013, 0.0085]), edge, { to, seg: 6, face: [0, 0, 1], name: 'edge', fine: 0.8, paint: ({ x }) => (Math.abs(x) < wide(1.2) + 0.002 ? 'silver' : null) });
  });
}

/** Fur along the edge of a hood that lies on the back. */
function furDown(c, out = 0) {
  const at = (x, y, z, r) => [x, y, z - out, r, r * 0.86];
  c.on('trunk', () => {
    const half = [at(0, 1.452, -0.214, 0.036), at(0.062, 1.463, -0.204, 0.036), at(0.116, 1.488, -0.168, 0.035), at(0.137, 1.502, -0.108, 0.033), at(0.128, 1.497, -0.045, 0.031), at(0.104, 1.476, 0.022, 0.027), at(0.076, 1.452, 0.076, 0.018)];
    c.sweep([...half.slice(1).reverse().map(([x, ...q]) => [-x, ...q]), ...half], 'peltLo', { to: 'pelt', steps: 2, seg: 7, face: [0, 1, 0], name: 'fur', fine: 0.8, care: 1.4, fold: (p) => 0.007 * Math.sin(p.v * 120 + 2 * Math.sin(p.u * 60)) * Math.sin(p.u * 95 + p.v * 30), paint: (p) => ['peltHi', 0.45 * smooth(0.25, 1, Math.sin(p.v * 150 + 3 * Math.sin(p.u * 70)))] });
  });
}

const RAIN = folds([1.02, 0.0034, 1.0, 0.4, 0.05], [1.18, 0.0022, 0.8, -0.6, 0.07]);
/** A shell against wind and rain: smooth, a flap over the zip, straps at the wrists, printed on like the hem. shoulder: colour of the yoke, or null. */
function storm(c, F, hem, { shoulder = null, seam = 'mainLine' } = {}) {
  const yoke = (y) => (shoulder && y > 1.352 ? shoulder : null);
  c.on('skirt', () => {
    top(c, 'main', { form: F, hem, hold: hem + 0.008, low: 'mainMid', fold: RAIN, seg: 20, gloss: 0.18, paint: ({ x, y, z }) => (yoke(y - 0.045 * Math.max(0, 1 - Math.abs(x) / 0.17) * (z > 0 ? 1 : 0.4)) || (Math.abs(y - 1.075) < 0.0035 ? [seam, 0.7] : null)) });
    c.band(F, hem - 0.004, hem + 0.024, 0.004, 'mainLo', { seg: 18, flat: true });
    c.patch(F, [[-0.018, hem + 0.012, 0.024, hem + 0.012], [-0.018, 1.0, 0.024, 1.0], [-0.018, 1.2, 0.024, 1.2], [-0.018, 1.44, 0.024, 1.44]], 'mainMid', { to: 'main', lift: 0.007, thick: 0.01, across: 1, name: 'flap', fine: 0.7, gloss: 0.18 });
  });
  sleeves(c, 'main', { cuff: null, form: SLEEVE.wider(0.006), gloss: 0.18, paint: ({ y }) => (shoulder && y > 1.33 ? shoulder : null), fold: folds([1.14, 0.0036, 1.0, 0.9, 0.05], [0.99, 0.0026, 1.2, 0.3, 0.035]) });
  c.both((s) => c.on(side(s, 'arm'), () => armBand(c, 0.916, 0.945, 0.014, shoulder || 'mainLo', { flat: true })));
}

/** A gown from the waist up, or down to the knee over trousers. */
const placket = (c, F, y0, { color = 'main', line = GOLD } = {}) => c.on('skirt', () => c.patch(F, [[-0.021, y0, 0.021, y0], [-0.021, 1.3, 0.021, 1.3], [-0.021, 1.47, 0.021, 1.47]], color, { lift: 0.005, thick: 0.006, across: 2, fine: 2.4, name: 'placket', paint: ({ x, y }) => (Math.abs(x) < 0.0036 ? 'mainLo' : line ? border(line, y, (Math.abs(x) - 0.004) / 0.015, 0.022) : null) }));

export const TOPS = {
  // Plain, soft, both hands in the pocket.
  hoodie(c, m) {
    sleeves(c, 'main', { cuff: 'mainMid' });
    const F = trackTop(c, { zipper: null, rib: 'mainMid', pockets: null });
    c.on('trunk', () => {
      c.patch(F, [[-0.128, 0.977, 0.128, 0.977], [-0.128, 1.035, 0.128, 1.035], [-0.076, 1.135, 0.076, 1.135]], 'mainMid', { to: 'main', lift: 0.0095, thick: 0.011, across: 5, care: 3, name: 'pocket' });
      for (const s of [-1, 1]) c.stroke(F, [[s * 0.126, 1.037], [s * 0.077, 1.13]], 0.007, 'mainLine', { lift: 0.0125 });
    });
    down(c, { string: 'cream' });
    up(c, m);
  },

  // Short and boxy, seven rolls of down, black shoulders. The hood that goes up is that of the hoodie under it.
  puffer(c, m) {
    const F = puffer(c, { yoke: 'down', yokeHi: 'downHi' });
    norf(c, F, 0.098, 1.384, 0.021);
    norf(c, F, 0, 1.384, 0.032, { back: true });
    only(c, 'hood=up', () => {
      c.on('trunk', () => c.band(TOP, 0.884, 0.925, 0.006, 'jog', { to: 'jogHi', seg: 18, sink: 0.016, name: 'hem', fold: ribs, fine: 0.6 }));
      c.both((s) => c.on(side(s, 'arm'), () => armBand(c, 0.876, 0.902, -0.008, 'jog', { to: 'jogHi', sink: 0.016, name: 'cuff', fold: ribs, fine: 0.6 })));
    });
    up(c, m, { ...UNDER, out: true });
  },

  // Half zipped over a grey hoodie, whose hood hangs out.
  gilet(c) {
    sleeves(c, 'marl', { low: 'marlLo', cuff: 'marlLo' });
    const F = puffer(c, { arms: false, zipper: 'white', gap: 0.66, collarTop: 1.515, open: (y) => 0.02 + 1.5 * Math.max(0, y - 1.2), lining: 'mainLo' });
    c.on('trunk', () => {
      // Cloth of its own: behind the open zip there would be nothing else.
      c.patch(TOP, [[-0.012, 1.17, 0.012, 1.17], [-0.036, 1.3, 0.036, 1.3], [-0.062, 1.4, 0.062, 1.4], [-0.08, 1.475, 0.08, 1.475]], 'marlLo', { to: 'marl', lift: 0.004, thick: 0.006, across: 5, care: 1.6, name: 'hoodie' });
      c.band(TOP, 0.886, 0.925, 0.006, 'marlLo', { to: 'marl', seg: 18, sink: 0.016, name: 'hem', fold: ribs, fine: 0.6 });
    });
    c.group([0, 0, -0.022], null, () => hoodDown(c));
    collar(c, 'marlLo', { to: 'marlHi', y0: 1.438, y1: 1.5, lift: 0.012, gap: 0.24, flare: 0.004, lining: 'marlLo', dip: 0.034 });
    c.on('trunk', () => { for (const s of [-1, 1]) c.sweep([[s * 0.036, 1.462, 0.11, 0.006], [s * 0.034, 1.4, 0.16, 0.006], [s * 0.028, 1.345, 0.178, 0.0095], [s * 0.028, 1.325, 0.18, 0.006]], 'white', { seg: 4, name: 'cord', until: 1, fine: 0.5 }); });
    norf(c, F, 0.112, 1.384, 0.02);
    norf(c, F, 0, 1.384, 0.032, { back: true });
  },

  // Two layers with foam between them: no wrinkles, taped seams, a hood that keeps its shape.
  tech(c, m) {
    const F = TOP.wider(-0.002);
    const line = 'mainLo';
    sleeves(c, 'main', { cuff: null, fold: null, form: SLEEVE.wider(-0.002) });
    c.both((s) => c.on(side(s, 'arm'), () => {
      armBand(c, 0.893, 0.925, 0.0045, 'mainMid', { name: 'cuff', fine: 0.6, sink: 0.018 });
      armLine(c, -Math.PI / 2 + 0.72, 0.007, 0.94, 1.5, line);
      armLine(c, -Math.PI / 2 - 0.85, 0.007, 0.94, 1.5, line);
    }));
    // The one thing everybody knows it by: a zip up the left arm.
    c.on('armL', () => c.group([0, 0, 0], null, () => { armLine(c, -Math.PI / 2, 0.034, 1.2, 1.335, 'mainMid', { lift: 0.0125 }); armLine(c, -Math.PI / 2, 0.009, 1.205, 1.33, 'ink', { lift: 0.014 }); }, [-1, 1, 1]));
    c.on('trunk', () => {
      top(c, 'main', { form: F, hem: 0.942, tuck: 0.006, low: 'mainMid', fold: null });
      c.band(F, 0.916, 0.962, 0.004, 'mainMid', { seg: 18, sink: 0.018, name: 'hem', fine: 0.6 });
      for (const s of [-1, 1]) {
        c.stroke(F, [[s * 0.066, 1.462], [s * 0.118, 1.39], [s * 0.158, 1.28], [s * 0.168, 1.12], [s * 0.16, 0.965]], 0.0075, line);
        c.stroke(F, [[s * 0.12, 0.985], [s * 0.098, 1.085]], 0.011, 'ink');
      }
      c.stroke(F, [[-0.176, 1.375], [-0.09, 1.345], [0.09, 1.345], [0.176, 1.375]], 0.0075, line, { back: true });
      c.stroke(F, [[0, 1.345], [0, 1.15], [0, 0.965]], 0.0065, line, { back: true });
    });
    label(c, F, 'FLEECED', 0.088, 1.335, 0.0165, { patch: 'mainLo' });
    zip(c, F, 0.93, 1.39, { color: 'ink', tape: 'mainMid', wide: 0.034 });
    only(c, 'hood=down', () => {
      c.on('trunk', () => c.patch(F, [[-0.004, 1.385, 0.004, 1.385], [-0.032, 1.43, 0.032, 1.43], [-0.052, 1.474, 0.052, 1.474]], 'knit', { to: 'knitHi', lift: 0.007, across: 4 }));
    });
    down(c, { y1: 1.522, lift: 0.021, gap: 0.34, dip: 0.05 });
    only(c, 'hood=up', () => { zipOn(c, F, 1.38, 1.455, { color: 'ink', tape: 'mainMid', wide: 0.034 }); collar(c, 'mainMid', { to: 'main', y0: 1.44, y1: 1.548, lift: 0.031, gap: 0.03, flare: 0.012, dip: 0.012 }); });
    up(c, m, { stiff: true, string: null });
  },

  // The set that a whole kind of music was made in.
  tracktop(c, m) {
    sleeves(c);
    stripes(c);
    const F = trackTop(c, { zipper: null });
    label(c, F, 'TWO BOB', 0, 1.292, 0.052, { back: true, patch: 'mainLo', lift: 0.0045, color: 'print', sharp: 2 });
    zip(c, F, 0.929, 1.24, { tape: 'mainLine', wide: 0.017 });
    only(c, 'hood=down', () => {
      tee(c, F, { y0: 1.215, half: 0.098, thick: 0.008 });
      openCollar(c, F, { y0: 1.215, color: 'mainMid', to: 'main', wide: 0.026 });
      c.group([0, -0.012, 0.006], null, () => hoodDown(c, 'mainMid', 'main'));
    });
    only(c, 'hood=up', () => { zipOn(c, F, 1.23, 1.455); collar(c, 'mainMid', { to: 'main', y1: 1.53, lift: 0.027, gap: 0.05, flare: 0.008 }); });
    label(c, F, 'TWO BOB', 0.108, 1.302, 0.0155, { patch: 'mainLo', color: 'print' });
    up(c, m, { string: 'print' });
  },

  // For people who watch others do the running: quilted down to the knee.
  bench(c) {
    const N = new Form([[0.5, 0.228, 0.196, 0.2, 2.5], [0.62, 0.222, 0.188, 0.193, 2.5], [0.74, 0.212, 0.176, 0.182, 2.5], ...TOP.rings]);
    const F = puffer(c, { form: N, hem: 0.55, rows: 8, collarTop: 1.548, fat: 0.031, lining: 'mainLo' });
    norf(c, F, 0.1, 1.384, 0.02);
    letters(c, F, 'NORF', { y: 1.295, size: 0.06, width: 0.0165, gap: 0.24, color: 'print', lift: 0.026 });
    for (const s of [-1, 1]) c.on('skirt', () => c.stroke(F, [[s * 0.148, 0.84], [s * 0.128, 0.97]], 0.012, 'mainLine', { lift: 0.012 }));
  },

  // To the middle of the thigh; fur on the back, or a tunnel of it.
  parka(c, m) {
    const P = new Form([[0.6, 0.226, 0.182, 0.19, 2.6], [0.72, 0.222, 0.177, 0.186, 2.6], [0.84, 0.214, 0.17, 0.18, 2.6], ...TOP.rings.slice(1).map(([y, w, f, b, n]) => { const d = y < 1.4 ? 0.017 : y < 1.47 ? 0.01 : 0.003; return [y, w + d, f + d, b + d, n]; })]);
    gown(c, 'main', { form: P, hem: 0.665, low: 'mainMid', waves: 0.003, lining: 'lining', fold: folds([1.02, 0.004, 1.0, 0.4, 0.05], [0.75, 0.003, 0.7, 0.9, 0.09]), name: 'coat' });
    c.on('skirt', () => {
      c.band(P, 0.66, 0.684, 0.005, 'mainLo', { seg: 20, name: 'hem', fine: 0.5 });
      // The storm flap over the zip, a drawstring in the waist.
      c.patch(P, [[-0.012, 0.69, 0.036, 0.69], [-0.012, 0.9, 0.036, 0.9], [-0.012, 1.15, 0.036, 1.15], [-0.012, 1.44, 0.036, 1.44]], 'mainMid', { to: 'main', lift: 0.006, thick: 0.01, across: 1, name: 'flap', fine: 0.7 });
      c.grid([1.052, 1.066].map((y) => Array.from({ length: 24 }, (_, i) => P.point((i / 24) * Math.PI * 2, y, 0.008)).flat()), 'mainLo', { closed: true, flat: true });
      for (const y of [0.78, 0.96, 1.15, 1.29, 1.41]) c.button(P, 0.012, y, 0.011, 'silver', { lift: 0.007, until: 0, fine: 0.8 });
      c.stroke(P, [[-0.19, 1.372], [0, 1.35], [0.19, 1.372]], 0.009, 'mainLo', { back: true });
      c.stroke(P, [[0, 0.7], [0, 1.0], [0, 1.35]], 0.007, 'mainLo', { back: true });
    });
    for (const s of [-1, 1]) {
      pocket(c, P, s > 0 ? 0.066 : -0.178, s > 0 ? 0.178 : -0.066, 0.87, 0.985, { bone: 'skirt', button: 'silver' });
      pocket(c, P, s > 0 ? 0.07 : -0.15, s > 0 ? 0.15 : -0.07, 1.25, 1.325, { deep: 0.026, lift: 0.009, button: 'silver' });
    }
    label(c, P, 'PARKY', -0.11, 1.352, 0.0165, { lift: 0.009 });
    label(c, P, 'PARKY', 0, 1.4, 0.024, { back: true });
    sleeves(c, 'main', { cuff: 'down', form: SLEEVE.wider(0.009), deep: 0.05 });
    collar(c, 'mainMid', { to: 'main', y0: 1.44, y1: 1.5, lift: 0.036, gap: 0.4, flare: 0.006 });
    only(c, 'hood=down', () => { c.group([0, 0.006, -0.018], null, () => hoodDown(c, 'mainMid', 'main')); furDown(c, 0.016); });
    only(c, 'hood=up', () => c.on('head', () => grown(c, () => parka(c, COMMON.S, 0.01 * m.hat))));
  },

  // Black shoulders, a flap over the zip, a hood with a stiff peak.
  storm(c, m) {
    const F = coat([[0.84, 0.206, 0.165, 0.172, 2.5]], 0.013);
    storm(c, F, 0.862, { shoulder: 'down' });
    c.on('trunk', () => { for (const s of [-1, 1]) { c.stroke(F, [[s * 0.075, 1.18], [s * 0.112, 1.31]], 0.017, 'down', { lift: 0.007 }); c.stroke(F, [[s * 0.075, 1.18], [s * 0.112, 1.31]], 0.006, 'silver', { lift: 0.009, gloss: 0.6 }); } });
    label(c, F, 'BRACING', 0.106, 1.375, 0.0165, { patch: 'down' });
    label(c, F, 'BRACING', 0, 1.392, 0.026, { back: true, patch: 'down' });
    collar(c, 'mainMid', { to: 'main', y0: 1.44, y1: 1.54, lift: 0.031, gap: 0.05, flare: 0.012, dip: 0.012, lining: 'down', gloss: 0.18 });
    only(c, 'hood=down', () => c.group([0, 0.004, -0.02], null, () => hoodDown(c, 'mainMid', 'main')));
    up(c, m, { stiff: true, string: null, peak: 0.055, edge: 'down', gloss: 0.18, inner: 'down' });
  },

  // Riding jacket with padded shoulders and elbows, strips that shine.
  rider(c) {
    c.both((s) => c.on(side(s, 'arm'), () => {
      c.orb([-0.226, 1.402, 0], [0.091, 0.085, 0.094], 'down', { to: 'downHi', seg: 12, lat: [-0.3, 1], name: 'pad', gloss: 0.4, care: 3, paint: ({ x, z }) => (Math.abs(x) > 0.205 && Math.abs(Math.abs(z) - 0.03) < 0.005 ? 'jogLo' : null) });
      armStrip(c, 1.256, 0.02);
      armStrip(c, 1.02, 0.016);
    }));
    const elbow = ({ x, y, z }) => (Math.hypot((Math.abs(x) - 0.245) / 0.05, (y - 1.14) / 0.062) < 1 && z < 0 ? (Math.abs(y - 1.14) < 0.004 ? 'jogLo' : 'down') : null);
    sleeves(c, 'main', { cuff: 'down', deep: 0.05, form: SLEEVE.wider(0.003), paint: elbow });
    const F = trackTop(c, { rib: 'down', zipper: null });
    collar(c, 'down', { to: 'downHi', y0: 1.44, y1: 1.512, lift: 0.024, gap: 0.4, flare: 0.004 });
    // A slanting zip.
    const slant = [[-0.012, 0.95], [-0.01, 1.1], [0.006, 1.25], [0.054, 1.43]];
    c.stroke(F, slant, 0.02, 'mainLine', { bone: 'trunk' });
    c.stroke(F, slant, 0.008, 'silver', { lift: 0.009, bone: 'trunk', gloss: 0.6 });
    c.patch(F, [[-0.15, 1.345, 0.15, 1.345], [-0.172, 1.41, 0.172, 1.41], [-0.13, 1.45, 0.13, 1.45]], 'down', { back: true, across: 6, bone: 'trunk', lift: 0.007 });
    reflective(c, F, 1.205, 0.021);
    for (const s of [-1, 1]) {
      c.stroke(F, [[s * 0.15, 1.23], [s * 0.012, 1.315]], 0.034, 'flashEdge', { back: true, lift: 0.009, bone: 'trunk', gloss: 0.7 });
      c.stroke(F, [[s * 0.15, 1.23], [s * 0.012, 1.315]], 0.017, 'flash', { back: true, lift: 0.011, bone: 'trunk', gloss: 0.7 });
    }
    label(c, F, 'ORGAN DONER', 0, 1.397, 0.028, { back: true, patch: 'down', color: 'cream', sharp: 2.4 });
  },

  // Chin to shin, with a wet shine.
  deposit(c) {
    const D = new Form([[0.24, 0.236, 0.206, 0.212, 2.5], [0.42, 0.23, 0.198, 0.205, 2.5], [0.62, 0.222, 0.188, 0.194, 2.5], [0.76, 0.212, 0.174, 0.18, 2.5], ...TOP.rings]);
    const F = puffer(c, { form: D, hem: 0.29, rows: 9, collarTop: 1.572, fat: 0.036, gloss: 0.78, lining: 'mainLo', gap: 0.22 });
    norf(c, F, 0.1, 1.384, 0.019);
    norf(c, F, 0, 1.385, 0.026, { back: true });
  },

  // Short, zipped to the heart, over a white vest; the name across the back in little stones.
  velour(c) {
    c.on('trunk', () => top(c, 'white', { form: TOP.wider(-0.007), hem: 0.93, high: 1.1, low: 'cream', fine: 0.6, name: 'vest' }));
    sleeves(c, 'main', { cuff: 'mainMid', form: SLEEVE.wider(-0.003), paint: nap, deep: 0.05 });
    const F = trackTop(c, { hem: 0.985, zipTop: 1.3, rib: 'mainMid', paint: nap, pockets: null });
    tee(c, F, { y0: 1.275, half: 0.084 });
    openCollar(c, F, { y0: 1.275, color: 'mainMid', to: 'main', wide: 0.024 });
    hoodDown(c, 'mainMid', 'main');
    c.on('trunk', () => { for (const s of [-1, 1]) c.patch(F, [[s * 0.062, 1.05, s * 0.14, 1.05], [s * 0.066, 1.125, s * 0.128, 1.125]], 'mainMid', { to: 'main', lift: 0.008, across: 2, name: 'pocket', paint: nap }); });
    label(c, F, 'CUSHTY', 0, 1.268, 0.062, { back: true, patch: 'mainSoft', lift: 0.0045, color: 'silver', sharp: 2, paint: stones, gloss: 0.95 });
  },

  // Rustling panels in zigzags of its own colour, white and dark.
  shell(c) {
    sleeves(c, 'main', { cuff: 'navyLo', form: SLEEVE.wider(0.008), gloss: 0.42 });
    const F = trackTop(c, { form: TOP.wider(0.005), rib: 'navyLo', zipper: 'white', gloss: 0.42 });
    collar(c, 'navyLo', { to: 'navy', y0: 1.44, y1: 1.516, lift: 0.024, gap: 0.42, flare: 0.008, gloss: 0.3 });
    for (const back of [false, true]) {
      teeth(c, F, 1.318, 0.03, 3, 0.178, 0.052, 'print', { back });
      teeth(c, F, 1.285, 0.03, 3, 0.178, 0.022, 'navyLo', { back, lift: 0.011 });
      teeth(c, F, 1.19, 0.026, 3, 0.162, 0.016, 'mainLo', { back });
    }
    c.stroke(F, [[0, 0.98], [0, 1.2], [0, 1.45]], 0.009, 'white', { lift: 0.014, bone: 'trunk' });
    c.both((s) => c.on(side(s, 'arm'), () => {
      const at = (a, y, l) => onSleeve(SLEEVE.wider(0.008), y, a, l);
      limbZag(c, at, 1.27, 0.036, 'print', 0.014);
      limbZag(c, at, 1.243, 0.015, 'navyLo', 0.016);
    }));
  },

  // A big collar out flat over a white tee.
  retro(c) {
    sleeves(c, 'main', { cuff: 'navyLo' });
    stripes(c);
    const F = trackTop(c, { rib: 'navyLo', zipTop: 1.27 });
    tee(c, F, { y0: 1.25, half: 0.09 });
    openCollar(c, F, { y0: 1.25, color: 'navyLo', to: 'navy', wide: 0.024 });
    c.on('trunk', () => { for (const s of [-1, 1]) c.patch(F, [[s * 0.052, 1.372, s * 0.128, 1.352], [s * 0.05, 1.41, s * 0.146, 1.402], [s * 0.066, 1.452, s * 0.13, 1.452]], 'navyLo', { to: 'navy', lift: 0.016, thick: 0.012, across: 3, name: 'collar', fine: 0.8, paint: ({ v }) => (v < 0.011 && v > 0.005 ? 'print' : null) }); });
    for (const [y, w] of [[1.352, 0.02], [1.322, 0.008]]) c.stroke(F, [[-0.172, y], [0, y - 0.027], [0.172, y]], w, 'print', { back: true, bone: 'trunk' });
    for (const [y, w] of [[1.215, 0.02], [1.185, 0.008]]) for (const s of [-1, 1]) c.stroke(F, [[s * 0.018, y], [s * 0.172, y]], w, 'print', { bone: 'trunk' });
  },

  // Short sleeves, all buttons open, the collar standing.
  polo(c) {
    const F = TOP.wider(-0.002);
    c.on('trunk', () => {
      top(c, 'main', { form: F, hem: 0.93, low: 'mainMid', gloss: 0 });
      c.patch(F, [[-0.018, 1.29, 0.018, 1.29], [-0.02, 1.37, 0.02, 1.37], [-0.024, 1.44, 0.024, 1.44]], 'mainMid', { lift: 0.0055, thick: 0.006, across: 2, name: 'placket', fine: 1.2 });
      c.patch(F, [[-0.003, 1.32, 0.003, 1.32], [-0.018, 1.375, 0.018, 1.375], [-0.044, 1.44, 0.044, 1.44], [-0.056, 1.474, 0.056, 1.474]], 'skinLo', { lift: 0.0085, across: 4 });
      for (const [x, y] of [[0.0105, 1.302], [0.024, 1.352]]) c.button(F, x, y, 0.0062, 'pearl', { lift: 0.01, until: 0, rim: false, fine: 0.8 });
    });
    c.both((s) => c.on(side(s, 'arm'), () => {
      forearm(c, 1.222);
      sleeve(c, 'mainMid', { to: 'main', y0: 1.214, tuck: 0.012, form: SLEEVE.wider(-0.001), name: 'sleeve', fold: folds([1.32, 0.003, 0.9, -0.8, 0.05]), rows: [1.26, 1.32, 1.365, 1.405, 1.445] });
      armBand(c, 1.2, 1.232, 0.0055, 'mainMid', { name: 'cuff', care: 2.5, fine: 0.7, fold: ribs, sink: 0.012 });
    }));
    collar(c, 'mainMid', { to: 'main', y0: 1.438, y1: 1.548, lift: 0.021, gap: 0.42, flare: 0.022, lining: 'mainMid', dip: 0.002, paint: (p) => { if (p.nz * p.z + p.nx * p.x < -0.2 * Math.hypot(p.x, p.z)) return 'mainMid'; const d = 1.548 - p.y; return (d > 0.008 && d < 0.0135) || (d > 0.019 && d < 0.0245) ? 'print' : null; } });
    c.on('trunk', () => c.stroke(F, [[0.078, 1.335], [0.1, 1.335]], 0.02, 'print', { lift: 0.007 }));
  },

  // Warm to the waist and not a centimetre further.
  duvet(c) {
    c.on('trunk', () => top(c, 'knitHi', { hem: 0.885, high: 1.14, low: 'knit', form: TOP.wider(-0.007), fine: 0.6 }));
    puffer(c, { hem: 1.075, rows: 3, zipper: 'silver', collarTop: 1.535, fat: 0.04, gloss: 0.62, gap: 0.42, lining: 'mainLo' });
    c.group([0, 0.004, -0.026], null, () => hoodDown(c, 'mainMid', 'main'));
    furDown(c, 0.03);
  },

  // One window in its hood.
  goggle(c, m) {
    const F = coat([[0.84, 0.206, 0.165, 0.172, 2.5]], 0.012);
    storm(c, F, 0.872);
    c.on('skirt', () => { for (const y of [0.9, 1.0, 1.1, 1.2, 1.3, 1.4]) c.button(F, 0.004, y, 0.0085, 'mainLo', { lift: 0.013, until: 0, fine: 0.7 }); });
    for (const s of [-1, 1]) {
      pocket(c, F, s > 0 ? 0.06 : -0.172, s > 0 ? 0.172 : -0.06, 0.925, 1.035, { button: 'mainLine', deep: 0.03, bone: 'skirt' });
      pocket(c, F, s > 0 ? 0.062 : -0.152, s > 0 ? 0.152 : -0.062, 1.215, 1.31, { button: 'mainLine', deep: 0.028, lift: 0.009 });
    }
    label(c, F, 'BRACING', 0, 1.29, 0.022, { back: true, patch: 'mainLo' });
    collar(c, 'mainMid', { to: 'main', y0: 1.44, y1: 1.532, lift: 0.031, gap: 0.05, flare: 0.012, dip: 0.012, gloss: 0.18 });
    only(c, 'hood=down', () => {
      c.group([0, 0.004, -0.022], null, () => hoodDown(c, 'mainMid', 'main'));
      pane(c, [0, 1.455, -0.2], [0.42, Math.PI, 0]);
    });
    only(c, 'hood=up', () => c.on('head', () => grown(c, () => shut(c, m))));
  },

  // As heavy as a door, a size too big, open over a white tee.
  leather(c) {
    const L = coat([[0.84, 0.212, 0.17, 0.177, 2.6]], 0.017);
    const heavy = folds([1.03, 0.005, 0.9, 0.4, 0.06], [1.2, 0.0035, 0.7, -0.6, 0.07]);
    c.on('trunk', () => {
      top(c, 'main', { form: L, hem: 0.895, tuck: 0.006, low: 'mainMid', fold: heavy, gloss: 0.5 });
      c.band(L, 0.888, 0.925, 0.005, 'mainMid', { seg: 18, sink: 0.012, name: 'hem', fine: 0.7, gloss: 0.5 });
      for (const s of [-1, 1]) {
        c.stroke(L, [[s * 0.198, 1.36], [s * 0.13, 1.372], [s * 0.08, 1.4]], 0.007, 'mainLine');
        c.stroke(L, [[s * 0.15, 0.95], [s * 0.115, 1.09]], 0.02, 'mainLo'); c.stroke(L, [[s * 0.15, 0.95], [s * 0.115, 1.09]], 0.006, 'silver', { lift: 0.01, gloss: 0.7 });
        c.stroke(L, [[s * 0.07, 0.94], [s * 0.074, 1.36]], 0.006, 'mainLine', { back: true });
      }
      c.stroke(L, [[-0.2, 1.392], [0, 1.372], [0.2, 1.392]], 0.007, 'mainLine', { back: true });
    });
    openOver(c, L, 0.895, (y) => 0.05 + 0.06 * smooth(1.0, 1.4, y));
    sleeves(c, 'main', { cuff: 'mainMid', deep: 0.05, form: SLEEVE.wider(0.009), gloss: 0.5, fold: folds([1.14, 0.0062, 1.1, 0.9, 0.055], [0.99, 0.005, 1.3, 0.3, 0.04], [1.29, 0.004, 0.9, -0.8, 0.05]) });
    collar(c, 'mainMid', { to: 'main', y0: 1.442, y1: 1.52, lift: 0.032, gap: 0.92, flare: 0.012, gloss: 0.5, lining: 'mainLo' });
    // One piece of cloth for all three words: with one each, the back came through between them.
    c.patch(L, [1.092, 1.182, 1.272, 1.366].map((y) => [-0.116, y, 0.116, y]), 'mainSoft', { back: true, lift: 0.0105, thick: 0.014, across: 7, bone: 'trunk', fine: 2, even: true, until: 1, gloss: 0.5, name: 'words', care: 3 });
    [['SMART', 1.312], ['DRESS', 1.232], ['ONLY', 1.152]].forEach(([word, y]) => letters(c, L, word, { x: 0, y, size: 0.054, width: 0.013, gap: 0.2, back: true, lift: 0.0125, color: 'cream', bone: 'trunk', gloss: 0.4 }));
  },

  // Sheepskin, one careful owner: buttoned over a polo neck.
  sheepskin(c) {
    const G = new Form([[0.7, 0.222, 0.186, 0.19, 2.6], [0.8, 0.214, 0.178, 0.182, 2.6], ...STOUT.rings.slice(1).map(([y, w, f, b, n]) => { const d = y < 1.4 ? 0.01 : 0.004; return [y, w + d, f + d, b + d, n]; })]);
    gown(c, 'suede', { form: G, hem: 0.745, low: 'suedeMid', waves: 0.002, lining: 'creamLo', fold: folds([1.02, 0.004, 1.0, 0.4, 0.05]), name: 'coat' });
    fleece(c, G, 0.732, 0.79, { bone: 'skirt', lift: 0.012, seg: 18 });
    c.on('trunk', () => {
      c.loft([[1.44, 0.092, 0.09, 0.096], [1.49, 0.078, 0.082, 0.086], [1.52, 0.081, 0.086, 0.09], [1.548, 0.081, 0.086, 0.09], [1.552, 0.07]], 'knit', { to: 'knitHi', seg: 12, base: null, name: 'polo neck' });
      c.patch(G, [[-0.004, 1.2, 0.004, 1.2], [-0.03, 1.29, 0.03, 1.29], [-0.06, 1.39, 0.06, 1.39], [-0.07, 1.462, 0.07, 1.462]], 'knit', { lift: 0.006, across: 4 });
      for (const s of [-1, 1]) c.stroke(G, [[s * 0.075, 0.95], [s * 0.08, 1.13], [s * 0.1, 1.25], [s * 0.13, 1.4]], 0.011, 'creamLo', { back: true });
      c.stroke(G, [[-0.19, 1.37], [0, 1.352], [0.19, 1.37]], 0.011, 'creamLo', { back: true, lift: 0.007 });
    });
    c.on('skirt', () => {
      c.stroke(G, [[0.014, 0.76], [0.013, 0.95], [0.012, 1.18]], 0.034, 'creamLo', { lift: 0.006 });
      for (const y of [0.98, 1.075, 1.165]) c.button(G, -0.012, y, 0.016, 'leatherHi', { lift: 0.007, fine: 0.8 });
    });
    lapels(c, G, 1.175, 'creamLo', 'cream', { wide: 0.044, thick: 0.017, x: 0.01, fold: wool, gloss: 0 });
    fleece(c, new Form([[1.42, 0.13, 0.112, 0.12, 2.1, -0.002], [1.452, 0.094, 0.088, 0.098, 2, -0.002], [1.485, 0.077, 0.075, 0.083, 2, 0], [1.54, 0.079, 0.079, 0.085, 2, 0.002]]), 1.43, 1.53, { lift: 0.04, arc: [0.85, Math.PI * 2 - 0.85] });
    for (const s of [-1, 1]) pocket(c, G, s > 0 ? 0.062 : -0.168, s > 0 ? 0.168 : -0.062, 0.88, 0.99, { bone: 'skirt', color: 'suedeMid', flap: 'creamLo', deep: 0.022 });
    sleeves(c, 'suede', { low: 'suedeMid', cuff: null, form: SLEEVE.wider(0.008) });
    c.both((s) => c.on(side(s, 'arm'), () => armBand(c, 0.893, 0.952, 0.016, 'creamLo', { to: 'cream', name: 'fleece', fold: wool, sink: 0.012, edge: 0.012, gloss: 0 })));
  },

  // Embroidered, to the knee, a dark gilet over it.
  kurta(c) {
    const band = ({ x, z, y }) => { const a = Math.atan2(x, z); return border(GOLD, a * 0.2, (y - 0.485) / 0.046, 0.042); };
    const open = (y) => 0.3 + 0.12 * Math.max(0, y - 1.1);
    gown(c, 'main', { form: KURTA, hem: 0.47, low: 'mainMid', waves: 0.005, paint: band, under: { hem: 0.94, open } });
    slits(c, 0.47, 0.8, 'mainLo', { form: KURTA });
    const F = puffer(c, { arms: false, cloth: 'downHi', low: 'down', hem: 0.94, rib: 'jogLo', open, zipper: 'silver', gap: 0.7, fat: 0.026, collarTop: 1.52 });
    norf(c, F, 0.115, 1.384, 0.019);
    norf(c, F, 0, 1.384, 0.03, { back: true });
    placket(c, GOWN, 1.14);
    collar(c, 'mainMid', { to: 'main', y1: 1.497, lift: 0.006, gap: 0.12, flare: 0.001, dip: 0.012, lining: 'mainLo', fine: 1.2 });
    sleeves(c, 'main', { cuff: null, form: new Form(SLEEVE.rings.map(([y, w, f, b, ...r]) => { const d = y < 1.05 ? 0.004 : 0; return [y, w + d, (f ?? w) + d, (b ?? f ?? w) + d, ...r]; })), paint: ({ y, u }) => border(GOLD, u, (y - 0.908) / 0.038, 0.042) });
  },

  // Printed, gold at the hem, a gilet over it.
  kameez(c) {
    const print = flowers('cream', 0.072, GOLD);
    const cloth = (p) => { const a = Math.atan2(p.x, p.z); return border(GOLD, a * 0.2, (p.y - 0.482) / 0.055, 0.048) || (p.y > 0.55 ? astride(print)(p) : null); };
    const open = (y) => 0.4 + 0.25 * Math.max(0, y - 1.1);
    gown(c, 'main', { hem: 0.47, low: 'mainMid', paint: cloth, under: { hem: 0.94, open } });
    slits(c, 0.47, 0.82, GOLD, { width: 0.012 });
    const F = puffer(c, { arms: false, cloth: 'navy', low: 'navyLo', hem: 0.94, rib: 'navyLo', open, zipper: 'silver', gap: 0.85, fat: 0.026, collarTop: 1.512 });
    norf(c, F, 0.12, 1.384, 0.019);
    norf(c, F, 0, 1.384, 0.03, { back: true });
    c.on('skirt', () => c.sweep([[-0.078, 1.462], [-0.055, 1.415], [0, 1.385], [0.055, 1.415], [0.078, 1.462]].map(([x, y]) => [...GOWN.point(GOWN.angle(x, y), y, 0.002), 0.011, 0.005]), GOLD, { steps: 2, seg: 5, face: [0, 0, 1], name: 'neckline', gloss: 0.4 }));
    sleeves(c, 'main', { cuff: null, form: SLEEVE.wider(0.002), paint: ({ y, u, v }) => border(GOLD, u, (y - 0.908) / 0.042, 0.048) || (y > 0.96 ? print({ u, v }) : null) });
  },

  // Pressed this morning. The lower half is `thobeSkirt`: both are cut from the same cloth, so nobody sees where they meet.
  thobe(c) {
    whole(c);
    placket(c, GOWN, 1.13, { line: null });
    c.on('skirt', () => { for (const y of [1.17, 1.25, 1.33, 1.41]) c.button(GOWN, 0.011, y, 0.007, 'pearl', { lift: 0.0075, rim: false, until: 0, fine: 0.8 }); c.patch(GOWN, [[0.062, 1.24, 0.13, 1.24], [0.062, 1.325, 0.13, 1.325]], 'mainMid', { to: 'main', lift: 0.0065, thick: 0.006, across: 2, name: 'pocket', until: 1 }); });
    collar(c, 'mainMid', { to: 'main', y1: 1.505, lift: 0.006, gap: 0.08, flare: 0.001, dip: 0.012, lining: 'mainLo', fine: 1.2 });
    sleeves(c, 'main', { cuff: null, form: new Form(SLEEVE.rings.map(([y, w, f, b, ...r]) => { const d = y < 1.05 ? 0.004 : 0; return [y, w + d, (f ?? w) + d, (b ?? f ?? w) + d, ...r]; })), paint: ({ y }) => (Math.abs(y - 0.94) < 0.0022 ? ['mainLo', 0.7] : null) });
  },

  // Street cut: wide, wide sleeves, a drawstring in the waist.
  abaya(c) {
    whole(c);
    c.on('skirt', () => { c.stroke(GOWN, [[0, 1.0], [0, 1.25], [0, 1.46]], 0.009, 'mainLo'); c.stroke(GOWN, [[-0.18, 1.39], [0, 1.37], [0.18, 1.39]], 0.007, 'mainLo', { back: true }); });
    collar(c, 'mainMid', { to: 'main', y1: 1.49, lift: 0.01, gap: 0.12, flare: 0.002, dip: 0.02, lining: 'mainLo' });
    sleeves(c, 'main', { cuff: null, form: new Form([[0.9, 0.074, 0.078], [0.98, 0.072, 0.076], [1.1, 0.069, 0.071, 0.073], [1.22, 0.067, 0.069], [1.31, 0.069, 0.072], ...SLEEVE.rings.filter((r) => r[0] > 1.35)]), fold: folds([1.14, 0.005, 1.1, 0.9, 0.06], [0.98, 0.004, 1.3, 0.3, 0.05], [1.3, 0.003, 0.9, -0.8, 0.05]) });
  },

  // White shirt, grey jacket, a scarf in their own colour.
  adeer(c) {
    const J = TOP.wider(0.004);
    // It hangs over the hips, so it moves with whatever is wrapped round them.
    c.on('skirt', () => top(c, '#5f6779', { form: J, hem: 0.915, low: '#464d5d', name: 'jacket' }));
    c.on('skirt', () => {
      c.patch(J, [[-0.012, 1.12, 0.012, 1.12], [-0.045, 1.27, 0.045, 1.27], [-0.075, 1.4, 0.075, 1.4], [-0.08, 1.462, 0.08, 1.462]], 'white', { to: 'white', lift: 0.006, across: 4 });
      c.stroke(J, [[0.004, 0.93], [0.004, 1.03], [0.006, 1.12]], 0.006, '#333947');
      for (const y of [1.02, 1.1]) c.button(J, -0.008, y, 0.0105, 'leather', { lift: 0.004, fine: 0.8 });
      for (const s of [-1, 1]) c.patch(J, [[s * 0.07, 0.985, s * 0.155, 0.985], [s * 0.07, 1.008, s * 0.155, 1.008]], '#464d5d', { lift: 0.007 });
      c.stroke(J, [[0, 0.93], [0, 1.15], [0, 1.43]], 0.005, '#333947', { back: true });
    });
    lapels(c, J, 1.12, '#525a6b', '#5f6779', { wide: 0.03, thick: 0.007 });
    collar(c, '#525a6b', { to: '#5f6779', y0: 1.44, y1: 1.496, lift: 0.024, gap: 0.8, flare: 0.006 });
    scarf(c, J);
    sleeves(c, '#5f6779', { low: '#464d5d', cuff: null });
    c.both((s) => c.on(side(s, 'arm'), () => armBand(c, 0.888, 0.905, -0.006, 'white', { sink: 0.012, name: 'cuff', fine: 0.6 })));
  },
};

/** The upper half of a gown whose lower half is a piece of its own. */
const whole = (c) => gown(c, 'main', { hem: WAIST, hold: WAIST, waves: 0, fold: hanging(0.98, 0.4, 0.008, 8), lining: 'mainLo' });

/** A window of tinted plastic in a rubber frame. */
function pane(c, p, r) {
  c.on('trunk', () => c.group(p, r, () => {
    c.box(0.176, 0.07, 0.016, 'ink', { bevel: 0.007, name: 'frame', fine: 0.7, gloss: 0.3 });
    c.box(0.15, 0.047, 0.012, 'visor', { to: 'visorHi', p: [0, 0, 0.007], bevel: 0.004, name: 'window', fine: 1.4, gloss: 0.95, bare: true, paint: ({ x, y }) => ['#f4f9ff', 0.8 * smooth(0.008, 0.005, Math.abs(((x + y * 0.4 + 9) % 0.075) - 0.03))] });
  }));
}

/** Zipped up to the crown: nobody is to be seen, only a window. */
const SHUT = new Form([[1.462, 0.112, 0.104, 0.122, 2.1, -0.004], [1.52, 0.132, 0.126, 0.144, 2.2, 0], [1.58, 0.158, 0.158, 0.174, 2.3, 0.006], [1.65, 0.177, 0.184, 0.198, 2.3, 0.006], [1.74, 0.184, 0.188, 0.208, 2.3, 0.004], [1.83, 0.178, 0.176, 0.205, 2.3, 0.002], [1.89, 0.156, 0.15, 0.186, 2.2, 0], [1.932, 0.114, 0.108, 0.142, 2.1, -0.008], [1.957, 0.058, 0.056, 0.08, 2, -0.016]], { steps: 2 });
function shut(c, m) {
  const F = SHUT.wider(0.012 * m.hat);
  const drape = (x, y) => { const k = smooth(1.47, 1.6, y); const d = smooth(1.545, 1.46, y); return [['Head', k], ['Neck', Math.max(0, 1 - k - d)], ['UpperTorso', d]]; };
  const at = (p) => [p.x / 1.12, 1.556 + (p.y - 1.556) / 1.12, p.z];
  c.on(drape, () => {
    c.loft(F, 'mainMid', { to: 'main', seg: 18, base: null, top: 'round', name: 'hood', care: 1.5, gloss: 0.18, paint: (p) => { const [x, y, z] = at(p); if (z < 0.02 || y > 1.9) return Math.abs(Math.abs(x) - 0.05) < 0.0035 ? ['mainLo', 0.6] : null; const a = Math.abs(x); return a < 0.0042 ? (Math.sin(p.y * 900) > 0 ? 'silver' : 'silverLo') : a < 0.0125 ? 'mainLo' : null; } });
    const [lo, hi] = [1.688, 1.79];
    c.band(F, lo, hi, 0.007, 'visor', { to: 'visorHi', arc: [-0.98, 0.98], seg: 16, mids: 1, name: 'window', gloss: 0.95, fine: 1.1, care: 2, even: true, bare: true, paint: (p) => ['#f4f9ff', 0.8 * Math.max(...[0.1, 0.135, 0.27].map((k, i) => smooth(0.009, 0.006, Math.abs(p.u - k - p.v * 0.35) * (i === 1 ? 1.8 : 1))))] });
    const ring = Array.from({ length: 25 }, (_, i) => { const t = (i / 24) * Math.PI * 2; const [s, k] = [Math.sin(t), Math.cos(t)]; const r = (Math.abs(s) ** 5 + Math.abs(k) ** 5) ** -0.2; return [...F.point(s * r * 0.99, (lo + hi) / 2 + (k * r * (hi - lo)) / 2, 0.006), 0.0088, 0.0095]; });
    c.sweep(ring, 'ink', { seg: 5, base: null, top: null, name: 'frame', fine: 0.7, gloss: 0.35, care: 2 });
  });
}

/** What other files have to know about these: metres they stand out over a plain top, for whatever is worn over them (as `fat`, 0 to 1). */
export const RIDE = { puffer: 1, gilet: 0.9, bench: 1, deposit: 1, duvet: 0.9, parka: 0.55, storm: 0.45, goggle: 0.45, leather: 0.5, sheepskin: 0.45, kurta: 0.8, kameez: 0.8, rider: 0.15, adeer: 0.6, shell: 0.15 };
export { chain };
