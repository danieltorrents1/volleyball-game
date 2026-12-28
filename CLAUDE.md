# London Simulator

3D ragdoll fighting game on today's London streets, made for **Roblox**: a permadeath MMO. Roblox runs the servers and brings the players together.
The web page in here is the workshop: one person against bots, to try, see and tune everything quickly. It connects nobody.
Read this file first. It is the only one you always need; the table below says what else to read, and when.

## What the owner wants

Check every change against this list. If two points clash, the higher one wins.

1. **It HAS to work on Roblox: that is where it will be hosted.** Never build anything that cannot go there, and bring its way there along with it. See "Roblox rules" below.
2. **Efficient.** It must run well on an ordinary PC, not only on a high-end one. Optimisation is a feature: keep to the budgets
   below, measure before and after, and never ship something slower without saying so. No mirrored ground and no
   puddles: frame rate comes first, and every surface looks its picture up once.
3. **PC first**: mouse and keyboard, big screen. Phones must stay playable (touch).
4. **Skill, never luck, and in real time.** Everybody moves, strikes, blocks and dodges at the same moment; never anything turn based, no waiting
   for one's go. Timing, aim, distance, reading the other player. No random damage, no random loot, no random crits.
   Movements are slow enough to react to and fast enough not to bore.
5. **Simple people, real fighting.** The characters keep the look of the first version: big heads, plain colours, street clothes
   (tracksuits, puffers). It ports to Roblox and runs fast, so no realistic faces or photo skins. What they do is realistic: how they
   move and hold a weapon, clean cuts, blood, full human anatomy under the skin. No ink outlines, no comic stars or splats.
   London is Indian, Muslim and Somali too: it shows in the characters, their names and the streets, proudly and with respect. What people
   wear for their faith is never knocked off, torn or joked about; no religious symbols, writing or places; nobody's origin says how strong or good they are.
6. **Well put together, never buggy.** Hands really hold the weapon, blows have weight, feet stand still, nothing clips, jitters or pops. The moment of contact matters most:
   a knife goes into flesh and is held by it, a bat stops at the bone and the arm bends where it breaks, the body gives way where it was hit.
7. **Choices with a price.** Lose the arm and the weapon falls with it; picking it up means bending down with your back open.
   One Life mode: lose and you lose your things, unless the winner spares you.
8. **A long grind that gives an edge, never the win.** Everybody can train their body, get better with a weapon and look after their gear, for
   hundreds of hours. Nothing one can earn makes a blow harder, quicker to come or longer: it only changes what fighting costs.
   Measured: everything maxed out wins about 6 in 10 against an equal newcomer, and loses to somebody one level better. Every weapon is a
   way of fighting of its own (`style` in `shared/weapons.js`), and none is better: on average each wins 45 to 55% against all others.
   Only what one could really meet on a London street, nothing ridiculous.
9. **An open district, not a menu.** The heart of the game is a rough map like Camden: walk about, talk, join a crew, buy and mend weapons in real
   shops, earn money in clever ways, do up a bando to keep things in, buy clothes. Safe streets and road, clearly told apart, and an arena, the Cage, where one calls people out.
   Plan and contract: `docs/STREETS.md`.
10. **Status, never explained.** Everybody should want to be the best and to be seen to be: unique things to show off (the fox, the statue, a street
   name, clean trainers). The town shows it, no number does, and none of it makes anybody stronger.
11. **Cheap to pick up again.** Docs are short, true and up to date, so that a new session can go on where the last one stopped.

## Roblox rules

- **No servers, joining, chat or saving of our own**: Roblox has them (`Players`, remote events, `TextChatService`, DataStores). What is ours: the rules that run on
  its server, and what each player sees and presses.
- What a screen says is worked out once, in `shared/`, as plain data, and drawn twice: by the page and by `tools/roblox/place/`. Camera and aiming are pure sums that get translated too.
- Game logic lives in `shared/` only: no browser, no Node, no timers, no `Math.random`, no dates. `tools/roblox/` translates it to Luau and
  `node tools/roblox/check.mjs` proves that both play the same fight. Run it after every change in `shared/`.
- Whatever can be seen must exist as a mesh with baked textures: at most 20,000 triangles per mesh, 4 bones per vertex, textures up to
  1024 px. A look that needs its own shader needs a plain version too, because Roblox has no custom shaders.
- Realistic blood means the "Restricted" label (18+) on Roblox, so gore has levels, and the game must be good at every level.
- Things a player can lose are earned by playing, never bought.

## Budgets

| | ordinary PC (integrated graphics, 1080p) | good PC | phone |
|---|---|---|---|
| frame rate | 60 | 60 and up | 30 to 60 |
| triangles in view | 250,000 | 700,000 | 120,000 |
| draw calls | 150 | 250 | 100 |

Simulation: under 2 ms per step with eight fighters. Network on Roblox: under 25 kB/s per player. Quality adjusts itself to the machine.

## Commands

```
node server.js                     play it in the browser, alone against bots
node --test test/*.test.js         all tests (split them up and run the parts side by side, it is quicker)
node tools/smoke.mjs [folder]      does the page really run? Title, a fight, One Life (before every push of the page)
node tools/trials/monkey.mjs 1 6    somebody who presses everything everywhere for six minutes; beside it a whole evening, fights all over town and more (first line of each)
node tools/roblox/check.mjs        the game logic in Luau against the same in JavaScript
node tools/roblox/place.mjs London.rbxlx --town   writes the place for Roblox Studio with the streets, without --town a fight at once (docs/ROBLOX.md, "The first evening";
                                   "Roblox on Windows" and "Roblox on Mac" do all of it with a double click: tools/roblox/evening.mjs)
node tools/trials/roblox.mjs 1 4     two people, one with a mouse and one with thumbs, who press everything in the streets for four minutes, on our stand-in for Roblox
node tools/roblox/town.mjs         packs the town anew for Roblox after it looks different in the page (2 minutes, needs Playwright)
node tools/tourney.mjs             bots fight bots: is it fair, does skill win?
node tools/balance.mjs             every weapon against every other one
node tools/cost.mjs                what one frame costs: before and after every change of the drawing (--page: what our scripts cost in a fight)
node tools/shot.mjs <page> out.png picture of a page or test bench
node tools/people/build.mjs        makes the people and their clothes anew after a change in tools/people/ (4 minutes; --only puffer,face-nan)
```
Once on a new computer: `npm install --prefix tools/roblox` for everything in `tools/roblox/`, and Playwright (`npm install -g playwright`, then `npx playwright install chromium`)
for whatever takes pictures. The game itself needs only Node.

## Where things are

- `shared/` the game itself: physics, fighters, weapons, injuries, maps, matches, rooms. Everything here goes to Roblox.
- `client/` the page: `render/` 3D, `ui/` screens, `audio/`, input. `server.js` hands it to the browser.
- `tools/roblox/` the way to Roblox: translator, proof, place file. `tools/` test benches, bots' tournament. `test/` tests. `docs/` details.

| read this | when |
|---|---|
| `docs/STATUS.md` | always, right after this file: what is done, half done and next |
| `docs/OPEN.md` | the part you are about to touch: what is still open there, and what we learned the hard way |
| `docs/STREETS.md` | before touching the open district: map, shops, jobs, crews, bando, status |
| `docs/ROBLOX.md` | before touching anything that has to be ported, and for the port itself |
| `docs/ROBLOX-BUILD.md` | before the first hour in Studio: how an AI gets into it, what to try first, what is decided, the order of work |
| `docs/MMO.md` | servers, saving, fairness and safety once strangers play |
| `docs/BALANCE.md` | before changing any number of a weapon, armour, stamina or the grind |
| `README.md` | how to start it |

## Rules for working here

- British spelling, plain words, comments say why. No emoji, no em dashes. No real brands, gangs, people or postcodes; no drugs or alcohol.
- No dependencies at run time: three.js is in `client/vendor/`. Relative URLs only, so that the game also runs from a sub-folder.
- Models and textures from elsewhere only with a licence that allows it (CC0, CC BY); list them with their source in the README.
- Commit small, push often. Run the tests that cover what you changed before each commit.
