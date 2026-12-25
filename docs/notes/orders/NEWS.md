# News from the lead, 12:40 UTC: the owner has decided where the game lives. This rules over older words in your task
"This doesn't need to be multiplayer anymore as it's going to be hosted on Roblox" and "And Roblox controls multiplayer servers".
- The page is the workshop now: **one person among bots**. No Wi-Fi, codes, QR, second browser, typing chat, lists of people to mute. Do not write or test any of it.
- The rules in `shared/` still know many people: on Roblox's servers they run for everybody who is there.
- Everything one sees or presses needs its way to Roblox, so: **what a screen says is worked out once as plain data in `shared/boards.js` and drawn twice** (`docs/STREETS.md`, "Screens: worked out once, drawn twice"), and camera, lock, aiming, walking mode, passers-by and fox are pure sums without a browser that the translator can take
  (rules for such code: your COMMON file). Talking: set lines and gestures only; whoever wants to type uses the chat of Roblox.

# News from the lead, 12:10 UTC: two new wishes of the owner. They hold for everybody who works on the streets
"There should also be an arena in Camden where the fights happens and you can challenge people. There should be safe zones. PvP zones ect. There should be a big emphasis on the animations looking realistic though, like when knife meets flesh or bat breaks arm ect."
"Also there should be a clothes store where you can buy clothes with money. Look into London road men street wear, chav street wear, balaclavas, and then implement them"

**The map has changed already** (`shared/town.js`, tests green): `SAFE` is now a list of large zones (High Street with the station, Old Stables, round the Cage), `zoneAt(x, y, z)` says `'safe'`, `'road'` or `'cage'`; `CAGE` has `corners` and `steps`; `PLACES` has three new ones: `cage` (kind `cage`, keeper Lollipop Pat, the
referee), `vintage` and `bally` (kind `garms`: clothes); `PARTS_OF_TOWN[].wall.by` says how one gets a wall: `paint` (four of them, as planned), `cage` (High Street: shows whoever holds the Cage), `most` (Old Stables: the crew with the most painted walls). `docs/STREETS.md` has the rules under "Safe, road, Cage", "The Cage" and "Clothes".

## For `rules`
1. **Safe** counts everywhere in `SAFE`, not only at the station: weapon stays in the coat (drawing is refused: `tell` why), nobody hurts anybody. But a fight comes along: whoever gave or took a blow in the last 10 s is not safe yet, and neither may they do business. A weapon that is out when one walks in goes away by itself after that.
   Coming out of a bando or arriving at the station: nobody can hurt you for 3 s unless you draw. Rooms under the street are always safe.
2. **The Cage and calling people out** are written by another helper in `shared/cage.js` (pure rules: list, bout, purse, champion). You only leave the doors open for it: `peace(a, b)` goes through one method of `Streets`; floored in the Cage is asked there first; `ask` hands `call`, `answer`, `step`, `leave` on to `this.cage` if there is one; `town` has room for
   `cage`, `mine` for `call` and `wanted`. Bots can be told to go somewhere and to accept a fight (`wander`).
3. **Clothes** are written by another helper in `shared/wear.js` (table, prices, outfits). You leave room in the save: `wardrobe` (list) and `outfit` (list of small numbers), both fitted by functions of that file once it is there; clothes one wears are carried, those in the wardrobe are at home. `norf` sells clothes as well as armour.
If you are already past these places in your work, do not turn everything round: say in your report where they have to be connected.

## For `high` and `homes`
NORF is the clothes store: coats, tracksuits and shoes in the windows, a big mirror, armour only in a corner. Old Stables: the stall `jackets` is "2004 Called" (check caps, velour, white trackies, gold hoops), the stall `caps` is "Bally Good" (balaclavas, beanies, caps, bucket hats on heads of wire). The Cage is the arena of the town now: new boxes `steps` (three steps to watch from) and
four `mast` (floodlights at the corners); another helper draws both and dresses the Cage, `homes` draws the fence and the ground in it as planned. The wall on the High Street shows the champion of the Cage: `tell({ walls: { high: { name, color, look } } })` as for the others.
Safe streets are bright, warm and have cameras on poles with a small yellow sign; the road is darker, lamps flicker or are broken, no cameras. One should feel the border.
