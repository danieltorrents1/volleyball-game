// Does it really run? The way people go: the real server, two of them join over the network, fight, and one plays alone.
//   node tools/smoke.mjs [folder for pictures]        about a minute; ends with "all good", or says what is wrong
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
  playwright = require('/opt/node22/lib/node_modules/playwright');
}
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const pictures = process.argv[2];
if (pictures) mkdirSync(pictures, { recursive: true });
const port = 4600 + (process.pid % 300);
const wrong = [];
const start = Date.now();
const say = (...x) => console.log(((Date.now() - start) / 1000).toFixed(1).padStart(5), ...x);
const check = (what, ok, more = '') => {
  say(ok ? 'ok  ' : 'WRONG', what, more);
  if (!ok) wrong.push(what);
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const server = spawn(process.execPath, ['server.js', '--port', String(port)], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
let said = '';
for (const s of [server.stdout, server.stderr]) s.on('data', (d) => (said += d));
const address = async () => {
  for (let i = 0; i < 50; i++) {
    if (await fetch(`http://127.0.0.1:${port}/`).then((r) => r.ok, () => false)) return true;
    await wait(200);
  }
  return false;
};

/** One person at a screen. */
async function person(browser, name, size) {
  const context = await browser.newContext(size);
  const page = await context.newPage();
  page.setDefaultTimeout(40000);
  page.on('console', (m) => m.type() === 'error' && !/favicon/.test(m.text()) && check(`${name}: no mistakes in the page`, false, m.text().slice(0, 300)));
  page.on('pageerror', (e) => check(`${name}: no mistakes in the page`, false, (e.stack || e.message).slice(0, 500)));
  await page.goto(`http://127.0.0.1:${port}/?debug&quality=low`);
  await page.waitForFunction(() => globalThis.game?.ui.screen && !document.getElementById('loading'));
  return {
    page,
    async press(text) {
      await page.waitForFunction((t) => [...document.querySelectorAll('#ui button')].some((b) => b.offsetParent && !b.disabled && b.textContent.trim().startsWith(t)), text);
      await page.evaluate((t) => [...document.querySelectorAll('#ui button')].find((b) => b.offsetParent && !b.disabled && b.textContent.trim().startsWith(t)).click(), text);
    },
    fight: () => page.waitForFunction(() => game.ui.screen === 'game' && game.shown?.phase === 2, null, { timeout: 60000 }),
    sees: () => page.evaluate(() => ({ time: game.shown.t, people: game.shown.fighters.length })),
    picture: (as) => pictures && page.screenshot({ path: path.join(pictures, `${as}.png`) }),
  };
}

let browser;
try {
  check('the server answers', await address(), said.trim().split('\n')[0]);
  browser = await playwright.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const [pc, phone] = await Promise.all([
    person(browser, 'computer', { viewport: { width: 1280, height: 720 } }),
    person(browser, 'phone', { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }),
  ]);
  say('both pages are there');
  await pc.picture('1-title');
  await pc.press('Join the others');
  await phone.press('Join the others');
  await pc.page.waitForFunction(() => game.ui.room?.players?.length >= 2 || game.ui.room?.seats?.length >= 2);
  await pc.picture('2-lobby');
  await pc.press('Start');
  await Promise.all([pc.fight(), phone.fight()]);
  await pc.page.mouse.move(640, 330);
  await pc.page.keyboard.down('w');
  await wait(1500);
  await pc.page.keyboard.up('w');
  await pc.page.mouse.click(640, 330);
  const before = await Promise.all([pc.sees(), phone.sees()]);
  await wait(1500);
  const after = await Promise.all([pc.sees(), phone.sees()]);
  check('both see each other', after.every((v) => v.people >= 2), after.map((v) => v.people).join(' and '));
  check('time goes on for both', after.every((v, i) => v.time > before[i].time));
  await Promise.all([pc.picture('3-computer'), phone.picture('4-phone')]);
  await phone.page.context().close();

  const alone = await person(browser, 'alone', { viewport: { width: 1280, height: 720 } });
  await alone.press('Practise with bots');
  await alone.page.evaluate(() => game.ui.actions.practise(game.ui.look, { level: 1, count: 2 }));
  await alone.fight();
  await wait(1500);
  check('a fight against two bots', (await alone.sees()).people === 3);
  await alone.picture('5-bots');
} catch (e) {
  check('the way to the fight', false, e.message.slice(0, 600));
} finally {
  await browser?.close();
  server.kill();
}
if (/error/i.test(said)) check('no mistakes in the server', false, said.slice(-600));
console.log(wrong.length ? `\n${wrong.length} WRONG` : '\nall good');
process.exit(wrong.length ? 1 : 0);
