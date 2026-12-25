// Where weapons and food lie ready: a flattened cardboard box, a steel cover with yellow paint on it, a foil tray.
// Things lie there life-size, as somebody has put them down; a thin line of light on the ground says that there is
// something to be had, fills up while the next delivery is on its way, and shows what it will be.
//
// However many pads an arena has, three things draw all of it:
//   solids   covers, waiting weapons, doners: one skinned mesh. Every object hangs on a bone of its own, and the
//            buffers are refilled only when something is delivered or taken
//   ghosts   what comes next, as a pale shape lying on the ground
//   lights   rings and marks: flat panels in one small mesh, with the drawing done in the shader
import { Batch, THREE } from './kit.js';
import { showpiece } from './weapons.js';
import { PART, TAU, clamp, smooth } from '../../shared/constants.js';
import { PADS } from '../../shared/maps.js';
import { WEAPON_LIST } from '../../shared/weapons.js';

const REACH = 1.35; // how far Grab reaches: the same rule as reachable() in shared/sim.js

/**
 * The three kinds of pad. `tea` is the old name of the doner: the view and the maps still call it that.
 *   r      radius of the ring round it          glow   how bright that is
 *   lies   height of what is on offer           turn   how it lies across the thing underneath
 */
const KINDS = {
  side: { r: 0.62, lies: 0.018, turn: 0.35, glow: 0.42, color: new THREE.Color('#cfe6ef'), period: PADS.side.period },
  power: { r: 0.74, lies: 0.03, turn: -0.5, glow: 0.62, color: new THREE.Color('#ffc04a'), period: PADS.power.period },
  tea: { r: 0.34, lies: 0.215, turn: 0, glow: 0.42, color: new THREE.Color('#a9e2b0'), period: PADS.tea.period },
};
const NEXT = 0.3; // how clear the shape of the next weapon is, and
const SOON = 1.5; // seconds before it arrives that it starts to get clearer
const GOLD = new THREE.Color('#ffd27a');

// ------------------------------------------------------------------------------------------------
// Shapes. Fronts face +z.

const FOIL = '#b9bec6';
const PAPER = '#dedacb';
const RED = '#a3262b';
const FLAT = [-Math.PI / 2, 0, 0]; // lays a slab on its back

/** A cardboard box, trodden flat, with the flaps half open and tape along the middle. */
function sidePlinth(b) {
  const card = '#8f7049';
  b.group(null, [0, 0.2, 0], () => {
    b.slab([[-0.42, -0.25], [0.4, -0.27], [0.42, 0.24], [-0.4, 0.26]], 0.008, card, { p: [0, 0.006, 0], r: FLAT, mat: 'plaster' });
    for (const [x, z, w, d, tilt] of [[0, 0.33, 0.8, 0.15, 0.09], [0, -0.33, 0.8, 0.15, -0.06]]) b.box(w, 0.005, d, '#9a7a52', { p: [x, 0.011, z], r: [tilt, 0, 0], bevel: 0, mat: 'plaster' });
    b.box(0.82, 0.001, 0.055, '#b29a6c', { p: [0, 0.011, 0], bevel: 0, mat: 'plastic' });
    for (const x of [-0.2, 0.19]) b.box(0.005, 0.001, 0.5, '#5d4629', { p: [x, 0.0108, 0], bevel: 0, mat: 'plaster' }); // creases
  });
}

/** The steel cover of a cable duct with a frame of yellow road paint: where the good things turn up. */
function powerPlinth(b) {
  const w = 1.02;
  for (const s of [1, -1]) {
    b.box(w, 0.003, 0.09, '#b98a1e', { p: [0, 0.0025, s * (w / 2 - 0.045)], bevel: 0, mat: 'paint' });
    b.box(0.09, 0.003, w - 0.18, '#b98a1e', { p: [s * (w / 2 - 0.045), 0.0025, 0], bevel: 0, mat: 'paint' });
  }
  for (const s of [1, -1]) b.box(0.395, 0.014, 0.8, '#5c5f63', { p: [s * 0.2, 0.007, 0], bevel: 0.004, mat: 'metal' });
  // Chequer plate: short bars, every other one the other way.
  for (let i = -5; i <= 5; i++) {
    for (let j = -5; j <= 5; j++) {
      if (Math.abs(i) < 1) continue;
      b.box(0.045, 0.004, 0.011, '#7c8085', { p: [i * 0.068 + Math.sign(i) * 0.012, 0.0145, j * 0.068], r: [0, (i + j) % 2 ? 0.785 : -0.785, 0], bevel: 0, mat: 'metal' });
    }
  }
  for (const s of [1, -1]) b.box(0.05, 0.002, 0.028, '#0d0d0e', { p: [s * 0.3, 0.0165, 0.33], bevel: 0 }); // where the lifting key goes
}

/** A foil tray from the kebab shop, on a sheet of its paper. */
function dinnerStand(b) {
  b.group(null, [0, 0.3, 0], () => {
    b.slab([[-0.24, -0.19], [0.23, -0.2], [0.25, 0.18], [-0.23, 0.2]], 0.002, PAPER, { p: [0, 0.003, 0], r: FLAT, mat: 'plaster' });
    for (const s of [1, -1]) b.box(0.44, 0.001, 0.022, RED, { p: [0, 0.0046, s * 0.15], bevel: 0 });
  });
  b.lathe([[0.1, 0.005], [0.118, 0.012], [0.15, 0.052], [0.172, 0.056], [0.174, 0.061], [0.147, 0.059], [0.115, 0.022], [0, 0.02]], FOIL, { seg: 18, flat: true, mat: 'metal' });
  for (const [x, z, turn, up] of [[0.09, 0.05, 0.4, 0.3], [0.075, 0.08, 1.2, 0.2], [-0.095, 0.06, -0.5, 0.25], [-0.085, -0.07, 2.2, 0.2], [0.06, -0.09, 2.7, 0.3]]) b.box(0.013, 0.013, 0.085, '#c8963c', { p: [x, 0.04, z], r: [up, turn, 0], bevel: 0.003 });
}

/** A doner, wrapped, with one good bite gone. */
function doner(b) {
  b.group([0, -0.035, 0], [0.1, 0, -0.16], () => {
    /** Turned on a lathe, but with a bite taken out of the rim, as deep as `deep` and with the marks of the teeth. */
    const bitten = (rows, color, o) => {
      const g = new THREE.LatheGeometry(rows.map(([r, y]) => new THREE.Vector2(r, y)), 26);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const y = p.getY(i);
        const off = Math.abs(Math.atan2(p.getX(i), p.getZ(i)) - 0.55);
        const gone = off < 0.95 ? 0.075 * Math.min(1, (0.95 - off) * 3.2) + 0.012 * Math.abs(Math.sin(off * 7)) : 0;
        p.setY(i, y - gone * clamp((y - 0.26) / 0.09, 0, 1));
      }
      g.computeVertexNormals();
      b.add(g, color, o);
    };
    // Flatbread, a filling that has had enough of being wrapped, foil below and the shop's paper round it.
    bitten([[0.1, 0.18], [0.113, 0.25], [0.116, 0.31], [0.112, 0.36], [0.1, 0.368], [0.09, 0.35]], '#c98a42', { to: '#f6cd86' });
    bitten([[0.098, 0.3], [0.092, 0.345], [0.06, 0.356], [0, 0.36]], '#6d3418', { to: '#9a5226' });
    for (const [x, y, z, turn, tilt, c] of [[-0.05, 0.375, 0.02, 0.4, 0.3, '#8f4a22'], [0.0, 0.378, -0.05, 1.5, -0.2, '#b0642f'], [-0.03, 0.385, -0.03, 2.4, 0.2, '#8f4a22'], [0.04, 0.37, -0.045, 0.9, 0.35, '#b0642f'], [0.03, 0.318, 0.045, 0.3, 0.2, '#8f4a22'], [0.055, 0.312, 0.02, 1.8, -0.2, '#b0642f']]) {
      b.box(0.075, 0.018, 0.036, c, { p: [x, y, z], r: [tilt, turn, tilt], bevel: 0.006 });
    }
    for (const [x, y, z, turn] of [[-0.082, 0.372, 0.035, 0], [-0.075, 0.376, -0.05, 1.4], [0.02, 0.378, -0.088, 2.6], [0.09, 0.352, -0.035, 4]]) {
      b.slab([[-0.04, -0.02], [-0.01, -0.032], [0.034, -0.02], [0.044, 0.012], [0.015, 0.03], [-0.012, 0.022], [-0.036, 0.03]], 0.009, '#58b83e', { p: [x, y, z], r: [-0.7, turn, 0.3] });
    }
    for (const [x, y, z] of [[-0.02, 0.392, 0.035], [0.05, 0.384, -0.075], [0.075, 0.314, 0.055]]) b.cyl(0.026, 0.026, 0.012, '#e2352c', { p: [x, y, z], r: [0.5, 0, 0.35], seg: 9, to: '#ff6a52' });
    b.pipe([[-0.07, 0.398, 0.01], [-0.04, 0.408, -0.02], [-0.01, 0.4, 0.012], [0.02, 0.402, -0.03], [0.04, 0.392, -0.05]], 0.009, '#fff8ea', { seg: 10, sides: 5 });
    b.lathe([[0, 0], [0.05, 0.002], [0.072, 0.04], [0.09, 0.105], [0.1, 0.165]], FOIL, { seg: 11, flat: true, mat: 'metal' });
    b.lathe([[0.096, 0.125], [0.111, 0.165], [0.121, 0.235], [0.123, 0.262], [0.117, 0.266], [0.112, 0.24]], PAPER, { seg: 20 });
    b.lathe([[0.1175, 0.208], [0.1215, 0.23], [0.1205, 0.232]], RED, { seg: 20 });
    b.lathe([[0.1045, 0.142], [0.1125, 0.163], [0.111, 0.166]], RED, { seg: 20 });
    b.slab([[-0.05, -0.02], [0, -0.034], [0.05, -0.02], [0.03, 0.014], [0, 0.022], [-0.03, 0.014]], 0.006, PAPER, { p: [-0.066, 0.262, 0.094], r: [-0.55, -0.6, 0.15] }); // a corner of the paper folded down
  });
}

const shapes = new Map();

/** The shape called `name`, or a weapon by its key, life-size and lying on its side. */
function shape(kit, name) {
  let s = shapes.get(name);
  if (!s) {
    const draw = { side: sidePlinth, power: powerPlinth, tea: dinnerStand, cup: doner }[name];
    if (draw) {
      const b = new Batch();
      draw(b);
      s = { body: kit.geometry(b), half: 0 };
    } else s = showpiece(kit, name);
    shapes.set(name, s);
  }
  return s;
}

// ------------------------------------------------------------------------------------------------
// Many shapes in one mesh

/** Joins shapes, each on a bone of its own, into one skinned mesh. */
class Rack {
  constructor(scene, bones, material, options) {
    this.bones = Array.from({ length: bones }, () => new THREE.Bone());
    this.body = new THREE.BufferGeometry();
    const mesh = new THREE.SkinnedMesh(this.body, material);
    mesh.bindMode = THREE.DetachedBindMode;
    mesh.bind(new THREE.Skeleton(this.bones, this.bones.map(() => new THREE.Matrix4())), new THREE.Matrix4());
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 500);
    mesh.frustumCulled = false;
    mesh.visible = false;
    this.mesh = Object.assign(mesh, options);
    scene.add(mesh);
  }

  /** Puts these [shape, bone] pairs on show and clears away everything else. */
  fill(list) {
    pour(this.body, list);
    this.mesh.visible = list.length > 0;
  }

  place(bone, p, q, s) {
    this.bones[bone].matrixWorld.compose(p, q, SCALE.set(s, s, s));
  }

  dispose(scene) {
    this.body.dispose();
    this.mesh.skeleton.dispose();
    scene.remove(this.mesh);
  }
}

/** Makes sure a geometry has room for v vertices and n indices, with some to spare. */
function widen(g, v, n) {
  if (g.index && g.index.count >= n && g.attributes.position.count >= v) return;
  g.dispose();
  const room = Math.ceil(v * 1.25);
  const add = (name, array, size, normalized) => g.setAttribute(name, new THREE.BufferAttribute(array, size, normalized));
  add('position', new Float32Array(room * 3), 3);
  add('normal', new Float32Array(room * 3), 3);
  add('color', new Float32Array(room * 3), 3);
  add('glow', new Float32Array(room * 3), 3);
  add('skinIndex', new Uint8Array(room * 4), 4);
  add('skinWeight', new Uint8Array(room * 4).map((_, i) => (i % 4 ? 0 : 255)), 4, true);
  g.setIndex(new THREE.BufferAttribute(new (room > 65535 ? Uint32Array : Uint16Array)(Math.ceil(n * 1.25)), 1));
}

function pour(g, list) {
  let v = 0;
  let n = 0;
  for (const [s] of list) {
    v += s.body.attributes.position.count;
    n += s.body.index.count;
  }
  widen(g, v, n);
  v = n = 0;
  for (const [s, bone] of list) {
    const from = s.body;
    const { count } = from.attributes.position;
    for (const name in from.attributes) g.attributes[name].array.set(from.attributes[name].array, v * from.attributes[name].itemSize);
    g.attributes.skinIndex.array.fill(bone, v * 4, (v + count) * 4);
    const index = from.index.array;
    for (let i = 0; i < index.length; i++) g.index.array[n + i] = index[i] + v;
    v += count;
    n += index.length;
  }
  for (const name in g.attributes) g.attributes[name].needsUpdate = name !== 'skinWeight';
  g.index.needsUpdate = true;
  g.setDrawRange(0, n);
}

/** The skin of things that are not there yet. `ghost` holds four numbers for each bone: a colour and how clear it is. */
function ghostSkin(ghost) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    defines: { BONES: ghost.length / 4 },
    uniforms: { ghost: { value: ghost } },
    vertexShader: `
      #include <common>
      #include <skinning_pars_vertex>
      uniform vec4 ghost[BONES];
      varying vec4 tint;
      void main() {
        #include <skinbase_vertex>
        #include <begin_vertex>
        #include <skinning_vertex>
        #include <project_vertex>
        tint = ghost[int(skinIndex.x)];
      }`,
    fragmentShader: `
      varying vec4 tint;
      void main() {
        gl_FragColor = tint;
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

// ------------------------------------------------------------------------------------------------
// Light

const FIGURE = { ring: 0, mark: 1, pool: 2 };
const MAX_PANELS = 32;

/** Flat panels, each showing one of the figures above. Colour adds to the picture; `cover` in the shader hides it. */
class Lights {
  constructor(scene) {
    const g = new THREE.BufferGeometry();
    const attribute = (size) => new THREE.BufferAttribute(new Float32Array(MAX_PANELS * 4 * size), size).setUsage(THREE.DynamicDrawUsage);
    this.pos = attribute(3);
    this.paint = attribute(4);
    this.figure = attribute(2);
    g.setAttribute('position', this.pos);
    g.setAttribute('paint', this.paint);
    g.setAttribute('figure', this.figure);
    const corner = [];
    const index = [];
    for (let i = 0; i < MAX_PANELS; i++) {
      corner.push(-1, -1, 1, -1, 1, 1, -1, 1);
      index.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
    }
    g.setAttribute('corner', new THREE.Float32BufferAttribute(corner, 2));
    g.setIndex(index);
    this.n = 0;
    this.mesh = new THREE.Mesh(g, lightSkin());
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
    scene.add(this.mesh);
  }

  /** A panel round p with half axes x and y. What `value` means depends on the figure. */
  add(figure, value, color, strength, p, x, y) {
    if (this.n === MAX_PANELS || strength <= 0) return;
    const k = this.n++ * 4;
    for (let i = 0; i < 4; i++) {
      const u = i === 1 || i === 2 ? 1 : -1;
      const v = i > 1 ? 1 : -1;
      this.pos.setXYZ(k + i, p.x + x.x * u + y.x * v, p.y + x.y * u + y.y * v, p.z + x.z * u + y.z * v);
      this.paint.setXYZW(k + i, color.r, color.g, color.b, strength);
      this.figure.setXY(k + i, figure, value);
    }
  }

  /** Sends this frame's panels off and starts an empty page. */
  flush() {
    this.mesh.visible = this.n > 0;
    this.mesh.geometry.setDrawRange(0, this.n * 6);
    this.pos.needsUpdate = this.paint.needsUpdate = this.figure.needsUpdate = this.n > 0;
    this.n = 0;
  }
}

const lightSkin = () => new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  blending: THREE.CustomBlending,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneMinusSrcAlphaFactor,
  vertexShader: `
    attribute vec2 corner, figure;
    attribute vec4 paint;
    varying vec2 at;
    varying vec4 tint;
    varying vec2 what;
    void main() {
      at = corner;
      tint = paint;
      what = figure;
      gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: `
    varying vec2 at;
    varying vec4 tint;
    varying vec2 what;
    float band(float r, float a, float b, float soft) {
      return smoothstep(a - soft, a + soft, r) * (1.0 - smoothstep(b - soft, b + soft, r));
    }
    void main() {
      float r = length(at);
      float soft = max(fwidth(r) * 0.75, 0.0001);
      float turn = fract(atan(at.x, at.y) / 6.2831853); // clockwise from the far side
      vec3 color = tint.rgb;
      float light = 0.0;
      float cover = 0.0;
      if (what.x < 0.5) { // ring: a thin line that fills with light
        float lit = 1.0 - smoothstep(what.y - 0.004, what.y + 0.004, turn);
        light = band(r, 0.955, 0.985, soft) * mix(0.18, 1.0, lit);
        cover = light * 0.6;
      } else if (what.x < 1.5) { // mark: four arcs that go round slowly
        float dash = abs(fract(turn * 4.0 - what.y) - 0.5) * 2.0;
        light = band(r, 0.86, 0.93, soft) * (1.0 - smoothstep(0.62, 0.66, dash)) + 0.10 * smoothstep(0.35, 0.86, r) * (1.0 - smoothstep(0.86, 0.9, r));
        cover = light * 0.7;
      } else { // pool: a little light on the ground
        light = pow(max(0.0, 1.0 - r), 1.5);
      }
      gl_FragColor = vec4(color, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      gl_FragColor = vec4(gl_FragColor.rgb * light, cover) * tint.a;
    }`,
});

// ------------------------------------------------------------------------------------------------

const SCALE = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const LEVEL = [0, 0, 0, 1];
const base = new THREE.Vector3(); // of the pad being drawn: its place on the floor,
const lean = new THREE.Quaternion(); // the slope of the floor,
const normal = new THREE.Vector3(); // straight up from it,
const right = new THREE.Vector3(); // and two directions along it
const away = new THREE.Vector3();
const at = new THREE.Vector3();
const spin = new THREE.Quaternion();
const X = new THREE.Vector3();
const Y = new THREE.Vector3();

export class Pads {
  constructor({ kit, scene }) {
    Object.assign(this, { kit, scene });
    this.solids = this.ghosts = null;
    this.slots = [];
    this.lights = new Lights(scene);
    this.mark = { on: 0, id: null, look: 0, gap: 0, p: new THREE.Vector3(), q: new THREE.Quaternion(), r: 0.5 };
    // Made now, while something is loading anyway, and not in the middle of a fight.
    for (const name of ['side', 'power', 'tea', 'cup', ...WEAPON_LIST.slice(1).map((w) => w.key)]) shape(kit, name);
  }

  update(view) {
    this.#settle(view);
    let changed = false;
    for (const s of this.slots) if (this.#news(s, view)) changed = true;
    if (changed) this.#restock();
    for (const s of this.slots) if (s.used) this.#show(s);
    this.#point(view);
    this.lights.flush();
  }

  /** One slot for each pad and each doner, made afresh for every arena. */
  #settle(view) {
    const { pads, tea } = view;
    let same = this.ground === view.ground && this.slots.length === pads.length + tea.length;
    for (let i = 0; same && i < pads.length; i++) same = this.slots[i].kind === KINDS[pads[i].set];
    if (same) return;
    this.ground = view.ground;
    const n = pads.length + tea.length;
    this.slots = Array.from({ length: n }, (_, i) => {
      const kind = i < pads.length ? KINDS[pads[i].set] : KINDS.tea;
      const src = i < pads.length ? pads[i] : tea[i - pads.length];
      return { i, tea: i - pads.length, kind, src, now: -2, next: -2, since: 9, used: false, ...footing(view.ground, src.p, kind.r) };
    });
    if (this.solids?.bones.length !== n * 2) this.#build(n);
  }

  /** Bones: what lies underneath and what is on offer at slot i are i * 2 and i * 2 + 1. Ghosts use the same numbers. */
  #build(n) {
    const { kit, scene } = this;
    this.solids?.dispose(scene);
    this.ghosts?.dispose(scene);
    this.ghost = new Float32Array(n * 2 * 4);
    this.solids = new Rack(scene, n * 2, kit.surface({ mat: 'plastic', use: 'bones' }), { castShadow: true, receiveShadow: true, name: 'pads' });
    this.ghosts = new Rack(scene, n * 2, ghostSkin(this.ghost), { renderOrder: 3, name: 'ghost' });
  }

  /** Notices deliveries and thefts. `now` and `next` are weapon numbers, -1 for nothing; for food, 1 for a doner. */
  #news(s, view) {
    const src = s.tea < 0 ? view.pads[s.i] : view.tea[s.tea];
    s.src = src;
    const now = s.tea < 0 ? src.w : src.on ? 1 : -1;
    const next = s.tea < 0 ? src.next : src.on ? -1 : 1;
    s.since += view.dt;
    if (now === s.now && next === s.next) return false;
    if (now !== s.now && now >= 0 && s.now !== -2) s.since = 0; // what lay there from the start does not drop
    s.now = now;
    s.next = next;
    s.used = now >= 0 || next >= 0;
    return true;
  }

  #restock() {
    const { kit } = this;
    const solid = [];
    const ghost = [];
    const what = (s, w) => shape(kit, s.kind === KINDS.tea ? 'cup' : WEAPON_LIST[w].key);
    for (const s of this.slots) {
      if (!s.used) continue;
      solid.push([shape(kit, s.kind === KINDS.tea ? 'tea' : s.src.set), s.i * 2]);
      if (s.now > 0) solid.push([what(s, s.now), s.i * 2 + 1]);
      else if (s.next > 0) ghost.push([what(s, s.next), s.i * 2 + 1]);
    }
    this.solids.fill(solid);
    this.ghosts.fill(ghost);
  }

  /** Puts a pad and what lies on it where they are this frame: some of them lie on a drawbridge. */
  #show(s) {
    const { kind, src, i } = s;
    const { p } = src;
    base.set(p[0], p[1], p[2]);
    lean.set(s.q[0], s.q[1], s.q[2], s.q[3]);
    normal.copy(UP).applyQuaternion(lean);
    right.set(1, 0, 0).applyQuaternion(lean);
    away.set(0, 0, -1).applyQuaternion(lean);
    this.solids.place(i * 2, base, lean, s.fit);
    const waiting = s.now > 0;
    if (waiting || s.next > 0) {
      const thing = shape(this.kit, kind === KINDS.tea ? 'cup' : WEAPON_LIST[waiting ? s.now : s.next].key);
      // Dropped from knee height when it arrives; what is still to come is a flat shape on the ground.
      const fall = waiting ? Math.max(0, 0.5 - 4.9 * s.since * s.since) : 0;
      at.copy(base).addScaledVector(normal, (waiting ? kind.lies + thing.half : kind.lies) * s.fit + fall);
      spin.setFromAxisAngle(UP, kind.turn + i * 0.9).premultiply(lean);
      if (waiting) this.solids.place(i * 2 + 1, at, spin, 1);
      else {
        this.ghosts.place(i * 2 + 1, at, spin, 1);
        const { matrixWorld } = this.ghosts.bones[i * 2 + 1];
        if (kind !== KINDS.tea) for (let k = 4; k < 7; k++) matrixWorld.elements[k] *= 0.02; // pressed flat
        const soon = 1 - smooth(clamp(src.in / SOON, 0, 1));
        kind.color.toArray(this.ghost, (i * 2 + 1) * 4);
        this.ghost[(i * 2 + 1) * 4 + 3] = NEXT * (1 + soon);
      }
    }
    if (waiting) {
      at.copy(base).addScaledVector(normal, 0.02);
      this.lights.add(FIGURE.pool, 0, kind.color, kind.glow * 0.5, at, X.copy(right).multiplyScalar(kind.r * 1.3 * s.fit), Y.copy(away).multiplyScalar(kind.r * 1.3 * s.fit));
    }
    const k = waiting && s.next < 0 ? 1 : clamp(1 - src.in / kind.period, 0.004, 1);
    at.copy(base).addScaledVector(normal, 0.008);
    this.lights.add(FIGURE.ring, k, kind.color, kind.glow * (waiting ? 1 : 0.75), at, X.copy(right).multiplyScalar(kind.r * s.fit), Y.copy(away).multiplyScalar(kind.r * s.fit));
  }

  /** Marks whatever Grab would take with a broken ring on the floor. */
  #point(view) {
    const m = this.mark;
    const target = this.#within(view);
    m.on = clamp(m.on + (target ? view.dt : -view.dt) / 0.12, 0, 1);
    if (!m.on) return;
    normal.copy(UP).applyQuaternion(m.q);
    right.set(1, 0, 0).applyQuaternion(m.q);
    away.set(0, 0, -1).applyQuaternion(m.q);
    const r = m.r * (0.7 + 0.3 * smooth(m.on));
    at.copy(m.p).addScaledVector(normal, 0.014);
    this.lights.add(FIGURE.mark, view.time * 0.35, GOLD, m.on * 0.85, at, X.copy(right).multiplyScalar(r), Y.copy(away).multiplyScalar(r));
  }

  /** Finds what Grab would take, if anything, and moves the mark there. */
  #within(view) {
    const m = this.mark;
    for (const it of view.items) {
      if (!it.near) continue;
      const w = WEAPON_LIST[it.w];
      at.set(0, 0, w.key === 'kettle' ? 0 : (w.tip + w.butt) / 2).applyQuaternion(spin.set(it.q[0], it.q[1], it.q[2], it.q[3]));
      at.x += it.p[0];
      at.y += it.p[1];
      at.z += it.p[2];
      // Looking for the floor is not free, so it is done now and then; in between the mark rides along with the item.
      m.look -= view.dt;
      if (m.id !== it.id || m.look < 0) {
        m.id = it.id;
        m.look = 0.2;
        const floor = view.ground?.floor(at.x, at.z, at.y + 0.2);
        m.gap = floor && at.y - floor.y < 1.5 ? at.y - floor.y : 0.05;
        const q = floor?.b.q || LEVEL;
        m.q.set(q[0], q[1], q[2], q[3]);
      }
      m.p.copy(at);
      m.p.y -= m.gap;
      m.r = clamp((w.tip - w.butt) * 0.42, 0.34, 0.62);
      return true;
    }
    const me = view.fighters.find((f) => f.me && f.alive);
    if (!me) return false;
    let best = null;
    let near = REACH;
    const k = PART.PELVIS * 3;
    for (const s of this.slots) {
      if (s.kind === KINDS.tea || s.now <= 0) continue;
      const { p } = s.src;
      const d = Math.hypot(p[0] - me.pos[k], p[2] - me.pos[k + 2]);
      if (d >= near || Math.abs(p[1] + 0.6 - me.pos[k + 1]) >= 1.3) continue;
      near = d;
      best = s;
    }
    if (!best) return false;
    m.id = null;
    m.p.set(best.src.p[0], best.src.p[1], best.src.p[2]);
    m.q.set(best.q[0], best.q[1], best.q[2], best.q[3]);
    m.r = best.kind.r * best.fit * 1.3;
    return true;
  }
}

/** The slope a pad lies on (the array is alive: it tips with a drawbridge) and how much it must shrink to fit. */
function footing(ground, p, radius) {
  const floor = ground?.floor(p[0], p[2], p[1] + 0.3);
  if (!floor || Math.abs(floor.y - p[1]) > 0.2) return { q: LEVEL, fit: 1 };
  const { b } = floor;
  const off = (axis) => Math.abs((p[0] - b.c[0]) * axis[0] + (p[1] - b.c[1]) * axis[1] + (p[2] - b.c[2]) * axis[2]);
  const room = Math.min(b.h[0] - off(b.ax), b.h[2] - off(b.az));
  return { q: b.q, fit: clamp((room - 0.01) / radius, 0.6, 1) };
}
