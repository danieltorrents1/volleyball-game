// Turns the host's snapshots, which arrive unevenly, into one smooth picture per frame: the `view` that renderer,
// sound, camera and controls share. It always shows the very recent past, just far enough back that the next
// snapshot has nearly always arrived.
import { ANKLE, DT, PART, PART_COUNT, PHASE, clamp, wrapAngle } from '../../shared/constants.js';
import { Ground, HOME, MAPS, PADS, padDelivery, padNext } from '../../shared/maps.js';
import { contact, newContact } from '../../shared/contact.js';
import { ALSO, FLAG, assemble } from '../../shared/protocol.js';
import { turn } from '../../shared/rig.js';
import { WEAPONS, WEAPON_LIST } from '../../shared/weapons.js';

const STEP = DT * 1000;
const KEEP = 60; // snapshots
const LONGEST = 160; // ms: never show anything older than this
const STALE = 1000; // ms after which an event is old news
const SPARE = 3; // ms on top of what the network seems to need
const PACE = 0.82; // metres between two footsteps
const LEAPS = 3; // metres: whoever is this much further on in the next snapshot has not walked there
const REACH = 1.35; // how far Grab reaches: the same as in shared/sim.js

export class Timeline {
  constructor() {
    this.meId = -1;
    this.open = false;
    this.serial = -1;
    this.players = new Map(); // player id -> player, also those who have left
    this.wears = new Map(); // player id -> the ten numbers of what they wear, see shared/wear.js. Whoever is not in it wears the clothes of their look
    this.owners = new Map(); // body id -> player id
    this.snaps = [];
    this.queue = []; // events that have arrived but not happened yet
    this.news = []; // what happens in this frame
    this.actors = new Map();
    this.frames = 0;
    this.contact = newContact(); // what a blow looks like: how people and weapons are drawn while they touch
    this.loose = new Map();
    this.bullets = new Map();
    this.offset = null; // host time minus our clock, for the packets that travelled fastest
    this.late = 0; // how much later than those the slow ones come, ms
    this.gap = STEP; // time between snapshots
    this.delay = STEP * 2;
    this.at = -Infinity; // the host's time that is on the screen
    this.newest = 0;
    this.view = {
      t: 0, time: 0, dt: 0, slow: 1, map: HOME, phase: PHASE.LOBBY, clock: 0, arms: 'all', fedsStart: Infinity, me: -1, ground: new Ground(MAPS[HOME]), fighters: [], items: [], shots: [], pads: [], doners: [], birds: [],
    };
  }

  /** Forget what time it was over there. On Roblox, whenever the server plays another match (place/client.luau). */
  reset() {
    this.snaps.length = this.queue.length = 0;
    this.offset = null;
    this.newest = 0;
    this.serial = -1;
  }

  /** The room has changed. Returns true when a new round has begun. */
  setRoom(room, meId) {
    this.meId = meId;
    this.open = room.settings?.mode === 'streets'; // there a team is a crew, and which colour that wears the streets have said already
    for (const p of room.players) this.players.set(p.id, p);
    const { view } = this;
    view.arms = room.arms;
    view.fedsStart = room.fedsStart ?? Infinity;
    if (room.serial === this.serial) return false;
    this.serial = room.serial;
    view.map = room.map;
    view.ground = new Ground(MAPS[room.map]);
    this.actors.clear();
    this.contact = newContact();
    this.loose.clear();
    this.bullets.clear();
    for (const list of ['fighters', 'items', 'shots', 'birds']) view[list].length = 0;
    this.#stock(0, view.t = 0);
    this.at = -Infinity;
    return true;
  }

  /** A snapshot has come in at our time `now` (ms). */
  add(s, now) {
    if (s.tick <= this.newest && this.newest - s.tick < 600) return;
    const steps = s.tick - this.newest;
    this.newest = s.tick;
    for (const f of s.fighters) this.owners.set(f.id, f.pid);
    // The quickest packets show what time it is over there. Forget them slowly, because clocks drift.
    const offset = s.tick * STEP - now;
    if (this.offset === null || offset > this.offset || this.offset - offset > 400) {
      this.offset = offset;
      this.late = Math.min(this.late, 60);
    } else {
      this.late = Math.max(this.late * 0.994, this.offset - offset);
      this.offset -= 0.01;
    }
    if (steps < 9) this.gap += (steps * STEP - this.gap) * 0.1;
    this.snaps.push(s);
    if (this.snaps.length > KEEP) this.snaps.shift();
  }

  /** Things that happened during the host's step number `tick`. */
  tell(tick, events) {
    for (const e of events) this.queue.push({ at: tick * STEP, e });
  }

  /** How far a shot still flies that the next snapshot does not have any more: what it meets is in the news of right now, or in those about to come. */
  #ends(shot) {
    let end = 99;
    for (let i = 0; i < this.news.length + this.queue.length; i++) {
      const e = i < this.news.length ? this.news[i] : this.queue[i - this.news.length].e;
      if (e.kind !== 'shot' || (e.k !== 'hit' && e.k !== 'spark')) continue;
      const x = e.p[0] - shot.p[0];
      const y = e.p[1] - shot.p[1];
      const z = e.p[2] - shot.p[2];
      const along = x * shot.d[0] + y * shot.d[1] + z * shot.d[2];
      if (along > 0 && along < end && x * x + y * y + z * z - along * along < 0.12) end = along;
    }
    return end;
  }

  /** What somebody wears from now on: the ten numbers of an outfit, or null for the clothes of their look. */
  dress(id, outfit) {
    if (outfit === null) this.wears.delete(id);
    else this.wears.set(id, outfit);
  }

  /** The player a body belongs to, as in the room's list. */
  who(body) {
    return this.players.get(this.owners.get(body)) || null;
  }

  /** Works out this frame. now: our clock in ms, dt: seconds since the last frame. */
  frame(now, dt) {
    const { view, news } = this;
    news.length = 0;
    view.time += dt;
    const want = clamp(this.gap + this.late + SPARE, this.gap, LONGEST);
    this.delay += (want - this.delay) * (want > this.delay ? 0.2 : 0.01);
    const at = this.offset === null ? 0 : Math.max(this.at, now + this.offset - this.delay);
    this.at = at;

    const list = this.snaps;
    let a = null;
    let b = null;
    for (const s of list) {
      if (s.round !== this.serial) continue;
      if (s.tick * STEP <= at || !a) a = s;
      else {
        b = s;
        break;
      }
    }
    while (this.queue.length && this.queue[0].at <= at + 0.5) {
      const { at: when, e } = this.queue.shift();
      if (at - when < STALE) news.push(e); // a page that was hidden does not make up for all it has missed
    }
    if (!a) {
      view.dt = dt;
      return view;
    }
    while (list[0] !== a && list.length) list.shift();
    const k = b ? clamp((at / STEP - a.tick) / (b.tick - a.tick), 0, 1) : 0;
    this.#blend(a, b || a, k, dt);
    return view;
  }

  #blend(a, b, k, dt) {
    const { view } = this;
    const span = Math.max(1, b.tick - a.tick) * DT;
    view.slow = a.slow;
    view.dt = Math.min(dt, 0.05) * a.slow;
    view.t = a.t + (b.t - a.t) * k;
    view.phase = a.phase;
    view.clock = a.phase === b.phase ? a.clock + (b.clock - a.clock) * k : a.clock;
    view.me = a.body;
    view.ground.at(view.t, view.dt);

    view.fighters.length = 0;
    this.frames++;
    for (const fa of a.fighters) {
      let v = this.actors.get(fa.id);
      // On a big map people walk out of the picture and back into it somewhere else: then nothing of before counts.
      if (!v || v.seen !== this.frames - 1) this.actors.set(fa.id, (v = newActor(fa)));
      v.seen = this.frames;
      const fb = b.fighters.find((o) => o.id === fa.id) || fa;
      const there = apart(fa.root, fb.root) < LEAPS;
      this.#pose(v, fa, there ? fb : fa, k, span);
      view.fighters.push(v);
    }
    if (this.actors.size > view.fighters.length + 4) for (const [id, v] of this.actors) if (v.seen !== this.frames) this.actors.delete(id);
    for (const v of view.fighters) this.#gaze(v);
    contact(this.contact, view.fighters, this.news, view.dt);
    this.#steps(dt);

    const me = view.fighters.find((f) => f.me && f.alive);
    let near = null;
    let reach = REACH;
    view.items.length = 0;
    for (const ia of a.items) {
      let ib = b.items.find((o) => o.id === ia.id) || ia;
      if (apart(ia.p, ib.p) > LEAPS) ib = ia;
      let it = this.loose.get(ia.id);
      if (!it) this.loose.set(ia.id, (it = { id: ia.id, w: 0, p: [0, 0, 0], q: [0, 0, 0, 1], flying: false, stuck: false, fist: false, near: false }));
      mix3(ia.p, ib.p, k, it.p);
      mixQ(ia.q, 0, ib.q, 0, k, it.q, 0);
      Object.assign(it, { w: ia.w, flying: ia.flying, stuck: ia.stuck, fist: ia.fist, near: false }); // fist: the hand that was cut off still holds it
      view.items.push(it);
      if (me && !it.flying) {
        const d = Math.hypot(it.p[0] - me.pos[6], (it.p[1] - me.pos[7]) * 0.4, it.p[2] - me.pos[8]);
        if (d < reach) {
          reach = d;
          near = it;
        }
      }
    }
    if (near) near.near = true;
    if (this.loose.size > a.items.length + 8) for (const id of this.loose.keys()) if (!a.items.some((i) => i.id === id)) this.loose.delete(id);

    view.shots.length = 0;
    for (const sa of a.shots) {
      let s = this.bullets.get(sa.id);
      if (!s) this.bullets.set(sa.id, (s = { id: sa.id, w: sa.w, p: [0, 0, 0], d: sa.d, v: sa.v, age: 0 }));
      const sb = b.shots.find((o) => o.id === sa.id);
      const far = sa.v * k * span * a.slow;
      if (sb) mix3(sa.p, sb.p, k, s.p);
      else {
        // About to hit something: there it ends, and not behind the back of whoever it is.
        if (far > this.#ends(sa)) continue;
        for (let i = 0; i < 3; i++) s.p[i] = sa.p[i] + sa.d[i] * far;
      }
      s.d = sa.d;
      s.age += view.dt;
      view.shots.push(s);
    }
    if (this.bullets.size > a.shots.length + 20) for (const id of this.bullets.keys()) if (!a.shots.some((s) => s.id === id)) this.bullets.delete(id);

    view.birds = a.birds.map((ba) => {
      const bb = b.birds.find((o) => o.pid === ba.pid) || ba;
      const p = this.players.get(ba.pid);
      return { pid: ba.pid, color: colorOf(p), hat: p ? p.hat : 0, team: p ? p.team : -1, p: mix3(ba.p, bb.p, k, [0, 0, 0]), yaw: ba.yaw + wrapAngle(bb.yaw - ba.yaw) * k, air: ba.air, vel: [0, 1, 2].map((i) => (bb.p[i] - ba.p[i]) / span) };
    });
    this.#stock(a.stock, view.t);
  }

  #pose(v, fa, fb, k, span) {
    const p = this.players.get(fa.pid);
    if (p) Object.assign(v, { name: p.name, color: this.open ? p.color : colorOf(p), hat: p.hat, skin: p.skin, team: p.team });
    v.wear = this.wears.get(fa.pid) ?? null;
    const { flags } = fa;
    const has = (bit) => (flags & bit) !== 0;
    for (let i = 0; i < 3; i++) v.vel[i] += ((fb.root[i] - fa.root[i]) / span - v.vel[i]) * 0.5;
    mix3(fa.root, fb.root, k, ROOT);
    for (let i = 0; i < PART_COUNT; i++) mixQ(fa.rot, i * 4, fb.rot, i * 4, k, v.rot, i * 4);
    mixQ(fa.wq, 0, fb.wq, 0, k, v.wq, 0);
    let cut = null;
    if (fa.off) {
      cut = CUT;
      const later = fb.cut && fb.off === fa.off ? fb.cut : fa.cut;
      for (let i = 0; i < cut.length; i++) cut[i] = fa.cut[i] + (later[i] - fa.cut[i]) * k;
    }
    const left = has(FLAG.LEFT);
    v.slide = fa.slide + (fb.slide - fa.slide) * k;
    assemble(v.pos, v.wp, { root: ROOT, rot: v.rot, off: fa.off, cut, left, wq: v.wq, slide: v.slide });
    v.me = fa.pid === this.meId;
    v.off = fa.off;
    v.hurt = fa.hurt;
    v.blood = fa.blood + (fb.blood - fa.blood) * k;
    v.stamina = fa.stamina + (fb.stamina - fa.stamina) * k;
    v.charge = fa.charge + (fb.charge - fa.charge) * k;
    v.w = fa.w;
    const weapon = WEAPON_LIST[fa.w];
    v.ammo = weapon.ammo ? fa.ammo : 0;
    v.fuel = weapon.fuel ? fa.ammo / 255 : 1;
    v.hand = left ? -1 : 1;
    v.alive = has(FLAG.ALIVE);
    v.down = has(FLAG.DOWN);
    v.stun = has(FLAG.STUN);
    v.guard = has(FLAG.PARRY) ? 2 : has(FLAG.GUARD) ? 1 : 0;
    v.strike = has(FLAG.STRIKE);
    v.windup = has(FLAG.WINDUP);
    v.heavy = has(FLAG.HEAVY);
    v.dash = has(FLAG.DASH);
    v.running = has(FLAG.RUNNING);
    v.protect = has(FLAG.PROTECT);
    v.frozen = has(FLAG.FROZEN);
    v.air = has(FLAG.AIR);
    v.wanted = has(FLAG.WANTED);
    const also = (bit) => (fa.also & bit) !== 0;
    v.stepping = also(ALSO.STEP);
    v.duck = also(ALSO.DUCK);
    v.butt = also(ALSO.BUTT);
    v.kick = also(ALSO.KICK);
    v.low = also(ALSO.LOW);
    v.slack = also(ALSO.SLACK);
    v.riposte = also(ALSO.RIPOSTE);
    v.face = also(ALSO.FACE);
    v.sore = also(ALSO.SORE);
    v.aiding = also(ALSO.AID);
    v.floor = also(ALSO.FLOOR); // beaten, and waiting to hear
    v.mercy = also(ALSO.MERCY); // somebody lies at their feet: strike to finish, Grab to spare
    v.spared = also(ALSO.SPARED);
    v.stoop = also(ALSO.STOOP); // bent over a weapon, back open
    v.away = also(ALSO.AWAY); // hands down, the weapon in the coat
    v.walk = fa.walk; // how they walk then: 0 to 4
    v.aid = v.aiding ? fa.aid + (Math.max(fb.aid, fa.aid) - fa.aid) * k : 0;
    v.hyped = fa.hyped;
    v.hype = fa.hype;
    v.wounds = fa.wounds;
    v.mended = fa.mended;
    v.gush = fa.gush;
    v.doll = fa.doll;
    v.kit = fa.kit;
    v.worn = fa.worn;
    v.yaw = fa.yaw + wrapAngle(fb.yaw - fa.yaw) * k;
    v.target = fa.target;
    v.dead = v.alive ? 0 : v.dead + this.view.dt;
  }

  // Eyes on the one they are fighting, or straight ahead.
  #gaze(v) {
    const foe = v.target ? this.view.fighters.find((o) => o.pid === v.target && o.alive) : null;
    if (foe) for (let i = 0; i < 3; i++) v.look[i] = foe.pos[i];
    else {
      v.look[0] = v.pos[6] + Math.sin(v.yaw) * 6;
      v.look[1] = v.pos[7] + 0.6;
      v.look[2] = v.pos[8] + Math.cos(v.yaw) * 6;
    }
  }

  // Nobody sends footsteps over the network: whoever covers the ground on their feet makes them.
  #steps(dt) {
    for (const v of this.view.fighters) {
      const speed = Math.hypot(v.vel[0], v.vel[2]);
      if (this.#treads(v, dt, speed)) continue;
      if (!v.alive || v.down || v.air || speed < 1.1) {
        v.walked = Math.min(v.walked, PACE * 0.6);
        continue;
      }
      v.walked += speed * dt * this.view.slow;
      if (v.walked < PACE) continue;
      v.walked -= PACE;
      this.news.push({ k: 'step', p: [v.pos[6], v.pos[7] - 0.9, v.pos[8]], f: v.id, v: speed });
    }
  }

  // People who walk about really put one foot down after the other, so the sound comes from there: the moment a foot stops.
  #treads(v, dt, speed) {
    const on = v.away && v.alive && !v.down && !v.air && dt > 0;
    for (let i = 0; i < 2; i++) {
      const shin = i === 0 ? PART.SHIN_R : PART.SHIN_L;
      turn(v.rot, shin, ANKLE, SOLE);
      for (let n = 0; n < 3; n++) SOLE[n] += v.pos[shin * 3 + n];
      const was = v.feet[i];
      const pace = was.gone < 0 ? 0 : Math.hypot(SOLE[0] - was.p[0], SOLE[2] - was.p[2]) / Math.max(dt, 1e-3) / Math.max(this.view.slow, 0.05);
      was.p[0] = SOLE[0];
      was.p[1] = SOLE[1];
      was.p[2] = SOLE[2];
      was.gone = on ? Math.max(0, was.gone) + pace * dt * this.view.slow : 0;
      if (!on || pace > speed * 0.4 || was.gone < 0.25) continue;
      was.gone = 0;
      if (speed > 0.5) this.news.push({ k: 'step', p: [SOLE[0], SOLE[1] - 0.07, SOLE[2]], f: v.id, v: speed });
    }
    return on;
  }

  // What stands on the pads follows from the timetable; the host only says whether it is still there.
  #stock(bits, t) {
    const { view } = this;
    const { map } = view.ground;
    map.pads.forEach((pad, i) => {
      const now = bits & (1 << i) ? padDelivery(pad, t, view.arms) : null;
      const next = padNext(pad, t, view.arms);
      const v = (view.pads[i] ||= { p: [0, 0, 0], set: 'side', w: -1, next: -1, in: 0 });
      view.ground.place(pad, v.p);
      v.set = pad.set;
      v.w = now ? WEAPONS[now.key].id : -1;
      v.next = next ? WEAPONS[next.key].id : -1;
      v.in = next ? next.in : 0;
    });
    view.pads.length = map.pads.length;
    const { first, period } = PADS.doner;
    map.doners.forEach((stand, i) => {
      const v = (view.doners[i] ||= { p: [0, 0, 0], on: false, in: 0 });
      view.ground.place(stand, v.p);
      v.on = (bits & (64 << i)) !== 0;
      v.in = t < first ? first - t : period - ((t - first) % period);
    });
    view.doners.length = map.doners.length;
  }
}

const ROOT = [0, 0, 0];
const SOLE = [0, 0, 0];
const CUT = new Float32Array(PART_COUNT * 3);
const apart = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);

/** On a team everybody wears its colour. */
export const colorOf = (p) => (!p ? 0 : p.team >= 0 ? p.team : p.color);

const newActor = (f) => ({
  id: f.id, pid: f.pid, name: '', color: 0, hat: 0, skin: 0, team: -1, me: false, pos: new Float32Array(33), rot: new Float32Array(44), off: 0, hurt: f.hurt, blood: 100, stamina: 100, w: 0, wp: [0, 0, 0], wq: [0, 0, 0, 1], slide: 0, hand: 1, ammo: 0, fuel: 1,
  alive: true, down: false, stun: false, frozen: false, protect: false, guard: 0, charge: 0, strike: false, windup: false, heavy: false, dash: false, running: false, air: false, wanted: false,
  stepping: false, duck: false, butt: false, kick: false, low: false, slack: false, riposte: false, face: false, sore: false, aiding: false, floor: false, mercy: false, spared: false, stoop: false, aid: 0, hyped: 0, hype: 0, wounds: 0, mended: 0, gush: 0, doll: f.doll, kit: f.kit, worn: f.worn,
  vel: [0, 0, 0], yaw: f.yaw, look: [0, 0, 0], target: 0, dead: 0, walked: 0, away: false, walk: 0, wear: null, seen: 0, solid: 1, feet: [{ p: [0, 0, 0], gone: -1 }, { p: [0, 0, 0], gone: -1 }],
});

function mix3(a, b, k, out) {
  for (let i = 0; i < 3; i++) out[i] = a[i] + (b[i] - a[i]) * k;
  return out;
}

/** Between two rotations, the short way round. */
function mixQ(a, i, b, j, k, out, o) {
  const s = a[i] * b[j] + a[i + 1] * b[j + 1] + a[i + 2] * b[j + 2] + a[i + 3] * b[j + 3] < 0 ? -k : k;
  let l = 0;
  for (let n = 0; n < 4; n++) {
    out[o + n] = a[i + n] * (1 - k) + b[j + n] * s;
    l += out[o + n] * out[o + n];
  }
  l = 1 / Math.sqrt(l || 1);
  for (let n = 0; n < 4; n++) out[o + n] *= l;
}

