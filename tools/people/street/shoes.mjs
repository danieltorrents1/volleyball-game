// Shoes: chunky trainers with a thick sole, and slippers. One upper, one sole; guards, tongue and laces are painted on them.
import { Form } from './cloth.mjs';

const TAU = Math.PI * 2;
const step = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Outline of a foot seen from above at angle a (0 = toes): wide at the ball, narrow in the middle. grow: metres wider, zf and zb: how far it reaches. */
function outline(a, grow, zf, zb, thin = 1) {
  const s = Math.sin(a);
  const c = Math.cos(a);
  const mid = (zf + zb) / 2;
  const half = (zf - zb) / 2 + grow;
  const z = mid + Math.sign(c) * Math.abs(c) ** 0.86 * half;
  const ball = Math.exp(-(((z - 0.125) / 0.075) ** 2));
  const heel = Math.exp(-(((z + 0.045) / 0.06) ** 2));
  const w = (0.05 + 0.0165 * ball + 0.0075 * heel) * thin + grow;
  return [-0.1 + Math.sign(s) * Math.abs(s) ** 0.78 * w, z];
}

/** Chunky trainers. Colours: upper, its light side (shine), the guard round the toes, the heel (flash), the sole, the laces. */
export function trainers(c, { upper = 'shoe', shine = 'shoeHi', guard = 'shoeLo', flash = 'own', sole = 'bubble', lace = 'white', high = 0 } = {}) {
  c.both((side) => c.on(side > 0 ? 'footR' : 'footL', () => {
    const n = Math.round(c.sides(15) / 2) * 2;
    const ring = (y, grow, zf, zb, thin, tilt = 0) => Array.from({ length: n }, (_, i) => {
      const a = (i / n) * TAU - Math.PI;
      const [x, z] = outline(a, grow, zf, zb, thin);
      return [x, y + tilt * (z - 0.05), z];
    }).flat();
    // The sole swells a little and turns up at the toes.
    const up = (row, k) => row.map((v, i) => (i % 3 === 1 ? v + k * step(0.13, 0.22, row[i + 1]) : v));
    c.grid([up(ring(0, -0.006, 0.196, -0.088), 0.012), up(ring(0.012, 0.006, 0.2, -0.092), 0.01), up(ring(0.034, 0.0055, 0.2, -0.092), 0.006), up(ring(0.047, -0.003, 0.196, -0.088), 0.004)], 'bubbleLo', {
      to: sole, closed: true, base: 'flat', top: null, fine: 0.8, care: 2, gloss: 0.2, name: 'sole',
      paint: (p) => (p.y > 0.0015 && p.y < 0.026 && Math.abs(Math.sin(p.u * 95)) < 0.2 ? ['shoeLo', 0.5] : null),
    });
    // The upper runs up the instep to the ankle.
    const rows = [ring(0.04, 0.001, 0.194, -0.087), ring(0.062, 0.0015, 0.19, -0.089, 1, 0.01), ring(0.086, -0.004, 0.158, -0.09, 0.98), ring(0.107, -0.007, 0.112, -0.088, 0.96), ring(0.128, -0.007, 0.082, -0.085, 0.92), ring(0.14 + high, -0.004, 0.072, -0.081, 0.94), ring(0.143 + high, -0.011, 0.062, -0.072, 0.9), ring(0.12, -0.014, 0.056, -0.066, 0.88)];
    c.grid(rows, upper, {
      to: shine, closed: true, base: null, top: null, gloss: 0.22, name: 'shoe', care: 3, fine: 1.35,
      paint: ({ x, y, z }) => {
        const across = Math.abs(Math.abs(x) - 0.1);
        const front = z > 0.03;
        // Tongue with laces across it, a collar, a guard round the toes, a coloured heel.
        const tongue = front && across < 0.02 + 0.006 * step(0.05, 0.1, z) && y > 0.079 - 0.02 * step(0.1, 0.16, z);
        if (front && z < 0.135 && across < 0.033 && y > 0.074) {
          const t = (z - 0.052) / 0.0195;
          if (t > 0 && t < 4.1 && Math.abs(t - Math.floor(t) - 0.45) < 0.2 && across < 0.029) return lace;
        }
        if (tongue) return z < 0.145 ? guard : [guard, 0.75];
        if (across > 0.026 && across < 0.033 && front && z < 0.14 && y > 0.07) return [guard, 0.55];
        if (y < 0.052 + 0.02 * step(0.1, 0.19, z) + 0.006 * step(0, -0.08, z)) return guard;
        if (z < -0.052 && y < 0.125) return flash;
        if (Math.abs(y - 0.066 - (z + 0.03) * 0.32) < 0.0052 && z > -0.045 && z < 0.055) return flash;
        return y > 0.13 + high ? [guard, 0.8] : null;
      },
    });
  }));
}

/** Smooth leather shoes, or sandals over socks: `strap` leaves the toes in the colour of the sock. */
export function plainShoes(c, { upper = 'leather', shine = 'leatherHi', sole = 'ink', sock = null } = {}) {
  trainers(c, { upper, shine, guard: upper, flash: upper, sole, lace: sock || shine });
}

/** Fluffy slippers. */
export function slippers(c, { cloth = 'slipper', light = 'slipperHi', wool = 'cream' } = {}) {
  c.both((side) => c.on(side > 0 ? 'footR' : 'footL', () => {
    const n = Math.round(c.sides(14) / 2) * 2;
    const ring = (y, grow, zf, zb, thin) => Array.from({ length: n }, (_, i) => { const [x, z] = outline((i / n) * TAU - Math.PI, grow, zf, zb, thin); return [x, y, z]; }).flat();
    c.grid([ring(0, 0, 0.19, -0.086), ring(0.008, 0.005, 0.192, -0.09), ring(0.026, 0.004, 0.192, -0.09)], 'creamLo', { to: 'cream', closed: true, base: 'flat', name: 'sole', fine: 0.7 });
    c.grid([ring(0.022, 0.001, 0.19, -0.086), ring(0.056, 0.004, 0.186, -0.09), ring(0.08, -0.001, 0.158, -0.088), ring(0.092, -0.004, 0.1, -0.082, 0.95), ring(0.094, -0.012, 0.075, -0.066, 0.9)], cloth, { to: light, closed: true, name: 'shoe' });
    // A woolly cuff and a pompom.
    c.sweep(Array.from({ length: 11 }, (_, i) => [-0.1 + Math.sin((i / 10) * TAU) * 0.05, 0.092 + 0.012 * Math.cos((i / 10) * TAU), 0.004 + Math.cos((i / 10) * TAU) * 0.066, i % 2 ? 0.019 : 0.0155]), wool, { to: 'white', seg: 6, base: null, top: null });
    c.orb([-0.1, 0.11, 0.118], [0.028, 0.026, 0.028], wool, { to: 'white', seg: 8, until: 1 });
  }));
}

export const SOCK = new Form([[0.1, 0.05, 0.052, 0.056], [0.16, 0.05, 0.052, 0.055], [0.25, 0.052, 0.053, 0.056]], { x: -0.1 });
/** Socks that show between shoe and trousers. */
export function socks(c, color = 'white', top = 0.24, o = {}) {
  c.both((side) => c.on(side > 0 ? 'legR' : 'legL', () => c.loft([[0.1, 0.05, 0.052, 0.056], [0.15, 0.05, 0.052, 0.055], [top, 0.052, 0.053, 0.056]], color, { x: -0.1, seg: 9, base: null, top: null, fine: 0.6, name: 'sock', ...o })));
}
