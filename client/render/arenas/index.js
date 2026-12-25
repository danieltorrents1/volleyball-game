// Arena key -> build(kit, map, opts). See `build` in any arena file for what it returns.
import { build as shop } from './shop.js';
import { build as estate } from './estate.js';
import { build as bridge } from './bridge.js';
import { build as tube } from './tube.js';
import { build as ben } from './ben.js';
import { build as bus } from './bus.js';
import { build as studio } from './studio.js';
import { build as town } from './town.js';

export const ARENAS = { estate, shop, bridge, tube, ben, bus, studio, town };
