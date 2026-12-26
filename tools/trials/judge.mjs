// How much of the enemy one sees, and how much of the picture one's own figure takes. No browser.
const ROOT = '../..'; // from this file
const { sweep } = await import(`${ROOT}/client/camera.js`);
const { onScreen } = await import(`${ROOT}/client/input/aim.js`);
const at = (f, i, dx = 0, dy = 0, dz = 0) => [f.pos[i * 3] + dx, f.pos[i * 3 + 1] + dy, f.pos[i * 3 + 2] + dz];
const segSphere = (a, d, l, c, r) => { // does the segment pass within r of c?
  const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const t = Math.min(l, Math.max(0, v[0] * d[0] + v[1] * d[1] + v[2] * d[2]));
  return Math.hypot(v[0] - d[0] * t, v[1] - d[1] * t, v[2] - d[2] * t) < r;
};
/** Points of the enemy one wants to see, and what each of them counts. */
const points = (e, r) => [
  [at(e, 0), 3], [at(e, 0, 0, 0.14), 1], [at(e, 1, r[0] * 0.14, 0.1, r[2] * 0.14), 2], [at(e, 1, -r[0] * 0.14, 0.1, -r[2] * 0.14), 2], [at(e, 1), 2],
  [at(e, 2), 1.5], [at(e, 4), 2], [at(e, 6), 2], [at(e, 7), 1], [at(e, 9), 1], [at(e, 8), 0.7], [at(e, 10), 0.7],
];
const own = (me) => { // balls that make up our own figure as it is drawn
  const list = [[at(me, 0, 0, 0.03), 0.21], [at(me, 1, 0, 0.12), 0.2], [at(me, 1, 0, -0.06), 0.19], [at(me, 2, 0, 0.05), 0.18], [at(me, 2, 0, -0.1), 0.17]];
  for (const i of [3, 4, 5, 6]) list.push([at(me, i, 0, 0.07), 0.08], [at(me, i, 0, -0.07), 0.08]);
  for (const i of [7, 8, 9, 10]) list.push([at(me, i, 0, 0.12), 0.1], [at(me, i, 0, -0.12), 0.09]);
  return list;
};
export function judge(ground, me, e, cam, size) {
  const list = points(e, cam.right);
  const mine = cam.ghost < 0.5 ? [] : own(me);
  let [all, self, wall, off] = [0, 0, 0, 0];
  for (const [p, w] of list) {
    all += w;
    const d = [p[0] - cam.p[0], p[1] - cam.p[1], p[2] - cam.p[2]];
    const l = Math.hypot(...d);
    const u = d.map((v) => v / l);
    const s = onScreen(p, cam, size);
    if (!s || s[0] < size.w * 0.02 || s[0] > size.w * 0.98 || s[1] < size.h * 0.02 || s[1] > size.h * 0.98) { off += w; continue; }
    if (sweep(ground, cam.p, u, l, 0.02) < l - 0.35) { wall += w; continue; }
    if (mine.some(([c, r]) => segSphere(cam.p, u, l - 0.15, c, r))) self += w;
  }
  const h = onScreen(at(me, 0), cam, size);
  const big = h === null ? 0 : Math.min(9, (0.42 * h[2]) / size.h); // the head's share of the height of the picture
  const head = Math.hypot(cam.p[0] - me.pos[0], cam.p[1] - me.pos[1], cam.p[2] - me.pos[2]);
  return { seen: 1 - (self + wall + off) / all, self: self / all, wall: wall / all, off: off / all, big, head, mx: h ? h[0] / size.w : -1, my: h ? h[1] / size.h : -1 };
}
/** Somebody who stands like `like` but at x, z and turned to yaw. */
export function dummy(like, x, z, y, yaw, id) {
  const pos = new Float64Array(33);
  const [cx, cz] = [like.pos[6], like.pos[8]];
  const a = yaw - like.yaw;
  const [s, c] = [Math.sin(a), Math.cos(a)];
  for (let i = 0; i < 11; i++) {
    const [dx, dz] = [like.pos[i * 3] - cx, like.pos[i * 3 + 2] - cz];
    pos[i * 3] = x + dx * c + dz * s;
    pos[i * 3 + 1] = like.pos[i * 3 + 1] - like.feet + y;
    pos[i * 3 + 2] = z - dx * s + dz * c;
  }
  return { ...like, pos, yaw, id, vel: [0, 0, 0], alive: true, down: false, air: false, floor: 0, away: false };
}
