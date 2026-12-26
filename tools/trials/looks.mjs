// Does the mouse turn the view just as far with a key held down as without, also when the page is slow and movements come bundled? node looks.mjs
// Both lines have to say about the same, 13 to 15 degrees (a made-up mouse loses a step whenever the browser puts it back). How Firefox and Safari tell it: test/input.test.js.
import { open } from './drive.mjs';
const { page, wrong, close } = await open({ w: 640, h: 360, quality: 'low', query: '' });
try {
  await page.waitForTimeout(1500);
  await page.locator('button', { hasText: /step out/i }).first().click();
  await page.waitForFunction(() => game.town && game.shown?.fighters?.length > 0 && game.shown.me >= 0, null, { polling: 100 });
  await page.waitForTimeout(1500);
  await page.mouse.move(320, 150);
  await page.mouse.down();
  await page.mouse.up();
  await page.waitForTimeout(1200);
  // Every "look" that a frame hands on is added up, and every movement the browser reports is written down with its parts.
  await page.evaluate(() => {
    window.sum = 0;
    window.seen = [];
    const poll = game.controls.poll.bind(game.controls);
    game.controls.poll = (now) => {
      const wish = poll(now);
      window.sum += wish.look[0];
      return wish;
    };
    const own = PointerEvent.prototype.getCoalescedEvents;
    PointerEvent.prototype.getCoalescedEvents = function () {
      const parts = own.call(this);
      if (this.movementX) window.seen.push(parts.length);
      return parts;
    };
  });
  console.log('mouse captured:', await page.evaluate(() => !!document.pointerLockElement), ' walking:', await page.evaluate(() => game.controls.walking));
  // A slow machine draws a picture now and then only: what counts is what has been asked for by then, not the time.
  const drawn = () => page.evaluate(() => new Promise((done) => { let n = 0; const f = () => (++n > 4 ? done() : requestAnimationFrame(f)); f(); }));
  for (const [name, key] of [['nothing held', null], ['W held', 'KeyW']]) {
    await page.evaluate(() => { window.sum = 0; window.seen = []; });
    if (key) await page.keyboard.down(key);
    // Not one after the other: quicker than the page draws, so that the browser has to bundle them. (The first part of a made-up mouse is a leap to its place, which the game has to throw away.)
    await Promise.all(Array.from({ length: 24 }, (_, i) => page.mouse.move(320 + (i + 1) * 5, 150)));
    await drawn();
    if (key) await page.keyboard.up(key);
    const r = await page.evaluate(() => ({ sum: window.sum, seen: window.seen }));
    console.log(`${name}: turned ${(r.sum * 57.3).toFixed(2)} degrees; bundles of ${r.seen.join(', ')}`);
    await page.mouse.move(320, 150);
    await drawn();
  }
} catch (e) {
  console.log('FAILED', e.message.slice(0, 400));
} finally {
  console.log('WRONG', [...new Set(wrong)].filter((s) => !/ReadPixels|parallel_shader|requestFullscreen/.test(s)).join('\n').slice(0, 400));
  await close();
}
