# Status: read this after CLAUDE.md

Last worked on 26 December 2026. Branch `claude/amazing-planck-f77q3c`. Everything below is in this repository.

**Decided on 25 December 2026: the game is hosted on Roblox, which runs the servers and brings people together. The page is a workshop for one person among bots.** The last version of the page that could be played
together over Wi-Fi is commit `56f0d2a`.

## Done
- **The fight** (`shared/`): physics, blocking, parrying, dodging, boxing, 13 weapons with a style of their own, injuries, losing limbs and weapons. Held and swung as in reality
  (`docs/HOLDS.md`). Every weapon wins 46 to 55% against all others, every set of armour 44 to 54%; the better player wins; six arenas in which the place hardly ever kills anybody by itself.
- **One Life**: lose everything or be let go. **Lessons** with Big Kev. **The grind** (`shared/grind.js`): body, knowing a weapon, looking after gear, Graft; its screens come with those of the streets (gym, garage).
- All of `shared/` plays the same in Luau (`node tools/roblox/check.mjs`).
- **The characters**: all 18, with cuts, wounds, blood, bandages and armour on the new bodies, in three sizes for near, further away and far (`tools/people/`; `test/fit.test.js` lays every jacket over every pair of trousers). **The page**: PC controls, settings, help, X-ray at bad injuries, chart of the body.
- **The streets, as rules** (`shared/{town,streets,trade,jobs,crews,cage,wander,word}.js`, contract `docs/STREETS.md`): sixteen people with a flat each, shops, jobs, crews, safe streets and road, calling people out at the
  Cage, a town that remembers who did what. A step with 16 people stays under 1 ms. Bots live there. **Walking** with the weapon in the coat (`shared/gait.js`): kerbs, steps, corners, posts, one another.
- **Clothes** (`shared/wear.js`, `docs/CLOTHES.md`): puffers, tracksuits, balaclavas and the noughties, researched; every piece is a file of its own in `client/assets/wear/` and can be mixed (`tools/wear.html` shows all).
- **Quick to draw**: no reflections on the ground, one look at the texture per point; about a third of the work it was before (`node tools/cost.mjs`, High Street with everybody in it: high 177 ms and 71,600 triangles, medium 127, low 68, on the test machine without a graphics card).
- **The way to Roblox Studio**: `node tools/roblox/place.mjs London.rbxlx` writes a place that opens with a double click and shows the fight with the real people and weapons (`docs/ROBLOX.md`, "The first evening"). Tried on a stand-in for Roblox, and read without a
  complaint by the library Rojo uses, against the names of Roblox version 0.751; never yet opened in Studio.
- **Camlock on Roblox** (`--town`) can be played from the title to the end of a life: arrive, walk and look, boards, signs, weapon out, fight, be floored, go on, with mouse, thumbs or gamepad (`place/street.luau`, `test/street.test.js`).
  Wounds, blood and bruises of the page are painted on people there too (`place/wounds.luau`), and whoever kept the fox longest stands in bronze by the lock. The server of the streets for sixteen players (`place/camlock.luau`, attacked in `test/camlock.test.js`: lies, floods, pulled plugs), **saving that neither loses nor doubles a thing** (`place/keep.luau`, 68 attacks).
  The whole town as meshes: `tools/roblox/town.mjs` packs what the page draws, `place/scenery.luau` builds it, `place/shows.luau` and `place/homes.luau` change in it what people do: gates, the board of the Cage, crews' walls, the
  plinth, the fronts of the houses, everything one has bought for one's room, with one's own weapons on the rack and clothes on the rail. All boards are drawn (`place/boards.luau`).
- **The people of Camlock**, in the page and on Roblox: passers-by who step aside, keepers at their counters, onlookers at the Cage, the fox, a dark spot under everybody (`client/street/extras.js`, `place/passers.luau`; `node tools/town.mjs <folder>` takes pictures).
  Clothes one has bought are worn on Roblox as well and seen in the mirror of the shop (`tools/roblox/tailor.mjs`, `place/{tailor,glass}.luau`).
- **What a screen says is worked out once** for page and Roblox: the fight (`shared/hud.js`), what has just happened (`shared/news.js`), the boards of the streets (`shared/boards.js`).
- **Sound on Roblox**: five recordings of everything our code makes, a player for them, echo by place, music and an announcer with a British voice (`tools/roblox/sounds.mjs`, `place/sounds.luau`). After a change in
  `client/audio/{sounds,tunes}.js` make them anew (`node tools/roblox/sounds.mjs`), or `test/sounds.test.js` says so.
- **Blows that look real, the basis**: the weapon stays in the wound, stops at the bone or slides off; bones bend where they break; the body gives way where it was hit (`shared/{contact,landing,fall}.js`).
- **The page for one** with a delay like that of Roblox, to try it (`?line=80,30,2`, or in the options).

## In the middle of
What each part is to become, word for word as the helpers got it: `docs/notes/orders/<name>.md` (the older orders of the same name say more) ("scratchpad" there was a temporary folder that no longer exists). A part is finished when `git log` says so.

| part | order | what |
|---|---|---|
| **Roblox** | `now-stroll` | the player's side of the streets is there, with a cover until the town stands and choosing who one is on the title; now played through: calling somebody out, crews, the pages of the phone |
| | `now-passers` | everybody walks, stands and sells; now trainers that show how clean they are, and clothes of their own for passers-by |
| The streets | `now-eyes` | camera, controls and signs, done; now tried in every corner of the town and mended |
| | `now-panels` | the screens of the streets, done on both sides; now played through and mended |
| Blows that look real | `now-contact`, then `judge` | wounds that open, blood, sound of contact; then somebody else judges every picture harshly and mends |

After that: `play` (somebody plays all of it hard and mends it).

## Next
- The whole game on Roblox, step by step after `docs/ROBLOX-BUILD.md`: first in Studio with the list "Try first", then publish the models, then play it with friends.
- Balance again after every change of a weapon: `node tools/balance.mjs` (45 to 55% on average for each; on 26 December all twelve lay within it, knife 46% and pistol 55% at the edges, `docs/BALANCE.md`).
- Sounds for newer events (punches, slip, beg, spare, stoop). First aid by touch and gamepad have not been tried.
- Speed with eight fighters on an ordinary PC against the budgets in CLAUDE.md. Never tried: a real graphics card, real phones, sound by ear, Roblox Studio.
- Theme and red lines: `docs/THEME.md`.

## Small faults that are known
- One Life: when the only person is out, the bots fight on in `shared/room.js` (the page sends them home with `unbot`); the certificate says only "Finished, by X" if the last event comes late on a very slow machine; two tabs share one life;
  `offerOf(life, 1)` can repeat something that is on offer now.
- A new picture quality needs a restart of the page (button "Use it now"). Some help pages scroll at 1366 x 768. The wardrobe scrolls on small phones.
- `VALUE` in `shared/bots.js` still ranks axe and sword highest, though all weapons are level. Bots choose their armour in `Bot.kitFor` without much thought.
- Never tried: changing the enemy with wheel and Q/Tab against a person, the prompt for first aid, a real gamepad.

## Onto your own PC
1. Install Node 22 and Git. 2. `git clone -b claude/amazing-planck-f77q3c https://github.com/danieltorrents1/volleyball-game`
3. In the folder: `node server.js`, or double-click `Play on Windows.bat`. 4. Open Claude Code there and say "read CLAUDE.md and docs/STATUS.md and go on".
5. For Roblox: `npm install --prefix tools/roblox` (once), install Roblox Studio, log in, and let Claude Code into it (three clicks, `docs/ROBLOX-BUILD.md`, first section). From then on Claude can open the game in Studio, play it, take pictures of it and mend it by itself.
