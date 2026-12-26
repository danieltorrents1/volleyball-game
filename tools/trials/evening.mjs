// A whole evening in one go, the way somebody plays it: title, first steps, High Street, a counter, over the border, a fight, the win, the Cage, after it, beaten, the next life.
// node evening.mjs [low|high] [names of scenes to keep]
import { OUT, handy, open } from './drive.mjs';
const [w, h] = process.env.PHONE ? [844, 390] : [1280, 720];
const { page, wrong, close } = await open({ w, h, touch: !!process.env.PHONE, quality: process.argv[2] || 'low', query: '' });
let i = 0;
const names = [];
const only = process.env.ONLY ? process.env.ONLY.split(',') : null;
const shot = async (name) => { if (only && !only.some((o) => name.startsWith(o))) return; await page.evaluate(() => { quick(false); step(16.67); quick(true); }); const path = `${OUT}/ev-${String(i++).padStart(2, '0')}-${name}.jpg`; names.push(path); await page.screenshot({ path, type: 'jpeg', quality: 82 }); };
const say = async (name) => console.log(name, await page.evaluate(() => { const c = game.camera; const m = meNow(); return `${game.ui.screen} ${m ? m.pos.slice(6, 9).map((v) => v.toFixed(1)) : 'nobody'} fighting ${game.town?.walk.fighting} arm ${c.arm.toFixed(2)} ghost ${c.ghost.toFixed(2)} use ${JSON.stringify(game.town?.usable ?? null)?.slice(0, 80)}`; }));
try {
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${OUT}/ev-title.jpg`, type: 'jpeg', quality: 82 });
  console.log('buttons', await page.evaluate(() => [...document.querySelectorAll('button')].filter((b) => b.offsetParent).map((b) => b.textContent.trim().slice(0, 30)).join(' | ')));
  await page.evaluate(() => { const b = [...document.querySelectorAll('button')].filter((q) => q.offsetParent).find((q) => /street|camlock|out/i.test(q.textContent)); b.click(); });
  await page.waitForTimeout(700);
  console.log('then', await page.evaluate(() => `${game.ui.screen}: ${[...document.querySelectorAll('button')].filter((b) => b.offsetParent).map((b) => b.textContent.trim().slice(0, 30)).join(' | ')}`));
  if (!(await page.evaluate(() => !!game.town))) await page.evaluate(() => { const b = [...document.querySelectorAll('button')].filter((q) => q.offsetParent).find((q) => /go|out|start|street/i.test(q.textContent)); b?.click(); });
  await page.waitForFunction(() => game.town && game.shown?.fighters?.length > 0 && game.shown.me >= 0);
  await page.evaluate(() => hold());
  await page.waitForFunction(() => waiting() > 0);
  await handy(page);
  await page.evaluate((phone) => { if (!phone) fake(); quick(true); pass(1.2); }, !!process.env.PHONE);
  await shot('first'); await say('first');
  // out into the High Street
  console.log('walk', await page.evaluate(async () => { const t = await import(new URL('shared/town.js', location.href).href); const at = (n) => t.WAYS.nodes[t.WAYS.names.indexOf(n)]; const m = meNow().pos; const all = t.WAYS.nodes.map((p, k) => [t.WAYS.names[k], Math.hypot(p[0] - m[6], p[1] - m[8])]).sort((a, b) => a[1] - b[1]).slice(0, 3); const r = walkTo([at(all[0][0]), at('e5'), at('e4'), at('e3')], { most: 14 }); return `${JSON.stringify(all)} got ${r.got}`; }));
  await shot('walk'); await say('walk');
  const put = (x, z, yaw, secs = 0.8) => page.evaluate(([a, b, c, s]) => { const f = game.room.match.sim.fighters.find((o) => o.id === game.shown.me); f.place([a, 0.15, b], c); pass(0.1); game.camera.gaze.yaw = c; pass(s); }, [x, z, yaw, secs]);
  await page.evaluate(() => { const c = game.camera; for (let k = 0; k < 40; k++) { mouse(-20, 0); step(16.67); } pass(0.5); });
  await shot('look-round'); await say('look');
  // somebody with a blade comes on the road
  await put(16, 16, 0);
  console.log('foe', await page.evaluate(() => {
    const { sim } = game.room.match; const me = sim.fighters.find((o) => o.id === game.shown.me);
    const p = sim.fighters.find((o) => o.alive && o.id !== me.id && o.held && o.held.key !== 'hands') ?? sim.fighters.find((o) => o.alive && o.id !== me.id);
    globalThis.foe = p.id; p.place([me.pelvis.x + 0.5, 0.15, me.pelvis.z + 5], Math.PI); if (p.away) p.pull(); if (me.away) me.pull(); pass(0.9); return `${game.session.timeline.who(p.id)?.name} ${p.held?.key ?? JSON.stringify(p.held)}`; }));
  await shot('danger'); await say('danger');
  await page.evaluate(() => { const g = game; for (let k = 0; k < 90; k++) { const { sim } = g.room.match; const me = sim.fighters.find((o) => o.id === g.shown.me); if (k % 45 === 20) { mouse(0, 0, 1, 'pointerdown', 0); } if (k % 45 === 24) mouse(60, 30, 1); if (k % 45 === 28) mouse(0, 0, 0, 'pointerup', 0); step(16.67); } });
  await shot('fight'); await say('fight');
  await page.evaluate(() => { const { sim } = game.room.match; const f = sim.fighters.find((o) => o.id === foe); sim.kill(f, 'cut', game.shown.me, 0); pass(1.2); });
  await shot('won'); await say('won');
  await page.evaluate(() => pass(3));
  await shot('won-later'); await say('won later');
  // the Cage
  await page.evaluate(() => {
    const { sim, cage } = game.room.match; const me = sim.fighters.find((o) => o.id === game.shown.me);
    const p = sim.fighters.filter((o) => o.alive && o.id !== me.id).sort((a, b) => Math.hypot(a.pelvis.x + 22, a.pelvis.z - 12) - Math.hypot(b.pelvis.x + 22, b.pelvis.z - 12))[0];
    globalThis.rival = p.id;
    me.place([-23, 0.15, 9], 0); p.place([-22, 0.15, 9], 0); pass(0.2);
    const [mine, theirs] = [game.session.id, game.session.timeline.owners.get(p.id)];
    cage.hears(mine, { a: 'call', id: theirs, kind: 0 }); cage.hears(theirs, { a: 'answer', yes: true }); pass(1);
  });
  for (let k = 0; k < 40 && (await page.evaluate(() => { pass(0.25); return game.room.match.cage.bout?.phase ?? 'none'; })) === 'none'; k++);
  await page.evaluate(() => pass(1));
  await shot('cage-count'); await say('cage count');
  for (let k = 0; k < 40 && (await page.evaluate(() => { pass(0.25); return game.room.match.cage.bout?.phase ?? 'none'; })) !== 'fight'; k++);
  await page.evaluate(() => pass(0.8));
  await shot('cage-fight'); await say('cage fight');
  await page.evaluate(() => { const { sim } = game.room.match; sim.kill(sim.fighters.find((o) => o.id === rival), 'cut', game.shown.me, 0); pass(1.5); });
  await shot('cage-won'); await say('cage won');
  await page.evaluate(() => pass(4));
  await shot('cage-after'); await say('cage after');
  await page.evaluate(() => { for (let k = 0; k < 45; k++) { mouse(-22, 0); step(16.67); } pass(0.6); });
  await shot('cage-after-turned'); await say('cage after turned');
  await page.evaluate(() => { walkTo([[-31, 12], [-26, 12], [-26, 8]], { most: 8 }); });
  await shot('cage-left'); await say('left');
  // beaten
  await put(16, 16, 0);
  await page.evaluate(() => { const { sim } = game.room.match; const me = sim.fighters.find((o) => o.id === game.shown.me); const p = sim.fighters.find((o) => o.alive && o.id !== me.id); p.place([me.pelvis.x + 0.4, 0.15, me.pelvis.z + 1.6], Math.PI); if (p.away) p.pull(); if (me.away) me.pull(); pass(0.6); sim.kill(me, 'cut', p.id, 0); pass(1.5); });
  await shot('beaten'); await say('beaten');
  await page.evaluate(() => pass(5));
  await shot('beaten-later'); await say('beaten later');
} catch (e) { console.log('FAILED', (e.stack || e.message).slice(0, 900)); } finally {
  console.log('WRONG', JSON.stringify([...new Set(wrong)].filter((s) => !/ReadPixels|parallel_shader|requestFullscreen/.test(s))).slice(0, 1500));
  console.log(names.join(' '));
  await close();
}
