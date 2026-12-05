# Quest For Bean — Handoff (2026-12-05)

Read this, then `MASTER_PLAN.md` (current phase section, fresh) and `BALANCE.md`. The user edits those docs between sessions.

## Where things stand
- Branch `dev`, **not pushed**. Latest commit: phase 4.8 (targeted healing). Old pre-rewrite history is in branch `backup/before-attribution-rewrite` (user may delete it).
- Done: Phases 0, 1, 2, 3, 3.5a, and Phase 4 steps 1–8 (order array, exposure, swapping, enemy intents, targeting variety, anti-stall death mode, action-card targeting, targeted healing), 9 (playtest decision: no placement changes) 10 (overflow on Charger/Juggernaut) and 11 (armor/shield/thorns keywords + enemy AI reactions) 12 (character ultimates + HUD panel; Cheese Dino unlockable character; charge caps) and 13 (Advance/Rearguard). Details are under each ticked item in MASTER_PLAN.md.
- **Styles go in `style.css`** (no CSS injected from JS, no inline style strings for new UI). The user is fine with committing `style.css` together with their own edits in it. Still never stage `index.html`, `.mcp.json`, `.vscode/mcp.json`, or the user's `data.js`/sound edits (stage only your lines with `git hash-object -w` + `git update-index --cacheinfo`).

## Rules the user set
- **No `Co-Authored-By` / Claude attribution** in commits or PRs.
- Re-read the plan section before each step; don't build from memory (a whole step was once reverted for this).
- Playtest-sized steps: one plan step per commit, report, then ask before the next.
- Balance number changes (BALANCE.md ⚠️/🔻/🔧 items) wait for **Phase 3.5b, after Phase 4**. Decided-but-not-built 3.5b items are listed in BALANCE.md (Solar Prism/Robot max 3, Reaper one death mark, Cannoneer splash no stun, Bus "Evacuate" + Exhaust, Dark Ritual ≥50 health, Deafening Scream scaling ×2 then +25%/use, grid only).

## Next goals (in order)
1. **Phase 5**, one item per commit, in plan order. Done: relics are unique; shop limits (5 cards/3 relics, 1 reroll for 50, removal 75 +25); prices by rarity (+ battle coins ×0.75); money sinks (paid upgrades deferred to the behavior-upgrades item); flat-stat relic reworks (Coin Sack up to 50); dynamic shop slots (`slots`); Red Star Shrine (deals take only max health); boss relic choice. Rest stop skipped by the user. Shop upgrade/removal via clicking a backpack card (upgrade = card's price + 30). Upgrade-path engine built (format in MASTER_PLAN under the upgrades item; no card forks yet). R-14 relic registry for the touched relics. **Phase 5 is done** (rest stop skipped). Next: ask the user — Phase 6, Phase 3.5b number tuning, or a hand playtest of Phases 4–5.
2. Step 15 was skipped by the user. Phase 3.5b is done (after Phase 5); Juggernaut Guard awaits a decision. Keep shared balance limits in data.js `balanceRules`, not loose constants.
3. Open: the user picks enemy decks for the 9 new step-14 cards; the Cheese Dino unlock event; boss ultimates (Lord K); Rusty Watch's secret needs a new idea; Radiant Fists L1 has no code.
4. User edits not to stage: `data.js` Jester and Mortar sound lines, `sounds/`, `index.html` (stage only your own hunks), `.mcp.json`, `.vscode/mcp.json`.

## Code map (new systems, all in script.js)
- Grid: `Game[player].order = [uid…]` is the source of truth; `inventory` is uid → card. Use `grid`, `cardAt`, `indexOfCard`, `insertIntoGrid`, `removeFromGrid`, `moveCard`, `setGridOrder`, `clearGrid`, `syncOrder`. Deaths only via `killCard(card, owner)`.
- Stats: grid cards have `base` + `statMods`; change atk/heal only with `addStatMod(card, stat, {add, mult, until, source, cap})` / `clearStatMods`. Durations: `"battle"`, `"turn"`, `"effect:<name>"`. Same-source mults add (G6).
- Damage: `damageCard` → `applyMitigation` (strength/block/defense) → brittle → kill via `killCard`. Healing: `heal(card, amount, owner)`, `growHp`.
- Targeted healing: `pendingHeal` (uid), `useModeClick`, `canUseNow`, `fireHeal`, `cancelHeal`; p1 `useCardNow(..., select)` takes a uid or `"plr"`.
- Overflow: card flag `overflow`; main hits call `damageCard(..., {overflow: true})` → `overflowDamage`.
- Defensive keywords: card stats `armor`, `shield` (+ `shieldLeft`, refilled in `clearExposure`), `thorns`; `shieldLeft`, `hitAfterKeywords`, `applyThorns`; AI in `planEnemyTurn`/`orderForShields`/`PLAIN_ATTACKERS`.
- Ultimates: data.js `ultimates` (per character); `p1.ultimate`, `ultimateStatus`, `useUltimate`, `ultimateBattleStart/End`, `renderUltimatePanel` (called in `update()`), `ultimateSummaryHTML` (backpack).
- Cheese Dino: `DINO`, `dinoBattleStart`, `dinoLeavesPool` (in `insertIntoGrid`), `dinoDied` (in `killCard`), `dinoTurnTick` (in `playerTurn`). Unlocks: `storedUnlocks`/`saveUnlocks`/`applyCharacterLocks`, key `questforbean.unlocks`; to test, `addUnlock("d2")`.
- Shift keywords: card stats `advance` (+ `advanceStacks`), `rearguard`; `applyAdvance` (in removeFromGrid/setGridOrder/syncOrder, off during swaps via `advanceOff`), `shiftBonusAtk` (temporary atk mod `source:"shift"`, cleared in `useCard`).
- Reach/taunt (14a): card fields `reach`, `taunt`, `centersplash`; `reachPool`, `reachTargets`, `reachDefault`, `centerSplashPct`, `showReach`.
- Roles (14b): `grow` + `growCards`, `warDrum` flag, Bean Martyr in the Support branch.
- Unique/loot (14c): `unique`, `ownsUnique`, `lootPick`; payoffs `beanbarrage`, `grandfeast` (`healAll`).
- Relics (Phase 5): `relicPick` (skips owned/shown), `addRelic` refunds half price for an owned relic (no stacking).
- Shops (Phase 5): slots built per event by `buildShopSlots(kind, n)` from the special's `slots` (default 5 cards / 3 relics); `onShopSlotClick`; `fillShopCardSlot`, `fillShopRelicSlot`, `shopOffers`, `buyShopCard`/`buyShopRelic`, `rerollShop`, `openRemovalPanel`/`removeFromDeckForCoins`; constants `SHOP_*`, `REMOVAL_*`, `INSATIABLE_REROLLS`.
- Prices (Phase 5): data.js `cardRarity`, `CARD_PRICES`, `RELIC_PRICES`, `RARITY_NAMES`; script `cardPrice`, `relicPrice`, `varyPrice`, `BATTLE_COIN_MULT`.
- Adventure screen (Phase 6): `updateAdventureScreen` = `renderAdventureStats` + `renderTileTable` ×3 + `deckPower`; backpack clicks go to `backpackActions[focusedSpecial]` (add a service there). `enterAdventureScreen` = text → reset → `applySkipOutcome` → `claimArrivalRewards` → `setProceedPrompt` → `runLocationSpecials` → `setTravelButtons` → `showInventoryHint`. One-time location rewards: location data (`arrivalcoins`, `ultimatecharge`) + `claimOncePerVisit(key)`, since the screen redraws often (dialogue pages, rerolls).
- Battle screen (Phase 6): `update()` = `reapDeadCards` → `applyBoardPassives` (board-dependent rules go here) → `renderBattleHeader` → `checkBattleEnd` → `buildBoardSlots` → `renderBoardCards` (`renderBoardCard` + `bindBoardCard`) → `renderConsumables`. Still batched by `batchRender`.
- Travel buttons: never compare `travelbtn.innerHTML`; set `setTravelAction(...)` / `setAltTravelAction(...)` and call `travel()` / `altTravel()` (or pass an action).
- Cards entering play: `drawNextCard` / `drawStartingCard` / `placeCard` (summons, clones; board-entry effects in `onCardEntersBoard`) / `addToDeck` / `addToBattleDeck` / `addToEnemyDeck`. Don't add new `drawCard(...)` flag calls.
- Menu button: `setMenuAction("newrun"|"continue"|"restart")`, never compare `playbtn.innerHTML`. `curlocation` is a per-visit copy (`visitLocation`): edit it freely, never `locations[...]`. Selections: `selectedUids` (by card); `selectedCards` is computed slot ids.
- Special events: a new one-off event is an entry in `SPECIAL_EVENTS` (options + `choose`), plus `special: {name: {}}` on its location.
- Styles: show/hide with `setShown(el, shown)`; states and static looks are classes in style.css. Only set `el.style` for values computed at runtime (positions, sizes from data, image URLs) or animations. Card tile sizes: `CARD_TILE_SIZES` in script.js (set on each tile as `--tile-w` / `--tile-h` by `displayCard`); narrow-screen breakpoint: `NARROW_SCREEN`.
- Start-up: code that must run at load goes in a function called from `init()` at the end of script.js, never as loose top-level statements.
- Run state: add new run-wide state as a field in `newRun()` (it is then a global name, reset on a new run, and saved). Don't add loose `var`s for run state. Bump `SAVE_VERSION` only if old saves can't be read.
- Using a card: when you change a card, move its `card.name == "..."` checks out of `useCardNow` into `CARD_ABILITIES.<name>` (hooks `beforeAttack` / `onHit` / `afterHit` / `use`; see the comment above the registry) and add a check for it.
- Turn end (`turnover`): add a boss ability to `BOSS_TURN_ABILITIES`, a status effect's per-turn effect to `EFFECT_TICKS` (end-of-effect to `EFFECT_EXPIRES`), a card's per-turn ability to `CARD_TURN_TICKS`, a relic's to `relicHooks.<name>.onTurnover`.
- Live text in relic/item descriptions: `.LIVE{name}` + a function in `LIVE_TEXT` (never eval).
- 3.5b: data.js `balanceRules` (summonCaps, cometSplash, huntersMarkPlayerDamage); `summonCapped`, `evacuate`.
- Relic registry (R-14): `relicHooks` + `runRelicHooks(event, …)` (onBattleStart, onWin, onDiscard, onCardDeath, onAttack, onOverheal, onUpdate). When editing any other relic, move it in. `capPlayerHealth` feeds `onOverheal`.
- Deals (Phase 5): data.js `dealPools`, `DEAL_MAX_HEALTH_COST`; script `takeDeal`, special `redstarshrine`.
- Upgrade paths (Phase 5): `upgradeKeys`, `upgradesTaken`, `isAvailable`, `availableUpgrades`, `hasUpgrade`, `takeUpgrade`, `levelUpDefault` (?level), `takeUpgradeList` (?upgrades), `offerUpgrade` (+ `payStrict`/`payShop`), `isLockedOut`.
- Shop services (Phase 5): `addShopServices`/`refreshShopServices`, `upgradeForCoins`, `applyNextUpgrade`, `removeFromDeckForCoins` (focus `shopupgrade`/`shopremove`, handled in the backpack click handler).
- Boss rewards (Phase 5): special `chooserelic` (`include`, `relicloottable: "boss"`), `fillChoiceRelicSlot`, `takeChoiceRelic`.
- Turn flow: exposure (`card.exposed`, cleared by `clearExposure` at a side's turn start, also clears `moved`); `swapCards`; enemy turn = `planEnemyTurn()` (pure) executed by `oppChoice`; intents via `showIntent`/`describeIntent`/`attackTargets` (`ENEMY_TARGETING`, `isPriorityAction`, `HIGH_IMPACT_ACTIONS`); death mode constants `DEATH_MODE_START/EVERY/ATK`.
- Difficulty: `DIFFICULTY` table, `difficultyScale`, `applyCardDifficulty`.
- Docs: `docs/CARDS.md` is generated: edit `docs/card-mechanics.js`, run `node docs/gen-cards-md.js` from `games/questforbean`.

## Testing
- `healtest.mjs` (scratchpad, 12 checks: arm, target card/player, Esc/re-click/enemy-click cancel, cooldown, turn end) drives the heal flow the same way. Use Heal Bubble, not Heal Orb (single use); place cards with `drawCard("p1",true,name,["Test"])`.
- `backpacktest.mjs` (scratchpad, 7 checks: tables, destroy/unlock, energizer, diamond foil, duplicate, Lavender upgrade, sacrifice pedestal).
- `balancetest.mjs` (scratchpad, 17 checks for the 3.5b changes).
- `pathtest.mjs` (scratchpad, 6 checks incl. a test fork card `zfork`), `levelcompat.mjs` (every ?level= in data matches the old lib.levelUp).
- `bosstest.mjs` (scratchpad, 4 checks: choice + signature, owned signature replaced, Janjo rerolls, all 10 bosses).
- `shrinetest.mjs` (scratchpad, 4 checks: offers/cost/take-all, owned not offered, death, routing).
- `relicreworktest.mjs` (scratchpad, 6 checks: one per reworked relic).
- `shoptest.mjs` (scratchpad, 7 checks: slots/no repeats/no template drift, buy once + exact copy, reroll once/unsold only, removal prices/limits, choosecard 3, Insatiable at 5). Open a shop in tests with `curlocation = locations.tallmart; curspecials = structuredClone(curlocation.special); textfinished = true; handleSpecial("buycard"); handleSpecial("buyrelic")`.
- `relictest.mjs` (scratchpad, 3 checks: no stacking + refund, pools skip owned/shown, no double grant).
- `payofftest.mjs` (scratchpad, 5 checks: Unique in deck/loot/shop, Barrage hits/overflow/empty grid, Grand Feast).
- `rolestest.mjs` (scratchpad, 5 checks: Sprout growth/cap, War Drum ×2 once + fades, Martyr heal/buff/Advance, enemy drum order).
- `reachtest.mjs` (scratchpad, 10 checks: taunt, Lancer/Skirmisher reach incl. refusals, Mortar splash, enemy Lancer, hover outline). Aim in tests with `selectedCards = ["o3"]` before `useCard`.
- `shifttest.mjs` (scratchpad, 9 checks: Advance from deaths/pulls, not swaps, cap, spent on attack; Rearguard incl. action cards not counted, splash, enemy intents).
- `dinotest.mjs` (scratchpad, 11 checks: lock/unlock/reload, run start, board, death, respawn, redraw, Hunter's Mark charge, not obtainable). It clears localStorage before and after.
- `ultimatetest.mjs` (scratchpad, 8 checks: all 3 ultimates + UI). Test pages skip the run setup, so the first drawn cards show as blank `NaN` cards and intents say `undefined`: that's the harness, not a bug.
- `keywordtest.mjs` (scratchpad, 13 checks: armor/shield/thorns + AI). Ethereal Guardian gives guarded to the first card when drawn: delete it in tests that need a kill.
- `overflowtest.mjs` (scratchpad, 8 checks; Juggernaut now has armor 8). Enemy cards are drawn with a cooldown: set `coolleft = 0` before `useCard(null,true,i)`. Charger's discharge already hits the enemy player when front slots are empty.
- Headless battle test lives in the session scratchpad (not in the repo): `battletest.mjs` drives 12 battles over CDP in Chrome with ×50 timers, muted audio, and checks: stat drift, uids/order, exposure, swapping, intent honesty, death-mode bonus. Run it against `file:///…/games/questforbean/index.html` (not Live Server, which reloads on sound-file metadata changes). If it's gone, rebuild it from this description. The only expected error is `enterAdventureScreen … 'formal'` (the test skips map setup).
- The user hasn't hand-playtested Phase 4 yet; ask them to.
