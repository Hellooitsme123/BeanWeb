# Writing story for Quest for Bean

Everything here goes in `data.js` (`locations`). After writing, run `node docs/gen-story-md.js`: it rebuilds `docs/STORY.md` (all story text in route order) and lints flags, conditions and scenes.

**Lore:** read `docs/LORE.md` first (characters, places, factions, open questions, and which points are settled), and update it when the lore changes.

**Style:** keep the existing narration, mostly past tense ("you saw…", "you walked…"), like Marco Labs. `home` is a recollection.

## Story text

```js
loretext: "First page. || Second page. || Rock Dude: A line of dialogue.",
```

- `||` starts a new page (the player presses Next; each page types itself out).
- `Name:` at the start of a page is a speaker. Give a speaker a colour (and a portrait) in `speakers` (data.js). `You:` uses the current character. Up to 3 capitalised words: write `Suited Man:`, not `Man in a Suit:`.
- Markup as before: `.bold{}`, `.italic{}`, `.text-red{}` …

## Conditional text: `.IF{condition|text}`

Works in `loretext`, `alttext`, `desc`, `altdesc`, `proceedtext`, `actiontext`, and in choice `h2` / `p` / `needs` / `result`.

```
.IF{character:greg|Uncleman: Greg?! Off my lawn!}
.IF{flag:ate_maroon_bean&!character:janjo|You look a little.. maroon.}
.IF{relic:rockcharm|The receptionist stared at your stony arms.}
.IF{flag:beat_janjo||| A new page that only shows if you beat Janjo.}
```

- Condition keys are the same as `when` (below), written `key:value`. `!` negates, `&` joins.
- Text after the first `|` can contain `||` pages. A page left empty is dropped.
- To start a new page right after the condition, write three bars: `.IF{flag:x||| New page.}`. Two bars (`.IF{flag:x|| ...}`) would leave a stray `|`; the lint catches it.

## Conditions (`when`, `requires`, `.IF`)

`flag`, `notFlag`, `character`, `notCharacter`, `relic`, `notRelic`, `card` (in deck), `item`, `minCoins`, `maxCoins`, `minHealth`, `maxHealth`, `minDeck`, `maxDeck`, `cardStat: ["atk", 40]`, `stage`, `chance`, `unlock`, `loanSharkDebt`.

Built-in flag: `visited:<location>` (set on arrival, even if skipped).

## Run memory (flags)

- A choice sets one with `setflag: "name"` (or a list), and clears one with `clearflag`.
- A location sets one on arrival with `sets: "name"`, or only if you really got there (not skipped) with `arrivalflag: "name"`. Use `arrivalflag` on victory stops: a declined fight still visits them.
- The lint warns about flags set but never read, and errors on flags read but never set.

## Location variants

A whole different version of a stop for some runs (first match wins):

```js
variants: [{when: {character: "janjo"}, loretext: "...", alttext: "..."}],
```

## Choices (`special: {"custom": {choices: {...}}}`)

```js
1: {h2: "Walk the Broken Plank", p: "Something glints at the end.",
    result: "What happened, shown as story text after the pick. || Can have pages.",
    when: {minCoins: 50},       // hidden unless met
    needs: "Shown under the button (say what `when` / odds depend on)",
    once: true,                 // gone once picked (look-around options)
    chance: 0.5, chanceBonus: [{when: {maxDeck: 4}, add: 0.25}],   // odds shown on the button
    fail: {heal: -25, result: "What happens on a failed roll."},
    coins: 40, heal: -10, maxheal: 10, gaincard: "spearman", gainrelic: "x", gainitem: ["blessing", 1],
    setflag: "x", journal: {title: "A Discovery", text: "Written in the journal."},
    framing: "trafficBribed",   // changes this stop's fight (balanceRules.fightFraming)
}
```

`title` on the custom special adds a heading ("Look around"). `choicecap: 1, choicesmade: 0` allows one pick.

The buttons redraw after every pick, so a choice that sets a flag can hide or show others, and odds update.

More effects (choices, scene replies, showcard reactions, and a `fail`):

```js
coins: [60, 120],              // a random amount
healfull: true,                // heal to full (doesn't count as overheal)
randomcard: true,              // a random card (or a loot table name: "standard", "chaos"...)
randomrelic: true,             // a random relic you don't own (or a relic table name)
randomitem: 2,                 // random items from itemDropPool
losecard: "shield",            // a card of that name leaves the deck
skipnext: true,                // the next stop is passed over (a fight's victory stop too)
gotoloc: "owllibrarian",       // this stop comes next (a fight, a hidden place); the player still presses Travel
pickcard: {action: "upgrade",  // the player clicks a backpack card: "remove", "upgrade" or "transform"
    prompt: "Click a card to feed into the machine.",
    chance: 0.5, fail: "transform",                 // optional: what happens on a failed roll instead
    result: "Your {card} came back stronger.", failResult: "Your {card} came back as a {newcard}."},
framing: {name: "labNoisy", at: "labcheckpoint"},  // changes the first fight at a later stop
```

Scene numbers (the Fish Market haggle): `scene.vars: {price: 180, rounds: 0}` (with optional `varsMin` / `varsMax`). A reply's `vars: {price: -40, rounds: 1}` adds to them (a `fail` can have its own). Show one with `.VAR{price}` in any text, pay one with `cost: "price"`, and check one with `when: {maxVar: ["rounds", 2]}` / `minVar`. `relicattr` sets a gained relic's attr (a number, or a var name).

`pickcard` also takes `action: "coat"` (Feebolum Coating: `balanceRules.feebolumCoat`).

Odds that change: `chanceStep: 0.1` adds 10% for every earlier try at this visit. `untilSuccess: true` keeps the choice until its roll works, then it goes (the Wishing Well, the cup game).

## Conversations (`scene`)

```js
scene: {
    start: "start",
    nodes: {
        start: {text: "Rock Dude: You want to be like us?", next: "ask"},
        ask: {choices: [
            {say: "Does it hurt?", goto: "hurt", setflag: "asked_hurt", when: {notFlag: "asked_hurt"}},
            {say: "Will I still taste beans?", goto: "beans", when: {character: "janjo"}},
            {say: "I've heard enough.", line: "You: I'm just looking.", goto: "end"},
        ]},
        hurt: {text: "Rock Dude: Not at first.", next: "ask"},   // back to the questions
        beans: {text: "Rock Dude: ... || Rock Dude: No.", next: "ask"},
        end: {text: "Rock Dude: Once you transform, you can never go back."},  // no choices: scene over
    },
},
```

- The scene replaces `loretext`. While replies are showing, Travel and the stop's own choices wait.
- A reply shows as `You: <say>` (or its `line`), then its `result`, then the `goto` node. No `goto` ends the scene.
- Replies take the same fields as choices (`when`, `needs`, `cost`, `chance` / `fail` (with its own `goto`), effects, `setflag`, `journal`, `framing`).

## Show a card (`special: {"showcard": {...}}`)

```js
showcard: {prompt: "Click a card to show it to the Collector.", give: false, reactions: [
    {card: "spearman", result: "Collector: A {card}. I have forty-two."},
    {match: {minRarity: 5}, coins: 60, result: "Collector: A {card}!"},
    {result: "Collector: A {card}? Hm."},   // anything else
]},
```

`match` keys: `minAtk`, `minHp`, `minRarity`, `maxRarity`, `minLevel`. `{card}` becomes the card's name. Once per visit. `give: true` takes the card.

A reaction can roll and change the shown card: `{chance: 0.6, cardaction: "upgrade", result: "...", fail: {cardaction: "transform", result: "It was a {newcard}."}}` (the Card Magician).

## Events

An event is an ordinary location. To have it show up in some runs, add it to a pool in `eventPools` (data.js) and give the stage a gap: `{gap: "codaEvents"}` (or `{gap: "codaEvents", count: [1,2]}`). Each event shows up at most once per run.

- **Pool entries:** `"loc"` or `{loc, weight, when}`. A pool's `when` is checked when the stage starts, so it can only read what happened in earlier stages.
- **Same stage:** for something that happened earlier in the same stage, put `requires: {flag: ...}` on the location instead. It's checked on arrival, and the stop is passed over when it isn't met (the Bridge at 7pm).

## Journal

`journal: {title, text}` on a location (written on arrival) or on a choice, reply or reaction. The same title is only written once. The player reads it from 📖 in the backpack, next to the Story So Far.

## Fight framing

A choice's `framing: "name"` changes the fight at the same stop using `balanceRules.fightFraming[name]` (for now `enemyHealth`: a multiplier). Add new entries there.
