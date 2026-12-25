# For every helper of the streets
`CLAUDE.md` in the repo says what the owner wants and in which order: it is binding. Then read `docs/STREETS.md` (plan and contract, all of it) and `shared/town.js` (the map).
The owner, word for word, newest last:
- "I like to think of it more as like a rough map like Camden where people can walk around, talk ect join gang. Go to the shop to upgrade / buy weapons, creative ways to make
  money, upgrade their "storage" which could be a bando house"
- "I want the game to also have like a "status" thing where people want to chase the high of being the best and they get unique things to show off for it. Make it tie into the
  game nicely and not an obvious thing, so people chase after it and want to grind to get it"
- earlier: "I don't want the game to be turn based." / "It should all look well put together and not buggy." / "Rememebr this all HAS to work with Roblox" / "With not needing to be played on
  a super high end system. So optimisation and efficiency is also a high priority" / "Okay nothin ridiculous like a rocket lol." / "Why are the tests still with the realistic models it should be
  with the ones we are actually going to use" (so: every picture shows the characters really used) / "mainly for PC, but playable on mobile too".
(scratchpad = `/tmp/claude-0/s/151705309153/scratchpad`)

- Several helpers work side by side in the main folder `/home/user/volleyball-game`. **Change only the files your task names.** What another one owns you may read, never write; if you need something there,
  say so in your report under "connect". **Every file on disk must load at any moment**: write a new file completely before anybody imports it, and make small safe edits.
- Where the contract leaves a gap, decide sensibly, write the decision into your part of `docs/STREETS.md` only if your task says so, otherwise into your report.
- `shared/` is translated to Luau for Roblox: no browser, no Node, no timers, no Math.random, no dates, no class inheritance, no regular expressions except trivial ones, no rest elements in
  destructuring, no spread of long lists into calls, whole-number loop steps, no arrays with null holes walked with for-of, never do sums with or compare `undefined`, no name that is both a method of a class and a function
  in a plain object, never rely on the order of the keys of an object (use lists). New files go into `MODULES` in `tools/roblox/translate.mjs`. `node tools/roblox/check.mjs` (about 18 s) proves both languages play alike.
- **Four cores for everybody.** Commands with a time limit of 60 s; no more than two heavy processes at once; long measurements split into parts of a minute; test suites split up and run side by side. One browser at a
  time per helper, small pictures (deviceScaleFactor 1) for yourself. Leave no servers or browsers running, stop only what you started yourself (by its process id).
- Chromium with Playwright is there (`require('playwright')`), software graphics: slow. Wait for something definite, not for seconds. `tools/shot.mjs` and `tools/scratch/snap.mjs <page> out.png w h dpr limit` take pictures of pages.
- No git commands that change anything: the lead commits. No model names, no names of people, no em dashes, no emoji; British spelling, plain words, comments say why and not what. No real brands, gangs, people or
  postcodes; no drugs, alcohol, smoking or bets; respect for faith (`docs/THEME.md`). No dependencies, no downloads.
- `node tools/town.mjs <folder> [names]` takes pictures of the town (8 s). Look at your own pictures as a harsh critic would: put them beside what the game already has (the estate, the kebab shop) and beside what the task asks for, list what is wrong, mend it, look again. "It renders" is not "it is good".
- Save what works as you go: you can be cut off at any time. Scratch files in `scratchpad/town/<your task>/`.
- Finish with the structured report: what is done, how it was checked (numbers), what is open (honestly), what the lead has to connect.

**Newest of all (12:34): "This doesn't need to be multiplayer anymore as it's going to be hosted on Roblox" and "And Roblox controls multiplayer servers".** The page is the workshop for one person among bots; nothing in it connects people; what one sees or presses must have its way to Roblox (`CLAUDE.md`, "Roblox rules"; `scratchpad/town/NEWS.md`).

**Newest wishes of the owner (12:05): an arena where one can challenge people, safe zones and PvP zones, blows that look real, and a clothes store with roadman and noughties street wear and balaclavas. Read `scratchpad/town/NEWS.md` and the sections "Safe, road, Cage", "The Cage" and "Clothes" of `docs/STREETS.md`: they are part of your task wherever they touch it.**
