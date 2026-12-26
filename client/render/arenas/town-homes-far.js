// Canal, market, wharf and homes from near and from afar. What is drawn costs twice: every mesh is a call, every corner is worked out.
//   both()   builds a piece twice, in full and without small parts, and lets the distance choose (see town-high-levels.js)
//   finish() puts everything see-through of all these parts (weeds, posters, nets, panes) into one single mesh
// What of it is in the picture at all is up to town-homes-sight.js.
//
// The dearest of 568 views of the whole town without people (71 places, eight directions, 60 degrees, 16 : 9), calls / triangles, and
// how much of it comes from these parts and from the walls and the statue:
//   high 57 / 91,600 (21 / 48,700)     medium 49 / 78,200 (21 / 38,300)     low 40 / 65,200 (17 / 30,400)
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
import { coarse, onWall } from './town-high-levels.js';
import { MADE_OF, joined } from './town-homes-tools.js';

/** near: up to how many metres from the box round a piece one sees all of it; from what size on things count then (rough), and from afar (least). */
const LEVELS = {
  ultra: { near: 24, rough: 0, least: 0.2 },
  high: { near: 16, rough: 0, least: 0.2 },
  medium: { near: 10, rough: 0.05, least: 0.28 },
  low: { near: 4, rough: 0.11, least: 0.45 },
};
const STAY = 0.7; // metres further on before the full one goes again: whoever stands on the border would see it flicker
const levelOf = (town) => LEVELS[town.quality] || LEVELS.high;
const parts = new WeakMap();

/** The town as these parts want it: its flats know what they are made of. The far one takes no halos: there is only one set of them. */
function mine(town, atlas) {
  if (!parts.has(town)) {
    const own = Object.create(town, { flat: { value: (a) => town.flat(a, MADE_OF) } });
    parts.set(town, { own, far: Object.create(own, { halo: { value() {} } }), film: own.flat(atlas), leaves: [], pairs: [], late: {}, paint: null, still: null });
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

/** One of the two, drawn on a flat. draw(f, town, leaves): leaves takes the crowns of trees, for one mesh of them all. wall: see flatFor. */
export function drawn(town, atlas, near, draw, wall = false) {
  const { own, far, film, leaves } = mine(town, atlas);
  const f = flatFor(town, atlas, near, wall);
  // Weeds and posters stay whatever the distance: a wall that changes its pictures is the first thing one would notice.
  if (near) f.glass = film.glass;
  draw(f, near ? own : far, near ? leaves : []);
  f.glass = null;
  return f;
}

/** A piece in full and once more for afar; the distance chooses. */
export function both(town, atlas, name, draw, { wall = false } = {}) {
  const make = (near) => {
    const g = town.piece(drawn(town, atlas, near, draw, wall));
    g.name = near ? name : `${name} far`;
    for (const m of g.children) m.name = g.name; // the name it has on Roblox
    return g;
  };
  either(town, make(true), make(false));
}

/**
 * The same choice between two groups that somebody else fills, for what changes later. How far one is from them is measured to
 * their box: a ball round something 46 x 19 m, such as Town.see takes, would reach much too far on the long sides.
 * The far one joins the scene with the first picture only: whoever copies the town without looking at it finds everything once.
 * gone: from how many metres on nobody would miss it. Answers with the pair: while its `hidden` is true, neither of them shows.
 */
export function either(town, near, far, gone = Infinity) {
  if (!near.parent) town.add(near);
  far.removeFromParent();
  const pair = { near, far, gone, box: new THREE.Box3().setFromObject(near), hidden: false };
  parts.get(town).pairs.push(pair);
  return pair;
}
const EYE = new THREE.Vector3();
/** Before every picture: shows of each pair the one that belongs there. */
function choose(town) {
  const { see } = town;
  const metres = levelOf(town).near;
  town.see = (eye) => {
    see.call(town, eye);
    EYE.fromArray(eye);
    for (const { near, far, gone, box, hidden } of parts.get(town).pairs) {
      if (!far.parent) town.above.add(far);
      const away = box.distanceToPoint(EYE);
      near.visible = !hidden && away < metres + (far.visible ? 0 : STAY);
      far.visible = !hidden && !near.visible && away < gone;
    }
  };
}

/** What is see-through of `who` and changes, as a list of geometries: it goes into the one mesh as well, in place of what `who` gave before. */
export function onFilm(town, atlas, who, list) {
  const own = mine(town, atlas);
  own.late[who] = list;
  if (own.paint) renew(own); // else `finish` will see to it
}
function renew(own) {
  const old = own.paint.geometry;
  own.paint.geometry = joined([own.still, ...Object.values(own.late).flat()]);
  if (old !== own.still) old.dispose();
}

/** Call after the last piece. Answers with the crowns of all trees. */
export function finish(town, atlas) {
  const own = mine(town, atlas);
  const g = town.piece(own.film);
  [own.paint] = g.children;
  g.name = own.paint.name = 'paint';
  own.still = own.paint.geometry;
  renew(own);
  choose(town);
  return own.leaves;
}
