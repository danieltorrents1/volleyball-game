// Draws the people of Camlock whom nobody plays: passers-by, keepers, whoever watches at the Cage. Where they are and how they stand is worked out in
// shared/crowd.js; here they only get a body. All of them together are one mesh with one picture: a street full of people costs one draw call, and
// one more where the machine can afford real shadows. Soft dark spots under everybody are another.
//
// How: everybody's look comes from people/load.js like that of a fighter. The vertices of all of them are copied one after the other into one list, their
// pictures side by side into one sheet, and every bone of everybody has a place of its own in one table. Whoever is out of sight is left out of the list of
// corners. On Roblox they are models like the fighters (tools/roblox/place/body.luau), and Roblox sorts out what is cheap by itself.
import { HOUSE } from '../../shared/trade.js';
import { KEEPERS, PASSERS, REFEREE, inCage, moves, newFolk, poses } from '../../shared/crowd.js';
import { gathers, hears, newShow, referees, thrills, watches } from '../../shared/onlookers.js';
import { FOX_BONES, foxPose, lives, newFox } from '../../shared/fox.js';
import { SKELETON } from '../../shared/skeleton.js';
import { dyes, hold, letGo, loadLook, outfitFor, REACH, LEVELS } from '../render/people/load.js';
import { foxMesh } from '../render/fox.js';
import { HALVES } from '../render/people/halves.js';
import { Rig, hide, rigged } from '../render/people/rig.js';
import { SKIN_MID, TONES } from '../render/people/tones.js';
import { THREE } from '../render/kit.js';
import { lerp } from '../../shared/constants.js';

/**
 * How many of them there are, by quality. passers: out of PASSERS; most, corners: so many people and triangles in one picture, the nearest first; finest: the
 * finest size that is kept at all; near: metres up to which each size is used; far: nobody is drawn beyond; shade: metres within which they throw a real shadow.
 */
const LEVEL = {
  ultra: { passers: 24, most: 30, triangles: 38000, finest: 0, near: [4.5, 8], far: 45, shade: 11 },
  high: { passers: 24, most: 26, triangles: 32000, finest: 0, near: [3.6, 8], far: 45, shade: 9 },
  medium: { passers: 12, most: 15, triangles: 17500, finest: 1, near: [0, 7], far: 42, shade: 0 },
  low: { passers: 5, most: 9, triangles: 7500, finest: 1, near: [0, 3.2], far: 34, shade: 0 },
};
const N = SKELETON.length;
/** Behind their bones: what is in the right hand: a phone, or whatever they always carry there; and the bag in the left. */
const [PHONE, OTHER, BAG] = [N, N + 1, N + 2];
const BONES = N + 3;
const HAND = { right: SKELETON.findIndex((b) => b.name === 'RightHand'), left: SKELETON.findIndex((b) => b.name === 'LeftHand') };

/** The rest pose turned inside out, as in people.js. */
const INVERSE = new Float64Array(N * 12);
SKELETON.forEach(({ rest: p, q: [x, y, z, w] }, i) => {
  const r = [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)];
  for (let a = 0; a < 3; a++) {
    for (let b = 0; b < 3; b++) INVERSE[i * 12 + a * 3 + b] = r[b * 3 + a];
    INVERSE[i * 12 + 9 + a] = -(r[a] * p[0] + r[3 + a] * p[1] + r[6 + a] * p[2]);
  }
});

const DYE = 'attribute vec4 dye;\nattribute vec4 tone;\nvarying vec4 vDye;\nvarying vec3 vTone;\n#include <common>';
const HEAD = 'uniform sampler2D whose;\nvarying vec4 vDye;\nvarying vec3 vTone;\n#include <common>';
// The same as in people/material.js, only that skin and cloth are told by the corners, because everybody is in one mesh.
const PAINT = `
vec3 mine = texture2D(whose, vMapUv).rgb;
diffuseColor.rgb = mix(mix(diffuseColor.rgb, diffuseColor.rgb * vTone, mine.g), diffuseColor.rgb * vDye.rgb, mine.r);
#include <color_fragment>`;

function material(kit, color, mask) {
  const m = kit.surface({ mat: 'plain', map: color, skin: true, colours: false, own: true, use: 'bones' });
  const lesson = m.onBeforeCompile;
  const key = m.customProgramCacheKey();
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', DYE).replace('#include <begin_vertex>', '#include <begin_vertex>\nvDye = vec4(pow(dye.rgb, vec3(2.2)), dye.a);\nvTone = tone.rgb * 2.0;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', HEAD).replace('#include <color_fragment>', PAINT);
    lesson(s);
    s.fragmentShader = s.fragmentShader
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mine.b;')
      .replace('vec3(0.10, 0.022, 0.012) * edge', 'vec3(0.10, 0.022, 0.012) * edge * mine.g')
      // What shines by itself: the screen of a phone.
      .replace('#include <opaque_fragment>', 'outgoingLight += vDye.rgb * vDye.a * 1.6;\n#include <opaque_fragment>');
    s.uniforms.whose = { value: mask };
  };
  m.customProgramCacheKey = () => `${key},crowd`;
  return m;
}

// ------------------------------------------------------------------------------------------------
// What they hold, in the space of the hand: fingers along -y, the thumb along +z, the palm of the right hand looks along +x

/** Collects corners { p, n, uv: in the sheet, c: colour, glow }. */
class Things {
  constructor(sheet) { this.sheet = sheet; this.list = []; this.corners = []; }

  /** Four corners against the clock, all in one colour, or with a picture out of the sheet [u0, v0, u1, v1]. */
  quad(a, b, c, d, color, glow = 0, cell = null) {
    const n = new THREE.Vector3().subVectors(new THREE.Vector3(...b), new THREE.Vector3(...a)).cross(new THREE.Vector3().subVectors(new THREE.Vector3(...d), new THREE.Vector3(...a))).normalize().toArray();
    const at = this.list.length;
    const [u0, v0, u1, v1] = cell || [...this.sheet.white, ...this.sheet.white];
    const uv = [[u0, v1], [u1, v1], [u1, v0], [u0, v0]];
    [a, b, c, d].forEach((p, i) => this.list.push({ p, n, uv: uv[i], c: color, glow }));
    this.corners.push(at, at + 1, at + 2, at, at + 2, at + 3);
  }

  /** A round plate, its middle at m, seen from where `way` = 1 or -1 along y points, with a picture on it. */
  plate(m, r, way, cell, n = 16) {
    const at = this.list.length;
    const [u0, v0, u1, v1] = cell;
    const put = (x, z) => this.list.push({ p: [m[0] + x * r * -way, m[1], m[2] + z * r], n: [0, way, 0], uv: [lerp(u0, u1, 0.5 + x * 0.495), lerp(v1, v0, 0.5 + z * 0.495)], c: '#ffffff', glow: 0 });
    put(0, 0);
    for (let i = 0; i < n; i++) put(Math.cos((i / n) * Math.PI * 2), Math.sin((i / n) * Math.PI * 2));
    for (let i = 0; i < n; i++) this.corners.push(at, at + 1 + i, at + 1 + ((i + 1) % n));
  }

  /** A box from corner a to corner b. faces: another colour, and how much it glows, for one of its sides: '+x', '-y', ... */
  box(a, b, color, faces = {}) {
    const [x0, y0, z0] = a;
    const [x1, y1, z1] = b;
    const side = (key, ...q) => this.quad(...q, ...(faces[key] || [color]));
    side('+x', [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]);
    side('-x', [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]);
    side('+y', [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]);
    side('-y', [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]);
    side('+z', [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]);
    side('-z', [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]);
  }

  /** A pipe along z round (x, y): [z, radius] one after the other. */
  pipe(x, y, rings, color, n = 6) {
    for (let k = 1; k < rings.length; k++) {
      const [z0, r0] = rings[k - 1];
      const [z1, r1] = rings[k];
      for (let i = 0; i < n; i++) {
        const [a, b] = [(i / n) * Math.PI * 2, ((i + 1) / n) * Math.PI * 2];
        this.quad([x + Math.cos(a) * r0, y + Math.sin(a) * r0, z0], [x + Math.cos(b) * r0, y + Math.sin(b) * r0, z0], [x + Math.cos(b) * r1, y + Math.sin(b) * r1, z1], [x + Math.cos(a) * r1, y + Math.sin(a) * r1, z1], color);
      }
    }
  }
}

const MAKES = {
  phone(t) {
    // The screen looks at whoever holds it; the little light on the back is on while they film.
    t.box([0.036, -0.215, -0.047], [0.05, -0.03, 0.05], '#15161c', { '+x': ['#a9c8ff', 0.6] });
    t.box([0.031, -0.203, 0.018], [0.036, -0.18, 0.041], '#ffffff', { '-x': ['#ffffff', 1] });
  },
  cup(t) {
    t.pipe(0.055, -0.078, [[-0.055, 0], [-0.055, 0.031], [0.05, 0.041], [0.058, 0.042], [0.062, 0.03], [0.062, 0]], '#efe6d6', 8);
    t.pipe(0.055, -0.078, [[-0.022, 0.0365], [0.022, 0.0405]], '#b5653a', 8);
  },
  bag(t) {
    // Its handles are in the fist, and below it hangs whatever one buys at half past ten in the evening.
    for (const z of [-0.075, 0.075]) t.box([-0.05, -0.2, z - 0.012], [-0.044, -0.07, z + 0.012], '#d8d2c4');
    t.box([-0.105, -0.46, -0.13], [0.012, -0.2, 0.13], '#e3ddcf', { '-x': ['#d7603c', 0], '-y': ['#b9b2a2', 0] });
  },
  sign(t, sheet) {
    const [x, y] = [0.05, -0.078];
    t.pipe(x, y, [[-1.12, 0], [-1.12, 0.017], [0.5, 0.017]], '#22242c', 6);
    t.pipe(x, y, [[0.5, 0.017], [0.62, 0.017]], '#f2f0e6', 6);
    const r = 0.235;
    const z = 0.62 + r - 0.03;
    t.plate([x, y - 0.021, z], r, -1, sheet.stop);
    t.plate([x, y + 0.021, z], r, 1, sheet.stop);
  },
};

/** The face of the sign: round, as it is held up outside every school in the country. */
function paintStop(c, s) {
  c.save();
  c.fillStyle = '#e9d21b';
  c.fillRect(0, 0, s, s);
  c.translate(s / 2, s / 2);
  c.fillStyle = '#14151a';
  c.fillRect(-s * 0.5, s * 0.03, s, s * 0.09);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = `700 ${s * 0.32}px Cabin, sans-serif`;
  c.fillText('STOP', 0, -s * 0.15, s * 0.78);
  c.font = `700 ${s * 0.145}px Cabin, sans-serif`;
  c.fillText('CHILDREN', 0, s * 0.235, s * 0.72);
  c.lineWidth = s * 0.05;
  c.strokeStyle = '#14151a';
  c.beginPath();
  c.arc(0, 0, s * 0.475, 0, 7);
  c.stroke();
  c.restore();
}

// ------------------------------------------------------------------------------------------------

const FIRST = 900; // nobody who is played has a number that high
const SOFA = HOUSE.findIndex((h) => h.key === 'sofa');
const HITS = { hurts: 9, hard: 17 }; // from how much damage on the onlookers at the Cage go "ohh", and jump

const MOST_SPOTS = 32;
/** Soft dark spots on the ground, one draw call for everybody. */
class Spots {
  constructor() {
    const n = 12;
    const pos = [0, 0, 0];
    const col = [0, 0, 0, 1];
    const idx = [];
    for (const [r, a] of [[0.4, 0.7], [1, 0]]) for (let i = 0; i < n; i++) { pos.push(Math.cos((i / n) * 6.2832) * r, 0, Math.sin((i / n) * 6.2832) * r); col.push(0, 0, 0, a); }
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; idx.push(0, 1 + j, 1 + i, 1 + i, 1 + j, 1 + n + i, 1 + j, 1 + n + j, 1 + n + i); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
    g.setIndex(idx);
    this.mesh = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), MOST_SPOTS);
    this.mesh.name = 'crowd-spots';
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
    this.array = this.mesh.instanceMatrix.array;
  }

  begin() { this.mesh.count = 0; }

  put(x, y, z, r) {
    const n = this.mesh.count;
    if (n >= MOST_SPOTS) return;
    const o = n * 16;
    this.array.fill(0, o, o + 16);
    this.array[o] = this.array[o + 10] = r;
    this.array[o + 5] = this.array[o + 15] = 1;
    this.array[o + 12] = x;
    this.array[o + 13] = y + 0.012;
    this.array[o + 14] = z;
    this.mesh.count = n + 1;
  }

  end() {
    this.mesh.visible = this.mesh.count > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.dispose();
  }
}

const OUT = new Float64Array(N * 12);
const PAWS = FOX_BONES.length;
const ZERO = [0, 0, 0];

/** The matrix that takes the resting body to where a bone is: as in people.js. */
function move(m, o, a, c) {
  for (let r = 0; r < 3; r++) {
    const x = OUT[a + r * 3];
    const y = OUT[a + r * 3 + 1];
    const z = OUT[a + r * 3 + 2];
    m[o + r] = (x * INVERSE[c] + y * INVERSE[c + 3] + z * INVERSE[c + 6]) * REACH;
    m[o + 4 + r] = (x * INVERSE[c + 1] + y * INVERSE[c + 4] + z * INVERSE[c + 7]) * REACH;
    m[o + 8 + r] = (x * INVERSE[c + 2] + y * INVERSE[c + 5] + z * INVERSE[c + 8]) * REACH;
    m[o + 12 + r] = x * INVERSE[c + 9] + y * INVERSE[c + 10] + z * INVERSE[c + 11] + OUT[a + 9 + r];
  }
  m[o + 15] = 1;
}
/** What is in a hand goes with it as it is. */
function carry(m, o, a) {
  for (let r = 0; r < 3; r++) {
    for (let k = 0; k < 3; k++) m[o + k * 4 + r] = OUT[a + r * 3 + k] * REACH;
    m[o + 12 + r] = OUT[a + 9 + r];
  }
  m[o + 15] = 1;
}

export class Crowd {
  /** ground: of the map, see Ground in shared/maps.js. */
  constructor(kit, { quality = 'high', ground }) {
    this.kit = kit;
    this.level = LEVEL[quality] || LEVEL.high;
    this.small = quality === 'low';
    this.group = new THREE.Group();
    this.group.name = 'crowd';
    this.folk = [
      ...PASSERS.slice(0, this.level.passers).map((who, n) => newFolk(who, n, FIRST + n)),
      ...KEEPERS.map((who, i) => newFolk(who, -1, FIRST + 40 + i)),
      newFolk(REFEREE, -1, FIRST + 39),
    ];
    this.show = newShow(); // what goes on at the Cage
    this.cage = null;
    this.sight = { watch: false, act: '', x: 0, z: 0, h: 0, yaw: 0 };
    this.clock = 0;
    this.eye = [0, 0];
    this.foxChanged = false;
    this.floor = (x, z) => ground.floor(x, z, 2.2)?.y ?? 0;
    this.free = (x, z) => ground.clear([x, 1.1, z], [x + 0.01, 0.55, z]) && [[0.24, 0], [-0.24, 0], [0, 0.24], [0, -0.24]].every(([dx, dz]) => ground.clear([x, 0.8, z], [x + dx, 0.8, z + dz]));
    this.others = []; // whoever is played
    this.mates = []; // they, and all the folk: whoever has left the timetable has to mind everybody
    this.slots = this.folk.map((o, i) => ({ o, i, level: -1, down: [true, true], seen: false, show: false, d: 0, me: { id: o.id, x: 0, z: 0, h: 0, vx: 0, vz: 0, armed: false, name: false } }));
    this.order = [...this.slots];
    this.spots = new Spots();
    this.group.add(this.spots.mesh);
    this.fox = newFox();
    this.whose = -1; // the number of whoever it runs after
    this.foxSeen = false;
    this.under = (x, z, y) => ground.floor(x, z, y)?.y ?? 0;
    this.gap = (x, z) => ground.clear([x, 0.55, z], [x + 0.12, 0.3, z]) && ground.clear([x, 0.55, z], [x - 0.12, 0.3, z]);
    this.line = (x, z, tx, tz) => { const [a, b] = [this.under(x, z, 3), this.under(tx, tz, 3)]; return Math.abs(a - b) < 0.8 && ground.clear([x, a + 0.35, z], [tx, b + 0.35, tz]); };
    this.frustum = new THREE.Frustum();
    this.matrix = new THREE.Matrix4();
    this.ball = new THREE.Sphere(new THREE.Vector3(), 1.35);
    this.view = null;
    this.mesh = null;
    this.names = new Set(); // ids of those whom the street has given a name
    this.told = { x: 0, z: 0, n: 0, at: 0, show: this.show, shut: false, fox: this.fox, steps: [] }; // for whoever listens, see audio/district.js
    this.clean = new Map(); // player id -> how clean their trainers are, as shared/word.js counts it
    this.gone = false;
    /** Resolves when everybody has something to wear. */
    this.ready = this.#dress().catch((e) => console.warn('The passers-by have stayed at home:', e.message));
  }

  // ---------------------------------------------------------------- one mesh out of all of them

  async #dress() {
    const looks = [];
    for (const { o } of this.slots) {
      looks.push(hold(await loadLook({ hat: o.who.hat, wear: o.who.wear }, true)));
      if (this.gone) break;
    }
    if (!this.gone) this.#sew(looks);
    for (const l of looks) letGo(l);
  }

  #sew(looks) {
    const k = this.small ? 0.5 : 1;
    // The sheet: columns of pictures, each person's once, whoever dresses like somebody else shares theirs.
    const cells = new Map();
    const wide = Math.min(looks.length, 8) * 256;
    const high = Array.from({ length: wide / 256 }, () => 0);
    for (const l of [...new Set(looks)].sort((a, b) => b.color.image.height - a.color.image.height)) {
      const c = high.indexOf(Math.min(...high));
      cells.set(l, [c * 256, high[c]]);
      high[c] += l.color.image.height;
    }
    const last = high.indexOf(Math.min(...high)); // Pat's sign, and a white spot for whatever has only a colour
    const stop = [last * 256, high[last]];
    high[last] += 144;
    const tall = Math.ceil(Math.max(...high) / 64) * 64;
    const canvas = (what) => {
      const c = document.createElement('canvas');
      c.width = wide * k;
      c.height = tall * k;
      const g = c.getContext('2d', { alpha: false });
      g.scale(k, k);
      for (const [l, [x, y]] of cells) g.drawImage(l[what].image, x, y);
      g.fillStyle = what === 'color' ? '#ffffff' : 'rgb(255,0,150)';
      g.fillRect(stop[0] + 144, stop[1], 112, 144);
      if (what === 'color') { g.translate(stop[0], stop[1]); paintStop(g, 144); } else { g.fillStyle = 'rgb(0,0,120)'; g.fillRect(stop[0], stop[1], 144, 144); }
      const t = new THREE.CanvasTexture(c);
      t.flipY = false;
      t.anisotropy = this.small ? 1 : 4;
      if (what === 'color') t.colorSpace = THREE.SRGBColorSpace;
      return t;
    };
    const sheet = { white: [(stop[0] + 200) / wide, (stop[1] + 72) / tall], stop: [stop[0] / wide, stop[1] / tall, (stop[0] + 144) / wide, (stop[1] + 144) / tall] };

    // Which vertices each of them needs, and what is in their hands.
    const { finest } = this.level;
    const plans = looks.map((l, i) => {
      const { o } = this.slots[i];
      const from = l.ranges[finest].start;
      const to = l.ranges[LEVELS - 1].start + l.ranges[LEVELS - 1].count;
      const moved = new Int32Array(l.attributes.position.count).fill(-1);
      const kept = [];
      for (let c = from; c < to; c++) { const v = l.index.array[c]; if (moved[v] < 0) { moved[v] = kept.length; kept.push(v); } }
      const things = new Things(sheet);
      const parts = [];
      const make = (what, bone) => { const at = things.list.length; MAKES[what](things, sheet); for (let v = at; v < things.list.length; v++) things.list[v].bone = bone; parts.push(what); };
      if (o.who.holds !== 'sign' && o.n >= 0) make('phone', PHONE);
      if (o.who.holds === 'cup' || o.who.holds === 'sign') make(o.who.holds, OTHER);
      if (o.who.holds === 'bag') make('bag', BAG);
      return { l, moved, kept, things };
    });
    const paws = foxMesh();
    const count = plans.reduce((n, p) => n + p.kept.length + p.things.list.length, 0) + paws.points.length;
    const position = new Int16Array(count * 4);
    const normal = new Int8Array(count * 4);
    const uv = new Uint16Array(count * 2);
    const joints = new Uint16Array(count * 4);
    const weights = new Uint8Array(count * 4);
    const dye = new Uint8Array(count * 4);
    const tone = new Uint8Array(count * 4);
    const colour = new THREE.Color();
    let at = 0;
    plans.forEach(({ l, moved, kept, things }, i) => {
      const slot = this.slots[i];
      const { who } = slot.o;
      const a = l.attributes;
      const [cx, cy] = cells.get(l);
      const [iw, ih] = [l.color.image.width, l.color.image.height];
      const cloth = dyes(l, { color: who.color, hat: who.hat, skin: who.skin, team: -1 }, outfitFor(who)).array;
      const skin = (TONES[who.skin] || TONES[0]).map((v) => Math.min(255, (v / SKIN_MID / 2) * 255));
      const base = i * BONES;
      const start = at;
      for (const v of kept) {
        for (let c = 0; c < 4; c++) {
          position[at * 4 + c] = a.position.array[v * 4 + c];
          normal[at * 4 + c] = a.normal.array[v * 4 + c];
          const j = a.skinIndex.array[v * 4 + c];
          joints[at * 4 + c] = base + (j >= N ? HALVES[j - N] : j);
          weights[at * 4 + c] = a.skinWeight.array[v * 4 + c];
        }
        uv[at * 2] = ((cx + (a.uv.array[v * 2] / 65535) * iw) / wide) * 65535 + 0.5;
        uv[at * 2 + 1] = ((cy + (a.uv.array[v * 2 + 1] / 65535) * ih) / tall) * 65535 + 0.5;
        for (let c = 0; c < 3; c++) { dye[at * 4 + c] = cloth[v * 4 + c]; tone[at * 4 + c] = skin[c]; }
        at++;
      }
      const hands = at;
      for (const t of things.list) {
        for (let c = 0; c < 3; c++) { position[at * 4 + c] = (t.p[c] / REACH) * 32767; normal[at * 4 + c] = t.n[c] * 127; }
        uv[at * 2] = t.uv[0] * 65535;
        uv[at * 2 + 1] = t.uv[1] * 65535;
        joints[at * 4] = base + t.bone;
        weights[at * 4] = 255;
        const hex = colour.set(t.c).getHex();
        dye[at * 4] = hex >> 16; dye[at * 4 + 1] = (hex >> 8) & 255; dye[at * 4 + 2] = hex & 255; dye[at * 4 + 3] = t.glow * 255;
        at++;
      }
      const inHand = things.corners.map((v) => v + hands);
      slot.sizes = l.ranges.map((r, n) => {
        if (n < finest) return null;
        const list = new Uint32Array(r.count + inHand.length);
        for (let c = 0; c < r.count; c++) list[c] = moved[l.index.array[r.start + c]] + start;
        list.set(inHand, r.count);
        return list;
      });
    });

    // And the fox, behind everybody else.
    this.pawsAt = BONES * looks.length;
    this.paws = Uint32Array.from(paws.corners, (v) => v + at);
    paws.points.forEach((p, v) => {
      const [a, b, k] = paws.bones[v];
      for (let c = 0; c < 3; c++) { position[at * 4 + c] = (p[c] / REACH) * 32767; normal[at * 4 + c] = paws.normals[v][c] * 127; }
      uv[at * 2] = sheet.white[0] * 65535;
      uv[at * 2 + 1] = sheet.white[1] * 65535;
      joints[at * 4] = this.pawsAt + a;
      joints[at * 4 + 1] = this.pawsAt + b;
      weights[at * 4] = Math.round(k * 255);
      weights[at * 4 + 1] = 255 - weights[at * 4];
      const hex = colour.set(paws.colours[v]).getHex(THREE.SRGBColorSpace);
      dye[at * 4] = hex >> 16; dye[at * 4 + 1] = (hex >> 8) & 255; dye[at * 4 + 2] = hex & 255;
      at++;
    });

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(position, 4, true));
    g.setAttribute('normal', new THREE.BufferAttribute(normal, 4, true));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2, true));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(joints, 4, false));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(weights, 4, true));
    g.setAttribute('dye', new THREE.BufferAttribute(dye, 4, true));
    g.setAttribute('tone', new THREE.BufferAttribute(tone, 4, true));
    for (const a of Object.values(g.attributes)) a.onUpload(function free() { this.array = null; });
    // First the corners that are seen, then once more those of whoever throws a shadow, in the coarsest size.
    this.index = new THREE.BufferAttribute(new Uint32Array((Math.round(this.level.triangles * 1.5) + 1400) * 3), 1).setUsage(THREE.DynamicDrawUsage);
    g.setIndex(this.index);
    g.setDrawRange(0, 0);
    this.rig = new Rig(BONES * looks.length + PAWS);
    for (let b = 0; b < BONES * looks.length + PAWS; b++) hide(this.rig.boneMatrices, b);
    this.sheets = [canvas('color'), canvas('mask')];
    const mesh = rigged(this.rig, new THREE.Sphere(new THREE.Vector3(), 1e4), g, material(this.kit, ...this.sheets));
    mesh.name = 'crowd-people';
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    mesh.castShadow = this.level.shade > 0;
    this.seen = [0, 0];
    this.shaded = [0, 0];
    mesh.onBeforeShadow = () => g.setDrawRange(...this.shaded);
    mesh.onAfterShadow = () => g.setDrawRange(...this.seen);
    this.mesh = mesh;
    this.group.add(mesh);
  }

  // ---------------------------------------------------------------- once a frame

  /** What everybody is up to. view: as the stage gets it. */
  update(view) {
    this.view = view;
    view.crowd = this.told;
  }

  /** state: what the town says, see `town` in shared/streets.js: cage, people. */
  tell(state) {
    if (state.cage) this.cage = state.cage;
    if (state.fox !== undefined) this.whose = state.fox;
    if (state.room) this.fox.soft = state.room.house[SOFA] > 0;
    if (state.people) {
      this.names.clear();
      this.clean.clear();
      for (const p of state.people) {
        if (p.nick) this.names.add(p.id);
        this.clean.set(p.id, p.clean);
      }
    }
  }

  /** Something has happened in a fight. What happens in the Cage, the onlookers have seen. */
  event(e) {
    if (!e.p || !inCage(e.p[0], e.p[2])) return;
    const what = e.k === 'sever' || e.k === 'splat' ? 'nasty' : e.k === 'die' ? 'cheer' : e.k !== 'hit' ? '' : e.dmg >= HITS.hard ? 'cheer' : e.dmg >= HITS.hurts ? 'ohh' : '';
    if (what) thrills(this.show, what, this.clock);
  }

  /** And who of them is in the picture, seen by this camera. */
  see(camera) {
    const { view, level, show } = this;
    if (!view) return;
    const dt = Math.min(view.dt, 0.25);
    const clock = view.clock ?? view.t;
    this.clock = clock;
    const { x: ex, y: ey, z: ez } = camera.position;
    this.eye[0] = ex;
    this.eye[1] = ez;
    this.#fighters(view);
    this.matrix.multiplyMatrices(camera.projectionMatrix, this.matrix.copy(camera.matrixWorld).invert());
    this.frustum.setFromProjectionMatrix(this.matrix);
    if (this.cage) {
      hears(show, this.cage, clock);
      gathers(show, this.folk, clock);
    }
    const below = ey < -4; // in a room under the street
    for (const s of this.slots) {
      const { o, me } = s;
      const w = o.walker;
      if (w.fresh) this.#moves(o, 1, clock);
      s.d = Math.hypot(w.x - ex, w.z - ez);
      s.show = false;
      if (below || s.d > level.far + 12) {
        w.fresh = true;
        me.x = 1e6;
        continue;
      }
      if (dt > 0) {
        const [x, z] = [w.x, w.z];
        this.#moves(o, dt, clock);
        me.vx = (w.x - x) / dt;
        me.vz = (w.z - z) / dt;
      }
      me.x = w.x;
      me.z = w.z;
      me.h = w.y + 1.62;
      this.ball.center.set(w.x, w.y + 0.95, w.z);
      // With a little slack, so that nobody comes and goes at the edge of the picture.
      this.ball.radius = s.seen ? 2.6 : 1.7;
      s.show = s.d < level.far && this.frustum.intersectsSphere(this.ball);
    }
    this.order.sort((a, b) => a.d - b.d);
    this.#fox(dt, clock, ex, ey, ez);
    this.#says();
    this.#draw();
  }

  /** What one hears of them: who is near enough to be heard talking, who has come to the Cage, and every foot that comes down close by. */
  #says() {
    const { told } = this;
    told.show = this.show;
    told.shut = this.cage !== null && !!this.cage.shut;
    told.steps.length = 0;
    let [x, z, n, there] = [0, 0, 0, 0];
    for (const s of this.slots) {
      const w = s.o.walker;
      if (s.me.x > 1e5) continue;
      const watches = s.o.goal !== null && !s.o.goal.home;
      if (watches && w.v < 0.2) there++;
      if (!watches && s.d < 17) {
        x += w.x;
        z += w.z;
        n++;
      }
      for (let k = 0; k < 2; k++) {
        const down = w.feet[k].t >= 1;
        if (down && !s.down[k] && s.d < 9 && w.v > 0.3) told.steps.push(w.feet[k].x, w.feet[k].y, w.feet[k].z);
        s.down[k] = down;
      }
    }
    told.n = n;
    told.at = there;
    if (n > 0) {
      told.x = x / n;
      told.z = z / n;
    }
  }

  /** Where the fox is, and whether one sees it. */
  #fox(dt, clock, ex, ey, ez) {
    const { fox } = this;
    if (dt > 0 || !fox.there) lives(fox, dt, clock, this.whose, this.others, this.under, this.gap, this.line);
    this.ball.center.set(fox.x, fox.y + 0.35, fox.z);
    this.ball.radius = this.foxSeen ? 1.4 : 0.9;
    const seen = fox.there && Math.abs(fox.y - ey) < 9 && Math.hypot(fox.x - ex, fox.z - ez) < this.level.far && this.frustum.intersectsSphere(this.ball);
    if (seen !== this.foxSeen) this.turns = 0; // the list of corners has to be written anew
    this.foxChanged = seen !== this.foxSeen;
    this.foxSeen = seen;
  }

  #moves(o, dt, clock) {
    const { show, sight } = this;
    const sees = o.who === REFEREE ? referees(show, clock, sight) : o.goal !== null && !o.goal.home ? watches(show, o, clock, sight) : null;
    moves(o, dt, clock, o.goal !== null && !o.walker.fresh ? this.mates : this.others, sees, this.floor, this.free);
  }

  /** Everybody whom somebody plays, and where in the Cage the fight is. */
  #fighters(view) {
    const { others, mates, show } = this;
    let n = 0;
    let inside = 0;
    let [x, z, h] = [0, 0, 0];
    for (const f of view.fighters) {
      f.clean = this.clean.get(f.pid ?? f.id); // for whoever draws their trainers, see render/shoes.js
      if (f.pos[7] < -4 && f.pid !== this.whose) continue;
      const o = (others[n] ||= { id: 0, x: 0, y: 0, z: 0, h: 0, vx: 0, vz: 0, armed: false, down: false, name: false });
      const v = f.vel || ZERO;
      o.id = f.pid ?? f.id;
      o.x = f.pos[6];
      o.z = f.pos[8];
      o.h = f.pos[1];
      o.y = f.pos[7] - (f.floor > 0 || !f.alive ? 0.15 : 0.95);
      o.down = f.floor > 0 || !f.alive;
      o.vx = v[0];
      o.vz = v[2];
      const cage = inCage(o.x, o.z);
      o.armed = f.alive && !f.away && !cage && f.pos[7] > -4;
      o.name = this.names.has(o.id);
      n++;
      if (!cage) continue;
      inside++;
      x += o.x;
      z += o.z;
      h += o.h;
    }
    others.length = n;
    if (inside > 0) {
      show.x = x / inside;
      show.z = z / inside;
      show.h = h / inside;
    }
    mates.length = 0;
    for (const o of others) mates.push(o);
    for (const s of this.slots) mates.push(s.me);
  }

  #draw() {
    const { level, spots, mesh } = this;
    if (!mesh) return;
    let people = 0;
    let corners = 0;
    let changed = this.foxChanged;
    spots.begin();
    if (this.foxSeen) {
      const { fox } = this;
      foxPose(fox, OUT, this.clock, this.under);
      const m = this.rig.boneMatrices;
      FOX_BONES.forEach(({ at: [x, y, z] }, b) => {
        const [o, a] = [(this.pawsAt + b) * 16, b * 12];
        for (let r = 0; r < 3; r++) {
          for (let k = 0; k < 3; k++) m[o + k * 4 + r] = OUT[a + r * 3 + k] * REACH;
          m[o + 12 + r] = OUT[a + 9 + r] - (OUT[a + r * 3] * x + OUT[a + r * 3 + 1] * y + OUT[a + r * 3 + 2] * z);
        }
        m[o + 15] = 1;
      });
      if (level.shade === 0 || Math.hypot(fox.x - this.eye[0], fox.z - this.eye[1]) > level.shade) {
        spots.put(fox.x + Math.sin(fox.yaw) * 0.14, fox.y, fox.z + Math.cos(fox.yaw) * 0.14, 0.2);
        spots.put(fox.x - Math.sin(fox.yaw) * 0.18, fox.y, fox.z - Math.cos(fox.yaw) * 0.18, 0.2);
      }
    }
    for (const s of this.order) {
      const [near, mid] = level.near;
      const slack = s.seen ? 0.5 : 0;
      let size = Math.max(level.finest, s.d < near + (s.level === 0 ? slack : 0) ? 0 : s.d < mid + (s.level === 1 ? slack : 0) ? 1 : 2);
      if (size < LEVELS - 1 && corners + s.sizes[size].length > level.triangles * 3) size = LEVELS - 1;
      const seen = s.show && people < level.most && corners + s.sizes[size].length <= level.triangles * 3;
      if (seen !== s.seen || (seen && size !== s.level)) changed = true;
      s.seen = seen;
      s.level = size;
      if (!seen) continue;
      people++;
      corners += s.sizes[size].length;
      this.#pose(s);
      const w = s.o.walker;
      if (s.d > level.shade) spots.put(w.x, w.y, w.z, s.o.act === 'sit' ? 0.5 : 0.42);
    }
    spots.end();
    this.rig.boneTexture.needsUpdate = true;
    mesh.visible = people > 0 || this.foxSeen;
    // Who throws a shadow changes with the distance, and that is looked at when anything else changes, or now and then.
    if (level.shade > 0 && --this.turns < 0) { this.turns = 12; changed = true; }
    if (changed) this.#corners();
  }

  turns = 0;

  #corners() {
    const { array } = this.index;
    let n = 0;
    for (const s of this.order) if (s.seen) { array.set(s.sizes[s.level], n); n += s.sizes[s.level].length; }
    if (this.foxSeen) { array.set(this.paws, n); n += this.paws.length; }
    this.seen = [0, n];
    const from = n;
    if (this.foxSeen && this.level.shade > 0 && Math.hypot(this.fox.x - this.eye[0], this.fox.z - this.eye[1]) < this.level.shade + 1) { array.set(this.paws, n); n += this.paws.length; }
    for (const s of this.order) {
      const list = s.sizes[LEVELS - 1];
      if (s.d > this.level.shade + 1 || !s.seen || n + list.length > array.length) continue;
      array.set(list, n);
      n += list.length;
    }
    this.shaded = [from, n - from];
    this.index.clearUpdateRanges();
    this.index.addUpdateRange(0, n);
    this.index.needsUpdate = true;
    this.mesh.geometry.setDrawRange(...this.seen);
  }

  #pose({ o, i, level }) {
    poses(o, OUT, level < LEVELS - 1);
    const m = this.rig.boneMatrices;
    const base = i * BONES * 16;
    for (let b = 0; b < N; b++) move(m, base + b * 16, b * 12, b * 12);
    const right = o.hand;
    if (right === 'phone') carry(m, base + PHONE * 16, HAND.right * 12);
    else hide(m, i * BONES + PHONE);
    if (right === 'cup' || right === 'sign') carry(m, base + OTHER * 16, HAND.right * 12);
    else hide(m, i * BONES + OTHER);
    if (o.carry !== '') carry(m, base + BAG * 16, HAND.left * 12);
  }

  dispose() {
    this.gone = true;
    this.spots.dispose();
    if (!this.mesh) return;
    for (const t of this.sheets) t.dispose();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.rig.dispose();
  }
}
