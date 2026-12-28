// The real people and weapons of the place beside those of the page: the only proof there is without Studio that both look the same.
// Everything runs as it would on Roblox, in the real Luau, on the stand-in (mock.luau and mock-meshes.luau): the server makes the meshes
// out of the packed numbers, a player's machine poses them; what comes out is drawn here with the page's own light.
//
//   node tools/roblox/place/beside.mjs <out.png> [scene]     scenes: fight, faces, cuts, far, arms, clothes
//
// test/pack.test.js uses the same functions to compare every corner. Needs `npm install` in tools/roblox, and Playwright for the picture.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Lua } from '@luau-rs/luau';
import { HATS, PART } from '../../../shared/constants.js';
import { BONES, figure, newFigure } from '../../../shared/figure.js';
import { SKELETON } from '../../../shared/skeleton.js';
import { WEAPON_LIST } from '../../../shared/weapons.js';
import { PIECES, outfitFrom, outfitOf, packOutfit, seen as shown } from '../../../shared/wear.js';
import { HALVES } from '../../../client/render/people/halves.js';
import { ease } from '../../../client/render/people/sleeves.js';
import { scene } from '../../figure-scenes.js';
import { STUD, pack } from '../pack.mjs';
import { looksFolder } from '../place.mjs';
import { packWear } from '../tailor.mjs';
import { MODULES, everything } from '../translate.mjs';
import { HEAD, REFERENCE, decoders, meshes, stand } from './stage.mjs';

export { meshes };

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..', '..', '..');
const own = (name) => readFileSync(path.join(HERE, `${name}.luau`), 'utf8');

// ---------------------------------------------------------------- the place

let shared = null;
/** What the real people need of the rules in Luau, with the sleeves and the painter of cuts on top. No more than that, so that nothing half done elsewhere stops this. */
const WANTED = ['constants', 'figure', 'gear', 'grip', 'injury', 'landing', 'math3', 'rig', 'skeleton', 'touch', 'weapons', 'wear', 'wounds'];
export function modules() {
  if (!shared) {
    shared = everything(MODULES.filter((m) => WANTED.includes(path.basename(m, '.js'))), ['client/render/people/sleeves.js', 'client/render/blood/brush.js', 'tools/people/flesh.mjs']);
  }
  return shared;
}

/**
 * A place with nothing in it but the models. o: as for pack() in pack.mjs, and gore, refuse: names of calls that Roblox refuses,
 * script: what the server runs instead of Pack.serve(), old: what pack() gave before, as ServerStorage.Old, first: the number that the
 * next published asset gets, outfits: [{ hat: number, wear: ten numbers }], what people have on that no look comes in (tailor.luau makes it). Returns { lua, run, get, scripts, looks, note }: run(code) runs Luau, in which
 * MOCK is the stand-in and WORLD the only player's machine; get(code) brings back what it returns.
 */
export async function open({ gore = 'real', refuse = [], script = 'require(game:GetService("ReplicatedStorage").Place.pack).serve()', studio = false, player = true, first, old = null, outfits = [], ...o } = {}) {
  const packed = await pack({ assets: {}, ...o });
  if (outfits.length) {
    const files = outfits.flatMap(({ hat, wear }) => [`face-${HATS[hat].key}`, ...(wear ? shown([0, 1, 2, 3, 4].map((i) => ({ id: wear[i * 2], color: wear[i * 2 + 1] }))) : outfitOf(hat)).map((p) => PIECES[PIECES[p.id].way].key)]);
    packed.scripts.push(...(await packWear({ only: ['hands', ...files], px: o.px })).scripts);
    script = `local P = game:GetService("ReplicatedStorage").Place
      local L = require(game:GetService("ReplicatedStorage").Shared.runtime).list
      task.spawn(require(P.tailor).serve, function() return { ${outfits.map(({ hat, wear }) => `{ ${hat}, ${lit(wear)} }`).join(', ')} } end)
      ${script}`;
  }
  const lua = await Lua.create();
  const load = (text, name) => { try { return lua.load(text, { name: `=${name}` }); } catch (e) { throw new Error(`${name}: ${e.message}`); } };
  const part = (cls, name, kids = [], source = null) => ({ class: cls, name, props: {}, kids, ...(source === null ? {} : { run: load(HEAD + source, name) }) });
  const module = ([name, source]) => part('ModuleScript', name, [], source);
  const tree = [
    part('ReplicatedStorage', 'ReplicatedStorage', [
      part('Folder', 'Shared', Object.entries(modules()).map(module)),
      part('Folder', 'Place', ['parts', 'pack', 'people', 'arms', 'wounds', 'body', 'armoury', ...(outfits.length ? ['tailor', 'glass', 'shade', 'folk'] : [])].map((n) => module([n, own(n)]))),
      part('Folder', 'Pack', packed.scripts.filter(([, , side]) => side === 'all').map(module)),
      ...(packed.looks.length ? [looksFolder(packed.looks)] : []),
    ]),
    part('ServerStorage', 'ServerStorage', [...(old ? [part('Folder', 'Old', old.scripts.map(module))] : []), part('Folder', 'Pack', packed.scripts.filter(([, , side]) => side === 'server').map(module))]),
    part('ServerScriptService', 'ServerScriptService', script ? [part('Script', 'Models', [], script)] : []),
    part('StarterPlayer', 'StarterPlayer', [part('StarterPlayerScripts', 'StarterPlayerScripts')]),
  ];
  const options = { ...decoders(lua), refuse: Object.fromEntries(refuse.map((k) => [k, true])), studio, ...(first ? { first } : {}) };
  const mock = load(stand(), 'mock').call(REFERENCE, tree, options)[0];
  lua.globals.set('MOCK', mock);
  const run = (code) => {
    const [ok, ...values] = lua.execute(`return xpcall(function()\n${code}\nend, function(e) return tostring(e) .. "\\n" .. debug.traceback() end)`, { name: '=run' });
    if (!ok) throw new Error(values[0]);
    return values.length > 1 ? values : values[0];
  };
  const get = (code) => JSON.parse(run(`return MOCK.json((function()\n${code}\nend)())`));
  if (player) {
    run(`WORLD = MOCK.join({ name = "Owner" })
      local place = WORLD.game:GetService("ReplicatedStorage").Place
      Body, Armoury, Parts = WORLD.require(place.body), WORLD.require(place.armoury), WORLD.require(place.parts)
      Body.start("${gore}", function() READY = true end)
      Armoury.start()
      for i = 1, ${player === 'waits not' ? 0 : 600} do
        MOCK.pass(0.1)
        if READY and (Armoury.ready() or ${!packed.note.arms}) then break end
      end`);
    if (outfits.length) {
      run(`local Tailor = WORLD.require(WORLD.game:GetService("ReplicatedStorage").Place.tailor)
        local L = WORLD.require(WORLD.game:GetService("ReplicatedStorage").Shared.runtime).list
        Tailor.follow(function(pack, key, folder) Body.prepare(pack, key, folder, "${gore}") end)
        KEYS = {}
        for i, who in { ${outfits.map(({ hat, wear }) => `{ hat = ${hat}, wear = ${lit(wear)} }`).join(', ')} } do KEYS[i] = Tailor.wants(who) end
        for i = 1, ${player === 'waits not' ? 0 : 900} do
          local all = true
          for _, key in KEYS do all = all and Body.here(key) end
          if all then break end
          MOCK.pass(0.1)
        end`);
    }
  }
  return { lua, run, get, ...packed, errors: () => get('return { MOCK.errors, MOCK.warnings }') };
}

/** Runs publish.luau over models. what: as for pack() in pack.mjs, assets: the numbers there are already, trouble: Luau that may give back an error for upload n called `name`. */
export async function publish(what, assets = {}, trouble = '') {
  const at = await open({ ...what, assets, studio: true, player: false, script: own('publish'), first: 100000000000000 + 1000 * Object.keys(assets).length });
  at.run(`local n = 0 MOCK.refuse.CreatePlatformContentAsync = function(name) n += 1 ${trouble} end`);
  at.run('for i = 1, 400 do MOCK.pass(0.5) end');
  return { names: at.get('return MOCK.published'), log: at.get('return MOCK.printed').join('\n'), errors: at.errors()[0], warnings: at.errors()[1] };
}

/** Options for open(): the same models by nothing but the numbers in `assets`, and the stand-in knows what they stand for. */
export async function byNumbers(what, assets) {
  return {
    ...what, assets, old: await pack({ ...what, assets: {} }), script: `task.wait()
      local RS = game:GetService("ReplicatedStorage")
      local Pack = require(RS.Place.pack)
      local old, now = Pack.open(game:GetService("ServerStorage").Old), Pack.here()
      for _, name in { ${[...(what.people || []), 'arms', 'fox'].map((n) => `"${n}"`).join(', ')} } do
        local was, is = Pack.about(old, name), Pack.about(now, name)
        if was == nil then continue end
        local rest = was.joints and Pack.joints(old.index, was)
        local have = Pack.pieces(is)
        for piece, w in Pack.pieces(was) do
          if piece ~= "cut" then MOCK.asset(have[piece].id, Pack.mesh(was, Pack.read(old, was.body), w, was.joints, rest)) end
        end
        for k, map in { color = "ColorMapContent", rough = "RoughnessMapContent", metal = "MetalnessMapContent" } do
          if was[k] then MOCK.asset(string.match(RS.Looks[name][map].Uri, "%d+"), Pack.picture(was[k].px, Pack.read(old, was[k]))) end
        end
      end
      Pack.serve()`,
  };
}

/** Anything of the rules as Luau: lists begin at 0 there too. */
export function lit(v) {
  if (v === null || v === undefined) return 'nil';
  if (typeof v !== 'object') return typeof v === 'string' ? JSON.stringify(v) : String(v);
  if (Array.isArray(v) || ArrayBuffer.isView(v)) return `L(${Array.from(v, lit).join(',')})`;
  return `{${Object.entries(v).map(([k, x]) => `[${JSON.stringify(k)}]=${lit(x)}`).join(',')}}`;
}

// ---------------------------------------------------------------- people in the middle of something

/** The frames of a scene of tools/figure-scenes.js until second `to`, moved to [x, z] and turned by `turn`: what a player's machine knows of the first fighter. */
export function film({ weapon = 'bat', move = 'stand', to = 0.4, at = [0, 0], turn = 0, who }) {
  const s = scene(weapon, move);
  const frames = [];
  const [c, n] = [Math.cos(turn), Math.sin(turn)];
  while (s.t < Math.min(to, s.to)) frames.push(structuredClone(s.step().fighters[0]));
  const [ox, oz] = [frames.at(-1).pos[3], frames.at(-1).pos[5]];
  const go = (list, from) => { for (let i = from; i < list.length; i += 3) { const [x, z] = [list[i] - ox, list[i + 2] - oz]; list[i] = c * x + n * z + at[0]; list[i + 2] = c * z - n * x + at[1]; } };
  const spin = (list) => { const [a, b] = [Math.sin(turn / 2), Math.cos(turn / 2)]; for (let i = 0; i < list.length; i += 4) { const [x, y, z, w] = list.slice(i, i + 4); [list[i], list[i + 1], list[i + 2], list[i + 3]] = [b * x + a * z, b * y + a * w, b * z - a * x, b * w - a * y]; } };
  for (const [i, f] of frames.entries()) {
    go(f.pos, 0);
    if (f.wp) go(f.wp, 0);
    if (f.look?.length === 3) go(f.look, 0);
    spin(f.rot);
    if (f.wq) spin(f.wq);
    Object.assign(f, { hyped: 0, protect: false, me: false, ...who });
    // A limb comes off under way, as in a fight: whoever is new without it has no pose of the hand that it could keep (figure.js).
    if (i < 3) f.off = 0;
  }
  return frames;
}

/** Plays frames for one person on the player's machine; `name` is the global they are kept in. size: 0 near, 1, 2 far. */
export function play({ run }, name, frames, { size = 0, gore = 'real', arm = null } = {}) {
  const away = [2, 10, 25][size];
  const lines = frames.map((f) => `one(${lit(f)})`);
  run(`L = WORLD.require(WORLD.game:GetService("ReplicatedStorage").Shared.runtime).list
    local world, eye = WORLD.workspace, WORLD.camera
    function one(f)
      eye.CFrame = WORLD_CFRAME(f.pos, ${away})
      ${name} = ${name} or assert(Body.person(f, world, "${gore}"), "not ready")
      ${name}:update(f, { dt = 1 / 60, time = 0 })
      ${arm === null ? '' : `${name}_arm = ${name}_arm or assert(Armoury.new(f.w, world), "no such weapon"); Armoury.put(${name}_arm, f.wp, f.wq, f, nil, 1 / 60)`}
      Parts.flush()
      MOCK.last = f
    end`.replace('WORLD_CFRAME(f.pos, ', 'LOOK(f.pos, '));
  // In pieces: a chunk of Luau can only hold so many constants.
  for (const line of lines) run(line);
}
/** Where the eye is: so far in front of somebody, looking at them. */
const LOOK = `function LOOK(p, away)
  local C, V = MOCK.CFrame, MOCK.Vector3
  local at = V.new(p[3], p[4], p[5]) * (1 / ${STUD})
  return C.lookAt(at + V.new(0, 0, away / ${STUD}), at)
end`;

export const prepare = (place) => { place.run(LOOK); return place; };

// ---------------------------------------------------------------- the page

/** What the page works out for the same frames: 12 numbers a bone, behind them the halves of long bones, and the state of the face. */
export function posed(frames) {
  const out = new Float64Array((BONES + HALVES.length) * 12);
  const state = newFigure();
  state.blink = 2 + ((frames[0].id * 0.618) % 1) * 2.5; // as in PersonView of client/render/people.js; test/pack.test.js compares the two
  for (const f of frames) {
    figure(f, out, state, 1 / 60, null);
    ease(out, f.off);
  }
  const { feel } = frames.at(-1);
  HALVES.forEach((b, h) => out.set(feel?.bend[h] >= 0.01 ? state.halves.subarray(h * 12, h * 12 + 12) : out.subarray(b * 12, b * 12 + 12), (BONES + h) * 12));
  return { out, state };
}

const REST = [...SKELETON, ...HALVES.map((b) => SKELETON[b])].map(({ q: [x, y, z, w], rest }) => ({
  r: [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)], p: rest,
}));
/** Where corner v of a person is in the page, in studs: the sums of client/render/people/rig.js. p: from readPerson, moved: what a mood adds. */
export function cornerOf(p, v, out, moved = [0, 0, 0]) {
  const at = [0, 0, 0];
  let sum = 0;
  for (let k = 0; k < 4; k++) {
    const w = p.weights[v * 4 + k];
    if (!w) continue;
    const b = p.joints[v * 4 + k];
    const { r, p: rest } = REST[b];
    const d = [0, 1, 2].map((i) => p.pos[v * 3 + i] + moved[i] - rest[i]);
    const own = [0, 1, 2].map((i) => r[i] * d[0] + r[3 + i] * d[1] + r[6 + i] * d[2]);
    for (let i = 0; i < 3; i++) at[i] += w * (out[b * 12 + i * 3] * own[0] + out[b * 12 + i * 3 + 1] * own[1] + out[b * 12 + i * 3 + 2] * own[2] + out[b * 12 + 9 + i]);
    sum += w;
  }
  return at.map((x) => x / sum / STUD);
}

// ---------------------------------------------------------------- the picture

const id = (list, key) => list.findIndex((x) => x.key === key);
const bits = (...names) => names.reduce((m, n) => m | (1 << PART[n]), 0);
const people = (list, cam, more = {}) => ({ list, cam, ...more });
const SCENES = {
  fight: people([
    { weapon: 'bat', move: 'block', to: 0.5, who: { hat: 'hood', color: 0, skin: 1 } }, { weapon: 'knife', move: 'stab', to: 0.3, who: { hat: 'turban', color: 3, skin: 2 } },
    { weapon: 'fists', move: 'stand', to: 0.6, who: { hat: 'hijab', color: 5, skin: 3 } }, { weapon: 'machete', move: 'cutR', to: 0.36, who: { hat: 'parka', color: 2, skin: 0 } },
    { weapon: 'umbrella', move: 'blockHigh', to: 0.5, who: { hat: 'nan', color: 4, skin: 0 } }, { weapon: 'sword', move: 'stand', to: 0.4, who: { hat: 'thobe', color: 1, skin: 4 } },
  ], [0, 1.25, 5.6, 0, 0.92, 0, 38]),
  faces: people(['bally', 'cap', 'beanie', 'gaffer', 'auntie', 'adeer'].map((hat, i) => ({ weapon: 'fists', move: 'stand', to: 0.3, turn: -1.35 - (i % 2) * 0.5, who: { hat, color: i, skin: i, stamina: i === 2 ? 3 : 100, blood: i === 4 ? 30 : 100, alive: i !== 5 } })), [0, 1.62, 3.6, 0, 1.5, 0, 17], { gap: 0.52 }),
  cuts: people([
    { weapon: 'fists', move: 'stand', to: 0.4, who: { hat: 'hoops', color: 0, skin: 1, off: bits('FORE_R') } }, { weapon: 'fists', move: 'stand', to: 0.4, who: { hat: 'cap', color: 3, skin: 3, off: bits('ARM_R', 'FORE_R') } },
    { weapon: 'fists', move: 'stand', to: 0.4, who: { hat: 'trim', color: 5, skin: 4, off: bits('THIGH_R', 'SHIN_R') } }, { weapon: 'fists', move: 'stand', to: 0.4, who: { hat: 'helmet', color: 2, skin: 0, off: bits('HEAD'), alive: false } },
    { weapon: 'fists', move: 'stand', to: 0.4, who: { hat: 'pigeon', color: 4, skin: 2, off: bits('SHIN_R') } },
  ], [0, 1.6, 4.6, 0, 0.98, 0, 31], { part: true }),
  far: people(['hood', 'nan', 'thobe', 'bucket', 'hijab', 'gaffer'].map((hat, i) => ({ weapon: 'bat', move: 'stand', to: 0.4, who: { hat, color: i, skin: i }, size: 1 + (i % 2) })), [0, 1.25, 5.6, 0, 0.92, 0, 38]),
  // What people buy: every one of them has a face that comes in other clothes.
  clothes: people([['hood', 'puffer:navy trackies:black bubbles:white'], ['trim', 'parkaUp:khaki jeans:navy boots:tan'], ['kurta', 'bally:black tech:black techs:black techs:black'], ['hijab', 'hijab:cream duvet:pink shells:sky flats:white'],
    ['turban', 'turban:navy sheepskin:tan whites:white suedes:tan'], ['gaffer', 'bucket:khaki velour:pink velours:pink fluffies:pink']].map(([hat, words], i) => ({ weapon: 'fists', move: 'stand', to: 0.4, who: { hat, color: i, skin: i, wear: packOutfit(outfitFrom(words)) } })), [0, 1.25, 5.6, 0, 0.92, 0, 38]),
  arms: { arms: WEAPON_LIST.map((w) => w.key).filter((k) => k !== 'fists'), list: [], cam: [0, 0.2, 3.4, 0, 0, 0, 34] },
};

async function picture(out, name) {
  const s = SCENES[name];
  if (!s) throw new Error(`There is no scene called ${name}. There are: ${Object.keys(SCENES).join(', ')}.`);
  const gap = s.gap || 0.98;
  const films = s.list.map((o, i) => {
    const who = { ...o.who, id: i + 1, name: '', team: -1, hat: id(HATS, o.who.hat) };
    const frames = film({ ...o, who, at: [(i - (s.list.length - 1) / 2) * gap, 0], turn: o.turn ?? 0.25 });
    if (s.part) for (const f of frames) apart(f);
    return frames;
  });
  const place = prepare(await open({ people: [...new Set(s.list.map((o) => o.who.hat))], weapons: s.arms || [...new Set(s.list.map((o) => o.weapon))].filter((w) => w !== 'fists'), px: 512, outfits: s.list.filter((o) => o.who.wear).map((o) => ({ hat: id(HATS, o.who.hat), wear: o.who.wear })) }));
  const drawn = films.flatMap((frames, i) => {
    const w = s.list[i].weapon;
    play(place, `P${i}`, frames, { size: s.list[i].size || 0, arm: w === 'fists' ? null : w });
    return [...meshes(place, `P${i}.body.shown.model`), ...(w === 'fists' ? [] : meshes(place, `P${i}_arm.model`))];
  });
  (s.arms || []).forEach((key, i) => {
    const p = [((i % 4) - 1.5) * 0.95 - 0.3, 0.75 - Math.floor(i / 4) * 0.62, 0];
    const q = [0, Math.SQRT1_2, 0, Math.SQRT1_2];
    s.list.push({ key, p, q });
    place.run(`L = WORLD.require(WORLD.game:GetService("ReplicatedStorage").Shared.runtime).list; A${i} = Armoury.new(${id(WEAPON_LIST, key)}, WORLD.workspace); Armoury.put(A${i}, ${lit(p)}, ${lit(q)}); Parts.flush()`);
    drawn.push(...meshes(place, `A${i}.model`));
  });
  const [errors, warnings] = place.errors();
  if (errors.length || warnings.length) console.log('the place says:', errors, warnings);
  const body = page({ films, arms: s.arms ? s.list : [], sizes: s.list.map((o) => o.size || 0), cam: s.cam }, drawn);
  const server = createServer(async (req, res) => {
    const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    try {
      const file = url === '/' ? body.html : url === '/data' ? body.data : await readFile(path.join(ROOT, url));
      res.writeHead(200, { 'content-type': { '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.png': 'image/png' }[path.extname(url)] || (url === '/' ? 'text/html' : 'application/octet-stream') });
      res.end(file);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise((r) => { server.listen(0, '127.0.0.1', r); });
  const require = createRequire(import.meta.url);
  let playwright;
  try { playwright = require('playwright'); } catch { playwright = require(`${require('node:child_process').execSync('npm root -g')}`.trim() + '/playwright'); }
  const browser = await playwright.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try {
    const tab = await browser.newPage({ viewport: { width: 1100, height: 900 }, deviceScaleFactor: 1 });
    tab.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall/.test(m.text()) && console.log(`[${m.type()}]`, m.text().slice(0, 300)));
    tab.on('pageerror', (e) => console.log('[pageerror]', e.message));
    await tab.goto(`http://127.0.0.1:${server.address().port}/`);
    await tab.waitForFunction(() => window.ready, null, { timeout: 55000 });
    // Two pictures of different moments would blame the models for a blink: the faces tell whether both stopped at the same one.
    (await tab.evaluate(() => window.faces)).forEach((want, i) => {
      if (s.list[i].size === 2) return; // from afar a face is at rest
      const got = [...place.get(`return P${i}.body.moods`)];
      if (want.some((x, k) => Math.abs(x - got[k]) > 0.05)) console.log(`not the same moment, face ${i + 1}: page ${want.map((x) => x.toFixed(2)).join(' ')}, place ${got.map((x) => x.toFixed(2)).join(' ')}`);
    });
    await tab.screenshot({ path: out });
  } finally {
    await browser.close();
    server.close();
  }
}

/** Limbs that are off lie a little way from where they were, as if they had just come off. */
function apart(f) {
  const move = (list, d) => { for (const p of list) { f.pos[p * 3] += d[0]; f.pos[p * 3 + 1] += d[1]; f.pos[p * 3 + 2] += d[2]; } };
  const P = PART;
  if (f.off & (1 << P.HEAD)) move([P.HEAD], [0.05, 0.22, 0.1]);
  if (f.off & (1 << P.ARM_R)) move([P.ARM_R, P.FORE_R], [0.06, 0.02, 0.2]);
  else if (f.off & (1 << P.FORE_R)) move([P.FORE_R], [0.14, 0, 0.16]);
  if (f.off & (1 << P.THIGH_R)) move([P.THIGH_R, P.SHIN_R], [0, -0.08, 0.26]);
  else if (f.off & (1 << P.SHIN_R)) move([P.SHIN_R], [0.1, -0.06, 0.2]);
}

/** The page that draws both: above our own people, below what comes from the place. */
export function page(about, drawn) {
  const chunks = [];
  let at = 0;
  const lay = (b) => { const o = [at, b.length]; const pad = (4 - (b.length % 4)) % 4; chunks.push(b, Buffer.alloc(pad)); at += b.length + pad; return o; };
  const seen = new Map();
  const pic = (p) => { if (!p) return null; const key = `${p.w} ${p.data.length} ${p.data.subarray(0, 4000).toString('latin1')}${p.data.subarray(p.data.length >> 1, (p.data.length >> 1) + 4000).toString('latin1')}`; if (!seen.has(key)) seen.set(key, { w: p.w, h: p.h, at: lay(p.data) }); return seen.get(key); };
  const list = drawn.map((m) => ({ name: m.name, tint: m.tint, mode: m.mode, at: lay(Buffer.from(m.data.buffer)), color: pic(m.color), rough: pic(m.rough), metal: pic(m.metal) }));
  const html = `<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#222;color:#ddd;font:13px sans-serif}canvas{display:block}p{margin:0;padding:2px 8px;position:absolute;color:#222}</style><canvas id="c" style="display:none"></canvas><canvas id="a"></canvas><canvas id="b"></canvas><p style="top:4px">page</p><p style="top:454px">place, on the stand-in for Roblox</p>
<script type="module">
import { Stage } from '/client/render/stage.js';
import { THREE } from '/client/render/kit.js';
import { loadLook } from '/client/render/people.js';
import { mockView } from '/tools/mock.js';
import { weaponMesh } from '/client/render/weapons.js';
const about = ${JSON.stringify({ ...about, films: about.films.map((f) => f.slice(-40)) })};
const list = ${JSON.stringify(list)};
const data = await (await fetch('/data')).arrayBuffer();
const [W, H] = [1100, 450];
const stage = new Stage(document.getElementById('c'), { quality: 'high', gore: 'real', dpr: 1 });
await Promise.all(about.films.map((f) => loadLook({ hat: f[0].hat, wear: f[0].wear })));
const view = Object.assign(mockView({ map: 'shop', t: 5, fighters: [] }), { map: 'studio', pads: [], doners: [], items: [], birds: [], ground: null }); // both stand on nothing in particular
const [x, y, z, lx, ly, lz, fov] = about.cam;
const cam = { p: [x, y, z], look: [lx, ly, lz], fov };
stage.resize(W, H);
stage.setMap('studio');
const full = (f) => Object.assign({ ...mockFighter }, f);
const mockFighter = mockView({ map: 'shop', t: 5, fighters: [['ready', { id: 1, w: 'fists' }]] }).fighters[0];
view.dt = 1 / 60;
view.fighters = about.films.map((f) => full({ ...f[0], wear: f[0].wear || null, kit: [0, 0, 0, 0] }));
stage.draw(view, cam);
const most = Math.max(1, ...about.films.map((f) => f.length));
for (let i = 1; i < most; i++) {
  view.time += 1 / 60;
  view.fighters = about.films.map((f) => full({ ...f[Math.min(f.length - 1, Math.max(0, f.length - most + i))], wear: f[0].wear || null, kit: [0, 0, 0, 0] }));
  about.sizes.forEach((s, k) => { const v = stage.views.get(k + 1); if (v) v.far = [[99, 99], [0, 99], [0, 0]][s]; });
  // Weapons only move when the whole scene is drawn, and an umbrella takes a tenth of a second to open.
  if (i >= most - 8) stage.draw(view, cam); else view.fighters.forEach((f) => stage.views.get(f.id)?.update(f, view));
}
view.dt = 0; // from here on nobody moves: the place stopped at this very moment too
const own = new THREE.Group();
stage.scene.add(own);
for (const o of about.arms) { const m = weaponMesh(stage.kit, o.key); m.position.set(...o.p); m.quaternion.set(...o.q); own.add(m); }
stage.draw(view, cam);
const copy = (id) => { const c = document.getElementById(id); c.width = W; c.height = H; c.getContext('2d').drawImage(stage.renderer.domElement, 0, 0, W, H); };
copy('a');
window.faces = about.films.map((_, k) => [...stage.views.get(k + 1).face]);
stage.scene.remove(own);
// Everything of our own that shows somebody or something in a hand goes; the rest of the scene and the light stay.
view.fighters = [];
const texture = (p, bytes, srgb) => {
  const t = new THREE.DataTexture(bytes, p.w, p.h);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
};
const linear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const srgb = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
for (const m of list) {
  const all = new Float32Array(data, m.at[0], m.at[1] / 4);
  const n = all.length / 8;
  const g = new THREE.BufferGeometry();
  const [p, k, u] = [new Float32Array(n * 3), new Float32Array(n * 3), new Float32Array(n * 2)];
  for (let i = 0; i < n; i++) { for (let c = 0; c < 3; c++) { p[i * 3 + c] = all[i * 8 + c] * ${STUD}; k[i * 3 + c] = all[i * 8 + 3 + c]; } u[i * 2] = all[i * 8 + 6]; u[i * 2 + 1] = all[i * 8 + 7]; }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(k, 3)); g.setAttribute('uv', new THREE.BufferAttribute(u, 2));
  // AlphaMode.TintMask: where the picture is opaque it is multiplied with the colour.
  const px = new Uint8Array(data, m.color.at[0], m.color.at[1]).slice();
  for (let i = 0; i < px.length; i += 4) { const a = m.mode === 'TintMask' ? px[i + 3] / 255 : 0; if (a) for (let c = 0; c < 3; c++) px[i + c] = Math.round(255 * srgb(linear(px[i + c] / 255) * (1 - a + a * linear(m.tint[c])))); px[i + 3] = 255; }
  const mat = new THREE.MeshStandardMaterial({ map: texture(m.color, px, true), side: m.name === 'cloth' ? THREE.DoubleSide : THREE.FrontSide });
  if (m.rough) { mat.roughnessMap = texture(m.rough, new Uint8Array(data, m.rough.at[0], m.rough.at[1]).slice(), false); mat.roughness = 1; }
  if (m.metal) { mat.metalnessMap = texture(m.metal, new Uint8Array(data, m.metal.at[0], m.metal.at[1]).slice(), false); mat.metalness = 1; }
  const mesh = new THREE.Mesh(g, mat);
  // Thin metal throws a hatched shadow on itself with this plain material; the page's own has a remedy for that.
  mesh.castShadow = true;
  mesh.receiveShadow = !m.metal;
  mesh.frustumCulled = false;
  stage.scene.add(mesh);
}
stage.draw(view, cam);
copy('b');
window.ready = true;
</script>`;
  return { html, data: Buffer.concat(chunks) };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [out, name = 'fight'] = process.argv.slice(2);
  try {
    if (!out) throw new Error('node tools/roblox/place/beside.mjs <out.png> [fight|faces|cuts|far|arms]');
    await picture(path.resolve(out), name);
    console.log(path.resolve(out));
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  }
}
