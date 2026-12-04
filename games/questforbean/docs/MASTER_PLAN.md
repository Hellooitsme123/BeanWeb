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

## Phase 4 — Gameplay changes (design)

Do in this order and playtest after each.

1. [ ] **Pick the slot when drawing.** A new card goes to any empty slot, or inserts and shifts the others back. This is the biggest single improvement, because placement becomes the main puzzle.
2. [ ] **Guard slot:** slot 1 is highlighted and gets a small bonus (armor or partial reflect).
3. [ ] **Swapping costs 1 mana**, with anti-hiding rules:
   - A **moved card can't act that turn**.
   - **Exposure:** a card that acts becomes the enemy's target until your next turn, wherever it sits.
4. [ ] **Action cards:** enemies skip them when choosing targets. Add a **last gasp** effect: if one is destroyed before it's used, a weaker version of its effect triggers.
5. [ ] **Healing is targeted:** click a heal card, then click a card *or the player*. Overheal becomes block (Phase 2).
6. [ ] **Enemy targeting variety:** most hit slot 1; Assassin hits the last card; Brute hits slot 1 and the card behind it; Sniper hits your highest-atk card. **Show what enemies will do next turn** (intents).
7. [ ] **Enemy defensive types:** Armored (−5 per hit), Shielded (first hit each turn blocked), Spiked (damages its attacker), Buffer (buffs its neighbors).
8. [ ] **Overflow damage (trample/pierce):** extra damage carries to the next card, at least for some cards or upgrades. Fixes overkill.
9. [ ] **Card roles beyond "deal damage"** (add or rework a few of each): protector/taunt, grower (gets stronger while unused, capped), setup/payoff ("next card deals double"), mana maker, sacrifice, reactive (triggers on enemy attack), plus a few **big 6–10 mana payoff cards** so saving mana pays off.
10. [ ] **Strong cards get limits:** Exhaust (once per battle), high cost, or Unique (one copy per deck).
11. [ ] **Shifting as a mechanic** (if cards shift forward when slot 1 dies): "Advance" triggers when a card moves forward, "Rearguard" is stronger further back.
12. [ ] Reconsider "player only takes damage when the grid is empty". Alternative: enemies can hit the player unless there's a protector in front. Playtest first.

## Phase 5 — Economy, relics, upgrades

- [ ] **Relics are unique:** remove a relic from the pool once owned. Remove or repurpose `attrincrease` stacking. If relics should grow, use a rare event that *changes how the relic works*.
- [ ] **Shop limits:** ~5 cards, 2–3 relics, card-removal service. No duplicates.
- [ ] **Prices by rarity tier, not stats** (e.g. common 50, uncommon 75, rare 150, epic/legendary higher), ±10% variance. Tune income so a typical shop affords about 1.5 wanted items.
- [ ] **Money sinks with rising prices:** card removal (75 → 100 → 125…), shop rerolls, paid upgrades.
- [ ] **Rework flat-stat relics** (they're mostly common, so they dominate the pool):
  - Grandfather Oak → once per battle, the first card to die comes back with 1 HP.
  - Life Capsule → +max HP but healing halved, OR stores extra healing and releases it below 25%.
  - Coin Sack → interest: +1 coin per 10 held (with a cap).
  - Party Hat → heal 15% if you win a battle in ≤5 turns.
  - Trash Can → discarded cards deal their atk to the first enemy card.
  - Soul Lantern → drop the +1 mana; keep the type synergy.
- [ ] Keep the already-good relics: Mammoth Tusk, Morning Glory, Red Star Staff/Medallion, Gambler's Dice, Hammer Hammer, Frosty Horn, Phaser Shot, Engineer's Wrench, Greg's Box, Golden Shovel, Divine Shield, beans.
- [ ] **Red Star Shrine** event: Red Star relics cost max HP instead of coins (devil-deal room).
- [ ] **Boss rewards:** pick 1 of 3 relics.
- [ ] **Rest stop event:** heal 30% *or* upgrade a card *or* remove a card.
- [ ] **Upgrades change behavior, not just stats:** cost −1, hits 2 targets, survives after attacking, retain, overflow damage. Cap at 1–2 levels per card.
- [ ] **R-14 (on touch):** when editing a relic, move its behavior into a relic registry (`relicHooks[name].onAttack/onKill/onBattleStart…`) instead of scattered `if (name == ...)` checks.

## Phase 6 — Later / nice to have

- [ ] Rendering cleanup (R-7, R-10, `update()`/`updateAdventureScreen()` split into compute → DOM → listeners). Slot IDs (`c1..cN`) are position-based; switch to uids once Phase 2 is done.
- [ ] `travel()` branches on the button's label text. Replace with an explicit state variable.
- [ ] Replace the `.EXEC{}` `eval()` relic tooltip system (duplicated in two places) with plain functions.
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