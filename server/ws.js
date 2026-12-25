// A WebSocket server (RFC 6455) on top of node:http, so that the game needs no packages.
//
//   const sockets = acceptWebSockets(httpServer, { path: '/ws', onsocket(ws, req) { ... } });
//   ws.onmessage = (data) => {}          a string for text, a Uint8Array of its own for binary
//   ws.onclose = (code, reason) => {}    called once, and never from inside send() or close()
//   ws.send(stringOrUint8Array)          safe at any time: does nothing once the socket is closing
//   ws.close(code, reason)
//   ws.buffered                          bytes waiting here because the network has not taken them yet
//   ws.rtt                               milliseconds there and back, or null before the first answer
//   ws.address                           the other device
import { createHash } from 'node:crypto';

const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const TEXT = 1;
const BINARY = 2;
const CLOSE = 8;
const PING = 9;
const PONG = 10;

const OPEN = 0;
const CLOSING = 1;
const CLOSED = 2;

/** How long the other side gets to finish the closing handshake before the line is cut. */
const CLOSE_MS = 1000;
/** Give up on a peer this far behind. The room skips snapshots for a slow player long before this. */
const MAX_BACKLOG = 4 << 20;
/** Frames a peer may send at once after a hold-up on the network, and how many a second it may keep up (a big one counts as several). */
const BURST = 3000;
const PER_SECOND = 600;
const EMPTY = new Uint8Array(0);

const utf8 = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });

/** The peer broke the rules: the connection is closed with this code. */
class Violation extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

function decodeText(bytes) {
  try {
    return utf8.decode(bytes);
  } catch {
    throw new Violation(1007, 'Text is not valid UTF-8');
  }
}

/** Puts whole frames and messages together from a stream of bytes cut up in any way. Throws a Violation. */
class Reader {
  #limit;
  #on;
  #head = Buffer.alloc(14);
  #got = 0; // bytes of the header read so far
  #need = 2; // length of the header, as far as it is known
  #op = 0;
  #final = false;
  #length = 0; // of the payload
  #done = 0; // bytes of it read so far
  #into = null; // where the payload goes: the message, or a buffer of its own for a control frame
  #at = 0;
  #kind = 0; // TEXT or BINARY while a message is being put together
  #body = EMPTY;
  #size = 0;

  /** on = { frame(length), message(data), control(op, payload) } */
  constructor(limit, on) {
    this.#limit = limit;
    this.#on = on;
  }

  push(chunk) {
    let i = 0;
    while (i < chunk.length) {
      if (this.#got < this.#need) {
        this.#head[this.#got++] = chunk[i++];
        if (this.#got === 2) this.#start();
        if (this.#got === this.#need) this.#prepare();
      } else {
        const done = this.#done;
        const n = Math.min(chunk.length - i, this.#length - done);
        const into = this.#into;
        const at = this.#at + done;
        const head = this.#head;
        const key = this.#need - 4;
        for (let k = 0; k < n; k++) into[at + k] = chunk[i + k] ^ head[key + ((done + k) & 3)];
        this.#done += n;
        i += n;
      }
      if (this.#got === this.#need && this.#done === this.#length) this.#finish();
    }
  }

  /** The first two bytes are in: check them, and find out how long the header is. */
  #start() {
    const a = this.#head[0];
    const b = this.#head[1];
    this.#op = a & 15;
    this.#final = a > 127;
    const length = b & 127;
    if (a & 0x70) throw new Violation(1002, 'Reserved bits are set');
    if (b < 128) throw new Violation(1002, 'Frame is not masked');
    if (this.#op >= CLOSE) {
      if (this.#op > PONG) throw new Violation(1002, 'Unknown kind of frame');
      if (!this.#final || length > 125) throw new Violation(1002, 'Control frame is split or too long');
    } else {
      if (this.#op > BINARY) throw new Violation(1002, 'Unknown kind of frame');
      if (this.#op && this.#kind) throw new Violation(1002, 'Last message is not finished');
      if (!this.#op && !this.#kind) throw new Violation(1002, 'There is no message to continue');
      this.#kind ||= this.#op;
    }
    this.#need = 6 + (length === 126 ? 2 : length === 127 ? 8 : 0);
  }

  /** The header is complete: work out the length and make room for the payload. */
  #prepare() {
    const head = this.#head;
    this.#length = head[1] & 127;
    if (this.#length === 126) {
      this.#length = head.readUInt16BE(2);
      if (this.#length < 126) throw new Violation(1002, 'Length is not in its shortest form');
    } else if (this.#length === 127) {
      if (head[2] > 127) throw new Violation(1002, 'Impossible length');
      this.#length = head.readUInt32BE(2) * 2 ** 32 + head.readUInt32BE(6);
      if (this.#length < 65536) throw new Violation(1002, 'Length is not in its shortest form');
    }
    if (this.#op >= CLOSE) {
      this.#into = new Uint8Array(this.#length);
      this.#at = 0;
      return;
    }
    const total = this.#size + this.#length;
    if (total > this.#limit) throw new Violation(1009, `Messages can be ${this.#limit} bytes at most`);
    if (total > this.#body.length) {
      // Exactly enough for a message in one piece. One in many pieces doubles its space, so that copying stays cheap.
      const space = this.#final ? total : Math.min(this.#limit, Math.max(total, this.#body.length * 2));
      const bigger = new Uint8Array(space);
      bigger.set(this.#body.subarray(0, this.#size));
      this.#body = bigger;
    }
    this.#into = this.#body;
    this.#at = this.#size;
    this.#size = total;
  }

  #finish() {
    this.#on.frame(this.#length);
    this.#got = 0;
    this.#need = 2;
    this.#length = 0;
    this.#done = 0;
    if (this.#op >= CLOSE) return this.#on.control(this.#op, this.#into);
    if (!this.#final) return;
    const isText = this.#kind === TEXT;
    const body = this.#body.length === this.#size ? this.#body : this.#body.slice(0, this.#size);
    this.#kind = 0;
    this.#body = EMPTY;
    this.#size = 0;
    this.#on.message(isText ? decodeText(body) : body);
  }
}

/** One frame from the server, ready to go out. Copies the data, so that the caller can reuse its buffer at once. */
function frame(op, data) {
  const isText = typeof data === 'string';
  const n = isText ? Buffer.byteLength(data) : data.length;
  const head = n < 126 ? 2 : n < 65536 ? 4 : 10;
  const out = Buffer.allocUnsafe(head + n);
  out[0] = 0x80 | op;
  out[1] = head === 2 ? n : head === 4 ? 126 : 127;
  if (head === 4) out.writeUInt16BE(n, 2);
  if (head === 10) out.writeBigUInt64BE(BigInt(n), 2);
  if (isText) out.write(data, head);
  else out.set(data, head);
  return out;
}

const mayBeSent = (code) => (code >= 1000 && code <= 1014 && ![1004, 1005, 1006].includes(code)) || (code >= 3000 && code <= 4999);

class Peer {
  onmessage = null;
  onclose = null;
  address;
  #tcp;
  #onerror;
  #state = OPEN;
  #reader;
  #heart;
  #cut = null;
  #quiet = 0; // heartbeats since anything arrived
  #frames = 0; // received lately
  #pings = 0;
  #sent = new Float64Array(8); // when each of the last pings went out
  #trips = []; // the last few round trips, in ms
  #rtt = null;
  #fresh = 0; // bytes written in this turn, held back so that they share a packet

  constructor(tcp, head, { address, maxMessage, pingMs, silentMs, onerror }) {
    this.address = address;
    this.#tcp = tcp;
    this.#onerror = onerror;
    this.#reader = new Reader(maxMessage, {
      frame: (length) => this.#count(length),
      message: (data) => this.#message(data),
      control: (op, payload) => this.#control(op, payload),
    });
    tcp.setTimeout(0);
    tcp.setNoDelay(true);
    // Listeners run after this turn, so the owner has time to set its handlers.
    if (head.length) tcp.unshift(head);
    tcp.on('data', (chunk) => this.#receive(chunk));
    tcp.on('end', () => {
      this.#closed(1006, '');
      this.#hangUp();
    });
    tcp.on('close', () => {
      clearTimeout(this.#cut);
      this.#closed(1006, '');
    });
    this.#heart = setInterval(() => this.#beat(Math.ceil(silentMs / pingMs), pingMs / 1000), pingMs);
    this.#ping();
  }

  get buffered() {
    return this.#tcp.writableLength - this.#fresh;
  }

  get rtt() {
    return this.#rtt;
  }

  send(data) {
    if (this.#state === OPEN) this.#write(typeof data === 'string' ? TEXT : BINARY, data);
  }

  close(code = 1000, reason = '') {
    if (this.#state !== OPEN) return;
    // The reason has to fit in a control frame, and must not be cut in the middle of a character.
    while (Buffer.byteLength(reason) > 123) reason = reason.slice(0, -1);
    const payload = Buffer.alloc(2 + Buffer.byteLength(reason));
    payload.writeUInt16BE(code);
    payload.write(reason, 2);
    this.#write(CLOSE, payload);
    this.#state = CLOSING;
    clearInterval(this.#heart);
    this.#cutLater();
  }

  /** Cuts the line at once, without a goodbye. */
  destroy() {
    this.#tcp.destroy();
  }

  #write(op, data) {
    if (!this.#tcp.writable) return;
    if (this.buffered > MAX_BACKLOG) {
      this.#tcp.destroy();
      return;
    }
    if (!this.#fresh) {
      this.#tcp.cork();
      process.nextTick(this.#flush);
    }
    const bytes = frame(op, data);
    this.#fresh += bytes.length;
    this.#tcp.write(bytes);
  }

  #flush = () => {
    this.#fresh = 0;
    this.#tcp.uncork();
  };

  #receive(chunk) {
    this.#quiet = 0;
    // Whatever still comes in after the end is read and thrown away: closing with unread data would reset the
    // connection, and the other side might never see why it was closed.
    if (this.#state === CLOSED) return;
    try {
      this.#reader.push(chunk);
    } catch (error) {
      if (!(error instanceof Violation)) throw error;
      this.close(error.code, error.message);
      this.#closed(error.code, error.message);
      this.#hangUp();
    }
  }

  #count(length) {
    this.#frames += 1 + (length >> 10);
    if (this.#frames > BURST) throw new Violation(1008, 'Too many messages');
  }

  #message(data) {
    if (this.#state !== OPEN || !this.onmessage) return;
    try {
      this.onmessage(data);
    } catch (error) {
      this.#onerror(error, this);
    }
  }

  #control(op, payload) {
    if (op === PING && this.#state === OPEN) this.#write(PONG, payload);
    else if (op === PONG) this.#pong(payload);
    else if (op === CLOSE) this.#goodbye(payload);
  }

  /** The other side wants to stop, or has answered our own close frame. */
  #goodbye(payload) {
    if (this.#state === CLOSED) return;
    if (payload.length === 1) throw new Violation(1002, 'Close frame is cut short');
    const code = payload.length ? (payload[0] << 8) | payload[1] : 1005;
    if (payload.length && !mayBeSent(code)) throw new Violation(1002, 'Bad close code');
    const reason = decodeText(payload.subarray(2));
    if (this.#state === OPEN) this.#write(CLOSE, payload.subarray(0, 2));
    this.#closed(code, reason);
    this.#hangUp();
  }

  #beat(limit, seconds) {
    this.#frames = Math.max(0, this.#frames - PER_SECOND * seconds);
    // Counting heartbeats rather than looking at the clock forgives a host that has been asleep itself.
    if (++this.#quiet > limit) this.#tcp.destroy();
    else this.#ping();
  }

  #ping() {
    const payload = Buffer.alloc(4);
    payload.writeUInt32BE(this.#pings);
    this.#sent[this.#pings % this.#sent.length] = performance.now();
    this.#pings++;
    this.#write(PING, payload);
  }

  #pong(payload) {
    if (payload.length !== 4) return;
    const id = Buffer.from(payload).readUInt32BE();
    const slot = id % this.#sent.length;
    if (id >= this.#pings || id < this.#pings - this.#sent.length || !this.#sent[slot]) return;
    this.#trips.push(performance.now() - this.#sent[slot]);
    this.#sent[slot] = 0;
    if (this.#trips.length > 5) this.#trips.shift();
    // The middle one of the last five: a single hiccup of the Wi-Fi does not count.
    this.#rtt = [...this.#trips].sort((a, b) => a - b)[this.#trips.length >> 1];
  }

  /** The conversation is over: tell the owner, once. */
  #closed(code, reason) {
    if (this.#state === CLOSED) return;
    this.#state = CLOSED;
    clearInterval(this.#heart);
    try {
      this.onclose?.(code, reason);
    } catch (error) {
      this.#onerror(error, this);
    }
  }

  #hangUp() {
    this.#tcp.end();
    this.#cutLater();
  }

  #cutLater() {
    this.#cut ??= setTimeout(() => this.#tcp.destroy(), CLOSE_MS);
  }
}

/** The value that proves to a browser that this really is a WebSocket server. */
export const acceptKey = (key) => createHash('sha1').update(key + GUID).digest('base64');

/**
 * Browsers say which page is asking. Only pages that came from this very server may talk to the game, so that a
 * random website open on the same Wi-Fi cannot. Anything that is not a browser sends no Origin, and is let in.
 */
export function sameOrigin(origin, host) {
  if (origin === undefined) return true;
  try {
    const page = new URL(origin);
    return /^https?:$/.test(page.protocol) && new URL(`${page.protocol}//${host}`).host === page.host;
  } catch {
    return false;
  }
}

function refuse(tcp, status, extra = '') {
  tcp.on('error', () => {});
  tcp.setTimeout(CLOSE_MS, () => tcp.destroy());
  tcp.end(`HTTP/1.1 ${status}\r\nConnection: close\r\nContent-Length: 0\r\n${extra}\r\n`);
}

/** What is wrong with a request to open a WebSocket: a status line, or null if it is fine. */
function objection(req, path) {
  const { headers } = req;
  if (req.url.split('?')[0] !== path) return ['404 Not Found'];
  if (req.method !== 'GET' || headers.upgrade?.toLowerCase() !== 'websocket') return ['400 Bad Request'];
  if (headers['sec-websocket-version'] !== '13') return ['426 Upgrade Required', 'Sec-WebSocket-Version: 13\r\n'];
  if (!/^[A-Za-z0-9+/]{22}==$/.test(headers['sec-websocket-key'])) return ['400 Bad Request'];
  if (!sameOrigin(headers.origin, headers.host)) return ['403 Forbidden'];
  return null;
}

export function acceptWebSockets(server, options) {
  const { path = '/ws', onsocket, onerror = () => {}, maxTotal = 64, maxPerAddress = 16 } = options;
  const { maxMessage = 65536, pingMs = 2000, silentMs = 12000 } = options;
  const peers = new Map(); // TCP socket -> Peer

  server.on('upgrade', (req, tcp, head) => {
    const wrong = objection(req, path);
    if (wrong) return refuse(tcp, ...wrong);
    if (tcp.destroyed) return;
    const address = plainAddress(tcp.remoteAddress);
    let already = 0;
    for (const p of peers.values()) if (p.address === address) already++;
    if (peers.size >= maxTotal || already >= maxPerAddress) return refuse(tcp, '503 Service Unavailable');

    tcp.on('error', () => tcp.destroy());
    tcp.write(
      'HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n' +
        `Sec-WebSocket-Accept: ${acceptKey(req.headers['sec-websocket-key'])}\r\n\r\n`,
    );
    const peer = new Peer(tcp, head, { address, maxMessage, pingMs, silentMs, onerror });
    peers.set(tcp, peer);
    tcp.on('close', () => peers.delete(tcp));
    try {
      onsocket(peer, req);
    } catch (error) {
      onerror(error, peer);
      peer.close(1011, 'Something went wrong');
    }
  });

  return {
    get size() {
      return peers.size;
    },
    /** Says goodbye to everyone and waits, not for long, until they are gone. */
    async close(code = 1001, reason = '', waitMs = 300) {
      const gone = [...peers.keys()].map((tcp) => new Promise((resolve) => tcp.on('close', resolve)));
      for (const p of peers.values()) p.close(code, reason);
      let timer;
      await Promise.race([Promise.all(gone), new Promise((resolve) => (timer = setTimeout(resolve, waitMs)))]);
      clearTimeout(timer);
      for (const p of peers.values()) p.destroy();
    },
  };
}

/** 192.168.1.20 rather than ::ffff:192.168.1.20, which is how a socket open to both kinds of address puts it. */
export const plainAddress = (address = '') => address.replace(/^::ffff:/i, '');
