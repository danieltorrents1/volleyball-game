// The water of the canal: dark, with small waves that catch the colour of the sky and the light of the lamps near it. It mirrors
// nothing: one look at one small picture for each point, because the game has to run well on any machine. On Roblox: a dark
// sheet of Glass at the same height, without reflectance.
import { CANAL } from '../../../shared/town.js';
import { THREE, seeded } from '../kit.js';

const ENDS = [-52, -6.3, 6.3, 52]; // from tunnel to bridge, from bridge to tunnel
const RINGS = 4; // so many people make rings at the same time

/** Slopes of small waves, as a tile. */
function waves() {
  const n = 128;
  const rnd = seeded(31);
  const list = Array.from({ length: 22 }, () => {
    const k = 1 + Math.floor(rnd() * 7);
    const a = Math.round((rnd() * 2 - 1) * 7);
    return { x: a, y: rnd() < 0.5 ? k : -k, phase: rnd() * 6.283, h: 1 / Math.hypot(a, k) };
  });
  const data = new Uint8Array(n * n * 4);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    let [sx, sy] = [0, 0];
    for (const w of list) {
      const s = Math.cos(((i * w.x + j * w.y) / n) * 6.283 + w.phase) * w.h;
      sx += s * w.x;
      sy += s * w.y;
    }
    const at = (j * n + i) * 4;
    data[at] = 128 + Math.max(-127, Math.min(127, sx * 13));
    data[at + 1] = 128 + Math.max(-127, Math.min(127, sy * 13));
    data[at + 3] = 255;
  }
  const t = new THREE.DataTexture(data, n, n);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

const vertexShader = `
  #include <common>
  #include <fog_pars_vertex>
  attribute vec3 lamp;
  varying vec3 at, light;
  void main() {
    at = (modelMatrix * vec4(position, 1.0)).xyz;
    light = lamp;
    vec4 mvPosition = viewMatrix * vec4(at, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }`;
const fragmentShader = `
  #include <common>
  #include <fog_pars_fragment>
  uniform sampler2D waves;
  uniform float time;
  uniform vec3 deep, low, high;
  uniform vec4 who[${RINGS}]; // x, z, how strong
  varying vec3 at, light;
  void main() {
    vec3 way = normalize(at - cameraPosition);
    vec2 s = (texture2D(waves, at.xz * vec2(0.21, 0.36) + time * vec2(0.019, 0.011)).rg - 0.5) * 0.2;
    for (int i = 0; i < ${RINGS}; i++) {
      vec2 v = at.xz - who[i].xy;
      float l = length(v) + 0.05;
      s += who[i].z * v / l * sin(l * 11.0 - time * 8.0) * exp(-l * 1.3) * 0.2;
    }
    vec3 n = normalize(vec3(s.x, 1.0, s.y));
    float edge = 1.0 - max(dot(n, -way), 0.0);
    float f = 0.06 + 0.8 * edge * edge * edge;
    vec3 sky = mix(low, high, clamp(0.2 - way.y * 1.7 + s.y * 3.0, 0.0, 1.0));
    // Where a wave leans towards a lamp it shines: that is what tells water from a wet floor.
    float crest = smoothstep(0.03, 0.12, s.x * sign(way.x) + s.y * sign(way.z));
    gl_FragColor = vec4(mix(deep, sky, f) + (light * 0.55 + sky * 0.12) * crest * edge * edge, mix(0.88, 1.0, f));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }`;

/** Where the water is: a flat piece on each side of the bridge, with the lamplight in its corners. */
function shape(light) {
  const [pos, lamp, idx, out, dusk] = [[], [], [], [0, 0, 0], [0, 0, 0]];
  light(1e4, CANAL.water, 1e4, 0, 1, 0, dusk); // where there is no lamp
  const [nx, nz] = [12, 3];
  for (const [a, b] of [[ENDS[0], ENDS[1]], [ENDS[2], ENDS[3]]]) {
    const k = pos.length / 3;
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const [x, z] = [a + ((b - a) * i) / nx, CANAL.z0 + ((CANAL.z1 - CANAL.z0) * j) / nz];
      pos.push(x, CANAL.water, z);
      out.fill(0);
      light(x, CANAL.water, z, 0, 1, 0, out);
      lamp.push(...out.map((v, k) => Math.max(0, v - dusk[k])));
    }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const c = k + j * (nx + 1) + i;
      idx.push(c, c + nx + 1, c + nx + 2, c, c + nx + 2, c + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('lamp', new THREE.Float32BufferAttribute(lamp, 3));
  g.setIndex(idx);
  return g;
}

export function makeWater(town) {
  const colour = (c) => ({ value: new THREE.Color(c) });
  const uniforms = {
    ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
    waves: { value: waves() }, time: { value: 0 },
    deep: colour('#0c1a15'), low: colour('#4a3d3c'), high: colour('#141c2c'),
    who: { value: Array.from({ length: RINGS }, () => new THREE.Vector4()) },
  };
  const material = new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, transparent: true, fog: true });
  const mesh = new THREE.Mesh(shape(town.lamps.at), material);
  mesh.matrixAutoUpdate = false;
  mesh.renderOrder = 1;
  mesh.name = 'canal';
  mesh.userData.still = true; // only its light moves: it can be left out like a wall when a house stands in front of it
  return {
    mesh,
    update(time, view) {
      uniforms.time.value = time % 5000;
      let i = 0;
      for (const f of view.fighters || []) {
        const p = f.p || f.pos;
        if (i >= RINGS || !p) continue;
        const y = p[1] ?? 0;
        if (y > CANAL.water + 0.75 || p[2] < CANAL.z0 || p[2] > CANAL.z1 || y < -3) continue;
        const v = f.v ? Math.hypot(f.v[0], f.v[2]) : 0.6;
        uniforms.who.value[i++].set(p[0], p[2], 0.35 + Math.min(0.65, v * 0.35), 0);
      }
      for (; i < RINGS; i++) uniforms.who.value[i].z = 0;
    },
  };
}
