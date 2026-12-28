// Small vector and quaternion helpers on plain arrays: [x, y, z] and [x, y, z, w].
// Every function that returns a vector takes an optional `out` to write into.

export const v3 = (x = 0, y = 0, z = 0) => [x, y, z];

export function set(out, x, y, z) {
  out[0] = x;
  out[1] = y;
  out[2] = z;
  return out;
}

export const add = (a, b, out = [0, 0, 0]) => set(out, a[0] + b[0], a[1] + b[1], a[2] + b[2]);
export const sub = (a, b, out = [0, 0, 0]) => set(out, a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const scale = (a, s, out = [0, 0, 0]) => set(out, a[0] * s, a[1] * s, a[2] * s);
/** a + b * s */
export const mad = (a, b, s, out = [0, 0, 0]) => set(out, a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s);
export const mix = (a, b, t, out = [0, 0, 0]) =>
  set(out, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t);
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b, out = [0, 0, 0]) =>
  set(out, a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]);
export const len = (a) => Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]);
export const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** Distance ignoring height. */
export const distXZ = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);

/** Unit vector along a, or `fallback` when a is almost zero. */
export function norm(a, out = [0, 0, 0], fallback = null) {
  const l = len(a);
  if (l < 1e-9) return fallback ? set(out, fallback[0], fallback[1], fallback[2]) : set(out, 0, 0, 0);
  return set(out, a[0] / l, a[1] / l, a[2] / l);
}

export function setQ(out, x, y, z, w) {
  out[0] = x;
  out[1] = y;
  out[2] = z;
  out[3] = w;
  return out;
}

export const quat = () => [0, 0, 0, 1];

/** Rotation of `angle` radians about a unit axis. */
export function qAxis(axis, angle, out = [0, 0, 0, 1]) {
  const s = Math.sin(angle / 2);
  return setQ(out, axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(angle / 2));
}
export const qX = (a, out = [0, 0, 0, 1]) => setQ(out, Math.sin(a / 2), 0, 0, Math.cos(a / 2));
export const qY = (a, out = [0, 0, 0, 1]) => setQ(out, 0, Math.sin(a / 2), 0, Math.cos(a / 2));
export const qZ = (a, out = [0, 0, 0, 1]) => setQ(out, 0, 0, Math.sin(a / 2), Math.cos(a / 2));

/** a * b: rotate by b first, then by a. */
export const qMul = (a, b, out = [0, 0, 0, 1]) =>
  setQ(
    out,
    a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
    a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
    a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
  );
export const qConj = (q, out = [0, 0, 0, 1]) => setQ(out, -q[0], -q[1], -q[2], q[3]);

export function qNorm(q, out = q) {
  const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1;
  return setQ(out, q[0] / l, q[1] / l, q[2] / l, q[3] / l);
}

/** Rotates vector v by quaternion q. */
export function qRot(q, v, out = [0, 0, 0]) {
  const [x, y, z, w] = q;
  const tx = 2 * (y * v[2] - z * v[1]);
  const ty = 2 * (z * v[0] - x * v[2]);
  const tz = 2 * (x * v[1] - y * v[0]);
  return set(out, v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx);
}

/** Rotates vector v by the inverse of quaternion q. */
export function qRotInv(q, v, out = [0, 0, 0]) {
  const x = -q[0];
  const y = -q[1];
  const z = -q[2];
  const w = q[3];
  const tx = 2 * (y * v[2] - z * v[1]);
  const ty = 2 * (z * v[0] - x * v[2]);
  const tz = 2 * (x * v[1] - y * v[0]);
  return set(out, v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx);
}

/** The shortest rotation that turns unit vector a onto unit vector b. */
export function qFromTo(a, b, out = [0, 0, 0, 1]) {
  const d = dot(a, b);
  if (d < -0.999999) {
    const axis = Math.abs(a[0]) < 0.8 ? cross([1, 0, 0], a) : cross([0, 1, 0], a);
    norm(axis, axis);
    return setQ(out, axis[0], axis[1], axis[2], 0);
  }
  const c = cross(a, b);
  return qNorm(setQ(out, c[0], c[1], c[2], 1 + d));
}

/** The rotation whose local axes x, y and z point along the three given unit vectors (right-handed). */
export function qBasis(x, y, z, out = [0, 0, 0, 1]) {
  const m00 = x[0];
  const m10 = x[1];
  const m20 = x[2];
  const m01 = y[0];
  const m11 = y[1];
  const m21 = y[2];
  const m02 = z[0];
  const m12 = z[1];
  const m22 = z[2];
  const tr = m00 + m11 + m22;
  if (tr > 0) {
    const s = 0.5 / Math.sqrt(tr + 1);
    setQ(out, (m21 - m12) * s, (m02 - m20) * s, (m10 - m01) * s, 0.25 / s);
  } else if (m00 > m11 && m00 > m22) {
    const s = 2 * Math.sqrt(Math.max(1e-12, 1 + m00 - m11 - m22));
    setQ(out, 0.25 * s, (m01 + m10) / s, (m02 + m20) / s, (m21 - m12) / s);
  } else if (m11 > m22) {
    const s = 2 * Math.sqrt(Math.max(1e-12, 1 + m11 - m00 - m22));
    setQ(out, (m01 + m10) / s, 0.25 * s, (m12 + m21) / s, (m02 - m20) / s);
  } else {
    const s = 2 * Math.sqrt(Math.max(1e-12, 1 + m22 - m00 - m11));
    setQ(out, (m02 + m20) / s, (m12 + m21) / s, 0.25 * s, (m10 - m01) / s);
  }
  return qNorm(out);
}

/** The rotation whose local y axis points along `y` and whose local z axis is as close as possible to `z`. */
export function qYZ(y, z, out = [0, 0, 0, 1]) {
  const uy = norm(y, [0, 0, 0], [0, 1, 0]);
  let x = cross(uy, z);
  if (len(x) < 1e-5) x = cross(uy, Math.abs(uy[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0]);
  norm(x, x);
  return qBasis(x, uy, cross(x, uy), out);
}

/** The rotation whose local z axis points along `z` and whose local y axis is as close as possible to `y`. */
export function qZY(z, y, out = [0, 0, 0, 1]) {
  const uz = norm(z, [0, 0, 0], [0, 0, 1]);
  let x = cross(y, uz);
  if (len(x) < 1e-5) x = cross(Math.abs(uz[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], uz);
  norm(x, x);
  return qBasis(x, cross(uz, x), uz, out);
}

/** Shortest-path blend from a to b, normalised. */
export function qMix(a, b, t, out = [0, 0, 0, 1]) {
  const s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -t : t;
  const r = 1 - t;
  return qNorm(setQ(out, a[0] * r + b[0] * s, a[1] * r + b[1] * s, a[2] * r + b[2] * s, a[3] * r + b[3] * s));
}

/** Rotation vector (axis times angle, in radians, shortest way round) of a quaternion. */
export function qLog(q, out = [0, 0, 0]) {
  const s = q[3] < 0 ? -1 : 1;
  const l = Math.hypot(q[0], q[1], q[2]);
  if (l < 1e-9) return set(out, 2 * s * q[0], 2 * s * q[1], 2 * s * q[2]);
  const k = (2 * Math.atan2(l, s * q[3]) * s) / l;
  return set(out, q[0] * k, q[1] * k, q[2] * k);
}

/** The way back from qLog: a turn as a vector along its axis, k times as long as the angle. */
export function vectorQ(v, k, out = [0, 0, 0, 1]) {
  const a = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]) * k;
  if (a < 1e-6) return setQ(out, 0, 0, 0, 1);
  const s = (Math.sin(a / 2) / a) * k;
  return setQ(out, v[0] * s, v[1] * s, v[2] * s, Math.cos(a / 2));
}

/** Yaw 0 faces +z; positive yaw turns towards +x (anticlockwise seen from above). */
export const yawDir = (yaw, out = [0, 0, 0]) => set(out, Math.sin(yaw), 0, Math.cos(yaw));
/** The direction of the right hand of someone facing `yaw`. */
export const yawRight = (yaw, out = [0, 0, 0]) => set(out, -Math.cos(yaw), 0, Math.sin(yaw));
export const yawOf = (d) => Math.atan2(d[0], d[2]);
