// A small rigid body solver made for ragdolls: capsules, ball joints, muscles, and contact with the
// boxes of an arena (still or moving). It follows the "soft step" scheme: several substeps per tick,
// springy constraints solved with bias, then a relaxing pass without it. No randomness anywhere.
//
// Every body has the same inertia about all axes. That is a lie about real limbs, but it keeps thin
// limbs stable under violent forces, and nobody can see the difference.

import { GRAVITY, SUBSTEPS } from './constants.js';

const LINEAR_SLOP = 0.004;
const MAX_PUSH = 4; // m/s used to push overlapping things apart
const SPIN_LIMIT = 70; // rad/s
const CONTACT_HERTZ = 30;
const JOINT_HERTZ = 60;

export class Body {
  constructor({ mass, inertia, r = 0.05, axis = [0, 1, 0], ends = [0, 0], solid = true }) {
    this.x = this.y = this.z = 0;
    this.qx = this.qy = this.qz = 0;
    this.qw = 1;
    this.vx = this.vy = this.vz = 0;
    this.wx = this.wy = this.wz = 0;
    this.mass = mass;
    this.inertia = inertia;
    this.im = 1 / mass;
    this.ii = 1 / inertia;
    this.r = r;
    // The capsule's core runs from ends[0] to ends[1] along the local axis.
    this.axis = axis;
    this.ends = ends;
    this.reach = Math.max(Math.abs(ends[0]), Math.abs(ends[1])) + r;
    this.solid = solid;
    this.anchor = null; // the body this one hangs from: tells it which side of a wall it belongs on
    this.ghost = false; // may pass through gates
    this.gravity = 1;
    this.drag = 0.05; // linear and angular velocity lost per second
    this.spinDrag = 0.4;
    this.friction = 0.6;
    this.bounce = 0.1;
    this.asleep = false;
    this.still = 0;
    this.hit = 0; // hardest contact this tick (m/s), for landing sounds and falls
    this.onGround = false;
    this.contacts = [];
    // Muscle: turns the body towards (tx, ty, tz, tw), which itself turns at (sx, sy, sz) rad/s.
    this.power = 0; // 0 = limp
    this.omega = 0;
    this.zeta = 1;
    this.torque = 0; // rad/s^2, the most the muscle can do
    this.tx = this.ty = this.tz = 0;
    this.tw = 1;
    this.sx = this.sy = this.sz = 0;
  }

  setPose(p, q) {
    this.x = p[0];
    this.y = p[1];
    this.z = p[2];
    this.qx = q[0];
    this.qy = q[1];
    this.qz = q[2];
    this.qw = q[3];
    return this;
  }

  /** World position of a local point. */
  point(v, out = [0, 0, 0]) {
    this.turn(v, out);
    out[0] += this.x;
    out[1] += this.y;
    out[2] += this.z;
    return out;
  }

  /** World direction of a local direction. */
  turn(v, out = [0, 0, 0]) {
    const { qx, qy, qz, qw } = this;
    const tx = 2 * (qy * v[2] - qz * v[1]);
    const ty = 2 * (qz * v[0] - qx * v[2]);
    const tz = 2 * (qx * v[1] - qy * v[0]);
    out[0] = v[0] + qw * tx + qy * tz - qz * ty;
    out[1] = v[1] + qw * ty + qz * tx - qx * tz;
    out[2] = v[2] + qw * tz + qx * ty - qy * tx;
    return out;
  }

  /** Velocity of the body's material at a world point. */
  velocityAt(p, out = [0, 0, 0]) {
    const rx = p[0] - this.x;
    const ry = p[1] - this.y;
    const rz = p[2] - this.z;
    out[0] = this.vx + this.wy * rz - this.wz * ry;
    out[1] = this.vy + this.wz * rx - this.wx * rz;
    out[2] = this.vz + this.wx * ry - this.wy * rx;
    return out;
  }

  /** Applies an impulse (kg m/s) at a world point. */
  push(jx, jy, jz, p = null) {
    this.vx += jx * this.im;
    this.vy += jy * this.im;
    this.vz += jz * this.im;
    if (p) {
      const rx = p[0] - this.x;
      const ry = p[1] - this.y;
      const rz = p[2] - this.z;
      this.wx += (ry * jz - rz * jy) * this.ii;
      this.wy += (rz * jx - rx * jz) * this.ii;
      this.wz += (rx * jy - ry * jx) * this.ii;
    }
    this.wake();
  }

  wake() {
    this.asleep = false;
    this.still = 0;
  }

  get speed() {
    return Math.sqrt(this.vx * this.vx + this.vy * this.vy + this.vz * this.vz);
  }
}

/** Pins local point la of body a to local point lb of body b, with limits on how far b can turn relative to a. */
export class Joint {
  constructor(a, b, la, lb, { lo = null, hi = null } = {}) {
    this.a = a;
    this.b = b;
    this.la = la;
    this.lb = lb;
    // Limits on the rotation vector of b relative to a, in a's axes. They only act when `limp` > 0.
    this.lo = lo;
    this.hi = hi;
    this.limp = 0;
    this.stiff = 26;
    this.friction = 5;
    this.jx = this.jy = this.jz = 0;
    this.ra = [0, 0, 0];
    this.rb = [0, 0, 0];
    this.k = new Float64Array(6);
  }
}

export class World {
  constructor(ground) {
    this.ground = ground;
    this.bodies = [];
    this.joints = [];
    this.contacts = [];
    this.last = [];
    this.pool = [];
    this.beforeSubstep = null; // (h, i) => {}  controllers push bodies here
    this.afterSubstep = null; // (h, i) => {}  hit detection looks at bodies here
  }

  add(body) {
    this.bodies.push(body);
    return body;
  }

  remove(body) {
    const i = this.bodies.indexOf(body);
    if (i >= 0) this.bodies.splice(i, 1);
    this.joints = this.joints.filter((j) => j.a !== body && j.b !== body);
  }

  join(joint) {
    this.joints.push(joint);
    return joint;
  }

  unjoin(joint) {
    const i = this.joints.indexOf(joint);
    if (i >= 0) this.joints.splice(i, 1);
  }

  /** Advances everything by dt. The ground must already be at the current time with its velocities set. */
  step(dt) {
    this.#findContacts(dt);
    const h = dt / SUBSTEPS;
    for (let i = 0; i < SUBSTEPS; i++) {
      if (this.beforeSubstep) this.beforeSubstep(h, i);
      this.#velocities(h);
      this.#solveJoints(h, true);
      this.#solveContacts(h, true);
      this.#positions(h);
      this.#solveJoints(h, false);
      this.#solveContacts(h, false);
      if (this.afterSubstep) this.afterSubstep(h, i);
    }
    this.#bounce();
    this.#rest(dt);
  }

  // ---------------------------------------------------------------- contacts

  #findContacts(dt) {
    // Last tick's contacts stay untouched until the new ones have copied their impulses.
    const last = this.contacts;
    this.contacts = this.last;
    this.last = last;
    const { ground } = this;
    for (const b of this.bodies) {
      b.hit = 0;
      b.onGround = false;
      if (!b.solid || b.asleep) {
        if (b.contacts.length) b.contacts = [];
        continue;
      }
      const old = b.contacts;
      const fresh = [];
      const reachOut = 0.03 + Math.min(2, b.speed * dt * 1.5);
      b.turn(b.axis, AX);
      const [e0, e1] = b.ends;
      const p0x = b.x + AX[0] * e0;
      const p0y = b.y + AX[1] * e0;
      const p0z = b.z + AX[2] * e0;
      const lx = AX[0] * (e1 - e0);
      const ly = AX[1] * (e1 - e0);
      const lz = AX[2] * (e1 - e0);
      const long = e1 - e0 > 0.001;
      const g = b.anchor;
      const span = b.reach + reachOut + (g ? Math.abs(g.x - b.x) + Math.abs(g.z - b.z) : 0);
      for (const box of ground.near(b.x, b.z, span)) {
        if (b.ghost && box.src.gate) continue;
        const far = box.r + b.reach + reachOut;
        const dx = b.x - box.c[0];
        const dy = b.y - box.c[1];
        const dz = b.z - box.c[2];
        if (dx * dx + dy * dy + dz * dz > far * far) continue;
        // Core segment in the box's own axes.
        const { ax, ay, az, h, c } = box;
        const ox = p0x - c[0];
        const oy = p0y - c[1];
        const oz = p0z - c[2];
        const sx = ox * ax[0] + oy * ax[1] + oz * ax[2];
        const sy = ox * ay[0] + oy * ay[1] + oz * ay[2];
        const sz = ox * az[0] + oy * az[1] + oz * az[2];
        const mx = lx * ax[0] + ly * ax[1] + lz * ax[2];
        const my = lx * ay[0] + ly * ay[1] + lz * ay[2];
        const mz = lx * az[0] + ly * az[1] + lz * az[2];
        if (g) {
          const gx = g.x - c[0];
          const gy = g.y - c[1];
          const gz = g.z - c[2];
          HOME[0] = gx * ax[0] + gy * ax[1] + gz * ax[2];
          HOME[1] = gx * ay[0] + gy * ay[1] + gz * ay[2];
          HOME[2] = gx * az[0] + gy * az[1] + gz * az[2];
        }
        this.#sphere(b, box, 0, sx, sy, sz, reachOut, old, fresh);
        if (!long) continue;
        this.#sphere(b, box, 1, sx + mx, sy + my, sz + mz, reachOut, old, fresh);
        // The nearest point in between: distance to a box is convex along a line, so a ternary search finds it.
        let t0 = 0;
        let t1 = 1;
        for (let i = 0; i < 9; i++) {
          const a = t0 + (t1 - t0) / 3;
          const d = t1 - (t1 - t0) / 3;
          if (boxDistance(h, sx + mx * a, sy + my * a, sz + mz * a) < boxDistance(h, sx + mx * d, sy + my * d, sz + mz * d)) t1 = d;
          else t0 = a;
        }
        const t = (t0 + t1) / 2;
        if (t > 0.12 && t < 0.88) this.#sphere(b, box, 2, sx + mx * t, sy + my * t, sz + mz * t, reachOut, old, fresh);
      }
      b.contacts = fresh;
    }
    for (const c of last) this.pool.push(c);
    last.length = 0;
  }

  // One round point of a body (given in the box's axes) against one box.
  #sphere(b, box, slot, x, y, z, margin, old, fresh) {
    const { ax, ay, az, h } = box;
    const cx = x < -h[0] ? -h[0] : x > h[0] ? h[0] : x;
    const cy = y < -h[1] ? -h[1] : y > h[1] ? h[1] : y;
    const cz = z < -h[2] ? -h[2] : z > h[2] ? h[2] : z;
    let nx = x - cx;
    let ny = y - cy;
    let nz = z - cz;
    let d = Math.sqrt(nx * nx + ny * ny + nz * nz);
    const back = b.anchor ? wayBack(h, HOME, x, y, z, d <= 1e-7) : 0;
    if (d - b.r > margin && !back) return;
    if (back) {
      const i = Math.abs(back) - 1;
      const s = Math.sign(back);
      nx = i === 0 ? s : 0;
      ny = i === 1 ? s : 0;
      nz = i === 2 ? s : 0;
      d = s * (i === 0 ? x : i === 1 ? y : z) - h[i];
    } else if (d > 1e-7) {
      nx /= d;
      ny /= d;
      nz /= d;
    } else {
      // The core is inside the box: leave by the nearest face, preferring the top.
      const px = h[0] - Math.abs(x);
      const py = h[1] - Math.abs(y);
      const pz = h[2] - Math.abs(z);
      nx = ny = nz = 0;
      if (y > 0 && py * 0.6 <= px && py * 0.6 <= pz) {
        ny = 1;
        d = -py;
      } else if (px <= py && px <= pz) {
        nx = x < 0 ? -1 : 1;
        d = -px;
      } else if (pz <= py) {
        nz = z < 0 ? -1 : 1;
        d = -pz;
      } else {
        ny = y < 0 ? -1 : 1;
        d = -py;
      }
    }
    const c = this.pool.pop() || {};
    c.b = b;
    c.box = box;
    c.slot = slot;
    c.nx = nx * ax[0] + ny * ay[0] + nz * az[0];
    c.ny = nx * ax[1] + ny * ay[1] + nz * az[1];
    c.nz = nx * ax[2] + ny * ay[2] + nz * az[2];
    // Contact point on the body's skin, relative to its centre, at the start of the tick.
    const wx = box.c[0] + x * ax[0] + y * ay[0] + z * az[0];
    const wy = box.c[1] + x * ax[1] + y * ay[1] + z * az[1];
    const wz = box.c[2] + x * ax[2] + y * ay[2] + z * az[2];
    c.rx = wx - c.nx * b.r - b.x;
    c.ry = wy - c.ny * b.r - b.y;
    c.rz = wz - c.nz * b.r - b.z;
    c.sep = d - b.r;
    // Movement of the surface under the contact.
    P0[0] = b.x + c.rx;
    P0[1] = b.y + c.ry;
    P0[2] = b.z + c.rz;
    this.ground.velocity(box, P0, V0);
    c.ux = V0[0];
    c.uy = V0[1];
    c.uz = V0[2];
    c.moving = box.m !== null && Math.abs(c.ux) + Math.abs(c.uy) + Math.abs(c.uz) > 1e-4;
    // How far the skin has moved along the normal since the tick began.
    c.move = 0;
    c.jn = 0;
    c.tx = c.ty = c.tz = 0;
    for (const o of old) {
      if (o.box === box && o.slot === slot && o.b === b) {
        c.jn = o.jn;
        c.tx = o.tx;
        c.ty = o.ty;
        c.tz = o.tz;
        break;
      }
    }
    const kx = c.ry * c.nz - c.rz * c.ny;
    const ky = c.rz * c.nx - c.rx * c.nz;
    const kz = c.rx * c.ny - c.ry * c.nx;
    c.mn = 1 / (b.im + b.ii * (kx * kx + ky * ky + kz * kz));
    c.mt = 1 / (b.im + b.ii * (c.rx * c.rx + c.ry * c.ry + c.rz * c.rz));
    // Speed of approach, for the bounce at the end of the tick.
    c.vn = (b.vx + b.wy * c.rz - b.wz * c.ry - c.ux) * c.nx + (b.vy + b.wz * c.rx - b.wx * c.rz - c.uy) * c.ny + (b.vz + b.wx * c.ry - b.wy * c.rx - c.uz) * c.nz;
    c.top = 0;
    fresh.push(c);
    this.contacts.push(c);
  }

  // ---------------------------------------------------------------- integration

  #velocities(h) {
    for (const b of this.bodies) {
      if (b.asleep) continue;
      b.vy -= GRAVITY * b.gravity * h;
      const k = 1 / (1 + b.drag * h);
      b.vx *= k;
      b.vy *= k;
      b.vz *= k;
      const s = 1 / (1 + b.spinDrag * h);
      b.wx *= s;
      b.wy *= s;
      b.wz *= s;
      if (b.power > 0) muscle(b, h);
    }
    for (const j of this.joints) {
      if (j.a.asleep && j.b.asleep) continue;
      if (j.limp > 0) limits(j, h);
      // Warm start: last substep's impulse is a good guess for this one.
      const { a, b, ra, rb } = j;
      a.turn(j.la, ra);
      b.turn(j.lb, rb);
      applyPair(a, b, ra, rb, j.jx, j.jy, j.jz);
      jointMass(j);
    }
    for (const c of this.contacts) {
      const b = c.b;
      applyAt(b, c, c.nx * c.jn + c.tx, c.ny * c.jn + c.ty, c.nz * c.jn + c.tz);
    }
  }

  #positions(h) {
    for (const b of this.bodies) {
      if (b.asleep) continue;
      const w2 = b.wx * b.wx + b.wy * b.wy + b.wz * b.wz;
      if (w2 > SPIN_LIMIT * SPIN_LIMIT) {
        const k = SPIN_LIMIT / Math.sqrt(w2);
        b.wx *= k;
        b.wy *= k;
        b.wz *= k;
      }
      b.x += b.vx * h;
      b.y += b.vy * h;
      b.z += b.vz * h;
      turnBy(b, b.wx * h, b.wy * h, b.wz * h);
    }
    for (const c of this.contacts) {
      const b = c.b;
      const vx = b.vx + b.wy * c.rz - b.wz * c.ry - c.ux;
      const vy = b.vy + b.wz * c.rx - b.wx * c.rz - c.uy;
      const vz = b.vz + b.wx * c.ry - b.wy * c.rx - c.uz;
      c.move += (vx * c.nx + vy * c.ny + vz * c.nz) * h;
    }
  }

  // ---------------------------------------------------------------- constraints

  #solveJoints(h, bias) {
    const s = soft(JOINT_HERTZ, 2, h);
    for (const j of this.joints) {
      const { a, b, ra, rb, k } = j;
      if (a.asleep && b.asleep) continue;
      let cx = b.vx + b.wy * rb[2] - b.wz * rb[1] - a.vx - a.wy * ra[2] + a.wz * ra[1];
      let cy = b.vy + b.wz * rb[0] - b.wx * rb[2] - a.vy - a.wz * ra[0] + a.wx * ra[2];
      let cz = b.vz + b.wx * rb[1] - b.wy * rb[0] - a.vz - a.wx * ra[1] + a.wy * ra[0];
      let m = 1;
      let g = 0;
      if (bias) {
        cx += (b.x + rb[0] - a.x - ra[0]) * s.bias;
        cy += (b.y + rb[1] - a.y - ra[1]) * s.bias;
        cz += (b.z + rb[2] - a.z - ra[2]) * s.bias;
        m = s.mass;
        g = s.impulse;
      }
      const px = -m * (k[0] * cx + k[1] * cy + k[2] * cz) - g * j.jx;
      const py = -m * (k[1] * cx + k[3] * cy + k[4] * cz) - g * j.jy;
      const pz = -m * (k[2] * cx + k[4] * cy + k[5] * cz) - g * j.jz;
      j.jx += px;
      j.jy += py;
      j.jz += pz;
      applyPair(a, b, ra, rb, px, py, pz);
    }
  }

  #solveContacts(h, bias) {
    const s = soft(CONTACT_HERTZ, 10, h);
    for (const c of this.contacts) {
      const b = c.b;
      let vx = b.vx + b.wy * c.rz - b.wz * c.ry - c.ux;
      let vy = b.vy + b.wz * c.rx - b.wx * c.rz - c.uy;
      let vz = b.vz + b.wx * c.ry - b.wy * c.rx - c.uz;
      const vn = vx * c.nx + vy * c.ny + vz * c.nz;
      const sep = c.sep + c.move;
      let push = 0;
      let m = 1;
      let g = 0;
      if (sep > 0) push = sep / h; // not touching yet: only stop it from passing through
      else if (bias) {
        push = Math.max(s.bias * (sep + LINEAR_SLOP), -MAX_PUSH);
        if (sep > -LINEAR_SLOP) push = 0;
        m = s.mass;
        g = s.impulse;
      }
      const was = c.jn;
      c.jn = Math.max(0, was - c.mn * m * (vn + push) - g * was);
      const dn = c.jn - was;
      if (dn) applyAt(b, c, c.nx * dn, c.ny * dn, c.nz * dn);
      if (c.jn > c.top) c.top = c.jn;

      vx = b.vx + b.wy * c.rz - b.wz * c.ry - c.ux;
      vy = b.vy + b.wz * c.rx - b.wx * c.rz - c.uy;
      vz = b.vz + b.wx * c.ry - b.wy * c.rx - c.uz;
      const n2 = vx * c.nx + vy * c.ny + vz * c.nz;
      let tx = c.tx - (vx - c.nx * n2) * c.mt;
      let ty = c.ty - (vy - c.ny * n2) * c.mt;
      let tz = c.tz - (vz - c.nz * n2) * c.mt;
      const l = Math.sqrt(tx * tx + ty * ty + tz * tz);
      const most = b.friction * c.jn;
      if (l > most) {
        const k = l > 0 ? most / l : 0;
        tx *= k;
        ty *= k;
        tz *= k;
      }
      applyAt(b, c, tx - c.tx, ty - c.ty, tz - c.tz);
      c.tx = tx;
      c.ty = ty;
      c.tz = tz;
    }
  }

  #bounce() {
    for (const c of this.contacts) {
      if (c.top <= 0) continue;
      const b = c.b;
      if (-c.vn > b.hit) b.hit = -c.vn;
      if (c.ny > 0.6) b.onGround = true;
      if (c.vn > -1.2 || b.bounce <= 0) continue;
      const vx = b.vx + b.wy * c.rz - b.wz * c.ry - c.ux;
      const vy = b.vy + b.wz * c.rx - b.wx * c.rz - c.uy;
      const vz = b.vz + b.wx * c.ry - b.wy * c.rx - c.uz;
      const vn = vx * c.nx + vy * c.ny + vz * c.nz;
      const j = Math.max(0, -c.mn * (vn + b.bounce * c.vn));
      applyAt(b, c, c.nx * j, c.ny * j, c.nz * j);
    }
  }

  // Counts how long each body has been still. Its owner decides when to put it to sleep.
  #rest(dt) {
    for (const b of this.bodies) {
      if (b.asleep) continue;
      const v2 = b.vx * b.vx + b.vy * b.vy + b.vz * b.vz;
      const w2 = b.wx * b.wx + b.wy * b.wy + b.wz * b.wz;
      let quiet = b.power === 0 && v2 < 0.02 && w2 < 0.3;
      if (quiet) for (const c of b.contacts) if (c.moving) quiet = false;
      b.still = quiet ? b.still + dt : 0;
    }
  }
}

/**
 * A limb that has been driven deep into a box, or right through it, has to come back out on the side
 * where the rest of the body is. g is where that is and (x, y, z) the limb, both in the box's axes.
 * Returns the face to leave by as +-1 (x), +-2 (y) or +-3 (z), or 0 if the nearest face will do.
 */
function wayBack(h, g, x, y, z, inside) {
  let t0 = 0;
  let t1 = 1;
  let from = -1;
  let to = -1;
  for (let i = 0; i < 3; i++) {
    const p = g[i];
    const v = (i === 0 ? x : i === 1 ? y : z) - p;
    if (Math.abs(v) < 1e-9) {
      if (Math.abs(p) > h[i]) return 0;
      continue;
    }
    const s = Math.sign(v);
    const near = (-s * h[i] - p) / v;
    const far = (s * h[i] - p) / v;
    if (near > t0) {
      t0 = near;
      from = i;
    }
    if (far < t1) {
      t1 = far;
      to = i;
    }
  }
  if (from < 0 || t0 >= t1) return 0;
  const face = (from + 1) * Math.sign(g[from]);
  if (!inside) return to === from ? face : 0; // merely hanging over a corner
  const px = h[0] - Math.abs(x);
  const py = h[1] - Math.abs(y);
  const pz = h[2] - Math.abs(z);
  const least = Math.min(px, py, pz);
  if (least > 0.1) return face;
  const nearest = least === px ? Math.sign(x) : least === py ? 2 * Math.sign(y) : 3 * Math.sign(z);
  return nearest === -face ? face : 0;
}

const HOME = [0, 0, 0];
const AX = [0, 0, 0];
const P0 = [0, 0, 0];
const V0 = [0, 0, 0];
const SOFT = { bias: 0, mass: 0, impulse: 0 };

/** Turns a spring (frequency, damping ratio) into the three numbers a constraint needs. */
function soft(hertz, zeta, h) {
  const omega = 2 * Math.PI * hertz;
  const a1 = 2 * zeta + h * omega;
  const a2 = h * omega * a1;
  const a3 = 1 / (1 + a2);
  SOFT.bias = omega / a1;
  SOFT.mass = a2 * a3;
  SOFT.impulse = a3;
  return SOFT;
}

function boxDistance(h, x, y, z) {
  const dx = Math.max(0, Math.abs(x) - h[0]);
  const dy = Math.max(0, Math.abs(y) - h[1]);
  const dz = Math.max(0, Math.abs(z) - h[2]);
  const out = dx * dx + dy * dy + dz * dz;
  // Inside, prefer the deepest point so that the search still has something to follow.
  return out > 0 ? out : Math.max(Math.abs(x) - h[0], Math.abs(y) - h[1], Math.abs(z) - h[2]);
}

function applyAt(b, c, jx, jy, jz) {
  b.vx += jx * b.im;
  b.vy += jy * b.im;
  b.vz += jz * b.im;
  b.wx += (c.ry * jz - c.rz * jy) * b.ii;
  b.wy += (c.rz * jx - c.rx * jz) * b.ii;
  b.wz += (c.rx * jy - c.ry * jx) * b.ii;
}

function applyPair(a, b, ra, rb, jx, jy, jz) {
  a.vx -= jx * a.im;
  a.vy -= jy * a.im;
  a.vz -= jz * a.im;
  a.wx -= (ra[1] * jz - ra[2] * jy) * a.ii;
  a.wy -= (ra[2] * jx - ra[0] * jz) * a.ii;
  a.wz -= (ra[0] * jy - ra[1] * jx) * a.ii;
  b.vx += jx * b.im;
  b.vy += jy * b.im;
  b.vz += jz * b.im;
  b.wx += (rb[1] * jz - rb[2] * jy) * b.ii;
  b.wy += (rb[2] * jx - rb[0] * jz) * b.ii;
  b.wz += (rb[0] * jy - rb[1] * jx) * b.ii;
}

/** Inverse of the joint's 3x3 effective mass, stored as its six different numbers. */
function jointMass(j) {
  const { a, b, ra, rb, k } = j;
  const m = a.im + b.im;
  const ia = a.ii;
  const ib = b.ii;
  const xx = m + ia * (ra[1] * ra[1] + ra[2] * ra[2]) + ib * (rb[1] * rb[1] + rb[2] * rb[2]);
  const yy = m + ia * (ra[0] * ra[0] + ra[2] * ra[2]) + ib * (rb[0] * rb[0] + rb[2] * rb[2]);
  const zz = m + ia * (ra[0] * ra[0] + ra[1] * ra[1]) + ib * (rb[0] * rb[0] + rb[1] * rb[1]);
  const xy = -ia * ra[0] * ra[1] - ib * rb[0] * rb[1];
  const xz = -ia * ra[0] * ra[2] - ib * rb[0] * rb[2];
  const yz = -ia * ra[1] * ra[2] - ib * rb[1] * rb[2];
  const c0 = yy * zz - yz * yz;
  const c1 = xz * yz - xy * zz;
  const c2 = xy * yz - xz * yy;
  const d = 1 / (xx * c0 + xy * c1 + xz * c2);
  k[0] = c0 * d;
  k[1] = c1 * d;
  k[2] = c2 * d;
  k[3] = (xx * zz - xz * xz) * d;
  k[4] = (xy * xz - xx * yz) * d;
  k[5] = (xx * yy - xy * xy) * d;
}

/** Rotates a body by a small rotation vector. */
function turnBy(b, rx, ry, rz) {
  const l2 = rx * rx + ry * ry + rz * rz;
  if (l2 < 1e-16) return;
  const l = Math.sqrt(l2);
  const s = Math.sin(l / 2) / l;
  const c = Math.cos(l / 2);
  const x = rx * s;
  const y = ry * s;
  const z = rz * s;
  const { qx, qy, qz, qw } = b;
  const nx = c * qx + x * qw + y * qz - z * qy;
  const ny = c * qy - x * qz + y * qw + z * qx;
  const nz = c * qz + x * qy - y * qx + z * qw;
  const nw = c * qw - x * qx - y * qy - z * qz;
  const k = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz + nw * nw);
  b.qx = nx * k;
  b.qy = ny * k;
  b.qz = nz * k;
  b.qw = nw * k;
}

// A muscle is a damped spring on the body's rotation, solved implicitly so it can be as stiff as we
// like, and capped so that a hard enough blow still wins.
function muscle(b, h) {
  // Move the target along first, so the limb is where it should be at the end of the substep.
  const l = Math.sqrt(b.sx * b.sx + b.sy * b.sy + b.sz * b.sz) * h;
  if (l > 1e-8) {
    const s = (Math.sin(l / 2) / l) * h;
    const c = Math.cos(l / 2);
    const x = b.sx * s;
    const y = b.sy * s;
    const z = b.sz * s;
    const { tx, ty, tz, tw } = b;
    b.tx = c * tx + x * tw + y * tz - z * ty;
    b.ty = c * ty - x * tz + y * tw + z * tx;
    b.tz = c * tz + x * ty - y * tx + z * tw;
    b.tw = c * tw - x * tx - y * ty - z * tz;
  }
  // Rotation still to go, as a vector: log(target * inverse(current)).
  const ex = -b.tw * b.qx + b.tx * b.qw - b.ty * b.qz + b.tz * b.qy;
  const ey = -b.tw * b.qy + b.tx * b.qz + b.ty * b.qw - b.tz * b.qx;
  const ez = -b.tw * b.qz - b.tx * b.qy + b.ty * b.qx + b.tz * b.qw;
  let ew = b.tw * b.qw + b.tx * b.qx + b.ty * b.qy + b.tz * b.qz;
  const sign = ew < 0 ? -1 : 1;
  ew *= sign;
  const n = Math.sqrt(ex * ex + ey * ey + ez * ez);
  const k = (n < 1e-6 ? 2 : (2 * Math.atan2(n, ew)) / n) * sign;
  const w = b.omega;
  const damp = 2 * b.zeta * w;
  const den = 1 / (1 + h * damp + h * h * w * w);
  let ax = (b.wx + h * (w * w * ex * k + damp * b.sx)) * den - b.wx;
  let ay = (b.wy + h * (w * w * ey * k + damp * b.sy)) * den - b.wy;
  let az = (b.wz + h * (w * w * ez * k + damp * b.sz)) * den - b.wz;
  const most = b.torque * b.power * h;
  const a = Math.sqrt(ax * ax + ay * ay + az * az);
  if (a > most) {
    ax *= most / a;
    ay *= most / a;
    az *= most / a;
  }
  b.wx += ax;
  b.wy += ay;
  b.wz += az;
}

// Keeps a limp joint inside its natural range and stops it from flapping for ever.
function limits(j, h) {
  const { a, b, lo, hi } = j;
  // Rotation of b relative to a, in a's axes.
  const x = a.qw * b.qx - a.qx * b.qw - a.qy * b.qz + a.qz * b.qy;
  const y = a.qw * b.qy + a.qx * b.qz - a.qy * b.qw - a.qz * b.qx;
  const z = a.qw * b.qz - a.qx * b.qy + a.qy * b.qx - a.qz * b.qw;
  const w = a.qw * b.qw + a.qx * b.qx + a.qy * b.qy + a.qz * b.qz;
  const sign = w < 0 ? -1 : 1;
  const n = Math.sqrt(x * x + y * y + z * z);
  const k = (n < 1e-6 ? 2 : (2 * Math.atan2(n, w * sign)) / n) * sign;
  EL[0] = x * k;
  EL[1] = y * k;
  EL[2] = z * k;
  let over = false;
  for (let i = 0; i < 3; i++) {
    const v = EL[i];
    const t = v < lo[i] ? lo[i] : v > hi[i] ? hi[i] : v;
    EL[i] = t - v;
    if (t !== v) over = true;
  }
  const inv = 1 / (a.ii + b.ii);
  let dx = b.wx - a.wx;
  let dy = b.wy - a.wy;
  let dz = b.wz - a.wz;
  // Joint friction.
  const f = 1 - 1 / (1 + j.friction * j.limp * h);
  let ix = -dx * f;
  let iy = -dy * f;
  let iz = -dz * f;
  if (over) {
    a.turn(EL, EW);
    const l = Math.sqrt(EW[0] * EW[0] + EW[1] * EW[1] + EW[2] * EW[2]);
    // Only the part of the motion along the correction matters.
    const ux = EW[0] / l;
    const uy = EW[1] / l;
    const uz = EW[2] / l;
    const along = dx * ux + dy * uy + dz * uz;
    const s = j.stiff;
    const den = 1 / (1 + 2 * h * s + h * h * s * s);
    const want = (along + h * s * s * l) * den - along;
    if (want > 0) {
      ix += ux * want;
      iy += uy * want;
      iz += uz * want;
    }
  }
  dx = ix * inv;
  dy = iy * inv;
  dz = iz * inv;
  a.wx -= dx * a.ii;
  a.wy -= dy * a.ii;
  a.wz -= dz * a.ii;
  b.wx += dx * b.ii;
  b.wy += dy * b.ii;
  b.wz += dz * b.ii;
}
const EL = [0, 0, 0];
const EW = [0, 0, 0];

/**
 * Nearest points of two line segments p1-q1 and p2-q2. Writes to `out`: {d, s, t, x, y, z}: the
 * distance, how far along each segment (0..1), and the nearest point on the second one.
 */
export function segments(p1, q1, p2, q2, out) {
  const d1x = q1[0] - p1[0];
  const d1y = q1[1] - p1[1];
  const d1z = q1[2] - p1[2];
  const d2x = q2[0] - p2[0];
  const d2y = q2[1] - p2[1];
  const d2z = q2[2] - p2[2];
  const rx = p1[0] - p2[0];
  const ry = p1[1] - p2[1];
  const rz = p1[2] - p2[2];
  const a = d1x * d1x + d1y * d1y + d1z * d1z;
  const e = d2x * d2x + d2y * d2y + d2z * d2z;
  const f = d2x * rx + d2y * ry + d2z * rz;
  let s = 0;
  let t = 0;
  if (a < 1e-12 && e < 1e-12) {
    s = t = 0;
  } else if (a < 1e-12) {
    t = clamp01(f / e);
  } else {
    const c = d1x * rx + d1y * ry + d1z * rz;
    if (e < 1e-12) s = clamp01(-c / a);
    else {
      const b = d1x * d2x + d1y * d2y + d1z * d2z;
      const den = a * e - b * b;
      s = den > 1e-12 ? clamp01((b * f - c * e) / den) : 0;
      t = (b * s + f) / e;
      if (t < 0) {
        t = 0;
        s = clamp01(-c / a);
      } else if (t > 1) {
        t = 1;
        s = clamp01((b - c) / a);
      }
    }
  }
  const x = p2[0] + d2x * t;
  const y = p2[1] + d2y * t;
  const z = p2[2] + d2z * t;
  const ex = p1[0] + d1x * s - x;
  const ey = p1[1] + d1y * s - y;
  const ez = p1[2] + d1z * s - z;
  out.d = Math.sqrt(ex * ex + ey * ey + ez * ez);
  out.s = s;
  out.t = t;
  out.x = x;
  out.y = y;
  out.z = z;
  return out;
}
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
