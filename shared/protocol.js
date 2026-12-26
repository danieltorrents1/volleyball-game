// What travels between the players and the host. Everything that happens 30 or 60 times a second is a few packed
// bytes (inputs one way, snapshots the other); everything else is JSON text.
//
// Inputs may be lost or arrive twice on some connections, so each one says everything that matters: which buttons
// are down, and every gesture the host has not confirmed yet.
import { HAND, PART, PART_COUNT, TAU, clamp, wrapAngle } from './constants.js';
import { GEAR, SLOTS } from './gear.js';
import { HYPE, REGION_COUNT } from './injury.js';
import { qRot } from './math3.js';
import { fk, turn } from './rig.js';
import { Reader, Writer } from './bytes.js';

export const MSG = { INPUT: 1, SNAPSHOT: 2 };

/** Metres to 16 bits: +-80 m in steps of 2.4 mm. */
const POS = 32767 / 80;
const YAW = 32767 / Math.PI;
/** Aiming points to 8 bits: +-2.5 m in steps of 2 cm. */
const AIM = 127 / 2.5;
/** A turn in 240 steps, and the byte that means "no particular side". */
const GUARD_STEPS = 240;
const NO_GUARD = 255;
const MAX_GESTURES = 6;

const byte = (v, k) => clamp(Math.round(v * k), -127, 127);

// ------------------------------------------------------------------------------------------------
// Inputs

/**
 * Packs what a player is doing. i = { time (ms, echoed back to measure the delay), seen (tick of the newest
 * snapshot), mx, mz (direction in the world, up to 1), buttons, target (body id or -1), yaw (of the camera), ax, ay
 * (where the finger is, in metres from the target's middle), guard (angle or null),
 * gestures: [{ n (1..255, counts up), kind, ax, ay, bx, by, yaw }] }
 */
export function packInput(i) {
  const gestures = i.gestures.slice(-MAX_GESTURES);
  const w = new Writer(18 + gestures.length * 8);
  w.u8(MSG.INPUT);
  w.u16(i.time & 0xffff);
  w.u32(i.seen);
  w.i8(byte(i.mx, 127));
  w.i8(byte(i.mz, 127));
  w.u8(i.buttons);
  w.i16(i.target);
  w.i16(Math.round(wrapAngle(i.yaw) * YAW));
  w.i8(byte(i.ax, AIM));
  w.i8(byte(i.ay, AIM));
  w.u8(i.guard === null ? NO_GUARD : Math.round(((wrapAngle(i.guard) + Math.PI) / TAU) * GUARD_STEPS) % GUARD_STEPS);
  w.u8(gestures.length);
  for (const g of gestures) {
    w.u8(g.n);
    w.u8(g.kind === 'slash' ? 1 : 0);
    w.i8(byte(g.ax, AIM));
    w.i8(byte(g.ay, AIM));
    w.i8(byte(g.bx ?? 0, AIM));
    w.i8(byte(g.by ?? 0, AIM));
    w.i16(Math.round(wrapAngle(g.yaw) * YAW));
  }
  return w.done();
}

/** The other way round. Returns null for anything that is not a proper input packet. */
export function readInput(bytes) {
  const r = new Reader(bytes);
  if (r.left < 18 || r.u8() !== MSG.INPUT) return null;
  const out = {
    time: r.u16(), seen: r.u32(), mx: r.i8() / 127, mz: r.i8() / 127, buttons: r.u8(), target: r.i16(), yaw: r.i16() / YAW, ax: r.i8() / AIM, ay: r.i8() / AIM, guard: null, gestures: [],
  };
  const guard = r.u8();
  if (guard < GUARD_STEPS) out.guard = (guard / GUARD_STEPS) * TAU - Math.PI;
  const count = r.u8();
  if (count > MAX_GESTURES || r.left !== count * 8) return null;
  for (let k = 0; k < count; k++) {
    out.gestures.push({ n: r.u8(), kind: r.u8() === 1 ? 'slash' : 'tap', ax: r.i8() / AIM, ay: r.i8() / AIM, bx: r.i8() / AIM, by: r.i8() / AIM, yaw: r.i16() / YAW });
  }
  return out;
}

/** Gestures are numbered 1 to 255 and then from 1 again. Is number a newer than b? 0 = none yet. */
export const newer = (a, b) => b === 0 || (a !== b && (a - b + 255) % 255 < 128);
export const nextNumber = (n) => (n % 255) + 1;

// ------------------------------------------------------------------------------------------------
// Rotations: the three smaller numbers of a quaternion in 10 bits each, and which one was left out

export function packQuat(x, y, z, w) {
  const q = [x, y, z, w];
  let big = 0;
  for (let i = 1; i < 4; i++) if (Math.abs(q[i]) > Math.abs(q[big])) big = i;
  const k = (q[big] < 0 ? -511 : 511) / Math.SQRT1_2;
  let n = big;
  for (let i = 0; i < 4; i++) if (i !== big) n = n * 1024 + clamp(Math.round(q[i] * k) + 511, 0, 1022);
  return n;
}

export function readQuat(n, out, o = 0) {
  const big = Math.floor(n / 1073741824);
  let rest = n % 1073741824;
  let sum = 0;
  for (let i = 3; i >= 0; i--) {
    if (i === big) continue;
    const v = (((rest % 1024) - 511) / 511) * Math.SQRT1_2;
    rest = Math.floor(rest / 1024);
    out[o + i] = v;
    sum += v * v;
  }
  out[o + big] = Math.sqrt(Math.max(0, 1 - sum));
  return out;
}

// ------------------------------------------------------------------------------------------------
// Snapshots

/** Bits of a fighter's flags. */
export const FLAG = {
  ALIVE: 1, DOWN: 2, STUN: 4, GUARD: 8, PARRY: 16, STRIKE: 32, HEAVY: 64, DASH: 128, RUNNING: 256, PROTECT: 512, FROZEN: 1024, LEFT: 2048, AIR: 4096, WANTED: 8192, WINDUP: 16384,
};
/** More of them. LOW: about to strike low; FACE: close enough for a headbutt; SORE: first aid would find something to do; AWAY: the weapon is in the coat. */
export const ALSO = { STEP: 1, DUCK: 2, BUTT: 4, AID: 8, HYPED: 16, SLACK: 32, RIPOSTE: 64, LOW: 128, FACE: 256, SORE: 512, KICK: 1024, FLOOR: 2048, MERCY: 4096, SPARED: 8192, STOOP: 16384, AWAY: 32768 };
/** Eleven bits say which parts are cut off; the three above them how somebody walks (0 to 4). */
const PARTS_OFF = (1 << PART_COUNT) - 1;
const ITEM = { FLYING: 1, STUCK: 2, FIST: 4 };

const MAX_FIGHTERS = 24;
const MAX_ITEMS = 24;
const MAX_SHOTS = 80;
const FLOORS = 9; // metres of height between one floor and another
const out = new Writer(8192);
/** Where the bytes for one particular player go: see `address`. */
const PRIVATE = 17;

const metres = (v) => clamp(Math.round(v * POS), -32767, 32767);
function point(w, x, y, z) {
  w.i16(metres(x));
  w.i16(metres(y));
  w.i16(metres(z));
}
const readPoint = (r) => [r.i16() / POS, r.i16() / POS, r.i16() / POS];
const packYaw = (a) => Math.round((wrapAngle(a) / Math.PI) * 127);
const readYaw = (r) => (r.i8() / 127) * Math.PI;

/**
 * Packs the state of the whole fight. more = { tick, round, phase, clock (seconds in this phase), birds: [{ pid, p,
 * yaw, air }] }. The result is the same for everybody; call `address` for each player before sending it.
 *
 * On a big map everybody gets a picture of their own: around: [x, z] or [x, z, y], where they are, and reach in metres. Whoever and whatever is
 * further away is left out, and with y so is what is on another floor: the rooms under the street and the street above them.
 */
export function packSnapshot(sim, { tick, round, phase, clock, birds, around = null, reach = 1e9 }) {
  const seen = (x, y, z) => around === null || (Math.hypot(x - around[0], z - around[1]) <= reach && (around.length < 3 || Math.abs(y - around[2]) < FLOORS));
  const w = out;
  w.at = 0;
  w.u8(MSG.SNAPSHOT);
  w.u32(tick);
  w.f32(sim.t);
  w.u8(round & 255);
  w.u8(phase);
  w.f32(clock); // a round is over in minutes, but the town's clock runs all evening, and prices, vans and passers-by go by it
  w.u8(Math.round(sim.slow * 100));
  let stock = 0;
  sim.pads.forEach((pad, i) => {
    if (pad.w >= 0) stock |= 1 << i;
  });
  sim.doners.forEach((stand, i) => {
    if (stand.on) stock |= 64 << i;
  });
  w.u8(stock);
  w.u8(0); // for one player: the newest gesture their fighter has taken in,
  w.u16(0); // the time stamp of their last input,
  w.u8(0); // how many milliseconds ago it came in,
  w.i16(-1); // and the body they are steering
  // The living first, should there ever be too many to fit.
  const near = around === null ? sim.fighters : sim.fighters.filter((f) => seen(f.pelvis.x, f.pelvis.y, f.pelvis.z));
  const fighters = near.length > MAX_FIGHTERS ? [...near].sort((a, b) => a.dead - b.dead).slice(0, MAX_FIGHTERS) : near;
  w.u8(fighters.length);
  for (const f of fighters) packFighter(w, f);
  const items = (around === null ? sim.items : sim.items.filter((it) => seen(it.body.x, it.body.y, it.body.z))).slice(0, MAX_ITEMS);
  w.u8(items.length);
  for (const it of items) {
    const b = it.body;
    w.u16(it.id & 0xffff);
    w.u8(it.w.id);
    w.u8((it.flying ? ITEM.FLYING : 0) | (it.stuck || it.host ? ITEM.STUCK : 0) | (it.fist ? ITEM.FIST : 0));
    point(w, b.x, b.y, b.z);
    w.u32(packQuat(b.qx, b.qy, b.qz, b.qw));
  }
  const shots = (around === null ? sim.shots : sim.shots.filter((s) => seen(s.p[0], s.p[1], s.p[2]))).slice(-MAX_SHOTS);
  w.u8(shots.length);
  for (const s of shots) {
    w.u16(s.id & 0xffff);
    w.u8(s.w.id);
    w.u8(clamp(Math.round(s.v * 2), 0, 255));
    point(w, s.p[0], s.p[1], s.p[2]);
    for (let i = 0; i < 3; i++) w.i8(byte(s.d[i], 127));
  }
  w.u8(birds.length);
  for (const b of birds) {
    w.u8(b.pid);
    w.i8(packYaw(b.yaw));
    w.u8(b.air ? 1 : 0);
    point(w, b.p[0], b.p[1], b.p[2]);
  }
  return w.done();
}

function flagsOf(f) {
  const { act } = f;
  let flags = 0;
  if (f.alive) flags |= FLAG.ALIVE;
  if (f.limp > 0) flags |= FLAG.DOWN;
  if (f.stun > 0) flags |= FLAG.STUN;
  if (f.guard > 0) flags |= FLAG.GUARD;
  if (f.guard === 2) flags |= FLAG.PARRY;
  if (f.dash > 0) flags |= FLAG.DASH;
  if (f.protect > 0) flags |= FLAG.PROTECT;
  if (f.frozen) flags |= FLAG.FROZEN;
  if (f.hand < 0) flags |= FLAG.LEFT;
  if (!f.grounded) flags |= FLAG.AIR;
  if (f.wanted) flags |= FLAG.WANTED;
  if (act) {
    if (act.phase === 'strike') flags |= FLAG.STRIKE;
    if (act.phase === 'windup' || act.kind === 'cock') flags |= FLAG.WINDUP;
    if (act.heavy) flags |= FLAG.HEAVY;
    if ((act.kind === 'saw' && act.phase === 'strike') || (act.kind === 'gun' && f.w.auto && f.burst > 0)) flags |= FLAG.RUNNING;
  }
  return flags;
}

function alsoOf(f) {
  const { act } = f;
  let also = 0;
  if (f.step) also |= ALSO.STEP;
  if (f.duck > 0) also |= ALSO.DUCK;
  if (act && act.kind === 'butt') also |= ALSO.BUTT;
  if (f.job) also |= ALSO.AID;
  if (f.hyped > 0) also |= ALSO.HYPED;
  if (f.cond.slack) also |= ALSO.SLACK;
  if (f.riposte > 0) also |= ALSO.RIPOSTE;
  if (f.aimsLow) also |= ALSO.LOW;
  if (f.alive && f.inFace) also |= ALSO.FACE;
  if (f.alive && f.inj.next(f.bleed) !== null) also |= ALSO.SORE;
  if (f.kicking || (act && act.kind === 'crouch')) also |= ALSO.KICK;
  if (f.floor > 0) also |= ALSO.FLOOR; // beaten, and waiting to hear
  if (f.alive && f.sim.beatenBy(f) !== null) also |= ALSO.MERCY; // Grab would spare somebody
  if (f.spared) also |= ALSO.SPARED;
  if (f.bent) also |= ALSO.STOOP; // bent over a weapon: now or never
  if (f.away) also |= ALSO.AWAY;
  return also;
}

function packFighter(w, f) {
  w.u16(f.id & 0x7fff);
  w.u8(f.pid);
  w.u16(flagsOf(f));
  w.u16(alsoOf(f));
  w.u16(f.off | (clamp(f.walk, 0, 7) << PART_COUNT));
  w.u8(f.w.id);
  w.u8(clamp(Math.ceil(f.blood * 2), 0, 200));
  w.u8(clamp(Math.round(f.stamina * 2), 0, 200));
  w.u8(Math.round(f.charge * 100));
  w.u8(f.w.fuel ? Math.round((f.weapon.fuel / f.w.fuel) * 255) : f.weapon ? f.weapon.ammo : 0);
  w.i8(packYaw(f.yaw));
  w.u8(f.target ? f.target.pid : 0);
  const nibble = (i) => (i < PART_COUNT ? clamp(Math.round(f.hurt[i] * 15), 0, 15) : 0);
  for (let i = 0; i < PART_COUNT; i += 2) w.u8(nibble(i) * 16 + nibble(i + 1));
  w.u16(f.inj.wounds);
  w.u16(f.inj.mended);
  w.u8(f.inj.gush);
  let doll = 0;
  for (let i = 0; i < REGION_COUNT; i++) doll |= f.inj.state(i, f.off, f.hurt) << (i * 2);
  w.u16(doll);
  w.u8(f.hyped > 0 ? 100 + clamp(Math.ceil((f.hyped / HYPE.lasts) * 100), 1, 100) : Math.round(f.hype * 2));
  w.u8(clamp(Math.round(f.aid * 200), 0, 200));
  // Three bits say which piece of armour is in each slot, the fourth that it will not last much longer.
  let kit = 0;
  SLOTS.forEach((slot, i) => {
    const piece = f.kit[i];
    if (piece > 0) kit |= (piece | (f.life[i] < GEAR[slot][piece].life * 0.5 ? 8 : 0)) << (i * 4);
  });
  w.u16(kit);
  const root = f.parts[PART.PELVIS];
  point(w, root.x, root.y, root.z);
  for (const b of f.parts) w.u32(packQuat(b.qx, b.qy, b.qz, b.qw));
  w.u32(packQuat(f.wq[0], f.wq[1], f.wq[2], f.wq[3]));
  w.i8(clamp(Math.round(f.slide * 200), -127, 127)); // where the hand is on it, to half a centimetre
  // A part that has been cut off is somewhere else altogether.
  for (let i = 0; i < PART_COUNT; i++) if (f.off & (1 << i)) point(w, f.parts[i].x, f.parts[i].y, f.parts[i].z);
}

/** Fills in the few bytes that are different for every player. */
export function address(snapshot, { gesture, time, held, body }) {
  const copy = snapshot.slice();
  const w = new Writer(copy);
  w.at = PRIVATE;
  w.u8(gesture);
  w.u16(time);
  w.u8(clamp(Math.round(held), 0, 255));
  w.i16(body);
  return copy;
}

/** Unpacks a snapshot into plain objects that belong to the caller. */
export function readSnapshot(bytes) {
  const r = new Reader(bytes);
  r.u8();
  const s = {
    tick: r.u32(), t: r.f32(), round: r.u8(), phase: r.u8(), clock: r.f32(), slow: r.u8() / 100, stock: r.u8(), gesture: r.u8(), time: r.u16(), held: r.u8(), body: r.i16(), fighters: [], items: [], shots: [], birds: [],
  };
  for (let n = r.u8(); n > 0; n--) s.fighters.push(readFighter(r));
  for (let n = r.u8(); n > 0; n--) {
    const it = { id: r.u16(), w: r.u8(), flying: false, stuck: false, fist: false, p: null, q: [0, 0, 0, 1] };
    const flags = r.u8();
    it.flying = (flags & ITEM.FLYING) !== 0;
    it.stuck = (flags & ITEM.STUCK) !== 0;
    it.fist = (flags & ITEM.FIST) !== 0; // still in the hand that was cut off with it
    it.p = readPoint(r);
    readQuat(r.u32(), it.q);
    s.items.push(it);
  }
  for (let n = r.u8(); n > 0; n--) s.shots.push({ id: r.u16(), w: r.u8(), v: r.u8() / 2, p: readPoint(r), d: [r.i8() / 127, r.i8() / 127, r.i8() / 127] });
  for (let n = r.u8(); n > 0; n--) s.birds.push({ pid: r.u8(), yaw: readYaw(r), air: r.u8() === 1, p: readPoint(r) });
  return s;
}

function readFighter(r) {
  const f = {
    id: r.u16(), pid: r.u8(), flags: r.u16(), also: r.u16(), off: r.u16(), walk: 0, w: r.u8(), blood: r.u8() / 2, stamina: r.u8() / 2, charge: r.u8() / 100, ammo: r.u8(), yaw: readYaw(r), target: r.u8(),
    hurt: new Float32Array(PART_COUNT), wounds: 0, mended: 0, gush: 0, doll: [], hype: 0, hyped: 0, aid: 0, kit: [], worn: [], root: null, rot: new Float32Array(PART_COUNT * 4), wq: [0, 0, 0, 1], slide: 0, cut: null,
  };
  f.walk = f.off >> PART_COUNT;
  f.off &= PARTS_OFF;
  for (let i = 0; i < PART_COUNT; i += 2) {
    const n = r.u8();
    f.hurt[i] = Math.floor(n / 16) / 15;
    if (i + 1 < PART_COUNT) f.hurt[i + 1] = (n % 16) / 15;
  }
  f.wounds = r.u16();
  f.mended = r.u16();
  f.gush = r.u8();
  const doll = r.u16();
  for (let i = 0; i < REGION_COUNT; i++) f.doll.push((doll >> (i * 2)) & 3);
  const hype = r.u8();
  if (hype > 100) f.hyped = (hype - 100) / 100;
  else f.hype = hype / 2;
  f.aid = r.u8() / 200;
  const kit = r.u16();
  for (let i = 0; i < SLOTS.length; i++) {
    const n = (kit >> (i * 4)) & 15;
    f.kit.push(n & 7);
    f.worn.push(n > 7);
  }
  f.root = readPoint(r);
  for (let i = 0; i < PART_COUNT; i++) readQuat(r.u32(), f.rot, i * 4);
  readQuat(r.u32(), f.wq);
  f.slide = r.i8() / 200;
  if (f.off) {
    f.cut = new Float32Array(PART_COUNT * 3);
    for (let i = 0; i < PART_COUNT; i++) if (f.off & (1 << i)) f.cut.set(readPoint(r), i * 3);
  }
  return f;
}

const V = [0, 0, 0];
const Z = [0, 0, 0];
const ALONG = [0, 0, 1];

/**
 * Rebuilds where all parts and the weapon are, from the pelvis, the rotations, the place of the hand on the weapon and the
 * places of whatever has been cut off. pos: 11 x 3 numbers and wp: 3 numbers are filled in; rot: 11 x 4 numbers, cut: 11 x 3
 * or null.
 */
export function assemble(pos, wp, { root, rot, off, cut, left, wq, slide }) {
  for (let k = 0; k < 3; k++) pos[PART.PELVIS * 3 + k] = root[k];
  if (off && cut) for (let i = 0; i < PART_COUNT; i++) if (off & (1 << i)) for (let k = 0; k < 3; k++) pos[i * 3 + k] = cut[i * 3 + k];
  fk(pos, rot, off);
  const fore = left ? PART.FORE_L : PART.FORE_R;
  turn(rot, fore, HAND, V);
  qRot(wq, ALONG, Z);
  for (let k = 0; k < 3; k++) wp[k] = pos[fore * 3 + k] + V[k] - Z[k] * slide;
}

