import test from 'node:test';
import assert from 'node:assert/strict';
import { INSIDES, insideAt, insideDistance, insideId, insideName } from '../shared/anatomy.js';
import { Harm, WORST, injured } from '../client/ui/anatomy-words.js';
import { PARTS } from '../shared/constants.js';
import { readFileSync } from 'node:fs';
import { INJURIES, REGION, REGION_OF } from '../shared/injury.js';

/** A point of the bind pose in the axes of a part. */
const local = (part, p) => p.map((v, i) => v - PARTS[part].pos[i]);
const hit = (wound, region, part, p) => INSIDES[insideAt(wound, region, part, ...local(part, p))];

test('a whole person: both sides alike, everything inside the body, no two things with the same name', () => {
  assert.ok(INSIDES.length > 70 && INSIDES.length < 255, `${INSIDES.length} things`);
  const names = new Set(INSIDES.map((o) => insideName(o.id)));
  assert.equal(names.size, INSIDES.length);
  for (const o of INSIDES) {
    assert.equal(o.region, REGION_OF[o.part], o.key);
    const p = PARTS[o.part];
    // Limbs reach to the joints at both ends, the head down the neck, and the liver up under the ribs.
    const room = { 0: 0.12, 2: 0.17 }[o.part] ?? 0.1;
    for (const end of [o.a, o.b]) {
      const [x, y, z] = local(o.part, end);
      assert.ok(Math.abs(y) <= p.hl + p.r + room && Math.hypot(x, z) <= p.r + 0.04, `${insideName(o.id)} sticks out of ${p.key}`);
    }
    if (o.side === 0) continue;
    const twin = INSIDES[insideId(o.key, -o.side)];
    assert.deepEqual(twin.a, [-o.a[0], o.a[1], o.a[2]]);
    assert.equal(Math.sign(o.a[0]), -o.side, 'the right side is at -x');
  }
});

test('every injury of the rules has something to ruin, on its own side of the body', () => {
  for (const j of INJURIES) {
    const own = INSIDES.filter((o) => o.wound === j.bit);
    assert.ok(own.length > 0, j.name);
    for (const o of own) assert.equal(o.region, j.region, `${insideName(o.id)} for ${j.name}`);
  }
  for (const r of [REGION.ARM_R, REGION.ARM_L, REGION.LEG_R, REGION.LEG_L]) assert.ok(INSIDES.some((o) => o.wound === 0 && o.region === r), 'an artery in every limb');
});

test('the blow decides which bone it was', () => {
  const [armR, armL, legR, chest, gut] = [16, 32, 64, 256, 1024];
  assert.equal(insideName(hit(armR, REGION.ARM_R, 3, [-0.235, 1.3, 0.06]).id), 'Right humerus');
  assert.equal(insideName(hit(armR, REGION.ARM_R, 4, [-0.29, 1.0, 0]).id), 'Right radius');
  assert.equal(insideName(hit(armL, REGION.ARM_L, 6, [0.18, 1.0, 0]).id), 'Left ulna');
  assert.equal(insideName(hit(legR, REGION.LEG_R, 7, [-0.1, 0.7, 0.08]).id), 'Right femur');
  assert.equal(insideName(hit(legR, REGION.LEG_R, 8, [-0.1, 0.5, 0.08]).id), 'Right patella');
  assert.equal(insideName(hit(legR, REGION.LEG_R, 8, [-0.1, 0.2, 0.07]).id, true), 'Right shin bone');
  assert.equal(insideName(hit(chest, REGION.CHEST, 1, [0.12, 1.23, 0.12]).id), 'Left lower ribs');
  assert.equal(insideName(hit(gut, REGION.BELLY, 2, [-0.1, 1.17, 0.14]).id), 'Liver');
  assert.equal(insideName(hit(gut, REGION.BELLY, 2, [-0.08, 1.1, -0.14]).id), 'Right kidney');
  assert.equal(insideName(hit(0, REGION.LEG_R, 7, [-0.06, 0.8, 0.08]).id), 'Right femoral artery');
});

test('distances are measured to the surface, and unknown things have no name', () => {
  const heart = INSIDES[insideId('heart')];
  assert.ok(insideDistance(heart, 0.04, 1.33, 0.06) < 0);
  const eye = INSIDES[insideId('eye', 1)];
  assert.ok(Math.abs(insideDistance(eye, eye.a[0], eye.a[1] + eye.r + 0.1, eye.a[2]) - 0.1) < 1e-9);
  assert.equal(insideId('tail'), -1);
  assert.equal(insideName(-1), '');
  assert.equal(insideAt(4096, 0, 0, 0, 0, 0), -1);
});

/** Every mesh of the model: { extras, points } with points in the bind pose. */
function model() {
  const file = readFileSync(new URL('../client/assets/anatomy.glb', import.meta.url));
  const long = file.readUInt32LE(12);
  const json = JSON.parse(file.subarray(20, 20 + long).toString());
  const meshes = json.nodes.map((n) => {
    const { attributes, indices } = json.meshes[n.mesh].primitives[0];
    const a = json.accessors[attributes.POSITION];
    const from = 28 + long + json.bufferViews[a.bufferView].byteOffset;
    const points = Array.from({ length: a.count }, (_, i) => [0, 1, 2].map((k) => file.readFloatLE(from + i * 12 + k * 4) + n.translation[k]));
    const b = json.accessors[indices];
    const at = 28 + long + json.bufferViews[b.bufferView].byteOffset;
    // Long thin triangles have corners only at their ends: a few points along every edge as well.
    for (let i = 0; i < b.count; i++) {
      const p = points[file.readUInt16LE(at + i * 2)];
      const q = points[file.readUInt16LE(at + (i % 3 === 2 ? i - 2 : i + 1) * 2)];
      if (Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) > 0.02) for (let t = 0.1; t < 0.95; t += 0.1) points.push(p.map((v, k) => v + (q[k] - v) * t));
    }
    return { extras: n.extras, points, triangles: b.count / 3 };
  });
  return { json, meshes, size: file.length };
}

test('the model shows what the rules say, in the same places', () => {
  const { json, meshes, size } = model();
  for (const o of INSIDES) {
    const own = meshes.filter((m) => m.extras.id === o.id);
    assert.ok(own.length > 0, `${insideName(o.id)} is missing in the model`);
    // Along the whole capsule there is something of the structure within a finger's breadth of its surface.
    for (const t of [0.1, 0.5, 0.9]) {
      const at = o.a.map((v, k) => v + (o.b[k] - v) * t);
      let least = 1;
      for (const m of own) for (const p of m.points) least = Math.min(least, Math.hypot(p[0] - at[0], p[1] - at[1], p[2] - at[2]));
      assert.ok(least < Math.max(o.r * 1.6, o.r + 0.014), `${insideName(o.id)} at ${t}: ${least.toFixed(3)} m away from the model`);
    }
  }
  // What Roblox and an ordinary PC can take.
  assert.ok(size < 1.6e6, `${size} bytes`);
  assert.ok(!json.extensionsRequired, 'plain glTF');
  assert.ok(meshes.every((m) => m.triangles <= 20000));
  assert.ok(meshes.filter((m) => m.extras.kind !== 'skin').reduce((n, m) => n + m.triangles, 0) < 51000);
});

test('the chart: every injury has a name, a word for what happened and what it does; bandages coming off are no news', () => {
  const harm = new Harm();
  harm.event({ k: 'injury', o: insideId('radius', 1), s: 0 });
  harm.event({ k: 'injury', o: insideId('radius', 1), s: 1 });
  harm.event({ k: 'injury', o: insideId('achilles', -1), s: 0 });
  harm.event({ k: 'sever', part: 6 });
  harm.event({ k: 'hit', part: 1 });
  assert.deepEqual(harm.list.map((l) => l.title), ['Right radius, broken', 'Left Achilles tendon, cut', 'Left forearm, cut off']);
  for (const o of INSIDES) if (o.wound >= 0) assert.ok(injured(o.id).does.length > 5, insideName(o.id));
  assert.equal(new Set(WORST.map((l) => l.title)).size, WORST.length);
});
