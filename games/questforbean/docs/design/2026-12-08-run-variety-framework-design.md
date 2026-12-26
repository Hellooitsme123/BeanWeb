# Quest for Bean: run variety framework

## Why
Runs feel the same: each stage is a mostly fixed list of stops, with a few small random slots. The story must stay the
same every run (each story stop builds on the last), but the events around it can differ, and later stops can react
to what the player did earlier.

## Goals
- Stage data can mark random gaps, player-chosen stops, and shuffled self-contained stops, with no code per gap.
- Event pools are named, weighted, shareable between stages, conditional, and don't repeat within a run.
- The run remembers what happened (flags); later stops can swap their text/fields on those flags.
- Choices can set flags.

## Non-goals
- No existing stage, location or event changes in this step (the user adds content later).
- No new map screen (approach B) and no whole-stage variants (approach C); both can be built on this later.

## Anti-goals
- Breaking story chains or the order of story stops.
- Breaking old saves or existing keyword slots (`mysteryloc`, `mysteryfight`, `gregevent`...).

## Approaches (user picked A)
- **A. Fixed story chains, random gaps between them** (picked): data-driven gaps/choices/shuffles + flags + variants.
  Mostly data work, reuses the existing choice box. Lays the groundwork for B and C.
- B. A path map for each stage: most variety, but a new screen and a full rebalance.
- C. Two versions of whole stages, chosen by flags: big story payoff, double the writing, no variety inside a stage.

## Design (as proposed to and approved by the user)
1. Stage `set` entries: `"loc"` (fixed), `"a,b,c"` (chain, already works), old keywords (unchanged), and objects:
   - `{gap: pool, count: n | [min,max]}`: n stops rolled from the pool.
   - `{choose: pool, options: n}`: n stops rolled from the pool; the player picks one at a crossroads stop.
   - `{shuffle: [locs], keep: n}`: n of the listed self-contained stops, in random order.
   `pool` is a name in data.js `eventPools` or an inline array.
2. `eventPools` in data.js: entries `"loc"` or `{loc, weight = 1, when, repeat}`. `loc` may be a chain `"a,b"` or
   `"none"`. An entry is used at most once per run unless `repeat: true`.
3. Run memory: `Run.flags` (saved, reset per run). A stop's `sets: [...]` sets flags on arrival, and every visit sets
   `visited:<name>`. A data-driven choice option's `setflag` / `clearflag` sets/clears flags.
4. Location `variants: [{when, ...fields}]`: the first matching variant's fields replace the location's for that visit.
5. One condition checker `meetsCondition(when)`, used by pools, variants and choice options.

## Calls made by Claude (check these)
- Choice slots show each stop's name, description and a type icon (fight / shop / event / story). Type is worked out
  from the location (`proceedspecial: "fight|..."`, shop specials, other specials) or set with `loctype`. Icons in
  data.js `locationTypes`.
- Conditions: `flag` / `notFlag` (string or list), `character`, `relic`, `card` (in deck), `minCoins` / `maxCoins`,
  `stage` ("part.stage"), `chance` (0–1). All listed keys must hold.
- Pools and choice options are rolled when a stage is built, so their conditions see flags from earlier stages;
  `variants` are checked on arrival, so they see everything up to that stop.
- A crossroads is a generic location `crossroads` (data.js). In the stop list it is the token
  `choose:<via>:<opt>|<opt>`, so it survives saves; `via` is the template location (default `crossroads`).
  Travel is hidden until the player picks (`forceaction`).
- A pool that runs dry (all used or no conditions met) yields nothing for that slot.

## Left to the builder
Code placement (buildLocationSequence, visitLocation, handleSpecialCard, save helpers), tests, docs (HANDOFF notes).
