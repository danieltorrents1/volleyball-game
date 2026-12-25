// Camlock, the row of houses behind the railway: from the market and the wharf one sees their top floors over the viaduct, and
// from under the bridge the two that stand at the road.
import { shade } from '../kit.js';
import { pipe, sash } from './town-high-house.js';

const HALF_PI = Math.PI / 2;
const [FACE, TOP, FROM] = [-36.4, 12.1, 7.3]; // front of the row, height of its walls, what the viaduct hides
const TONES = [['stock', '#8f7350'], ['stock', '#c9b89a'], ['red', '#8a4a38'], ['stock', '#7a94a0'], ['stock', '#8f7350'], ['stock', '#c78f86'], ['red', '#7c4234'], ['stock', '#9aa37a']];
const LIGHTS = ['w-lamp', 'w-dark', 'w-plant', 'w-blind', 'w-dark', 'w-pink', 'w-nan', 'w-dark', 'w-telly', 'w-lamp', 'w-cat'];

/** s: -1 west of the road, 1 east of it; those houses whose middle is between from and to. */
export function north(f, s, from, to, detail) {
  const n = 7;
  const w = 46 / n;
  const x0 = s < 0 ? -52 : 6;
  for (let i = 0; i < n; i++) {
    const m = x0 + (i + 0.5) * w;
    if (m < from || m > to) continue;
    const [stuff, tint] = TONES[(i * 3 + (s > 0 ? 2 : 0)) % TONES.length];
    const high = TOP + [0, 0.5, -0.2, 0.3, 0.1, 0.7, 0][i];
    f.group([x0 + i * w, FROM, FACE], null, () => {
      const y = 9.7 - FROM;
      const mids = [w * 0.26, w * 0.74];
      const far = f.least > 0.15; // then a window is a picture on the wall
      f.tiled(stuff, w, high - FROM, { tint, cell: 3, holes: far ? [] : mids.map((x) => [x - 0.5, x + 0.5, y, y + 1.5]) });
      mids.forEach((x, k) => {
        const name = LIGHTS[(i * 5 + k * 3 + (s > 0 ? 4 : 0)) % LIGHTS.length];
        f.picture(name, { p: [x, y + 0.75, far ? 0.03 : -0.1], w: 1.02, h: 1.52, glow: name === 'w-dark' ? 0.3 : 0.62 });
        if (far) return void f.card(1.24, 0.2, '#a49c8c', { p: [x, y + 1.6, 0.02], mat: 'plaster' });
        f.box(1.3, 0.12, 0.2, '#a49c8c', { p: [x, y - 0.06, 0.04], bevel: 0, mat: 'plaster' });
        f.box(1.24, 0.2, 0.08, '#a49c8c', { p: [x, y + 1.6, 0.02], bevel: 0, mat: 'plaster' });
      });
      const top = high - FROM;
      f.box(w, 0.2, 0.3, '#8f8a80', { p: [w / 2, top + 0.02, 0.02], bevel: 0, mat: 'concrete' });
      // Between two houses a wall that runs up over the roof, with a chimney for every room that had a fire once.
      f.box(0.34, 1.7, 2.6, '#6d4a38', { p: [0.02, top + 0.5, -1.7], bevel: 0, mat: 'brick', to: '#4a3028' });
      if (detail) for (let k = 0; k < 4; k++) f.cyl(0.1, 0.12, 0.4, '#a8593c', { p: [0.02, top + 1.55, -0.75 - k * 0.62], seg: 5, mat: 'brick' });
      if (detail > 1 && i % 2) { f.box(0.03, 1.3, 0.03, '#26282a', { p: [w * 0.5, top + 0.6, -0.3], bevel: 0 }); for (let k = 0; k < 4; k++) f.box(0.66 - k * 0.1, 0.02, 0.02, '#26282a', { p: [w * 0.5, top + 1.2 - k * 0.16, -0.3], r: [0, 0.5, 0], bevel: 0 }); }
      f.card(w, 5.4, '#33343a', { p: [w / 2, top - 0.3, -2.8], r: [-HALF_PI, 0, 0], mat: 'asphalt' });
    });
  }
  if (Math.min(Math.abs(from), Math.abs(to)) < 7) end(f, s, detail);
}

/** The side at the road: a door, a shutter, three floors of other people's evenings. */
function end(f, s, detail) {
  const W = 5.6;
  const [stuff, tint] = s < 0 ? ['stock', '#8f7350'] : ['red', '#8a4a38'];
  f.group([s * 6, 0, s < 0 ? FACE : -42], [0, s < 0 ? HALF_PI : -HALF_PI, 0], () => {
    const at = [[1.5, 3.92], [4.1, 3.92], [1.5, 6.82], [4.1, 6.82], [1.5, 9.72], [4.1, 9.72]];
    f.tiled(stuff, W, TOP, { tint, cell: 1.9, holes: f.least > 0.15 ? [] : at.map(([x, y]) => [x - 0.5, x + 0.5, y, y + 1.5]) });
    at.forEach(([x, y], i) => sash(f, LIGHTS[(i * 4 + (s > 0 ? 3 : 0)) % LIGHTS.length], x, y, '#a49c8c'));
    f.box(W, 0.2, 0.3, '#8f8a80', { p: [W / 2, TOP, 0.02], bevel: 0, mat: 'concrete' });
    // A shop that sells nothing any more, and the door of the people above it.
    const x = s < 0 ? 3.7 : 1.9;
    f.box(3.3, 2.7, 0.06, '#3a3632', { p: [x, 1.42, 0.0], bevel: 0, mat: 'wood' });
    f.group([x - 1.5, 0.14, 0.036], null, () => f.tiled('ribs', 3, 2.2, { tint: s < 0 ? '#8a7a5a' : '#5a7a8a', wet: 0.3, cell: 1 }));
    f.box(3.3, 0.3, 0.1, '#2a2826', { p: [x, 2.5, 0.03], bevel: 0 });
    f.picture('problem', { p: [x, 2.96, 0.05], w: 2.1, h: 0.66, glow: 0.24 });
    const door = s < 0 ? 0.9 : 4.7;
    f.picture('door-c', { p: [door, 1.2, 0.03], tint: s < 0 ? '#2f6a55' : '#c9a227', glow: 0.1 });
    f.box(1.2, 0.1, 0.4, '#8f8a80', { p: [door, 2.42, 0.18], bevel: 0, mat: 'concrete' });
    if (detail) pipe(f, W - 0.2, 0.08, 0.1, TOP - 0.4);
    f.box(W, 0.3, 0.05, shade('#8f8a80', 0.6), { p: [W / 2, 0.15, 0.01], bevel: 0, mat: 'concrete' });
  });
}
