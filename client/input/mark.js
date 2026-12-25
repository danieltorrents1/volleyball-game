// Which part of the enemy the finger means: the same rule as in the fight itself (shared/intent.js), worked out from the
// picture on the screen. It lights up under a resting finger or the mouse, and for a moment after every stroke.
import { PART, TARGETS } from '../../shared/constants.js';
import { FATAL, placeName } from '../../shared/injury.js';
import { meant, newIntent } from '../../shared/intent.js';
import { onPart } from '../../shared/rig.js';
import { WEAPON_LIST } from '../../shared/weapons.js';
import { level } from './aim.js';

const STAYS = 420; // ms a stroke stays marked
const intent = newIntent();
const A = [0, 0, 0];
const B = [0, 0, 0];
const END = [0, 0, 0];

/** The two ends of part i (11 = neck) of a fighter in the view; returns its radius. */
export function capsuleOf(f, i, p, q) {
  const [y0, y1, r] = TARGETS[i];
  const part = i === TARGETS.length - 1 ? PART.HEAD : i;
  END[0] = END[2] = 0;
  END[1] = y0;
  onPart(f.pos, f.rot, part, END, p);
  END[1] = y1;
  onPart(f.pos, f.rot, part, END, q);
  return r;
}

function place(f, x, y, r, out) {
  out[0] = f.pos[6] + r[0] * x;
  out[1] = f.pos[7] + y;
  out[2] = f.pos[8] + r[2] * x;
}

/** What a stroke (kind, ax, ay, bx, by on the enemy's sheet, see aim.js) would be aimed at: { part, heart } or null. */
export function markOf(f, g, yaw) {
  const { r } = level(yaw);
  place(f, g.ax, g.ay, r, A);
  if (g.kind === 'slash') place(f, g.bx, g.by, r, B);
  meant(g.kind, A, B, yaw, (i, p, q) => capsuleOf(f, i, p, q), (i) => (f.off & (1 << i)) !== 0, intent);
  if (intent.part < 0) return null;
  let heart = false;
  if (g.kind !== 'slash' && intent.part === PART.CHEST) {
    onPart(f.pos, f.rot, PART.CHEST, [FATAL.heart.x, FATAL.heart.y, 0], B);
    const side = (B[0] - intent.at[0]) * r[0] + (B[2] - intent.at[2]) * r[2];
    heart = Math.hypot(side, B[1] - intent.at[1]) <= FATAL.heart.r;
  }
  return { part: intent.part, heart };
}

export class Marks {
  constructor() {
    this.last = null; // the stroke just made
  }

  /**
   * input: what goes to the host this frame, hover: [x, y] on the sheet of a finger or mouse that is there, or null.
   * Returns { part, name, heart, fresh (0..1, fading, for a stroke that has been made) } or null.
   */
  update(input, hover, { me, target, now }) {
    if (!me || !target) {
      this.last = null;
      return null;
    }
    const w = WEAPON_LIST[me.w];
    const deep = w.kind === 'gun' || (w.sharp && w.stab > 0);
    const named = (m) => m && { part: m.part, heart: m.heart && deep, name: m.heart && deep ? 'Heart' : placeName(m.part, target.hand), fresh: 0 };
    for (const g of input.gestures) {
      const m = named(markOf(target, g, g.yaw));
      this.last = m && { ...m, id: target.id, until: now + STAYS };
    }
    if (this.last && (now > this.last.until || this.last.id !== target.id)) this.last = null;
    if (this.last) return { ...this.last, fresh: (this.last.until - now) / STAYS };
    return hover ? named(markOf(target, { kind: 'tap', ax: hover[0], ay: hover[1] }, input.yaw)) : null;
  }
}
