# Quest For Bean — Codebase Map

Reverse-engineered architectural map. All line numbers are approximate (±5 lines) and refer to
the files as of the commit this was written against (`git log -1` → "pre-recode"). Re-verify
line numbers before relying on them for edits, since this is a fast-moving prototype codebase.

## 0. The most important fact about this "project"

`games/questforbean/index.html` loads **four** scripts, in this order (index.html:719-722):

```html
<script src="../../script.js"></script>   <!-- site-wide BeanWeb script, OUTSIDE this folder -->
<script src="data.js"></script>
<script src="lib.js"></script>
<script src="script.js" defer></script>   <!-- this game's own script.js -->
```

`games/questforbean/script.js` calls `tryAccess()`, `objectToArray()`, `stepRound()`,
`clearChildren()`, and uses the monkey-patched `Array.prototype.move()` **constantly**
(hundreds of call sites) — none of these are defined anywhere inside `games/questforbean/`.
They only exist in `/BeanWeb/script.js` (the parent site's global script), specifically:

- `tryAccess` — `/script.js:42`
- `objectToArray` — `/script.js:80`
- `stepRound` — `/script.js:6`
- `clearChildren` — `/script.js:56`
- `Array.prototype.move` — `/script.js:117`
- `byId`, `randNum` — also defined in `/script.js:3` and `/script.js:10`, and **redefined again**
  inside `questforbean/script.js:1` (`byId`) and `questforbean/script.js:907` (`randNum`) with
  slightly different implementations. Because `questforbean/script.js` loads last (and is
  `defer`red), its versions win for any code that runs after page load, but any code that runs
  during the parent script's own execution — or if load order ever changes — would silently use
  the other implementation.

**Practical consequence:** despite being told this is a "separate project," `questforbean` is
not self-contained. It cannot run without `/BeanWeb/script.js` loading first and unchanged.
This is the single biggest hidden coupling in the codebase and the first thing to fix (see
`REFACTOR_RISKS.md` R-1) — but note the task scope only permits editing inside `questforbean/`,
so the practical fix is to either vendor copies of these five utilities into `lib.js`, or
formally document the dependency and freeze the parent file's API.

## 1. File-by-file map

| File | Lines | Responsibility |
|---|---|---|
| `index.html` | 723 | DOM skeleton for every screen (menu, mode-select, adventure screen, battle screen, 6+ modal overlays). Defines ~150 fixed-ID elements that `script.js` looks up once at load time via `byId(...)` into globals (see STATE_MAP.md). Contains inline `onclick="openTab(...)"` / `onclick="openMiniTab(...)"` handlers (lines 154, 239, 242, 245, 469, 472, 475, 478, 548, 551, 554, 557, 674) wired to functions defined in `script.js:669` and `script.js:687`. Loads the parent site script before this game's own (see §0). |
| `data.js` | 4613 | Pure(-ish) data tables: `enemies`, `locations`, `specials`, `relics`, `sentinel_cards`, `cards`, `items`, `effects`, `player_effects`, `modifiers`, `relicLootTable(s)`, `relicCosts`, `cardPacks`, `cardPackLootTables`, `cardLootTables`, `eventTextStyles`, `unlocks`, `unlockCounters`. Intended as static content, but **is not treated as read-only** — `script.js` mutates `cards`, `enemies`, and other data.js objects in place at load time (see §3). |
| `lib.js` | 150 | Small standalone helper namespace `lib` (loot-table weighting, upgrade math, `slope()` interpolation), plus `specialEvent` (a tiny DOM-building helper for the adventure-screen "special" option cards) and `logPoints` (a console-log toggle registry used by `logPoint()` in script.js). Genuinely decoupled from game state — the cleanest file in the project. |
| `script.js` | 7844 | Everything else: game bootstrap, all rendering, all combat rules, all adventure/event logic, all input handling. One flat file, no modules, ~130 top-level functions plus dozens of load-time side-effecting loops. This is the file the review is about; see §2 for its internal structure. |
| `/BeanWeb/script.js` (outside questforbean) | 118 | Shared utility belt (`tryAccess`, `objectToArray`, `stepRound`, `clearChildren`, `randNum`, `Array.prototype.move`, etc.) that `questforbean/script.js` depends on unconditionally. Out of scope to edit per task instructions, but essential to understanding runtime behavior. |

## 2. Internal structure of `script.js`

`script.js` has no sections, classes, or modules — it is one linear file mixing global-variable
declarations, one-shot bootstrap loops, and function definitions, executed top-to-bottom as the
`<script defer>` tag loads. Rough zones (line numbers are the first line of each zone):

| Zone | Lines | Contents |
|---|---|---|
| Globals & `Game` state object | 1-176 | `byId` shim, ~90 `var` globals caching DOM nodes and UI flags, the `Game` object (central state, see STATE_MAP.md), `template`. |
| Location graph data + traversal | 176-567 | `randItem`, `locationplacing` (the adventure map graph), `createLocations`, `logPoint`, `nextLoc`, `setLoc`. |
| Card/enemy bootstrap (load-time mutation) | 568-638 | Clones `cards` into `shopcards`, attaches `level`/`effects`/`cardmods` to every card in `cards` **and** `shopcards` in place; builds every enemy's starting `deck` by calling `drawCard()` in a special "setcard" mode. |
| Modal/tab plumbing | 640-836 | `openModal`, `closeModal`, `openTab`, `openMiniTab`, `magnify` (the card-inspector modal), listener wiring for `.open-modal-btn` / `.modal-overlay` / `.close-modal-btn`. |
| String/data utilities | 838-1150 | `arrHas`, `arrFirst`, `morphType`, `randKey`, `randNum` (redefinition), `ifNo`, `Math.logb`, `String.prototype.splitTwo`, `stringIsArray`, `shuffle`, `sample`, `getKeyByValue`, `assign`, `reload`, `playAudio`, `fullSD`, `addEffect`, `addPlayerEffect`, `addMod`. Then three load-time loops that dump the entire `cards`/`locations`/`relics`/`enemies` tables into the changelog modal's reference tabs (`#cardstab`, `#locationstab`, `#relicstab`, `#enemiestab`). |
| Rendering primitives | 1175-1737 | `showStats`, `getPosition`, `indicators` (floating damage/heal/mana numbers), **`displayCard`** (1244-1591, the single biggest rendering function), `displayRelic`, `displayItem`, `displayConsumable`, `phaseText`, `showEventText`. |
| Battle state mutators | 1741-2293 | `checkDead`, `addRelic`, `addItem`, `removeItem`, `hasItem`, `useConsumable`, `removeConsumable`, `distinctName`, **`drawCard`** (1934-2242, the card-instantiation god-function), `formateffect`, `cleanseModifier`, `increaseModifier`. |
| Full-screen re-render | 2294-2596 | **`update()`** — rebuilds both card tables and the consumable tray from scratch every call; the central render entry point for the battle screen. |
| Battle lifecycle | 2597-2833 | `resetBattleUI`, `startBattle`, `endBattle`, `targetable`, `firstOpp`. |
| Turn engine | 2834-3612 | **`turnover`** (2834-3256, per-turn effect/boss-ability resolution), `unborder`, `unblockOpp`, `playerTurn`, `getFirstWithValue`, `oppAttack`, `oppDraw`, `oppChoice` (enemy AI), `oppTurn`, `killCard` (empty stub). |
| Combat resolution | 3623-3882 | **`damageCard`** — the shared damage-application path (used by ~30% of attack effects; the rest bypass it, see RUNTIME_FLOWS.md), `getFirstCards`, `countCards`, `idsToCard`. |
| Card usage | 3883-5236 | **`useCard`** — the single largest function in the codebase (~1350 lines), dispatching on `card.name` for ~60 distinct per-card special abilities inline. |
| Selection/discard/run-start | 5237-5391 | `selectCard`, `discard`, `setStartMod` (the three starting-character kits: nephew/janjo/greg). |
| Adventure event engine | 5392-6141 | **`handleSpecial`** — renders adventure-screen event choices; ~35 `if (special == "...")` branches, one per event archetype (shop, gaincard, gainrelic, custom choice menus, dozens of one-off location scripts). |
| Adventure screen render | 6142-6757 | **`enterAdventureScreen`**, **`updateAdventureScreen`** — rebuild the inventory/relic/item panels and lore text from scratch each call. |
| Adventure choice resolution | 6758-7297 | `sCondition`, reroll-button wiring, **`handleSpecialCard`** — resolves a clicked event-choice element's `data-*` attributes into state changes (a more data-driven counterpart to `handleSpecial`'s hardcoded branches). |
| Travel/scene transition | 7298-7546 | `travel()` — dispatches on the **text content of the Travel button** (`"Travel"` / `"Begin Fight"` / `"Next"`) to decide what to do next; listener wiring for travel/alt-travel/card-offer/relic-offer/volume. |
| Misc UI | 7547-7844 | `replaceChar`, `annotateText` (custom `.text-xxx{...}` markup → HTML span converter), backpack toggle, `cheat()` (dev/testing helper), `dragElement` (draggable modal), keybind logger, `addUnlock`/`hasUnlock`/`loadUnlocks`/`handleUnlocks` (the clipboard-based unlock-code system), `responsive()`. |

## 3. Data vs. instance: how `data.js` gets mutated

`data.js`'s top-level objects (`cards`, `enemies`, `relics`, ...) are written as if they were
static templates, but `script.js` treats the **card definitions specifically** as mutable
shared state:

- `script.js:570` — `var shopcards = structuredClone(cards);` (one safe clone)
- `script.js:572-581` — a loop that adds `level = 0`, `effects = {}`, `cardmods = []` directly
  onto every object inside the **original** `cards` table (not a clone) and onto `shopcards`.
- `script.js:607-638` — for every enemy, `zeopp.maxhealth = zeopp.health` is set directly on the
  `enemies` table object, and each enemy's `deck` is populated by calling `drawCard()` with a
  `structuredClone(cards[cardName])` (so individual card instances are safe, but the enemy
  template objects themselves are being permanently mutated at import time).

Because this happens once, at script-load time, before any player interaction, it behaves like
a one-time "schema migration" — but it means `data.js` cannot be treated as pure declarative
data by any tool, test, or future module boundary; it is implicitly part of the mutable runtime
state graph. See STATE_MAP.md for the full picture of card-instance vs. card-definition identity.

## 4. What this game does *not* have

- **No persistence of a run.** There is no `localStorage`/`sessionStorage`/file read-write
  anywhere in `script.js`, `data.js`, or `lib.js` (confirmed by full-text search). Refreshing
  the page loses the current run entirely (deck, relics, coins, adventure position).
- **The only persistence mechanism at all** is a manual, clipboard-based "unlock code" system
  (`script.js:7784-7831`): the player copies a semicolon-delimited string out of a `<textarea>`
  (`#unlocks-txt`) and pastes it back in on a later visit. `handleUnlocks()`
  (`script.js:7819-7831`), which is supposed to apply the loaded unlocks to game data, currently
  has an empty/no-op body (both its loops only `continue`); the whole meta-progression unlock
  system does not actually change anything at runtime today (see REFACTOR_RISKS.md R-2).
- **No build step / bundler / module system.** Everything is classic global-scope `<script>`
  tags; `fs-web` and `buffer` polyfills are loaded in `index.html:9-10` but never referenced by
  name anywhere in the three game files — likely leftover scaffolding from a template.
