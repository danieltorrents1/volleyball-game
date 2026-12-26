// A fight as one of the players hears it: every sound that ears.js asks for, how loud, how high and from where. Runs in JavaScript
// and, translated, in Luau (check.mjs): both have to hear exactly the same.
import { Ears } from '../../client/audio/ears.js';
import { Timeline } from '../../client/net/timeline.js';
import { Match } from '../../shared/match.js';
import { address, packSnapshot, readSnapshot } from '../../shared/protocol.js';

/** Plays nothing, but writes down what it is asked for. */
class Ledger {
  constructor() {
    this.told = [];
    this.names = [];
    this.time = 0;
    this.seed = 11;
  }

  #note(what, key, p, more) {
    let n = this.names.indexOf(key);
    if (n < 0) n = this.names.push(key) - 1;
    this.told.push(what, n, key.length);
    if (p) this.told.push(p[0], p[1], p[2]);
    for (const x of more) this.told.push(x);
  }

  play(key, p, gain, rate, reach, pan) {
    this.#note(1, key, p, [gain, rate, reach, pan]);
  }

  hold(key, id, p, gain, rate, reach) {
    this.#note(2, key, p, [gain, rate, reach]);
  }

  dip(level, seconds) {
    this.told.push(3, level, seconds);
  }

  now() {
    return this.time;
  }

  luck() {
    this.seed = (this.seed * 48271) % 2147483647;
    return this.seed / 2147483647;
  }
}

export function heard({ map, arms, kit, level, count, seconds }) {
  const seats = [];
  for (let i = 0; i < count; i++) seats.push({ id: i + 1, team: -1, bot: level, kit: [1 + (i % 3), 1 + ((i + 1) % 3), 1, 1 + (i % 2)] });
  const match = new Match({ mode: 'last', map, arms, kit, seats });
  const [ledger, timeline] = [new Ledger(), new Timeline()];
  const ears = new Ears(ledger);
  const players = seats.map((s) => ({ id: s.id, name: 'Somebody', color: s.id, hat: 0, skin: 0, team: -1, bot: level }));
  timeline.setRoom({ serial: 1, map, arms, fedsStart: 6, settings: { mode: 'last' }, players }, 1);
  ears.enter(map);
  for (let i = 0; i < seconds * 60; i++) {
    const at = (i * 1000) / 60;
    match.step();
    ledger.time = at / 1000;
    if (match.events.length > 0) timeline.tell(i + 1, match.events);
    const snapshot = packSnapshot(match.sim, { tick: i + 1, round: 1, phase: match.phase, clock: match.clock, birds: match.birds });
    const body = match.seat(1)?.body;
    timeline.add(readSnapshot(address(snapshot, { gesture: 0, time: 0, held: 0, body: body ? body.id : -1 })), at);
    const view = timeline.frame(at, 1 / 60);
    for (const e of timeline.news) ears.hear(e, view);
    ears.listen(view, 1 / 60);
  }
  return ledger.told;
}
