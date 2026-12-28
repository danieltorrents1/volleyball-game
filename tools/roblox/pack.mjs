// Packs the real people and weapons into scripts for Roblox, tight and exact, to try them out in Studio before anything is uploaded.
//
//   node tools/roblox/pack.mjs <folder> [--people hood,cap] [--weapons bat,knife] [--level 0,1,2] [--px 256]
//   node tools/roblox/pack.mjs --numbers <what Studio printed>
//
// Without a list everybody and everything goes in; "none" leaves one of the two out. --level: the sizes of the people's meshes (0 is
// the finest), --px: how wide their pictures are. place/pack.luau reads what comes out, place/publish.luau makes real assets of it; the
// second line above takes their numbers over into assets.json. What has all its numbers there is packed no more.
//
// What comes out: `index`, a table in plain Luau that says what there is, and behind it numbers as text: compressed with zstd, which
// Roblox reads with EncodingService, in pieces of at most 199,000 characters. Every picture and every pool of corners is one lump.
//
// Two things happen here and nowhere else, in `placed` and `turned`: metres become studs (0.28 m each), and the front of a person,
// which is +z in the game, becomes -z, as Roblox has it. The world is not turned: figure.js says where a bone is, and that is where it
// goes. Only a body at rest is turned, together with its bones, so that its root part looks where the person looks.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';
import { HATS } from '../../shared/constants.js';
import { SKELETON } from '../../shared/skeleton.js';
import { WEAPON_LIST } from '../../shared/weapons.js';
import { HALVES } from '../../client/render/people/halves.js';
import { SKIN_MID, TONES } from '../../client/render/people/tones.js';
import { foxMesh } from '../../client/render/fox.js';
import { FOX_BONES } from '../../shared/fox.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
/** Numbers of what is published: { hood: { from: which numbers it was made of, near_skin: 123, ..., color: 124 }, ..., arms: {...} }. */
export const ASSETS = path.join(HERE, 'assets.json');
export const STUD = 0.28; // metres: https://create.roblox.com/docs/physics/units
/** Characters in one script. Studio takes 199,999, and the lines round the text need a few. */
const LONGEST = 199000;
/** Roblox: https://create.roblox.com/docs/reference/engine/classes/EditableMesh */
const MOST = { corners: 60000, triangles: 20000, bones: 4 };
/** The middle of the pelvis at rest: the root part sits there, and everything is measured from it. */
const MIDDLE = SKELETON[0].rest;

const placed = ([x, y, z]) => [-(x - MIDDLE[0]) / STUD, (y - MIDDLE[1]) / STUD, -(z - MIDDLE[2]) / STUD];
const turned = ([x, y, z]) => [-x, y, -z];
/** Half a turn about y, and then the rotation q. */
const front = ([x, y, z, w]) => [z, w, -x, -y];

// ---------------------------------------------------------------- where a body comes apart

const at = (name) => SKELETON.findIndex((b) => b.name === name);
/** All a mesh can hang on: the skeleton, and behind it the lower halves of the long bones. They lie on their bone until it breaks, see halves.js. */
const BONES = [...SKELETON, ...HALVES.map((b) => ({ ...SKELETON[b], name: `${SKELETON[b].name}_Half`, parent: b, whole: b }))];
/** part: the number in PART of shared/constants.js, root: the bone that falls, stays: the one it hung on, kind: of the flesh in it. */
export const CUTS = [['Head', 'neck'], ['RightUpperArm', 'shoulder'], ['RightLowerArm', 'elbow'], ['LeftUpperArm', 'shoulder'], ['LeftLowerArm', 'elbow'], ['RightUpperLeg', 'hip'], ['RightLowerLeg', 'knee'], ['LeftUpperLeg', 'hip'], ['LeftLowerLeg', 'knee']]
  .map(([name, kind]) => ({ name, kind, root: at(name), stays: SKELETON[at(name)].parent, part: SKELETON[at(name)].part }));
export const KINDS = ['neck', 'shoulder', 'elbow', 'hip', 'knee'];
/** Per cut and bone: does the bone fall? */
const FALLS = CUTS.map((c) => BONES.map((_, i) => { for (let k = i; k >= 0; k = BONES[k].parent) if (k === c.root) return true; return false; }));
/** The cuts between a segment and a bone, as bits of their parts. */
const between = (segment, bone) => CUTS.reduce((m, c, i) => (FALLS[i][segment] !== FALLS[i][bone] ? m | (1 << c.part) : m), 0);

// ---------------------------------------------------------------- pictures

/** PNG as { w, h, data: four bytes a pixel }. Eight bits, not interlaced: what images.mjs writes. */
export function png(b) {
  const [w, h, depth, type, , , woven] = [b.readUInt32BE(16), b.readUInt32BE(20), ...b.subarray(24, 29)];
  if (depth !== 8 || woven) throw new Error('a PNG with eight bits a channel, not interlaced, was expected');
  const many = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[type];
  const idat = [];
  let colors = null;
  let clear = null;
  for (let i = 8; i < b.length; i += 12 + b.readUInt32BE(i)) {
    const d = b.subarray(i + 8, i + 8 + b.readUInt32BE(i));
    const what = b.toString('latin1', i + 4, i + 8);
    if (what === 'IDAT') idat.push(d);
    else if (what === 'PLTE') colors = d;
    else if (what === 'tRNS') clear = d;
  }
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const line = w * many;
  const px = new Uint8Array(line * h);
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    const how = raw[y * (line + 1)];
    for (let x = 0; x < line; x++) {
      const [l, u, ul] = [x >= many ? px[y * line + x - many] : 0, y ? px[(y - 1) * line + x] : 0, x >= many && y ? px[(y - 1) * line + x - many] : 0];
      const p = l + u - ul;
      const [a, c, d] = [Math.abs(p - l), Math.abs(p - u), Math.abs(p - ul)];
      px[y * line + x] = raw[y * (line + 1) + 1 + x] + [0, l, u, (l + u) >> 1, a <= c && a <= d ? l : c <= d ? u : ul][how];
    }
    for (let x = 0; x < w; x++) {
      const s = px.subarray(y * line + x * many, y * line + x * many + many);
      const c = type === 3 ? [...colors.subarray(s[0] * 3, s[0] * 3 + 3), clear?.[s[0]] ?? 255] : many < 3 ? [s[0], s[0], s[0], s[1] ?? 255] : [s[0], s[1], s[2], s[3] ?? 255];
      data.set(c, (y * w + x) * 4);
    }
  }
  return { w, h, data };
}

const ZIG = [0, 1, 8, 16, 9, 2, 3, 10, 17, 24, 32, 25, 18, 11, 4, 5, 12, 19, 26, 33, 40, 48, 41, 34, 27, 20, 13, 6, 7, 14, 21, 28, 35, 42, 49, 56, 57, 50, 43, 36, 29, 22, 15, 23, 30, 37, 44, 51, 58, 59, 52, 45, 38, 31, 39, 46, 53, 60, 61, 54, 47, 55, 62, 63];
const COS = Float64Array.from({ length: 64 }, (_, i) => Math.cos(((2 * (i >> 3) + 1) * (i & 7) * Math.PI) / 16) * ((i & 7) === 0 ? Math.SQRT1_2 : 1) * 0.5);

/** Baseline JPEG as { w, h, data: four bytes a pixel }: no dependency, and the same numbers on every machine. */
export function jpeg(b) {
  const [quant, codes] = [[], []];
  let [w, h, parts, i] = [0, 0, [], 2];
  for (;;) {
    const mark = b[i + 1];
    const end = i + 2 + b.readUInt16BE(i + 2);
    let k = i + 4;
    if (mark === 0xdb) while (k < end) { const q = (quant[b[k] & 15] = new Float64Array(64)); const wide = b[k++] >> 4; for (let z = 0; z < 64; z++, k += 1 + wide) q[ZIG[z]] = wide ? b.readUInt16BE(k) : b[k]; }
    else if (mark === 0xc4) {
      while (k < end) {
        const t = { least: [], most: [], from: [], list: null };
        const id = b[k++];
        for (let l = 0, code = 0, n = 0; l < 16; l++) { t.least[l] = code; t.from[l] = n; code += b[k + l]; n += b[k + l]; t.most[l] = code; code *= 2; if (l === 15) { t.list = b.subarray(k + 16, k + 16 + n); k += 16 + n; } }
        codes[id] = t;
      }
    } else if (mark === 0xc0) {
      [h, w] = [b.readUInt16BE(k + 1), b.readUInt16BE(k + 3)];
      parts = Array.from({ length: b[k + 5] }, (_, c) => ({ id: b[k + 6 + c * 3], x: b[k + 7 + c * 3] >> 4, y: b[k + 7 + c * 3] & 15, q: b[k + 8 + c * 3], dc: 0 }));
    } else if (mark === 0xda) {
      parts.forEach((p, c) => { p.huff = b[k + 2 + c * 2]; });
      i = end;
      break;
    } else if (mark > 0xc0 && mark < 0xd0 && mark !== 0xc8 && mark !== 0xcc) throw new Error('only baseline JPEG is read here');
    i = end;
  }
  const [bx, by] = [Math.max(...parts.map((p) => p.x)), Math.max(...parts.map((p) => p.y))];
  const [across, down] = [Math.ceil(w / (8 * bx)), Math.ceil(h / (8 * by))];
  for (const p of parts) { p.w = across * p.x * 8; p.px = new Float64Array(p.w * down * p.y * 8); }
  let [bits, have] = [0, 0];
  const take = (n) => {
    while (have < n) { const v = b[i++]; if (v === 0xff && b[i] === 0) i++; bits = ((bits << 8) | v) & 0xffffff; have += 8; }
    have -= n;
    return (bits >> have) & ((1 << n) - 1);
  };
  const next = (t) => { for (let l = 0, code = 0; l < 16; l++) { code = code * 2 + take(1); if (code < t.most[l]) return t.list[t.from[l] + code - t.least[l]]; } throw new Error('a JPEG that is broken'); };
  const value = (n) => { if (!n) return 0; const v = n > 8 ? (take(n - 8) << 8) | take(8) : take(n); return v < 1 << (n - 1) ? v - (1 << n) + 1 : v; };
  const [f, g] = [new Float64Array(64), new Float64Array(64)];
  for (let my = 0; my < down; my++) for (let mx = 0; mx < across; mx++) for (const p of parts) for (let v = 0; v < p.y; v++) for (let u = 0; u < p.x; u++) {
    const q = quant[p.q];
    f.fill(0);
    p.dc += value(next(codes[p.huff >> 4]));
    f[0] = p.dc * q[0];
    for (let z = 1; z < 64; z++) { const s = next(codes[16 + (p.huff & 15)]); if (!s) break; z += s >> 4; if (s & 15) f[ZIG[z]] = value(s & 15) * q[ZIG[z]]; }
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { let s = 0; for (let c = 0; c < 8; c++) s += f[y * 8 + c] * COS[x * 8 + c]; g[y * 8 + x] = s; }
    for (let x = 0; x < 8; x++) for (let y = 0; y < 8; y++) { let s = 0; for (let c = 0; c < 8; c++) s += g[c * 8 + x] * COS[y * 8 + c]; p.px[((my * p.y + v) * 8 + y) * p.w + (mx * p.x + u) * 8 + x] = s + 128; }
  }
  const data = new Uint8ClampedArray(w * h * 4);
  // Colour is kept at half the size: between its pixels it is blended, as browsers do.
  const of = (p, x, y) => {
    const [sx, sy] = [Math.max(0, ((x + 0.5) * p.x) / bx - 0.5), Math.max(0, ((y + 0.5) * p.y) / by - 0.5)];
    const [x0, y0] = [Math.floor(sx), Math.floor(sy)];
    const [x1, y1] = [Math.min(p.w - 1, x0 + 1), Math.min(p.px.length / p.w - 1, y0 + 1)];
    const [a, c] = [sx - x0, sy - y0];
    return (p.px[y0 * p.w + x0] * (1 - a) + p.px[y0 * p.w + x1] * a) * (1 - c) + (p.px[y1 * p.w + x0] * (1 - a) + p.px[y1 * p.w + x1] * a) * c;
  };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const [Y, B, R] = parts.map((p) => of(p, x, y));
    data.set(parts.length < 3 ? [Y, Y, Y, 255] : [Y + 1.402 * (R - 128), Y - 0.344136 * (B - 128) - 0.714136 * (R - 128), Y + 1.772 * (B - 128), 255], (y * w + x) * 4);
  }
  return { w, h, data };
}

// ---------------------------------------------------------------- a person

const linear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const srgb = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
/**
 * A tint on Roblox can only make things darker, but pale skin is lighter than the skin in the pictures. So they are painted this much
 * lighter here, and place/body.luau tints that much darker.
 */
export const LIGHTER = 1.4;

/** What load.js asks of a browser: files, pictures, and something to lay them on. Returns how to take it back. */
function pretend() {
  const mine = {
    fetch: async (url) => new Response(readFileSync(fileURLToPath(url))),
    createImageBitmap: async (blob) => {
      const { w: width, h: height, data } = (blob.type === 'image/png' ? png : jpeg)(Buffer.from(await blob.arrayBuffer()));
      return { width, height, data, close() {} };
    },
    document: {
      createElement() {
        const canvas = { width: 0, height: 0, data: null, getContext: () => ({ drawImage: draw }) };
        const draw = (from, x, y, w, h) => {
          canvas.data ??= new Uint8ClampedArray(canvas.width * canvas.height * 4);
          if (from.width !== w || from.height !== h) throw new Error('a piece of clothes whose picture has another size than it says');
          for (let r = 0; r < h; r++) canvas.data.set(from.data.subarray(r * w * 4, (r + 1) * w * 4), ((y + r) * canvas.width + x) * 4);
        };
        return canvas;
      },
    },
  };
  const real = Object.fromEntries(Object.keys(mine).map((k) => [k, globalThis[k]]));
  Object.assign(globalThis, mine);
  return () => Object.assign(globalThis, real);
}

/**
 * Somebody, put together by the page's own tailor (client/render/people/load.js): so they wear the same in both worlds, whatever is
 * changed there. who: { hat: number in HATS, wear: an outfit packed as in shared/wear.js, or nothing for what that look wears }.
 * Metres, front +z; for every corner the segment it belongs to, and whose colour it has: null for the player's own, or linear.
 */
export async function readPerson(who) {
  const { REACH: metres, loadLook, outfitFor } = await import('../../client/render/people/load.js');
  if (!(metres > 0)) throw new Error('client/render/people/load.js no longer says what the whole numbers of the files stand for (REACH)');
  const { CLOTH, PIECES } = await import('../../shared/wear.js');
  const back = pretend();
  let look;
  try {
    look = await loadLook(who);
  } finally {
    back();
  }
  const REACH = metres / 32767;
  const a = look.attributes;
  const three = (x, by) => Float64Array.from({ length: x.length * 0.75 }, (_, i) => x[Math.floor(i / 3) * 4 + (i % 3)] * by);
  const picture = ({ image: { width: w, height: h, data } }) => ({ w, h, data });
  const bleeds = (v) => look.flesh.some(([from, to]) => v >= from && v < to);
  const split = (list, f) => { const out = []; for (let i = 0; i < list.length; i += 3) if (f(list[i])) out.push(list[i], list[i + 1], list[i + 2]); return out; };
  const hex = (h) => [1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2);
  return {
    key: HATS[who.hat].key, n: look.segments.length, pos: three(a.position.array, REACH), nor: three(a.normal.array, 1 / 127), uv: Array.from(a.uv.array, (v) => v / 65535),
    joints: a.skinIndex.array, weights: a.skinWeight.array, segment: look.segments, owner: look.owner,
    faith: [false, false, ...outfitFor(who).map((o) => PIECES[o.id].faith)],
    dyes: [null, null, ...outfitFor(who).map((o) => (CLOTH[o.color].key === 'main' ? null : hex(CLOTH[o.color].hex)))],
    levels: look.ranges.map((r) => Array.from(look.index.array.subarray(r.start, r.start + r.count))),
    lids: [...look.lids].map(([name, corners]) => {
      const [falls, end] = name.split('_');
      return { cut: CUTS.findIndex((c) => c.name === falls), up: end === 'CapUp', flesh: split(corners, bleeds), lining: split(corners, (v) => !bleeds(v)) };
    }),
    moods: look.morphs.map((m, i) => ({ name: MOODS[i], at: Array.from(m.at), by: Array.from(m.by, (v) => v * REACH) })),
    hem: look.fit.hem || 0, color: picture(look.color), mask: picture(look.mask),
  };
}
/** The bone in the middle of each part of the body (PART in shared/constants.js): blood on their clothes hangs on it. The same list is in body.luau. */
export const MIDDLES = ['Head', 'UpperTorso', 'LowerTorso', 'RightUpperArm', 'RightLowerArm', 'LeftUpperArm', 'LeftLowerArm', 'RightUpperLeg', 'RightLowerLeg', 'LeftUpperLeg', 'LeftLowerLeg'];
/** So many heights along a bone, so many directions round it, and what the distances are counted in, in metres. */
export const ROUND = { high: 8, round: 16, unit: 0.002 };
/**
 * How far out somebody's clothes are, so that blood lies on them and neither under nor before them: per part of the body
 * [from, to: metres along the bone, then for every height and direction the distance from its middle in units].
 * 0 where the outermost thing is worn for faith: no blood is ever to be seen on that.
 */
export function clothes(p) {
  const list = p.levels[0];
  return MIDDLES.map((name, part) => {
    const bone = SKELETON.findIndex((b) => b.name === name);
    const { q: [x, y, z, w], rest } = SKELETON[bone];
    const r = [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)];
    const local = (v) => { const d = [0, 1, 2].map((i) => p.pos[v * 3 + i] - rest[i]); return [0, 1, 2].map((i) => r[i] * d[0] + r[3 + i] * d[1] + r[6 + i] * d[2]); };
    const share = (v) => { let s = 0; for (let k = 0; k < 4; k++) { const j = p.joints[v * 4 + k]; if ((j < SKELETON.length ? j : HALVES[j - SKELETON.length]) === bone) s += p.weights[v * 4 + k]; } return s / 255; };
    const mine = [];
    let [from, to] = [1, -1];
    for (let i = 0; i < list.length; i += 3) {
      const t = list.slice(i, i + 3);
      const s = t.map(share);
      const spare = p.faith[p.owner[t[0]]];
      // A gown hangs loose round the legs and on none of them.
      if (Math.max(...s) < 0.3 && !(spare && (part === 2 || part >= 7))) continue;
      const at = t.map(local);
      at.forEach((c, k) => { if (s[k] > 0.6) [from, to] = [Math.min(from, c[1]), Math.max(to, c[1])]; });
      mine.push({ at, spare });
    }
    const { high, round, unit } = ROUND;
    const far = new Float64Array(high * round);
    const clean = new Uint8Array(high * round);
    for (const { at, spare } of mine) for (let h = 0; h < high; h++) {
      const y0 = from + ((h + 0.5) / high) * (to - from);
      // Where the triangle crosses this height there is a line; every direction that meets it is as far out as that.
      const ends = [];
      for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) {
        const [u, v] = [at[a], at[b]];
        if ((u[1] - y0) * (v[1] - y0) >= 0) continue;
        const k = (y0 - u[1]) / (v[1] - u[1]);
        ends.push([u[0] + (v[0] - u[0]) * k, u[2] + (v[2] - u[2]) * k]);
      }
      if (ends.length < 2) continue;
      const [[ax, az], [bx, bz]] = ends;
      for (let d = 0; d < round; d++) {
        const [wx, wz] = [Math.sin((d / round) * 2 * Math.PI), Math.cos((d / round) * 2 * Math.PI)];
        const det = wx * (bz - az) - wz * (bx - ax);
        if (Math.abs(det) < 1e-9) continue;
        const t = (ax * (bz - az) - az * (bx - ax)) / det;
        const s = (ax * wz - az * wx) / det;
        if (t > far[h * round + d] && t < (part <= 2 || spare ? 0.34 : 0.17) && s >= 0 && s <= 1) { far[h * round + d] = t; clean[h * round + d] = spare ? 1 : 0; }
      }
    }
    // Where nothing was met (an open sleeve, the crown of a head) the neighbours say it.
    const told = Array.from(far, (v, i) => (v ? v : [1, -1, round, -round].map((o) => far[i + o] || 0).reduce((m, x) => Math.max(m, x), 0) || (part <= 2 ? 0.13 : 0.055)));
    return [+from.toFixed(3), +to.toFixed(3), ...told.map((v, i) => (clean[i] ? 0 : Math.round(v / unit)))];
  });
}

/** As in load.js: what a face can do. */
const MOODS = ['shutLeft', 'shutRight', 'open', 'angry', 'pain', 'teeth', 'gazeLeft', 'gazeUp'];

/** Skin or cloth, for each triangle: whichever tint shows on it in the picture. Cloth that has a colour of its own needs none. */
function tintOf(p, a, b, c) {
  const { w, h, data } = p.mask;
  let [skin, dye] = [0, 0];
  for (let i = 0; i < 6; i++) for (let j = 0; i + j < 6; j++) {
    const [u, v] = [(i + 0.3) / 6, (j + 0.3) / 6];
    const pick = (k) => p.uv[a * 2 + k] * u + p.uv[b * 2 + k] * v + p.uv[c * 2 + k] * (1 - u - v);
    const o = (Math.min(h - 1, Math.floor(pick(1) * h)) * w + Math.min(w - 1, Math.floor(pick(0) * w))) * 4;
    dye += data[o];
    skin += data[o + 1];
  }
  return skin > (p.dyes[p.owner[a]] ? 0 : dye) ? 'skin' : 'cloth';
}

/** Whose each pixel of the picture is: the pieces are laid out side by side, and what lies between them belongs to the nearest. */
function owners(p) {
  const { w, h } = p.color;
  const who = new Uint8Array(w * h);
  for (const list of [...p.levels, ...p.lids.map((l) => [...l.flesh, ...l.lining])]) for (let i = 0; i < list.length; i += 3) {
    const [x, y] = [0, 1].map((k) => [0, 1, 2].map((c) => p.uv[list[i + c] * 2 + k] * (k ? h : w)));
    const area = (x[1] - x[0]) * (y[2] - y[0]) - (x[2] - x[0]) * (y[1] - y[0]) || 1e-9;
    for (let py = Math.max(0, Math.floor(Math.min(...y))); py < Math.min(h, Math.max(...y) + 1); py++) for (let px = Math.max(0, Math.floor(Math.min(...x))); px < Math.min(w, Math.max(...x) + 1); px++) {
      const u = ((x[1] - px - 0.5) * (y[2] - py - 0.5) - (x[2] - px - 0.5) * (y[1] - py - 0.5)) / area;
      const v = ((x[2] - px - 0.5) * (y[0] - py - 0.5) - (x[0] - px - 0.5) * (y[2] - py - 0.5)) / area;
      if (u > -0.02 && v > -0.02 && u + v < 1.02) who[py * w + px] = p.owner[list[i]] + 1;
    }
  }
  let edge = [];
  for (let i = 0; i < who.length; i++) if (who[i]) edge.push(i);
  while (edge.length) {
    const next = [];
    for (const i of edge) for (const j of [i % w ? i - 1 : i, (i + 1) % w ? i + 1 : i, i - w, i + w]) if (j >= 0 && j < who.length && !who[j]) { who[j] = who[i]; next.push(j); }
    edge = next;
  }
  return who;
}

/** Where each stamp of flesh lies in the picture: the middle of a lid is its middle, and the rim lies on 97 hundredths of its circle. */
function stampOf(p, lid) {
  const [m, r] = [Math.min(...lid.flesh), Math.max(...lid.flesh)];
  const [x, y] = [p.uv[m * 2], p.uv[m * 2 + 1]];
  return { x, y, half: Math.hypot((p.uv[r * 2] - x) * p.color.w, (p.uv[r * 2 + 1] - y) * p.color.h) / 0.97 };
}

/**
 * The picture as Roblox wants it: the colour, and in the alpha how much of the tint shows (AlphaMode.TintMask); and how rough it is.
 * Clothes in a colour of their own are painted in it here, only what has the player's colour is left to the tint. The flesh of the cuts
 * is wiped out: no picture that is uploaded shows any. It is painted in the game, by tools/people/flesh.mjs in Luau.
 */
function pictures(p, px) {
  const { w, h } = p.color;
  const [color, mask] = [p.color.data.slice(), p.mask.data];
  const who = owners(p);
  for (const l of p.lids) {
    if (!l.flesh.length) continue;
    const s = stampOf(p, l);
    const [x, y, half] = [s.x * w, s.y * h, s.half + 3];
    for (let j = Math.max(0, Math.floor(y - half)); j < Math.min(h, y + half); j++) for (let i = Math.max(0, Math.floor(x - half)); i < Math.min(w, x + half); i++) color.set([24, 22, 24], (j * w + i) * 4);
  }
  // The height is a multiple of eight: a fourth of it can still be halved for the picture of the roughness.
  const step = Math.max(1, Math.min(4, Math.round(w / px)));
  const [W, H] = [w / step, h / step];
  const out = { color: Buffer.alloc(W * H * 4), rough: Buffer.alloc((W / 2) * (H / 2) * 4) };
  const rough = new Float64Array((W / 2) * (H / 2));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let [r, t] = [0, 0];
    const c = [0, 0, 0];
    for (let j = 0; j < step; j++) for (let i = 0; i < step; i++) {
      const o = (y * step + j) * w + x * step + i;
      const [red, skin] = [mask[o * 4] / 255, mask[o * 4 + 1] / 255];
      const dye = p.dyes[who[o] - 1];
      // Between skin and what is not skin the share is chosen so that every tone comes out as on the page.
      const share = (LIGHTER * skin) / (1 - skin + LIGHTER * skin);
      for (let k = 0; k < 3; k++) c[k] += linear(color[o * 4 + k] / 255) * (1 - skin + LIGHTER * skin) * (dye ? 1 - red + red * dye[k] : 1);
      t += Math.max(dye ? 0 : red, share);
      r += mask[o * 4 + 2];
    }
    const n = step * step;
    const o = (y * W + x) * 4;
    for (let k = 0; k < 3; k++) out.color[o + k] = Math.round(255 * srgb(Math.min(1, c[k] / n)));
    out.color[o + 3] = Math.round((255 * t) / n);
    rough[(y >> 1) * (W / 2) + (x >> 1)] += r / n / 4;
  }
  rough.forEach((v, i) => out.rough.set([v, v, v, 255], i * 4));
  return { px: [W, H], color: out.color, roughPx: [W / 2, H / 2], rough: out.rough };
}

/**
 * A face moves by bones, because Roblox has no morphs: each of these pulls the skin round it along, and every mood moves each bone a
 * little. Which corner hangs on which bone and how far a mood moves it is worked out from the morphs, by turns, until both fit.
 * A lid lies close against the eyeball: a few millimetres too deep and the white shows through it, while nobody sees them in a snarl.
 * So a closed eye counts for more: care, per mood.
 * Returns { moves: per bone and mood three metres, on: corner -> [[bone, share], ...], worst, mean: what is wrong with it, in metres }.
 */
export function faceBones(p, many = 24, care = p.moods.map((m) => (m.name.startsWith('shut') ? 2 : 1))) {
  const M = p.moods.length;
  const who = new Map();
  p.moods.forEach((m, k) => m.at.forEach((v, i) => {
    if (!who.has(v)) who.set(v, new Float64Array(M * 3));
    who.get(v).set([0, 1, 2].map((c) => m.by[i * 3 + c] * care[k]), k * 3);
  }));
  const corners = [...who.keys()].sort((a, b) => a - b);
  if (!corners.length) return { moves: [], on: new Map(), worst: 0, mean: 0 };
  const D = M * 3;
  const want = corners.map((v) => who.get(v));
  const dot = (a, b) => { let s = 0; for (let i = 0; i < D; i++) s += a[i] * b[i]; return s; };
  // To begin with, the corners that are furthest from what the bones so far can do.
  const bones = [];
  let left = want.map((x) => Float64Array.from(x));
  for (let k = 0; k < many; k++) {
    let best = 0;
    left.forEach((x, i) => { if (dot(x, x) > dot(left[best], left[best])) best = i; });
    if (dot(left[best], left[best]) < 1e-8) break;
    bones.push(Float64Array.from(want[best]));
    left = want.map((x, i) => rest(x, shares(x, bones), left[i]));
  }
  function rest(x, on, out) { out.set(x); for (const [b, s] of on) for (let i = 0; i < D; i++) out[i] -= bones[b][i] * s; return out; }
  /** The best three bones for a corner, never pushing and never more than all of it. */
  function shares(x, list) {
    let best = { e: dot(x, x), on: [] };
    const pick = (on) => {
      if (on.some(([, s]) => s <= 0.004)) return;
      const sum = on.reduce((s, [, v]) => s + v, 0);
      const fair = sum > 1 ? on.map(([b, v]) => [b, v / sum]) : on;
      let e = 0;
      for (let i = 0; i < D; i++) { let d = x[i]; for (const [b, s] of fair) d -= list[b][i] * s; e += d * d; }
      if (e < best.e - 1e-12) best = { e, on: fair };
    };
    const hope = list.map((b, i) => [i, dot(x, b), dot(b, b)]).filter(([, d]) => d > 0).sort((a, b) => (b[1] * b[1]) / b[2] - (a[1] * a[1]) / a[2]).slice(0, 7);
    hope.forEach(([a, xa, aa], i) => {
      pick([[a, xa / aa]]);
      hope.slice(i + 1).forEach(([b, xb, bb], j) => {
        const ab = dot(list[a], list[b]);
        const det = aa * bb - ab * ab;
        if (det > 1e-14) pick([[a, (xa * bb - xb * ab) / det], [b, (xb * aa - xa * ab) / det]]);
        for (const [c, xc, cc] of hope.slice(i + j + 2)) {
          const [ac, bc] = [dot(list[a], list[c]), dot(list[b], list[c])];
          const d3 = aa * (bb * cc - bc * bc) - ab * (ab * cc - bc * ac) + ac * (ab * bc - bb * ac);
          if (d3 < 1e-20) continue;
          pick([[a, (xa * (bb * cc - bc * bc) - ab * (xb * cc - bc * xc) + ac * (xb * bc - bb * xc)) / d3], [b, (aa * (xb * cc - bc * xc) - xa * (ab * cc - bc * ac) + ac * (ab * xc - xb * ac)) / d3], [c, (aa * (bb * xc - xb * bc) - ab * (ab * xc - xb * ac) + xa * (ab * bc - bb * ac)) / d3]]);
        }
      });
    });
    return best.on;
  }
  let on = [];
  for (let turn = 0; turn < 24; turn++) {
    on = want.map((x) => shares(x, bones));
    // Now the bones again, each in its turn against what the others leave.
    for (let again = 0; again < 4; again++) for (let b = 0; b < bones.length; b++) {
      const sum = new Float64Array(D);
      let weight = 1e-9;
      on.forEach((list, i) => {
        const mine = list.find(([x]) => x === b);
        if (!mine) return;
        weight += mine[1] * mine[1];
        for (let k = 0; k < D; k++) { let d = want[i][k]; for (const [o, s] of list) if (o !== b) d -= bones[o][k] * s; sum[k] += d * mine[1]; }
      });
      if (weight > 1e-6) for (let k = 0; k < D; k++) bones[b][k] = sum[k] / weight;
    }
  }
  on = want.map((x) => shares(x, bones));
  let [worst, sum] = [0, 0];
  want.forEach((x, i) => {
    const d = rest(x, on[i], new Float64Array(D));
    for (let m = 0; m < M; m++) { const e = Math.hypot(d[m * 3], d[m * 3 + 1], d[m * 3 + 2]) / care[m]; worst = Math.max(worst, e); sum += e; }
  });
  for (const b of bones) for (let i = 0; i < D; i++) b[i] /= care[Math.floor(i / 3)];
  return { moves: bones, on: new Map(corners.map((v, i) => [v, on[i]])), worst, mean: sum / want.length / M };
}

/** Four bytes a joint, that add up to 255. list: [[joint, share], ...]. */
function fourOf(list) {
  const top = [...list].filter(([, w]) => w > 0).sort((a, b) => b[1] - a[1]).slice(0, MOST.bones);
  const sum = top.reduce((s, [, w]) => s + w, 0);
  const whole = top.map(([j, w]) => [j, Math.round((w / sum) * 255)]);
  whole[0][1] += 255 - whole.reduce((s, [, w]) => s + w, 0);
  return whole.filter(([, w]) => w > 0);
}

/** A list of corners with everything that belongs to them, each combination once. */
class Pool {
  constructor(skinned) {
    Object.assign(this, { skinned, pos: [], nor: [], uv: [], joints: [], seen: new Map() });
  }

  add(key, make) {
    let i = this.seen.get(key);
    if (i === undefined) {
      i = this.pos.length;
      this.seen.set(key, i);
      const c = make();
      this.pos.push(c.pos);
      this.nor.push(c.nor);
      this.uv.push(c.uv);
      if (this.skinned) this.joints.push(c.joints);
    }
    return i;
  }

  /** Each number in a list of its own: it compresses much better than corner by corner. */
  bytes() {
    const n = this.pos.length;
    if (n > MOST.corners) throw new Error(`${n} corners are too many for Roblox`);
    const least = [0, 1, 2].map((k) => this.pos.reduce((m, p) => Math.min(m, p[k]), Infinity));
    const size = [0, 1, 2].map((k) => this.pos.reduce((m, p) => Math.max(m, p[k]), -Infinity) - least[k]);
    const b = Buffer.alloc(n * (this.skinned ? 21 : 13));
    this.pos.forEach((p, i) => p.forEach((v, k) => b.writeUInt16LE(Math.round(((v - least[k]) / (size[k] || 1)) * 65535), (k * n + i) * 2)));
    this.nor.forEach((p, i) => p.forEach((v, k) => b.writeInt8(Math.max(-127, Math.min(127, Math.round(v * 127))), (6 + k) * n + i)));
    this.uv.forEach((p, i) => p.forEach((v, k) => b.writeUInt16LE(Math.max(0, Math.min(65535, Math.round(v * 65535))), 9 * n + (k * n + i) * 2)));
    // A joint has its number from 1 on; 0 = none.
    if (this.skinned) this.joints.forEach((list, i) => list.forEach(([j, w], k) => { b[(13 + k) * n + i] = j; b[(17 + k) * n + i] = w; }));
    return { n, box: [...least, ...size], bytes: b };
  }
}

/** Triangles as corners of a pool, without those that are none; from, count: where they begin among all triangles of the lump. */
class Lump {
  constructor(skinned) {
    this.pool = new Pool(skinned);
    this.lists = [];
    this.count = 0;
  }

  mesh(tris) {
    const good = [];
    const seen = new Set();
    for (let i = 0; i < tris.length; i += 3) {
      const t = tris.slice(i, i + 3);
      const key = [...t].sort((a, b) => a - b).join();
      if (new Set(t).size < 3 || seen.has(key)) continue;
      seen.add(key);
      good.push(...t);
    }
    if (good.length / 3 > MOST.triangles) throw new Error(`${good.length / 3} triangles are too many for one mesh`);
    if (!good.length) return null;
    const [least, most] = [Math.min, Math.max].map((f) => [0, 1, 2].map((k) => good.reduce((m, v) => f(m, this.pool.pos[v][k]), f === Math.min ? Infinity : -Infinity)));
    const m = { from: this.count, count: good.length, mid: least.map((v, k) => (v + most[k]) / 2), size: least.map((v, k) => most[k] - v) };
    if (this.pool.skinned) m.joints = [...new Set(good.flatMap((v) => this.pool.joints[v].map(([j]) => j)))].sort((a, b) => a - b);
    this.lists.push(good);
    this.count += good.length;
    return m;
  }

  bytes() {
    const { n, box, bytes } = this.pool.bytes();
    const list = Buffer.alloc(this.count * 2);
    this.lists.flat().forEach((v, i) => list.writeUInt16LE(v, i * 2));
    return { n, box, bytes: Buffer.concat([bytes, list]) };
  }
}

/**
 * What place/wounds.luau has to know to paint blood on somebody: where every dot of their picture lies on the resting body. The triangles of the
 * finest size, first those of the skin, then those of the clothes, without what is worn for faith: no blood is ever to be seen on that.
 */
export function paintable(p, level = 0) {
  const lump = new Lump(false);
  const sides = { skin: [], cloth: [] };
  const list = p.levels[level];
  for (let i = 0; i < list.length; i += 3) {
    const t = [list[i], list[i + 1], list[i + 2]];
    if (p.faith[p.owner[t[0]]]) continue;
    sides[tintOf(p, ...t)].push(...t.map((v) => lump.pool.add(`${v}`, () => ({ pos: placed([0, 1, 2].map((k) => p.pos[v * 3 + k])), nor: [0, 0, 1], uv: [p.uv[v * 2], p.uv[v * 2 + 1]] }))));
  }
  const [skin, cloth] = [lump.mesh(sides.skin), lump.mesh(sides.cloth)];
  const { n, box, bytes } = lump.bytes();
  // Which way they look can be told from the corners.
  return { about: { n, box, skin: (skin?.count || 0) / 3, cloth: (cloth?.count || 0) / 3 }, bytes: Buffer.concat([bytes.subarray(0, 6 * n), bytes.subarray(9 * n)]) };
}

/**
 * One person as { about: for the index, lumps: [name, bytes] }. levels: sizes wanted, px: of the picture.
 *
 * What a corner hangs on is a joint. Most are bones of the skeleton. The others make a body come apart without anything being switched
 * on or off, because Roblox draws nothing of a person for a moment when one of its pieces is made visible or invisible:
 *   ghost   { bone, segment, cuts }: `bone` as the other side of a cut sees it. It goes where the bone goes, until one of these cuts is
 *           made; from then on it stays where it was at rest, next to `segment`.
 *   lid     { twin, lid }: a cut that is still closed is folded up inside the limb. Every corner of it hangs half on a joint and half on
 *           that joint's twin, which is turned half round the axis through the middle of the cut: so all of them meet on the axis, and
 *           nothing is there to be seen. When the limb comes off the twin turns back.
 *           { twin, lid, as, fold }: some corners hang on a second bone as well, `as`. Until the cut is made two joints stand in for it,
 *           one like `twin` and one (`fold`) like its twin, or that corner would miss the axis; from then on both go where `as` goes.
 *   face    { face }: pulls the skin round it along, see faceBones.
 */
export function packPerson(p, { levels = [0, 1, 2], px = 256 } = {}) {
  const lump = new Lump(true);
  const joints = [];
  const known = new Map();
  const joint = (name, o) => { if (!known.has(name)) { joints.push({ name, ...o }); known.set(name, joints.length); } return known.get(name); };
  /** The joint for a bone as somebody on `segment` sees it. */
  const seen = (bone, segment) => {
    const cuts = between(segment, bone);
    return cuts ? joint(`${BONES[bone].name}_${SKELETON[segment].name}`, { bone: bone + 1, segment: segment + 1, cuts }) : joint(BONES[bone].name, { bone: bone + 1 });
  };
  const face = faceBones(p);
  const HEAD = at('Head');
  const weightsOf = (v) => [0, 1, 2, 3].map((k) => [p.joints[v * 4 + k], p.weights[v * 4 + k]]).filter(([, w]) => w > 0);
  const corner = (v, more) => ({ pos: placed([0, 1, 2].map((k) => p.pos[v * 3 + k])), nor: turned([0, 1, 2].map((k) => p.nor[v * 3 + k])), uv: [p.uv[v * 2], p.uv[v * 2 + 1]], ...more });
  const sum = (list) => { const m = new Map(); for (const [j, w] of list) m.set(j, (m.get(j) || 0) + w); return [...m]; };

  const near = (v) => lump.pool.add(`${v}`, () => {
    let list = sum(weightsOf(v).map(([b, w]) => [seen(b, p.segment[v]), w]));
    const pull = face.on.get(v);
    const head = pull?.length && list.find(([j]) => joints[j - 1].name === 'Head');
    if (head && head[1] > 0.9 * list.reduce((n, [, w]) => n + w, 0)) list = [[head[0], 1 - pull.reduce((n, [, w]) => n + w, 0)], ...pull.map(([f, w]) => [joint(`Face${f + 1}`, { face: f + 1 }), w])];
    return corner(v, { joints: fourOf(list) });
  });
  // From far away nobody sees fingers move: the hand carries them. A broken bone looks whole there. And nobody comes apart there: who has lost a limb is drawn finer.
  const carrier = (b) => BONES[b].whole ?? (/Hand$/.test(SKELETON[SKELETON[b].segment].name) ? SKELETON[b].segment : b);
  const far = (v) => lump.pool.add(`${v} far`, () => corner(v, { joints: fourOf(sum(weightsOf(v).map(([b, w]) => [joint(SKELETON[carrier(b)].name, { bone: carrier(b) + 1 }), w]))) }));

  const made = [];
  for (const l of levels) {
    const sides = { skin: [], cloth: [] };
    const list = p.levels[l];
    for (let i = 0; i < list.length; i += 3) {
      const t = [list[i], list[i + 1], list[i + 2]];
      sides[tintOf(p, ...t)].push(...t.map(l === 2 ? far : near));
    }
    made.push({ level: l, skin: lump.mesh(sides.skin), cloth: lump.mesh(sides.cloth) });
  }

  // Both sides of every cut: flesh, and the dark lining of the clothes behind it. They have a picture of their own, a row of fields,
  // and lie in a lump of their own: whatever has to do with cuts is made in the game and never uploaded, not even as a bare shape.
  const cuts = new Lump(true);
  const lids = [];
  const whose = []; // the lid of every triangle
  const tris = [];
  for (const lid of p.lids) {
    const c = CUTS[lid.cut];
    const segment = lid.up ? c.root : SKELETON[c.stays].segment;
    const host = lid.up ? c.root : c.stays;
    const middle = Math.min(...(lid.flesh.length ? lid.flesh : lid.lining)); // the axis goes through it, and it has the direction in which this side looks
    whose.push(...Array((lid.flesh.length + lid.lining.length) / 3).fill(lids.length));
    lids.push({ part: c.part, mid: placed([0, 1, 2].map((k) => p.pos[middle * 3 + k])), out: turned([0, 1, 2].map((k) => p.nor[middle * 3 + k])) });
    const n = lids.length;
    const stamp = lid.flesh.length ? stampOf(p, lid) : null;
    const main = seen(host, segment);
    const add = (v, uv) => cuts.pool.add(`${v} lid`, () => {
      // Never a bone of the other side: when the lid is seen, that one is gone.
      const own = sum(weightsOf(v).map(([b, w]) => [FALLS[lid.cut][b] === lid.up ? b : host, w])).sort((x, y) => y[1] - x[1]).slice(0, 2);
      const all = own.reduce((t, [, w]) => t + w, 0);
      const list = own.flatMap(([b, w]) => {
        const j = seen(b, segment);
        const half = Math.round((w / all) * 127);
        const name = `Lid${n}_${joints[j - 1].name}`;
        if (j === main) return [[j, half], [joint(name, { twin: main, lid: n }), half]];
        return [[joint(`${name}_A`, { twin: main, lid: n, as: j }), half], [joint(`${name}_B`, { twin: main, lid: n, as: j, fold: true }), half]];
      });
      return corner(v, { uv, joints: list.filter(([, w]) => w > 0) });
    });
    const tile = (x, y, t) => [(t + x) / (KINDS.length + 1), y];
    for (const v of lid.flesh) tris.push(add(v, tile(...[0, 1].map((k) => 0.5 + (0.5 * (p.uv[v * 2 + k] - (k ? stamp.y : stamp.x)) * (k ? p.color.h : p.color.w)) / stamp.half), KINDS.indexOf(c.kind))));
    // Every piece of clothes brings a lining of its own: dark in the depth, a little lighter at its edge.
    const deep = (Math.min(...lid.lining.map((v) => p.uv[v * 2])) + Math.max(...lid.lining.map((v) => p.uv[v * 2]))) / 2;
    for (const v of lid.lining) tris.push(add(v, tile(p.uv[v * 2] < deep ? 0.18 : 0.8, 0.5, KINDS.length)));
  }
  const cut = cuts.mesh(tris);
  if (joints.length > 255) throw new Error(`${p.key} hangs on ${joints.length} joints`);
  const body = lump.bytes();
  const open = cuts.bytes();
  const pic = pictures(p, px);
  const paint = paintable(p);
  return {
    about: {
      n: body.n, box: body.box, joints, levels: made, cut: { n: open.n, box: open.box, ...cut }, lids, hem: p.hem, clothes: clothes(p),
      // For every bone of the face and every mood three studs, turned like everything at rest.
      face: face.moves.map((m) => p.moods.flatMap((_, k) => turned([m[k * 3] / STUD, m[k * 3 + 1] / STUD, m[k * 3 + 2] / STUD]))), moods: p.moods.map((m) => m.name),
      color: { px: pic.px }, rough: { px: pic.roughPx }, paint: paint.about,
    },
    lumps: { body: body.bytes, cuts: open.bytes, paint: paint.bytes, color: pic.color, rough: pic.rough },
    proof: { names: [...lump.pool.seen.keys()], lists: lump.lists, cuts: [...cuts.pool.seen.keys()], cutLists: cuts.lists, lids: whose }, // which corner is which, for the test
    note: { corners: body.n + open.n, triangles: made.map((m) => ((m.skin?.count || 0) + (m.cloth?.count || 0)) / 3), joints: joints.length, face },
  };
}

// ---------------------------------------------------------------- the weapons

/** Every weapon as the page draws it, straight from client/render/weapons.js: no browser is needed for that. */
export async function readArms(keys) {
  const { Kit, THREE } = await import('../../client/render/kit.js');
  const { weaponMesh } = await import('../../client/render/weapons.js');
  const { MATERIALS } = await import('../../client/render/surfaces/table.js');
  const kit = Object.create(Kit.prototype);
  Object.assign(kit, { surface: () => new THREE.MeshBasicMaterial(), cache: new Map() });
  return keys.map((key) => {
    let root;
    try {
      root = weaponMesh(kit, key);
    } catch {
      // What only its owner sees of an umbrella wants more of the page: everything else is there already.
      root = weaponMesh(new Proxy(kit, { get: (t, k) => (k in t ? t[k] : { get: () => new THREE.MeshBasicMaterial(), set() {} }) }), key);
    }
    const { body, joints } = root.userData.rig;
    const a = body.geometry.attributes;
    const index = body.geometry.index ? body.geometry.index.array : Array.from({ length: a.position.count }, (_, i) => i);
    const of = (x, i, n) => Array.from({ length: n }, (_, k) => x.getComponent(i, k));
    const corners = Array.from({ length: a.position.count }, (_, i) => ({
      pos: of(a.position, i, 3), nor: of(a.normal, i, 3), color: of(a.color, i, 3), what: MATERIALS[Math.round(a.glow.getY(i)) % 32], lit: a.glow.getX(i) > 0.6, bone: a.skinIndex ? a.skinIndex.getX(i) : 0,
    }));
    return { key, joints: joints || [[0, 0, 0]], corners, index, half: root.userData.rig.half };
  });
}

/**
 * What each material looks like when it has no pattern: how much it is like metal, and how rough. Bare metal is only half metal here:
 * all of it mirrors the sky, and on a dented bat that is nothing but black streaks.
 */
const FEEL = { metal: [0.5, 0.5], paint: [0.1, 0.42], wood: [0, 0.6], rubber: [0, 0.85], plastic: [0, 0.5], cloth: [0, 0.9], nylon: [0, 0.6], leather: [0, 0.6], rust: [0.2, 0.9], glass: [0, 0.1] };
// Pixels that a colour is wide and high in the picture of all weapons, and how many of them at its edge are only there to keep the
// neighbours out when Roblox draws it smaller.
const CELL = 8;
const EDGE = 2;
/** Cell number i of the picture as [column, row]: every other bit, so that cells of the same weapon lie together and hardly spoil each other when seen from afar. */
const cellAt = (i) => { let [x, y] = [0, 0]; for (let b = 0; b < 16; b++) { x |= ((i >> (2 * b)) & 1) << b; y |= ((i >> (2 * b + 1)) & 1) << b; } return [x, y]; };

/** All weapons in one lump, and one small picture for all of them: a field for each colour. */
export function packArms(arms) {
  const lump = new Lump(false);
  const fields = new Map();
  const about = {};
  const field = (c) => {
    const [r, g, b] = c.color.map((v) => Math.round(255 * srgb(Math.min(1, v)) * 0.25) * 4); // steps that nobody sees
    const [metal, rough] = c.lit ? [0, 0.3] : FEEL[c.what.key] || [0, 0.6];
    const key = [r, g, b, metal, rough].join();
    if (!fields.has(key)) fields.set(key, { at: fields.size, color: [r, g, b].map((v) => Math.min(255, v)), metal, rough });
    return fields.get(key).at;
  };
  // A cell of the picture for every three colours that a triangle has at its corners, in which they run into each other.
  const cells = new Map();
  const cell = (three) => { const key = three.join(); if (!cells.has(key)) cells.set(key, { at: cells.size, three }); return cells.get(key).at; };
  for (const arm of arms) for (const c of arm.corners) c.field = field(c);
  const wanted = arms.map(({ corners, index }) => Array.from({ length: index.length / 3 }, (_, t) => {
    const f = [0, 1, 2].map((k) => corners[index[t * 3 + k]].field);
    const order = [0, 1, 2].sort((x, y) => f[x] - f[y]);
    const plain = f[0] === f[1] && f[1] === f[2];
    return { cell: cell(order.map((k) => f[k])), place: [0, 1, 2].map((k) => (plain ? 3 : order.indexOf(k))) };
  }));
  const bits = Math.ceil(Math.log2(Math.max(4, cells.size)));
  const [wide, high] = [2 ** Math.ceil(bits / 2) * CELL, 2 ** Math.floor(bits / 2) * CELL];
  const PLACES = [[EDGE, EDGE], [CELL - EDGE, EDGE], [EDGE, CELL - EDGE], [CELL / 2, CELL / 2]];
  for (const [n, { key, joints, corners, index, half }] of arms.entries()) {
    const tris = joints.map(() => []);
    // Weapons lie in the hand with the tip along +z, and there is no need to turn that: only studs.
    for (const [i, v] of Array.from(index).entries()) {
      const c = corners[v];
      const own = joints[c.bone];
      const { cell: at, place } = wanted[n][Math.floor(i / 3)];
      const [x, y] = cellAt(at);
      const [px, py] = PLACES[place[i % 3]];
      // Flat faces come with corners of their own: those that are the same in everything are one here.
      const same = [key, c.bone, at, place[i % 3], ...c.pos.map((p) => Math.round(p * 1e5)), ...c.nor.map((p) => Math.round(p * 100))].join();
      tris[c.bone].push(lump.pool.add(same, () => ({ pos: c.pos.map((p, k) => (p - own[k]) / STUD), nor: c.nor, uv: [(x * CELL + px) / wide, (y * CELL + py) / high] })));
    }
    // half: how far it reaches to the side, for lying on the floor.
    about[key] = { joints: joints.map((p) => p.map((v) => v / STUD)), meshes: tris.map((t) => lump.mesh(t)), half: half / STUD };
  }
  const [color, metal, rough] = [0, 0, 0].map(() => Buffer.alloc(wide * high * 4, 255));
  const list = [...fields.values()];
  for (const { at, three } of cells.values()) for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) {
    const [cx, cy] = cellAt(at);
    const o = ((cy * CELL + y) * wide + cx * CELL + x) * 4;
    const [b, c] = [(x + 0.5 - EDGE) / (CELL - 2 * EDGE), (y + 0.5 - EDGE) / (CELL - 2 * EDGE)];
    // Beyond the triangle it goes on as it does inside: then its corners have exactly their colours.
    const mix = (f) => { const v = three.map((k) => f(list[k])); return Math.max(0, Math.min(255, Math.round(v[0] * (1 - b - c) + v[1] * b + v[2] * c))); };
    color.set([0, 1, 2].map((k) => mix((f) => f.color[k])), o);
    metal.fill(mix((f) => f.metal * 255), o, o + 3);
    rough.fill(mix((f) => f.rough * 255), o, o + 3);
  }
  const px = [wide, high];
  const all = lump.bytes();
  return { about: { n: all.n, box: all.box, list: about, color: { px }, metal: { px }, rough: { px } }, lumps: { arms: all.bytes, color, metal, rough }, note: { corners: all.n, triangles: lump.count / 3, colours: fields.size } };
}

// ---------------------------------------------------------------- the fox

/**
 * The fox of Camlock (client/render/fox.js) as { about, lumps }, like a person, but one mesh, a skeleton of its own (shared/fox.js) and no picture: every corner has its colour,
 * `dyes` says which of `colours`, one figure a corner. It stands as in the game, not turned like people, and is measured from the ground under it.
 */
export function packFox() {
  const fox = foxMesh();
  const lump = new Lump(true);
  const list = fox.corners.map((v) => lump.pool.add(v, () => {
    const [a, b, k] = fox.bones[v];
    return { pos: fox.points[v].map((c) => c / STUD), nor: fox.normals[v], uv: [0.5, 0.5], joints: fourOf(a === b ? [[a + 1, 1]] : [[a + 1, k], [b + 1, 1 - k]]) };
  }));
  const what = lump.mesh(list);
  const body = lump.bytes();
  const colours = [...new Set(fox.colours)];
  if (colours.length > 10) throw new Error('One figure a corner is no longer enough for the colours of the fox.');
  return {
    about: {
      n: body.n, box: body.box, joints: FOX_BONES.map((b) => ({ name: b.name, on: b.parent + 1, at: b.at.map((c) => c / STUD) })), list: { fox: { meshes: [what] } },
      colours, dyes: [...lump.pool.seen.keys()].map((v) => colours.indexOf(fox.colours[v])).join(''),
    },
    lumps: { body: body.bytes },
    note: { corners: body.n, triangles: what.count / 3 },
  };
}

/** What tailor.mjs needs as well: it packs every piece of clothing by itself. */
export { BONES, FALLS, between, fourOf, placed, pretend, turned };

// ---------------------------------------------------------------- as scripts

const short = (v) => (Number.isInteger(v) ? String(v) : String(+v.toFixed(6)));
const luau = (v) => (v === null || v === undefined ? 'nil' : typeof v === 'number' ? short(v) : typeof v === 'string' || typeof v === 'boolean' ? JSON.stringify(v)
  : Array.isArray(v) ? `{ ${v.map(luau).join(', ')} }` : `{ ${Object.entries(v).filter(([, x]) => x !== null && x !== undefined).map(([k, x]) => `${/^[a-z]\w*$/i.test(k) ? k : `[${JSON.stringify(k)}]`} = ${luau(x)}`).join(', ')} }`);

export const module = (what, about) => `-- Written by tools/roblox/pack.mjs: ${what}. pack.luau reads it.\nreturn {\n${Object.entries(about).filter(([, v]) => v !== null && v !== undefined).map(([k, v]) => `\t${k} = ${luau(v)},`).join('\n')}\n}\n`;

export function squeeze(bytes) {
  if (!zlib.zstdCompressSync) throw new Error('This needs Node 22.15 or newer: zstd, which Roblox reads, is not in older ones.');
  return zlib.zstdCompressSync(bytes, { params: { [zlib.constants.ZSTD_c_compressionLevel]: 19 } });
}

/** Squeezed bytes as scripts that give back text, none of them longer than Studio takes: [[name, source], ...]. */
export function inPieces(small, name) {
  const text = small.toString('base64');
  return Array.from({ length: Math.ceil(text.length / LONGEST) }, (_, i) => [`${name}${i + 1}`, `return "${text.slice(i * LONGEST, (i + 1) * LONGEST)}"\n`]);
}

/** The numbers that are known, or none. */
export const known = (file = ASSETS) => (existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {});

/** What Studio wrote into a file. Windows writes some with two bytes a letter. */
export function logged(file) {
  const raw = readFileSync(file);
  return raw.toString(raw[0] === 0xff && raw[1] === 0xfe ? 'utf16le' : 'utf8');
}

/** Takes the numbers out of what Studio printed, also when it was stopped half way: publish.luau writes a line for each. */
export function numbers(log, have = {}) {
  const all = structuredClone(have);
  let count = 0;
  for (const [, line] of log.matchAll(/PUBLISHED (\{.*?\})/g)) {
    const { model, from, piece, id } = JSON.parse(line);
    // What a model was made of before counts no more once it is made of something else.
    if (all[model]?.from !== from) all[model] = { from };
    if (all[model][piece] !== id) count++;
    all[model][piece] = id;
  }
  return { all, count };
}

const SIDES = ['skin', 'cloth'];
export const SIZES = ['near', 'mid', 'far'];
/** Every mesh of a model with the name of its asset: Pack.pieces in pack.luau does the same. */
const meshesOf = (about) => (about.levels
  ? about.levels.flatMap((l) => SIDES.filter((k) => l[k]).map((k) => [`${SIZES[l.level]}_${k}`, l[k]]))
  : Object.entries(about.list).flatMap(([key, w]) => w.meshes.map((m, i) => [`${key}_${i + 1}`, m]).filter(([, m]) => m)));

/**
 * Everything as { scripts: [[name, source, side], ...], looks, note }. side: 'server' = only the server needs it, 'all'. looks: pictures
 * that are published, { name, color, rough, metal: numbers of assets }: they have to stand in the place file, no script may put them in.
 * people, weapons: lists of keys, or null for all there are; levels: sizes of the people's meshes; px: width of their pictures;
 * assets: the numbers from assets.json; fox: the one of Camlock too?
 */
export async function pack({ people = null, weapons = null, levels = [0, 1, 2], px = 256, assets = known(), fox = false } = {}) {
  const order = HATS.map((h) => h.key);
  const armed = WEAPON_LIST.map((w) => w.key).filter((k) => k !== 'fists');
  const pick = (asked, all, what) => { for (const k of asked || []) if (!all.includes(k)) throw new Error(`There is no ${what} called ${k}. There are: ${all.join(', ')}.`); return all.filter((k) => !asked || asked.includes(k)); };
  const scripts = [];
  const looks = [];
  const note = { people: {}, arms: null, squeezed: 0, raw: 0, done: [] };
  const put = (name, bytes, side) => {
    const small = squeeze(bytes);
    const pieces = inPieces(small, name);
    scripts.push(...pieces.map((p) => [...p, side]));
    note.squeezed += small.length;
    note.raw += bytes.length;
    return { size: bytes.length, pieces: pieces.map(([n]) => n) };
  };
  const index = {
    stud: STUD, lighter: LIGHTER,
    // At rest, in studs, measured from the root part, which looks where the person looks: name, bone it hangs on, place, turn.
    // Behind the skeleton come the lower halves of its long bones.
    bones: BONES.map((b) => [b.name, b.parent + 1, ...placed(b.rest), ...front(b.q)]),
    kinds: KINDS, // the fields of the picture of cuts, and after them the lining
    // What the skin is tinted with, by the number in SKINS.
    tones: TONES.map((t) => t.map((v) => srgb(v / (SKIN_MID * LIGHTER)))),
    // Everybody there is, and whether there are weapons. What there is to say about each lies in a script of its own, `hood_about`.
    people: [], arms: false, fox,
  };
  /** One model goes in packed, or by its numbers if it has them all: then `done` is set. */
  const enter = (name, about, { body, cuts, paint, ...pics }) => {
    const hash = createHash('sha256').update(body);
    for (const b of Object.values(pics)) hash.update(b);
    const made = hash.digest('hex').slice(0, 12);
    const ids = assets[name]?.from === made ? assets[name] : {};
    const meshes = meshesOf(about);
    for (const [piece, m] of meshes) if (ids[piece]) m.id = ids[piece];
    about.done = meshes.every(([, m]) => m.id) && Object.keys(pics).every((k) => ids[k]);
    if (about.done) {
      if (Object.keys(pics).length) looks.push({ name, ...Object.fromEntries(Object.keys(pics).map((k) => [k, ids[k]])) }); // the fox has its colours in its corners
      note.done.push(name);
    } else {
      about.from = made;
      about.body = put(`${name}_body`, body, 'server');
      for (const [k, b] of Object.entries(pics)) about[k] = { ...about[k], id: ids[k], ...put(`${name}_${k}`, b, 'all') };
    }
    if (cuts) about.cuts = put(`${name}_cuts`, cuts, 'server');
    if (paint) about.paint = { ...about.paint, ...put(`${name}_paint`, paint, 'all') };
    const text = module(`${name} in numbers`, about);
    if (text.length > LONGEST) throw new Error(`What there is to say about ${name} has ${text.length} characters: too many for one script.`);
    scripts.push([`${name}_about`, text, 'all']);
  };
  for (const key of pick(people, order, 'person')) {
    const { about, lumps, note: n } = packPerson(await readPerson({ hat: order.indexOf(key) }), { levels, px });
    enter(key, about, lumps);
    index.people.push(key);
    note.people[key] = n;
  }
  const wanted = pick(weapons, armed, 'weapon');
  if (wanted.length) {
    const { about, lumps: { arms, ...pics }, note: n } = packArms(await readArms(wanted));
    enter('arms', about, { body: arms, ...pics });
    index.arms = true;
    note.arms = n;
  }
  if (fox) {
    const { about, lumps, note: n } = packFox();
    enter('fox', about, lumps);
    note.fox = n;
  }
  scripts.unshift(['index', module('what lies in the scripts beside this one, and how a body hangs together', index), 'all']);
  return { scripts, looks, note };
}

/** ['out', '--people', 'hood'] as options, or an error in plain words. */
export function asked(args) {
  const o = { folder: null };
  for (let i = 0; i < args.length; i++) {
    const [, name, joined] = /^--(\w+)(?:=(.*))?$/.exec(args[i]) || [];
    if (!name) { o.folder = args[i]; continue; }
    const v = joined ?? args[++i];
    if (v === undefined) throw new Error(`--${name} needs something after it.`);
    if (name === 'numbers') { o.numbers = v; continue; }
    const list = v === 'none' ? [] : v === 'all' ? null : v.split(',');
    if (name === 'people' || name === 'weapons') o[name] = list;
    else if (name === 'level') {
      o.levels = list.map(Number);
      if (!o.levels.every((l) => [0, 1, 2].includes(l))) throw new Error('--level takes 0, 1 and 2, or some of them: 0 is the finest mesh.');
    } else if (name === 'px') {
      o.px = Number(v);
      if (![128, 256, 512].includes(o.px)) throw new Error('--px takes 128, 256 or 512.');
    } else throw new Error(`I do not know --${name}. There are --people, --weapons, --level, --px and --numbers.`);
  }
  if (!o.folder && !o.numbers) throw new Error('node tools/roblox/pack.mjs <folder> [--people hood,cap] [--weapons bat,knife] [--level 0,1,2] [--px 256]');
  return o;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const { folder, numbers: log, ...o } = asked(process.argv.slice(2));
    if (log) {
      const { all, count } = numbers(logged(log), known());
      if (!count) throw new Error(`There is no new number in ${log}. Lines with a number begin with PUBLISHED; what went wrong stands in the last lines of that file.`);
      writeFileSync(ASSETS, `${JSON.stringify(all, null, 2)}\n`);
      console.log(`${count} new numbers in ${ASSETS}. What has all of its numbers there is left out of the next place file.`);
      process.exit(0);
    }
    const { scripts, note } = await pack(o);
    mkdirSync(folder, { recursive: true });
    for (const [name, text] of scripts) writeFileSync(path.join(folder, `${name}.luau`), text);
    if (note.done.length) console.log(`published already, so not packed: ${note.done.join(', ')}`);
    for (const [key, n] of Object.entries(note.people)) console.log(`${key.padEnd(8)} ${n.corners} corners, triangles ${n.triangles.join(' / ')}, ${n.joints} joints, a face of ${n.face.moves.length} bones that is ${(n.face.mean * 1000).toFixed(1)} mm out, at worst ${(n.face.worst * 1000).toFixed(1)}`);
    if (note.arms) console.log(`weapons  ${note.arms.corners} corners, ${note.arms.triangles} triangles, ${note.arms.colours} colours`);
    console.log(`${path.resolve(folder)}: ${scripts.length} scripts, ${Math.round(scripts.reduce((n, [, t]) => n + t.length, 0) / 1000)} kB of text for ${Math.round(note.raw / 1000)} kB of numbers.`);
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  }
}
