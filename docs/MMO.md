# One Life becomes a permadeath MMO on Roblox
Research and plan, 25 December 2026. (F7) is source 7 at the end. *Suggested* marks what the owner should decide. `CLAUDE.md` rules over this file.
The port: `docs/ROBLOX.md`. What the code calls a night (`shared/life.js`, `shared/grind.js`) is one fight; an evening here has about three.

## The idea in five lines
1. An estate and its streets in a London full of real people. You leave your door with one life and whatever you dare to carry.
2. A fight is exactly the fight we have: real time, same blows, no luck. The beaten one lies there for 6 seconds; the winner finishes or spares.
3. What you carry can be taken off you. What you have learned mostly stays. Who you were is never forgotten.
4. Hundreds of hours of training, gear and names to make, and at the very top an edge of 6 in 10, never a win for free.
5. A home to hang about in with friends when nobody feels like fighting. Nothing on sale that helps anybody win.

## What the research changed
- **One strict life and a long grind do not fit together.** If every fight can end a life, an average player (wins half, is finished in half of the
  rest) lives 4 fights, a very good one (wins 8 of 10) lives 10. All 40 body steps take about 185 good fights of 50 Graft, half their effect about 65.
  So: three scars instead of one death, streets without death, and (*suggested*) steps at a quarter of today's price: half the effect after 17.
- **Danger draws people in, unfairness drives them away**: gear lost to a stutter (F2), no goals (F8), crowds (F7), and above all "super veterans that
  so vastly outskill you, that you have no time to learn" (F5). Who meets whom matters more than any number in the grind.
- **One street is one simulation of 16 people.** Native Luau, one core of our machine: a step costs 0.8 ms with 2 fighters, up to 3.4 with 8, 6.2 with
  16, 9.7 with 24, and may cost 16. Roblox's own servers are not measured and may well be slower; 16 people leave room for that.
- **Ragdoll fights are wanted on Roblox right now** (F1). We found none with lives, things to lose and a home. So: small and early, then grow.

## The world
| place | people | what holds there |
|---|---|---|
| **The Ends**: home | 30 | Safe. Blows count only in the ring and the cage, if both want it, and cost nothing |
| **Day streets** | 16 | Real fights, no death: beaten means a black eye and home. Newcomers start here. A third of the Graft |
| **Night streets** | 16 | A scar and everything you carry at stake. Full Graft, and here names are made |
| **The meet** | 2 to 8 | A server of its own for an agreed fight: rematch, crew against crew, friends. As by day, or as by night if all agree |

Day and night (without and with loss, as in F7) are the same three streets in two lights, which halves the building: estate and kebab shop, station
and bus, bridge and Ben. Our six arenas become their corners. At each end is a bus stop: nobody can be hit in its light, and after 5 s without a blow
the bus takes you home with all you have. Bots fill a street up to eight, so it is never empty. At home, a few minutes each, never a duty:
- **Gym**: pads, bag, rope: short exercises that teach parrying; Graft becomes body steps. **Garage**: sharpen, tape, mend: gear gets better.
- **Market**: one free thing of three for every evening you came home from, and swaps. **Barber**: hair, beards, clothes, and the news of the street.
- **Chicken shop**: a meal heals quicker, crews sit together, photos of past lives. **Football cage**: four a side with our ragdolls (F1).
- **Nowhere**: crime jobs, robbing shops or passers-by, drugs, bets. Faith clothes are free for everybody, never on sale, never at stake.

## An evening and a week
- **An evening, 20 minutes.** Two minutes on the pads, a step for the legs, tape the bat. What do I dare to take? One walks past with open hands; one
  squares up, I win and spare him; three look like trouble: run, bus, home. Graft, gear and names only count at home. One more fight, or the bus?
- **A week.** A few evenings, a meet against another crew, football, a swap, a photo if a life ended. The three tasks of `progress.js` wait until they
  are done (today they are gone at midnight). Nothing happens only once: stay away for a month and everything is as you left it.

## Death and names
- **Spare**: you take the one best thing they carry. **Finish**: all they carry. New: what stays at home is safe for as long as the life lasts.
- **Three scars** (*suggested*, much like F3 and F4): finished means hospital and a scar all can see. The third ends the life; ten night fights
  without a new one heal one. So an average player lives 12 night fights and a very good one 44, or 24 and 112 if only 3 of 10 beaten are finished.
- **After a life**: body, things and unspent Graft are gone. Kept for ever: Rep and title, looks, crew, the photo (F6). The hands remember
  (*suggested*) three quarters, not half: with lives of 12 fights, half never gets anybody beyond step 5 of 10, three quarters to step 6 or 7.
- **Names**: all can see fights lived through, fair wins, people spared. Sparing counts three times as much as finishing, beating the weak nothing.
- **Revenge is a letter, not a hunt**: whoever was finished may ask for one rematch within a week. The other may say no. Nobody is ever tracked.

## Fair streets
- **Newcomers** have ten fights on day streets with other new faces and bots. **Coaches**: an old hand who spars with one until the parries come earns
  Graft and a name for it. 7 of the 10 top complaints about Mordhau are that beginners have no chance and no time to learn (F5).
- **Only one against one can take a life** (*suggested*): hurt by two or more in the last 30 s, you lose one thing and get no scar. Blows from your
  own crew and friends do not count for that. The Graft for one beaten person is shared by all who hit them. Others weaken crowds too (F3, F7).
- **No stab in the back**: the first blow at somebody who is not fighting can wound, never beat. **Square up**: two raise their hands and fight alone.
- **Worth**: matched by skill and body (F12); the weak, or the same face again, bring next to nothing. Crews of four at most, and none owns a street.
- **Pulled plug**: the server cannot tell it from a bad line (F17), so one rule for both. Your body stays for 20 s, as today; come back and go on.
  Otherwise it counts as walking out: the best thing, or a scar if you were on the floor. If our server falls, nobody loses anything (F9).
- **Cheats**: the client sends buttons and aim, never positions, hits or things. What is left are programs that parry by themselves: count parries
  quicker than people are, look at the worst by hand, ban together with their other accounts (F18).

## The grind, never earned, never sold
- Body: 7 things with 10 steps, 40 of 70 at most. Hands: 10 steps per weapon by using it, 66 good fights for one, 860 for all 13. Gear: Sorted, Solid,
  Mint. One currency, Graft, and only fighting brings it. The next step is always in sight (`goalsOf`).
- What keeps people without tricks: getting better, choosing their own way, belonging (F23). So: a body for one life, hands and crews for years.
- The first three fights of a day bring double instead of daily rewards (F24); then the game says: good place to stop (F25).
- **Never earned**: harder, quicker or longer blows, or less warning for the other one. Everything maxed out may win 57 to 64% against an equal
  newcomer and must lose to somebody one level better: `tools/tourney.mjs` has to prove it after every change.
- **Never sold**: Graft, things, a quicker way up, a way back from death, a healed scar, safe pockets. Others do sell those (F3, F8, F10).
- **Never at all**: boxes with a surprise, bets, streaks that break, offers that run out, adverts. Three quarters of the players are under 18 (F19).
- **May be sold later**: looks that hide neither outline nor weapon, haircuts, moves for a win, crew colours, own servers without stakes. What is paid
  for can never be lost, and what can be lost is never for sale (F16).

## Economy without inflation
Nobody can own a thing twice (21 things) and Graft cannot be given away: nothing to hoard, no prices, nothing for gold sellers. One thing an evening
comes in from the stall. Things go out with accidents (as today), with lives that end, and when the winner has them already. New: gear wears back a
step every ten fights, so Graft always has a use. Swaps: one for one, at the market, both confirm twice, three a day, verified accounts only (F18).

## Saving
- One key per player, `User_<id>`, under 4 kB: life, book, profile, looks. `UpdateAsync` with a session lock, or things get doubled (F14).
- When: going out, hitting the floor, a fight settled, coming home, every 3 minutes, leaving, server closing (30 s for it, F17).
- First the loser, then the winner, both with the number of the fight: in a crash a thing may get lost, never doubled, nothing is booked twice.
- A key that cannot be read: no play for stakes. The last five fights stay in it, for Roblox's own copies are one per hour (F15). Letters lie apart in
  a memory store, because the other one's key may be locked.

## What runs where, what we have, what is missing
- **Server**: fight, bots, life, grind, swaps, saving, who meets whom. One Roblox place per row of the table; only the server sends people on (F13).
  At home only the ring and the cage run the full fight; the others just walk.
- **Client**: buttons, aim, drawing, sound, camera, screens, own body a little ahead. A fighter is 93 bytes a packet: whoever you fight comes 30 to 60
  times a second, all others 10 times: 19 to 25 kB a second. Cut limbs are ready meshes. Roblox's physics and server authority are not used (F20).
- **Runs in Luau already**, checked bit by bit: the fight, 13 weapons, armour, injuries, bots, six arenas, lives, book, Rep, tasks, packets.
- **Missing**: Roblox Studio (never run there), drawing, sound, saving, places, 16 people instead of 8, scars, crews, swaps, home, football, bans.

## Order of building
Strangers play every step before the next one starts: 300 fights between people show a win share to within 6%, 1,000 to within 3%. In brackets: new
lines of code, guessed from the files that do the same today. Writing them is the smaller half; looking, measuring and changing is the bigger one.
1. **A duel** (2,500): two people, one arena, light blood. Is it the same fight (F2)? Do eight stay under 5 ms on a real server? If not, think again.
2. **One Life for eight** (2,000): bots, saving, scars, book. Open to everybody over 16. How many spare? How long do lives last?
3. **The Ends** (2,500): door, stall, gym, garage, chicken shop, barber, meets with friends.
4. **Day street** (1,500, and a street to build): 16 people, bus stops, newcomers, matching. 5. **Night street** (800): fair streets, letters.
6. **Market and crews** (1,200). 7. **Football** (900). 8. Under 16, if wanted.
Watch from step 2 on: how many of the beaten are finished (over half: sparing has to bring more), fights per life, maxed out against newcomers.
Only a person can open Studio and look, prove an age, publish, try it on a phone, and answer reports every day once strangers play. Who will?

## Risks and questions for the owner
- **Roblox may be too slow**: its servers (then 8 instead of 16 people a street, or rented power, F11) or the line: a parry is open for 0.2 s, a knife
  lands after 0.35, and a line eats 0.05 to 0.15 of that. Step 1 measures both; matching can prefer near servers (F12).
- **Roblox decides the label** (F21): heavy realistic blood is for adults with ID, and pictures of wounds can be refused whatever the label. A game
  about London knife fights can count as a sensitive issue: 16+, and hardly recommended. So: the winner's pick, never robbery.
- **People find tricks that bots do not**: blows hidden in odd movements drove a former top player out of Mordhau (F5). Close such things at once.
1. **Everything marked *suggested***, first of all: three scars, or is the first death the end, as in One Life now?
2. **Who may play?** Suggested: 16+ with light blood first. From 9 later, if wanted: ID or face check, two-step login, a fee or subscription, 100
   plays by keen players over 16 (F21). All the blood only as a second game for 18+, because one label holds for a whole game.
3. **Zombie Knife and Samurai Sword** are both on Britain's list of banned weapons (F26). Keep them, or a garden machete and something shorter?
4. **Free** (suggested), or 200 Robux to get in, like Deepwoken (F10)? That keeps throwaway accounts out, but other people too.
5. **Talking** takes an age check, and only similar ages may talk (F22). So begging, squaring up and crew calls are gestures and voices. All right?

## Sources, read on 25 December 2026. R/ = https://create.roblox.com/docs/, DF/ = https://devforum.roblox.com/t/, DS/ = R/cloud-services/data-stores/
- F1 Playing at 11:00 UTC on a holiday: Ragdoll Soccer 22,000, Half Punch 17,500 ("inspired by Half Sword"), BlockSpin 11,700 (street, you drop what
  you carry), Deepwoken 2,100: https://games.roblox.com/v1/games?universeIds=10770730129,10773149360,6765805766,1359573625
- F2 Half Sword's critics miss the demo's feel and lose gear to stutter: https://steamcommunity.com/app/2397300/negativereviews/?browsefilter=toprated
- F3 Deepwoken: a new level heals the first death, the third is the end; leave within 80 s of a blow and you die; escape is easier against many; 1,000
  Robux buy one way back: https://deepwoken.fandom.com/wiki/Death, there also Combat_Tag and Fragments_of_Self
- F4 https://rogue-lineage.fandom.com/wiki/Lives; F6 Hunt: Showdown, kit gone, rank stays: https://huntshowdown.fandom.com/wiki/Hunters
- F5 Mordhau, the ten top rated bad reviews: https://steamcommunity.com/app/629760/negativereviews/?browsefilter=toprated
- F7 Albion weakens crowds from 25 on: https://devtrackers.gg/albion/p/7d1598de-disarray-zerg-debuff; zones with and without loss:
  https://steamcommunity.com/app/761890/discussions/0/591772149599018811
- F8 Tarkov without quests, "nothing to do": https://insider-gaming.com/tarkov-hardcore-wipe-experiment-backfired/; bigger safe pockets for money:
  https://escapefromtarkov.fandom.com/wiki/Secure_containers
- F9 WoW: lives lost to attacks came back, to bad lines never: https://www.pcgamesn.com/world-of-warcraft/wow-classic-hardcore-characters-revive
- F10 Deepwoken sells emotes: https://apis.roblox.com/game-passes/v1/universes/1359573625/game-passes?passView=Full&pageSize=50; TYPE://SOUL sells
  double experience: the same address with 4871329703
- F11 200 people a server at most DF/2294621, power by people present DF/4044040, more for rent R/cloud-services/extended-services
- F12 two signals of our own R/matchmaking/customize-matchmaking; F13 can fail, try again R/projects/teleport, R/projects/teleport-private-servers
- F14 a minute 300 writes and 20 per person present, 4 MB a key DS/error-codes-and-limits; lock DS/player-data-purchasing; letters, 45 days at most
  R/cloud-services/memory-stores; F15 DS/versioning-listing-and-caching; delete on request DS/right-to-be-forgotten
- F16 https://about.roblox.com/community-standards: also no gambling with things of value, nothing that copies real crimes
- F17 R/reference/engine/enums/PlayerExitReason, R/reference/engine/classes/DataModel.md (BindToClose)
- F18 R/production/publishing/account-verification, R/production/bans, R/scripting/security/server-side-detection
- F19 74% of those with a checked age: https://s27.q4cdn.com/984876518/files/doc_financials/2026/q1/Q1-2026-Earnings-Shareholder-Letter.pdf
- F20 R/projects/server-authority, R/reference/engine/classes/EditableMesh.md; what we do use: R/workspace/streaming
- F21 light realistic blood: Moderate, from 9; heavy: Restricted R/production/promotion/content-ratings, R/production/publishing/kids-and-select
- F22 R/chat/guidelines, set phrases R/chat/quick-words, voice from 13 R/chat/voice-chat, https://en.help.roblox.com/hc/en-us/articles/39143693116052
- F23 "competence, autonomy, and relatedness": https://repository.essex.ac.uk/7228/; F26 https://www.gov.uk/buying-carrying-knives
- F24 One rule, hated as a penalty, loved as a bonus: https://www.psychologyofgames.com/2010/03/framing-and-world-of-warcrafts-rest-system/
- F25 Natural breaks for children: https://www.mishcon.com/news/ico-publishes-new-top-tips-for-games-designers
- **Not verified**: how fast Roblox's servers and lines are, which label we get, how lost limbs without blood are rated, whether people stay.
