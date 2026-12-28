// Packs Camlock for Roblox: the town as the page draws it, in a few dozen meshes with the lamplight painted into their colours, and its pictures.
//
//   node tools/roblox/town.mjs     draws the town anew in a headless browser and writes tools/roblox/town/ (a minute, needs Playwright)
//
// place.mjs --town takes what lies there, so nobody needs a browser to write the place; scenery.luau makes it into meshes again.
// Run it after changes of what the town looks like (client/render/arenas/town*.js). test/scenery.test.js only notices if something that one
// can bump into has moved.
//
// What decides how it is cut up is the frame rate. Roblox draws every mesh by itself, and leaves out what is out of the picture or
// behind something. So: one version of everything (the page's `medium`, without the far ones: Roblox makes those itself), cut along the
// lines in CELLS; and in every cell one mesh for each stuff in STUFF, one for its pictures, one for what shines, one for what has holes, one for what fades.
//
// What people change by what they do is not in there but comes piece by piece (`pieces` in the parts of the page's town): the fronts of the eight
// houses in each of their five stages, everything one can have in one's room at each level, the bronze. Then shows.luau only has to choose.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';
import { writePng } from '../people/images.mjs';
import { STUD, inPieces, known, module, png, squeeze } from './pack.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..', '..');
export const FOLDER = path.join(HERE, 'town');

// ---------------------------------------------------------------- in the page

/** Every triangle of the town as it stands: which piece it belongs to, what it is made of, its corners as eleven numbers each (place, normal, colour, pixel of its picture). */
async function collect(quality) {
  const [THREE, { Kit }, { ARENAS }, maps, { MATERIALS }, { LEVELS }] = await Promise.all([
    '/client/vendor/three.module.min.js', '/client/render/kit.js', '/client/render/arenas/index.js', '/shared/maps.js', '/client/render/surfaces/table.js', '/client/render/post/levels.js',
  ].map((p) => import(p)));
  const kit = new Kit(new THREE.WebGLRenderer(), LEVELS[quality]);
  const arena = await ARENAS.town(kit, maps.MAPS.town, { quality, apart: true });
  arena.update?.(0, 0, { time: 0, t: 0, fighters: [], items: [], ground: new maps.Ground(maps.MAPS.town) });
  arena.group.updateMatrixWorld(true);
  const [M, OWN, N3] = [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix3()];
  const [V, N] = [new THREE.Vector3(), new THREE.Vector3()];
  const maps2 = new Map(); // texture -> its number
  const piles = new Map();
  const left = {};
  let lit = 0.6; // from here on something shines by itself
  const take = (o) => {
    if (!o.isMesh || !o.geometry.attributes.position) return;
    let [name, hidden] = ['', false];
    for (let p = o; p; p = p.parent) {
      name ||= p.name;
      hidden ||= !p.visible;
    }
    const material = Array.isArray(o.material) ? o.material[0] : o.material;
    const at = o.geometry.attributes;
    const index = o.geometry.index ? o.geometry.index.array : Array.from({ length: at.position.count }, (_, i) => i);
    const water = name === 'canal';
    if ((material.isShaderMaterial && !water) || material.visible === false || o.isSkinnedMesh) {
      left[name || 'nameless'] = (left[name || 'nameless'] || 0) + index.length / 3;
      return;
    }
    const map = !water && material.map?.image ? material.map : null;
    if (map && !maps2.has(map)) maps2.set(map, maps2.size);
    const see = material.alphaTest > 0 ? 'holes' : material.transparent ? 'soft' : ''; // cut out, or fading: Roblox draws the two in different ways
    for (let copy = 0; copy < (o.isInstancedMesh ? o.count : 1); copy++) {
      M.copy(o.matrixWorld);
      if (o.isInstancedMesh) {
        o.getMatrixAt(copy, OWN);
        M.multiply(OWN);
      }
      N3.getNormalMatrix(M);
      const piece = o.userData.apart ? `${name}${copy}` : name;
      for (let i = 0; i + 2 < index.length; i += 3) {
        const c = [index[i], index[i + 1], index[i + 2]];
        const glow = at.glow ? at.glow.getX(c[0]) : 0;
        const made = water ? 'water' : MATERIALS[at.glow?.itemSize > 1 ? Math.round(at.glow.getY(c[0])) % 32 : 0]?.key || 'plain';
        let picture = -1;
        if (map && at.uv) {
          const [u, v] = [c.map((k) => at.uv.getX(k) * map.image.width), c.map((k) => at.uv.getY(k) * map.image.height)];
          if (Math.max(...u) - Math.min(...u) + Math.max(...v) - Math.min(...v) > 0.01) picture = maps2.get(map);
        }
        const key = [piece, made, picture, picture >= 0 ? see : '', glow > lit ? 1 : 0, hidden ? 1 : 0].join('|');
        if (!piles.has(key)) piles.set(key, { piece, made, picture, see: picture >= 0 ? see : '', lit: glow > lit, hidden, numbers: [] });
        const { numbers } = piles.get(key);
        for (const k of c) {
          V.fromBufferAttribute(at.position, k).applyMatrix4(M);
          if (at.normal) N.fromBufferAttribute(at.normal, k).applyMatrix3(N3).normalize();
          else N.set(0, 1, 0);
          const color = at.color ? [at.color.getX(k), at.color.getY(k), at.color.getZ(k)] : water ? [0.03, 0.045, 0.05] : material.color.toArray();
          const pixel = picture >= 0 ? [at.uv.getX(k) * map.image.width, (1 - at.uv.getY(k)) * map.image.height] : [0, 0];
          numbers.push(V.x, V.y, V.z, N.x, N.y, N.z, ...color, ...pixel);
        }
      }
    }
  };
  arena.group.traverse(take);
  const things = {};
  for (const { name, f, light, fill, thing } of arena.pieces()) {
    const g = new THREE.Group();
    g.name = name;
    if (f) {
      for (const [flat, transparent] of [[f, false], [f.glass, true]]) if (!flat.empty) g.add(flat.bake(light, fill).mesh(kit, { transparent, fixed: true }));
    } else {
      const { key, slot, half, grip, turn } = thing;
      const short = (list) => list.map((v) => +v.toFixed(4));
      things[key] = { slot, half: short(half), grip: short(grip), turn: short(turn) };
      if (slot < 0) continue; // the weapons themselves are in the place already
      const { color, normal } = thing.g.attributes;
      for (let i = 0; i < color.count; i++) color.setXYZ(i, ...[0.62, 0.58, 0.54].map((v, k) => color.getComponent(i, k) * v * (0.85 + 0.25 * normal.getY(i))));
      g.add(new THREE.Mesh(thing.g, new THREE.MeshBasicMaterial()));
    }
    for (const o of g.children) o.name = name;
    lit = Math.max(0.6, (fill || 0) + 0.02); // in a room under the street nearly all light is painted
    g.updateMatrixWorld(true);
    g.traverse(take);
  }
  const text = (bytes) => {
    let s = '';
    for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768));
    return btoa(s);
  };
  const pictures = [...maps2.keys()].map((map) => {
    const canvas = document.createElement('canvas');
    canvas.width = map.image.width;
    canvas.height = map.image.height;
    canvas.getContext('2d').drawImage(map.image, 0, 0);
    return canvas.toDataURL('image/png').split(',')[1];
  });
  return { left, pictures, things, piles: [...piles.values()].map(({ numbers, ...p }) => ({ ...p, count: numbers.length / 33, numbers: text(new Uint8Array(new Float32Array(numbers).buffer)) })) };
}

/** Draws the town in a browser and brings back what `collect` has found. */
export async function draw(quality = 'medium') {
  const require = createRequire(import.meta.url);
  const playwright = (() => { try { return require('playwright'); } catch { return require(`${require('node:child_process').execSync('npm root -g')}`.trim() + '/playwright'); } })();
  const types = { '.js': 'text/javascript', '.woff2': 'font/woff2', '.png': 'image/png', '.json': 'application/json' };
  const server = createServer(async (q, r) => {
    const at = decodeURIComponent(new URL(q.url, 'http://x').pathname);
    if (at === '/') return r.writeHead(200, { 'content-type': 'text/html' }).end('<!doctype html><meta charset="utf-8"><title>town</title>');
    try {
      const body = await readFile(path.join(ROOT, at));
      return r.writeHead(200, { 'content-type': types[path.extname(at)] || 'application/octet-stream' }).end(body);
    } catch {
      return r.writeHead(404).end();
    }
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  const browser = await playwright.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try {
    const page = await browser.newPage();
    page.on('pageerror', (e) => console.error('page:', e.message));
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    const found = await page.evaluate(collect, quality);
    for (const p of found.piles) {
      const b = Buffer.from(p.numbers, 'base64');
      p.numbers = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
    }
    found.pictures = found.pictures.map((p) => Buffer.from(p, 'base64'));
    return found;
  } finally {
    await browser.close();
    server.close();
  }
}

// ---------------------------------------------------------------- what goes where

/** Pieces that are left out: what flies, flickers or is only air. The page moves them in every frame; here they would be a draw call each. */
const LEFT_OUT = /^(pigeons|sparks|vapour|cage-light)$/;
/** Pieces that move or change stay parts of their own, by this name, so that a script can take hold of them. */
const OWN = /^(doner|train|cage-gate\d|cage-board)$/;
/** Pieces of which only some are to be seen, see `pieces` in client/render/arenas/town.js. */
const CHOICE = /^(front|room|gear|hang|statue)-/;
/** Those that lie round the middle of the floor of a room. */
const INSIDE = /^(room|gear|hang)-/;
/** What the stuffs of the page (client/render/surfaces/table.js) are here. The others have no grain that one could see from two metres: plain. */
const STUFF = { brick: 'brick', concrete: 'stone', asphalt: 'road', water: 'water' };
/** Where the town is cut: at these x and z, in metres. What most triangles are of is cut finer, the rest only into three strips. */
const STRIPS = [-12, 12];
const ROWS = [-22, -4, 20];
const NAMES = ['west', 'middle', 'east'];
const FAR = 74; // metres from the middle: from here on it is only the city all round
const UNDER = -5; // metres: below this are the rooms under the street
const step = (list, v) => list.filter((l) => v >= l).length;

/** One picture for each of these, so that no mesh needs two: the High Street has as many signs as both sides together. */
const sheetAt = (piece, x, y, z) => (INSIDE.test(piece) ? 'room' : y < UNDER || Math.hypot(x, z) > FAR ? 'far' : step(STRIPS, x) === 1 ? `middle${z < ROWS[1] ? 1 : 2}` : NAMES[step(STRIPS, x)]);

function kindOf(p, bright) {
  if (p.piece === 'cage-board') return 'flat'; // who holds the Cage is written on it by a script: here it is switched off
  if (p.picture >= 0) return p.see || (p.lit ? 'shine' : 'picture');
  return p.lit && bright ? 'lamp' : STUFF[p.made] || 'flat';
}

/** The same for a small piece of its own: as few meshes as will do. What has no picture can be one with what has one, and only a wall is worth its bricks. */
const plainer = (piece, kind, drawn) => (kind === 'holes' || kind === 'soft' || (kind === 'brick' && CHOICE.test(piece)) || (kind === 'lamp' && /^room-/.test(piece)) || (kind === 'shine' && /^front-/.test(piece)) ? kind : drawn ? 'picture' : CHOICE.test(piece) ? 'flat' : kind);

// ---------------------------------------------------------------- pictures

const linear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const srgb = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
const LINEAR = Float32Array.from({ length: 256 }, (_, i) => linear(i / 255));

const PX = { far: 512, room: 512, else: 1024 }; // how wide a sheet is. Roblox takes no wider ones than 1024
const EDGE = 3; // pixels round each picture that repeat its rim, or its neighbour would show from far away
const GLOW = 4; // the pictures of what shines are so many times smaller

/** Rectangles that belong together: those that touch each other. list: [x0, y0, x1, y1, ...], changed and returned. */
function joined(list) {
  for (let again = true; again;) {
    again = false;
    for (let i = 0; i < list.length; i++) {
      for (let j = list.length - 1; j > i; j--) {
        const [a, b] = [list[i], list[j]];
        if (a.r[0] >= b.r[2] || b.r[0] >= a.r[2] || a.r[1] >= b.r[3] || b.r[1] >= a.r[3]) continue;
        a.r = [Math.min(a.r[0], b.r[0]), Math.min(a.r[1], b.r[1]), Math.max(a.r[2], b.r[2]), Math.max(a.r[3], b.r[3])];
        for (const k of ['px', 'world', 'weight']) a[k] += b[k];
        a.light = a.light.map((v, k) => v + b.light[k]);
        a.fine = Math.min(a.fine, b.fine);
        list.splice(j, 1);
        again = true;
      }
    }
  }
  return list;
}

/** Finds a place for every rectangle [w, h] in a square, the longest first: always the corner where the least is left over. null = they do not fit. */
function laid(sizes, side) {
  let free = [[0, 0, side, side]];
  const places = [];
  for (const [i, [w, h]] of [...sizes.entries()].sort((a, b) => Math.max(...b[1]) - Math.max(...a[1]) || b[1][0] * b[1][1] - a[1][0] * a[1][1] || a[0] - b[0])) {
    let best = null;
    for (const [x, y, fw, fh] of free) {
      if (w > fw || h > fh) continue;
      const rest = Math.min(fw - w, fh - h) * 4096 + Math.max(fw - w, fh - h);
      if (!best || rest < best.rest) best = { rest, x, y };
    }
    if (!best) return null;
    places[i] = [best.x, best.y];
    const next = [];
    for (const f of free) {
      const [x, y, fw, fh] = f;
      if (best.x >= x + fw || best.x + w <= x || best.y >= y + fh || best.y + h <= y) {
        next.push(f);
        continue;
      }
      if (best.x > x) next.push([x, y, best.x - x, fh]);
      if (best.x + w < x + fw) next.push([best.x + w, y, x + fw - best.x - w, fh]);
      if (best.y > y) next.push([x, y, fw, best.y - y]);
      if (best.y + h < y + fh) next.push([x, best.y + h, fw, y + fh - best.y - h]);
    }
    free = next.filter((a, k) => !next.some((b, m) => m !== k && a[0] >= b[0] && a[1] >= b[1] && a[0] + a[2] <= b[0] + b[2] && a[1] + a[3] <= b[1] + b[3] && (m < k || a.some((v, n) => v !== b[n]))));
  }
  return places;
}

/** Draws the rectangle r of a picture w x h pixels large to (x, y) of a sheet, times `light`, with its rim EDGE pixels wide round it. */
function copied(sheet, from, r, [x, y], [w, h], light, solid) {
  const [kx, ky] = [(r[2] - r[0]) / w, (r[3] - r[1]) / h];
  const box = new Float64Array(w * h * 4);
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const [x0, x1, y0, y1] = [r[0] + i * kx, r[0] + (i + 1) * kx, r[1] + j * ky, r[1] + (j + 1) * ky];
      const sum = [0, 0, 0, 0];
      let all = 0;
      for (let sy = Math.floor(y0); sy < y1; sy++) {
        for (let sx = Math.floor(x0); sx < x1; sx++) {
          const k = (Math.min(x1, sx + 1) - Math.max(x0, sx)) * (Math.min(y1, sy + 1) - Math.max(y0, sy));
          const at = (Math.min(from.h - 1, Math.max(0, sy)) * from.w + Math.min(from.w - 1, Math.max(0, sx))) * 4;
          const a = from.data[at + 3] / 255;
          // What is see-through counts for its colour a little all the same, or the rim of every letter would go black.
          const seen = k * (a + 0.004);
          for (let c = 0; c < 3; c++) sum[c] += LINEAR[from.data[at + c]] * seen;
          sum[3] += k * a;
          all += seen;
          box[(j * w + i) * 4 + 3] += k;
        }
      }
      const at = (j * w + i) * 4;
      const whole = box[at + 3];
      for (let c = 0; c < 3; c++) box[at + c] = srgb(Math.min(1, (sum[c] / all) * light[c])) * 255;
      box[at + 3] = solid ? 255 : (sum[3] / whole) * 255; // what is clear in a solid picture is black in the page, and nobody knows what it would be in Roblox
    }
  }
  for (let j = -EDGE; j < h + EDGE; j++) {
    for (let i = -EDGE; i < w + EDGE; i++) {
      const [px, py] = [x + i, y + j];
      if (px < 0 || py < 0 || px >= sheet.w || py >= sheet.h) continue;
      const at = (Math.min(h - 1, Math.max(0, j)) * w + Math.min(w - 1, Math.max(0, i))) * 4;
      sheet.data.set(box.subarray(at, at + 4), (py * sheet.w + px) * 4);
    }
  }
}

/**
 * Puts everything of one sheet's triangles that has a picture together on one square. Fine ones are made smaller until all of them fit.
 * Changes the corners of `tris` (each { p, i }: pile and where it begins in there) from pixels of the old picture to shares of the new one.
 */
function sheetOf(name, tris, pictures) {
  const spots = new Map();
  for (const { p, i, kind } of tris) {
    const f = p.numbers;
    const [u, v] = [[f[i + 9], f[i + 20], f[i + 31]], [f[i + 10], f[i + 21], f[i + 32]]];
    const r = [Math.floor(Math.min(...u) + 0.02), Math.floor(Math.min(...v) + 0.02), Math.ceil(Math.max(...u) - 0.02), Math.ceil(Math.max(...v) - 0.02)];
    const [e, g] = [[11, 12, 13].map((k) => f[i + k] - f[i + k - 11]), [22, 23, 24].map((k) => f[i + k] - f[i + k - 22])];
    const world = Math.hypot(e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0]) / 2;
    const px = Math.abs((u[1] - u[0]) * (v[2] - v[0]) - (v[1] - v[0]) * (u[2] - u[0])) / 2;
    const key = `${p.picture}|${kind}|${p.lit ? 1 : 0}`;
    if (!spots.has(key)) spots.set(key, new Map());
    const list = spots.get(key);
    const same = list.get(r.join()) || { r, px: 0, world: 0, weight: 0, light: [0, 0, 0], fine: 1e9 };
    same.px += px;
    same.world += world;
    same.weight += world + 1e-6;
    for (let c = 0; c < 3; c++) same.light[c] += ((f[i + 6 + c] + f[i + 17 + c] + f[i + 28 + c]) / 3) * (world + 1e-6);
    // Nobody ever stands nearer than fifty metres to the city all round.
    if (p.piece === 'city') same.fine = 16;
    list.set(r.join(), same);
  }
  const all = [...spots].flatMap(([key, list]) => {
    const [picture, kind, lit] = key.split('|');
    return joined([...list.values()]).map((s) => ({ ...s, picture: +picture, kind, lit: lit === '1', of: key, dense: Math.sqrt(s.px / Math.max(s.world, 1e-6)) }));
  });
  const sized = (most) => all.map((s) => {
    const k = Math.min(1, Math.min(most, s.fine) / s.dense);
    return [Math.max(2, Math.round((s.r[2] - s.r[0]) * k)), Math.max(2, Math.round((s.r[3] - s.r[1]) * k))];
  });
  const side = PX[name] || PX.else;
  let [lo, hi, best] = [4, 260, null];
  for (let n = 0; n < 9; n++) {
    const mid = (lo + hi) / 2;
    const sizes = sized(mid);
    // The first one is the white spot for whatever has no picture.
    const places = laid([[4, 4], ...sizes].map(([w, h]) => [w + 2 * EDGE, h + 2 * EDGE]), side);
    if (places) [lo, best] = [mid, { sizes, places, most: mid }];
    else hi = mid;
  }
  const sheet = { w: side, h: side, data: new Uint8ClampedArray(side * side * 4) };
  const white = best.places[0].map((v) => v + EDGE);
  for (let y = white[1] - EDGE; y < white[1] + 4 + EDGE; y++) for (let x = white[0] - EDGE; x < white[0] + 4 + EDGE; x++) sheet.data.fill(255, (y * side + x) * 4, (y * side + x) * 4 + 4);
  const glow = { w: side / GLOW, h: side / GLOW, data: new Uint8ClampedArray((side / GLOW) ** 2 * 4) };
  all.forEach((s, i) => {
    s.at = best.places[i + 1].map((v) => v + EDGE);
    s.size = best.sizes[i];
    // Whatever has its light in its corners keeps it there. A SurfaceAppearance knows no corners: for those it goes into the picture.
    copied(sheet, pictures[s.picture], s.r, s.at, s.size, s.kind === 'picture' ? [1, 1, 1] : s.light.map((v) => v / s.weight), s.kind === 'picture' || s.kind === 'shine');
    if (!s.lit) return;
    for (let y = Math.floor((s.at[1] - EDGE) / GLOW); y < (s.at[1] + s.size[1] + EDGE) / GLOW; y++) {
      for (let x = Math.floor((s.at[0] - EDGE) / GLOW); x < (s.at[0] + s.size[0] + EDGE) / GLOW; x++) if (x >= 0 && y >= 0 && x < glow.w && y < glow.h) glow.data.fill(255, (y * glow.w + x) * 4, (y * glow.w + x) * 4 + 3);
    }
  });
  for (let i = 3; i < glow.data.length; i += 4) glow.data[i] = 255;
  const find = new Map();
  for (const s of all) find.set(s.of, [...(find.get(s.of) || []), s]);
  for (const t of tris) {
    const f = t.p.numbers;
    const mid = [0, 1].map((k) => (f[t.i + 9 + k] + f[t.i + 20 + k] + f[t.i + 31 + k]) / 3);
    const s = find.get(`${t.p.picture}|${t.kind}|${t.p.lit ? 1 : 0}`).find(({ r }) => mid[0] >= r[0] - 0.03 && mid[0] <= r[2] + 0.03 && mid[1] >= r[1] - 0.03 && mid[1] <= r[3] + 0.03);
    t.uv = [0, 11, 22].map((k) => [0, 1].map((c) => {
      const share = (f[t.i + k + 9 + c] - s.r[c]) / (s.r[c + 2] - s.r[c]);
      return (s.at[c] + Math.min(1, Math.max(0, share)) * s.size[c]) / side;
    }));
  }
  const used = all.reduce((sum, s) => sum + s.size[0] * s.size[1], 0) / (side * side);
  return { name, sheet, glow: all.some((s) => s.lit) ? glow : null, white: white.map((v) => (v + 2) / side), note: { pictures: all.length, sharp: best.most, used } };
}

// ---------------------------------------------------------------- meshes

/** Roblox: https://create.roblox.com/docs/reference/engine/classes/EditableMesh */
const MOST = { corners: 60000, triangles: 20000 };
const GRID = 0.002; // metres. Every corner of the town lies on this grid, so that no crack opens between two meshes

/** One mesh as a lump of bytes: places, normals, colours, places in the picture, triangles. Each number in a list of its own: that packs best. */
function lumpOf(tris, white) {
  const [seen, corners, faces] = [new Map(), [], []];
  const box = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]];
  for (const { p, i } of tris) for (let c = 0; c < 33; c += 11) for (let k = 0; k < 3; k++) {
    box[0][k] = Math.min(box[0][k], p.numbers[i + c + k]);
    box[1][k] = Math.max(box[1][k], p.numbers[i + c + k]);
  }
  let grid = GRID;
  while (Math.max(...box[1].map((v, k) => v - box[0][k])) / grid > 65000) grid *= 2;
  const low = box[0].map((v) => Math.floor(v / grid));
  for (const { p, i, uv, kind } of tris) {
    const all = p.numbers;
    const [e, g] = [11, 22].map((c) => [0, 1, 2].map((k) => all[i + c + k] - all[i + k]));
    const flat = [e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0]];
    const places = [0, 11, 22].map((c) => [0, 1, 2].map((k) => Math.round(all[i + c + k] / grid) - low[k]));
    if (new Set(places.map((v) => v.join())).size < 3 || Math.hypot(...flat) < 1e-9) continue; // too thin to be seen
    faces.push(places.map((place, c) => {
      const f = all.subarray(i + c * 11, i + c * 11 + 11);
      // At the tip of a cone some corners look nowhere: they get what the triangle itself has.
      const [n, long] = Math.hypot(f[3], f[4], f[5]) > 0.1 ? [f.subarray(3, 6), Math.hypot(f[3], f[4], f[5])] : [flat, Math.hypot(...flat) || 1];
      const normal = [0, 1, 2].map((k) => Math.max(-127, Math.min(127, Math.round((n[k] / long) * 127))));
      // What wears a SurfaceAppearance shows no colours of corners: its light is in the picture.
      const color = kind === 'holes' || kind === 'soft' || kind === 'shine' ? [255, 255, 255] : p.piece === 'cage-board' ? [16, 18, 26] : [6, 7, 8].map((k) => Math.round(srgb(Math.max(0, Math.min(1, f[k]))) * 255));
      const spot = (uv ? uv[c] : white || [0, 0]).map((v) => Math.round(v * 65535));
      const key = [...place, ...normal, ...color, ...spot].join();
      let at = seen.get(key);
      if (at === undefined) {
        at = corners.length;
        seen.set(key, at);
        corners.push({ place, normal, color, spot });
      }
      return at;
    }));
  }
  const n = corners.length;
  if (n > MOST.corners || faces.length > MOST.triangles) return null;
  // Measured from the lowest corner that is left: Roblox puts the origin of a part into the middle of its box.
  const least = [0, 1, 2].map((k) => corners.reduce((m, c) => Math.min(m, c.place[k]), Infinity));
  for (const c of corners) c.place = c.place.map((v, k) => v - least[k]);
  const bytes = Buffer.alloc(n * 16 + faces.length * 6);
  corners.forEach((c, i) => {
    c.place.forEach((v, k) => bytes.writeUInt16LE(v, (k * n + i) * 2));
    c.normal.forEach((v, k) => bytes.writeInt8(v, (6 + k) * n + i));
    c.color.forEach((v, k) => bytes.writeUInt8(v, (9 + k) * n + i));
    c.spot.forEach((v, k) => bytes.writeUInt16LE(v, 12 * n + (k * n + i) * 2));
  });
  faces.flat().forEach((v, i) => bytes.writeUInt16LE(v, 16 * n + i * 2));
  return { about: { n, t: faces.length, grid: +(grid / STUD).toFixed(9), low: low.map((v, k) => v + least[k]), high: [0, 1, 2].map((k) => corners.reduce((m, c) => Math.max(m, c.place[k]), 0)) }, bytes };
}

/** Is there nothing in this triangle of a see-through picture that one would miss? */
function faint({ w, h, data }, f, i) {
  for (const [a, b, c] of [[1, 1, 1], [4, 1, 1], [1, 4, 1], [1, 1, 4], [1, 1, 0], [1, 0, 1], [0, 1, 1]]) {
    const [x, y] = [9, 10].map((k) => (f[i + k] * a + f[i + 11 + k] * b + f[i + 22 + k] * c) / (a + b + c));
    if (data[(Math.min(h - 1, Math.floor(y)) * w + Math.min(w - 1, Math.floor(x))) * 4 + 3] > 60) return false;
  }
  return true;
}

/**
 * The whole town: { meshes: [{ name, kind, sheet, n, t, grid, low, high, bytes }], sheets: [{ name, sheet, glow, note }], things }. Pieces to choose from
 * have `of`: which piece, see `pieces` in client/render/arenas/town.js. things: how what one can put away hangs on the rack, { slot, half, grip, turn } as in town-room-rack.js.
 */
export function cut({ piles, pictures, things = {} }) {
  const heaps = new Map(); // name of a mesh -> its triangles
  const sheets = new Map();
  const home = new Map(); // which sheet the pictures of a piece of its own are on: always the same one, wherever its corners are
  const withPicture = new Set(piles.filter((p) => p.picture >= 0 && !p.see && p.piece !== 'cage-board').map((p) => p.piece));
  for (const p of piles) {
    if (LEFT_OUT.test(p.piece)) continue;
    const own = OWN.test(p.piece) || CHOICE.test(p.piece);
    for (let i = 0; i < p.numbers.length; i += 33) {
      const f = p.numbers;
      const [x, y, z] = [0, 1, 2].map((k) => (f[i + k] + f[i + 11 + k] + f[i + 22 + k]) / 3);
      // Pools of light on the ground: they are in the colours of the corners already, and would be drawn over half of every picture.
      if (p.lit && p.see && faint(pictures[p.picture], f, i)) continue;
      const bright = Math.max(...[6, 7, 8].map((k) => (f[i + k] + f[i + 11 + k] + f[i + 22 + k]) / 3)) > 0.5;
      const kind = own ? plainer(p.piece, kindOf(p, bright), withPicture.has(p.piece)) : kindOf(p, bright);
      if (own && !home.has(p.piece)) home.set(p.piece, sheetAt(p.piece, x, y, z));
      const sheet = own ? home.get(p.piece) : sheetAt(p.piece, x, y, z);
      const drawn = p.picture >= 0 && p.piece !== 'cage-board';
      let where = NAMES[step(STRIPS, x)];
      if (own) where = p.piece;
      else if (sheet === 'far') where = y < UNDER ? 'under' : 'far';
      else if (drawn) where = sheet;
      else if (kind === 'flat') where += step(ROWS, z) + 1;
      const t = { p, i, kind };
      const name = `${where}|${kind}`;
      if (!heaps.has(name)) heaps.set(name, { where, kind, sheet: null, tris: [] });
      heaps.get(name).tris.push(t);
      if (!drawn) continue;
      heaps.get(name).sheet = sheet;
      if (!sheets.has(sheet)) sheets.set(sheet, []);
      sheets.get(sheet).push(t);
    }
  }
  const laidOut = new Map([...sheets].map(([name, tris]) => [name, sheetOf(name, tris, pictures)]));
  const meshes = [];
  const add = (h, tris, part) => {
    const lump = lumpOf(tris, h.sheet && laidOut.get(h.sheet).white);
    if (lump) {
      const choice = CHOICE.test(h.where) ? { of: h.where } : {};
      meshes.push({ name: `${h.where} ${h.kind}${part}`, kind: h.kind, sheet: h.sheet, ...choice, ...lump.about, bytes: lump.bytes });
      return;
    }
    // Too much for one: halved across its longer side.
    const mid = (t, k) => t.p.numbers[t.i + k] + t.p.numbers[t.i + 11 + k] + t.p.numbers[t.i + 22 + k];
    const wide = [0, 2].map((k) => tris.reduce((m, t) => Math.max(m, mid(t, k)), -Infinity) - tris.reduce((m, t) => Math.min(m, mid(t, k)), Infinity));
    const along = wide[0] > wide[1] ? 0 : 2;
    const sorted = [...tris].sort((a, b) => mid(a, along) - mid(b, along));
    add(h, sorted.slice(0, tris.length >> 1), `${part || ' '}a`);
    add(h, sorted.slice(tris.length >> 1), `${part || ' '}b`);
  };
  for (const h of heaps.values()) add(h, h.tris, '');
  meshes.sort((a, b) => (a.name < b.name ? -1 : 1));
  return { meshes, sheets: [...laidOut.values()].sort((a, b) => (a.name < b.name ? -1 : 1)), things };
}

// ---------------------------------------------------------------- the files, and what goes into the place

/** The code that draws the town as one number, without its comments. place.mjs says so when it is no longer the one that was packed. */
export function drawnBy() {
  const folder = path.join(ROOT, 'client', 'render', 'arenas');
  const all = createHash('sha256');
  for (const f of readdirSync(folder).sort()) {
    if (!/^town.*\.js$/.test(f)) continue;
    all.update(readFileSync(path.join(folder, f), 'utf8').split(/\r?\n/).filter((line) => line.trim() && !/^\s*(\/\/|\/?\*)/.test(line)).join('\n'));
  }
  return all.digest('hex').slice(0, 12);
}

/** Writes what `cut` has made to `folder`: table.json, meshes.bin and the pictures. */
export function save({ meshes, sheets, things }, folder = FOLDER) {
  mkdirSync(folder, { recursive: true });
  for (const f of readdirSync(folder)) if (/\.png$/.test(f)) rmSync(path.join(folder, f));
  const lumps = [];
  let from = 0;
  const table = {
    meshes: meshes.map(({ bytes, ...m }) => {
      const small = squeeze(bytes);
      lumps.push(small);
      const at = from;
      from += small.length;
      return { ...m, from: at, packed: small.length, size: bytes.length };
    }),
    sheets: sheets.map(({ name, sheet, glow, note }) => {
      writeFileSync(path.join(folder, `${name}.png`), writePng(sheet));
      if (glow) writeFileSync(path.join(folder, `${name}-glow.png`), writePng(glow, 'grey'));
      return { name, px: sheet.w, glow: glow ? glow.w : null, pictures: note.pictures, sharp: Math.round(note.sharp) };
    }),
  };
  writeFileSync(path.join(folder, 'meshes.bin'), Buffer.concat(lumps));
  const lines = (list) => `[\n${list.map((x) => `    ${JSON.stringify(x)}`).join(',\n')}\n  ]`;
  writeFileSync(path.join(folder, 'table.json'), `{\n  "drawnBy": "${drawnBy()}",\n  "meshes": ${lines(table.meshes)},\n  "sheets": ${lines(table.sheets)},\n  "things": ${JSON.stringify(things)}\n}\n`);
  return table;
}

/** What lies in tools/roblox/town/: { table, bytes: (mesh) => its lump, picture: (name) => { w, h, data } }. */
export function saved(folder = FOLDER) {
  const table = JSON.parse(readFileSync(path.join(folder, 'table.json'), 'utf8'));
  const lumps = readFileSync(path.join(folder, 'meshes.bin'));
  return {
    table,
    squeezed: (m) => lumps.subarray(m.from, m.from + m.packed),
    bytes: (m) => zlib.zstdDecompressSync(lumps.subarray(m.from, m.from + m.packed)),
    picture: (name) => png(readFileSync(path.join(folder, `${name}.png`))),
  };
}

/** Has the page drawn its town in another way since it was packed? */
export const outOfDate = (folder = FOLDER) => saved(folder).table.drawnBy !== drawnBy();

/** What wears its pictures as a SurfaceAppearance: see KINDS in place/scenery.luau. */
const WORN = ['shine', 'holes', 'soft'];

/**
 * The town for the server's side of the place, as { scripts: [[name, text], ...], looks }. `index` says what there is, the others are numbers as text.
 * assets: the numbers of what publish.luau has uploaded (`town` in assets.json), each under a name that comes from what is in it: so only what has changed is
 * uploaded again. What has its number is packed no more. looks: { name, color, glow: numbers } for place.mjs, as in pack() of pack.mjs.
 */
export function packTown({ folder = FOLDER, assets = known() } = {}) {
  const { table, squeezed, bytes, picture } = saved(folder);
  const ids = assets.town || {};
  const scripts = [];
  const put = (name, inside, small, about) => {
    const key = createHash('sha256').update(JSON.stringify(inside.slice(0, -1))).update(inside.at(-1)).digest('hex').slice(0, 16);
    if (ids[key]) return { id: ids[key] };
    const pieces = inPieces(small(), name);
    scripts.push(...pieces);
    return { key, ...about, size: inside.at(-1).length, pieces: pieces.map(([n]) => n) };
  };
  const meshes = table.meshes.map((m, i) => ({
    name: m.name, of: m.of, kind: m.kind, sheet: m.sheet, grid: m.grid, low: m.low, high: m.high,
    ...put(`m${i + 1}_`, [m.grid, m.high, bytes(m)], () => squeezed(m), { n: m.n, t: m.t }),
  }));
  const paint = (name, file) => {
    const { w, h, data } = picture(file);
    const dots = Buffer.from(data.buffer, data.byteOffset, data.byteLength);
    return put(`${name}_`, [w, h, dots], () => squeeze(dots), { px: [w, h] });
  };
  const sheets = Object.fromEntries(table.sheets.map((s) => [s.name, { ...paint(s.name, s.name), ...(s.glow ? { glow: paint(`${s.name}_glow`, `${s.name}-glow`) } : {}) }]));
  const looks = Object.entries(sheets).filter(([, s]) => s.id && (!s.glow || s.glow.id)).flatMap(([name, s]) => WORN
    .filter((kind) => meshes.some((m) => m.sheet === name && m.kind === kind))
    .map((kind) => ({ name: `${name} ${kind}`, color: s.id, glow: s.glow?.id })));
  scripts.unshift(['index', module('the town in numbers, for scenery.luau', { meshes, sheets, things: table.things || {} })]);
  return { scripts, looks };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  console.log('Drawing the town: about a minute ...');
  const found = await draw();
  const whole = cut({ ...found, pictures: found.pictures.map(png) });
  const table = save(whole);
  const all = table.meshes.reduce((s, m) => s + m.t, 0);
  console.log(`${table.meshes.length} meshes, ${all} triangles, ${(table.meshes.reduce((s, m) => s + m.packed, 0) / 1e6).toFixed(1)} MB; pictures: ${table.sheets.map((s) => `${s.name} ${s.px} (${s.sharp} pixels a metre)`).join(', ')}`);
}
