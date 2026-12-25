// Things that stand, hang or lie about in the pub. Small props are built once and stamped wherever they
// are needed; the rest are functions that draw straight into a Flat.
import { THREE } from '../kit.js';
import { Flat } from './pub-flat.js';
import { BEERS } from './pub-paint.js';

export const TONE = {
  wood: '#74341f', woodLight: '#a05a34', woodDark: '#472019', woodBlack: '#2b1614',
  green: '#215142', greenLight: '#32735b', greenDark: '#14342b',
  brass: '#a9701f', brassLight: '#ffdf8c',
  leather: '#7a2028', leatherLight: '#b03c40',
  cream: '#efe0bd', iron: '#2d2b35', opal: '#fff3cf', amber: '#ffae42',
};
const BRASS = { to: TONE.brassLight };

const make = (atlas, draw) => {
  const f = new Flat(atlas);
  draw(f);
  return f;
};

// ------------------------------------------------------------------------------------------------
// Bottles and glasses

const SHAPES = {
  wine: { r: 0.05, body: 0.2, neck: 0.02, top: 0.36 },
  spirit: { r: 0.062, body: 0.2, neck: 0.023, top: 0.31 },
  flask: { r: 0.08, body: 0.14, neck: 0.024, top: 0.27 },
  tall: { r: 0.044, body: 0.27, neck: 0.019, top: 0.42 },
};
const GLASS = ['#2f8a52', '#8a4f20', '#e2a235', '#a9d3c9', '#3c6cc0', '#b8323c', '#7a4c9c', '#d9682c'];

function bottle(f, { r, body, neck, top }, name) {
  f.lathe([[r * 0.95, 0], [r, body * 0.12], [r, body], [neck, body + (top - body) * 0.5], [neck, top]], '#ffffff', { seg: 8 });
  f.cyl(neck * 1.4, neck * 1.4, 0.05, '#e8b24a', { p: [0, top, 0], seg: 5, ink: false });
  f.paint(name, new THREE.CylinderGeometry(r * 1.04, r * 1.04, body * 0.5, 4, 1, true, -1, 2), { p: [0, body * 0.46, 0] });
  gleam(f, r, body * 0.84, body * 0.52);
}

/** The one white streak that says "glass" in any comic. */
const gleam = (f, r, h, y) => f.card(r * 0.2, h, '#fffdf6', { p: [-r * 0.74, y, r * 0.8], r: [0, -0.75, 0], glow: 0.7 });


function pint(f, full) {
  f.cyl(0.054, 0.042, 0.16, full ? '#b9661a' : '#9fb9b6', { p: [0, 0.08, 0], seg: 8, to: full ? '#f7bd4e' : '#e6f1ec' });
  if (full) f.cyl(0.05, 0.057, 0.036, '#fff7e4', { p: [0, 0.172, 0], seg: 8 });
  gleam(f, 0.049, 0.11, 0.085);
}

/** A spirit bottle upside down in its measure, as in every British pub. */
function optic(f, shape, name) {
  f.group([0, shape.top + 0.05, 0], null, () => {
    f.lathe([[shape.neck, 0], [shape.neck, 0.08], [shape.r, 0.17], [shape.r, 0.36], [shape.r * 0.9, 0.38]], '#ffffff', { seg: 8, p: [0, -shape.top, 0] });
    f.paint(name, new THREE.CylinderGeometry(shape.r * 1.04, shape.r * 1.04, 0.11, 4, 1, true, -1, 2), { p: [0, 0.265 - shape.top, 0] });
    gleam(f, shape.r, 0.17, 0.26 - shape.top);
  });
  f.cyl(0.03, 0.024, 0.07, TONE.brass, { p: [0, 0.02, 0], seg: 6, ...BRASS });
  f.panel(0.05, 0.014, 0.05, '#c9ced6', { p: [0, -0.02, 0.02], bevel: 0, ink: false });
}

/** A turned handle, a swan neck and the badge of an invented beer. */
function pump(f, beer) {
  f.box(0.13, 0.3, 0.12, TONE.wood, { p: [0, 0.05, 0], to: TONE.woodLight });
  f.box(0.145, 0.03, 0.135, TONE.brass, { p: [0, 0.2, 0], ...BRASS });
  f.pipe([[0, 0.1, 0.05], [0, 0.17, 0.13], [0, 0.13, 0.2], [0, 0.03, 0.2]], 0.014, TONE.brass, { sides: 6, seg: 9, ...BRASS });
  f.lathe([[0.016, 0], [0.02, 0.05], [0.036, 0.13], [0.036, 0.19], [0.022, 0.25], [0.03, 0.285], [0.026, 0.33], [0, 0.35]], beer.hex, { p: [0, 0.25, -0.01], seg: 9, to: beer.trim });
  f.cyl(0.024, 0.026, 0.04, TONE.brass, { p: [0, 0.235, -0.01], seg: 8, ink: false, ...BRASS });
  f.box(0.21, 0.26, 0.022, beer.trim, { p: [0, 0.16, 0.075], r: [-0.08, 0, 0] });
  f.picture(`clip-${beer.key}`, { p: [0, 0.161, 0.088], r: [-0.08, 0, 0], glow: 0.35 });
}

// ------------------------------------------------------------------------------------------------
// Lamps

/** Opal globe on a brass stem. The origin is its lowest point; `drop` reaches up to the ceiling. */
function pendant(f, drop) {
  f.lathe([[0, 0], [0.1, 0.015], [0.19, 0.09], [0.215, 0.17], [0.16, 0.27], [0.085, 0.32]], TONE.opal, { seg: 20, to: TONE.amber, glow: 1 });
  f.lathe([[0.125, 0.3], [0.125, 0.325], [0.1, 0.36], [0.035, 0.4], [0.03, 0.46]], TONE.brass, { seg: 14, ...BRASS });
  f.cyl(0.012, 0.012, drop - 0.46, TONE.brass, { p: [0, (drop + 0.46) / 2, 0], seg: 5 });
  f.cyl(0.05, 0.09, 0.05, TONE.brass, { p: [0, drop - 0.03, 0], seg: 10, ink: false, ...BRASS });
}

function enamel(f, drop) {
  f.lathe([[0.235, 0], [0.225, 0.03], [0.09, 0.15], [0.055, 0.17], [0.05, 0.24], [0, 0.25]], TONE.green, { seg: 18, to: TONE.greenLight });
  f.lathe([[0.226, 0.012], [0.244, -0.008], [0.24, 0.014]], TONE.brass, { seg: 18, ink: false, ...BRASS });
  f.disc(0.226, '#ffe3a0', { p: [0, 0.012, 0], r: [Math.PI, 0, 0], seg: 18, glow: 1 });
  f.ball(0.075, '#fffbe8', { p: [0, 0.01, 0], seg: 8, glow: 1, ink: false });
  f.cyl(0.01, 0.01, drop - 0.25, TONE.iron, { p: [0, (drop + 0.25) / 2, 0], seg: 5 });
}

/** Wall lamp: brass rose, curled arm, tulip shade. The wall is z = 0. */
function sconce(f) {
  f.lathe([[0.075, 0], [0.07, 0.02], [0.02, 0.045], [0, 0.05]], TONE.brass, { r: [Math.PI / 2, 0, 0], p: [0, -0.1, 0], seg: 10, ...BRASS });
  f.pipe([[0, -0.1, 0.03], [0, -0.17, 0.1], [0, -0.12, 0.18], [0, -0.03, 0.18]], 0.014, TONE.brass, { sides: 6, seg: 10, ...BRASS });
  f.cyl(0.05, 0.025, 0.04, TONE.brass, { p: [0, -0.01, 0.18], seg: 9, ...BRASS });
  f.lathe([[0.04, 0], [0.095, 0.06], [0.11, 0.13], [0.085, 0.2], [0.1, 0.23]], TONE.opal, { p: [0, 0.01, 0.18], seg: 10, to: TONE.amber, glow: 1 });
}

/** All the small props, ready to stamp. */
export function makeProps(atlas) {
  const labels = ['label-gin', 'label-rum', 'label-arm', 'label-xxx'];
  const kinds = Object.keys(SHAPES);
  return {
    bottles: kinds.map((k, i) => make(atlas, (f) => bottle(f, SHAPES[k], labels[i]))),
    optics: [0, 1].map((i) => make(atlas, (f) => optic(f, i ? SHAPES.wine : SHAPES.spirit, labels[i * 2]))),
    pint: make(atlas, (f) => pint(f, true)),
    empty: make(atlas, (f) => pint(f, false)),
    pumps: BEERS.map((b) => make(atlas, (f) => pump(f, b))),
    sconce: make(atlas, sconce),
    pendant: (drop) => make(atlas, (f) => pendant(f, drop)),
    enamel: (drop) => make(atlas, (f) => enamel(f, drop)),
    glass: (i) => GLASS[((i % GLASS.length) + GLASS.length) % GLASS.length],
  };
}

// ------------------------------------------------------------------------------------------------
// Furniture

/** Oak staves in two tones between iron hoops, standing on y = 0. `r` at the ends, `belly` in the middle. */
export function barrel(f, r, belly, h, staves = 14) {
  const at = (y) => r + (belly - r) * (1 - (2 * y - 1) ** 2);
  const rows = [0, 0.25, 0.5, 0.75, 1];
  for (const odd of [0, 1]) {
    const pos = [];
    const nor = [];
    const idx = [];
    for (let i = odd; i < staves; i += 2) {
      const k = pos.length / 3;
      for (const y of rows) {
        for (const a of [(i / staves) * Math.PI * 2, ((i + 1) / staves) * Math.PI * 2]) {
          pos.push(Math.sin(a) * at(y), y * h, Math.cos(a) * at(y));
          nor.push(Math.sin(a), 0, Math.cos(a));
        }
      }
      for (let j = 0; j + 1 < rows.length; j++) {
        const q = k + j * 2;
        idx.push(q, q + 1, q + 3, q, q + 3, q + 2);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setIndex(idx);
    f.add(g, odd ? '#8a5228' : '#7b4722', { to: odd ? '#b57a40' : '#a56c37' });
  }
  for (const y of [0.07, 0.29, 0.71, 0.93]) {
    f.cyl(at(y + 0.025) + 0.012, at(y - 0.025) + 0.012, h * 0.06, '#4b4a55', { p: [0, y * h, 0], seg: staves, open: true, to: '#6d6c78' });
  }
}

/** Buttoned leather, w x h, facing +z: a lattice of soft diamonds with a button at every corner. */
export function buttoned(f, w, h, { cols, rows, depth = 0.05 }) {
  const dx = w / cols;
  const dy = h / rows;
  const pos = [];
  const nor = [];
  const idx = [];
  const buttons = [];
  const n = new THREE.Vector3();
  const within = (v, size) => Math.max(-size / 2, Math.min(size / 2, v));
  for (let j = 0; j <= rows * 2; j++) {
    const odd = j % 2;
    for (let i = 0; i + odd / 2 <= cols; i++) {
      const x = -w / 2 + (i + odd / 2) * dx;
      const y = -h / 2 + (j * dy) / 2;
      if (!odd && i < cols && j > 0 && j < rows * 2) buttons.push([x + dx / 2, y]);
      // Eight facets: the diamond's corners lie in the creases, its middle and half-way points stand proud.
      const k = pos.length / 3;
      pos.push(x, y, depth);
      nor.push(0, 0, 1);
      for (let e = 0; e < 8; e++) {
        const a = (e / 8) * Math.PI * 2;
        const corner = e % 2 === 0;
        const px = corner ? Math.round(Math.cos(a)) * (dx / 2) : (Math.sign(Math.cos(a)) * dx) / 4;
        const py = corner ? Math.round(Math.sin(a)) * (dy / 2) : (Math.sign(Math.sin(a)) * dy) / 4;
        pos.push(within(x + px, w), within(y + py, h), corner ? 0 : depth * 0.16);
        n.set(px / dx, py / dy, corner ? 0.16 : 0.24).normalize();
        nor.push(n.x, n.y, n.z);
        idx.push(k, k + 1 + e, k + 1 + ((e + 1) % 8));
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  f.add(g, TONE.leather, { ink: false });
  const stud = new THREE.OctahedronGeometry(0.02);
  for (const [x, y] of buttons) f.add(stud, TONE.brass, { p: [x, y, depth * 0.24], s: [1, 1, 0.6], ink: false, ...BRASS });
}

/** A picture in a chunky frame, hung slightly crooked if `tilt` says so. The wall is z = 0. */
export function framed(f, name, x, y, { rim = 0.055, tone = TONE.brass, light = TONE.brassLight, tilt = 0, glow = 0.15, thick = 0.05 } = {}) {
  const { w, h } = f.atlas.pictures.get(name);
  f.group([x, y, 0], [0, 0, tilt], () => {
    f.frame(w, h, rim, thick, tone, { to: light });
    f.picture(name, { p: [0, 0, thick * 0.4], nx: 2, ny: 2, glow });
  });
}

/** Iron-legged pub table whose top is exactly the box that fighters can stand on. */
export function table(f, w, h, d) {
  f.box(w + 0.02, 0.075, d + 0.02, TONE.wood, { p: [0, h - 0.0375, 0], to: TONE.woodLight, bevel: 0.022 });
  f.box(w * 0.88, 0.07, d * 0.86, TONE.woodDark, { p: [0, h - 0.11, 0], bevel: 0.01 });
  for (const s of [-1, 1]) {
    f.box(0.1, h - 0.18, d * 0.42, TONE.greenDark, { p: [s * w * 0.36, (h - 0.12) / 2, 0], to: TONE.green });
    f.box(0.16, 0.07, d * 0.92, TONE.greenDark, { p: [s * w * 0.36, 0.035, 0], to: TONE.green });
    f.ball(0.05, TONE.brass, { p: [s * (w * 0.36 + 0.05), h * 0.5, 0], seg: 8, ...BRASS });
  }
  f.box(w * 0.7, 0.09, 0.07, TONE.woodDark, { p: [0, 0.24, 0], to: TONE.wood });
}

/** A bag of crisps, torn open flat to share, as manners require. */
export function crisps(f, p, turn) {
  f.group(p, [0, turn, 0], () => {
    f.slab([[-0.13, -0.09], [0.12, -0.1], [0.14, 0.02], [0.11, 0.1], [-0.1, 0.09], [-0.14, 0]], 0.012, '#c8d2da', { r: [-Math.PI / 2, 0, 0], p: [0, 0.007, 0] });
    f.slab([[-0.14, -0.09], [-0.09, -0.1], [-0.08, 0.09], [-0.12, 0.08]], 0.016, '#c23a3f', { r: [-Math.PI / 2, 0, 0], p: [0, 0.01, 0], ink: false });
    [[0.02, 0.02], [-0.03, -0.03], [0.07, -0.02], [0.05, 0.05], [0, -0.06], [-0.02, 0.05]].forEach(([x, z], i) => {
      f.cyl(0.03, 0.026, 0.008, '#f2c14a', { p: [x, 0.022 + (i % 3) * 0.008, z], r: [0.3 * Math.sin(i * 2), i, 0.3 * Math.cos(i * 3)], seg: 7, ink: false });
    });
  });
}
