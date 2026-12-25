// Word on the street, in numbers nobody ever sees: fights, trainers, street names, the fox and the statue, and those who try to cheat.
import test from 'node:test';
import assert from 'node:assert/strict';
import { again } from '../shared/grind.js';
import { newWalls } from '../shared/jobs.js';
import { newStreet } from '../shared/trade.js';
import {
  FOX, MARK, NAMES, WORD, chanceOf, claim, dirtied, earnsStatue, fitTown, foxGoesTo, hear, keeps, nameOf, newRecords, newTown, stakes, walkOf, won,
} from '../shared/word.js';

const person = (word, fair = 50) => ({ word, fair, bot: false });
const bot = (level) => ({ word: WORD.bots[level], fair: 99, bot: true });
/** A fair fight between two saves, as streets.js does it: a wins. */
function fight(a, b, faceA = 1, faceB = 2) {
  const share = again(a.life, faceB);
  const { up, down } = stakes(person(a.word, a.fair), person(b.word, b.fair), share);
  for (const [s, face, n] of [[a, faceB, up], [b, faceA, -down]]) {
    s.life.met.push(face);
    if (s.life.met.length > 12) s.life.met.shift();
    if (share === 1) s.fair++;
    hear(s, n);
  }
  return up;
}

test('beating somebody with a name brings much, somebody without one little, and losing costs as much', () => {
  assert.equal(chanceOf(1200, 1200), 0.5);
  const even = stakes(person(1200), person(1200), 1);
  assert.deepEqual(even, { up: 16, down: 16 });
  assert.ok(stakes(person(1200), person(1500), 1).up > 25 && stakes(person(1500), person(1200), 1).up < 6);
  assert.equal(stakes(person(900), person(900, WORD.fights - 1), 1).up, 0, 'a face nobody has heard of');
  assert.equal(stakes(person(900), person(900, WORD.fights - 1), 1).down, 0, 'and it has nothing to lose yet');
  assert.deepEqual(stakes(bot(2), person(1200), 1), { up: 0, down: 16 });
  assert.equal(stakes(person(1200), bot(2), 1).down, 0, 'those who live here are what they are');
  const save = newStreet();
  hear(save, -5000);
  assert.equal(save.word, WORD.floor);
  hear(save, 1e6);
  assert.equal(save.word, WORD.top);
});

test('bots carry somebody only so far: beyond that they bring nothing that counts', () => {
  WORD.bots.forEach((_, level) => {
    const save = newStreet();
    save.fair = 50;
    let n = 0;
    for (; n < 3000; n++) {
      const { up } = stakes(person(save.word), bot(level), 1);
      if (up === 0) break;
      hear(save, up);
    }
    assert.ok(n < 100, `level ${level}: ${n} wins`);
    assert.equal(walkOf(save.word), level + 1, `level ${level}: ${save.word}`);
  });
});

test('a friend who lets themselves be beaten brings little, less every time, and nobody else has to pay for it', () => {
  const [a, b] = [newStreet(), newStreet()];
  a.fair = 9;
  b.fair = 9;
  const before = a.word + b.word;
  const ups = Array.from({ length: 60 }, () => fight(a, b));
  assert.ok(ups[1] < ups[0] && ups[8] < ups[0] / 3 && ups.slice(10).every((n) => n === 0), ups.join());
  assert.ok(a.word - WORD.start < 100, `${a.word} after sixty of them`);
  assert.equal(a.word + b.word, before, 'what the one gets the other one loses');
  // Taking turns: at the end both of them are where they were.
  const [c, d] = [newStreet(), newStreet()];
  c.fair = 9;
  d.fair = 9;
  for (let i = 0; i < 100; i++) i % 2 ? fight(c, d) : fight(d, c, 2, 1);
  assert.ok(Math.abs(c.word - WORD.start) < 40 && Math.abs(d.word - WORD.start) < 40, `${c.word} and ${d.word}`);
});

test('a new face for every defeat brings nothing at all', () => {
  const a = newStreet();
  a.fair = 9;
  for (let i = 0; i < 50; i++) assert.equal(fight(a, newStreet(), 1, 100 + i), 0);
  assert.equal(a.word, WORD.start);
});

test('among equals words spread out as skill does, and the best is seen from afar', () => {
  // Twelve people of different strength, everybody against everybody, the better one wins as often as chanceOf says.
  const all = Array.from({ length: 12 }, (_, i) => ({ save: newStreet(), real: 800 + i * 70, due: 0 }));
  for (const o of all) o.save.fair = 9;
  for (let round = 0; round < 60; round++) {
    for (let i = 0; i < all.length; i++) {
      const [a, b] = [all[i], all[(i + 1 + (round % 11)) % 12]];
      a.due += chanceOf(a.real, b.real);
      const wins = a.due >= 0.5;
      if (wins) a.due -= 1;
      if (wins) fight(a.save, b.save, i, (i + 1 + (round % 11)) % 12);
      else fight(b.save, a.save, (i + 1 + (round % 11)) % 12, i);
    }
  }
  const words = all.map((o) => o.save.word);
  assert.ok(words[11] - words[0] > 300, words.join());
  assert.ok(words.slice(8).reduce((n, w) => n + w, 0) > words.slice(0, 4).reduce((n, w) => n + w, 0) + 600, words.join());
  assert.deepEqual([walkOf(900), walkOf(1150), walkOf(1299), walkOf(1300), walkOf(1600), walkOf(3000)], [0, 1, 1, 2, 4, 4]);
});

test('trainers: clean after fair wins, spotless after five in a row, gold after ten and twenty, filthy after one fall', () => {
  const save = newStreet();
  assert.equal(save.clean, 1);
  const after = [];
  for (let i = 1; i <= 20; i++) {
    won(save);
    after.push(save.clean);
  }
  assert.deepEqual([after[0], after[3], after[4], after[8], after[9], after[18], after[19]], [2, 2, 3, 3, 4, 4, 5]);
  dirtied(save);
  assert.deepEqual([save.run, save.clean], [0, 0]);
  won(save);
  assert.equal(save.clean, 1, 'one win does not make them clean again');
});

test('street names: each exists once, goes to whoever beats the record, and never by more than the town has seen', () => {
  const records = newRecords();
  assert.equal(new Set(NAMES.map((n) => n.key)).size, NAMES.length);
  assert.ok(!claim(records, MARK.hands, 'Jay', 5, 3, 1), 'as good as the record is not better');
  assert.ok(claim(records, MARK.hands, 'Jay', 5, 4, 1));
  assert.equal(nameOf(records, 'Jay', 5), MARK.hands);
  assert.equal(nameOf(records, 'Jay', 6), -1, 'somebody else with the same name');
  assert.ok(!claim(records, MARK.hands, 'Jay', 5, 5, 1), 'better still, but no news');
  assert.equal(records[MARK.hands].n, 5);
  assert.ok(claim(records, MARK.gent, 'Kim', 9, 5000, 1), 'whatever a save says, one good deed is one good deed');
  assert.equal(records[MARK.gent].n, NAMES[MARK.gent].first[1] + 1);
});

test('the fox: to the best word of those who are there, to the one who came first if two are alike', () => {
  assert.equal(foxGoesTo([]), -1);
  assert.equal(foxGoesTo([{ id: 3, word: 900 }, { id: 4, word: 1200 }, { id: 5, word: 1200 }]), 4);
  const town = newTown(newWalls());
  for (let i = 1; i <= 40; i++) keeps(town, i, i);
  assert.ok(town.kept.length <= 24 && town.kept.some((o) => o.face === 40));
  assert.equal(keeps(town, 40, 5), 45);
  assert.ok(!earnsStatue(null, FOX.first - 1) && earnsStatue(null, FOX.first));
  assert.ok(!earnsStatue({ secs: 5000 }, 5000) && earnsStatue({ secs: 5000 }, 5001));
});

test('what the town remembers comes back as it was, and out of nonsense comes a new town', () => {
  const town = newTown(newWalls());
  claim(town.records, 0, 'Jay', 77, 6, 9);
  town.walls[1].by = { key: 77001, name: [1, 2], color: 3, face: 77, who: 'Jay', hat: 2, skin: 1 };
  town.statue = { who: 'Jay', face: 77, secs: 4000, color: 1, hat: 2, skin: 3, w: 4, kit: [0, 1, 0, 2], outfit: [1, 2, 3, 4, 5, 6, 7, 8, 9, 0] };
  town.fox = 77;
  keeps(town, 77, 4000);
  town.cage = { any: 'thing' };
  const text = JSON.stringify(town);
  assert.equal(JSON.stringify(fitTown(JSON.parse(text), newWalls())), text);
  const fresh = JSON.stringify(newTown(newWalls()));
  for (const v of [undefined, null, 3, 'x', [], {}, { records: 'x', walls: [null, 5, { key: 'high' }], statue: 5, fox: NaN, kept: [null, 5, {}], cage: 4 }]) {
    assert.equal(JSON.stringify(fitTown(v, newWalls())), fresh);
  }
});
