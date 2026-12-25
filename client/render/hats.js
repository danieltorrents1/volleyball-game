// The ten hats. Each is recognisable from its outline alone and sits on the brow of every skull.
// Built in the bind pose on the hat's own bone, so that it can lean, bounce and settle.
import { BONE, bigHead } from './doll.js';
import { Form } from './tailor.js';

const TAU = Math.PI * 2;
const Z = 0.0;

/** A hat brim: a flat ring from radius `inner` to `outer` that rises by `curl` at the sides. */
function brim(c, { y, inner, outer, deep = 1, curl = 0, dip = 0, thick = 0.012, color, to, seg = 20, roll = 0.008, ink = 0.014 }) {
  const lift = (a, k) => curl * Math.sin(a) ** 2 * k ** 1.6 - dip * Math.cos(a) ** 2 * k;
  const ring = (r, dy, k) => {
    const n = c.sides(seg);
    return Array.from({ length: n }, (_, i) => {
      const a = (i / n) * TAU - Math.PI;
      return [Math.sin(a) * r, y + dy + lift(a, k), Math.cos(a) * r * deep + Z];
    }).flat();
  };
  const mid = (inner + outer) / 2;
  c.grid([
    ring(inner, -thick * 0.5, 0), ring(mid, -thick * 0.5, 0.45), ring(outer - roll * 0.4, -thick * 0.5, 0.96), ring(outer, 0, 1), ring(outer - roll * 0.5, thick * 0.5 + roll, 1), ring(outer - roll * 2, thick * 0.5, 0.88), ring(mid, thick * 0.5, 0.45), ring(inner, thick * 0.5, 0),
  ], color, { to, closed: true, ink });
}

const HATS = {
  bowler(c) {
    const F = new Form([[1.772, 0.168, 0.176, 0.176], [1.81, 0.173, 0.181, 0.181], [1.86, 0.169, 0.176, 0.177], [1.905, 0.148, 0.154, 0.156], [1.94, 0.112, 0.117, 0.119], [1.958, 0.062, 0.065, 0.066]], { steps: 2 });
    c.loft(F, 'felt', { to: 'feltHi', seg: 20 });
    c.band(F, 1.79, 1.826, 0.006, 'own', { seg: 20, ink: 0.006 });
    brim(c, { y: 1.785, inner: 0.16, outer: 0.232, deep: 1.03, curl: 0.042, dip: 0.012, color: 'felt', to: 'feltHi' });
  },

  bearskin(c) {
    const F = new Form([[1.768, 0.168, 0.176, 0.172, 2.2], [1.8, 0.19, 0.196, 0.196, 2.2], [1.88, 0.207, 0.208, 0.214, 2.2], [1.98, 0.212, 0.21, 0.22, 2.2], [2.08, 0.2, 0.196, 0.206, 2.1], [2.16, 0.164, 0.16, 0.168, 2], [2.205, 0.1, 0.096, 0.1, 2], [2.215, 0.05]], { steps: 1 });
    c.loft(F, 'furLo', { to: 'fur', seg: 16 });
    // Locks of fur, laid like roof tiles so that the outline bristles.
    const rows = [[2.2, 5, 0.075], [2.165, 9, 0.105], [2.09, 12, 0.12], [2.0, 13, 0.125], [1.905, 13, 0.125]];
    rows.forEach(([y, n, len], r) => {
      const m = c.sides(n);
      for (let i = 0; i < m; i++) {
        const a = ((i + (r % 2) * 0.5) / m) * TAU + r * 0.2;
        const k = 0.86 + 0.3 * Math.abs(Math.sin(i * 7.3 + r * 3.1));
        const w = 0.62 * (TAU / m);
        const low = Math.max(1.772, y - len * k);
        const q = F.point(a - w * 0.92, y - len * 0.3, 0.008);
        const s = F.point(a + w * 0.92, y - len * 0.3, 0.008);
        const tip = F.point(a + 0.07, low, 0.036);
        const p = [...F.point(a - w * 0.5, y, 0.002), ...F.point(a + w * 0.5, y, 0.002)];
        c.grid([[...tip, ...tip], [...q, ...s], p], (i + r) % 3 ? 'furMid' : 'fur', { to: (i + r) % 3 ? 'fur' : 'furMid', ink: 0.0065, up: [0, 0, 1] });
      }
    });
    // A plume on the wearer's left and the brass chain under the chin.
    c.sweep([[0.196, 1.84, 0.03, 0.014], [0.226, 1.9, 0.03, 0.026], [0.232, 1.98, 0.03, 0.026], [0.22, 2.05, 0.03, 0.01]], 'own', { to: 'ownHi', seg: 7 });
    c.on(BONE.HEAD, () => c.sweep([[-0.166, 1.79, 0.05, 0.009], [-0.158, 1.7, 0.075, 0.009], [-0.122, 1.6, 0.118, 0.01], [-0.055, 1.553, 0.156, 0.011], [0, 1.545, 0.164, 0.011], [0.055, 1.553, 0.156, 0.011], [0.122, 1.6, 0.118, 0.01], [0.158, 1.7, 0.075, 0.009], [0.166, 1.79, 0.05, 0.009]], 'brass', { seg: 6, ink: 0.007 }));
  },

  bobby(c) {
    const F = new Form([[1.766, 0.171, 0.182, 0.18, 2.1], [1.8, 0.175, 0.186, 0.184, 2.1], [1.87, 0.17, 0.178, 0.178, 2.1], [1.94, 0.152, 0.158, 0.158, 2.05], [2.0, 0.122, 0.126, 0.126, 2], [2.04, 0.082, 0.084, 0.084, 2], [2.058, 0.04]], { steps: 2 });
    c.loft(F, 'navyLo', { to: 'navy', seg: 20 });
    // Ridge from front to back, and the boss on top.
    const ridge = [];
    for (let i = 0; i <= 8; i++) {
      const y = 2.052 - Math.abs(i - 4) * 0.062;
      const front = i <= 4;
      const p = i === 4 ? [0, 2.06, 0] : F.point(front ? 0 : Math.PI, y, 0.002);
      ridge.push([p[0], p[1], p[2], 0.013, 0.011]);
    }
    c.sweep(ridge, 'navyHi', { seg: 5, ink: 0.007 });
    c.orb([0, 2.074, 0], [0.03, 0.02, 0.03], 'silverLo', { to: 'silver', seg: 9, ink: 0.01 });
    c.orb([0, 2.097, 0], [0.014, 0.015, 0.014], 'silver', { seg: 6, ink: 0.008 });
    c.band(F, 1.786, 1.812, 0.006, 'ink', { seg: 20, ink: 0.004 });
    // The star: eight points, a ring and a middle in the wearer's colour.
    const star = [];
    const o = F.angle(0, 1.878);
    const at = F.point(o, 1.878, 0.01);
    const n = F.normal(o, 1.878);
    const up = [0, n[2], -n[1]];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU;
      const r = i % 2 ? 0.032 : 0.056;
      star.push(at[0] + Math.sin(a) * r, at[1] + Math.cos(a) * r * up[1], at[2] + Math.cos(a) * r * up[2]);
    }
    const mid = (k) => star.map((v, i) => at[i % 3] + (v - at[i % 3]) * k + n[i % 3] * (1 - k) * 0.016);
    c.grid([star, mid(0.55)], 'silverLo', { to: 'silver', closed: true, top: 'round', flip: true, ink: 0.008 });
    c.stud([at[0] + n[0] * 0.014, at[1] + n[1] * 0.014, at[2] + n[2] * 0.014], n, 0.016, 'own', { seg: 8, h: 0.004 });
    brim(c, { y: 1.782, inner: 0.165, outer: 0.206, deep: 1.13, curl: 0.006, dip: 0.028, color: 'navyLo', to: 'navy', thick: 0.012, roll: 0.004 });
    c.on(BONE.HEAD, () => c.sweep([[-0.168, 1.79, 0.03, 0.007, 0.004], [-0.163, 1.7, 0.05, 0.007, 0.004], [-0.135, 1.59, 0.098, 0.008, 0.004], [-0.06, 1.538, 0.142, 0.009, 0.004], [0, 1.53, 0.146, 0.009, 0.004], [0.06, 1.538, 0.142, 0.009, 0.004], [0.135, 1.59, 0.098, 0.008, 0.004], [0.163, 1.7, 0.05, 0.007, 0.004], [0.168, 1.79, 0.03, 0.007, 0.004]], 'ink', { seg: 5, ink: false }));
  },

  mohawk(c) {
    // Shaved sides, then a fan of stiff spikes from the brow to the nape.
    const F = new Form([[1.7, 0.157, 0.05, 0.168, 2.3, 0.01], [1.74, 0.16, 0.1, 0.17, 2.3, 0.01], [1.78, 0.159, 0.148, 0.169, 2.3, 0.01], [1.82, 0.149, 0.138, 0.157, 2.25, 0.01], [1.86, 0.118, 0.108, 0.126, 2.2, 0.01], [1.885, 0.06, 0.055, 0.066, 2.1, 0.01], [1.89, 0.03, 0.03, 0.03, 2, 0.01]], { steps: 1 });
    c.on(BONE.HEAD, () => c.loft(F, 'shaved', { seg: 16, base: null, ink: 0.01 }));
    const n = 9;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const a = 0.98 + t * 2.62; // angle in the middle plane, from the brow over the top to the nape
      const len = 0.085 + 0.1 * Math.sin(Math.PI * Math.min(1, t * 0.95 + 0.16)) + (i % 2) * 0.012;
      const at = (r, lean) => [0, 1.735 + Math.sin(a + lean) * r * 0.98, 0.004 + Math.cos(a + lean) * r];
      c.sweep([[...at(0.115, 0), 0.047, 0.03], [...at(0.165, 0.02), 0.047, 0.026], [...at(0.165 + len * 0.55, 0.09), 0.027, 0.016], [...at(0.165 + len, 0.2), 0.004, 0.004]], 'ownLo', { to: 'ownHi', seg: 6, face: [1, 0, 0], ink: 0.012 });
    }
  },

  flatcap(c) {
    // A soft crown pulled forward and down over a short stiff peak.
    c.group([0, 1.79, 0], [0.045, 0, 0.06], () => {
      const F = new Form([[-0.03, 0.162, 0.168, 0.176, 2.2], [-0.002, 0.174, 0.182, 0.184, 2.3, 0.002], [0.026, 0.188, 0.2, 0.188, 2.4, 0.01], [0.05, 0.186, 0.202, 0.182, 2.4, 0.014], [0.072, 0.16, 0.176, 0.154, 2.3, 0.014], [0.087, 0.104, 0.118, 0.1, 2.2, 0.014], [0.091, 0.04]]);
      c.loft(F, 'tweedLo', { to: 'tweed', seg: 18 });
      const n = 8;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + TAU / 16;
        const row = (y, w) => [...F.point(a - w, y, 0.003), ...F.point(a + w, y, 0.003)];
        c.grid([row(0.026, 0.018), row(0.05, 0.018), row(0.072, 0.022), row(0.087, 0.034)], 'tweedLine', { ink: false });
      }
      c.orb([0, 0.094, 0.014], [0.019, 0.011, 0.019], 'tweed', { seg: 7, ink: 0.008 });
      const peak = (r, y) => {
        const row = [];
        for (let i = 0; i <= 9; i++) {
          const a = -1.08 + (i / 9) * 2.16;
          row.push(Math.sin(a) * (0.17 + r * 0.42), y - 0.02 * Math.cos(a) - r * 0.2, 0.012 + Math.cos(a) * (0.172 + r));
        }
        return row;
      };
      c.grid([peak(-0.03, -0.012), peak(0.06, -0.014), peak(0.09, -0.012), peak(0.095, -0.003), peak(0.086, 0.007), peak(0.045, 0.014), peak(-0.02, 0.022)], 'tweedLo', { to: 'tweed', ink: 0.013 });
    });
  },

  deerstalker(c) {
    const F = new Form([[1.77, 0.166, 0.174, 0.176, 2.1], [1.81, 0.171, 0.179, 0.181, 2.1], [1.86, 0.164, 0.171, 0.173, 2.1], [1.905, 0.138, 0.144, 0.146, 2.1], [1.937, 0.094, 0.098, 0.1, 2], [1.95, 0.045]], { steps: 2 });
    c.loft(F, 'checkLo', { to: 'check', seg: 20 });
    // Window-pane check: hoops and ribs.
    for (const y of [1.825, 1.885]) c.band(F, y - 0.004, y + 0.004, 0.0025, 'checkLine', { seg: 20, ink: false, edge: 0.001, sink: 0 });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + TAU / 16;
      const row = (y) => [...F.point(a - 0.022, y, 0.003), ...F.point(a + 0.022, y, 0.003)];
      c.grid([1.785, 1.82, 1.86, 1.9, 1.932].map(row), 'checkLine', { ink: false });
    }
    // Peaks fore and aft.
    for (const s of [1, -1]) {
      const peak = (r, y) => {
        const row = [];
        for (let i = 0; i <= 10; i++) {
          const a = -1.0 + (i / 10) * 2.0;
          row.push(Math.sin(a) * (0.168 + r * 0.45) * s, 1.785 + y - r * 0.34 * Math.cos(a), Math.cos(a) * (0.172 + r) * s);
        }
        return row;
      };
      c.grid([peak(-0.02, -0.006), peak(0.06, -0.006), peak(0.09, -0.004), peak(0.094, 0.002), peak(0.086, 0.01), peak(0.05, 0.012), peak(-0.02, 0.012)], 'checkLo', { to: 'check', ink: 0.013 });
    }
    // Ear flaps, tied over the top with a ribbon.
    c.both(() => {
      c.sweep([[-0.172, 1.79, -0.0, 0.058, 0.012], [-0.183, 1.835, -0.0, 0.066, 0.015], [-0.166, 1.895, -0.0, 0.052, 0.014], [-0.112, 1.95, -0.0, 0.028, 0.012], [-0.05, 1.972, 0, 0.012, 0.008]], 'checkLo', { to: 'check', seg: 8, face: [-1, 0, 0], ink: 0.01 });
      c.sweep([[0, 1.972, 0, 0.01], [-0.03, 1.995, 0.01, 0.02, 0.011], [-0.062, 1.99, 0.012, 0.02, 0.011], [-0.04, 1.972, 0.004, 0.012, 0.008], [0, 1.97, 0, 0.008]], 'own', { seg: 6, ink: 0.008 });
    });
    c.orb([0, 1.976, 0.002], [0.016, 0.013, 0.016], 'own', { seg: 7, ink: 0.008 });
  },

  crown(c) {
    // Velvet cap, an ermine band and eight gold points.
    c.loft([[1.8, 0.158, 0.164, 0.166], [1.86, 0.17, 0.174, 0.176], [1.91, 0.15, 0.154, 0.156], [1.935, 0.1, 0.103, 0.104], [1.943, 0.05]], 'ownLo', { to: 'own', seg: 14 });
    const E = new Form([[1.765, 0.172, 0.18, 0.18], [1.785, 0.182, 0.19, 0.19], [1.81, 0.18, 0.188, 0.188], [1.822, 0.17, 0.178, 0.178]]);
    c.loft(E, 'ermine', { seg: 18, to: 'white' });
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * TAU + 0.28;
      const p = E.point(a, 1.8, 0.003);
      const q = E.point(a - 0.045, 1.785, 0.003);
      const r = E.point(a + 0.045, 1.785, 0.003);
      c.grid([[...q, ...r], [...p, ...p]], 'ink', { ink: false, up: [0, 0, 1] });
    }
    const n = 16;
    const ring = (r, y, jag) => Array.from({ length: n }, (_, i) => {
      const a = (i / n) * TAU;
      const k = i % 2 ? 0 : 1;
      return [Math.sin(a) * (r + jag * k * 0.2), y + jag * k, Math.cos(a) * (r + jag * k * 0.2) * 1.045];
    }).flat();
    c.grid([ring(0.172, 1.815, 0), ring(0.181, 1.818, 0), ring(0.186, 1.862, 0), ring(0.196, 1.892, 0.075), ring(0.189, 1.893, 0.074), ring(0.176, 1.862, 0), ring(0.17, 1.82, 0)], 'brassLo', { to: 'brass', closed: true, ink: 0.012 });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      c.orb([Math.sin(a) * 0.212, 1.972, Math.cos(a) * 0.221], 0.0175, 'brass', { to: 'brassHi', seg: 7, ink: 0.009 });
      const p = [Math.sin(a) * 0.186, 1.845, Math.cos(a) * 0.194];
      c.stud(p, [Math.sin(a), 0, Math.cos(a)], 0.015, i % 2 ? 'ruby' : 'pearl', { seg: 6, h: 0.008 });
    }
  },

  hardhat(c) {
    const F = new Form([[1.772, 0.178, 0.19, 0.188, 2.2], [1.8, 0.181, 0.193, 0.191, 2.2], [1.86, 0.172, 0.184, 0.182, 2.2], [1.91, 0.146, 0.157, 0.155, 2.1], [1.945, 0.1, 0.108, 0.106, 2], [1.958, 0.05]], { steps: 2 });
    c.loft(F, 'helmetLo', { to: 'helmet', seg: 20 });
    // Three ribs over the top.
    for (const x of [-0.055, 0, 0.055]) {
      const pts = [];
      for (const y of [1.83, 1.88, 1.92, 1.943]) pts.push([...F.point(F.angle(x, y), y, 0.002), x ? 0.009 : 0.014, 0.01]);
      const back = pts.slice().reverse().map((_, i) => {
        const y = [1.943, 1.92, 1.88, 1.83][i];
        return [...F.point(F.angle(x, y, true), y, 0.002), x ? 0.009 : 0.014, 0.01];
      });
      c.sweep([...pts, ...back], 'helmet', { seg: 5, ink: 0.007, face: [0, 1, 0.01] });
    }
    c.band(F, 1.776, 1.8, 0.007, 'own', { seg: 20, ink: 0.006 });
    const peak = (r, y) => {
      const row = [];
      for (let i = 0; i <= 10; i++) {
        const a = -1.15 + (i / 10) * 2.3;
        const k = 0.35 + 0.65 * Math.cos(a) ** 0.8;
        row.push(Math.sin(a) * (0.18 + r * k * 0.5), 1.776 + y - r * k * 0.16, Math.cos(a) * (0.19 + r * k));
      }
      return row;
    };
    c.grid([peak(-0.02, -0.005), peak(0.05, -0.006), peak(0.072, -0.004), peak(0.076, 0.002), peak(0.068, 0.009), peak(0.04, 0.012), peak(-0.02, 0.014)], 'helmetLo', { to: 'helmet', ink: 0.013 });
    // Badge.
    c.patch(F, [[-0.03, 1.835, 0.03, 1.835], [-0.03, 1.872, 0.03, 1.872]], 'own', { lift: 0.014, thick: 0.012 });
  },

  topper(c) {
    const F = new Form([[1.775, 0.168, 0.176, 0.176, 2.05], [1.83, 0.164, 0.171, 0.171, 2.05], [1.95, 0.158, 0.164, 0.164, 2.05], [2.05, 0.168, 0.174, 0.174, 2.05], [2.105, 0.184, 0.19, 0.19, 2.05]], { steps: 2 });
    c.group([0, 1.79, 0], [-0.03, 0, -0.06], () => c.group([0, -1.79, 0], [0, 0, 0], () => {
      c.loft(F, 'felt', { to: 'feltHi', seg: 20, top: 'flat' });
      c.loft([[2.1, 0.186, 0.192, 0.192, 2.05], [2.112, 0.186, 0.192, 0.192, 2.05], [2.118, 0.174, 0.18, 0.18, 2.05]], 'feltHi', { seg: 20, base: null, ink: false });
      c.band(F, 1.797, 1.856, 0.006, 'own', { seg: 20, ink: 0.006 });
      brim(c, { y: 1.787, inner: 0.16, outer: 0.243, deep: 1.05, curl: 0.05, dip: 0.012, color: 'felt', to: 'feltHi', roll: 0.01 });
    }));
  },

  bucket(c) {
    const F = new Form([[1.775, 0.17, 0.176, 0.178, 2.1], [1.82, 0.167, 0.172, 0.174, 2.1], [1.87, 0.158, 0.163, 0.165, 2.15], [1.905, 0.15, 0.154, 0.156, 2.2], [1.916, 0.136, 0.14, 0.142, 2.2]], { steps: 1 });
    c.group([0, 1.79, 0], [-0.02, 0, 0.03], () => c.group([0, -1.79, 0], [0, 0, 0], () => {
      c.loft(F, 'canvasLo', { to: 'canvas', seg: 18 });
      c.band(F, 1.8, 1.838, 0.005, 'own', { seg: 18, ink: 0.005 });
      // The brim slopes down all round, with rows of stitching.
      const n = c.sides(20);
      const ring = (r, y) => Array.from({ length: n }, (_, i) => {
        const a = (i / n) * TAU - Math.PI;
        const wave = 0.006 * Math.sin(a * 3 + 0.6);
        return [Math.sin(a) * r, y + wave * ((r - 0.16) / 0.07), Math.cos(a) * r * 1.03];
      }).flat();
      c.grid([ring(0.16, 1.782), ring(0.2, 1.758), ring(0.236, 1.733), ring(0.241, 1.739), ring(0.236, 1.747), ring(0.2, 1.772), ring(0.166, 1.798)], 'canvasLo', { to: 'canvas', closed: true });
      for (const [r, y] of [[0.186, 1.7835], [0.212, 1.766]]) c.grid([ring(r + 0.005, y - 0.0025), ring(r, y + 0.0018)], 'canvasLine', { closed: true, ink: false });
    }));
  },
};

/** Builds hat `key` on a Cloth. */
export function hat(c, key) {
  // Set back a little, so that the brows show from the front and from above.
  bigHead(c, () => c.on(BONE.HAT, () => c.group([0, 1.81, 0], [-0.055, 0, 0], () => c.group([0, -1.79, 0], null, () => HATS[key](c)))));
}
