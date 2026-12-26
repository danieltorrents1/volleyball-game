// Makes the people: eighteen faces and every piece of clothes, drawn in code (street/), without any files from elsewhere.
//   node tools/people/build.mjs [--only puffer,face-nan] [--out <folder>] [--roblox <folder>]
// Writes client/assets/wear/<name>.glb, or into the folder given with --out: a face is called face-<look>, a piece of clothes as
// in shared/wear.js. The page puts a person together from them (client/render/people/load.js). --roblox also writes a plain
// file of each, for Studio's importer. All together takes four minutes: start several at once with --only.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join as path } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SKIN_MID } from '../../client/render/people/tones.js';
import { PIECES, SLOTS } from '../../shared/wear.js';
import { blank } from './images.mjs';
import { PLAIN, cutMaps } from './flesh.mjs';
import { cuts, join, lighter, outline, seam, section, slice } from './mesh.mjs';
import { BONES, boneIndex } from './skeleton.mjs';
import { save } from './save.mjs';
import { ALL, bake, draw, follow, rest } from './street/index.mjs';

const args = process.argv.slice(2);
const option = (name) => { const i = args.indexOf(`--${name}`); return i < 0 ? null : args[i + 1]; };
const only = option('only')?.split(',');
const roblox = option('roblox');
const folder = option('out') || fileURLToPath(new URL('../../client/assets/wear', import.meta.url));

const SCALE = 185; // pixels to a metre of cloth
const SIZES = [1, 0.5, 0.27]; // of a mesh, seen from near, further away and far away
const HEADS = [1, 0.58, 0.28]; // of a face and what is on it: that is where people look
const FLESH = 56; // and of a cut in it
const LINING = [14, 6]; // pixels of the inside of clothes: dark on the left, a little light on the right
const PATCH = 6; // and of each plain colour that a cut has at the milder levels of blood
const FINE = 240; // directions in which the outline of a cut is measured
const EVEN = 10; // of these a lid uses so many, evenly spread, ...
const SIDES = 16; // ... and as many more as this, where the outline has its corners
const TAU = Math.PI * 2;
const HEAD = boneIndex('Head');

const CUTS = cuts(rest);
/** The cuts that the game makes. Wrist, ankle and waist only separate the segments. */
const REAL = CUTS.filter((c) => !['wrist', 'ankle', 'waist'].includes(c.kind));
const KINDS = [...new Set(REAL.map((c) => c.kind))];
const STAMPS = [...KINDS.map(flesh), lining(), plain()];
/** All of them in one picture, which everybody has: in the file of the hands. SPOTS: where each begins, and its width. */
const SPOTS = [...KINDS.map((_, i) => [2 + i * (FLESH + 4), 2, FLESH]), [KINDS.length * (FLESH + 4) + 2, 2, LINING[0]], [KINDS.length * (FLESH + 4) + 2, LINING[1] + 6, PATCH * 2]];
const SHEET = [Math.ceil((SPOTS.at(-2)[0] + LINING[0] + 2) / 16) * 16, FLESH + 4];
function sheet() {
  const [w, h] = SHEET;
  const [color, mask] = [blank(w, h, [20, 16, 18, 255]), blank(w, h, [0, 0, 220, 255])];
  STAMPS.forEach((s, n) => {
    const [x0, y0] = SPOTS[n];
    for (let y = -2; y < s.h + 2; y++) for (let x = -2; x < s.w + 2; x++) {
      const o = ((y0 + y) * w + x0 + x) * 4;
      const i = (Math.min(s.h - 1, Math.max(0, y)) * s.w + Math.min(s.w - 1, Math.max(0, x))) * 4;
      for (let k = 0; k < 3; k++) color.data[o + k] = s.color[i + k];
      mask.data[o] = 0;
      mask.data[o + 1] = s.skin ? s.skin[i] : 0;
      mask.data[o + 2] = s.rough[i];
    }
  });
  return { color, mask, w, h };
}

function flesh(kind) {
  const s = cutMaps(kind, FLESH);
  // Fresh meat is darker than the pictures in a book of anatomy.
  return { w: FLESH, h: FLESH, rough: s.rough, color: s.color.map((v, i) => (i % 4 === 3 ? v : v * 0.8)) };
}

function lining() {
  const [w, h] = LINING;
  const s = { w, h, color: new Uint8ClampedArray(w * h * 4), rough: new Uint8ClampedArray(w * h * 4) };
  for (let i = 0; i < w * h; i++) {
    const k = Math.max(0, Math.min(1, ((i % w) - 5) / 3));
    s.color.set([[6, 20], [4, 16], [5, 18]].map(([a, b]) => a + (b - a) * k), i * 4);
    s.rough[i * 4] = 240;
  }
  return s;
}

/** Cuts without flesh: on the left dark and shut (`mild`), on the right their own skin, as if they were solid like a shop window dummy (`off`). */
function plain() {
  const [w, h] = [PATCH * 2, PATCH];
  const s = { w, h, color: new Uint8ClampedArray(w * h * 4), rough: new Uint8ClampedArray(w * h * 4), skin: new Uint8ClampedArray(w * h * 4) };
  const dark = [1, 3, 5].map((i) => parseInt(PLAIN.slice(i, i + 2), 16));
  const own = 255 * SKIN_MID ** (1 / 2.2);
  for (let i = 0; i < w * h; i++) {
    const right = i % w >= PATCH;
    s.color.set(right ? [own, own, own] : dark, i * 4);
    s.skin[i * 4] = right ? 255 : 0;
    s.rough[i * 4] = right ? 110 : 190;
  }
  return s;
}

function make(key) {
  const t0 = Date.now();
  const { body, pieces: all, flats, morphs, goal, bleeds, long, extras } = draw(key);
  const pieces = all.filter((p) => !p.drawn.o.ghost);
  const ghosts = all.filter((p) => p.drawn.o.ghost);
  const when = (p) => p.drawn.o.when || '';
  const names = [...new Set(pieces.map(when))].sort();
  const parts = names.map((w) => ({ when: w, picture: bake(pieces.filter((p) => when(p) === w), flats.filter((f) => !f.o.when || f.o.when === w), SCALE, [...(w.includes('gown=whole') ? [] : ghosts), ...(w ? pieces.filter((p) => !when(p)) : [])]) }));
  const part = pieces.map((p) => names.indexOf(when(p)));
  if (key === 'hands') {
    parts.push({ when: '', picture: sheet() });
    // Where a lid finds its one colour when there is no blood: shut and dark (`mild`), or solid (`off`).
    const [x, y] = SPOTS.at(-1);
    extras.plains = [0.5, 1.5].map((k) => [(x + PATCH * k) / SHEET[0], (y + PATCH / 2) / SHEET[1]].map((v) => +v.toFixed(5)));
  }
  // Whatever hangs from the head on to the shoulders goes with the head.
  const hoods = new Set();
  pieces.forEach(({ drawn, weights }, k) => { if (typeof drawn.chain === 'function' && !drawn.chain.limb && weights.some((w, i) => w > 0.5 && i % BONES.length === HEAD)) hoods.add(k); });
  const m = slice(join(pieces), CUTS, hoods);
  const care = m.piece.map((k, v) => pieces[k].care(m.from[v]));
  // In a face the outline of an eye or a mouth counts for more than the light on it.
  const sizes = key.startsWith('face-') || PIECES.some((p) => p.key === key && SLOTS[p.slot] === 'head') ? HEADS : SIZES;
  const levels = lighter(m, sizes.map((g) => Math.round(g * goal)), care, m.piece.map((p) => pieces[p].until), key.startsWith('face-') || key === 'hands' ? 0 : 0.012, m.piece.map((p) => pieces[p].since));
  const skirt = long ? (pos) => { const w = new Float32Array(BONES.length); for (const [b, v] of follow('skirt', ...pos)) w[b] = v; return w; } : null;
  const files = save({ key, rest, m, pieces, levels, part, parts, lids: names.flatMap((w, i) => lids(body, m, pieces, hoods, levels[0], w, (k) => part[k] === i, w ? [] : bleeds)), morphs, alt: skirt, extras, roblox: !!roblox });
  mkdirSync(folder, { recursive: true });
  writeFileSync(path(folder, `${key}.glb`), files.web);
  if (roblox) { mkdirSync(roblox, { recursive: true }); writeFileSync(path(roblox, `${key}.glb`), files.roblox); }
  console.log(key.padEnd(10), files.note, `${((Date.now() - t0) / 1000).toFixed(1)} s`);
}

/**
 * Two lids for every cut that goes through this part, one on what falls and one on what stays: { name, when, flesh: how many of the
 * vertices are flesh, bone, pos, uv (pixels of `sheet`), normal, tris, weights }. The others are lining. bleeds: the cuts at which this
 * file is the one that brings the flesh; everything else worn there only closes itself.
 */
function lids(body, m, pieces, hoods, tris, when, mine, bleeds) {
  return REAL.flatMap((c) => {
    const limb = section(body.positions, body.faces, c, (v) => near(body, v, c));
    const flesh = outline(limb, limb.o, FINE, c);
    const skirt = (k) => [pieces[k].drawn.chain, pieces[k].drawn.chain.limb].includes('skirt'); // the lining, too
    const bleed = bleeds.includes(c.kind);
    if (!bleed && !seam(m, tris, c, limb, mine, hoods).lines.length) return [];
    // Towards the middle of the body a cut hip is wider than the leg: it fills the trousers.
    if (c.kind === 'hip' && bleed) outline(seam(m, tris, c, limb, (k) => mine(k) && !skirt(k)), limb.o, FINE, c).forEach((r, i) => { flesh[i] = Math.max(flesh[i], Math.min(r - 0.012, flesh[i] * 1.45)); });
    return [['CapUp', c.segment, -1], ['CapDown', c.stays, 1]].map(([end, bone, side]) => {
      // A gown goes round a cut knee at a distance: one looks past the flesh into it. A hood falls with the head.
      const cloth = seam(m, tris, c, limb, (k) => mine(k) && !(c.kind === 'knee' && skirt(k)) && !(side > 0 && hoods.has(k)), hoods);
      if (!bleed && !cloth.lines.length) return null;
      return { name: `${c.segment}_${end}`, when, bone, ...lid(c, limb, cloth, flesh, outline(cloth, limb.o, FINE, c), side, SPOTS[KINDS.indexOf(c.kind)], SPOTS[KINDS.length], bleed) };
    }).filter(Boolean);
  });
}

/** The flesh, and behind it a funnel of dark lining that begins at the edge of the clothes and runs into the limb. */
function lid(c, s, cloth, flesh, worn, side, [x, y, size], [lx, ly, lw], bleed) {
  const out = { pos: [], uv: [], normal: [], tris: [], weights: [] };
  const put = (r, i, deep, uv, w = null) => {
    const a = (i / FINE) * TAU;
    const [u, v] = [Math.cos(a) * r + s.o[0], Math.sin(a) * r + s.o[1]];
    out.pos.push(...[0, 1, 2].map((k) => c.p[k] + s.u[k] * u + s.w[k] * v - c.n[k] * side * deep));
    out.normal.push(...c.n.map((n) => n * side));
    out.uv.push(...uv);
    out.weights.push(w);
  };
  // Trousers under a long gown are pulled about at the knee by the other leg. There the flesh stays round, a little
  // smaller than they are, and goes with their middle.
  const other = c.mirror ? 'Right' : 'Left';
  const pulled = c.kind === 'knee' && cloth.ends.flat().some((w) => w.some((v, b) => v > 0.05 && BONES[b].name.startsWith(other)));
  if (pulled) flesh = flesh.map((r, i) => Math.min(r, worn[i]) * 0.9);
  const rim = flesh.map((r, i) => Math.max(r, worn[i]) + 0.001);
  const bare = flesh.map((r, i) => (rim[i] - r < 0.005 ? rim[i] - 0.001 : r));
  const mean = (l) => l.reduce((a, b) => a + b) / l.length;
  const list = corners(rim);
  // The edge of the funnel goes wherever the clothes go that it hangs on, and so does flesh that fills them to the edge.
  const goes = (i) => {
    if (!worn.by[i] || worn[i] < flesh[i] - 0.008) return null;
    const [l, t] = worn.by[i];
    const [a, b] = cloth.ends[l];
    return a.map((w, k) => w + (b[k] - w) * t);
  };
  const ways = list.map((i) => (pulled || rim[i] - bare[i] < 0.002 ? goes(i) : null));
  const middle = ways.every(Boolean) ? ways[0].map((_, k) => mean(ways.map((w) => w[k]))) : null;
  const filled = pulled ? ways.map(() => middle) : ways;
  // The picture has the front at the bottom and the outer side on the right.
  const turn = c.kind === 'neck' ? 1 : Math.sign(s.u[0] || 1) * (c.mirror ? 1 : -1);
  const at = (r, i) => { const a = (i / FINE) * TAU; return [x + size * (0.5 + 0.5 * r * Math.cos(a) * turn), y + size * (0.5 + 0.5 * r * Math.sin(a))]; };
  const dark = (px) => [lx + (lw * px) / LINING[0], ly + (lw * LINING[1]) / 2 / LINING[0]];
  put(0, 0, -0.0006, at(0, 0), middle);
  list.forEach((i, k) => put(bare[i], i, -0.0006, at(0.97, i), filled[k]));
  put(0, 0, Math.max(0.03, Math.min(0.14, 0.03 + (mean(rim) - mean(bare)))), dark(2.5), middle);
  for (const i of list) put(rim[i], i, 0.0008, dark(11), goes(i));
  const n = list.length;
  out.flesh = bleed ? n + 1 : 0;
  out.uv = out.uv.map((v, i) => v / SHEET[i % 2]);
  for (let i = 0; i < n; i++) for (const o of [0, n + 1]) out.tris.push(o, o + 1 + i, o + 1 + ((i + 1) % n));
  // Both lids look away from their own piece.
  const p = (v) => out.pos.slice(v * 3, v * 3 + 3);
  const [a, b, d] = [p(0), p(1), p(1 + (n >> 2))];
  const [e, f] = [b.map((v, k) => v - a[k]), d.map((v, k) => v - a[k])];
  if (((e[1] * f[2] - e[2] * f[1]) * c.n[0] + (e[2] * f[0] - e[0] * f[2]) * c.n[1] + (e[0] * f[1] - e[1] * f[0]) * c.n[2]) * side < 0) {
    for (let i = 0; i < out.tris.length; i += 3) [out.tris[i + 1], out.tris[i + 2]] = [out.tris[i + 2], out.tris[i + 1]];
  }
  if (!bleed) {
    // Only the lining.
    for (const [k, wide] of [['pos', 3], ['uv', 2], ['normal', 3], ['weights', 1]]) out[k] = out[k].slice((n + 1) * wide);
    out.tris = out.tris.filter((_, i) => i % 6 > 2).map((v) => v - n - 1);
  }
  return out;
}

/** Which of the FINE directions a lid uses: some all round, and those where the outline is furthest from a line between two of them. */
function corners(r) {
  const at = (i) => { const a = (i / FINE) * TAU; return [Math.cos(a) * r[i % FINE], Math.sin(a) * r[i % FINE]]; };
  const list = Array.from({ length: EVEN }, (_, i) => (i * FINE) / EVEN);
  while (list.length < SIDES) {
    let best = 0;
    let far = -1;
    for (let k = 0; k < list.length; k++) {
      const [i, j] = [list[k], k + 1 < list.length ? list[k + 1] : list[0] + FINE];
      const [a, b] = [at(i), at(j)];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-9;
      for (let q = i + 1; q < j; q++) {
        const p = at(q);
        const d = Math.abs((p[0] - a[0]) * (b[1] - a[1]) - (p[1] - a[1]) * (b[0] - a[0])) / l;
        if (d > far) [best, far] = [q % FINE, d];
      }
    }
    list.push(best);
    list.sort((a, b) => a - b);
  }
  return list;
}

/** Does vertex v of the bare limbs belong to the limb that cut c goes through? */
function near(m, v, c) {
  const p = m.positions;
  if (c.side && p[v * 3] * c.side < -0.0005) return false;
  let [d, w] = [0, 0];
  for (let k = 0; k < 3; k++) d += (p[v * 3 + k] - c.p[k]) * c.n[k];
  for (let b = 0; b < BONES.length; b++) if (c.gone[b]) w += m.weights[v * BONES.length + b];
  return Math.abs(d) < 0.09 && w > 0.015 && Math.hypot(p[v * 3] - c.p[0], p[v * 3 + 1] - c.p[1], p[v * 3 + 2] - c.p[2]) < 0.3;
}

for (const key of ALL) if (!only || only.includes(key)) make(key);
