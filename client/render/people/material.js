// What people are painted with: the common material of the game (Kit.surface) and on top of it what differs from one
// person to the next: the player's colour, the skin, and their picture of wounds. On Roblox all three are baked into the texture.
import { COLORS, TEAMS } from '../../../shared/constants.js';
import { THREE } from '../kit.js';
import { SKIN_MID, TONES } from './tones.js';

const HEAD = 'uniform sampler2D whose;\nuniform vec3 coat, skinTone;\nuniform float halo;\n#include <common>';
// Red of the mask: the player's colour shows, and the picture is only the shading on it. Green: skin, and the picture
// says how much lighter or darker than the rest of it this place is. Blue: how rough it is.
const PAINT = `
vec3 mine = texture2D(whose, vMapUv).rgb;
diffuseColor.rgb = mix(mix(diffuseColor.rgb, diffuseColor.rgb * skinTone, mine.g), diffuseColor.rgb * coat, mine.r);
#include <color_fragment>`;

/** Hangs where the wounds will be, so that the first drop of blood does not mean another shader in the middle of a fight. */
const UNHURT = new THREE.DataTexture(new Uint8Array(4), 1, 1);
UNHURT.needsUpdate = true;

/** One material per person: { body, tint(wearer), glow(v), hurt(texture) }. */
export function materials(kit, look) {
  const uniforms = { whose: { value: look.mask }, coat: { value: new THREE.Color() }, skinTone: { value: new THREE.Vector3() }, halo: { value: 0 }, cutMap: { value: UNHURT } };
  const body = kit.surface({ mat: 'plain', map: look.color, cut: UNHURT, skin: true, colours: false, own: true, use: 'bones' });
  const lesson = body.onBeforeCompile;
  const key = body.customProgramCacheKey();
  body.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <common>', HEAD).replace('#include <color_fragment>', PAINT);
    lesson(s);
    s.fragmentShader = s.fragmentShader
      // Before anything that is wet lies on it.
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mine.b;')
      // Only skin lets light through, and whoever has just arrived shimmers.
      .replace('vec3(0.10, 0.022, 0.012) * edge', 'vec3(0.10, 0.022, 0.012) * edge * mine.g')
      .replace('#include <opaque_fragment>', 'outgoingLight += halo * coat * (0.15 + pow(1.0 - max(dot(normal, normalize(vViewPosition)), 0.0), 2.0));\n#include <opaque_fragment>');
    Object.assign(s.uniforms, uniforms);
  };
  body.customProgramCacheKey = () => `${key},person`;
  return {
    body,
    tint({ color, skin, team }) {
      uniforms.coat.value.set(team >= 0 ? TEAMS[team].hex : COLORS[color]?.hex || COLORS[0].hex).multiplyScalar(0.86);
      const t = TONES[skin] || TONES[0];
      uniforms.skinTone.value.set(t[0], t[1], t[2]).multiplyScalar(1 / SKIN_MID);
    },
    glow(v) { uniforms.halo.value = v; },
    hurt(texture) { uniforms.cutMap.value = texture; },
    dispose() { body.dispose(); },
  };
}
