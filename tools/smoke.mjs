// Does the page really run? Goes through it as a person would: title, a fight against two bots, the first lessons, a night in
// One Life, and then a fight on a phone over a bad line.
//   node tools/smoke.mjs [folder for pictures]        a minute or two; ends with "all good", or says what is wrong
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
const pictures = process.argv[2];
if (pictures) mkdirSync(pictures, { recursive: true });
const wrong = [];
const start = Date.now();
const say = (...x) => console.log(((Date.now() - start) / 1000).toFixed(1).padStart(5), ...x);
const check = (what, ok, more = '') => {
  say(ok ? 'ok   ' : 'WRONG', what, more);
  if (!ok) wrong.push(what);
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const server = spawn(process.execPath, ['server.js', '--port', String(4600 + (process.pid % 300))], { cwd: root, stdio: ['ignore', 'pipe', 'inherit'] });
const address = new Promise((done, fail) => {
  let said = '';
  server.stdout.on('data', (d) => (said += d) && /http:\S+/.test(said) && done(/http:\S+/.exec(said)[0]));
  server.on('exit', () => fail(new Error('the server has stopped')));
});

/** One person at a screen. more: what to write behind the address. */
async function person(browser, name, size, more = '') {
  const context = await browser.newContext(size);
  const page = await context.newPage();
  page.setDefaultTimeout(25000);
  const mistake = (text) => check(`${name}: no mistakes in the page`, false, text.slice(0, 500));
  page.on('console', (m) => m.type() === 'error' && mistake(m.text()));
  page.on('pageerror', (e) => mistake(e.stack || e.message));
  const open = async () => {
    await page.goto(`${await address}?debug&quality=low${more}`);
    await page.waitForFunction(() => globalThis.game?.ui.screen === 'title' && !document.getElementById('loading'));
    // Notes what happens in the fights as the page hears it: who does what.
    await page.evaluate(async () => {
      globalThis.seen = [];
      globalThis.aim = await import(new URL('client/input/aim.js', location.href).href);
      const { sound } = game;
      const old = sound.event;
      sound.event = (e, view) => { seen.push({ k: e.k, mine: view.me >= 0 && (e.f === view.me || e.by === view.me) }); return old.call(sound, e, view); };
    });
  };
  await open();
  const button = (text) => [...document.querySelectorAll('#ui button')].find((b) => b.offsetParent && !b.disabled && b.textContent.trim().startsWith(text));
  return {
    page,
    /** Back at the title. If the part before got stuck somewhere, the page begins anew. */
    async home() {
      if (!(await page.evaluate(() => game.ui.screen === 'title' && !game.session))) await open();
    },
    see: (what, arg) => page.waitForFunction(what, arg),
    async press(text) {
      await page.waitForFunction(`(${button})(${JSON.stringify(text)})`);
      await page.evaluate(`(${button})(${JSON.stringify(text)}).click()`);
    },
    fighting: () => page.waitForFunction(() => game.ui.screen === 'game' && game.shown?.phase === 2 && game.shown.fighters.length > 1),
    /** How things stand: the time of the fight, how many there are, how far the next one is and where on the screen their chest is. */
    look: () => page.evaluate(() => {
      const { shown: v, camera: c, size } = game;
      const me = v.fighters.find((f) => f.id === v.me);
      const near = (f) => Math.hypot(f.pos[6] - me.pos[6], f.pos[8] - me.pos[8]);
      const foe = me && v.fighters.filter((f) => f !== me && f.alive).sort((a, b) => near(a) - near(b))[0];
      const at = foe && aim.onScreen([foe.pos[3], foe.pos[4], foe.pos[5]], c, size);
      return { t: v.t, people: v.fighters.length, alive: !!me?.alive, far: foe ? near(foe) : 0, at: at && [at[0], at[1]] };
    }),
    did: (k) => page.evaluate((k) => seen.filter((e) => e.k === k && e.mine).length, k),
    async picture(as) {
      if (!pictures) return;
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))); // or it may catch an empty canvas
      await page.screenshot({ path: path.join(pictures, `${as}.png`) });
    },
    close: () => context.close(),
  };
}

/** Walks up to the next one and strikes until a blow has been struck. walk(on), strike([x, y]): how that is done here. */
async function attack(who, walk, strike) {
  await who.page.evaluate(() => (seen.length = 0)); // the blows of the fight before do not count
  const before = await who.look();
  let now = before;
  for (let i = 0; i < 60 && now.alive && now.far > 1.5; i++) {
    await walk(true);
    await wait(80);
    now = await who.look();
  }
  await walk(false);
  const near = now.far;
  for (let i = 0; i < 8 && !(await who.did('swing')); i++) {
    now = await who.look();
    if (now.at) await strike(now.at);
    await wait(350);
  }
  return { before, near, after: await who.look(), blows: await who.did('swing') };
}

const keys = (page) => [
  (on) => page.keyboard[on ? 'down' : 'up']('w'),
  ([x, y]) => page.mouse.click(x, y),
];
/** Two thumbs: the left one walks, the right one taps. */
async function thumbs(page) {
  const wire = await page.context().newCDPSession(page);
  const touch = (type, ...at) => wire.send('Input.dispatchTouchEvent', { type, touchPoints: at.map(([x, y]) => ({ x, y, id: 1 })) });
  let down = false;
  return [
    async (on) => {
      if (on && !down) await touch('touchStart', [110, 300]);
      if (on) await touch('touchMove', [110, down ? 231 : 230]);
      else if (down) await touch('touchEnd');
      down = on;
    },
    async (at) => {
      await touch('touchStart', at);
      await touch('touchEnd');
    },
  ];
}
const DESK = { viewport: { width: 1024, height: 576 } }; // small, because all of it is drawn without a graphics chip
const PHONE = { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true };

/** A part of the way. What goes wrong in one does not keep us from trying the next. */
async function part(name, go) {
  try {
    await go();
  } catch (e) {
    check(name, false, e.message.slice(0, 600));
  }
}

let browser;
try {
  say('the server is at', await address);
  browser = await playwright.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

  const pc = await person(browser, 'computer', DESK);
  await pc.picture('1-title');

  await part('a fight against two bots', async () => {
    await pc.press('Fight against bots');
    await pc.press('Tourist');
    await pc.see(() => game.ui.screen === 'setup' && game.ui.room?.players.length === 3);
    await pc.picture('2-setup');
    await pc.press('Start the fight');
    await pc.fighting();
    const { before, near, after, blows } = await attack(pc, ...keys(pc.page));
    await pc.picture('3-fight');
    check('a fight against two bots', before.people === 3, `${before.people} people`);
    check('one walks up to them', near < before.far, `from ${before.far.toFixed(1)} m to ${near.toFixed(1)} m`);
    check('and strikes', blows > 0);
    check('time goes on', after.t > before.t, `${(after.t - before.t).toFixed(1)} s`);
    await pc.page.keyboard.press('Escape');
    await pc.see(() => game.busy);
    const { t } = await pc.look();
    await wait(400);
    const on = (await pc.look()).t - t; // the last few packets are still being shown
    check('with the menu open it stands still', on < 0.05, `${on.toFixed(3)} s`);
    await pc.press('Change the rules');
    await pc.see(() => game.ui.screen === 'setup' && game.ui.room.players.length === 3);
    await pc.page.keyboard.press('Escape');
    await pc.see(() => game.ui.screen === 'title' && !game.session);
  });

  await part('the first two lessons', async () => {
    await pc.home();
    await pc.press('Learn to fight');
    await pc.fighting();
    const lesson = () => pc.page.evaluate(() => [game.room.drill.stage.key, document.querySelector('.lesson')?.textContent || '']);
    const first = await lesson();
    await attack(pc, ...keys(pc.page));
    for (let i = 0; i < 12 && (await lesson())[0] !== 'arm'; i++) {
      const { at: [x, y] } = await pc.look();
      await pc.page.mouse.move(x - 90, y - 10);
      await pc.page.mouse.down();
      await pc.page.mouse.move(x + 90, y + 10, { steps: 4 });
      await pc.page.mouse.up();
      await wait(400);
    }
    const then = await lesson();
    check('the first two lessons', first[0] === 'walk' && then[0] === 'arm', `"${first[1]}" ... "${then[1]}"`);
    await pc.picture('4-lesson');
    await pc.page.keyboard.press('Escape');
    await pc.press('Leave');
    await pc.see(() => game.ui.screen === 'title' && !game.session);
  });

  await part('One Life', async () => {
    await pc.home();
    await pc.press('Start a life');
    await pc.see(() => game.ui.screen === 'ready');
    // A new life begins with one thing out of three: the first press looks at it, the second takes it.
    for (let i = 0; i < 2; i++) await pc.page.evaluate(() => document.querySelector('#ui .card')?.click());
    await pc.picture('5-ready');
    await pc.press('Go out');
    await pc.fighting();
    const { after, blows } = await attack(pc, ...keys(pc.page));
    check('One Life up to the first blow', blows > 0 && after.people >= 2);
    await pc.picture('6-one-life');
    await pc.page.keyboard.press('Escape');
    await pc.press('Leave');
    if (await pc.page.evaluate(() => game.life.out > 0)) await pc.press('Walk out');
    await pc.see(() => game.ui.screen === 'title' && !game.session);
    check('walking out leads home', true);
  });
  await pc.close();

  await part('a fight on a phone over a bad line', async () => {
    const phone = await person(browser, 'phone', PHONE, '&line=120,40,3');
    await phone.press('Fight against bots');
    await phone.press('Start the fight');
    await phone.fighting();
    const late = await phone.page.evaluate(() => game.room.tickNo * (1000 / 60) - game.session.timeline.at);
    check('over a line of 120 ms one sees it late by half of that, and the jitter', late > 60 && late < 200, `${late.toFixed(0)} ms`);
    const { before, near, blows } = await attack(phone, ...(await thumbs(phone.page)));
    check('a fight on a phone', near < before.far && blows > 0, `from ${before.far.toFixed(1)} m to ${near.toFixed(1)} m, blows: ${blows}`);
    await phone.picture('7-phone');
    await phone.close();
  });
} catch (e) {
  check('the way to the page', false, e.message.slice(0, 600));
} finally {
  await browser?.close();
  server.kill();
}
say(wrong.length ? `${wrong.length} WRONG: ${wrong.join('; ')}` : 'all good');
process.exit(wrong.length ? 1 : 0);
