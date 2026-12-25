// What people are painted with: the common material of the game (Kit.surface) and on top of it the two things that
// differ from one person to the next, the player's colour and the skin. On Roblox both are baked into the texture.
import { COLORS, TEAMS } from '../../../shared/constants.js';
import { THREE } from '../kit.js';
import { SKIN_MID, TONES } from './tones.js';

const HEAD = 'uniform sampler2D whose;\nuniform vec3 coat, skinTone;\nuniform float halo;\n#include <common>';
// Red of the mask: the player's colour shows, and the picture is only the shading on it. Green: skin, and the picture
// says how much lighter or darker than the rest of it this place is. Blue: how rough it is, for looks without a picture of that.
const PAINT = `
vec3 mine = texture2D(whose, vMapUv).rgb;
diffuseColor.rgb = mix(mix(diffuseColor.rgb, diffuseColor.rgb * skinTone, mine.g), diffuseColor.rgb * coat, mine.r);
#include <color_fragment>`;

/** One material per person: { body, hair, tint(f), glow(v) }. cut: their texture of wounds, or null. */
export function materials(kit, look, cut = null) {
  const uniforms = { whose: { value: look.mask }, coat: { value: new THREE.Color() }, skinTone: { value: new THREE.Vector3() }, halo: { value: 0 } };
  const body = kit.surface({ mat: 'plain', map: look.color, normal: look.normal, rough: look.rough, cut, skin: true, colours: false, own: true, use: 'bones' });
  const lesson = body.onBeforeCompile;
  const key = body.customProgramCacheKey();
  body.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <common>', HEAD).replace('#include <color_fragment>', PAINT);
    if (!look.rough) s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mine.b;');
    lesson(s);
    // Only skin lets light through, and whoever has just arrived shimmers.
    s.fragmentShader = s.fragmentShader.replace('vec3(0.10, 0.022, 0.012) * edge', 'vec3(0.10, 0.022, 0.012) * edge * mine.g')
      .replace('#include <opaque_fragment>', 'outgoingLight += halo * coat * (0.15 + pow(1.0 - max(dot(normal, normalize(vViewPosition)), 0.0), 2.0));\n#include <opaque_fragment>');
    Object.assign(s.uniforms, uniforms);
  };
  body.customProgramCacheKey = () => `${key},person${look.rough ? '' : ',plain'}`;
  const hair = look.strands && kit.surface({ mat: 'plain', map: look.strands, alphaTest: 0.45, side: THREE.DoubleSide, colours: false, use: 'bones' });
  return {
    body, hair,
    tint({ color, skin, team }) {
      uniforms.coat.value.set(team >= 0 ? TEAMS[team].hex : COLORS[color]?.hex || COLORS[0].hex).multiplyScalar(0.86);
      const t = TONES[skin] || TONES[0];
      uniforms.skinTone.value.set(t[0], t[1], t[2]).multiplyScalar(1 / SKIN_MID);
    },
    glow(v) { uniforms.halo.value = v; },
    dispose() { body.dispose(); },
  };
}
