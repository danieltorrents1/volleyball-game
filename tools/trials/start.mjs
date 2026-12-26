// The owner's very first click: a real mouse on "Step out of the station", as early as anybody can, and how long until one stands in the streets. node start.mjs
import { open } from './drive.mjs';
for (const wait of [0, 400, 3000]) {
  const { page, wrong, close } = await open({ w: 1280, h: 720, quality: 'low', query: '' });
  try {
    await page.waitForTimeout(wait);
    const b = page.locator('button', { hasText: /step out/i }).first();
    const box = await b.boundingBox();
    const t0 = Date.now();
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    const clicked = Date.now() - t0;
    await page.waitForFunction(() => game.town && game.shown?.fighters?.length > 0 && game.shown.me >= 0, null, { polling: 100 });
    const there = Date.now() - t0;
    await page.waitForFunction(() => game.stage.views.size > 0 && [...game.stage.views.values()].some((v) => v.body), null, { polling: 100 });
    console.log(`waited ${wait} ms after the sign: click taken after ${clicked} ms, in the streets after ${there} ms, somebody drawn after ${Date.now() - t0} ms`);
  } catch (e) { console.log(`waited ${wait} ms: FAILED`, e.message.slice(0, 200), await page.evaluate(() => `${game.scene} ${game.ui.screen} town ${!!game.town} room ${!!game.room} shown ${game.shown?.map}`).catch(() => 'page busy')); }
  finally { console.log('WRONG', [...new Set(wrong)].filter((s) => !/ReadPixels|parallel_shader|requestFullscreen/.test(s)).join('\n').slice(0, 400)); await close(); }
}
