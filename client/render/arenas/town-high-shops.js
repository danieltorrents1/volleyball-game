// Camlock High Street, who is where: the colours and the build of every house in it. The map (shared/town.js) says where they
// stand; what is painted over the doors is in town-high-signs.js.
//
//   wall   [stuff, colour] of the upper floors: painted brick, each house in a colour of its own     trim   pilasters, sills, cornice
//   floor  what the ground floor consists of from left to right, seen from the street: [kind, metres, more]
//          win = shop window (more: which picture is behind it), door, flat = door of whoever lives upstairs (more: colour),
//          open = open counter (town-high-counters.js), wide = double door, bay = room for trolleys, shut = shutter, flush = a plain wall
//   up     windows of each upper floor, by name (town-high-art.js); '-' leaves the wall free, for the giant thing that hangs there
//   top    shape of the parapet: flat, step, gable, curve, twin      high   metres its parapet is higher than usual
//   lit    [colour, strength] of the light that comes out of the shop
const WARM = [1, 0.74, 0.44];
const COOL = [0.72, 0.9, 1];

export const SHOPS = {
  // West side, from the bridge southwards
  vinyl: {
    wall: ['stock', '#6b4aa6'], trim: '#e3ae48', floor: [['flat', 1, '#c3472f'], ['win', 2.95, 'vinyl'], ['door', 1.04, 'door-a'], ['win', 2.1, 'vinyl', 0.62]],
    up: [['lamp', '-', '-', 'plant'], ['dark', 'nan', 'pink', 'blind']], top: 'step', high: 0.35, lit: [[1, 0.66, 0.5], 1.1], awning: null, chimney: 1,
  },
  chicken: {
    wall: ['stock', '#e0a62a'], trim: '#b8252a', floor: [['door', 1.04, 'door-a'], ['win', 3.3, 'chicken']],
    up: [['store', '-', 'dark'], ['lamp', '-', 'blind']], top: 'curve', high: 0, lit: [[1, 0.6, 0.36], 1.4], awning: ['#b8252a', '#fff2c8'], chimney: 1,
  },
  cafe: {
    wall: ['stock', '#2f93c0'], trim: '#f2ede0', floor: [['open', 4.5]], up: [['plant', '-', 'lamp'], ['cat', 'dark', 'nan']], top: 'gable', high: 0, lit: [WARM, 1.5], awning: ['#1f6a94', '#f4f1e8'], chimney: 1,
  },
  phones: {
    wall: ['stock', '#d8487f'], trim: '#23202c', floor: [['win', 2.75, 'phones'], ['door', 1.04, 'door-a']], up: [['-', 'telly'], ['dark', 'pink']], top: 'twin', high: 0.2, lit: [[0.8, 0.86, 1], 1.1], awning: null, chimney: 0,
  },
  tools: {
    wall: ['stock', '#357055'], trim: '#dcb457', floor: [['open', 4.4]], up: [['store', '-', '-'], ['lamp', 'cat', 'dark']], top: 'step', high: 0, lit: [WARM, 1.5], awning: null, chimney: 1,
  },
  norf: {
    wall: ['stock', '#3a4150'], trim: '#7fc4ae', floor: [['open', 4.5]], up: [['-', '-', '-'], ['telly', 'dark', 'plant']], top: 'flat', high: 0.5, lit: [COOL, 1.4], awning: null, chimney: 0,
  },
  barber: {
    wall: ['stock', '#eee6d2'], trim: '#c3343a', floor: [['open', 3.5]], up: [['lamp', 'blind'], ['dark', 'telly']], top: 'curve', high: 0, lit: [[1, 0.86, 0.66], 1.5], awning: null, chimney: 1,
  },
  basko: {
    wall: ['red', '#a34a36'], trim: '#e2621c', floor: [['win', 2.18, 'basko', 0.55], ['bay', 3], ['wide', 1.9], ['win', 1.36, 'basko', 0.34]], up: [['store', 'dark', '-', '-', 'store']], top: 'flat', high: 0, lit: [[1, 0.88, 0.7], 1.5], awning: null, chimney: 0,
  },
  // East side, from the bridge southwards
  chippy: {
    wall: ['stock', '#2fa3a3'], trim: '#f2ede0', floor: [['flat', 1, '#e8b43a'], ['win', 3.6, 'chippy'], ['door', 1.04, 'door-b']], up: [['nan', '-', '-'], ['lamp', 'dark', 'plant']], top: 'gable', high: 0, lit: [[1, 0.84, 0.6], 1.3], awning: ['#17607e', '#f4f1e8'], chimney: 1,
  },
  hair: {
    wall: ['stock', '#ea7a56'], trim: '#4a2450', floor: [['win', 3.3, 'hair'], ['door', 1.04, 'door-a']], up: [['pink', '-', 'dark'], ['cat', '-', 'lamp']], top: 'twin', high: 0.3, lit: [[1, 0.7, 0.66], 1.1], awning: null, chimney: 0,
  },
  parcels: {
    wall: ['stock', '#b98a50'], trim: '#c3272c', floor: [['win', 2.3, 'parcels'], ['door', 1.04, 'door-b']], up: [['-', 'store']], top: 'flat', high: 0.1, lit: [WARM, 1], awning: null, chimney: 0,
  },
  doner: {
    wall: ['stock', '#c23a34'], trim: '#e9b13f', floor: [['open', 4.5]], up: [['dark', '-', 'telly'], ['nan', '-', 'dark']], top: 'step', high: 0.2, lit: [[1, 0.6, 0.32], 1.8], awning: null, chimney: 1,
  },
  saris: {
    wall: ['stock', '#b22f78'], trim: '#efc063', floor: [['door', 1.04, 'door-b'], ['win', 3.7, 'saris']], up: [['lamp', 'lamp', 'lamp'], ['blind', 'dark', 'cat']], top: 'curve', high: 0.15, lit: [[1, 0.8, 0.56], 1.2], awning: null, chimney: 0,
  },
  quid: {
    wall: ['stock', '#2f4f8c'], trim: '#e9b13f', floor: [['open', 4.4]], up: [['-', 'store', 'dark'], ['-', 'lamp', 'telly']], top: 'flat', high: 0.3, lit: [[1, 0.78, 0.5], 1.4], awning: null, chimney: 1,
  },
  mithai: {
    wall: ['stock', '#ef93ae'], trim: '#fff1dc', floor: [['win', 3.36, 'mithai'], ['door', 1.04, 'door-b']], up: [['-', '-', 'plant'], ['pink', 'dark', 'lamp']], top: 'gable', high: 0, lit: [[1, 0.8, 0.5], 1.4], awning: ['#8a2f5c', '#ffe0a0'], chimney: 0,
  },
  empty: {
    wall: ['stock', '#9a7a52'], trim: '#6a665c', floor: [['flush', 4]], up: [['dark', 'dark'], ['dark', 'dark']], top: 'flat', high: -0.1, lit: null, awning: null, chimney: 1,
  },
};

const BARE = 0.01; // all of it, but nobody has bothered to put anything there: it is only seen from inside the gym
/** From what height on the two sides of a house show: 0 = all of it, nobody stands beside it; 99 = never. [left, right], seen from the street. */
export const FLANKS = {
  vinyl: [0, BARE], chicken: [0, 0], cafe: [9, 0], phones: [0, 9], tools: [9, 0], norf: [9, 9], barber: [6.3, 9], basko: [0, 99],
  chippy: [7.3, 9], hair: [9, 0], parcels: [0, 0], doner: [0, 9], saris: [9, 0], quid: [0, 9], mithai: [9, 9], empty: [9, 7.6],
};
