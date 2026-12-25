// The armoury: a model for every weapon, its working parts, and the little pictures for buttons and the kill feed.
//
// A weapon is one mesh and one outline. Parts that move (cylinder, saw disc, canopy) are bones of that same mesh, so
// an animated weapon costs no more draw calls than a plain one. All copies of a weapon share their geometry; each
// copy only has its own bones, which is what lets two fighters hold the same weapon in different states.
import { Batch, INK, THREE } from './kit.js';
import { WEAPONS } from '../../shared/weapons.js';
import { TAU, clamp } from '../../shared/constants.js';

// ------------------------------------------------------------------------------------------------
// Shapes

const SIDE = [0, -Math.PI / 2, 0]; // turns a slab drawn as [z, y] so that its thickness runs along x
const ALONG = [Math.PI / 2, 0, 0]; // lays a cylinder or lathe along z, its top towards the tip
const ACROSS = [0, 0, Math.PI / 2]; // lays a cylinder along x

const STEEL = '#bcc6d6';
const BRIGHT = '#eef3fb';
const DULL = '#8592a9';
const IRON = '#5b6479';
const BLUED = '#4a5269';
const BRASS = '#e3a93a';
const BRASS_HI = '#ffdc80';
const WALNUT_HI = '#bb723f';
const RED = '#cf2a30';

/** Loop of n points [x, y] round a soft-cornered shape of size w x h. square: 1 = ellipse, 0 = rectangle. */
const loop = (w, h, n = 8, square = 0.6) =>
  Array.from({ length: n }, (_, i) => {
    const a = ((i + 0.5) / n) * TAU;
    const c = Math.cos(a);
    const s = Math.sin(a);
    return [(Math.sign(c) * Math.abs(c) ** square * w) / 2, (Math.sign(s) * Math.abs(s) ** square * h) / 2];
  });

const key3 = (p, i) => Math.round((p[i] + 4) * 8192) * 4294967296 + Math.round((p[i + 1] + 4) * 8192) * 65536 + Math.round((p[i + 2] + 4) * 8192);

/** Normals for loose triangles: faces that meet at less than `angle` blend, sharper corners stay crisp. */
function creased(pos, angle) {
  const n = pos.length / 9;
  const face = new Float32Array(n * 4); // unit normal and area
  const corners = new Map();
  for (let i = 0; i < n; i++) {
    const k = i * 9;
    const ux = pos[k + 3] - pos[k];
    const uy = pos[k + 4] - pos[k + 1];
    const uz = pos[k + 5] - pos[k + 2];
    const vx = pos[k + 6] - pos[k];
    const vy = pos[k + 7] - pos[k + 1];
    const vz = pos[k + 8] - pos[k + 2];
    const x = uy * vz - uz * vy;
    const y = uz * vx - ux * vz;
    const z = ux * vy - uy * vx;
    const l = Math.hypot(x, y, z) || 1;
    face.set([x / l, y / l, z / l, l], i * 4);
    for (let c = 0; c < 3; c++) {
      const id = key3(pos, k + c * 3);
      if (!corners.has(id)) corners.set(id, []);
      corners.get(id).push(i);
    }
  }
  const nor = new Float32Array(n * 9);
  const limit = Math.cos(angle);
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < 3; c++) {
      const k = i * 9 + c * 3;
      for (const j of corners.get(key3(pos, k))) {
        const same = face[i * 4] * face[j * 4] + face[i * 4 + 1] * face[j * 4 + 1] + face[i * 4 + 2] * face[j * 4 + 2];
        if (j !== i && same < limit) continue;
        for (let a = 0; a < 3; a++) nor[k + a] += face[j * 4 + a] * face[j * 4 + 3];
      }
      const l = Math.hypot(nor[k], nor[k + 1], nor[k + 2]) || 1;
      for (let a = 0; a < 3; a++) nor[k + a] /= l;
    }
  }
  return nor;
}

/**
 * Skin stretched over a row of cross-sections, each a closed loop of [x, y, z] points (as many in every loop).
 *   caps     close the two ends           crease   corners sharper than this (radians) stay hard
 *   tone(i, j)   colour, or [colour, glow], of facet j between sections i and i + 1; the end caps are i = -1 and -2
 * Everything else goes on to Batch.add.
 */
function loft(b, rings, color, { caps = true, crease = 0.6, tone = null, ...o } = {}) {
  const pos = [];
  const owner = [];
  const n = rings[0].length;
  const same = (p, q) => Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) + Math.abs(p[2] - q[2]) < 1e-5;
  const tri = (p, q, r, i, j) => {
    if (same(p, q) || same(q, r) || same(p, r)) return; // where a section closes to a point
    pos.push(...p, ...q, ...r);
    owner.push(i, j);
  };
  for (let i = 0; i < rings.length - 1; i++) {
    for (let j = 0; j < n; j++) {
      const k = (j + 1) % n;
      tri(rings[i][j], rings[i][k], rings[i + 1][k], i, j);
      tri(rings[i][j], rings[i + 1][k], rings[i + 1][j], i, j);
    }
  }
  if (caps) {
    const mid = (ring) => [0, 1, 2].map((a) => ring.reduce((sum, p) => sum + p[a], 0) / n);
    const first = rings[0];
    const last = rings[rings.length - 1];
    const m0 = mid(first);
    const m1 = mid(last);
    for (let j = 0; j < n; j++) {
      tri(m0, first[(j + 1) % n], first[j], -1, j);
      tri(m1, last[j], last[(j + 1) % n], -2, j);
    }
  }
  // Sections may be listed either way round: a negative volume means the skin is inside out.
  let volume = 0;
  for (let i = 0; i < pos.length; i += 9) {
    volume += pos[i] * (pos[i + 4] * pos[i + 8] - pos[i + 5] * pos[i + 7]) + pos[i + 1] * (pos[i + 5] * pos[i + 6] - pos[i + 3] * pos[i + 8]) + pos[i + 2] * (pos[i + 3] * pos[i + 7] - pos[i + 4] * pos[i + 6]);
  }
  if (volume < 0) {
    for (let i = 0; i < pos.length; i += 9) {
      for (let a = 3; a < 6; a++) [pos[i + a], pos[i + a + 3]] = [pos[i + a + 3], pos[i + a]];
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(creased(pos, crease), 3));
  const start = b.glow.length;
  b.add(g, color, o);
  if (tone) {
    for (let t = 0; t < owner.length / 2; t++) {
      const c = tone(owner[t * 2], owner[t * 2 + 1]);
      if (c) paint(b, start + t * 3, 3, c);
    }
  }
  return b;
}

const TINT = new THREE.Color();

/** Recolours vertices that are already in the batch. */
function paint(b, start, count, c) {
  TINT.set(Array.isArray(c) ? c[0] : c);
  for (let i = start; i < start + count; i++) {
    TINT.toArray(b.col, i * 3);
    if (Array.isArray(c)) b.glow[i] = c[1];
  }
}

/** Bar along z from rows of [z, top, bottom, width]: stocks, handles, receivers. */
function bar(b, rows, color, { n = 8, square = 0.6, x = 0, ...o } = {}) {
  return loft(b, rows.map(([z, top, low, w]) => loop(w, top - low, n, square).map(([px, py]) => [px + x, py + (top + low) / 2, z])), color, o);
}

/** Grip hanging down along y from rows of [y, front, back, width]. */
function grip(b, rows, color, { n = 8, square = 0.65, ...o } = {}) {
  return loft(b, rows.map(([y, front, back, w]) => loop(w, front - back, n, square).map(([px, pz]) => [px, y, pz + (front + back) / 2])), color, o);
}

/**
 * Plate standing in the yz plane from rows of points: each row is {t: half thickness, p: [[z, y], ...]}.
 * The last row of a blade has t = 0: that is its cutting edge.
 */
function plate(b, rows, color, o) {
  return loft(b, rows.map(({ t, p, x = 0 }) => [...p.map(([z, y]) => [x + t, y, z]), ...[...p].reverse().map(([z, y]) => [x - t, y, z])]), color, o);
}

/** Shape turned on a lathe along z: rows of [z, radius], from the butt towards the tip. */
const turned = (b, rows, color, o = {}) => b.lathe(rows.map(([z, r]) => [r, z]), color, { seg: 10, ...o, r: ALONG });

/** Flat patch of triangles fanned out from the middle of an outline of [x, y, z] points. */
function patch(b, points, color, { mid = null, ...o } = {}) {
  const n = points.length;
  mid ??= [0, 1, 2].map((a) => points.reduce((sum, p) => sum + p[a], 0) / n);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(points.flatMap((p, i) => [...mid, ...p, ...points[(i + 1) % n]]), 3));
  g.computeVertexNormals();
  return b.add(g, color, { ink: false, ...o });
}

/** Flat badge showing on both flanks (x = d and x = -d), drawn as [z, y] points round its own centre. */
function badge(b, points, d, color, { p = [0, 0, 0], turn = 0, s = 1, sides = [1, -1], ...o } = {}) {
  const c = Math.cos(turn) * s;
  const k = Math.sin(turn) * s;
  const area = points.reduce((sum, [z, y], i) => sum + z * points[(i + 1) % points.length][1] - y * points[(i + 1) % points.length][0], 0);
  for (const side of sides) {
    const flat = points.map(([z, y]) => [p[0] + side * d, p[1] + z * k + y * c, p[2] + z * c - y * k]);
    patch(b, area * side > 0 ? flat.reverse() : flat, color, o);
  }
  return b;
}

/** Star outline with n points. */
const star = (n, r, inner = 0.42, turn = 0) =>
  Array.from({ length: n * 2 }, (_, i) => {
    const a = turn + (i / (n * 2)) * TAU;
    const l = i % 2 ? r * inner : r;
    return [Math.cos(a) * l, Math.sin(a) * l];
  });

/** Straight-line reading of a table of [x, value...] rows. */
function along(table, x, column = 1) {
  if (x <= table[0][0]) return table[0][column];
  for (let i = 1; i < table.length; i++) {
    const [a, b] = [table[i - 1], table[i]];
    if (x <= b[0]) return a[column] + ((b[column] - a[column]) * (x - a[0])) / (b[0] - a[0]);
  }
  return table[table.length - 1][column];
}

// ------------------------------------------------------------------------------------------------
// The models. `joints` are the pivots of the moving parts: bone 0 is always the weapon itself.
// `spare` lists the bones whose parts are out of sight at rest (the open canopy, the glow of a lit kettle).

const WHISTLE = [0, -0.092, 0.143];

// The crossbow's string: where it is tied to the limbs, and the nut that holds it when drawn.
const NOCK = { x: 0.262, y: 0.034, z: 0.5, nut: 0.15 };

/**
 * A crossbow bolt from its nock (z = 0) to its point (z = BOLT), drawn into a batch. The one on the bow and the one in
 * the air are the same thing.
 */
export const BOLT = 0.5;
export function drawBolt(b, { p = [0, 0, 0], r = null, bone } = {}) {
  return b.group(p, r, () => {
    b.cyl(0.0075, 0.0075, 0.45, '#ffd21f', { p: [0, 0, 0.225], r: ALONG, seg: 6, bone });
    b.cyl(0.0095, 0.0095, 0.03, INK, { p: [0, 0, 0.015], r: ALONG, seg: 6, bone, ink: false });
    for (const turn of [0, TAU / 3, -TAU / 3]) b.group(null, [0, 0, turn], () => b.slab([[0.02, 0.004], [0.115, 0.004], [0.095, 0.03], [0.03, 0.034]], 0.004, '#ff4f9a', { r: SIDE, bone, glow: 0.2 }));
    loft(b, [[0.42, 0.007], [0.432, 0.018], [BOLT, 0.0005]].map(([z, h]) => loop(h * 2, h * 2, 4, 1).map(([x, y]) => [x, y, z])), BRIGHT, { crease: 0.2, bone, tone: (i, j) => (j % 2 ? DULL : ['#ffffff', 0.2]) });
  });
}

// Nan's umbrella: cream, with roses.
const CANVAS = '#f3dfba';
const CANVAS_HI = '#fff3d9';
const CANVAS_LO = '#c9a878';

/** A rose on cloth: `on(u, v, lift)` gives the point u across and v along from its middle. */
function rose(b, on, size, bone) {
  const ring = (r, n, lift, turn = 0, wavy = 0) => Array.from({ length: n }, (_, i) => {
    const a = turn + (i / n) * TAU;
    const l = r * (1 + wavy * (i % 2 ? -1 : 1));
    return on(Math.cos(a) * l, Math.sin(a) * l, lift);
  });
  const mid = (lift) => on(0, 0, lift);
  for (const s of [1, -1]) patch(b, [on(s * size * 1.65, s * size * 0.5, 0.004), on(s * size * 0.8, s * size * 0.95, 0.004), on(0, 0, 0.004), on(s * size * 0.9, -s * size * 0.15, 0.004)], '#3f9a55', { bone });
  patch(b, ring(size, 10, 0.006, 0.3, 0.1), '#e0457b', { mid: mid(0.007), bone });
  patch(b, ring(size * 0.55, 6, 0.0085, 0.9), '#ff8fb3', { mid: mid(0.0095), bone });
}

const MODELS = {
  knife: {
    ink: 0.0085,
    draw(b) {
      // [z, back, ground line, edge, half thickness]
      const shape = [
        [0.03, 0.038, -0.03, -0.053, 0.0095], [0.16, 0.038, -0.027, -0.05, 0.009], [0.22, 0.035, -0.017, -0.041, 0.008],
        [0.27, 0.03, -0.004, -0.025, 0.0065], [0.31, 0.024, 0.008, -0.004, 0.004], [0.34, 0.016, 0.0155, 0.015, 0.0004],
      ];
      // The slanted pairs of sections frame the painted reflections.
      const cuts = [[0.034, 0], [0.1, 0.5], [0.136, 0.5], [0.15, 0.5], [0.161, 0.5], [0.2, 0.2], [0.24, 0], [0.275, 0], [0.31, 0], [0.34, 0]];
      loft(b, cuts.map(([z, lean]) => {
        const t = along(shape, z, 4);
        const at = (column, x) => {
          const zz = z + along(shape, z, column) * lean;
          return [x, along(shape, zz, column), zz];
        };
        return [at(1, t), at(1, -t), at(2, -t * 0.9), at(3, 0), at(2, t * 0.9)];
      }), STEEL, {
        crease: 0.2,
        tone: (i, j) => (j === 2 || j === 3 ? ['#ffffff', 0.3] : j === 0 || i < 0 ? DULL : i === 1 || i === 3 ? BRIGHT : null),
      });
      // Black riveted handle with the tang showing all the way round.
      bar(b, [[0.036, 0.027, -0.031, 0.031], [0.018, 0.026, -0.03, 0.035]], BRASS, { square: 0.5, to: BRASS_HI });
      const curve = [[0.02, 0.023, -0.024, 0.031], [-0.02, 0.022, -0.02, 0.035], [-0.06, 0.021, -0.022, 0.036], [-0.1, 0.022, -0.03, 0.034], [-0.12, 0.012, -0.033, 0.026]];
      bar(b, curve, '#2b2735', { to: '#4d4760', square: 0.55 });
      plate(b, [{ t: 0.0045, p: curve.map(([z, y]) => [z, y + 0.0035]) }, { t: 0.0045, p: curve.map(([z, , y]) => [z, y - 0.0035]) }], STEEL, { ink: false });
      for (const z of [0, -0.045, -0.09]) b.cyl(0.0075, 0.0075, 0.0385, BRASS_HI, { p: [0, 0, z], r: ACROSS, seg: 8, ink: false });
      // Reduced to clear.
      badge(b, [[-0.017, -0.012], [0.017, -0.012], [0.017, 0.012], [-0.017, 0.012]], 0.0112, '#ffd21f', { p: [0, 0.006, 0.066], turn: 0.22, sides: [-1] });
      badge(b, [[-0.017, -0.003], [0.017, -0.003], [0.017, 0.003], [-0.017, 0.003]], 0.0118, RED, { p: [0, 0.009, 0.0665], turn: 0.22, sides: [-1] });
    },
  },

  machete: {
    ink: 0.0095,
    draw(b) {
      // Zombie knife: mostly blade. The holes are real, and so are the teeth on the back.
      const teeth = Array.from({ length: 7 }, (_, i) => [[0.36 - i * 0.034, 0.046], [0.35 - i * 0.034, 0.07]]).flat();
      const back = [[0.56, 0.05], [0.5, 0.034], [0.41, 0.046], ...teeth, [0.12, 0.046], [0.045, 0.034]];
      const low = [[0.045, -0.02], [0.075, -0.03], [0.16, -0.034], [0.27, -0.044], [0.38, -0.054], [0.45, -0.05], [0.51, -0.02], [0.56, 0.0495]];
      const hole = (z, y, r) => Array.from({ length: 10 }, (_, i) => [z + Math.cos((i / 10) * TAU) * r * 1.25, y + Math.sin((i / 10) * TAU) * r]);
      b.slab([...back.slice(0), ...low.slice(0, -1)], 0.015, STEEL, { r: SIDE, holes: [hole(0.175, 0.005, 0.0145), hole(0.245, 0.002, 0.017), hole(0.325, -0.002, 0.0195)], to: BRIGHT });
      // The ground edge, from heel to point.
      const edge = [[0.06, -0.056], [0.09, -0.062], [0.165, -0.066], [0.275, -0.078], [0.39, -0.09], [0.47, -0.082], [0.53, -0.04], [0.56, 0.05]];
      loft(b, low.map(([z, y], i) => {
        const t = i === 7 ? 0.0004 : 0.0076;
        return [[t, y + 0.001, z], [-t, y + 0.001, z], [0, edge[i][1], edge[i][0]]];
      }), BRIGHT, { crease: 0.15, tone: (i, j) => (j === 0 ? null : ['#ffffff', 0.35]) });
      badge(b, [[0.1, 0.026], [0.35, 0.03], [0.35, 0.036], [0.1, 0.033]], 0.0082, '#38e04a');
      // Handle: loud, with places for four fingers.
      bar(b, [[0.03, 0.044, -0.072, 0.036], [0.05, 0.042, -0.068, 0.04], [0.06, 0.036, -0.058, 0.03]], '#2b2735', { square: 0.45, to: '#4d4760' });
      const row = [[0.034, 0.03, -0.03, 0.036], [0.016, 0.028, -0.024, 0.038], [-0.004, 0.027, -0.034, 0.04], [-0.024, 0.026, -0.025, 0.038], [-0.044, 0.026, -0.035, 0.04], [-0.064, 0.025, -0.026, 0.038], [-0.086, 0.025, -0.036, 0.04], [-0.106, 0.024, -0.03, 0.038], [-0.128, 0.022, -0.05, 0.04], [-0.14, 0.012, -0.046, 0.03]];
      bar(b, row, '#17b531', { square: 0.55, to: '#5cff5a', crease: 0.45 });
      for (const z of [-0.014, -0.054, -0.096]) badge(b, [[-0.01, -0.014], [0.002, -0.014], [0.01, 0.012], [-0.002, 0.012]], 0.0206, '#1b2a2a', { p: [0, 0, z] });
    },
  },

  sword: {
    ink: 0.0095,
    draw(b) {
      // A blade with a sweep to it: it bends away from its edge, more so towards the point.
      const bend = (z) => 0.052 * ((z - 0.1) / 0.86) ** 2 - 0.02 * ((z - 0.1) / 0.86);
      const tall = [[0.1, 0.027, -0.034], [0.8, 0.023, -0.03], [0.88, 0.022, -0.026], [0.93, 0.02, -0.006], [0.96, 0.018, 0.014]]; // z, back, edge
      const wave = [0.012, 0.004, 0.013, 0.005, 0.012, 0.003, 0.011, 0.006, 0.012, 0.004, 0.01, 0, 0, 0];
      const cuts = [0.1, 0.17, 0.24, 0.31, 0.38, 0.45, 0.52, 0.59, 0.66, 0.73, 0.8, 0.88, 0.93, 0.96];
      loft(b, cuts.map((z, i) => {
        const y = bend(z);
        const [top, low] = [along(tall, z), along(tall, z, 2)];
        const t = z < 0.9 ? 0.0095 : z < 0.95 ? 0.007 : 0.0006;
        const ridge = low + (top - low) * 0.62;
        const line = low + (top - low) * 0.2 + wave[i]; // where the hard, bright edge meets the softer steel
        const f = (x, h) => [x, y + h, z];
        return [f(t * 0.5, top), f(-t * 0.5, top), f(-t, ridge), f(-t * 0.55, line), f(0, low), f(t * 0.55, line), f(t, ridge)];
      }), STEEL, { crease: 0.16, tone: (i, j) => (j === 3 || j === 4 ? ['#ffffff', 0.35] : j === 0 ? IRON : j === 1 || j === 6 ? '#8f9cb5' : BRIGHT) });
      // Square guard with cut corners, a brass collar on either side of it.
      const c = 0.017;
      const g = 0.056;
      const corners = (s) => [[g - c, g], [c - g, g], [-g, g - c], [-g, c - g], [c - g, -g], [g - c, -g], [g, c - g], [g, g - c]].map(([x, y]) => [x * s, y * s]);
      b.slab(corners(1), 0.018, BRASS, { p: [0, 0, 0.093], bevel: 0.004 });
      for (const z of [0.0835, 0.1025]) b.slab(corners(0.76), 0.004, '#2b2735', { p: [0, 0, z], ink: false });
      bar(b, [[0.1, 0.027, -0.034, 0.03], [0.128, 0.024, -0.032, 0.026]], BRASS_HI, { square: 0.4 });
      // Pale skin under a dark cord that crosses over and over.
      const hilt = (z) => 0.004 - (z < -0.05 ? (z + 0.05) * -0.06 : 0);
      bar(b, [[-0.198, 0.017, -0.026, 0.03], [-0.19, 0.02, -0.031, 0.037], [-0.172, 0.02, -0.03, 0.037]].map(([z, a, d, w]) => [z, a, d, w]), BRASS, { square: 0.7 });
      bar(b, [-0.175, -0.1, -0.02, 0.05, 0.085].map((z, i) => [z, 0.021 + hilt(z) - 0.004, -0.025 + hilt(z), 0.034 + (i % 4 ? 0 : 0.003)]), '#a3162c', { square: 0.7, to: '#d12a42' });
      for (let i = 0; i < 6; i++) {
        const z = -0.148 + i * 0.041;
        badge(b, [[-0.017, 0], [0, -0.0125], [0.017, 0], [0, 0.0125]], 0.0182, '#f3e9d2', { p: [0, hilt(z) - 0.002, z] });
        badge(b, [[-0.0045, 0], [0, -0.004], [0.0045, 0], [0, 0.004]], 0.0188, BRASS, { p: [0, hilt(z) - 0.002, z] });
      }
    },
  },

  axe: {
    draw(b) {
      const sway = (z) => 0.006 * Math.sin(z * 5 + 0.4) - 0.002;
      const haft = [[-0.4, 0.038, 0.056], [-0.36, 0.034, 0.047], [-0.15, 0.033, 0.042], [0.1, 0.033, 0.043], [0.4, 0.034, 0.046], [0.7, 0.036, 0.05], [0.85, 0.034, 0.046]];
      bar(b, haft.map(([z, w, h]) => [z, sway(z) + h / 2, sway(z) - h / 2, w]), '#c98a4b', { to: '#eab878', tone: (i, j) => (i === -2 ? '#f2cf9d' : j === 6 ? '#b97a3e' : null) });
      // Black tape where the hands go, and a red foot so that it is found in the dark.
      for (const [z0, z1] of [[-0.355, -0.235], [-0.075, 0.075]]) {
        const turns = Math.round((z1 - z0) / 0.02);
        const rows = Array.from({ length: turns + 1 }, (_, i) => [z0 + i * 0.02, sway(z0 + i * 0.02) + (i % 2 ? 0.0255 : 0.0275), sway(z0 + i * 0.02) - (i % 2 ? 0.0255 : 0.0275), 0.04 + (i % 2 ? 0 : 0.003)]);
        bar(b, rows, '#2b2735', { ink: false, crease: 0.2, tone: (i) => (i % 2 ? '#4d4760' : null) });
      }
      bar(b, [[-0.42, 0.024, -0.03, 0.038], [-0.412, 0.03, -0.036, 0.046], [-0.375, 0.027, -0.032, 0.041]], RED, { to: '#f0474b' });
      // The head: painted red, a bright ground edge that flares both ways, and the pick behind it.
      const z = [0.695, 0.72, 0.742, 0.76, 0.785, 0.812];
      plate(b, [
        { t: 0.025, p: z.map((v) => [v, -0.018]) },
        { t: 0.02, p: [0.692, 0.716, 0.74, 0.762, 0.79, 0.817].map((v) => [v, -0.075]) },
        { t: 0.012, p: [[0.63, -0.152], [0.672, -0.168], [0.722, -0.175], [0.76, -0.175], [0.81, -0.167], [0.842, -0.15]] },
        { t: 0, p: [[0.585, -0.17], [0.645, -0.205], [0.714, -0.224], [0.764, -0.225], [0.822, -0.206], [0.86, -0.174]] },
      ], RED, {
        crease: 0.25,
        tone: (i, j) => {
          if (i === 2) return j === 5 || j === 11 ? BRIGHT : ['#ffffff', 0.3];
          if (j === 5 || j === 11) return null;
          const strip = j < 5 ? j : 10 - j;
          if (i === 1) return strip === 1 ? '#8d99b1' : strip === 3 ? '#ff6a63' : '#e8343c'; // one place where the paint has gone
          return i === 0 && strip === 2 ? '#ff6a63' : null;
        },
      });
      b.box(0.062, 0.078, 0.122, RED, { p: [0, 0.004, 0.754], bevel: 0.012, to: '#f0474b' });
      const pick = [[0.035, 0.05, 0.096, 0.754], [0.075, 0.042, 0.068, 0.752], [0.13, 0.028, 0.042, 0.742], [0.185, 0.002, 0.003, 0.72]];
      loft(b, pick.map(([y, w, l, at]) => loop(w, l, 4, 0.4).map(([x, dz]) => [x, y, dz + at])), RED, { crease: 0.2, tone: (i, j) => (i === 2 ? (j % 2 ? BRIGHT : ['#ffffff', 0.2]) : j % 2 ? '#e8343c' : null) });
      // The label, still on.
      for (const side of [-1, 1]) {
        badge(b, [[-0.024, -0.016], [0.024, -0.016], [0.024, 0.016], [-0.024, 0.016]], 0.0322, '#f4f1e8', { p: [0, 0.004, 0.754], sides: [side] });
        for (const y of [-0.006, 0.006]) badge(b, [[-0.017, -0.0025], [0.017, -0.0025], [0.017, 0.0025], [-0.017, 0.0025]], 0.0328, INK, { p: [0, 0.004 + y, 0.754], sides: [side] });
      }
      b.box(0.02, 0.05, 0.03, '#f2cf9d', { p: [0, 0, 0.822], bevel: 0.004, ink: false });
    },
  },

  pike: {
    draw(b) {
      const PAINT = '#333c55';
      const PAINT_HI = '#56617f';
      const RUST = '#b4602f';
      // A square bar out of somebody's fence, turned on its edge: black paint, and rust where the paint has flaked.
      const flakes = { 1: 0, 4: 2, 6: 3, 9: 1, 12: 0, 13: 2 };
      const cuts = [-0.62, -0.55, -0.49, -0.3, -0.24, -0.1, 0.12, 0.18, 0.3, 0.55, 0.61, 0.78, 0.86, 0.92, 1.0, 1.16];
      loft(b, cuts.map((z) => [[0.0215, 0.0215, z], [-0.0215, 0.0215, z], [-0.0215, -0.0215, z], [0.0215, -0.0215, z]]), PAINT, {
        crease: 0.2, tone: (i, j) => (flakes[i] === j || flakes[i] === j - 1 ? RUST : j === 0 ? PAINT_HI : null),
      });
      for (const z of [0, 0.44]) b.box(0.052, 0.052, 0.2, '#cdc6b4', { p: [0, 0, z], bevel: 0.01, ink: false, to: '#f1ecdf' });
      for (const z of [-0.06, 0, 0.06, 0.38, 0.44, 0.5]) b.box(0.0545, 0.0545, 0.007, '#9d9786', { p: [0, 0, z], r: [0.22, 0, 0], bevel: 0, ink: false });
      // The lump of pavement that came with it.
      const lump = [[-0.72, 0.045], [-0.7, 0.07], [-0.65, 0.08], [-0.6, 0.066], [-0.572, 0.04]];
      loft(b, lump.map(([z, r], i) => Array.from({ length: 7 }, (_, k) => {
        const a = (k / 7) * TAU + i * 0.2;
        const l = r * (0.88 + 0.16 * Math.sin(k * 2.7 + i * 1.9));
        return [Math.cos(a) * l, Math.sin(a) * l, z + 0.012 * Math.sin(k * 3.1 + i)];
      })), '#a7a59e', { crease: 0.15, tone: (i, j) => ((i * 3 + j * 5) % 7 === 0 ? '#7f7d79' : (i + j) % 4 === 0 ? '#c9c6bc' : null) });
      // What is left of the cross rail, torn off on both sides.
      b.box(0.062, 0.062, 0.05, PAINT, { p: [0, 0, 0.9], bevel: 0.008, to: PAINT_HI });
      for (const s of [1, -1]) {
        b.box(0.018, s > 0 ? 0.05 : 0.03, 0.036, PAINT, { p: [0, s * (s > 0 ? 0.053 : 0.044), 0.9], bevel: 0.003 });
        b.box(0.015, 0.008, 0.03, RUST, { p: [0, s * (s > 0 ? 0.081 : 0.062), 0.902], r: [0.35, 0, 0], bevel: 0, ink: false });
      }
      // Two collars, then the spear point: iron paint on the flats, bare metal where it has been sharpened on a kerb.
      for (const [z, r] of [[1.078, 0.036], [1.142, 0.043]]) turned(b, [[z - 0.018, r * 0.7], [z - 0.01, r], [z + 0.01, r], [z + 0.018, r * 0.7]], PAINT_HI, { seg: 8, to: '#8592a9' });
      const half = [[1.15, 0.02], [1.2, 0.05], [1.245, 0.062], [1.31, 0.052], [1.45, 0.024], [1.55, 0]];
      const thick = [[1.15, 0.018], [1.245, 0.02], [1.45, 0.012], [1.55, 0.0005]];
      loft(b, half.map(([z, h]) => {
        const t = along(thick, z);
        const f = (x, y) => [x, y, z];
        return [f(0, h), f(t * 0.6, h * 0.62), f(t, 0), f(t * 0.6, -h * 0.62), f(0, -h), f(-t * 0.6, -h * 0.62), f(-t, 0), f(-t * 0.6, h * 0.62)];
      }), PAINT_HI, { crease: 0.12, tone: (i, j) => (j % 4 === 0 || j % 4 === 3 ? ['#f7faff', 0.3] : i >= 3 ? (j === 1 || j === 6 ? STEEL : DULL) : j === 1 || j === 6 ? '#74809c' : null) });
    },
  },

  bat: {
    draw(b) {
      // Aluminium, once straight. [z, radius]
      const shape = [
        [-0.05, 0.0165], [0.05, 0.0175], [0.12, 0.022], [0.19, 0.031], [0.215, 0.034], [0.235, 0.036], [0.255, 0.038], [0.275, 0.0395], [0.36, 0.044],
        [0.44, 0.046], [0.5, 0.0465], [0.565, 0.045],
      ];
      const dents = [[0.03, -0.04, 0.42, 0.055, 0.02], [-0.045, 0.01, 0.36, 0.045, 0.016], [0.02, 0.045, 0.5, 0.045, 0.015]];
      const hit = new Set();
      loft(b, shape.map(([z, r], i) => Array.from({ length: 14 }, (_, k) => {
        const a = (k / 14) * TAU;
        const p = [Math.cos(a) * r, Math.sin(a) * r, z];
        for (const [x, y, at, wide, deep] of dents) {
          const near = 1 - Math.hypot(p[0] - x, p[1] - y, z - at) / wide;
          if (near <= 0) continue;
          p[0] -= Math.cos(a) * deep * near;
          p[1] -= Math.sin(a) * deep * near;
          if (near > 0.3) hit.add(i * 14 + k);
        }
        return p;
      })), STEEL, {
        crease: 0.5,
        tone: (i, j) => {
          if (i === 4 || i === 6) return RED; // two stripes, never three
          if (hit.has(i * 14 + j) || hit.has((i + 1) * 14 + j)) return '#7d8aa3';
          return j > 1 && j < 5 ? ['#ffffff', 0.15] : j > 8 && j < 12 ? '#97a4bb' : null;
        },
      });
      turned(b, [[0.56, 0.044], [0.568, 0.0475], [0.585, 0.046], [0.597, 0.036], [0.6, 0]], '#2b2735', { seg: 14, to: '#4d4760' });
      // Knob, and a handle wound with somebody's cloth tape.
      turned(b, [[-0.3, 0], [-0.299, 0.026], [-0.29, 0.034], [-0.28, 0.034], [-0.268, 0.021]], '#8d99b1', { seg: 12, to: STEEL });
      const ribs = Array.from({ length: 18 }, (_, i) => [-0.272 + i * 0.0155, i % 2 ? 0.0225 : 0.0255]);
      loft(b, ribs.map(([z, r], i) => loop(r * 2, r * 2.1, 9, 1).map(([x, y]) => [x, y, z + y * 0.25])), '#2458c9', { crease: 0.2, tone: (i) => (i % 2 ? '#4a86f0' : null) });
      patch(b, [[0.026, 0.004, -0.02], [0.03, -0.018, 0.0], [0.024, -0.03, -0.012], [0.024, -0.012, -0.03]], '#4a86f0');
    },
  },

  umbrella: {
    joints: [[0, 0, 0], [0, 0, 0.78], [0, 0, 0.78], [0, 0, 0.78]], // furled, open cloth, open frame: all hang from the top
    spare: [2, 3],
    draw(b) {
      // The handle is a duck. It has seen things.
      b.pipe([[0, 0, 0.1], [0, 0, 0.02], [0, 0, -0.045], [0, -0.004, -0.09]], 0.0165, '#a4622c', { seg: 7, sides: 8, to: '#d48c49' });
      b.torus(0.0195, 0.0065, '#fbf7ee', { p: [0, -0.001, -0.058], seg: 10, tseg: 5, ink: false });
      b.ball(0.036, '#17805a', { p: [0, -0.012, -0.102], s: [0.92, 1.08, 1], seg: 12, to: '#35bd84' });
      loft(b, [[-0.036, 0.034, 0.026, -0.1], [-0.056, 0.036, 0.02, -0.104], [-0.082, 0.045, 0.013, -0.109], [-0.094, 0.034, 0.006, -0.112]].map(([y, w, h, z]) => loop(w, h, 8, 0.8).map(([x, dz]) => [x, y, z + dz])), '#f59a1c', { crease: 0.5, tone: (i, j) => (j < 4 ? null : '#ffc23a') });
      for (const s of [1, -1]) {
        b.ball(0.0115, '#ffffff', { p: [s * 0.0275, -0.024, -0.118], seg: 7, ink: false });
        b.ball(0.0065, INK, { p: [s * 0.0345, -0.028, -0.123], seg: 6, ink: false });
      }
      b.cyl(0.0185, 0.0185, 0.03, BRASS, { p: [0, 0, 0.108], r: ALONG, seg: 8, to: BRASS_HI });
      b.cyl(0.0095, 0.0095, 0.7, '#8592a9', { p: [0, 0, 0.45], r: ALONG, seg: 6 });
      turned(b, [[0.765, 0.0145], [0.79, 0.0145], [0.797, 0.0105], [0.835, 0.0075], [0.86, 0.0008]], BRIGHT, { seg: 8 });
      // Furled the way it always is: nearly. Pleats wound round the stick, roses on the outside, an elastic strap.
      const furl = [[0.158, 0.036], [0.18, 0.043], [0.26, 0.05], [0.4, 0.045], [0.58, 0.032], [0.71, 0.02], [0.785, 0.0125]];
      const fold = (i, z, r) => {
        const a = (i / 16) * TAU + z * 2.6;
        return [Math.cos(a) * r, Math.sin(a) * r, z];
      };
      loft(b, furl.map(([z, r]) => Array.from({ length: 16 }, (_, i) => fold(i, z - (i % 2 || z > 0.16 ? 0 : 0.014), i % 2 ? r * 0.68 : r))), CANVAS, {
        crease: 0.2, bone: 1, tone: (i, j) => (i < 0 ? CANVAS_LO : j % 2 ? CANVAS_HI : null),
      });
      for (const [i, z, size] of [[0, 0.22, 0.03], [4, 0.25, 0.026], [8, 0.2, 0.028], [12, 0.24, 0.026], [2, 0.42, 0.028], [6, 0.45, 0.024], [10, 0.4, 0.028], [14, 0.44, 0.024], [0, 0.56, 0.02], [8, 0.56, 0.02], [4, 0.6, 0.018], [12, 0.6, 0.018]]) {
        const r = along(furl, z);
        const a = (i / 16) * TAU + z * 2.6;
        const on = (u, v, l) => [Math.cos(a) * (r + l) - Math.sin(a) * u, Math.sin(a) * (r + l) + Math.cos(a) * u, z + v];
        rose(b, on, size, 1);
      }
      b.cyl(0.0465, 0.0495, 0.018, '#c93a6e', { p: [0, 0, 0.33], r: [Math.PI / 2 + 0.2, 0, 0], seg: 10, bone: 1, ink: false });
      b.cyl(0.01, 0.01, 0.01, BRASS_HI, { p: [-0.049, 0.004, 0.33], r: ACROSS, seg: 8, bone: 1, ink: false });
      cloth(b, 2);
      frame(b, 3);
    },
  },

  trimmer: {
    joints: [[0, 0, 0], [0, -0.012, 0.61], [-0.03, -0.158, -0.2]], // the disc and the fuel gauge
    draw(b) {
      const ORANGE = '#ff7d1e';
      const GREY = '#5a5870';
      // Engine: an orange shell with a dark cowl over the back, slung under the hands.
      bar(b, [[-0.198, -0.075, -0.15, 0.1], [-0.18, -0.055, -0.18, 0.145], [-0.06, -0.05, -0.19, 0.16], [0.1, -0.052, -0.18, 0.15], [0.17, -0.045, -0.15, 0.125], [0.23, -0.03, -0.1, 0.085]], '#d9560d', { to: ORANGE, square: 0.45, crease: 0.45 });
      bar(b, [[-0.186, -0.05, -0.172, 0.152], [-0.17, -0.044, -0.183, 0.166], [-0.035, -0.041, -0.196, 0.176], [-0.02, -0.05, -0.186, 0.165]], '#2f2d3a', { to: GREY, square: 0.45, crease: 0.45 });
      for (let i = 0; i < 4; i++) badge(b, [[-0.006, -0.035], [0.006, -0.035], [0.006, 0.035], [-0.006, 0.035]], 0.0885, INK, { p: [0, -0.115, -0.14 + i * 0.024], turn: -0.25, sides: [1] });
      badge(b, [[-0.05, -0.02], [0.05, -0.02], [0.05, 0.02], [-0.05, 0.02]], 0.0805, '#f4f1e8', { p: [0, -0.105, 0.05] });
      for (const y of [-0.008, 0.008]) badge(b, [[-0.042, -0.0045], [0.042, -0.0045], [0.042, 0.0045], [-0.042, 0.0045]], 0.0812, INK, { p: [0, -0.105 + y, 0.05] });
      // Pull cord on the right flank, exhaust on the left.
      b.cyl(0.044, 0.05, 0.022, '#2f2d3a', { p: [-0.092, -0.118, -0.1], r: ACROSS, seg: 12, to: GREY });
      b.cyl(0.013, 0.013, 0.012, BRASS, { p: [-0.106, -0.118, -0.1], r: ACROSS, seg: 6, ink: false });
      b.box(0.018, 0.018, 0.075, RED, { p: [-0.103, -0.062, -0.062], r: [0.5, 0, 0], bevel: 0.006 });
      b.cyl(0.013, 0.015, 0.05, DULL, { p: [0.09, -0.15, -0.06], r: [0, 0, 1.9], seg: 7 });
      // Rear rail and front hoop: the two hands hold these.
      b.pipe([[0, -0.065, -0.175], [0, -0.012, -0.12], [0, 0, -0.06], [0, 0, 0.06], [0, 0, 0.14], [0, -0.012, 0.185], [0, -0.05, 0.205]], 0.0185, '#2f2d3a', { seg: 13, sides: 7, to: GREY });
      b.torus(0.094, 0.0125, '#2f2d3a', { p: [0, -0.094, 0.14], arc: Math.PI, seg: 10, tseg: 6 });
      b.box(0.014, 0.02, 0.05, RED, { p: [0, -0.022, 0.028], bevel: 0.004, ink: false });
      // The arm out to the disc, on the right of it, with the belt inside.
      const arm = [[0.16, -0.05], [0.3, -0.035], [0.6, 0.018], [0.632, 0.008], [0.642, -0.014], [0.628, -0.036], [0.6, -0.044], [0.3, -0.105], [0.16, -0.12]];
      b.slab(arm.map(([z, y]) => [z, y]), 0.03, '#f4f1e8', { r: SIDE, p: [-0.04, 0, 0], bevel: 0.006 });
      badge(b, [[0.24, -0.086], [0.52, -0.036], [0.52, -0.018], [0.24, -0.054]], 0.0565, ORANGE, { sides: [-1] });
      // Disc: a dark wheel with a bright, gappy rim. The gaps and the label are what one sees turning.
      const N = 40;
      const [CY, CZ, R] = [-0.012, 0.61, 0.25];
      const rim = Array.from({ length: N }, (_, i) => {
        const a = (i / N) * TAU;
        const r = i % 4 === 3 ? R - 0.022 : R;
        return [CZ + Math.cos(a) * r, CY + Math.sin(a) * r];
      });
      b.slab(rim, 0.011, STEEL, { r: SIDE, bone: 1 });
      for (const s of [1, -1]) {
        const wedge = (r0, r1, a0, a1, x, color) => {
          const n = Math.max(2, Math.round((a1 - a0) / 0.4));
          const arc = (r, i) => [s * x, CY + Math.sin(a0 + ((a1 - a0) * i) / n) * r, CZ + Math.cos(a0 + ((a1 - a0) * i) / n) * r];
          for (let i = 0; i < n; i++) {
            const quad = [arc(r0, i), arc(r1, i), arc(r1, i + 1), arc(r0, i + 1)];
            patch(b, s > 0 ? quad.reverse() : quad, color, { bone: 1 });
          }
        };
        for (let i = 0; i < 4; i++) wedge(0.075, 0.2, (i * TAU) / 4, ((i + 1) * TAU) / 4, 0.0062, i % 2 ? '#454b60' : '#666f87');
        wedge(0.03, 0.09, 0, TAU / 2, 0.0074, '#ffd21f');
        wedge(0.03, 0.09, TAU / 2, TAU, 0.0074, RED);
      }
      b.cyl(0.036, 0.036, 0.03, DULL, { p: [0, CY, CZ], r: ACROSS, seg: 10, bone: 1, to: BRIGHT });
      b.cyl(0.018, 0.018, 0.09, IRON, { p: [-0.012, CY, CZ], r: ACROSS, seg: 6, flat: true, to: STEEL });
      // Guard over the back of the disc, hazard stripes on its rim.
      const span = [1.35, 1.75, 2.15, 2.55, 2.95, 3.35, 3.7];
      loft(b, span.map((a) => {
        const at = (r, x) => [x, CY + Math.sin(a) * r, CZ + Math.cos(a) * r];
        return [at(0.2, 0.021), at(0.274, 0.021), at(0.274, -0.021), at(0.2, -0.021), at(0.2, -0.013), at(0.262, -0.013), at(0.262, 0.013), at(0.2, 0.013)];
      }), '#c94f0c', { crease: 0.5, tone: (i, j) => (j === 1 ? (i % 2 ? INK : '#ffcf2e') : j === 0 || j === 2 ? ORANGE : null) });
      // Fuel gauge on the back, where its owner can see it.
      b.box(0.036, 0.086, 0.008, '#1d1b26', { p: [-0.03, -0.115, -0.2], bevel: 0.003 });
      b.box(0.02, 0.074, 0.006, '#ffe14a', { p: [-0.03, -0.115, -0.2045], bevel: 0, ink: false, glow: 1, bone: 2 });
    },
  },

  pistol: {
    ink: 0.0085,
    joints: [[0, 0, 0], [0, 0.05, 0.082], [0, 0.05, -0.022]], // cylinder, hammer
    draw(b) {
      const PLATE = '#8d99b1';
      // Barrel with a rib along the top, a foresight and a dark bore.
      b.cyl(0.022, 0.0235, 0.142, PLATE, { p: [0, 0.05, 0.19], r: ALONG, seg: 8, flat: true, to: STEEL });
      b.cyl(0.0265, 0.0265, 0.022, BRIGHT, { p: [0, 0.05, 0.248], r: ALONG, seg: 8, flat: true });
      b.cyl(0.0145, 0.0145, 0.003, '#0e0d14', { p: [0, 0.05, 0.2608], r: ALONG, seg: 8, ink: false });
      b.box(0.016, 0.014, 0.16, BRIGHT, { p: [0, 0.077, 0.182], bevel: 0.003, ink: false });
      b.slab([[0.212, 0.08], [0.252, 0.08], [0.245, 0.102], [0.23, 0.099]], 0.011, IRON, { r: SIDE });
      bar(b, [[0.112, 0.036, 0.004, 0.028], [0.16, 0.034, 0.012, 0.024], [0.2, 0.034, 0.024, 0.016]], PLATE, { square: 0.4 });
      // Frame round the cylinder.
      bar(b, [[-0.045, 0.082, 0.05, 0.022], [-0.03, 0.095, 0.03, 0.03], [0.0, 0.1, 0.02, 0.03], [0.03, 0.104, 0.012, 0.03], [0.045, 0.103, 0.002, 0.03]], '#76829b', { square: 0.45, to: STEEL });
      bar(b, [[0.04, 0.105, 0.09, 0.022], [0.122, 0.093, 0.079, 0.022]], STEEL, { square: 0.4 });
      bar(b, [[0.0, 0.012, -0.008, 0.028], [0.12, 0.012, -0.004, 0.028]], PLATE, { square: 0.4 });
      b.cyl(0.035, 0.039, 0.012, STEEL, { p: [0, 0.05, 0.043], r: ALONG, seg: 12 });
      // Six flutes and six chambers.
      const drum = (z, r, deep) => Array.from({ length: 18 }, (_, i) => {
        const a = (i / 18) * TAU + 0.17;
        const l = i % 3 === 2 ? r - deep : r;
        return [Math.cos(a) * l, 0.05 + Math.sin(a) * l, z];
      });
      loft(b, [drum(0.05, 0.037, 0), drum(0.054, 0.041, 0), drum(0.072, 0.041, 0), drum(0.08, 0.041, 0.01), drum(0.108, 0.041, 0.011), drum(0.114, 0.037, 0.01)], '#a7b3c8', {
        bone: 1, crease: 0.35, tone: (i, j) => (i === 3 && j % 3 ? '#5c667d' : i === -2 ? DULL : i < 2 ? BRIGHT : null),
      });
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU + 0.35;
        b.cyl(0.0085, 0.0085, 0.002, '#15131d', { p: [Math.cos(a) * 0.0235, 0.05 + Math.sin(a) * 0.0235, 0.1148], r: ALONG, seg: 6, ink: false, bone: 1 });
      }
      b.slab([[-0.012, 0.03], [0.012, 0.036], [0.006, 0.062], [-0.014, 0.078], [-0.034, 0.08], [-0.03, 0.068], [-0.018, 0.058]].map(([z, y]) => [z - 0.03, y + 0.022]), 0.013, IRON, { r: SIDE, bone: 2 });
      // Trigger, guard, and a grip that is more tape than wood. The front of the barrel has lost its bluing.
      b.pipe([[0, -0.002, 0.098], [0, -0.032, 0.09], [0, -0.043, 0.064], [0, -0.034, 0.038], [0, -0.022, 0.016]], 0.0055, PLATE, { seg: 8, sides: 5 });
      b.box(0.008, 0.03, 0.008, IRON, { p: [0, -0.017, 0.066], r: [0.35, 0, 0], bevel: 0, ink: false });
      const hold = [[0.03, 0.03, -0.044, 0.03], [0.0, 0.024, -0.032, 0.036], [-0.04, 0.012, -0.036, 0.04], [-0.08, 0.002, -0.052, 0.044], [-0.112, -0.006, -0.077, 0.047], [-0.122, -0.014, -0.072, 0.036]];
      grip(b, hold, '#6d3a1f', { to: WALNUT_HI, crease: 0.5 });
      const up = [...hold].reverse();
      for (let i = 0; i < 5; i++) {
        const y = -0.016 - i * 0.018;
        const fat = 0.004 + (i % 2) * 0.0015;
        grip(b, [y - 0.0175, y].map((v) => [v, along(up, v) + fat, along(up, v, 2) - fat, along(up, v, 3) + fat * 1.6]), i % 2 ? '#e9e4d6' : '#cfc8b6', { ink: false, crease: 0.5 });
      }
      badge(b, [[-0.02, -0.012], [0.004, -0.008], [0.016, 0.004], [-0.006, 0.01]], 0.0245, '#b4602f', { p: [0, 0.052, 0.18], sides: [-1] });
    },
  },

  shotgun: {
    ink: 0.0095,
    joints: [[0, 0, 0], [-0.04, 0.025, 0.045], [-0.04, 0.025, 0.078], [0, 0.06, -0.02]], // two spare shells, the hammers
    draw(b) {
      const HI = '#7b869f';
      for (const [x, tilt] of [[0.027, 0.1], [-0.027, -0.06]]) {
        b.cyl(0.0255, 0.0265, 0.37, BLUED, { p: [x, 0.04, 0.275], r: ALONG, seg: 10, to: HI });
        // Sawn off by hand: raw metal, and neither barrel quite square.
        b.cyl(0.0275, 0.0275, 0.016, BRIGHT, { p: [x, 0.04, 0.463], r: [Math.PI / 2 + tilt, 0, tilt * 0.6], seg: 10 });
        b.cyl(0.02, 0.02, 0.003, '#0e0d14', { p: [x, 0.04 - tilt * 0.008, 0.4715], r: [Math.PI / 2 + tilt, 0, tilt * 0.6], seg: 10, ink: false });
      }
      b.box(0.014, 0.012, 0.34, HI, { p: [0, 0.064, 0.28], bevel: 0.002, ink: false });
      b.ball(0.008, BRASS_HI, { p: [0, 0.073, 0.445], seg: 6, ink: false });
      // Silver action with a scroll engraved on it.
      bar(b, [[-0.05, 0.058, -0.004, 0.036], [-0.02, 0.07, -0.012, 0.052], [0.05, 0.074, -0.022, 0.062], [0.105, 0.071, -0.016, 0.064], [0.112, 0.064, -0.01, 0.056]], '#a2aec3', { square: 0.42, to: BRIGHT });
      badge(b, star(4, 0.022, 0.4), 0.0312, '#6c7790', { p: [0, 0.024, 0.026], sides: [1] });
      badge(b, star(4, 0.012, 0.4), 0.0322, '#6c7790', { p: [0, 0.024, 0.064], sides: [1] });
      for (const x of [0.017, -0.017]) b.slab([[-0.03, 0.058], [-0.008, 0.062], [-0.01, 0.084], [-0.032, 0.1], [-0.05, 0.098], [-0.03, 0.082]], 0.011, IRON, { p: [x, 0, 0], r: SIDE, bone: 3 });
      b.pipe([[0, -0.016, 0.092], [0, -0.046, 0.082], [0, -0.053, 0.05], [0, -0.038, 0.014], [0, -0.012, -0.012]], 0.0052, BLUED, { seg: 8, sides: 5 });
      for (const z of [0.05, 0.068]) b.box(0.007, 0.028, 0.007, BRASS, { p: [0, -0.03, z], r: [0.4, 0, 0], bevel: 0, ink: false });
      // Two shells in a clip on the flank: the ones not yet up the spout.
      for (const [bone, z] of [[1, 0.045], [2, 0.078]]) {
        b.cyl(0.0125, 0.0125, 0.042, RED, { p: [-0.043, 0.03, z], seg: 8, bone, to: '#f2585c' });
        b.cyl(0.0138, 0.0138, 0.016, BRASS_HI, { p: [-0.043, 0.005, z], seg: 8, bone });
      }
      // Walnut: a fat fore-end and what the hacksaw left of the stock, bound up with tape.
      bar(b, [[0.125, 0.036, -0.012, 0.062], [0.145, 0.034, -0.03, 0.072], [0.24, 0.032, -0.04, 0.074], [0.33, 0.032, -0.032, 0.068], [0.355, 0.034, -0.006, 0.054]], '#6d3a1f', { to: WALNUT_HI, crease: 0.5 });
      const stock = [[-0.04, 0.05, -0.02, 0.04], [-0.085, 0.03, -0.044, 0.044], [-0.135, -0.004, -0.088, 0.05], [-0.2, -0.05, -0.142, 0.054]];
      bar(b, stock, '#6d3a1f', { to: WALNUT_HI, crease: 0.5, tone: (i, j) => (i === -1 ? (j % 2 ? '#e8bd84' : '#d7a767') : null) });
      bar(b, [[-0.115, 0.014, -0.074, 0.0525], [-0.158, -0.017, -0.111, 0.0555]], '#8e98ab', { ink: false, to: '#d3dae6' });
      bar(b, [[-0.132, 0.0025, -0.0885, 0.0545], [-0.14, -0.0035, -0.0955, 0.0552]], '#6c7790', { ink: false });
    },
  },

  smg: {
    ink: 0.0095,
    joints: [[0, 0, 0], [0, 0.079, 0.13]], // the bolt
    draw(b) {
      const HI = '#8490a9';
      // A box with a barrel in it.
      b.box(0.058, 0.074, 0.36, '#4b546b', { p: [0, 0.036, 0.09], bevel: 0.007, to: HI });
      b.box(0.062, 0.02, 0.35, '#353c50', { p: [0, 0.006, 0.09], bevel: 0.004, ink: false });
      badge(b, [[-0.034, -0.012], [0.034, -0.012], [0.034, 0.012], [-0.034, 0.012]], 0.0297, INK, { p: [0, 0.047, 0.1], sides: [-1] });
      for (let i = 0; i < 4; i++) badge(b, [[-0.005, -0.016], [0.005, -0.016], [0.005, 0.016], [-0.005, 0.016]], 0.0297, '#353c50', { p: [0, 0.045, 0.19 + i * 0.019], turn: -0.3 });
      turned(b, [[0.262, 0.022], [0.275, 0.026], [0.3, 0.026], [0.31, 0.019], [0.4, 0.0185]], '#626d86', { p: [0, 0.03, 0], seg: 9 });
      b.cyl(0.0255, 0.0255, 0.066, '#525b73', { p: [0, 0.03, 0.427], r: ALONG, seg: 8, flat: true, to: STEEL });
      b.cyl(0.0145, 0.0145, 0.003, '#0e0d14', { p: [0, 0.03, 0.4608], r: ALONG, seg: 8, ink: false });
      b.slab([[0.232, 0.07], [0.262, 0.07], [0.255, 0.098], [0.244, 0.098]], 0.012, IRON, { r: SIDE });
      for (const x of [0.014, -0.014]) b.slab([[-0.08, 0.07], [-0.045, 0.07], [-0.055, 0.092], [-0.08, 0.092]], 0.008, IRON, { p: [x, 0, 0], r: SIDE });
      b.box(0.016, 0.004, 0.13, INK, { p: [0, 0.0735, 0.105], bevel: 0, ink: false });
      b.box(0.026, 0.028, 0.022, BRASS, { p: [0, 0.084, 0.13], bevel: 0.005, bone: 1 });
      // The hand holds the grip; the long magazine goes up through it.
      grip(b, [[0.004, 0.036, -0.036, 0.042], [-0.04, 0.03, -0.04, 0.043], [-0.1, 0.026, -0.044, 0.045], [-0.114, 0.026, -0.042, 0.041]], '#2b2735', { square: 0.35, to: '#4d4760' });
      b.group([0, -0.105, -0.009], [0.06, 0, 0], () => {
        b.box(0.026, 0.17, 0.046, DULL, { p: [0, -0.085, 0], bevel: 0.004, to: STEEL });
        b.box(0.032, 0.016, 0.054, IRON, { p: [0, -0.17, 0], bevel: 0.004 });
        for (const y of [-0.045, -0.08, -0.115]) for (const s of [1, -1]) b.box(0.002, 0.012, 0.014, INK, { p: [s * 0.0135, y, 0], bevel: 0, ink: false });
        b.box(0.031, 0.036, 0.05, '#ff4f9a', { p: [0, -0.142, 0], r: [0.06, 0, 0], bevel: 0.003, ink: false });
      });
      b.pipe([[0, -0.002, 0.1], [0, -0.034, 0.096], [0, -0.044, 0.07], [0, -0.034, 0.036]], 0.0055, IRON, { seg: 7, sides: 5 });
      b.box(0.008, 0.028, 0.008, STEEL, { p: [0, -0.018, 0.066], r: [0.35, 0, 0], bevel: 0, ink: false });
      // Front handle: the end of a broom, taped on.
      grip(b, [[-0.002, 0.262, 0.216, 0.042], [-0.03, 0.258, 0.222, 0.034], [-0.1, 0.258, 0.222, 0.034], [-0.112, 0.252, 0.228, 0.026]], '#a4622c', { to: '#e0a05e' });
      b.box(0.066, 0.092, 0.03, '#b9c2d1', { p: [0, 0.034, 0.24], bevel: 0.006, ink: false, to: '#e4e9f2' });
      // A wire stock, bent straight again after an accident.
      for (const x of [0.021, -0.021]) b.pipe([[x, 0.034, -0.085], [x, 0.03, -0.19], [x * 1.1, 0.012, -0.287]], 0.0075, IRON, { seg: 4, sides: 5, to: STEEL });
      bar(b, [[-0.3, 0.036, -0.062, 0.05], [-0.28, 0.038, -0.064, 0.056]], '#2b2735', { to: '#4d4760', square: 0.45 });
    },
  },

  musket: {
    ink: 0.0095,
    lies: 0.115,
    // Two halves of the string, hung from the ends of the limbs, and the bolt.
    joints: [[0, 0, 0], [NOCK.x, NOCK.y, NOCK.z], [-NOCK.x, NOCK.y, NOCK.z], [0, NOCK.y, NOCK.nut]],
    draw(b) {
      const BODY = '#454a63';
      const BODY_HI = '#6f7796';
      // Stock: a cheek piece on two struts, a grip, a rail with a groove for the bolt.
      const rail = [[-0.2, 0.024, -0.02, 0.04], [-0.06, 0.026, -0.034, 0.046], [0.1, 0.026, -0.036, 0.05], [0.2, 0.026, -0.028, 0.046], [0.5, 0.026, -0.022, 0.042], [0.73, 0.024, -0.018, 0.04]];
      bar(b, rail, BODY, { to: BODY_HI, crease: 0.5, square: 0.45 });
      bar(b, [[-0.45, 0.03, -0.12, 0.044], [-0.425, 0.034, -0.124, 0.05], [-0.4, 0.03, -0.112, 0.042]], '#2b2735', { to: '#4d4760' });
      bar(b, [[-0.42, 0.034, -0.012, 0.036], [-0.3, 0.036, -0.012, 0.038], [-0.18, 0.026, -0.018, 0.038]], BODY, { to: BODY_HI, crease: 0.5 });
      bar(b, [[-0.42, -0.078, -0.11, 0.028], [-0.3, -0.056, -0.09, 0.028], [-0.16, -0.012, -0.046, 0.03]], BODY, { to: BODY_HI, crease: 0.5 });
      grip(b, [[0.0, 0.028, -0.034, 0.036], [-0.05, 0.014, -0.04, 0.04], [-0.1, 0.002, -0.058, 0.042], [-0.115, -0.01, -0.054, 0.034]], '#2b2735', { to: '#4d4760' });
      b.pipe([[0, -0.03, 0.105], [0, -0.056, 0.09], [0, -0.056, 0.055], [0, -0.034, 0.03]], 0.0055, IRON, { seg: 7, sides: 5 });
      b.box(0.008, 0.026, 0.008, RED, { p: [0, -0.042, 0.066], r: [0.35, 0, 0], bevel: 0, ink: false });
      b.box(0.012, 0.004, 0.52, INK, { p: [0, 0.0262, 0.46], bevel: 0, ink: false });
      // The lock that holds the string, and hazard tape where the other hand goes.
      b.box(0.046, 0.026, 0.075, IRON, { p: [0, 0.033, 0.11], bevel: 0.006, to: STEEL });
      for (let i = 0; i < 6; i++) bar(b, [[0.28 + i * 0.026, 0.0235, -0.0315, 0.05], [0.306 + i * 0.026, 0.0235, -0.0315, 0.05]], i % 2 ? '#2b2735' : '#e4f222', { ink: false, square: 0.45 });
      // Limbs of red fibreglass, swept back, a wheel at each end.
      b.box(0.1, 0.05, 0.05, IRON, { p: [0, 0.008, 0.71], bevel: 0.008, to: STEEL });
      for (const s of [1, -1]) {
        const limb = [[0.035, 0.725, 0.05, 0.024], [0.12, 0.712, 0.052, 0.021], [0.2, 0.65, 0.046, 0.018], [0.25, 0.575, 0.038, 0.016], [NOCK.x + 0.004, 0.5, 0.032, 0.015]];
        loft(b, limb.map(([x, z, h, t], i) => {
          const turn = [0, 0.35, 0.85, 1.15, 1.3][i];
          return loop(t, h, 6, 0.6).map(([a, y]) => [s * (x + a * Math.sin(turn)), 0.012 + y, z + a * Math.cos(turn)]);
        }), RED, { crease: 0.6, tone: (i, j) => (i === 1 ? '#f4f1e8' : j === 1 ? '#ff6a63' : null) });
        b.cyl(0.019, 0.019, 0.018, DULL, { p: [s * NOCK.x, NOCK.y, NOCK.z], seg: 9, to: BRIGHT });
        b.pipe([[s * NOCK.x, NOCK.y, NOCK.z], [0, NOCK.y, NOCK.nut]], 0.0052, '#fbf7ee', { seg: 1, sides: 4, bone: s > 0 ? 1 : 2, glow: 0.3 });
      }
      drawBolt(b, { p: [0, NOCK.y + 0.004, NOCK.nut], bone: 3 });
      // A foot stirrup, and because bolts run out, a kitchen knife on the end.
      b.pipe([[0.03, -0.006, 0.735], [0.044, -0.006, 0.77], [0.02, -0.006, 0.795], [-0.02, -0.006, 0.795], [-0.044, -0.006, 0.77], [-0.03, -0.006, 0.735]], 0.006, DULL, { seg: 10, sides: 5, to: STEEL });
      const blade = [[0.7, 0.0, -0.034, -0.036], [0.84, 0.0, -0.034, -0.038], [0.9, -0.002, -0.026, -0.03], [0.95, -0.008, -0.0095, -0.01]];
      loft(b, blade.map(([z, top, low, edge], i) => {
        const t = i === 3 ? 0.0004 : 0.0075;
        return [[t, top, z], [-t, top, z], [-t * 0.9, low + 0.009, z], [0, edge, z], [t * 0.9, low + 0.009, z]];
      }), STEEL, { crease: 0.2, tone: (i, j) => (j === 2 || j === 3 ? ['#ffffff', 0.3] : j === 0 ? DULL : BRIGHT) });
      for (const [z, tilt] of [[0.7, 0.1], [0.745, -0.12]]) b.box(0.046, 0.054, 0.028, '#c3cbd8', { p: [0, -0.006, z], r: [tilt, 0, 0], bevel: 0.008, ink: false, to: '#eef1f6' });
    },
  },

  rocket: {
    joints: [[0, 0, 0], [0, 0.05, 0.5], [0.004, 0.062, -0.41]], // the firework, the spark
    draw(b) {
      const PIPE = '#8a93a6';
      const R = 0.068;
      // A length of drainpipe with its socket, still wearing the brackets that held it to the wall.
      const Y = 0.05;
      const tube = [[-0.33, 0.052], [-0.33, 0.066], [-0.322, 0.07], [-0.265, 0.07], [-0.262, R], [0.47, R], [0.473, 0.071], [0.532, 0.071], [0.54, 0.067], [0.538, 0.056], [0.4, 0.054]];
      loft(b, tube.map(([z, r]) => Array.from({ length: 14 }, (_, i) => [Math.cos((i / 14) * TAU) * r, Y + Math.sin((i / 14) * TAU) * r, z])), PIPE, {
        crease: 0.55,
        tone: (i, j) => {
          if (i >= 8 || i === -2) return i === 8 ? '#5d6579' : '#2b2735';
          if (i <= 2 || (i >= 5 && i <= 7)) return j < 7 ? '#c9d0dc' : '#9aa3b6';
          return i === -1 ? '#2b2735' : j > 1 && j < 5 ? '#c9d0dc' : j > 8 && j < 12 ? '#6b7489' : null;
        },
      });
      for (const z of [-0.18, 0.36]) {
        b.cyl(0.0765, 0.0765, 0.03, IRON, { p: [0, Y, z], r: ALONG, seg: 14, to: DULL });
        b.box(0.03, 0.026, 0.028, IRON, { p: [0.082, Y, z], bevel: 0.005 });
        b.cyl(0.009, 0.009, 0.036, BRASS_HI, { p: [0.088, Y, z], r: ACROSS, seg: 6, ink: false });
      }
      // The label off the box: a big star on yellow, both sides, a bit crooked.
      const on = (turn, z, lift) => ([u, v]) => [Math.cos(turn + v / R) * (R + lift), Y + Math.sin(turn + v / R) * (R + lift), z + u];
      for (const [turn, tilt] of [[Math.PI, 0.09], [0, -0.07]]) {
        for (let i = 0; i < 4; i++) {
          const [v0, v1] = [-0.05 + i * 0.025, -0.025 + i * 0.025];
          patch(b, [[-0.075 + v0 * tilt * 4, v0], [0.075 + v0 * tilt * 4, v0], [0.075 + v1 * tilt * 4, v1], [-0.075 + v1 * tilt * 4, v1]].map(on(turn, 0.1, 0.003)).reverse(), '#ffd83d');
        }
        patch(b, star(7, 0.047, 0.5, 0.2).map(on(turn, 0.1, 0.007)).reverse(), RED, { mid: on(turn, 0.1, 0.008)([0, 0]) });
        patch(b, star(7, 0.02, 0.5, 0.2).map(on(turn, 0.1, 0.01)).reverse(), '#fff3dc', { mid: on(turn, 0.1, 0.011)([0, 0]) });
      }
      // Blue touch paper, twisted to a wick. Light it and retire immediately.
      turned(b, [[-0.41, 0.006], [-0.395, 0.012], [-0.362, 0.018], [-0.33, 0.05]], '#5db7f2', { p: [0, Y, 0], seg: 9, flat: true, to: '#8fd4ff' });
      b.ball(0.0135, '#ffb52e', { p: [0.002, 0.052, -0.4065], seg: 6, glow: 1.6, bone: 2, ink: false });
      // Two blocks of broom handle and a roll of silver tape.
      grip(b, [[0.0, 0.03, -0.03, 0.036], [-0.05, 0.022, -0.034, 0.038], [-0.1, 0.014, -0.046, 0.04], [-0.112, 0.006, -0.04, 0.03]], '#8a4820', { to: '#d68a4a' });
      grip(b, [[0.0, 0.244, 0.196, 0.036], [-0.09, 0.246, 0.194, 0.038], [-0.1, 0.24, 0.2, 0.03]], '#8a4820', { to: '#d68a4a' });
      for (const [z0, z1, tilt] of [[-0.035, 0.03, 0.12], [0.19, 0.25, -0.1]]) {
        loft(b, [z0, z1].map((z) => Array.from({ length: 14 }, (_, i) => [Math.cos((i / 14) * TAU) * 0.0745, Y + Math.sin((i / 14) * TAU) * 0.0745, z + Math.sin((i / 14) * TAU) * 0.07 * tilt])), '#8f9ab0', { caps: false, crease: 0.6, ink: false, tone: (i, j) => (j % 5 === 1 ? '#dfe5ee' : null) });
      }
      // A cheap pink lighter for a trigger.
      b.box(0.018, 0.045, 0.026, '#ff5fa8', { p: [-0.0, -0.028, 0.05], bevel: 0.006, to: '#ff9ccb' });
      // The firework itself, in its best stripes.
      const nose = [[0.42, 0.048], [0.555, 0.048], [0.558, 0.058], [0.575, 0.055], [0.6, 0.044], [0.632, 0.026], [0.66, 0.001]];
      loft(b, nose.map(([z, r]) => Array.from({ length: 12 }, (_, i) => [Math.cos((i / 12) * TAU + z * 9) * r, Y + Math.sin((i / 12) * TAU + z * 9) * r, z])), '#e8343c', { crease: 0.5, bone: 1, tone: (i, j) => (i < 2 ? '#ffd83d' : j % 4 < 2 ? '#fff3dc' : null) });
    },
  },

  kettle: {
    joints: [[0, 0, 0], [0, -0.1, 0], [0, -0.225, 0], WHISTLE, WHISTLE, WHISTLE], // lid, heat, three puffs of steam
    spare: [2, 3, 4, 5],
    draw(b) {
      // Everything hangs from the handle: the hand is at the origin.
      const dents = [[-0.115, -0.17, 0.045, 0.05, 0.018], [0.1, -0.19, -0.06, 0.045, 0.014], [-0.07, -0.21, -0.09, 0.04, 0.012]];
      const dent = ([x, y, z]) => {
        for (const [dx, dy, dz, r, deep] of dents) {
          const k = 1 - Math.hypot(x - dx, y - dy, z - dz) / r;
          if (k > 0) {
            const l = Math.hypot(x, z) || 1;
            x -= (x / l) * deep * k;
            z -= (z / l) * deep * k;
          }
        }
        return [x, y, z];
      };
      const spin = (rows, n, k = 1) => rows.map(([y, r]) => Array.from({ length: n }, (_, i) => dent([Math.cos((i / n) * TAU) * r * k, y, Math.sin((i / n) * TAU) * r * k])));
      const pot = [[-0.252, 0.104], [-0.244, 0.117], [-0.228, 0.121], [-0.2, 0.119], [-0.168, 0.111], [-0.138, 0.094], [-0.116, 0.07], [-0.108, 0.06]];
      loft(b, spin(pot, 16), '#a9b5c9', {
        crease: 0.6,
        tone: (i, j) => (i === 0 ? '#6d5a4c' : i === 1 ? '#8a94a8' : i === -1 ? '#4d4a55' : i >= 5 ? BRIGHT : j === 9 || j === 11 ? BRIGHT : null),
      });
      // Lid with a red knob.
      loft(b, spin([[-0.112, 0.064], [-0.104, 0.066], [-0.093, 0.05], [-0.085, 0.02]], 12), STEEL, { crease: 0.5, bone: 1, tone: (i) => (i === 1 ? BRIGHT : null) });
      b.ball(0.0185, RED, { p: [0, -0.071, 0], seg: 8, bone: 1, to: '#f2585c' });
      // Spout with a red whistle, and a hoop handle with a black grip.
      const spout = [[0.085, -0.205, 0.036], [0.115, -0.178, 0.03], [0.133, -0.138, 0.022], [0.141, -0.105, 0.0185]];
      loft(b, spout.map(([z, y, r]) => loop(r * 2, r * 2, 8, 1).map(([px, pz]) => [px, y - pz * 0.45, z + pz * 0.9])), '#a9b5c9', { crease: 0.7, tone: (i, j) => (j === 1 || j === 2 ? BRIGHT : null) });
      loft(b, [[0.139, -0.108, 0.0225], [0.143, -0.088, 0.0235], [0.146, -0.079, 0.014]].map(([z, y, r]) => loop(r * 2, r * 1.6, 8, 1).map(([px, pz]) => [px, y - pz * 0.35, z + pz * 0.75])), RED, { crease: 0.5 });
      b.pipe([[0, -0.115, -0.078], [0, -0.06, -0.106], [0, -0.012, -0.076], [0, 0.002, -0.03], [0, 0.002, 0.03], [0, -0.012, 0.076], [0, -0.06, 0.1], [0, -0.115, 0.074]], 0.0085, DULL, { seg: 16, sides: 5 });
      turned(b, [[-0.066, 0.012], [-0.058, 0.019], [-0.03, 0.021], [0.03, 0.021], [0.058, 0.019], [0.066, 0.012]], '#2b2735', { seg: 8, to: '#4d4760' });
      // Heat: a glowing copy of the pot, just inside the steel. Swelling it lets the glow climb out from the base up.
      const hot = pot.slice(0, 6).map(([y, r]) => [y, r + (y + 0.13) * -0.075]);
      loft(b, spin(hot, 16), '#ff3b14', { caps: true, crease: 0.6, bone: 2, ink: false, tone: (i) => [['#ffe27a', '#ffe27a', '#ffb638', '#ff8a26', '#ff5a1c'][i] || '#fff0b0', 1.1] });
      const [, wy, wz] = WHISTLE;
      for (const bone of [3, 4, 5]) {
        for (const [x, y, z, r] of [[0, 0, 0, 0.026], [0.02, 0.01, -0.012, 0.019], [-0.017, 0.013, 0.014, 0.021]]) {
          b.ball(r, '#eef2f8', { p: [x, wy + y, wz + z], seg: 7, bone, glow: 0.35, to: '#ffffff' });
        }
      }
    },
  },
};

// The umbrella put up: a shallow dome of eight panels facing +z. [z, radius] down a rib.
const DOME = [[0.784, 0.014], [0.768, 0.15], [0.728, 0.295], [0.655, 0.415], [0.628, 0.445], [0.6, 0.468]];

/** Ring i of the dome. Between the ribs the cloth is pulled flat, and it is cut back in a scallop at the hem. */
const hoop = (i, back = 0) => {
  const [z, r] = DOME[i];
  const k = (i / 5) ** 2;
  return Array.from({ length: 16 }, (_, j) => {
    const a = ((j + 0.5) / 16) * TAU;
    const l = (r - back * 0.4) * (j % 2 ? 0.925 - 0.05 * k : 1);
    return [Math.cos(a) * l, Math.sin(a) * l, z + (j % 2 ? 0.03 * k : 0) - back];
  });
};

function cloth(b, bone) {
  const panel = (j) => ((j + 1) >> 1) % 2;
  const T = 0.011;
  loft(b, [hoop(0), hoop(1), hoop(2), hoop(3), hoop(4), hoop(4, T), hoop(3, T), hoop(2, T), hoop(1, T), hoop(0, T)], CANVAS, {
    caps: false, crease: 0.5, bone, tone: (i, j) => (i < 4 ? (panel(j) ? CANVAS_HI : null) : panel(j) ? '#a98b63' : '#b99a6e'),
  });
  // Roses, one to a facet at most: a facet is flat, a panel is not.
  const facet = (i, j, u, v) => {
    const [a, c] = [hoop(i), hoop(i + 1)];
    const k = (j + 1) % 16;
    const [p, q, r] = [a[j], c[j], c[k]];
    const at = [0, 1, 2].map((n) => (p[n] * (1 - u) + a[k][n] * u) * (1 - v) + (q[n] * (1 - u) + r[n] * u) * v);
    const x = new THREE.Vector3(...r).sub(new THREE.Vector3(...q)).normalize();
    const y = new THREE.Vector3(...q).sub(new THREE.Vector3(...p));
    const n = new THREE.Vector3().crossVectors(x, y).normalize();
    if (n.z < 0) n.negate();
    y.crossVectors(n, x);
    return (s, t, lift) => [0, 1, 2].map((m) => at[m] + x.getComponent(m) * s + y.getComponent(m) * t + n.getComponent(m) * lift);
  };
  for (let j = 0; j < 16; j++) {
    if (j % 2 === 0) rose(b, facet(2, j, 0.55, 0.42), 0.036 + (j % 3) * 0.004, bone);
    else rose(b, facet(1, j, 0.5, 0.45), 0.027, bone);
    if (j % 4 === 3) rose(b, facet(3, j, 0.5, 0.2), 0.021, bone);
  }
}

/** Pink hem, ribs, stretchers and runner: all that the owner sees of an open umbrella, so that it hides nobody. */
function frame(b, bone) {
  const T = 0.012;
  loft(b, [hoop(4), hoop(5), hoop(5, T), hoop(4, T)], '#d63d74', { caps: false, crease: 0.5, bone });
  for (let i = 0; i < 8; i++) {
    const a = ((i * 2 + 0.5) / 16) * TAU;
    const at = (z, r) => [Math.cos(a) * r, Math.sin(a) * r, z];
    b.pipe(DOME.filter((_, k) => k !== 4).map(([z, r]) => at(z - 0.017, r * 0.985)), 0.0055, '#aeb9cb', { seg: 5, sides: 3, bone, ink: false });
    b.pipe([at(0.54, 0.014), at(0.722, 0.2)], 0.0048, '#8592a9', { seg: 1, sides: 3, bone, ink: false });
    b.box(0.014, 0.014, 0.02, BRIGHT, { p: at(0.594, 0.47), bevel: 0, bone, ink: false });
  }
  b.cyl(0.02, 0.02, 0.05, '#8592a9', { p: [0, 0, 0.53], r: ALONG, seg: 8, bone });
}

// ------------------------------------------------------------------------------------------------
// Making copies

const GONE = 0.0001; // a part scaled to this is out of sight; exactly 0 would leave its normals undefined
const cache = new Map();

/** What all copies of weapon `key` share: {body, hull, joints, spare, ink: outline width, half: size along x, sphere}. */
function model(kit, key) {
  let m = cache.get(key);
  if (!m && MODELS[key]) {
    const { draw, joints = null, spare = [], ink = 0.011, lies = 0 } = MODELS[key];
    const b = new Batch();
    draw(b);
    m = { body: kit.geometry(b, !!joints), hull: kit.hullGeometry(b, !!joints), joints, spare, ink };
    m.body.computeBoundingBox();
    // What lies on its side rests on its flank; a crossbow (`lies`) is too wide for that and stays level.
    m.flat = lies > 0;
    m.half = lies;
    if (!lies) for (let i = 0; i < b.bone.length; i++) if (!spare.includes(b.bone[i])) m.half = Math.max(m.half, b.pos[i * 3]);
    m.sphere = new THREE.Sphere();
    m.body.boundingBox.getBoundingSphere(m.sphere);
    cache.set(key, m);
  }
  return m;
}

/** Both layers of a weapon with working parts hang on one skeleton whose bones live in the weapon's own space. */
function jointed(m, toon, ink) {
  const bones = m.joints.map((p, i) => {
    const bone = new THREE.Bone();
    bone.position.set(...p);
    if (m.spare.includes(i)) bone.scale.setScalar(GONE);
    bone.updateMatrixWorld();
    return bone;
  });
  const skeleton = new THREE.Skeleton(bones, m.joints.map((p) => new THREE.Matrix4().makeTranslation(-p[0], -p[1], -p[2])));
  const [body, line] = [[m.body, toon], [m.hull, ink]].map(([geometry, material]) => {
    const mesh = new THREE.SkinnedMesh(geometry, material);
    mesh.bindMode = THREE.DetachedBindMode;
    mesh.bind(skeleton, mesh.bindMatrix);
    mesh.boundingSphere = m.sphere;
    return mesh;
  });
  return { body, line, bones };
}

/**
 * A model of weapon `key` in weapon axes: grip at the origin, +z to the tip or muzzle, +y top, -y cutting edge.
 * Copies share their geometry but move independently: feed each to animateWeapon every frame.
 */
export function weaponMesh(kit, key) {
  const root = new THREE.Group();
  const m = model(kit, key);
  if (!m) return root; // bare hands
  const toon = kit.toon({ rim: 0.5 });
  const dark = kit.ink(m.ink);
  const { body, line, bones } = m.joints ? jointed(m, toon, dark) : { body: new THREE.Mesh(m.body, toon), line: new THREE.Mesh(m.hull, dark), bones: [] };
  body.castShadow = body.receiveShadow = true;
  body.add(line);
  const glint = new THREE.Mesh(glintShape(), glintInk(kit));
  glint.visible = false;
  root.add(body, glint);
  const veil = key === 'umbrella' ? sheerCloth(kit) : null;
  if (veil) root.add(veil);
  // The bones' matrices live in a small texture. It goes when the weapon leaves the scene and is remade if it returns.
  if (m.joints) root.addEventListener('removed', () => body.skeleton.dispose());
  root.userData.rig = {
    key, body, line, bones, glint, veil, half: m.half, flat: m.flat, joints: m.joints,
    dark, gold: kit.ink(0.017, '#ffd96b'), white: kit.ink(0.02, '#ffffff'),
    ammo: -1, since: 9, full: false, shine: 9, roll: 0, loose: 0, turn: 0, rev: 0, phase: 0, open: 0,
  };
  return root;
}

/** The canopy as its owner sees it: a tint over the scene, not a wall in front of the enemy. */
function sheerCloth(kit) {
  let shape = cache.get('veil');
  if (!shape) {
    const b = new Batch();
    loft(b, [hoop(0), hoop(1), hoop(2), hoop(3), hoop(4)].map((ring) => ring.map(([x, y, z]) => [x, y, z - 0.78])), '#fff', { caps: false, ink: false });
    shape = kit.geometry(b);
    cache.set('veil', shape);
  }
  let m = kit.mats.get('veil');
  if (!m) {
    m = new THREE.MeshBasicMaterial({ color: '#1d2036', transparent: true, opacity: 0.34, depthWrite: false, side: THREE.BackSide });
    kit.mats.set('veil', m);
  }
  const veil = new THREE.Mesh(shape, m);
  veil.visible = false;
  veil.position.z = 0.78;
  veil.castShadow = true;
  return veil;
}

let sparkle = null;

/** Four-pointed star, white on gold, one metre from tip to middle. */
function glintShape() {
  if (sparkle) return sparkle;
  const b = new Batch();
  for (const [r, inner, color, z] of [[1, 0.2, '#ffd45e', 0], [0.8, 0.16, '#ffffff', 0.02]]) {
    patch(b, star(4, r, inner, Math.PI / 2).map(([x, y]) => [x * 0.72, y, z]), color, { mid: [0, 0, z] });
  }
  sparkle = new THREE.BufferGeometry();
  sparkle.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
  sparkle.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3));
  sparkle.setIndex(b.idx);
  return sparkle;
}

/** Unlit, always turned to the camera, and drawn a little nearer so that the blade does not cut it in half. */
function glintInk(kit) {
  let m = kit.mats.get('glint');
  if (m) return m;
  m = new THREE.ShaderMaterial({
    vertexColors: true,
    vertexShader: `
      varying vec3 tint;
      void main() {
        tint = color;
        vec4 at = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        at.xyz += position * length(modelMatrix[0].xyz);
        at.z += 0.1;
        gl_Position = projectionMatrix * at;
      }`,
    fragmentShader: `
      varying vec3 tint;
      void main() {
        gl_FragColor = vec4(tint, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  kit.mats.set('glint', m);
  return m;
}

// ------------------------------------------------------------------------------------------------
// Moving parts

const HALF_TURN = Math.PI / 2;
const UP = new THREE.Vector3();
const Q = new THREE.Quaternion();

/** How a shot shoves the gun back into the hand: metres back, radians up, seconds to recover. */
const RECOIL = { pistol: [0.03, 0.2, 0.22], shotgun: [0.07, 0.16, 0.34], smg: [0.018, 0.02, 0.09], musket: [0.03, 0.035, 0.22], rocket: [0.05, 0.07, 0.36] };

const ease = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : 1 - (1 - k) ** 3);
const show = (bone, yes) => bone.scale.setScalar(yes ? 1 : GONE);
const wrap = (a) => a - Math.floor(a);
const smoothstep = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));

const MOVES = {
  /** Up in a tenth of a second with a snap, because the parry window is no longer than that. */
  umbrella(r, view, f) {
    r.open = clamp(r.open + (f && (f.guard > 0 || f.gliding) ? view.dt / 0.11 : -view.dt / 0.16), 0, 1);
    const k = r.open;
    const [, furled, sheet, ribs] = r.bones;
    const up = k >= 0.22;
    r.veil.visible = up && !!f?.me;
    if (!up) {
      furled.scale.set(1 + k * 2.5, 1 + k * 2.5, 1 - k * 0.6);
      show(sheet, false);
      show(ribs, false);
      return;
    }
    const wide = 0.16 + 0.84 * ease((k - 0.22) / 0.78) + 0.09 * Math.sin(k * Math.PI);
    show(furled, false);
    ribs.scale.set(wide, wide, 1 + (1 - k) * 1.5);
    sheet.scale.copy(ribs.scale);
    r.veil.scale.copy(ribs.scale);
    if (r.veil.visible) show(sheet, false);
  },

  trimmer(r, view, f) {
    const on = f ? !!f.running : false;
    r.rev += clamp((on ? 1 : 0) - r.rev, -view.dt * 3, view.dt * 9);
    r.phase += view.dt * r.rev * 62;
    r.bones[1].rotation.x = r.phase * 0.55;
    r.bones[2].scale.y = f ? Math.max(0.02, f.fuel) : 1;
    r.body.position.x += Math.sin(view.time * 210) * 0.0025 * r.rev;
    r.body.position.y += Math.sin(view.time * 173) * 0.003 * r.rev;
  },

  pistol(r, view) {
    r.turn += (Math.max(0, r.ammo) * (TAU / 6) - r.turn) * Math.min(1, view.dt * 20);
    r.bones[1].rotation.z = r.turn;
    r.bones[2].rotation.x = -0.75 * Math.max(0, Math.sin(clamp((r.since - 0.04) / 0.24, 0, 1) * Math.PI));
  },

  shotgun(r) {
    show(r.bones[1], r.ammo !== 0 && r.ammo !== 1 && r.ammo !== 2);
    show(r.bones[2], r.ammo > 3 || r.ammo < 0);
    r.bones[3].rotation.x = -0.6 * Math.max(0, Math.sin(clamp((r.since - 0.25) / 0.3, 0, 1) * Math.PI));
  },

  smg(r) {
    r.bones[1].position.z = r.joints[1][2] - 0.055 * Math.max(0, 1 - r.since / 0.075);
  },

  /** The string snaps forward, quivers, is drawn back by hand, and the next bolt drops into the groove. */
  musket(r) {
    const { x, y, z, nut } = NOCK;
    const full = r.ammo !== 0;
    const drawn = full ? smoothstep((r.since - 0.45) / 0.65) : 0;
    const quiver = r.since < 0.45 ? 0.03 * Math.sin(r.since * 90) * (1 - r.since / 0.45) : 0;
    const back = (nut - z) * drawn + quiver;
    const [long, was] = [Math.hypot(x, nut - z), Math.atan2(x, nut - z)];
    const k = Math.hypot(x, back) / long;
    const turn = Math.atan2(x, back) - was;
    r.bones[1].rotation.y = -turn;
    r.bones[2].rotation.y = turn;
    r.bones[1].scale.setScalar(k);
    r.bones[2].scale.setScalar(k);
    const on = full && r.since > 1.12;
    show(r.bones[3], on);
    r.bones[3].position.y = y + 0.004 + (on ? 0.06 * Math.max(0, 1 - (r.since - 1.12) / 0.12) : 0);
  },

  /** An empty launcher is just a tube. After a shot the next firework is pushed up from inside. */
  rocket(r, view) {
    const [, nose, spark] = r.bones;
    const k = clamp((r.since - 0.5) / 0.3, 0, 1);
    const loaded = r.ammo !== 0 && k > 0;
    show(nose, loaded);
    nose.position.z = r.joints[1][2] - 0.18 * (1 - ease(k));
    show(spark, loaded);
    if (loaded) spark.scale.multiplyScalar(0.8 + 0.35 * Math.sin(view.time * 31) * Math.sin(view.time * 17));
  },

  kettle(r, view, f, item) {
    const [, lid, heat, ...steam] = r.bones;
    const lit = item && item.fuse > 0;
    const hot = lit ? clamp(1 - item.fuse / WEAPONS.kettle.fuse, 0, 1) : 0;
    const fuss = lit ? 0.35 + 0.65 * hot : f ? 0.08 + 0.4 * f.charge : 0;
    const t = view.time;
    lid.position.y = r.joints[1][1] + Math.abs(Math.sin(t * 34)) * 0.022 * fuss;
    lid.rotation.x = Math.sin(t * 41) * 0.22 * fuss;
    show(heat, lit);
    if (lit) heat.scale.set(0.915 + 0.09 * hot, 1, 0.915 + 0.09 * hot);
    // Steam goes up whichever way the kettle is rolling.
    steam.forEach((puff, i) => {
      const u = wrap(t * (lit ? 3.2 : 0.9) + i / 3);
      const size = (lit ? 1.5 + hot : f ? 0.75 + f.charge : 0) * Math.sin(Math.PI * Math.min(1, u * 1.1 + 0.05));
      puff.scale.setScalar(Math.max(GONE, size));
      puff.position.set(0, WHISTLE[1], WHISTLE[2]).addScaledVector(UP, 0.015 + u * (lit ? 0.32 : 0.16));
      puff.position.y += 0.02 * u;
      puff.position.z += 0.05 * u;
    });
    const throb = 1 + 0.09 * hot * Math.sin(t * (18 + 26 * hot));
    r.body.scale.setScalar(throb);
  },
};

/** Star that runs up the weapon when a blow is fully wound up, and flares at the point. */
function shine(r, view, f) {
  const full = f.charge >= 0.99;
  if (full && !r.full) r.shine = 0;
  r.full = full;
  r.shine += view.dt;
  const k = r.shine / 0.42;
  r.glint.visible = k < 1;
  if (k >= 1) return;
  const { edge, tip, key } = WEAPONS[r.key] || { edge: [0.06, 0.56], tip: 0.56, key: r.key }; // a model may be here before its numbers
  const [from, to] = edge || [0, tip];
  const run = ease(k / 0.62);
  r.glint.position.set(0, key === 'kettle' ? -0.13 : 0, from + (to - from) * run);
  r.glint.scale.setScalar(k < 0.62 ? 0.05 + 0.06 * run : 0.11 + 0.13 * Math.sin(((k - 0.62) / 0.38) * Math.PI));
}

/** Things on the floor lie on their side instead of standing on a blade or a trigger. */
function lie(r, view, item) {
  const { body } = r;
  const flat = !item.flying && !item.stuck && Math.abs(UP.z) < 0.7;
  let goal = 0;
  if (flat) {
    goal = Math.atan2(UP.y, UP.x) - (r.flat ? HALF_TURN : 0);
    goal += Math.round((r.roll - goal) / Math.PI) * Math.PI; // either side will do: take the nearer
  }
  r.roll += (goal - r.roll) * Math.min(1, view.dt * 12);
  body.rotation.z = r.roll;
  if (flat) body.position.copy(UP).multiplyScalar(Math.max(0, r.half - 0.045));
}

/** Moves the working parts of a weapon. `obj` must already be in place for this frame. */
export function animateWeapon(obj, { held, f = null, item = null, view }) {
  const r = obj.userData.rig;
  if (!r) return;
  const { key, body } = r;
  UP.set(0, 1, 0).applyQuaternion(Q.copy(obj.quaternion).invert());
  body.position.set(0, 0, 0);
  if (held) {
    if (f.ammo < r.ammo) r.since = 0;
    else r.since += view.dt;
    r.ammo = f.ammo;
    const kick = RECOIL[key];
    const k = kick ? Math.max(0, 1 - r.since / kick[2]) ** 2 : 0;
    if (kick) body.position.z = -kick[0] * k;
    body.rotation.set(kick ? -kick[1] * k : 0, 0, 0);
    shine(r, view, f);
  } else {
    r.line.material = item.flying ? r.white : item.near ? r.gold : r.dark;
    if (key === 'kettle') {
      // It rolls about like a ball round the middle of the pot, not round the handle.
      r.loose = Math.min(1, r.loose + view.dt / 0.15);
      body.position.y = 0.15 * r.loose;
    } else lie(r, view, item);
  }
  const move = MOVES[key];
  if (!move) return;
  move(r, view, f, item);
  for (const bone of r.bones) bone.updateMatrixWorld();
}

// ------------------------------------------------------------------------------------------------
// Little pictures

/**
 * How each weapon sits for its picture, seen from its right side with the tip towards the right:
 *   turn   how far the tip is raised       fat    how much thicker than life, so that it survives at 28 pixels
 *   roll   about its own length            short  how much the stretch before `neck` is squeezed
 *   skip   bones that are not in the picture
 */
const SITTING = {
  knife: { turn: 0.72, fat: 1.25 },
  machete: { turn: 0.72, fat: 1.25 },
  sword: { turn: 0.785, fat: 1.5 },
  axe: { turn: 0.785, fat: 1.35, short: 0.8, neck: 0.55 },
  pike: { turn: 0.785, fat: 1.9, short: 0.42, neck: 0.84 },
  bat: { turn: 0.785, fat: 1.35 },
  umbrella: { turn: 0.95, fat: 1, skip: [1] },
  trimmer: { turn: 0.4, fat: 1.1 },
  pistol: { turn: 0.3, fat: 1 },
  shotgun: { turn: 0.5, fat: 1.2 },
  smg: { turn: 0.4, fat: 1.1 },
  musket: { turn: 0.785, fat: 1.2, roll: 1.25, short: 0.45, neck: 0.3 },
  rocket: { turn: 0.6, fat: 1.2 },
  kettle: { turn: 0.12, fat: 1, skip: [2, 3, 4, 5] },
};

/**
 * A weapon held up to be looked at: x to the right, y up, z towards the viewer, its middle at the origin, moving
 * parts at rest and hidden ones left out. Returns the geometry and half its [width, height].
 */
function portrait(geometry, pose, middle = null) {
  const { turn, fat, roll = 0, short = 1, neck = 0, skip = [] } = pose;
  const { position, normal, color, glow, skinIndex } = geometry.attributes;
  const [ct, st, cr, sr] = [Math.cos(turn), Math.sin(turn), Math.cos(roll), Math.sin(roll)];
  const place = new Int32Array(position.count).fill(-1); // where each vertex went
  const [pos, nor, col, shine, index] = [[], [], [], [], []];
  const face = (list, x, y, z) => {
    const ry = x * sr + y * cr;
    list.push(z * ct - ry * st, z * st + ry * ct, y * sr - x * cr);
  };
  for (const i of geometry.index.array) {
    if (skinIndex && skip.includes(skinIndex.getX(i))) continue;
    if (place[i] < 0) {
      place[i] = pos.length / 3;
      const z = position.getZ(i);
      face(pos, position.getX(i) * fat, position.getY(i) * fat, z < neck ? neck + (z - neck) * short : z);
      face(nor, normal.getX(i), normal.getY(i), normal.getZ(i));
      if (color) {
        col.push(color.getX(i), color.getY(i), color.getZ(i));
        shine.push(glow.getX(i));
      }
    }
    index.push(place[i]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  if (color) {
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('glow', new THREE.Float32BufferAttribute(shine, 1));
  }
  g.setIndex(index);
  g.computeBoundingBox();
  const { min, max } = g.boundingBox;
  middle ??= [(min.x + max.x) / 2, (min.y + max.y) / 2, (min.z + max.z) / 2];
  g.translate(-middle[0], -middle[1], -middle[2]);
  return { g, middle, half: [(max.x - min.x) / 2, (max.y - min.y) / 2] };
}

/**
 * For putting a weapon on show: {body, hull, half: [width, height] / 2}, plain geometry in the attitude of its
 * picture. Facing +z, middle at the origin, a little stouter and shorter than life so that it reads from afar.
 */
export function showpiece(kit, key) {
  const m = model(kit, key);
  if (!m.show) {
    const { fat, short = 1, ...pose } = SITTING[key];
    const calm = { ...pose, fat: 0.5 + fat / 2, short: 0.5 + short / 2, skip: m.spare };
    const { g, middle, half } = portrait(m.body, calm);
    m.show = { body: g, hull: portrait(m.hull, calm, middle).g, half };
  }
  return m.show;
}

/** Three flat steps of light from the top left, whatever lamps the arena has. `width` > 0 draws the outline instead. */
const studio = (width) => new THREE.ShaderMaterial({
  side: width ? THREE.BackSide : THREE.FrontSide,
  uniforms: { width: { value: width } },
  vertexShader: `
    attribute vec3 color;
    attribute float glow;
    uniform float width;
    varying vec3 tint, facing;
    varying float shine;
    void main() {
      tint = color;
      shine = glow;
      facing = normal;
      vec4 at = modelMatrix * vec4(position, 1.0);
      at.xyz += normalize(normal) * width;
      gl_Position = projectionMatrix * viewMatrix * at;
    }`,
  fragmentShader: `
    uniform float width;
    varying vec3 tint, facing;
    varying float shine;
    void main() {
      float light = dot(normalize(facing), normalize(vec3(-0.45, 0.8, 0.6)));
      vec3 c = tint * mix(light > 0.55 ? 1.3 : light > 0.05 ? 0.95 : 0.5, 1.0, min(shine, 1.0));
      if (width > 0.0) c = vec3(0.007, 0.006, 0.012);
      gl_FragColor = vec4(pow(min(c, 1.0), vec3(1.0 / 2.2)), 1.0);
    }`,
});

/** Photographs every weapon at once. Returns a function that draws one of them into a square of a 2D canvas. */
function shootWeapons(kit, renderer, size) {
  const keys = Object.keys(SITTING);
  const across = 4;
  const down = Math.ceil(keys.length / across);
  const scene = new THREE.Scene();
  const [flat, line] = [studio(0), studio(0.011)];
  keys.forEach((key, i) => {
    const m = model(kit, key);
    const { g, middle, half } = portrait(m.body, SITTING[key]);
    const k = 0.475 / Math.max(...half); // the outline needs a little room, or it would show up in the next picture
    for (const [geometry, material] of [[g, flat], [portrait(m.hull, SITTING[key], middle).g, line]]) {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.scale.setScalar(k);
      mesh.position.set((i % across) + 0.5, Math.floor(i / across) + 0.5, 0);
      mesh.frustumCulled = false;
      scene.add(mesh);
    }
  });
  const camera = new THREE.OrthographicCamera(0, across, down, 0, -5, 5);
  const target = new THREE.WebGLRenderTarget(size * across, size * down);
  const before = { target: renderer.getRenderTarget(), color: renderer.getClearColor(new THREE.Color()), alpha: renderer.getClearAlpha(), auto: renderer.autoClear };
  renderer.setRenderTarget(target);
  renderer.setClearColor(0x000000, 0);
  renderer.autoClear = true;
  renderer.render(scene, camera);
  const pixels = new Uint8ClampedArray(target.width * target.height * 4);
  renderer.readRenderTargetPixels(target, 0, 0, target.width, target.height, new Uint8Array(pixels.buffer));
  renderer.setRenderTarget(before.target);
  renderer.setClearColor(before.color, before.alpha);
  renderer.autoClear = before.auto;
  for (const mesh of scene.children) mesh.geometry.dispose();
  for (const thing of [flat, line, target]) thing.dispose();

  const sheet = blank(target.width, target.height);
  sheet.getContext('2d').putImageData(new ImageData(pixels, target.width, target.height), 0, 0);
  return (key) => {
    const i = keys.indexOf(key);
    return (c, s) => {
      // The picture comes out of the graphics card upside down.
      c.scale(1, -1);
      c.drawImage(sheet, (i % across) * size, Math.floor(i / across) * size, size, size, 0, -s, s, s);
    };
  };
}

function blank(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

/**
 * Drawings for everything that is not a weapon, on a square of 100 x 100. Each step is [colour, path] to fill
 * or [colour, path, width] to draw a line.
 */
const LINE = INK;
const DOODLES = {
  fists: [
    ['#2f3550', 'M22 74h56v24H22z'], ['#f5f0e4', 'M34 74h7v24h-7zM47 74h7v24h-7z'], ['#4a5274', 'M20 70h60v9H20z'],
    ['#ffc48f', 'M15 34q0-9 9-10q3-8 13-7q7-6 14 0q8-5 15 2q12-1 13 10q6 3 6 12v16q0 19-22 19H36Q15 76 15 56z'],
    ['#ffe0bd', 'M22 30q8-6 12 0v5q-6-5-12 0zM40 24q6-6 12 0v6q-6-4-12 0zM57 26q7-4 11 1v6q-5-4-11-1z'],
    [LINE, 'M35 27v26M53 25v27M70 29v22', 4.5],
    ['#ffb27a', 'M14 50q-1-7 8-7h34q12 0 12 10t-12 10H30Q15 63 14 50z'], [LINE, 'M23 43h33q12 0 12 10t-12 10H34', 4.5],
  ],
  tea: [
    ['#f4f7fb', 'M22 30q-8-7 0-13t0-13', 6], ['#f4f7fb', 'M38 22q-7-6 0-11t0-9', 6],
    ['#d99a4e', 'M30 48L64 18q14-6 24 6t2 24L60 74z'], ['#f2c37e', 'M36 47L66 21q10-4 17 3L46 58z'],
    ['#8a4a22', 'M58 24l8-13l9 9l9-7l3 13l10 1l-7 14l-14-3z'], ['#5cc04a', 'M55 24l9-9l5 10l-8 6zM80 26l11-3l1 11l-9 3z'], ['#e2262e', 'M69 14l8 3l-1 9l-8-2zM88 32l8 4l-6 8l-6-4z'], ['#fff6e2', 'M61 27q8 6 14 3t15 9', 5],
    ['#f7f9fd', 'M10 76L36 40l12 5l5 9l12 5l2 11L24 95Q8 96 10 76z'], ['#c3cbd8', 'M22 80l22-30l4 3L30 84zM36 86l24-24l5 3l-23 23z'], ['#e2262e', 'M18 62l22 27l-7 3L13 69z'],
  ],
  fall: [
    ['#ffffff', 'M16 8v26M88 40v24M34 4v14', 6],
    ['#ff8a2b', 'M46 62L20 50M50 56l24 18', 11], ['#3a4a86', 'M60 38L46 12M62 38l26-16', 13],
    ['#ff8a2b', 'M44 64l17-30', 20], ['#ffcb9c', 'M20 78a14 14 0 1 0 28 0a14 14 0 1 0-28 0z'],
    [LINE, 'M29 75l5 5M34 75l-5 5M39 80l4 4M43 80l-4 4', 3],
  ],
  train: [
    ['#d9232e', 'M14 26q0-20 20-20h32q20 0 20 20v54H14z'], ['#a3141f', 'M14 62h72v18H14z'],
    ['#26305c', 'M22 28q0-10 9-10h12v26H22zM57 18h12q9 0 9 10v16H57z'], ['#8fc4ec', 'M25 30q0-9 8-9h4L27 41h-2zM60 21h7L60 34z'],
    ['#ffffff', 'M45 16h10v46H45z'], ['#26305c', 'M47 20h6v20h-6z'],
    ['#ffe23c', 'M21 71a8 8 0 1 0 16 0a8 8 0 1 0-16 0zM63 71a8 8 0 1 0 16 0a8 8 0 1 0-16 0z'],
    ['#2b3a86', 'M10 80h80v14H10z'], [LINE, 'M14 62h72M12 80h76', 3.5],
  ],
  hand: [
    ['#d9a53a', 'M6 52a44 44 0 1 0 88 0a44 44 0 1 0-88 0z'], ['#fff6df', 'M14 52a36 36 0 1 0 72 0a36 36 0 1 0-72 0z'],
    [LINE, 'M50 21v8M50 75v8M19 52h8M73 52h8', 5], [LINE, 'M50 52L33 66', 9],
    [LINE, 'M48.300 65L68.500 29L77 29L78 5L57 18L61.500 25L39.700 60z', 8], ['#3f63d6', 'M48.300 65L68.500 29L77 29L78 5L57 18L61.500 25L39.700 60z'],
    ['#d9a53a', 'M43 52a7 7 0 1 0 14 0a7 7 0 1 0-14 0z'],
  ],
  sign: [
    ['#8f9ab0', 'M22 50h11v46H22zM67 50h11v46H67z'], ['#0f7a4a', 'M4 14q0-6 6-6h80q6 0 6 6v46q0 6-6 6H10q-6 0-6-6z'],
    ['#ffffff', 'M11 15h78v44H11z', 4], ['#ffffff', 'M29 54V37H19l16-19l16 19H41v17z'], ['#ffd83d', 'M58 24h24v8H58zM58 40h16v8H58z'],
  ],
  fog: [
    ['#5aa9ff', 'M50 2v13M20 12l8 11M80 12l-8 11M4 36l13 4M96 36l-13 4', 7],
    ['#1f4fa3', 'M22 60V46q0-26 28-26t28 26v14z'], ['#3f86f0', 'M28 58V46q0-20 22-20q8 0 13 4q-23 2-23 28z'], ['#ffffff', 'M50 44m-8 0a8 8 0 1 0 16 0a8 8 0 1 0-16 0z'],
    ['#3a3f55', 'M14 58h72v11H14z'], ['#ffffff', 'M2 74h96v20H2z'], ['#1f4fa3', 'M2 74h16l-8 20H2zM34 74h16L42 94H26zM66 74h16l-8 20H58zM98 74v20h-8z'],
  ],
  thames: [
    ['#ffcb9c', 'M50 70L46 34', 17], ['#ffcb9c', 'M45 36L31 17M47 32L43 7M51 32L57 9M53 36L70 21', 9], ['#e2262e', 'M40 48l21-3l2 24H44z'],
    ['#2f7fd0', 'M2 66q12-12 24 0t24 0t24 0t24 0v30H2z'], ['#7cc4f5', 'M2 66q12-12 24 0t24 0t24 0t24 0v8q-12 10-24 0t-24 0t-24 0t-24 0z'],
    ['#ffffff', 'M12 86q6-6 12 0t12 0M56 88q6-6 12 0t12 0', 5],
  ],
  road: [
    ['#5d6377', 'M35 6h30l31 88H4z'], ['#ffffff', 'M36 12L13 90M64 12l23 78', 5],
    ['#ffffff', 'M47.500 10h5l1 13h-7zM46 34h8l2 19H44zM43 65h14l3 25H40z'],
  ],
  bled: [
    ['#d8171f', 'M46 4Q18 42 18 62a28 28 0 0 0 56 0Q74 42 46 4z'], ['#93101a', 'M56 19Q74 46 74 62A28 28 0 0 1 32 86Q62 88 62 58Q62 40 56 19z'],
    ['#ffffff', 'M31 56q-3 14 7 20', 7], ['#d8171f', 'M82 62q-10 15-10 22a10 10 0 0 0 20 0q0-7-10-22z'],
  ],
  kick: [
    ['#ffd83d', 'M97 60l-13 7l9 12l-16-3l-2 17l-11-13l-12 8l4-15l-14-6l15-6l-5-14l14 6l5-15l9 13l12-8l-3 13z'],
    ['#2f3550', 'M4 14L36 2l9 26L14 40z'], ['#f5f0e4', 'M12 11l6-2l10 26l-6 2z'],
    ['#ffffff', 'M12 36L44 24q12 16 30 14q12 2 14 14L24 78z'], ['#d5dbe8', 'M15 44l9-3l14 32l-14 5z'], ['#38e0b0', 'M34 46l16-6l10 20l-17 6z'],
    ['#ff4f9a', 'M18 76L86 48q8 0 9 8q0 7-7 10L32 88q-12 2-14-12z'], ['#ffb3d2', 'M27 78a6 5 0 1 0 12 0a6 5 0 1 0-12 0zM46 71a6 5 0 1 0 12 0a6 5 0 1 0-12 0zM65 63a6 5 0 1 0 12 0a6 5 0 1 0-12 0z'], [LINE, 'M46 28l9-6M54 34l8-7', 4.5],
  ],
};

const doodle = (steps) => (c, s) => {
  c.scale(s / 100, s / 100);
  c.lineCap = c.lineJoin = 'round';
  for (const [color, path, width] of steps) {
    c.fillStyle = c.strokeStyle = color;
    c.lineWidth = width || 0;
    if (width) c.stroke(new Path2D(path));
    else c.fill(new Path2D(path));
  }
};

/** Cuts a picture out like a sticker: ink all round it, then a sliver of paper, so that it shows on any background. */
function sticker(px, draw) {
  const [ink, paper] = [px * 0.05, px * 0.078];
  const pic = blank(px);
  const p = pic.getContext('2d');
  p.imageSmoothingQuality = 'high';
  p.translate(paper + 0.5, paper + 0.5);
  draw(p, px - paper * 2 - 1);
  const shape = blank(px);
  const s = shape.getContext('2d');
  const out = blank(px);
  const c = out.getContext('2d');
  for (const [color, r] of [['#fff6e2', paper], [INK, ink]]) {
    s.globalCompositeOperation = 'source-over';
    s.clearRect(0, 0, px, px);
    s.drawImage(pic, 0, 0);
    s.globalCompositeOperation = 'source-in';
    s.fillStyle = color;
    s.fillRect(0, 0, px, px);
    for (let i = 0; i < 24; i++) c.drawImage(shape, Math.cos((i / 24) * TAU) * r, Math.sin((i / 24) * TAU) * r);
  }
  c.drawImage(pic, 0, 0);
  return out;
}

/**
 * Pictures for buttons and the kill feed, px pixels square with a clear background: one for every weapon (by key)
 * and for the doner (`tea`) and the other ways to go: fall, train, hand, sign, fog (the feds), thames, road, bled, kick.
 * Leaves the renderer as it was, but draws with it once: call it while loading, not during a fight.
 */
export function weaponIcons(kit, renderer, px) {
  const photo = shootWeapons(kit, renderer, clamp(Math.round(px * 2), 128, 256));
  const icons = {};
  for (const key of ['fists', ...Object.keys(SITTING), ...Object.keys(DOODLES)]) icons[key] ??= sticker(px, DOODLES[key] ? doodle(DOODLES[key]) : photo(key));
  return icons;
}
