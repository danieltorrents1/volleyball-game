// The chart of the body: "What happened to you" after a match and "What hurts" in the help. A body to turn with the mouse or a
// finger, in five layers, with a number at every injury; a click on one goes there and says what it does in the fight.
//
//   const chart = new BodyChart({ title, empty });   put chart.node anywhere
//   chart.set(harm.list)                      lines made by injured() and severed() in anatomy-words.js
//
// It draws only while it can be seen and something moves, and lets go of its canvas when it is put away.
import * as THREE from '../vendor/three.module.min.js';
import { PARTS } from '../../shared/constants.js';
import { Choice, bonesAtRest, insideMaterial, loadAnatomy } from './anatomy-model.js';
import { choice, el, setClass, show } from './dom.js';

const LAYERS = {
  skin: { name: 'Skin', kinds: ['skin'] },
  muscles: { name: 'Muscles', kinds: ['muscle', 'tendon', 'bone'] },
  vessels: { name: 'Vessels', kinds: ['vessel', 'bone'], keys: ['heart'] },
  organs: { name: 'Organs', kinds: ['organ', 'vessel', 'bone'], without: ['upperRibs', 'lowerRibs', 'breastbone', 'ribGristle', 'bellyMuscles'] },
  bones: { name: 'Bones', kinds: ['bone'] },
};
const BEST = { bone: 'bones', organ: 'organs', vessel: 'vessels', tendon: 'muscles', muscle: 'muscles', cut: 'muscles' };
const FOV = 24;
const WHOLE = { y: 0.88, far: 4.7 }; // where the camera looks and from how far, to see all of the body
const CLOSE = 1.9;
const TAU = Math.PI * 2;

let styled = false;
function style() {
  if (styled) return;
  styled = true;
  document.head.append(el('link', { rel: 'stylesheet', href: new URL('../anatomy.css', import.meta.url).href }));
}

export class BodyChart {
  constructor({ title = 'What happened to you', empty = 'Not a scratch. Nobody got through to anything that matters.' } = {}) {
    style();
    this.layer = 'bones';
    this.picked = -1;
    this.lines = [];
    this.yaw = this.toYaw = 0;
    this.y = this.toY = WHOLE.y;
    this.x = this.toX = 0;
    this.far = this.toFar = WHOLE.far;
    this.canvas = el('canvas', { 'aria-label': 'A body to turn' });
    this.pins = el('div.pins');
    this.wait = el('p.wait', null, 'One moment');
    this.view = el('div.body', null, this.canvas, this.pins, this.wait);
    this.tabs = choice({ label: 'Layer', choices: Object.entries(LAYERS).map(([k, l]) => [k, l.name]), value: this.layer, onpick: (k) => this.#show(k), cls: 'layers' });
    this.list = el('ol');
    this.empty = el('p.blurb', null, empty);
    this.node = el('section.anatomy', { 'aria-label': title }, el('h3', null, title), el('div.split', null, el('div.side', null, this.view, this.tabs.node), el('div.what', null, this.empty, this.list)));
    this.#turning();
    // Starts when it comes into sight and stops when it goes, whoever put it there.
    new IntersectionObserver((all) => (all[all.length - 1].isIntersecting ? this.#open() : this.#close())).observe(this.view);
    new ResizeObserver(() => this.#ask()).observe(this.view);
  }

  set(lines) {
    if (lines === this.lines && lines.length === this.rows?.length) return;
    this.lines = lines;
    this.rows = lines.map((l, i) => {
      const button = el('button', { onclick: () => this.pick(i) }, el('b', null, l.title), el('small', null, l.plain), el('span', null, l.does));
      return el('li', null, button);
    });
    this.list.replaceChildren(...this.rows);
    this.dots = lines.map((l, i) => el('button', { onclick: () => this.pick(i), title: l.title, 'aria-label': l.title }, String(i + 1)));
    this.pins.replaceChildren(...this.dots);
    show(this.empty, !lines.length);
    this.picked = -1;
    this.#frame(null);
    this.#fill();
  }

  /** Goes to an injury; the same one again goes back to the whole body. */
  pick(i) {
    const l = this.lines[i];
    if (!l) return;
    this.picked = this.picked === i ? -1 : i;
    this.rows.forEach((r, k) => setClass(r, 'on', k === this.picked));
    this.dots.forEach((d, k) => setClass(d, 'on', k === this.picked));
    if (this.picked < 0) this.#frame(null);
    else {
      this.layer = BEST[l.what];
      this.tabs.set(this.layer);
      this.#frame(l);
    }
    this.#fill();
  }

  #frame(l) {
    this.toY = l ? l.at[1] : WHOLE.y;
    this.toX = l ? l.at[0] * 0.8 : 0;
    this.toFar = l ? CLOSE : WHOLE.far;
    if (l) {
      const want = Math.atan2(l.at[0], l.at[2] + 0.05) * 0.8;
      // The short way round.
      this.toYaw = this.yaw + ((((want - this.yaw) % TAU) + TAU * 1.5) % TAU) - Math.PI;
    }
    this.#ask();
  }

  #show(layer) {
    this.layer = layer;
    this.#fill();
  }

  #turning() {
    const v = this.view;
    let last = null;
    v.onpointerdown = (e) => {
      if (e.target.closest('button')) return;
      last = [e.clientX, e.clientY];
      v.setPointerCapture(e.pointerId);
    };
    v.onpointermove = (e) => {
      if (!last) return;
      this.toYaw = this.yaw -= (e.clientX - last[0]) * 0.011;
      if (this.toFar < WHOLE.far) this.toY = this.y = Math.min(1.75, Math.max(0.1, this.y + (e.clientY - last[1]) * 0.0022));
      last = [e.clientX, e.clientY];
      this.#ask();
    };
    v.onpointerup = v.onpointercancel = () => { last = null; };
    v.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.toFar = Math.min(WHOLE.far, Math.max(1.1, this.toFar * (1 + Math.sign(e.deltaY) * 0.12)));
      if (this.toFar === WHOLE.far) this.#frame(null);
      this.#ask();
    }, { passive: false });
  }

  async #open() {
    if (this.renderer || this.opening) return;
    this.opening = true;
    let model = null;
    try {
      model = await loadAnatomy();
    } catch {
      this.wait.textContent = 'The picture did not load. The list still tells it all.';
    }
    this.opening = false;
    if (!model || !this.view.isConnected || this.renderer) return;
    this.wait.hidden = true;
    this.model = model;
    const { pos: at, rot: turn } = bonesAtRest();
    const make = (o) => new Choice(model, insideMaterial(model.map, { at, turn }, o));
    this.main = make({});
    this.ghost = make({ side: THREE.BackSide });
    this.ghost.mesh.material.uniforms.alpha.value = 0.16;
    this.ghost.mesh.material.depthWrite = false;
    this.ghost.mesh.renderOrder = -1;
    this.hot = make({});
    this.hot.mesh.material.uniforms.glow.value = 1.5;
    this.scene = new THREE.Scene();
    this.scene.add(this.main.mesh, this.ghost.mesh, this.hot.mesh);
    this.camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 20);
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true });
    this.#fill();
  }

  #close() {
    if (!this.renderer) return;
    cancelAnimationFrame(this.asked);
    this.asked = 0;
    for (const c of [this.main, this.ghost, this.hot]) c.mesh.material.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer = null;
    // A canvas that has lost its context cannot be used again.
    const fresh = this.canvas.cloneNode();
    this.canvas.replaceWith(fresh);
    this.canvas = fresh;
  }

  /** Puts the pieces of this layer into the picture. */
  #fill() {
    if (!this.renderer) return;
    const { kinds, keys = [], without = [] } = LAYERS[this.layer];
    const line = this.lines[this.picked];
    const chosen = line && line.id >= 0 ? line.id : -2;
    const { pieces } = this.model;
    // What was cut off is not there, once one looks at the cut.
    const lost = line?.what === 'cut' ? line.part : -1;
    const there = (p) => {
      for (let i = p.part; i >= 0; i = PARTS[i].parent) if (i === lost) return false;
      return true;
    };
    this.main.show(pieces.filter((p) => p.id !== chosen && there(p) && (kinds.includes(p.kind) || keys.includes(p.key)) && !without.includes(p.key)));
    this.hot.show(pieces.filter((p) => p.id === chosen));
    this.ghost.show(this.layer === 'skin' ? [] : pieces.filter((p) => p.key === 'skin'));
    this.main.mesh.material.uniforms.dim.value = this.hot.mesh.visible ? 0.75 : 1;
    this.#ask();
  }

  #ask() {
    if (!this.renderer || this.asked) return;
    this.asked = requestAnimationFrame((t) => {
      this.asked = 0;
      this.#draw(t);
    });
  }

  #draw(t) {
    const { clientWidth: w, clientHeight: h } = this.view;
    if (!w || !h) return;
    const dt = Math.min(0.05, (t - (this.last ?? t)) / 1000) || 0.016;
    this.last = t;
    const k = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 1 - Math.exp(-dt * 9);
    let moves = false;
    for (const [now, to] of [['yaw', 'toYaw'], ['y', 'toY'], ['x', 'toX'], ['far', 'toFar']]) {
      const d = this[to] - this[now];
      if (Math.abs(d) > 0.002) moves = true;
      this[now] = Math.abs(d) > 0.002 ? this[now] + d * k : this[to];
    }
    const px = Math.min(devicePixelRatio || 1, 2);
    if (this.w !== w || this.h !== h || this.px !== px || this.canvas.width !== Math.floor(w * px)) {
      Object.assign(this, { w, h, px });
      this.renderer.setPixelRatio(px);
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    }
    const far = this.far * Math.max(1, 0.5 / this.camera.aspect);
    const { camera } = this;
    camera.position.set(this.x + Math.sin(this.yaw) * far, this.y, Math.cos(this.yaw) * far);
    camera.lookAt(this.x, this.y, 0);
    this.renderer.render(this.scene, camera);
    const v = (this.v ??= new THREE.Vector3());
    this.lines.forEach((l, i) => {
      // Beside the thing itself, on the outside of the body, so that the number does not hide it.
      v.set(...l.at).project(camera);
      const back = l.at[0] * Math.sin(this.yaw) + l.at[2] * Math.cos(this.yaw) < -0.03;
      const dot = this.dots[i];
      setClass(dot, 'back', back);
      dot.style.transform = `translate(${((v.x * 0.5 + 0.5) * w).toFixed(1)}px, ${((0.5 - v.y * 0.5) * h).toFixed(1)}px)`;
    });
    if (moves) this.#ask();
  }
}
