# Quest for Bean balance simulator

Runs battles with no browser, using the real game code (`data.js`, `lib.js`, `script.js`). Run it from `games/questforbean`:

```
node sim/run.js help
node sim/run.js all            # every experiment with its defaults (~40,000 battles, about 12 minutes on 8 cores)
```

**Trust the comparisons, not the exact numbers.** The player is a bot, not a human. "Card A scores 0.08 more than card B" means something. "Card A wins 61%" doesn't.

## How it works

- `headless.js` loads the three game files into a Node `vm` with a stub DOM, a seeded `Math.random` and virtual timers (the game's `setTimeout` pacing runs instantly). Rendering functions are swapped for no-ops after load. No game file is changed.
- `battle.js` builds a fresh player (deck, relics, character stats, difficulty) and plays one battle: the bot plays your turns, the game's own enemy AI (`oppTurn` → `planEnemyTurn`) plays the enemy's. A battle ends on a win, a loss, an error, or a stall at 60 of your turns.
- `bot.js` is the player. Each step it tries every move on a copy of the battle, scores the result (enemy health and board removed, your health and board kept, mana spent; weights in `WEIGHTS`), and makes the best move. With no move worth making it draws. When it can't draw either, it tries each remaining card followed by the enemy's next turn, so cards that pay off later (block, traps, poison, set-ups) get played when they help. It doesn't swap, discard, or use ultimates or consumables.
- `pool.js` / `worker.js` spread battles over worker threads (cores − 1 by default).
- `acts.js` reads which enemies belong to which act from `locationplacing` → locations → `fight|enemy`.
- `decks.js` holds the hand-built decks: the Experiment 1 baseline, its enemy set, and one deck per archetype. **Edit these**; they're a first guess.

Same seed, same battles: rerun with `--seed N` to reproduce, or change it to check a result isn't luck.

## The score: perf

Every battle gets one number from 0 to 1: a loss scores 0–0.5 by how much of the enemy's health it removed, a win scores 0.5–1 by how much of your health was left. It keeps a signal when a deck loses every fight (act 2 with a starter deck) or wins every one. Tables also show win rate, turns to win and health lost.

## The experiments

| command | question | default size |
|---|---|---|
| `single` | Experiment 1. Which cards are outliers? Each card replaces slot 1 of the baseline deck; ranked by the change in perf. The top and bottom 10 are the balance targets. Every card plays the same seeds and enemies as the baseline (paired), and `2·SE` says how big a change has to be to count. | 72 cards × 300 battles |
| `archetypes` | Experiment 2. Is one archetype far ahead or unplayable? Each archetype deck against every enemy of each act. | 12 decks × 30 enemies × 30 |
| `random` | Experiment 3. Hidden combos. Random decks; for each card, perf of decks with it − without it; for each pair, perf together − what each card alone predicts (lift). | 4,000 decks |
| `exploits` | Experiment 4. Big random decks against every enemy, reporting only extreme battles. | 2,000 decks |
| `enemies` | Difficulty curve: health lost per fight, enemy by enemy, act by act. *spike* = over 1.5× the act's median, *easy* = under half. | 11 decks × 30 enemies × 15 |
| `battle` | One battle, to look at a result: `--deck a,b,c --enemy x --seed N --log` prints every card use. | |

Every command also runs Experiment 4's checks on its own battles: a turn dealing over 500 damage, a fight of 50+ turns, one card used 20+ times in a turn, a runaway loop (over 400 card uses in a turn, stopped and flagged), and battles where the game threw an error. Each flagged battle comes with the `battle` command that replays it.

Results print as tables and are saved to `sim/out/<command>.json` / `.csv` (+ `<command>-flags.json`). `sim/out/` isn't committed.

## Limits

- Fresh run state: 300 health, no relics, no upgrades unless you write them (`"spearman?level=1"`, `--relics a,b`). Act 2 fights are harder here than in a real run; compare decks within an act, not across acts.
- Cards the bot rarely or never plays score as if they were blank: Armageddon and Praise (value more than a turn away, or a condition it doesn't set up), Transportation Bus, War Drum (passive), the Cheese Dino actions outside a Dino deck, and Bean Truck / Recycler / Conveyor Belt (need a Bean Can on the board). Their ranks say more about the bot than about the cards. `battle --log` shows what it plays.
- Card scores depend on the baseline deck and the bot. A card that needs set-up (a combo piece, a target choice, a swap) will look weaker than it is. Check surprising results with `battle --log`.
- Experiment 1 at 300 battles per card has a 2·SE of about ±0.03–0.05; use `--runs 1000` for a final pass (~20 minutes).
