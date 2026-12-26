# The streets: the open district

Plan and contract. The owner's words: "a rough map like Camden where people can walk around, talk, join gangs. Go to the shop to upgrade or buy
weapons, creative ways to make money, upgrade their storage, which could be a bando house" and "a status thing where people want to chase the high of
being the best and they get unique things to show off for it. Make it tie into the game nicely and not an obvious thing, so people chase after it and
want to grind to get it". Then: "an arena in Camden where the fights happens and you can challenge people. There should be safe zones, PvP zones" and "a
clothes store where you can buy clothes with money: road men street wear, chav street wear, balaclavas". This is the main mode of the game and what goes to Roblox as an MMO (`docs/MMO.md`: servers, saving, safety).

## In ten lines
1. **Camlock, NW12**: high street, canal and lock, market, railway arches, wharf, flats, Boarded Row. 104 x 84 m, all of it one place without loading.
2. Everybody walks about with the weapon **put away**: free camera, arms down, faster on their feet. A click draws it, and the fight we have begins.
   Some streets are **safe**, the rest is **road**, and in **the Cage** those fight who called each other out.
3. **What you carry is at stake, what is at home is safe.** Home is a bando, a boarded-up house one does up: door, shelves, bed, bench, weights, sofa.
4. **Ps** (money) come from jobs of skill: hot doners against the clock, trolleys out of the canal, trainers bought low and sold high, people with a price
   on their head, murals. Nothing with luck, bets, drugs or robbing shops in it.
5. Ps buy weapons, armour, food, repairs, everything for the bando, and **clothes**, which make nobody stronger and everybody look round. **Graft** (what hard work teaches) makes the body fitter at the gym (`shared/grind.js`).
6. **Crews**: found one, ask people in, wear one colour, share a bando, paint your mural on a wall of each part of town.
7. **Beaten** means 6 seconds on the floor. The winner **lets you go** (takes your Ps, you keep your things, and people like them for it) or **finishes** you
   (takes everything you carry; that life is over: body and Graft gone). House, stash and crew stay.
8. **Your name** is what nobody can take off you, and what everybody is after: see "Status". The game never explains it. People notice.
9. Real time, always. Nobody waits for a turn, no fight is moved to another place, and shops do not stop the world.
10. All rules are in `shared/` and run in Luau on Roblox's servers. In the page one walks about alone among bots; it is there to try things out. Both only draw and ask.

## Status: how the town says who is the best
Never a number, a bar or a rank on the screen, never an explanation in the help. One sees it on others, wonders, asks around, and wants it.
Behind it is `word`, a hidden number that only fair fights move (as in chess: beating somebody with a name brings much, a beginner nothing, losing costs).
It stays when a life is over. Nothing of this makes anybody stronger, and nothing can be bought.

| sign | who has it | how one finds out |
|---|---|---|
| **Clean trainers** | Everybody's trainers start scuffed. Fair wins clean them; five in a row without being floored: spotless; ten: a gold lace tip, twenty: gold soles. Floored once: filthy | "You can tell a lot from somebody's trainers," says Hodan at Lace Up |
| **The nod** | Shopkeepers greet by name, passers-by turn their heads, step aside, nod | it just happens |
| **The walk** | From a certain word on people walk differently: four walks, one after the other | one sees it from afar |
| **A street name** | The town gives it for *how* somebody fights: `Jay "the Ghost"`. Each exists **once**: whoever beats the record takes it over | a line on the notice board: "They say Priya is the Ghost now" |
| **The portrait** | A mural in a part of town shows the face and colours of whoever painted it for their crew | one walks past it |
| **The Cage** | Whoever holds it: name on the board, floodlights in their colour, their face on the wall of the High Street | everybody who arrives sees it |
| **Garms** | Coats that cost a week's work, and coats that were somebody's | somebody walks past in one |
| **The fox** | One real fox lives in Camlock and trots at the heels of **one** person. Whoever floors that person in a fair fight has the fox from then on | Nan has it on the first day |
| **The statue** | On the plinth in the middle of the market stands a bronze fox, until somebody has kept the fox longer than anybody before: then it is them, in bronze, in their clothes, with their weapon, the fox beside them | everybody meets at the statue |

Street names (`shared/word.js`), each with a record counted over fair fights only: the Ghost (blows dodged in a row), the Wall (parries in a row without being
cut), Lefty (won after losing the right arm), Hands (won with bare hands), the Gent (let go in a row), Lazarus (won with under 15 blood), Hot Wheels (best doner run), the
Skipper (trolleys in one life), Top Boy or Top Girl is **not** one of them (real slang of real crews). A record is kept by the town, not by the person.

**Fair fight**: both had a weapon out or fists up when the first blow counted, nobody else hurt either of them in the last 15 s, not the same two again and again
(`again` in grind.js).

## Safe, road, Cage
`zoneAt(x, y, z)` in `shared/town.js` says which.

| | where | what counts |
|---|---|---|
| **Safe** | High Street with the station, Old Stables, round the Cage, 2.4 m round every counter, inside every bando | Weapons stay in the coat, nobody can hurt anybody: here one shops, talks, shows off, watches. But a fight comes along: whoever gave or took a blow in the last 10 s is not safe yet and gets no service |
| **Road** | everything else, two thirds of the map: Bridge End, the canal, the Wharf, the yard of the Flats, Boarded Row | Anybody can start on anybody. The work that pays, the walls and one's own front door are here |
| **The Cage** | the football cage at the Flats | Only the two who called each other out, see below |

One must never have to guess: safe streets are bright and warm, with cameras on poles and a small yellow sign at every border; on the road lamps flicker and there are no cameras. Crossing over shows one line for two seconds ("SAFE:
weapons stay in the coat" in green, "ON ROAD: anybody can start on you" in red), a small sign stays beside one's own health, and the map on the phone has the same colours. Coming out of a bando or the station: 3 s nobody can hurt you, unless you draw.

## The Cage
The arena of the town: a football cage with floodlights, steps to watch from, a board with names, and Lollipop Pat, who has stopped traffic for forty years and now stops fights. Rules: `shared/cage.js`; every number (`RING`), every sentence (`SAYS`), corners, gates and purse: `shared/ring.js`; the eight regulars: `shared/regulars.js`.
- **Call somebody out**: anybody, anywhere, bots too: stand near them, Grab, "Call out". They say yes or no within 15 s. Then both have 60 s to walk to the Cage; everybody hears of it and can follow. Who does not turn up, bottled it, and the town hears of that as well.
- **Step up** at the gate: the next fight against whoever steps up too, or against whoever holds the Cage. One of the regulars always does if nobody else will: eight of them, each with a weapon and a manner of their own; the good ones only fight somebody they have heard of.
- **Three kinds.** *Hands only*: weapons and armour go into Pat's bucket, boxing. *Straight*: with what one carries, over when one is floored, nobody dies, nothing is lost. *For keeps*: as on the road, the winner lets go or finishes. Both have to agree to the kind.
- Both start fit and rested whatever they came with, and get their own wounds back afterwards if it was not for keeps. Gates shut, three seconds, whistle. Over the fence nobody can help or hurt. 120 s, then both are out and get nothing.
- **The purse** comes from the gate, never from the two: the more people stand and watch and the better known the two are, the more; the loser gets a third of it. The same two again and again: less each time. No bets, no stakes.
- **Winner stays on.** Wins in a row are counted against people who are not much weaker. Whoever beats the holder or gets a longer row **holds the Cage**: the board says their name, the floodlights take their colour, and the wall on the High Street, which everybody sees who arrives, shows
  their face until somebody beats them. The page never explains it.
- **First come, first served** at the gate, whatever kind of fight somebody is after; only two who have called each other out go before them, unless somebody has stood there for 120 s. Whoever has stayed on takes the next one who wants the same kind. If nobody does, a regular comes after 6 s (10 s
  after a win). For keeps no regular does: after 60 s one is off the list.
- **What is settled**: no, or no answer, twice: that person cannot ask again for five minutes; `alone` stops everybody asking. Nobody down after 120 s, or both at once: nothing for anybody. Giving up or leaving town is being beaten, without a Ps; before the whistle it is bottling it; for keeps there is no giving up. The same two within ten
  minutes: all of the purse, 60%, then nothing at all. What flies over the fence ends up in Pat's bucket. The Cage always has a holder: their row gets shorter by one with every no to somebody good enough, every draw and every ten minutes without a bout, and at nought Gurpreet has it back.
- **What one sees**: two boards, floodlights, a traffic light at each gate, gates that shut. What they show is worked out in `shared/scoreboard.js`, for the page (`client/render/arenas/town-cage*.js`) and for Roblox.
- **What a screen gets.** `mine.call`: null or `{ by, name, kind, left }`; `mine.wanted`: null or `{ with, name, kind, left }`; `mine.ring`: `{ up: null or { kind, want, stays, left (-1 = a fight before theirs) }, alone, row, proud: [regulars who do not fight them yet], won, lost, best, ps }`. `town.cage`:
  `{ on: null or { a: { id, name, color, run }, b, kind, phase: 'count' | 'fight' | 'over', left, won (0 or 1, -1 = nobody yet), crowd, purse, show }, list: [{ a, b (names), kind }], open: [{ id, name, kind, stays }], champ: { id, name, run, look, skin, color }, fence: [numbers of REGULARS, -1 = a gap], shut }`.
  Besides `call`, `answer`, `step` and `leave` a page may send `alone { yes }`, and `step { kind, who }` with the number of a regular. Event: `{ k: 'cage', p, what: 'called' | 'gates' | 'whistle' | 'over' | 'late' | 'champ', a, b, kind, ps }`.

## Clothes
`shared/wear.js`. Three places: **NORF** (coats, tracksuits, tech: what one wears on road today), **2004 Called** (the noughties: checks, velour, white trackies in white socks, gold), **Bally Good** (balaclavas, beanies, caps, bucket hats). Trainers at Kicks and Mortar too.
- An outfit is five pieces, each in one of its colours: head, top, legs, feet, one extra (bag, chain, hoops). Everybody starts with a plain set that cannot be lost. From 20 to 4,000 Ps. One tries things on in front of the mirror, with the camera going round.
- What one wears is carried, the rest hangs at home. Finished: the winner keeps the dearest piece as a trophy, and it remembers whose it was. The best coat in town is worth wearing only as long as nobody dares to take it off you.
- They make nobody stronger, quicker or harder to hit. **What people wear for their faith is free at every mirror, goes with everything, and is never lost, taken or sold.**
- Invented brands only (NORF, TWO BOB, BUBBLES, and new ones), no real logo, pattern or cut that belongs to somebody.

## Fighting in the open
- `Fighter.away`: the weapon is in the coat. Walks with arms down, 5.4 m/s at a jog, 1.7 at a stroll (stick half way, or Shift held). Turns where it walks. No guard, no strike.
- **Draw**: click, or key `X`; 0.35 s in which one can step aside but neither guard nor strike. Everybody near hears it. **Put away**: `X` again, by itself after 8 s
  without an enemy with a weapon out within 14 m. Not within 1.5 s of a blow.
- On the road everybody can hurt everybody, except: own crew; anybody within `safe` of a counter; anybody new to town (first 3 minutes, until
  they draw first or carry more than 150 Ps).
- **No stab in the back**: the first blow at somebody whose weapon is away does at most 12 and cuts nothing off; it draws their weapon for them and nobody can hurt them
  for 0.7 s. The attacker *started it*: that fight is never fair for them and brings no `word`.
- Floored and finished or let go as in One Life, by anybody who fought them in the last 20 s. With several against one the one on the floor can only be let go.
- After being finished: at home (or at the station) with a kitchen knife, 5 s later. Let go: up again with 35 blood, 10 s nobody can hurt them.
- Line lost within 20 s of a blow: the body stays for 20 s. Gone for good then: like being let go by nobody: the Ps are gone.
- Wounds stay until bandaged, eaten away (doner) or slept off at home. A lost arm grows back with a doner, as everywhere in this game.

## Money
Prices live in `shared/trade.js`, pay in `shared/jobs.js`. Measured with bodies that really run and push: hot doners 71 Ps a minute, trolleys 55, a trader who
reads the timetable 57. No kind of work is more than 1.5 times as good as another for whoever knows the town (`test/streets-economy.test.js`, `TELL=1` prints the sums).

| what | how | pay |
|---|---|---|
| **Hot doners** (Organ Doner) | a bag, an address from `DOORS` in order, a clock. The food cools and is shaken by every leap and blow. Floored: the bag lies there and anybody can deliver it | 14 to 28 half warm, 24 to 48 piping hot |
| **Trolleys** (canal to Basko) | wade in, Grab: push it home (slow, no weapon in hand). Eight of them; each is thrown back in every 4 minutes, at times of its own | 31 to 46, by the way to the rack |
| **Trainers** (Lace Up and Kicks and Mortar) | both stalls' prices swing on a timetable of their own and move with every pair bought or sold; carry at most 4 pairs | about 55 a minute for one, two share it, four spoil it for each other |
| **Trouble** (the notice board) | somebody from out of town walks a known round with a weapon out and a price on their head, a new one every 3 minutes | 35, 60, 95 or 140 |
| **Murals** | crews only: 5 s at one of the four walls on the road, both hands busy. Each brings 1 Ps every 15 s into the tins of the crew, in turn, until somebody paints over it. Most walls: the one in Old Stables as well. Whoever has not moved for 2 minutes gets nothing | 4 a minute each |
| **The Cage** | see above | 15 to 120 |
| **Busking** (by the lock) | later: a game of rhythm on a dhol | |

| how long it takes | a newcomer | knows the town | the very best |
|---|---|---|---|
| Ps a minute, always doing what pays best | 40 | 62 | 75 |
| the first weapon of one's own; one like the bat | 1 min; 2 min | 1 min; 2 min | 1 min; 1 min |
| a decent coat; the dearest one | 9 min; 1.7 h | 6 min; 64 min | 5 min; 53 min |
| the first step of everything in the bando; all of it (15,000 Ps) | 18 min; 6.2 h | 12 min; 4.0 h | 10 min; 3.3 h |

These are sums of work and nothing else. Assumed: a newcomer goes a third further than they need to and loses 4 s at every stop, whoever knows the town 5% and 1.2 s. Measured in 96 fights: with a decent weapon and a vest a newcomer
deals with 13 of 24 strangers who have a price on their heads, whoever knows the town with 16, the very best with 22. Food, repairs, clothes and lost fights cost as well: reckon with about 5 hours for a done-up bando. The one street name that
is work alone, the Skipper, takes 21 trolleys in one life, a quarter of an hour, the first time and longer every time somebody has beaten it; all others are a matter of skill, not of hours.
**Nobody gets rich by** standing about (no work moves by itself, walls pay nobody who sleeps), feeding a friend (Ps only change hands, a new life starts with none, `again` makes the same two worth less each time) or one
trick over and over (every doner goes to another address, every trolley has to sink again, every pair moves the price). `Streets.books` counts every Ps that comes into the world and goes out of it, by what for; the tests add them up.

Loot: whoever finishes somebody takes Ps, weapon and armour; what does not fit on them is flogged on the spot for a third. One carries one piece per slot, one weapon in the hand
and one in the coat. Quid Pro Quo buys anything for half.

## The bando
Eight houses in Boarded Row (`BANDOS` in `shared/town.js`), each cut into two flats (`ROOMS`): one for everybody, up to sixteen people, given out on arrival, first those behind a door of their own. Press Grab at the door: inside is a room
under the street, one's own or that of a mate. Whoever has had to do without gets the next one that falls free.

| what | levels | does |
|---|---|---|
| Door | 0 to 3 | boards, wood, steel, steel with a camera: more Ps in the tin (150, 600, 2,500, 10,000). 120, 600, 2,000 Ps |
| Shelves | 0 to 4 | places for things: 2, 4, 7, 11, 16. What is there hangs on the wall for all to see. 80, 320, 900, 2,200 Ps |
| Bed | 0 to 3 | how long it takes to sleep off all wounds: 40, 25, 15, 8 s. Nobody bleeds to death in their own bed. 100, 500, 1,600 Ps |
| Bench | 0 to 3 | repairs at home, up to Sorted, Solid, Mint, a fifth cheaper than at the garage. 180, 700, 1,800 Ps |
| Weights | 0 to 3 | training at home, 5, 10, 15% less Graft than at the gym. 150, 500, 1,350 Ps |
| Sofa | 0 to 3 | crew of 2, 3, 4, 5. 100, 500, 1,300 Ps |

From outside one sees how far it is, the better of the two flats: boards, then curtains and light, a painted door, a lamp, plants. Everything together costs about 15,000 Ps.

## Map
`shared/town.js`: boxes, `PLACES` (counters, doors), `BANDOS`, `ROOMS`, `ROOM` (what stands where in one), `STALLS`, `ARCHES`, `HOUSES`, `CARS`, `LAMPS`, `DOORS`, `SUNK`, `PARTS_OF_TOWN` (each with a wall), `WAYS` (net of paths),
`ROUNDS` (what passers-by walk), `CANAL`. `test/town.test.js` walks every way. Change the map there and everything follows. Names are invented; the look is Camden's: loud shop
fronts with giant things on them, brick, iron, water, wires with lamps, rain on asphalt at dusk.

## Contract
### `shared/streets.js`: `class Streets`
Hosted by `Room` instead of `Match` when `settings.mode === 'streets'` (page and tests; `test/street-room.test.js`), with the same outside: `sim, mode, phase (always FIGHT), clock, round, map 'town', next, version, events, birds [], seats, winner,
awards, news (null), stops []`; `join(seat)`, `leave(id)`, `seat(id)`, `owner(body)`, `step()`. Seats: `{ id, team (number of the crew, or -1), bot, input, body, score, stats, save, face }`. People come and go at any time.
- `ask(id, msg)`: what somebody wants, see below; answers nothing, but changes the world or puts a reason into the post.
- `post`: list of `{ to: id or -1 for all, msg }`, emptied and sent by whoever hosts after every step. `kept` goes up when the town has something new to remember: store `town` then.
- `goes(id)`: a line is dead. Not in a fight: gone at once. In one: the body stays for 20 s and can still be finished, `seat(id)` is null once they are gone. `comes(id)`: back in time. Numbers from 200 on belong to those who live there.

### Messages
On Roblox they go through remote events, in the page straight to the room in the same page. To the rules `{ m: 'do', a, ... }`: `use { place }` (step through a door, sleep, tip the trolley, paint, pick up the bag), `buy { thing }`, `sell { thing }`, `eat { n }`, `mend { thing }`, `train { what }`, `trade { n }` (minus = sell),
`wear { kit, weapon }`, `dress { outfit }`, `put { thing }`, `take { thing }`, `tin { n }` (minus = out), `up { what }`, `job { key }` (null = drop it), `crew { name: [i, j], color }`, `ask { id }`, `join { id }`, `quit`, `line { i }` (one of the set lines; whoever wants to type uses the chat of Roblox); `call { id, kind }`, `answer { yes }`, `step { kind }`, `leave` (the Cage; kind = 0 hands, 1 straight, 2 for keeps).
To one player `{ m: 'mine', save, at ('' or 'bando3'), home (number of their bando, 0 = none), job: null or { key, n, heat, secs, pay }, load: what is in their arms, rest: null or { what, secs }, crewAsk, call, wanted, ring }` after every change; `{ m: 'tell', k, ... }` for a short message: every `k` there is stands in `TOLD` (`shared/streets.js`), the sentences belong in `shared/words.js`; `{ m: 'saved', save }` from the room as they go home.
To all `{ m: 'town', has: [the fields in it], ... }` when it changes, at most twice a second and only what has changed; whoever arrives gets all of it, in two messages: `crews, walls, prices, van, trouble, sunk, bags, fox, statue, names, houses, people: [{ id, crew, clean, walk, part, home, load, nick, outfit }], cage` (see "The Cage"); `{ m: 'talk', id, line }` over a head.
Of `people` only those are in a message of whom there is something new, and `gone` has the numbers of those who have left (null = this is everybody): `newTalk()` and `catchUp(talk, msg)` in `shared/word.js` put together what one knows, on the page and on Roblox. Sixteen people going about their day are 300 letters a second for each; the longest message there can be has 3,800 (limit 4,000, `test/street-chaos.test.js`).

### The save: `newStreet()`, `fitStreet(v)` in `shared/trade.js`
`{ v: 1, life, broken (bits), cash, tin, stash (bits of THINGS), shelf (care of what is there), pairs, shelfPairs, paid, house: [door, shelves, bed, bench, weights, sofa], wardrobe: [pieces], outfit: [ten small numbers], crew: null or { key, name, color, own, with }, word, run, clean, marks, fair, fox (seconds kept), age (minutes in town), out (1 = in a fight, 2 = on the floor: whoever pulls the plug pays, `plugPulled`), stats }`. Anything without `v: 1` is read as a newcomer.
`life` is a life as in One Life (`shared/life.js`: body, skill, graft, things and their care, kit, weapon), so that `train`, `gain`, `lose`, `wear`, `fitLife` are shared. The web page keeps it on the device, Roblox in a DataStore.
The town itself remembers `{ v: 1, records, statue, walls, fox, kept, cage }` (`newTown`, `fitTown` in `shared/word.js`; in the page `new Room({ keep: { load, save } })`, on Roblox a DataStore).

### Screens: worked out once, drawn twice
`shared/boards.js` works out what a screen says, as plain data. The page draws it with HTML (`client/street/`), Roblox with ScreenGuis (`tools/roblox/place/`). The drawers know no words, prices or conditions.
- What one side knows: `see = newSee()`, then `meet(see, id, players)` (the room's list), `hear(see, msg)` (every `mine`, `town`, `tell`, `talk`), `frame(see, { me, near, t }, dt)` ten times a second (clocks run on between messages, a blow or a step away closes a board).
  `me = { x, y, z, yaw, away, floor, blood, lost, wounds, alive }`, `near` = the others in sight `[{ id, x, y, z, away, floor, alive }]`, x, y, z = the middle of the hips.
- What to draw: `boardsOf(see)` (none to two, never two in the same place), `linesOf(see)` (`{ key, where: 'corner' | 'task' | 'bout' | 'top', text, note, tone, value, icon }`), `signsOf(see)` (what stands in the world: `{ kind: 'name' | 'bubble' | 'use' | 'goal', key, x, y, z, text, note, color, tone, far }`).
- What is pressed: `press(see, act)`, `use(see)` (E), `flip(see, 'phone' | 'talk')`: each returns the message for the rules, or null.
- Board `{ key, where: 'side' | 'low' | 'middle', title, note, color, face: null or { hat, color, skin }, says, tabs: [Button], items: [Item], foot: [Button] }`.
- Item `{ kind, key, name, note, text, icon, value, list, tone, on, act, buttons }`; kind `head`, `text`, `row` (`list` = facts `{ name, text, than }`; `act` = pressing the row itself), `bar`, `curve` (list of 0 to 1, value = what one paid), `mirror` (list = outfit, value = how near), `map`
  (list of marks `{ x, z, sign, name, tone, yaw }` over the boxes of `PLAN`, `shared/phone.js`), `grid` (a heading and buttons side by side). Nothing is ever missing: '' or null or [] or -1 instead.
- Button `{ text, note, sign, key, color, main, on, why, act }`: a `why` that is not '' greys it out and is shown. `act`: `{ say: message }`, `{ open: { key, tab, pick } }`, `{ close: true }`, `{ go: place }` (the arrow points there), `{ look: { color } }`.
- Icon `{ kind: 'thing' | 'body' | 'wear' | 'food' | 'sign' | 'face', id, color, skin, wear }`. Who made what: `blocks.js` the pieces, `words.js` every sentence, `counters.js` shops, `indoors.js` the bando, `phone.js`, `meet.js` other people.
- Roblox's drawer: `tools/roblox/place/boards.luau` (`Boards.new(gui, hooks)`, then `draw(see)` ten times a second), its small pictures `boardart.luau` (written by `boardart.mjs`, again after a change in `client/street/pictures.js`).
  Look at it without Studio: `node tools/roblox/place/boards.mjs out.jpg --crop --scenes tools,phone`; `test/boards-place.test.js` proves that every word of the data is there, whole, and that everything can be pressed.

### Seen by one player
Snapshots carry a new bit `away`; whoever is more than 45 m off is left out of the packet for that player. Without a browser, so that Roblox gets them through the translator: `client/camera.js`, `lock.js`, `pilot.js`, `client/street/walk.js` (free camera with walls, when is it a walk
and when a fight), `shared/crowd.js` (passers-by and keepers: where they are and what they do follows from the clock), `shared/fox.js`. The page draws: `client/street/`, and the town with `client/render/arenas/town*.js`, `tell(state)` for what changes.

### Who lives there
Nobody plays them, nothing about them is sent, and nobody can hurt them: where they are follows from the clock and from what the town says anyway, so that everybody sees the same. Pure sums in `shared/`, proven alike in Luau (`folk` in `check.mjs`).
- `crowd.js`: 24 passers-by (`PASSERS`: look, clothes, way along `WAYS`, places to stop; a day has 240 s), 19 keepers, Pat. Whoever comes close is walked round, looked at and, with a street name, nodded to; from a drawn weapon within 9 m they hurry away.
- `onlookers.js`: up to ten come to the Cage for a bout, film, jump, look away when it gets nasty, clap for the winner and go home.
- `fox.js`: always where its person has walked, never through a wall; waits outside shops, runs from a fight and watches, sleeps on the sofa. When its person goes down it looks from one to the other and walks over to the winner: about 14 seconds.
- `client/street/extras.js`: which of them one player sees and hears, for the page and Roblox. `client/street/crowd.js` draws all of them as one mesh, `tools/roblox/place/passers.luau` as models.
- Lamps shine on people too (`Lamplight.on` in `town-frame.js`), and so do the floodlights during a bout; on Roblox lights do that. What one hears where: `client/audio/district.js`.
- Wherever the town stops something must stand: nobody bumps into a wall that cannot be seen.

## Order of building
1. Map (done). 2. Put away, walk, camera, controls. 3. Rules: saves, shops, jobs, bando, crews, word. 4. Drawing. 5. Screens and phone. 6. Crowd, fox, statue. 7. Playing it, measuring it, mending it. Each with its way to Roblox (`docs/ROBLOX.md`).
Later: busking, limited drops of clothes, traffic, a second district, revenge as a letter, weekly statue across all servers.

## Rules one must not break
No real gangs, brands, places of worship, drugs, bets. No luck in anything that pays or hurts. Nobody can be robbed of what is at home. Nothing sold for real money that helps in a fight. On Roblox all talking goes through its own chat
(`TextChatService`), and what people type is never stored.
