// Camlock, the rooms of the bandos, under the street: see ROOM in shared/town.js and "The bando" in docs/STREETS.md. All sixteen are
// alike and nobody ever sees two of them, so there is one, and it goes wherever the camera is. It is bare to begin with;
// tell({ room: { house, stash, wardrobe, color } }) fills it with what its owner has bought, and hangs their own things on the wall and
// their clothes on the rail (color: which of COLORS is theirs).
import { COLORS } from '../../../shared/constants.js';
import { ROOM, ROOMS } from '../../../shared/town.js';
import { GEAR, SLOTS } from '../../../shared/gear.js';
import { HOUSE } from '../../../shared/trade.js';
import { WEAPON_LIST } from '../../../shared/weapons.js';
import { comfortOf, finishOf } from '../../street/bando.js';
import { THREE } from '../kit.js';
import { homesAtlas } from './town-homes-paint.js';
import { MADE_OF, Slots, withLamps } from './town-homes-tools.js';
import { rack, shown, thing } from './town-room-rack.js';
import { rail, railPieces } from './town-room-rail.js';
import { bed, bench, bulb, door, odds, shell, sofa, weights } from './town-room-things.js';

export const draws = (b) => b.tag === 'room';

export const lamps = () => []; // the street never sees them

const FILL = 0.72; // no daylight comes down here: nearly all light is painted
const BARE = [0, 0, 0, 0, 0, 0];

/** The light of a room: what its lamps give, and darker where walls meet. */
function lightOf([, shelves, sleep, work, , sit], finish, comfort) {
  const [X, Z] = ROOM.half;
  const base = [[0.4, 0.4, 0.44], [0.55, 0.52, 0.5], [0.56, 0.5, 0.47]][finish];
  const WARM = [1, 0.74, 0.42];
  const list = [{ p: [0, 2.0, 0.15], c: finish ? WARM : [1, 0.82, 0.56], k: [0.95, 1, 0.95][finish], reach: 1.9 }];
  if (sit > 1) list.push({ p: [2.9, 1.7, 0.95], c: WARM, k: 1.7, reach: 1 });
  if (sit) list.push({ p: [-2.1, 1.1, -1.9], c: [0.5, 0.78, 1], k: 0.5, reach: 0.7 });
  if (sleep > 1) list.push({ p: [1.2, 0.95, 2.3], c: WARM, k: 1.5, reach: 0.7 });
  if (work > 2) list.push({ p: [-0.85, 1.25, 2.2], c: [1, 0.86, 0.62], k: 1.5, reach: 0.7 });
  if (shelves > 3) for (const z of [-1, 0.2, 1.4]) list.push({ p: [-2.75, 2.2, z], c: [1, 0.86, 0.6], k: 1.1, reach: 0.8 });
  if (comfort >= 16) for (const [x, z] of [[-2.4, -2.4], [2.4, -2.4]]) list.push({ p: [x, 2.3, z], c: WARM, k: 0.35, reach: 0.9 });
  const near = (d) => 0.62 + 0.38 * Math.min(1, Math.max(0, d) / 0.7);
  return withLamps((x, y, z, nx, ny, nz, out) => {
    let k = 0.9 + 0.1 * ny;
    if (Math.abs(nx) < 0.5) k *= near(X - Math.abs(x));
    if (Math.abs(nz) < 0.5) k *= near(Z - Math.abs(z));
    if (Math.abs(ny) < 0.5) k *= near(Math.min(y, ROOM.high - y));
    for (let i = 0; i < 3; i++) out[i] = base[i] * k;
    return out;
  }, list);
}

/**
 * Everything that can stand in here, each by itself and round the middle of the floor, for Roblox (see town.js): `room-bed-2` is the bed of level 2,
 * `room-odds-7` what comes by itself once all levels together are 7, `room-shell-1` the walls of a room that is no longer bare. The light of each is
 * that of a room in which everything is about as far. What can be on the rack is `gear-vest`: { thing }, see town-room-rack.js.
 */
export function pieces(town) {
  const atlas = homesAtlas(town);
  const out = [];
  const piece = (name, level, draw) => {
    const f = town.flat(atlas, MADE_OF);
    const house = HOUSE.map((h) => Math.min(level, h.prices.length));
    const comfort = comfortOf(house);
    const finish = finishOf(comfort);
    draw(f, finish);
    if (!f.empty || !f.glass.empty) out.push({ name: `room-${name}`, f, light: lightOf(house, finish, comfort), fill: FILL });
  };
  for (const finish of [0, 1, 2]) piece(`shell-${finish}`, finish, (f) => { shell(f, finish); bulb(f, finish); });
  const things = { door, bed, bench, weights, sofa, shelves: (f, level) => rack(f, town.kit, level, Array(99).fill(''), 'medium') };
  for (const { key, prices } of HOUSE) for (let level = 0; level <= prices.length; level++) piece(`${key}-${level}`, level, (f) => things[key](f, level));
  // What comes by itself: only what is new at each step.
  let before = 0;
  for (let comfort = 0; comfort <= HOUSE.reduce((n, h) => n + h.prices.length, 0); comfort++) {
    const f = town.flat(atlas, MADE_OF);
    odds(f, comfort, 2);
    const now = f.pos.length + f.glass.pos.length;
    if (now !== before) piece(`odds-${comfort}`, Math.floor(comfort / HOUSE.length), (g) => odds(g, comfort, 2, comfort));
    before = now;
  }
  // Clothes on their hangers: light as it is beside the door.
  const beside = lightOf([1, 1, 1, 1, 1, 1], 1, 6);
  const [x0, z0] = [2.1, 0.3 - ROOM.half[1]];
  railPieces((name, draw, half) => {
    const [f, black] = ['#ffffff', '#000000'].map((dye) => {
      const g = town.flat(atlas, MADE_OF);
      draw(g, dye);
      return g;
    });
    // What is of another colour when the cloth is black is what is dyed.
    const dyed = (v) => [0, 1, 2].some((k) => f.col[v * 3 + k] !== black.col[v * 3 + k]);
    if (half) f.idx = f.idx.filter((_, i) => dyed(f.idx[i - (i % 3)]) === (half === 1));
    const rail = name === 'rail';
    if (f.idx.length) out.push({ name: rail ? 'room-rail' : name, f, light: rail ? beside : (x, y, z, nx, ny, nz, c) => beside(x + x0, y + 1.6, z + z0, nx, ny, nz, c), fill: FILL });
  });
  const keys = [...SLOTS.flatMap((slot) => GEAR[slot].slice(1)), ...WEAPON_LIST.filter((w) => w.kind !== 'fists')].map(({ key }) => key);
  return [...out, ...keys.map((key) => ({ name: `gear-${key}`, thing: thing(town.kit, key, 'medium') }))];
}

export function build(town) {
  if (town.apart) return {};
  const atlas = homesAtlas(town);
  const { u0, u1, v0, v1 } = atlas.pictures.get('white');
  const white = [(u0 + u1) / 2, (v0 + v1) / 2];
  const slots = new Slots(town, { fill: FILL, name: 'room' });
  const place = new THREE.Group();
  place.matrixAutoUpdate = false;
  place.add(slots.group);
  town.add(place, { below: true });

  let now = '';
  let want = { house: BARE, stash: [], wardrobe: null, color: 0 };
  const draw = () => {
    const key = JSON.stringify(want);
    if (key === now) return;
    now = key;
    const house = BARE.map((_, i) => want.house?.[i] || 0);
    const [d, s, b, w, iron, sit] = house;
    const comfort = comfortOf(house);
    const finish = finishOf(comfort);
    const light = lightOf(house, finish, comfort);
    const f = town.flat(atlas, MADE_OF);
    shell(f, finish);
    bulb(f, finish);
    door(f, d);
    bed(f, b);
    bench(f, w);
    weights(f, iron);
    sofa(f, sit);
    odds(f, comfort, s);
    if (want.wardrobe && (want.wardrobe.length || comfort > 2)) rail(f, want.wardrobe, COLORS[want.color % COLORS.length].hex);
    const things = rack(f, town.kit, s, want.stash || [], town.quality === 'low' ? 'low' : 'medium');
    slots.solid.length = 0;
    slots.set(0, f, light);
    things.forEach((t, i) => (slots.solid[i + 1] = shown(t, light, FILL, white)));
    slots.join();
  };
  const go = (n) => {
    place.position.set(...ROOMS[n]);
    place.updateMatrix();
  };
  draw();
  go(0);

  // Only whoever is down here has to wait for it to be drawn anew.
  const see = town.see.bind(town);
  town.see = (p) => {
    see(p);
    if (!town.below.visible) return;
    draw();
    const off = ([x, , z]) => Math.hypot(x - p[0], z - p[2]);
    let n = 0;
    ROOMS.forEach((r, i) => { if (off(r) < off(ROOMS[n])) n = i; });
    if (place.position.x !== ROOMS[n][0] || place.position.z !== ROOMS[n][2]) go(n);
  };
  return {
    tell({ room }) {
      if (room) want = { house: room.house || want.house, stash: room.stash || want.stash, wardrobe: room.wardrobe || want.wardrobe, color: room.color ?? want.color };
    },
  };
}
