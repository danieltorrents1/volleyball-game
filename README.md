# London Simulator

A 3D ragdoll fighting game on today's London streets. Tracksuits, puffer jackets, estates, and whatever was lying about: kitchen knives, a
samurai sword, a fire axe, Nan's brolly. You hit what you aim at, limbs come off, and nothing is left to luck.

![Some of the people you will meet](docs/cast.jpg)

Made for a PC with mouse and keyboard; phones and gamepads can join in. Two to eight players in the same Wi-Fi or hotspot, bots included, or alone.

- **One Life**: go out with what you own. Lose, and the winner decides whether you keep your things or your life ends there. Then you start again.
- **Quick fights**: last one standing, sides, rush hour and more, in six places in London.
- **Learn to fight**: Big Kev shows you how to block, parry, dodge, box and take somebody's knife off them, in ten minutes.
- **The streets** (being built): an open district to walk about in, with shops, work, crews, and a boarded-up house of your own.

## Play

1. Install [Node.js](https://nodejs.org) if the computer does not have it. It is free, and the only thing the game needs.
2. Download this game (green button "Code", then "Download ZIP") and unpack it.
3. Double-click **Play on Windows** or **Play on Mac**. On Linux, run `./play.sh`.

A window with the game opens. It works without internet.

**Others join** from any device in the same Wi-Fi or hotspot: they scan the QR code in the game with a phone, or type the address below it into a browser.

### If somebody cannot get in

- **Same network?** Mobile data off, Wi-Fi on. A VPN has to be off as well.
- **Windows asks about the firewall** at the first start: allow it for private networks. Otherwise nobody gets through.
- **Guest Wi-Fi** in hotels, cafes and schools keeps devices apart on purpose. Open a hotspot on a phone and put everybody in it.
- The address starts with `http://`, not `https://`.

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

## Without a computer

- **An Android phone as the host:** install [Termux](https://f-droid.org/packages/com.termux/) from F-Droid, then type
  `pkg install nodejs-lts git`, `git clone https://github.com/danieltorrents1/volleyball-game`, `cd volleyball-game && ./play.sh`.
  This phone plays at `http://localhost:3000`, the others scan the QR code.
- **Nothing but phones:** this needs the game on a web page with `https`. It is a folder of plain files without a build step, so any static host will do, for example
  GitHub Pages (Settings, Pages, "Deploy from a branch", folder `/ (root)`). One phone taps **Host a game** and gets a code of four letters, the others tap **Join with
  a code**. After that the fight goes straight from phone to phone. The host's screen has to stay on.

## For developers

Start with [CLAUDE.md](CLAUDE.md) and [docs/STATUS.md](docs/STATUS.md): what the game wants to be, where everything is, what is done and what is next. In short:

| | |
|---|---|
| `shared/` | The game itself: physics, fighters, injuries, armour, weapons, places, bots, rules, packets. No browser, no Node, no randomness |
| `client/` | What a browser adds: controls, camera, 3D, sound, screens |
| `server/` | A small web server with WebSockets. No dependencies |
| `test/`, `tools/` | Tests, benches to look at things, bots' tournaments that check the balance |
| `tools/roblox/` | Turns `shared/` into Luau and proves that both play the same game: [docs/ROBLOX.md](docs/ROBLOX.md) |

The server decides everything, 60 times a second. Players send what their hands want and draw what they are told, a few hundredths of a second in the past. One room,
`shared/room.js`, runs in Node, in the browser of a phone that hosts, or in your own browser when you play alone.

## Small print

All people, places, postcodes, crews and brands in this game are made up. Real knives are for onions. If carrying one ever seems like a good idea, talk to somebody
first. In the UK, [Fearless](https://crimestoppers-uk.org/fearless) is anonymous, and [Childline](https://www.childline.org.uk) is free on 0800 1111.

Uses [three.js](https://threejs.org) (MIT licence) and the fonts Archivo Narrow and Cabin (SIL Open Font Licence); the licences are next to the files. Anatomy:
BodyParts3D, © The Database Center for Life Science (CC BY 4.0), modified by [open-anatomy-3d](https://github.com/MervinR07/open-anatomy-3d) (CC BY 4.0) and by this game; female organs:
Human Reference Atlas 3D Reference Organs, HuBMAP (CC BY 4.0).
