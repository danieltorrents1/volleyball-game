// Makes client/assets/anatomy.glb: node tools/anatomy/build.mjs <folder>
//
// folder: where the build finds what it needs, in node_modules or side by side:
//   npm pack open-anatomy-3d  (0.1.0, the model, CC BY 4.0)  and  npm pack meshoptimizer  (its decoder and simplifier),
//   both unpacked; `npm install open-anatomy-3d meshoptimizer` does it in one go. Nothing of it is needed to play.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join as path, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { INSIDES, insideId } from '../../shared/anatomy.js';
import { FIT, ORIGIN, fist, fitted } from './fit.mjs';
import { glb } from './glb.mjs';
import { DRAWN, LIST, ribGristle } from './list.mjs';
import { atlas, png, SIZE, tileOf } from './paint.mjs';
import { cut, join, measured, mirror, normals, pack, pieces, settle, thin, weld, wrap } from './shape.mjs';
import { readSource } from './source.mjs';

const folder = resolve(process.argv[2] ?? '.');
const find = (name) => {
  const at = ['node_modules', '', 'npm'].flatMap((d) => [path(folder, d, name), path(folder, d, name, 'package')]).find((d) => existsSync(path(d, 'package.json')));
  if (!at) throw new Error(`${name} is not in ${folder}: npm install ${name}`);
  return at;
};
const { MeshoptDecoder, MeshoptSimplifier } = await import(pathToFileURL(path(find('meshoptimizer'), 'index.js')));
await MeshoptSimplifier.ready;
const source = await readSource(find('open-anatomy-3d'), MeshoptDecoder);

/** The game's eleven physical parts, by segment; the left ones are two further on. */
const PART = { Head: 0, UpperTorso: 1, LowerTorso: 2, UpperArm: 3, LowerArm: 4, Hand: 4, UpperLeg: 7, LowerLeg: 8, Foot: 8 };
const TILE_METRES = 0.16; // one tile covers this much of a body, so that fibres are as fine in a small muscle as in a big one

/**
 * UVs for the pieces of one structure: laid on flat across its two longest sides, fibres along the longest. No seams that way,
 * and the pieces match where they part.
 */
function painter(whole, tile) {
  const { lo, hi } = measured({ ...whole });
  const size = lo.map((v, k) => hi[k] - v);
  const [v, u] = [0, 1, 2].sort((a, b) => size[b] - size[a]);
  const t = tileOf(tile);
  return ({ positions: p }) => {
    const uvs = new Float32Array((p.length / 3) * 2);
    for (let i = 0; i < uvs.length / 2; i++) {
      uvs[i * 2] = t.u + (t.w * (p[i * 3 + u] - lo[u])) / Math.max(size[u], TILE_METRES);
      uvs[i * 2 + 1] = t.v + (t.w * (p[i * 3 + v] - lo[v])) / size[v];
    }
    return uvs;
  };
}

/** Shares of the triangles in list.mjs: bones best preserved, vessels and muscles are seen as a mass. */
const SHARE = { bone: 0.76, organ: 0.72, vessel: 0.72, muscle: 0.56, tendon: 0.62 };
/** What is folded into itself in the source and does not get simpler: made anew as one closed surface first. */
const CLOSED = { liver: 52, brain: 70, hindbrain: 34, larynx: 34, heart: 44 };
const closed = (m, fine) => {
  const soup = [...MeshoptSimplifier.remesh(new Uint32Array(m.index), new Float32Array(m.positions), 3, fine, ['Solve'])];
  return pieces(weld({ positions: soup, index: Array.from({ length: soup.length / 3 }, (_, i) => i) })).sort((a, b) => b.size - a.size)[0];
};

/** How many triangles each loose piece may keep: by its size, not by how finely the source drew it. */
function shares(bits, tris) {
  let [left, sum] = [tris, bits.reduce((n, c) => n + c.size ** 1.3, 0)];
  const own = new Map();
  for (const c of [...bits].sort((a, b) => a.tris / a.size ** 1.3 - b.tris / b.size ** 1.3)) {
    const n = Math.min(c.tris, Math.max(24, (left * c.size ** 1.3) / sum));
    own.set(c, n);
    left -= n;
    sum -= c.size ** 1.3;
  }
  return (c) => own.get(c);
}

const nodes = [];
/** Takes a finished structure of the right side or the middle to pieces by segment and adds them, on both sides if there are two. */
function add(o, mesh, pair) {
  const paint = painter(mesh, o.tile);
  let rest = { ...mesh, normals: normals(mesh) };
  for (const [segment, down] of o.cuts) {
    let piece = rest;
    if (down > -9) [piece, rest] = cut(rest, down);
    if (!piece.index.length) continue;
    const uvs = paint(piece);
    for (const side of pair ? [1, -1] : [0]) {
      const m = side < 0 ? mirror(piece) : piece;
      const key = o.split?.[segment] ?? o.key;
      const id = insideId(key, side);
      const at = [...ORIGIN[segment]];
      if (side < 0) at[0] = -at[0];
      const limb = !['Head', 'UpperTorso', 'LowerTorso'].includes(segment);
      const name = `${key}${side ? (side > 0 ? '_R' : '_L') : ''}`;
      nodes.push({
        name: nodes.some((n) => n.name === name) ? `${name}_${segment}` : name,
        at,
        positions: Float32Array.from(m.positions, (v, i) => v - at[i % 3]),
        normals: Float32Array.from(m.normals),
        uvs,
        index: Uint16Array.from(m.index),
        extras: {
          key, kind: o.kind, side, id, segment: limb ? `${side > 0 ? 'Right' : 'Left'}${segment}` : segment,
          part: PART[segment] + (side < 0 && limb ? 2 : 0), plain: id < 0 ? o.name.toLowerCase() : INSIDES[id].plain,
          ...(id < 0 && { name: o.name }),
        },
      });
    }
  }
}

const got = new Map();
/** The loose pieces of a structure of the source. */
const loose = (name) => {
  if (!got.has(name)) got.set(name, pieces(weld(source.get(name))));
  return got.get(name);
};
for (const o of LIST) {
  if (!o.cuts) continue;
  let bits = o.from.flatMap(loose).filter(o.pick ?? ((c) => c.size > 0.01));
  if (!bits.length) throw new Error(`nothing left of ${o.key}`);
  if (CLOSED[o.key]) bits = [closed(join(bits), CLOSED[o.key])];
  if (o.wrap) bits = [measured(wrap(bits))];
  const fit = FIT[o.fit ?? 'torso'];
  const keep = shares(bits, o.tris * SHARE[o.kind]);
  bits = bits.map((c) => fitted(thin(c, keep(c), MeshoptSimplifier), fit));
  if (o.gristle) bits = ribGristle(bits.map(measured));
  if (o.fist) bits = fist(bits.map(measured));
  add(o, join(bits), o.pair);
}
for (const o of DRAWN) add(o, join(o.meshes()), true);

/** The skin, for the chart: in shorts, with the shape under them smoothed away. */
{
  const o = LIST.find((x) => x.kind === 'skin');
  const outer = closed(join(o.from.flatMap(loose)), 250);
  const skin = settle(thin(outer, o.tris, MeshoptSimplifier), 60, (x, y, z) => (Math.abs(x) < 0.09 && y > 0.7 && y < 0.93 && z > -0.02 ? 0.6 : 0));
  // Limbs apart from the trunk, then each like the bones under it.
  const arm = (p) => -Math.abs(p[0]) < -0.15 - Math.max(0, 1.36 - p[1]) * 0.05 && p[1] < 1.45;
  const leg = (p) => p[1] < 0.93;
  const both = (fit) => (p) => {
    const q = fit([-Math.abs(p[0]), p[1], p[2]]);
    return [p[0] < 0 ? q[0] : -q[0], q[1], q[2]];
  };
  const fit = (p) => (arm(p) ? both(FIT.arm)(p) : leg(p) ? both(FIT.leg)(p) : FIT.torso(p));
  const body = fitted(skin, fit);
  // The arms hang beside the shorts and must not be cut with them.
  const arms = [];
  const trunk = [];
  for (let i = 0; i < skin.index.length; i += 3) {
    const f = skin.index.slice(i, i + 3);
    (f.some((v) => arm(skin.positions.slice(v * 3, v * 3 + 3))) ? arms : trunk).push(...f);
  }
  const n = normals(body);
  const [upper, below] = cut({ ...body, normals: n, index: trunk }, 1.02);
  const [middle, legs] = cut(below, 0.74);
  const bare = join([upper, legs, pack({ ...body, normals: n, index: arms })]);
  for (const [key, m] of [['skin', bare], ['shorts', middle]]) {
    const shorts = key === 'shorts';
    const positions = Float32Array.from(m.positions, (v, i) => v + (shorts ? m.normals[i] * 0.004 : 0));
    nodes.push({
      name: key, at: [0, 0, 0], positions, normals: Float32Array.from(m.normals), uvs: painter(body, shorts ? 'vein' : 'skin')(m), index: Uint16Array.from(m.index),
      extras: { key, kind: 'skin', side: 0, id: -1, segment: '', part: -1, plain: 'skin', name: 'Skin' },
    });
  }
}

// What a doctor would call the biggest mistakes, found by the machine: things that the rules know and the model lacks.
for (const o of INSIDES) if (!nodes.some((n) => n.extras.id === o.id)) throw new Error(`no mesh for ${o.key} ${o.side}`);
const out = path(dirname(fileURLToPath(import.meta.url)), '../../client/assets/anatomy.glb');
mkdirSync(dirname(out), { recursive: true });
const file = glb(nodes, png(atlas(), SIZE, SIZE), {
  generator: 'London Simulator, tools/anatomy/build.mjs',
  copyright: 'BodyParts3D (c) The Database Center for Life Science, CC BY 4.0; modified by open-anatomy-3d and by this game',
});
writeFileSync(out, file);
const tris = (list) => list.reduce((n, x) => n + x.index.length / 3, 0);
const kinds = [...new Set(nodes.map((n) => n.extras.kind))].map((k) => `${k} ${tris(nodes.filter((n) => n.extras.kind === k))}`);
console.log(`${nodes.length} meshes, ${tris(nodes)} triangles (${kinds.join(', ')}), biggest ${Math.max(...nodes.map((n) => n.index.length / 3))}, ${(file.length / 1e6).toFixed(2)} MB`);
