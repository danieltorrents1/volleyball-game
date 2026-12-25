# The streets: the open district

Plan and contract. The owner's words: "a rough map like Camden where people can walk around, talk, join gangs. Go to the shop to upgrade or buy
weapons, creative ways to make money, upgrade their storage, which could be a bando house" and "a status thing where people want to chase the high of
being the best and they get unique things to show off for it. Make it tie into the game nicely and not an obvious thing, so people chase after it and
want to grind to get it". This is the main mode of the game and what goes to Roblox as an MMO (`docs/MMO.md`: servers, saving, safety).

## In ten lines
1. **Camlock, NW12**: high street, canal and lock, market, railway arches, wharf, flats, Boarded Row. 104 x 84 m, all of it one place without loading.
2. Everybody walks about with the weapon **put away**: free camera, arms down, faster on their feet. A click draws it, and the fight we have begins.
3. **What you carry is at stake, what is at home is safe.** Home is a bando, a boarded-up house one does up: door, shelves, bed, bench, weights, sofa.
4. **Ps** (money) come from jobs of skill: hot doners against the clock, trolleys out of the canal, trainers bought low and sold high, people with a price
   on their head, murals. Nothing with luck, bets, drugs or robbing shops in it.
5. Ps buy weapons, armour, food, repairs and everything for the bando. **Graft** (what hard work teaches) makes the body fitter at the gym (`shared/grind.js`).
6. **Crews**: found one, ask people in, wear one colour, share a bando, paint your mural on a wall of each part of town.
7. **Beaten** means 6 seconds on the floor. The winner **lets you go** (takes your Ps, you keep your things, and people like them for it) or **finishes** you
   (takes everything you carry; that life is over: body and Graft gone). House, stash and crew stay.
8. **Your name** is what nobody can take off you, and what everybody is after: see "Status". The game never explains it. People notice.
9. Real time, always. Nobody waits for a turn, no fight is moved to another place, and shops do not stop the world.
10. All rules are in `shared/` and run in Luau. The page only draws and asks.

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
| **The fox** | One real fox lives in Camlock and trots at the heels of **one** person. Whoever floors that person in a fair fight has the fox from then on | Nan has it on the first day |
| **The statue** | On the plinth in the middle of the market stands a bronze fox, until somebody has kept the fox longer than anybody before: then it is them, in bronze, in their clothes, with their weapon, the fox beside them | everybody meets at the statue |

Street names (`shared/word.js`), each with a record counted over fair fights only: the Ghost (blows dodged in a row), the Wall (parries in a row without being
cut), Lefty (won after losing the right arm), Hands (won with bare hands), the Gent (let go in a row), Lazarus (won with under 15 blood), Hot Wheels (best doner run), the
Skipper (trolleys in one life), Top Boy or Top Girl is **not** one of them (real slang of real crews). A record is kept by the town, not by the person.

**Fair fight**: both had a weapon out or fists up when the first blow counted, nobody else hurt either of them in the last 15 s, not the same two again and again
(`again` in grind.js).

## Fighting in the open
- `Fighter.away`: the weapon is in the coat. Walks with arms down, 5.4 m/s at a jog, 1.7 at a stroll (stick half way, or Shift held). Turns where it walks. No guard, no strike.
- **Draw**: click, or key `X`; 0.35 s in which one can step aside but neither guard nor strike. Everybody near hears it. **Put away**: `X` again, by itself after 8 s
  without an enemy with a weapon out within 14 m. Not within 1.5 s of a blow.
- Outside everybody can hurt everybody, except: own crew; anybody within `safe` of a counter or in the station; anybody new to town (first 3 minutes, until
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
| **Murals** | crews only: 5 s at a wall, both hands busy. Each brings 6 Ps a minute into the crew's tin until somebody paints over it | |
| **The ring** (Big Kev) | later: boxing for a purse, bare hands, nobody dies | |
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

### Room messages
To the host `{ m: 'do', a, ... }`: `use { place }` (step through a door, sleep, tip the trolley, paint, pick up the bag), `buy { thing }`, `sell { thing }`, `eat { n }`, `mend { thing }`, `train { what }`, `trade { n }` (minus = sell),
`wear { kit, weapon }`, `put { thing }`, `take { thing }`, `tin { n }` (minus = out), `up { what }`, `job { key }` (null = drop it), `crew { name: [i, j], color }`, `ask { id }`, `join { id }`, `quit`, `say { text }`, `line { i }`.
To one player `{ m: 'mine', save, at, job, load, crewAsk }` after every change; `{ m: 'tell', k, ... }` for a short message (`k` = a key of `TELLS` in `client/ui/streets-words.js`).
To all `{ m: 'town', ... }` when it changes, at most twice a second: `crews, walls, prices, trouble, sunk, bags, fox, statue, names, people: [{ id, crew, clean, walk, part, nick }]`; `{ m: 'talk', id, text }` or `{ m: 'talk', id, line }`.

### The save: `newStreet()`, `fitStreet(v)` in `shared/trade.js`
`{ v: 1, life, cash, tin, stash (bits of THINGS), care of the stash, pairs, shelfPairs, house: [door, shelves, bed, bench, weights, sofa], crew: null or { key, name, color, own }, word, run, clean, fox (seconds kept), age (minutes played), stats }`.
`life` is a life as in One Life (`shared/life.js`: body, skill, graft, things and their care, kit, weapon), so that `train`, `gain`, `lose`, `wear`, `fitLife` are shared. The web page keeps it on the device, Roblox in a DataStore.
The town itself remembers `{ v: 1, records, statue, walls }`: the host keeps it (`Room` gets `keep: { load, save }`).

### The page
Snapshots carry a new bit `away`; whoever is more than 45 m off is left out of the packet for that player. `client/street/`: `walk.js` (free camera with walls, drawing and putting away), `prompts`, `sheets`, `phone` (map, jobs, crew, things), `chat`,
`crowd.js` (passers-by and keepers: only drawn, their places follow from the clock), `fox.js`. The town: `client/render/arenas/town*.js`, `tell(state)` for what changes.

## Order of building
1. Map (done). 2. Put away, walk, camera, controls. 3. Rules: saves, shops, jobs, bando, crews, word. 4. Drawing. 5. Screens, phone, chat. 6. Crowd, fox, statue. 7. Playing it, measuring it, mending it.
Later: the ring, busking, traffic, a second district, revenge as a letter, weekly statue across all servers.

## Rules one must not break
No real gangs, brands, places of worship, drugs, bets. No luck in anything that pays or hurts. Nobody can be robbed of what is at home. Nothing sold for real money that helps in a fight. On Roblox all talking goes through its own chat
(`TextChatService`), and what people type is never stored.
