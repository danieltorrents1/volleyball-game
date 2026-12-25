// Owns the WebGL canvas: loads arenas, keeps one model per fighter and weapon, and draws a `view`.
import { MAPS } from '../../shared/maps.js';
import { WEAPON_LIST } from '../../shared/weapons.js';
import { Kit, THREE } from './kit.js';
import { ARENAS } from './arenas/index.js';
import { BirdView, PersonView, loadLook, wardrobe } from './people.js';
import { animateWeapon, weaponMesh } from './weapons.js';
import { Pads } from './pads.js';
import { Fx } from './fx.js';
import { Post } from './post/index.js';
import { Feet } from './post/feet.js';
import { LEVELS, pickLevel } from './post/levels.js';
import { XRay } from './xray.js';

const LIGHT_NOT_SCREEN = `
  #ifndef TONE_MAPPING
    gl_FragColor.rgb = pow(max(gl_FragColor.rgb, 0.0), vec3(2.2));
  #endif
`;
const NO_SHIFT = [0, 0];
const LENS = 0.85; // metres: whatever is nearer to the camera than this would only be in the way

const near = (p, q, k) => Math.hypot(p[0] - q[k], p[1] - q[k + 1], p[2] - q[k + 2]) < LENS;

export class Stage {
  constructor(canvas, { quality = 'high', gore = 'real', dpr = null } = {}) {
    this.gore = gore;
    this.scale = 1;
    /** 'low', 'medium', 'high' or 'ultra'; anything else (`auto`) finds out what the graphics card can do. */
    this.quality = LEVELS[quality] ? quality : pickLevel();
    this.q = LEVELS[this.quality];
    // With after effects the picture goes through a target that smooths its own edges.
    const r = new THREE.WebGLRenderer({ canvas, antialias: this.q.msaa && !this.q.post, powerPreference: 'high-performance', stencil: false });
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    this.maxDpr = dpr || Math.min(globalThis.devicePixelRatio || 1, this.q.dpr);
    this.post = this.q.post ? new Post(r, this.q.post) : null;
    r.shadowMap.enabled = this.q.shadow > 0;
    r.shadowMap.type = this.q.post ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    this.renderer = r;
    this.kit = new Kit(r, this.q);
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog('#223', 20, 80);
    this.camera = new THREE.PerspectiveCamera(50, 1, 0.08, 400);
    this.scene.add(this.camera);

    this.sun = new THREE.DirectionalLight('#ffffff', 2.4);
    this.sun.castShadow = this.q.shadow > 0;
    this.sun.shadow.mapSize.set(this.q.shadow || 256, this.q.shadow || 256);
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.02; // more would lift the shadow off the feet
    this.sun.shadow.radius = 2;
    this.hemi = new THREE.HemisphereLight('#cfe0ff', '#40364a', 1.6);
    this.flashLight = new THREE.PointLight('#ffd28a', 0, 14, 1.6);
    this.scene.add(this.sun, this.sun.target, this.hemi);
    // A light costs something in every pixel even when it is out, so weak machines do without this one.
    if (!this.q.plain) this.scene.add(this.flashLight);
    this.flashLeft = 0;
    this.flashTime = 1;
    this.flashPower = 0;

    this.arenas = new Map();
    this.arena = null;
    this.views = new Map(); // fighter id -> PersonView
    this.frame = 0;
    this.held = new Map(); // fighter id -> {w, obj}
    this.loose = new Map(); // item id -> {w, obj}
    this.birds = new Map(); // player id -> BirdView
    this.pads = new Pads({ kit: this.kit, scene: this.scene });
    this.fx = new Fx({ kit: this.kit, scene: this.scene, stage: this, gore });
    this.fx.gore.coat = (id) => this.views.get(id)?.coat();
    this.xray = new XRay({ scene: this.scene, renderer: r, quality: this.quality, level: gore });
    this.feet = this.q.shadow ? null : new Feet(this.fx.box);
    if (this.feet) this.scene.add(this.feet.mesh);
    readable(this.fx.box.sprites.mesh, this.fx.box.ribbons.mesh);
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
      a = { key, light: {}, ...ARENAS[key](this.kit, MAPS[key] || MAPS.shop, { quality: this.quality }) };
      a.group.name = key;
      this.arenas.set(key, a);
    }
    return a;
  }

  /** How much is to be seen of what a blow does: 'real', 'mild' or 'off'. */
  setGore(gore) {
    if (gore === this.gore) return;
    this.gore = gore;
    this.fx.gore.mode = gore;
    this.fx.gore.reset();
    this.xray.level = gore;
    for (const v of this.views.values()) v.shows.color = null; // dressed again in the next frame
  }

  /** Shall one see for half a second what a blow has done under the skin? */
  setXray(on) {
    this.xray.on = on;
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
    // `mirror` is how strongly the arena's own picture lights and is reflected; the plain light makes up for its absence.
    this.hemi.intensity = (L.sky?.power ?? 1.6) * (this.q.plain ? 1.35 : 1);
    this.renderer.toneMappingExposure = L.exposure ?? 1;
    this.kit.horizon.skyHigh.value.set(L.sky?.top || '#cfe0ff').multiplyScalar(0.5);
    this.kit.horizon.skyLow.value.set(L.fog?.color || '#223');
    this.scene.fog.color.set(L.fog?.color || '#223');
    this.scene.fog.near = L.fog?.near ?? 20;
    this.scene.fog.far = L.fog?.far ?? 80;
    this.scene.background = new THREE.Color(L.background || L.fog?.color || '#223');
    this.scene.environment = this.#mirror(a);
    this.scene.environmentIntensity = L.mirror ?? 1;
    const { roomLow, roomHigh, roomEye } = this.kit.room;
    roomLow.value.fromArray(L.room?.[0] || [-20, -0.5, -20]);
    roomHigh.value.fromArray(L.room?.[1] || [20, 12, 20]);
    roomEye.value.fromArray(L.stand || [0, 1.7, 0]);
    this.fx.reset();
    return a;
  }

  /** What wet ground and steel see: the arena itself, photographed once in all directions from head height in its middle. */
  #mirror(a) {
    if (!this.q.mirror) return null;
    if (a.mirror) return a.mirror.texture;
    const { scene, renderer } = this;
    const hidden = scene.children.filter((c) => c !== a.group && !c.isLight && c.visible);
    for (const c of hidden) c.visible = false;
    scene.environment = null;
    const shadows = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false;
    const maker = new THREE.PMREMGenerator(renderer);
    const [x, y, z] = a.light.stand || [0, 1.7, 0];
    a.mirror = maker.fromScene(scene, 0, 0.1, 200, { size: this.q.mirror, position: new THREE.Vector3(x, y, z) });
    maker.dispose();
    renderer.shadowMap.autoUpdate = shadows;
    for (const c of hidden) c.visible = true;
    return a.mirror.texture;
  }

  /**
   * A dress rehearsal behind the curtain: everything that a fight here can bring is drawn once, unseen, so that nothing has to
   * be cut, compiled or sent to the graphics card when the first blow lands. Resolves when that is done.
   */
  async warm(view, cam) {
    const { camera, kit, quality, renderer, scene } = this;
    if (this.arena?.key !== view.map) this.draw(view, cam);
    // Whose files do not come is not there, but the others can fight.
    await Promise.allSettled([...view.fighters.map((f) => loadLook(f.hat, quality === 'low')), this.xray.prepare()]);
    for (const v of this.views.values()) v.coat()?.warm();
    const props = new THREE.Group();
    for (const { key } of WEAPON_LIST) props.add(weaponMesh(kit, key));
    const clothes = wardrobe(kit, view.fighters, quality);
    props.add(clothes);
    // A shader depends on where its picture goes. Where the browser can, it compiles while the countdown goes on.
    const to = this.post ? this.post.main : null;
    const into = (draw) => {
      const was = renderer.getRenderTarget();
      renderer.setRenderTarget(to);
      const result = draw();
      renderer.setRenderTarget(was);
      return result;
    };
    await into(() => renderer.compileAsync(props, camera, scene));
    scene.add(props);
    const hidden = [];
    const culled = [];
    scene.traverse((o) => {
      if (o.skeleton?.bones?.length === 0) return; // pads.js, where nothing is delivered
      if (!o.visible) hidden.push(o);
      if (o.frustumCulled) culled.push(o);
      o.visible = true;
      o.frustumCulled = false;
    });
    into(() => renderer.render(scene, camera)); // the next frame is drawn over it before anybody has seen it
    for (const o of hidden) o.visible = false;
    for (const o of culled) o.frustumCulled = true;
    scene.remove(props);
    clothes.dispose();
    props.clear();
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
    if (e.k === 'injury') this.xray.flash(this.views.get(e.f), e, view);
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
    const now = ++this.frame; // whoever is not seen in this frame has left
    for (const f of view.fighters) {
      let v = this.views.get(f.id);
      if (!v || v.shows.color !== f.color || v.shows.hat !== f.hat || v.shows.skin !== f.skin || v.shows.team !== f.team) {
        if (v) {
          scene.remove(v.group);
          v.dispose();
        }
        v = new PersonView(this.kit, f, { quality: this.quality, gore: this.gore });
        v.shows = { color: f.color, hat: f.hat, skin: f.skin, team: f.team };
        this.views.set(f.id, v);
        scene.add(v.group);
      }
      v.seen = now;
      v.update(f, view, cam.p);
      const obj = this.#weapon(this.held, f.id, f.w);
      v.group.visible = f.me || !near(cam.p, f.pos, 6) && !near(cam.p, f.pos, 0);
      obj.visible = f.w > 0 && f.alive && v.group.visible && v.body !== null; // a weapon waits for its hand to be loaded
      if (obj.visible) {
        obj.position.set(f.wp[0], f.wp[1], f.wp[2]);
        obj.quaternion.set(f.wq[0], f.wq[1], f.wq[2], f.wq[3]);
        animateWeapon(obj, { key: WEAPON_LIST[f.w].key, held: true, f, view });
      }
    }
    for (const [id, v] of this.views) {
      if (v.seen === now) continue;
      scene.remove(v.group);
      v.dispose();
      this.views.delete(id);
      const h = this.held.get(id);
      if (h) scene.remove(h.obj);
      this.held.delete(id);
    }

    for (const it of view.items) {
      const obj = this.#weapon(this.loose, it.id, it.w);
      this.loose.get(it.id).seen = now;
      obj.position.set(it.p[0], it.p[1], it.p[2]);
      obj.quaternion.set(it.q[0], it.q[1], it.q[2], it.q[3]);
      obj.visible = !near(cam.p, it.p, 0);
      animateWeapon(obj, { key: WEAPON_LIST[it.w].key, held: false, item: it, view });
    }
    for (const [id, slot] of this.loose) {
      if (slot.seen === now) continue;
      scene.remove(slot.obj);
      this.loose.delete(id);
    }

    for (const b of view.birds) {
      let v = this.birds.get(b.pid);
      if (!v) {
        v = new BirdView(this.kit, b);
        this.birds.set(b.pid, v);
        scene.add(v.group);
      }
      v.seen = now;
      v.update(b, view);
    }
    for (const [pid, v] of this.birds) {
      if (v.seen === now) continue;
      scene.remove(v.group);
      v.dispose();
      this.birds.delete(pid);
    }

    this.pads.update(view, camera);
    this.arena.update?.(view.t, view.dt, view);
    this.#openSides(cam.p);
    this.arena.see?.(cam.p);
    this.fx.update(view, camera);
    this.xray.update(view.dt, view, camera);
    this.feet?.update(view);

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

    if (this.post) this.post.render(scene, camera);
    else this.renderer.render(scene, camera);
  }
}

/** Effects that write screen colours straight away: where the picture is still to be developed, they must write light instead. */
export function readable(...meshes) {
  for (const { material: m } of meshes) {
    if (!m?.isShaderMaterial || m.fragmentShader.includes('TONE_MAPPING') || m.fragmentShader.includes('colorspace_fragment')) continue;
    const end = m.fragmentShader.lastIndexOf('}');
    m.fragmentShader = `${m.fragmentShader.slice(0, end)}${LIGHT_NOT_SCREEN}}`;
  }
}
