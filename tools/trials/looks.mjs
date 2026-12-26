// Does the mouse turn the view just as far with a key held down as without, also when the page is busy and movements come bundled? node looks.mjs
// Then the same as Firefox tells it (parts of a captured mouse that say nothing, or say where it is).
import { open } from './drive.mjs';
const { page, wrong, close } = await open({ w: 1280, h: 720, quality: 'low', query: '' });
try {
  await page.waitForTimeout(1500);
  const b = page.locator('button', { hasText: /step out/i }).first();
  await b.click();
  await page.waitForFunction(() => game.town && game.shown?.fighters?.length > 0 && game.shown.me >= 0, null, { polling: 100 });
  await page.waitForTimeout(1500);
  await page.mouse.move(640, 300);
  await page.mouse.down(); await page.mouse.up();
  await page.waitForTimeout(1200);
  // Everything a poll hands on as "look" is added up; every movement the browser reports is written down with its parts.
  await page.evaluate(() => {
    window.sum = 0; window.seen = []; window.lie = null;
    const poll = game.controls.poll.bind(game.controls);
    game.controls.poll = (now) => { const w = poll(now); window.sum += w.look[0]; return w; };
    const own = PointerEvent.prototype.getCoalescedEvents;
    PointerEvent.prototype.getCoalescedEvents = function () {
      const parts = own.call(this);
      window.seen.push([this.movementX, parts.length, parts.reduce((n, c) => n + c.movementX, 0)]);
      if (!window.lie) return parts;
      return parts.map((c) => ({ movementX: window.lie === 'nothing' ? 0 : c.clientX, movementY: window.lie === 'nothing' ? 0 : c.clientY, clientX: c.clientX, clientY: c.clientY, timeStamp: c.timeStamp }));
    };
  });
  const captured = await page.evaluate(() => !!document.pointerLockElement);
  console.log('mouse captured:', captured, ' walking:', await page.evaluate(() => game.controls.walking));
  for (const [name, key, lie] of [['nothing held', null, null], ['W held', 'KeyW', null], ['W held, parts say nothing', 'KeyW', 'nothing'], ['W held, parts say where', 'KeyW', 'where']]) {
    await page.evaluate((l) => { window.sum = 0; window.seen = []; window.lie = l; }, lie);
    if (key) await page.keyboard.down(key);
    for (let i = 0; i < 40; i++) await page.mouse.move(640 + (i % 2 ? 0 : 0) + i * 5, 300);
    for (let i = 40; i >= 0; i--) await page.mouse.move(640 + i * 2, 300);
    await page.waitForTimeout(600);
    if (key) await page.keyboard.up(key);
    const r = await page.evaluate(() => ({ sum: window.sum, events: window.seen.length, bundled: window.seen.filter((s) => s[1] > 1).length, apart: Math.max(0, ...window.seen.map((s) => Math.abs(s[0] - s[2]))) }));
    console.log(`${name}: turned ${(r.sum * 57.3).toFixed(2)} degrees; ${r.events} movements asked for their parts, ${r.bundled} with more than one, parts and whole at most ${r.apart} px apart`);
    await page.mouse.move(640, 300);
    await page.waitForTimeout(300);
  }
} catch (e) { console.log('FAILED', e.message.slice(0, 400)); }
finally { console.log('WRONG', [...new Set(wrong)].filter((s) => !/ReadPixels|parallel_shader|requestFullscreen/.test(s)).join('\n').slice(0, 400)); await close(); }
