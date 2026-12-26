// An evening in the streets in one go, on the real page: every shop three times (skint, rich, skint), home, phone, talk, a crew, calls, the Cage, the floor, the end of a life, then
// somebody who presses whatever there is. Looks at every board that comes up: words cut off, over one another or off the screen, undefined, too small to read or to touch.
// node tools/trials/boards.mjs [1366x768 | 844x390t (t = a phone)] [minutes of the town] [seed]      20 minutes of the town take 2 of ours; no pictures, only the list of what is wrong
import { handy, open } from './drive.mjs';
const [size = '1366x768', minutes = '20', seed = '1'] = process.argv.slice(2);
const touch = size.endsWith('t');
const [w, h] = size.replace('t', '').split('x').map(Number);
const { page, wrong, close } = await open({ w, h, touch, quality: 'low' });
const t0 = Date.now();
const say = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(0).padStart(4), ...a);
try {
  await page.waitForFunction(() => game.town?.see.mine && game.shown?.fighters?.length > 0 && game.shown.me >= 0);
  await page.evaluate(() => hold());
  await page.waitForFunction(() => waiting() > 0);
  await handy(page);
  await page.evaluate(async ([s, touch]) => {
    fake();
    quick(true);
    game.stage.draw = () => {};
    let r = s * 7919 + 13;
    globalThis.rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
    globalThis.T = await import(new URL('shared/town.js', location.href).href);
    globalThis.M = () => game.room.match;
    globalThis.me_ = () => M().seats[0];
    globalThis.see_ = () => game.town.see;
    globalThis.put = (p, o = me_()) => o.body.place([p[0], p[1] + 0.14, p[2]], 0);
    globalThis.opens = () => game.town.paper.boards.open;
    globalThis.spot = (key) => { const b = T.BANDOS.find((o) => o.n === see_().mine.home); const p = T.ROOM[key] || (key === 'rail' ? [1.5, 0, -2.2] : T.ROOM.door); return [b.room[0] + p[0], b.room[1], b.room[2] + p[2]]; };
    globalThis.secs = 0;
    globalThis.found = {};
    globalThis.states = 0;
    globalThis.seen = new Set();
    const vis = (n) => n.offsetParent !== null && n.getClientRects().length > 0;
    const note = (what, where) => { const k = what.replace(/\d+/g, '#'); if (!found[k]) found[k] = { n: 0, what, where, at: Math.round(secs) }; found[k].n++; };
    globalThis.judge = (where) => {
      const boards = [...document.querySelectorAll('.placard')].filter(vis);
      const mark = boards.map((b) => b.innerText).join('|') + document.querySelector('.own')?.innerText + document.querySelector('.bout')?.innerText;
      if (seen.has(mark)) return;
      seen.add(mark);
      states++;
      const extra = [...document.querySelectorAll('.own, .bout')].filter(vis);
      for (const b of [...boards, ...extra]) {
        const name = b.dataset.key || b.className;
        const r = b.getBoundingClientRect();
        if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) note(`${name}: off the screen ${[r.left, r.top, r.right, r.bottom].map(Math.round)}`, where);
        const bits = [];
        // Inside the scrolling list whatever lies outside its window is not seen (on a phone held upright the page lies on its side, so both ways count).
        const list = b.querySelector('.items');
        const box = list?.getBoundingClientRect();
        const hidden = (n, q) => !!list && list.contains(n) && (q.top < box.top - 2 || q.bottom > box.bottom + 2 || q.left < box.left - 2 || q.right > box.right + 2);
        for (const n of b.querySelectorAll('*')) {
          const words = [...n.childNodes].filter((c) => c.nodeType === 3 && c.textContent.trim() !== '');
          if (words.length === 0 || !vis(n) || n.closest('svg') || n.closest('.heard')) continue;
          const text = n.textContent.trim().slice(0, 50);
          if (/undefined|NaN|\bnull\b|\[object|Infinity/.test(text)) note(`${name}: odd words "${text}"`, where);
          const css = getComputedStyle(n);
          if (n.scrollWidth > n.clientWidth + 1 && css.overflowX !== 'visible' && css.display !== 'inline') note(`${name}: cut off <${n.tagName}.${n.className}> "${text}"`, where);
          const q = n.getBoundingClientRect();
          if (q.width > 0 && !hidden(n, q) && (q.right > r.right + 1.5 || q.left < r.left - 1.5)) note(`${name}: sticks out "${text}"`, where);
          if (parseFloat(css.fontSize) < 10.5) note(`${name}: tiny ${css.fontSize} "${text}"`, where);
          for (const c of words) { const range = document.createRange(); range.selectNodeContents(c); for (const q of range.getClientRects()) if (q.width > 1) bits.push([q, n, text]); }
          if (n.tagName === 'BUTTON' && touch && (q.height < 34 || q.width < 34)) note(`${name}: small to touch ${Math.round(q.width)}x${Math.round(q.height)} "${text}"`, where);
        }
        const shown = bits.filter(([q, n]) => !hidden(n, q));
        for (let i = 0; i < shown.length; i++) for (let j = i + 1; j < shown.length; j++) {
          const [p, a, ta] = shown[i]; const [q, c, tc] = shown[j];
          if (a === c) continue;
          const x = Math.min(p.right, q.right) - Math.max(p.left, q.left); const y = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top);
          if (x > 3 && y > Math.min(p.height, q.height) * 0.35) note(`${name}: "${ta}" over "${tc}"`, where);
        }
      }
      for (let i = 0; i < boards.length; i++) for (let j = i + 1; j < boards.length; j++) {
        const [p, q] = [boards[i].getBoundingClientRect(), boards[j].getBoundingClientRect()];
        if (Math.min(p.right, q.right) - Math.max(p.left, q.left) > 4 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 4) note(`${boards[i].dataset.key} over ${boards[j].dataset.key}`, where);
      }
    };
    globalThis.tick = (s, until = null, each = null) => {
      for (let n = 0; n < s * 30; n++) { step(1000 / 30); secs += 1 / 30; each?.(n); if (until && until()) return true; }
      return until === null;
    };
    globalThis.tap = (code, hold = 0.2) => { key(code, true); tick(hold); key(code, false); tick(0.15); };
    const buttons = (sel) => [...document.querySelectorAll(sel)].filter((b) => vis(b) && !b.disabled);
    /** Everything on the board that is open: its tabs, its lines, its buttons. */
    globalThis.explore = (where, presses = 6, no = /^$/) => {
      const key = opens().find((b) => b.where !== 'low')?.key;
      if (!key) return false;
      judge(where);
      const tabs = opens().find((b) => b.key === key).tabs.length;
      for (let t = 0; t < Math.max(1, tabs); t++) {
        const plate = document.querySelectorAll(`.placard[data-key="${key}"] nav button`)[t];
        plate?.click();
        tick(0.4);
        judge(`${where}/${plate?.textContent ?? ''}`);
        const n = document.querySelectorAll(`.placard[data-key="${key}"] .items > li`).length;
        for (let i = 0; i < n; i++) {
          const li = document.querySelectorAll(`.placard[data-key="${key}"] .items > li`)[i];
          if (!li) break;
          li.scrollIntoView({ block: 'nearest' });
          if (li.tabIndex === 0 || li.classList.contains('entry')) { li.click(); tick(0.15); judge(`${where}/${plate?.textContent ?? ''}/${i}`); }
        }
        for (let k = 0; k < presses; k++) {
          const all = buttons(`.placard[data-key="${key}"] .items button, .placard[data-key="${key}"] footer button`).filter((b) => !no.test(b.textContent));
          if (all.length === 0) break;
          const b = all[Math.floor(rnd() * all.length)];
          const text = b.textContent.slice(0, 30);
          b.click();
          globalThis.pressed = (globalThis.pressed || 0) + 1;
          tick(0.5);
          judge(`${where}: ${text}`);
          if (!opens().some((o) => o.key === key)) return true;
        }
        if (!opens().some((o) => o.key === key)) return true;
      }
      return true;
    };
    globalThis.shut = () => { for (let i = 0; i < 4 && opens().some((b) => b.where !== 'low'); i++) { const b = document.querySelector('.placard .shut'); if (b && vis(b)) b.click(); else buttons('.placard footer button')[0]?.click(); tick(0.3); } };
    globalThis.where_ = () => { const { mine, me, town } = see_(); return JSON.stringify({ min: +(secs / 60).toFixed(1), cash: mine?.save.cash, at: mine?.at, job: mine?.job?.key ?? null, open: opens().map((b) => b.key).join(), floor: me?.floor ?? null, call: !!mine?.call, wanted: !!mine?.wanted, crew: mine?.save.crew?.name ?? null, over: !!see_().over, states, pressed: globalThis.pressed || 0, wait: waiting(), screen: game.ui.screen, held: game.ui.busy, id: me_()?.id, body: !!me_()?.body }); };
    globalThis.go = (key, p, tries = 3) => { for (let i = 0; i < tries; i++) { put(p); tick(0.4); if (tick(1.2, () => !!game.town.usable)) { tap('KeyE'); if (tick(1.5, () => opens().some((b) => b.where !== 'low'))) return true; } } return false; };
  }, [+seed, touch]);
  const G = async (name, f, a) => {
    const r = await page.evaluate(({ f, a }) => { try { return new Function('a', `return (${f})(a)`)(a); } catch (e) { return `BROKE ${(e.stack || e.message).slice(0, 700)}`; } }, { f: f.toString(), a });
    say(name, r ?? '', await page.evaluate(() => where_()));
    await page.waitForTimeout(30);
    return r;
  };
  await G('arrive', () => { tick(12, null, (n) => { if (n % 30 === 0) judge('arrive'); }); });
  const rounds = [{ cash: 40 }, { cash: 2600, tin: 300, word: 700, pairs: 2 }, { cash: 5 }];
  for (const [n, more] of rounds.entries()) {
    await G(`round ${n}`, (more) => { Object.assign(me_().save, more); me_().dirty = true; tick(1); }, more);
    for (const key of ['doner', 'cafe', 'tools', 'norf', 'barber', 'quid', 'gym', 'garage', 'laces', 'vintage', 'bally', 'kicks', 'boot', 'board', 'cage', 'tube']) {
      await G(`${n} ${key}`, (key) => { const ok = go(key, T.PLACES.find((q) => q.key === key).p); if (!ok) return 'nothing opens'; explore(key, 5); shut(); }, key);
    }
    await G(`${n} phone`, () => { game.town.flip('phone'); tick(0.4); explore('phone', 4, /leave|end/i); shut(); });
    await G(`${n} talk`, () => { for (let i = 0; i < 12; i++) { if (!opens().some((b) => b.key === 'talk')) { game.town.flip('talk'); tick(0.3); } judge('talk'); const all = [...document.querySelectorAll('.placard[data-key="talk"] button')].filter((b) => b.offsetParent && !b.disabled && !b.classList.contains('shut')); if (all.length === 0) return 'no buttons'; all[i % all.length].click(); globalThis.pressed++; tick(0.8, null, (n) => { if (n % 8 === 0) judge('talk'); }); } if (opens().some((b) => b.key === 'talk')) { game.town.flip('talk'); tick(0.3); } return opens().map((b) => b.key).join(); });
    await G(`${n} home`, () => { const j = see_().mine.job; if (j?.key === 'doner') { put(T.DOORS[j.n].p); tick(0.5); tap('KeyE'); tick(1); judge('handed over'); } if (see_().mine.job) { me_().job = null; me_().dirty = true; tick(0.4); } put(T.BANDOS.find((o) => o.n === see_().mine.home).door); tick(0.4); if (!tick(1.5, () => !!game.town.usable)) return 'no door'; tap('KeyE'); return tick(3, () => see_().mine.at !== '') ? '' : 'not inside'; });
    for (const key of ['shelf', 'tin', 'rail', 'bench', 'weights', 'sofa', 'bed']) await G(`${n} ${key}`, (key) => { if (see_().mine.at === '') return 'not at home'; const ok = go(key, spot(key)); if (!ok) return 'nothing opens'; explore(key, 5); shut(); }, key);
    await G(`${n} out`, () => { if (see_().mine.at === '') return; put(spot('door')); tick(1); tap('KeyE'); tick(1); shut(); return see_().mine.at === '' ? '' : 'still inside'; });
    await G(`${n} person`, () => { const o = M().seats.find((q) => q.bot !== null && q.body?.alive && q.body.away && q.room < 0); if (!o) return 'nobody'; const q = o.body.pelvis; put([q.x + 1, 0, q.z]); tick(0.4); if (!tick(1.5, () => !!game.town.usable)) return 'no sign'; tap('KeyE'); if (!tick(1, () => opens().some((b) => b.where !== 'low'))) return 'nothing opens'; explore('person', 4); shut(); });
    await G(`${n} called`, () => { const o = M().seats.find((q) => q.bot !== null && q.body?.alive && q.body.away && q.room < 0); if (!o) return 'nobody'; M().cage?.hears?.(o.id, { a: 'call', id: me_().id, kind: 0 }); tick(1.5, null, () => judge('called')); const b = [...document.querySelectorAll('.placard button')].filter((x) => x.offsetParent); const said = b.map((x) => x.textContent).join('/'); b[0]?.click(); tick(2, null, (n) => { if (n % 10 === 0) judge('answered'); }); return said; });
  }
  await G('crew', () => { Object.assign(me_().save, { cash: 900 }); me_().dirty = true; tick(0.5); game.town.flip('phone'); tick(0.4); const tab = [...document.querySelectorAll('.placard[data-key="phone"] nav button')].find((b) => /crew/i.test(b.textContent)); tab?.click(); tick(0.4); judge('crew'); const said = []; for (let i = 0; i < 14; i++) { const all = [...document.querySelectorAll('.placard[data-key="phone"] .items button, .placard[data-key="phone"] footer button')].filter((b) => b.offsetParent && !b.disabled && !/leave/i.test(b.textContent)); if (all.length === 0) break; const b = all[Math.floor(rnd() * all.length)]; said.push(b.textContent.slice(0, 18)); b.click(); globalThis.pressed++; tick(0.4); judge('crew'); } const start = [...document.querySelectorAll('.placard[data-key="phone"] button')].find((b) => b.offsetParent && !b.disabled && /found|start/i.test(b.textContent)); start?.click(); tick(1.5); judge('crew: mine'); shut(); return said.join('/'); });
  for (let i = 0; i < 3; i++) await G('called', (i) => {
    // What the rules check when somebody calls: near one another, both on their feet, nobody busy.
    const o = M().seats.filter((q) => q.bot !== null && q.body?.alive && q.body.away && q.room < 0 && q.id !== see_().town.trouble?.id)[i]; if (!o) return 'nobody';
    M().cage.hears(me_().id, { a: 'leave' }); tick(0.4); const q = o.body.pelvis; put([q.x + 1.2, 0, q.z]); tick(0.4);
    const kind = i;
    const back = M().cage.hears(o.id, { a: 'call', id: me_().id, kind });
    tick(1, null, () => judge('called'));
    const said = JSON.stringify(back ?? null).slice(0, 80) + ' ' + opens().map((b) => `${b.key}:${b.foot.map((f) => f.text)}`).join();
    const yes = [...document.querySelectorAll('.placard button')].filter((b) => b.offsetParent && !b.disabled && /yes|no/i.test(b.textContent))[i === 1 ? 1 : 0];
    yes?.click(); tick(3, null, (n) => { if (n % 10 === 0) judge('answered'); });
    return `${kind} ${said} pressed ${yes?.textContent ?? 'nothing'} ${JSON.stringify(see_().mine.wanted ?? null).slice(0, 80)}`;
  }, i);
  for (let i = 0; i < 2; i++) await G('the Cage', () => {
    if (!see_().mine?.wanted && !see_().mine?.ring?.up) { if (go('cage', T.PLACES.find((q) => q.key === 'cage').p)) { judge('gate'); const b = [...document.querySelectorAll('.placard .entry button, .placard footer button')].find((x) => x.offsetParent && !x.disabled && /fight|step up/i.test(x.textContent)); b?.click(); tick(0.6); judge('stepped up'); shut(); } }
    else put(T.PLACES.find((q) => q.key === 'cage').p);
    const mine = () => { const on = see_().town.cage?.on; return on && (on.a.id === me_().id || on.b.id === me_().id) ? on : null; };
    if (!tick(100, () => mine() !== null, (n) => { if (n % 20 === 0) judge('waiting at the gate'); })) return 'nobody came';
    tick(120, () => mine() === null, (n) => { if (n % 12 === 0) judge('bout'); const on = mine(); if (on?.phase === 'fight' && n % 14 === 0) mouse(0, 0, 1, 'pointerdown', 0); if (n % 14 === 6) mouse(0, 0, 0, 'pointerup', 0); });
    tick(4, null, (n) => { if (n % 10 === 0) judge('after the bout'); });
    return JSON.stringify(see_().mine?.save.life ?? null).slice(0, 160);
  });
  for (let i = 0; i < 3; i++) await G('floored', () => {
    const foe = M().seats.find((o) => o.id === see_().town.trouble?.id && o.body) || M().seats.find((o) => o.bot !== null && o.body?.alive && !o.body.away && o.room < 0) || M().seats.find((o) => o.bot !== null && o.body?.alive);
    if (!foe) return 'no foe';
    let down = false;
    tick(60, () => (down = down || see_().me?.floor > 0 || !!see_().over) && see_().me?.floor === 0, (n) => { const b = me_().body; if (b && b.floor === 0 && n % 10 === 0 && !down) { b.blood = Math.min(b.blood, 14); const q = foe.body?.pelvis; if (q && Math.hypot(q.x - b.pelvis.x, q.z - b.pelvis.z) > 4) put([q.x + 1.4, 0, q.z]); } if (n % 10 === 0) judge('floored'); });
    tick(3, null, (n) => { if (n % 10 === 0) judge('after the floor'); });
    return down ? 'was down' : 'never went down';
  });
  await G('the end', () => { if (!see_().over) game.town.hear({ m: 'tell', k: 'over', who: 'Tall Paul', w: 2, nights: 3, wins: 9, kills: 0, spared: 4, lost: 320 }); tick(1.5, null, (n) => { if (n % 10 === 0) judge('the end'); }); const said = opens().map((b) => b.key).join(); const b = [...document.querySelectorAll('.placard footer button')].filter((x) => x.offsetParent)[0]; b?.click(); tick(3, null, (n) => { if (n % 10 === 0) judge('and on'); }); return `${said} pressed ${b?.textContent ?? 'nothing'}`; });
  // The rest of the time: somebody who walks about, presses, fights and is floored.
  const until = +minutes * 60;
  for (let m = 0; m < 80; m++) {
    if (await page.evaluate(() => secs) > until) break;
    await G('about', () => {
      const down = new Set(); let btn = 0; let next = 0;
      const lets = () => { for (const k of down) key(k, false); down.clear(); if (btn) { mouse(0, 0, 0, 'pointerup', btn === 1 ? 0 : 2); btn = 0; } };
      tick(30, null, (n) => {
        if (n % 10 === 0) judge('about');
        if (n % 450 === 0) { lets(); const f = me_().body; if (f?.alive && see_().mine?.at === '' && f.floor === 0) { const o = T.WAYS.nodes[Math.floor(rnd() * T.WAYS.nodes.length)]; put([o[0], 0, o[1]]); } }
        mouse((rnd() - 0.5) * 60, (rnd() - 0.5) * 20, btn);
        if (n < next) return;
        next = n + 3 + Math.floor(rnd() * 20);
        const c = rnd();
        if (c < 0.35) { lets(); const k = ['KeyW', 'KeyW', 'KeyA', 'KeyD', 'KeyS'][Math.floor(rnd() * 5)]; key(k, true); down.add(k); } else if (c < 0.5) { const k = ['KeyE', 'KeyE', 'Space', 'KeyQ', 'KeyR'][Math.floor(rnd() * 5)]; key(k, true); down.add(k); } else if (c < 0.58) { const k = ['KeyX', 'KeyM', 'KeyT', 'KeyX'][Math.floor(rnd() * 4)]; key(k, true); key(k, false); } else if (c < 0.75) { if (btn) { mouse(0, 0, 0, 'pointerup', btn === 1 ? 0 : 2); btn = 0; } else { btn = rnd() < 0.75 ? 1 : 2; mouse(0, 0, btn, 'pointerdown', btn === 1 ? 0 : 2); } } else if (c < 0.93) { const list = [...document.querySelectorAll('.placard button')].filter((q) => q.offsetParent && !q.disabled); if (list.length) { list[Math.floor(rnd() * list.length)].click(); globalThis.pressed++; } } else lets();
      });
      lets();
    });
  }
} catch (e) { say('FAILED', (e.stack || e.message).slice(0, 900)); } finally {
  const found = await page.evaluate(() => ({ found: Object.values(globalThis.found || {}), states: globalThis.states, pressed: globalThis.pressed, secs: globalThis.secs })).catch(() => ({ found: [] }));
  console.log(`FOUND ${found.found.length} in ${found.states} different states, ${found.pressed} buttons, ${(found.secs / 60).toFixed(1)} minutes of the town`);
  for (const f of found.found.slice(0, 60)) console.log(`${String(f.n).padStart(4)}x ${f.what}   [${f.where}, ${f.at} s]`);
  const list = {}; for (const x of wrong) if (!/ReadPixels|parallel_shader|requestFullscreen|pointer lock/i.test(x)) list[x] = (list[x] || 0) + 1;
  console.log('WRONG', Object.entries(list).map(([k, n]) => `${n}x ${k}`).join('\n').slice(0, 2500));
  await close();
}
