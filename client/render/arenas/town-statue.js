// Camlock, the plinth in the market, and who stands on it: the fox in bronze with a traffic cone over one ear, until somebody has kept
// the real fox for longer than anybody else. From then on it is them, larger than life, in their clothes, with their weapon and the
// fox beside them. What the parts of the town are: town.js. On Roblox: the same character once more, anchored, every part in the
// material Metal and one colour, its joints set to the pose of town-statue-pose.js; the plate is a SurfaceGui.
import { WEAPON_LIST } from '../../../shared/weapons.js';
import { THREE } from '../kit.js';
import { PersonView } from '../people.js';
import { loadLook, lookNow } from '../people/load.js';
import { animateWeapon, weaponMesh } from '../weapons.js';
import { ROUND, fade, round, words } from './town-homes-brush.js';
import { homesAtlas } from './town-homes-paint.js';
import { MADE_OF, TONE } from './town-homes-tools.js';
import { coarse } from './town-high-levels.js';
import { either } from './town-homes-far.js';
import { BASE, CAST, bronze, relief, still } from './town-statue-cast.js';
import { cone, fox } from './town-statue-fox.js';
import { FLOOR, hero } from './town-statue-pose.js';

const [X, TOP, Z] = [-32, 1.1, -14.02];
const NORTH = Math.PI; // they look at the way through the market
const LARGE = 1.14; // than life
const FAR = 64;
const TONES = { bronze: '#85602f', dark: '#26241c', shiny: '#ecbc68', base: '#40382a' };
/** Which sizes of the mesh are used, and from how many metres on. */
const SIZES = { ultra: [[0, 0], [1, 9], [2, 24]], high: [[0, 0], [1, 6], [2, 20]], medium: [[1, 0], [2, 14]], low: [[1, 0], [2, 8]] };

export const draws = () => false;

/** Two small lamps at the front corners of the plinth: whoever stands here is to be seen at night as well. */
const SPOTS = [-0.86, 0.86].map((x) => [X + x, TOP + 0.09, -14.8]);
export const lamps = () => SPOTS.map(([x, y, z]) => ({ p: [x * 0.9 + X * 0.1, y + 0.55, z - 0.35], c: [1, 0.83, 0.58], k: 1.7, reach: 1.25 }));

/** Everything on the plinth is drawn from its middle, looking north. */
const onPlinth = (f, fn) => f.group([X, TOP, Z], [0, NORTH, 0], fn);

/** The plate at their feet and the lamps. picture: which one is on it. */
function front(f, picture) {
  onPlinth(f, () => {
    f.group([0, 0.02, 0.78], [-0.98, 0, 0], () => {
      f.box(0.78, 0.38, 0.035, TONES.bronze, { ...CAST, p: [0, 0.19, 0], bevel: 0.008 });
      f.picture(picture, { p: [0, 0.19, 0.0185], w: 0.72, h: 0.345 });
    });
    for (const s of [-1, 1]) f.box(0.05, 0.16, 0.05, TONES.dark, { ...CAST, p: [s * 0.3, 0.08, 0.53], bevel: 0 });
    for (const s of [-1, 1]) {
      f.box(0.13, 0.1, 0.1, TONE.iron, { mat: 'paint', p: [s * 0.86, 0.05, 0.78], r: [-0.5, -s * 0.5, 0], bevel: 0 });
      f.group([s * 0.86, 0.05, 0.78], [-0.5, -s * 0.5, 0], () => f.box(0.1, 0.012, 0.07, '#ffe6b0', { p: [0, 0.056, 0], bevel: 0, glow: 1.7 }));
    }
  });
}

/** The name in raised letters, worn bright by all the fingers. In centimetres. */
function plate(c, w, h, name) {
  round(c, 0, 0, w, h, 2, '#5a3e1c');
  round(c, 1.4, 1.4, w - 2.8, h - 2.8, 1.4, fade(c, 0, 0, w, h, '#c0964e', '#7a5628', '#a87c3e'));
  const text = (s, y, size, wide, o) => { words(c, s, w / 2 + 0.25, y + 0.3, wide, size, '#2c1d0b', o); words(c, s, w / 2, y, wide, size, '#f7dca0', o); };
  text(name, h * 0.36, h * 0.3, w * 0.86, { font: ROUND });
  text('Kept the fox longer than anybody.', h * 0.66, h * 0.13, w * 0.86);
  text('So far.', h * 0.84, h * 0.13, w * 0.5);
}

/** Verdigris where rain stays: a tint on every corner from number `from` on that looks up. tones: how light each was before it was cast. */
function weather(f, from, tones = null) {
  const c = [0, 0, 0];
  for (let i = from; i < f.pos.length / 3; i++) {
    if (tones) {
      bronze(0.3 + 0.62 * Math.sqrt(tones[i - from]), c);
      for (let k = 0; k < 3; k++) f.col[i * 3 + k] = (c[k] / 255) ** 2.2;
    }
    const n = 0.5 + 0.5 * Math.sin(f.pos[i * 3] * 23 + f.pos[i * 3 + 1] * 17) * Math.sin(f.pos[i * 3 + 2] * 29 + f.pos[i * 3 + 1] * 11);
    const up = f.nor[i * 3 + 1];
    // It lies on shoulders and hats, and hangs under every hem.
    const k = Math.min(1, Math.max(0, up) ** 1.4 * (0.3 + 0.6 * n) + Math.max(0, -up - 0.2) * 0.5);
    f.col[i * 3] *= 1 - 0.62 * k;
    f.col[i * 3 + 1] *= 1 + 0.16 * k;
    f.col[i * 3 + 2] *= 1 + 0.85 * k;
  }
}

/** Nobody has earned it yet: the fox by itself, with the cone. fine: 0 to 2. */
function foxAlone(f, fine, bevel) {
  front(f, 'fox-plaque');
  const first = f.pos.length / 3;
  onPlinth(f, () => f.group([0, 0, 0.02], [0, -0.12, 0], () => {
    f.box(0.92, 0.05, 1.06, TONES.base, { ...BASE, p: [0.03, 0.025, -0.03], bevel });
    f.group([0, 0.05, 0], null, () => {
      fox(f, TONES, fine);
      weather(f, first);
      f.group([0.082, 0.862, 0.035], [-0.12, 0.3, -0.42], () => cone(f), 0.56);
    }, 1.42);
  }));
}

/** What somebody stands on who has: slab, plate and lamps, and the fox beside them. plate: the picture on the plate. */
function besideFox(s, plate, fine) {
  front(s, plate);
  const first = s.pos.length / 3;
  onPlinth(s, () => {
    s.box(1.2, 0.05, 1.06, TONES.base, { ...BASE, p: [0.06, 0.025, 0.03], bevel: 0.012 });
    s.group([0.52, 0.05, 0.14], [0, -0.35, 0], () => fox(s, TONES, fine), 0.62);
    weather(s, first);
  });
}

/** For Roblox, see town.js. Who stands there is a person like the others, only of metal: tools/roblox/place/bronze.luau. */
export const pieces = (town) => [['statue-fox', (f) => foxAlone(f, 2, 0.012)], ['statue-base', (f) => besideFox(f, 'white', 1)]].map(([name, draw]) => {
  const f = town.flat(homesAtlas(town), MADE_OF);
  draw(f);
  return { name, f, light: town.lamps.at, fill: 0.16 };
});

class Statue {
  constructor(town) {
    this.town = town;
    this.shown = 'null';
    this.work = null;
    // The fox twice: from some steps away on a third of the triangles will do.
    const [near, far] = [town.quality === 'low' ? 1 : 2, 0].map((fine, i) => {
      const f = town.flat(homesAtlas(town), MADE_OF);
      if (i) coarse(f, 0.08);
      foxAlone(f, fine, i ? 0 : 0.012);
      const g = town.piece(f, { fill: 0.16, cast: !i });
      g.children[0].name = i ? 'statue far' : 'statue';
      return g;
    });
    this.fox = either(town, near, far, FAR);
    this.hero = null;
  }

  /** said: null, or { name, w, hat, color, skin, kit, outfit }. */
  tell(said) {
    const key = JSON.stringify(said);
    if (key === this.shown) return;
    this.shown = key;
    this.work = said ? this.#cast(said) : null;
    if (!said) this.#stand(null);
  }

  #stand(hero) {
    if (this.hero) {
      this.town.above.remove(this.hero);
      this.town.pieces = this.town.pieces.filter((p) => p.g !== this.hero);
      this.hero.traverse((o) => o.geometry?.dispose());
      this.hero.userData.map.dispose();
      this.hero.userData.material.dispose();
    }
    this.hero = hero;
    if (hero) this.town.add(hero, { far: FAR });
    this.fox.hidden = !!hero;
  }

  /** The work of a foundry, a few milliseconds at a time. */
  * #cast(said) {
    const { town } = this;
    const { kit } = town;
    const small = town.quality === 'low';
    const f = { ...hero(said), wear: said.outfit ?? null };
    let missing = false;
    loadLook(f, small).catch(() => { missing = true; });
    while (!lookNow(f, small)) {
      if (missing) return;
      yield;
    }
    const view = new PersonView(kit, f, { quality: 'medium' });
    const moment = { dt: 0.05, time: 1, ground: FLOOR };
    for (let i = 0; i < 8; i++) view.update(f, moment);
    yield;
    const scene = new THREE.Group();
    const arms = weaponMesh(kit, WEAPON_LIST[f.w].key);
    arms.position.set(...f.wp);
    arms.quaternion.set(...f.wq);
    for (let i = 0; i < 40; i++) animateWeapon(arms, { held: true, f, view: moment }); // until the umbrella is shut
    scene.add(view.group, arms);
    scene.updateMatrixWorld(true);

    // Their picture and the plate share one canvas; what else they carry gets its colour from the corners.
    const k = small ? 0.5 : 1;
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [512 * k, 660 * k];
    const c = canvas.getContext('2d', { willReadFrequently: true });
    c.fillStyle = '#ffffff';
    c.fillRect(0, 0, canvas.width, canvas.height);
    relief(c, lookNow(f, small).color.image, 0, 0, 512 * k);
    yield;
    c.save();
    c.translate(0, 516 * k);
    c.scale((272 * k) / 74, (140 * k) / 38);
    plate(c, 74, 38, said.name);
    c.restore();
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    kit.renderer.initTexture(map);
    const [w, h] = [512, 660];
    const at = (x, y, wide, high) => ({ w: 1, h: 1, u0: x / w, u1: (x + wide) / w, v0: 1 - (y + high) / h, v1: 1 - y / h });
    // Their own picture is stored the other way up, see `flipY` in people/load.js.
    const pictures = new Map([['white', at(400, 560, 60, 60)], ['plate', at(0, 516, 272, 140)], ['body', { ...at(0, 0, 512, 512), v0: 1, v1: 1 - 512 / h }]]);
    yield;

    const lod = new THREE.LOD();
    let material = null;
    for (const [size, from] of SIZES[town.quality] || SIZES.medium) {
      const s = town.flat({ pictures, texture: map }, MADE_OF);
      besideFox(s, 'plate', size ? 1 : 2);
      onPlinth(s, () => {
        s.group([-0.06, 0.05, 0], null, () => {
          let n = s.pos.length / 3;
          s.paint('body', still(view.body, view.look.ranges[size]), CAST);
          weather(s, n);
          scene.traverse((o) => {
            if (!o.isMesh || o === view.body || !o.visible || !o.geometry.attributes.position || o.material.visible === false || o.material.transparent) return;
            const g = still(o);
            n = s.pos.length / 3;
            s.add(g, '#ffffff', CAST);
            weather(s, n, g.userData.tone);
          });
        }, LARGE);
      });
      const mesh = s.bake(town.lamps.at, 0.16).mesh(kit, { cast: from === 0, receive: true, fixed: true });
      if (!material) material = kit.surface({ map, own: true });
      mesh.material = material;
      lod.addLevel(mesh, from, 0.05);
      yield;
    }
    view.dispose();
    lod.userData = { map, material };
    lod.position.set(0, 0, 0);
    this.#stand(lod);
  }

  step() {
    if (this.work && this.work.next().done) this.work = null;
  }
}

export function build(town) {
  if (town.apart) return {};
  const statue = new Statue(town);
  return {
    update: () => statue.step(),
    tell(state) {
      if (state.statue !== undefined) statue.tell(state.statue || null);
    },
  };
}
