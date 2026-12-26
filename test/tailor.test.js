// Clothes on Roblox: any outfit is put together there out of single pieces (tools/roblox/tailor.mjs, place/tailor.luau), and shown in the mirror (place/glass.luau).
// Runs in the real Luau on the stand-in for Roblox. Needs `npm install` in tools/roblox.
import test from 'node:test';
import assert from 'node:assert/strict';
import { HATS } from '../shared/constants.js';
import { PIECES, outfitFrom, outfitOf, packOutfit, seen } from '../shared/wear.js';

let tools = null;
try {
  tools = { ...(await import('../tools/roblox/place/beside.mjs')), ...(await import('../tools/roblox/pack.mjs')) };
} catch (e) {
  if (e.code !== 'ERR_MODULE_NOT_FOUND') throw e;
}
const skip = tools ? false : 'npm install in tools/roblox';
const hat = (key) => HATS.findIndex((h) => h.key === key);
const wear = (words) => packOutfit(outfitFrom(words));

/** Every triangle of a mesh: its middle, the colour there, and which bones carry it. */
function triangles({ n, box, joints, body, px, data }, { from, count }) {
  return Array.from({ length: count / 3 }, (_, i) => {
    const c = [0, 1, 2].map((k) => body.readUInt16LE(21 * n + (from + i * 3 + k) * 2));
    const mean = (f) => (f(c[0]) + f(c[1]) + f(c[2])) / 3;
    const [u, v] = [0, 1].map((k) => mean((x) => body.readUInt16LE(9 * n + (k * n + x) * 2) / 65535));
    const o = (Math.min(px[1] - 1, Math.floor(v * px[1])) * px[0] + Math.min(px[0] - 1, Math.floor(u * px[0]))) * 4;
    const bones = new Map();
    for (const x of c) for (let k = 0; k < 4; k++) {
      const j = body[(13 + k) * n + x];
      if (!j) continue;
      const name = joints[j - 1].face ? 'Head' : joints[j - 1].name;
      bones.set(name, (bones.get(name) || 0) + body[(17 + k) * n + x] / 765);
    }
    return { mid: [0, 1, 2].map((k) => box[k] + (mean((x) => body.readUInt16LE((k * n + x) * 2)) / 65535) * box[k + 3]), color: [...data.subarray(o, o + 4)], bones };
  });
}

test('an outfit is the same person as the one the page sews', { skip, timeout: 300000 }, async () => {
  // A hood that is up over wool, a long coat over trousers, and a robe with nothing anybody could bleed on.
  const looks = ['hood', 'nan', 'hijab'];
  const place = await tools.open({ people: [], weapons: [], px: 512, outfits: looks.map((key) => ({ hat: hat(key), wear: null })) });
  assert.deepEqual(place.errors(), [[], []]);
  for (const key of looks) {
    const whole = tools.packPerson(await tools.readPerson({ hat: hat(key) }), { px: 512 });
    place.run(`local P = WORLD.game:GetService("ReplicatedStorage").Place
      local Pack, Tailor = WORLD.require(P.pack), WORLD.require(P.tailor)
      DONE = nil
      coroutine.wrap(function()
        local pack = Pack.here()
        local a = Pack.about(pack, Tailor.name(${hat(key)}, nil))
        A, LUMPS = a, { body = Pack.read(pack, a.body), color = Pack.read(pack, a.color), paint = Pack.read(pack, a.paint) }
        DONE = true
      end)()
      for i = 1, 300 do if DONE then break end; MOCK.pass(0.05) end`);
    const a = place.get('return { n = A.n, box = A.box, joints = A.joints, levels = A.levels, px = A.color.px, lids = #A.lids, cut = A.cut.count, skin = A.paint.skin, cloth = A.paint.cloth, hem = A.hem }');
    const bytes = (what) => Buffer.from(place.run(`return LUMPS.${what}`).bytes);
    const mine = { ...a, body: bytes('body'), data: bytes('color') };
    const theirs = { ...whole.about, body: whole.lumps.body, px: whole.about.color.px, data: whole.lumps.color };
    assert.ok(a.joints.length <= 255, `${key}: ${a.joints.length} joints`);
    assert.equal(a.cut, whole.about.cut.count, `${key}: the cuts`);
    assert.equal(a.hem, whole.about.hem);
    // Blood is painted on the same triangles, and never on what is worn for faith.
    assert.deepEqual([a.skin, a.cloth], [whole.about.paint.skin, whole.about.paint.cloth], `${key}: what can be stained`);
    for (const [l, level] of a.levels.entries()) for (const side of ['skin', 'cloth']) {
      const [x, y] = [mine, theirs].map((p, i) => triangles(p, (i ? whole.about.levels : a.levels)[l][side]));
      assert.equal(x.length, y.length, `${key}, size ${l + 1}, ${side}: as many triangles`);
      const cells = new Map();
      const cell = (m, d = [0, 0, 0]) => m.map((v, k) => Math.round(v * 10) + d[k]).join();
      for (const t of x) cells.set(cell(t.mid), [...(cells.get(cell(t.mid)) || []), t]);
      let [alone, inside, painted, hung] = [0, 0, 0, 0];
      for (const t of y) {
        let best = null;
        for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) for (const k of [-1, 0, 1]) for (const o of cells.get(cell(t.mid, [i, j, k])) || []) {
          const d = Math.hypot(...o.mid.map((v, c) => v - t.mid[c]));
          if (d < (best?.d ?? 0.03)) best = { d, o };
        }
        if (!best) { if (Math.hypot(t.mid[0], t.mid[2]) < 0.37) inside++; else alone++; continue; }
        if (Math.max(...[0, 1, 2].map((c) => Math.abs(best.o.color[c] - t.color[c]))) > 40) painted++;
        let off = 0;
        for (const [b, w] of t.bones) off += Math.abs(w - (best.o.bones.get(b) || 0));
        if (off > 0.15) hung++;
      }
      // A handful in the middle of the body (10 cm round its axis), under a long coat, go to the other leg. Nothing that anybody sees does.
      assert.equal(alone, 0, `${key}, size ${l + 1}, ${side}: ${alone} triangles are somewhere else`);
      assert.ok(inside <= 16, `${key}, size ${l + 1}, ${side}: ${inside} triangles are on the other leg`);
      assert.ok(hung <= 12, `${key}, size ${l + 1}, ${side}: ${hung} hang on other bones`);
      // Clothes are half as sharp here, so along a seam a dot may fall on the other side of it.
      assert.ok(painted <= y.length * 0.05, `${key}, size ${l + 1}, ${side}: ${painted} of ${y.length} have another colour`);
    }
  }
  assert.deepEqual(place.errors(), [[], []]);
});

/** One person who is drawn by folk.luau, frame by frame: run(frames, wear) gives what there was to see in each: 'plain', the name of their look, or both. */
function stands(place, key, first) {
  const f = tools.film({ weapon: 'fists', move: 'stand', to: 0.4, who: { hat: hat(key), color: 2, skin: 1, id: 1, name: 'Ali', team: -1 } }).at(-1);
  place.run(`local P = WORLD.game:GetService("ReplicatedStorage").Place
    L = WORLD.require(WORLD.game:GetService("ReplicatedStorage").Shared.runtime).list
    FOLK = WORLD.require(P.folk).new(WORLD.workspace, "real")
    F = ${tools.lit({ ...f, wear: first })}
    VIEW = { fighters = L(F), items = L(), birds = L(), shots = L(), dt = 1 / 60, time = 0, ground = { boxes = L(), floor = function() return { y = 0, n = L(0, 1, 0) } end } }
    EYE = { p = L(F.pos[3], F.pos[4], F.pos[5] + 3) }
    function LOOKS_LIKE()
      VIEW.time += 1 / 60
      FOLK:update(VIEW, 1 / 60, EYE)
      FOLK:mark(1, 2) -- as street.luau does it in every frame
      WORLD.require(P.parts).flush()
      MOCK.pass(1 / 60)
      local one, there = FOLK.people[1], {}
      if one.plain and one.plain.body == nil then table.insert(there, "plain") end
      for _, p in { one.plain or false, one.real or false } do
        if p and p.body and p.body.shown and p.body.shown.root.Position.Y < 3000 then table.insert(there, p.body.look.key) end
      end
      return table.concat(there, "+")
    end`);
  return (frames, outfit) => {
    if (outfit) place.run(`F.wear = ${tools.lit(outfit)}`);
    return place.get(`local all = {}; for i = 1, ${frames} do all[i] = LOOKS_LIKE() end; return all`);
  };
}
const name = (key, outfit) => `${key} ${seen([0, 1, 2, 3, 4].map((i) => ({ id: outfit[i * 2], color: outfit[i * 2 + 1] }))).map((o) => `${o.id}.${o.color}`).join(' ')}`;

test('what somebody buys is seen on them, and nobody is ever gone while they change', { skip, timeout: 300000 }, async () => {
  const [bare, new_] = [wear('hoodie:main joggers:grey plimsolls:black'), wear('cap:red puffer:navy trackies:black bubbles:white chain:gold')];
  const place = await tools.open({ people: ['hood'], weapons: [], px: 256, outfits: [{ hat: hat('hood'), wear: bare }, { hat: hat('hood'), wear: new_ }] });
  const runs = stands(place, 'hood', bare);
  const start = runs(60);
  assert.ok(start.every(Boolean), 'somebody is there from the first frame on');
  assert.equal(start.at(-1), name('hood', bare), 'and soon in their own clothes');
  const after = runs(60, new_);
  assert.ok(after.every(Boolean), 'they are there while they change');
  assert.equal(after.at(-1), name('hood', new_));
  // What the look comes in needs no tailor.
  assert.equal(runs(60, packOutfit(outfitOf(hat('hood')))).at(-1), 'hood');
  assert.deepEqual(place.errors(), [[], []]);
});

test('whoever is new comes in what their look comes in, until their own clothes are ready', { skip, timeout: 300000 }, async () => {
  const outfit = wear('cap:red puffer:navy trackies:black bubbles:white');
  const place = await tools.open({ people: ['hood', 'nan'], weapons: [], px: 256, outfits: [{ hat: hat('hood'), wear: outfit }], player: 'waits not' });
  const runs = stands(place, 'hood', outfit);
  const alone = (list) => [...new Set(list)].filter((x) => !x.includes('+'));
  assert.deepEqual(alone(runs(900)), ['plain', 'hood', name('hood', outfit)]);
  // On the title one becomes somebody else: at once, and never again out of plain parts. (Nobody makes these clothes for her here.)
  place.run(`F.hat = ${hat('nan')}`);
  assert.deepEqual(alone(runs(60)), ['nan']);
  assert.deepEqual(place.errors(), [[], []]);
});

test('the mirror shows what is tried on, and only that', { skip, timeout: 300000 }, async () => {
  const outfits = [{ hat: hat('nan'), wear: wear('beanie:black parka:khaki jeans:navy boots:tan') }, { hat: hat('nan'), wear: wear('turban:navy tracktop:sky trackies:sky flats:white') }, { hat: hat('nan'), wear: null }];
  const place = await tools.open({ people: [], weapons: [], px: 256, outfits });
  place.run(`local P = WORLD.game:GetService("ReplicatedStorage").Place
    L = WORLD.require(WORLD.game:GetService("ReplicatedStorage").Shared.runtime).list
    G = WORLD.require(P.glass).new(WORLD.game:GetService("Players").LocalPlayer.PlayerGui, function() return { hat = ${outfits[0].hat}, skin = 3, color = 1 } end)`);
  const parts = () => place.get('local all = {}; for _, p in G.view:GetDescendants() do if p:IsA("MeshPart") then table.insert(all, p.Name) end end; return all');
  // How high they are, and where their head and their soles are in the picture: 1 = its upper edge, -1 = the lower one.
  const seenIn = () => place.get(`local d, c = G.made.part, G.camera
    local _, y0, z0, _, _, _, _, yy, _, _, zy = c.CFrame:Inverse():GetComponents()
    local function up(y) return (y0 + yy * y) / -(z0 + zy * y) / math.tan(math.rad(c.FieldOfView / 2)) end
    return { d.Size.Y * 0.28, up(d.Position.Y + d.Size.Y / 2), up(d.Position.Y - d.Size.Y / 2) }`);
  for (const o of outfits) {
    place.run(`local was = G.made; G:show(${o.wear ? tools.lit(o.wear) : 'nil'}, 0); G:turn(0.8); for i = 1, 100 do MOCK.pass(0.05); if G.made ~= was then break end end`);
    assert.deepEqual(parts(), ['Oneself']);
    const [high, top, low] = seenIn();
    assert.ok(high > 1.75 && high < 2.2, `as high as a person: ${high.toFixed(2)}`);
    assert.ok(top > 0.75 && top < 0.98 && low < -0.75 && low > -0.98, `from head to foot in the picture, and not small in it: ${top.toFixed(2)}, ${low.toFixed(2)}`);
  }
  place.run('G:show(nil, 1)');
  const [, top, low] = seenIn();
  assert.ok(top > 0.4 && top < 0.98 && low < -2, `the head fills the picture: ${top.toFixed(2)}, ${low.toFixed(2)}`);
  // Two changes in one frame: only the last one is ever shown.
  place.run(`G:show(${tools.lit(outfits[0].wear)}, 0); G:show(${tools.lit(outfits[1].wear)}, 1); MOCK.pass(4)`);
  assert.deepEqual(parts(), ['Oneself']);
  place.run('G:destroy(); MOCK.pass(0.1)');
  assert.deepEqual(place.errors(), [[], []]);
});

test('when Roblox refuses meshes or pictures everybody stays as they were, without an error', { skip, timeout: 300000 }, async () => {
  const outfit = wear('cap:red puffer:navy trackies:black bubbles:white');
  for (const refuse of ['CreateDataModelContentAsync', 'CreateEditableMesh', 'CreateEditableImage']) {
    const place = await tools.open({ people: ['hood'], weapons: [], px: 256, outfits: [{ hat: hat('hood'), wear: outfit }], refuse: [refuse], player: 'waits not' });
    const all = new Set(stands(place, 'hood', outfit)(240));
    assert.deepEqual([...all], ['plain'], refuse);
    place.run(`G = WORLD.require(WORLD.game:GetService("ReplicatedStorage").Place.glass).new(WORLD.game:GetService("Players").LocalPlayer.PlayerGui, function() return { hat = 1, skin = 3, color = 1 } end)
      G:show(${tools.lit(outfit)}, 0); MOCK.pass(4)`);
    // The mirror is made on the player's own machine; without one boards.luau leaves it out.
    assert.equal(place.run('return G.broken == true'), refuse !== 'CreateDataModelContentAsync', refuse);
    assert.deepEqual(place.errors()[0], [], refuse);
  }
});

test('every piece somebody can wear is there for Roblox', { skip }, async () => {
  const { existsSync } = await import('node:fs');
  for (const p of PIECES) {
    const { key } = PIECES[p.way];
    if (!['bare', 'nothing'].includes(key)) assert.ok(existsSync(new URL(`../client/assets/wear/${key}.glb`, import.meta.url)), key);
  }
});
