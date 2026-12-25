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
The arena of the town: a football cage with floodlights, steps to watch from, a board with names, and Lollipop Pat, who has stopped traffic for forty years and now stops fights. Rules: `shared/cage.js`.
- **Call somebody out**: anybody, anywhere, bots too: stand near them, Grab, "Call out". They say yes or no within 15 s. Then both have 60 s to walk to the Cage; everybody hears of it and can follow. Who does not turn up, bottled it, and the town hears of that as well.
- **Step up** at the gate: the next fight against whoever steps up too, or against whoever holds the Cage. One of the regulars always does if nobody else will: eight of them, each with a weapon and a manner of their own; the good ones only fight somebody they have heard of.
- **Three kinds.** *Hands only*: weapons and armour go into Pat's bucket, boxing. *Straight*: with what one carries, over when one is floored, nobody dies, nothing is lost. *For keeps*: as on the road, the winner lets go or finishes. Both have to agree to the kind.
- Both start fit and rested whatever they came with, and get their own wounds back afterwards if it was not for keeps. Gates shut, three seconds, whistle. Over the fence nobody can help or hurt. 120 s, then both are out and get nothing.
- **The purse** comes from the gate, never from the two: the more people stand and watch and the better known the two are, the more; the loser gets a third of it. The same two again and again: less each time. No bets, no stakes.
- **Winner stays on.** Wins in a row are counted against people who are not much weaker. Whoever beats the holder or gets a longer row **holds the Cage**: the board says their name, the floodlights take their colour, and the wall on the High Street, which everybody sees who arrives, shows
  their face until somebody beats them. The page never explains it.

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
Prices and pay live in `shared/trade.js` in one table each. Work pays 40 to 60 Ps a minute for somebody who knows the town, twice that for the very best.

| what | how | pay |
|---|---|---|
| **Hot doners** (Organ Doner) | a bag, an address from `DOORS` in order, a clock. The food cools and is shaken by every leap and blow. Floored: the bag lies there and anybody can deliver it | 20 to 55 |
| **Trolleys** (canal to Basko) | wade in, Grab: push it home (slow, no weapon in hand). They sink again at fixed times | 18 each |
| **Trainers** (Lace Up and Kicks and Mortar) | both stalls' prices swing on a timetable of their own and move with every pair bought or sold; carry at most 4 pairs | what one makes of it |
| **Trouble** (the notice board) | somebody from out of town walks a known round with a weapon out and a price on their head, a new one every 3 minutes | 40 to 160 |
| **Murals** | crews only: 5 s at one of the four walls on the road, both hands busy. Each brings 6 Ps a minute into the crew's tin until somebody paints over it. Most walls: the one in Old Stables as well | |
| **The Cage** | see above | 15 to 120 |
| **Busking** (by the lock) | later: a game of rhythm on a dhol | |

Loot: whoever finishes somebody takes Ps, weapon and armour; what does not fit on them is flogged on the spot for a third. One carries one piece per slot, one weapon in the hand
and one in the coat. Quid Pro Quo buys anything for half.

## The bando
Eight in Boarded Row (`BANDOS` in `shared/town.js`), one for each person or crew, given out on arrival. Press Grab at the door: inside is a room under the street.

| what | levels | does |
|---|---|---|
| Door | 0 to 3 | boards, wood, steel, steel with a camera: more Ps in the tin (150, 600, 2,500, 10,000) |
| Shelves | 0 to 4 | places for things: 2, 4, 7, 11, 16. What is there hangs on the wall for all to see |
| Bed | 0 to 3 | how long it takes to sleep off all wounds: 40, 25, 15, 8 s |
| Bench | 0 to 3 | repairs at home, up to Sorted, Solid, Mint, a fifth cheaper than at the garage |
| Weights | 0 to 3 | training at home, 5, 10, 15% less Graft than at the gym |
| Sofa | 0 to 3 | crew of 2, 3, 4, 5 |

From outside one sees how far it is: boards, then curtains and light, a painted door, a lamp, plants. Everything together costs about 15,000 Ps.

## Map
`shared/town.js`: boxes, `PLACES` (counters, doors), `BANDOS`, `ROOM`, `STALLS`, `ARCHES`, `HOUSES`, `CARS`, `LAMPS`, `DOORS`, `SUNK`, `PARTS_OF_TOWN` (each with a wall), `WAYS` (net of paths),
`ROUNDS` (what passers-by walk), `CANAL`. `test/town.test.js` walks every way. Change the map there and everything follows. Names are invented; the look is Camden's: loud shop
fronts with giant things on them, brick, iron, water, wires with lamps, rain on asphalt at dusk.

## Contract
### `shared/streets.js`: `class Streets`
Hosted by `Room` instead of `Match` when `settings.mode === 'streets'`, with the same outside: `sim, mode, phase (always FIGHT), clock, round, map 'town', next, version, events, birds [], seats, winner,
awards, news (null), stops []`; `join(seat)`, `leave(id)`, `seat(id)`, `owner(body)`, `step()`. Seats: `{ id, team (number of the crew, or -1), bot, input, body, score, stats, save, face }`. People come and go at any time.
- `ask(id, msg)`: what somebody wants, see below; answers nothing, but changes the world or puts a reason into the post.
- `post`: list of `{ to: id or -1 for all, msg }`, emptied and sent by the room after every step.

### Messages
On Roblox they go through remote events, in the page straight to the room in the same page. To the rules `{ m: 'do', a, ... }`: `use { place }` (step through a door, sleep, tip the trolley, paint, pick up the bag), `buy { thing }`, `sell { thing }`, `eat { n }`, `mend { thing }`, `train { what }`, `trade { n }` (minus = sell),
`wear { kit, weapon }`, `dress { outfit }`, `put { thing }`, `take { thing }`, `tin { n }` (minus = out), `up { what }`, `job { key }` (null = drop it), `crew { name: [i, j], color }`, `ask { id }`, `join { id }`, `quit`, `line { i }` (one of the set lines; whoever wants to type uses the chat of Roblox); `call { id, kind }`, `answer { yes }`, `step { kind }`, `leave` (the Cage; kind = 0 hands, 1 straight, 2 for keeps).
To one player `{ m: 'mine', save, at, job, load, crewAsk, call: null or { by, name, kind, left }, wanted: null or { with, kind, left } }` after every change; `{ m: 'tell', k, ... }` for a short message (`k` = a key of `TELLS` in `client/ui/streets-words.js`).
To all `{ m: 'town', ... }` when it changes, at most twice a second: `crews, walls, prices, trouble, sunk, bags, fox, statue, names, people: [{ id, crew, clean, walk, part, nick, outfit }], cage: { on: null or { a, b, kind, left }, list: [{ a, b, kind }], champ: null or { id, name, run, look, color }, shut }`; `{ m: 'talk', id, line }`.

### The save: `newStreet()`, `fitStreet(v)` in `shared/trade.js`
`{ v: 1, life, cash, tin, stash (bits of THINGS), care of the stash, pairs, shelfPairs, house: [door, shelves, bed, bench, weights, sofa], wardrobe: [pieces], outfit: [ten small numbers], crew: null or { key, name, color, own }, word, run, clean, fox (seconds kept), age (minutes played), stats }`.
`life` is a life as in One Life (`shared/life.js`: body, skill, graft, things and their care, kit, weapon), so that `train`, `gain`, `lose`, `wear`, `fitLife` are shared. The web page keeps it on the device, Roblox in a DataStore.
The town itself remembers `{ v: 1, records, statue, walls }` (`keep: { load, save }`; on Roblox a DataStore).

### Screens: worked out once, drawn twice
`shared/boards.js` works out what a screen says, as plain data. `client/street/boards.js` draws it with HTML, `tools/roblox/place/boards.luau` with ScreenGuis. The drawers know no words, prices or conditions.
- `boardOf(see, at)`: a board or null. `see = { mine, town, me: { x, y, z, away }, news, t }`: what this player's side knows. `at = { key, tab, pick }`: what they have opened; only buttons change it.
- Board `{ key, where: 'side' | 'low' | 'middle' | 'top', title, note, face: null or { hat, color, skin }, tabs: [Button], items: [Item], foot: [Button] }`.
- Item `{ kind, name, note, icon, value, list, buttons: [Button] }`; kind `head`, `text`, `row`, `bar` (value 0 to 1), `curve` (list of 0 to 1), `mirror` (list = outfit), `map` (list of `{ x, z, sign, name }`). Nothing is ever missing: '' or null or [] instead.
- Button `{ text, sign, key, main, why, act }`: a `why` that is not '' greys it out and is shown. `act`: `{ say: message }` to the rules, `{ open: at }`, or `{ close: true }`. Icon `{ kind: 'thing' | 'body' | 'wear' | 'food' | 'sign' | 'face', id, color }`.
- `signsOf(see, view)`: what stands in the world, `[{ x, y, z, sign, key, text, far }]`: a name over a head, "E Eat", the way to a job. `linesOf(...)`: the one line at the top. All words are in `shared/words.js`.

### Seen by one player
Snapshots carry a new bit `away`; whoever is more than 45 m off is left out of the packet for that player. Without a browser, so that Roblox gets them through the translator: `client/camera.js`, `lock.js`, `pilot.js`, `client/street/walk.js` (free camera with walls, when is it a walk
and when a fight), `shared/crowd.js` (passers-by and keepers: where they are and what they do follows from the clock), `shared/fox.js`. The page draws: `client/street/`, and the town with `client/render/arenas/town*.js`, `tell(state)` for what changes.

## Order of building
1. Map (done). 2. Put away, walk, camera, controls. 3. Rules: saves, shops, jobs, bando, crews, word. 4. Drawing. 5. Screens and phone. 6. Crowd, fox, statue. 7. Playing it, measuring it, mending it. Each with its way to Roblox (`docs/ROBLOX.md`).
Later: busking, limited drops of clothes, traffic, a second district, revenge as a letter, weekly statue across all servers.

## Rules one must not break
No real gangs, brands, places of worship, drugs, bets. No luck in anything that pays or hurts. Nobody can be robbed of what is at home. Nothing sold for real money that helps in a fight. On Roblox all talking goes through its own chat
(`TextChatService`), and what people type is never stored.
