// For half a second after a blow that breaks, severs or opens something, one sees what it did: through the clothes, the bones and
// organs round the place, and the thing itself broken, with its name. Only for blows the player gave or took, not more often than every two
// seconds, and never in the way: a window of a hand's breadths round the wound, drawn over everything else.
//
//   const xray = new XRay({ scene, renderer, quality, level });   xray.on = false switches it off
//   xray.level = 'real' | 'mild' | 'off'   as in client/render/blood/index.js: without blood it shows the bones only
//   xray.prepare();              fetch the model while there is time (otherwise the first injury does it, and shows nothing yet)
//   xray.flash(person, e, view)  for events with k 'injury'; person is the renderer's own and not needed: the view says where everybody is
//   xray.update(dt, view, camera)
//
// Cost while it shows: five draw calls and at most 40,000 triangles. On `low` only the bones and what was hit.
// On Roblox the same meshes are welded to the victim's limbs for that half second (see docs/ROBLOX.md): a Highlight instead of
// the glow, a ViewportFrame or AlwaysOnTop instead of the depth trick, a BillboardGui for the name.
import * as THREE from '../vendor/three.module.min.js';
import { INSIDES, insideName } from '../../shared/anatomy.js';
import { PARTS } from '../../shared/constants.js';
import { Broken } from '../ui/anatomy-break.js';
import { Choice, bonesAtRest, insideMaterial, loadAnatomy } from '../ui/anatomy-model.js';
import { plainly, verdict } from '../ui/anatomy-words.js';

const SHOWN = 0.62; // seconds, of which
const COMES = 0.05; // it takes this long to appear
const GOES = 0.2; // and to fade
const REST = 2; // seconds before the next one
const REACH = { limb: 0.3, trunk: 0.27 }; // metres round the wound
const DROPS = 48;
const RIBCAGE = new Set(['upperRibs', 'lowerRibs', 'ribGristle', 'breastbone']);

const DROP_VERTEX = `
uniform vec3 from;
uniform vec3 way;
uniform float time;
uniform float front;
uniform float size;
attribute vec4 own; // spread x, y, z, and when it leaves
varying float vLife;
void main() {
  float t = time - own.w;
  vec3 p = from + (way * (1.0 + own.x * 0.3) + own.xyz * 0.28) * t + vec3(0.0, -4.9, 0.0) * t * t;
  vLife = t < 0.0 ? 0.0 : 1.0 - t * 2.2;
  vec4 eye = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * eye;
  gl_Position.z = gl_Position.w * (-0.99 + 0.1 * clamp(0.5 + (-eye.z - front) * 0.5, 0.0, 1.0));
  gl_PointSize = size * (0.45 + 0.55 * fract(own.w * 91.0 + own.x)) / -eye.z;
}`;
const DROP_FRAGMENT = `
uniform float alpha;
varying float vLife;
void main() {
  vec2 d = gl_PointCoord - 0.5;
  float r = dot(d, d);
  if (r > 0.25 || vLife <= 0.0) discard;
  gl_FragColor = vec4(vec3(0.2, 0.003, 0.004) * (1.3 - r * 3.5), alpha * min(1.0, vLife * 3.0));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class XRay {
  constructor({ scene, renderer, quality = 'medium', level = 'real' }) {
    Object.assign(this, { scene, renderer, quality, level });
    this.on = true;
    this.left = 0;
    this.wait = 0;
    this.group = null;
  }

  /** Loads the model and has its shaders compiled. */
  async prepare() {
    if (this.group || this.loading) return;
    this.loading = true;
    try {
      this.#build(await loadAnatomy());
    } catch (e) {
      console.warn('No X-ray:', e.message); // the fight goes on without it
    }
    this.loading = false;
  }

  #build(model) {
    this.model = model;
    const { pos, rot } = bonesAtRest();
    Object.assign(this, { pos, rot });
    const places = { at: pos, turn: rot };
    // Flesh only where one looks at it from inside: the far wall of a body that has been opened, always behind the bones.
    this.flesh = new Choice(model, insideMaterial(model.map, places, { side: THREE.BackSide, layer: 0.1 }));
    this.inner = new Choice(model, insideMaterial(model.map, places));
    this.hit = new Broken(model, insideMaterial(model.map, places, { broken: true }));
    this.mats = [this.flesh.mesh.material, this.inner.mesh.material, this.hit.mesh.material];

    const own = new Float32Array(DROPS * 4);
    for (let i = 0; i < DROPS; i++) {
      const a = i * 2.4; // the golden angle: spread evenly, the same every time
      const r = Math.sqrt((i + 0.5) / DROPS);
      own.set([Math.cos(a) * r, Math.sin(i * 1.7) * 0.6, Math.sin(a) * r, Math.floor(i / 16) * 0.15 + (i % 16) * 0.006], i * 4);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(DROPS * 3), 3));
    g.setAttribute('own', new THREE.BufferAttribute(own, 4));
    this.drops = new THREE.Points(g, new THREE.ShaderMaterial({
      vertexShader: DROP_VERTEX, fragmentShader: DROP_FRAGMENT, transparent: true, depthWrite: false,
      uniforms: { from: { value: new THREE.Vector3() }, way: { value: new THREE.Vector3() }, time: { value: 0 }, front: { value: 1 }, size: { value: 10 }, alpha: { value: 1 } },
    }));
    this.drops.frustumCulled = false;

    this.canvas = document.createElement('canvas');
    this.canvas.width = 640;
    this.canvas.height = 176;
    this.words = new THREE.CanvasTexture(this.canvas);
    this.words.colorSpace = THREE.SRGBColorSpace;
    this.words.generateMipmaps = false;
    this.words.minFilter = THREE.LinearFilter;
    this.name = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.words, sizeAttenuation: false, depthTest: false, depthWrite: false, toneMapped: false, fog: false }));

    this.group = new THREE.Group();
    this.group.name = 'xray';
    [this.flesh.mesh, this.inner.mesh, this.hit.mesh, this.drops, this.name].forEach((o, i) => {
      o.renderOrder = 900 + i;
      o.castShadow = o.receiveShadow = false;
      this.group.add(o);
    });
    this.scene.add(this.group);
    this.renderer.compile?.(this.group, new THREE.PerspectiveCamera(), this.scene);
    this.group.visible = false;
    // Once through the arithmetic, so that the first real blow does not have to wait for it.
    for (const [key, how] of [['tibia', 'bone'], ['lowerRibs', 'bone'], ['achilles', 'tendon'], ['femoral', 'vessel']]) {
      const piece = model.pieces.find((p) => p.key === key);
      for (let n = 0; n < 3; n++) this.hit.take(piece, piece.mid.map((v) => v + 0.03), how);
    }
  }

  flash(person, e, view) {
    if (!this.on || this.wait > 0 || e.k !== 'injury' || e.s || e.o === undefined || e.o < 0) return;
    const mine = (id) => view.fighters.some((f) => f.me && f.id === id);
    if (!mine(e.f) && !mine(e.by)) return;
    if (!this.group) {
      this.prepare();
      return;
    }
    const f = view.fighters.find((x) => x.id === e.f);
    const o = INSIDES[e.o];
    if (!f || !o) return;
    this.#place(f);
    // Long things such as arteries come in several pieces: the one that was struck.
    const struck = new THREE.Vector3(...e.p);
    const far = (p) => this.#world(new THREE.Vector3(...p.mid), p.part, new THREE.Vector3()).distanceTo(struck) - p.r;
    const [piece] = this.model.pieces.filter((p) => p.id === e.o).sort((a, b) => far(a) - far(b));
    if (!piece) return;

    // The place of the blow in the axes of the part that holds the thing.
    const turn = new THREE.Quaternion().fromArray(this.rot, piece.part * 4);
    const point = struck.sub(new THREE.Vector3().fromArray(this.pos, piece.part * 3)).applyQuaternion(turn.clone().invert());
    const { at, axis } = this.hit.take(piece, point.toArray(), o.what);
    this.victim = e.f;
    this.piece = piece;
    this.at = new THREE.Vector3(...at);
    this.way = this.at.clone().sub(point).multiplyScalar(-1).setLength(0.75).addScaledVector(new THREE.Vector3(...axis), 0.35);

    const low = this.quality === 'low';
    const bare = this.level !== 'real' && this.level !== 'red'; // no flesh for those who asked for none
    const reach = piece.part < 3 ? REACH.trunk : REACH.limb;
    const centre = this.#world(this.at, piece.part, new THREE.Vector3());
    const open = o.what === 'organ' || o.what === 'vessel'; // what lies under the ribs is seen through a gap in them
    const near = this.model.pieces.filter((p) => {
      if (p === piece || p.kind === 'skin' || gone(p.part, f.off)) return false;
      if (open && piece.part < 3 && RIBCAGE.has(p.key)) return false;
      return this.#world(new THREE.Vector3(...p.mid), p.part, new THREE.Vector3()).distanceTo(centre) < p.r + reach;
    });
    this.inner.show(near.filter((p) => p.kind !== 'muscle' && (!(low || bare) || p.kind === 'bone')));
    this.flesh.show(low || bare ? [] : near.filter((p) => p.kind === 'muscle'));
    this.window = reach;
    this.hole = o.what === 'organ' ? 0.024 : 0;
    this.drops.visible = !low && !bare && (open || o.what === 'tendon');
    this.gush = o.what === 'vessel' ? 1.6 : 0.6;
    this.#write(insideName(e.o), verdict(o), plainly(e.o));
    this.left = SHOWN;
    this.wait = REST;
    this.group.visible = true;
  }

  /** Where the victim's parts are now. */
  #place(f) {
    this.pos.set(f.pos);
    this.rot.set(f.rot);
  }

  #world(v, part, out) {
    const { pos, rot } = this;
    const q = this.q ??= new THREE.Quaternion();
    return out.copy(v).applyQuaternion(q.fromArray(rot, part * 4)).add((this.v ??= new THREE.Vector3()).fromArray(pos, part * 3));
  }

  /** Every frame; does nothing while nothing shows. */
  update(dt, view, camera) {
    if (this.wait > 0) this.wait -= dt;
    if (this.left <= 0) return;
    this.left -= dt;
    const f = view.fighters.find((x) => x.id === this.victim);
    if (this.left <= 0 || !f || !this.on) {
      this.left = 0;
      this.group.visible = false;
      return;
    }
    this.#place(f);
    const age = SHOWN - this.left;
    const alpha = Math.min(1, age / COMES, this.left / GOES);
    const centre = this.#world(this.at, this.piece.part, (this.centre ??= new THREE.Vector3()));
    camera.updateMatrixWorld(); // the stage moves it after the last picture
    const front = -(this.eye ??= new THREE.Vector3()).copy(centre).applyMatrix4(camera.matrixWorldInverse).z;
    const opened = Math.min(1, age / 0.09);
    for (const m of this.mats) {
      const u = m.uniforms;
      u.front.value = front;
      u.window.value.set(centre.x, centre.y, centre.z, this.window);
      u.alpha.value = alpha;
    }
    const u = this.hit.mesh.material.uniforms;
    u.open.value = opened * (2 - opened);
    u.glow.value = 0.35 + 0.65 * Math.max(0, 1 - age / 0.3);
    if (this.hole) u.hole.value.set(centre.x, centre.y, centre.z, this.hole * opened);
    else u.hole.value.w = 0;
    if (this.drops.visible) {
      const d = this.drops.material.uniforms;
      d.from.value.copy(centre);
      d.way.value.copy(this.way).applyQuaternion(this.q.fromArray(this.rot, this.piece.part * 4)).multiplyScalar(this.gush);
      d.time.value = age;
      d.front.value = front;
      d.alpha.value = alpha;
      d.size.value = 0.0085 * this.renderer.domElement.height / (2 * Math.tan((camera.fov * Math.PI) / 360));
    }
    // The name keeps its size on the screen and stays on it: to the left of the wound when that is far right.
    const x = (this.on2d ??= new THREE.Vector3()).copy(centre).project(camera).x;
    const flip = x > 0.35;
    if (flip !== this.flipped) this.#draw(flip);
    const h = this.renderer.domElement.clientHeight || this.renderer.domElement.height;
    const tall = Math.max(58, Math.min(110, h * 0.11));
    const s = (tall / h) * 2 * Math.tan((camera.fov * Math.PI) / 360);
    this.name.position.copy(centre);
    this.name.scale.set((s * this.canvas.width) / this.canvas.height, s, 1);
    this.name.center.set(flip ? 1 - 8 / 640 : 8 / 640, 8 / 176);
    this.name.material.opacity = alpha;
  }

  #write(name, what, plain) {
    this.text = [`${name}, ${what}`, plain.charAt(0).toUpperCase() + plain.slice(1)];
    this.flipped = null;
  }

  /** The label with its pointer, whose tip sits in the lower corner. */
  #draw(flip) {
    this.flipped = flip;
    const { width: w, height: h } = this.canvas;
    const c = this.canvas.getContext('2d');
    c.clearRect(0, 0, w, h);
    const x = (v) => (flip ? w - v : v);
    c.lineJoin = 'round';
    for (const [style, wide] of [['rgba(10,8,8,.75)', 8], ['#f4efe6', 3]]) {
      c.strokeStyle = style;
      c.lineWidth = wide;
      c.beginPath();
      c.moveTo(x(8), h - 8);
      c.lineTo(x(66), 92);
      c.lineTo(x(84), 92);
      c.stroke();
    }
    c.textAlign = flip ? 'right' : 'left';
    c.textBaseline = 'alphabetic';
    const [big, small] = this.text;
    let size = 50;
    const face = '"Archivo Narrow", "Arial Narrow", sans-serif';
    do c.font = `700 ${size}px ${face}`; while (c.measureText(big).width > w - 110 && (size -= 3) > 26);
    c.lineWidth = 7;
    c.strokeStyle = 'rgba(10,8,8,.8)';
    c.strokeText(big, x(94), 78);
    c.fillStyle = '#ffffff';
    c.fillText(big, x(94), 78);
    c.font = `600 32px ${face}`;
    c.strokeText(small, x(94), 118);
    c.fillStyle = '#ffb9a6';
    c.fillText(small, x(94), 118);
    this.words.needsUpdate = true;
  }
}

/** Is this part, or one it hangs on, cut off? off: a bit for every part. */
function gone(part, off) {
  for (let p = part; p >= 0; p = PARTS[p].parent) if (off & (1 << p)) return true;
  return false;
}
