// What travels between the players and the host. Everything that happens 30 or 60 times a second is a few packed
// bytes (inputs one way, snapshots the other); everything else is JSON text.
//
// Inputs may be lost or arrive twice on some connections, so each one says everything that matters: which buttons
// are down, and every gesture the host has not confirmed yet.
import { HAND, PART, PARTS, PART_COUNT, TAU } from './constants.js';
import { clamp } from './constants.js';
import { ORDER } from './rig.js';

export const MSG = { INPUT: 1, SNAPSHOT: 2 };

/** Metres to 16 bits: +-80 m in steps of 2.4 mm. */
const REACH = 80;
const POS = 32767 / REACH;
const YAW = 32767 / Math.PI;
/** Aiming points to 8 bits: +-2.5 m in steps of 2 cm. */
const AIM = 127 / 2.5;
const NO_GUARD = 255;
const GUARD_STEPS = 240;

const wrap = (a) => a - TAU * Math.floor((a + Math.PI) / TAU);
const byte = (v, k) => clamp(Math.round(v * k), -127, 127);

// ------------------------------------------------------------------------------------------------
// Inputs

/**
 * Packs what a player is doing. i = { time (ms, echoed back to measure the delay), mx, mz (world direction, up to 1),
 * buttons, target (body id or -1), yaw (of the camera), ax, ay (where the finger is, metres from the target's middle),
 * guard (angle or null), seen (tick of the newest snapshot), gestures: [{ n (1..255, counts up), kind, ax, ay, bx, by, yaw }] }
 */
export function packInput(i) {
  const gestures = i.gestures.slice(-6);
  const v = new DataView(new ArrayBuffer(19 + gestures.length * 8));
  v.setUint8(0, MSG.INPUT);
  v.setUint16(1, i.time & 0xffff);
  v.setInt8(3, byte(i.mx, 127));
  v.setInt8(4, byte(i.mz, 127));
  v.setUint8(5, i.buttons);
  v.setInt16(6, i.target);
  v.setInt16(8, Math.round(wrap(i.yaw) * YAW));
  v.setInt8(10, byte(i.ax, AIM));
  v.setInt8(11, byte(i.ay, AIM));
  v.setUint8(12, i.guard === null ? NO_GUARD : Math.round(((((i.guard % TAU) + TAU) % TAU) / TAU) * GUARD_STEPS) % GUARD_STEPS);
  v.setUint32(13, i.seen >>> 0);
  v.setUint8(17, gestures.length);
  let o = 18;
  for (const g of gestures) {
    v.setUint8(o, g.n);
    v.setUint8(o + 1, g.kind === 'slash' ? 1 : 0);
    v.setInt8(o + 2, byte(g.ax, AIM));
    v.setInt8(o + 3, byte(g.ay, AIM));
    v.setInt8(o + 4, byte(g.bx || 0, AIM));
    v.setInt8(o + 5, byte(g.by || 0, AIM));
    v.setInt16(o + 6, Math.round(wrap(g.yaw) * YAW));
    o += 8;
  }
  return new Uint8Array(v.buffer);
}

/** The other way round. Returns null for anything that is not a proper input packet. */
export function readInput(data) {
  if (data.length < 19 || data[0] !== MSG.INPUT) return null;
  const v = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const count = v.getUint8(17);
  if (data.length !== 19 + count * 8 || count > 6) return null;
  const guard = v.getUint8(12);
  const out = {
    time: v.getUint16(1),
    mx: v.getInt8(3) / 127,
    mz: v.getInt8(4) / 127,
    buttons: v.getUint8(5),
    target: v.getInt16(6),
    yaw: v.getInt16(8) / YAW,
    ax: v.getInt8(10) / AIM,
    ay: v.getInt8(11) / AIM,
    guard: guard >= GUARD_STEPS ? null : (guard / GUARD_STEPS) * TAU,
    seen: v.getUint32(13),
    gestures: [],
  };
  for (let i = 0, o = 18; i < count; i++, o += 8) {
    out.gestures.push({
      n: v.getUint8(o),
      kind: v.getUint8(o + 1) ? 'slash' : 'tap',
      ax: v.getInt8(o + 2) / AIM,
      ay: v.getInt8(o + 3) / AIM,
      bx: v.getInt8(o + 4) / AIM,
      by: v.getInt8(o + 5) / AIM,
      yaw: v.getInt16(o + 6) / YAW,
    });
  }
  return out;
}

/** Is gesture number a newer than b? They count 1 to 255 and start again. */
export const newer = (a, b) => a !== b && ((a - b + 255) % 255) < 128;
export const nextNumber = (n) => (n % 255) + 1;

// ------------------------------------------------------------------------------------------------
// Rotations: the three smaller numbers of a quaternion in 10 bits each, and which one was left out

const ROOT = Math.SQRT1_2;

export function packQuat(x, y, z, w) {
  const ax = Math.abs(x);
  const ay = Math.abs(y);
  const az = Math.abs(z);
  const aw = Math.abs(w);
  let i = 3;
  let a = x;
  let b = y;
  let c = z;
  let big = w;
  if (ax >= ay && ax >= az && ax >= aw) {
    i = 0;
    a = y;
    b = z;
    c = w;
    big = x;
  } else if (ay >= az && ay >= aw) {
    i = 1;
    b = z;
    c = w;
    big = y;
  } else if (az >= aw) {
    i = 2;
    c = w;
    big = z;
  }
  const s = (big < 0 ? -511 : 511) / ROOT;
  const pack = (n) => clamp(Math.round(n * s) + 511, 0, 1022);
  return ((i << 30) | (pack(a) << 20) | (pack(b) << 10) | pack(c)) >>> 0;
}

export function readQuat(n, out, o = 0) {
  const i = n >>> 30;
  const k = ROOT / 511;
  const a = (((n >>> 20) & 1023) - 511) * k;
  const b = (((n >>> 10) & 1023) - 511) * k;
  const c = ((n & 1023) - 511) * k;
  const big = Math.sqrt(Math.max(0, 1 - a * a - b * b - c * c));
  out[o] = i === 0 ? big : a;
  out[o + 1] = i === 1 ? big : i === 0 ? a : b;
  out[o + 2] = i === 2 ? big : i === 3 ? c : b;
  out[o + 3] = i === 3 ? big : c;
  return out;
}

// ------------------------------------------------------------------------------------------------
// Snapshots

/** Bits of a fighter's flags. */
export const FLAG = {
  ALIVE: 1, DOWN: 2, STUN: 4, GUARD: 8, PARRY: 16, STRIKE: 32, HEAVY: 64, DASH: 128, RUNNING: 256, PROTECT: 512, FROZEN: 1024, LEFT: 2048, AIR: 4096, FOG: 8192, GLIDE: 16384, WIND: 32768,
};
export const ITEM = { FLYING: 1, STUCK: 2, FUSE: 4 };

const MAX_FIGHTERS = 24;
const MAX_ITEMS = 24;
const MAX_SHOTS = 60;
const buffer = new ArrayBuffer(16384);
const view = new DataView(buffer);

const short = (o, v) => view.setInt16(o, clamp(Math.round(v * POS), -32767, 32767));
function point(o, x, y, z) {
  short(o, x);
  short(o + 2, y);
  short(o + 4, z);
  return o + 6;
}

/** Where the bytes for one particular player go: see `address`. */
const HEAD = 20;

/**
 * Packs the state of the whole fight. extra = { phase, birds: [{ pid, p, yaw, air }] }.
 * The result is the same for everybody; call `address` for each player before sending it.
 */
export function packSnapshot(sim, tick, { phase, birds = [] }) {
  view.setUint8(0, MSG.SNAPSHOT);
  view.setUint32(1, tick);
  view.setFloat32(5, sim.t);
  view.setUint8(9, phase);
  view.setUint8(10, Math.round(sim.slow * 100));
  view.setUint8(11, 0); // the newest gesture this player's fighter has taken in
  view.setUint16(12, 0); // the time stamp of their last input,
  view.setUint8(14, 0); // and how many milliseconds ago it came in
  view.setInt16(15, -1); // the body they are steering
  view.setUint8(17, Math.min(sim.fighters.length, MAX_FIGHTERS));
  view.setUint8(18, Math.min(sim.items.length, MAX_ITEMS));
  view.setUint8(19, Math.min(sim.shots.length, MAX_SHOTS));
  let o = HEAD;
  // The living first, in case there is ever not enough room for everybody.
  const fighters = sim.fighters.length > MAX_FIGHTERS ? [...sim.fighters].sort((a, b) => a.dead - b.dead).slice(0, MAX_FIGHTERS) : sim.fighters;
  for (const f of fighters) o = packFighter(f, o);
  for (const it of sim.items.slice(0, MAX_ITEMS)) {
    const b = it.body;
    view.setUint16(o, it.id & 0xffff);
    view.setUint8(o + 2, it.w.id);
    view.setUint8(o + 3, (it.flying ? ITEM.FLYING : 0) | (it.stuck || it.host ? ITEM.STUCK : 0) | (it.fuse > 0 ? ITEM.FUSE : 0));
    view.setUint8(o + 4, clamp(Math.round(it.fuse * 100), 0, 255));
    o = point(o + 5, b.x, b.y, b.z);
    view.setUint32(o, packQuat(b.qx, b.qy, b.qz, b.qw));
    o += 4;
  }
  for (const s of sim.shots.slice(0, MAX_SHOTS)) {
    view.setUint16(o, s.id & 0xffff);
    view.setUint8(o + 2, s.w.id);
    view.setUint8(o + 3, clamp(Math.round(s.v * 2), 0, 255));
    o = point(o + 4, ...s.p);
    for (let i = 0; i < 3; i++) view.setInt8(o + i, byte(s.d[i], 127));
    o += 3;
  }
  view.setUint8(o, birds.length);
  o++;
  for (const b of birds) {
    view.setUint8(o, b.pid);
    view.setInt8(o + 1, Math.round((wrap(b.yaw) / Math.PI) * 127));
    view.setUint8(o + 2, b.air ? 1 : 0);
    o = point(o + 3, ...b.p);
  }
  return new Uint8Array(buffer.slice(0, o));
}

function packFighter(f, o) {
  const { act, weapon } = f;
  let flags = f.hand < 0 ? FLAG.LEFT : 0;
  if (f.alive) flags |= FLAG.ALIVE;
  if (f.limp > 0) flags |= FLAG.DOWN;
  if (f.stun > 0) flags |= FLAG.STUN;
  if (f.guard) flags |= FLAG.GUARD;
  if (f.guard === 2) flags |= FLAG.PARRY;
  if (act?.phase === 'strike') flags |= FLAG.STRIKE;
  if (act?.phase === 'windup' || act?.kind === 'cock') flags |= FLAG.WIND;
  if (act?.heavy) flags |= FLAG.HEAVY;
  if (f.dash > 0) flags |= FLAG.DASH;
  if ((act?.kind === 'saw' && act.phase === 'strike') || (act?.kind === 'gun' && f.burst > 0 && f.w.auto)) flags |= FLAG.RUNNING;
  if (f.protect > 0) flags |= FLAG.PROTECT;
  if (f.frozen) flags |= FLAG.FROZEN;
  if (!f.grounded) flags |= FLAG.AIR;
  if (f.fog) flags |= FLAG.FOG;
  if (f.gliding) flags |= FLAG.GLIDE;
  view.setUint16(o, f.id & 0x7fff);
  view.setUint8(o + 2, f.pid);
  view.setUint16(o + 3, flags);
  view.setUint16(o + 5, f.off);
  view.setUint8(o + 7, f.w.id);
  view.setUint8(o + 8, clamp(Math.ceil(f.blood * 2), 0, 200));
  view.setUint8(o + 9, clamp(Math.round(f.puff * 2), 0, 200));
  view.setUint8(o + 10, Math.round(f.charge * 100));
  view.setUint8(o + 11, f.w.fuel ? Math.round((weapon.fuel / f.w.fuel) * 255) : weapon?.ammo || 0);
  view.setInt8(o + 12, Math.round((wrap(f.yaw) / Math.PI) * 127));
  for (let i = 0; i < PART_COUNT; i += 2) {
    const a = clamp(Math.round(f.hurt[i] * 15), 0, 15);
    const b = i + 1 < PART_COUNT ? clamp(Math.round(f.hurt[i + 1] * 15), 0, 15) : 0;
    view.setUint8(o + 13 + (i >> 1), (a << 4) | b);
  }
  o += 19;
  const root = f.parts[PART.PELVIS];
  o = point(o, root.x, root.y, root.z);
  for (const b of f.parts) {
    view.setUint32(o, packQuat(b.qx, b.qy, b.qz, b.qw));
    o += 4;
  }
  view.setUint32(o, packQuat(...f.wq));
  o += 4;
  // A part that has been cut off is somewhere else altogether.
  for (let i = 0; i < PART_COUNT; i++) if (f.off & (1 << i)) o = point(o, f.parts[i].x, f.parts[i].y, f.parts[i].z);
  return o;
}

/** Fills in the few bytes that are different for every player. */
export function address(snapshot, { gesture = 0, time = 0, held = 0, body = -1 }) {
  const out = snapshot.slice();
  const v = new DataView(out.buffer);
  v.setUint8(11, gesture);
  v.setUint16(12, time);
  v.setUint8(14, clamp(Math.round(held), 0, 255));
  v.setInt16(15, body);
  return out;
}

/** Unpacks a snapshot into plain objects. The arrays belong to the caller. */
export function readSnapshot(data) {
  const v = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const s = {
    tick: v.getUint32(1), t: v.getFloat32(5), phase: v.getUint8(9), slow: v.getUint8(10) / 100, gesture: v.getUint8(11), time: v.getUint16(12), held: v.getUint8(14), body: v.getInt16(15),
    fighters: [], items: [], shots: [], birds: [],
  };
  const at = (o) => [v.getInt16(o) / POS, v.getInt16(o + 2) / POS, v.getInt16(o + 4) / POS];
  const [fighters, items, shots] = [v.getUint8(17), v.getUint8(18), v.getUint8(19)];
  let o = HEAD;
  for (let k = 0; k < fighters; k++) {
    const flags = v.getUint16(o + 3);
    const off = v.getUint16(o + 5);
    const f = {
      id: v.getUint16(o), pid: v.getUint8(o + 2), flags, off, w: v.getUint8(o + 7), blood: v.getUint8(o + 8) / 2, puff: v.getUint8(o + 9) / 2, charge: v.getUint8(o + 10) / 100, ammo: v.getUint8(o + 11),
      yaw: (v.getInt8(o + 12) / 127) * Math.PI, hurt: new Float32Array(PART_COUNT), root: null, rot: new Float32Array(44), wq: [0, 0, 0, 1], cut: null,
    };
    for (let i = 0; i < PART_COUNT; i++) {
      const n = v.getUint8(o + 13 + (i >> 1));
      f.hurt[i] = (i & 1 ? n & 15 : n >> 4) / 15;
    }
    o += 19;
    f.root = at(o);
    o += 6;
    for (let i = 0; i < PART_COUNT; i++, o += 4) readQuat(v.getUint32(o), f.rot, i * 4);
    readQuat(v.getUint32(o), f.wq);
    o += 4;
    for (let i = 0; i < PART_COUNT; i++) {
      if (!(off & (1 << i))) continue;
      f.cut ||= [];
      f.cut[i] = at(o);
      o += 6;
    }
    s.fighters.push(f);
  }
  for (let k = 0; k < items; k++, o += 15) {
    const flags = v.getUint8(o + 3);
    s.items.push({ id: v.getUint16(o), w: v.getUint8(o + 2), flags, fuse: v.getUint8(o + 4) / 100, p: at(o + 5), q: readQuat(v.getUint32(o + 11), [0, 0, 0, 1]) });
  }
  for (let k = 0; k < shots; k++, o += 13) {
    s.shots.push({ id: v.getUint16(o), w: v.getUint8(o + 2), v: v.getUint8(o + 3) / 2, p: at(o + 4), d: [v.getInt8(o + 10) / 127, v.getInt8(o + 11) / 127, v.getInt8(o + 12) / 127] });
  }
  const birds = v.getUint8(o);
  o++;
  for (let k = 0; k < birds; k++, o += 9) {
    s.birds.push({ pid: v.getUint8(o), yaw: (v.getInt8(o + 1) / 127) * Math.PI, air: v.getUint8(o + 2) === 1, p: at(o + 3) });
  }
  return s;
}

const V = [0, 0, 0];

/**
 * Rebuilds the positions of all parts and of the weapon's grip from the pelvis, the rotations and the positions of
 * whatever has been cut off. pos: Float32Array(33), rot: Float32Array(44), cut: [index] -> [x, y, z].
 */
export function assemble(pos, rot, root, off, cut, left, wp) {
  for (const i of ORDER) {
    const p = PARTS[i];
    if (p.parent < 0) {
      pos[i * 3] = root[0];
      pos[i * 3 + 1] = root[1];
      pos[i * 3 + 2] = root[2];
    } else if (off & (1 << i) && cut?.[i]) {
      pos[i * 3] = cut[i][0];
      pos[i * 3 + 1] = cut[i][1];
      pos[i * 3 + 2] = cut[i][2];
    } else {
      turned(rot, p.parent, p.fromParent, V);
      const x = pos[p.parent * 3] + V[0];
      const y = pos[p.parent * 3 + 1] + V[1];
      const z = pos[p.parent * 3 + 2] + V[2];
      turned(rot, i, p.toJoint, V);
      pos[i * 3] = x - V[0];
      pos[i * 3 + 1] = y - V[1];
      pos[i * 3 + 2] = z - V[2];
    }
  }
  const fore = left ? PART.FORE_L : PART.FORE_R;
  turned(rot, fore, HAND, V);
  wp[0] = pos[fore * 3] + V[0];
  wp[1] = pos[fore * 3 + 1] + V[1];
  wp[2] = pos[fore * 3 + 2] + V[2];
}

/** Local vector v of part i, turned into the world. */
function turned(rot, i, v, out) {
  const x = rot[i * 4];
  const y = rot[i * 4 + 1];
  const z = rot[i * 4 + 2];
  const w = rot[i * 4 + 3];
  const tx = 2 * (y * v[2] - z * v[1]);
  const ty = 2 * (z * v[0] - x * v[2]);
  const tz = 2 * (x * v[1] - y * v[0]);
  out[0] = v[0] + w * tx + y * tz - z * ty;
  out[1] = v[1] + w * ty + z * tx - x * tz;
  out[2] = v[2] + w * tz + x * ty - y * tx;
}
