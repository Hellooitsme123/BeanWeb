# Quest For Bean — Handoff (2026-12-05)

Read this, then `MASTER_PLAN.md` (current phase section, fresh) and `BALANCE.md`. The user edits those docs between sessions.

## Where things stand
- Branch `dev`, **not pushed**. Latest commit `2191e53` (phase 4.7). Old pre-rewrite history is in branch `backup/before-attribution-rewrite` (user may delete it).
- Done: Phases 0, 1, 2, 3, 3.5a, and Phase 4 steps 1–7 (order array, exposure, swapping, enemy intents, targeting variety, anti-stall death mode, action-card targeting). Details are under each ticked item in MASTER_PLAN.md.
- Uncommitted files that are the **user's own work**: `index.html`, `style.css` (NoctureStars font edits), `.mcp.json`, `.vscode/mcp.json`, `fonts/NoctureStars-Regular.ttf`. Never stage them. For `style.css`, stage only your own hunk (build a copy from `git show HEAD:...` plus your change, `git hash-object -w`, `git update-index --cacheinfo`).

## Rules the user set
- **No `Co-Authored-By` / Claude attribution** in commits or PRs.
- Re-read the plan section before each step; don't build from memory (a whole step was once reverted for this).
- Playtest-sized steps: one plan step per commit, report, then ask before the next.
- Balance number changes (BALANCE.md ⚠️/🔻/🔧 items) wait for **Phase 3.5b, after Phase 4**. Decided-but-not-built 3.5b items are listed in BALANCE.md (Solar Prism/Robot max 3, Reaper one death mark, Cannoneer splash no stun, Bus "Evacuate" + Exhaust, Dark Ritual ≥50 health, Deafening Scream scaling ×2 then +25%/use, grid only).

## Next goals (in order)
1. **Phase 4 step 8: targeted healing.** Click a heal card, then click one of your cards *or the player*. Today the heal target is: your selected card (`selected` in useCardNow, from `selectMain`) → first Attack card → lowest-hp card → player. Overheal → block already exists (`heal()`, `addBlock()`).
2. Step 9: playtest gate; add front-or-back placement only if positioning still lacks decisions (user's call).
3. Steps 10–15 per the plan (overflow damage, enemy defensive types, sentinels → HUD ultimates, shift keywords, new card roles, player-damage rule).
4. Then Phase 3.5b (number tuning), Phase 5 (economy/relics), Phase 6.
5. Known open item: Radiant Fists L1 ("50% less damage after a parry") has no code.

## Code map (new systems, all in script.js)
- Grid: `Game[player].order = [uid…]` is the source of truth; `inventory` is uid → card. Use `grid`, `cardAt`, `indexOfCard`, `insertIntoGrid`, `removeFromGrid`, `moveCard`, `setGridOrder`, `clearGrid`, `syncOrder`. Deaths only via `killCard(card, owner)`.
- Stats: grid cards have `base` + `statMods`; change atk/heal only with `addStatMod(card, stat, {add, mult, until, source, cap})` / `clearStatMods`. Durations: `"battle"`, `"turn"`, `"effect:<name>"`. Same-source mults add (G6).
- Damage: `damageCard` → `applyMitigation` (strength/block/defense) → brittle → kill via `killCard`. Healing: `heal(card, amount, owner)`, `growHp`.
- Turn flow: exposure (`card.exposed`, cleared by `clearExposure` at a side's turn start, also clears `moved`); `swapCards`; enemy turn = `planEnemyTurn()` (pure) executed by `oppChoice`; intents via `showIntent`/`describeIntent`/`attackTargets` (`ENEMY_TARGETING`, `isPriorityAction`, `HIGH_IMPACT_ACTIONS`); death mode constants `DEATH_MODE_START/EVERY/ATK`.
- Difficulty: `DIFFICULTY` table, `difficultyScale`, `applyCardDifficulty`.
- Docs: `docs/CARDS.md` is generated: edit `docs/card-mechanics.js`, run `node docs/gen-cards-md.js` from `games/questforbean`.

## Testing
- Headless battle test lives in the session scratchpad (not in the repo): `battletest.mjs` drives 12 battles over CDP in Chrome with ×50 timers, muted audio, and checks: stat drift, uids/order, exposure, swapping, intent honesty, death-mode bonus. Run it against `file:///…/games/questforbean/index.html` (not Live Server, which reloads on sound-file metadata changes). If it's gone, rebuild it from this description. The only expected error is `enterAdventureScreen … 'formal'` (the test skips map setup).
- The user hasn't hand-playtested Phase 4 yet; ask them to.
