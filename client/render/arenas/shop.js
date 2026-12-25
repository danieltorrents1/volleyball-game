// Organ Doner, E21, well after midnight: the kebab shop, and the friendliest place on the estate to lose a
// limb. Each wall, the lamps and the ceiling are separate meshes so that the camera can look in from outside.
import { THREE } from '../kit.js';
import { ROOM, SPITS, lamplight } from './shop-light.js';
import { Flat } from './shop-flat.js';
import { paintShop } from './shop-paint.js';
import { makeProps } from './shop-props.js';
import { WALLS } from './shop-walls.js';
import { ceiling, footShadow, furnish, stripLights } from './shop-room.js';
import { haloMaterial, haloMesh, makeBulbs, makeCar, makeDoner, makeDyingTube, makeRain, makeScreens } from './shop-live.js';

const LINE = '#1d1a2a'; // soft ink: scenery is drawn more softly than the people in front of it

export function build(kit, map, { quality = 'high' } = {}) {
  const atlas = paintShop(quality === 'low' ? 0.5 : 1);
  const group = new THREE.Group();
  const glow = haloMaterial();
  const at = new THREE.Vector3();
  const room = {
    props: makeProps(atlas),
    /** Remembers a halo at a point given in the current frame of flat f. */
    halo(f, p, size, kind) {
      at.set(...p).applyMatrix4(f.stack[f.stack.length - 1]);
      f.halos.push({ p: [at.x, at.y, at.z], size, kind });
    },
  };
  const flat = () => Object.assign(new Flat(atlas), { halos: [], glass: new Flat(atlas) });
  const finish = (f, fill, o) => {
    const g = new THREE.Group();
    g.add(f.bake(o.light || lamplight, fill).mesh(kit, { ink: 0.009, inkColor: LINE, cast: false, fixed: true, ...o }));
    if (!f.glass.empty) g.add(f.glass.mesh(kit, { ink: 0, transparent: true, cast: false, fixed: true }));
    if (f.halos.length) g.add(haloMesh(f.halos, glow));
    group.add(g);
    return g;
  };

  const core = flat();
  furnish(core, map, room.props);
  const feet = footShadow(map);
  finish(core, 0.05, {
    cast: true,
    light: (x, y, z, nx, ny, nz, out) => {
      lamplight(x, y, z, nx, ny, nz, out);
      if (y > 0.03 || ny < 0.9) return;
      const k = feet(x, z);
      out[0] *= k;
      out[1] *= k;
      out[2] *= k;
    },
  });

  const sides = [];
  const wall = {};
  for (const [key, w] of Object.entries(WALLS)) {
    const f = flat();
    f.group(w.p, [0, w.yaw, 0], () => f.glass.group(w.p, [0, w.yaw, 0], () => w.draw(f, room)));
    wall[key] = finish(f, w.n[2] > 0 || w.n[0] > 0 ? 0.5 : 0.2, {});
    sides.push({ group: wall[key], n: w.n, d: w.d });
  }
  const roof = flat();
  ceiling(roof);
  sides.push({ group: finish(roof, 0.55, {}), n: [0, 1, 0], d: ROOM.top - 0.15 });
  const lamps = flat();
  stripLights(lamps, room);
  const lampGroup = finish(lamps, 0.4, {});
  sides.push({ group: lampGroup, n: [0, 1, 0], d: 2.6 });

  const live = animate(kit, atlas, { ...wall, lamps: lampGroup }, glow.uniforms.level.value);
  return {
    group,
    light: {
      sun: { color: '#f2f6ff', power: 2.1, from: [3.5, 8, 5] },
      sky: { top: '#e2ecff', ground: '#94807a', power: 2 },
      fog: { color: '#4c5670', near: 9, far: 46 },
      background: '#10131f',
      shadowSpan: 9,
    },
    update: live.update,
    event: live.event,
    sides,
    // `portrait` replaces the camera on an upright phone: the fighter in the upper half, floor below for the menu.
    menu: {
      p: [0.2, 1.62, 2.5], look: [-0.35, 1.32, -4], fov: 42, stand: [1.25, 0, -1.7, -0.3],
      portrait: { p: [0.95, 1.5, 3.6], look: [1.22, 0.3, -1.7], fov: 42, stand: [1.25, 0, -1.7, -0.12] },
    },
  };
}

function animate(kit, atlas, on, level) {
  const doners = SPITS.map((x, i) => {
    const mesh = makeDoner(kit, 3 + i, i ? 'thumb' : 'trainer');
    mesh.position.set(x, 1.06, -6.3);
    on.north.add(mesh);
    return mesh;
  });
  const screens = makeScreens(kit, atlas);
  screens.mesh.position.z = -6;
  on.north.add(screens.mesh);

  const bulbs = makeBulbs(kit);
  bulbs.mesh.position.set(-7.6, 0, 5.7);
  bulbs.mesh.rotation.y = Math.PI;
  const car = makeCar(kit);
  const rain = makeRain(kit, [[-7, -1.4], [-0.9, 0.9], [1.4, 7]], 0, 2.6);
  rain.mesh.position.z = 6.7;
  on.south.add(bulbs.mesh, car, rain.mesh);

  const tube = makeDyingTube(kit);
  on.lamps.add(tube);

  return {
    update(t, dt, view) {
      const time = view.time;
      doners[0].rotation.y = time * 0.5;
      doners[1].rotation.y = 2 - time * 0.42;
      screens.update(time, dt);
      bulbs.update(time, dt);
      // The tube mostly holds, then stutters for a second and a half.
      const s = time % 6.5;
      const alive = s > 1.5 || Math.sin(time * 41) + Math.sin(time * 67) > 0.5;
      tube.visible = alive;
      level[1] = alive ? 1 : 0.12;
      level[2] = 0.92 + 0.08 * Math.sin(time * 7) * Math.sin(time * 3.1);
      level[4] = 0.85 + 0.15 * Math.sin(time * 6);
      level[5] = Math.sin(time * 1.7) > 0.985 ? 1.8 : 0.9 + 0.1 * Math.sin(time * 31); // one fly fewer
      // One car in each direction every 22 seconds.
      const c = (time + 6) % 11;
      const way = Math.floor((time + 6) / 11) % 2 ? 1 : -1;
      car.position.set(way * (-13 + c * 4.6), -0.05, way > 0 ? 8.5 : 9.5);
      car.rotation.y = way > 0 ? 0 : Math.PI;
      car.visible = c < 5.8;
      rain.mesh.position.y = -((time * 4.2) % rain.period);
    },
    event(e) {
      if (e.k !== 'sever') return;
      bulbs.win();
      screens.next();
    },
  };
}
