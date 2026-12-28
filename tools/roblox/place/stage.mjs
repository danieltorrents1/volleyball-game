// Runs a place without Studio: server and players in the real Luau (WebAssembly), on the stand-in for Roblox in mock.luau.
// For test/place.test.js and picture.mjs. Needs `npm install` in tools/roblox once.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';
import { Lua } from '@luau-rs/luau';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const REFERENCE = JSON.parse(readFileSync(path.join(HERE, 'reference.json'), 'utf8'));

/** What a script finds in Roblox without asking for it: here it is handed in, on the line on which its own text begins. */
const GLOBALS = ['game', 'workspace', 'require', 'Instance', 'Enum', 'CFrame', 'Vector3', 'Vector2', 'Color3', 'UDim', 'UDim2', 'Content', 'NumberRange', 'DateTime', 'typeof', 'task', 'os', 'print', 'warn'];
export const HEAD = `local ENV, script = ...; local ${GLOBALS.join(', ')} = ${GLOBALS.map((g) => `ENV.${g}`).join(', ')}; `;

/** The stand-in as one text: mock.luau with meshes, pictures and their kin (mock-meshes.luau) sounds (mock-sounds.luau), stores (mock-keep.luau) and words and lists (mock-boards.luau) in it, before the first world is made. */
export function stand() {
  const start = 'server = newWorld("server", "server")';
  const text = (name) => readFileSync(path.join(HERE, `${name}.luau`), 'utf8');
  if (text('mock').split(start).length !== 2) throw new Error('mock.luau has changed: where does the server begin?');
  return text('mock').replace(start, () => `${text('mock-meshes')}\n${text('mock-sounds')}\n${text('mock-keep')}\n${text('mock-boards')}\n${start}`);
}

/** What Roblox's EncodingService does in the engine is done by Node here: options for the stand-in. */
export function decoders(lua) {
  const bytes = (f) => lua.createFunction((b) => lua.createBuffer(new Uint8Array(f(Buffer.from(b.bytes)))));
  return { decode64: bytes((b) => Buffer.from(b.toString('latin1'), 'base64')), unzstd: bytes((b) => zlib.zstdDecompressSync(b)) };
}

/** All scripts of a place with their paths, in the order of the tree. */
export function scriptsOf(roots) {
  const all = [];
  const go = (t, where) => {
    const at = [...where, t.name];
    if (t.props.Source !== undefined) all.push({ path: at.join('.'), class: t.class, name: t.name, source: t.props.Source });
    t.kids.forEach((k) => go(k, at));
  };
  roots.forEach((r) => go(r, []));
  return all;
}

/**
 * Opens the place: the server runs from here on. roots: as fromXml() gives them. options = { net: { delay, jitter, loss } in seconds and
 * shares of 1, seed, hiccup: how many frames in a hundredth of one come late, refuse: { name of a call: true } that Roblox refuses,
 * mixed: true with the beta feature of Studio that takes pictures which travel into a SurfaceAppearance, slow: true if meshes take as long as others have measured in Studio,
 * room: millions of bytes a player's machine has for pictures }.
 * run(code) executes Luau with the stand-in in the global MOCK and returns what it returns; get(code) does the same through JSON.
 */
export async function stage(roots, options = {}) {
  const lua = await Lua.create();
  const load = (text, name) => {
    try {
      return lua.load(text, { name: `=${name}` });
    } catch (e) {
      throw new Error(`${name}: ${e.message}`);
    }
  };
  const plant = (t, where) => {
    const at = [...where, t.name];
    const { Source, ...props } = t.props;
    return { class: t.class, name: t.name, props, kids: t.kids.map((k) => plant(k, at)), ...(Source === undefined ? {} : { run: load(HEAD + Source, at.join('.')) }) };
  };
  const tree = roots.map((r) => plant(r, []));
  const mock = load(stand(), 'mock').call(REFERENCE, tree, { ...decoders(lua), ...options })[0];
  lua.globals.set('MOCK', mock);
  const run = (code) => {
    const [ok, ...values] = lua.execute(`return xpcall(function()\n${code}\nend, function(e) return tostring(e) .. "\\n" .. debug.traceback() end)`, { name: '=run' });
    if (!ok) throw new Error(values[0]);
    return values.length > 1 ? values : values[0];
  };
  const get = (code) => JSON.parse(run(`return MOCK.json((function()\n${code}\nend)())`));
  return { lua, run, get, errors: () => get('return MOCK.errors') };
}

/** Every mesh below `model` (a piece of Luau that gives it) that is not waiting high up in the sky, as { name, data: eight floats a corner: place in studs, normal, picture; look }. */
export function meshes({ run, lua }, model) {
  run(`LIST = {}
    for _, p in ${model}:GetDescendants() do
      local root = p.Parent:FindFirstChild("Root")
      if p:IsA("MeshPart") and (if root then root.Position else p.Position).Y < 3000 then table.insert(LIST, p) end
    end`);
  const n = run('return #LIST');
  return Array.from({ length: n }, (_, i) => {
    const [name, data] = run(`return LIST[${i + 1}].Name, MOCK.drawn(LIST[${i + 1}])`);
    const b = data.bytes;
    const picture = (k) => {
      const got = run(`local p = MOCK.painted(LIST[${i + 1}]); local x = p and p.${k}; if not x then return nil end; return x[1], x[2], x[3]`);
      return got && { w: got[0], h: got[1], data: Buffer.from(got[2].bytes) };
    };
    const look = JSON.parse(run(`local p, m = MOCK.painted(LIST[${i + 1}]), LIST[${i + 1}]; return MOCK.json({ tint = p and p.tint or { m.Color.R, m.Color.G, m.Color.B }, mode = p and p.mode or "None", shine = p and p.shine, material = m.Material.Name, both = m.DoubleSided == true, shadow = m.CastShadow ~= false })`));
    // The colours of the corners, four bytes each in the order of `data`, or null.
    const corners = run(`return MOCK.tinted(LIST[${i + 1}])`);
    return { name, data: new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)), ...look, corners: corners && Buffer.from(corners.bytes), color: picture('color'), rough: picture('rough'), metal: picture('metal'), glow: picture('glow') };
  });
}
