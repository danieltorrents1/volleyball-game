// The wardrobe of the street style: one set of clothes per look, from the collar down. In every one the big garment on top
// is the player's colour or carries a lot of it, so that you can tell who is who from any side; the rest suits all ten.
// All brands are invented: NORF makes puffers, TWO BOB makes tracksuits, with two stripes and never three.
import { Form } from './cloth.mjs';
import { STOUT, TOP, collar, puffer, ribs, side, sleeves, top, trackTop } from './coats.mjs';
import { armStrip, bag, bangles, bread, chain, fleece, hoodDown, lapels, openCollar, pearls, pocket, reflective, scarf, tee, wool } from './extras.mjs';
import { GOWN, KURTA, gown, hanging, slits } from './gowns.mjs';
import { hands } from './hands.mjs';
import { HIPS, JOGGERS, LEGGINGS, SLEEVE, STRAIGHT, armBand, armLine, folds, legBand, legLine, onSleeve, trousers } from './limbs.mjs';
import { letters, limbZag, norf, teeth } from './marks.mjs';
import { astride, border, check, flowers } from './patterns.mjs';
import { beneath } from './shape.mjs';
import { slippers, socks, trainers } from './shoes.mjs';

const KNEE = folds([0.5, 0.0042, 0.9, 0.7, 0.06], [0.27, 0.005, 1.0, 0.4, 0.04], [0.8, 0.0035, 0.8, -0.9, 0.05]);
const CUFF = new Form([[0.17, 0.057, 0.059, 0.061], [0.25, 0.059, 0.061, 0.063]]);
const GLOVES = { skin: 'knit', palm: 'knitHi', nails: null, to: 'knitHi' };

/** Trousers of any cut. cuff: ribbed ends of joggers, sock: colour of the socks, under: the hem of a coat over them. */
function legs(c, color = 'jog', { low = color, leg = JOGGERS, cuff = null, sock = null, under = null, ...o } = {}) {
  c.both((s) => {
    const limb = side(s, 'leg');
    c.on(under === null ? limb : beneath(limb, under), () => trousers(c, low, { to: color, leg, fold: KNEE, name: 'trousers', fine: 0.85, care: 1.5, under, ...o }));
    if (cuff) c.on(limb, () => legBand(c, 0.186, 0.24, 0.003, cuff, { leg: CUFF, seg: 11, name: 'cuff', fold: ribs, fine: 0.7 }));
  });
  if (sock) socks(c, sock);
}
const joggers = (c, color = 'jogHi', low = 'jog', o) => legs(c, color, { low, cuff: 'jogLo', sock: 'white', ...o });

/** The two stripes of TWO BOB, down the arms and the legs. */
const sleeveStripes = (c, color, gap = 0.2, width = 0.011) => c.both((s) => c.on(side(s, 'arm'), () => { for (const a of [-gap, gap]) armLine(c, -Math.PI / 2 + a, width, 0.945, 1.52, color); }));
const legStripes = (c, color, { gap = 0.17, width = 0.011, low = 0.245, leg = JOGGERS } = {}) => c.both((s) => c.on(side(s, 'leg'), () => { for (const a of gap ? [-gap, gap] : [0]) legLine(c, -Math.PI / 2 + a, width, low, 1.0, color, { leg }); }));

const wider = (form, d) => new Form(form.rings.map(([y, w, f, b, ...r]) => [y, w + d, (f ?? w) + d, (b ?? f ?? w) + d, ...r]));

export const OUTFITS = {
  // The poster boy: boxy puffer with a black yoke, joggers, bubbly trainers.
  bally(c) {
    joggers(c);
    const F = puffer(c, { yoke: 'down', yokeHi: 'downHi' });
    norf(c, F, 0.098, 1.376, 0.021);
    norf(c, F, -0.1, 1.376, 0.021, { back: true });
    hands(c);
    trainers(c);
  },

  // Matching tracksuit, legs a shade darker, two cream stripes everywhere.
  hood(c) {
    joggers(c, 'mainLeg', 'mainLegLo', { cuff: 'mainLo' });
    legStripes(c, 'print');
    sleeves(c);
    sleeveStripes(c, 'print');
    const F = trackTop(c);
    collar(c, 'mainMid', { to: 'main', lift: 0.026, gap: 0.06, flare: 0.006, lining: 'mainLo' }); // done up: it shows under the hood
    letters(c, F, 'TWO BOB', { y: 1.295, size: 0.056, width: 0.0145, gap: 0.24, color: 'print' });
    hands(c);
    trainers(c, { upper: 'knit', shine: 'knitHi', guard: 'knitLo', flash: 'cream', lace: 'cream' });
  },

  // Retro track top with a big collar open over a white tee, a bag across the chest.
  cap(c) {
    legs(c, 'navy', { low: 'navyLo', sock: 'white', cuff: 'navyLo' });
    legStripes(c, 'white');
    sleeves(c, 'main', { cuff: 'navyLo' });
    sleeveStripes(c, 'print', 0.23, 0.013);
    const F = trackTop(c, { rib: 'navyLo', zipTop: 1.33 });
    tee(c, F, { y0: 1.315, half: 0.056 });
    openCollar(c, F, { y0: 1.315, color: 'navyLo', to: 'navy' });
    for (const [y, w] of [[1.352, 0.013], [1.328, 0.008]]) c.stroke(F, [[-0.172, y], [0, y - 0.027], [0.172, y]], w, 'print', { back: true, bone: 'trunk' });
    bag(c, F);
    hands(c);
    trainers(c, { upper: 'shoe', guard: 'marl', flash: 'own' });
  },

  // Quilted gilet over a hoodie dyed to match, its grey hood hanging out, gloves.
  beanie(c) {
    joggers(c, 'marl', 'marlLo', { cuff: 'marlLo' });
    sleeves(c, 'mainMid', { cuff: 'marlLo' });
    c.both((s) => c.on(side(s, 'arm'), () => armStrip(c, 1.245, 0.026, ['main'], { gloss: 0.12 })));
    const F = puffer(c, { arms: false, zipper: 'white', gap: 0.62, collarTop: 1.522 });
    hoodDown(c);
    norf(c, F, 0.1, 1.376, 0.02);
    hands(c, GLOVES);
    trainers(c, { upper: 'marlHi', shine: 'white', guard: 'marlLo', flash: 'own' });
  },

  // Nineties shell suit: rustling panels in zigzags of own colour, white and dark.
  bucket(c) {
    joggers(c, 'mainLeg', 'mainLegLo', { cuff: 'navyLo' });
    sleeves(c, 'main', { cuff: 'navyLo', form: wider(SLEEVE, 0.006), gloss: 0.35 });
    const F = trackTop(c, { rib: 'navyLo', zipper: 'white' });
    collar(c, 'navyLo', { to: 'navy', y0: 1.44, y1: 1.516, lift: 0.024, gap: 0.42, flare: 0.008 });
    for (const back of [false, true]) {
      teeth(c, F, 1.318, 0.03, 3, 0.176, 0.052, 'print', { back });
      teeth(c, F, 1.285, 0.03, 3, 0.176, 0.022, 'navyLo', { back, lift: 0.011 });
      teeth(c, F, 1.19, 0.026, 3, 0.16, 0.016, 'mainLo', { back });
    }
    c.stroke(F, [[0, 0.98], [0, 1.2], [0, 1.45]], 0.009, 'white', { lift: 0.014, bone: 'trunk' });
    c.both((s) => {
      c.on(side(s, 'arm'), () => {
        const at = (a, y, l) => onSleeve(SLEEVE, y, a, l);
        limbZag(c, at, 1.27, 0.036, 'print', 0.014);
        limbZag(c, at, 1.243, 0.015, 'navyLo', 0.016);
      });
      c.on(side(s, 'leg'), () => {
        const at = (a, y, l) => { const p = JOGGERS.point(a, y, l); return [p[0] - 0.1, p[1], p[2]]; };
        limbZag(c, at, 0.34, 0.034, 'print', 0.012);
        limbZag(c, at, 0.316, 0.014, 'navyLo', 0.014);
      });
    });
    hands(c);
    trainers(c, { upper: 'white', guard: 'navy', flash: 'own' });
  },

  // The parka: long, with big pockets and a storm flap.
  parka(c) {
    joggers(c, 'jogHi', 'jog', { under: 0.665 });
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
    norf(c, P, -0.105, 1.41, 0.018, { back: true, lift: 0.008 });
    sleeves(c, 'main', { cuff: 'down', form: wider(SLEEVE, 0.009), deep: 0.05 });
    collar(c, 'mainMid', { to: 'main', y0: 1.44, y1: 1.492, lift: 0.036, gap: 0.5, flare: 0.006 });
    hands(c, GLOVES);
    trainers(c, { upper: 'tan', shine: 'tan', guard: 'leatherHi', flash: 'leather', lace: 'cream' });
  },

  // Track jacket half open over a tee, gold chain.
  trim(c) {
    joggers(c);
    legStripes(c, 'mainMid');
    sleeves(c, 'main', { cuff: 'down' });
    sleeveStripes(c, 'print');
    const F = trackTop(c, { rib: 'down', zipTop: 1.24 });
    tee(c, F, { y0: 1.215, half: 0.082 });
    openCollar(c, F, { y0: 1.215, color: 'down', to: 'downHi', wide: 0.036 });
    chain(c, F);
    letters(c, F, 'TWO', { y: 1.355, size: 0.058, width: 0.015, gap: 0.24, color: 'print' });
    letters(c, F, 'BOB', { y: 1.278, size: 0.058, width: 0.015, gap: 0.24, color: 'print' });
    for (const y of [1.232, 1.214]) c.stroke(F, [[-0.075, y], [0.075, y]], 0.009, 'print', { back: true, bone: 'trunk' });
    hands(c);
    trainers(c, { upper: 'white', guard: 'shoe', flash: 'white', lace: 'marl' });
  },

  // Cropped puffer over a dark top, black leggings, chunky trainers.
  hoops(c) {
    legs(c, 'down', { low: 'jogLo', leg: LEGGINGS, sock: 'white', gloss: 0.3 });
    legStripes(c, 'main', { gap: 0, width: 0.022, low: 0.17, leg: LEGGINGS });
    c.on('trunk', () => top(c, 'knitHi', { hem: 0.985, high: 1.15, low: 'knit', form: wider(TOP, -0.004), fine: 0.6 }));
    const F = puffer(c, { hem: 1.1, rows: 3, zipper: 'brass', collarTop: 1.546 });
    norf(c, F, 0.1, 1.376, 0.02);
    norf(c, F, 0, 1.376, 0.03, { back: true });
    hands(c);
    trainers(c, { upper: 'white', guard: 'mainMid', flash: 'own' });
  },

  // Riding jacket with padded shoulders and elbows, strips that shine, knee pads.
  helmet(c) {
    legs(c, 'jog', { low: 'jogLo', leg: STRAIGHT });
    c.both((s) => {
      c.on(side(s, 'leg'), () => {
        c.sweep([[-0.1, 0.548, 0.058, 0.034, 0.014], [-0.1, 0.51, 0.074, 0.053, 0.022], [-0.1, 0.45, 0.074, 0.052, 0.019], [-0.1, 0.385, 0.066, 0.036, 0.012]], 'knit', { to: 'downHi', seg: 8, face: [0, 0, 1], name: 'knee pad', care: 2, paint: ({ y }) => (Math.abs(y - 0.505) < 0.005 || Math.abs(y - 0.462) < 0.005 ? 'jogLo' : null) });
        reflective(c, new Form(STRAIGHT.rings.map(([y, w, f, b, n, z]) => [y, w, f, b, n, z, -0.1])), 0.262, 0.013, { bone: side(s, 'leg'), seg: 14 });
      });
      c.on(side(s, 'arm'), () => {
        // Hard caps on the shoulders and elbows.
        c.orb([-0.226, 1.402, 0], [0.091, 0.085, 0.094], 'down', { to: 'downHi', seg: 12, lat: [-0.3, 1], name: 'pad', gloss: 0.4, care: 3, paint: ({ x, z }) => (Math.abs(x) > 0.205 && Math.abs(Math.abs(z) - 0.03) < 0.005 ? 'jogLo' : null) });
        armStrip(c, 1.256, 0.02);
        armStrip(c, 1.02, 0.016);
      });
    });
    const elbow = ({ x, y, z }) => (Math.hypot((Math.abs(x) - 0.245) / 0.05, (y - 1.14) / 0.062) < 1 && z < 0 ? (Math.abs(y - 1.14) < 0.004 ? 'jogLo' : 'down') : null);
    sleeves(c, 'main', { cuff: 'down', deep: 0.05, form: wider(SLEEVE, 0.003), paint: elbow });
    const F = trackTop(c, { rib: 'down', zipper: null });
    collar(c, 'down', { to: 'downHi', y0: 1.44, y1: 1.512, lift: 0.024, gap: 0.4, flare: 0.004 });
    // A slanting zip.
    const slant = [[-0.012, 0.95], [-0.01, 1.1], [0.006, 1.25], [0.054, 1.43]];
    c.stroke(F, slant, 0.02, 'mainLine', { bone: 'trunk' });
    c.stroke(F, slant, 0.008, 'silver', { lift: 0.009, bone: 'trunk', gloss: 0.6 });
    c.patch(F, [[-0.15, 1.345, 0.15, 1.345], [-0.172, 1.41, 0.172, 1.41], [-0.13, 1.45, 0.13, 1.45]], 'down', { back: true, across: 6, bone: 'trunk', lift: 0.007 });
    // The strip round the chest makes a V at the back.
    reflective(c, F, 1.205, 0.021);
    for (const s of [-1, 1]) {
      c.stroke(F, [[s * 0.15, 1.23], [s * 0.012, 1.315]], 0.034, 'flashEdge', { back: true, lift: 0.009, bone: 'trunk', gloss: 0.7 });
      c.stroke(F, [[s * 0.15, 1.23], [s * 0.012, 1.315]], 0.017, 'flash', { back: true, lift: 0.011, bone: 'trunk', gloss: 0.7 });
    }
    letters(c, F, 'ORGAN DONER', { y: 1.397, size: 0.03, width: 0.0076, gap: 0.22, color: 'cream', lift: 0.012 });
    hands(c, GLOVES);
    trainers(c, { upper: 'knit', shine: 'knitHi', guard: 'knitLo', flash: 'own', sole: 'marlHi' });
  },

  // Tracksuit with bread in the pocket.
  pigeon(c) {
    joggers(c, 'marl', 'marlLo', { cuff: 'marlLo' });
    legStripes(c, 'mainMid');
    sleeves(c);
    sleeveStripes(c, 'print');
    const F = trackTop(c, { zipper: 'white' });
    collar(c, 'mainLo', { to: 'mainMid', y0: 1.44, y1: 1.49, lift: 0.02, gap: 0.3 });
    letters(c, F, 'COO', { y: 1.27, size: 0.105, width: 0.026, gap: 0.26, color: 'print' });
    bread(c, F);
    hands(c);
    trainers(c, { upper: 'tan', shine: 'tan', guard: 'slipper', flash: 'own' });
  },

  // Nan: a NORF coat down to the knees, thick tights, slippers, pearls.
  nan(c) {
    legs(c, 'tan', { low: 'tanLo', leg: LEGGINGS, care: 5, under: 0.595 });
    const N = new Form([[0.56, 0.222, 0.188, 0.192, 2.5], [0.72, 0.214, 0.178, 0.184, 2.5], ...STOUT.rings]);
    const F = puffer(c, { form: N, hem: 0.595, rows: 7, zipper: 'brass' });
    norf(c, F, 0.1, 1.376, 0.021);
    norf(c, F, 0, 1.318, 0.04, { back: true, lift: 0.021 });
    pearls(c);
    hands(c);
    slippers(c);
  },

  // The Gaffer: sheepskin with a cream collar, polo neck, gold ring.
  gaffer(c) {
    legs(c, 'charcoal', { low: 'knitLo', leg: STRAIGHT, under: 0.745 });
    const G = new Form([[0.7, 0.222, 0.186, 0.19, 2.6], [0.8, 0.214, 0.178, 0.182, 2.6], ...STOUT.rings.slice(1).map(([y, w, f, b, n]) => { const d = y < 1.4 ? 0.01 : 0.004; return [y, w + d, f + d, b + d, n]; })]);
    gown(c, 'main', { form: G, hem: 0.745, low: 'mainMid', waves: 0.002, lining: 'creamLo', fold: folds([1.02, 0.004, 1.0, 0.4, 0.05]), name: 'coat' });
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
    for (const s of [-1, 1]) pocket(c, G, s > 0 ? 0.062 : -0.168, s > 0 ? 0.168 : -0.062, 0.88, 0.99, { bone: 'skirt', flap: 'creamLo', deep: 0.022 });
    sleeves(c, 'main', { cuff: null, form: wider(SLEEVE, 0.008) });
    c.both((s) => c.on(side(s, 'arm'), () => armBand(c, 0.893, 0.952, 0.016, 'creamLo', { to: 'cream', name: 'fleece', fold: wool, sink: 0.012, edge: 0.012, gloss: 0 })));
    hands(c);
    c.on('LeftMiddle1', () => c.orb([0.2305, 0.765, -0.003], [0.0172, 0.0068, 0.0166], 'brass', { to: 'brassHi', seg: 7, gloss: 0.95, name: 'ring', until: 0 }));
    trainers(c, { upper: 'leather', shine: 'leatherHi', guard: 'leather', flash: 'leatherHi', sole: 'tan', lace: 'tan' });
  },

  // Turban and full beard: puffer with a dark yoke, grey joggers, a plain steel bangle.
  turban(c) {
    joggers(c, 'marl', 'marlLo', { cuff: 'marlLo' });
    const F = puffer(c, { yoke: 'down', yokeHi: 'downHi' });
    norf(c, F, 0.1, 1.376, 0.021);
    norf(c, F, 0, 1.376, 0.03, { back: true });
    hands(c);
    bangles(c, 1, ['silver'], { y: 0.888, lift: -0.014 });
    trainers(c, { upper: 'knit', shine: 'knitHi', guard: 'knitLo', flash: 'own' });
  },

  // An embroidered kurta over narrow trousers, a dark gilet on top.
  kurta(c) {
    const gold = '#e3bd66';
    legs(c, 'cream', { low: 'creamLo', leg: LEGGINGS, under: 0.47 });
    const band = ({ x, z, y }) => { const a = Math.atan2(x, z); return border(gold, a * 0.2, (y - 0.485) / 0.046, 0.042); };
    const open = (y) => 0.3 + 0.12 * Math.max(0, y - 1.1);
    gown(c, 'main', { form: KURTA, hem: 0.47, low: 'mainMid', waves: 0.005, paint: band, under: { hem: 0.94, open } });
    slits(c, 0.47, 0.8, 'mainLo', { form: KURTA });
    const F = puffer(c, { arms: false, cloth: 'downHi', low: 'down', hem: 0.94, rib: 'jogLo', open, zipper: 'silver', gap: 0.7, fat: 0.026, collarTop: 1.52 });
    norf(c, F, 0.115, 1.376, 0.019);
    c.on('skirt', () => c.patch(GOWN, [[-0.021, 1.14, 0.021, 1.14], [-0.021, 1.3, 0.021, 1.3], [-0.021, 1.47, 0.021, 1.47]], 'main', { lift: 0.005, thick: 0.006, across: 2, fine: 2.4, name: 'placket', paint: ({ x, y }) => (Math.abs(x) < 0.0036 ? 'mainLo' : border(gold, y, (Math.abs(x) - 0.004) / 0.015, 0.022)) }));
    collar(c, 'mainMid', { to: 'main', y1: 1.497, lift: 0.006, gap: 0.12, flare: 0.001, dip: 0.012, lining: 'mainLo', fine: 1.2 });
    sleeves(c, 'main', { cuff: null, form: new Form(SLEEVE.rings.map(([y, w, f, b, ...r]) => { const d = y < 1.05 ? 0.004 : 0; return [y, w + d, (f ?? w) + d, (b ?? f ?? w) + d, ...r]; })), paint: ({ y, u }) => border(gold, u, (y - 0.908) / 0.038, 0.042) });
    hands(c);
    trainers(c, { upper: 'white', guard: 'marl', flash: 'own' });
  },

  // A white thobe to the ankles, an open puffer over it.
  thobe(c) {
    legs(c, 'white', { low: 'cream', leg: STRAIGHT, fine: 0.4, under: 0.15 });
    const open = (y) => 0.42 + 0.2 * Math.max(0, y - 1.1);
    gown(c, 'white', { hem: 0.15, low: 'cream', lining: 'creamLo', waves: 0.009, fold: hanging(0.98, 0.4, 0.008, 8), under: { hem: 0.925, open } });
    c.on('skirt', () => {
      c.stroke(GOWN, [[0.02, 1.13], [0.02, 1.3], [0.02, 1.46]], 0.007, '#dccfb4');
      for (const y of [1.2, 1.28, 1.36, 1.43]) c.button(GOWN, 0, y, 0.008, 'pearl', { lift: 0.002, rim: '#bda982', until: 0, fine: 0.8 });
    });
    const F = puffer(c, { yoke: 'down', yokeHi: 'downHi', open, gap: 0.75, fat: 0.028, lining: 'mainLo' });
    norf(c, F, 0.125, 1.376, 0.019);
    norf(c, F, 0, 1.376, 0.03, { back: true });
    collar(c, 'cream', { to: 'white', y1: 1.5, lift: 0.006, gap: 0.1, flare: 0.001, dip: 0.012, lining: 'creamLo' });
    hands(c);
    trainers(c, { upper: 'knit', shine: 'knitHi', guard: 'knitLo', flash: 'own', lace: 'white' });
  },

  // A headscarf in the player's colour, a long pale puffer, tracksuit bottoms.
  hijab(c) {
    legs(c, 'jogHi', { low: 'jog', leg: STRAIGHT, hips: wider(HIPS, -0.012) });
    legStripes(c, 'white', { low: 0.09, leg: STRAIGHT });
    const F = puffer(c, { cloth: 'cream', low: 'creamLo', hem: 0.84, rows: 6, cuff: 'main', rib: 'main', band: 'mainMid', zipper: 'white' });
    norf(c, F, 0.105, 1.255, 0.02);
    norf(c, F, 0, 1.255, 0.03, { back: true });
    hands(c);
    trainers(c, { upper: 'white', guard: 'mainMid', flash: 'own' });
  },

  // Salwar kameez with a printed front, a gilet, gold bangles.
  auntie(c) {
    const gold = '#e3bd66';
    legs(c, 'cream', { low: 'creamLo', leg: wider(LEGGINGS, 0.011), under: 0.47 });
    const print = flowers('cream', 0.072, gold);
    const cloth = (p) => { const a = Math.atan2(p.x, p.z); return border(gold, a * 0.2, (p.y - 0.482) / 0.055, 0.048) || (p.y > 0.55 ? astride(print)(p) : null); };
    const open = (y) => 0.4 + 0.25 * Math.max(0, y - 1.1);
    gown(c, 'main', { hem: 0.47, low: 'mainMid', paint: cloth, under: { hem: 0.94, open } });
    slits(c, 0.47, 0.82, gold, { width: 0.012 });
    const F = puffer(c, { arms: false, form: STOUT, cloth: 'navy', low: 'navyLo', hem: 0.94, rib: 'navyLo', open, zipper: 'silver', gap: 0.85, fat: 0.024, collarTop: 1.512 });
    norf(c, F, 0.12, 1.376, 0.019);
    norf(c, F, 0, 1.376, 0.03, { back: true });
    // An embroidered neckline, a chain below it.
    c.on('skirt', () => c.sweep([[-0.078, 1.462], [-0.055, 1.415], [0, 1.385], [0.055, 1.415], [0.078, 1.462]].map(([x, y]) => [...GOWN.point(GOWN.angle(x, y), y, 0.002), 0.011, 0.005]), gold, { steps: 2, seg: 5, face: [0, 0, 1], name: 'neckline', gloss: 0.4 }));
    sleeves(c, 'main', { cuff: null, form: wider(SLEEVE, 0.002), paint: ({ y, u, v }) => border(gold, u, (y - 0.908) / 0.042, 0.048) || (y > 0.96 ? print({ u, v }) : null) });
    hands(c);
    bangles(c, 1, ['brass', 'brassHi', 'brass'], { y: 0.876, lift: -0.012 });
    bangles(c, -1, ['brassHi', 'brass'], { y: 0.876, lift: -0.012 });
    trainers(c, { upper: 'white', guard: 'mainMid', flash: 'own' });
  },

  // Macawiis in a check, a white shirt, a brown jacket, a scarf in the player's colour.
  adeer(c) {
    legs(c, 'white', { low: 'cream', leg: LEGGINGS, fine: 0.4, under: 0.19 });
    const W = new Form([[0.14, 0.224, 0.178, 0.186, 2.4], [0.3, 0.219, 0.173, 0.181, 2.4], [0.5, 0.212, 0.167, 0.174, 2.45], [0.7, 0.205, 0.159, 0.167, 2.5], [0.84, 0.196, 0.151, 0.16, 2.5], [0.89, 0.18, 0.136, 0.143, 2.5], [0.92, 0.162, 0.118, 0.122, 2.5], [0.98, 0.14, 0.1, 0.102, 2.5]]);
    gown(c, 'main', { form: W, hem: 0.19, top: 0.97, waves: 0.004, lining: 'mainLo', name: 'macawiis', fold: hanging(1.0, 0.5, 0.005, 7), paint: astride(check('main', 'mainMid', 'cream', 0.115)) });
    // Folded over in front.
    c.on('skirt', () => c.stroke(W, [[-0.075, 0.2], [-0.07, 0.6], [-0.055, 0.89]], 0.007, 'mainLo', { lift: 0.01 }));
    const J = wider(TOP, 0.004);
    // It hangs over the hips, so it moves with the wrap under it.
    c.on('skirt', () => top(c, '#7d6a54', { form: J, hem: 0.915, low: '#5f4f3f', name: 'jacket' }));
    c.on('skirt', () => {
      c.patch(J, [[-0.012, 1.12, 0.012, 1.12], [-0.045, 1.27, 0.045, 1.27], [-0.075, 1.4, 0.075, 1.4], [-0.08, 1.462, 0.08, 1.462]], 'white', { to: 'white', lift: 0.006, across: 4 });
      c.stroke(J, [[0.004, 0.93], [0.004, 1.03], [0.006, 1.12]], 0.006, '#463a2e');
      for (const y of [1.02, 1.1]) c.button(J, -0.008, y, 0.0105, 'leather', { lift: 0.004, fine: 0.8 });
      for (const s of [-1, 1]) c.patch(J, [[s * 0.07, 0.985, s * 0.155, 0.985], [s * 0.07, 1.008, s * 0.155, 1.008]], '#5f4f3f', { lift: 0.007 });
      c.stroke(J, [[0, 0.93], [0, 1.15], [0, 1.43]], 0.005, '#463a2e', { back: true });
    });
    lapels(c, J, 1.12, '#6b5a47', '#7d6a54', { wide: 0.03, thick: 0.007 });
    collar(c, '#6b5a47', { to: '#7d6a54', y0: 1.44, y1: 1.496, lift: 0.024, gap: 0.8, flare: 0.006 });
    scarf(c, J);
    sleeves(c, '#7d6a54', { low: '#5f4f3f', cuff: null });
    c.both((s) => c.on(side(s, 'arm'), () => armBand(c, 0.888, 0.905, -0.006, 'white', { sink: 0.012, name: 'cuff', fine: 0.6 })));
    hands(c);
    trainers(c, { upper: 'shoe', guard: 'marlHi', flash: 'own' });
  },
};
