// Out in the streets: when is it a walk and when a fight, and what camera, lock and controls are told. Pure sums on a `view` (net/timeline.js) and on what the
// streets have said (docs/STREETS.md): no browser, because Roblox gets this through the translator. What stands in front of one: useOf in shared/boards.js.
import { clamp, wrapAngle } from '../../shared/constants.js';
import { CAGE } from '../../shared/town.js';

/**
 * near: metres within which an enemy with a weapon out makes it a fight, far: and beyond which they are left alone again. after: seconds nobody has to be there
 * before it is over; put: the same once one's own weapon is back in the coat. least: how long it stays a walk then, whatever happens but a blow.
 */
export const EYES = { near: 10, far: 14, after: 1.2, put: 0.3, least: 0.5 };
const DRIFT = { after: 1.1, speed: 1.5 }; // without a mouse the view comes round by itself: seconds after the last turn, radians per second at most

const apart = (me, f) => Math.hypot(f.pos[6] - me.pos[6], f.pos[8] - me.pos[8]);

export class Walk {
  constructor() {
    this.fighting = false;
    this.quiet = 0; // seconds without anybody to fight
    this.since = 9; // and since that last changed
    this.town = { reach: EYES.far, danger: [], only: -1 }; // what the lock is told
    this.still = 9; // seconds since the player last turned their head
  }

  /** Before the lock: who is a danger to us. rival: the number of the body one has to fight in the Cage, or -1. */
  threats(view, me, rival = -1) {
    const { town } = this;
    town.only = rival;
    town.danger.length = 0;
    if (rival >= 0) town.danger.push(rival);
    if (me === null || !me.alive || me.away) return town;
    const most = this.fighting ? EYES.far : EYES.near;
    for (const f of view.fighters) {
      if (!f.alive || f.floor || f.id === me.id || f.away || Math.abs(f.pos[7] - me.pos[7]) > 5) continue;
      // Somebody who stands there with empty hands and minds their own business is none, and nobody who lies beaten.
      if (f.id !== rival && (f.w > 0 || f.strike || f.windup || f.target === me.pid) && apart(me, f) < most) town.danger.push(f.id);
    }
    return town;
  }

  /** After it: is this a fight? target: whom the lock has, or null; picked: did the player choose them? */
  decide(me, target, picked, dt) {
    this.since += dt;
    if (me === null || !me.alive) return this.fighting; // as it was until they are up again
    const rival = target !== null && target.id === this.town.only;
    const foe = target !== null && (rival || (!me.away && (picked || target.floor || this.town.danger.includes(target.id))));
    this.quiet = foe ? 0 : this.quiet + dt;
    if (!this.fighting) {
      if (foe && (this.since > EYES.least || target.strike)) this.#turns(true);
    } else if (!me.floor && this.quiet > (me.away ? EYES.put : EYES.after)) this.#turns(false);
    return this.fighting;
  }

  /** Who else is a danger, for the camera. */
  others(view, target) {
    const { danger } = this.town;
    if (danger.length < 2 && (target === null || danger.includes(target.id))) return [];
    return view.fighters.filter((f) => f !== target && danger.includes(f.id));
  }

  #turns(fighting) {
    this.fighting = fighting;
    this.since = 0;
    this.quiet = 0;
  }

  /**
   * The player turns the camera. look: [left, up] in radians since the last picture. drifts: they have no mouse, so when they have not turned it for a while and
   * walk, it comes round behind them by itself.
   */
  turn(camera, me, look, drifts, dt) {
    if (look[0] !== 0 || look[1] !== 0) {
      camera.turn(look[0], look[1]);
      this.still = 0;
      return;
    }
    this.still += dt;
    if (!drifts || this.still < DRIFT.after) return;
    const speed = Math.hypot(me.vel[0], me.vel[2]);
    if (speed < 1) return;
    const aside = wrapAngle(Math.atan2(me.vel[0], me.vel[2]) - camera.gaze.yaw);
    if (Math.abs(aside) > 2.4) return; // they come towards us, and want to
    const k = clamp((this.still - DRIFT.after) / 0.6, 0, 1) * clamp(speed / 4, 0, 1);
    camera.turn(clamp(aside * 1.4, -DRIFT.speed, DRIFT.speed) * k * dt, 0);
  }
}

/** How much of a jog this is, for the lens: 0 at a stroll, 1 at full pace. */
export const jogs = (me) => clamp((Math.hypot(me.vel[0], me.vel[2]) - 2.4) / 2.4, 0, 1);

/** Whom one fights in the Cage: the number of a player, or -1. see: what one knows of the town, shared/boards.js. */
export function rivalOf({ town }, id) {
  const on = town.cage === null ? null : town.cage.on;
  if (on === null || on.phase === 'over') return -1;
  return on.a.id === id ? on.b.id : on.b.id === id ? on.a.id : -1;
}

/** Is this spot inside the Cage? For those who only watch it is a walk like any other. */
export const caged = (me) => me.pos[6] > CAGE.x0 && me.pos[6] < CAGE.x1 && me.pos[8] > CAGE.z0 && me.pos[8] < CAGE.z1;
