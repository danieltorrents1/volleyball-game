// The people of Camlock whom nobody plays, the fox and the bronze on Roblox: tools/roblox/place/passers.luau and bronze.luau, on the stand-in for Roblox.
// Two minutes of town with a camera that walks about in it, looked at frame by frame. What they decide: client/street/extras.js, the same as in the page.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Extras } from '../client/street/extras.js';
import { KEEPERS, PASSERS } from '../shared/crowd.js';
import { Ground, MAPS } from '../shared/maps.js';
import { PIECES, seen } from '../shared/wear.js';

let tools = null;
try {
  tools = { ...(await import('../tools/roblox/place/stage.mjs')), ...(await import('../tools/roblox/translate.mjs')), ...(await import('../tools/roblox/pack.mjs')), ...(await import('../tools/roblox/tailor.mjs')) };
} catch (e) {
  if (e.code !== 'ERR_MODULE_NOT_FOUND') throw e; // `npm install` in tools/roblox has not been run
}
const skip = !tools && 'needs npm install in tools/roblox';
const PARTS = ['wire', 'parts', 'pack', 'people', 'arms', 'wounds', 'body', 'armoury', 'shade', 'trainers', 'folk', 'passers', 'bronze'];
const FAR = 42; // as in passers.luau
const LAZY = [8, 15, 27];

// What a player's machine does with them, and an eye on every frame of it. All lists that come from shared/ start at 0.
const CLIENT = `
  local RS = game:GetService("ReplicatedStorage")
  local JS, Maps = require(RS.Shared.runtime), require(RS.Shared.maps)
  local Parts, Body = require(RS.Place.parts), require(RS.Place.body)
  local Crowd, Names = require(RS.Shared.crowd), require(RS.Shared.skeleton).SKELETON
  local ground = Maps.Ground.new(Maps.MAPS.town)
  local before = #workspace:GetDescendants()
  Body.start("off") -- folk.luau does all this in the game
  require(RS.Place.armoury).start()
  local tailor = RS.Place:FindFirstChild("tailor")
  if tailor then
    require(tailor).follow(function(pack, key, meshes) Body.prepare(pack, key, meshes, "off") end)
  end
  local passers = require(RS.Place.passers).new(workspace, "off")
  local bronze = require(RS.Place.bronze).new(workspace)
  local view = { map = "town", t = 0, time = 0, dt = 0, clock = 100, ground = ground, fighters = JS.list() }
  local camera = { p = JS.list(0, 1.7, 30), right = JS.list(-1, 0, 0), up = JS.list(0, 1, 0), forward = JS.list(0, 0, -1), fov = 60 }
  local it = { view = view, camera = camera, passers = passers, bronze = bronze, JS = JS, Extras = require(RS.Shared.extras).Extras, Body = Body,
    wrong = {}, most = 0, posed = 0, moved = 0, frames = 0, sum = 0, seen = {}, places = {}, cut = true, watch = false, time = 0 }
  function it.look(x, y, z, tx, ty, tz)
    local f = Vector3.new(tx - x, ty - y, tz - z).Unit
    local r = f:Cross(Vector3.yAxis).Unit
    local u = r:Cross(f)
    camera.p = JS.list(x, y, z)
    camera.forward, camera.right, camera.up = JS.list(f.X, f.Y, f.Z), JS.list(r.X, r.Y, r.Z), JS.list(u.X, u.Y, u.Z)
    workspace.CurrentCamera.CFrame = CFrame.fromMatrix(Vector3.new(x, y, z) / 0.28, r, u, -f)
  end
  function it.me(i, id, x, z, down)
    local pos = JS.zeros(48)
    pos[0], pos[1], pos[2] = x, if down then 0.2 else 1.6, z
    pos[6], pos[7], pos[8] = x, if down then 0.15 else 0.95, z
    view.fighters[i] = { id = id, pid = id, pos = pos, w = 0, alive = true, away = false, floor = down == true, vel = JS.list(0, 0, 0) }
  end
  local feet = {}
  for i, b in JS.each(Names) do
    if string.match(b.name, "Foot$") then table.insert(feet, { name = b.name, i = i + 1 }) end
  end
  assert(#feet == 2, "two feet")
  local function wrong(text)
    if #it.wrong < 12 then table.insert(it.wrong, string.format("%.1f s: ", it.time) .. text) end
  end
  local was = {}
  local function eyes()
    local extras = passers.extras
    it.most, it.posed = math.max(it.most, passers.drawn), math.max(it.posed, passers.posed)
    for _, s in JS.each(extras.slots) do
      local one, w = passers.ones[s.i], s.o.walker
      local e = was[s.i] or {}
      was[s.i] = e
      local here = one.here == true
      if e.seen and s.seen and not it.cut and s.d < 24 and s.d > 1 and e.here ~= here and not (here and s.o.n < 0) then
        wrong(string.format("%d %s %.1f m away", s.i, if here then "pops up" else "is suddenly gone", s.d))
      end
      local at = nil
      if here then
        local on = one.on
        local function bone(b) return (if on then on.at[b.i] else one.plain:bone(b.name)) + one.way end
        at = (if on then (on.root.CFrame * on.back:Inverse()).Position else one.plain.pieces[1].part.Position) * 0.28
        -- Beside the Cage they climb up on steps of 0.33 m, one at a time: a foot may cut into one, and they rise by it at once.
        local climbs = at.X > -26 and at.X < -20 and at.Z > 9 and at.Z < 22
        if e.here and e.at and not it.cut and (at - e.at).Magnitude > (if climbs then 0.4 else 0.3) then
          wrong(string.format("%d jumps %.2f m", s.i, (at - e.at).Magnitude))
        end
        if (it.frames + s.i) % 15 == 0 then
          local low = nil
          for _, b in feet do
            local p = bone(b).Position * 0.28
            if low == nil or p.Y < low.Y then low = p end
          end
          local under = ground:floor(low.X, low.Z, low.Y + 0.4)
          if under == nil then
            wrong(string.format("%d has nothing under them at %.1f, %.1f", s.i, at.X, at.Z))
          elseif low.Y - under.y > (if climbs then 0.5 else 0.26) or low.Y - under.y < (if climbs then -0.36 else -0.04) then
            wrong(string.format("%d: ankle %.2f m over the ground under it, at %.1f, %.1f", s.i, low.Y - under.y, at.X, at.Z))
          end
          it.seen[s.i] = true
          table.insert(it.places, { s.i, at.X, at.Y, at.Z, it.time })
        end
      end
      e.seen, e.here, e.at = s.seen, here, at
    end
    it.cut = false
  end
  it.path = nil
  it.fighters = function() return require(RS.Place.folk).new(workspace, "off") end
  game:GetService("RunService").PreRender:Connect(function(dt)
    view.dt = dt
    view.time += dt
    view.t += dt
    view.clock += dt
    it.time += dt
    if it.path then it.path(dt) end
    passers:update(view, dt, camera)
    if it.folk then it.folk:update(view, dt, camera) end
    local n = Parts.flush()
    it.moved, it.sum, it.frames = math.max(it.moved, n), it.sum + n, it.frames + 1
    if it.watch then eyes() end
  end)
  it.before = before
  it.left = function() return #workspace:GetDescendants() - before end
  MOCK.it = it`;

/** sewn: some of PASSERS, whose clothes are packed piece by piece as well; the server then sews what it sews in the streets (camlock.luau). */
async function place({ people = ['hoops', 'nan'], refuse = null, sewn = [] } = {}) {
  const own = (name) => readFileSync(new URL(`../tools/roblox/place/${name}.luau`, import.meta.url), 'utf8');
  const thing = (cls, name, props = {}, kids = []) => ({ class: cls, name, props, kids });
  const script = (cls, name, source) => thing(cls, name, { Source: source });
  const px = sewn.length ? 256 : 64; // single pieces cannot be packed any coarser
  const packed = await tools.pack({ people, weapons: ['bat'], px, assets: {}, fox: true });
  let serve = 'require(game:GetService("ReplicatedStorage").Place.pack).serve()';
  if (sewn.length) {
    const on = sewn.flatMap(({ look, wear }) => [`face-${look}`, ...seen([0, 1, 2, 3, 4].map((i) => ({ id: wear[i * 2], color: wear[i * 2 + 1] }))).map((o) => PIECES[PIECES[o.id].way].key)]);
    packed.scripts.push(...(await tools.packWear({ only: ['hands', ...on], px })).scripts);
    serve = `local Tailor = require(game:GetService("ReplicatedStorage").Place.tailor)
      task.spawn(Tailor.serve, function()
        local worn = {}
        for _, who in Tailor.doubles() do table.insert(worn, { who.hat, who.wear }) end
        return worn
      end)
      ${serve}`;
  }
  const side = (who) => packed.scripts.filter(([, , s]) => s === who).map(([n, t]) => script('ModuleScript', n, t));
  const st = await tools.stage([
    thing('Workspace', 'Workspace'), thing('Players', 'Players', { CharacterAutoLoads: false }), thing('Lighting', 'Lighting'),
    thing('ReplicatedStorage', 'ReplicatedStorage', {}, [
      thing('Folder', 'Shared', {}, Object.entries(tools.everything(tools.MODULES, tools.CLIENT)).map(([n, t]) => script('ModuleScript', n, t))),
      thing('Folder', 'Place', {}, [...PARTS, ...(sewn.length ? ['tailor'] : [])].map((n) => script('ModuleScript', n, own(n)))), thing('Folder', 'Pack', {}, side('all')),
    ]),
    thing('ServerStorage', 'ServerStorage', {}, [thing('Folder', 'Pack', {}, side('server'))]),
    thing('ServerScriptService', 'ServerScriptService', {}, [script('Script', 'Server', serve)]),
    thing('StarterPlayer', 'StarterPlayer', {}, [thing('StarterPlayerScripts', 'StarterPlayerScripts', {}, [script('LocalScript', 'Client', CLIENT)])]),
  ], refuse ? { refuse } : undefined);
  st.run('MOCK.join({ name = "Ali", display = "Ali", size = { 1280, 720 }, fps = 30 })');
  const pass = (s) => st.run(`MOCK.pass(${s})`);
  const it = (code) => st.run(`local it = MOCK.it; local JS, view, passers = it.JS, it.view, it.passers; ${code}`);
  const get = (code) => st.get(`local it = MOCK.it; local passers = it.passers; ${code}`);
  pass(0.5);
  const quiet = () => assert.deepEqual([st.errors(), get('return MOCK.warnings')].map((l) => [...l]), [[], []]);
  if (refuse) assert.deepEqual([...st.errors()], []);
  else quiet();
  return { st, it, get, quiet, pass };
}

/** Trainers from filthy to gold soles on one person whom folk.luau draws: every bit of dirt and gold has to sit on their feet, and go with them. */
async function trainers({ it, get, pass }) {
  const { film, lit } = await import('../tools/roblox/place/beside.mjs');
  const f = film({ weapon: 'fists', move: 'stand', who: { id: 1, pid: 1, name: 'Ali', hat: 7, color: 1, skin: 2, clean: 0 } }).at(-1);
  it(`local L = JS.list; view.map, view.fighters, view.items, view.birds, view.shots = "estate", L(${lit(f)}), L(), L(), L(); it.look(0, 1, 3, 0, 0.6, 0); it.folk = it.fighters()`);
  const worn = (clean) => {
    it(`view.fighters[0].clean = ${clean}`);
    pass(0.2);
    return get(`local one, n, worst = it.folk.people[1], 0, 0
      local function bone(i, name) return if one.real then one.real.body:bone(i) else one.plain:bone(name) end
      local feet = { bone(27, "RightFoot").Position, bone(49, "LeftFoot").Position }
      for _, p in passers.parent.Parent:GetDescendants() do
        if p.Name == "trainers" then
          n += 1
          local at = p.Position
          worst = math.max(worst, math.min((at - feet[1]).Magnitude, (at - feet[2]).Magnitude) * 0.28)
        end
      end
      return { n = n, worst = worst, real = one.real ~= nil }`);
  };
  const seen = [0, 1, 2, 3, 4, 5].map(worn);
  assert.deepEqual(seen.map((s) => s.n), [14, 10, 0, 0, 4, 12]);
  assert.ok(seen.every((s) => s.worst < 0.17), JSON.stringify(seen));
  // Whoever is gone takes them along, and nobody sees them from the other end of the street.
  it('it.look(0, 1.7, 40, 0, 1, 0)');
  pass(0.2);
  assert.ok(get('for _, p in passers.parent.Parent:GetDescendants() do if p.Name == "trainers" and p.Position.Y < 5000 then return { near = true } end end return { near = false }').near === false);
  it('view.fighters = JS.list()');
  pass(0.2);
  it('it.folk = nil');
  assert.equal(get('for _, p in passers.parent.Parent:GetDescendants() do if p.Name == "trainers" then return { left = true } end end return { left = false }').left, false);
  return seen[0].real;
}

const BOUT = (phase, won = -1) => `passers:tell({ cage = { list = JS.list(), open = JS.list(), shut = true, on = { phase = "${phase}", kind = 1, left = 42, won = ${won}, purse = 40, show = false, crowd = 9,
  a = { id = 2, name = "Bo", color = 1, run = 0 }, b = { id = 3, name = "Cy", color = 2, run = 0 } } } })`;

test('two minutes in Camlock: everybody walks, stands, sells and watches where they should', { skip }, async (t) => {
  const { it, get, quiet, pass } = await place();
  pass(3);
  it('passers:tell({ cage = { list = JS.list(0), open = JS.list(), shut = false }, fox = 1, people = JS.list() })');
  for (let i = 0; i < 20 && !get('return { n = if passers.whole and passers.den.body then 1 else 0 }').n; i++) pass(1);
  quiet();
  const made = get('local out = {}; for _, one in passers.ones do out[one.key] = (out[one.key] or 0) + (if one.body or one.plain then 1 else 0) end; return { whole = passers.whole, out = out, fox = passers.den.body ~= nil }');
  assert.ok(made.whole && made.fox, `everybody has a body after some seconds: ${JSON.stringify(made)}`);
  // Down the High Street, through the market and to the Cage, looking about; one person walks ahead, and the fox is theirs.
  it(`local way, at, on = { { 0, 34 }, { 0, -8 }, { -13, -22 }, { -29, -20 }, { -30, 11.5 } }, 1, 0
    it.gap = 0
    it.path = function(dt)
      local a, b = way[at], way[at + 1]
      if b then
        local l = math.sqrt((b[1] - a[1]) ^ 2 + (b[2] - a[2]) ^ 2)
        on += dt * 2.2 / l
        if on >= 1 then at += 1; on = 0; return end
        local x, z, dx, dz = a[1] + (b[1] - a[1]) * on, a[2] + (b[2] - a[2]) * on, (b[1] - a[1]) / l, (b[2] - a[2]) / l
        local turn = math.sin(it.time * 0.7) * 1.1
        it.me(0, 1, x + dx * 2, z + dz * 2)
        it.look(x, 1.7, z, x + dx * math.cos(turn) - dz * math.sin(turn), 1.65, z + dz * math.cos(turn) + dx * math.sin(turn))
      else
        it.look(-30, 1.7, 11.5, -31 + math.sin(it.time * 0.3) * 3, 1.65, 14)
      end
      local fox, me = passers.extras.fox, view.fighters[0]
      if me and it.time > 14 then it.gap = math.max(it.gap, math.sqrt((fox.x - me.pos[6]) ^ 2 + (fox.z - me.pos[8]) ^ 2)) end
    end
    it.me(1, 2, -34, 15); it.me(2, 3, -36, 16)
    it.look(0, 1.7, 34, 0, 1.6, 0)
    it.cut, it.time, it.watch = true, 0, true`);
  pass(38);
  const street = get('return { gap = it.gap, sum = it.sum, frames = it.frames }');
  it(BOUT('called'));
  pass(26);
  it(BOUT('count'));
  pass(6);
  it(BOUT('fight'));
  pass(18);
  // Their person goes down in front of the fox.
  it('local p = view.fighters[0].pos; it.was = passers.extras.fox.does; it.me(0, 1, p[6], p[8], true)');
  it(BOUT('over', 1));
  pass(12);
  const fox = get(`local f, b, p = passers.extras.fox, passers.den.body, it.view.fighters[0].pos
    local q = b.root.CFrame.Position * 0.28
    return { does = f.does, was = it.was, far = math.sqrt((f.x - p[6]) ^ 2 + (f.z - p[8]) ^ 2), body = math.sqrt((q.X - f.x) ^ 2 + (q.Z - f.z) ^ 2), bones = #b.bones, name = b.model.Name }`);
  const all = get('return { wrong = it.wrong, most = it.most, posed = it.posed, moved = it.moved, mean = it.sum / it.frames, n = passers.extras.show.n }');
  assert.deepEqual([...all.wrong], []);
  assert.ok(street.gap < 9, `the fox stays ${street.gap} m behind`);
  assert.ok(fox.far < 2.5 && fox.does !== 'heel' && fox.body < 0.5 && fox.bones === 13, `it comes to whoever is down: ${JSON.stringify(fox)}`);
  assert.ok(all.most <= 15 && all.most >= 6 && all.posed <= 9, `drawn ${all.most}, posed ${all.posed}`);
  t.diagnostic(`at most ${all.most} drawn, ${all.posed} poses and ${all.moved} parts in a frame (${all.mean.toFixed(1)} on average), the fox at most ${street.gap.toFixed(1)} m behind, then it ${fox.does}`);
  // None of those who walk was in a wall: at the height of the chest nothing solid. (Whoever sells stands in a house: to the rules a shop is one solid block.)
  const ground = new Ground(MAPS.town);
  const places = [...get('return { p = it.places }').p].map((p) => [...p]);
  assert.ok(places.filter((p) => p[0] < 16).length > 300, `${places.length}`);
  const inside = (b, x, y, z) => ['ax', 'ay', 'az'].every((a, k) => Math.abs((x - b.c[0]) * b[a][0] + (y - b.c[1]) * b[a][1] + (z - b.c[2]) * b[a][2]) < b.h[k] - 0.02);
  for (const [i, x, y, z, time] of places.filter((p) => p[0] < 16)) assert.ok(!ground.boxes.some((b) => inside(b, x, y + 0.42, z)), `${i} is in a wall at ${x.toFixed(2)}, ${z.toFixed(2)}, ${time.toFixed(1)} s`);
  // Whoever sells is there when somebody comes to the counter.
  it('it.path = nil');
  const missing = [];
  for (const [n, k] of KEEPERS.entries()) {
    it(`it.cut = true; it.look(${k.x + Math.sin(k.yaw) * 2.2}, 1.65, ${k.z + Math.cos(k.yaw) * 2.2}, ${k.x}, 1.4, ${k.z})`);
    pass(0.4);
    const k2 = get(`for _, s in it.JS.each(passers.extras.slots) do if s.o.n < 0 and s.o.who.key == "${k.key}" then local one = passers.ones[s.i]; local w = s.o.walker; return { here = one.here == true, x = w.x, z = w.z } end end return { here = false, x = 0, z = 0 }`);
    if (!k2.here || Math.hypot(k2.x - k.x, k2.z - k.z) > 1.5) missing.push(`${n} ${k.key}: ${JSON.stringify(k2)}`);
  }
  assert.deepEqual(missing, []);
  // The streets are opened anew: nothing stays behind.
  it('it.watch = false; it.view.map = "estate"; passers:clear()');
  pass(0.2);
  assert.equal(get('return { n = #passers.parent:GetDescendants() }').n, 0);
  // Somebody has kept the fox longer than anybody.
  it('it.bronze:tell({ name = "Big Dev", w = 5, hat = 7, color = 1, skin = 4, kit = JS.list(0, 0, 0, 0) })');
  pass(3);
  const cast = get(`local n, odd = 0, 0
    for _, o in it.bronze.cast:GetDescendants() do
      if o:IsA("BasePart") and o.Transparency < 1 then
        n += 1
        if o.Material.Name ~= "Metal" or o:FindFirstChildOfClass("SurfaceAppearance") then odd += 1 end
      end
    end
    return { n = n, odd = odd }`);
  assert.ok(cast.n >= 3 && cast.odd === 0, `all of it is metal: ${JSON.stringify(cast)}`);
  it('it.bronze:tell(false)');
  pass(0.2);
  assert.equal(get('return { n = it.left() }').n, get('return { n = #passers.parent:GetDescendants() + 1 }').n, 'nothing but the empty folder is left');
  assert.equal(await trainers({ it, get, pass }), true, 'on a real body');
  quiet();
});

test('if Roblox refuses every mesh they are all there in plain parts', { skip }, async () => {
  const { st, it, get, pass } = await place({ people: ['hoops'], refuse: { CreateDataModelContentAsync: true } });
  pass(3);
  it('passers:tell({ cage = { list = JS.list(), open = JS.list(), shut = false }, fox = 1 }); it.me(0, 1, 0, 24); it.look(0, 1.7, 30, 0, 1.6, 0); it.cut, it.watch = true, true');
  pass(12);
  it('it.bronze:tell({ name = "Big Dev", w = 5, hat = 7, color = 1, skin = 4, kit = JS.list(0, 0, 0, 0) })');
  pass(3);
  const all = get(`local real, plain = 0, 0
    for _, one in passers.ones do if one.body then real += 1 elseif one.plain then plain += 1 end end
    return { real = real, plain = plain, drawn = passers.drawn, fox = passers.den.body ~= nil and passers.den.body.model == nil, bronze = it.bronze.cast and #it.bronze.cast:GetDescendants() or 0, wrong = it.wrong }`);
  assert.deepEqual([...all.wrong], []);
  assert.equal(all.real, 0);
  assert.ok(all.plain > 20 && all.drawn >= 4 && all.fox && all.bronze > 20, JSON.stringify(all));
  it('it.watch = false');
  assert.equal(await trainers({ it, get, pass }), false, 'on plain parts');
  assert.deepEqual([...st.errors()], []);
});

test('the page and Roblox see the same people at the same moment', { skip }, async () => {
  const { it, get } = await place({ people: [] });
  const js = new Extras(new Ground(MAPS.town), { passers: 16, far: FAR, lazy: LAZY });
  const steps = Array.from({ length: 90 }, (_, i) => [100 + i / 5, i < 45 ? 0 : -14, 30 - i * 0.5]);
  const view = { map: 'town', dt: 0.2, clock: 0, fighters: [] };
  js.tell({ cage: { list: [], open: [], shut: false, on: null }, fox: -1 });
  const mine = [];
  for (const [clock, x, z] of steps) {
    view.clock = clock;
    js.look(view, x, 1.7, z, (a, b, c, r) => c < z + r);
    mine.push(...js.slots.flatMap((s) => [s.o.walker.x, s.o.walker.z, s.d, +s.seen, +s.due]));
  }
  it(`local ex = it.Extras.new(view.ground, { passers = 16, far = ${FAR}, lazy = JS.list(${LAZY}) })
    local v, z, out = { map = "town", dt = 0.2, clock = 0, fighters = JS.list() }, 0, {}
    ex:tell({ cage = { list = JS.list(), open = JS.list(), shut = false }, fox = -1 })
    local function n(b) return if b then 1 else 0 end
    for i = 0, 89 do
      z, v.clock = 30 - i * 0.5, 100 + i / 5
      ex:look(v, if i < 45 then 0 else -14, 1.7, z, function(a, b, c, r) return c < z + r end)
      for _, s in JS.each(ex.slots) do
        for _, q in { s.o.walker.x, s.o.walker.z, s.d, n(s.seen), n(s.due) } do table.insert(out, q) end
      end
    end
    it.out = out`);
  const theirs = [...get('return { out = it.out }').out];
  assert.equal(theirs.length, mine.length);
  assert.ok(mine.length > 10000);
  let worst = 0;
  mine.forEach((v, i) => { worst = Math.max(worst, Math.abs(v - theirs[i])); });
  assert.ok(worst < 1e-4, `${worst}`); // the stand-in hands numbers over with four digits
});

test('whoever would be somebody else\'s double has clothes of their own on, and nobody else', { skip, timeout: 200000 }, async () => {
  // The first with a look wears what it comes in, unless somebody comes along who has nothing else.
  const own = PASSERS.slice(0, 16).filter((p, i, all) => p.wear && (all.some((o) => !o.wear && o.look === p.look) || all.findIndex((o) => o.look === p.look) < i));
  assert.ok(own.length >= 3 && own.length <= 5, `${own.length} outfits: each is a mesh and a picture more`);
  const { get, quiet, pass } = await place({ people: [...new Set(own.map((p) => p.look))], sewn: own });
  const said = () => get(`local list = {}
    for i, one in passers.ones do
      local n = passers.extras.slots[i].o.n
      if n >= 0 then table.insert(list, { n = n, key = one.key, there = one.body ~= nil }) end
    end
    return list`);
  let all;
  for (let i = 0; i < 40; i++) {
    pass(0.5);
    all = [...said()];
    if (own.every((p) => all.find((o) => o.n === PASSERS.indexOf(p))?.there)) break;
  }
  quiet();
  for (const o of all) {
    const p = PASSERS[o.n];
    if (own.includes(p)) assert.ok(o.there && o.key.startsWith(`${p.look} `), JSON.stringify(o));
    else assert.equal(o.key, p.look);
  }
  assert.equal(new Set(all.filter((o) => own.includes(PASSERS[o.n])).map((o) => o.key)).size, own.length);
});
