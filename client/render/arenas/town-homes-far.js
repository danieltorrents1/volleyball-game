// Canal, market, wharf and homes from near and from afar. What is drawn costs twice: every mesh is a call, every corner is worked out.
//   both()   builds a piece twice, in full and without small parts, and lets the distance choose (see town-high-levels.js)
//   finish() puts everything see-through of all these parts (weeds, posters, nets, panes) into one single mesh
//   hide()   leaves out what stands behind a row of houses, for the whole town
//
// The dearest of 568 views of the whole town without people (71 places, eight directions, 60 degrees, 16 : 9), calls / triangles, and
// how much of it comes from these parts and from the walls and the statue:
//   high 57 / 95,200 (21 / 43,800)     medium 49 / 80,700 (21 / 38,300)     low 40 / 65,200 (17 / 30,100)
//   Before all this: 76 / 112,300, 68 / 105,900 and 65 / 101,500, of which 38 / 61,900 were from here at every quality.
//
// The way to Roblox. tools/roblox/scenery.mjs takes these parts as they are: 211 meshes, 62,500 triangles, at most 4,700 in one, and 22
// pictures of 1024 px cut out of the atlas of town-homes-paint.js.
//    1. Each piece has a name (canal west, market, wares, blockA, row south ...) and is cut up by material, so that Roblox can load and
//       leave out one by one. The far versions and hide() stay here: over there RenderFidelity, streaming and the engine do that.
//    2. Lamplight is painted into the colours of the corners and goes along. Only people need PointLights, without shadows, where
//       lamps() says; Range = 4 x reach.
//    3. What glows (bulbs, panes, neon) turns into Neon or a picture that shines; a script changes the colour of what flickers.
//    4. A halo is a BillboardGui with a soft round picture and LightInfluence 0.
//    5. paint, leaves and trolleys are see-through: SurfaceAppearance with AlphaMode Transparency.
//    6. The canal is a shader and stays here: a dark sheet of Glass at the height CANAL.water, Reflectance 0.15, is its plain version.
//    7. Steam is a ParticleEmitter with the picture `puff`; the pigeons are small models which the player's own script moves.
//    8. fronts: each of the eight empty houses five times, one for every stage, and only the one shows that the server has told.
//    9. The bando (town-room*.js): the shell and each of the six things once for every level; weapons and clothes are the models one has.
//   10. The walls and the statue: see the heads of town-walls.js and town-statue.js.
import { THREE } from '../kit.js';
import { coarse, onWall, swap } from './town-high-levels.js';
import { MADE_OF } from './town-homes-tools.js';

/** near: up to how many metres from the rim of a piece one sees all of it; from what size on things count then (rough), and from afar (least). */
const LEVELS = {
  ultra: { near: 20, rough: 0, least: 0.2 },
  high: { near: 14, rough: 0, least: 0.2 },
  medium: { near: 8, rough: 0.05, least: 0.28 },
  low: { near: 2, rough: 0.11, least: 0.45 },
};
const levelOf = (town) => LEVELS[town.quality] || LEVELS.high;
const parts = new WeakMap();

/** The town as these parts want it: its flats know what they are made of. The far one takes no halos: there is only one set of them. */
function mine(town, atlas) {
  if (!parts.has(town)) {
    const own = Object.create(town, { flat: { value: (a) => town.flat(a, MADE_OF) } });
    parts.set(town, { own, far: Object.create(own, { halo: { value() {} } }), film: own.flat(atlas), leaves: [] });
  }
  return parts.get(town);
}

/** An empty flat for one of the two. wall: what is drawn on it sits on walls, with the front towards +z, and from afar the front will do. */
export function flatFor(town, atlas, near, wall = false) {
  const level = levelOf(town);
  const f = town.flat(atlas, MADE_OF);
  if (wall && !near) onWall(f);
  const size = near ? level.rough : level.least;
  return size ? coarse(f, size) : f;
}

/** draw(f, town, leaves): leaves takes the crowns of trees, for one mesh of them all. wall: see flatFor. */
export function both(town, atlas, name, draw, { wall = false } = {}) {
  const { own, far, film, leaves } = mine(town, atlas);
  const make = (near) => {
    const f = flatFor(town, atlas, near, wall);
    // Weeds and posters stay whatever the distance: a wall that changes its pictures is the first thing one would notice.
    if (near) f.glass = film.glass;
    draw(f, near ? own : far, near ? leaves : []);
    f.glass = null;
    const g = town.piece(f);
    g.name = near ? name : `${name} far`;
    for (const m of g.children) m.name = g.name; // the name it has on Roblox
    return g;
  };
  swap(town, make(true), make(false), levelOf(town).near);
}

/** The same choice between two groups that somebody else fills, for what changes later. */
export function either(town, near, far) {
  town.add(near);
  town.add(far);
  swap(town, near, far, levelOf(town).near);
}

/** Call after the last piece. Answers with the crowns of all trees. */
export function finish(town, atlas) {
  const { film, leaves } = mine(town, atlas);
  const g = town.piece(film);
  g.name = g.children[0].name = 'paint';
  return leaves;
}

/** Long, tall and solid, the houses of shared/town.js: what is behind one of them is out of sight. [x0, x1, z0, z1] */
const HOUSES = [
  [-12, -6, -29, -21], [-12, -6, -15, -10], [-12, -6, 4, 14], [-12, -6, 17, 42], // the High Street, west and
  [6, 12, -29, -17], [6, 12, -14, -10], [6, 12, 4, 15], [6, 12, 18, 33], // east, between its alleys
  [-52, -44, 8, 42], [-40, -12, 35, 42], [18, 48, 6, 17], [18, 48, 27, 42],
];
const [TALL, SAFE] = [8.4, 0.15];

/** Does the way from eye to (x, y, z) lead through this house? */
function behind([x0, x1, z0, z1], eye, x, y, z) {
  let [t0, t1] = [0, 1];
  for (const [from, to, a, b] of [[eye[0], x, x0 + SAFE, x1 - SAFE], [eye[2], z, z0 + SAFE, z1 - SAFE], [eye[1], y, -20, TALL]]) {
    const d = to - from;
    if (Math.abs(d) < 1e-6) {
      if (from < a || from > b) return false;
      continue;
    }
    const [p, q] = d > 0 ? [(a - from) / d, (b - from) / d] : [(b - from) / d, (a - from) / d];
    t0 = Math.max(t0, p);
    t1 = Math.min(t1, q);
    if (t0 >= t1) return false;
  }
  return true;
}
const within = ([x0, x1, z0, z1], [x, y, z]) => y < TALL + 0.5 && x > x0 - 0.3 && x < x1 + 0.3 && z > z0 - 0.3 && z < z1 + 0.3;

const hiders = new WeakMap();
/**
 * What is hidden by one house alone need not be drawn: a house and the shadow it throws have no dents, so that a thing is hidden
 * when the eight corners of its box are. It uses the layers of the meshes, because `visible` belongs to those who know about distance.
 */
export function hide(town) {
  const boxes = new Map();
  const box = new THREE.Box3();
  const see = town.see;
  const show = (item, on) => {
    if (item.on === on) return;
    item.on = on;
    for (const m of item.meshes) m.layers.mask = on ? 1 : 0;
  };
  const know = (g) => {
    const meshes = [];
    g.traverse((o) => o.isMesh && meshes.push(o));
    box.setFromObject(g).expandByScalar(0.25);
    const corners = [];
    for (const x of [box.min.x, box.max.x]) for (const y of [box.max.y, Math.min(box.min.y, box.max.y)]) for (const z of [box.min.z, box.max.z]) corners.push([x, y, z]);
    // Never what is everywhere, what somebody wants drawn anyway, and what moves: birds, steam, the train.
    const lively = (m) => !m.frustumCulled || m.isInstancedMesh || m.geometry.attributes.position.usage === THREE.DynamicDrawUsage;
    const item = { on: true, meshes, corners, never: !meshes.length || box.isEmpty() || box.max.x - box.min.x > 90 || meshes.some(lively), at: meshes[0]?.matrixWorld.elements.slice(12, 15) };
    boxes.set(g, item);
    return item;
  };
  town.see = (eye) => {
    see.call(town, eye);
    const near = HOUSES.filter((h) => !within(h, eye));
    for (const g of town.above.children) {
      if (!g.visible) continue;
      const item = boxes.get(g) || know(g);
      if (item.never) continue;
      const m = item.meshes[0].matrixWorld.elements;
      if (item.at.some((v, i) => v !== m[12 + i])) item.never = true;
      show(item, item.never || !near.some((h) => item.corners.every(([x, y, z]) => behind(h, eye, x, y, z))));
    }
  };
  hiders.set(town, () => boxes.forEach((item) => show(item, true)));
}
/** Before a picture from anywhere else than the eyes, such as the mirror image in the canal. */
export const showAll = (town) => hiders.get(town)?.();
