// Where to look from. In a fight: third person, locked on to one enemy, the player a little left of the middle, the enemy right
// of it, never one hidden behind the other, because the whole game is about seeing what the other one is about to do.
// Out in the streets: over the right shoulder, and the player looks where they like (see street/walk.js for when it is which).
// Works on a `view` and plain numbers only.
import { PHASE, clamp, lerp, smooth, wrapAngle } from '../shared/constants.js';
import { CAGE } from '../shared/town.js';

const HEAD = 0.8; // the camera is this far above the player's hips
const SIDE = [[0.9, 0.9], [1.6, 0.74], [2.6, 0.55], [4.5, 0.38], [8, 0.22]]; // distance to the enemy -> how far round to the side
const BACK = [[0.9, 2.65], [3, 2.7], [8, 3.2]]; // and how far behind the player
const ENEMY_AT = 0.17; // where the enemy is on the screen: 0 = middle, 1 = right edge
const EDGE = 0.72; // out in the streets the player is no further from the middle than that, so that they are in the picture too
const FOV = 48;
const TURN = 7; // how eagerly it follows round, per second
const INTRO = 1.9; // seconds of sweeping in at the start of a round
const PRIDE = { turn: 1.7, sway: 0.55, slow: 0.45 }; // round to the winner's face, then gently to and fro: radians, per second

/**
 * Walking about. eye: where the arm of the camera hangs, above the hips; side, above, back: how far it goes from there, over: and how much higher right behind the head; up, down: how far one can look, in radians;
 * rest: how one looks to begin with; fov: the lens, wide: what a jog adds to it; tall: the lens of an upright screen.
 */
export const ROAM = { eye: 0.62, side: 0.45, aside: 0.75, above: 0.16, over: 0.22, back: 3.2, up: 0.61, down: -1.05, rest: -0.14, fov: 52, wide: 5, tall: 64 };
const HIPS = 0.92; // above the ground, for somebody who stands
const SWAY = 0.22; // so far the hips may bob or duck before the camera takes any notice
const BLEND = 0.35; // seconds from one way of looking to the other
const JUMP = 3; // metres in one picture: nobody walks as fast as that, so it was a door
const KEEP = 0.27; // metres that the point it hangs from keeps away from walls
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
/** With no room behind the player it looks over their head and not at it: so many metres higher right behind them. */
const RISE = 0.65;
/**
 * One's own figure goes when the camera is nearer to the head than `near`, comes back when it is further off than `far` (metres), and takes so many seconds for it. veil: how much of it
 * is left when it stands between us and the enemy, and there is no better place to look from.
 */
const GHOST = { near: 0.6, far: 0.72, takes: 0.12, veil: 0.35 };
/** Everybody else: gone when they are nearer to the lens than `gone`, whole from `whole` metres on. through: how much is left of whoever stands between the lens and the player. */
const LENS = { gone: 0.75, whole: 1.2, through: 0.35 };
/**
 * A fight out in the streets: nobody has cleared the place for the camera, so it tries where one sees both best. turns: so many radians round from right behind the player, to either side
 * (0 = as far as in an arena), tips: and so many above their eyes. every: seconds between two such looks round; soon: and so many seconds ahead they count as well.
 * What a spot costs: hidden: an enemy whom one does not see; near: no room for the camera, from `room` metres downwards; round, up: every radian away from the usual place; way: every radian
 * to get there, past: and walls that it has to squeeze past on the way; left: the unusual side; out: the player outside of the picture, other: or somebody else who is a danger. stay: what is taken off for the one it has. good: no need to look for another;
 * hold: seconds it stays where it is even so, unless that is worse than `bad`.
 */
const SPOTS = {
  turns: [0, 0.3, 0.6, 0.9, 1.2, 1.5, 1.7], tips: [0.067, 0.45, 0.85], every: 0.05, soon: 0.35, room: 2.2, hidden: 2.4, near: 2.2, round: 0.3, up: 0.55, way: 0.45, left: 0.12, out: 1, other: 0.9, stay: 0.35, past: 1.6, good: 0.06, hold: 0.45, bad: 0.8,
};
/**
 * How eagerly it goes there: round (from a little off to a lot), up and down, per second. clear: so many metres the line to the enemy has to pass beside one's own head, chase: and how
 * eagerly it sees to that. over: radians round from right behind the player within which it goes over their head, lift: and how far up. wide: with no room it sees more: degrees.
 * speed: no quicker than that round the player, in metres per second. climb: with a wall right behind them it looks over their head, from so many metres higher. wink: so many seconds something may stand between the camera and the player before it comes in for it, as long as one sees the enemy: by then it has mostly gone past.
 */
const GOES = { round: [2.2, 7], tip: 5, clear: 0.46, chase: 14, over: 0.35, lift: 0.6, wide: 12, wink: 0.5, speed: 13, climb: 0.65 };
/** Balls round one's own head, chest and hips: whatever is behind them is not to be seen. [part, radius]; soft: and so many metres beside them only half. */
const SELF = [[0, 0.24], [1, 0.24], [2, 0.2]];
const SOFT = 0.2;

const along = (table, x) => {
  let [x0, y0] = table[0];
  for (const [x1, y1] of table) {
    if (x < x1) return x <= x0 ? y0 : lerp(y0, y1, (x - x0) / (x1 - x0));
    [x0, y0] = [x1, y1];
  }
  return y0;
};
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);
/** How far away the camera would like to be: from the side it needs more room, or both of them do not fit into the picture. */
const long = (turn, dist) => (turn < 1.2 ? along(BACK, dist) : clamp((dist * Math.sin(turn)) / 1.4 - dist * Math.cos(turn), along(BACK, dist), 4.6));
/** Every spot in a fight out in the streets, see SPOTS. */
const ALL = [1, -1].flatMap((side) => SPOTS.turns.flatMap((turn) => SPOTS.tips.map((tip) => ({ side, turn, tip }))));
/** The way back from somebody who looks along yaw and tilt. */
const behind = (yaw, tilt) => [-Math.sin(yaw) * Math.cos(tilt), -Math.sin(tilt), -Math.cos(yaw) * Math.cos(tilt)];
const hips = (f) => [f.pos[6], f.pos[7], f.pos[8]];
const chest = (f) => [f.pos[3], f.pos[4], f.pos[5]];

/**
 * Where to put the enemy, 0 = middle, 1 = edge, if the player is so many radians beside them: as far out as it needs for both of them to be in the picture, but they always are.
 * half: half the picture's width, a metre away.
 */
const puts = (apart, half) => clamp(Math.min(Math.tan(clamp(apart - Math.atan(EDGE * half), 0, 1.4)), Math.tan(Math.min(apart, 2.8) / 2)) / half, ENEMY_AT, EDGE);

const PIECE = 3; // metres
/** In the Cage, on its ground? */
const inside = (p) => p[0] > CAGE.x0 && p[0] < CAGE.x1 && p[2] > CAGE.z0 && p[2] < CAGE.z1 && p[1] > -2;

/** What one can see past: posts and lamps, and wire. */
const airy = (b) => (b.h[0] < 0.15 && b.h[2] < 0.15) || b.tag === 'fence' || b.tag === 'rail';
/** The sides of the Cage: [which way: 0 = x, 2 = z, from, to]. */
const SIDES = [[0, CAGE.x0, CAGE.x1], [2, CAGE.z0, CAGE.z1]];

/**
 * How far a ball of r metres gets from p in the unit direction d before it touches something, `far` at the most. A wall that p is nearer to than r is
 * taken to be just as far away as it is, so that one can look along it. ring: whoever fights in the Cage sees no wire: the camera stays in there with them, for
 * right in front of the eyes a rail of the fence is as thick as an arm. Its gates are shut then.
 */
export function sweep(ground, p, d, far, r, ring = false) {
  let most = far;
  if (ring && inside(p)) {
    for (const [i, from, to] of SIDES) {
      const room = d[i] > 0 ? to - p[i] : p[i] - from;
      if (Math.abs(d[i]) > 1e-9) most = Math.min(most, (room - Math.min(r, room - 0.01)) / Math.abs(d[i]));
    }
  }
  let from = 0;
  // Piece by piece: the ground knows what is near to a point, and not what is near to a long line.
  while (from < most) {
    const half = Math.min(PIECE, far - from) / 2;
    most = among(ground.near(p[0] + d[0] * (from + half), p[2] + d[2] * (from + half), half + r), p, d, most, r);
    from += PIECE;
  }
  return most;
}

function among(boxes, p, d, far, r) {
  let most = far;
  for (const b of boxes) {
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

/** How much `me` stands in the way of somebody who looks from q to t: 0 = not at all, 1 = right between them. */
function covers(me, q, t) {
  const d = [t[0] - q[0], t[1] - q[1], t[2] - q[2]];
  const l = d[0] * d[0] + d[1] * d[1] + d[2] * d[2] || 1;
  let most = 0;
  for (const [i, r] of SELF) {
    const v = [me.pos[i * 3] - q[0], me.pos[i * 3 + 1] - q[1], me.pos[i * 3 + 2] - q[2]];
    const s = clamp((v[0] * d[0] + v[1] * d[1] + v[2] * d[2]) / l, 0, 1);
    most = Math.max(most, clamp((r + SOFT - Math.hypot(v[0] - d[0] * s, v[1] - d[1] * s, v[2] - d[2] * s)) / SOFT, 0, 1));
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
    this.ring = false; // does it keep to this side of the wire, for somebody in the Cage?
    this.gaze = { yaw: 0, tilt: ROAM.rest }; // where the player looks. They turn it, nobody else
    this.free = false; // over the shoulder now, and not in a fight?
    this.arm = 1; // how much of the way to where it wants to be there is room for
    this.want = 1; // over which shoulder: 1 = the right one, -1 = the left one
    this.side = 1; // and where it is on its way there
    this.spot = { side: 1, turn: 0, tip: SPOTS.tips[0] }; // in a fight: where it wants to be, see SPOTS. side: 1 = on the player's right, -1 = on their left
    this.wait = 0; // seconds until it looks round for a better one
    this.held = 9; // and since it chose this one
    this.stand = 0; // where it is on its way there: the way it goes round the player,
    this.tip = SPOTS.tips[0]; // how far up,
    this.flank = 1; // and on which side of them, from 1 to -1
    this.long = 2.7; // how far away it would like to be,
    this.puts = ENEMY_AT; // and where in the picture it puts the enemy: -1 = left edge, 1 = right edge
    this.slid = 0; // and how far they have just been moved there: the mouse goes with them, see Controls.carry
    this.veil = false; // does the player stand in their own way?
    this.behind = 0; // for how many seconds has something stood between it and the player?
    this.turning = 0; // how quickly the player turns their head just now
    this.before = 0; // and where they looked a moment ago
    this.left = 0; // seconds until it has gone over from the one to the other
    this.was = { p: null, yaw: 0, pitch: 0, fov: FOV }; // where it was then, seen from the player
    this.off = null; // and how far off that was from where it had to go: metres, radians, radians, degrees
    this.pitch = 0;
    this.lens = 0; // how much of a jog it is, 0 to 1
    this.squeeze = 0; // and how little room there is for it, 0 to 1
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
    this.veil = false;
    this.ghost = this.flank = 1;
    this.puts = ENEMY_AT;
    this.slid = 0;
    this.cut();
  }

  /** Follows the fight. me, target: fighters of the view or null; bird: the player's pigeon or null; size: { w, h }; others: out in the streets, who else is a danger. */
  fight(view, { me, target, bird, winner, size, dt, others = [] }) {
    this.shift = [0, 0];
    if (this.free) {
      this.#over(false);
      this.round = this.stand = this.gaze.yaw; // it sets off from where one was looking
      this.flank = 0;
      this.puts = ENEMY_AT;
      this.tip = SPOTS.tips[0];
      this.wait = 0;
      this.to = this.last = null;
    }
    if (this.walls !== null) this.#door(me);
    this.fov = size.h > size.w ? 62 : FOV;
    if (view.phase === PHASE.ROUND_OVER || view.phase === PHASE.MATCH_OVER) {
      const star = view.fighters.find((f) => f.pid === winner && f.alive);
      if (star && (view.clock > 1.7 || view.phase === PHASE.MATCH_OVER)) return this.#circle(star, size, dt);
    }
    if (me && (me.alive || !bird)) this.#follow(view, me, target, others, size, dt);
    else this.#watch(view, bird, size, dt);
    this.fresh = false;
    if (this.walls !== null) {
      this.gaze.yaw = this.yaw;
      this.gaze.tilt = clamp(this.pitch, ROAM.rest * 2, ROAM.up); // nobody goes on with their eyes on the ground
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
    this.fov = (size.h > size.w ? ROAM.tall : ROAM.fov) + ROAM.wide * this.lens + this.#squeezed(ROAM.back, dt);
    const p = hips(me);
    p[1] = this.#level(me, p);
    if (this.fresh || !this.at) this.at = p;
    const near = ease(16, dt);
    this.at = [lerp(this.at[0], p[0], near), lerp(this.at[1], p[1], ease(9, dt)), lerp(this.at[2], p[2], near)];

    const { yaw, tilt } = this.gaze;
    const back = behind(yaw, tilt);
    const eye = [this.at[0], this.at[1] + ROAM.eye, this.at[2]];
    // It comes in through the gate behind them. From then on, and after a bout, it stays in there until they leave.
    this.ring = inside(this.at) && (this.ring || this.fresh || inside(this.p));
    const turned = this.fresh || dt <= 0 ? 0 : clamp(wrapAngle(yaw - this.before) / dt, -ARM.spin, ARM.spin);
    this.before = yaw;
    this.turning += (turned - this.turning) * ease(20, dt);
    this.want = this.#shoulder(eye, yaw, tilt, this.#ahead(me, eye, yaw, SHOULDER.soon));
    this.side = this.fresh ? this.want : this.side + (this.want - this.side) * ease(SHOULDER.rate, dt);
    this.#reach(this.#beside(eye, yaw, this.side), back, ROAM.back, dt, this.#coming(me, eye, yaw, tilt));
    this.fresh = false;
    this.#point(yaw, tilt, dt);
  }

  // A point beside the head, side = 1 over the right shoulder, and further beside it when there is no room behind them: near as it is then, the head would fill half the picture. First there and then back from there: so the head never stands in the middle of the picture, however
  // near the camera comes.
  #beside(eye, yaw, side) {
    const [x, y] = [lerp(ROAM.side, ROAM.aside, this.squeeze) * side, ROAM.above + ROAM.over * (1 - Math.abs(side))];
    const l = Math.hypot(x, y);
    const d = [(-Math.cos(yaw) * x) / l, y / l, (Math.sin(yaw) * x) / l];
    const out = sweep(this.walls, eye, d, l, ARM.wide, this.ring); // not right up to a wall, or there would be no way back along it
    return [eye[0] + d[0] * out, eye[1] + d[1] * out, eye[2] + d[2] * out];
  }

  // Along a wall there is no room behind the shoulder on that side, but there is behind the other. then: where one will be in a moment, for corners.
  #shoulder(eye, yaw, tilt, then) {
    let best = this.want;
    let most = -1;
    for (let i = 0; i < SHOULDER.at.length; i++) {
      const s = SHOULDER.at[i];
      const now = sweep(this.walls, this.#beside(eye, yaw, s), behind(yaw, tilt), ROAM.back, ARM.feel, this.ring);
      const next = sweep(this.walls, this.#beside(then.p, then.yaw, s), behind(then.yaw, tilt), ROAM.back, ARM.feel, this.ring);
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

  // With a wall right behind the player it sees more, so that their head does not fill the picture: so many degrees.
  #squeezed(back, dt) {
    const tight = clamp((SPOTS.room - this.arm * back) / 1.5, 0, 1);
    this.squeeze = this.fresh ? tight : this.squeeze + (tight - this.squeeze) * ease(4, dt);
    return GOES.wide * this.squeeze;
  }

  // How far back there will be room soon. It only has to be that near when they are there, so there is time to come in.
  #coming(me, eye, yaw, tilt) {
    let most = ROAM.back;
    for (const t of ARM.soon) {
      const then = this.#ahead(me, eye, yaw, t);
      most = Math.min(most, sweep(this.walls, this.#beside(then.p, then.yaw, this.side), behind(then.yaw, tilt), ROAM.back, ARM.ball, this.ring) + ARM.calm * t);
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
  #reach(from, d, far, dt, soon = far, rise = RISE, feel = ARM.feel) {
    const free = sweep(this.walls, from, d, far, ARM.ball, this.ring);
    // Feeling a little further round it comes in before it has to.
    const want = Math.min(free, sweep(this.walls, from, d, far, feel, this.ring) + feel - ARM.ball) / far;
    const was = this.fresh ? free / far : this.arm;
    this.arm = this.fresh ? want : this.arm + (want - this.arm) * ease(want < this.arm ? ARM.close : ARM.open, dt);
    this.arm = Math.min(Math.max(Math.min(this.arm, soon / far), was - (ARM.quick * dt) / far), free / far);
    const l = this.arm * far;
    this.p = [from[0] + d[0] * l, from[1] + d[1] * l, from[2] + d[2] * l];
    this.p[1] += sweep(this.walls, this.p, [0, 1, 0], (1 - this.arm) * rise, ARM.ball);
  }

  #follow(view, me, target, others, size, dt) {
    const p = hips(me);
    if (this.walls !== null) p[1] = this.#level(me, p);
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
    if (this.walls !== null) {
      this.#search(me, target, others, dist, size, dt);
      return;
    }

    // Sweep in from afar while the seconds are counted.
    const intro = view.phase === PHASE.COUNTDOWN ? 1 - smooth(view.clock / INTRO) : 0;
    const side = along(SIDE, dist) + intro * 1.1;
    const back = along(BACK, dist) * (1 + intro * 0.9);
    const f = [Math.sin(this.round), Math.cos(this.round)];
    const r = [-f[1], f[0]];
    const c = Math.cos(side) * back;
    const s = Math.sin(side) * back;
    this.p = [this.at[0] - f[0] * c + r[0] * s, this.at[1] + HEAD + intro * 0.9, this.at[2] - f[1] * c + r[1] * s];
    this.#both(size, dt);
  }

  // Turns to the enemy, so that the player is on the one side of the picture and they are on the other.
  #both(size, dt) {
    const f = [Math.sin(this.round), Math.cos(this.round)];
    const aspect = size.w / size.h;
    const to = this.to || [this.at[0] + f[0] * 3.4, this.at[1], this.at[2] + f[1] * 3.4];
    const bearing = Math.atan2(to[0] - this.p[0], to[2] - this.p[2]);
    const tan = Math.tan((this.fov * Math.PI) / 360);
    if (this.walls !== null) {
      const apart = Math.abs(wrapAngle(Math.atan2(this.at[0] - this.p[0], this.at[2] - this.p[2]) - bearing));
      const want = lerp(ENEMY_AT, puts(apart, tan * aspect), clamp((this.arm * this.long - 0.9) / 0.6, 0, 1)) * this.flank; // no need to make room for somebody who is not to be seen
      const before = this.puts;
      this.puts = this.fresh ? want : before + (want - before) * ease(6, dt);
      this.slid = this.fresh ? 0 : this.puts - before;
    }
    const yaw = bearing + Math.atan(this.puts * tan * aspect);
    const far = Math.hypot(to[0] - this.p[0], to[2] - this.p[2]);
    const y = lerp(to[1], this.at[1], 0.4) + 0.12;
    this.#point(yaw, Math.atan2(y - this.p[1], far), dt);
  }

  // Out in the streets: to the spot from where one sees both, round the player and up, and never through a wall.
  #search(me, target, others, dist, size, dt) {
    const eye = this.#clear([this.at[0], this.at[1] + ROAM.eye, this.at[2]]);
    this.ring = inside(this.at);
    if (this.ring) for (const [i, from, to] of SIDES) eye[i] = clamp(eye[i], from + KEEP, to - KEEP);
    // Where the enemy really is from the player, and not a moment ago: how far beside the player's back the camera stands is what decides whether one sees them.
    const near = target === null ? 0 : Math.hypot(target.pos[6] - me.pos[6], target.pos[8] - me.pos[8]);
    if (near > 0.35) this.round = Math.atan2(target.pos[6] - me.pos[6], target.pos[8] - me.pos[8]);
    if (!this.fresh && near > 0.35 && wrapAngle(this.stand - this.round) * this.spot.side < -0.05) {
      // They have gone past the player: now they are on the other side of them, and there they stay.
      this.#to({ side: -this.spot.side, turn: 0, tip: this.spot.tip });
      this.wait = 0;
    }
    this.wait -= dt;
    this.held += dt;
    if (this.fresh || this.wait <= 0) {
      this.wait = SPOTS.every;
      this.#choose({ me, target, others, eye, then: this.#ahead(me, eye, 0, SPOTS.soon).p, dist, usual: along(SIDE, dist), half: Math.atan((Math.tan((this.fov * Math.PI) / 360) * size.w) / size.h) });
    }
    const { spot } = this;
    const wish = long(spot.turn, dist);
    if (this.fresh) this.long = wish;
    const kept = this.arm * this.long;
    this.long += (wish - this.long) * ease(4, dt);
    const back = this.long;
    this.arm = Math.min(1, kept / back); // it is metres that count
    const want = this.round + spot.side * (spot.turn === 0 ? along(SIDE, dist) : spot.turn);
    const off = wrapAngle(want - this.stand);
    const most = Math.min(5.5, GOES.speed / (kept + 0.1));
    const turn = off * ease(lerp(GOES.round[0], GOES.round[1], clamp(Math.abs(off) / 0.5, 0, 1)), dt);
    const off0 = Math.max(0.3, this.arm * back);
    const least = near > 0.35 ? Math.asin(Math.min(0.95, (GOES.clear * (off0 + near)) / (off0 * near))) : 0;
    const short = Math.max(0, least - wrapAngle(this.stand - this.round) * spot.side) * spot.side * ease(GOES.chase, dt);
    const step = this.fresh ? 0 : clamp(Math.abs(short) > Math.abs(turn) ? short : turn, -most * dt, most * dt);
    this.stand = this.fresh ? want : wrapAngle(this.stand + step * this.#slides(eye, step, back, dt));
    // Right behind the player one's own head would be in the way: so on the way to the other side it goes over it.
    const aside = wrapAngle(this.stand - this.round);
    const over = target === null ? 0 : GOES.lift * (aside * spot.side < 0 ? smooth(1 - (Math.abs(aside) - GOES.over) / 0.4) : smooth(1 - aside * spot.side / GOES.over));
    this.tip = this.fresh ? spot.tip : this.tip + (Math.max(spot.tip, over) - this.tip) * ease(GOES.tip, dt);
    this.flank = clamp(aside / 0.35, -1, 1);
    const way = behind(this.stand, -this.tip);
    if (this.#winks(eye, way, back, target, dt)) {
      const l = this.arm * back;
      this.p = [eye[0] + way[0] * l, eye[1] + way[1] * l, eye[2] + way[2] * l];
    } else {
      this.#reach(eye, way, back, dt, this.#closing(me, eye, back, dt > 0 ? step / dt : 0, Math.max(Math.abs(off), Math.abs(short))), 0, ARM.wide);
      this.p[1] += sweep(this.walls, this.p, [0, 1, 0], GOES.climb * clamp(1 - (this.arm * back) / 1.2, 0, 1), ARM.ball);
    }
    this.fov += this.#squeezed(back, dt);
    this.#both(size, dt);
    this.veil = target !== null && covers(me, this.p, chest(target)) > 0.75;
  }

  // Something has come between the camera and the player. Does it stay where it is for a moment?
  #winks(eye, d, back, target, dt) {
    const long = this.arm * back;
    this.behind = this.fresh || target === null || sweep(this.walls, eye, d, long, ARM.ball, this.ring) > long - 0.3 ? 0 : this.behind + dt;
    if (this.behind === 0 || this.behind > GOES.wink) return false;
    const q = [eye[0] + d[0] * long, eye[1] + d[1] * long, eye[2] + d[2] * long];
    return inside(eye) === inside(q) && this.#free(q) && this.#wall(q, chest(target)) === 0;
  }

  // Does the camera fit in there?
  #free(p) {
    const q = this.#clear(p);
    return Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) + Math.abs(p[2] - q[2]) < 0.05;
  }

  // Out of the walls: whoever leans with their back against one still has a head, and the camera hangs on it.
  #clear(p) {
    const q = [p[0], p[1], p[2]];
    for (const b of this.walls.near(p[0], p[2], KEEP)) {
      if (b.src.gate || airy(b)) continue;
      const d = [q[0] - b.c[0], q[1] - b.c[1], q[2] - b.c[2]];
      let least = 1e9;
      let out = b.ax;
      let sign = 1;
      for (let i = 0; i < 3; i++) {
        const a = i === 0 ? b.ax : i === 1 ? b.ay : b.az;
        const x = d[0] * a[0] + d[1] * a[1] + d[2] * a[2];
        const deep = b.h[i] + KEEP - Math.abs(x);
        if (deep < least) {
          least = deep;
          out = a;
          sign = x < 0 ? -1 : 1;
        }
      }
      if (least > 0) for (let i = 0; i < 3; i++) q[i] += out[i] * sign * least;
    }
    return q;
  }

  // Which spot? o: see #flaws. The usual one if nothing is wrong with it, or else whichever is best, and it rather stays where it is.
  #choose(o) {
    const now = this.spot;
    const usual = { side: now.side, turn: 0, tip: SPOTS.tips[0] };
    const there = now.turn === 0 && now.tip === usual.tip;
    if (this.#flaws(usual, o) < SPOTS.good) {
      if (!there && this.held > SPOTS.hold * 2) this.#to(usual);
      if (there || this.held === 0) return;
    }
    if (!there && this.held < SPOTS.hold && this.#flaws(now, o) < SPOTS.bad) return;
    let best = usual;
    let least = 1e9;
    for (const spot of ALL) {
      const same = spot.side === now.side && spot.turn === now.turn && spot.tip === now.tip;
      const k = this.#flaws(spot, o) + this.#trip(spot, o) + (spot.side < 0 ? SPOTS.left : 0) - (same ? SPOTS.stay : 0);
      if (k < least) {
        least = k;
        best = spot;
      }
    }
    if (best.side !== now.side || best.turn !== now.turn || best.tip !== now.tip) this.#to(best);
  }

  #to(spot) {
    this.spot = spot;
    this.held = 0;
  }

  /**
   * What is wrong with a spot, 0 if nothing is. eye: the player's eyes, then: where they will be soon, dist: how far away the enemy is, usual: how far
   * round in an arena, half: half the width of the picture, in radians.
   */
  #flaws({ side, turn, tip }, { me, target, others, eye, then, dist, usual, half }) {
    const round = turn === 0 ? usual : turn;
    const back = long(turn, dist);
    const d = behind(this.round + side * round, -tip);
    const free = sweep(this.walls, eye, d, back, ARM.ball, this.ring);
    const room = Math.min(free, sweep(this.walls, eye, d, back, ARM.wide, this.ring) + ARM.wide - ARM.ball, sweep(this.walls, then, d, back, ARM.ball, this.ring));
    const tight = clamp((SPOTS.room - room) / 1.5, 0, 1);
    let bad = SPOTS.near * tight * (0.4 + 0.6 * tight) + SPOTS.round * Math.abs(round - usual) + SPOTS.up * (tip - SPOTS.tips[0]);
    if (target === null) return bad;
    const q = [eye[0] + d[0] * free, eye[1] + d[1] * free, eye[2] + d[2] * free];
    const [breast, head] = [chest(target), [target.pos[0], target.pos[1], target.pos[2]]];
    bad += (SPOTS.hidden / 2) * (Math.max(covers(me, q, breast), this.#wall(q, breast)) + Math.max(covers(me, q, head), this.#wall(q, head)));
    // Both have to be in the picture, and whoever else is a danger too if it can be done.
    const bearing = Math.atan2(breast[0] - q[0], breast[2] - q[2]);
    const from = (p) => wrapAngle(Math.atan2(p[0] - q[0], p[2] - q[2]) - bearing);
    const apart = Math.abs(from(chest(me)));
    bad += SPOTS.out * clamp((apart - half * 1.6) / 0.4, 0, 1);
    const middle = side * Math.atan(puts(apart, Math.tan(half)) * Math.tan(half));
    for (const f of others) bad += SPOTS.other * clamp((9 - Math.hypot(f.pos[6] - me.pos[6], f.pos[8] - me.pos[8])) / 3, 0, 1) * clamp((Math.abs(wrapAngle(from(chest(f)) - middle)) - half * 0.92) / 0.15, 0, 1);
    return bad;
  }

  // And what it costs to get there.
  #trip({ side, turn, tip }, { eye, dist, usual }) {
    const back = along(BACK, dist);
    if (this.fresh) return 0;
    const far = wrapAngle(this.round + side * (turn === 0 ? usual : turn) - this.stand);
    if (Math.abs(far) < 0.5) return SPOTS.way * Math.abs(far);
    let least = back;
    for (const part of [0.35, 0.7]) least = Math.min(least, sweep(this.walls, eye, behind(this.stand + far * part, -tip), back, ARM.ball, this.ring));
    return SPOTS.way * Math.abs(far) + SPOTS.past * clamp((1.2 - least) / 0.8, 0, 1);
  }

  // Is there a wall between two points? 0 or 1.
  #wall(q, t) {
    const d = [t[0] - q[0], t[1] - q[1], t[2] - q[2]];
    const l = Math.hypot(d[0], d[1], d[2]) || 1;
    return sweep(this.walls, q, [d[0] / l, d[1] / l, d[2] / l], l, 0.05) < l - 0.4 ? 1 : 0;
  }

  // As #coming, for the way it goes round the player in a fight. spin: how quickly it does, radians per second, and no further than `most`.
  #closing(me, eye, back, spin, most) {
    let room = back;
    for (const t of ARM.soon) room = Math.min(room, sweep(this.walls, this.#ahead(me, eye, 0, t).p, behind(this.stand + clamp(spin * t, -most, most), -this.tip), back, ARM.ball, this.ring) + ARM.calm * t);
    return room;
  }

  // Along a wall a hand's breadth further round takes a metre off its room. How much of a step round can it take without having to jump in? 0 to 1.
  #slides(eye, step, back, dt) {
    const least = this.arm * back - ARM.quick * dt;
    for (const part of [1, 0.5, 0.25]) if (sweep(this.walls, eye, behind(this.stand + step * part, -this.tip), back, ARM.ball, this.ring) >= least) return part;
    return 0;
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
      const free = sweep(this.walls, eye, d, l, ARM.ball, this.ring); // not through a corner either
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
    const most = this.hides ? 0 : this.veil && !this.free ? GHOST.veil : 1;
    const step = dt / GHOST.takes;
    this.ghost += clamp(most - this.ghost, -step, step);
  }

  /**
   * How much there is to be seen of everybody, 0 to 1: sets `solid` for whoever draws them. Whoever walks right past the lens fades, and so does whoever stands between it and the
   * player, or before the enemy, unless they are a danger themselves.
   */
  fades(view, me, target, dt) {
    const step = dt / GHOST.takes;
    for (const f of view.fighters) {
      if (me !== null && f.id === me.id) {
        f.solid = this.ghost;
        continue;
      }
      let near = LENS.whole;
      for (let i = 0; i < 9; i += 3) near = Math.min(near, Math.hypot(this.p[0] - f.pos[i], this.p[1] - f.pos[i + 1], this.p[2] - f.pos[i + 2]));
      let most = clamp((near - LENS.gone) / (LENS.whole - LENS.gone), 0, 1);
      if (me !== null && (target === null || f.id !== target.id)) {
        let hides = covers(f, this.p, chest(me));
        if (target !== null && (f.away || f.w === 0)) hides = Math.max(hides, covers(f, this.p, chest(target)));
        most = Math.min(most, 1 - (1 - LENS.through) * hides);
      }
      f.solid = f.solid === undefined ? most : f.solid + clamp(most - f.solid, -step, step);
    }
  }
}
