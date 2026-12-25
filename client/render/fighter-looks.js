// Looks: the cut of a costume depends only on the hat, so it is made once and dyed for each player.
import { COLORS, HATS, SKINS, TEAMS } from '../../shared/constants.js';
import { THREE, blend, shade } from './kit.js';
import { BONE, ORIGIN, stumps } from './doll.js';
import { facePalette, head } from './faces.js';
import { hat } from './hats.js';
import { aid } from './fighter-aid.js';
import { OUTFITS, STOUT } from './outfits.js';
import { FACES } from './cast.js';
import { Cloth, dye } from './tailor.js';

/** Looks that nobody wears any more are kept for this many players in case they come back. */
const SPARE = 16;
/** How many sides shapes have, against high quality. */
export const DETAIL = { high: 1, medium: 0.86, low: 0.7 };

const cuts = new Map();
const dyed = new Map();

function cut(key, stuffed, quality) {
  const id = `${key},${stuffed},${DETAIL[quality]}`;
  let made = cuts.get(id);
  if (made) return made;
  const c = new Cloth(DETAIL[quality]);
  head(c, FACES[key]);
  hat(c, key);
  const torn = OUTFITS[key](c);
  // Stumps are a separate piece, drawn only for those who need them.
  const s = new Cloth(DETAIL[quality]);
  stumps(s, { stuffed, ...torn });
  let top = 0;
  for (let i = 0; i < c.bone.length; i++) if (c.bone[i] === BONE.HAT || c.bone[i] === BONE.HEAD) top = Math.max(top, c.pos[i * 3 + 1]);
  made = { whole: sew(c, ORIGIN), stumps: sew(s, ORIGIN), top };
  cuts.set(id, made);
  return made;
}

/** Bandages and the like, one cut for the stout and one for the trim. */
function dressing(key, quality) {
  const build = STOUT.has(key) ? 'stout' : 'trim';
  const id = `aid,${build},${DETAIL[quality]}`;
  let made = cuts.get(id);
  if (!made) {
    const c = new Cloth(DETAIL[quality]);
    aid(c, build);
    made = sew(c, ORIGIN);
    cuts.set(id, made);
  }
  return made;
}

/** The same in the colours of a finished look: [painted, outline]. */
export function dressings(look) {
  if (!look.aid) {
    const model = dressing(look.key, look.quality);
    look.aid = [colored(model, look.colors), model.line];
  }
  return look.aid;
}

/** Turns a finished Cloth into buffers, each vertex measured from the bone it follows. */
export function sew(c, origins) {
  c.settle(origins);
  const line = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(c.hullAttributes())) line.setAttribute(name, a);
  line.setIndex(c.hull.idx);
  return { attributes: c.attributes(), index: new THREE.Uint16BufferAttribute(c.idx, 1), dyes: c.dyes, col: c.col, line, triangles: [c.idx.length / 3, c.hull.idx.length / 3] };
}

/** A sewn piece in the colours of a palette. */
export function colored(piece, colors) {
  const g = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(piece.attributes)) g.setAttribute(name, a);
  g.setAttribute('color', new THREE.Float32BufferAttribute(dye(piece, colors), 3));
  g.setIndex(piece.index);
  return g;
}

const NEUTRAL = {
  ink: '#15131d', white: '#fbf7ee', cream: '#f3e8d2', lining: '#2a2433',
  slate: '#5d6182', slateMid: '#50547a', slateLo: '#3c3f60', boot: '#2f2a36', bootHi: '#544f60', sole: '#8a694c', rubber: '#d9cfc0',
  creamLo: '#c9b795',
  flash: '#e9f0f0', flashEdge: '#dfe96a',
  charcoal: '#3a3646', leather: '#3a2a28', leatherHi: '#6b4a38', tan: '#c08a50', tanLo: '#8a5c34',
  brass: '#f2bf3f', brassHi: '#ffe38a', silver: '#e6ebf2', silverLo: '#9aa3b4', pearl: '#fdf8ee',
  navy: '#414978', navyMid: '#363d68', navyLo: '#262b4c', navyHi: '#545d92',
  tweed: '#a89175', tweedLo: '#6f5c4c', tweedLine: '#54443c',
  helmet: '#fbf6ea', helmetLo: '#c9c3b8', canvas: '#efe4c4',
  steel: '#b4c0d0', steelLo: '#76829a', steelHi: '#eef3f9', gash: '#2a2433', kevlar: '#39415f', kevlarLo: '#262c45', kevlarHi: '#5a648a',
  lint: '#f6eedc', lintLo: '#d9cbb0', stick: '#d9a866', stickLo: '#a8743c',
  knit: '#2b2835', knitHi: '#4f4a5e', knitLo: '#1f1c27', down: '#302d3c', downHi: '#5b566e', jog: '#343244', jogHi: '#4a475c', jogLo: '#242230', marl: '#9b98a5', marlLo: '#716e7d', marlHi: '#bfbcc7',
  shoe: '#e9e4da', shoeHi: '#fffdf6', shoeLo: '#8f8c9c', bubble: '#fffaf0', bubbleLo: '#d3cbc0', visor: '#46546f', visorHi: '#a9c9e2', pelt: '#8d8592', peltHi: '#ddd3d4', peltLo: '#5a5361',
  roller: '#ff94bd', rollerLo: '#d0578c', net: '#c9b7c4', slipper: '#e07fa3', slipperHi: '#f9b3c9', bird: '#8d97b0', birdLo: '#636c88', birdHi: '#bcc5d6', gleam: '#4aa389', plum: '#8a5aa4', beak: '#4c4753', beakHi: '#77707f', iris: '#ff9124', bread: '#f3d58a',
  mouth: '#4a0f1c', tongue: '#f0788a', tooth: '#fffbf0', pupil: '#17141f', lash: '#1b1722',
};
const RAW = { flesh: '#c02436', fleshLo: '#7d1424', bone: '#fff3d6', boneLo: '#d3bd92' };
const STUFFING = { flesh: '#fffaf0', fleshLo: '#d8cdbb', bone: '#ffffff', boneLo: '#cfc4b2' };

/** Whether white would not show on a colour. */
const light = (hex) => [1, 3, 5].every((i) => parseInt(hex.slice(i, i + 2), 16) > 200);

/** Every colour a costume can ask for, for one player: f = { color, skin, team }. */
export function palette(f, hatKey, stuffed) {
  const own = COLORS[f.color % COLORS.length].hex;
  const main = f.team >= 0 ? TEAMS[f.team].hex : own;
  const skin = SKINS[f.skin % SKINS.length];
  const deep = (hex, k) => blend(shade(hex, k), '#2a1846', 0.1);
  return {
    ...NEUTRAL,
    ...(stuffed ? STUFFING : RAW),
    ...facePalette(hatKey, f.skin % SKINS.length, skin, { shade, blend }),
    main, mainSoft: deep(main, 0.9), mainMid: deep(main, 0.78), mainLo: deep(main, 0.5), mainLine: deep(main, 0.28), mainHi: shade(main, 1.25),
    mainLeg: deep(main, 0.66), mainLegLo: deep(main, 0.5),
    own, ownMid: deep(own, 0.78), ownLo: deep(own, 0.5), ownHi: shade(own, 1.25),
    print: light(main) ? '#3d3b56' : '#fbf7ee', // letters and stripes on the player's colour
    shaved: blend(skin, '#3a3340', 0.42),
  };
}

/**
 * The finished look of a player: geometry shared by everybody who looks the same. Whoever takes one
 * gives it back with `undress`.
 */
export function dress(f, gore, quality) {
  const key = HATS[f.hat % HATS.length].key;
  const stuffed = gore !== 'red';
  const id = `${key},${f.color},${f.skin},${f.team},${stuffed},${DETAIL[quality]}`;
  let made = dyed.get(id);
  if (!made) {
    const model = cut(key, stuffed, quality);
    dressing(key, quality); // cut now, because the first bandage comes in the middle of a fight
    const colors = palette(f, key, stuffed);
    made = {
      key,
      quality,
      colors,
      aid: null,
      users: 0,
      top: model.top,
      body: colored(model.whole, colors),
      line: model.whole.line,
      stumps: colored(model.stumps, colors),
      stumpLine: model.stumps.line,
      size: { body: model.whole.triangles, stumps: model.stumps.triangles },
    };
    dyed.set(id, made);
  }
  made.users++;
  return made;
}

export function undress(look) {
  look.users--;
  let spare = 0;
  for (const l of dyed.values()) spare += l.users === 0;
  for (const [id, l] of dyed) {
    if (spare <= SPARE) return;
    if (l.users) continue;
    strip(l.body);
    strip(l.stumps);
    if (l.aid) strip(l.aid[0]);
    dyed.delete(id);
    spare--;
  }
}

/** Frees the colours of a piece but not the cut, which other players may be wearing. */
export function strip(g) {
  for (const name of Object.keys(g.attributes)) if (name !== 'color') g.deleteAttribute(name);
  g.setIndex(null);
  g.dispose();
}
