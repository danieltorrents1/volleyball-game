// One game that people join: who is here, what the host has chosen, and the match itself. It runs inside a server,
// inside the browser of the phone that hosts, or all alone for practice, and does not know which of them it is.
//
// Players and host talk in two ways. Bytes: inputs in, snapshots out (see protocol.js). Text: JSON objects with the
// kind of message in `m`.
//   to the host   hello { protocol, look, token, life }, look { ... }, settings { ... }, bot { level }, unbot { id },
//                 kick { id }, team { id, team }, start, stop, bye; for One Life also pick { c }, wear { kit, weapon },
//                 train { what: a key of BODY } and care { thing: its number }; in the streets do { a, ... }, see streets.js
//   to a player   welcome { id }, room { ... }, join { join }, ev { n: tick, e: [events] }, no { why }; in the streets also
//                 mine, tell, town and talk, see streets.js, and saved { save }: what they own as they go home
import { BOT_LEVELS, COLORS, DT, HATS, MAX_PLAYERS, MODES, PHASE, PROTOCOL, SKINS } from './constants.js';
import { CAST, personOf } from './cast.js';
import { KITS, NO_KIT, fitKit } from './gear.js';
import { train } from './grind.js';
import { botLife, choose, fitLife, newLife, polish, streetOf, wear } from './life.js';
import { HOME, MAPS } from './maps.js';
import { RANKS } from './progress.js';
import { Match, firstMap } from './match.js';
import { newWalls } from './jobs.js';
import { address, newer, packSnapshot, readInput } from './protocol.js';
import { Streets, TOWN } from './streets.js';
import { fitStreet, kitOf } from './trade.js';
import { ARMOURY } from './weapons.js';
import { fitTown } from './word.js';

const STEP = DT * 1000;
const MAX_STEPS = 6; // after a hiccup, catch up on no more than this
const QUIET = 500; // ms without a word before a fighter stops doing what they were last told
const GRACE = 20000; // ms in which somebody who dropped out can come back to their place
const HANDOVER = 4000; // ms until somebody else becomes the host
const FULL_RATE = 4; // up to this many people get 60 snapshots a second; more get 30
const CLOGGED = 16384; // bytes still waiting: this line is too slow for yet another snapshot
const TALK = { burst: 40, perSecond: 12, length: 2000 };
const NAME_LENGTH = 14;

export class Room {
  /**
   * log: gets a line of text when somebody comes or goes. clock: the time in ms, running steadily.
   * street: for somebody who plays One Life alone: the bots are those who wait on the street that night (see life.js).
   * keep: { load(), save(town) }: what the town of the open streets remembers from one time to the next. null = nothing.
   */
  constructor({ log = () => {}, clock = () => performance.now(), street = false, keep = null } = {}) {
    this.log = log;
    this.street = street;
    this.keep = keep;
    this.kept = 0; // how often the town had something new to remember
    this.clock = clock;
    this.clients = new Set();
    this.players = []; // people and bots, in the order in which they came
    this.hostId = -1;
    this.settings = { mode: 'last', target: MODES.last.target, map: 'rotate', arms: 'all', kit: 'none' };
    this.match = null;
    this.drill = null; // learning to fight, see drill.js
    this.tickNo = 0;
    this.serial = 0; // counts rounds across all matches, so that old snapshots can be told from new ones
    this.played = 0;
    this.lastId = 0;
    this.banned = new Set();
    this.join = null;
    this.now = null;
    this.owed = 0; // ms of play still to be worked out
    this.checked = 0;
    this.dirty = false;
  }

  /** People, not bots. */
  get playerCount() {
    return this.players.filter((p) => p.client).length;
  }

  get joinInfo() {
    return this.join;
  }

  set joinInfo(join) {
    this.join = join;
    for (const c of this.clients) if (c.player) say(c, { m: 'join', join });
  }

  // ---------------------------------------------------------------- coming and going

  /** Are these the open streets? There nobody waits for a round, people come and go, and whoever lives there comes by themselves. */
  get open() {
    return this.match !== null && this.match.mode === 'streets';
  }

  /** Somebody has opened a line: { send(text or bytes), buffered(), rtt(), close(code, reason) }. */
  connect(link) {
    const client = { link, player: null, words: TALK.burst, spoke: this.clock() };
    this.clients.add(client);
    return client;
  }

  disconnect(client) {
    this.clients.delete(client);
    const p = client.player;
    if (!p) return;
    client.player = null;
    p.client = null;
    p.gone = this.clock();
    if (this.open) this.match.goes(p.id);
    this.dirty = true;
    this.log(`${p.name} has dropped out`);
  }

  // life, street: what they own in One Life and in the streets, from the last time.
  #hello(client, { protocol, token, look, life, street }) {
    if (client.player) return;
    if (protocol !== PROTOCOL) return refuse(client, 'old');
    token = typeof token === 'string' ? token.slice(0, 64) : '';
    if (token && this.banned.has(token)) return refuse(client, 'kicked');
    let p = token ? this.players.find((o) => o.token === token) : null;
    if (p?.client) {
      // The same player on a new line: the old one is dead or about to be.
      const old = p.client;
      old.player = null;
      refuse(old, 'moved');
    }
    if (!p) {
      if (this.players.length >= MAX_PLAYERS) this.#remove(this.players.findLast((o) => o.bot !== null));
      if (this.players.length >= MAX_PLAYERS) return refuse(client, 'full');
      p = this.#enrol({ token, bot: null, life: fitLife(life), street: fitStreet(street) });
      this.log(`${this.#cleanName(look?.name, p)} has joined`);
    }
    Object.assign(p, { client, gone: 0, packet: null, heard: 0, pressed: 0, gesture: 0, queue: [] });
    client.player = p;
    this.#dress(p, look);
    if (this.open) {
      // Now that it is known what they look like. Their body may still be about, if they were in the middle of something.
      if (this.match.seat(p.id) === null) this.match.join(this.#seatOf(p));
      else this.match.comes(p.id);
    }
    if (!this.players.some((o) => o.id === this.hostId)) this.hostId = p.id;
    say(client, { m: 'welcome', id: p.id });
    if (this.join) say(client, { m: 'join', join: this.join });
    this.dirty = true;
  }

  #enrol({ token, bot, life = newLife(), street = null }) {
    do this.lastId = (this.lastId % 199) + 1; // from 200 on they are those who live in the streets
    while (this.players.some((p) => p.id === this.lastId));
    const id = this.lastId;
    const north = this.players.filter((p) => p.team === 0).length;
    const p = {
      id, token, bot, name: '', color: this.#freeColor(0), hat: (id * 7) % HATS.length, skin: (id * 5) % SKINS.length, kit: NO_KIT, rank: 0, team: north * 2 > this.players.length ? 1 : 0,
      client: null, gone: 0, ping: 0, packet: null, heard: 0, pressed: 0, gesture: 0, queue: [],
      life, // what they own in One Life: a match changes it when a night is over
      street, // and in the streets, which change it all the time. null for a bot
      face: bot === null ? faceOf(token) : 0,
    };
    this.players.push(p);
    if (!this.open) this.match?.join(this.#seatOf(p));
    this.dirty = true;
    return p;
  }

  /** What a match, or the streets, need to know of somebody. */
  #seatOf(p) {
    if (this.settings.mode === 'streets') return { id: p.id, save: p.street, face: p.face, who: p };
    return { id: p.id, team: this.#teamOf(p), bot: p.bot, kit: p.kit, life: p.life, face: p.face };
  }

  #remove(p) {
    if (!p) return;
    this.players = this.players.filter((o) => o !== p);
    this.match?.leave(p.id);
    if (this.open) {
      if (p.client) say(p.client, { m: 'saved', save: p.street });
      this.#remember();
    }
    if (p.client) {
      p.client.player = null;
      p.client = null;
    }
    this.dirty = true;
    if (!this.players.some((o) => o.bot === null)) {
      // The last one has gone home: lights out.
      this.players = [];
      this.match = null;
      this.hostId = -1;
    } else if (p.id === this.hostId) this.#newHost();
  }

  #newHost() {
    const next = this.players.find((p) => p.client);
    if (next) this.hostId = next.id;
    this.dirty = true;
  }

  /** name: one of the cast, or whoever has not been round for a while. */
  #addBot(level, life = botLife(level), name = '') {
    if (this.players.length >= MAX_PLAYERS || this.open) return;
    const p = this.#enrol({ token: '', bot: level, life });
    const taken = new Set(this.players.map((o) => o.name));
    const from = Math.floor(this.clock() / 1000) + p.id * 5; // not the same faces every evening
    const who = personOf(name) || CAST.map((_, i) => CAST[(from + i) % CAST.length]).find((o) => !taken.has(o.name));
    p.name = this.#cleanName(who.name, p);
    p.hat = who.hat;
    p.skin = who.skin;
  }

  // ---------------------------------------------------------------- names, colours, teams

  #dress(p, look) {
    if (!look || typeof look !== 'object') look = {};
    if (look.name !== undefined || !p.name) p.name = this.#cleanName(look.name, p);
    if (isIndex(look.color, COLORS)) p.color = this.#freeColor(look.color, p);
    if (isIndex(look.hat, HATS)) p.hat = look.hat;
    if (isIndex(look.skin, SKINS)) p.skin = look.skin;
    if (isIndex(look.rank, RANKS)) p.rank = look.rank; // their own word for it, and worth nothing in a fight
    if (Array.isArray(look.kit)) {
      p.kit = fitKit(look.kit, Infinity);
      const seat = this.match?.seat(p.id);
      if (seat) seat.kit = p.kit; // from their next life on
    }
    this.dirty = true;
  }

  #cleanName(name, p) {
    const cut = (s, n) => [...s].slice(0, n).join('').trim();
    const plain = cut(String(name ?? '').replace(/[\p{C}\p{Z}\s]+/gu, ' ').trim(), NAME_LENGTH) || 'Londoner';
    const taken = new Set(this.players.filter((o) => o !== p).map((o) => o.name.toLowerCase()));
    let best = plain;
    for (let n = 2; taken.has(best.toLowerCase()); n++) best = `${cut(plain, NAME_LENGTH - 2)} ${n}`;
    return best;
  }

  /** The colour asked for, or the next one that nobody else has. */
  #freeColor(want, p = null) {
    const taken = new Set(this.players.filter((o) => o !== p).map((o) => o.color));
    for (let i = 0; i < COLORS.length; i++) if (!taken.has((want + i) % COLORS.length)) return (want + i) % COLORS.length;
    return want;
  }

  #teamOf(p) {
    return this.settings.mode === 'teams' ? p.team : -1;
  }

  // ---------------------------------------------------------------- messages

  receive(client, data) {
    if (typeof data !== 'string') return this.#input(client, data);
    if (data.length > TALK.length) return;
    // So many words a second, and no more.
    const now = this.clock();
    client.words = Math.min(TALK.burst, client.words + ((now - client.spoke) / 1000) * TALK.perSecond);
    client.spoke = now;
    if (client.words < 1) return;
    client.words--;
    let msg;
    try {
      msg = JSON.parse(data);
    } catch {
      return;
    }
    if (!msg || typeof msg !== 'object') return;
    if (msg.m === 'hello') return this.#hello(client, msg);
    const p = client.player;
    if (!p) return;
    if (msg.m === 'do') {
      if (this.open) this.match.ask(p.id, msg);
    } else if (msg.m === 'look') this.#dress(p, msg);
    else if (msg.m === 'bye') {
      this.log(`${p.name} has left`);
      this.#remove(p);
    } else if (msg.m === 'team') this.#changeTeam(p, msg);
    else if (msg.m === 'pick' || msg.m === 'wear' || msg.m === 'train' || msg.m === 'care') this.#wardrobe(p, msg);
    else if (p.id === this.hostId) this.#hostSays(msg);
  }

  #hostSays(msg) {
    const other = this.players.find((p) => p.id === msg.id);
    if (msg.m === 'settings') this.#set(msg);
    else if (msg.m === 'bot') {
      if (isIndex(msg.level, BOT_LEVELS)) this.#addBot(msg.level);
    } else if (msg.m === 'unbot') {
      if (other && other.bot !== null) this.#remove(other);
    } else if (msg.m === 'kick') {
      if (!other || other.bot !== null || other.id === this.hostId) return;
      if (other.token) this.banned.add(other.token);
      const { client } = other;
      this.#remove(other);
      if (client) refuse(client, 'kicked');
    } else if (msg.m === 'start') this.#start();
    else if (msg.m === 'stop') {
      if (this.settings.mode === 'life' && this.playing) return; // nobody gets out of a night for nothing by calling it off
      if (this.open) {
        // Everybody goes home, and whoever is in a fight pays for it.
        for (const o of this.players) {
          this.match.leave(o.id);
          if (o.client) say(o.client, { m: 'saved', save: o.street });
        }
        this.#remember();
      }
      this.match = null;
      this.drill = null;
      this.dirty = true;
    }
  }

  /** Nothing can be changed under a running match. */
  get playing() {
    return this.match !== null && this.match.phase !== PHASE.MATCH_OVER;
  }

  #set({ mode, target, map, arms, kit }) {
    if (this.playing) return;
    const s = this.settings;
    if (Object.hasOwn(MODES, mode ?? '') && mode !== s.mode) {
      s.mode = mode;
      s.target = MODES[mode].target;
    }
    if (MODES[s.mode].targets.includes(target)) s.target = target;
    if (map === 'rotate' || Object.hasOwn(MAPS, map ?? '')) s.map = map;
    if (Object.hasOwn(ARMOURY, arms ?? '')) s.arms = arms;
    if (KITS.some((k) => k.key === kit)) s.kit = kit;
    this.dirty = true;
  }

  // Between two nights: take one of the three things on offer, put on something else of what you own, or spend Graft on
  // the body or on a thing. The rules themselves say what is allowed; the answer is always the life as it is now.
  #wardrobe(p, { m, c, kit, weapon, what, thing }) {
    if (this.playing) return;
    if (m === 'pick') choose(p.life, c);
    else if (m === 'train') train(p.life, what);
    else if (m === 'care') polish(p.life, thing);
    else wear(p.life, kit, weapon);
    this.dirty = true;
  }

  #changeTeam(p, { id, team }) {
    const who = this.players.find((o) => o.id === (id ?? p.id));
    if (this.playing || !who || (who !== p && p.id !== this.hostId) || (team !== 0 && team !== 1)) return;
    who.team = team;
    this.dirty = true;
  }

  #start() {
    if (this.playing) return;
    for (const p of [...this.players]) if (p.bot === null && !p.client) this.#remove(p);
    this.match = null;
    this.drill = null;
    const { mode } = this.settings;
    if (mode === 'streets') return this.#openTown();
    const life = mode === 'life';
    let { map } = this.settings;
    if (life && this.street) map = this.#goOut();
    // A bot starts every night with what it always has.
    else if (life) for (const p of this.players) if (p.bot !== null) p.life = botLife(p.bot);
    if (this.players.length < 2) this.#addBot(1);
    const { players } = this;
    // A river needs two banks.
    if (this.settings.mode === 'teams' && players.every((p) => p.team === players[0].team)) players.forEach((p, i) => (p.team = i % 2));
    this.match = new Match({ ...this.settings, map, first: this.played, seats: players.map((p) => this.#seatOf(p)) });
    this.played++;
    this.dirty = true;
  }

  /** The open streets: only people have a seat in this room. Who lives there comes and goes as the streets see fit. */
  #openTown() {
    for (const p of [...this.players]) if (p.bot !== null) this.#remove(p);
    this.match = new Streets({ town: fitTown(this.keep === null ? null : this.keep.load(), newWalls()), seats: this.players.map((p) => this.#seatOf(p)) });
    this.kept = 0;
    this.serial++;
    this.dirty = true;
  }

  /** What the town has to remember goes to whoever keeps it. */
  #remember() {
    if (this.match.kept === this.kept) return;
    this.kept = this.match.kept;
    if (this.keep !== null) this.keep.save(this.match.town);
  }

  /** What the streets have to say: to one person, or to everybody. */
  #deliver() {
    for (const { to, msg } of this.match.post.splice(0)) {
      if (to < 0) this.#broadcast(JSON.stringify(msg));
      else {
        const p = this.players.find((o) => o.id === to);
        if (p?.client) say(p.client, msg);
      }
    }
    this.#remember();
  }

  // Out onto the street: whoever waits there tonight depends on how many nights have been won. Returns where that is.
  #goOut() {
    const me = this.players.find((p) => p.bot === null);
    const night = streetOf(me ? me.life.wins : 0);
    for (const p of [...this.players]) if (p.bot !== null) this.#remove(p);
    for (const { name, level, life } of night.who) this.#addBot(level, life, name);
    return night.map;
  }

  // ---------------------------------------------------------------- inputs

  #input(client, bytes) {
    const p = client.player;
    if (!p || !this.match) return;
    const i = readInput(bytes);
    // One that was overtaken on the way has nothing to add: the newer one repeats all that matters.
    if (!i || (p.packet && ((i.time - p.packet.time) & 0xffff) > 0x8000)) return;
    p.packet = i;
    p.heard = this.clock();
    p.pressed |= i.buttons; // a tap can be shorter than a step
    for (const g of i.gestures) {
      if (!newer(g.n, p.gesture)) continue;
      p.gesture = g.n;
      if (p.queue.length < 6) p.queue.push(g);
    }
  }

  #steer(p, input) {
    const i = p.packet;
    if (!i || this.clock() - p.heard > QUIET) Object.assign(input, { mx: 0, mz: 0, buttons: 0, guard: null });
    else {
      const l = Math.max(1, Math.hypot(i.mx, i.mz));
      Object.assign(input, { mx: i.mx / l, mz: i.mz / l, buttons: i.buttons | p.pressed, target: i.target, yaw: i.yaw, ax: i.ax, ay: i.ay, guard: i.guard });
    }
    p.pressed = 0;
    input.gestures.push(...p.queue.splice(0));
  }

  // ---------------------------------------------------------------- time

  /** Plays on up to the time `now` (ms, any steady clock). To be called about 60 times a second. */
  tick(now) {
    const passed = this.now === null ? STEP : Math.max(0, now - this.now);
    this.now = now;
    if (now - this.checked > 1000) {
      this.checked = now;
      this.#lookAround();
    }
    if (!this.match || !this.playerCount) this.owed = 0; // the fight waits until somebody is watching
    else {
      this.owed = Math.min(this.owed + passed, MAX_STEPS * STEP);
      // Rounding to the nearest step rather than down hides small wobbles of the caller's timer.
      while (this.owed > STEP / 2 && this.match) {
        this.owed -= STEP;
        this.#step();
      }
    }
    if (this.dirty) this.#tell();
  }

  // Once a second: who has gone for good, and who is slow?
  #lookAround() {
    const now = this.clock();
    for (const p of [...this.players]) {
      if (p.bot !== null) continue;
      if (!p.client) {
        if (now - p.gone > GRACE) this.#remove(p);
        else if (p.id === this.hostId && now - p.gone > HANDOVER) this.#newHost();
        continue;
      }
      const ping = Math.round(p.client.link.rtt() ?? 0);
      if (Math.abs(ping - p.ping) > 5 + p.ping * 0.3) {
        p.ping = ping;
        this.dirty = true;
      }
    }
  }

  #step() {
    const { match } = this;
    for (const p of this.players) {
      const seat = p.bot === null ? match.seat(p.id) : null; // in the streets nobody has one any more once their line has been dead for long
      if (seat) this.#steer(p, seat.input);
    }
    const { sim, version } = match;
    match.step();
    this.drill?.step();
    this.tickNo++;
    if (match.sim !== sim) this.serial++;
    if (match.version !== version) this.dirty = true;
    if (this.dirty) this.#tell(); // before anything that refers to it
    if (this.open) this.#deliver();
    if (match.events.length) this.#happened();
    if (this.playerCount <= FULL_RATE || this.tickNo % 2 === 0) this.#show();
  }

  /** Tells everybody what has happened; in the streets only what was near them. */
  #happened() {
    const { events } = this.match;
    if (!this.open) return this.#broadcast(JSON.stringify({ m: 'ev', n: this.tickNo, e: events.map(tidy) }));
    for (const p of this.players) {
      const at = this.#placeOf(p);
      if (!p.client || at === null) continue;
      const near = events.filter((e) => !e.p || Math.hypot(e.p[0] - at[0], e.p[2] - at[1]) < TOWN.sight);
      if (near.length > 0) say(p.client, { m: 'ev', n: this.tickNo, e: near.map(tidy) });
    }
  }

  /** Where somebody is in the open streets: [x, z, y], or null. */
  #placeOf(p) {
    const f = this.match.seat(p.id)?.body;
    return f ? [f.pelvis.x, f.pelvis.z, f.pelvis.y] : null;
  }

  #show() {
    const { match, open } = this;
    const now = this.clock();
    const what = { tick: this.tickNo, round: this.serial & 255, phase: match.phase, clock: match.clock, birds: match.birds };
    const whole = open ? null : packSnapshot(match.sim, what);
    for (const p of this.players) {
      if (!p.client || p.client.link.buffered() > CLOGGED) continue;
      const body = match.seat(p.id)?.body;
      // The town is big: there everybody is only sent what is near them.
      const snapshot = whole ?? packSnapshot(match.sim, { ...what, around: this.#placeOf(p) || [0, 0], reach: TOWN.sight });
      p.client.link.send(address(snapshot, { gesture: p.gesture, time: p.packet ? p.packet.time : 0, held: now - p.heard, body: body ? body.id : -1 }));
    }
  }

  // ---------------------------------------------------------------- the notice board

  #tell() {
    this.dirty = false;
    const { match, settings } = this;
    const phase = match ? match.phase : PHASE.LOBBY;
    const over = phase === PHASE.MATCH_OVER;
    const life = settings.mode === 'life';
    const first = firstMap(settings.map, this.played);
    this.#broadcast(JSON.stringify({
      m: 'room',
      phase,
      hostId: this.hostId,
      settings,
      players: this.open ? match.seats.map((s) => this.#aboutTown(s)) : this.players.map((p) => {
        const seat = match?.seat(p.id);
        return {
          id: p.id, name: p.name, color: p.color, hat: p.hat, skin: p.skin, kit: life ? p.life.kit : p.kit, life: life ? p.life : null, rank: p.rank, team: this.#teamOf(p), bot: p.bot, ping: p.ping, connected: p.bot !== null || p.client !== null,
          score: seat ? seat.score : 0, kills: seat ? seat.stats.kills : 0, deaths: seat ? seat.stats.deaths : 0, alive: !!seat?.body?.alive,
        };
      }),
      serial: this.serial & 255,
      round: match ? match.round : 0,
      map: match ? match.map : HOME,
      next: match && !over ? match.next : first,
      arms: match ? match.sim.arms : settings.arms,
      fedsStart: match && match.sim.fedsStart < 1e6 ? match.sim.fedsStart : null,
      winner: match ? match.winner : null,
      news: match ? match.news : null,
      stats: over ? Object.fromEntries(match.seats.map((s) => [s.id, tidy(s.stats)])) : null,
      awards: over ? match.awards : null,
    }));
  }

  /** Somebody in the streets, for the notice board: people and those who live there alike. */
  #aboutTown(seat) {
    const { who, stats } = seat;
    const p = this.players.find((o) => o.id === seat.id);
    return {
      id: seat.id, name: who.name, color: this.match.colorOf(seat.id) ?? who.color, hat: who.hat, skin: who.skin, kit: seat.gear === null ? kitOf(seat.save) : seat.gear.kit, life: null,
      rank: p ? p.rank : 0, team: seat.team, bot: seat.bot === null ? null : seat.level, ping: p ? p.ping : 0, connected: !p || !!p.client,
      score: seat.score, kills: stats.kills, deaths: stats.deaths, alive: !!seat.body?.alive,
    };
  }

  #broadcast(text) {
    for (const c of this.clients) if (c.player) c.link.send(text);
  }
}

const isIndex = (i, list) => Number.isInteger(i) && i >= 0 && i < list.length;

/**
 * A number that is always the same for the same person, so that a life can remember whom it has fought lately (see `again`
 * in grind.js). Everybody gets to see it, but nobody can work out the token from it. Never 0: that is a bot.
 */
const faceOf = (token) => 1 + [...token].reduce((n, c) => (n * 31 + c.codePointAt(0)) % 999983, 7);

const say = (client, msg) => client.link.send(JSON.stringify(msg));

function refuse(client, why) {
  say(client, { m: 'no', why });
  client.link.close(4000, why);
}

/** A copy with numbers cut to three decimals: nobody can see a tenth of a millimetre. */
function tidy(v) {
  if (typeof v === 'number') return Math.round(v * 1000) / 1000;
  if (Array.isArray(v) || ArrayBuffer.isView(v)) return Array.from(v, tidy);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, tidy(x)]));
  return v;
}
