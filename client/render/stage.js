// Owns the WebGL canvas: loads arenas, keeps one model per fighter and weapon, and draws a `view`.
import { MAPS } from '../../shared/maps.js';
import { WEAPON_LIST } from '../../shared/weapons.js';
import { Kit, THREE } from './kit.js';
import { ARENAS } from './arenas/index.js';
import { BirdView, FighterView } from './fighters.js';
import { animateWeapon, weaponMesh } from './weapons.js';
import { Pads } from './pads.js';
import { Fx } from './fx.js';

const QUALITY = {
  high: { dpr: 2, shadow: 2048, msaa: true },
  medium: { dpr: 1.6, shadow: 1024, msaa: true },
  low: { dpr: 1.15, shadow: 0, msaa: false },
};

const NO_SHIFT = [0, 0];
const LENS = 0.85; // metres: whatever is nearer to the camera than this would only be in the way

const near = (p, q, k) => Math.hypot(p[0] - q[k], p[1] - q[k + 1], p[2] - q[k + 2]) < LENS;

export class Stage {
  constructor(canvas, { quality = 'high', gore = 'red', dpr = null } = {}) {
    this.q = QUALITY[quality] || QUALITY.high;
    this.quality = quality;
    this.gore = gore;
    this.maxDpr = dpr || Math.min(globalThis.devicePixelRatio || 1, this.q.dpr);
    this.scale = 1;
    const r = new THREE.WebGLRenderer({ canvas, antialias: this.q.msaa, powerPreference: 'high-performance', stencil: false });
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.NoToneMapping;
    r.shadowMap.enabled = this.q.shadow > 0;
    r.shadowMap.type = THREE.PCFShadowMap;
    this.renderer = r;
    this.kit = new Kit();
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog('#223', 20, 80);
    this.camera = new THREE.PerspectiveCamera(50, 1, 0.08, 400);
    this.scene.add(this.camera);

    this.sun = new THREE.DirectionalLight('#ffffff', 2.4);
    this.sun.castShadow = this.q.shadow > 0;
    this.sun.shadow.mapSize.set(this.q.shadow || 256, this.q.shadow || 256);
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.045;
    this.sun.shadow.radius = 2;
    this.hemi = new THREE.HemisphereLight('#cfe0ff', '#40364a', 1.6);
    this.flashLight = new THREE.PointLight('#ffd28a', 0, 14, 1.6);
    this.scene.add(this.sun, this.sun.target, this.hemi, this.flashLight);
    this.flashLeft = 0;
    this.flashTime = 1;
    this.flashPower = 0;

    this.arenas = new Map();
    this.arena = null;
    this.views = new Map(); // fighter id -> FighterView
    this.held = new Map(); // fighter id -> {w, obj}
    this.loose = new Map(); // item id -> {w, obj}
    this.birds = new Map(); // player id -> BirdView
    this.pads = new Pads({ kit: this.kit, scene: this.scene });
    this.fx = new Fx({ kit: this.kit, scene: this.scene, stage: this, gore });
    this.resize(canvas.clientWidth || canvas.width, canvas.clientHeight || canvas.height);
  }

  resize(w, h) {
    this.w = Math.max(1, w);
    this.h = Math.max(1, h);
    this.renderer.setPixelRatio(this.maxDpr * this.scale);
    this.renderer.setSize(this.w, this.h, false);
    this.camera.aspect = this.w / this.h;
    this.shiftX = null; // the lens has to be set again
  }

  has(key) {
    return this.arenas.has(key);
  }

  /** Builds an arena ahead of time. Takes a second or so on a phone, and nothing else happens meanwhile. */
  prepare(key) {
    let a = this.arenas.get(key);
    if (!a) {
      a = { key, light: {}, ...ARENAS[key](this.kit, MAPS[key] || MAPS.pub, { quality: this.quality }) };
      a.group.name = key;
      this.arenas.set(key, a);
    }
    return a;
  }

  /** What comes out when somebody is hit: 'red', 'confetti' or 'off'. */
  setGore(gore) {
    if (gore === this.gore) return;
    this.gore = gore;
    this.fx.gore.mode = gore;
    this.fx.gore.reset();
    for (const v of this.views.values()) v.look = null; // dressed again in the next frame
  }

  /** Shows an arena by key, building it the first time. 'studio' is a plain floor for the bench. */
  setMap(key) {
    if (this.arena?.key === key) return this.arena;
    if (this.arena) this.scene.remove(this.arena.group);
    const a = this.prepare(key);
    this.arena = a;
    this.scene.add(a.group);
    const L = a.light;
    this.sun.color.set(L.sun?.color || '#ffffff');
    this.sun.intensity = L.sun?.power ?? 2.4;
    this.sunFrom = new THREE.Vector3(...(L.sun?.from || [5, 10, 4])).normalize();
    this.hemi.color.set(L.sky?.top || '#cfe0ff');
    this.hemi.groundColor.set(L.sky?.ground || '#40364a');
    this.hemi.intensity = L.sky?.power ?? 1.6;
    this.scene.fog.color.set(L.fog?.color || '#223');
    this.scene.fog.near = L.fog?.near ?? 20;
    this.scene.fog.far = L.fog?.far ?? 80;
    this.scene.background = new THREE.Color(L.background || L.fog?.color || '#223');
    this.fx.reset();
    return a;
  }

  /** A brief burst of light at p, for muzzle flashes and explosions. */
  flash(p, color = '#ffd28a', power = 40, seconds = 0.08) {
    this.flashLight.position.set(p[0], p[1], p[2]);
    this.flashLight.color.set(color);
    this.flashPower = power;
    this.flashLeft = this.flashTime = seconds;
  }

  event(e, view) {
    this.fx.event(e, view);
    for (const v of this.views.values()) v.event?.(e);
    this.arena?.event?.(e, view);
  }

  /** Hides the walls (and whatever hangs on them) that stand between the camera and the room. */
  #openSides(p) {
    for (const s of this.arena.sides || []) s.group.visible = p[0] * s.n[0] + p[1] * s.n[1] + p[2] * s.n[2] < s.d;
  }

  #weapon(map, id, w) {
    let slot = map.get(id);
    if (!slot || slot.w !== w) {
      if (slot) this.scene.remove(slot.obj);
      slot = { w, obj: weaponMesh(this.kit, WEAPON_LIST[w].key) };
      this.scene.add(slot.obj);
      map.set(id, slot);
    }
    return slot.obj;
  }

  /** Draws one frame. cam = {p: [x,y,z], look: [x,y,z], fov, roll, shift: [x, y]}. */
  draw(view, cam) {
    const { camera, scene } = this;
    if (view.map) this.setMap(view.map);
    camera.position.set(...cam.p);
    camera.up.set(0, 1, 0);
    camera.lookAt(cam.look[0], cam.look[1], cam.look[2]);
    const shake = this.fx.shake;
    camera.position.x += shake.x;
    camera.position.y += shake.y;
    camera.position.z += shake.z;
    if (cam.roll || shake.roll) camera.rotateZ((cam.roll || 0) + shake.roll);
    const [sx, sy] = cam.shift || NO_SHIFT;
    if ((cam.fov && camera.fov !== cam.fov) || this.shiftX !== sx || this.shiftY !== sy) {
      camera.fov = cam.fov || camera.fov;
      camera.updateProjectionMatrix();
      // Slides the finished picture, as a view camera does: 1 = half a screen to the right or up.
      camera.projectionMatrix.elements[8] = -sx;
      camera.projectionMatrix.elements[9] = -sy;
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
      this.shiftX = sx;
      this.shiftY = sy;
    }
    // World units per pixel at one metre, for outline widths.
    this.kit.pixel.value = (2 * Math.tan((camera.fov * Math.PI) / 360)) / (this.h * Math.max(1, this.maxDpr * this.scale * 0.75));

    const seen = new Set();
    for (const f of view.fighters) {
      seen.add(f.id);
      let v = this.views.get(f.id);
      const look = `${f.color},${f.hat},${f.skin},${f.team}`;
      if (!v || v.look !== look) {
        if (v) {
          scene.remove(v.group);
          v.dispose();
        }
        v = new FighterView(this.kit, f, { gore: this.gore, quality: this.quality });
        v.look = look;
        this.views.set(f.id, v);
        scene.add(v.group);
      }
      v.update(f, view);
      const obj = this.#weapon(this.held, f.id, f.w);
      v.group.visible = f.me || !near(cam.p, f.pos, 6) && !near(cam.p, f.pos, 0);
      obj.visible = f.w > 0 && f.alive && v.group.visible;
      if (obj.visible) {
        obj.position.set(f.wp[0], f.wp[1], f.wp[2]);
        obj.quaternion.set(f.wq[0], f.wq[1], f.wq[2], f.wq[3]);
        animateWeapon(obj, { key: WEAPON_LIST[f.w].key, held: true, f, view });
      }
    }
    for (const [id, v] of this.views) {
      if (seen.has(id)) continue;
      scene.remove(v.group);
      v.dispose();
      this.views.delete(id);
      const h = this.held.get(id);
      if (h) scene.remove(h.obj);
      this.held.delete(id);
    }

    const items = new Set();
    for (const it of view.items) {
      items.add(it.id);
      const obj = this.#weapon(this.loose, it.id, it.w);
      obj.position.set(it.p[0], it.p[1], it.p[2]);
      obj.quaternion.set(it.q[0], it.q[1], it.q[2], it.q[3]);
      obj.visible = !near(cam.p, it.p, 0);
      animateWeapon(obj, { key: WEAPON_LIST[it.w].key, held: false, item: it, view });
    }
    for (const [id, slot] of this.loose) {
      if (items.has(id)) continue;
      scene.remove(slot.obj);
      this.loose.delete(id);
    }

    const birds = new Set();
    for (const b of view.birds) {
      birds.add(b.pid);
      let v = this.birds.get(b.pid);
      if (!v) {
        v = new BirdView(this.kit, b);
        this.birds.set(b.pid, v);
        scene.add(v.group);
      }
      v.update(b, view);
    }
    for (const [pid, v] of this.birds) {
      if (birds.has(pid)) continue;
      scene.remove(v.group);
      v.dispose();
      this.birds.delete(pid);
    }

    this.pads.update(view, camera);
    this.arena.update?.(view.t, view.dt, view);
    this.#openSides(cam.p);
    this.fx.update(view, camera);

    // The shadow map follows the action, moving in whole texels so edges do not crawl.
    if (this.sun.castShadow) {
      const span = Math.min(this.arena.light.shadowSpan ?? 10, 16);
      const s = this.sun.shadow.camera;
      if (s.right !== span) {
        s.left = s.bottom = -span;
        s.right = s.top = span;
        s.near = 0.5;
        s.far = 60;
        s.updateProjectionMatrix();
      }
      const step = (span * 2) / this.sun.shadow.mapSize.x;
      const fx = Math.round(cam.look[0] / step) * step;
      const fz = Math.round(cam.look[2] / step) * step;
      this.sun.target.position.set(fx, 0, fz);
      this.sun.position.set(fx, 0, fz).addScaledVector(this.sunFrom, 30);
    } else {
      this.sun.position.copy(this.sunFrom).multiplyScalar(30);
      this.sun.target.position.set(0, 0, 0);
    }
    if (this.flashLeft > 0) {
      this.flashLight.intensity = this.flashPower * (this.flashLeft / this.flashTime);
      this.flashLeft -= view.dt;
    } else this.flashLight.intensity = 0;

    this.renderer.render(scene, camera);
  }
}
