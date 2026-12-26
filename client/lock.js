// Whom the player is fighting. The nearest enemy by itself; another one when they swipe at them or ask for the next.
// Out in the streets most people are nobody's enemy: there only those are taken by themselves who are a danger (street/walk.js).
import { onScreen } from './input/aim.js';

const STICKY = 0.62; // somebody else must be this much nearer to take over by themselves
const LOYAL = 1.2; // seconds before that can happen again
const CHOSEN = 4; // seconds a choice of the player's own stands, whoever comes near
const LIES = 4; // metres: in the streets we go on facing whom we have beaten, for they wait for our word, unless a danger is nearer than that

const away = (me, f) => Math.hypot(f.pos[6] - me.pos[6], f.pos[7] - me.pos[7], f.pos[8] - me.pos[8]);

export const enemiesOf = (me, view) => view.fighters.filter((f) => f.alive && f !== me && (me.team < 0 || f.team !== me.team));

export class Lock {
  constructor() {
    this.id = -1;
    this.since = 0;
    this.until = 0;
    this.picked = false; // has the player chosen them, or did it happen by itself?
  }

  /**
   * wish: from the controls. town: null, or { reach: nobody further away than that, danger: [ids of those who are taken by themselves], only: an id if it can
   * be nobody else, or -1 }. Returns the fighter to face, or null.
   */
  update(view, me, wish, cam, size, town = null) {
    if (!me || !me.alive) {
      this.drop();
      return null;
    }
    const now = view.time;
    let foes = enemiesOf(me, view);
    if (town !== null) foes = foes.filter((f) => (town.only >= 0 ? f.id === town.only : away(me, f) < town.reach));
    let mine = foes.find((f) => f.id === this.id) || null;
    if (wish.next && foes.length > (town === null ? 1 : 0)) {
      // From left to right across the screen, then round again.
      const side = (f) => (f.pos[6] - cam.p[0]) * cam.right[0] + (f.pos[8] - cam.p[2]) * cam.right[2];
      const row = [...foes].sort((a, b) => side(a) - side(b));
      if (town !== null && mine === null) mine = this.#ahead(foes, cam);
      else mine = row[(Math.max(0, row.indexOf(mine)) + wish.next + row.length) % row.length];
      this.until = now + CHOSEN;
      this.picked = true;
    }
    for (const s of town === null ? wish.strokes : [...wish.strokes, ...wish.picks]) {
      if (!s.a) continue;
      const hit = this.#swipedAt(s, foes, mine, cam, size);
      if (hit && hit !== mine) {
        mine = hit;
        this.until = now + CHOSEN;
        this.picked = true;
      }
    }
    // In the streets a choice stands until that person is gone, or somebody else turns out to be a danger.
    const lies = town !== null && mine !== null && mine.floor;
    if (town !== null && mine && !this.picked && !lies && !town.danger.includes(mine.id)) mine = null;
    if (!mine || lies || (now > this.until && now - this.since > LOYAL)) {
      let best = mine;
      let near = lies ? LIES : mine ? away(me, mine) * STICKY : Infinity;
      for (const f of foes) {
        if (f === mine || (town !== null && !town.danger.includes(f.id))) continue;
        const d = away(me, f);
        if (d < near) {
          near = d;
          best = f;
        }
      }
      if (mine !== best) this.picked = false;
      mine = best;
    }
    if (mine && mine.id !== this.id) this.since = now;
    this.id = mine ? mine.id : -1;
    if (!mine) this.picked = false;
    return mine;
  }

  /** Nobody any more. */
  drop() {
    this.id = -1;
    this.picked = false;
  }

  // Whoever stands nearest to the middle of the picture.
  #ahead(foes, cam) {
    let best = foes[0];
    let most = -9;
    for (const f of foes) {
      const v = [f.pos[0] - cam.p[0], f.pos[1] - cam.p[1], f.pos[2] - cam.p[2]];
      const l = Math.hypot(v[0], v[1], v[2]) || 1;
      const k = (v[0] * cam.forward[0] + v[1] * cam.forward[1] + v[2] * cam.forward[2]) / l;
      if (k > most) {
        most = k;
        best = f;
      }
    }
    return best;
  }

  // Somebody else, if the stroke clearly went through them and not through the one we are fighting.
  #swipedAt({ a, b = a }, foes, mine, cam, size) {
    const miss = (f) => {
      const top = onScreen([f.pos[0], f.pos[1] + 0.1, f.pos[2]], cam, size);
      const low = onScreen([f.pos[6], f.pos[7] - 0.6, f.pos[8]], cam, size);
      if (!top || !low) return Infinity;
      let best = Infinity;
      for (let i = 0; i <= 8; i++) {
        const x = a[0] + ((b[0] - a[0]) * i) / 8;
        const y = a[1] + ((b[1] - a[1]) * i) / 8;
        const dy = y < top[1] ? top[1] - y : y > low[1] ? y - low[1] : 0;
        const k = Math.min(1, Math.max(0, (y - top[1]) / Math.max(1, low[1] - top[1])));
        best = Math.min(best, Math.hypot(x - (top[0] + (low[0] - top[0]) * k), dy) / top[2]);
      }
      return best;
    };
    if (mine && miss(mine) < 0.45) return mine;
    let best = null;
    let near = 0.3;
    for (const f of foes) {
      const d = miss(f);
      if (d < near) {
        near = d;
        best = f;
      }
    }
    return best;
  }
}
