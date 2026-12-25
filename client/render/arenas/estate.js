// The Ends, E21, dusk after rain: the court between the flats. The home of the game and the title screen.
import { THREE } from '../kit.js';
import { Flat } from './estate-flat.js';
import { paintEstate } from './estate-paint.js';
import { LEVEL, YARD, dusklight, haloMaterial, haloMesh } from './estate-light.js';
import { footShadow, layGround, makePuddles } from './estate-ground.js';
import { SIDES } from './estate-sides.js';
import { City } from './city.js';
import { MADE_OF } from './estate-props.js';
import { leafMesh } from './trees.js';
import { makeFox, makePigeons, makeWashing } from './estate-live.js';

export function build(kit, map, { quality = 'high' } = {}) {
  const atlas = paintEstate(quality === 'low' ? 0.5 : 1);
  const group = new THREE.Group();
  const glow = haloMaterial();
  const at = new THREE.Vector3();
  const room = {
    leaves: [],
    /** Remembers a halo at a point given in the current frame of flat f. */
    halo(f, p, size, kind) {
      at.set(...p).applyMatrix4(f.stack[f.stack.length - 1]);
      f.halos.push({ p: [at.x, at.y, at.z], size, kind });
    },
  };
  const flat = () => Object.assign(new Flat(atlas), { halos: [], glass: new Flat(atlas), mats: MADE_OF, mat: 'paint' });
  const finish = (f, fill, o = {}) => {
    const g = new THREE.Group();
    g.add(f.bake(o.light || dusklight, fill).mesh(kit, { cast: false, fixed: true, ground: 0, ...o }));
    if (!f.glass.empty) {
      const see = f.glass.bake(dusklight, fill).mesh(kit, { transparent: true, cast: false, receive: !!o.cast, fixed: true });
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
  finish(core, 0, {
    cast: true,
    light: (x, y, z, nx, ny, nz, out) => {
      dusklight(x, y, z, nx, ny, nz, out);
      if (Math.abs(y) > 0.03 || ny < 0.9) return;
      const k = feet(x, z);
      for (let i = 0; i < 3; i++) out[i] *= k;
    },
  });
  const puddles = makePuddles(kit);
  const beyond = [];
  const city = new City(2121);
  // Behind the fence on every side: the next blocks of the estate, then the streets, then the towers in the haze.
  for (const [x, z, w, d, n, kind] of [[21, -34, 13, 10, 9, 'slabs'], [34, -20, 14, 10, 6, 'terrace'], [31, 6, 13, 12, 12, 'slabs'], [24, 30, 16, 9, 5, 'london'], [-4, 34, 26, 9, 5, 'london'], [-30, 26, 14, 10, 10, 'slabs'], [-38, -4, 15, 10, 7, 'terrace'], [-34, -32, 13, 10, 13, 'slabs']]) city.block(x, z, w, d, n, kind, { glow: 0.92 });
  city.ring(66, 26, 4, 12, ['terrace', 'london', 'slabs']).ring(100, 34, 6, 24, ['slabs', 'offices', 'slabs', 'terrace']);
  for (const [x, z, h, turn] of [[-14, -78, 34, 0.4], [52, 60, 38, 2.4]]) for (const p of city.crane(x, z, h, turn)) beyond.push({ p, size: 1.4, kind: 'crane' });
  group.add(puddles, city.mesh(kit), haloMesh(beyond, glow));
  group.add(kit.sky({ top: '#0c1424', horizon: '#5a4a48', bottom: '#1a1a1c', bend: 0.4, clouds: 0.62, under: '#4a3c36', over: '#141b28', last: ['#a8643c', -2.2] }));

  const sides = [];
  const side = {};
  for (const [key, s] of Object.entries(SIDES)) {
    const f = flat();
    f.group(s.p, [0, s.yaw, 0], () => f.glass.group(s.p, [0, s.yaw, 0], () => s.draw(f, room)));
    side[key] = finish(f, 0.12);
    sides.push({ group: side[key], n: s.n, d: s.d });
  }

  group.add(leafMesh(kit, room.leaves, dusklight));

  const live = animate(kit, side, glow.uniforms.level.value);
  return {
    group,
    light: {
      sun: { color: '#ffd2a0', power: 2.6, from: [4, 8, 6] }, // the floodlight on the corner of the block
      sky: { top: '#7f93b4', ground: '#4a4038', power: 1.1 },
      fog: { color: '#2e2b30', near: 14, far: 150 },
      background: '#1a1a1c',
      mirror: 0.9,
      room: [[-15, -0.02, -15], [14, 11, 11]],
      exposure: 1.9,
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

function animate(kit, side, level) {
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
