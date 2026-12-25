// The parts of the pub that are always there: the floor, the bar and the furniture people climb on. All of
// it is built round the boxes in shared/maps.js, so that what you see is what you can stand on. The
// ceiling and the hanging lamps are here too, but on Flats of their own, because high cameras lift them off.
import { TONE, barrel, crisps, table } from './pub-props.js';
import { CARPET_EDGE, CARPET_GOLD } from './pub-paint.js';
import { BAR_LAMPS, PENDANTS, ROOM } from './pub-light.js';

const HALF_PI = Math.PI / 2;
const BRASS = { to: TONE.brassLight };
const FLAT_UP = [-HALF_PI, 0, 0];
const CARPET = { x: 4.2, z: 2.1, edge: 0.42 };
const BEAMS = [-6.9, -4.1, -1.4, 1.4, 4.1, 6.9];

const boxesOf = (map, tag) => map.boxes.filter((b) => b.tag === tag);
const furniture = (map) => map.boxes.filter((b) => b.tag !== 'floor' && !b.tag.startsWith('wall'));

/** Everything in the middle of the room. */
export function furnish(f, map, props) {
  floor(f, map);
  bar(f, boxesOf(map, 'bar')[0], props);
  for (const b of boxesOf(map, 'booth')) bench(f, b);
  boxesOf(map, 'table').forEach((b, i) => laidTable(f, b, props, i));
  boxesOf(map, 'barrel').forEach((b, i) => barrelTable(f, b, props, i));
}

// ------------------------------------------------------------------------------------------------
// Floor

function floor(f, map) {
  const { x, z, edge } = CARPET;
  const ox = x + edge;
  const oz = z + edge;
  // Extra cuts beside the furniture give the baked shadows at its feet a place to fall.
  const near = furniture(map);
  const edges = (axis) => near.flatMap((b) => [-1, 1].flatMap((s) => [0, 0.22].map((k) => b.c[axis] + s * (b.h[axis] + k))));
  f.group([-ROOM.x, 0, ROOM.z], FLAT_UP, () => {
    const hole = [ROOM.x - ox, ROOM.x + ox, ROOM.z - oz, ROOM.z + oz];
    f.tiled('boards', ROOM.x * 2, ROOM.z * 2, { holes: [hole], cell: 0.42, cutX: edges(0).map((v) => v + ROOM.x), cutY: edges(2).map((v) => ROOM.z - v) });
  });
  f.group([-x, 0.004, z], FLAT_UP, () => f.tiled('carpet', x * 2, z * 2, { cell: 0.36 }));
  f.group([-x, 0.004, oz], FLAT_UP, () => f.tiled('carpetEdge', x * 2, edge, { cell: 0.42 }));
  f.group([x, 0.004, -oz], [-HALF_PI, 0, Math.PI], () => f.tiled('carpetEdge', x * 2, edge, { cell: 0.42 }));
  f.group([ox, 0.004, z], [-HALF_PI, 0, HALF_PI], () => f.tiled('carpetEdge', z * 2, edge, { cell: 0.42 }));
  f.group([-ox, 0.004, -z], [-HALF_PI, 0, -HALF_PI], () => f.tiled('carpetEdge', z * 2, edge, { cell: 0.42 }));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const p = (y) => [sx * (x + edge / 2), y, sz * (z + edge / 2)];
      f.plane(edge, edge, CARPET_EDGE, { p: p(0.004) });
      f.plane(edge * 0.42, edge * 0.42, CARPET_GOLD, { p: p(0.006), r: [0, Math.PI / 4, 0] });
      f.plane(edge * 0.24, edge * 0.24, CARPET_EDGE, { p: p(0.008), r: [0, Math.PI / 4, 0] });
    }
  }
  // The strip the walls stand on, seen when one of them has been lifted away.
  for (const s of [-1, 1]) {
    f.box(17.2, 0.3, 0.6, TONE.woodBlack, { p: [0, -0.152, s * 6.3], bevel: 0, ink: false });
    f.box(0.6, 0.3, 12, TONE.woodBlack, { p: [s * 8.3, -0.152, 0], bevel: 0, ink: false });
  }
}

/** Darkening of the floor close to furniture. */
export function footShadow(map) {
  const near = furniture(map);
  return (x, z) => {
    let k = 1;
    for (const b of near) {
      const dx = Math.max(0, Math.abs(x - b.c[0]) - b.h[0]);
      const dz = Math.max(0, Math.abs(z - b.c[2]) - b.h[2]);
      const d2 = dx * dx + dz * dz;
      if (d2 < 0.4) k = Math.min(k, 1 - 0.5 / (1 + d2 / 0.02));
    }
    return k;
  };
}

// ------------------------------------------------------------------------------------------------
// The bar: 6.8 m of mahogany, and the best place in the house for a scrap

const BAYS = 5;

function bar(f, b, props) {
  const [hx, hy, hz] = b.h;
  const top = hy * 2;
  const l = (hx * 2) / BAYS;
  const bays = Array.from({ length: BAYS }, (_, i) => (i - (BAYS - 1) / 2) * l);
  f.group([b.c[0], 0, b.c[2]], null, () => {
    bays.forEach((x, i) => {
      const tone = i % 2 ? '#a4552f' : '#ab5b33';
      f.box(l + 0.002, 0.09, hz * 2 + 0.06, tone, { p: [x, top - 0.045, 0], bevel: 0.02 });
      f.picture('grain', { p: [x, top + 0.0015, 0], r: FLAT_UP, w: l - 0.04, h: hz * 2 - 0.06, nx: 3, tint: tone });
    });
    for (const s of [-1, 1]) {
      // A brass line along both edges tells a fighter on top where the bar ends.
      f.panel(hx * 2 + 0.02, 0.05, 0.02, TONE.brass, { p: [0, top - 0.05, s * (hz + 0.032)], r: [0, s < 0 ? Math.PI : 0, 0], ink: false, n: 9, ...BRASS });
      f.group([s * (hx - 0.03), 0, 0], [0, s * HALF_PI, 0], () => {
        f.panel(hz * 2 - 0.1, 0.96, 0.05, TONE.woodDark, { p: [0, 0.53, 0], to: TONE.wood });
        f.panel(hz * 1.2, 0.58, 0.04, TONE.green, { p: [0, 0.57, 0.035], to: TONE.greenLight, bevel: 0.016 });
      });
    }
    f.group([0, 0, hz], null, () => barFront(f, bays, l, hx));
    f.group([0, 0, -hz], [0, Math.PI, 0], () => staffSide(f, props, bays, l));
    pumps(f, props, top, -hz);
    clutter(f, props, top, hz);
  });
}

/** The customers' side: raised green panels between pilasters, and a brass rail to put a boot on. z = 0 is the box. */
function barFront(f, bays, l, hx) {
  for (const x of bays) {
    f.card(l, 0.98, TONE.woodDark, { p: [x, 0.53, -0.04], to: TONE.wood, nx: 2, ny: 2 });
    f.panel(l - 0.34, 0.6, 0.04, TONE.green, { p: [x, 0.58, -0.02], to: TONE.greenLight, bevel: 0.026, n: 2 });
    f.panel(l - 0.6, 0.34, 0.03, TONE.greenLight, { p: [x, 0.58, 0.01], to: '#3f8a6d', bevel: 0.016, n: 2 });
  }
  f.panel(hx * 2 - 0.05, 0.15, 0.03, TONE.woodBlack, { p: [0, 0.075, -0.02], ink: false, n: 9 });
  for (let i = 0; i <= BAYS; i++) {
    const x = (i - BAYS / 2) * l * 0.985;
    f.panel(0.2, 0.98, 0.07, TONE.wood, { p: [x, 0.51, -0.015], to: TONE.woodLight, bevel: 0.02 });
    f.panel(0.09, 0.66, 0.02, TONE.woodLight, { p: [x, 0.56, 0.026], to: '#c07a48', bevel: 0.008, ink: false });
    f.panel(0.24, 0.1, 0.1, TONE.brass, { p: [x, 0.95, -0.005], ...BRASS });
    f.panel(0.24, 0.16, 0.1, TONE.woodDark, { p: [x, 0.08, -0.005], to: TONE.wood });
    f.ball(0.045, TONE.brass, { p: [x, 0.2, 0.13], seg: 8, ...BRASS });
    f.cyl(0.014, 0.014, 0.13, TONE.brass, { p: [x, 0.2, 0.06], r: [HALF_PI, 0, 0], seg: 5, ink: false, open: true });
  }
  f.cyl(0.026, 0.026, hx * 2, TONE.brass, { p: [0, 0.2, 0.13], r: [0, 0, HALF_PI], seg: 7, ...BRASS });
}

/** The side only the landlord sees: clean glasses above, kegs and crates below. */
function staffSide(f, props, bays, l) {
  bays.forEach((x, i) => {
    f.card(l, 0.98, '#2c1a1a', { p: [x, 0.52, -0.3], to: '#5a382c' });
    for (const y of [0.05, 0.54]) f.panel(l, 0.05, 0.3, TONE.wood, { p: [x, y, -0.16], to: TONE.woodLight, bevel: 0.01 });
    for (let k = 0; k < 6; k++) f.stamp(props.empty, { p: [x - l / 2 + 0.2 + k * 0.185, 0.74, -0.12], r: [Math.PI, 0, 0], s: 1.08 });
    if (i % 2) for (let k = 0; k < 3; k++) f.cyl(0.13, 0.13, 0.36, '#7d8894', { p: [x + (k - 1) * 0.34, 0.27, -0.16], seg: 10, to: '#c4ced8' });
    else f.panel(0.86, 0.34, 0.24, ['#8c2b30', '#2c5a4a', '#24598a'][i / 2], { p: [x, 0.25, -0.15], to: ['#b8444a', '#3f7d68', '#3a7ab4'][i / 2] });
  });
  for (let i = 0; i <= BAYS; i++) f.panel(0.1, 1, 0.32, TONE.wood, { p: [(i - BAYS / 2) * l * 0.985, 0.51, -0.15], to: TONE.woodLight });
}

/** Two sets of hand pulls clipped to the staff edge, so the top stays clear to fight on. */
function pumps(f, props, top, rear) {
  for (const s of [-1, 1]) {
    f.box(0.92, 0.07, 0.14, TONE.brass, { p: [s * 1.9, top - 0.02, rear - 0.06], ...BRASS });
    for (let i = 0; i < 3; i++) {
      f.stamp(props.pumps[(s < 0 ? 0 : 3) + i], { p: [s * 1.9 + (i - 1) * 0.3, top + 0.04, rear - 0.07], r: [0, 0, (i - 1) * -0.03], s: 1.12 });
    }
    f.box(0.96, 0.014, 0.2, '#8f9aa8', { p: [s * 1.9, top + 0.008, rear + 0.17], to: '#c9d2dc', bevel: 0.004 });
    for (let i = 0; i < 9; i++) f.plane(0.05, 0.15, '#4c5563', { p: [s * 1.9 + (i - 4) * 0.1, top + 0.0165, rear + 0.17] });
  }
}

/** Flat things only: bar towels, mats, and one pint that nobody owns up to. */
function clutter(f, props, top, front) {
  f.picture('towel-legs', { p: [-1.05, top + 0.004, front - 0.2], r: [-HALF_PI, 0, 0.06] });
  f.picture('towel-mild', { p: [2.55, top + 0.004, front - 0.21], r: [-HALF_PI, 0, -0.05] });
  for (const [x, z, hue] of [[-2.75, -0.16, '#efe0bd'], [-2.52, -0.24, '#c8452f'], [1.2, -0.18, '#efe0bd']]) beermat(f, [x, top, front + z], x, hue);
  f.stamp(props.pint, { p: [-3.12, top, front - 0.5] });
  f.stamp(props.empty, { p: [-3.22, top, front - 0.34] });
}

function beermat(f, [x, y, z], turn, hue) {
  f.plane(0.11, 0.11, hue, { p: [x, y + 0.005, z], r: [0, turn, 0] });
  f.disc(0.038, '#24598a', { p: [x, y + 0.007, z], seg: 10 });
}

// ------------------------------------------------------------------------------------------------
// Seats and tables

/** The seat of a booth: the leather back belongs to the wall behind it. */
function bench(f, b) {
  const [hx, hy, hz] = b.h;
  const n = 4;
  const l = (hx * 2) / n;
  f.group([b.c[0], 0, b.c[2]], [0, Math.PI, 0], () => {
    f.panel(hx * 2 - 0.02, 0.3, hz * 2 - 0.06, TONE.woodDark, { p: [0, 0.15, -0.03], to: TONE.wood, n: 4 });
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * l;
      f.box(l - 0.012, 0.2, hz * 2, TONE.leather, { p: [x, hy * 2 - 0.1, 0], to: TONE.leatherLight, bevel: 0.055 });
      f.panel(l - 0.2, 0.18, 0.03, TONE.wood, { p: [x, 0.15, hz - 0.055], to: TONE.woodLight, bevel: 0.014 });
      for (const [dx, dz] of [[-0.2, 0.12], [0.2, 0.12], [0, -0.1]]) f.ball(0.016, TONE.brass, { p: [x + dx, hy * 2 - 0.004, dz], s: [1, 0.5, 1], seg: 6, ink: false });
    }
    f.panel(hx * 2, 0.04, 0.02, TONE.brass, { p: [0, 0.275, hz - 0.045], ink: false, n: 4, ...BRASS });
  });
}

function laidTable(f, b, props, i) {
  const s = i ? 1 : -1;
  f.group([b.c[0], 0, b.c[2]], null, () => {
    table(f, b.h[0] * 2, b.h[1] * 2, b.h[2] * 2);
    const y = b.h[1] * 2;
    f.stamp(props.pint, { p: [s * 0.38, y, -0.3], s: 1.1 });
    f.stamp(props.pint, { p: [s * -0.3, y, 0.33], r: [0, 2, 0], s: 1.1 });
    f.stamp(props.empty, { p: [s * 0.1, y, 0.36], s: 1.1 });
    crisps(f, [s * -0.08, y, 0], 0.5 * s);
    beermat(f, [s * 0.4, y, 0.18], 0.5, '#c8452f');
  });
}

function barrelTable(f, b, props, i) {
  const h = b.h[1] * 2;
  const r = b.h[0];
  f.group([b.c[0], 0, b.c[2]], [0, i * 0.9, 0], () => barrel(f, r - 0.07, r + 0.015, h - 0.05));
  // A square-ish lid, because the box that fighters stand on is square.
  const k = r + 0.015;
  const q = 0.17;
  f.slab([[-k + q, -k], [k - q, -k], [k, -k + q], [k, k - q], [k - q, k], [-k + q, k], [-k, k - q], [-k, -k + q]], 0.055, TONE.wood, { p: [b.c[0], h - 0.0275, b.c[2]], r: FLAT_UP, bevel: 0.014 });
  f.cyl(r - 0.07, r - 0.07, 0.002, TONE.woodLight, { p: [b.c[0], h + 0.0005, b.c[2]], seg: 20, ink: false });
  f.stamp(props.pint, { p: [b.c[0] - 0.17, h, b.c[2] + 0.14], s: 1.1 });
  f.stamp(props.empty, { p: [b.c[0] + 0.2, h, b.c[2] - 0.12], s: 1.1 });
}

// ------------------------------------------------------------------------------------------------
// Overhead

/** Smoke-stained plaster, oak beams, a warning, and strings of little bulbs. */
export function ceiling(f, room) {
  f.group([-ROOM.x, ROOM.top, -ROOM.z], [HALF_PI, 0, 0], () => f.tiled('plaster', ROOM.x * 2, ROOM.z * 2, { cell: 0.8, tint: '#b89a78' }));
  for (const x of BEAMS) {
    // No two old beams are straight, and none is straight for long.
    const warp = (v) => [0.02 * Math.sin(v * 1.1 + x), 0.016 * Math.sin(v * 1.7 + x * 2)];
    f.panel(ROOM.z * 2, 0.25, 0.27, '#4a2d22', { p: [x, ROOM.top - 0.135, 0], r: [HALF_PI, 0, HALF_PI], n: 12, bevel: 0.03, warp });
    for (const s of [-1, 1]) {
      f.slab([[0, 0], [0.34, 0], [0.32, -0.07], [0.13, -0.13], [0.09, -0.3], [0, -0.32]], 0.17, '#3f251d', { p: [x, ROOM.top - 0.25, -s * ROOM.z], r: [0, -s * HALF_PI, 0], to: '#6b4230' });
    }
  }
  for (const s of [-1, 1]) f.picture('beam', { p: [s * 1.26, ROOM.top - 0.14, 0.75], r: [0, -s * HALF_PI, 0], glow: 0.5 });
  festoon(f, room, -2.35, 3);
  festoon(f, room, 2.75, 8);
}

/** Bulbs on a sagging wire from beam to beam. */
function festoon(f, room, z, seed) {
  const hues = ['#ffd98a', '#ffb052', '#ff8f6b', '#ffe9b8'];
  for (let i = 0; i + 1 < BEAMS.length; i++) {
    const a = BEAMS[i];
    const l = BEAMS[i + 1] - a;
    const at = (k) => [a + l * k, ROOM.top - 0.28 - 0.26 * (1 - (2 * k - 1) ** 2), z];
    f.pipe([0, 0.25, 0.5, 0.75, 1].map(at), 0.009, '#241a1c', { sides: 3, seg: 9, ink: false });
    for (let j = 0; j < 6; j++) {
      const [x, y] = at((j + 0.5) / 6);
      f.cyl(0.014, 0.018, 0.03, '#241a1c', { p: [x, y - 0.012, z], seg: 5, ink: false, open: true });
      f.lathe([[0, -0.052], [0.026, -0.034], [0.034, 0], [0.02, 0.03]], hues[(i + j + seed) % hues.length], { p: [x, y - 0.05, z], seg: 7, ink: false, glow: 1 });
      room.halo(f, [x, y - 0.05, z], 0.2, 'bulb');
    }
  }
}

/** The hanging lamps, all above 2.6 m. */
export function hangLamps(f, room) {
  const globe = room.props.pendant(ROOM.top - 2.66);
  for (const [x, z] of PENDANTS) {
    f.stamp(globe, { p: [x, 2.66, z] });
    room.halo(f, [x, 2.82, z], 0.95, 'lamp');
  }
  const y = 3;
  const shade = room.props.enamel(ROOM.top - y);
  for (const [x, z] of BAR_LAMPS) {
    f.stamp(shade, { p: [x, y, z] });
    room.halo(f, [x, y, z], 0.7, 'lamp');
  }
}
