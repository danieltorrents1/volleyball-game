// Turns the player's wishes, which are about the screen, into an input for the host, which is about the world.
import { BTN } from '../shared/constants.js';
import { cutLine, freely, level, onSheet, stabPoint } from './input/aim.js';

const CHEST = [0, 0.3];
const hips = (f) => [f.pos[6], f.pos[7], f.pos[8]];

/**
 * me: own living fighter or null, target: the enemy or null, cam: see camera.js, size: of the stage. The result has one
 * field that is not for the host: `hover`, where on the enemy the finger or mouse is, or null.
 */
export function pilot(wish, { me, target, cam, size }) {
  const ahead = level(cam.yaw).f;
  // With an enemy, "up" on the stick is towards them.
  let way = cam.yaw;
  if (me && target) {
    const [dx, dz] = [target.pos[6] - me.pos[6], target.pos[8] - me.pos[8]];
    if (Math.hypot(dx, dz) > 0.4) way = Math.atan2(dx, dz);
  }
  const { r, f } = level(way);
  const middle = target ? hips(target) : me ? [me.pos[6] + ahead[0] * 2.2, me.pos[7], me.pos[8] + ahead[2] * 2.2] : [0, 1, 0];
  const sheet = (p) => onSheet(p[0], p[1], cam, size, cam.yaw, middle);
  const [x, y] = wish.move;
  const hover = wish.at ? near(sheet(wish.at), target) : null;
  const [ax, ay] = hover && (wish.buttons & (BTN.HOLD | BTN.GRAB) || wish.strokes.length) ? hover : CHEST;
  return {
    mx: r[0] * x + f[0] * y,
    mz: r[2] * x + f[2] * y,
    buttons: wish.buttons,
    guard: wish.guard,
    target: target ? target.id : -1,
    yaw: cam.yaw,
    ax,
    ay,
    hover,
    gestures: wish.strokes.map((s) => ({ kind: s.kind, yaw: cam.yaw, ...line(s, sheet, target) })),
  };
}

const near = (p, target) => {
  const q = target ? stabPoint(p) : freely(p);
  return Math.hypot(q[0], q[1]) > 2.4 ? CHEST : q;
};

function line(s, sheet, target) {
  if (s.line) return { ax: s.line[0], ay: s.line[1], bx: s.line[2], by: s.line[3] };
  if (s.kind === 'tap') {
    const [ax, ay] = near(sheet(s.a), target);
    return { ax, ay, bx: 0, by: 0 };
  }
  const [a, b] = [sheet(s.a), sheet(s.b)];
  return target ? cutLine(a, b) : cutLine(freely(a), freely(b));
}
