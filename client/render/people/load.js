// Puts a person together: a face, a pair of hands and up to five pieces of clothes become one mesh with one picture, so that somebody
// costs one draw call, whatever they wear. What is hidden by something else is left out of it. Everybody with the same face in the
// same pieces shares the result, in whatever colours: a colour belongs to the person (`dyes`), not to the mesh.
import { COLORS, HATS, TEAMS } from '../../../shared/constants.js';
import { SKELETON } from '../../../shared/skeleton.js';
import { CLOTH, PIECES, SLOTS, company, outfitOf, readOutfit, seen } from '../../../shared/wear.js';
import { THREE } from '../kit.js';
import { HALVES, halve, ring } from './halves.js';
import { LEVELS, pieceNow, withPieces } from './pieces.js';

export { LEVELS };

const WIDTH = 512; // of the picture; it is as high as it has to be
const RINGS = 1600; // so many vertices at the most are added where bones can break
export const REACH = 2.2; // metres that 32767 stands for in the files, see tools/people/save.mjs
const IDLE = 12; // so many are kept although nobody looks like that any more, ...
const WAITS = 15000; // ... and any that was asked for less than so many milliseconds ago: somebody is about to put it on
const [HEAD, TOP, LEGS] = ['head', 'top', 'legs'].map((s) => SLOTS.indexOf(s));
const NONE = ['bare', 'nothing']; // pieces that have no file
const NOBODY = [0, 0, 0, 0];

/** What a face can do, in the order in which people.js asks for it, and what one piece makes another do for good. */
const MOODS = ['shutLeft', 'shutRight', 'open', 'angry', 'pain', 'teeth', 'gazeLeft', 'gazeUp'];

const cache = new Map(); // key -> look, the one that has been idle longest first
let last = -1e9; // when somebody was put together

/** What somebody is to be drawn with. who: a fighter as in the view { hat, wear?, kit? }, or only the number of a look in HATS. */
export function outfitFor(who) {
  if (typeof who !== 'object') return seen(outfitOf(who));
  return seen(who.wear?.length ? readOutfit([...who.wear]) : outfitOf(who.hat), who.kit || NOBODY);
}

/** Which files that means, and what they make of each other. */
function plan(who, small) {
  const hat = HATS[typeof who === 'object' ? who.hat : who] || HATS[0];
  const outfit = outfitFor(who);
  const state = company(outfit);
  const names = [`face-${hat.key}`, 'hands', ...outfit.map((o, slot) => { const { key, way } = PIECES[o.id]; return NONE.includes(key) || (slot === HEAD && state.hat === 'none') ? null : PIECES[way].key; })];
  return { key: `${hat.key} ${outfit.map((o) => o.id).join(' ')}${small ? ' small' : ''}`, names, outfit, state, small };
}

/**
 * The look of somebody if everything is there, otherwise null, and it is fetched. Only one new person is put together at a time,
 * so that nobody notices when a crowd arrives: whoever gets null asks again in the next frame. small: pictures at half their size, for phones.
 */
export function lookNow(who, small = false) {
  const p = plan(who, small);
  const old = find(p.key);
  if (old) return old;
  const pieces = p.names.map((n) => n && pieceNow(n));
  if (pieces.some((x, i) => p.names[i] && !x)) { loadLook(who, small).catch(() => {}); return null; }
  if (performance.now() - last < 5) return null;
  return keep(sew(p, pieces));
}

/** Resolves with their look. Without waiting for anybody else: for whoever has a curtain in front of it. */
export function loadLook(who, small = false) {
  const p = plan(who, small);
  return withPieces(p.names, (pieces) => find(p.key) || keep(sew(p, pieces)));
}

function find(key) {
  const look = cache.get(key);
  if (look) { cache.delete(key); cache.set(key, look); look.used = performance.now(); }
  return look;
}

function keep(look) {
  cache.set(look.key, look);
  last = look.used = performance.now();
  tidy();
  return look;
}

/** Whoever draws with a look says so, and says when they are done with it. */
export function hold(look) { look.users++; return look; }
export function letGo(look) { look.users--; tidy(); }
function tidy() {
  let idle = 0;
  for (const l of cache.values()) if (!l.users) idle++;
  for (const [key, l] of cache) {
    if (idle <= IDLE) return;
    if (l.users || performance.now() - l.used < WAITS) continue;
    cache.delete(key);
    l.color.dispose();
    l.mask.dispose();
    idle--;
  }
}

/**
 * Where everything is in the picture. At the milder levels of blood a cut shows one plain colour instead of the flesh:
 * `mild` dark and shut, `off` their own skin, as if they were solid like a shop window dummy.
 */
export function cutsAt(look, gore) {
  const { uv } = look.attributes;
  const plain = look.plains[gore === 'mild' ? 0 : gore === 'off' ? 1 : -1];
  if (!plain) return uv;
  if (!look.shut[gore]) {
    const a = uv.array.slice();
    for (const [from, to] of look.flesh) for (let v = from; v < to; v++) for (let k = 0; k < 2; k++) a[v * 2 + k] = plain[k] * 65535;
    look.shut[gore] = new THREE.BufferAttribute(a, 2, true);
  }
  return look.shut[gore];
}

const shade = new THREE.Color();
/** The colour of the player, as it is on cloth. */
export const coatOf = ({ color, team }, to = shade) => to.set(team >= 0 ? TEAMS[team].hex : COLORS[color]?.hex || COLORS[0].hex).multiplyScalar(0.86);
/** The colour of every vertex: whatever is dyed at all has that of the piece it belongs to. */
export function dyes(look, wearer, outfit) {
  const own = coatOf(wearer).getHex();
  const list = [own, own, ...outfit.map((o) => { const { key, hex } = CLOTH[o.color]; return key === 'main' ? own : shade.set(hex).getHex(); })];
  const a = new Uint8Array(look.owner.length * 4);
  for (let v = 0; v < look.owner.length; v++) { const c = list[look.owner[v]]; a[v * 4] = c >> 16; a[v * 4 + 1] = (c >> 8) & 255; a[v * 4 + 2] = c & 255; }
  return new THREE.BufferAttribute(a, 4, true);
}

/**
 * Puts rectangles { w, h } on a strip as low as they go: each gets x and y. Returns how high it gets. `free` are all the largest
 * rectangles that are still empty, so that gaps are filled as well. The order matters: the best of a few counts.
 */
function pack(boxes) {
  let best = { high: Infinity };
  for (const order of [(a, b) => b.h - a.h || b.w - a.w, (a, b) => b.w - a.w || b.h - a.h, (a, b) => b.w * b.h - a.w * a.h, (a, b) => Math.max(b.w, b.h) - Math.max(a.w, a.h)]) {
    let free = [{ x: 0, y: 0, w: WIDTH, h: 1e6 }];
    let high = 0;
    const at = new Map();
    for (const b of [...boxes].sort(order)) {
      let to = null;
      for (const f of free) if (f.w >= b.w && f.h >= b.h && (!to || f.y + b.h < to.y + b.h || (f.y === to.y && f.w < to.w))) to = f;
      const { x, y } = to;
      at.set(b, [x, y]);
      high = Math.max(high, y + b.h);
      const next = [];
      for (const f of free) {
        if (x >= f.x + f.w || x + b.w <= f.x || y >= f.y + f.h || y + b.h <= f.y) { next.push(f); continue; }
        if (x > f.x) next.push({ ...f, w: x - f.x });
        if (x + b.w < f.x + f.w) next.push({ ...f, x: x + b.w, w: f.x + f.w - x - b.w });
        if (y > f.y) next.push({ ...f, h: y - f.y });
        next.push({ ...f, y: y + b.h, h: f.y + f.h - y - b.h });
      }
      free = next.filter((f, i) => !next.some((g, k) => k !== i && g.x <= f.x && g.y <= f.y && g.x + g.w >= f.x + f.w && g.y + g.h >= f.y + f.h && (k < i || g.w * g.h > f.w * f.h)));
    }
    if (high < best.high) best = { high, at };
  }
  for (const [b, [x, y]] of best.at) { b.x = x; b.y = y; }
  return best.high;
}

const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/**
 * A look is { key, users: so many are drawn with it, used: when somebody last asked for it, attributes: of all vertices, index: the corners of the three sizes one after another, color, mask: the picture,
 *   ranges    per size { start, count, parts: per bone that carries a segment [start, count] }
 *   segments  per vertex the bone that carries the segment it belongs to; a lid belongs to the one it closes
 *   owner     per vertex whose colour it has: 0 and 1 = the player's own, 2 and up = that of the piece in slot 0 and up
 *   stains    the corners of the finest size without what is worn for faith
 *   lids      name -> corners; flesh: from which to which vertex they show flesh; plains: places in the picture that a cut shows instead, see `cutsAt`
 *   fit       how wide they are where armour goes, and `hem`, the lower end of what hangs round both legs (tools/people/street/fit.mjs)
 *   cut, hood what is on their head (`cut` in shared/wear.js), and whether a hood is up
 *   morphs    [{ at: vertices, by: how far each of them goes }] in the order of MOODS, moving: all of these vertices, in their order }
 */
/** `sewn` says how many milliseconds it took: tools/people.html?show=cost. */
function sew(p, pieces) {
  const t = performance.now();
  const look = compose(p, pieces);
  look.sewn = performance.now() - t;
  return look;
}

function compose({ key, names, outfit, state, small }, pieces) {
  const holds = (when) => when.every(([what, list]) => list.includes(state[what]));
  const files = pieces.map((p, owner) => p && { ...p, owner, parts: p.parts.filter((x) => holds(x.when)).map((x) => ({ ...x })), lids: p.lids.filter((l) => holds(l.when)) }).filter(Boolean);
  const parts = files.flatMap((f) => f.parts);

  // One picture out of many.
  const k = small ? 0.5 : 1;
  const height = Math.ceil(pack(parts) / 8) * 8;
  const picture = (what, srgb) => {
    const c = document.createElement('canvas');
    c.width = WIDTH * k;
    c.height = height * k;
    const g = c.getContext('2d', { alpha: false });
    for (const p of parts) g.drawImage(p[what], p.x * k, p.y * k, p.w * k, p.h * k);
    const t = new THREE.Texture(c);
    t.flipY = false;
    t.anisotropy = small ? 1 : 4;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  };

  // One list of vertices. `moved` says where each of a file's vertices has gone, -1 = left out.
  let count = 0;
  for (const f of files) for (const { from, to } of [...f.parts.flatMap((p) => p.slots), ...f.lids]) count += to - from;
  let used = count;
  const room = count + RINGS;
  const all = { position: new Int16Array(room * 4), normal: new Int8Array(room * 4), uv: new Uint16Array(room * 2), joints: new Uint8Array(room * 4), weights: new Uint8Array(room * 4) };
  let segments = new Int8Array(room);
  let owner = new Uint8Array(room);
  const coat = pieces[2 + TOP]?.extras.fit.hem || 0; // a long one hangs over the legs
  const skirt = pieces[2 + LEGS]?.extras.fit.hem > 0;
  const lids = new Map();
  const flesh = [];
  let plains = [];
  let to = 0;
  for (const f of files) {
    const moved = (f.moved = new Int32Array(f.attributes.position.length / 4).fill(-1));
    const covered = coat && f.owner === 2 + LEGS;
    const put = ({ from, to: end }, box, bone) => {
      for (const [name, wide] of [['position', 4], ['normal', 4], ['joints', 4], ['weights', 4]]) all[name].set(f.attributes[name].subarray(from * wide, end * wide), to * wide);
      for (let v = from; v < end; v++, to++) {
        moved[v] = to;
        segments[to] = bone;
        owner[to] = f.owner;
        all.uv[to * 2] = ((box.x + (f.attributes.uv[v * 2] / 65535) * box.w) / WIDTH) * 65535 + 0.5;
        all.uv[to * 2 + 1] = ((box.y + (f.attributes.uv[v * 2 + 1] / 65535) * box.h) / height) * 65535 + 0.5;
        if (covered) under(f, v, all, to, coat, skirt);
      }
    };
    for (const p of f.parts) for (const s of p.slots) put(s, p, s.bone);
    // All cuts are in one picture, the last one in the file of the hands.
    const sheet = files[1].parts.at(-1);
    for (const l of f.lids) {
      const [falls, end] = l.name.split('_');
      const bone = SKELETON.findIndex((b) => b.name === falls);
      const start = to;
      put(l, sheet, end === 'CapUp' ? bone : SKELETON[SKELETON[bone].parent].segment);
      if (l.flesh) flesh.push([start, start + l.flesh]);
      const corners = Array.from(l.corners, (v) => moved[v]);
      lids.set(l.name, [...(lids.get(l.name) || []), ...corners]);
    }
    if (f.extras.plains) plains = f.extras.plains.map(([u, v]) => [(sheet.x + u * sheet.w) / WIDTH, (sheet.y + v * sheet.h) / height]);
  }

  // What one piece does to another, for good.
  const push = { wool: state.nose === 'pressed' ? 1 : 0, hat: state.room === 'wide' ? 1 : 0, fat: pieces[2 + TOP]?.extras.ride || 0 };
  const morphs = MOODS.map(() => ({ at: [], by: [] }));
  for (const f of files) for (const m of f.morphs) {
    const mood = morphs[MOODS.indexOf(m.name)];
    const by = push[m.name] || 0;
    if (!mood && !by) continue;
    for (let i = 0; i < m.at.length; i++) {
      const v = f.moved[m.at[i]];
      if (v < 0) continue;
      if (mood) { mood.at.push(v); mood.by.push(m.by[i * 3], m.by[i * 3 + 1], m.by[i * 3 + 2]); } else for (let c = 0; c < 3; c++) all.position[v * 4 + c] += m.by[i * 3 + c] * by;
    }
  }

  // Three sizes, each sorted by the bone that carries the segment, so that a lost leg can be told from the rest.
  const slots = SKELETON.map(() => []);
  for (const f of files) for (const p of f.parts) for (const s of p.slots) slots[s.bone].push({ f, s });
  const ceiling = !coat ? 1e9 : ((skirt ? coat + 0.06 : 0.9) / REACH) * 32767; // higher up nobody sees them
  const corners = [];
  const stains = [];
  const ranges = Array.from({ length: LEVELS }, (_, l) => {
    const range = { start: corners.length, count: 0, parts: SKELETON.map(() => [0, 0]) };
    slots.forEach((list, bone) => {
      const start = corners.length;
      for (const { f, s } of list) {
        const first = corners.length;
        const tris = s.tris[l];
        const hides = f.owner === 2 + LEGS && coat;
        const y = f.attributes.position;
        for (let i = 0; i < tris.length; i += 3) {
          if (hides && y[tris[i] * 4 + 1] > ceiling && y[tris[i + 1] * 4 + 1] > ceiling && y[tris[i + 2] * 4 + 1] > ceiling) continue;
          const [a, b, c] = [f.moved[tris[i]], f.moved[tris[i + 1]], f.moved[tris[i + 2]]];
          corners.push(a, b, c);
          if (l === 0 && i < s.stain) stains.push(a, b, c);
        }
        // Close by, a bone that breaks has to bend whatever is round it.
        if (l > 0 || !HALVES.includes(bone)) continue;
        const from = used;
        used = ring(all, REACH / 32767, corners, first, HALVES.indexOf(bone), used);
        segments.fill(bone, from, used);
        owner.fill(f.owner, from, used);
      }
      range.parts[bone] = [start, corners.length - start];
    });
    range.count = corners.length - range.start;
    return range;
  });

  for (const [name, wide] of [['position', 4], ['normal', 4], ['uv', 2], ['joints', 4], ['weights', 4]]) all[name] = all[name].slice(0, used * wide);
  segments = segments.slice(0, used);
  owner = owner.slice(0, used);
  halve(all.position, REACH / 32767, all.joints, all.weights);

  const fit = { hem: 0 };
  for (const f of files) for (const [place, v] of Object.entries(f.extras.fit || {})) {
    if (place === 'hem') fit.hem = v && fit.hem ? Math.min(v, fit.hem) : v || fit.hem;
    else fit[place] = fit[place] ? fit[place].map((x, i) => Math.max(x, v[i])) : [...v];
  }
  const attribute = (name, wide, normalized) => new THREE.BufferAttribute(all[name], wide, normalized);
  return {
    key, users: 0, used: 0, names, attributes: { position: attribute('position', 4, true), normal: attribute('normal', 4, true), uv: attribute('uv', 2, true), skinIndex: attribute('joints', 4, false), skinWeight: attribute('weights', 4, true) },
    index: new THREE.BufferAttribute(Uint16Array.from(corners), 1), ranges, segments, owner, stains: Uint16Array.from(stains),
    lids: new Map([...lids].map(([name, l]) => [name, Uint16Array.from(l)])), flesh, plains, shut: {}, fit, cut: PIECES[outfit[HEAD].id].cut, hood: state.hood === 'up',
    morphs: morphs.map((m) => ({ at: Uint16Array.from(m.at), by: Int16Array.from(m.by) })), moving: Uint16Array.from(new Set(morphs.flatMap((m) => m.at))).sort(),
    color: picture('color', true), mask: picture('mask', false),
  };
}

const sum = new Float32Array(SKELETON.length);
/**
 * Trousers below a long coat: from its hem upwards they go where the coat goes and are drawn in, so that nothing shows through it.
 * v: a vertex of the file, to: the same one in the finished person, coat: height of the hem, skirt: they hang round both legs themselves.
 */
function under({ attributes, under: other }, v, all, to, coat, skirt) {
  const p = all.position;
  const y = (p[to * 4 + 1] / 32767) * REACH;
  const k = smooth(coat + 0.02, coat + 0.2, y);
  if (skirt) {
    const s = 1 - 0.09 * smooth(coat - 0.06, coat + 0.05, y);
    p[to * 4] *= s;
    p[to * 4 + 2] *= s;
    return;
  }
  const s = 1 - 0.24 * smooth(coat + 0.02, coat + 0.13, y) - 0.26 * smooth(0.74, 0.9, y);
  const middle = (Math.sign(p[to * 4]) * 0.1 * 32767) / REACH;
  p[to * 4] = middle + (p[to * 4] - middle) * s;
  p[to * 4 + 2] *= s;
  if (!k || !other) return;
  sum.fill(0);
  for (let i = v * 4; i < v * 4 + 4; i++) { sum[attributes.joints[i]] += attributes.weights[i] * (1 - k); sum[other.joints[i]] += other.weights[i] * k; }
  let whole = 0;
  const best = [0, 0, 0, 0].map(() => { let b = 0; for (let i = 1; i < sum.length; i++) if (sum[i] > sum[b]) b = i; const w = sum[b]; sum[b] = 0; whole += w; return [b, w]; });
  let left = 255;
  best.forEach(([b, w], i) => { const n = Math.round((w / whole) * 255); left -= n; all.joints[to * 4 + i] = n ? b : 0; all.weights[to * 4 + i] = n; });
  all.weights[to * 4] += left;
}
