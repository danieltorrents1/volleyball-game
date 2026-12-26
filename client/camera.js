// Where to look from. In a fight: third person, locked on to one enemy, the player a little left of the middle, the enemy right
// of it, never one hidden behind the other, because the whole game is about seeing what the other one is about to do.
// Out in the streets: over the right shoulder, and the player looks where they like (see street/walk.js for when it is which).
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

/**
 * Walking about. eye: where the arm of the camera hangs, above the hips; side, above, back: how far it goes from there, over: and how much higher right behind the head; up, down: how far one can look, in radians;
 * rest: how one looks to begin with; fov: the lens, wide: what a jog adds to it; tall: the lens of an upright screen.
 */
export const ROAM = { eye: 0.62, side: 0.45, above: 0.16, over: 0.22, back: 3.2, up: 0.61, down: -1.05, rest: -0.14, fov: 52, wide: 5, tall: 64 };
const HIPS = 0.92; // above the ground, for somebody who stands
const SWAY = 0.22; // so far the hips may bob or duck before the camera takes any notice
const BLEND = 0.35; // seconds from one way of looking to the other
const JUMP = 3; // metres in one picture: nobody walks as fast as that, so it was a door
/**
 * ball: that much round the camera has to be free, wide: and beside the head, feel: and with that much it feels ahead. close, open: how quickly it comes in for a wall and goes out again, per
 * second. soon: so many seconds ahead it looks for walls that are about to be there, and comes in for them at `calm` metres per second, never quicker than `quick`;
 * spin: how quickly somebody may turn, in radians per second, for that to make sense.
 */
const ARM = { ball: 0.2, wide: 0.32, feel: 0.5, close: 12, open: 2.6, soon: [0.07, 0.14, 0.21, 0.28, 0.35, 0.43], calm: 6.5, quick: 9, spin: 4 };
/**
 * Over the right shoulder, close beside the head on either side, or over the left one: whichever leaves most room behind, now and `soon` seconds from now.
 * like: so many metres more or less it may be, for right is where one is used to it, and the head does not stand in the middle of the picture; stay: and so many less
 * where it is already; rate: how quickly it goes over, per second.
 */
const SHOULDER = { at: [1, 0.35, -0.35, -1], like: [0.5, 0, -0.1, 0.15], stay: 0.25, rate: 6, soon: 0.35 };
/** In a fight it stands to the right of the player. If that is no more than `tight` of the way, and on the left there is `more` room, it goes there. */
const FLANK = { tight: 0.7, more: 0.3, rate: 5 };
/** One's own figure goes when the camera is nearer to the head than that, comes back when it is further off than that (metres), and takes so many seconds for it. */
/** With no room behind the player it looks over their head and not at it: so many metres higher right behind them, on a walk and in a fight. */
const RISE = { walk: 0.35, fight: 0.7 };
const GHOST = { near: 0.6, far: 0.72, takes: 0.12 };

const along = (table, x) => {
  let [x0, y0] = table[0];
  for (const [x1, y1] of table) {
    if (x < x1) return x <= x0 ? y0 : lerp(y0, y1, (x - x0) / (x1 - x0));
    [x0, y0] = [x1, y1];
  }
  return y0;
};
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);
/** The way back from somebody who looks along yaw and tilt. */
const behind = (yaw, tilt) => [-Math.sin(yaw) * Math.cos(tilt), -Math.sin(tilt), -Math.cos(yaw) * Math.cos(tilt)];
const hips = (f) => [f.pos[6], f.pos[7], f.pos[8]];

/** What one can see past: posts and lamps, and wire. */
const airy = (b) => (b.h[0] < 0.15 && b.h[2] < 0.15) || b.tag === 'fence' || b.tag === 'rail';

/**
 * How far a ball of r metres gets from p in the unit direction d before it touches something, `far` at the most. A wall that p is nearer to than r is
 * taken to be just as far away as it is, so that one can look along it.
 */
export function sweep(ground, p, d, far, r) {
  let most = far;
  for (const b of ground.near(p[0] + (d[0] * far) / 2, p[2] + (d[2] * far) / 2, far / 2 + r)) {
    const x = p[0] - b.c[0];
    const y = p[1] - b.c[1];
    const z = p[2] - b.c[2];
    const along = -(x * d[0] + y * d[1] + z * d[2]);
    const reach = b.r + r * 2;
    if (along < -reach || along - reach > most || b.src.gate || airy(b)) continue;
    let gap = -1e9;
    for (let i = 0; i < 3; i++) {
      const a = i === 0 ? b.ax : i === 1 ? b.ay : b.az;
      gap = Math.max(gap, Math.abs(x * a[0] + y * a[1] + z * a[2]) - b.h[i]);
    }
    if (gap <= 0) continue; // p is inside of it: whoever looks from there sees nothing either way
    const fat = Math.min(r, gap - 0.01);
    let t0 = -1e9;
    let t1 = 1e9;
    for (let i = 0; i < 3; i++) {
      const a = i === 0 ? b.ax : i === 1 ? b.ay : b.az;
      const q = x * a[0] + y * a[1] + z * a[2];
      const v = d[0] * a[0] + d[1] * a[1] + d[2] * a[2];
      const h = b.h[i] + fat;
      if (Math.abs(v) < 1e-9) {
        if (Math.abs(q) > h) t0 = 2e9;
        continue;
      }
      const s = v > 0 ? 1 : -1;
      t0 = Math.max(t0, (-s * h - q) / v);
      t1 = Math.min(t1, (s * h - q) / v);
    }
    if (t0 <= t1 && t0 >= 0 && t0 < most) most = t0;
  }
  return most;
}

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
    // Out in the streets only:
    this.walls = null; // the Ground there, if walls count: the arenas were built so that they need not
    this.gaze = { yaw: 0, tilt: ROAM.rest }; // where the player looks. They turn it, nobody else
    this.free = false; // over the shoulder now, and not in a fight?
    this.arm = 1; // how much of the way to where it wants to be there is room for
    this.want = 1; // over which shoulder: 1 = the right one, -1 = the left one
    this.side = 1; // and where it is on its way there
    this.facing = 1; // in a fight: 1 = on the player's right, -1 = on their left
    this.flank = 1; // and where it is on its way there
    this.turning = 0; // how quickly the player turns their head just now
    this.before = 0; // and where they looked a moment ago
    this.left = 0; // seconds until it has gone over from the one to the other
    this.was = { p: null, yaw: 0, pitch: 0, fov: FOV }; // where it was then, seen from the player
    this.off = null; // and how far off that was from where it had to go: metres, radians, radians, degrees
    this.pitch = 0;
    this.lens = 0; // how much of a jog it is, 0 to 1
    this.ghost = 1; // how much of the player's own figure there is to be seen
    this.hides = false; // and is it on its way out?
    this.cuts = 0; // how often it has been somewhere else all at once
    Object.assign(this, { right: [-1, 0, 0], up: [0, 1, 0], forward: [0, 0, 1], tan: 0.45, shiftX: 0, shiftY: 0 });
  }

  /** The next picture need not follow from the last one. */
  cut() {
    this.fresh = true;
    this.left = 0;
  }

  /** Back from the streets: here no wall counts, and nobody but the fight turns the camera. */
  home() {
    this.walls = null;
    this.free = false;
    this.ghost = this.flank = this.facing = 1;
    this.cut();
  }

  /** Follows the fight. me, target: fighters of the view or null; bird: the player's pigeon or null; size: { w, h }. */
  fight(view, { me, target, bird, winner, size, dt }) {
    this.shift = [0, 0];
    if (this.free) {
      this.#over(false);
      this.round = this.gaze.yaw; // it sets off from where one was looking
      this.to = this.last = null;
    }
    if (this.walls !== null) this.#door(me);
    this.fov = size.h > size.w ? 62 : FOV;
    if (view.phase === PHASE.ROUND_OVER || view.phase === PHASE.MATCH_OVER) {
      const star = view.fighters.find((f) => f.pid === winner && f.alive);
      if (star && (view.clock > 1.7 || view.phase === PHASE.MATCH_OVER)) return this.#circle(star, size, dt);
    }
    if (me && (me.alive || !bird)) this.#follow(view, me, target, size, dt);
    else this.#watch(view, bird, size, dt);
    this.fresh = false;
    if (this.walls !== null) {
      this.gaze.yaw = this.yaw;
      this.gaze.tilt = clamp(this.pitch, ROAM.down, ROAM.up);
    }
  }

  /** The player turns their head: radians to the left and up. */
  turn(yaw, tilt) {
    this.gaze.yaw = wrapAngle(this.gaze.yaw + yaw);
    this.gaze.tilt = clamp(this.gaze.tilt + tilt, ROAM.down, ROAM.up);
  }

  /** Walking about. quick: how much of a jog it is, 0 to 1. */
  roam(view, { me, quick, size, dt }) {
    this.shift = [0, 0];
    this.walls = view.ground;
    if (!this.free) this.#over(true);
    this.#door(me);
    if (this.fresh) {
      this.gaze.yaw = me.yaw;
      this.gaze.tilt = ROAM.rest;
      this.lens = quick;
    }
    this.lens += (quick - this.lens) * ease(2.5, dt);
    this.fov = (size.h > size.w ? ROAM.tall : ROAM.fov) + ROAM.wide * this.lens;
    const p = hips(me);
    p[1] = this.#level(me, p);
    if (this.fresh || !this.at) this.at = p;
    const near = ease(16, dt);
    this.at = [lerp(this.at[0], p[0], near), lerp(this.at[1], p[1], ease(9, dt)), lerp(this.at[2], p[2], near)];

    const { yaw, tilt } = this.gaze;
    const back = behind(yaw, tilt);
    const eye = [this.at[0], this.at[1] + ROAM.eye, this.at[2]];
    const turned = this.fresh || dt <= 0 ? 0 : clamp(wrapAngle(yaw - this.before) / dt, -ARM.spin, ARM.spin);
    this.before = yaw;
    this.turning += (turned - this.turning) * ease(20, dt);
    this.want = this.#shoulder(eye, yaw, tilt, this.#ahead(me, eye, yaw, SHOULDER.soon));
    this.side = this.fresh ? this.want : this.side + (this.want - this.side) * ease(SHOULDER.rate, dt);
    this.#reach(this.#beside(eye, yaw, this.side), back, ROAM.back, dt, this.#coming(me, eye, yaw, tilt));
    this.fresh = false;
    this.#point(yaw, tilt, dt);
  }

  // A point beside the head, side = 1 over the right shoulder. First there and then back from there: so the head never stands in the middle of the picture, however
  // near the camera comes.
  #beside(eye, yaw, side) {
    const [x, y] = [ROAM.side * side, ROAM.above + ROAM.over * (1 - Math.abs(side))];
    const l = Math.hypot(x, y);
    const d = [(-Math.cos(yaw) * x) / l, y / l, (Math.sin(yaw) * x) / l];
    const out = sweep(this.walls, eye, d, l, ARM.wide); // not right up to a wall, or there would be no way back along it
    return [eye[0] + d[0] * out, eye[1] + d[1] * out, eye[2] + d[2] * out];
  }

  // Along a wall there is no room behind the shoulder on that side, but there is behind the other. then: where one will be in a moment, for corners.
  #shoulder(eye, yaw, tilt, then) {
    let best = this.want;
    let most = -1;
    for (let i = 0; i < SHOULDER.at.length; i++) {
      const s = SHOULDER.at[i];
      const now = sweep(this.walls, this.#beside(eye, yaw, s), behind(yaw, tilt), ROAM.back, ARM.feel);
      const next = sweep(this.walls, this.#beside(then.p, then.yaw, s), behind(then.yaw, tilt), ROAM.back, ARM.feel);
      const k = Math.min(now, next) + SHOULDER.like[i] + (s === this.want ? SHOULDER.stay : 0);
      if (k > most) {
        most = k;
        best = s;
      }
    }
    return best;
  }

  // Where the player will be, and look, if they go on walking and turning like this for t seconds. A wall stops them.
  #ahead(me, eye, yaw, t) {
    const speed = Math.hypot(me.vel[0], me.vel[2]);
    if (speed < 0.1) return { p: eye, yaw: yaw + this.turning * t };
    const way = [me.vel[0] / speed, 0, me.vel[2] / speed];
    const go = sweep(this.walls, eye, way, speed * t, ARM.ball);
    return { p: [eye[0] + way[0] * go, eye[1], eye[2] + way[2] * go], yaw: yaw + this.turning * t };
  }

  // How far back there will be room soon. It only has to be that near when they are there, so there is time to come in.
  #coming(me, eye, yaw, tilt) {
    let most = ROAM.back;
    for (const t of ARM.soon) {
      const then = this.#ahead(me, eye, yaw, t);
      most = Math.min(most, sweep(this.walls, this.#beside(then.p, then.yaw, this.side), behind(then.yaw, tilt), ROAM.back, ARM.ball) + ARM.calm * t);
    }
    return most;
  }

  // From one way of looking to the other. What it is off by from where it ought to be then goes away in BLEND seconds, whatever both of them do meanwhile.
  #over(free) {
    this.free = free;
    this.left = this.fresh ? 0 : BLEND;
    this.off = null;
    this.was = { p: this.at === null ? null : [this.p[0] - this.at[0], this.p[1] - this.at[1], this.p[2] - this.at[2]], yaw: this.yaw, pitch: this.pitch, fov: this.fov };
  }

  // Whoever goes through a door is somewhere else all at once, and so is the camera.
  #door(me) {
    if (!me || !this.at || this.fresh) return;
    const p = hips(me);
    if (Math.hypot(p[0] - this.at[0], p[1] - this.at[1], p[2] - this.at[2]) < JUMP) return;
    this.fresh = true;
    this.left = 0;
    this.arm = 1;
    this.cuts++;
  }

  // The height of somebody's hips without the bobbing: what counts is the ground they walk on, unless they duck, leap or fall.
  #level(me, p) {
    if (!me.alive || me.down || me.air) return p[1];
    const floor = this.walls.floor(p[0], p[2], p[1]);
    if (floor === null) return p[1];
    const most = clamp(p[1] - (floor.y + HIPS), -SWAY, SWAY);
    return p[1] - most;
  }

  // Goes `far` metres from a point near the player, or as far as there is room. Comes in quickly, goes out slowly, and never stands in a wall.
  // soon: no further than that, for a wall that is about to be there.
  #reach(from, d, far, dt, soon = far) {
    const free = sweep(this.walls, from, d, far, ARM.ball);
    // Feeling a little further round it comes in before it has to.
    const want = Math.min(free, sweep(this.walls, from, d, far, ARM.feel) + ARM.feel - ARM.ball) / far;
    const was = this.fresh ? free / far : this.arm;
    this.arm = this.fresh ? want : this.arm + (want - this.arm) * ease(want < this.arm ? ARM.close : ARM.open, dt);
    this.arm = Math.min(Math.max(Math.min(this.arm, soon / far), was - (ARM.quick * dt) / far), free / far);
    const l = this.arm * far;
    this.p = [from[0] + d[0] * l, from[1] + d[1] * l, from[2] + d[2] * l];
    this.p[1] += sweep(this.walls, this.p, [0, 1, 0], (1 - this.arm) * (this.free ? RISE.walk : RISE.fight), ARM.ball);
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
    if (target && target !== this.last && Math.abs(dist) < 40) this.last = target;
    const turn = wrapAngle(want - this.round) * ease(TURN * clamp(dist / 1.4, 0.25, 1), dt);
    this.round = this.fresh ? want : wrapAngle(this.round + clamp(turn, -5.5 * dt, 5.5 * dt));

    // Sweep in from afar while the seconds are counted.
    const intro = view.phase === PHASE.COUNTDOWN ? 1 - smooth(view.clock / INTRO) : 0;
    const side = along(SIDE, dist) + intro * 1.1;
    const back = along(BACK, dist) * (1 + intro * 0.9);
    const f = [Math.sin(this.round), Math.cos(this.round)];
    const r = [-f[1], f[0]];
    const c = Math.cos(side) * back;
    const s = Math.sin(side) * back * (this.walls === null ? 1 : this.#flank(f, r, side, back, dt));
    this.p = [this.at[0] - f[0] * c + r[0] * s, this.at[1] + HEAD + intro * 0.9, this.at[2] - f[1] * c + r[1] * s];
    if (this.walls !== null) {
      const eye = [this.at[0], this.at[1] + ROAM.eye, this.at[2]];
      const d = [this.p[0] - eye[0], this.p[1] - eye[1], this.p[2] - eye[2]];
      const l = Math.hypot(d[0], d[1], d[2]);
      this.#reach(eye, [d[0] / l, d[1] / l, d[2] / l], l, dt);
    }

    const aspect = size.w / size.h;
    const to = this.to || [this.at[0] + f[0] * 3.4, this.at[1], this.at[2] + f[1] * 3.4];
    const bearing = Math.atan2(to[0] - this.p[0], to[2] - this.p[2]);
    const tan = Math.tan((this.fov * Math.PI) / 360);
    const yaw = bearing + Math.atan(ENEMY_AT * tan * aspect) * this.flank;
    const far = Math.hypot(to[0] - this.p[0], to[2] - this.p[2]);
    const y = lerp(to[1], this.at[1], 0.4) + 0.12;
    this.#point(yaw, Math.atan2(y - this.p[1], far), dt);
  }

  // Where a wall or a car stands to the right of the player the camera goes round to their left: 1 = right, -1 = left, and in between while it is on its way.
  #flank(f, r, side, back, dt) {
    const eye = [this.at[0], this.at[1] + ROAM.eye, this.at[2]];
    const room = (k) => {
      const d = [r[0] * Math.sin(side) * k - f[0] * Math.cos(side), 0.07, r[1] * Math.sin(side) * k - f[1] * Math.cos(side)];
      return sweep(this.walls, eye, d, back, ARM.ball) / back;
    };
    const [here, there] = [room(this.facing), room(-this.facing)];
    if ((here < FLANK.tight && there > here + FLANK.more) || (this.facing < 0 && there > 0.95)) this.facing = -this.facing;
    this.flank = this.fresh ? this.facing : this.flank + (this.facing - this.flank) * ease(FLANK.rate, dt);
    return this.flank;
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

  #point(yaw, pitch, dt = 0) {
    if (this.left > 0) [yaw, pitch] = this.#blend(yaw, pitch, dt);
    this.yaw = wrapAngle(yaw);
    this.pitch = pitch;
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

  // On the way from one way of looking to the other: what is left of the old one on top of the new one.
  #blend(yaw, pitch, dt) {
    const { was, at } = this;
    if (was.p === null) {
      this.left = 0;
      return [yaw, pitch];
    }
    this.off ??= { p: [was.p[0] - (this.p[0] - at[0]), was.p[1] - (this.p[1] - at[1]), was.p[2] - (this.p[2] - at[2])], yaw: wrapAngle(was.yaw - yaw), pitch: was.pitch - pitch, fov: was.fov - this.fov };
    this.left = Math.max(0, this.left - dt);
    const { off } = this;
    const k = smooth(this.left / BLEND);
    const eye = [at[0], at[1] + ROAM.eye, at[2]];
    const d = [this.p[0] + off.p[0] * k - eye[0], this.p[1] + off.p[1] * k - eye[1], this.p[2] + off.p[2] * k - eye[2]];
    const l = Math.hypot(d[0], d[1], d[2]);
    if (l > 0.05) {
      for (let i = 0; i < 3; i++) d[i] /= l;
      const free = sweep(this.walls, eye, d, l, ARM.ball); // not through a corner either
      this.p = [eye[0] + d[0] * free, eye[1] + d[1] * free, eye[2] + d[2] * free];
    }
    this.fov += off.fov * k;
    return [yaw + off.yaw * k, pitch + off.pitch * k];
  }

  /** How much of the player's own figure to show: from inside a head there is nothing to see. */
  near(me, dt) {
    const d = me === null ? 9 : Math.hypot(this.p[0] - me.pos[0], this.p[1] - me.pos[1], this.p[2] - me.pos[2]);
    if (d < GHOST.near) this.hides = true;
    else if (d > GHOST.far) this.hides = false;
    this.ghost = clamp(this.ghost + (this.hides ? -dt : dt) / GHOST.takes, 0, 1);
  }
}
