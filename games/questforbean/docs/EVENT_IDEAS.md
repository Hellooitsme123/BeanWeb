# Event ideas

A pool of Slay-the-Spire-style events for every region, built on the lore that's already in the game. Ideas only: nothing here is in data.js yet.

- **Text:** the hooks are drafts in the game's past style. Rewrite them in your voice.
- **Numbers:** all first guesses (veto any of them).
- **Syntax:** see `docs/WRITING.md`.
- **New effects:** every event marked **NEW** needs a small engine addition (listed at the end). The rest can be written today with `custom` choices, `scene`, `showcard`, `chance`/`fail`, flags and `.IF`.

## Status

**Added (batch 1):** 3, 4, 10, 11, 12, 13, 15, 19, 21, 22, 26, 28, 29, 34, 36, 37, 38, 39, 42, 43, 44, 45, 46, 47, 50, 51, 52. These differ from the text below:

- **13 Escaped Clone:** if you already have Clerk Quincy, "Introduce Him to Your Quincy" gives 50 coins instead of a second relic.
- **15 Coat Check:** gives a Cultist Coat item, not a red star medallion. The coat raises the bridge password's odds, and the masked group notices it.
- **21 Keycard:** it also lets Adoba out at the Shipping Sector, so it works at 2 of the 3 factory stops.
- **22 Enchanting Machine:** the purple can costs 20 max health.
- **26 Firefighters:** pointing at the arsonist is only a flag (the Coda news shows his mugshot). It doesn't change the Dying Husk fight.
- **28 Bandit Camp:** Lord K does destroy cities, without meaning to. It comes after half of the bandit fights.
- **29 Ghost Warrior:** the village marched on Lord K because he carried something powerful the king wanted. It stays vague on purpose.
- **38 Window Washer:** washing costs 15 health.
- **39 Protest:** as the Nephew you're recognised and run, with no choices.
- **43 Bridge at 7pm:** knowing the chant weakens the red star fight in the Filo desert (`cultChant`). Failing the password fights the new Red Star Cultists.
- **50 Mirage:** 50% to reach Quincy's Oasis (a placeholder stop for now), 100% with a Crimson Telescope.
- **52 Explorer:** in Feebole. His shortcut skips the fisher fight.

**Batch 1b:**
- **7:** an option at Construct's Hole. If you fill it, the jump is gone, and Construct is friendly in Coda. If you jump, he turns up in Feebole.
- **17:** overhearing gives you the new password, Crimson Dawn. At the bridge it always works.
- **24:** rare (about 7%). Pick a bean (heal to full, +15 max health) or water the plant (Real Bean Seeds). Janjo can taste one. These are kept for a possible ending.

**Feebole (2026-12-26):** 53, 54 and 56, in a `feeboleEvents` pool (2 of the 3, after the Mining Store).
- **53 Fish Market:** the rare fish is the Prize Catch (+1 mana gain), which spoils into the Rotten Fish (+5 poison) after 8 won battles. Each haggling round lowers the price but takes a battle off. Up to 3 rounds; a failed bluff ends the haggling. Insulting the fish fights the Fisherman's Cousin, and the fish you win spoils after 2 battles.
- **54 Feebolum Coating:** 60 CC, coats one card (+25% attack, Brittle every battle). No raw feebolum item for now.
- **56 Message in a Bottle:** the note depends on a flag (the garden, the arsonist, the fire, the testers, the cult, the bandit map), with a default.
- **55 Half-Stone:** dropped for now (nothing sets `freed_halfstone`).

**Still open:** 23, plus 1, 2, 5, 6, 8, 9, 14, 16, 18, 20, 25, 27, 30–33, 35, 40, 41, 48 and 49.

## How events would be placed

Each region gets an event pool in `eventPools`. A stage pulls 1–2 events from it with `{gap: "owarpEvents", count: [1,2]}`.

`rollPool` already does what the pools need:
- each event shows up once per run;
- `weight` sets how often it's picked;
- `when` hides an event until it makes sense (for example `{flag: "visited:shippingsector"}`).

With 6–10 events per region and 1–2 rolled per stage, two runs through the same stage rarely look the same.

| Pool | Fits into stage | Events below |
|---|---|---|
| `owarpEvents` | 1.adventureStart (after Tallmart) | 1–7 |
| `undergroundEvents` | 1.holeOfOpportunities, 1.desolateOpening, 1.marcoLabs | 8–14 |
| `clubEvents` | 1.danceClub | 15–20 |
| `factoryEvents` | 1.beanFactory | 21–25 |
| `fireEvents` | 1.burntFactory | 26 |
| `roadEvents` | 1.lordKSearch | 27–35 |
| `codaEvents` | 2.codaCity | 36–44 |
| `libraryEvents` | 2.ancientLibrary | 45–47 |
| `filoEvents` | 2.filoFields | 48–52 |
| `feeboleEvents` | 2.feebole | 53–56 |

## Lore threads these build on

| Thread | Already in the game | Events that grow it |
|---|---|---|
| **The beans are fake** | Adoba, the taste testers who can't leave, Maroon Bean #5, the Bean Enchanting Machine | 5, 21, 22, 23, 24, 25, 38, 42 |
| **The simulation / DRSAM** | Outcast Village, Marco's DO_NOT_READ_SIMULATION, the DELETE button, Helloitsme123, "UncleMan is an AI" | 5, 12, 38, 39 |
| **Doubles** | Janjo?, Cheese Dino?, Quincy clones, Cheese Dino "in two places" | 2, 13, 39 |
| **The Red Star** | Masked group, the medallion, Cheese Dino's arm, "STAR OF RED" at the bridge, the shrine, the dead Filo forest | 15, 17, 43, 49 |
| **The cloaked "community"** | Cloaked Human, Sudden Urge, power trades ("our community") | 17, 20 |
| **Lord K and old Owarp** | Ghost warrior, Ancient Castle and its ruler, "that tree feels familiar", Tallmart Roof history | 27, 28, 29, 30, 46 |
| **The stone** | Rock people, the Transformer, the Rock Charm | 9, 10, 55 |
| **The empty road** | No travellers, Traffic Lord, "cars are expensive", Interstate | 31, 32, 33 |
| **Quincy** | Tallmart clerk, the amalgamation, Cloning Bay | 2, 13 |

**One thing worth deciding: doubles and the Bean Duplicator.** Janjo has a stand-in, and Quincy has clones in a lab (there is only one Cheese Dino: his copy at the gate was removed). Everyone is looking for a relic that *duplicates*. If you want, the doubles could quietly be what the Bean Duplicator does, or what it already did. Events 2, 13 and 39 only hint at it, so the answer stays open.

## Event shapes (StS archetypes)

Use a mix so stops don't all play the same:

- **Trade-off:** two good options, each with a cost (Golden Idol).
- **Gamble:** shown odds, which the run can change (Wheel of Change). Uses `chance` and `chanceBonus`.
- **Pay to remove / upgrade / transform a card:** (Purifier, Upgrade Shrine). **NEW** `pickcard`.
- **Curse for reward:** gain Emptiness for something big (Cursed Tome).
- **Fight or talk:** a choice that starts a fight (`setloc` to an `…appear` stop) or avoids it.
- **Multi-step scene:** a conversation that escalates (Mind Bloom, Knowing Skull). Uses `scene`.
- **Callback:** an event that only appears, or changes, because of something earlier. Uses `when` and `.IF`.

---

## Owarp

**1. The Honesty Box** `beanmelonstand`
UncleMan's beanmelon stand, unattended. A tin box read _PAY WHAT YOU OWE_.
- **Pay 20 CC:** heal 25.
- **Take one, don't pay:** maxheal +5, sets `stole_beanmelon`. It's read at the UncleMan Statue: a beanmelon rind has been placed on the statue's head, "as a warning".
- **Leave a coin and a note:** sets `left_note`. Rictor reads it out loud later: "He framed it."
- `.IF{character:greg|The box had a second sign taped to it: NOT YOU, GREG.}`

**2. Quincy's Night Shift** `quincyshift`
Quincy was asleep at the register again (the voice at Sudden Urge was right). His name tag was crooked.
- **Wake him:** coupon10, "Thanks. I keep losing time."
- **Restock a shelf for him:** heal −10, +30 CC.
- **Straighten his name tag** (`once`): it read **QUINCY #4**. Journal entry; sets `quincy_number`. At the Cloning Bay: `.IF{flag:quincy_number|The pod's label read QUINCY #5.}`

**3. LOST: SPEARMAN** `lostposter`
A poster on a lamppost: _LOST SPEARMAN. ANSWERS TO "SPEARMAN". REWARD._
- **Show a card** (`showcard`):
  - a Spearman: the owner cried and paid 40 CC;
  - any other card: "That's not him.";
  - with `give: true`, you hand the Spearman over (a free card removal for a price in sentiment).
- **Walk on.**

**4. The Cup Hustler** `cuphustler`
A kid with three cups and a card under one. "Thirty coins. Find the card."
- **Play:** 33% chance (+20% with the Crimson Telescope), win 90 CC.
- **Watch him first:** `chance 0.5`. On a win, you catch the trick and he pays you to keep quiet (+25 CC). On a fail, he packs up and leaves.
- Sets `met_hustler`. At Jamodar's dealer: "My little brother says you've got good eyes."

**5. UncleMan's Mailbox** `unclemanmail`
Stuffed so full the lid wouldn't close. The top letter was from _BEANMELON CORP. QUALITY BOARD, RE: TEST BATCH #5 COMPLAINTS_.
- **Read it:** journal entry ("Batch #5 discontinued. Side effects: speed, nausea, 'feeling maroon'"). Sets `read_uncleman_mail`.
  - Adoba later: `.IF{flag:read_uncleman_mail|You: I've seen the letters.}`
  - Combined with `ate_maroon_bean`, an extra line.
- **Bring it to him:** +15 CC, and UncleMan snatches it.
- **Leave it.**

**6. The Tavern Storeroom** `tavernstoreroom` (Janjo-weighted)
The storeroom was empty: shelves of empty cans and a tally on the wall in Janjo's handwriting.
- **Drink the last mystery juice:** 50/50 between heal 30 and heal −15 plus a random card.
- **Count the cans** (`once`): journal entry ("Every can was stamped with the same batch number.").
- **Janjo only:** _Read the stand-in's notebook._ "Day 1. Nobody's noticed. Day 4. I think I'm better at this than he was." Sets `read_standin_notes`, which changes the stand-in fight's text.

**7. Construct's Lunch Break** `constructlunch`
Construct was eating a sandwich on the edge of his half-filled hole.
- **Help fill the hole:** heal −10, +35 CC. Sets `filled_hole`, so Construct in Coda is friendly.
- **Ask what's under it:** "Engineer said fill it. Didn't say why." Journal entry, linking to Marco ("the engineer" in both places).
- If you `jumped_constructs_hole`: he doesn't share his sandwich.

## Underground (Cavern, Desolate Opening, Marco Labs)

**8. Rock Barter** `rockbarter`
A rock dude with a blanket of pebbles, each one painted like a card.
- **Trade a card for a stone card:** **NEW** `pickcard: "give"`. You get a random card with +30% health and −20% attack.
- **Buy a painted pebble** (20 CC): a trinket relic, or nothing ("It's just a pebble.").

**9. The Half-Stone** `halfstone`
A man was stone from the waist down, still talking. "I changed my mind halfway."
- **Chip him free:** heal −20. He gives you his last 50 CC. Sets `freed_halfstone`; he shows up as a miner at the Feebole quarry (event 55).
- **Leave him:** "It's peaceful, really. You stop wanting things."
- **Ask about the Transformer:** journal entry. With the Rock Charm: "You've got it too. In the arms. I'm sorry."

**10. The Shadows' Tithe** `shadowtithe`
The lost shadows asked for a card, "to remember what strength looked like". _Keep this to what they already say: no new Palisade facts._
- **Give a card** (**NEW** `pickcard: "remove"`): +1 discard.
- **Refuse:** nothing happens. They just watch.
- **Ask about the engineer:** journal entry ("He came with drones. He never asked."). Sets `asked_shadows`. At Marco: `.IF{flag:asked_shadows|Marco: The shadows? Squatters. I gave them a whole cave.}`

**11. Employee Snack Machine** `labsnacks`
_MARCO LABS STAFF ONLY. SWIPE ID._
- **Hit it:** 40% chance of Coda Cola ×2. On a fail, it zaps you (heal −10).
- **Use the SXR-500 on it** (`when {flag: "labalarm"}`): the machine explodes into 60 CC and every drone in the lab hears it (`framing` on the Security Checkpoint: drones ×1.15).
- **Leave it.**

**12. Experiment Log Desk** `experimentlog`
A clipboard desk. Three logs, and time to read one before footsteps:
- **TURRET:** the SXR-500 "whispers to test subjects. Undiagnosed." Turns the existing whisper into lore.
- **CLONING:** "Subject Q. Iteration 4 escaped to the surface and got a job at a store." Links to event 2.
- **SIMULATION:** "Founder's instance keeps editing himself into more places." Leave it ambiguous (UncleMan? Marco?).

Each one is a journal entry and sets a flag that Marco can react to.

**13. The Escaped Clone** `escapedclone` (`when {flag: "clonedquincy"}` weighted up; this also fixes the lint warning)
A Quincy in a hospital gown hid behind the racks. "Are you here for the shift?"
- **Help him out:** gain the relic "Spare Quincy" (**NEW** relic, or reuse Clerk Quincy).
- **Turn him in** to the Shop Robot: Armory prices −25% this visit.
- `.IF{flag:clonedquincy|He looked at you. You'd pressed the button that made one of him.}`

**14. Marco's Rubber Duck** `rubberduck`
On a desk sat a rubber duck with a sticky note: _TELL IT YOUR PROBLEM_.
- **Tell it about your deck:** **NEW** `pickcard: "upgrade"` on your weakest card. "Quack." The card feels understood.
- **Tell it about UncleMan:** it squeaks once, and the terminal across the room logs it. At Marco: "You talked to Duck? Duck tells me everything."

## Dance club

**15. Coat Check** `coatcheck`
Ticket #66. The coat they handed you was not yours. It was heavy.
- **Keep it:** a random item. In the pocket, a red star medallion. Journal entry; sets `has_cult_coat`.
  - The masked group then says "You're wearing one of ours", which unlocks a cheaper membership option there.
- **Return it:** +20 CC tip.

**16. Dance-Off** `danceoff`
A circle formed. Someone pointed at you.
- **Dance:** 40% chance.
  - +15% with the Glowrock;
  - +15% with `maxDeck 6` ("travelling light").
  - Win: +70 CC and the crowd. Fail: heal −10, and "Somebody filmed it."
- **Point at someone else:** they dance. Nothing happens to you.

**17. The Bathroom Line** `bathroomline`
Two cloaked people were in line ahead of you, whispering: "The shrine in the desert… when the star is brightest."
- **Lean closer:** 50% chance.
  - Win: journal entry and `heard_cult_plan`, read at the masked group ("You. From the club."). It unlocks a third option there: _Pretend to already be a member_.
  - Fail: they turn around, and a fight starts (cloaked cultist).
- **Wait your turn.**

**18. VIP Rope** `viprope`
A bouncer, a velvet rope and a list.
- **Pay 80 CC:** pick one of 3 upgraded cards (DJ Neon's stash).
- **Show a card** (`showcard`, `minRarity 4`): you get in free.
- `.IF{flag:visited:djneonvictory|Bouncer: You're the one who beat Neon. Go on in.}` sets the cost to 0.

**19. Booth Nap** `boothnap` ("You haven't slept in a while.")
- **Nap:** heal 35, with a 30% chance someone lifts 40 CC (unless you have a relic that guards coins).
- **Nap with your backpack as a pillow:** heal 20, safe.

**20. The Community Recruiter** `recruiter`
A third cloaked man. "You've traded with us twice. The community is impressed."
- Only appears if you took both power trades. Add `setflag` to those two choices, then use `when {flag: "traded_discard"}` plus a `.IF` for the second.
- **Join:** gain a strong card plus Emptiness ×1.
- **Refuse:** he sighs and the lights flicker.
- Pays off a thread that currently goes nowhere.

## Bean factory

**21. The Lost Keycard** `keycard`
On the floor near the conveyors: a keycard, lanyard and all. The photo was smudged.
- **Take it:** sets `has_keycard`. At the Taste Testing Sector, a new choice appears: _Unlock the doors._
  - The testers run. XSnipe11 gives you a card.
  - Sets `freed_testers`.
  - At the Bean Tower screen in Coda: `.IF{flag:freed_testers|…MASS RESIGNATION AT FACTORY #12…}`
- **Turn it in** to the sleeping guard: +40 CC.

**22. The Bean Enchanting Machine** `enchantingmachine`
The machine from the security camera, up close. Purple cans dropped out one by one. The input hopper was labelled _SUBJECT B_.
- **Feed it a card:** **NEW** `pickcard: "transform"`. 50% the card comes back upgraded; 50% it comes back as a random card.
- **Drink a purple can:** +2 starting mana, maxheal −10.
- **Look at the input conveyor** (`once`): journal entry. What goes in isn't beans. (You decide what it is.)

**23. Quality Control** `qcline`
A belt of cans and a red reject button. One can was labelled **MAROON #6**.
- **Eat it:**
  - With `ate_maroon_bean`: stronger (+1 mana gain, maxheal −15). "Your hands were a blur."
  - Without: the same as #5.
- **Reject it:** +20 CC bonus "for diligence" from a speaker in the ceiling.
- **Reject every can** (`once`): an alarm goes off and the fight is harder (`framing`), but you get a relic later.

**24. Rictor's Garden** `rictorgarden`
The "cool, lush section" from the camera. Under a lamp grew a single scraggly plant with real pods on it.
- **Pick a real bean:** heal to full, plus a rare relic "Real Bean".
- **Water it:** journal entry; sets `watered_garden`. Rictor: "You found her. Don't tell UncleMan."
- **Janjo only:** _Taste it._ A one-line reaction (the best thing he ever ate).
- **Lore decision for you:** whether real beans still exist, and whether Rictor knows.

**25. Night Shift Workers** `nightshift`
Workers in hairnets on break, staring at a wall clock with no hands.
- **Share food** (give an item): they tell you a way out of the factory, and you skip the next fight stop. **NEW** `skipnext`.
- **Ask how long they've been here:** "What year is it?"
- **Nephew:** they recognise you and go quiet. `.IF{character:nephew|...}`

## Burnt factory

**26. The Firefighters** `firefighters`
Sirens. A truck pulled up to the ashes.
- **Help:** heal −25. Sets `helped_fire`; the Coda news says "a stranger pulled workers out".
- **Hide:** nothing.
- **Point at the arsonist:** +50 CC reward, and he's arrested. The Dying Husk fight becomes easier (`framing`), because the husk saw you do it.

## Road to Coda and Lord K's forest

**27. The Familiar Tree** `familiartree` (the running joke)
- **Carve a mark:** sets `carved_tree`. It's read at Leafo victory, Forest Clearing and Road to Coda 4: "Your mark. You'd been walking in circles."
- **Climb it:** you see Lord K's arena from above. Journal entry; `framing: "lordkScouted"` (enemy ×0.9) on the Lord K fight. **NEW**: framing that applies at a later stop.
- **Hug it:** heal 10. It felt like it had been waiting.

**28. Bandit Camp** `banditcamp` (`when visited:banditsvictory`)
Their fire was still warm. A map was pinned to a stump.
- **Read the map:** journal entry, "LORD K: doesn't destroy cities. Walks AROUND them." Sets `read_bandit_map`.
  - Read at Lord K arena and Lord K victory.
  - It makes the Cheese Dino poster look like a lie. Who made the poster?
- **Take their supplies:** a random item and 30 CC.
- **Wait for them:** fight the bandits again for double loot.

**29. The Ghost Warrior Returns** `ghostwarrior` (`when visited:rottenskeleton`)
He was standing where he died. "This was the village wall."
- **Bury the shield** (`when relic: <shield>`): lose the relic and gain a card for good ("Old Ways II").
- **Ask about Lord K:** he contradicts the poster: "He never attacked us. We attacked him." Journal entry.
- **Tell him Owarp became a city:** he laughs, then fades.

**30. Giant Footprints** `footprints`
- **Measure one:** Lord K is big, but not "double the hotel". Journal entry: the poster lied.
- **Follow them:** you reach the arena faster (skip one road stop), but you arrive tired (heal −15).

**31. The Abandoned Car** `abandonedcar` (pays off "cars are so expensive")
- **Search the glovebox:** an item, plus a parking ticket from Coda dated 40 days ago.
- **Try to start it:** 35% chance you skip to Coda (no Interstate fee). On a fail, heal −10.
- **Sleep in the back:** heal 30.
- Read at Interstate: `.IF{flag:visited:abandonedcar|Interstate: Blue sedan? Out of gas? That's my brother's.}`

**32. The Toll Booth** `tollbooth` (before the Traffic Lord)
A booth made of cones, and a logbook: _DAYS SINCE LAST TRAVELER: 41. 42. 43._
- **Read the log:** sets `read_toll_log`.
  - At the Traffic Lord, a new option appears: _"You're lonely, aren't you?"_, at 70% for `trafficShaken`.
  - This gives the existing fight setup a callback.
- **Steal some cones:** +30 CC from a scrap dealer later, and the Traffic Lord starts Enraged.

**33. The Rest Stop After Dark** `reststopnight`
- **Knock:** 50% chance the shopowner sells you one thing at half price.
- **Sleep on the porch:** heal 25.
- **Leave a coin under the door:** −10 CC, sets `left_coin`. His sister runs the Feebole fish stall: "My brother wrote about you."

**34. Wishing Well** `wishingwell` (a pure gamble)
- **Toss 10 CC:** 25% chance of a random relic. You can keep tossing, and the odds rise 10% each time. **NEW**: repeatable choice.
- **Climb down:** heal −20 and every coin in it (60–120 CC).

**35. The Crows' Nest** `crowsnest` (`when visited:crowattack`)
Everything shiny they had stolen, piled in a nest.
- **Climb up:** 60% for a random card and 50 CC. On a fail, the crows come back (fight).
- **Look for your own stuff:** in Greg runs, "Your IOUs. They'd kept your IOUs."

## Coda

**36. Card Magician** `cardmagician`
"Pick a card, any card!"
- **Show a card** (`showcard`, `give: true`): it vanishes. 60% it comes back upgraded; 40% "Is this your card?" and he hands you a different one (transform).
- **Heckle him:** he makes 20 of your coins disappear.

**37. The Bean Tower Tour** `beantowertour`
- **Take the tour** (30 CC): journal entry, "Beanmelon Corp., founded **12 years ago**." That's the year DRSAM stopped updating. Don't explain it.
- **Sneak off the tour:** 40% chance you find the board minutes ("Chairman UncleMan: absent. Every meeting. For 12 years."). On a fail, security chases you out (heal −15).
- **Gift shop:** a Beanmelon relic at full price.
- **Nephew:** the guide recognises you and lets you skip the line. `.IF`

**38. The Window Washer** `windowwasher`
A scaffold on the Bean Tower, short one washer.
- **Wash windows:** +45 CC.
- **Look in the top floor** (`once`): someone who looked exactly like UncleMan was typing. UncleMan is in Owarp. Journal entry.
  - It feeds the doubles thread. It could be his brother, a clone or the simulation; you decide.

**39. Protest at the Bean Tower** `beanprotest`
Signs: _BEANS ARE FAKE. FREE THE TESTERS._
- `.IF{flag:visited:shippingsector|Adoba was at the front. He'd gotten out.}`
- `.IF{flag:freed_testers|XSnipe11 waved at you.}`
- **Join:** a card from the protesters. Sets `joined_protest`; the Beanmelon guards are harder later.
- **Cross the line:** +60 CC from counter-protesters.
- **Nephew:** someone shouts "That's UncleMan's nephew!" and you either give a speech (chance) or fight.

**40. The Coda Subway** `codasubway`
- **Buy a ticket** (20 CC): skip the next stop. **NEW** `skipnext`.
- **Jump the turnstile:** 60% chance you skip for free. On a fail, a 40 CC fine.
- **Wait for the late train:** another traveller sits next to you. It's Helloitsme123: "You still haven't seen it."

**41. Lost & Found** `lostandfound`
- **Claim something:** describe it right (chance) and get a random item.
- `.IF{flag:visited:danceclubspill|One of your cards from the spill was on the shelf.}` gets the card back.

**42. The Mega-Mall** `megamall` (the "real-life backrooms" you refused to enter)
A **scene** that goes deeper, one floor at a time:
- Each floor offers loot, and the risk of getting lost (heal −) rises.
- On floor 9: an EXIT sign that points to Owarp. Journal entry.
- Turning back is always an option.

**43. Under the Bridge, 7pm** `bridgemeeting` (`when visited:bridge`)
Masked people in a circle, waiting for a password.
- **Say "STAR OF RED":**
  - Without `has_cult_coat`, they're suspicious (chance).
  - On a success: journal entry about the shrine and "the stars align". Sets `infiltrated_cult`, which adds an extra deal at the Red Star Shrine.
  - On a fail: a fight.
- **Watch from the shadows:** journal entry only.
- `.IF{character:cheesedino|One of them had a red star on their arm. Like yours.}` This touches Cheese Dino's mark; only if you want to.

**44. Street Food Cart** `streetfood`
- Three dishes at 25 CC each: a heal, a temporary buff for the next fight, or a mystery dish (gamble).
- **Janjo:** the vendor refuses. "I know what you do to a menu."

## Ancient Library

**45. The Ripped History** `rippedhistory`
_The Founding of Owarp_, with the middle pages torn out. This builds on the Tallmart Roof talk ("At some point there was no Owarp, then there was.").
- **Read what's left:** journal entry.
- **Search for the pages:** 40% chance. On a success, journal entry plus a relic. On a fail, the Owl Librarian notices (fight).
- **Write your own pages:** "No one will check." Gain a random card plus Emptiness ×1.

**46. The Card Catalog** `cardcatalog`
A catalog with a drawer for every card that ever existed.
- **Look up one of yours:** **NEW** `pickcard: "upgrade"`, with a line of that card's history.
- **Look up the Bean Duplicator:** the drawer is empty except for a note: _CHECKED OUT._

**47. The Three Wizards** `wizardsbook` (`when visited:forestcastle`)
A book on Avod, Lappur and Praskim.
- **Read it:** journal entry about the king who captured them. Keep the king unnamed unless you want to name him.
- **Read it aloud:** the spirits' blessing (+10 max health) "for remembering us".

## Filo fields and desert

**48. Subscription Office** `subscription` (after the Filo River knight)
A shack: _FREE TRIAL! CANCEL ANYTIME._
- **Start the free trial:** +1 mana gain for 3 stops, then it charges 80 CC unless you find the "cancel" choice at a later stop. **NEW**: timed effects.
- **Read the fine print** (`once`): the cancel button is in Feebole.

**49. The Dry Farm** `dryfarm`
A farmer whose crops died "since the red star came back".
- **Give water:** heal −15. Sets `watered_farm`; seeds turn up at Feebole as an item.
- **Buy his last melon:** 40 CC for heal 40.
- **Ask about the star:** journal entry. "It comes closer every year. They pray to it in the desert." This links to the shrine.

**50. Mirage** `mirage`
- **Walk to the oasis:** 50% chance you heal to full (+30% with the Crimson Telescope). On a fail, heal −20 from walking in the sun.
- **Ignore it.**

**51. The Buried Bus** `buriedbus`
A Coda bus half under the sand, its route sign reading _CODA → FILO_.
- **Search the seats:** 2 random items.
- **Read the driver's log:** the last trip was the day the roads went quiet. Journal entry.

**52. The Explorer, Recovered** `explorer2` (`when` gave water at Lost Explorer)
He found you again with a map: a free shortcut past one desert stop, and a card.
- If you walked away: he's at Feebole, and he doesn't look at you. (Text only, no punishment.)

## Feebole

**53. Fish Market Haggle** `fishmarket` (a showcase for the `scene` system)
A haggling conversation:
- **Offer:** low or fair.
- **Bluff walking away:** chance-based.
- Each round changes the final price of a rare fish (a relic).
- **Insult the fish:** a fight with the Disgruntled Fisherman's cousin.

**54. Feebolum Coating** `feebolumcoat`
A miner offers to coat a card in feebolum.
- **Coat a card:** **NEW** `pickcard`. +25% attack, and the card gets Brittle.
- **Buy raw feebolum:** an item.

**55. The Half-Stone, Mining** `halfstone2` (`when flag: freed_halfstone`)
The man you chipped free was swinging a pickaxe with two good legs.
- He gives you a relic, "Chipped Stone": once per fight, prevent a card's death.
- With the Rock Charm: "Want me to try on you?" This offers to remove the Rock Charm for a price.

**56. Message in a Bottle** `bottle`
- **Read it:** a random lore fragment, chosen by which flags you have. It's a good place to tie up whatever thread this run touched.
- **Throw it back:** heal 10. Something about the tide.

---

## Recurring characters (one per run, across stops)

- **The Hustler:** cup game (4) → his brother, Jamodar's dealer.
- **The Half-Stone:** cavern (9) → Feebole quarry (55).
- **Adoba:** shipping sector → the protest (39).
- **Quincy #4 / #5:** Tallmart (2) → Cloning Bay → escaped clone (13).
- **The coat with the medallion:** coat check (15) → masked group → under the bridge (43) → Red Star Shrine.
- **Interstate's brother:** abandoned car (31) → Interstate.
- **The explorer:** desert (Lost Explorer) → explorer recovered (52).

## Engine additions these need

Smallest first. Everything else uses what's already built.

1. **`skipnext: true`:** skip the next stop (car, subway, workers' shortcut).
2. **`pickcard: "remove" | "upgrade" | "transform" | "give"`** on a choice: after the pick, click a card in the backpack. Shops and altars already do card clicks, so this generalises them.
3. **Fight framing that lasts to a named stop:** `framing: {name, at: "lordkarena"}`, so a choice now can change a fight later.
4. **Repeatable choices:** the wishing well, with a rising chance.
5. **Timed effects:** "for 3 stops / next 2 fights", then a charge (subscription). The Horned Ember Melon's "next 2 fights" may already be built for this.
6. **Outcome tables:** `outcomes: [{weight, …}]` for events with more than two results.

## Suggested first batch

Ten events that use only existing features, spread across the route:

- 1 Honesty Box
- 3 LOST: SPEARMAN
- 5 UncleMan's Mailbox
- 9 The Half-Stone
- 15 Coat Check
- 21 The Lost Keycard
- 28 Bandit Camp
- 32 The Toll Booth
- 37 The Bean Tower Tour
- 43 Under the Bridge, 7pm

Each one starts or pays off a thread.
