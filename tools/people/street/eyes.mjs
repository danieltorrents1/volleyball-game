// Eyes: a white ball with a big dark pupil and a small light in it, lids like visors that close over it, lashes and brows.
// These do most of the talking. Everything moves in straight lines between two moods (that is all a morph can do), so the
// ball turns as one piece, layers never cross, and it makes room when the lids close over it.
import { soft, step } from './face.mjs';

const TAU = Math.PI * 2;
const RAD = Math.PI / 180;
const WIDE = 100 * RAD; // the lids reach this far round the ball to either side

/** eye = { x, y, z, r, squash, up: where the upper lid rests, low: the lower one (degrees above the middle), bend, slant, pupil, lashes: how long, bag } */
export function eyes(c, P, m) {
  const e = P.eye;
  for (const s of [-1, 1]) {
    const shut = s > 0 ? m.shutLeft : m.shutRight;
    const [yaw, pitch] = [m.gazeLeft * 0.31, m.gazeUp * 0.2];
    // A point of the ball, as a direction and a distance in radii.
    const ball = (x, y, z, k = 1) => [s * e.x + (x + yaw * z) * e.r * k * e.squash, e.y + (y + pitch * z) * e.r * k, e.z + (z - yaw * x - pitch * y) * e.r * k - 0.008 * shut];
    const ring = (a, n, k, turn = 0, lift = 0) => Array.from({ length: n }, (_, i) => {
      const w = (i / n) * TAU;
      const [x, y, z] = [Math.sin(a) * Math.cos(w), Math.sin(a) * Math.sin(w), Math.cos(a)];
      const [y2, z2] = [y * Math.cos(lift) + z * Math.sin(lift), z * Math.cos(lift) - y * Math.sin(lift)];
      return ball(x * Math.cos(turn) + z2 * Math.sin(turn), y2, z2 * Math.cos(turn) - x * Math.sin(turn), k);
    }).flat();
    /** A round thing on the ball. */
    const disc = (a, n, k, color, o, turn = 0, lift = 0) => {
      const pos = [...ring(a, n, k, turn, lift), ...ring(0, 1, k + 0.004, turn, lift)];
      const out = Array.from({ length: n + 1 }, (_, i) => [pos[i * 3] - s * e.x, pos[i * 3 + 1] - e.y, pos[i * 3 + 2] - e.z + 0.008 * shut]).flat();
      c.solid({ pos, nor: out, idx: Array.from({ length: n }, (_, i) => [i, (i + 1) % n, n]).flat() }, color, { even: true, bare: true, ...o });
    };
    // It keeps its own light: only the lid throws a shadow on it.
    c.grid([ring(1.62, 12, 1), ring(1.02, 12, 1), ring(0.44, 12, 1)], e.ball || 'eye', { name: 'eye', closed: true, gloss: 0.85, fine: 0.7, care: 24, until: 1, bare: true, even: true, paint: (p) => ['#8f8b9c', 0.6 * step(0.12, 0.5, p.ny) + 0.35 * step(-0.35, -0.8, p.ny)] });
    disc(e.pupil ?? 0.46, 12, 1.018, 'pupil', { name: 'pupil', gloss: 0.9, fine: 0.5, care: 150, until: 1 });
    disc(0.125, 6, 1.032, 'white', { name: 'light', gloss: 0.4, fine: 0.4, care: 1000, until: 1 }, -0.2, 0.1);

    // The lids. w: how far round to the side, out: -1 at the nose, 1 at the temple.
    const R = 1.12;
    const at = (w, deg, k) => {
      const a = deg * RAD;
      return [s * e.x + Math.sin(w) * Math.cos(a) * e.r * k * e.squash, e.y + Math.sin(a) * e.r * k, e.z + Math.cos(w) * Math.cos(a) * e.r * k];
    };
    const n = 8;
    const ws = Array.from({ length: n + 1 }, (_, i) => (i / n * 2 - 1) * WIDE);
    const upper = (w) => {
      const t = w / WIDE;
      const out = t * s;
      const rest = e.up + (e.slant || 0) * out - (e.bend ?? 14) * t * t;
      return rest + shut * (-27 + 10 * t * t - rest) - m.angry * (3 + 17 * (0.5 - 0.5 * out) ** 1.2) - m.pain * (21 + 15 * (0.5 + 0.5 * out) ** 1.2) + m.gazeUp * 9;
    };
    const lower = (w) => {
      const t = w / WIDE;
      const rest = e.low + 12 * t * t;
      return rest + shut * (-31 + 10 * t * t - rest) + m.angry * 4 + m.pain * 17 + m.teeth * 4 + m.gazeUp * 5;
    };
    const lash = e.lash ?? 6;
    const top = [[(w) => upper(w), 0.99], [(w) => upper(w), R], [(w) => upper(w) + lash, R * 1.015], [(w) => upper(w) + lash + (84 - upper(w) - lash) * 0.45, R * 1.012], [() => 86, R]];
    c.grid(top.map(([f, k]) => ws.flatMap((w) => at(w, f(w), k))), e.lid || 'skinLid', {
      name: 'lid', fine: 1.3, care: 60, until: 1, gloss: 0.3, bare: true,
      paint: (p) => (p.v < e.r * (0.1 + lash * RAD * 1.12) ? (e.lash ? 'lash' : e.edge || { skin: [0.17, 0.1, 0.1] }) : [e.fold || 'skinMid', step(0.018, 0.035, p.v)]),
    });
    const under = [[() => -86, R * 0.99], [(w) => -86 + (lower(w) + 86) * 0.6, R * 1.0], [(w) => lower(w), R * 0.99], [(w) => lower(w), 0.985]];
    c.grid(under.map(([f, k]) => ws.flatMap((w) => at(w, f(w), k))), e.lid || 'skinMid', { name: 'bag', fine: 1, care: 16, until: 1, bare: true, paint: e.bag ? (p) => ['skinLo', 0.7 * soft((p.v - e.r * 0.62) / 1, 0.0045)] : null });
    // From far away all this would be a handful of triangles that fall over one another. There an eye is three flat shapes: a white, a pupil, and a lid with a dark edge.
    const far = { since: 2, bare: true, gloss: 0.3 };
    const fan = (wide, corners, k, color, name) => {
      const spots = Array.from({ length: corners }, (_, i) => { const w = wide * Math.cos((i / corners) * TAU); return [w, Math.max(lower(w), Math.min(upper(w), (wide / RAD) * Math.sin((i / corners) * TAU)))]; });
      const pos = [...spots, [0, (upper(0) + lower(0)) / 2]].flatMap(([w, deg], i) => at(w, deg, i < corners ? k : k + 0.02));
      c.solid({ pos, nor: pos.map((v, i) => v - [s * e.x, e.y, e.z][i % 3]), idx: Array.from({ length: corners }, (_, i) => [i, (i + 1) % corners, corners]).flat() }, color, { ...far, even: true, fine: 0.3, name });
    };
    fan(64 * RAD, 10, 1, e.ball || 'eye', 'eye');
    fan(e.pupil ?? 0.46, 8, 1.04, 'pupil', 'pupil');
    const over = [-80, -40, 0, 40, 80].map((w) => w * RAD);
    c.grid([(w) => upper(w) - 1, (w) => upper(w) + 36].map((f) => over.flatMap((w) => at(w, f(w), 1.12))), e.lid || 'skinLid', {
      ...far, name: 'lid', fine: 1, paint: (p) => (p.v < e.r * 0.17 ? (e.lash === 0 ? e.edge || { skin: [0.17, 0.1, 0.1] } : 'lash') : null),
    });
    if (e.lashes) {
      // Three points at the outer corner, one triangle to the front and one to the side each.
      for (const [t, size, lift] of [[0.5, 0.012, 0.35], [0.68, 0.016, 0.18], [0.85, 0.018, 0]]) {
        const long = size * e.lashes;
        const w = t * WIDE * s;
        const deg = upper(w);
        const [a, b] = [at(w - 0.09 * s, deg + 1, R * 1.01), at(w + 0.09 * s, deg + 1, R * 1.01)];
        const p = at(w, deg + 9, R * 1.02);
        const tip = [p[0] + s * long * (0.45 + 0.5 * t), p[1] + long * (0.55 + lift), p[2] + long * 0.35];
        const [q, r] = s > 0 ? [a, b] : [b, a];
        c.solid({ pos: [...q, ...r, ...tip, ...p], nor: [0, 0.3, 1, 0, 0.3, 1, 0, 0.3, 1, 0, 1, 0.3], idx: [0, 1, 2, 1, 3, 2, 3, 0, 2] }, 'lash', { name: 'lashes', fine: 0.3, until: 1 });
      }
    }
  }
}

/** brow = { y, from, to: x of its two ends, thick, arch, fall, tilt: how far the inner end hangs, deep, color } */
export function brows(c, P, S, m) {
  const b = { y: 1.79, from: 0.012, to: 0.1, thick: 0.0125, arch: 0.007, fall: 0.006, tilt: 0.004, deep: 0.85, ...P.brow };
  for (const s of [-1, 1]) {
    const points = [0, 0.14, 0.42, 0.74, 1].map((t, i) => {
      const x = b.from + (b.to - b.from) * t;
      const inner = (1 - t) ** 1.25;
      const y = b.y + b.arch * Math.sin(Math.PI * Math.min(1, t * 1.15) ** 1.2) - b.fall * t ** 2.2 - b.tilt * inner;
      const r = b.thick * [0.74, 1, 1.02, 0.8, 0.3][i];
      const p = S.on(s * x, y);
      const dx = -0.004 * inner * m.angry;
      const dy = m.angry * (-0.016 * inner + 0.004 * t) + m.pain * (0.026 * inner - 0.012 * t) - 0.003 * (s > 0 ? m.shutLeft : m.shutRight) - 0.002 * m.teeth + 0.004 * m.gazeUp;
      return [p[0] + s * dx, y + dy, p[2] + r * b.deep * 0.5 + 0.0035 + 0.003 * m.angry * inner, r, r * b.deep];
    });
    // Lighter along the top, where the light falls on the hairs.
    c.sweep(points, b.color || P.hair, { name: 'brow', seg: 5, face: [0, 0, 1], fine: 0.9, care: 10, bare: true, paint: (p) => [b.light || '#7a6558', 0.3 * step(0.2, 1, p.ny)] });
  }
}
