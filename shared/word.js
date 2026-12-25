// Word on the street: what the town thinks of somebody. Behind it is one number that nobody ever gets to see, and that only
// fair fights move, as in chess. The town shows it in its own ways: how people walk, how clean their trainers are, what they
// are called, whom the fox runs after, who stands on the plinth in the market. The game never explains any of it.
//
// Pure functions on plain data. None of this makes anybody stronger. How somebody might cheat, and what is done about it:
//   a friend who lets themselves be beaten   the same two again and again bring less and less, and the loser's word sinks too: soon there is nothing left to win
//   a new face for every defeat              somebody nobody has heard of brings nothing: they need FIGHTS fair ones of their own first
//   beating up weak bots                     brings nothing any more once one is well above them, and then it does not count for trainers and records either
//   a stab in the back                       whoever starts on somebody with the weapon in the coat gets nothing out of it: see fair in streets.js
//   standing about with the fox              its time only counts on the road, on the move, with others about who could take it
//   hiding with it, or leaving with it       after a while it runs off to whoever has the best word of those who are there

/**
 * start: of somebody new; bots: by level, for good. k: how much one fight can move; far: a difference that makes it ten to one. fights: fair ones until
 * beating somebody is worth anything; least: a win that would bring less brings nothing: beginners carry nobody further than the first walk. walks: from here on people walk differently.
 * row: of all that somebody dodges or parries in one fight no more than this counts for a street name.
 */
export const WORD = { start: 900, floor: 100, top: 3000, bots: [800, 1000, 1200, 1400], k: 32, far: 400, fights: 5, least: 4, walks: [1150, 1300, 1450, 1600], row: 5 };

/** How they carry themselves: 0 like anybody, 4 like nobody else. */
export const walkOf = (word) => WORD.walks.filter((n) => word >= n).length;

/** How likely it was that somebody with `mine` beats somebody with `theirs`: 0 to 1. */
export const chanceOf = (mine, theirs) => 1 / (1 + 10 ** ((theirs - mine) / WORD.far));

/**
 * What a fair win is worth. mine, theirs: { word, fair: fights so far, bot }. again: share that counts because they keep meeting (see again in grind.js).
 * Returns { up: for the winner, down: for the loser }. Too little to be worth talking about is nothing, for both of them.
 */
export function stakes(mine, theirs, again) {
  const n = Math.round(WORD.k * (1 - chanceOf(mine.word, theirs.word)) * again);
  if (n < WORD.least) return { up: 0, down: 0 };
  return {
    up: mine.bot || (!theirs.bot && theirs.fair < WORD.fights) ? 0 : n,
    // Nobody loses a name they have not made yet.
    down: theirs.bot || theirs.fair < WORD.fights ? 0 : n,
  };
}

/** Moves somebody's word. */
export function hear(save, n) {
  save.word = Math.max(WORD.floor, Math.min(WORD.top, save.word + n));
}

// ------------------------------------------------------------------------------------------------
// Trainers: 0 filthy, 1 scuffed, 2 clean, 3 spotless, 4 gold tips on the laces, 5 gold soles

const SHINE = [[20, 5], [10, 4], [5, 3]];

/** A fair win that counts, without having been floored since the last one. */
export function won(save) {
  save.run++;
  const shine = SHINE.find(([n]) => save.run >= n);
  save.clean = shine === undefined ? Math.max(save.clean, Math.min(2, save.clean + 1)) : Math.max(save.clean, shine[1]);
}

/** On the floor, by whomever and however. */
export function dirtied(save) {
  save.run = 0;
  save.clean = 0;
}

// ------------------------------------------------------------------------------------------------
// Street names: each exists once, for whoever holds the record

/** The order never changes: `marks` of a save counts by it. first: who has it on the first day, and with what. */
export const NAMES = [
  { key: 'ghost', name: 'the Ghost', first: ['Priya', 5] }, // blows dodged in a row, in fights that were won
  { key: 'wall', name: 'the Wall', first: ['Big Harj', 5] }, // parries in a row without being cut, the same
  { key: 'lefty', name: 'Lefty', first: ['Smiley', 1] }, // fair wins in one life with the right arm gone
  { key: 'hands', name: 'Hands', first: ['Big Kev', 3] }, // fair wins in one life with bare hands
  { key: 'gent', name: 'the Gent', first: ['Adeer Farah', 4] }, // let go one after the other
  { key: 'lazarus', name: 'Lazarus', first: ['Shaz', 1] }, // fair wins in one life with less than 15 blood
  { key: 'wheels', name: 'Hot Wheels', first: ['Moped Mike', 640] }, // the fastest doner run: metres of the way in a hundred seconds
  { key: 'skipper', name: 'the Skipper', first: ['Pigeon Pete', 20] }, // trolleys in one life
];
export const MARK = Object.fromEntries(NAMES.map((n, i) => [n.key, i]));
/** Under so much blood a win is a wonder. */
export const LAST_LEGS = 15;

/** face: a number for a person, 0 = one of the cast. */
export const newRecords = () => NAMES.map((n) => ({ who: n.first[0], face: 0, n: n.first[1] }));

/**
 * Is n better than the record for mark number i? Then it is theirs. step: how much of it the town has just seen with its own eyes. A record never
 * goes up by more than that, whatever somebody says they have done elsewhere. Returns true if the name has gone to somebody else.
 */
export function claim(records, i, who, face, n, step) {
  const r = records[i];
  if (n <= r.n) return false;
  const news = r.face !== face || r.who !== who;
  records[i] = { who, face, n: Math.min(n, r.n + step) };
  return news;
}

/** Which street name somebody goes by: the number of the first one they hold, or -1. */
export const nameOf = (records, who, face) => records.findIndex((r) => r.who === who && r.face === face);

// ------------------------------------------------------------------------------------------------
// The fox and the statue

/**
 * gone: seconds after its person has left until it finds another. bored: that long without a step on the road, and it goes. still: that long on one
 * spot, and it no longer counts. first: seconds until there is a statue of anybody.
 */
export const FOX = { gone: 20, bored: 240, still: 15, first: 1200 };

/** Who should have it: the best word of those who are there. seats: [{ id, word }]. Of two who are alike the one who came first. -1 = nobody. */
export function foxGoesTo(seats) {
  let best = null;
  for (const s of seats) if (best === null || s.word > best.word) best = s;
  return best === null ? -1 : best.id;
}

/** Has somebody kept it longer than whoever is on the plinth? */
export const earnsStatue = (statue, secs) => secs >= FOX.first && (statue === null || secs > statue.secs);

const KEPT = 24; // so many people the town remembers in connection with the fox
/** The town counts for itself how long the fox has kept somebody company. Adds secs to that and returns how long it is in all. */
export function keeps(town, face, secs) {
  let one = town.kept.find((o) => o.face === face);
  if (!one) {
    if (town.kept.length >= KEPT) {
      // Whoever has had it for the shortest time is forgotten.
      let least = 0;
      town.kept.forEach((o, i) => {
        if (o.secs < town.kept[least].secs) least = i;
      });
      town.kept.splice(least, 1);
    }
    one = { face, secs: 0 };
    town.kept.push(one);
  }
  one.secs += secs;
  return one.secs;
}

// ------------------------------------------------------------------------------------------------
// What somebody has heard of the town so far

/** Before the first word: the fields are those of a `town` message, see `#about` in streets.js. */
export const newTalk = () => ({
  crews: [], walls: {}, prices: [], van: [], trouble: null, sunk: [], bags: [], fox: -1, statue: null, names: [], houses: [], people: [], cage: null,
});

/** One more `town` message goes into what they know: it only says what has changed, and of people only who has. For the page and for Roblox. */
export function catchUp(talk, msg) {
  for (const k of msg.has) {
    if (k !== 'people') talk[k] = msg[k];
    else if (msg.gone === null) talk.people = msg.people;
    else talk.people = [...talk.people.filter((p) => !msg.gone.includes(p.id) && !msg.people.some((o) => o.id === p.id)), ...msg.people];
  }
}

// ------------------------------------------------------------------------------------------------
// What the town remembers when everybody has gone home

const whole = (n, most) => (typeof n === 'number' && n > 0 && n <= 2 ** 53 ? Math.min(Math.floor(n), most) : 0);
const text = (s) => (typeof s === 'string' ? s.slice(0, 24) : '');
const few = (v, n) => Array.from({ length: n }, (_, i) => whole(Array.isArray(v) ? v[i] : 0, 255));

/**
 * walls: as newWalls in jobs.js makes them. fox: the face of whoever had it last, 0 = nobody or a bot; kept: [{ face, secs }] for how long people have had it.
 * cage: whatever cage.js wants to be remembered.
 */
export const newTown = (walls) => ({ v: 1, records: newRecords(), statue: null, walls, fox: 0, kept: [], cage: null });

/** The same out of whatever was stored. */
export function fitTown(v, walls) {
  const town = newTown(walls);
  if (!v || typeof v !== 'object') return town;
  if (Array.isArray(v.records)) {
    town.records = town.records.map((r, i) => {
      const o = v.records[i];
      return o && typeof o === 'object' && text(o.who) !== '' && whole(o.n, 1e6) >= r.n ? { who: text(o.who), face: whole(o.face, 2 ** 53), n: whole(o.n, 1e6) } : r;
    });
  }
  const s = v.statue;
  if (s && typeof s === 'object' && text(s.who) !== '') {
    town.statue = {
      who: text(s.who), face: whole(s.face, 2 ** 53), secs: whole(s.secs, 1e9), color: whole(s.color, 99), hat: whole(s.hat, 99), skin: whole(s.skin, 99), w: whole(s.w, 99), kit: few(s.kit, 4),
      outfit: few(s.outfit, 10),
    };
  }
  if (Array.isArray(v.walls)) {
    for (const w of town.walls) {
      const o = v.walls.find((x) => x && typeof x === 'object' && x.key === w.key);
      const by = o ? o.by : null;
      if (!by || typeof by !== 'object' || whole(by.key, 2 ** 53) === 0) continue;
      w.by = { key: whole(by.key, 2 ** 53), name: few(by.name, 2), color: whole(by.color, 99), face: whole(by.face, 2 ** 53), who: text(by.who), hat: whole(by.hat, 99), skin: whole(by.skin, 99) };
    }
  }
  town.fox = whole(v.fox, 2 ** 53);
  if (Array.isArray(v.kept)) {
    for (const o of v.kept.slice(0, KEPT)) if (o && typeof o === 'object' && whole(o.face, 2 ** 53) > 0) town.kept.push({ face: whole(o.face, 2 ** 53), secs: whole(o.secs, 1e9) });
  }
  if (v.cage && typeof v.cage === 'object') town.cage = v.cage;
  return town;
}
