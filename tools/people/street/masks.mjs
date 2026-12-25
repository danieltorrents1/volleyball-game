// Two that hide a head: the open helmet of the delivery rider and the rubber pigeon.
import { Form } from './cloth.mjs';
import { natural, step, stirred } from './face.mjs';
import { eyes } from './eyes.mjs';
import { drape, lining, rim, sheet } from './hoods.mjs';

const TAU = Math.PI * 2;

/** An open helmet with the visor pushed up, a broad stripe in the wearer's colour over the top. */
const SHELL = new Form([[1.585, 0.176, 0.12, 0.17, 2.2], [1.63, 0.194, 0.15, 0.196, 2.2], [1.7, 0.207, 0.18, 0.214, 2.2], [1.78, 0.211, 0.206, 0.22, 2.2], [1.85, 0.203, 0.206, 0.212, 2.15], [1.91, 0.177, 0.181, 0.186, 2.1], [1.955, 0.134, 0.138, 0.142, 2.1], [1.98, 0.082, 0.085, 0.088, 2], [1.988, 0.03]], { steps: 3 });
export function helmet(c, S) {
  const at = (a, y) => SHELL.point(a, y);
  const stripes = (p) => {
    const q = natural(p);
    if (q[1] < 1.61) return 'ink';
    if (q[2] > 0 && q[1] < 1.8) return null;
    const x = Math.abs(q[0]);
    return x < 0.034 ? ['ink', 0.9] : ['ink', 0.9 * step(0.0065, 0.0045, Math.abs(x - 0.05))];
  };
  const edge = sheet(c, at, [1.585, 1.612, 1.655, 1.7, 1.832, 1.88, 1.925, 1.96, 1.98], { y: 1.655, h: 0.155, w: 1.02, n: 2.8 }, 'mainMid', { to: 'main', seg: 18, steps: 8, name: 'helmet', gloss: 0.72, fine: 1, care: 1.6, paint: stripes, top: [0, 1.989, 0] });
  // Rubber along the edge: only the part above the lower rim.
  rim(c, at, edge, 0.0115, 'ink', { part: [-0.31, 0.31], n: 14, seg: 5, fine: 0.4, gloss: 0.3 });
  lining(c, S, at, edge, '#1d1a24', { part: [-0.33, 0.33], n: 12 });
  // Padding from its lower edge to the neck, or one would look into the back of the face from below.
  const round = Array.from({ length: 11 }, (_, i) => 1.1 + (i / 10) * (TAU - 2.2));
  c.grid([round.flatMap((a) => [Math.sin(a) * 0.02, 1.636, Math.cos(a) * 0.02 - 0.004]), round.flatMap((a) => at(a, 1.592))], '#1d1a24', { name: 'padding', fine: 0.3, until: 1 });
  // The visor, up, on two round hinges.
  c.group([0, 1.765, 0], [-0.62, 0, 0], () => {
    const V = new Form([[-0.07, 0.226, 0.245, 0.22, 2.1], [0, 0.23, 0.255, 0.223, 2.1], [0.05, 0.228, 0.252, 0.22, 2.1], [0.09, 0.222, 0.242, 0.21, 2.1]]);
    // The sky in it, and two streaks of light.
    const shine = (p) => { const s = (k, w) => step(w, w - 0.0025, Math.abs(p.u - k + p.v * 0.28)); return ['#f4f9ff', 0.85 * Math.max(s(0.3, 0.008), s(0.335, 0.0042)) * step(0.02, 0.03, p.v) * step(0.15, 0.13, p.v)]; };
    c.band(V, -0.06, 0.084, 0.003, 'visor', { to: 'visorHi', arc: [-1.42, 1.42], seg: 14, mids: 1, sink: 0.004, name: 'visor', gloss: 0.95, fine: 0.9, care: 1.6, even: true, bare: true, paint: shine });
  });
  for (const s of [-1, 1]) c.stud(SHELL.point(s * 1.5, 1.762, 0.012), [s, 0, 0.05], 0.027, 'silverLo', { seg: 9, h: 0.014, name: 'hinge', gloss: 0.6, fine: 0.5, until: 1 });
  c.sweep([[-0.168, 1.62, 0.03, 0.013, 0.005], [-0.116, 1.563, 0.092, 0.013, 0.005], [0, 1.535, 0.14, 0.014, 0.005], [0.116, 1.563, 0.092, 0.013, 0.005], [0.168, 1.62, 0.03, 0.013, 0.005]], 'ink', { seg: 5, name: 'strap', fine: 0.5 });
}

/** A rubber pigeon, pulled over the whole head. Its eyes and lids are set in by eyes.mjs, the lower half of the beak follows the jaw. */
const BIRD = new Form([[1.47, 0.142, 0.132, 0.146, 2.1], [1.5, 0.137, 0.126, 0.14, 2.1], [1.55, 0.138, 0.134, 0.142, 2.1, 0.004], [1.61, 0.158, 0.156, 0.158, 2.1, 0.008], [1.68, 0.172, 0.16, 0.178, 2.1, 0.01], [1.75, 0.174, 0.152, 0.184, 2.1, 0.01], [1.82, 0.162, 0.149, 0.174, 2.1, 0.01], [1.875, 0.126, 0.121, 0.138, 2, 0.008], [1.908, 0.076, 0.073, 0.084, 2, 0.006], [1.92, 0.024, 0.024, 0.024, 2, 0.006]], { steps: 2 });
const PECK = { eye: { x: 0.053, y: 1.73, z: 0.123, r: 0.052, squash: 0.9, up: 33, low: -47, ball: 'iris', lid: 'birdLo', fold: 'bird', edge: '#3f465e' } };
export function pigeon(c, m) {
  eyes(c, PECK, m);
  // The sheen of the neck: three rows of feathers in plum and green, printed on the rubber.
  const n = 16;
  const row = (q, i) => { const u = (Math.atan2(q[0], q[2]) / TAU) * n + (i % 2) * 0.5; const w = (u - Math.round(u)) * 2; return 1.486 + i * 0.039 + 0.026 * w * w; };
  const feathers = (p) => {
    const q = natural(p);
    if (q[1] > 1.635) return null;
    for (let i = 0; i < 4; i++) if (q[1] < row(q, i)) { const d = row(q, i) - q[1]; return d < 0.0055 ? 'birdLo' : i % 2 ? 'gleam' : 'plum'; }
    return null;
  };
  c.on(drape(1.46, 1.58), () => c.loft(BIRD, 'bird', { to: 'birdHi', seg: 18, base: null, name: 'mask', gloss: 0.5, fine: 1.2, care: 1.6, paint: feathers, fold: (p) => { const q = natural(p); const d = q[1] < 1.63 ? Math.min(...[0, 1, 2, 3].map((i) => Math.abs(q[1] - row(q, i)))) : 1; return -0.003 * step(0.009, 0, d); } }));
  const half = (k) => c.sweep(k, 'beak', { to: 'beakHi', seg: 8, face: [0, 1, 0], name: 'beak', gloss: 0.55, fine: 0.8, care: 2, bare: true });
  half([[0, 1.671, 0.148, 0.049, 0.027], [0, 1.668, 0.2, 0.041, 0.024], [0, 1.653, 0.248, 0.028, 0.02], [0, 1.628, 0.285, 0.013, 0.013], [0, 1.611, 0.292, 0.003]]);
  // The lower half hangs open a little, and wide in a shout.
  const jaw = (p) => [p[0], p[1] - (0.12 + 0.85 * m.open + 0.25 * m.teeth) * Math.max(0, p[2] - 0.15) * 0.62, p[2]];
  stirred(c, jaw, () => {
    half([[0, 1.644, 0.15, 0.038, 0.016], [0, 1.642, 0.2, 0.032, 0.014], [0, 1.638, 0.246, 0.02, 0.011], [0, 1.634, 0.272, 0.005, 0.005]]);
    c.sweep([[0, 1.654, 0.16, 0.018, 0.005], [0, 1.653, 0.22, 0.017, 0.005], [0, 1.65, 0.248, 0.008, 0.004]], 'tongue', { seg: 5, face: [0, 1, 0], name: 'tongue', until: 0, fine: 0.5 });
  });
  // The two white bumps over it.
  for (const s of [-1, 1]) c.orb([0.022 * s, 1.694, 0.188], [0.027, 0.0215, 0.03], 'cream', { to: 'white', seg: 9, name: 'cere', fine: 0.6, care: 1.6, bare: true });
}
