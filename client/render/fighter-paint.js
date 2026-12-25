// Paint and ink for the characters: the kit's own toon paint and ink, with two changes. Every vertex
// follows exactly one bone, which costs a quarter of three's usual skinning, and the unused bottom row of
// each bone's matrix carries that body part's state: how hurt it is, how dead, and how brightly it flashes.
import { THREE } from './kit.js';
import { LINE } from './tailor.js';

const RIGID = [
  ['#include <skinbase_vertex>', 'mat4 boneMatX = getBoneMatrix(skinIndex.x);'],
  ['#include <skinnormal_vertex>', 'objectNormal = mat3(boneMatX) * objectNormal;'],
  ['#include <skinning_vertex>', 'transformed = (boneMatX * vec4(transformed, 1.0)).xyz;'],
];
const rigid = (text) => RIGID.reduce((t, [a, b]) => t.replace(a, b), text);

// Wounds are drawn by formula in the cloth's own coordinates: p.x metres round the limb, p.y metres
// down from the joint where it would come off. The nearer h is to 1, the nearer the part is to falling off.
const SHAPES = `
  float slash(vec2 p, vec2 c, vec2 d, float l, float w) {
    p -= c;
    float t = dot(p, d) / l;
    return abs(dot(p, vec2(-d.y, d.x))) - w * (1.0 - t * t);
  }
  float strip(vec2 p, vec2 c, vec2 d, vec2 s) {
    p -= c;
    vec2 q = abs(vec2(dot(p, d), dot(p, vec2(-d.y, d.x)))) - s + 0.006;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.006;
  }`;
const BLOOD = `
  vec3 wounds(vec3 base, vec2 p, float h) {
    float jag = 0.5 + 0.32 * sin(p.x * 71.0 + 0.6) + 0.22 * sin(p.x * 173.0);
    float soak = p.y - (h - 0.22) * 0.23 * jag;
    float cut = slash(p, vec2(0.055, 0.12), vec2(0.8, 0.6), 0.06, 0.013);
    float drip = abs(p.x - 0.066) - 0.0055 + max(0.0, p.y - 0.12 - h * 0.08) + step(p.y, 0.12);
    if (h > 0.3) {
      cut = min(cut, slash(p, vec2(-0.075, 0.165), vec2(0.86, -0.5), 0.062, 0.014));
      drip = min(drip, abs(p.x + 0.09) - 0.005 + max(0.0, p.y - 0.17 - h * 0.05) + step(p.y, 0.17));
    }
    if (h > 0.55) cut = min(cut, slash(p, vec2(0.17, 0.2), vec2(0.6, 0.8), 0.06, 0.015));
    if (h > 0.7) cut = min(cut, slash(p, vec2(-0.17, 0.1), vec2(0.9, 0.43), 0.06, 0.015));
    float wet = min(soak, drip);
    float line = max(0.0035, fwidth(p.y) * 0.8);
    vec3 c = base;
    if (wet < line) c = vec3(0.055, 0.004, 0.01);
    if (wet < 0.0) c = vec3(0.42, 0.008, 0.016);
    if (cut < line * 1.5) c = vec3(0.055, 0.004, 0.01);
    if (cut < 0.0) c = vec3(0.62, 0.03, 0.03);
    if (soak < -0.085) c = mix(c, vec3(0.2, 0.003, 0.012), 0.75);
    return c;
  }`;
const BANDAGE = `
  vec3 wounds(vec3 base, vec2 p, float h) {
    float line = max(0.0035, fwidth(p.y) * 0.8);
    float patch1 = min(strip(p, vec2(0.05, 0.125), vec2(0.8, 0.6), vec2(0.034, 0.0115)), strip(p, vec2(0.05, 0.125), vec2(-0.6, 0.8), vec2(0.034, 0.0115)));
    if (h > 0.3) patch1 = min(patch1, strip(p, vec2(-0.08, 0.17), vec2(0.86, -0.5), vec2(0.038, 0.0125)));
    if (h > 0.45) patch1 = min(patch1, strip(p, vec2(0.17, 0.2), vec2(0.5, 0.86), vec2(0.036, 0.0125)));
    float wrap = p.y - (h - 0.3) * 0.25 - 0.012 * sin(p.x * 21.0);
    vec3 c = base;
    if (patch1 < line) c = vec3(0.02, 0.012, 0.016);
    if (patch1 < 0.0) c = patch1 < -0.0085 ? vec3(0.93, 0.7, 0.48) : vec3(0.8, 0.47, 0.27);
    if (h > 0.3) {
      if (wrap < line) c = vec3(0.02, 0.012, 0.016);
      if (wrap < 0.0) c = fract((p.y + p.x * 0.22) / 0.03) < 0.14 + line * 4.0 ? vec3(0.42, 0.38, 0.36) : vec3(0.9, 0.86, 0.76);
    }
    return c;
  }`;

const paint = new WeakMap(); // kit -> materials

/** The four materials of a character. gore: 'red' shows blood, anything else plasters and bandages. */
export function materials(kit, gore) {
  let set = paint.get(kit);
  if (!set) {
    set = {};
    paint.set(kit, set);
  }
  if (set[gore]) return set[gore];
  const base = kit.toon({ rim: 0.5 });
  const body = base.clone();
  body.onBeforeCompile = (s, renderer) => {
    base.onBeforeCompile(s, renderer);
    s.vertexShader = rigid(s.vertexShader)
      .replace('#include <common>', '#include <common>\nattribute vec2 wear;\nvarying vec2 vWear;\nvarying vec3 vState;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWear = wear;\nvState = vec3(boneMatX[0][3], boneMatX[1][3], boneMatX[2][3]);');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec2 vWear;\nvarying vec3 vState;\n${SHAPES}${gore === 'red' ? BLOOD : BANDAGE}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        if (vState.x > 0.04 && vWear.y < 8.0) diffuseColor.rgb = wounds(diffuseColor.rgb, vWear, vState.x);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.24, 0.6, 0.16))) * vec3(0.86, 0.84, 0.92), vState.y);`,
      )
      .replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight, vec3(1.0, 0.97, 0.9), vState.z * (0.35 + 0.65 * edge));\n#include <opaque_fragment>');
  };
  body.customProgramCacheKey = () => `${base.customProgramCacheKey()},fighter,${gore === 'red'}`;
  const pen = (color) => {
    const m = kit.ink(LINE, color).clone();
    m.uniforms.pixel = kit.pixel;
    m.vertexShader = rigid(m.vertexShader);
    return m;
  };
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  depth.onBeforeCompile = (s) => {
    s.vertexShader = rigid(s.vertexShader);
  };
  depth.customProgramCacheKey = () => 'fighter-depth';
  set[gore] = { body, line: pen(), halo: pen('#fff6dc'), depth };
  return set[gore];
}
