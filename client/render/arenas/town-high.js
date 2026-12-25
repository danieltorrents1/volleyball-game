// Camlock, the High Street: its shops, the station, and what stands about in it. See town.js.
// This file puts it together: which house goes into which mesh, where its light falls, and the little that moves.
import { CARS, HOUSES, LAMPS } from '../../../shared/town.js';
import { openShop } from './town-high-counters.js';
import { MEAT, giant, meat } from './town-high-giants.js';
import { KERB, frontOf, heightOf, house, toWorld } from './town-high-house.js';
import { pictures } from './town-high-paint.js';
import { SHOPS } from './town-high-shops.js';
import * as station from './town-high-station.js';
import { trolleys, windowGoods } from './town-high-windows.js';
import { baskets, bicycle, bus, camera, car, kiosk, kite, lamps as posts, shelter, shoes, string, works } from './town-high-street.js';

const HALF_PI = Math.PI / 2;
const MINE = new Map(HOUSES.filter((h) => SHOPS[h.key]).map((h) => [h.key, h]));
/** Houses that share a mesh: neighbours, so that they leave the picture together. */
const ROWS = [['vinyl', 'chicken'], ['cafe', 'phones'], ['tools', 'norf'], ['barber', 'basko'], ['chippy', 'hair', 'parcels'], ['doner', 'saris'], ['quid', 'mithai', 'empty']];
const TAGS = new Set(['station', 'gates', 'bus', 'car', 'carTop', 'lamp', 'shelter', 'kiosk', 'works']);

export const draws = (b) => TAGS.has(b.tag) || (b.tag === 'house' && MINE.has(b.key));

/** Light out of every shop, on to the pavement and up its own wall; and a little on each giant. */
export function lamps() {
  const list = station.lamps();
  for (const h of MINE.values()) {
    const { lit } = SHOPS[h.key];
    if (!lit) continue;
    const W = h.z1 - h.z0;
    const n = W > 6.5 ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const x = (W * (i + 0.5)) / n;
      list.push({ p: toWorld(h, x, 2.3, 0.95), c: lit[0], k: lit[1] * 1.15, reach: 1.9 });
      if (SHOPS[h.key].floor[0][0] === 'open') list.push({ p: toWorld(h, x, 2.2, -0.8), c: lit[0], k: 1.1, reach: 1.3 });
    }
    list.push({ p: toWorld(h, W / 2, 4.1, 2.6), c: [1, 0.86, 0.66], k: 1.25, reach: 2.3 });
  }
  for (const z of [-40.25, 41.75]) list.push({ p: [0, 2.4, z - Math.sign(z) * 2.4], c: [1, 0.72, 0.36], k: 1.3, reach: 2.4 });
  return list;
}

export function build(town) {
  const atlas = pictures(town.quality);
  const detail = { high: 2, medium: 1, low: 0 }[town.quality] ?? 2;
  const near = [18, 24, 32][detail];
  for (const row of ROWS) {
    const f = town.flat(atlas);
    const goods = town.flat(atlas);
    for (const key of row) shopHouse(f, goods, MINE.get(key), detail);
    town.piece(f, { fill: 0.12, ground: KERB }).name = row.join(' ');
    town.piece(goods, { fill: 0.14, far: near }).name = `goods ${row.join(' ')}`;
  }

  const s = town.flat(atlas);
  const inside = town.flat(atlas);
  station.station(s, inside, detail);
  town.piece(s, { fill: 0.14 }).name = 'station';
  town.piece(inside, { fill: 0.14, far: near }).name = 'station inside';
  station.halos(town);

  for (const south of [false, true]) {
    const f = town.flat(atlas);
    furniture(f, south, town, detail);
    town.piece(f, { fill: 0.12 }).name = south ? 'street south' : 'street north';
  }

  // The things over the street that never stand still.
  const turning = town.flat(atlas);
  meat(turning, detail);
  const h = MINE.get('doner');
  const spit = turning.bake((x, y, z, nx, ny, nz, out) => { out[0] = 1.1; out[1] = 0.86; out[2] = 0.66; return out; }, 0.3).mesh(town.kit, { cast: false });
  spit.name = 'doner';
  spit.position.set(...toWorld(h, (h.z1 - h.z0) / 2, MEAT.y, MEAT.z));
  town.add(spit);
  const clock = station.hands(town);
  town.add(clock.mesh, { far: 60 });
  clock.show(0);

  return {
    update(t, dt, { time }) {
      spit.rotation.y = time * 0.35;
      clock.show(t || 0);
    },
  };
}

/** One house: `f` gets the house and its giant, `goods` what is for sale. */
function shopHouse(f, goods, h, detail) {
  const W = h.z1 - h.z0;
  const rooms = house(f, h, detail);
  const both = (p, draw) => f.group(p, null, () => goods.group(p, null, draw));
  frontOf(f, h, () => frontOf(goods, h, () => {
    for (const room of rooms) {
      if (room.kind === 'open') both([room.x, 0, 0], () => openShop(f, goods, h.key, room.w, room.top, detail));
      if (room.kind === 'win') windowGoods(goods, room);
      if (room.kind === 'bay') trolleys(goods, room, detail);
    }
    giant(f, h.key, W, heightOf(h), h.face > 0 ? -1 : 1, detail);
  }));
}

/** Everything that stands in the street or hangs over it, south or north of the canal. */
function furniture(f, south, town, detail) {
  const mine = (z) => (z > -4) === south;
  posts(f, (x, z) => Math.abs(x) < 7 && mine(z), detail);
  CARS.forEach((c, i) => { if (Math.abs(c.x) < 7 && mine(c.z)) car(f, i, detail); });
  works(f, south ? 1 : -1, detail);
  const flowers = [['#ff5f7a', '#f4f1e8'], ['#ffd24a', '#ff8a3c'], ['#b86ae0', '#ff9ac4']];
  LAMPS.forEach(([x, z], i) => { if (Math.abs(x) < 7 && mine(z) && z > -30) baskets(f, x, z, flowers[i % 3], detail); });
  const lights = (a, b, sag, n) => { for (const p of string(f, a, b, sag, n, detail)) town.halo(p, 0.42, 'door'); };
  if (south) {
    bus(f, detail);
    shelter(f, detail);
    kiosk(f, 3.875, 12.7, 1);
    lights([-6, 7.6, 9.4], [6, 7.2, 7.2], 0.9, 12);
    lights([-6, 7.3, 17.4], [6, 7.6, 20.6], 0.8, 12);
    lights([-6, 7.4, 28.4], [6, 7.2, 29.2], 0.9, 12);
    shoes(f, [1.9, 6.62, 18.9], '#d6447f');
    shoes(f, [-2.6, 6.62, 28.6], '#38a08a', '#17181a');
    // Where the cameras end, and with them the peace.
    sign(f, -3.95, 3.2, detail);
    f.group([-6, 4.0, 22.9], [0, HALF_PI, 0], () => camera(f, 0.5));
    f.group([6, 4.1, 23.9], [0, -HALF_PI, 0], () => camera(f, 0.5));
    f.group([6, 4.0, 9.6], [0, -HALF_PI, 0], () => camera(f, -0.5));
    f.group([-6, 3.9, 4.3], [0, HALF_PI, 0], () => camera(f, 0.7));
  } else {
    kiosk(f, -3.875, -19.9, -1);
    lights([-6, 7.5, -22.4], [6, 7.2, -20.4], 0.9, 12);
    lights([-6, 7.4, -12.2], [6, 5.6, -12.4], 0.6, 12);
    shoes(f, [-1.4, 6.7, -21.6], '#e98a3a');
    kite(f, [2.3, 6.1, -21.1]);
    bicycle(f, [3.95, 2.72, -11.5], 1.2);
  }
}

/** Smile this way, good luck that way: on the lamp where the safe street begins. */
function sign(f, x, z, detail) {
  f.group([x, 3.0, z], null, () => {
    f.box(0.9, 0.56, 0.03, '#2a2c33', { bevel: 0 });
    f.picture('no-cctv', { p: [0, 0, 0.018], glow: 0.4 });
    f.picture('cctv', { p: [0, 0, -0.018], r: [0, Math.PI, 0], glow: 0.4 });
    if (detail) for (const y of [-0.16, 0.16]) f.box(0.16, 0.04, 0.16, '#8f969f', { p: [0, y, 0], bevel: 0 });
  });
}
