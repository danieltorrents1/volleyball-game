# Bringing London Simulator to Roblox

Everything that decides anything lives in `shared/` and knows nothing about browsers. A translator turns those files into Luau, the language of Roblox,
and a check proves that the result is the same game: it plays the same fights, careers, lives and packets in JavaScript and in real Luau and compares
every number, bit by bit. What the game is to become there: `docs/STREETS.md`; servers, saving, fairness, safety: `docs/MMO.md`.

```
npm install --prefix tools/roblox          once
node tools/roblox/check.mjs                "the same: ..." for every comparison, about 20 s; run it after every change in shared/
node tools/roblox/translate.mjs            writes the modules to tools/roblox/out/Shared
node tools/roblox/place.mjs London.rbxlx --town   writes the whole place, the streets; without --town a fight at once
```

This was tried with the Luau of Roblox outside of Roblox. **Nobody has run it inside Roblox Studio yet.** That is the next thing to do, and it takes one evening:

## The first evening
For somebody who has never opened Roblox Studio. Half an hour, most of it downloading (Studio is 600 MB). The file has been played on a strict stand-in for Roblox, never in Studio itself, so write down
whatever is different from what is said here.

1. **Install Studio**, free, for Windows or Mac: https://create.roblox.com/docs/studio/setup, "Download Studio", open the download, "Launch Studio", sign in with a Roblox account. Close it again.
2. **Start the game**, one way or the other. Both lay the sounds into Studio and open it:
   - You were given the parcel "London Simulator for Roblox": right-click the ZIP file, "Properties", tick "Unblock" if it is there, OK; right-click it again, "Extract All"; double-click **Start on Windows**.
     Nothing else has to be installed.
   - You have the whole project: install Node.js (https://nodejs.org, "Get Node.js", then "Windows Installer (.msi)") and double-click **Roblox on Windows** in its folder. It writes `London.rbxlx` anew (about a
     minute). After an update of Studio do it once more, or the game is silent.
   - On a Mac: **Start on Mac**, **Roblox on Mac**.
3. Studio shows **an empty world**. That is right: streets and people are only put together when the game runs.
4. **At the top left choose "Test" in the list beside the Play button and press Play** (F5). Shift+F5 stops it again. Studio may ask whether to save when you close it: no need.
5. "Putting the streets up ..." stands there for some seconds, then comes the title. Choose with the arrows who you are and click **STEP OUT**.
6. **Half a minute later the game has written down how it runs on your computer**: menu Window, **Output**, two blocks that begin with `LONDON SIMULATOR, how it runs`, one from the server and one from
   your machine. Copy both and give them to the AI that goes on with it: frames a second, draw calls, what came when, what Roblox refused. Three minutes later there are two more, those count for a fight.

**What you should see:** you stand in Camlock with 40 Ps and a kitchen knife in your coat. W A S D walk, the mouse looks round, E does what the sign in front of you says, M is the phone (map, work, crew,
your things), T says something, X takes the weapon out. A green sign means nobody can touch you, a red one that anybody can. Sixteen who live there walk about with you. For the first seconds windows are dark, and people
and weapons are made of plain blocks and balls; then the lights go on, and one after the other, without a jump, everybody turns into the real one. Houses that others have done up follow within half a minute. Esc opens the
menu of Roblox and sets the mouse free. To write to the others press `/`: the chat of Roblox opens at the top left.

**The fight alone:** "London, only the fight" in the parcel. Or open a command window in the folder of the project (Windows: open the folder, click into the address bar at the top, type `cmd`, Enter; Mac: open Terminal, type
`cd` and a space, drag the folder into the window, Enter) and type `node tools/roblox/evening.mjs --fight`; behind it, if you like, `--map` (estate, shop, bridge, tube, ben, bus, or `rotate` for a new one every round),
`--bots 5`, `--level` (0 Tourist, 1 Local, 2 Roadman, 3 Final Boss), `--arms` (all, blades, guns, fists), `--gore` (off, mild, real), `--px 256` (coarser pictures of the people, the file a third smaller),
`--people none --weapons none` (everybody out of plain parts). The title stands over four who already fight in a fenced court between flats in the evening, with the keys at the bottom left; click into the picture to join. The match begins
anew with you in it, seen from behind, against three: "3, 2, 1, FIGHT". At the top whom you fight, at the bottom yourself (red is blood, yellow is stamina), on the right who has won how many rounds. The mouse belongs to the
fight: a ring shows where you point, and next to it stands which part that is. W A S D walk, click stabs, drag slashes along your line, hold winds up, the right button blocks, Space dodges, E picks up, C is hype, Q the next
enemy. Who is out watches as a pigeon and is back in the next round. After three rounds won there is a button "Play again". A wall behind your back is left out of the picture on purpose: the camera stands behind it.

| what you see instead | what to do |
|---|---|
| Windows blocks "Start on Windows" or "Roblox on Windows" | It does so with whatever starts something and came as a download. "Windows protected your PC": "More info", "Run anyway". Is there no such button: right-click the ZIP file, "Properties", tick "Unblock", OK, unpack it anew. Or double-click `London.rbxlx` itself (Windows may only write "London"): then only the sounds are missing |
| Studio does not open the file | Does its name end in `.rbxlx`? Try File, Open from File. If it is still refused, keep the exact words: that is a fault in `tools/roblox/place.mjs` |
| `npm` or `node` is not known | Install Node.js (https://nodejs.org) and open a new command window |
| "npm.ps1 cannot be loaded because running scripts is disabled" | That window is PowerShell: type `npm.cmd` instead of `npm` |
| "Two helpers are still missing" | `npm install --prefix tools/roblox` has not been run in this folder. The double click does it by itself |
| "Could not read package.json" or "Cannot find module" | The window stands in the wrong folder. "Extract All" makes a folder in a folder: go into the inner one, with `README.md` in it |
| "Roblox could not read ..." and no file | A mistake in the game itself, found before Studio could stumble over it. Those words are what an AI needs |
| the town, or only sky, but no title and nobody in it | "Run" (F8) was chosen instead of "Test": Shift+F5, choose "Test", F5 |
| still no title, or everything stands still | In the menu Window open **Output**. The first red line says which script stopped, and where. That line, word for word, is what an AI needs. (Red lines "Failed to load sound" only mean that the sounds are not in Studio's folder, see below) |
| yellow: "Something went wrong, and the game goes on without it: ..." | A part of the game has stopped, the rest goes on. That line, word for word, is what an AI needs |
| yellow: "Infinite yield possible" | A script waits for something that is not there. Write the file anew |
| "This match had to be broken off" in the Output | The game goes on with a new match, but that is a mistake in the rules: keep what stands behind it |
| a Roblox figure on a grey plate | That is a new place of Studio's own, not our file |
| Studio opens and closes again at once, or says the file is in use | It is still open in another window of Studio: close that one. If there is none, delete the little file `London.rbxlx.lock` beside the place, which a crash leaves behind |
| keys do nothing | Click into the picture |
| the mouse does not come back | Esc opens the menu of Roblox and sets it free |
| yellow: "No fight to be heard yet" (or title, places, contact, music) | The sounds are not in Studio's folder: double-click "Roblox on Windows" or "Start on Windows" once more |
| yellow: "keep: Studio has no access to the data stores" | Always there in a file on your own computer, and right: what you do in the streets is forgotten when you press Stop |
| yellow: "Native code generation ... failed" | Harmless: that script runs a little slower |
| the town turned grey after a click on "Client/Server" at the top | Roblox does not show pictures made in the game on the server's side. Click it again |
| yellow: "Camlock without its lights in the east: ..." (or soft shadows, leaves and wire) | This computer has no room left for pictures: everything else is there. Write the file with `--px 256` |
| yellow: "... no room for another picture", and people who stay blocks | The same: write the file with `--px 256` |
| the town stays made of red and grey boxes | The yellow line "Camlock stays plain" in the Output says which piece Roblox refused; that line, word for word, is what an AI needs. Everything works all the same |
| people stay made of blocks and balls | A yellow line in the Output says what Roblox refused; that line, word for word, is what an AI needs. The fight itself is the same |
| it jerks | Try `--bots 1`, then `--people none --weapons none`. If one of them is smooth, say so and say which computer it is: then the drawing has to get cheaper, not the fight |

**Two players on one computer:** choose "Server & Clients" in the same list, two clients, Play. Studio opens one window for the server and one for each player [10].
**As on a phone, or over a bad line:** both can be tried in Studio, but are still a beta [12]: File, Beta Features, switch on "New Device Simulator", restart Studio. Then choose "Device
Simulator" in the menu Test: above the picture one can now pick a phone, and under "Network" a line such as "Standard Mobile (4G/LTE)". Choosing a line only counts after **Apply**. Try both before you invite anybody.
**With a friend:** not with the file you have just played: the models lie in it as numbers, and Roblox does not want that in anything published. Either upload them first (`docs/ROBLOX-BUILD.md`, "Publishing": some commands, five sounds by
hand), and switch on "Allow Mesh / Image APIs" (File, Experience Settings, Security). Or, for a first try, the fight out of plain parts: `node tools/roblox/place.mjs Friends.rbxlx --people none --weapons none
--gore off`. Then File, Publish, and give it a name. Only you can play it at first [11]. File, Invite early testers: up to ten friends of about your age. Early testers under 18 cannot play what is rated "Restricted" [11]. Eight can fight at a
time, sixteen in the streets: on the [Creator Dashboard](https://create.roblox.com/dashboard/creations) open the game, Configurations, Places, the place, Access, "Maximum Visitor Count", Save Changes (nothing in the file can do that), or
whoever comes too many only watches until somebody leaves. In a fight everybody takes the place of one bot, from the next match on.
**Going on with an AI:** as in `docs/STATUS.md`, "Onto your own PC". If it cannot get into Studio, tell it what you saw, with the lines from the Output window. Change things in `shared/` and `tools/roblox/place/`, never in Studio: the file is written anew every time. `--folder <folder>` writes a project for [Rojo](https://rojo.space) instead.

| in `tools/roblox/place/` | what it does |
|---|---|
| `server.luau` | The only one that decides: places, bots, 60 steps a second, who may send how much. It hears wishes, never results. It also gives everybody a `Character`: one part nobody sees, on which speech bubbles and voices hang |
| `client.luau`, `wire.luau` | Hears the server, shows it a little in the past and smoothly, moves the camera, sends what the player wants |
| `hands.luau`, `screen.luau` | Mouse, keys and thumbs; everything that is written over the fight |
| `folk.luau` | Who and what is to be seen: people, weapons in hands and on the ground, pigeons, shots; it changes the plain ones into the real ones |
| `body`, `armoury`, `pack` | The real people and weapons: unpacked on the server (`pack`), dressed, posed and cut on every player's machine. `publish.luau`: uploads them once, and the town with them (`docs/ROBLOX-BUILD.md`, "Publishing") |
| `wounds` | Cuts, blood and bruises, painted dot by dot into a picture of one's own; bolts that stick, wet blades. Same marks as in the page (`shared/wounds.js`), sums in `client/render/blood/brush.js` |
| `people`, `arms`, `arena`, `drops`, `parts` | The same out of plain parts, posed by `shared/figure.js` like on the page; the arenas, blood and sparks |
| `report.luau` | In Studio only: writes into the Output how it really runs, see "The first evening". Another block at any time: `workspace:SetAttribute("Report", os.clock())` in the command bar |
| `mock*.luau`, `stage.mjs`, `picture.mjs` | Play the place without Studio and take pictures of it (never part of the place): `node tools/roblox/place/picture.mjs out.png --map shop --at 8`. What the stand-in allows comes from the official reference (`reference.json`, fetched anew by `reference.mjs`) |

Now and then the Luau that our tests run in (built for browsers, not Roblox's own) falls over with the word `unreachable`, mostly on a busy computer, and then everything after it in the same file fails as well.
That says nothing about the game: run that file again.

`node --test test/place.test.js` plays it with lost and late packets, with plain people, with real ones and with a refusal in the middle; `test/pack.test.js` compares the real ones with the page, corner by
corner. Measured there with four people: everybody is shown within 5 cm of where the server had them, 13 kB/s to each player. Out of plain parts all four are 235 parts, 252 moved in one call and 19 other
changes a frame; the real ones 307 to 349 bones, 30 to 39 parts and 22 to 30 other changes; eight real ones 539 bones, 51 parts and 35. In our own Luau one real person costs a player's machine 0.29 ms a frame when
close by (0.15 in native code), and the further away the less there is to move: 75 bones a frame at 2 m, 46 at 10 m, 22 at 16 m, 9 at 25 m, 4 or 5 from 30 m on and behind the camera. How fast Roblox draws that, only Studio can tell. Ten minutes in a row with 70 people who came
and went, up to eleven at once, some flooding the server, one never saying a word: nobody stuck, no picture above 900 bytes (Roblox throws away what has more than 1,000), and nothing piles up on the players' machines. A mistake in the rules ends that match, never the server.

## Real models instead of plain parts
**In the file** (13 MB; 8 with `--px 256`, 2 without models, 28 with the streets) lie all 18 people in three sizes and all 12 weapons as packed numbers. The server makes meshes of them in the first seconds, a little in every frame (10 ms of our Luau a person, 15 for
the weapons; what Roblox itself needs for it is not known yet), first the weapons and the looks that are in the game. **Nobody waits for it:** plain parts are there from the first frame, and what Roblox refuses stays plain.
512 px stay the measure: from two metres away stripes and folds are clearly sharper than with 256. This is the way to try things in Studio; for friends the models get numbers of their own (`publish.luau`), and then the file and the waiting shrink.
How it is played: `folk.luau` asks `Body.ready(look)`; the real person takes over the pose, the feet and the blood of the plain one, both are drawn together for five frames, then the plain one goes. Whatever can be seen has the same few functions
(`update`, `event`, `clear`) and stands in the list `scene` in `client.luau`: that is the one place where something new is hooked in (streets, sounds). Never change `Transparency`, `Size` or the parent of
a skinned model in play: Roblox then draws it anew and shows nothing for a moment. What is not wanted waits far up in the sky.
Whoever has no picture of their own gets flat stains on a table of how far out the clothes are (`clothes` in `pack.mjs`). What is worn for faith has no blood either way.
**Clothes from the shops** (only with `--town`, 6 MB more in the file). The 18 people come as they are drawn in the title; whatever else somebody wears is put together in play: `tools/roblox/tailor.mjs` packs the 94 pieces of
`client/assets/wear` one by one, `place/tailor.luau` sews them on as the page does it (pushed out over what is underneath, hidden where covered, one skin over all bones). An outfit is a look with a longer name, `hood 0.0 13.0 14.0 58.1 57.1`
(whose face, then piece and colour of each slot), so all that draws people takes it as it is. The server makes the meshes of up to 40 outfits, each machine paints the picture; until both are there one goes on in the old clothes.
The mirror (`place/glass.luau`, a ViewportFrame) sews on the player's own machine what is only tried on. `test/tailor.test.js` compares an outfit with the whole person, triangle by triangle.
The arenas of the fight alone are still plain parts: `tools/roblox/scenery.mjs` has their meshes. The town is real, see below.

## Camlock, the open streets (`--town`)
| in `tools/roblox/place/` | what it does |
|---|---|
| `camlock.luau`, `streetwire.luau` | The server of the streets and its line to the players. It takes the place of `server.luau`. Proven by `test/camlock.test.js`; the server size (16) is set on the Creator Dashboard, nothing in the file can |
| `keep.luau`, `forget.luau` | Saving: one server at a time holds a life; `docs/MMO.md`, "Saving" |
| `street.luau` | One player's side. It takes the place of `client.luau`; what it shows and asks for comes from the same modules as in the page (`client/street/outing.js`, `shared/boards.js`, `shared/hud.js`, `shared/news.js`) |
| `controls`, `hud`, `signs`, `paper`, `boards`, `fightscreen` | Mouse, keys and thumbs; what is written over the streets; the boards of shops, phone and talk; what is written over a fight |
| `scenery`, `shows`, `homes` | The town (`Workspace.Camlock`), what changes in it, and what people have made of their homes |
| `passers`, `bronze`, `shade`, `trainers` | Passers-by, keepers, onlookers and the fox; the statue; the dark spot under everybody; how clean everybody's shoes are |

**The town** is packed by `node tools/roblox/town.mjs` out of what the page draws at its middle quality, into `tools/roblox/town/`; `place.mjs --town` puts it into the file (9 MB). Do that again whenever something in
`client/render/arenas/town*.js` has changed for good. It has 54 meshes with 130,000 triangles that are always there. Everything that hangs on what people do comes as a piece of its own (293 meshes, 60,000 triangles in all, each
kept once in `ReplicatedStorage`): every front of Boarded Row in five stages, every bed, bench and shelf, armour and clothes on their hooks. A player's machine copies only what is wanted: a room with
everything in it is at most 45 meshes and 12,000 triangles, and there is one at a time.
**How it arrives** (`scenery.luau`): Roblox takes a tenth of a second or more for one mesh, and there are 347. So six are made at a time (`Pack.each`), first the town itself, the plinth and the fronts that nobody has touched: then the
title opens. The others follow while people already walk about. **What shines, has holes or fades** (lit windows, leaves, wire, soft shadows) wears a `SurfaceAppearance`, and Roblox only makes one out of a picture that can still be
changed, which never travels: so every player's machine makes them for itself (`Scenery.light`, 19 MB). With the beta feature "Mixed Content for CreateSurfaceAppearanceAsync" (File, Beta Features) the server can do it;
nobody has to switch it on, and once Roblox has opened it to all games the other way falls asleep by itself.

## What comes along by itself, and what does not
| part | on Roblox |
|---|---|
| Physics, ragdolls, fighters, injuries, weapons, armour, arenas, the town, bots, lives, grind, lessons, packets (`shared/`) | Translated and proven. Never rewrite by hand: change the JavaScript, translate again |
| Bytes in packets (`shared/bytes.js`) | `tools/roblox/bytes.luau`, by hand, on Roblox's `buffer` library |
| The room of the page (`shared/room.js`) | Not needed: Roblox has `Players`. Read it for the rules: how inputs are smoothed, how a place is kept |
| Controls and camera (`client/input/`, `camera.js`, `lock.js`, `pilot.js`) | Translated, except `controls.js`: that is `tools/roblox/place/hands.luau`, by hand |
| Smoothing between snapshots (`client/net/timeline.js`) | Translated |
| People, weapons, scenery (`client/render/`) | Exported as models, see below. What is code is only drawing: shaders become Roblox materials |
| Screens (`client/ui/`) | Build again with ScreenGuis. The words and numbers in them come from `shared/` |
| Sounds (`client/audio/`) | What one hears of a fight is translated (`ears.js` and its kin); the sounds are recorded into five files by `tools/roblox/sounds.mjs` and played by `place/sounds.luau` |

## The order of what could go wrong
1. **Stand the fight up on the server.** Written (`tools/roblox/place/`) and played on the stand-in; Studio comes next. Translated modules into a folder in `ReplicatedStorage` (with [Rojo](https://rojo.space) or by hand). A server script does what
   `shared/room.js` does: collects inputs, calls `match:step()` 60 times a second, sends `packSnapshot(...)` to everybody. Draw the eleven parts of a fighter as plain
   blocks first (sizes: `PARTS`), arenas and town as their boxes (`MAPS.town.boxes`: middle `c`, half sizes `h`, turn `q`).
2. **Measure on a real server** (`MicroProfiler`, `debug.profilebegin`). Native Luau on one core here: 0.5 ms a step with 2 fighters, 1.7 with 8, 3.6 with 16 (plain Luau twice that); 16 ms is all there is.
   Every module starts with `--!native`; it holds for server scripts and players on Android, with at most 64,000 instructions a block and a million a script [1]. If it is too slow: fights
   far apart can run in Actors of their own [2], or fewer people.
3. **Controls.** PC first: `UserInputService` with the mouse locked, as in `client/input/`. On phones follow each finger with `TouchStarted`, `TouchMoved`, `TouchEnded`:
   `TouchSwipe` comes too late and only knows four directions.
4. **Feel over distance.** On one Wi-Fi an input takes a few milliseconds, on Roblox 50 to 150; a parry is open for 200. Test early with simulated delay. First answer: show
   the player's own wind-up at once and let the server decide the rest. Roblox's own server authority [3] is for its physics, not for ours.
5. **People and scenery**, then sounds, screens, saving, and only then more people on a server.

## Things that will bite
- **Metres.** The code thinks in metres and kilograms; one metre is 3.571 studs. The game brings its own physics: anchor every part, set its `CFrame`, no `Touched`.
- **Front.** Here a person looks along +Z, a Roblox character along -Z.
- **Arrays start at 0** in the translated code: `t[0]` is the first. Use `JS.len(t)` and `JS.each(t)`, not `#t` and `ipairs`.
- **Packets.** `UnreliableRemoteEvent` drops everything above 1,000 bytes [4] and keeps no order. A fighter is 93 bytes: leave out who is further away than 45 m, and send two
  packets when there are more than ten. The protocol carries numbers and ignores old ones. Events of a fight go through an ordinary `RemoteEvent`.
- **Saving** (`place/keep.luau`) runs on the server only. Studio gets stores of its own ("Lives in Studio"), and only with "Enable Studio Access to API Services" on; without
  that everything is forgotten at Stop. After every update restart all servers (`docs/MMO.md`, "Saving").
- **Never trust a client.** It sends wishes (stick, buttons, strokes, "buy this"), never results. No network ownership of weapons or bodies.
- **Models.** Studio imports .fbx, .obj and .gltf with skin, bones and PBR textures [5]; it names .glb in passing, so if a .glb is refused, let Blender save it as .gltf.
  At most 20,000 triangles a mesh and 4 bones a corner, no weight on the root bone [6].

## People, weapons, places as models
| what | command | what comes out |
|---|---|---|
| the 18 characters | `node tools/people/build.mjs --roblox <folder>` | one skinned model each, about 5,000 triangles, 512 px, light versions for far away; every part of the body is a mesh of its own, so a lost arm is a mesh one hides, and the cut is one that appears |
| arenas, town, weapons | `node tools/roblox/scenery.mjs <arena, weapon or all> <folder>` | meshes under 20,000 triangles by material, `materials.json` with the Roblox material and tiles per stud for each |
| sounds | `node tools/roblox/sounds.mjs` (`tools/audio.html` to listen to each) | five recordings and a table in `tools/roblox/sounds/`. Friends only hear them once they are uploaded: Studio, Asset Manager, Import; the numbers go into `tools/roblox/assets.json` as `"sounds": { "fight": 123, ... }` |

Bones carry the names of Roblox's R15. The pose comes from `shared/figure.js` (translated): set `Bone.Transform` from it every frame. Player colour and skin are parts of the picture that
are recoloured; wounds are painted by `client/render/blood/paint.js` from a table with the resting place of every pixel, on Roblox by `place/wounds.luau` into an `EditableImage`.

## Blood, limbs and the age label
Roblox gives every game a label from a questionnaire, and the label decides who may play [7]: unrealistic blood can be "Mild", light realistic blood "Moderate", heavy realistic
blood "Restricted" (18 and over, with ID). Restricted allows violence and heavy blood that look real, never "extreme violence", and the owner and everybody who tests it must be 18 and age-checked too.
**How lost limbs are rated is written nowhere: name them (and bones and organs) in the questionnaire before promising an age group.** The game has three levels, and the rules are the same in all of them: `real` (cuts, blood, anatomy), `mild` (blood, no insides) and `off` (limbs come
off like those of a shop window dummy, plain cut faces). Start on Roblox with `off` or `mild`; `real` only as a second game for adults, because one label holds for a whole game.

## Knives, tracksuits and the rules of Roblox
- **Nothing real**: no real gangs, crimes, victims, musicians, postcodes. The standards forbid content about sensational crimes and praise of criminal organisations [8]. Our crews
  are colours with funny names out of two lists. See `docs/MMO.md`, "Safety".
- **No brands** and nothing that looks like one: NORF, TWO BOB and BUBBLES are invented. The owner of a real one can have the game taken down [9].
- **No alcohol, tobacco, drugs, bets**, not even as decoration. No random boxes.
- **Modern firearms** may only look real as things inside the game, never in its pictures for the shop window.
- **Clothes never go with a skin colour**; faith clothes are free for everybody and never at stake (`docs/THEME.md`).

## Sources, read in December 2026. They change: look again when you start
1 https://create.roblox.com/docs/luau/native-code-gen · 2 https://create.roblox.com/docs/scripting/multithreading · 3 https://create.roblox.com/docs/projects/server-authority ·
4 https://create.roblox.com/docs/reference/engine/classes/UnreliableRemoteEvent · 5 https://create.roblox.com/docs/studio/importer · 6 https://create.roblox.com/docs/art/modeling/specifications ·
7 https://create.roblox.com/docs/production/promotion/content-maturity · 8 https://about.roblox.com/community-standards · 9 https://create.roblox.com/docs/art/marketplace/intellectual-property ·
Units https://create.roblox.com/docs/physics/units · Saving https://create.roblox.com/docs/cloud-services/data-stores/player-data-purchasing · 10 https://create.roblox.com/docs/studio/testing-modes · 11 https://create.roblox.com/docs/production/publishing/publish-games-and-places ·
12 https://create.roblox.com/docs/studio/device-simulator, https://create.roblox.com/docs/studio/network-simulator
