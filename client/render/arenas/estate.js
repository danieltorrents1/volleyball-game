// The Ends, E21, dusk after rain: the court between the flats. The home of the game and the title screen.
import { THREE } from '../kit.js';
import { Flat } from './estate-flat.js';
import { paintEstate } from './estate-paint.js';
import { LEVEL, YARD, dusklight, haloMaterial, haloMesh } from './estate-light.js';
import { footShadow, layGround, makePuddles } from './estate-ground.js';
import { SIDES } from './estate-sides.js';
import { skyline } from './estate-far.js';
import { makeFox, makePigeons, makeWashing } from './estate-live.js';

const LINE = '#17131f'; // scenery is drawn with a thinner line than the people in front of it

export function build(kit, map, { quality = 'high' } = {}) {
  const atlas = paintEstate(quality === 'low' ? 0.5 : 1);
  const group = new THREE.Group();
  const glow = haloMaterial();
  const at = new THREE.Vector3();
  const room = {
    /** Remembers a halo at a point given in the current frame of flat f. */
    halo(f, p, size, kind) {
      at.set(...p).applyMatrix4(f.stack[f.stack.length - 1]);
      f.halos.push({ p: [at.x, at.y, at.z], size, kind });
    },
  };
  const flat = () => Object.assign(new Flat(atlas), { halos: [], glass: new Flat(atlas) });
  const finish = (f, fill, o) => {
    const g = new THREE.Group();
    g.add(f.bake(o.light || dusklight, fill).mesh(kit, { ink: 0.01, inkColor: LINE, cast: false, fixed: true, ...o }));
    if (!f.glass.empty) {
      const see = f.glass.bake(dusklight, fill).mesh(kit, { ink: 0, transparent: true, cast: false, receive: !!o.cast, fixed: true });
      see.renderOrder = -1;
      g.add(see);
    }
    if (f.halos.length) g.add(haloMesh(f.halos, glow));
    group.add(g);
    return g;
  };

  const feet = footShadow(map);
  const core = flat();
  layGround(core, map);
  finish(core, 0.06, {
    cast: true,
    light: (x, y, z, nx, ny, nz, out) => {
      dusklight(x, y, z, nx, ny, nz, out);
      if (Math.abs(y) > 0.03 || ny < 0.9) return;
      const k = feet(x, z);
      for (let i = 0; i < 3; i++) out[i] *= k;
    },
  });
  const puddles = makePuddles();
  const beyond = [];
  group.add(puddles.mesh, skyline(kit, beyond), haloMesh(beyond, glow));
  group.add(kit.sky({ top: '#18226a', horizon: '#e88a78', bottom: '#3a2c4c', bend: 0.34 }));

  const sides = [];
  const side = {};
  for (const [key, s] of Object.entries(SIDES)) {
    const f = flat();
    f.group(s.p, [0, s.yaw, 0], () => f.glass.group(s.p, [0, s.yaw, 0], () => s.draw(f, room)));
    side[key] = finish(f, 0.45, {});
    sides.push({ group: side[key], n: s.n, d: s.d });
  }

  const live = animate(kit, side, puddles, glow.uniforms.level.value);
  return {
    group,
    light: {
      sun: { color: '#ffd9a2', power: 2.3, from: [4, 8, 6] },
      sky: { top: '#a9bcff', ground: '#7a5f78', power: 1.9 },
      fog: { color: '#6a4c6c', near: 16, far: 95 },
      background: '#3a2c4c',
      shadowSpan: 10,
    },
    update: live.update,
    event: live.event,
    sides,
    // `portrait` replaces the camera on an upright phone: the fighter in the upper half, floor below for the menu.
    menu: {
      p: [0.2, 1.5, 3.3], look: [-0.35, 1.62, -4], fov: 42, stand: [1.25, 0, -0.9, -0.3],
      portrait: { p: [0.95, 1.5, 4.4], look: [1.22, 0.35, -0.9], fov: 42, stand: [1.25, 0, -0.9, -0.12] },
    },
  };
}

function animate(kit, side, puddles, level) {
  const washing = makeWashing(kit);
  washing.position.set(-9.2, 5.0, -YARD.z - 7.1);
  const fox = makeFox(kit);
  fox.group.position.z = YARD.z + 1.75;
  const pigeons = makePigeons(kit, [[-5.6, 5.6, -7.62, 0.4], [-5.6, 5.6, -7.3, -0.5], [5.6, 5.6, -7.4, 0.9], [-2.4, 4.34, -6.59, 0.3], [-1.9, 4.34, -6.59, -0.4], [2.8, 4.34, -6.59, 0.1]]);
  side.north.add(washing, pigeons.mesh);
  side.south.add(fox.group);
  return {
    update(t, dt, view) {
      const time = view.time;
      puddles.update(time);
      washing.rotation.x = 0.1 * Math.sin(time * 1.3) + 0.05 * Math.sin(time * 2.9 + 1);
      fox.update(dt);
      pigeons.update(time, dt);
      // One tired lamp, a neon sign, the crane lights and other people's televisions.
      const s = (time * 0.37) % 1;
      level[LEVEL.flicker] = s > 0.86 && Math.sin(time * 41) > 0 ? 0.25 : 1;
      level[LEVEL.neon] = 0.92 + 0.08 * Math.sin(time * 13) * Math.sin(time * 3.1);
      level[LEVEL.crane] = 0.25 + 0.75 * Math.max(0, Math.sin(time * 1.9)) ** 0.5;
      level[LEVEL.telly] = 0.75 + 0.25 * Math.sin(time * 5.1) * Math.sin(time * 2.3);
    },
    event(e) {
      if (e.k !== 'sever') return;
      pigeons.scare();
      fox.look();
    },
  };
}
