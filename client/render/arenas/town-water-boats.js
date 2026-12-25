// What lives on the canal of Camlock: two narrowboats with gardens on their roofs, a coot on a nest of rubbish, and the shopping
// trolleys that people have thrown in.
import { CANAL, SUNK } from '../../../shared/town.js';
import { THREE, shade } from '../kit.js';
import { HALF_PI, TAU, TONE, block, bush, facets, lump, pot, strut, through } from './town-homes-tools.js';

const WATER = CANAL.water;
const GOLD = '#e8b83e';

/** The two boats: where, which way the bow points along x, and how somebody has painted them. garden(f, a, b) grows on the roof, from a to b. */
export const BOATS = [
  { x0: 15, x1: 29, z: -5.9, name: 'boat-dave', side: '#1d4a3a', roof: '#a8322a', band: '#a82a24', deck: '#6a2a24', port: 'port-kettle', smokes: 0.62, garden: gardenOfDave },
  { x0: -49, x1: -37, z: -0.1, name: 'boat-sink', side: '#223a6a', roof: '#d8cfb8', band: '#2f6f86', deck: '#5a4a3a', port: 'port-plant', smokes: 0, garden: gardenOfSink },
];
const place = (b, [x, y, z]) => [b.x0 + x, y, b.z + z];

/** Light out of the open doors and the portholes. */
export const boatLamps = () => BOATS.flatMap((b) => [
  { p: place(b, [1.9, 0.95, 0]), c: [1, 0.7, 0.38], k: 1.6, reach: 1.1 },
  ...[-1, 1].map((s) => ({ p: place(b, [(b.x1 - b.x0) / 2, 0.6, s * 1.5]), c: [1, 0.72, 0.4], k: 0.55, reach: 1.4 })),
]);

/** The outline of the hull from above, k metres in from the edge. */
const outline = (L, k) => [[k, -0.72], [0.4, -1.05 + k], [L - 1.3, -1.05 + k], [L - 0.35, -0.72 + k], [L - k, -0.3], [L - k, 0.3], [L - 0.35, 0.72 - k], [L - 1.3, 1.05 - k], [0.4, 1.05 - k], [k, 0.72]];

export function boat(f, b, town) {
  const L = b.x1 - b.x0;
  const [c0, c1] = [2.5, L - 3];
  const layer = (k, y0, y1, color, o) => f.slab(outline(L, k).map(([x, z]) => [x, -z]).reverse(), y1 - y0, color, { p: [0, (y0 + y1) / 2, 0], r: [-HALF_PI, 0, 0], ...o });
  f.group([b.x0, 0, b.z], null, () => {
    layer(0.02, WATER - 0.2, 0.06, '#17181b', { mat: 'paint' });
    layer(0.02, 0.1, 0.34, b.side, { mat: 'paint' });
    layer(0, 0.05, 0.1, GOLD, { mat: 'paint' });
    layer(0, 0.33, 0.4, b.band, { mat: 'paint' });
    f.card(c0 - 0.5, 1.7, b.deck, { mat: 'wood', p: [c0 / 2 + 0.1, 0.403, 0], r: [-HALF_PI, 0, 0] });
    f.card(1.7, 1.7, b.deck, { mat: 'wood', p: [c1 + 0.95, 0.403, 0], r: [-HALF_PI, 0, 0] });
    // The cabin.
    const [z, top] = [0.68, 1.09];
    block(f, c0 + 0.02, c1 - 0.02, 0.4, top, -z, z, b.side, { mat: 'paint' });
    block(f, c0, c1, top, 1.15, -0.7, 0.7, b.roof, { mat: 'paint' });
    for (const s of [-1, 1]) {
      block(f, c0 + 0.1, c1 - 0.1, 1.15, 1.185, s * 0.62 - 0.02, s * 0.62 + 0.02, GOLD, { mat: 'paint' }); // to hold on to
      f.group([(c0 + c1) / 2, 0, s * (z + 0.012)], [0, s > 0 ? 0 : Math.PI, 0], () => {
        const half = (c1 - c0) / 2;
        f.picture(b.name, { p: [0, 0.745, 0], nx: 3, glow: 0.12 });
        const more = half - 1.5;
        const at = more > 2.2 ? [0.45, 1.1, 1.85] : [0.45, 1.15];
        for (const t of [-1, 1]) at.forEach((d, i) => {
          const x = t * (1.5 + d);
          if (i === 1) f.picture(t > 0 ? 'roses' : 'castle', { p: [x, 0.745, 0], w: 0.56, h: 0.56, glow: 0.14 });
          else {
            f.picture(b.port, { p: [x, 0.76, 0.004], glow: 0.75 });
            town.halo(place(b, [(c0 + c1) / 2 + (s > 0 ? x : -x), 0.76, s * (z + 0.1)]), 0.7, 'door');
          }
        });
      });
      // Old tyres between the boat and everything else.
      for (const x of [L * 0.3, L * 0.62]) f.torus(0.17, 0.06, TONE.rubber, { p: [x, -0.12, s * 1.07], seg: 9, tseg: 5 });
    }
    stern(f, b, c0, town);
    // The end towards the bow: a small door, shut, and a well with a stool in the corner of the box.
    f.group([c1 - 0.01, 0, 0], [0, HALF_PI, 0], () => {
      f.picture('castle', { p: [-0.2, 0.74, 0.006], w: 0.36, h: 0.58, glow: 0.12 }).picture('roses', { p: [0.2, 0.74, 0.006], w: 0.36, h: 0.58, glow: 0.12 });
    });
    b.garden(f, c0 + 0.3, c1 - 0.3);
    if (b.smokes) chimney(f, c0 + b.smokes);
    // Made fast with two ropes.
    const quay = b.z < -3 ? -1 : 1;
    for (const [x, d] of [[0.5, -0.9], [L - 0.9, 0.9]]) {
      f.cyl(0.045, 0.06, 0.16, TONE.steel, { p: [x, 0.47, quay * 0.88], seg: 6 });
      strut(f, [x, 0.5, quay * 0.88], [x + d, 0.03, quay * 1.16], 0.016, '#d8cba0', { mat: 'cloth', seg: 4 });
    }
  });
}

/** Two doors folded back, and the light of a kitchen between them. The tiller lies along the edge, with a brass band. */
function stern(f, b, c0, town) {
  f.group([c0, 0, 0], [0, -HALF_PI, 0], () => {
    f.picture('flat-kitchen', { p: [0, 0.76, 0.012], w: 0.6, h: 0.62, glow: 0.9 });
    for (const s of [-1, 1]) {
      f.box(0.33, 0.64, 0.03, b.band, { mat: 'paint', p: [s * 0.475, 0.75, 0.02], bevel: 0 });
      f.picture(s > 0 ? 'castle' : 'roses', { p: [s * 0.475, 0.9, 0.037], w: 0.29, h: 0.29, glow: 0.2 });
      f.picture(s > 0 ? 'roses' : 'castle', { p: [s * 0.475, 0.59, 0.037], w: 0.29, h: 0.25, glow: 0.2 });
    }
    f.box(0.66, 0.05, 0.05, GOLD, { p: [0, 1.07, 0.025], bevel: 0 });
  });
  strut(f, [0.07, 0.4, 0], [0.07, 0.92, 0], 0.035, '#c8a24a', { mat: 'metal' });
  strut(f, [0.07, 0.9, 0], [0.1, 0.98, 0.5], 0.03, '#c8a24a', { mat: 'metal' });
  strut(f, [0.1, 0.98, 0.5], [0.12, 0.99, 0.66], 0.036, '#a82a24', { mat: 'wood' });
  town.halo(place(b, [c0 - 0.25, 0.85, 0]), 1.7, 'door');
}

/** Black, with three brass rings, and a hat. */
function chimney(f, x) {
  f.cyl(0.075, 0.085, 0.5, '#1c1c20', { mat: 'metal', p: [x, 1.4, -0.42], seg: 8 });
  for (const y of [1.26, 1.4, 1.54]) f.cyl(0.092, 0.092, 0.03, '#e0b24e', { mat: 'metal', p: [x, y, -0.42], seg: 8 });
  f.cyl(0.03, 0.12, 0.06, '#1c1c20', { mat: 'metal', p: [x, 1.7, -0.42], seg: 8 });
}

const trough = (f, x, z, w, grows, turn = 0) => f.group([x, 1.15, z], [0, turn, 0], () => {
  f.box(w, 0.2, 0.26, '#7a5a3a', { mat: 'wood', p: [0, 0.1, 0], bevel: 0 });
  for (const s of [-0.05, 0.05]) for (const t of [0, Math.PI]) f.decal(grows, { p: [0, 0.38, s], r: [0, t, 0], w: w * 1.12, h: 0.5 });
});

/** Dave grows vegetables, and keeps a cat that is above all this. */
function gardenOfDave(f, a, b) {
  trough(f, a + 2, 0.28, 1.4, 'blooms-red');
  trough(f, a + 4.7, -0.26, 1.5, 'blooms-gold');
  trough(f, a + 6.9, 0.2, 1.2, 'blooms-red');
  for (const [x, z, r, g] of [[a + 3.2, 0.34, 0.13, 'leafy'], [a + 3.55, 0.1, 0.1, 'leafy'], [a + 5.9, 0.3, 0.14, 'leafy'], [b - 0.2, -0.3, 0.13, 'blooms-gold']]) f.group([x, 1.15, z], null, () => pot(f, r, { grows: g, turn: x }));
  // Logs for the stove, and the can with roses on it.
  for (const [x, y, z] of [[0, 0.07, -0.28], [0, 0.07, -0.13], [0, 0.07, 0.02], [0, 0.2, -0.2], [0, 0.2, -0.05]]) f.cyl(0.07, 0.07, 0.8, '#7a5a3c', { mat: 'wood', p: [a + 3.4 + x, 1.15 + y, z - 0.14], r: [0, 0, HALF_PI], seg: 6 });
  f.cyl(0.1, 0.12, 0.24, '#2f6f5a', { mat: 'paint', p: [a + 6, 1.27, -0.3], seg: 8 });
  strut(f, [a + 6.08, 1.2, -0.3], [a + 6.34, 1.42, -0.3], 0.02, '#2f6f5a', { mat: 'paint' });
  f.group([a + 1.05, 1.15, 0.2], [0, 0.7, 0], () => cat(f, '#26242a'));
}

/** On the other boat summer has not been told that it is over. */
function gardenOfSink(f, a, b) {
  trough(f, a + 1, -0.3, 1.2, 'blooms-gold');
  trough(f, b - 0.9, 0.28, 1.2, 'blooms-red');
  f.group([a + 3.1, 1.15, 0], [0, 0.5, 0], () => flamingo(f));
  f.box(1.3, 0.04, 0.8, '#1c2a4a', { mat: 'glass', p: [b - 1.2, 1.27, -0.16], r: [0.16, 0, 0], bevel: 0 }); // somebody believes in the sun
  for (const x of [-0.4, 0, 0.4]) f.box(0.02, 0.045, 0.8, '#8a94a8', { p: [b - 1.2 + x, 1.272, -0.16], r: [0.16, 0, 0], bevel: 0 });
  f.group([a + 0.2, 1.15, 0.35], null, () => pot(f, 0.13, { grows: 'leafy' }));
}

/** Sitting up, tail round its feet, looking down on you. */
export function cat(f, color, k = 1) {
  f.group([0, 0, 0], null, () => {
    f.cyl(0.05, 0.1, 0.24, color, { p: [0, 0.12, -0.02], r: [0.12, 0, 0], seg: 6 });
    lump(f, 0.075, color, [0, 0.28, 0.03], { mat: 'plain' });
    for (const s of [-1, 1]) {
      facets(f, [[s * 0.07, 0.31, 0.03], [s * 0.02, 0.34, 0.03], [s * 0.055, 0.4, 0.03]], [[0, 1, 2], [2, 1, 0]], color);
      f.box(0.014, 0.018, 0.01, '#c8f05a', { p: [s * 0.03, 0.29, 0.1], glow: 1.1, bevel: 0 });
    }
    strut(f, [0.02, 0.03, -0.1], [0.13, 0.03, 0.04], 0.02, color, { seg: 4 });
  }, k);
}

function flamingo(f) {
  const PINK = '#ff7ab0';
  const o = { mat: 'plastic', glow: 0.16 };
  f.torus(0.42, 0.15, PINK, { p: [0, 0.14, 0], r: [HALF_PI, 0, 0], seg: 12, tseg: 6, ...o });
  f.pipe([[0.42, 0.2, 0], [0.6, 0.5, 0], [0.46, 0.8, 0], [0.62, 1.02, 0], [0.84, 0.94, 0]], 0.075, PINK, { seg: 9, sides: 6, ...o });
  f.cyl(0.02, 0.07, 0.2, '#2a2226', { p: [0.92, 0.84, 0], r: [0, 0, -2.6], seg: 6, ...o });
  for (const s of [-1, 1]) f.box(0.03, 0.03, 0.01, '#1a1a1c', { p: [0.8, 0.99, s * 0.075], bevel: 0 });
}

/** Twigs, a traffic cone, a crisp packet, and in the middle of it all a bird that owns the canal. */
export function coot(f, x, z) {
  f.group([x, WATER, z], null, () => {
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU;
      strut(f, [Math.cos(a) * 0.5, 0.02 + 0.05 * (i % 3), Math.sin(a) * 0.5], [Math.cos(a + 1.5) * 0.36, 0.13 + 0.03 * (i % 2), Math.sin(a + 1.5) * 0.36], 0.024, i % 3 ? '#5a4630' : '#7a6a48', { mat: 'wood', seg: 3 });
    }
    f.cyl(0.36, 0.5, 0.16, '#4a3a28', { mat: 'wood', p: [0, 0.05, 0], seg: 9 });
    f.cyl(0.03, 0.14, 0.4, '#ff6a2c', { mat: 'plastic', p: [0.42, 0.14, 0.2], r: [0.3, 0, -1.2], seg: 7 });
    f.cyl(0.07, 0.09, 0.1, '#f4f1e8', { p: [0.4, 0.14, 0.2], r: [0.3, 0, -1.2], seg: 7 });
    for (const [px, pz, r, c] of [[-0.42, 0.22, 0.6, '#d8322c'], [-0.3, -0.38, 2, '#2f8ac8'], [0.2, -0.46, 1.2, '#f0b32c']]) f.box(0.2, 0.015, 0.15, c, { mat: 'plastic', p: [px, 0.13, pz], r: [0.4, r, 0.25], bevel: 0 });
    f.group([0, 0.2, 0], [0, 0.6, 0], () => {
      lump(f, 0.2, '#1c1c22', [0, 0, 0], { mat: 'plain', s: [1.3, 0.8, 0.85] });
      f.cyl(0.05, 0.075, 0.16, '#1c1c22', { p: [0.2, 0.14, 0], r: [0, 0, -0.35], seg: 6 });
      lump(f, 0.085, '#1c1c22', [0.25, 0.25, 0], { mat: 'plain' });
      f.cyl(0.004, 0.034, 0.13, '#f8f6f0', { p: [0.36, 0.25, 0], r: [0, 0, -1.7], seg: 5, glow: 0.3 });
      f.box(0.02, 0.09, 0.05, '#f8f6f0', { p: [0.32, 0.29, 0], r: [0, 0, 0.3], bevel: 0, glow: 0.3 });
      for (const s of [-1, 1]) f.box(0.014, 0.018, 0.012, '#c8322c', { p: [0.29, 0.27, s * 0.072], bevel: 0, glow: 0.8 });
      for (const [px, pz] of [[-0.05, 0.24], [0.16, 0.2]]) {
        lump(f, 0.06, '#33282a', [px, -0.02, pz], { mat: 'plain' });
        lump(f, 0.04, '#d8502c', [px + 0.04, 0.05, pz], { mat: 'plain' });
      }
    });
  });
}

/** All trolleys in one call. show(list of 8 booleans) says which of them are still down there. */
export function makeTrolleys(town, atlas) {
  const f = town.flat(atlas);
  const g = f.glass;
  through(f, () => {
    // A cage that gets wider towards the top, on four small wheels, with a red handle.
    const ring = (y, w, d0, d1) => [[-w, y, d0], [w, y, d0], [w, y, d1], [-w, y, d1]];
    const low = ring(0.42, 0.19, -0.3, 0.34);
    const high = ring(0.98, 0.27, -0.42, 0.42);
    const net = (a, b, c, d) => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...d], 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 0.62, 0, 0.62, 0.9, 0, 0.9], 2));
      geo.setIndex([0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2]);
      geo.computeVertexNormals();
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: 4 }, () => [0, 0.8, 0.6]).flat(), 3));
      g.paint('bars', geo, { tint: '#ffffff', glow: 0.1 });
    };
    for (let i = 0; i < 4; i++) net(low[i], low[(i + 1) % 4], high[(i + 1) % 4], high[i]);
    net(low[0], low[1], low[2], low[3]);
    for (let i = 0; i < 4; i++) strut(g, high[i], high[(i + 1) % 4], 0.018, '#b8bec4', { mat: 'metal', seg: 4 });
    for (const s of [-1, 1]) {
      strut(g, [s * 0.2, 0.42, 0.34], [s * 0.24, 0.12, -0.36], 0.018, '#9aa0a6', { mat: 'metal', seg: 4 });
      strut(g, [s * 0.24, 0.12, -0.42], [s * 0.2, 0.12, 0.42], 0.018, '#9aa0a6', { mat: 'metal', seg: 4 });
      strut(g, [s * 0.27, 0.98, 0.42], [s * 0.27, 1.06, 0.56], 0.018, '#9aa0a6', { mat: 'metal', seg: 4 });
      for (const z of [-0.4, 0.4]) g.cyl(0.06, 0.06, 0.04, '#26262a', { p: [s * 0.23, 0.06, z], r: [0, 0, HALF_PI], seg: 6 });
    }
    strut(g, [-0.29, 1.06, 0.56], [0.29, 1.06, 0.56], 0.026, '#d8322c', { mat: 'plastic', seg: 5, glow: 0.2 });
  });
  const once = g.mesh(town.kit, { transparent: true, cast: false, receive: false });
  const mesh = new THREE.InstancedMesh(once.geometry, once.material, SUNK.length);
  mesh.name = 'trolleys';
  mesh.renderOrder = 0.5; // before the water, so that it lies over what is below
  mesh.castShadow = mesh.receiveShadow = false;
  const [m, q, e, p, s] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Euler(), new THREE.Vector3(), new THREE.Vector3()];
  const show = (list) => {
    SUNK.forEach(([x, z], i) => {
      // Each has come down in a way of its own: on its nose, on its side, or standing there as if in front of the shop.
      const way = i % 3;
      e.set([0.5, 0, -0.42][way], i * 1.9, [0.12, 0.62, 0.2][way]);
      p.set(x, CANAL.bed + [0.1, 0.16, 0.12][way], z);
      s.setScalar(list && !list[i] ? 0 : 1);
      mesh.setMatrixAt(i, m.compose(p, q.setFromEuler(e), s));
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  show(null);
  mesh.computeBoundingSphere();
  /** Shows them all as soon as one of them is less than `far` metres away: this many entries for Town.pieces. */
  const near = (far) => {
    let any = false;
    return SUNK.map(([x, z], i) => ({ at: { x, y: CANAL.bed, z }, r: 0, far, g: { set visible(v) { any = (i > 0 && any) || v; mesh.visible = any; } } }));
  };
  return { mesh, show, near };
}
export { bush };
