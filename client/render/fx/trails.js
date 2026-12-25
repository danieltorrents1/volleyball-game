// Things that follow something every frame: the sweep of a blade, the glint of a wound-up blow, shots in flight,
// thrown weapons, the disc cutter's fumes and sparks, the kettle coming to the boil.
import { WEAPON_LIST } from '../../../shared/weapons.js';
import { qMix, qRot } from '../../../shared/math3.js';
import { onPart } from '../../../shared/rig.js';
import { Batch, THREE } from '../kit.js';
import { GOLD, LOOK, PLAYER, RIBBON, STEEL, WHITE, tint } from './looks.js';

const STEP = 0.13; // radians between two joints of a swing: fine enough to look round
const ITEM = 1e6; // ribbon numbers: fighters use their id, items and shots start further up
const SHOT = 2e6;

/** How each gun's shot looks: size of the bright head, length and width of the streak behind it. */
const TRACER = {
  pistol: [0.17, 1.2, 0.075],
  shotgun: [0.11, 0.6, 0.05],
  smg: [0.13, 0.95, 0.055],
  rocket: [0.34, 0.5, 0.16],
};
const HOT = tint('#ffb52e');
const INCOMING = tint('#ff4a2a');
const LINEN = tint('#efeae2');

const A = [0, 0, 0];
const B = [0, 0, 0];
const P = [0, 0, 0];
const Q = [0, 0, 0, 1];
const AXIS = [0, 0, 1];
const M = new THREE.Matrix4();
const ROT = new THREE.Quaternion();
const POS = new THREE.Vector3();
const ONE = new THREE.Vector3(1, 1, 1);
const FORWARD = new THREE.Vector3(0, 0, 1);
const AIM = new THREE.Vector3();

const local = (z, y, p, q, out) => {
  out[0] = 0;
  out[1] = y;
  out[2] = z;
  qRot(q, out, out);
  out[0] += p[0];
  out[1] += p[1];
  out[2] += p[2];
  return out;
};

export class Trails {
  constructor({ box, kit, scene }) {
    this.box = box;
    this.hands = new Map(); // fighter id -> where the weapon was last frame
    this.flying = new Map(); // item id -> the same for thrown weapons
    this.rockets = kit.instances(rocketShape(), 4, { ink: 0.008, rim: 0.3, receive: false });
    this.rockets.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.rockets.name = 'fx-rockets';
    this.#showRockets(0);
    scene.add(this.rockets);
  }

  reset() {
    this.hands.clear();
    this.flying.clear();
    this.#showRockets(0);
  }

  #showRockets(n) {
    this.rockets.count = n;
    for (const c of this.rockets.children) c.count = n;
  }

  update(view) {
    this.#fighters(view);
    this.#shots(view);
    this.#items(view);
  }

  /** Where a weapon was a frame ago. Made once for each fighter or item. */
  #past(map, id, p, q, time) {
    let s = map.get(id);
    if (!s) {
      s = { p: [p[0], p[1], p[2]], q: [q[0], q[1], q[2], q[3]], seen: time, acc: 0 };
      map.set(id, s);
    }
    s.seen = time;
    return s;
  }

  #keep(s, p, q) {
    for (let i = 0; i < 3; i++) s.p[i] = p[i];
    for (let i = 0; i < 4; i++) s.q[i] = q[i];
  }

  #forget(map, time) {
    for (const [id, s] of map) if (s.seen !== time) map.delete(id);
  }

  #fighters(view) {
    const { box } = this;
    for (const f of view.fighters) {
      const s = this.#past(this.hands, f.id, f.wp, f.wq, view.time);
      if (f.alive) {
        const w = WEAPON_LIST[f.w];
        if (f.strike && w.kind !== 'gun' && w.kind !== 'saw' && w.kind !== 'bomb') this.#swing(f, w, s, view.dt);
        if (f.charge > 0.3) this.#charge(f, w, view);
        if (f.running && w.kind === 'saw') this.#engine(f, w, s, view.dt);
        if (f.stun) this.#dizzy(f, view.time);
      }
      this.#keep(s, f.wp, f.wq);
    }
    if (this.hands.size > view.fighters.length) this.#forget(this.hands, view.time);
  }

  /** One frame of a swing: joints along the arc from where the weapon was to where it is. */
  #swing(f, w, s, dt) {
    const { ribbons } = this.box;
    const look = f.heavy ? RIBBON.heavySwing : RIBBON.swing;
    const z1 = w.edge[1] + 0.02;
    const deep = Math.max(0.16, (w.edge[1] - w.edge[0]) * (f.heavy ? 0.8 : 0.62));
    const z0 = z1 - deep;
    // A stab runs along the blade instead of across it: that gets a line behind the point.
    local(z1, 0, s.p, s.q, A);
    local(z1, 0, f.wp, f.wq, B);
    const x = B[0] - A[0];
    const y = B[1] - A[1];
    const z = B[2] - A[2];
    const l = Math.hypot(x, y, z);
    if (l < 0.004) return;
    qRot(f.wq, AXIS, P);
    const along = (x * P[0] + y * P[1] + z * P[2]) / l;
    const color = PLAYER[f.color % PLAYER.length].screen;
    if (along > 0.8) {
      ribbons.feed(f.id, RIBBON.thrust, B[0], B[1], B[2], B[0], B[1], B[2], color, f.heavy ? 1 : 0.85);
      return;
    }
    const dot = Math.abs(s.q[0] * f.wq[0] + s.q[1] * f.wq[1] + s.q[2] * f.wq[2] + s.q[3] * f.wq[3]);
    const n = Math.max(1, Math.min(9, Math.ceil((2 * Math.acos(Math.min(1, dot))) / STEP)));
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      qMix(s.q, f.wq, t, Q);
      for (let k = 0; k < 3; k++) P[k] = s.p[k] + (f.wp[k] - s.p[k]) * t;
      local(z0, 0, P, Q, A);
      local(z1, 0, P, Q, B);
      ribbons.feed(f.id, look, A[0], A[1], A[2], B[0], B[1], B[2], color, f.heavy ? 1 : 0.8, dt * (1 - t));
    }
  }

  /** A glint runs up the weapon while a heavy blow is wound up, and sits on the tip when it is ready. */
  #charge(f, w, view) {
    const { sprites } = this.box;
    const k = Math.min(1, (f.charge - 0.3) / 0.7);
    const ready = f.charge >= 0.98;
    const run = ready ? 1 : (view.time * 1.8) % 1;
    const z = w.edge ? w.edge[0] + (w.edge[1] - w.edge[0]) * run : w.tip * run;
    local(z, 0, f.wp, f.wq, P);
    const beat = ready ? 0.85 + 0.15 * Math.sin(view.time * 26) : Math.sin(run * Math.PI);
    sprites.add(LOOK.shimmer, P[0], P[1], P[2], 0, 0, 0, 1, ready ? GOLD.screen : WHITE.screen).shape((ready ? 0.34 : 0.2) * beat, (ready ? 0.34 : 0.2) * beat, 0.35 + 0.6 * k);
  }

  /** Two-stroke fumes, and sparks off the disc even when it is only cutting air. */
  #engine(f, w, s, dt) {
    const { box } = this;
    s.acc += dt * 11 * box.many;
    if (s.acc < 1) return;
    s.acc -= 1;
    local(-0.17, 0.06, f.wp, f.wq, P);
    box.sprites.add(LOOK.wisp, P[0], P[1], P[2], box.range(-0.3, 0.3), 0.7, box.range(-0.3, 0.3), 0.62, STEEL.screen);
    local(w.edge[1] - 0.04, 0, f.wp, f.wq, P);
    qRot(f.wq, OFF_DISC, B);
    box.spray(LOOK.spark, 2, P, B, 0.45, 2, 5, 0.75);
  }

  /** Stars going round a head that has had its guard knocked away. */
  #dizzy(f, time) {
    if (f.off & 1) return;
    onPart(f.pos, f.rot, 0, CROWN, P);
    for (let i = 0; i < 3; i++) {
      const a = time * 6.5 + (i * Math.PI * 2) / 3;
      this.box.sprites.add(LOOK.dizzy, P[0] + Math.cos(a) * 0.25, P[1] + Math.sin(a * 2) * 0.025, P[2] + Math.sin(a) * 0.25, 0, 0, 0, 1);
    }
  }

  #shots(view) {
    const { box } = this;
    const me = view.me >= 0 ? view.fighters.find((f) => f.id === view.me && f.alive) : null;
    let rockets = 0;
    for (const s of view.shots) {
      const w = WEAPON_LIST[s.w];
      const [head, long, wide] = TRACER[w.key] || TRACER.pistol;
      const [x, y, z] = s.p;
      const [dx, dy, dz] = s.d;
      const threat = me ? aimedAt(me, s) : 0;
      const color = threat ? INCOMING.screen : HOT.screen;
      const length = Math.min(long, 0.1 + s.v * s.age * 0.9);
      if (w.key === 'rocket') {
        if (rockets < 4) this.#rocket(rockets++, s);
        this.#sparkle(s, view.dt);
      } else if (w.key === 'musket') {
        // A crossbow bolt: no light of its own, only itself and a thin line through the air.
        const long = Math.min(BOLT, 0.16 + s.v * s.age);
        box.sprites.add(LOOK.quarrel, x - dx * long * 0.4, y - dy * long * 0.4, z - dz * long * 0.4, 0, 0, 0, 1, WHITE.screen).aim(dx, dy, dz).shape(0.15, long, 1);
        box.ribbons.feed(SHOT + s.id, RIBBON.musket, x - dx * long, y - dy * long, z - dz * long, x - dx * long, y - dy * long, z - dz * long, threat ? INCOMING.screen : WHITE.screen, 1);
      } else {
        box.sprites.add(LOOK.tracer, x - dx * length * 0.5, y - dy * length * 0.5, z - dz * length * 0.5, 0, 0, 0, 1, color).aim(dx, dy, dz).shape(wide * 1.7, length, 0.95);
        box.sprites.add(LOOK.tracer, x - dx * length * 0.3, y - dy * length * 0.3, z - dz * length * 0.3, 0, 0, 0, 1, WHITE.screen).aim(dx, dy, dz).shape(wide * 0.8, length * 0.6, 1);
        box.sprites.add(LOOK.slug, x, y, z, 0, 0, 0, 1, color).shape(head * 2.4, head * 2.4, 0.9);
        box.sprites.add(LOOK.slug, x, y, z, 0, 0, 0, 1, WHITE.screen).shape(head, head, 1);
      }
      if (threat && w.key !== 'smg' && w.key !== 'shotgun') {
        const size = 0.3 + Math.min(0.5, threat * 0.9);
        box.sprites.add(LOOK.warning, x, y, z, 0, 0, 0, 1).shape(size, size, 0.85);
      }
    }
    if (rockets || this.rockets.count) {
      this.#showRockets(rockets);
      this.rockets.instanceMatrix.needsUpdate = true;
    }
  }

  #rocket(i, s) {
    AIM.set(s.d[0], s.d[1], s.d[2]);
    ROT.setFromUnitVectors(FORWARD, AIM);
    ROT.multiply(TURN.setFromAxisAngle(FORWARD, s.age * 9));
    this.rockets.setMatrixAt(i, M.compose(POS.set(s.p[0], s.p[1], s.p[2]), ROT, ONE));
  }

  /** The tail of a firework: a thick line of smoke, a flame and a shower of gold. */
  #sparkle(s, dt) {
    const { box } = this;
    const [dx, dy, dz] = s.d;
    P[0] = s.p[0] - dx * 0.24;
    P[1] = s.p[1] - dy * 0.24;
    P[2] = s.p[2] - dz * 0.24;
    box.ribbons.feed(SHOT + s.id, RIBBON.rocket, P[0], P[1], P[2], P[0], P[1], P[2], LINEN.screen, 1, 0, 0.3);
    box.sprites.add(LOOK.slug, P[0], P[1], P[2], 0, 0, 0, 1, HOT.screen).shape(0.7, 0.7, 0.9);
    const flick = 0.42 + 0.16 * Math.sin(box.time * 70);
    box.sprites.add(LOOK.tracer, P[0] - dx * flick * 0.4, P[1] - dy * flick * 0.4, P[2] - dz * flick * 0.4, 0, 0, 0, 1, HOT.screen).aim(dx, dy, dz).shape(0.17, flick, 1);
    B[0] = -dx;
    B[1] = -dy + 0.1;
    B[2] = -dz;
    for (let n = Math.floor(110 * box.many * dt + box.rnd()); n > 0; n--) {
      const c = box.cone(B, 0.34);
      const v = box.range(1.5, 6);
      box.sprites.add(box.rnd() < 0.3 ? LOOK.twinkle : LOOK.spark, P[0], P[1], P[2], c[0] * v, c[1] * v, c[2] * v, 1.15).aim(c[0], c[1], c[2]);
    }
  }

  #items(view) {
    const { box } = this;
    for (const it of view.items) {
      const w = WEAPON_LIST[it.w];
      if (it.flying) this.#thrown(it, w, view);
      if (it.fuse > 0) this.#boil(it, w, view);
    }
    if (this.flying.size) this.#forget(this.flying, view.time);
  }

  #thrown(it, w, view) {
    const s = this.#past(this.flying, it.id, it.p, it.q, view.time);
    const { ribbons } = this.box;
    const z = w.throw?.spin ? w.tip * 0.85 : w.butt;
    const dot = Math.abs(s.q[0] * it.q[0] + s.q[1] * it.q[1] + s.q[2] * it.q[2] + s.q[3] * it.q[3]);
    const n = w.throw?.spin ? Math.max(1, Math.min(4, Math.ceil((2 * Math.acos(Math.min(1, dot))) / 0.24))) : 1;
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      qMix(s.q, it.q, t, Q);
      for (let k = 0; k < 3; k++) P[k] = s.p[k] + (it.p[k] - s.p[k]) * t;
      local(z, 0, P, Q, B);
      ribbons.feed(ITEM + it.id, RIBBON.flight, B[0], B[1], B[2], B[0], B[1], B[2], STEEL.screen, 1, view.dt * (1 - t));
    }
    this.#keep(s, it.p, it.q);
  }

  /** The kettle: more and more steam, then a red circle on the floor that says how far away to be. */
  #boil(it, w, view) {
    const { box } = this;
    const heat = 1 - Math.min(1, it.fuse / w.fuse);
    local(0.15, 0.06, it.p, it.q, P);
    for (let n = Math.floor((9 + 34 * heat) * box.many * view.dt + box.rnd()); n > 0; n--) {
      box.sprites.add(LOOK.wisp, P[0], P[1], P[2], box.range(-0.5, 0.5), box.range(1.2, 2.6), box.range(-0.5, 0.5), 0.6 + 0.7 * heat, WHITE.screen);
    }
    if (it.fuse > 1.3) return;
    const hit = box.under(it.p);
    if (!hit) return;
    const blink = Math.sin((1.3 - it.fuse) * (14 + 14 * heat)) > -0.2 ? 0.95 : 0.35;
    box.sprites.add(LOOK.danger, it.p[0], hit.y + 0.03, it.p[2], 0, 0, 0, 1).aim(...hit.n).shape(w.blast * 2, w.blast * 2, blink);
  }
}

const CROWN = [0, 0.27, 0];
const OFF_DISC = [0, 0.8, 0.5]; // which way a disc cutter throws its sparks
const BOLT = 0.62; // metres
const TURN = new THREE.Quaternion();

/** How far away (in seconds) a shot is from the fighter it is going to hit or nearly hit, or 0 if it will miss. */
function aimedAt(f, s) {
  const x = f.pos[3] - s.p[0];
  const y = f.pos[4] - s.p[1];
  const z = f.pos[5] - s.p[2];
  const along = x * s.d[0] + y * s.d[1] + z * s.d[2];
  if (along < 0.3) return 0;
  return x * x + y * y + z * z - along * along < 0.8 ? along / s.v : 0;
}

/** Straight off the market: a red paper tube, a paper nose and a stick, nose along +z. */
function rocketShape() {
  const b = new Batch();
  const lie = [Math.PI / 2, 0, 0];
  b.cyl(0.062, 0.062, 0.3, '#e2252f', { r: lie, seg: 10 });
  b.cyl(0.066, 0.066, 0.045, '#fff3d6', { r: lie, p: [0, 0, 0.05], seg: 10, ink: false });
  b.cyl(0.066, 0.066, 0.045, '#fff3d6', { r: lie, p: [0, 0, -0.07], seg: 10, ink: false });
  b.cyl(0, 0.088, 0.15, '#ffd23c', { r: lie, p: [0, 0, 0.225], seg: 10 });
  b.cyl(0.013, 0.013, 0.66, '#b98a52', { r: lie, p: [0.052, -0.052, -0.3], seg: 5 });
  return b;
}
