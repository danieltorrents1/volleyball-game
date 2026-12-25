// Camlock, the High Street: its shops, the station, and what stands about in it. See town.js.
// This file puts it together: which house goes into which mesh, where its light falls, and the little that moves.
import { CARS, HOUSES, zoneAt } from '../../../shared/town.js';
import { LEVEL } from './estate-light.js';
import { openShop } from './town-high-counters.js';
import { MEAT, giant, meat } from './town-high-giants.js';
import { KERB, behind, forStreet, frontOf, heightOf, house, toWorld } from './town-high-house.js';
import { coarse, free, levelOf, onlyFrom, sharedPaint, twice } from './town-high-levels.js';
import { bus, car } from './town-high-motors.js';
import { pictures } from './town-high-paint.js';
import { SHOPS } from './town-high-shops.js';
import * as station from './town-high-station.js';
import * as walls from './town-high-walls.js';
import { trolleys, windowGoods } from './town-high-windows.js';
import { bicycle, board, border, camera, kiosk, kite, lamps as posts, shelter, shoes, string, toLet, works } from './town-high-street.js';

const MINE = new Map(HOUSES.filter((h) => SHOPS[h.key]).map((h) => [h.key, h]));
/** Houses that share a mesh: neighbours, so that they leave the picture together. On `low` there are fewer and longer ones. */
const ROWS = [['vinyl', 'chicken'], ['cafe', 'phones'], ['tools', 'norf'], ['barber', 'basko'], ['chippy', 'hair', 'parcels'], ['doner', 'saris'], ['quid', 'mithai', 'empty']];
const LONG = [['vinyl', 'chicken'], ['cafe', 'phones', 'tools', 'norf'], ['barber', 'basko'], ['chippy', 'hair', 'parcels'], ['doner', 'saris', 'quid', 'mithai', 'empty']];
const TAGS = new Set(['station', 'gates', 'bus', 'car', 'carTop', 'lamp', 'shelter', 'kiosk', 'works']);

export const draws = (b) => TAGS.has(b.tag) || (b.tag === 'house' && MINE.has(b.key));

/** Light out of every shop, on to the pavement and up its own wall; and a little on each giant. */
export function lamps() {
  const list = [...station.lamps(), ...walls.lamps()];
  for (const h of MINE.values()) {
    const { lit } = SHOPS[h.key];
    if (!lit) continue;
    const W = h.z1 - h.z0;
    const n = W > 6.5 ? 2 : 1;
    const bright = zoneAt(h.face > 0 ? h.x1 - 0.1 : h.x0 + 0.1, 0, (h.z0 + h.z1) / 2) === 'safe' ? 1.25 : 0.8;
    for (let i = 0; i < n; i++) {
      const x = (W * (i + 0.5)) / n;
      list.push({ p: toWorld(h, x, 2.3, 0.95), c: lit[0], k: lit[1] * bright, reach: 1.9 });
      if (SHOPS[h.key].floor[0][0] === 'open') list.push({ p: toWorld(h, x, 2.2, -0.8), c: lit[0], k: 1.1, reach: 1.3 });
    }
    list.push({ p: toWorld(h, W / 2, 4.1, 2.6), c: [1, 0.86, 0.66], k: 1.25 * bright, reach: 2.3 });
  }
  // Under the wires of the safe street it is never quite dark. Out on the road nobody pays for that.
  for (const [a, b, , live] of STRINGS) if (live === 1) for (const k of [0.25, 0.75]) list.push({ p: [a[0] + (b[0] - a[0]) * k, a[1] - 1, a[2] + (b[2] - a[2]) * k], c: [1, 0.8, 0.54], k: 0.95, reach: Math.min(3.4, a[1] - 2) });
  list.push({ p: [-5.4, 2.4, 0.1], c: [1, 0.86, 0.6], k: 1.5, reach: 1.2 }); // over the notice board
  for (const z of [-40.25, 41.75]) list.push({ p: [0, 2.4, z - Math.sign(z) * 2.4], c: [1, 0.72, 0.36], k: 1.3, reach: 2.4 });
  return list;
}

export function build(town) {
  const atlas = pictures(town.quality);
  const { detail, least } = levelOf(town);
  const { paint, done, lit } = sharedPaint(town, atlas);
  for (const row of detail ? ROWS : LONG) {
    const west = MINE.get(row[0]).face > 0;
    const fill = MINE.get(row[0]).z0 < 0 ? 0.05 : 0.14; // north of the bridge nobody lights anything he does not have to
    twice(town, atlas, row.join(' '), (f, d, near) => {
      const goods = near ? f : town.flat(atlas); // from far away nobody sees what is for sale
      for (const key of row) shopHouse(f, goods, MINE.get(key), d);
    }, { paint, wall: true, fill, ground: KERB, east: west, at: west ? -12 : 12 });
  }
  for (const west of [true, false]) {
    const f = town.flat(atlas);
    f.glass = paint;
    if (!detail) coarse(f, least);
    for (const h of MINE.values()) if (h.face > 0 === west) behind(f, h);
    if (!west) station.rear(f);
    f.glass = null;
    const g = town.piece(f, { fill: 0.12 });
    g.name = west ? 'backs west' : 'backs east';
    onlyFrom(town, g, !west, west ? -12 : 12);
  }

  twice(town, atlas, 'station', (f, d, near) => station.station(f, near ? f : town.flat(atlas), d), { paint, wall: true, fill: 0.14, east: false, at: 14.5 });
  station.halos(town);
  walls.halos(town);

  for (const [name, from, to] of detail ? [['north', -99, -4], ['middle', -4, 19.9], ['south', 19.9, 99]] : [['north', -99, 5], ['south', 5, 99]]) {
    twice(town, atlas, `street ${name}`, (f, d, near, halos) => furniture(f, (z) => z > from && z <= to, halos, d), { paint });
  }
  done();

  // The things over the street that never stand still.
  const turning = town.flat(atlas);
  meat(turning, detail);
  const h = MINE.get('doner');
  const spit = turning.bake((x, y, z, nx, ny, nz, out) => { out[0] = 1.1; out[1] = 0.86; out[2] = 0.66; return out; }, 0.3).mesh(town.kit, { cast: false });
  spit.name = 'doner';
  spit.position.set(...toWorld(h, (h.z1 - h.z0) / 2, MEAT.y, MEAT.z));
  town.add(spit);
  const clock = station.hands(town);
  town.add(clock.mesh, { far: 30 });
  clock.show(0);

  return {
    update(t, dt, { time }) {
      spit.rotation.y = time * 0.35;
      clock.show(t || 0);
      lit(town.glow.uniforms.level.value[LEVEL.flicker] > 0.5);
    },
  };
}

/** One house: `f` gets the house and its giant, `goods` what is for sale; near by both are the same flat. */
function shopHouse(f, goods, h, detail) {
  const W = h.z1 - h.z0;
  const rooms = house(f, h, detail);
  const same = f === goods;
  const both = (p, draw) => f.group(p, null, same ? draw : () => goods.group(p, null, draw));
  const front = () => {
    forStreet(f, h, () => {
      for (const room of rooms) {
        if (room.kind === 'open') both([room.x, 0, 0], () => openShop(f, goods, h.key, room.w, room.top, detail));
        if (room.kind === 'win') windowGoods(goods, room);
        if (room.kind === 'bay') trolleys(goods, room, detail);
      }
    });
    free(f, () => giant(f, h.key, W, heightOf(h), h.face > 0 ? -1 : 1, detail));
  };
  frontOf(f, h, same ? front : () => frontOf(goods, h, front));
}

/** Everything that stands in the street or hangs over it, as far as `here` says that it belongs to this piece. */
function furniture(f, here, town, detail) {
  posts(f, (x, z) => Math.abs(x) < 7 && here(z), detail);
  CARS.forEach((c, i) => { if (Math.abs(c.x) < 7 && here(c.z)) car(f, i, detail); });
  for (const s of [-1, 1]) if (here(s * 41)) works(f, s, detail);
  for (const [a, b, sag, live] of STRINGS) if (here(a[2])) for (const p of string(f, a, b, sag, Math.round(Math.hypot(a[0] - b[0], a[2] - b[2]) / (detail ? 1 : 1.7)), detail, live)) town.halo(p, 0.42, 'door');
  for (const [p, tone, sole] of SHOES) if (here(p[2])) shoes(f, p, tone, sole);
  for (const [x, y, z, turn] of CAMERAS) if (here(z)) f.group([x, y, z], [0, (-Math.sign(x) * Math.PI) / 2, 0], () => camera(f, turn));
  if (here(12.7)) kiosk(f, 3.875, 12.7, 1);
  if (here(-19.9)) kiosk(f, -3.875, -19.9, -1);
  for (const [p, yaw] of BORDERS) if (here(p[2])) border(f, p, yaw, detail);
  if (here(0)) {
    board(f, detail);
    town.halo([-5.95, 2.4, 0.08], 0.8, 'door');
  }
  if (here(27)) {
    bus(f, detail);
    shelter(f, detail);
    toLet(f, [6, 4.6, 29.7], -Math.PI / 2);
  }
  if (here(-21)) {
    kite(f, [2.3, 6.1, -21.1]);
    bicycle(f, [3.95, 2.72, -11.5], 1.2);
  }
}
/** Lamps on wires: from, to, how low they hang, one in how many still burns. The low ones lead through the passage to the Cage. */
const STRINGS = [
  [[-6.05, 4.5, 14.05], [-9, 4.5, 16.95], 0.35, 1], [[-9, 4.5, 16.95], [-11.95, 4.5, 14.05], 0.35, 1],
  [[-6, 7.6, 9.4], [6, 7.2, 7.2], 0.9, 1], [[-6, 7.3, 17.4], [6, 7.6, 20.6], 0.8, 1], [[-6, 7.4, 28.4], [6, 7.2, 29.2], 0.9, 1], [[-6, 6.9, 35.6], [6, 7.2, 34.2], 0.8, 1],
  [[-6, 7.5, -22.4], [6, 7.2, -20.4], 1.1, 5], [[-6, 7.4, -12.2], [6, 5.6, -12.4], 0.6, 4],
];
/** Where the cameras end, and with them the peace: signs over the ways out, each seen by whoever walks through. */
const BORDERS = [[[-3.95, 3, 3.2], 0], [[-10.4, 3.1, -15.5], -Math.PI / 2], [[11.4, 3.1, 17.5], -Math.PI / 2]];
const SHOES = [[[1.9, 6.62, 18.9], '#d6447f'], [[-2.6, 6.62, 28.6], '#38a08a', '#17181a'], [[-1.4, 6.7, -21.6], '#e98a3a']];
const CAMERAS = [[-6, 4.0, 22.9, 0.5], [6, 4.1, 23.9, 0.5], [6, 4.0, 9.6, -0.5], [-6, 3.9, 4.3, 0.7]];
