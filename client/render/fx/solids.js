// Small solid things that fly, bounce and land: blood, droplets, splinters, paper, cartridge cases.
// They use the kit's own material and ink, so they belong to the same comic as everything else.
import { THREE } from '../kit.js';

const X = 0;
const Y = 1;
const Z = 2;
const VX = 3;
const VY = 4;
const VZ = 5;
const AGE = 6;
const LIFE = 7;
const SX = 8;
const SY = 9;
const SZ = 10;
const STRETCH = 11;
const AX = 12;
const AY = 13;
const AZ = 14;
const ANGLE = 15;
const SPIN = 16;
const R = 17;
const G = 18;
const B = 19;
const FALL = 20;
const DRAG = 21;
const BOUNCE = 22;
const SWAY = 23;
const FLOOR = 24; // height it is expected to land at
const BOX = 25; // which box of the arena that is, or -1
const KNOWN = 26; // 0 = the burst's guess, 1 = looked up
const LANDS = 27; // what it leaves behind: index into LANDING
const REST = 28;
const STRIDE = 29;

const LOOKUPS = 14; // floor queries per frame
const LANDING = ['none', 'stain', 'end'];

const pair = (v, d) => (v === undefined ? [d, d] : Array.isArray(v) ? v : [v, v]);

/**
 * How one kind of solid looks and behaves.
 *   life     seconds, a range         size  [x, y, z] in metres, vary = how much sizes differ (0..1)
 *   stretch  seconds of flight added to its length (drops only: they point the way they fly)
 *   fall, drag, bounce, spin, sway
 *   lands    'none' = bounces and comes to rest, 'stain' = ends in a stain, 'end' = just ends
 */
export const solid = (o) => ({
  life: pair(o.life, 1),
  size: o.size,
  vary: o.vary ?? 0.4,
  stretch: o.stretch ?? 0,
  fall: o.fall ?? 18,
  drag: o.drag ?? 0.4,
  bounce: o.bounce ?? 0.35,
  spin: o.spin ?? 0,
  sway: o.sway ?? 0,
  lands: LANDING.indexOf(o.lands ?? 'none'),
});

export class Solids {
  /** `batch` is one piece, about a metre across. Those that stain call `onLand(x, y, z, vx, vy, vz, size, hit, r, g, b)`. */
  constructor({ kit, scene, batch, max, pointed, ink, rnd, onLand, name }) {
    this.max = max;
    this.pointed = pointed;
    this.rnd = rnd;
    this.onLand = onLand;
    this.data = new Float32Array(max * STRIDE);
    this.n = 0;
    this.cursor = 0;
    this.last = 0;
    this.mesh = kit.instances(batch, max, { ink, rim: 0.4, cast: false, receive: false });
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
    this.mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    this.line = this.mesh.children[0];
    this.mesh.count = this.line.count = 0;
    this.mesh.name = name;
    this.places = { start: 0, count: 0 };
    this.tints = { start: 0, count: 0 };
    scene.add(this.mesh);
  }

  clear() {
    this.n = 0;
  }

  /**
   * Adds one piece. `color` is linear [r, g, b]; `floor` is the height under the burst it belongs to and
   * `box` the index of the arena box there: a first guess that is checked later, a few pieces per frame.
   */
  add(o, x, y, z, vx, vy, vz, k, color, floor = -1e6, box = -1) {
    const rnd = this.rnd;
    const at = (this.n < this.max ? this.n++ : this.#oldest()) * STRIDE;
    const d = this.data;
    const size = k * (1 + (rnd() - 0.5) * 2 * o.vary);
    d[at + X] = x;
    d[at + Y] = y;
    d[at + Z] = z;
    d[at + VX] = vx;
    d[at + VY] = vy;
    d[at + VZ] = vz;
    d[at + AGE] = 0;
    d[at + LIFE] = o.life[0] + (o.life[1] - o.life[0]) * rnd();
    d[at + SX] = o.size[0] * size;
    d[at + SY] = o.size[1] * size;
    d[at + SZ] = o.size[2] * size * (1 + (rnd() - 0.5) * o.vary);
    d[at + STRETCH] = o.stretch;
    const a = rnd() * Math.PI * 2;
    const h = rnd() * 2 - 1;
    const l = Math.sqrt(1 - h * h);
    d[at + AX] = Math.cos(a) * l;
    d[at + AY] = h;
    d[at + AZ] = Math.sin(a) * l;
    d[at + ANGLE] = a;
    d[at + SPIN] = o.spin * (0.5 + rnd());
    d[at + R] = color[0];
    d[at + G] = color[1];
    d[at + B] = color[2];
    d[at + FALL] = o.fall;
    d[at + DRAG] = o.drag;
    d[at + BOUNCE] = o.bounce;
    d[at + SWAY] = o.sway;
    d[at + FLOOR] = floor;
    d[at + BOX] = box;
    d[at + KNOWN] = 0;
    d[at + LANDS] = o.lands;
    d[at + REST] = 0;
    this.last = at;
    return this;
  }

  /** Holds the last piece back for some seconds. */
  wait(seconds) {
    this.data[this.last + AGE] = -seconds;
    return this;
  }

  #oldest() {
    let best = 0;
    let least = Infinity;
    for (let i = 0, at = 0; i < this.n; i++, at += STRIDE) {
      const left = this.data[at + LIFE] - this.data[at + AGE];
      if (left < least) {
        least = left;
        best = i;
      }
    }
    return best;
  }

  /** Works out where a few of the flying pieces are really going to land: on the floor, a table, or nowhere. */
  #look(ground) {
    const d = this.data;
    for (let k = 0, left = LOOKUPS; k < this.n && left > 0; k++) {
      this.cursor = (this.cursor + 1) % this.n;
      const a = this.cursor * STRIDE;
      if (d[a + KNOWN] || d[a + AGE] < 0) continue;
      d[a + KNOWN] = 1;
      left--;
      const drop = Math.max(0.05, d[a + Y] - Math.max(d[a + FLOOR], d[a + Y] - 4));
      const v = d[a + VY];
      const g = Math.max(1, d[a + FALL]);
      const t = (v + Math.sqrt(Math.max(0, v * v + 2 * g * drop))) / g / (1 + d[a + DRAG] * 0.3);
      this.#floorAt(ground, a, d[a + X] + d[a + VX] * t, d[a + Z] + d[a + VZ] * t, d[a + Y] + 0.3);
    }
  }

  #floorAt(ground, a, x, z, y) {
    const hit = ground.floor(x, z, y);
    this.data[a + FLOOR] = hit ? hit.y : -1e6;
    this.data[a + BOX] = hit ? ground.boxes.indexOf(hit.b) : -1;
    return hit;
  }

  update(dt, ground, eye) {
    if (this.n && ground) this.#look(ground);
    const d = this.data;
    const M = this.mesh.instanceMatrix.array;
    const C = this.mesh.instanceColor.array;
    let keep = 0;
    let n = 0;
    for (let i = 0; i < this.n; i++) {
      let a = i * STRIDE;
      d[a + AGE] += dt;
      if (d[a + AGE] >= d[a + LIFE]) continue;
      if (keep !== i) {
        d.copyWithin(keep * STRIDE, a, a + STRIDE);
        a = keep * STRIDE;
      }
      if (d[a + AGE] < 0) {
        keep++;
        continue;
      }
      if (!this.#move(d, a, dt, ground)) continue;
      keep++;
      const dx = d[a + X] - eye.p[0];
      const dy = d[a + Y] - eye.p[1];
      const dz = d[a + Z] - eye.p[2];
      // Shrinks away at the end of its life, and when it is about to hit the lens.
      const s = Math.min(1, (d[a + LIFE] - d[a + AGE]) * 6) * Math.min(1, Math.max(0, Math.sqrt(dx * dx + dy * dy + dz * dz) - 0.4) * 1.6);
      if (s < 0.02) continue;
      if (this.pointed) drop(d, a, M, n * 16, s);
      else tumble(d, a, M, n * 16, s);
      C[n * 3] = d[a + R];
      C[n * 3 + 1] = d[a + G];
      C[n * 3 + 2] = d[a + B];
      n++;
    }
    this.n = keep;
    this.mesh.count = this.line.count = n;
    if (n) {
      this.#send(this.mesh.instanceMatrix, this.places, n * 16);
      this.#send(this.mesh.instanceColor, this.tints, n * 3);
    }
    return n;
  }

  #send(buffer, range, count) {
    range.count = count;
    buffer.updateRanges.length = 0;
    buffer.updateRanges.push(range);
    buffer.needsUpdate = true;
  }

  /** One step of flight. Returns false when the piece has gone. */
  #move(d, a, dt, ground) {
    if (d[a + REST]) {
      const m = d[a + BOX] >= 0 ? ground?.boxes[d[a + BOX]]?.m : null;
      if (m) {
        // Lying on a bus or a rising bridge: go with it.
        const x = d[a + X] - m.p[0];
        const y = d[a + Y] - m.p[1];
        d[a + X] += (m.v[0] + m.w[1] * (d[a + Z] - m.p[2]) - m.w[2] * y) * dt;
        d[a + Y] += (m.v[1] + m.w[2] * x - m.w[0] * (d[a + Z] - m.p[2])) * dt;
        d[a + Z] += (m.v[2] + m.w[0] * y - m.w[1] * x) * dt;
      }
      return true;
    }
    const slow = 1 / (1 + d[a + DRAG] * dt);
    d[a + VX] *= slow;
    d[a + VY] = (d[a + VY] - d[a + FALL] * dt) * slow;
    d[a + VZ] *= slow;
    d[a + X] += d[a + VX] * dt;
    d[a + Y] += d[a + VY] * dt;
    d[a + Z] += d[a + VZ] * dt;
    d[a + ANGLE] += d[a + SPIN] * dt;
    if (d[a + SWAY]) {
      const s = Math.sin(d[a + AGE] * 7 + d[a + LIFE] * 50) * d[a + SWAY] * dt;
      d[a + X] += d[a + AX] * s;
      d[a + Z] += d[a + AZ] * s;
    }
    const r = d[a + SY] * 0.5;
    if (d[a + VY] > 0 || d[a + Y] - r > d[a + FLOOR]) return d[a + Y] > -30;
    return this.#land(d, a, r, ground);
  }

  #land(d, a, r, ground) {
    const kind = d[a + LANDS];
    if (kind === 2) return false;
    // Look again right where it came down: it may have slid past an edge.
    const hit = ground ? this.#floorAt(ground, a, d[a + X], d[a + Z], Math.max(d[a + Y], d[a + FLOOR]) + 0.25) : null;
    if (!hit || hit.y < d[a + Y] - r - 0.12) return true;
    if (kind === 1) {
      this.onLand(d[a + X], hit.y, d[a + Z], d[a + VX], d[a + VY], d[a + VZ], Math.max(d[a + SX], d[a + SZ]), hit, d[a + R], d[a + G], d[a + B]);
      return false;
    }
    d[a + Y] = hit.y + r;
    d[a + VY] *= -d[a + BOUNCE];
    d[a + VX] *= 0.6;
    d[a + VZ] *= 0.6;
    d[a + SPIN] *= 0.6;
    if (d[a + VY] < 0.7) {
      // Comes to rest lying flat.
      d[a + REST] = 1;
      d[a + AX] = d[a + AZ] = 0;
      d[a + AY] = 1;
    }
    return true;
  }
}

/** A drop: y along its flight, longer the faster it goes. */
function drop(d, a, M, o, s) {
  let ux = d[a + VX];
  let uy = d[a + VY];
  let uz = d[a + VZ];
  const v = Math.sqrt(ux * ux + uy * uy + uz * uz);
  if (v < 0.05) {
    ux = uz = 0;
    uy = 1;
  } else {
    ux /= v;
    uy /= v;
    uz /= v;
  }
  const pull = 1 + v * d[a + STRETCH];
  const thin = s / Math.sqrt(pull);
  let rx;
  let ry;
  let rz;
  if (Math.abs(uy) < 0.9) {
    const l = Math.hypot(ux, uz);
    rx = uz / l;
    ry = 0;
    rz = -ux / l;
  } else {
    const l = Math.hypot(uy, uz);
    rx = 0;
    ry = -uz / l;
    rz = uy / l;
  }
  const sx = d[a + SX] * thin;
  const sy = d[a + SY] * s * pull;
  M[o] = rx * sx;
  M[o + 1] = ry * sx;
  M[o + 2] = rz * sx;
  M[o + 4] = ux * sy;
  M[o + 5] = uy * sy;
  M[o + 6] = uz * sy;
  // z = x cross y
  M[o + 8] = (ry * uz - rz * uy) * sx;
  M[o + 9] = (rz * ux - rx * uz) * sx;
  M[o + 10] = (rx * uy - ry * ux) * sx;
  place(d, a, M, o);
}

/** A chip: turning about its own axis. */
function tumble(d, a, M, o, k) {
  const x = d[a + AX];
  const y = d[a + AY];
  const z = d[a + AZ];
  const c = Math.cos(d[a + ANGLE]);
  const s = Math.sin(d[a + ANGLE]);
  const t = 1 - c;
  const sx = d[a + SX] * k;
  const sy = d[a + SY] * k;
  const sz = d[a + SZ] * k;
  M[o] = (t * x * x + c) * sx;
  M[o + 1] = (t * x * y + s * z) * sx;
  M[o + 2] = (t * x * z - s * y) * sx;
  M[o + 4] = (t * x * y - s * z) * sy;
  M[o + 5] = (t * y * y + c) * sy;
  M[o + 6] = (t * y * z + s * x) * sy;
  M[o + 8] = (t * x * z + s * y) * sz;
  M[o + 9] = (t * y * z - s * x) * sz;
  M[o + 10] = (t * z * z + c) * sz;
  place(d, a, M, o);
}

function place(d, a, M, o) {
  M[o + 3] = M[o + 7] = M[o + 11] = 0;
  M[o + 12] = d[a + X];
  M[o + 13] = d[a + Y];
  M[o + 14] = d[a + Z];
  M[o + 15] = 1;
}
