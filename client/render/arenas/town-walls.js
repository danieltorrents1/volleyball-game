// Camlock, the walls that crews paint: one in every part of the town, with an old picture on it until somebody has taken it.
// Every wall has a picture of its own instead of a place in the atlas, because each of them changes while the others stay as they are.
// What the parts of the town are: town.js. On Roblox: an old picture is a texture on a part of 4 x 2.4 m; the mural of a crew is a
// SurfaceGui on it with the same things from the back to the front: a plain ground, a round sun, the head of the character in a
// ViewportFrame, the two words of the name.
import { COLORS } from '../../../shared/constants.js';
import { CREW_WORDS } from '../../../shared/crews.js';
import { PARTS_OF_TOWN } from '../../../shared/town.js';
import { THREE } from '../kit.js';
import { portrait } from '../portrait.js';
import { old } from './town-walls-old.js';
import { mural } from './town-walls-paint.js';

const [W, H] = [4, 2.4]; // metres
const FAR = 62;
/** What one of them is painted on where the wall behind it is not bare: tiles stand out by this much (metres). */
const OUT = { bridge: 0.075 };
const FADE = 1.1; // seconds until a new picture covers the one before

export const draws = () => false;

/** A lamp over each of them, as somebody screwed one on who was proud of it. */
export const lamps = () => PARTS_OF_TOWN.map(({ wall }) => ({ p: [wall.p[0] + Math.sin(wall.yaw) * 1.3, wall.p[1] + 1.5, wall.p[2] + Math.cos(wall.yaw) * 1.3], c: [1, 0.86, 0.66], k: 1.1, reach: 1.9 }));

/** Long names stand in two lines, cut where they are most alike. */
function inLines(name) {
  const w = name.trim().split(/ +/);
  if (w.length < 2 || name.length < 9) return [w.join(' ')];
  let best = 1;
  const odds = (i) => Math.abs(w.slice(0, i).join(' ').length - w.slice(i).join(' ').length);
  for (let i = 2; i < w.length; i++) if (odds(i) < odds(best)) best = i;
  return [w.slice(0, best).join(' '), w.slice(best).join(' ')];
}

/** What is painted for whoever holds the wall. held: see `walls` in docs/STREETS.md. */
function orders(wall, held, face) {
  const { crew, name, color } = held;
  const o = { color: COLORS[color % COLORS.length]?.hex || color, face, seed: 1 + ((name.length * 3 + color * 5) % 23 || 0) };
  if (wall.by === 'cage' || !crew) return { ...o, lines: inLines(name), small: wall.by === 'cage' ? 'Champion of the Cage' : '' };
  return { ...o, lines: crew.map((n, i) => CREW_WORDS[i][n % CREW_WORDS[i].length]), small: 'The', sign: `by ${name}` };
}

const WHOLE = { w: W, h: H, u0: 0, u1: 1, v0: 0, v1: 1 };
const PICTURES = new Map([['it', WHOLE], ['white', WHOLE]]);

class Wall {
  constructor(town, part) {
    this.town = town;
    this.part = part;
    this.shown = 'null';
    this.next = null; // what is on its way to the wall
    this.work = null; // and what is still to be done to it
    const { p: [x, y, z], yaw } = part.wall;
    const out = OUT[part.key] || 0;
    const f = town.flat({ pictures: PICTURES, texture: this.#texture(this.#sheet((c) => old(part.key, c, W * 100, H * 100))) }).glass;
    f.picture('it', { p: [x + Math.sin(yaw) * out, y, z + Math.cos(yaw) * out], r: [0, yaw, 0], nx: 8, ny: 4 });
    this.now = f.bake(town.lamps.at, 0.2).mesh(town.kit, { transparent: true, cast: false, receive: false, fixed: true });
    this.now.name = `wall ${part.key}`;
    this.group = new THREE.Group().add(this.now);
    town.add(this.group, { far: FAR });
  }

  #sheet(draw) {
    const k = this.town.quality === 'low' ? 1 : 2; // pixels for a centimetre
    const s = document.createElement('canvas');
    s.width = W * 100 * k;
    s.height = H * 100 * k;
    const c = s.getContext('2d');
    c.scale(k, k);
    c.lineJoin = c.lineCap = 'round';
    if (draw) draw(c);
    return draw ? s : c;
  }

  #texture(canvas) {
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }

  /** held: null, or { name, crew, color, look: { hat, skin } }. Does nothing if it is what the wall shows already. */
  tell(held) {
    const said = JSON.stringify(held);
    if (said === this.shown) return;
    this.shown = said;
    if (this.next) this.#drop(this.next);
    this.next = null;
    this.work = this.#paint(held);
  }

  /** Everything a new picture needs, a few milliseconds at a time: whoever fights beside the wall must not feel it. */
  * #paint(held) {
    const { kit } = this.town;
    let c;
    if (held) {
      const face = portrait(kit, kit.renderer, { color: held.color, hat: held.look.hat, skin: held.look.skin }, 384);
      face.pending?.catch(() => { face.pending = null; });
      while (face.pending) yield; // what they wear is still being fetched
      yield;
      c = this.#sheet();
      yield* mural(c, W * 100, H * 100, orders(this.part.wall, held, face));
    } else {
      c = this.#sheet();
      old(this.part.key, c, W * 100, H * 100);
      yield;
    }
    const map = this.#texture(c.canvas);
    kit.renderer.initTexture(map);
    yield;
    const { now } = this;
    const mesh = new THREE.Mesh(now.geometry, kit.surface({ map, transparent: true, own: true }));
    mesh.material.depthWrite = false;
    mesh.material.opacity = 0;
    mesh.renderOrder = now.renderOrder + 0.01;
    mesh.name = now.name;
    this.group.add((this.next = mesh));
  }

  #drop(mesh) {
    this.group.remove(mesh);
    mesh.material.map.dispose();
    mesh.material.dispose();
  }

  /** One step of the work, or a little more of the new paint. Returns whether there was anything to do. */
  step(dt) {
    if (this.work && this.work.next().done) this.work = null;
    if (this.work) return true;
    if (!this.next) return false;
    const m = this.next.material;
    m.opacity = this.group.visible ? Math.min(1, m.opacity + dt / FADE) : 1;
    if (m.opacity === 1) {
      this.#drop(this.now);
      this.now = this.next;
      this.now.renderOrder = 2;
      this.next = null;
    }
    return true;
  }
}

export function build(town) {
  const walls = PARTS_OF_TOWN.map((part) => new Wall(town, part));
  return {
    // One after the other: on arrival all six are told at once.
    update(t, dt) {
      walls.some((w) => w.step(dt));
    },
    tell(state) {
      if (state.walls) for (const w of walls) if (w.part.key in state.walls) w.tell(state.walls[w.part.key]);
    },
  };
}
