// The Severed Arms, E1, late evening: the friendliest arena, and the room behind the title screen.
// Each wall, the lamps and the ceiling are separate meshes so that the camera can look in from outside.
import { THREE } from '../kit.js';
import { ROOM, lamplight } from './pub-light.js';
import { Flat } from './pub-flat.js';
import { paintPub } from './pub-paint.js';
import { makeProps } from './pub-props.js';
import { WALLS } from './pub-walls.js';
import { ceiling, footShadow, furnish, hangLamps } from './pub-room.js';
import { haloMaterial, haloMesh, makeBandit, makeCab, makeFire, makeRain, makeSign, makeTail } from './pub-live.js';

const LINE = '#23110f'; // brown ink: scenery is drawn more softly than the people in front of it

export function build(kit, map, { quality = 'high' } = {}) {
  const atlas = paintPub(quality === 'low' ? 0.5 : 1);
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
  ceiling(roof, room);
  sides.push({ group: finish(roof, 0.55, {}), n: [0, 1, 0], d: ROOM.top - 0.15 });
  const lamps = flat();
  hangLamps(lamps, room);
  sides.push({ group: finish(lamps, 0.4, {}), n: [0, 1, 0], d: 2.6 });

  const live = animate(kit, atlas, wall, glow.uniforms.level.value);
  return {
    group,
    light: {
      sun: { color: '#ffe6c0', power: 2.1, from: [3.5, 8, 5] },
      sky: { top: '#ffe2bd', ground: '#a8745c', power: 2 },
      fog: { color: '#5e4038', near: 9, far: 46 },
      background: '#17111a',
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

function animate(kit, atlas, wall, level) {
  const fire = makeFire(kit);
  wall.west.add(fire.mesh);

  const bandit = makeBandit(kit, atlas);
  bandit.mesh.position.set(-7.6, 0, 5.7);
  bandit.mesh.rotation.y = Math.PI;
  wall.south.add(bandit.mesh);

  const cab = makeCab(kit);
  cab.scale.setScalar(0.92);
  const rain = makeRain(kit, [[-7.1, -4.1], [4.1, 7.1]], 1.4, 3.1);
  rain.mesh.position.z = 6.35;
  wall.south.add(cab, rain.mesh);

  const sign = makeSign(kit, atlas, (x, y, z, nx, ny, nz, out) => lamplight(x + 4.72, y + 3.2, z - 5.8, nx, ny, nz, out));
  sign.position.set(4.72, 3.2, -5.86);
  wall.north.add(sign);

  const tail = makeTail(kit);
  tail.position.set(8.13, 1.42, -0.02);
  tail.rotation.y = -Math.PI / 2;
  wall.east.add(tail);

  return {
    update(t, dt, view) {
      const time = view.time;
      fire.update(time);
      bandit.update(time, dt);
      const flicker = 0.86 + 0.09 * Math.sin(time * 9.3) + 0.07 * Math.sin(time * 15.1 + 1);
      level[1] = 0.92 + 0.08 * Math.sin(time * 11);
      level[2] = flicker;
      level[5] = 0.85 + 0.15 * Math.sin(time * 6);
      // One cab in each direction every 22 seconds.
      const s = (time + 6) % 11;
      const way = Math.floor((time + 6) / 11) % 2 ? 1 : -1;
      cab.position.set(way * (-13 + s * 4.6), 1.3, 7.95);
      cab.rotation.y = way > 0 ? 0 : Math.PI;
      cab.visible = s < 5.8;
      level[3] = 1 + (cab.visible ? 0.8 * Math.max(0, 1 - Math.abs(Math.abs(cab.position.x) - 5.6) / 3) : 0);
      rain.mesh.position.y = -((time * 4.2) % rain.period);
      sign.rotation.z = 0.035 * Math.sin(time * 1.25) + 0.012 * Math.sin(time * 2.9);
      tail.rotation.z = 0.22 * Math.sin(time * 1.7) * (0.6 + 0.4 * Math.sin(time * 0.43));
    },
    event(e) {
      if (e.k === 'sever') bandit.win();
    },
  };
}
