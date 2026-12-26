// Marks left on the scenery: blood, holes, scratches, soot. Flat pictures in one instanced draw, lit like the floor they
// lie on. Growing, drying and fading are worked out by the graphics card from the time a mark was made, so a mark
// that just lies there costs nothing per frame. When there is no more room the oldest one makes way.
import { THREE } from '../kit.js';
import { qRot, qRotInv, set } from '../../../shared/math3.js';
import { CELLS, PIC, SIZE, paintSheet } from './sheet.js';

const ABOVE = 0.004; // metres off the surface, so that it never flickers through it
const PLACE = 10; // numbers per mark in `place`: x, y, z, across x, y, z, normal x, y, z, size
const DRY = 60; // seconds until a thin drop has dried; a pool takes twice as long
const FADE = 0.12; // the oldest part of the ring that is on its way out

const SHAPE = CELLS.map((c) => c.w / c.h);
const V = [0, 0, 0];
const BLOOD = [1, 1, 1];
const OWN = 2; // added to the colour of a liquid that is not blood
const WATER = [0.03, 0.033, 0.036];
let sheet = null;

/** The sheet is the same for everybody and only made once. */
function texture() {
  if (sheet) return sheet;
  sheet = new THREE.DataTexture(paintSheet(), SIZE, SIZE, THREE.RGFormat);
  sheet.magFilter = THREE.LinearFilter;
  sheet.minFilter = THREE.LinearMipmapLinearFilter;
  sheet.generateMipmaps = true;
  sheet.anisotropy = 8; // seen at a very low angle most of the time
  sheet.needsUpdate = true;
  return sheet;
}

export class Marks {
  constructor({ scene, max }) {
    this.max = max;
    this.next = 0; // how many there have ever been: the newest is at (next - 1) % max
    this.now = 0;
    this.place = new Float32Array(max * PLACE);
    this.pic = new Uint8Array(max);
    this.mover = new Array(max).fill(null);
    this.broad = new Float32Array(max).fill(1); // wider or narrower than its picture
    this.moving = 0;

    const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    // look: picture, strength, how much of it was there at once, serial number     time: made at, seconds to grow
    this.look = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.time = new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('look', this.look);
    g.setAttribute('time', this.time);
    this.uniforms = { cells: { value: cellTable() }, now: { value: 0 }, first: { value: 0 }, room: { value: max * FADE }, sky: { value: new THREE.Color() }, plain: { value: 0 } };
    this.mesh = new THREE.InstancedMesh(g, this.#material(), max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.mesh.count = 0;
    this.mesh.visible = false;
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    this.mesh.name = 'fx-marks';
    scene.add(this.mesh);
  }

  // A physical material that works out thickness, wetness and colour from the sheet and the age of the mark.
  #material() {
    const m = new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
    m.defines = { ...m.defines, USE_UV: '' };
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.uniforms, { marks: { value: texture() } });
      s.vertexShader = s.vertexShader.replace('#include <common>', VERTEX_HEAD).replace('#include <uv_vertex>', VERTEX_BODY);
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', FRAGMENT_HEAD)
        .replace('#include <color_fragment>', COLOUR)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rough;')
        .replace('#include <normal_fragment_maps>', NORMAL)
        .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor *= 0.5 - 0.4 * tiny;\nmaterial.specularF90 *= 0.5 - 0.4 * tiny;')
        // A sheen, never a mirror: under a floodlight the middle of a pool would look like a hole in it.
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nif (vLife.w > 0.5) { reflectedLight.directSpecular = min(reflectedLight.directSpecular, vec3(0.014)); reflectedLight.indirectSpecular = min(reflectedLight.indirectSpecular, vec3(0.014)); }')
        .replace('#include <opaque_fragment>', `${SHINE}\n#include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => 'blood-marks';
    return m;
  }

  paint() {
    texture();
  }

  clear() {
    this.next = 0;
    this.moving = 0;
    this.mover.fill(null);
    this.broad.fill(1);
    this.mesh.count = 0;
    this.mesh.visible = false;
  }

  /**
   * Leaves a mark `size` metres long at x, y, z on the surface with normal n. It grows from `from` (0..1) of its size over
   * `time` seconds. `across` is the way its picture's +x points: the way a drop was flying. `box` is the arena box
   * it lies on: a mark on a bus rides with the bus, and near an edge it is pulled in so that it does not hang over.
   * A `mover` {p, q} of one's own does the same for a weapon.
   */
  add(pic, x, y, z, n, across, size, time = 0, color = BLOOD, box = null, strength = 1, from = 0.35, mover = box?.m || null) {
    const i = this.next % this.max;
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
    // Every mark lies a hair higher than the last few, so that those on top of each other never fight.
    const up = ABOVE + (this.next % 16) * 0.0002;
    p[at] = x + n[0] * up;
    p[at + 1] = y + n[1] * up;
    p[at + 2] = z + n[2] * up;
    p[at + 3] = ax / l;
    p[at + 4] = ay / l;
    p[at + 5] = az / l;
    p[at + 6] = n[0];
    p[at + 7] = n[1];
    p[at + 8] = n[2];
    p[at + 9] = size;
    if (box) this.#fit(p, at, box, SHAPE[PIC[pic]]);
    this.pic[i] = PIC[pic];
    this.broad[i] = 1;
    if (this.mover[i]) this.moving--;
    this.mover[i] = mover;
    if (mover) {
      this.moving++;
      this.#toLocal(p, at, mover);
    }
    this.look.setXYZW(i, this.pic[i], strength, from, this.next);
    this.time.setXY(i, this.now, time);
    if (pic === 'puddle') color = WATER;
    const own = color === BLOOD || !CELLS[this.pic[i]].wet ? 0 : OWN;
    this.mesh.instanceColor.setXYZ(i, color[0] + own, color[1] + own, color[2] + own);
    this.#write(i);
    this.#sent(i);
    this.next++;
    return i;
  }

  /** Makes mark number i `wide` metres across, whatever the shape of its picture: a film on a blade is as wide as the blade. */
  widen(i, wide) {
    this.broad[i] = (wide * SHAPE[this.pic[i]]) / this.place[i * PLACE + 9];
    this.#write(i);
  }

  /** Takes mark number i away. */
  fade(i) {
    this.place[i * PLACE + 9] = 0;
    this.#write(i);
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  /** Holds mark number i back for some seconds. */
  wait(i, seconds) {
    this.time.setX(i, this.now + seconds);
    this.time.needsUpdate = true;
  }

  /** Lets mark number i grow on to `size` metres over `time` seconds, from where it is now. */
  grow(i, size, time) {
    const at = i * PLACE;
    const was = this.place[at + 9];
    const t = Math.min(1, Math.max(0, (this.now - this.time.getX(i)) / Math.max(0.01, this.time.getY(i))));
    const from = this.look.getZ(i);
    const now = from + (1 - from) * (1 - (1 - t) ** 2);
    this.place[at + 9] = size;
    this.look.setZ(i, Math.min(1, (now * was) / size));
    this.time.setXY(i, this.now, time);
    this.#write(i);
    this.#sent(i);
  }

  #sent() {
    this.look.needsUpdate = true;
    this.time.needsUpdate = true;
    this.mesh.instanceColor.needsUpdate = true;
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  /** Moves a mark that would hang over the edge of its box, and shrinks it if the box is too small. */
  #fit(p, at, b, shape) {
    V[0] = p[at] - b.c[0];
    V[1] = p[at + 1] - b.c[1];
    V[2] = p[at + 2] - b.c[2];
    let room = Infinity;
    const half = p[at + 9] * 0.36;
    for (let k = 0; k < 3; k++) {
      const a = k === 0 ? b.ax : k === 1 ? b.ay : b.az;
      if (Math.abs(a[0] * p[at + 6] + a[1] * p[at + 7] + a[2] * p[at + 8]) > 0.7) continue;
      const along = V[0] * a[0] + V[1] * a[1] + V[2] * a[2];
      // A long picture is narrow across.
      const lie = Math.abs(a[0] * p[at + 3] + a[1] * p[at + 4] + a[2] * p[at + 5]);
      const free = Math.max(0, b.h[k] - half * (lie + (1 - lie) / shape));
      const shift = Math.max(-free, Math.min(free, along)) - along;
      p[at] += a[0] * shift;
      p[at + 1] += a[1] * shift;
      p[at + 2] += a[2] * shift;
      room = Math.min(room, b.h[k] * 2.4 * (lie + (1 - lie) * shape));
    }
    p[at + 9] = Math.min(p[at + 9], room);
  }

  #toLocal(p, at, m) {
    p.set(qRotInv(m.q, set(V, p[at] - m.p[0], p[at + 1] - m.p[1], p[at + 2] - m.p[2]), V), at);
    for (let k = 3; k <= 6; k += 3) p.set(qRotInv(m.q, set(V, p[at + k], p[at + k + 1], p[at + k + 2]), V), at + k);
  }

  /** `sky` is the light of the sky as [r, g, b], which wet things mirror. */
  update(dt, sky) {
    this.now += dt;
    const count = Math.min(this.next, this.max);
    this.mesh.count = count;
    this.mesh.visible = count > 0;
    if (!count) return 0;
    this.uniforms.now.value = this.now;
    this.uniforms.first.value = this.next - this.max;
    if (sky) this.uniforms.sky.value.setRGB(sky[0], sky[1], sky[2]);
    if (this.moving) {
      for (let i = 0; i < count; i++) if (this.mover[i]) this.#write(i);
      this.mesh.instanceMatrix.needsUpdate = true;
    }
    return count;
  }

  #write(i) {
    const p = this.place;
    const at = i * PLACE;
    const m = this.mover[i];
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
    const sx = p[at + 9];
    const sz = (sx / SHAPE[this.pic[i]]) * this.broad[i];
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

function cellTable() {
  const out = new Float32Array(CELLS.length * 4);
  // x of the corner is made negative for dry marks: one number less to send.
  CELLS.forEach((c, i) => out.set([(c.x / SIZE + 0.001) * (c.wet ? 1 : -1), c.y / SIZE, c.w / SIZE, c.h / SIZE], i * 4));
  return out;
}

const VERTEX_HEAD = `#include <common>
attribute vec4 look;
attribute vec2 time;
uniform vec4 cells[${CELLS.length}];
uniform float now, first, room;
varying vec2 vPic;
flat varying vec4 vLife; // age in seconds, how far it has grown, strength, 1 = liquid`;
const VERTEX_BODY = `#include <uv_vertex>
vec4 cell = cells[int(look.x + 0.5)];
vPic = vec2(abs(cell.x) - 0.001, cell.y) + cell.zw * vec2(uv.x, 1.0 - uv.y);
float age = now - time.x;
float grown = time.y > 0.0 ? clamp(age / time.y, 0.0, 1.0) : 1.0;
grown = look.z + (1.0 - look.z) * (1.0 - (1.0 - grown) * (1.0 - grown));
vLife = vec4(max(age, 0.0), age < 0.0 ? 0.0 : grown, look.y * clamp((look.w - first + 1.0) / room, 0.0, 1.0), cell.x > 0.0 ? 1.0 : 0.0);`;

const FRAGMENT_HEAD = `#include <common>
uniform sampler2D marks;
uniform vec3 sky;
varying vec2 vPic;
flat varying vec4 vLife;
float body(vec2 at) { return texture2D(marks, at).r; }`;

// Fresh blood is dark because it is thick, and red where it is thin. It dries from the thin places and the edge inwards.
const COLOUR = `
vec2 pic = texture2D(marks, vPic).rg;
float edge = 1.0 - 0.5 * vLife.y; // where the outline is now
float soft = max(fwidth(pic.r), 0.004);
float cover;
float rough = 0.9;
float wet = 0.0;
float bank = 0.0;
float thickness = 0.0;
float tiny = smoothstep(0.012, 0.09, fwidth(pic.r)); // too small to mirror anything
if (vLife.w > 0.5) {
  cover = smoothstep(edge - soft, edge + soft, pic.r) * step(0.001, vLife.y);
  float in_ = (pic.r - edge) * 2.0;
  bank = smoothstep(0.0, 0.16, in_);
  float thick = pic.g * (0.45 + 0.55 * bank);
  thickness = thick;
  float dry = smoothstep(0.25, 1.0, vLife.x / (${DRY.toFixed(1)} * (0.6 + 1.4 * thick * bank)));
  wet = 1.0 - dry;
  vec3 fresh = mix(vec3(0.2, 0.01, 0.006), vec3(0.055, 0.0028, 0.0025), thick);
  // The rim keeps more of the red cells when the water has gone.
  vec3 old = mix(vec3(0.085, 0.02, 0.013), vec3(0.032, 0.008, 0.006), max(thick, 1.0 - smoothstep(0.0, 0.1, in_)));
  diffuseColor.rgb = vColor.r > 1.5 ? vColor - 2.0 : mix(fresh, old, dry);
  rough = mix(0.3, 0.75, dry) + 0.35 * (1.0 - thick) * wet;
  rough = mix(rough, 0.8, tiny);
  cover *= mix(0.8, 0.985, thick);
} else {
  cover = pic.r;
  diffuseColor.rgb = vColor * pic.g;
}
diffuseColor.a = cover * vLife.z;
if (diffuseColor.a < 0.004) discard;`;

const NORMAL = `#include <normal_fragment_maps>
if (vLife.w > 0.5) {
  // Liquid stands up at its edge and is flat inside.
  float here = smoothstep(0.0, 0.2, (pic.r - edge) * 2.0);
  vec2 slope = vec2(dFdx(here), dFdy(here)) * wet;
  vec3 sx = dFdx(-vViewPosition);
  vec3 sy = dFdy(-vViewPosition);
  vec3 r1 = cross(sy, normal);
  vec3 r2 = cross(normal, sx);
  float det = dot(sx, r1);
  vec3 lift = sign(det) * (slope.x * r1 + slope.y * r2) * 0.0011 * thickness * (1.0 - tiny);
  vec3 bent = abs(det) * normal - lift;
  float long_ = length(bent);
  if (long_ > 0.0) normal = bent / long_;
}`;

// What a wet surface shows of the sky.
const SHINE = `
if (vLife.w > 0.5) {
  float graze = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 4.0);
  outgoingLight += sky * (0.02 + 0.5 * graze) * wet * bank * thickness * thickness;
}`;
