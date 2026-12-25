// Every name that a file asks another one for has to be there: a browser refuses the whole page otherwise, and no other test opens it.
// And nothing lies about that nobody asks for.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SKIP = new Set(['node_modules', 'vendor', '.git', 'scratch']);

const files = [];
const walk = (dir) => {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (/\.m?js$/.test(e.name)) files.push(p);
  }
};
for (const dir of ['client', 'shared', 'test', 'tools']) walk(path.join(ROOT, dir));

/** The code without its comments, so that words in them do not count. */
const code = (file) => readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

const seen = new Map();
/** Names that a file gives away. '*' if it cannot be told from its text. */
function gives(file) {
  if (seen.has(file)) return seen.get(file);
  const names = new Set();
  seen.set(file, names);
  if (file.includes(`${path.sep}vendor${path.sep}`)) return names.add('*');
  const text = code(file);
  for (const m of text.matchAll(/^export\s+(?:async\s+)?(?:function\s*\*?|class|const|let|var)\s+([\w$]+)/gm)) names.add(m[1]);
  // const a = 1, b = 2;
  for (const m of text.matchAll(/^export\s+(?:const|let)\s+([^=;]+=[^;]*);/gm)) for (const k of m[1].matchAll(/,\s*([\w$]+)\s*=[^=>]/g)) names.add(k[1]);
  // const { a, b: c } = ... and const [a, b] = ...
  for (const m of text.matchAll(/^export\s+(?:const|let)\s+[{[]([^}\]]*)[}\]]\s*=/gm)) for (const k of m[1].split(',')) names.add(k.split(':').at(-1).split('=')[0].trim());
  for (const m of text.matchAll(/^export\s*\{([^}]*)\}/gm)) for (const k of m[1].split(',')) names.add(k.trim().split(/\s+as\s+/).at(-1));
  for (const m of text.matchAll(/^export\s*\*\s*as\s+([\w$]+)/gm)) names.add(m[1]);
  for (const m of text.matchAll(/^export\s*\*\s*from\s*'([^']+)'/gm)) for (const k of m[1][0] === '.' ? gives(path.resolve(path.dirname(file), m[1])) : ['*']) names.add(k);
  if (/^export\s+default\b/m.test(text)) names.add('default');
  return names;
}

test('every import finds its file and every name in it', () => {
  const wrong = [];
  let count = 0;
  for (const file of files) {
    for (const m of code(file).matchAll(/^(?:import|export)\s+([^;'"]*?)\s*from\s*'(\.[^']+)'/gm)) {
      const to = path.resolve(path.dirname(file), m[2]);
      const where = `${path.relative(ROOT, file)} asks for`;
      if (!existsSync(to)) {
        wrong.push(`${where} ${m[2]}, which is not there`);
        continue;
      }
      const has = gives(to);
      const names = (/\{([^}]*)\}/.exec(m[1])?.[1] ?? '').split(',').map((k) => k.trim().split(/\s+as\s+/)[0]).filter(Boolean);
      if (/^[\w$]+(\s*,|$)/.test(m[1])) names.push('default');
      for (const name of names) {
        count++;
        if (!has.has(name) && !has.has('*')) wrong.push(`${where} ${name}, which ${m[2]} does not give`);
      }
    }
  }
  assert.ok(count > 800, `only ${count} names looked at`);
  assert.deepEqual(wrong, []);
});

test('every file of the page is used by the page, a test bench or a tool', () => {
  const all = (dir) => readdirSync(path.join(ROOT, dir), { withFileTypes: true }).filter((e) => !SKIP.has(e.name) || e.name === 'vendor')
    .flatMap((e) => (e.isDirectory() ? all(`${dir}/${e.name}`) : [`${dir}/${e.name}`]));
  const client = all('client').filter((f) => !/LICENSE/.test(f)); // those stay with what they belong to
  const left = new Set(client);
  const todo = ['index.html', ...all('tools').filter((f) => /\.(html|m?js)$/.test(f))];
  while (todo.length) {
    const from = todo.pop();
    const text = readFileSync(path.join(ROOT, from), 'utf8').replace(/\$\{[^}]*\}/g, '*'); // `../people/${key}.glb` stands for all of them
    for (const [, to] of text.matchAll(/['"`(](\.{0,2}[\w./*-]+\.\w+)['"`)]/g)) {
      const wanted = path.posix.join(path.posix.dirname(from), to);
      const like = new RegExp(`^${wanted.replace(/[.+]/g, '\\$&').replace(/\*/g, '[^/]*')}$`);
      for (const f of wanted.includes('*') ? [...left].filter((f) => like.test(f)) : left.has(wanted) ? [wanted] : []) {
        left.delete(f);
        if (/\.(js|css|webmanifest)$/.test(f)) todo.push(f);
      }
    }
  }
  assert.ok(client.length > 80, `only ${client.length} files looked at`);
  assert.deepEqual([...left], [], 'nobody uses these: load them somewhere, or take them out');
});
