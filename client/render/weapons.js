// The armoury: a model for every weapon, its working parts, and the little pictures for buttons and the kill feed.
//
// A weapon is one mesh and one outline. Parts that move (cylinder, teeth, canopy) are bones of that same mesh, so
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
const BRASS_LO = '#a56f22';
const WALNUT = '#8f4d29';
const WALNUT_HI = '#bb723f';
const WALNUT_LO = '#5f3019';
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

const CROWN = [[-0.5, -0.42], [0.5, -0.42], [0.62, 0.36], [0.27, 0.02], [0, 0.55], [-0.27, 0.02], [-0.62, 0.36]];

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

  sword: {
    draw(b) {
      const half = [[0.1, 0.046], [0.84, 0.038], [0.9, 0.028], [0.96, 0]];
      const thick = [[0.1, 0.0125], [0.84, 0.01], [0.96, 0.0004]];
      const cuts = [[0.1, 0], [0.4, 0.6], [0.455, 0.6], [0.475, 0.6], [0.492, 0.6], [0.62, 0], [0.7, 0], [0.84, 0], [0.9, 0], [0.96, 0]];
      loft(b, cuts.map(([z, lean], i) => {
        const h = along(half, z);
        const t = along(thick, z);
        const wide = i > 5 ? 0 : 0.24; // the fuller closes to a point two thirds of the way up
        const deep = i > 5 ? t : t * 0.35;
        const f = (x, y) => [x, y, z + y * lean];
        return [f(0, h), f(t, h * 0.5), f(deep, h * wide), f(deep, -h * wide), f(t, -h * 0.5), f(0, -h), f(-t, -h * 0.5), f(-deep, -h * wide), f(-deep, h * wide), f(-t, h * 0.5)];
      }), STEEL, {
        crease: 0.12,
        tone: (i, j) => {
          const part = j % 5;
          if (part === 0 || part === 4) return ['#f7faff', 0.25];
          if (i === 1 || i === 3) return BRIGHT;
          return part === 2 ? DULL : null;
        },
      });
      // Cross guard, its arms drooping towards the point.
      const guard = [[-0.13, 0.018], [-0.115, 0.034], [-0.09, 0.026], [-0.03, 0.03], [0, 0.042], [0.03, 0.03], [0.09, 0.026], [0.115, 0.034], [0.13, 0.018]];
      loft(b, guard.map(([y, w]) => loop(w, w * 1.05, 6, 0.8).map(([px, pz]) => [px, y, 0.094 + pz + y * y * 1.5])), BRASS, { crease: 0.7, tone: (i, j) => (j < 2 ? BRASS_HI : null) });
      turned(b, [[-0.12, 0.021], [-0.05, 0.0245], [0.02, 0.0225], [0.08, 0.02]], '#a3232b', { seg: 8 });
      for (let i = 0; i < 7; i++) b.torus(0.0225, 0.0035, i % 2 ? '#7c1720' : BRASS, { p: [0, 0, -0.105 + i * 0.028], r: [0.35, 0, 0], seg: 8, tseg: 4, ink: false });
      // Wheel pommel with a St George's cross in enamel.
      b.lathe([[0, -0.019], [0.03, -0.021], [0.041, -0.012], [0.043, 0], [0.041, 0.012], [0.03, 0.021], [0, 0.019]], BRASS, { p: [0, 0, -0.157], r: ACROSS, seg: 14 });
      b.cyl(0.0265, 0.0265, 0.0445, '#fbf7ee', { p: [0, 0, -0.157], r: ACROSS, seg: 12, ink: false });
      b.box(0.0462, 0.053, 0.0125, RED, { p: [0, 0, -0.157], bevel: 0, ink: false });
      b.box(0.0462, 0.0125, 0.053, RED, { p: [0, 0, -0.157], bevel: 0, ink: false });
    },
  },

  axe: {
    draw(b) {
      const sway = (z) => 0.007 * Math.sin(z * 5 + 0.4) - 0.003; // no hand-cut haft is quite straight
      const haft = [[-0.41, 0.036, 0.05], [-0.36, 0.034, 0.047], [-0.15, 0.034, 0.043], [0.1, 0.034, 0.044], [0.4, 0.035, 0.046], [0.7, 0.036, 0.05], [0.848, 0.034, 0.046]];
      bar(b, haft.map(([z, w, h]) => [z, sway(z) + h / 2, sway(z) - h / 2, w]), '#7d4c2c', { tone: (i, j) => (i === -2 ? '#dcac74' : j < 4 ? null : '#5e361f') });
      // Leather where the hands go.
      for (const [z0, z1] of [[-0.365, -0.235], [-0.085, 0.085]]) {
        bar(b, [z0, (z0 + z1) / 2, z1].map((z) => [z, sway(z) + 0.0265, sway(z) - 0.0265, 0.041]), '#43303a', { ink: false, to: '#6a4d55' });
        for (let z = z0 + 0.012; z < z1; z += 0.024) b.torus(0.024, 0.004, '#2c2029', { p: [0, sway(z), z], r: [0.3, 0, 0], s: [0.84, 1.09, 1], seg: 8, tseg: 3, ink: false });
      }
      bar(b, [[-0.42, 0.026, -0.03, 0.04], [-0.392, 0.03, -0.034, 0.045]], IRON, { to: STEEL });
      // The head: a socket, a bearded blade with a bright ground edge and one honest nick, and a blunt poll behind.
      const rows = [
        { t: 0.026, p: [[0.69, -0.02], [0.713, -0.02], [0.738, -0.02], [0.75, -0.02], [0.762, -0.02], [0.786, -0.02], [0.81, -0.02]] },
        { t: 0.019, p: [[0.692, -0.088], [0.71, -0.092], [0.735, -0.094], [0.752, -0.094], [0.764, -0.094], [0.796, -0.092], [0.823, -0.087]] },
        { t: 0.012, p: [[0.608, -0.158], [0.65, -0.181], [0.698, -0.193], [0.729, -0.197], [0.746, -0.1975], [0.802, -0.187], [0.846, -0.154]] },
        { t: 0, p: [[0.58, -0.176], [0.63, -0.213], [0.69, -0.229], [0.73, -0.219], [0.75, -0.2325], [0.813, -0.22], [0.86, -0.178]] },
      ];
      plate(b, rows, IRON, {
        crease: 0.25,
        tone: (i, j) => {
          if (j === 6 || j === 13) return null; // the walls at the two ends
          const strip = j < 6 ? j : 12 - j; // the same strip on both cheeks
          if (i === 2) return ['#ffffff', 0.3];
          if (i === 1) return strip === 2 ? '#aab5c9' : '#7a859c';
          return i === 0 && strip === 2 ? '#8c97ad' : null;
        },
      });
      b.box(0.06, 0.084, 0.13, IRON, { p: [0, 0.006, 0.75], bevel: 0.011, to: '#8b96ad' });
      const poll = [[0.04, 0.05, 0.1], [0.056, 0.034, 0.062], [0.074, 0.052, 0.086], [0.09, 0.047, 0.08]];
      loft(b, poll.map(([y, w, l]) => loop(w, l, 8, 0.4).map(([x, z]) => [x, y, z + 0.75])), IRON, { crease: 0.4, tone: (i) => (i === -2 ? BRIGHT : i === 2 ? DULL : null) });
      badge(b, CROWN, 0.0235, BRASS_HI, { p: [0, -0.083, 0.752], s: 0.05, turn: -Math.PI / 2 });
      // Iron straps that keep the head on.
      for (const x of [-0.0195, 0.0195]) {
        b.box(0.008, 0.024, 0.2, IRON, { p: [x, sway(0.6), 0.6], bevel: 0, to: DULL });
        for (const z of [0.53, 0.6, 0.67]) b.cyl(0.006, 0.006, 0.006, BRASS_HI, { p: [x * 1.25, sway(z), z], r: ACROSS, seg: 6, ink: false });
      }
    },
  },

  pike: {
    joints: [[0, 0, 0], [0, 0, 1.045]], // the tassels
    draw(b) {
      b.cyl(0.0205, 0.0215, 1.72, '#6b3a26', { p: [0, 0, 0.19], r: ALONG, seg: 8, to: '#7d4730' });
      turned(b, [[-0.72, 0], [-0.7, 0.012], [-0.655, 0.0235], [-0.63, 0.0275], [-0.6, 0.0275], [-0.59, 0.022]], BRASS, { seg: 8 });
      for (const z of [-0.13, 0.13, 0.31, 0.57]) b.cyl(0.026, 0.026, 0.018, BRASS, { p: [0, 0, z], r: ALONG, seg: 8 });
      for (const z of [0, 0.44]) b.cyl(0.0245, 0.0245, 0.235, '#9e2028', { p: [0, 0, z], r: ALONG, seg: 8, ink: false });
      // Gilt socket.
      turned(b, [[0.96, 0.0215], [0.995, 0.032], [1.015, 0.032], [1.03, 0.022], [1.08, 0.024], [1.1, 0.038], [1.122, 0.038], [1.14, 0.024], [1.16, 0.016]], BRASS);
      // Upturned wings under a long leaf of a blade.
      const wing = [
        { t: 0.012, p: [[1.12, 0.012], [1.143, 0.012], [1.166, 0.012], [1.19, 0.012]] },
        { t: 0.01, p: [[1.13, 0.06], [1.146, 0.056], [1.163, 0.052], [1.18, 0.048]] },
        { t: 0.007, p: [[1.158, 0.1], [1.172, 0.096], [1.188, 0.09], [1.202, 0.084]] },
        { t: 0.0004, p: [[1.25, 0.132], [1.2502, 0.1319], [1.2504, 0.1318], [1.2506, 0.1317]] },
      ];
      for (const s of [1, -1]) {
        plate(b, wing.map(({ t, p }) => ({ t, p: p.map(([z, y]) => [z, y * s]) })), STEEL, { crease: 0.3, tone: (i, j) => (j === 0 || j === 2 || j === 4 || j === 6 ? ['#f7faff', 0.2] : null) });
      }
      const half = [[1.13, 0.022], [1.18, 0.054], [1.25, 0.05], [1.42, 0.03], [1.55, 0]];
      const thick = [[1.13, 0.016], [1.24, 0.015], [1.55, 0.0005]];
      const cuts = [[1.13, 0], [1.18, 0], [1.26, 0.6], [1.295, 0.6], [1.31, 0.6], [1.322, 0.6], [1.42, 0], [1.55, 0]];
      loft(b, cuts.map(([z, lean]) => {
        const h = along(half, z);
        const t = along(thick, z);
        const f = (x, y) => [x, y, z + y * lean];
        return [f(0, h), f(t * 0.8, h * 0.55), f(t, 0), f(t * 0.8, -h * 0.55), f(0, -h), f(-t * 0.8, -h * 0.55), f(-t, 0), f(-t * 0.8, h * 0.55)];
      }), STEEL, {
        crease: 0.1,
        tone: (i, j) => (j % 4 === 0 || j % 4 === 3 ? ['#f7faff', 0.3] : i === 2 || i === 4 ? BRIGHT : j === 1 || j === 6 ? null : DULL),
      });
      badge(b, CROWN, 0.0168, BRASS_HI, { p: [0, 0, 1.215], s: 0.04, turn: -Math.PI / 2 });
      // Red velvet collar with a gold fringe, and two tassels that swing.
      turned(b, [[0.9, 0.05], [0.955, 0.046], [0.992, 0.03]], RED);
      const fringe = (z, r) => Array.from({ length: 16 }, (_, i) => [Math.cos((i / 16) * TAU) * r, Math.sin((i / 16) * TAU) * r, z - (i % 2) * 0.014]);
      loft(b, [fringe(0.912, 0.0515), fringe(0.862, 0.055)], BRASS, { crease: 0, tone: (i, j) => (j % 2 ? BRASS_HI : i < 0 ? BRASS_LO : null) });
      for (const [x, z, l] of [[0.034, 1.05, 0.05], [-0.034, 1.04, 0.08]]) {
        b.pipe([[x * 0.6, 0, z], [x, -0.02, z], [x, -0.02 - l, z]], 0.005, BRASS, { seg: 4, sides: 4, bone: 1 });
        b.ball(0.018, BRASS_HI, { p: [x, -0.03 - l, z], seg: 7, bone: 1 });
        loft(b, [[0.013, 0], [0.026, 0.03], [0.022, 0.095]].map(([r, d]) => loop(r * 2, r * 2, 8, 1).map(([px, pz]) => [x + px, -0.038 - l - d, z + pz])), RED, { crease: 0.3, bone: 1, tone: (i, j) => (j % 2 ? BRASS : null) });
      }
    },
  },

  bat: {
    draw(b) {
      // [z, face, shoulder edge, ridge at the back, half width]
      const shape = [
        [0.085, -0.016, 0.014, 0.02, 0.022], [0.115, -0.019, 0.012, 0.021, 0.05], [0.14, -0.021, 0.01, 0.023, 0.062],
        [0.3, -0.023, 0.009, 0.034, 0.066], [0.47, -0.024, 0.01, 0.045, 0.067], [0.56, -0.022, 0.011, 0.038, 0.067], [0.585, -0.019, 0.011, 0.027, 0.063], [0.6, -0.012, 0.009, 0.014, 0.05],
      ];
      const camber = (z, k) => along(shape, z, 1) + 0.004 * k * k; // height of the face, k = -1..1 across it
      const WILLOW = ['#e9c98d', '#f3dba8', '#eed199', '#f6e2b6', '#ecce94'];
      loft(b, shape.map(([z, , edge, back, w]) => [
        ...[-1, -0.62, -0.2, 0.24, 0.66, 1].map((k) => [k * w, camber(z, k), z]),
        [w, edge, z], [w * 0.22, back, z], [-w * 0.22, back, z], [-w, edge, z],
      ]), '#e6c386', {
        crease: 0.35,
        tone: (i, j) => {
          if (i >= 6 || i === -2) return '#cda468'; // the toe is always damp and dirty
          return j < 5 ? WILLOW[j] : j === 7 ? '#f3dba8' : null;
        },
      });
      // Cane splice let into the shoulders, front and back.
      patch(b, [[0.018, -0.0235, 0.085], [-0.018, -0.0235, 0.085], [0, -0.0245, 0.225]], '#b98548');
      patch(b, [[-0.015, 0.0215, 0.085], [0.015, 0.0215, 0.085], [0, 0.0305, 0.225]], '#b98548');
      // Ribbed rubber grip, and a turn of string where it meets the blade.
      const ribs = Array.from({ length: 19 }, (_, i) => [-0.285 + i * 0.0195, i % 2 ? 0.0255 : 0.0215]);
      loft(b, [[-0.3, 0.018], [-0.297, 0.027], ...ribs].map(([z, r]) => loop(r * 2, r * 2.15, 8, 1).map(([x, y]) => [x, y, z])), '#2a5fc4', { crease: 0.2, tone: (i) => (i < 2 ? '#1c3f86' : i % 2 ? '#3d7be8' : '#234fa5') });
      b.cyl(0.0225, 0.0225, 0.022, '#f4ead2', { p: [0, 0, 0.076], r: ALONG, seg: 8, ink: false });
      // Marks on the face follow its curve. [x, z] outlines.
      const mark = (points, color, lift = 0.0012) => patch(b, points.map(([x, z]) => [x, camber(z, x / 0.066) - lift, z]), color);
      const blot = (x, z, r, n, wobble) => Array.from({ length: n }, (_, i) => {
        const a = (-i / n) * TAU;
        const l = r * (1 + wobble * Math.sin(i * 2.3 + 1));
        return [x + Math.cos(a) * l, z + Math.sin(a) * l];
      });
      // A band of tape over a crack, and what is left of last Sunday's bowling.
      for (let i = 0; i < 4; i++) {
        const [x0, x1] = [-0.066 + i * 0.033, -0.033 + i * 0.033];
        mark([[x0, 0.262 + x0 * 0.06], [x1, 0.262 + x1 * 0.06], [x1, 0.24 + x1 * 0.06], [x0, 0.24 + x0 * 0.06]].reverse(), '#fbf7ee');
      }
      mark(blot(0.014, 0.43, 0.029, 12, 0.08), '#c22a35');
      mark(blot(0.014, 0.43, 0.017, 9, 0.08), '#dd5560', 0.0018);
      mark(blot(-0.034, 0.5, 0.014, 8, 0.2), '#d0555c');
      mark(blot(0.036, 0.35, 0.01, 7, 0.2), '#d87b7d');
    },
  },

  umbrella: {
    joints: [[0, 0, 0], [0, 0, 0.78], [0, 0, 0.78], [0, 0, 0.78]], // furled, open cloth, open frame: all hang from the top
    spare: [2, 3],
    draw(b) {
      // Malacca crook with a gilt collar.
      const cane = '#d8923c';
      b.pipe([[0, 0, 0.1], [0, 0, 0.01], [0, 0, -0.07], [0, -0.009, -0.108], [0, -0.04, -0.125], [0, -0.072, -0.112], [0, -0.086, -0.078], [0, -0.082, -0.052]], 0.015, cane, { seg: 16, sides: 7, to: '#f0b45c' });
      b.ball(0.0165, '#a8611f', { p: [0, -0.0815, -0.05], seg: 7 });
      for (const [y, z, turn] of [[0, 0.052, 0], [0, -0.035, 0], [-0.004, -0.092, 0.35], [-0.084, -0.09, 2.9]]) b.torus(0.0145, 0.0028, '#a8611f', { p: [0, y, z], r: [turn, 0, 0], seg: 8, tseg: 3, ink: false });
      b.cyl(0.0185, 0.0185, 0.034, BRASS, { p: [0, 0, 0.108], r: ALONG, seg: 8, to: BRASS_HI });
      b.cyl(0.0095, 0.0095, 0.7, '#6d7489', { p: [0, 0, 0.45], r: ALONG, seg: 6 });
      turned(b, [[0.765, 0.0145], [0.79, 0.0145], [0.797, 0.0105], [0.835, 0.0075], [0.86, 0.0008]], BRIGHT, { seg: 8 });
      // Neatly furled: eight pleats wound round the stick, a strap and a brass button.
      const furl = [[0.158, 0.034], [0.18, 0.04], [0.26, 0.046], [0.4, 0.041], [0.58, 0.03], [0.71, 0.019], [0.785, 0.0125]];
      loft(b, furl.map(([z, r]) => Array.from({ length: 16 }, (_, i) => {
        const a = (i / 16) * TAU + z * 2.6;
        const l = i % 2 ? r * 0.68 : r;
        return [Math.cos(a) * l, Math.sin(a) * l, z - (i % 2 || z > 0.16 ? 0 : 0.014)];
      })), '#33354a', { crease: 0.2, bone: 1, tone: (i, j) => (i < 0 ? '#15161f' : j % 2 ? '#474b66' : null) });
      b.cyl(0.0435, 0.0465, 0.022, '#23243a', { p: [0, 0, 0.32], r: [Math.PI / 2 + 0.2, 0, 0], seg: 10, bone: 1, ink: false });
      b.cyl(0.0085, 0.0085, 0.01, BRASS_HI, { p: [-0.045, 0.004, 0.32], r: ACROSS, seg: 8, bone: 1, ink: false });
      cloth(b, 2);
      frame(b, 3);
    },
  },

  trimmer: {
    joints: [[0, 0, 0], [0, 0, 0], [0, 0, 0], [-0.03, -0.158, -0.2]], // two sets of teeth and the fuel gauge
    draw(b) {
      const ORANGE = '#ff7d1e';
      const GREEN = '#3aa04c';
      // Engine: an orange shell with a green cowl over the back, slung under the hands.
      bar(b, [[-0.198, -0.075, -0.15, 0.1], [-0.18, -0.055, -0.18, 0.145], [-0.06, -0.05, -0.19, 0.16], [0.1, -0.052, -0.18, 0.15], [0.18, -0.045, -0.145, 0.12], [0.23, -0.022, -0.1, 0.085], [0.25, -0.02, -0.075, 0.07]], '#d9560d', { to: ORANGE, square: 0.45, crease: 0.45 });
      bar(b, [[-0.186, -0.05, -0.172, 0.152], [-0.17, -0.044, -0.183, 0.166], [-0.035, -0.041, -0.196, 0.176], [-0.02, -0.05, -0.186, 0.165]], '#23703a', { to: '#4fc062', square: 0.45, crease: 0.45 });
      for (let i = 0; i < 4; i++) badge(b, [[-0.006, -0.035], [0.006, -0.035], [0.006, 0.035], [-0.006, 0.035]], 0.0885, '#17452a', { p: [0, -0.115, -0.14 + i * 0.024], turn: -0.25, sides: [1] });
      // Pull cord on the right flank, exhaust on the left.
      b.cyl(0.044, 0.05, 0.022, '#2f2d3a', { p: [-0.092, -0.118, -0.1], r: ACROSS, seg: 12, to: '#4a475a' });
      b.cyl(0.013, 0.013, 0.012, BRASS, { p: [-0.106, -0.118, -0.1], r: ACROSS, seg: 6, ink: false });
      b.box(0.018, 0.018, 0.075, RED, { p: [-0.103, -0.062, -0.062], r: [0.5, 0, 0], bevel: 0.006 });
      b.box(0.045, 0.05, 0.085, '#8e98ab', { p: [0.082, -0.125, 0.06], bevel: 0.012, to: '#c3cbd8' });
      b.cyl(0.009, 0.009, 0.03, '#3b3a48', { p: [0.1, -0.128, 0.105], r: [Math.PI / 2, 0, -0.5], seg: 6, ink: false });
      // Top rail and hoop: the two hands hold these.
      b.pipe([[0, -0.065, -0.175], [0, -0.012, -0.12], [0, 0, -0.06], [0, 0, 0.06], [0, 0, 0.14], [0, -0.012, 0.185], [0, -0.05, 0.205]], 0.0185, '#2f2d3a', { seg: 13, sides: 7, to: '#4a475a' });
      b.torus(0.094, 0.0125, '#2f2d3a', { p: [0, -0.094, 0.14], arc: Math.PI, seg: 10, tseg: 6 });
      b.box(0.014, 0.02, 0.05, ORANGE, { p: [0, -0.022, 0.028], bevel: 0.004, ink: false });
      // Hazard-striped hand guard.
      const shield = [[-0.105, -0.06], [0.105, -0.06], [0.118, 0.03], [0.07, 0.088], [-0.07, 0.088], [-0.118, 0.03]];
      b.slab(shield, 0.014, '#ffcf2e', { p: [0, 0, 0.226], bevel: 0.003, r: [-0.12, 0, 0] });
      b.group([0, 0, 0.226], [-0.12, 0, 0], () => {
        for (const z of [0.0085, -0.0085]) {
          for (const x of [-0.074, 0, 0.074]) {
            const stripe = [[x - 0.033, -0.052, z], [x - 0.007, -0.052, z], [x + 0.034, 0.08, z], [x + 0.008, 0.08, z]].map(([a, y, c]) => [clamp(a, -0.1, 0.1), y, c]);
            patch(b, z > 0 ? stripe : stripe.reverse(), '#25232f');
          }
        }
      });
      // Cutting bar: a steel rail between two combs that shear against each other.
      bar(b, [[0.24, 0.026, -0.026, 0.024], [0.8, 0.022, -0.022, 0.02], [0.845, 0.017, -0.017, 0.018], [0.86, 0.008, -0.008, 0.012]], '#4d566c', { square: 0.3, to: '#7b869e' });
      const PITCH = 0.074;
      for (const [k, x, z0] of [[1, 0.011, 0.302], [2, -0.011, 0.302 + PITCH / 2]]) {
        const pts = [];
        const teeth = k === 1 ? 7 : 7;
        for (const s of [1, -1]) {
          for (let i = 0; i < teeth; i++) {
            const z = z0 + (s > 0 ? i : teeth - 1 - i) * PITCH;
            const tooth = [[-0.022, 0.02], [-0.011, 0.066], [0.007, 0.068], [0.02, 0.02]];
            for (const [dz, y] of s > 0 ? tooth : tooth.reverse()) pts.push([z + dz, y * s]);
          }
        }
        const from = b.glow.length;
        b.slab(pts, 0.009, k === 1 ? STEEL : DULL, { r: SIDE, p: [x, 0, 0], bone: k });
        for (let i = from; i < b.glow.length; i++) if (Math.abs(b.pos[i * 3 + 1]) > 0.05) paint(b, i, 1, ['#ffffff', 0.3]);
      }
      for (const z of [0.36, 0.52, 0.68]) b.cyl(0.0085, 0.0085, 0.036, BRASS, { p: [0, 0, z], r: ACROSS, seg: 6, ink: false });
      // Somebody's privet.
      for (const [x, y, z, turn, bone] of [[-0.0195, 0.03, 0.44, 0.7, 2], [-0.0195, -0.042, 0.62, -0.5, 2], [0.0195, 0.036, 0.58, 2.4, 1], [0.0195, -0.03, 0.4, 0.9, 1]]) {
        badge(b, [[-0.026, 0], [-0.004, -0.011], [0.022, 0], [-0.004, 0.011]], Math.abs(x), '#69c24a', { p: [0, y, z], turn, sides: [Math.sign(x)], bone });
      }
      // Fuel gauge on the back, where its owner can see it.
      b.box(0.036, 0.086, 0.008, '#1d1b26', { p: [-0.03, -0.115, -0.2], bevel: 0.003 });
      b.box(0.02, 0.074, 0.006, '#ffe14a', { p: [-0.03, -0.115, -0.2045], bevel: 0, ink: false, glow: 1, bone: 3 });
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
      // Trigger, guard, walnut grip with a regimental badge, and a lanyard ring.
      b.pipe([[0, -0.002, 0.098], [0, -0.032, 0.09], [0, -0.043, 0.064], [0, -0.034, 0.038], [0, -0.022, 0.016]], 0.0055, PLATE, { seg: 8, sides: 5 });
      b.box(0.008, 0.03, 0.008, IRON, { p: [0, -0.017, 0.066], r: [0.35, 0, 0], bevel: 0, ink: false });
      grip(b, [[0.03, 0.03, -0.044, 0.03], [0.0, 0.024, -0.032, 0.036], [-0.04, 0.012, -0.036, 0.04], [-0.08, 0.002, -0.052, 0.044], [-0.112, -0.006, -0.077, 0.047], [-0.122, -0.014, -0.072, 0.036]], '#6d3a1f', { to: WALNUT_HI, crease: 0.5 });
      badge(b, [[-0.012, 0], [0, -0.02], [0.012, 0], [0, 0.02]], 0.0215, BRASS_HI, { p: [0, -0.052, -0.017], turn: 0.25 });
      b.torus(0.012, 0.0035, DULL, { p: [0, -0.134, -0.043], r: [0, Math.PI / 2, 0], seg: 8, tseg: 4 });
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
    joints: [[0, 0, 0], [0, 0.079, 0.13], [0, -0.078, 0.12]], // bolt handle, drum
    draw(b) {
      const HI = '#8490a9';
      bar(b, [[-0.09, 0.054, 0.008, 0.034], [-0.065, 0.07, -0.002, 0.05], [0.19, 0.072, 0.002, 0.052], [0.208, 0.062, 0.006, 0.044]], '#525b73', { square: 0.35, to: HI, crease: 0.45 });
      // Finned barrel and compensator.
      const fins = Array.from({ length: 6 }, (_, i) => [[0.218 + i * 0.022, 0.03], [0.227 + i * 0.022, 0.03], [0.229 + i * 0.022, 0.021]]).flat();
      turned(b, [[0.205, 0.019], ...fins, [0.352, 0.0185], [0.42, 0.0175]], '#626d86', { p: [0, 0.03, 0], seg: 9 });
      b.cyl(0.0265, 0.0265, 0.052, '#626d86', { p: [0, 0.03, 0.443], r: ALONG, seg: 8, to: STEEL });
      for (const z of [0.428, 0.443, 0.458]) b.box(0.024, 0.006, 0.007, '#15131d', { p: [0, 0.0545, z], bevel: 0, ink: false });
      b.cyl(0.015, 0.015, 0.003, '#0e0d14', { p: [0, 0.03, 0.4685], r: ALONG, seg: 8, ink: false });
      b.slab([[0.418, 0.052], [0.455, 0.052], [0.448, 0.08], [0.434, 0.08]], 0.01, HI, { r: SIDE });
      b.box(0.024, 0.02, 0.02, HI, { p: [0, 0.079, -0.045], bevel: 0.004 });
      b.box(0.016, 0.004, 0.13, '#15131d', { p: [0, 0.0718, 0.105], bevel: 0, ink: false });
      b.box(0.02, 0.028, 0.02, BRASS, { p: [0, 0.083, 0.13], bevel: 0.005, bone: 1 });
      // A fat drum with a brass band, and a winding key on its face.
      b.lathe([[0, -0.043], [0.066, -0.045], [0.086, -0.034], [0.092, -0.016], [0.092, 0.016], [0.086, 0.034], [0.066, 0.045], [0, 0.043]], '#75819b', { p: [0, -0.078, 0.12], r: ACROSS, seg: 16, bone: 2 });
      b.cyl(0.0945, 0.0945, 0.016, BRASS, { p: [0, -0.078, 0.12], r: ACROSS, seg: 16, bone: 2, ink: false });
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU;
        badge(b, [[0.027, -0.007], [0.061, -0.012], [0.061, 0.012], [0.027, 0.007]].map(([z, y]) => [z * Math.cos(a) - y * Math.sin(a), z * Math.sin(a) + y * Math.cos(a)]), 0.0458, '#c3ccda', { p: [0, -0.078, 0.12], bone: 2 });
      }
      b.cyl(0.018, 0.018, 0.098, '#525b73', { p: [0, -0.078, 0.12], r: ACROSS, seg: 8, bone: 2, ink: false });
      b.box(0.108, 0.01, 0.034, BRASS, { p: [0, -0.078, 0.12], bevel: 0, bone: 2, ink: false });
      // Three pieces of good walnut: two grips and a stock.
      const wood = { to: '#d68a4a', crease: 0.5 };
      grip(b, [[0.006, 0.03, -0.034, 0.036], [-0.03, 0.02, -0.04, 0.04], [-0.07, 0.01, -0.054, 0.04], [-0.108, 0.0, -0.068, 0.042], [-0.12, -0.01, -0.062, 0.032]], '#8a4820', wood);
      grip(b, [[0.016, 0.272, 0.212, 0.044], [-0.012, 0.264, 0.219, 0.04], [-0.036, 0.27, 0.214, 0.044], [-0.06, 0.262, 0.218, 0.04], [-0.084, 0.268, 0.213, 0.044], [-0.112, 0.264, 0.214, 0.042], [-0.122, 0.256, 0.222, 0.03]], '#8a4820', wood);
      bar(b, [[-0.08, 0.048, 0.002, 0.036], [-0.13, 0.036, -0.02, 0.042], [-0.21, 0.022, -0.066, 0.048], [-0.29, 0.006, -0.118, 0.05]], '#8a4820', wood);
      bar(b, [[-0.284, 0.01, -0.12, 0.052], [-0.3, 0.004, -0.118, 0.046]], IRON, { to: DULL });
    },
  },

  musket: {
    ink: 0.0095,
    joints: [[0, 0, 0], [-0.026, 0.028, 0.095]], // the cock
    draw(b) {
      // Full stock in walnut, bright barrel, brass furniture.
      const stock = [
        [-0.44, -0.012, -0.142, 0.05], [-0.36, -0.002, -0.128, 0.05], [-0.24, 0.008, -0.09, 0.046], [-0.13, 0.016, -0.05, 0.04], [-0.04, 0.02, -0.026, 0.036],
        [0.04, 0.026, -0.027, 0.042], [0.1, 0.026, -0.034, 0.052], [0.22, 0.022, -0.032, 0.048], [0.3, 0.02, -0.024, 0.042], [0.64, 0.018, -0.014, 0.038],
      ];
      bar(b, stock, '#7a3d20', { to: WALNUT_HI, crease: 0.5 });
      bar(b, [[-0.45, -0.016, -0.148, 0.05], [-0.428, -0.006, -0.146, 0.054]], BRASS, { to: BRASS_HI });
      b.cyl(0.019, 0.0205, 0.7, '#aeb9cb', { p: [0, 0.028, 0.37], r: ALONG, seg: 9, to: BRIGHT });
      b.cyl(0.0135, 0.0135, 0.003, '#0e0d14', { p: [0, 0.028, 0.7205], r: ALONG, seg: 8, ink: false });
      for (const [z, r] of [[0.3, 0.033], [0.47, 0.031], [0.632, 0.03]]) bar(b, [[z - 0.014, 0.007 + r * 1.4, 0.004 - r, r * 1.65], [z + 0.014, 0.007 + r * 1.4, 0.004 - r, r * 1.65]], BRASS, { square: 0.7, to: BRASS_HI });
      b.cyl(0.0055, 0.0055, 0.4, WALNUT_LO, { p: [0, -0.024, 0.49], r: ALONG, seg: 5, ink: false });
      // Flintlock on the right side.
      badge(b, [[-0.075, 0.002], [-0.055, -0.014], [0.05, -0.016], [0.075, -0.004], [0.055, 0.016], [-0.05, 0.014]], 0.0275, '#aeb9cb', { p: [0, 0.0, 0.1], sides: [-1] });
      b.box(0.02, 0.012, 0.034, BRASS, { p: [-0.032, 0.024, 0.135], bevel: 0.003 });
      b.box(0.014, 0.04, 0.008, IRON, { p: [-0.032, 0.05, 0.156], r: [-0.25, 0, 0], bevel: 0.002 });
      b.slab([[-0.014, -0.004], [0.008, -0.006], [0.004, 0.03], [0.02, 0.05], [0.016, 0.066], [-0.012, 0.062], [-0.022, 0.034]].map(([z, y]) => [z + 0.09, y + 0.024]), 0.014, IRON, { p: [-0.033, 0, 0], r: SIDE, bone: 1 });
      b.box(0.012, 0.012, 0.02, '#f4ead2', { p: [-0.033, 0.079, 0.114], bevel: 0, bone: 1, ink: false });
      b.pipe([[0, -0.03, 0.125], [0, -0.056, 0.11], [0, -0.058, 0.075], [0, -0.034, 0.045]], 0.0055, BRASS, { seg: 7, sides: 5 });
      // Pipe-clayed sling.
      const sling = [[-0.27, -0.082], [-0.2, -0.108], [-0.05, -0.112], [0.12, -0.1], [0.28, -0.078], [0.41, -0.046], [0.468, -0.022]];
      loft(b, sling.map(([z, y]) => [[0.016, y, z], [0.016, y - 0.007, z], [-0.016, y - 0.007, z], [-0.016, y, z]]), '#f6f0df', { crease: 0.4, tone: (i, j) => (j === 0 || j === 2 ? '#cfc6b0' : null) });
      // Bayonet: a collar round the muzzle, an elbow, and a long three-cornered spike.
      b.cyl(0.0265, 0.0265, 0.055, DULL, { p: [0, 0.028, 0.678], r: ALONG, seg: 8, to: STEEL });
      b.pipe([[0, 0.012, 0.69], [0, -0.014, 0.712], [0, -0.012, 0.745]], 0.009, DULL, { seg: 5, sides: 5 });
      loft(b, [[0.725, 0.012], [0.752, 0.0195], [0.88, 0.0135], [0.95, 0.0005]].map(([z, h]) => [[0, -0.01 + h, z], [h * 0.62, -0.01 - h * 0.7, z], [-h * 0.62, -0.01 - h * 0.7, z]]), BRIGHT, { crease: 0.1, tone: (i, j) => (j === 1 ? DULL : ['#ffffff', 0.25]) });
    },
  },

  rocket: {
    joints: [[0, 0, 0], [0, 0.05, 0.5], [0.004, 0.062, -0.41]], // the firework, the spark
    draw(b) {
      const NIGHT = '#2b2f86';
      const R = 0.068;
      // Cardboard tube: night sky outside, raw board inside.
      const Y = 0.05;
      const tube = [[-0.33, 0.052], [-0.33, 0.066], [-0.322, 0.07], [-0.265, 0.07], [-0.262, R], [0.47, R], [0.473, 0.071], [0.532, 0.071], [0.54, 0.067], [0.538, 0.056], [0.4, 0.054]];
      loft(b, tube.map(([z, r]) => Array.from({ length: 14 }, (_, i) => [Math.cos((i / 14) * TAU) * r, Y + Math.sin((i / 14) * TAU) * r, z])), NIGHT, {
        crease: 0.55,
        tone: (i, j) => {
          if (i >= 8 || i === -2) return i === 8 ? '#d9b384' : i === 9 ? '#8a6a48' : '#3a2c28';
          if (i <= 2 || i === 6 || i === 7 || i === 5) return j % 2 ? '#fdf5e3' : RED;
          return i === -1 ? '#c49a66' : j < 7 ? '#3b43ad' : null;
        },
      });
      // Painted by hand, so no two stars match.
      const sky = [
        [-0.2, 2.75, 0.036, 0.3], [-0.12, 0.35, 0.03, 0.1], [-0.05, 1.75, 0.04, 0.5], [0.03, 3.05, 0.03, 0.9], [0.1, 0.1, 0.036, 0.2], [0.13, 2.1, 0.026, 0.7],
        [0.2, 3.3, 0.042, 0], [0.22, 1.2, 0.034, 0.4], [0.32, 2.45, 0.036, 0.8], [0.34, 0.45, 0.04, 0.6], [0.42, 3.4, 0.024, 0.2], [0.42, 1.5, 0.028, 0.1], [0.05, 4.5, 0.03, 0.3], [0.3, 5.2, 0.03, 0.5],
      ];
      for (const [z, turn, r, spin] of sky) {
        const on = ([u, v]) => [Math.cos(turn + v / R) * (R + 0.002), Y + Math.sin(turn + v / R) * (R + 0.002), z + u];
        patch(b, star(5, r, 0.45, spin).map(on).reverse(), '#ffd83d', { mid: on([0, 0]), glow: 0.35 });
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
  loft(b, [hoop(0), hoop(1), hoop(2), hoop(3), hoop(4), hoop(4, T), hoop(3, T), hoop(2, T), hoop(1, T), hoop(0, T)], '#363950', {
    caps: false, crease: 0.5, bone, tone: (i, j) => (i < 4 ? (panel(j) ? '#474b66' : null) : panel(j) ? '#2c2e42' : '#25273a'),
  });
}

/** Red hem, ribs, stretchers and runner: all that the owner sees of an open umbrella, so that it hides nobody. */
function frame(b, bone) {
  const T = 0.012;
  loft(b, [hoop(4), hoop(5), hoop(5, T), hoop(4, T)], '#c93a44', { caps: false, crease: 0.5, bone });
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
    const { draw, joints = null, spare = [], ink = 0.011 } = MODELS[key];
    const b = new Batch();
    draw(b);
    m = { body: kit.geometry(b, !!joints), hull: kit.hullGeometry(b, !!joints), joints, spare, ink };
    m.body.computeBoundingBox();
    m.half = m.body.boundingBox.max.x;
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
    key, body, line, bones, glint, veil, half: m.half, joints: m.joints,
    dark, gold: kit.ink(0.017, '#ffd96b'), white: kit.ink(0.02, '#ffffff'),
    ammo: -1, since: 9, full: false, shine: 9, roll: 0, loose: 0, turn: 0, rev: 0, phase: 0, open: 0,
    swing: new THREE.Vector3(0, -1, 0), pull: new THREE.Vector3(),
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

const UP = new THREE.Vector3();
const Q = new THREE.Quaternion();
const DOWN = new THREE.Vector3(0, -1, 0);

/** How a shot shoves the gun back into the hand: metres back, radians up, seconds to recover. */
const RECOIL = { pistol: [0.03, 0.2, 0.22], shotgun: [0.07, 0.16, 0.34], smg: [0.018, 0.02, 0.09], musket: [0.07, 0.1, 0.4], rocket: [0.05, 0.07, 0.36] };

const ease = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : 1 - (1 - k) ** 3);
const show = (bone, yes) => bone.scale.setScalar(yes ? 1 : GONE);
const wrap = (a) => a - Math.floor(a);

const MOVES = {
  /** The tassels hang by their own weight and lag behind every swing. */
  pike(r, view) {
    const { swing, pull } = r;
    const dt = Math.min(view.dt, 0.033);
    pull.addScaledVector(DOWN.copy(UP).negate().sub(swing), 90 * dt).multiplyScalar(Math.exp(-3.5 * dt));
    swing.addScaledVector(pull, dt).normalize();
    r.bones[1].quaternion.setFromUnitVectors(DOWN.set(0, -1, 0), swing);
  },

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
    const slide = Math.sin(r.phase) * 0.018;
    r.bones[1].position.z = slide;
    r.bones[2].position.z = -slide;
    r.bones[3].scale.y = f ? Math.max(0.02, f.fuel) : 1;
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

  smg(r, view) {
    r.turn += (r.ammo * (TAU / 26) - r.turn) * Math.min(1, view.dt * 25);
    r.bones[2].rotation.x = r.turn;
    r.bones[1].position.z = r.joints[1][2] - 0.055 * Math.max(0, 1 - r.since / 0.075);
  },

  /** The cock snaps down on the pan, then is thumbed back while the musket is being reloaded. */
  musket(r) {
    r.bones[1].rotation.x = -0.4 + 0.75 * (1 - clamp((r.since - 0.5) / 0.7, 0, 1));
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
  const { edge, tip, key } = WEAPONS[r.key];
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
    goal = Math.atan2(UP.y, UP.x);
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

const HALF_TURN = Math.PI / 2;

/**
 * How each weapon sits for its picture, seen from its right side with the tip towards the right:
 *   turn   how far the tip is raised       fat    how much thicker than life, so that it survives at 28 pixels
 *   roll   about its own length            short  how much the stretch before `neck` is squeezed
 *   skip   bones that are not in the picture
 */
const SITTING = {
  knife: { turn: 0.72, fat: 1.25 },
  sword: { turn: 0.785, fat: 1.55 },
  axe: { turn: 0.785, fat: 1.35, short: 0.8, neck: 0.55 },
  pike: { turn: 0.785, fat: 1.9, short: 0.42, neck: 0.84 },
  bat: { turn: 0.785, fat: 1.15, roll: HALF_TURN },
  umbrella: { turn: 0.95, fat: 1, skip: [1] },
  trimmer: { turn: 0.5, fat: 1.15 },
  pistol: { turn: 0.3, fat: 1 },
  shotgun: { turn: 0.5, fat: 1.2 },
  smg: { turn: 0.4, fat: 1.1 },
  musket: { turn: 0.785, fat: 1.6, short: 0.72, neck: 0.72 },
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
    ['#3558c4', 'M27 76h46v22H27z'], ['#f5f0e4', 'M24 72h52v10H24z'],
    ['#ffc48f', 'M15 34q0-9 9-10q3-8 13-7q7-6 14 0q8-5 15 2q12-1 13 10q6 3 6 12v16q0 19-22 19H36Q15 76 15 56z'],
    ['#ffe0bd', 'M22 30q8-6 12 0v5q-6-5-12 0zM40 24q6-6 12 0v6q-6-4-12 0zM57 26q7-4 11 1v6q-5-4-11-1z'],
    [LINE, 'M35 27v26M53 25v27M70 29v22', 4.5],
    ['#ffb27a', 'M14 50q-1-7 8-7h34q12 0 12 10t-12 10H30Q15 63 14 50z'], [LINE, 'M23 43h33q12 0 12 10t-12 10H34', 4.5],
  ],
  tea: [
    ['#f4f7fb', 'M34 31q-8-7 0-13t0-13', 7], ['#f4f7fb', 'M52 31q-8-7 0-13t0-13', 7],
    ['#ffffff', 'M66 48h10q14 0 14 13T74 76H64', 9],
    ['#ffffff', 'M14 36h56v38q0 20-20 20H34q-20 0-20-20z'], ['#d5dbe8', 'M58 36h12v38q0 20-20 20h-8q16-4 16-20z'],
    ['#8a4a22', 'M14 36h56v8H14z'], [LINE, 'M14 45h56', 3.5],
    ['#e2262e', 'M40 82L25 67q-6-8 2-13q8-3 13 5q5-8 13-5q8 5 2 13z'],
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
    ['#8f9a5a', 'M20 80Q2 78 4 60Q6 46 20 46Q20 24 42 22Q60 10 74 28Q94 30 92 50Q100 72 78 80z'],
    ['#c8d187', 'M20 68Q4 68 5 57Q8 46 20 47Q20 24 42 22Q60 10 74 28Q94 30 92 48Q92 66 74 68z'],
    ['#e6ecb4', 'M27 44Q28 31 43 31Q54 21 65 30Q48 30 44 40Q34 38 27 44z'],
    [LINE, 'M29 48l14 7M69 48l-14 7', 5.5], [LINE, 'M33 58v3M65 58v3', 7], [LINE, 'M39 74q10-9 20 0', 5],
    ['#c8d187', 'M16 92h44M70 92h14', 7],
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
    ['#9c342c', 'M8 14L38 4l11 33q10 8 24 6q14-1 17 10l3 9L22 86z'], ['#c9564a', 'M13 15L25 11l16 46q-10 8-15 13z'],
    ['#e8c98f', 'M20 79l72-24l4 11l-46 16l-3 7l-22 8z'], ['#ffd83d', 'M22 75l68-23', 3.5], ['#ffd83d', 'M29 26l13-5M33 36l13-5M37 46l13-5', 4.5],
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
 * and for tea and the other ways to go: fall, train, hand, sign, fog, thames, road, bled, kick.
 * Leaves the renderer as it was, but draws with it once: call it while loading, not during a fight.
 */
export function weaponIcons(kit, renderer, px) {
  const photo = shootWeapons(kit, renderer, clamp(Math.round(px * 2), 128, 256));
  const icons = {};
  for (const key of ['fists', ...Object.keys(SITTING), ...Object.keys(DOODLES)]) icons[key] ??= sticker(px, DOODLES[key] ? doodle(DOODLES[key]) : photo(key));
  return icons;
}
