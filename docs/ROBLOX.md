# Bringing London Simulator to Roblox

The web game was written with this move in mind. Everything that decides a fight lives in `shared/` and knows nothing
about browsers. A translator turns those files into Luau, the language of Roblox, and a check proves that the result is the
same game: it fights the same fights in JavaScript and in real Luau and compares every bone, bit by bit.

```
cd tools/roblox
npm install
npm run check                     # four fights in both languages: "the same" four times
npm run translate                 # writes 18 modules to tools/roblox/out/Shared
```

This was tried with the Luau runtime of Roblox outside Roblox. **Nobody has run it inside Roblox Studio yet.** That is
step 1 below.

## What comes along by itself, and what does not

| Part | Lines | On Roblox |
|---|---|---|
| Physics, ragdolls, fighters, injuries, armour, weapons, arenas, bots, match rules, packets (`shared/`) | 8,000 | Translated and proven. Do not rewrite by hand: change the JavaScript, translate again. |
| Bytes in packets (`shared/bytes.js`) | 90 | `tools/roblox/bytes.luau`, written by hand on Roblox's `buffer` library. |
| Who is connected (`shared/room.js`) | 430 | Not needed: Roblox has `Players`. Read it for the rules: how inputs are smoothed, how a place is kept. |
| Fingers and aiming (`client/input/`, `camera.js`, `lock.js`, `pilot.js`) | 900 | Pure calculations without browser code, except `controls.js`. Can go through the translator with small changes. |
| Smoothing between snapshots (`client/net/timeline.js`) | 340 | The same. |
| Menus and HUD (`client/ui/`) | 1,500 | Rebuild with ScreenGuis. HTML and CSS have no counterpart. |
| 3D models (`client/render/`) | 21,900 | Export and import, see below. Shaders and outlines have to be replaced by Roblox materials and `Highlight`. |
| Sounds (`client/audio/`) | 3,800 | Open `tools/audio.html` and press "Save all as WAV", then upload the files. |
| Web server (`server/`) | 1,200 | Not needed. |

## The plan, in the order of what could go wrong

1. **Stand the fight up on the server.** Put the translated modules into a folder in `ReplicatedStorage` (with
   [Rojo](https://rojo.space) or by hand). A server script does what `shared/room.js` does: collects inputs, calls
   `match:step()` 60 times a second, sends `packSnapshot(...)` to everybody. Draw the eleven parts of each fighter as plain
   blocks first (`PARTS` in `rig`/`constants` has their sizes), and the arenas as their boxes (`MAPS.shop.solids`).
2. **Measure.** In the check, five armoured fighters cost about 8 ms per step in a WebAssembly interpreter, and one step
   may take 16 ms. Roblox runs Luau natively (`--!native` is already in every module), which should be several times faster,
   but this has not been measured. If a server is too slow, start with four to six players.
3. **Controls.** Follow each finger with `TouchStarted`, `TouchMoved` and `TouchEnded`. `TouchSwipe` only fires when the finger
   lifts and only knows up, down, left and right: useless for aiming at a neck.
4. **Feel over distance.** On one Wi-Fi an input takes a few milliseconds, on Roblox 50 to 150. Parries last 200 ms, so test
   with simulated delay early. The first answer is to play the player's own wind-up at once and let the server decide the
   rest. The second is Roblox's own server authority with rollback (fully released on 9 July 2026), but nobody has shown it
   with jointed ragdolls yet.
5. **Looks, sounds, menus**, then saving, then the shop.

## Things that will bite

- **Metres.** The code thinks in metres and kilograms. One metre is 3.571 studs. The game brings its own physics, so leave
  Roblox's alone: anchor every part and set its `CFrame`. (Should you ever mix them: gravity there is 196.2 studs/s², which is
  5.6 times the Earth's.)
- **Front.** Here a fighter looks along +Z, a Roblox character along -Z.
- **Arrays start at 0** in the translated code: `t[0]` is the first element. Use `JS.len(t)` and `JS.each(t)`, not `#t` and `ipairs`.
- **Packets.** `UnreliableRemoteEvent` drops anything above 1,000 bytes and promises no order. A snapshot of six fighters is
  about 480 bytes, and the protocol already carries numbers and ignores old ones. Send the events of a fight (hits, deaths) with
  an ordinary `RemoteEvent`.
- **Never trust a client.** Send wishes (stick, buttons, strokes), as now. Do not give players network ownership of weapons or
  bodies, and do not use `Touched` for hits.
- **Models.** At most 20,000 triangles per mesh and 4 bones per vertex. `tools/weapons.html?export=1&k=all` saves the weapons
  as .glb. Studio's importer names .fbx, .obj and .gltf, so convert them (Blender does).
- **Limbs.** Every body part is a mesh of its own in the web game, so nothing has to be cut at run time.

## Blood, limbs and the age label

Roblox gives every game a label from a questionnaire, and the label decides who may play. Unrealistic blood can be "Mild",
realistic blood is at least "Moderate", heavy realistic blood is "Restricted" (18 and over). Extreme gore is not allowed at all.
**How lost limbs are rated is not clear from the documentation: fill in the questionnaire before promising an age group.**

The web game already has three settings: `red`, `confetti` and `off`. The rules are the same in all of them. Start on Roblox with
`confetti` as the only choice: limbs pop off like those of a shop window dummy, with a clean stump and coloured paper.

## Tracksuits, knives and the rules of Roblox

The theme is today's street London, and Roblox reads such a theme strictly. The game was built so that it can stay inside
the rules, but only if these things stay as they are:

- **Nothing real.** No real gangs, crews, crimes, victims or musicians, and no real postcodes: E21, N23, SE29, W15, NW12 and SW21
  do not exist. The community standards forbid content about "sensational crimes", and players may not present themselves
  as members of a criminal organisation. That invented gangs are fine is not written anywhere: the game has sides ("Norf Side",
  "Sarf Side"), not gangs.
- **No brand logos.** NORF, TWO BOB and BUBBLES are invented. A real label or something that looks like it can be taken down by
  its owner, together with the game. If a brand wants to be in it, that takes a licence.
- **No alcohol, tobacco or drugs**, not even as decoration. There are none in the game.
- **Modern firearms** may only look real as items inside a game, and never in advertising pictures. The ones here are toys from a
  comic: keep the outlines and the thick shapes.
- **Clothes never go with a skin colour.** Every look can be worn with every skin, and bots draw both at random.

## Upgrades: things to earn, without selling strength

What makes this game good is that the better player wins. An upgrade that adds damage or health would break that, so:

**Armour is a choice, not a present.** It exists already (`shared/gear.js`): ten pieces for head, body, arms and legs, from the
cut-proof snood to nicked riot gear. Each covers some places, is good against one kind of force and poor against
another, weighs something (slower steps, slower breath) and falls off when it has taken enough. There is no chance involved.
Everybody has the same weight to spend, however much they own: 0, 4 or 10 points, set per match.

**Three lanes of progress**

1. *Mastery.* Every weapon has levels that are earned by using it. They give looks only: engravings, titles, victory poses.
2. *Unlocks.* A good starting set is free: fists, knife, sword, bat, snood, speed sign, shin pads. The rest is bought with coins that
   only playing earns, about one thing an hour. Everything can be tried for free in the training yard. New things are different, never
   better.
3. *Looks.* Puffers, tracksuits, masks, trainers, weapon skins, blood styles, spray tags. This is the only lane that may cost Robux.

**Daily tasks that teach**, three a day, ten minutes together, also against bots: "land 5 counter-cuts", "get 3 parries spot
on", "win a round after losing an arm", "tie off an artery". The game already counts all of these (`newStats` in `shared/match.js`).

**Ranked duels**: one against one, first to five, everything unlocked for everybody, same weight limit. Seasons end in looks.

**Leave out**: random crates (Roblox demands published odds, and does not allow them everywhere), weapons only in a paid pass, trading
at the start, enchantments with better numbers.

**Saving**: one small profile per player in a DataStore, locked with `UpdateAsync` so that two servers never hold it at once, saved
every three minutes and when they leave. Confirm a purchase only after it has been saved.

## Where the facts come from

Read in December 2026. Look them up again when you start, because these pages change.

- Age labels: <https://create.roblox.com/docs/production/promotion/content-maturity>
- Community standards: <https://about.roblox.com/community-standards>
- Brands and other people's ideas: <https://create.roblox.com/docs/art/marketplace/intellectual-property> and
  <https://create.roblox.com/docs/production/publishing/ip-guidelines>
- Random items: <https://create.roblox.com/docs/production/monetization/randomized-virtual-items-policy>
- Remote events: <https://create.roblox.com/docs/scripting/events/remote.md>
- Buffers: <https://create.roblox.com/docs/reference/engine/libraries/buffer.md>
- Server authority: <https://create.roblox.com/docs/projects/server-authority> and
  [the release post](https://devforum.roblox.com/t/full-release-ship-fair-and-competitive-games-with-server-authority/4727993)
- Units: <https://create.roblox.com/docs/physics/units.md>
- Meshes: <https://create.roblox.com/docs/art/modeling/specifications>
- Saving: <https://create.roblox.com/docs/cloud-services/data-stores/player-data-purchasing.md>
- Touch: <https://create.roblox.com/docs/reference/engine/classes/UserInputService.md>
