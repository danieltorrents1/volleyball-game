// How a material shows the picture of wounds that paint.js makes: pieces of shader for any physical material whose maps
// use the atlas (`vMapUv`). No imports, so that the common material can take them in without a circle.
// On Roblox this is worked out once per change and written into the ColorMap, NormalMap and RoughnessMap of the person.

/** For the shader of any physical material whose maps use the atlas (`vMapUv`). Needs the uniform `cutMap`. */
export const HEAD = 'uniform sampler2D cutMap;\nvec4 worn;\nfloat gash;\nfloat bloody;\nfloat bare = 1.0; // 1 on skin, 0 on cloth, which gets no bruises';
/** After <map_fragment> and whatever tints the cloth. */
export const COLOUR = `
worn = texture2D(cutMap, vMapUv);
{
  gash = smoothstep(0.7, 0.78, worn.b);
  float lip = smoothstep(0.6, 0.7, worn.b) * (1.0 - gash);
  // A bruise has depth, but nothing is open; blood has neither or both.
  float blue = step(0.12, worn.a) * (1.0 - smoothstep(0.02, 0.1, worn.b));
  bloody = max(smoothstep(0.3, 0.5, worn.r), smoothstep(0.08, 0.5, worn.r) * (1.0 - blue));
  float bruise = smoothstep(0.02, 0.2, worn.r) * (1.0 - bloody) * blue * bare;
  // Red at once, blue after a while.
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * mix(vec3(0.95, 0.42, 0.38), vec3(0.5, 0.27, 0.36), smoothstep(0.12, 0.27, worn.r)), bruise * 0.9);
  // Soaked in it is the colour of the cloth, darkened and red; where it lies thick it covers.
  vec3 through = diffuseColor.rgb * vec3(0.36, 0.02, 0.018) + vec3(0.024, 0.001, 0.001);
  vec3 thick = mix(vec3(0.036, 0.007, 0.005), vec3(0.09, 0.0025, 0.0025), worn.g);
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(through, thick, smoothstep(0.66, 1.0, worn.r) * 0.85), bloody);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.33, 0.13, 0.08), lip * 0.6 * (1.0 - 0.7 * bloody)); // fat and torn edge
  float inside = smoothstep(0.78, 1.0, worn.b);
  // Cut flesh is pale for a moment, then blood stands in it.
  vec3 fill = mix(vec3(0.46, 0.17, 0.13), mix(vec3(0.21, 0.012, 0.011), vec3(0.04, 0.0015, 0.002), inside * worn.a), smoothstep(0.1, 0.65, worn.r));
  diffuseColor.rgb = mix(diffuseColor.rgb, fill, gash);
}`;
/** After <roughnessmap_fragment>. */
export const ROUGH = 'roughnessFactor = mix(roughnessFactor, mix(0.8, 0.36, worn.g), max(bloody * smoothstep(0.45, 0.95, worn.r), gash));';
/** After <normal_fragment_maps>: the edges of a wound stand up, its middle lies deep. */
export const BUMP = `
{
  float h = -smoothstep(0.62, 0.95, worn.b) * worn.a * 0.0035;
  vec3 sx = dFdx(-vViewPosition);
  vec3 sy = dFdy(-vViewPosition);
  vec3 r1 = cross(sy, normal);
  vec3 r2 = cross(normal, sx);
  float det = dot(sx, r1);
  vec3 bent = abs(det) * normal - sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
  float long_ = length(bent);
  if (long_ > 0.0) normal = bent / long_; // nothing at all where a triangle is seen from its edge
}`;

/** Teaches a MeshStandardMaterial with a map to show a Paint. */
export function wear(material, paint) {
  const before = material.onBeforeCompile;
  const uniform = { value: paint.texture };
  material.onBeforeCompile = (s, r) => {
    before?.call(material, s, r);
    s.uniforms.cutMap = uniform;
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${HEAD}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${COLOUR}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${ROUGH}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${BUMP}`);
  };
  const key = material.customProgramCacheKey?.bind(material);
  material.customProgramCacheKey = () => `${key?.() || ''},paint`;
  return material;
}
