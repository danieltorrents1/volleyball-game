# How One Life becomes a permadeath MMO on Roblox

Plan and research, no code. For the owner (first half) and for whoever builds it (all of it). (F1) points to the facts with links at the end.
Read `CLAUDE.md` first, `docs/ROBLOX.md` for the port. Everything here grows out of `shared/life.js`; the grind itself is `shared/grind.js`.

## The idea in five lines
1. An estate and its streets in London, full of real people. You walk out of your door with one life and whatever you carry.
2. Fighting is exactly the fight we have: same blows, same timing, no luck. Whoever is beaten lies there for six seconds, and the winner decides.
3. What you carry can be taken. What you have learned half stays. Who you were is remembered for good.
4. Hundreds of hours of training, craft and names to make, and at the end of it an edge of 6 in 10, never a win for free.
5. A place to be with friends on the nights you do not want to fight. Nothing to buy that helps you win.

## Three findings that shape everything
- **A strict single life does not fit a long grind.** With everything at stake in every fight an average player (wins half, is finished in half of
  the lost fights) lives 4 fights, a good one (wins 8 in 10) 10. Nobody would ever see 200 nights. So: scars, and streets without death (below).
- **One street = one simulation of up to 16 people.** Measured in native Luau: 8 fighters 3.4 ms per step, 16 6 ms, 24 9.7 ms; a step may take 16.
- **Most of Roblox is under 18.** Full gore is for verified adults only (F1). The game has to be good without it, as it is today on the low setting.

## The world
| place | people | rules |
|---|---|---|
| The Ends: home, by day | 30 | safe. No blow counts except in the ring and in the cage, by agreement. Nobody loses anything |
| Day streets | 16 | gloves off, but nobody dies: beaten means home with a black eye. Little to win. Newcomers start here |
| Night streets | 16 | everything at stake, as in One Life now. Best Graft, best things, and the only place where names are made |
| The meet | 2 to 8 | a server of its own for an agreed fight: one against one, crew against crew, rematches |

Day and night are the same streets in two kinds of light: half the building work. The six arenas of today become corners of three streets.
Things to do at home without a fight: **gym** (pads, bag, rope: short exercises in timing), **garage** (sharpen, tape, mend), **market** (swap things),
**barber** (hair, beard, and the news: who beat whom), **chicken shop** (heal, sit together, photos of past lives), **football cage** (five a side with
the ragdolls we have). No crime jobs, no drugs, no robbing of shops or passers-by. Faith clothes are free for everybody and never at stake.

## A night and a week
- **Night (25 min):** take the one free thing of three. Pads at the gym, one step for the legs. Tape the handle. Night bus. Two or three meetings:
  one walks past, one squares up fairly, one crew you run from. What you won counts when you are home: one more fight, or the bus? That is the choice.
- **Week:** weekday nights; football on any evening; crew against crew on the bridge; a swap at the market; the three tasks, which wait until done.
  Nothing happens only once. Whoever stays away for a month finds everything as they left it.

## Death, sparing, fame, revenge
- Beaten = on the floor for 6 s, as today. **Spare**: you take the one best thing, and word gets round that you are kind. **Finish**: you take all.
- **Three scars.** Finished means hospital: everything carried is gone and there is one scar more. The third scar ends the life. Ten nights at stake
  without a new one heal one. Average life: 12 fights instead of 4; a good player's 44 instead of 10. The newest scar can be seen: people know.
- **After a life**: body to nothing, proficiency to half, things to the winner. Kept for good: Rep and title, photo in the chicken shop, looks, crew.
- **Fame** is what others see: nights lived, fair fights won, people spared. Finishing somebody far weaker earns nothing and is told at the barber.
- **Revenge** is a letter, not a hunt: whoever was finished may ask once for a rematch in a meet. The other may say no. Nobody is ever tracked.

## Newcomers, gangs, pulled plugs
- **New faces** (first ten nights) cannot be finished, meet other new faces and bots, and lose that shield when they pick a night street themselves.
- **Worth**: beating somebody far weaker brings next to no Graft or fame, and the same person again and again brings less each time.
- **Nobody dies to a crowd**: hurt by three or more within 30 s, you can lose one thing, not your life. Crews are four at most, one crew per street.
- **Square up**: two who both raise their hands fight alone; blows from others do not count until it is over.
- **Pulled plug**: the server cannot tell it from a bad line, so one rule for both. In a fight your body stays for 20 s; come back and go on.
  Afterwards it counts as walked out: the best thing is gone, or a scar if you were on the floor. If the server itself goes down, nobody loses.

## The grind, in short (rules and sums: `shared/grind.js`)
Body: 7 things, 10 steps each, 40 of 70 at most. Proficiency: 10 steps for each weapon, by using it well. Gear: Sorted, Solid, Mint; the state goes
with the thing. One currency, **Graft**, earned by finishing a night and fighting well against equals. To fit lives of 10 to 40 nights the first steps
must be cheap: half of the whole edge within 15 nights, the rest is for the few who live long. Day streets pay a third of the night.

## Balance: what may never be sold or earned
- **Never earned:** harder, quicker or longer blows, a shorter warning for the other one. Everything maxed out wins 57 to 64%, checked by the tourney.
- **Never sold:** anything that touches a fight, a way back from death, scars healed, Graft, things, a place in the queue, anything one can lose.
- **Never at all:** boxes with a surprise, bets, streaks that break, offers that run out, adverts for power, pressure to spend or to stay up late.
- **May be sold:** looks that hide neither outline nor weapon, haircuts, crew colours, moves for a win, own servers for friends. Kept for good.

## Economy
Everybody can own each of the 23 things once and Graft cannot be given away: nothing to hoard, no prices, so no inflation and no gold sellers.
Things come from the stall (one a night) and leave by breaking, by accidents and because a winner already has them. Swaps: one for one, at the market
only, both see both things and confirm twice, three a day, not in the first ten nights. Watch one number: things per living player.

## Saving
- One key per player, under 4 kB: life, book, profile, wardrobe. Written with `UpdateAsync` and a session lock (server id, time).
- When: at the start of a night, when somebody hits the floor, when a fight is settled, every 3 min, on leaving, in `BindToClose` (30 s).
- The loser is written before the winner: in a crash a thing may get lost, never doubled. Each fight has a number, so nothing is booked twice.
- If the data cannot be read: no play for stakes. Better to wait than to overwrite a life. Lives are restored only after a failure of ours.

## What runs where
| server | client |
|---|---|
| fight, match, bots, life, grind, swaps, saving, who meets whom | buttons and aim (15 bytes), drawing, sound, camera, screens, own body a little ahead |

The client never says where it is, whom it hit or what it owns. That kills speed, reach and item cheats. What is left: programs that parry by
themselves. Against them: count parries quicker than people can react, look at the worst by hand, ban with alternative accounts.

## What we have and what is missing
- **Have:** the fight, 13 weapons, 10 pieces of armour, injuries, bots, six arenas, lives, book, Rep, tasks, netcode, all of it translated to Luau.
- **Missing:** everything in Roblox Studio (never run there), drawing and sound there, saving, places, crews, swaps, walking home, football, screens.

## Order of building: each step can be played
1. A duel in Studio: two people, one arena, no blood. Measure the step time on a real server. **If 8 fighters take over 6 ms, stop and think.**
2. One Life for eight: today's nights with saving, scars, book.
3. Home: door, gym, garage, chicken shop; meets with friends.
4. Streets by day for 16. 5. Streets by night, crowd rule, pulled plugs. 6. Market and swaps. 7. Crews and rematches. 8. Football.

## Risks and questions for the owner
1. Three scars, or one life and done? 2. 16+ without heavy blood, or 18+ with everything? 3. Is the owner 18 and willing to show an ID to Roblox?
4. London, blades and young people: the press and Roblox may take it for a game about real knife crime.

## Facts
- F1 Realistic blood in quantity: only verified adults (https://create.roblox.com/docs/production/promotion/content-ratings).
