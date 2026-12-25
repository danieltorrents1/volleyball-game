// Copies what the page needs into a folder, for any website that can hold files:   node tools/demo.mjs <empty folder>
import { cpSync, existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = process.argv[2];
if (!out || (existsSync(out) && readdirSync(out).length)) {
  console.error('Say which empty folder to fill: node tools/demo.mjs <folder>');
  process.exit(1);
}
for (const what of ['index.html', 'client', 'shared']) cpSync(path.join(ROOT, what), path.join(out, what), { recursive: true });
console.log(`The page is in ${out}. It needs nothing but a server that hands out files.`);
