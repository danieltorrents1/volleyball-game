// Everything the streets say: why something does not go, what somebody is told and what the whole town talks about, set lines, what shopkeepers
// say when one comes in, and what is written on the notice board. The page and Roblox say the same.
//
// Status is never explained and never a number. It is only in here between the lines: people greet somebody with a name in another way than a stranger, they
// look at trainers, they mention the fox. Whoever wonders why will find out.
import { count, listed, money, nameOf, plural } from './blocks.js';
import { crewName } from './crews.js';
import { BODY } from './grind.js';
import { KINDS, SAYS } from './ring.js';
import { DOORS, PARTS_OF_TOWN } from './town.js';
import { CLOTH, PIECES } from './wear.js';
import { WEAPON_LIST } from './weapons.js';
import { NAMES } from './word.js';

/** Puts words into the places in braces: fill('{who} is here.', { who: 'Nan' }). */
export function fill(text, words) {
  let s = text;
  for (const k of Object.keys(words)) s = s.split(`{${k}}`).join(`${words[k]}`);
  return s;
}

// ------------------------------------------------------------------------------------------------
// Why something does not go

/** By `k` of a `tell` message, see TOLD in streets.js: [what stands on a button that is greyed out, the whole sentence]. */
export const WHY = {
  safe: ['Not here', 'Cameras everywhere. Weapons stay in the coat here.'],
  fight: ['Not in a fight', 'Not in the middle of a fight. Ten quiet seconds first.'],
  down: ['Get up first', 'Get up first.'],
  far: ['Too far away', 'Too far away.'],
  none: ['Nothing there', 'There is nothing there.'],
  poor: ['Not enough Ps', 'Not enough Ps.'],
  own: ['You have one', 'You have one of those already.'],
  slot: ['You wear something there', 'You are wearing something there already. Sell it or take it home first.'],
  hands: ['Two are enough', 'Two weapons are all a coat can hide. Sell one or take it home.'],
  pairs: ['Four pairs, that is all', 'Four pairs are all you can carry.'],
  top: ['As good as it gets', 'Better than that it does not get.'],
  most: ['All forty are taken', 'All forty steps are taken. Nobody is good at everything.'],
  graft: ['Not enough Graft', 'Not enough Graft. That comes from fights worth having.'],
  bench: ['More than this bench can do', 'This bench can do no more. Arch 4 can.'],
  weights: ['No weights yet', 'There are no weights here yet.'],
  broken: ['Mend it first', 'It has come apart. Have it mended first.'],
  full: ['No room left', 'There is no room left.'],
  fit: ['Nothing wrong with you', 'There is nothing wrong with you.'],
  nothome: ['Not your place', 'This is not your place.'],
  locked: ['Locked', 'Locked. Somebody lives here.'],
  busy: ['Hands full', 'Your hands are full. Finish the job first.'],
  armed: ['Put the weapon away', 'Put the weapon away first.'],
  taken: ['Gone', 'Somebody was quicker.'],
  yours: ['Yours already', 'That wall is yours already.'],
  nocrew: ['You have no crew', 'That is work for a crew. You have none.'],
  crew: ['You are in a crew', 'You are in a crew already.'],
  name: ['That name is taken', 'Another crew goes by that name.'],
  owner: ['Not your crew to fill', 'Only whoever founded the crew asks people in.'],
  mate: ['One of yours already', 'They are in your crew already.'],
  other: ['In another crew', 'They are in another crew.'],
  sofa: ['No room on the sofa', 'There is no room left on the sofa. A bigger one takes more people.'],
  unheard: ['Never heard of you', 'They have never heard of you. Give it time.'],
  wait: ['Somebody else has asked', 'Somebody is asking them just now. Wait a moment.'],
  hush: ['Give it a rest', 'Give the others a word in.'],
  later: ['Nothing on tonight', 'Nothing on tonight. Bring a drum some other time.'],
  guest: ['Not yet', 'Your things are still on their way. Have a look round meanwhile.'],
};
/** For a greyed-out button. '' stays '': then it does go. */
export const why = (k) => (k === '' ? '' : WHY[k][0]);

// ------------------------------------------------------------------------------------------------
// What somebody is told, and what everybody hears

const PAID = { doners: 'A doner delivered', trolleys: 'A trolley home', trouble: 'Trouble dealt with', cage: 'The purse' };
/** What has been done up, by the keys of HOUSE. */
const DONE = {
  door: 'A better door. It even shuts.', shelves: 'More shelves. More to show.', bed: 'A better bed. You will sleep off more in less.', bench: 'A better bench. Mind your fingers.',
  weights: 'More weights. The neighbours will ask.', sofa: 'A bigger sofa. Somebody has to sit on it.',
};
const partOf = (key) => PARTS_OF_TOWN.find((a) => a.key === key).name;
const garmOf = (id, color) => (color === 0 ? PIECES[id].name : `${PIECES[id].name}, ${CLOTH[color].name.toLowerCase()}`);
const goodsOf = (msg) => (msg.wear !== undefined && msg.wear !== null ? garmOf(msg.wear, msg.color) : nameOf(msg.thing));

/** Everything the winner carries away. */
function lootOf({ cash, got, flogged, pairs, garm, ps }) {
  const list = [];
  if (cash > 0) list.push(money(cash));
  for (const id of got) list.push(nameOf(id));
  if (pairs > 0) list.push(plural(pairs, 'pair of trainers', 'pairs of trainers'));
  if (garm !== null) list.push(PIECES[garm.id].name);
  const rest = flogged.length === 0 ? '' : ` The rest went for ${money(ps)}.`;
  return list.length === 0 ? `Nothing on them.${rest}` : `${listed(list)}.${rest}`;
}

/** Words for one person: k -> what it says out of the message. */
const ONE = [
  ['bought', (m) => `${goodsOf(m)}, ${money(m.ps)}.`],
  ['sold', (m) => `${goodsOf(m)}: ${money(m.ps)} for you.`],
  ['mended', (m) => `${nameOf(m.thing)} mended, ${money(m.ps)}.`],
  ['trained', (m) => `${BODY.find((b) => b.key === m.what).name}: one step further.`],
  ['done', (m) => DONE[m.what]],
  ['slept', () => 'Slept like a stone. Good as new.'],
  ['bag', (m) => `Hot doner for ${DOORS[m.door].name}. Do not shake it.`],
  ['paid', (m) => `${PAID[m.why]}: ${money(m.ps)}.`],
  ['broke', (m) => `Your ${nameOf(m.thing)} has come apart. Arch 4 can mend it.`],
  ['beaten', (m) => `${m.who} has you on the floor.`],
  ['gone', (m) => (m.ps > 0 ? `Somebody has been through your pockets: ${money(m.ps)} gone.` : 'Back on your feet. Nobody took anything.')],
  ['freed', (m) => (m.ps > 0 ? `${m.who} let you go and took ${money(m.ps)}. Everything else is still yours.` : `${m.who} let you go.`)],
  ['mercy', (m) => (m.ps > 0 ? `You let ${m.who} go. ${money(m.ps)}, and people saw it.` : `You let ${m.who} go. People saw it.`)],
  ['took', (m) => `${m.who} is finished. ${lootOf(m)}`],
  ['over', (m) => `Finished by ${m.who}.`],
  ['theirs', () => 'That one was theirs. You have your own again.'],
  ['learned', (m) => learned(m)],
  ['asked', (m) => `You have asked ${m.who} in.`],
  ['joined', (m) => `You are one of ${crewName(m.name)} now.`],
  ['mates', (m) => `${m.who} is in the crew.`],
  ['nomore', () => 'Your crew is no more.'],
];
function learned({ graft, skill }) {
  const hands = skill.filter((s) => s.to > s.from).map((s) => WEAPON_LIST[s.w].name);
  if (graft === 0 && hands.length === 0) return 'They had nothing to teach you.';
  const known = hands.length === 0 ? '' : ` Your hands know the ${listed(hands)} better.`;
  return graft === 0 ? known.slice(1) : `${count(graft)} Graft from that fight.${known}`;
}

/** What the whole town talks about. */
const ALL = [
  ['called', (m) => `They say ${m.who} is ${NAMES[m.i].name} now.`],
  ['fox', (m) => `The fox walks with ${m.who}.`],
  ['statue', (m) => `Somebody has changed the statue at Old Stables. It is ${m.who} now.`],
  ['trouble', (m) => `${m.who} is about, near ${partOf(m.part)}. ${money(m.pay)} for whoever deals with it.`],
  ['dealt', (m) => `${m.by} has dealt with ${m.who}.`],
  ['wall', (m) => `${crewName(m.crew)} have painted the wall at ${partOf(m.part)}.`],
];
/** The same news when it is about whoever reads it. '' = they have been told already. me: their own name. */
const OURS = [
  ['cageOn', () => ''], // those two are standing in it, under a sign that says so
  ['called', (m) => `They say you are ${NAMES[m.i].name} now.`],
  ['fox', () => 'The fox walks with you.'],
  ['statue', () => 'Somebody has changed the statue at Old Stables. It is you now.'],
  ['dealt', () => ''],
  ['cageBeat', () => ''],
  ['cageHolds', () => 'You hold the Cage.'],
  ['cageLate', (m, me) => (m.who === me ? `You bottled it. ${m.by} was there.` : `${m.who} bottled it. You were there.`)],
];
const TOWN_HEARS = ['cageOn', 'cageLate', 'cageNeither', 'cageBeat', 'cageHolds', 'cageFree'];
const GOOD = ['sold', 'mended', 'trained', 'done', 'slept', 'paid', 'mercy', 'took', 'learned', 'joined', 'mates', 'bought', 'cageWon', 'cageRow'];
const BAD = ['broke', 'beaten', 'gone', 'over', 'nomore', 'cageLost', 'cageLostNothing'];

/** What stands at the top of the screen of somebody called `me`: news about themselves is put to them as such. text: the news as the town hears it. */
export function toUs(msg, me, text) {
  const about = msg.k === 'dealt' ? msg.by === me : msg.who === me || msg.by === me;
  const ours = about ? OURS.find((o) => o[0] === msg.k) : undefined;
  return ours === undefined ? text : ours[1](msg, me);
}

/** A `tell` message in words: { text, tone, all: does the whole town hear it }. */
export function said(msg) {
  const { k } = msg;
  if (WHY[k]) return { text: WHY[k][1], tone: 'bad', all: false };
  const one = ONE.find((o) => o[0] === k);
  if (one) return { text: one[1](msg), tone: GOOD.includes(k) ? 'good' : BAD.includes(k) ? 'bad' : '', all: false };
  const all = ALL.find((o) => o[0] === k);
  if (all) return { text: all[1](msg), tone: '', all: true };
  if (!SAYS[k]) return { text: '', tone: '', all: false };
  const words = { who: msg.who, by: msg.by, kind: msg.kind === undefined || msg.kind === null ? '' : KINDS[msg.kind], n: msg.n, ps: msg.ps };
  const heard = TOWN_HEARS.includes(k);
  return { text: fill(SAYS[k], blanked(words)), tone: GOOD.includes(k) ? 'good' : BAD.includes(k) ? 'bad' : heard ? '' : 'gold', all: heard };
}
function blanked(words) {
  const out = {};
  for (const k of Object.keys(words)) if (words[k] !== undefined && words[k] !== null) out[k] = words[k];
  return out;
}

// ------------------------------------------------------------------------------------------------
// Talking without typing

/** By the numbers of LINES in wander.js. The first ten are for everybody, the rest for those who live here. */
export const SET_LINES = [
  'Safe.', 'You all right?', 'Follow me.', 'Leave it.', 'Want to swap?', 'Nice trainers.', 'Need help!', 'Sorry.', 'Nod', 'Wave',
  'Morning.', 'Looks like rain.', 'Have you seen the prices?', 'Empty your pockets.',
];
/** Over a head. A nod and a wave are done, not said. */
export const spoken = (i) => (i === 8 ? '(nods)' : i === 9 ? '(waves)' : SET_LINES[i]);

/** The very first time in town, one after the other. {walk}, {look}, {use} and {phone} are what does it on the machine one plays on. */
export const FIRST_SIGNS = [
  'Walk with {walk}. Look round with {look}.',
  '{use} does what is in front of you: eat, buy, knock, pick up. {phone} is your phone, with a map.',
  'What you carry can be taken. What is at home is safe.',
];
export const GARMS_WARNING = 'What you paid for can be taken off you. What hangs at home cannot.';

/** Crossing from one kind of street to another: what stands on the sign, and the line under it. */
export const ZONES = {
  safe: ['SAFE', 'Weapons stay in the coat'],
  road: ['ON ROAD', 'Anybody can start on you'],
  cage: ['THE CAGE', 'Only the two who called each other out'],
};

/** What is at stake, by the kinds of ring.js. */
export const STAKES = [
  ['Hands only', 'Boxing. Pat keeps your things in her bucket. Nothing is lost.'],
  ['Straight fight', 'With what you carry, until one of you is on the floor. Nothing is lost.'],
  ['For keeps', 'As on the road: whoever wins can take everything you carry, and that life.'],
];

// ------------------------------------------------------------------------------------------------
// Behind the counters. Four pairs of lines for every shop: to a stranger, to somebody who has been about, to somebody with a name, to somebody everybody knows

export const HELLO = {
  doner: [
    ['Next! Chilli, garlic, or both?', 'You are new. Everybody starts with a doner.'],
    ['Back again. You look less hungry than last time.', 'I know your order. I do not know your name yet.'],
    ['{name}! Extra salad, no extra charge.', 'My nephew talks about you, {name}. He talks too much.'],
    ['{name}, my friend. This one I carve myself.', 'They ask me: do you know {name}? I say: since the first doner.'],
  ],
  cafe: [
    ['Sit down, eat something. The wind goes right through you.', 'A new face. Rice first, questions later.'],
    ['You again, walaal. A clean plate this time.', 'Your tea is on the table. You looked like tea.'],
    ['{name}! I kept the good corner for you.', 'Your mother should see how well you eat, {name}.'],
    ['{name}. The whole street says your name. I say: have you eaten?', 'They all sat up straight when you came in, {name}. Now eat.'],
  ],
  tools: [
    ['Careful with that, dear. It is heavier than you are.', 'Are you buying, or just warming up?'],
    ['Wipe your feet, love. Oh, it is you.', 'Back so soon? What have you broken?'],
    ['{name}, dear. I told them all at the post office about you.', 'I put one aside for you, {name}. Behind the paint.'],
    ['There you are, {name}. Stand up straight, people are looking.', 'I knew {name} with nothing but a kitchen knife. I tell everybody.'],
  ],
  norf: [
    ['Have a look round. The mirror is free.', 'First time in? It is all on the rail. The rest is up to you.'],
    ['You wear it better than you did last week.', 'Back for the other half of it?'],
    ['{name}. New stock, and you are the first to see it.', 'People ask where you got that, {name}. I send them here.'],
    ['Put it on, {name}, and walk down the High Street once. That is all I ask.', 'Take your time, {name}. I told the others we are closed.'],
  ],
  barber: [
    ['Take a seat. Nobody leaves here looking worse.', 'Who did that to you? Do not say. I know his work.'],
    ['Same again? It suits you.', 'You hold your head higher than last time. Easier to cut.'],
    ['{name} is in. Turn the music up.', 'They all want what you have, {name}. The haircut, I mean.'],
    ['Your chair, {name}. I tell people it is taken.', 'I put your picture in the window, {name}. I hope you do not mind.'],
  ],
  quid: [
    ['I pay half. Do not make that face, that is the business.', 'Everything has a price, beta. Show me.'],
    ['My regular. Still half, beta.', 'What has fallen into your hands today?'],
    ['{name} beta, come in. For you I put my glasses on.', 'My son should work as hard as you, {name}.'],
    ['{name}! Sit. Tea first, then business.', 'When something was yours, {name}, I write it on the label.'],
  ],
  gym: [
    ['Everybody starts with the small ones. Even I did.', 'New? Good. So was everybody in here.'],
    ['Back again. That is half of it.', 'Your guard was open last time. I saw.'],
    ['{name}. Show the new ones how that is done.', 'I have stopped telling you things, {name}. You do them.'],
    ['I say your name when somebody wants to give up, {name}.', 'I would not get in there with you, {name}. And I am Big Kev.'],
  ],
  garage: [
    ['If it is broken I can mend it. If it is not, give it a week.', 'Put it on the bench. Gently.'],
    ['You look after your things. I like that.', 'Last time there was less of it left. Good.'],
    ['I can tell your work by the dents, {name}.', 'Sit down, {name}, this takes a minute and you have earned one.'],
    ['Things come in here and people say: that was {name}.', 'No queue for you, {name}. Do not tell the queue.'],
  ],
  laces: [
    ['You can tell a lot from somebody\'s trainers.', 'Prices go up and down here. Like buses, but on time.'],
    ['Your trainers are looking better. So are you.', 'Buy when it is quiet. That is all I am saying.'],
    ['{name}. Not a mark on them. How?', 'People look at your feet first, {name}. Then they step aside.'],
    ['Do not move, {name}. I want to remember trainers like that.', 'I could put those in the window, {name}, with you in them.'],
  ],
  vintage: [
    ['Everything in here was cool once. Most of it twice.', 'Try it on, babe. That mirror has seen worse.'],
    ['Back for more? You have got the eye.', 'I wore that in 2004. Do not look for the photos.'],
    ['{name}! I hid the good velour for you.', 'It was somebody\'s once, {name}. It wants to be somebody\'s again.'],
    ['They come in and want what you had on, {name}. I say there was only one.', 'Wear a curtain, {name}, and next week they all want curtains.'],
  ],
  bally: [
    ['Cold ears? You have come to the right stall.', 'One hole or three. More than that is a scarf.'],
    ['I can only see your eyes, but it suits you.', 'Back again. I knew you by the eyebrows.'],
    ['Put it on if you like, {name}. Everybody still knows it is you.', 'You do not need one, {name}. That is why it looks good.'],
    ['With that name you could come in a paper bag, {name}.', 'Take it off a minute, {name}. They want to see you.'],
  ],
  kicks: [
    ['No returns, no shouting. And no, they do not come in brick.', 'The first pair is the hardest. After that you know when.'],
    ['You come at the right time. I noticed.', 'Four pairs over that bridge? Walk fast.'],
    ['{name}. Before I change the price: look.', 'People follow you in here, {name}. Do not bring all of them.'],
    ['Whatever you walk out in, {name}, is gone by the evening.', 'Take the chair, {name}. The others can stand.'],
  ],
  boot: [
    ['It fell off the back of a van. I was driving.', 'No receipts. No questions. No returns.'],
    ['You again. New stuff, same van.', 'Have a look before somebody remembers it is theirs.'],
    ['{name}. For you I put the good one on top.', 'I told them all to wait until {name} has had a look.'],
    ['Whatever you pick up goes up in price, {name}. Could you pick up that one?', 'Mind the van, {name}. It has heard of you as well.'],
  ],
  cage: [
    ['Stop. Look. Listen. Then step up.', 'Forty years I stopped traffic. You I can manage.'],
    ['You again. Good. The little ones were asking.', 'Hands up, chin down. And tie that lace.'],
    ['{name}, love. They have come to see you.', 'I had to get the folding chairs out, {name}.'],
    ['Quiet at the back! {name} is here.', 'I let the traffic wait for nobody else, {name}.'],
  ],
};
/** For whoever has something to be proud of, or to be ashamed of. All keepers know these. */
export const NOTICED = {
  fox: ['Mind the fox, everybody. It has come with somebody.', 'That fox never sat down for anybody. Look at it now.', 'Does it eat what you eat, {name}?', 'It waits outside for you. Like a taxi.'],
  champ: ['I came past the wall on the High Street. They got your nose right.', 'The lights are your colour tonight, {name}.', 'They were talking about you in the queue. All of them.'],
  statue: ['I walked past you this morning, {name}. The bronze one.', 'A pigeon was sitting on your head. The other head.'],
  nick: ['{nick}, they say. I did not start it.', 'Is it {name} today, or {nick}?', 'There was a child outside being {nick}. Very good it was too.'],
  dirty: ['What happened to your trainers? No. I heard.', 'Rough night? It shows from the ankles down.', 'Wipe your feet. All the way up, if you can.'],
  spotless: ['Not a mark on them. Where do you walk, on the ceiling?', 'Everybody who came in after you looked at the floor first.'],
};

// ------------------------------------------------------------------------------------------------
// The notice board, when there is no news

export const RUMOURS = [
  'The number 24 has not moved since Tuesday. Somebody has started paying rent on it.',
  'Somebody feeds the fox. Nobody says who.',
  'If your trainers are clean, people ask why. If they are very clean, they do not ask.',
  'The bronze one at Old Stables used to be a fox. It can be somebody else.',
  'Eight trolleys in the canal, says the canal. Nine, says Basko.',
  'The ones who walk slowest are never late. Things wait for them.',
  'Nan has sold an axe to a man who came in for milk.',
  'Two Phones has three phones.',
  'They say whoever lets people go sleeps better. They say it a lot on the High Street.',
  'LOST: one glove, left. FOUND: one glove, left. Not the same one.',
  'The lights over the Cage change colour now and then. Ask Pat whose it is.',
  'Dave on the narrowboat is not called Dave.',
  'A pigeon got on at Camlock and off again one stop later. It had a ticket.',
  'The wall at Bridge End has had more coats than NORF.',
  'Somebody got a doner to the crane while it was still steaming. Nobody believes it.',
  'FLATMATE WANTED, Boarded Row. Own door. The door is not included.',
  'Big Kev says hello. Big Kev says hello to everybody.',
  'Nobody fights on the High Street. There are cameras. There is also Nan.',
  'The heron at the lock is real. We checked. So did the heron.',
  'If somebody nods at you, nod back. It took them a while.',
  'Whoever is on the wall on the High Street gets their chips free, says Uncle Sami. Uncle Sami does not sell chips.',
  'Lace Up is dear when Kicks and Mortar is cheap. Nobody can say who found that out.',
  'Pat has a bucket. What goes in comes out again. Mostly.',
  'Somebody won with one arm last week. The other arm was seen near the lock.',
  'TO WHOM IT MAY CONCERN: the skip on Boarded Row is not a bus stop.',
  'The good coat in the window at NORF has gone. Watch the road for it.',
];

// ------------------------------------------------------------------------------------------------
// When a life is over

/** One line for the paper. o: { name, nights, wins, kills, spared }. nights = fights worth learning from. */
export function obituary(o) {
  const line = o.nights === 0 ? '{name} had only just got here.'
    : o.spared > o.kills && o.spared > 1 ? '{name} let {spared} people go. They all came.'
      : o.kills > 4 ? '{name} finished {kills}. Somebody was counting.'
        : o.wins > 9 ? '{name} won {wins} fights. The High Street stood still for a minute, apart from the buses.'
          : o.wins > 0 ? '{name} was getting good at this.' : '{name} meant well.';
  return fill(line, { name: o.name, spared: o.spared, kills: o.kills, wins: o.wins });
}

// ------------------------------------------------------------------------------------------------
// The screen of a fight, see hud.js

export const HUD = { aid: 'Bandaging', hyped: 'Hyped!', bleeds: 'Bleeding', slack: 'Weak grip', toss: 'Throw', feds: 'Feds!', fedsIn: 'Feds in {n}', watching: 'Watching {name}' };

/** What the Grab key would do: [what, what it costs or how]. Throwing stands beside the weapon instead. */
export const DOES = {
  spare: ['Spare them', ''],
  butt: ['Headbutt', 'Goes through a guard. Slow'],
  take: ['Pick up', ''],
  stoop: ['Bend down for it', 'Your back is open'],
  aid: ['Hold: first aid', 'Stand still for it'],
};

/** Finish or spare, and what whoever is on the floor reads. */
export const JUDGE = {
  title: '{name} is beaten', nobody: 'They are beaten', finish: 'Finish', spare: 'Spare', closer: 'Spare: step closer',
  all: 'Their life is over. You get {things}.', nothing: 'Their life is over. They own nothing you lack.', best: 'They live. You get {thing}.', remember: 'They live. People remember that.',
  beaten: 'You are beaten', winner: 'The winner', waits: '{name} decides. Leave now and your life is over.', heard: 'They heard you.', tap: 'Tap anything to beg.', press: 'Press anything to beg.',
};

// ------------------------------------------------------------------------------------------------
// What is said about what has just happened in a fight, see news.js

/** In the arena, at the place where it happened. */
export const CALLS = {
  clean: 'Clean!', guard: 'Guard broken!', counter: 'Counter!', shave: 'Close shave!', clonk: 'Clonk!', through: 'Straight through!', back: 'In the back!', winded: 'Winded!',
  arm: 'Armless!', leg: 'Legless!', loose: 'Bandage off!', patched: 'Patched up', gear: '{gear} gone!', dropped: 'Dropped it!', disarmed: 'Disarmed!', stoop: 'Bending down!', hyped: 'Hyped!',
};
/** Said by whoever lies beaten, one after the other. */
export const PLEAS = ['Please!', 'Allow it!', 'I have work tomorrow!', 'You win, you win!', 'My mum is waiting!'];
/** The announcer, one after the other: at the first one down, and at every head. */
export const FIRST = ['First blood!', 'It is kicking off!', 'Bit rude!'];
export const BEHEADED = ['Lost your head, bruv?', 'Heads up!', 'Fresh trim!', 'Little bit off the top!', 'Head gone!'];

/** What the picture beside a name in the feed stands for. Everything else is a weapon, and has its name. */
export const ENDS = {
  thames: 'The river', road: 'The road', fall: 'A long way down', nicked: 'The feds', bled: 'Bled out', train: 'The train', hand: 'The clock', sign: 'The low bridge', kick: 'A boot', spared: 'Spared',
};
/** How it ended, where the picture does not say it. */
export const HOW = {
  bled: 'Bled out', from: 'Bled out: {where}', heart: 'Through the heart', brain: 'Through the head', cold: 'Out cold', park: 'Home run', head: 'Head gone', spared: 'Spared', away: 'Got away',
  last: 'The last straw', gone: 'gone', all: 'All over', own: 'Own work',
};
/** Lines across the screen: [what, and below it]. */
export const BANNERS = {
  'train-soon': ['Stand clear', 'A train is coming'], 'bridge-soon': ['Mind the gap', 'The bridge is opening'], 'sign-soon': ['Low bridge', 'Change buses or duck'], hands: ['Mind the hands', 'Jump them'],
  feds: ['Feds!', 'Get to the middle'], beaten: ['{loser} is beaten', '{winner} decides'], spared: ['Spared', '{winner} let you live'], away: ['You got away', 'Nobody made up their mind'],
  home: ['Spared', '{loser} walks home'], none: ['Nobody left', 'No point for that one'], mine: ['Yours', 'That is your round'], theirs: ['{winner}', 'takes the round'], match: ['{winner}', 'takes the match'],
  stop: ['{stop}', 'This stop: {weapon}'], fell: ['{stop}', 'Back a stop: {weapon}'],
  // One Life: nobody takes a round, somebody comes through the night
  let: ['You made it', 'You let {loser} go'], finished: ['You made it', '{loser} is finished'], bus: ['You made it', 'Home before the night bus'], lighter: ['Spared', 'You live, one thing lighter'],
  over: ['Finished', 'This life is over'], night: ['{winner}', 'comes through the night'], nobody: ['Nobody left', 'Everybody goes home'],
};
export const GO = { fight: 'FIGHT', feds: 'Feds!', win: 'You win!', wins: '{winner} wins!' };
/** The hospital chart of whoever has lost. */
export const CHART = { title: 'A&E, E21 General', sub: 'Worst first. Take a seat.', end: 'Good as new by the next round. The night shift works wonders.' };
