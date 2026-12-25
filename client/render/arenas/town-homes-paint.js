// One atlas for the water, the market, the wharf, the homes and the rooms: they are often in one picture, and one atlas
// means one material. What is in it is painted in the files named *-paint.js, *-windows.js and *-signs.js beside this one.
import { Atlas } from './estate-flat.js';
import { signPictures } from './town-homes-signs.js';
import { windowPictures } from './town-homes-windows.js';
import { marketPictures } from './town-market-paint.js';
import { roomPictures } from './town-room-paint.js';
import { waterPictures } from './town-water-paint.js';
import { wharfPictures } from './town-wharf-paint.js';

const SIZE = 2048;
const made = new WeakMap();

/** The atlas of this town, painted when the first part asks for it. */
export function homesAtlas(town) {
  if (!made.has(town)) {
    const a = new Atlas(SIZE, SIZE, town.quality === 'low' ? 0.5 : 1);
    for (const pictures of [windowPictures, signPictures, marketPictures, waterPictures, wharfPictures, roomPictures]) pictures(a);
    made.set(town, a.paint());
  }
  return made.get(town);
}
