// The dot-matrix train indicators. One small canvas feeds every board in the station; it is redrawn only when the
// words change, and flashing just slides the picture along.
import { THREE } from '../kit.js';
import { nextTrain, trainAt } from '../../../shared/maps.js';
import { canvasOf, geometryOf, textureOf } from './tube-tools.js';

// Five columns of seven dots per letter, lowest bit at the top.
const GLYPHS = Object.fromEntries(
  ` 0000000000|!00005f0000|'0000070000|,0050300000|-0808080808|.0060600000|03e5149453e|100427f4000|24261514946|32141454b31|41814127f10|52745454539|63c4a494930|70171090503|83649494936|9064949291e|?0201510906|A7e1111117e|B7f49494936|C3e41414122|D7f4141221c|E7f49494941|F7f09090901|G3e4149497a|H7f0808087f|I00417f4100|J2040413f01|K7f08142241|L7f40404040|M7f020c027f|N7f0408107f|O3e4141413e|P7f09090906|Q3e4151215e|R7f09192946|S4649494931|T01017f0101|U3f4040403f|V1f2040201f|W3f4038403f|X6314081463|Y0708700807|Z6151494543`
    .split('|')
    .map((s) => [s[0], [1, 3, 5, 7, 9].map((i) => parseInt(s.slice(i, i + 2), 16))]),
);

const DOTS = [160, 32]; // the size of a board, in lamps
const PITCH = 3.2; // pixels per lamp
const AMBER = '#e0ad4d';
const DARK = '#1a1516';

// Rows of the canvas: the timetable, then STAND BACK lit and STAND BACK reversed out.
const ROWS = 3;

/** Small print that changes with every train. At most 26 letters. */
const ASIDES = ['THIS TRAIN WILL NOT STOP', 'KEEP ALL LIMBS ATTACHED', 'MIND THE GAP. AND SWORDS.', 'A GOOD SERVICE, ALLEGEDLY', 'PLEASE BLEED ON THE RIGHT', 'NO REFUNDS ON ELBOWS'];

function lamps(c, row, text, x, y, size, color) {
  c.fillStyle = color;
  for (const ch of text) {
    (GLYPHS[ch] || GLYPHS[' ']).forEach((bits, i) => {
      for (let j = 0; j < 7; j++) {
        if (!(bits & (1 << j))) continue;
        for (let k = 0; k < size * size; k++) {
          c.fillRect((x + i * size + (k % size)) * PITCH + 0.2, row * 128 + (y + j * size + Math.floor(k / size)) * PITCH + 0.2, PITCH - 0.4, PITCH - 0.4);
        }
      }
    });
    x += 6 * size;
  }
}
const middle = (text, size) => Math.round((DOTS[0] - (text.length * 6 - 1) * size) / 2);

/** Seconds, as announced. */
export function wording(t) {
  const next = nextTrain(t);
  if (trainAt(t) || next.in < 3.6) return null; // null: stand back
  return `1 LONDON SIMULATOR ${String(Math.ceil(next.in)).padStart(2)} SEC`;
}

/** The picture on every board. `faces` is a list of [centre, right, height in metres]: `right` runs along the words. */
export class Boards {
  constructor(kit, faces) {
    this.canvas = canvasOf(512, 128 * ROWS);
    this.c = this.canvas.getContext('2d');
    this.c.fillStyle = DARK;
    this.c.fillRect(0, 0, 512, 128 * ROWS);
    this.c.fillStyle = '#362a21';
    for (let y = 0; y < DOTS[1]; y++) for (let x = 0; x < DOTS[0]; x++) this.c.fillRect(x * PITCH + 0.7, y * PITCH + 0.7, PITCH - 1.4, PITCH - 1.4);
    this.blank = canvasOf(512, 128);
    this.blank.getContext('2d').drawImage(this.canvas, 0, 0, 512, 128, 0, 0, 512, 128);
    this.c.drawImage(this.blank, 0, 128);
    lamps(this.c, 1, 'STAND BACK', middle('STAND BACK', 2), 9, 2, '#e7c874');
    this.c.fillStyle = AMBER;
    this.c.fillRect(0, 256, 512, DOTS[1] * PITCH);
    lamps(this.c, 2, 'STAND BACK', middle('STAND BACK', 2), 9, 2, DARK);
    this.map = textureOf(this.canvas);
    this.words = '';

    const lists = { pos: [], nor: [], uv: [], col: [], glow: [], idx: [] };
    const v = (DOTS[1] * PITCH) / this.canvas.height;
    for (const [p, right, high] of faces) {
      const wide = (high * DOTS[0]) / DOTS[1];
      const base = lists.pos.length / 3;
      for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        lists.pos.push(p[0] + (right[0] * x * wide) / 2, p[1] + (y * high) / 2, p[2] + (right[2] * x * wide) / 2);
        lists.nor.push(-right[2], 0, right[0]);
        lists.uv.push((x + 1) / 2, y > 0 ? 1 : 1 - v);
        lists.col.push(1, 1, 1);
        lists.glow.push(1);
      }
      lists.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
    this.mesh = new THREE.Mesh(geometryOf(lists), kit.surface({ map: this.map }));
    this.mesh.matrixAutoUpdate = false;
  }

  update(t, time) {
    const words = wording(t);
    if (!words) {
      this.map.offset.y = -(1 + (Math.floor(time * 4) % 2)) / ROWS;
      return;
    }
    this.map.offset.y = 0;
    if (words === this.words) return;
    this.words = words;
    this.c.drawImage(this.blank, 0, 0);
    lamps(this.c, 0, words, middle(words, 1), 5, 1, AMBER);
    const aside = ASIDES[Math.floor(t / 16) % ASIDES.length];
    lamps(this.c, 0, aside, middle(aside, 1), 19, 1, '#c3873f');
    this.map.needsUpdate = true;
  }
}
