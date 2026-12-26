// The menu, the options and the help, out in the streets and from the title. node menus.mjs [phone]
import { OUT, handy, open } from './drive.mjs';
const phone = process.argv[2] === 'phone';
const tag = phone ? 'mp' : 'm';
const { page, wrong, close } = await open(phone ? { w: 844, h: 390, touch: true } : { w: 1280, h: 720, quality: 'low' });
let i = 0;
const shot = async (name) => { await page.evaluate(() => { quick(false); step(16.67); quick(true); }); await page.screenshot({ path: `${OUT}/${tag}-${String(i++).padStart(2, '0')}-${name}.jpg`, type: 'jpeg', quality: 80 }); };
const buttons = () => page.evaluate(() => [...document.querySelectorAll('button,[role=button]')].filter((b) => b.offsetParent).map((b) => (b.textContent.trim() || b.getAttribute('aria-label') || b.className).slice(0, 26)).join(' | '));
const press = (re) => page.evaluate((s) => { const b = [...document.querySelectorAll('button,[role=button]')].filter((q) => q.offsetParent).find((q) => new RegExp(s, 'i').test(`${q.textContent.trim()} ${q.getAttribute("aria-label") || ""}`.trim())); b?.click(); pass(0.4); return !!b; }, re);
try {
  await page.waitForFunction(() => game.town && game.shown?.fighters?.length > 0 && game.shown.me >= 0);
  await page.waitForTimeout(2500);
  await page.evaluate(() => hold());
  await page.waitForFunction(() => waiting() > 0);
  await handy(page);
  await page.evaluate((t) => { if (!t) fake(); quick(true); pass(1); }, phone);
  console.log('in the street:', await buttons());
  await press('^menu');
  await shot('menu'); console.log('menu:', await buttons());
  console.log(await press('^options|settings')); await shot('options'); console.log('options:', await buttons());
  await press('^controls'); await shot('options-controls'); await press('^the fight'); await shot('options-fight'); await press('^sound'); await shot('options-sound'); await press('^controls');
  await page.evaluate(() => { const s = [...document.querySelectorAll('*')].find((e) => e.offsetParent && e.scrollHeight > e.clientHeight + 40 && getComputedStyle(e).overflowY !== 'visible' && e.clientHeight > 150 && e.tagName !== 'BODY' && e.tagName !== 'HTML'); if (s) s.scrollTop = 9999; pass(0.2); return s?.className; });
  await shot('options-below');
  await page.evaluate(() => { key('Escape', true); key('Escape', false); pass(0.4); });
  await press('^(back|close|done)');
  console.log('back:', await buttons());
  if (!(await press('how to|help|keys|controls'))) { await page.evaluate(() => { key('Escape', true); key('Escape', false); pass(0.4); }); await press('how to|help|keys|controls'); }
  await shot('help'); console.log('help:', await buttons());
  await page.evaluate(() => { const s = [...document.querySelectorAll('*')].find((e) => e.offsetParent && e.scrollHeight > e.clientHeight + 40 && getComputedStyle(e).overflowY !== 'visible' && e.clientHeight > 150 && e.tagName !== 'BODY' && e.tagName !== 'HTML'); if (s) s.scrollTop = 9999; pass(0.2); });
  await shot('help-below');
} catch (e) { console.log('FAILED', (e.stack || e.message).slice(0, 700)); } finally { console.log('WRONG', [...new Set(wrong)].filter((s) => !/ReadPixels|parallel_shader/.test(s)).join('\n').slice(0, 600)); await close(); }
