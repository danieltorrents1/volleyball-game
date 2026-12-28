# Building the whole game on Roblox: decisions and order of work

`docs/ROBLOX.md` says how the code gets there and what to do on the first evening; `docs/MMO.md` servers, saving and safety. This page says how everything one sees and hears gets there, who
does what, and in which order. Read in the official documentation on 25 December 2026, then checked claim by claim; numbers in brackets are the sources at the end. **Nobody has seen any of it in Studio yet.**

## The most important thing first: on a PC, Claude Code can see and play it in Studio
Roblox Studio has a door for AI tools built in (an "MCP server", "Quick connect" knows Claude Code) [1]. Through it Claude opens the place file, presses Play, moves, clicks, takes pictures and
films, reads the errors and runs Luau. So from the first day on the PC on, everything below can be checked and mended by Claude itself:
How the owner sets it up, in five steps: `docs/STATUS.md`, "Onto your own PC".
**If you are that AI:** you are connected when you have tools such as `list_roblox_studios`, `open_place`, `start_stop_play`, `get_console_output`, `screen_capture`. If not, give the owner the clicks of that list and say that Claude has
to be started anew. One round: `start_stop_play` to stop, `close_place` (nothing in Studio is worth saving; if Studio asks, the owner has to answer within a minute), `node tools/roblox/place.mjs London.rbxlx --town`,
`open_place` with the whole path of the file, `start_stop_play`, then `get_console_output` and `screen_capture` (it can also film while the game runs: for flicker, and for feet and hands that lag behind). Every call names a `studio_id`, and
closing a place may change it: ask `list_roblox_studios` again. On the title click STEP OUT with `user_mouse_input`, walk with `user_keyboard_input`.
**Read the report before you look at anything:** half a minute after STEP OUT `get_console_output` holds two blocks `LONDON SIMULATOR, how it runs ...` (`place/report.luau`): what came when and what did not, whether the bones move
the meshes, frames, draw calls and triangles as Roblox counts them. Words in capitals are what is wrong. For another one run `workspace:SetAttribute("Report", os.clock())` on the server. Right would be: 60 frames,
fewer than 150 draw calls and 250,000 triangles, our rules under 4 ms with sixteen people and our scripts under 6 (both measured here, on one core), the town after 5 s, everybody real after 20.
`character_navigation` moves a Roblox figure; ours is one invisible part without a `Humanoid`, so it probably does nothing (not tried).
Studio also runs a script without anybody clicking, with the rights of its command bar: `RobloxStudioBeta.exe --task RunScript --localPlaceFile <place> --runScriptFile <script> --outputFile <log> --quitAfterExecution` [2], every path a whole one.

## Try first in Studio: no page answers these, and decisions below hang on them
1. One packed person in Play: do all pieces follow the bones that lie in the body's mesh (`HasSkinnedMesh` is true)? Does anything flicker when a piece is made invisible while the person moves (DF/2474572)?
2. A weapon tied to the hand bone with a `RigidConstraint` while the body is anchored: in the hand, in the same frame? If not, set its `CFrame` from our own pose.
3. Does Roblox keep the bones of a published mesh and the colours of its corners? `publish.luau` fetches the first ones back and says so ("Publishing" below). Everything about publishing hangs on it, so upload early, while nobody waits for it.
4. `TintMask` with pictures that were never uploaded (`EditableImage`). And does a copy of such a look keep them (`look.skin:Clone()` in `place/body.luau`)? White people would mean no: then make a look for each.
   In August 2025 somebody reported that `AlphaMode` did nothing with such pictures (DF/3866947, post 32), Roblox has not answered: if clothes stay pale, mix the colour into the picture itself,
   as `Tailor.picture` does it for the mirror (`Body.prepare`, `place/wounds.luau`).
5. Sixteen people walking, each with a sleeping `Humanoid`, then without: `stepHumanoid`, `updateInvalidatedFastClusters` and rays in the MicroProfiler (a fault of 2025 made moved sleepers shoot rays; way round it: DF/3841423).
6. `Player.Character` as one invisible part without a `Humanoid`: do chat bubbles, voice and streaming work?
7. A private published place on the weakest phone there is: seconds to join, memory, how many pictures fit. We want room for 64 MB (`ENOUGH` in `place/pack.luau`); where there is less, all of them are made half as wide and high. Roblox
   says nowhere how much there is, and contradicts itself on whether Studio has a limit too ([11] against DF/3469104, post 4).
8. The light the written file asks for, and the label the questionnaire gives for lost limbs.
9. The town (`--town`): does it stand there after some seconds, and how many? Then what no page answers: do colours of corners tint the built-in materials (brick, concrete, asphalt), `Neon`, and a part's own picture (`TextureContent`);
   do lights, leaves, wire and soft shadows come a moment after the houses (`Scenery.light`); is `GLOW` in `place/scenery.luau` right for lit windows; are soft shadows soft and not in bands (kind `soft`); is the night
   (`WEATHER.night` in `place/arena.luau`) as dark as in the page, without any glare on the ground.
10. Clothes and wounds: how long does the server need for a bought outfit (`place/tailor.luau`); does the mirror (`place/glass.luau`) show anybody in its `ViewportFrame`; what does `WritePixelsBuffer` cost for the wounds (`place/wounds.luau`), are eight
   pictures granted, and does anybody blink when they get theirs? The wounds of several people hurt at once may appear one after the other: that is the budget of `place/wounds.luau`, not a mistake.
11. Does `Model:ScaleTo(1.14)` hold for a body with bones (the bronze statue)? Is skin too dark? It comes out 10 to 20% darker on the stand-in than in the page: a little more `Lighting.Ambient`, or lighter `tones` in `tools/roblox/pack.mjs`.
12. The mouse: locked while walking and free over a board? Do the keys work as soon as the title is gone, and after somebody has written in the chat (`GuiService.MenuIsOpen` must be false then)? The notch of a phone, how wide letters run, `F9` for the server and the MicroProfiler with everybody in sight: 7 keepers, 6 onlookers, 12 passers-by, 8 fighters.
13. Does the hand stay on the weapon in a fast blow, or do the limbs lag a frame behind? `Bone.Transform` may only count after `PreSimulation`: then set the bones there, or move body and weapon a frame later (`place/body.luau`, `place/client.luau`).

## Decisions
**One command writes the place, nobody builds anything by hand in Studio.** `node tools/roblox/place.mjs <file.rbxlx>` puts the translated rules, our scripts and the models into one file. What was changed in
Studio is lost at the next writing: change it here.

**Models take three steps, one after the other.**
1. *Plain parts*: balls, cylinders, blocks in the right colours. Always works, stays as the fallback and for people far away.
2. *Packed in the file*: the real models as numbers in scripts (18 people, all levels: 1.5 MB of text, their pictures 7 MB). At the start the **server** makes them into meshes with `EditableMesh` and
   `CreateDataModelContentAsync` [3][4], once, bones included, and puts finished templates into `ReplicatedStorage`; players only copy them. The numbers lie in `ServerStorage`, or everybody waits for them when joining. There is
   room for 200 MB [5]. In a local file nothing has to be switched on, in a place saved at Roblox it has ("What only the owner can do").
   Only for trying out in Studio: Roblox does not want models or pictures in published games to come from source code or strings [5].
3. *Real assets*: every mesh and every picture is uploaded once and gets a number, and the place holds nothing but numbers. A place that has not been through this step must not be published. How: "Publishing" below.

**Nothing we upload shows blood: no picture, no mesh, no sound.** Uploads are judged by themselves, whatever the label of the game [7]. Cuts and stumps are flat discs and simple parts in plain colours, made in the game like all
other blood (particles, pictures painted by our code); bones and organs go up clean and in one colour, if at all. The 18+ label ("Restricted") allows violence and heavy blood that look real, but no "extreme violence" and no
cruelty to animals [19]. Where lost limbs fall is written nowhere: the game must stay good at every gore level.

**People** are one `Model` each: one skeleton of `Bone`s named like ours, lying in the mesh of the body, and one skinned mesh per part of the body and piece of clothing, all with the same picture and the same bone names, each tied
to the body's mesh with a `WeldConstraint`: then the one skeleton moves them all [20]. A sleeping `Humanoid` sits in the model, because then the engine draws the whole person in one go and does not sort the pieces anew whenever
they move [8]. Asleep: `EvaluateStateMachine`, `RequiresNeck` and `BreakJointsOnDeath` off (or it dies for want of a neck), `DisplayDistanceType` None, `HealthDisplayType` AlwaysOff. Nothing cheaper found: Roblox's light crowds
(R/workspace/streaming/slim) take only its own avatars. Adding or removing a skinned mesh builds the whole person anew, so all is there from the start: a lost arm is a mesh made invisible and a cut made visible.
Weapons are stiff meshes; welds hold on parts only, on the hand bone it is a `RigidConstraint` [22]. The colour of the clothes comes through `SurfaceAppearance.Color` with `AlphaMode = TintMask`: one picture for everybody, its alpha
says where the colour goes [9]. Scripts may change colour and mode, but putting packed pictures or asset numbers into a `SurfaceAppearance` is still a Studio beta [21]: in the finished game they stand ready in the file and are copied.
`Player.Character` comes from the server: one invisible anchored part, `HumanoidRootPart`, on which bubbles, voice and streaming hang; each player's machine draws the person round it. `CharacterAutoLoads` is off.

**How they stand** comes from `shared/figure.js` on every player's machine, into `Bone.Transform` on `PreSimulation`. Measured here (one core): 0.25 ms a person in plain Luau, because native code runs on
servers and Android phones only [10]; writing 49 bones adds about 0.1 ms. So: whoever is near every frame, from 15 m on every second one, from 30 m on every fourth, behind the camera not at all; the sums in Actors if that is not enough.

**The server** runs the rules and draws nothing: no physics of Roblox, no parts but the town, the templates and one a player. One step costs, in native code on one core here: 2 people 0.5 ms, 8 people 1.7 ms, 16 people 3.6 ms
(at worst 7); 16.6 is all there is. Native code has limits (a million instructions a script): `debug.dumpcodesize()` on the server shows them [10]. A player may send about 500 messages a second [23]; ours sends one a step.

**Wounds** on whoever is near: an `EditableImage` for each person, made on the player's own machine, painted like `client/render/blood/paint.js` does it, a few brush strokes a blow, one picture refreshed per frame [11]. In a
`SurfaceAppearance` it works in published games since January 2026, for up to 12 times the memory of a normal picture [24]; one developer was refused after five or six of 1,024 px (DF/3490799). So 512 px, the nearest few only.
If it is refused, or on low quality: small dark meshes on the bone where the blow went in. Decals are laid on from one side and do not follow our picture (DF/4501956).
Built (`place/wounds.luau`, `test/brush.test.js`): each dot is reckoned once, with the two moments at which blood reaches it, and then waits in a list for its turn; only squares of 32 dots that have changed are sent.
Set in it, for everybody together: 1.6 ms a frame for a quarter of a second after a blow, 0.6 ms for two seconds, then 0.3 ms. Six people get their picture before anybody looks, because a skinned model
blinks when its look changes, two more when they are hurt. Only a real machine can tell what sending the squares costs its graphics card, and whether eight pictures are granted.

**The town** is meshes only to look at (`Anchored`, no collisions, `CanQuery` off): walls and floors that stop anybody are the boxes in `shared/town.js`. `tools/roblox/town.mjs` takes them out of the page as it draws them: 54 meshes, 130,000 triangles, five sheets of
pictures; on average about 33 draw calls and 82,000 triangles in view, at worst 56 and 131,000. What people change (fronts, rooms) comes on top, `docs/ROBLOX.md`, "Camlock". The lamplight lies in the colours of the corners, which multiply with the colour of the part (DF/3050119) but not under a `SurfaceAppearance` (DF/3981469): there it is in the
picture. What shines has an `EmissiveMask` (DF/4357705). No mirrors, no shadows in the street: frame rate first. The server makes it all, in a few seconds, and what it makes with `CreateDataModelContentAsync` travels to the players, pictures as well [4].
It is 370 x 300 studs and lies whole inside the streaming distance [12]. Budget as in `CLAUDE.md`; Roblox's guide figure for weak phones is 500 draw calls and 500,000 triangles altogether [13].
Streaming is off now and goes on with the town, or everybody waits for all of it when joining. `StreamingEnabled`, `StreamingMinRadius` 64, `StreamingTargetRadius` 1024, `ModelStreamingBehavior` and `StreamOutBehavior` stand in
the written file: only places made in Studio have them by themselves, and scripts cannot set them [12]. The same goes for `LightingStyle` and `PrioritizeLightingQuality` (DF/3401512); shadows go by themselves on low quality.
**Joining** waits for all of `ReplicatedFirst` and `ReplicatedStorage`, the first of `Workspace` and what scripts preload [8]: only the own person and the gym. Of the Android players 6 in 10 have 2 to 4 GB of memory [25].

**Screens**: what they say comes from `shared/boards.js` (shops, talk, garage) and `shared/hud.js` (blood, breath, wounds, prompts), as plain data. Roblox draws it with `ScreenGui`s that a client script makes; `StarterGui` is not copied without a normal character.
**Buttons** through `InputAction`s [14]; mouse locked with `MouseBehavior.LockCenter`, freed by a button with `Modal`. Keys that Roblox keeps for itself: Esc, F9, F11, F12, PrintScreen; "/", Tab, 0 to 9 and Shift only if the part of Roblox that uses them is switched off.

**Talk** is Roblox's own chat with bubbles. What keepers say is our text and shown with `DisplayBubble`. Set phrases for players must go through Roblox's Quick Words by May 2027 [15]: no phrase wheel of our own.
There is room for 4 groups of 3 to 12 phrases, each under 25 characters, in English, about the game only: no greetings, no taunts.
**Sounds**: `tools/roblox/sounds.mjs` records everything our code makes into five files (2.8 MB) with a table of where each take lies, because uploads are counted (in 30 days 100 without an ID, 2,000 with one) [16].
`place/sounds.luau` plays the pieces (`PlaybackRegion`), with voices made once at the start. A region only counts when it is set after loading and followed by Stop and Play (DF/2805769, DF/3140949); copying a Sound that
has one makes the others stutter (DF/4757400). Before anything is uploaded, `--studio` lays the files into Studio's own folder (`rbxasset://sounds/london/`), a way other developers use too (DF/2984519). The announcer is Roblox's own
British voice (`AudioTextToSpeech`, voice 1): the whole experience may ask for 1 + 6 new lines a minute for every player [26], so each player takes at most 5 and what has been said is kept.
**Saving, matching, bans, reports**: `docs/MMO.md`.

## Publishing: from the file for trying out to a place others may play
Rehearsed from end to end on the stand-in on 28 December 2026: 483 uploads, broken off and gone on; afterwards the place has 4 MB instead of 28, the town stands after 1.6 s instead of 3.7, and pictures from the same spots look the
same. **Never done at Roblox itself.** The owner has to be signed in to Studio.
1. **Whose game is it**, the owner's or a group's? What is uploaded can be used only in games of whoever owns it. For a group its number goes into `GROUP` in `tools/roblox/place/publish.luau`.
2. **`node tools/roblox/evening.mjs --publish`**, with the game closed in Studio: it writes the place, lets Studio upload (three to five minutes, Roblox allows 200 a minute), takes over the numbers and opens the place made of them.
   Broken off? The same line again: nothing goes up twice, and later only what has changed. Then commit `tools/roblox/assets.json`: those numbers cannot be got back any other way. Should Studio refuse to be started like that: by hand,
   as the top of `publish.luau` says. Through the MCP server the upload may be refused (`UnsupportedContext`) [4].
3. **The first of each kind is fetched back and compared**, for no page says whether Roblox keeps bones and colours. "It is the same" stands in the log three times if all is well. If it stops with "Roblox does not keep everything":
   - `bones`: import the people by hand instead, `node tools/people/build.mjs --roblox <folder>` makes files with skeletons for Studio's importer (R/studio/importer), and put their numbers into `assets.json`;
   - `colours`: the lamplight lies in them, the town would be white. Let `tools/roblox/town.mjs` bake it into a small picture for each mesh and hang that on the part (`TextureContent`);
   - of a picture: `AlphaMode.TintMask` needs its alpha as it is. Then the share of the player's colour has to go into a picture of its own.
4. **The five sounds** by hand: Studio, Asset Manager, Import, the `.ogg` files in `tools/roblox/sounds/`; their numbers into `assets.json` as `"sounds": { "contact": 123, "fight": 123, "music": 123, "places": 123, "title": 123 }`.
5. **Write the place once more**: `node tools/roblox/place.mjs London.rbxlx --town --wear none`. At its end `place.mjs` names whatever still lies in the file as numbers: it must name nothing. Open it, play it, then File, "Publish to Roblox", private. From then on "What only the owner can do".
   Publish from Studio and not by key: `SurfaceAppearance`s would stay old [18]. The review takes some hours, and nobody else sees the models before [17].

Not uploaded on purpose: cuts and stumps, which the game makes itself, and tables of where each dot of a picture lies on the body (`*_paint`).

**The clothes from the shops are what is still missing.** The server sews every outfit out of 94 packed pieces while people play (`place/tailor.luau`). So the published place is written with `--wear none`: everybody goes about in one of the 18
whole looks, and what they buy is kept but not seen. Build it once step 3 has shown what comes back from Roblox. Suggested: the tailor stays as it is, only `piece()` gets its numbers from somewhere else. For each piece and size one mesh with
bones, fetched on the server with `CreateEditableMeshAsync` (allowed for whatever belongs to the owner of the game) and read with the `BatchGet...` functions, and its picture in two sheets (colour and tint; dye and gloss). The place of a corner
in the picture says which part of the piece it belongs to. Its number may have changed, so pushes (`wool`, `hat`, `fat`) and the second set of weights below a coat (`under`) must be found by place instead. The other way, each piece a skinned mesh of its own
on the same bones, needs no sewing, but 5 to 7 draw calls more for every person, and trousers would show through long coats.

## Order of work
Each step ends with something one can see in Studio. "Here" can be done without Studio, against the stand-in in `tools/roblox/place/mock.luau` and the list of real names in `reference.json`.

| step | what | where | done when |
|---|---|---|---|
| 1 | place file with the fight in plain parts | here (`port`) | double click, Play: one moves, strikes, blocks, loses an arm, the round goes on |
| 2 | first evening in Studio: names, camera, buttons, speed of a server step, "Try first" | PC | no red line in the output, F9 shows under 5 ms a step |
| 3 | real people and weapons, packed; how they stand | here (`models`), then PC | the same pose as in the page, side by side; 60 pictures a second with eight |
| 4 | the streets on the server: `Streets` for all `Players`, walking, zones; the town in meshes | here (`district`), then PC | walk from the gym to the Cage without a hitch |
| 5 | screens, prompts, touch, gamepad | here (`screens`), then PC | buy, wear, mend, call somebody out, with mouse and with thumbs |
| 6 | wounds, blood, X-ray at the three gore levels | here, then PC | the strips of `tools/contact.mjs` beside pictures from Studio |
| 7 | sounds: files and player are done and tried on the stand-in | PC (listen, then upload the five files) | every blow, step and shop is heard |
| 8 | saving with a lock per life, shutdown, coming back | here (against the stand-in), then a private place | pull the plug in the middle of a fight, come back, nothing doubled, nothing lost |
| 9 | real assets instead of packed data | PC, "Publishing" above | the place file has 4 MB and `place.mjs` names nothing that still lies in it |
| 10 | private test with friends, label questionnaire, then open | owner | `docs/MMO.md`, "Order of building" |

## What only the owner can do
Log into Studio; switch on "Allow Mesh / Image APIs" (Experience Settings > Security) once the place is saved at Roblox; say which account or group owns the game (uploads belong to whoever is logged in, unless the script names a
group); set 16 people a server on the Creator Dashboard; before strangers play, make the template that deletes somebody's life when Roblox asks for it (`tools/roblox/place/forget.luau`); restart all servers after every update; fill in the questionnaire for the age label (lost limbs, bones and organs have to be named); be 18 and age-checked if it is to be Restricted, and so must everybody who tests it; see that name, icon, pictures and films of the
game suit everybody [19]; decide the questions at the end of `docs/MMO.md`; publish.

## Sources (R/ = https://create.roblox.com/docs/, DF/ = https://devforum.roblox.com/t/)
1 R/studio/mcp · 2 R/studio/cli · 3 R/reference/engine/classes/EditableMesh · 4 R/reference/engine/classes/AssetService · 5 DF/4541898 · 6 DF/5035325 · 7 R/production/promotion/content-maturity ·
8 R/performance-optimization/improve and DF/4147160 · 9 R/art/modeling/surface-appearance · 10 R/luau/native-code-gen · 11 R/reference/engine/classes/EditableImage · 12 R/workspace/streaming ·
13 DF/3127146 (guide written by developers, published by Roblox) · 14 R/input/input-action-system · 15 R/chat/preset-system-guidelines and R/chat/quick-words · 16 R/reference/engine/classes/Sound and R/audio/assets ·
17 R/projects/assets · 18 R/cloud/guides/usage-place-publishing · 19 en.help.roblox.com, article 15869919570708 · 20 DF/831011 (posts 1, 182), DF/3731147 · 21 DF/4977713, R/updates/pending · 22 R/reference/engine/classes/RigidConstraint,
DF/1535644; trouble: DF/3162276 · 23 R/reference/engine/classes/UnreliableRemoteEvent · 24 DF/3866947 · 25 R/performance-optimization/test-on-hardware ·
26 R/reference/engine/classes/AudioTextToSpeech and R/audio/objects · Bones: DF/2650723, R/updates (week of 28 September 2026) ·
Place files up to 100 MB: R/projects/place-files · Scripts written by a plugin up to 199,999 characters (DF/2337639); longer ones in a written file: not tried
