# Release plan: what to finish before the update ships (2026-12-26)

**The goal:** nothing a player can reach should look half-built. Anything unfinished either gets finished or stays hidden. Hidden content (not in loot, not on the route) can ship as it is.

## 1. Must do before release

### Content a player can reach that looks unfinished
- [x] **Card art for 20 cards that drop as loot** and still show the blank `nocard.png`: Ray Gun, Praise, Death to Coda, Fishing Rod, Defensive Stance, Skirmisher, Mortar, Sanguine Totem, Bean Sprout, War Drum, Consume, Zealot, Starfall, Grand Feast, Bear Trap, Deafening Scream, Cleaver Dash, Reflection of Radiance, Dinosaur Tooth, Deadstep.
  - Decided: they ship as they are, without art.
- [x] **Quincy's Oasis:** finished as it is (decided 2026-12-26).

### Story bugs
- [x] **The Lost Explorer contradiction:** `explorer2` is taken off the Feebole route for now (commented out in the stage set), so the explorer never shows up alive.
- [x] **`banditsvictory`:** only one definition left.

### Numbers waiting for your OK
All are in data.js. The relics and fight framings were approved on 2026-12-26.
- [x] **Fight framing:** lab noisy ×1.15, cult chant ×0.85.
- [x] **Relics:**
  - Hard Hat: block 15, decay 10, lasts 3 turns.
  - Bone Mask: triggers on the 3rd kill, Fear for 1 turn.
  - Dripping Veil: −10 health per battle, cultists cost 1 less.
  - Hustler's Sleeve: +10% odds.
  - Aftershock Gauntlet: 1-turn stun.
  - Eclipsed Toxin: −25%, uncommon.
- [x] **Feebole numbers:**
  - Prize Catch: +1 mana gain, fresh for 8 won battles.
  - Rotten Fish: +5 poison.
  - Haggle: starts at 180. Low offer: 50%, −40, or +20 on a fail. Fair: −15. Bluff: 40%, −60. Each round costs 1 freshness. The price can't go below 60 and freshness can't go below 2.
  - Cousin: 260 health; his fish lasts 2 battles.
  - Coating: 60 CC, +25% attack, Brittle 1.
- [x] **Melon and pan:** Horned Ember Melon 60 CC, +50/+50, 2 battles of ×2 damage dealt / ×3 taken (`balanceRules.emberMelon`). Charred Pan 2 block per burning stack, lasting 2 turns (`charredPan`).
- [x] **Bosses** (target, in the sim: starter and baseline decks under 10%, developed decks 50–70%):
  - **Lord K, done:**
    - No QuickUse −1. Armor 10 instead of Strength 250. A 15-damage swing every turn (10 to you with no cards out). Meteor Slam at 75/50/25%.
    - Sim, 16 battles each: starter 0%, baseline 0%. Once-upgraded archetypes: spearman 75, protector 63, trick 44, shooter 69, solar 44, magic 50, poison 81, level-2 spearman 94. Un-upgraded archetypes are mostly 0–44%.
  - **Traffic Lord, done:** 550 health, 5 mana gain, level 1 Wizard/Spearman, no Mana Generator, Mana Drain every 4th of his turns. Sim, 16 each: starter 0, baseline 0. Upgraded: spearman 50, protector 13, trick 50, shooter 31, solar 69, magic 44, poison 13, electric 13.
  - **Fake Coins, done** (optional early fight): second Cannoneer instead of the Juggernaut. Plain decks: starter 88, baseline 75, archetypes 25–94.
  - **DJ Neon, done:** a fight rule, Packed Dance Floor (`fightRule.cheapTax` on the enemy): in his fight your 1-mana cards cost 1.5. Sim, 16 each: starter 6, baseline 31, archetypes 31–100 (spearman 75, protector 31, trick 88, shooter 100, solar 94, magic 81, poison 63, electric 100). A 0.3 tax let the starter win 81%.
- [x] **Event numbers** from batch 1 (coins, health and odds in each event's data; MASTER_PLAN 7.15).

### Testing
- [x] **Hand playtest:** done by the user (2026-12-26).
- [x] **Old saves:** not needed. Saving is new in this update, so there are no older saves to load.
- [x] **Sim error sweep** (2026-12-26): 600 random big decks plus every archetype vs every enemy: **0 game errors**. Flagged: Deafening Scream used 4–5 times in one turn for 680–920 damage; a few 50+ turn stalls.
- [ ] **Story lint** (`node docs/gen-story-md.js`): currently 0 errors, 0 warnings. Keep it that way.

### Shipping
- [x] **Commit** (2026-12-26, on `dev`: assets, game, simulator, docs, then a final commit with the character-select stats and IOU). In readable chunks: engine, events, relics, docs. Nothing from this work is committed yet. Leave out files that shouldn't ship (`.mcp.json`, `.vscode/mcp.json`, scratch pages like `redstarroom.html` unless they're meant to).
- [x] **Release notes:** the in-game changelog (`#changelogtab` in index.html) is replaced, in the v0.4/v0.5pre format. The title is still "Update v0.5 - Nightmarishly [12/6/2026]"; change the date if needed. The README isn't updated yet.

- [x] **Marco's look:** brown hood (decided); both variants fixed.

## 2. Should do (noticeable, but the game isn't broken without it)
- [ ] **Relic art.** No relic has art yet (`img/relics/` is empty). Every relic is in the same state, so nothing looks half-done, but it's the biggest visual gap.
- [ ] **Act 2 character text.** Everything after the Bean Factory is written for the Nephew only. Greg, Janjo and Cheese Dino read the Nephew's lines there.
- [x] **Radiant Fists L1:** checked; both upgrades have code (Shield after a parry; L2 heal and stun).
- [ ] **Enemy decks** for the 9 Phase 4.14 cards: they're still waiting for your picks.

- [ ] **Thin areas** (by stops and words): Feebole is done. Next: the Burnt Factory route, the underground (Hole + Desolate Opening), and Filo Fields (it has stops, but few choices).

## 3. Can wait (hidden or decided later; safe to ship as it is)
- **Already out of loot:**
  - The bean machine cards (Bean Factory, Enchanter, Truck, Packager, Conveyor Belt, Enhancer, Materializer, Recycler).
  - The weather and BeanMelon card sets, Tetrafluoresce.
  - The Enchanted and Storm Beans (no code).
- **Temporarily off the route (2026-12-26)**, because the areas they lead to don't exist yet. Turn them back on when those stages are built:
  - **Manhole** (`manhole`, the way into the Sewers `1.sewers`): commented out of the `owarpNeighborhood` pool in data.js `eventPools`.
  - **Spooky Bed** (`spookybed`, the way into the Nightmare `2.nightmare`): commented out of the `codaCity` stage set in `locationplacing`.
  - **The second Lost Explorer** (`explorer2`): commented out of the `feebole` stage set (it contradicted the first one).
- **Event ideas still open:** #23 and the rest of the list in `EVENT_IDEAS.md`.
- **Bomb relics** (on hold).
- **Decisions not yet made:**
  - Juggernaut Guard.
  - Lord K's boss ultimate.
- **Endings** (deferred on purpose).
- **Code cleanup** in MASTER_PLAN Phases 1, 2 and 6 (no player-visible effect).

## Suggested order
1. The story bugs and Quincy's Oasis: small fixes.
2. The number decisions.
3. Commit everything as it stands, so the playtest happens on a saved state.
4. Card art, or pulling the cards without art from loot.
5. Sim error sweep, then the old-save test.
6. Hand playtest. Fix what it finds, then re-run the lint and the sim sweep.
7. Release notes, then ship.
