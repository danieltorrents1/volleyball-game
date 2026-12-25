// Warnings and states that belong to a fighter for a while: a heavy blow on its way, a low one being aimed, the crouch
// before a dropkick, being hyped. They follow the body, so they are drawn afresh every frame.
import { landsIn } from '../../audio/timing.js';
import { WEAPON_LIST } from '../../../shared/weapons.js';
import { qRot } from '../../../shared/math3.js';
import { GOLD, LOOK, VOLT, WHITE, tint } from './looks.js';

const RED = tint('#ff3b2f');
const P = [0, 0, 0];
const D = [0, 0, 0];

export class Tells {
  constructor(box) {
    this.box = box;
    this.states = new Map(); // fighter id -> what was going on last frame
  }

  reset() {
    this.states.clear();
  }

  #state(id) {
    let s = this.states.get(id);
    if (!s) {
      s = { low: false, kick: false, dust: 0, heave: 0, long: 1, seen: 0 };
      this.states.set(id, s);
    }
    return s;
  }

  /** A heavy blow of weapon w has been let go. */
  heave(id, w) {
    const s = this.#state(id);
    s.long = landsIn(w);
    s.heave = s.long;
  }

  update(view) {
    const { box } = this;
    let me = null;
    for (const f of view.fighters) if (f.id === view.me) me = f;
    for (const f of view.fighters) {
      const s = this.#state(f.id);
      s.seen = view.time;
      if (!f.alive) {
        s.heave = 0;
        continue;
      }
      if (s.heave > 0) this.#coming(f, s, view.dt, !!me && f !== me && f.target === me.pid);
      if (f.low) this.#low(f, s, view.dt);
      if (f.kick && !s.kick) this.#crouch(f);
      if (f.nerve > 0) this.#proud(f, view);
      s.low = !!f.low;
      s.kick = !!f.kick;
    }
    if (this.states.size > view.fighters.length) for (const [id, s] of this.states) if (s.seen !== view.time) this.states.delete(id);
  }

  /** A star on the weapon and a ring that closes round it at the moment the blow lands. */
  #coming(f, s, dt, forMe) {
    const { sprites } = this.box;
    const w = WEAPON_LIST[f.w];
    if (f.stun || f.down || !w) {
      s.heave = 0;
      return;
    }
    const left = s.heave / s.long;
    s.heave -= dt;
    P[0] = 0;
    P[1] = 0;
    P[2] = w.edge ? w.edge[1] : w.tip;
    qRot(f.wq, P, P);
    const x = P[0] + f.wp[0];
    const y = P[1] + f.wp[1];
    const z = P[2] + f.wp[2];
    const ring = 0.16 + 0.8 * left;
    const star = left > 0.6 ? 0.16 + 0.5 * (left - 0.6) : 0.16;
    sprites.add(LOOK.closing, x, y, z, 0, 0, 0, 1, forMe ? RED.screen : GOLD.screen).shape(ring, ring, forMe ? 0.95 : 0.7);
    sprites.add(LOOK.shimmer, x, y, z, 0, 0, 0, 1, WHITE.screen).shape(star * 1.5, star * 1.5, 1);
  }

  #floor(f) {
    P[0] = f.pos[6];
    P[1] = f.pos[7];
    P[2] = f.pos[8];
    const hit = this.box.under(P);
    if (!hit || P[1] - hit.y > 1.6) return false;
    P[1] = hit.y + 0.05;
    return true;
  }

  /** Somebody is going for the legs: their feet dig in. */
  #low(f, s, dt) {
    const { box } = this;
    s.dust += dt * 16 * box.many;
    if (s.low && s.dust < 1) return;
    if (!this.#floor(f)) return;
    const [, dust] = box.matter(box.floor.box);
    if (!s.low) box.ringOf(LOOK.dust, 7, P, 0.24, 1.5, 0.75, dust);
    s.dust = Math.min(1, s.dust) - 1;
    const a = box.rnd() * 6.28;
    const c = Math.cos(a);
    const d = Math.sin(a);
    box.sprites.add(LOOK.dust, P[0] + c * 0.25, P[1], P[2] + d * 0.25, c * 1.3, 0.2, d * 1.3, 0.7, dust.screen);
  }

  /** Both feet about to leave the ground, towards you. */
  #crouch(f) {
    const { box } = this;
    if (!this.#floor(f)) return;
    const [, dust] = box.matter(box.floor.box);
    D[0] = -Math.sin(f.yaw);
    D[1] = 0.3;
    D[2] = -Math.cos(f.yaw);
    box.spray(LOOK.dust, 9, P, D, 0.4, 1.6, 4, 1.1, [dust]);
    box.sprites.add(LOOK.shock, P[0], P[1] - 0.02, P[2], 0, 0, 0, 0.4, dust.screen).aim(0, 1, 0);
  }

  /** Hyped: an electric ring on the floor for as long as it lasts, bolts jumping off it, blinking when it is nearly over. */
  #proud(f, view) {
    if (!this.#floor(f)) return;
    const { box } = this;
    const over = f.nerve < 0.25 && Math.sin(view.time * 22) < 0;
    const size = 1.15 + 0.05 * Math.sin(view.time * 7);
    box.sprites.add(LOOK.proud, P[0], P[1] - 0.02, P[2], 0, 0, 0, 1).aim(0, 1, 0).shape(size, size, over ? 0.25 : 0.9);
    if (box.rnd() < view.dt * 9 * box.many) {
      const a = box.rnd() * 6.28;
      box.sprites.add(LOOK.zap, P[0] + Math.cos(a) * 0.52, P[1] + box.range(0.1, 1.5), P[2] + Math.sin(a) * 0.52, 0, 0.8, 0, 1, (box.rnd() < 0.25 ? WHITE : VOLT).screen);
    }
  }
}
