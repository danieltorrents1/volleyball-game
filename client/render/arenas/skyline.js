// What the two outdoor arenas share: sky, river, halos round lamps, and a toy box of London buildings.
//
// Far scenery is lit once, while it is built, and faded towards the haze by distance. It is then drawn
// without lights, shadows or outlines, which is cheap on a phone and keeps it calmer than the fighters.
import { THREE, blend, shade } from '../kit.js';

const TAU = Math.PI * 2;
const CUBE = new THREE.BoxGeometry(1, 1, 1);
const PANE = new THREE.PlaneGeometry(1, 1);

const C = new THREE.Color();
const H = new THREE.Color();
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth01 = (v) => {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
};

/** Yaw that turns something built facing +z towards the middle of the arena. */
export const inward = (x, z) => Math.atan2(-x, -z);

/** A plain block standing on y: cheaper than Batch.box because every size shares one geometry. */
export function block(b, w, h, d, color, x = 0, y = 0, z = 0, o = {}) {
  return b.add(CUBE, color, { ink: false, ...o, p: [x, y + h / 2, z], s: [w, h, d] });
}

/** An upright pane facing +z, for windows. */
export function pane(b, w, h, color, x, y, z, o = {}) {
  return b.add(PANE, color, { ink: false, ...o, p: [x, y, z], s: [w, h, 1] });
}

/** A flat convex polygon lying at height y and facing up, given as [x, z] corners in either direction. */
export function patch(b, points, y, color, glow = 0) {
  let area = 0;
  points.forEach(([x, z], i) => {
    const [u, v] = points[(i + 1) % points.length];
    area += x * v - u * z;
  });
  const idx = [];
  for (let i = 1; i < points.length - 1; i++) idx.push(0, area > 0 ? i + 1 : i, area > 0 ? i : i + 1);
  return sheet(b, points, idx, y, color, glow);
}

/** A flat strip facing up between two lines, each given as the same number of [x, z] points. */
export function band(b, one, two, y, color, { closed = false, glow = 0 } = {}) {
  const n = one.length;
  const [p, q, r] = [one[0], one[1], two[0]];
  const up = (q[1] - p[1]) * (r[0] - p[0]) > (q[0] - p[0]) * (r[1] - p[1]);
  const idx = [];
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const j = (i + 1) % n;
    idx.push(i, up ? j : n + i, up ? n + i : j, j, up ? n + j : n + i, up ? n + i : n + j);
  }
  return sheet(b, [...one, ...two], idx, y, color, glow);
}

/** A flat ribbon of width w along [x, z] points: a painted line on the floor. */
export function ribbon(b, points, w, y, color, { closed = false, glow = 0 } = {}) {
  const n = points.length;
  const left = [];
  const right = [];
  for (let i = 0; i < n; i++) {
    const p = points[i];
    const a = points[closed ? (i + n - 1) % n : Math.max(0, i - 1)];
    const c = points[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
    const l0 = Math.hypot(p[0] - a[0], p[1] - a[1]) || 1;
    const l1 = Math.hypot(c[0] - p[0], c[1] - p[1]) || 1;
    // Average the directions of the two pieces that meet here, and widen the corner to keep the line even.
    const dx = (p[0] - a[0]) / l0 + (c[0] - p[0]) / l1;
    const dz = (p[1] - a[1]) / l0 + (c[1] - p[1]) / l1;
    const l = Math.hypot(dx, dz) || 1;
    const ends = i === 0 || i === n - 1;
    const k = ((w / 2) * (ends && !closed ? 1 : Math.min(2, 2 / Math.max(0.5, l)))) / l;
    left.push([p[0] + dz * k, p[1] - dx * k]);
    right.push([p[0] - dz * k, p[1] + dx * k]);
  }
  return band(b, left, right, y, color, { closed, glow });
}

function sheet(b, points, idx, y, color, glow) {
  const g = new THREE.BufferGeometry();
  const pos = new Float32Array(points.length * 3);
  const nor = new Float32Array(points.length * 3);
  points.forEach(([x, z], i) => {
    pos.set([x, y, z], i * 3);
    nor[i * 3 + 1] = 1;
  });
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setIndex(idx);
  return b.add(g, color, { ink: false, glow });
}

/**
 * Turns a batch into one unlit mesh. Light and haze are worked out per corner, here, once.
 *   light  { from, sun, sky, ground }  colours of the light from one side, from above and from below
 *   haze   { color, near, far, most, low, top }  how it thickens with distance; `low` adds mist from the ground up to `top`
 */
export function farMesh(b, { light, haze }) {
  const n = b.pos.length / 3;
  const col = new Float32Array(n * 3);
  const L = new THREE.Vector3(...light.from).normalize();
  const sun = new THREE.Color(light.sun);
  const sky = new THREE.Color(light.sky);
  const ground = new THREE.Color(light.ground);
  H.set(haze.color);
  for (let i = 0; i < n; i++) {
    const k = i * 3;
    const ny = b.nor[k + 1];
    const facing = b.nor[k] * L.x + ny * L.y + b.nor[k + 2] * L.z;
    const s = facing > 0.45 ? 1 : facing > 0.1 ? 0.5 : 0;
    const up = ny * 0.5 + 0.5;
    const glow = Math.min(1, b.glow[i]);
    const dist = Math.hypot(b.pos[k], b.pos[k + 2]);
    let fog = haze.most * smooth01((dist - haze.near) / (haze.far - haze.near));
    if (haze.low) fog += (1 - fog) * haze.low * (1 - smooth01((b.pos[k + 1] - (haze.floor || 0)) / (haze.top || 10)));
    // Glow 2 marks things painted on the sky itself, which stay out of the haze.
    fog = b.glow[i] > 1.5 ? 0 : fog * (1 - glow * 0.45);
    for (let j = 0; j < 3; j++) {
      const a = 'rgb'[j];
      const lit = ground[a] + (sky[a] - ground[a]) * up + sun[a] * s;
      const c = b.col[k + j] * (lit + (1 - lit) * glow);
      col[k + j] = c + (H[a] - c) * fog;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(b.idx);
  return fixed(new THREE.Mesh(g, flatMaterial()));
}

let flatMat = null;
function flatMaterial() {
  flatMat ||= new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
  return flatMat;
}

export function fixed(o) {
  o.matrixAutoUpdate = false;
  o.updateMatrix();
  return o;
}

// ------------------------------------------------------------------------------------------------
// Sky

/**
 * A dome coloured per corner, so it costs next to nothing to fill the screen with.
 *   stops  [[elevation in degrees, colour], ...] from the bottom up
 *   glow   [{ az, el, wide, high, color, power }]  soft patches of light (degrees; az 0 = +z, 90 = +x)
 */
export function skyDome({ stops, glow = [], radius = 380 }) {
  const rings = [-90, -40, -20, -12, -8, -5, -3, -1.5, 0, 1.5, 3, 4.5, 6, 8, 10, 12.5, 15, 18, 22, 27, 33, 40, 50, 65, 90];
  const seg = 48;
  const pos = [];
  const col = [];
  const idx = [];
  const colors = stops.map(([, hex]) => new THREE.Color(hex));
  const glows = glow.map((g) => ({ ...g, c: new THREE.Color(g.color) }));
  rings.forEach((el, i) => {
    let k = 0;
    while (k < stops.length - 2 && el > stops[k + 1][0]) k++;
    const f = clamp01((el - stops[k][0]) / (stops[k + 1][0] - stops[k][0]));
    for (let j = 0; j <= seg; j++) {
      const az = (j / seg) * 360;
      const a = (az / 180) * Math.PI;
      const e = (el / 180) * Math.PI;
      pos.push(Math.sin(a) * Math.cos(e) * radius, Math.sin(e) * radius, Math.cos(a) * Math.cos(e) * radius);
      C.copy(colors[k]).lerp(colors[k + 1], f);
      for (const g of glows) {
        const da = ((az - g.az + 540) % 360) - 180;
        const w = g.power * Math.exp(-((da / g.wide) ** 2) - ((el - g.el) / g.high) ** 2);
        C.lerp(g.c, Math.min(1, w));
      }
      col.push(C.r, C.g, C.b);
      if (i && j) {
        const q = i * (seg + 1) + j;
        idx.push(q, q - 1, q - seg - 1, q - 1, q - seg - 2, q - seg - 1);
      }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, depthWrite: false, dithering: true, side: THREE.DoubleSide }));
  m.renderOrder = -10;
  m.frustumCulled = false;
  return fixed(m);
}

// ------------------------------------------------------------------------------------------------
// Halos: the glow round lamps, drawn like a comic does it, as flat rings of light

/**
 * All the halos of an arena in one draw call. Each belongs to one of four channels whose brightness is
 * set through `level` (x, y, z, w): keep x at 1 for lamps that burn steadily and blink the others.
 */
export class Halos {
  constructor() {
    this.list = [];
    this.level = { value: new THREE.Vector4(1, 1, 1, 1) };
    /** Halos with `end` 1 or -1 vanish while the camera is beyond x = cut on that side (see `sides`). */
    this.cut = { value: 1e6 };
    /** GLSL for float sunk(float z): how far gone the lamps at depth z are. Only asked for halos with `end` 2. */
    this.sunk = 'float sunk(float z) { return 0.0; }';
    this.time = { value: 0 };
  }

  /**
   * A halo that always faces the camera. size = radius in metres; pull = how far it is moved towards the
   * camera, to clear the lamp itself. With `to` it travels from p to there, `laps` times a second, for ever.
   */
  add(p, size, color, { power = 1, channel = 0, pull = 0.15, end = 0, to = null, laps = 0, start = 0 } = {}) {
    const trip = to ? [to[0] - p[0], to[1] - p[1], to[2] - p[2], laps, start] : null;
    this.list.push({ p, u: [size, 0, 0], v: [0, size, 0], fixed: 0, color, power, channel, pull, end, part: [-1, 1, -1, 1], trip });
    return this;
  }

  /**
   * A pool of light lying on a surface: rings round p, stretched along the vectors u and v.
   * `part` keeps only some of it: [from, to] along u, then along v, where the whole pool is -1 to 1.
   */
  pool(p, u, v, color, { power = 0.3, channel = 0, pull = 0.02, end = 0, part = [-1, 1, -1, 1] } = {}) {
    this.list.push({ p, u, v, fixed: 1, color, power, channel, pull, end, part });
    return this;
  }

  mesh() {
    const n = this.list.length;
    const pos = new Float32Array(n * 12);
    const ring = new Float32Array(n * 8);
    const spread = new Float32Array(n * 16);
    const tint = new Float32Array(n * 16);
    const spec = new Float32Array(n * 12);
    const moving = this.list.some((h) => h.trip);
    const trip = new Float32Array(moving ? n * 16 : 0);
    const idx = [];
    this.list.forEach((h, i) => {
      C.set(h.color).convertLinearToSRGB();
      for (let j = 0; j < 4; j++) {
        const k = i * 4 + j;
        const a = h.part[j === 0 || j === 3 ? 0 : 1];
        const b = h.part[j < 2 ? 2 : 3];
        pos.set(h.p, k * 3);
        ring.set([a, b], k * 2);
        spread.set([h.u[0] * a + h.v[0] * b, h.u[1] * a + h.v[1] * b, h.u[2] * a + h.v[2] * b, h.fixed], k * 4);
        tint.set([C.r, C.g, C.b, h.power], k * 4);
        spec.set([h.channel, h.pull, h.end], k * 3);
        // Rate and starting point share one number: whole laps an hour, and the fraction of a lap.
        if (h.trip) trip.set([h.trip[0], h.trip[1], h.trip[2], Math.round(h.trip[3] * 3600) + Math.min(0.99, h.trip[4])], k * 4);
      }
      idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('ring', new THREE.BufferAttribute(ring, 2));
    g.setAttribute('spread', new THREE.BufferAttribute(spread, 4));
    g.setAttribute('tint', new THREE.BufferAttribute(tint, 4));
    g.setAttribute('spec', new THREE.BufferAttribute(spec, 3));
    if (moving) g.setAttribute('trip', new THREE.BufferAttribute(trip, 4));
    g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      defines: moving ? { MOVING: '' } : {},
      transparent: true,
      premultipliedAlpha: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: { level: this.level, cut: this.cut, time: this.time },
      vertexShader: `
        #ifdef MOVING
          attribute vec4 trip;
          uniform float time;
        #endif
        attribute vec2 ring;
        attribute vec4 spread;
        attribute vec4 tint;
        attribute vec3 spec;
        uniform vec4 level;
        uniform float cut;
        varying vec2 at;
        varying vec3 light;
        ${this.sunk}
        void main() {
          vec3 p = position + spread.xyz * spread.w;
          #ifdef MOVING
            p += trip.xyz * fract(time * floor(trip.w) / 3600.0 + fract(trip.w));
          #endif
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          float d = length(mv.xyz);
          float on = spec.x < 0.5 ? level.x : spec.x < 1.5 ? level.y : spec.x < 2.5 ? level.z : level.w;
          on *= spec.z > 1.5 ? 1.0 - sunk(position.z) : step(cameraPosition.x * spec.z, cut);
          // A lamp right beside the camera must not wash out the fight.
          on *= mix(smoothstep(1.5, 5.0, d), 1.0, spread.w);
          mv.xyz *= max(0.1, (d - spec.y) / d);
          mv.xy += spread.xy * (1.0 - spread.w) * step(0.004, on);
          at = ring;
          light = tint.rgb * tint.a * on;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        varying vec2 at;
        varying vec3 light;
        void main() {
          float r = length(at);
          float soft = max(fwidth(r), 0.004);
          float a = 0.1 * (1.0 - smoothstep(1.0 - soft, 1.0, r))
                  + 0.14 * (1.0 - smoothstep(0.64 - soft, 0.64, r))
                  + 0.2 * (1.0 - smoothstep(0.36 - soft, 0.36, r))
                  + 0.6 * (1.0 - smoothstep(0.0, 0.34, r));
          // Half paint, half light: pure light would turn a yellow lamp grey against a blue sky.
          gl_FragColor = vec4(light * a, 0.55 * a * max(light.r, max(light.g, light.b)));
        }`,
    }));
    m.renderOrder = 5;
    m.frustumCulled = false;
    return m;
  }
}

// ------------------------------------------------------------------------------------------------
// The river

const MIRROR_SIZE = 1024;
const MIRROR_TOP = 64;

/**
 * What the river reflects: for every direction, how high the skyline stands above the water (alpha) and
 * the colour of the lights below it. One row of pixels does the work of drawing the city twice.
 * It pretends that all the scenery stands `ring` metres from the middle. A lamp may be `wide` columns broad.
 */
export function mirrorMap(batches, lamps, waterY, ring = 100) {
  const n = MIRROR_SIZE;
  const top = new Float32Array(n);
  const lights = new Float32Array(n * 3);
  const eye = 2;
  const column = (x, z) => ((Math.atan2(x, z) / TAU + 0.5) * n + n) % n;
  const height = (x, y, z) => eye - waterY + ((y - eye) * ring) / Math.max(20, Math.hypot(x, z));
  const edge = (c0, h0, c1, h1) => {
    if (Math.abs(c1 - c0) > n / 2) return;
    const lo = Math.min(c0, c1);
    const hi = Math.max(c0, c1);
    for (let c = Math.floor(lo); c <= hi; c++) {
      const f = hi - lo < 1e-3 ? 1 : clamp01((c - c0) / (c1 - c0));
      top[c % n] = Math.max(top[c % n], h0 + (h1 - h0) * f);
    }
  };
  const shine = (c, w, r, g, b2, k) => {
    for (let i = Math.floor(c - w); i <= c + w; i++) {
      const j = (((i % n) + n) % n) * 3;
      const f = k * (1 - Math.abs(i - c) / (w + 1));
      lights[j] += r * f;
      lights[j + 1] += g * f;
      lights[j + 2] += b2 * f;
    }
  };
  for (const b of batches) {
    for (let i = 0; i < b.idx.length; i += 3) {
      const c = [0, 1, 2].map((j) => {
        const v = b.idx[i + j] * 3;
        return [column(b.pos[v], b.pos[v + 2]), height(b.pos[v], b.pos[v + 1], b.pos[v + 2])];
      });
      for (let j = 0; j < 3; j++) edge(...c[j], ...c[(j + 1) % 3]);
      if (b.glow[b.idx[i]] > 0.4) {
        const v = b.idx[i] * 3;
        const wide = Math.abs(c[0][0] - c[1][0]) + Math.abs(c[1][0] - c[2][0]);
        if (wide < 40) shine((c[0][0] + c[1][0] + c[2][0]) / 3, 1, b.col[v], b.col[v + 1], b.col[v + 2], 0.012 + wide * 0.004);
      }
    }
  }
  for (const h of lamps) {
    C.set(h.color);
    shine(column(h.p[0], h.p[2]), h.wide || 1.4, C.r, C.g, C.b, (h.channel ? 0.12 : 0.9) * h.power);
  }
  const data = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < 3; j++) data[i * 4 + j] = Math.round(255 * Math.sqrt(1 - Math.exp(-lights[i * 3 + j])));
    data[i * 4 + 3] = Math.round(255 * clamp01(top[i] / MIRROR_TOP));
  }
  const tex = new THREE.DataTexture(data, n, 1, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.minFilter = tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Dark, moving, comic-book water: a mirror of the skyline broken into dashes, with a streak of colour
 * under every lamp. `piers` are up to two blocks standing in it, [x, z, half x, half z, corner cut off],
 * each with a twin on the other side of x = 0. `shape` is the geometry of the surface (default: everywhere);
 * `ring` must match the mirror's; `fade` is where the haze over the water begins, ends, and how thick it gets.
 */
export function river({ y, shape = null, mirror, ring = 100, colors, piers = [], fade = [60, 190, 0.75] }) {
  const away = [1e4, 1e4, 1, 1, 0];
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      time: { value: 0 },
      mirror: { value: mirror },
      deep: { value: new THREE.Color(colors.deep) },
      low: { value: new THREE.Color(colors.low) },
      high: { value: new THREE.Color(colors.high) },
      city: { value: new THREE.Color(colors.city) },
      haze: { value: new THREE.Color(colors.haze) },
      foam: { value: new THREE.Color(colors.foam) },
      piers: { value: [0, 1].map((i) => new THREE.Vector4(...(piers[i] || away))) },
      corner: { value: new THREE.Vector2(...[0, 1].map((i) => (piers[i] || away)[4])) },
    },
    vertexShader: `
      varying vec3 at;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        at = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: `
      varying vec3 at;
      uniform float time;
      uniform sampler2D mirror;
      uniform vec3 deep, low, high, city, haze, foam;
      uniform vec4 piers[2];
      uniform vec2 corner;
      float cut(float edge, float v) {
        float w = fwidth(v) * 0.75 + 0.001;
        return smoothstep(edge - w, edge + w, v);
      }
      float block(vec4 r, float snip) {
        vec2 e = abs(vec2(abs(at.x), at.z) - r.xy) - r.zw;
        return max(length(max(e, 0.0)) + min(max(e.x, e.y), 0.0), (e.x + e.y) * 0.7071 + snip);
      }
      void main() {
        vec2 v = at.xz - cameraPosition.xz;
        float far = length(v);
        vec2 dir = v / max(far, 0.001);
        float slope = (cameraPosition.y - at.y) / max(far, 0.001);

        // Two sets of ripples. The fine one fades out before it gets thinner than a pixel.
        float t = time;
        float fine = sin(at.z * 2.2 + 1.9 * sin(at.x * 0.42 + t * 0.5) + t * 1.3) * sin(at.x * 0.5 - at.z * 0.2 + t * 0.55);
        float wide = sin(at.z * 0.8 - t * 0.8 + 1.4 * sin(at.x * 0.2 - t * 0.3)) * sin(at.x * 0.22 + at.z * 0.1 - t * 0.35);
        float wave = mix(wide, fine * 0.55 + wide * 0.65, 1.0 - smoothstep(26.0, 62.0, far));

        // Follow the reflected ray to the ring where the skyline stands.
        vec2 o = cameraPosition.xz;
        float b = dot(o, dir);
        float run = sqrt(max(b * b + ${(ring * ring).toFixed(1)} - dot(o, o), 0.0)) - b;
        vec2 hit = o + dir * run;
        float up = slope * max(run - far, 0.0);
        vec4 m = texture2D(mirror, vec2(atan(hit.x, hit.y) / ${TAU.toFixed(6)} + 0.5 + wave * 0.0022, 0.5));

        // Sky where the ray clears the roofs, dark city where it does not.
        vec3 sky = mix(low, high, smoothstep(0.02, 0.5, slope));
        float behind = 1.0 - cut(0.0, up - m.a * ${MIRROR_TOP}.0 + wave * (0.8 + up * 0.25));
        vec3 c = mix(deep, mix(sky, city, behind), mix(0.85, 0.2, smoothstep(0.02, 0.55, slope)));

        // Crests catch the sky; troughs show the deep.
        float calm = mix(0.3, 0.17, smoothstep(0.08, 0.4, slope));
        c = mix(c, sky, calm * cut(0.42, wave) * (1.0 - 0.5 * behind));
        c = mix(c, deep, calm * 1.3 * cut(0.4, -wave));

        // A broken streak of light under each lamp, longest where the view skims the water.
        float streak = cut(0.02 + 0.6 * smoothstep(3.0, 34.0, up), wave) * exp(-slope * 5.5) * smoothstep(60.0, 20.0, up);
        c += m.rgb * m.rgb * streak * 0.9;

        // Foam where the river runs past the piers.
        float d = min(block(piers[0], corner.x), block(piers[1], corner.y)) + 0.14 * wave;
        float lap = 0.32 + 0.14 * sin(t * 1.1);
        c = mix(c, deep * 0.7, 0.6 * (1.0 - smoothstep(0.0, 3.5, d)));
        c = mix(c, foam, 0.75 * (cut(0.0, d) - cut(lap, d)));
        c = mix(c, foam, 0.3 * (cut(lap + 0.45, d) - cut(lap + 0.58, d)) * cut(-0.2, wave));

        c = mix(c, haze, smoothstep(${fade[0].toFixed(1)}, ${fade[1].toFixed(1)}, far) * ${fade[2].toFixed(2)});
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const m = new THREE.Mesh(shape || new THREE.PlaneGeometry(600, 600).rotateX(-Math.PI / 2), mat);
  m.position.y = y;
  return fixed(m);
}

// ------------------------------------------------------------------------------------------------
// Buildings. Every one stands on y = 0 with its face towards +z; place it with batch.group(...).

const LIT = ['#ffd27a', '#ffc45e', '#ffe0a3', '#ffb347', '#fff0c8'];

/** Rows of windows on the +z face of a wall w wide, some of them lit. */
export function windows(b, rnd, { w, y0, y1, z, cols, rows, lit = 0.4, dark = '#26304f', size = [0.55, 0.62] }) {
  const cw = w / cols;
  const rh = (y1 - y0) / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const on = rnd() < lit;
      if (!on && rnd() < 0.35) continue;
      const color = on ? LIT[Math.floor(rnd() * LIT.length)] : dark;
      pane(b, cw * size[0], rh * size[1], color, -w / 2 + cw * (c + 0.5), y0 + rh * (r + 0.5), z, { glow: on ? 1 : 0 });
    }
  }
}

function gable(b, w, h, d, color, y) {
  b.slab([[-w / 2, 0], [w / 2, 0], [0, h]], d, color, { p: [0, y, 0], ink: false });
}

/** A riverside warehouse: brick, rows of windows, a hoist and a big faded roof. */
export function warehouse(b, rnd, { w = 12, h = 12, d = 9, wall = '#8d6a55', trim = '#c9b99a', roof = '#4a5068', lit = 0.4 } = {}) {
  block(b, w, h, d, shade(wall, 0.72), 0, 0, 0, { to: wall });
  block(b, w + 0.5, 0.5, d + 0.5, trim, 0, h, 0);
  const n = Math.max(1, Math.round(w / 6));
  for (let i = 0; i < n; i++) {
    b.group([-w / 2 + (w / n) * (i + 0.5), h + 0.5, 0], null, () => {
      gable(b, w / n, 2.4, d, roof, 0);
      b.slab([[-w / n / 2, 0], [w / n / 2, 0], [0, 2.5]], 0.3, wall, { p: [0, 0, d / 2], ink: false });
      pane(b, 0.9, 0.9, LIT[1], 0, 0.95, d / 2 + 0.2, { glow: rnd() < 0.6 ? 1 : 0 });
      block(b, 0.35, 0.3, 1.6, '#2c2f42', 0, 1.7, d / 2 + 0.6);
    });
  }
  const rows = Math.max(2, Math.round(h / 3));
  windows(b, rnd, { w: w * 0.94, y0: h * 0.12, y1: h * 0.95, z: d / 2 + 0.05, cols: Math.round(w / 1.9), rows, lit, size: [0.5, 0.6] });
}

/** A terrace: mansard roof, dormers and a forest of chimney pots. */
export function terrace(b, rnd, { w = 14, h = 9, d = 8, wall = '#c8bda6', roof = '#475070', lit = 0.45 } = {}) {
  block(b, w, h, d, shade(wall, 0.7), 0, 0, 0, { to: wall });
  block(b, w + 0.4, 0.35, d + 0.4, shade(wall, 1.2), 0, h, 0);
  b.slab([[-w / 2, 0], [w / 2, 0], [w / 2 - 0.9, 2.2], [-w / 2 + 0.9, 2.2]], d - 1, roof, { p: [0, h + 0.35, 0], ink: false });
  const n = Math.max(2, Math.round(w / 5));
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + (w / n) * (i + 0.5);
    block(b, 1.1, 1.5, 0.8, shade(roof, 0.8), x, h + 0.4, d / 2 - 0.5);
    pane(b, 0.7, 0.9, LIT[2], x, h + 1.15, d / 2 - 0.08, { glow: rnd() < 0.5 ? 1 : 0 });
  }
  for (let i = 0; i <= n; i++) {
    const x = -w / 2 + (w / n) * i;
    block(b, 1.5, 1.9, 0.7, '#7d5a4c', x * 0.96, h + 1.8, -0.4);
    for (let j = -1; j <= 1; j++) b.cyl(0.13, 0.17, 0.7, '#a86a4e', { seg: 5, p: [x * 0.96 + j * 0.45, h + 4, -0.4], ink: false });
  }
  windows(b, rnd, { w: w * 0.95, y0: 0.6, y1: h * 0.98, z: d / 2 + 0.05, cols: Math.round(w / 1.7), rows: Math.max(2, Math.round(h / 3)), lit });
}

/** A glass office: whole floors left on overnight. */
export function office(b, rnd, { w = 9, h = 26, d = 9, wall = '#5d7296', lit = 0.5, step = 0 } = {}) {
  block(b, w, h, d, shade(wall, 0.72), 0, 0, 0, { to: shade(wall, 1.12) });
  if (step) block(b, w * 0.6, step, d * 0.6, wall, 0, h, 0);
  const rows = Math.round(h / 2.1);
  for (let r = 1; r < rows; r++) {
    if (rnd() > lit) continue;
    const y = (h / rows) * (r + 0.4);
    const from = rnd() < 0.5 ? -0.46 : -0.46 + rnd() * 0.4;
    const to = rnd() < 0.5 ? 0.46 : 0.46 - rnd() * 0.4;
    const color = LIT[Math.floor(rnd() * LIT.length)];
    if (to - from > 0.1) pane(b, w * (to - from), (h / rows) * 0.42, color, (w * (from + to)) / 2, y, d / 2 + 0.05, { glow: 0.95 });
    b.group([w / 2 + 0.05, 0, 0], [0, Math.PI / 2, 0], () => pane(b, d * 0.8, (h / rows) * 0.42, color, 0, y, 0, { glow: 0.8 }));
  }
}

/** A block of flats with access balconies and a separate lift tower. */
export function flats(b, rnd, { w = 7, h = 24, d = 6, wall = '#8f8a94', lit = 0.55 } = {}) {
  block(b, w, h, d, shade(wall, 0.7), 0, 0, 0, { to: wall });
  block(b, 2, h + 3, 2.4, shade(wall, 0.85), w / 2 + 2, 0, 0, { to: shade(wall, 1.1) });
  const rows = Math.round(h / 2.4);
  for (let r = 0; r < rows; r++) {
    const y = (h / rows) * r;
    block(b, w + 0.2, 0.7, 0.5, shade(wall, 1.15), 0, y + 0.2, d / 2 + 0.2);
    if (r % 3 === 1) block(b, 2, 1, 1.2, shade(wall, 0.9), w / 2 + 0.8, y, 0);
  }
  windows(b, rnd, { w: w * 0.96, y0: 0.9, y1: h, z: d / 2 + 0.06, cols: Math.round(w / 1.3), rows, lit, size: [0.62, 0.42] });
}

/** A cathedral with a great dome and two west towers. */
export function cathedral(b, k = 1) {
  const stone = '#cfc6b4';
  const lead = '#7f93b5';
  b.group(null, null, () => {
    block(b, 30, 9, 13, shade(stone, 0.65), 0, 0, 0, { to: stone });
    block(b, 13, 11, 18, shade(stone, 0.7), 0, 0, 0, { to: stone });
    b.slab([[-7, 0], [7, 0], [0, 3.4]], 18.4, lead, { p: [0, 11, 0], ink: false });
    b.cyl(6.4, 6.8, 7, stone, { seg: 20, p: [0, 14.5, 0], ink: false, to: shade(stone, 1.15) });
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * TAU;
      b.cyl(0.32, 0.32, 5.6, shade(stone, 1.3), { seg: 5, p: [Math.sin(a) * 7, 14.8, Math.cos(a) * 7], ink: false });
    }
    b.cyl(7.5, 7.5, 0.7, stone, { seg: 20, p: [0, 18, 0], ink: false });
    b.lathe([[6.3, 18.3], [6.2, 20.4], [5.6, 23], [4.4, 25.4], [2.6, 27.2], [1.2, 27.9], [1.2, 28.1]], lead, { seg: 20, ink: false, to: shade(lead, 1.25) });
    b.cyl(1.15, 1.3, 3.4, stone, { seg: 8, p: [0, 29.6, 0], ink: false });
    b.dome(1.3, lead, { seg: 8, p: [0, 31.3, 0], ink: false });
    b.ball(0.6, '#ffd36b', { seg: 6, p: [0, 33.1, 0], glow: 0.7, ink: false });
    block(b, 0.3, 2.4, 0.3, '#ffd36b', 0, 33.4, 0, { glow: 0.7 });
    block(b, 1.4, 0.3, 0.3, '#ffd36b', 0, 34.7, 0, { glow: 0.7 });
    for (const x of [-12.4, 12.4]) {
      block(b, 4.6, 15, 4.6, shade(stone, 0.75), x, 0, 5, { to: stone });
      b.cyl(1.7, 2, 4, stone, { seg: 8, p: [x, 17, 5], ink: false });
      b.cyl(0.1, 1.8, 3, lead, { seg: 8, p: [x, 20.5, 5], ink: false });
      pane(b, 1.2, 2.4, '#ffd27a', x, 11, 7.35, { glow: 0.9 });
    }
    for (let i = -2; i <= 2; i++) pane(b, 1.1, 3, i % 2 ? '#ffd27a' : '#ffe0a3', i * 2.3, 5, 9.06, { glow: 0.9 });
  }, k);
}

/** A great glass acorn with bands of diamonds winding round it. */
export function acorn(b, k = 1) {
  const seg = 18;
  const rows = 14;
  const radius = (v) => 4.6 * Math.sqrt(Math.max(0, 1 - ((v - 0.36) / 0.68) ** 2)) + 0.05;
  const ring = [];
  for (let r = 0; r <= rows; r++) ring.push([radius(r / rows), (r / rows) * 34]);
  const tones = ['#5b84a6', '#3f5f88', '#86adc4'];
  b.group(null, null, () => {
    for (let r = 0; r < rows; r++) {
      for (let s = 0; s < seg; s++) {
        const a0 = ((s + (r % 2) * 0.5) / seg) * TAU;
        const a1 = a0 + TAU / seg;
        const am = (a0 + a1) / 2;
        const p = (a, i) => [Math.sin(a) * ring[i][0], ring[i][1], Math.cos(a) * ring[i][0]];
        const tone = tones[(s + Math.floor((r + 1) / 2) * 1 + 300) % 3];
        triangle(b, p(a0, r), p(a1, r), p(am, r + 1), tone, tone === tones[2] ? 0.35 : 0);
        triangle(b, p(am + TAU / seg, r + 1), p(am, r + 1), p(a1, r), tones[(s + Math.floor(r / 2) + 301) % 3], 0);
      }
    }
    b.dome(1.2, '#2c3a5c', { seg: 8, p: [0, 33.2, 0], ink: false });
  }, k);
}

function triangle(b, p, q, r, color, glow = 0) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([...p, ...q, ...r], 3));
  g.computeVertexNormals();
  b.add(g, color, { glow, ink: false });
}

/** A tall splinter of glass whose sides do not quite meet at the top. */
export function splinter(b, k = 1) {
  const base = [[-5.6, 4.6], [4.2, 5.4], [6.2, -3.6], [-1, -6], [-6.4, -3]];
  const tips = [48, 52, 46, 50, 44];
  const tones = ['#7f9cc0', '#a9c3dc', '#5b7299', '#6a83a8', '#8fb0cc'];
  b.group(null, null, () => {
    base.forEach((p, i) => {
      const q = base[(i + 1) % base.length];
      const lean = 0.09;
      const y = tips[i];
      const a = [p[0], 0, p[1]];
      const c = [q[0], 0, q[1]];
      const d = [q[0] * lean + 0.25, y, q[1] * lean];
      const e = [p[0] * lean, y, p[1] * lean];
      triangle(b, a, c, d, tones[i]);
      triangle(b, a, d, e, shade(tones[i], 1.12));
      // Floors left on, thinning out towards the top.
      const n = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const yaw = Math.atan2(-(q[1] - p[1]), q[0] - p[0]);
      for (let f = 1; f < 16; f++) {
        if ((f * 7 + i * 3) % 5 > 2) continue;
        const v = (f / 17) * 0.92;
        const w = n * (1 - v) * (0.35 + 0.45 * ((f * 5 + i) % 4) * 0.33);
        const mx = ((p[0] + q[0]) / 2) * (1 - v * (1 - lean)) * 1.015;
        const mz = ((p[1] + q[1]) / 2) * (1 - v * (1 - lean)) * 1.015;
        b.group([mx, v * y, mz], [0, yaw, 0], () => pane(b, w, 0.7, f > 13 ? '#eaf4ff' : LIT[f % 5], 0, 0, 0.1, { glow: 0.9 }));
      }
    });
    block(b, 0.35, 5, 0.35, '#eaf4ff', 0, 46, 0, { glow: 0.8 });
  }, k);
}

/** An office block that is fatter at the top than at the bottom. */
export function topHeavy(b, k = 1) {
  const rows = 12;
  b.group(null, null, () => {
    for (let r = 0; r < rows; r++) {
      const v = r / (rows - 1);
      const w = 8 + 5 * v ** 1.6;
      const d = 6 + 1.6 * v;
      block(b, w, 2.05, d, r % 2 ? '#6d86a6' : '#7c95b4', 0, r * 2, 0);
      if (r % 3 !== 1) pane(b, w * 0.8, 0.8, LIT[r % 5], (r % 4) * 0.4 - 0.6, r * 2 + 1, d / 2 + 0.05, { glow: 0.85 });
    }
    b.cyl(6.4, 6.4, 7.4, '#90a9c6', { seg: 16, arc: 1, p: [0, rows * 2, 0], r: [Math.PI / 2, 0, 0], s: [1, 1, 0.42], ink: false });
  }, k);
}

/** A tower cut like a wedge of cheese. */
export function wedge(b, k = 1) {
  b.group(null, null, () => {
    b.slab([[-4.5, 0], [4.5, 0], [4.5, 38], [3.2, 38]], 8, '#6f8cb0', { ink: false, to: '#8fabc9' });
    block(b, 1.6, 40, 5, '#4c6184', 5.2, 0, 0);
    for (let i = 1; i < 14; i++) {
      const x0 = -4.5 + (7.7 * i * 2.7) / 38;
      if (i % 4) pane(b, 4.3 - x0, 0.75, LIT[i % 5], (4.3 + x0) / 2, i * 2.7, 4.06, { glow: 0.85 });
    }
  }, k);
}

/** A steel block with a pyramid on top, as seen down in the docks. */
export function pyramidTower(b, rnd, k = 1) {
  b.group(null, null, () => {
    office(b, rnd, { w: 9, h: 32, d: 9, wall: '#7d8aa6', lit: 0.6 });
    b.cyl(0.05, 6.3, 6, '#a9b6cf', { seg: 4, r: [0, Math.PI / 4, 0], p: [0, 35, 0], ink: false, flat: true });
  }, k);
}

/** A power station with four fluted chimneys. */
export function powerStation(b, k = 1) {
  const brick = '#9a6a55';
  b.group(null, null, () => {
    block(b, 22, 11, 11, shade(brick, 0.65), 0, 0, 0, { to: brick });
    for (let i = -4; i <= 4; i++) block(b, 0.8, 10, 0.5, shade(brick, 1.12), i * 2.3, 0.5, 5.6);
    pane(b, 17, 1.2, '#ffc45e', 0, 9.4, 5.56, { glow: 0.7 });
    for (const x of [-9, 9]) {
      for (const z of [-4, 4]) {
        block(b, 5, 14, 5, shade(brick, 0.7), x, 0, z, { to: shade(brick, 1.05) });
        b.cyl(1.25, 1.65, 13, '#b9ad9c', { seg: 12, p: [x, 20.5, z], ink: false, to: '#efe6d2' });
        b.cyl(1.4, 1.4, 0.6, '#d9cdb8', { seg: 12, p: [x, 27, z], ink: false });
      }
    }
  }, k);
}

/** A parish church: a tower and a needle of a steeple. */
export function steeple(b, k = 1) {
  const stone = '#cbbfa8';
  b.group(null, null, () => {
    block(b, 4, 13, 4, shade(stone, 0.7), 0, 0, 0, { to: stone });
    pane(b, 1.1, 2.2, '#ffd27a', 0, 10, 2.06, { glow: 0.9 });
    b.cyl(1.5, 1.8, 3, stone, { seg: 8, p: [0, 14.5, 0], ink: false });
    b.cyl(0.05, 1.5, 9, shade(stone, 1.15), { seg: 8, p: [0, 20.5, 0], ink: false });
    b.ball(0.35, '#ffd36b', { seg: 5, p: [0, 25.2, 0], glow: 0.7, ink: false });
  }, k);
}

/** A tower crane. Returns where its red lamps are, in its own frame. */
export function crane(b, { h = 34, jib = 20, turn = 0, color = '#c8b45a' } = {}) {
  block(b, 0.9, h, 0.9, color, 0, 0, 0, { to: shade(color, 1.2) });
  for (let y = 2; y < h; y += 4) block(b, 1.15, 0.35, 1.15, shade(color, 0.6), 0, y, 0);
  const lamps = [[0, h + 4.6, 0]];
  b.group([0, h, 0], [0, turn, 0], () => {
    block(b, 1.6, 1.8, 1.6, shade(color, 0.8), 0, 0, 0);
    block(b, 0.6, 4.4, 0.6, color, 0, 0, 0);
    block(b, jib, 0.7, 0.7, color, jib / 2, 1.7, 0);
    block(b, jib * 0.36, 0.7, 0.7, color, -jib * 0.18, 1.7, 0);
    block(b, 2.2, 1.9, 1.3, '#5b5f70', -jib * 0.33, 0.6, 0);
    for (const x of [jib * 0.72, -jib * 0.32]) {
      const l = Math.hypot(x, 2);
      b.box(l, 0.13, 0.13, shade(color, 0.7), { bevel: 0, ink: false, p: [x / 2, 3.4, 0], r: [0, 0, Math.atan2(-2, x) + (x < 0 ? Math.PI : 0)] });
    }
    block(b, 0.1, 7, 0.1, '#3a3f55', jib * 0.6, -5.2, 0);
  });
  lamps.push([Math.cos(turn) * jib, h + 2.4, -Math.sin(turn) * jib]);
  return lamps;
}

/** A road bridge on arches with a row of lamps, running along x and centred on the origin. */
export function archBridge(b, { length = 120, spans = 5, h = 6, color = '#7d86a6', lampEvery = 8 } = {}) {
  const lamps = [];
  const w = length / spans;
  const holes = [];
  for (let i = 0; i < spans; i++) {
    const x = -length / 2 + w * (i + 0.5);
    const arch = [];
    for (let j = 0; j <= 10; j++) {
      const a = (j / 10) * Math.PI;
      arch.push([x + Math.cos(a) * w * 0.42, Math.sin(a) * (h - 1.6)]);
    }
    holes.push(arch);
  }
  b.slab([[-length / 2, -0.01], [length / 2, -0.01], [length / 2, h], [-length / 2, h]], 5, color, { holes, ink: false, to: shade(color, 1.25) });
  block(b, length, 0.8, 5.6, shade(color, 1.25), 0, h, 0);
  for (let x = -length / 2 + lampEvery / 2; x < length / 2; x += lampEvery) {
    block(b, 0.16, 2.2, 0.16, '#39415f', x, h + 0.8, 2.4);
    lamps.push([x, h + 3.3, 2.4]);
  }
  return lamps;
}

/** A great observation wheel on the river bank, standing in the xy plane. */
export function wheel(b, { r = 22, pods = 24, color = '#dfe8ff', rim = '#ff7fc0' } = {}) {
  const y = r + 3;
  b.torus(r, 0.34, rim, { p: [0, y, 0], seg: 48, tseg: 4, glow: 1, ink: false });
  b.torus(r * 0.94, 0.18, color, { p: [0, y, 0], seg: 48, tseg: 4, glow: 0.8, ink: false });
  b.cyl(1.1, 1.1, 3, color, { p: [0, y, 0], r: [Math.PI / 2, 0, 0], seg: 10, ink: false });
  for (let i = 0; i < pods; i++) {
    const a = (i / pods) * TAU;
    b.box(r, 0.1, 0.1, blend(color, '#5566a0', 0.45), { bevel: 0, ink: false, p: [Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.5, 0], r: [0, 0, a], glow: 0.5 });
    b.ball(0.95, '#eaf2ff', { seg: 6, s: [1, 0.8, 1.3], p: [Math.cos(a) * (r + 1.2), y + Math.sin(a) * (r + 1.2), 0], glow: i % 3 ? 0.5 : 1, ink: false });
  }
  for (const s of [-1, 1]) b.pipe([[0, y, 1.2], [s * r * 0.42, 0, 7]], 0.5, color, { seg: 1, sides: 5, ink: false });
}

// The upper half of a disc.
const PUFF = new THREE.CircleGeometry(1, 14, 0, Math.PI);

/** Places something painted on the sky: direction in degrees (az 0 = +z, 90 = +x), facing the middle. */
export function onSky(b, az, el, r, fn) {
  const a = (az / 180) * Math.PI;
  const e = (el / 180) * Math.PI;
  const x = Math.sin(a) * Math.cos(e) * r;
  const z = Math.cos(a) * Math.cos(e) * r;
  b.group([x, Math.sin(e) * r, z], [0, inward(x, z), 0], fn);
}

/** A long flat-bottomed cloud, cut out of card. */
export function cardCloud(b, rnd, w, h, color, belly) {
  const n = 5 + Math.floor(rnd() * 3);
  for (let i = 0; i < n; i++) {
    const v = (i + 0.5) / n;
    const r = h * (0.3 + 0.7 * Math.sin(v * Math.PI)) * (0.7 + rnd() * 0.45);
    b.add(PUFF, belly, { p: [(v - 0.5) * w, (rnd() - 0.5) * h * 0.2, i * 0.05], s: [(w / n) * (0.9 + rnd() * 0.5), r, 1], to: color, glow: 2, ink: false });
  }
}

/** Four-pointed stars scattered above elevation `low`, none in a straight line. */
export function stars(b, rnd, n, low, color = '#dfe8ff') {
  for (let i = 0; i < n; i++) {
    const k = 0.5 + rnd() ** 3 * 1.1;
    onSky(b, (i * 137.5 + rnd() * 30) % 360, low + (80 - low) * rnd() ** 1.6, 330, () => {
      b.slab([[0, -k], [k * 0.28, -k * 0.28], [k, 0], [k * 0.28, k * 0.28], [0, k], [-k * 0.28, k * 0.28], [-k, 0], [-k * 0.28, -k * 0.28]], 0.02, blend(color, '#ffe2b0', rnd() * 0.6), { glow: 2, ink: false });
    });
  }
}

