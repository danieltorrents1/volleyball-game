// What changes in the Cage: the board (who fights, who holds it), the floodlights in the colour of whoever holds it, the traffic
// lights over the gates, a ring round the corner of each of the two, and the gates themselves. Everything they show is worked out
// in shared/scoreboard.js. On Roblox: the board is a SurfaceGui; the figures of the clock are a TextLabel; a shaft of light is a Beam
// with the same picture that looks at the camera; pools and rings are decals; the gates are two parts that are slid.
import { CAGE } from '../../../shared/town.js';
import { THREE } from '../kit.js';
import { portrait } from '../portrait.js';
import { BOARD, colorOf, paintBoard, paintFigures } from './town-cage-paint.js';

const { x0, x1, z0, z1, gap, corners } = CAGE;
export const MIDDLE = [(x0 + x1) / 2, (z0 + z1) / 2];
/** The masts, as in shared/town.js, and how high their lamps are. */
export const MASTS = [[x0 - 0.5, z0 - 0.5], [x1 + 0.5, z0 - 0.5], [x1 + 0.5, z1 + 0.5], [x0 - 0.5, z1 + 0.5]];
const LAMP = 6.72;
const C = new THREE.Color();

// ------------------------------------------------------------------------------------------------
// The board

const FIGURES = 4; // m:ss
const ROW = 128; // what the figures take below the board
const CLOCK = { on: '#ffc23c', late: '#ff4a38' };

export class Board {
  /** places: [[middle [x, y, z], yaw, width], ...]: the same board, seen from all of them. says: scoreboardOf(). */
  constructor(town, places, says) {
    this.town = town;
    this.places = places;
    const k = town.quality === 'low' ? 0.5 : 1;
    const { w, h, figure: [fw, fh] } = BOARD;
    const canvas = document.createElement('canvas');
    canvas.width = w * k;
    canvas.height = (h + ROW) * k;
    this.c = canvas.getContext('2d');
    this.c.scale(k, k);
    this.c.lineJoin = this.c.lineCap = 'round';
    paintFigures(this.c);
    this.texture = new THREE.CanvasTexture(canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 4;
    const at = (x, y, wide, high) => ({ w: 1, h: 1, u0: x / w, u1: (x + wide) / w, v0: 1 - (y + high) / (h + ROW), v1: 1 - y / (h + ROW) });
    this.figures = Array.from({ length: 11 }, (_, i) => at((i + (i === 10 ? 0.25 : 0.03)) * fw, h + 4, fw * (i === 10 ? 0.5 : 0.94), fh));
    const f = town.flat({ pictures: new Map([['board', at(0, 0, w, h)], ['figure', this.figures[0]], ['white', at(w - 40, h + 20, 8, 8)]]), texture: this.texture });
    for (const [p, yaw, wide] of places) {
      f.group(p, [0, yaw, 0], () => {
        f.picture('board', { w: wide, h: wide / 2, glow: 0.8 });
        for (let i = 0; i < FIGURES; i++) f.picture('figure', { glow: 0.9 });
      });
    }
    this.mesh = f.bake(town.lamps.at, 0.1).mesh(town.kit, { cast: false, receive: false, fixed: true });
    this.mesh.name = 'cage-board';
    this.seen = true; // nobody paints for people who are at the other end of the town or look the other way
    this.mesh.onBeforeRender = () => { this.seen = true; };
    this.shown = null; // what the clock shows
    this.painted = ''; // and the board
    this.faces = new Map();
    this.work = null;
    this.view = null;
    this.says = says;
    this.#news(says);
  }

  tell(says) {
    this.says = says;
  }

  /** Clock and words change together, and only once somebody looks: nobody paints for people at the other end of the town. */
  step(view) {
    this.view = view;
    if (!this.seen) return;
    this.seen = false;
    if (this.says !== this.told) this.#news(this.says);
    if (this.work?.next().done) this.work = null;
  }

  #news(says) {
    this.told = says;
    this.#clock(says.clock, says.late);
    const { clock, late, lit, light, ...rest } = says;
    const said = JSON.stringify(rest);
    if (said === this.painted) return;
    this.painted = said;
    this.work = this.#paint(says);
  }

  /** Lays the figures over the board: a new second moves 16 small cards and paints nothing. */
  #clock(time, late) {
    const said = `${time}${late}`;
    if (said === this.shown) return;
    this.shown = said;
    const { uv, position, color } = this.mesh.geometry.attributes;
    const [fw, fh] = BOARD.figure;
    const big = 0.92;
    const wide = (i) => big * (i >= time.length ? 0 : time[i] === ':' ? fw * 0.5 : fw * 0.94);
    let from = 0;
    for (let i = 0; i < FIGURES; i++) from -= wide(i) / 2;
    C.set(late ? CLOCK.late : CLOCK.on);
    for (let i = 0; i < FIGURES; i++) {
      const there = i < time.length;
      const q = this.figures[!there ? 0 : time[i] === ':' ? 10 : +time[i]];
      const half = !there ? 0 : (time[i] === ':' ? fw * 0.25 : fw * 0.47) * big;
      const x = from + wide(i) / 2;
      from += wide(i);
      this.places.forEach(([p, yaw, size], j) => {
        const s = size / BOARD.w;
        const [cos, sin] = [Math.cos(yaw), Math.sin(yaw)];
        const first = (j * (FIGURES + 1) + 1 + i) * 4;
        for (let k = 0; k < 4; k++) {
          const [a, b] = [k % 2 ? 1 : -1, k < 2 ? 1 : -1];
          const across = (x + a * half) * s;
          const up = there ? (BOARD.h / 2 - BOARD.clock + (b * fh * big) / 2) * s : 0;
          position.setXYZ(first + k, p[0] + across * cos + sin * 0.012, p[1] + up, p[2] - across * sin + cos * 0.012);
          uv.setXY(first + k, a < 0 ? q.u0 : q.u1, b > 0 ? q.v1 : q.v0);
          color.setXYZ(first + k, C.r, C.g, C.b);
        }
      });
    }
    uv.needsUpdate = position.needsUpdate = color.needsUpdate = true;
  }

  /** The words at once; then the heads, one a frame and each only once: whoever fights under the board must not feel it. */
  * #paint(says) {
    const { faces, town: { kit, quality } } = this;
    const key = ({ look, skin, color }) => `${look},${skin},${color}`;
    // Whoever fights is only a number here; what they look like is in the picture of the moment, once they are in sight.
    const people = () => [['holder', says.holder], ...says.sides.flatMap((s, i) => {
      const f = this.view?.fighters.find((o) => (o.pid ?? o.id) === s.id);
      return f ? [['ab'[i], { look: f.hat, skin: f.skin, color: s.color }]] : [];
    })];
    let drawn = -1;
    const show = () => {
      const there = people().map(([slot, who]) => [slot, faces.get(key(who))]).filter(([, face]) => face && !face.pending);
      drawn = there.length;
      paintBoard(this.c, says, Object.fromEntries(there));
      this.texture.needsUpdate = true;
    };
    show();
    for (;;) {
      yield;
      const all = people();
      const who = all.map((q) => q[1]).find((o) => !faces.has(key(o)));
      if (who) {
        if (faces.size > 15) faces.clear();
        const face = portrait(kit, kit.renderer, { hat: who.look, skin: who.skin, color: who.color }, quality === 'low' ? 160 : 320);
        face.pending?.catch(() => { face.pending = null; });
        faces.set(key(who), face);
      } else if (!all.some((q) => faces.get(key(q[1])).pending)) {
        if (all.length !== drawn) show();
        if (all.length > says.sides.length) return;
        for (let i = 0; i < 60; i++) yield; // one of the two is not in sight yet: look again in a while
      }
    }
  }
}

// ------------------------------------------------------------------------------------------------
// Light: shafts, pools, rings and lenses, all of them one additive mesh with one small picture

const CELL = 128;
/** Three pictures side by side: a shaft of light from the lamp (top) down, a soft disc, a ring. White; how bright is in the alpha. */
function lightPicture() {
  const canvas = document.createElement('canvas');
  canvas.width = CELL * 3;
  canvas.height = CELL;
  const c = canvas.getContext('2d');
  const data = c.createImageData(CELL * 3, CELL);
  for (let y = 0; y < CELL; y++) {
    for (let x = 0; x < CELL; x++) {
      const u = ((x + 0.5) / CELL) * 2 - 1;
      const v = (y + 0.5) / CELL;
      const d = Math.hypot(u, v * 2 - 1);
      const wide = 0.07 + 0.9 * v;
      const shaft = Math.max(0, 1 - (u / wide) ** 2) ** 1.4 * (1 - v) ** 1.5 * Math.min(1, 0.3 + 0.24 / wide);
      const disc = Math.max(0, 1 - d) ** 1.6;
      const ring = Math.max(0, 1 - Math.abs(d - 0.8) / 0.15) ** 1.3 + 0.34 * Math.max(0, 1 - Math.max(0, d - 0.1) / 0.75) * (d < 0.8 ? 1 : 0);
      [shaft, disc, ring].forEach((a, i) => {
        const k = (y * CELL * 3 + i * CELL + x) * 4;
        data.data[k] = data.data[k + 1] = data.data[k + 2] = 255;
        data.data[k + 3] = Math.min(1, a) * 255;
      });
    }
  }
  c.putImageData(data, 0, 0);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.NoColorSpace; // brightness, not a colour
  return t;
}
const [SHAFT, DISC, RING] = [0, 1, 2];
const SIGNS = { stop: ['#ff3426', 0], wait: ['#ffae24', 1], go: ['#2fe67c', 2] };
const COLD = new THREE.Color('#dce8ff');

export class Lights {
  /** signs: [[middle of the box of a traffic light, yaw of its front], ...], see trafficLight in town-cage.js. */
  constructor(town, signs, says) {
    this.quads = [];
    const add = (part, o) => { this.quads.push({ part, ...o }); return this.quads[this.quads.length - 1]; };
    for (const [i, [x, z]] of MASTS.entries()) {
      const [dx, dz] = [MIDDLE[0] - x, MIDDLE[1] - z];
      const l = Math.hypot(dx, dz);
      const a = [x + (dx / l) * 0.35, LAMP, z + (dz / l) * 0.35];
      if (town.quality !== 'low') add(SHAFT, { lamp: i, k: 0.42, a, b: [x + dx * 0.7, 0.4, z + dz * 0.7], w: 4 });
      add(DISC, { lamp: i, k: 0.6, a, w: 2.1 });
    }
    // One card for what all four throw on the pitch: see-through layers over much of the picture are dear.
    add(DISC, { pool: true, k: 0.52, floor: [MIDDLE[0], 0.031, MIDDLE[1]], w: x1 - x0 + 1, h: z1 - z0 + 1 });
    corners.forEach(([x, , z], i) => add(RING, { corner: i, k: 1.1, floor: [x, 0.038, z], w: 2.9, h: 2.9 }));
    for (const [p, yaw] of signs) {
      const out = (d) => [p[0] + Math.sin(yaw) * d, p[1], p[2] + Math.cos(yaw) * d];
      add(DISC, { sign: out(0.118), yaw, k: 2.2, w: 0.24 });
      add(DISC, { sign: out(0.2), k: 0.3, w: 0.8 });
    }
    const n = this.quads.length;
    const g = new THREE.BufferGeometry();
    this.position = new THREE.BufferAttribute(new Float32Array(n * 12), 3).setUsage(THREE.DynamicDrawUsage);
    this.color = new THREE.BufferAttribute(new Float32Array(n * 12), 3).setUsage(THREE.DynamicDrawUsage);
    const uv = new Float32Array(n * 8);
    const index = [];
    this.quads.forEach((q, i) => {
      // Half a pixel in from the edge, or the neighbour's light comes through.
      const [u0, u1] = [(q.part * CELL + 1) / (CELL * 3), ((q.part + 1) * CELL - 1) / (CELL * 3)];
      uv.set([u0, 1, u1, 1, u0, 0, u1, 0], i * 8);
      index.push(i * 4, i * 4 + 2, i * 4 + 1, i * 4 + 2, i * 4 + 3, i * 4 + 1);
    });
    g.setAttribute('position', this.position);
    g.setAttribute('color', this.color);
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(index);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(MIDDLE[0], 3.2, MIDDLE[1]), 11);
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: lightPicture(), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide }));
    this.mesh.name = 'cage-light';
    this.mesh.renderOrder = 4;
    this.eye = new THREE.Vector3(0, 2, 12);
    this.seen = true;
    this.mesh.onBeforeRender = (renderer, scene, camera) => {
      this.eye.setFromMatrixPosition(camera.matrixWorld);
      this.seen = true;
    };
    this.says = says;
    this.lit = MASTS.map(() => says.lit);
    this.spark = MASTS.map(() => 0);
    this.wait = MASTS.map(() => 0);
    this.ring = [0, 0];
    this.tone = new THREE.Color(colorOf(says.holder.color));
    this.#write(0);
  }

  /** now: without any fuss, for whoever has only just arrived. */
  tell(says, now) {
    // A bout begins: one mast after the other strikes, flickers and gets warm.
    if (!now && says.lit > this.says.lit) MASTS.forEach((_, i) => { this.wait[i] = 0.05 + i * 0.26; });
    this.says = says;
    if (!now) return;
    this.lit.fill(says.lit);
    this.wait.fill(0);
    this.tone.set(colorOf(says.holder.color));
  }

  update(dt, time) {
    const { says } = this;
    const ease = (speed) => 1 - Math.exp(-dt * speed);
    for (let i = 0; i < 4; i++) {
      if (this.wait[i] > 0) {
        this.wait[i] -= dt;
        if (this.wait[i] <= 0) this.spark[i] = 1;
      } else this.lit[i] += (says.lit - this.lit[i]) * ease(this.lit[i] < says.lit ? 1.9 : 1.1);
      this.spark[i] = Math.max(0, this.spark[i] - dt * 4.5);
    }
    this.tone.lerp(C.set(colorOf(says.holder.color)), ease(1.6));
    for (const i of [0, 1]) {
      const s = says.sides[i];
      const goal = !s || s.won < 0 ? 0 : says.light === 'wait' || s.won > 0 ? 0.8 + 0.2 * Math.sin(time * 9) : 0.42;
      this.ring[i] += (goal - this.ring[i]) * ease(5);
    }
    if (!this.seen) return; // nobody has looked at it since the last time
    this.seen = false;
    this.#write(time);
  }

  #write(time) {
    const { eye, says, position, color } = this;
    const [hex, row] = SIGNS[says.light];
    this.quads.forEach((q, i) => {
      let k = q.k;
      if (q.lamp !== undefined) {
        const lit = this.lit[q.lamp] + this.spark[q.lamp] * (0.75 + 0.45 * Math.sin(time * 90 + q.lamp));
        k *= Math.max(0, lit);
        C.copy(COLD).lerp(this.tone, q.part === DISC ? 0.45 : 0.78);
      } else if (q.pool) {
        k *= this.lit.reduce((sum, l) => sum + l, 0) / 4;
        C.copy(COLD).lerp(this.tone, 0.78);
      } else if (q.corner !== undefined) {
        k *= this.ring[q.corner];
        C.set(colorOf(says.sides[q.corner]?.color ?? 0));
      } else {
        C.set(hex);
        if (says.light === 'wait' && time % 0.5 > 0.3) k *= 0.25;
      }
      // [right, up] of the card, and its middle.
      let [mx, my, mz, rx, ry, rz, ux, uy, uz] = [0, 0, 0, 0, 0, 0, 0, 0, 0];
      if (q.floor) {
        [mx, my, mz] = q.floor;
        [rx, uz] = [q.w / 2, -q.h / 2];
      } else if (q.b) {
        // A shaft turns about its own length towards the eye; whoever looks along it sees none of it.
        const [ax, ay, az] = [q.b[0] - q.a[0], q.b[1] - q.a[1], q.b[2] - q.a[2]];
        [mx, my, mz] = [q.a[0] + ax / 2, q.a[1] + ay / 2, q.a[2] + az / 2];
        [ux, uy, uz] = [-ax / 2, -ay / 2, -az / 2];
        const [ex, ey, ez] = [eye.x - mx, eye.y - my, eye.z - mz];
        [rx, ry, rz] = [ay * ez - az * ey, az * ex - ax * ez, ax * ey - ay * ex];
        const l = Math.hypot(rx, ry, rz) || 1;
        // How far the eye is from the middle of the shaft: from inside one sees the fight and no fog.
        const away = l / Math.hypot(ax, ay, az);
        k *= Math.min(1, (away / (Math.hypot(ex, ey, ez) || 1)) * 1.8) * Math.max(0, Math.min(1, (away - 0.6) / 2.6));
        const s = q.w / 2 / l;
        [rx, ry, rz] = [rx * s, ry * s, rz * s];
      } else {
        const p = q.a || q.sign;
        [mx, my, mz] = p;
        if (q.sign) my += (1 - row) * 0.21;
        let [ex, ey, ez] = q.yaw === undefined ? [eye.x - mx, eye.y - my, eye.z - mz] : [Math.sin(q.yaw), 0, Math.cos(q.yaw)];
        const l = Math.hypot(ex, ey, ez) || 1;
        [ex, ey, ez] = [ex / l, ey / l, ez / l];
        const flat = Math.hypot(ex, ez) || 1;
        const s = q.w / 2;
        [rx, rz] = [(ez / flat) * s, (-ex / flat) * s];
        [ux, uy, uz] = [(-ey * ex * s) / flat, flat * s, (-ey * ez * s) / flat];
        if (q.yaw === undefined) [mx, my, mz] = [mx + ex * 0.25, my + ey * 0.25, mz + ez * 0.25];
      }
      if (k < 0.012) rx = ry = rz = 0; // nothing to see of it, so it costs nothing either
      for (let c = 0; c < 4; c++) {
        const [a, b] = [c % 2 ? 1 : -1, c < 2 ? 1 : -1];
        position.setXYZ(i * 4 + c, mx + a * rx + b * ux, my + a * ry + b * uy, mz + a * rz + b * uz);
        color.setXYZ(i * 4 + c, C.r * k, C.g * k, C.b * k);
      }
    });
    position.needsUpdate = color.needsUpdate = true;
  }
}

// ------------------------------------------------------------------------------------------------
// The gates. They slide along the outside of the fence instead of swinging: whoever waits there is never brushed by one

export class Gates {
  /** leaf: the northern gate as it stands when it is shut, [solid mesh, see-through mesh]. The southern one is the same, turned about the middle. */
  constructor(town, leaf) {
    this.group = new THREE.Group();
    this.parts = leaf.map((once, i) => {
      const { map } = once.material;
      const material = town.kit.surface({ map, transparent: once.material.transparent, use: 'many' });
      if (material.transparent) material.depthWrite = false;
      const mesh = new THREE.InstancedMesh(once.geometry, material, 2);
      mesh.name = 'cage-gate';
      mesh.userData.apart = true; // for tools/roblox/scenery.mjs: each of the two is a part of its own, because they are moved
      mesh.castShadow = false;
      mesh.receiveShadow = i === 0;
      mesh.renderOrder = once.renderOrder;
      mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(MIDDLE[0], 1.4, MIDDLE[1]), 9.5);
      this.group.add(mesh);
      return mesh;
    });
    this.shut = false;
    this.at = 0; // metres: 0 = wide open
    this.speed = 0;
    this.#put();
  }

  tell(shut, now) {
    this.shut = shut;
    if (!now) return;
    this.at = shut ? gap : 0;
    this.speed = 0;
    this.#put();
  }

  #put() {
    const slide = new THREE.Matrix4().makeTranslation(this.at - gap, 0, 0);
    const turned = new THREE.Matrix4().makeTranslation(MIDDLE[0], 0, MIDDLE[1]).multiply(new THREE.Matrix4().makeRotationY(Math.PI)).multiply(new THREE.Matrix4().makeTranslation(-MIDDLE[0], 0, -MIDDLE[1]));
    for (const mesh of this.parts) {
      mesh.setMatrixAt(0, slide);
      mesh.setMatrixAt(1, turned.clone().multiply(slide));
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  /** Thrown shut, so that they bang against the post and come back a hand's breadth; pushed open again without haste. */
  update(dt) {
    if (this.speed === 0 && this.at === (this.shut ? gap : 0)) return;
    const n = Math.max(1, Math.ceil(dt / 0.012));
    for (let i = 0; i < n; i++) {
      const s = dt / n;
      this.speed += this.shut ? 8.5 * s : (-1.7 - this.speed) * Math.min(1, s * 6);
      this.at += this.speed * s;
      if (this.at >= gap) {
        this.at = gap;
        this.speed = this.speed > 0.35 ? this.speed * -0.24 : 0;
        if (this.speed === 0) break;
      } else if (this.at <= 0) {
        this.at = 0;
        this.speed = 0;
        if (!this.shut) break;
      }
    }
    this.#put();
  }
}
