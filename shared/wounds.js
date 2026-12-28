// What a blow leaves on whoever it hits, as data: where a wound runs, how it opens behind the edge, how blood wells up in it, soaks into the
// cloth and runs down, and how much of a blade is wet. The page paints it (client/render/blood/paint.js), Roblox from the same list.
//
// Every place is seen from the part of the body that was hit, on the cloth as it is drawn (SKIN), so it goes wherever that part goes. A cut is
// not made up: it is the way that the drawn blade really took over the cloth, point by point, picture by picture.
// Pure arithmetic, no chance: the same blows leave the same marks everywhere.
import { PART, PARTS, clamp, smooth } from './constants.js';
import { WOUND } from './injury.js';
import { CUT, SAW, STAB, STOP, fighterOf, personOf } from './landing.js';
import { cross, dot, mad, norm, qConj, qMul, qRot, qRotInv, set, setQ } from './math3.js';
import { onPart, partQ } from './rig.js';
import { LONG, SKIN, UP } from './touch.js';
import { WEAPON_LIST } from './weapons.js';

const { HEAD, PELVIS, ARM_R } = PART;

/** What a mark is: an opening along a line, one round a point, a bruise (on bare skin only), what is left where a limb was. */
export const LINE = 0;
export const HOLE = 1;
export const BRUISE = 2;
export const STUMP = 4;

const POINTS = 7; // of one line at the most
const MOST = 12; // marks on one person: the oldest makes room
/** The neck belongs to the head, but it is much thinner. */
const NECK = [-0.21, -0.11, 0.085, 0.085];
const skinOf = (m) => (m.neck ? NECK : SKIN[m.part]);
export const SOAKS = 14; // seconds that a wound goes on soaking

/** Half as wide as each blade tears cloth, and how ragged the edges are, 0 = as if with scissors, 1 = torn. */
const EDGES = { knife: [0.0055, 0.08], sword: [0.0065, 0.05], machete: [0.0085, 0.35], axe: [0.0115, 0.35], trimmer: [0.012, 1], pike: [0.0105, 0.7], umbrella: [0.006, 0.6] };
/** Half the length of the slit that a point leaves: as wide as the blade is where it goes in. */
const SLIT = { knife: 0.016, sword: 0.017, machete: 0.026, pike: 0.012, umbrella: 0.004 };
/** Half as long as the edge of what only chops. */
const CHOP = { axe: 0.062, machete: 0.075 };
/** Holes of guns, radius: one pellet out of eight leaves less than a bullet. */
const SHOT = { pistol: 0.0055, smg: 0.0048, shotgun: 0.0065, musket: 0.006 };

const newMark = () => ({
  no: 0, part: 0, neck: false, kind: 0, by: -1, w: 0,
  /** Places on the cloth and the way out of the body there, seen from the part; a line has up to seven of them, from one end to the other. */
  n: 0, at: new Float64Array(POINTS * 3), out: new Float64Array(POINTS * 3), step: 0.014,
  first: 0, born: 0, // so many places have been put in front since the first one, and so often every second one was left out
  /** A slit of one point: which way it runs, and half its length. */
  along: [0, 1, 0], half: 0,
  wide: 0, // half as wide as it gapes at its widest, in metres
  deep: 0, // metres of the blade that were in it: so much of it is wet when it comes out
  rough: 0, // 0 clean, 1 torn
  strong: 0, // how much it bleeds: 0.2 a scratch, 1 a deep one, 1.6 an open artery
  age: 0, // seconds since the first touch
  bled: 0, // seconds that it has bled: hardly at all as long as the blade is still in it
  held: false, going: false, // the blade is still in it; the line is still getting longer
  bolt: false, // a bolt of a crossbow sticks in it, its nock towards `along`
  down: [0, -1, 0], // which way is down, seen from the part
  from: { t: -1, o: [0, 0, 0], z: [0, 0, 0] }, // where the blade was a picture ago, while it goes on
  hit: [0, 0, 0], // where the rules say that it went in
});
export const newMarks = () => ({
  list: [], no: 0,
  life: 0, // counts up when they are whole and clean again
  /** The blade in their hands: which one was used, from how far along it (metres from the hand) it is wet up to its tip, how much, and whether only the edge is. */
  wet: { w: 0, from: 0, much: 0, edge: false },
});

const P = [0, 0, 0];
const D = [0, 0, 0];
const O = [0, 0, 0];
const Z = [0, 0, 0];
const X = [0, 0, 0];
const N = [0, 0, 0];
const Q = [0, 0, 0, 1];
const R = [0, 0, 0, 1];
const WAY = { t0: 0, t1: 0 };
const SIDE = [1, 0, 0];
const SLANT = [0, 0, 0.38, 0.92];

/** Out of the cloth at p, seen from the part. */
function outAt(skin, p, to) {
  set(to, p[0] / (skin[2] * skin[2]), 0, p[2] / (skin[3] * skin[3]));
  // Over the ends of a part the cloth goes round: the top of a head, a shoulder, the end of a stump.
  const over = p[1] > skin[1] ? p[1] - skin[1] : p[1] < skin[0] ? p[1] - skin[0] : 0;
  norm(to, to, LONG);
  to[1] = clamp(over / (skin[2] * 0.8), -1, 1);
  return norm(to, to, LONG);
}
/** Puts p on the cloth, straight out from the middle of the part. */
function onCloth(skin, p) {
  const x = p[0] / skin[2];
  const z = p[2] / skin[3];
  const l = Math.sqrt(x * x + z * z);
  if (l < 0.05) p[2] = skin[3];
  else {
    p[0] /= l;
    p[2] /= l;
  }
  p[1] = clamp(p[1], skin[0] - 0.06, skin[1] + 0.06);
  return p;
}
/** Where the line o + t z goes into the cloth and out of it again. Returns false if it goes past. */
function through(skin, o, z) {
  const zx = z[0] / skin[2];
  const zz = z[2] / skin[3];
  const ox = o[0] / skin[2];
  const oz = o[2] / skin[3];
  const a = zx * zx + zz * zz;
  const b = zx * ox + zz * oz;
  const in2 = b * b - a * (ox * ox + oz * oz - 1);
  if (a < 0.5 || in2 <= 0) return false;
  const r = Math.sqrt(in2);
  WAY.t0 = (-b - r) / a;
  WAY.t1 = (-b + r) / a;
  return true;
}

function begin(marks, part, neck, kind, by, w, strong) {
  let m = null;
  if (marks.list.length < MOST) {
    m = newMark();
    marks.list.push(m);
  } else {
    // What bleeds least and has done so for longest goes.
    m = marks.list[0];
    for (const o of marks.list) if (o.kind !== STUMP && (m.kind === STUMP || o.strong - o.age * 0.02 < m.strong - m.age * 0.02)) m = o;
  }
  marks.no++;
  m.no = marks.no;
  m.part = part;
  m.neck = !!neck;
  m.kind = kind;
  m.by = by;
  m.w = w;
  m.n = 0;
  m.first = 0;
  m.born = 0;
  m.step = part <= PELVIS ? 0.03 : 0.014;
  m.half = 0;
  m.wide = 0.004;
  m.deep = 0;
  m.rough = 0;
  m.strong = strong;
  m.age = 0;
  m.bled = 0;
  m.held = false;
  m.going = false;
  m.bolt = false;
  set(m.along, 0, 1, 0);
  set(m.down, 0, -1, 0);
  m.from.t = -1;
  return m;
}
function put(m, k, p) {
  outAt(skinOf(m), p, N);
  for (let c = 0; c < 3; c++) {
    m.at[k * 3 + c] = p[c];
    m.out[k * 3 + c] = N[c];
  }
}
/** The line goes on to p, at the end that is nearer; front: at which end while it is only a point. Points stand at least `step` apart. */
function extend(m, p, front) {
  if (m.n === 0) {
    put(m, 0, p);
    m.n = 1;
    return;
  }
  const a = farOff(m, 0, p);
  const b = farOff(m, m.n - 1, p);
  const start = m.n === 1 ? front : a < b;
  const far = Math.min(a, b);
  if (far < m.step || far > 0.24) return; // hardly further, or round the other side of the body
  if (m.n > 1) {
    // It only goes on, never back.
    const k = start ? 0 : (m.n - 1) * 3;
    const j = start ? 3 : k - 3;
    if ((p[0] - m.at[k]) * (m.at[k] - m.at[j]) + (p[1] - m.at[k + 1]) * (m.at[k + 1] - m.at[j + 1]) + (p[2] - m.at[k + 2]) * (m.at[k + 2] - m.at[j + 2]) < 0) return;
  }
  if (m.n === POINTS) {
    // No more room: every second place is enough.
    for (let k = 1; k < 4; k++) for (let c = 0; c < 3; c++) {
      m.at[k * 3 + c] = m.at[k * 6 + c];
      m.out[k * 3 + c] = m.out[k * 6 + c];
    }
    m.n = 4;
    m.step *= 2;
    m.born++;
  }
  if (start) {
    for (let i = m.n * 3 - 1; i >= 0; i--) {
      m.at[i + 3] = m.at[i];
      m.out[i + 3] = m.out[i];
    }
    m.first++;
    put(m, 0, p);
  } else put(m, m.n, p);
  m.n++;
}
function farOff(m, k, p) {
  const x = p[0] - m.at[k * 3];
  const y = p[1] - m.at[k * 3 + 1];
  const z = p[2] - m.at[k * 3 + 2];
  return Math.sqrt(x * x + y * y + z * z);
}

/** World to part i of f, a place or a direction. */
function toPart(f, i, v, out) {
  partQ(f.rot, i, R);
  return qRotInv(R, set(X, v[0] - f.pos[i * 3], v[1] - f.pos[i * 3 + 1], v[2] - f.pos[i * 3 + 2]), out);
}
function turnToPart(f, i, v, out) {
  partQ(f.rot, i, R);
  return qRotInv(R, set(X, v[0], v[1], v[2]), out);
}
/** How freely a blow of so much damage bleeds. */
const bleeds = (e) => clamp(0.3 + e.dmg / 14, 0.3, 1.2) * (e.h ? 1.15 : 1);

/** A line of 2 `half` across part m.part through p along `way`, laid on the cloth. */
function across(m, p, way, half) {
  const steps = half > 0.03 ? 4 : 2;
  const skin = skinOf(m);
  onCloth(skin, p);
  outAt(skin, p, N);
  mad(way, N, -dot(way, N), D); // along the cloth, not into it
  norm(D, D, UP);
  m.n = 0;
  m.first = steps / 2;
  for (let k = 0; k <= steps; k++) {
    mad(p, D, half * ((2 * k) / steps - 1), O);
    onCloth(skin, O);
    put(m, k, O);
  }
  m.n = steps + 1;
}

/** Marks that only the event tells of: shots, blunt blows, and whatever nobody was near enough to be seen doing. */
function plain(marks, g, f, e) {
  const { kind, part } = e;
  const w = WEAPON_LIST[e.w];
  toPart(g, part, e.p, P);
  turnToPart(g, part, e.d, D);
  const far = Math.sqrt(P[0] * P[0] + P[2] * P[2]);
  const blunt = kind === 'blunt' || kind === 'punch' || kind === 'kick' || kind === 'butt' || kind === 'fall';
  if (far < 0.045 || blunt) {
    // The simulation says how deep inside, not where on the cloth: on the side that it came from.
    if (f && !blunt && (kind === 'cut' || kind === 'saw')) {
      toPart(g, part, [f.pos[3], f.pos[4], f.pos[5]], X);
      set(P, X[0], P[1], X[2]);
    } else if (Math.abs(D[0]) + Math.abs(D[2]) > 0.2) set(P, P[0] * 0.3 - D[0], P[1], P[2] * 0.3 - D[2]);
  }
  onCloth(e.neck ? NECK : SKIN[part], P);
  if (blunt) {
    // Bare skin over a bone bursts, and everything else gets blue. Sleeves hide it.
    const burst = part === HEAD && !e.neck && (kind === 'blunt' || e.h) && e.dmg >= 5;
    const m = begin(marks, part, e.neck, burst ? LINE : BRUISE, e.by, e.w, burst ? 0.42 : 0.25);
    m.wide = burst ? 0.0045 : 0.04 + 0.002 * Math.min(20, e.dmg);
    m.rough = burst ? 0.8 : 0;
    if (burst) {
      qRot(SLANT, UP, Z);
      across(m, [P[0], P[1], P[2]], Z, 0.017);
    } else {
      put(m, 0, P);
      m.n = 1;
    }
    return m;
  }
  if (kind === 'shot') {
    // One little hole bleeds little, but where a whole load went in everything flows together.
    let more = 0;
    for (const o of marks.list) if (o.kind === HOLE && o.by === e.by && o.w === e.w && o.age < 0.1) more++;
    const m = begin(marks, part, e.neck, HOLE, e.by, e.w, w && w.key === 'shotgun' ? Math.min(1.3, 0.5 + e.dmg / 30 + more * 0.16) : bleeds(e));
    put(m, 0, P);
    m.n = 1;
    m.wide = (w && SHOT[w.key]) || 0.005;
    m.rough = w && w.key === 'shotgun' ? 0.8 : 0.45;
    if (w && w.key === 'musket') {
      // It stops it from bleeding as well, as long as it is in there.
      m.bolt = true;
      m.strong *= 0.55;
      set(m.along, -D[0], -D[1], -D[2]);
    }
    return m;
  }
  const m = begin(marks, part, e.neck, kind === 'stab' ? HOLE : LINE, e.by, e.w, bleeds(e));
  const edge = (w && EDGES[w.key]) || EDGES.knife;
  m.wide = edge[0];
  m.rough = edge[1];
  if (kind === 'stab') {
    put(m, 0, P);
    m.n = 1;
    m.half = (w && SLIT[w.key]) || 0.012;
    set(m.along, 0.25, 0.97, 0);
  } else across(m, [P[0], P[1], P[2]], [D[0], D[1], D[2]], 0.03 + 0.03 * Math.min(1, e.dmg / 12));
  return m;
}

/** The blade of f, seen from part i of g: O a point at the hand, Z along it, Q its turn. */
function bladeIn(f, g, i) {
  toPart(g, i, f.wp, O);
  partQ(g.rot, i, R);
  qMul(qConj(R, R), f.wq, Q);
  qRot(Q, LONG, Z);
}

/** The line goes on to where the blade at P along D is t from the hand, unless that is past the end of the part. */
function reach(m, t, front) {
  const skin = skinOf(m);
  const y = P[1] + D[1] * t;
  if (y > skin[0] - 0.03 && y < skin[1] + (m.part <= PELVIS ? 0.06 : 0.02)) extend(m, onCloth(skin, mad(P, D, t, X)), front);
}

/** The edge that is drawn through somebody leaves its way behind it. */
function follow(p, f, g, v, dt) {
  const w = WEAPON_LIST[f.w];
  const edge = EDGES[w.key] || EDGES.knife;
  const lo = Math.max(0, w.edge[0]);
  for (const s of p.slits) {
    if (s.part < 0 || s.thin) continue;
    const i = s.part;
    let m = null;
    for (const o of v.marks.list) if (o.going && o.by === f.id && o.part === i) m = o;
    if (!m) continue;
    // Once it is drawn out nothing more is cut.
    if (p.t > p.stand + 0.07 || g.off & (1 << i)) {
      if (m.n === 0) {
        // As it was drawn the edge has not come this far: then the cut is where the rules have it.
        bladeIn(f, g, i);
        across(m, [m.hit[0], m.hit[1], m.hit[2]], [Z[0], Z[1], Z[2]], Math.min(CHOP[w.key] ?? 0.05, skinOf(m)[2] * 1.1));
        m.wide = edge[0] * clamp(0.75 + m.strong * 0.5, 0.8, 1.4);
      }
      m.going = false;
      m.held = false;
      continue;
    }
    bladeIn(f, g, i);
    const { from } = m;
    if (from.t < 0) {
      set(from.o, O[0], O[1], O[2]);
      set(from.z, Z[0], Z[1], Z[2]);
    }
    // From one picture to the next it goes far: a few places in between.
    const steps = from.t < 0 ? 1 : 4;
    from.t = 0;
    for (let n = 1; n <= steps; n++) {
      const k = n / steps;
      for (let c = 0; c < 3; c++) {
        P[c] = from.o[c] + (O[c] - from.o[c]) * k;
        D[c] = from.z[c] + (Z[c] - from.z[c]) * k;
      }
      norm(D, D, LONG);
      if (!through(skinOf(m), P, D) || WAY.t0 > w.tip || WAY.t1 < lo) continue;
      const come = Math.max(WAY.t0, lo);
      const go = Math.min(WAY.t1, w.tip);
      if (m.n === 0) reach(m, (come + go) / 2, false);
      reach(m, come, true);
      if (WAY.t1 < w.tip) reach(m, go, false);
      wetten(p.marks, f.w, come, 1, true);
    }
    set(from.o, O[0], O[1], O[2]);
    set(from.z, Z[0], Z[1], Z[2]);
    m.wide = edge[0] * clamp(0.75 + m.strong * 0.5, 0.8, 1.4);
    m.held = dt > 0;
  }
}

function wetten(marks, w, from, much, edge) {
  const { wet } = marks;
  if (wet.w !== w) {
    wet.w = w;
    wet.from = from;
    wet.much = much;
    wet.edge = edge;
    return;
  }
  wet.from = Math.min(wet.from, from);
  wet.much = Math.max(wet.much, much);
  if (!edge) wet.edge = false;
}

/** What a blow of p has done to v at the moment it lands. Returns the mark, or null if only the event knows. */
function landed(p, f, g, v, e) {
  const w = WEAPON_LIST[e.w];
  const { kind, part } = e;
  const { marks } = v;
  if (p.foe !== g.id || e.w !== f.w || !w) return null;
  const edge = EDGES[w.key] || EDGES.knife;
  if (kind === 'stab' && p.mode === STAB) {
    if (p.part !== part) return newest(marks, p.part, f.id); // the same thrust, further on
    const m = begin(marks, part, e.neck, HOLE, f.id, f.w, bleeds(e));
    // `rel` is where the hand is when the point touches the skin.
    qRot(p.rel.q, LONG, Z);
    onCloth(skinOf(m), mad(p.rel.p, Z, p.hi, P));
    put(m, 0, P);
    m.n = 1;
    qRot(p.rel.q, UP, m.along); // a blade is as wide as it is high in the hand
    m.half = SLIT[w.key] ?? 0.012;
    m.wide = edge[0];
    m.rough = edge[1];
    m.held = true;
    m.deep = p.deep;
    return m;
  }
  if (kind === 'cut' && p.mode === CUT) {
    let slit = null;
    for (const s of p.slits) if (s.part === part) slit = s;
    if (!slit) return null;
    const m = begin(marks, part, e.neck, LINE, f.id, f.w, bleeds(e));
    m.held = true;
    m.wide = edge[0];
    m.rough = edge[1];
    if (!slit.thin) {
      m.going = true;
      // On the side that it came from.
      toPart(g, part, e.p, P);
      turnToPart(g, part, e.d, D);
      set(m.hit, P[0] * 0.5 - D[0] * 0.15, P[1], P[2] * 0.5 - D[2] * 0.15);
      return m;
    }
    // Across a limb: from where the edge touches it as far round as it goes deep.
    bladeIn(f, g, part);
    const skin = skinOf(m);
    const r = (skin[2] + skin[3]) / 2;
    if (through(skin, O, Z)) mad(O, Z, (Math.max(0, WAY.t0) + Math.min(w.tip, WAY.t1)) / 2, P);
    else toPart(g, part, e.p, P);
    // It came from there.
    turnToPart(g, part, e.d, D);
    set(P, P[0] * 0.5 - D[0] * r, clamp(P[1], skin[0], skin[1]), P[2] * 0.5 - D[2] * r);
    if (Math.abs(D[0]) + Math.abs(D[2]) < 0.25) {
      toPart(g, part, f.wp, X);
      P[0] += X[0];
      P[2] += X[2];
    }
    const round = Math.acos(clamp(1 - slit.deep / r, -0.2, 1));
    const slant = Math.sqrt(Math.max(0.12, 1 - Z[1] * Z[1]));
    across(m, [P[0], P[1], P[2]], [Z[0], Z[1], Z[2]], Math.min((r * Math.tan(Math.min(round, 1.1))) / slant, r * 2));
    wetten(p.marks, f.w, clamp(WAY.t0, w.edge[0], w.tip - 0.05), 1, true);
    return m;
  }
  if (kind === 'cut' && p.mode === STOP) {
    // It stops in the bone: the edge leaves itself behind.
    const m = begin(marks, part, e.neck, LINE, f.id, f.w, bleeds(e) * 1.1);
    partQ(g.rot, part, R);
    qRotInv(R, p.n, N);
    qMul(qConj(R, R), p.touch.q, Q);
    qRot(Q, LONG, Z);
    toPart(g, part, e.p, P);
    set(P, P[0] * 0.2 + N[0] * 0.2, P[1], P[2] * 0.2 + N[2] * 0.2);
    across(m, [P[0], P[1], P[2]], [Z[0], Z[1], Z[2]], Math.min(CHOP[w.key] ?? 0.05, skinOf(m)[2] * 1.1));
    m.wide = edge[0] * 1.15;
    m.rough = edge[1];
    m.held = true;
    m.deep = w.tip - w.edge[0];
    return m;
  }
  if (kind === 'saw' && p.mode === SAW) {
    let m = newest(marks, part, f.id);
    if (m && m.kind === LINE && m.w === f.w && m.age < 3) {
      m.wide = Math.min(0.02, m.wide + 0.0016);
      m.strong = Math.min(1.3, m.strong + 0.1);
      m.held = true;
      return m;
    }
    m = begin(marks, part, e.neck, LINE, f.id, f.w, bleeds(e));
    bladeIn(f, g, part);
    // The disc stands upright in the hands: across the limb where its rim touches.
    toPart(g, part, e.p, P);
    if (Math.sqrt(P[0] * P[0] + P[2] * P[2]) < 0.04) set(P, O[0], P[1], O[2]);
    onCloth(skinOf(m), P);
    outAt(skinOf(m), P, N);
    qRot(Q, SIDE, X);
    cross(X, N, D);
    across(m, [P[0], P[1], P[2]], [D[0], D[1], D[2]], part >= ARM_R ? 0.045 : 0.06);
    m.wide = 0.006;
    m.rough = 1;
    m.held = true;
    wetten(p.marks, f.w, w.edge[0], 0.7, true);
    return m;
  }
  return null;
}
function newest(marks, part, by) {
  let best = null;
  for (const m of marks.list) if (m.part === part && m.by === by && m.kind !== BRUISE && (!best || m.no > best.no)) best = m;
  return best;
}

const BROKEN = [WOUND.BONE_ARM_R, WOUND.BONE_ARM_L, WOUND.BONE_LEG_R, WOUND.BONE_LEG_L];
/** What opens inside bleeds out of the wound that is there. */
const MORE = [[WOUND.THROAT, 1.6], [WOUND.GUT, 1.35], [WOUND.LUNG, 1.15]];

/** Whole and clean again. */
function wash(marks) {
  marks.list = [];
  marks.life++;
  marks.wet.w = 0;
  marks.wet.much = 0;
}

/**
 * Called once a picture, after everybody has been put where they are drawn: takes what has landed, follows the blades, lets time pass.
 * state: that of contact.js, news: the events of this picture.
 */
export function leave(state, fighters, news, dt) {
  for (const e of news) {
    if (e.k !== 'hit' && e.k !== 'sever' && e.k !== 'injury' && e.k !== 'spawn' && e.k !== 'aid') continue;
    const v = personOf(state, e.f);
    const g = fighterOf(fighters, e.f);
    if (!v || !g) continue;
    const { marks } = v;
    if (e.k === 'aid') for (const m of marks.list) m.bolt = false; // the first thing that they do is to pull it out
    else if (e.k === 'spawn') wash(marks);
    else if (e.k === 'hit') {
      if (e.kind === 'hand' || e.kind === 'sign') continue;
      const p = e.by >= 0 ? personOf(state, e.by) : null;
      const f = e.by >= 0 ? fighterOf(fighters, e.by) : null;
      let m = null;
      if (p && f && (e.kind === 'cut' || e.kind === 'stab' || e.kind === 'saw')) m = landed(p, f, g, v, e);
      if (!m) plain(marks, g, f, e);
    } else if (e.k === 'sever') {
      const m = begin(marks, e.part, false, STUMP, e.by, e.w, 1.5);
      const to = PARTS[e.part].toJoint;
      put(m, 0, set(P, to[0], to[1], to[2]));
      m.n = 1;
      m.wide = 0.1;
      m.rough = 0.3;
    } else {
      if (BROKEN.includes(e.j) && !e.s && v.struck.heavy && v.struck.part >= ARM_R) {
        // Struck as hard as that, the end of the bone comes through on the far side.
        const { d, part } = v.struck;
        const m = begin(marks, part, false, LINE, -1, 0, 0.7);
        across(m, [d[0] * 0.1, 0, d[2] * 0.1], UP, 0.013);
        m.wide = 0.006;
        m.rough = 1;
        continue;
      }
      let last = null;
      for (const m of marks.list) if (m.kind !== BRUISE && m.kind !== STUMP && m.age < 0.4 && (!last || m.no > last.no)) last = m;
      if (!last) continue;
      let much = e.j === 0 ? 1.6 : 0;
      for (const [bit, k] of MORE) if (bit === e.j) much = k;
      last.strong = Math.max(last.strong, much);
    }
  }
  for (const f of fighters) {
    const p = personOf(state, f.id);
    if (p.mode === CUT && f.w > 0) {
      const g = fighterOf(fighters, p.foe);
      const v = personOf(state, p.foe);
      if (g && v) follow(p, f, g, v, dt);
    }
    if (p.marks.wet.w !== f.w && p.marks.wet.w !== 0) {
      p.marks.wet.w = 0; // put away or gone: whatever comes to hand next is clean
      p.marks.wet.much = 0;
    }
    if (f.protect && p.marks.list.length > 0) wash(p.marks);
  }
  for (const f of fighters) {
    const { list } = personOf(state, f.id).marks;
    for (const m of list) {
      m.age += dt;
      if (m.held || m.going) {
        // Is it still in there?
        const by = personOf(state, m.by);
        if (!by || by.foe !== f.id || by.mode === 0 || (by.mode === STAB && by.freed) || (by.mode === STOP && by.t > by.stand + 0.03) || by.t > 0.45 || (by.mode === SAW && by.t > 0.2)) {
          m.held = false;
          m.going = false;
          // What comes out of them is wet as far as it was in.
          if (by && m.deep > 0 && WEAPON_LIST[m.w]) wetten(by.marks, m.w, WEAPON_LIST[m.w].tip - m.deep, 1, m.kind === LINE);
        }
      }
      m.bled += m.held ? dt * 0.25 : dt;
      if (m.bled > SOAKS) continue;
      partQ(f.rot, m.part, R);
      qRotInv(R, set(X, 0, -1, 0), m.down);
    }
  }
}

export const newLook = () => ({ open: 0, span: 1, red: 0, soak: 0, run: 0, wet: 1, done: false });
/**
 * What a mark looks like by now: open: 0 to 1, how far it gapes, span: 0 to 1, how much of a line has opened, from its middle outwards, red: 0 to 1, pale at first, then full of blood, soak: metres round it
 * that the cloth has drawn, run: metres that it has come down, wet: 0 to 1, done: it will not change any more.
 */
export function lookOf(m, out) {
  const t = m.bled;
  const s = m.strong;
  if (m.kind === BRUISE) {
    out.span = 1;
    // Red at once, so that both of them see it in the same fight; blue after a while.
    out.open = smooth(m.age / 0.35) * 0.65 + smooth(m.age / 4.5) * 0.35;
    out.red = 0;
    out.soak = 0;
    out.run = 0;
    out.wet = 0;
    out.done = m.age > 6.5;
    return out;
  }
  out.open = m.held ? 0.55 : 0.55 + 0.45 * smooth(m.age / 0.12);
  out.span = m.kind === LINE ? 0.3 + 0.7 * smooth(m.age / 0.055) : 1;
  // Cut skin is white for a moment. Then it fills.
  out.red = m.kind === STUMP ? 1 : smooth((m.age - 0.05) / (0.3 - 0.12 * Math.min(1, s)));
  // What cloth does: quick at first, then slower and slower.
  const drawn = Math.sqrt(Math.min(1, t / SOAKS));
  out.soak = out.red * (0.007 + 0.085 * Math.min(1.5, s) * drawn);
  out.run = (0.03 + 0.24 * Math.min(1.5, s)) * (1 - Math.exp(-Math.max(0, t - 0.18) / 3.2)) * (s < 0.3 ? 0.4 : 1);
  out.wet = 1 - 0.75 * smooth((t - 6) / 40);
  out.done = t > SOAKS;
  return out;
}

const SEEN = [0, 0, 0];
/** Where point k of mark m is in the world, or (n true) which way is out there. */
export function worldOf(f, m, k, out, n) {
  const a = n ? m.out : m.at;
  set(SEEN, a[k * 3], a[k * 3 + 1], a[k * 3 + 2]);
  if (!n) return onPart(f.pos, f.rot, m.part, SEEN, out);
  partQ(f.rot, m.part, R);
  return qRot(R, SEEN, out);
}
export const turnsWith = (f, m, v, out) => {
  partQ(f.rot, m.part, R);
  return qRot(setQ(Q, R[0], R[1], R[2], R[3]), v, out);
};
