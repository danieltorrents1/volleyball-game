// Armour you can see: one piece per entry of GEAR, cut on the same forms as the clothes and moved by the same
// bones. Everything a fighter wears is joined into one mesh and one outline, so a full kit costs as many draw
// calls as a single hat. A piece that has had enough comes off as a copy that tumbles away by itself.
import { GEAR, SLOTS } from '../../shared/gear.js';
import { HATS } from '../../shared/constants.js';
import { THREE } from './kit.js';
import { BONE, BONES, FORMS, ORIGIN, bigHead } from './doll.js';
import { BUILD, SKIRT, STOUT } from './outfits.js';
import { DETAIL, palette, sew } from './fighter-looks.js';
import { Rig, hide, rigged } from './fighter-rig.js';
import { Cloth, Form, dye } from './tailor.js';

const PI = Math.PI;
const TAU = PI * 2;
/** Armour is never bandaged or cut open by the paint: this `wear` says so. From MAIL on it is painted as rings. */
export const HARD = 20;
export const MAIL = 40;

/** Colours of the kit itself; everything else comes from the palette of the wearer. */
const KIT = {
  riot: '#3b4058', riotLo: '#262a3d', riotHi: '#6b7494', shell: '#f4f1e8', shellLo: '#c4c0b6', knit: '#59617d', knitLo: '#3f465e', thread: '#dfe6c4',
  signRed: '#d8232a', police: '#1f4fa3', hivis: '#e4f222', strap: '#4a4f66', strapLo: '#2f3347', latex: '#fbf7ee', latexLo: '#cfc8ba',
};
/** The thickest coat stands this far off the forms that the clothes are cut on: body, arms. */
const COAT = 0.035;
const SLEEVE = 0.02;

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

const ABC = {
  P: [0.6, [[0, 0], [0, 1], [0.45, 1], [0.6, 0.85], [0.6, 0.62], [0.45, 0.46], [0, 0.46]]],
  O: [0.66, [[0.33, 0], [0.08, 0.14], [0, 0.5], [0.08, 0.86], [0.33, 1], [0.58, 0.86], [0.66, 0.5], [0.58, 0.14], [0.33, 0]]],
  L: [0.5, [[0, 1], [0, 0], [0.5, 0]]],
  I: [0.02, [[0.01, 0], [0.01, 1]]],
  T: [0.62, [[0, 1], [0.62, 1]], [[0.31, 1], [0.31, 0]]],
  E: [0.5, [[0.5, 1], [0, 1], [0, 0], [0.5, 0]], [[0, 0.5], [0.42, 0.5]]],
};

/** A word across the back, `y` its middle. */
function word(c, F, text, { y, size, width, color, lift }) {
  const list = [...text].map((ch) => ABC[ch]);
  let left = -list.reduce((sum, [w]) => sum + w + 0.24, -0.24) / 2;
  for (const [w, ...lines] of list) {
    for (const l of lines) c.stroke(F, l.map(([u, v]) => [-(left + u) * size, y + (v - 0.5) * size]), width, color, { back: true, lift });
    left += w + 0.24;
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
    // A snood of cut-proof knit, pulled up over the chin and slumped into folds.
    c.on(BONE.COLLAR, () => c.group([0, 1.5, 0], worn ? [0.05, 0, 0.12] : null, () => c.group([0, -1.5, 0], null, () => {
      const F = new Form([[1.42, 0.142, 0.142, 0.142], [1.45, 0.152, 0.156, 0.15], [1.478, 0.138, 0.144, 0.138], [1.505, 0.152, 0.162, 0.155], [1.532, 0.144, 0.158, 0.15], [1.565, 0.16, 0.182, 0.17], [1.6, 0.166, 0.194, 0.178], [1.615, 0.158, 0.186, 0.17]]);
      const sag = (a, y) => (y - 1.42) * (0.16 * Math.sin(a + 0.6) - 0.28 * FRONT(a) ** 3 * (y > 1.55 ? 1 : 0));
      c.loft(F, 'knitLo', { to: 'knit', seg: 20, base: null, top: null, dip: sag, wear: [MAIL + 1.6, 0.16], ink: 0.014 });
      const line = (y, w, color, lift) => c.band(F, y - w, y + w, lift, color, { seg: 20, dip: (a) => sag(a, y), ink: false, edge: 0.002 });
      line(1.566, 0.012, 'main', 0.006);
      for (const y of [1.45, 1.505]) line(y, 0.0035, 'thread', 0.004);
      // The label: it has been tested, honest.
      c.stroke(F, [[0.05, 1.47], [0.05, 1.505]], 0.034, 'shell', { lift: 0.01 });
      c.stroke(F, [[0.05, 1.48], [0.05, 1.496]], 0.018, 'signRed', { lift: 0.012 });
      if (worn) for (const [x, y, back] of [[-0.075, 1.53, false], [0.05, 1.52, true], [-0.06, 1.47, true]]) {
        c.stroke(F, [[x - 0.045, y - 0.022, 0.2], [x, y, 1], [x + 0.045, y + 0.024, 0.2]], 0.026, 'gash', { lift: 0.009, back });
        for (const t of [-0.018, 0.004, 0.022]) c.stroke(F, [[x + t, y - 0.014 + t * 0.5], [x + t + 0.004, y + 0.015 + t * 0.5]], 0.0045, 'thread', { lift: 0.011, back });
      }
    })));
  },

  grille(c, { worn }) {
    // An old goalkeeper's mask, on over whatever else is on the head.
    c.on(BONE.HEAD, () => bigHead(c, () => c.group([0, 1.7, 0], worn ? [0.05, 0, -0.17] : null, () => c.group([0, -1.7, 0], null, () => {
      const F = new Form([[1.53, 0.1, 0.196, 0.1, 2.2], [1.56, 0.142, 0.222, 0.12, 2.3], [1.62, 0.182, 0.243, 0.14, 2.4], [1.7, 0.196, 0.248, 0.16, 2.4], [1.78, 0.196, 0.24, 0.16, 2.3], [1.845, 0.18, 0.212, 0.15, 2.2], [1.885, 0.15, 0.176, 0.13, 2.1]]);
      const wide = 1.32;
      c.band(F, 1.532, 1.88, 0.006, 'shellLo', { to: 'shell', arc: [-wide, wide], seg: 16, mids: 6, sink: 0.014, edge: 0.01, ink: 0.014, dip: (a, k) => 0.05 * (1 - k) * (1 - FRONT(a)) - 0.03 * k * (1 - FRONT(a)) });
      const flat = (list, color, lift) => c.patch(F, list, color, { lift, across: 3 });
      // Eye holes that slope into a frown, and somebody looking out of them.
      for (const s of [-1, 1]) {
        flat([[s * 0.032, 1.668, s * 0.092, 1.684], [s * 0.024, 1.69, s * 0.112, 1.716], [s * 0.027, 1.71, s * 0.104, 1.746]], 'ink', 0.009);
        c.stud(F.point(F.angle(s * 0.062, 1.695), 1.695, 0.0095), F.normal(F.angle(s * 0.062, 1.695), 1.695), 0.0115, 'latex', { seg: 7, h: 0.001, rim: false });
        // Stripes in the wearer's colour, from the brow over each cheek.
        flat([[s * 0.1, 1.6, s * 0.128, 1.614], [s * 0.112, 1.655, s * 0.146, 1.66]], 'main', 0.009);
        flat([[s * 0.09, 1.772, s * 0.142, 1.768], [s * 0.07, 1.84, s * 0.11, 1.832]], 'main', 0.009);
        for (const [x, y] of [[0.03, 1.606], [0.062, 1.62], [0.04, 1.575]]) c.stud(F.point(F.angle(s * x, y), y, 0.0075), F.normal(F.angle(s * x, y), y), 0.0085, 'ink', { seg: 6, h: 0.001, rim: false });
      }
      flat([[-0.024, 1.765, 0.024, 1.765], [-0.03, 1.868, 0.03, 1.868]], 'main', 0.009);
      for (const y of [1.55, 1.578, 1.606, 1.632]) c.stud(F.point(0, y, 0.0075), F.normal(0, y), 0.0085, 'ink', { seg: 6, h: 0.001, rim: false });
      // Straps round the back; one of them does not last.
      const H = new Form([[1.56, 0.165, 0.15, 0.15, 2.2], [1.63, 0.182, 0.17, 0.178, 2.2], [1.7, 0.192, 0.18, 0.194, 2.2], [1.8, 0.192, 0.18, 0.196, 2.2], [1.86, 0.176, 0.17, 0.182, 2.2]]);
      for (const y of worn ? [1.79] : [1.64, 1.79]) c.band(H, y - 0.016, y + 0.016, 0.012, 'strap', { arc: [1.2, TAU - 1.2], seg: 12, ink: 0.008 });
      for (const s of [-1, 1]) c.stud([s * 0.198, 1.79, 0.052], [s, 0, 0.3], 0.013, 'silver', { seg: 6 });
      if (worn) {
        c.sweep([[-0.19, 1.64, 0.02, 0.016, 0.006], [-0.215, 1.57, -0.04, 0.016, 0.006], [-0.19, 1.5, -0.05, 0.014, 0.006]], 'strap', { seg: 6, face: [1, 0, 0], ink: 0.008 });
        // Cracked from the brow to the cheek, and mended once already.
        const crack = [[0.115, 1.85, 0.4], [0.075, 1.8], [0.098, 1.765], [0.058, 1.742, 0.8]];
        c.stroke(F, crack, 0.014, 'ink', { lift: 0.0115 });
        c.stroke(F, [[-0.128, 1.655, 0.3], [-0.085, 1.632], [-0.098, 1.6], [-0.055, 1.56, 0.3]], 0.013, 'ink', { lift: 0.0115 });
        c.stroke(F, [[0.05, 1.795], [0.13, 1.812]], 0.026, 'silver', { lift: 0.0135 });
      }
    }))));
  },

  tray(c, { build, worn }) {
    const chest = new Form(BUILD[build]);
    c.on(BONE.CHEST, () => {
      const z = build === 'stout' ? 0.248 : 0.222;
      c.group([0, 1.262, z], worn ? [-0.05, 0, 0.24] : [-0.02, 0, 0], () => {
        // A round sign, bowed a little round the chest.
        const R = 0.17;
        const bow = (x) => -1.1 * x * x;
        const n = c.sides(28);
        const ring = (r, lift) => Array.from({ length: n }, (_, i) => {
          const a = (i / n) * TAU;
          return [Math.cos(a) * r, Math.sin(a) * r, bow(Math.cos(a) * r) + lift];
        }).flat();
        c.grid([ring(R - 0.03, -0.012), ring(R, -0.004), ring(R + 0.002, 0.004), ring(R - 0.008, 0.008), ring(R - 0.02, 0.002)], 'steelLo', { to: 'steelHi', closed: true, base: 'flat', ink: 0.014 });
        const flat = (rows, color, lift, across = 6) => c.grid(rows.map(([x0, y0, x1, y1]) => Array.from({ length: across + 1 }, (_, i) => {
          const x = x0 + ((x1 - x0) * i) / across;
          return [x, y0 + ((y1 - y0) * i) / across, bow(x) + lift];
        }).flat()), color, { ink: false, up: [0, 0, 1] });
        const disc = (r, color, lift) => flat(Array.from({ length: 13 }, (_, i) => {
          const a = -PI / 2 + ((i + 0.02) / 12.04) * PI;
          return [-Math.cos(a) * r, Math.sin(a) * r, Math.cos(a) * r, Math.sin(a) * r];
        }), color, lift);
        disc(R - 0.006, 'signRed', 0.01);
        disc(R - 0.046, 'shell', 0.012);
        const line = (points, w, color, lift) => flat(points.map(([x, y, k = 1], i) => {
          const [a, b] = [points[Math.max(0, i - 1)], points[Math.min(points.length - 1, i + 1)]];
          const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
          const [dx, dy] = [(-(b[1] - a[1]) / l) * w * k, ((b[0] - a[0]) / l) * w * k];
          return [x + dx, y + dy, x - dx, y - dy];
        }), color, lift, 1);
        // Twenty.
        line([[-0.09, 0.03], [-0.082, 0.052], [-0.058, 0.063], [-0.034, 0.054], [-0.026, 0.032], [-0.034, 0.008], [-0.06, -0.022], [-0.086, -0.052]], 0.0125, 'ink', 0.015);
        line([[-0.098, -0.056], [-0.014, -0.056]], 0.0125, 'ink', 0.015);
        line(Array.from({ length: 13 }, (_, i) => [0.05 + 0.03 * Math.sin((i / 12) * TAU), 0.0 + 0.053 * Math.cos((i / 12) * TAU)]), 0.0125, 'ink', 0.015);
        if (worn) {
          line([[-0.11, -0.1, 0.1], [-0.03, -0.02], [0.03, 0.03], [0.1, 0.11, 0.1]], 0.008, 'gash', 0.018);
          line([[-0.05, 0.12, 0.1], [0.02, 0.05], [0.12, -0.03, 0.1]], 0.007, 'gash', 0.018);
          line([[-0.1, -0.105, 0.1], [-0.02, -0.028], [0.04, 0.022], [0.108, 0.1, 0.1]], 0.004, 'steelHi', 0.0195);
        }
        for (const x of [-0.115, 0.115]) c.stud([x, 0.085, bow(x) + 0.012], [x * 2, 0, 1], 0.01, 'silver', { seg: 6 });
      });
      // Luggage straps round the neck and the back.
      const strap = (points) => c.sweep(points, 'strapLo', { to: 'strap', seg: 5, ink: 0.008 });
      for (const s of [-1, 1]) {
        if (!worn || s < 0) strap([[s * 0.125, 1.36, z - 0.03, 0.012], [s * 0.128, 1.46, 0.13, 0.012], [s * 0.125, 1.512, 0.0, 0.012], [s * 0.09, 1.48, -0.13, 0.012], [s * 0.03, 1.38, -0.196, 0.012], [0, 1.26, -0.19, 0.012]]);
        const on = (a, y) => [...chest.point(a, y, COAT + 0.006), 0.012];
        strap([[s * 0.15, 1.23, z - 0.05, 0.012], on(s * 1.1, 1.235), on(s * 1.6, 1.24), on(s * 2.1, 1.25), on(s * 2.6, 1.25), on(s * 3.1, 1.25)]);
      }
      c.orb([0, 1.25, -0.196], [0.03, 0.022, 0.014], 'hivis', { seg: 6, ink: 0.009 });
    });
    if (worn) dent(c, [[0.1, 1.18, 0.21, 0.09, 0.024], [-0.11, 1.33, 0.21, 0.08, 0.02]]);
  },

  vest(c, { build, worn }) {
    const chest = new Form(BUILD[build]);
    const skirt = new Form(SKIRT[build]);
    const thick = COAT + 0.012;
    c.on(BONE.CHEST, () => c.group([0, 1.25, 0], worn ? [0, 0, 0.09] : null, () => c.group([0, -1.25, 0], null, () => {
      // Open below the arms, where the coat shows.
      for (const back of [0, PI]) {
        const top = (a, k) => (k > 0.5 ? (k - 0.5) * 2 * (-0.02 * Math.cos(a - back) ** 6) : 0);
        c.band(chest, 1.085, 1.425, thick, 'kevlarLo', { to: 'kevlar', arc: [back - 1.18, back + 1.18], seg: 14, mids: 5, ink: 0.014, edge: 0.012, dip: top });
      }
      for (const s of [-1, 1]) {
        for (const y of [1.15, 1.23]) c.band(chest, y - 0.017, y + 0.017, COAT + 0.003, 'strap', { arc: [s * PI / 2 - 0.5, s * PI / 2 + 0.5], seg: 5, ink: 0.007 });
        // Shoulder straps.
        if (!worn || s > 0) c.sweep([[s * 0.115, 1.385, chest.point(0.5, 1.385, COAT)[2], 0.036, 0.013], [s * 0.118, 1.478, 0.105, 0.036, 0.013], [s * 0.12, 1.514, 0, 0.036, 0.013], [s * 0.118, 1.48, -0.115, 0.036, 0.013], [s * 0.115, 1.385, -chest.point(0.5, 1.385, COAT)[2], 0.036, 0.013]], 'kevlar', { to: 'kevlarHi', seg: 8, face: [0, 0.8, 0.6], ink: 0.01 });
        // Pouches, and a radio on the wearer's left.
        c.patch(chest, [[s * 0.085 - 0.045, 1.115, s * 0.085 + 0.045, 1.115], [s * 0.085 - 0.045, 1.205, s * 0.085 + 0.045, 1.205]], 'kevlar', { lift: thick + 0.022, thick: 0.024, across: 3, ink: 0.01 });
        c.patch(chest, [[s * 0.085 - 0.048, 1.18, s * 0.085 + 0.048, 1.18], [s * 0.085 - 0.048, 1.212, s * 0.085 + 0.048, 1.212]], 'kevlarHi', { lift: thick + 0.028, thick: 0.012, across: 3, ink: 0.007 });
      }
      c.stroke(chest, [[0, 1.1], [0, 1.4]], 0.014, 'silverLo', { lift: thick + 0.004 });
      c.patch(chest, [[0.05, 1.29, 0.105, 1.29], [0.05, 1.385, 0.105, 1.385]], 'ink', { lift: thick + 0.026, thick: 0.028, across: 2, ink: 0.008 });
      const aerial = chest.point(chest.angle(0.092, 1.385), 1.385, thick + 0.01);
      c.sweep([[...aerial, 0.007], [aerial[0], 1.455, aerial[2], 0.005]], 'ink', { seg: 5, ink: 0.006 });
      c.patch(chest, [[-0.14, 1.305, -0.035, 1.305], [-0.14, 1.36, -0.035, 1.36]], 'shell', { lift: thick + 0.006, thick: 0.008, across: 3 });
      c.patch(chest, [[-0.13, 1.32, -0.045, 1.32], [-0.13, 1.345, -0.045, 1.345]], 'main', { lift: thick + 0.008, across: 3 });
      c.patch(chest, [[-0.145, 1.29, 0.145, 1.29], [-0.145, 1.375, 0.145, 1.375]], 'shell', { back: true, lift: thick + 0.006, thick: 0.008, across: 6 });
      word(c, chest, 'POLITE', { y: 1.333, size: 0.056, width: 0.013, color: 'police', lift: thick + 0.009 });
      for (const y of [1.15, 1.215]) c.stroke(chest, [[-0.14, y], [-0.07, y], [0, y], [0.07, y], [0.14, y]], 0.009, 'kevlarHi', { back: true, lift: thick + 0.004 });
      if (worn) {
        tear(c, chest, -0.075, 1.255, 0.085, { lift: thick + 0.004 });
        tear(c, chest, 0.07, 1.2, 0.085, { lift: thick + 0.004, back: true });
        scratch(c, chest, [[-0.02, 1.37], [0.03, 1.3], [0.05, 1.22]], { lift: thick + 0.006, edge: 'kevlarHi' });
      }
    })));
    c.on(BONE.PELVIS, () => {
      for (const back of [0, PI]) c.band(skirt, back ? 0.965 : 0.935, 1.09, COAT + 0.006, 'kevlarLo', { to: 'kevlar', arc: [back - 0.95, back + 0.95], seg: 10, mids: 2, ink: 0.012, edge: 0.01 });
      c.stroke(skirt, [[-0.1, 1.0], [0, 0.995], [0.1, 1.0]], 0.009, 'kevlarHi', { lift: COAT + 0.0095 });
      if (worn) tear(c, skirt, 0.07, 1.0, 0.05, { lift: COAT + 0.0085 });
    });
  },

  cuirass(c, { build, worn }) {
    const chest = new Form(BUILD[build]);
    const skirt = new Form(SKIRT[build]);
    const lift = COAT + 0.011;
    const cut = (a, k) => (k > 0.4 ? ((k - 0.4) / 0.6) * (-0.045 * SIDE(a) ** 3 - 0.04 * FRONT(a) ** 6) : 0);
    c.on(BONE.CHEST, () => {
      // Black plastic over the wearer's own colour, which shows at the neck, the arms and the waist.
      c.band(chest, 1.1, 1.462, COAT + 0.003, 'mainMid', { to: 'main', seg: 22, mids: 2, dip: cut, ink: 0.009 });
      c.band(chest, 1.085, 1.435, lift, 'riotLo', { to: 'riot', seg: 24, mids: 5, dip: cut, ink: 0.015, edge: 0.012 });
      const plate = wider(chest, lift);
      // Two hard plates on the chest, three ribs over the belly, one long shield for the spine.
      for (const s of [-1, 1]) {
        c.patch(plate, [[s * 0.012, 1.262, s * 0.115, 1.268], [s * 0.012, 1.3, s * 0.142, 1.305], [s * 0.014, 1.365, s * 0.138, 1.372], [s * 0.03, 1.388, s * 0.118, 1.396]], 'riotLo', { to: 'riotHi', lift: 0.017, thick: 0.02, across: 4, ink: 0.011 });
        c.stroke(plate, [[s * 0.05, 1.368], [s * 0.115, 1.374]], 0.009, 'shell', { lift: 0.0195 });
      }
      for (const [y, w] of [[1.235, 0.118], [1.19, 0.11], [1.145, 0.1]]) c.patch(plate, [[-w, y - 0.02, w, y - 0.02], [-w - 0.004, y, w + 0.004, y], [-w, y + 0.018, w, y + 0.018]], 'riotLo', { to: 'riotHi', lift: 0.013, thick: 0.016, across: 6, ink: 0.009 });
      for (const y of [1.13, 1.185, 1.24]) c.patch(plate, [[-0.05, y - 0.024, 0.05, y - 0.024], [-0.062, y, 0.062, y], [-0.05, y + 0.024, 0.05, y + 0.024]], 'riotLo', { to: 'riotHi', back: true, lift: 0.014, thick: 0.016, across: 4, ink: 0.009 });
      // Property of somebody else. They have had a go at the label.
      c.patch(plate, [[-0.13, 1.295, 0.13, 1.295], [-0.13, 1.372, 0.13, 1.372]], 'police', { back: true, lift: 0.008, thick: 0.01, across: 6, ink: 0.007 });
      word(c, plate, 'POLITE', { y: 1.333, size: 0.048, width: 0.0115, color: 'latex', lift: 0.011 });
      if (!worn) c.stroke(plate, [[0.06, 1.352], [0.012, 1.32], [0.052, 1.313], [0.01, 1.336]], 0.007, 'signRed', { back: true, lift: 0.013 });
      for (const s of [-1, 1]) {
        c.sweep([[s * 0.118, 1.395, chest.point(0.5, 1.395, COAT)[2], 0.034, 0.013], [s * 0.122, 1.482, 0.105, 0.036, 0.013], [s * 0.124, 1.518, 0, 0.036, 0.013], [s * 0.122, 1.484, -0.115, 0.036, 0.013], [s * 0.118, 1.39, -chest.point(0.5, 1.39, COAT)[2], 0.034, 0.013]], 'riot', { to: 'riotHi', seg: 8, face: [0, 0.8, 0.6], ink: 0.011 });
        for (const y of [1.17, 1.25]) c.band(chest, y - 0.016, y + 0.016, lift + 0.007, 'strap', { arc: [s * PI / 2 - 0.42, s * PI / 2 + 0.42], seg: 5, ink: 0.007 });
      }
      if (worn) {
        scratch(c, plate, [[-0.14, 1.375], [-0.05, 1.29], [0.03, 1.17]], { lift: 0.0215, width: 0.026, edge: 'shell' });
        scratch(c, plate, [[0.05, 1.36], [0.12, 1.28]], { lift: 0.0215, width: 0.022, edge: 'shell' });
        scratch(c, plate, [[-0.13, 1.18], [0.0, 1.27], [0.1, 1.39]], { lift: 0.018, width: 0.026, back: true, edge: 'shell' });
      }
    });
    // Shoulder caps, two scales each, with a stripe in the wearer's colour.
    for (const s of [-1, 1]) c.on(BONE.JOINT + (s < 0 ? 3 : 5), () => {
      if (worn && s > 0) return;
      c.orb([s * 0.236, 1.418, 0], [0.112, 0.092, 0.114], 'riotLo', { to: 'riot', seg: 12, lat: [-0.15, 1], ink: 0.013 });
      c.orb([s * 0.232, 1.442, 0], [0.1, 0.08, 0.1], 'riot', { to: 'riotHi', seg: 12, lat: [0, 1], ink: 0.011 });
    });
    c.on(BONE.PELVIS, () => {
      c.band(skirt, 1.035, 1.1, COAT + 0.012, 'mainMid', { to: 'main', seg: 20, mids: 1, ink: 0.011 });
      const belt = wider(skirt, COAT + 0.012);
      c.patch(belt, [[-0.035, 1.042, 0.035, 1.042], [-0.035, 1.092, 0.035, 1.092]], 'ink', { lift: 0.012, thick: 0.014, across: 2, ink: 0.008 });
      for (const [a, w] of [[0, 0.5], [1.25, 0.42], [-1.25, 0.42], [PI, 0.62]]) {
        c.band(skirt, 0.925, 1.045, COAT + 0.012, 'riotLo', { to: 'riot', arc: [a - w, a + w], seg: 6, mids: 1, ink: 0.012, edge: 0.01 });
        c.band(wider(skirt, COAT + 0.012), 0.975, 0.99, 0.006, 'riotHi', { arc: [a - w * 0.8, a + w * 0.8], seg: 5, ink: false });
      }
    });
    if (worn) dent(c, [[0.1, 1.2, 0.22, 0.085, 0.026], [-0.09, 1.34, 0.22, 0.07, 0.022], [0.08, 1.3, -0.2, 0.09, 0.022], [-0.11, 0.98, 0.18, 0.07, 0.016]]);
  },

  mitts(c, { worn }) {
    // Goalkeeper's gloves: fat latex fingers, a wide strap, and room for a second pair of hands.
    c.both((side) => {
      const k = side > 0 ? 0 : 1;
      c.on(BONE.FORE + k * 2, () => {
        const F = wider(FORMS.foreArm, 0.012);
        c.band(F, 0.862, 1.0, 0.016, 'latexLo', { to: 'latex', seg: 12, mids: 2, ink: 0.013, flare: (t) => 0.012 * t });
        c.band(F, 0.905, 0.95, 0.028, 'mainMid', { to: 'main', seg: 12, ink: 0.009 });
        c.stroke(wider(F, 0.03), [[-0.262, 0.928], [-0.208, 0.928]], 0.026, 'ink', { lift: 0.004 });
        for (const x of [-0.248, -0.222]) c.stroke(wider(F, 0.03), [[x - 0.004, 0.918], [x + 0.004, 0.938]], 0.008, 'latex', { lift: 0.006 }); // two stripes
      });
      c.group([-0.235, 0.835, 0], null, () => {
        const roll = [[0.05, 0.0225], [0.0175, 0.0245], [-0.0175, 0.0245], [-0.05, 0.0225]];
        // Closed: the backs of four fingers wrapped round whatever is being held.
        const shut = new Form([[-0.092, 0.034, 0.056, 0.054, 2.6], [-0.074, 0.056, 0.076, 0.072, 2.7], [-0.03, 0.062, 0.082, 0.078, 2.6], [0.03, 0.06, 0.074, 0.07, 2.4], [0.07, 0.058, 0.064, 0.062, 2.3]]);
        c.loft(shut, 'mainMid', { to: 'main', seg: 12, bone: BONE.FIST + k });
        for (const [z, r] of roll) c.sweep([[-0.06, 0.012, z, r * 0.7], [-0.066, -0.035, z, r], [-0.036, -0.084, z, r], [0.024, -0.09, z, r], [0.058, -0.04, z, r * 0.9]], 'latexLo', { to: 'latex', seg: 6, bone: BONE.FIST + k, ink: 0.01 });
        c.sweep([[0.02, 0.03, 0.056, 0.026], [0.054, 0.0, 0.086, 0.031], [0.058, -0.05, 0.072, 0.024]], 'latex', { seg: 7, bone: BONE.FIST + k, ink: 0.012 });
        // Open: a paddle.
        const open = new Form([[-0.092, 0.034, 0.078, 0.074, 2.8], [-0.07, 0.04, 0.084, 0.08, 2.7], [-0.01, 0.048, 0.078, 0.074, 2.5], [0.03, 0.053, 0.066, 0.064, 2.4], [0.07, 0.056, 0.062, 0.062, 2.3]]);
        c.loft(open, 'mainMid', { to: 'main', seg: 12, bone: BONE.OPEN + k });
        roll.forEach(([z, r], i) => c.sweep([[-0.012, -0.05, z, r], [-0.004, -0.13, z * 1.2, r * 1.08], [0.004, -0.19 + (i % 3 ? 0 : 0.018), z * 1.35, r]], 'latexLo', { to: 'latex', seg: 6, bone: BONE.OPEN + k, ink: 0.01 }));
        c.sweep([[0.01, 0.03, 0.044, 0.026], [0.024, 0.0, 0.106, 0.031], [0.028, -0.055, 0.142, 0.024]], 'latex', { seg: 7, bone: BONE.OPEN + k, ink: 0.012 });
        for (const [F, bone, w] of [[shut, BONE.FIST + k, 0.0], [open, BONE.OPEN + k, 0.0]]) c.on(bone, () => {
          // A patch of the logo colour on the back of the hand.
          c.stud(F.point(-PI / 2, 0.02 + w, 0.002), F.normal(-PI / 2, 0.02), 0.026, 'hivis', { seg: 8, h: 0.004, rim: false });
          if (worn) for (const [a, y, r] of [[-1.15, 0.03, 0.026], [2.5, 0.0, 0.03], [0.3, 0.02, 0.028]]) {
            c.stud(F.point(a, y, 0.003), F.normal(a, y), r, 'gash', { seg: 7, h: 0.003, rim: false });
            c.orb(F.point(a, y - 0.004, 0.006), r * 0.62, 'lint', { seg: 6, ink: 0.006 });
          }
        });
      }, 1.12);
    });
  },

  sleeves(c, { worn }) {
    // Knitted from something that blades hate: dark, with a pale thread running round it.
    c.both((side) => {
      const k = side > 0 ? 0 : 2;
      const upper = wider(FORMS.upperArm, SLEEVE + 0.006);
      const fore = wider(FORMS.foreArm, SLEEVE + 0.008);
      const rings = (y) => [MAIL + y, 0.085];
      const from = worn && side > 0 ? 1.25 : 1.13;
      const ruck = (i) => (a) => 0.007 * Math.sin(a * 2 + i * 1.7);
      const threads = (F, ys) => ys.forEach((y, i) => c.band(F, y - 0.004, y + 0.004, 0.0045, 'thread', { seg: 12, ink: false, edge: 0.0015, dip: ruck(i) }));
      c.on(BONE.ARM + k, () => {
        c.loft({ rings: upper.rings.filter((r) => r[0] > from) }, 'knitLo', { to: 'knit', seg: 12, wear: rings(1.45) });
        c.band(upper, 1.335, 1.372, 0.007, 'mainMid', { to: 'main', seg: 12, ink: 0.008 });
        threads(upper, worn && side > 0 ? [1.29] : [1.17, 1.21, 1.25, 1.29]);
        if (worn && side > 0) for (const [a, y] of [[-2.4, 1.2], [-1.2, 1.215], [0.4, 1.19], [1.7, 1.21]]) c.sweep([[...upper.point(a, 1.262, 0), 0.02, 0.008], [...upper.point(a + 0.2, y, 0.014), 0.003, 0.003]], 'thread', { seg: 5, ink: 0.007 });
      });
      // The garment's own colour stays on the shoulder.
      if (!worn || side < 0) c.orb([-0.235, 1.14, -0.002], [0.083, 0.078, 0.087], 'knit', { seg: 10, bone: BONE.JOINT + 4 + k, wear: rings(1.22), ink: 0.01 });
      c.on(BONE.FORE + k, () => {
        c.loft({ rings: fore.rings.filter((r) => r[0] < 1.15) }, 'knitLo', { to: 'knit', seg: 12, base: 'flat', wear: rings(1.16) });
        threads(fore, [0.95, 0.99, 1.03, 1.07]);
        c.band(fore, 0.882, 0.918, 0.008, 'hivis', { seg: 12, ink: 0.009 });
        if (worn) for (const [a, y] of [[0.2, 1.0], [2.6, 1.04], [-1.6, 0.98]]) {
          const p = [fore.point(a, y - 0.03, 0.008), fore.point(a + 0.3, y, 0.009), fore.point(a + 0.5, y + 0.03, 0.008)];
          c.sweep(p.map((q, i) => [...q, i === 1 ? 0.013 : 0.003, 0.003]), 'gash', { seg: 5, ink: false });
          c.sweep([[...fore.point(a + 0.3, y, 0.01), 0.004], [...fore.point(a + 0.45, y - 0.03, 0.03), 0.003]], 'thread', { seg: 4, ink: 0.005 });
        }
      });
    });
  },

  wellies(c, { worn }) {
    // Football socks pulled up over the trousers, with a shin pad under each.
    c.both((side) => {
      const k = side > 0 ? 0 : 1;
      c.on(BONE.SHIN + k * 2, () => {
        const flop = worn && side > 0;
        const top = flop ? 0.3 : 0.462;
        const F = new Form([[0.085, 0.084, 0.092, 0.086], [0.14, 0.08, 0.086, 0.084], [0.22, 0.085, 0.092, 0.095], [0.32, 0.092, 0.1, 0.106], [0.4, 0.097, 0.103, 0.111], [0.48, 0.1, 0.105, 0.11]], { x: -0.1 });
        // The pad itself: a hard shell that shows above the sock.
        c.band(F, 0.17, flop ? 0.452 : 0.49, 0.013, 'shellLo', { to: 'shell', arc: [-0.92, 0.92], seg: 8, mids: 3, ink: 0.013, edge: 0.01, dip: (a, t) => -0.035 * t * (1 - Math.cos(a)) });
        for (const x of [-0.128, -0.1, -0.072]) c.stroke(F, [[x, flop ? 0.32 : 0.462], [x, flop ? 0.425 : 0.48]], 0.007, 'steelLo', { lift: 0.0165 });
        c.loft({ rings: [...F.rings.filter((r) => r[0] < top), F.at(top)].map((r) => [r[0], r[1] + 0.004, r[2] + 0.018, r[3] + 0.004, r[4], r[5], r[6]]) }, 'mainMid', { to: 'main', seg: 14, base: 'flat', top: 'flat', ink: 0.015 });
        const S = new Form(F.rings.map((r) => [r[0], r[1] + 0.004, r[2] + 0.018, r[3] + 0.004, r[4], r[5], r[6]]));
        // Turned over at the top, two hoops below it, and tape round the ankle.
        c.band(S, top - 0.045, top + 0.004, 0.011, flop ? 'mainMid' : 'main', { seg: 14, ink: 0.011, dip: flop ? (a) => 0.02 * Math.sin(a * 2 + 1) : undefined });
        for (const y of flop ? [0.262, 0.226] : [0.39, 0.352]) c.band(S, y - 0.0095, y + 0.0095, 0.0045, 'latex', { seg: 14, ink: false, dip: flop ? (a) => 0.018 * Math.sin(a * 2 + 1) : undefined });
        c.band(S, 0.112, 0.142, 0.006, 'latexLo', { to: 'latex', seg: 14, ink: 0.008 });
        if (flop) c.band(S, 0.165, 0.195, 0.012, 'mainMid', { seg: 14, ink: 0.01, dip: (a) => 0.012 * Math.sin(a * 2) });
        if (worn) {
          if (side > 0) c.stroke(F, [[-0.14, 0.43, 0.4], [-0.1, 0.4], [-0.112, 0.37], [-0.07, 0.33, 0.4]], 0.011, 'gash', { lift: 0.018 });
          else {
            c.patch(S, [[-0.125, 0.2, -0.12, 0.2], [-0.136, 0.235, -0.09, 0.225], [-0.13, 0.28, -0.078, 0.27], [-0.1, 0.31, -0.092, 0.31]], 'gash', { lift: 0.004 });
            c.patch(S, [[-0.12, 0.215, -0.108, 0.212], [-0.126, 0.24, -0.098, 0.236], [-0.12, 0.27, -0.09, 0.265]], 'shell', { lift: 0.007 });
          }
        }
      });
    });
  },

  pads(c, { worn }) {
    // Motocross: hard cups over the knee and shin, held on with straps. Nothing at all behind.
    c.both((side) => {
      const k = side > 0 ? 0 : 2;
      const loose = worn && side > 0;
      c.on(BONE.SHIN + k, () => c.group([-0.1, 0.3, 0], loose ? [0.06, 0, 0.15] : null, () => c.group([0.1, -0.3, 0], null, () => {
        const F = wider(FORMS.shin, 0.016);
        const point = (a, t) => -0.04 * (1 - t) * (1 - Math.cos(a)) * -1 - 0.03 * t * (1 - Math.cos(a));
        c.band(F, 0.11, 0.47, 0.014, 'strapLo', { to: 'strap', arc: [-1.45, 1.45], seg: 10, mids: 3, ink: 0.013, edge: 0.012, dip: point });
        // Three plates that overlap like tiles.
        for (const [y0, y1, w, low, high] of [[0.13, 0.27, 0.86, 'shellLo', 'shell'], [0.23, 0.37, 1.02, 'mainMid', 'main'], [0.33, 0.462, 1.14, 'shellLo', 'shell']]) c.band(F, y0, y1, 0.028 + (y0 - 0.13) * 0.03, low, { to: high, arc: [-w, w], seg: 8, mids: 1, ink: 0.012, edge: 0.012, dip: (a) => 0.045 * (1 - Math.cos(a)), flare: (t, a) => 0.012 * FRONT(a) ** 4 });
        const P = wider(F, 0.03, 0.05);
        for (const x of [-0.116, -0.084]) c.stroke(P, [[x, 0.39], [x, 0.43]], 0.011, 'ink', { lift: 0.0 });
        for (const y of [0.18, 0.4]) c.band(F, y - 0.014, y + 0.014, 0.008, 'strap', { arc: [1.35, TAU - 1.35], seg: 8, ink: 0.008 });
        for (const y of [0.18, 0.4]) c.stud([-0.2, y, -0.0], [-1, 0, 0], 0.014, 'hivis', { seg: 6 });
        if (worn) scratch(c, P, [[-0.15, 0.36], [-0.1, 0.27], [-0.06, 0.17]], { lift: 0.006, width: 0.024, edge: 'latex' });
      })));
      // The knee cup, on the joint so that it stays in front when it bends.
      c.on(BONE.JOINT + 8 + k, () => c.group([-0.1, 0.5, 0], loose ? [0, 0, 0.3] : null, () => {
        c.orb([0, 0.004, 0.034], [0.096, 0.08, 0.094], 'mainMid', { to: 'main', seg: 12, ink: 0.013 });
        c.orb([0, 0.004, 0.066], [0.066, 0.056, 0.078], 'shellLo', { to: 'shell', seg: 11, ink: 0.01 });
        for (const x of [-0.022, 0.022]) c.sweep([[x, -0.026, 0.134, 0.0065], [x, 0.004, 0.142, 0.0065], [x, 0.034, 0.134, 0.0065]], 'ink', { seg: 4, ink: false });
        c.sweep([-1.9, -2.5, PI, 2.5, 1.9].map((a) => [Math.sin(a) * 0.09, 0.0, Math.cos(a) * 0.084, 0.016, 0.006]), 'strap', { seg: 6, face: [0, 0, -1], ink: 0.008 });
      }));
      c.on(BONE.THIGH + k, () => {
        const F = wider(FORMS.thigh, 0.016);
        const tip = (a, t) => -0.05 * t * (1 - Math.cos(a));
        if (!loose) {
          c.band(F, 0.565, 0.74, 0.014, 'strapLo', { to: 'strap', arc: [-1.2, 1.2], seg: 9, mids: 2, ink: 0.013, edge: 0.012, dip: tip });
          c.band(F, 0.585, 0.72, 0.028, 'shellLo', { to: 'shell', arc: [-0.82, 0.82], seg: 7, mids: 1, ink: 0.011, edge: 0.012, dip: tip });
          c.band(F, 0.628, 0.66, 0.034, 'main', { arc: [-0.74, 0.74], seg: 6, ink: 0.007, sink: -0.02, dip: tip });
        } else c.band(F, 0.555, 0.68, 0.026, 'shellLo', { to: 'shell', arc: [-0.6, 1.3], seg: 8, mids: 1, ink: 0.013, edge: 0.012, dip: (a, t) => 0.05 * t * a });
        c.band(F, 0.635, 0.665, 0.007, 'strap', { arc: [1.1, TAU - 1.1], seg: 8, ink: 0.008 });
      });
    });
  },

  greaves(c, { worn }) {
    // Off the back of a riot van: black shells all the way round, from the hip to the toes.
    c.both((side) => {
      const k = side > 0 ? 0 : 2;
      const crooked = worn && side < 0;
      c.on(BONE.SHIN + k, () => {
        const F = new Form([[0.085, 0.09, 0.098, 0.09], [0.16, 0.086, 0.092, 0.09], [0.28, 0.094, 0.098, 0.106], [0.37, 0.098, 0.102, 0.11], [0.445, 0.096, 0.104, 0.104]], { x: -0.1 });
        c.loft(F, 'riotLo', { to: 'riot', seg: 14, base: 'flat', top: 'flat', ink: 0.015 });
        // A raised shield down the front with a ridge on either side.
        c.patch(F, [[-0.14, 0.115, -0.06, 0.115], [-0.152, 0.2, -0.048, 0.2], [-0.156, 0.35, -0.044, 0.35], [-0.145, 0.418, -0.055, 0.418]], 'riotLo', { to: 'riotHi', lift: 0.016, thick: 0.018, across: 4, ink: 0.01 });
        for (const x of [-0.118, -0.082]) c.stroke(F, [[x, 0.15, 0.6], [x, 0.27], [x, 0.385, 0.6]], 0.01, 'riotHi', { lift: 0.02 });
        for (const y of [0.17, 0.35]) {
          c.band(F, y - 0.013, y + 0.013, 0.006, 'strap', { arc: [1.0, TAU - 1.0], seg: 10, ink: 0.007 });
          c.stud([-0.204, y, 0], [-1, 0, 0], 0.012, 'silver', { seg: 5 });
        }
        c.band(F, 0.42, 0.45, 0.008, 'mainMid', { to: 'main', seg: 14, ink: 0.008 });
        if (worn) scratch(c, F, [[-0.15, 0.38], [-0.1, 0.28], [-0.06, 0.17]], { lift: 0.021, width: 0.026, edge: 'shell' });
      });
      c.on(BONE.JOINT + 8 + k, () => c.group([-0.1, 0.5, 0], crooked ? [0, 0, 0.4] : null, () => {
        // Knee: a dome with ribs, as if a turtle had been arrested.
        c.orb([0, 0.002, 0.018], [0.1, 0.083, 0.108], 'riot', { to: 'riotHi', seg: 12, ink: 0.013 });
        for (const [y, w, z] of [[0.034, 0.05, 0.116], [0.002, 0.06, 0.13], [-0.03, 0.05, 0.119]]) c.sweep([[-w, y, z - 0.035, 0.009], [0, y, z, 0.011], [w, y, z - 0.035, 0.009]], 'riotLo', { seg: 5, ink: 0.006 });
      }));
      c.on(BONE.THIGH + k, () => {
        const F = wider(FORMS.thigh, 0.024);
        c.band(F, 0.54, 0.8, 0.006, 'riotLo', { to: 'riot', seg: 14, mids: 3, ink: 0.014, dip: (a, t) => -0.03 * t * (1 - Math.cos(a)) * 0.5 });
        c.patch(F, [[-0.155, 0.575, -0.045, 0.575], [-0.17, 0.65, -0.035, 0.65], [-0.165, 0.745, -0.045, 0.745]], 'riotLo', { to: 'riotHi', lift: 0.021, thick: 0.018, across: 4, ink: 0.01 });
        c.band(F, 0.545, 0.568, 0.013, 'strap', { seg: 14, ink: 0.007 });
        c.band(F, 0.748, 0.778, 0.0125, 'mainMid', { to: 'main', seg: 14, ink: 0.007 });
        if (worn) scratch(c, F, [[-0.16, 0.73], [-0.1, 0.69], [-0.05, 0.6]], { lift: 0.025, edge: 'shell' });
      });
      c.on(BONE.FOOT + (k >> 1), () => {
        for (const [z, y, w, h] of [[0.17, 0.066, 0.076, 0.038], [0.12, 0.08, 0.079, 0.044], [0.07, 0.096, 0.077, 0.048]]) {
          c.orb([-0.1, y - 0.022, z], [w, h, 0.05], 'riotLo', { to: 'riot', seg: 11, lat: [-0.1, 1], ink: 0.011 });
        }
      });
    });
    if (worn) dent(c, [[-0.12, 0.25, 0.1, 0.07, 0.022], [0.09, 0.34, 0.1, 0.07, 0.022], [0.12, 0.7, 0.12, 0.07, 0.018], [-0.08, 0.66, 0.12, 0.06, 0.016]]);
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
    const colors = { ...palette(f, HATS[f.hat % HATS.length].key, false), ...KIT };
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
