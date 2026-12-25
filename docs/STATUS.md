# Status: read this after CLAUDE.md

Last worked on 25 December 2026. Branch `claude/amazing-planck-f77q3c`. Everything below is in this repository.

**Decided on 25 December 2026: the game is hosted on Roblox, which runs the servers and brings people together. The page is a workshop for one person among bots.** Playing together over Wi-Fi is being taken out of the page; the last version
that had it (server, phones by QR code, joining by code) is commit `56f0d2a`.

## Done
- **The fight** (`shared/`): physics, blocking, parrying, dodging, boxing, 13 weapons with a style of their own, injuries, losing limbs and weapons. Held and swung as in reality
  (`docs/HOLDS.md`). Every weapon wins 43 to 55% against all others, every set of armour 44 to 54%; the better player wins; six arenas in which the place hardly ever kills anybody by itself.
- **One Life**: lose everything or be let go. **Lessons** with Big Kev. **The grind** (`shared/grind.js`): body, knowing a weapon, looking after gear, Graft; its screens come with those of the streets (gym, garage).
- All of `shared/` plays the same in Luau (`node tools/roblox/check.mjs`).
- **The characters**: all 18, with cuts, wounds, blood, bandages and armour on the new bodies. **The page**: PC controls, settings, help, X-ray at bad injuries, chart of the body.
- **The map of the open district** with safe streets, road and the Cage (`shared/town.js`), and the frame its drawing hangs in (`client/render/arenas/town*.js`; pictures: `node tools/town.mjs <folder>`).

## In the middle of
What each part is to become, word for word as the helpers got it: `docs/notes/orders/<name>.md` ("scratchpad" there was a temporary folder that no longer exists). A part is finished when `git log` says so.

| part | order | what |
|---|---|---|
| **Roblox** | `port` | a command that writes a place file: a double click opens it in Studio, Play starts the fight |
| | `models` | the real people and weapons in that file, posed by `shared/figure.js` (step 3 of `docs/ROBLOX-BUILD.md`, which is the plan for everything after it) |
| The streets | `feet`, then `eyes` | walking with the weapon in the coat; free camera, controls, signs for safe and road |
| | `rules`, then `panels` | shops, jobs, bando, crews, word, talk (`shared/streets.js` and others); what their screens say (`shared/boards.js`) and the page's way of drawing it |
| | `high`, `homes`, then `crowd` | drawing Camlock; passers-by, keepers, fox, onlookers at the Cage |
| | `cage` | calling people out, the arena, borders between safe and road |
| | `wear`, then `tailor` | clothes: research, table; clothes one can put on and mix |
| Blows that look real | `bodies`, `films`, `react`, `flesh`, `judge` | knife is held by flesh, bat stops at bone, broken limbs bend, the body answers where it was hit |
| The page for one | `solo` | joining, hosting, codes and the room server go; a delay like that of Roblox can be tried |

After that: `play` (somebody plays all of it hard and mends it).

## Next
- The whole game on Roblox: real models, the town, screens, sounds, saving, step by step after `docs/ROBLOX-BUILD.md`.
- Balance again after every change of a weapon: `node tools/balance.mjs` (45 to 55% on average for each; the park railing is weakest now with 43 to 46).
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
5. For Roblox: install Roblox Studio, log in, and let Claude Code into it (three clicks, `docs/ROBLOX-BUILD.md`, first section). From then on Claude can open the game in Studio, play it, take pictures of it and mend it by itself.
