// Pictures of the place without Studio: plays it on the stand-in for Roblox (stage.mjs) and draws what the client has put together,
// parts and screen, with three.js. Light and materials are only roughly those of Roblox: judge shapes, places, colours and words by it.
//
//   node tools/roblox/place/picture.mjs <out.png> [--map estate] [--bots 3] [--level 1] [--at 8] [--size 1280x720] [--gore mild] [--touch] [--title]
//       [--people all] [--px 512]     which real people are in it (none = everybody out of plain parts), as for place.mjs
//
// --at: seconds after joining, several with commas (out.png becomes out-8.png, out-12.png ...). Needs Playwright, like tools/shot.mjs.
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { meshes } from './stage.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../..');

const PAGE = `<!DOCTYPE html><meta charset="utf-8"><style>body{margin:0;background:#8a7f8e;overflow:hidden}canvas{display:block}#ui{position:absolute;inset:0;overflow:hidden}#ui div{position:absolute;box-sizing:border-box;white-space:pre;display:flex;font-family:"DejaVu Sans",Arial,sans-serif}</style><div id="ui"></div>
<script type="importmap">{"imports":{"three":"/client/vendor/three.module.min.js"}}</script>
<script type="module">
import * as THREE from 'three';
const s = await (await fetch('/scene.json')).json();
const [w, h] = s.look.size;
const r = new THREE.WebGLRenderer({ antialias: true });
r.setSize(w, h);
r.shadowMap.enabled = true;
r.shadowMap.type = THREE.PCFSoftShadowMap;
r.toneMapping = THREE.ACESFilmicToneMapping;
r.toneMappingExposure = 1.05;
document.body.prepend(r.domElement);
const scene = new THREE.Scene();
const C = (c) => new THREE.Color(c);
const L = s.look.light;
// Evening, or the dead of night with the moon high up: see WEATHER in arena.luau.
const dark = L.clock < 5 || L.clock > 19, sky = dark ? '#352b33' : '#8f8798';
scene.background = C(sky);
scene.fog = new THREE.Fog(sky, 60, dark ? 1400 : 620);
scene.add(new THREE.HemisphereLight(C(L.outdoor).multiplyScalar(1.5), C(L.ambient), 2.0));
const a = ((L.clock - 12) / 12) * Math.PI;
const sun = new THREE.DirectionalLight(dark ? '#cfd8ff' : '#ffd2a0', (dark ? 0.35 : 1.1) * L.brightness);
if (dark) sun.position.set(60, 200, -110);
else sun.position.set(-Math.sin(a) * 160, Math.max(0.2, Math.cos(a) * 0.62 + 0.25) * 200, 150);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, near: 1, far: 600 });
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.05;
scene.add(sun);
const wedge = new THREE.BufferGeometry();
{ // rises towards its back (+z), flat below
  const p = [[-.5,-.5,-.5],[.5,-.5,-.5],[-.5,-.5,.5],[.5,-.5,.5],[-.5,.5,.5],[.5,.5,.5]];
  const f = [[0,1,3],[0,3,2],[2,3,5],[2,5,4],[0,4,5],[0,5,1],[0,2,4],[1,5,3]];
  wedge.setAttribute('position', new THREE.Float32BufferAttribute(f.flatMap((t) => t.flatMap((i) => p[i])), 3));
  wedge.computeVertexNormals();
}
const rod = new THREE.CylinderGeometry(.5, .5, 1, 28).rotateZ(Math.PI / 2);
const ROUGH = { Metal: [.38, .55], CorrodedMetal: [.9, .2], Glass: [.1, .1], SmoothPlastic: [.62, 0], Neon: [1, 0] };
// Meshes with their pictures, as in a SurfaceAppearance: where the picture is opaque it is multiplied with the colour (AlphaMode.TintMask).
const linear = (v) => (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
const srgb = (v) => (v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055);
const texture = async (p, tint, mask, see) => {
  const b = new Uint8Array(await (await fetch('/bytes/' + p.at)).arrayBuffer());
  if (mask) { const k = new Uint8Array(await (await fetch('/bytes/' + mask.at)).arrayBuffer()); for (let i = 0; i < b.length; i += 4) { const x = (i / 4) % p.w, y = Math.floor(i / 4 / p.w); const on = k[(Math.floor(y * mask.h / p.h) * mask.w + Math.floor(x * mask.w / p.w)) * 4] / 255; if (on < 1) for (let c = 0; c < 3; c++) b[i + c] = Math.round(255 * srgb(linear(b[i + c] / 255) * on)); } }
  for (let i = 0; i < b.length; i += 4) { const k = tint ? b[i + 3] / 255 : 0; if (k) for (let c = 0; c < 3; c++) b[i + c] = Math.round(255 * srgb(linear(b[i + c] / 255) * (1 - k + k * linear(tint[c])))); if (!see) b[i + 3] = 255; }
  const t = new THREE.DataTexture(b, p.w, p.h);
  Object.assign(t, { colorSpace: tint === undefined ? THREE.NoColorSpace : THREE.SRGBColorSpace, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 8, needsUpdate: true });
  return t;
};
for (const m of s.meshes) {
  const all = new Float32Array(await (await fetch('/bytes/' + m.at)).arrayBuffer());
  const g = new THREE.BufferGeometry();
  const buf = new THREE.InterleavedBuffer(all, 8);
  g.setAttribute('position', new THREE.InterleavedBufferAttribute(buf, 3, 0)); g.setAttribute('normal', new THREE.InterleavedBufferAttribute(buf, 3, 3)); g.setAttribute('uv', new THREE.InterleavedBufferAttribute(buf, 2, 6));
  const mat = new THREE.MeshStandardMaterial({ side: m.name === 'cloth' || m.both ? THREE.DoubleSide : THREE.FrontSide, roughness: 1 });
  if (m.color) mat.map = await texture(m.color, m.mode === 'TintMask' ? m.tint : null, null, m.mode === 'Transparency');
  if (!m.rough) [mat.roughness, mat.metalness] = ROUGH[m.material] || [.95, 0];
  if (m.mode === 'None') mat.color.setRGB(...m.tint, THREE.SRGBColorSpace); // no picture at all: the colour of the part
  // Colours of the corners tint a mesh and a picture that hangs on the part itself, but nothing that wears a SurfaceAppearance.
  if (m.corners !== null && (m.mode === 'None' || m.mode === 'Corners')) {
    g.setAttribute('color', new THREE.BufferAttribute(Float32Array.from(new Uint8Array(await (await fetch('/bytes/' + m.corners)).arrayBuffer()), (v, i) => i % 4 === 3 ? v / 255 : linear(v / 255)), 4));
    mat.vertexColors = true;
    mat.color.setRGB(...m.tint, THREE.SRGBColorSpace);
  }
  if (m.mode === 'Transparency') Object.assign(mat, { transparent: true, alphaTest: 0.02, depthWrite: false });
  if (m.glow) { mat.emissive.setScalar(m.shine); mat.emissiveMap = await texture(m.color, null, m.glow); }
  if (m.material === 'Neon') Object.assign(mat, { emissive: mat.color, emissiveIntensity: 1, onBeforeCompile: (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = diffuseColor.rgb; diffuseColor.rgb *= 0.0;'); } });
  if (m.rough) mat.roughnessMap = await texture(m.rough);
  if (m.metal) { mat.metalnessMap = await texture(m.metal); mat.metalness = 1; }
  const o = new THREE.Mesh(g, mat);
  o.castShadow = m.shadow; o.receiveShadow = m.material !== 'Neon'; o.frustumCulled = false;
  scene.add(o);
}
const GEO = { Block: new THREE.BoxGeometry(1, 1, 1), Ball: new THREE.SphereGeometry(.5, 28, 18), Cylinder: rod, Sphere: new THREE.SphereGeometry(.5, 28, 18), Wedge: wedge, Brick: new THREE.BoxGeometry(1, 1, 1) };
for (const p of s.parts) {
  if ((p.transparency >= 1 && !p.signs.length) || p.shape === 'MeshPart') continue;
  const [rough, metal] = ROUGH[p.material] || [.95, 0];
  const mat = p.material === 'Neon' ? new THREE.MeshBasicMaterial({ color: p.color, toneMapped: false }) : new THREE.MeshStandardMaterial({ color: p.color, roughness: rough, metalness: metal, side: p.shape === 'Wedge' ? THREE.DoubleSide : THREE.FrontSide });
  if (p.transparency > 0) Object.assign(mat, { transparent: true, opacity: 1 - p.transparency, depthWrite: false });
  if (!GEO[p.shape]) throw new Error('no shape ' + p.shape);
  const m = new THREE.Mesh(GEO[p.shape], mat);
  let [sx, sy, sz] = p.size;
  if (p.shape === 'Ball') sx = sy = sz = Math.min(sx, sy, sz);
  if (p.shape === 'Cylinder') sy = sz = Math.min(sy, sz); // and so are its rods, also when a mesh draws them
  const [x, y, z, a1, b, c, d, e, f, g, i, j] = p.at;
  m.matrixAutoUpdate = false;
  m.matrix.set(a1 * sx, b * sy, c * sz, x, d * sx, e * sy, f * sz, y, g * sx, i * sy, j * sz, z, 0, 0, 0, 1);
  m.castShadow = p.shadow && !p.transparency && p.material !== 'Neon';
  m.receiveShadow = p.material !== 'Neon';
  if (p.transparency < 1) scene.add(m); // what is written on a part shows also when nobody sees the part
  for (const l of p.lights) { const o = new THREE.PointLight(l.color, l.brightness * 160, l.range, 1.35); o.position.set(x, y - .4, z); scene.add(o); }
  for (const n of p.signs) {
    const cv = document.createElement('canvas'); [cv.width, cv.height] = n.size; const g2 = cv.getContext('2d');
    for (const q of n.screen) {
      g2.save(); if (q.turn) { const [x, y, ww, hh] = q.rect; g2.translate(x + ww / 2, y + hh / 2); g2.rotate(q.turn * Math.PI / 180); g2.translate(-x - ww / 2, -y - hh / 2); }
      if (q.clear < 1) { g2.fillStyle = q.color; g2.beginPath(); g2.roundRect(...q.rect, q.round || 0); g2.fill(); }
      if (q.text) { let px = q.rect[3] * .82; g2.font = '900 ' + px + 'px Arial'; const wide = g2.measureText(q.text).width; if (q.scaled && wide > q.rect[2]) px *= q.rect[2] / wide; g2.font = '900 ' + px + 'px Arial'; g2.textAlign = { Left: 'left', Right: 'right' }[q.across] || 'center'; g2.textBaseline = 'middle'; const at = [q.rect[0] + q.rect[2] * ({ Left: 0, Right: 1 }[q.across] ?? .5), q.rect[1] + q.rect[3] / 2]; if (q.stroke?.text) { g2.lineJoin = 'round'; g2.lineWidth = q.stroke.width * 2; g2.strokeStyle = q.stroke.color; g2.strokeText(q.text, ...at); } g2.fillStyle = q.ink; g2.fillText(q.text, ...at); }
      g2.restore();
    }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
    const back = n.face === 'Back' ? 1 : -1;
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), n.glow > 0 ? new THREE.MeshStandardMaterial({ map: t, roughness: .8, side: THREE.DoubleSide }) : new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide }));
    plane.matrixAutoUpdate = false;
    plane.matrix.copy(m.matrix).multiply(new THREE.Matrix4().makeRotationY(back > 0 ? 0 : Math.PI)).multiply(new THREE.Matrix4().makeTranslation(0, 0, .52));
    scene.add(plane);
  }
}
const cam = new THREE.PerspectiveCamera(s.look.fov, w / h, .3, 2000);
{ const [x, y, z, a1, b, c, d, e, f, g, i, j] = s.look.at; cam.matrixAutoUpdate = false; cam.matrix.set(a1, b, c, x, d, e, f, y, g, i, j, z, 0, 0, 0, 1); cam.updateMatrixWorld(true); }
r.render(scene, cam);
window.calls = r.info.render;
const ui = document.getElementById('ui');
for (const q of s.screens) {
  const o = document.createElement('div');
  const [x, y, ww, hh] = q.rect;
  const rgb = (c, k) => { const v = parseInt(c.slice(1), 16); return 'rgba(' + [v >> 16, (v >> 8) & 255, v & 255, k].join() + ')'; };
  Object.assign(o.style, { left: x + s.look.notch + 'px', top: y + s.look.inset + 'px', width: ww + 'px', height: hh + 'px', background: rgb(q.color, 1 - q.clear), borderRadius: (q.round || 0) + 'px', transform: q.turn ? 'rotate(' + q.turn + 'deg)' : '' });
  if (q.stroke && !q.stroke.text) o.style.boxShadow = '0 0 0 ' + q.stroke.width + 'px ' + rgb(q.stroke.color, 1 - q.stroke.clear);
  if (q.text) {
    o.textContent = q.text;
    if (q.wrap) Object.assign(o.style, { whiteSpace: 'pre-wrap', textAlign: q.across.toLowerCase(), alignItems: 'center' });
    Object.assign(o.style, { color: rgb(q.ink, 1 - q.faint), ...(/Builder/.test(q.font) ? { fontFamily: 'Inter,Arial', fontSize: q.high * .84 + 'px', fontWeight: /ExtraBold/.test(q.font) ? 800 : /Bold/.test(q.font) ? 700 : 500 } : { fontSize: q.high * .92 + 'px', fontWeight: /Black/.test(q.font) ? 900 : 700 }), justifyContent: { Left: 'flex-start', Right: 'flex-end', Center: 'center' }[q.across] || 'center', alignItems: { Top: 'flex-start', Bottom: 'flex-end', Center: 'center' }[q.down] || 'center' });
    if (q.edge) { const k = rgb(q.edge, (1 - q.edgeClear) * (1 - q.faint)); o.style.textShadow = '1px 1px 0 ' + k + ',-1px -1px 0 ' + k + ',1px -1px 0 ' + k + ',-1px 1px 0 ' + k; }
  }
  ui.append(o);
}
window.ready = true;
</script>`;

/** What a player sees now, as plain data. world: the name of a global of the stage that holds what MOCK.join gave back. */
export const sceneOf = (st, world = 'WORLD') => {
  const bytes = [];
  const lay = (b) => bytes.push(b) - 1;
  const pictures = new Map();
  const pic = (p) => {
    if (!p) return null;
    const key = createHash('md5').update(p.data).digest('hex');
    if (!pictures.has(key)) pictures.set(key, { w: p.w, h: p.h, at: lay(p.data) });
    return pictures.get(key);
  };
  const list = meshes(st, `${world}.workspace`).map(({ data, corners, ...m }) => ({ ...m, at: lay(Buffer.from(data.buffer)), corners: corners ? lay(corners) : null, color: pic(m.color), rough: pic(m.rough), metal: pic(m.metal), glow: pic(m.glow) }));
  return { ...st.get(`return { parts = MOCK.parts(${world}), look = MOCK.look(${world}), screens = MOCK.screens(${world}) }`), meshes: list, bytes };
};

/** Draws scenes one after the other: [{ scene, out }]. */
export async function draw(list) {
  const require = createRequire(import.meta.url);
  let playwright;
  try {
    playwright = require('playwright');
  } catch {
    playwright = require(`${require('node:child_process').execSync('npm root -g')}`.trim() + '/playwright');
  }
  let scene = null;
  const server = createServer(async (req, res) => {
    const { pathname } = new URL(req.url, 'http://x');
    if (pathname === '/') return res.writeHead(200, { 'content-type': 'text/html' }).end(PAGE);
    if (pathname === '/scene.json') return res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(JSON.stringify({ ...scene, bytes: null }));
    if (pathname.startsWith('/bytes/')) return res.writeHead(200, { 'content-type': 'application/octet-stream', 'cache-control': 'no-store' }).end(scene.bytes[Number(pathname.slice(7))]);
    try {
      const body = await readFile(path.join(ROOT, path.normalize(pathname)));
      res.writeHead(200, { 'content-type': 'text/javascript' }).end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  const browser = await playwright.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try {
    for (const one of list) {
      scene = one.scene;
      const [width, height] = scene.look.size;
      const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
      page.on('pageerror', (e) => console.log('[pageerror]', e.message));
      await page.goto(`http://127.0.0.1:${server.address().port}/`);
      await page.waitForFunction(() => window.ready, null, { timeout: 60000 });
      await page.screenshot({ path: one.out });
      await page.close();
    }
  } finally {
    await browser.close();
    server.close();
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { stage } = await import('./stage.mjs');
  const { MODELS, tree } = await import('../place.mjs');
  const { pack } = await import('../pack.mjs');
  const o = { out: 'place.png', map: 'estate', bots: '3', level: '1', at: '8', size: '1280x720', gore: 'mild', touch: false, title: false, people: 'all', px: MODELS.px };
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--touch' || args[i] === '--title') o[args[i].slice(2)] = true;
    else if (args[i].startsWith('--')) o[args[i].slice(2)] = args[++i];
    else o.out = args[i];
  }
  const packed = o.people === 'none' ? null : await pack({ people: o.people === 'all' ? null : o.people.split(','), px: +o.px, assets: {} });
  const st = await stage(tree({ map: o.map, bots: +o.bots, level: +o.level, gore: o.gore }, packed), { net: { delay: 0.03, jitter: 0.01, loss: 0.01 } });
  const [w, h] = o.size.split('x').map(Number);
  st.run(`WORLD = MOCK.join({ display = "You", size = { ${w}, ${h} }, touch = ${o.touch}, title = ${o.title} })`);
  const times = o.at.split(',').map(Number);
  const list = [];
  let now = 0;
  for (const t of times) {
    while (now < t - 1e-9) {
      const step = Math.min(1, t - now);
      st.run(`MOCK.pass(${step})`);
      now += step;
    }
    list.push({ scene: sceneOf(st), out: times.length > 1 ? o.out.replace(/(\.\w+)$/, `-${t}$1`) : o.out });
  }
  for (const e of new Set(st.errors().map((x) => x.split('\n')[0]))) console.log('error:', e);
  await draw(list);
  console.log(list.map((x) => x.out).join('\n'));
}
