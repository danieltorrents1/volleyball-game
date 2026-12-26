// The town as it goes to Roblox: tools/roblox/town.mjs packs the page's own town, place/scenery.luau makes it again on the server, place/shows.luau changes
// in it what its people do. Is everything there that one can stand on or bump into, does it keep to what Roblox takes and what a frame may cost, and what
// happens if Roblox refuses a piece of it? How it looks: `node tools/roblox/town.mjs`, then docs/ROBLOX.md, "The town".
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Ground, MAPS } from '../shared/maps.js';
import { CAGE, ROOMS } from '../shared/town.js';

let town = null;
let stage = null;
let everything = null;
let lists = null;
try {
  town = await import('../tools/roblox/town.mjs');
  ({ stage } = await import('../tools/roblox/place/stage.mjs'));
  ({ everything, ...lists } = await import('../tools/roblox/translate.mjs'));
} catch (e) {
  if (e.code !== 'ERR_MODULE_NOT_FOUND') throw e; // `npm install` in tools/roblox has not been run
}
const skip = !stage && 'needs npm install in tools/roblox';
const STUD = 0.28;

/** Every mesh with its corners in metres and its triangles. */
const all = () => {
  const { table, bytes } = town.saved();
  return table.meshes.map((m) => {
    const b = bytes(m);
    const at = Array.from({ length: m.n }, (_, i) => [0, 1, 2].map((k) => (b.readUInt16LE((k * m.n + i) * 2) + m.low[k]) * m.grid * STUD));
    return { ...m, b, at, faces: Array.from({ length: m.t }, (_, i) => [0, 2, 4].map((o) => b.readUInt16LE(16 * m.n + i * 6 + o))) };
  });
};

test('it keeps to what Roblox takes and to what a frame may cost', { skip }, () => {
  const { table } = town.saved();
  const meshes = all();
  assert.ok(meshes.length <= 60, `${meshes.length} meshes`);
  const triangles = meshes.reduce((s, m) => s + m.t, 0);
  assert.ok(triangles <= 145000, `${triangles} triangles in the whole town`);
  for (const m of meshes) {
    assert.ok(m.t <= 20000 && m.n <= 60000, `${m.name}: ${m.t} triangles, ${m.n} corners`);
    assert.equal(m.b.length, 16 * m.n + 6 * m.t, m.name);
    assert.ok(m.faces.every((f) => f.every((i) => i < m.n)), `${m.name}: a triangle without a corner`);
    if (m.sheet) assert.ok(table.sheets.some((s) => s.name === m.sheet), `${m.name}: no picture ${m.sheet}`);
  }
  assert.equal(new Set(meshes.map((m) => m.name)).size, meshes.length, 'every piece has a name of its own');
  assert.ok(table.sheets.length <= 5 && table.sheets.every((s) => s.px <= 1024 && (!s.glow || s.glow <= 256)));
  const scripts = town.packTown();
  assert.ok(scripts.every(([, text]) => text.length < 200000));
  assert.equal(new Set(scripts.map(([n]) => n)).size, scripts.length);
});

test('whatever one can stand on or bump into is there to be seen', { skip }, () => {
  const meshes = all();
  const corners = meshes.flatMap((m) => m.at);
  const seen = (c, h) => {
    let n = 0;
    for (const p of corners) if ([0, 1, 2].every((k) => Math.abs(p[k] - c[k]) < h[k] + 0.25) && ++n > 3) return true;
    return false;
  };
  for (const b of MAPS.town.boxes) {
    // All rooms are one: see Shows:look().
    const room = b.tag === 'room' ? ROOMS.reduce((best, r) => (Math.hypot(r[0] - b.c[0], r[2] - b.c[2]) < Math.hypot(best[0] - b.c[0], best[2] - b.c[2]) ? r : best)) : null;
    const c = room ? b.c.map((v, k) => v - room[k] + ROOMS[0][k]) : b.c;
    assert.ok(seen(c, b.h), `nothing is drawn of ${b.tag} at ${b.c}`);
  }

  // No hole in the ground: under every spot on which the rules let somebody stand there is something, at the height at which they stand.
  const cell = 2;
  const grid = new Map();
  for (const m of meshes) {
    for (const f of m.faces) {
      const [a, b, c] = f.map((i) => m.at[i]);
      const up = Math.abs((b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]));
      if (up < 1e-6) continue;
      for (let x = Math.floor(Math.min(a[0], b[0], c[0]) / cell); x <= Math.floor(Math.max(a[0], b[0], c[0]) / cell); x++) {
        for (let z = Math.floor(Math.min(a[2], b[2], c[2]) / cell); z <= Math.floor(Math.max(a[2], b[2], c[2]) / cell); z++) {
          const key = `${x},${z}`;
          if (!grid.has(key)) grid.set(key, []);
          grid.get(key).push([a, b, c]);
        }
      }
    }
  }
  const heights = (x, z) => (grid.get(`${Math.floor(x / cell)},${Math.floor(z / cell)}`) || []).flatMap(([a, b, c]) => {
    const d = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]);
    const u = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / d;
    const v = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / d;
    return u < -1e-3 || v < -1e-3 || u + v > 1.001 ? [] : [u * a[1] + v * b[1] + (1 - u - v) * c[1]];
  });
  const ground = new Ground(MAPS.town);
  ground.at(0);
  const inside = (p) => ground.boxes.some((b) => ['ax', 'ay', 'az'].every((k, i) => Math.abs((p[0] - b.c[0]) * b[k][0] + (p[1] - b.c[1]) * b[k][1] + (p[2] - b.c[2]) * b[k][2]) < b.h[i]));
  let spots = 0;
  const holes = [];
  for (let x = -51.3; x < 52; x += 0.97) {
    for (let z = -41.3; z < 42; z += 0.97) {
      const y = ground.floor(x, z, 2.2)?.y ?? -9;
      if (y < -0.5 || y > 0.8 || inside([x, y + 0.9, z])) continue; // the canal, counters and cars, and what is inside a house
      spots++;
      if (!heights(x, z).some((h) => Math.abs(h - y) < 0.12)) holes.push([x.toFixed(1), y.toFixed(2), z.toFixed(1)]);
    }
  }
  assert.ok(spots > 3000, `${spots} spots`);
  assert.ok(holes.length < spots * 0.004, `${holes.length} of ${spots} spots without ground: ${holes.slice(0, 12).join(' | ')}`);
});

// ---------------------------------------------------------------- on the stand-in for Roblox

const thing = (cls, name, props = {}, kids = []) => ({ class: cls, name, props, kids });
const script = (cls, name, source) => thing(cls, name, { Source: source });
const own = (name) => readFileSync(new URL(`../tools/roblox/place/${name}.luau`, import.meta.url), 'utf8');

/** A place with nothing but the town in it. */
const place = () => [
  thing('Workspace', 'Workspace'), thing('Players', 'Players', { CharacterAutoLoads: false }), thing('Lighting', 'Lighting'),
  thing('ReplicatedStorage', 'ReplicatedStorage', {}, [
    thing('Folder', 'Shared', {}, Object.entries(everything(lists.MODULES, lists.CLIENT)).map(([n, t]) => script('ModuleScript', n, t))),
    thing('Folder', 'Place', {}, ['parts', 'pack', 'scenery', 'shows', 'arms', 'armoury', 'arena'].map((n) => script('ModuleScript', n, own(n)))),
  ]),
  thing('ServerStorage', 'ServerStorage', {}, [thing('Folder', 'Town', {}, town.packTown().map(([n, t]) => script('ModuleScript', n, t)))]),
  thing('ServerScriptService', 'ServerScriptService', {}, [script('Script', 'Server', `
    local Scenery = require(game:GetService("ReplicatedStorage").Place.scenery)
    local folder, wrong = Scenery.build(game:GetService("ServerStorage").Town, workspace)
    print(if folder then "built" else "stays plain: " .. wrong)`)]),
  thing('StarterPlayer', 'StarterPlayer', {}, [thing('StarterPlayerScripts', 'StarterPlayerScripts', {}, [script('LocalScript', 'Client', `
    local RS = game:GetService("ReplicatedStorage")
    local JS = require(RS.Shared.runtime)
    local arena = require(RS.Place.arena).new(require(RS.Shared.maps).MAPS.town, workspace)
    local Parts = require(RS.Place.parts)
    local told, eye = {}, { [0] = 0, 2, 12 }
    local view = { t = 0, time = 0, ground = { boxes = JS.list() }, pads = JS.list(), doners = JS.list() }
    game:GetService("RunService").PreRender:Connect(function(dt)
      view.time += dt
      arena:open(eye)
      arena:update(view)
      Parts.flush()
    end)
    MOCK.town = { arena = arena, eye = eye, JS = JS }`)])]),
];

test('it is built on the server, comes to the players in one go and takes the place of the boxes; the Cage and the walls show what people do', { skip }, async () => {
  const st = await stage(place());
  st.run('WORLD = MOCK.join({ name = "Ali", display = "Ali" })');
  st.run('MOCK.pass(0.4)');
  const boxes = () => st.get('return #WORLD.workspace.town:GetChildren()');
  const plain = boxes();
  assert.ok(plain > 200, `${plain} boxes until the town is here`);
  for (let i = 0; i < 40 && !st.get('return #MOCK.printed > 0'); i++) st.run('MOCK.pass(0.5)');
  st.run('MOCK.pass(0.5)');
  assert.deepEqual(st.errors(), []);
  assert.deepEqual(st.get('return MOCK.printed'), ['server: built']);
  assert.equal(st.get('return #WORLD.workspace.Camlock:GetChildren()'), town.saved().table.meshes.length);
  assert.equal(boxes(), 1, 'of the boxes nothing is left but the folder of what changes');
  assert.ok(st.get('return MOCK.server.game:GetService("ServerStorage"):FindFirstChild("Town") == nil'), 'nobody needs its numbers any more');

  // The gates bang shut, two metres towards each other, and are pushed open again.
  const gate = (i) => st.get(`return WORLD.workspace.Camlock["cage-gate${i} picture"].Position.X * ${STUD}`);
  const open = [gate(0), gate(1)];
  const tell = (cage, walls = '') => st.run(`local JS = MOCK.town.JS; MOCK.town.arena:tell({ cage = { list = JS.list(), open = JS.list(), champ = { name = "Priya", color = 2, look = 1, skin = 2, run = 3 }, ${cage} }, ${walls} })`);
  const BOUT = 'phase = "fight", kind = 1, left = 42, won = -1, purse = 40, show = false, crowd = 7, a = { id = 1, name = "Ali", color = 1, run = 0 }, b = { id = 2, name = "Zaynab", color = 3, run = 2 }';
  tell('shut = false');
  st.run('MOCK.pass(0.2)');
  assert.deepEqual([gate(0), gate(1)], open, 'whoever has only just arrived sees them as they are');
  tell(`shut = true, on = { ${BOUT} }`);
  st.run('MOCK.pass(3)');
  [1, -1].forEach((way, i) => assert.ok(Math.abs(gate(i) - open[i] - way * CAGE.gap) < 0.01, `gate ${i} went from ${open[i]} to ${gate(i)}`));

  // The board over the gate, on all four faces: who fights, for what and how long still. Then who holds the Cage.
  const words = () => st.get(`local list = {}
    for _, part in WORLD.workspace.town.Shows:GetChildren() do
      if part.Name == "board" then
        for _, gui in part:GetChildren() do
          local said = {}
          local function read(at)
            for _, x in at:GetChildren() do
              if x:IsA("TextLabel") and x.Text ~= "" then table.insert(said, x.Text) end
              if not x:IsA("GuiObject") or x.Visible then read(x) end
            end
          end
          read(gui)
          table.insert(list, table.concat(said, "|"))
        end
      end
    end
    return list`);
  for (const w of ['ALI', 'ZAYNAB', '0:42', '40 Ps', 'Holds the Cage: Priya', '3 in a row']) assert.ok(words().length === 4 && words().every((t) => t.split('|').includes(w)), `${w} on ${words()[0]}`);
  tell('shut = false');
  st.run('MOCK.pass(4)');
  assert.deepEqual([gate(0), gate(1)].map((x) => x.toFixed(3)), open.map((x) => x.toFixed(3)), 'and open again');
  assert.ok(words().every((t) => t.includes('PRIYA') && !t.includes('ALI') && t.includes('WHO WANTS IT? STEP UP AT THE GATE')), words()[0]);

  // A crew has painted a wall, and has it no longer.
  const walls = () => st.get('local list = {}; for _, p in WORLD.workspace.town.Shows:GetChildren() do if string.sub(p.Name, 1, 4) == "wall" then table.insert(list, p.Name) end end; return list');
  tell('shut = false', 'walls = { market = { name = "Amina", crew = JS.list(0, 1), color = 4 } }');
  assert.deepEqual(walls(), ['wall market']);
  tell('shut = false', 'walls = {}');
  assert.deepEqual(walls().length, 0);

  // One room for everybody who is under the street: it is wherever one is oneself.
  const room = () => st.get(`local p = WORLD.workspace.Camlock["under flat"].Position; return { p.X * ${STUD}, p.Y * ${STUD}, p.Z * ${STUD} }`);
  const first = room();
  for (const n of [11, 3, 0]) {
    const [x, y, z] = ROOMS[n];
    st.run(`local e = MOCK.town.eye; e[0], e[1], e[2] = ${x + 1.2}, ${y + 1.7}, ${z - 0.8}; MOCK.pass(0.1)`);
    room().forEach((v, k) => assert.ok(Math.abs(v - first[k] - ROOMS[n][k] + ROOMS[0][k]) < 0.01, `room ${n}`));
  }
  assert.deepEqual(st.errors(), []);
  assert.deepEqual(st.get('return MOCK.warnings'), []);
});

test('Roblox refuses a piece of it: everybody goes on among the boxes', { skip }, async () => {
  const st = await stage(place(), { refuse: { CreateDataModelContentAsync: true } });
  st.run('WORLD = MOCK.join({ name = "Ali", display = "Ali" })');
  for (let i = 0; i < 40 && !st.get('return #MOCK.printed > 0'); i++) st.run('MOCK.pass(0.5)');
  assert.deepEqual(st.errors(), []);
  assert.match(st.get('return MOCK.printed')[0], /stays plain: .*StorageLimitExceeded/);
  assert.ok(st.get('return WORLD.workspace:FindFirstChild("Camlock") == nil and #WORLD.workspace.town:GetChildren() > 200'));
});
