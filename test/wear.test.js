// Clothes: what hangs in the shops, who may put it on, whose it was, and that none of it ever comes out of nowhere or gets stuck.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HATS } from '../shared/constants.js';
import { GEAR, NO_KIT } from '../shared/gear.js';
import { PLACES } from '../shared/town.js';
import { START, newStreet } from '../shared/trade.js';
import {
  BASIC, CLOTH, FITS, PIECES, RACKS, RAIL, SLOTS, buyWear, firstOutfit, fitOutfit, fitWardrobe, keepWear, loseWear, outfitFrom, outfitOf, ownWear, packOutfit,
  putOn, rackOf, readOutfit, seen, sellWear, trophy, waysOf, wearId, wearWorth, whyNotBuyWear,
} from '../shared/wear.js';

const [HEAD, TOP, LEGS, FEET, EXTRA] = [0, 1, 2, 3, 4];
const id = wearId;
const dye = (key) => CLOTH.findIndex((c) => c.key === key);
const piece = (key) => PIECES[id(key)];
/** The outfit in words, to read when something is wrong. */
const say = (outfit) => outfit.map((o) => `${PIECES[o.id].key}:${CLOTH[o.color].key}`).join(' ');
const sold = PIECES.filter((p) => p.price > 0 && p.way === p.id);
const faith = PIECES.filter((p) => p.faith);
/** Somebody with so many Ps and these clothes at home. */
const rich = (cash, ...words) => {
  const save = { ...newStreet(), cash };
  for (const w of words) {
    const [key, color] = w.split(':');
    save.wardrobe.push({ id: id(key), color: dye(color), from: '' });
  }
  return save;
};
const dress = (save, words) => { save.outfit = packOutfit(fitOutfit(outfitFrom(words), save.wardrobe)); };
const worn = (save) => say(fitOutfit(save.outfit, save.wardrobe));

// ---------------------------------------------------------------- the table

test('every piece says what it is, what it is made of and how it is worn', () => {
  assert.equal(new Set(PIECES.map((p) => p.key)).size, PIECES.length);
  assert.equal(new Set(PIECES.map((p) => p.name)).size, PIECES.length);
  assert.equal(new Set(CLOTH.map((c) => c.key)).size, CLOTH.length);
  assert.ok(PIECES.length < 256 && CLOTH.length < 256, 'both have to fit into a byte');
  for (const p of PIECES) {
    assert.equal(PIECES[p.id], p, p.key);
    assert.ok(p.slot >= HEAD && p.slot <= EXTRA && p.cut && p.stuff && p.how, p.key);
    assert.ok(p.colors.length > 0 && new Set(p.colors).size === p.colors.length && p.colors.every((c) => c >= 0 && c < CLOTH.length), `${p.key}: colours`);
    assert.ok(p.slot !== HEAD || p.face, `${p.key}: what shows of the face?`);
    assert.equal(RACKS.includes(p.at), p.price > 0, `${p.key}: what has a price hangs in a shop, and what is free does not`);
    assert.ok(p.name.length <= 32 && p.text.length >= 12 && p.text.length <= 90 && p.how.length <= 90, `${p.key}: ${p.text.length} letters, ${p.how.length} letters`);
    assert.match(p.text, /^[A-Z][ -~]*[.?]$/, `${p.key}: one or two plain sentences`);
    for (const t of [p.name, p.text, p.how]) assert.doesNotMatch(t, /[!–—]|\s\s/, p.key);
  }
  for (const place of RACKS) assert.ok(PLACES.some((p) => p.key === place), place);
});

test('the four shops: road of today, the noughties, heads and shoes', () => {
  const [norf, vintage, bally, kicks] = RACKS.map((r) => rackOf(r).map((i) => PIECES[i]));
  assert.equal(norf.length + vintage.length + bally.length + kicks.length, sold.length, 'everything that is sold hangs somewhere, once');
  assert.ok(sold.length >= 45 && sold.length <= 55, `${sold.length} pieces`);
  for (const [name, n] of [['norf', norf.length], ['vintage', vintage.length], ['heads and shoes', bally.length + kicks.length]]) {
    assert.ok(n / sold.length > 0.27 && n / sold.length < 0.4, `${name}: ${n} of ${sold.length}, about a third`);
  }
  assert.ok(norf.every((p) => p.era === 'now') && vintage.every((p) => p.era === 'then'));
  assert.ok(kicks.every((p) => p.slot === FEET) && bally.every((p) => p.slot === HEAD || p.key === 'snood'));
  const hides = bally.filter((p) => ['bally', 'three', 'bonnet'].includes(p.cut));
  assert.ok(hides.length >= 5, 'at least five balaclavas');
  assert.ok(waysOf(id('bally')).length === 2 && piece('ballyRolled').face === 'sides' && piece('bally').face === 'eyes', 'and one can be rolled up into a hat');
  assert.deepEqual(rackOf('doner'), []);
});

test('from 20 to 4,000 Ps, and five things that very few will ever have', () => {
  const prices = sold.map((p) => p.price).sort((a, b) => a - b);
  assert.deepEqual([prices[0], prices.at(-1)], [20, 4000]);
  const dear = sold.filter((p) => p.price > 1000).map((p) => p.key);
  assert.deepEqual(dear.sort(), ['deposit', 'goggle', 'leather', 'sovs', 'stones']);
  // Every shop has something for whoever has just arrived.
  for (const r of RACKS) assert.ok(rackOf(r).some((i) => PIECES[i].price <= START), r);
});

test('what it takes to look like somebody, in minutes of work', () => {
  const [slow, fast] = [40, 60]; // Ps a minute, see docs/STREETS.md
  const cost = (key) => FITS.find((f) => f.key === key).outfit.reduce((sum, o) => sum + PIECES[o.id].price, 0);
  for (const f of FITS) {
    assert.deepEqual(readOutfit(packOutfit(f.outfit)), f.outfit, `${f.key} goes together`);
    if (f.outfit.some((o) => PIECES[o.id].price > 1000)) continue;
    const minutes = cost(f.key) / 50;
    assert.ok(minutes >= 3 && minutes <= 20, `${f.key}: ${minutes} minutes`);
  }
  const all = sold.reduce((sum, p) => sum + p.price, 0);
  assert.ok(all / fast / 60 > 5 && all / slow / 60 < 10, `one of everything: ${Math.round(all / 50 / 60)} hours, and every colour is a new one`);
  for (const p of sold) if (p.price > 1000) assert.ok(p.price / fast > 25, `${p.key}: ${p.price / fast} minutes for the very best`);
});

test('a hood, a hat or half a gown: other ways and other halves point at each other', () => {
  for (const p of PIECES) {
    const of = PIECES[p.way];
    assert.equal(of.way, of.id, `${p.key}: a way of wearing a way`);
    assert.deepEqual([p.slot, p.price, p.at, p.faith, p.colors, p.stuff], [of.slot, of.price, of.at, of.faith, of.colors, of.stuff], p.key);
    assert.ok(p.hood === '' || (p.way !== p.id && of.hood === '' && p.slot === TOP), `${p.key}: a hood that is up can also be down`);
    if (p.needs < 0) continue;
    const half = PIECES[p.needs];
    assert.ok(p.slot === TOP && half.slot === LEGS && half.needs === -1);
    assert.deepEqual([half.colors, half.faith, half.price], [p.colors, p.faith, p.price], `${p.key} and its other half`);
  }
});

// ---------------------------------------------------------------- what is free

test('everybody begins plain, for nothing, and cannot lose it', () => {
  assert.equal(say(BASIC), 'bare:main hoodie:main joggers:grey plimsolls:black nothing:main');
  const save = newStreet();
  assert.deepEqual(fitOutfit(save.outfit, save.wardrobe), BASIC);
  assert.equal(trophy(BASIC, 'Tourist'), null);
  assert.equal(loseWear(save, 'Tourist'), null);
  assert.deepEqual(readOutfit(save.outfit), BASIC);
  for (const o of BASIC) {
    assert.equal(whyNotBuyWear(rich(9999), o.id, o.color), 'none', 'nobody can be charged for it');
    assert.ok(waysOf(o.id).every((w) => ownWear([], w)));
  }
});

test('what people wear for their faith is free, everywhere, and never comes off', () => {
  for (const key of ['turban', 'kurta', 'thobe', 'hijab', 'adeer']) assert.ok(piece(key).faith, key);
  const everything = sold.flatMap((p) => p.colors.map((color) => ({ id: p.id, color, from: '' })));
  for (const p of faith) {
    assert.ok(p.price === 0 && p.at === '', p.key);
    const save = rich(9999);
    assert.equal(whyNotBuyWear(save, p.id, p.colors[0]), 'none');
    assert.equal(buyWear(save, p.id, p.colors[0]) + sellWear(save, p.id, p.colors[0]) + wearWorth(p.id), 0);
    assert.equal(save.cash, 9999);
    assert.deepEqual(fitWardrobe([{ id: p.id, color: p.colors[0], from: 'Somebody' }]), [], 'it is on no list of things that can change hands');
    for (const color of p.colors) {
      const on = putOn(outfitFrom('bare nothing'), p.id, color);
      assert.deepEqual(fitOutfit(on, []), on, `${p.key}: nobody has to own it`);
      assert.equal(trophy(on, 'x'), null);
      const loser = rich(0);
      loser.outfit = packOutfit(on);
      loseWear(loser, 'x');
      assert.deepEqual(readOutfit(loser.outfit)[p.slot], { id: p.id, color }, `${p.key} stays on whoever is beaten`);
    }
    // It goes with everything in the shops, whatever is put on afterwards.
    for (const q of PIECES) {
      if (q.slot === p.slot) continue;
      const on = putOn(putOn(BASIC, p.id, p.colors[0]), q.id, q.colors[0]);
      const both = [PIECES[on[p.slot].id].key, PIECES[on[q.slot].id].way];
      // Only a whole gown covers the legs as well: that is what its lower half is for, see below.
      const gown = [p, q].some((o) => o.needs >= 0) && [p, q].some((o) => o.slot === LEGS);
      if (!gown) assert.deepEqual(both, [p.key, q.way], `${p.key} with ${q.key}`);
      assert.deepEqual(fitOutfit(on, everything), on);
    }
  }
});

test('of every gown there is a lower half to wear under any coat', () => {
  for (const [whole, half] of [['thobe', 'thobeSkirt'], ['abaya', 'abayaSkirt'], ['kurta', 'kurtaSkirt'], ['kameez', 'kameezSkirt']]) {
    assert.deepEqual(piece(whole).colors, piece(half).colors);
    for (const p of PIECES) {
      if (p.slot !== TOP || p.needs >= 0) continue;
      const on = putOn(putOn(BASIC, id(half), piece(half).colors[1]), p.id, p.colors[0]);
      assert.deepEqual([on[TOP].id, on[LEGS]], [p.id, { id: id(half), color: piece(half).colors[1] }], `${half} under ${p.key}`);
    }
  }
});

// ---------------------------------------------------------------- the eighteen looks

test('all eighteen looks are outfits, each with something big in the colour of the person', () => {
  const all = HATS.map((_, hat) => outfitOf(hat));
  assert.equal(all.length, 18);
  assert.equal(new Set(all.map(say)).size, 18, 'no two alike');
  all.forEach((outfit, hat) => {
    const { key } = HATS[hat];
    assert.deepEqual(readOutfit(packOutfit(outfit)), outfit, `${key} goes together`);
    assert.ok([outfit[HEAD], outfit[TOP]].some((o) => o.color === 0 && PIECES[o.id].cut !== 'bare'), `${key}: ${say(outfit)}`);
    assert.ok(outfit.every((o) => PIECES[o.id].price <= 1000), `${key} wears something that hardly anybody has`);
    assert.deepEqual(outfit.some((o) => PIECES[o.id].faith), hat >= 12, key);
    // Coming to town they own nothing, and keep on what they wear for their faith.
    const first = firstOutfit(hat);
    assert.deepEqual(fitOutfit(first, []), first, key);
    outfit.forEach((o, slot) => assert.deepEqual(first[slot], PIECES[o.id].faith ? o : BASIC[slot], key));
  });
  for (const hat of [-1, 18, 1.5, NaN, null, undefined, 'hood']) assert.deepEqual(outfitOf(hat), all[0]);
  outfitOf(3)[TOP].id = 0;
  assert.deepEqual(outfitOf(3), all[3], 'nobody can spoil the pattern');
});

test('clothes that are only drawn on somebody bring nothing: nobody lives on taking coats off bots', () => {
  for (let hat = 0; hat < HATS.length; hat++) {
    const bot = { ...newStreet(), outfit: packOutfit(outfitOf(hat)) };
    assert.equal(loseWear(bot, 'Local'), null, HATS[hat].key);
  }
});

// ---------------------------------------------------------------- nonsense, and ten bytes

test('ten bytes for every piece in every colour, there and back', () => {
  for (const p of PIECES) {
    for (const color of p.colors) {
      const outfit = putOn(BASIC, p.id, color);
      assert.deepEqual(outfit[p.slot], { id: p.id, color }, p.key);
      const packed = packOutfit(outfit);
      assert.equal(packed.length, 10);
      assert.ok(packed.every((n) => Number.isInteger(n) && n >= 0 && n < 256));
      assert.deepEqual(readOutfit(packed), outfit);
      assert.deepEqual(readOutfit(outfit), outfit, 'an outfit as it is will do too');
    }
  }
});

test('whatever is stored or sent becomes an outfit of things they own', () => {
  const nonsense = [null, undefined, 7, 'puffer', {}, [], [null], [1, 2], [[], [], [], [], []], [NaN, NaN, NaN, NaN, NaN, NaN, NaN, NaN, NaN, NaN], Array.from({ length: 10 }, () => -1),
    Array.from({ length: 10 }, () => 1e9), Array.from({ length: 10 }, () => '6'), Array.from({ length: 5 }, () => ({ id: {}, color: [] })), Array.from({ length: 10 }, () => 0.5)];
  for (const v of nonsense) assert.deepEqual(fitOutfit(v, []), BASIC, JSON.stringify(v));
  // A puffer on the feet, trainers on the head.
  assert.deepEqual(readOutfit([id('bubbles'), 0, id('techs'), 0, id('puffer'), 0, id('bally'), 0, id('hoodie'), 0]), BASIC);
  // What they do not own is plain; a colour that does not exist is the usual one, if they have that.
  const { wardrobe } = rich(0, 'puffer:black', 'bubbles:white');
  assert.equal(say(fitOutfit(outfitFrom('puffer:red bubbles:white cap:red'), wardrobe)), 'bare:main hoodie:main joggers:grey bubbles:white nothing:main');
  assert.equal(say(fitOutfit(outfitFrom('pufferUp:black bubbles:gold'), wardrobe)), 'bare:main pufferUp:black joggers:grey bubbles:white nothing:main');
});

test('a wardrobe is what it was, whatever else is in it', () => {
  for (const v of [null, 'x', 3, {}, [null, 1, 'a', [], {}, { id: -1 }, { id: 1e6 }, { id: 1.5 }]]) assert.deepEqual(fitWardrobe(v), []);
  const puffer = id('puffer');
  assert.deepEqual(fitWardrobe([{ id: id('pufferUp'), color: 1 }]), [{ id: puffer, color: 1, from: '' }], 'a hood that is up is the same coat');
  assert.deepEqual(fitWardrobe([{ id: puffer, color: dye('gold'), from: 9 }]), [{ id: puffer, color: 0, from: '' }], 'it does not come in gold');
  assert.deepEqual(fitWardrobe([{ id: puffer, color: 1, from: '' }, { id: puffer, color: 1, from: 'Final Boss' }]), [{ id: puffer, color: 1, from: 'Final Boss' }], 'one of a kind, and the one with a story');
  assert.equal(fitWardrobe([{ id: puffer, color: 1, from: 'The Terror of the Towpath' }])[0].from, 'The Terror of th');
  const everything = sold.flatMap((p) => p.colors.map((color) => ({ id: p.id, color, from: '' })));
  const fitted = fitWardrobe(everything);
  assert.equal(fitted.length, RAIL);
  assert.deepEqual(fitWardrobe(JSON.parse(JSON.stringify(fitted))), fitted);
});

// ---------------------------------------------------------------- what goes together

test('a hood goes over wool and caps, not over anything bigger, and never pushes a turban off', () => {
  const over = PIECES.filter((p) => p.slot === HEAD && p.over).map((p) => p.key).sort();
  assert.deepEqual(over, ['bally', 'ballyRolled', 'bare', 'beanie', 'cap', 'hijab', 'koofiyad', 'kufi', 'patka', 'stones', 'thin', 'three']);
  const hoods = PIECES.filter((p) => p.hood === 'up');
  assert.equal(hoods.length, 7);
  for (const hood of hoods) {
    for (const head of PIECES.filter((p) => p.slot === HEAD)) {
      const hoodLast = putOn(putOn(BASIC, head.id, head.colors[0]), hood.id, hood.colors[0]);
      const headLast = putOn(putOn(BASIC, hood.id, hood.colors[0]), head.id, head.colors[0]);
      // The last thing somebody puts on is on.
      assert.equal(headLast[HEAD].id, head.id);
      assert.equal(headLast[TOP].id, head.over ? hood.id : hood.way);
      assert.equal(hoodLast[HEAD].id, head.over || head.faith ? head.id : BASIC[HEAD].id);
      assert.equal(hoodLast[TOP].id, head.faith && !head.over ? hood.way : hood.id);
    }
  }
  // Somebody who sends both at once has the hood down.
  assert.equal(say(readOutfit([id('bucket'), 0, id('pufferUp'), 0, id('joggers'), 3, id('flats'), 2, id('nothing'), 0])), 'bucket:main puffer:main joggers:grey flats:white nothing:main');
});

test('a gown reaches from the shoulders to the ankles, in one colour', () => {
  let on = putOn(BASIC, id('thobe'), dye('grey'));
  assert.deepEqual([on[TOP], on[LEGS]].map((o) => `${PIECES[o.id].key}:${CLOTH[o.color].key}`), ['thobe:grey', 'thobeSkirt:grey']);
  on = putOn(on, id('thobeSkirt'), dye('navy'));
  assert.equal(on[TOP].color, dye('navy'), 'whichever half is chosen');
  on = putOn(on, id('puffer'), dye('black'));
  assert.equal(say(on), 'bare:main puffer:black thobeSkirt:navy plimsolls:black nothing:main');
  on = putOn(putOn(BASIC, id('abaya'), dye('black')), id('trackies'), dye('red'));
  assert.equal(say(on), 'bare:main hoodie:main trackies:red plimsolls:black nothing:main', 'trousers instead: it is off');
});

test('beside armour some things cannot be seen, and nobody loses them', () => {
  const kit = (words) => ['head', 'body', 'arms', 'legs'].map((slot) => Math.max(0, GEAR[slot].findIndex((g) => words.split(' ').includes(g.key))));
  const look = (words, armour = '') => {
    const outfit = outfitFrom(words);
    const before = say(outfit);
    const out = seen(outfit, kit(armour));
    assert.equal(say(outfit), before, 'only what is drawn changes');
    assert.deepEqual(readOutfit(packOutfit(out)), out);
    return say(out);
  };
  assert.deepEqual(kit(''), NO_KIT);
  assert.match(look('bally pufferUp', 'grille'), /^bally:black puffer:main/, 'the mask is strapped round the head: the hood comes down');
  assert.match(look('pigeon tracktop', 'grille'), /^bare:main/);
  assert.match(look('turban:orange puffer', 'grille cuirass sleeves greaves'), /^turban:orange puffer/, 'what is worn for one\'s faith is always to be seen');
  assert.match(look('puffer pouch:black'), /pouch:black$/);
  assert.match(look('puffer pouch:black', 'vest'), /nothing:main$/);
  assert.match(look('snood', 'collar'), /nothing:main$/);
  assert.match(look('tracktop chain:gold'), /chain:gold$/);
  for (const shut of ['tracktopUp', 'puffer', 'deposit']) assert.match(look(`${shut} chain:gold`), /nothing:main$/, `${shut} is done up over it`);
  assert.match(look('deposit pearls'), /pearls:cream$/, 'pearls go over the coat');
  assert.match(look('sovs gloves:black', 'mitts'), /nothing:main$/);
  for (const head of ['bally', 'hijab', 'helmet']) assert.match(look(`${head} hoops:gold`), /nothing:main$/, `no ears to be seen in ${head}`);
  assert.match(look('ballyRolled hoops:gold'), /hoops:gold$/);
  assert.match(look('hoodieUp hoops:gold'), /nothing:main$/);
  assert.match(look('helmet:white snood:black'), /snood:black$/);
  assert.match(look('bally snood:black'), /nothing:main$/);
  // Whatever anybody wears, in whatever armour, there is something to draw.
  for (const p of PIECES) {
    for (let n = 0; n < 144; n++) {
      const armour = [n % 3, Math.floor(n / 3) % 4, Math.floor(n / 12) % 3, Math.floor(n / 36) % 4];
      const out = seen(putOn(outfitOf(n % 18), p.id, p.colors[0]), armour);
      assert.ok(out.length === 5 && out.every((o, slot) => PIECES[o.id].slot === slot));
      if (p.faith && p.slot !== EXTRA) assert.equal(out[p.slot].id, p.id, p.key);
    }
  }
});

// ---------------------------------------------------------------- money

test('buying: once in every colour, with enough Ps and a hanger to spare', () => {
  const puffer = id('puffer');
  const save = rich(419);
  assert.equal(whyNotBuyWear(save, puffer, 1), 'poor');
  assert.equal(buyWear(save, puffer, 1), 0);
  assert.deepEqual([save.cash, save.wardrobe], [419, []]);
  save.cash = 1000;
  assert.equal(buyWear(save, puffer, 1), 420);
  assert.deepEqual([save.cash, save.wardrobe], [580, [{ id: puffer, color: 1, from: '' }]]);
  assert.equal(worn(save), say(BASIC), 'it hangs at home until they put it on');
  assert.equal(whyNotBuyWear(save, puffer, 1), 'own');
  assert.equal(whyNotBuyWear(save, puffer, 0), '', 'another colour is another coat');
  assert.equal(whyNotBuyWear(save, puffer, dye('gold')), 'none');
  for (const [i, c] of [[id('pufferUp'), 1], [id('hijab'), 0], [-1, 0], [1e9, 0], [NaN, 0], [undefined, 0], ['6', 0], [puffer, undefined], [puffer, '1']]) {
    assert.equal(whyNotBuyWear(rich(99999), i, c), 'none', `${i} ${c}`);
  }
  save.wardrobe = fitWardrobe(sold.flatMap((p) => p.colors.map((color) => ({ id: p.id, color, from: '' }))));
  save.cash = 99999;
  const [bubbles, color] = [id('bubbles'), 0];
  assert.equal(whyNotBuyWear(save, bubbles, color), 'full');
  assert.equal(buyWear(save, bubbles, color), 0);
});

test('selling brings half, and nobody walks on in what they have sold', () => {
  const save = rich(0, 'parka:khaki', 'parka:black');
  dress(save, 'parkaUp:khaki');
  assert.match(worn(save), /parkaUp:khaki/);
  assert.equal(sellWear(save, id('parkaUp'), dye('khaki')), 390);
  assert.deepEqual([save.cash, save.wardrobe.length], [390, 1]);
  assert.equal(worn(save), say(BASIC), 'not in the other one either, unless they say so');
  assert.equal(sellWear(save, id('parka'), dye('khaki')), 0, 'only once');
  assert.equal(sellWear(save, 1e9, 0) + sellWear(save, undefined, undefined), 0);
});

// ---------------------------------------------------------------- whose it was

test('whoever finishes somebody keeps the dearest piece, and it remembers whose it was', () => {
  const loser = rich(0, 'puffer:black', 'bally:black', 'techs:black', 'bubbles:white', 'parka:khaki');
  dress(loser, 'bally:black pufferUp:black techs:black bubbles:white bangle');
  const prize = trophy(readOutfit(loser.outfit), 'Imran from the Lock');
  assert.deepEqual(prize, { id: id('puffer'), color: dye('black'), from: 'Imran from the L' }, 'sixteen letters of a name');
  assert.deepEqual(loseWear(loser, 'Imran from the Lock'), prize);
  assert.deepEqual(loser.wardrobe.map((w) => PIECES[w.id].key), ['parka'], 'what hung at home is still there');
  assert.equal(worn(loser), 'bare:main hoodie:main joggers:grey plimsolls:black bangle:silver');
  assert.equal(loseWear(loser, 'x'), null, 'there is nothing more to take');
  const winner = rich(5);
  assert.equal(keepWear(winner, prize), 0);
  assert.deepEqual([winner.wardrobe, winner.cash], [[prize], 5]);
  assert.ok(ownWear(winner.wardrobe, id('pufferUp'), dye('black')));
  // The same coat again: the newest name stays, the other coat goes for a third.
  assert.equal(keepWear(winner, { ...prize, from: 'Shaz' }), 140);
  assert.deepEqual([winner.wardrobe.length, winner.wardrobe[0].from, winner.cash], [1, 'Shaz', 145]);
  // No hanger left.
  winner.wardrobe = fitWardrobe(sold.flatMap((p) => p.colors.map((color) => ({ id: p.id, color, from: '' }))));
  assert.equal(keepWear(winner, { id: id('slides'), color: 1, from: 'Shaz' }), 8);
  assert.equal(winner.wardrobe.length, RAIL);
});

test('the dearest piece, and the first one if two are as dear', () => {
  assert.equal(PIECES[trophy(outfitFrom('stones deposit sovs')).id].key, 'deposit');
  assert.equal(PIECES[trophy(outfitFrom('turban tech techs bubbles pouch')).id].key, 'tech');
  assert.equal(PIECES[trophy(outfitFrom('open slides')).id].key, 'open');
  assert.equal(trophy(outfitFrom('hijab abaya')), null);
  assert.equal(trophy(outfitFrom('tech'), undefined).from, '');
});

test('thousands of deals and fights: no Ps and no coat comes out of nowhere, and everybody always has something on', () => {
  // The same numbers every time: no luck in the tests either.
  let n = 1;
  const next = (below) => { n = (n * 48271) % 2147483647; return n % below; };
  const all = [rich(3000), rich(3000), rich(3000)];
  let [ps, coats] = [9000, 0];
  for (let i = 0; i < 20000; i++) {
    const a = all[next(3)];
    const b = all[next(3)];
    const what = next(10);
    const [i0, c0] = [next(PIECES.length + 2) - 1, next(CLOTH.length + 2) - 1];
    if (what < 4) {
      const paid = buyWear(a, i0, c0);
      ps -= paid;
      if (paid > 0) coats++;
    } else if (what < 5) {
      const got = sellWear(a, i0, c0);
      ps += got;
      if (got > 0) coats--;
    } else if (what < 9) a.outfit = packOutfit(fitOutfit(putOn(readOutfit(a.outfit), i0, c0), a.wardrobe));
    else if (a !== b) {
      const before = a.wardrobe.length;
      const prize = loseWear(a, `n${i}`);
      coats -= before - a.wardrobe.length;
      if (prize !== null) {
        const had = b.wardrobe.length;
        ps += keepWear(b, prize);
        coats += b.wardrobe.length - had;
      }
    }
    if (i % 500 === 0) { a.cash += 400; ps += 400; }
    for (const save of all) {
      assert.ok(save.cash >= 0 && save.wardrobe.length <= RAIL);
      assert.deepEqual(fitOutfit(save.outfit, save.wardrobe), readOutfit(save.outfit), 'they wear what is theirs');
    }
    if (i % 100 === 0) for (const save of all) assert.deepEqual(fitWardrobe(save.wardrobe), save.wardrobe);
  }
  assert.equal(all.reduce((sum, s) => sum + s.cash, 0), ps);
  assert.equal(all.reduce((sum, s) => sum + s.wardrobe.length, 0), coats);
  assert.ok(coats > 0 && all.some((s) => s.wardrobe.some((w) => w.from !== '')), 'something did happen');
});
