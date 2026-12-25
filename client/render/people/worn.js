// Armour, bandages and splints. The pieces of armour.js are drawn for limbs that hang straight down at rest, on bones of their own
// (doll.js); here each of those follows the bone of the skeleton that carries it.
import { HATS, PARTS } from '../../../shared/constants.js';
import { NO_KIT } from '../../../shared/gear.js';
import { INJURIES, REGION_COUNT, WOUND } from '../../../shared/injury.js';
import { SKELETON } from '../../../shared/skeleton.js';
import { Loose, suit, takeOff } from '../armour.js';
import { BONE, BONES, ORIGIN } from '../doll.js';
import { dressings, palette } from '../fighter-looks.js';
import { materials } from '../fighter-paint.js';
import { Rig, rigged } from './rig.js';

/** [bone of the armour, bone that carries it, the same point of both at rest with hanging arms]. */
const HANGS = (() => {
  const at = (name) => SKELETON.findIndex((b) => b.name === name);
  const list = [[BONE.HEAD, at('Head'), [0, 1.53, 0]], [BONE.CHEST, at('UpperTorso'), [0, 1.22, 0]], [BONE.PELVIS, at('LowerTorso'), [0, 0.99, 0]]];
  ['Right', 'Left'].forEach((side, k) => {
    const s = k ? 1 : -1;
    const [upper, lower, hand, thigh, shin, foot] = ['UpperArm', 'LowerArm', 'Hand', 'UpperLeg', 'LowerLeg', 'Foot'].map((n) => at(side + n));
    const elbow = PARTS[4].joint[1];
    list.push([3 + k * 2, upper, [s * 0.235, 1.43, 0]], [4 + k * 2, lower, [s * 0.235, elbow, 0]], [7 + k * 2, thigh, [s * 0.1, 0.93, 0]], [8 + k * 2, shin, [s * 0.1, 0.5, 0]]);
    list.push([BONE.HAND + k, hand, [s * 0.235, elbow - 0.24, 0]], [BONE.FIST + k, hand, [s * 0.235, elbow - 0.24, 0]], [BONE.FOOT + k, foot, [s * 0.1, 0.07, 0]]);
    for (const [part, bone, p] of [[3, upper, [s * 0.235, 1.43, 0]], [4, lower, [s * 0.235, elbow, 0]], [7, thigh, [s * 0.1, 0.93, 0]], [8, shin, [s * 0.1, 0.5, 0]]]) list.push([BONE.JOINT + part + k * 2, bone, p]);
  });
  for (const b of [BONE.JOINT, BONE.COLLAR]) list.push([b, at('Neck'), [0, 1.47, 0]]);
  // Bandages and splints sit where the armour of the same limb does.
  [BONE.COLLAR, BONE.CHEST, BONE.PELVIS, 3, 5, 7, 9, 4, 6, 8, 10].forEach((host, i) => list.push([BONE.BAND + i, ...list.find((h) => h[0] === host).slice(1)]));
  return list;
})();
/** The mask is cut for the biggest heads: how wide it is on each, over whatever hat they wear. */
const SNUG = { hood: 1, hijab: 1, parka: 1.08, helmet: 1.1, turban: 0.97, beanie: 0.96, nan: 0.95, gaffer: 0.93, bucket: 0.92 };
/** Under these clothes nobody sees a bandage on the thigh, only its knot would stick out. */
const LONG = ['parka', 'nan', 'kurta', 'thobe', 'auntie', 'adeer'];
const THIGHS = (1 << 5) | (1 << 6);
const LIMB_BONES = [WOUND.BONE_ARM_R, WOUND.BONE_ARM_L, WOUND.BONE_LEG_R, WOUND.BONE_LEG_L];
/** Injuries of each region. */
const OF_REGION = Array.from({ length: REGION_COUNT }, (_, r) => INJURIES.reduce((all, j) => (j.region === r ? all | j.bit : all), 0));
/** The slot of armour over each region's bandage and how much wider that makes it: 0 = leaves it as it is. */
const OVER = [[0, 0], [1, 0.16], [1, 0.18], [2, 0.24], [2, 0.24], [3, 0.3], [3, 0.3], [2, 0.3], [2, 0.3], [3, 0.3], [3, 0.3]];
const lint = new Map(); // quality -> the cut of all bandages, the same for everybody

const V = [0, 0, 0];
const NOWHERE = () => -1e9;

export class Worn {
  constructor(kit, wearer, quality, group, sphere) {
    Object.assign(this, { wearer, quality: quality === 'ultra' ? 'high' : quality, group, sphere, key: 0, suit: null, mesh: null, aid: null, aided: 0, loose: [], mats: materials(kit, 'red') });
    const look = HATS[wearer.hat]?.key;
    this.snug = SNUG[look] ?? 0.88;
    this.hidden = LONG.includes(look) ? THIGHS : 0;
    this.rig = new Rig(BONES);
    this.rig.boneMatrices.fill(0);
  }

  /** out: what figure() has worked out. */
  update(f, out, dt, tied) {
    const kit = f.kit || NO_KIT;
    const worn = f.worn || NO_KIT;
    let key = 0;
    for (let i = 0; i < 4; i++) key = key * 16 + kit[i] * 2 + (worn[i] ? 1 : 0);
    if (key !== this.key) this.#change(f, kit, worn, key);
    this.#bandage(f, kit, tied);
    if (this.suit || this.aided) this.#pose(out, kit);
    for (const l of this.loose) l.update(dt, NOWHERE);
  }

  #change(f, kit, worn, key) {
    this.key = key;
    const next = suit(f, kit, worn, this.quality);
    takeOff(this.suit);
    this.suit = next;
    if (this.mesh) this.mesh.visible = !!next;
    if (!next) return;
    if (!this.mesh) {
      this.mesh = rigged(this.rig, this.sphere, next.body, this.mats.body);
      this.mesh.castShadow = this.mesh.receiveShadow = true;
      this.group.add(this.mesh);
    }
    this.mesh.geometry = next.body;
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
    if (show && !this.aid) {
      let g = lint.get(this.quality);
      if (!g) lint.set(this.quality, (g = dressings({ key: 'trim', quality: this.quality, colors: palette(this.wearer, 'trim', false) })[0]));
      this.aid = rigged(this.rig, this.sphere, g, this.mats.body);
      this.aid.receiveShadow = true;
      this.group.add(this.aid);
    }
    if (this.aid) this.aid.visible = show !== 0;
  }

  #pose(out, kit) {
    const m = this.rig.boneMatrices;
    for (const [bone, by, p] of HANGS) {
      let wide = bone === BONE.HEAD ? this.snug : 1;
      const b = bone - BONE.BAND;
      if (b >= 0 && b < 11) {
        if (!(this.aided & (1 << b))) { m.fill(0, bone * 16, bone * 16 + 15); continue; }
        wide = (b > 2 && b < 7 ? 1.18 : 1) + (kit[OVER[b][0]] ? OVER[b][1] : 0); // over loose cloth, and over armour
      }
      const o = bone * 16;
      const a = by * 12;
      // Shapes are stored as seen from the origin of their bone.
      for (let k = 0; k < 3; k++) V[k] = ORIGIN[bone][k] - p[k];
      for (let r = 0; r < 3; r++) {
        const x = out[a + r * 3];
        const y = out[a + r * 3 + 1];
        const z = out[a + r * 3 + 2];
        m[o + r] = x * wide;
        m[o + 4 + r] = y;
        m[o + 8 + r] = z * wide;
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
    for (const l of this.loose) l.dispose?.();
    this.rig.dispose();
  }
}
