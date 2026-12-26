# Quest For Bean — Refactor Risks

Findings from the reverse-engineering pass, ordered roughly by severity/impact. Each entry gives
concrete file:line evidence. IDs (R-1, R-2, ...) are referenced from CODEBASE_MAP.md,
STATE_MAP.md, and RUNTIME_FLOWS.md where relevant. This document does **not** recommend a
rewrite — see §Refactor Order at the bottom for an incremental, behavior-preserving sequence.

---

## Confirmed bugs (not just risk — verifiably wrong behavior)

### R-A. Restarting after death can crash on the very next `update()`
*Resolved (Phase 6): RESTART calls `startNewRun()` (fresh `newPlayer()`, new map, character select).*
`playbtn`'s click handler's `"RESTART"` branch (`script.js:6698-6717`) replaces `Game.p1` with a
literal that omits `effects`, `skills`, `inventoryorder`, `items`, `drawarr`, `drawarrindex`, and
`agility` — all present in the original `Game.p1` definition (`script.js:93-116`). The very next
lines (`script.js:6716-6717`) call `drawCard("p1", true, "spearman", "addToDeck")` twice, and
`drawCard` unconditionally calls `update()` at its end (`script.js:2240`). `update()`'s first
block reads `Object.entries(p1.items)` (`script.js:2299`) — `Object.entries(undefined)` throws
`TypeError: Cannot convert undefined or null to object`. **This path is reachable**: `checkDead()`
(`script.js:1741-1757`, called from `updateAdventureScreen` at `script.js:6143` and from
`travel()` at `script.js:7224`) sets `playbtn.innerHTML = "RESTART"` on any adventure-screen
death (e.g. from `"emptiness"`'s per-battle self-damage, or other HP-cost adventure events), and
`travel()` itself sets the same text at `script.js:7342` and `script.js:7439`. Fix: make the
restart literal spread from (or reuse) the same template as the original `Game.p1`/`template`
object (`script.js:165-173` already has a `template` var that is never used for this purpose).

### R-B. Orphaned-tooltip cleanup deletes *every* tooltip, every render
```js
// script.js:2381-2386
document.querySelectorAll(".card-tooltip").forEach((tip) => {
    if (!byId(tip.id.replace("-tooltip"))) { tip.remove(); }
});
```
`String.prototype.replace(search)` called with **one argument** substitutes the literal string
`"undefined"` for the (omitted) replacement — `"c3-tooltip".replace("-tooltip")` evaluates to
`"c3undefined"`, not `"c3"`. `byId("c3undefined")` is always `null`, so this condition is always
true and the sweep removes all card tooltips unconditionally on every `update()` call. The
"reuse an existing tooltip by ID" branch in `displayCard` (`script.js:1479-1489`) can then never
actually find one in the battle screen, making that branch dead in practice even though it reads
as intentional. Net effect today is just "always rebuild the tooltip" (harmless but wasteful);
if `displayCard` is ever called from a context that skips this sweep, the missing second
argument would then cause real duplicate-tooltip buildup. Fix: `tip.id.replace("-tooltip", "")`.

### R-C. `Double Strike` (spearman) and the `mammothtusk` relic bypass all defensive mitigation
`script.js:4227-4255`, inside `useCard`'s attack branch, applies `zeattacked.hp -= card.atk`
directly for spearman's level-1 "Double Strike" proc and for the `mammothtusk` relic's
board-count bonus/penalty — both **before** the same swing's base damage goes through
`damageCard()` two lines later (`script.js:4348`), which is the only path that applies
`block`/`defense` player-effect mitigation, `beartrap` interception, kill-effect resolution, and
the floating damage indicator. A defended target takes full, unblockable Double Strike damage
plus mitigated base damage — inconsistent with every other source of bonus damage in the file
(compare `stopsign`, `cannoneer`, `turret` triple-shot, all of which correctly route every hit
through `damageCard`, e.g. `script.js:4334, 4277, 4359-4360`). Fix: route these two effects
through `damageCard` like the others.

---

## Structural risks (correct today, dangerous to touch)

### R-1. `questforbean` is not self-contained — it depends on the parent site's `script.js`
`index.html:719` loads `/BeanWeb/script.js` (outside this folder) *before* `data.js`/`lib.js`/
`questforbean/script.js`. Five functions used constantly throughout `questforbean/script.js`
(`tryAccess`, `objectToArray`, `stepRound`, `clearChildren`, and the monkey-patched
`Array.prototype.move`) are defined **only** in that outside file. `byId` and `randNum` are
defined in **both** files with different implementations, and which one wins depends on load
order. Any refactor of the parent site's `script.js`, or any change to `index.html`'s script
order, can silently break this "separate" game. See CODEBASE_MAP.md §0.

### R-2. The unlock/meta-progression system is a no-op
*Resolved (Phase 6): unlocks gate content through `gates` in data.js (`isLocked`) and location `conchange` specials (c1); `handleUnlocks` removed.*
`handleUnlocks(unlockText)` (`script.js:7819-7831`) is called from `loadUnlocks()`
(`script.js:7801-7806`, itself wired to a real button, `script.js:7807-7810`) but both of its
loops only `continue` or contain commented-out code — it currently changes nothing about game
data. Anyone "fixing a bug" in the surrounding save/notification code (`addUnlock`,
`script.js:7784-7796`) could reasonably assume `handleUnlocks` does something, and build on top
of it, without realizing the actual unlock *effects* (card pool changes, character visibility,
etc. — see the commented-out examples at `script.js:7827-7828`) were never implemented.

### R-3. Location-sequence construction is copy-pasted four times
The ~25-line "walk `zestage.set`, expand keyword slots via `randItem`, flatten comma-separated
multi-locations, push into an array" loop appears near-verbatim in `createLocations`
(`script.js:320-354`), twice inside `nextLoc` (`script.js:386-415` and `453-482`), and inside
`setLoc`'s `"addstage"` branch (`script.js:516-545`). A bug fix or new keyword type (beyond the
current `keywords` array, `script.js:310`) must be applied in all four places or the behaviors
diverge silently between "starting a stage" and "advancing within a stage."

### R-4. Two independent "delete a dead card" code paths
`damageCard` deletes the killed card from `opponent.inventory` when `attacked.hp <= 0`
(`script.js:3769-3779`, respecting `guarded`). `update()`'s own render loop independently
re-checks `curcard.hp <= 0` for every slot and deletes on that basis too
(`script.js:2419-2428` for `p1`, mirrored for `p2`), **without** the `guarded`-revive check that
`damageCard` has. Today this is harmless because `damageCard` runs first and the card is already
gone from `inventory` by the time `update()`'s loop sees it — but any future code path that sets
`card.hp <= 0` **without** going through `damageCard` (direct assignment exists in several
places already, e.g. `zecard.hp -=` inside `turnover`'s effect iterator, `script.js:3093-3145`)
will have that card deleted by `update()` without ever getting a chance to trigger `guarded`,
on-kill relic effects, or the damage indicator.

### R-5. Difficulty scaling logic is duplicated per call site instead of centralized
The Easy/Hard/Insane/Cataclysm stat-scaling `if (currentmode == "...")` blocks appear
independently in `drawCard` (`script.js:2087-2147`, for freshly drawn cards),
`setStartMod` (`script.js:5375-5387`, for the starting character's health/mana), and again
(different multipliers) in `startBattle` for enemy health (`script.js:2636-2645`) and `turnover`
for the periodic "death mode" health/mana jolt (`script.js:2846-2861`). There is no single
source of truth for "what does Hard mode do" — four places must be kept consistent by hand.

### R-6. Manual re-sync of `p1`/`p2` aliases after `Game.p1`/`Game.p2` reassignment
`var p1 = Game.p1` / `var p2 = Game.p2` (`script.js:153-154`) are plain object-reference copies,
not live bindings. `startBattle` reassigns `Game.p2 = {}` then must remember to also do
`p2 = Game.p2` (`script.js:2603, 2618`); the `"RESTART"` handler does the same dance for
`Game.p1`/`p1` (`script.js:6699-6715`). Any closure or `setTimeout` callback that captured the
*old* `p1`/`p2` object before one of these reassignments runs would silently keep operating on
detached, orphaned state. No current call site is confirmed to do this, but the AI loop
(`oppChoice`/`oppAttack`/`oppDraw`) self-chains via `setTimeout` across turn boundaries
(`script.js:3532, 3553, 3356`) and reads the global `p2` fresh each time rather than a captured
parameter — safe today only because nothing captures `p2` by value across a `startBattle` call.

### R-7. `inventorytable`/`relictable`/`itemtable` are reassignable globals with no ownership contract
`script.js:64-68` declares these with no initial value; `updateAdventureScreen` removes and
recreates `inventorytable` every call (`script.js:6161-6164`). Nothing currently caches a
reference to the old table across a re-render, but the pattern (`var x; ...; if (x != null)
x.remove(); x = document.createElement(...)`) is different from every other rendering
function in the file, which relies on stable container refs (`p1table`, `inventorydiv`) whose
*children* are wiped instead of the container itself. A future contributor copying the
"container-swap" pattern elsewhere is one stale reference away from a silent no-op render.

### R-8. `drawCard()` conflates "construct a deck/template entry" and "deal a card into play"
`script.js:1934-2242`. The same function is used to (a) expand an enemy's `simpledeck` into real
card objects at bootstrap (`otherargs` includes `"oppAddToDeck"`/`"specialp"`), (b) add a card to
a player's permanent `deck` from a shop/reward (`"addToDeck"`), and (c) deal a card into the
active `inventory` during normal play (the default path). These are different operations with
different invariants (difficulty scaling and mod bonuses only apply to case (c); `reload()`
interaction only matters for case (c)) but share one 300-line function gated by a loosely-typed
`otherargs` array of magic strings, several of which are checked with `otherargs.includes(...)`
in an order where earlier checks can `return` before later ones are reached (e.g.
`script.js:1968` returns for `"oppAddToDeck"` before the `"None"`/`reloading` guard at
`script.js:1988` — deliberate, but easy to break when adding a new flag without reading the
whole function first).

### R-9/R-10/R-11/R-12. See RUNTIME_FLOWS.md §§3, 6, 7.
(Duplicated strength/block mitigation math between `useCard`'s direct-damage branch and
`damageCard`; `displayCard`'s effect-foil/cooldown-badge overlays not cleared before re-append,
currently masked by the parent slot being fully recreated by `update()`; the tooltip-sweep bug
already covered as R-B above; two independent `eval("...")`-based `.EXEC{...}` template
resolvers for relic tooltips, `script.js:1592-1631` and `~5670-5727`.)

### R-13. Bootstrap code depends on function-hoisting order across 1300+ lines
*Resolved (Phase 6): start-up work is in named functions called from `init()` at the end of script.js (the start-up HTML was compared with the old code: identical).*
`script.js:568-638` (top-level, runs during initial script execution) calls `drawCard()`
(defined at `script.js:1934`) and `changePropertiesByQuery()` (defined at `script.js:582`, just
above — fine). This works today only because `function drawCard(...) {...}` declarations are
hoisted; converting `drawCard` to an arrow function or `const` assignment (a very ordinary
refactor move) would break the bootstrap loop with no error until the very first page load, and
the failure (enemies with empty decks) would not obviously point back at the hoisting change.

### R-14. Relic and per-card special behavior is not discoverable from one place
A relic's or card's full behavior is the union of every `if (name == "...")` /
`Object.hasOwn(p1.relics, "...")` string check anywhere in the file — there is no registry,
interface, or even a consistent naming convention pointing from `data.js`'s definition to the
`script.js` locations that implement it. Concretely, `mammothtusk` is implemented at
`script.js:4242-4255` only, with no comment or cross-reference from `data.js:1984-1994`'s
definition. Adding a new relic requires knowing this convention exists; removing a relic
requires grepping the whole file for its bare name to find every call site.

---

## Duplicated logic (lower severity, good early wins)

- **Dedup-suffix loop** ("keep appending `+1` to a key until free") is reimplemented 4 times
  instead of reusing the one existing helper `distinctName()` (`script.js:1910-1923`): inline at
  `script.js:1954-1963`, `1974-1985`, and `2049-2065`.
- **`assign(object, source)`** (`script.js:984-994`) reimplements `Object.assign` (minus its
  return value) for no apparent reason — every call site could use the native function directly.
- **QuickUse/Tank/Strength/Healing mod-string parsing** in `drawCard`
  (`script.js:2190-2222`) is four near-identical blocks (`Game[player].mods.some(...)` →
  `.filter(...)[0]` → strip prefix/suffix → `Number(...)` → apply) that differ only in the mod
  name and which card field they scale — a natural candidate for a single
  `applyModBonus(key, statField)` helper.
- **Relic tooltip HTML + `.EXEC{}` eval resolution** duplicated between `displayRelic`
  (`script.js:1592-1631`) and inline in `handleSpecial`'s `"buyrelic"` branch
  (`script.js:~5670-5727`).

## Confirmed unused code (verified via full-text search, including HTML attributes)

- **`killCard(card, stropp, strmain)`** (`script.js:3612-3614`) — empty body, zero call sites in
  `script.js`, `data.js`, `lib.js`, or `index.html`. Reads like the intended single kill-handler
  that `damageCard` should have delegated to, abandoned mid-refactor.
- **`replaceChar(origString, replaceChar, index)`** (`script.js:7547-7556`) — zero call sites
  anywhere; the only other occurrence of the name in the file is its own parameter.
- **`stringIsArray(str)`** (`script.js:957-969`) — its only would-be caller is commented out
  (`script.js:853`, `/*if (stringIsArray(str)) {...}*/`).

Not flagged as unused, despite low call counts, because they *are* reachable through non-obvious
paths: `cheat()` (`script.js:7659-7707`) and `dragElement()` (`script.js:7708-7747`) are gated
behind a secret keydown sequence detector (`script.js:7748-7781`) and operate on a real,
present-in-HTML `#cheat-menu` (`index.html:703-704`) — a real (if hidden) developer feature, not
dead code.

---

## Refactor Order (incremental, behavior-preserving — not a rewrite)

The guiding principle: fix things that are **provably wrong regardless of design taste first**
(cheap, low-risk, immediately valuable), then reduce *duplication* before reducing *coupling*
(duplication removal is low-risk and makes the coupling easier to see), and only then start
carving out modules — starting with the parts that are already the most self-contained.

1. **Fix the three confirmed bugs (R-A, R-B, R-C).** Each is a one- or few-line change with a
   clear before/after behavior difference, testable by hand (trigger a restart-after-adventure-
   death; watch tooltips across two renders; check spearman Double Strike damage against a
   defended target). Do this before anything else so later refactoring isn't "fixing" bugs
   accidentally and isn't blamed for pre-existing ones.
2. **Vendor or freeze the cross-project dependency (R-1).** Either copy `tryAccess`,
   `objectToArray`, `stepRound`, `clearChildren`, and `Array.prototype.move` into `lib.js` (small,
   mechanical, makes `questforbean` genuinely self-contained as the task's framing already
   assumes it is), or, if the parent file must stay canonical, add an explicit comment at the top
   of `index.html` and `lib.js` documenting the dependency so it survives the next person's
   "clean up the script tags" pass. This is foundational because every later step assumes you can
   trust what functions exist and where.
3. **Collapse the duplicated small helpers** (dedup-suffix loop → `distinctName()`, `assign()` →
   native `Object.assign`, the four location-sequence-building loops → one function taking the
   stage key as a parameter). Zero behavior change, pure risk reduction, and it shrinks the
   surface area you have to read for every subsequent step.
4. **Extract the mod-bonus and difficulty-scaling blocks into named helpers** (R-5, and the
   QuickUse/Tank/Strength/Healing block from the duplication list), called from the same four
   sites they already run at. This turns "four places that must be kept in sync by hand" into
   "four call sites of one function" without changing when or how scaling is applied.
5. **Give `drawCard` two names for its two jobs** (R-8): keep the existing function as the
   internal engine, but add thin `dealCard(player)` / `addToDeck(player, cardOrQuery)` wrappers
   that call it with the right `otherargs` preset, and migrate call sites to the wrappers
   incrementally. This does not require touching `drawCard`'s internals yet — it just gives
   future readers (and future refactors) an honest name to grep for.
6. **Unify the two damage paths (R-9/R-C).** Once R-5 makes the mitigation math a named function,
   route the direct-`hp -=` special cases in `useCard` (Double Strike, `mammothtusk`, the `"Opp"`
   direct-attack branch) through `damageCard` (or a shared `applyDamage` core that both
   `damageCard` and the direct-attack branch call). This is the highest-value combat-correctness
   fix and is now low-risk because steps 3-4 already isolated the pieces it depends on.
7. **Only after 1-6, start on rendering.** `update()` and `updateAdventureScreen()` are the two
   functions doing the most "mix state mutation, game rules, and DOM rendering" (task item 5) —
   but they are also the functions every other change in this list touches indirectly (nearly
   everything ends by calling `update()`). Don't restructure them until the state-mutation call
   sites feeding them have already been cleaned up by steps 3-6, or every rendering change will
   be entangled with in-flight combat/adventure logic changes. When you do get here: split
   "recompute derived state" (inventoryorder, consumables) from "rebuild DOM" from "attach
   listeners" into three sub-steps of the same function first, *before* trying to avoid the
   full-table-rebuild pattern — the position-based slot IDs (`c1..cN`) that `selectedCards` and
   the click handlers depend on are the real reason this is delicate, not the rebuild itself.
8. **Leave the ~60-branch per-card `if (card.name == "...")` dispatch in `useCard` and the
   per-enemy dispatch in `turnover` for last, and expect it to stay mostly as-is.** A registry/
   lookup-table refactor here is the "real" fix but touches every card and every enemy at once —
   far too large a blast radius to do in one pass on an unfamiliar, undocumented ruleset. Instead,
   apply the "extract on touch" rule: every time a future task requires editing one of these
   branches anyway, move *that one branch* into a per-card function registered in a lookup table,
   leaving the rest of the if-chain untouched. This shrinks the god-function organically without
   ever requiring a single high-risk PR that re-verifies all ~60 cards' behavior at once.
