// Ribbons: the sweep of a blade, the wake of a thrown axe, a musket's line of smoke. Every ribbon has the same
// number of joints, so the triangles never change and the whole lot is one draw call.
import { INK, THREE } from '../kit.js';

const JOINTS = 30; // pairs of points per ribbon
const PER = 10; // numbers per corner in the vertex buffer: x, y, z, r, g, b, a, age, across, style
const MEMORY = 7; // numbers per joint: age, then the two edges of the ribbon

/**
 * How a ribbon looks.
 *   style   'blade' = a brush stroke between two edges that thins towards the outer one
 *           'line'  = a band that always faces the camera     'smoke' = the same, soft and swelling
 *   life    seconds until a joint has faded
 *   width   metres, for lines and smoke (start, end)
 *   alpha   opacity            rise    metres per second that it drifts upwards
 */
export const ribbon = (o) => ({
  style: ['blade', 'line', 'smoke'].indexOf(o.style),
  life: o.life ?? 0.15,
  width: o.width ?? [0.05, 0],
  alpha: o.alpha ?? 1,
  rise: o.rise ?? 0,
});

export class Ribbons {
  constructor({ scene, max }) {
    this.max = max;
    this.slots = Array.from({ length: max }, () => ({ key: null, look: null, n: 0, fed: false, color: [1, 1, 1], strong: 1, d: new Float32Array(JOINTS * MEMORY) }));
    this.out = new Float32Array(max * JOINTS * 2 * PER);
    const g = new THREE.BufferGeometry();
    this.buffer = new THREE.InterleavedBuffer(this.out, PER);
    this.buffer.setUsage(THREE.DynamicDrawUsage);
    this.range = { start: 0, count: 0 };
    g.setAttribute('position', new THREE.InterleavedBufferAttribute(this.buffer, 3, 0));
    g.setAttribute('tint', new THREE.InterleavedBufferAttribute(this.buffer, 4, 3));
    g.setAttribute('at', new THREE.InterleavedBufferAttribute(this.buffer, 3, 7));
    const idx = [];
    for (let r = 0; r < max; r++) {
      for (let j = 0; j < JOINTS - 1; j++) {
        const a = (r * JOINTS + j) * 2;
        idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
      }
    }
    g.setIndex(idx);
    g.setDrawRange(0, 0);
    this.geometry = g;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { ink: { value: new THREE.Color().setStyle(INK, THREE.LinearSRGBColorSpace) } },
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      side: THREE.DoubleSide,
      depthWrite: false,
      transparent: true,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
    this.mesh.name = 'fx-ribbons';
    scene.add(this.mesh);
  }

  clear() {
    for (const s of this.slots) {
      s.key = null;
      s.n = 0;
    }
  }

  /** The ribbon that `key` is drawing, or a free one. */
  #slot(key, look) {
    let free = null;
    let stale = null;
    for (const s of this.slots) {
      if (s.key === key && s.look === look) return s;
      if (!s.n) free ||= s;
      else if (!s.fed && (!stale || s.n < stale.n)) stale = s;
    }
    const s = free || stale;
    if (!s) return null;
    s.key = key;
    s.look = look;
    s.n = 0;
    return s;
  }

  /**
   * Adds a joint with edges a (inner) and b (outer). `key` is any number that stays the same while one thing
   * draws one ribbon. `age` lets several joints be added for one frame, oldest first. With a `gap` in metres
   * the newest joint moves along with its owner until it is that far from the one before.
   */
  feed(key, look, ax, ay, az, bx, by, bz, color, strong = 1, age = 0, gap = 0) {
    const s = this.#slot(key, look);
    if (!s) return;
    if (gap && s.n > 1) {
      const p = (s.n - 2) * MEMORY;
      if (Math.hypot(bx - s.d[p + 4], by - s.d[p + 5], bz - s.d[p + 6]) < gap) s.n--;
    }
    if (s.n === JOINTS) {
      s.d.copyWithin(0, MEMORY);
      s.n--;
    }
    const at = s.n++ * MEMORY;
    s.d[at] = age;
    s.d[at + 1] = ax;
    s.d[at + 2] = ay;
    s.d[at + 3] = az;
    s.d[at + 4] = bx;
    s.d[at + 5] = by;
    s.d[at + 6] = bz;
    s.fed = true;
    s.strong = strong;
    s.color[0] = color[0];
    s.color[1] = color[1];
    s.color[2] = color[2];
  }

  update(dt, eye) {
    let used = 0;
    for (const s of this.slots) {
      if (!s.n) continue;
      const d = s.d;
      const life = s.look.life;
      let gone = 0;
      for (let j = 0; j < s.n; j++) {
        const at = j * MEMORY;
        d[at] += dt;
        d[at + 2] += s.look.rise * dt;
        d[at + 5] += s.look.rise * dt;
        if (d[at] > life) gone = j + 1;
      }
      // Keep one dead joint so that the tail shrinks smoothly instead of a whole step at a time.
      gone = Math.max(0, gone - 1);
      if (gone) {
        d.copyWithin(0, gone * MEMORY, s.n * MEMORY);
        s.n -= gone;
      }
      if (s.n === 1 && d[0] > life) s.n = 0;
      if (s.n < 2) {
        if (!s.fed) s.n = 0;
        s.fed = false;
        continue;
      }
      s.fed = false;
      this.#build(s, used++, eye);
    }
    this.geometry.setDrawRange(0, used * (JOINTS - 1) * 6);
    if (used) {
      this.range.count = used * JOINTS * 2 * PER;
      this.buffer.updateRanges.length = 0;
      this.buffer.updateRanges.push(this.range);
      this.buffer.needsUpdate = true;
    }
    return used;
  }

  #build(s, index, eye) {
    const o = this.out;
    const d = s.d;
    const { style, life, width, alpha } = s.look;
    let to = index * JOINTS * 2 * PER;
    for (let j = 0; j < JOINTS; j++) {
      const at = Math.min(j, s.n - 1) * MEMORY;
      let u = Math.min(1, d[at] / life);
      let ax = d[at + 1];
      let ay = d[at + 2];
      let az = d[at + 3];
      let bx = d[at + 4];
      let by = d[at + 5];
      let bz = d[at + 6];
      if (d[at] > life && s.n > 1) {
        // The dead joint: slide it along to the exact point where the ribbon ends.
        const k = (d[at] - life) / Math.max(1e-4, d[at] - d[at + MEMORY]);
        ax += (d[at + MEMORY + 1] - ax) * k;
        ay += (d[at + MEMORY + 2] - ay) * k;
        az += (d[at + MEMORY + 3] - az) * k;
        bx += (d[at + MEMORY + 4] - bx) * k;
        by += (d[at + MEMORY + 5] - by) * k;
        bz += (d[at + MEMORY + 6] - bz) * k;
        u = 1;
      }
      if (style === 0) {
        const thin = u * u * (3 - 2 * u) * 0.8 + u * 0.2;
        ax += (bx - ax) * thin;
        ay += (by - ay) * thin;
        az += (bz - az) * thin;
      } else {
        // Widen the path square to both the camera and the direction it runs in.
        const p = Math.max(0, Math.min(j, s.n - 1) - 1) * MEMORY;
        const q = Math.min(s.n - 1, j + 1) * MEMORY;
        const tx = d[q + 4] - d[p + 4];
        const ty = d[q + 5] - d[p + 5];
        const tz = d[q + 6] - d[p + 6];
        const ex = bx - eye.p[0];
        const ey = by - eye.p[1];
        const ez = bz - eye.p[2];
        const cx = ty * ez - tz * ey;
        const cy = tz * ex - tx * ez;
        const cz = tx * ey - ty * ex;
        const half = ((width[0] + (width[1] - width[0]) * u) * 0.5) / (Math.sqrt(cx * cx + cy * cy + cz * cz) || 1);
        ax = bx - cx * half;
        ay = by - cy * half;
        az = bz - cz * half;
        bx += cx * half;
        by += cy * half;
        bz += cz * half;
      }
      to = corner(o, to, ax, ay, az, s, alpha, u, 0, style);
      to = corner(o, to, bx, by, bz, s, alpha, u, 1, style);
    }
  }
}

function corner(o, to, x, y, z, s, alpha, u, v, style) {
  o[to] = x;
  o[to + 1] = y;
  o[to + 2] = z;
  o[to + 3] = s.color[0];
  o[to + 4] = s.color[1];
  o[to + 5] = s.color[2];
  o[to + 6] = alpha * s.strong;
  o[to + 7] = u;
  o[to + 8] = v;
  o[to + 9] = style;
  return to + PER;
}

const VERTEX = `
attribute vec4 tint;
attribute vec3 at;
varying vec4 vTint;
varying vec3 vAt;
void main() {
  vTint = tint;
  vAt = at;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
}`;

const FRAGMENT = `
uniform vec3 ink;
varying vec4 vTint;
varying vec3 vAt;
void main() {
  float u = vAt.x;
  float v = vAt.y;
  vec3 c = vTint.rgb;
  float a = 1.0;
  if (vAt.z < 0.5) {
    // A dry brush: every hair of it gives out at a different length, the outer ones last.
    float hair = 0.5 + 0.26 * sin(v * 19.0 + 1.3) + 0.24 * sin(v * 47.0);
    float reach = mix(0.42 + 0.4 * hair, 1.0, smoothstep(0.55, 1.0, v));
    a = 1.0 - smoothstep(reach - 0.05, reach + 0.05, u);
    c = mix(vec3(1.0), c, smoothstep(0.12, 0.6, u + (1.0 - v) * 0.35));
    a *= mix(0.92, 0.6, u);
  } else if (vAt.z < 1.5) {
    float edge = abs(v * 2.0 - 1.0);
    c = mix(vec3(1.0), c, smoothstep(0.25, 0.6, edge + u * 0.4));
    a = (1.0 - smoothstep(0.75, 1.0, edge)) * (1.0 - u * u);
  } else {
    float edge = abs(v * 2.0 - 1.0);
    a = (1.0 - smoothstep(0.55, 1.0, edge)) * (1.0 - u);
  }
  a *= vTint.a;
  gl_FragColor = vec4(c * a, a);
}`;
