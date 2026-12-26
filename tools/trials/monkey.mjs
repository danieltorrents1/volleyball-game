// Somebody who presses everything, everywhere, for many minutes: does anything break, stick or grow? node monkey.mjs [seed] [minutes of play] [phone]
import { handy, open } from './drive.mjs';
const seed = +(process.argv[2] || 1);
const minutes = +(process.argv[3] || 6);
const phone = process.argv[4] === 'phone';
const { page, wrong, close } = await open(phone ? { w: 844, h: 390, touch: true } : { w: 960, h: 540, quality: 'low' });
try {
  await page.waitForFunction(() => game.town && game.shown?.fighters?.length > 0 && game.shown.me >= 0);
  await page.waitForTimeout(3000);
  await page.evaluate(() => hold());
  await page.waitForFunction(() => waiting() > 0);
  await handy(page);
  await page.evaluate(async ([s, t]) => {
    if (!t) fake(); quick(true); pass(0.5);
    let r = s * 7919 + 13; globalThis.rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647);
    const T = await import(new URL('shared/town.js', location.href).href); globalThis.T = T;
    globalThis.log = { nan: 0, noMe: 0, most: 0, screens: {}, boards: {}, busy: 0, stuck: 0, slow: 0, walls: 0, held: 0 };
    globalThis.play = (secs) => {
      const g = game; let until = 0; const down = new Set(); let btn = 0;
      const lets = () => { for (const k of down) key(k, false); down.clear(); if (btn) { mouse(0, 0, 0, 'pointerup', btn === 1 ? 0 : 2); btn = 0; } };
      for (let n = 0; n < secs * 60; n++) {
        if (n % 1500 === 0) { // every 25 seconds somewhere else
          lets();
          const f = g.room?.match?.sim?.fighters.find((o) => o.id === g.shown.me);
          if (f?.alive && !g.town?.see?.at && Math.abs(f.pelvis.y) < 3) { const [x, z] = T.WAYS.nodes[Math.floor(rnd() * T.WAYS.nodes.length)]; f.place([x, 0.15, z], rnd() * 6.28); }
        }
        if (n >= until) {
          const c = rnd();
          until = n + 4 + Math.floor(rnd() * 40);
          if (c < 0.35) { lets(); const k = ['KeyW', 'KeyW', 'KeyW', 'KeyA', 'KeyD', 'KeyS'][Math.floor(rnd() * 6)]; key(k, true); down.add(k); if (rnd() < 0.3) { key('ShiftLeft', true); down.add('ShiftLeft'); } }
          else if (c < 0.5) { const k = ['KeyE', 'KeyE', 'KeyE', 'Space', 'KeyQ', 'KeyC', 'KeyR'][Math.floor(rnd() * 7)]; key(k, true); down.add(k); }
          else if (c < 0.56) { const k = ['KeyX', 'KeyM', 'KeyT', 'KeyX'][Math.floor(rnd() * 4)]; key(k, true); key(k, false); }
          else if (c < 0.8) { const b = rnd() < 0.75 ? 1 : 2; if (btn) { mouse(0, 0, 0, 'pointerup', btn === 1 ? 0 : 2); btn = 0; } else { mouse(0, 0, b, 'pointerdown', b === 1 ? 0 : 2); btn = b; } }
          else if (c < 0.9) { const list = [...document.querySelectorAll('button')].filter((q) => q.offsetParent && !q.disabled && !/leave|reset|menu/i.test(`${q.textContent}${q.getAttribute('aria-label') || ''}`)); if (list.length) { const q = list[Math.floor(rnd() * list.length)]; log.last = q.textContent.trim().slice(0, 40); q.click(); } }
          else if (c < 0.93) { lets(); const q = [...document.querySelectorAll('button')].find((o) => o.offsetParent && /^(close|back to it)$/i.test(o.getAttribute('aria-label') || o.textContent.trim())); q?.click(); }
          else lets();
        }
        mouse((rnd() - 0.5) * 60, (rnd() - 0.5) * 24, btn);
        const t0 = performance.now(); // our own clock stands still: count real time apart
        quick(n % 120 !== 0);
        step(1000 / 60);
        const cam = g.camera; const me = meNow();
        if (!cam.p.every(Number.isFinite) || !Number.isFinite(cam.yaw + cam.pitch + cam.fov)) log.nan++;
        if (!me) log.noMe++;
        if (g.shown?.fighters.some((f) => f.solid !== undefined && !(f.solid >= 0 && f.solid <= 1))) log.solid = (log.solid || 0) + 1;
        const sc = g.ui.screen; log.screens[sc] = (log.screens[sc] || 0) + 1;
        const at = g.town?.see?.at?.key; if (at) log.boards[at] = (log.boards[at] || 0) + 1;
        if (g.ui.busy) log.held++;
        if (!g.town) { log.out = (log.out || 0) + 1; }
      }
      lets();
    };
  }, [seed, phone]);
  const t0 = Date.now();
  let last = '';
  for (let m = 0; m < minutes * 2; m++) {
    const r = await page.evaluate(() => { try { play(30); } catch (e) { return `BROKE ${(e.stack || e.message).slice(0, 500)}`; } const i = game.stage.renderer.info; return `programs ${i.programs.length} geo ${i.memory.geometries} tex ${i.memory.textures} nodes ${document.querySelectorAll('*').length} heap ${Math.round((performance.memory?.usedJSHeapSize || 0) / 1e6)} fighters ${game.shown.fighters.length} views ${game.stage.views.size} items ${game.shown.items.length} purse ${game.town?.see?.mine?.save?.cash} at ${meNow()?.pos.slice(6, 9).map((v) => +v.toFixed(1))} last "${log.last}"`; });
    console.log(`${(m / 2 + 0.5).toFixed(1)} min, ${((Date.now() - t0) / 1000).toFixed(0)} s:`, r);
    if (wrong.length > 40) break;
  }
  console.log(JSON.stringify(await page.evaluate(() => log)));
} catch (e) { console.log('FAILED', (e.stack || e.message).slice(0, 900)); } finally {
  const list = {}; for (const w of wrong) if (!/ReadPixels|parallel_shader|requestFullscreen|pointer lock/i.test(w)) list[w] = (list[w] || 0) + 1;
  console.log('WRONG', Object.entries(list).map(([k, n]) => `${n}x ${k}`).join('\n').slice(0, 3000));
  await close();
}
