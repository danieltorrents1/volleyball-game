// Things that stand or lie about in the kebab shop. Small props are built once and stamped wherever they
// are needed; the rest are functions that draw straight into a Flat.
import { THREE, seeded } from '../kit.js';
import { Flat } from './shop-flat.js';

export const TONE = {
  steel: '#91959a', steelLight: '#dbdee1', steelDark: '#565a5f',
  red: '#9d393f', redLight: '#ca5a57', blue: '#36517d', blueLight: '#5982b2',
  ink: '#262729', cream: '#e9e5db', yellow: '#e1bb58',
};
/** What things in here are made of, by colour. */
export const MADE_OF = { [TONE.steel]: 'metal', [TONE.steelLight]: 'metal', [TONE.steelDark]: 'metal', [TONE.ink]: 'rubber' };
export const STEEL = { to: TONE.steelLight };
const HALF_PI = Math.PI / 2;

const make = (atlas, draw) => {
  const f = Object.assign(new Flat(atlas), { mats: MADE_OF, mat: 'plastic' });
  draw(f);
  return f;
};

const wrapped = (r, h) => new THREE.CylinderGeometry(r * 1.03, r * 1.03, h, 4, 1, true, -1, 2);

/** A squeezy bottle with a pointed hat. */
function bottle(f, hue, light, name) {
  f.lathe([[0.043, 0], [0.047, 0.02], [0.047, 0.17], [0.034, 0.2], [0.012, 0.29], [0.008, 0.3]], hue, { seg: 10, to: light });
  if (name) f.paint(name, wrapped(0.047, 0.09), { p: [0, 0.1, 0] });
}

function can(f, name, hue) {
  f.cyl(0.036, 0.036, 0.13, hue, { p: [0, 0.075, 0], seg: 8 });
  f.cyl(0.03, 0.036, 0.012, '#dcdfe2', { p: [0, 0.146, 0], seg: 8 });
  f.paint(name, wrapped(0.036, 0.11), { p: [0, 0.075, 0], glow: 0.6 });
}

/** Chips in a paper tray. */
function chips(f) {
  f.slab([[-0.09, 0], [0.09, 0], [0.115, 0.06], [-0.115, 0.06]], 0.15, '#bd3e43', { p: [0, 0, 0], to: '#d76a65', bevel: 0.006 });
  const rnd = seeded(8);
  for (let i = 0; i < 13; i++) {
    f.box(0.022, 0.11, 0.022, i % 3 ? '#e5c269' : '#cd9b4a', { p: [(rnd() - 0.5) * 0.17, 0.07 + rnd() * 0.02, (rnd() - 0.5) * 0.1], r: [(rnd() - 0.5) * 1.4, rnd() * 3, (rnd() - 0.5) * 1.6], bevel: 0 });
  }
}

/** A doner in its paper, one bite missing. */
function wrap(f) {
  const lie = { r: [0, 0, HALF_PI] };
  f.cyl(0.062, 0.05, 0.19, '#e9e5db', { ...lie, p: [0.05, 0.06, 0], seg: 9, to: '#e8e8e8' });
  f.cyl(0.058, 0.06, 0.12, '#c39864', { ...lie, p: [-0.09, 0.062, 0], seg: 9, to: '#debd8f' });
  for (const [y, z, hue] of [[0.085, 0, '#65a455'], [0.05, 0.025, '#925d40'], [0.055, -0.026, '#bd3e43'], [0.075, 0.03, '#f6e8cd']]) f.ball(0.026, hue, { p: [-0.15, y, z], seg: 6 });
  f.panel(0.03, 0.128, 0.128, '#bd3e43', { p: [0.06, 0.06, 0], bevel: 0.03 });
}

/** A plastic crate's worth of pitta. */
function pitta(f) {
  for (let i = 0; i < 6; i++) f.cyl(0.125, 0.125, 0.026, i % 2 ? '#d1b07e' : '#c5a06d', { p: [0.012 * Math.sin(i * 2.4), 0.014 + i * 0.027, 0.012 * Math.cos(i * 3)], seg: 12, to: '#e4cc9e'});
}

export const CANS = ['#df824a', '#bd4873', '#3793b5', '#7bad43'];

/** All the small props, ready to stamp. */
export function makeProps(atlas) {
  return {
    chilli: make(atlas, (f) => bottle(f, '#9a3236', '#e26359', 'chilli')),
    garlic: make(atlas, (f) => bottle(f, '#e3dac6', '#f7ebd3', 'garlic')),
    purple: make(atlas, (f) => bottle(f, '#47515f', '#7b8a9f')),
    cans: CANS.map((hue, i) => make(atlas, (f) => can(f, `can${i}`, hue))),
    chips: make(atlas, chips),
    wrap: make(atlas, wrap),
    pitta: make(atlas, pitta),
  };
}

/** A sign or poster in a thin frame, hung slightly crooked if `tilt` says so. The wall is z = 0. */
export function framed(f, name, x, y, { rim = 0.035, tone = TONE.steelDark, light = TONE.steelLight, tilt = 0, glow = 0.18, thick = 0.045 } = {}) {
  const { w, h } = f.atlas.pictures.get(name);
  f.group([x, y, 0], [0, 0, tilt], () => {
    f.frame(w, h, rim, thick, tone, { to: light });
    f.picture(name, { p: [0, 0, thick * 0.4], nx: 2, ny: 2, glow });
  });
}

/** A poster held up by four bits of tape. */
export function taped(f, name, x, y, tilt = 0) {
  const { w, h } = f.atlas.pictures.get(name);
  f.group([x, y, 0.012], [0, 0, tilt], () => {
    f.panel(w, h, 0.01, TONE.cream, { bevel: 0 });
    f.picture(name, { p: [0, 0, 0.008], glow: 0.2, nx: 2, ny: 2 });
    for (const [sx, sy] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) f.card(0.1, 0.035, '#dfd9b7', { p: [sx * w * 0.48, sy * h * 0.48, 0.011], r: [0, 0, -sx * sy * 0.78] });
  });
}

/** A fixed cafe table whose top is exactly the box that fighters can stand on. */
export function table(f, w, h, d) {
  f.box(w + 0.02, 0.06, d + 0.02, TONE.red, { p: [0, h - 0.03, 0], to: TONE.redLight, bevel: 0.02 });
  f.panel(w + 0.03, 0.03, d + 0.03, TONE.steel, { p: [0, h - 0.045, 0], bevel: 0.006, ...STEEL });
  f.plane(w - 0.1, d - 0.1, '#c25c56', { p: [0, h + 0.001, 0] });
  for (const s of [-1, 1]) {
    f.box(0.09, h - 0.1, 0.09, TONE.steelDark, { p: [s * w * 0.3, (h - 0.06) / 2, 0], to: TONE.steel });
    f.box(0.16, 0.05, d * 0.8, TONE.steelDark, { p: [s * w * 0.3, 0.025, 0], to: TONE.steel });
    f.box(0.1, 0.05, d * 0.7, TONE.steelDark, { p: [s * w * 0.3, h - 0.085, 0], to: TONE.steel });
  }
}

/** A steel drum of cooking oil: rolled hoops, a label on both sides, standing on y = 0. */
export function oilDrum(f, r, h) {
  f.lathe([[r * 0.96, 0], [r, 0.02], [r * 0.97, 0.05], [r * 0.97, h * 0.31], [r * 1.02, h * 0.335], [r * 0.97, h * 0.36], [r * 0.97, h * 0.66], [r * 1.02, h * 0.685], [r * 0.97, h * 0.71], [r * 0.97, h - 0.04], [r, h]], '#bc8433', { seg: 24, to: '#e4c365' });
  for (const a of [0, Math.PI]) {
    f.paint('drum', new THREE.CylinderGeometry(r * 1.035, r * 1.035, 0.42, 8, 1, true, a - 0.65, 1.3), { p: [0, h * 0.5, 0], glow: 0.1 });
  }
  f.box(0.05, h * 0.5, 0.004, '#916025', { p: [r * 0.72, h * 0.28, r * 0.69], r: [0, 0.78, 0], bevel: 0 });
}
