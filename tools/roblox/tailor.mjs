// Every face, the hands and every piece of clothing for Roblox, each by itself: place/tailor.luau puts any outfit together from them while
// the game runs. pack.mjs packs whole people instead, in what their look comes in; here is what they buy.
//
//   const { scripts, note } = await packWear();      scripts: [[name, source, 'all'], ...], as pack() of pack.mjs gives them
//
// A piece is one script, `wear_hoodie`: { about, text }, what there is to say about it and its bytes. What it looks like depends on what
// is worn with it, and says so (`when`, see company() in shared/wear.js), so all its parts are in there and the tailor takes what holds.
// Its corners have the same form as those of whole people (Pool in pack.mjs), but their places are counted in one box for all pieces:
// then putting pieces together is copying.
import { readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SKELETON } from '../../shared/skeleton.js';
import { HALVES, halve, ring } from '../../client/render/people/halves.js';
import { LEVELS, withPieces } from '../../client/render/people/pieces.js';
import { REACH } from '../../client/render/people/load.js';
import { BONES, CUTS, FALLS, KINDS, LIGHTER, STUD, between, faceBones, fourOf, inPieces, module, placed, pretend, squeeze, turned } from './pack.mjs';

const FOLDER = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../client/assets/wear');
const MOODS = ['shutLeft', 'shutRight', 'open', 'angry', 'pain', 'teeth', 'gazeLeft', 'gazeUp'];
const METRE = REACH / 32767; // that is what a whole number of the files stands for
const RINGS = 1600; // so many corners at most are added to one part where bones can break
const WIDE = 512; // dots across the picture of a whole person in the page
const HEAD = SKELETON.findIndex((b) => b.name === 'Head');
const LISTS = [['position', Int16Array, 4], ['normal', Int8Array, 4], ['uv', Uint16Array, 2], ['joints', Uint8Array, 4], ['weights', Uint8Array, 4]];

const linear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const srgb = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
const sum = (list) => { const m = new Map(); for (const [j, w] of list) m.set(j, (m.get(j) || 0) + w); return [...m]; };

/** The corners of one part of a piece, or of the cuts, on their own; then cut finer where a bone can break, as load.js does it. */
function cloth(piece, slots, joints, weights) {
  const count = slots.reduce((n, s) => n + s.to - s.from, 0);
  const all = Object.fromEntries(LISTS.map(([name, Kind, wide]) => [name, new Kind((count + RINGS) * wide)]));
  const from = { ...piece.attributes, joints, weights };
  const moved = new Map();
  const origin = [];
  const segment = [];
  for (const s of slots) for (let v = s.from; v < s.to; v++) {
    for (const [name, , wide] of LISTS) for (let k = 0; k < wide; k++) all[name][origin.length * wide + k] = from[name][v * wide + k];
    moved.set(v, origin.length);
    origin.push(v);
    segment.push(s.bone);
  }
  let used = origin.length;
  const lists = Array.from({ length: LEVELS }, (_, l) => {
    const corners = [];
    for (const s of slots) {
      const first = corners.length;
      for (const v of s.tris?.[l] || []) corners.push(moved.get(v));
      if (l > 0 || !HALVES.includes(s.bone)) continue;
      used = ring(all, METRE, corners, first, HALVES.indexOf(s.bone), used);
      while (segment.length < used) segment.push(s.bone);
    }
    return corners;
  });
  for (const [name, , wide] of LISTS) all[name] = all[name].slice(0, used * wide);
  halve(all.position, METRE, all.joints, all.weights);
  return { ...all, moved, origin, segment, lists, used };
}

/** Triangles without those that are none, and each only once. */
function good(tris) {
  const out = [];
  const seen = new Set();
  for (let i = 0; i < tris.length; i += 3) {
    const t = tris.slice(i, i + 3);
    const key = [...t].sort((a, b) => a - b).join();
    if (new Set(t).size < 3 || seen.has(key)) continue;
    seen.add(key);
    out.push(...t);
  }
  return out;
}

/** How much of a triangle is dyed and how much is skin, from the mask of its part. */
function shares({ w, h, mask: { data } }, uv, t) {
  let [dye, skin] = [0, 0];
  for (let i = 0; i < 6; i++) for (let j = 0; i + j < 6; j++) {
    const [a, b] = [(i + 0.3) / 6, (j + 0.3) / 6];
    const pick = (k) => (uv[t[0] * 2 + k] * a + uv[t[1] * 2 + k] * b + uv[t[2] * 2 + k] * (1 - a - b)) / 65535;
    const o = (Math.min(h - 1, Math.floor(pick(1) * h)) * w + Math.min(w - 1, Math.floor(pick(0) * w))) * 4;
    dye += data[o];
    skin += data[o + 1];
  }
  return [skin, dye];
}

/**
 * The picture of a part as planes, one byte a dot each: red, green, blue, how much of it is dyed, how much is skin; and at half the size
 * how rough. What is written of the first five is how much a dot differs from the one to its left, of red and blue how much they differ
 * from green: that takes two fifths less room. place/tailor.luau turns it back.
 */
function planes({ w, h, color: { data }, mask: { data: mask } }, STEP) {
  const [W, H] = [w / STEP, h / STEP];
  if (W % 2 || H % 2) throw new Error(`a picture of ${w} x ${h} cannot be halved twice`);
  const out = Array.from({ length: 5 }, () => Buffer.alloc(W * H));
  const rough = new Float64Array((W * H) / 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const s = [0, 0, 0, 0, 0];
    for (let j = 0; j < STEP; j++) for (let i = 0; i < STEP; i++) {
      const o = ((y * STEP + j) * w + x * STEP + i) * 4;
      const skin = mask[o + 1] / 255;
      for (let k = 0; k < 3; k++) s[k] += linear(data[o + k] / 255) * (1 - skin + LIGHTER * skin);
      s[3] += mask[o] / 255;
      // Between skin and what is not skin the share is chosen so that every tone comes out as on the page.
      s[4] += (LIGHTER * skin) / (1 - skin + LIGHTER * skin);
      rough[(y >> 1) * (W / 2) + (x >> 1)] += mask[o + 2] / STEP ** 2 / 4;
    }
    s.forEach((v, k) => { out[k][y * W + x] = Math.round(255 * Math.min(1, k < 3 ? srgb(v / STEP ** 2) : v / STEP ** 2)); });
  }
  for (const k of [0, 2]) for (let i = 0; i < W * H; i++) out[k][i] -= out[1][i];
  for (const plane of out) for (let y = 0; y < H; y++) for (let x = W - 1; x > 0; x--) plane[y * W + x] -= plane[y * W + x - 1];
  return Buffer.concat([...out, Buffer.from(Uint8Array.from(rough, Math.round))]);
}

/** One file of client/assets/wear, with places still in studs. sheet: the part of the hands where all cuts are drawn. */
function pack(name, piece, sheet, step) {
  const joints = [];
  const known = new Map();
  const joint = (title, o) => { if (!known.has(title)) { joints.push({ name: title, ...o }); known.set(title, joints.length); } return known.get(title); };
  const seen = (bone, segment) => {
    const cuts = between(segment, bone);
    return cuts ? joint(`${BONES[bone].name}_${SKELETON[segment].name}`, { bone: bone + 1, segment: segment + 1, cuts }) : joint(BONES[bone].name, { bone: bone + 1 });
  };
  const own = (c, v) => [0, 1, 2, 3].map((k) => [c.joints[v * 4 + k], c.weights[v * 4 + k]]).filter(([, w]) => w > 0);
  const point = (c, v) => ({ pos: placed([0, 1, 2].map((k) => c.position[v * 4 + k] * METRE)), nor: turned([0, 1, 2].map((k) => c.normal[v * 4 + k] / 127)) });
  const carrier = (b) => BONES[b].whole ?? (/Hand$/.test(SKELETON[SKELETON[b].segment].name) ? SKELETON[b].segment : b);

  const moods = MOODS.map((m) => { const one = piece.morphs.find((x) => x.name === m); return { name: m, at: Array.from(one?.at || []), by: Array.from(one?.by || [], (v) => v * METRE) }; });
  const face = faceBones({ moods }, name.startsWith('face') || name === 'pigeon' ? 24 : 12);
  const pushes = Object.fromEntries(piece.morphs.filter((m) => !MOODS.includes(m.name) && m.at.length).map((m) => [m.name, { at: m.at, by: m.by, list: [] }]));

  const corners = []; // of all parts, one after the other
  const tris = [];
  const parts = [];
  for (const p of piece.parts) {
    if (!p.slots.some((s) => s.tris.some((l) => l.length))) continue;
    const c = cloth(piece, p.slots, piece.attributes.joints, piece.attributes.weights);
    const under = piece.under && cloth(piece, p.slots, piece.under.joints, piece.under.weights);
    if (under && under.used !== c.used) throw new Error(`${name}: below a coat it has other corners`);
    const first = corners.length;
    const pool = new Map();
    const add = (v, far) => {
      const key = far ? v + 1e6 : v;
      if (!pool.has(key)) {
        const hang = (from) => {
          if (far) return fourOf(sum(own(from, v).map(([b, w]) => [joint(SKELETON[carrier(b)].name, { bone: carrier(b) + 1 }), w])));
          let list = sum(own(from, v).map(([b, w]) => [seen(b, c.segment[v]), w]));
          const pull = face.on.get(c.origin[v]);
          const head = pull?.length && list.find(([j]) => joints[j - 1].name === 'Head');
          if (head && head[1] > 0.9 * list.reduce((n, [, w]) => n + w, 0)) list = [[head[0], 1 - pull.reduce((n, [, w]) => n + w, 0)], ...pull.map(([f, w]) => [joint(`${name}${f + 1}`, { face: f + 1 }), w])];
          return fourOf(list);
        };
        pool.set(key, corners.length);
        corners.push({ ...point(c, v), uv: [c.uv[v * 2], c.uv[v * 2 + 1]], joints: hang(c), under: under && hang(under) });
      }
      return pool.get(key);
    };
    const levels = c.lists.map((list, l) => {
      // skin and cloth: what is tinted with which colour. mixed: triangles that have both; they go with the skin as soon as the cloth has a colour of its own.
      const sides = { skin: [], cloth: [], mixed: [] };
      for (let i = 0; i < list.length; i += 3) {
        const t = list.slice(i, i + 3);
        const [skin, dye] = shares(p, c.uv, t);
        sides[skin > dye ? 'skin' : skin > 0 ? 'mixed' : 'cloth'].push(...t.map((v) => add(v, l === 2)));
      }
      return Object.fromEntries(Object.entries(sides).filter(([, t]) => t.length).map(([k, t]) => {
        const clean = good(t);
        const from = tris.length;
        tris.push(...clean);
        return [k, { from, count: clean.length, joints: [...new Set(clean.flatMap((v) => [...corners[v].joints, ...(corners[v].under || [])].map(([j]) => j)))].sort((a, b) => a - b) }];
      }));
    });
    for (const m of Object.values(pushes)) m.at.forEach((v, i) => {
      for (const far of [0, 1e6]) {
        const to = c.moved.has(v) ? pool.get(c.moved.get(v) + far) : undefined;
        if (to !== undefined) m.list.push([to, turned([0, 1, 2].map((k) => (m.by[i * 3 + k] * METRE) / STUD))]);
      }
    });
    parts.push({ when: p.when.length ? p.when : null, w: p.w / step, h: p.h / step, from: first, count: corners.length - first, levels, planes: planes(p, step) });
  }

  // The cuts, as in packPerson: every lid is folded up inside the limb until that comes off.
  const flat = [];
  const flatTris = [];
  const lids = [];
  for (const l of piece.lids) {
    const [falls, end] = l.name.split('_');
    const cut = CUTS.findIndex((c) => c.name === falls);
    const up = end === 'CapUp';
    const c = CUTS[cut];
    const segment = up ? c.root : SKELETON[c.stays].segment;
    const host = up ? c.root : c.stays;
    const all = cloth(piece, [{ bone: segment, from: l.from, to: l.to }], piece.attributes.joints, piece.attributes.weights);
    const list = good(Array.from(l.corners, (v) => all.moved.get(v)));
    if (!list.length) continue;
    const flesh = l.flesh ? { m: 0, r: l.flesh - 1 } : null; // the first so many are flesh
    const inUse = list.filter((v) => !flesh || v < l.flesh);
    const middle = Math.min(...inUse);
    const at = (v, k) => (all.uv[v * 2 + k] / 65535) * (k ? sheet.h : sheet.w);
    const most = Math.max(...inUse);
    const half = Math.hypot(at(most, 0) - at(middle, 0), at(most, 1) - at(middle, 1)) / 0.97;
    const { pos, nor } = point(all, middle);
    lids.push({ when: l.when.length ? l.when : null, part: c.part, mid: pos, out: nor, from: flat.length, tris: flatTris.length, count: list.length });
    const n = lids.length;
    const main = seen(host, segment);
    const lining = list.filter((v) => v >= l.flesh).map((v) => at(v, 0));
    const deep = (Math.min(...lining) + Math.max(...lining)) / 2;
    const tile = (x, y, t) => [Math.round((65535 * (t + x)) / (KINDS.length + 1)), Math.round(65535 * y)];
    const pool = new Map();
    for (const v of list) {
      if (!pool.has(v)) {
        const mine = sum(own(all, v).map(([b, w]) => [FALLS[cut][b] === up ? b : host, w])).sort((x, y) => y[1] - x[1]).slice(0, 2);
        const whole = mine.reduce((t, [, w]) => t + w, 0);
        const hang = mine.flatMap(([b, w]) => {
          const j = seen(b, segment);
          const part = Math.round((w / whole) * 127);
          const title = `${name}${n}_${joints[j - 1].name}`;
          if (j === main) return [[j, part], [joint(title, { twin: main, lid: n }), part]];
          return [[joint(`${title}_A`, { twin: main, lid: n, as: j }), part], [joint(`${title}_B`, { twin: main, lid: n, as: j, fold: true }), part]];
        });
        const uv = v < l.flesh ? tile(0.5 + (0.5 * (at(v, 0) - at(middle, 0))) / half, 0.5 + (0.5 * (at(v, 1) - at(middle, 1))) / half, KINDS.indexOf(c.kind)) : tile(at(v, 0) < deep ? 0.18 : 0.8, 0.5, KINDS.length);
        pool.set(v, flat.length);
        flat.push({ ...point(all, v), uv: uv.map((x) => Math.max(0, Math.min(65535, x))), joints: hang.filter(([, w]) => w > 0) });
      }
      flatTris.push(pool.get(v));
    }
    lids.at(-1).corners = flat.length - lids.at(-1).from;
    lids.at(-1).joints = [...new Set(flatTris.slice(lids.at(-1).tris).flatMap((v) => flat[v].joints.map(([j]) => j)))].sort((a, b) => a - b);
  }
  if (joints.length > 255) throw new Error(`${name} hangs on ${joints.length} joints`);
  return {
    name, corners, tris, flat, flatTris, parts, lids, joints, under: !!piece.under,
    push: Object.entries(pushes).filter(([, m]) => m.list.length).map(([title, m]) => [title, m.list]),
    face: face.moves.map((m) => moods.flatMap((_, k) => turned([m[k * 3] / STUD, m[k * 3 + 1] / STUD, m[k * 3 + 2] / STUD]))),
    hem: piece.extras.fit?.hem || 0, ride: piece.extras.ride || 0, worst: face.worst,
  };
}

/** The numbers of a list of corners: each in a list of its own, as Pool in pack.mjs has them, but in the box of all pieces. */
function bytesOf(list, box, under = false) {
  const n = list.length;
  const b = Buffer.alloc(n * (under ? 29 : 21));
  list.forEach((c, i) => {
    c.pos.forEach((v, k) => b.writeUInt16LE(Math.round(((v - box[k]) / box[k + 3]) * 65535), (k * n + i) * 2));
    c.nor.forEach((v, k) => b.writeInt8(Math.max(-127, Math.min(127, Math.round(v * 127))), (6 + k) * n + i));
    c.uv.forEach((v, k) => b.writeUInt16LE(v, 9 * n + (k * n + i) * 2));
    c.joints.forEach(([j, w], k) => { b[(13 + k) * n + i] = j; b[(17 + k) * n + i] = w; });
    if (under) c.under.forEach(([j, w], k) => { b[(21 + k) * n + i] = j; b[(25 + k) * n + i] = w; });
  });
  return b;
}
const sixteen = (list, signed = false) => { const b = Buffer.alloc(list.length * 2); list.forEach((v, i) => (signed ? b.writeInt16LE(v, i * 2) : b.writeUInt16LE(v, i * 2))); return b; };

/**
 * All pieces as scripts. only: names of files, for a small place or a test; px: how wide the picture of a whole person is, as for pack().
 * Faces and hands are as sharp as those of whole people; clothes are plainer and half as sharp, or everybody would wait longer to get in.
 */
export async function packWear({ only = null, px = 512 } = {}) {
  const names = readdirSync(FOLDER).filter((f) => f.endsWith('.glb')).map((f) => f.slice(0, -4)).filter((f) => !only || only.includes(f)).sort();
  const back = pretend();
  const made = [];
  try {
    const sheet = await withPieces(['hands'], ([p]) => p.parts.at(-1));
    for (const name of names) made.push(await withPieces([name], ([p]) => pack(name, p, sheet, /^(face|hands)/.test(name) ? WIDE / px : Math.max(2, WIDE / px))));
  } finally {
    back();
  }
  const [least, most] = [Math.min, Math.max].map((f) => [0, 1, 2].map((k) => made.reduce((m, p) => [...p.corners, ...p.flat].reduce((n, c) => f(n, c.pos[k]), m), f === Math.min ? Infinity : -Infinity)));
  const box = [...least, ...least.map((v, k) => most[k] - v)].map((v) => +v.toFixed(5));
  const note = { pieces: made.length, corners: 0, triangles: 0, raw: 0, squeezed: 0, joints: 0, worst: 0, mixed: 0 };
  const scripts = [['wear_index', module('what all pieces of clothing have in common', { box, wide: px, stud: STUD, middle: SKELETON[0].rest, moods: MOODS, pieces: names }), 'all']];
  for (const p of made) {
    const body = bytesOf(p.corners, box, p.under);
    const cuts = bytesOf(p.flat, box);
    const lumps = [body, sixteen(p.tris), cuts, sixteen(p.flatTris)];
    const push = {};
    for (const [title, list] of p.push) {
      push[title] = { from: lumps.reduce((s, b) => s + b.length, 0), count: list.length };
      lumps.push(sixteen(list.map(([v]) => v)), ...[0, 1, 2].map((k) => sixteen(list.map(([, by]) => Math.round((by[k] / box[k + 3]) * 65535)), true)));
    }
    const parts = p.parts.map(({ planes: pic, ...part }) => {
      const picture = lumps.reduce((s, b) => s + b.length, 0);
      lumps.push(pic);
      return { ...part, picture };
    });
    const bytes = Buffer.concat(lumps);
    const small = squeeze(bytes);
    const about = {
      size: bytes.length, n: p.corners.length, tris: p.tris.length, flat: p.flat.length, flatTris: p.flatTris.length, under: p.under || null, hem: p.hem, ride: p.ride, joints: p.joints, parts,
      lids: p.lids, face: p.face, push,
    };
    const [[title, first], ...more] = inPieces(small, `wear_${p.name}_`);
    scripts.push([`wear_${p.name}`, `${module(`the piece ${p.name}`, { more: more.length, about }).trimEnd().slice(0, -1)}\ttext = ${first.trim().slice(7)},\n}\n`, 'all'], ...more.map(([, text], i) => [`${title.slice(0, -1)}${i + 2}`, text, 'all']));
    note.corners += p.corners.length;
    note.triangles += (p.tris.length + p.flatTris.length) / 3;
    note.raw += bytes.length;
    note.squeezed += small.length;
    note.joints = Math.max(note.joints, p.joints.length);
    note.worst = Math.max(note.worst, p.worst);
    for (const part of p.parts) for (const l of part.levels) note.mixed += (l.mixed?.count || 0) / 3;
  }
  const long = scripts.filter(([, text]) => text.length > 199900);
  if (long.length) throw new Error(`Too long for one script: ${long.map(([n, t]) => `${n} (${t.length})`).join(', ')}`);
  return { scripts, note };
}
