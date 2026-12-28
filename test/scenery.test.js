// The town as it goes to Roblox: tools/roblox/town.mjs packs the page's own town, place/scenery.luau makes it again on the server, place/shows.luau and
// place/homes.luau change in it what its people do. Is everything there that one can stand on or bump into, does it keep to what Roblox takes and what a frame may cost, and what
// happens if Roblox refuses a piece of it? How it looks: `node tools/roblox/town.mjs`, then docs/ROBLOX.md, "The town".
import assert from 'node:assert/strict';
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { hangs, railOf } from '../client/street/bando.js';
import { GEAR, SLOTS } from '../shared/gear.js';
import { Ground, MAPS } from '../shared/maps.js';
import { BANDOS, CAGE, ROOMS } from '../shared/town.js';
import { HOUSE } from '../shared/trade.js';
import { PIECES } from '../shared/wear.js';
import { WEAPON_LIST } from '../shared/weapons.js';

let town = null;
let townFolder = null;
let boardart = null;
let numbers = null;
let stage = null;
let everything = null;
let lists = null;
try {
  town = await import('../tools/roblox/town.mjs');
  ({ stage } = await import('../tools/roblox/place/stage.mjs'));
  ({ townFolder, boardart } = await import('../tools/roblox/place.mjs'));
  ({ numbers } = await import('../tools/roblox/pack.mjs'));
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
  const cost = (list) => [list.length, list.reduce((s, m) => s + m.t, 0)];
  const [pieces, triangles] = cost(meshes.filter((m) => !m.of));
  assert.ok(pieces <= 60 && triangles <= 145000, `${pieces} meshes, ${triangles} triangles in the whole town`);
  for (const m of meshes) {
    assert.ok(m.t <= 20000 && m.n <= 60000, `${m.name}: ${m.t} triangles, ${m.n} corners`);
    assert.equal(m.b.length, 16 * m.n + 6 * m.t, m.name);
    assert.ok(m.faces.every((f) => f.every((i) => i < m.n)), `${m.name}: a triangle without a corner`);
    if (m.sheet) assert.ok(table.sheets.some((s) => s.name === m.sheet), `${m.name}: no picture ${m.sheet}`);
  }
  assert.equal(new Set(meshes.map((m) => m.name)).size, meshes.length, 'every piece has a name of its own');
  assert.ok(table.sheets.length <= 6 && table.sheets.every((s) => s.px <= 1024 && (!s.glow || s.glow <= 256)));
  const { scripts } = town.packTown({ assets: {} });
  assert.ok(scripts.every(([, text]) => text.length < 200000));
  assert.equal(new Set(scripts.map(([n]) => n)).size, scripts.length);

  // What there is to choose from: every front in every stage, everything that can be had for a room, everything that can hang in it.
  const of = (name) => meshes.filter((m) => m.of === name);
  BANDOS.forEach((_, i) => [0, 1, 2, 3, 4].forEach((stage) => {
    const [n, t] = cost(of(`front-${i}-${stage}`));
    assert.ok(n > 0 && n <= 4 && t < 1000, `house ${i} in stage ${stage}: ${n} meshes, ${t} triangles`);
  }));
  for (const { key, prices } of HOUSE) prices.forEach((_, k) => assert.ok(of(`room-${key}-${k + 1}`).length, `${key} ${k + 1}`));
  const best = meshes.filter((m) => HOUSE.some((h) => m.of === `room-${h.key}-${h.prices.length}`) || m.of === 'room-shell-2' || /^room-odds/.test(m.of));
  assert.ok(cost(best)[0] <= 45 && cost(best)[1] <= 12000, `a room with everything in it: ${cost(best)}`);
  for (const g of SLOTS.flatMap((slot) => GEAR[slot].slice(1))) assert.ok(of(`gear-${g.key}`).length && table.things[g.key], g.key);
  for (const w of WEAPON_LIST) if (w.kind !== 'fists') assert.ok(table.things[w.key], w.key);
  const list = railOf(PIECES.map((p) => ({ id: p.id, color: 0 })));
  assert.ok(['face', 'side', 'pair', 'hat', 'chain'].every((how) => list.some((t) => t.how === how)));
  for (const p of PIECES.filter((q) => q.price)) {
    for (const how of { top: ['face', 'side'], legs: ['legs'], feet: ['pair'], head: ['hat'] }[['top', 'legs', 'feet', 'head'].find((slot) => railOf([{ id: p.id, color: 0 }])[0]?.how === { top: 'face', legs: 'legs', feet: 'pair', head: 'hat' }[slot])] || []) {
      assert.ok(of(`hang-${hangs(how, p.id)}`).length || of(`hang-${hangs(how, p.id)}-own`).length, `${p.key} as ${how}`);
    }
  }
});

test('whatever one can stand on or bump into is there to be seen', { skip }, () => {
  const every = all();
  const seen = (corners, c, h) => {
    let n = 0;
    for (const p of corners) if ([0, 1, 2].every((k) => Math.abs(p[k] - c[k]) < h[k] + 0.25) && ++n > 3) return true;
    return false;
  };
  const cornersOf = (test) => every.filter((m) => test(m.of || '')).flatMap((m) => m.at);
  // All rooms are one, and it lies round the middle of its floor: see place/homes.luau.
  for (const finish of [0, 1, 2]) {
    const shell = cornersOf((of) => of === `room-shell-${finish}`);
    for (const b of MAPS.town.boxes) {
      if (b.tag !== 'room') continue;
      const room = ROOMS.reduce((best, r) => (Math.hypot(r[0] - b.c[0], r[2] - b.c[2]) < Math.hypot(best[0] - b.c[0], best[2] - b.c[2]) ? r : best));
      assert.ok(seen(shell, b.c.map((v, k) => v - room[k]), b.h), `nothing is drawn of a wall at ${b.c}`);
    }
  }
  const town0 = cornersOf((of) => !of);
  for (const stage of [0, 1, 2, 3, 4]) {
    const fronts = cornersOf((of) => new RegExp(`^front-\\d-${stage}$`).test(of));
    for (const b of MAPS.town.boxes) {
      if (b.tag === 'room' || (stage && b.key !== 'bando')) continue;
      assert.ok(seen(stage ? fronts : town0, b.c, b.h) || seen(fronts, b.c, b.h), `nothing is drawn of ${b.tag} at ${b.c} in stage ${stage}`);
    }
  }
  const meshes = every.filter((m) => !m.of || /^front-\d-0$/.test(m.of));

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

/** A place with nothing but the town in it. packed: what packTown() gave, server: what runs on the server, more: folders in ServerStorage. */
const place = ({ packed = town.packTown({ assets: {} }), server = null, more = [] } = {}) => [
  thing('Workspace', 'Workspace'), thing('Players', 'Players', { CharacterAutoLoads: false }), thing('Lighting', 'Lighting'),
  thing('ReplicatedStorage', 'ReplicatedStorage', {}, [
    thing('Folder', 'Shared', {}, Object.entries(everything(lists.MODULES, lists.CLIENT)).map(([n, t]) => script('ModuleScript', n, t))),
    thing('Folder', 'Place', {}, ['parts', 'pack', 'people', 'wounds', 'body', 'scenery', 'homes', 'bronze', 'shows', 'arms', 'armoury', 'arena'].map((n) => script('ModuleScript', n, own(n)))),
  ]),
  thing('ServerStorage', 'ServerStorage', {}, [townFolder(packed), ...more]),
  thing('ServerScriptService', 'ServerScriptService', {}, [script('Script', 'Server', server ?? `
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
  for (let i = 0; i < 160 && !st.get('return #MOCK.printed > 0'); i++) st.run('MOCK.pass(0.5)');
  st.run('MOCK.pass(0.5)');
  assert.deepEqual(st.errors(), []);
  assert.deepEqual(st.get('return MOCK.printed'), ['server: built']);
  assert.equal(st.get('return #WORLD.workspace.Camlock:GetChildren()'), town.saved().table.meshes.filter((m) => !m.of).length);
  assert.equal(boxes(), 1, 'of the boxes nothing is left but the folder of what changes');
  // Houses that have been done up and what is in the rooms follow later; until then every front is one that nobody has touched.
  st.run('local JS = MOCK.town.JS; MOCK.town.arena:tell({ houses = JS.list(0, 0, 0, 0, 0, 3, 0, 0) })');
  const fronts = () => st.get('local list = {}; for _, p in WORLD.workspace.town.Shows.Fronts:GetDescendants() do if p:IsA("MeshPart") then table.insert(list, p.Name) end end; return list').filter((n) => / picture$/.test(n));
  assert.ok(fronts().length === 8 && fronts().every((n) => /-0 picture$/.test(n)), fronts().join());
  for (let i = 0; i < 160 && !st.get('return MOCK.server.game:GetService("ServerStorage"):FindFirstChild("Town") == nil'); i++) st.run('MOCK.pass(0.5)');
  st.run('MOCK.pass(0.5)');
  assert.ok(st.get('return MOCK.server.game:GetService("ServerStorage"):FindFirstChild("Town") == nil'), 'nobody needs its numbers any more');
  assert.ok(fronts().includes('front-5-3 picture'), fronts().join());
  st.run('local JS = MOCK.town.JS; MOCK.town.arena:tell({ houses = JS.list(0, 0, 0, 0, 0, 0, 0, 0) })');
  assert.equal(st.get('return #WORLD.game:GetService("ReplicatedStorage").CamlockPieces:GetChildren() + #WORLD.game:GetService("ReplicatedStorage").CamlockRest:GetChildren()'), new Set([...town.saved().table.meshes.filter((m) => m.of).map((m) => m.of), ...Object.keys(town.saved().table.things).map((k) => `gear-${k}`)]).size);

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

  // Eight houses as far as each has come.
  const shown = (from) => st.get(`local list = {}; for _, f in WORLD.workspace.town.Shows.${from}:GetChildren() do for _, p in f:GetChildren() do table.insert(list, f.Name .. ": " .. p.Name) end end; return list`);
  const does = (what) => st.run(`local JS = MOCK.town.JS; MOCK.town.arena:tell({ ${what} })`);
  assert.equal(shown('Fronts').filter((n) => /-0 picture$/.test(n)).length, 8, 'boarded up, all of them');
  does('houses = JS.list(0, 0, 4, 0, 1, 0, 0, 0)');
  assert.deepEqual(shown('Fronts').filter((n) => / picture$/.test(n) && !/-0 /.test(n)), ['front 2: front-2-4 picture', 'front 4: front-4-1 picture']);
  assert.equal(st.get('return #WORLD.workspace.town.Shows.Fronts:GetChildren()'), 8);

  // One room for everybody who is under the street: it is wherever one is oneself.
  const where = (name) => st.get(`for _, p in WORLD.workspace.town.Shows.Room:GetDescendants() do if p.Name == "${name}" then return { p.Position.X * ${STUD}, p.Position.Y * ${STUD}, p.Position.Z * ${STUD} } end end`);
  const go = (n) => {
    const [x, y, z] = ROOMS[n];
    st.run(`local e = MOCK.town.eye; e[0], e[1], e[2] = ${x + 1.2}, ${y + 1.7}, ${z - 0.8}; MOCK.pass(0.1)`);
  };
  const first = where('room-shell-0 brick');
  for (const n of [11, 3, 0]) {
    go(n);
    where('room-shell-0 brick').forEach((v, k) => assert.ok(Math.abs(v - first[k] - ROOMS[n][k] + ROOMS[0][k]) < 0.01, `room ${n}`));
  }

  // Bare at first, then with what has been bought for it, with one's own things on the rack and one's own clothes on the rail.
  assert.ok(!shown('Room').some((n) => /rack|rail/.test(n)) && shown('Room').some((n) => n.startsWith('door: room-door-0')));
  const mine = { house: 'JS.list(3, 2, 1, 0, 0, 1)', stash: 'JS.list("knife", "vest", "pike")', wardrobe: `JS.list(${['puffer', 'cap'].map((cut) => `{ id = ${PIECES.find((p) => p.cut === cut && p.price).id}, color = 3 }`)})` };
  does(`room = { house = ${mine.house}, stash = ${mine.stash}, wardrobe = ${mine.wardrobe}, color = 2 }`);
  const there = shown('Room');
  for (const name of ['door: room-door-3', 'shelves: room-shelves-2', 'bed: room-bed-1', 'sofa: room-sofa-1', 'shell: room-shell-1', 'rail: room-rail', 'rail: hang-face-puffer', 'rail: hang-hat-cap', 'rack: knife', 'rack: pike', 'rack: gear-vest']) {
    assert.ok(there.some((n) => n.startsWith(name)), `${name} is not among ${there.join(', ')}`);
  }
  assert.ok(!there.some((n) => /-0 /.test(n) && /door|bed|sofa|shell/.test(n)), 'and what was there before is gone');
  // They hang on the western wall, between floor and ceiling, whatever the room.
  const inRoom = (n) => st.get(`local list = {}
    for _, p in WORLD.workspace.town.Shows.Room.rack:GetDescendants() do
      if p:IsA("BasePart") then table.insert(list, { p.Name, p.Position.X * ${STUD}, p.Position.Y * ${STUD}, p.Position.Z * ${STUD} }) end
    end
    return list`).map(([name, x, y, z]) => [name, x - ROOMS[n][0], y - ROOMS[n][1], z - ROOMS[n][2]]);
  for (const n of [0, 9]) {
    go(n);
    for (const [name, x, y, z] of inRoom(n)) assert.ok(x > -3.45 && x < -2.7 && y > 0 && y < 2.6 && Math.abs(z) < 2.5, `${name} in room ${n} is at ${[x, y, z].map((v) => v.toFixed(2))}`);
  }
  // Somebody else's room: nothing of ours.
  does('room = { house = JS.list(), stash = JS.list(), wardrobe = JS.list(), color = 2 }');
  assert.ok(!shown('Room').some((n) => /rack:|rail:/.test(n)));

  // The plinth: the fox, until somebody has earned it.
  const plinth = () => st.get('local list = {}; for _, f in WORLD.workspace.town.Shows:GetChildren() do if string.sub(f.Name, 1, 6) == "statue" then table.insert(list, f.Name) end end; return list');
  assert.deepEqual(plinth(), ['statue-fox']);
  does('statue = { name = "Hodan", color = 3, hat = 0, skin = 4, w = 1, kit = JS.list(0, 0, 0, 0), outfit = JS.list() }');
  assert.deepEqual(plinth(), ['statue-base']);
  assert.ok(st.get('for _, x in WORLD.workspace.town.Shows["statue-base"]:GetDescendants() do if x:IsA("TextLabel") and x.Text == "Hodan" then return true end end return false'));
  does('statue = false');
  assert.deepEqual(plinth(), ['statue-fox']);
  assert.deepEqual(st.errors(), []);
  assert.deepEqual(st.get('return MOCK.warnings'), []);
});

test('what shines, has holes or fades shows as it should with the beta feature of Studio and without it, and nobody waits long for the town', { skip }, async () => {
  const kinds = new Map(town.saved().table.meshes.map((m) => [m.name, m.kind]));
  const AS = { shine: ['Opaque', 0, false], holes: ['Transparency', 0, true], soft: ['Transparency', 0.02, true] }; // AlphaMode, how clear the part is, seen from both sides
  // As slow as others have measured it in Studio; without the feature once on a machine with little room for pictures and once on one with next to none.
  for (const { mixed, room } of [{ mixed: true }, { mixed: false, room: 12 }, { mixed: false, room: 0.2 }]) {
    const st = await stage(place(), { mixed, room, slow: true });
    st.run('WORLD = MOCK.join({ name = "Ali", display = "Ali" })');
    const wait = (what, limit) => {
      let s = 0;
      for (; s < limit && !st.get(`return ${what}`); s++) st.run('MOCK.pass(1)');
      assert.ok(s < limit, `${s} s in vain for ${what}`);
      return s;
    };
    wait('WORLD.workspace.town and #WORLD.workspace.town:GetChildren() == 1', 20);
    const looks = (where) => st.get(`local list = {}
      for _, p in ${where}:GetDescendants() do
        if p:IsA("MeshPart") then
          local x = p:FindFirstChildOfClass("SurfaceAppearance")
          table.insert(list, { name = p.Name, clear = p.Transparency, both = p.DoubleSided == true, own = p.TextureContent ~= nil, look = x and x.AlphaMode.Name, glow = x and x.EmissiveStrength,
            mask = x and x.EmissiveMaskContent ~= nil, from = x and x.ColorMapContent.SourceType.Name })
        end
      end
      return list`).filter((l) => AS[kinds.get(l.name)]);
    const right = (where, least) => {
      const list = looks(where);
      assert.ok(list.length >= least, `${list.length} in ${where}`);
      for (const l of list) {
        const [look, clear, both] = AS[kinds.get(l.name)];
        assert.deepEqual([l.look, l.clear, l.both, l.glow, l.mask, l.from], [look, clear, both, 0.8, true, mixed ? 'Opaque' : 'Object'], `${where} ${l.name}`);
      }
    };
    st.run('MOCK.pass(4)');
    if (room === 0.2) {
      // Then windows stay dark, and what one should see through is not there at all; everything else is.
      for (const l of looks('WORLD.workspace.Camlock')) assert.deepEqual([l.look, l.clear, l.own], kinds.get(l.name) === 'shine' ? [undefined, 0, true] : [undefined, 1, false], l.name);
      assert.deepEqual(st.errors(), []);
      const said = st.get('return MOCK.warnings');
      assert.ok(said.length === 12 && said.every((w) => /Camlock without its (lights|soft shadows|leaves and wire) in the \w+: .*no room for another picture/.test(w)), said.join('\n'));
      continue;
    }
    right('WORLD.workspace.Camlock', 12);
    // The other pieces to choose from, and the copies that stand in the streets already.
    wait('WORLD.game:GetService("ReplicatedStorage"):FindFirstChild("CamlockRest") ~= nil', 30);
    st.run('MOCK.pass(1)');
    right('WORLD.game:GetService("ReplicatedStorage").CamlockRest', 40);
    right('WORLD.game:GetService("ReplicatedStorage").CamlockPieces', 2);
    right('WORLD.workspace.town', 2);
    assert.deepEqual([st.errors(), st.get('return MOCK.warnings')], [[], []]);
  }
});

test('Roblox refuses a piece of it: everybody goes on among the boxes', { skip }, async () => {
  const st = await stage(place(), { refuse: { CreateDataModelContentAsync: true } });
  st.run('WORLD = MOCK.join({ name = "Ali", display = "Ali" })');
  for (let i = 0; i < 160 && !st.get('return #MOCK.printed > 0'); i++) st.run('MOCK.pass(0.5)');
  assert.deepEqual(st.errors(), []);
  assert.match(st.get('return MOCK.printed')[0], /stays plain: .*StorageLimitExceeded/);
  assert.ok(st.get('return WORLD.workspace:FindFirstChild("Camlock") == nil and #WORLD.workspace.town:GetChildren() > 200'));
});

test('published once, piece by piece, the town and the pictures of the boards are nothing but numbers in the place, and it looks the same', { skip }, async () => {
  // A small town: one piece of each kind in the west, a front and something for a room.
  const folder = mkdtempSync(path.join(tmpdir(), 'town-'));
  try {
    const { table } = town.saved();
    const seen = new Set();
    const meshes = table.meshes.filter((m) => {
      const kind = /^front-0-0|^room-bed-1/.test(m.of || '') ? m.name : !m.of && [null, 'west'].includes(m.sheet) && m.kind;
      return kind && !seen.has(kind) && seen.add(kind);
    });
    assert.ok(new Set(meshes.map((m) => m.kind)).size === 10, [...seen].join());
    const sheets = table.sheets.filter((s) => meshes.some((m) => m.sheet === s.name));
    writeFileSync(path.join(folder, 'table.json'), JSON.stringify({ ...table, meshes, sheets, things: {} }));
    for (const f of ['meshes.bin', ...sheets.flatMap((s) => [`${s.name}.png`, `${s.name}-glow.png`])]) copyFileSync(path.join(town.FOLDER, f), path.join(folder, f));

    const publish = async (assets, trouble) => {
      const st = await stage([...place({ packed: town.packTown({ folder, assets }), server: own('publish') })].map((t) => (t.name === 'ReplicatedStorage'
        ? { ...t, kids: t.kids.map((k) => (k.name === 'Place' ? { ...k, kids: [...k.kids, script('ModuleScript', 'boardart', boardart(assets))] } : k)) } : t)), { studio: true, first: 100000000000000 + 1000 * Object.keys(assets).length });
      st.run(`local n = 0 MOCK.refuse.CreatePlatformContentAsync = function(name) n += 1 ${trouble} end`);
      for (let i = 0; i < 200 && !/published now/.test(st.get('return MOCK.printed').at(-1) || ''); i++) st.run('MOCK.pass(0.5)');
      assert.deepEqual(st.errors(), []);
      return { names: st.get('return MOCK.published'), log: st.get('return MOCK.printed').join('\n') };
    };
    // The line breaks off after five, and the second evening brings the rest.
    const one = await publish({}, 'if n > 5 then return { Code = "NotAllowed", Reason = "Quota" } end');
    const half = numbers(one.log);
    assert.equal(half.count, 5);
    const two = await publish(half.all, '');
    const { all } = numbers(two.log, half.all);
    const names = [...one.names, ...two.names];
    assert.equal(names.length, meshes.length + sheets.length * 2 + 1, names.join());
    assert.equal(new Set(names).size, names.length, 'nothing twice');
    assert.ok(names.includes('London small pictures') && names.includes('London town picture west glow') && names.includes(`London town ${meshes[0].name}`), names.join());
    assert.match((await publish(all, '')).log, /^server: 0 published now, 2 models had all their numbers before, 0 not published\.$/);

    // Nothing is packed any more: neither meshes nor pictures, nor the sheet of the boards.
    const was = town.packTown({ folder, assets: {} });
    const now = town.packTown({ folder, assets: all });
    assert.deepEqual(now.scripts.map(([n]) => n), ['index']);
    assert.ok(now.scripts[0][1].length < 20000 && !/pieces/.test(now.scripts[0][1]));
    assert.deepEqual(now.looks.map((l) => l.name).sort(), ['west holes', 'west shine', 'west soft'].concat(sheets.filter((s) => s.name !== 'west').flatMap((s) => [...new Set(meshes.filter((m) => m.sheet === s.name && m.kind !== 'picture').map((m) => `${s.name} ${m.kind}`))])).sort());
    const art = boardart(all);
    assert.ok(art.length < 20000 && /^local Art = \{ id = "rbxassetid:\/\/\d+", key = "\w+" \}$/m.test(art) && /^local SHEET = ""$/m.test(art));
    assert.ok(boardart({}).length > 50000);

    // Built from the numbers alone it is the same town, and no player's machine has to make a look for itself.
    const built = async (packed, before) => {
      const st = await stage(place({ packed, more: [{ ...townFolder(was), name: 'Old' }], server: `
        task.wait()
        local Place, Store = game:GetService("ReplicatedStorage").Place, game:GetService("ServerStorage")
        local Pack, Scenery = require(Place.pack), require(Place.scenery)
        ${before}
        local folder, wrong = Scenery.build(Store.Town, workspace)
        print(if folder then "built" else wrong)` }), {});
      for (let i = 0; i < 200 && st.get('return MOCK.server.game:GetService("ServerStorage"):FindFirstChild("Town") ~= nil'); i++) st.run('MOCK.pass(0.5)');
      assert.deepEqual([st.errors(), st.get('return MOCK.warnings'), st.get('return MOCK.printed')], [[], [], ['server: built']]);
      return st.get(`local list, RS = {}, MOCK.server.game:GetService("ReplicatedStorage")
        -- The colours of all corners in one number: the lamplight lies in them.
        local function colours(part)
          local b, sum = MOCK.tinted(part), 0
          for i = 0, (if b then buffer.len(b) else 0) - 1 do sum = (sum * 31 + buffer.readu8(b, i)) % 2 ^ 32 end
          return sum
        end
        for _, where in { MOCK.server.workspace.Camlock, RS.CamlockPieces, RS.CamlockRest } do
          for _, p in where:GetDescendants() do
            if p:IsA("MeshPart") then
              local x = p:FindFirstChildOfClass("SurfaceAppearance")
              list[p.Name] = { size = { p.Size.X, p.Size.Y, p.Size.Z }, at = { p.Position.X, p.Position.Y, p.Position.Z }, stuff = p.Material.Name, clear = p.Transparency, both = p.DoubleSided == true, colours = colours(p), from = p.MeshContent.SourceType.Name,
                picture = p.TextureContent and p.TextureContent.SourceType.Name, look = x and { x.AlphaMode.Name, x.EmissiveStrength, x.ColorMapContent.SourceType.Name, x.EmissiveMaskContent.SourceType.Name } }
            end
          end
        end
        return { list = list, bare = MOCK.server.workspace.Camlock:GetAttribute("bare") == true, sheets = RS:FindFirstChild("CamlockSheets") ~= nil }`);
    };
    const a = await built(was, '');
    const b = await built(now, `
      local old, new = Pack.open(Store.Old), Pack.open(Store.Town)
      for i, what in new.index.meshes do MOCK.asset(what.id, Scenery.mesh(old, old.index.meshes[i])) end
      for name, sheet in new.index.sheets do
        local before = old.index.sheets[name]
        MOCK.asset(sheet.id, Pack.picture(before.px, Pack.read(old, before)))
        MOCK.asset(sheet.glow.id, Pack.picture(before.glow.px, Pack.read(old, before.glow)))
      end`);
    assert.deepEqual([a.bare, a.sheets, b.bare, b.sheets], [true, true, false, false]);
    assert.deepEqual(Object.keys(b.list).sort(), meshes.map((m) => m.name).sort());
    for (const m of meshes) {
      const [old, neu] = [a.list[m.name], b.list[m.name]];
      for (const k of ['size', 'at']) neu[k].forEach((v, i) => assert.ok(Math.abs(v - old[k][i]) < 1e-3, `${m.name}: ${k}`));
      assert.deepEqual([neu.stuff, neu.both, neu.colours, neu.from], [old.stuff, old.both, old.colours, 'Uri'], m.name);
      assert.ok(old.colours > 0, m.name);
      if (m.kind === 'picture') assert.equal(neu.picture, 'Uri');
      const looks = { shine: ['Opaque', 0], holes: ['Transparency', 0], soft: ['Transparency', 0.02] }[m.kind];
      assert.deepEqual([neu.look, neu.clear], looks ? [[looks[0], 0.8, 'Uri', 'Uri'], looks[1]] : [undefined, 0], m.name);
    }
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});
