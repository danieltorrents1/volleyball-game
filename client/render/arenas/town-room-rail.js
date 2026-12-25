// The rail beside the door of a bando: one's own clothes, the dearest of them facing the room, hats on the board above, trainers under
// it. What there is to hang up comes from the wardrobe of the save, see shared/wear.js. Draws into the room of town-room.js.
import { ROOM } from '../../../shared/town.js';
import { CLOTH, PIECES, SLOTS } from '../../../shared/wear.js';
import { shade } from '../kit.js';
import { TONE, block, lump, strut } from './town-homes-tools.js';
import { hatStand, shoe } from './town-market-stalls.js';

const [X0, X1, BAR, BOARD] = [1.4, 2.8, 1.84, 2];
const [HEAD, TOP, LEGS, FEET, EXTRA] = ['head', 'top', 'legs', 'feet', 'extra'].map((k) => SLOTS.indexOf(k));

/** How each cut hangs: how long it is, whether it is quilted, has a hood, has no arms. */
const CUTS = {
  puffer: { long: 0.64, quilt: 5, hood: true }, gilet: { long: 0.62, quilt: 5, bare: true }, cropped: { long: 0.5, quilt: 4 }, longcoat: { long: 1.16, quilt: 9, hood: true },
  zip: { long: 0.64, hood: true, zip: true }, track: { long: 0.62, zip: true, stripes: 2 }, retro: { long: 0.62, zip: true, band: true }, storm: { long: 0.7, hood: true, zip: true, yoke: true },
  rider: { long: 0.64, zip: true, band: true }, parka: { long: 0.86, hood: true, fur: '#b8a488', zip: true }, polo: { long: 0.66, short: true, collar: true }, leather: { long: 1.02, collar: true, open: true },
  sheepskin: { long: 0.7, collar: true, fur: '#e8dcc0', open: true },
};
const STAND = { bally: 'bally', three: 'bally', bonnet: 'bally', beanie: 'beanie', cap: 'cap', flatcap: 'cap', bucket: 'bucket' };
const STUFF = { down: 'nylon', gloss: 'nylon', coated: 'nylon', leather: 'leather', poly: 'nylon', shell: 'nylon' };

/** Something with sleeves, seen from the front, hanging from (0, 0). */
function facing(f, piece, color) {
  const c = CUTS[piece.cut] || CUTS.zip;
  const o = { mat: STUFF[piece.stuff] || 'cloth' };
  const dark = shade(color, 0.72);
  const L = c.long;
  strut(f, [-0.19, -0.075, 0], [0, 0, 0], 0.011, '#8a6844', { seg: 4, mat: 'wood' });
  strut(f, [0.19, -0.075, 0], [0, 0, 0], 0.011, '#8a6844', { seg: 4, mat: 'wood' });
  if (c.quilt) {
    const h = (L - 0.03) / c.quilt;
    for (let i = 0; i < c.quilt; i++) f.box(0.44 + 0.012 * Math.min(i, 3), h * 1.06, 0.15, color, { ...o, p: [0, -0.06 - (i + 0.5) * h, 0], bevel: 0.04 });
    if (!c.bare) {
      for (const s of [-1, 1]) f.group([s * 0.25, -0.1, 0], [0, 0, s * 0.13], () => {
        for (let i = 0; i < 4; i++) f.box(0.145 - i * 0.008, 0.155, 0.14, color, { ...o, p: [0, -0.07 - i * 0.142, 0], bevel: 0.04 });
        f.box(0.1, 0.04, 0.1, dark, { ...o, p: [0, -0.585, 0], bevel: 0 });
      });
    }
    f.box(0.018, L, 0.156, dark, { p: [0, -L / 2 - 0.05, 0.002], bevel: 0 });
    f.box(0.26, 0.085, 0.15, color, { ...o, p: [0, -0.045, 0], bevel: 0.03 });
  } else {
    const arm = c.short ? 0.3 : 0.58;
    const [w, a] = [0.235, c.short ? 0.36 : 0.35];
    f.slab([[-0.09, 0], [0.09, 0], [0.25, -0.06], [a + 0.01, -arm + 0.05], [a - 0.085, -arm], [0.205, -0.25], [w, -L], [-w, -L], [-0.205, -0.25], [-a + 0.085, -arm], [-a - 0.01, -arm + 0.05], [-0.25, -0.06]].reverse(), 0.09, color, o);
    f.box(w * 2 + 0.004, 0.045, 0.098, dark, { ...o, p: [0, -L + 0.022, 0], bevel: 0 });
    if (c.yoke) f.box(0.4, 0.15, 0.096, dark, { ...o, p: [0, -0.14, 0], bevel: 0 });
    if (c.band) f.box(0.425, 0.1, 0.096, '#f2ede0', { ...o, p: [0, -0.3, 0], bevel: 0 });
    for (let i = 0; i < (c.stripes || 0); i++) for (const s of [-1, 1]) strut(f, [s * (0.262 + i * 0.022), -0.1, 0.04], [s * (0.335 + i * 0.014), -0.52, 0.04], 0.009, '#f2ede0', { seg: 3 });
    if (c.zip) f.box(0.018, L - 0.03, 0.1, '#d8d6d0', { mat: 'metal', p: [0, -L / 2, 0], bevel: 0 });
    if (c.open) f.slab([[-0.075, 0], [0.075, 0], [0.012, -L + 0.02], [-0.012, -L + 0.02]].reverse(), 0.098, shade(c.fur || color, 0.55), { ...o });
    if (c.collar) for (const s of [-1, 1]) f.slab([[0.015 * s, -0.015], [0.1 * s, 0.035], [0.15 * s, -0.06], [0.055 * s, c.open ? -0.24 : -0.09]].slice()[s > 0 ? 'slice' : 'reverse'](), 0.12, c.fur || shade(color, 1.15), { ...o });
  }
  if (c.hood) {
    lump(f, 0.13, shade(color, 0.86), [0, 0.0, -0.045], { ...o, s: [1.05, 0.8, 0.75] });
    if (c.fur) for (let i = 0; i < 7; i++) lump(f, 0.04, c.fur, [Math.cos((i / 6) * Math.PI) * 0.135, Math.sin((i / 6) * Math.PI) * 0.085 - 0.01, 0.03], { mat: 'cloth' });
  }
}

/** The same from the side, as most things hang: how thick it is comes from what it is made of. Answers with the room it takes. */
function sideways(f, piece, color, x) {
  const c = CUTS[piece.cut] || CUTS.zip;
  const o = { mat: STUFF[piece.stuff] || 'cloth' };
  const legs = piece.slot === LEGS;
  const [thick, L] = legs ? [0.05, 0.96] : [c.quilt ? 0.115 : 0.07, c.long];
  f.group([x + thick / 2, 0, 0], [0, 0, 0], () => {
    strut(f, [0, 0.07, 0], [0, -0.02, 0], 0.006, TONE.steel, { seg: 3, mat: 'metal' });
    if (legs) {
      f.box(0.016, 0.02, 0.3, '#8a6844', { mat: 'wood', p: [0, -0.03, 0], bevel: 0 });
      f.box(thick, L, 0.25, color, { ...o, p: [0, -0.03 - L / 2, 0], bevel: 0.015 });
      return;
    }
    f.group([0, 0, 0], [0, Math.PI / 2, 0], () => f.slab([[-0.07, 0], [0.07, 0], [0.22, -0.07], [0.225, -L], [-0.225, -L], [-0.22, -0.07]].reverse(), thick * 0.92, color, o));
    // The sleeve that looks into the room
    if (!c.bare) f.box(thick, c.short ? 0.22 : 0.54, 0.09, shade(color, 1.1), { ...o, p: [0, c.short ? -0.19 : -0.36, 0.215], r: [-0.06, 0, 0], bevel: 0.02 });
    if (c.quilt) for (let i = 1; i < Math.min(5, c.quilt); i++) f.box(thick * 1.02, 0.012, 0.1, shade(color, 0.6), { p: [0, -0.06 - i * 0.12, 0.222], bevel: 0 });
    if (c.fur) lump(f, 0.075, c.fur, [0, 0.01, 0.08], { mat: 'cloth', s: [0.7, 0.8, 1.2] });
    else if (c.hood) lump(f, 0.075, shade(color, 0.86), [0, 0, 0.05], { ...o, s: [0.7, 0.8, 1.2] });
  });
  return thick + 0.022;
}

function hat(f, piece, color, x) {
  const kind = STAND[piece.cut];
  if (kind) return hatStand(f, kind, color, x, 0, 0.045);
  f.group([x, 0, 0], null, () => {
    if (piece.cut === 'pigeon') {
      lump(f, 0.13, '#8790a8', [0, 0.13, 0], { mat: 'rubber', s: [0.92, 1.05, 1] });
      f.cyl(0.004, 0.035, 0.1, '#e8a43c', { p: [0, 0.11, 0.16], r: [Math.PI / 2, 0, 0], seg: 6, bevel: 0 });
      for (const s of [-1, 1]) f.ball(0.021, '#ffb43a', { p: [s * 0.093, 0.15, 0.062], seg: 6 }).ball(0.012, '#1c1a20', { p: [s * 0.108, 0.152, 0.07], seg: 5 });
    } else if (piece.cut === 'helmet') {
      f.ball(0.15, color, { mat: 'plastic', p: [0, 0.14, 0], s: [0.95, 1, 1.08], seg: 10, wet: 0.4 });
      f.box(0.2, 0.09, 0.06, '#1c1f26', { mat: 'glass', p: [0, 0.14, 0.135], bevel: 0.02, wet: 1 });
    } else for (let i = 0; i < 5; i++) f.cyl(0.03, 0.03, 0.14, color, { mat: 'plastic', p: [0, 0.03 + (i % 2) * 0.055, -0.09 + i * 0.045], r: [0, 0, Math.PI / 2], seg: 6 });
  });
  return undefined;
}

/** wardrobe: [{ id, color }], own: the player's own colour. An empty rail is drawn as well: somebody might want to fill it. */
export function rail(f, wardrobe, own) {
  const list = wardrobe.filter((o) => PIECES[o.id] && PIECES[o.id].price > 0).map((o) => ({ piece: PIECES[o.id], color: CLOTH[o.color]?.hex || own }))
    .sort((a, b) => b.piece.price - a.piece.price || a.piece.id - b.piece.id);
  const of = (slot) => list.filter((o) => o.piece.slot === slot);
  f.group([0, 0, -ROOM.half[1]], null, () => {
    for (const x of [X0, X1]) {
      strut(f, [x, BAR, 0], [x, BAR, 0.34], 0.012, TONE.iron, { seg: 5 });
      strut(f, [x, BAR - 0.2, 0.004], [x, BAR, 0.24], 0.009, TONE.iron, { seg: 4 });
      block(f, x - 0.02, x + 0.02, BAR - 0.26, BOARD, 0, 0.012, TONE.iron);
    }
    strut(f, [X0 - 0.05, BAR, 0.31], [X1 + 0.05, BAR, 0.31], 0.014, '#b98a3c', { mat: 'metal', seg: 6 });
    block(f, X0 - 0.06, X1 + 0.06, BOARD, BOARD + 0.028, 0, 0.3, '#8a6844', { mat: 'wood' });

    const [best, ...tops] = of(TOP);
    const rest = [...tops, ...of(LEGS)];
    if (best) {
      const chain = of(EXTRA).find((o) => o.piece.cut === 'chain');
      f.group([X0 + 0.36, BAR - 0.055, 0.4], [0, 0.1, 0], () => {
        strut(f, [0, 0.07, -0.09], [0, 0.06, 0], 0.006, TONE.steel, { seg: 3, mat: 'metal' });
        facing(f, best.piece, best.color);
        if (chain) f.torus(0.105, 0.0085, chain.piece.stuff === 'pearl' ? '#f4ecd8' : chain.color, { mat: 'metal', p: [0, -0.13, 0.085], r: [-0.25, 0, 0], s: [0.8, 1.25, 1], seg: 14, tseg: 4, glow: 0.12 });
      });
    }
    let x = best ? X0 + 0.74 : X0 + 0.12;
    f.group([0, BAR - 0.055, 0.29], null, () => {
      for (const o of rest) if (x < X1 - 0.1) x += sideways(f, o.piece, o.color, x);
      // One hanger waits for the next thing.
      if (x < X1 - 0.12) for (const [a, b] of [[[0, 0.07, 0], [0, 0, 0]], [[0, 0, 0], [0, -0.08, 0.19]], [[0, 0, 0], [0, -0.08, -0.19]], [[0, -0.08, 0.19], [0, -0.08, -0.19]]]) {
        strut(f, a.map((v, i) => v + (i ? 0 : x + 0.1)), b.map((v, i) => v + (i ? 0 : x + 0.1)), 0.007, '#8a6844', { mat: 'wood', seg: 3 });
      }
    });
    // Two pairs on the board, the others on the floor; the hats beside them.
    const pairs = of(FEET);
    const put = (o, at) => {
      for (const s of [-1, 1]) {
        shoe(f, [o.color, shade(o.color, o.piece.cut === 'runner' ? 1.5 : 0.7)], [at[0] + s * 0.055, at[1], at[2] + s * 0.012], [0, -Math.PI / 2 - 0.4, 0]);
        if (o.piece.cut === 'boot') f.box(0.1, 0.12, 0.1, o.color, { mat: 'leather', p: [at[0] + s * 0.055 - 0.02, at[1] + 0.17, at[2] - 0.07], bevel: 0.02 });
      }
    };
    pairs.slice(0, 2).forEach((o, i) => put(o, [X0 + 0.14 + i * 0.32, BOARD + 0.028, 0.15]));
    pairs.slice(2, 5).forEach((o, i) => put(o, [X0 + 0.86 + i * 0.27, 0, 0.24]));
    const from = X0 + (pairs.length > 1 ? 0.78 : pairs.length ? 0.48 : 0.14);
    of(HEAD).slice(0, Math.floor((X1 - from) / 0.29) + 1).forEach((o, i) => f.group([from + i * 0.29, BOARD + 0.028, 0.15], null, () => hat(f, o.piece, o.color, 0)));
  });
}
