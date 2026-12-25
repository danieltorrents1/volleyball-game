// Night Bus N29: three double-deckers abreast through a wet West End at midnight, and a fight on top of all three.
import { THREE } from '../kit.js';
import { City } from './bus-city.js';
import { Bridge } from './bus-bridge.js';
import { BUSES, Fleet } from './bus-fleet.js';
import { SIGNS, STENCILS } from './bus-paint.js';
import { Warning } from './bus-warning.js';
import { Rain, skyline } from './bus-weather.js';
import { Paint, haloMaterial } from './tube-tools.js';

const HAZE = '#4b3f6b';

/** A sheet with all its pictures painted, and a function that hangs one of them somewhere at `scale` times its size. */
function gallery(size, pictures) {
  const paint = new Paint(size, 74);
  for (const [name, [w, h, draw, density]] of Object.entries(pictures)) paint.add(w, h, draw, { name, density });
  paint.geometry(); // painted, but not hung anywhere yet
  return [paint, (name, place, scale = 1) => paint.add(pictures[name][0] * scale, pictures[name][1] * scale, null, { name, ...place })];
}

export function build(kit, map, { quality = 'high' } = {}) {
  const group = new THREE.Group();
  const [signs, picture] = gallery(1024, SIGNS);
  const [stencils, stencil] = gallery(768, STENCILS);
  const glow = haloMaterial();
  const city = new City(kit, picture, () => signs.mesh(kit, { receive: false }), glow);
  const fleet = new Fleet(kit, { picture, stencil, signs, stencils });
  const bridge = new Bridge(kit, { picture, signs });
  const rain = new Rain(quality);
  const roofs = BUSES.map(() => new THREE.Vector2());
  const warning = new Warning(roofs);
  group.add(kit.sky({ top: '#0e1026', horizon: HAZE, bend: 1, radius: 180 }), skyline(kit, '#423760', '#93707c'));
  group.add(city.group, fleet.group, bridge.group, warning.mesh, rain.group);

  return {
    group,
    light: {
      sun: { color: '#e4e6ff', power: 1.9, from: [-3, 9, 4.5] },
      sky: { top: '#c3c2ff', ground: '#8a5a78', power: 1.75 },
      fog: { color: HAZE, near: 12, far: 60 },
      background: HAZE,
    },
    update(t, dt, view) {
      const time = view ? view.time : t;
      const movers = view.ground.movers;
      BUSES.forEach((bus, i) => roofs[i].set(movers[bus.key].p[0], movers[bus.key].p[2]));
      glow.uniforms.time.value = time;
      city.drive(t, dt);
      fleet.update(time, dt, movers);
      bridge.update(t, time, roofs);
      warning.update(t);
      rain.update(time, roofs);
    },
  };
}
