// Armour, bandages and splints. The pieces of armour.js and bandages.js are cut on a doll whose limbs hang straight down, on
// bones of their own (doll.js); here each of those follows the bone of the skeleton that carries it, as wide as its wearer.
import { PARTS } from '../../../shared/constants.js';
import { NO_KIT } from '../../../shared/gear.js';
import { INJURIES, REGION_COUNT, WOUND } from '../../../shared/injury.js';
import { SKELETON } from '../../../shared/skeleton.js';
import { Loose, suit, takeOff } from '../armour.js';
import { bandages } from '../bandages.js';
import { BONE, BONES, ORIGIN, SIZES } from '../doll.js';
import { THREE } from '../kit.js';
import { stuff } from '../sewing.js';
import { Rig, rigged } from './rig.js';

/** [bone of the doll, bone that carries it, the same point of both at rest with hanging arms, where its wearer is measured]. */
const HANGS = (() => {
  const at = (name) => SKELETON.findIndex((b) => b.name === name);
  const list = [
    [BONE.HEAD, at('Head'), [0, 1.53, 0], 'head'], [BONE.COLLAR, at('Neck'), [0, 1.47, 0]],
    [BONE.CHEST, at('UpperTorso'), [0, 1.22, 0], 'chest'], [BONE.PELVIS, at('LowerTorso'), [0, 0.99, 0], 'hips'],
  ];
  ['Right', 'Left'].forEach((side, k) => {
    const s = k ? 1 : -1;
    const [upper, lower, hand, thigh, shin, foot] = ['UpperArm', 'LowerArm', 'Hand', 'UpperLeg', 'LowerLeg', 'Foot'].map((n) => at(side + n));
    const elbow = PARTS[4].joint[1];
    const limbs = [[BONE.ARM, upper, [s * 0.235, 1.43, 0], 'arm'], [BONE.FORE, lower, [s * 0.235, elbow, 0], 'fore'], [BONE.THIGH, thigh, [s * 0.1, 0.93, 0], 'thigh'], [BONE.SHIN, shin, [s * 0.1, 0.5, 0], 'shin']];
    for (const [part, ...rest] of limbs) list.push([part + k * 2, ...rest], [BONE.JOINT + part + k * 2, rest[0], rest[1], part === BONE.FORE ? 'arm' : rest[2]]);
    list.push([BONE.FIST + k, hand, [s * 0.235, elbow - 0.24, 0]], [BONE.FOOT + k, foot, [s * 0.1, 0.07, 0]]);
  });
  // Bandages and splints sit where the armour of the same limb does.
  [BONE.COLLAR, BONE.CHEST, BONE.PELVIS, 3, 5, 7, 9, 4, 6, 8, 10].forEach((host, i) => list.push([BONE.BAND + i, ...list.find((h) => h[0] === host).slice(1)]));
  return list;
})();
/** The mask is cut for the biggest heads: how wide it is over whatever is on one (`cut` in shared/wear.js), and the height of a brim that it goes under. */
const MASK = { bally: 0.9, three: 0.9, roll: 0.96, bonnet: 1, beanie: 0.96, flatcap: 0.93, rollers: 0.95, bucket: 0.92, helmet: 1.1, pigeon: 1, turban: 0.97, patka: 0.95, hijab: 1 };
const BRIM = { cap: 1.797, flatcap: 1.797, bucket: 1.797 };
const LIMB_BONES = [WOUND.BONE_ARM_R, WOUND.BONE_ARM_L, WOUND.BONE_LEG_R, WOUND.BONE_LEG_L];
/** Injuries of each region. */
const OF_REGION = Array.from({ length: REGION_COUNT }, (_, r) => INJURIES.reduce((all, j) => (j.region === r ? all | j.bit : all), 0));
/**
 * Bandages lie closer to the body than armour does. For each of the eleven: how much wider they have to be to go over the
 * same clothes, the slot of the armour over which they go, and how much wider that makes them.
 */
const OVER = [[1, 0, 0], [1.14, 1, 0.16], [1.14, 1, 0.18], [1.14, 2, 0.24], [1.14, 2, 0.24], [1.08, 3, 0.3], [1.08, 3, 0.3], [1.36, 2, 0.3], [1.36, 2, 0.3], [1.07, 3, 0.3], [1.07, 3, 0.3]];

const V = [0, 0, 0];
const ANY = [1, 1, 0];

/** How wide the pieces are on somebody: [sideways, front to back, metres further forward (a belly)] for each bone of the doll. */
function sizes({ fit, cut, hood }) {
  const out = Array.from({ length: BONES }, () => ANY);
  for (const [bone, , , place] of HANGS) {
    if (place === 'head') { const k = Math.max(MASK[cut] ?? 0.88, hood ? 1 : 0); out[bone] = [k, k, 0]; } else if (place) {
      const [side, front, back] = fit[place];
      out[bone] = [side, (front + back) / 2, ((front - back) / 2) * SIZES[place][5]];
    }
  }
  return out;
}

/** Bandages on nobody, to get the graphics card ready for whatever can be worn: see `wardrobe` in people.js. */
export function spare(kit, quality) {
  const mats = stuff(kit);
  const m = rigged(new Rig(BONES), new THREE.Sphere(), bandages(quality === 'ultra' ? 'high' : quality), mats.body);
  m.customDepthMaterial = mats.depth;
  m.castShadow = m.receiveShadow = true;
  return m;
}

export class Worn {
  /** look: what they are drawn with, see load.js. ground: the map's Ground, for what falls off. */
  constructor(kit, wearer, look, quality, group, sphere) {
    Object.assign(this, { wearer, quality: quality === 'ultra' ? 'high' : quality, group, sphere, key: 0, suit: null, mesh: null, aid: null, aided: 0, loose: [], mats: stuff(kit) });
    const { fit } = look;
    this.sizes = sizes(look);
    this.under = [BRIM[look.cut] || 0, 0, 0, fit.hem && fit.hem + 0.03];
    // Under a gown or a long coat nobody sees a bandage on the leg, only its knot would stick out.
    this.hidden = (fit.hem && fit.hem < 0.76 ? 3 << 5 : 0) | (fit.hem && fit.hem < 0.3 ? 3 << 9 : 0);
    this.rig = new Rig(BONES);
    this.rig.boneMatrices.fill(0);
  }

  /** out: what figure() has worked out. */
  update(f, out, dt, tied, ground) {
    const kit = f.kit || NO_KIT;
    const worn = f.worn || NO_KIT;
    let key = 0;
    for (let i = 0; i < 4; i++) key = key * 16 + kit[i] * 2 + (worn[i] ? 1 : 0);
    if (key !== this.key) this.#change(f, kit, worn, key);
    this.#bandage(f, kit, tied);
    if (this.suit || this.aided) this.#pose(out, kit);
    for (const l of this.loose) l.update(dt, ground);
  }

  #change(f, kit, worn, key) {
    this.key = key;
    const next = suit(this.wearer, kit, worn, this.quality, this.under);
    takeOff(this.suit);
    this.suit = next;
    if (this.mesh) this.mesh.visible = !!next;
    if (!next) return;
    if (!this.mesh) {
      this.mesh = this.#mesh(next.body);
      this.mesh.castShadow = true;
    }
    this.mesh.geometry = next.body;
  }

  #mesh(geometry) {
    const m = rigged(this.rig, this.sphere, geometry, this.mats.body);
    m.customDepthMaterial = this.mats.depth;
    m.receiveShadow = true;
    this.group.add(m);
    return m;
  }

  /** Which bandages and splints show: `aided` has a bit for each of the eleven. */
  #bandage(f, kit, tied) {
    const mended = f.mended | 0;
    let show = 0;
    for (let r = 0; r < REGION_COUNT; r++) {
      const part = r < 3 ? 0 : r * 2 - 3;
      const gone = r === 0 ? f.off & 1 : part && f.off & (1 << part);
      if (!gone && (mended & OF_REGION[r] || tied & (1 << r))) show |= 1 << r;
    }
    for (let i = 0; i < 4; i++) if (mended & LIMB_BONES[i] && !(f.off & (3 << (3 + i * 2)))) show |= 1 << (7 + i);
    show &= ~this.hidden;
    this.aided = show;
    if (show && !this.aid) this.aid = this.#mesh(bandages(this.quality));
    if (this.aid) this.aid.visible = show !== 0;
  }

  #pose(out, kit) {
    const m = this.rig.boneMatrices;
    for (const [bone, by, p] of HANGS) {
      const size = this.sizes[bone];
      let wide = size[0];
      let deep = size[1];
      const b = bone - BONE.BAND;
      if (b >= 0) {
        if (!(this.aided & (1 << b))) { m.fill(0, bone * 16, bone * 16 + 15); continue; }
        const k = OVER[b][0] + (kit[OVER[b][1]] ? OVER[b][2] : 0);
        wide *= k;
        deep *= k;
      }
      const o = bone * 16;
      const a = by * 12;
      // Shapes are stored as seen from the origin of their bone.
      for (let k = 0; k < 3; k++) V[k] = ORIGIN[bone][k] - p[k];
      V[2] += size[2];
      for (let r = 0; r < 3; r++) {
        const x = out[a + r * 3];
        const y = out[a + r * 3 + 1];
        const z = out[a + r * 3 + 2];
        m[o + r] = x * wide;
        m[o + 4 + r] = y;
        m[o + 8 + r] = z * deep;
        m[o + 12 + r] = out[a + 9 + r] + x * V[0] + y * V[1] + z * V[2];
      }
      m[o + 15] = 1;
    }
    this.rig.boneTexture.needsUpdate = true;
  }

  /** A piece is knocked off. */
  drop(e) {
    this.loose = this.loose.filter((l) => l.made);
    this.loose.push(new Loose(this.wearer, e.r, e.w, e.d, this.rig.boneMatrices, this.mats, this.group, this.quality));
  }

  dispose() {
    takeOff(this.suit);
    for (const l of this.loose) l.dispose();
    this.rig.dispose();
  }
}
