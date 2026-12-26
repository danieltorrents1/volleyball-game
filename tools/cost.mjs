// What does one frame cost? Measure before and after every change of the drawing (budgets: CLAUDE.md).
//   node tools/cost.mjs [levels] [places] [folder for pictures]     node tools/cost.mjs high,medium town,road
//   node tools/cost.mjs --page [people] [map]                       a real fight: where the page's own time goes
// The first draws without a graphics card, in a program that plays one, and counts the processor time that takes. So the
// numbers do not depend on how busy the machine is and are good for comparing, but they are not those of a real card: that is
// 50 to 200 times quicker. The second counts what our scripts need per frame, which is much the same with a real one.
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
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
const FIGHT = 'guard:sword,slash:axe,ready:knife,ready:bat';
// [map, who stands there, eye, looks at, opening]: the dearest view of each place we know of.
const PLACES = {
  town: ['town', '', [0.6, 1.7, -6], [-0.6, 3.6, 20], 62],
  road: ['town', '', [-0.6, 1.7, -2], [-0.4, 2.2, -30], 62],
  estate: ['estate', FIGHT], shop: ['shop', FIGHT], bridge: ['bridge', FIGHT], tube: ['tube', FIGHT], bus: ['bus', FIGHT], ben: ['ben', FIGHT],
};
const FRAMES = 6;

const server = spawn(process.execPath, ['server.js', '--port', String(5200 + (process.pid % 300))], { cwd: root, stdio: ['ignore', 'pipe', 'inherit'] });
const address = await new Promise((done, fail) => {
  let said = '';
  server.stdout.on('data', (d) => (said += d) && /http:\S+/.test(said) && done(/http:\S+?(?=\/?\s|\/?$)/.exec(said)[0]));
  server.on('exit', () => fail(new Error('the server has stopped')));
});
const browser = await playwright.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const [first, ...rest] = process.argv.slice(2);
try {
  await (first === '--page' ? fight(...rest) : views(first, ...rest));
} finally {
  await browser.close();
  server.kill();
}

/** Still pictures of several places on several levels. */
async function views(levels = 'high,medium,low', places = 'town,road,estate,shop,bridge', folder = null) {
  if (folder) mkdirSync(folder, { recursive: true });
  const all = await browser.newBrowserCDPSession();
  const spent = async (type) => (await all.send('SystemInfo.getProcessInfo')).processInfo.filter((p) => p.type === type).reduce((n, p) => n + p.cpuTime * 1000, 0);
  for (const level of levels.split(',')) {
    for (const name of places.split(',')) {
      const [map, who, eye = [-3.4, 1.95, 1.15], look = [0.9, 1.05, -0.35], opening = 50] = PLACES[name] || [name, FIGHT];
      const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
      page.on('pageerror', (e) => console.log('WRONG', (e.stack || e.message).slice(0, 300)));
      await page.goto(`${address}/tools/bench.html?${new URLSearchParams({ map, quality: level, f: who })}`);
      await page.waitForFunction(() => globalThis.ready, null, { timeout: 90000 });
      const draw = (n) => page.evaluate(([n, view]) => {
        const gl = document.getElementById('c').getContext('webgl2');
        let info;
        for (let i = 0; i < n; i++) {
          info = shoot(...view);
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); // waits until the picture is really there
        }
        return { calls: info.calls, triangles: info.triangles };
      }, [n, [eye, look, opening]]);
      await draw(3); // the first ones build and compile
      const [card, own] = [await spent('GPU'), await spent('renderer')];
      const { calls, triangles } = await draw(FRAMES);
      const ms = async (type, before) => (((await spent(type)) - before) / FRAMES).toFixed(0).padStart(4);
      console.log(`${level.padEnd(7)}${name.padEnd(8)}drawing ${await ms('GPU', card)} ms   page ${await ms('renderer', own)} ms   ${calls} draw calls, ${triangles} triangles`);
      if (folder) await page.screenshot({ path: path.join(folder, `${level}-${name}.png`) });
      await page.close();
    }
  }
}

/** So many people fight for twelve seconds. What do our own scripts need for a frame, and which of them? */
async function fight(people = '8', map = 'estate') {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  page.on('pageerror', (e) => console.log('WRONG', (e.stack || e.message).slice(0, 300)));
  await page.goto(`${address}/?debug&quality=medium`);
  await page.waitForFunction(() => globalThis.game?.ui.screen === 'title' && !document.getElementById('loading'), null, { timeout: 60000 });
  await page.evaluate(() => [...document.querySelectorAll('#ui button')].find((b) => b.offsetParent && b.textContent.trim().startsWith('Fight against bots')).click());
  await page.waitForFunction(() => game.ui.screen === 'setup');
  await page.evaluate(([bots, map]) => {
    const { session: s, room } = game;
    for (const p of [...room.players]) if (p.bot !== null) s.say('unbot', { id: p.id });
    s.say('settings', { mode: 'rush', target: 20, map, arms: 'all', kit: 'none' });
    for (let i = 0; i < bots; i++) s.say('bot', { level: 2 });
    s.say('start');
  }, [people - 1, map]);
  await page.waitForFunction(() => game.ui.screen === 'game' && game.shown?.phase === 2, null, { timeout: 90000 });
  await page.evaluate(() => {
    globalThis.frames = 0;
    const { stage } = game;
    const { draw } = stage;
    stage.draw = function (...a) {
      frames++;
      return draw.apply(this, a);
    };
  });
  const c = await page.context().newCDPSession(page);
  await c.send('Profiler.enable');
  await c.send('Profiler.setSamplingInterval', { interval: 250 });
  await c.send('Profiler.start');
  await page.waitForTimeout(12000);
  const { profile } = await c.send('Profiler.stop');
  const seen = await page.evaluate(() => ({ frames, people: game.shown.fighters.length, calls: game.stage.renderer.info.render.calls, triangles: game.stage.renderer.info.render.triangles }));
  const nodes = new Map(profile.nodes.map((n) => [n.id, { ...n, self: 0, up: null }]));
  for (const n of nodes.values()) for (const k of n.children || []) nodes.get(k).up = n;
  profile.samples.forEach((id, i) => (nodes.get(id).self += profile.timeDeltas[i] / 1000));
  const name = ({ callFrame: f }) => `${f.functionName || '(no name)'} ${f.url.split('/').slice(-2).join('/')}:${f.lineNumber + 1}`;
  const [own, whole] = [new Map(), new Map()];
  let all = 0;
  for (const n of nodes.values()) {
    if (/^\((idle|program|root)\)$/.test(n.callFrame.functionName)) continue;
    all += n.self;
    own.set(name(n), (own.get(name(n)) || 0) + n.self);
    const names = new Set();
    for (let k = n; k; k = k.up) names.add(name(k));
    for (const k of names) whole.set(k, (whole.get(k) || 0) + n.self);
  }
  console.log(`${seen.people} people, ${seen.calls} draw calls, ${seen.triangles} triangles: our scripts need ${(all / seen.frames).toFixed(1)} ms for a frame (${seen.frames} frames in 12 s; the fewer there are, the more steps of the fight fall to each)`);
  const top = (m, n) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${(v / seen.frames).toFixed(2).padStart(7)}  ${k}`).join('\n');
  console.log(`with everything they call\n${top(whole, 40)}\nby themselves\n${top(own, 25)}`);
}
