# London Simulator

A 3D ragdoll fighting game on today's London streets. Tracksuits, puffer jackets, estates, and whatever was lying about: kitchen knives, a
samurai sword, a fire axe, Nan's brolly. You hit what you aim at, limbs come off, and nothing is left to luck.

![Some of the people you will meet](docs/cast.jpg)

It is being made for **Roblox**, where people will meet and fight each other. What you start from here is its workshop: a page in your browser for one
person against bots, to try, see and tune everything. Made for a PC with mouse and keyboard; a gamepad or a phone will do as well.

- **One Life**: go out with what you own. Lose, and the winner decides whether you keep your things or your life ends there. Then you start again.
- **Fight against bots**: last one standing, sides, rush hour and more, in six places in London. You choose the rules, how many they are and how good.
- **Learn to fight**: Big Kev shows you how to block, parry, dodge, box and take somebody's knife off them, in ten minutes.
- **The streets**: Camlock, an open district to walk about in, with shops, work, crews, a boarded-up house of your own to do up, and the Cage, where people settle things.

## Start it

1. Install [Node.js](https://nodejs.org) if the computer does not have it ("Get Node.js", then "Windows Installer (.msi)"). It is free, and the only thing the game needs.
2. Download this game: [as a ZIP file](https://github.com/danieltorrents1/volleyball-game/archive/refs/heads/claude/amazing-planck-f77q3c.zip). (On GitHub that is the branch `claude/amazing-planck-f77q3c`, then the green
   button "Code" and "Download ZIP"; `main` is still empty.) On Windows right-click the ZIP file, "Properties", tick "Unblock" at the bottom, OK: otherwise Windows may refuse to start what comes out of it. Then right-click it
   again and choose "Extract All".
3. Double-click **Play on Windows** or **Play on Mac**. On Linux, run `./play.sh`.

A small window opens, and the game in your browser. Keep the small window open while you play. It works without internet, and nobody but this computer can see it.

## Controls

| | Mouse and keys | Phone | Gamepad |
|---|---|---|---|
| Walk | W A S D | left thumb | left stick |
| Stab, or shoot | click | tap | right trigger |
| Cut, along the line you draw | drag | swipe | flick right stick |
| Wind up for a heavy blow | hold | hold, then swipe or let go | hold right trigger |
| Block; just before the blow lands: parry | right button or Shift | Block | left trigger |
| Step aside, duck, leap | Space with a direction, Space, hold Space | Dodge | A |
| Pick up, headbutt, bandage, throw | E | Grab | X |
| Hype, when it is full | C | the bolt | B |

Every key can be changed under Options.

**You hit what you aim at.** The part you point at lights up and says its name. A blade cuts tendons, a point goes deep, a bat breaks bones, and each
wound does what it would do: a cut hamstring limps, a broken hand drops things, an open artery has to be tied off before it runs out. Lose the arm and
the weapon falls with it; to pick it up you have to bend down, with your back open.

**How to win against somebody better:** wait. A parry in the last tenth of a second beats any attack, a cut towards the side it comes from beats it too,
and a step aside at the last moment makes your answer faster. All of it is timing, none of it is chance.

## See it in Roblox Studio

Install [Roblox Studio](https://create.roblox.com/docs/studio/setup), open it once and sign in. Then double-click **Roblox on Windows** or **Roblox on Mac**: it writes the place (about a minute), lays the sounds into Studio and
opens it. At the top left choose "Test", press F5, and click STEP OUT on the title. Step by step, and what to do if something looks different: [docs/ROBLOX.md](docs/ROBLOX.md), "The first evening".

## For developers

Start with [CLAUDE.md](CLAUDE.md) and [docs/STATUS.md](docs/STATUS.md): what the game wants to be, where everything is, what is done and what is next. In VS Code F5 plays it and
Ctrl+Shift+B opens it in Roblox Studio. In short:

| | |
|---|---|
| `shared/` | The game itself: physics, fighters, injuries, armour, weapons, places, bots, rules, packets. No browser, no Node, no randomness |
| `client/` | What a browser adds: controls, camera, 3D, sound, screens |
| `server.js` | Hands the files to the browser on this computer. No dependencies |
| `test/`, `tools/` | Tests, benches to look at things, bots' tournaments that check the balance |
| `tools/roblox/` | Turns `shared/` into Luau and proves that both play the same game: [docs/ROBLOX.md](docs/ROBLOX.md) |

The rules decide everything, 60 times a second. A player sends what their hands want and is shown what has happened a few hundredths of a second ago: here by a
room inside the page (`shared/room.js`), on Roblox by its servers. To feel how a fight is over that distance, write `?line=80,30,2` behind the address: 80 ms
there and back, packets up to 30 ms late, 2 snapshots in a hundred lost. The options have it too, under "The fight".

For a phone, or to show it to somebody, the page can lie on any website that holds plain files: `node tools/demo.mjs <empty folder>` copies what it needs.

## Small print

All people, places, postcodes, crews and brands in this game are made up. Real knives are for onions. If carrying one ever seems like a good idea, talk to somebody
first. In the UK, [Fearless](https://crimestoppers-uk.org/fearless) is anonymous, and [Childline](https://www.childline.org.uk) is free on 0800 1111.

Uses [three.js](https://threejs.org) (MIT licence) and the fonts Archivo Narrow and Cabin (SIL Open Font Licence); the licences are next to the files. Anatomy:
BodyParts3D, © The Database Center for Life Science (CC BY 4.0), modified by [open-anatomy-3d](https://github.com/MervinR07/open-anatomy-3d) (CC BY 4.0) and by this game; female organs:
Human Reference Atlas 3D Reference Organs, HuBMAP (CC BY 4.0).
