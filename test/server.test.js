import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, symlinkSync, utimesSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { isOurs, startServer } from '../server/app.js';
import { banner, bigText, plainBanner } from '../server/banner.js';
import { Metronome } from '../server/clock.js';
import { findAddresses, rankAddresses, worthShowing } from '../server/lan.js';
import { PROTOCOL } from '../shared/constants.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const STEP = 1000 / 60;

// ---------------------------------------------------------------------------------------------- helpers

/** Stands in for the real Room and notes everything that happens to it. */
class FakeRoom {
  constructor() {
    this.calls = [];
    this.links = [];
    this.ticks = [];
    this.playerCount = 0;
  }
  connect(link) {
    this.links.push(link);
    this.playerCount++;
    link.send('welcome');
    return { id: this.links.length };
  }
  receive(client, data) {
    if (data === 'boom') throw new Error('bad message');
    if (data === 'kick') return client.link.close(4000, 'Out');
    this.calls.push(['receive', client.id, data]);
  }
  disconnect(client) {
    this.playerCount--;
    this.calls.push(['disconnect', client.id]);
  }
  tick(now) {
    this.ticks.push(now);
    if (this.broken) throw new Error('bad tick');
  }
}

let folder;
before(() => {
  folder = mkdtempSync(path.join(os.tmpdir(), 'london-'));
  const files = {
    'index.html': '<!doctype html><title>Hello</title>',
    'client/ui.js': `export const hello = '${'mind the gap '.repeat(40)}';`,
    'client/style.css': `body { ${'color: red; '.repeat(40)} }`,
    'client/icon.png': '\x89PNG not really',
    'client/icon.svg': `<svg xmlns="http://www.w3.org/2000/svg">${'<g></g>'.repeat(40)}</svg>`,
    'client/manifest.webmanifest': '{"name":"London"}',
    'client/fonts/a.woff2': 'wOF2',
    'client/fonts/licence.txt': 'Free',
    'client/data.json': '{}',
    'client/notes with space.txt': 'spaced out',
    'client/.hidden': 'secret',
    'client/.git/config': 'secret',
    'shared/maps.js': 'export {};',
    'server/app.js': 'secret',
    'server.js': 'secret',
    'package.json': '{"secret":1}',
    'secret.txt': 'secret',
    '.git/config': 'secret',
    'test/a.js': 'secret',
  };
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(folder, name)), { recursive: true });
    writeFileSync(path.join(folder, name), text);
  }
  try {
    symlinkSync('../secret.txt', path.join(folder, 'client/link.txt'));
    symlinkSync('..', path.join(folder, 'client/up'));
  } catch {
    // Windows only lets administrators make links.
  }
});
after(() => rmSync(folder, { recursive: true, force: true }));

async function host(t, options = {}) {
  const room = options.room || new FakeRoom();
  const lines = [];
  const server = await startServer({ port: 0, room, root: folder, log: (line) => lines.push(line), ...options });
  t.after(() => server.close());
  return { ...server, room, lines };
}

/** Sends a request exactly as written, without the tidying up that fetch does, and returns the whole answer. */
async function ask(port, target, { method = 'GET', headers = {} } = {}) {
  const tcp = net.connect(port, '127.0.0.1');
  const lines = Object.entries({ Host: 'x', Connection: 'close', ...headers }).map(([k, v]) => `${k}: ${v}\r\n`);
  tcp.write(`${method} ${target} HTTP/1.1\r\n${lines.join('')}\r\n`, 'latin1');
  const chunks = [];
  tcp.on('data', (c) => chunks.push(c));
  tcp.on('error', () => {});
  await once(tcp, 'close');
  const all = Buffer.concat(chunks);
  const split = all.indexOf('\r\n\r\n');
  const [first, ...rest] = all.subarray(0, split).toString().split('\r\n');
  const found = Object.fromEntries(rest.map((l) => [l.slice(0, l.indexOf(':')).toLowerCase(), l.slice(l.indexOf(':') + 2)]));
  return { status: Number(first.split(' ')[1]), headers: found, body: all.subarray(split + 4) };
}

/** A player: a small WebSocket client that can send short messages. inbox holds texts, bytes and close codes. */
async function join(port) {
  const headers = { Upgrade: 'websocket', Connection: 'Upgrade', 'Sec-WebSocket-Version': 13, 'Sec-WebSocket-Key': 'dGhlIHNhbXBsZSBub25jZQ==' };
  const req = http.get({ port, host: '127.0.0.1', path: '/ws', headers });
  const [, tcp, head] = await once(req, 'upgrade');
  const inbox = [];
  let bytes = head;
  const read = (chunk) => {
    bytes = Buffer.concat([bytes, chunk]);
    while (bytes.length > 1 && bytes.length >= 2 + bytes[1]) {
      const data = bytes.subarray(2, 2 + bytes[1]);
      if ((bytes[0] & 15) === 1) inbox.push(data.toString());
      if ((bytes[0] & 15) === 2) inbox.push([...data]);
      if ((bytes[0] & 15) === 8) inbox.push(data.readUInt16BE(0));
      bytes = bytes.subarray(2 + bytes[1]);
    }
  };
  tcp.on('data', read);
  tcp.on('error', () => {});
  read(Buffer.alloc(0));
  const frame = (op, data) => tcp.write(Buffer.concat([Buffer.from([128 | op, 128 | data.length, 0, 0, 0, 0]), Buffer.from(data)]));
  return { tcp, inbox, send: (data) => frame(typeof data === 'string' ? 1 : 2, data), bye: () => frame(8, [3, 232]) };
}

async function until(check, what) {
  for (let i = 0; i < 400; i++) {
    if (check()) return;
    await sleep(5);
  }
  assert.fail(`never happened: ${what}`);
}

// ---------------------------------------------------------------------------------------------- files

test('files are served with the right type', async (t) => {
  const { port } = await host(t);
  const types = {
    '/': 'text/html; charset=utf-8',
    '/index.html': 'text/html; charset=utf-8',
    '/?room=1': 'text/html; charset=utf-8',
    '/client/ui.js': 'text/javascript; charset=utf-8',
    '/client/ui.js?v=2': 'text/javascript; charset=utf-8',
    '/shared/maps.js': 'text/javascript; charset=utf-8',
    '/client/style.css': 'text/css; charset=utf-8',
    '/client/icon.png': 'image/png',
    '/client/icon.svg': 'image/svg+xml; charset=utf-8',
    '/client/manifest.webmanifest': 'application/manifest+json; charset=utf-8',
    '/client/data.json': 'application/json; charset=utf-8',
    '/client/fonts/a.woff2': 'font/woff2',
    '/client/fonts/licence.txt': 'text/plain; charset=utf-8',
    '/client/notes%20with%20space.txt': 'text/plain; charset=utf-8',
    '/icon.png': 'image/png',
    '/manifest.webmanifest': 'application/manifest+json; charset=utf-8',
  };
  for (const [target, type] of Object.entries(types)) {
    const got = await ask(port, target);
    assert.equal(got.status, 200, target);
    assert.equal(got.headers['content-type'], type, target);
    assert.equal(Number(got.headers['content-length']), got.body.length, target);
    assert.equal(got.headers['cache-control'], 'no-cache');
    assert.equal(got.headers['x-content-type-options'], 'nosniff');
  }
  assert.equal((await ask(port, '/')).body.toString(), '<!doctype html><title>Hello</title>');
});

test('nothing else can be reached, however the address is written', async (t) => {
  const { port } = await host(t);
  const tries = [
    '/secret.txt', '/server.js', '/server/app.js', '/package.json', '/test/a.js', '/.git/config', '/client/.hidden', '/client/.git/config',
    '/../secret.txt', '/client/../secret.txt', '/client/../../secret.txt', '/client/./../secret.txt', '/client/fonts/../../secret.txt',
    '/client/..%2fsecret.txt', '/client/%2e%2e/secret.txt', '/client/%2e%2e%2fsecret.txt', '/client/%2E%2E%2Fsecret.txt', '/%2e%2e/secret.txt',
    '/client/%252e%252e/secret.txt', '/client/..%252fsecret.txt', '/client/..%5csecret.txt', '/client\\..\\secret.txt', '/client/..\\secret.txt',
    '/client/..%c0%afsecret.txt', '/client/%c0%ae%c0%ae/secret.txt', '/client/..;/secret.txt', '/client/....//secret.txt', '//secret.txt',
    `/${folder}/secret.txt`, `/client/${folder}/secret.txt`, '//etc/passwd', '/client//etc/passwd', '/etc/passwd', '/C:/Windows/win.ini',
    '/client/link.txt', '/client/up/secret.txt', '/client/up/client/ui.js', '/client', '/client/', '/shared/', '/client/fonts', '/client/fonts/',
    '/client/ui.js/', '/client/ui.js/../../secret.txt', '/client//ui.js', '/client/ui.js%00', '/client/ui.js%00.png', '/client/ui.js%20', '/client/ui.js.',
    '/client/ui.js::$DATA', '/CLIENT/UI.JS', '/client/con', '/client/nul', '/%', '/%zz', '/client/%', '/\xff\xfe', '/style.css', '/ui.js', '/api', '/api/info/..',
    'client/ui.js', '*', 'http://x/client/../secret.txt',
  ];
  for (const target of tries) {
    const got = await ask(port, target);
    assert.ok(got.status === 404 || got.status === 400, `${target} gave ${got.status}`);
    assert.ok(!/secret|root:/.test(got.body.toString()), target);
  }
});

test('files are compressed for those who can read that, and only sent again when they have changed', async (t) => {
  const { port } = await host(t);
  const file = path.join(folder, 'client/ui.js');
  const text = readFileSync(file);
  const plain = await ask(port, '/client/ui.js');
  assert.ok(plain.body.equals(text) && !plain.headers['content-encoding']);
  assert.equal(plain.headers.vary, 'accept-encoding');

  const all = await Promise.all(Array.from({ length: 8 }, () => ask(port, '/client/ui.js', { headers: { 'Accept-Encoding': 'gzip, deflate' } })));
  for (const small of all) {
    assert.equal(small.headers['content-encoding'], 'gzip');
    assert.ok(small.body.length < text.length / 2 && gunzipSync(small.body).equals(text));
    assert.equal(small.headers.etag, plain.headers.etag);
  }
  for (const no of ['identity', 'gzip;q=0', 'gzip; q=0.0, br', 'br']) {
    assert.ok(!(await ask(port, '/client/ui.js', { headers: { 'Accept-Encoding': no } })).headers['content-encoding'], no);
  }
  assert.ok(!(await ask(port, '/client/icon.png', { headers: { 'Accept-Encoding': 'gzip' } })).headers['content-encoding'], 'pictures are small already');

  const { etag } = plain.headers;
  for (const tag of [etag, `"other", ${etag}`, '*']) {
    const same = await ask(port, '/client/ui.js', { headers: { 'If-None-Match': tag } });
    assert.deepEqual([same.status, same.body.length, same.headers.etag], [304, 0, etag]);
  }
  writeFileSync(file, 'changed();');
  utimesSync(file, new Date(), new Date(Date.now() + 5000));
  const fresh = await ask(port, '/client/ui.js', { headers: { 'If-None-Match': etag } });
  assert.deepEqual([fresh.status, fresh.body.toString()], [200, 'changed();']);
  assert.notEqual(fresh.headers.etag, etag);
  writeFileSync(file, text);
});

test('HEAD works, and nothing can be written', async (t) => {
  const { port } = await host(t);
  const get = await ask(port, '/client/style.css');
  const head = await ask(port, '/client/style.css', { method: 'HEAD' });
  assert.deepEqual([head.status, head.body.length], [200, 0]);
  assert.equal(head.headers['content-length'], get.headers['content-length']);
  assert.equal((await ask(port, '/nothing', { method: 'HEAD' })).status, 404);
  for (const method of ['POST', 'PUT', 'DELETE', 'OPTIONS']) {
    const got = await ask(port, '/client/style.css', { method });
    assert.deepEqual([got.status, got.headers.allow], [405, 'GET, HEAD'], method);
  }
});

test('a file added while the server runs is found, and one taken away is not', async (t) => {
  const { port } = await host(t);
  const file = path.join(folder, 'client/late.js');
  assert.equal((await ask(port, '/client/late.js')).status, 404);
  writeFileSync(file, 'late();');
  await sleep(1050);
  assert.equal((await ask(port, '/client/late.js')).body.toString(), 'late();');
  rmSync(file);
  assert.equal((await ask(port, '/client/late.js')).status, 404);
});

// ---------------------------------------------------------------------------------------------- the room

test('/api/info says who is here and how to join, to nobody but this site', async (t) => {
  const { port, room } = await host(t);
  room.playerCount = 3;
  const got = await ask(port, '/api/info?x=1', { headers: { Origin: 'http://evil.example' } });
  assert.equal(got.status, 200);
  assert.equal(got.headers['access-control-allow-origin'], undefined);
  assert.equal(got.headers['cache-control'], 'no-store');
  const info = JSON.parse(got.body);
  assert.deepEqual(Object.keys(info), ['app', 'protocol', 'players', 'best', 'urls']);
  assert.deepEqual([info.app, info.protocol, info.players], ['london-simulator', PROTOCOL, 3]);
  assert.deepEqual(room.joinInfo, { kind: 'lan', best: info.best, urls: info.urls });
  assert.ok(info.urls.includes(info.best));
  for (const url of info.urls) assert.match(url, new RegExp(`^http://[\\d.a-z]+:${port}$`));
  assert.equal((await ask(port, '/api/info', { method: 'POST' })).status, 405);
});

test('messages go to the room and back, and it hears about everyone who comes and goes', async (t) => {
  const { port, room } = await host(t);
  const [a, b] = [await join(port), await join(port)];
  await until(() => a.inbox.length && b.inbox.length, 'welcome');
  assert.deepEqual(a.inbox, ['welcome']);
  a.send('hello');
  b.send(new Uint8Array([1, 2, 3]));
  await until(() => room.calls.length === 2, 'both arrive');
  room.calls.sort((x, y) => x[1] - y[1]);
  assert.deepEqual(room.calls, [['receive', 1, 'hello'], ['receive', 2, new Uint8Array([1, 2, 3])]]);
  room.links[0].send(new Uint8Array([9, 8]));
  await until(() => a.inbox.length === 2, 'the answer');
  assert.deepEqual(a.inbox[1], [9, 8]);
  assert.equal(room.links[0].buffered(), 0);
  assert.equal(room.links[0].rtt(), null, 'this client never answers pings');

  room.calls.length = 0;
  room.links[0].close(4000, 'Out');
  assert.deepEqual(room.calls, [], 'the room is not called back in the middle of what it is doing');
  await until(() => a.inbox.includes(4000), 'the close code');
  a.bye();
  b.tcp.destroy();
  await until(() => room.calls.length === 2, 'both gone');
  assert.deepEqual(room.calls.map(([what]) => what), ['disconnect', 'disconnect']);
  assert.equal(room.playerCount, 0);
});

test('mistakes in the room are logged once and do not stop the game', async (t) => {
  const { port, room, lines } = await host(t);
  const a = await join(port);
  a.send('boom');
  a.send('after');
  await until(() => room.calls.length, 'the next message');
  assert.deepEqual(room.calls, [['receive', 1, 'after']]);
  assert.match(lines[0], /^Trouble with 127\.0\.0\.1: Error: bad message\n +at /);
  lines.length = 0;
  room.broken = true;
  const before = room.ticks.length;
  await until(() => room.ticks.length > before + 15, 'ticks go on');
  // On a busy machine there may be a word about slow ticks as well.
  assert.equal(lines.filter((line) => /^A tick failed: Error: bad tick\n/.test(line)).length, 1);
  room.connect = () => {
    throw new Error('no room');
  };
  const b = await join(port);
  await until(() => b.inbox.length, 'the answer to a failed join');
  assert.deepEqual(b.inbox, [1011]);
  assert.ok(lines.some((line) => /no room/.test(line)));
  a.send('still');
  await until(() => room.calls.length === 2, 'the first player is still there');
});

test('the room is stepped 60 times a second while somebody is there, and hardly at all otherwise', async (t) => {
  const { port, room } = await host(t);
  await sleep(600);
  assert.ok(room.ticks.length >= 1 && room.ticks.length <= 4, `${room.ticks.length} ticks at rest`);
  const a = await join(port);
  await until(() => room.links.length, 'joined');
  room.ticks.length = 0;
  await sleep(500);
  const busy = room.ticks.slice();
  // The machine that runs the tests may be busy itself: what counts is that every tick is a whole number of steps on.
  assert.ok(busy.length >= 15 && busy.length <= 32, `${busy.length} ticks in half a second`);
  for (let i = 1; i < busy.length; i++) {
    const steps = (busy[i] - busy[i - 1]) / STEP;
    assert.ok(steps > 0.99 && Math.abs(steps - Math.round(steps)) < 0.001, `${steps} steps`);
  }
  a.tcp.destroy();
  await until(() => room.playerCount === 0, 'gone');
  room.ticks.length = 0;
  await sleep(600);
  assert.ok(room.ticks.length <= 4, `${room.ticks.length} ticks after everybody has left`);
});

test('a port that is taken is reported, also when only this computer can tell', async (t) => {
  const { port } = await host(t);
  await assert.rejects(startServer({ port, room: new FakeRoom(), root: folder }), { code: 'EADDRINUSE' });
  const [one, two] = [net.createServer(), net.createServer()];
  t.after(() => [one, two].forEach((s) => s.close()));
  for (const s of [one, two]) {
    s.listen(0);
    await once(s, 'listening');
  }
  assert.equal(await isOurs(one, one.address().port), true);
  assert.equal(await isOurs(one, two.address().port), false);
});

// ---------------------------------------------------------------------------------------------- time

/** Time that only passes when it is waited for. With a grid, timers only go off at multiples of it, as on Windows. */
function fakeTime(grid = 0) {
  let now = 5000.123;
  let jobs = [];
  const add = (at, run) => {
    const job = { at, run };
    jobs.push(job);
    return job;
  };
  const drop = (job) => (jobs = jobs.filter((j) => j !== job));
  const time = {
    awake: 0,
    now: () => now,
    setTimeout: (run, ms) => add(grid ? Math.ceil((now + ms) / grid) * grid : now + ms + 0.2, run),
    clearTimeout: drop,
    setImmediate(run) {
      time.awake += 0.02;
      return add(now + 0.02, run);
    },
    clearImmediate: drop,
    pass(ms) {
      const end = now + ms;
      for (;;) {
        const next = jobs.reduce((a, b) => (!a || b.at < a.at ? b : a), null);
        if (!next || next.at > end) break;
        drop(next);
        now = Math.max(now, next.at);
        next.run();
      }
      now = end;
    },
    /** The computer does nothing for a while: it is busy, or asleep. */
    freeze: (ms) => (now += ms),
  };
  return time;
}

test('beats are even with ordinary timers, and with the coarse ones of Windows', () => {
  for (const [grid, most] of [[0, 1.3], [15.625, 4.1]]) {
    const time = fakeTime(grid);
    let clock = null;
    let steps = 0;
    let late = [];
    const wrong = [];
    const m = new Metronome((at) => {
      late.push(time.now() - at);
      clock ??= at;
      let n = 0;
      while (at - clock >= STEP) {
        clock += STEP;
        n++;
      }
      if (n !== 1) wrong.push(n);
      steps += n;
    }, time);
    m.playing = true;
    time.pass(3000);
    late = [];
    time.awake = 0;
    time.pass(60000);
    assert.ok(Math.abs(steps - 63 * 60) <= 1, `${steps} steps`);
    assert.deepEqual(wrong, [0], 'after the first beat there is exactly one step due every time');
    assert.ok(Math.max(...late) < most, `up to ${Math.max(...late)} ms late`);
    assert.ok(time.awake / 60000 < (grid ? 0.36 : 0.01), `awake ${(time.awake / 600).toFixed(1)}% of the time`);
    m.stop();
  }
});

test('after a hold-up the missed beats are made up, after a long sleep they are forgotten', () => {
  const time = fakeTime();
  const beats = [];
  const m = new Metronome((at) => beats.push(at), time);
  m.playing = true;
  time.pass(1000);
  time.freeze(200);
  time.pass(100);
  const jump = Math.max(...beats.slice(1).map((b, i) => (b - beats[i]) / STEP));
  assert.ok(Math.abs(jump - Math.round(jump)) < 0.001 && jump >= 11 && jump <= 13, `${jump} steps at once`);
  time.freeze(3600000);
  time.pass(1000);
  assert.ok(time.now() - beats.at(-1) < 20);
  assert.ok(beats.length < 60 * 2.5);
  m.playing = false;
  const n = beats.length;
  time.pass(5000);
  assert.ok(beats.length - n >= 19 && beats.length - n <= 21, 'four a second at rest');
  m.playing = true;
  time.pass(1);
  assert.equal(time.now() - beats.at(-1) < 1.5, true, 'starts at once when somebody joins');
  m.stop();
  const end = beats.length;
  time.pass(1000);
  assert.equal(beats.length, end);
});

// ---------------------------------------------------------------------------------------------- the network

const v4 = (address, mac = 'a4:c3:f0:12:34:56', netmask = '255.255.255.0') => ({ address, netmask, family: 'IPv4', mac, internal: false });
const v6 = { address: 'fe80::1c2d:3e4f', netmask: 'ffff:ffff:ffff:ffff::', family: 'IPv6', mac: 'a4:c3:f0:12:34:56', internal: false, scopeid: 4 };
const lo = [{ address: '127.0.0.1', netmask: '255.0.0.0', family: 'IPv4', mac: '00:00:00:00:00:00', internal: true }];
const order = (interfaces, routed) => rankAddresses(interfaces, routed).map((a) => a.address);
const shown = (interfaces, routed) => worthShowing(rankAddresses(interfaces, routed));

const WINDOWS = {
  'vEthernet (Default Switch)': [v6, v4('172.23.176.1', '00:15:5d:3a:1b:01', '255.255.240.0')],
  'vEthernet (WSL (Hyper-V firewall))': [v6, v4('172.28.64.1', '00:15:5d:aa:bb:cc', '255.255.240.0')],
  'VirtualBox Host-Only Network': [v6, v4('192.168.56.1', '0a:00:27:00:00:0c')],
  'Ethernet 4': [v6, v4('192.168.79.1', '00:50:56:c0:00:08')],
  'VMware Network Adapter VMnet1': [v6, v4('192.168.10.1', '00:50:56:c0:00:01')],
  'Bluetooth Network Connection': [v6, v4('169.254.101.7', 'a4:c3:f0:12:34:5a', '255.255.0.0')],
  'Wi-Fi': [v6, v4('192.168.1.23')],
  'Loopback Pseudo-Interface 1': lo,
};
const MAC = {
  lo0: lo,
  utun0: [v6],
  utun4: [v4('100.101.102.103', '00:00:00:00:00:00', '255.255.255.255')],
  bridge100: [v4('192.168.64.1', 'be:d0:74:01:02:64')],
  vmnet8: [v4('172.16.55.1', '00:50:56:c0:00:08')],
  awdl0: [v6],
  en0: [v6, v4('192.168.0.14')],
};
const LINUX = {
  lo,
  docker0: [v4('172.17.0.1', '02:42:9d:1f:00:01', '255.255.0.0')],
  'br-5f1e0c7ad2b1': [v4('172.18.0.1', '02:42:11:22:33:44', '255.255.0.0')],
  veth12ab34c: [v6],
  virbr0: [v4('192.168.122.1', '52:54:00:aa:bb:cc')],
  tun0: [v4('10.8.0.2', '00:00:00:00:00:00')],
  tailscale0: [v4('100.64.0.5', '00:00:00:00:00:00', '255.255.255.255')],
  zt5u4uutwk: [v4('10.147.17.5', '8e:11:22:33:44:55')],
  wlp2s0: [v6, v4('10.0.0.42')],
};

test('the Wi-Fi is found among virtual machines, containers and VPNs', () => {
  assert.deepEqual(shown(WINDOWS), ['192.168.1.23']);
  assert.deepEqual(shown(MAC), ['192.168.0.14']);
  assert.deepEqual(shown(LINUX), ['10.0.0.42']);
  // A VPN takes all traffic to the internet, but friends are still on the Wi-Fi.
  assert.deepEqual(shown({ NordLynx: [v4('10.5.0.2', '00:00:00:00:00:00', '255.255.0.0')], ...WINDOWS }, '10.5.0.2'), ['192.168.1.23']);
  assert.deepEqual(shown(LINUX, '10.8.0.2'), ['10.0.0.42']);
  assert.deepEqual(shown({ 'Local Area Connection 2': [v4('10.9.0.6', '00:ff:5c:01:02:03')], 'Ethernet': [v4('172.16.4.9')] }), ['172.16.4.9']);
});

test('ordinary networks are tried in order of likelihood', () => {
  const cards = { a: [v4('130.88.4.7')], b: [v4('169.254.3.3')], c: [v4('10.0.0.5')], d: [v4('172.31.0.5')], e: [v4('192.168.7.5')], f: [v4('172.32.0.5')] };
  assert.deepEqual(order(cards), ['192.168.7.5', '172.31.0.5', '10.0.0.5', '130.88.4.7', '172.32.0.5', '169.254.3.3']);
  assert.deepEqual(order({ one: [v4('192.168.7.5')], two: [v4('192.168.8.5')] }, '192.168.8.5'), ['192.168.8.5', '192.168.7.5'], 'the way to the internet decides');
  assert.deepEqual(order({ old: [{ ...v4('192.168.7.5'), family: 4 }], none: undefined, six: [v6] }), ['192.168.7.5'], 'Node 18.0 had numbers here');
  assert.deepEqual(order({}), []);
});

test('hotspots win', () => {
  const windows = { ...WINDOWS, 'Local Area Connection* 10': [v6, v4('192.168.137.1', '2a:c3:f0:12:34:57')] };
  assert.deepEqual(shown(windows, '192.168.1.23'), ['192.168.137.1', '192.168.1.23']);
  assert.equal(shown({ ...MAC, en0: [v6, v4('172.20.10.2', 'a4:c3:f0:12:34:56', '255.255.255.240')], en7: [v4('192.168.0.14')] })[0], '172.20.10.2', 'iPhone');
  assert.equal(shown({ ...MAC, bridge100: [v4('192.168.2.1', 'be:d0:74:01:02:64')] })[0], '192.168.2.1', 'a Mac that shares its connection');
  assert.equal(shown({ ...LINUX, wlp2s0: [v4('10.42.0.1')], enp3s0: [v4('192.168.1.9')] }, '192.168.1.9')[0], '10.42.0.1', 'Linux');
  // Termux on Android: the phone is the hotspot, with mobile data on the side.
  assert.deepEqual(shown({ lo, rmnet_data1: [v4('10.120.3.4', '00:00:00:00:00:00', '255.255.255.252')], wlan0: [v4('192.168.43.1')] }, '10.120.3.4'), ['192.168.43.1']);
  assert.equal(shown({ lo, 'v4-rmnet_data2': [v4('192.0.0.4')], wlan0: [v4('192.168.1.50')], swlan0: [v4('192.168.191.87')] }, '192.168.1.50')[0], '192.168.191.87');
});

test('a virtual adapter counts when it is all there is, or the way out', () => {
  assert.deepEqual(shown({ lo, eth0: [v4('172.17.0.2', '02:42:ac:11:00:02', '255.255.0.0')] }), ['172.17.0.2']);
  const bridged = { 'vEthernet (WSL)': WINDOWS['vEthernet (Default Switch)'], 'vEthernet (External)': [v4('192.168.1.30', '00:15:5d:01:02:03')] };
  assert.deepEqual(shown(bridged, '192.168.1.30'), ['192.168.1.30']);
});

test('phones that keep their network adapters secret are asked in another way', async () => {
  const list = () => {
    throw new Error('uv_interface_addresses returned Unknown system error 13');
  };
  const phone = (routes, fallback) => async (target) => routes.find((mine) => mine.split('.').slice(0, 3).join('.') === target.split('.').slice(0, 3).join('.')) || fallback;
  const find = async (towards) => worthShowing(await findAddresses({ list, towards }));
  assert.deepEqual(await find(phone(['192.168.43.1'], '10.120.3.4')), ['192.168.43.1'], 'hotspot with mobile data');
  assert.deepEqual(await find(phone(['192.168.191.87'], null)), ['192.168.191.87'], 'hotspot without');
  assert.deepEqual(await find(phone(['192.168.1.50'], '192.168.1.50')), ['192.168.1.50'], 'on the Wi-Fi at home');
  assert.deepEqual(await find(phone([], '10.0.0.7')), ['10.0.0.7'], 'on another kind of network');
  assert.deepEqual(await find(phone([], null)), [], 'on no network');
  const here = await findAddresses({ list });
  assert.ok(here.every((a) => net.isIPv4(a.address) && a.address !== '0.0.0.0'), 'the real thing does not throw');
});

// ---------------------------------------------------------------------------------------------- the command

const bare = (text) => text.replace(/\x1b\[[\d;]*m/g, '');

test('the welcome fits an ordinary window and says what matters', () => {
  const at = (best, ...others) => ({ join: { best, urls: [best, ...others] }, port: 3000 });
  for (const best of ['http://192.168.1.23:3000', 'http://192.168.178.123:3000', 'http://10.0.0.5:3000']) {
    for (const platform of ['win32', 'darwin', 'linux', 'android']) {
      for (const columns of [40, 60, 80, 120]) {
        const lines = bare(banner({ ...at(best, 'http://10.0.0.99:3000'), columns, platform })).split('\n');
        assert.ok(lines.every((l) => l.length <= columns), `${best} in ${columns} columns: ${Math.max(...lines.map((l) => l.length))}`);
        const text = lines.join('\n');
        assert.ok(text.includes('http://localhost:3000') && /Ctrl\+C/.test(text) && /10\.0\.0\.99/.test(text));
        assert.ok(columns < 80 || text.includes(bigText(best.slice(7))[1]), 'large figures');
        assert.ok(!/[\u2013\u2014]/.test(text), 'no long dashes');
      }
    }
  }
  const usual = banner({ ...at('http://192.168.1.23:3000'), columns: 80, platform: 'darwin' });
  assert.ok(usual.split('\n').length <= 24, 'fits the window of a Mac');
  assert.match(bare(banner({ ...at('http://localhost:3000'), columns: 80 })), /No Wi-Fi or hotspot found/);
  assert.match(plainBanner({ ...at('http://10.0.0.5:3000'), wsl: true }), /10\.0\.0\.5:3000\n[^]*WSL/);
  assert.ok(!plainBanner(at('http://10.0.0.5:3000')).includes('\x1b'));
});

/** A copy of the server with a room that does nothing, to run as a real program. */
function copyOfTheGame(t) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'london game '));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  for (const name of ['server.js', 'server', 'shared/constants.js', 'shared/qr.js', 'package.json']) cpSync(path.join(ROOT, name), path.join(dir, name), { recursive: true });
  writeFileSync(path.join(dir, 'index.html'), 'page');
  writeFileSync(path.join(dir, 'shared/room.js'), 'export class Room { playerCount = 0; connect() { return {}; } receive() { setTimeout(() => { throw new Error("oops"); }); } disconnect() {} tick() {} }');
  return dir;
}

function run(t, dir, ...args) {
  const child = spawn(process.execPath, [path.join(dir, 'server.js'), ...args], { cwd: os.tmpdir() });
  t.after(() => child.kill('SIGKILL'));
  const out = { child, text: '', code: once(child, 'close').then(([code]) => code) };
  child.stdout.on('data', (c) => (out.text += c));
  child.stderr.on('data', (c) => (out.text += c));
  return out;
}

test('node server.js starts, moves on when the port is taken, survives mistakes and stops politely', async (t) => {
  const dir = copyOfTheGame(t);
  const taken = net.createServer().listen(0);
  await once(taken, 'listening');
  t.after(() => taken.close());
  const { port } = taken.address();
  const game = run(t, dir, '--port', String(port));
  await until(() => /Ctrl\+C/.test(game.text), `the welcome: ${game.text}`);
  const used = Number(/localhost:(\d+)/.exec(game.text)[1]);
  assert.notEqual(used, port);
  assert.equal((await ask(used, '/')).body.toString(), 'page');
  const player = await join(used);
  player.send('hello');
  await until(() => /Something went wrong: Error: oops/.test(game.text), 'the mistake is shown');
  assert.equal(JSON.parse((await ask(used, '/api/info')).body).app, 'london-simulator');
  game.child.kill('SIGINT');
  await until(() => player.inbox.includes(1001), 'players are told');
  if (process.platform !== 'win32') assert.equal(await game.code, 0);
});

test('options that make no sense are explained', async (t) => {
  const dir = copyOfTheGame(t);
  for (const args of [['--port', 'banana'], ['--port'], ['--port=70000'], ['--prot=1']]) {
    const game = run(t, dir, ...args);
    assert.equal(await game.code, 1, args.join(' '));
    assert.match(game.text, /^Usage: node server\.js/);
  }
});

test('server.js can be read by very old versions of Node', () => {
  const code = readFileSync(path.join(ROOT, 'server.js'), 'utf8').replace(/'[^'\n]*'|\/\/.*/g, '');
  assert.ok(!/=>|`|\b(let|const|class|async|await|import|export|require)\b|\?\?|\?\.|\.\.\./.test(code), code);
});

test('the launchers can be double-clicked', () => {
  const windows = readFileSync(path.join(ROOT, 'Play on Windows.bat'), 'latin1');
  assert.ok(/^[\x20-\x7e\r\n]*$/.test(windows), 'plain characters only');
  assert.ok(!/[^\r]\n|\r[^\n]/.test(windows), 'Windows line endings');
  for (const [, label] of windows.matchAll(/goto :(\w+)/g)) assert.ok(windows.includes(`\r\n:${label}\r\n`), `label ${label}`);
  for (const name of ['Play on Mac.command', 'play.sh']) {
    const text = readFileSync(path.join(ROOT, name), 'latin1');
    assert.ok(text.startsWith('#!/bin/sh\n') && !text.includes('\r'), name);
    if (process.platform !== 'win32') assert.ok(statSync(path.join(ROOT, name)).mode & 0o100, `${name} may be run`);
  }
  for (const name of ['Play on Windows.bat', 'play.sh']) {
    const text = readFileSync(path.join(ROOT, name), 'latin1');
    assert.ok(text.includes('https://nodejs.org') && text.includes('node server.js --open'), name);
  }
});
