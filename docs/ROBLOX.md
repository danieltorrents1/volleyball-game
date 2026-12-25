# Bringing London Simulator to Roblox

Everything that decides anything lives in `shared/` and knows nothing about browsers. A translator turns those files into Luau, the language of Roblox,
and a check proves that the result is the same game: it plays the same fights, careers, lives and packets in JavaScript and in real Luau and compares
every number, bit by bit. What the game is to become there: `docs/STREETS.md`; servers, saving, fairness, safety: `docs/MMO.md`.

```
cd tools/roblox && npm install        once
node tools/roblox/check.mjs           "the same: ..." for every comparison, about 20 s; run it after every change in shared/
node tools/roblox/translate.mjs       writes the modules to tools/roblox/out/Shared
node tools/roblox/place.mjs London.rbxlx   writes the whole place: double click, Play, fight
```

This was tried with the Luau of Roblox outside of Roblox. **Nobody has run it inside Roblox Studio yet.** That is the next thing to do, and it takes one evening:

## The first evening
For somebody who has never opened Roblox Studio. Half an hour, most of it downloading. **Nobody has done this yet**: the file has been played on a strict stand-in for
Roblox, never in Studio itself. So write down whatever is different from what is said here.

1. **Install Studio**, free, for Windows or Mac: https://create.roblox.com/docs/studio/setup, "Download Studio". Open it once and sign in with a Roblox account.
2. **Write the place.** In the folder of the game: `npm install` inside `tools/roblox` (once), then `node tools/roblox/place.mjs London.rbxlx`. If you like, with
   `--map` (estate, shop, bridge, tube, ben, bus, town, or `rotate` for a new one every round), `--bots 5`, `--level` (0 Tourist, 1 Local, 2 Roadman, 3 Final Boss), `--arms` (all, blades, guns, fists), `--gore` (off, mild, real).
3. **Double click `London.rbxlx`.** Studio opens and shows an empty world. That is right: streets and people are only put together when the game runs.
4. **At the top, choose "Test" in the list next to the Play button and press Play** (F5). Shift+F5 stops it again.

**What you should see:** a fenced court between flats in the evening, yourself from behind, three others, "3, 2, 1, FIGHT". At the top whom you fight, at the bottom yourself (red is
blood, yellow is stamina), on the right who has won how many rounds. The mouse belongs to the fight: a ring shows where you point and next to it stands which part that is.
W A S D walk, click stabs, drag slashes along your line, hold winds up, the right button blocks, Space dodges, E picks up, C is hype, Q the next enemy. Who is out watches as a pigeon.
After three rounds won there is a button "Play again".

| what you see instead | what to do |
|---|---|
| Studio does not open the file | Does its name end in `.rbxlx`? Try File, Open from File. If it is still refused, keep the exact words: that is a fault in `tools/roblox/place.mjs` |
| only sky, or everything stands still | In the menu Window open **Output**. The first red line says which script stopped, and where. That line, word for word, is what an AI needs |
| yellow: "Infinite yield possible" | A script waits for something that is not there. Write the file anew |
| a Roblox figure on a grey plate | That is a new place of Studio's own, not our file |
| the mouse does not come back | Esc opens the menu of Roblox and sets it free |
| it jerks | Try `--bots 1`. If that is smooth, say so and say which computer it is: then the drawing has to get cheaper, not the fight |

**Two players on one computer:** choose "Server & Clients" in the same list, two clients, Play. Studio opens one window for the server and one for each player [10].
**With a friend:** File, Publish, and give it a name. Only you can play it at first [11]. Then File, Invite early testers: up to ten friends of about your age. Early testers under 18
cannot play what is rated "Restricted" [11], so publish with `--gore off` or `mild`. Bots leave as people come.
**Going on with an AI:** open this folder with it and begin with "Read CLAUDE.md, docs/STATUS.md and docs/ROBLOX.md. I opened London.rbxlx in Studio and this is what I saw: ...", with the lines
from the Output window. Change things in `shared/` and `tools/roblox/place/`, never in Studio: the file is written anew every time. `--folder <folder>` writes a project for [Rojo](https://rojo.space) instead.

| in `tools/roblox/place/` | what it does |
|---|---|
| `server.luau` | The only one that decides: seats, bots, 60 steps a second, who may send how much. It hears wishes, never results |
| `client.luau`, `wire.luau` | Hears the server, shows it a little in the past and smoothly, moves the camera, sends what the player wants |
| `hands.luau`, `screen.luau` | Mouse, keys and thumbs; everything that is written over the fight |
| `people`, `arms`, `arena`, `drops`, `parts` | What one sees, out of plain parts, posed by `shared/figure.js` like on the page |
| `mock.luau`, `stage.mjs`, `picture.mjs` | Play the place without Studio and take pictures of it: `node tools/roblox/place/picture.mjs out.png --map shop --at 8` |

`node --test test/place.test.js` plays it with lost and late packets. Measured there with four people: everybody is shown within 5 cm of where the server had them, 247 parts for all four with
their weapons, about 255 parts moved in one call and 15 other changes a frame, 12 kB/s to each player. How fast Roblox draws that, only Studio can tell.

## Real models instead of plain parts
The plain parts stay as what one sees while a model is missing. A model plugs in at three places in `client.luau`, with the same few functions as the plain ones:
`People.new(f, parent, gore)` gives something with `model`, `shows` and `update(f, view)`, `mark(part)`, `stain(part, place)`, `destroy()`; `Arms.new(weapon, parent)` something for
`Arms.put(it, place, turn)`; `Arena.new(map, parent)` something with `update(view)` and `destroy()`. How the meshes get to Roblox: `docs/ROBLOX-BUILD.md`.

## What comes along by itself, and what does not
| part | lines | on Roblox |
|---|---|---|
| Physics, ragdolls, fighters, injuries, weapons, armour, arenas, the town, bots, lives, grind, lessons, packets (`shared/`) | 13,000 | Translated and proven. Never rewrite by hand: change the JavaScript, translate again |
| Bytes in packets (`shared/bytes.js`) | 90 | `tools/roblox/bytes.luau`, by hand, on Roblox's `buffer` library |
| Who is connected (`shared/room.js`) | 480 | Not needed: Roblox has `Players`. Read it for the rules: how inputs are smoothed, how a place is kept |
| Controls and camera (`client/input/`, `camera.js`, `lock.js`, `pilot.js`) | 1,000 | Translated, except `controls.js`: that is `tools/roblox/place/hands.luau`, by hand |
| Smoothing between snapshots (`client/net/timeline.js`) | 350 | Translated |
| People, weapons, scenery (`client/render/`) | 24,000 | Exported as models, see below. What is code is only drawing: shaders become Roblox materials |
| Screens (`client/ui/`) | 3,200 | Build again with ScreenGuis. The words and numbers in them come from `shared/` |
| Sounds (`client/audio/`) | 4,000 | Open `tools/audio.html`, "Save all as WAV", upload |
| Web server (`server/`) | 1,200 | Not needed |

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
- **Never trust a client.** It sends wishes (stick, buttons, strokes, "buy this"), never results. No network ownership of weapons or bodies.
- **Models.** Studio imports .fbx, .obj and .gltf with skin, bones and PBR textures [5]; it names .glb in passing, so if a .glb is refused, let Blender save it as .gltf.
  At most 20,000 triangles a mesh and 4 bones a corner, no weight on the root bone [6].

## People, weapons, places as models
| what | command | what comes out |
|---|---|---|
| the 18 characters | `node tools/people/build.mjs --roblox <folder>` | one skinned model each, about 5,000 triangles, 512 px, light versions for far away; every part of the body is a mesh of its own, so a lost arm is a mesh one hides, and the cut is one that appears |
| arenas, town, weapons | `node tools/roblox/scenery.mjs <arena, weapon or all> <folder>` | meshes under 20,000 triangles by material, `materials.json` with the Roblox material and tiles per stud for each |
| sounds | `tools/audio.html` | WAV files |

Bones carry the names of Roblox's R15. The pose comes from `shared/figure.js` (translated): set `Bone.Transform` from it every frame. Player colour and skin are parts of the picture that
are recoloured; wounds are painted by `client/render/blood/paint.js` from a table with the resting place of every pixel, on Roblox either with an `EditableImage` or as decals.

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
Units https://create.roblox.com/docs/physics/units · Saving https://create.roblox.com/docs/cloud-services/data-stores/player-data-purchasing · 10 https://create.roblox.com/docs/studio/testing-modes · 11 https://create.roblox.com/docs/production/publishing/publish-games-and-places
