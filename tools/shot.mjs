// Dev helper: screenshots any page of the repo through its own little static server.
//   node tools/shot.mjs 'tools/bench.html?map=shop' out.png [width=1280] [height=720] [dpr=1] [waitMs=300]
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
let playwright;
try {
  playwright = require('playwright');
} catch {
  playwright = require(`${require('node:child_process').execSync('npm root -g')}`.trim() + '/playwright');
}
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json' };

const [page_ = 'index.html', out = 'shot.png', w = 1280, h = 720, dpr = 1, wait = 300] = process.argv.slice(2);
const server = createServer(async (req, res) => {
  try {
    const p = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    const body = await readFile(p);
    res.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(body);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const browser = await playwright.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: +dpr });
page.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log(`[${m.type()}]`, m.text()));
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(`http://127.0.0.1:${server.address().port}/${page_}`);
// Pages that draw set window.ready when their first frame is done.
await page.waitForFunction(() => window.ready, null, { timeout: 60000 }).catch(() => console.log('window.ready was never set'));
await page.waitForTimeout(+wait);
const stats = await page.evaluate(() => ({ prepareMs: window.prepareMs, frameMs: window.frameMs, info: window.info }));
if (stats.prepareMs) console.log(`prepare ${stats.prepareMs.toFixed(0)} ms, one frame ${stats.frameMs?.toFixed(1)} ms`, stats.info || '');
await page.screenshot({ path: out });
await browser.close();
server.close();
console.log('wrote', out);
