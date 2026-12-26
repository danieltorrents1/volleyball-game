// What nobody can see is not drawn, for the whole town: what is outside the picture, and what stands behind a row of houses.
//
// By itself three.js only asks whether the ball round a mesh is in the picture, and whoever stands in a street is inside the balls of
// all rows of houses. So each mesh is cut into slices here. It stays one mesh and one call, only the order of its triangles changes,
// and drawn is what lies between the first slice that can be seen and the last one. Each slice knows by boxes of 4 x 4 m what ground it
// covers and how high it is there, and it can be seen as soon as one of its boxes can.
//
// When: for every camera three.js asks each LOD object which level suits, before it looks at the objects after it. The one below comes
// first and has no levels, it only wants to know the camera. So the choice is right for every picture, whoever takes it.
// How: by the layers of the meshes and by `drawRange`, because `visible` belongs to those who know about distance.
//
// Compared pixel by pixel with the same pictures without all this: no difference.
// It stays here: Roblox leaves out by itself what is hidden or out of the picture.
import { CANAL } from '../../../shared/town.js';
import { THREE } from '../kit.js';

/**
 * Long, tall and solid, the houses of shared/town.js: what is behind one of them is out of sight. [x0, x1, z0, z1, height], and only what
 * is solid from the ground to that height: of the shops the rear, because one looks in at the front, of Boarded Row what is under the eaves.
 */
const HOUSES = [
  [-12, -9, -29, -21, 8.4], [-12, -9, -15, -10, 8.4], [-12, -9, 4, 14, 8.4], [-12, -9, 17, 42, 8.4], // the High Street, west and
  [9, 12, -29, -17, 8.4], [9, 12, -14, -10, 8.4], [9, 12, 4, 15, 8.4], [9, 12, 18, 33, 8.4], // east, between its alleys
  [-52, -44, 8, 42, 14], [-40, -12, 35, 42, 11], [18, 48, 6, 17, 5.7], [18, 48, 27, 42, 5.7],
  [-52, 52, -42, CANAL.z0, 0], [-52, 52, CANAL.z1, 42, 0], // the banks of the canal: one does not look through the ground at the water
];
const SAFE = 0.15; // the houses are taken a little smaller and the boxes a little larger than they are
const MORE = 0.25;
const SHADOW = 2.5; // what throws a shadow counts as large as that, so that the shadow does not go before the thing

/** Does the way from eye to (x, y, z) lead through this house? */
function behind(h, eye, x, y, z) {
  let t0 = 0;
  let t1 = 1;
  for (let k = 0; k < 3; k++) {
    const from = eye[k];
    const d = (k === 0 ? x : k === 1 ? y : z) - from;
    const a = k === 0 ? h[0] + SAFE : k === 1 ? -20 : h[2] + SAFE;
    const b = k === 0 ? h[1] - SAFE : k === 1 ? h[4] : h[3] - SAFE;
    if (Math.abs(d) < 1e-6) {
      if (from < a || from > b) return false;
      continue;
    }
    const p = (a - from) / d;
    const q = (b - from) / d;
    t0 = Math.max(t0, Math.min(p, q));
    t1 = Math.min(t1, Math.max(p, q));
    if (t0 >= t1) return false;
  }
  return true;
}
/** A house and the shadow it throws have no dents: when it hides the four upper corners of a box, it hides all of it, down to the ground. */
const hides = (h, eye, b) => behind(h, eye, b[0], b[3], b[4]) && behind(h, eye, b[1], b[3], b[5]) && behind(h, eye, b[0], b[3], b[5]) && behind(h, eye, b[1], b[3], b[4]);
const within = ([x0, x1, z0, z1, high], [x, y, z]) => y < high + 0.5 && x > x0 - 0.3 && x < x1 + 0.3 && z > z0 - 0.3 && z < z1 + 0.3;

const CELL = 4;
const CHUNK = 90; // triangles
const VAST = 90; // metres: the rest of London lies round the town like a ring
const SECTORS = 32;
const V = new THREE.Vector3();
const STILL = new THREE.Matrix4();
const none = () => [Infinity, -Infinity, Infinity, -Infinity, Infinity, -Infinity, 0];
const grow = (box, x0, x1, y0, y1, z0, z1) => {
  if (x0 < box[0]) box[0] = x0;
  if (x1 > box[1]) box[1] = x1;
  if (y0 < box[2]) box[2] = y0;
  if (y1 > box[3]) box[3] = y1;
  if (z0 < box[4]) box[4] = z0;
  if (z1 > box[5]) box[5] = z1;
};

/** The corners of a mesh where they really are. */
function placed(mesh) {
  const { position } = mesh.geometry.attributes;
  if (position.array.length === position.count * 3 && mesh.matrixWorld.equals(STILL)) return position.array;
  const at = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) V.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld).toArray(at, i * 3);
  return at;
}

/**
 * Cuts a mesh: { slices, total, ring, box }. A slice is { from, to, box, boxes, last }: its place in the index, the box round it, the boxes in it
 * [x0, x1, y0, y1, z0, z1, the house that hid it last], and which of them was seen last, because that one will do the next time as well.
 * Houses are cut across their longer side, the ring round the town like a cake. What is see-through keeps its order, or the picture on a
 * wall would suddenly lie over the net in front of it; it was drawn street by street, and that will do. ring: the last slice has the
 * first one as its neighbour, and the index is there twice, so that one can go on over the end.
 */
function cut(mesh) {
  const { geometry } = mesh;
  const index = geometry.index?.array;
  const total = index ? index.length : geometry.attributes.position.count;
  const at = placed(mesh);
  const all = new THREE.Box3().setFromArray(at);
  const [x, z, w, l] = [all.min.x, all.min.z, all.max.x - all.min.x, all.max.z - all.min.z];
  const more = mesh.castShadow ? SHADOW : MORE;
  const whole = !index || mesh.castShadow || Math.max(w, l) < CELL * 2;
  const ring = !whole && Math.min(w, l) > VAST;
  const inOrder = mesh.material.transparent;

  const count = total / 3;
  const slices = new Map();
  const belongs = new Array(count); // which slice each triangle is in
  const cells = new Map();
  let [lastKey, lastCell] = [-1, null]; // the next triangle is nearly always in the same place as the one before
  for (let t = 0; t < count; t++) {
    const a = (index ? index[t * 3] : t * 3) * 3;
    const b = (index ? index[t * 3 + 1] : t * 3 + 1) * 3;
    const c = (index ? index[t * 3 + 2] : t * 3 + 2) * 3;
    const x0 = Math.min(at[a], at[b], at[c]);
    const x1 = Math.max(at[a], at[b], at[c]);
    const y0 = Math.min(at[a + 1], at[b + 1], at[c + 1]) - more;
    const y1 = Math.max(at[a + 1], at[b + 1], at[c + 1]) + more;
    const z0 = Math.min(at[a + 2], at[b + 2], at[c + 2]);
    const z1 = Math.max(at[a + 2], at[b + 2], at[c + 2]);
    let k = 0;
    if (!whole) {
      const [mx, mz] = [(at[a] + at[b] + at[c]) / 3 - x, (at[a + 2] + at[b + 2] + at[c + 2]) / 3 - z];
      if (ring) k = Math.min(SECTORS - 1, Math.floor((Math.atan2(mz - l / 2, mx - w / 2) / (Math.PI * 2) + 0.5) * SECTORS));
      else k = Math.floor(inOrder ? t / CHUNK : (w > l ? mx : mz) / CELL);
    }
    let slice = slices.get(k);
    if (!slice) slices.set(k, slice = { k, n: 0, from: 0, to: 0, box: none(), boxes: [], last: 0 });
    slice.n++;
    belongs[t] = slice;
    grow(slice.box, x0 - more, x1 + more, y0, y1, z0 - more, z1 + more);
    for (let p = Math.floor(x0 / CELL); p * CELL <= x1; p++) {
      for (let q = Math.floor(z0 / CELL); q * CELL <= z1; q++) {
        const key = (k * 1024 + p + 512) * 1024 + q + 512;
        if (key !== lastKey) {
          lastKey = key;
          lastCell = cells.get(key);
          if (!lastCell) {
            cells.set(key, lastCell = none());
            slice.boxes.push(lastCell);
          }
        }
        grow(lastCell, Math.max(x0, p * CELL) - more, Math.min(x1, (p + 1) * CELL) + more, y0, y1, Math.max(z0, q * CELL) - more, Math.min(z1, (q + 1) * CELL) + more);
      }
    }
  }

  const list = [...slices.values()].sort((p, q) => p.k - q.k);
  const box = none();
  let n = 0;
  for (const s of list) {
    s.from = s.to = n; // `to` moves on while the triangles find their place
    n += s.n * 3;
    grow(box, ...s.box);
  }
  if (list.length > 1) {
    const order = new index.constructor(total * (ring ? 2 : 1));
    for (let t = 0; t < count; t++) {
      const s = belongs[t];
      order[s.to++] = index[t * 3];
      order[s.to++] = index[t * 3 + 1];
      order[s.to++] = index[t * 3 + 2];
    }
    if (ring) order.copyWithin(total, 0, total);
    geometry.setIndex(new THREE.BufferAttribute(order, 1));
  } else for (const s of list) s.to = total;
  return { slices: list, total, ring: ring && list.length > 1, box };
}

/** One place to look from: the edges of the picture as five planes a, b, c, d, the eye, and the houses that hide something from it. */
class Sight {
  constructor() {
    this.lens = new THREE.Matrix4();
    this.edges = new THREE.Frustum();
    this.planes = new Float64Array(20);
    this.eye = [0, 0, 0];
    this.houses = [];
  }

  from(camera) {
    const { planes } = this.edges.setFromProjectionMatrix(this.lens.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    // The four sides and the nearest plane, which is the last one: a wide box right behind one's back is outside none of the sides.
    [0, 1, 2, 3, 5].forEach((k, i) => { this.planes.set(planes[k].normal.toArray(), i * 4); this.planes[i * 4 + 3] = planes[k].constant; });
    this.eye = V.setFromMatrixPosition(camera.matrixWorld).toArray();
    // A camera without a point to look from, or one under the ground such as in a mirror: there only the edges count.
    this.houses = camera.isOrthographicCamera || this.eye[1] < 0 ? [] : HOUSES.filter((h) => !within(h, this.eye));
  }

  /** Is this box outside the picture? */
  misses(b) {
    const p = this.planes;
    for (let k = 0; k < 20; k += 4) {
      if (p[k] * b[p[k] > 0 ? 1 : 0] + p[k + 1] * b[p[k + 1] > 0 ? 3 : 2] + p[k + 2] * b[p[k + 2] > 0 ? 5 : 4] + p[k + 3] < 0) return true;
    }
    return false;
  }

  /** Does the house that hid this box last still hide it? */
  still(b) { return b[6] < this.houses.length && hides(this.houses[b[6]], this.eye, b); }

  /** Does any house hide it? */
  hidden(b) {
    if (this.still(b)) return true;
    const h = this.houses.findIndex((house, i) => i !== b[6] && hides(house, this.eye, b));
    if (h >= 0) b[6] = h;
    return h >= 0;
  }

  /** Can one of the boxes of this slice be seen? */
  sees(slice) {
    const { boxes, box } = slice;
    if (this.misses(box) || this.still(box)) return false;
    for (let n = 0; n < boxes.length; n++) {
      const i = (slice.last + n) % boxes.length;
      if (this.misses(boxes[i]) || this.hidden(boxes[i])) continue;
      slice.last = i;
      return true;
    }
    box[6] = boxes[0][6]; // next time one look at the whole slice may do
    return false;
  }

  /** The part of a mesh that has to be drawn: [from, how much], or null for nothing. */
  part({ slices, total, ring, box }) {
    const n = slices.length;
    if (!n || this.misses(box) || this.still(box)) return null;
    let a = 0;
    while (a < n && !this.sees(slices[a])) a++;
    if (a === n) {
      box[6] = slices[0].box[6];
      return null;
    }
    if (!ring) {
      let b = n - 1;
      while (b > a && !this.sees(slices[b])) b--;
      return [slices[a].from, slices[b].to - slices[a].from];
    }
    // Round the ring, from the first that can be seen: the longest stretch of hidden ones is what one leaves out.
    let [gap, start, best, after] = [0, a, 0, a];
    for (let k = 1; k <= n; k++) {
      const i = (a + k) % n;
      if (k < n && !this.sees(slices[i])) { gap++; continue; }
      if (gap > best) [best, start, after] = [gap, a + k - gap, i];
      gap = 0;
    }
    if (!best) return [0, total];
    let left = 0;
    for (let k = 0; k < best; k++) { const s = slices[(start + k) % n]; left += s.to - s.from; }
    return [slices[after].from, total - left];
  }
}

const lookers = new WeakMap();
/** Call once, after the pieces are there; whatever joins the town later is looked after as well. */
export function hide(town) {
  const looker = new THREE.LOD();
  const sight = new Sight();
  const known = new WeakMap(); // geometry -> { slices, total, ring, mesh }, or null for what is always drawn
  // Never what moves by itself: birds, steam, what a shader pushes about, unless it says that it keeps still.
  const lively = (m) => m.isInstancedMesh || (m.material.isShaderMaterial && !m.userData.still) || m.geometry.attributes.position.usage === THREE.DynamicDrawUsage || m.geometry.drawRange.count !== Infinity;
  const know = (o) => {
    const g = o.geometry;
    if (!known.has(g)) known.set(g, lively(o) ? null : { ...cut(o), mesh: o });
    return known.get(g);
  };
  const judge = (o) => {
    if (!o.visible && !o.parent.isLOD) return; // the levels of an LOD object change after this
    if (o.isMesh) {
      const g = o.geometry;
      const own = know(o);
      if (own && !own.mesh.parent) own.mesh = o; // a wall that has been painted anew: another mesh of the same shape
      // Somebody wants all of it: the train is always there, Stage.warm loads everything, and two meshes may share one shape.
      const all = !own || !o.frustumCulled || looker.all || own.mesh !== o;
      const part = all ? [0, own?.total] : sight.part(own);
      o.layers.mask = part ? 1 : 0;
      if (own && part) g.setDrawRange(part[0], part[1]);
    }
    for (const child of o.children) judge(child);
  };
  let begun = false;
  looker.update = (camera) => {
    // Everything is cut before the first picture, seen or not: later it would be felt.
    if (!begun) town.above.traverse((o) => o.isMesh && know(o));
    begun = true;
    sight.from(camera);
    judge(town.above);
  };
  town.above.add(looker);
  town.above.children.unshift(town.above.children.pop());
  lookers.set(town, looker);
}
/** Everything is drawn, seen or not, until all = false: to compare, and for cameras that this knows nothing of. */
export const showAll = (town, all = true) => { if (lookers.has(town)) lookers.get(town).all = all; };
