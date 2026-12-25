// Everything with a picture or a word on it in the Underground station: adverts for things nobody should buy,
// enamel signs, the machine that eats your money and the faces at the train windows.
import { INK, blend, shade } from '../kit.js';
import { pill, shape, words } from './tube-tools.js';

const CREAM = '#f6ead0';
const NAVY = '#22304f';
const NARROW = { font: 'Archivo Narrow' };

const plain = (c, w, h, color) => {
  c.fillStyle = color;
  c.fillRect(0, 0, w, h);
};
const line = (c, color, width, pts) => {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.lineCap = c.lineJoin = 'round';
  c.beginPath();
  pts.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p)));
  c.stroke();
};
const path = (pts) => (c) => {
  pts.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p)));
  c.closePath();
};
/** Sunbeams from (x, y): the quickest way to make anything look like it is for sale. */
function rays(c, x, y, r, n, color) {
  c.fillStyle = color;
  for (let i = 0; i < n; i++) {
    const a = ((i * 2) / (n * 2)) * Math.PI * 2;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    c.lineTo(x + Math.cos(a + Math.PI / n) * r, y + Math.sin(a + Math.PI / n) * r);
    c.fill();
  }
}

// ------------------------------------------------------------------------------------------------
// Adverts. Landscape ones are 2.8 x 1.5 m, upright ones 1 x 1.5 m.

function glue(c, w, h) {
  plain(c, w, h, '#f0b429');
  rays(c, w * 0.2, h * 0.6, w, 12, '#f7c64a');
  // An arm in a pinstripe sleeve, freshly stuck back on.
  c.save();
  c.translate(w * 0.17, h * 0.99);
  c.rotate(0.1);
  shape(c, '#2c3a63', path([[-34, 10], [-30, -78], [30, -78], [36, 10]]), INK, 4);
  for (const x of [-18, -4, 10, 22]) line(c, '#5c6da0', 2, [[x, 8], [x * 0.9, -76]]);
  shape(c, '#fff7e6', (p) => pill(p, -34, -94, 68, 22, 5), INK, 4);
  shape(c, '#f3b98f', path([[-20, -92], [-22, -124], [-34, -150], [-30, -176], [14, -182], [24, -160], [20, -92]]), INK, 4);
  shape(c, '#f3b98f', (p) => pill(p, -10, -214, 20, 46, 10), INK, 4);
  for (const y of [-172, -158, -144]) line(c, INK, 3, [[-30, y], [-6, y + 2]]);
  c.setLineDash([7, 6]);
  line(c, '#c0332f', 4, [[-36, -40], [36, -44]]);
  c.setLineDash([]);
  shape(c, '#fffdf2', path([[-30, -40], [-22, -40], [-26, -20]]), INK, 2.5);
  shape(c, '#fffdf2', path([[14, -43], [26, -43], [20, -12]]), INK, 2.5);
  c.restore();
  // The pot.
  c.save();
  c.translate(w * 0.86, h * 0.62);
  shape(c, '#8c3a24', path([[-38, 66], [-44, -28], [-24, -48], [24, -48], [44, -28], [38, 66]]), INK, 4);
  shape(c, '#b9502f', path([[-34, 58], [-39, -24], [-28, -36], [-22, 58]]));
  shape(c, '#3d2f36', (p) => pill(p, -28, -66, 56, 20, 5), INK, 4);
  line(c, '#d9a066', 9, [[4, -66], [26, -128]]);
  shape(c, CREAM, (p) => pill(p, -39, -12, 78, 50, 4), INK, 3);
  words(c, 'GLUE', 0, 13, 66, 26, '#c0332f');
  c.restore();
  words(c, 'DR BODGER\u2019S', w * 0.52, h * 0.2, w * 0.4, h * 0.1, INK);
  words(c, 'LIMB GLUE', w * 0.53, h * 0.43, w * 0.46, h * 0.23, '#c0332f', { outline: '#fff7e6', line: 8, skew: -0.08 });
  words(c, 'GOOD AS NEW-ISH', w * 0.53, h * 0.68, w * 0.42, h * 0.1, INK);
  words(c, 'DO NOT APPLY TO LIPS', w * 0.53, h * 0.87, w * 0.34, h * 0.06, '#7a5210', NARROW);
}

function seaside(c, w, h) {
  const sky = c.createLinearGradient(0, 0, 0, h * 0.6);
  sky.addColorStop(0, '#6f8894');
  sky.addColorStop(1, '#b9c4bd');
  c.fillStyle = sky;
  c.fillRect(0, 0, w, h);
  shape(c, '#8c9ba0', path([[0, h * 0.18], [w * 0.2, h * 0.08], [w * 0.36, h * 0.2], [w * 0.62, h * 0.1], [w * 0.8, h * 0.22], [w, h * 0.12], [w, 0], [0, 0]]));
  plain(c, w, 0, '#000');
  c.fillStyle = '#4f7f86';
  c.fillRect(0, h * 0.55, w, h * 0.2);
  for (let i = 0; i < 9; i++) line(c, '#86adab', 3, [[w * (0.04 + i * 0.11), h * (0.59 + (i % 3) * 0.05)], [w * (0.09 + i * 0.11), h * (0.59 + (i % 3) * 0.05)]]);
  c.fillStyle = '#d9bd83';
  c.fillRect(0, h * 0.73, w, h * 0.27);
  // The pier, going nowhere.
  line(c, '#3d4a55', 6, [[w * 0.62, h * 0.47], [w, h * 0.47]]);
  for (let i = 0; i < 6; i++) line(c, '#3d4a55', 4, [[w * (0.64 + i * 0.066), h * 0.47], [w * (0.64 + i * 0.066), h * 0.62]]);
  shape(c, '#3d4a55', path([[w * 0.7, h * 0.46], [w * 0.7, h * 0.36], [w * 0.76, h * 0.29], [w * 0.82, h * 0.36], [w * 0.82, h * 0.46]]));
  // A gentleman enjoying himself.
  c.save();
  c.translate(w * 0.24, h * 0.86);
  line(c, INK, 6, [[-34, 12], [26, -46]]);
  line(c, INK, 6, [[34, 12], [-18, -38]]);
  shape(c, '#c0332f', path([[-24, -44], [-8, -50], [34, -2], [18, 6]]), INK, 3.5);
  shape(c, '#2c3a63', path([[-20, -48], [4, -56], [24, -18], [44, -14], [42, 0], [6, 2]]), INK, 3.5);
  shape(c, '#f3b98f', (p) => p.arc(-14, -64, 13, 0, 7), INK, 3.5);
  shape(c, INK, (p) => p.arc(-15, -69, 13, Math.PI, 0));
  line(c, INK, 5, [[-34, -68], [6, -70]]);
  line(c, INK, 4, [[10, -30], [16, -104]]);
  shape(c, '#22252f', (p) => {
    p.moveTo(-42, -96);
    p.quadraticCurveTo(16, -160, 72, -100);
    p.quadraticCurveTo(58, -108, 44, -99);
    p.quadraticCurveTo(30, -108, 16, -99);
    p.quadraticCurveTo(0, -108, -14, -97);
    p.quadraticCurveTo(-28, -106, -42, -96);
  }, INK, 3);
  c.restore();
  c.globalAlpha = 0.55;
  for (let i = 0; i < 46; i++) {
    const x = ((i * 97) % 110) / 100;
    const y = ((i * 53) % 100) / 100;
    line(c, '#e8f0ee', 2, [[x * w, y * h], [x * w - 9, y * h + 22]]);
  }
  c.globalAlpha = 1;
  words(c, 'GRIMLEY-ON-SEA', w * 0.63, h * 0.21, w * 0.66, h * 0.17, CREAM, { outline: NAVY, line: 9 });
  words(c, 'IT\u2019S BRACING. BRING BOTH COATS.', w * 0.66, h * 0.87, w * 0.6, h * 0.085, NAVY);
}

function gravy(c, w, h) {
  const g = c.createRadialGradient(w / 2, h * 0.5, 8, w / 2, h * 0.5, h * 0.62);
  g.addColorStop(0, '#7a4a23');
  g.addColorStop(1, '#1d1218');
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  // Eau de Sunday, in its own little boat.
  c.save();
  c.translate(w / 2, h * 0.56);
  shape(c, '#c98a35', (p) => {
    p.moveTo(-46, -26);
    p.quadraticCurveTo(-78, -84, -30, -98);
    p.quadraticCurveTo(-50, -70, -30, -30);
  });
  shape(c, '#f4ecd9', (p) => {
    p.moveTo(-60, -34);
    p.quadraticCurveTo(-34, -14, 10, -20);
    p.quadraticCurveTo(38, -24, 46, -30);
    p.quadraticCurveTo(46, 26, 4, 28);
    p.quadraticCurveTo(-36, 26, -60, -34);
  }, INK, 3.5);
  shape(c, '#8a4f1d', (p) => p.ellipse(-4, -24, 44, 7, 0.02, 0, 7), INK, 2.5);
  c.strokeStyle = INK;
  c.lineWidth = 11;
  c.beginPath();
  c.arc(46, -14, 16, -1.9, 1.7);
  c.stroke();
  c.strokeStyle = '#f4ecd9';
  c.lineWidth = 5;
  c.stroke();
  shape(c, '#f4ecd9', path([[-20, 28], [28, 28], [36, 38], [-28, 38]]), INK, 3);
  line(c, '#ffffff', 3, [[-36, -8], [-22, 10]]);
  c.restore();
  words(c, 'SUNDAY', w / 2, h * 0.13, w * 0.8, h * 0.11, '#f1cf86');
  words(c, 'BY ROAST', w / 2, h * 0.24, w * 0.5, h * 0.045, '#d9a95a', NARROW);
  words(c, 'EAU DE GRAVY', w / 2, h * 0.79, w * 0.84, h * 0.075, '#f4ecd9');
  words(c, 'FOR MEN WHO', w / 2, h * 0.88, w * 0.6, h * 0.04, '#d9a95a', NARROW);
  words(c, 'HAVE HAD SECONDS', w / 2, h * 0.94, w * 0.7, h * 0.04, '#d9a95a', NARROW);
}

function musical(c, w, h) {
  plain(c, w, h, '#1f3f74');
  rays(c, w / 2, h * 0.52, h, 9, '#284f8d');
  // Four pairs of wellingtons, one umbrella.
  for (let i = 0; i < 4; i++) {
    const x = w * (0.2 + i * 0.2);
    const up = i % 2 ? -1 : 1;
    line(c, '#f3b98f', 9, [[x, h * 0.55], [x + up * 7, h * 0.66]]);
    line(c, '#f3b98f', 9, [[x, h * 0.55], [x - up * 12, h * 0.62]]);
    shape(c, i % 2 ? '#e8b62c' : '#d23c3a', path([[x + up * 7 - 7, h * 0.65], [x + up * 7 + 7, h * 0.65], [x + up * 7 + 7, h * 0.72], [x + up * 7 + up * 14, h * 0.735], [x + up * 7 + up * 14, h * 0.75], [x + up * 7 - 7 * up, h * 0.75]]), INK, 2.5);
    shape(c, i % 2 ? '#e8b62c' : '#d23c3a', path([[x - up * 6, h * 0.6], [x - up * 14, h * 0.585], [x - up * 30, h * 0.63], [x - up * 40, h * 0.625], [x - up * 40, h * 0.65], [x - up * 20, h * 0.665]]), INK, 2.5);
  }
  shape(c, '#e2453f', (p) => {
    p.moveTo(w * 0.05, h * 0.56);
    p.quadraticCurveTo(w * 0.5, h * 0.22, w * 0.95, h * 0.56);
    for (let i = 5; i >= 0; i--) p.quadraticCurveTo(w * (0.05 + (i + 0.5) * 0.15), h * 0.51, w * (0.05 + i * 0.15), h * 0.56);
  }, INK, 3.5);
  shape(c, '#f6c23a', path([[w * 0.35, h * 0.55], [w * 0.5, h * 0.385], [w * 0.65, h * 0.55], [w * 0.5, h * 0.53]]));
  words(c, 'MOIST!', w / 2, h * 0.2, w * 0.9, h * 0.17, '#ffd84a', { outline: INK, line: 9, turn: -0.07 });
  words(c, 'THE MUSICAL', w / 2, h * 0.84, w * 0.86, h * 0.075, CREAM);
  words(c, '\u201cIT ENDED\u201d  \u2605\u2605', w / 2, h * 0.935, w * 0.7, h * 0.045, '#ffd84a', NARROW);
}

function tea(c, w, h) {
  plain(c, w, h, '#d8523f');
  shape(c, '#e4705a', (p) => p.arc(w / 2, h * 0.52, w * 0.46, 0, 7));
  for (const [x, k] of [[0.38, 1], [0.52, -1], [0.66, 1]]) {
    c.strokeStyle = CREAM;
    c.lineWidth = 6;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(w * x, h * 0.42);
    c.bezierCurveTo(w * (x + 0.08 * k), h * 0.38, w * (x - 0.08 * k), h * 0.34, w * x, h * 0.295);
    c.stroke();
  }
  // A cup with legs, because that is what tea does.
  line(c, INK, 10, [[w * 0.42, h * 0.66], [w * 0.36, h * 0.78]]);
  line(c, INK, 10, [[w * 0.56, h * 0.66], [w * 0.64, h * 0.75]]);
  shape(c, INK, path([[w * 0.38, h * 0.765], [w * 0.39, h * 0.8], [w * 0.22, h * 0.8], [w * 0.26, h * 0.775]]));
  shape(c, INK, path([[w * 0.6, h * 0.745], [w * 0.66, h * 0.735], [w * 0.8, h * 0.735], [w * 0.76, h * 0.765], [w * 0.64, h * 0.775]]));
  c.strokeStyle = INK;
  c.lineWidth = 15;
  c.beginPath();
  c.arc(w * 0.77, h * 0.535, w * 0.09, -1.7, 1.8);
  c.stroke();
  c.strokeStyle = CREAM;
  c.lineWidth = 7;
  c.stroke();
  shape(c, CREAM, (p) => {
    p.moveTo(w * 0.17, h * 0.45);
    p.lineTo(w * 0.79, h * 0.45);
    p.quadraticCurveTo(w * 0.78, h * 0.68, w * 0.48, h * 0.68);
    p.quadraticCurveTo(w * 0.18, h * 0.68, w * 0.17, h * 0.45);
  }, INK, 4);
  shape(c, '#a35a26', (p) => p.ellipse(w * 0.48, h * 0.452, w * 0.27, h * 0.022, 0, 0, 7), INK, 3);
  shape(c, INK, (p) => p.arc(w * 0.4, h * 0.545, 3.6, 0, 7));
  shape(c, INK, (p) => p.arc(w * 0.56, h * 0.545, 3.6, 0, 7));
  c.strokeStyle = INK;
  c.lineWidth = 3;
  c.beginPath();
  c.arc(w * 0.48, h * 0.57, 9, 0.3, 2.84);
  c.stroke();
  words(c, 'TEA', w / 2, h * 0.16, w * 0.8, h * 0.17, CREAM, { outline: INK, line: 8 });
  words(c, 'GROWS YOUR', w / 2, h * 0.865, w * 0.8, h * 0.055, CREAM);
  words(c, 'LEGS BACK', w / 2, h * 0.94, w * 0.8, h * 0.055, CREAM);
}

function lost(c, w, h) {
  plain(c, w, h, '#efe9da');
  c.fillStyle = '#ddd4c0';
  c.fillRect(0, h * 0.86, w, h * 0.14);
  words(c, 'LOST', w / 2, h * 0.115, w * 0.84, h * 0.13, '#c0332f');
  shape(c, '#bcd0d0', (p) => p.rect(w * 0.12, h * 0.21, w * 0.76, h * 0.34), INK, 4);
  c.save();
  c.translate(w * 0.5, h * 0.385);
  c.rotate(-0.5);
  shape(c, '#6d4a8e', path([[-52, -13], [-8, -15], [-8, 15], [-52, 13]]), INK, 3.5);
  shape(c, '#fff7e6', path([[-10, -17], [0, -17], [0, 17], [-10, 17]]), INK, 3);
  shape(c, '#f3b98f', path([[0, -11], [22, -10], [34, -20], [38, -14], [32, -5], [54, -7], [56, 0], [50, 8], [22, 12], [0, 11]]), INK, 3.5);
  shape(c, '#c0332f', (p) => p.ellipse(-52, 0, 5, 13, 0, 0, 7), INK, 3);
  c.restore();
  words(c, 'ONE ARM (LEFT)', w / 2, h * 0.625, w * 0.84, h * 0.06, INK);
  words(c, 'ANSWERS TO KEVIN', w / 2, h * 0.71, w * 0.8, h * 0.045, INK, NARROW);
  words(c, 'SENTIMENTAL VALUE', w / 2, h * 0.785, w * 0.8, h * 0.04, '#6b6470', NARROW);
  for (let i = 0; i < 8; i++) {
    if (i !== 3) line(c, '#8f8675', 2, [[(i * w) / 8, h * 0.87], [(i * w) / 8, h]]);
    if (i === 3 || i === 5) {
      c.fillStyle = '#4a4550';
      c.fillRect((i * w) / 8 + 1, h * 0.87, w / 8 - 2, h * 0.13);
    }
  }
}

function lawyers(c, w, h) {
  plain(c, w, h, '#f5cf3d');
  c.fillStyle = NAVY;
  c.fillRect(0, h * 0.74, w, h * 0.26);
  words(c, 'HAD AN ACCIDENT', w / 2, h * 0.075, w * 0.9, h * 0.06, NAVY);
  words(c, 'THAT WAS', w / 2, h * 0.155, w * 0.6, h * 0.05, NAVY);
  words(c, 'YOUR FAULT?', w / 2, h * 0.245, w * 0.9, h * 0.085, '#c0332f');
  // Somebody well wrapped up.
  c.save();
  c.translate(w * 0.5, h * 0.74);
  shape(c, '#2c3a63', path([[-40, 0], [-36, -48], [-14, -58], [14, -58], [36, -48], [40, 0]]), INK, 3.5);
  shape(c, '#ffffff', path([[-11, -58], [11, -58], [0, -28]]), INK, 2.5);
  line(c, '#c0332f', 7, [[0, -52], [0, -26]]);
  shape(c, '#f4f0e6', (p) => p.arc(0, -80, 26, 0, 7), INK, 3.5);
  for (const y of [-96, -86, -68, -60]) line(c, '#b9b2a4', 2, [[-22, y], [22, y + 5]]);
  shape(c, '#ffffff', (p) => p.arc(-9, -78, 6, 0, 7), INK, 2.5);
  shape(c, '#ffffff', (p) => p.arc(10, -78, 6, 0, 7), INK, 2.5);
  shape(c, INK, (p) => p.arc(-7, -77, 2.4, 0, 7));
  shape(c, INK, (p) => p.arc(8, -77, 2.4, 0, 7));
  shape(c, '#f4f0e6', path([[30, -44], [66, -78], [76, -66], [40, -24]]), INK, 3.5);
  shape(c, '#f3b98f', (p) => p.arc(74, -76, 8, 0, 7), INK, 3);
  c.restore();
  words(c, 'BODGIT & SCARPER', w / 2, h * 0.82, w * 0.9, h * 0.065, CREAM);
  words(c, 'NO WIN? NO SURPRISE.', w / 2, h * 0.925, w * 0.86, h * 0.05, '#f5cf3d', NARROW);
}

function cereal(c, w, h) {
  plain(c, w, h, '#2f9a8c');
  rays(c, w / 2, h * 0.55, h, 10, '#3bb0a0');
  // The commuter's mascot.
  c.save();
  c.translate(w * 0.48, h * 0.56);
  shape(c, '#7d8798', path([[26, 14], [66, 34], [62, 44], [18, 36]]), INK, 3.5);
  shape(c, '#98a3b5', (p) => p.ellipse(0, 12, 38, 32, 0.2, 0, 7), INK, 3.5);
  shape(c, '#6d7789', (p) => p.ellipse(12, 14, 24, 17, 0.35, 0, 7), INK, 2.5);
  shape(c, '#4f7f6d', (p) => p.ellipse(-22, -12, 15, 20, 0.3, 0, 7), INK, 3.5);
  shape(c, '#8a93a6', (p) => p.arc(-24, -38, 19, 0, 7), INK, 3.5);
  shape(c, '#e58a3c', path([[-40, -40], [-62, -32], [-40, -27]]), INK, 3);
  shape(c, '#ffffff', (p) => p.arc(-28, -42, 7, 0, 7), INK, 2.5);
  shape(c, INK, (p) => p.arc(-30, -41, 3, 0, 7));
  line(c, '#e58a3c', 5, [[-6, 42], [-8, 62]]);
  line(c, '#e58a3c', 5, [[12, 42], [14, 62]]);
  line(c, '#d5dbe4', 6, [[-34, 14], [-54, -8]]);
  shape(c, '#d5dbe4', (p) => p.ellipse(-60, -15, 11, 7, 0.8, 0, 7), INK, 2.5);
  c.restore();
  words(c, 'PIGEON-O\u2019S', w / 2, h * 0.15, w * 0.92, h * 0.12, '#ffd84a', { outline: INK, line: 7, turn: -0.05 });
  words(c, 'THE BREAKFAST OF SQUARES', w / 2, h * 0.27, w * 0.86, h * 0.04, CREAM, NARROW);
  shape(c, '#d8403c', (p) => {
    for (let i = 0; i < 24; i++) {
      const r = i % 2 ? 24 : 30;
      const a = (i / 24) * Math.PI * 2;
      p.lineTo(w * 0.8 + Math.cos(a) * r, h * 0.4 + Math.sin(a) * r);
    }
    p.closePath();
  }, INK, 2.5);
  words(c, 'NOW WITH', w * 0.8, h * 0.375, 40, 8, CREAM, NARROW);
  words(c, 'BITS', w * 0.8, h * 0.415, 40, 13, CREAM);
  words(c, 'PECK YOUR WAY', w / 2, h * 0.875, w * 0.86, h * 0.055, CREAM);
  words(c, 'TO A BETTER YOU', w / 2, h * 0.95, w * 0.86, h * 0.055, CREAM);
}

// ------------------------------------------------------------------------------------------------
// Signs and fittings

function name(c, w, h) {
  plain(c, w, h, '#7d1f2a');
  c.fillStyle = '#e8c878';
  c.fillRect(0, 0, w, 3);
  c.fillRect(0, h - 3, w, 3);
  words(c, 'CHARGING CROSS', w / 2, h / 2, w * 0.95, h * 0.52, '#fff4dc');
}

function wayOut(c, w, h) {
  plain(c, w, h, '#1c2a3f');
  words(c, 'WAY OUT', w * 0.42, h / 2, w * 0.66, h * 0.44, '#ffd84a');
  const x = w * 0.87;
  const m = h / 2;
  shape(c, '#ffd84a', path([[x - 20, m - 5], [x, m - 5], [x, m - 16], [x + 19, m], [x, m + 16], [x, m + 5], [x - 20, m + 5]]));
}

const notice = (lines, bg, ink) => (c, w, h) => {
  plain(c, w, h, bg);
  c.strokeStyle = ink;
  c.lineWidth = 3;
  c.strokeRect(5, 5, w - 10, h - 10);
  const step = (h - 18) / lines.length;
  lines.forEach((s, i) => words(c, s, w / 2, 9 + step * (i + 0.5), w - 24, step * 0.62, ink, { font: i ? 'Archivo Narrow' : 'Cabin' }));
};

/** The locked way out: a concertina gate across a passage that has seen better lamps. */
function gate(c, w, h) {
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#6b5134');
  g.addColorStop(0.55, '#3b2b2c');
  g.addColorStop(1, '#1c151d');
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 6; i++) {
    const y = h * (0.62 + i * 0.065);
    c.fillStyle = blend('#8a6b48', '#241a22', i / 6);
    c.fillRect(w * (0.26 - i * 0.035), y, w * (0.48 + i * 0.07), h * 0.022);
  }
  shape(c, '#ffe2a0', (p) => p.arc(w / 2, h * 0.17, 13, 0, 7));
  c.globalAlpha = 0.25;
  shape(c, '#ffd488', (p) => p.arc(w / 2, h * 0.17, 38, 0, 7));
  c.globalAlpha = 1;
  const bars = 8;
  for (let i = 0; i <= bars; i++) line(c, '#17121a', 5, [[(i * w) / bars, 0], [(i * w) / bars, h]]);
  for (let i = 0; i < bars; i++) {
    for (let k = 0; k < 5; k++) {
      const x = (i * w) / bars;
      const y = (k * h) / 5;
      line(c, '#8d8273', 3, [[x, y], [x + w / bars, y + h / 10], [x, y + h / 5]]);
      line(c, '#6d6459', 3, [[x + w / bars, y], [x, y + h / 10], [x + w / bars, y + h / 5]]);
    }
  }
  c.save();
  c.translate(w / 2, h * 0.52);
  c.rotate(-0.06);
  shape(c, CREAM, (p) => p.rect(-w * 0.34, -26, w * 0.68, 52), INK, 3);
  words(c, 'LIFT HAVING', 0, -11, w * 0.6, 13, '#c0332f');
  words(c, 'A SIT DOWN', 0, 11, w * 0.6, 13, '#c0332f');
  c.restore();
}

function machine(c, w, h) {
  plain(c, w, h, '#26574b');
  shape(c, '#e8c878', (p) => pill(p, 5, 5, w - 10, h * 0.13, 6), INK, 2.5);
  words(c, 'CHOCS AWAY', w / 2, 5 + h * 0.065, w * 0.8, h * 0.062, '#7d1f2a');
  shape(c, '#120e16', (p) => pill(p, 9, h * 0.17, w - 18, h * 0.42, 5), INK, 3);
  const packs = ['#d8403c', '#f0b429', '#3f7fc0', '#f6ead0', '#8c4a9a', '#48a56c'];
  for (let r = 0; r < 4; r++) {
    for (let i = 0; i < 5; i++) {
      if ((r === 1 && i === 3) || (r === 3 && i === 0)) continue; // sold out in 1974
      const x = 15 + i * ((w - 28) / 5);
      const y = h * (0.185 + r * 0.1);
      shape(c, packs[(r * 2 + i) % 6], (p) => p.rect(x, y, (w - 28) / 5 - 5, h * 0.075), INK, 2);
      c.fillStyle = 'rgba(255,255,255,0.45)';
      c.fillRect(x + 2, y + 3, (w - 28) / 5 - 9, 4);
    }
    c.fillStyle = '#6d6459';
    c.fillRect(11, h * (0.267 + r * 0.1), w - 22, 3);
  }
  c.globalAlpha = 0.16;
  shape(c, '#ffffff', path([[w * 0.2, h * 0.17], [w * 0.42, h * 0.17], [w * 0.24, h * 0.59], [w * 0.07, h * 0.59], [w * 0.07, h * 0.45]]));
  c.globalAlpha = 1;
  for (let i = 0; i < 4; i++) {
    shape(c, '#1b4238', (p) => pill(p, 10 + i * ((w - 20) / 4) + 2, h * 0.63, (w - 20) / 4 - 4, h * 0.13, 4), INK, 2.5);
    shape(c, '#e8c878', (p) => p.arc(10 + (i + 0.5) * ((w - 20) / 4), h * 0.695, 6, 0, 7), INK, 2.5);
  }
  shape(c, '#c9b48a', (p) => pill(p, w * 0.1, h * 0.8, w * 0.3, h * 0.09, 4), INK, 2.5);
  c.fillStyle = INK;
  c.fillRect(w * 0.16, h * 0.835, w * 0.18, 5);
  c.save();
  c.translate(w * 0.69, h * 0.86);
  c.rotate(0.07);
  shape(c, '#fffdf2', (p) => p.rect(-w * 0.24, -h * 0.05, w * 0.48, h * 0.1), INK, 2);
  words(c, 'BACK IN', 0, -h * 0.02, w * 0.42, h * 0.026, '#c0332f');
  words(c, '5 YEARS', 0, h * 0.021, w * 0.42, h * 0.026, '#c0332f');
  c.restore();
}

/** Four times of day on the Underground. */
function clock(c, w, h) {
  const r = w / 2;
  shape(c, '#fff8e4', (p) => p.arc(r, r, r - 1, 0, 7));
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    const k = i % 5 ? 0.9 : 0.84;
    line(c, INK, i % 5 ? 1.6 : 4.5, [[r + Math.sin(a) * r * 0.95, r - Math.cos(a) * r * 0.95], [r + Math.sin(a) * r * k, r - Math.cos(a) * r * k]]);
  }
  words(c, 'LATE', r, r * 0.38, r, r * 0.2, INK);
  words(c, 'LATER', r * 1.5, r, r * 0.52, r * 0.16, INK);
  words(c, 'LATER', r * 0.5, r, r * 0.52, r * 0.16, INK);
  words(c, 'WALK', r, r * 1.62, r, r * 0.2, '#c0332f');
}

/** One carriage side: doors, windows and the people who were promised a seat. 10.6 x 1.1 m. */
function windows(c, w, h) {
  plain(c, w, h, '#f1e6c9');
  const sill = h * 0.86;
  const glass = (x, y, gw, gh) => {
    shape(c, INK, (p) => pill(p, x - 4, y - 4, gw + 8, gh + 8, 9));
    const g = c.createLinearGradient(0, y, 0, y + gh);
    g.addColorStop(0, '#fff3c4');
    g.addColorStop(1, '#ffd070');
    shape(c, g, (p) => pill(p, x, y, gw, gh, 6));
  };
  const who = (kind, x, k = 1) => {
    c.save();
    c.translate(x, sill);
    c.scale(k, k);
    c.fillStyle = '#54384a';
    c.beginPath();
    c.ellipse(0, 2, 21, 30, 0, Math.PI, 0);
    c.fill();
    c.beginPath();
    c.arc(0, -41, 13, 0, 7);
    c.fill();
    c.fillRect(-5, -32, 10, 10);
    if (kind === 'bowler') {
      c.beginPath();
      c.arc(0, -47, 12.5, Math.PI, 0);
      c.fill();
      c.fillRect(-19, -48, 38, 4);
    } else if (kind === 'topper') {
      c.fillRect(-10, -72, 20, 26);
      c.fillRect(-18, -49, 36, 4);
    } else if (kind === 'knight') {
      c.fillRect(-13, -56, 26, 24);
      c.fillStyle = '#ffd98a';
      c.fillRect(-9, -45, 18, 3);
      c.fillStyle = '#54384a';
      c.beginPath();
      c.ellipse(4, -62, 5, 12, 0.7, 0, 7);
      c.fill();
    } else if (kind === 'bun') {
      c.beginPath();
      c.arc(3, -57, 7, 0, 7);
      c.fill();
    } else if (kind === 'paper') {
      shape(c, '#f6ead0', path([[-24, -36], [0, -31], [24, -36], [24, -8], [0, -3], [-24, -8]]), '#54384a', 2);
      line(c, '#54384a', 2, [[0, -31], [0, -3]]);
      for (const y of [-27, -21, -15]) line(c, '#9d8b86', 2, [[-19, y], [-5, y + 3]]);
    } else if (kind === 'phone') {
      line(c, '#54384a', 7, [[14, -10], [20, -28], [13, -36]]);
    }
    c.restore();
  };
  const crowd = [['bowler', 'paper'], ['bun', 'phone', 'topper'], ['knight', 'bowler'], ['phone', 'paper', 'bun']];
  let n = 0;
  // Each carriage: window, doors, two windows, doors, window.
  for (const [x0, kind] of [[0.02, 'w'], [0.185, 'd'], [0.345, 'w'], [0.515, 'w'], [0.685, 'd'], [0.845, 'w']]) {
    const x = x0 * w;
    const gw = w * 0.135;
    if (kind === 'd') {
      shape(c, '#c22f31', (p) => p.rect(x - 2, -4, gw + 4, h + 8), INK, 4);
      line(c, INK, 4, [[x + gw / 2, 0], [x + gw / 2, h]]);
      glass(x + 13, h * 0.2, gw / 2 - 26, h * 0.62);
      glass(x + gw / 2 + 13, h * 0.2, gw / 2 - 26, h * 0.62);
      continue;
    }
    glass(x, h * 0.18, gw, h * 0.68);
    c.save();
    c.beginPath();
    pill(c, x, h * 0.18, gw, h * 0.68, 6);
    c.clip();
    const people = crowd[n++];
    people.forEach((p, i) => who(p, x + (gw * (i + 0.5)) / people.length + (i % 2 ? 4 : -3), 0.92 + 0.1 * ((i + n) % 2)));
    c.restore();
  }
}

function blind(c, w, h) {
  plain(c, w, h, '#17131a');
  words(c, 'LONDON SIMULATOR', w / 2, h / 2, w * 0.92, h * 0.5, '#ffe28a');
}

/** name: [width, height, painter, pixels per metre]. Landscape adverts first: the sheet packs in rows. */
export const PICTURES = {
  glue: [2.8, 1.5, glue, 150],
  seaside: [2.8, 1.5, seaside, 150],
  gravy: [1, 1.5, gravy, 150],
  musical: [1, 1.5, musical, 150],
  tea: [1, 1.5, tea, 150],
  lost: [1, 1.5, lost, 150],
  lawyers: [1, 1.5, lawyers, 150],
  cereal: [1, 1.5, cereal, 150],
  windows: [10.6, 1.14, windows, 95],
  machine: [0.94, 1.7, machine, 150],
  gate: [1.7, 2.3, gate, 110],
  clock: [1, 1, clock, 170],
  name: [2.1, 0.34, name, 195],
  wayOut: [1.5, 0.36, wayOut, 180],
  blind: [1.5, 0.22, blind, 150],
  duel: [0.9, 0.56, notice(['NO DUELLING', 'ON THE ESCALATORS'], CREAM, '#a3262e'), 150],
  stop: [0.9, 0.56, notice(['TRAINS DO NOT', 'STOP HERE', 'NOR SHOULD YOU'], '#ffd23f', INK), 150],
  live: [0.9, 0.4, notice(['LIVE RAIL', 'DEAD SERIOUS'], '#a3262e', CREAM), 150],
  north: [2.4, 0.24, (c, w, h) => { plain(c, w, h, CREAM); words(c, 'PLATFORM 1  NORTHBOUND, ALLEGEDLY', w / 2, h / 2, w * 0.94, h * 0.5, INK); }, 130],
  south: [2.4, 0.24, (c, w, h) => { plain(c, w, h, CREAM); words(c, 'PLATFORM 2  SOUTHBOUND, EVENTUALLY', w / 2, h / 2, w * 0.94, h * 0.5, INK); }, 130],
};
