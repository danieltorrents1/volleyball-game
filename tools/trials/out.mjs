// The very first seconds: title, "Step out of the station", what one sees, then nothing but W (or the thumb) held down. node out.mjs [phone]
import { OUT, handy, open } from './drive.mjs';
const phone = process.argv[2] === 'phone';
const { page, wrong, close } = await open(phone ? { w: 844, h: 390, touch: true, query: '' } : { w: 1280, h: 720, quality: 'low', query: '' });
const tag = phone ? 'outp' : 'out';
const shot = async (name) => { await page.evaluate(() => { quick(false); step(16.67); quick(true); }); await page.screenshot({ path: `${OUT}/${tag}-${name}.jpg`, type: 'jpeg', quality: 82 }); };
try {
  await page.waitForTimeout(2500);
  await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.offsetParent && /step out/i.test(b.textContent)).click());
  await page.waitForFunction(() => game.town && game.shown?.fighters?.length > 0 && game.shown.me >= 0);
  await page.evaluate(() => hold());
  await page.waitForFunction(() => waiting() > 0);
  await handy(page);
  await page.evaluate((p) => {
    if (!p) fake();
    quick(true); pass(0.6);
    globalThis.finger = (id, type, x, y) => document.getElementById('touch').dispatchEvent(new PointerEvent(type, { pointerType: 'touch', pointerId: id, clientX: x, clientY: y, bubbles: true, cancelable: true }));
  }, phone);
  await shot('0-first');
  const where = () => page.evaluate(() => { const m = meNow(); const c = game.camera; return `me ${m.pos.slice(6, 9).map((v) => v.toFixed(1))} looks ${c.yaw.toFixed(2)} camera ${c.p.map((v) => v.toFixed(1))} arm ${c.arm?.toFixed(2)} protect ${m.protect} away ${m.away} words "${[...document.querySelectorAll('.sign, .toast, .hint, .news, .zone')].filter((q) => q.offsetParent).map((q) => q.textContent.trim()).join(' / ').slice(0, 160)}"`; });
  console.log('first', await where());
  await page.evaluate((p) => { if (p) { finger(1, 'pointerdown', 140, 270); finger(1, 'pointermove', 140, 200); } else key('KeyW', true); }, phone);
  for (let s = 1; s <= 8; s++) { await page.evaluate(() => pass(0.75)); console.log(`${(s * 0.75).toFixed(2)} s`, await where()); if (s === 2 || s === 5 || s === 8) await shot(`${s}-walk`); }
  await page.evaluate((p) => { if (p) finger(1, 'pointerup', 140, 200); else key('KeyW', false); pass(0.5); }, phone);
} catch (e) { console.log('FAILED', (e.stack || e.message).slice(0, 700)); } finally { console.log('WRONG', [...new Set(wrong)].filter((s) => !/ReadPixels|parallel_shader|requestFullscreen/.test(s)).join('\n').slice(0, 600)); await close(); }
