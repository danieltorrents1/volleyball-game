// Dev helper: a stand-in for the public signalling server, to try hosting by code without the internet.
//   node tools/broker.mjs [port=9000]     then hand { server: 'ws://localhost:9000/peerjs?key=peerjs' } to hostLine and peerLine
// It behaves as 0.peerjs.com does (looked at in December 2026), which is stricter than the published source of that server
// (github.com/peers/peerjs-server): it hangs up without a word on anybody whose notes do not look like the PeerJS client's.
import { once } from 'node:events';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { acceptWebSockets } from '../server/ws.js';

const isText = (v) => typeof v === 'string' && v !== '';

/** Is this a note as the PeerJS client writes them for a data connection? */
function isProper(note) {
  const p = note?.payload;
  if (!isText(note?.dst) || p?.type !== 'data' || !isText(p.connectionId)) return false;
  if (note.type === 'CANDIDATE') return isText(p.candidate?.candidate);
  if (!isText(p.sdp?.sdp) || p.sdp.type !== note.type.toLowerCase()) return false;
  return note.type === 'ANSWER' || (note.type === 'OFFER' && isText(p.label) && isText(p.serialization) && typeof p.reliable === 'boolean');
}

/** What the server does, whatever the notes travel on. */
export class Broker {
  constructor() {
    this.pages = new Map(); // name -> { token, line }
    this.passed = []; // kinds of the notes that were passed on, for tests
  }

  /** Somebody opens a line { send(text), close() } to `address`. Returns { hear(text), gone() } for what they do next. */
  connect(address, line) {
    const { id, token, key } = Object.fromEntries(new URL(address, 'ws://broker').searchParams);
    const tell = (msg) => line.send(JSON.stringify(msg));
    const refuse = (type, msg) => {
      tell({ type, payload: { msg } });
      line.close();
      return { hear() {}, gone() {} };
    };
    if (!id || !token || !key) return refuse('ERROR', 'No id, token, or key supplied to websocket server');
    if (key !== 'peerjs') return refuse('ERROR', 'Invalid key provided');
    const old = this.pages.get(id);
    if (old && old.token !== token) return refuse('ID-TAKEN', 'ID is taken');
    const page = { token, line };
    this.pages.set(id, page);
    if (old) {
      old.line.send('{"type":"ID-TAKEOVER"}');
      old.line.close();
    }
    tell({ type: 'OPEN' });
    return {
      hear: (text) => {
        let note = null;
        try {
          note = JSON.parse(text);
        } catch {
          // Treated like any other nonsense.
        }
        if (note?.type === 'HEARTBEAT') return;
        if (!isProper(note)) return line.close();
        this.passed.push(note.type);
        const to = this.pages.get(note.dst);
        if (to) to.line.send(JSON.stringify({ ...note, src: id }));
        else tell({ type: 'EXPIRE', src: note.dst, dst: id });
      },
      gone: () => {
        if (this.pages.get(id) === page) this.pages.delete(id);
      },
    };
  }
}

/** The stand-in on a real port of this computer. Port 0 picks a free one. */
export async function startBroker(port = 0) {
  const broker = new Broker();
  const server = createServer((req, res) => res.writeHead(404).end());
  // The public server is there for pages from everywhere, unlike the game's own.
  server.on('upgrade', (req) => delete req.headers.origin);
  const sockets = acceptWebSockets(server, {
    path: '/peerjs',
    maxPerAddress: 64, // in a test, all phones are this computer
    onsocket(ws, req) {
      const page = broker.connect(req.url, ws);
      ws.onmessage = page.hear;
      ws.onclose = page.gone;
    },
  });
  server.listen(port, '127.0.0.1');
  await once(server, 'listening');
  return {
    broker,
    url: `ws://127.0.0.1:${server.address().port}/peerjs?key=peerjs`,
    port: server.address().port,
    async close() {
      server.close();
      await sockets.close();
      server.closeAllConnections();
    },
  };
}

/** For Playwright: `context.routeWebSocket('wss://0.peerjs.com/**', standIn(broker))` plays the public server to whole pages. */
export const standIn = (broker) => (ws) => {
  const page = broker.connect(ws.url(), { send: (text) => ws.send(text), close: () => ws.close({ code: 1000 }) });
  ws.onMessage(page.hear);
  ws.onClose(page.gone);
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { url } = await startBroker(Number(process.argv[2] ?? 9000));
  console.log(`Passing on notes at ${url}`);
}
