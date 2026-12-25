// Armour you can see: one piece per entry of GEAR, cut on the same forms as the clothes and moved by the same
// bones. Everything a fighter wears is joined into one mesh and one outline, so a full kit costs as many draw
// calls as a single hat. A piece that has had enough comes off as a copy that tumbles away by itself.
import { GEAR, SLOTS } from '../../shared/gear.js';
import { HATS } from '../../shared/constants.js';
import { THREE } from './kit.js';
import { BONE, BONES, FORMS, ORIGIN, bigHead } from './doll.js';
import { BUILD, NECK, SKIRT, STOUT, letters } from './outfits.js';
import { DETAIL, palette, sew } from './fighter-looks.js';
import { Rig, hide, rigged } from './fighter-rig.js';
import { Cloth, Form, dye } from './tailor.js';

const PI = Math.PI;
const TAU = PI * 2;
/** Armour is never bandaged or cut open by the paint: this `wear` says so. From MAIL on it is painted as rings. */
export const HARD = 20;
export const MAIL = 40;

const FRONT = (a) => Math.max(0, Math.cos(a));
const SIDE = (a) => Math.sin(a) ** 2;

/** The same form, further out. */
const wider = (form, w, f = w, b = f, n = 0) => new Form(form.rings.map((r) => [r[0], r[1] + w, r[2] + f, r[3] + b, r[4] + n, r[5], r[6]]));

/** A long scratch: dark, with one bright edge. Points as for `stroke`. */
function scratch(c, F, points, { width = 0.02, lift, back = false, color = 'gash', edge = 'steelHi' }) {
  const thin = points.map(([x, y], i) => [x, y, i === 0 || i === points.length - 1 ? 0.15 : 1]);
  c.stroke(F, thin.map(([x, y, k]) => [x + 0.006, y - 0.01, k]), width * 0.8, edge, { lift, back });
  c.stroke(F, thin, width, color, { lift: lift + 0.002, back });
}

/** A tear with the stuffing coming out. */
function tear(c, F, x, y, size, { lift, back = false, slant = 0.5 }) {
  const row = (t, w) => [x - w * size + t * slant * size, y + t * size, x + w * size + t * slant * size, y + t * size];
  c.patch(F, [row(-1, 0.06), row(-0.45, 0.34), row(0.1, 0.44), row(0.6, 0.26), row(1, 0.04)], 'gash', { lift: lift + 0.002, back, across: 2 });
  for (const [dx, dy, r] of [[-0.05, -0.35, 0.3], [0.2, 0.1, 0.36], [0.3, 0.5, 0.24]]) {
    const p = F.point(F.angle(x + dx * size, y + dy * size, back), y + dy * size, lift);
    c.orb(p, r * size, 'lintLo', { to: 'lint', seg: 6, ink: 0.006 });
  }
}

/** Hammers hollows into everything cut so far: [x, y, z, radius, depth], pushed in along the surface. */
function dent(c, hollows) {
  const press = (pos, nor, shade) => {
    for (let i = 0; i < pos.length; i += 3) {
      for (const [x, y, z, r, deep] of hollows) {
        const d = Math.hypot(pos[i] - x, pos[i + 1] - y, pos[i + 2] - z) / r;
        if (d >= 1) continue;
        const k = (1 - d * d) ** 2;
        for (let j = 0; j < 3; j++) pos[i + j] -= nor[i + j] * deep * k;
        if (shade) c.col[i + 1] *= 1 - 0.68 * k;
      }
    }
  };
  press(c.pos, c.nor, true);
  press(c.hull.pos, c.hull.nor, false);
}

const MAKE = {
  collar(c, { worn }) {
    // A gentleman's collar that got out of hand: it stands up to the ears, with two folded points in front.
    c.on(BONE.COLLAR, () => c.group([0, 1.5, 0], worn ? [0.05, 0, 0.16] : null, () => c.group([0, -1.5, 0], null, () => {
      const F = new Form([[1.45, 0.103, 0.112, 0.112], [1.5, 0.12, 0.132, 0.13], [1.56, 0.148, 0.158, 0.158], [1.63, 0.176, 0.186, 0.19]]);
      const wave = worn ? (a) => 0.014 * Math.sin(a * 5) : () => 0;
      c.band(F, 1.452, 1.602, 0.006, 'creamMid', { to: 'white', arc: [0.2, TAU - 0.2], seg: 20, mids: 2, sink: 0.004, ink: 0.014, dip: (a, k) => k * (wave(a) - 0.052 * FRONT(a) ** 2) });
      c.band(F, 1.456, 1.478, 0.012, 'main', { arc: [0.12, TAU - 0.12], seg: 18, ink: 0.006 });
      for (const s of [-1, 1]) {
        if (worn && s > 0) c.sweep([[0.03, 1.535, 0.14, 0.03, 0.007], [0.052, 1.49, 0.168, 0.034, 0.007], [0.06, 1.44, 0.165, 0.004, 0.004]], 'creamLo', { to: 'cream', seg: 7, face: [0, 0, 1], ink: 0.01 });
        else c.sweep([[s * 0.028, 1.55, 0.146, 0.03, 0.007], [s * 0.06, 1.532, 0.178, 0.036, 0.007], [s * 0.1, 1.5, 0.192, 0.004, 0.004]], 'cream', { to: 'white', seg: 7, face: [0, 0, 1], ink: 0.01 });
      }
      c.stud([0, 1.468, 0.13], [0, 0, 1], 0.016, 'brass', { seg: 8 });
      if (worn) for (const [a, y] of [[2.4, 1.55], [-1.7, 1.53], [1.2, 1.51]]) c.grid([[...F.point(a - 0.1, y - 0.03, 0.0085), ...F.point(a - 0.06, y - 0.035, 0.0085)], [...F.point(a + 0.06, y + 0.035, 0.0085), ...F.point(a + 0.12, y + 0.028, 0.0085)]], 'gash', { ink: false });
    })));
  },

  grille(c, { worn }) {
    c.on(BONE.HEAD, () => bigHead(c, () => c.group([0, 1.7, 0], worn ? [0.08, 0, -0.2] : null, () => c.group([0, -1.7, 0], null, () => {
      const bar = (y, z, droop, r = 0.0085) => {
        const bent = worn && y === 1.655;
        c.sweep([[-0.176, y + droop, 0.03, r], [-0.168, y + droop * 0.5, 0.13, r], [-0.1, y - (bent ? 0.05 : 0), z - 0.022, r], [0, y - (bent ? 0.02 : 0), z - (bent ? 0.012 : 0), r], [0.1, y, z - 0.022, r], [0.168, y + droop * 0.5, 0.13, r], [0.176, y + droop, 0.03, r]], 'steelLo', { to: 'steelHi', seg: 6, ink: 0.0085 });
      };
      bar(1.69, 0.245, 0.02, 0.0105);
      bar(1.655, 0.248, 0.01);
      bar(1.62, 0.244, 0);
      bar(1.583, 0.226, -0.004, 0.0105);
      for (const x of [-0.055, 0.055]) c.sweep([[x, 1.692, 0.239, 0.0085], [x, 1.64, 0.244, 0.0085], [x * 0.9, 1.582, 0.221, 0.0085]], 'steelLo', { to: 'steelHi', seg: 5, ink: 0.008 });
      // Ear plates in the wearer's colour, a strap round the back and a chin cup.
      const F = new Form([[1.56, 0.15, 0.13, 0.13, 2.2, 0.01], [1.63, 0.166, 0.158, 0.16, 2.2, 0.01], [1.7, 0.178, 0.17, 0.178, 2.2, 0.01], [1.8, 0.178, 0.17, 0.182, 2.2, 0.01]]);
      for (const s of [-1, 1]) c.sweep([[s * 0.168, 1.78, 0.03, 0.03, 0.012], [s * 0.178, 1.72, 0.025, 0.046, 0.016], [s * 0.176, 1.64, 0.03, 0.044, 0.016], [s * 0.158, 1.575, 0.05, 0.022, 0.012]], 'mainMid', { to: 'main', seg: 9, face: [s, 0, 0], ink: 0.012 });
      if (!worn) c.band(F, 1.675, 1.715, 0.012, 'leather', { arc: [1.7, TAU - 1.7], seg: 12, ink: 0.008 });
      else c.sweep([[-0.17, 1.7, -0.02, 0.018, 0.006], [-0.19, 1.62, -0.09, 0.018, 0.006], [-0.17, 1.53, -0.12, 0.016, 0.006]], 'leather', { seg: 6, face: [1, 0, 0], ink: 0.008 });
      for (const s of [-1, 1]) c.stud([s * 0.196, 1.69, 0.028], [s, 0, 0], 0.014, 'brass', { seg: 7 });
    }))));
  },

  tray(c, { build, worn }) {
    const chest = new Form(BUILD[build]);
    c.on(BONE.CHEST, () => {
      const z = build === 'stout' ? 0.232 : 0.206;
      c.group([0, 1.275, z], worn ? [-0.06, 0, 0.32] : [-0.03, 0, 0], () => {
        // An oblong with round corners, bowed a little round the chest: at(u, v) with u, v from -1 to 1.
        const W = 0.178;
        const H = 0.142;
        const bow = (x) => -1.1 * x * x;
        const n = c.sides(28);
        const ring = (k, lift) => Array.from({ length: n }, (_, i) => {
          const a = (i / n) * TAU;
          const p = (v) => Math.sign(v) * Math.abs(v) ** 0.52;
          const x = p(Math.cos(a)) * (W - k);
          const y = p(Math.sin(a)) * (H - k);
          return [x, y, bow(x) + lift];
        }).flat();
        c.grid([ring(0.03, -0.012), ring(0, 0.006), ring(0.003, 0.018), ring(0.013, 0.018), ring(0.028, 0.002)], 'brassLo', { to: 'brass', closed: true, base: 'flat', ink: 0.013 });
        // The flag, as on every tray in every gift shop.
        const X = W - 0.022;
        const Y = H - 0.022;
        const flat = (rows, color, lift, across = 6) => c.grid(rows.map(([x0, y0, x1, y1]) => Array.from({ length: across + 1 }, (_, i) => {
          const x = x0 + ((x1 - x0) * i) / across;
          return [x, y0 + ((y1 - y0) * i) / across, bow(x) + lift];
        }).flat()), color, { ink: false, up: [0, 0, 1] });
        flat([[-X, -Y, X, -Y], [-X, Y, X, Y]], 'flagBlue', 0.004);
        for (const s of [-1, 1]) {
          const slope = (w, color, lift) => flat([[-X, s * -Y - w, X, s * Y - w], [-X, s * -Y + w, X, s * Y + w]].map(([a, b, d, e]) => [a, Math.max(-Y, Math.min(Y, b)), d, Math.max(-Y, Math.min(Y, e))]), color, lift);
          slope(0.021, 'white', 0.006);
          slope(0.008, 'flagRed', 0.0075);
        }
        flat([[-X, -0.031, X, -0.031], [-X, 0.031, X, 0.031]], 'white', 0.009);
        flat([[-0.031, -Y, 0.031, -Y], [-0.031, Y, 0.031, Y]], 'white', 0.009, 1);
        flat([[-X, -0.018, X, -0.018], [-X, 0.018, X, 0.018]], 'flagRed', 0.0105);
        flat([[-0.018, -Y, 0.018, -Y], [-0.018, Y, 0.018, Y]], 'flagRed', 0.0105, 1);
        if (worn) {
          flat([[-0.115, -0.07, -0.105, -0.075], [0.03, 0.05, 0.05, 0.035], [0.105, 0.1, 0.11, 0.095]], 'gash', 0.013, 1);
          flat([[-0.1, 0.075, -0.095, 0.085], [-0.045, 0.02, -0.03, 0.035], [-0.02, -0.03, -0.017, -0.026]], 'steelHi', 0.013, 1);
        }
      });
      // String round the neck and the back.
      const rope = (points) => c.sweep(points, 'tanLo', { to: 'tan', seg: 5, ink: 0.008 });
      for (const s of [-1, 1]) {
        if (!worn || s < 0) rope([[s * 0.12, 1.4, z - 0.02, 0.009], [s * 0.115, 1.455, 0.1, 0.009], [s * 0.1, 1.5, 0.0, 0.009], [s * 0.05, 1.487, -0.108, 0.009], [0, 1.478, -0.118, 0.009]]);
        const on = (a, y) => [...chest.point(a, y, 0.014), 0.009];
        rope([[s * 0.165, 1.24, z - 0.05, 0.009], on(s * 1.3, 1.24), on(s * 1.9, 1.24), on(s * 2.5, 1.25), on(s * 3.1, 1.25)]);
      }
      for (const s of [-1, 1]) c.orb([s * 0.012, 1.25, -0.172], [0.016, 0.012, 0.012], 'tan', { seg: 6, ink: 0.007 });
    });
    if (worn) dent(c, [[0.09, 1.21, 0.2, 0.09, 0.022], [-0.1, 1.33, 0.2, 0.08, 0.018]]);
  },

  vest(c, { build, worn }) {
    const chest = new Form(BUILD[build]);
    const skirt = new Form(SKIRT[build]);
    const thick = 0.027;
    c.on(BONE.CHEST, () => c.group([0, 1.25, 0], worn ? [0, 0, 0.09] : null, () => c.group([0, -1.25, 0], null, () => {
      // Open below the arms, where the coat shows.
      for (const back of [0, PI]) {
        const top = (a, k) => (k > 0.5 ? (k - 0.5) * 2 * (-0.02 * Math.cos(a - back) ** 6) : 0);
        c.band(chest, 1.085, 1.425, thick, 'kevlarLo', { to: 'kevlar', arc: [back - 1.18, back + 1.18], seg: 14, mids: 5, ink: 0.014, edge: 0.012, dip: top });
      }
      for (const s of [-1, 1]) {
        for (const y of [1.15, 1.23]) c.band(chest, y - 0.017, y + 0.017, 0.016, 'mainLo', { arc: [s * PI / 2 - 0.5, s * PI / 2 + 0.5], seg: 5, ink: 0.007 });
        // Shoulder straps.
        if (!worn || s > 0) c.sweep([[s * 0.115, 1.385, chest.point(0.5, 1.385, 0.02)[2], 0.036, 0.013], [s * 0.118, 1.46, 0.09, 0.036, 0.013], [s * 0.12, 1.49, 0, 0.036, 0.013], [s * 0.118, 1.462, -0.1, 0.036, 0.013], [s * 0.115, 1.385, -chest.point(0.5, 1.385, 0.02)[2], 0.036, 0.013]], 'kevlar', { to: 'kevlarHi', seg: 8, face: [0, 0.8, 0.6], ink: 0.01 });
        // Pouches, and a radio on the wearer's left.
        c.patch(chest, [[s * 0.085 - 0.045, 1.115, s * 0.085 + 0.045, 1.115], [s * 0.085 - 0.045, 1.205, s * 0.085 + 0.045, 1.205]], 'kevlar', { lift: thick + 0.022, thick: 0.024, across: 3, ink: 0.01 });
        c.patch(chest, [[s * 0.085 - 0.048, 1.18, s * 0.085 + 0.048, 1.18], [s * 0.085 - 0.048, 1.212, s * 0.085 + 0.048, 1.212]], 'kevlarHi', { lift: thick + 0.028, thick: 0.012, across: 3, ink: 0.007 });
      }
      c.stroke(chest, [[0, 1.1], [0, 1.4]], 0.014, 'silverLo', { lift: thick + 0.004 });
      c.patch(chest, [[0.05, 1.29, 0.105, 1.29], [0.05, 1.385, 0.105, 1.385]], 'ink', { lift: thick + 0.026, thick: 0.028, across: 2, ink: 0.008 });
      const aerial = chest.point(chest.angle(0.092, 1.385), 1.385, thick + 0.01);
      c.sweep([[...aerial, 0.007], [aerial[0], 1.455, aerial[2], 0.005]], 'ink', { seg: 5, ink: 0.006 });
      c.patch(chest, [[-0.14, 1.305, -0.035, 1.305], [-0.14, 1.36, -0.035, 1.36]], 'flash', { lift: thick + 0.006, thick: 0.008, across: 3 });
      c.patch(chest, [[-0.13, 1.32, -0.045, 1.32], [-0.13, 1.345, -0.045, 1.345]], 'main', { lift: thick + 0.008, across: 3 });
      c.patch(chest, [[-0.145, 1.29, 0.145, 1.29], [-0.145, 1.375, 0.145, 1.375]], 'flash', { back: true, lift: thick + 0.006, thick: 0.008, across: 6 });
      letters(c, chest, 'POLITE', { y: 1.333, size: 0.058, width: 0.013, color: 'flagBlue', lift: thick + 0.009 });
      for (const y of [1.15, 1.215]) c.stroke(chest, [[-0.14, y], [-0.07, y], [0, y], [0.07, y], [0.14, y]], 0.009, 'kevlarHi', { back: true, lift: thick + 0.004 });
      if (worn) {
        tear(c, chest, -0.075, 1.255, 0.085, { lift: thick + 0.004 });
        tear(c, chest, 0.07, 1.2, 0.085, { lift: thick + 0.004, back: true });
        scratch(c, chest, [[-0.02, 1.37], [0.03, 1.3], [0.05, 1.22]], { lift: thick + 0.006, edge: 'kevlarHi' });
      }
    })));
    c.on(BONE.PELVIS, () => {
      for (const back of [0, PI]) c.band(skirt, back ? 0.965 : 0.935, 1.09, 0.021, 'kevlarLo', { to: 'kevlar', arc: [back - 0.95, back + 0.95], seg: 10, mids: 2, ink: 0.012, edge: 0.01 });
      c.stroke(skirt, [[-0.1, 1.0], [0, 0.995], [0.1, 1.0]], 0.009, 'kevlarHi', { lift: 0.0245 });
      if (worn) tear(c, skirt, 0.07, 1.0, 0.05, { lift: 0.0235 });
    });
  },

  cuirass(c, { build, worn }) {
    const chest = new Form(BUILD[build]);
    const skirt = new Form(SKIRT[build]);
    const lift = 0.024;
    const cut = (a, k) => (k > 0.4 ? ((k - 0.4) / 0.6) * (-0.03 * SIDE(a) ** 3 - 0.035 * FRONT(a) ** 6) : 0);
    const swell = (k, a) => 0.02 * Math.sin(PI * Math.min(1, k * 1.1)) * FRONT(a);
    c.on(BONE.CHEST, () => {
      // Red lining at the neck and arms, as the Life Guards have it; here it is the wearer's own colour.
      c.band(chest, 1.095, 1.452, 0.014, 'main', { seg: 22, mids: 2, dip: cut, ink: 0.008 });
      c.band(chest, 1.08, 1.43, lift, 'steelLo', { to: 'steel', seg: 24, mids: 6, dip: cut, flare: swell, ink: 0.015, edge: 0.01, tint: (x, y, z) => (z > 0 && Math.abs(x) < 0.03 ? 1.16 : 1) });
      const plate = wider(chest, lift, lift + 0.017, lift);
      c.stroke(plate, [[0, 1.12, 0.6], [0, 1.25], [0, 1.37, 0.5]], 0.014, 'steelHi', { lift: 0.004 });
      for (const s of [-1, 1]) {
        c.stroke(plate, [[s * 0.075, 1.16], [s * 0.1, 1.27], [s * 0.085, 1.36]], 0.017, 'steelHi', { lift: 0.003 });
        c.stroke(plate, [[s * 0.09, 1.13], [s * 0.115, 1.25], [s * 0.09, 1.37]], 0.012, 'steelHi', { lift: 0.003, back: true });
        // Shoulder straps of brass scales.
        const strap = [[0.128, 1.375, 0.178], [0.132, 1.45, 0.112], [0.134, 1.49, 0], [0.13, 1.455, -0.118], [0.122, 1.375, -0.178]];
        c.sweep(strap.map(([x, y, z]) => [s * x, y, z, 0.03, 0.012]), 'brassLo', { seg: 8, face: [0, 0.8, 0.6], ink: 0.011 });
        for (let i = 0; i < strap.length - 1; i++) {
          for (const t of [0.25, 0.75]) {
            const p = strap[i].map((v, j) => v + (strap[i + 1][j] - v) * t);
            const n = [0, Math.max(0.15, 1 - Math.abs(p[2]) * 5), p[2] * 6];
            const l = Math.hypot(...n);
            c.orb([s * p[0], p[1] + (n[1] / l) * 0.012, p[2] + (n[2] / l) * 0.012], [0.026, 0.013, 0.019], 'brass', { to: 'brassHi', seg: 6, ink: 0.005 });
          }
        }
      }
      const rivets = c.detail < 0.8 ? 8 : 14;
      for (let i = 0; i < rivets; i++) {
        const a = ((i + 0.5) / rivets) * TAU;
        c.stud(chest.point(a, 1.105, lift + 0.003), chest.normal(a, 1.105), 0.0085, 'brass', { seg: 5, rim: false });
      }
      if (worn) {
        scratch(c, plate, [[-0.14, 1.36], [-0.05, 1.28], [0.03, 1.16]], { lift: 0.005, width: 0.026 });
        scratch(c, plate, [[0.05, 1.35], [0.12, 1.28]], { lift: 0.005, width: 0.022 });
        scratch(c, plate, [[-0.13, 1.18], [0.0, 1.27], [0.1, 1.38]], { lift: 0.005, width: 0.026, back: true });
      }
    });
    c.on(BONE.PELVIS, () => {
      // A sash and two rows of tassets.
      c.band(skirt, 0.93, 1.0, 0.018, 'steelLo', { to: 'steel', seg: 22, ink: 0.012, dip: (a) => 0.012 * Math.cos(a * 6) });
      c.band(skirt, 0.985, 1.055, 0.026, 'steelLo', { to: 'steel', seg: 22, ink: 0.012, dip: (a) => 0.012 * Math.cos(a * 6) });
      c.band(skirt, 1.045, 1.1, 0.036, 'mainMid', { to: 'main', seg: 20, mids: 1, ink: 0.011 });
      const p = skirt.point(1.1, 1.06, 0.05);
      c.orb(p, [0.024, 0.024, 0.02], 'main', { seg: 7, ink: 0.009 });
      for (const [dx, dz] of [[0.004, 0.022], [0.03, -0.004]]) c.sweep([[p[0], p[1] - 0.01, p[2], 0.012, 0.009], [p[0] + dx + 0.008, p[1] - 0.09, p[2] + dz * 0.6, 0.022, 0.009], [p[0] + dx + 0.01, p[1] - 0.15, p[2] + dz * 0.6, 0.025, 0.01]], 'mainMid', { to: 'main', seg: 6, face: [0.7, 0, 0.7], ink: 0.009 });
    });
    if (worn) dent(c, [[0.1, 1.2, 0.2, 0.085, 0.026], [-0.09, 1.34, 0.19, 0.07, 0.02], [0.08, 1.3, -0.17, 0.09, 0.022], [-0.11, 0.98, 0.14, 0.07, 0.014]]);
  },

  mitts(c, { worn }) {
    c.both((side) => {
      const k = side > 0 ? 0 : 1;
      c.on(BONE.FORE + k * 2, () => {
        const F = wider(FORMS.foreArm, 0.008);
        c.band(F, 0.862, 0.985, 0.014, 'mainMid', { to: 'main', seg: 12, mids: 2, ink: 0.013, flare: (t) => 0.014 * t });
        c.band(F, 0.972, 1.0, 0.032, 'white', { seg: 12, ink: 0.008 });
        c.sweep([[-0.235, 0.985, -0.092, 0.006], [-0.235, 1.03, -0.112, 0.006], [-0.235, 1.03, -0.085, 0.006], [-0.235, 0.985, -0.084, 0.006]], 'white', { seg: 5, ink: 0.006 });
      });
      const dots = (F, bone, list) => c.on(bone, () => {
        for (const [a, y] of list) c.stud(F.point(a, y, 0.001), F.normal(a, y), 0.0135, 'white', { seg: 6, h: 0.002, rim: false });
      });
      c.group([-0.235, 0.835, 0], null, () => {
        const shut = new Form([[-0.1, 0.034, 0.046, 0.044, 2.4], [-0.082, 0.062, 0.078, 0.072, 2.5], [-0.03, 0.071, 0.087, 0.08, 2.5], [0.03, 0.066, 0.076, 0.072, 2.4], [0.07, 0.058, 0.064, 0.062, 2.3]]);
        c.loft(shut, 'mainMid', { to: 'main', seg: 12, bone: BONE.FIST + k });
        c.sweep([[0.02, 0.03, 0.05, 0.026], [0.052, 0.0, 0.078, 0.031], [0.058, -0.05, 0.062, 0.022]], 'main', { seg: 7, bone: BONE.FIST + k, ink: 0.012 });
        const list = [[-1.6, 0.03], [-1.9, -0.03], [-1.2, -0.03], [-2.7, 0.0], [-0.5, 0.0], [2.8, -0.05], [-1.55, -0.075]];
        dots(shut, BONE.FIST + k, list);
        const open = new Form([[-0.175, 0.024, 0.04, 0.034, 2.4], [-0.15, 0.036, 0.074, 0.066, 2.4], [-0.08, 0.043, 0.09, 0.08, 2.5], [-0.01, 0.05, 0.078, 0.074, 2.5], [0.03, 0.053, 0.066, 0.064, 2.4], [0.07, 0.056, 0.062, 0.062, 2.3]]);
        c.loft(open, 'mainMid', { to: 'main', seg: 12, bone: BONE.OPEN + k });
        c.sweep([[0.01, 0.03, 0.044, 0.026], [0.024, 0.0, 0.1, 0.03], [0.028, -0.05, 0.13, 0.02]], 'main', { seg: 7, bone: BONE.OPEN + k, ink: 0.012 });
        dots(open, BONE.OPEN + k, [[-1.6, 0.02], [-1.9, -0.05], [-1.2, -0.05], [-1.55, -0.12], [2.2, -0.03], [1.0, -0.09]]);
        if (worn) for (const [F, bone] of [[shut, BONE.FIST + k], [open, BONE.OPEN + k]]) {
          c.on(bone, () => {
            for (const [a, y, r] of [[-1.35, 0.0, 0.036], [2.5, -0.05, 0.034], [0.3, 0.02, 0.03]]) {
              c.stud(F.point(a, y, 0.002), F.normal(a, y), r, 'gash', { seg: 7, h: 0.003, rim: false });
              const p = F.point(a, y - 0.004, 0.006);
              c.orb(p, r * 0.6, 'lint', { seg: 6, ink: 0.006 });
              c.orb([p[0], p[1] + r * 0.7, p[2] + r * 0.3], r * 0.38, 'lintLo', { seg: 5, ink: 0.005 });
            }
          });
        }
      }, 1.12);
    });
  },

  sleeves(c, { worn }) {
    c.both((side) => {
      const k = side > 0 ? 0 : 2;
      const upper = wider(FORMS.upperArm, 0.014);
      const fore = wider(FORMS.foreArm, 0.017);
      const rings = (y) => [MAIL + y, 0.075];
      const from = worn && side > 0 ? 1.25 : 1.13;
      c.on(BONE.ARM + k, () => {
        c.loft({ rings: upper.rings.filter((r) => r[0] > from) }, 'mailLo', { to: 'mail', seg: 12, wear: rings(1.45) });
        c.band(upper, 1.25, 1.3, 0.008, 'mainMid', { to: 'main', seg: 12, ink: 0.008 });
        c.stud([-0.235, 1.28, 0.094], [0, 0, 1], 0.014, 'brass', { seg: 6 });
        if (worn && side > 0) for (const [a, y] of [[-2.4, 1.2], [-1.2, 1.215], [0.4, 1.19], [1.7, 1.21]]) c.sweep([[...upper.point(a, 1.262, 0), 0.02, 0.008], [...upper.point(a + 0.2, y, 0.014), 0.003, 0.003]], 'mailLo', { seg: 5, ink: 0.007 });
      });
      // A cap of cloth on the shoulder, so that everybody can still see whose arm it is.
      c.orb([-0.226, 1.41, 0], [0.093, 0.082, 0.094], 'mainMid', { to: 'main', seg: 12, bone: BONE.JOINT + 3 + k });
      if (!worn || side < 0) c.orb([-0.235, 1.14, -0.002], [0.076, 0.072, 0.08], 'mail', { seg: 10, bone: BONE.JOINT + 4 + k, wear: rings(1.22), ink: 0.01 });
      c.on(BONE.FORE + k, () => {
        c.loft({ rings: fore.rings.filter((r) => r[0] < 1.15) }, 'mailLo', { to: 'mail', seg: 12, base: 'flat', wear: rings(1.16) });
        c.band(fore, 0.888, 0.93, 0.008, 'leather', { seg: 12, ink: 0.009 });
        c.stud([-0.312, 0.91, 0], [-1, 0, 0], 0.012, 'brass', { seg: 6 });
      });
    });
  },

  wellies(c, { worn }) {
    c.both((side) => {
      const k = side > 0 ? 0 : 1;
      c.on(BONE.SHIN + k * 2, () => {
        const flop = worn && side > 0;
        const top = flop ? 0.4 : 0.452;
        const F = new Form([[0.07, 0.068, 0.074, 0.076], [0.12, 0.08, 0.084, 0.086], [0.2, 0.084, 0.085, 0.094], [0.32, 0.092, 0.092, 0.106], [0.4, 0.097, 0.099, 0.112], [0.47, 0.104, 0.106, 0.114]], { x: -0.1 });
        c.loft({ rings: [...F.rings.filter((r) => r[0] < top), F.at(top)] }, 'wellyLo', { to: 'welly', seg: 14, base: 'round', top: 'flat', ink: 0.015 });
        c.band(F, top - 0.03, top + 0.004, 0.008, flop ? 'wellyLo' : 'wellyHi', { seg: 14, ink: 0.01, dip: flop ? (a) => 0.03 * Math.sin(a * 2) - 0.012 : undefined });
        c.stroke(F, [[-0.128, 0.36], [-0.1, 0.36], [-0.072, 0.36]], 0.034, 'white', { lift: 0.004 });
        c.stroke(F, [[-0.12, 0.36], [-0.1, 0.36], [-0.08, 0.36]], 0.016, 'flagRed', { lift: 0.006 });
        // Shine down the outside, and a strap with a buckle.
        c.stroke(F, [[-0.168, 0.17, 0.4], [-0.176, 0.25], [-0.182, 0.33, 0.4]], 0.013, 'wellyHi', { lift: 0.003 });
        c.sweep([[-0.198, 0.4, -0.02, 0.014, 0.007], [-0.206, 0.35, -0.022, 0.014, 0.007], [-0.2, 0.31, -0.024, 0.012, 0.006]], 'leather', { seg: 6, face: [1, 0, 0], ink: 0.008 });
        if (worn) {
          tear(c, F, -0.085, 0.26, 0.062, { lift: 0.002, slant: -0.5 });
          for (const s of [1, -1]) c.stroke(F, [[-0.1 - 0.024, 0.15 - s * 0.018], [-0.1 + 0.024, 0.15 + s * 0.018]], 0.017, 'tan', { lift: 0.004 + s * 0.001 });
        }
      });
      c.on(BONE.FOOT + k, () => {
        c.group([-0.1, 0.05, 0], [PI / 2, 0, 0], () => c.loft([
          [-0.098, 0.044, 0.03, 0.05, 2.5], [-0.08, 0.063, 0.036, 0.086, 2.6], [-0.015, 0.068, 0.036, 0.098, 2.5], [0.045, 0.067, 0.036, 0.077, 2.4],
          [0.1, 0.076, 0.036, 0.062, 2.5], [0.165, 0.075, 0.035, 0.056, 2.5], [0.206, 0.05, 0.03, 0.034, 2.3],
        ], 'wellyLo', { to: 'welly', seg: 12 }));
        c.loft([[-0.004, 0.077, 0.108, 0.106, 2.7], [0.03, 0.081, 0.112, 0.11, 2.7]], 'creamLo', { to: 'rubber', x: -0.1, z: 0.09, seg: 13, base: 'flat', top: 'flat', ink: 0.013 });
      });
    });
  },

  pads(c, { worn }) {
    c.both((side) => {
      const k = side > 0 ? 0 : 2;
      const loose = worn && side > 0;
      const white = loose ? 'creamLo' : 'creamMid';
      c.on(BONE.SHIN + k, () => c.group([-0.1, 0.3, 0], loose ? [0.06, 0, 0.17] : null, () => c.group([0.1, -0.3, 0], null, () => {
        const F = wider(FORMS.shin, 0.012);
        c.band(F, 0.1, 0.485, 0.02, white, { to: 'white', arc: [-1.5, 1.5], seg: 10, mids: 3, ink: 0.014, edge: 0.012 });
        // Bolsters from the instep to the knee.
        for (const a of [-1.12, -0.56, 0, 0.56, 1.12]) c.sweep([0.112, 0.2, 0.3, 0.4, 0.472].map((y, i) => [...F.point(a, y, 0.02), i % 4 ? 0.022 : 0.015, 0.018]), 'creamMid', { to: 'white', seg: 6, ink: 0.0085 });
        for (const y of [0.18, 0.4]) c.band(F, y - 0.014, y + 0.014, 0.006, 'mainMid', { arc: [1.4, TAU - 1.4], seg: 8, ink: 0.007 });
        c.stud([-0.196, 0.4, -0.012], [-1, 0, 0], 0.015, 'silver', { seg: 6 });
        // The flap over the boot.
        c.band(new Form([[0.05, 0.088, 0.115, 0.08], [0.13, 0.082, 0.086, 0.08]], { x: -0.1 }), 0.06, 0.12, 0.014, 'creamMid', { to: 'cream', arc: [-1.1, 1.1], seg: 7, ink: 0.01 });
        if (worn) {
          tear(c, wider(F, 0.03), -0.1 + side * 0.02, side > 0 ? 0.33 : 0.24, 0.085, { lift: 0.006 });
          scratch(c, wider(F, 0.03), [[-0.14, 0.2], [-0.09, 0.15], [-0.06, 0.14]], { lift: 0.008, edge: 'white', color: 'creamLo' });
        }
      })));
      // Three rolls across the knee, on the joint so that they stay in front when it bends.
      c.on(BONE.JOINT + 8 + k, () => {
        for (const [y, r] of [[0.468, 0.02], [0.505, 0.025], [0.543, 0.021]]) c.sweep([-1.25, -0.62, 0, 0.62, 1.25].map((a) => [-0.1 + Math.sin(a) * 0.092, y, 0.004 + Math.cos(a) * 0.102, Math.abs(a) > 1 ? r * 0.7 : r]), white, { to: 'white', seg: 6, ink: 0.0085 });
      });
      c.on(BONE.THIGH + k, () => {
        const F = wider(FORMS.thigh, 0.012);
        if (!loose) c.band(F, 0.565, 0.74, 0.018, 'creamMid', { to: 'white', arc: [-1.25, 1.25], seg: 9, mids: 2, ink: 0.013, edge: 0.012, dip: (a, t) => -0.045 * t * (1 - Math.cos(a)) });
        else c.band(F, 0.555, 0.675, 0.03, 'creamLo', { to: 'cream', arc: [-0.6, 1.4], seg: 8, mids: 1, ink: 0.013, edge: 0.012, dip: (a, t) => 0.05 * t * a });
        c.band(F, 0.595, 0.622, 0.005, 'mainMid', { arc: [1.2, TAU - 1.2], seg: 8, ink: 0.007 });
        if (!loose) c.band(F, 0.672, 0.692, 0.023, 'main', { arc: [-0.98, 0.98], seg: 7, ink: 0.005, sink: -0.016 });
      });
    });
  },

  greaves(c, { worn }) {
    c.both((side) => {
      const k = side > 0 ? 0 : 2;
      const crooked = worn && side < 0;
      c.on(BONE.SHIN + k, () => {
        const F = new Form([[0.085, 0.082, 0.09, 0.084], [0.16, 0.078, 0.084, 0.082], [0.28, 0.086, 0.09, 0.098], [0.37, 0.09, 0.094, 0.102], [0.445, 0.088, 0.096, 0.094]], { x: -0.1 });
        c.loft(F, 'steelLo', { to: 'steel', seg: 14, base: 'flat', top: 'flat', ink: 0.015 });
        c.stroke(F, [[-0.1, 0.12, 0.6], [-0.1, 0.27], [-0.1, 0.42, 0.6]], 0.016, 'steelHi', { lift: 0.007 });
        c.band(F, 0.082, 0.108, 0.009, 'brass', { seg: 14, ink: 0.007 });
        c.band(F, 0.42, 0.446, 0.009, 'brass', { seg: 14, ink: 0.007 });
        for (const y of [0.18, 0.33]) c.stud([-0.196, y, -0.006], [-1, 0, 0], 0.011, 'brass', { seg: 5 });
        if (worn) scratch(c, F, [[-0.15, 0.36], [-0.1, 0.28], [-0.06, 0.18]], { lift: 0.008 });
      });
      c.on(BONE.JOINT + 8 + k, () => c.group([-0.1, 0.5, 0], crooked ? [0, 0, 0.4] : null, () => {
        // Knee cop with a fan on the outside.
        c.orb([0, 0.002, 0.016], [0.092, 0.075, 0.1], 'steel', { to: 'steelHi', seg: 12, ink: 0.013 });
        c.sweep([[-0.07, -0.03, 0.02, 0.03, 0.01], [-0.098, 0, 0.0, 0.052, 0.01], [-0.088, 0.035, -0.02, 0.022, 0.008]], 'steelLo', { to: 'steel', seg: 8, face: [1, 0, 0], ink: 0.011 });
        c.stud([0, 0.002, 0.114], [0, 0, 1], 0.017, 'brass', { seg: 7 });
      }));
      c.on(BONE.THIGH + k, () => {
        const F = wider(FORMS.thigh, 0.018);
        c.band(F, 0.54, 0.79, 0.006, 'steelLo', { to: 'steel', seg: 14, mids: 3, ink: 0.014, dip: (a, t) => -0.03 * t * (1 - Math.cos(a)) * 0.5 });
        c.band(F, 0.54, 0.565, 0.013, 'brass', { seg: 14, ink: 0.007 });
        c.band(F, 0.655, 0.692, 0.011, 'mainMid', { to: 'main', seg: 14, ink: 0.007 });
        if (worn) scratch(c, F, [[-0.16, 0.74], [-0.1, 0.7], [-0.05, 0.61]], { lift: 0.013 });
      });
      c.on(BONE.FOOT + (k >> 1), () => {
        for (const [z, y, w, h] of [[0.17, 0.062, 0.07, 0.034], [0.125, 0.074, 0.074, 0.04], [0.075, 0.09, 0.072, 0.044]]) {
          c.orb([-0.1, y - 0.022, z], [w, h, 0.05], 'steelLo', { to: 'steel', seg: 11, lat: [-0.1, 1], ink: 0.011 });
        }
      });
    });
    if (worn) dent(c, [[-0.12, 0.25, 0.09, 0.07, 0.022], [0.09, 0.34, 0.09, 0.07, 0.022], [0.12, 0.7, 0.11, 0.07, 0.018], [-0.08, 0.66, 0.11, 0.06, 0.016]]);
  },
};

const sewn = new Map(); // piece, state, build and detail -> what `sew` returns
const suits = new Map(); // the same for a whole kit in one player's colours

function piece(slot, w, worn, build, detail) {
  const { key } = GEAR[SLOTS[slot]][w];
  const fits = slot === 1 ? build : 'trim';
  const id = `${key},${worn},${fits},${detail}`;
  let made = sewn.get(id);
  if (!made) {
    const c = new Cloth(detail);
    MAKE[key](c, { build: fits, worn });
    for (let i = 1; i < c.wear.length; i += 2) if (c.wear[i] < MAIL - 10) c.wear[i] = HARD;
    made = { ...sew(c, ORIGIN), bones: [...new Set(c.bone)] };
    sewn.set(id, made);
  }
  return made;
}

/** One geometry out of several with the same attributes. */
function join(list) {
  const g = new THREE.BufferGeometry();
  let n = 0;
  const at = list.map(({ attributes }) => (n += attributes.position.count) - attributes.position.count);
  for (const [name, a] of Object.entries(list[0].attributes)) {
    const all = new a.array.constructor(n * a.itemSize);
    list.forEach((p, i) => all.set(p.attributes[name].array, at[i] * a.itemSize));
    g.setAttribute(name, new THREE.BufferAttribute(all, a.itemSize, a.normalized));
  }
  const index = new Uint16Array(list.reduce((sum, p) => sum + p.index.length, 0));
  let k = 0;
  list.forEach((p, i) => {
    for (const v of p.index) index[k++] = v + at[i];
  });
  g.setIndex(new THREE.BufferAttribute(index, 1));
  return g;
}

/** Suits that nobody wears any more are kept for this many players. */
const SPARE = 12;

/**
 * Everything in this kit as one mesh, or null for nothing. f = { color, hat, skin, team }. Shared by all who wear
 * the same: give it back with `takeOff`.
 */
export function suit(f, kit, worn, quality) {
  const build = STOUT.has(HATS[f.hat % HATS.length].key) ? 'stout' : 'trim';
  const detail = DETAIL[quality];
  const id = `${kit.join()},${worn.map(Number).join()},${build},${detail},${f.team >= 0 ? `t${f.team}` : f.color}`;
  let made = suits.get(id);
  if (!made) {
    const list = [];
    for (let i = 0; i < SLOTS.length; i++) {
      if (!kit[i]) continue;
      // Both states are cut at once: when a blow batters a piece in the middle of a fight there is no time for it.
      piece(i, kit[i], !worn[i], build, detail);
      list.push(piece(i, kit[i], !!worn[i], build, detail));
    }
    if (!list.length) return null;
    const colors = palette(f, HATS[f.hat % HATS.length].key, false);
    const body = join(list.map(({ attributes, index, dyes, col }) => ({ attributes: { ...attributes, color: new THREE.BufferAttribute(dye({ dyes, col }, colors), 3) }, index: index.array })));
    const line = join(list.map((p) => ({ attributes: p.line.attributes, index: p.line.index.array })));
    made = { body, line, users: 0, bones: [...new Set(list.flatMap((p) => p.bones))], size: [body.index.count / 3, line.index.count / 3] };
    suits.set(id, made);
  }
  made.users++;
  return made;
}

export function takeOff(made) {
  if (!made) return;
  made.users--;
  let spare = 0;
  for (const s of suits.values()) spare += s.users === 0;
  for (const [id, s] of suits) {
    if (spare <= SPARE) return;
    if (s.users) continue;
    s.body.dispose();
    s.line.dispose();
    suits.delete(id);
    spare--;
  }
}

/** 0 for bones on the wearer's right or in the middle, 1 for those on the left: a pair of anything comes off as two. */
function half(slot, bone) {
  if (slot < 2) return 0;
  if (bone >= BONE.HAND && bone < BONE.EYE) return (bone - BONE.HAND) % 2;
  const part = bone >= BONE.JOINT ? bone - BONE.JOINT : bone;
  return part === 5 || part === 6 || part === 9 || part === 10 ? 1 : 0;
}

const FALL = 13;
const LASTS = 2.6;
const MOST = 6;
const flying = []; // all loose pieces of the page, oldest first

/** A piece of armour that has come off: it flies the way of the blow, bounces, comes to rest and shrinks away. */
export class Loose {
  /** from = matrices of the wearer at this moment, mats = what the wearer is painted with, group = where to draw it. */
  constructor(f, slot, w, d, from, mats, group, quality) {
    if (flying.length >= MOST) flying[0].dispose();
    flying.push(this);
    const kit = [0, 0, 0, 0];
    kit[slot] = w;
    this.made = suit(f, kit, [true, true, true, true], quality);
    this.rig = new Rig(BONES);
    for (let b = 0; b < BONES; b++) hide(this.rig.boneMatrices, b);
    this.from = from.slice();
    this.bones = this.made.bones.filter((b) => from[b * 16 + 13] > -100);
    this.halves = this.bones.map((b) => half(slot, b));
    this.age = 0;
    this.sphere = new THREE.Sphere(new THREE.Vector3(), 3);
    this.bits = [0, 1].map((k) => {
      const mine = this.bones.filter((_, i) => this.halves[i] === k);
      const p = [0, 0, 0];
      for (const b of mine) for (let j = 0; j < 3; j++) p[j] += from[b * 16 + 12 + j] / mine.length;
      const s = k ? 1 : -1;
      // Tumbles forwards over the blow, a little to its own side.
      const x = (d?.[0] || 0) * 2.4 + (slot > 1 ? from[0] * s * 0.9 : 0);
      const z = (d?.[2] || 0) * 2.4 + (slot > 1 ? from[2] * s * 0.9 : 0);
      const l = Math.hypot(x, z) || 1;
      return { pivot: p, p: [...p], v: [x, 3.1 + 0.4 * k, z], axis: [z / l, 0.25 * s, -x / l], turned: 0, spin: 9 - k * 2, low: slot === 1 ? 0.13 : 0.08, m: new Float64Array(9) };
    });
    this.meshes = [rigged(this.rig, this.sphere, this.made.body, mats.body), rigged(this.rig, this.sphere, this.made.line, mats.line)];
    this.meshes[0].customDepthMaterial = mats.depth;
    this.meshes[0].castShadow = true;
    this.group = group;
    group.add(...this.meshes);
    this.pose(1);
  }

  /** floor(x, y, z) gives the height of the ground under a point. */
  update(dt, floor) {
    if (!this.made) return;
    this.age += dt;
    if (this.age > LASTS) {
      this.dispose();
      return;
    }
    for (const b of this.bits) {
      b.v[1] -= FALL * dt;
      for (let j = 0; j < 3; j++) b.p[j] += b.v[j] * dt;
      b.turned += b.spin * dt;
      const y = floor(b.p[0], b.p[1] + 0.3, b.p[2]) + b.low;
      if (b.p[1] < y && b.v[1] < 0) {
        b.p[1] = y;
        b.v[1] = b.v[1] < -1.2 ? b.v[1] * -0.38 : 0;
        b.v[0] *= 0.55;
        b.v[2] *= 0.55;
        b.spin *= b.v[1] ? 0.5 : 0;
      }
    }
    this.pose(Math.min(1, (LASTS - this.age) * 3));
  }

  pose(size) {
    const m = this.rig.boneMatrices;
    for (const b of this.bits) {
      const [x, y, z] = b.axis;
      const l = 1 / Math.hypot(x, y, z);
      const c = Math.cos(b.turned);
      const s = Math.sin(b.turned) * l;
      const t = (1 - c) * l * l;
      const r = b.m;
      r[0] = (t * x * x + c) * size;
      r[1] = (t * x * y + s * z) * size;
      r[2] = (t * x * z - s * y) * size;
      r[3] = (t * x * y - s * z) * size;
      r[4] = (t * y * y + c) * size;
      r[5] = (t * y * z + s * x) * size;
      r[6] = (t * x * z + s * y) * size;
      r[7] = (t * y * z - s * x) * size;
      r[8] = (t * z * z + c) * size;
    }
    for (let i = 0; i < this.bones.length; i++) {
      const o = this.bones[i] * 16;
      const { m: r, p, pivot } = this.bits[this.halves[i]];
      for (let col = 0; col < 4; col++) {
        const far = col === 3;
        const x = this.from[o + col * 4] - (far ? pivot[0] : 0);
        const y = this.from[o + col * 4 + 1] - (far ? pivot[1] : 0);
        const z = this.from[o + col * 4 + 2] - (far ? pivot[2] : 0);
        for (let j = 0; j < 3; j++) m[o + col * 4 + j] = r[j] * x + r[3 + j] * y + r[6 + j] * z + (far ? p[j] : 0);
        m[o + col * 4 + 3] = far ? 1 : 0;
      }
    }
    this.sphere.center.set(this.bits[0].p[0], this.bits[0].p[1], this.bits[0].p[2]);
    this.rig.boneTexture.needsUpdate = true;
  }

  dispose() {
    if (!this.made) return;
    flying.splice(flying.indexOf(this), 1);
    this.group.remove(...this.meshes);
    this.rig.dispose();
    takeOff(this.made);
    this.made = null;
  }
}
