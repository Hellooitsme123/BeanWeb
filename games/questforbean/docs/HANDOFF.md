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
1. **Phase 4 step 15** (player-damage rule; playtest first) — or the user's enemy-deck picks for the 9 new cards. Step 14a–c are done; step 14 stays open for adding more cards over time. The user picks which enemies get the new cards.
2. Step 15 (player-damage rule; playtest first). Later: the Cheese Dino unlock event; boss ultimates (Lord K).
3. Then Phase 3.5b (number tuning; also look at Bubblemancer self-target heal×3, now choosable any time), Phase 5 (economy/relics), Phase 6.
4. Known open item: Radiant Fists L1 ("50% less damage after a parry") has no code; `data.js` and `sounds/` have user edits (Jester sound) — don't stage them.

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
- Turn flow: exposure (`card.exposed`, cleared by `clearExposure` at a side's turn start, also clears `moved`); `swapCards`; enemy turn = `planEnemyTurn()` (pure) executed by `oppChoice`; intents via `showIntent`/`describeIntent`/`attackTargets` (`ENEMY_TARGETING`, `isPriorityAction`, `HIGH_IMPACT_ACTIONS`); death mode constants `DEATH_MODE_START/EVERY/ATK`.
- Difficulty: `DIFFICULTY` table, `difficultyScale`, `applyCardDifficulty`.
- Docs: `docs/CARDS.md` is generated: edit `docs/card-mechanics.js`, run `node docs/gen-cards-md.js` from `games/questforbean`.

## Testing
- `healtest.mjs` (scratchpad, 12 checks: arm, target card/player, Esc/re-click/enemy-click cancel, cooldown, turn end) drives the heal flow the same way. Use Heal Bubble, not Heal Orb (single use); place cards with `drawCard("p1",true,name,["Test"])`.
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
