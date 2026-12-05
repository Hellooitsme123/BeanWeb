# Quest For Bean — Master Plan

Combines two sources:
- **Code analysis** (REFACTOR_RISKS.md, STATE_MAP.md, CODEBASE_MAP.md, RUNTIME_FLOWS.md): what's broken or fragile in the code.
- **Design review** (conversation with Claude): what's wrong with the gameplay loop and the decisions made to fix it.

**Rule for every phase:** work incrementally and preserve behavior unless the step is *meant* to change gameplay. No big rewrite. Re-verify line numbers before editing (they're approximate, ±5 lines). Test by hand after each step.

---

## Why (design diagnosis, for context)

The core problem: **nothing in the game is scarce**, so there are no real decisions.
- Combat feels like repetitive clicking. Every card turns mana into damage, so the only real choice is "draw (3 mana) or attack".
- Stat upgrades (+50 atk) stop mattering because of overkill (250 atk vs 30 hp).
- Cards never forget their base stats and have no max HP, so healing and buffs stack forever.
- Strong cards have the same draw odds as weak ones and no use limit.
- Prices scale with stats, so currency is either worthless or out of reach.
- Relics are stackable (`attrincrease`), so shops sell the same relic 10×. Many are flat stat bonuses nobody notices.
- Player healing only happens when the grid is empty. Card healing targets automatically.

Current mechanics, so nothing gets "fixed" by mistake:
- Drawing costs 3 mana, you get 5 mana per turn, and mana **carries over**.
- Cards stay on a 5x2 grid (expandable), filled left→right, top→bottom. **Slot 1 is the one that gets attacked.**
- All cards, including action cards, have HP and can be attacked. With no cards, the player takes the damage.
- `deck` = persistent; `battledeck` = this battle's copy (exhaust removes from it); `drawarr` = draw order; `inventory` = cards on the grid.

---

## Phase 0 — Fix confirmed bugs (do first)

- [x] **R-A: Restart-after-death crash.** The `"RESTART"` branch in `playbtn` (`script.js:~6698-6717`) rebuilds `Game.p1` without `effects`, `skills`, `inventoryorder`, `items`, `drawarr`, `drawarrindex`, `agility`, so `update()` throws on `Object.entries(p1.items)`. Fix: build p1 from one shared template/factory (the unused `template` var at `~165-173`, or a `newPlayer()` function) used by both the initial definition and restart. Re-sync `p1 = Game.p1`.
- [x] **R-B: Tooltip sweep deletes every tooltip.** `script.js:~2381-2386`: `tip.id.replace("-tooltip")` → `tip.id.replace("-tooltip", "")`.
- [x] **R-C: Double Strike and Mammoth Tusk skip mitigation.** `script.js:~4227-4255` does `zeattacked.hp -= ...` directly. Route both through `damageCard()`.
- [ ] **Relic data fixes** (`data.js` relics):
  - `redstarmedallion.img` is `"lifecapsule.png"` → fix.
  - `lifecapsule` advdesc says "+9 per additional" but `attrincrease` is 20 → make them match.
  - `trashcan.attrincrease: 0.5` gives half-discards → fix (moot after Phase 5 makes relics unique).
  - `knowledgejar` desc typo: "An dusty" → "A dusty".
  - Sire's/Siree's Helmet each scale off the *other* helmet. If that's intentional, say so in the description.
  - Done. Helmets: the cross-scaling is intentional (dual relic); descriptions now say so. Relic images actually load from `img/relics/<name>.png`, so the `img` field was cosmetic. Trash can: halves now accumulate and round down (2 extra cans = +1 discard).
- Phase 0 notes: `damageCard` now runs on-kill effects only on the hit that kills (`predamagehp > 0`), so extra hits can't double-trigger them. Soul Lantern's bonus damage also goes through `damageCard` now. (Traffic Lord's MANA DRAIN was checked and works: `turnover("p2")` runs at the start of the player's turn, after p1's discards were refilled.)

## Phase 1 — Foundation (no behavior change)

- [x] **R-1: Make the game self-contained.** Copy `tryAccess`, `objectToArray`, `stepRound`, `clearChildren`, `Array.prototype.move` from `/BeanWeb/script.js` into `lib.js`. Settle on one `byId` and one `randNum`.
- [ ] **Dedup helpers:** replace the 3 inline "append +1 until free" loops (`~1954-1963`, `~1974-1985`, `~2049-2065`) with `distinctName()`. These get replaced by uids in Phase 2 anyway, so this is optional if Phase 2 follows right after.
- [x] Replace custom `assign()` with `Object.assign`.
- [x] **R-3:** merge the 4 copy-pasted location-sequence loops into one function.
- [x] **R-5:** move difficulty scaling into one `difficultyScale(kind)` helper (sites: `drawCard`, `setStartMod`, `startBattle`, `turnover`).
- [x] Extract the QuickUse/Tank/Strength/Healing mod parsing (`~2190-2222`) into `applyModBonus(key, statField)`.
- [x] **R-8:** add `dealCard(player)` and `addToDeck(player, cardOrQuery)` wrappers around `drawCard` and switch call sites over gradually.
- [x] Remove dead code: `replaceChar`, `stringIsArray`, `Game.turn`. Keep `killCard`; Phase 3 uses it.
- Phase 1 notes: helpers are at the top of `lib.js`; `../../script.js` is no longer loaded. Location rolls go through `buildLocationSequence(part, stage)`. Difficulty numbers are in the `DIFFICULTY` table (`difficultyScale(kind)`, `applyCardDifficulty(key)`). Mod parsing is `modValue()`/`applyModBonus()`. 25 simple `drawCard` calls now use `addToDeck()`/`dealCard()`; the rest (summons, setcard clones, battle-deck adds) still call `drawCard` directly. Also fixed: reaching `zeend` set the stage to `"1.adventureStart"` (no such key) instead of `"adventureStart"`. Skipped the optional `distinctName()` dedup since Phase 2 replaces it with uids.

## Phase 2 — Card data model (base stats, max HP, modifiers, uids)

**Progress (slices 2a–2c done):**
- 2a identity: every card object gets `uid` from `newUid()`; grid cards also get `deckUid` (the deck card they came from). `setcard` now copies the passed card (cloning used to put the *same* object in two slots). Dead cards are deleted by identity (`getKeyByValue`), not `invsource`.
- 2b exhaust: `exhaustCard()` flags `battledeck` entries instead of deleting them; draws use `drawableKeys()`/`drawableDeck()`. Same for Traffic Lord's "disabled" and Nephew's UNEMPLOYMENT (which never worked before: it compared card objects to a key string).
- 2c hp: grid cards get `maxhp` when placed. `heal()` caps at max hp and turns overflow into owner block (`addBlock`, one stacking "overheal" block that lasts until the owner's next turn ends). Used by heal cards, Bubblemancer, regeneration. Permanent growth (`growHp`: Soul Keeper, Bloodstained Spear, Sandstorm, Charger) raises max hp too. Scripted boss buffs and damage-cancelling effects still write `hp` directly. Tooltips show `hp/max`.
- 2d modifiers: grid cards store `base` {atk, heal} at placement and a `statMods` list; `card.atk`/`card.heal` are recomputed by `recalcStats()` from base + adds, × mults (floor 5, or base if lower). All in-battle atk/heal changes go through `addStatMod(card, stat, {add, mult, until, source, cap})`; `clearStatMods(card, match)` removes them. Durations: `"battle"` (default), `"turn"` (cleared in the owner's `turnover`), `"effect:<name>"` (removed when that status effect wears off: shock, frozen, fear, strength now wear off instead of sticking). Deck cards never carry `base`/`statMods`/`maxhp`.
  - Deviation from the original design: difficulty and Tank/Strength/Healing mod bonuses are baked into the grid card's `base` at placement rather than kept as modifiers. The deck stays clean either way (drawCard scales a copy), and balance is unchanged.
  - Rounding now happens once at the end (adds before mults), so stacked buffs can differ by a point or two from before.
  - Growth caps: `cap` option on `addStatMod`; Charger is capped at +110 atk (5 turns). Other % buffs (shock ×1.2/tick, Red Star Staff, Engineer's Wrench, Cheese Dino ×2, atk potion) are unchanged — tune while playtesting.
  - Also fixed: Weakener checked `type == "Heal"` (no card has it), so heal cards were never weakened; now `"Healing"`. Removed a dead `1 + 1 == 3` branch.
  - p2 uses the same model automatically (its cards go through `drawCard` too).
- Still open (optional): stop mutating `data.js` `cards`/`enemies` at load. hp above `maxhp` is still possible from scripted boss buffs and supply/bubbly effects; `heal()` then just doesn't heal that card.

Goal: cards never lose track of their base stats; healing is capped at max HP; buffs expire; references can't break.

- [x] **Unique IDs.** Every card instance gets a `uid` from a counter (not `crypto.randomUUID()`, which fails outside HTTPS/localhost):
  ```js
  let nextUid = 1;
  function newUid() { return "c" + nextUid++; }
  ```
  If save/load is ever added, save `nextUid` with it. Key `deck`/`battledeck`/`inventory` by uid (or keep the existing keys but add `uid` and look things up by it). This replaces the `source`/`invsource`/dedup-name mechanism.
- [ ] **Three layers, each holding only its own kind of change:**
  - `deck`: `{ uid, def, level, upgrades }`. Permanent for the run. **Base stats come from here** (card definition + upgrades). Never written mid-battle, except on purpose by permanent effects (`permanentUpgrade()`).
  - `battledeck`: `{ uid, battleMods: [], exhausted }`. Thrown away when the battle ends.
  - `inventory`: `{ uid, hp, mods: [] }`. One instance on the grid.
  - Cards spawned mid-battle (factory outputs, gold, comet, wrath…) have no deck entry. They carry their own `base` and are thrown away when the battle ends.
- [x] **Exhaust = flag, not delete.** `entry.exhausted = true`; `reload()` and draw logic filter it out. References stay valid.
- [x] **Stats are computed, never overwritten:**
  ```js
  function baseStats(card) { /* deck def + upgrades, or card.base for spawned cards */ }
  function stat(card, name) {
    // base + Σadd, then ×Πmult over battledeck.battleMods + card.mods
  }
  function maxHp(card) { return stat(card, "hp"); }
  ```
- [x] **Modifiers have a duration:** `{ stat, add?, mult?, until: "turn" | "battle" | "permanent", source? }`. Clear `"turn"` mods in `turnover`. Use `source` to stop the same thing stacking with itself.
- [ ] **Turn difficulty scaling and mod bonuses into modifiers.** Right now `drawCard` bakes them into the card's stats; they need to become mods (or a multiplier applied in `stat()`) so base stats stay clean. ⚠ Check numbers before/after so the balance doesn't shift by accident.
- [x] **Healing is capped:** `heal(card, amount)` stops at `maxHp`, and **overflow becomes player block** (block already exists, see Siree's Helmet).
- [x] Stat growth caps: repeatable buffs give flat amounts (not % of current), and growing cards have a ceiling (e.g. "+3 atk/turn, max +15").
- [x] Apply the same structure to `p2` (enemies use the same deck → inventory path).
- [ ] Optional: stop mutating `data.js` `cards`/`enemies` at load (`script.js:~568-638`). Put `level/effects/cardmods` on instances instead.

## Phase 3 — Combat correctness

- [x] **R-9: one damage path.** Every source of damage goes through `damageCard` (or a shared `applyDamage` core): the direct-attack "Opp" branch (`~4162`), the duplicated strength/block math (`~4124-4161`), Double Strike, Mammoth Tusk, and `turnover`'s effect damage (`~3093-3145`).
- [x] **R-4: one death path.** Fill in `killCard()` as the only place cards die (guarded revive, on-kill effects, relic triggers, indicator, removal). `damageCard` calls it. `update()` stops deleting cards and only renders.
- [x] Batch rendering: a chain of hits (e.g. stopsign) shouldn't rebuild the whole DOM once per hit. Render once at the end of `useCard`.
- [x] **R-6:** stop capturing `p1`/`p2` aliases at the top level. Use `Game.p1`/`Game.p2`, or getters.

**Phase 3 notes:** `applyMitigation(user, opponent, damage)` is the one strength/block/defense step, used by `damageCard` and by direct hits on a player (which used to burn block/defense and then subtract the *raw* atk anyway). `killCard(card, owner)` is the only death path (guarded revive, Diamond Foil, flagship); `update()` sends cards that died outside an attack through it too, so burn/bleed deaths now respect guarded and Diamond Foil. Attacker-specific on-kill effects stay in `damageCard`. Damage-over-time effects still subtract hp directly (they ignore block by design for now). Scripted destroys (death/marked effects, Hot Potato, Comet) still remove cards directly. `useCard` runs inside `batchRender()`: inner `update()` calls only sync `inventoryorder`, and the board redraws once at the end. `p1`/`p2` are now accessors for `Game.p1`/`Game.p2`. Also fixed: Hot Potato and Comet set `.health = 0` on cards (cards use `hp`), so their blasts never destroyed anything.

## Phase 3.5 — Card balance pass (BALANCE.md), split in two

**3.5a — do now, before Phase 4** (bugs and exploits; independent of the design changes):
- [x] Global rules **G1–G4, G6–G8** from BALANCE.md (G5 was done in Phase 3; just check nothing new bypasses damageCard/killCard).
- [x] The "Fix first" list in BALANCE.md (Oblivion slot-1 loop, Charger + Capsule, Froster + Frosty Horn, Gold farming, Greg's debt, Hollow Core, Ash blocker).
- [x] Every card marked 🐛 (code bugs and descriptions that don't match the code).
- [x] Remove unfinished cards (weather set, beanmelon set, Tetrafluoresce, Cultist Swarm until implemented) from loot tables.

**3.5a notes (done):**
- G2 is −2 scale per turn for bleed and poison (not −5: the old total was already −5, so "−5 with no generic −1" would have changed nothing). Burning keeps the generic −1.
- Found and fixed while doing it: `addEffect` stacking added to the effect object instead of `effect.attr`, so **no effect ever stacked** before (Flamethrower L2, Tesla shock, Corrupted Claw poison, Bear Trap bleed...). Stacking cards are now much stronger; re-check them in 3.5b. Radiant Fists' parry crashed `damageCard` (array helper on an object), so parries never worked.
- G5: remaining ability damage now goes through damageCard (Wizard daze, Sniper pierce/shrapnel, Juggernaut bash, Firebomb) or `applyMitigation` for player hits (Deadstep, Weakener, Charger, Juggernaut, Sniper overflow). Still direct by design: Tesla Coil's atk/7 spread, damage-over-time ticks, Solar Prism's player beam, scripted bombs (Hot Potato, Comet, marked, death).
- Decisions used: loot table wins over "not obtainable" (Heal Bubble, Supply Crate, Bus, Gold, Clone Box, Corrupted Claw, Sandstorm are obtainable); Deafening Scream atk 60; Cleaver/Deadstep lose the `cultist` subtype; enemy-only placeholder upgrades removed (Ash, Phaser, Celestial Striker, Comet, Vine); player-card placeholder upgrades implemented (Ethereal Guardian Twin Ward, Jester Double Trouble, Tesla Arc Surge, Bubblemancer Bubble Burst, Wizard Soul Power, Turret 2 ammo/turn, Radiant Fists L2). Mammoth Tusk's 3+ bonus is now 65% as the relic says.
- Charger uses the BALANCE values now (stat 15 +5/level, cap +90 atk, +50 max hp, resets to base).
- Unfinished cards (weather, beanmelon, Tetrafluoresce) are `obtainable: false`, and the random "add a card" path skips unobtainable cards. Cultist Swarm was implemented instead of removed.
- Still open: Radiant Fists L1 (no code).

**3.5b — after Phase 4** (per-card number tuning):
- [x] The ⚠️/🔻/🔧 number changes in BALANCE.md. Wait until Phase 4 is done, because exposure, intents, placement and overflow change how strong many cards are (Ninja, Bus, Weakener, Radiant Fists, Sniper, Juggernaut). Re-check each change against how the card plays *after* Phase 4.
  - *Done (2026-12-05, after Phase 5):* Spearman L2 bleed 10; Wizard L1 daze 1/4, L2 mana −0.25 (1.25); Turret Triple Shot extra hits 50%; Juggernaut cooldown 3; Weakener stat 10; Ethereal Guardian 30 atk / 50 hp; Jester confuse 1 turn; Cultist Swarm 4 mana; Reaper one active death mark; Ninja camouflage 1 turn, ammo 3; Oblivion Unique; Bandit steals `stat` mana; Tesla shock only target + neighbours; Cannoneer splash never stuns; Celestial Striker ammo 1; Rotten Glob poison 10; Stop Sign stun 1 turn; Cleaver bleed 10 / 2 turns, bonus 2× bleed (its bleed call never stacked: fixed); Solar Prism / Robot max 3, Soul max 4 (`summonCapped`); Energy Capsule −1 cooldown once per card; Bus **Evacuate** (`evacuate`); Hot Potato destroys 1 card; Enrage +50% / 1 mana; Defensive Stance 25%; Wooden Shield 60 block −15/turn; Deafening Scream repeatable, ×2 then +25%/use, Dino bleed +10/use, grid only; Comet = atk to player + 40 to its 2 neighbours; Hunter's Mark player damage 40. In-game descriptions updated.
  - Non-card-stat numbers live in data.js **`balanceRules`** (summon caps, Comet splash, Hunter's Mark damage) — one findable object (user).
  - **Dropped by the user:** Turret ramp cap +30, Dark Ritual "can't use below 50 health".
  - **Not applied, needs the user:** Juggernaut "Guard: −30% damage in slot 1" — Phase 4 already made it the protector with Armor 8 (+ Taunt exists now); both together seemed too much.
  - Already true: Rotten Glob's poisoned-attacker heal nets +1× damage (doc text fixed). Optional "consider" items (Soul Keeper heal cut, Bloodstained Spear L1, Mana Bank text) left as is.

## Phase 4 — Gameplay changes (design)

Do in this order and playtest after each. Decisions made since the first version of this plan:
- Choosing any slot freely enables turtling (strong card in back, wall of tanks). So **exposure comes first**, and placement is added only if positioning still lacks decisions, starting with the limited "front or back" version.
- The grid stays unlimited/expanding. Placement means *inserting* into an ordered line, not fixed slots.

1. [x] **Real order array.** Replace `inventoryorder` (derived from object keys) with `Game[player].order = [uid, ...]` (front → back). Enemy default target = `order[0]`. Death = `splice` (later cards shift forward). Rendering: position i → row `floor(i/cols)`, col `i % cols`. Deadstep, Bus, Hot Potato, Clone Box and Fishing Rod become plain array operations. No gameplay change yet.
   - *Done:* `Game[player].order = [uid, ...]` is the source of truth; `inventory` maps uid → card and is kept in the same key order. All grid access goes through `grid`, `cardAt`, `indexOfCard`, `insertIntoGrid`, `removeFromGrid`, `moveCard`, `setGridOrder`, `clearGrid` (`syncOrder` in `update()` repairs anything added another way). `firstOpp` returns a uid. Fixed on the way: enemy `inventory`/`battledeck` were the template's own objects (leaked between fights), Beam Turret crash, selected heal target read the enemy grid off by one, Marked removed the wrong neighbour.
2. [x] **Exposure:** a card that acts becomes the enemy's target until your next turn, wherever it sits. (Ninja's camouflage is the deliberate exception; see BALANCE.md.)
   - *Done:* a card that is successfully used gets `exposed` (both sides). `firstOpp` returns the front-most exposed, targetable card first, so default attacks and "first enemy card" effects (Dyson Sphere, Fishing Rod, Deadstep) go to it; camouflage still wins. Positional abilities (bash, pierce, splash) and selected targets are unchanged. `clearExposure(side)` runs when that side's turn starts. Red glow (`.card.exposed`) and an EXPOSED line in the tooltip.
3. [x] **Swapping:** swap two cards for 1 mana; a **moved card can't act that turn**.
   - *Done:* **Swap (1 mana)** button (created in script.js next to Discard): select exactly 2 of your cards in select mode, then Swap. `swapCards(player, a, b)` exchanges them in `order`; both get `moved` and can't act until that side's next turn (cleared with exposure). Greyed look (`.card.moved`) and a MOVED tooltip line. Enemies don't swap yet. Open question answered by the plan: exposure *and* moved-can't-act.
4. [x] **Enemy intents:** show what each enemy card will do next turn (who attacks, roughly how hard, what it targets).
   - *Done:* the enemy AI is now plan-then-execute. `planEnemyTurn()` (pure function of the board) picks the enemy cards that can act, front to back, while mana allows (keeping 3 for a draw if its grid is under 3 cards; "super-buff" AIs order heals/support first). During your turn it's recomputed on every update and shown as badges on enemy cards (⚔ damage → your card that will be hit / ✚ heal / ★ ability / ⏳ cooldown / idle). On its turn the enemy runs that same plan (skipping cards that died, got stunned or can't pay), then draws with leftover mana (up to 3, if its grid is small or it has 6+ mana); drawn cards wait until its next turn. The old random loop (`oppAttack`/`oppDraw`) is no longer called.
5. [x] **Enemy targeting variety:** most hit `order[0]`; Assassin hits the last card; Brute hits the first 2; Sniper-type hits your highest-atk card. Intents show which.
   - *Done:* `ENEMY_TARGETING` (only when the enemy uses the card): **assassin** (Ninja, Jester) → your last card; **brute** (Juggernaut, Cannoneer) → your first 2 cards, each takes a full hit; **sniper** (Sniper, Froster) → your highest-atk card. Everything else uses the default (front card, exposed card first). Special targeters ignore exposure. `attackTargets(card, targetSide, userSide)` decides; intents show the rule tag (back / ×2 / max atk) and the exact cards. Card abilities on top (Juggernaut bash, Sniper pierce, Cannoneer splash, Froster freeze) are unchanged.
6. [x] **Anti-stall:** death mode starts earlier and escalates (enemies gain atk every few turns), so a defensive stall loses over time.
   - *Done:* death mode starts at turn 12 (`turns` counts each side's turn, so 6 rounds) and gains a level every 4 turns. Each level: every enemy card +10% atk for the battle (stacking additively; cards drawn later get the current bonus). The old swing (you −25 hp, enemy −50, mana +22/+15, difficulty heals) now happens on levels 1, 4, 7… (every 12 turns, near its old every-20 rhythm). Quincy's Chainsaw turns on when death mode starts. Tunables: `DEATH_MODE_START`, `DEATH_MODE_EVERY`, `DEATH_MODE_ATK`.
7. [x] **Action cards:** default attacks skip them (the attack goes to the first non-action card); they can still be targeted deliberately, by the player selecting them and by enemy targeting types (Sniper/Assassin-style intents). A destroyed action card does **not** trigger its effect (no last gasp). An enemy default attack hits the player when the opponent has no non-action cards left. Enemy AI: when choosing a deliberate target, prefer action cards with timers or high-impact effects, and show it in the intent.
   - *Done:* `firstOpp` skips Action cards (exposure and the normal front pick), so with only action cards left a default attack hits the player. Brute targeting, Cannoneer splash, Sniper pierce and Juggernaut bash also skip them. Assassin/sniper enemy targeters go first for a **priority action card** (`isPriorityAction`: has a timer, or is in `HIGH_IMPACT_ACTIONS` = Armageddon, Dark Ritual, Drawback, Deafening Scream, Fishing Rod, Hollow Core, Memory), otherwise follow their rule over non-action cards. Intents mark those targets "[action]". Your selected targets can still hit action cards. Destroyed action cards trigger nothing.
8. [x] **Targeted healing:** click a heal card, then a card *or the player*. (Overheal → block already exists.)
   - *Done:* in use mode, clicking a usable Healing card arms it instead of firing (`pendingHeal` = its uid; green glow, dashed outline on your cards and your player bar). The next click picks the target: one of your cards, or the player bar (`fireHeal(uid | "plr")` → `useCard(..., select)`). Clicking the heal card again, an enemy card or Esc cancels; ending the turn or switching to select mode clears it. A heal card that can't be used right now (`canUseNow`: mana, cooldown, stun/freeze, moved) isn't armed and goes through the normal use path. Enemy heals keep the automatic target (selected → first Attack → lowest hp → player). Clicking an enemy card in use mode used to throw; now it does nothing. Styles are injected from script.js (style.css untouched). Note for 3.5b: Bubblemancer on yourself heals heal×3 and can now be chosen any time (it used to need an empty grid).
9. [x] **Playtest.** If positioning still lacks decisions: add **front-or-back placement** on draw (new card goes to `order` start or end). Only if that's still not enough: full insertion at any position (highlight gaps between cards; clicking elsewhere = end, the current behavior).
   - *Decided (playtest):* no placement or row changes. Position feels weak mostly because few cards target by position (Ninja, Juggernaut, etc. are rare), so exposure decides most hits. Fix it with content instead: more cards with targeting patterns (step 14), and shift keywords later (step 13).
10. [x] **Overflow damage:** extra damage carries to the next card. Give it to cards/upgrades that can't choose their target (they're the ones that waste damage). Carefully decide which cards get this. Not Sniper: it can pick targets, and piercing is Phaser Shot's job.
   - *Done:* card flag `overflow: true` on **Charger** and **Juggernaut** (data.js), for player and enemy copies alike (cards stay balanced between sides). Only the main hit (and the brute second hit) passes `{overflow: true}` to `damageCard`; on a kill, `overflowDamage` sends the leftover (after block/defense) to the next targetable non-action card behind the victim through `damageCard`: carries once, never to the player, not when the victim revives. OVERFLOW tooltip line. Known quirk: the attacker's strength is applied again on the carried hit.
   - *Later:* a **pierce stat** (like Phaser Shot) that goes through several cards, as a separate keyword.
11. [x] **Defensive keywords** (was "Enemy defensive types"): card stats on either side, each card with its own value. Buffer dropped: nothing fits it yet.
   - *Done:* **Armor N** (each hit −N, can reach 0), **Shield N** (first N hits each round blocked, refills at its side's turn start), **Thorns N** (attacker takes N direct; replaces Vine's main-hit-only code). All in `damageCard`, so every card hit counts; direct hp damage ignores them. Values: Juggernaut armor 8, Robot armor 5, Stone Wall armor 15, Ethereal Guardian shield 1, Umbrellar shield 1, Vine thorns 10. Tooltip lines. Enemy AI (`planEnemyTurn` simulation + `orderForShields`): weakest attacker first into a shield, skips `PLAIN_ATTACKERS` whose hit would be wasted, avoids lethal thorns that don't kill the target; assassin/sniper targeting skips cards it can't get through (`hitAfterKeywords`). Known: a parry doesn't trigger on a shielded hit.
12. [x] **Character ultimates** (replaces "Sentinels → HUD ultimates"). *Decided:* each playable character has an **innate ultimate from run start**; sentinel cards stop being obtainable cards. Keep each ability's current charge rule (they'll get more unique later). No ally slot.
   - **12a. [x] Ultimates for Nephew, Greg, Janjo.** Nephew **Unemployment** (+1 charge per battle, needs 2), Greg **Defaulted Debts** (+1 per battle, needs 2), Janjo **Bean Addiction** (designed in `sentinel_cards`, never built: random legendary Bean Can; ready after 3 turns in a battle, then 5 battles of cooldown). Remove `sentinel_nephew`/`sentinel_greg` from decks, events and loot. Events that gave a sentinel (Forest Lake) give an ultimate upgrade instead. Balance note for 3.5b: the 300 hp sentinel walls are gone.
   - **12b. [x] UI.** Ultimate panel next to the player bar: portrait (sentinel art, glows when ready), ability name, charge pips, UNLEASH button (your turn + charged), tooltip (description, charge rule, battles of cooldown left). Targeted ultimates use the targeted-heal flow (click UNLEASH, click a card, Esc cancels). Read-only panel on the adventure/inventory screen. Character select shows each character's ultimate.
   - *12a+12b done:* `ultimates` in data.js (replaces the unused `sentinel_cards`); `p1.ultimate = {key, charge, cooldownUntil}` set in `setStartMod`; `ultimateBattleStart/End`, `ultimateStatus`, `useUltimate`. Greg's damage goes through `damageCard` with a stand-in attacker. Janjo's Bean Addiction picks a legendary Bean relic you don't own from `IMPLEMENTED_BEANS` (Flame, Lightning; Enchanted and Storm have no code yet), for the current battle only. Sentinel Nephew/Greg cards: `obtainable: false`, no longer given. Forest Lake: `ultimatecharge: 1`. UI built from script.js: battle panel in the player bar (portrait or letter badge, pips, status, UNLEASH, hover tooltip), backpack line, character-select line. No portrait art for Greg/Janjo yet (`img/cards/sentinel_greg.png` is referenced by the old card but missing).
   - **12c. [x] Cheese Dino → unlockable character.** The unlock event comes later (not built now); unlocks saved in `localStorage` (the copy-paste unlock code stays as export/backup; covers R-2 for this unlock). His run starts with the **Cheese Dino card** on the board, reworked: much less hp; when he dies he isn't lost: 4-turn cooldown, then he goes back into the draw pile. **80 hp**; each death costs **2 Hunter's Mark charge**. Keeps Hunter's Mark (+1 charge per card used, needs 8) and his synergy cards (Cleaver, Deadstep, Deafening Scream). **Only the Cheese Dino character can have his card**: remove it from other characters' rewards and loot pools (rework the chaos pool).
   - *12c done:* character `cheesedino` in character select (`data-unlock="d2"`, greyed + 🔒 while locked; click ignored). Unlocks persist in `localStorage` (`questforbean.unlocks`); `addUnlock` and the unlock-code box both save; `applyCharacterLocks()`. Start deck: Cheese Dino, Cleaver, Deadstep (other stats default). `dinoBattleStart` puts him on the board; `insertIntoGrid` takes him out of the draw pool whenever he's placed (`dinoLeavesPool`); `killCard` → `dinoDied` (−2 charge on the deck card, 4-turn timer); `dinoTurnTick` at your turn start shuffles him back into the remaining draw order. Removed from the chaos loot pool and the Cheese Dino victory reward; `obtainable: false`; no longer `exhaust`. Unlock event: later. Note: the victory loretext still says he gives you "a relic and a card".
   - *Charge cap:* all charge (character ultimates, Cheese Dino) stops at what the ability needs, so it can't be banked for back-to-back uses (`addUltimateCharge`, `addCharge`).
   - *Later:* ultimates for a few bosses (e.g. Lord K), with a visible meter and intent.
13. [x] **Shift keywords** (optional, after 1 and 9): "Advance" triggers when a card moves forward; "Rearguard" is stronger further back.
   - *Decided:* card stats on either side. **Advance N**: +N atk per slot the card is moved forward **by something other than you** (a card in front dies/leaves, or an effect pulls/moves it: Bus, Deadstep, Fishing Rod…), max 3 stacks, spent on its next attack. **Swapping never triggers it** (no mana farming). **Rearguard N**: +N% atk per slot behind the front of the line, max 4 slots; **action cards don't count** as in front. Start: Advance Bloodstained Spear 10, Cultist 8, Soul 5; Rearguard Wizard 10, Cannoneer 8, Spirit Staff 8. UI: tooltip lines, ▲+X on the card strip while Advance atk is stored.
   - *Done:* `applyAdvance` runs in `removeFromGrid`, `setGridOrder` and `syncOrder` (compares positions before/after); `swapCards` sets `advanceOff`. `shiftBonusAtk` adds Advance stacks + Rearguard as a temporary atk mod (`source: "shift"`) at the start of an attack, cleared in `useCard` after the card is used, so splash/extra hits get it too. Enemy intents and the planner use the boosted atk. Also fixed: Cannoneer's splash hit the main target again instead of the next card.
14. [ ] **New card roles** (add over time): more cards with **positional targeting patterns**, on both sides (assassin/brute/sniper-style, splash, pierce, back-row hits), so card position matters more often; protector/taunt, grower (capped), setup/payoff ("next card deals double"), reactive, sacrifice, plus a few **big 6–10 mana payoff cards** so saving carried-over mana pays off. Strong cards get Exhaust, a high cost, or Unique.
   - *Decided:* new rules **Taunt** (enemy default attacks hit it first, before exposed cards; deliberate targeters and positional abilities ignore it), **valid targets** per card (you can aim, but only at cards its attack makes sense on; invalid = message, nothing spent; valid targets highlighted; enemies pick the front-most valid one), **Unique** (one copy per deck; shops/rewards skip it once owned). Reactive role is covered by Radiant Fists / Bear Trap / Thorns (no Retaliator). The user picks which enemies get the new cards.
   - **14a. [x]** Taunt, valid targets, Lancer (35/30/1.5: pierces target + the card behind for full atk; can't target the last card; default = front-most valid), Skirmisher (25/35/1.5: only the back half of the enemy line; default = last card), Mortar (40/45/2: any target; splash on both neighbours = 25% + 35% × how central the target is; Rearguard 8), Bean Bouncer (110/15/1: Taunt, Armor 5).
   - *14a done:* `taunt` in `firstOpp` (before exposure); `reach` ("pierce"/"backhalf") via `reachPool`/`reachTargets`/`reachDefault`, used by `attackTargets` (both sides) and a pre-check in `useCardNow` before anything is spent; Lancer's pierce and Mortar's `centersplash` (`centerSplashPct`) use positions taken before the main hit; `showReach` hover outline (`.reach-target`). Planner skips reach cards with nothing in reach. Cards in the standard pool: lancer 7, skirmisher 7, mortar 6, beanbouncer 6.
   - **14b. [x]** Bean Sprout (25/10/1: +6 atk/+6 max hp at the start of each of your turns, max 6 times), War Drum (Support 30 hp/1.5: your next attack this turn ×2), Bean Martyr (30 hp/0 mana, Exhaust: destroy it, your other cards heal 20 and +25% atk this turn).
   - *14b done:* `grow` field + `growCards(side)` at each side's turn start (atk via `addStatMod` source "grow", max hp via `growHp`); War Drum sets `Game[side].warDrum`, the next attack gets a ×2 mod (`source: "wardrum"`, cleared after the card is used; flag cleared in `turnover`); planner puts War Drum first. Bean Martyr: `removeFromGrid` + heal + ×1.25 "turn" mod. Lancer can hit a lone card (no pierce). Pool: beansprout 7, wardrum 6, beanmartyr 5.
   - **14c. [x]** Unique; Bean Barrage (8 mana, Unique, Exhaust: 70 to each of the first 3 enemy cards with Overflow), Grand Feast (Healing, 6 mana, Unique, Exhaust: all your cards to full hp, +40 you); loot weights. Art: `nocard.png` placeholder until the user draws it.
   - *14c done:* `unique` flag; `ownsUnique`, `lootPick(table, exclude)` replace every `lib.weight(cardLootTables…)` (shops pass `shopUniques`); buy/gain refuse before charging; `drawCard` refuses a second copy. Bean Barrage (Attack, `differentAttack`, removes itself), Grand Feast (Healing with `healAll`, `uses: 1`, skips targeted-heal arming). Pool: beanbarrage 3, grandfeast 3. Also fixed: Uncle Man Statue passed `card.name` on a string, so it never gave a card.
   - Step 14 stays open ("add over time"): more cards can be added later; the user picks which enemies get the new ones.
15. [-] *(Skipped by the user, 2026-12-05.)* Reconsider "player only takes damage when the grid is empty" (alternative: enemies can hit the player unless a protector is in front). Playtest first.

## Phase 5 — Economy, relics, upgrades

- [x] **Relics are unique:** remove a relic from the pool once owned. Remove or repurpose `attrincrease` stacking. If relics should grow, use a rare event that *changes how the relic works*.
  - *Done:* `relicPick(table, inverse, exclude)` replaces the relic `lib.weight` picks and skips owned relics (and relics already shown in that shop; a shop slot hides if you own the whole pool). `addRelic` never stacks: a relic you already own (fixed event rewards) pays half its `relicCosts` price instead. Buying an owned relic is refused before paying. Fixed: the gain-relic offer called `addRelic` on display *and* on click, so every offered relic was given twice; the stacking branch read an undefined `element`. Life Capsule / Trash Can descriptions no longer promise stacking. Rusty Watch's secret ("on 3rd buy…") can't happen anymore: needs a new idea (user).
- [x] **Shop limits:** ~5 cards, 2–3 relics, card-removal service. No duplicates.
  - *Decided:* 5 card slots, 3 relic slots, nothing twice in one shop. **1 shop reroll for 50 coins** (only unsold slots; the shop's own button; Greg may go into debt); event rewards keep their own reroll settings. **Card removal in every shop: 75, +25 per use this run** (not your last card, not Cheese Dino). "The Insatiable" unlock (`a2`) at 5 total rerolls (was 15). Also fix: shop stat rolls mutated the shared `shopcards` template (stats/prices drifted all run); a shop slot's card is its own copy and buying gives exactly that copy.
  - *Done:* slots are **generated** by `buildShopSlots(kind, n)` (user's idea): each card/relic/choose-card event sets `slots` in its special data (cards default 5, relics 3; Lavender's choose-card `slots: 3`); index.html only keeps the two empty rows. "Remove a card" shows only at shops. `fillShopCardSlot` / `fillShopRelicSlot` (no repeats via `picked`), `shopOffers` (slot → card copy), `buyShopCard` / `buyShopRelic` (one shared path for both click handlers: Unique/owned check before paying, SOLD slot can't be re-bought; it used to be re-buyable and the live handler had no Unique check). `rerollShop` (`SHOP_REROLL_COST` 50, once per shop via `shopRerollAt`, unsold slots only; the old 15-coin reroll stays for event rewards). Removal: `#shop-remove` + `#shop-remove-panel`, `removalCost` 75 +25 per `p1.removals`, `canRemove` (not the last card, not Cheese Dino). `INSATIABLE_REROLLS` = 5.
- [x] **Prices by rarity tier, not stats** (e.g. common 50, uncommon 75, rare 150, epic/legendary higher), ±10% variance. Tune income so a typical shop affords about 1.5 wanted items.
  - *Done:* data.js `cardRarity` (derived from loot weights: standard 10 = common, 7–8 uncommon, 5–6 rare, 3–4 epic; other pools by their weight; unlisted = rare), `CARD_PRICES` 50/75/150/225/300, `RELIC_PRICES` 75/100/150/225/350 by each relic's existing `rarity` (replaces the hand-set `relicCosts`, which had 6 relics without a price). `cardPrice`/`relicPrice`/`varyPrice` (±10%, rounded to 5); shop tags read "Uncommon · 75 Coda Coins". Income: main route earned ~260 coins before Tallmart and ~380 before the next shop; target ≈ 1.5 wanted items (~165) + a reroll/removal ≈ 225, so battle coins ×`BATTLE_COIN_MULT` 0.75 (~195 / ~285). Shop stat rolls no longer change price.
- [ ] **Money sinks with rising prices:** card removal (75 → 100 → 125…), shop rerolls, paid upgrades.
  - *Partly done:* card removal rises 75 → 100 → 125 (shop item); the user fixed rerolls at 1 per shop for 50. **Paid upgrades are deferred** to the "upgrades change behavior" item so they're designed together.
- [x] **Rework flat-stat relics** (they're mostly common, so they dominate the pool):
  - Grandfather Oak → once per battle, the first card to die comes back with 1 HP.
  - Life Capsule → +max HP but healing halved, OR stores extra healing and releases it below 25%.
  - Coin Sack → interest: +1 coin per 10 held (with a cap).
  - Party Hat → heal 15% if you win a battle in ≤5 turns.
  - Trash Can → discarded cards deal their atk to the first enemy card.
  - Soul Lantern → drop the +1 mana; keep the type synergy.
  - *Done:* Grandfather Oak (no +10% hp; `killCard` revives your first death per battle at 1 hp, `p1.oakUsed`), Life Capsule (no +60 max hp; `capPlayerHealth` stores overflow up to 60 in `p1.capsule`, `releaseCapsule` pays it out below 25% — used at the existing clip sites only; `maxheal` events still go over max), Coin Sack (+1 per 10 held, max 50 — the user raised it from 10, `relicWinRewards`), Party Hat (15% heal on a win within 5 turns, no coin cost), Trash Can (no extra discard; a discard hits the first enemy card for its atk), Soul Lantern (no +1 starting mana). Descriptions/attr updated in data.js. Player healing has no single entry point; uncapped `p1.health +=` sites (events) don't feed the capsule.
- [ ] Keep the already-good relics: Mammoth Tusk, Morning Glory, Red Star Staff/Medallion, Gambler's Dice, Hammer Hammer, Frosty Horn, Phaser Shot, Engineer's Wrench, Greg's Box, Golden Shovel, Divine Shield, beans.
- [x] **Red Star Shrine** event: Red Star relics cost max HP instead of coins (devil-deal room).
  - *Done (user's rules):* every deal costs a flat **50 max health** (`DEAL_MAX_HEALTH_COST`); take as many as you like; **no guardrails** — health is capped to the new max and 0 or less ends the run. Offers come from `dealPools.redstar` (Red Star Medallion, Red Star Staff, Cultist Swarm), built to grow into a devil-room pool. Deals take **only max health** (confirmed by the user). Location `redstarshrine` sits right before the Red Star fight; Filo Desert, Crimson Pedestal and Lost Explorer all lead into it. Placeholder lore text (user may rewrite). `takeDeal`, `.specialcard.deal` styles.
- [x] **Boss rewards:** pick 1 of 3 relics.
  - *Done:* special `chooserelic` (`relicloottable`, optional `include` = the boss's signature relic, `slots`), free, pick one and the rest lock (`fillChoiceRelicSlot`, `takeChoiceRelic`, `relicChosenAt`). Bosses = the story fights in the stage lists: Janjo, DJ Neon, Dying Husk, Lord K, Traffic Lord, Mad Mechanic (+Engineer's Wrench), Stone Guardian (+Divine Shield), Red Star, Fisher, Cashier (+Feebolum Bullets); existing card rewards stay. New relic table `boss`: rare+ relics with code, weights 3/2/1 (no helmets: pair relics; no Quincy Orb / Enchanted / Storm Bean: no code). Relic/shop specials no longer set the reward-reroll count (Janjo's card keeps 0 rerolls). Fixed after the user flagged it: relic tables are **inverse** weights (higher = rarer), but the live shop used plain weights (legendary beans were the most common) and the old fixed base 6 made the beans' weights negative; `relicPick` now always inverts with base = the table's max + 1 (legendaries ≈ 6–8% of shop relics). The `boss` table uses the same convention.
- [-] *(Skipped by the user: the game already has many rest stops.)* **Rest stop event:** heal 30% *or* upgrade a card *or* remove a card.
- [ ] **Upgrades change behavior, not just stats:** cost −1, hits 2 targets, survives after attacking, retain, overflow damage. Cap at 1–2 levels per card.
  - *Decided (user):* upgrades stay **unique to each card** — no level cap, no shared modules. Shops sell upgrades like Uncle Rictor: pick the service, click a backpack card; price = the card's own upgrade cost **+ 30**. Card removal works the same way (click a backpack card). Next: design **upgrade paths** (branching upgrades).
  - *Done:* `addShopServices` (option cards "Upgrade a Card" / "Remove a Card" next to Open Shop, `focus-special` → `shopupgrade` / `shopremove`), `upgradeForCoins` (`shopUpgradeCost` = next level's cost + `SHOP_UPGRADE_MARKUP`, `applyNextUpgrade`), `removeFromDeckForCoins`; the in-window removal list is gone.
  - *Done: upgrade-path engine* (no visible change until a card forks). Format for a forking card:
    ```js
    upgrades: {
      sharp:   {name: "Sharper Spears", cost: 100, stats: [["atk",5]]},
      bleed:   {name: "Bleeding Spike", cost: 200, requires: "sharp", excludes: "phalanx", stats: [...]},
      phalanx: {name: "Phalanx",        cost: 200, requires: "sharp", excludes: "bleed",   stats: [...]},
      hive:    {name: "Collective Thought", cost: 300, requires: "bleed", stats: [...]},
    }
    ```
    `requires` / `excludes` take a key or a list. Classic numbered upgrades `{1, 2, 3}` need nothing (each number requires the one before). `card.level` = upgrades taken, `card.upgradesTaken` = which (rebuilt along the default path for older cards). `?level=N` follows the **default path** (first available upgrade in listed order, so the listed order is the main line); `?upgrades=sharp,phalanx` picks a specific branch. Card code checks a fork with `hasUpgrade(card, "phalanx")` (linear cards keep `card.level >= N`). Every upgrade place (Uncle Rictor, Jamodar, the sacrifice pedestal at cost/5, shops at cost+30) goes through `offerUpgrade(card, price, pay, onDone)`: one option buys straight away, a fork shows a chooser in the backpack message line. Magnify lists named upgrades and greys the branch you didn't take. `lib.levelUp` is no longer used.
  - *Parked idea (not chosen):* shared level-2 "modules" (Overflow, Lean −0.5 mana, Quick −1 cooldown, Plated armor 5, Warded shield 1, Thorned thorns 10, Vanguard/Rearguard) — could return as a relic or event later.
- [x] **R-14 (on touch):** when editing a relic, move its behavior into a relic registry (`relicHooks[name].onAttack/onKill/onBattleStart…`) instead of scattered `if (name == ...)` checks.
  - *Done for the relics touched in Phase 5* (Grandfather Oak, Life Capsule, Coin Sack, Party Hat, Trash Can, Soul Lantern): `relicHooks[name].onBattleStart / onWin / onDiscard(card, ctx) / onCardDeath(card) → true if saved / onAttack(card, target, ctx) / onOverheal(extra) / onUpdate()`, run by `runRelicHooks(event, ...args)` at each moment. Soul Lantern no longer uses a hidden `SoulLantern{}` mod. Every other relic moves in when it's next edited.

## Phase 6 — Later / nice to have

- [ ] Rendering cleanup (R-7, R-10, `update()`/`updateAdventureScreen()` split into compute → DOM → listeners). Slot IDs (`c1..cN`) are position-based; switch to uids once Phase 2 is done.
  - *Started:* `updateAdventureScreen` (376 → 25 lines): `renderAdventureStats`, `backpackRowLength`, `renderTileTable` (one builder for deck/relic/item tables; clears the stable container instead of swapping tables — R-7 fixed; unique table ids + `.backpack-table`), `deckPower`, `onBackpackCardClick` + `backpackActions` (one function per backpack service). Fixed: Massacre (`a1`) never unlocked (compared the whole `unlockCounters` object to 3).
  - *Done:* `enterAdventureScreen` (262 → 15 lines): `showLocationText`, `resetLocationUI`, `applySkipOutcome` (skipalt / alttext; returns instead of re-running the rest after a swap), `claimArrivalRewards` (+ `claimOncePerVisit`, replaces `p1.ultimateClaimedAt`), `setProceedPrompt`, `runLocationSpecials`, `setTravelButtons`, `showInventoryHint` (`INVENTORY_HINTS`; colours in style.css via `data-hint`). Removed dead code: `curspecial1/2` + `zelist`/`emmodallist` checks (nothing sets them), `shopmod`, hidden `#special` sc1–3 toggles, empty `.special` wrappers made from `window.special`, duplicate stats render. Fixed: Lord K's 1000 CC bounty paid again on every redraw (now data `arrivalcoins: 1000`, once per visit); Forest Lake's ultimate charge never paid (it sat inside the specials branch and Forest Lake has no specials).
  - *Done:* `update()` (320 → 22 lines): `reapDeadCards` (one sweep before drawing; was a kill + recursive `update()` mid-render), `applyBoardPassives` (Stonefish; Spirit Staff range), `renderBattleHeader`, `checkBattleEnd`, `buildBoardSlots`, `renderBoardCards` → `renderBoardCard` + `bindBoardCard` (listeners only on board slots, not every `.card` on the page), `renderConsumables`. Removed ~110 lines of commented-out old renderers. Fixed: Spirit Staff range never dropped when its souls died, and enemy Spirit Staffs never got the soul bonus (now `baseRange + souls` on both sides). Rendering cleanup is complete apart from switching slot ids (`c1..cN`) to uids.
- [x] `travel()` branches on the button's label text. Replace with an explicit state variable.
  - *Done:* `travelAction` (`travel` / `fight` / `next`) and `altTravelAction` (`skip` / `skipdialogue`), set only through `setTravelAction` / `setAltTravelAction` (which also write the label from `TRAVEL_LABELS`). `travel(action)` → `travelToNextLocation` / `beginLocationFight` / `showNextStoryPage`; `altTravel(action)`; Coda ending in `reachCoda`; shared `resetStoryText`, `clearSpecialBorders`. Cheats call `travel("travel")`. Removed the ~100-line deprecated copy inside the travel button listener, dead `special == "setstage"/"setloc"` string checks (specials are objects), unreachable code after the Coda `return`, and the stray empty `.special` wrapper.
- [x] Split `turnover()` (410 lines).
  - *Done:* `turnover` (20 lines) = `advanceDeathMode` → `queueNextDraw` → `tickAsh` → turn-mod clear → `runRelicHooks("onTurnover")` (Red Star Staff, Beam Turret moved into `relicHooks`) → `BOSS_TURN_ABILITIES[name]` → `refillTurnResources` (Gambler's Dice) → `tickCard` per card (`EFFECT_TICKS`, `SELF_DECAYING_EFFECTS`, `EFFECT_EXPIRES` for death/marked, `CARD_TURN_TICKS` for charger/bank/hotpotato/comet/phaser) → `tickPlayerEffects`. Checked against the old code with seeded randomness: 64 runs (8 bosses × relics on/off × 4 starts × 4 turnovers) identical. Fixed: the card loop indexed a shrinking board, so when Death/Marked/Comet/Hot Potato removed a card, the next card skipped its whole tick (cooldown, effects, ammo, timers); it now loops over a snapshot and skips only removed cards.
- [x] Replace the `.EXEC{}` `eval()` relic tooltip system (duplicated in two places) with plain functions.
  - *Done:* data text uses `.LIVE{name}`; `liveText()` fills it from the `LIVE_TEXT` registry (`time` for Rusty Watch, `knowledge` for Jar of Knowledge). Used in relic and item tooltips and Red Star deal blurbs. The second copy was inside a commented-out old relic shop; that block is deleted. Minutes now show two digits (14:05, was 14:5); relics without `advdesc` no longer show "undefined".
- [ ] Per-card registry for `useCard`'s ~60 branches: **extract on touch**, one card at a time, never all at once.
- [ ] Save/load (localStorage) for runs. Include `nextUid`.
- [ ] R-2: actually implement `handleUnlocks()`, or remove the unlock UI.
- [ ] Remove the unused `fs-web`/`buffer` polyfills from `index.html`.

---

## Open questions to settle while playtesting
- Exposure alone, or exposure plus "moved cards can't act"?
- Should all cards get overflow damage, or only some cards/upgrades?
- Keep "player only takes damage with an empty grid", or switch to protector-based defense?
- Which ~6 starter cards get reworked into the new roles first?
---

## Open questions to settle while playtesting
- Exposure alone, or exposure plus "moved cards can't act"?
- Should all cards get overflow damage, or only some cards/upgrades?
- Keep "player only takes damage with an empty grid", or switch to protector-based defense?
- Which ~6 starter cards get reworked into the new roles first?