// What people are painted with: the common material of the game (Kit.surface) and on top of it what differs from one
// person to the next: the colours of their clothes (`dye`, a colour per vertex, see load.js), the skin, and their picture of wounds.
// On Roblox every piece is a mesh of its own: its colour is the part's, which shows wherever the texture is see-through.
import { THREE } from '../kit.js';
import { coatOf } from './load.js';
import { SKIN_MID, TONES } from './tones.js';

const DYE = 'attribute vec4 dye;\nuniform vec3 lampFrom, lampHue;\nvarying vec4 vDye;\nvarying vec3 vLit;\n#include <common>';
const HEAD = 'uniform sampler2D whose;\nuniform vec3 coat, skinTone;\nuniform float halo;\nvarying vec4 vDye;\nvarying vec3 vLit;\n#include <common>';
// Red of the mask: the colour of this piece shows, and the picture is only the shading on it. Green: skin, and the picture
// says how much lighter or darker than the rest of it this place is. Blue: how rough it is.
const PAINT = `
vec3 mine = texture2D(whose, vMapUv).rgb;
bare = mine.g;
float light = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b));
diffuseColor.rgb = mix(mix(diffuseColor.rgb, diffuseColor.rgb * skinTone, mine.g), diffuseColor.rgb * vDye.rgb, mine.r);
diffuseColor.rgb = mix(diffuseColor.rgb, vDye.rgb * (0.6 + 0.4 * light), vDye.a < 0.5 ? vDye.a * 2.0 : 0.0); // shoes, see ../shoes.js
#include <color_fragment>`;

/** Hangs where the wounds will be, so that the first drop of blood does not mean another shader in the middle of a fight. */
const UNHURT = new THREE.DataTexture(new Uint8Array(4), 1, 1);
UNHURT.needsUpdate = true;

/** One material per person: { body, tint(wearer), glow(v), hurt(texture), ghost(k) }. */
export function materials(kit, look) {
  const uniforms = { whose: { value: look.mask }, coat: { value: new THREE.Color() }, skinTone: { value: new THREE.Vector3() }, halo: { value: 0 }, cutMap: { value: UNHURT }, lampFrom: { value: new THREE.Vector3() }, lampHue: { value: new THREE.Vector3() } };
  const body = kit.surface({ mat: 'plain', map: look.color, cut: UNHURT, skin: true, colours: false, own: true, use: 'bones' });
  const lesson = body.onBeforeCompile;
  const key = body.customProgramCacheKey();
  body.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', DYE).replace('#include <begin_vertex>', '#include <begin_vertex>\nvDye = vec4(pow(dye.rgb, vec3(2.2)), dye.a);\nvLit = lampHue * (0.3 + 0.7 * max(dot(normalize(objectNormal), lampFrom), 0.0));');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', HEAD).replace('#include <color_fragment>', PAINT);
    lesson(s);
    s.fragmentShader = s.fragmentShader
      // Before anything that is wet lies on it.
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mine.b * (vDye.a > 0.47 ? 0.4 : 1.0);')
      // Only skin lets light through, and whoever has just arrived shimmers.
      .replace('vec3(0.10, 0.022, 0.012) * edge', 'vec3(0.10, 0.022, 0.012) * edge * mine.g')
      .replace('#include <opaque_fragment>', 'outgoingLight += diffuseColor.rgb * vLit + halo * coat * (0.15 + pow(1.0 - max(dot(normal, normalize(vViewPosition)), 0.0), 2.0));\n#include <opaque_fragment>');
    Object.assign(s.uniforms, uniforms);
  };
  body.customProgramCacheKey = () => `${key},person`;
  return {
    body,
    tint(wearer) {
      coatOf(wearer, uniforms.coat.value);
      const t = TONES[wearer.skin] || TONES[0];
      uniforms.skinTone.value.set(t[0], t[1], t[2]).multiplyScalar(1 / SKIN_MID);
    },
    glow(v) { uniforms.halo.value = v; },
    /** The lamps they stand under: eight numbers, see LIT in client/street/crowd.js. */
    lit(l) { uniforms.lampFrom.value.fromArray(l, 0); uniforms.lampHue.value.fromArray(l, 4); },
    hurt(texture) { uniforms.cutMap.value = texture; },
    /** Only so much of them is to be seen, 0 to 1: in small dots, so that nothing has to be sorted. Roblox: LocalTransparencyModifier. */
    ghost(k) {
      if (body.alphaHash !== k < 1) {
        body.alphaHash = k < 1;
        body.needsUpdate = true;
      }
      body.opacity = k;
    },
    dispose() { body.dispose(); },
  };
}
