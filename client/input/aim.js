// From the screen to the fight. A swipe or a tap means a line or a point on an upright sheet of glass that stands in
// the enemy and faces the camera: x metres to the right of their middle, y metres above it. Thumbs are thick and
// phones are small, so a stroke that misses them is moved until it touches, but no further: which part it goes
// through stays up to the player.
import { clamp } from '../../shared/constants.js';

/** Where a body is on that sheet: half its width, its lowest and its highest point. */
const BODY = { x: 0.24, y0: -0.82, y1: 0.74 };
/** A flat stroke this close to the throat (m) goes for the throat. */
const THROAT = { y: 0.555, near: 0.1, flat: 0.45 };
const HALF = 0.52; // half the length of every cut
const LOW = -0.35; // cuts at the legs aim here at the lowest, or they would hit the floor

/** Basis of a camera that looks along `yaw`: r = right, f = forward, both level. */
export const level = (yaw) => ({ r: [-Math.cos(yaw), 0, Math.sin(yaw)], f: [Math.sin(yaw), 0, Math.cos(yaw)] });

/**
 * Where the line of sight through a point of the screen meets the sheet.
 * cam = { p, right, up, forward (unit vectors), tan (of half the vertical field of view) }, size = { w, h },
 * yaw: the way the sheet faces, middle: the enemy's middle.
 */
export function onSheet(px, py, cam, size, yaw, middle) {
  const { r, f } = level(yaw);
  const x = ((px / size.w) * 2 - 1 - (cam.shiftX || 0)) * cam.tan * (size.w / size.h);
  const y = (1 - (py / size.h) * 2 - (cam.shiftY || 0)) * cam.tan;
  const d = [0, 1, 2].map((i) => cam.forward[i] + cam.right[i] * x + cam.up[i] * y);
  const ahead = d[0] * f[0] + d[2] * f[2];
  const far = (middle[0] - cam.p[0]) * f[0] + (middle[2] - cam.p[2]) * f[2];
  const s = ahead > 0.05 ? far / ahead : far;
  const at = [0, 1, 2].map((i) => cam.p[i] + d[i] * s - middle[i]);
  return [at[0] * r[0] + at[2] * r[2], at[1]];
}

/** Where a point of the world is on the screen, or null when it is behind us: [x, y, pixels per metre there]. */
export function onScreen(p, cam, size) {
  const v = [p[0] - cam.p[0], p[1] - cam.p[1], p[2] - cam.p[2]];
  const dot = (a) => v[0] * a[0] + v[1] * a[1] + v[2] * a[2];
  const z = dot(cam.forward);
  if (z < 0.1) return null;
  const k = size.h / (2 * cam.tan * z);
  return [(1 + (cam.shiftX || 0)) * (size.w / 2) + dot(cam.right) * k, (1 - (cam.shiftY || 0)) * (size.h / 2) - dot(cam.up) * k, k];
}

/** A cut from a towards b, both [x, y] on the sheet, made to fit the body. */
export function cutLine(a, b) {
  let ux = b[0] - a[0];
  let uy = b[1] - a[1];
  const l = Math.hypot(ux, uy) || 1;
  ux /= l;
  uy /= l;
  let mx = (a[0] + b[0]) / 2;
  let my = (a[1] + b[1]) / 2;
  // How far the line passes from the middle of the body, and how far it may at the most.
  const cy = (BODY.y0 + BODY.y1) / 2;
  const nx = -uy;
  const ny = ux;
  const off = mx * nx + (my - cy) * ny;
  const most = Math.abs(nx) * BODY.x + (Math.abs(ny) * (BODY.y1 - BODY.y0)) / 2;
  const fix = clamp(off, -most, most) - off;
  mx += nx * fix;
  my += ny * fix;
  // Then slide along it to where it is nearest to the body's axis.
  const back = Math.abs(ux) > 0.35 ? mx / ux : clamp((my - 0.3) / uy, -9, 9);
  mx -= ux * back;
  my -= uy * back;
  if (Math.abs(uy) < THROAT.flat && Math.abs(my - THROAT.y) < THROAT.near) my = THROAT.y;
  if (my < LOW && Math.abs(uy) < 0.5) my = LOW;
  return { ax: mx - ux * HALF, ay: my - uy * HALF, bx: mx + ux * HALF, by: my + uy * HALF };
}

/** A point to stab or shoot: on the body if it was meant to be. */
export function stabPoint([x, y], loose = 0.5) {
  const nx = clamp(x, -BODY.x, BODY.x);
  const ny = clamp(y, BODY.y0, BODY.y1);
  return Math.hypot(x - nx, y - ny) < loose ? [nx, ny] : [x, y];
}

/** Without an enemy the strokes go through a point in front of us, not further away than this. */
export const freely = ([x, y]) => [clamp(x, -1.2, 1.2), clamp(y, -0.9, 1.2)];
