// Camlock, NW12: the open district of the streets (see docs/STREETS.md). A market town of our own invention in the north
// of London: a high street, a canal with a lock, an old market, railway arches, flats, and a row of boarded-up houses.
//
// North is -z, east is +x. The street is at height 0, pavements a kerb above it. All of it is plain data: the drawing in
// client/render/arenas/town*.js, the rules in shared/streets.js, bots, the map on the phone and a Roblox server read it.
//
//        west                         High Street                          east
//   -36  arches: shuttered, garage, gym  | bridge |  arches: trainers, shuttered      viaduct
//   -29  Old Stables market, stalls      |        |  the Wharf: containers, boot sale
//   -10  towpath  lock  lock             |        |  towpath, narrowboat    footbridge
//    -7  canal ..........................|........|...........................
//     1  towpath                         |        |  towpath
//     4  the Flats: cage, blocks         | shops  |  Boarded Row: the bandos
//    42                                  |station |
import { box, ramp } from './box.js';

const KERB = 0.12;
/** The canal: whoever falls in stands up to the hips in it and has to climb out. */
export const CANAL = { z0: -7, z1: 1, bed: -1.25, water: -0.45 };
const ROAD = 3.5; // half its width; the pavements go on to the shops at 6
const TOP = 9; // houses end here as far as the physics is concerned

const boxes = [];
const add = (...list) => boxes.push(...list);

// ------------------------------------------------------------------------------------------------
// The ground, the canal and the edges of the world

add(
  box('floor', -52, 52, -2.2, 0, -42, CANAL.z0), box('floor', -52, 52, -2.2, 0, CANAL.z1, 42),
  box('bed', -52, 52, -2.2, CANAL.bed, CANAL.z0, CANAL.z1),
  box('bridge', -6, 6, -0.45, 0, CANAL.z0, CANAL.z1),
  box('tunnel', -6, -5.7, CANAL.bed, -0.45, CANAL.z0, CANAL.z1), box('tunnel', 5.7, 6, CANAL.bed, -0.45, CANAL.z0, CANAL.z1),
  box('parapet', -6.3, -6, -0.45, 1.05, CANAL.z0, CANAL.z1), box('parapet', 6, 6.3, -0.45, 1.05, CANAL.z0, CANAL.z1),
  box('wallW', -53, -52, -2, TOP, -42, 42), box('wallE', 52, 53, -2, TOP, -42, 42),
  box('wallN', -53, 53, -2, TOP, -43, -42), box('wallS', -53, 53, -2, TOP, 42, 43),
  box('pavement', -6, -ROAD, 0, KERB, -40, CANAL.z0), box('pavement', ROAD, 6, 0, KERB, -40, CANAL.z0),
  box('pavement', -6, -ROAD, 0, KERB, CANAL.z0, CANAL.z1), box('pavement', ROAD, 6, 0, KERB, CANAL.z0, CANAL.z1),
  box('pavement', -6, -ROAD, 0, KERB, CANAL.z1, 42), box('pavement', ROAD, 6, 0, KERB, CANAL.z1, 42),
  // Where the High Street ends: roadworks in the north, a bus that is going nowhere in the south.
  box('works', -6, 6, 0, 2.2, -40.5, -40), box('works', -6, 6, 0, 2.2, 41.5, 42),
);

// The lock: two gates with a plank to cross on, beside it the beam that opens them, right across the towpath. And a footbridge at the other end.
const GATES = [-30, -18];
for (const x of GATES) {
  add(
    box('lockgate', x - 0.4, x + 0.4, CANAL.bed, 0.06, CANAL.z0, CANAL.z1),
    box('beam', x + 0.5, x + 0.84, 0.62, 0.96, CANAL.z0 - 3.6, CANAL.z0 + 0.4), box('beam', x + 0.5, x + 0.84, 0.62, 0.96, CANAL.z1 - 0.4, CANAL.z1 + 3.6),
  );
}
const DECK = 1.5; // height of the footbridge
add(
  box('footbridge', 48.6, 51.4, DECK - 0.25, DECK, CANAL.z0 - 0.6, CANAL.z1 + 0.6),
  ramp('footbridge', 48.6, 51.4, CANAL.z0 - 6, 0, CANAL.z0 - 0.6, DECK, 0.25), ramp('footbridge', 48.6, 51.4, CANAL.z1 + 0.6, DECK, CANAL.z1 + 6, 0, 0.25),
  box('rail', 48.5, 48.6, DECK - 0.2, DECK + 1, CANAL.z0 - 0.6, CANAL.z1 + 0.6), box('rail', 51.4, 51.5, DECK - 0.2, DECK + 1, CANAL.z0 - 0.6, CANAL.z1 + 0.6),
);

// Two narrowboats: a step up from the towpath, and a cabin to dodge round.
for (const [x0, x1, z0, z1] of [[15, 29, -6.95, -4.85], [-49, -37, -1.15, 0.95]]) {
  add(box('boat', x0, x1, CANAL.bed, 0.4, z0, z1), box('cabin', x0 + 2.5, x1 - 3, 0.4, 1.15, z0 + 0.35, z1 - 0.35));
}

// ------------------------------------------------------------------------------------------------
// The railway: a viaduct on arches right across, with a bridge over the High Street

const [BACK, FRONT] = [-36, -29];
const PIERS = [[-52, -50.5], [-43.5, -42], [-35, -33.5], [-26.5, -25], [-18, -16.5], [-9.5, -6], [6, 9.5], [16.5, 18], [25, 26.5], [33.5, 35], [42, 43.5], [50.5, 52]];
for (const [x0, x1] of PIERS) add(box('pier', x0, x1, 0, 4.6, BACK, FRONT));
add(box('viaduct', -52, 52, 4.6, 7.4, BACK, FRONT), box('back', -52, -6, 0, 4.6, BACK - 0.4, BACK), box('back', 6, 52, 0, 4.6, BACK - 0.4, BACK));
/** The arches from west to east: what is behind the shutter, if anything. open: one can walk in. */
export const ARCHES = [
  { x0: -50.5, x1: -43.5, open: false, what: 'store' }, { x0: -42, x1: -35, open: false, what: 'studio' }, { x0: -33.5, x1: -26.5, open: false, what: 'mural' },
  { x0: -25, x1: -18, open: true, what: 'garage' }, { x0: -16.5, x1: -9.5, open: true, what: 'gym' },
  { x0: 9.5, x1: 16.5, open: false, what: 'store' }, { x0: 18, x1: 25, open: true, what: 'trainers' }, { x0: 26.5, x1: 33.5, open: false, what: 'mural' },
  { x0: 35, x1: 42, open: false, what: 'store' }, { x0: 43.5, x1: 50.5, open: false, what: 'store' },
];
for (const a of ARCHES) if (!a.open) add(box('shutter', a.x0, a.x1, 0, 4.6, FRONT - 0.5, FRONT - 0.3));
add(
  // The garage: a bench along the back, a motor on its jack. The gym: a mat, a bag, weights. The trainers: a counter.
  box('bench', -24, -19, 0, 0.9, BACK, BACK + 0.8), box('motor', -23.6, -21.8, 0, 1.35, -34.2, -30.4),
  box('mat', -15.6, -10.4, 0, 0.1, -35, -30), box('weights', -16.4, -15.8, 0, 1.1, -35.6, -33.4),
  box('counter', 19.4, 23.6, 0, 1, -33, -32.3), box('shelf', 18, 25, 0, 2.6, BACK, BACK + 0.5),
);

// ------------------------------------------------------------------------------------------------
// The houses. front: which way they look (-x, +x, -z, +z), as a yaw; key: who is in there, see FRONTS in the drawing

export const HOUSES = [];
const [EAST, WEST, SOUTH, NORTH] = [Math.PI / 2, -Math.PI / 2, 0, Math.PI];
function house(key, x0, x1, z0, z1, floors, face, more = {}) {
  add(box('house', x0, x1, 0, TOP, z0, z1, { key }));
  HOUSES.push({ key, x0, x1, z0, z1, floors, face, ...more });
}
// High Street, beyond the bridge and north of the canal
house('north', -52, -6, -42, -36.4, 4, EAST);
house('north', 6, 52, -42, -36.4, 4, WEST);
house('vinyl', -12, -6, -29, -21, 3, EAST);
house('chicken', -12, -6, -15, -10, 3, EAST);
house('chippy', 6, 12, -29, -22.5, 3, WEST);
house('hair', 6, 12, -22.5, -17, 3, WEST);
house('parcels', 6, 12, -14, -10, 2, WEST);
// High Street, west side
house('cafe', -12, -6, 4, 9.5, 3, EAST);
house('phones', -12, -6, 9.5, 14, 3, EAST);
house('tools', -12, -6, 17, 23, 3, EAST);
house('norf', -12, -6, 23, 28.5, 3, EAST);
house('barber', -12, -6, 28.5, 33, 3, EAST);
house('basko', -12, -6, 33, 42, 2, EAST);
// High Street, east side
house('doner', 6, 12, 4, 9.5, 3, WEST);
house('saris', 6, 12, 9.5, 15, 3, WEST);
house('quid', 6, 12, 18, 24, 3, WEST);
house('mithai', 6, 12, 24, 29, 3, WEST);
house('empty', 6, 12, 29, 33, 3, WEST);
// The Flats
house('blockA', -52, -44, 8, 42, 7, EAST);
house('blockB', -40, -12, 35, 42, 5, NORTH);
// The station is open to the street: a back wall and two sides.
add(box('station', 14, 15, 0, 5, 33, 42), box('station', 6.6, 14, 0, 5, 33, 33.5), box('station', 6.6, 14, 0, 5, 41.4, 42), box('gates', 11.6, 11.9, 0, 1.1, 34.6, 40.4));

// ------------------------------------------------------------------------------------------------
// Boarded Row: two terraces facing each other. Eight of the twelve are boarded up, and one of those can be yours

/** Everything about a bando that is outside: number on the door, where the door is, which way it looks. */
export const BANDOS = [];
const ROW = { x0: 18, w: 5, north: 17, south: 27 };
for (let i = 0; i < 6; i++) {
  for (const side of [0, 1]) {
    const x0 = ROW.x0 + i * ROW.w;
    const z = side ? ROW.south : ROW.north;
    const lived = side ? i === 0 || i === 3 : i === 2 || i === 5; // somebody lives here in peace
    const n = 2 * i + 1 + side;
    house(lived ? 'home' : 'bando', x0, x0 + ROW.w, side ? z : z - 11, side ? z + 15 : z, 2, side ? NORTH : SOUTH, { n });
    if (!lived) BANDOS.push({ n, door: [x0 + 1.3, KERB, z + (side ? -0.75 : 0.75)], yaw: side ? NORTH : SOUTH });
  }
}
add(box('pavement', 18, 48, 0, KERB, ROW.north, 19), box('pavement', 18, 48, 0, KERB, 25, ROW.south));

/**
 * Inside a bando: one room each, all alike, under the ground where nobody can see them. p of a thing: counted from the
 * middle of the floor. The door is in the wall at -z.
 */
export const ROOM = {
  half: [3.4, 2.7], high: 2.7, y: -14,
  door: [0, 0, -2.2], tin: [2.7, 0, -1.9], shelf: [-2.7, 0, 0.2], bench: [-1.3, 0, 2.1], bed: [2.4, 0, 1.7], weights: [0.9, 0, 2.1], sofa: [2.6, 0, -0.4],
};
/**
 * Every house has been cut into two flats, as everywhere in London: enough for sixteen people. The middle of each floor, the first eight in the order of
 * BANDOS, then the same doors once more. That second row lies outside the district, where nobody above has to look through its walls.
 */
export const ROOMS = [0, 55].flatMap((z) => BANDOS.map((_, i) => [-42 + i * 12, ROOM.y, z]));
/** The house a flat is in. */
export const houseOf = (room) => room % BANDOS.length;
const dig = ([x, y, z]) => {
  const [hx, hz] = ROOM.half;
  const { high } = ROOM;
  add(
    box('room', x - hx - 0.3, x + hx + 0.3, y - 0.3, y, z - hz - 0.3, z + hz + 0.3), box('room', x - hx - 0.3, x + hx + 0.3, y + high, y + high + 0.3, z - hz - 0.3, z + hz + 0.3),
    box('room', x - hx - 0.3, x - hx, y, y + high, z - hz, z + hz), box('room', x + hx, x + hx + 0.3, y, y + high, z - hz, z + hz),
    box('room', x - hx - 0.3, x + hx + 0.3, y, y + high, z - hz - 0.3, z - hz), box('room', x - hx - 0.3, x + hx + 0.3, y, y + high, z + hz, z + hz + 0.3),
  );
};
BANDOS.forEach((b, i) => {
  b.room = ROOMS[i];
  dig(ROOMS[i]);
});

// ------------------------------------------------------------------------------------------------
// What stands about

// The market: two rows of stalls along an aisle, looking at each other. what: which goods lie on it.
export const STALLS = [
  { what: 'chai', x: -20, z: -14.2, face: NORTH }, { what: 'phones', x: -25.5, z: -14.2, face: NORTH }, { what: 'rugs', x: -38.5, z: -14.2, face: NORTH }, { what: 'fruit', x: -44, z: -14.2, face: NORTH },
  { what: 'caps', x: -20, z: -21.8, face: SOUTH }, { what: 'vinyl', x: -25.5, z: -21.8, face: SOUTH }, { what: 'trainers', x: -32, z: -21.8, face: SOUTH }, { what: 'jackets', x: -38.5, z: -21.8, face: SOUTH },
  { what: 'plants', x: -44, z: -21.8, face: SOUTH },
];
for (const s of STALLS) {
  const k = s.face === NORTH ? 1 : -1;
  add(box('stall', s.x - 1.35, s.x + 1.35, 0, 0.92, s.z - 0.4, s.z + 0.4, { key: s.what }));
  for (const dx of [-1.3, 1.3]) add(box('post', s.x + dx - 0.04, s.x + dx + 0.04, 0, 2.4, s.z + k * 1.3 - 0.04, s.z + k * 1.3 + 0.04));
}
add(
  box('gatepost', -12.4, -11.8, 0, 4.2, -21, -20.4), box('gatepost', -12.4, -11.8, 0, 4.2, -15.6, -15),
  box('fox', -33.1, -30.9, 0, 1.1, -15.4, -13.2), // the bronze fox on its plinth, where everybody meets
  // The Wharf
  box('container', 27, 33, 0, 2.6, -27.6, -25.2), box('container', 36, 38.4, 0, 2.6, -28, -22), box('container', 41, 47, 0, 2.6, -18.4, -16), box('container', 14.5, 16.9, 0, 2.6, -27.5, -21.5),
  box('van', 21.2, 23.3, 0, 2.3, -20.5, -15.7), // its doors look south: the boot sale
  box('crate', 31.5, 32.7, 0, 0.9, -15.8, -14.6), box('crate', 32.9, 34.1, 0, 0.9, -15.4, -14.2), box('crate', 36.4, 37.6, 0, 0.9, -13.6, -12.4), box('crane', 40, 41.2, 0, TOP, -12.8, -11.6),
  // The Flats: a football cage, lock-ups, bins, planters
  box('lockups', -23, -17, 0, 2.6, 25, 31),
  box('planter', -41, -38.4, 0, 0.55, 26.4, 29), box('planter', -32, -29.4, 0, 0.55, 29.6, 32.2), box('seat', -36.6, -34.4, 0, 0.45, 26.6, 27.1), box('seat', -36.6, -34.4, 0, 0.45, 31.4, 31.9),
  box('bins', -13, -12.1, 0, 1.15, 26, 30), box('bins', -43.8, -43, 0, 1.15, 14, 17),
  // Boarded Row
  box('skip', 13.6, 15.4, 0, 1.25, 22.4, 26), box('planter', 13, 15, 0, 0.55, 8, 10), box('bins', 12.2, 13.2, 0, 1.15, 29.5, 32.5),
);
/**
 * The Cage: the football cage between the flats, and the arena of the town (shared/cage.js). Two gates, one in the north at x1, one
 * in the south at x0, each `gap` wide; three steps in the east from which everybody can see in, and a light at every corner.
 */
export const CAGE = { x0: -39, x1: -25, z0: 10.5, z1: 20.5, high: 3, gap: 2, corners: [[-36.8, 0, 15.5], [-27.2, 0, 15.5]], steps: { x0: -23.8, x1: -20.8, z0: 11, z1: 20 } };
add(
  box('fence', CAGE.x0, CAGE.x1 - CAGE.gap, 0, CAGE.high, CAGE.z0 - 0.05, CAGE.z0 + 0.05), box('fence', CAGE.x0 + CAGE.gap, CAGE.x1, 0, CAGE.high, CAGE.z1 - 0.05, CAGE.z1 + 0.05),
  box('fence', CAGE.x0 - 0.05, CAGE.x0 + 0.05, 0, CAGE.high, CAGE.z0, CAGE.z1), box('fence', CAGE.x1 - 0.05, CAGE.x1 + 0.05, 0, CAGE.high, CAGE.z0, CAGE.z1),
);
for (let i = 0; i < 3; i++) add(box('steps', CAGE.steps.x0 + i, CAGE.steps.x0 + i + 1, 0, 0.4 * (i + 1), CAGE.steps.z0, CAGE.steps.z1));
for (const [x, z] of [[CAGE.x0 - 0.5, CAGE.z0 - 0.5], [CAGE.x1 + 0.5, CAGE.z0 - 0.5], [CAGE.x0 - 0.5, CAGE.z1 + 0.5], [CAGE.x1 + 0.5, CAGE.z1 + 0.5]]) add(box('mast', x - 0.12, x + 0.12, 0, 7, z - 0.12, z + 0.12));
// Cars at the kerb, two boxes each: bonnet and cabin. along: do they stand along the street that runs from west to east?
export const CARS = [
  { x: 2.45, z: -21, along: false }, { x: -2.45, z: -12.5, along: false }, { x: -2.45, z: 21, along: false }, { x: -2.45, z: 27.5, along: false },
  { x: 23, z: 19.95, along: true }, { x: 33, z: 24.05, along: true }, { x: 43.5, z: 19.95, along: true },
];
for (const { x, z, along } of CARS) {
  const [a, b] = along ? [2.05, 0.86] : [0.86, 2.05];
  const [c, d] = along ? [1.05, 0.76] : [0.76, 1.05];
  add(box('car', x - a, x + a, 0, 0.88, z - b, z + b), box('carTop', x - c, x + c, 0.88, 1.4, z - d, z + d));
}
add(box('bus', 0.85, 3.35, 0, 4.3, 22.5, 33)); // number 24 to nowhere, engine off, at the stop outside the station
add(box('shelter', 5.5, 5.6, KERB, 2.4, 25.5, 29.5), box('kiosk', 3.7, 4.05, KERB, 2.5, 12.2, 13.2), box('kiosk', -4.05, -3.7, KERB, 2.5, -20.4, -19.4));
/** Street lamps: where the light comes from at night. */
export const LAMPS = [
  [-3.95, -34], [3.95, -26], [-3.95, -17.5], [3.95, -11.5], [-3.95, 3.2], [3.95, 11], [-3.95, 19], [3.95, 21], [-3.95, 31], [3.95, 37],
  [-13.2, -11.4], [-36, -10.6], [-49.5, -10.6], [14.8, -10.2], [27, -11.2], [45.6, -9.4], [-13.4, 4.6], [-35, 5.2], [-42.4, 22], [-23.2, 21.2], [-15.6, 22],
  [12.8, 19.6], [20.5, 18.75], [30.5, 25.25], [40.5, 18.75], [49.2, 23], [49.4, 34],
];
for (const [x, z] of LAMPS) add(box('lamp', x - 0.07, x + 0.07, 0, 5, z - 0.07, z + 0.07));

// ------------------------------------------------------------------------------------------------
// Places where something can be done: stand at p, look along yaw, press Grab

/**
 * kind: what goes on there (see shared/trade.js). keeper: a name out of CAST, or a look of their own, where they stand and which
 * way they look. r: from how far away one can do business; safe: nobody can hurt or be hurt this near to p.
 */
const shop = (key, kind, name, p, yaw, keeper, behind = 1.5) => ({
  key, kind, name, p, yaw, r: 1.9, safe: 2.4,
  keeper: { ...keeper, p: [p[0] + Math.sin(yaw) * behind, p[1], p[2] + Math.cos(yaw) * behind], yaw: yaw + Math.PI },
});
export const PLACES = [
  { key: 'tube', kind: 'tube', name: 'Camlock Station', p: [10.4, 0, 37.5], yaw: EAST, r: 2.2, safe: 0, keeper: null },
  shop('doner', 'food', 'Organ Doner', [5.2, KERB, 6.8], EAST, { name: 'Uncle Sami', look: 'cap', skin: 2 }),
  shop('cafe', 'food', "Hooyo's Kitchen", [-5.2, KERB, 6.8], WEST, { name: 'Hooyo Amina', look: 'hijab', skin: 5 }),
  shop('tools', 'arms', "Nan's Hardware", [-5.2, KERB, 20], WEST, { name: 'Nan', look: 'nan', skin: 0 }),
  shop('norf', 'armour', 'NORF', [-5.2, KERB, 25.8], WEST, { name: 'Imran', look: 'kurta', skin: 3 }),
  shop('barber', 'looks', 'Fresh Trim', [-5.2, KERB, 30.8], WEST, { name: 'Tunde', look: 'trim', skin: 5 }),
  shop('quid', 'sell', 'Quid Pro Quo', [5.2, KERB, 21], EAST, { name: 'Auntie Meena', look: 'auntie', skin: 3 }),
  shop('gym', 'gym', "Big Kev's Gym", [-13, 0, -29], NORTH, { name: 'Big Kev', look: 'gaffer', skin: 0 }, 2.4),
  shop('garage', 'care', 'Arch 4 Repairs', [-20.4, 0, -33.6], NORTH, { name: 'Big Harj', look: 'turban', skin: 2 }, 0.75),
  shop('laces', 'trade', 'Lace Up', [-32, 0, -20.8], NORTH, { name: 'Hodan', look: 'hoops', skin: 5 }, 2),
  shop('vintage', 'garms', '2004 Called', [-38.5, 0, -20.8], NORTH, { name: 'Shaz', look: 'hoops', skin: 0 }, 2),
  shop('bally', 'garms', 'Bally Good', [-20, 0, -20.8], NORTH, { name: 'Chidi', look: 'bally', skin: 5 }, 2),
  shop('kicks', 'trade', 'Kicks and Mortar', [21.5, 0, -31.6], NORTH, { name: 'Yusuf', look: 'thobe', skin: 2 }, 2.2),
  shop('boot', 'boot', 'The Boot Sale', [22.25, 0, -14.8], NORTH, { name: 'Moped Mike', look: 'helmet', skin: 0 }, 0.6),
  { ...shop('cage', 'cage', 'The Cage', [-26, 0, 9.3], SOUTH, { name: 'Lollipop Pat', look: 'nan', skin: 0 }), keeper: { name: 'Lollipop Pat', look: 'nan', skin: 0, p: [-23.9, 0, 9.6], yaw: WEST } },
  { key: 'board', kind: 'board', name: 'The Notice Board', p: [-5.3, KERB, 2.4], yaw: WEST, r: 1.7, safe: 0, keeper: null },
  { key: 'rack', kind: 'rack', name: 'Basko Trolleys', p: [-5.2, KERB, 38], yaw: WEST, r: 2.4, safe: 0, keeper: null },
  { key: 'busk', kind: 'busk', name: 'The Busking Spot', p: [-9, 0, -8.6], yaw: SOUTH, r: 1.6, safe: 0, keeper: null },
];
for (const b of BANDOS) PLACES.push({ key: `bando${b.n}`, kind: 'bando', name: `${b.n} Boarded Row`, p: b.door, yaw: b.yaw + Math.PI, r: 1.5, safe: 0, keeper: null, n: b.n });

/**
 * The safe streets: cameras everywhere, so weapons stay in the coat and nobody can hurt anybody, however long they stay. Whoever has just been in
 * a fight brings it along for a few seconds. In the Cage only the two who called each other out count. Everywhere else is the road: anybody can start
 * on anybody, and that is where the money is.
 */
export const SAFE = [
  { key: 'high', name: 'High Street', x0: -12, x1: 12, z0: 1, z1: 42 }, { key: 'high', name: 'High Street', x0: 12, x1: 14, z0: 33.4, z1: 41.5 },
  { key: 'market', name: 'Old Stables', x0: -52, x1: -12, z0: -36, z1: -10 },
  { key: 'cage', name: 'The Cage', x0: -42.6, x1: -12, z0: 6.6, z1: 24.6 },
];
const inCage = (x, z) => x > CAGE.x0 && x < CAGE.x1 && z > CAGE.z0 && z < CAGE.z1;
/** What counts here: 'safe', 'cage' or 'road'. Down in the rooms under the street it is always safe. */
export const zoneAt = (x, y, z) => (y < -5 ? 'safe' : inCage(x, z) ? 'cage' : SAFE.some((a) => x >= a.x0 && x < a.x1 && z >= a.z0 && z < a.z1) ? 'safe' : 'road');

/**
 * The parts of the district, each with a wall: a mural 4 m wide and 2.4 m high whose middle is at p, seen from yaw. by: how one gets it.
 * paint: a crew paints it, out on the road. cage: it shows whoever holds the Cage. most: the crew that holds most of the painted ones.
 */
export const PARTS_OF_TOWN = [
  { key: 'high', name: 'High Street', x0: -12, x1: 12, z0: 1, z1: 42, wall: { by: 'cage', p: [5.98, 1.75, 31], yaw: WEST, stand: [5, KERB, 31] } },
  { key: 'bridge', name: 'Bridge End', x0: -12, x1: 12, z0: -42, z1: 1, wall: { by: 'paint', p: [-6.02, 2, -32.5], yaw: EAST, stand: [-5, KERB, -32.5] } },
  { key: 'market', name: 'Old Stables', x0: -52, x1: -12, z0: -42, z1: -7, wall: { by: 'most', p: [-30, 1.9, -29.28], yaw: SOUTH, stand: [-30, 0, -28.3] } },
  { key: 'wharf', name: 'The Wharf', x0: 12, x1: 52, z0: -42, z1: -7, wall: { by: 'paint', p: [30, 1.9, -29.28], yaw: SOUTH, stand: [30, 0, -28.3] } },
  { key: 'flats', name: 'The Flats', x0: -52, x1: -12, z0: -7, z1: 42, wall: { by: 'paint', p: [-26, 1.8, 34.98], yaw: NORTH, stand: [-26, 0, 34] } },
  { key: 'row', name: 'Boarded Row', x0: 12, x1: 52, z0: -7, z1: 42, wall: { by: 'paint', p: [51.98, 1.8, 22], yaw: WEST, stand: [51, 0, 22] } },
];
export const partAt = (x, z) => PARTS_OF_TOWN.find((a) => x >= a.x0 && x < a.x1 && z >= a.z0 && z < a.z1) || PARTS_OF_TOWN[0];

/** Front doors where somebody waits for their dinner, in the order in which they ring. */
export const DOORS = [
  { name: '12 Lockside, The Flats', p: [-43.2, 0, 12], yaw: WEST }, { name: 'The narrowboat Dave', p: [22, 0, -7.8], yaw: SOUTH }, { name: '6 Boarded Row', p: [29.3, KERB, 17.8], yaw: NORTH },
  { name: 'Studio 2, under the arches', p: [-38.5, 0, -28.6], yaw: NORTH }, { name: '40 Lockside, The Flats', p: [-34, 0, 34.2], yaw: SOUTH }, { name: 'The crane on the Wharf', p: [42, 0, -12.2], yaw: WEST },
  { name: '31 Lockside, The Flats', p: [-43.2, 0, 36], yaw: WEST }, { name: 'The Vinyl Countdown', p: [-5.3, KERB, -25], yaw: WEST }, { name: '1 Boarded Row', p: [19.3, KERB, 26.2], yaw: SOUTH },
  { name: 'Arch 10, the far end', p: [47, 0, -28.6], yaw: NORTH }, { name: 'The boat by the lock', p: [-43, 0, 1.8], yaw: NORTH }, { name: '7 Boarded Row', p: [34.3, KERB, 26.2], yaw: SOUTH },
];
/** Where shopping trolleys end up. On the bed of the canal. */
export const SUNK = [[-46.5, -3.6], [-34, -4.4], [-24, -2.2], [-10.5, -4.6], [10.5, -1.6], [33, -3], [38.5, -5.2], [45, -1.4]];

// ------------------------------------------------------------------------------------------------
// Ways: the pavements and paths as a net, for whoever does not steer themselves, and for the arrow on the phone

const WAY = [
  // West pavement of the High Street from south to north, then the east one
  ['w1', -4.9, 39.5], ['w2', -4.9, 33], ['w3', -4.9, 25.8], ['w4', -4.9, 20], ['w5', -4.9, 15.5], ['w6', -4.9, 6.8], ['w7', -4.9, 2.5], ['w8', -4.9, -3], ['w9', -4.9, -8.5], ['w10', -4.9, -14], ['w11', -5.2, -18], ['w12', -4.9, -25], ['w13', -4.9, -32.5], ['w14', -4.9, -38.5],
  ['e1', 4.9, 37.5], ['e2', 4.8, 31.2], ['e3', 4.6, 24], ['e4', 4.9, 21], ['e5', 4.9, 16.5], ['e6', 4.9, 6.8], ['e7', 4.9, 2.5], ['e8', 4.9, -3], ['e9', 4.9, -8.5], ['e10', 4.9, -15.5], ['e11', 4.9, -20], ['e12', 4.9, -25], ['e13', 4.9, -32.5], ['e14', 4.9, -38.5],
  ['station', 9, 37.5],
  // The market
  ['m1', -9, -18], ['m2', -15, -18], ['m3', -22.8, -18], ['m4', -28.5, -18], ['m5', -35.4, -18], ['m6', -41.2, -18], ['m7', -48, -18],
  ['n1', -13.5, -26], ['n2', -22.8, -26], ['n3', -28.5, -26], ['n4', -35.4, -26], ['n5', -41.2, -26], ['n6', -48, -26],
  ['s1', -15, -11.7], ['s2', -22.8, -11.7], ['s3', -28.5, -11.7], ['s4', -35.4, -11.7], ['s5', -41.2, -11.7], ['s6', -48, -11.7], ['gym', -13, -29.5], ['garage', -20, -30],
  // Towpaths, the lock and the footbridge
  ['t1', -12, -8.5], ['t2', -24, -8.5], ['t3', -36, -8.5], ['t4', -48, -8.5], ['g1', -18, -8], ['g2', -18, 2], ['g3', -30, -8], ['g4', -30, 2],
  ['l1', -12, 2.5], ['l2', -24, 2.5], ['l3', -36, 2.5], ['l4', -48, 2.5], ['u1', -18, 5.6], ['u2', -30, 5.6],
  ['t5', 13, -8.5], ['t6', 24, -8.5], ['t7', 38, -8.5], ['l5', 15, 2.5], ['l6', 32, 2.5], ['l7', 46.5, 2.5], ['f1', 50, -13.8], ['f2', 50, -7], ['f3', 50, 1], ['f4', 50, 7.8],
  // The Wharf
  ['h1', 9, -15.5], ['h2', 13.2, -15.5], ['h3', 13.2, -20.5], ['h4', 18.8, -20.5], ['h5', 18.8, -13], ['h6', 26, -13], ['h7', 26, -22], ['h8', 34.5, -19.5], ['h9', 39.6, -20.5], ['h10', 48.5, -20.5], ['h11', 48.5, -14.4], ['h12', 38.8, -14.8], ['h13', 21.5, -28], ['h14', 34.4, -28.2], ['h15', 44, -27], ['h16', 30, -20.5],
  // The Flats
  ['a1', -9, 15.5], ['a2', -14, 15.5], ['a3', -14, 8], ['a4', -23, 8], ['a5', -41.5, 8], ['a6', -41.5, 18.5], ['a7', -41.5, 24], ['a8', -24, 22.6], ['a9', -14.2, 24.5], ['a10', -26.5, 24], ['a11', -26.5, 33], ['a12', -14.8, 33.6], ['a13', -37.5, 33], ['a14', -42, 33], ['a15', -37.5, 24], ['c1', -26, 9.4], ['c2', -26, 12.5], ['c3', -32, 15.5], ['c4', -38, 18.5], ['c5', -38, 21.6],
  // Boarded Row
  ['r1', 9, 16.5], ['r2', 15.8, 16.5], ['r3', 16.6, 21.5], ['r4', 19.3, 18], ['r5', 33, 18], ['r6', 48.6, 18], ['r7', 16.4, 25.4], ['r8', 19.3, 26], ['r9', 33, 26], ['r10', 48.6, 26], ['r11', 50.4, 22], ['r12', 50.4, 38], ['r13', 16.6, 5], ['r14', 16.5, 38],
];
/** Crossings and paths: pairs of names. thin: only for one at a time, and no place to stroll. */
const LINKS = [
  'w1 w2 w3 w4 w5 w6 w7 w8 w9 w10 w11 w12 w13 w14', 'e1 e2 e3 e4 e5 e6 e7 e8 e9 e10 e11 e12 e13 e14', 'e1 station', 'w1 e1', 'w5 e5', 'w7 e7', 'w9 e9', 'w12 e12', 'w14 e14',
  'w11 m1 m2 m3 m4 m5 m6 m7', 'n1 n2 n3 n4 n5 n6', 's1 s2 s3 s4 s5 s6', 'm2 n1', 'm3 n2', 'm4 n3', 'm5 n4', 'm6 n5', 'm7 n6', 'm2 s1', 'm3 s2', 'm4 s3', 'm5 s4', 'm6 s5', 'm7 s6', 'n1 gym', 'n2 garage',
  'w9 t1 s1', 's2 t2', 's5 t3', 's6 t4', 't3 t4', 'w7 l1', 'l1 a3', 'l1 u1 l2 u2 l3 l4', 'l2 a4', 'l3 a5',
  'e9 t5 t6 t7 f1', 'e7 l5 l6 l7', 'l7 f4', 'l5 r13', 'f1 f2 f3 f4', 'e10 h1 h2 h3 h4 h7', 'h2 h5 h6 h7 h16 h8 h9 h10 h11 f1', 'h5 t6', 'h6 t6', 'h12 t7', 'h12 h8', 'h4 h13', 'h7 h13', 'h8 h14', 'h9 h15 h10', 'h2 t5',
  'w5 a1 a2 a3 a4 a5 a6 a7 a15 a10 a8 a9 a2', 'a10 a11 a13 a14 a7', 'a11 a12 a9', 'a13 a15', 'a4 c1 c2 c3', 'c4 c5 a15',
  'e5 r1 r2 r3 r4 r5 r6 r11 r10 r9 r8 r7 r3', 'r11 r12', 'r2 r13', 'r7 r14', 'f4 r6',
];
const THIN = ['g1 g2', 'g3 g4', 'g1 t2', 'g3 t3', 'g2 l2', 'g4 l3', 'c3 c4']; // the last one leads through the Cage: residents walk round it

/** The net: nodes [x, z], and edges [from, to, metres, thin]. */
export const WAYS = { names: [], nodes: [], edges: [], from: [] };
for (const [name, x, z] of WAY) {
  WAYS.names.push(name);
  WAYS.nodes.push([x, z]);
  WAYS.from.push([]);
}
const link = (line, thin) => {
  const names = line.split(' ');
  for (let i = 1; i < names.length; i++) {
    const a = WAYS.names.indexOf(names[i - 1]);
    const b = WAYS.names.indexOf(names[i]);
    const [p, q] = [WAYS.nodes[a], WAYS.nodes[b]];
    const n = WAYS.edges.length;
    WAYS.edges.push([a, b, Math.hypot(p[0] - q[0], p[1] - q[1]), thin]);
    WAYS.from[a].push(n);
    WAYS.from[b].push(n);
  }
};
for (const l of LINKS) link(l, false);
for (const l of THIN) link(l, true);

/** Rounds that passers-by walk for ever, as names of WAYS: down one side of the street and up the other, through the market, along the water. */
export const ROUNDS = [
  'w1 w2 w3 w4 w5 w6 w7 w8 w9 w10 w11 w12 w13 w14 e14 e13 e12 e11 e10 e9 e8 e7 e6 e5 e4 e3 e2 e1',
  'w11 m1 m2 m3 m4 m5 m6 m7 n6 n5 n4 n3 n2 n1 m2 s1 s2 s3 s4 s5 s6 m7 m6 m5 m4 m3 m2 m1',
  'e7 l5 r13 r2 r3 r4 r5 r6 f4 l7 l6 l5',
  'w5 a1 a2 a3 a4 a5 a6 a7 a14 a13 a11 a12 a9 a2 a1',
  'e10 h1 h2 h5 h6 t6 t5 e9',
];

for (const room of ROOMS.slice(BANDOS.length)) dig(room); // from here on in the order in which it came, so that every other box keeps its number
// At the Cage: Pat's corner, the trolley with the music; and the pole of the camera where the market meets the canal.
add(box('pat', -22.7, -20.9, 0, 0.9, 10.2, 10.95), box('sound', -22.6, -20.9, 0, 1.2, 20.05, 20.75), box('cctv', -24.96, -24.84, 0, 4.3, -10.46, -10.34));

/** The same shape as any other map, so that simulation, bench and drawing need to know nothing new; what is more is under its own names. */
export const town = {
  key: 'town',
  name: 'Camlock',
  place: 'Market, canal and trouble, NW12',
  half: [52, 42],
  round: false,
  indoor: false,
  killY: -20,
  killKind: 'fall',
  boxes,
  movers: {},
  spawns: [[8, 0, 36], [8, 0, 39], [9.8, 0, 35.4], [9.8, 0, 39.8], [7.4, 0, 37.5], [8.8, 0, 34.4], [8.8, 0, 40.6], [10.4, 0, 37.5]],
  pads: [],
  doners: [],
  hazards: () => [],
  cues: () => [],
  water: [{ x0: -52, x1: 52, z0: CANAL.z0, z1: CANAL.z1, y: CANAL.water }],
};
