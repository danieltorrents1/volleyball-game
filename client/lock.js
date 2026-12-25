// Whom the player is fighting. The nearest enemy by itself; another one when they swipe at them or ask for the next.
import { onScreen } from './input/aim.js';

const STICKY = 0.62; // somebody else must be this much nearer to take over by themselves
const LOYAL = 1.2; // seconds before that can happen again
const CHOSEN = 4; // seconds a choice of the player's own stands, whoever comes near

const away = (me, f) => Math.hypot(f.pos[6] - me.pos[6], f.pos[7] - me.pos[7], f.pos[8] - me.pos[8]);

export const enemiesOf = (me, view) => view.fighters.filter((f) => f.alive && f !== me && (me.team < 0 || f.team !== me.team));

export class Lock {
  constructor() {
    this.id = -1;
    this.since = 0;
    this.until = 0;
  }

  /** wish: from the controls. Returns the fighter to face, or null. */
  update(view, me, wish, cam, size) {
    if (!me || !me.alive) {
      this.id = -1;
      return null;
    }
    const now = view.time;
    const foes = enemiesOf(me, view);
    let mine = foes.find((f) => f.id === this.id) || null;
    if (wish.next && foes.length > 1) {
      // From left to right across the screen, then round again.
      const side = (f) => (f.pos[6] - cam.p[0]) * cam.right[0] + (f.pos[8] - cam.p[2]) * cam.right[2];
      const row = [...foes].sort((a, b) => side(a) - side(b));
      mine = row[(Math.max(0, row.indexOf(mine)) + wish.next + row.length) % row.length];
      this.until = now + CHOSEN;
    }
    for (const s of wish.strokes) {
      if (!s.a) continue;
      const hit = this.#swipedAt(s, foes, mine, cam, size);
      if (hit && hit !== mine) {
        mine = hit;
        this.until = now + CHOSEN;
      }
    }
    if (!mine || (now > this.until && now - this.since > LOYAL)) {
      let best = mine;
      let near = mine ? away(me, mine) * STICKY : Infinity;
      for (const f of foes) {
        if (f === mine) continue;
        const d = away(me, f);
        if (d < near) {
          near = d;
          best = f;
        }
      }
      mine = best;
    }
    if (mine && mine.id !== this.id) this.since = now;
    this.id = mine ? mine.id : -1;
    return mine;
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
