// Weapon pads, doners, and the mark on whatever Grab would take.
//
// However many pads an arena has, three things draw all of it:
//   solids   plinths, waiting weapons, doners, the arrow: one skinned mesh and its outline. Every object hangs on
//            a bone of its own, and the buffers are refilled only when something is delivered or taken
//   ghosts   what comes next, as a small line drawing in light. The same trick, drawn three times: depth, fill, lines
//   lights   rings, beams, steam and marks: flat panels in one small mesh, with the drawing done in the shader
import { Batch, THREE } from './kit.js';
import { showpiece } from './weapons.js';
import { PART, TAU, clamp, smooth } from '../../shared/constants.js';
import { PADS } from '../../shared/maps.js';
import { WEAPON_LIST } from '../../shared/weapons.js';

const REACH = 1.35; // how far Grab reaches: the same rule as reachable() in shared/sim.js

/**
 * The three kinds of pad. `tea` is the old name of the doner: the view and the maps still call it that.
 *   r       radius of the plinth        ring    [half size of the countdown's panel, its height above the floor]
 *   hover   height of what is on offer  show    how large a weapon is shown, in metres from its middle to its end
 *   beam    [half width, height] of the light that says something is waiting
 */
const KINDS = {
  side: { r: 0.36, ring: [0.339, 0.027], hover: 0.76, show: 0.46, beam: [0.3, 1.45], glow: 0.55, color: new THREE.Color('#79dcff'), period: PADS.side.period },
  power: { r: 0.46, ring: [0.43, 0.036], hover: 0.8, show: 0.56, beam: [0.42, 2.1], glow: 0.85, color: new THREE.Color('#ffc22e'), period: PADS.power.period },
  tea: { r: 0.3, ring: [0.29, 0.025], hover: 0.14, show: 0, beam: [0.27, 1.25], glow: 0.5, color: new THREE.Color('#86f0a0'), period: PADS.tea.period },
};
/**
 * What comes next is drawn like a label on the pad, so that nobody can take it for a weapon in the air:
 *   size    metres from its middle to its end     high    height above an empty pad
 *   aside   [height, how many radii to the right] while something is still waiting to be taken
 *   solid   how clear the lines are, and how much is added over the last `soon` seconds, while it grows by `swell`
 */
const COMING = { size: 0.19, high: 0.27, aside: [0.2, 1.5], solid: [0.5, 0.45], soon: 1.5, swell: 0.6 };
/** With somebody standing on the pad the weapon ducks to their knees, or it would seem to be in their hands. */
const DUCK = { near: 0.3, hover: 0.34, size: 0.62, glow: 0.45 }; // near: metres beyond the edge of the plinth
const LENS = [0.8, 1.7]; // metres from the camera: nearer than the first nothing hangs in the way, beyond the second all of it
const CUP = 0.2; // half the height of a doner
const GOLD = new THREE.Color('#ffd23c');
const WHITE = new THREE.Color('#ffffff');

// ------------------------------------------------------------------------------------------------
// Shapes. Fronts face +z.

const ZINC = '#7f8aa0';
const ZINC_HI = '#dfe6f0';
const IRON = '#3f4559';
const INK = '#15131d';
const SIGN = '#f4f1e8';
const RED = '#d8232a';
const HEART = [[0, -0.5], [0.34, -0.14], [0.5, 0.1], [0.47, 0.32], [0.3, 0.44], [0.12, 0.4], [0, 0.24], [-0.12, 0.4], [-0.3, 0.44], [-0.47, 0.32], [-0.5, 0.1], [-0.34, -0.14]];
const FLAT = [-Math.PI / 2, 0, 0]; // lays a slab on its back

/** Flat shape lying at height y, given as [x, z] seen from above, turned by `a` round the middle. */
function chalk(b, points, y, color, a = 0, glow = 0) {
  const [c, s] = [Math.cos(a), Math.sin(a)];
  const at = ([x, z]) => [x * c + z * s, y, z * c - x * s];
  let area = 0;
  points.forEach(([x, z], i) => {
    const [u, v] = points[(i + 1) % points.length];
    area += x * v - u * z;
  });
  const list = (area > 0 ? [...points].reverse() : points).map(at);
  fan(b, [0, 1, 2].map((k) => list.reduce((sum, p) => sum + p[k], 0) / list.length), list, color, glow);
}

/** A drain cover: cast iron with a chequered tread, a groove for the countdown, and arrows somebody has sprayed on it. */
function sidePlinth(b) {
  b.lathe([[0.36, 0], [0.363, 0.012], [0.348, 0.031], [0.326, 0.036], [0.314, 0.022]], ZINC, { seg: 28, to: ZINC_HI });
  b.disc(0.32, '#1d1a26', { p: [0, 0.022, 0], seg: 28 });
  b.lathe([[0.236, 0.02], [0.236, 0.032], [0.226, 0.038], [0, 0.038]], IRON, { seg: 28, to: '#5b6479', ink: false });
  // The tread: short bars, every other one the other way.
  for (let i = -3; i <= 3; i++) {
    for (let j = -3; j <= 3; j++) {
      const [x, z] = [i * 0.058, j * 0.058];
      if (Math.hypot(x, z) > 0.2) continue;
      b.box(0.044, 0.006, 0.014, '#8b94ab', { p: [x, 0.0395, z], r: [0, (i + j) % 2 ? 0.785 : -0.785, 0], bevel: 0.0025, ink: false });
    }
  }
  for (const s of [1, -1]) b.box(0.03, 0.003, 0.05, INK, { p: [s * 0.195, 0.0395, 0], bevel: 0, ink: false }); // where the lifting key goes
  for (let i = 0; i < 3; i++) {
    const wobble = [0.004, -0.006, 0.003][i];
    chalk(b, [[0, -0.05], [0.058 + wobble, -0.118], [0.022, -0.112], [0.02 + wobble, -0.205], [-0.02, -0.2 + wobble], [-0.022, -0.112], [-0.058, -0.114 + wobble]], 0.0445, i ? '#ff4f9a' : '#38e0b0', (i / 3) * TAU + 0.12, 0.25);
  }
}

/** The lid of a knife bin, such as the council puts up: a red octagon, two crossed blades, a rim nobody can miss. */
function powerPlinth(b) {
  const eight = { seg: 8, flat: true, r: [0, Math.PI / 8, 0] };
  b.lathe([[0.458, 0], [0.462, 0.012], [0.446, 0.026], [0.4, 0.026]], INK, { ...eight, to: '#3a374a' });
  // Hazard stripes round the outside.
  for (let i = 0; i < 24; i++) {
    const on = (a, r) => {
      const side = ((a + TAU / 16) % (TAU / 8)) - TAU / 16;
      const l = (r * Math.cos(Math.PI / 8)) / Math.cos(side); // follows the eight straight sides
      return [Math.sin(a) * l, Math.cos(a) * l];
    };
    const a = (i / 24) * TAU;
    chalk(b, [on(a, 0.45), on(a + TAU / 48, 0.45), on(a + TAU / 48 + 0.05, 0.405), on(a + 0.05, 0.405)], 0.0285, '#ffcf2e', 0, 0.15);
  }
  b.lathe([[0.415, 0.026], [0.413, 0.038], [0.406, 0.043], [0.399, 0.036], [0.399, 0.03]], ZINC_HI, { seg: 28, ink: false });
  b.disc(0.402, '#241019', { p: [0, 0.0305, 0], seg: 28 });
  b.lathe([[0.302, 0.03], [0.3, 0.04], [0.29, 0.045], [0.276, 0.041]], SIGN, { seg: 28, ink: false });
  b.disc(0.28, RED, { p: [0, 0.0405, 0], seg: 28 });
  for (const s of [1, -1]) {
    const y = s > 0 ? 0.0425 : 0.047;
    const flip = (list) => list.map(([x, z]) => [x * s, z]);
    chalk(b, flip([[-0.034, 0.075], [0.044, 0.075], [0.044, -0.13], [0.022, -0.19], [-0.02, -0.232], [-0.034, -0.12]]), y - 0.0008, '#8e141b', s * 0.72);
    chalk(b, flip([[-0.026, 0.07], [0.036, 0.07], [0.036, -0.126], [0.017, -0.18], [-0.018, -0.214], [-0.026, -0.12]]), y, SIGN, s * 0.72);
    chalk(b, flip([[-0.022, 0.082], [0.032, 0.082], [0.036, 0.13], [0.03, 0.212], [-0.02, 0.212], [-0.026, 0.13]]), y, INK, s * 0.72);
  }
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * TAU;
    b.dome(0.016, ZINC_HI, { p: [Math.sin(a) * 0.438, 0.026, Math.cos(a) * 0.438], seg: 7, ink: false });
  }
}

/** A foil tray from the kebab shop, on greaseproof paper. */
function dinnerStand(b) {
  b.lathe([[0.3, 0], [0.303, 0.01], [0.29, 0.026], [0.272, 0.03], [0.268, 0.018]], ZINC, { seg: 24, to: ZINC_HI });
  b.disc(0.272, '#14241c', { p: [0, 0.018, 0], seg: 24 });
  // Red and white squares, cut round.
  const N = 6;
  const S = 0.063;
  const paper = Array.from({ length: 16 }, (_, i) => [Math.cos((i / 16) * TAU) * (i % 2 ? 0.205 : 0.218), Math.sin((i / 16) * TAU) * (i % 2 ? 0.205 : 0.218)]);
  b.slab(paper, 0.006, SIGN, { p: [0, 0.026, 0], r: FLAT, ink: false });
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const [x, z] = [(i - 2.5) * S, (j - 2.5) * S];
    if ((i + j) % 2 === 0 && Math.hypot(x, z) < 0.175) chalk(b, [[x - S / 2, z - S / 2], [x + S / 2, z - S / 2], [x + S / 2, z + S / 2], [x - S / 2, z + S / 2]], 0.0305, RED);
  }
  b.lathe([[0.1, 0.03], [0.118, 0.04], [0.16, 0.108], [0.19, 0.114], [0.192, 0.124], [0.156, 0.122], [0.116, 0.058], [0, 0.056]], '#97a2b6', { seg: 18, flat: true, to: '#f1f5fb' });
  // A few chips, going cold.
  for (const [x, z, turn, up] of [[0.1, 0.05, 0.4, 0.5], [0.075, 0.09, 1.2, 0.35], [-0.1, 0.06, -0.5, 0.45], [-0.085, -0.07, 2.2, 0.4], [0.06, -0.1, 2.7, 0.5]]) b.box(0.024, 0.024, 0.11, '#e8b13c', { p: [x, 0.092, z], r: [up, turn, 0], bevel: 0.004, to: '#ffdf7e' });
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
    bitten([[0.098, 0.3], [0.092, 0.345], [0.06, 0.356], [0, 0.36]], '#6d3418', { to: '#9a5226', ink: false });
    for (const [x, y, z, turn, tilt, c] of [[-0.05, 0.375, 0.02, 0.4, 0.3, '#8f4a22'], [0.0, 0.378, -0.05, 1.5, -0.2, '#b0642f'], [-0.03, 0.385, -0.03, 2.4, 0.2, '#8f4a22'], [0.04, 0.37, -0.045, 0.9, 0.35, '#b0642f'], [0.03, 0.318, 0.045, 0.3, 0.2, '#8f4a22'], [0.055, 0.312, 0.02, 1.8, -0.2, '#b0642f']]) {
      b.box(0.075, 0.018, 0.036, c, { p: [x, y, z], r: [tilt, turn, tilt], bevel: 0.006 });
    }
    for (const [x, y, z, turn] of [[-0.082, 0.372, 0.035, 0], [-0.075, 0.376, -0.05, 1.4], [0.02, 0.378, -0.088, 2.6], [0.09, 0.352, -0.035, 4]]) {
      b.slab([[-0.04, -0.02], [-0.01, -0.032], [0.034, -0.02], [0.044, 0.012], [0.015, 0.03], [-0.012, 0.022], [-0.036, 0.03]], 0.009, '#58b83e', { p: [x, y, z], r: [-0.7, turn, 0.3] });
    }
    for (const [x, y, z] of [[-0.02, 0.392, 0.035], [0.05, 0.384, -0.075], [0.075, 0.314, 0.055]]) b.cyl(0.026, 0.026, 0.012, '#e2352c', { p: [x, y, z], r: [0.5, 0, 0.35], seg: 9, to: '#ff6a52' });
    b.pipe([[-0.07, 0.398, 0.01], [-0.04, 0.408, -0.02], [-0.01, 0.4, 0.012], [0.02, 0.402, -0.03], [0.04, 0.392, -0.05]], 0.009, '#fff8ea', { seg: 10, sides: 5 });
    b.lathe([[0, 0], [0.05, 0.002], [0.072, 0.04], [0.09, 0.105], [0.1, 0.165]], '#97a2b6', { seg: 11, flat: true, to: '#f4f8fd' });
    b.lathe([[0.096, 0.125], [0.111, 0.165], [0.121, 0.235], [0.123, 0.262], [0.117, 0.266], [0.112, 0.24]], SIGN, { seg: 20 });
    b.lathe([[0.1175, 0.208], [0.1215, 0.23], [0.1205, 0.232]], RED, { seg: 20, ink: false });
    b.lathe([[0.1045, 0.142], [0.1125, 0.163], [0.111, 0.166]], RED, { seg: 20, ink: false });
    b.slab([[-0.05, -0.02], [0, -0.034], [0.05, -0.02], [0.03, 0.014], [0, 0.022], [-0.03, 0.014]], 0.006, SIGN, { p: [-0.066, 0.262, 0.094], r: [-0.55, -0.6, 0.15] }); // a corner of the paper folded down
  });
}

/** Flat patch of triangles from a middle point to an outline that runs anticlockwise. */
function fan(b, middle, outline, color, glow = 0) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(outline.flatMap((p, i) => [...middle, ...p, ...outline[(i + 1) % outline.length]]), 3));
  g.computeVertexNormals();
  b.add(g, color, { ink: false, glow });
}

function heart(b) {
  b.slab(HEART.map(([x, y]) => [x * 0.21, y * 0.21]), 0.075, '#e2262e', { bevel: 0.016, glow: 0.35 });
  b.ball(0.02, '#ffd0d2', { p: [-0.055, 0.045, 0.037], s: [1, 1.3, 0.4], seg: 7, ink: false, glow: 1 });
}

/** "This one." */
function arrow(b) {
  b.slab([[-0.045, 0.12], [-0.045, 0.02], [-0.11, 0.02], [0, -0.11], [0.11, 0.02], [0.045, 0.02], [0.045, 0.12]], 0.06, '#ffc21a', { bevel: 0.012, glow: 0.55 });
}

const shapes = new Map();

/** The shape called `name`, or a weapon by its key: {body, hull}, plus `reach` for weapons, from the middle to the end. */
function shape(kit, name) {
  let s = shapes.get(name);
  if (!s) {
    const draw = { side: sidePlinth, power: powerPlinth, tea: dinnerStand, cup: doner, heart, arrow }[name];
    if (draw) {
      const b = new Batch();
      draw(b);
      s = { body: kit.geometry(b), hull: kit.hullGeometry(b) };
    } else {
      const { body, hull, half } = showpiece(kit, name);
      s = { body, hull, reach: Math.max(...half) };
    }
    shapes.set(name, s);
  }
  return s;
}

// ------------------------------------------------------------------------------------------------
// Many shapes in one mesh

/** Joins shapes, each on a bone of its own, into one skinned mesh per skin: [which geometry, material, options]. */
class Rack {
  constructor(scene, bones, skins) {
    this.bones = Array.from({ length: bones }, () => new THREE.Bone());
    const skeleton = new THREE.Skeleton(this.bones, this.bones.map(() => new THREE.Matrix4()));
    this.body = new THREE.BufferGeometry();
    this.hull = new THREE.BufferGeometry();
    this.meshes = skins.map(([part, material, options]) => {
      const mesh = new THREE.SkinnedMesh(this[part], material);
      mesh.bindMode = THREE.DetachedBindMode;
      mesh.bind(skeleton, new THREE.Matrix4());
      mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 500);
      mesh.frustumCulled = false;
      mesh.visible = false;
      scene.add(Object.assign(mesh, options));
      return mesh;
    });
  }

  /** Puts these [shape, bone] pairs on show and clears away everything else. */
  fill(list) {
    pour(this.body, list, 'body');
    pour(this.hull, list, 'hull');
    for (const m of this.meshes) m.visible = list.length > 0;
  }

  place(bone, p, q, s) {
    this.bones[bone].matrixWorld.compose(p, q, SCALE.set(s, s, s));
  }

  dispose(scene) {
    this.body.dispose();
    this.hull.dispose();
    this.meshes[0].skeleton.dispose();
    scene.remove(...this.meshes);
  }
}

/** Makes sure a geometry has room for v vertices and n indices, with some to spare. */
function widen(g, part, v, n) {
  if (g.index && g.index.count >= n && g.attributes.position.count >= v) return;
  g.dispose();
  const room = Math.ceil(v * 1.25);
  const add = (name, array, size, normalized) => g.setAttribute(name, new THREE.BufferAttribute(array, size, normalized));
  add('position', new Float32Array(room * 3), 3);
  add('normal', new Float32Array(room * 3), 3);
  if (part === 'body') {
    add('color', new Float32Array(room * 3), 3);
    add('glow', new Float32Array(room), 1);
  }
  add('skinIndex', new Uint8Array(room * 4), 4);
  add('skinWeight', new Uint8Array(room * 4).map((_, i) => (i % 4 ? 0 : 255)), 4, true);
  g.setIndex(new THREE.BufferAttribute(new (room > 65535 ? Uint32Array : Uint16Array)(Math.ceil(n * 1.25)), 1));
}

function pour(g, list, part) {
  let v = 0;
  let n = 0;
  for (const [s] of list) {
    v += s[part].attributes.position.count;
    n += s[part].index.count;
  }
  widen(g, part, v, n);
  v = n = 0;
  for (const [s, bone] of list) {
    const from = s[part];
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

/** Skins for things that are not there yet. `ghost` holds four numbers for each bone: a colour and how clear it is. */
function ghostSkin(kit, ghost, { lines = false, depth = false }) {
  const m = new THREE.ShaderMaterial({
    transparent: true,
    side: lines ? THREE.BackSide : THREE.FrontSide,
    colorWrite: !depth,
    depthWrite: depth,
    defines: { BONES: ghost.length / 4, ...(lines && { LINES: 1 }) },
    uniforms: { ghost: { value: ghost } },
    vertexShader: `
      #include <common>
      #include <skinning_pars_vertex>
      uniform vec4 ghost[BONES];
      uniform float pixel;
      varying vec4 tint;
      varying vec3 facing;
      void main() {
        #include <beginnormal_vertex>
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        #include <defaultnormal_vertex>
        #include <begin_vertex>
        #include <skinning_vertex>
        #include <project_vertex>
        #ifdef LINES
          mvPosition.xyz -= normalize(transformedNormal) * pixel * max(0.1, -mvPosition.z) * 1.5;
          gl_Position = projectionMatrix * mvPosition;
        #endif
        tint = ghost[int(skinIndex.x)];
        facing = transformedNormal;
      }`,
    fragmentShader: `
      varying vec4 tint;
      varying vec3 facing;
      void main() {
        #ifdef LINES
          gl_FragColor = vec4(mix(tint.rgb, vec3(1.0), 0.45), tint.a);
        #else
          // Hatched, and clearer where a surface turns away: a drawing of the thing and not the thing.
          float turned = 1.0 - abs(normalize(facing).z);
          float hatch = step(0.5, fract((gl_FragCoord.x + gl_FragCoord.y) * 0.125));
          gl_FragColor = vec4(tint.rgb, tint.a * (0.1 + 0.14 * hatch + 0.5 * turned * turned));
        #endif
        #include <colorspace_fragment>
      }`,
  });
  m.uniforms.pixel = kit.pixel;
  return m;
}

// ------------------------------------------------------------------------------------------------
// Light

const FIGURE = { ring: 0, beam: 1, mark: 2, star: 3, pool: 4, steam: 5 };
const MAX_PANELS = 72;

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
      if (what.x < 0.5) { // ring: a groove that fills with light
        float lit = 1.0 - smoothstep(what.y - 0.004, what.y + 0.004, turn);
        float core = band(r, 0.72, 0.92, soft);
        light = core * mix(0.16, 1.0, lit) + lit * 0.45 * exp(-pow((r - 0.82) / 0.13, 2.0));
        cover = core * lit * 0.9;
        color = mix(color, vec3(1.0), core * lit * 0.35);
      } else if (what.x < 1.5) { // beam: brightest at the foot, with a few slow shafts in it
        float up = at.y * 0.5 + 0.5;
        float side = abs(at.x) / (0.72 + 0.28 * up);
        float shaft = 0.8 + 0.2 * step(0.35, fract(at.x * 1.7 + what.y));
        light = (1.0 - smoothstep(0.82, 1.0, side)) * pow(1.0 - up, 1.35) * shaft;
        cover = light * 0.35;
      } else if (what.x < 2.5) { // mark: four chasing arcs, inked so that they show on any floor
        float dash = abs(fract(turn * 4.0 - what.y) - 0.5) * 2.0;
        float far = r * 1.5708; // length of a quarter turn at this radius
        float gap = (dash - 0.7) * 0.5 * far;
        float edge = max(abs(r - 0.82) - 0.1, gap);
        cover = 1.0 - smoothstep(-soft, soft, edge);
        light = cover;
        color = mix(vec3(0.008, 0.007, 0.012), color, 1.0 - smoothstep(-0.055 - soft, -0.055 + soft, edge));
      } else if (what.x < 3.5) { // star: a four-pointed twinkle
        float d = sqrt(abs(at.x)) + sqrt(abs(at.y));
        light = 1.0 - smoothstep(0.85, 1.0, d);
        cover = light * 0.5;
      } else if (what.x < 4.5) { // pool: light lying on the plinth
        light = pow(max(0.0, 1.0 - r), 1.2);
      } else { // steam: two fat curls, inked like everything else
        float up = at.y * 0.5 + 0.5;
        float bend = sin(up * 7.5 - what.y) * 0.17 * (0.35 + up);
        float fat = 0.15 * sin(3.1416 * clamp(up * 0.96 + 0.04, 0.0, 1.0)) + 0.03;
        float d = min(abs(at.x - 0.36 - bend), abs(at.x + 0.36 - bend * 0.85)) - fat;
        float fine = fwidth(d);
        cover = 1.0 - smoothstep(-fine, fine, d - 0.075);
        cover *= smoothstep(0.0, 0.1, up) * (1.0 - smoothstep(0.7, 1.0, up));
        light = cover;
        color = mix(vec3(0.008, 0.007, 0.012), color, 1.0 - smoothstep(-fine, fine, d));
      }
      gl_FragColor = vec4(color, 1.0);
      #include <colorspace_fragment>
      gl_FragColor = vec4(gl_FragColor.rgb * light, cover) * tint.a;
    }`,
});

// ------------------------------------------------------------------------------------------------

const SCALE = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const LEVEL = [0, 0, 0, 1];
const HIDDEN = new THREE.Vector3(0, -900, 0);

const base = new THREE.Vector3(); // of the pad being drawn: its place on the floor,
const lean = new THREE.Quaternion(); // the slope of the floor,
const normal = new THREE.Vector3(); // straight up from it,
const right = new THREE.Vector3(); // to the right and
const away = new THREE.Vector3(); // away along it as the camera sees it
const eye = new THREE.Vector3();
const at = new THREE.Vector3();
const spin = new THREE.Quaternion();
const X = new THREE.Vector3();
const Y = new THREE.Vector3();
const across = new THREE.Vector3(); // the camera's own right and up, for things that always face it
const above = new THREE.Vector3();

const mix = (a, b, k) => a + (b - a) * k;

/** Springs past its full size and settles: k runs from 0 to 1. */
const pop = (k) => (k >= 1 ? 1 : 1 - (1 - k) ** 3 + 0.28 * Math.sin(k * Math.PI));

export class Pads {
  constructor({ kit, scene }) {
    Object.assign(this, { kit, scene });
    this.solids = this.ghosts = null;
    this.slots = [];
    this.lights = new Lights(scene);
    this.mark = { on: 0, id: null, look: 0, gap: 0, p: new THREE.Vector3(), q: new THREE.Quaternion(), r: 0.5, top: 0.6 };
    // Made now, while something is loading anyway, and not in the middle of a fight.
    for (const name of ['side', 'power', 'tea', 'cup', 'heart', 'arrow', ...WEAPON_LIST.slice(1).map((w) => w.key)]) shape(kit, name);
  }

  update(view, camera) {
    this.#settle(view);
    across.set(1, 0, 0).applyQuaternion(camera.quaternion);
    above.set(0, 1, 0).applyQuaternion(camera.quaternion);
    let changed = false;
    for (const s of this.slots) if (this.#news(s, view)) changed = true;
    if (changed) this.#restock();
    for (const s of this.slots) {
      if (!s.used) continue;
      this.#stand(s, camera);
      if (s.kind === KINDS.tea) this.#tea(s, view);
      else this.#weapon(s, view);
    }
    this.#point(view, camera);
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
      return { i, tea: i - pads.length, kind, src, now: -2, next: -2, since: 9, high: 0, duck: 0, used: false, ...footing(view.ground, src.p, kind.r) };
    });
    if (this.solids?.bones.length !== n * 3 + 1) this.#build(n);
  }

  /** Bones: plinth, offer and heart of slot i are i * 3, + 1 and + 2, and the arrow is last. Ghosts use the same numbers. */
  #build(n) {
    const { kit, scene } = this;
    this.solids?.dispose(scene);
    this.ghosts?.dispose(scene);
    this.ghost = new Float32Array((n * 3 + 1) * 4);
    this.solids = new Rack(scene, n * 3 + 1, [
      ['body', kit.toon({ rim: 0.5 }), { castShadow: true, receiveShadow: true, name: 'pads' }],
      ['hull', kit.ink(0.011), { name: 'pads-ink' }],
    ]);
    this.ghosts = new Rack(scene, n * 3 + 1, [
      ['body', ghostSkin(kit, this.ghost, { depth: true }), { renderOrder: 3, name: 'ghost-depth' }],
      ['body', ghostSkin(kit, this.ghost, {}), { renderOrder: 4, name: 'ghost' }],
      ['hull', ghostSkin(kit, this.ghost, { lines: true }), { renderOrder: 5, name: 'ghost-lines' }],
    ]);
  }

  /** Notices deliveries and thefts. `now` and `next` are weapon numbers, -1 for nothing; for food, 1 for a doner. */
  #news(s, view) {
    const src = s.tea < 0 ? view.pads[s.i] : view.tea[s.tea];
    s.src = src;
    const now = s.tea < 0 ? src.w : src.on ? 1 : -1;
    const next = s.tea < 0 ? src.next : src.on ? -1 : 1;
    s.since += view.dt;
    if (now === s.now && next === s.next) return false;
    if (now !== s.now && now >= 0 && s.now !== -2) s.since = 0; // no fanfare for what lay there from the start
    if (s.now === -2) {
      s.high = now >= 0 ? 1 : 0;
      s.duck = s.tea < 0 && this.#crowded(s, view.fighters) ? 1 : 0;
    }
    s.now = now;
    s.next = next;
    s.used = now >= 0 || next >= 0;
    return true;
  }

  #restock() {
    const { kit } = this;
    const solid = [[shape(kit, 'arrow'), this.slots.length * 3]];
    const ghost = [];
    for (const s of this.slots) {
      if (!s.used) continue;
      const k = s.i * 3;
      const isTea = s.kind === KINDS.tea;
      solid.push([shape(kit, isTea ? 'tea' : s.src.set), k]);
      if (isTea && s.now > 0) solid.push([shape(kit, 'cup'), k + 1], [shape(kit, 'heart'), k + 2]);
      else if (isTea) ghost.push([shape(kit, 'cup'), k + 1]);
      else {
        if (s.now > 0) solid.push([shape(kit, WEAPON_LIST[s.now].key), k + 1]);
        if (s.next > 0) ghost.push([shape(kit, WEAPON_LIST[s.next].key), k + 1]);
      }
    }
    this.solids.fill(solid);
    this.ghosts.fill(ghost);
  }

  /** Works out where a pad is this frame and how it lies to the camera, and puts its plinth there. */
  #stand(s, camera) {
    const { p } = s.src;
    base.set(p[0], p[1], p[2]);
    lean.set(s.q[0], s.q[1], s.q[2], s.q[3]);
    normal.copy(UP).applyQuaternion(lean);
    eye.copy(camera.position).sub(base).applyQuaternion(spin.copy(lean).invert());
    s.yaw = Math.atan2(eye.x, eye.z);
    s.clear = smooth(clamp((Math.hypot(eye.x, eye.z) - LENS[0]) / (LENS[1] - LENS[0]), 0, 1));
    right.set(Math.cos(s.yaw), 0, -Math.sin(s.yaw)).applyQuaternion(lean);
    away.set(-Math.sin(s.yaw), 0, -Math.cos(s.yaw)).applyQuaternion(lean);
    this.solids.place(s.i * 3, base, lean, s.fit);
  }

  /** Something hanging `h` above the pad being drawn, turned by `yaw`. */
  #hang(rack, bone, h, yaw, scale) {
    at.copy(base).addScaledVector(normal, h);
    rack.place(bone, at, spin.setFromAxisAngle(UP, yaw).premultiply(lean), scale);
  }

  #weapon(s, view) {
    const { kind, i } = s;
    const t = view.time + i * 1.7;
    const waiting = s.now > 0;
    s.high += ((waiting ? 1 : 0) - s.high) * Math.min(1, view.dt * 9);
    // It turns, but lingers side on to the camera, which is how one tells an axe from a pike.
    const turn = t * 1.15 - 0.42 * Math.sin(t * 2.3);
    s.duck += ((this.#crowded(s, view.fighters) ? 1 : 0) - s.duck) * Math.min(1, view.dt * 10);
    if (waiting) {
      const size = Math.min(1.75, kind.show / shape(this.kit, WEAPON_LIST[s.now].key).reach) * mix(1, DUCK.size, s.duck) * s.clear;
      this.#hang(this.solids, i * 3 + 1, mix(kind.hover, DUCK.hover, s.duck) + Math.sin(t * 2.2) * 0.035, s.yaw + turn, size * pop(s.since / 0.4));
      this.#shine(s, view.time);
    }
    if (s.next > 0) this.#coming(s, i * 3 + 1, shape(this.kit, WEAPON_LIST[s.next].key).reach);
    this.#countdown(s);
  }

  #crowded(s, fighters) {
    const { p } = s.src;
    const k = PART.PELVIS * 3;
    const near = s.kind.r + DUCK.near;
    for (const { pos, alive } of fighters) {
      const x = pos[k] - p[0];
      const y = pos[k + 1] - p[1];
      const z = pos[k + 2] - p[2];
      if (alive && x * x + z * z < near * near && y > 0 && y < 1.6) return true;
    }
    return false;
  }

  /** The drawing of what comes next, `half` metres from its middle to its end when life-size. */
  #coming(s, bone, half) {
    const { kind, high } = s;
    const soon = s.now > 0 ? 0 : 1 - smooth(clamp(s.src.in / COMING.soon, 0, 1));
    at.copy(base).addScaledVector(normal, COMING.high + (COMING.aside[0] - COMING.high) * high).addScaledVector(right, COMING.aside[1] * kind.r * high);
    this.ghosts.place(bone, at, spin.setFromAxisAngle(UP, s.yaw).premultiply(lean), (COMING.size / half) * (1 - 0.3 * high + COMING.swell * soon));
    kind.color.toArray(this.ghost, bone * 4);
    this.ghost[bone * 4 + 3] = COMING.solid[0] + COMING.solid[1] * soon;
  }

  #tea(s, view) {
    const { kind, i } = s;
    const t = view.time + i * 1.7;
    if (s.now > 0) {
      const size = 1.15 * pop(s.since / 0.4) * s.clear;
      // It sways, but the bite stays in sight.
      this.#hang(this.solids, i * 3 + 1, kind.hover, s.yaw + Math.sin(t * 0.9) * 0.3, size);
      this.#hang(this.solids, i * 3 + 2, 1.06 + Math.sin(t * 2.4) * 0.04, s.yaw + Math.sin(t * 1.3) * 0.55, size * (1 + 0.09 * Math.max(0, Math.sin(t * 5)) ** 3));
      this.#shine(s, view.time);
      at.copy(base).addScaledVector(normal, 0.76);
      this.lights.add(FIGURE.steam, t * 3.2, WHITE, 0.92 * s.clear, at, X.copy(right).multiplyScalar(0.14), Y.copy(normal).multiplyScalar(0.21));
    } else this.#coming(s, i * 3 + 1, CUP);
    this.#countdown(s);
  }

  /** The light that says "come and get it". Rarer things shine taller, and throw off sparks. */
  #shine(s, time) {
    const { kind } = s;
    const [w, h] = kind.beam;
    at.copy(base).addScaledVector(normal, h / 2 + 0.03);
    this.lights.add(FIGURE.beam, time * 0.12 + s.i * 0.4, kind.color, kind.glow * mix(1, DUCK.glow, s.duck) * s.clear, at, X.copy(right).multiplyScalar(w), Y.copy(normal).multiplyScalar(h / 2));
    at.copy(base).addScaledVector(normal, 0.05 * s.fit);
    this.lights.add(FIGURE.pool, 0, kind.color, 0.75, at, X.copy(right).multiplyScalar(kind.r * s.fit), Y.copy(away).multiplyScalar(kind.r * s.fit));
    if (kind !== KINDS.power) return;
    for (let k = 0; k < 5; k++) {
      const life = time * 0.42 + k / 5;
      const u = life - Math.floor(life);
      const a = Math.floor(life) * 2.4 + k * 1.9; // a different spot each time round
      at.copy(base).addScaledVector(normal, 0.15 + u * 1.7).addScaledVector(right, Math.sin(a) * w * 0.8).addScaledVector(away, Math.cos(a) * w * 0.5);
      const size = 0.085 * Math.sin(u * Math.PI);
      this.lights.add(FIGURE.star, 0, GOLD, 1, at, X.copy(across).multiplyScalar(size), Y.copy(above).multiplyScalar(size * 1.35));
    }
  }

  #countdown(s) {
    if (s.next < 0) return;
    const { kind } = s;
    const left = s.src.in;
    const [size, y] = kind.ring;
    // The last three seconds are counted out loud.
    const beat = left < 3 ? 0.35 * (1 - (left % 1)) ** 2 : 0;
    at.copy(base).addScaledVector(normal, y * s.fit);
    this.lights.add(FIGURE.ring, clamp(1 - left / kind.period, 0.004, 1), kind.color, 0.95 + beat, at, X.copy(right).multiplyScalar(size * s.fit), Y.copy(away).multiplyScalar(size * s.fit));
  }

  /** Marks whatever Grab would take: a chasing ring on the floor and an arrow above it. */
  #point(view, camera) {
    const m = this.mark;
    const target = this.#within(view);
    m.on = clamp(m.on + (target ? view.dt : -view.dt) / 0.12, 0, 1);
    const arrowBone = this.slots.length * 3;
    if (!this.solids) return;
    if (!m.on) {
      this.solids.place(arrowBone, HIDDEN, spin.identity(), 1);
      return;
    }
    normal.copy(UP).applyQuaternion(m.q);
    eye.copy(camera.position).sub(m.p).applyQuaternion(spin.copy(m.q).invert());
    const yaw = Math.atan2(eye.x, eye.z);
    right.set(Math.cos(yaw), 0, -Math.sin(yaw)).applyQuaternion(m.q);
    away.set(-Math.sin(yaw), 0, -Math.cos(yaw)).applyQuaternion(m.q);
    const r = m.r * (0.6 + 0.4 * smooth(m.on)) * (1 + 0.03 * Math.sin(view.time * 7));
    at.copy(m.p).addScaledVector(normal, 0.014);
    this.lights.add(FIGURE.mark, view.time * 0.9, GOLD, m.on, at, X.copy(right).multiplyScalar(r), Y.copy(away).multiplyScalar(r));
    at.copy(m.p).addScaledVector(normal, m.top + 0.05 * Math.abs(Math.sin(view.time * 5)));
    this.solids.place(arrowBone, at, spin.setFromAxisAngle(UP, yaw + Math.sin(view.time * 2.5) * 0.5).premultiply(m.q), smooth(m.on));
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
      m.top = m.gap + 0.52;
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
    m.r = best.kind.r * best.fit * 1.42;
    m.top = mix(best.kind.hover + best.kind.show, DUCK.hover + best.kind.show * DUCK.size, best.duck) + 0.16;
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
