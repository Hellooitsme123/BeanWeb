# Quest For Bean — Runtime Flows

Call-flow maps for the systems named in the review brief, plus a full lifecycle trace of one
representative card. All line numbers refer to `games/questforbean/script.js` unless a file is
named explicitly.

---

## 1. Card definitions vs. card instances

**Definition source:** `data.js` `cards` object (`data.js:2298-4034`), one entry per card type,
e.g. `cards.spearman` (`data.js:2299-2337`). Bootstrapped once at load time
(`script.js:568-581`) to also carry `level`/`effects`/`cardmods` — see CODEBASE_MAP.md §3.

**Instantiation:** all instances are created by `drawCard(player, specific, choice, otherargs)`
(`script.js:1934-2242`). There is exactly one construction path for every card that ever enters
play — enemy starting decks, player draws, shop/reward cards, and script-summoned cards (e.g.
`"celestialstriker"` drawing a `"comet"`) all funnel through this one function, distinguished
only by the `otherargs` string-array flags: `"setcard"`, `"specialp"`, `"addToDeck"`,
`"addToBattleDeck"`, `"oppAddToDeck"`, `"ignoreReload"`, `"doubleStats"`, `"query?..."`.

```
data.js cards[name]  ──clone/assign──▶  drawCard()  ──▶  Game[player][table][key]
        ▲                                  │                (table = inventory | deck | battledeck)
        │                          applies: difficulty scaling (p1 only),
        │                          relic/mod bonuses (QuickUse/Tank/Strength/Healing),
   shopcards (clone,               per-card-name special-case hooks (etherealguardian,
   script.js:570)                  memory, sandstorm, hammerhammer+factory/dysonsphere)
```

Because `drawCard` both **creates deck entries** (enemy bootstrap, shop offers) **and**
**deals cards into the active hand** (normal play draw), it mixes two conceptually different
operations (deck construction vs. hand draw) behind one 300-line function with a flag-string
argument list instead of two named functions — see REFACTOR_RISKS.md R-8.

## 2. Deck, hand, inventory, and ordering

- `p1.deck` / `p2.deck` — permanent owned cards (persists across battles for `p1`; rebuilt from
  the enemy template for `p2` each battle).
- `p1.battledeck` / `p2.battledeck` — this-battle-only pool, `structuredClone`d from `deck` in
  `startBattle` (`script.js:2610`), consumed by `reload()`.
- `p1.inventory` / `p2.inventory` — cards currently on the board (the "hand" in play).
- `p1.inventoryorder` / `p2.inventoryorder` — **derived**, recomputed every `update()` call as
  `Object.keys(p1.inventory)` (`script.js:2296-2297`) — not independently maintained state,
  despite being read as if it were sequenced data. Order is therefore just object-key insertion
  order, which in modern JS engines is insertion order for string keys — fragile to rely on but
  currently load-bearing (e.g. `deadstep`'s `user.inventoryorder.move(...)` at `script.js:4194`
  reorders this array and then **rebuilds `user.inventory` from it** at `script.js:4197-4201` to
  keep the two in sync manually).
- `reload()` (`script.js:996-1019`) builds `p1.drawarr` (shuffled draw order) and `p1.queuearr`
  (shuffled re-draw order) from `Object.keys(p1.battledeck)`, purges any card flagged
  `exhaust: true`, and sets `p1.drawarrindex = 0`. `turnover("p1")` (`script.js:2870-2881`)
  refills `drawarr` from `queuearr` one card at a time each player turn.
- DOM slot IDs (`c1..cN`, `o1..oN`) are **not stable identifiers** — see §6 below.

## 3. Combat and damage calculation

There are **two independent damage-application code paths**, not one:

1. **`damageCard(card, attacked, damage, stropp, strmain)`** (`script.js:3623-3789`) — the
   "shared" path. Applies sound, `predicted`/`rottenglob`/divine-shield pre-damage
   interventions, attacker `strength` player-effect multiplier, defender `block`/`defense`
   player-effect mitigation, `beartrap` card-trap interception, subtracts HP, spawns a floating
   damage `indicators()` popup, resolves on-kill effects (`soulkeeper` growth, `spearman` +
   `bloodstainedspear` synergy, `diamondfoil` shatter chance, `guarded` revive), deletes the
   dead card from `inventory` (unless guarded), and calls `update()`.
2. **Direct `zeattacked.hp -=` / `opponent.health -=` mutation**, used throughout `useCard`
   (`script.js:3883-5236`) for the "attack Opp directly" branch (`script.js:4162`) and for
   several per-card abilities that re-implement their own copy of the strength/block mitigation
   math instead of calling `damageCard` (e.g. `script.js:4124-4161` duplicates the exact
   strength-multiplier and block-mitigation logic that also lives inside `damageCard` at
   `script.js:3665-3701`). The `spearman` level-1 "Double Strike" ability
   (`script.js:4228-4231`) is the clearest example: it applies raw `zeattacked.hp -= card.atk`
   with **no** block/defense mitigation, no kill-effect resolution, and no damage indicator,
   immediately before the same card's *normal* attack goes through the full `damageCard` path
   two lines later (`script.js:4348`). See REFACTOR_RISKS.md R-9.

Damage math itself is not table-driven: attacker/defender bonuses are resolved by scanning
`user.mods`/`opponent.effects` string arrays (`arrHas`/`arrFirst` + manual `{...}`-bracket
parsing via `cleanseModifier`, `script.js:2264-2276`) rather than reading structured numbers,
and **per-card special abilities are ~60 inline `if (card.name == "...")` branches** inside
`useCard`, each with bespoke math (see CODEBASE_MAP.md's `useCard` entry). Enemy boss abilities
are the same pattern one level up, keyed on `plr.name` and `turns % N`, inside `turnover`
(`script.js:2924-3061`).

`killCard(card, stropp, strmain)` (`script.js:3612-3614`) is declared with an **empty body** and
is not called anywhere in the file (confirmed by full-text search) — a stub that was likely
meant to be the single kill-resolution entry point `damageCard` was supposed to delegate to.

## 4. Enemies

`enemies[name]` templates (`data.js:1-397`) are bootstrapped once (`script.js:607-638`): each
enemy's `simpledeck` (array of `"cardname?query"` strings) is expanded into a real `deck` via
repeated `drawCard(zeopp, true, tempCard, ["setcard","oppAddToDeck","specialp"])` calls, and
`simplerelics` is expanded into a real `relics` object. `zeopp.maxhealth = zeopp.health` is set
directly on the shared template. At battle start, `Game.p2` is wholesale-replaced with a copy of
the chosen enemy (`startBattle`, `script.js:2602-2618`), so per-run mutation of `Game.p2` cannot
leak back into `data.js`'s `enemies` table — but the one-time bootstrap mutation described above
(`maxhealth`, expanded `deck`, expanded `relics`) is permanent process-lifetime mutation of
`data.js`, same caveat as cards.

Enemy **behavior** is split across three disconnected places with no shared interface:
`oppChoice`/`oppAttack`/`oppDraw` (`script.js:3311-3557`, generic AI mode-machine, keyed on
`aimode` 1-4 plus a `"super-buff"` string mode and `p2.aitype`), boss-specific per-turn scripted
abilities inside `turnover` keyed on `plr.name` (`script.js:2924-3061`, e.g. `"goldslime"`,
`"magicapprentice"`, `"janjo"`, `"djneon"`, `"wisespirits"`, `"lordk"`, `"trafficlord"`), and
ordinary card abilities inside `useCard` that happen to run for enemy-owned cards too (no
distinction between "player card" and "enemy card" at the ability level — `useCard`'s branches
apply identically regardless of `strmain`).

## 5. Relics and consumables

**Relics:** static defs in `data.js` `relics` (`data.js:1894-2265`, each with `attr`,
`attrincrease`, `attrtype` for scaling on stacking). `addRelic(player, relic, changes)`
(`script.js:1764-1812`) is the only mutator — but relic *effects* are not read generically from
`attr`/`attrtype`; instead, roughly a dozen relic names are special-cased by string literal
across `addRelic` itself, `startBattle` (pushes onto `p1.mods`, `script.js:2648-2667`),
`drawCard`, `damageCard`, `useCard`, `discard`, `turnover`, and `nextLoc` — a relic's full
behavior is not discoverable from any single location; it is the union of every `if (relic ==
"...")` / `if (Object.hasOwn(p1.relics,"..."))` check anywhere in the file.

**Items/consumables:** `data.js` `items` (`data.js:4035-4103`). `addItem`/`removeItem`/`hasItem`
(`script.js:1819-1887`) manage `p1.items`. `p1.consumables` is **not separate state** — it is
recomputed every `update()` call as the subset of `p1.items` where `.consumable === true`
(`script.js:2299-2309`), then rendered into the consumable tray and click-bound fresh each call
(`script.js:2556-2568`). `useConsumable`/`removeConsumable` (`script.js:1888-1909`) currently
special-case exactly one consumable (`"crimsonwheatjuice"`) by name inside a generic-looking
function — the generic path (`data.attr -= 1`, delete at 0) works for future consumables, but
any consumable needing an on-use *effect* (like this one) requires editing this shared function.

## 6. Rendering and DOM creation

Two "full re-render" entry points drive almost all visible state:

- **`update()`** (`script.js:2294-2596`) — the battle-screen renderer. Wipes and rebuilds
  `p1table`/`p2table`'s children from scratch every call (`innerHTML = ""` then fresh
  `<div class="card">` elements numbered `c1..cN`/`o1..oN` by **current array position**, not by
  stable card identity — `script.js:2348-2380`), rebuilds the consumable tray the same way
  (`script.js:2555-2568`), then iterates `document.getElementsByClassName("card")` to attach a
  fresh `click` listener and call `displayCard()` on every slot. Also independently re-checks
  `curcard.hp <= 0` and deletes dead cards from `inventory` (`script.js:2419-2428`) — a **second**
  death-cleanup path alongside `damageCard`'s own (see REFACTOR_RISKS.md R-4). Called from
  well over a dozen places (`drawCard`, `damageCard`, `discard`, `useConsumable`, `startBattle`,
  `resetBattleUI`, `oppTurn`, `playerTurn`, ...) — effectively "call this after touching any
  battle state," with no batching, so a single `useCard` invocation that chains multiple
  `damageCard` calls (e.g. `"stopsign"`, `script.js:4330-4342`) triggers a full double-table
  DOM rebuild once per hit.
- **`updateAdventureScreen()`** (`script.js:6142-6757`) — the adventure-screen equivalent;
  removes and recreates `inventorytable` wholesale (`script.js:6161-6164`) and similarly for the
  relic/item tables, rebuilding `statsdiv.innerHTML` from a template string every call.
- **`displayCard(elem, card)`** (`script.js:1244-1591`) — per-card visual builder, called by
  both renderers above plus `magnify()` and the shop/offer code in `handleSpecial`. Selectively
  removes and recreates its own `#<id>-imgwrapper` and `#<id>-cardwrapper` children by ID before
  rebuilding them (safe), but **does not** remove the previous status-effect overlay
  (`extraimg`, `script.js:1364-1373`) or cooldown/timer badge (`script.js:1450-1470`) before
  appending new ones — see REFACTOR_RISKS.md R-10 for why this doesn't currently visibly leak
  (the parent slot element itself is destroyed and recreated by `update()` first).
- **`displayRelic` / `displayItem` / `displayConsumable`** (`script.js:1592-1677`) each reset
  via `elem.innerHTML = "..."` (clears children) before appending a fresh tooltip span, so no
  accumulation there — but each reimplements its own near-identical
  image/tooltip/background-size boilerplate instead of sharing one.

## 7. Tooltips

Card tooltips are built inside `displayCard` (`script.js:1476-1584`): a `<span class="card-tooltip"
id="<slotid>-tooltip">` is either reused (if found by ID) or created, appended to the single
`#global-tooltips` container, and positioned via `mouseenter`/`mousemove` listeners **added to
the slot element** on every `displayCard` call (no removal of prior listeners first). Whether
this leaks depends entirely on whether the slot element (`elem`) is the same DOM node across
calls:

- Inside `update()`, slot elements are destroyed and recreated every call
  (`p1table.innerHTML = ""`, `script.js:2348`), so `elem`'s listeners never actually accumulate.
- Orphaned tooltips are meant to be swept every `update()` call:
  ```js
  // script.js:2381-2386
  document.querySelectorAll(".card-tooltip").forEach((tip) => {
      if (!byId(tip.id.replace("-tooltip"))) { tip.remove(); }
  });
  ```
  **`String.prototype.replace(searchValue)` called with one argument treats the missing
  replacement as the literal string `"undefined"`.** `"c3-tooltip".replace("-tooltip")` therefore
  evaluates to `"c3undefined"`, `byId("c3undefined")` is always `null`, and `!byId(...)` is
  always `true` — **every** tooltip is removed on every `update()` call, not just orphaned ones.
  This makes the `existed`-reuse branch in `displayCard` (`script.js:1479-1489`) effectively dead
  in the battle screen (there is never an existing tooltip to find, because this line just wiped
  it), even though it looks like an intentional optimization. See REFACTOR_RISKS.md R-11.
- Relic tooltips use a **separate**, duplicated implementation of the same "build HTML, resolve
  `.EXEC{...}` template markers via `eval()`" logic in two places: `displayRelic`
  (`script.js:1592-1631`) and inline inside `handleSpecial`'s `"buyrelic"` branch
  (`script.js:~5670-5727`) — see REFACTOR_RISKS.md R-12 for the `eval()` concern itself.

## 8. Event listeners

Static, once-per-load listeners (menu buttons, travel button, modal open/close, keydown logger,
reroll buttons, unlock save/load) are attached in top-level code as the script first executes
(`script.js:700-836`, `6641-6788`, `7400-7811` — see the `addEventListener` inventory below).

Dynamic, per-render listeners are attached fresh every time their container is rebuilt:
- Card click listeners: `update()`, `script.js:2390-2401` (battle cards) and
  `script.js:6274` region (adventure inventory cards).
- Consumable click listeners: `update()`, `script.js:2564-2568`.
- Special-event-option click listeners: `specialEvent.addOption()` in `lib.js:126-137`, called
  from every branch of `handleSpecial` that builds a choice menu (~15 call sites).
- Card hover tooltip listeners: `displayCard`, `script.js:1540-1580` (see §7 for the
  listener-accumulation caveat).

Inline HTML `onclick="..."` attributes exist only in `index.html` for tab-switching
(`openTab`/`openMiniTab`, 9 call sites: lines 154, 239, 242, 245, 469, 472, 475, 478, 674,
548, 551, 554, 557) — these are the only two functions that must remain globally named
exactly `openTab`/`openMiniTab` for the HTML to keep working; any refactor that moves or renames
them must either keep a global alias or update `index.html` in lockstep.

Full `addEventListener` inventory (36 call sites) is in `script.js` at lines: 702, 816, 825,
1242, 1332, 1540, 1559, 1578, 2390, 2564, 6274, 6641, 6648, 6662, 6678, 6683, 6691, 6732, 6745,
6770, 7248, 7253, 7400, 7500, 7523, 7530, 7537, 7625, 7639, 7667, 7750, 7807, 7811 (plus 3
commented-out at 834-836).

## 9. Saving and loading

**There is no save/load system for run state.** No `localStorage`, `sessionStorage`, file I/O,
or serialization of `Game` exists anywhere in `script.js`/`data.js`/`lib.js` (verified by
full-text search for `localStorage|sessionStorage|JSON.stringify|JSON.parse|indexedDB`across all
three files — zero matches). A page refresh loses the run.

The **only** persistence mechanism in the game is a manual, player-driven "unlock code" export:
```
addUnlock(id)      script.js:7784-7796   — appends to in-memory currentUnlocks string, shows a
                                            notification, writes into #unlocks-txt
"save-unlocks" btn script.js:7811-7817   — copies #unlocks-txt to the OS clipboard
"load-unlocks" btn script.js:7807-7810   — reads #unlocks-txt back in, calls loadUnlocks()
loadUnlocks()      script.js:7801-7806   — sets loadedUnlocks/currentUnlocks, calls handleUnlocks()
handleUnlocks(txt) script.js:7819-7831   — iterates unlock ids; BOTH loops' bodies are effectively
                                            empty (only `continue`, or fully commented-out code) —
                                            no unlock currently changes any game data at runtime.
```
`index.html` loads `fs-web`/`buffer` polyfills (`index.html:9-10`) that are never referenced by
name in any of the three game files — most likely unused scaffolding rather than a real, if
broken, file-based save path (grep for `fs.`, `Buffer`, `require(` inside the game files returns
nothing).

## 10. Turn progression and game-state transitions

```
startBattle(enemyName)              script.js:2602
  └─ Game.p2 replaced, p1.battledeck cloned, reload(), 3x drawCard p1 + p2, turn stays whatever it was
       │
  turn == 1 (player)                driven by click → useCard()/selectCard() → update()
       │  player clicks "End Turn"-equivalent (turnbtn, script.js:6641) → oppTurn()
       ▼
  oppTurn()                          script.js:3558-3578
       └─ turnover("p1")  (decay p1 effects/cooldowns, mana gain, boss abilities keyed off plr.name=="p1"? — no,
                            turnover(player) processes the OTHER side's per-turn effects, called with the
                            player who is now inactive) → turn = 2 → update(true) → oppChoice(true)
       ▼
  oppChoice(...)                     script.js:3372-3557  (AI loop, self-chains via setTimeout(oppChoice,...))
       └─ eventually sets oppturndone = true → window.setTimeout(playerTurn, 400)
       ▼
  playerTurn()                       script.js:3270-3286
       └─ turnover("p2") → turn = 1 → update()
       ▼ (loop)
  checkDead()/update()'s p1.health<=0 or p2.health<=0 check → endBattle(1|2)
       ▼
  endBattle(outcome)                 script.js:2692-2752
       └─ outcome 1: nextLoc(), resetBattleUI(), fullSD(gamescreen→menuscreen), sob=2, coin/relic payout
       └─ outcome 2: resetBattleUI(), fullSD(gamescreen→menuscreen), sob=2, playbtn hidden
```

Screen transitions (`menu` ↔ `startingmods` ↔ `adventure` ↔ `game`) are all driven by
`fullSD(element, successor, t1, t2)` (`script.js:1029-1050`, a manual opacity-crossfade + display
toggle) called directly from button handlers and from `endBattle`/`checkDead`/`travel`, rather
than through one central screen-state variable. `sob` (§2 of STATE_MAP.md) is the closest thing
to one: it starts at `1`, is set to `2` at 8 sites (`script.js:1747, 2702, 2736, 6724, 7325,
7339, 7421, 7436`), and is read at exactly 2 sites, both inside the `playbtn` click handler
(`script.js:6696, 6722`) — `sob == 1` means "first Play click, go to mode-select";
`sob == 2` means "subsequent Play click is either a run restart or a continue-into-adventure."
It is never reset back to `1` anywhere, so after the player's very first Play click for the
session, that branch of the handler is permanently dead for the rest of the page's lifetime —
by design, since a page reload is the only way to see the mode-select screen again (consistent
with there being no save/load, §9).

`travel()` (`script.js:7298-7398`) is the adventure-screen's own mini state machine, and
notably branches **on the Travel button's rendered text content** (`travelbtn.innerHTML ==
"Travel"` / `"Begin Fight"` / `"Next"`, checked at `script.js:7318`, `7367`, `7375`) rather than
on any piece of `Game`/adventure state — the button label *is* the state variable. Whatever sets
`travelbtn.innerHTML` (in `updateAdventureScreen`, not shown here in full) is therefore
control-flow-critical, not just cosmetic.

---

## 11. Full lifecycle trace: the `spearman` card

This traces one card end-to-end through every system above, as a concrete worked example.

**1. Definition** — `data.js:2299-2337`. A plain object: `atk: 35, hp: 30, ammo: 1, maxammo: 1,
manause: 1, cool: 1, type: "Attack", subtypes: ["basic"]`, plus 3 `upgrades` levels (Sharper
Spears / Bleeding Spike / Collective Thought) each with a `stats` delta list and a `cost`.

**2. Bootstrap mutation** — at script load, `script.js:572-580` adds `level: 0, effects: {},
cardmods: []` directly onto `data.js.cards.spearman` (and onto its `shopcards` clone). Every
enemy whose `simpledeck` includes `"spearman"` (e.g. `enemies.andreas`, `data.js:14`) has a
`structuredClone(cards.spearman)` expanded into their `deck` via `drawCard(..., ["setcard",
"oppAddToDeck","specialp"])` at `script.js:627`.

**3. Instantiation into play** — a copy reaches `p1.inventory`/`p2.inventory` through
`drawCard()` (`script.js:1934-2242`), gaining a `source`/`invsource` key (deduped to
`"spearman1"`, `"spearman2"`, ... if more than one is already present, `script.js:2049-2065`),
having difficulty-mode scaling applied if it's a player draw (`script.js:2088-2148`), and
QuickUse/Tank/Strength mod bonuses applied if the owning player has them
(`script.js:2190-2222`). `update()` is called at the end of `drawCard` (`script.js:2240`).

**4. Rendering** — `update()`'s card loop (`script.js:2334-2429`) creates a fresh `<div
class="card" id="c3">`-style slot for it (position-based ID, not identity-based — see §6), then
`displayCard(slot, spearmanInstance)` (`script.js:1244-1591`) sets size, background image
(`img/cards/spearman.png`), any effect foils, the ATK/HP corner text, cooldown badge if
`coolleft > 0`, and builds/attaches its hover tooltip (subject to the always-wiped-every-render
behavior in §7).

**5. Interaction** — clicking the slot in "use" mode (`cardmode == 1`) calls `useCard(element)`
(`update()`'s click handler, `script.js:2390-2396`), which resolves `card = user.inventory[...]`,
checks `stunned`/`frozen`/cooldown/mana, applies a temporary red border
(`script.js:3995-3996`), and — because `card.type == "Attack"` — enters the attack branch
(`script.js:4026` onward).

**6. Combat use, level-gated abilities** — `script.js:4227-4241`:
```js
if (card.name == "spearman") {
    if (card.level >= 1 && randNum(1,3) == 1) {           // ~33%, "Double Strike"
        showEventText("Double Strike!","critical");
        zeattacked.hp -= card.atk;                          // ⚠ bypasses damageCard entirely
    }
    if (card.level >= 2) {
        addEffect(zeattacked,"bleeding",{s:5,t:2});
    }
    if (card.level >= 3) {
        let count = countCards(user.inventory,"wrath",false);
        if (count > 0) addEffect(card,"strength",{s:count*10,t:1},true,{s:count*10});
    }
}
if (user == p1 && Object.hasOwn(p1.relics,"mammothtusk") && card.name == "spearman") {
    // 3+ spearmen on board → +65%(scaling) dmg via mammothtusk; else -25%(scaling), applied
    // directly to zeattacked.hp, again bypassing damageCard
}
```
Immediately after (`script.js:4348`), the card's *base* attack goes through the shared path:
`damageCard(card, zeattacked, card.atk+extraatk, stropp, strmain)` — meaning a single Double
Strike swing against a spearman can partially bypass block/defense mitigation (the bonus hit)
while the base hit respects it, producing a damage total that isn't simply "2x mitigated
damage." See REFACTOR_RISKS.md R-9 for why this is worth fixing.

**7. Death and cleanup, if this spearman is the *target*** — inside `damageCard`
(`script.js:3623-3789`): sound plays, HP is decremented, a floating `-N` `indicators()` popup is
spawned. `attacked.name == "spearman"` triggers a special-case at `script.js:3749-3764`: if the
opponent's board also has a `bloodstainedspear`, every remaining spearman on that board gains
`bloodstainedspear.stat` HP/ATK, and at `bloodstainedspear.level >= 1` a `"wrath"` card is drawn
as a death-rite. If not `guarded`, `delete opponent.inventory[attacked.invsource]` removes it.
`update()` is called, which **also** independently re-checks `hp <= 0` for every slot and
deletes on that basis too (`script.js:2419-2428`) — redundant with the deletion `damageCard` just
performed, but harmless today because the card is already gone from `inventory` by the time
`update()`'s loop runs.

**8. Per-turn maintenance while alive** — `turnover()`'s effect iterator
(`script.js:3069-3225`) decrements `coolleft`, regenerates `ammo` toward `maxammo` (Attack-type
cards, `script.js:3175-3179`), and processes any `bleeding`/`strength`/etc. effects a spearman
happens to be carrying, exactly like every other card — spearman has no bespoke per-turn logic
of its own here (unlike `charger`, `bank`, `hotpotato`, which do).

**9. Discard, if the player chooses to discard it instead** — `discard("p1", index)`
(`script.js:5265-5334`): checks `discardable`, applies `goldenshovel`/`gregsbox`/
`engineerswrench` relic side effects (none of which special-case spearman), `delete
user.inventory[...]`, `user.mana += 1`, `user.discards -= 1`, `update()`.

**10. Persistence** — none. If the page reloads mid-run, this spearman instance (and every other
piece of run state) is gone; only its *definition* in `data.js` survives to be redrawn in a
future run.
