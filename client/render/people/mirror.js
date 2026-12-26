// Somebody in an outfit, seen from all sides: for the shop, the mirror in the bando, and the test page tools/wear.html.
//   const mirror = new Mirror(stage);  node.append(mirror.canvas);
//   mirror.show({ hat, skin, color, team, wear, kit });       whatever a fighter in the view has
//   mirror.turn(radians);  every frame: mirror.draw(seconds); mirror.dispose()
import { PARTS } from '../../../shared/constants.js';
import { NO_KIT } from '../../../shared/gear.js';
import { qMul, qRot, qX, qY, qZ } from '../../../shared/math3.js';
import { THREE } from '../kit.js';
import { PersonView } from '../people.js';

const wave = (x) => 0.5 - 0.5 * Math.cos(x);
/** How far each of the eleven parts is turned against the one that carries it: [forwards, sideways], for poses that show clothes. */
const POSES = {
  stand: (t) => { const b = 0.012 * Math.sin(t * 1.7); return [[b, 0], [b, 0], [0, 0], [0.03 + b, -0.13], [-0.16, 0.03], [0.03 + b, 0.13], [-0.16, -0.03], [-0.02, -0.035], [0.05, 0.02], [-0.02, 0.035], [0.05, -0.02]]; },
  walk: (t) => {
    const a = t * 5.6;
    const s = Math.sin(a);
    return [[-0.03, 0], [0.05, 0], [0, 0], [0.55 * s, -0.09], [-0.32 - 0.12 * s, 0], [-0.55 * s, 0.09], [-0.32 + 0.12 * s, 0], [-0.06 - 0.46 * s, 0], [0.12 + 0.62 * wave(a + 0.7), 0], [-0.06 + 0.46 * s, 0], [0.12 + 0.62 * wave(a + 3.84), 0]];
  },
  guard: () => [[0.02, 0], [0.1, 0], [0, 0], [-0.72, 0.16], [-1.95, 0], [-0.95, -0.12], [-1.7, 0], [-0.3, -0.06], [0.5, 0], [-0.52, 0.07], [0.42, 0]],
  bend: () => [[-0.62, 0], [1.02, 0], [0.12, 0], [-1.25, -0.06], [-0.2, 0], [-0.95, 0.1], [-0.35, 0], [-0.52, -0.05], [0.55, 0], [-0.52, 0.05], [0.55, 0]],
  sit: () => [[0, 0], [0.02, 0], [-0.05, 0], [-0.45, -0.05], [-0.75, 0], [-0.45, 0.05], [-0.75, 0], [-1.45, -0.08], [1.5, 0], [-1.45, 0.08], [1.5, 0]],
};
export const POSE_NAMES = Object.keys(POSES);

/** Somebody with the weapon in their coat, as the view of a match describes them. who: { hat, skin, color, team, wear, kit }, p: where they stand, yaw: where they look. */
export function atEase({ id = 0, color = 0, hat = 0, skin = 0, team = -1, wear = null, kit = NO_KIT, off = 0, clean = null }, { p = [0, 0, 0], yaw = 0, pose = 'stand', t = 1 } = {}) {
  const angles = (POSES[pose] || POSES.stand)(t);
  const turn = [];
  const joint = [];
  // From the hips outwards: whoever carries a part has been placed before it.
  for (const i of [2, 1, 0, 3, 4, 5, 6, 7, 8, 9, 10]) {
    const { parent, joint: j } = PARTS[i];
    const own = qMul(qX(angles[i][0]), qZ(angles[i][1]));
    turn[i] = parent < 0 ? qMul(qY(yaw), own) : qMul(turn[parent], own);
    if (parent < 0) joint[i] = [0, 0, 0];
    else { const d = qRot(turn[parent], j.map((v, k) => v - PARTS[parent].joint[k])); joint[i] = joint[parent].map((v, k) => v + d[k]); }
  }
  const at = (i, q) => { const d = qRot(turn[i], q.map((v, k) => v - PARTS[i].joint[k])); return joint[i].map((v, k) => v + d[k]); };
  // The lower foot is on the ground.
  const low = Math.min(...[8, 10].flatMap((i) => [[0, 0.17], [0, -0.07]].map(([, z]) => at(i, [PARTS[i].pos[0], 0, z])[1])));
  const pos = new Float32Array(33);
  const rot = new Float32Array(44);
  for (let i = 0; i < 11; i++) { const c = at(i, PARTS[i].pos); pos.set([c[0] + p[0], c[1] - low + p[1], c[2] + p[2]], i * 3); rot.set(turn[i], i * 4); }
  return {
    id, color, hat, skin, team, wear, kit, clean, worn: NO_KIT, off, pos, rot, yaw, away: true, hyped: 0, wounds: 0, mended: 0, gush: 0, hurt: new Float32Array(11), blood: 100, stamina: 100, charge: 0, w: 0, wp: [0, 1, 0], wq: [0, 0, 0, 1], vel: [0, 0, 0], arms: 3,
    alive: true, down: false, stun: false, guard: 0, strike: false, dash: false, protect: false, happy: true, dead: 0, look: [p[0] + Math.sin(yaw) * 4, 1.7, p[2] + Math.cos(yaw) * 4],
  };
}

/** The same kinds of light as in a match, so that the graphics card can use the programs it already has. */
function room(kit, renderer) {
  const { plain, mirror } = kit.level || {};
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog('#ffffff', 900, 1000);
  const sun = new THREE.DirectionalLight('#fff1de', plain ? 3 : 2.7);
  sun.position.set(-1.6, 3.4, 4);
  sun.castShadow = renderer.shadowMap.enabled;
  Object.assign(sun.shadow.camera, { left: -1.1, right: 1.1, top: 1.2, bottom: -1.3, near: 0.5, far: 9 });
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.02;
  sun.target.position.set(0, 1, 0);
  scene.add(sun, sun.target, new THREE.HemisphereLight('#e8efff', '#8d7f78', plain ? 2.2 : 1.15));
  const lamp = new THREE.PointLight('#dfe8ff', 9, 14, 1.6);
  lamp.position.set(1.9, 2.4, -1.8);
  if (!plain) scene.add(lamp);
  if (mirror) {
    const walls = new THREE.Scene();
    walls.background = new THREE.Color('#9aa1ad');
    const maker = new THREE.PMREMGenerator(renderer);
    scene.environment = maker.fromScene(walls, 0, 0.1, 10, { size: mirror }).texture;
    maker.dispose();
  }
  return { scene, sun };
}

export class Mirror {
  /** stage: whatever has a kit and a renderer, a Stage for example. canvas: where it is to be seen; without it there is a new one. */
  constructor({ kit, renderer }, canvas = document.createElement('canvas'), { width = 360, height = 640, quality = 'high' } = {}) {
    Object.assign(this, { kit, renderer, canvas, quality, view: null, who: null, yaw: 0.45, pose: 'stand', time: 0, ...room(kit, renderer) });
    canvas.width = width;
    canvas.height = height;
    this.paper = canvas.getContext('2d');
    this.target = new THREE.WebGLRenderTarget(width, height, { samples: 4 });
    this.target.texture.colorSpace = THREE.SRGBColorSpace;
    this.pixels = new Uint8Array(width * height * 4);
    this.picture = new ImageData(width, height);
    this.camera = new THREE.PerspectiveCamera(24, width / height, 0.5, 20);
    this.near = 0; // 0 = from head to foot, 1 = the head
  }

  show(who) {
    const old = this.who;
    this.who = { ...who };
    // Clothes change on the same person; who they are does not.
    if (this.view && ['hat', 'skin', 'color', 'team'].some((k) => old[k] !== who[k])) this.#clear();
  }

  turn(yaw) { this.yaw = yaw; }

  draw(dt = 1 / 60) {
    if (!this.who) return;
    this.time += dt;
    const f = atEase(this.who, { yaw: this.yaw, pose: this.pose, t: this.time });
    if (!this.view) this.scene.add((this.view = new PersonView(this.kit, f, { quality: this.quality })).group);
    this.view.update(f, { dt, time: this.time, ground: null });
    const { camera, renderer, target, kit, near } = this;
    const middle = 1.0 + 0.72 * near;
    camera.position.set(0, middle + 0.12, 5.1 - 3.2 * near);
    camera.lookAt(0, middle, 0);
    const before = { target: renderer.getRenderTarget(), color: renderer.getClearColor(new THREE.Color()), alpha: renderer.getClearAlpha(), auto: renderer.autoClear, pixel: kit.pixel.value };
    kit.pixel.value = (Math.tan((camera.fov * Math.PI) / 360) * 2) / target.height;
    renderer.setRenderTarget(target);
    renderer.setClearColor(0x000000, 0);
    renderer.autoClear = true;
    renderer.render(this.scene, camera);
    renderer.readRenderTargetPixels(target, 0, 0, target.width, target.height, this.pixels);
    renderer.setRenderTarget(before.target);
    renderer.setClearColor(before.color, before.alpha);
    renderer.autoClear = before.auto;
    kit.pixel.value = before.pixel;
    // The picture comes out of the graphics card upside down.
    const line = target.width * 4;
    for (let y = 0; y < target.height; y++) this.picture.data.set(this.pixels.subarray((target.height - 1 - y) * line, (target.height - y) * line), y * line);
    this.paper.putImageData(this.picture, 0, 0);
  }

  #clear() {
    if (!this.view) return;
    this.scene.remove(this.view.group);
    this.view.dispose();
    this.view = null;
  }

  dispose() {
    this.#clear();
    this.target.dispose();
    this.sun.shadow.map?.dispose();
    this.scene.environment?.dispose();
  }
}
