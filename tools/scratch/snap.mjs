// node snap.mjs page out.png w h dpr   : like tools/shot.mjs, but says at once what went wrong
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node22/lib/node_modules/playwright'); }
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.json': 'application/json', '.svg': 'image/svg+xml' };
const [page_, out, w = 1280, h = 720, dpr = 1, limit = 40] = process.argv.slice(2);
const root = process.cwd();
const s = createServer(async (q, r) => { const p = path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname)); try { const b = await readFile(p); r.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' }); r.end(b); } catch { if (!p.endsWith('favicon.ico')) console.log('404', q.url); r.writeHead(404).end(); } });
await new Promise((r) => s.listen(0, '127.0.0.1', r));
const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: +dpr });
const t0 = Date.now();
const end = async (code, why) => { console.log(why, ((Date.now() - t0) / 1000).toFixed(1), 's'); await b.close(); process.exit(code); };
p.on('console', (m) => { const t = m.text(); if (['error', 'warning'].includes(m.type()) && !t.includes('GL Driver') && !t.includes('favicon')) console.log(`[${m.type()}]`, t.slice(0, 500)); });
p.on('pageerror', (e) => end(1, `ERROR ${(e.stack||e.message).slice(0, 900)}`));
await p.addInitScript(() => addEventListener('unhandledrejection', (e) => { setTimeout(() => { throw new Error(`rejected: ${e.reason?.stack || e.reason}`); }); }));
await p.goto(`http://127.0.0.1:${s.address().port}/${page_}`);
await p.waitForFunction(() => window.ready, null, { timeout: +limit * 1000 }).catch(() => end(1, 'never ready'));
await p.screenshot({ path: out });
await end(0, `wrote ${out} ${await p.evaluate(() => window.info || '')}`);
