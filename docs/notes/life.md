===== life
## done
One Life now works on the page from the first visit to the certificate, alone and with others.
- Book (client/life.js, key `life`): `out` is saved the moment a night begins (1) and when my fighter lies on the floor (2). The room's `news` settles it once, and over lives are buried with who and how. A reload mid-night is charged and told once. If the room (node server.js) kept our place, the page goes straight back into the fight and nothing is charged. If the place was given away, the price is shown.
- Leave during a night says the cost first ('costs your best thing: the Stab Vest', or the whole life when beaten).
- Title: One Life first and biggest, with the character in what they really own; one sentence for newcomers. Below it friends, practice, learn to fight, name, options.
- Getting ready: three cards with numbers from the data (first press tries it on, second takes it), 'Next time', what I own by slot, upgrades, and who waits tonight, where and with what. In a room it lists the other players instead, and works in the lobby and straight after a night.
- Morning after: won / spared / hospital / nobody won, with pictures of gains and losses, what became of the others, and Rep. A life that is over gets a quiet certificate with the best life and the last ones.
- Lobby: what is at stake in short, nights and weapon beside each player; armour, weapon and target rules hidden in this mode.
- Real pictures of the armour pieces (client/life-shots.js). Newcomers start as somebody from CAST.
- Title, lobby and results now have a calm dark look in client/life.css; tape, brick and comic borders are gone.
- Alone on the street and out for the night: after 3 seconds the other bots are sent home, so nobody has to watch them fight it out.
## checked
All with Playwright in software rendering at quality=low, no real GPU or phone. Night endings were forced through the room (sim.kill / sim.spare), not fought out by hand.
- Alone: first visit, pick, go out, finish, next night, spare; spared by them (sword gone); Thames; finished, certificate, reload (buried once); reload in a fight; walking out by button; reload on the floor; blocked storage; keyboard only (Enter, Tab, Esc). All passed.
- Two pages in one room over server/app.js (the code behind server.js): picks reach room and book, both `out`, winner takes everything, dressing after the match, second night, reload in the fight and on the floor returns to the place unpaid, line cut until the room gave the place away and the price is told. All passed, but not every two-page part was run again after the last small CSS and text edits.
- New test/book.test.js: 6 of 6 pass. The existing tests that touch client, room or life pass.
- Screenshots looked at: 1920x1080 (title, getting ready), 1366x768, 844x390, 667x375 (title, getting ready) and 390x844.
- Not tested: a guest over the room code (WebRTC), or frame cost. The only per-frame work added is a few comparisons.
## open
Mistakes and gaps in shared/ (not touched):
1. shared/room.js #hostSays 'stop': a host can call off a One Life night and pay nothing. The page now blocks it, a changed page would not. Proposal: ignore `stop` while settings.mode is 'life' and match.phase is FIGHT.
2. shared/room.js, street: when the only person is out, the bots fight on. The page works round it with `unbot`, so a bot may drop dead 3 seconds later. Better: end the night in Room#step once the person's seat.fate is set.
3. offerOf(life, 1): once somebody owns things, 'Next time' can repeat something on offer now (seen with Main Character), because owned things are skipped and the windows overlap. Harmless, but odd.
4. Walking out in the countdown costs the best thing on the page (as the task says) but nothing in Match.leave.

On the page:
- On a very slow machine the event of the last blow can arrive too late; the certificate then says 'Finished, by Zara' without how.
- Two tabs of one browser share one book: opening a second tab during a night charges the first.
- A guest who joined by room code and reloads has to type the code again. Within 20 seconds they get their place back, but the price is shown first.
- On small phones with many weapons the wardrobe scrolls; the main button always stays visible.
- The pause board (sheets.js) still shows 'End the match' during One Life; it opens the walk-out board. See connect.
- Portraits are small and dark in the frame (client/render/portrait.js, not mine).
## connect
Nothing is needed for it to run; my small changes in main.js, ui.js, index.html and parade.js are in.

Recommended, client/ui/sheets.js, pauseSheet (file of `desk`), so that no button promises what One Life does not allow:
  ui.isHost && ui.room && !ui.life.out && item('plain', 'End the match', ...)

Proposal, shared/room.js #hostSays, first line of the 'stop' branch:
  if (this.settings.mode === 'life' && this.match?.phase === PHASE.FIGHT) return;
## files
/home/user/volleyball-game/client/life.js
/home/user/volleyball-game/client/life-shots.js
/home/user/volleyball-game/client/life.css
/home/user/volleyball-game/client/ui/life-ready.js
/home/user/volleyball-game/client/ui/life-morning.js
/home/user/volleyball-game/client/ui/life-leave.js
/home/user/volleyball-game/client/ui/life-words.js
/home/user/volleyball-game/client/ui/title.js
/home/user/volleyball-game/client/ui/lobby.js
/home/user/volleyball-game/client/ui/results.js
/home/user/volleyball-game/client/ui/store.js
/home/user/volleyball-game/client/net/session.js
/home/user/volleyball-game/client/parade.js
/home/user/volleyball-game/client/main.js
/home/user/volleyball-game/client/ui.js
/home/user/volleyball-game/index.html
/home/user/volleyball-game/test/book.test.js
## pictures
/tmp/claude-0/s/151705309153/scratchpad/lifeui/pc-ready-look.png
/tmp/claude-0/s/151705309153/scratchpad/lifeui/pc-title-rich.png
/tmp/claude-0/s/151705309153/scratchpad/lifeui/pp-over.png
