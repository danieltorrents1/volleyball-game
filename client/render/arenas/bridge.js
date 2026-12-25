// Tower Bridge in the last blue light of the evening. The two halves of the road lift on a timetable.
//
// The fight looks nearly level, so most of the work is in what stands between the deck and about ten
// degrees above the horizon: parapets, arches, the river and the skyline.
import { Batch, INK, Sheet, THREE, blend, seeded, shade } from '../kit.js';
import { bridgeAngle } from '../../../shared/maps.js';
import {
  Halos, acorn, archBridge, block, cardCloud, cathedral, crane, farMesh, fixed, flats, inward, mirrorMap, office, onSky, pane, patch,
  powerStation, pyramidTower, river, skyDome, splinter, stars, steeple, terrace, topHeavy, warehouse, wedge,
} from './skyline.js';
import { SUNK, letSink, markSinking, sinkable, sinking } from './bridge-open.js';

// Stone is lit from below by floodlights: warm at the foot, fading as it climbs.
const STONE = '#e9cd98';
const STONE_UP = '#b99f80';
const STONE_HIGH = '#f7e6bf';
const STONE_LOW = '#c9a873';
const SLATE = '#4a5b85';
const BLUE = '#86b0dc';
const BLUE_LOW = '#5a83b8';
const WHITE = '#eceee9';
const GOLD = '#f3bc3c';
const IRON = '#2b3350';
const YELLOW = '#e5aa2b';
const TAR = '#2f2e3d';
const LAMP = '#ffdf9a';

const ROAD = '#737a93';
const ROAD_WORN = '#7b829b';
const ROAD_PATCH = '#6b718a';
const PAVING = '#a9aaba';
const KERB = '#c4c3cc';


const WATER = -7;
const HINGE = 9; // the leaves turn about x = -9 and x = 9
const GATE = 14; // the towers' faces
const LEAF = 9; // length of a leaf
const RAIL_END = 5.6; // where the parapet on a leaf stops

const SKY = {
  stops: [[-90, '#5a6f9f'], [-6, '#6f83b4'], [0, '#a9b3d8'], [5, '#8ea2d6'], [12, '#6483c9'], [24, '#3f5fae'], [45, '#28418a'], [90, '#182a62']],
  glow: [
    { az: 262, el: 0, wide: 58, high: 9, color: '#ffc39a', power: 0.85 },
    { az: 262, el: 0, wide: 26, high: 5, color: '#ffd9a8', power: 0.7 },
  ],
};
const HAZE = '#93a0cc';

// ------------------------------------------------------------------------------------------------
// Small helpers

const strip = (b, x0, x1, z0, z1, y, color) => patch(b, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y, color);

/** Slanting black stripes on a yellow band: the sign for "this is where you fall off". */
function hazard(b, x0, x1, z0, z1, y) {
  strip(b, x0, x1, z0, z1, y, YELLOW);
  const alongX = x1 - x0 > z1 - z0;
  const [a0, a1, c0, c1] = alongX ? [x0, x1, z0, z1] : [z0, z1, x0, x1];
  const wide = c1 - c0;
  // A whole number of stripes and a half, so that the pattern of one leaf runs on across the other.
  const step = (a1 - a0) / (Math.round((a1 - a0) / 0.58 - 0.5) + 0.5);
  for (let a = a0 - wide; a < a1; a += step) {
    const cut = (v) => Math.min(a1, Math.max(a0, v));
    const pts = [[cut(a), c0], [cut(a + step / 2), c0], [cut(a + step / 2 + wide), c1], [cut(a + wide), c1]];
    if (pts[1][0] - pts[0][0] + (pts[2][0] - pts[3][0]) < 0.05) continue;
    patch(b, alongX ? pts : pts.map(([p, q]) => [q, p]), y + 0.004, TAR);
  }
}

/** The outline of a pointed arch: half width w, straight sides up to `spring`, point at `top`. */
function archShape(w, spring, top, foot = 0, n = 7) {
  const pts = [[-w, foot], [w, foot]];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * (Math.PI / 2);
    pts.push([w * Math.cos(a) ** 0.82, spring + (top - spring) * Math.sin(a) ** 0.92]);
  }
  for (let i = n - 1; i >= 0; i--) {
    const a = (i / n) * (Math.PI / 2);
    pts.push([-w * Math.cos(a) ** 0.82, spring + (top - spring) * Math.sin(a) ** 0.92]);
  }
  return pts;
}

// ------------------------------------------------------------------------------------------------
// Painted things

function paintPanel(c, w, h) {
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#94bbe3');
  g.addColorStop(1, '#5f88bc');
  c.fillStyle = g;
  c.fillRect(-2, -2, w + 4, h + 4);
  c.lineJoin = 'round';
  const lancet = (x, half, foot, spring, top) => {
    c.beginPath();
    c.moveTo(x - half, foot);
    c.lineTo(x - half, spring);
    c.quadraticCurveTo(x - half * 0.9, top + (spring - top) * 0.3, x, top);
    c.quadraticCurveTo(x + half * 0.9, top + (spring - top) * 0.3, x + half, spring);
    c.lineTo(x + half, foot);
    c.closePath();
  };
  for (let i = 0; i < 3; i++) {
    const x = w * (0.19 + 0.31 * i);
    lancet(x, w * 0.115, h * 0.93, h * 0.42, h * 0.1);
    c.fillStyle = '#4c73a6';
    c.fill();
    c.lineWidth = w * 0.062;
    c.strokeStyle = INK;
    c.stroke();
    c.lineWidth = w * 0.036;
    c.strokeStyle = '#eef0ec';
    c.stroke();
    c.beginPath();
    c.arc(x, h * 0.47, w * 0.045, 0, 7);
    c.fillStyle = i === 1 ? '#d8434a' : GOLD;
    c.fill();
    c.lineWidth = w * 0.014;
    c.strokeStyle = INK;
    c.stroke();
  }
}

function paintBus(c, w, h) {
  const ink = (k = 1) => {
    c.lineWidth = w * 0.016 * k;
    c.strokeStyle = INK;
    c.stroke();
  };
  const box = (x, y, bw, bh, r, fill) => {
    c.beginPath();
    c.roundRect(x * w, y * h, bw * w, bh * h, r * w);
    c.fillStyle = fill;
    c.fill();
  };
  c.fillStyle = '#b3262d';
  c.fillRect(-2, -2, w + 4, h + 4);
  c.fillStyle = '#c9343a';
  c.fillRect(0, 0, w, h * 0.06);
  // Top deck: two windows full of people who should be on their way home.
  for (const x of [0.07, 0.52]) {
    box(x, 0.085, 0.41, 0.2, 0.05, '#ffd98a');
    c.save();
    c.clip();
    c.fillStyle = '#f0b85c';
    c.fillRect(0, h * 0.235, w, h * 0.1);
    c.restore();
    ink(1.2);
  }
  const face = (x, y, r, skin, hat, look) => {
    c.beginPath();
    c.ellipse(x * w, (y + 0.052) * h, r * 1.35 * w, 0.03 * h, 0, Math.PI, 0);
    c.fillStyle = hat;
    c.fill();
    ink(0.7);
    c.beginPath();
    c.arc(x * w, y * h, r * w, 0, 7);
    c.fillStyle = skin;
    c.fill();
    ink(0.8);
    c.beginPath();
    c.arc(x * w, (y - 0.004) * h, r * 1.04 * w, Math.PI, 0);
    c.fillStyle = hat;
    c.fill();
    ink(0.7);
    for (const s of [-1, 1]) {
      c.beginPath();
      c.arc((x + s * r * 0.36) * w, (y + 0.004) * h, r * 0.27 * w, 0, 7);
      c.fillStyle = '#fff';
      c.fill();
      c.beginPath();
      c.arc((x + s * r * 0.36 + look) * w, (y + 0.006) * h, r * 0.13 * w, 0, 7);
      c.fillStyle = INK;
      c.fill();
    }
    c.beginPath();
    c.ellipse(x * w, (y + 0.0165) * h, r * 0.22 * w, r * 0.3 * w, 0, 0, 7);
    c.fillStyle = '#7c2b2b';
    c.fill();
  };
  face(0.17, 0.215, 0.062, '#f0bd92', '#3a6fb8', 0.004);
  face(0.36, 0.205, 0.066, '#87532f', '#3b9a5f', -0.004);
  face(0.63, 0.21, 0.064, '#ffd9b8', '#8f5bc4', 0.004);
  face(0.82, 0.215, 0.06, '#d99c6c', '#e8863c', -0.006);
  // The blind: black, with the only words anyone remembers.
  box(0.1, 0.325, 0.8, 0.115, 0.02, '#17161f');
  ink();
  c.fillStyle = '#ffe9a8';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = `700 ${h * 0.05}px "Archivo Narrow"`;
  c.fillText('SORRY', w * 0.5, h * 0.355);
  c.font = `700 ${h * 0.043}px "Archivo Narrow"`;
  c.fillText('NOT IN SERVICE', w * 0.5, h * 0.408);
  box(0, 0.462, 1, 0.035, 0, '#efe2bf');
  // Cab on one side, bonnet and radiator on the other.
  box(0.06, 0.53, 0.42, 0.19, 0.03, '#2e3d5c');
  c.save();
  c.clip();
  c.fillStyle = '#7f9cc4';
  c.beginPath();
  c.moveTo(w * 0.08, h * 0.73);
  c.lineTo(w * 0.24, h * 0.52);
  c.lineTo(w * 0.33, h * 0.52);
  c.lineTo(w * 0.17, h * 0.73);
  c.fill();
  c.restore();
  ink(1.2);
  box(0.56, 0.53, 0.38, 0.1, 0.03, '#ffd98a');
  ink();
  box(0.58, 0.665, 0.34, 0.2, 0.04, '#d6d3cb');
  ink();
  for (let i = 0; i < 6; i++) box(0.62 + i * 0.045, 0.69, 0.022, 0.15, 0.01, '#4c5063');
  box(0.02, 0.9, 0.96, 0.045, 0.02, '#26242f');
  for (const x of [0.17, 0.83]) {
    c.beginPath();
    c.arc(x * w, 0.83 * h, 0.075 * w, 0, 7);
    c.fillStyle = '#fff6d4';
    c.fill();
    ink(1.3);
  }
  box(0.36, 0.895, 0.28, 0.045, 0.01, '#f5f2e6');
  c.fillStyle = INK;
  c.font = `700 ${h * 0.034}px "Archivo Narrow"`;
  c.fillText('OUCH 1', w * 0.5, h * 0.919);
}

function paintVan(c, w, h) {
  const ink = (k = 1) => {
    c.lineWidth = w * 0.018 * k;
    c.strokeStyle = INK;
    c.stroke();
  };
  c.fillStyle = '#f0e2c6';
  c.fillRect(-2, -2, w + 4, h + 4);
  c.fillStyle = '#d9789a';
  c.fillRect(0, h * 0.6, w, h * 0.4);
  // Raspberry sauce, running down from the roof.
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(0, h * 0.09);
  for (let i = 0; i < 7; i++) {
    const x = (i + 0.5) / 7;
    c.quadraticCurveTo(w * (x - 0.035), h * (0.1 + (i % 3) * 0.045), w * x, h * (0.1 + (i % 3) * 0.045));
    c.quadraticCurveTo(w * (x + 0.035), h * (0.1 + (i % 3) * 0.045), w * (x + 0.071), h * 0.06);
  }
  c.lineTo(w, 0);
  c.fill();
  ink(0.8);
  c.beginPath();
  c.roundRect(w * 0.1, h * 0.17, w * 0.8, h * 0.34, w * 0.07);
  c.fillStyle = '#ffdf9a';
  c.fill();
  c.save();
  c.clip();
  // The man himself, watching the fight and thinking about wafers.
  c.beginPath();
  c.ellipse(w * 0.34, h * 0.56, w * 0.17, h * 0.14, 0, 0, 7);
  c.fillStyle = '#f7f4ea';
  c.fill();
  ink(0.8);
  c.beginPath();
  c.arc(w * 0.34, h * 0.36, w * 0.095, 0, 7);
  c.fillStyle = '#f0bd92';
  c.fill();
  ink(0.8);
  c.beginPath();
  c.moveTo(w * 0.24, h * 0.325);
  c.lineTo(w * 0.27, h * 0.245);
  c.lineTo(w * 0.41, h * 0.245);
  c.lineTo(w * 0.44, h * 0.325);
  c.closePath();
  c.fillStyle = '#f7f4ea';
  c.fill();
  ink(0.8);
  c.fillStyle = INK;
  for (const x of [-0.034, 0.034]) c.fillRect(w * (0.34 + x) - w * 0.012, h * 0.345, w * 0.024, h * 0.026);
  c.beginPath();
  c.ellipse(w * 0.34, h * 0.402, w * 0.06, h * 0.014, 0, 0, 7);
  c.fillStyle = '#6b4a35';
  c.fill();
  c.globalAlpha = 0.3;
  c.fillStyle = '#fff';
  c.beginPath();
  c.moveTo(w * 0.6, h * 0.52);
  c.lineTo(w * 0.74, h * 0.16);
  c.lineTo(w * 0.86, h * 0.16);
  c.lineTo(w * 0.72, h * 0.52);
  c.fill();
  c.globalAlpha = 1;
  c.restore();
  c.beginPath();
  c.roundRect(w * 0.1, h * 0.17, w * 0.8, h * 0.34, w * 0.07);
  ink(1.2);
  c.beginPath();
  c.roundRect(w * 0.29, h * 0.645, w * 0.42, h * 0.15, w * 0.05);
  c.fillStyle = '#e4e2da';
  c.fill();
  ink();
  c.fillStyle = '#6a6378';
  for (let i = 0; i < 4; i++) c.fillRect(w * 0.325, h * (0.667 + i * 0.03), w * 0.35, h * 0.013);
  for (const x of [0.15, 0.85]) {
    c.beginPath();
    c.arc(w * x, h * 0.72, w * 0.085, 0, 7);
    c.fillStyle = '#fff3c4';
    c.fill();
    ink(1.2);
  }
  c.fillStyle = '#bfc3cf';
  c.fillRect(0, h * 0.9, w, h * 0.055);
  c.fillStyle = '#f7f4ea';
  c.fillRect(w * 0.35, h * 0.845, w * 0.3, h * 0.085);
  c.fillStyle = INK;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = `700 ${h * 0.072}px "Archivo Narrow"`;
  c.fillText('99 FLK', w * 0.5, h * 0.891);
}

function paintChoppy(c, w, h) {
  c.fillStyle = '#d13f6f';
  c.fillRect(-2, -2, w + 4, h + 4);
  c.fillStyle = '#fff1cf';
  c.fillRect(h * 0.07, h * 0.07, w - h * 0.14, h * 0.86);
  c.fillStyle = '#c22f61';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = `700 ${h * 0.55}px Cabin`;
  c.fillText('MR CHOPPY', w / 2, h * 0.4, w * 0.88);
  c.fillStyle = '#7a5a48';
  c.font = `700 ${h * 0.2}px "Archivo Narrow"`;
  c.fillText('OFTEN LICKED, NEVER BEATEN', w / 2, h * 0.78, w * 0.88);
}

function paintClosed(c, w, h) {
  c.fillStyle = '#c8252c';
  c.fillRect(-2, -2, w + 4, h + 4);
  c.strokeStyle = '#fff';
  c.lineWidth = h * 0.05;
  c.strokeRect(h * 0.08, h * 0.08, w - h * 0.16, h * 0.84);
  c.fillStyle = '#fff';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = `700 ${h * 0.56}px "Archivo Narrow"`;
  c.fillText('ROAD CLOSED', w / 2, h * 0.53, w * 0.86);
}

function paintLiftSign(c, w, h) {
  c.fillStyle = '#f2c230';
  c.fillRect(-2, -2, w + 4, h + 4);
  c.lineJoin = 'round';
  c.beginPath();
  c.moveTo(w * 0.5, h * 0.1);
  c.lineTo(w * 0.93, h * 0.74);
  c.lineTo(w * 0.07, h * 0.74);
  c.closePath();
  c.fillStyle = '#fbf8ee';
  c.fill();
  c.lineWidth = w * 0.085;
  c.strokeStyle = '#cf2b33';
  c.stroke();
  // Two halves of a road and some water.
  c.strokeStyle = INK;
  c.lineWidth = h * 0.05;
  c.beginPath();
  c.moveTo(w * 0.25, h * 0.6);
  c.lineTo(w * 0.39, h * 0.6);
  c.lineTo(w * 0.47, h * 0.36);
  c.moveTo(w * 0.75, h * 0.6);
  c.lineTo(w * 0.61, h * 0.6);
  c.lineTo(w * 0.53, h * 0.36);
  c.stroke();
  c.fillStyle = INK;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = `700 ${h * 0.125}px "Archivo Narrow"`;
  c.fillText('OPENING BRIDGE', w / 2, h * 0.895, w * 0.9);
}

function paintNotice(c, w, h) {
  c.fillStyle = '#27518c';
  c.fillRect(-2, -2, w + 4, h + 4);
  c.strokeStyle = '#fff';
  c.lineWidth = h * 0.03;
  c.strokeRect(h * 0.05, h * 0.05, w - h * 0.1, h * 0.9);
  c.fillStyle = '#fff';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = `700 ${h * 0.17}px "Archivo Narrow"`;
  ['NO DIVING', 'NO BOMBING', 'NO BEHEADING', 'WITHOUT A PERMIT'].forEach((s, i) => {
    c.font = `700 ${h * (i === 3 ? 0.12 : 0.18)}px "Archivo Narrow"`;
    c.fillText(s, w / 2, h * (0.2 + 0.205 * i));
  });
}

function paintLook(c, w, h) {
  c.fillStyle = ROAD;
  c.fillRect(-2, -2, w + 4, h + 4);
  c.fillStyle = '#ccd0da';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = `700 ${h * 0.5}px "Archivo Narrow"`;
  c.fillText('LOOK RIGHT', w * 0.5, h * 0.3, w * 0.94);
  c.fillRect(w * 0.12, h * 0.72, w * 0.62, h * 0.11);
  c.beginPath();
  c.moveTo(w * 0.72, h * 0.58);
  c.lineTo(w * 0.9, h * 0.775);
  c.lineTo(w * 0.72, h * 0.97);
  c.fill();
}

function paintShield(c, w, h) {
  c.fillStyle = STONE;
  c.fillRect(-2, -2, w + 4, h + 4);
  c.beginPath();
  c.moveTo(w * 0.1, h * 0.08);
  c.lineTo(w * 0.9, h * 0.08);
  c.lineTo(w * 0.9, h * 0.5);
  c.quadraticCurveTo(w * 0.88, h * 0.82, w * 0.5, h * 0.96);
  c.quadraticCurveTo(w * 0.12, h * 0.82, w * 0.1, h * 0.5);
  c.closePath();
  c.save();
  c.fillStyle = '#efeadb';
  c.fill();
  c.clip();
  c.fillStyle = '#cf3038';
  c.fillRect(w * 0.41, 0, w * 0.18, h);
  c.fillRect(0, h * 0.34, w, h * 0.15);
  c.restore();
  c.lineWidth = w * 0.05;
  c.strokeStyle = INK;
  c.stroke();
  // Quarterly: a teapot, crossed swords, a pigeon's foot... and the teapot again, because it matters.
  const pot = (x, y, s) => {
    c.fillStyle = '#3c6bb0';
    c.beginPath();
    c.ellipse(x, y, s, s * 0.78, 0, 0, 7);
    c.fill();
    c.fillRect(x - s * 0.25, y - s * 1.1, s * 0.5, s * 0.4);
    c.lineWidth = s * 0.3;
    c.strokeStyle = '#3c6bb0';
    c.beginPath();
    c.arc(x - s * 1.05, y, s * 0.45, 1.2, 5);
    c.moveTo(x + s * 0.8, y + s * 0.2);
    c.lineTo(x + s * 1.5, y - s * 0.6);
    c.stroke();
  };
  pot(w * 0.27, h * 0.22, w * 0.07);
  pot(w * 0.7, h * 0.62, w * 0.07);
  c.strokeStyle = '#3c6bb0';
  c.lineWidth = w * 0.03;
  for (const [x, y] of [[0.72, 0.21], [0.27, 0.62]]) {
    c.beginPath();
    c.moveTo(w * (x - 0.09), h * (y + 0.08));
    c.lineTo(w * (x + 0.09), h * (y - 0.08));
    c.moveTo(w * (x + 0.09), h * (y + 0.08));
    c.lineTo(w * (x - 0.09), h * (y - 0.08));
    c.stroke();
  }
}

function paintManhole(c, w) {
  c.fillStyle = ROAD;
  c.fillRect(-2, -2, w + 4, w + 4);
  c.beginPath();
  c.arc(w / 2, w / 2, w * 0.46, 0, 7);
  c.fillStyle = '#656b83';
  c.fill();
  c.lineWidth = w * 0.05;
  c.strokeStyle = '#555b73';
  c.stroke();
  c.lineWidth = w * 0.035;
  for (let i = -2; i <= 2; i++) {
    c.beginPath();
    c.moveTo(w * (0.5 + i * 0.13), w * 0.2);
    c.lineTo(w * (0.5 + i * 0.13), w * 0.8);
    c.stroke();
  }
}

// ------------------------------------------------------------------------------------------------
// The deck

/** Road, kerbs and pavements between x0 and x1, exactly at y = 0. `rnd` adds wear and tear. */
function surface(b, x0, x1, rnd = null) {
  strip(b, x0, x1, -3.3, 3.3, 0, ROAD);
  for (const s of [-1, 1]) {
    const band = (z0, z1, y, color) => strip(b, x0, x1, Math.min(s * z0, s * z1), Math.max(s * z0, s * z1), y, color);
    band(3.3, 4.5, 0, PAVING);
    band(3.3, 3.5, 0.004, KERB);
    band(3.02, 3.1, 0.004, '#cda23a');
    band(3.18, 3.26, 0.004, '#cda23a');
    if (rnd) band(1.1, 1.55, 0.002, ROAD_WORN);
    for (let x = Math.ceil(x0 / 0.9) * 0.9; x < x1 - 0.1; x += 0.9) strip(b, x, x + 0.035, s > 0 ? 3.5 : -4.5, s > 0 ? 4.5 : -3.5, 0.004, '#9192a4');
  }
  // Decades of patching by three different water companies.
  for (let i = 0; rnd && i < 3; i++) {
    const x = x0 + 0.8 + rnd() * (x1 - x0 - 2.4);
    const z = (rnd() - 0.5) * 4.6;
    const w = 0.6 + rnd() * 1.1;
    const d = 0.4 + rnd() * 0.7;
    patch(b, [[x, z], [x + w, z + 0.06], [x + w - 0.05, z + d], [x + 0.04, z + d - 0.05]], 0.003, ROAD_PATCH);
  }
}

/** Cast-iron parapet along x from x0 to x1 at z = 4.6 (or -4.6), filling the collision box exactly. All but its foot can sink. */
function parapet(b, art, x0, x1, z, bays) {
  const mid = (x0 + x1) / 2;
  const len = x1 - x0;
  const step = len / bays;
  b.box(len, 0.16, 0.4, BLUE_LOW, { p: [mid, 0.08, z], bevel: 0.02 });
  sinking([b, b.hull, art], () => {
    b.box(len, 0.74, 0.18, BLUE_LOW, { p: [mid, 0.53, z], bevel: 0, ink: false });
    b.box(len + 0.04, 0.11, 0.44, WHITE, { p: [mid, 0.945, z], bevel: 0.03 });
    for (let i = 0; i <= bays; i++) {
      const end = i === 0 || i === bays;
      const x = x0 + step * i + (i === 0 ? 0.13 : i === bays ? -0.13 : 0);
      b.box(end ? 0.26 : 0.16, 0.8, 0.34, end ? BLUE : WHITE, { p: [x, 0.5, z], bevel: 0.02, to: end ? '#a9c8e8' : undefined });
    }
    for (let i = 0; i < bays; i++) {
      for (const s of [-1, 1]) art.add(step - 0.14, 0.74, paintPanel, { p: [x0 + step * (i + 0.5), 0.53, z + s * 0.094], r: [0, s > 0 ? 0 : Math.PI, 0], name: 'panel' });
    }
  });
}

/** One leaf of the bridge in its own frame: hinge at the origin, tip at x = 9. */
function leaf(b, art, rnd) {
  b.box(LEAF, 0.68, 9, BLUE_LOW, { p: [LEAF / 2, -0.35, 0], bevel: 0, to: BLUE });
  for (const s of [-1, 1]) b.box(LEAF, 0.12, 0.1, WHITE, { p: [LEAF / 2, -0.07, s * 4.5], bevel: 0.02 });
  surface(b, 0, LEAF, rnd);
  for (let i = 0; i < 4; i++) strip(b, 0.7 + i * 2.05, 1.95 + i * 2.05, -0.08, 0.08, 0.005, '#d5d7df');
  strip(b, 0, 0.22, -4.5, 4.5, 0.006, '#8c94aa');
  for (let z = -4.2; z < 4.4; z += 0.6) strip(b, 0.07, 0.15, z, z + 0.3, 0.009, '#5d6379');
  hazard(b, LEAF - 0.36, LEAF, -4.5, 4.5, 0.007);
  for (const s of [-1, 1]) hazard(b, RAIL_END, LEAF - 0.36, s > 0 ? 4.12 : -4.5, s > 0 ? 4.5 : -4.12, 0.007);
  // Steel teeth on the tip, which lock into the other leaf's.
  for (let i = 0; i < 9; i++) b.box(0.1, 0.4, 0.5, '#8f98ad', { p: [LEAF + 0.02, -0.3, -4 + i + (i % 2) * 0.06], bevel: 0.02 });
  for (const s of [-1, 1]) {
    parapet(b, art, 0.2, RAIL_END, s * 4.6, 6);
    sinking([b, b.hull], () => brokenEdge(b, s));
  }
  ironwork(b);
}

/** What is left of the railings on the open stretch. All of it hangs outside the deck. */
function brokenEdge(b, s) {
  const z = s * 4.66;
  b.pipe([[5.55, 0.93, z], [5.95, 0.86, z + s * 0.04], [6.25, 0.55, z + s * 0.16], [6.32, 0.2, z + s * 0.34]], 0.045, WHITE, { sides: 6, seg: 8 });
  b.pipe([[5.55, 0.12, z], [6.1, 0.08, z + s * 0.05], [6.5, -0.2, z + s * 0.12], [6.62, -0.6, z + s * 0.1]], 0.05, BLUE, { sides: 6, seg: 8 });
  for (const [x, h, lean, turn] of [[6.55, 0.42, 0.35, 0.3], [7.4, 0.26, 0.15, -0.35], [8.25, 0.55, 0.42, -0.2]]) {
    b.group([x, -0.12, z], [s * lean, 0, turn], () => {
      b.box(0.13, h, 0.13, BLUE, { p: [0, h / 2, 0], bevel: 0.02 });
      b.cyl(0.01, 0.075, 0.12, '#8fbbe6', { p: [0.02, h + 0.05, 0], seg: 4 });
    });
  }
  // Somebody always puts a cone on it.
  b.group([8.32, 0.42, z + s * 0.2], [s * 0.42, 0.4, -0.2], () => {
    b.cyl(0.035, 0.15, 0.44, '#ff7a2a', { p: [0, 0.22, 0], seg: 12 });
    b.cyl(0.077, 0.105, 0.1, '#f6f1e6', { p: [0, 0.25, 0], seg: 12, ink: false, s: [1.03, 1, 1.03] });
    b.box(0.36, 0.045, 0.36, '#e8641c', { bevel: 0.01 });
  });
  // One panel still dangles by a bolt.
  b.group([6.95, -0.75, z + s * 0.05], [0, 0, -1.15], () => {
    b.box(0.85, 0.6, 0.08, BLUE, { bevel: 0.01 });
    for (const x of [-0.26, 0, 0.26]) b.box(0.07, 0.48, 0.12, WHITE, { p: [x, 0, 0], bevel: 0.01 });
  });
}

/** Girders and ribs under a leaf. The outer pair are pierced, so the sky shows through when it lifts. */
function ironwork(b) {
  const depth = (x) => 0.72 + 1.55 * (1 - x / LEAF) ** 1.35;
  const girder = (z, thick, color, pierced) => {
    const pts = [[0, -0.6], [LEAF - 0.1, -0.6]];
    for (let i = 10; i >= 0; i--) pts.push([((LEAF - 0.1) * i) / 10, -depth(((LEAF - 0.1) * i) / 10)]);
    const holes = [];
    if (pierced) {
      for (let i = 0; i < 6; i++) {
        const x0 = 0.3 + i * 1.05;
        const x1 = x0 + 0.85;
        const y = (x) => -depth(x) + 0.2;
        if (depth(x1) < 1.05) break;
        holes.push([[x0, -0.82], [x0, y(x0)], [x1 - 0.12, -0.82]], [[x1, y(x1)], [x1, -0.88], [x0 + 0.12, y(x0 + 0.12)]]);
      }
    }
    b.slab(pts, thick, color, { p: [0, 0, z], holes });
  };
  for (const s of [-1, 1]) {
    girder(s * 4.2, 0.18, BLUE, true);
    girder(s * 1.5, 0.14, BLUE_LOW, false);
  }
  for (let i = 0; i < 6; i++) {
    const x = 0.7 + i * 1.5;
    b.box(0.14, depth(x) - 0.6, 8.3, BLUE_LOW, { p: [x, -0.6 - (depth(x) - 0.6) / 2, 0], bevel: 0 });
  }
}

// ------------------------------------------------------------------------------------------------
// Fixed parts at both ends of the road

/** The west end of the road (s = -1). The east end is the same thing turned half way round. */
function roadEnd(b, art, halos, s) {
  const place = ([x, y, z]) => [-s * x, y, -s * z];
  const from = art.pos.length;
  b.group(null, [0, s < 0 ? 0 : Math.PI, 0], () => {
    b.box(6.6, 0.98, 9, '#8a8796', { p: [-12.3, -0.5, 0], bevel: 0, to: '#a9a5ae' });
    surface(b, -GATE - 0.6, -HINGE);
    for (let i = 0; i < 2; i++) strip(b, -13.4 + i * 2.2, -12.2 + i * 2.2, -0.08, 0.08, 0.005, '#d5d7df');
    for (const q of [-1, 1]) {
      parapet(b, art, -GATE, -9.2, q * 4.6, 5);
      sinking([b, b.hull], () => {
        lampPost(b, LAMP_POST, q * 4.6);
        signalPost(b, -HINGE, q * 5.02);
      });
      halos.add(place([LAMP_POST, 3.18, q * 4.6]), 0.95, '#ffcf7a', { power: 0.85, end: 2 });
      halos.pool(place([LAMP_POST, 0.02, q * 4.38]), [2.7, 0, 0], [0, 0, s * q * 3], '#ffb95c', { power: 0.42, part: [-1, 1, 0, 1] });
    }
    sinking([b, b.hull], () => lifebuoy(b, -13.52, 4.43));
    b.box(4.6, 6.6, 8.2, '#4d5570', { p: [-11.9, -4.3, 0], bevel: 0, to: '#9d9aa8' });
    b.box(4.9, 0.5, 8.6, '#b4b0b8', { p: [-11.8, -1.25, 0], bevel: 0.05 });
  });
  const flat = [-Math.PI / 2, 0, Math.PI / 2];
  art.add(2.5, 0.95, paintLook, { p: [-12.55, 0.008, -1.62], r: flat, name: 'look', density: 90 });
  art.add(0.8, 0.8, paintManhole, { p: [-10.3, 0.008, 1.9], r: flat, name: 'manhole', density: 110 });
  moveSheet(art, from, place);
}

const LAMP_POST = -11.12;

function lampPost(b, x, z) {
  b.group([x, 0.98, z], null, () => {
    b.cyl(0.13, 0.2, 0.3, BLUE_LOW, { p: [0, 0.15, 0], seg: 8 });
    b.cyl(0.05, 0.085, 1.7, BLUE, { p: [0, 1.1, 0], seg: 8 });
    b.ball(0.1, GOLD, { p: [0, 1.2, 0], seg: 8 });
    b.box(0.66, 0.05, 0.05, BLUE, { p: [0, 1.82, 0], bevel: 0.01 });
    b.cyl(0.19, 0.11, 0.42, LAMP, { p: [0, 2.2, 0], seg: 6, glow: 1 });
    b.cyl(0.04, 0.27, 0.2, BLUE_LOW, { p: [0, 2.51, 0], seg: 6 });
    b.ball(0.055, GOLD, { p: [0, 2.66, 0], seg: 6 });
  });
}

function lifebuoy(b, x, z) {
  for (let i = 0; i < 8; i++) b.torus(0.27, 0.07, i % 2 ? '#e4404a' : WHITE, { arc: Math.PI / 4, seg: 3, tseg: 6, p: [x, 0.53, z], r: [0, 0, (i * Math.PI) / 4 + 0.4] });
}

/** A post with two red lamps and a brass bell under a little hood. The bell itself is a separate, moving part. */
function signalPost(b, x, z) {
  b.group([x, 0, z], null, () => {
    b.box(0.3, 0.7, 0.3, BLUE_LOW, { p: [0, -0.3, 0], bevel: 0.03 });
    b.cyl(0.055, 0.08, 2.9, WHITE, { p: [0, 1.4, 0], seg: 8 });
    for (let i = 0; i < 4; i++) b.cyl(0.074 - i * 0.004, 0.077 - i * 0.004, 0.28, '#cf3a3f', { p: [0, 0.42 + i * 0.62, 0], seg: 8, ink: false });
    b.box(1.05, 0.08, 0.08, BLUE, { p: [0, 2.72, 0], bevel: 0.015 });
    b.slab([[-0.62, 0], [0.62, 0], [0, 0.42]], 0.42, BLUE, { p: [0, 2.78, 0], to: '#a9c8e8' });
    b.ball(0.06, GOLD, { p: [0, 3.27, 0], seg: 6 });
    for (const s of [-1, 1]) {
      b.cyl(0.13, 0.13, 0.05, IRON, { p: [s * 0.46, 2.62, 0], seg: 10 });
      b.ball(0.105, '#8f2028', { p: [s * 0.46, 2.51, 0], seg: 10 });
    }
  });
}

// ------------------------------------------------------------------------------------------------
// The towers. Built facing +z with x across the road, then turned to face the fight.

const LIT = 0.42; // how much floodlight the stone holds, whichever way it faces

function tower(b, halos, place, end) {
  const lit = { to: STONE_UP, glow: LIT };
  // The wall with the arch, its front exactly where the simulation stops you.
  b.slab([[-5.2, -1], [5.2, -1], [5.2, 9.6], [-5.2, 9.6]], 1, STONE, { p: [0, 0, -0.5], holes: [archShape(3.35, 3.3, 6.5)], to: blend(STONE, STONE_UP, 0.45), glow: LIT });
  archStones(b);
  ashlar(b, [[3.95, 6.35, 0.8], [4.4, 5.75, 0.6], [3.55, 6.78, 0.7], [-4.25, 6.5, 0.7], [-3.85, 5.95, 0.6], [-4.45, 5.3, 0.55]], 0);
  passage(b, halos, place, end);

  // Lower stage: a band of shields and small windows over the arch.
  course(b, 7.15, 10.6, 1.35, 0.28);
  for (const x of [-3.9, -2.5, 2.5, 3.9]) lancet(b, x, 7.5, 0.72, 1.7, 0.04);
  course(b, 9.6, 11.2, 1.7, 0.5);

  // Upper stages.
  b.box(10.4, 13.4, 9.4, blend(STONE, STONE_UP, 0.4), { p: [0, 16.5, -5.4], bevel: 0, ...lit });
  for (const x of [-1.5, 0, 1.5]) lancet(b, x, 10.8, 1.15, 4.6 + (x ? 0 : 0.8), -0.66);
  for (const x of [-3.7, 3.7]) lancet(b, x, 11, 0.7, 3, -0.66);
  ashlar(b, [[2.6, 10.5, 0.7], [-2.75, 11.2, 0.7], [2.7, 13, 0.6], [-4.4, 14.8, 0.7], [-2.7, 15.6, 0.8], [2.9, 15.9, 0.7], [4.4, 14.4, 0.6]], -0.7);
  course(b, 17.2, 11, 1, 0.42, -0.7);
  for (const x of [-3, -1, 1, 3]) lancet(b, x, 18.2, 0.85, 3.2, -0.66);
  course(b, 22.9, 11.6, 10.6, 0.6, -5.4);
  for (let i = -4; i <= 4; i++) b.box(0.7, 0.7, 0.5, STONE_UP, { p: [i * 1.2, 23.8, -0.4], bevel: 0, glow: 0.3 });

  // A steep slate roof behind a gable with a rose window.
  b.cyl(0.9, 6.6, 9, SLATE, { seg: 4, flat: true, r: [0, Math.PI / 4, 0], s: [1.02, 1, 0.92], p: [0, 27.9, -5.4], to: shade(SLATE, 0.8) });
  b.slab([[-2.6, 0], [2.6, 0], [2.6, 1.2], [0, 6], [-2.6, 1.2]], 0.8, STONE_UP, { p: [0, 23.4, -0.7], glow: 0.3 });
  b.cyl(1, 1, 0.12, LAMP, { seg: 12, r: [Math.PI / 2, 0, 0], p: [0, 25.7, -0.28], glow: 1 });
  b.box(1.5, 0.5, 1.4, GOLD, { p: [0, 32.5, -5.4], bevel: 0.05 });
  b.cyl(0.03, 0.09, 2.6, GOLD, { p: [0, 33.9, -5.4], seg: 5 });
  for (const x of [-6.05, 6.05]) for (const z of [-1.3, -9.6]) turret(b, x, z);

  // Lanterns either side of the arch, and the light they throw on the wall.
  const along = (v) => place(v).map((k, i) => k - place([0, 0, 0])[i]);
  for (const x of [-4.55, 4.55]) {
    b.box(0.12, 0.12, 0.6, IRON, { p: [x, 3.95, 0.25], bevel: 0.02 });
    b.cyl(0.24, 0.15, 0.5, LAMP, { p: [x, 3.5, 0.5], seg: 6, glow: 1 });
    b.cyl(0.05, 0.32, 0.22, IRON, { p: [x, 3.86, 0.5], seg: 6 });
    halos.add(place([x, 3.5, 0.5]), 0.9, '#ffcf7a', { power: 0.8, pull: 0.3, end });
    halos.pool(place([x, 3.3, 0.04]), along([1.9, 0, 0]), along([0, 2.6, 0]), '#ffb95c', { power: 0.5, end });
  }
  walkway(b);
  pier(b);
}

const course = (b, y, w, d, h, z = -0.45) => b.box(w, h, d, STONE_HIGH, { p: [0, y, z], bevel: 0.05, glow: LIT * 0.8 });

function turret(b, x, z) {
  const octagon = { seg: 8, r: [0, Math.PI / 8, 0], flat: true };
  const front = z > -5;
  b.cyl(1.25, 1.32, 25, STONE, { ...octagon, p: [x, 11.5, z], to: STONE_UP, glow: LIT });
  for (const y of front ? [0.5, 7.15, 9.6, 17.2, 22.9] : [9.6, 17.2, 22.9]) b.cyl(1.5, 1.42, 0.5, STONE_HIGH, { ...octagon, p: [x, y, z], glow: LIT * 0.8 });
  b.cyl(1.55, 1.4, 1.1, STONE_UP, { ...octagon, p: [x, 24.3, z], glow: 0.3 });
  b.cyl(0.05, 1.5, 5, SLATE, { ...octagon, p: [x, 27.3, z], to: shade(SLATE, 0.8) });
  b.ball(0.2, GOLD, { p: [x, 29.9, z], seg: 6 });
  if (!front) return;
  for (const y of [3.1, 12, 14.6, 19.6]) {
    block(b, 0.42, 1.55, 0.08, STONE_HIGH, x, y - 0.1, z + 1.2, { glow: LIT });
    block(b, 0.2, 1.3, 0.1, LAMP, x, y, z + 1.24, { glow: 1 });
  }
  for (const [turn, ...list] of [[0, [0.2, 5.6, 0.5], [-0.2, 6.3, 0.45]], [1, [0, 1.9, 0.55], [0.15, 4.2, 0.5], [-0.15, 5.4, 0.5]], [-1, [0.1, 1.4, 0.5], [-0.12, 3.6, 0.55], [0.1, 6, 0.5]]]) {
    b.group([x, 0, z], [0, (turn * Math.PI) / 4, 0], () => ashlar(b, list, 1.215));
  }
}

/** A few blocks picked out of the wall, as an illustrator would hint at masonry. [x, y, width] on the plane z. */
function ashlar(b, list, z) {
  for (const [x, y, w] of list) {
    pane(b, w, 0.3, STONE_LOW, x + 0.025, y - 0.03, z + 0.012, { glow: LIT });
    pane(b, w - 0.03, 0.27, blend(STONE, STONE_HIGH, 0.45), x, y, z + 0.02, { glow: LIT });
  }
}

/** Big chunky stones round the arch and up its sides, alternately light and dark. */
function archStones(b) {
  const pts = archShape(3.62, 3.3, 6.85, 0, 7).slice(2);
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[i + 1];
    const a = Math.atan2(y1 - y0, x1 - x0);
    const l = Math.hypot(x1 - x0, y1 - y0);
    const key = i === 6 || i === 7;
    b.box(l + 0.05, key ? 0.75 : 0.6, 0.5, i % 2 ? STONE_HIGH : STONE_LOW, { p: [(x0 + x1) / 2, (y0 + y1) / 2, -0.07], r: [0, 0, a], bevel: 0.03, glow: LIT * 0.8 });
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const w = i % 2 ? 0.55 : 0.85;
      b.box(w, 0.64, 0.42, i % 2 ? STONE_LOW : STONE_HIGH, { p: [s * (3.33 + w / 2), 0.36 + i * 0.66, -0.04], bevel: 0.03, glow: LIT * 0.8 });
    }
  }
}

/** The way through under the tower: ribs, lanterns, and a portcullis nobody has lowered since 1974. */
function passage(b, halos, place, end) {
  for (const s of [-1, 1]) block(b, 0.5, 6.8, 9, '#6a5f78', s * 3.7, 0, -5.2, { to: '#4a4a70', glow: 0.25 });
  block(b, 7.8, 0.5, 9, '#434468', 0, 6.5, -5.2);
  block(b, 6.9, 0.04, 12.4, '#5f6680', 0, -0.05, -6.6);
  [-3, -5.8, -8.8].forEach((z, i) => {
    b.slab(archShape(3.5, 3.4, 6.7, 0, 5), 0.6, ['#a08d88', '#84788a', '#6f6c90'][i], { p: [0, 0, z], holes: [archShape(2.95, 3.2, 6, 0.01, 5)], glow: 0.3 });
  });
  for (const z of [-4.4, -7.3]) {
    b.cyl(0.02, 0.02, 1.1, IRON, { p: [1.9, 5.7, z], seg: 4, ink: false });
    b.cyl(0.2, 0.12, 0.4, LAMP, { p: [1.9, 5, z], seg: 6, glow: 1 });
    halos.add(place([1.9, 5, z]), 1.2, '#ffcf7a', { power: 0.6, end });
  }
  for (let i = -5; i <= 5; i++) {
    b.box(0.1, 2, 0.1, IRON, { p: [i * 0.56, 5.92, -0.62], bevel: 0 });
    b.cyl(0.075, 0.005, 0.24, IRON, { p: [i * 0.56, 4.8, -0.62], seg: 4 });
  }
  for (const y of [5.12, 5.68, 6.24]) b.box(6.4, 0.1, 0.07, '#3a4468', { p: [0, y, -0.55], bevel: 0 });
}

/** A pointed window with warm light behind it. */
function lancet(b, x, y, w, h, z) {
  b.slab(archShape(w / 2 + 0.16, h * 0.62, h + 0.2, -0.16, 3), 0.16, STONE_HIGH, { p: [x, y, z], glow: LIT * 0.8 });
  b.slab(archShape(w / 2, h * 0.62, h, 0, 3), 0.06, '#ffb34a', { p: [x, y, z + 0.09], to: '#ffe3a0', glow: 1, ink: false });
  b.box(0.07, h * 0.9, 0.08, IRON, { p: [x, y + h * 0.45, z + 0.12], bevel: 0, ink: false });
  b.box(w, 0.07, 0.08, IRON, { p: [x, y + h * 0.5, z + 0.12], bevel: 0, ink: false });
}

/** Half of the high walkways, reaching from this tower to the middle of the bridge. */
function walkway(b) {
  for (const x of [-3.6, 3.6]) {
    for (const y of [13.5, 16.1]) b.box(1.9, 0.4, 14.2, WHITE, { p: [x, y, 6.9], bevel: 0 });
    b.box(1.3, 2.2, 14.2, '#e0a850', { p: [x, 14.8, 6.9], bevel: 0, glow: 0.8, to: '#ffdc94', ink: false });
    for (let i = 0; i < 7; i++) {
      for (const s of [-1, 1]) {
        for (const d of [-1, 1]) b.box(0.1, 0.14, 2.9, BLUE, { p: [x + s * 0.72, 14.8, 1 + i * 2], r: [d * 0.83, 0, 0], bevel: 0, ink: false });
        b.box(0.14, 2.3, 0.16, BLUE_LOW, { p: [x + s * 0.72, 14.8, i * 2], bevel: 0, ink: false });
      }
    }
    for (let i = 0; i < 3; i++) b.pipe([[x, 13.3, i * 4.7 - 0.2], [x, 12.6, i * 4.7 + 2.35], [x, 13.3, i * 4.7 + 4.5]], 0.12, BLUE, { sides: 4, seg: 6, ink: false });
  }
}

/** The great granite foot of a tower, standing in the river. */
function pier(b) {
  const low = '#4d5570';
  const high = '#9d9aa8';
  b.box(13.6, 6.2, 12.6, low, { p: [0, -4.4, -6.3], bevel: 0, to: high });
  b.box(14.4, 0.6, 13.2, '#b4b0b8', { p: [0, -1.2, -6.4], bevel: 0.06 });
  for (const s of [-1, 1]) {
    b.cyl(6.2, 6.4, 6.2, low, { seg: 8, r: [0, Math.PI / 8, 0], s: [0.42, 1, 0.98], p: [s * 6.8, -4.4, -6.3], flat: true, to: high });
    b.cyl(6.6, 6.5, 0.6, '#b4b0b8', { seg: 8, r: [0, Math.PI / 8, 0], s: [0.44, 1, 0.98], p: [s * 6.8, -1.2, -6.3], flat: true });
  }
}

// ------------------------------------------------------------------------------------------------
// What blocks the arches

/** White wooden gates with red targets, as at a country level crossing. */
function gates(b, art) {
  const z = -0.16;
  for (const s of [-1, 1]) {
    for (const [y, h] of [[0.22, 0.13], [1.42, 0.15], [0.82, 0.09]]) b.box(3.2, h, 0.11, WHITE, { p: [s * 1.66, y, z], bevel: 0.015 });
    for (const x of [0.12, 1.1, 2.2, 3.2]) b.box(0.12, 1.42, 0.13, WHITE, { p: [s * x, 0.78, z], bevel: 0.015 });
    b.box(3.2, 0.09, 0.08, WHITE, { p: [s * 1.66, 0.8, z], r: [0, 0, s * 0.36], bevel: 0.01 });
    b.cyl(0.36, 0.36, 0.06, '#d8303a', { p: [s * 1.66, 0.84, z + 0.1], r: [Math.PI / 2, 0, 0], seg: 18 });
    b.box(0.3, 2, 0.3, WHITE, { p: [s * 3.32, 1, z], bevel: 0.03 });
    b.ball(0.14, '#d8303a', { p: [s * 3.32, 2.1, z], seg: 10 });
  }
  art.add(1.5, 0.42, paintClosed, { p: [0, 1.13, z + 0.13], name: 'closed', density: 150 });
  b.box(1.56, 0.48, 0.06, IRON, { p: [0, 1.13, z + 0.08], bevel: 0.01 });
}

function bus(b, art, halos, place, end) {
  const x = -0.35;
  const red = '#a5242b';
  b.box(2.56, 4.2, 6.4, shade(red, 0.75), { p: [x, 2.4, -4], bevel: 0.14, to: red });
  b.box(2.4, 0.5, 6, '#22212c', { p: [x, 0.3, -4], bevel: 0.05 });
  for (const s of [-1, 1]) {
    b.cyl(0.46, 0.46, 0.34, '#1c1b24', { p: [x + s * 1.06, 0.46, -1.6], r: [0, 0, Math.PI / 2], seg: 14 });
    block(b, 0.06, 0.8, 5.2, '#ffd98a', x + s * 1.28, 3.05, -4, { glow: 0.8 });
    b.box(0.1, 0.34, 0.2, '#22212c', { p: [x + s * 1.45, 2.75, -0.85], bevel: 0.03 });
    b.box(0.22, 0.05, 0.05, '#22212c', { p: [x + s * 1.33, 2.95, -0.85], bevel: 0 });
    halos.add(place([x + s * 0.78, 1.09, -0.7]), 0.55, '#fff0bd', { power: 0.45, end });
  }
  art.add(2.36, 4.02, paintBus, { p: [x, 2.42, -0.79], name: 'bus', density: 108, glow: 0.42 });
}

function iceCreamVan(b, art, halos, place, end) {
  const x = 0.15;
  b.box(2.16, 2.36, 4.8, '#c9b697', { p: [x, 1.56, -3.3], bevel: 0.16, to: '#efe0c2', glow: 0.2 });
  b.box(2.22, 0.75, 4.6, '#c2688a', { p: [x, 0.72, -3.3], bevel: 0.1, glow: 0.2 });
  for (const s of [-1, 1]) {
    b.cyl(0.36, 0.36, 0.26, '#1c1b24', { p: [x + s * 0.94, 0.36, -1.9], r: [0, 0, Math.PI / 2], seg: 14 });
    halos.add(place([x + s * 0.7, 0.98, -0.78]), 0.55, '#fff0bd', { power: 0.45, end });
  }
  art.add(1.98, 2.18, paintVan, { p: [x, 1.52, -0.89], name: 'van', density: 104, glow: 0.4 });
  b.box(2.1, 0.6, 0.12, '#d13f6f', { p: [x, 3.02, -1.12], bevel: 0.03, glow: 0.4 });
  art.add(2, 0.52, paintChoppy, { p: [x, 3.02, -1.055], name: 'choppy', density: 120, glow: 0.8 });
  // The cornet on the roof, with a flake the size of a fence post.
  b.group([x, 2.72, -2], [0.12, 0, -0.1], () => {
    b.cyl(0.42, 0.1, 1.05, '#c98c45', { p: [0, 0.52, 0], seg: 12, to: '#e8b368', glow: 0.35 });
    for (const y of [0.3, 0.6, 0.88]) b.torus(0.18 + y * 0.24, 0.025, '#a86c30', { p: [0, y, 0], r: [Math.PI / 2, 0, 0], seg: 12, tseg: 4, ink: false });
    b.lathe([[0.36, 1], [0.52, 1.1], [0.5, 1.25], [0.33, 1.32], [0.42, 1.42], [0.38, 1.55], [0.22, 1.62], [0.28, 1.7], [0.2, 1.83], [0.02, 1.98]], '#efdcc0', { seg: 14, to: '#fffaf0', glow: 0.4 });
    b.box(0.13, 0.95, 0.13, '#6b4330', { p: [0.24, 1.65, 0.02], r: [0, 0.4, -0.5], bevel: 0.02, glow: 0.2 });
  });
}

// ------------------------------------------------------------------------------------------------
// Overhead and beyond

/** Chains sweeping from each tower down to the banks, with the outer road hanging from them. */
function sideSpans(b, halos, s) {
  const x0 = 24;
  const x1 = 63;
  const curve = (v) => 17.5 + (5 - 17.5) * v - 22 * v * (1 - v) * 0.52;
  const P = (v, dy, z) => [s * (x0 + (x1 - x0) * v), curve(v) + dy, z];
  for (const z of [-4.7, 4.7]) {
    const n = 12;
    const upper = [];
    const lower = [];
    for (let i = 0; i <= n; i++) {
      const v = i / n;
      const deep = 0.5 + 2.4 * Math.sin(v * Math.PI);
      upper.push(P(v, deep / 2, z));
      lower.push(P(v, -deep / 2, z));
    }
    b.pipe(upper, 0.24, WHITE, { sides: 4, seg: 16 });
    b.pipe(lower, 0.24, BLUE, { sides: 4, seg: 16 });
    for (let i = 0; i < n; i++) {
      const [ax, ay] = i % 2 ? upper[i] : lower[i];
      const [bx, by] = i % 2 ? lower[i + 1] : upper[i + 1];
      b.box(Math.hypot(bx - ax, by - ay), 0.2, 0.12, BLUE, { p: [(ax + bx) / 2, (ay + by) / 2, z], r: [0, 0, Math.atan2(by - ay, bx - ax)], bevel: 0, ink: false });
      const foot = lower[i][1];
      if (i && foot > 0.4) b.box(0.13, foot, 0.13, WHITE, { p: [lower[i][0], foot / 2, z], bevel: 0, ink: false });
    }
  }
  const mid = s * ((26 + 64) / 2);
  b.box(38, 0.9, 9.4, BLUE_LOW, { p: [mid, -0.5, 0], bevel: 0, to: '#8d9ab8' });
  for (const z of [-4.6, 4.6]) {
    b.box(38, 0.9, 0.3, BLUE, { p: [mid, 0.4, z], bevel: 0, to: WHITE });
    for (let i = 0; i < 5; i++) {
      const x = s * (29.5 + i * 7.4);
      b.box(0.12, 2.4, 0.12, IRON, { p: [x, 1.9, z], bevel: 0, ink: false });
      b.ball(0.24, LAMP, { p: [x, 3.3, z], seg: 6, glow: 1, ink: false });
      halos.add([x, 3.3, z], 1.3, '#ffcf7a', { power: 0.6 });
    }
  }
}

/** The smaller tower where the chains come ashore. */
function abutment(b, s) {
  b.group([s * 66, 0, 0], null, () => {
    for (const z of [-5.6, 5.6]) {
      block(b, 5, 13, 3.6, STONE_LOW, 0, -4, z, { to: STONE });
      b.cyl(0.05, 3, 4.6, SLATE, { seg: 4, r: [0, Math.PI / 4, 0], p: [0, 11.2, z], flat: true, ink: false });
    }
    block(b, 4.4, 3, 9, STONE, 0, 5.6, 0);
    block(b, 9, 7.6, 20, '#8b8794', s * 3, -8, 0, { to: '#a7a1a8' });
  });
}

function farLondon(halos) {
  const b = new Batch();
  const rnd = seeded(11);
  const put = (x, z, y, fn, k = 1, turn = 0) => b.group([x, y, z], [0, inward(x, z) + turn, (rnd() - 0.5) * 0.03], fn, k);

  // Both banks: a stone wall, a string of lamps and a row of buildings.
  for (const s of [-1, 1]) {
    for (const q of [-1, 1]) {
      block(b, 3, 5, 112, '#5f647f', s * 60.5, -8, q * 66, { to: '#8b8da3' });
      block(b, 40, 0.4, 112, '#59617f', s * 81, -3.4, q * 66);
      for (let i = 0; i < 11; i++) {
        const z = q * (14 + i * 9.6);
        block(b, 0.2, 3, 0.2, '#30364f', s * 59.6, -3, z);
        b.ball(0.32, LAMP, { p: [s * 59.6, 0.3, z], seg: 6, glow: 1, ink: false });
        halos.add([s * 59.6, 0.3, z], 1.15, i % 4 === 3 ? '#ffe2a0' : '#ffbe55', { power: 0.7 });
      }
    }
  }
  const banks = [
    // side, z, kind, size
    [-1, 16, 'warehouse', { w: 14, h: 13, wall: '#96705a' }],
    [-1, 32, 'terrace', { w: 15, h: 10, wall: '#cbbfa6' }],
    [-1, 49, 'warehouse', { w: 15, h: 17, wall: '#8a6455' }],
    [-1, 66, 'flats', { w: 8, h: 24 }],
    [-1, 82, 'terrace', { w: 14, h: 9, wall: '#b5a894' }],
    [-1, -17, 'terrace', { w: 14, h: 11, wall: '#d0c4ab' }],
    [-1, -34, 'office', { w: 12, h: 20 }],
    [-1, -50, 'terrace', { w: 13, h: 12, wall: '#c4b69c' }],
    [-1, -67, 'office', { w: 10, h: 27, step: 4 }],
    [-1, -84, 'office', { w: 13, h: 19 }],
    [1, 16, 'warehouse', { w: 14, h: 15, wall: '#9b7a5c' }],
    [1, 33, 'warehouse', { w: 16, h: 12, wall: '#87604f' }],
    [1, 50, 'warehouse', { w: 13, h: 18, wall: '#a07f62' }],
    [1, 66, 'terrace', { w: 14, h: 10, wall: '#c2b49a' }],
    [1, 83, 'flats', { w: 9, h: 21, wall: '#9a8f92' }],
    [1, -17, 'warehouse', { w: 15, h: 12, wall: '#8d6a55' }],
    [1, -35, 'terrace', { w: 15, h: 9, wall: '#cdbf9f' }],
    [1, -52, 'warehouse', { w: 14, h: 16, wall: '#99735b' }],
    [1, -69, 'office', { w: 10, h: 22 }],
    [1, -86, 'terrace', { w: 14, h: 12, wall: '#bfb199' }],
  ];
  const kinds = { warehouse, terrace, flats, office };
  for (const [s, z, kind, o] of banks) b.group([s * (68 + rnd() * 3), -3.1, z], [0, -s * (Math.PI / 2 - 0.12 * Math.sign(z)), (rnd() - 0.5) * 0.03], () => kinds[kind](b, rnd, o));

  // Upstream, towards the City.
  put(-52, -112, -3.4, () => cathedral(b, 0.92));
  put(-14, -128, -3.4, () => topHeavy(b, 1.05));
  put(-31, -133, -3.4, () => office(b, rnd, { w: 10, h: 30, d: 9 }));
  put(3, -136, -3.4, () => acorn(b, 0.95));
  put(17, -132, -3.4, () => wedge(b, 0.88));
  put(30, -136, -3.4, () => office(b, rnd, { w: 9, h: 24, d: 9, step: 5 }));
  put(58, -112, -3.4, () => splinter(b, 0.72));
  put(-72, -104, -3.4, () => steeple(b, 0.9));
  put(76, -104, -3.4, () => flats(b, rnd, { w: 9, h: 22 }));
  // Downstream, towards the docks.
  put(6, 138, -3.4, () => pyramidTower(b, rnd, 0.95));
  put(-7, 140, -3.4, () => office(b, rnd, { w: 9, h: 27, d: 9 }));
  put(19, 136, -3.4, () => office(b, rnd, { w: 9, h: 25, d: 8, step: 3 }));
  put(-22, 134, -3.4, () => office(b, rnd, { w: 8, h: 18, d: 8 }));
  put(56, 112, -3.4, () => powerStation(b, 0.9), 1, 0.45);
  put(-58, 112, -3.4, () => steeple(b, 1));
  put(-74, 104, -3.4, () => office(b, rnd, { w: 10, h: 22, d: 9 }));
  halos.add([6 * 0.99, 34.6, 137], 1.5, '#ff4a3a', { channel: 1 });
  for (const [x, z, o] of [[-40, -128, { h: 33, jib: 17, turn: 0.5 }], [40, 130, { h: 30, jib: 18, turn: 2.6 }], [-38, 128, { h: 26, jib: 15, turn: -0.4 }]]) {
    const yaw = inward(x, z);
    b.group([x, -3.4, z], [0, yaw, 0], () => {
      for (const [lx, ly, lz] of crane(b, o)) {
        halos.add([x + Math.cos(yaw) * lx + Math.sin(yaw) * lz, ly - 3.4, z - Math.sin(yaw) * lx + Math.cos(yaw) * lz], 1.3, '#ff4a3a', { channel: 1 });
      }
    });
  }
  // The next bridges up and down the river close off the view of the water.
  for (const s of [-1, 1]) {
    b.group([0, WATER, s * 104], [0, s > 0 ? Math.PI : 0, 0], () => {
      for (const [x, y] of archBridge(b, { length: 124, spans: s > 0 ? 7 : 5, h: 5.4 })) halos.add([-s * x, WATER + y, s * 101.6], 1.1, '#ffc766', { power: 0.6 });
    });
  }
  // Filler, so that no gap between the landmarks shows a bare horizon.
  for (let i = 0; i < 46; i++) {
    const a = (i / 46) * Math.PI * 2 + rnd() * 0.06;
    const r = 150 + rnd() * 18;
    put(Math.sin(a) * r, Math.cos(a) * r, -4, () => office(b, rnd, { w: 11 + rnd() * 9, h: 9 + rnd() * 13, d: 8, lit: 0.3 }));
  }
  // Lighters moored for the night.
  for (const [x, z, turn] of [[-39, -46, 0.1], [-43, -41, 0.05], [41, 52, -0.08], [37, -60, 0.12], [-36, 63, 0]]) {
    b.group([x, WATER, z], [0, turn, 0], () => {
      block(b, 4.4, 1.5, 13, '#1d2238', 0, -0.2, 0, { to: '#343b58' });
      block(b, 3.4, 0.5, 10, '#4b4048', 0, 1.2, -0.6);
      block(b, 2, 1.3, 2, '#4a5070', 0, 1.3, 4.4);
      pane(b, 0.9, 0.5, LAMP, 0, 2, 5.42, { glow: 1 });
    });
  }
  return b;
}

/** Clouds with the sunset under them, a young moon and the first few stars. */
function sky(b) {
  const rnd = seeded(23);
  const clouds = [
    // direction, height above the horizon, width, thickness (degrees round and up; metres at 300 m)
    [262, 6.5, 120, 9], [238, 9.5, 84, 7], [284, 10.5, 96, 7], [250, 14, 60, 5], [214, 6.8, 70, 6], [190, 11, 88, 7],
    [165, 8.5, 60, 5], [140, 12.5, 96, 7], [112, 8, 74, 6], [82, 11.5, 104, 8], [52, 8.2, 66, 5], [28, 12.8, 90, 7], [2, 9.6, 72, 6], [334, 7.6, 84, 6], [308, 13.5, 70, 6],
    [95, 24, 120, 11], [215, 27, 130, 12], [330, 25, 110, 10],
  ];
  for (const [az, el, w, h] of clouds) {
    const west = Math.exp(-(((((az - 262 + 540) % 360) - 180) / 62) ** 2)) * Math.max(0.3, 1 - el / 30);
    const base = blend('#8c9fd6', '#5672be', Math.min(1, el / 24));
    onSky(b, az, el, 300, () => cardCloud(b, rnd, w, h, blend(base, '#c59dba', west * 0.8), blend(shade(base, 1.12), '#ffb48e', west)));
  }
  onSky(b, 228, 11.6, 305, () => {
    const pts = [];
    for (let i = 0; i <= 14; i++) pts.push([Math.sin((i / 14) * Math.PI) * 6.5, Math.cos((i / 14) * Math.PI) * 6.5]);
    for (let i = 14; i >= 0; i--) pts.push([Math.sin((i / 14) * Math.PI) * 3.4, Math.cos((i / 14) * Math.PI) * 6.5]);
    b.slab(pts, 0.1, '#fff3cf', { r: [0, 0, -0.5], glow: 2, ink: false });
  });
  stars(b, rnd, 46, 15);
  return b;
}

// ------------------------------------------------------------------------------------------------
// Boats

/** A Thames sailing barge: the reason the bridge has to open. Bow towards +z, waterline at y = 0. */
function barge(b) {
  const hull = '#2c2c3e';
  const shape = (k, y) => [[-7.6, 1.5 * k], [-6.8, 1.75 * k], [4.8, 1.8 * k], [7, 1.1 * k], [8.1, 0.12], [8.1, -0.12], [7, -1.1 * k], [4.8, -1.8 * k], [-6.8, -1.75 * k], [-7.6, -1.5 * k]].map(([p, q]) => [p, q, y]);
  const deckLine = shape(1, 1.5).map(([p, q]) => [q, p]);
  b.group([0, 0.55, 0], [-Math.PI / 2, 0, 0], () => {
    b.slab(deckLine.map(([p, q]) => [p, -q]), 1.7, hull);
    b.slab(deckLine.map(([p, q]) => [p * 1.03, -q * 1.01]), 0.16, '#e9e2cf', { p: [0, 0, 0.75] });
    b.slab(deckLine.map(([p, q]) => [p * 0.9, -q * 0.95]), 0.1, '#8d6f52', { p: [0, 0, 0.9], ink: false });
  });
  b.box(1.9, 0.6, 3.6, '#3f7a56', { p: [0, 1.75, 1.6], bevel: 0.04 });
  b.box(1.6, 0.9, 2.2, '#c9b48c', { p: [0, 1.9, -5.2], bevel: 0.05 });
  for (const s of [-1, 1]) block(b, 0.05, 0.4, 1.4, '#ffd27a', s * 0.82, 1.75, -5.2, { glow: 1 });
  // Mast and sails, brailed up tight so that they fit through the gap.
  b.cyl(0.1, 0.17, 13.4, '#c79a5b', { p: [0, 7.9, 2], seg: 8 });
  b.cyl(0.07, 0.05, 9.6, '#c79a5b', { p: [0, 6.2, -1.1], r: [-0.66, 0, 0], seg: 6 });
  b.capsule(0.32, 5.4, '#a5442f', { p: [0, 5.2, 1.7], seg: 8, s: [0.8, 1, 1], to: '#c65a3a' });
  b.capsule(0.26, 3.6, '#a5442f', { p: [0, 5.6, -0.9], r: [-0.66, 0, 0], seg: 8, s: [0.8, 1, 1], to: '#c65a3a' });
  for (const y of [3.4, 4.6, 5.8, 7]) b.cyl(0.34, 0.34, 0.1, '#e9e2cf', { p: [0, y, 1.7], seg: 8, s: [0.86, 1, 1.05], ink: false });
  b.slab([[0, 0], [-1.5, 0.22], [0, 0.55]], 0.03, '#e8363c', { p: [0, 14.1, 1.9], r: [0, -Math.PI / 2, 0] });
  b.ball(0.13, GOLD, { p: [0, 14.75, 2], seg: 6 });
  b.ball(0.16, LAMP, { p: [0, 9.6, 2.24], seg: 6, glow: 1 });
}

/** The river bus: a low white catamaran with everybody's phone lit up inside. */
function riverBus(b) {
  for (const s of [-1, 1]) b.box(1, 1, 15, '#e7eaf0', { p: [s * 1.7, 0.45, 0], bevel: 0.2 });
  b.box(4.6, 0.5, 14, '#2f4f86', { p: [0, 1.15, -0.3], bevel: 0.1 });
  b.box(4.3, 1.5, 10.5, '#e7eaf0', { p: [0, 2.1, -1], bevel: 0.25 });
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) block(b, 0.05, 0.7, 1, '#ffe1a0', s * 2.16, 1.85, -5 + i * 1.4, { glow: 1 });
  pane(b, 3.4, 0.7, '#ffe1a0', 0, 2.2, 4.28, { glow: 1 });
  b.box(2.6, 0.8, 2.6, '#d3473f', { p: [0, 3.2, 0.8], bevel: 0.12 });
  pane(b, 2.2, 0.45, '#30406a', 0, 3.3, 2.12);
  b.cyl(0.03, 0.05, 1.4, IRON, { p: [0, 4.2, 0.4], seg: 5 });
}

/** Where the barge is at time t: it slips through the gap while the bridge is up. Null between trips. */
function bargeAt(t, open, period) {
  const s = ((((t - open + period / 2) % period) + period) % period) - period / 2;
  return s * 2.5 + 0.0118 * s ** 3;
}

// ------------------------------------------------------------------------------------------------
// Red and white tape along the open edges, fluttering in the draught off the river

const TAPE = { from: 5.5, to: 8.9, n: 26, wide: 0.11 };

class Tape {
  constructor(kit) {
    const { n } = TAPE;
    this.runs = 4;
    const count = this.runs * n * 4;
    this.pos = new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage);
    const nor = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const red = new THREE.Color('#e23b40');
    const white = new THREE.Color('#f4f1e8');
    const idx = [];
    for (let r = 0; r < this.runs; r++) {
      for (let i = 0; i < n; i++) {
        const c = i % 2 ? white : red;
        const v = (r * n + i) * 4;
        for (let j = 0; j < 4; j++) {
          nor[(v + j) * 3 + 1] = 0.5;
          nor[(v + j) * 3 + 2] = r % 2 ? 0.86 : -0.86;
          col.set([c.r, c.g, c.b], (v + j) * 3);
        }
        idx.push(v, v + 1, v + 2, v, v + 2, v + 3);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', this.pos);
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('glow', new THREE.BufferAttribute(new Float32Array(count).fill(0.35), 1));
    g.setIndex(idx);
    this.mesh = letSink(kit, new THREE.Mesh(g, kit.toon({ side: THREE.DoubleSide })));
    this.mesh.frustumCulled = false;
  }

  /** Tapes are worked out in leaf space, then turned with the leaves by hand: four of them, one draw call. */
  update(angle, time) {
    const a = this.pos.array;
    const { n, from, to, wide } = TAPE;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    let k = 0;
    for (let r = 0; r < this.runs; r++) {
      const west = r < 2 ? 1 : -1;
      const side = r % 2 ? 1 : -1;
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < 4; j++) {
          const v = (i + (j === 1 || j === 2 ? 1 : 0)) / n;
          const free = Math.sin(v * Math.PI);
          const x = from + (to - from) * v;
          const wind = Math.sin(time * 5.2 + v * 13 + r * 2) * 0.07 + Math.sin(time * 3.1 + v * 5 + r) * 0.09;
          const y = 0.82 - 0.36 * v - 0.42 * free + wind * free + (j > 1 ? wide : 0);
          const z = side * (4.68 + (0.22 + wind * 1.4) * free + (j > 1 ? 0.05 : 0) * wind);
          const lx = x * cos - y * sin;
          a[k++] = west * (lx - HINGE);
          a[k++] = x * sin + y * cos;
          a[k++] = west * z;
        }
      }
    }
    this.pos.needsUpdate = true;
  }
}

// ------------------------------------------------------------------------------------------------

/** When the warning starts, how often, and for how long, read from the arena's own timetable. */
function warningTimes(map) {
  const cues = map.cues(0, 200);
  const at = (key) => cues.filter((c) => c.key === key).map((c) => c.t);
  const [first, second] = at('bridge-soon');
  const [up] = at('bridge-up');
  const [down] = at('bridge-down');
  let end = down;
  while (bridgeAngle(end) > 0 && end < down + 20) end += 0.05;
  return { first, period: second - first, length: end - first, open: (up + down + 2) / 2 };
}

/** Cuts the one painted sheet into several meshes, so that moving parts can share its texture. */
function sheetParts(kit, art, cuts) {
  const whole = art.mesh(kit);
  whole.material = sinkable(kit, whole.material);
  markSinking(whole.geometry, art);
  return cuts.map(([from, to]) => {
    const g = new THREE.BufferGeometry();
    for (const key of ['position', 'normal', 'uv', 'color', 'glow', 'sinks']) g.setAttribute(key, whole.geometry.attributes[key]);
    g.setIndex(art.idx.slice(from, to));
    const m = new THREE.Mesh(g, whole.material);
    m.receiveShadow = true;
    return m;
  });
}

export function build(kit, map) {
  const group = new THREE.Group();
  const halos = new Halos();
  halos.sunk = SUNK;
  const rnd = seeded(5);
  const art = new Sheet(1024, 220);
  const cuts = [];
  const painted = (fn) => {
    const from = art.idx.length;
    fn();
    cuts.push([from, art.idx.length]);
  };

  // Far away.
  const far = farLondon(halos);
  for (const s of [-1, 1]) abutment(far, s);
  const lamps = halos.list.slice();
  const farLight = { from: [-0.75, 0.5, 0.35], sun: '#c99a86', sky: '#8e9cd0', ground: '#4a4f7e' };
  const farHaze = { color: HAZE, near: 40, far: 175, most: 0.82, low: 0.25, floor: -7, top: 16 };
  const mirror = mirrorMap([far], lamps, WATER);
  group.add(skyDome(SKY), farMesh(sky(far), { light: farLight, haze: farHaze }));
  const water = river({
    y: WATER,
    mirror,
    colors: { deep: '#1b2c58', low: '#94a3d3', high: '#4562ae', city: '#35457a', haze: HAZE, foam: '#c4d2f0' },
    piers: [[20.4, 0, 6.6, 9.3, 2.2], [11.9, 0, 2.3, 4.1, 0]],
  });
  group.add(water);

  // The deck.
  const leafBatch = new Batch();
  painted(() => leaf(leafBatch, art, rnd));
  const still = new Batch();
  painted(() => {
    for (const s of [-1, 1]) roadEnd(still, art, halos, s);
  });
  for (const s of [-1, 1]) sideSpans(still, halos, s);

  // Towers, with whatever is parked in the arch.
  const ends = [-1, 1].map((s) => {
    const b = new Batch();
    const turn = (s < 0 ? 1 : -1) * (Math.PI / 2);
    const place = ([x, y, z]) => (s < 0 ? [-GATE + z, y, -x] : [GATE - z, y, x]);
    painted(() => {
      const from = art.pos.length;
      b.group([s * GATE, 0, 0], [0, turn, 0], () => {
        tower(b, halos, place, s);
        gates(b, art);
        (s < 0 ? bus : iceCreamVan)(b, art, halos, place, s);
        art.add(1.5, 1.7, paintShield, { p: [0, 8.35, 0.12], name: 'shield', density: 84, glow: LIT });
        art.add(0.78, 0.9, paintLiftSign, { p: [-6.05, 1.95, 0.02], name: 'lift', density: 165, glow: 0.3 });
        art.add(0.9, 0.78, paintNotice, { p: [6.05, 1.95, 0.02], name: 'notice', density: 180, glow: 0.3 });
      });
      moveSheet(art, from, place);
    });
    return b;
  });

  const [artLeaf, artStill, artW, artE] = sheetParts(kit, art, cuts);
  const leafMesh = letSink(kit, kit.mesh(leafBatch, { ink: 0.022 }), leafBatch);
  const leaves = [-1, 1].map((s) => {
    const g = new THREE.Group();
    const body = s < 0 ? leafMesh : leafMesh.clone();
    g.add(body, s < 0 ? artLeaf : artLeaf.clone());
    g.position.x = s * HINGE;
    group.add(g);
    return g;
  });
  const deck = letSink(kit, kit.mesh(still, { ink: 0.022, fixed: true }), still);
  group.add(deck, fixed(artStill));
  const sides = ends.map((b, i) => {
    const g = new THREE.Group();
    g.add(kit.mesh(b, { ink: 0.035, fixed: true, cast: false }), fixed(i ? artE : artW));
    group.add(g);
    return { group: g, n: [i ? 1 : -1, 0, 0], d: GATE };
  });

  // Bells and lamps for the lift. Halos on channels 2 and 3 flash in turn.
  const bell = new Batch();
  bell.lathe([[0.16, -0.36], [0.17, -0.33], [0.12, -0.26], [0.1, -0.12], [0.06, -0.05], [0.001, -0.04]], '#d99a2b', { seg: 12 });
  bell.ball(0.04, IRON, { p: [0, -0.37, 0], seg: 6 });
  const bells = letSink(kit, kit.instances(bell, 4, { ink: 0.014 }));
  const bellSpots = [];
  for (const s of [-1, 1]) {
    for (const q of [-1, 1]) {
      const p = [s * HINGE, 2.72, q * 5.02];
      bellSpots.push(p);
      halos.add([p[0] - 0.46, 2.51, p[2]], 0.85, '#ff2a2a', { channel: 2, power: 1.3, pull: 0.2, end: 2 });
      halos.add([p[0] + 0.46, 2.51, p[2]], 0.85, '#ff2a2a', { channel: 3, power: 1.3, pull: 0.2, end: 2 });
    }
  }
  group.add(bells);

  const bargeBatch = new Batch();
  barge(bargeBatch);
  const bargeMesh = kit.mesh(bargeBatch, { ink: 0.03, cast: false });
  const busBatch = new Batch();
  riverBus(busBatch);
  const riverBusMesh = kit.mesh(busBatch, { ink: 0.03, cast: false });
  group.add(bargeMesh, riverBusMesh);

  halos.cut.value = GATE;
  const tape = new Tape(kit);
  group.add(tape.mesh, halos.mesh());

  const times = warningTimes(map);
  const m = new THREE.Matrix4();
  const e = new THREE.Euler();
  const q = new THREE.Quaternion();
  const at = new THREE.Vector3();
  const one = new THREE.Vector3(1, 1, 1);

  function update(t, dt, view) {
    const time = view?.time ?? t;
    const angle = bridgeAngle(t);
    leaves[0].rotation.set(0, 0, angle);
    leaves[1].rotation.set(0, Math.PI, 0);
    leaves[1].rotateZ(angle);
    tape.update(angle, time);
    water.material.uniforms.time.value = time;

    const since = t < times.first ? Infinity : (t - times.first) % times.period;
    const ringing = since < times.length;
    const beat = Math.sin(t * Math.PI * 2 * 1.1) > 0;
    halos.level.value.set(1, time % 1.9 < 1.1 ? 1 : 0, ringing && beat ? 1 : 0, ringing && !beat ? 1 : 0);
    const swing = ringing ? 0.85 * Math.min(1, since * 1.5) * Math.min(1, (times.length - since) * 0.8) : 0.05;
    for (let i = 0; i < 4; i++) {
      const [x, y, z] = bellSpots[i];
      e.set(0, 0, swing * Math.sin(t * (ringing ? 7 : 1.3) + i));
      m.compose(at.set(x, y, z), q.setFromEuler(e), one);
      bells.setMatrixAt(i, m);
    }
    bells.instanceMatrix.needsUpdate = true;

    const z = bargeAt(t, times.open, times.period);
    sail(bargeMesh, 0, z, 0, time);
    const s = (time * 6) % 330;
    sail(riverBusMesh, 5.2, 165 - s, Math.PI, time + 3);
  }
  update(0, 0, null);

  return {
    group,
    light: {
      sun: { color: '#ffe6c8', power: 2.35, from: [-4.5, 10, 5.5] },
      sky: { top: '#a9bdf5', ground: '#6b5a78', power: 1.75 },
      fog: { color: HAZE, near: 16, far: 170 },
      background: '#8ea2d6',
    },
    update,
    sides,
  };
}

/** Puts a boat on the water, bobbing. It grows out of nothing far off, where nobody can see it happen. */
function sail(mesh, x, z, yaw, time) {
  mesh.position.set(x, WATER + 0.07 * Math.sin(time * 1.1), z);
  mesh.rotation.set(0.012 * Math.sin(time * 0.9), yaw, 0.02 * Math.sin(time * 0.7));
  const k = Math.min(1, Math.max(0.001, (150 - Math.abs(z)) / 25));
  mesh.scale.setScalar(k);
  mesh.visible = Math.abs(z) < 149;
}

/** Pictures added in a tower's own frame are moved to where the tower stands. */
function moveSheet(art, from, place) {
  for (let i = from; i < art.pos.length; i += 3) {
    const p = place([art.pos[i], art.pos[i + 1], art.pos[i + 2]]);
    const o = place([0, 0, 0]);
    const n = place([art.nor[i], art.nor[i + 1], art.nor[i + 2]]);
    for (let j = 0; j < 3; j++) {
      art.pos[i + j] = p[j];
      art.nor[i + j] = n[j] - o[j];
    }
  }
}
