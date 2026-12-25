// The characters. One fighter is one skinned mesh plus one outline mesh, moved by a table of matrices
// that this file writes itself: the eleven body parts come straight from the view, everything else
// (hands, boots, face, coat tails, stumps) is posed here. No allocation per frame.
import { ANKLE, COLORS, HAND, HATS, PARTS, PART_COUNT, SKINS, TEAMS, clamp, lerp } from '../../shared/constants.js';
import { WEAPON_LIST } from '../../shared/weapons.js';
import { THREE, blend, shade } from './kit.js';
import { BONE, BONES, ORIGIN, stumps } from './doll.js';
import { MOUTH, MOUTHS, expression, facePalette, head } from './faces.js';
import { hat } from './hats.js';
import { OUTFITS } from './outfits.js';
import { FACES } from './cast.js';
import { Cloth, LINE, dye } from './tailor.js';

// ------------------------------------------------------------------------------------------------
// Materials: the kit's own toon paint and ink, with two changes. Every vertex follows exactly one bone,
// which costs a quarter of three's usual skinning, and the unused bottom row of each bone's matrix
// carries that body part's state: how hurt it is, how dead, and how brightly it flashes.

const RIGID = [
  ['#include <skinbase_vertex>', 'mat4 boneMatX = getBoneMatrix(skinIndex.x);'],
  ['#include <skinnormal_vertex>', 'objectNormal = mat3(boneMatX) * objectNormal;'],
  ['#include <skinning_vertex>', 'transformed = (boneMatX * vec4(transformed, 1.0)).xyz;'],
];
const rigid = (text) => RIGID.reduce((t, [a, b]) => t.replace(a, b), text);

// Wounds are drawn by formula in the cloth's own coordinates: p.x metres round the limb, p.y metres
// down from the joint where it would come off. The nearer h is to 1, the nearer the part is to falling off.
const SHAPES = `
  float slash(vec2 p, vec2 c, vec2 d, float l, float w) {
    p -= c;
    float t = dot(p, d) / l;
    return abs(dot(p, vec2(-d.y, d.x))) - w * (1.0 - t * t);
  }
  float strip(vec2 p, vec2 c, vec2 d, vec2 s) {
    p -= c;
    vec2 q = abs(vec2(dot(p, d), dot(p, vec2(-d.y, d.x)))) - s + 0.006;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.006;
  }`;
const BLOOD = `
  vec3 wounds(vec3 base, vec2 p, float h) {
    float jag = 0.5 + 0.32 * sin(p.x * 71.0 + 0.6) + 0.22 * sin(p.x * 173.0);
    float soak = p.y - (h - 0.22) * 0.23 * jag;
    float cut = slash(p, vec2(0.055, 0.12), vec2(0.8, 0.6), 0.06, 0.013);
    float drip = abs(p.x - 0.066) - 0.0055 + max(0.0, p.y - 0.12 - h * 0.08) + step(p.y, 0.12);
    if (h > 0.3) {
      cut = min(cut, slash(p, vec2(-0.075, 0.165), vec2(0.86, -0.5), 0.062, 0.014));
      drip = min(drip, abs(p.x + 0.09) - 0.005 + max(0.0, p.y - 0.17 - h * 0.05) + step(p.y, 0.17));
    }
    if (h > 0.55) cut = min(cut, slash(p, vec2(0.17, 0.2), vec2(0.6, 0.8), 0.06, 0.015));
    if (h > 0.7) cut = min(cut, slash(p, vec2(-0.17, 0.1), vec2(0.9, 0.43), 0.06, 0.015));
    float wet = min(soak, drip);
    float line = max(0.0035, fwidth(p.y) * 0.8);
    vec3 c = base;
    if (wet < line) c = vec3(0.055, 0.004, 0.01);
    if (wet < 0.0) c = vec3(0.42, 0.008, 0.016);
    if (cut < line * 1.5) c = vec3(0.055, 0.004, 0.01);
    if (cut < 0.0) c = vec3(0.62, 0.03, 0.03);
    if (soak < -0.085) c = mix(c, vec3(0.2, 0.003, 0.012), 0.75);
    return c;
  }`;
const BANDAGE = `
  vec3 wounds(vec3 base, vec2 p, float h) {
    float line = max(0.0035, fwidth(p.y) * 0.8);
    float patch1 = min(strip(p, vec2(0.05, 0.125), vec2(0.8, 0.6), vec2(0.034, 0.0115)), strip(p, vec2(0.05, 0.125), vec2(-0.6, 0.8), vec2(0.034, 0.0115)));
    if (h > 0.3) patch1 = min(patch1, strip(p, vec2(-0.08, 0.17), vec2(0.86, -0.5), vec2(0.038, 0.0125)));
    if (h > 0.45) patch1 = min(patch1, strip(p, vec2(0.17, 0.2), vec2(0.5, 0.86), vec2(0.036, 0.0125)));
    float wrap = p.y - (h - 0.3) * 0.25 - 0.012 * sin(p.x * 21.0);
    vec3 c = base;
    if (patch1 < line) c = vec3(0.02, 0.012, 0.016);
    if (patch1 < 0.0) c = patch1 < -0.0085 ? vec3(0.93, 0.7, 0.48) : vec3(0.8, 0.47, 0.27);
    if (h > 0.3) {
      if (wrap < line) c = vec3(0.02, 0.012, 0.016);
      if (wrap < 0.0) c = fract((p.y + p.x * 0.22) / 0.03) < 0.14 + line * 4.0 ? vec3(0.42, 0.38, 0.36) : vec3(0.9, 0.86, 0.76);
    }
    return c;
  }`;

const paint = new WeakMap(); // kit -> materials

function materials(kit, gore) {
  let set = paint.get(kit);
  if (!set) {
    set = {};
    paint.set(kit, set);
  }
  if (set[gore]) return set[gore];
  const base = kit.toon({ rim: 0.5 });
  const body = base.clone();
  body.onBeforeCompile = (s, renderer) => {
    base.onBeforeCompile(s, renderer);
    s.vertexShader = rigid(s.vertexShader)
      .replace('#include <common>', '#include <common>\nattribute vec2 wear;\nvarying vec2 vWear;\nvarying vec3 vState;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWear = wear;\nvState = vec3(boneMatX[0][3], boneMatX[1][3], boneMatX[2][3]);');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec2 vWear;\nvarying vec3 vState;\n${SHAPES}${gore === 'red' ? BLOOD : BANDAGE}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        if (vState.x > 0.04 && vWear.y < 8.0) diffuseColor.rgb = wounds(diffuseColor.rgb, vWear, vState.x);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.24, 0.6, 0.16))) * vec3(0.86, 0.84, 0.92), vState.y);`,
      )
      .replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight, vec3(1.0, 0.97, 0.9), vState.z * (0.35 + 0.65 * edge));\n#include <opaque_fragment>');
  };
  body.customProgramCacheKey = () => `${base.customProgramCacheKey()},fighter,${gore === 'red'}`;
  const pen = (color) => {
    const m = kit.ink(LINE, color).clone();
    m.uniforms.pixel = kit.pixel;
    m.vertexShader = rigid(m.vertexShader);
    return m;
  };
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  depth.onBeforeCompile = (s) => {
    s.vertexShader = rigid(s.vertexShader);
  };
  depth.customProgramCacheKey = () => 'fighter-depth';
  set[gore] = { body, line: pen(), halo: pen('#fff6dc'), depth };
  return set[gore];
}

// ------------------------------------------------------------------------------------------------
// Looks: the cut of a costume depends only on the hat, so it is made once and dyed for each player.

const cuts = new Map();
const dyed = new Map();

function cut(key, stuffed, quality) {
  const id = `${key},${stuffed},${quality}`;
  let made = cuts.get(id);
  if (made) return made;
  const c = new Cloth(quality === 'low' ? 0.75 : 1);
  head(c, FACES[key]);
  hat(c, key);
  const torn = OUTFITS[key](c);
  // Stumps are a separate piece, drawn only for those who need them.
  const s = new Cloth(quality === 'low' ? 0.75 : 1);
  stumps(s, { stuffed, ...torn });
  made = { whole: sew(c), stumps: sew(s) };
  cuts.set(id, made);
  return made;
}

function sew(c) {
  c.settle(ORIGIN);
  const line = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(c.hullAttributes())) line.setAttribute(name, a);
  line.setIndex(c.hull.idx);
  return { attributes: c.attributes(), index: new THREE.Uint16BufferAttribute(c.idx, 1), dyes: c.dyes, col: c.col, line, triangles: [c.idx.length / 3, c.hull.idx.length / 3] };
}

/** A sewn piece in the colours of a palette. */
function colored(piece, colors) {
  const g = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(piece.attributes)) g.setAttribute(name, a);
  g.setAttribute('color', new THREE.Float32BufferAttribute(dye(piece, colors), 3));
  g.setIndex(piece.index);
  return g;
}

const NEUTRAL = {
  ink: '#15131d', white: '#fbf7ee', cream: '#f3e8d2', waistcoat: '#4a4560', tie: '#2c3157', lining: '#2a2433',
  slate: '#5d6182', slateMid: '#50547a', slateLo: '#3c3f60', boot: '#2f2a36', bootHi: '#544f60', sole: '#8a694c', soleDark: '#5b5462', rubber: '#d9cfc0',
  creamLo: '#c9b795', creamMid: '#dfd0b2', denim: '#3f4a6e', denimMid: '#353f60', denimLo: '#272e4a', tartan: '#c9a63a', tartanLo: '#5a3b2a', oxblood: '#6a2a38', oxbloodHi: '#944354',
  cocoa: '#7d5c48', cocoaMid: '#6b4d3d', cocoaLo: '#4e372e', yoke: '#3b3340', yokeHi: '#857a86', flash: '#e9f0f0', flashEdge: '#dfe96a',
  ash: '#8b8795', ashMid: '#787484', ashLo: '#5c586a', charcoal: '#3a3646', petal: '#f7a8bd', leather: '#3a2a28', leatherHi: '#6b4a38', tan: '#c08a50', tanLo: '#8a5c34',
  brass: '#f2bf3f', brassLo: '#b97e22', brassHi: '#ffe38a', silver: '#e6ebf2', silverLo: '#9aa3b4', pearl: '#fdf8ee', ruby: '#c22a4d',
  felt: '#2b2836', feltHi: '#4e4a60', fur: '#3a3346', furLo: '#211d2a', furMid: '#2f2938', furHi: '#5d5470', navy: '#414978', navyMid: '#363d68', navyLo: '#262b4c', navyHi: '#545d92',
  tweed: '#a89175', tweedMid: '#8d7862', tweedLo: '#6f5c4c', tweedLine: '#54443c', check: '#b59a6e', checkLo: '#836a48', checkLine: '#5c4634', ermine: '#d9d2c8',
  helmet: '#fbf6ea', helmetLo: '#c9c3b8', canvas: '#efe4c4', canvasLo: '#bfb08c', canvasLine: '#8f8262',
  mouth: '#4a0f1c', tongue: '#f0788a', tooth: '#fffbf0', pupil: '#17141f', lash: '#1b1722', glove: '#f7f2e8', gloveLo: '#c9c0b8',
};
const RAW = { flesh: '#c02436', fleshLo: '#7d1424', bone: '#fff3d6', boneLo: '#d3bd92' };
const STUFFING = { flesh: '#fffaf0', fleshLo: '#d8cdbb', bone: '#ffffff', boneLo: '#cfc4b2' };

function palette(f, hatKey, stuffed) {
  const own = COLORS[f.color % COLORS.length].hex;
  const main = f.team >= 0 ? TEAMS[f.team].hex : own;
  const skin = SKINS[f.skin % SKINS.length];
  const deep = (hex, k) => blend(shade(hex, k), '#2a1846', 0.1);
  return {
    ...NEUTRAL,
    ...(stuffed ? STUFFING : RAW),
    ...facePalette(hatKey, f.skin % SKINS.length, skin, { shade, blend }),
    main, mainMid: deep(main, 0.78), mainLo: deep(main, 0.5), mainLine: deep(main, 0.28), mainHi: shade(main, 1.25),
    own, ownLo: deep(own, 0.5), ownHi: shade(own, 1.25),
    shaved: blend(skin, '#3a3340', 0.42),
  };
}

function dress(f, gore, quality) {
  const key = HATS[f.hat % HATS.length].key;
  const stuffed = gore !== 'red';
  const id = `${key},${f.color},${f.skin},${f.team},${stuffed},${quality}`;
  let made = dyed.get(id);
  if (made) return made;
  const model = cut(key, stuffed, quality);
  const colors = palette(f, key, stuffed);
  made = {
    face: FACES[key],
    body: colored(model.whole, colors),
    line: model.whole.line,
    stumps: colored(model.stumps, colors),
    stumpLine: model.stumps.line,
    size: { body: model.whole.triangles, stumps: model.stumps.triangles },
  };
  dyed.set(id, made);
  return made;
}

// ------------------------------------------------------------------------------------------------
// The table of matrices, shaped so that three.js accepts it as a skeleton.

class Rig {
  constructor(n) {
    const size = Math.ceil(Math.sqrt(n * 4) / 4) * 4;
    this.boneMatrices = new Float32Array(size * size * 4);
    this.boneTexture = new THREE.DataTexture(this.boneMatrices, size, size, THREE.RGBAFormat, THREE.FloatType);
    this.boneTexture.needsUpdate = true;
  }

  update() {}

  dispose() {
    this.boneTexture.dispose();
  }
}

const PIVOT = ORIGIN.map(() => [0, 0, 0]);
const HOST = new Int8Array(BONES);
const hang = (bone, host) => {
  HOST[bone] = host;
  PIVOT[bone] = ORIGIN[bone].map((v, i) => v - ORIGIN[host][i]);
};
for (let b = BONE.EYE; b <= BONE.HAT; b++) hang(b, BONE.HEAD);
hang(BONE.TIE, BONE.CHEST);
hang(BONE.CAPE, BONE.CHEST);
hang(BONE.TAIL, BONE.PELVIS);
hang(BONE.TAIL + 1, BONE.PELVIS);
PARTS.forEach((p, i) => {
  if (p.parent < 0) return;
  hang(BONE.STUMP + i, i);
  hang(BONE.SOCKET + i, p.parent);
});

const IDENTITY = new Float64Array([1, 0, 0, 0, 1, 0, 0, 0, 1]);
const L = new Float64Array(9); // a local rotation, by columns
const V = [0, 0, 0];
const Q = [0, 0, 0, 1];
const FACE = {};

/** Writes a rotation and a position into matrix `bone`. */
function place(m, bone, x, y, z, w, px, py, pz) {
  const o = bone * 16;
  const x2 = x + x;
  const y2 = y + y;
  const z2 = z + z;
  const xx = x * x2;
  const xy = x * y2;
  const xz = x * z2;
  const yy = y * y2;
  const yz = y * z2;
  const zz = z * z2;
  const wx = w * x2;
  const wy = w * y2;
  const wz = w * z2;
  m[o] = 1 - yy - zz;
  m[o + 1] = xy + wz;
  m[o + 2] = xz - wy;
  m[o + 4] = xy - wz;
  m[o + 5] = 1 - xx - zz;
  m[o + 6] = yz + wx;
  m[o + 8] = xz + wy;
  m[o + 9] = yz - wx;
  m[o + 10] = 1 - xx - yy;
  m[o + 12] = px;
  m[o + 13] = py;
  m[o + 14] = pz;
  m[o + 15] = 1;
}

/** Hangs `bone` on its host, turned by the local matrix `l` and moved by dx, dy, dz in the host's space. */
function attach(m, bone, l = IDENTITY, dx = 0, dy = 0, dz = 0) {
  const o = bone * 16;
  const h = HOST[bone] * 16;
  const p = PIVOT[bone];
  const x = p[0] + dx;
  const y = p[1] + dy;
  const z = p[2] + dz;
  for (let c = 0; c < 3; c++) {
    const a = l[c * 3];
    const b = l[c * 3 + 1];
    const d = l[c * 3 + 2];
    for (let r = 0; r < 3; r++) m[o + c * 4 + r] = m[h + r] * a + m[h + 4 + r] * b + m[h + 8 + r] * d;
  }
  for (let r = 0; r < 3; r++) m[o + 12 + r] = m[h + 12 + r] + m[h + r] * x + m[h + 4 + r] * y + m[h + 8 + r] * z;
  m[o + 3] = m[h + 3];
  m[o + 7] = m[h + 7];
  m[o + 11] = m[h + 11];
  m[o + 15] = 1;
}

/** Shrinks a bone to nothing, far under the floor. */
function hide(m, bone) {
  const o = bone * 16;
  m.fill(0, o, o + 16);
  m[o] = m[o + 5] = m[o + 10] = 1e-4;
  m[o + 13] = -900;
  m[o + 15] = 1;
}

/** Copies a bone's matrix. */
const copy = (m, to, from) => m.copyWithin(to * 16, from * 16, from * 16 + 16);

/** Local rotation: first about z, then x, then y, with a scale per axis. */
function turn(rx, ry, rz, sx = 1, sy = 1, sz = 1) {
  const a = Math.cos(rx);
  const b = Math.sin(rx);
  const c = Math.cos(ry);
  const d = Math.sin(ry);
  const e = Math.cos(rz);
  const f = Math.sin(rz);
  L[0] = (c * e + d * b * f) * sx;
  L[1] = a * f * sx;
  L[2] = (-d * e + c * b * f) * sx;
  L[3] = (-c * f + d * b * e) * sy;
  L[4] = a * e * sy;
  L[5] = (d * f + c * b * e) * sy;
  L[6] = d * a * sz;
  L[7] = -b * sz;
  L[8] = c * a * sz;
  return L;
}

/** Weapons whose main grip hangs down like a pistol's. */
const PISTOL = WEAPON_LIST.map((w) => w.kind === 'gun' && w.key !== 'musket');
/** Height of the ankle over the sole. */
const SOLE = 0.07;

/** The floor under a point: looks for the highest top face at or just above height y. Writes FLOOR. */
const FLOOR = { y: -1e9, nx: 0, ny: 1, nz: 0 };
function floorUnder(ground, x, y, z) {
  FLOOR.y = -1e9;
  for (const b of ground.boxes) {
    const dx = x - b.c[0];
    const dz = z - b.c[2];
    if (dx * dx + dz * dz > b.r * b.r) continue;
    const n = b.ay;
    if (n[1] < 0.5) continue;
    const tx = dx - n[0] * b.h[1];
    const tz = dz - n[2] * b.h[1];
    const ry = -(n[0] * tx + n[2] * tz) / n[1];
    const top = b.c[1] + n[1] * b.h[1] + ry;
    if (top > y + 0.1 || top < FLOOR.y) continue;
    if (Math.abs(tx * b.ax[0] + ry * b.ax[1] + tz * b.ax[2]) > b.h[0] + 0.03) continue;
    if (Math.abs(tx * b.az[0] + ry * b.az[1] + tz * b.az[2]) > b.h[2] + 0.03) continue;
    FLOOR.y = top;
    FLOOR.nx = n[0];
    FLOOR.ny = n[1];
    FLOOR.nz = n[2];
  }
}

const LIMBS = [0, 3, 4, 5, 6, 7, 8, 9, 10];
const STILL = new THREE.Matrix4();

export class FighterView {
  constructor(kit, f, { gore = 'red', quality = 'high' } = {}) {
    this.id = f.id;
    this.mats = materials(kit, gore);
    const look = dress(f, gore, quality);
    this.face = look.face;
    this.size = look.size;
    this.rig = new Rig(BONES);
    this.group = new THREE.Group();
    this.sphere = new THREE.Sphere(new THREE.Vector3(), 1.6);
    this.look3d = look;
    this.body = this.#mesh(look.body, this.mats.body);
    this.body.customDepthMaterial = this.mats.depth;
    this.body.castShadow = this.body.receiveShadow = true;
    this.line = this.#mesh(look.line, this.mats.line);
    this.stumps = null;
    const m = this.rig.boneMatrices;
    for (let b = PART_COUNT; b < BONES; b++) hide(m, b);

    this.seed = (f.id * 7.31) % 10;
    this.off = -1; // forces the first update to lay out joints and stumps
    this.mouth = -1;
    this.eyes = -1;
    this.lid = 0.3;
    this.bag = 0.1;
    this.brow = 0;
    this.tilt = 0;
    this.askew = 0;
    this.pupil = 1;
    this.lookX = 0;
    this.lookY = 0;
    this.blood = f.blood;
    this.wince = 0;
    this.flash = new Float32Array(PART_COUNT);
    this.blink = 1 + this.seed * 0.3;
    this.open = [-1, -1];
  }

  #mesh(geometry, material) {
    const m = new THREE.SkinnedMesh(geometry, material);
    m.bindMode = THREE.DetachedBindMode;
    m.bind(this.rig, STILL);
    m.boundingSphere = this.sphere;
    m.matrixAutoUpdate = false;
    this.group.add(m);
    return m;
  }

  event(e) {
    if (e.f !== this.id) return;
    if (e.k === 'hit' && e.part >= 0) {
      this.flash[e.part] = 1;
      this.wince = 0.42;
    }
  }

  update(f, view) {
    const m = this.rig.boneMatrices;
    const dt = view.dt;
    const time = view.time + this.seed;
    this.#body(f, m, time, dt);
    if (f.off !== this.off) this.#cuts(f, m);
    this.#joints(f, m);
    this.#hands(f, m);
    this.#feet(f, m, view.ground);
    this.#head(f, m, time, dt);
    this.#cloth(f, m, dt);
    this.line.material = f.protect && Math.sin(time * 14) > -0.2 ? this.mats.halo : this.mats.line;
    this.rig.boneTexture.needsUpdate = true;
  }

  #body(f, m, time, dt) {
    const { pos, rot, hurt } = f;
    let x0 = Infinity;
    let y0 = Infinity;
    let z0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    let z1 = -Infinity;
    const dead = f.alive ? 0 : Math.min(0.42, f.dead * 0.8);
    const glow = f.protect ? 0.3 + 0.18 * Math.sin(time * 14) : 0;
    const shake = f.charge * f.charge * 0.0035;
    for (let i = 0; i < PART_COUNT; i++) {
      let x = pos[i * 3];
      let y = pos[i * 3 + 1];
      const z = pos[i * 3 + 2];
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      z0 = Math.min(z0, z);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
      z1 = Math.max(z1, z);
      if (shake && i < 7) {
        x += Math.sin(time * 71 + i * 1.7) * shake;
        y += Math.sin(time * 83 + i * 2.3) * shake;
      }
      place(m, i, rot[i * 4], rot[i * 4 + 1], rot[i * 4 + 2], rot[i * 4 + 3], x, y, z);
      this.flash[i] = Math.max(0, this.flash[i] - dt * 9);
      // The trunk cannot come off: it shows how much blood is left instead.
      m[i * 16 + 3] = i === 1 || i === 2 ? Math.max(hurt[i], 0.85 * (1 - f.blood / 100)) : hurt[i];
      m[i * 16 + 7] = dead;
      m[i * 16 + 11] = Math.max(glow, this.flash[i]);
    }
    const s = this.sphere;
    s.center.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    s.radius = Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2 + 0.55;
  }

  // Which joints are whole and which are stumps only changes when something comes off or grows back.
  #cuts(f, m) {
    this.off = f.off;
    if (f.off && !this.stumps) {
      this.stumps = [this.#mesh(this.look3d.stumps, this.mats.body), this.#mesh(this.look3d.stumpLine, this.mats.line)];
      this.stumps[0].receiveShadow = true;
    }
    if (this.stumps) for (const s of this.stumps) s.visible = f.off !== 0;
    for (const i of LIMBS) {
      if (f.off & (1 << i)) hide(m, BONE.JOINT + i);
      else {
        hide(m, BONE.STUMP + i);
        hide(m, BONE.SOCKET + i);
      }
    }
  }

  #joints(f, m) {
    const { rot } = f;
    for (const i of LIMBS) {
      const p = PARTS[i].parent;
      if (f.off & (1 << i)) {
        attach(m, BONE.STUMP + i);
        attach(m, BONE.SOCKET + i);
        continue;
      }
      // A joint faces half way between the two parts it connects, like a kneecap.
      const a = i * 4;
      const b = p * 4;
      const s = rot[a] * rot[b] + rot[a + 1] * rot[b + 1] + rot[a + 2] * rot[b + 2] + rot[a + 3] * rot[b + 3] < 0 ? -1 : 1;
      let x = rot[a] * s + rot[b];
      let y = rot[a + 1] * s + rot[b + 1];
      let z = rot[a + 2] * s + rot[b + 2];
      let w = rot[a + 3] * s + rot[b + 3];
      const l = 1 / (Math.sqrt(x * x + y * y + z * z + w * w) || 1);
      x *= l;
      y *= l;
      z *= l;
      w *= l;
      const t = PARTS[i].toJoint;
      const o = i * 16;
      place(
        m, BONE.JOINT + i, x, y, z, w,
        m[o + 12] + m[o] * t[0] + m[o + 4] * t[1] + m[o + 8] * t[2],
        m[o + 13] + m[o + 1] * t[0] + m[o + 5] * t[1] + m[o + 9] * t[2],
        m[o + 14] + m[o + 2] * t[0] + m[o + 6] * t[1] + m[o + 10] * t[2],
      );
      const j = (BONE.JOINT + i) * 16;
      m[j + 3] = m[o + 3];
      m[j + 7] = m[o + 7];
      m[j + 11] = m[o + 11];
    }
  }

  /**
   * Hands sit at the end of the forearms and close round whatever they hold: the fist's own z axis lies
   * along the handle with the thumb towards the tip, and its wrist turns towards the forearm.
   */
  #hands(f, m) {
    const w = WEAPON_LIST[f.w];
    const main = f.hand < 0 ? 1 : 0;
    const able = f.alive && !f.down;
    for (let k = 0; k < 2; k++) {
      const fore = k ? 6 : 4;
      const o = fore * 16;
      let hx = m[o + 12] + m[o + 4] * HAND[1];
      let hy = m[o + 13] + m[o + 5] * HAND[1];
      let hz = m[o + 14] + m[o + 6] * HAND[1];
      let grip = 0;
      let along = 0;
      if (f.w > 0 && able) {
        if (k === main) grip = 1;
        else if (w.grip2 !== null) {
          along = w.grip2;
          grip = 1;
        }
      }
      if (grip) {
        // Where on the weapon this hand belongs, if the arm really is there.
        const q = f.wq;
        const zx = 2 * (q[0] * q[2] + q[3] * q[1]);
        const zy = 2 * (q[1] * q[2] - q[3] * q[0]);
        const zz = 1 - 2 * (q[0] * q[0] + q[1] * q[1]);
        const dx = f.wp[0] + zx * along - hx;
        const dy = f.wp[1] + zy * along - hy;
        const dz = f.wp[2] + zz * along - hz;
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (f.off & (1 << fore) || f.off & (1 << (fore - 1)) || (k !== main && d > 0.16)) grip = 0;
        else {
          const s = d > 0.07 ? 0.07 / d : 1;
          hx += dx * s;
          hy += dy * s;
          hz += dz * s;
          this.#grasp(m, BONE.HAND + k, o, f.wq, w, k === main, zx, zy, zz);
        }
      }
      const b = (BONE.HAND + k) * 16;
      if (!grip) for (let i = 0; i < 11; i++) m[b + i] = m[o + i];
      m[b + 3] = 0;
      m[b + 7] = m[o + 7];
      m[b + 11] = m[o + 11];
      m[b + 12] = hx;
      m[b + 13] = hy;
      m[b + 14] = hz;
      m[b + 15] = 1;
      const closed = grip || (f.w === 0 && able) ? 1 : 0;
      copy(m, (closed ? BONE.FIST : BONE.OPEN) + k, BONE.HAND + k);
      if (this.open[k] !== closed) {
        this.open[k] = closed;
        hide(m, (closed ? BONE.OPEN : BONE.FIST) + k);
      }
    }
  }

  /** Writes the rotation of a fist closed round a weapon whose z axis is zx, zy, zz. */
  #grasp(m, bone, fore, q, w, main, zx, zy, zz) {
    let ux = 2 * (q[0] * q[1] - q[3] * q[2]);
    let uy = 1 - 2 * (q[0] * q[0] + q[2] * q[2]);
    let uz = 2 * (q[1] * q[2] + q[3] * q[0]);
    if (main && PISTOL[w.id]) {
      // A pistol grip hangs under the barrel and slants back: the fist closes round that instead.
      const x = ux * 0.93 + zx * 0.37;
      const y = uy * 0.93 + zy * 0.37;
      const z = uz * 0.93 + zz * 0.37;
      ux = ux * 0.37 - zx * 0.93;
      uy = uy * 0.37 - zy * 0.93;
      uz = uz * 0.37 - zz * 0.93;
      zx = x;
      zy = y;
      zz = z;
    }
    // From the hand to the elbow, square to the handle; when they are nearly in line, the back of the blade decides.
    let yx = m[fore + 4];
    let yy = m[fore + 5];
    let yz = m[fore + 6];
    const k = yx * zx + yy * zy + yz * zz;
    yx += ux * 0.4 - zx * k;
    yy += uy * 0.4 - zy * k;
    yz += uz * 0.4 - zz * k;
    const l = 1 / (Math.sqrt(yx * yx + yy * yy + yz * yz) || 1);
    yx *= l;
    yy *= l;
    yz *= l;
    const o = bone * 16;
    m[o] = yy * zz - yz * zy;
    m[o + 1] = yz * zx - yx * zz;
    m[o + 2] = yx * zy - yy * zx;
    m[o + 4] = yx;
    m[o + 5] = yy;
    m[o + 6] = yz;
    m[o + 8] = zx;
    m[o + 9] = zy;
    m[o + 10] = zz;
  }

  /** Boots lie flat on the floor and point where the shin faces; in the air or limp they follow the shin. */
  #feet(f, m, ground) {
    for (let k = 0; k < 2; k++) {
      const shin = k ? 10 : 8;
      const o = shin * 16;
      const x = m[o + 12] + m[o + 4] * ANKLE[1];
      let y = m[o + 13] + m[o + 5] * ANKLE[1];
      const z = m[o + 14] + m[o + 6] * ANKLE[1];
      let flat = 0;
      let pitch = f.alive ? 0.5 : 0.95;
      let nx = 0;
      let ny = 1;
      let nz = 0;
      if (f.alive && !f.down && ground && !(f.off & ((1 << shin) | (1 << (shin - 1))))) {
        floorUnder(ground, x, y, z);
        const h = y - FLOOR.y;
        if (h < 0.42) {
          const t = clamp((h - 0.2) / 0.2, 0, 1);
          flat = 1 - t * t * (3 - 2 * t);
          nx = FLOOR.nx;
          ny = FLOOR.ny;
          nz = FLOOR.nz;
          // Heel up, toe on the ground; and never through the floor.
          pitch = lerp(pitch, clamp((h - SOLE - 0.01) * 5.2, 0, 0.95), flat);
          if (h < SOLE) y += SOLE - h;
        }
      }
      // Up: the floor's normal or the shin. Forward: the way the shin faces.
      let ux = m[o + 4] * (1 - flat) + nx * flat;
      let uy = m[o + 5] * (1 - flat) + ny * flat;
      let uz = m[o + 6] * (1 - flat) + nz * flat;
      let l = 1 / (Math.sqrt(ux * ux + uy * uy + uz * uz) || 1);
      ux *= l;
      uy *= l;
      uz *= l;
      const c = Math.cos(pitch);
      const s = Math.sin(pitch);
      const d = m[o + 8] * ux + m[o + 9] * uy + m[o + 10] * uz;
      let fx = m[o + 8] - ux * d;
      let fy = m[o + 9] - uy * d;
      let fz = m[o + 10] - uz * d;
      l = 1 / (Math.sqrt(fx * fx + fy * fy + fz * fz) || 1);
      fx *= l;
      fy *= l;
      fz *= l;
      const b = (BONE.FOOT + k) * 16;
      m[b] = uy * fz - uz * fy;
      m[b + 1] = uz * fx - ux * fz;
      m[b + 2] = ux * fy - uy * fx;
      m[b + 4] = ux * c + fx * s;
      m[b + 5] = uy * c + fy * s;
      m[b + 6] = uz * c + fz * s;
      m[b + 8] = fx * c - ux * s;
      m[b + 9] = fy * c - uy * s;
      m[b + 10] = fz * c - uz * s;
      m[b + 3] = 0;
      m[b + 7] = m[o + 7];
      m[b + 11] = m[o + 11];
      m[b + 12] = x;
      m[b + 13] = y;
      m[b + 14] = z;
      m[b + 15] = 1;
    }
  }

  #head(f, m, time, dt) {
    this.wince = Math.max(0, this.wince - dt);
    if (this.blood - f.blood > 40 * dt && f.blood < this.blood - 0.3) this.wince = 0.42;
    this.blood = f.blood;
    const e = expression(FACE, {
      alive: f.alive, dead: f.dead, down: f.down, flying: f.dash, stun: f.stun, guard: f.guard > 0, fierce: f.strike || f.charge > 0.12, wince: this.wince > 0,
      tired: f.puff < 14, happy: false, sever: f.off & 1 ? 1.1 : 0.35,
    });
    const k = 1 - Math.exp(-dt * 22);
    this.lid += (e.lid - this.lid) * k;
    this.bag += (e.bag - this.bag) * k;
    this.brow += (e.brow - this.brow) * k;
    this.tilt += (e.tilt - this.tilt) * k;
    this.askew += (e.askew - this.askew) * k;
    this.pupil += (e.pupil - this.pupil) * k;

    this.blink -= dt;
    let shut = this.lid;
    if (this.blink < 0.13 && f.alive && !f.stun) {
      shut = Math.max(shut, 1 - Math.abs(this.blink - 0.065) / 0.065);
      if (this.blink < 0) this.blink = 1.4 + ((time * 13.7) % 1) * 3.2;
    }
    for (let s = 0; s < 2; s++) {
      const side = s ? 1 : -1;
      // Lid closed = its rim turned down to the bottom of the eye.
      attach(m, BONE.LID + s, turn(-0.95 + shut * 1.75, 0, side * this.tilt * 0.5));
      const lift = this.brow + this.askew * 0.018 * side;
      attach(m, BONE.BROW + s, turn(0, 0, side * (this.tilt + this.askew * 0.2 * side)), 0, lift, 0);
    }
    attach(m, BONE.BAG, turn(0.95 - this.bag * 1.2, 0, 0));

    if (e.eyes !== this.eyes) {
      this.eyes = e.eyes;
      for (let s = 0; s < 2; s++) {
        if (e.eyes) hide(m, BONE.EYE + s);
        if (e.eyes !== 1) hide(m, BONE.DIZZY + s);
      }
      if (e.eyes !== 2) hide(m, BONE.CROSS);
    }
    if (e.eyes === 0) {
      // Where they are looking, in the head's own space.
      const x = f.look[0] - m[12];
      const y = f.look[1] - m[13];
      const z = f.look[2] - m[14];
      const lx = m[0] * x + m[1] * y + m[2] * z;
      const ly = m[4] * x + m[5] * y + m[6] * z;
      const lz = m[8] * x + m[9] * y + m[10] * z;
      const yaw = clamp(Math.atan2(lx, Math.max(0.2, lz)), -0.62, 0.62);
      const pitch = clamp(Math.atan2(ly, Math.hypot(lx, lz)), -0.45, 0.45);
      this.lookX += (yaw - this.lookX) * k;
      this.lookY += (pitch - this.lookY) * k;
      for (let s = 0; s < 2; s++) {
        turn(-this.lookY, this.lookX + (s ? -0.07 : 0.07), 0, this.pupil, this.pupil, 1);
        for (let c = 0; c < 9; c += 3) L[c] *= 0.92;
        attach(m, BONE.EYE + s, L);
      }
    } else if (e.eyes === 1) {
      for (let s = 0; s < 2; s++) attach(m, BONE.DIZZY + s, turn(0, 0, time * (s ? -7 : 7)));
    } else attach(m, BONE.CROSS);

    if (e.mouth !== this.mouth) {
      if (this.mouth >= 0) hide(m, BONE.MOUTH + this.mouth);
      this.mouth = e.mouth;
    }
    const gape = e.mouth === MOUTH.SNARL ? 1 + 0.08 * Math.sin(time * 31) : 1;
    attach(m, BONE.MOUTH + e.mouth, turn(0, 0, 0, 1, gape, 1));
    attach(m, BONE.HAT);
  }

  #cloth(f, m) {
    attach(m, BONE.TIE);
    attach(m, BONE.CAPE);
    attach(m, BONE.TAIL);
    attach(m, BONE.TAIL + 1);
  }

  /** The cut and the dye are shared and stay cached for the next fighter who looks the same. */
  dispose() {
    this.rig.dispose();
  }
}

export class BirdView {
  constructor(kit) {
    this.group = new THREE.Group();
  }

  update(b) {
    this.group.position.set(b.p[0], b.p[1], b.p[2]);
  }

  dispose() {}
}
