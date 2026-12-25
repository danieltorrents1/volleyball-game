// The recipes for the tileable textures: what brick, concrete, wood and the others look like, as arithmetic that the
// graphics card works through once at the start. Nothing has to be downloaded and every tile joins up with itself.
// make() fills four numbers for a point uv of the tile:
//   shade   0.5 = the colour of the shape as it is, less = darker, more = towards the grey of mortar and bare wear
//   rough   0 = mirror, 1 = chalk
//   high    height of the relief, 0..1 (bake.js turns it into the slope of the surface)
import { LAYER } from './table.js';

const NOISE = `
  float hash(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.13); }
  /** Smooth noise with n cells along the tile, joined up at the edges. */
  float noise(vec2 uv, vec2 n) {
    vec2 p = uv * n; vec2 i = floor(p); vec2 f = p - i; f = f * f * (3.0 - 2.0 * f);
    vec2 a = mod(i, n); vec2 b = mod(i + 1.0, n);
    return mix(mix(hash(a), hash(vec2(b.x, a.y)), f.x), mix(hash(vec2(a.x, b.y)), hash(b), f.x), f.y);
  }
  float noise(vec2 uv, float n) { return noise(uv, vec2(n)); }
  float cloud(vec2 uv, float n) { return noise(uv, n) * 0.5 + noise(uv + 0.31, n * 2.0) * 0.27 + noise(uv + 0.57, n * 4.0) * 0.15 + noise(uv + 0.13, n * 8.0) * 0.08; }
  /** Distance to the nearest stone (x), to the second nearest (y) and a number of its own for that stone (z). */
  vec3 stones(vec2 uv, float n) {
    vec2 p = uv * n; vec2 i = floor(p); vec2 f = p - i; vec3 r = vec3(9.0, 9.0, 0.0);
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(float(x), float(y)); vec2 c = mod(i + g, n);
      vec2 o = g + 0.15 + 0.7 * vec2(hash(c + 7.1), hash(c + 19.7)) - f; float d = length(o);
      if (d < r.x) r = vec3(d, r.x, hash(c + 3.3)); else if (d < r.y) r.y = d;
    }
    return r;
  }
  /** Fine straight scratches in a few directions; 1 on the scratch. */
  float scratches(vec2 uv, float n, float many) {
    float s = 0.0;
    for (int k = 0; k < 3; k++) {
      float a = float(k); vec2 q = vec2(uv.x + uv.y * (a - 1.0), uv.y * (1.0 + a) - uv.x * a);
      float r = floor(q.y * n); float at = hash(vec2(mod(r, n), a * 17.0));
      float on = step(1.0 - many, at) * step(0.62, noise(vec2(q.x + at, 0.37 * a), 3.0));
      s = max(s, on * (1.0 - abs(fract(q.y * n) * 2.0 - 1.0)));
    }
    return s;
  }`;

const RECIPES = {
  plain: 'shade = 0.5; rough = 0.62; high = 0.5;',
  // English bond is rare on estates; this is the plain stretcher bond of 225 x 75 mm bricks.
  brick: `
    vec2 g = uv * vec2(4.0, 12.0); float row = floor(g.y); g.x += 0.5 * mod(row, 2.0);
    vec2 id = vec2(mod(floor(g.x), 4.0), row); vec2 f = fract(g);
    float wob = (noise(uv, 40.0) - 0.5) * 0.012;
    vec2 edge = min(f, 1.0 - f) * vec2(0.225, 0.075) + wob * 0.35;
    float inside = smoothstep(0.0035, 0.0085, min(edge.x, edge.y));
    float own = hash(id + 0.7);
    float pit = noise(uv, 128.0) * 0.5 + noise(uv, 64.0) * 0.5;
    float sooty = cloud(uv + own, 6.0);
    shade = mix(0.60 + 0.16 * noise(uv, 90.0), 0.30 + 0.17 * own + 0.10 * (pit - 0.5) - 0.13 * smoothstep(0.55, 0.8, sooty) + 0.05 * step(0.86, own), inside);
    rough = mix(0.95, 0.80 + 0.12 * pit, inside);
    high = inside * (0.72 + 0.18 * own + 0.16 * (pit - 0.5)) + (1.0 - inside) * 0.12 * noise(uv, 90.0);`,
  // Cast against boards, with air holes, rain stains and a hairline crack.
  concrete: `
    float c = cloud(uv, 4.0); float fine = noise(uv, 170.0) * 0.6 + noise(uv, 80.0) * 0.4;
    vec3 s = stones(uv, 26.0); float hole = smoothstep(0.17, 0.09, s.x) * step(0.72, s.z);
    float run = smoothstep(0.5, 0.85, noise(uv, vec2(22.0, 2.0))) * smoothstep(0.35, 0.7, noise(uv + 0.4, 5.0));
    vec3 v = stones(uv + (noise(uv, 9.0) - 0.5) * 0.06, 3.0); float crack = smoothstep(0.012, 0.0, v.y - v.x) * smoothstep(0.45, 0.7, noise(uv + 0.2, 4.0));
    shade = 0.36 + 0.24 * c + 0.07 * (fine - 0.5) - 0.16 * hole - 0.09 * run - 0.2 * crack;
    rough = 0.74 + 0.18 * c + 0.08 * fine;
    high = 0.7 + 0.12 * (fine - 0.5) + 0.1 * c - 0.5 * hole - 0.5 * crack;`,
  // Grit in tar: light and dark stones, worn smoother in patches.
  asphalt: `
    vec3 a = stones(uv, 120.0); vec3 b = stones(uv + 0.43, 52.0); float c = cloud(uv, 3.0);
    float grit = smoothstep(0.5, 0.18, a.x); float big = smoothstep(0.42, 0.16, b.x) * step(0.6, b.z);
    float worn = smoothstep(0.4, 0.75, c);
    shade = 0.27 + 0.13 * grit * (0.4 + a.z) + 0.16 * big * (b.z - 0.45) + 0.11 * c;
    rough = 0.93 - 0.16 * worn - 0.1 * grit;
    high = mix(0.15, 0.6, grit * (0.5 + 0.5 * a.z)) + 0.4 * big - 0.2 * worn * grit + 0.1 * c;`,
  plaster: `
    float c = cloud(uv, 3.0); float f = noise(uv, 96.0) * 0.5 + noise(uv, 48.0) * 0.5;
    float run = smoothstep(0.55, 0.9, noise(uv, vec2(18.0, 2.0)));
    shade = 0.41 + 0.13 * c + 0.03 * (f - 0.5) - 0.05 * run; rough = 0.8 + 0.12 * f; high = 0.5 + 0.22 * (f - 0.5) + 0.18 * noise(uv, 14.0);`,
  // Ground along u, with handling marks. Where it is used it is bright, in the hollows dull.
  metal: `
    float g = noise(uv, vec2(4.0, 200.0)) * 0.6 + noise(uv + 0.3, vec2(9.0, 90.0)) * 0.4; float c = cloud(uv, 4.0); float s = scratches(uv, 46.0, 0.16);
    shade = 0.40 + 0.10 * (g - 0.5) + 0.09 * c + 0.12 * s; rough = clamp(0.30 + 0.16 * (g - 0.5) + 0.22 * (c - 0.4) - 0.08 * s, 0.12, 1.0); high = 0.5 + 0.25 * (g - 0.5) - 0.5 * s;`,
  // Paint on steel: orange peel, scuffs, and chips down to the primer.
  paint: `
    float c = cloud(uv, 5.0); float peel = noise(uv, 120.0) * 0.6 + noise(uv, 60.0) * 0.4;
    float chip = smoothstep(0.76, 0.775, cloud(uv + 0.27, 9.0) + 0.12 * (noise(uv, 90.0) - 0.5)); float s = scratches(uv, 40.0, 0.12);
    shade = mix(0.43 + 0.09 * c + 0.05 * s, 0.19 + 0.12 * peel, chip); rough = mix(0.36 + 0.2 * c + 0.2 * s, 0.9, chip); high = 0.72 + 0.12 * (peel - 0.5) - 0.42 * chip - 0.12 * s;`,
  rust: `
    float c = cloud(uv, 5.0); float f = cloud(uv + 0.4, 24.0); float flake = smoothstep(0.5, 0.56, c + 0.25 * (f - 0.5));
    shade = 0.24 + 0.26 * f + 0.13 * flake; rough = 0.82 + 0.16 * f; high = 0.35 + 0.35 * f + 0.25 * flake;`,
  wood: `
    float bend = (noise(uv, vec2(2.0, 5.0)) - 0.5) * 0.16; float y = uv.y + bend * 0.5;
    float ring = 0.5 + 0.5 * sin(6.2832 * (y * 9.0 + 1.4 * noise(uv, vec2(2.0, 7.0)))); float pore = noise(vec2(uv.x, uv.y), vec2(12.0, 190.0)); float fibre = noise(uv + 0.2, vec2(6.0, 110.0));
    shade = 0.33 + 0.13 * ring + 0.11 * (fibre - 0.5) - 0.16 * smoothstep(0.72, 0.95, pore) + 0.06 * noise(uv, 4.0);
    rough = 0.62 + 0.2 * (1.0 - ring) + 0.1 * fibre; high = 0.55 + 0.22 * ring + 0.18 * (fibre - 0.5) - 0.4 * smoothstep(0.72, 0.95, pore);`,
  glass: `
    float smear = cloud(uv + vec2(noise(uv, 5.0) * 0.2, 0.0), 4.0); float dust = smoothstep(0.6, 0.9, cloud(uv + 0.6, 7.0));
    shade = 0.47 + 0.05 * dust; rough = 0.05 + 0.13 * smoothstep(0.45, 0.8, smear) + 0.2 * dust; high = 0.5 + 0.2 * noise(uv, 3.0);`,
  plastic: 'float f = noise(uv, 150.0) * 0.5 + noise(uv, 75.0) * 0.5; float c = cloud(uv, 4.0); float s = scratches(uv, 50.0, 0.1); shade = 0.44 + 0.08 * c + 0.06 * s; rough = 0.42 + 0.18 * c + 0.15 * s; high = 0.5 + 0.3 * (f - 0.5) - 0.2 * s;',
  rubber: 'float f = noise(uv, 128.0) * 0.6 + noise(uv, 40.0) * 0.4; float c = cloud(uv, 4.0); shade = 0.40 + 0.16 * c + 0.06 * (f - 0.5); rough = 0.78 + 0.18 * f; high = 0.5 + 0.4 * (f - 0.5);',
  // Over and under: 20 threads each way.
  cloth: `
    vec2 q = uv * 20.0; vec2 i = floor(q); vec2 f = fract(q) - 0.5; float over = mod(i.x + i.y, 2.0);
    float across = over > 0.5 ? f.y : f.x; float along = over > 0.5 ? f.x : f.y; float thread = sqrt(max(0.0, 1.0 - 3.6 * across * across)) * (1.0 - 1.1 * along * along);
    float own = hash(mod(vec2(over > 0.5 ? i.y : i.x, over), 20.0) + 5.0);
    shade = 0.31 + 0.19 * thread + 0.05 * (own - 0.5) + 0.04 * (noise(uv, 100.0) - 0.5); rough = 0.93 - 0.08 * thread; high = 0.15 + 0.75 * thread;`,
  // Ripstop: a fine weave with a stronger thread every few millimetres.
  nylon: `
    vec2 q = uv * 60.0; vec2 f = abs(fract(q) - 0.5); vec2 r = abs(fract(uv * 10.0) - 0.5); float rip = smoothstep(0.43, 0.48, max(r.x, r.y));
    float w = 1.0 - max(f.x, f.y); shade = 0.42 + 0.06 * w + 0.05 * rip; rough = 0.46 + 0.1 * (1.0 - w) + 0.06 * noise(uv, 12.0); high = 0.35 + 0.25 * w + 0.3 * rip;`,
  leather: `
    vec3 s = stones(uv + (noise(uv, 20.0) - 0.5) * 0.02, 34.0); float fold = smoothstep(0.02, 0.22, s.y - s.x); float c = cloud(uv, 4.0);
    shade = 0.29 + 0.13 * fold + 0.13 * c; rough = 0.62 - 0.16 * fold + 0.12 * c; high = 0.2 + 0.6 * fold + 0.08 * noise(uv, 100.0);`,
  skin: `
    vec3 s = stones(uv, 24.0); vec3 t = stones(uv + 0.37, 11.0); float line = smoothstep(0.0, 0.16, s.y - s.x); float pore = smoothstep(0.16, 0.05, t.x);
    shade = 0.47 + 0.03 * line - 0.05 * pore + 0.02 * (noise(uv, 40.0) - 0.5); rough = 0.52 + 0.08 * line; high = 0.4 + 0.3 * line - 0.35 * pore;`,
  // Glazed 150 mm tiles; a few have been replaced, some are crazed.
  tile: `
    vec2 g = uv * 8.0; vec2 id = floor(g); vec2 f = fract(g); vec2 e = min(f, 1.0 - f); float d = min(e.x, e.y); float inside = smoothstep(0.012, 0.03, d);
    float own = hash(id + 2.3); float c = cloud(uv, 5.0); vec3 z = stones(uv, 40.0); float craze = smoothstep(0.03, 0.0, z.y - z.x) * step(0.8, own);
    shade = mix(0.17 + 0.1 * noise(uv, 60.0), 0.44 + 0.07 * own - 0.05 * craze + 0.02 * c - 0.09 * smoothstep(0.09, 0.0, d), inside); rough = mix(0.9, 0.13 + 0.16 * c, inside);
    high = inside * (0.8 + 0.1 * smoothstep(0.02, 0.1, d) + 0.05 * (own - 0.5)) + 0.1;`,
  foliage: `
    vec3 a = stones(uv, 15.0); vec3 b = stones(uv + 0.41, 27.0); float leaf = smoothstep(0.62, 0.1, a.x); float small = smoothstep(0.6, 0.1, b.x);
    shade = 0.10 + 0.26 * leaf * (0.45 + 0.75 * a.z) + 0.17 * small * b.z; rough = 0.62 + 0.25 * (1.0 - leaf); high = 0.6 * leaf * (0.6 + 0.4 * a.z) + 0.4 * small;`,
  water: 'float a = cloud(uv, 6.0); float b = cloud(uv + 0.37, 11.0); shade = 0.5; rough = 0.07; high = a * 0.6 + b * 0.4;',
  light: 'shade = 0.5; rough = 0.6; high = 0.5;',
};

export const MAKE = `${NOISE}
  void make(int layer, vec2 uv, out float shade, out float rough, out float high) {
    ${Object.entries(RECIPES).map(([key, text]) => `if (layer == ${LAYER[key]}) { ${text} return; }`).join('\n    ')}
    shade = 0.5; rough = 0.6; high = 0.5;
  }`;
