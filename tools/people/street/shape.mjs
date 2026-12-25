// From a drawing (cloth.mjs) to the pieces that build.mjs puts together: every point is moved from the pose people are
// drawn in to the rest pose of shared/skeleton.js, and gets the bones it follows, smooth over every joint.
//
// How to draw a character: write functions (c, key, opts) => {} that add shapes to the Cloth c.
//   Space     the pose of the OLD characters: metres, feet on y = 0, facing +z, the right side at -x, arms hanging straight down (shoulder
//             (-0.235, 1.43), elbow y 1.14, wrist y 0.90), legs straight (hip (-0.1, 0.93), knee y 0.5, ankle y 0.07), palms to the thighs, thumbs to
//             the front, chin about y 1.556, collar at y 1.47 to 1.50. Everything of client/render/{doll,faces,hats,outfits}.js fits without a change.
//   Bones     c.on(bone, () => ...) says what a shape belongs to; how it bends follows from the place of each point:
//               'trunk'   hips, belly, chest and shoulders (a collar stays on the shoulders)
//               'head'    the skull and whatever sits on it      'neck'  the neck: its lower end stays on the shoulders, its upper end goes with the head
//               'armR'    from the shoulder to the wrist         'legR'  from the hip to the ankle        'footR'  shoes      'handR'  the palm      ('...L')
//               'skirt'   like the trunk, and below the waist round both legs: long garments
//               any name of a bone in SKELETON ('RightIndex2'), stiff      or (x, y, z) => [[name, weight], ...]
//             `beneath('legR', hem)` for trousers under a coat. The old numbers of doll.js (BONE.CHEST ...) work too.
//   Colours   names of colours.mjs. 'main...' is the player's colour, 'skin...' the player's skin.
//   Options   see cloth.mjs: to, tint, flat, paint, fine, gloss, stiff, care, until, holy.
//   Moods     a head is drawn once per mood with the same number and order of shapes: build.mjs keeps the difference.
//
//   import { Cloth, Form } from './cloth.mjs';
//   export function beanie(c, key) { c.on('head', () => c.loft([[1.72, 0.14], [1.9, 0.12]], 'knit', { to: 'knitHi' })); }
//
// To look at it: node tools/people/build.mjs --style street --only beanie, then tools/people.html?who=beanie
import { PARTS } from '../../../shared/constants.js';
import { SKELETON } from '../../../shared/skeleton.js';

export { Cloth, Form } from './cloth.mjs';

const N = SKELETON.length;
const AT = new Map(SKELETON.map((b, i) => [b.name, i]));
const step = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

const mul = ([a, b, c, d], [e, f, g, h]) => [d * e + a * h + b * g - c * f, d * f - a * g + b * h + c * e, d * g + a * f - b * e + c * h, d * h - a * e - b * f - c * g];
const conj = ([x, y, z, w]) => [-x, -y, -z, w];
const spin = (q, [x, y, z]) => { const r = mul(mul(q, [x, y, z, 0]), conj(q)); return [r[0], r[1], r[2]]; };

/** Where the joints of the arms are when the arms hang. Hands hang with them, fingers as the skeleton holds them at rest. */
export const HANG = (() => {
  const out = SKELETON.map((b) => ({ p: [...b.rest], q: b.name.match(/Arm|Hand|Thumb|Index|Middle|Ring|Pinky/) ? [0, 0, 0, 1] : [...b.q] }));
  for (const [side, s] of [['Right', -1], ['Left', 1]]) {
    out[AT.get(`${side}UpperArm`)].p = [s * 0.235, PARTS[3].joint[1], 0];
    out[AT.get(`${side}LowerArm`)].p = [s * 0.235, PARTS[4].joint[1], 0];
    const hand = AT.get(`${side}Hand`);
    out[hand].p = [s * 0.235, PARTS[4].joint[1] - 0.24, 0];
    const back = conj(SKELETON[hand].q);
    SKELETON.forEach((b, i) => {
      if (!b.name.startsWith(side) || !/Thumb|Index|Middle|Ring|Pinky/.test(b.name)) return;
      const d = spin(back, b.rest.map((v, k) => v - SKELETON[hand].rest[k]));
      out[i] = { p: out[hand].p.map((v, k) => v + d[k]), q: mul(back, b.q) };
    });
  }
  return out;
})();

/** Per bone the movement from the hanging pose to the rest pose, as a rotation and a dual part (half the shift times the rotation). */
const MOVE = SKELETON.map((b, i) => {
  const r = mul(b.q, conj(HANG[i].q));
  const d = spin(r, HANG[i].p);
  const t = b.rest.map((v, k) => v - d[k]);
  return { r, d: mul([t[0], t[1], t[2], 0], r).map((v) => v / 2) };
});

/** Moves p and n by the blend of the movements of its bones: a bend keeps its thickness. */
function moved(row, p, n) {
  const r = [0, 0, 0, 0];
  const d = [0, 0, 0, 0];
  let first = null;
  for (const [b, w] of row) {
    const m = MOVE[b];
    first ||= m.r;
    const s = m.r[0] * first[0] + m.r[1] * first[1] + m.r[2] * first[2] + m.r[3] * first[3] < 0 ? -w : w;
    for (let k = 0; k < 4; k++) { r[k] += m.r[k] * s; d[k] += m.d[k] * s; }
  }
  const l = Math.hypot(...r);
  for (let k = 0; k < 4; k++) { r[k] /= l; d[k] /= l; }
  const a = spin(r, p);
  const t = mul(d, conj(r));
  return [a.map((v, k) => v + 2 * t[k]), spin(r, n)];
}

const SIDE = { R: ['Right', -1], L: ['Left', 1] };
/** Who a point follows, by what it was drawn on. Every function returns [[name, weight], ...]. */
const CHAINS = {
  trunk(x, y, z) {
    const side = x < 0 ? 'Right' : 'Left';
    const hips = step(1.17, 1.02, y);
    const chest = step(1.15, 1.3, y);
    // The top of the shoulder goes up with the collar bone when the arm does.
    const c = 0.75 * step(0.07, 0.2, Math.abs(x)) * step(1.28, 1.42, y);
    const neck = 0.3 * step(1.47, 1.54, y) * step(0.16, 0.1, Math.hypot(x, z));
    return [['LowerTorso', hips], ['Spine', Math.max(0, 1 - hips - chest)], ['UpperTorso', chest * (1 - c) * (1 - neck)], [`${side}Clavicle`, chest * c * (1 - neck)], ['Neck', chest * neck]];
  },
  neck(x, y) {
    const up = step(1.5, 1.59, y);
    const down = step(1.5, 1.44, y);
    return [['UpperTorso', down], ['Neck', Math.max(0, 1 - up - down)], ['Head', up]];
  },
  head: () => [['Head', 1]],
};
for (const [k, [S, s]] of Object.entries(SIDE)) {
  CHAINS[`arm${k}`] = (x, y) => {
    // Along the line that the arm takes at rest, so that armpit and shoulder share the bend.
    const d = (x * s - 0.235) * 0.56 - (y - 1.43) * 0.83;
    const arm = step(-0.075, 0.085, d);
    const fore = step(1.2, 1.08, y);
    const hand = step(0.93, 0.875, y);
    const root = step(0.09, 0.2, x * s);
    return [['UpperTorso', (1 - arm) * (1 - 0.75 * root)], [`${S}Clavicle`, (1 - arm) * 0.75 * root], [`${S}UpperArm`, arm * (1 - fore)], [`${S}LowerArm`, fore * (1 - hand)], [`${S}Hand`, hand]];
  };
  CHAINS[`leg${k}`] = (x, y) => {
    const d = (x * s - 0.1) * 0.5 - (y - 0.895) * 0.866;
    const leg = step(-0.1, 0.075, d);
    const hips = step(1.17, 1.02, y);
    // In the middle both legs pull alike.
    const mine = 0.5 + 0.5 * step(-0.045, 0.045, x * s);
    const shin = step(0.565, 0.435, y);
    const foot = step(0.13, 0.075, y);
    const other = S === 'Right' ? 'Left' : 'Right';
    return [['LowerTorso', (1 - leg) * hips], ['Spine', (1 - leg) * (1 - hips)], [`${S}UpperLeg`, leg * mine * (1 - shin)], [`${other}UpperLeg`, leg * (1 - mine)], [`${S}LowerLeg`, leg * mine * shin * (1 - foot)], [`${S}Foot`, leg * mine * shin * foot]];
  };
  CHAINS[`foot${k}`] = (x, y) => { const up = step(0.12, 0.2, y); return [[`${S}Foot`, 1 - up], [`${S}LowerLeg`, up]]; };
  CHAINS[`hand${k}`] = (x, y) => { const h = step(0.93, 0.89, y); return [[`${S}Hand`, h], [`${S}LowerArm`, 1 - h]]; };
}
/** Like the trunk, and below the waist round both legs: each half goes with its own, behind the knee closer than in front of it. */
CHAINS.skirt = (x, y, z) => {
  const leg = step(1.0, 0.8, y) * 0.94;
  const right = step(0.125, -0.125, x);
  const shin = step(0.57, 0.42, y) * (0.55 + 0.4 * step(0.05, -0.05, z));
  const row = CHAINS.trunk(x, y, z).map(([n, w]) => [n, w * (1 - leg)]);
  for (const [S, k] of [['Right', right], ['Left', 1 - right]]) row.push([`${S}UpperLeg`, leg * k * (1 - shin)], [`${S}LowerLeg`, leg * k * shin]);
  return row;
};

/**
 * Trousers (`limb`) under something long that ends at `hem`: what it hides goes where it goes, or a knee would come
 * through the cloth in every kick, and only what shows below it is a leg.
 */
export const beneath = (limb, hem) => Object.assign((x, y, z) => {
  const k = step(hem + 0.02, hem + 0.2, y);
  return [...CHAINS[limb](x, y, z).map(([n, w]) => [n, w * (1 - k)]), ...CHAINS.skirt(x, y, z).map(([n, w]) => [n, w * k])];
}, { limb });

/** The numbers of the old doll.js, as chains. */
const OLD = (b) => {
  const parts = ['head', 'trunk', 'trunk', 'armR', 'armR', 'armL', 'armL', 'legR', 'legR', 'legL', 'legL'];
  if (b < 11) return parts[b];
  if (b < 17) return b % 2 ? 'handR' : 'handL';
  if (b < 19) return b % 2 ? 'footR' : 'footL';
  if (b === 38) return 'UpperTorso';
  if (b < 42) return 'head';
  if (b < 75) return parts[(b - 42) % 11];
  if (b === 75) return 'neck';
  if (b < 84) return ['neck', 'trunk', 'trunk', 'armR', 'armL', 'legR', 'legL'][b - 77];
  return ['armR', 'armL', 'legR', 'legL'][b - 84];
};

/** The bones of a point drawn on `bone`: at most four, [[index, weight], ...], heaviest first, adding up to 1. */
export function follow(bone, x, y, z) {
  const name = typeof bone === 'number' ? OLD(bone) : bone;
  const row = typeof name === 'function' ? name(x, y, z) : CHAINS[name] ? CHAINS[name](x, y, z) : [[name, 1]];
  const all = new Map();
  for (const [n, w] of row) {
    if (!(w > 0.004)) continue;
    if (!AT.has(n)) throw new Error(`No bone called ${n}`);
    all.set(AT.get(n), (all.get(AT.get(n)) || 0) + w);
  }
  const top = [...all].sort((a, b) => b[1] - a[1]).slice(0, 4);
  const sum = top.reduce((s, [, w]) => s + w, 0);
  return top.map(([b, w]) => [b, w / sum]);
}

/** A point of the drawing in the rest pose, for whoever measures something there. */
export const atRest = (bone, p, n = [0, 0, 1]) => moved(follow(bone, ...p), p, n);

/**
 * The shapes of a finished Cloth as pieces: { name, positions, normal, tris, uvTris, uv, weights, fine, care, until, clean, morph, drawn }.
 * `drawn` is what bake.mjs paints from. moods: the same drawing in other moods; their differences come back as `morphs`.
 */
export function sewn(c, moods = []) {
  const pieces = [];
  const flats = [];
  const total = c.pos.length / 3;
  for (const [name, m] of moods) if (m.pos.length !== c.pos.length || m.idx.length !== c.idx.length) throw new Error(`${name} has ${m.pos.length / 3} points instead of ${total}`);
  const morphs = moods.map(([name]) => ({ name, d: new Float64Array(total * 3) }));
  for (const s of c.shapes) {
    const n = s.to - s.from;
    const { o } = s;
    const drawn = { old: Float64Array.from(c.pos.slice(s.from * 3, s.to * 3)), nor: c.nor.slice(s.from * 3, s.to * 3), fade: c.fade.slice(s.from, s.to), dim: c.dim.slice(s.from, s.to), low: s.low, high: s.high, o, chain: c.bone[s.from] };
    const tris = c.idx.slice(s.first, s.last).map((v) => v - s.from);
    const bone = typeof drawn.chain === 'number' ? OLD(drawn.chain) : drawn.chain;
    if (o.flat) { flats.push({ tris, normal: c.nor.slice(s.from * 3, s.to * 3), ...drawn }); continue; }
    const lowest = Math.min(...c.uvIdx.slice(s.first, s.last));
    const uvTris = c.uvIdx.slice(s.first, s.last).map((v) => v - lowest);
    const uv = Float32Array.from(c.uv.slice(lowest * 2, (Math.max(...c.uvIdx.slice(s.first, s.last)) + 1) * 2));
    const positions = new Float64Array(n * 3);
    const normal = new Float64Array(n * 3);
    const weights = new Float32Array(n * N);
    // Buttons and badges do not bend: all of it goes with its middle.
    const middle = [0, 1, 2].map((k) => { let sum = 0; for (let v = s.from; v < s.to; v++) sum += c.pos[v * 3 + k]; return sum / n; });
    const stiff = o.stiff ? follow(c.bone[s.from], ...middle) : null;
    for (let v = 0; v < n; v++) {
      const at = (s.from + v) * 3;
      const p = [c.pos[at], c.pos[at + 1], c.pos[at + 2]];
      const row = stiff || follow(c.bone[s.from + v], ...p);
      for (const [b, w] of row) weights[v * N + b] = w;
      const [q, m] = moved(row, p, [c.nor[at], c.nor[at + 1], c.nor[at + 2]]);
      for (let k = 0; k < 3; k++) { positions[v * 3 + k] = q[k]; normal[v * 3 + k] = m[k]; }
    }
    const { from } = s;
    let moves = false;
    moods.forEach(([, m], i) => { for (let j = from * 3; j < s.to * 3; j++) { const d = m.pos[j] - c.pos[j]; if (Math.abs(d) > 1e-5) { morphs[i].d[j] = d; moves = true; } } });
    const head = bone === 'head' || bone === 'Head';
    pieces.push({
      name: o.name || String(bone), positions, normal, tris, uvTris, uv, weights, drawn, clean: !!o.holy, until: o.until ?? 2,
      fine: () => (o.fine ?? 1) * (head ? 1.25 : 1), care: () => (o.care ?? 1) * (head ? 2 : 1), morph: (v) => (moves ? from + v : -1),
    });
  }
  return { pieces, flats, morphs };
}
