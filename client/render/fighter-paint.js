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

// What the last row of a bone's matrix says about the whole part: where along it the clothes are soaked, and bruises.
const STAINS = `
  attribute vec2 wear;
  varying vec2 vWear;
  varying vec3 vState;
  varying vec3 vSpot;
  varying vec3 vStain;`;
const UNPACK = `
  vWear = wear;
  vState = vec3(boneMatX[0][3], boneMatX[1][3], boneMatX[2][3]);
  vSpot = position;
  float code = boneMatX[3][3] - 1.0;
  vStain = vec3(1.0, -1.0, 0.0);
  if (code > 0.5) {
    float rest = floor(code / 4.0);
    vStain = vec3(mod(rest, 256.0) / 255.0 * 0.7 - 0.35, floor(rest / 256.0) / 255.0 * 0.7 - 0.35, code - rest * 4.0);
  }`;
/** How deep a point lies inside the soaked stretch of a part, in metres. It reaches further round the front. */
const SOAK = `
  float soaked(vec3 p, vec2 span) {
    float a = atan(p.x, p.z);
    float wave = 0.013 * sin(a * 3.0 + 1.0) + 0.007 * sin(a * 8.0 + p.y * 30.0);
    float drip = 0.034 * pow(abs(sin(a * 3.5 + 0.7)), 5.0);
    return min(p.y - span.x + drip, span.y - p.y) + wave - max(0.0, 0.05 - p.z) * 0.3;
  }`;
const STAIN = {
  red: `${SOAK}
  vec3 stain(vec3 base, vec3 p, vec2 span) {
    float d = soaked(p, span);
    float line = max(0.004, fwidth(d));
    vec3 c = base;
    if (d > -line) c = vec3(0.055, 0.004, 0.01);
    if (d > 0.0) c = vec3(0.36, 0.006, 0.014);
    if (d > 0.028) c = vec3(0.22, 0.003, 0.011);
    return c;
  }`,
  // Somebody has been pelted with paper.
  confetti: `${SOAK}
  vec3 stain(vec3 base, vec3 p, vec2 span) {
    float d = soaked(p, span);
    if (d < 0.0) return base;
    vec2 q = vec2(atan(p.x, p.z) * max(0.05, length(p.xz)), p.y) / 0.046;
    vec2 id = floor(q);
    float h = fract(sin(dot(id, vec2(12.99, 78.23))) * 437.58);
    q = fract(q) - 0.5 - (vec2(h, fract(h * 7.0)) - 0.5) * 0.3;
    float t = h * 6.28;
    q = abs(mat2(cos(t), -sin(t), sin(t), cos(t)) * q) - vec2(0.31, 0.2);
    float box = max(q.x, q.y);
    if (box > 0.09) return base;
    if (box > 0.0) return vec3(0.02, 0.012, 0.016);
    float k = fract(h * 23.0) * 5.0;
    return k < 1.0 ? vec3(0.95, 0.1, 0.25) : k < 2.0 ? vec3(1.0, 0.62, 0.03) : k < 3.0 ? vec3(0.08, 0.55, 0.9) : k < 4.0 ? vec3(0.2, 0.75, 0.25) : vec3(1.0, 0.95, 0.85);
  }`,
  // A few stars, as in a cartoon after a knock.
  off: `${SOAK}
  vec3 stain(vec3 base, vec3 p, vec2 span) {
    float d = soaked(p, span);
    if (d < 0.012) return base;
    vec2 q = vec2(atan(p.x, p.z) * max(0.05, length(p.xz)), p.y) / 0.062;
    q.x += 0.5 * mod(floor(q.y), 2.0);
    q = fract(q) - 0.5;
    float a = atan(q.x, q.y);
    float star = length(q) - 0.2 - 0.13 * cos(a * 5.0);
    if (star > 0.09) return base;
    return star > 0.0 ? vec3(0.02, 0.012, 0.016) : vec3(1.0, 0.72, 0.04);
  }`,
};
const BRUISE = `
  // kind 1: a blotch in the middle of the part. 2: the whole piece (an eyelid). 3: round the right eye.
  vec3 bruise(vec3 base, vec3 p, float kind) {
    vec3 sore = base * vec3(0.5, 0.3, 0.62) + vec3(0.05, 0.0, 0.07);
    if (kind > 1.5 && kind < 2.5) return sore;
    vec2 q = kind > 2.5 ? vec2(p.x + 0.066, p.y - 0.043) : vec2(p.x + 0.045, p.y - 0.045);
    float d = length(q * vec2(1.0, 0.85)) + 0.007 * sin(atan(q.x, q.y) * 5.0) + (kind > 2.5 ? 0.026 : 0.0);
    if (p.z < 0.0 || d > 0.092) return base;
    return d > 0.077 ? base * vec3(0.85, 0.8, 0.45) : sore;
  }`;
/** Butcher's mail: rows of rings, each hanging in the two above it. Turns to plain grey when too small to see. */
const RINGS = `
  vec3 rings(vec3 base, vec2 p) {
    vec2 q = p / vec2(0.0235, 0.018);
    float row = floor(q.y);
    q = vec2(fract(q.x + 0.5 * mod(row, 2.0)), fract(q.y)) - 0.5;
    float ring = abs(length(q) - 0.36) - 0.13;
    float blur = clamp(fwidth(p.y) / 0.014, 0.0, 1.0);
    vec3 c = ring > 0.0 ? base * 0.34 : base * (1.0 + 0.45 * step(0.12, -q.y));
    return mix(c, base * 0.84, blur);
  }`;

const paint = new WeakMap(); // kit -> materials

/** The materials of a character. gore: 'red' shows blood, 'confetti' plasters and paper, 'off' plasters and stars. */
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
      .replace('#include <common>', `#include <common>${STAINS}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>${UNPACK}`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec2 vWear;\nvarying vec3 vState;\nvarying vec3 vSpot;\nvarying vec3 vStain;\n${SHAPES}${gore === 'red' ? BLOOD : BANDAGE}${STAIN[gore]}${BRUISE}${RINGS}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        if (vWear.y > 30.0) diffuseColor.rgb = rings(diffuseColor.rgb, vWear);
        if (vStain.z > 0.5 && vWear.y < 10.0) diffuseColor.rgb = bruise(diffuseColor.rgb, vSpot, vStain.z);
        if (vState.x > 0.04 && vWear.y < 8.0) diffuseColor.rgb = wounds(diffuseColor.rgb, vWear, vState.x);
        if (vStain.y > vStain.x) diffuseColor.rgb = stain(diffuseColor.rgb, vSpot, vStain.xy);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.24, 0.6, 0.16))) * vec3(0.86, 0.84, 0.92), vState.y);`,
      )
      .replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight, vec3(1.0, 0.97, 0.9), vState.z * (0.35 + 0.65 * edge));\n#include <opaque_fragment>');
  };
  body.customProgramCacheKey = () => `${base.customProgramCacheKey()},fighter,${gore}`;
  const pen = (color, width = LINE) => {
    const m = kit.ink(width, color).clone();
    m.uniforms.pixel = kit.pixel;
    m.vertexShader = rigid(m.vertexShader);
    return m;
  };
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  depth.onBeforeCompile = (s) => {
    s.vertexShader = rigid(s.vertexShader);
  };
  depth.customProgramCacheKey = () => 'fighter-depth';
  set[gore] = { body, line: pen(), halo: pen('#fff6dc'), gold: pen('#ffc53d', LINE * 0.85), depth };
  return set[gore];
}

const byte = (y) => Math.max(0, Math.min(255, Math.round(((y + 0.35) / 0.7) * 255)));

/**
 * Marks a bone: soaked from height lo to hi above the middle of the part (nothing if lo >= hi), bruised (see BRUISE).
 * One number holds it all, in the corner of the matrix that is otherwise always 1.
 */
export function mark(m, bone, lo, hi, bruised = 0) {
  const wet = lo < hi;
  m[bone * 16 + 15] = wet || bruised ? 1 + bruised + 4 * ((wet ? byte(lo) : 255) + 256 * (wet ? byte(hi) : 0)) : 1;
}
