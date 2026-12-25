// Marks left on the scenery: blood, paper, soot, bullet holes. One instanced draw of flat pictures that take the
// arena's light and shadows like the floor they lie on. The oldest ones fade as new ones arrive.
import { THREE } from '../kit.js';
import { STAIN, STAIN_SHAPE, STAIN_UV, paintStains } from './atlas.js';
import { qRot, qRotInv, set } from '../../../shared/math3.js';

const ABOVE = 0.006; // metres off the surface, so that it never flickers through it
const FADING = 0.16; // the oldest part of the ring buffer that is on its way out
const PLACE = 13; // numbers per stain in `place`: x, y, z, across x, y, z, normal x, y, z, size, age, time to grow, strength

const V = [0, 0, 0];

export class Stains {
  constructor({ kit, scene, max, scale }) {
    this.max = max;
    this.scale = scale;
    this.next = 0; // how many there have ever been: the newest is at (next - 1) % max
    this.place = new Float32Array(max * PLACE);
    this.pic = new Uint8Array(max);
    this.mover = new Array(max).fill(null);
    this.painted = false;

    const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(12).fill(1), 3));
    g.setAttribute('glow', new THREE.Float32BufferAttribute(new Float32Array(4), 1));
    this.extra = new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2);
    this.extra.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('stain', this.extra);

    this.map = new THREE.CanvasTexture(document.createElement('canvas'));
    this.map.anisotropy = 8; // seen at a very low angle most of the time
    this.mesh = new THREE.InstancedMesh(g, this.#material(kit), max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
    this.mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    this.mesh.count = 0;
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    this.mesh.name = 'fx-stains';
    scene.add(this.mesh);
  }

  // The kit's material, taught to read a tone and a cover from the stain sheet instead of a colour.
  #material(kit) {
    const m = kit.toon({ map: this.map, transparent: true });
    const base = m.onBeforeCompile;
    m.onBeforeCompile = (s, renderer) => {
      base(s, renderer);
      s.uniforms.cells = { value: STAIN_UV };
      s.vertexShader = s.vertexShader
        .replace('#include <common>', `#include <common>\nattribute vec2 stain;\nuniform vec4 cells[${STAIN_UV.length / 4}];\nvarying float vStrength;`)
        .replace('#include <uv_vertex>', '#include <uv_vertex>\nvec4 cell = cells[int(stain.x + 0.5)];\nvMapUv = mix(cell.xy, cell.zw, uv);\nvStrength = stain.y;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vStrength;')
        .replace('#include <map_fragment>', 'vec2 paint = texture2D(map, vMapUv).rg;\ndiffuseColor.a *= paint.g * vStrength;')
        .replace('#include <color_fragment>', 'diffuseColor.rgb = paint.r < 0.5 ? vColor * pow(paint.r * 2.0, 2.2) : mix(vColor, vec3(1.0), pow(paint.r * 2.0 - 1.0, 2.2));');
    };
    m.customProgramCacheKey = () => 'fx-stain';
    m.depthWrite = false;
    m.polygonOffset = true;
    m.polygonOffsetFactor = -2;
    m.polygonOffsetUnits = -2;
    return m;
  }

  paint() {
    if (this.painted) return;
    this.painted = true;
    this.map.image = paintStains(this.scale);
    this.map.needsUpdate = true;
  }

  clear() {
    this.next = 0;
    this.mover.fill(null);
    this.mesh.count = 0;
  }

  /**
   * Leaves a mark `size` metres wide at x, y, z on the surface with normal n, growing over `time` seconds.
   * `across` is the direction its picture's right-hand side points. `box` is the arena box it lies on: a mark
   * on a bus rides with the bus, and marks near an edge are pulled in so that they do not hang over it.
   */
  add(pic, x, y, z, n, across, size, time, color, box = null, strength = 1) {
    const i = this.next++ % this.max;
    const p = this.place;
    const at = i * PLACE;
    const dot = across[0] * n[0] + across[1] * n[1] + across[2] * n[2];
    let ax = across[0] - n[0] * dot;
    let ay = across[1] - n[1] * dot;
    let az = across[2] - n[2] * dot;
    let l = Math.hypot(ax, ay, az);
    if (l < 1e-4) {
      ax = 1 - n[0] * n[0];
      ay = -n[0] * n[1];
      az = -n[0] * n[2];
      l = Math.hypot(ax, ay, az) || 1;
    }
    p[at] = x + n[0] * ABOVE;
    p[at + 1] = y + n[1] * ABOVE;
    p[at + 2] = z + n[2] * ABOVE;
    p[at + 3] = ax / l;
    p[at + 4] = ay / l;
    p[at + 5] = az / l;
    p[at + 6] = n[0];
    p[at + 7] = n[1];
    p[at + 8] = n[2];
    p[at + 9] = size;
    p[at + 10] = 0;
    p[at + 11] = time;
    p[at + 12] = strength;
    if (box) this.#fit(p, at, box);
    this.pic[i] = STAIN[pic];
    this.mover[i] = box?.m || null;
    if (box?.m) this.#toLocal(p, at, box.m);
    this.mesh.instanceColor.setXYZ(i, color[0], color[1], color[2]);
    this.mesh.instanceColor.needsUpdate = true;
    return i;
  }

  /** Holds mark number i back for some seconds. */
  wait(i, seconds) {
    this.place[i * PLACE + 10] = -seconds;
  }

  /** Adds to a stain that is already there instead of leaving another. Returns false when there is none close by. */
  feed(pic, x, y, z, size, most, box) {
    const p = this.place;
    const kind = STAIN[pic];
    const m = box?.m || null;
    if (m) {
      qRotInv(m.q, set(V, x - m.p[0], y - m.p[1], z - m.p[2]), V);
      [x, y, z] = V;
    }
    for (let i = Math.max(0, this.next - this.max); i < this.next; i++) {
      const k = i % this.max;
      if (this.pic[k] !== kind || this.mover[k] !== m) continue;
      const at = k * PLACE;
      const dx = p[at] - x;
      const dz = p[at + 2] - z;
      const reach = p[at + 9] * 0.3;
      if (dx * dx + dz * dz > reach * reach || Math.abs(p[at + 1] - y) > 0.05) continue;
      if (p[at + 9] < most) {
        // Grow from the size it has now, not from nothing.
        const now = p[at + 9] * grown(p, at);
        p[at + 9] = Math.min(most, p[at + 9] + size * 0.12);
        const g = Math.min(0.98, now / p[at + 9]);
        p[at + 11] = 0.5;
        p[at + 10] = 0.5 * (1 - Math.cbrt(1 - g));
      }
      return true;
    }
    return false;
  }

  /** Moves a mark that would hang over the edge of its box, and shrinks it if the box is too small. */
  #fit(p, at, b) {
    V[0] = p[at] - b.c[0];
    V[1] = p[at + 1] - b.c[1];
    V[2] = p[at + 2] - b.c[2];
    let room = Infinity;
    const axes = [b.ax, b.ay, b.az];
    const half = p[at + 9] * 0.42;
    axes.forEach((a, k) => {
      if (Math.abs(a[0] * p[at + 6] + a[1] * p[at + 7] + a[2] * p[at + 8]) > 0.7) return;
      const along = V[0] * a[0] + V[1] * a[1] + V[2] * a[2];
      const free = Math.max(0, b.h[k] - half);
      const shift = Math.max(-free, Math.min(free, along)) - along;
      p[at] += a[0] * shift;
      p[at + 1] += a[1] * shift;
      p[at + 2] += a[2] * shift;
      room = Math.min(room, b.h[k] * 2.1);
    });
    p[at + 9] = Math.min(p[at + 9], room);
  }

  #toLocal(p, at, m) {
    p.set(qRotInv(m.q, set(V, p[at] - m.p[0], p[at + 1] - m.p[1], p[at + 2] - m.p[2]), V), at);
    for (const k of [3, 6]) p.set(qRotInv(m.q, set(V, p[at + k], p[at + k + 1], p[at + k + 2]), V), at + k);
  }

  update(dt) {
    const count = Math.min(this.next, this.max);
    this.mesh.count = count;
    if (!count) return 0;
    const p = this.place;
    const e = this.extra.array;
    const oldest = this.next - this.max;
    const fading = this.max * FADING;
    let moved = false;
    for (let i = 0; i < count; i++) {
      const at = i * PLACE;
      const m = this.mover[i];
      if (p[at + 10] <= p[at + 11] || m) {
        p[at + 10] += dt;
        this.#write(i, p, at, m);
        moved = true;
      }
      // Rank 0 is the next to be painted over.
      const rank = oldest <= 0 ? this.max : (((i - oldest) % this.max) + this.max) % this.max;
      const strength = p[at + 12] * Math.min(1, (rank + 1) / fading);
      if (e[i * 2 + 1] !== strength || e[i * 2] !== this.pic[i]) {
        e[i * 2] = this.pic[i];
        e[i * 2 + 1] = strength;
        this.extra.needsUpdate = true;
      }
    }
    if (moved) this.mesh.instanceMatrix.needsUpdate = true;
    return count;
  }

  #write(i, p, at, m) {
    const M = this.mesh.instanceMatrix.array;
    const o = i * 16;
    let x = p[at];
    let y = p[at + 1];
    let z = p[at + 2];
    let ax = p[at + 3];
    let ay = p[at + 4];
    let az = p[at + 5];
    let nx = p[at + 6];
    let ny = p[at + 7];
    let nz = p[at + 8];
    if (m) {
      qRot(m.q, set(V, x, y, z), V);
      x = V[0] + m.p[0];
      y = V[1] + m.p[1];
      z = V[2] + m.p[2];
      qRot(m.q, set(V, ax, ay, az), V);
      ax = V[0];
      ay = V[1];
      az = V[2];
      qRot(m.q, set(V, nx, ny, nz), V);
      nx = V[0];
      ny = V[1];
      nz = V[2];
    }
    const sx = p[at + 9] * grown(p, at);
    const sz = sx / STAIN_SHAPE[this.pic[i]];
    M[o] = ax * sx;
    M[o + 1] = ay * sx;
    M[o + 2] = az * sx;
    M[o + 3] = 0;
    M[o + 4] = nx;
    M[o + 5] = ny;
    M[o + 6] = nz;
    M[o + 7] = 0;
    M[o + 8] = (ay * nz - az * ny) * sz;
    M[o + 9] = (az * nx - ax * nz) * sz;
    M[o + 10] = (ax * ny - ay * nx) * sz;
    M[o + 11] = 0;
    M[o + 12] = x;
    M[o + 13] = y;
    M[o + 14] = z;
    M[o + 15] = 1;
  }
}

/** How much of its final size a stain has reached: quick at first, then creeping. */
const grown = (p, at) => {
  if (p[at + 10] < 0) return 0;
  const t = p[at + 11] > 0 ? Math.min(1, p[at + 10] / p[at + 11]) : 1;
  return 0.25 + 0.75 * (1 - (1 - t) ** 3);
};
