import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { connect } from 'node:net';
import { test } from 'node:test';
import { setImmediate as turn, setTimeout as sleep } from 'node:timers/promises';
import { acceptKey, acceptWebSockets, sameOrigin } from '../server/ws.js';

const TEXT = 1;
const BINARY = 2;
const CLOSE = 8;
const PING = 9;
const PONG = 10;
const KEY = 'dGhlIHNhbXBsZSBub25jZQ==';
const dialled = new Set();

/** A frame as a client would send it, or as a broken client would. bits: how to write the length (7, 16 or 64). */
function frame(op, payload = '', { fin = true, rsv = 0, mask = [0x37, 0xfa, 0x21, 0x3d], bits, length } = {}) {
  const body = Buffer.from(payload);
  const n = length ?? body.length;
  const size = bits ?? (n < 126 ? 7 : n < 65536 ? 16 : 64);
  const long = Buffer.alloc(size === 7 ? 0 : size / 8);
  if (size === 16) long.writeUInt16BE(n);
  if (size === 64) long.writeBigUInt64BE(BigInt(n));
  const short = size === 7 ? n : size === 16 ? 126 : 127;
  return Buffer.concat([
    Buffer.from([(fin ? 128 : 0) | (rsv << 4) | op, (mask ? 128 : 0) | short]),
    long,
    Buffer.from(mask || []),
    mask ? body.map((b, i) => b ^ mask[i & 3]) : body,
  ]);
}

const closing = (code, reason = '') => frame(CLOSE, Buffer.concat([Buffer.from([code >> 8, code & 255]), Buffer.from(reason)]));

/** The first frame in `bytes` as sent by the server, with the number of bytes it took, or null if it is not complete. */
function parse(bytes) {
  if (bytes.length < 2) return null;
  const short = bytes[1] & 127;
  const head = short === 126 ? 4 : short === 127 ? 10 : 2;
  if (bytes.length < head) return null;
  const n = short === 126 ? bytes.readUInt16BE(2) : short === 127 ? Number(bytes.readBigUInt64BE(2)) : short;
  if (bytes.length < head + n) return null;
  return { fin: bytes[0] > 127, op: bytes[0] & 15, masked: bytes[1] > 127, head, data: bytes.subarray(head, head + n), took: head + n };
}

/** A server that echoes everything. `opened` holds its sockets, each with a `log` of how it was closed. */
async function serve(t, options = {}) {
  const http = createServer((req, res) => res.end('page'));
  const opened = [];
  const errors = [];
  const sockets = acceptWebSockets(http, {
    onsocket(ws) {
      ws.log = [];
      ws.onmessage = (data) => ws.send(data);
      ws.onclose = (code, reason) => ws.log.push([code, reason]);
      opened.push(ws);
    },
    onerror: (error) => errors.push(error.message),
    ...options,
  });
  http.listen(0, '127.0.0.1');
  await once(http, 'listening');
  t.after(async () => {
    for (const tcp of dialled) tcp.destroy();
    dialled.clear();
    await sockets.close();
    http.close();
    http.closeAllConnections();
  });
  return { port: http.address().port, sockets, opened, errors };
}

/** A client that writes raw bytes, so that it can break every rule. next() is the next frame that is not a ping. */
async function dial(port, { path = '/ws', headers = {}, after = '' } = {}) {
  const tcp = connect(port, '127.0.0.1');
  dialled.add(tcp);
  tcp.setNoDelay(true);
  tcp.on('error', () => {});
  const lines = { Host: `127.0.0.1:${port}`, Upgrade: 'websocket', Connection: 'Upgrade', 'Sec-WebSocket-Version': 13, 'Sec-WebSocket-Key': KEY, ...headers };
  const request = Object.entries(lines).filter(([, v]) => v !== null).map(([k, v]) => `${k}: ${v}\r\n`).join('');
  tcp.write(Buffer.concat([Buffer.from(`GET ${path} HTTP/1.1\r\n${request}\r\n`), Buffer.from(after)]));

  let bytes = Buffer.alloc(0);
  let wake = () => {};
  let over = false;
  tcp.on('data', (chunk) => {
    bytes = Buffer.concat([bytes, chunk]);
    wake();
  });
  const closed = new Promise((resolve) => {
    const end = () => {
      over = true;
      wake();
      resolve();
    };
    tcp.on('end', end);
    tcp.on('close', end);
  });
  const more = () => new Promise((resolve) => (wake = resolve));

  while (bytes.indexOf('\r\n\r\n') < 0 && !over) await more();
  const top = bytes.subarray(0, bytes.indexOf('\r\n\r\n')).toString();
  bytes = bytes.subarray(top.length + 4);
  return {
    tcp,
    top,
    status: Number(top.split(' ')[1]),
    closed,
    write: (...parts) => tcp.write(Buffer.concat(parts)),
    async next(pings = false) {
      for (;;) {
        const f = parse(bytes);
        if (f) {
          bytes = bytes.subarray(f.took);
          assert.ok(f.fin && !f.masked, 'servers send whole frames without a mask');
          if (f.op !== PING || pings) return f;
        } else if (over) return null;
        else await more();
      }
    },
    /** The code of the close frame that comes next, once the server has hung up as well. */
    async farewell() {
      const f = await this.next();
      assert.equal(f?.op, CLOSE, 'expected a close frame');
      await closed;
      return f.data.length ? f.data.readUInt16BE(0) : null;
    },
  };
}

async function until(check, what = 'condition') {
  for (let i = 0; i < 400; i++) {
    if (check()) return;
    await sleep(5);
  }
  assert.fail(`never happened: ${what}`);
}

test('the handshake answers with the right key', async (t) => {
  assert.equal(acceptKey(KEY), 's3pPLMBiTxaQ9kYGzzhZRbK+xOo=');
  const { port, sockets } = await serve(t);
  const c = await dial(port);
  assert.equal(c.status, 101);
  assert.match(c.top, /\r\nSec-WebSocket-Accept: s3pPLMBiTxaQ9kYGzzhZRbK\+xOo=/);
  assert.equal(sockets.size, 1);
});

test('requests that are not a proper WebSocket handshake are turned away', async (t) => {
  const { port, sockets } = await serve(t);
  const status = async (o) => (await dial(port, o)).status;
  assert.equal(await status({ path: '/other' }), 404);
  assert.equal(await status({ path: '/ws/' }), 404);
  assert.equal(await status({ headers: { 'Sec-WebSocket-Version': 8 } }), 426);
  assert.equal(await status({ headers: { 'Sec-WebSocket-Key': 'short' } }), 400);
  assert.equal(await status({ headers: { 'Sec-WebSocket-Key': null } }), 400);
  assert.equal(await status({ headers: { Upgrade: 'h2c' } }), 400);
  assert.equal(await status({ path: '/ws?hello=1' }), 101);
  await until(() => sockets.size === 1);
});

test('only pages from this server may connect', async (t) => {
  const { port } = await serve(t);
  const from = async (Origin, headers = {}) => (await dial(port, { headers: { Origin, ...headers } })).status;
  assert.equal(await from(`http://127.0.0.1:${port}`), 101);
  assert.equal(await from(null), 101, 'not a browser');
  assert.equal(await from('http://evil.example'), 403);
  assert.equal(await from('null'), 403, 'a sandboxed page');
  assert.equal(await from(''), 403);

  const ok = (origin, host) => assert.ok(sameOrigin(origin, host), `${origin} with ${host}`);
  const no = (origin, host) => assert.ok(!sameOrigin(origin, host), `${origin} with ${host}`);
  ok('http://192.168.1.5:3000', '192.168.1.5:3000');
  ok('http://Laptop.local:3000', 'laptop.LOCAL:3000');
  ok('http://192.168.1.5', '192.168.1.5:80');
  ok('https://game.example', 'game.example');
  no('http://192.168.1.5:3001', '192.168.1.5:3000');
  no('http://192.168.1.50:3000', '192.168.1.5:3000');
  no('http://192.168.1.5:3000.evil.example', '192.168.1.5:3000');
  no('http://evil.example', '192.168.1.5:3000');
  no('file://', '192.168.1.5:3000');
  no('http://192.168.1.5:3000', undefined);
});

test('messages of every length arrive whole, both ways', async (t) => {
  const { port, opened } = await serve(t);
  const c = await dial(port);
  const seen = [];
  opened[0].onmessage = (data) => {
    seen.push(data);
    opened[0].send(data);
  };
  for (const n of [0, 1, 2, 125, 126, 127, 65535, 65536]) {
    const bytes = randomBytes(n);
    c.write(frame(BINARY, bytes));
    const echo = await c.next();
    assert.equal(echo.op, BINARY);
    assert.ok(echo.data.equals(bytes), `${n} bytes`);
    assert.equal(echo.head, n < 126 ? 2 : n < 65536 ? 4 : 10, `header for ${n}`);
    const got = seen.pop();
    assert.ok(got instanceof Uint8Array && !Buffer.isBuffer(got) && got.byteOffset === 0 && got.buffer.byteLength === n);

    const text = 'q'.repeat(n);
    c.write(frame(TEXT, text));
    const reply = await c.next();
    assert.equal(reply.op, TEXT);
    assert.equal(reply.data.toString(), text);
    assert.equal(seen.pop(), text);
  }
  c.write(frame(TEXT, 'Fancy a £5 doner? 🥙'));
  assert.equal((await c.next()).data.toString(), 'Fancy a £5 doner? 🥙');
});

test('it does not matter how TCP cuts the bytes up', async (t) => {
  const { port } = await serve(t);
  const c = await dial(port);
  const big = randomBytes(70);
  const huge = randomBytes(300);
  const stream = Buffer.concat([
    frame(TEXT, 'Mind '),
    frame(PING, 'tick'),
    frame(BINARY, big),
    frame(TEXT, ''),
    frame(TEXT, 'the ', { fin: false }),
    frame(0, huge.toString('hex')),
  ]);
  for (const size of [1, 2, 3, 5, 64, stream.length]) {
    for (let i = 0; i < stream.length; i += size) {
      c.write(stream.subarray(i, i + size));
      await turn();
    }
    assert.equal((await c.next()).data.toString(), 'Mind ');
    const pong = await c.next();
    assert.deepEqual([pong.op, pong.data.toString()], [PONG, 'tick']);
    assert.ok((await c.next()).data.equals(big));
    assert.equal((await c.next()).data.length, 0);
    assert.equal((await c.next()).data.toString(), `the ${huge.toString('hex')}`);
  }
});

test('frames sent along with the handshake are not lost', async (t) => {
  const { port } = await serve(t);
  const c = await dial(port, { after: Buffer.concat([frame(TEXT, 'early'), frame(TEXT, 'bird').subarray(0, 3)]) });
  assert.equal((await c.next()).data.toString(), 'early');
  c.write(frame(TEXT, 'bird').subarray(3));
  assert.equal((await c.next()).data.toString(), 'bird');
});

test('a message in pieces is put together, with pings answered in between', async (t) => {
  const { port } = await serve(t);
  const c = await dial(port);
  // The pound sign is two bytes: here they arrive in different pieces.
  c.write(
    frame(TEXT, [0x61, 0xc2], { fin: false }),
    frame(PING, 'one'),
    frame(0, '', { fin: false }),
    frame(0, [0xa3], { fin: false }),
    frame(PING, 'two'),
    frame(0, 'z'),
    frame(BINARY, [1, 2], { fin: false }),
    frame(0, [3]),
  );
  assert.equal((await c.next()).data.toString(), 'one');
  assert.equal((await c.next()).data.toString(), 'two');
  assert.equal((await c.next()).data.toString(), 'a£z');
  assert.deepEqual([...(await c.next()).data], [1, 2, 3]);

  const pieces = Array.from({ length: 2000 }, (_, i) => frame(i ? 0 : BINARY, [i & 255], { fin: i === 1999 }));
  c.write(...pieces);
  const whole = (await c.next()).data;
  assert.ok(whole.length === 2000 && whole.every((b, i) => b === (i & 255)));
});

test('broken frames close the connection with 1002', async (t) => {
  const { port, opened } = await serve(t);
  const cases = {
    'no mask': [frame(TEXT, 'hi', { mask: null })],
    'reserved bit 1': [frame(TEXT, 'hi', { rsv: 4 })],
    'reserved bit 3': [frame(BINARY, 'hi', { rsv: 1 })],
    'reserved bit on a ping': [frame(PING, '', { rsv: 2 })],
    'unknown data frame': [frame(3, 'hi')],
    'unknown control frame': [frame(11, 'hi')],
    'ping in pieces': [frame(PING, 'hi', { fin: false })],
    'ping too long': [frame(PING, 'x'.repeat(126))],
    'nothing to continue': [frame(0, 'hi')],
    'continuing a finished message': [frame(TEXT, 'a', { fin: false }), frame(0, 'b'), frame(0, 'c')],
    'new message inside another': [frame(TEXT, 'a', { fin: false }), frame(TEXT, 'b')],
    'length 5 in 16 bits': [frame(TEXT, 'hello', { bits: 16 })],
    'length 200 in 64 bits': [frame(TEXT, 'x'.repeat(200), { bits: 64 })],
    'length with the top bit set': [Buffer.from([0x82, 0xff, 0x80, 0, 0, 0, 0, 0, 0, 1, 1, 2, 3, 4])],
    'close with one byte': [frame(CLOSE, [3])],
  };
  for (const [what, parts] of Object.entries(cases)) {
    const c = await dial(port);
    c.write(...parts);
    const continued = what === 'continuing a finished message' ? await c.next() : null;
    assert.equal(await c.farewell(), 1002, what);
    if (continued) assert.equal(continued.data.toString(), 'ab');
    assert.equal(opened.at(-1).log.length, 1, `${what}: onclose once`);
    assert.equal(opened.at(-1).log[0][0], 1002, what);
  }
});

test('oversized messages are refused with 1009 before they are read', async (t) => {
  const { port } = await serve(t);
  const c = await dial(port);
  c.write(frame(BINARY, '', { length: 65537 }));
  assert.equal(await c.farewell(), 1009);
  const d = await dial(port);
  d.write(frame(BINARY, '', { length: Number.MAX_SAFE_INTEGER }));
  assert.equal(await d.farewell(), 1009);
  const e = await dial(port);
  e.write(frame(TEXT, 'x'.repeat(40000), { fin: false }), frame(0, 'y'.repeat(25536), { fin: false }), frame(0, 'z'));
  assert.equal(await e.farewell(), 1009, 'the pieces add up');
  const f = await dial(port);
  f.write(frame(TEXT, 'x'.repeat(40000), { fin: false }), frame(0, 'y'.repeat(25536)));
  assert.equal((await f.next()).data.length, 65536, 'exactly the limit is fine');
});

test('text that is not UTF-8 is refused with 1007', async (t) => {
  const { port } = await serve(t);
  const bad = [[0xff], [0xc0, 0x80], [0x80], [0xe2, 0x82], [0xed, 0xa0, 0x80], [0xf4, 0x90, 0x80, 0x80], [0x61, 0xf8, 0x88]];
  for (const bytes of bad) {
    const c = await dial(port);
    c.write(frame(TEXT, bytes));
    assert.equal(await c.farewell(), 1007, bytes.join(' '));
    const d = await dial(port);
    d.write(frame(CLOSE, [0x03, 0xe8, ...bytes]));
    assert.equal(await d.farewell(), 1007, `close reason ${bytes.join(' ')}`);
  }
  const c = await dial(port);
  c.write(frame(BINARY, [0xff, 0xc0]));
  assert.deepEqual([...(await c.next()).data], [0xff, 0xc0], 'binary may hold anything');
});

test('the closing handshake works from the other side', async (t) => {
  const { port, opened } = await serve(t);
  for (const code of [1000, 1001, 1003, 1007, 1011, 1014, 3000, 4999]) {
    const c = await dial(port);
    c.write(closing(code, 'ta ta'), frame(TEXT, 'ignored'));
    assert.equal(await c.farewell(), code);
    assert.deepEqual(opened.at(-1).log, [[code, 'ta ta']]);
  }
  const c = await dial(port);
  c.write(frame(CLOSE));
  assert.equal(await c.farewell(), null);
  assert.deepEqual(opened.at(-1).log, [[1005, '']]);
  for (const code of [0, 999, 1004, 1005, 1006, 1015, 1016, 2999, 5000, 65535]) {
    const d = await dial(port);
    d.write(closing(code));
    assert.equal(await d.farewell(), 1002, `code ${code}`);
  }
});

test('the closing handshake works from this side', async (t) => {
  const { port, opened } = await serve(t);
  const c = await dial(port);
  const [ws] = opened;
  ws.send('last orders');
  ws.close(4001, '£'.repeat(100));
  assert.deepEqual(ws.log, [], 'onclose never comes from inside close()');
  ws.send('too late');
  ws.close(4002, 'again');
  assert.equal((await c.next()).data.toString(), 'last orders');
  const bye = await c.next();
  assert.equal(bye.op, CLOSE);
  assert.equal(bye.data.readUInt16BE(0), 4001);
  assert.equal(bye.data.subarray(2).toString(), '£'.repeat(61), 'cut to fit between two characters');
  c.write(frame(TEXT, 'crossed in the post'), closing(4001));
  await c.closed;
  assert.equal(await c.next(), null, 'nothing after the close frame');
  await until(() => ws.log.length);
  assert.deepEqual(ws.log, [[4001, '']]);
});

test('a peer that never answers a close frame is cut off', async (t) => {
  const { port, opened } = await serve(t);
  const c = await dial(port);
  const from = performance.now();
  opened[0].close(1000);
  await c.closed;
  await until(() => opened[0].log.length, 'onclose');
  const took = performance.now() - from;
  assert.ok(took > 900 && took < 2000, `${took} ms`);
  assert.deepEqual(opened[0].log, [[1006, '']]);
});

test('pings measure the round trip and find peers that have gone quiet', async (t) => {
  const { port, opened, sockets } = await serve(t, { pingMs: 20, silentMs: 100 });
  const c = await dial(port);
  const quiet = await dial(port);
  assert.equal(opened[0].rtt, null);
  for (let i = 0; i < 12; i++) {
    const ping = await c.next(true);
    assert.equal(ping.op, PING);
    // An answer to a ping that was never sent must not count.
    c.write(frame(PONG, [9, 9, 9, 9]), frame(PONG, 'nonsense'));
    if (i === 3) await sleep(15);
    c.write(frame(PONG, ping.data));
  }
  await until(() => opened[1].log.length, 'the quiet one is dropped');
  assert.ok(opened[0].rtt >= 0 && opened[0].rtt < 15, `one slow answer does not count: ${opened[0].rtt} ms`);
  assert.equal(opened[1].rtt, null);
  assert.deepEqual([opened[0].log, opened[1].log], [[], [[1006, '']]]);
  assert.equal(sockets.size, 1);
  await quiet.closed;
});

test('connections are limited, in total and for each address', async (t) => {
  const { port, sockets } = await serve(t, { maxTotal: 5, maxPerAddress: 3 });
  const all = [];
  for (let i = 0; i < 5; i++) all.push(await dial(port));
  assert.deepEqual(all.map((c) => c.status), [101, 101, 101, 503, 503]);
  all[0].tcp.destroy();
  await until(() => sockets.size === 2);
  assert.equal((await dial(port)).status, 101, 'the place is free again');
});

test('garbage and sudden resets only hurt the one who sends them', async (t) => {
  const { port, opened, errors, sockets } = await serve(t);
  const good = await dial(port);
  for (let i = 0; i < 120; i++) {
    const c = connect(port, '127.0.0.1');
    c.on('error', () => {});
    c.on('data', () => {});
    if (i % 3 === 0) c.write(randomBytes(200));
    else c.write(`GET /ws HTTP/1.1\r\nHost: x\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: ${KEY}\r\n\r\n`);
    if (i % 3) c.write(randomBytes(1 + (i % 40)));
    await turn();
    if (i % 3 === 1) c.write(randomBytes(3000));
    if (i % 2) c.resetAndDestroy();
    else c.end();
  }
  await until(() => sockets.size === 1, 'the others are gone');
  assert.ok(opened.length > 50);
  for (const ws of opened.slice(1)) assert.equal(ws.log.length, 1, 'onclose once');
  good.write(frame(TEXT, 'still here'));
  assert.equal((await good.next()).data.toString(), 'still here');
  assert.deepEqual(errors, []);
});

test('a flood of messages closes the connection', async (t) => {
  const { port, opened } = await serve(t);
  const c = await dial(port);
  opened[0].onmessage = () => {};
  c.write(...Array.from({ length: 2900 }, () => frame(BINARY, [1])));
  c.write(frame(PING, 'ok'));
  assert.equal((await c.next()).op, PONG, 'a few seconds of messages at once are fine');
  c.write(...Array.from({ length: 200 }, () => frame(BINARY, [1])));
  assert.equal(await c.farewell(), 1008);
});

test('an error in a handler is reported and the connection goes on', async (t) => {
  const { port, opened, errors } = await serve(t);
  const c = await dial(port);
  const echo = opened[0].onmessage;
  opened[0].onmessage = (data) => {
    if (data === 'boom') throw new Error('oh dear');
    echo(data);
  };
  c.write(frame(TEXT, 'boom'), frame(TEXT, 'fine'));
  assert.equal((await c.next()).data.toString(), 'fine');
  assert.deepEqual(errors, ['oh dear']);
});

test('buffered counts what the network has not taken, and a hopeless backlog ends the connection', async (t) => {
  const { port, opened } = await serve(t);
  const c = await dial(port);
  const [ws] = opened;
  const block = new Uint8Array(1000).fill(7);
  ws.send(block);
  block.fill(8);
  assert.equal(ws.buffered, 0, 'a message in this turn is not waiting for the network');
  assert.ok((await c.next()).data.every((b) => b === 7), 'the buffer can be reused straight after send()');
  c.tcp.pause();
  for (let i = 0; i < 500 && ws.buffered < 200000; i++) {
    for (let k = 0; k < 40; k++) ws.send(block);
    await turn();
  }
  assert.ok(ws.buffered >= 200000, `${ws.buffered} bytes`);
  for (let i = 0; i < 10000 && !ws.log.length; i++) {
    for (let k = 0; k < 100; k++) ws.send(block);
    await turn();
  }
  assert.deepEqual(ws.log, [[1006, '']]);
  c.tcp.destroy();
});

test('several messages sent at once share a packet and keep their order', async (t) => {
  const { port, opened } = await serve(t);
  const c = await dial(port);
  let chunks = 0;
  await c.next(true);
  c.tcp.on('data', () => chunks++);
  for (let i = 0; i < 20; i++) opened[0].send(`message ${i}`);
  for (let i = 0; i < 20; i++) assert.equal((await c.next()).data.toString(), `message ${i}`);
  assert.equal(chunks, 1);
});

test('a real browser style client can talk to it', { skip: typeof WebSocket === 'undefined' && 'this Node has no WebSocket client' }, async (t) => {
  const { port, opened } = await serve(t);
  const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`);
  ws.binaryType = 'arraybuffer';
  await once(ws, 'open');
  const inbox = [];
  ws.onmessage = (e) => inbox.push(e.data);
  ws.send('safe?');
  ws.send(new Uint8Array([1, 2, 3]));
  ws.send(new Uint8Array(65536).fill(5));
  await until(() => inbox.length === 3);
  assert.equal(inbox[0], 'safe?');
  assert.deepEqual([...new Uint8Array(inbox[1])], [1, 2, 3]);
  assert.ok(inbox[2].byteLength === 65536 && new Uint8Array(inbox[2]).every((b) => b === 5));
  await until(() => opened[0].rtt !== null, 'it answers pings');
  ws.close(3001, 'done');
  await once(ws, 'close');
  assert.deepEqual(opened[0].log, [[3001, 'done']]);
});
