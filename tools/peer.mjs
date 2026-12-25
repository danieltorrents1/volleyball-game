// Dev helper: checks hosting by code with real pages in a real browser, which talk to each other by WebRTC.
//   node tools/peer.mjs            everything, with the stand-in for the public signalling server (see broker.mjs)
//   node tools/peer.mjs --public   only whether two pages find each other through the public server itself
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startBroker } from './broker.mjs';

const require = createRequire(import.meta.url);
let playwright;
try {
  playwright = require('playwright');
} catch {
  playwright = require('/opt/node22/lib/node_modules/playwright');
}
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const overPublic = process.argv.includes('--public');
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// ------------------------------------------------------------------------------------------------
// What runs in the pages

/** The phone that hosts: a room, its own player, and frames that keep the room's time. */
async function openHost(options) {
  const [{ Room }, { Session }, { hostLine, localLine }] = await Promise.all(['/shared/room.js', '/client/net/session.js', '/client/net/lines.js'].map((m) => import(m)));
  const room = new Room();
  const host = (window.game = { room, states: [], news: [], frames: true });
  host.line = hostLine({ room, ...options, onState: (state) => host.states.push(state) });
  const hooks = { welcome() {}, room() {}, join() {}, state() {}, refused() {} };
  host.session = new Session({ open: localLine(room), look: { name: 'Host' }, token: 'host', hooks });
  const frame = () => {
    if (host.frames) room.tick(performance.now());
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

/** A phone that joins: walks to the right all the time, and writes down what it gets to hear. */
async function openGuest({ code, name, token = name, ...options }) {
  const [{ Session }, { peerLine }] = await Promise.all(['/client/net/session.js', '/client/net/lines.js'].map((m) => import(m)));
  const guest = (window.game = { shots: [], states: [], away: [], ids: [], gestures: [], refused: null, room: null, join: null, asked: performance.now(), took: null });
  const hooks = {
    welcome: (id) => {
      guest.took ??= performance.now() - guest.asked;
      guest.ids.push(id);
    },
    room: (room) => (guest.room = room),
    join: (join) => (guest.join = join),
    state: (state) => guest.states.push(state),
    refused: (why) => (guest.refused = why),
    other: (msg) => msg.m === 'away' && guest.away.push(msg.away),
  };
  const session = (guest.session = new Session({ open: peerLine(code, options), look: { name }, token, hooks }));
  const { timeline } = session;
  const add = timeline.add.bind(timeline);
  timeline.add = (s, now) => {
    guest.shots.push({ at: now, tick: s.tick });
    add(s, now);
  };
  setInterval(() => session.steer({ mx: 1, mz: 0, buttons: 0, target: -1, yaw: 0, ax: 0, ay: 0, guard: null, gestures: guest.gestures.splice(0) }), 16);
}

// ------------------------------------------------------------------------------------------------
// The house they live in

const types = { '.js': 'text/javascript', '.html': 'text/html' };
const site = createServer(async (req, res) => {
  const { pathname } = new URL(req.url, 'http://x');
  try {
    const body = pathname === '/' ? '<!doctype html><title>Phone</title>' : await readFile(path.join(root, decodeURIComponent(pathname)));
    res.writeHead(200, { 'content-type': types[path.extname(pathname)] || 'text/html', 'cache-control': 'no-store' });
    res.end(body);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((resolve) => site.listen(0, '127.0.0.1', resolve));
const home = `http://127.0.0.1:${site.address().port}/`;

const proxy = overPublic && process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: '127.0.0.1' } : undefined;
// The host gets a browser of its own, so that it can be put to sleep.
const [hostBrowser, browser] = [await playwright.chromium.launch({ proxy }), await playwright.chromium.launch({ proxy })];
let broker = overPublic ? null : await startBroker();
const options = broker ? { server: broker.url, ice: [] } : {};

async function phone(name, where = browser) {
  const page = await where.newPage();
  page.on('pageerror', (e) => console.log(`  [${name}] ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && console.log(`  [${name}] ${m.text()}`));
  await page.goto(home);
  return page;
}
const join = async (name, more) => {
  const page = await phone(name);
  await page.evaluate(openGuest, { ...options, name, ...more });
  return page;
};
/** A phone that goes to sleep stops everything, also what answers the network on behalf of its pages: 'SIGSTOP', 'SIGCONT'. */
async function signalHost(signal) {
  const cdp = await hostBrowser.newBrowserCDPSession();
  const { processInfo } = await cdp.send('SystemInfo.getProcessInfo');
  for (const { type, id } of processInfo) if (type === 'renderer') process.kill(id, signal);
}
/** Waits until something is true in a page, and says how long that took. */
async function until(page, test, arg, ms = 15000) {
  const from = performance.now();
  await page.waitForFunction(test, arg, { timeout: ms, polling: 20 });
  return Math.round(performance.now() - from);
}
/** Snapshots a second that reach a page, over some time. */
const rate = (page, ms = 2000) => page.evaluate(async (span) => {
  const { shots } = window.game;
  const n = shots.length;
  await new Promise((resolve) => setTimeout(resolve, span));
  return ((shots.length - n) / span) * 1000;
}, ms);

const step = async (what, test) => {
  const said = await test();
  console.log(`ok  ${what}${said ? `: ${said}` : ''}`);
};

async function everything() {
  const host = await phone('host', hostBrowser);
  let code = '';
  let ann = null;
  let bob = null;
  const seat = (name) => host.evaluate((n) => {
    const p = window.game.room.players.find((o) => o.name === n);
    return p && { id: p.id, here: !!p.client, mx: p.packet?.mx, gesture: p.gesture, ping: p.ping, x: window.game.room.match?.seat(p.id).body?.parts[2].x };
  }, name);

  await step('the host gets a code', async () => {
    await host.evaluate(openHost, options);
    const took = await until(host, () => window.game.room.joinInfo);
    const info = await host.evaluate(() => window.game.room.joinInfo);
    code = info.code;
    assert.match(code, /^[B-DF-HJ-NP-TV-XZ]{4}$/);
    assert.deepEqual(info, { kind: 'code', code, url: `${home}#${code}` });
    return `${code} after ${took} ms`;
  });

  await step('a guest joins by it', async () => {
    ann = await join('Ann', { code: code.toLowerCase() });
    await until(ann, () => window.game.room);
    const { took, join: info } = await ann.evaluate(() => window.game);
    assert.equal(info.code, code);
    return `${Math.round(took)} ms`;
  });

  await step('snapshots come 60 times a second, inputs and gestures arrive', async () => {
    await host.evaluate(() => window.game.session.say('start'));
    await until(ann, () => window.game.shots.length > 0);
    const before = await seat('Ann');
    await pause(4500); // the countdown
    const got = await rate(ann, 3000);
    await ann.evaluate(() => window.game.gestures.push({ kind: 'slash', ax: -0.5, ay: 0.3, bx: 0.5, by: 0.2, yaw: 0 }));
    await pause(200);
    const after = await seat('Ann');
    assert.ok(got > 55, `only ${got}`);
    assert.equal(after.mx, 1);
    assert.equal(after.gesture, 1);
    assert.ok(Math.abs(after.x - before.x) > 0.5, 'the fighter does not move');
    const ticks = await ann.evaluate(() => {
      const last = window.game.shots.slice(-180);
      const gaps = last.slice(1).map((s, i) => s.at - last[i].at).sort((a, b) => a - b);
      return { missing: last.at(-1).tick - last[0].tick + 1 - last.length, slowest: gaps.at(-2), ping: window.game.session.ping };
    });
    return `${got.toFixed(1)} a second, ${ticks.missing} of 180 missing, longest gap ${ticks.slowest.toFixed(0)} ms, ping ${ticks.ping.toFixed(0)} ms (the host measures ${after.ping})`;
  });

  await step('somebody whose page is reloaded gets their place back', async () => {
    const { id } = await seat('Ann');
    await ann.reload();
    await ann.evaluate(openGuest, { ...options, name: 'Ann', code });
    await until(ann, () => window.game.shots.length > 0);
    assert.deepEqual(await ann.evaluate(() => window.game.ids), [id]);
    return `${Math.round(await ann.evaluate(() => window.game.took))} ms`;
  });

  await step('the server for the introductions dies: the fight goes on', async () => {
    const { port } = broker;
    await broker.close();
    await until(host, () => window.game.states.at(-1) === 'offline');
    const got = await rate(ann);
    assert.ok(got > 55);
    const eve = await join('Eve', { code });
    await until(eve, () => window.game.refused);
    assert.equal(await eve.evaluate(() => window.game.refused), 'offline');
    await eve.close();
    broker = await startBroker(port);
    const took = await until(host, () => window.game.states.at(-1) === 'open', null, 40000);
    assert.equal(await host.evaluate(() => window.game.room.joinInfo.code), code);
    return `${got.toFixed(1)} a second; back under the same code ${took} ms after the server`;
  });

  await step('a second guest joins, and nobody is there under another code', async () => {
    bob = await join('Bob', { code });
    await until(bob, () => window.game.shots.length > 0);
    const eve = await join('Eve', { code: code === 'BBBB' ? 'CCCC' : 'BBBB' });
    const took = await until(eve, () => window.game.refused);
    assert.equal(await eve.evaluate(() => window.game.refused), 'code');
    await eve.close();
    return `told after ${took} ms`;
  });

  await step('a host who looks away for a moment', async () => {
    await signalHost('SIGSTOP');
    const took = await until(ann, () => window.game.away.at(-1) === true);
    const dan = await join('Dan', { code });
    await until(dan, () => window.game.away.at(-1) === true);
    await pause(5500); // long enough for a heap of messages to wait for the host
    await signalHost('SIGCONT');
    const back = await until(ann, () => window.game.away.at(-1) === false);
    await pause(300);
    const got = await rate(ann);
    assert.ok(got > 55, `only ${got}`);
    assert.deepEqual(await ann.evaluate(() => [window.game.ids.length, window.game.states]), [1, ['ok']]);
    // Whoever knocks in the meantime gets in as soon as the host is back.
    await until(dan, () => window.game.shots.length > 0 && window.game.away.at(-1) === false, null, 3000);
    await dan.evaluate(() => window.game.session.leave());
    await dan.close();
    return `noticed after ${took} ms, over ${back} ms after the return, on the same line`;
  });

  await step('a host who is away for longer than the line lasts', async () => {
    const { id } = await seat('Ann');
    await signalHost('SIGSTOP');
    await until(ann, () => window.game.states.at(-1) === 'retrying', null, 20000);
    await pause(28000); // more than a session tries on its own
    assert.equal(await ann.evaluate(() => window.game.states.at(-1)), 'retrying');
    await signalHost('SIGCONT');
    await host.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    const back = await until(ann, () => window.game.states.at(-1) === 'ok', null, 20000);
    assert.equal(await ann.evaluate(() => window.game.ids.at(-1)), id);
    await until(bob, () => window.game.states.at(-1) === 'ok', null, 20000);
    return `back ${back} ms after the return, in the same place`;
  });

  await step('a host whose page is hidden goes on by a clock of its own', async () => {
    await host.evaluate(() => {
      window.game.frames = false;
      Object.defineProperty(document, 'hidden', { value: true, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await pause(500);
    const got = await rate(ann);
    await host.evaluate(() => {
      window.game.frames = true;
      delete document.hidden;
      document.dispatchEvent(new Event('visibilitychange'));
    });
    assert.ok(got > 55, `only ${got}`);
    return `${got.toFixed(1)} a second`;
  });

  await step('somebody who leaves is gone at once, and somebody thrown out hears why', async () => {
    await bob.evaluate(() => window.game.session.leave());
    const took = await until(host, () => !window.game.room.players.some((p) => p.name === 'Bob'), null, 2000);
    const kim = await join('Kim', { code });
    await until(kim, () => window.game.room);
    const { id } = await seat('Kim');
    await host.evaluate((n) => window.game.session.say('kick', { id: n }), id);
    await until(kim, () => window.game.refused === 'kicked');
    await kim.close();
    return `${took} ms`;
  });

  await step('the host closes', async () => {
    await host.evaluate(() => window.game.line.close());
    const took = await until(ann, () => window.game.refused === 'closed');
    const lines = await host.evaluate(() => [...window.game.room.clients].length);
    assert.equal(lines, 1, 'only the host is still on the line');
    return `told after ${took} ms`;
  });
}

/** Nothing but random names and addresses gets out: the players are called A and B. */
async function onlyThePublicServer() {
  const host = await phone('host', hostBrowser);
  await host.evaluate(openHost, options);
  const took = await until(host, () => window.game.room.joinInfo || window.game.states.at(-1) === 'offline');
  const info = await host.evaluate(() => window.game.room.joinInfo);
  assert.ok(info, 'The public server cannot be reached from here');
  console.log(`ok  registered with the public server after ${took} ms`);
  const guest = await join('B', { code: info.code });
  await until(guest, () => window.game.room || window.game.refused, null, 25000);
  assert.equal(await guest.evaluate(() => window.game.refused), null);
  console.log(`ok  joined after ${Math.round(await guest.evaluate(() => window.game.took))} ms`);
  await host.evaluate(() => window.game.session.say('start'));
  await until(guest, () => window.game.shots.length > 0);
  console.log(`ok  ${(await rate(guest)).toFixed(1)} snapshots a second`);
  const eve = await join('C', { code: 'ZZZZ' });
  const told = await until(eve, () => window.game.refused);
  console.log(`ok  no such game: "${await eve.evaluate(() => window.game.refused)}" after ${told} ms`);
}

try {
  await (overPublic ? onlyThePublicServer() : everything());
  console.log('All well.');
} catch (error) {
  console.log(`NOT OK  ${error.message}`);
  process.exitCode = 1;
} finally {
  await signalHost('SIGCONT').catch(() => {});
  await hostBrowser.close();
  await browser.close();
  await broker?.close();
  site.close();
}
