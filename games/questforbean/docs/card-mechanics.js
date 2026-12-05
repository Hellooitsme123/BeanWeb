// Hand-written card mechanics, read from script.js (useCard, damageCard, turnover, drawCard, discard, update).
// gen-cards-md.js merges these into CARDS.md. Keep each line short and specific; mark bugs with "BUG:".
// "stat" means the card's own stat field (shown in CARDS.md with its upgrades).

const RULES = `## How cards work (engine rules)

**Turn flow.** Drawing a card costs 3 mana and takes the next card in your shuffled draw order (when the order runs out the deck reshuffles: "Reloading..."). Each turn you gain \`managain\` (default 5); unspent mana carries over. Cards sit on a 5x2 grid filled left→right, top→bottom. Using a card costs its \`manause\`.

**Ammo and cooldown.** Each use spends 1 ammo. At 0 ammo the card goes on cooldown for \`cool\` turns and ammo refills to \`maxammo\`. A card on cooldown, **stunned**, or **frozen** can't be used. Every Attack card also regains 1 ammo per turn (up to max).

**Default Attack.** Hits the first targetable **non-action** enemy card (an **exposed** card first; **camouflaged** cards and **Action cards** are skipped — action cards can only be hit deliberately: your selected target, or an enemy assassin/sniper, which go for action cards with timers or high impact first). Splash, pierce and bash also skip action cards for \`atk\` + bonuses, through \`damageCard\`. If the enemy grid is empty it hits the enemy player (block/defense/strength apply). You can select a target instead. Bonuses: Red Star Medallion (+scale × missing hp / 10), **bubbly** on the attacker (+s% atk and the attacker gains hp). If the attacker is **confused** the target is healed for 2×atk instead. Hitting a **phased** card does nothing. Hitting a **vine** hurts the attacker.

**damageCard** (every proper hit): plays the card's sound, applies **predicted**, Divine Shield redirect, then *mitigation* (attacker's player **strength** ×(100+m)%, defender's player **block** absorbs, defender's **defense** blocks the first hit fully then reduces by m%), then adjacent **beartrap** halves it and counters. Kill effects run once, on the killing hit. Dead cards go through \`killCard\` (guarded revive to 30 hp; Diamond Foil 1/4 chance to lose the card from your deck).

**Overflow.** Cards with \`overflow\` (Charger, Juggernaut; enemy copies too): when the **main hit** kills, the damage left over (after block/defense) carries to the next targetable non-action card behind the victim, as a normal hit (block/defense apply again, kills count, no on-hit effects). Carries **once**; never reaches the player; nothing carries if the victim is revived (guarded). Ability hits (bash, splash, discharge) don't overflow. Tooltip shows OVERFLOW.\n\n**Unique**: one copy per deck; loot, shops (never twice in one shop), rewards and buying skip it once you own it (you aren't charged).\n\n**Taunt and reach** (either side): **Taunt** — default attacks (and \"first enemy card\" effects) go to it first, before exposed cards; sniper/assassin targeting and positional abilities ignore it. **Reach** — the card can be aimed (select an enemy card) but only at valid targets: *pierce* can't target the last card (unless it's the only one), *backhalf* only the back half of the line (non-action cards count); an invalid aim or nothing in reach = refused, nothing spent. Hovering one of your reach cards outlines its valid targets.\n\n**Shift keywords** (card stats, either side): **Advance N** — +N atk per slot the card is moved forward by something other than you (a card in front dies or leaves, or an effect pulls/moves it), max 3 stacks, spent on its next attack; **swapping never counts**. **Rearguard N** — +N% atk per non-action card in front of it (max 4). Both apply to every hit of that attack (splash too) and show in enemy intents.\n\n**Defensive keywords** (card stats, either side; they act on every hit from a card — main, splash, bash, pierce, overflow — and direct hp damage ignores them): **Shield N** — the first N hits each round are blocked completely (checked before your player block; refills when its side's turn starts; a parry doesn't trigger on a shielded hit). **Armor N** — each hit loses N after block/defense/brittle, down to 0 (on-hit effects still land). **Thorns N** — the attacking card takes N direct damage, even when the hit was blocked. Enemy AI: sends its weakest attacker into a shield first, skips plain damage-only attackers whose hit would be wasted (shield or armor ≥ atk), won't attack into thorns that would kill its card without killing the target, and assassin/sniper targeters pick a card their hit gets through.\n\n**Direct hp damage.** Some abilities subtract hp directly instead of using damageCard (noted per card). Those skip block/defense/strength, sounds, and on-kill effects.

**Default Healing.** You choose the target: click the heal card (it glows green), then click one of your cards or your player bar (click the heal card again, an enemy card, or press Esc to cancel). Enemy heal cards (and old select-mode use) heal the selected card; else the first Attack card; else the lowest-hp card; else the player (capped at max health). Card heals cap at the card's max hp; overflow becomes block for you (lasts until your next turn ends). Poisoned cards can't be healed (the heal is wasted). Pink Lily item: +10% / +50% heal.

**Stat changes during a battle** are modifiers on the grid card (the deck card is untouched): they last the battle, or until the status effect that caused them ends.

**Discarding** a card removes it from the grid (1 discard per turn by default) and gives +1 mana.

### Status effects (s = scale, t = turns)
| Effect | What the code does each turn / when it matters |
|---|---|
| burning | −8×s hp per turn (Infernal Foil cards gain 14×s instead). Flame Bean relic reflects it. |
| bleeding | −s% of current hp and −s/2 per turn; s drops by 2 each turn. |
| poison | −s hp per turn; s drops by 2 each turn. Blocks healing. Rotten Glob is healed by poison instead. |
| shock | −15×s hp per turn. |
| frozen | Can't be used. −15×s hp per turn and −5×s atk per turn while frozen. |
| fear | +s cooldown and −10 atk per turn while afraid. |
| stunned | Can't be used. Afterwards immune to stun for 1 turn. |
| strength (card) | +s atk per turn while it lasts (wears off with the effect). |
| regeneration | Heals s per turn (capped at max hp). |
| bubbly | Attacker: +s% atk and gains hp. Defender: heals back s% of each hit. |
| camouflaged | Can't be targeted by default attacks (damage goes to the next card). |
| phased | Ignores the damage of a hit. |
| confused | Its attacks heal the target instead. Afterwards immune for 1 turn. |
| predicted | When it's used, it takes s × its damage itself and the target regains the hit. |
| harness | When this card is used, its owner's opponent gains s mana. |
| guarded | On death, revives once at 30 hp. |
| death | When it expires, the card is destroyed. |
| marked | When it expires, the card and its neighbours are destroyed and its owner loses 100 hp. |
| brittle | Takes +25% damage per scale from hits (2 turns). |
| weakness | Deals 25% less damage (atk ×0.75) while it lasts. Given by Ash. |

Every effect except bleeding and poison also loses 1 scale per turn (if above 1); effects end when their turns run out or scale hits 0. Stacking applications add to the existing scale/turns. Frozen also gives 1 turn of immunity afterwards.\n\n**Max health** gained during a battle (Robot, Drawback) is undone when the battle ends.
`;

const M = {
  // ---------------- Attack ----------------
  spearman: [
    `Default attack.`,
    `L1: **every 3rd attack** is a Double Strike — a second full-atk hit through damageCard.`,
    `L2: applies bleeding (s10, 2 turns) to the target.`,
    `L3: gains strength (+10 atk per wrath card on your grid, 1 turn) when used.`,
    `With **Mammoth Tusk**: 3+ spearmen on the grid → an extra hit of 65% atk; fewer than 3 → the hit deals 25% less.`,
    `When a spearman dies and its owner has a **Bloodstained Spear**, every spearman gains +stat hp/atk.`,
  ],
  wizard: [
    `**Rearguard 10.**`,
    `Default attack.`,
    `L1: 1/4 chance to daze 3 random enemy cards: each takes atk/2 (damageCard) and gets **harness** (s = stat, 3 turns) — when they are used, you gain mana.`,
    `L3 **Soul Power**: also hits 1 extra card per Soul on your grid (max 2) for 50% atk.`,
  ],
  turret: [
    `Default attack, then gains +stat atk (stacks every shot this battle).`,
    `When its ammo runs out (reload): −2×stat atk. With 3 ammo that nets +stat atk per full cycle, so it ramps over a long battle.`,
    `L1: 1/4 chance of **Triple Shot**: two extra hits at 50% atk, 0.2s and 0.4s later.`,
    `L2: regains 2 ammo per turn instead of 1.`,
  ],
  sniper: [
    `Default attack (full atk to the target), plus a **pierce** through the next 2 enemy cards: 20% atk each (damageCard) and a 1-turn stun; with Feebolum Bullets also brittle.`,
    `With Phaser Shot: pierce up to 10 cards, starting at full atk and dropping by the relic value per card (only the first 2 are stunned); if it runs past the last card, the enemy player takes min(dmg/5, 50).`,
    `L2 **Shrapnel**: 3 random enemy cards take atk/5 (damageCard).`,
  ],
  soulkeeper: [
    'Default attack.',
    'On each kill: +0.5 mana; +round(stat×2.3) max hp while hp < 75+5×stat; +stat player hp if you are 25+ below max; +round(stat×1.3) atk while atk < 55+5×stat.',
    'L1: every 5th kill gains camouflaged (2 turns). While camouflaged, each attack also grows +atk/10 hp and +atk/20 atk.',
    'L2: after 10 kills, every 4th kill summons a Soul. Also: using a Spirit Staff summons a Soul for each L2+ Soul Keeper you have.',
  ],
  soul: [
    `**Advance 5.**`,
    `Default attack. Summoned by Soul Keeper / Spirit Staff (max 4 on a grid: \`balanceRules.summonCaps\`).`,
    `After attacking, heals a Soul Keeper on your grid by stat.`,
    `Each soul on your grid raises an L1+ Spirit Staff's range (range = souls + 2, max 4).`,
  ],
  juggernaut: [
    `**Armor 8.**`,
    `**Overflow** on its main hit (both brute hits for enemies).`,
    `Default attack, plus a **bash** on the first 4 enemy slots: 10 damage each (damageCard) and stuns slot 1; an empty slot hits the player for 20 (mitigated).`,
    `L1: 1/5 chance of **Ultra Slam**: 30 bash damage and stuns the first 2.`,
    `With **Divine Shield** relic: hits on your other cards are redirected to the Juggernaut / Ethereal Guardian (if it dies, the original target regains half).`,
  ],
  flamethrower: [
    `Default attack + **burning** (s1, 1 turn) on the target. L2+: burning stacks instead of refreshing.`,
    `With the FlameTouch mod (Ember Ring): +7 direct damage.`,
    `L1: 1/6 chance of **Firebomb**: 4 different enemy cards take 10 and catch fire.`,
  ],
  charger: [
    `**Overflow** on its main hit (the stored-atk blast).`,
    `Every turn on the grid: +stat atk (15, +5/level; capped at +90) and +10 max hp (capped at +50).`,
    `When used: a default attack with the stored atk, +0.5× atk per Energy Capsule on your grid (max +1.5×). Then it **discharges**: atk returns to base, it shocks the first 2 enemy cards, and has a 50% chance to stun the first; empty slots hit the player for atk/5 (mitigated).`,
    `L1+: 1/5 chance of **Super Charge**: 10 targets, all shocked, each takes 8 direct hp, and you steal mana from the opponent (targets/4, rounded to 0.5).`,
  ],
  solarprism: [
    `Default attack **plus** atk damage straight to the enemy player every use (direct).`,
    `L1: 1/3 chance of **Solar Beam**: the player hit becomes 50, for 1.5 extra mana (only if you can pay).`,
    `Spawned by Dyson Sphere (max 3 on a grid: \`balanceRules.summonCaps\`).`,
  ],
  weakener: [
    `Default attack, then saps the first enemy Attack or Healing card: it loses 2×stat atk (or heal) for the battle, and Weakener gains +stat atk.`,
    `If the enemy has no Attack/Healing card: 30 damage to the enemy player (mitigated).`,
    `L1: 1/5 chance of **Weakening Wave**: repeats on up to 5 different cards.`,
  ],
  robot: [
    `**Armor 5.**`,
    'Default attack. Spawned by Factory (max 3 on a grid: `balanceRules.summonCaps`).',
    'While turns < 5: each attack gives you +1 max health and +1 health per robot on your grid.',
  ],
  etherealguardian: [
    `**Shield 1** (first hit each round blocked).`,
    `When drawn: gives guarded (revive at 30 hp, 5 turns) to the first card on your grid that isn't guarded. L1 **Twin Ward**: the first two.`,
    `With **Divine Shield** relic: takes hits aimed at your other cards (see Juggernaut).`,
  ],
  jester: [
    `Default attack + **confuses** the first enemy Attack card that isn't confused (2 turns): its attacks heal instead of hurt (1 turn). L1 **Double Trouble**: two cards.`,
  ],
  cultist: [
    `**Advance 8.**`,
    'Default attack + stat extra damage for every *other* cultist on your grid.',
    'With Red Star Medallion: +0.5 mana per use, and heals you 1/8 of its bonus damage.',
    'Summoned by Ritual.',
  ],
  cultistswarm: [
    `Hits the first 3 targetable enemy cards for atk + stat per cultist on your grid each (no normal attack).`,
  ],
  reaper: [
    `Default attack + puts **death** (2 turns) on the highest-hp enemy card without it (only one active mark per Reaper: no new mark while its last one is alive) — that card is destroyed when the effect expires.`,
    `L1: 1/10 chance to kill that card instantly (through killCard, so guarded still saves it).`,
  ],
  froster: [
    `Default attack + **freezes** the highest-atk enemy card that has cooldown < 2 and isn't frozen (2 turns): can't act, −15 hp and −5 atk per turn. Afterwards the card is immune to freezing for a turn.`,
    `With **Frosty Horn**: once per turn, using another card resets a Froster's cooldown to 0.`,
  ],
  ninja: [
    `Default attack, then becomes camouflaged for 1 turn (can't be targeted by default attacks). Using it while camouflaged doesn't refresh it.`,
    `L1: +20% damage while camouflaged.`,
  ],
  oblivion: [
    `Default attack. If it is **not** in slot 1 and the hit would kill the target: cooldown −1 (min 2) and mana cost −0.5 (min 1) permanently for this copy; at 1 mana / 2 cool it shows the Enraged art.`,
    `Spawned by Clone Box (10% chance with no card selected).`,
  ],
  bandit: [
    'Default attack + steals `stat` mana (2, +1 per level; up to what the opponent has).',
  ],
  teslacoil: [
    `Default attack, plus every enemy card takes ceil(atk/7) direct damage; the target and its neighbours also get a stacking shock (s1), then the first 2 enemy cards (4 at L1 **Arc Surge**) take a 5-damage zap (damageCard).`,
  ],
  cannoneer: [
    `**Rearguard 8.**`,
    'Default attack, stuns the target (2 turns), then a splash: 40% atk to the next enemy card (or selected cards). Fixed: the splash used to hit the main target again.',
    'L1: 1/2 chance of **Super Cannon**: 3 splash hits at 70% atk (splash never stuns; only the main target is stunned).',
  ],
  celestialstriker: [
    'Default attack + spawns a **Comet** on the enemy grid (a timed bomb, see Comet). Not obtainable.',
  ],
  phaser: [
    'Default attack. Each turn: stat% chance (default 20) to become phased (ignores the next hit). Not obtainable (enemy card).',
  ],
  vine: [
    `Default attack. **Thorns 10**: every card that hits it takes 10 (any hit, not only main attacks). Not obtainable (enemy card).`,
  ],
  corruptedclaw: [
    `Default attack + stacking **poison** (s = card.poison, 4 turns) on the target.`,
    `stat% chance (10) to crit for 2× damage.`,
  ],
  sandstorm: [
    `Whenever you draw a card, every Sandstorm on your grid heals stat (capped at max hp).`,
    `When something attacks it, the attacker gets poisoned for its full poison value (stacking, 2 turns).`,
  ],
  bloodstainedspear: [
    `**Advance 10.**`,
    'Passive: whenever one of your spearmen dies, every spearman on your grid gains +stat max hp and +stat atk.',
    'L1: each Bloodstained Spear also gains +3×stat max hp and summons a Wrath.',
  ],
  radiantfists: [
    `Default attack + **predicted** (s = stat, 1 turn) on the target: if that card attacks, the hit is parried (undone) and it takes stat × its own damage.`,
    `L2 **Radiance**: stat +0.3 (1.3× parry) and Radiant Fists heals 15 on each parry.`,
    `L1 "take 50% less damage next turn after a parry" has no code yet.`,
  ],
  rottenglob: [
    'Default attack, then poisons 2–4 random enemy cards (s = card.poison).',
    'Poison heals it instead (+2×s hp, and its poison stat grows). Hits from poisoned attackers heal it instead of hurting it (net +1× the damage).',
  ],
  spiritstaff: [
    `**Rearguard 8.**`,
    `Default attack + shock (s = shock, default 5) on the target.`,
    `L1: instead hits range cards (range = souls on your grid + 2, max 4) for full atk each.`,
    `Whenever the opponent uses a card, each Spirit Staff heals a random ally on its side by stat.`,
    `Using it summons a Soul for each L2+ Soul Keeper on your grid.`,
  ],
  stopsign: [
    `Default attack, then hits **every** enemy card for atk + 0–20 (damageCard), adds 0–1 cooldown and a stacking stun (1 turn) to each; the main target gets +stat cooldown.`,
    `L1: also brittle (s2, 2 turns) on each.`,
  ],
  lancer: [
    `**Reach: pierce.** Hits its target and the card directly behind it (non-action), full atk each. Can't target the last card, unless it's the only (non-action) card left, which it just hits. Default = the front-most valid card (taunt, then exposed first).`,
  ],
  skirmisher: [
    `**Reach: back half.** Can only target the back half of the enemy line (non-action cards); default = the last card.`,
  ],
  mortar: [
    `Any target. **Splash** on both neighbours (non-action) for 25%–60% atk: 60% at the exact middle of the line, 25% at the ends. **Rearguard 8.**`,
  ],
  beanbouncer: [
    `**Taunt, Armor 5.** Default attack.`,
  ],
  beansprout: [
    `**Grows**: at the start of each of its side's turns, +6 atk and +6 max hp (healed too), up to 6 times (+36/+36). Keeps it after attacking.`,
  ],
  wardrum: [
    `Your side's **next attack this turn deals ×2** (every hit of it, splash too). Doesn't stack; fades at the end of the turn if unused. Enemy AI plays it before its attacks.`,
  ],
  beanmartyr: [
    `**Sacrifice** (Exhaust): it leaves the board — the cards behind step forward (Advance triggers) — and your other cards heal stat (20; overheal → block) and get +25% atk until the end of the turn.`,
  ],
  beanbarrage: [
    `**Unique, Exhaust.** atk (70) to each of the first 3 enemy non-action cards, each hit with **Overflow**; then it's spent (also when it hits the enemy player because their grid is empty).`,
  ],
  grandfeast: [
    `**Unique, Exhaust**, 1 use. No target: heals every other card of yours to full and you for 40 (capped at max health). Doesn't arm targeted healing.`,
  ],
  cleaver: [
    'Default attack; deals extra damage equal to 2× the target\'s bleeding scale. Then applies stacking bleeding (s = stat, 10; 2 turns).',
  ],
  deadstep: [
    `Moves your Cheese Dino (sentinel) back stat[0] slots. For each slot it actually moved, hits the first enemy card for full atk + bleeding (s = stat[1]), or the enemy player (mitigated) if their grid is empty.`,
    `Without a Cheese Dino on your grid it does nothing. Doesn't do a normal attack.`,
  ],

  // ---------------- Healing ----------------
  healorb: [
    'Default heal (see rules).',
    'L1: also gives the healed card a random good effect (bubbly / phased / strength / regeneration, s15, 2 turns).',
  ],
  healbubble: [
    'Default heal. L1: also gives stacking bubbly (s5, 2 turns).',
  ],
  bubblemancer: [
    `Heals your selected card (or the default heal target) + 2 random others (+1 at L1 **Bubble Burst**): first removes bad effects (burning, bleeding, poison, shock, frozen, fear, stunned, confused, brittle, harness, death, predicted), then heals (capped, overflow → block) and gives stacking bubbly (s15, 2 turns). Works on poisoned cards.`,
    `If you target yourself, heals you heal×3 (no cleanse, no other cards).`,
    `Costs 20% more in shops.`,
  ],

  // ---------------- Support ----------------
  supplycrate: [
    'Consumed. Gives your first (or selected) Attack card round((100 − its atk)/150 × stat) ammo, minimum 3. Low-atk cards get more.',
    'With **Thunder Crate** relic: instead acts like an Energy Capsule.',
    'Does nothing (and isn\'t consumed) if you have no Attack card.',
  ],
  atkpotion: [
    'Consumed. Your first (or selected) Attack card gets atk ×(1 + stat/100) for the battle, +1 ammo, and guarded (3 turns) if not already guarded.',
    'L1: +10% more per Wrath on your grid.',
  ],
  factory: [
    'Spawns a Robot on your grid each use, unless you already have 3 (uses ammo/cooldown). In the Industrial custom mode, drawing gives Factories.',
  ],
  managenerator: [
    'Each use: +stat mana (uses ammo/cooldown).',
  ],
  energycapsule: [
    'Each use: your first (or selected) Attack card resets its cooldown, gains +1 ammo, and permanently (this battle) −1 cooldown (min 1) — the −1 only once per card.',
    'Passive: Charger deals ×(1 + stat) per capsule on your grid.',
  ],
  dysonsphere: [
    'Each use: spawns a Solar Prism (unless you already have 3) and gives the first enemy card fear (1 turn) and +1 cooldown, if it isn\'t already afraid.',
  ],
  bus: [
    `**Evacuate**: your selected card (or your first) leaves the board and goes on top of your draw pile, so it's your next draw, at full health (uses ammo/cooldown; Exhaust).`,
  ],
  clonebox: [
    `Clones the selected card onto your grid (a full copy, including current stats). With no selection: clones your first other card, with a 10% chance of an **Oblivion** instead. Sentinels can't be cloned.`,
  ],
  bank: [
    'Stores +stat mana every turn on the grid. Using it cashes out all stored mana and removes the Bank.',
  ],
  umbrellar: [
    `No code (weather set). Not obtainable until it's built. Has **Shield 1** ready.`,
  ],
  beanenhancer: [
    `No code (beanmelon set). Not obtainable until it's built.`,
  ],
  beanmaterializer: [
    `No code (beanmelon set). Not obtainable until it's built.`,
  ],
  beanrecycler: [
    `No code (beanmelon set). Not obtainable until it's built.`,
  ],

  // ---------------- Action ----------------
  ashcore: [
    'Consumed. Shuffles 2 **Ash** cards into the *enemy\'s* battle deck (clogging their draws).',
  ],
  drawback: [
    'Wipes **your whole grid**. For each card: +min(hp/9, 5) mana and hp/4.5 health (hp/20 for big cards). Totals capped at 30 mana and 75 health; max health +health/3. Then reshuffles your deck.',
    'The enemy AI plays it sparingly (1/4 chance, never with fewer than 3 cards).',
  ],
  armageddon: [
    'Consumed. You +16 mana, enemy +6 mana; both players −30 health (can\'t drop below 1).',
  ],
  ritual: [
    `Consumed. Summons cultist_spawns (3) Cultists and costs you health_sacrifice (18) health — no safety, it can kill you.`,
  ],
  hotpotato: [
    `Use it to pass it to the enemy's grid (not allowed if their grid is full). Timer 3, counting down each turn on whichever grid holds it; at 0 that player loses stat (50) health, the potato is removed, and 1 random card on that grid are destroyed (20 player damage per missing card). Can't be discarded.`,
  ],
  fishingrod: [
    `Steals the first enemy card (or the selected one) onto your grid, then goes on cooldown. Sentinels can't be stolen.`,
  ],
  enrage: ['You gain the **strength** player effect: your hits deal +stat% damage for 1 turn.'],
  defensivestance: ['You gain **defense** for 2 turns: the first hit on you/your cards is blocked fully, later hits are reduced by stat%.'],
  shield: ['You gain **block** = stat[0] (60) for 3 turns, losing stat[1] (15) per turn. Block absorbs damage to your cards and to you.'],
  deafeningscream: [
    `**Repeatable** (stays on the board). Hits the first 2 enemy cards (or selected) for atk (60); each one's neighbours (left, right, above, below) get stacking fear (s = stat[0]).`,
    `Cheese Dino synergy: your cheesedino cards **on the board** get ×2 atk for the battle on the first Scream, +25% more with each later one (×2.25, ×2.5…), and a cooldown reset; your Cheese Dino bleeds stat[1] (20), +10 per later Scream (30, 40…).`,
  ],
  tetrafluoresce: [
    `No code. Not obtainable until it's built.`,
  ],
  hollowcore: [
    `Single use: spawns a **Memory** card.`,
  ],
  memory: [
    'While on your grid, it remembers the last card added to your grid after it. Using it re-creates that card (a copy) and consumes the Memory. "No memories found" if nothing was added.',
  ],

  // ---------------- Object ----------------
  ash: [
    `Wastes the draw. Can't be targeted. Each of its owner's turns it gives **Weakness I** (−25% atk, 2 turns, doesn't stack) to the cards next to it (left, right, above, below); **L1 Smoked Lungs**: to every card on its grid. Removed after 2 of its owner's turns.`,
    `Ash Core puts 2 in the enemy's battle deck.`,
  ],
  stonewall: ['No code. An obstacle with **Armor 15**. Not obtainable.'],
  storm: [
    `No code (weather set). Not obtainable until it's built.`,
  ],
  rain: [
    `No code (weather set). Not obtainable until it's built.`,
  ],
  beancan: [
    `No code (beanmelon set). Not obtainable until it's built.`,
  ],
  gold: [
    `Discard it for stat × 40 coins. Golden Shovel relic: discarding any other card for 3 mana spawns a Gold, at most 3 per battle.`,
  ],
  beartrap: [
    'Use it to arm it (activates next turn). While armed, when an adjacent card (left/right/above/below) of yours is hit: the hit is halved, the trap counter-attacks the attacker for its atk and gives it bleeding (s = stat, 2 turns) and stun (1 turn), then the trap goes on cooldown and disarms.',
  ],

  // ---------------- Spawn ----------------
  comet: [
    'Spawned onto the *enemy* grid by Celestial Striker. When its timer hits 0: that player takes the comet\'s atk, and the 2 cards next to it take 40 (\`balanceRules.cometSplash\`), through damageCard.',
  ],
  wrath: [
    'Default attack. Spawned when a spearman dies with a L1+ Bloodstained Spear. Each wrath on your grid boosts L3 Spearman (+10 strength each) and L1 Attack Potion (+10% each).',
  ],

  // ---------------- Sentinel ----------------
  sentinel_nephew: [
    '**Retired as a card** (not obtainable). Unemployment is now Nephew\'s innate **ultimate** (HUD panel): +1 charge per battle, needs 2, costs 8 mana. Every card on the enemy grid is removed from their draw pool for the rest of the battle (they stay on the grid). Forest Lake now gives +1 ultimate charge instead of this card.',
  ],
  sentinel_cheesedino: [
    `**Only the Cheese Dino character has him** (unlockable character, unlock \`d2\` saved in localStorage; not obtainable, not in loot or rewards). Starts every battle on your board and is out of the draw pool while there.`,
    `Gains 1 charge whenever you use a **cheesedino** card (Cleaver, Deadstep, himself), **capped at 8** (it can't be banked); the deck card holds the charge between battles. Ability costs 8 charge and 4 mana.`,
    `**Hunter's Mark**: marks the selected enemy card (or the first): after 1 turn it and its neighbours are destroyed and the enemy loses 40 health (\`balanceRules.huntersMarkPlayerDamage\`).`,
    `**80 hp.** When he dies he isn't lost: −2 charge, and after 4 of your turns he's shuffled back into your draw pile (no Diamond Foil loss).`,
    `Moved backwards by Deadstep; buffed by Deafening Scream.`,
  ],
  sentinel_greg: [
    `**Retired as a card** (not obtainable). **Defaulted Debts** is now Greg's innate **ultimate** (HUD panel): +1 charge per battle, needs 2, costs 6 mana. If you are in debt, deals damage equal to the debt (max 150) through the enemy cards in order; what's left after a kill carries to the next card. Not in debt: refused, nothing spent.`,
  ],
};

const BUGS_INTRO = `## Known gaps

Phase 3.5a fixed the bugs listed in BALANCE.md. Still open: Radiant Fists L1 has no code; the 8 unfinished cards (weather and beanmelon sets, Tetrafluoresce) are not obtainable until they're built. Number tuning (⚠️/🔻/🔧 in BALANCE.md) waits for Phase 3.5b, after Phase 4.
`;

module.exports = { RULES, M, BUGS_INTRO };
