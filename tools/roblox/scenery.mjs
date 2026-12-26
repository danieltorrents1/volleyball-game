// Writes the scenery as .glb files for Roblox Studio (Import 3D): any arena or weapon, or everything.
//
//   node tools/roblox/scenery.mjs <arena | weapon | all> <folder>
//
// The page itself builds the thing in a headless browser and this script saves what it built, so that the port can never
// look different from the game. Every mesh is cut up by material and kept under 20,000 triangles. Names carry the rest:
//   mesh      <arena>/<part>.<material>.<n>     part: the group of the scene it hangs in, walls that open are wall0, wall1 ...
//   material  <material>                        a key of client/render/surfaces/table.js, which says the Enum.Material and
//                                               StudsPerTile; `picture` = its own texture, `lamp` = shines (Neon)
// Meshes called `holes` need SurfaceAppearance.AlphaMode = Transparency.
// Beside them it writes materials.json (that table) and, for `all`, the pictures of the surfaces for MaterialVariants.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const [what, folder] = process.argv.slice(2);
if (!what || !folder) {
  console.error('node tools/roblox/scenery.mjs <arena | weapon | all> <folder>');
  process.exit(1);
}
const STUD = 0.28; // metres

const require = createRequire(import.meta.url);
let playwright;
try {
  playwright = require('playwright');
} catch {
  playwright = require(`${require('node:child_process').execSync('npm root -g')}`.trim() + '/playwright');
}
const types = { '.js': 'text/javascript', '.woff2': 'font/woff2', '.png': 'image/png', '.json': 'application/json' };
const server = createServer(async (q, r) => {
  const path = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  if (path === '/') {
    r.writeHead(200, { 'content-type': 'text/html' });
    r.end('<!doctype html><meta charset="utf-8"><title>scenery</title>');
    return;
  }
  try {
    const body = await readFile(join(ROOT, path));
    r.writeHead(200, { 'content-type': types[extname(path)] || 'application/octet-stream' });
    r.end(body);
  } catch {
    r.writeHead(404).end();
  }
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const browser = await playwright.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let failed = false;
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.error('page:', e.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  const names = await page.evaluate(prepare);
  const wanted = what === 'all' ? [...names.arenas, ...names.weapons] : [what];
  if (!wanted.every((n) => names.arenas.includes(n) || names.weapons.includes(n))) throw new Error(`Nothing called ${what}. Arenas: ${names.arenas.join(', ')}. Weapons: ${names.weapons.join(', ')}.`);
  mkdirSync(folder, { recursive: true });
  if (what === 'all') wanted.splice(wanted.indexOf('fists'), 1); // hands are part of the fighter
  for (const name of wanted) {
    const { parts, pictures, left } = await page.evaluate(collect, name);
    const file = join(resolve(folder), `${name}.glb`);
    const bytes = glb(name, parts, pictures);
    writeFileSync(file, bytes);
    const most = Math.max(...parts.map((p) => p.index.length / 3));
    const all = parts.reduce((n, p) => n + p.index.length / 3, 0);
    console.log(`${name}.glb  ${(bytes.length / 1e6).toFixed(1)} MB  ${parts.length} meshes  ${all} triangles, at most ${most} in one  ${pictures.length} pictures${left.length ? `  left to Roblox: ${left.join(', ')}` : ''}`);
  }
  writeFileSync(join(folder, 'materials.json'), `${JSON.stringify(names.materials, null, 1)}\n`);
  if (what === 'all') {
    for (const { file, data } of await page.evaluate(surfaces)) writeFileSync(join(folder, file), Buffer.from(data, 'base64'));
  }
} catch (e) {
  console.error(e.message);
  failed = true;
}
await browser.close();
server.close();
if (failed) process.exit(1);

// ------------------------------------------------------------------------------------------------
// In the page

async function prepare() {
  const [THREE, { Kit }, { ARENAS }, { weaponMesh }, { WEAPON_LIST }, maps, { MATERIALS }, { LEVELS }, { bakeSurfaces, readLayer }] = await Promise.all([
    '/client/vendor/three.module.min.js', '/client/render/kit.js', '/client/render/arenas/index.js', '/client/render/weapons.js', '/shared/weapons.js',
    '/shared/maps.js', '/client/render/surfaces/table.js', '/client/render/post/levels.js', '/client/render/surfaces/bake.js',
  ].map((p) => import(p)));
  const renderer = new THREE.WebGLRenderer();
  window.tools = { THREE, kit: new Kit(renderer, LEVELS.high), renderer, ARENAS, weaponMesh, maps, MATERIALS, bakeSurfaces, readLayer };
  return {
    arenas: Object.keys(ARENAS).filter((k) => k !== 'studio'),
    weapons: WEAPON_LIST.map((w) => w.key).filter((k) => {
      try {
        return !!weaponMesh(window.tools.kit, k)?.traverse;
      } catch {
        return false;
      }
    }),
    materials: MATERIALS,
  };
}

/** Everything visible of one arena or weapon as plain triangles, cut up by material. */
async function collect(name) {
  const { THREE, kit, ARENAS, weaponMesh, maps, MATERIALS } = window.tools;
  const MOST = 19900; // triangles in one mesh
  const SIDE = 1024; // pixels of one picture
  const arena = ARENAS[name] ? await ARENAS[name](kit, maps.MAPS[name], { quality: 'high' }) : null;
  const root = arena ? arena.group : weaponMesh(kit, name);
  arena?.update?.(0, 0, { time: 0, t: 0, fighters: [], items: [], ground: new maps.Ground(maps.MAPS[name]) });
  root.updateMatrixWorld(true);
  const sides = (arena?.sides || []).map((s) => s.group);
  const piles = new Map();
  const windows = new Map(); // texture -> parts of it, each at most SIDE x SIDE
  const left = new Set();
  const [V, N, UV] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector2()];
  const M = new THREE.Matrix4();
  const M3 = new THREE.Matrix3();

  const windowOf = (map, x0, y0, x1, y1) => {
    if (!windows.has(map)) windows.set(map, []);
    const list = windows.get(map);
    let w = list.find((q) => x0 >= q.x && y0 >= q.y && x1 <= q.x + SIDE && y1 <= q.y + SIDE);
    if (!w) {
      const { width, height } = map.image;
      // A big canvas may say that it is put together from sheets (userData.sheet, px): then each of them becomes one picture.
      const sheet = map.userData.sheet;
      const from = (at, all) => (sheet ? Math.floor(at / sheet) * sheet : Math.max(0, Math.min(Math.floor(at) - 4, all - SIDE)));
      w = { map, x: from(x0, width), y: from(y0, height), name: `${windows.size - 1}-${list.length}` };
      list.push(w);
    }
    return w;
  };

  root.traverse((o) => {
    if (!o.isMesh || !o.geometry.attributes.position) return;
    const material = Array.isArray(o.material) ? o.material[0] : o.material;
    if (material.isShaderMaterial || material.visible === false) {
      left.add(o.name || (material.uniforms?.deep ? 'river' : material.uniforms?.a ? 'sky' : 'lights'));
      return;
    }
    let part = 'still';
    for (let p = o; p; p = p.parent) {
      const i = sides.indexOf(p);
      if (i >= 0) part = `wall${i}`;
    }
    if (part === 'still' && o.name) part = o.name;
    const g = o.geometry;
    const at = g.attributes;
    const index = g.index ? g.index.array : Array.from({ length: at.position.count }, (_, i) => i);
    const map = material.map?.image ? material.map : null;
    for (let copy = 0; copy < (o.isInstancedMesh ? o.count : 1); copy++) {
      M.copy(o.matrixWorld);
      if (o.isInstancedMesh) {
        const own = new THREE.Matrix4();
        o.getMatrixAt(copy, own);
        M.multiply(own);
      }
      M3.getNormalMatrix(M);
      const fresh = [];
      for (let i = 0; i + 2 < index.length; i += 3) {
        const c = [index[i], index[i + 1], index[i + 2]];
        const glow = at.glow ? at.glow.getX(c[0]) : 0;
        const made = MATERIALS[at.glow?.itemSize > 1 ? Math.round(at.glow.getY(c[0])) % 32 : 0]?.key || 'plain';
        let kind = glow > 0.6 ? 'lamp' : made;
        let seen = null;
        if (map && at.uv) {
          const u = c.map((k) => at.uv.getX(k) * map.image.width);
          const v = c.map((k) => (1 - at.uv.getY(k)) * map.image.height);
          if (Math.max(...u) - Math.min(...u) + Math.max(...v) - Math.min(...v) > 0.01) {
            const whole = map.wrapS !== THREE.ClampToEdgeWrapping; // a tile: it goes on beyond its edges
            const inside = (q) => q >= -1 && q <= SIDE * 4 + 1;
            if (whole) seen = windowOf(map, 0, 0, 1, 1);
            else if (u.every(inside) && v.every(inside)) seen = windowOf(map, Math.min(...u), Math.min(...v), Math.max(...u), Math.max(...v));
            kind = `picture${seen ? seen.name : ''}`;
          }
        }
        const holes = !!(material.transparent || material.alphaTest > 0) && !!seen;
        const own = o.userData.apart && o.isInstancedMesh ? `${part}${copy}` : part; // copies that move by themselves, like the two gates of the Cage
        const key = `${own}.${kind}${holes ? ' holes' : ''}`;
        let pile = piles.get(key);
        if (!pile) piles.set(key, (pile = { part: own, kind, glow: glow > 0.6, seen, holes, tris: [] }));
        fresh.push(pile);
        pile.tris.push({ c, x: 0, done: null });
      }
      // The numbers are read now, while the matrix is this copy's.
      for (const pile of new Set(fresh)) {
        for (let i = pile.tris.length - 1; i >= 0 && !pile.tris[i].done; i--) {
          const t = pile.tris[i];
          t.done = t.c.map((k) => {
            V.fromBufferAttribute(at.position, k);
            if (o.isSkinnedMesh) o.applyBoneTransform(k, V);
            V.applyMatrix4(M);
            if (at.normal) N.fromBufferAttribute(at.normal, k).applyMatrix3(M3).normalize();
            else N.set(0, 1, 0); // unlit in the game: a plain colour
            const colour = at.color ? [at.color.getX(k), at.color.getY(k), at.color.getZ(k)] : material.color.toArray();
            let uv = [0, 0];
            if (pile.seen) {
              UV.fromBufferAttribute(at.uv, k);
              const { width, height } = pile.seen.map.image;
              uv = [(UV.x * width - pile.seen.x) / Math.min(SIDE, width), ((1 - UV.y) * height - pile.seen.y) / Math.min(SIDE, height)];
            }
            return [V.x, V.y, V.z, N.x, N.y, N.z, ...colour, ...uv];
          });
          t.x = t.done[0][0];
        }
      }
    }
  });

  const parts = [];
  for (const { part, kind, glow, seen, holes, tris } of piles.values()) {
    if (tris.length > MOST) tris.sort((a, b) => a.x - b.x); // neighbours stay together
    for (let from = 0, n = 0; from < tris.length; from += MOST, n++) {
      const corners = new Map();
      const out = [];
      const idx = [];
      for (const t of tris.slice(from, from + MOST)) {
        for (const corner of t.done) {
          const key = corner.map((q) => q.toFixed(4)).join();
          let i = corners.get(key);
          if (i === undefined) {
            i = corners.size;
            corners.set(key, i);
            out.push(...corner);
          }
          idx.push(i);
        }
      }
      parts.push({ part, kind, glow, holes, n, picture: seen ? seen.name : null, corners: out, index: idx });
    }
  }
  const pictures = [...windows.values()].flat().map((w) => {
    const canvas = document.createElement('canvas');
    canvas.width = Math.min(SIDE, w.map.image.width);
    canvas.height = Math.min(SIDE, w.map.image.height);
    canvas.getContext('2d').drawImage(w.map.image, -w.x, -w.y);
    return { name: w.name, data: canvas.toDataURL('image/png').split(',')[1] };
  });
  return { parts, pictures, left: [...left] };
}

/** The baked surfaces as ColorMap, NormalMap and RoughnessMap for MaterialVariants. */
function surfaces() {
  const { renderer, MATERIALS, bakeSurfaces, readLayer } = window.tools;
  const size = 512;
  const stack = bakeSurfaces(renderer, size, 1);
  const files = [];
  MATERIALS.forEach((m, layer) => {
    if (m.key === 'plain' || m.key === 'light') return;
    const px = readLayer(renderer, stack, layer);
    const save = (kind, fill) => {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = size;
      const c = canvas.getContext('2d');
      const image = c.createImageData(size, size);
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const from = ((size - 1 - y) * size + x) * 4;
          image.data.set([...fill(px[from], px[from + 1], px[from + 2], px[from + 3]), 255], (y * size + x) * 4);
        }
      }
      c.putImageData(image, 0, 0);
      files.push({ file: `${m.key}-${kind}.png`, data: canvas.toDataURL('image/png').split(',')[1] });
    };
    save('color', (shade) => Array(3).fill(Math.min(255, shade * 1.6))); // grey: the part's own colour multiplies it
    save('roughness', (_, rough) => [rough, rough, rough]);
    save('normal', (_, r, sx, sy) => {
      const [a, b] = [(sx / 127.5 - 1) * m.bump, (sy / 127.5 - 1) * m.bump];
      const l = Math.hypot(a, b, 1);
      return [(a / l + 1) * 127.5, (b / l + 1) * 127.5, (1 / l + 1) * 127.5];
    });
  });
  return files;
}

// ------------------------------------------------------------------------------------------------
// The file

/** Binary glTF 2.0: one node, one mesh and one material for every part. Measured in studs, so import with the unit `Stud`. */
function glb(name, parts, pictures) {
  const chunks = [];
  let size = 0;
  const views = [];
  const accessors = [];
  const view = (bytes, target) => {
    const pad = (4 - (bytes.length % 4)) % 4;
    views.push({ buffer: 0, byteOffset: size, byteLength: bytes.length, ...(target && { target }) });
    chunks.push(bytes, Buffer.alloc(pad));
    size += bytes.length + pad;
    return views.length - 1;
  };
  const numbers = (list, type, kind, more = {}) => {
    const array = kind === 5125 ? new Uint32Array(list) : new Float32Array(list);
    accessors.push({ bufferView: view(Buffer.from(array.buffer), kind === 5125 ? 34963 : 34962), componentType: kind, count: list.length / { SCALAR: 1, VEC2: 2, VEC3: 3 }[type], type, ...more });
    return accessors.length - 1;
  };
  const images = pictures.map((p) => ({ name: `${name}-${p.name}`, mimeType: 'image/png', bufferView: view(Buffer.from(p.data, 'base64')) }));
  const materials = [];
  const found = new Map();
  const material = (p) => {
    const key = `${p.kind}${p.glow ? ' lit' : ''}${p.holes ? ' holes' : ''}`;
    if (!found.has(key)) {
      found.set(key, materials.length);
      const texture = p.picture ? { index: pictures.findIndex((q) => q.name === p.picture) } : null;
      materials.push({
        name: key,
        pbrMetallicRoughness: { metallicFactor: p.kind === 'metal' ? 1 : 0, roughnessFactor: 0.6, ...(texture && { baseColorTexture: texture }) },
        ...(p.glow && (texture ? { emissiveFactor: [0.7, 0.7, 0.7], emissiveTexture: texture } : { emissiveFactor: [0.3, 0.3, 0.3] })),
        ...(p.holes && { alphaMode: 'MASK', alphaCutoff: 0.45, doubleSided: true }),
      });
    }
    return found.get(key);
  };
  const meshes = parts.map((p) => {
    const pick = (from, n, k = 1) => {
      const out = [];
      for (let i = 0; i < p.corners.length; i += 11) for (let j = 0; j < n; j++) out.push(p.corners[i + from + j] * k);
      return out;
    };
    const place = pick(0, 3, 1 / STUD);
    const min = [Infinity, Infinity, Infinity];
    const max = [-Infinity, -Infinity, -Infinity];
    place.forEach((v, i) => {
      const x = Math.fround(v);
      min[i % 3] = Math.min(min[i % 3], x);
      max[i % 3] = Math.max(max[i % 3], x);
    });
    return {
      name: `${name}/${p.part}.${p.kind}.${p.holes ? 'holes.' : ''}${p.n}`,
      primitives: [{
        attributes: { POSITION: numbers(place, 'VEC3', 5126, { min, max }), NORMAL: numbers(pick(3, 3), 'VEC3', 5126), COLOR_0: numbers(pick(6, 3), 'VEC3', 5126), TEXCOORD_0: numbers(pick(9, 2), 'VEC2', 5126) },
        indices: numbers(p.index, 'SCALAR', 5125),
        material: material(p),
      }],
    };
  });
  const json = {
    asset: { version: '2.0', generator: 'London Simulator scenery' },
    scene: 0,
    scenes: [{ name, nodes: meshes.map((_, i) => i) }],
    nodes: meshes.map((m, i) => ({ name: m.name, mesh: i })),
    meshes, materials, accessors, bufferViews: views, buffers: [{ byteLength: size }],
    ...(images.length && { images, samplers: [{ magFilter: 9729, minFilter: 9987 }], textures: images.map((_, i) => ({ source: i, sampler: 0 })) }),
  };
  const text = Buffer.from(JSON.stringify(json));
  const head = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, 0x20)]);
  const body = Buffer.concat(chunks);
  const word = (...n) => Buffer.from(new Uint32Array(n).buffer);
  return Buffer.concat([word(0x46546c67, 2, 12 + 8 + head.length + 8 + body.length), word(head.length, 0x4e4f534a), head, word(body.length, 0x004e4942), body]);
}
