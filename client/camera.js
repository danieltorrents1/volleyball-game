// Where to look from. Third person, locked on to one enemy: the player a little left of the middle, the enemy right
// of it, never one hidden behind the other, because the whole game is about seeing what the other one is about to do.
// Works on a `view` and plain numbers only.
import { PHASE, clamp, lerp, smooth, wrapAngle } from '../shared/constants.js';

const HEAD = 0.8; // the camera is this far above the player's hips
const SIDE = [[0.9, 0.9], [1.6, 0.74], [2.6, 0.55], [4.5, 0.38], [8, 0.22]]; // distance to the enemy -> how far round to the side
const BACK = [[0.9, 2.65], [3, 2.7], [8, 3.2]]; // and how far behind the player
const ENEMY_AT = 0.17; // where the enemy is on the screen: 0 = middle, 1 = right edge
const FOV = 48;
const TURN = 7; // how eagerly it follows round, per second
const INTRO = 1.9; // seconds of sweeping in at the start of a round
const PRIDE = { turn: 1.7, sway: 0.55, slow: 0.45 }; // round to the winner's face, then gently to and fro: radians, per second

const along = (table, x) => {
  let [x0, y0] = table[0];
  for (const [x1, y1] of table) {
    if (x < x1) return x <= x0 ? y0 : lerp(y0, y1, (x - x0) / (x1 - x0));
    [x0, y0] = [x1, y1];
  }
  return y0;
};
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);
const hips = (f) => [f.pos[6], f.pos[7], f.pos[8]];

export class Camera {
  constructor() {
    this.p = [0, 1.6, 4];
    this.look = [0, 1.2, 0];
    this.fov = FOV;
    this.shift = [0, 0]; // moves the whole picture: 1 = half a screen to the right or up
    this.roll = 0;
    this.yaw = 0; // the way it looks, level
    this.round = 0; // the way it goes round the player, towards the enemy
    this.at = null; // the player, smoothed
    this.to = null; // the enemy, smoothed
    this.spin = 0;
    this.sway = 0;
    this.fresh = true;
    Object.assign(this, { right: [-1, 0, 0], up: [0, 1, 0], forward: [0, 0, 1], tan: 0.45, shiftX: 0, shiftY: 0 });
  }

  /** The next picture need not follow from the last one. */
  cut() {
    this.fresh = true;
  }

  /** Follows the fight. me, target: fighters of the view or null; bird: the player's pigeon or null; size: { w, h }. */
  fight(view, { me, target, bird, winner, size, dt }) {
    this.shift = [0, 0];
    this.fov = size.h > size.w ? 62 : FOV;
    if (view.phase === PHASE.ROUND_OVER || view.phase === PHASE.MATCH_OVER) {
      const star = view.fighters.find((f) => f.pid === winner && f.alive);
      if (star && (view.clock > 1.7 || view.phase === PHASE.MATCH_OVER)) return this.#circle(star, size, dt);
    }
    if (me && (me.alive || !bird)) this.#follow(view, me, target, size, dt);
    else this.#watch(view, bird, size, dt);
    this.fresh = false;
  }

  #follow(view, me, target, size, dt) {
    const p = hips(me);
    if (this.fresh || !this.at) this.at = p;
    const quick = ease(16, dt);
    const slow = ease(me.down || me.air ? 5 : 9, dt);
    this.at = [lerp(this.at[0], p[0], quick), lerp(this.at[1], p[1], slow), lerp(this.at[2], p[2], quick)];
    let dist = 3.4;
    let want = this.round;
    if (target) {
      const e = hips(target);
      if (this.fresh || !this.to) this.to = e;
      const k = ease(target === this.last ? 14 : 5, dt);
      this.to = [lerp(this.to[0], e[0], k), lerp(this.to[1], e[1], ease(6, dt)), lerp(this.to[2], e[2], k)];
      dist = Math.hypot(this.to[0] - this.at[0], this.to[2] - this.at[2]);
      if (dist > 0.35) want = Math.atan2(this.to[0] - this.at[0], this.to[2] - this.at[2]);
    } else {
      this.to = null;
      // Nobody to look at: come round slowly to where the player is heading.
      if (Math.hypot(me.vel[0], me.vel[2]) > 1) want = this.round + clamp(wrapAngle(Math.atan2(me.vel[0], me.vel[2]) - this.round), -1.2, 1.2) * 0.35;
    }
    if (target && target !== this.last && Math.hypot(dist) < 40) this.last = target;
    const turn = wrapAngle(want - this.round) * ease(TURN * clamp(dist / 1.4, 0.25, 1), dt);
    this.round = this.fresh ? want : wrapAngle(this.round + clamp(turn, -5.5 * dt, 5.5 * dt));

    // Sweep in from afar while the seconds are counted.
    const intro = view.phase === PHASE.COUNTDOWN ? 1 - smooth(view.clock / INTRO) : 0;
    const side = along(SIDE, dist) + intro * 1.1;
    const back = along(BACK, dist) * (1 + intro * 0.9);
    const f = [Math.sin(this.round), Math.cos(this.round)];
    const r = [-f[1], f[0]];
    const c = Math.cos(side) * back;
    const s = Math.sin(side) * back;
    this.p = [this.at[0] - f[0] * c + r[0] * s, this.at[1] + HEAD + intro * 0.9, this.at[2] - f[1] * c + r[1] * s];

    const aspect = size.w / size.h;
    const to = this.to || [this.at[0] + f[0] * 3.4, this.at[1], this.at[2] + f[1] * 3.4];
    const bearing = Math.atan2(to[0] - this.p[0], to[2] - this.p[2]);
    const tan = Math.tan((this.fov * Math.PI) / 360);
    const yaw = bearing + Math.atan(ENEMY_AT * tan * aspect);
    const far = Math.hypot(to[0] - this.p[0], to[2] - this.p[2]);
    const y = lerp(to[1], this.at[1], 0.4) + 0.12;
    this.#point(yaw, Math.atan2(y - this.p[1], far));
  }

  // Dead: over the shoulder of one's own pigeon, looking at whoever is still at it.
  #watch(view, bird, size, dt) {
    const alive = view.fighters.filter((f) => f.alive);
    const mid = [0, 1, 0];
    for (const f of alive) for (let i = 0; i < 3; i++) mid[i] += (hips(f)[i] - (i === 1 ? 1 : 0)) / alive.length;
    if (this.fresh || !this.to) this.to = mid;
    const k = ease(4, dt);
    this.to = this.to.map((v, i) => lerp(v, mid[i], k));
    const b = bird ? bird.p : [this.to[0] + Math.sin(this.spin) * 4, this.to[1] + 0.8, this.to[2] + Math.cos(this.spin) * 4];
    if (!bird) this.spin += dt * 0.25;
    if (this.fresh || !this.at) this.at = [...b];
    this.at = this.at.map((v, i) => lerp(v, b[i], ease(8, dt)));
    const want = Math.atan2(this.to[0] - this.at[0], this.to[2] - this.at[2]);
    this.round = this.fresh ? want : wrapAngle(this.round + wrapAngle(want - this.round) * ease(4, dt));
    const back = 2.1;
    const p = [this.at[0] - Math.sin(this.round) * back, this.at[1] + 0.75, this.at[2] - Math.cos(this.round) * back];
    const m = this.fresh ? 1 : ease(6, dt);
    this.p = this.p.map((v, i) => lerp(v, p[i], m));
    const far = Math.hypot(this.to[0] - this.p[0], this.to[2] - this.p[2]);
    this.#point(Math.atan2(this.to[0] - this.p[0], this.to[2] - this.p[2]), Math.atan2(this.to[1] - this.p[1], Math.max(far, 1)));
  }

  // The winner: round to the front of them, and then to and fro.
  #circle(star, size, dt) {
    const c = hips(star);
    if (!this.to) this.to = c;
    const k = this.fresh ? 1 : ease(3, dt);
    this.to = this.to.map((v, i) => lerp(v, c[i], k));
    if (this.star !== star.id) {
      this.star = star.id;
      this.spin = Math.atan2(this.p[0] - c[0], this.p[2] - c[2]);
      this.sway = 0;
    }
    this.sway += dt * PRIDE.slow;
    this.spin += clamp(wrapAngle(star.yaw + Math.sin(this.sway) * PRIDE.sway - this.spin), -PRIDE.turn * dt, PRIDE.turn * dt);
    const p = [this.to[0] + Math.sin(this.spin) * 2.7, this.to[1] + 0.35, this.to[2] + Math.cos(this.spin) * 2.7];
    this.p = this.p.map((v, i) => lerp(v, p[i], this.fresh ? 1 : ease(2.5, dt)));
    this.at = null;
    this.#point(Math.atan2(this.to[0] - this.p[0], this.to[2] - this.p[2]), Math.atan2(this.to[1] + 0.2 - this.p[1], 2.7));
    this.fresh = false;
  }

  /** A fixed picture, for the menus. window: the part of the screen that is free, in pixels. */
  still({ p, look, fov = 42 }, size, window = null) {
    this.p = [...p];
    this.fov = fov;
    this.#point(Math.atan2(look[0] - p[0], look[2] - p[2]), Math.atan2(look[1] - p[1], Math.hypot(look[0] - p[0], look[2] - p[2])));
    if (window) this.frame(window, size);
    this.fresh = true;
    this.at = this.to = null;
  }

  /** Moves the picture so that its middle is in the middle of `window`. */
  frame(window, size) {
    this.shift = [((window.x + window.w / 2) / size.w) * 2 - 1, 1 - ((window.y + window.h / 2) / size.h) * 2];
    [this.shiftX, this.shiftY] = this.shift;
  }

  #point(yaw, pitch) {
    this.yaw = wrapAngle(yaw);
    const c = Math.cos(pitch);
    const s = Math.sin(pitch);
    const [sy, cy] = [Math.sin(yaw), Math.cos(yaw)];
    this.forward = [sy * c, s, cy * c];
    this.right = [-cy, 0, sy];
    this.up = [-sy * s, c, -cy * s];
    this.look = [this.p[0] + this.forward[0], this.p[1] + this.forward[1], this.p[2] + this.forward[2]];
    this.tan = Math.tan((this.fov * Math.PI) / 360);
    this.shiftX = this.shift[0];
    this.shiftY = this.shift[1];
  }
}
