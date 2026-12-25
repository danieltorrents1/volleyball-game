# London Simulator

A 3D ragdoll fighting game for phones on the same Wi-Fi or hotspot. Tracksuits, puffer jackets, estates, and whatever was
lying about: kitchen knives, a samurai sword, Nan's brolly, a firework in a drainpipe. Two to eight players, bots included.
Limbs come off. Nothing is left to luck.

![Fight on the estate](docs/fight.jpg)

## Play together

Everybody needs only a browser. One device runs the game, all others join it. **All of them have to be in the same Wi-Fi or
hotspot.**

### With a computer (best)

1. Install [Node.js](https://nodejs.org) if the computer does not have it. It is free.
2. Download this game (green button "Code", then "Download ZIP") and unpack it.
3. Double-click **Play on Windows** or **Play on Mac**. On Linux, run `./play.sh`.
4. A QR code appears. Scan it with the phones, or type in the address below it.

Nothing else has to be installed, and it works without internet.

### With an Android phone instead of a computer

1. Install [Termux](https://f-droid.org/packages/com.termux/) from F-Droid.
2. Type these lines, one after the other:
   ```
   pkg install nodejs-lts git
   git clone https://github.com/danieltorrents1/volleyball-game
   cd volleyball-game && ./play.sh
   ```
3. This phone plays along at `http://localhost:3000`. The others scan the QR code.

### With nothing but phones

This needs the game on a web page with `https` (see [Put it on the web](#put-it-on-the-web)). One phone taps **Host a game** and gets a
code of four letters, the others tap **Join with a code**. The internet is only needed for the moment of joining: after that
the fight goes straight from phone to phone. The host's screen has to stay on.

### If somebody cannot get in

- **Same network?** Mobile data off, Wi-Fi on. A VPN has to be off as well.
- **Windows asks about the firewall** at the first start: allow it for private networks. Otherwise nobody gets through.
- **Guest Wi-Fi** in hotels, cafes and schools keeps devices apart on purpose. Open a hotspot on a phone and put everybody in it.
- The address starts with `http://`, not `https://`.

## Controls

| | Phone | Mouse and keys | Gamepad |
|---|---|---|---|
| Walk | left thumb | W A S D | left stick |
| Cut, along the line you draw | swipe | drag | flick right stick |
| Stab, or shoot | tap | click | right trigger |
| Heavy blow | hold, then swipe or let go | hold | hold right trigger |
| Block; just before the blow lands: parry | Block | right button or Shift | left trigger |
| Dodge, duck, hop, dropkick | Dodge | Space | A |
| Grab, headbutt, bandage, throw | Grab | E | X |
| Hype, when it is full | the bolt | C | B |

**You hit what you aim at.** The part under your finger lights up and says its name. A blade cuts tendons, a point goes deep, a
bat breaks bones, and each wound does what it would do: a cut hamstring limps, a broken hand drops things, an open artery has to
be tied off before it runs out. "How to fight" in the menu explains all of it, and "Learn to fight" lets you try it on somebody who
has agreed to be hit.

**How to win against somebody better:** wait. A parry in the last tenth of a second beats any attack, a cut towards the side it comes
from beats it too, and a dodge at the last moment makes your answer faster. All of it is timing, none of it is chance.

## Put it on the web

The game is a folder of plain files without a build step. Any static host with `https` will do, for example GitHub Pages: Settings,
Pages, "Deploy from a branch", choose the branch and the folder `/ (root)`. Then phones can host for each other with a code.

## For developers

| | |
|---|---|
| `shared/` | The game itself: physics, fighters, injuries, armour, weapons, arenas, bots, rules, packets. No browser, no Node, no randomness from outside. |
| `client/` | What a browser adds: controls, camera, 3D, sound, menus, smoothing between two pictures of the server. |
| `server/` | A small web server with WebSockets. No dependencies. |
| `test/` | `npm test` |
| `tools/` | `tourney.mjs` lets bots fight thousands of rounds to check the balance; the pages in it show weapons, fighters, sounds and menus. |
| `tools/roblox/` | Translates `shared/` into Luau and proves that both fight the same fight. The plan is in [docs/ROBLOX.md](docs/ROBLOX.md). |

The server decides everything, 60 times a second. Phones send what their thumbs want and draw what they are told, a few hundredths of
a second in the past. One room, `shared/room.js`, runs in Node, in the browser of a phone that hosts, or in your own browser when
you practise against bots.

## Small print

This is a cartoon. All people, places, postcodes and brands in it are made up, and E21 does not exist. Real knives are for onions. If
carrying one ever seems like a good idea, talk to somebody first. In the UK, [Fearless](https://crimestoppers-uk.org/fearless) is
anonymous, and [Childline](https://www.childline.org.uk) is free on 0800 1111.

Uses [three.js](https://threejs.org) (MIT licence) and the fonts Archivo Narrow and Cabin (SIL Open Font Licence). The licences are next to
the files.
