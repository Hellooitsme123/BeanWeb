# Quest For Bean — State Map

All state lives in module-global `var`s declared at the top of `script.js` (mostly lines 1-176),
executed once when the deferred script runs. There is no encapsulation: any function in the file
can read or write any of this directly, and most of the "important" globals are read or written
from 15-40+ distinct call sites. Counts below are `grep -c` occurrences in `script.js` and are an
upper bound on read+write sites (includes the declaration itself and comments).

## 1. `Game` — the nominal root state object

Defined `script.js:91-131`:

```js
var Game = {
  turn: 1,
  p1: { managain, maxdiscards, maxhealth, coins, startingmana, mods, effects, skills,
        health, mana, discards, inventory, inventoryorder, items, deck, battledeck,
        relics, drawarr, drawarrindex, agility },
  p2: { managain, maxdiscards, health, mana, discards, inventory, inventoryorder,
        deck, battledeck, mods, effects },
};
```

`Game.p1` is the **only** long-lived state object in the game — it is never reassigned, only
mutated in place, for the entire lifetime of a run (survives `startBattle`/`endBattle` cycles,
since only `Game.p2` gets replaced per battle). `Game.p2` is deliberately reset per battle:
`Game.p2 = {}` then `assign(Game.p2, zeopp)` in `startBattle` (`script.js:2603-2618`), copying
the chosen `enemies[...]` template's fields onto a fresh object every fight.

**`Game.turn` is dead state.** It is set once in the literal, read exactly once
(`script.js:132`, to seed the standalone `turn` global) and never touched again. All real turn
tracking happens on the free-standing `turn` variable (see §2). Anyone editing `Game.turn`
expecting it to reflect the current turn will be editing state nobody reads.

Convenience aliases created immediately after, and used **instead of** `Game.p1`/`Game.p2`
almost everywhere in the file:

- `var p1 = Game.p1;` (`script.js:153`) — safe: same object reference, mutations stay in sync.
- `var p2 = Game.p2;` (`script.js:154`) — re-synced manually every battle at `script.js:2618`
  (`p2 = Game.p2;`, immediately after `Game.p2` is reassigned in `startBattle`). Any closure that
  captured the *old* `p2` object before a battle starts (e.g. a pending `setTimeout` from the
  previous battle's AI loop) would keep pointing at stale, now-orphaned enemy data if it fired
  after the reassignment — see RUNTIME_FLOWS.md / REFACTOR_RISKS.md R-6.

`p1` is referenced ~386 times and `p2` ~80 times across `script.js` — there is effectively no
function in the combat/adventure/rendering layer that doesn't touch one or both directly.

### `p1` sub-state (all mutated via direct property assignment from dozens of call sites; no setters)

| Field | Meaning | Representative writers |
|---|---|---|
| `p1.health` / `p1.maxhealth` | Player HP | `damageCard` (via `opponent.health -=`), `endBattle`, `turnover`, `handleSpecialCard`, `addRelic` (lifecapsule), difficulty-mode blocks in `drawCard`/`setStartMod`/`turnover` |
| `p1.mana` | Current mana | `useCard` (spend), `turnover` (`plr.mana += plr.managain`), relic effects (gamblersdice), `oppDraw`-analog paths |
| `p1.coins` | Currency | `endBattle` (win payout), `discard` (gold card, goldenshovel), `handleSpecialCard` (shop cost/`data.coins`), reroll button handler (`script.js:6771`) |
| `p1.inventory` / `p1.inventoryorder` | Cards currently on the battle board | `drawCard` (add), `damageCard`/`update` (delete on death — **two independent deletion paths**, see REFACTOR_RISKS.md R-4), `discard` (delete) |
| `p1.deck` / `p1.battledeck` | Owned cards (deck) vs. this-battle-only pool | `drawCard` (`addToDeck`/`addToBattleDeck` table selection), `startBattle` (`battledeck = structuredClone(deck)`), `reload()` |
| `p1.relics` | Owned relics | `addRelic` only (`script.js:1764-1812`) |
| `p1.items` / `p1.consumables` | Owned items; `consumables` is a **derived filter of `items`** recomputed every `update()` call (`script.js:2299-2309`), not independent state | `addItem`, `removeItem`, `update()` (rebuilds `p1.consumables`) |
| `p1.mods` | Active string-encoded modifiers, e.g. `"Strength{20}"` | `addMod` (`script.js:1092-1100`), relic-triggered pushes in `startBattle` |
| `p1.effects` | Active player-level effects (strength/defense/block/glowing/frenzy) | `addPlayerEffect`, decremented/deleted in `turnover` (`script.js:3227-3255`) |
| `p1.drawarr` / `p1.queuearr` / `p1.drawarrindex` | Shuffled draw order bookkeeping | `reload()` (`script.js:996-1019`), `turnover` (`script.js:2870-2881`) |

### `p2` sub-state

Structurally identical to a subset of `p1` (no relics/items/coins/consumables — enemies don't
shop). Reassigned wholesale each battle from the matching `enemies[name]` template
(`data.js` `enemies` object), see §3 of CODEBASE_MAP.md for how those templates are themselves
mutated once at load time.

## 2. UI / control-flow flags (module-global primitives)

These are the "hidden state machine" of the game — screen transitions and turn/mode logic are
driven by loose booleans and numbers rather than a single explicit state enum.

| Global | Declared | Meaning | Written at |
|---|---|---|---|
| `turn` | `script.js:132` (seeded from `Game.turn`) | 1 = player's turn, 2 = opponent's turn | `playerTurn` (`script.js:3273`, sets 1), `oppTurn` (`script.js:3574`, sets 2) |
| `sob` | `script.js:38` | "start or battle" — 1 = menu/adventure, 2 = in a battle screen transition | `checkDead`, `endBattle` (both outcomes), `handleSpecialCard`, `travel` (4 sites) — 8 write sites total, all just `sob = 2;` (never reset to 1 in the code I could find — likely reset implicitly by page/`playbtn` flow, worth confirming before relying on it) |
| `cardmode` | `script.js:86` | 1 = clicking a card uses it, 2 = clicking a card selects it (multi-target) | `togglecardmode` click handler only (`script.js:6648-6653`) |
| `reloading` | `script.js:640` | true while the draw pile is being reshuffled | `reload()` sets true; `drawCard`, `startBattle`, `turnover`, and one branch inside `useCard` (`script.js:5084`) set it back false |
| `currentmode` | `script.js:16` | Difficulty: "Normal"/"Easy"/"Hard"/"Insane"/"Cataclysm"/"Custom" | Mode-select UI handler (`script.js:6739`); read in >15 places across `drawCard`, `startBattle`, `turnover`, `setStartMod` to scale stats inline (duplicated scaling arithmetic in each site, see REFACTOR_RISKS.md R-5) |
| `deathmode` | `script.js:90` | Display-only string tag, e.g. `"[DEATH MODE 3]"`, appended to the battle title once `turns % 20 == 0` | `turnover` (`script.js:2845`), reset to `""` in `startBattle`/`endBattle` |
| `selectedCards` | `script.js:21` | Array of DOM-slot IDs (`"c3"`, `"o1"`, ...) currently multi-selected | `selectCard` (push/splice), `update()` (filters out ids whose DOM node no longer exists — necessary because slot IDs are reassigned every render, see RUNTIME_FLOWS.md) |
| `magnify_on` | `script.js:164` | Whether the card-inspector modal button is toggled "armed" | Modal-open click handler (`script.js:702-721`) |
| `aimode`, `modetick`, `opptries`, `oppturndone`, `blockoppturn`, `blockturnover` | `script.js:151-158` | Enemy-AI scratch state for `oppChoice`/`oppAttack`/`oppDraw` | Almost entirely local to the `oppChoice`/`oppTurn`/`playerTurn` cluster (`script.js:3266-3577`) |
| `reloading`, `turns` | `script.js:22,640` | `turns` is a monotonically increasing battle-turn counter, incremented only in `turnover` (`script.js:2836`) and read by ~20 boss-specific `turns % N` checks scattered through `turnover`/`useCard` |

## 3. Adventure/location state

| Global | Declared | Meaning |
|---|---|---|
| `locationplacing` | `script.js:181-309` | Static-ish nested map graph (part → stage → set of location keys, some randomized via `keywords` like `"mysteryfight"`). Mutated at runtime by `setLoc("addstage", ...)` (`script.js:503-557`), which writes `oldarr`/`oldindex` back onto the current stage object — i.e. the "static" map data acquires per-playthrough scratch fields. |
| `locationsarr` | `script.js:311` | The realized, randomized sequence of location keys for the current stage. Rebuilt from scratch (duplicated ~4x, near-identical loop bodies) in `createLocations`, `nextLoc` (twice — normal advance and `stageIntent` advance), and `setLoc`. See REFACTOR_RISKS.md R-3. |
| `curlocationindex` / `curlocationstage` / `curlocationpart` | `script.js:312,316-317` | Cursor into `locationsarr` / current stage key / current part number. Mutated together in `nextLoc`/`setLoc`; easy to update one without the other since they're three separate globals instead of one cursor object. |
| `curlocation` | `script.js:318` | The resolved `locations[...]` object for the player's current position — **not a clone**; `handleSpecial`'s `"conchange"` branch (`script.js:5401-5408`) mutates `curlocation.loretext` and `curlocation.special` directly, i.e. it edits the shared `data.js` `locations` table entry in place, permanently, for the rest of the process lifetime (not just this run). |
| `curspecials`, `curspecial1`, `curspecial2`, `speciallock`, `speciallock2` | `script.js:71-73,69-70` | Tracks which of up to two simultaneous "special" event slots on the adventure screen are active/locked. Read via `sCondition()` (`script.js:6758-6768`). |
| `rerolls`, `rerolled` | `script.js:78-79` | Shop/offer reroll budget for the current location. Reset via `handleSpecial`'s `!rerolled` guard (`script.js:5395-5398`), decremented by the reroll button handler (`script.js:6769-6788`). |
| `offeredCard`, `offeredRelic`, `offerwrapper`/`cardoffer`/`relicoffer` (DOM handles) | `script.js:59-61` | Currently-displayed shop/reward offer. |

## 4. DOM-handle globals (cached `byId(...)` results)

Roughly 90 `var`s at the top of `script.js` (lines 9-90, 160-164, 7557-7559) cache
`document.getElementById(...)` once at script-load time: `p1txt`, `p2txt`, `gametitle`,
`battletitle`, `drawbtn`, `discardbtn`, `p1table`, `p2table`, `consumabletable`, `menuscreen`,
`adventurescreen`, `gamescreen`, `curoverview`, `loretxt`, `travelbtn`, `statsdiv`,
`inventorydiv`, `relicdiv`, `itemdiv`, and many more.

**These are safe only because the elements they point to are never replaced wholesale by
`innerHTML =` on an *ancestor* of the cached node.** Several of them are safe container refs
(`p1table`, `consumabletable`, `inventorydiv` are containers whose *children* get wiped, not the
containers themselves). But two derived tables — `inventorytable` (`script.js:64`) and
`relictable`/`itemtable` (`script.js:67-68`) — are declared with `var x;` (no initial value) and
assigned fresh by `updateAdventureScreen()` every call (`inventorytable.remove()` then
recreated, `script.js:6161-6164`), meaning any other code that cached a reference to the *old*
`inventorytable` before a re-render now holds a detached node. No current call site does this,
but it's a trap for future code (REFACTOR_RISKS.md R-7).

## 5. Card-instance identity fields

Every object flowing through `p1.inventory`/`p1.deck`/`p2.inventory`/`p2.deck` is a
`structuredClone` (or manual `assign()`) of a `data.js` `cards[...]` template, with these
identity/runtime fields layered on by `drawCard()` (`script.js:1934-2242`) and never present in
the raw `data.js` definition:

- `level` (0 = base, set once at bootstrap on the *template* — see CODEBASE_MAP.md §3)
- `effects` (`{}`, per-instance status effects — distinct from `data.js`'s static `effects`
  lookup table of the same name; `card.effects[name]` values are themselves
  `structuredClone(effects[name])` with an `.attr` merged in, `script.js:1080-1082`)
- `cardmods` (array of foil/mod strings, e.g. `"infernalfoil"`)
- `source` — set only for `deck`/`battledeck` entries (the dedup-safe key used to look the card
  back up in the deck, e.g. `"spearman2"` for a second spearman)
- `invsource` — the analogous key for `inventory` entries, used by `damageCard` to delete the
  correct card on death (`script.js:3772`)

`source` and `invsource` exist because both `deck`/`battledeck` and `inventory` are plain
objects keyed by a *deduplicated* name (`distinctName`/manual `i2` suffix loops appear four
separate times with near-identical logic: `script.js:1954-1963`, `1974-1985`, `2049-2065`, and
`distinctName()` itself at `1910-1923` — only the last one is a shared helper; the first three
reimplement the same "keep appending +1 until free" loop instead of calling it). This is the
mechanism that lets a player hold two "spearman" cards simultaneously as `deck.spearman` and
`deck.spearman1`.
