// Clothes are bought one by one and worn in any mixture. Whatever goes over must stay over: here every jacket is laid over
// every pair of trousers, in the three sizes people are drawn in, and it is measured how far the trousers stick out above the hem.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PIECES, SLOTS } from '../shared/wear.js';

const REACH = 2.2; // metres that 32767 stands for, see tools/people/save.mjs
const WIDE = 0.3; // metres from the middle: further out there are only sleeves

/** Places and triangles of a piece, one list per size, sorted by when they are worn (hood=up, gown=whole ...). */
function read(key) {
  const file = readFileSync(new URL(`../client/assets/wear/${key}.glb`, import.meta.url));
  const long = file.readUInt32LE(12);
  const j = JSON.parse(file.subarray(20, 20 + long).toString());
  const bin = file.subarray(28 + long);
  const at = (i) => { const a = j.accessors[i]; const v = j.bufferViews[a.bufferView]; return { n: a.count, from: (v.byteOffset || 0) + (a.byteOffset || 0), step: v.byteStride || Math.floor(v.byteLength / a.count) }; };
  const p = at(j.meshes[0].primitives[0].attributes.POSITION);
  const place = Array.from({ length: p.n }, (_, i) => [0, 1, 2].map((k) => (bin.readInt16LE(p.from + i * p.step + k * 2) / 32767) * REACH));
  const sizes = [0, 1, 2].map((size) => {
    const x = at(j.meshes[size].primitives[0].indices);
    const worn = {};
    let done = 0;
    for (const [when, , , ...bones] of j.asset.extras.parts) for (let b = 0; b < bones.length; b += 5) {
      const list = (worn[when] ??= []);
      for (let i = 0; i < bones[b + 1 + size]; i += 3) list.push([0, 1, 2].map((k) => place[bin.readUInt16LE(x.from + (done + i + k) * 2)]));
      done += bones[b + 1 + size];
    }
    assert.equal(done, x.n, `${key}: all triangles read`);
    return worn;
  });
  return sizes;
}

const pick = (worn, state) => Object.entries(worn).flatMap(([when, list]) => (when.split(' ').every((c) => { const [k, v] = c.split('='); return !c || v.split(',').includes(state[k]); }) ? list : []));
const heights = (t) => [Math.min(t[0][1], t[1][1], t[2][1]), Math.max(t[0][1], t[1][1], t[2][1])];

/** How far out a jacket is at height y, seen from the middle of the body in direction (dx, dz); -1 where it is open. */
function outline(list) {
  const near = list.filter((t) => t.every((c) => Math.abs(c[0]) < WIDE)).map((t) => [t, ...heights(t)]);
  return (y, dx, dz) => {
    let far = -1;
    for (const [t, low, high] of near) {
      if (y < low || y > high) continue;
      const cut = [];
      for (let i = 0; i < 3; i++) {
        const [a, b] = [t[i], t[(i + 1) % 3]];
        if ((a[1] <= y) !== (b[1] <= y)) { const k = (y - a[1]) / (b[1] - a[1]); cut.push(a[0] + (b[0] - a[0]) * k, a[2] + (b[2] - a[2]) * k); }
      }
      if (cut.length < 4) continue;
      const [ax, az] = cut;
      const [ex, ez] = [cut[2] - ax, cut[3] - az];
      const det = ex * dz - dx * ez;
      if (Math.abs(det) < 1e-12) continue;
      const u = (dx * az - dz * ax) / det;
      if (u >= 0 && u <= 1) far = Math.max(far, (ex * az - ax * ez) / det);
    }
    return far;
  };
}

const SPOTS = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [0.5, 0.5, 0], [0, 0.5, 0.5], [0.5, 0, 0.5], [0.34, 0.33, 0.33], [0.6, 0.2, 0.2], [0.2, 0.6, 0.2], [0.2, 0.2, 0.6]];

test('no trousers come through a jacket, in none of the three sizes', () => {
  const [tops, legs] = ['top', 'legs'].map((slot) => PIECES.filter((p) => SLOTS[p.slot] === slot && !p.key.endsWith('Up')).map((p) => ({ p, sizes: read(p.key) })));
  const bad = [];
  for (const top of tops) for (const size of [0, 1, 2]) {
    if (top.p.needs >= 0) continue; // half a gown is worn with its other half only
    const state = { hood: 'down', gown: 'half' };
    const over = pick(top.sizes[size], state);
    const out = outline(over);
    const hem = Math.min(...over.flat().filter((c) => Math.abs(c[0]) < WIDE).map((c) => c[1]));
    for (const leg of legs) {
      let most = 0;
      for (const t of pick(leg.sizes[size], state)) {
        if (heights(t)[1] < hem) continue;
        for (const s of SPOTS) {
          const [x, y, z] = [0, 1, 2].map((k) => t[0][k] * s[0] + t[1][k] * s[1] + t[2][k] * s[2]);
          const r = Math.hypot(x, z);
          if (y < hem + 0.012 || y > 1.2 || r < 0.02) continue;
          const far = out(y, x / r, z / r);
          if (far >= 0) most = Math.max(most, r - far);
        }
      }
      // Big pockets show under a long shirt, and a gown is wider than the long coat over it: a little of that is all right.
      const free = leg.p.key === 'cargos' || leg.p.cut === 'gown' || leg.p.cut === 'skirt' || /Skirt$|macawiis/.test(leg.p.key) ? 0.04 : 0.013;
      if (most > free) bad.push(`${top.p.key} over ${leg.p.key}, size ${size}: ${Math.round(most * 1000)} mm`);
    }
  }
  assert.deepEqual(bad, []);
});
