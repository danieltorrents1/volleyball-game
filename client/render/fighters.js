// The characters. One fighter is one skinned mesh plus one outline mesh, moved by a table of matrices
// that this file writes itself: the eleven body parts come straight from the view, everything else
// (hands, boots, face, coat tails, stumps) is posed here. No allocation per frame.
import { ANKLE, HAND, PARTS, PART_COUNT, clamp, lerp } from '../../shared/constants.js';
import { NO_KIT } from '../../shared/gear.js';
import { INJURIES, REGION_COUNT, WOUND } from '../../shared/injury.js';
import { WEAPON_LIST } from '../../shared/weapons.js';
import { THREE } from './kit.js';
import { BONE, BONES, ORIGIN } from './doll.js';
import { MOUTH, expression } from './faces.js';
import { mark, materials } from './fighter-paint.js';
import { Loose, suit, takeOff } from './armour.js';
import { dress, dressings, undress } from './fighter-looks.js';
import { L, Rig, copy, hanger, hide, place, rigged, turn } from './fighter-rig.js';

export { BirdView } from './pigeon.js';
export { portrait } from './portrait.js';

const HOST = new Int8Array(BONES);
for (let b = BONE.EYE; b <= BONE.HAT; b++) HOST[b] = BONE.HEAD;
HOST[BONE.TIE] = HOST[BONE.CAPE] = HOST[BONE.COLLAR] = BONE.CHEST;
HOST[BONE.LIP] = BONE.HEAD;
[BONE.JOINT, 1, 2, 3, 5, 7, 9].forEach((host, r) => (HOST[BONE.BAND + r] = host));
[4, 6, 8, 10].forEach((host, i) => (HOST[BONE.SPLINT + i] = host));
HOST[BONE.TAIL] = HOST[BONE.TAIL + 1] = BONE.PELVIS;
PARTS.forEach((p, i) => {
  if (p.parent < 0) return;
  HOST[BONE.STUMP + i] = i;
  HOST[BONE.SOCKET + i] = p.parent;
});
const attach = hanger(ORIGIN, HOST);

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

/**
 * How cloth hangs. lo and hi: how far it can swing forwards (-) and back (+), so that it stays out of the body;
 * side: the same to the sides; drag: how much speed lifts it; pull and calm: how fast it follows and settles.
 */
const CLOTH = {
  tie: { lo: -1.1, hi: 0, side: 0.45, drag: 0.16, pull: 130, calm: 7 },
  tail: { lo: 0, hi: 1.15, side: 0.16, drag: 0.15, pull: 110, calm: 8 },
  cape: { lo: 0, hi: 1.05, side: 0.12, drag: 0.13, pull: 80, calm: 8 },
  hat: { hi: 0.13, drag: 0.55, pull: 190, calm: 11 },
};
const SURGE = new Float32Array(9); // how much the speeds of head, chest and pelvis changed in this frame

/** One step of a damped spring at s[i] (angle) and s[i + 1] (speed). */
function settle(s, i, goal, c, push, h) {
  s[i + 1] += push + ((goal - s[i]) * c.pull - s[i + 1] * c.calm) * h;
  s[i] += s[i + 1] * h;
}

/** Swings a cloth that hangs from body part `host` (chest or pelvis) towards where gravity and speed drag it. */
function swing(s, m, host, go, c, lo, hi, h) {
  const o = host * 16;
  const x = -go[host * 3] * c.drag;
  const y = -1 - go[host * 3 + 1] * c.drag;
  const z = -go[host * 3 + 2] * c.drag;
  const dx = m[o] * x + m[o + 1] * y + m[o + 2] * z;
  const dy = Math.max(0.3, -(m[o + 4] * x + m[o + 5] * y + m[o + 6] * z));
  const dz = m[o + 8] * x + m[o + 9] * y + m[o + 10] * z;
  settle(s, 0, clamp(Math.atan2(-dz, dy), lo, hi), c, 0, h);
  settle(s, 2, clamp(Math.atan2(dx, dy), -c.side, c.side), c, 0, h);
  if (s[0] < lo || s[0] > hi) {
    s[0] = clamp(s[0], lo, hi);
    s[1] *= -0.2;
  }
}

/** How far a thigh points back from the pelvis, in radians. */
function behind(m, thigh) {
  const t = thigh * 16 + 4;
  const p = BONE.PELVIS * 16;
  return Math.atan2(m[t] * m[p + 8] + m[t + 1] * m[p + 9] + m[t + 2] * m[p + 10], Math.max(0.1, m[t] * m[p + 4] + m[t + 1] * m[p + 5] + m[t + 2] * m[p + 6]));
}

const FACE = {};
const MOOD = {};

/** Broken limbs in the order of the splints, and every injury that breaks something. */
const LIMB_BONES = [WOUND.BONE_ARM_R, WOUND.BONE_ARM_L, WOUND.BONE_LEG_R, WOUND.BONE_LEG_L];
const BROKEN = LIMB_BONES.reduce((all, bit) => all | bit, WOUND.RIBS);
/** Injuries of each region. */
const OF_REGION = Array.from({ length: REGION_COUNT }, (_, r) => INJURIES.reduce((all, j) => (j.region === r ? all | j.bit : all), 0));
/** The slot of armour over each region's bandage and how much wider that makes it: 0 = leaves it as it is. */
const OVER = [[0, 0], [1, 0.16], [1, 0.18], [2, 0.24], [2, 0.24], [3, 0.3], [3, 0.3]];
/** Seconds a wound takes to soak everything round it. */
const SOAKS = 9;
/** Height of the ground under a point, for whatever falls. */
const NOWHERE = () => -1e9;

export class FighterView {
  constructor(kit, f, { gore = 'red', quality = 'high' } = {}) {
    this.id = f.id;
    this.wearer = { color: f.color, hat: f.hat, skin: f.skin, team: f.team };
    this.mats = materials(kit, gore);
    const look = dress(f, gore, quality);
    this.look3d = look;
    this.size = look.size;
    this.top = look.top; // of the hat, in metres, standing straight
    this.rig = new Rig(BONES);
    this.group = new THREE.Group();
    this.sphere = new THREE.Sphere(new THREE.Vector3(), 1.6);
    this.body = this.#mesh(look.body, this.mats.body);
    this.body.customDepthMaterial = this.mats.depth;
    this.body.castShadow = this.body.receiveShadow = true;
    this.line = this.#mesh(look.line, this.mats.line);
    this.stumps = null;
    this.quality = quality;
    this.aid = null; // bandages, moustache and monocle: made when first needed
    this.suit = null; // armour
    this.suitKey = 0;
    this.loose = [];
    this.floor = NOWHERE;
    this.soak = new Float32Array(REGION_COUNT); // how far blood has spread, 0 to 1
    this.tied = 0; // regions whose artery has been tied off
    this.dressed = -1;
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
    this.hair = look.key === 'mohawk';
    // Swinging cloth, each as angle and speed about x and then z.
    this.tie = new Float32Array(4);
    this.cape = new Float32Array(4);
    this.tails = [new Float32Array(4), new Float32Array(4)];
    this.hat = new Float32Array(6); // the same, then height and speed of a hop
    this.was = new Float32Array(9).fill(NaN); // last places of head, chest and pelvis
    this.go = new Float32Array(9); // their speeds, smoothed
  }

  #mesh(geometry, material) {
    const m = rigged(this.rig, this.sphere, geometry, material);
    this.group.add(m);
    return m;
  }

  event(e) {
    if (e.f !== this.id) return;
    if (e.k === 'gear') {
      this.loose = this.loose.filter((l) => l.made);
      this.loose.push(new Loose(this.wearer, e.r, e.w, e.d, this.rig.boneMatrices, this.mats, this.group, this.quality));
    } else if (e.k === 'aid' && e.r >= 0) this.tied |= 1 << e.r;
    else if (e.k === 'injury' && e.j === 0) this.tied &= ~(1 << e.r);
    if (e.k === 'hit' && e.part >= 0) {
      this.flash[e.part] = 1;
      this.wince = 0.42;
      if (e.part === 0 && !this.hair) this.hat[5] = 0.75;
    }
  }

  update(f, view) {
    const m = this.rig.boneMatrices;
    const dt = view.dt;
    const time = view.time + this.seed;
    const kit = f.kit || NO_KIT;
    this.#wear(f, kit);
    this.#body(f, m, time, dt);
    if (f.off !== this.off) this.#cuts(f, m);
    this.#joints(f, m);
    this.#hands(f, m);
    this.#feet(f, m, view.ground);
    this.#head(f, m, time, dt);
    this.#cloth(f, m, dt, kit);
    this.#aid(f, m, kit);
    this.#stains(f, m, dt);
    const line = f.protect && Math.sin(time * 14) > -0.2 ? this.mats.halo : f.nerve > 0 ? this.mats.gold : this.mats.line;
    this.line.material = line;
    if (this.suit) this.steel[1].material = line;
    if (this.aid) this.aid[1].material = line;
    if (this.loose.length) {
      if (view.ground !== this.ground) {
        this.ground = view.ground;
        this.floor = view.ground ? (x, y, z) => (floorUnder(this.ground, x, y, z), FLOOR.y) : NOWHERE;
      }
      for (const l of this.loose) l.update(dt, this.floor);
    }
    this.rig.boneTexture.needsUpdate = true;
  }

  /** Puts armour on and takes it off again: one mesh and its outline for the whole kit. */
  #wear(f, kit) {
    const worn = f.worn || NO_KIT;
    let key = 0;
    for (let i = 0; i < 4; i++) key = key * 16 + kit[i] * 2 + (worn[i] ? 1 : 0);
    if (key === this.suitKey) return;
    this.suitKey = key;
    const next = suit(f, kit, worn, this.quality);
    takeOff(this.suit);
    this.suit = next;
    if (this.steel) for (const s of this.steel) s.visible = !!next;
    if (!next) return;
    if (!this.steel) {
      this.steel = [this.#mesh(next.body, this.mats.body), this.#mesh(next.line, this.mats.line)];
      this.steel[0].customDepthMaterial = this.mats.depth;
      this.steel[0].castShadow = this.steel[0].receiveShadow = true;
    }
    this.steel[0].geometry = next.body;
    this.steel[1].geometry = next.line;
  }

  /** Bandages on whatever has been seen to, and the face of a stiff upper lip. */
  #aid(f, m, kit) {
    const mended = f.mended | 0;
    let show = f.nerve > 0 ? 1 << 12 : 0;
    for (let r = 0; r < REGION_COUNT; r++) {
      const part = r < 3 ? 0 : r * 2 - 3;
      const gone = r ? part && f.off & (1 << part) : f.off & 1;
      if (!gone && (mended & OF_REGION[r] || this.tied & (1 << r))) show |= 1 << r;
    }
    for (let i = 0; i < 4; i++) if (mended & LIMB_BONES[i] && !(f.off & (3 << (3 + i * 2)))) show |= 1 << (7 + i);
    if (show && !this.aid) {
      const [body, line] = dressings(this.look3d);
      this.aid = [this.#mesh(body, this.mats.body), this.#mesh(line, this.mats.line)];
      this.aid[0].receiveShadow = true;
    }
    if (show !== this.dressed) {
      this.dressed = show;
      if (this.aid) for (const a of this.aid) a.visible = show !== 0;
      for (let i = 0; i < 11; i++) if (!(show & (1 << i))) hide(m, BONE.BAND + i);
      if (!(show & (1 << 12))) hide(m, BONE.LIP);
    }
    if (!show) return;
    if (show & (1 << 12)) attach(m, BONE.LIP);
    for (let i = 0; i < 11; i++) {
      if (!(show & (1 << i))) continue;
      // Whoever wears armour is bandaged over it.
      let wide = 1;
      if (i < 7) {
        const w = kit[OVER[i][0]];
        if (OVER[i][1] && w > (i > 2 ? 1 : 0)) wide += OVER[i][1];
      } else if (kit[i < 9 ? 2 : 3]) wide = 1.3;
      attach(m, BONE.BAND + i, turn(0, 0, 0, wide, 1, wide));
    }
  }

  /** Blood spreads from every wound that gushes, and stays in the clothes until its owner is well again. */
  #stains(f, m, dt) {
    const { soak } = this;
    const gush = f.gush | 0;
    const wounds = f.wounds | 0;
    if (f.alive && !gush && f.blood >= 99.5 && !wounds) {
      soak.fill(0);
      this.tied = 0;
    }
    let any = 0;
    for (let r = 0; r < REGION_COUNT; r++) {
      if (gush & (1 << r)) soak[r] = Math.min(1, Math.max(soak[r], 0.12) + dt / SOAKS);
      any += soak[r];
    }
    const eye = f.doll && f.doll[0] === 2;
    const sore = wounds & BROKEN;
    // Body parts, eyelids and joints are written afresh in every frame, so there is nothing to wipe off.
    if (!any && !eye && !sore) return;
    if (eye) {
      mark(m, BONE.HEAD, 1, 0, 3);
      mark(m, BONE.LID, 1, 0, 2);
    }
    const [neck, , gut] = soak;
    if (neck) mark(m, BONE.JOINT, -0.35, 0.35);
    // One stretch per part: a cut throat covers the chest from above, a gut wound the lower half.
    const broken = sore & WOUND.RIBS ? 1 : 0;
    if (neck) mark(m, BONE.CHEST, 0.15 - neck * 0.26, 0.35, broken);
    else if (gut) mark(m, BONE.CHEST, -0.35, -0.2 + gut * 0.15, broken);
    else if (broken) mark(m, BONE.CHEST, 1, 0, 1);
    if (gut) mark(m, BONE.PELVIS, 0.08 - gut * 0.18, 0.35);
    for (let k = 0; k < 2; k++) {
      const arm = soak[3 + k];
      const leg = soak[5 + k];
      const a = k * 2;
      const armBroken = sore & LIMB_BONES[k] ? 1 : 0;
      const legBroken = sore & LIMB_BONES[2 + k] ? 1 : 0;
      if (arm) {
        mark(m, BONE.ARM + a, -0.35, -0.11 + arm * 0.24);
        mark(m, BONE.JOINT + 4 + a, -0.35, 0.35);
      }
      if (arm || armBroken) mark(m, BONE.FORE + a, arm ? 0.1 - arm * 0.22 : 1, arm ? 0.35 : 0, armBroken);
      const high = Math.max(leg, gut * 0.3);
      if (leg) mark(m, BONE.THIGH + a, 0.02 - leg * 0.27, 0.05 + leg * 0.12);
      else if (gut > 0.4) mark(m, BONE.THIGH + a, 0.24 - high * 0.4, 0.35);
      if (leg > 0.6) mark(m, BONE.JOINT + 8 + a, -0.35, 0.35);
      if (leg > 0.6 || legBroken) mark(m, BONE.SHIN + a, leg > 0.6 ? 0.22 - (leg - 0.6) * 0.7 : 1, leg > 0.6 ? 0.35 : 0, legBroken);
    }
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
    MOOD.alive = f.alive;
    MOOD.dead = f.dead;
    MOOD.down = f.down;
    MOOD.flying = f.dash;
    MOOD.stun = f.stun;
    MOOD.guard = f.guard > 0;
    MOOD.fierce = f.strike || f.charge > 0.12;
    MOOD.wince = this.wince > 0;
    MOOD.tired = f.puff < 14;
    MOOD.happy = !!f.happy;
    MOOD.sever = f.off & 1 ? 1.1 : 0.35;
    MOOD.butt = !!f.butt;
    MOOD.proud = f.nerve > 0;
    MOOD.pain = !!f.gush || (f.wounds & ~f.mended & BROKEN) !== 0;
    const e = expression(FACE, MOOD);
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
  }

  /** Coat tails, capes, ties and hats lag behind the body. */
  #cloth(f, m, dt, kit) {
    const h = Math.min(dt, 0.05);
    const { was, go, hat } = this;
    const k = 1 - Math.exp(-h * 16);
    for (let i = 0; i < 9; i++) {
      const at = m[((i / 3) | 0) * 16 + 12 + (i % 3)];
      const step = at - was[i];
      was[i] = at;
      // Somebody who just appeared, or was put somewhere else, does not count as fast.
      const v = h > 0 && Math.abs(step) < 0.8 ? clamp(step / h, -9, 9) : go[i];
      const more = (v - go[i]) * k;
      go[i] += more;
      SURGE[i] = more;
    }
    const limp = f.down || !f.alive;
    swing(this.tie, m, BONE.CHEST, go, CLOTH.tie, limp ? -0.15 : CLOTH.tie.lo, 0, h);
    // Armour holds the tie down, and pushes out what hangs over the back.
    if (kit[1]) hide(m, BONE.TIE);
    else attach(m, BONE.TIE, turn(this.tie[0], 0, this.tie[2]));
    if (kit[0] === 1 && !(f.off & 1)) copy(m, BONE.COLLAR, BONE.JOINT);
    else attach(m, BONE.COLLAR);
    const back = kit[1] > 1 ? -0.028 : 0;
    let kick = 0;
    for (let s = 0; s < 2; s++) {
      // A thigh that swings back takes the coat tail along instead of poking through it.
      const push = f.off & (1 << (7 + s * 2)) ? 0 : clamp(behind(m, 7 + s * 2), 0, 1.2);
      kick = Math.max(kick, push);
      swing(this.tails[s], m, BONE.PELVIS, go, CLOTH.tail, push * 0.9, limp ? Math.max(0.12, push) : CLOTH.tail.hi, h);
      attach(m, BONE.TAIL + s, turn(this.tails[s][0], 0, this.tails[s][2]), 0, 0, back);
    }
    swing(this.cape, m, BONE.CHEST, go, CLOTH.cape, kick * 0.22, limp ? 0.12 : CLOTH.cape.hi, h);
    attach(m, BONE.CAPE, turn(this.cape[0], 0, this.cape[2]), 0, 0, back);

    // The hat leans against every change of speed, and jumps when its owner is hit on the head.
    const give = this.hair ? 0.4 : 1;
    const dx = m[0] * SURGE[0] + m[1] * SURGE[1] + m[2] * SURGE[2];
    const dz = m[8] * SURGE[0] + m[9] * SURGE[1] + m[10] * SURGE[2];
    settle(hat, 0, 0, CLOTH.hat, -dz * CLOTH.hat.drag * give, h);
    settle(hat, 2, 0, CLOTH.hat, dx * CLOTH.hat.drag * give, h);
    hat[0] = clamp(hat[0], -CLOTH.hat.hi, CLOTH.hat.hi);
    hat[2] = clamp(hat[2], -CLOTH.hat.hi, CLOTH.hat.hi);
    hat[5] -= 9.8 * h;
    hat[4] += hat[5] * h;
    if (hat[4] <= 0) {
      hat[4] = 0;
      hat[5] = Math.max(0, hat[5] * -0.3 - 0.1);
    }
    attach(m, BONE.HAT, turn(hat[0], 0, hat[2]), 0, hat[4], 0);
  }

  /** The look is shared with whoever dresses the same, and only borrowed. */
  dispose() {
    this.rig.dispose();
    takeOff(this.suit);
    for (const l of this.loose) l.dispose();
    undress(this.look3d);
  }
}
