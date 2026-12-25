// Big Ben a minute before midnight: the clock face laid flat on top of the tower, London far below.
//
// North is 12 o'clock (-z), east is 3 (+x). The fight looks nearly level, so from the middle of the dial
// only the far city shows between the edge and the sky; the streets come into view as you near the drop.
import { Batch, INK, Sheet, THREE, blend, seeded, shade } from '../kit.js';
import { handAngles } from '../../../shared/maps.js';
import {
  Halos, acorn, archBridge, band, block, cathedral, crane, farMesh, fixed, flats, inward, mirrorMap, office, onSky, pane, patch,
  powerStation, pyramidTower, ribbon, river, skyDome, splinter, stars, steeple, terrace, topHeavy, wedge, wheel,
} from './skyline.js';

const TAU = Math.PI * 2;
const HOUR = TAU / 12;

const GLASS = '#cfc295';
const GLASS_BRIGHT = '#dbcea1';
const GLASS_DULL = '#b9ac82';
const LEAD = '#9d8e64'; // the lines between the panes: bronze, close to the glass, to keep the floor calm
const ENAMEL = '#26305c';
const ENAMEL_DARK = '#1d2549';
const PRUSSIAN = '#33437f';
const GILT = '#eab43c';
const GILT_DARK = '#b57d2a';
const IRON = '#232a4c';
const STONE = '#8d8398';
const STONE_LIT = '#d9c6a4';
const SLATE = '#46548a';
const LAMP = '#ffdf9a';

// How far out things are on the dial, in metres.
const HUB = 0.6;
const FIELD = 4.3;
const NUMERALS = [4.62, 5.92];
const CHAPTER = 6.08;
const TRACK = 7.12;
const BORDER = 7.72;
const RIM = 8.6;

const GROUND = -45; // the streets. London is built at a little under half size, so this looks twice as far
const HAZE = '#5c5a96';

const SKY = {
  stops: [[-90, '#2b2e5c'], [-8, '#4d4d86'], [0, '#7d739f'], [3.5, '#5f629f'], [9, '#3d4b90'], [20, '#253377'], [42, '#161f55'], [90, '#0c1236']],
  glow: [
    { az: 180, el: 9, wide: 26, high: 14, color: '#9fb0ea', power: 0.6 },
    { az: 95, el: -1, wide: 60, high: 5, color: '#c98f86', power: 0.5 },
    { az: 300, el: -1, wide: 50, high: 4, color: '#b98494', power: 0.4 },
  ],
};
const MOON = { az: 180, el: 9.6, r: 330, size: 46 };

// ------------------------------------------------------------------------------------------------
// Drawing on a clock

/** The point r metres out in the direction of an hour. */
const at = (r, hour) => [r * Math.sin(hour * HOUR), -r * Math.cos(hour * HOUR)];
const arc = (r, h0, h1, n) => Array.from({ length: n + 1 }, (_, i) => at(r, h0 + ((h1 - h0) * i) / n));
const circle = (r, n, from = 0) => Array.from({ length: n }, (_, i) => at(r, from + (i * 12) / n));

/** A line round the floor's true edge, which has sixteen sides, with `per` points to a side. */
function edge(r, per = 1) {
  const pts = [];
  for (let i = 0; i < 16; i++) {
    const a = at(r, (i - 0.5) * 0.75);
    const c = at(r, (i + 0.5) * 0.75);
    for (let j = 0; j < per; j++) pts.push([a[0] + ((c[0] - a[0]) * j) / per, a[1] + ((c[1] - a[1]) * j) / per]);
  }
  return pts;
}

const ring = (b, r0, r1, y, color, glow, n = 72) => band(b, circle(r0, n), circle(r1, n), y, color, { closed: true, glow });

const STROKES = {
  // Four corners of every stroke, u to the right and v up from 0 to 1, and how far to move on.
  I: { wide: 0.42, bars: [[[0.1, 0], [0.32, 0], [0.32, 1], [0.1, 1]], [[0, 0], [0.42, 0], [0.42, 0.075], [0, 0.075]], [[0, 0.925], [0.42, 0.925], [0.42, 1], [0, 1]]] },
  V: { wide: 0.98, bars: [[[0.42, 0], [0.62, 0], [0.32, 1], [0.08, 1]], [[0.46, 0], [0.6, 0], [0.9, 1], [0.76, 1]], [[0, 0.925], [0.42, 0.925], [0.42, 1], [0, 1]], [[0.66, 0.925], [0.98, 0.925], [0.98, 1], [0.66, 1]]] },
  X: { wide: 0.98, bars: [[[0.64, 0], [0.9, 0], [0.34, 1], [0.08, 1]], [[0.1, 0], [0.24, 0], [0.88, 1], [0.74, 1]], [[0, 0], [0.34, 0], [0.34, 0.075], [0, 0.075]], [[0.56, 0], [0.98, 0], [0.98, 0.075], [0.56, 0.075]], [[0, 0.925], [0.42, 0.925], [0.42, 1], [0, 1]], [[0.64, 0.925], [0.98, 0.925], [0.98, 1], [0.64, 1]]] },
};
const ROMAN = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];

/** The strokes of an hour's numeral as shapes on the dial, narrowing towards the middle as the real ones do. */
function numeral(hour) {
  const text = [...ROMAN[hour]].map((k) => STROKES[k]);
  const wide = text.reduce((sum, s) => sum + s.wide + 0.07, -0.07);
  const [r0, r1] = NUMERALS;
  const [ex, ez] = at(1, hour);
  const shapes = [];
  let x = -wide / 2;
  for (const s of text) {
    for (const bar of s.bars) {
      shapes.push(bar.map(([u, v]) => {
        const r = r0 + (r1 - r0) * v;
        const side = ((x + u) * r) / 5.27;
        return [ex * r - ez * side, ez * r + ex * side];
      }));
    }
    x += s.wide + 0.07;
  }
  return shapes;
}

/** A convex shape made larger by e on every side. */
function grow(pts, e) {
  let area = 0;
  pts.forEach(([x, z], i) => {
    const [u, v] = pts[(i + 1) % pts.length];
    area += x * v - u * z;
  });
  const out = area > 0 ? e : -e;
  const sides = pts.map(([x, z], i) => {
    const [u, v] = pts[(i + 1) % pts.length];
    const l = Math.hypot(u - x, v - z);
    return { x: x + ((v - z) / l) * out, z: z - ((u - x) / l) * out, dx: (u - x) / l, dz: (v - z) / l };
  });
  return sides.map((s, i) => {
    const q = sides[(i + sides.length - 1) % sides.length];
    const det = q.dx * s.dz - q.dz * s.dx;
    const k = ((s.x - q.x) * s.dz - (s.z - q.z) * s.dx) / det;
    return [q.x + q.dx * k, q.z + q.dz * k];
  });
}

// ------------------------------------------------------------------------------------------------
// The dial

const DEEP = -0.014; // the glass lies this far under the ironwork: room for shadows of clockwork between

function dial(b) {
  // Panes of opal glass, no two poured from quite the same pot.
  const rnd = seeded(4);
  const pane = (pts, tone) => patch(b, pts, DEEP, shade(tone, 0.965 + rnd() * 0.07), 0.5);
  ring(b, 0, CHAPTER, DEEP - 0.004, GLASS, 0.5, 48);
  for (let h = 0; h < 12; h++) {
    pane(lancet(h, 0), GLASS_BRIGHT);
    band(b, arc(FIELD, h - 0.5, h + 0.5, 6), arc(CHAPTER, h - 0.5, h + 0.5, 6), DEEP, shade(GLASS_BRIGHT, 0.985 + rnd() * 0.05), { glow: 0.55 });
  }
  band(b, circle(CHAPTER, 64, -0.375), circle(TRACK, 64, -0.375), DEEP, GLASS_DULL, { closed: true, glow: 0.42 });

  // Gothic tracery: a rose window that stays out of the way.
  for (let h = 0; h < 12; h++) {
    ribbon(b, lancet(h, 0).slice(1), 0.055, 0, LEAD, { glow: 0.3 });
    ribbon(b, arc(3.72, h + 0.5 - 0.0001, h + 0.5, 1).slice(0, 0).concat(roundel(3.82, h + 0.5, 0.25, 14)), 0.05, 0, LEAD, { closed: true, glow: 0.3 });
    ribbon(b, roundel(2.62, h, 0.3, 14), 0.045, 0, LEAD, { closed: true, glow: 0.3 });
    ribbon(b, [at(FIELD, h + 0.5), at(CHAPTER, h + 0.5)], 0.06, 0, LEAD, { glow: 0.3 });
  }
  ring(b, 1.3, 1.39, 0.001, LEAD, 0.3, 48);
  ring(b, HUB, 1.3, 0, GLASS_DULL, 0.4, 48);
  for (let h = 0; h < 12; h++) patch(b, [at(0.78, h), at(1, h + 0.28), at(1.22, h), at(1, h - 0.28)], 0.003, LEAD, 0.3);
  ring(b, FIELD - 0.05, FIELD + 0.05, 0.001, PRUSSIAN, 0.2);

  numerals(b);
  chapterRing(b);
  minuteTrack(b);
  border(b);
}

/** A pointed pane between two spokes with its tip at the hour: [foot, foot, side, ... tip ..., side]. */
function lancet(h) {
  const pts = [at(1.35, h), at(1.35, h - 0.5)];
  for (let i = 0; i <= 5; i++) {
    const a = (i / 5) * (Math.PI / 2);
    pts.push(at(2.85 + (FIELD - 2.85) * Math.sin(a) ** 0.95, h - 0.5 * Math.cos(a) ** 0.85));
  }
  for (let i = 4; i >= 0; i--) {
    const a = (i / 5) * (Math.PI / 2);
    pts.push(at(2.85 + (FIELD - 2.85) * Math.sin(a) ** 0.95, h + 0.5 * Math.cos(a) ** 0.85));
  }
  pts.push(at(1.35, h + 0.5));
  return pts;
}

function roundel(r, h, size, n) {
  const [x, z] = at(r, h);
  return Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * TAU) * size, z + Math.sin((i / n) * TAU) * size]);
}

function numerals(b) {
  for (let h = 0; h < 12; h++) {
    for (const s of numeral(h)) {
      patch(b, grow(s, 0.045), 0, GILT_DARK, 0.45);
      patch(b, s, 0.004, PRUSSIAN, 0.2);
    }
  }
}

/** The ring where the weapons arrive. Pads cover four of the hours; rosettes mark the other eight. */
function chapterRing(b) {
  ring(b, CHAPTER - 0.05, CHAPTER + 0.05, 0.001, PRUSSIAN, 0.2);
  for (let h = 0; h < 12; h++) {
    if (h % 3 === 0) continue;
    for (let i = 0; i < 4; i++) {
      const [x, z] = at(6.6, h);
      const a = (i * TAU) / 4 + h * HOUR;
      patch(b, Array.from({ length: 12 }, (_, j) => [x + Math.sin(a) * 0.17 + Math.cos((j / 12) * TAU) * 0.17, z + Math.cos(a) * 0.17 + Math.sin((j / 12) * TAU) * 0.17]), 0, LEAD, 0.3);
    }
    patch(b, roundel(6.6, h, 0.12, 8), 0.003, GILT, 0.5);
  }
}

function minuteTrack(b) {
  band(b, circle(TRACK, 64, -0.375), edge(RIM, 4), 0, ENAMEL, { closed: true, glow: 0.12 });
  ring(b, TRACK - 0.02, TRACK + 0.05, 0.003, GILT_DARK, 0.45);
  for (let m = 0; m < 60; m++) {
    const h = m / 5;
    if (m % 5) patch(b, [at(7.3, h - 0.05), at(7.3, h + 0.05), at(7.54, h + 0.05), at(7.54, h - 0.05)], 0.004, GLASS_BRIGHT, 0.6);
    else patch(b, [at(7.2, h), at(7.42, h + 0.085), at(7.64, h), at(7.42, h - 0.085)], 0.004, GILT, 0.6);
  }
  ring(b, BORDER - 0.03, BORDER + 0.03, 0.003, GILT_DARK, 0.45);
}

/** Enamel, studs and a gilt rope along the very edge: nothing outside it will hold you up. */
function border(b) {
  const inner = edge(8.27, 6);
  const outer = edge(RIM, 6);
  band(b, edge(8.2, 1), edge(8.27, 1), 0.003, ENAMEL_DARK, { closed: true });
  for (let i = 0; i < inner.length; i++) {
    const j = (i + 1) % inner.length;
    patch(b, [inner[i], inner[j], outer[j], outer[i]], 0.004, i % 2 ? GILT : '#d09a30', 0.5);
  }
  for (let i = 0; i < 16; i++) patch(b, Array.from({ length: 8 }, (_, j) => {
    const [x, z] = at(8.0, (i + 0.5) * 0.75);
    return [x + Math.cos((j / 8) * TAU) * 0.1, z + Math.sin((j / 8) * TAU) * 0.1];
  }), 0.004, GILT, 0.6);
}

/** Gilt lettering for the border. All of it is good advice. */
const MOTTOES = ['TEMPUS FUGIT', 'MIND YOUR KNEES', 'SECONDS OUT', 'TIME, GENTLEMEN'];

function lettering(art) {
  const flat = (h) => [-Math.PI / 2, 0, -h * HOUR];
  for (let i = 0; i < 16; i++) {
    const h = i * 0.75;
    const [x, z] = at(7.98, h);
    art.add(2.7, 0.36, paintMotto(MOTTOES[i % 4]), { p: [x, 0.005, z], r: flat(h), name: `motto${i % 4}`, density: 170, glow: 0.35 });
  }
  art.add(1.7, 0.62, paintMaker, { p: [0, 0.004, -3.42], r: flat(0), name: 'maker', density: 190, glow: 0.4 });
  art.add(1.5, 0.4, paintBoast, { p: [0, 0.004, 3.4], r: flat(0), name: 'boast', density: 190, glow: 0.4 });
}

const paintMotto = (text) => (c, w, h) => {
  c.fillStyle = ENAMEL;
  c.fillRect(-2, -2, w + 4, h + 4);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = `700 ${h * 0.86}px Cabin`;
  c.fillStyle = GILT;
  c.fillText(text, w / 2, h * 0.54, w * 0.96);
};

function paintMaker(c, w, h) {
  c.clearRect(0, 0, w, h);
  c.fillStyle = '#6f633f';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = `700 ${h * 0.42}px Cabin`;
  c.fillText('TOCK & SONS', w / 2, h * 0.3, w * 0.96);
  c.font = `600 ${h * 0.24}px Cabin`;
  c.fillText('CLERKENWELL', w / 2, h * 0.72, w * 0.8);
}

function paintBoast(c, w, h) {
  c.clearRect(0, 0, w, h);
  c.fillStyle = '#6f633f';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = `600 ${h * 0.4}px Cabin`;
  c.fillText('WATERPROOF', w / 2, h * 0.27, w * 0.96);
  c.font = `600 ${h * 0.32}px Cabin`;
  c.fillText('TO 1 METRE (ISH)', w / 2, h * 0.74, w * 0.96);
}

/** The boss in the middle: flat on top, because the best weapon lands there. */
function hub(b) {
  b.lathe([[HUB, 0], [HUB, 0.05], [0.53, 0.1], [0.46, 0.1], [0.46, 0.5]], IRON, { seg: 20 });
  b.lathe([[0.45, 0.5], [0.52, 0.53], [0.52, 0.58], [0.44, 0.61], [0.45, 0.74], [0.52, 0.84]], PRUSSIAN, { seg: 20, to: '#4b61ad' });
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU;
    b.ball(0.12, GILT, { p: [Math.sin(a) * 0.47, 0.73, Math.cos(a) * 0.47], r: [0, a, 0], s: [0.85, 1.05, 0.5], seg: 10, glow: 0.2 });
  }
  b.lathe([[0.5, 0.82], [0.57, 0.85], [0.57, 0.92], [0.54, 0.95], [0.001, 0.95]], GILT, { seg: 20, glow: 0.2 });
  b.disc(0.47, ENAMEL, { p: [0, 0.953, 0], seg: 20 });
}

// ------------------------------------------------------------------------------------------------
// The hands. Built along +x; they turn towards their own +z side.

const MINUTE = { from: 0.5, to: 8.2, half: 0.17 };
const HOURS = { from: 0.5, to: 5.4, half: 0.22 };

function hand(b, { to, half }, collar) {
  const lead = half; // the side that hits you
  // Outline of the ironwork from above: a waist, a long blade, a spearhead. Never outside the hazard box.
  const outline = [[0.48, 0.8], [1.05, 0.95], [1.4, 0.62], [2.1, 0.62], [2.45, 0.95], [to - 1.35, 0.8], [to - 1.05, 1], [to - 0.75, 1], [to, 0.12]];
  const pts = [...outline.map(([x, w]) => [x, -w * (half - 0.03)]), ...outline.reverse().map(([x, w]) => [x, w * (half - 0.03)])];
  b.slab(pts, 0.38, IRON, { p: [0, 0.3, 0], r: [-Math.PI / 2, 0, 0], bevel: 0.03, to: '#33407a' });
  // The bright edge: a bar of gold you can see coming from right across the dial.
  const long = to - 1.35 - 2.3;
  b.box(long, 0.17, 0.07, GILT, { p: [2.35 + long / 2, 0.3, lead - 0.04], bevel: 0.02, glow: 0.75 });
  b.box(0.98, 0.17, 0.07, GILT, { p: [to - 0.52, 0.3, lead - 0.1], r: [0, 0.13, 0], bevel: 0.02, glow: 0.75 });
  for (let x = 2.8; x < to - 1.4; x += 0.8) b.box(0.13, 0.05, 0.13, GILT, { p: [x, 0.51, 0], r: [0, Math.PI / 4, 0], bevel: 0.01, glow: 0.3 });
  // A quatrefoil at the waist and a boss at the shoulder.
  for (const [x, z] of [[1.6, 0], [1.9, 0], [1.75, 0.11], [1.75, -0.11]]) b.cyl(0.1, 0.1, 0.36, IRON, { p: [x, 0.3, z], seg: 10 });
  b.cyl(0.075, 0.09, 0.42, GILT, { p: [1.75, 0.3, 0], seg: 10, glow: 0.3 });
  b.box(0.1, 0.42, half * 1.7, GILT, { p: [2.42, 0.3, 0], bevel: 0.02, glow: 0.3 });
  b.box(0.1, 0.42, half * 1.8, GILT, { p: [to - 1.05, 0.3, 0], bevel: 0.02, glow: 0.3 });
  b.lathe([[0.48, collar[0]], [0.58, collar[0] + 0.02], [0.58, collar[1] - 0.02], [0.48, collar[1]]], collar[2], { seg: 20, glow: 0.2 });
}

/** The biggest gear wheel that fits, flat, for the shadows under the glass. */
function gearShape(r, teeth) {
  const s = new THREE.Shape();
  const n = teeth * 4;
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * TAU;
    const q = r + (i % 4 < 2 ? 0.1 : -0.1) + (i % 2 ? 0 : 0);
    s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q);
  }
  for (let i = 0; i < 5; i++) {
    const hole = new THREE.Path();
    const a0 = (i / 5) * TAU + 0.14;
    const a1 = ((i + 1) / 5) * TAU - 0.14;
    const o = r - 0.32;
    const k = r * 0.3;
    for (let j = 0; j <= 6; j++) hole[j ? 'lineTo' : 'moveTo'](Math.cos(a0 + ((a1 - a0) * j) / 6) * o, Math.sin(a0 + ((a1 - a0) * j) / 6) * o);
    const am = (a0 + a1) / 2;
    hole.lineTo(Math.cos(am + 0.3) * k, Math.sin(am + 0.3) * k);
    hole.lineTo(Math.cos(am - 0.3) * k, Math.sin(am - 0.3) * k);
    s.holes.push(hole);
  }
  return new THREE.ShapeGeometry(s, 1).rotateX(-Math.PI / 2);
}

/** Clockwork behind the glass: a wheel on the hub and three more that it drives. All the same size, so they mesh. */
class Clockwork {
  constructor() {
    this.r = 1.52;
    this.teeth = 20;
    // Multiplying keeps them faint on any pane, lit or in shadow.
    const mat = new THREE.MeshBasicMaterial({
      color: '#e6dcc4', transparent: true, depthWrite: false, fog: false,
      blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor,
    });
    this.mesh = new THREE.InstancedMesh(gearShape(this.r, this.teeth), mat, 4);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    this.m = new THREE.Matrix4();
  }

  update(turn) {
    for (let i = 0; i < 4; i++) {
      const a = i * (TAU / 3) + 0.4;
      // Neighbours turn the other way, half a tooth out of step.
      const own = i ? turn * -1 + 2 * -a + Math.PI + Math.PI / this.teeth : turn;
      this.m.makeRotationY(own);
      this.m.setPosition(i ? Math.cos(a) * this.r * 2 : 0, DEEP + 0.007, i ? Math.sin(a) * this.r * 2 : 0);
      this.mesh.setMatrixAt(i, this.m);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

// ------------------------------------------------------------------------------------------------
// Light on the dial: the trails of the hands, the wave of a bong, and the hours already struck

const MOVES = { minute: 0, hour: 1, wave: 2, hours: 3 };

class DialLight {
  constructor() {
    this.pos = [];
    this.kind = [];
    this.tint = [];
    this.idx = [];
    this.#trail(MOVES.minute, 8.16);
    this.#trail(MOVES.hour, 5.36);
    for (const [r0, r1, a] of [[-0.42, 0, 0.75], [-0.85, -0.68, 0.45], [-1.3, -1.2, 0.3]]) {
      this.#strip(48, (f) => [f * TAU, 0.016, r0], (f) => [f * TAU, 0.016, r1], MOVES.wave, '#fff3c8', () => a);
    }
    for (let i = 1; i <= 12; i++) {
      for (const s of numeral(i % 12)) this.#shape(grow(s, 0.03), MOVES.hours + i);
    }
    const u = {
      yaw: { value: new THREE.Vector2() },
      sweep: { value: new THREE.Vector2() },
      wave: { value: new THREE.Vector2() },
      struck: { value: new THREE.Vector2() },
    };
    this.uniforms = u;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('kind', new THREE.Float32BufferAttribute(this.kind, 1));
    g.setAttribute('tint', new THREE.Float32BufferAttribute(this.tint, 4));
    g.setIndex(this.idx);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true,
      premultipliedAlpha: true,
      depthWrite: false,
      uniforms: u,
      vertexShader: `
        attribute float kind;
        attribute vec4 tint;
        uniform vec2 yaw, sweep, wave, struck;
        varying vec4 paint;
        varying float out_;
        void main() {
          vec3 p = position;
          float on = 1.0;
          if (kind < 1.5) {
            // x runs from 1 (tail of the trail) through 0 (the hand) to -1 (light thrown ahead).
            float s = kind < 0.5 ? sweep.x : sweep.y;
            float a = (kind < 0.5 ? yaw.x : yaw.y) + (p.x > 0.0 ? p.x * s : p.x * s * 0.3);
            on = smoothstep(0.0, 0.25, s);
            p = vec3(cos(a) * p.z, p.y, -sin(a) * p.z);
          } else if (kind < 2.5) {
            float r = clamp(wave.x + p.z, 0.0, 8.5);
            on = wave.y;
            p = vec3(sin(p.x) * r, p.y, cos(p.x) * r);
          } else {
            on = step(kind - 3.5, struck.x) * (0.8 + 0.2 * step(struck.x - 0.5, kind - 3.0) * struck.y);
          }
          paint = tint * vec4(1.0, 1.0, 1.0, on);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }`.replaceAll('varying float out_;\n', ''),
      fragmentShader: `
        varying vec4 paint;
        void main() {
          gl_FragColor = vec4(paint.rgb * paint.a, paint.a * 0.85);
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
  }

  #vertex(p, kind, color, a) {
    const c = new THREE.Color(color).convertLinearToSRGB();
    this.pos.push(...p);
    this.kind.push(kind);
    this.tint.push(c.r, c.g, c.b, a);
    return this.kind.length - 1;
  }

  /** A ribbon in polar terms: `one` and `two` give its edges for f from 0 to 1, `alpha` its strength. */
  #strip(n, one, two, kind, color, alpha) {
    let last = null;
    for (let i = 0; i <= n; i++) {
      const f = i / n;
      const pair = [this.#vertex(one(f), kind, color, alpha(f)), this.#vertex(two(f), kind, color, alpha(f))];
      if (last) this.idx.push(last[0], last[1], pair[0], pair[0], last[1], pair[1]);
      last = pair;
    }
  }

  #trail(kind, to) {
    const y = 0.011;
    // A wash of amber, with the speed lines a comic would draw in it.
    this.#strip(10, (f) => [f, y, 0.9], (f) => [f, y, to], kind, '#ff9a34', (f) => 0.42 * (1 - f) ** 1.6);
    for (const [r, w, len, a] of [[0.99, 0.11, 1, 0.8], [0.88, 0.05, 0.62, 0.5], [0.76, 0.07, 0.85, 0.55], [0.62, 0.04, 0.5, 0.4], [0.5, 0.06, 0.7, 0.45], [0.36, 0.04, 0.55, 0.35]]) {
      this.#strip(8, (f) => [f * len, y + 0.003, r * to - w], (f) => [f * len, y + 0.003, r * to], kind, '#fff0bd', (f) => a * (1 - f));
    }
    this.#strip(4, (f) => [-f, y, 0.9], (f) => [-f, y, to], kind, '#ffc05a', (f) => 0.55 * (1 - f) ** 1.5);
  }

  #shape(pts, kind) {
    const k = pts.map(([x, z]) => this.#vertex([x, 0.009, z], kind, '#ffb52e', 1));
    let area = 0;
    pts.forEach(([x, z], i) => {
      const [u, v] = pts[(i + 1) % pts.length];
      area += x * v - u * z;
    });
    for (let i = 1; i < k.length - 1; i++) this.idx.push(k[0], area > 0 ? k[i + 1] : k[i], area > 0 ? k[i] : k[i + 1]);
  }
}

// ------------------------------------------------------------------------------------------------
// What a bong shakes loose: dust hopping on the dial, and fireworks over the river

const WAVE_SPEED = 11;

class Bong {
  constructor() {
    const rnd = seeded(31);
    const pos = [];
    const go = [];
    const tint = [];
    const quad = [];
    const idx = [];
    const add = (p, dir, start, size, color, kind) => {
      const c = new THREE.Color(color).convertLinearToSRGB();
      const k = pos.length / 3;
      for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        pos.push(...p);
        go.push(...dir, start);
        tint.push(c.r, c.g, c.b, kind);
        quad.push(x, y, size);
      }
      idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
    };
    for (let i = 0; i < 54; i++) {
      const r = 1.1 + 7.1 * Math.sqrt(rnd());
      const [x, z] = at(r, rnd() * 12);
      add([x, 0.03, z], [(rnd() - 0.5) * 0.5, 0.75 + rnd() * 0.8, (rnd() - 0.5) * 0.5], r / WAVE_SPEED, 0.035 + rnd() * 0.05, i % 3 ? '#fff6da' : '#e9d6a2', 0);
    }
    const shows = [[1.95, 250, 26, '#ff7fb6'], [1.35, 262, 14, '#ffd86b'], [4.4, 255, 20, '#7fe3da'], [7.3, 250, 24, '#ffb14e'], [9.9, 255, 18, '#a9b7ff'], [11.2, 262, 27, '#ff8f7a']];
    shows.forEach(([hour, r, y, color], i) => {
      const [x, z] = at(r, hour);
      const n = 26;
      for (let j = 0; j < n; j++) {
        const up = 1 - (2 * (j + 0.5)) / n;
        const a = j * 2.39996;
        const s = Math.sqrt(1 - up * up);
        for (let lag = 0; lag < 3; lag++) add([x, y, z], [Math.cos(a) * s * 19, up * 19, Math.sin(a) * s * 19], 0.15 + ((i * 7) % 6) * 0.28 + lag * 0.07, 1.25 - lag * 0.32, lag ? color : '#fff4d6', 1);
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('go', new THREE.Float32BufferAttribute(go, 4));
    g.setAttribute('tint', new THREE.Float32BufferAttribute(tint, 4));
    g.setAttribute('quad', new THREE.Float32BufferAttribute(quad, 3));
    g.setIndex(idx);
    this.age = { value: 99 };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { age: this.age },
      vertexShader: `
        attribute vec4 go;
        attribute vec4 tint;
        attribute vec3 quad;
        uniform float age;
        varying vec2 at;
        varying vec4 paint;
        void main() {
          float a = age - go.w;
          vec3 p = position;
          float size = quad.z;
          float fade = 1.0;
          if (tint.a < 0.5) {
            // Dust: one hop, like peas on a drum.
            float s = clamp(a / 0.62, 0.0, 1.0);
            p += vec3(go.x * s, go.y * 4.0 * s * (1.0 - s) * 0.3, go.z * s);
            size *= step(0.001, s) * step(s, 0.999) * (0.6 + 0.8 * sin(s * 3.1416));
          } else {
            float s = clamp(a / 1.5, 0.0, 1.0);
            p += go.xyz * (1.0 - pow(1.0 - s, 2.6));
            p.y -= 9.0 * s * s;
            size *= step(0.001, s) * (1.0 - s);
            fade = 0.95;
          }
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          mv.xy += quad.xy * size;
          at = quad.xy;
          paint = vec4(tint.rgb, fade);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        varying vec2 at;
        varying vec4 paint;
        void main() {
          if (dot(at, at) > 1.0) discard;
          gl_FragColor = paint;
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
  }

  update(since) {
    this.age.value = since;
    this.mesh.visible = since < 4;
  }
}

// ------------------------------------------------------------------------------------------------
// The tower under your feet

function tower(b, halos) {
  const round = { seg: 16, r: [0, Math.PI / 16, 0], flat: true };
  b.lathe([[8.42, -0.24], [8.6, -0.2], [8.6, -0.004]], GILT, { ...round, glow: 0.35 });
  b.lathe([[7, -2.9], [7.15, -2.2], [7.8, -1.7], [7.8, -1.4], [8.3, -1], [8.3, -0.5], [8.45, -0.4], [8.45, -0.2]], STONE, { ...round, to: STONE_LIT });
  // The belfry, lit from inside.
  b.cyl(7, 6.7, 8, STONE, { ...round, p: [0, -6.4, 0], to: STONE_LIT });
  for (let i = 0; i < 16; i++) {
    const h = i * 0.75;
    const [x, z] = at(6.92, h);
    b.group([x, -8.4, z], [0, Math.PI - h * HOUR, 0], () => {
      b.slab([[-0.75, 0], [0.75, 0], [0.75, 3.4], [0.4, 4.4], [0, 4.9], [-0.4, 4.4], [-0.75, 3.4]], 0.1, '#ffb650', { p: [0, 0, -0.12], to: '#ffe3a0', glow: 1 });
      b.box(0.16, 4.6, 0.2, STONE_LIT, { p: [0, 2.3, -0.1], bevel: 0 });
      b.box(1.5, 0.16, 0.2, STONE_LIT, { p: [0, 2.2, -0.1], bevel: 0 });
    });
  }
  // Slates, then the shaft going down for ever.
  b.cyl(7.1, 12.3, 4, SLATE, { seg: 4, r: [0, Math.PI / 4, 0], flat: true, p: [0, -12.2, 0], to: shade(SLATE, 0.8) });
  b.box(17.8, 1.2, 17.8, STONE_LIT, { p: [0, -14.6, 0], bevel: 0.15 });
  b.box(16.6, 32, 16.6, '#4c4a72', { p: [0, -31, 0], bevel: 0, to: STONE });
  for (let s = 0; s < 4; s++) {
    b.group(null, [0, (s * Math.PI) / 2, 0], () => {
      for (let i = -3; i <= 3; i++) {
        b.box(0.5, 30, 0.5, '#575479', { p: [i * 2.5, -30, 8.4], bevel: 0, to: STONE });
        for (let y = -19; y > -44 && i < 3; y -= 5) if ((i * 3 + y * 7 + s) % 4) block(b, 0.7, 2.2, 0.1, LAMP, i * 2.5 + 1.25, y, 8.34, { glow: 0.9 });
      }
    });
  }
  for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) pinnacle(b, x * 8.05, z * 8.05);
  halos.pool([0, -7.5, 0], [30, 0, 0], [0, 0, 30], '#ffb060', { power: 0.34, channel: 1 });
}

/** A corner pinnacle. Its gilded tip stops just below the floor, well clear of the edge. */
function pinnacle(b, x, z) {
  const eight = { seg: 8, flat: true };
  b.group([x, 0, z], [0, Math.PI / 8, 0], () => {
    b.cyl(0.85, 0.95, 9, STONE, { ...eight, p: [0, -11, 0], to: STONE_LIT });
    b.cyl(1.12, 0.9, 0.5, STONE_LIT, { ...eight, p: [0, -6.4, 0] });
    b.cyl(0.08, 0.86, 4.3, STONE_LIT, { ...eight, p: [0, -4, 0], to: '#f1e2c2' });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + Math.PI / 8;
      b.cyl(0.02, 0.24, 1.4, STONE_LIT, { seg: 4, p: [Math.cos(a) * 0.86, -5.5, Math.sin(a) * 0.86] });
      for (let j = 0; j < 3; j++) b.ball(0.13, STONE_LIT, { p: [Math.cos(a) * (0.66 - j * 0.19), -4.9 + j * 1.02, Math.sin(a) * (0.66 - j * 0.19)], seg: 6, ink: false });
    }
    b.cyl(0.05, 0.08, 1, GILT, { p: [0, -1.55, 0], seg: 6, glow: 0.35 });
    b.ball(0.2, GILT, { p: [0, -1.75, 0], seg: 10, glow: 0.35 });
    b.box(0.5, 0.09, 0.09, GILT, { p: [0, -1.22, 0], bevel: 0.02, glow: 0.35 });
    b.ball(0.09, GILT, { p: [0, -0.98, 0], seg: 6, glow: 0.35 });
  });
}

// ------------------------------------------------------------------------------------------------
// London by night

const COURSE = [[58, 400], [36, 270], [28, 170], [34, 80], [39, 20], [40, -30], [48, -76], [78, -122], [128, -148], [196, -156], [270, -176], [400, -214]];
const RIVER = 19; // half its width

/** Points along the middle of the river, with the direction square to it. */
function course(n) {
  const curve = new THREE.CatmullRomCurve3(COURSE.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
  return Array.from({ length: n + 1 }, (_, i) => {
    const p = curve.getPoint(i / n);
    const t = curve.getTangent(i / n);
    return { x: p.x, z: p.z, nx: -t.z, nz: t.x };
  });
}

// Main roads out of town, by the clock.
const ROADS = [0.42, 1.12, 2.35, 3.28, 4.3, 5.15, 6.55, 7.35, 8.3, 9.35, 10.2, 11.2];

const UNIT_ROOF = new THREE.BufferGeometry();
UNIT_ROOF.setAttribute('position', new THREE.Float32BufferAttribute([
  -0.5, 0, 0.5, 0.5, 0, 0.5, 0.5, 1, 0, -0.5, 0, 0.5, 0.5, 1, 0, -0.5, 1, 0, // front slope
  0.5, 0, -0.5, -0.5, 0, -0.5, -0.5, 1, 0, 0.5, 0, -0.5, -0.5, 1, 0, 0.5, 1, 0, // back slope
  0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 1, 0, -0.5, 0, -0.5, -0.5, 0, 0.5, -0.5, 1, 0, // ends
], 3));
UNIT_ROOF.computeVertexNormals();

const LIT = ['#ffcf74', '#ffbe58', '#ffe0a3', '#ffab45', '#fff0c8'];

/** An ordinary building seen from above: street light on its walls, moonlight on its roof. */
function house(b, rnd, w, h, d) {
  const wall = ['#4a4a80', '#554a78', '#434a86', '#5a5074'][Math.floor(rnd() * 4)];
  block(b, w, h, d, '#a8683f', 0, 0, 0, { to: wall, glow: 0.35 });
  const roof = ['#5b6cae', '#6673a6', '#5a5f9c', '#6b6a9f'][Math.floor(rnd() * 4)];
  if (rnd() < 0.68) {
    const turned = rnd() < 0.3;
    b.add(UNIT_ROOF, roof, { p: [0, h, 0], r: [0, turned ? Math.PI / 2 : 0, 0], s: [turned ? d : w, Math.min(w, d) * (0.28 + rnd() * 0.2), turned ? w : d], ink: false });
    if (rnd() < 0.5) block(b, w * 0.12, h * 0.4 + 0.8, w * 0.1, '#6a5278', w * (rnd() < 0.5 ? 0.32 : -0.32), h, 0);
  } else {
    block(b, w * 0.94, 0.3, d * 0.94, roof, 0, h, 0);
    block(b, w * 0.3, 1 + rnd() * 1.4, d * 0.3, shade(roof, 0.8), (rnd() - 0.5) * w * 0.4, h, 0);
  }
  const cols = Math.max(2, Math.round(w / 2.6));
  const rows = Math.max(1, Math.round(h / 3));
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      if (rnd() > 0.42) continue;
      pane(b, (w / cols) * 0.5, (h / rows) * 0.42, LIT[Math.floor(rnd() * 5)], -w / 2 + (w / cols) * (i + 0.5), (h / rows) * (j + 0.55), d / 2 + 0.06, { glow: 1 });
    }
  }
}

const near = (x, z, list) => list.some(([u, v, r]) => (x - u) ** 2 + (z - v) ** 2 < r * r);

function london(halos) {
  const b = new Batch();
  const rnd = seeded(18);
  const water = course(60);
  const put = (hour, r, fn, k = 1, turn = 0) => {
    const [x, z] = at(r, hour);
    b.group([x, GROUND, z], [0, inward(x, z) + turn, 0], fn, k);
  };
  const lamp = (x, y, z, color = '#ffc062', size = 1.3, o = {}) => halos.add([x, y, z], size, color, { power: 0.75, pull: 1, ...o });

  // The ground glows where the streets are; roofs hide most of it.
  patch(b, circle(385, 48), GROUND, '#3a3157', 0.6);
  const clear = [[0, 0, 19]];

  // Landmarks, each in its own direction so that you can tell where you are facing.
  const place = (hour, r, room, fn, k, turn) => {
    clear.push([...at(r, hour), room]);
    put(hour, r, fn, k, turn);
  };
  place(1.62, 146, 17, () => wheel(b, { r: 23, pods: 20, color: '#b9c4f0', rim: '#f47fc0' }), 1);
  place(0.86, 214, 34, () => cathedral(b, 1.35));
  place(3.05, 236, 16, () => splinter(b, 1.16));
  place(2.5, 300, 14, () => acorn(b, 1.32));
  place(2.32, 316, 14, () => topHeavy(b, 1.5));
  place(2.68, 326, 14, () => wedge(b, 1.3));
  place(3.6, 338, 14, () => pyramidTower(b, rnd, 1.4));
  place(6.95, 236, 30, () => powerStation(b, 1.5), 1, 0.3);
  place(5.82, 112, 16, () => victoriaTower(b));
  place(7.75, 118, 22, () => abbey(b));
  place(9.05, 190, 34, () => palace(b, halos, 9.05, 190));
  place(10.62, 205, 9, () => radioTower(b));
  place(11.45, 118, 9, () => column(b));
  place(8.6, 300, 14, () => flats(b, rnd, { w: 10, h: 42, d: 8, lit: 0.6 }));
  place(4.1, 296, 14, () => flats(b, rnd, { w: 10, h: 38, d: 8, lit: 0.6 }));
  place(11.8, 260, 12, () => steeple(b, 1.4));
  place(5.2, 250, 12, () => steeple(b, 1.3));
  place(9.9, 280, 12, () => office(b, rnd, { w: 12, h: 40, d: 10 }));
  for (const [hour, r, o] of [[4.72, 210, { h: 52, jib: 24, turn: 0.6 }], [8.05, 230, { h: 50, jib: 26, turn: 2.4 }], [10.95, 280, { h: 60, jib: 26, turn: -0.5 }], [2.05, 285, { h: 58, jib: 24, turn: 2.7 }]]) {
    clear.push([...at(r, hour), 6]);
    const [x, z] = at(r, hour);
    const yaw = inward(x, z);
    b.group([x, GROUND, z], [0, yaw, 0], () => {
      for (const [lx, ly, lz] of crane(b, o)) lamp(x + Math.cos(yaw) * lx + Math.sin(yaw) * lz, GROUND + ly, z - Math.sin(yaw) * lx + Math.cos(yaw) * lz, '#ff4438', 2.6, { channel: 2, power: 1 });
    });
  }
  const [rx, rz] = at(205, 10.62);
  lamp(rx, GROUND + 60, rz, '#ff4438', 3, { channel: 2, power: 1 });

  roads(b, halos, lamp, water);
  embankment(b, halos, lamp, water);
  park(b, rnd, clear);
  terraces(b, rnd, clear, water);
  return b;
}

const wet = (x, z, water, margin) => water.some((w) => (x - w.x) ** 2 + (z - w.z) ** 2 < (RIVER + margin) ** 2);

/** Avenues running out from the tower, with the traffic of people who missed the last train. */
function roads(b, halos, lamp, water) {
  const rnd = seeded(77);
  for (const h of ROADS) {
    const dry = [];
    for (let r = 22; r < 370; r += 6) if (!wet(...at(r, h), water, 1)) dry.push(r);
    const from = dry[0] > 60 ? dry[0] : 22;
    const wide = 3.4;
    ribbon(b, [at(from, h), at(368, h)], wide, GROUND + 0.12, '#e08a45', { glow: 0.9 });
    for (let r = from + 8; r < 330; r += 13 + r * 0.06) lamp(...lift(at(r, h + (2.4 / r) * (12 / TAU)), 3.2), '#ffb04f', 1 + r * 0.004, { power: 0.5 });
    for (let i = 0; i < 7; i++) {
      for (const s of [-1, 1]) {
        const a = lift(at(from, h + ((s * 0.9) / from) * (12 / TAU)), 1);
        const c = lift(at(350, h + ((s * 0.9) / 350) * (12 / TAU)), 1);
        halos.add(s > 0 ? a : c, 1.15, s > 0 ? '#ff5a3c' : '#fff1c4', { power: 0.85, pull: 1, to: s > 0 ? c : a, laps: (6 + rnd() * 3) / (350 - from), start: rnd() });
      }
    }
  }
}
const lift = ([x, z], y) => [x, GROUND + y, z];

/** Walls and lamps along the river, bridges across it, and the light they drop in the water. */
function embankment(b, halos, lamp, water) {
  for (const s of [-1, 1]) {
    const line = (w) => water.map((q) => [q.x + q.nx * s * w, q.z + q.nz * s * w]);
    band(b, line(RIVER), line(RIVER + 3), GROUND + 0.25, '#7d6a78', { glow: 0.25 });
    water.forEach((q, i) => {
      if (i % 2 || Math.hypot(q.x, q.z) > 330) return;
      const x = q.x + q.nx * s * (RIVER + 0.6);
      const z = q.z + q.nz * s * (RIVER + 0.6);
      lamp(x, GROUND + 2.6, z, i % 4 ? '#ffd68e' : '#fff0c8', 1.7);
      // Reflections stretch towards the eye, which is somewhere above the tower.
      const l = Math.hypot(x, z) || 1;
      const reach = 5 + l * 0.05;
      halos.pool([x - q.nx * s * 1.5 - (x / l) * reach, GROUND + 0.1, z - q.nz * s * 1.5 - (z / l) * reach], [(x / l) * reach, 0, (z / l) * reach], [(-z / l) * 0.8, 0, (x / l) * 0.8], '#ffc87a', { power: 0.45, pull: 0.5 });
    });
  }
  for (const [i, spans] of [[24, 5], [36, 5], [13, 5], [45, 4]]) {
    const q = water[i];
    const yaw = Math.atan2(-q.nz, q.nx);
    b.group([q.x, GROUND, q.z], [0, yaw, 0], () => {
      for (const [lx, ly, lz] of archBridge(b, { length: RIVER * 2 + 8, spans, h: 3.4, color: '#6d709c', lampEvery: 6.6 })) {
        lamp(q.x + Math.cos(yaw) * lx + Math.sin(yaw) * lz, GROUND + ly, q.z - Math.sin(yaw) * lx + Math.cos(yaw) * lz, '#ffe0a0', 1.4);
      }
    });
  }
}

/** The royal park: a lake with the moon in it, and trees like green clouds. */
function park(b, rnd, clear) {
  const [cx, cz] = at(110, 9.2);
  clear.push([cx, cz, 44]);
  patch(b, Array.from({ length: 24 }, (_, i) => [cx + Math.cos((i / 24) * TAU) * 40, cz + Math.sin((i / 24) * TAU) * 34]), GROUND + 0.1, '#2f4a58');
  patch(b, Array.from({ length: 20 }, (_, i) => [cx + Math.cos((i / 20) * TAU) * 22, cz + 6 + Math.sin((i / 20) * TAU) * 6]), GROUND + 0.2, '#5a72b8', 0.4);
  for (let i = 0; i < 70; i++) {
    const a = rnd() * TAU;
    const r = 0.35 + 0.65 * Math.sqrt(rnd());
    const s = 2 + rnd() * 2.2;
    const x = cx + Math.cos(a) * 40 * r;
    const z = cz + Math.sin(a) * 34 * r;
    if (Math.abs(x - cx) < 24 && Math.abs(z - cz - 6) < 8) continue;
    b.ball(1, ['#33595e', '#2b4f5c', '#3d6263'][i % 3], { p: [x, GROUND + s, z], s: [s, s * 0.95, s], seg: 7, ink: false });
  }
}

/** Streets of houses in rows between the main roads, smaller and simpler the further they are away. */
function terraces(b, rnd, clear, water) {
  const roads = [...ROADS, ROADS[0] + 12];
  for (let i = 0; i < ROADS.length; i++) {
    const h0 = roads[i];
    const h1 = roads[i + 1];
    const mid = (h0 + h1) / 2;
    const half = ((h1 - h0) / 2) * HOUR;
    const [ex, ez] = at(1, mid);
    const yaw = Math.PI - mid * HOUR;
    for (let r = 24; r < 366;) {
      const w = 4.2 + 1.05 * Math.sqrt(r);
      const d = w * 0.72;
      const reach = r * Math.tan(half) - 3;
      for (let s = -reach + w / 2; s < reach - w * 0.3; s += w * (1.02 + (rnd() < 0.18 ? 0.35 : 0))) {
        const x = ex * r - ez * s;
        const z = ez * r + ex * s;
        if (Math.hypot(x, z) > 372 || near(x, z, clear) || wet(x, z, water, 4 + w * 0.6)) continue;
        const tall = (r > 150 && rnd() < 0.12 ? 2.2 : 1) * (4.4 + rnd() * 3.4 + r * 0.02);
        b.group([x, GROUND, z], [0, yaw + (rnd() - 0.5) * 0.08, 0], () => house(b, rnd, w * (0.86 + rnd() * 0.12), tall, d));
      }
      r += d * 1.5 + 1.2;
    }
  }
}

// --- landmarks that only this view needs

/** The great square tower at the far end of Parliament, with a flag on it. */
function victoriaTower(b) {
  const stone = '#c9a878';
  block(b, 11, 38, 11, '#8a5c4c', 0, 0, 0, { to: stone, glow: 0.35 });
  for (const x of [-5.6, 5.6]) {
    for (const z of [-5.6, 5.6]) {
      b.cyl(1.3, 1.5, 42, stone, { seg: 8, p: [x, 21, z], ink: false, glow: 0.3 });
      b.cyl(0.05, 1.5, 5, '#8f86a8', { seg: 8, p: [x, 44.4, z], ink: false });
      b.ball(0.5, GILT, { seg: 5, p: [x, 47.2, z], glow: 0.7, ink: false });
    }
  }
  for (let i = -1; i <= 1; i++) for (const y of [12, 25]) pane(b, 1.7, 8.6, LIT[2], i * 3, y + 4, 5.56, { glow: 0.9 });
  b.cyl(0.1, 6, 5, '#59628f', { seg: 4, r: [0, Math.PI / 4, 0], p: [0, 40.4, 0], ink: false, flat: true });
  block(b, 0.3, 12, 0.3, '#d9dcf0', 0, 42, 0);
  pane(b, 5, 3, '#eceaf2', 2.6, 51.6, 0, { glow: 0.5 });
  pane(b, 5, 0.8, '#d8434a', 2.6, 51.6, 0.06, { glow: 0.5 });
  pane(b, 0.8, 3, '#d8434a', 2.2, 51.6, 0.08, { glow: 0.5 });
  // The long roof of the Houses, all spikes.
  block(b, 13, 11, 70, '#8a5c4c', 0, 0, 44, { to: '#a88a72', glow: 0.35 });
  b.add(UNIT_ROOF, '#5e6ba6', { p: [0, 11, 44], r: [0, Math.PI / 2, 0], s: [70, 5, 13], ink: false });
  for (let i = 0; i < 9; i++) for (const x of [-6.3, 6.3]) b.cyl(0.05, 0.7, 6, stone, { seg: 5, p: [x, 13, 12 + i * 8], ink: false, glow: 0.3 });
}

function abbey(b) {
  const stone = '#c8b290';
  for (const x of [-4.6, 4.6]) {
    block(b, 5, 27, 5, '#8a6052', x, 0, 0, { to: stone, glow: 0.35 });
    for (const u of [-2.2, 2.2]) for (const v of [-2.2, 2.2]) b.cyl(0.05, 0.6, 5, stone, { seg: 5, p: [x + u, 29.4, v], ink: false });
    pane(b, 1.6, 5, LIT[0], x, 20, 2.56, { glow: 0.9 });
  }
  block(b, 6, 18, 5, '#8a6052', 0, 0, -0.4, { to: stone, glow: 0.35 });
  b.cyl(1.9, 1.9, 0.2, LIT[2], { seg: 14, r: [Math.PI / 2, 0, 0], p: [0, 13, 2.2], glow: 1, ink: false });
  block(b, 9, 14, 26, '#7d5c58', 0, 0, -14, { to: '#a8987e' });
  b.add(UNIT_ROOF, '#6474ac', { p: [0, 14, -14], r: [0, Math.PI / 2, 0], s: [26, 5, 9.4], ink: false });
}

function palace(b, halos, hour, r) {
  block(b, 48, 11, 14, '#c08a55', 0, 0, 0, { to: '#d9c39a', glow: 0.45 });
  for (const x of [-21, 0, 21]) {
    block(b, 9, 13, 16, '#c08a55', x, 0, 0, { to: '#e3cfa6', glow: 0.45 });
    b.slab([[-4.8, 0], [4.8, 0], [0, 2.4]], 16, '#cbb890', { p: [x, 13, 0], ink: false });
  }
  for (let i = -9; i <= 9; i++) for (const y of [2, 6.4]) pane(b, 1.1, 2.6, LIT[2], i * 2.4, y + 1.3, 8.1, { glow: 1 });
  block(b, 0.25, 8, 0.25, '#d9dcf0', 0, 14, 0);
  pane(b, 3.4, 2, '#d8434a', 1.8, 20.6, 0, { glow: 0.4 });
  const [x, z] = at(r - 9, hour);
  halos.add([x, GROUND + 6, z], 12, '#ffb765', { power: 0.18, pull: 2 });
}

/** A tower that is mostly aerials, with a belt of lights that never says anything interesting. */
function radioTower(b) {
  b.cyl(2.6, 3, 36, '#5c679c', { seg: 12, p: [0, 18, 0], ink: false, to: '#8590c4' });
  for (const [y, r, h, color] of [[37, 4.6, 5, '#8d9bd0'], [43, 3.4, 4, '#707dba'], [47.5, 4.4, 3, '#9aa8dc']]) b.cyl(r, r, h, color, { seg: 14, p: [0, y, 0], ink: false });
  b.cyl(4.75, 4.75, 1.5, '#ff86c2', { seg: 14, p: [0, 37.4, 0], ink: false, glow: 1 });
  b.cyl(0.25, 0.8, 10, '#d9def5', { seg: 6, p: [0, 54, 0], ink: false });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    b.ball(1, '#e3e7fa', { seg: 7, p: [Math.cos(a) * 3.4, 43, Math.sin(a) * 3.4], s: [1, 1, 1], ink: false });
  }
}

/** The admiral's column. Tonight, as every night, a pigeon has the top spot. */
function column(b) {
  const stone = '#b9aa9c';
  block(b, 9, 3, 9, '#a8784f', 0, 0, 0, { to: stone, glow: 0.35 });
  block(b, 5, 5, 5, stone, 0, 3, 0);
  b.cyl(1.35, 1.6, 27, '#b5835a', { seg: 12, p: [0, 21, 0], ink: false, to: '#d6cfd2', glow: 0.3 });
  block(b, 4, 1.4, 4, '#d6cfd2', 0, 34.4, 0);
  b.group([0, 35.8, 0], [0, 0.7, 0], () => {
    const grey = '#8f9ac4';
    b.ball(1.5, grey, { p: [0, 1.8, 0], s: [0.85, 0.9, 1.35], seg: 10, ink: false });
    b.ball(0.8, '#6f7cb0', { p: [0, 3.7, 1.35], seg: 9, ink: false });
    b.cyl(0.55, 0.95, 1.6, '#7be0c0', { p: [0, 2.8, 1.1], r: [0.35, 0, 0], seg: 9, ink: false });
    b.cyl(0.02, 0.24, 0.8, '#f0b04a', { p: [0, 3.6, 2.4], r: [Math.PI / 2, 0, 0], seg: 5, ink: false });
    block(b, 0.8, 0.5, 2.6, '#6f7cb0', 0, 1.7, -2.6);
    b.slab([[-1.5, 0], [1.5, 0], [0.9, 1.1], [0, 0.75], [-0.9, 1.1]], 0.9, '#2e3560', { p: [0, 4.25, 1.3], ink: false });
  });
}

// ------------------------------------------------------------------------------------------------
// Sky and weather

/** The moon, close enough to be nosy. */
function sky(b) {
  const { az, el, r, size } = MOON;
  const disc = (x, y, rx, ry, color, z = 0.5, tilt = 0) => b.add(new THREE.CircleGeometry(1, 36), color, { p: [x * size, y * size, z], s: [rx * size, ry * size, 1], r: [0, 0, tilt], glow: 2, ink: false });
  onSky(b, az, el, r, () => {
    disc(0, 0, 1.03, 1.03, '#fff9e2', 0);
    disc(0, 0, 1, 1, '#f3e6bd');
    // Seas and craters that happen to look like a face watching a fight.
    disc(-0.36, 0.22, 0.2, 0.25, '#ddcb98', 1);
    disc(0.34, 0.26, 0.22, 0.27, '#ddcb98', 1);
    disc(-0.33, 0.19, 0.09, 0.12, '#b9a473', 1.5);
    disc(0.36, 0.22, 0.09, 0.12, '#b9a473', 1.5);
    disc(0.02, -0.4, 0.17, 0.21, '#d2bf8c', 1);
    disc(0.03, -0.42, 0.1, 0.13, '#b9a473', 1.5);
    disc(-0.62, -0.28, 0.15, 0.13, '#e6d6a6', 1);
    disc(0.64, -0.2, 0.17, 0.15, '#e6d6a6', 1);
    disc(-0.12, 0.7, 0.14, 0.1, '#e2d19f', 1);
    disc(0.28, 0.72, 0.07, 0.06, '#d8c692', 1);
    disc(-0.72, 0.2, 0.07, 0.09, '#dfcd9b', 1);
    disc(0.52, -0.62, 0.1, 0.09, '#e2d19f', 1);
  });
  stars(b, seeded(9), 90, 9);
  return b;
}

/** Clouds below the edge, as thick as pillows. The whole layer turns slowly round the tower. */
function clouds(list, seed) {
  const b = new Batch();
  const rnd = seeded(seed);
  for (const [hour, r, y, w] of list) {
    const [x, z] = at(r, hour);
    b.group([x, y, z], [0, inward(x, z) + (rnd() - 0.5) * 0.6, 0], () => {
      const n = 5 + Math.floor(rnd() * 3);
      for (let i = 0; i < n; i++) {
        const v = (i + 0.5) / n - 0.5;
        const k = w * (0.2 + 0.16 * Math.cos(v * Math.PI)) * (0.85 + rnd() * 0.35);
        b.dome(1, '#7480bd', { p: [v * w, 0, (rnd() - 0.5) * w * 0.24], s: [k * 1.15, k * (0.62 + rnd() * 0.25), k], seg: 12, to: '#a6b2e4', ink: false });
      }
    });
  }
  return b;
}

// ------------------------------------------------------------------------------------------------

export function build(kit, map) {
  const group = new THREE.Group();
  const halos = new Halos();

  // Far away.
  const city = london(halos);
  const light = { from: [0.25, 0.75, -0.6], sun: '#8c9ae0', sky: '#3d4888', ground: '#6a4c62' };
  const haze = { color: HAZE, near: 70, far: 370, most: 0.86, low: 0.3, floor: GROUND, top: 11 };
  group.add(skyDome(SKY), farMesh(sky(new Batch()), { light, haze }), farMesh(city, { light, haze }));
  const line = course(60);
  const banks = new Batch();
  band(banks, line.map((q) => [q.x + q.nx * RIVER, q.z + q.nz * RIVER]), line.map((q) => [q.x - q.nx * RIVER, q.z - q.nz * RIVER]), 0, '#ffffff');
  const water = river({
    y: GROUND + 0.05,
    shape: kit.geometry(banks),
    mirror: mirrorMap([], [], GROUND),
    colors: { deep: '#1c2a62', low: '#7c86c4', high: '#33479c', city: '#2a3370', haze: HAZE, foam: '#c4d2f0' },
    fade: [90, 380, 0.8],
  });
  group.add(water);

  // The tower and the dial.
  const stone = new Batch();
  tower(stone, halos);
  hub(stone);
  const face = new Batch();
  dial(face);
  const art = new Sheet(1024, 170);
  lettering(art);
  const letters = art.mesh(kit, { transparent: true });
  letters.renderOrder = 1;
  group.add(kit.mesh(stone, { ink: 0.025, fixed: true, cast: true }), kit.mesh(face, { ink: 0, fixed: true, cast: false }), fixed(letters));
  const clockwork = new Clockwork();
  const glow = new DialLight();
  const bong = new Bong();
  group.add(clockwork.mesh, glow.mesh, bong.mesh);

  const hands = [[MINUTE, [0.3, 0.48, GILT]], [HOURS, [0.12, 0.3, GILT_DARK]]].map(([size, collar]) => {
    const b = new Batch();
    hand(b, size, collar);
    const mesh = kit.mesh(b, { ink: 0.02 });
    group.add(mesh);
    return mesh;
  });

  // Weather.
  const layers = [
    clouds([[0.6, 34, -12, 13], [2.1, 46, -15, 17], [3.7, 38, -11, 12], [5.2, 52, -16, 18], [6.6, 36, -13, 13], [8.1, 48, -14, 16], [9.6, 35, -11, 12], [11, 50, -16, 18]], 3),
    clouds([[0.2, 92, -19, 26], [1.5, 110, -23, 32], [2.8, 96, -18, 25], [4.2, 118, -24, 34], [5.7, 98, -20, 27], [7.2, 115, -22, 32], [8.8, 95, -18, 26], [10.3, 112, -24, 33]], 8),
  ].map((b) => {
    const mesh = kit.mesh(b, { ink: 0, cast: false, receive: false });
    group.add(mesh);
    return mesh;
  });
  group.add(halos.mesh());

  const cues = map.cues(0, 100).filter((c) => c.key === 'bong');
  const first = cues[0].t;
  const period = cues[1].t - first;

  function update(t, dt, view) {
    const time = view?.time ?? t;
    const { minute, hour, speed } = handAngles(t);
    hands[0].rotation.y = minute;
    hands[1].rotation.y = hour;
    clockwork.update(hour);
    const u = glow.uniforms;
    u.yaw.value.set(minute, hour);
    u.sweep.value.set(speed * 0.62, (speed / 2.6) * 0.8);

    const struck = t < first ? 0 : Math.min(12, 1 + Math.floor((t - first) / period));
    const since = struck ? t - first - (struck - 1) * period : 99;
    const fade = Math.max(0, 1 - since / 1.1);
    u.wave.value.set(since * WAVE_SPEED, since < 1.1 ? fade : 0);
    u.struck.value.set(struck, Math.max(0, 1 - since / 2));
    bong.update(since);

    halos.time.value = time;
    halos.level.value.set(1, 1 + 1.3 * Math.max(0, 1 - since / 0.9), time % 2 < 1.1 ? 1 : 0, 1);
    water.material.uniforms.time.value = time;
    layers[0].rotation.y = time * 0.009;
    layers[1].rotation.y = time * 0.005;
  }
  update(0, 0, null);

  return {
    group,
    light: {
      sun: { color: '#e6ebff', power: 1.95, from: [2.2, 8, -5] },
      sky: { top: '#8f9fe8', ground: '#e8b878', power: 1.75 },
      fog: { color: HAZE, near: 24, far: 190 },
      background: '#3d4b90',
    },
    update,
  };
}
