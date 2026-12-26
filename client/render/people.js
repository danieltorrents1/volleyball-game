// The people. One person is one skinned mesh, put together from their face and their clothes (people/load.js) and moved by the
// bones that shared/figure.js works out. Nothing is allocated per frame, and what does not change costs nothing.
import { PARTS } from '../../shared/constants.js';
import { figure, newFigure } from '../../shared/figure.js';
import { SKELETON } from '../../shared/skeleton.js';
import { BRUISE, HOLE, STUMP, lookOf, newLook, turnsWith, worldOf } from '../../shared/wounds.js';
import { POINTS, Paint } from './blood/paint.js';
import { THREE } from './kit.js';
import { HALVES } from './people/halves.js';
import { REACH, LEVELS, cutsAt, dyes, hold, letGo, loadLook, lookNow, outfitFor } from './people/load.js';
import { shine } from './shoes.js';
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

/** The bone that carries each physical part. */
const CARRIES = PARTS.map((p, i) => (FALLS[i] ? FALLS[i].root : BY_NAME.get(i === 1 ? 'UpperTorso' : 'LowerTorso')));
const TICK = 0.16; // seconds between two steps of a wound that opens and soaks, longer and longer as it gets older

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
    this.cuts = new Map(); // wounds that are painted on them, by their number
    this.life = 0;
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
    this.clean = 2;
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
    this.cuts.clear();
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
    const { attributes, stains, color } = this.look;
    // As fine as their clothes, twice as fine on good computers: an opening is only a centimetre wide.
    const wide = this.small ? 256 : this.quality === 'medium' ? 512 : 1024;
    this.paint = new Paint(this.kit.renderer, wide, Math.min(wide * 2, Math.round((wide * color.image.height) / color.image.width)));
    // The brush wants metres in floating point.
    const p = attributes.position;
    const metres = new Float32Array(p.count * 3);
    for (let v = 0; v < p.count; v++) for (let k = 0; k < 3; k++) metres[v * 3 + k] = (p.array[v * 4 + k] / 32767) * REACH;
    this.paint.body(metres, attributes.uv, stains, FRAMES);
    this.cloth = Uint16Array.from(new Set(stains));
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
    if (this.clean !== (f.clean ?? 2)) shine(this.body.geometry.attributes.dye, this.look, this.clean = f.clean ?? 2); // their trainers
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
    if (f.lit) this.mats.lit(f.lit); // out in the streets
    this.mats.glow(f.protect && !f.away && Math.sin(view.time * 14) > -0.2 ? 0.8 : f.hyped > 0 ? 0.22 : 0); // on a walk nobody asks who can be hurt
    this.#hurt(f, view.dt);
    this.paint?.run(view.dt);
  }

  /** Takes over what blows have left on them (shared/wounds.js): laid on the resting body, and painted again while it opens and soaks. */
  #hurt(f, dt) {
    const marks = f.feel?.marks;
    if (!marks) return;
    if (marks.life !== this.life) {
      this.life = marks.life;
      this.cuts.clear();
      this.paint?.clear();
    }
    if (this.gore === 'off' || (!marks.list.length && !this.cuts.size) || !this.coat()) return;
    const mild = this.gore === 'mild';
    for (const m of marks.list) {
      let o = this.cuts.get(m.no);
      if (!o) {
        o = {
          no: m.no, n: 0, first: 0, born: 0, at: new Float32Array(POINTS * 3), out: new Float32Array(POINTS * 3), along: new Float32Array(POINTS), down: [0, -1, 0],
          kind: m.kind, wide: 0, rough: 0, strong: 0, own: (m.no * 7.13 + this.id * 3.7) % 40, look: newLook(), was: newLook(), wait: 0, near: null, reach: 0,
        };
        this.cuts.set(m.no, o);
      }
      if (o.look.done) continue;
      o.wait -= dt;
      const more = this.#lay(f, m, o);
      if (!o.n || (o.wait > 0 && !more && m.age > 0.3)) continue;
      o.wait = TICK * (1 + m.age * 0.5);
      const { look, was } = o;
      lookOf(m, look);
      // Less than a dot of their picture is not worth painting.
      const change = Math.abs(look.soak - was.soak) + Math.abs(look.run - was.run) + (Math.abs(look.open - was.open) + Math.abs(look.red - was.red) + Math.abs(look.span - was.span)) * 0.05;
      if (!more && change < 0.004 && !look.done) continue;
      Object.assign(was, look);
      o.wide = m.wide;
      o.rough = m.rough;
      o.strong = m.strong;
      if (mild) {
        // Dark stains where it went in, and nothing opens.
        o.look.open = m.kind === BRUISE ? o.look.open : 0;
        o.look.run *= 0.3;
        o.look.soak *= 0.8;
        o.strong = Math.min(0.4, m.strong);
      }
      this.#rest(CARRIES[m.part], turnsWith(f, m, m.down, AT), o.down, 0, true);
      this.paint.wound(o);
    }
    if (this.cuts.size > marks.list.length) for (const no of this.cuts.keys()) if (!marks.list.some((m) => m.no === no)) this.cuts.delete(no);
  }

  /** Puts the places of mark m that are new onto the resting body. Returns true if there were any. */
  #lay(f, m, o) {
    const bone = CARRIES[m.part];
    if (m.kind === HOLE && m.half > 0) {
      if (o.n) return false;
      // A slit: from one end to the other, across the way in.
      this.#find(bone, worldOf(f, m, 0, AT), worldOf(f, m, 0, OUTWARDS, true), MID, WAY);
      this.#rest(bone, turnsWith(f, m, m.along, TO), TO, 0, true);
      const into = TO[0] * WAY[0] + TO[1] * WAY[1] + TO[2] * WAY[2];
      for (let k = 0; k < 2; k++) for (let c = 0; c < 3; c++) {
        o.at[k * 3 + c] = MID[c] + (TO[c] - WAY[c] * into) * m.half * (k ? 1 : -1);
        o.out[k * 3 + c] = WAY[c];
        o.along[k] = k;
      }
      o.n = 2;
      return true;
    }
    if (o.n === m.n && !m.going) return false;
    o.near = null;
    // A line that is still being drawn: what is there stays where it was painted.
    const ahead = m.first - o.first;
    const anew = o.n === 0 || m.born !== o.born;
    if (!anew && ahead > 0) for (let k = o.n * 3 - 1; k >= 0; k--) if (k + ahead * 3 < POINTS * 3) { o.at[k + ahead * 3] = o.at[k]; o.out[k + ahead * 3] = o.out[k]; }
    for (let k = 0; k < m.n; k++) {
      if (!anew && k >= ahead && k < ahead + o.n) continue;
      if (m.kind === STUMP) {
        this.#rest(bone, worldOf(f, m, k, AT), o.at, k);
        continue;
      }
      this.#find(bone, worldOf(f, m, k, AT), worldOf(f, m, k, OUTWARDS, true), MID, WAY);
      for (let c = 0; c < 3; c++) {
        o.at[k * 3 + c] = MID[c];
        o.out[k * 3 + c] = WAY[c];
      }
    }
    const grown = anew || m.n !== o.n;
    o.n = m.n;
    o.first = m.first;
    o.born = m.born;
    let long = 0;
    for (let k = 0; k < o.n; k++) {
      if (k) long += Math.hypot(o.at[k * 3] - o.at[k * 3 - 3], o.at[k * 3 + 1] - o.at[k * 3 - 2], o.at[k * 3 + 2] - o.at[k * 3 - 1]);
      o.along[k] = long;
    }
    for (let k = 0; k < o.n; k++) o.along[k] = long > 0 ? o.along[k] / long : 0.5;
    return grown;
  }

  /**
   * Where on the resting body is what is drawn at `at` now, `out` being the way out of it? shared/wounds.js knows the body as a few oval
   * tubes; here the nearest place on the cloth itself is taken, as it hangs at this moment. Writes the place and the way out there.
   */
  #find(bone, at, out, place, way) {
    this.#rest(bone, at, place);
    this.#rest(bone, out, way, 0, true);
    const { attributes } = this.look;
    const p = attributes.position.array;
    const n = attributes.normal.array;
    const j = attributes.skinIndex.array;
    const w = attributes.skinWeight.array;
    const m = this.rig.boneMatrices;
    const unit = REACH / 32767;
    const [x, y, z] = place;
    let best = -1;
    let least = 0.13;
    for (const v of this.cloth) {
      const o = v * 4;
      const [a, b, c] = [p[o] / 32767, p[o + 1] / 32767, p[o + 2] / 32767];
      // Whatever is far from there on the resting body is not meant.
      const far = Math.abs(a * REACH - x) + Math.abs(b * REACH - y) + Math.abs(c * REACH - z);
      if (far > 0.34) continue;
      let [u, s, t] = [0, 0, 0];
      let facing = 0;
      for (let i = o; i < o + 4; i++) {
        const k = w[i] / 255;
        if (k === 0) continue;
        const q = j[i] * 16;
        u += (m[q] * a + m[q + 4] * b + m[q + 8] * c + m[q + 12]) * k;
        s += (m[q + 1] * a + m[q + 5] * b + m[q + 9] * c + m[q + 13]) * k;
        t += (m[q + 2] * a + m[q + 6] * b + m[q + 10] * c + m[q + 14]) * k;
        facing += ((m[q] * out[0] + m[q + 1] * out[1] + m[q + 2] * out[2]) * n[o] + (m[q + 4] * out[0] + m[q + 5] * out[1] + m[q + 6] * out[2]) * n[o + 1] + (m[q + 8] * out[0] + m[q + 9] * out[1] + m[q + 10] * out[2]) * n[o + 2]) * k;
      }
      if (facing < 0) continue; // the inside of a hem, or the other side of an arm
      const [dx, dy, dz] = [at[0] - u, at[1] - s, at[2] - t];
      // How deep under the cloth it was thought to be counts less than where on it.
      const deep = dx * out[0] + dy * out[1] + dz * out[2];
      const d = Math.sqrt(Math.max(0, dx * dx + dy * dy + dz * dz - deep * deep * 0.75));
      if (d >= least) continue;
      least = d;
      best = o;
      AWAY[0] = dx;
      AWAY[1] = dy;
      AWAY[2] = dz;
    }
    if (best < 0) return;
    // From that corner on along the cloth.
    let most = best;
    for (let i = best; i < best + 4; i++) if (w[i] > w[most]) most = i;
    this.#rest(j[most], AWAY, AWAY, 0, true);
    const l = Math.hypot(n[best], n[best + 1], n[best + 2]) || 1;
    for (let c = 0; c < 3; c++) way[c] = n[best + c] / l;
    const into = AWAY[0] * way[0] + AWAY[1] * way[1] + AWAY[2] * way[2];
    for (let c = 0; c < 3; c++) place[c] = p[best + c] * unit + AWAY[c] - way[c] * into;
  }

  /** A place (or a direction) in the world as it is on the resting body, seen through the bone that carries it. */
  #rest(bone, v, to, k = 0, turn = false) {
    const m = this.rig.boneMatrices;
    const o = bone * 16;
    const x = v[0] - (turn ? 0 : m[o + 12]);
    const y = v[1] - (turn ? 0 : m[o + 13]);
    const z = v[2] - (turn ? 0 : m[o + 14]);
    for (let c = 0; c < 3; c++) to[k * 3 + c] = (m[o + c * 4] * x + m[o + c * 4 + 1] * y + m[o + c * 4 + 2] * z) / REACH;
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
const AT = [0, 0, 0];
const TO = [0, 0, 0];
const MID = [0, 0, 0];
const WAY = [0, 0, 0];
const AWAY = [0, 0, 0];
const OUTWARDS = [0, 0, 0];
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
