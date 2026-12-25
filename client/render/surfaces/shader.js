// Teaches three's own materials the game's surfaces: fine structure from the texture stack (bake.js), mapped by position
// in space so that no shape needs texture coordinates, damp ground, lamps that shine, cuts and blood on people.
// Nothing mirrors its surroundings: that costs time in every point of the picture, and Roblox could not show it anyway.
//
// Vertex data `glow`: x = shines by itself (0..2), y = material number (table.js, code()), z = how damp (0..1).
// Meshes that only bring one number, or none, get the material the kit was asked for.
import * as THREE from '../../vendor/three.module.min.js';
import * as worn from '../blood/worn.js';
import { LAYER, MATERIALS } from './table.js';

const N = MATERIALS.length;
/** Per material: tiles per metre, strength of the relief on screen, metal, runs along the length of the shape. */
export const INFO = MATERIALS.map((m) => new THREE.Vector4(1 / m.size, m.bump, m.metal, m.grain ? 1 : 0));

const VERTEX_HEAD = `#include <common>
attribute vec3 glow;
uniform vec4 matInfo[${N}];
uniform float matBase;
varying vec3 vRest;
varying vec3 vRestN;
varying vec2 vGlow;
flat varying vec4 vMat; // tiles per metre, layer, metal, axis of the grain (3 = none)
flat varying vec3 vSide; // which way the whole triangle looks`;

const VERTEX_BODY = `#include <begin_vertex>
vRest = position;
vRestN = normal;
vSide = abs(normal);
vGlow = glow.xz;
{
  float code = glow.y > 0.5 ? glow.y : matBase;
  int layer = int(mod(code, 32.0) + 0.5);
  vec4 info = matInfo[layer];
  vMat = vec4(info.x, float(layer), info.z, info.w > 0.5 ? floor(code / 32.0 + 0.01) : 3.0);
}`;

const FRAGMENT_HEAD = `#include <common>
uniform mediump sampler2DArray surfaces;
varying vec3 vRest;
varying vec3 vRestN;
varying vec2 vGlow;
flat varying vec4 vMat;
flat varying vec3 vSide;
#define WATER_LAYER ${LAYER.water}.0`;

// Which side of the shape is this? The picture lies on it like a sheet, never stretched. The slopes of the coordinates
// are taken before the side is chosen, or a line would show where one side meets the next.
const LOOK_UP = `
vec2 surfX = vec2(1.0, 0.0), surfY = vec2(0.0, 1.0);
vec4 surf = vec4(0.5, 0.62, 0.5, 0.5);
float surfWide = 0.5;
if (vMat.y > 0.5) {
  vec3 side = vSide;
  vec3 q = vRest * vMat.x, qx = dFdx(q), qy = dFdy(q);
  int axis = side.y > max(side.x, side.z) ? 1 : side.x > side.z ? 0 : 2;
  vec2 uv = axis == 1 ? q.xz : axis == 0 ? q.zy : q.xy;
  surfX = axis == 1 ? qx.xz : axis == 0 ? qx.zy : qx.xy;
  surfY = axis == 1 ? qy.xz : axis == 0 ? qy.zy : qy.xy;
  if (vMat.w < 2.5 && (axis == 1 ? vMat.w > 1.5 : vMat.w > 0.5 && vMat.w < 1.5)) { uv = uv.yx; surfX = surfX.yx; surfY = surfY.yx; }
  surf = texture(surfaces, vec3(uv, vMat.y));
  #ifndef PLAIN_LIGHT
    // Slow clouds over everything, metres wide: they hide that the small picture repeats. Sums, not a second look at the texture.
    vec3 at = vRest * 0.8;
    surfWide = 0.5 + 0.21 * (sin(at.x + 1.7 * sin(at.z * 0.7 + at.y)) + sin(at.z * 1.3 + 1.9 * sin(at.x * 0.6 - at.y * 0.8)));
  #endif
}`;

const COLOUR = `#include <color_fragment>
${LOOK_UP}
{
  float k = surf.r * 2.0;
  vec3 own = diffuseColor.rgb * min(k, 1.0) * 1.12;
  float wear = max(k - 1.0, 0.0);
  diffuseColor.rgb = mix(own, vec3(0.42, 0.40, 0.37) * (0.35 + dot(diffuseColor.rgb, vec3(0.65))), wear);
  #ifndef PLAIN_LIGHT
    if (vMat.y > 0.5) diffuseColor.rgb *= 0.74 + 0.52 * surfWide;
  #endif
}
#ifdef GROUND
  // Dirt splashes up where things meet the ground.
  {
    float splash = smoothstep(0.55, 0.0, vRest.y - GROUND) * (1.0 - abs(vRestN.y));
    diffuseColor.rgb *= 1.0 - splash * (0.3 + 0.5 * (1.0 - surf.r)) * (1.0 - min(vGlow.x, 1.0));
  }
#endif
// What is damp is darker, no more. Water is only what the table calls so: the canal, a tank.
float surfWet = vGlow.y * (0.25 + 0.75 * max(vRestN.y, 0.0)); // rain runs off walls
float surfWater = vMat.y == WATER_LAYER ? 1.0 : 0.0;
diffuseColor.rgb *= mix(1.0, mix(0.74, 0.32, surfWater), surfWet);`;

// A person's own colour shows where their picture lets it: `mask` is a small grey picture, white = the picture.
const TINT_HEAD = 'uniform vec3 ownTint;';
const TINT = (mask) => `
#ifdef USE_MAP
{
  vec4 seen = texture2D(map, vMapUv);
  float shows = ${mask ? 'texture2D(maskMap, vMapUv).r' : 'seen.a'};
  diffuseColor.rgb = mix(ownTint * (0.25 + 1.5 * dot(seen.rgb, vec3(0.3, 0.6, 0.1))), seen.rgb, shows);
  diffuseColor.a = 1.0;
}
#else
diffuseColor.rgb *= ownTint;
#endif`;

const ROUGH = `#include <roughnessmap_fragment>
if (vMat.y > 0.5) roughnessFactor = surf.g;
roughnessFactor = mix(roughnessFactor, mix(roughnessFactor * 0.85, 0.08, surfWater), surfWet);`;
// People bring gloss and metal in one picture: red and green, not green and blue as three has it.
const ROUGH_MAP = `float roughnessFactor = roughness;
vec2 gloss = texture2D(roughnessMap, vRoughnessMapUv).rg;
roughnessFactor *= gloss.r;
if (vMat.y > 0.5) roughnessFactor = clamp(roughnessFactor + (surf.g - 0.6) * 0.5, 0.05, 1.0);`;
const METAL_MAP = 'float metalnessFactor = metalness * gloss.g;';

// Half as metal as it is: a real one shows nothing but its surroundings, and here are none.
const METAL = `#include <metalnessmap_fragment>
metalnessFactor = max(metalnessFactor, 0.5 * vMat.z * (1.0 - max(0.0, surf.r * 2.0 - 1.0)));`;

const RELIEF = `#include <normal_fragment_maps>
if (vMat.y > 0.5) {
  vec2 slope = (surf.ba * 2.0 - 1.0) * (1.0 - 0.94 * surfWater);
  vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition);
  vec3 a = cross(py, normal), b = cross(normal, px);
  vec3 T = a * surfX.x + b * surfY.x, B = a * surfX.y + b * surfY.y;
  float size = max(dot(T, T), dot(B, B));
  if (size > 0.0) normal = normalize((T * slope.x + B * slope.y) * (faceDirection * inversesqrt(size)) + normal);
}`;

// Light that has gone into skin comes out again beside the edge of the shadow, and it comes out red.
// People also get more of the light from all sides than walls and ground: whoever one fights has to stand out from the street.
const SKIN = `
reflectedLight.indirectDiffuse *= 1.45;
#if NUM_DIR_LIGHTS > 0
{
  float turned = dot(normal, directionalLights[0].direction);
  float edge = smoothstep(-0.3, 0.12, turned) * (1.0 - smoothstep(0.12, 0.6, turned));
  reflectedLight.directDiffuse += diffuseColor.rgb * directionalLights[0].color * vec3(0.10, 0.022, 0.012) * edge;
}
#endif`;

// Metal shines in the colours of the sky, more towards its edges, and so does water; damp ground only a breath.
const SHEEN = (metal) => `
if (surfWet + ${metal} > 0.0) {
  vec3 look = normalize(vViewPosition);
  float edge = pow(1.0 - max(dot(normal, look), 0.0), 4.0);
  float shine = surfWet * mix(0.12 * edge, 0.05 + 0.5 * edge, surfWater) + ${metal} * (0.25 + 0.4 * edge);
  outgoingLight = mix(outgoingLight, mix(skyLow, skyHigh, edge * 0.5) * mix(vec3(1.0), diffuseColor.rgb * 2.0, ${metal}), clamp(shine, 0.0, 1.0));
}`;

const GLOW = `
outgoingLight = mix(outgoingLight, diffuseColor.rgb * max(vGlow.x, 1.0) * GLOW_POWER, min(vGlow.x, 1.0));
#include <opaque_fragment>`;

/** What to do to the shader of one material. o: see Kit.surface */
export function teach(o) {
  return (s) => {
    s.uniforms.matInfo = { value: INFO };
    s.uniforms.matBase = { value: o.base };
    s.uniforms.surfaces = { value: o.stack };
    s.vertexShader = s.vertexShader.replace('#include <common>', VERTEX_HEAD).replace('#include <begin_vertex>', VERTEX_BODY);
    let head = FRAGMENT_HEAD + (o.cut ? `\n${worn.HEAD}` : '') + (o.tint ? `\n${TINT_HEAD}` : '') + (o.mask ? '\nuniform sampler2D maskMap;' : '') + '\nuniform vec3 skyHigh, skyLow;' + (o.plain ? '\n#define PLAIN_LIGHT' : '');
    if (o.ground !== undefined) head += `\n#define GROUND ${Number(o.ground).toFixed(3)}`;
    head += `\n#define GLOW_POWER 0.72`;
    s.fragmentShader = s.fragmentShader
      .replace('#include <lights_physical_fragment>', `${o.cut ? `${worn.BUMP}\n` : ''}#include <lights_physical_fragment>`)
      .replace('#include <common>', head)
      .replace('#include <color_fragment>', (o.tint ? COLOUR.replace('#include <color_fragment>', `#include <color_fragment>${TINT(o.mask)}`) : COLOUR) + (o.cut ? worn.COLOUR : ''))
      .replace('#include <normal_fragment_maps>', o.plain ? '#include <normal_fragment_maps>' : RELIEF)
      .replace('#include <roughnessmap_fragment>', (o.rough ? ROUGH_MAP : ROUGH) + (o.cut ? `\n${worn.ROUGH}` : ''))
      .replace('#include <metalnessmap_fragment>', o.rough ? METAL_MAP : METAL)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>${o.skin ? SKIN : ''}`)
      .replace('#include <opaque_fragment>', SHEEN(o.plain ? 'vMat.z' : 'metalnessFactor') + GLOW);
    if (o.cut) s.uniforms.cutMap = { value: o.cut };
    if (o.tint) s.uniforms.ownTint = { value: o.tint };
    if (o.mask) s.uniforms.maskMap = { value: o.mask };
    Object.assign(s.uniforms, o.sky);
  };
}
