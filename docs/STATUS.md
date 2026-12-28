# Status: read this after CLAUDE.md

Last worked on 28 December 2026. Branch `claude/amazing-planck-f77q3c`. Everything below is in this repository; nothing is half done in it.

**Decided on 25 December 2026: the game is hosted on Roblox, which runs the servers and brings people together. The page is a workshop for one person among bots.** The last version of the page that could be played
together over Wi-Fi is commit `56f0d2a`.

**The next step is Roblox Studio.** Nobody has opened the place there yet: everything about it was tried on a strict stand-in and read against the official pages. "The first evening" in `docs/ROBLOX.md`.

## Done
- **The fight** (`shared/`): physics, blocking, parrying, dodging, boxing, 13 weapons with a style of their own, injuries, losing limbs and weapons. Held and swung as in reality (`docs/HOLDS.md`).
  Every weapon wins 46 to 55% against all others, every set of armour 44 to 54%; the better player wins; six arenas in which the place hardly ever kills anybody by itself (`docs/BALANCE.md`).
- **Blows that look real** (`shared/{contact,strike,landing,touch,fall,wounds}.js`): the weapon stays in the wound, stops at the bone or slides off; bones bend where they break and hang there; a cut tendon opens
  the hand; the body gives way where it was hit; punches land with a straight arm. Somebody who did not know the code judged every scene harshly; what is left of that list is in `docs/OPEN.md`.
- **One Life**: lose everything or be let go. **Lessons** with Big Kev. **The grind** (`shared/grind.js`): body, knowing a weapon, looking after gear, Graft; its screens are in the gym and the garage.
- **The people** (`tools/people/`): 18 of them, with cuts, wounds, blood, bandages and armour, in three sizes for near, further away and far. **Clothes** (`shared/wear.js`, `docs/CLOTHES.md`): puffers, tracksuits, balaclavas and the
  noughties, bought in a shop with a mirror; every piece is a file of its own and can be mixed (`tools/wear.html` shows all, `test/fit.test.js` lays every jacket over every pair of trousers).
- **The streets** (`shared/{town,streets,trade,jobs,crews,cage,wander,word,gait}.js`, contract `docs/STREETS.md`): sixteen people with a flat each, shops, jobs, crews, safe streets and road, calling people out at the Cage, a town that
  remembers who did what. Bots live there; passers-by, keepers, onlookers and the fox besides (`client/street/extras.js`).
- **What a screen says is worked out once** for page and Roblox: the fight (`shared/hud.js`), what has just happened (`shared/news.js`), the boards of the streets (`shared/boards.js`).
- **Quick to draw**: no reflections, one look at the texture per point, about a third of the work it was before (`node tools/cost.mjs`: High Street with everybody in it 71,600 triangles).
- **The same game in Luau**: `node tools/roblox/check.mjs` compares seventeen things bit by bit.
- **The fight on Roblox** (`place.mjs`): title, countdown, rounds, real people and weapons, wounds, sounds, touch and gamepad.
- **Camlock on Roblox** (`place.mjs --town`): the whole town as meshes, walking, shops, talk, jobs, crews, the Cage, one's own bando, the statue, one's clothes, from the title to the end of a life, for sixteen on one server
  (`place/camlock.luau`, attacked in `test/camlock.test.js`: lies, floods, pulled plugs). **Saving that neither loses nor doubles a thing** (`place/keep.luau`, 68 attacks).
- **Sound on Roblox**: five recordings of everything our code makes, a player for them, echo by place, music, an announcer with a British voice (`tools/roblox/sounds.mjs`, `place/sounds.luau`).
- **One double click** from the folder to Studio: `Roblox on Windows.bat`, `Roblox on Mac.command` (`tools/roblox/evening.mjs`). Half a minute later the game writes into Studio's Output how it runs there
  (`place/report.luau`): that block is the first thing an AI needs.
- **The way to a published place** (`evening.mjs --publish`, `place/publish.luau`): every mesh and picture uploaded once, then the place is 4 MB of numbers. Rehearsed on the stand-in from end to end, wounds, lamplight and all.

## Next
1. Open the place in Studio, read its report in the Output, and mend what is different there: the list "Try first in Studio" in `docs/ROBLOX-BUILD.md`.
2. Upload the people, the weapons and the town with one command (`node tools/roblox/evening.mjs --publish`), the five sounds by hand, then publish the place, private at first, and play it with friends (`docs/ROBLOX-BUILD.md`, "Publishing"; `docs/MMO.md`). The command itself says
   whether Roblox keeps bones and colours. After that the clothes from the shops: they are not seen in a published place yet, how to do it stands there too.
3. Speed against the budgets in CLAUDE.md on a real PC and a real phone.
4. What is left in `docs/OPEN.md`: first the blow, then Roblox.
After every change of a weapon: `node tools/balance.mjs` (45 to 55% on average for each).

## Small faults that are known
- One Life in the page: when the only person is out, the bots fight on in `shared/room.js` (the page sends them home with `unbot`); the certificate says only "Finished, by X" if the last event comes late on a very slow machine; two tabs share one life;
  `offerOf(life, 1)` can repeat something that is on offer now.
- A new picture quality needs a restart of the page (button "Use it now"). Some help pages scroll at 1366 x 768. The wardrobe scrolls on small phones.
- `VALUE` in `shared/bots.js` still ranks axe and sword highest, though all weapons are level. Bots choose their armour in `Bot.kitFor` without much thought.
- Never tried: changing the enemy with wheel and Q/Tab against a person, first aid by touch, a real gamepad.

## Onto your own PC
**Only to see it:** Roblox Studio, and a double click on `Roblox on Windows` (`docs/ROBLOX.md`, "The first evening").
**To go on with it**, with VS Code and Claude in it. The folder on the PC is the master copy and GitHub its safe; Roblox stores and runs what is built from it, so nothing is written in Studio by hand.
1. Programs, in PowerShell: `winget install -e --id Git.Git --source winget`, the same with `OpenJS.NodeJS.LTS` and `Microsoft.VisualStudioCode`. Then Roblox Studio (https://create.roblox.com/docs/studio/setup): open it once, sign in.
2. Say to Claude in VS Code: "Clone https://github.com/danieltorrents1/volleyball-game, branch claude/amazing-planck-f77q3c, into dev/london-simulator in my user folder and open it in its own window." Not onto the Desktop: OneDrive often
   keeps that one, and gets in the way of Git. If a window asks you to sign in to GitHub, do it there: a private repository wants that once.
3. Was Node.js installed while VS Code was open? Close all its windows once and open the folder again, or it does not find it. Then "Install" when VS Code offers two extensions. F5 plays the page, Ctrl+Shift+B writes the place and opens it in Studio, F1 "Tasks: Run Task" has the tests (all in `.vscode/`).
4. In Studio: "Assistant" at the right end of the bar at the top, "...", "Manage MCP Servers", switch on "Enable Studio as MCP server". Claude knows the way there from `.mcp.json` and asks once whether it may
   (on a Mac choose Claude Code there under "Quick connect" instead).
5. A new conversation with Claude in that window: "Read CLAUDE.md, docs/STATUS.md and docs/ROBLOX-BUILD.md. London.rbxlx is open in Studio and you are connected to it: play it and mend what is different there."
   A green light under "Manage MCP Servers" says that the connection stands. From then on Claude opens the game there, plays it, takes pictures of it and mends it by itself.
The same with the Claude program (https://claude.com/download) in place of VS Code: its "Code" tab, "Open folder...".

Is there already a folder out of a ZIP, with changes of your own in it? In that folder: `git init -b claude/amazing-planck-f77q3c`, `git remote add origin https://github.com/danieltorrents1/volleyball-game`,
`git fetch origin claude/amazing-planck-f77q3c`, `git reset origin/claude/amazing-planck-f77q3c`, `git branch -u origin/claude/amazing-planck-f77q3c`. What you have changed stays.
