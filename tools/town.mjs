// Pictures of Camlock from fixed places at eye height, with what each of them costs, all in one browser.
//   node tools/town.mjs <folder> [names, or all] [--quality high] [--size 1366x768] [--dpr 1] [--people "look/weapon/colour/skin/pose/x/z/degrees,..."] [--tell '{"houses":[4,3,2,1,0,1,2,3]}'] [--solid]
import { createServer } from 'node:http';
import { mkdir, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';

/** name: [eye, look, width of the lens] */
export const VIEWS = {
  station: [[9.6, 1.7, 37.5], [0, 1.5, 36], 60],
  south: [[1.6, 1.7, 12], [-0.4, 2.4, 40], 60],
  north: [[-0.8, 1.7, 36], [0.2, 2.8, 0], 60],
  shops: [[2.6, 1.7, 14], [-6, 2.6, 24], 60],
  counters: [[-1.2, 1.7, 12], [6, 2.2, 3], 60],
  bridge: [[0.6, 1.7, -6], [-0.4, 4.2, -36], 60],
  under: [[-3, 1.7, -36.5], [3, 2.2, -14], 60],
  lock: [[-12.5, 1.7, -9], [-30, 0.4, -2], 60],
  water: [[8, 1.7, -8.8], [40, 0.6, -2], 60],
  footbridge: [[50, 3.2, -3], [20, 0.5, -3], 60],
  market: [[-13.5, 1.7, -18], [-40, 1.6, -18.4], 60],
  statue: [[-26, 1.7, -11.4], [-32, 1.6, -14.8], 55],
  arches: [[-13, 1.7, -22], [-24, 3, -30], 60],
  gym: [[-13, 1.7, -27.2], [-13, 1.4, -34], 60],
  garage: [[-20.5, 1.7, -27.2], [-21.5, 1.3, -34], 60],
  kicks: [[21.5, 1.7, -27.4], [21.5, 1.4, -34], 60],
  wharf: [[13.4, 1.7, -14.4], [36, 2, -24], 60],
  boot: [[23.4, 1.7, -12.6], [22, 1.2, -17], 55],
  flats: [[-14, 1.7, 9], [-44, 6, 26], 62],
  cage: [[-24, 1.7, 22.6], [-34, 1.4, 14], 60],
  row: [[17, 1.7, 21.8], [40, 2, 21.4], 60],
  doorstep: [[27, 1.7, 21.6], [24, 1.7, 27], 58],
  room: [[-44.6, -12.35, 2], [-40.4, -12.9, -1.2], 66],
  above: [[-30, 46, 62], [2, 0, -2], 55],
};

const args = process.argv.slice(2);
const opt = (name, other) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : other);
const [folder = '.', names = 'all'] = args.filter((a, i) => !a.startsWith('--') && !(args[i - 1] || '').startsWith('--'));
const [w, h] = opt('size', '1366x768').split('x').map(Number);
const list = names === 'all' ? Object.keys(VIEWS) : names.split(',');

const require = createRequire(import.meta.url);
let pw;
try {
  pw = require('playwright');
} catch {
  pw = require(`${require('node:child_process').execSync('npm root -g')}`.trim() + '/playwright');
}
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.json': 'application/json' };
const root = path.join(path.dirname(require('node:url').fileURLToPath(import.meta.url)), '..');
const server = createServer(async (q, r) => {
  const p = path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  try {
    const b = await readFile(p);
    r.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' }).end(b);
  } catch {
    r.writeHead(404).end();
  }
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
await mkdir(folder, { recursive: true });
const browser = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: +opt('dpr', 1) });
let failed = null;
page.on('pageerror', (e) => (failed ||= (e.stack || e.message).slice(0, 900)));
page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GL Driver|favicon/.test(m.text()) && console.log(m.type(), m.text().slice(0, 300)));
const people = opt('people', '');
const query = new URLSearchParams({ map: 'town', quality: opt('quality', 'high'), f: '', ...(people && { people }), ...(args.includes('--solid') && { solid: 1 }) });
await page.goto(`http://127.0.0.1:${server.address().port}/tools/bench.html?${query}`);
await page.waitForFunction(() => window.ready, null, { timeout: 60000 }).catch(() => console.log('never ready', failed || ''));
if (!failed) {
  console.log(`built in ${Math.round(await page.evaluate(() => window.prepareMs))} ms`);
  if (opt('tell')) await page.evaluate((s) => window.tell(s), JSON.parse(opt('tell')));
  let worst = null;
  for (const name of list) {
    const [p, look, fov] = VIEWS[name];
    const cost = await page.evaluate(([a, b, c]) => {
      window.shoot(a, b, c);
      return window.shoot(a, b, c);
    }, [p, look, fov]);
    await page.screenshot({ path: path.join(folder, `${name}.jpg`), quality: 86, type: 'jpeg' });
    console.log(`${name.padEnd(11)} ${String(cost.calls).padStart(4)} calls ${String(cost.triangles).padStart(7)} triangles`);
    if (!worst || cost.triangles > worst.triangles) worst = { name, ...cost };
  }
  if (worst) console.log(`most: ${worst.name}, ${worst.calls} calls, ${worst.triangles} triangles (people, shadows and after effects included)`);
} else console.log(failed);
await browser.close();
server.close();
