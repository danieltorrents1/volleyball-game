// Runs a place without Studio: server and players in the real Luau (WebAssembly), on the stand-in for Roblox in mock.luau.
// For test/place.test.js and picture.mjs. Needs `npm install` in tools/roblox once.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Lua } from '@luau-rs/luau';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const REFERENCE = JSON.parse(readFileSync(path.join(HERE, 'reference.json'), 'utf8'));

/** What a script finds in Roblox without asking for it: here it is handed in, on the line on which its own text begins. */
const GLOBALS = ['game', 'workspace', 'require', 'Instance', 'Enum', 'CFrame', 'Vector3', 'Vector2', 'Color3', 'UDim', 'UDim2', 'NumberRange', 'typeof', 'task', 'os', 'print', 'warn'];
const HEAD = `local ENV, script = ...; local ${GLOBALS.join(', ')} = ${GLOBALS.map((g) => `ENV.${g}`).join(', ')}; `;

/** The stand-in as one text: mock.luau with what has to do with sound (mock-sounds.luau) in it, before the first world is made. */
export function stand() {
  const start = 'server = newWorld("server", "server")';
  const text = (name) => readFileSync(path.join(HERE, `${name}.luau`), 'utf8');
  if (text('mock').split(start).length !== 2) throw new Error('mock.luau has changed: where does the server begin?');
  return text('mock').replace(start, () => `${text('mock-sounds')}\n${start}`);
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
 * shares of 1, seed, hiccup: how many frames in a hundredth of one come late }.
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
  const mock = load(stand(), 'mock').call(REFERENCE, tree, options)[0];
  lua.globals.set('MOCK', mock);
  const run = (code) => {
    const [ok, ...values] = lua.execute(`return xpcall(function()\n${code}\nend, function(e) return tostring(e) .. "\\n" .. debug.traceback() end)`, { name: '=run' });
    if (!ok) throw new Error(values[0]);
    return values.length > 1 ? values : values[0];
  };
  const get = (code) => JSON.parse(run(`return MOCK.json((function()\n${code}\nend)())`));
  return { lua, run, get, errors: () => get('return MOCK.errors') };
}
