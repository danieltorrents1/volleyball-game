// What is on the walls of Camlock before a crew takes them: six old pictures by nobody in particular. 400 x 240 cm each.
import { seeded, shade } from '../kit.js';
import { NARROW, ROUND, TAU, age, disc, fade, line, oval, poly, rect, round, shape, words } from './town-homes-brush.js';
import { CREAM, body, drips, dust, fat, rays, rolled, spray } from './town-walls-paint.js';

const circle = (c, x, y, r) => () => c.arc(x, y, r, 0, TAU);
const egg = (c, x, y, rx, ry, turn = 0) => () => c.ellipse(x, y, rx, ry, turn, 0, TAU);
const NIGHT = '#17142e';

/** An open curve through points, thick, with a light edge under it. */
function limb(c, points, w, color, rim = 0) {
  const path = () => {
    c.moveTo(...points[0]);
    for (let i = 1; i + 2 < points.length; i += 3) c.bezierCurveTo(...points[i], ...points[i + 1], ...points[i + 2]);
  };
  if (rim) shape(c, null, path, w + rim * 2, CREAM);
  shape(c, null, path, w, shade(color, 0.72));
  c.save();
  c.translate(-w * 0.07, -w * 0.09);
  shape(c, null, path, w * 0.76, color);
  c.restore();
}

/** The Cage belongs to nobody yet. A head like everybody's, only that nobody is in it. */
function could(c, w, h) {
  rolled(c, w, h, ['#3a1f6a', '#241a52', '#17142e'], 4);
  c.save();
  c.globalCompositeOperation = 'source-atop';
  rays(c, 98, 122, 420, 16, 'rgba(255,190,60,0.13)', 0.1);
  spray(c, 98, 122, 170, 'rgba(255,190,60,0.5)', 'rgba(255,190,60,0)');
  c.restore();
  disc(c, 98, 124, 98, CREAM);
  disc(c, 98, 124, 93, '#ffb42c');
  c.save();
  c.beginPath();
  c.arc(98, 124, 93, 0, TAU);
  c.clip();
  rays(c, 98, 124, 93, 12, '#f79a1e', 0.2);
  c.restore();
  const head = () => { c.moveTo(22, 236); c.bezierCurveTo(24, 196, 52, 186, 74, 180); c.bezierCurveTo(28, 164, 26, 52, 98, 50); c.bezierCurveTo(170, 52, 168, 164, 122, 180); c.bezierCurveTo(146, 186, 172, 196, 174, 236); c.closePath(); };
  body(c, NIGHT, head, [98, 130, 90], { edge: 4.5, k: 0.5 });
  words(c, '?', 98, 116, 70, 82, '#ffd36a', { font: ROUND });
  fat(c, 'COULD BE', [184, 34, 206, 60], '#ffb42c', { side: '#120e26', seed: 3 });
  const run = fat(c, 'YOU', [184, 106, 206, 92], '#ff5a3c', { side: '#120e26', seed: 8, block: 9 });
  drips(c, run.map(([x, y], i) => [x, y + 2, 12 + i * 8, 1.6]), '#d8442c');
  dust(c, w, h, ['#ffb42c', CREAM, '#ff5a3c'], 130, 5);
}

/** Who really owns the market. */
function pigeon(c, w, h) {
  rolled(c, w, h, ['#ff9a3c', '#ff7a3a', '#e8503c'], 6);
  c.save();
  c.globalCompositeOperation = 'source-atop';
  rays(c, 120, 118, 440, 18, 'rgba(255,226,120,0.26)', 0.05);
  c.restore();
  // Tail and far wing first, then all of that chest.
  body(c, '#4a5878', () => { c.moveTo(150, 196); c.lineTo(222, 226); c.lineTo(214, 236); c.lineTo(132, 236); c.closePath(); }, [170, 214, 40], { edge: 4 });
  body(c, '#8d9ec2', () => { c.moveTo(40, 238); c.bezierCurveTo(14, 176, 44, 126, 84, 112); c.bezierCurveTo(148, 108, 188, 160, 186, 238); c.closePath(); }, [100, 176, 78], { edge: 4.5 });
  body(c, '#6d7ea6', () => { c.moveTo(122, 146); c.bezierCurveTo(166, 146, 196, 186, 200, 232); c.lineTo(132, 238); c.bezierCurveTo(112, 206, 108, 170, 122, 146); c.closePath(); }, [152, 190, 48]);
  for (const x of [0, 17]) shape(c, null, () => { c.moveTo(134 + x, 176 + x); c.quadraticCurveTo(156 + x, 186 + x * 0.6, 186 + x * 0.4, 214); }, 8, '#2f3a5a');
  body(c, '#2f9a80', () => { c.moveTo(56, 142); c.bezierCurveTo(52, 104, 62, 78, 84, 66); c.lineTo(122, 78); c.bezierCurveTo(128, 104, 130, 126, 134, 144); c.bezierCurveTo(110, 160, 78, 160, 56, 142); c.closePath(); }, [92, 114, 42]);
  spray(c, 112, 128, 34, 'rgba(170,80,200,0.85)', 'rgba(170,80,200,0)');
  body(c, '#7486ae', circle(c, 94, 58, 35), [94, 58, 35], { edge: 4.5 });
  shape(c, '#7486ae', () => { c.moveTo(62, 72); c.bezierCurveTo(60, 92, 122, 96, 127, 70); c.closePath(); });
  poly(c, [[62, 54], [30, 68], [34, 74], [64, 72]], '#3a3440');
  oval(c, 62, 54, 9, 6.5, '#f8f2e4', 0, NIGHT, 0.4);
  disc(c, 88, 52, 10.5, '#ff6a2c');
  disc(c, 88, 52, 5.4, '#17141f');
  disc(c, 86, 49.5, 1.9, '#ffffff');
  rect(c, 74, 40, 28, 7, '#5f709a'); // the look
  // Gold. Obviously.
  for (let i = 0; i < 15; i++) {
    const u = i / 14;
    const [x, y] = [52 + u * 86, 140 + Math.sin(u * Math.PI) * 40];
    oval(c, x, y, 7.4, 5.4, '#ffcf3c', 1.2, '#a86a12', Math.cos(u * Math.PI) * 0.9);
    oval(c, x - 1.4, y - 1.4, 2.6, 1.5, '#fff4c0');
  }
  body(c, '#ffcf3c', circle(c, 95, 194, 17), [95, 194, 17], { edge: 1.4, rim: '#a86a12' });
  words(c, 'BREAD', 95, 194, 27, 8, '#7a4a0c', { font: NARROW });
  const run = fat(c, 'COO.', [196, 58, 198, 112], '#2fd0c0', { side: '#2a1230', seed: 6, block: 11 });
  drips(c, run.slice(0, 3).map(([x, y], i) => [x, y + 4, 14 + i * 9, 2]), '#1fa898');
  words(c, 'your chips, please', 312, 206, 126, 12, '#2a1230', { font: ROUND, lean: 0.2 });
  dust(c, w, h, ['#2fd0c0', CREAM, '#2a1230'], 130, 11);
}

/** The bus to the bridge. */
function snail(c, w, h) {
  rolled(c, w, h, ['#5ad0d8', '#7adcc8', '#ffd98a'], 8);
  c.save();
  c.globalCompositeOperation = 'source-atop';
  for (const [x, y, r] of [[60, 46, 24], [88, 40, 30], [118, 50, 22], [318, 62, 20], [344, 54, 26], [368, 64, 18]]) disc(c, x, y, r, 'rgba(255,255,255,0.75)');
  rect(c, 0, 212, w, 40, '#4a4a5e');
  for (let i = 0; i < 8; i++) rect(c, 14 + i * 52, 224, 28, 5, CREAM);
  c.restore();
  // The foot of the snail, then what it carries, then its neck and those eyes.
  const foot = () => { c.moveTo(16, 214); c.bezierCurveTo(60, 190, 80, 186, 210, 186); c.bezierCurveTo(238, 186, 244, 150, 246, 124); c.bezierCurveTo(248, 98, 292, 96, 292, 128); c.bezierCurveTo(292, 176, 276, 214, 232, 214); c.closePath(); };
  body(c, '#e0a860', foot, [180, 180, 100], { edge: 4.5 });
  for (const [x, y] of [[254, 66], [288, 70]]) {
    limb(c, [[270, 112], [268, 96], [x + 6, 92], [x, y]], 9, '#e0a860', 3.4);
    disc(c, x, y, 17, CREAM);
    disc(c, x, y, 13.5, '#ffffff');
    disc(c, x + 3.4, y + 3, 6, '#17141f');
    shape(c, '#c88f4a', () => c.arc(x, y, 14, Math.PI * 1.02, TAU - 0.06)); // not even awake
  }
  shape(c, null, () => { c.moveTo(262, 144); c.quadraticCurveTo(276, 156, 288, 140); }, 4, '#7a4a20');
  const bus = () => c.roundRect(42, 62, 182, 128, 20);
  body(c, '#e02c30', bus, [120, 110, 100], { edge: 5 });
  rect(c, 42, 122, 182, 6, '#ffd98a');
  for (const y of [76, 134]) for (let i = 0; i < 5; i++) round(c, 54 + i * 33, y, 27, 32, 5, fade(c, 0, y, 0, y + 32, '#ffe9a8', '#ffc45a'), 2, '#8a1418');
  for (const [i, y] of [[1, 76], [3, 76], [0, 134], [4, 134]]) {
    disc(c, 67.5 + i * 33, y + 15, 7, ['#7a4a30', '#3a2620', '#c89068', '#5a3828'][i % 4]);
    round(c, 57 + i * 33, y + 22, 21, 10, 5, ['#2f6a86', '#3f8a6a', '#7a3a7a', '#2a2a3a'][i % 4]);
  }
  shape(c, null, () => { for (let i = 0; i < 60; i++) { const [a, r] = [i * 0.17, 4 + i * 0.82]; const p = [133 + Math.cos(a) * r, 126 + Math.sin(a) * r * 0.86]; if (i) c.lineTo(...p); else c.moveTo(...p); } }, 5, 'rgba(255,240,214,0.9)');
  round(c, 96, 66, 74, 9, 3, '#17141f');
  words(c, 'NOT IN SERVICE', 133, 70.5, 66, 5, '#ffb42c', { font: NARROW });
  fat(c, 'NO', [296, 88, 96, 48], '#ff5a8a', { side: '#2a1a4a', seed: 5 });
  const run = fat(c, 'RUSH', [276, 146, 118, 48], '#ff5a8a', { side: '#2a1a4a', seed: 9 });
  drips(c, run.slice(1, 3).map(([x, y], i) => [x, y, 9 + i * 7, 1.5]), '#d8406e');
  dust(c, w, h, ['#ff5a8a', CREAM, '#e02c30'], 120, 7);
}

/** One of the trolleys, in a few lines. */
function trolley(c, x, y, k, turn) {
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  c.scale(k, k);
  poly(c, [[-22, -16], [22, -20], [16, 10], [-16, 10]], 'rgba(255,255,255,0.16)', 2.6, '#f4f1e8');
  for (let i = 1; i < 6; i++) line(c, [[-22 + i * 7.3, -16 - i * 0.7], [-16 + i * 5.4, 10]], 1.3, '#f4f1e8');
  for (const v of [0.35, 0.7]) line(c, [[-22 + 6 * v, -16 + 26 * v], [22 - 6 * v, -20 + 30 * v]], 1.3, '#f4f1e8');
  line(c, [[22, -20], [32, -26]], 3, '#f4f1e8');
  line(c, [[28, -30], [36, -22]], 5, '#ff5a3c');
  line(c, [[-16, 10], [-12, 20], [18, 20]], 2.4, '#f4f1e8');
  for (const q of [-12, 15]) disc(c, q, 24, 4, '#17141f', 1.6, '#f4f1e8');
  c.restore();
}

/** It has had enough of finding them on its doorstep. */
function octopus(c, w, h) {
  rolled(c, w, h, ['#1f8a9a', '#156478', '#0f3a56'], 12);
  c.save();
  c.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 9; i++) poly(c, [[i * 52 - 20, 0], [i * 52 + 8, 0], [i * 60 - 60, 240], [i * 60 - 110, 240]], 'rgba(190,255,240,0.07)');
  const rnd = seeded(8);
  for (let i = 0; i < 24; i++) { const [x, y, r] = [rnd() * w, rnd() * h, 1.6 + rnd() * 4]; disc(c, x, y, r, 'rgba(210,255,246,0.12)', 0.9, 'rgba(210,255,246,0.6)'); }
  c.restore();
  const P = '#e0567a';
  limb(c, [[96, 150], [40, 150], [10, 196], [40, 222], [64, 236], [86, 214], [70, 204]], 21, P, 4);
  limb(c, [[150, 152], [210, 150], [230, 210], [196, 224], [176, 230], [166, 212], [180, 206]], 21, P, 4);
  limb(c, [[84, 128], [26, 128], [16, 84], [28, 62]], 19, P, 4);
  limb(c, [[162, 130], [216, 130], [222, 74], [200, 48]], 19, P, 4);
  trolley(c, 34, 42, 0.92, -0.35);
  trolley(c, 206, 34, 0.92, 0.3);
  limb(c, [[112, 158], [100, 190], [92, 214], [116, 234]], 22, P, 4);
  limb(c, [[136, 158], [146, 190], [150, 220], [132, 236]], 22, P, 4);
  body(c, P, () => { c.moveTo(74, 152); c.bezierCurveTo(56, 110, 60, 34, 123, 32); c.bezierCurveTo(186, 34, 190, 110, 172, 152); c.bezierCurveTo(150, 172, 98, 172, 74, 152); c.closePath(); }, [123, 96, 68], { edge: 4.5 });
  for (const [x, y, r] of [[92, 58, 6], [106, 47, 4], [152, 60, 5], [84, 78, 3.4]]) disc(c, x, y, r, 'rgba(255,214,190,0.55)');
  for (const s of [-1, 1]) {
    oval(c, 123 + s * 24, 112, 17, 19, CREAM);
    disc(c, 123 + s * 21, 116, 8, '#17141f');
    disc(c, 121 + s * 21, 112.5, 2.6, '#ffffff');
    poly(c, [[123 + s * 4, 104], [123 + s * 46, 86], [123 + s * 46, 96], [123 + s * 6, 111]], '#a8304e');
  }
  shape(c, null, () => { c.moveTo(108, 148); c.quadraticCurveTo(123, 137, 138, 148); }, 5, '#8a2440');
  for (const [i, [x, y]] of [[44, 214], [56, 224], [190, 214], [181, 220], [22, 92], [218, 92]].entries()) disc(c, x, y, 3.4, i % 2 ? '#ffc4b0' : '#ffd8c4');
  fat(c, 'PUT IT', [240, 48, 152, 54], '#ffd23c', { side: '#0a2036', seed: 4 });
  const run = fat(c, 'BACK', [240, 118, 152, 68], '#ffd23c', { side: '#0a2036', seed: 11, block: 8 });
  drips(c, run.map(([x, y], i) => [x, y, 10 + (i % 3) * 9, 1.5]), '#e0a81c');
  words(c, 'eight arms and still no time', 318, 218, 130, 8.5, CREAM, { font: ROUND, lean: 0.2 });
  dust(c, w, h, ['#ffd23c', CREAM, P], 120, 13);
}

/** Somebody dropped a packet of seeds on the ninth floor. */
function sunflowers(c, w, h) {
  rolled(c, w, h, ['#ff8a9a', '#ffb07a', '#ffe08a'], 15);
  c.save();
  c.globalCompositeOperation = 'source-atop';
  disc(c, 300, 92, 66, 'rgba(255,255,255,0.45)');
  for (const [x, y, k] of [[0, 178, 60], [44, 150, 50], [250, 176, 60], [330, 156, 70], [380, 186, 50]]) rect(c, x, y, k, 100, 'rgba(122,70,120,0.4)');
  c.restore();
  const block = (x, y, bw, color, floors, across) => {
    rect(c, x - 4, y - 4, bw + 8, 250 - y, CREAM);
    rect(c, x, y, bw, 246 - y, color);
    rect(c, x + bw * 0.72, y, bw * 0.28, 246 - y, 'rgba(30,14,50,0.25)');
    for (let i = 0; i < floors; i++) for (let j = 0; j < across; j++) round(c, x + 7 + j * ((bw - 8) / across), y + 12 + i * 24, (bw - 8) / across - 7, 14, 2, (i * 3 + j * 5) % 4 ? '#ffe6a0' : '#5a4a7a');
  };
  block(30, 104, 62, '#4a7ac0', 6, 3);
  block(104, 78, 58, '#7a5ac0', 7, 3);
  const flower = (x, y, r, from) => {
    limb(c, [from, [from[0], (from[1] + y) / 2 + 20], [x - 8, (from[1] + y) / 2 + 10], [x, y]], 7, '#3f9a4a', 2.6);
    const [mx, my] = [(from[0] + x) / 2, (from[1] + y) / 2 + 6];
    for (const s of [-1, 1]) body(c, '#4fb45a', egg(c, mx + s * 13, my + s * 3, 13, 6.4, s * 0.5), [mx, my, 14], { k: 0.7 });
    disc(c, x, y, r + 4, CREAM);
    for (let ring = 0; ring < 2; ring++) for (let i = 0; i < 14; i++) {
      const a = ((i + ring * 0.5) / 14) * TAU;
      oval(c, x + Math.cos(a) * r * (0.72 - ring * 0.12), y + Math.sin(a) * r * (0.72 - ring * 0.12), r * 0.34, r * 0.15, ring ? '#ffd23c' : '#ffa82c', 0, NIGHT, a);
    }
    body(c, '#6a3a1e', circle(c, x, y, r * 0.44), [x, y, r * 0.44]);
    for (const s of [-1, 1]) disc(c, x + s * r * 0.16, y - r * 0.06, r * 0.055, CREAM);
    shape(c, null, () => c.arc(x, y + r * 0.04, r * 0.2, 0.3, Math.PI - 0.3), r * 0.05, CREAM);
  };
  flower(62, 52, 38, [62, 106]);
  flower(134, 40, 33, [134, 80]);
  flower(22, 118, 22, [40, 170]);
  flower(180, 112, 27, [156, 168]);
  fat(c, 'GROW', [204, 60, 188, 68], '#2fa84a', { side: '#3a1246', seed: 7, block: 8 });
  const run = fat(c, 'UP', [222, 144, 150, 70], '#2fa84a', { side: '#3a1246', seed: 2, block: 8 });
  drips(c, run.map(([x, y], i) => [x, y, 8 + i * 6, 1.6]), '#238a3a');
  dust(c, w, h, ['#2fa84a', CREAM, '#ffd23c'], 120, 17);
}

/** It has been up all night. */
function asleep(c, w, h) {
  rolled(c, w, h, ['#141a44', '#232a6a', '#4a3a80'], 19);
  c.save();
  c.globalCompositeOperation = 'source-atop';
  const rnd = seeded(23);
  for (let i = 0; i < 60; i++) { const [x, y, r] = [rnd() * w, rnd() * 200, 0.7 + rnd() * rnd() * 2.6]; disc(c, x, y, r, i % 5 ? 'rgba(255,244,214,0.85)' : '#8fd0ff'); }
  spray(c, 130, 118, 170, 'rgba(255,222,140,0.4)', 'rgba(255,222,140,0)');
  c.restore();
  // The moon lies on its back, as it does when it is holding somebody.
  const moon = () => { c.arc(130, 98, 104, 0.12 * Math.PI, 0.88 * Math.PI); c.bezierCurveTo(60, 176, 200, 176, 130 + 104 * Math.cos(0.12 * Math.PI), 98 + 104 * Math.sin(0.12 * Math.PI)); c.closePath(); };
  body(c, '#ffdc84', moon, [120, 160, 92], { edge: 4.5, k: 0.8 });
  for (const [x, y, r] of [[88, 178, 8], [150, 186, 11], [184, 160, 6]]) disc(c, x, y, r, 'rgba(214,150,60,0.35)');
  const F = '#f07a2c';
  body(c, F, egg(c, 140, 122, 62, 38), [140, 118, 56], { edge: 4.5 });
  // Its tail comes all the way round, and the nose goes under it.
  limb(c, [[196, 128], [214, 164], [150, 176], [104, 156]], 33, F, 4);
  body(c, CREAM, egg(c, 97, 152, 18, 15, 0.5), [97, 152, 18], { k: 0.5 });
  body(c, F, egg(c, 92, 118, 34, 28, 0.35), [90, 112, 34], { edge: 4 });
  for (const [x, y, t] of [[78, 92, -0.35], [110, 92, 0.3]]) {
    c.save();
    c.translate(x, y);
    c.rotate(t);
    poly(c, [[-15, 8], [0, -27], [15, 8]], F, 3.4, CREAM);
    poly(c, [[-13, 9], [0, -21], [13, 9]], F);
    poly(c, [[-7, 5], [0, -12], [7, 5]], '#3a1c22');
    c.restore();
  }
  shape(c, CREAM, () => { c.moveTo(62, 122); c.bezierCurveTo(66, 150, 100, 152, 108, 132); c.bezierCurveTo(94, 128, 80, 120, 62, 122); c.closePath(); });
  disc(c, 66, 128, 5, '#1c1420');
  for (const [x, y] of [[80, 116], [104, 120]]) shape(c, null, () => c.arc(x, y, 7, 0.15, Math.PI - 0.15), 3.2, '#2a1420');
  for (const [i, [x, y, k]] of [[176, 70, 17], [196, 46, 23], [222, 18, 30]].entries()) words(c, 'z', x, y, 60, k, ['#8fd0ff', '#bfe4ff', CREAM][i], { font: ROUND, lean: 0.2 });
  const run = fat(c, 'SHHH', [234, 74, 158, 84], '#ffdc84', { side: '#0c0e2a', seed: 13, block: 9 });
  drips(c, run.slice(1).map(([x, y], i) => [x, y, 9 + i * 8, 1.7]), '#d8ac4a');
  words(c, 'some of us work nights', 314, 192, 128, 10, CREAM, { font: ROUND, lean: 0.2 });
  dust(c, w, h, ['#ffdc84', CREAM, '#8fd0ff'], 110, 19);
}

const ALL = { high: could, bridge: snail, market: pigeon, wharf: octopus, flats: sunflowers, row: asleep };
/** The old picture of this wall, a few winters old. */
export function old(key, c, w, h) {
  (ALL[key] || could)(c, w, h);
  age(c, w, h, 0.55, key.length + 3);
}
