// Night Bus N29: three double-deckers abreast through a wet West End at midnight, and a fight on top of all three.
import { THREE } from '../kit.js';
import { City } from './bus-city.js';
import { Bridge } from './bus-bridge.js';
import { BUSES, Fleet } from './bus-fleet.js';
import { SIGNS, STENCILS } from './bus-paint.js';
import { Warning } from './bus-warning.js';
import { Rain, skyline } from './bus-weather.js';
import { Paint, haloMaterial } from './tube-tools.js';

const HAZE = '#2c2826';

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
  group.add(kit.sky({ top: '#16171e', horizon: '#4a3f3a', bend: 0.5, radius: 180, clouds: 0.8, under: '#4a3c34', over: '#14161c' }), skyline(kit, '#1e1f22', '#4a3f38'));
  group.add(city.group, fleet.group, bridge.group, warning.mesh, rain.group);

  return {
    group,
    light: {
      sun: { color: '#d2d5f4', power: 1.9, from: [-3, 9, 4.5] },
      sky: { top: '#8c95a3', ground: '#6a5a48', power: 0.9 },
      fog: { color: HAZE, near: 12, far: 60 },
      background: HAZE,
      stand: [0, 2, 0],
      exposure: 1.15,
      room: [[-40, -4.2, -11], [40, 9, 11]],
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
