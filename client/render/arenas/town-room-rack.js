// The west wall of a room under Boarded Row: what somebody has put away hangs there, the very things they fight with, for all to
// see. Weapons in a row at the height of the eyes, armour on stands below; whatever is too long for the board leans beside it.
import { HOUSE } from '../../../shared/trade.js';
import { GEAR, SLOTS } from '../../../shared/gear.js';
import { WEAPON_LIST } from '../../../shared/weapons.js';
import { suit, takeOff } from '../armour.js';
import { ORIGIN } from '../doll.js';
import { THREE } from '../kit.js';
import { showpiece } from '../weapons.js';
import { HALF_PI, block, strut } from './town-homes-tools.js';
import { west } from './town-room-things.js';

const PLACES = HOUSE.find((h) => h.key === 'shelves').does;
/** Per level: how wide the board is, and its colours. */
const BOARD = [
  { w: 1.7 }, { w: 2.3 },
  { w: 2.9, back: '#a8845a', edge: '#8a6844', mat: 'wood' },
  { w: 3.5, back: '#7a4f2e', edge: '#c8965a', mat: 'wood' },
  { w: 3.8, back: '#1f3a40', edge: '#c8a24a', mat: 'metal' },
];
const MIDDLE = -0.2; // of the board, along the wall: the telly needs the other corner
const [EYE, SHELF] = [1.72, 0.2]; // heights: middle of the weapons, and what the armour stands on
const HIGH = 0.76; // no stand is higher than this
/** Which way the tip points on the wall: 1 up, -1 down, 0 to the side. */
const WAY = { axe: 1, musket: 1, shotgun: 1, smg: 1, pike: 1, pistol: 0 };

/** The geometry of a thing, upright, its front to +z. */
function weapon(kit, key) {
  const g = showpiece(kit, key).body.clone();
  const way = WAY[key] ?? -1;
  g.applyMatrix4(new THREE.Matrix4().makeRotationZ(way * HALF_PI).multiply(new THREE.Matrix4().makeRotationX(HALF_PI)));
  // Something with arms to both sides hangs with them flat on the wall.
  g.computeBoundingBox();
  const { min, max } = g.boundingBox;
  if (max.z - min.z > max.x - min.x) g.rotateY(HALF_PI);
  return g;
}
function armour(slot, n, quality) {
  const kit = [0, 0, 0, 0];
  kit[slot] = n;
  const made = suit({ color: 0, team: -1 }, kit, [true, true, true, true], quality);
  const { position, normal, glow, color, skinIndex } = made.body.attributes;
  const [pos, nor] = [new Float32Array(position.count * 3), new Float32Array(position.count * 3)];
  for (let i = 0; i < position.count; i++) {
    const o = ORIGIN[skinIndex.getX(i)];
    for (let k = 0; k < 3; k++) {
      pos[i * 3 + k] = position.getComponent(i, k) + o[k];
      nor[i * 3 + k] = normal.getComponent(i, k);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', color.clone());
  g.setAttribute('glow', glow.clone());
  g.setIndex(made.body.index.clone());
  takeOff(made);
  return g;
}

/** What a key of a weapon or a piece of armour looks like, or null if there is no such thing. */
function thing(kit, key, quality) {
  let g = null;
  const slot = SLOTS.findIndex((s) => GEAR[s].some((p, n) => n && p.key === key));
  if (slot >= 0) g = armour(slot, GEAR[SLOTS[slot]].findIndex((p) => p.key === key), quality);
  else if (WEAPON_LIST.some((w) => w.key === key && w.kind !== 'fists')) g = weapon(kit, key);
  if (!g) return null;
  g.computeBoundingBox();
  const { min, max } = g.boundingBox;
  return { key, g, slot, half: [(max.x - min.x) / 2, (max.y - min.y) / 2, (max.z - min.z) / 2], mid: [(max.x + min.x) / 2, (max.y + min.y) / 2, (max.z + min.z) / 2] };
}

/** The tallest in the middle, the others to both sides of it. */
const crown = (list) => {
  const out = [];
  [...list].sort((a, b) => b.half[1] - a.half[1]).forEach((t, i) => (i % 2 ? out.push(t) : out.unshift(t)));
  return out;
};

/** Spreads things over a board of width w: their middles along it, and how much smaller they have to be to fit. */
function spread(list, w) {
  const need = list.reduce((n, t) => n + t.half[0] * 2, 0);
  const k = Math.min(1, (w - 0.05 * (list.length + 1)) / need);
  const gap = (w - need * k) / (list.length + 1);
  let x = -w / 2;
  return list.map((t) => {
    x += gap + t.half[0] * k;
    const at = { ...t, x: MIDDLE + x, k };
    x += t.half[0] * k;
    return at;
  });
}

const FREE = { half: [0.13, 0.2, 0.1], free: true };

/** Draws board, hooks and stands into f. Answers with the things themselves: [{ g, m }], m = where in the room. */
export function rack(f, kit, level, stash, quality) {
  const { w, back, edge, mat } = BOARD[level];
  const all = stash.slice(0, PLACES[level]).map((key) => thing(kit, key, quality)).filter(Boolean);
  const long = all.filter((t) => t.half[1] > 0.7);
  const free = Math.max(0, PLACES[level] - stash.length);
  const up = spread(crown([...all.filter((t) => t.slot < 0 && !long.includes(t)), ...Array(Math.ceil(free * 0.55)).fill(FREE)]), w - 0.1);
  const down = spread(crown([...all.filter((t) => t.slot >= 0).map((t) => ({ ...t, half: t.half.map((h) => h * Math.min(1, HIGH / 2 / t.half[1])), s: Math.min(1, HIGH / 2 / t.half[1]) })), ...Array(free - Math.ceil(free * 0.55)).fill(FREE)]), w - 0.1);
  const out = [];
  const wall = new THREE.Matrix4().makeRotationY(HALF_PI).setPosition(-3.4, 0, 0); // the same frame as west()
  const put = (t, x, y, z, k = 1, lean = 0) => {
    const m = wall.clone().multiply(new THREE.Matrix4().makeRotationZ(lean).setPosition(x, y, z)).multiply(new THREE.Matrix4().makeScale(k, k, k)).multiply(new THREE.Matrix4().makeTranslation(-t.mid[0], -t.mid[1], -t.mid[2]));
    out.push({ g: t.g, m });
  };
  west(f, () => {
    const [x0, x1] = [MIDDLE - w / 2, MIDDLE + w / 2];
    const top = 2.46;
    if (level < 2) {
      // A plank on two crates, and nails.
      for (const x of [x0 + 0.25, x1 - 0.25]) f.box(0.34, SHELF - 0.02, 0.3, '#a8845a', { mat: 'wood', p: [x, (SHELF - 0.02) / 2, 0.2], bevel: 0 });
      f.box(w, 0.035, 0.32, '#8a6844', { mat: 'wood', p: [MIDDLE, SHELF - 0.018, 0.19], bevel: 0 });
      if (level) for (const y of [1.28, 2.16]) f.box(w, 0.13, 0.03, '#94724c', { mat: 'wood', p: [MIDDLE, y, 0.017], bevel: 0 });
    } else {
      block(f, x0, x1, SHELF, top, 0, 0.035, back, { mat: level > 3 ? 'paint' : 'wood' });
      if (level < 4) for (let i = 1; i < 4; i++) f.box(w, 0.012, 0.006, edge, { p: [MIDDLE, SHELF + (i * (top - SHELF)) / 4 + 0.05, 0.037], bevel: 0 });
      for (const x of [x0, x1]) block(f, x - 0.03, x + 0.03, 0, top + 0.03, 0, level > 2 ? 0.34 : 0.1, edge, { mat });
      block(f, x0, x1, top, top + 0.05, 0, level > 2 ? 0.3 : 0.1, edge, { mat });
      block(f, x0, x1, SHELF - 0.05, SHELF, 0, 0.36, edge, { mat });
      if (level > 2) {
        block(f, x0, x1, 1.0, 1.03, 0.035, 0.1, edge, { mat });
        block(f, x0 + 0.03, x1 - 0.03, 0, SHELF - 0.05, 0.02, 0.3, back, { mat: 'wood' });
      }
      if (level > 3) {
        // Lit like in a museum, and lit from below as well.
        block(f, x0 + 0.06, x1 - 0.06, top - 0.03, top, 0.2, 0.25, '#ffe6b0', { glow: 1.7 });
        block(f, x0 + 0.06, x1 - 0.06, 0.985, 1.0, 0.06, 0.09, '#ffe6b0', { glow: 1.6 });
        for (let i = 0; i < 9; i++) f.box(0.05, 0.05, 0.02, '#e8c060', { mat: 'metal', p: [x0 + ((i + 0.5) * w) / 9, top + 0.025, 0.31], r: [0, 0, 0.785], bevel: 0 });
      }
    }
    const z = level < 2 ? 0.03 : 0.04;
    for (const t of up) {
      if (t.free) {
        // Two nails, waiting.
        for (const s of [-1, 1]) strut(f, [t.x + s * 0.05, EYE + 0.24, z], [t.x + s * 0.05, EYE + 0.27, z + 0.07], 0.008, level > 3 ? '#e8c060' : '#9aa0a6', { mat: 'metal', seg: 4 });
        continue;
      }
      put(t, t.x, EYE, z + t.half[2] + 0.004, t.k);
      const y = EYE + t.half[1] * t.k * 0.55;
      for (const s of t.half[1] > 0.2 ? [-1, 1] : [0]) strut(f, [t.x + s * 0.03, y, z], [t.x + s * 0.03, y + 0.01, z + t.half[2] * 2 + 0.03], 0.007, level > 3 ? '#e8c060' : '#9aa0a6', { mat: 'metal', seg: 4 });
    }
    for (const t of down) {
      if (t.free) {
        if (level > 1) f.box(0.2, 0.015, 0.16, level > 3 ? '#2f5a60' : '#8a6844', { p: [t.x, SHELF + 0.008, 0.2], bevel: 0 });
        continue;
      }
      const k = t.k * t.s;
      const [hy, hz] = [t.half[1] * t.k, t.half[2] * t.k];
      // What one wears on the legs stands by itself, everything else needs somebody made of wood.
      const stands = SLOTS[t.slot] === 'legs';
      const y = stands ? SHELF + hy + 0.004 : Math.max(SHELF + hy + 0.1, 0.62);
      put(t, t.x, y, 0.06 + hz, k);
      if (stands) continue;
      f.cyl(0.02, 0.02, y - SHELF + hy * 0.6, '#d8b070', { mat: 'wood', p: [t.x, SHELF + (y - SHELF + hy * 0.6) / 2, 0.06 + hz], seg: 5, open: true });
      f.cyl(0.09, 0.1, 0.02, '#d8b070', { mat: 'wood', p: [t.x, SHELF + 0.01, 0.06 + hz], seg: 8 });
      if (SLOTS[t.slot] === 'head') f.ball(0.09, '#d8b070', { mat: 'wood', p: [t.x, y, 0.06 + hz], seg: 7 });
      else strut(f, [t.x - t.half[0] * t.k * 0.7, y + hy * 0.55, 0.06 + hz], [t.x + t.half[0] * t.k * 0.7, y + hy * 0.55, 0.06 + hz], 0.02, '#d8b070', { mat: 'wood' });
    }
    long.forEach((t, i) => put(t, x0 - 0.16 - i * 0.16, t.half[1] + 0.01, 0.1, 1, 0.03));
  });
  return out;
}

/** Paints the light of the room on a thing and gives it what the scenery's mesh needs besides. white: [u, v] of the white spot of the atlas. */
export function shown({ g, m }, light, fill, white) {
  const made = g.clone().applyMatrix4(m);
  const { position, normal, color, glow } = made.attributes;
  const out = [1, 1, 1];
  const uv = new Float32Array(position.count * 2);
  const shine = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    const own = Math.min(1, glow.getX(i));
    light(position.getX(i), position.getY(i), position.getZ(i), normal.getX(i), normal.getY(i), normal.getZ(i), out);
    color.setXYZ(i, ...[0, 1, 2].map((k) => color.getComponent(i, k) * (own + out[k] * (1 - own))));
    shine.set([Math.max(glow.getX(i), fill), glow.getY(i), glow.getZ(i)], i * 3);
    uv.set(white, i * 2);
  }
  made.setAttribute('glow', new THREE.BufferAttribute(shine, 3));
  made.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return made;
}
