# Run Variety Framework Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Data-driven gaps, choices, shuffles, flags and lore variants for Quest for Bean stages, without changing any existing event.

**Architecture:** Stage `set` entries gain object forms resolved in `buildLocationSequence`; pools live in data.js `eventPools`; run memory is `Run.flags`; `visitLocation` applies `variants` and `sets`; a crossroads stop is a string token in `locationsarr` so saves keep working.

**Tech Stack:** Plain browser JS (games/questforbean/script.js, data.js). Tests: headless Chrome over CDP, same harness as the earlier `healorbtest.mjs` (scratchpad), run with `node <test>.mjs file://.../index.html`.

**Spec:** `docs/superpowers/specs/2026-12-08-run-variety-framework-design.md`

## Global Constraints
- No existing stage, location or event data changes. New data only: `eventPools` (empty), `locationTypes`, location `crossroads`.
- Old keyword slots (`mysteryloc`, `gregevent`...) behave exactly as before.
- Old saves without `flags`/`usedEvents` load (newRun defaults fill them); `SAVE_VERSION` is not bumped.
- Tuning values live in data.js, not loose constants (project rule).
- No commits unless the user asks (the working tree has the user's uncommitted work in the same files).

## Review Focus
- A pool where every entry is used or fails its `when`: the slot yields nothing, no crash, no `undefined` stop.
- Saving and continuing while standing on a crossroads: the same options come back.
- A choice option that is a chain (`"xappear,xvictory"`): both stops are inserted, in order.
- `count: [min,max]` larger than the pool: takes what is available, no repeats.
- Skipping a stop right before a crossroads (`applySkipOutcome` reads the previous stop): no crash.

---

### Task 1: Run memory and conditions

**Files:** Modify `games/questforbean/script.js` (`newRun`, new helpers after `visitLocation`). Test: scratchpad `varietytest.mjs`.

**Interfaces — Produces:**
- `Run.flags: {[name]: true}`, `Run.usedEvents: string[]`
- `setFlag(name | name[])`, `clearFlag(name | name[])`, `hasFlag(name) -> bool`
- `meetsCondition(when) -> bool` — keys (all must hold, missing `when` = true): `flag`, `notFlag` (string or list), `character` (`startmod`), `relic`, `card` (deck has a card with that `name`), `minCoins`, `maxCoins`, `stage` (`"part.stage"`), `chance` (0–1).

- [ ] Test: `meetsCondition({flag:"a"})` false, then `setFlag("a")` → true; `{notFlag:["a"]}` false; `{character: startmod}` true; `{minCoins: p1.coins+1}` false; `{stage: curlocationpart+"."+curlocationstage}` true; `newRun().flags` is `{}`.
- [ ] Run: fails (`meetsCondition is not defined`).
- [ ] Implement.
- [ ] Run: passes.

### Task 2: Pools, gaps and shuffles

**Files:** Modify `data.js` (add `var eventPools = {}` after `balanceRules`), `script.js` `buildLocationSequence`.

**Interfaces — Consumes:** `meetsCondition`, `Run.usedEvents`. **Produces:**
- `rollPool(pool, n) -> string[]` — `pool` is a name in `eventPools` or an inline array; entries `"loc"` or `{loc, weight = 1, when, repeat}`; weighted pick without replacement; skips entries in `Run.usedEvents` (unless `repeat`) or failing `when`; pushes picks to `Run.usedEvents`; `"none"` picks count but yield nothing.
- `buildLocationSequence` handles `{gap, count}` (`count` number or `[min,max]`, default 1), `{shuffle, keep}` (default all), and `{choose, options, via}` (Task 4). Every picked value goes through the existing chain/keyword expansion (`"a,b"` → both).

- [ ] Test: with a test stage injected into `locationplacing[1].stages.testVariety` and `eventPools.t = ["x1","x2",{loc:"x3",when:{flag:"nope"}}]` (use real location names): `{gap:"t",count:2}` gives 2 distinct of x1/x2; a second build gives none (used); `{gap:["a,b"]}` yields `a`,`b` in order; `{shuffle:[p,q,r],keep:2}` gives 2 of them; `count:[5,5]` on a 2-entry pool gives 2; an existing stage (`adventureStart`) still builds with no objects/undefined in it.
- [ ] Run: fails.
- [ ] Implement.
- [ ] Run: passes.

### Task 3: Variants and `sets` on arrival

**Files:** Modify `script.js` `visitLocation`.

**Interfaces — Produces:** `visitLocation(name)` → clone; if `variants`, the first `{when, ...fields}` with `meetsCondition(when)` is merged over the clone (without `when`); `variants` removed from the clone; then `setFlag(clone.sets ?? [])` and `setFlag("visited:"+clone.name)`.

- [ ] Test: temporarily give a test location `variants:[{when:{flag:"v"},loretext:"VAR"}]`, `sets:["s"]` (on a clone in `locations`, restored after): without `v` the default loretext; with `v` → `"VAR"`; afterwards `hasFlag("s")` and `hasFlag("visited:<name>")`; `locations[name]` itself unchanged.
- [ ] Run: fails. Implement. Run: passes.

### Task 4: Crossroads choice and saves

**Files:** Modify `data.js` (`var locationTypes`, location `crossroads`), `script.js` (`buildLocationSequence`, `visitLocation`, `setLoc("addloc")`, `handleSpecialCard`, `serializeRun`, `validSave`, save label, `applySkipOutcome`, travel label).

**Interfaces — Produces:**
- Token `"choose:<via>:<opt>|<opt>"`, built from `{choose: pool, options = 2, via = "crossroads"}` via `rollPool`. Fewer than 2 options rolled: 1 → that stop inserted directly; 0 → nothing.
- `locationData(name) -> object|undefined` (token → the `via` template) and `locationExists(name) -> bool`; used in `validSave`, the save label, `applySkipOutcome`, and the "Travel To Next Location" label (a token shows the template's `formal`).
- `locationType(loc) -> "fight"|"shop"|"event"|"story"`: `loc.loctype`, else `proceedspecial` starts with `fight|` → fight, else `special` has any of `buycard,buyrelic,shops,choosecard,chooserelic` → shop, else any `special` → event, else story. Option chains use their first stop.
- `visitLocation(token)`: clone of `via`, `token` field set, `forceaction: true`, `special.addloc = {title, choices: {1..n: {specialheader: "<icon> <formal>", specialdesc: desc, addloc: [opt]}}}`; `title` from the template's `choosetitle` (default "Which way?").
- `setLoc("addloc")` splits a picked `"a,b"` and inserts all.
- `handleSpecialCard`: `data.setflag` → `setFlag`, `data.clearflag` → `clearFlag` (any data-driven choice).
- `serializeRun` stores `curlocation.token ?? curlocation.name`.
- data.js: `locationTypes = {fight:{icon:"⚔",label:"Fight"}, shop:{icon:"🛒",label:"Shop"}, event:{icon:"❓",label:"Event"}, story:{icon:"📜",label:"Story"}}`; `crossroads` = {name, formal "Crossroads", desc, loretext "The path splits here.", proceedtext, locimg "roadtocoda.png"}.

- [ ] Test: `{choose:["andreasappear,andreasvictory","cloakedhuman"]}` → one token in the sequence; `visitLocation(token)` has 2 addloc choices with ⚔ and ❓/📜 icons and `forceaction`; picking choice 1 through `handleSpecialCard("addloc",1,…)` inserts both andreas stops after the current index; `serializeRun().state.curlocation` is the token and `validSave` accepts it; `restoreRun` rebuilds the same choices; `setflag` on a choice sets the flag; `applySkipOutcome` with a token as previous stop doesn't throw.
- [ ] Run: fails. Implement. Run: passes. Re-run `healorbtest.mjs` and `healicontest.mjs` (no regressions, no page errors).

### Task 5: Docs

**Files:** `games/questforbean/docs/HANDOFF.md` (maintenance bullet: stage objects, `eventPools`, `Run.flags`, `variants`, `sets`, `setflag`, `meetsCondition` keys, crossroads token), `docs/changelog.md` (short entry).

- [ ] Write both; `node docs/gen-cards-md.js` still runs.
