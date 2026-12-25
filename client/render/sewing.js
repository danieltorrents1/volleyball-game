// Colours, sewing and the material for what is still made in code while the game runs: armour, bandages and the birds.
// The people themselves are files, see people.js.
import { COLORS, TEAMS } from '../../shared/constants.js';
import { THREE, blend, shade } from './kit.js';
import { dye } from './tailor.js';

/** How many sides shapes have, against high quality. */
export const DETAIL = { high: 1, medium: 0.86, low: 0.7 };

/** Turns a finished Cloth into buffers, each vertex measured from the bone it follows. */
export function sew(c, origins) {
  c.settle(origins);
  return { attributes: c.attributes(), index: new THREE.Uint16BufferAttribute(c.idx, 1), dyes: c.dyes, col: c.col };
}

/** A sewn piece in the colours of a palette. */
export function colored(piece, colors) {
  const g = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(piece.attributes)) g.setAttribute(name, a);
  g.setAttribute('color', new THREE.Float32BufferAttribute(dye(piece, colors), 3));
  g.setIndex(piece.index);
  return g;
}

/** Frees the colours of a piece but not the cut, which other players may be wearing. */
export function strip(g) {
  for (const name of Object.keys(g.attributes)) if (name !== 'color') g.deleteAttribute(name);
  g.setIndex(null);
  g.dispose();
}

const NEUTRAL = {
  ink: '#15131d', pupil: '#17141f', lash: '#1b1722', white: '#fbf7ee', cream: '#f3e8d2', gash: '#2a2433', leather: '#3a2a28',
  silver: '#e6ebf2', silverLo: '#9aa3b4', steelLo: '#76829a', steelHi: '#eef3f9', brass: '#f2bf3f', brassHi: '#ffe38a',
  kevlar: '#39415f', kevlarLo: '#262c45', kevlarHi: '#5a648a', lint: '#f6eedc', lintLo: '#d9cbb0', stick: '#d9a866', stickLo: '#a8743c',
  knit: '#2b2835', knitHi: '#4f4a5e', knitLo: '#1f1c27', navyLo: '#262b4c', tweed: '#a89175', tweedLo: '#6f5c4c', tweedLine: '#54443c',
  helmet: '#fbf6ea', helmetLo: '#c9c3b8', visor: '#46546f', visorHi: '#a9c9e2', roller: '#ff94bd', rollerLo: '#d0578c', net: '#c9b7c4',
  pelt: '#8d8592', peltHi: '#ddd3d4', peltLo: '#5a5361', hair: '#3b3036', hairLo: '#261f23', bird: '#8d97b0', birdHi: '#bcc5d6', gleam: '#4aa389', plum: '#8a5aa4',
};

/** Whether white would not show on a colour. */
const light = (hex) => [1, 3, 5].every((i) => parseInt(hex.slice(i, i + 2), 16) > 200);

/** Every colour a piece can ask for, for one player: f = { color, team }. */
export function palette(f) {
  const own = COLORS[f.color % COLORS.length].hex;
  const main = f.team >= 0 ? TEAMS[f.team].hex : own;
  const deep = (hex, k) => blend(shade(hex, k), '#2a1846', 0.1);
  return {
    ...NEUTRAL,
    main, mainMid: deep(main, 0.78), mainLo: deep(main, 0.5), mainHi: shade(main, 1.25), own, ownMid: deep(own, 0.78), ownLo: deep(own, 0.5),
    print: light(main) ? '#3d3b56' : '#fbf7ee', // stripes on the player's colour
  };
}

const RIGID = [
  ['#include <skinbase_vertex>', 'mat4 boneMatX = getBoneMatrix(skinIndex.x);'],
  ['#include <skinnormal_vertex>', 'objectNormal = mat3(boneMatX) * objectNormal;'],
  ['#include <skinning_vertex>', 'transformed = (boneMatX * vec4(transformed, 1.0)).xyz;'],
];
/** Every vertex follows exactly one bone, which costs a quarter of three's usual skinning. */
const rigid = (text) => RIGID.reduce((t, [a, b]) => t.replace(a, b), text);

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

const made = new WeakMap(); // kit -> materials

/** What sewn things are painted with, and what their shadows need: { body, depth }. */
export function stuff(kit) {
  let set = made.get(kit);
  if (set) return set;
  const body = kit.surface({ mat: 'cloth', use: 'bones', own: true });
  const lesson = body.onBeforeCompile;
  const key = body.customProgramCacheKey();
  body.onBeforeCompile = (s) => {
    lesson(s);
    s.vertexShader = rigid(s.vertexShader)
      .replace('#include <common>', '#include <common>\nattribute vec2 mail;\nvarying vec2 vMail;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMail = mail;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec2 vMail;${RINGS}`)
      .replace('#include <color_fragment>', '#include <color_fragment>\nif (vMail.y > 30.0) diffuseColor.rgb = rings(diffuseColor.rgb, vMail);');
  };
  body.customProgramCacheKey = () => `${key},sewn`;
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  depth.onBeforeCompile = (s) => { s.vertexShader = rigid(s.vertexShader); };
  depth.customProgramCacheKey = () => 'sewn-depth';
  set = { body, depth };
  made.set(kit, set);
  return set;
}
