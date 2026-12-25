// The people you meet: who plays the bots. All of London, and nobody's origin says how strong or good they are: the
// level of a bot is chosen elsewhere, and everybody turns up at every level.
//
// look: a key of HATS, skin: a number in SKINS. Both can be chosen by any player as well.
import { HATS } from './constants.js';

const person = (name, look, skin) => ({ name, look, skin, hat: HATS.findIndex((h) => h.key === look) });

export const CAST = [
  person('Big Kev', 'gaffer', 0),
  person('Abdi', 'trim', 5),
  person('Big Harj', 'turban', 2),
  person('Shaz', 'hoops', 1),
  person('Auntie Meena', 'auntie', 3),
  person('Yusuf', 'thobe', 2),
  person('Moped Mike', 'helmet', 0),
  person('Hodan', 'hijab', 5),
  person('Adeer Farah', 'adeer', 5),
  person('Lil Dave', 'cap', 0),
  person('Imran', 'kurta', 3),
  person('Tunde', 'parka', 5),
  person('Nan', 'nan', 0),
  person('Smiley', 'bally', 1),
  person('Dizzy', 'bucket', 4),
  person('Biscuits', 'beanie', 3),
  person('Priya', 'hoops', 3),
  person('Zaynab', 'hijab', 2),
  person('Chantelle', 'parka', 4),
  person('Pigeon Pete', 'pigeon', 1),
  person('Kacper', 'hood', 0),
];

export const personOf = (name) => CAST.find((p) => p.name === name) || null;
