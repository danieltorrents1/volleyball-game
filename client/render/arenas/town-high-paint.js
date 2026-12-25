// Camlock: every painted picture of the High Street, the railway and the ground, on one canvas that all of them share. It is
// painted once, when the town is built.
//
// The canvas is six sheets of 1024 pixels side by side, two across and three down, each with a subject of its own, and no
// picture lies across the edge of a sheet. The page draws with the whole canvas, so that a piece costs one draw call; Roblox,
// where a picture has at most 1024 pixels, gets each sheet as a picture of its own (`texture.userData.sheet` says how large
// they are, and the subjects see to it that a piece of the town needs one to three of them).
import { THREE } from '../kit.js';
import { Atlas } from './estate-flat.js';
import { defineArt } from './town-high-art.js';
import { defineInside } from './town-high-inside.js';
import { defineMotors } from './town-high-motors-art.js';
import { defineSigns } from './town-high-signs.js';
import { defineWalls } from './town-high-walls-art.js';

/** Tiles that come twice as large as well: from far away nobody counts the stones, and it takes a quarter of the triangles. */
export const WIDE = new Set(['cobble', 'slab']);

const SIDE = 1024;
const [ACROSS, DOWN] = [2, 3];
/** What lies on which sheet, by the beginning of its name. Whatever is not listed lies on the first one. */
const SUBJECTS = [
  [], // the street: ground, cars, number 24, whatever stands about
  ['sign-', 'record', 'coin', 'screen', 'silk', 'meat', 'stripes', 'label'], // over the doors, with the giants
  ['back-', 'pegs', 'boxes', 'flowers', 'trolleys', 'hygiene', 'arrow-'], // behind the open counters, and painted hands that point the way
  ['in-', 'w-', 'door-', 'open', 'shut'], // behind glass
  ['a-', 'camlock', 'coach', 'art-', 'tag-', 'ribs', 'hush', 'problem', 'p-'], // the railway and its arches
  ['st-', 'stairs', 'way', 'clock', 'cork', 'tolet', 'wall-'], // the station, and what is painted on bare brick
];

class Sheets {
  /** scale: 0.5 gives the same pictures with a quarter of the pixels. */
  constructor(scale) {
    this.sheets = SUBJECTS.map(() => new Atlas(SIDE, SIDE, scale));
    this.pictures = new Map();
    this.canvas = document.createElement('canvas');
    this.canvas.width = SIDE * ACROSS * scale;
    this.canvas.height = SIDE * DOWN * scale;
  }

  define(name, ...rest) {
    const at = SUBJECTS.findIndex((list) => list.some((k) => name.startsWith(k)));
    this.sheets[Math.max(0, at)].define(name, ...rest);
    return this;
  }

  paint() {
    const c = this.canvas.getContext('2d');
    this.sheets.forEach((sheet, i) => {
      const [x, y] = [i % ACROSS, Math.floor(i / ACROSS)];
      sheet.paint();
      c.drawImage(sheet.canvas, x * sheet.canvas.width, y * sheet.canvas.height);
      for (const [name, q] of sheet.pictures) {
        if (this.pictures.has(name)) continue; // every sheet has a white corner, one is enough
        this.pictures.set(name, { w: q.w, h: q.h, u0: (x + q.u0) / ACROSS, u1: (x + q.u1) / ACROSS, v0: (DOWN - 1 - y + q.v0) / DOWN, v1: (DOWN - 1 - y + q.v1) / DOWN });
      }
    });
    for (const name of WIDE) { const q = this.pictures.get(name); this.pictures.set(`${name} wide`, { ...q, w: q.w * 2, h: q.h * 2 }); }
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 4;
    this.texture.userData.sheet = this.canvas.width / ACROSS;
    return this;
  }
}

const made = new Map();
/** quality: 'low' gets them half as fine. */
export function pictures(quality) {
  const scale = quality === 'low' ? 0.5 : 1;
  if (!made.has(scale)) {
    const a = new Sheets(scale);
    defineArt(a);
    defineInside(a);
    defineMotors(a);
    defineSigns(a);
    defineWalls(a);
    made.set(scale, a.paint());
  }
  return made.get(scale);
}
