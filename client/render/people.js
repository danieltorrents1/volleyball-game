// The people. One person is one skinned mesh, put together from their face and their clothes (people/load.js) and moved by the
// bones that shared/figure.js works out. Nothing is allocated per frame, and what does not change costs nothing.
import { PARTS } from '../../shared/constants.js';
import { figure, newFigure } from '../../shared/figure.js';
import { SKELETON } from '../../shared/skeleton.js';
import { Paint } from './blood/paint.js';
import { THREE } from './kit.js';
import { HALVES } from './people/halves.js';
import { REACH, LEVELS, cutsAt, dyes, hold, letGo, loadLook, lookNow, outfitFor } from './people/load.js';
import { materials } from './people/material.js';
import { Rig, rigged } from './people/rig.js';
import { ease } from './people/sleeves.js';
import { Worn, spare } from './people/worn.js';
import { BirdView } from './pigeon.js';

export { BirdView };
export { portrait } from './portrait.js';
export { loadLook };

const N = SKELETON.length;
const BY_NAME = new Map(SKELETON.map((b, i) => [b.name, i]));

/** The rest pose turned inside out: for every bone nine numbers of its axes and three of its place seen from itself. */
const INVERSE = new Float64Array(N * 12);
SKELETON.forEach(({ rest: p, q: [x, y, z, w] }, i) => {
  const r = [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)];
  for (let a = 0; a < 3; a++) {
    for (let b = 0; b < 3; b++) INVERSE[i * 12 + a * 3 + b] = r[b * 3 + a];
    INVERSE[i * 12 + 9 + a] = -(r[a] * p[0] + r[3 + a] * p[1] + r[6 + a] * p[2]);
  }
});

/** The segment that falls when a physical part comes off, and all bones that go with it. */
const FALLS = ['Head', null, null, 'RightUpperArm', 'RightLowerArm', 'LeftUpperArm', 'LeftLowerArm', 'RightUpperLeg', 'RightLowerLeg', 'LeftUpperLeg', 'LeftLowerLeg'].map((name) => {
  if (!name) return null;
  const root = BY_NAME.get(name);
  const bones = SKELETON.map((b, i) => { for (let k = i; k >= 0; k = SKELETON[k].parent) if (k === root) return true; return false; });
  for (const b of HALVES) bones.push(bones[b]);
  return { name, root, stays: name === 'Head' ? BY_NAME.get('Neck') : /Upper(Arm|Leg)/.test(name) ? (name.includes('Arm') ? SKELETON[root].parent : 0) : SKELETON[root].parent, bones };
});

const LEGS = ['RightUpperLeg', 'RightLowerLeg', 'LeftUpperLeg', 'LeftLowerLeg'].map((name) => BY_NAME.get(name));
const TRUNK = ['LowerTorso', 'UpperTorso'].map((name) => BY_NAME.get(name));

/** Metres from which a lighter mesh is enough, per level of quality. */
const FAR = { ultra: [8, 22], high: [6, 18], medium: [4, 14], low: [0, 9] };

/** Where the eleven physical parts are in the rest pose: for blood, which is painted on the resting body. */
const FRAMES = PARTS.map((p, i) => {
  const b = SKELETON.find((x) => x.part === i && FALLS[i]?.root === BY_NAME.get(x.name));
  if (!b) return { p: p.pos, q: [0, 0, 0, 1] };
  const [x, y, z, w] = b.q;
  const d = p.pos.map((v, k) => v - p.joint[k]);
  const tx = 2 * (y * d[2] - z * d[1]);
  const ty = 2 * (z * d[0] - x * d[2]);
  const tz = 2 * (x * d[1] - y * d[0]);
  return { p: [b.rest[0] + d[0] + w * tx + y * tz - z * ty, b.rest[1] + d[1] + w * ty + z * tx - x * tz, b.rest[2] + d[2] + w * tz + x * ty - y * tx], q: b.q };
});

const OUT = new Float64Array(N * 12);

/** The matrix that takes the resting body to where a bone is: from[a...] is the bone, INVERSE[c...] its rest pose turned inside out. */
function move(m, bone, from, a, c) {
  const o = bone * 16;
  for (let r = 0; r < 3; r++) {
    const x = from[a + r * 3];
    const y = from[a + r * 3 + 1];
    const z = from[a + r * 3 + 2];
    m[o + r] = (x * INVERSE[c] + y * INVERSE[c + 3] + z * INVERSE[c + 6]) * REACH;
    m[o + 4 + r] = (x * INVERSE[c + 1] + y * INVERSE[c + 4] + z * INVERSE[c + 7]) * REACH;
    m[o + 8 + r] = (x * INVERSE[c + 2] + y * INVERSE[c + 5] + z * INVERSE[c + 8]) * REACH;
    m[o + 12 + r] = x * INVERSE[c + 9] + y * INVERSE[c + 10] + z * INVERSE[c + 11] + from[a + 9 + r];
  }
  m[o + 15] = 1;
}

export class PersonView {
  constructor(kit, f, { quality = 'medium', gore = 'real' } = {}) {
    this.id = f.id;
    this.kit = kit;
    this.who = { hat: f.hat, wear: null, kit: null }; // what they have been dressed in, see `outfitFor`
    this.wearer = { color: f.color, hat: f.hat, skin: f.skin, team: f.team };
    this.group = new THREE.Group();
    this.sphere = new THREE.Sphere(new THREE.Vector3(), 1.6);
    this.rig = new Rig(N + HALVES.length);
    this.state = newFigure();
    this.state.blink = 2 + ((f.id * 0.618) % 1) * 2.5; // whoever arrives together does not blink together
    this.far = FAR[quality] || FAR.medium;
    this.small = quality === 'low';
    this.quality = quality;
    this.gore = gore;
    this.worn = null; // armour and bandages: made when they first have some
    this.tied = 0; // regions whose artery has been tied off
    this.paint = null;
    this.body = null;
    this.off = 0;
    this.level = -1;
    this.face = new Float32Array(8);
  }

  /**
   * As soon as their clothes have arrived there is somebody to see. f: they may have changed into others: until those have
   * arrived too they keep on what they have. What armour they wear counts only at that moment: nobody changes in the middle of a fight.
   */
  #dress(f = null) {
    if (f && (!this.who.wear || !same(this.who.wear, f.wear))) {
      this.who = { hat: f.hat, wear: [...(f.wear || [])], kit: [...(f.kit || [])] };
      this.fresh = true;
    }
    if (this.body && !this.fresh) return true;
    const look = lookNow(this.who, this.small);
    if (!look) return !!this.body;
    this.fresh = false;
    if (this.body) this.#undress();
    this.look = hold(look);
    this.mats = materials(this.kit, look);
    this.mats.tint(this.wearer);
    this.shared = { ...look.attributes, uv: cutsAt(look, this.gore) };
    this.body = rigged(this.rig, this.sphere, share(this.shared, look.index), this.mats.body);
    this.body.geometry.setAttribute('dye', dyes(look, this.wearer, outfitFor(this.who)));
    this.body.castShadow = this.body.receiveShadow = true;
    this.group.add(this.body);
    this.solid = 1;
    this.own = null;
    this.moved = false;
    this.off = 0;
    this.level = -1;
    this.face.fill(0);
    return true;
  }

  /** What others in the same clothes are still drawn with stays on the graphics card. */
  #undress() {
    this.paint?.dispose();
    this.worn?.dispose();
    this.worn = this.paint = null;
    this.mats.dispose();
    this.group.clear();
    const g = this.body.geometry;
    if (this.look.users > 1) {
      for (const [name, a] of Object.entries(this.shared)) if (g.attributes[name] === a) g.deleteAttribute(name);
      if (g.index === this.look.index) g.setIndex(null);
    }
    g.dispose();
    letGo(this.look);
    this.body = null;
  }

  /** Their picture of wounds and blood; made before the fight (Stage.warm) or when the first drop falls on them. */
  coat() {
    if (this.paint || !this.#dress() || !this.kit.renderer) return this.paint;
    this.paint = new Paint(this.kit.renderer, this.small ? 256 : 512);
    const { attributes, stains } = this.look;
    const plain = new THREE.BufferGeometry();
    // The brush wants metres in floating point.
    const p = attributes.position;
    const metres = new Float32Array(p.count * 3);
    for (let v = 0; v < p.count; v++) for (let k = 0; k < 3; k++) metres[v * 3 + k] = (p.array[v * 4 + k] / 32767) * REACH;
    plain.setAttribute('position', new THREE.BufferAttribute(metres, 3));
    plain.setAttribute('uv', attributes.uv);
    plain.setIndex(new THREE.BufferAttribute(stains, 1));
    this.paint.body([plain], FRAMES);
    this.mats.hurt(this.paint.texture);
    return this.paint;
  }

  /** How much of them is to be seen, 0 to 1: whoever stands right in front of the camera fades. What they wear on top goes all at once. */
  ghost(k) {
    if (!this.body || k === this.solid) return;
    this.solid = k;
    this.mats.ghost(k);
    for (const o of this.group.children) if (o !== this.body) o.layers.set(k > 0.6 ? 0 : 31);
  }

  event(e) {
    if (e.f !== this.id) return;
    if (e.k === 'gear') this.worn?.drop(e);
    else if (e.k === 'aid' && e.r >= 0) this.tied |= 1 << e.r;
    else if (e.k === 'injury' && e.j === 0) this.tied &= ~(1 << e.r);
  }

  update(f, view, eye = null) {
    if (!this.#dress(f)) return;
    figure(f, OUT, this.state, view.dt, view.ground);
    ease(OUT, f.off);
    const m = this.rig.boneMatrices;
    for (let b = 0; b < N; b++) move(m, b, OUT, b * 12, b * 12);
    // The lower halves of long bones: on their bone, or bent away from it.
    const { halves } = this.state;
    for (let h = 0; h < HALVES.length; h++) {
      if (f.feel?.bend[h] >= 0.01) move(m, N + h, halves, h * 12, HALVES[h] * 12);
      else move(m, N + h, OUT, HALVES[h] * 12, HALVES[h] * 12);
    }
    this.rig.boneTexture.needsUpdate = true;
    if (f.protect) this.tied = 0; // back on their feet
    if (!this.worn && (f.kit?.some(Boolean) || f.mended || this.tied)) this.worn = new Worn(this.kit, this.wearer, this.look, this.quality, this.group, this.sphere);
    this.worn?.update(f, OUT, view.dt, this.tied, view.ground);
    this.sphere.center.set(f.pos[6], f.pos[7], f.pos[8]);
    this.sphere.radius = f.off ? 6 : 1.6; // what has come off lies further away
    if (f.off !== this.off) this.#cut(f.off);
    const d = eye ? Math.hypot(eye[0] - f.pos[6], eye[1] - f.pos[7], eye[2] - f.pos[8]) : 0;
    const [near, far] = this.far;
    // A little slack, so that nobody flickers between two sizes.
    const slack = this.level < 0 ? 0 : 0.4;
    let level = d < near ? 0 : d < far ? 1 : LEVELS - 1;
    if (level < this.level && d > (level === 0 ? near : far) - slack) level = this.level;
    if (level !== this.level) this.#size(level);
    this.#mood();
    this.mats.glow(f.protect && Math.sin(view.time * 14) > -0.2 ? 0.8 : f.hyped > 0 ? 0.22 : 0);
    this.paint?.run(view.dt);
  }

  #size(level) {
    this.level = level;
    const r = this.own ? this.own.ranges[level] : this.look.ranges[level];
    this.body.geometry.setDrawRange(r.start, r.count);
  }

  /** Something came off, or everything is back. Along the cut each side goes stiff and gets a lid of flesh. */
  #cut(off) {
    this.off = off;
    const { attributes, index: whole, segments, lids: flesh, fit } = this.look;
    const g = this.body.geometry;
    if (!off) {
      this.own = null;
      g.setIndex(whole);
      g.setAttribute('skinIndex', attributes.skinIndex);
      g.setAttribute('skinWeight', attributes.skinWeight);
      this.paint?.clear();
      this.#size(Math.max(0, this.level));
      return;
    }
    const cuts = FALLS.filter((c, i) => c && off & (1 << i));
    const lids = cuts.flatMap((c) => [flesh.get(`${c.name}_CapUp`), flesh.get(`${c.name}_CapDown`)]);
    // Where a gown has lost a half, one looks at the other from the inside, and up into it.
    const inside = fit.hem && cuts.some((c) => LEGS.includes(c.root)) ? [...LEGS, ...TRUNK] : [];
    const more = ({ parts }) => lids.reduce((n, l) => n + l.length, 0) + inside.reduce((n, b) => n + parts[b][1], 0);
    const index = new Uint16Array(this.look.ranges.reduce((n, r) => n + r.count + more(r), 0));
    let k = 0;
    const ranges = this.look.ranges.map((r) => {
      const start = k;
      index.set(whole.array.subarray(r.start, r.start + r.count), k);
      k += r.count;
      for (const l of lids) { index.set(l, k); k += l.length; }
      for (const b of inside) for (let i = r.parts[b][0], end = i + r.parts[b][1]; i < end; i += 3) { index[k++] = whole.array[i]; index[k++] = whole.array[i + 2]; index[k++] = whole.array[i + 1]; }
      return { start, count: k - start };
    });
    const joints = attributes.skinIndex.array.slice();
    const weights = attributes.skinWeight.array.slice();
    for (let v = 0; v < segments.length; v++) {
      const s = segments[v];
      const o = v * 4;
      for (const c of cuts) {
        const gone = c.bones[s];
        let sum = 0;
        let lost = false;
        for (let i = o; i < o + 4; i++) {
          if (weights[i] && c.bones[joints[i]] !== gone) { weights[i] = 0; lost = true; }
          sum += weights[i];
        }
        if (!lost) continue;
        if (!sum) { joints[o] = gone ? c.root : c.stays; weights[o] = 255; } else {
          // What rounding leaves goes to the bone that counts most, so that the sum stays whole.
          let rest = 255;
          let most = o;
          for (let i = o; i < o + 4; i++) {
            rest -= weights[i] = Math.round((weights[i] / sum) * 255);
            if (weights[i] > weights[most]) most = i;
          }
          weights[most] += rest;
        }
      }
    }
    this.own = { ranges };
    g.setIndex(new THREE.BufferAttribute(index, 1));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(joints, 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(weights, 4, true));
    this.#size(Math.max(0, this.level));
  }

  /** Moves the face, but only when it changes enough to see. From afar it is at rest: nobody walks off in the middle of a blink. */
  #mood() {
    const want = WANT.fill(0);
    if (this.level < LEVELS - 1) {
      const { face } = this.state; // aside, up, left lid, right lid, jaw, brows, pain, teeth, slack, squint
      want[0] = Math.max(face[2], face[9] * 0.35);
      want[1] = Math.max(face[3], face[9] * 0.35);
      want[2] = Math.min(1, face[4] + face[8] * 0.35);
      want[3] = face[5];
      want[4] = face[6];
      want[5] = face[7];
      want[6] = Math.max(-1, Math.min(1, face[0] / 0.6));
      want[7] = Math.max(-1, Math.min(1, face[1] / 0.4));
    }
    let change = 0;
    for (let i = 0; i < 8; i++) change = Math.max(change, Math.abs(want[i] - this.face[i]));
    if (change < (this.level ? 0.08 : 0.03)) return;
    this.face.set(want);
    const g = this.body.geometry;
    const { attributes, morphs, moving } = this.look;
    const rest = attributes.position.array;
    if (!this.moved) {
      this.moved = true;
      g.setAttribute('position', new THREE.BufferAttribute(rest.slice(), 4, true).setUsage(THREE.DynamicDrawUsage));
    }
    const p = g.attributes.position;
    const to = p.array;
    for (let i = 0; i < moving.length; i++) {
      const o = moving[i] * 4;
      to[o] = rest[o];
      to[o + 1] = rest[o + 1];
      to[o + 2] = rest[o + 2];
    }
    for (let n = 0; n < morphs.length; n++) {
      const w = want[n];
      if (w === 0) continue;
      const { at, by } = morphs[n];
      for (let i = 0, k = 0; i < at.length; i++, k += 3) {
        const o = at[i] * 4;
        to[o] += by[k] * w;
        to[o + 1] += by[k + 1] * w;
        to[o + 2] += by[k + 2] * w;
      }
    }
    p.clearUpdateRanges();
    if (moving.length) p.addUpdateRange(moving[0] * 4, (moving[moving.length - 1] - moving[0] + 1) * 4);
    p.needsUpdate = true;
  }

  dispose() {
    if (this.body) this.#undress();
    this.rig.dispose();
  }
}
const WANT = new Float32Array(8);
const same = (a, b) => { const n = b ? b.length : 0; if (a.length !== n) return false; for (let i = 0; i < n; i++) if (a[i] !== b[i]) return false; return true; };

/** A geometry of one's own over vertices that all wearers share. */
function share(attributes, index) {
  const g = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(attributes)) g.setAttribute(name, a);
  g.setIndex(index);
  return g;
}

/**
 * What these fighters may still have to wear or turn into, on nobody. Whoever draws it once has all of it cut, compiled and
 * on the graphics card before the first blow (Stage.warm). `dispose()` gives it back.
 */
export function wardrobe(kit, fighters, quality) {
  const group = new THREE.Group();
  const aid = spare(kit, quality);
  const birds = [...new Set(fighters.map((f) => f.hat))].map((hat, i) => new BirdView(kit, { pid: i, color: 0, hat, yaw: 0, p: [0, 0, 0], vel: [0, 0, 0] }));
  group.add(aid, ...birds.map((b) => b.group));
  group.dispose = () => {
    aid.skeleton.dispose();
    for (const b of birds) b.dispose();
  };
  return group;
}
