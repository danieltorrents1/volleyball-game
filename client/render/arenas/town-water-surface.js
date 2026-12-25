// The water of the canal. It mirrors two long pictures of what stands on its banks, taken once when the town is first shown, broken
// up by small waves: lamps and lit windows become streaks, as they do. Weak machines get a plain dark surface instead.
import { CANAL } from '../../../shared/town.js';
import { Batch, THREE, seeded } from '../kit.js';
import { showAll } from './town-homes-far.js';

const ENDS = [-52, -6.3, 6.3, 52]; // from tunnel to bridge, from bridge to tunnel
const HIGH = 15; // metres of the banks that are mirrored
const FAR = 9; // how far behind the edge of the water most of it stands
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
  varying vec3 at;
  void main() {
    at = (modelMatrix * vec4(position, 1.0)).xyz;
    vec4 mvPosition = viewMatrix * vec4(at, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }`;
const fragmentShader = `
  #include <common>
  #include <fog_pars_fragment>
  uniform sampler2D banks, waves;
  uniform float time, seen;
  uniform vec3 deep, brick, low, high;
  uniform vec4 who[${RINGS}]; // x, z, how strong
  varying vec3 at;
  void main() {
    vec3 way = at - cameraPosition;
    float d = length(way);
    way /= d;
    vec2 s = texture2D(waves, at.xz * vec2(0.09, 0.13) + time * vec2(0.012, 0.005)).rg + texture2D(waves, at.zx * vec2(0.31, 0.27) - time * vec2(0.013, 0.019)).rg - 1.0;
    s *= 0.055;
    for (int i = 0; i < ${RINGS}; i++) {
      vec2 v = at.xz - who[i].xy;
      float l = length(v) + 0.05;
      s += who[i].z * v / l * sin(l * 11.0 - time * 8.0) * exp(-l * 1.3) * 0.2;
    }
    vec3 n = normalize(vec3(s.x, 1.0, s.y));
    vec3 r = reflect(way, n);
    r.y = abs(r.y) + 0.004;
    // The mirrored ray goes on until it meets a bank, or the bridge or a tunnel at the end of this stretch of water.
    float side = r.z < 0.0 ? 0.0 : 1.0;
    float tz = ((side > 0.5 ? ${(CANAL.z1 + FAR).toFixed(1)} : ${(CANAL.z0 - FAR).toFixed(1)}) - at.z) / (abs(r.z) < 1e-4 ? 1e-4 : r.z);
    float end = at.x < 0.0 ? (r.x < 0.0 ? ${ENDS[0].toFixed(1)} : ${ENDS[1].toFixed(1)}) : (r.x < 0.0 ? ${ENDS[2].toFixed(1)} : ${ENDS[3].toFixed(1)});
    float tx = (end - at.x) / (abs(r.x) < 1e-4 ? 1e-4 : r.x);
    vec3 sky = mix(low, high, pow(clamp(r.y, 0.0, 1.0), 0.45));
    vec3 hit = at + r * min(tx, tz);
    float up = hit.y / ${HIGH.toFixed(1)};
    vec2 uv = vec2(hit.x / 104.0 + 0.5, (clamp(up, 0.012, 0.985) + side) * 0.5);
    vec3 seenThere = mix(sky, texture2D(banks, uv).rgb, seen * smoothstep(1.0, 0.9, up));
    float wall = abs(end) > 20.0 ? 3.6 : 1.05;
    vec3 mirror = tx < tz ? mix(brick, sky, smoothstep(wall - 0.12, wall + 0.12, hit.y)) : seenThere;
    float edge = 1.0 - max(dot(n, -way), 0.0);
    float f = 0.07 + 0.86 * edge * edge * edge;
    gl_FragColor = vec4(mix(deep, min(mirror, vec3(5.0)), f), mix(0.84, 1.0, f));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }`;

/** Where the water is: one flat piece on each side of the bridge. */
function shape() {
  const g = new THREE.BufferGeometry();
  const pos = [];
  const idx = [];
  for (const [a, b] of [[ENDS[0], ENDS[1]], [ENDS[2], ENDS[3]]]) {
    const k = pos.length / 3;
    pos.push(a, CANAL.water, CANAL.z1, b, CANAL.water, CANAL.z1, b, CANAL.water, CANAL.z0, a, CANAL.water, CANAL.z0);
    idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

/** The plain version: a dark wet surface that takes the colour of the sky at its far end. */
function plain(kit, light) {
  const b = new Batch();
  for (const [a, e] of [[ENDS[0], ENDS[1]], [ENDS[2], ENDS[3]]]) {
    const n = 12;
    for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) {
      const [w, d] = [(e - a) / n, (CANAL.z1 - CANAL.z0) / 3];
      b.plane(w, d, '#1d2f28', { mat: 'water', wet: 1, p: [a + (i + 0.5) * w, CANAL.water, CANAL.z0 + (j + 0.5) * d] });
    }
  }
  const out = [1, 1, 1];
  for (let i = 0; i < b.pos.length; i += 3) {
    light(b.pos[i], b.pos[i + 1], b.pos[i + 2], 0, 1, 0, out);
    for (let k = 0; k < 3; k++) b.col[i + k] *= out[k];
  }
  const m = kit.mesh(b, { cast: false, receive: false, fixed: true });
  m.name = 'canal';
  return { mesh: m, update() {} };
}

export function makeWater(town) {
  if (town.quality === 'low') return plain(town.kit, town.lamps.at);
  const colour = (c) => ({ value: new THREE.Color(c) });
  const uniforms = {
    ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
    banks: { value: null }, waves: { value: waves() }, time: { value: 0 }, seen: { value: 0 },
    deep: colour('#0c1a15'), brick: colour('#2c221b'), low: colour('#5a4a48'), high: colour('#141b2c'),
    who: { value: Array.from({ length: RINGS }, () => new THREE.Vector4()) },
  };
  const material = new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, transparent: true, fog: true });
  const mesh = new THREE.Mesh(shape(), material);
  mesh.matrixAutoUpdate = false;
  mesh.renderOrder = 1;
  mesh.name = 'canal';

  /** Photographs both banks, straight from the front. */
  const photograph = (renderer, scene) => {
    const [W, H] = town.quality === 'medium' ? [768, 192] : [1024, 256];
    const target = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType });
    const camera = new THREE.OrthographicCamera(-52, 52, HIGH, 0, 0, 180);
    const hidden = scene.children.filter((c) => c !== town.group && !c.isLight && c.visible);
    const was = { target: renderer.getRenderTarget(), shadows: renderer.shadowMap.autoUpdate, clear: renderer.autoClear, fog: scene.fog };
    const above = [town.above.visible, town.below.visible];
    for (const c of [...hidden, mesh]) c.visible = false;
    [town.above.visible, town.below.visible] = [true, false];
    for (const p of town.pieces) p.g.visible = true;
    showAll(town);
    renderer.shadowMap.autoUpdate = false;
    renderer.autoClear = true;
    scene.fog = null;
    for (const side of [0, 1]) {
      camera.position.set(0, 0, side ? CANAL.z1 : CANAL.z0);
      camera.rotation.set(0, side ? Math.PI : 0, 0);
      camera.scale.x = side ? -1 : 1; // seen from the south, west would be on the wrong side
      camera.updateMatrixWorld();
      target.viewport.set(0, (side * H) / 2, W, H / 2);
      target.scissor.copy(target.viewport);
      target.scissorTest = true;
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
    }
    renderer.setRenderTarget(was.target);
    renderer.shadowMap.autoUpdate = was.shadows;
    renderer.autoClear = was.clear;
    scene.fog = was.fog;
    [town.above.visible, town.below.visible] = above;
    for (const c of [...hidden, mesh]) c.visible = true;
    uniforms.banks.value = target.texture;
    uniforms.seen.value = 1;
  };

  let waiting = 2; // frames: until the lamps have their levels and everything is where it belongs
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
      if (!waiting || !town.kit.renderer) return;
      let scene = town.group;
      while (scene.parent) scene = scene.parent;
      if (!scene.isScene || --waiting) return;
      photograph(town.kit.renderer, scene);
    },
  };
}
