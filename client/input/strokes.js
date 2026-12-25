// Understands one finger (or the mouse) on the fight: swipe = cut, tap = stab or shoot, hold = wind up, then swipe or
// let go for a heavy blow. Knows nothing about browsers: it is told where the finger is and when.

const LEN = 1; // everything below is for a finger; `scale` makes it smaller for a mouse
const RULES = {
  swipe: 46, // px a finger travels before it counts as a cut
  early: 26, // px travelled when lifted that still make a cut
  wander: 14, // px a resting finger may move
  again: 0.4, // cosine of the turn after which a new cut begins without lifting the finger
  rest: 170, // ms the finger must lie still after a cut before it winds up again
  recent: 110, // ms of movement that decide which way a cut goes
};

export class Strokes {
  constructor({ scale = LEN } = {}) {
    this.scale = scale;
    this.down = false;
    this.path = []; // where it has been since the stroke began: [x, y, t]
    this.holding = false; // should the weapon be drawn back?
    this.cut = null; // direction of the cut that this movement has already made
    this.done = []; // what has been understood and not yet fetched: { kind: 'slash', a, b } or { kind: 'tap', a }
  }

  start(x, y, t) {
    this.down = true;
    this.holding = true;
    this.cut = null;
    this.path = [[x, y, t]];
  }

  move(x, y, t) {
    if (!this.down) return;
    this.path.push([x, y, t]);
    if (this.cut) this.#after(t);
    if (!this.cut && this.#far() >= RULES.swipe * this.scale) this.#slash(t);
  }

  end(x, y, t) {
    if (!this.down) return;
    const last = this.path[this.path.length - 1];
    if (last[0] !== x || last[1] !== y) this.move(x, y, t);
    this.down = false;
    this.holding = false;
    if (this.cut) return;
    const quick = t - this.path[0][2] < 350;
    if (quick && this.#far() >= RULES.early * this.scale) this.#slash(t);
    else this.done.push({ kind: 'tap', a: [x, y] });
  }

  /** The finger has been taken away from us: nothing was meant. */
  cancel() {
    this.down = this.holding = false;
    this.path.length = 0;
  }

  /** Time passes also when nothing moves. */
  tick(t) {
    if (this.down && this.cut) this.#after(t);
  }

  take() {
    return this.done.splice(0);
  }

  /** Where the finger is now, or was last. */
  get at() {
    return this.path.length ? this.path[this.path.length - 1] : null;
  }

  // How far the finger is from the place where it last rested.
  #far() {
    const [x, y] = this.path[this.path.length - 1];
    const [x0, y0] = this.#anchor();
    return Math.hypot(x - x0, y - y0);
  }

  // The start of the movement: for a finger that has been resting, the last point before it set off.
  #anchor() {
    const { path } = this;
    const end = path[path.length - 1];
    const small = RULES.wander * this.scale;
    let i = path.length - 1;
    while (i > 0 && end[2] - path[i - 1][2] < 260) i--;
    // Skip what was still rest.
    while (i < path.length - 1 && Math.hypot(path[i + 1][0] - path[i][0], path[i + 1][1] - path[i][1]) < small * 0.08) i++;
    return path[i];
  }

  #slash(t) {
    const from = this.#anchor();
    const to = this.path[this.path.length - 1];
    // The way it goes now says more than the way it started.
    const late = this.path.find((p) => t - p[2] <= RULES.recent) || from;
    const l1 = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
    const l2 = Math.hypot(to[0] - late[0], to[1] - late[1]) || 1;
    const ux = (to[0] - from[0]) / l1 + (l2 > 12 ? (to[0] - late[0]) / l2 : 0);
    const uy = (to[1] - from[1]) / l1 + (l2 > 12 ? (to[1] - late[1]) / l2 : 0);
    const l = Math.hypot(ux, uy) || 1;
    this.cut = [ux / l, uy / l];
    this.holding = false;
    this.done.push({ kind: 'slash', a: [from[0], from[1]], b: [from[0] + this.cut[0] * l1, from[1] + this.cut[1] * l1] });
  }

  // After a cut: coming back the other way is the next cut, lying still is winding up.
  #after(t) {
    const { path } = this;
    const now = path[path.length - 1];
    const then = path.findLast((p) => t - p[2] >= 45) || path[0];
    const dx = now[0] - then[0];
    const dy = now[1] - then[1];
    const l = Math.hypot(dx, dy);
    const turned = l > 10 * this.scale && (dx * this.cut[0] + dy * this.cut[1]) / l < RULES.again - 0.8;
    const still = t - now[2] > RULES.rest || (path.length > 1 && t - path[0][2] > RULES.rest && path.every((p) => t - p[2] > RULES.rest || Math.hypot(p[0] - now[0], p[1] - now[1]) < RULES.wander * this.scale));
    if (turned) {
      // From the furthest point on, it is a new movement.
      let far = 0;
      let k = 0;
      path.forEach((p, i) => {
        const d = (p[0] - path[0][0]) * this.cut[0] + (p[1] - path[0][1]) * this.cut[1];
        if (d >= far) {
          far = d;
          k = i;
        }
      });
      this.path = path.slice(k);
      this.cut = null;
    } else if (still) {
      this.path = [[now[0], now[1], t]];
      this.cut = null;
      this.holding = true;
    }
  }
}
