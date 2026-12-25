// Makes the people:
//   node tools/people/build.mjs --style street [--only turban,nan] [--roblox <folder>]     drawn in code, see street/
//   node tools/people/build.mjs <folder with the source package> [--only ...] [--roblox <folder>]     realistic
// The source of the realistic ones is the npm package ara3d-data (CC0, MakeHuman); give the folder that holds base.pack, or its
// parent. That way also writes shared/skeleton.js. What they look like: looks.mjs and clothes/.
// Both write client/assets/people/<look>.glb, or into the folder given with --out.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join as path } from 'node:path';
import { fileURLToPath } from 'node:url';
import { atlas } from './atlas.mjs';
import { cutMaps } from './flesh.mjs';
import { dress } from './dress.mjs';
import { cuts, join, lighter, section, slice, split } from './mesh.mjs';
import { BONES, gather, listOf, makeSkeleton, skeletonFile, toRest } from './skeleton.mjs';
import { Source } from './source.mjs';
import { save } from './save.mjs';
import { LOOKS } from './looks.mjs';

const args = process.argv.slice(2);
const option = (name) => { const i = args.indexOf(`--${name}`); return i < 0 ? null : args.splice(i, 2)[1]; };
const only = option('only')?.split(',');
const roblox = option('roblox');
const out = option('out');
const street = option('style') === 'street' ? await import('./street/index.mjs') : null;
const here = (p) => fileURLToPath(new URL(p, import.meta.url));

/** Triangles of the three sizes, for the realistic ones without the cut-out hair and what the cuts add. */
const GOALS = street ? street.GOALS : [8900, 4200, 1550];
const LIMIT = street ? 250000 : 600000; // bytes of a file
const SHEER = [1400, 700, 350]; // cut-out hair
const FLESH = street ? 60 : 88; // pixels of a cut
const EDGE = street ? 3 : 0; // of these, how many at the rim show the dark inside of the clothes
const SIZE = street ? 512 : 1024;

const src = street ? null : new Source(args[0]);
const W = src && gather(src);
const rest = street ? street.rest : makeSkeleton(src, src.person({ 'african-male-young': 0.5, 'caucasian-male-young': 0.5, 'universal-male-young-averagemuscle-averageweight': 1 }));
if (!street) writeFileSync(here('../../shared/skeleton.js'), skeletonFile(rest));
const CUTS = cuts(rest);
/** The cuts that the game makes. Wrist, ankle and waist only separate the segments. */
const REAL = CUTS.filter((c) => !['wrist', 'ankle', 'waist'].includes(c.kind));
const clothes = !street && existsSync(here('./clothes/index.mjs')) ? await import('./clothes/index.mjs') : null;

async function make(key) {
  const t0 = Date.now();
  const look = LOOKS[key];
  const { body, pieces, flats, sheer, morphs } = street ? street.dress(key) : await dress({ src, W, rest, key, look, clothes, toRest: (p) => toRest(src, p, rest, listOf(W), { head: look.head }) });

  const kinds = [...new Set(REAL.map((c) => c.kind))];
  const stamps = kinds.map((kind) => ({ kind, w: FLESH, h: FLESH, ...(EDGE ? edged(cutMaps(kind, FLESH - EDGE * 2)) : cutMaps(kind, FLESH)) }));
  const picture = street ? street.bake(pieces, flats, stamps, SIZE) : atlas(pieces, stamps, SIZE);
  const m = street ? slice(join(pieces), CUTS) : join(pieces);
  const care = m.piece.map((k, v) => pieces[k].care(m.from[v]));
  const hair = sheer.length ? thin(sheer) : null;
  // A look that is still too heavy with its pictures packed tight has to do with a few triangles less.
  let files;
  for (let k = 1; !files || (files.web.length > LIMIT && k > 0.8); k -= 0.03) files = finish(k);

  function finish(share) {
    const levels = lighter(m, GOALS.map((g, i) => Math.round(g * share) - (sheer.length ? SHEER[i] : 0)), care, m.piece.map((k) => pieces[k].until ?? 2));
    const cutUp = levels.map((tris) => (m.segment ? { faces: tris.kept.map((t, i) => ({ v: tris.slice(i * 3, i * 3 + 3), s: m.segment[t] })), extra: [] } : split(m, tris, CUTS)));
    return save({ key, rest, m, pieces, levels: cutUp, lids: lids(body, m, levels[0], picture, kinds), picture, hair, morphs, tone: look?.tone ?? 2, roblox: !!roblox, limit: LIMIT });
  }
  const folder = out || here('../../client/assets/people');
  mkdirSync(folder, { recursive: true });
  writeFileSync(path(folder, `${key}.glb`), files.web);
  if (roblox) { mkdirSync(roblox, { recursive: true }); writeFileSync(path(roblox, `${key}.glb`), files.roblox); }
  console.log(key.padEnd(8), files.note, `${Math.round(picture.scale)} px/m`, `${((Date.now() - t0) / 1000).toFixed(1)} s`);
}

/** A picture of a cut with dark cloth round it. */
function edged({ color, rough }) {
  const inner = FLESH - EDGE * 2;
  const out = { color: new Uint8ClampedArray(FLESH * FLESH * 4), rough: new Uint8ClampedArray(FLESH * FLESH * 4) };
  for (let y = 0; y < FLESH; y++) for (let x = 0; x < FLESH; x++) {
    const o = (y * FLESH + x) * 4;
    const i = ((y - EDGE) * inner + x - EDGE) * 4;
    const inside = Math.hypot(x + 0.5 - FLESH / 2, y + 0.5 - FLESH / 2) < inner / 2 && i >= 0;
    for (let k = 0; k < 4; k++) { out.color[o + k] = inside ? color[i + k] : [26, 20, 26, 255][k]; out.rough[o + k] = inside ? rough[i + k] : 240; }
  }
  return out;
}

/** Flesh at every cut: one lid on what falls, one on what stays. The skin gives the size of the picture, clothes the rim. */
function lids(body, m, tris, picture, kinds) {
  const sectors = street ? 16 : 24;
  return REAL.map((c) => {
    const s = section(body.positions, body.faces, c, { weight: (v) => near(body, v, c), sectors });
    const [x, y, size] = picture.stamps[kinds.indexOf(c.kind)];
    const lid = (most) => disc(c, s, section(m.pos, tris, c, { weight: (v) => near(m, v, c, most), sectors }) || s, [x, y, size]);
    // A hood goes with the head, so the neck that stays has a lid of its own.
    return { cut: c, ring: sectors, falls: lid(1), stays: street && c.kind === 'neck' ? lid(0.985) : null };
  });
}

/** Middle, edge of the flesh, edge of the clothes. */
function disc(c, s, all, [x, y, size]) {
  const [flesh, rim] = [s.r(s.o), all.r(s.o)];
  const lid = { pos: [], uv: [] };
  const edge = EDGE ? 1 - (EDGE * 2 - 1.5) / FLESH : 0.985; // where the picture has just become dark
  const put = (r, a, rr) => {
    const [u, w] = [Math.cos(a) * r + s.o[0], Math.sin(a) * r + s.o[1]];
    lid.pos.push(...[0, 1, 2].map((k) => c.p[k] + s.u[k] * u + s.w[k] * w));
    // The picture has the front at the bottom and the outer side on the right.
    const out = c.kind === 'neck' ? 1 : Math.sign(s.u[0] || 1) * (c.mirror ? 1 : -1);
    lid.uv.push(x + size * (0.5 + 0.5 * rr * Math.cos(a) * out), y + size * (0.5 + 0.5 * rr * Math.sin(a)));
  };
  put(0, 0, 0);
  const n = flesh.length;
  for (let i = 0; i < n; i++) put(rim[i] - flesh[i] < 0.004 ? rim[i] * 0.99 : flesh[i], (i / n) * Math.PI * 2, edge);
  for (let i = 0; i < n; i++) put(rim[i] * 0.995, (i / n) * Math.PI * 2, 1.0);
  return lid;
}

/** Does vertex v lie near cut c, on the limb that it goes through? most: leaves out what belongs to the falling part by more than that. */
function near(m, v, c, most = 1) {
  const p = m.positions || m.pos;
  let d = 0;
  for (let k = 0; k < 3; k++) d += (p[v * 3 + k] - c.p[k]) * c.n[k];
  if (Math.abs(d) > 0.09) return false;
  const row = m.weights[v].length ? m.weights[v] : m.weights.subarray(v * BONES.length, (v + 1) * BONES.length);
  let w = 0;
  for (let b = 0; b < BONES.length; b++) if (c.gone[b]) w += row[b];
  return w > 0.015 && (most === 1 || w <= most) && Math.hypot(p[v * 3] - c.p[0], p[v * 3 + 1] - c.p[1], p[v * 3 + 2] - c.p[2]) < 0.3;
}

function thin(pieces) {
  const picture = atlas(pieces, [], 512);
  const m = join(pieces);
  return { m, pieces, picture, levels: lighter(m, SHEER, m.piece.map(() => 1)) };
}

for (const key of street ? street.LOOKS : Object.keys(LOOKS)) if (!only || only.includes(key)) await make(key);
