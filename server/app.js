// The host's plumbing: serves the page, carries messages between the players and the room, and keeps the room's time.
import { once } from 'node:events';
import { createServer } from 'node:http';
import { connect } from 'node:net';
import { PROTOCOL } from '../shared/constants.js';
import { Metronome } from './clock.js';
import { findAddresses, worthShowing } from './lan.js';
import { staticFiles } from './static.js';
import { acceptWebSockets, plainAddress } from './ws.js';

/** Open lines for everyone together, and for one device: a browser uses six for files and one for each game. */
const MAX_LINES = 512;
const MAX_LINES_EACH = 128;
/** How often to look whether this computer has joined another network. */
const LOOK_MS = 5000;

/**
 * Starts the host. Rejects if the port cannot be used (error.code is EADDRINUSE or EACCES). Port 0 picks a free one.
 *   room    the Room everybody plays in; its joinInfo is kept up to date
 *   root    folder with index.html, client/ and shared/
 *   log     called with a line of text for every error
 *   onjoin  called with the new joinInfo whenever the address for friends changes
 */
export async function startServer({ port = 3000, room, root, log = () => {}, onjoin = () => {} }) {
  const report = reporter(log);
  const files = staticFiles(root);
  const server = createServer({ headersTimeout: 10000, requestTimeout: 20000, keepAliveTimeout: 30000, connectionsCheckingInterval: 5000 });
  server.maxConnections = MAX_LINES;
  limitLines(server);
  server.on('request', (req, res) => {
    const answer = req.url.split('?')[0] === '/api/info' ? tellInfo(req, res, room) : files(req, res);
    answer.catch((error) => {
      report('A page could not be served', error);
      if (!res.headersSent) res.writeHead(500);
      res.end();
    });
  });

  server.listen(port);
  await once(server, 'listening');
  server.on('error', (error) => report('Network trouble', error));
  port = server.address().port;
  let urls = [urlOf('localhost', port)];
  room.joinInfo = { kind: 'lan', best: urls[0], urls };

  const clock = new Metronome((now) => {
    try {
      room.tick(now);
    } catch (error) {
      report('A tick failed', error);
    }
  });
  const open = new Set();
  const sockets = acceptWebSockets(server, {
    path: '/ws',
    onerror: (error, ws) => report(`Trouble with ${ws.address}`, error),
    onsocket(ws) {
      const client = room.connect({
        send: (data) => ws.send(data),
        buffered: () => ws.buffered,
        rtt: () => ws.rtt,
        close: (code, reason) => ws.close(code, reason),
      });
      open.add(ws);
      clock.playing = true;
      ws.onmessage = (data) => room.receive(client, data);
      ws.onclose = () => {
        open.delete(ws);
        clock.playing = open.size > 0;
        room.disconnect(client);
      };
    },
  });

  /** Finds out where friends can reach us. True if that has changed. */
  async function look() {
    const found = worthShowing(await findAddresses()).map((address) => urlOf(address, port));
    if (!found.length) found.push(urlOf('localhost', port));
    if (found.join() === urls.join()) return false;
    urls = found;
    room.joinInfo = { kind: 'lan', best: urls[0], urls };
    return true;
  }
  const looking = setInterval(() => {
    // Once somebody has joined from another device the address clearly works.
    if ([...open].some((ws) => !isHere(ws.address))) return;
    look()
      .then((changed) => changed && onjoin(room.joinInfo))
      .catch((error) => report('Could not look at the network', error));
  }, LOOK_MS);

  /** Says goodbye to everyone, then frees the port. */
  async function close() {
    clearInterval(looking);
    clock.stop();
    const closed = once(server, 'close');
    server.close();
    await sockets.close(1001, 'The host has closed the game');
    server.closeAllConnections();
    await closed;
  }

  if (!(await isOurs(server, port))) {
    await close();
    throw Object.assign(new Error(`Port ${port} already belongs to another program`), { code: 'EADDRINUSE' });
  }
  await look();
  return { port, close };
}

const urlOf = (address, port) => `http://${address}${port === 80 ? '' : `:${port}`}`;
const isHere = (address) => address === '::1' || address.startsWith('127.');

async function tellInfo(req, res, room) {
  const { best, urls } = room.joinInfo;
  const body = JSON.stringify({ app: 'london-simulator', protocol: PROTOCOL, players: room.playerCount, best, urls });
  const isRead = req.method === 'GET' || req.method === 'HEAD';
  res.writeHead(isRead ? 200 : 405, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': isRead ? Buffer.byteLength(body) : 0,
    'cache-control': 'no-store',
    ...(!isRead && { allow: 'GET, HEAD' }),
  });
  res.end(req.method === 'GET' ? body : undefined);
}

/** Hangs up on a device that opens far more connections than any browser would. */
function limitLines(server) {
  const lines = new Map(); // address -> open connections
  server.on('connection', (tcp) => {
    const address = plainAddress(tcp.remoteAddress);
    const count = (lines.get(address) || 0) + 1;
    if (count > MAX_LINES_EACH) return tcp.destroy();
    lines.set(address, count);
    tcp.on('close', () => {
      const left = lines.get(address) - 1;
      if (left) lines.set(address, left);
      else lines.delete(address);
    });
  });
}

/**
 * Does this computer's own browser reach us on this port? Windows and macOS let two programs share one, as long as
 * the other only listens to the computer itself, and then "localhost" is the other program.
 */
export async function isOurs(server, port) {
  for (const host of ['127.0.0.1', '::1']) {
    const callers = new Set();
    const note = (tcp) => callers.add(tcp.remotePort);
    server.on('connection', note);
    const tcp = connect(port, host);
    const answered = await Promise.race([once(tcp, 'connect').then(() => true, () => false), pause(1000)]);
    const mine = tcp.localPort;
    for (let i = 0; answered && !callers.has(mine) && i < 20; i++) await pause(10);
    server.off('connection', note);
    tcp.destroy();
    if (answered && !callers.has(mine)) return false;
  }
  return true;
}

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms).unref());

/** Logs errors with their stack, but not one that happens in every tick 60 times a second. */
function reporter(log) {
  const seen = new Map(); // what went wrong and where -> { at, more }
  return (what, error) => {
    const text = `${what}: ${error?.stack || error}`;
    // On a busy machine the same mistake is reached along different ways, so the rest of the stack does not count.
    const key = text.split('\n', 2).join('\n');
    const last = seen.get(key);
    const now = performance.now();
    if (last && now - last.at < 10000) {
      last.more++;
      return;
    }
    if (seen.size > 50) seen.clear();
    seen.set(key, { at: now, more: 0 });
    log(last?.more ? `${text}\n(${last.more} more like this)` : text);
  };
}
