// The low bridge. One railway bridge with a board for every lane, let down over the lanes it means to sweep and drawn
// up out of the way over the others. It is bolted to the street, so it arrives exactly as fast as the houses do.
import { Batch, INK, THREE, shade } from '../kit.js';
import { nextSign, signAt } from '../../../shared/maps.js';
import { ROAD, SPEED } from './bus-city.js';
import { Puppet } from './bus-fleet.js';
import { DANGER, Halos, haloMaterial, vanish } from './tube-tools.js';

const IRON = '#3f7468';
const RUST = '#8a4650';
const STONE = '#b9b2d0';
const YELLOW = '#ffcf33';

// What the board may fill, straight from the hazard volumes in maps.js.
const MIDDLE = 1.2;
const HALF = [0.18, 0.85, 1.35];
const LIFT = 2.72; // how far a board is drawn up when its lane is safe

const SEEN = 64; // the bridge comes out of the fog and goes back into it at this distance
const [BOARD, RED_LAMP, GREEN_LAMP] = [1, 4, 7]; // first bone of each set of three

function pier(b, s) {
  const z = s * 10;
  b.box(2.5, 8.9, 3.1, '#6b3f55', { p: [0, ROAD + 4.45, z], bevel: 0.06, to: '#a35f68' });
  for (let i = 0; i < 7; i++) {
    for (const x of [1, -1]) b.box(i % 2 ? 0.7 : 0.5, 0.5, 0.5, STONE, { p: [x * (i % 2 ? 0.95 : 1.05), ROAD + 1.1 + i * 1.18, s * 8.6], bevel: 0.05, ink: false });
  }
  b.box(2.9, 0.6, 3.5, STONE, { p: [0, ROAD + 0.3, z], bevel: 0.08 });
  b.box(3, 0.44, 3.6, STONE, { p: [0, 4.9, z], bevel: 0.1 });
  b.box(1.7, 0.8, 1.7, STONE, { p: [0, 5.5, z], bevel: 0.08 });
  b.ball(0.5, STONE, { p: [0, 6.25, z], seg: 12, to: '#ffffff' });
  // An arch for the pavement, with a light on inside.
  for (const x of [1, -1]) {
    const arch = [[-0.95, 0], [-0.95, 2.1], [-0.67, 2.75], [0, 3.05], [0.67, 2.75], [0.95, 2.1], [0.95, 0]];
    b.slab(arch.map(([u, v]) => [u * 1.2, v * 1.07]), 0.12, STONE, { p: [x * 1.25, ROAD, z], r: [0, Math.PI / 2, 0], bevel: 0.03 });
    b.slab(arch, 0.02, '#e09a5a', { p: [x * 1.32, ROAD, z], r: [0, Math.PI / 2, 0], glow: 0.75, to: '#ffd58a', ink: false });
  }
}

function girders(b) {
  const long = 17.2;
  for (const s of [1, -1]) {
    const x = s * 0.92;
    b.box(0.2, 1.3, long, shade(IRON, 0.72), { p: [x, 4.12, 0], bevel: 0.02, to: IRON });
    b.box(0.5, 0.16, long, IRON, { p: [x, 3.46, 0], bevel: 0.03, to: shade(IRON, 1.25) });
    b.box(0.5, 0.16, long, shade(IRON, 1.1), { p: [x, 4.8, 0], bevel: 0.03 });
    for (let i = -7; i <= 7; i++) b.box(0.34, 1.16, 0.12, shade(IRON, 0.9), { p: [x, 4.13, i * 1.18], bevel: 0.02, to: shade(IRON, 1.15), ink: false });
    // A stripe along the soffit, for anyone still upright.
    for (let i = -14; i < 14; i++) b.box(0.03, 0.15, 0.3, i % 2 ? YELLOW : INK, { p: [x + s * 0.255, 3.46, (i + 0.5) * 0.6], bevel: 0, ink: false });
  }
  for (let i = -4; i <= 4; i++) b.box(1.7, 0.2, 0.2, RUST, { p: [0, 4.6, i * 1.9], bevel: 0.03, ink: false });
  b.box(1.72, 0.1, long, '#4b3a55', { p: [0, 4.86, 0], bevel: 0, ink: false });
  // Regulars.
  for (const [z, turn] of [[-4.1, 0.4], [-3.7, -0.3], [1.9, 0.9], [5.2, -0.6]]) {
    b.group([-0.92, 4.88, z], [0, turn, 0], () => {
      b.ball(0.13, '#9aa3bd', { p: [0, 0.12, 0], s: [1.35, 0.9, 0.9], seg: 8 });
      b.ball(0.075, '#7d8aa8', { p: [0.13, 0.27, 0], seg: 8 });
      b.box(0.07, 0.025, 0.03, '#f0963c', { p: [0.21, 0.26, 0], bevel: 0, ink: false });
    });
  }
}

/** One lane's board, modelled round the middle of the volume it sweeps. */
function board(b, bone) {
  b.boneIndex = bone;
  const [x, y, z] = HALF;
  b.box(x * 2 - 0.02, y * 2, z * 2, '#2d2438', { bevel: 0.05 });
  for (const s of [1, -1]) {
    b.box(0.15, 1.75, 0.15, IRON, { p: [0, y + 0.85, s * 0.85], bevel: 0.03, to: shade(IRON, 1.2) });
    b.box(x * 2, 0.16, 0.3, YELLOW, { p: [0, y - 0.08, s * 1.2], bevel: 0.02, ink: false });
  }
  b.box(0.1, 0.1, 2.35, RUST, { p: [0, y + 0.72, 0], r: [0.66, 0, 0], bevel: 0.02 });
  // Left behind by the last lot.
  b.group([0, y, -0.35], [0.12, 0, 0.1], () => {
    b.dome(0.15, '#2a2440', { p: [0, 0.03, 0], s: [1, 1.05, 1], seg: 10 });
    b.cyl(0.23, 0.23, 0.03, '#2a2440', { p: [0, 0.03, 0], seg: 12 });
  });
}

function lights(h) {
  for (let i = 0; i < 3; i++) {
    for (const x of [1, -1]) {
      for (const z of [1, -1]) {
        h.lamp([x * 0.3, 0.74, z * 1.2], 0.8, '#ff3b2c', 1, { bone: BOARD + i, beat: z > 0 ? 0.25 : 0.75 });
        h.lamp([x * 0.2, -0.82, z * 1.28], 0.4, '#ffd36a', 1, { bone: BOARD + i, beat: 0.1 + ((i + x + z) % 3 + 3) * 0.13 });
      }
      h.lamp([x * 1.25, 0, 0], 1.5, '#ff3b2c', 1.1, { bone: RED_LAMP + i, beat: 0.25 });
      h.lamp([x * 1.25, 0, 0], 1.1, '#4dffa0', 0.9, { bone: GREEN_LAMP + i });
    }
  }
}

/** Signals under the girder: a lamp for each lane, on both faces. */
function signals(b) {
  for (let i = 0; i < 3; i++) {
    for (const [first, color] of [[RED_LAMP, '#ff4a38'], [GREEN_LAMP, '#5dffa8']]) {
      b.boneIndex = first + i;
      b.box(2.16, 0.46, 0.46, '#1b1626', { bevel: 0.06 });
      for (const x of [1, -1]) b.cyl(0.16, 0.16, 0.05, color, { p: [x * 1.09, 0, 0], r: [0, 0, Math.PI / 2], seg: 12, glow: 1.4, ink: false });
    }
  }
}

export class Bridge {
  constructor(kit, { picture, signs }) {
    this.puppet = new Puppet(10);
    this.group = this.puppet.group;
    const b = new Batch();
    pier(b, 1);
    pier(b, -1);
    girders(b);
    const h = new Halos();
    for (let i = 0; i < 3; i++) board(b, BOARD + i);
    signals(b);
    lights(h);
    for (const s of [1, -1]) {
      const r = [0, (s * Math.PI) / 2, 0];
      picture('low', { p: [s * 1.07, 4.13, 0], r, glow: 0.55 }, 1.1);
      for (let i = 0; i < 3; i++) picture('beam', { p: [s * (HALF[0] - 0.004), -0.03, 0], r, glow: 0.7, bone: BOARD + i }, 0.96);
      picture('street', { p: [s * 1.27, ROAD + 4.1, 9.95], r, glow: 0.2 });
    }
    const body = this.puppet.batch(kit, b, 0.03);
    body.castShadow = true;
    this.puppet.add(signs.geometry({ skin: true }), signs.material(kit, false));
    this.glow = haloMaterial();
    this.puppet.add(h.geometry({ skin: true }), this.glow).renderOrder = DANGER;
    this.x = 0;
    this.z = [0, 0, 0];
    this.down = [false, false, false];
    // Nobody wants to see the inside of it.
    vanish(this.group, (x, y, z) => Math.abs(x - this.x) < 0.5 && y < 2.4 && this.down.some((down, i) => down && Math.abs(z - this.z[i]) < 1.6));
  }

  /** Where the bridge is at time t, whether or not it is in play yet, or null if it is out of sight. */
  #place(t) {
    const now = signAt(t);
    if (now) return now;
    const next = nextSign(t);
    const x = 6 + SPEED * next.in;
    return x < SEEN ? { x, lanes: next.lanes } : null;
  }

  /** `roofs` = where the three roofs are: x and z. */
  update(t, time, roofs) {
    const at = this.#place(t);
    this.group.visible = !!at;
    if (!at) return;
    this.glow.uniforms.time.value = time;
    this.x = at.x;
    const bones = this.puppet.bones;
    bones[0].position.x = at.x;
    for (let i = 0; i < 3; i++) {
      const z = roofs[i].y;
      const down = at.lanes.includes(i);
      this.z[i] = z;
      this.down[i] = down;
      bones[BOARD + i].position.set(at.x, MIDDLE + (down ? 0 : LIFT), z);
      // The lamp that is not wanted waits under the road.
      bones[RED_LAMP + i].position.set(at.x, down ? 3.12 : ROAD - 9, z);
      bones[GREEN_LAMP + i].position.set(at.x, down ? ROAD - 9 : 3.12, z);
    }
  }
}
