// The real page with a clock of our own: time only goes by when we say so, so that a slow machine sees what a quick one would.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
let playwright;
try {
  playwright = require('playwright');
} catch {
  playwright = require(`${require('node:child_process').execSync('npm root -g')}`.trim() + '/playwright');
}
const { chromium } = playwright;
export const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const OUT = process.env.OUT || path.join(tmpdir(), 'london-trials'); // where the pictures go
mkdirSync(OUT, { recursive: true });
console.log('pictures:', OUT);

export async function open({ w = 960, h = 540, touch = false, quality = 'low', query = '&town', keep = null } = {}) {
  const server = spawn(process.execPath, ['server.js', '--port', String(5300 + (process.pid % 600))], { cwd: ROOT, stdio: ['ignore', 'pipe', 'inherit'] });
  // Whatever happens to the trial, its server goes with it.
  process.on('exit', () => server.kill());
  for (const end of ['SIGTERM', 'SIGINT']) process.once(end, () => process.exit(1));
  const address = await new Promise((done, fail) => {
    let said = '';
    server.stdout.on('data', (d) => (said += d) && /http:\S+/.test(said) && done(/http:\S+/.exec(said)[0]));
    server.on('exit', () => fail(new Error('the server has stopped')));
  });
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio'] });
  const context = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: touch, isMobile: touch });
  const page = await context.newPage();
  page.setDefaultTimeout(60000);
  const wrong = [];
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) wrong.push(m.text().slice(0, 300)); });
  page.on('pageerror', (e) => wrong.push((e.stack || e.message).slice(0, 600)));
  await page.addInitScript((kept) => {
    if (kept) for (const [k, v] of Object.entries(kept)) localStorage.setItem(`london-simulator.${k}`, JSON.stringify(v));
    const real = performance.now.bind(performance);
    const raf = window.requestAnimationFrame.bind(window);
    const q = [];
    let own = false;
    let t = 0;
    performance.now = () => (own ? t : real());
    Object.defineProperty(Event.prototype, 'timeStamp', { get() { return performance.now(); } });
    window.requestAnimationFrame = (cb) => { if (!own) return raf(cb); q.push(cb); return q.length; };
    window.hold = () => { t = real(); own = true; };
    window.step = (ms) => { t += ms; for (const cb of q.splice(0)) cb(t); };
    window.waiting = () => q.length;
  }, keep);
  const close = async () => {
    await browser.close().catch(() => {});
    server.kill();
  };
  try {
    await page.goto(`${address}?debug&quality=${quality}${touch ? '&touch' : ''}${query}`);
    await page.waitForFunction(() => globalThis.game && !document.getElementById('loading'), null, { timeout: 150000 });
  } catch (e) {
    console.log('THE PAGE DOES NOT COME UP', wrong.join('\n').slice(0, 1500));
    await close();
    throw e;
  }
  return { page, wrong, close, address };
}

/** In the page: helpers for walking and looking. */
export async function handy(page) {
  await page.evaluate(() => {
    const g = globalThis.game;
    const render = g.stage.renderer.render.bind(g.stage.renderer);
    globalThis.quick = (on) => { g.stage.renderer.render = on ? () => {} : render; };
    const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    globalThis.wrap = wrap;
    globalThis.key = (code, down) => window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, bubbles: true, cancelable: true }));
    globalThis.mouse = (dx, dy, buttons = 0, type = 'pointermove', button = -1) => document.getElementById('touch').dispatchEvent(new PointerEvent(type, { pointerType: 'mouse', pointerId: 1, movementX: Math.round(dx), movementY: Math.round(dy), clientX: innerWidth / 2, clientY: innerHeight / 2, buttons, button, bubbles: true, cancelable: true }));
    globalThis.meNow = () => { const v = g.shown; return v?.fighters.find((f) => f.id === v.me) || null; };
    globalThis.fake = () => Object.defineProperty(document, 'pointerLockElement', { configurable: true, get: () => (globalThis.freedNow ? null : document.getElementById('touch')) });
    globalThis.note = () => {
      const c = g.camera;
      const me = meNow();
      return { p: [...c.p], yaw: c.yaw, pitch: c.pitch, fov: c.fov, ghost: c.ghost, free: c.free, arm: c.arm, cuts: c.cuts, left: c.left, me: me && [me.pos[6], me.pos[7], me.pos[8]], head: me && [me.pos[0], me.pos[1], me.pos[2]], vel: me && Math.hypot(me.vel[0], me.vel[2]), away: me?.away, w: me?.w, at: g.town?.see.mine?.at, zone: g.town?.see.zone, fighting: g.town?.walk.fighting, target: g.lock.id };
    };
    /** Walks through the points as somebody with a mouse would. Returns what the camera did in every picture. */
    globalThis.walkTo = (points, { most = 60, fps = 60, near = 0.7, look = 0, stroll = false } = {}) => {
      const list = [];
      key('KeyW', true);
      if (stroll) key('ShiftLeft', true);
      let i = 0;
      for (let n = 0; n < most * fps && i < points.length; n++) {
        const me = meNow();
        if (me) {
          const [x, z] = points[i];
          const dx = x - me.pos[6];
          const dz = z - me.pos[8];
          if (Math.hypot(dx, dz) < near) { i++; continue; }
          const err = wrap(Math.atan2(dx, dz) - g.camera.gaze.yaw);
          const turn = Math.max(-3.2 / fps, Math.min(3.2 / fps, err * 0.14));
          const tilt = Math.max(-0.02, Math.min(0.02, (look - 0.14 - g.camera.gaze.tilt) * 0.1));
          mouse(-turn / 0.0022, -tilt / 0.0022);
        }
        step(1000 / fps);
        list.push(note());
      }
      key('KeyW', false);
      if (stroll) key('ShiftLeft', false);
      return { list, got: i };
    };
    globalThis.pass = (secs, fps = 60, each = null) => {
      const list = [];
      for (let n = 0; n < secs * fps; n++) {
        each?.(n / fps, 1 / fps);
        step(1000 / fps);
        list.push(note());
      }
      return list;
    };
  });
}

/** The last words of every trial: what the page complained about, the same thing only once, or that there was nothing. */
export function verdict(wrong) {
  const list = {};
  for (const w of wrong) if (!/ReadPixels|parallel_shader|requestFullscreen|pointer lock/i.test(w)) list[w] = (list[w] || 0) + 1;
  const said = Object.entries(list).map(([k, n]) => `${n}x ${k}`);
  console.log(said.length ? `WRONG\n${said.join('\n').slice(0, 3000)}` : 'all good');
}

/** The biggest jumps of the camera between two pictures: how far it moved more than the player did, and how far it turned. */
export function jumps(list, fps = 60) {
  let worst = { by: 0 };
  let turn = { by: 0 };
  let low = 9;
  let far = 0;
  let near = 99;
  let ghosts = 0;
  let over = 0;
  for (let i = 1; i < list.length; i++) {
    const [a, b] = [list[i - 1], list[i]];
    if (!a.me || !b.me || a.cuts !== b.cuts) continue;
    const by = Math.hypot(...b.p.map((v, k) => v - a.p[k]));
    if (by > worst.by) worst = { by, i, t: i / fps, me: b.me.map((v) => +v.toFixed(2)), arm: [a.arm, b.arm] };
    if (by > 0.25) over++;
    const t = Math.abs(Math.atan2(Math.sin(b.yaw - a.yaw), Math.cos(b.yaw - a.yaw))) + Math.abs(b.pitch - a.pitch);
    if (t > turn.by) turn = { by: t, i, t: i / fps };
    const d = Math.hypot(...b.p.map((v, k) => v - b.head[k]));
    far = Math.max(far, d);
    near = Math.min(near, d);
    low = Math.min(low, b.p[1] - (b.me[1] - 0.92));
    if (b.ghost < 1) ghosts++;
  }
  return { frames: list.length, worst, over, turn, far, near, low, ghosts };
}
