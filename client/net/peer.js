// Phones that talk straight to each other, so that one of them can host without any computer. To find each other they
// need somebody whom both can reach: the free signalling server of the PeerJS project (peerjs.com) passes a few notes
// between them. It gets to see the code, random names and network addresses, and nothing of the game or its players.
// Two phones that are connected need neither that server nor the internet any more.
//
// Fetched by lines.js when somebody hosts or joins by code.
import { MAX_PLAYERS } from '../../shared/constants.js';

const SERVER = 'wss://0.peerjs.com/peerjs?key=peerjs';
/** Phones on the same Wi-Fi find each other without these. They tell a phone its public address, a help in odd networks. */
const ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
/** In front of every name we use on the public server, so that we and other people's games stay out of each other's way. */
const PREFIX = 'london-sim-v2-';
const LETTERS = 'BCDFGHJKLMNPQRSTVWXZ'; // without vowels there are no words, and I and O look like 1 and 0
const CODE_LENGTH = 4;

const SLOW = 8000; // ms to wait for the server
const ASLEEP = 45000; // ms to wait for an answer: the host may be busy sending the code to somebody else
const LINK = 10000; // ms two phones that know of each other have to get connected
const LOOK = 500; // ms between two looks at how a line is doing
const AGAIN = 2000; // ms until an offer that nobody has answered is made once more
const QUIET = 2500; // ms without a word: the page at the other end is asleep, or the network is gone
const DEAD = 12000; // ms without a word before a line is given up
const PATIENCE = 180000; // ms for which somebody who was in keeps knocking: the host may be on the phone
const LINES = MAX_PLAYERS + 4; // open at the same time
const FLOOD = 500; // messages between two looks: no phone of ours sends that many
const KEPT = 'london-simulator.host';

/** Beats 60 times a second in a worker, whose clock does not slow down when nobody looks at the page. */
const NIGHT_CLOCK = 'setInterval(() => postMessage(0), 1000 / 60)';

const random = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => LETTERS[b % LETTERS.length]).join('');

/**
 * Our letterbox at the signalling server. Notes are JSON: { type, dst, payload }, with src for whoever gets them. They
 * have to look exactly like those of the PeerJS client, because the server hangs up on anything else.
 * on = { ready(), note(type, from, payload), gone(taken) }: gone comes once, but not after close(); taken = somebody
 * else has this name.
 */
class Post {
  constructor(server, name, key, on) {
    this.on = on;
    this.known = false;
    const url = new URL(server);
    url.searchParams.set('id', name);
    url.searchParams.set('token', key);
    const ws = new WebSocket(url);
    this.ws = ws;
    this.timer = setTimeout(() => this.#end(), SLOW);
    ws.onopen = () => {
      this.beat = setInterval(() => ws.send('{"type":"HEARTBEAT"}'), 5000);
      // The published version of the server says nothing to somebody whom it still knows.
      clearTimeout(this.timer);
      this.timer = setTimeout(() => this.#ready(), 2000);
    };
    ws.onmessage = (e) => this.#read(e.data);
    ws.onclose = () => this.#end();
  }

  #ready() {
    clearTimeout(this.timer);
    if (this.known) return;
    this.known = true;
    this.on.ready();
  }

  #read(text) {
    let msg = null;
    try {
      msg = JSON.parse(text);
    } catch {
      // Not meant for us.
    }
    if (msg?.type === 'OPEN') this.#ready();
    else if (msg?.type === 'ID-TAKEN' || msg?.type === 'ID-TAKEOVER') this.#end(true);
    else if (msg?.src) this.on.note(msg.type, msg.src, msg.payload ?? {});
  }

  send(type, dst, connectionId, payload) {
    if (this.ws.readyState === 1) this.ws.send(JSON.stringify({ type, dst, payload: { ...payload, type: 'data', connectionId } }));
  }

  #end(taken = false) {
    this.close();
    this.on.gone(taken);
  }

  close() {
    const { ws } = this;
    ws.onopen = ws.onmessage = ws.onclose = null;
    clearTimeout(this.timer);
    clearInterval(this.beat);
    ws.close();
  }
}

/**
 * Two phones talking. Text arrives in order and for certain, bytes arrive at once or not at all.
 *   tell(type, payload)   gets a note to the other side as long as the two are not connected
 *   on = { up(), data(text or bytes), quiet(yes or no), down() }: down comes once, but not after close()
 */
class Wire {
  constructor(ice, tell, on, most = Infinity) {
    Object.assign(this, { tell, on, most, open: false, over: false, silent: false, rtt: 0, count: 0, hints: 0, first: '', told: 0, described: null, met: 0 });
    this.woke = this.looked = this.heard = performance.now();
    const pc = new RTCPeerConnection({ iceServers: ice });
    this.pc = pc;
    // Both sides open the same two channels by number, so there is nothing to agree on.
    this.text = pc.createDataChannel('text', { negotiated: true, id: 0 });
    this.fast = pc.createDataChannel('fast', { negotiated: true, id: 1, ordered: false, maxRetransmits: 0 });
    this.fast.binaryType = 'arraybuffer';
    this.text.onopen = () => this.#up();
    this.text.onmessage = ({ data }) => typeof data === 'string' && this.#hear(data);
    this.fast.onmessage = ({ data }) => (typeof data === 'string' ? this.#chat(data) : this.#hear(new Uint8Array(data)));
    this.text.onclose = this.fast.onclose = () => this.#lost();
    pc.ondatachannel = () => this.#lost(); // whoever wants more than that is not one of us
    pc.onconnectionstatechange = () => pc.connectionState === 'failed' && this.#lost();
    this.timer = setInterval(() => this.#look(), LOOK);
  }

  // ---------------------------------------------------------------- getting connected

  /** Tells the other side how to reach us: with an offer, or with an answer to theirs. */
  async introduce(offer = null) {
    const { pc } = this;
    try {
      if (offer) await this.#meet(offer);
      await pc.setLocalDescription(offer ? await pc.createAnswer() : await pc.createOffer());
    } catch {
      return this.#lost();
    }
    if (this.over) return;
    // What is known of our addresses by now is part of the description. The others follow as they turn up.
    pc.onicecandidate = ({ candidate }) => candidate?.candidate && !this.open && !this.over && this.tell('CANDIDATE', { candidate });
    this.first = offer ? 'ANSWER' : 'OFFER';
    this.repeat();
  }

  /** Says once more what we said first, if we have got that far: the other side may have been asleep. */
  repeat() {
    if (!this.first) return;
    this.told = performance.now();
    this.tell(this.first, { sdp: this.pc.localDescription });
  }

  /** The other side has answered. */
  async accept(answer) {
    try {
      await this.#meet(answer);
    } catch {
      this.#lost();
    }
  }

  #meet(them) {
    this.met = performance.now();
    this.described = this.pc.setRemoteDescription(them);
    return this.described;
  }

  /** One more address at which the other side may be found. */
  async hint(candidate) {
    if (++this.hints > 60) return;
    try {
      await this.described;
      await this.pc.addIceCandidate(candidate);
    } catch {
      // Not one that this browser can use.
    }
  }

  #up() {
    if (this.over || this.open) return;
    this.open = true;
    this.heard = performance.now();
    this.on.up();
  }

  // ---------------------------------------------------------------- talking

  /** Bytes are skipped when the line is not up to it. Text that cannot get out means the end of the line. */
  send(data) {
    const channel = typeof data === 'string' ? this.text : this.fast;
    if (channel.readyState !== 'open') return;
    try {
      channel.send(data);
    } catch {
      if (channel === this.text) this.#lost();
    }
  }

  get buffered() {
    return this.text.bufferedAmount + this.fast.bufferedAmount;
  }

  #hear(data) {
    if (this.over) return;
    this.#sign();
    this.on.data(data);
  }

  #sign() {
    this.count++;
    this.heard = performance.now();
    if (!this.silent) return;
    this.silent = false;
    this.on.quiet?.(false);
  }

  // Words on the fast channel are between the two pages themselves: every now and then each asks whether the other is
  // awake, and sees how long the answer takes.
  #ask() {
    this.#whisper(`?${Math.round(performance.now())}`);
  }

  #chat(word) {
    if (this.over || word.length > 16) return;
    this.#sign();
    if (word[0] === '?') return this.#whisper(`!${word.slice(1)}`);
    const trip = performance.now() - Number(word.slice(1));
    if (trip >= 0 && trip < DEAD) this.rtt += (trip - this.rtt) * (this.rtt ? 0.25 : 1);
  }

  #whisper(word) {
    if (this.fast.readyState !== 'open') return;
    try {
      this.fast.send(word);
    } catch {
      // The next one will do.
    }
  }

  // ---------------------------------------------------------------- the end

  #look() {
    const now = performance.now();
    if (now - this.looked > LOOK * 4) this.woke = now; // it was us who slept, so nobody else is to blame
    this.looked = now;
    const awake = now - this.woke > QUIET;
    if (this.count > this.most && awake) return this.#lost(); // but after a nap everything comes at once
    this.count = 0;
    if (!this.open) {
      if (!this.met && now - this.told > AGAIN) this.repeat();
      else if (this.met && now - this.met > LINK * 1.5) this.#lost();
      return;
    }
    const silence = now - this.heard;
    if (silence > QUIET && awake) {
      if (silence > DEAD) return this.#lost();
      if (!this.silent) {
        this.silent = true;
        this.on.quiet?.(true);
      }
    }
    this.#ask();
  }

  #lost() {
    if (this.over) return;
    this.close();
    this.on.down();
  }

  /** Hangs up. Closing the channels first lets what has been said get out; closing the connection would cut it off. */
  close() {
    if (this.over) return;
    this.over = true;
    clearInterval(this.timer);
    this.text.close();
    this.fast.close();
    setTimeout(() => this.pc.close(), 1000);
  }
}

// ------------------------------------------------------------------------------------------------
// The phone that hosts

/** Code and key outlive a reload of the page, so that everybody finds back to a host who did that by accident. */
function recall() {
  try {
    const { code, key } = JSON.parse(sessionStorage.getItem(KEPT));
    if (code.length === CODE_LENGTH && key) return { code, key };
  } catch {
    // There is nothing, or we may not look.
  }
  return { code: random(CODE_LENGTH), key: random(20) };
}

function remember(host) {
  try {
    sessionStorage.setItem(KEPT, JSON.stringify(host));
  } catch {
    // Then a reload means a new code.
  }
}

/** The address that brings friends to our game: this page, the code, and nothing else that may have been in the address. */
function invitation(code) {
  const url = new URL(location.href);
  const door = url.searchParams.get('door');
  url.search = door ? new URLSearchParams({ door }) : '';
  url.hash = code;
  return url.href;
}

/**
 * Lets other phones into a room in this page, by a code of four letters that everybody in the room gets to know through
 * `room.joinInfo`. onState('open' or 'offline') says whether new people can find us; whoever is in stays in either way.
 */
export class Host {
  #room;
  #onState;
  #server;
  #ice;
  #id = recall();
  #state = '';
  #post = null;
  #tries = 0;
  #timer = 0;
  #lines = new Map(); // name of a guest's page -> { id, wire, close() }
  #asked = new Map(); // what has come in just now, by the same names: { id, sdp, hints }
  #night = null; // while nobody looks at this page: stops the clock that runs instead
  #over = false;

  constructor({ room, onState = () => {}, server = SERVER, ice = ICE }) {
    this.#room = room;
    this.#onState = onState;
    this.#server = server;
    this.#ice = ice;
    document.addEventListener('visibilitychange', this.#wake);
    addEventListener('online', this.#wake);
    this.#register();
  }

  /** Shuts the door and tells everybody. */
  close() {
    if (this.#over) return;
    this.#over = true;
    document.removeEventListener('visibilitychange', this.#wake);
    removeEventListener('online', this.#wake);
    clearTimeout(this.#timer);
    this.#post?.close();
    this.#watch();
    for (const line of [...this.#lines.values()]) {
      line.wire.send('{"m":"no","why":"closed"}');
      line.close();
    }
    this.#room.joinInfo = null;
  }

  // ---------------------------------------------------------------- being found

  #register() {
    this.#post = new Post(this.#server, PREFIX + this.#id.code, this.#id.key, {
      ready: () => {
        const { code } = this.#id;
        this.#tries = 0;
        remember(this.#id);
        if (this.#room.joinInfo?.code !== code) this.#room.joinInfo = { kind: 'code', code, url: invitation(code) };
        this.#say('open');
      },
      note: (type, from, payload) => this.#note(type, from, payload),
      gone: (taken) => {
        this.#post = null;
        if (taken) this.#id = { code: random(CODE_LENGTH), key: random(20) };
        else this.#say('offline');
        this.#timer = setTimeout(() => this.#register(), Math.min(1000 * 2 ** this.#tries++, 30000));
      },
    });
  }

  #say(state) {
    if (state === this.#state) return;
    this.#state = state;
    this.#onState(state);
  }

  // After a nap or on another network, the line to the server may be dead and not know it. A new one gets the old name.
  #wake = () => {
    this.#watch();
    if (document.hidden) return;
    clearTimeout(this.#timer);
    this.#post?.close();
    this.#tries = 0;
    this.#register();
  };

  /**
   * A page that nobody looks at draws no frames, and with them the fight would stop for everybody. So we keep the room's
   * time ourselves, as long as the phone lets us: Android does for some minutes, an iPhone or a locked screen does not.
   */
  #watch() {
    const needed = document.hidden && !this.#over;
    if (needed && !this.#night) {
      const url = URL.createObjectURL(new Blob([NIGHT_CLOCK], { type: 'text/javascript' }));
      const worker = new Worker(url);
      worker.onmessage = () => this.#room.playerCount > 1 && this.#room.tick(performance.now());
      this.#night = () => {
        worker.terminate();
        URL.revokeObjectURL(url);
      };
    } else if (!needed) {
      this.#night?.();
      this.#night = null;
    }
  }

  // ---------------------------------------------------------------- letting people in

  // Everything in a note comes from strangers.
  #note(type, from, { connectionId: id, sdp, candidate }) {
    if (type === 'OFFER' && sdp?.type === 'offer') {
      // After a nap there may be a heap of them. Of each page only the last one still counts.
      if (!this.#asked.size) setTimeout(() => this.#answer(), 50);
      this.#asked.set(from, { id, sdp, hints: [] });
    } else if (type === 'CANDIDATE') {
      const asked = this.#asked.get(from);
      const line = this.#lines.get(from);
      if (asked?.id === id) asked.hints.push(candidate);
      else if (line?.id === id) line.wire.hint(candidate);
    }
  }

  #answer() {
    const all = [...this.#asked];
    this.#asked.clear();
    for (const [from, offer] of all) if (!this.#over) this.#admit(from, offer);
  }

  #admit(from, { id, sdp, hints }) {
    const old = this.#lines.get(from);
    if (old?.id === id) return old.wire.repeat(); // they have not got our answer
    old?.close(); // the same page again: its old line is of no use any more
    if (this.#lines.size >= LINES) return;
    const room = this.#room;
    let client = null;
    let doorman = 0;
    const wire = new Wire(this.#ice, (type, payload) => this.#post?.send(type, from, id, payload), {
      up() {
        client = room.connect({ send: (data) => wire.send(data), buffered: () => wire.buffered, rtt: () => wire.rtt, close });
        // There are not many lines, so they are only for people who play.
        doorman = setInterval(() => client.player || close(), SLOW);
      },
      data: (data) => client && room.receive(client, data),
      down: () => close(),
    }, FLOOD);
    const line = { id, wire, close };
    const lines = this.#lines;
    function close() {
      clearInterval(doorman);
      wire.close();
      if (lines.get(from) === line) lines.delete(from);
      const gone = client;
      client = null;
      if (gone) room.disconnect(gone);
    }
    lines.set(from, line);
    wire.introduce(sdp);
    for (const hint of hints) wire.hint(hint);
  }
}

// ------------------------------------------------------------------------------------------------
// The phones that join

/**
 * To the phone of whoever gave us this code: a way to reach a room, like those in lines.js. If the first attempt fails, the
 * line says no { why } as a room would: 'code' (no such game), 'offline' (no internet), 'away' (the host's page does not
 * answer) or 'apart' (this network keeps phones from each other). As long as there is no word from the host it says
 * away { away: true }, and the same with false as soon as they are back.
 */
export const peerLine = (code, { server = SERVER, ice = ICE } = {}) => {
  const host = PREFIX + code.trim().toUpperCase();
  const me = PREFIX + random(20); // the same every time, so that the host knows us again
  const key = random(20);
  let known = false; // have we been in before?

  return ({ up, data, down }) => {
    const began = performance.now();
    let post = null;
    let wire = null;
    let id = '';
    let step = ''; // what is wrong if nothing more happens from here
    let timer = 0;
    let nudge = 0;
    let away = false;
    let links = 0;

    const say = (msg) => data(JSON.stringify(msg));
    const setAway = (on) => {
      clearTimeout(nudge);
      if (on === away) return;
      away = on;
      say({ m: 'away', away });
    };
    const wait = (ms, why) => {
      step = why;
      clearTimeout(timer);
      timer = setTimeout(() => fail(why), ms);
    };
    const rest = () => {
      clearTimeout(timer);
      clearTimeout(nudge);
      wire?.close();
      wire = null;
    };
    const end = () => {
      rest();
      post?.close();
      post = null;
    };

    const fail = (why) => {
      const spent = performance.now() - began;
      // Whoever was in keeps knocking: a host who has put the phone down for a moment will be back. And the names by which
      // phones find each other on a Wi-Fi get lost now and then, so linking up may be tried twice.
      if (known ? spent < PATIENCE : why === 'apart' && links < 2) {
        rest();
        timer = setTimeout(knock, known ? 2000 + spent / 20 : 0);
        return;
      }
      end();
      if (known) down();
      else say({ m: 'no', why });
    };

    const knock = () => {
      if (post?.known) return offer();
      post?.close();
      wait(SLOW, 'offline');
      post = new Post(server, me, key, {
        ready: offer,
        note,
        gone() {
          post = null;
          if (step !== 'apart') fail('offline');
        },
      });
    };
    const offer = () => {
      wait(ASLEEP, 'away');
      nudge = setTimeout(setAway, QUIET, true);
      id = `dc_${random(12)}`;
      const mine = (wire = new Wire(ice, (type, payload) => post?.send(type, host, mine.id, type === 'OFFER' ? { ...payload, label: mine.id, reliable: true, serialization: 'raw' } : payload), {
        up() {
          clearTimeout(timer);
          post?.close();
          post = null;
          known = true;
          setAway(false);
          up();
        },
        data,
        quiet: setAway,
        down() {
          if (!mine.open) return fail('apart');
          end();
          down();
        },
      }));
      mine.id = id;
      mine.introduce();
    };
    const note = (type, from, { connectionId, sdp, candidate }) => {
      if (from !== host || !wire || wire.open) return;
      if (type === 'EXPIRE' || type === 'LEAVE') {
        if (step === 'away') fail('code');
      } else if (connectionId !== id) return;
      else if (type === 'ANSWER') {
        if (step === 'apart') return; // the same once more
        links++;
        clearTimeout(nudge);
        wait(LINK, 'apart');
        wire.accept(sdp);
      } else if (type === 'CANDIDATE') wire.hint(candidate);
    };

    knock();
    return {
      // Old inputs are worth nothing: rather skip some than let them queue up.
      send: (msg) => wire && (typeof msg === 'string' || wire.buffered < 2000) && wire.send(msg),
      close: end,
    };
  };
};
