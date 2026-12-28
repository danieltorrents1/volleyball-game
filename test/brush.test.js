// Wounds on Roblox: client/render/blood/brush.js reckons the dots, tools/roblox/place/wounds.luau paints them into a picture of one's own.
// The Luau runs for real on the stand-in for Roblox (tools/roblox/place/beside.mjs), with the marks that a real blow leaves in the rules.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { FLATS, brushOf, dot, nearest, newDot, noise, opening, stain } from '../client/render/blood/brush.js';
import { BRUISE, HOLE, LINE, STUMP } from '../shared/wounds.js';
import { WEAPON_LIST } from '../shared/weapons.js';
import { HATS } from '../shared/constants.js';

const skip = existsSync(new URL('../tools/roblox/node_modules/@luau-rs/luau', import.meta.url)) ? false : 'run `npm install` in tools/roblox first';

/** A cut 14 cm long from left to right across a flat chest at z = 0.1. */
const cut = (more = {}) => ({ n: 3, at: [-0.07, 0.2, 0.1, 0, 0.2, 0.1, 0.07, 0.2, 0.1], out: [0, 0, 1, 0, 0, 1, 0, 0, 1], along: [0, 0.5, 1], down: [0, -1, 0], kind: LINE, wide: 0.007, rough: 0.05, strong: 0.9, own: 3, ...more });
const at = (b, x, y, z = 0.1) => { const d = newDot(); const k = nearest(b, x, y, z); return dot(b, x, y, z, noise, d, Math.max(0, k - 1), Math.min(b.n - 2, k + 1)) ? d : null; };

test('a cut is open where the blade went, and nowhere else', () => {
  const b = brushOf(cut(), false);
  const middle = at(b, 0, 0.2);
  assert.ok(middle.open > 0.95 && middle.deep > 0.5, JSON.stringify(middle));
  for (const [x, y] of [[0, 0.24], [0, 0.16], [0.1, 0.2], [-0.1, 0.2]]) { const d = at(b, x, y); assert.ok(!d || d.open === 0, `${x} ${y}`); }
  // The quick look that opens it at once says the same as the whole sum.
  for (let i = 0; i <= 20; i++) {
    const [x, y] = [-0.09 + i * 0.009, 0.2 + ((i * 7) % 5 - 2) * 0.004];
    const k = nearest(b, x, y, 0.1);
    const quick = opening(b, x, y, 0.1, Math.max(0, k - 1), Math.min(1, k + 1));
    assert.ok(Math.abs(quick - (at(b, x, y)?.open || 0)) < 0.12, `${x.toFixed(3)} ${y.toFixed(3)}: ${quick} and ${at(b, x, y)?.open}`);
  }
});

test('blood starts at the cut and grows from there, further down than up', () => {
  const b = brushOf(cut(), false);
  const when = (y) => at(b, 0.004, y)?.t1 ?? Infinity;
  let last = -1;
  for (const y of [0.2, 0.185, 0.17, 0.15, 0.12]) { const t = when(y); assert.ok(t > last && t < Infinity, `${y} after ${t} s, before that ${last}`); last = t; }
  assert.ok(when(0.12) < when(0.28), `below after ${when(0.12)} s, above after ${when(0.28)} s`);
  assert.equal(at(b, 0, -0.4), null);
  const d = at(b, 0, 0.19);
  assert.ok(d.t2 > d.t1 && d.r2 >= d.r1 && d.r2 <= 1);
  // The longer and the harder, the further.
  const reach = (o) => { const c = brushOf(o, false); return c.far; };
  assert.ok(reach(cut({ strong: 1.5 })) > reach(cut({ strong: 0.3 })));
});

test('the mild level opens nothing, a bruise bleeds nowhere, and a whole dot stays as it was', () => {
  assert.equal(at(brushOf(cut(), true), 0, 0.2)?.open || 0, 0);
  const b = brushOf(cut({ kind: BRUISE, n: 1, at: [0, 0.2, 0.1], out: [0, 0, 1], along: [0.5], wide: 0.05, strong: 0.5 }), false);
  const d = at({ ...b, n: b.n }, 0.005, 0.2);
  assert.ok(d === null || d.open === 0);
  const c = [0.4, 0.3, 0.2];
  assert.equal(stain(c, 0, 0, 0, 0, true), 0);
  assert.deepEqual(c, [0.4, 0.3, 0.2]);
  // Blood is red and dark on white cloth and on dark cloth alike.
  for (const cloth of [[0.9, 0.9, 0.9], [0.02, 0.02, 0.03], [0.1, 0.4, 0.4]]) {
    const wet = [...cloth];
    assert.ok(stain(wet, 1, 0, 0, 0, false) > 0.5);
    assert.ok(wet[0] > wet[1] * 2 && wet[0] > wet[2] * 2 && wet[0] < 0.5, `${cloth} turns ${wet.map((v) => v.toFixed(3))}`);
  }
});

test('the outline of every blade runs from the hand to its point and gets no wider than the weapon is long', () => {
  for (const [key, { shape, from }] of Object.entries(FLATS)) {
    const w = WEAPON_LIST.find((x) => x.key === key);
    assert.ok(shape[0][0] >= from - 0.01 && shape.at(-1)[0] <= w.tip, key);
    shape.forEach(([z, lo, hi, x], i) => assert.ok(hi > lo && x > 0 && (i === 0 || z > shape[i - 1][0]), `${key} ${i}`));
  }
});

// ---------------------------------------------------------------- on Roblox

const stage = skip ? {} : await import('../tools/roblox/place/beside.mjs');
const { numbers } = await import('../tools/roblox/pack.mjs');
const { rehearse, sceneOf, perform } = await import('../tools/contact.mjs');
const { Timeline } = await import('../client/net/timeline.js');
const { packSnapshot, readSnapshot } = await import('../shared/protocol.js');
const plain = (v) => (ArrayBuffer.isView(v) ? Array.from(v) : Array.isArray(v) ? v.map(plain) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([, x]) => typeof x !== 'function').map(([k, x]) => [k, plain(x)])) : v);

/** What a player's machine knows of both in a scene of tools/contact.mjs, from shortly before the blow until `ms` after it: { a, b } lists of frames. */
function seen(key, ms, look) {
  const scene = sceneOf(key);
  const told = rehearse(scene);
  const steps = [];
  const last = told.zero + Math.ceil(ms * 0.06) + 6;
  perform(scene, ({ i, sim, events }) => { steps.push({ bytes: packSnapshot(sim, { tick: i + 1, round: 0, phase: 2, clock: 0, birds: [] }), events: events.map((e) => JSON.parse(JSON.stringify(e))) }); return i >= last; });
  const line = new Timeline();
  line.setRoom({ players: [1, 2].map((pid) => ({ pid, name: '', color: 2, hat: 0, skin: 3, team: -1 })), serial: 0, map: 'shop', arms: 'fists', fedsStart: null }, -1);
  const out = { a: [], b: [] };
  let next = 0;
  for (let i = Math.max(0, told.zero - 20); i <= told.zero + ms * 0.06; i++) {
    const now = ((i + 1) * 1000) / 60 + 50;
    while (next < steps.length && ((next + 1) * 1000) / 60 <= now + 0.01) { const s = steps[next++]; line.add(readSnapshot(s.bytes), (next * 1000) / 60); line.tell(next, s.events); }
    line.delay = 50;
    const { fighters } = line.frame(now, 1 / 60);
    for (const who of ['a', 'b']) out[who].push(plain({ ...fighters.find((x) => x.id === told[who]), id: 1, hat: HATS.findIndex((h) => h.key === look), color: 2, skin: 3, name: '', team: -1, protect: false, hyped: 0, me: false }));
  }
  return out;
}
/** Plays them on the stand-in with time passing, and says what became of the picture. assets: the numbers of a published look, see byNumbers() in beside.mjs. */
async function painted(frames, look, { gore = 'real', refuse = false, weapon = null, assets = null } = {}) {
  const what = { people: [look], weapons: weapon ? [weapon] : [], px: 128, gore };
  const place = stage.prepare(await stage.open(assets ? await stage.byNumbers(what, assets) : what));
  // What everybody of this look shares is there already: only a picture of one's own is refused.
  if (refuse) place.run('MOCK.refuse.CreateEditableImage = true');
  place.run(`L = WORLD.require(WORLD.game:GetService("ReplicatedStorage").Shared.runtime).list
    WOUNDS = WORLD.require(WORLD.game:GetService("ReplicatedStorage").Place.wounds)
    function one(f)
      MOCK.pass(1 / 60)
      WORLD.camera.CFrame = LOOK(f.pos, 2)
      P = P or assert(Body.person(f, WORLD.workspace, "${gore}"), "not ready")
      P:update(f, { dt = 1 / 60, time = 0 })
      ${weapon ? `ARM = ARM or Armoury.new(f.w, WORLD.workspace); Armoury.put(ARM, f.wp, f.wq, f, nil, 1 / 60); WOUNDS.wet(ARM, f, "${gore}")` : ''}
      Parts.flush()
    end`);
  place.run(`one(${stage.lit(frames[0])}) for i = 1, 40 do MOCK.pass(0.05) end`);
  for (const f of frames.slice(1)) place.run(`one(${stage.lit(f)})`);
  const got = place.get(`local w = P.wounds
    local n, red, faith = 0, 0, 0
    if w and w.px then
      for i = 0, buffer.len(w.px) - 4, 4 do
        if buffer.readu32(w.px, i) ~= buffer.readu32(w.atlas.base, i) then
          n += 1
          if buffer.readu8(w.px, i) > buffer.readu8(w.px, i + 1) * 1.5 then red += 1 end
          if buffer.readu8(w.atlas.side, i // 4) == 0 then faith += 1 end
        end
      end
    end
    local bolts = 0
    if w and w.bolts then for _, m in w.bolts:GetChildren() do bolts += 1 end end
    return { ready = w ~= nil and w.ready, n = n, red = red, faith = faith, flat = #P.stains, bolts = bolts, wet = if ARM and ARM.wet then #ARM.wet.parts else 0 }`);
  assert.deepEqual(place.errors()[0], []);
  return { ...got, warnings: place.errors()[1], place };
}

test('on Roblox a knife leaves a red wound in their own picture, the next life is clean, and the knife stays wet', { skip }, async () => {
  const { a, b } = seen('knife-belly', 700, 'hood');
  const got = await painted(b, 'hood');
  assert.ok(got.ready && got.n > 15 && got.red > got.n * 0.8 && got.faith === 0, JSON.stringify({ ...got, place: 0 }));
  assert.equal(got.flat, 0, 'no flat stains beside it');
  assert.deepEqual(got.warnings, []);
  const fresh = structuredClone(b[0]);
  fresh.feel.marks.life += 1;
  got.place.run(`one(${stage.lit(fresh)})`);
  assert.equal(got.place.run('local w = P.wounds; for i = 0, buffer.len(w.px) - 4, 4 do if buffer.readu32(w.px, i) ~= buffer.readu32(w.atlas.base, i) then return false end end return true'), true, 'clean again');
  const blade = await painted(a, 'hood', { weapon: 'knife' });
  assert.ok(blade.wet >= 3, `${blade.wet} parts of a wet blade`);
  assert.equal((await painted(a, 'hood', { weapon: 'knife', gore: 'mild' })).wet, 0);
});

test('a bolt sticks in the leg, what is worn for faith stays clean, and the level without blood shows nothing', { skip }, async () => {
  assert.equal((await painted(seen('crossbow-thigh', 500, 'hood').b, 'hood')).bolts, 1);
  const thobe = await painted(seen('knife-belly', 700, 'thobe').b, 'thobe');
  assert.equal(thobe.faith, 0);
  assert.deepEqual(thobe.warnings, []);
  const off = await painted(seen('knife-belly', 500, 'hood').b, 'hood', { gore: 'off' });
  assert.deepEqual([off.n, off.flat, off.bolts], [0, 0, 0]);
});

test('a published look gets the same wound, though nobody can paint in what is published', { skip }, async () => {
  const { all } = numbers((await stage.publish({ people: ['hood'], weapons: [], px: 128 })).log);
  const { b } = seen('knife-belly', 700, 'hood');
  const [was, is] = [await painted(b, 'hood'), await painted(b, 'hood', { assets: all })];
  assert.deepEqual([is.ready, is.n, is.red, is.flat, is.warnings], [true, was.n, was.red, 0, []]);
});

test('without a picture of their own the flat stains stay, and nothing breaks', { skip }, async () => {
  const got = await painted(seen('knife-belly', 700, 'hood').b, 'hood', { refuse: true });
  assert.equal(got.ready, false);
  assert.equal(got.n, 0);
  assert.ok(got.warnings.length <= 2, got.warnings.join('\n'));
});
