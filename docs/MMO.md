# The streets on Roblox: servers, saving, fairness, safety
Research and plan, 25 December 2026. What the town is and how it plays: `docs/STREETS.md`. How the code gets there: `docs/ROBLOX.md`. (F7) is source 7
at the end. *Suggested* marks what the owner should decide. `CLAUDE.md` rules over this file.

## What the research says
- **One strict life and a long grind do not fit together.** If every fight can end a life, an average player (wins half, is finished in half of the
  rest) lives 4 fights, a very good one (wins 8 of 10) lives 10. All 40 body steps take about 185 good fights of 50 Graft, half their effect about 65.
  So a finished life costs the body and what one carried; house, stash, crew, name and half of the skill with weapons stay, jobs and gym go on
  without risk, and letting somebody go has to pay. If lives still turn out too short: three scars instead of one death (*suggested*, as in F3 and F4).
- **Danger draws people in, unfairness drives them away**: gear lost to a stutter (F2), no goals (F8), crowds (F7), and above all "super veterans that
  so vastly outskill you, that you have no time to learn" (F5). Who meets whom matters more than any number in the grind.
- **Ragdoll fights and street games are wanted on Roblox right now** (F1). We found none in which skill decides and the town remembers. So: small and early.
- **Status needs an audience that knows you.** A name among a million strangers is worth nothing, one among three hundred regulars is worth hours.

## One server is one Camlock
- **16 people**, strangers from out of town and people who live there (bots) fill it up. Native Luau, one core of our machine: a step costs 0.5 ms with 2
  fighters, 1.7 with 8, 3.6 with 16 (at worst 7), and may cost 16. Roblox's own servers are not measured and may well be slower.
- **A manor** (*suggested*): everybody belongs to one of many Camlocks with about 300 regulars, and Roblox is told to put them together (F12). Records,
  statue and walls belong to the manor (memory store, a key each), the fox to the server: it is where its person is. Friends can visit each other's.
- **Doors**: eight houses with two flats each (`ROOMS` and `houseOf` in `shared/town.js`), enough for 16 people. Whoever has none gets the next one that
  falls free.
- Passers-by, trolleys, prices and strangers with a price on their head follow from the clock: no traffic, and everybody sees the same.
- Later: a second district as a place of its own behind the station's gates; agreed fights and football on private servers.

## Saving
- One key per player, `User_<id>`, under 4 kB: the save of `docs/STREETS.md`. `UpdateAsync` with a session lock, or things get doubled (F14). It is all in
  `tools/roblox/place/keep.luau` (its head says what it promises, its end how a server hooks it in), and `test/keep.test.js` tries to lose and to double things.
- When: hitting the floor, a fight settled, buying, coming home, every 3 minutes, leaving, server closing (30 s for it, F17).
- First the loser, then the winner, both with the number of the fight, through however many hands it goes: in a crash a thing may get lost, never
  doubled, nothing is booked twice.
- A server asks Roblox for 600 requests a minute and 40 more for everybody on it. It gets 60 otherwise, and an empty one that is shut down is not done in time.
- **After an update restart all servers**: on an old one, whoever owns something that it has never heard of is only a guest.
- A key that cannot be read: one may walk about, but not carry or lose anything. The last five fights stay in it, for Roblox's copies are one per hour (F15).
- Delete everything about somebody when asked to (F15): their life by a template at Roblox, the rest with
  `forget.luau`, which says how to do both. What people type is never stored.

## Fair streets
- **Newcomers** cannot be hurt for three minutes and as long as they carry next to nothing; whoever attacks somebody without a name gets nothing for it.
  Their first servers have other new faces and bots in them. 7 of the 10 top complaints about Mordhau are that beginners have no chance (F5).
- **No stab in the back**: the first blow at somebody whose weapon is put away can scratch, never beat, and brings the attacker no name.
- **Crowds**: beaten by several, one can only be let go. Crews of five at most, and none owns more than a wall. Others weaken crowds too (F3, F7).
- **The same two again and again** bring each other next to nothing (`again` in `shared/grind.js`), and so do people far apart in skill.
- **Pulled plug**: the server cannot tell it from a bad line (F17), so one rule for both. The body stays for 20 s; come back and go on, or be treated like
  somebody who was beaten and let go. If our server falls, nobody loses anything (F9). An empty server is shut down at once: then they pay without the 20 s.
- **Revenge is a letter, not a hunt** (later): whoever was finished may ask for one rematch within a week. The other may say no. Nobody is ever tracked.
- **Cheats**: the client sends buttons, aim and wishes, never positions, hits, prices or things. What is left are programs that parry by themselves: count
  parries quicker than people are, look at the worst by hand, ban together with their other accounts (F18).

## Money and things
- Ps come only from work and from people beaten; they go into food, repairs, things, the house. `shared/trade.js` is the one table for all of it, and the bots'
  evenings in the tests say what a working hour brings. Watch on Roblox: how many Ps are made and used per hour and head; if more are made, the house grows.
- **No handing over of Ps or things** at first: that is what sellers and second accounts live on. A weapon on the ground goes back to its owner after 45 s,
  and only somebody of the same crew or the winner can pick it up before.
- **Never earned**: harder, quicker or longer blows, or less warning for the other one. Everything maxed out may win 57 to 64% against an equal newcomer and
  must lose to somebody one level better: `node tools/tourney.mjs --suite grind` has to prove it after every change.
- **Never sold**: Ps, Graft, things, a quicker way up, a way back from death, anything of the signs of status. Others do sell those (F3, F8, F10).
- **Never at all**: boxes with a surprise, bets, streaks that break, offers that run out, adverts. Three quarters of the players are under 18 (F19).
- **May be sold later**: looks that hide neither outline nor weapon, haircuts, colours for a front door, own servers without stakes. What is paid for can
  never be lost, and what can be lost is never for sale (F16).
- What keeps people without tricks: getting better, choosing their own way, belonging (F23). The first three jobs of a day bring double instead of daily
  rewards (F24); then the game says: good place to stop (F25). Faith clothes are free for everybody, never on sale, never at stake.

## Safety
- **Talk** only through `TextChatService`: it filters, takes an age check, and only similar ages may talk (F22). So everything one needs is there as set lines
  and gestures too. Names of crews are put together from two lists, murals are painted by the game: nothing free to write on a wall.
- **Crews, not gangs**: belonging to or praising real criminal organisations is forbidden (F27). We found no rule that names invented ones, and other games
  have them; what is forbidden or refused in the end is decided by Roblox. So: colours and funny names, no signs, no drugs, no guns waved about, no crime
  as a job, no copying of real cases, and the help numbers for young people in the game's menu.
- **The label** (F21): heavy realistic blood is for adults with ID, and pictures of wounds can be refused whatever the label. A game about London knife fights can
  count as a sensitive issue: 16+, and hardly recommended. The game must be good without blood.

## What runs where, what we have, what is missing
- **Server**: fight, bots, town, saves, who meets whom. **Client**: buttons, aim, camera, drawing, sound, screens, own body a little ahead. A fighter is 93 bytes
  a packet, and only those within 45 m are in it: whoever you fight comes 30 to 60 times a second, all others 10 times: under 25 kB a second. Cut limbs are
  ready meshes. Roblox's physics and server authority are not used (F20).
- **Runs in Luau already**, checked bit by bit: fight, 13 weapons, armour, injuries, bots, arenas, lives, grind, packets, the map of the town.
- **Missing**: Roblox Studio (never run there), drawing, sound, saving, 16 people instead of 8, manors, bans.

## Order of building
Strangers play every step before the next one starts: 300 fights between people show a win share to within 6%, 1,000 to within 3%. In brackets: new
lines of code, guessed. Writing them is the smaller half; looking, measuring and changing is the bigger one.
1. **A duel** (2,500): two people, one arena, light blood. Is it the same fight (F2)? Do eight stay under 5 ms on a real server? If not, think again.
2. **Camlock for eight** (3,000): walking, shops, jobs, bando, saving, bots. Open to everybody over 16. How many let go? How long do lives last?
3. **Crews, walls, names, the fox, the statue** (1,500), 16 people. 4. **Manors**, matching, letters (1,000). 5. The ring, football, busking. 6. A second district.
Watch from step 2 on: how many of the beaten are finished (over half: letting go has to bring more), fights per life, maxed out against newcomers.
Only a person can open Studio and look, prove an age, publish, try it on a phone, and answer reports every day once strangers play. Who will?

## Risks and questions for the owner
- **Roblox may be too slow**: its servers (then 8 instead of 16 people, or rented power, F11) or the line: a parry is open for 0.2 s, a knife lands after
  0.35, and a line eats 0.05 to 0.15 of that. Step 1 measures both; matching can prefer near servers (F12).
- **People find tricks that bots do not**: blows hidden in odd movements drove a former top player out of Mordhau (F5). Close such things at once.
1. **Finished**: is the first death the end of a life, as now, or the third (three scars)?
2. **Who may play?** Suggested: 16+ with light blood first. From 9 later, if wanted: ID or face check, two-step login, a fee or subscription, 100
   plays by keen players over 16 (F21). All the blood only as a second game for 18+, because one label holds for a whole game.
3. **Zombie Knife and Samurai Sword** are both on Britain's list of banned weapons (F26). Keep them, or a garden machete and something shorter?
4. **Free** (suggested), or 200 Robux to get in, like Deepwoken (F10)? That keeps throwaway accounts out, but other people too.
5. **Manors** of 300 regulars, or everybody with everybody?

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
- F27 https://en.help.roblox.com/hc/en-us/articles/203313410-Roblox-Rules-of-Conduct; opinions, not rules: DF/are-gang-related-aspects-allowed-in-games/394215
- **Not verified**: how fast Roblox's servers and lines are, which label we get, how lost limbs without blood are rated, whether people stay.
