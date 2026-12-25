// Puts a finished person into glTF files: one for the web page, one for Roblox Studio. See CONTRACT in glb.mjs' header.
import { SKIN_MID, TONES } from '../../client/render/people/tones.js';
import { Glb } from './glb.mjs';
import { halve, writeJpeg, writePng } from './images.mjs';
import { BONES, SEGMENTS, boneIndex } from './skeleton.mjs';

const N = BONES.length;
const REACH = 2; // metres that the whole numbers of a position stand for

/** All vertices of all sizes, sorted by segment; the same corner in two segments is there twice. */
function gather(mesh, levels, followOf, morphs, holy = () => false) {
  const count = mesh.piece.length;
  const slots = new Map(SEGMENTS.map((s) => [s, { list: [], seen: new Map(), tris: levels.map(() => []), clean: levels.map(() => []) }]));
  const make = (v, extra) => {
    if (v < count) {
      const q = mesh.from[v] < 0 ? -1 : followOf(mesh.piece[v], mesh.from[v]); // corners made by a cut stay where they are
      return { pos: mesh.pos.slice(v * 3, v * 3 + 3), normal: mesh.normal.slice(v * 3, v * 3 + 3), uv: mesh.uv.slice(v * 2, v * 2 + 2), w: mesh.weights[v], face: q < 0 ? null : morphs.map((m) => [m.d[q * 3], m.d[q * 3 + 1], m.d[q * 3 + 2]]) };
    }
    const e = extra[v - count];
    const [a, b] = [make(e.a, extra), make(e.b, extra)];
    const mix = (x, y) => x.map((p, k) => p + (y[k] - p) * e.t);
    const normal = mix(a.normal, b.normal);
    const l = Math.hypot(...normal) || 1;
    return { pos: e.pos, normal: normal.map((x) => x / l), uv: mix(a.uv, b.uv), w: e.weights, face: a.face && b.face ? a.face.map((m, i) => mix(m, b.face[i])) : null };
  };
  const pieceOf = (c, extra) => (c < count ? mesh.piece[c] : pieceOf(extra[c - count].a, extra));
  levels.forEach(({ faces, extra }, l) => {
    for (const { v, s } of faces) {
      const slot = slots.get(s);
      const tris = holy(pieceOf(v[0], extra)) ? slot.clean[l] : slot.tris[l];
      for (const c of v) {
        const id = c < count ? c : `${l}:${c}`;
        let at = slot.seen.get(id);
        if (at === undefined) {
          at = slot.list.length;
          slot.seen.set(id, at);
          slot.list.push(make(c, extra));
        }
        tris.push(at);
      }
    }
  });
  // What no blood may touch comes last; `stain` says how many of the others there are.
  for (const slot of slots.values()) {
    slot.stain = slot.tris[0].length;
    slot.tris = slot.tris.map((t, l) => [...t, ...slot.clean[l]]);
  }
  return slots;
}

/** The four bones that matter most, as bytes that add up to 255. */
function four(w) {
  const top = [...w.keys()].filter((b) => w[b] > 0.004).sort((a, b) => w[b] - w[a]).slice(0, 4);
  while (top.length < 4) top.push(top[0] ?? 0);
  const sum = [0, 1, 2, 3].reduce((s, i) => s + (top.indexOf(top[i]) === i ? w[top[i]] : 0), 0) || 1;
  const k = top.map((b, i) => (top.indexOf(b) === i ? Math.round((w[b] / sum) * 255) : 0));
  k[0] += 255 - k.reduce((a, b) => a + b);
  return [top.map((b, i) => (k[i] ? b : 0)), k];
}

const short = (v) => +v.toFixed(6); // a thousandth of a millimetre is plenty
const whole = (v, k) => Math.max(-k, Math.min(k, Math.round(v * k)));

function skeletonNodes(glb, rest, scale) {
  const first = glb.json.nodes.length;
  const turn = (f, v) => f.map((a) => a[0] * v[0] + a[1] * v[1] + a[2] * v[2]);
  const inverse = new Float32Array(N * 16);
  rest.forEach((b, i) => {
    const up = b.parent ? rest[boneIndex(b.parent)] : null;
    const d = up ? turn(up.frame, b.rest.map((v, k) => v - up.rest[k])) : b.rest;
    // Rotation relative to the parent: conj(q parent) * q.
    const [x, y, z, w] = up ? [-up.q[0], -up.q[1], -up.q[2], up.q[3]] : [0, 0, 0, 1];
    const [a, e, c, g] = b.q;
    glb.node({ name: b.name, translation: d.map(short), rotation: [w * a + x * g + y * c - z * e, w * e - x * c + y * g + z * a, w * c + x * e - y * a + z * g, w * g - x * a - y * e - z * c].map(short) });
    if (up) (glb.json.nodes[first + boneIndex(b.parent)].children ||= []).push(first + i);
    const at = turn(b.frame, b.rest);
    for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) inverse[i * 16 + c * 4 + r] = b.frame[r][c] * scale;
    for (let r = 0; r < 3; r++) inverse[i * 16 + 12 + r] = -at[r];
    inverse[i * 16 + 15] = 1;
  });
  glb.json.skins = [{ joints: rest.map((_, i) => first + i), inverseBindMatrices: glb.array(inverse, 'MAT4', { target: 0 }), skeleton: first }];
  glb.json.scenes[0].nodes.push(first);
}

/** A mesh with vertices of its own. whole numbers for the web, fractions for Roblox. */
function vertices(glb, list, small, morphs = null) {
  const n = list.length;
  const pos = small ? new Int16Array(n * 4) : new Float32Array(n * 3);
  const nor = small ? new Int8Array(n * 4) : new Float32Array(n * 3);
  const uv = small ? new Uint16Array(n * 2) : new Float32Array(n * 2);
  const joints = new Uint8Array(n * 4);
  const weights = new Uint8Array(n * 4);
  const step = small ? 4 : 3;
  list.forEach((v, i) => {
    for (let k = 0; k < 3; k++) {
      pos[i * step + k] = small ? whole(v.pos[k] / REACH, 32767) : v.pos[k];
      nor[i * step + k] = small ? whole(v.normal[k], 127) : v.normal[k];
    }
    for (let k = 0; k < 2; k++) uv[i * 2 + k] = small ? Math.round(Math.max(0, Math.min(1, v.uv[k])) * 65535) : v.uv[k];
    const [b, w] = four(v.w);
    joints.set(b, i * 4);
    weights.set(w, i * 4);
  });
  const o = small ? { pad: 4, normalized: true } : {};
  const pool = (name) => (small ? { pool: name } : {});
  const attributes = {
    POSITION: glb.array(pos, 'VEC3', { ...o, bounds: true, ...pool('places') }), NORMAL: glb.array(nor, 'VEC3', { ...o, ...pool('normals') }), TEXCOORD_0: glb.array(uv, 'VEC2', { normalized: small, ...pool('uv') }),
    JOINTS_0: glb.array(joints, 'VEC4', pool('joints')), WEIGHTS_0: glb.array(weights, 'VEC4', { normalized: true, ...pool('weights') }),
  };
  const targets = morphs && list.some((v) => v.face) && morphs.map((_, m) => {
    const rows = new Map();
    list.forEach((v, i) => {
      const d = v.face?.[m].map((x) => whole(x / REACH, 32767));
      if (d && Math.hypot(...d) > (small ? 6 : 3)) rows.set(i, d); // less than half a millimetre is nothing
    });
    return { POSITION: glb.sparse(rows, n, Int16Array, true) };
  });
  return { attributes, targets };
}

function addMesh(glb, name, geometry, tris, material, extras, small = false) {
  const { attributes, targets } = geometry;
  const p = { attributes, indices: glb.array(Uint16Array.from(tris), 'SCALAR', { target: 34963, pool: small ? 'corners' : null }), material };
  if (targets) p.targets = targets;
  glb.json.meshes.push({ ...(small ? {} : { name }), primitives: [p], ...(targets ? { extras: { targetNames: extras } } : {}) });
  glb.json.scenes[0].nodes.push(glb.node({ name, mesh: glb.json.meshes.length - 1, skin: 0 }));
}

const srgb = (v) => 255 * Math.max(0, Math.min(1, v)) ** (1 / 2.2);

export function save({ key, rest, m, pieces, levels, lids, picture, hair, morphs, tone, roblox, limit = 600000 }) {
  const plain = !picture.normal; // drawn people: no normal map, and roughness sits in the blue of the mask
  const slots = gather(m, levels, (k, v) => pieces[k].morph(v), morphs, (k) => pieces[k].clean);
  const strands = hair && gather(hair.m, hair.levels.map((tris) => ({ faces: Array.from({ length: tris.length / 3 }, (_, i) => ({ v: tris.slice(i * 3, i * 3 + 3), s: 'Head' })), extra: [] })), () => -1, morphs).get('Head');
  const many = levels.map((l, i) => l.faces.length + (hair ? hair.levels[i].length / 3 : 0));
  const out = (small, less = 0) => {
    const glb = new Glb();
    if (small) glb.json.extensionsUsed = glb.json.extensionsRequired = ['KHR_mesh_quantization'];
    skeletonNodes(glb, rest, small ? REACH : 1);
    const quality = small ? [(plain ? 90 : 80) - less, 74 - less, 65] : [92, 92, 85];
    const jpeg = (img, q, half) => glb.image(writeJpeg(img, q, half), 'image/jpeg');
    let color;
    if (small) color = jpeg(picture.color, quality[0], true);
    else {
      // The mask goes into the alpha: 0 = the player's colour shows; shading on it is black with a little alpha.
      const { w, h, data } = picture.color;
      const c = new Uint8ClampedArray(data);
      const t = TONES[tone];
      for (let i = 0; i < c.length; i += 4) {
        const [dye, skin] = [picture.mask.data[i] / 255, picture.mask.data[i + 1] / 255];
        if (skin) for (let k = 0; k < 3; k++) c[i + k] = srgb(((c[i + k] / 255) ** 2.2 / SKIN_MID) * t[k]) * skin + c[i + k] * (1 - skin);
        const l = data[i] / 255;
        c[i + 3] = 255 * (1 - dye * l);
        for (let k = 0; k < 3; k++) c[i + k] *= 1 - dye;
      }
      color = glb.image(writePng({ w, h, data: c }), 'image/png');
    }
    const surface = { baseColorTexture: { index: color } };
    glb.json.materials = [{ name: key, pbrMetallicRoughness: surface }];
    if (plain) {
      surface.metallicFactor = 0;
      if (!small) {
        const { w, h, data } = picture.mask;
        const gloss = new Uint8ClampedArray(data.length);
        for (let i = 0; i < data.length; i += 4) { gloss[i] = 255; gloss[i + 1] = data[i + 2]; gloss[i + 3] = 255; }
        surface.metallicRoughnessTexture = { index: jpeg({ w, h, data: gloss }, quality[2], true) };
      }
    } else {
      glb.json.materials[0].normalTexture = { index: jpeg(picture.normal, quality[1], small) };
      // The page wants r = roughness, g = metal (Kit.surface); everybody else what glTF says: g = roughness, b = metal.
      const gloss = small ? halve(picture.rough, 512) : picture.rough;
      if (small) for (let i = 0; i < gloss.data.length; i += 4) { gloss.data[i] = gloss.data[i + 1]; gloss.data[i + 1] = gloss.data[i + 2]; }
      surface.metallicRoughnessTexture = { index: jpeg(gloss, quality[2], true) };
    }
    const extras = { look: key, triangles: many };
    if (small) extras.stain = Object.fromEntries([...slots].filter(([, s]) => s.stain < s.tris[0].length).map(([name, s]) => [name, s.stain]));
    if (small) {
      const mask = halve(picture.mask, 512);
      const few = plain && fewer(mask);
      extras.mask = glb.json.textures[glb.image(few ? writePng(few, few.colors) : writePng(mask, 'rgb'), 'image/png')].source;
    }
    if (hair) {
      const h = hair.picture.color;
      const t = palette(halve(h, small ? 512 : 1024));
      glb.json.materials.push({ name: `${key} hair`, alphaMode: 'MASK', alphaCutoff: 0.45, doubleSided: true, pbrMetallicRoughness: { baseColorTexture: { index: glb.image(writePng(t, t.colors), 'image/png') }, roughnessFactor: 0.6, metallicFactor: 0 } });
    }
    glb.json.asset.extras = extras;
    const names = morphs.map((x) => x.name);
    const compact = (list, tris) => { const seen = new Map(); const l = []; return [tris.map((v) => { if (!seen.has(v)) { seen.set(v, l.length); l.push(list[v]); } return seen.get(v); }), l]; };
    const put = (name, slot, material, shared, from = 0) => {
      slot.tris.forEach((tris, l) => {
        if (!tris.length) return;
        if (small) addMesh(glb, `${name}@${l}`, shared, from ? tris.map((v) => v + from) : tris, material, names, true);
        else { const [t, list] = compact(slot.list, tris); addMesh(glb, `${name}@${l}`, vertices(glb, list, false), t, material); }
      });
    };
    // For the page all segments share one list of corners. The head has the same list again with its moods.
    const everybody = small ? [...slots.values()].flatMap((s) => s.list) : [];
    const body = small ? vertices(glb, everybody, true, morphs) : null;
    let from = 0;
    for (const [name, slot] of slots) {
      put(name, slot, 0, body && (name === 'Head' ? body : { attributes: body.attributes }), from);
      from += slot.list.length;
    }
    if (strands) put('Hair', strands, 1, small ? vertices(glb, strands.list, true) : null);
    const discs = [];
    const all = []; // the page gets the corners of all lids in one list
    for (const lid of lids) {
      const n = lid.ring;
      for (const [end, side, bone, { pos, uv }] of [['CapUp', -1, lid.cut.segment, lid.falls], ['CapDown', 1, lid.cut.stays, lid.stays || lid.falls]]) {
        const list = [];
        const w = new Float32Array(N);
        w[boneIndex(bone)] = 1;
        for (let i = 0; i < pos.length / 3; i++) list.push({ pos: pos.slice(i * 3, i * 3 + 3), normal: lid.cut.n.map((v) => v * side), uv: uv.slice(i * 2, i * 2 + 2), w });
        const tris = [];
        for (let i = 0; i < n; i++) {
          const j = (i + 1) % n;
          for (const t of [[0, 1 + i, 1 + j], [1 + i, 1 + n + i, 1 + n + j], [1 + i, 1 + n + j, 1 + j]]) tris.push(...t);
        }
        // Which way round? Both lids look away from their own piece.
        const [a, b, c] = [0, 1, 1 + (n >> 2)].map((v) => list[v].pos);
        const u = [0, 1, 2].map((k) => b[k] - a[k]);
        const v = [0, 1, 2].map((k) => c[k] - a[k]);
        const out = (u[1] * v[2] - u[2] * v[1]) * list[0].normal[0] + (u[2] * v[0] - u[0] * v[2]) * list[0].normal[1] + (u[0] * v[1] - u[1] * v[0]) * list[0].normal[2];
        if (out < 0) for (let i = 0; i < tris.length; i += 3) [tris[i + 1], tris[i + 2]] = [tris[i + 2], tris[i + 1]];
        const name = `${lid.cut.segment}_${end}`;
        if (small) { discs.push([name, tris.map((v) => v + all.length)]); all.push(...list); }
        else addMesh(glb, name, vertices(glb, list, false), tris, 0);
      }
    }
    if (small) { const shared = vertices(glb, all, true); for (const [name, tris] of discs) addMesh(glb, name, shared, tris, 0, null, true); }
    return glb.bytes();
  };
  // A look has a limit to its weight: pictures give way before shapes do.
  let web = out(true);
  for (let less = 4; web.length > limit && less < 32; less += 4) web = out(true, less);
  return { web, roblox: roblox ? out(false) : null, note: `${Math.round(web.length / 1000)} kB, triangles ${many.join(' / ')}, vertices ${[...slots.values()].reduce((s, x) => s + x.list.length, 0)}${hair ? ` + ${strands.list.length}` : ''}` };
}

/** A mask in at most 256 colours: it knows few in-between tones, and takes half the room that way. */
function fewer({ w, h, data }) {
  for (const steps of [32, 16, 8, 4]) {
    const round = (v) => Math.round(Math.round((v / 255) * steps) / steps * 255);
    const seen = new Map();
    const colors = [];
    const index = new Uint8Array(w * h);
    let i = 0;
    for (; i < w * h; i++) {
      const c = [round(data[i * 4]), round(data[i * 4 + 1]), round(data[i * 4 + 2])];
      const id = c[0] << 16 | c[1] << 8 | c[2];
      if (!seen.has(id)) { if (colors.length === 256) break; seen.set(id, colors.length); colors.push(c); }
      index[i] = seen.get(id);
    }
    if (i === w * h) return { w, h, data: index, colors };
  }
  return null;
}

/** Hair in 32 colours: eight shades, four steps of see-through. Four times smaller, and nobody can tell. */
function palette({ w, h, data }) {
  let [r, g, b, n] = [0, 0, 0, 0];
  for (let i = 0; i < data.length; i += 4) if (data[i + 3] > 200) { r += data[i]; g += data[i + 1]; b += data[i + 2]; n++; }
  const mid = [r / n, g / n, b / n];
  const colors = [];
  for (let a = 0; a < 4; a++) for (let l = 0; l < 8; l++) colors.push([...mid.map((c) => Math.min(255, Math.round(c * (0.25 + l * 0.25)))), a * 85]);
  const index = new Uint8Array(w * h);
  const m = (mid[0] + mid[1] + mid[2]) || 1;
  for (let i = 0; i < w * h; i++) {
    const l = (data[i * 4] + data[i * 4 + 1] + data[i * 4 + 2]) / m;
    const a = Math.round(data[i * 4 + 3] / 85);
    index[i] = a * 8 + (a ? Math.max(0, Math.min(7, Math.round((l - 0.25) * 4))) : 3);
  }
  return { w, h, data: index, colors };
}
