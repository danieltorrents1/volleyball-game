// Packs the game as a demo without a server: practice against bots, for any page that can hold files.
//
//   node tools/demo.mjs <empty folder>
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = process.argv[2];
if (!out || (existsSync(out) && readdirSync(out).length)) {
  console.error('Say which empty folder to fill: node tools/demo.mjs <folder>');
  process.exit(1);
}
mkdirSync(out, { recursive: true });
const plain = (from) => !/\.tmp\.|\/\.[^/]+$/.test(from);
for (const folder of ['client', 'shared']) cpSync(path.join(ROOT, folder), path.join(out, folder), { recursive: true, filter: plain });
const page = readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const mark = '<meta name="london-door" content="demo">';
writeFileSync(path.join(out, 'index.html'), page.includes('name="london-door"') ? page.replace(/<meta name="london-door"[^>]*>/, mark) : page.replace(/(<title>[^<]*<\/title>)/, `$1\n  ${mark}`));

const files = [];
const walk = (dir) => readdirSync(dir, { withFileTypes: true }).forEach((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : files.push(path.relative(out, path.join(dir, e.name)))));
walk(out);
console.log(`${files.length} files in ${out}`);
