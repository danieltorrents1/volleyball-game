// The body of the fox: corners with their bones, as plain numbers, so that whoever writes meshes for Roblox can take them as they are. It stands as in
// FOX_BONES of shared/fox.js, looks along +z, and every corner hangs on one or two of those bones. Rust red, white bib, black socks.
import { FOX_BONES } from '../../shared/fox.js';

const [RED, DEEP, WHITE, BLACK, GREY, AMBER] = ['#d2602a', '#a8451d', '#f3e9da', '#241a17', '#6b4a3c', '#f0a53a'];
const boneOf = (name) => FOX_BONES.findIndex((b) => b.name === name);
const B = Object.fromEntries(FOX_BONES.map((b) => [b.name, boneOf(b.name)]));

/** { points: [x, y, z], normals, colours: '#rrggbb', bones: [first, second, how much of the first], corners: three for a triangle }. */
export function foxMesh() {
  const mesh = { points: [], normals: [], colours: [], bones: [], corners: [] };
  const { points, colours, bones, corners } = mesh;
  const put = (p, colour, hold) => {
    points.push(p);
    colours.push(colour);
    bones.push(hold);
    return points.length - 1;
  };

  /**
   * A tube through rings { at, rx, ry, up: which way its top looks, as an angle round x, hold: bones, paint: (angle) => colour }. Angle 0 is on the left (+x), a quarter turn is on top.
   * back: the rings go backwards (or a leg goes up).
   */
  const tube = (rings, n, { open = false, shut = false, back = false } = {}) => {
    const rows = rings.map((r) => {
      const [s, c] = [Math.sin(r.up || 0), Math.cos(r.up || 0)];
      return Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2 + (r.twist || 0);
        const [x, y] = [Math.cos(a) * r.rx, Math.sin(a) * r.ry];
        return put([r.at[0] + x, r.at[1] + y * c, r.at[2] + y * s], r.paint(a), r.hold);
      });
    });
    for (let k = 1; k < rows.length; k++) {
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        const [a, b] = back ? [rows[k], rows[k - 1]] : [rows[k - 1], rows[k]];
        corners.push(a[i], a[j], b[j], a[i], b[j], b[i]);
      }
    }
    // Lids: a point in the middle of the first and the last ring.
    if (!open) lid(rows[0], rings[0], !back);
    if (!shut) lid(rows[rows.length - 1], rings[rings.length - 1], back);
    return rows;
  };
  const lid = (row, ring, first) => {
    const m = put([...ring.at], ring.paint(0), ring.hold);
    for (let i = 0; i < row.length; i++) {
      const j = (i + 1) % row.length;
      if (first) corners.push(m, row[j], row[i]);
      else corners.push(m, row[i], row[j]);
    }
  };

  const low = (a) => Math.sin(a) < -0.35;
  const coat = (a) => (low(a) ? WHITE : Math.sin(a) > 0.8 ? DEEP : RED);
  const all = (colour) => () => colour;

  // Trunk, from the rump to the breast
  const trunk = (z, y, rx, ry, k, paint = coat) => ({ at: [0, y, z], rx, ry, hold: [B.body, B.chest, k], paint });
  tube([
    trunk(-0.355, 0.385, 0.05, 0.055, 1, all(RED)), trunk(-0.3, 0.375, 0.09, 0.098, 1), trunk(-0.2, 0.37, 0.104, 0.108, 1), trunk(-0.06, 0.366, 0.094, 0.094, 0.62),
    trunk(0.07, 0.358, 0.102, 0.114, 0.12), trunk(0.17, 0.363, 0.1, 0.122, 0), trunk(0.25, 0.38, 0.066, 0.09, 0, (a) => (Math.sin(a) < 0.1 ? WHITE : RED)),
  ], 8);
  // Neck, with a thick bib in front
  const neck = (y, z, rx, ry, k, up) => ({ at: [0, y, z], rx, ry, up, hold: [B.neck, k < 0 ? B.chest : B.head, Math.abs(k)], paint: (a) => (Math.sin(a) < -0.1 ? WHITE : RED) });
  tube([neck(0.385, 0.16, 0.086, 0.094, -0.15, -0.5), neck(0.452, 0.24, 0.098, 0.106, -0.8, -0.85), neck(0.53, 0.3, 0.08, 0.074, 0.7, -1.1)], 8, { open: true, shut: true });
  // Head: a wedge, wide cheeks, a thin snout. White from the cheeks down.
  const BIG = 1.16;
  const [jy, jz] = [0.55, 0.315];
  const head = (z, y, rx, ry, paint) => ({ at: [0, jy + (y - jy) * BIG, jz + (z - jz) * BIG], rx: rx * BIG, ry: ry * BIG, hold: [B.head, B.head, 1], paint });
  const face = (a) => (Math.sin(a) < 0.05 ? WHITE : RED);
  tube([
    head(0.262, 0.575, 0.045, 0.042, all(RED)), head(0.3, 0.582, 0.088, 0.075, (a) => (Math.sin(a) < -0.2 ? WHITE : RED)), head(0.352, 0.58, 0.1, 0.08, face), head(0.41, 0.566, 0.076, 0.062, face),
    head(0.46, 0.55, 0.04, 0.038, (a) => (Math.sin(a) < 0.35 ? WHITE : RED)), head(0.53, 0.54, 0.024, 0.023, (a) => (Math.sin(a) < 0.35 ? WHITE : DEEP)),
  ], 8);
  tube([head(0.522, 0.553, 0.017, 0.013, all(BLACK)), head(0.546, 0.551, 0.014, 0.012, all(BLACK))], 5);
  const hold = [B.head, B.head, 1];
  for (const s of [-1, 1]) {
    // Ears: big, black behind, light inside
    const [x, y, z] = [s * 0.07, 0.642, 0.318];
    const foot = [[s * 0.045, -0.012, 0.022], [s * -0.042, 0.006, 0.016], [0, 0, -0.034]].map(([dx, dy, dz]) => [x + dx, y + dy, z + dz]);
    const top = [x + s * 0.03, y + 0.108, z - 0.006];
    const [a, b, c] = foot;
    const three = (p, q, r, colour, tip = colour) => {
      const at = [put(p, colour, hold), put(q, colour, hold), put(r, tip, hold)];
      corners.push(...(s > 0 ? at : [at[0], at[2], at[1]]));
    };
    three(b, a, top, WHITE, GREY);
    three(a, c, top, DEEP, BLACK);
    three(c, b, top, DEEP, BLACK);
    // Eyes: dark almonds with a bright rim, and a spark in them
    const eye = [s * 0.0715, 0.599, 0.423];
    const flat = (r, colour, out, dx = 0, dy = 0) => {
      const ring = [];
      for (let i = 0; i < 6; i++) {
        const t = (i / 6) * Math.PI * 2;
        const [u, v] = [Math.cos(t) * r * 1.25 + dx, Math.sin(t) * r + dy];
        // The side of the head there looks forward and outwards.
        ring.push(put([eye[0] - s * u * 0.62 + s * out * 0.62, eye[1] + v - u * 0.18, eye[2] + u * 0.7 + out * 0.6], colour, hold));
      }
      for (let i = 1; i < 5; i++) corners.push(...(s > 0 ? [ring[0], ring[i + 1], ring[i]] : [ring[0], ring[i], ring[i + 1]]));
    };
    flat(0.0225, AMBER, 0.004);
    flat(0.0165, BLACK, 0.0065);
    flat(0.0052, '#ffffff', 0.008, 0.005, 0.006);
  }
  // The brush
  const brush = (z, y, r, k, colour, under = colour) => ({ at: [0, y, z], rx: r, ry: r * 0.95, hold: [B.brush, k < 0 ? B.body : B.tip, Math.abs(k)], paint: (a) => (Math.sin(a) < -0.4 ? under : colour) });
  tube([
    brush(-0.315, 0.398, 0.034, -0.5, RED), brush(-0.38, 0.394, 0.056, 1, RED), brush(-0.48, 0.382, 0.09, 0.75, RED, DEEP), brush(-0.6, 0.368, 0.1, 0.1, RED, DEEP), brush(-0.705, 0.356, 0.08, 0.02, DEEP),
    brush(-0.72, 0.354, 0.078, 0.02, WHITE), brush(-0.8, 0.346, 0.042, 0.02, WHITE), brush(-0.845, 0.342, 0.006, 0.02, WHITE),
  ], 7, { open: true, shut: true, back: true });
  // Legs: a thigh that lies on the flank, a thin shin, a sock and a paw
  for (const [up, lo, front] of [['frontUpR', 'frontLowR', true], ['frontUpL', 'frontLowL', true], ['hindUpR', 'hindLowR', false], ['hindUpL', 'hindLowL', false]]) {
    const [a, b] = [FOX_BONES[B[up]].at, FOX_BONES[B[lo]].at];
    const side = a[0] < 0 ? -1 : 1;
    const end = [a[0], 0, front ? 0.17 : -0.245];
    const ring = (at, rx, rz, h, colour) => ({ at, rx, ry: rz, up: Math.PI / 2, hold: h, paint: all(colour) });
    const upper = [B[up], B[lo], 1];
    const knee = [B[up], B[lo], 0.5];
    const lower = [B[lo], B[lo], 1];
    const mix = (k) => [b[0] + (end[0] - b[0]) * k, b[1] + (end[1] - b[1]) * k, b[2] + (end[2] - b[2]) * k];
    const rows = front
      ? [ring([a[0] * 0.8, a[1] + 0.04, a[2] - 0.01], 0.04, 0.06, upper, RED), ring([a[0], a[1] - 0.05, a[2] - 0.005], 0.034, 0.046, upper, RED), ring(b, 0.024, 0.029, knee, DEEP), ring(mix(0.35), 0.02, 0.022, lower, BLACK), ring(mix(0.86), 0.021, 0.024, lower, BLACK)]
      : [ring([a[0] * 0.75 + side * 0.014, a[1] + 0.045, a[2] + 0.005], 0.046, 0.085, upper, RED), ring([a[0] + side * 0.016, a[1] - 0.05, a[2] + 0.005], 0.05, 0.085, upper, RED), ring([(a[0] + b[0]) / 2, b[1] + 0.055, b[2] + 0.03], 0.032, 0.048, upper, RED), ring(b, 0.022, 0.028, knee, DEEP), ring(mix(0.4), 0.018, 0.02, lower, BLACK), ring(mix(0.86), 0.021, 0.024, lower, BLACK)];
    tube(rows, 6, { open: true, shut: true });
    // The paw, longer than wide
    const paw = (y, rx, rz) => ring([end[0], y, end[2] + 0.018], rx, rz, lower, BLACK);
    tube([paw(0.04, 0.02, 0.026), paw(0.02, 0.03, 0.04), paw(0.001, 0.028, 0.038)], 6, { open: true });
  }

  // Normals: what meets in one corner shares them.
  const sums = points.map(() => [0, 0, 0]);
  for (let i = 0; i < corners.length; i += 3) {
    const [p, q, r] = [points[corners[i]], points[corners[i + 1]], points[corners[i + 2]]];
    const [u, v] = [[q[0] - p[0], q[1] - p[1], q[2] - p[2]], [r[0] - p[0], r[1] - p[1], r[2] - p[2]]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    for (let k = 0; k < 3; k++) for (let c = 0; c < 3; c++) sums[corners[i + k]][c] += n[c];
  }
  mesh.normals = sums.map((n) => {
    const l = Math.hypot(...n) || 1;
    return n.map((v) => v / l);
  });
  return mesh;
}
