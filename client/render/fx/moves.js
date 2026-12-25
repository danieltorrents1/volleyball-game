// The quieter events: feet, falls, water, deaths, pigeons, presents and cups of tea.
import { CHIP, DROP, GOLD, LIME, LOOK, PAPER, PLAYER, SOOT, STEEL, WATER, WHITE, tint } from './looks.js';

const UP = [0, 1, 0];
const D = [0, 0, 0];
const P = [0, 0, 0];
const MINT = tint('#a8ffd0');
const FOAM = tint('#f4fcff');
const PLUM = tint('#cfc6d6');

const set = (out, x, y, z) => {
  out[0] = x;
  out[1] = y;
  out[2] = z;
  return out;
};

/** The dust of whatever is under p. */
const dustAt = (box, p) => box.matter(box.under(p) ? box.floor.box : null)[1];

export function leap(box, p, f) {
  const dust = dustAt(box, p);
  const v = f?.vel || UP;
  const l = Math.hypot(v[0], v[2]) || 1;
  set(P, p[0], (box.floor.y > -1e5 ? box.floor.y : p[1]) + 0.06, p[2]);
  // Kicked out backwards, away from where they are going.
  box.spray(LOOK.dust, 6, P, set(D, (-v[0] / l) * 0.9, 0.25, (-v[2] / l) * 0.9), 0.45, 1.2, 3.6, 0.9, [dust]);
}

export function land(box, p, v) {
  if (v < 2.5) return;
  const k = Math.min(1.5, v / 7);
  const dust = dustAt(box, p);
  set(P, p[0], box.floor.y > -1e5 ? box.floor.y : p[1], p[2]);
  box.ringOf(LOOK.dust, 4 + 7 * k, P, 0.16, 1.4 + 2.6 * k, 0.6 + 0.6 * k, dust);
  if (v > 7) box.sprites.add(LOOK.shock, P[0], P[1] + 0.03, P[2], 0, 0, 0, 0.55 * k, dust.screen).aim(0, 1, 0);
}

export function step(box, p, v) {
  if (v < 5.5) return;
  const dust = dustAt(box, p);
  box.spray(LOOK.dust, 1, p, UP, 0.7, 0.3, 0.9, 0.5, [dust]);
}

export function down(box, p) {
  const dust = dustAt(box, p);
  set(P, p[0], box.floor.y > -1e5 ? box.floor.y : p[1], p[2]);
  box.ringOf(LOOK.dust, 9, P, 0.35, 2.6, 1.05, dust);
}

/** Someone has left the arena. The point is where they met the river, the road or the pavement. */
export function splash(box, e) {
  if (e.kind === 'thames') river(box, e.p);
  else if (e.kind === 'road') road(box, e.p);
  else {
    box.ringOf(LOOK.smoke, 8, e.p, 0.4, 3, 1.1, PLUM);
    box.sprites.add(LOOK.sphere, e.p[0], e.p[1], e.p[2], 0, 0, 0, 1.4);
  }
}

function river(box, p) {
  const { sprites } = box;
  // A crown of water: an outer ring of leaning tongues, a taller one inside it, and one great spout.
  for (const [n, r, lean, tall] of [[10, 0.7, 0.66, 1.5], [7, 0.34, 0.3, 2.4], [3, 0.12, 0.1, 3.4]]) {
    const turn = box.rnd() * 6.28;
    for (let i = 0; i < n; i++) {
      const a = turn + ((i + box.rnd() * 0.4) / n) * 6.283;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const h = tall * box.range(0.85, 1.15);
      const up = 1 / Math.hypot(lean, 1);
      // Rises out of its own foot: the middle of the picture travels up as it grows.
      sprites.add(LOOK.jet, p[0] + c * r, p[1] + h * 0.2, p[2] + s * r, c * lean * 1.6, h * 0.5, s * lean * 1.6, h, FOAM.screen).aim(c * lean * up, up, s * lean * up);
    }
  }
  for (let i = 0; i < 3; i++) sprites.add(LOOK.ripple, p[0], p[1] + 0.05, p[2], 0, 0, 0, 3 + i * 1.4).aim(0, 1, 0).wait(i * 0.16);
  box.floor.y = p[1];
  box.floor.index = -1;
  box.scatter(box.drops, DROP.water, 30, p, UP, 0.55, 4, 11, 1.8, [WATER, WHITE]);
  box.ringOf(LOOK.steam, 9, p, 0.5, 4.2, 0.8, FOAM, 0.15);
}

function road(box, p) {
  const { sprites } = box;
  // The bus is doing thirty: everything that comes off the road is left behind it at once.
  const [, dust] = box.matter(null);
  for (let i = box.count(14); i > 0; i--) {
    const c = box.cone(UP, 1.2);
    sprites.add(LOOK.smoke, p[0] + c[0] * 0.4, p[1] + 0.2, p[2] + c[2] * 0.4, c[0] * 3 - 5, c[1] * 3.6, c[2] * 3, box.range(0.9, 1.5), dust.screen);
  }
  box.spray(LOOK.star, 7, p, UP, 0.9, 4, 8, 1.8);
  sprites.add(LOOK.bang, p[0], p[1] + 0.3, p[2], 0, 0, 0, 1.5);
  sprites.add(LOOK.bowler, p[0], p[1] + 0.5, p[2], -1.4, 7.2, 0, 1.25);
}

/** Feathers, because the dead come back as pigeons. */
export function die(box, e) {
  const { p } = e;
  if (e.how === 'thames' || e.how === 'road') return;
  feathers(box, set(P, p[0], p[1] + 0.2, p[2]), 9, 2.4);
  if (e.how === 'fog') box.spray(LOOK.smoke, 5, P, UP, 1, 0.5, 1.4, 0.7, [tint('#b7ab6c')]);
}

function feathers(box, p, n, speed) {
  box.under(p);
  const y = box.floor.y > p[1] - 4 ? box.floor.y + 0.02 : -1e6;
  for (let i = box.count(n); i > 0; i--) {
    const c = box.cone(UP, 1);
    const v = box.range(0.5, 1) * speed;
    box.sprites.add(LOOK.feather, p[0], p[1], p[2], c[0] * v, c[1] * v + 0.8, c[2] * v, box.range(0.75, 1.25)).rest(y);
  }
}

/** A pigeon leaves the ground. */
export function takeOff(box, p) {
  feathers(box, p, 4, 1.6);
  box.spray(LOOK.dust, 3, p, UP, 0.9, 0.5, 1.4, 0.55, [dustAt(box, p)]);
}

export function spawn(box, p, f) {
  const own = PLAYER[(f?.color ?? 0) % PLAYER.length];
  box.under(p, 1);
  set(P, p[0], box.floor.y > -1e5 ? box.floor.y : p[1], p[2]);
  box.sprites.add(LOOK.shock, P[0], P[1] + 0.03, P[2], 0, 0, 0, 0.75, own.screen).aim(0, 1, 0);
  box.ringOf(LOOK.dust, 7, P, 0.3, 1.8, 0.9, WHITE);
  for (let i = box.count(8); i > 0; i--) {
    const a = box.rnd() * 6.28;
    box.sprites.add(LOOK.twinkle, P[0] + Math.cos(a) * 0.45, P[1] + box.range(0.2, 1.7), P[2] + Math.sin(a) * 0.45, 0, 1, 0, 1.2, (i % 2 ? own : GOLD).screen).wait(box.rnd() * 0.2);
  }
}

/** The post has come. */
export function pad(box, e) {
  const { p } = e;
  const gold = e.set === 'power';
  box.sprites.add(LOOK.shock, p[0], p[1] + 0.05, p[2], 0, 0, 0, gold ? 0.7 : 0.5, (gold ? GOLD : STEEL).screen).aim(0, 1, 0);
  box.ringOf(LOOK.dust, 5, p, 0.25, 1.3, 0.6, dustAt(box, p));
  for (let i = box.count(gold ? 8 : 5); i > 0; i--) {
    const a = box.rnd() * 6.28;
    box.sprites.add(LOOK.twinkle, p[0] + Math.cos(a) * 0.32, p[1] + box.range(0.15, 0.7), p[2] + Math.sin(a) * 0.32, 0, 0.9, 0, 1, gold ? GOLD.screen : WHITE.screen).wait(box.rnd() * 0.25);
  }
}

export function grab(box, p) {
  box.sprites.add(LOOK.ring, p[0], p[1], p[2], 0, 0, 0, 0.42, WHITE.screen);
  box.spray(LOOK.twinkle, 4, p, UP, 1, 0.6, 1.6, 0.9);
}

export function tea(box, p) {
  box.sprites.add(LOOK.ring, p[0], p[1], p[2], 0, 0, 0, 0.9, MINT.screen);
  box.spray(LOOK.wisp, 4, p, UP, 0.4, 0.8, 1.8, 0.9, [WHITE]);
}

/** One frame of feeling better: hearts and glints climbing round whoever drank the tea. */
export function heal(box, f, dt) {
  for (let n = Math.floor(20 * box.many * dt + box.rnd()); n > 0; n--) {
    const a = box.rnd() * 6.28;
    const r = 0.36;
    const o = box.rnd() < 0.3 ? LOOK.heart : LOOK.twinkle;
    box.sprites.add(o, f.pos[6] + Math.cos(a) * r, f.pos[7] + box.range(-0.7, 0.55), f.pos[8] + Math.sin(a) * r, 0, box.range(0.7, 1.3), 0, 1, o === LOOK.heart ? undefined : box.rnd() < 0.5 ? MINT.screen : GOLD.screen);
  }
}

/** A thrown weapon stops in something. */
export function stick(box, p) {
  const [chips, dust] = box.matter(box.under(p) ? box.floor.box : null);
  box.spray(LOOK.dust, 3, p, UP, 1, 0.8, 2, 0.7, [dust]);
  box.scatter(box.chips, CHIP.splinter, 5, p, UP, 1, 1.5, 4, 0.9, [chips]);
  box.sprites.add(LOOK.ring, p[0], p[1], p[2], 0, 0, 0, 0.45, dust.screen);
}

export function whoosh(box, p, d) {
  for (let i = box.count(5); i > 0; i--) {
    const c = box.cone(d, 0.25);
    box.sprites.add(LOOK.ray, p[0] + c[0] * 0.2, p[1] + c[1] * 0.2, p[2] + c[2] * 0.2, d[0] * 5, d[1] * 5, d[2] * 5, 0.9, PAPER.screen).aim(d[0], d[1], d[2]);
  }
}

/** The wind-up is full. */
export function charged(box, p) {
  box.sprites.add(LOOK.glint, p[0], p[1], p[2], 0, 0, 0, 0.7);
  box.sprites.add(LOOK.ring, p[0], p[1], p[2], 0, 0, 0, 0.55, GOLD.screen);
}

export function dry(box, p) {
  box.spray(LOOK.wisp, 1, p, UP, 0.4, 0.4, 0.8, 0.5, [SOOT]);
}

/** Bombs away: a white drop falls until the `splat` event says what it hit. */
export function poop(box, p, v) {
  box.under(p);
  box.drops.add(DROP.water, p[0], p[1], p[2], v[0], v[1], v[2], 1.35, LIME.light, box.floor.y, box.floor.index);
}

export function splat(box, p) {
  box.under(p);
  box.spray(LOOK.splash, 1, p, UP, 0.2, 0, 0, 0.5, [LIME]);
  box.scatter(box.drops, DROP.fleck, 7, p, UP, 1, 1, 3.2, 1, [LIME]);
  box.mark('dropping', p, box.range(0.24, 0.32), 0.08, LIME);
}
