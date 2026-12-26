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
| burning | −8×s hp per turn (Infernal Foil cards gain 14×s instead). With the Flame Bean relic, your cards are immune and enemy burning never fades (no scale or turn decay). |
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
| amefire | Enchanted Bean only. −10×s hp per turn (\`balanceRules.amefire\`), lasts 3 turns, keeps its level (no scale decay). When the card dies with it, its neighbours (±1, ±4) catch it at s+1 (max III) and the side that lit it gains 1 mana. Fire that spread doesn't burn in the same turnover, so it can't chain through a board in one turn. Re-lighting keeps the higher level and refreshes the turns. |
| marked | When it expires: **Bloodchunks** (its hp × hpShare split evenly as bleeding over the other cards on its side that survive, max 30 each, 2 turns; \`balanceRules.bloodchunks\`), then the card and the cards in front of/behind it are destroyed and its owner loses 70 hp (\`balanceRules.huntersMarkPlayerDamage\`). |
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
    `L2 **Mana Mage**: stat +2 (harness 3), and the daze chance becomes 1/3. Mana cost stays 1.5.`,
    `L3 **Soul Power**: also hits 1 extra card per Soul on your grid (max 2) for 50% atk.`,
  ],
  turret: [
    `Default attack, then gains +stat atk (stacks every shot this battle).`,
    `When its ammo runs out (reload): −2×stat atk. With 3 ammo that nets +stat atk per full cycle, so it ramps over a long battle.`,
    `L1: 1/4 chance of **Triple Shot**: two extra hits at 50% atk, 0.2s and 0.4s later. The extra hits don't count as shots for the ramp.`,
    `L2: regains 2 ammo per turn instead of 1 (fired twice a turn it never reloads, so the ramp has no ceiling). Enemy assassin and sniper targeting go for a ramped Turret (atk above its base) first.`,
  ],
  sniper: [
    `Default attack (full atk to the target), plus a **pierce** through the next 2 enemy cards: 20% atk each (damageCard) and a 1-turn stun; with Feebolum Bullets also brittle.`,
    `With Phaser Shot: pierce up to 10 cards, starting at full atk and dropping by the relic value per card (only the first 2 are stunned); if it runs past the last card, the enemy player takes min(dmg/5, 50).`,
    `L1 **Steady Aim**: each of its side's turns it isn't used adds an aim stack (max \`upgradeRules.sniperAimMax\` 3); the next shot gets +40% atk per stack, then aim resets. Any hit that takes hp from it resets aim. Enemy intents include the aim bonus ("aimed").`,
    `L2 **Shrapnel**: 3 random enemy cards take atk/5 (damageCard).`,
  ],
  soulkeeper: [
    'Default attack.',
    'On each kill: +0.5 mana; +round(stat×2.3) max hp while hp < 75+5×stat; +stat player hp if you are 25+ below max; +round(stat×1.3) atk while atk < 55+5×stat.',
    'L1: every 5th kill gains camouflaged (2 turns). Each attack while camouflaged (any level) grows +stat max hp.',
    'L2: after 5 kills, every 3rd kill summons a Soul (kills 8, 11, 14..., max 4 Souls: \`summonCaps.soul\`). Also: using a Spirit Staff summons a Soul for each L2+ Soul Keeper you have.',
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
    `L1: after it takes damage (\`onDamaged\`), its next attack is an **Ultra Slam**: 30 bash damage and stuns the first 2. Cooldown stays 3.`,
    `With **Divine Shield** relic: hits on your other cards are redirected to the Juggernaut / Ethereal Guardian (if it dies, the original target regains half).`,
  ],
  flamethrower: [
    `Default attack + **burning** (s1, 1 turn) on the target. L2 Fahrenheit 452: each hit adds +1 burning scale (no limit) and sets its turns to at least 2 (they don't add up), Firebomb burns included.`,
    `With the FlameTouch mod (Ember Ring): +7 direct damage.`,
    `L1: 1/6 chance of **Firebomb**: 4 different enemy cards take 10 and catch fire.`,
  ],
  charger: [
    `**Overflow** on its main hit (the stored-atk blast).`,
    `Every turn on the grid: +stat atk (15; 30 at L1; capped at +90) and +10 max hp (capped at +50).`,
    `When used: a default attack with the stored atk, +0.5× atk per Energy Capsule on your grid (max +1.5×). Then it **discharges**: atk returns to base, it shocks the first 2 enemy cards, and has a 50% chance to stun the first; empty slots hit the player for atk/5 (mitigated).`,
    `L1: firing at full charge (+90 stored) is a **Super Charge**: up to 10 targets, all shocked, each takes 8 (damageCard), and you gain 1 mana.`,
  ],
  solarprism: [
    `Default attack **plus** atk damage straight to the enemy player every use (direct).`,
    `L1 **Sunlight**: the player hit deals +5 per other Solar Prism on your grid. Prisms from an L1 Dyson Sphere spawn at L1.`,
    `When it's destroyed, every L1 Dyson Sphere on its side has its cooldown reset to 0.`,
    `Spawned by Dyson Sphere (max 3 on a grid: \`balanceRules.summonCaps\`).`,
  ],
  weakener: [
    `Default attack, then saps the first enemy Attack or Healing card: it loses 2×stat atk (or heal) for the battle, and Weakener gains +stat atk (at most +40 in a battle: \`upgradeRules.weakenerSelfGain\`).`,
    `If the enemy has no Attack/Healing card: 30 damage to the enemy player (mitigated).`,
    `L1: 1/5 chance of **Weakening Wave**: saps up to 5 different cards (stops when it runs out), but Weakener gains only one stack.`,
  ],
  robot: [
    `**Armor 5.**`,
    'Default attack. Spawned by Factory (max 3 on a grid: `balanceRules.summonCaps`).',
    'While turns < 5: each attack gives you +1 max health and +1 health per robot on your grid.',
  ],
  etherealguardian: [
    `**Shield 1** (first hit each round blocked).`,
    `When drawn: gives guarded (revive at 30 hp, 5 turns) to the first card on your grid that isn't guarded. L1 **Twin Ward**: the first two, and shieldcool 3 → 2.`,
    `With **Divine Shield** relic: takes hits aimed at your other cards (see Juggernaut).`,
  ],
  jester: [
    `Default attack + **confuses** the first enemy Attack card that isn't confused (1 turn): its attacks heal instead of hurt. L1 **Double Trouble**: two cards.`,
  ],
  cultist: [
    `**Advance 8.**`,
    'Default attack + stat extra damage for every *other* cultist on your grid. L1 United Cause: stat +5, atk +5, mana 2 → 1.5.',
    'With Red Star Medallion: +0.5 mana per use, and heals you 1/8 of its bonus damage.',
    'Summoned by Ritual.',
  ],
  cultistswarm: [
    `Hits the first 3 targetable enemy cards for atk + stat per cultist on your grid each (no normal attack).`,
  ],
  reaper: [
    `Default attack + puts **death** (2 turns) on the highest-hp enemy card without it (only one active mark per Reaper: no new mark while its last one is alive) — that card is destroyed when the effect expires.`,
    `L1 **Reap**: the mark carries \`reap\`; when it expires and destroys the card (EFFECT_EXPIRES.death), the Reaper's side summons a Soul (\`summonCaps.soul\`).`,
  ],
  froster: [
    `Default attack + **freezes** the highest-atk enemy card that has cooldown < 2 and isn't frozen (2 turns): can't act, −15 hp and −5 atk per turn. Afterwards the card is immune to freezing for a turn.`,
    `L1 **Shatter** (\`onKill\`): if its hit destroys a frozen card, the cards next to it (behind/front/up/down) take 25% of its atk (\`upgradeRules.frosterShatterPct\`).`,
    `With **Frosty Horn**: once per turn, using another card resets a Froster's cooldown to 0.`,
  ],
  raygun: [
    `**Unblockable** (ignores camouflage, phased, armor and block). Default attack + Brittle I (2 turns) on the target; a weaker brittle already there is raised, not stacked.`,
    `L1 Focused Beam: Brittle II. L2 Lingering Glow: the cards next to the target get Brittle I too.`,
  ],
  ninja: [
    `Default attack, then becomes camouflaged for 1 turn (can't be targeted by default attacks). Using it while camouflaged doesn't refresh it.`,
    `L1 **Vanish**: if it destroys its target while camouflaged, it stays camouflaged for 2 turns and the shot's ammo is refunded (never above max ammo).`,
  ],
  oblivion: [
    `Default attack. If it is **not** in slot 1 and the hit would kill the target: cooldown −1 (min 2) and mana cost −0.5 (min 1) permanently for this copy; at 1 mana / 2 cool it shows the Enraged art.`,
    `Spawned by Clone Box (10% chance with no card selected).`,
  ],
  bandit: [
    'Default attack + steals `stat` mana (2; up to what the opponent has).',
    'L1 **Plunder** (`onKill`): a card it destroys is copied (fresh, from `cards`) into your battle deck and, for you, spliced into a random spot of what\'s left of your draw order. Not Sentinels, Spawns, unstealable or boss cards.',
  ],
  securitydrone: [
    'Default attack (plain attacker for the AI). When a hit takes hp from it and it survives (`afterDamaged` in damageCard), its owner gains block (`balanceRules.securityDrone`: 15, −5 per turn, 2 turns); more alarms add to the same block and refresh its time. Not obtainable.',
  ],
  teslacoil: [
    `Default attack, plus every enemy card takes ceil(atk/7) direct damage; the target and its neighbours also get a stacking shock (s1), then the first 2 enemy cards take a 5-damage zap (damageCard).`,
    `L1 **Arc Surge** (chain lightning, \`chainLightning\` in killCard): while an L1 Tesla Coil is on the other side, any shocked card that dies passes its shock (same scale) to the cards next to it.`,
  ],
  cannoneer: [
    `**Rearguard 8.**`,
    'Default attack, stuns the target (2 turns), then a splash: 40% atk to the next enemy card (or selected cards). Fixed: the splash used to hit the main target again.',
    'L1: every 3rd shot (\`shotCount\`, shown in its tooltip) is a **Super Cannon**: 3 splash hits at 70% atk (splash never stuns; only the main target is stunned). A selected target is never splashed again.',
  ],
  celestialstriker: [
    'Default attack + spawns a **Comet** on the enemy grid (a timed bomb, see Comet). Not obtainable.',
  ],
  phaser: [
    'Default attack. Each turn: stat% chance (default 20) to become phased (ignores the next hit). Not obtainable (enemy card).',
    'L1 The Art of Static: costs 0 mana while phased (\`manaCost()\` reads the \`manaCost\` hook; the board shows the live cost).',
  ],
  vine: [
    `Default attack. **Thorns 10**: every card that hits it takes 10 (any hit, not only main attacks). Not obtainable (enemy card).`,
  ],
  corruptedclaw: [
    `Default attack + stacking **poison** (s = card.poison, 4 turns) on the target.`,
    `stat% chance (10) to crit for 2× damage. L1 Lethal Tips: a target that's already poisoned is always crit.`,
  ],
  sandstorm: [
    `Whenever you draw a card, every Sandstorm on your grid heals stat (capped at max hp).`,
    `When something attacks it, the attacker gets poisoned for its full poison value (stacking, 2 turns). L1 Dust Devil: the attacker's neighbours get half that poison.`,
  ],
  bloodstainedspear: [
    `**Advance 10.**`,
    'Passive: whenever one of your spearmen dies (any death, not only to an attack: spearman `onKilled`, run by killCard), every other spearman on your grid gains +stat max hp and +stat atk, and each Bloodstained Spear gains +3×stat max hp.',
    'L1: a spearman death summons one Wrath if any of your Spears is L1 (not one per Spear), max 4 Wraths (`summonCaps.wrath`).',
  ],
  radiantfists: [
    `Default attack + **predicted** (s = stat, 1 turn) on the target: if that card attacks, the hit is parried (undone) and it takes stat × its own damage.`,
    `L2 **Radiance**: stat +0.3 (1.3× parry) and Radiant Fists heals 15 on each parry.`,
    `L1 **Guard Up**: after a parry, Radiant Fists gets Shield 1 (\`shieldLeft\`, \`parryShield\`) until its owner's next turn starts (clearExposure).`,
    `L2 also stuns the parried card (1 turn, \`stunOnParry\`).`,
  ],
  rottenglob: [
    'Default attack, then poisons 2–4 random enemy cards (s = card.poison).',
    'Poison heals it instead (+2×s hp, and its poison stat grows). Hits from poisoned attackers heal it instead of hurting it (net +1× the damage).',
    'L1 Decrepit Rot (`blocksEffect` in addEffect): refuses every harmful status effect (HARMFUL_EFFECTS) except poison, and heals 5 for each one it blocks.',
  ],
  spiritstaff: [
    `**Rearguard 8.**`,
    `Default attack + shock (s = shock, default 5) on the target.`,
    `L1: instead hits range cards (range = souls on your grid + 2, max 4) for full atk each; only the main target is shocked.`,
    `Whenever the opponent uses a card, each Spirit Staff heals a random ally on its side by stat.`,
    `Using it summons a Soul for each L2+ Soul Keeper on your grid.`,
  ],
  stopsign: [
    `Default attack, then hits **every** enemy card for atk + 0–20 (damageCard), adds 0–1 cooldown and a stacking stun (1 turn) to each; the main target gets +stat cooldown.`,
    `L1: also brittle (s2, 2 turns) on each.`,
  ],
  longsper: [
    `**Reach: pierce.** Hits its target and the card directly behind it (non-action), full atk each. Can't target the last card, unless it's the only (non-action) card left, which it just hits. Default = the front-most valid card (taunt, then exposed first).`,
    `L1 Skewer: each card it runs through takes +\`skewerbonus\` (10) if it was already burning, then gets Burning +1 (s1, 2 turns; stacks onto an existing burn).`,
  ],
  skirmisher: [
    `**Reach: back half.** Can only target the back half of the enemy line (non-action cards); default = the last card.`,
    `L1 Flank Tactics: on a crit, every other card in the back half takes 1/4 atk, and everything hit (the target too) gets bleeding +8.`,
  ],
  mortar: [
    `Any target. **Splash** on both neighbours (non-action) for 25%–60% atk: 60% at the exact middle of the line, 25% at the ends. **Rearguard 8.**`,
    `L1 LAUNCH THE NUKES!: the splash also reaches the neighbours' neighbours (same %), and every card hit, the target too, gets Poison \`poison\` (5, 4 turns: 5+3+1, stacks).`,
  ],
  beanbouncer: [
    `**Taunt, Armor 5.** Default attack.`,
  ],
  chainsawquincy: [
    `**Cloning Bay only** (red button; \`obtainable: false\`). Default attack. Every swing (a card or the player) also takes \`stat\` (20) hp **directly** from a random one of its own cards next to it (behind/front/up/down; \`chainsawFriendlyFire\`), which can destroy it.`,
  ],
  sleepyquincy: [
    `**Cloning Bay only** (blue button; \`obtainable: false\`). Enters asleep: \`onEnter\` puts it on cooldown for \`stat\` (3) turns (Quick Use shortens it). Its first attack after that gets +atk × (\`wakeMult\` − 1) (×4 in total); later attacks are normal. Tooltip shows ASLEEP / WIDE AWAKE.`,
  ],
  sanguinetotem: [
    `**Taunt, Armor 5.** Default attack.`,
    `L1 Blood Infusion: hp it loses to status effect ticks (burning, poison, bleeding...) is added to its atk for the battle (\`onStatusDamage\` hook), at most +30 from each effect (\`upgradeRules.bloodInfusionPerEffect\`).`,
  ],
  beansprout: [
    `**Grows**: at the start of each of its side's turns, +\`grow.atk\` (8) atk and +\`grow.hp\` (8) max hp (healed too), up to \`grow.max\` (6) times (+48/+48). L1 Fertilizer: +1/+1 per turn, 2 more turns, and it enters already grown twice (\`grow.start\`): 36 atk on entry, up to 90 (9/9, 8 times). Keeps it after attacking.`,
    `**Healing grows it** (\`healGrowsMax\`): every heal that goes through \`heal()\` raises its max hp by the full amount and heals that much, even at full health (none of it overflows into block). Direct hp bumps (boss heals, Bubbly, Confused hits) don't count.`,
  ],
  wardrum: [
    `**Passive** (no mana, can't be clicked; the enemy AI never plays it). Every hit that takes hp from it, the one that destroys it included, draws its owner the next \`draws\` (2) cards for free (p1: from the draw order; enemy: random). Hits for 0 (block, shield, phased, armor) don't count. L1: +30 hp and Armor 5. Was: "your next attack this turn ×2".`,
  ],
  consume: [
    `**Unique in inventory**, 3 ammo (cooldown 2 after the 3rd), 2 mana. **Targeted**: click it, then any card (yours or the enemy's, not Sentinels) below \`threshold\` (50)% of its max hp. The card is destroyed (its onKilled runs) and Consume gains \`gain\` (50)% of the eaten card's **max** hp as max hp (and hp, via growHp). Was: % of its current hp, which was always under half, so it gained very little. A card at or above half is refused and nothing is spent. Enemy AI: eats your weakest card (lowest hp %) that qualifies, or does nothing.`,
  ],
  beanmartyr: [
    `**Sacrifice** (Exhaust): it leaves the board — the cards behind step forward (Advance triggers) — and your other cards heal stat (20; overheal → block) and get +25% atk until the end of the turn.`,
  ],
  starfall: [
    `(Was Bean Barrage.) **Unique, Exhaust**, 8 mana. atk (90) to each of the first 3 enemy non-action cards, each hit with **Overflow**; then you get the Glowing player effect (glow 15, 2 turns) and it's spent (also when it hits the enemy player because their grid is empty).`,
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
    `L1: +1 step, bleeding 10, atk +3. L2: +1 step, bleeding 15, atk +5, and if the Dino moves its full stat[0] steps, the last hit deals double.`,
  ],

  // ---------------- Healing ----------------
  healorb: [
    'Default heal (see rules), single use.',
    'Grows like Charger: +healgain (20) heal every turn on the board (CARD_TURN_TICKS, statMod source "healorb", no cap).',
    'When destroyed (onKilled; not when used up), bursts: burstpercent (20)% of its current heal to bursttargets (3) random allied cards (heal(): capped, overflow -> owner block).',
    'L1: also gives the healed card a random good effect (bubbly / phased / strength / regeneration, s15, 2 turns).',
  ],
  healbubble: [
    'Default heal. L1 Fizzy Bubbles: heal +10, and also gives stacking bubbly (s5, 2 turns).',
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
    'L1: the ammo is split with your next Attack card (half each, the chosen card gets the odd one).',
  ],
  atkpotion: [
    'Consumed. Your first (or selected) Attack card gets atk ×(1 + stat/100) for the battle, +1 ammo, and guarded (3 turns) if not already guarded.',
    'L1: stat +15 (×1.65), +10% more per Wrath on your grid, and a Spearman given the potion also gets +1 max ammo.',
  ],
  factory: [
    'Spawns a Robot on your grid each use, unless you already have 3 (uses ammo/cooldown). In the Industrial custom mode, drawing gives Factories.',
    'L1: robots get ×(1 + stat/100) atk (stat 25), and every 3rd robot it makes is a **Mega Robot** (×2 atk, double hp).',
  ],
  managenerator: [
    'Each use: +stat mana (uses ammo/cooldown).',
    'L1 Overclock: 2 ammo; the second use each cycle costs it 10 hp (direct; it can destroy itself, the mana still comes).',
  ],
  energycapsule: [
    'Each use: your first (or selected) Attack card resets its cooldown, gains +1 ammo, and permanently (this battle) −1 cooldown (min 1) — the −1 only once per card (twice from an L1 capsule).',
    'Passive: Charger gets +0.5× atk per capsule on your grid (max +1.5×). The capsule has no stat.',
  ],
  dysonsphere: [
    'Each use: spawns a Solar Prism (unless you already have 3; L1: an L1 prism with ×1.25 atk) and gives the first enemy card fear (1 turn) and +1 cooldown, if it isn\'t already afraid.',
  ],
  bus: [
    `**Evacuate**: your selected card (or your first) leaves the board and goes on top of your draw pile, so it's your next draw, at full health (uses ammo/cooldown; Exhaust).`,
  ],
  clonebox: [
    `Clones the selected card onto your grid (a full copy, including current stats). With no selection: clones your first other card, with a 10% chance of an **Oblivion** instead. Sentinels can't be cloned.`,
  ],
  bank: [
    'Stores +stat mana every turn on the grid, up to maxmana (15; it had no cap before). L1: +10% of what\'s stored too, max 25. Using it cashes out all stored mana and removes the Bank.',
  ],
  umbrellar: [
    `No code (weather set). Not obtainable until it's built. Has **Shield 1** ready.`,
  ],

  // ---------------- Action ----------------
  ashcore: [
    'Consumed. Shuffles 2 **Ash** cards into the *enemy\'s* battle deck (clogging their draws). L1: the Ash is level 1 (it never was before).',
  ],
  drawback: [
    '**Planning card.** Single use (1 mana). Your next card goes to the **bottom** of your draw pile (nothing moves if it is the last one), and your **whole draw pile** is shown in order under "Next Card" until it reshuffles (reload() clears \`p1.drawRevealed\`). Cards the queue adds later show up in the list too.',
    'Only you can use it: the enemy draws at random, so its AI never plays it (canAct). Nothing gives it anymore (Rusty Watch used to, before relics became unique and the watch was reworked).',
  ],
  armageddon: [
    'Single use, Exhaust, 3 mana. Starts a countdown on its user (\`armageddon\` player effect, \`balanceRules.armageddon\`: 3 turns, 80 damage), shown as a red badge in that player\'s bar, so both sides see it. It ticks down at its user\'s turnovers; when it ends (end of your 3rd turn, counting the one you used it on), **every card on both boards** loses 80 hp directly (shields, armor and block don\'t stop it), then the dead are removed. Enemy intent: "ARMAGEDDON (3 turns)".',
    'Two Armageddons run two separate countdowns.',
    'L1 Judgement (your Armageddon only): when it goes off at the end of your turn, the enemy\'s turn is skipped (\`p2.skipNextTurn\`, checked in oppTurn) and your next turn starts. An enemy\'s Judgement does nothing extra.',
  ],
  ritual: [
    `Consumed. Summons cultist_spawns (3) Cultists and costs you health_sacrifice (18) health — no safety, it can kill you.`,
  ],
  hotpotato: [
    `Use it to pass it to the enemy's grid (not allowed if their grid is full). Timer 3, counting down each turn on whichever grid holds it; at 0 that player loses stat (50) health, the potato is removed, and 1 random card on that grid are destroyed (20 player damage per missing card). Can't be discarded. L1: timer 2, 100 damage, and each pass adds 0.5 to its mana cost.`,
  ],
  fishingrod: [
    `Steals the first enemy card (or the selected one) onto your grid, then goes on cooldown. Sentinels can't be stolen.`,
  ],
  enrage: ['You gain the **strength** player effect: your hits deal +stat% damage for 1 turn.'],
  defensivestance: ['You gain **defense** for 2 turns: the first hit on you/your cards is blocked fully, later hits are reduced by stat%.'],
  shield: ['You gain **block** = stat[0] (60) for 3 turns, losing stat[1] (15) per turn. Block absorbs damage to your cards and to you. L1 Shield Bash: 100 block; if any is left when it runs out of time, it hits the first enemy card for that much (PLAYER_EFFECT_EXPIRES.block).'],
  praise: [
    `**Single use** (\`uses: 1\`, USES LEFT on the card), 2 mana. Heals every other card with the cultist subtype on your board by \`selfDamageTaken\`: the health you've cost yourself this battle (Dark Ritual's sacrifice, Armageddon's 30, Red Star Staff's Blood Price, Morning Glory's 15), tallied by \`selfDamage()\` and reset at battle start. Heal is capped at max hp (no overflow block). Refuses to fire (no mana spent) with nothing sacrificed or no cultists.`,
  ],
  beancan: [
    `Spawned by Bean Materializer only (\`obtainable: false\`). **Size** (\`size\`, 10; hp 20 = 2 × Size), shown on the tile as 🫘. Single use, 0.5 mana. **Targeted** like a heal card: click it, then click one of your cards (heal Size; extra healing becomes block), your player bar (heal yourself Size), or an enemy card (**throw**: throwMult (2) × Size damage through \`damageCard\`). An **Enchanted** can also splashes Size onto the target's neighbours (behind/front/up/down). Gives back balanceRules.beans.scrapReturned (1) scrap when it's used or destroyed (onKilled). At most summonCaps.beancan (5) on your board.`,
  ],
  beanfactory: [
    `**Unique**, 120 hp, no use (clicking it shows its level and XP, nothing spent). **XP** lives on your deck card (\`p1.deck[card.source].xp\`), so it lasts the whole run; it's earned only while the Factory is on your board: xpPerSize (2) × Size for each Bean Can made (Materializer or the level 2 free can), and xpPerDamage (1) per hp your thrown cans take off (splash included). Levels (balanceRules.beanFactory.levels 0/300/800/1500) work while it's on your board: **0** brings startScrap (2) when it enters; **1** new Bean Cans start at Size 15 (30 hp); **2** a free Bean Can at the start of each of your turns (within the 5-can cap); **3** eating and throwing ×1.5, Recycler +1 scrap. The board tile shows "Lv N".`,
  ],
  beanenchanter: [
    `2 mana, cooldown 2: spends 1 scrap; your \`cans\` (2) biggest Bean Cans that aren't Enchanted get the **enchanted** effect (until used). Enchanted cans: eat ×balanceRules.enchanted.eatMult (2), throw ×throwMult (2) plus splash Size onto the target's neighbours, sell ×beanTruck.enchantedMult (1.5). Refuses (nothing spent) with no scrap or no unenchanted cans.`,
  ],
  beantruck: [
    `Action, 3 mana, cooldown 2, \`uniqueinventory\`. **Targeted** (click it, then one of your Bean Cans): sells the can for Size coins (×1.5 Enchanted, ×1.5 at Factory level 3), no coin limit, but it refuses (nothing spent) once Death Mode has started (\`deathModeLevel > 0\`; DEATH_MODE_START, 12 turns). \`truckCoins\` still counts this battle's sales. The coins go into \`beanDeliveries\` and arrive after beanTruck.turns (2) of your turnovers (🚚 badge in the stats bar); anything still on the way is paid when the battle ends. The sold can gives its scrap back, and the coins count as Bean Factory XP.`,
  ],
  // takesCans (Truck, Recycler, Packager): with a Bean Can armed, clicking one of these fires the machine on that can instead of eating the can on it.
  beanpackager: [
    `1 mana, cooldown 2. **Targeted** (click it, then one of your Bean Cans): the can gains \`sizeboost\` (25)% Size (at least 1) and 2 hp per Size, once per can (\`packaged\`, 📦 on the tile), and may pass the Enhancer's Size 50 cap. Refuses (nothing spent) on a packaged can or anything but a Bean Can. **Win a battle** with it on your board (\`packAtBattleEnd\` in endBattle): your biggest Bean Can becomes a Canned Goods card in your deck (its Size, Enchanted and packaged kept), at most beanPackager.maxCanned (2) Canned Goods at a time.`,
  ],
  cannedgoods: [
    `Made by Bean Packager only. **onEnter**: opens into a Bean Can with the stored Size (and Enchanted / packaged), then leaves the board and your deck for good. With 5 cans already out it stays as a card instead.`,
  ],
  conveyorbelt: [
    `No use (clicking it says what it does). While one is on your board, every scrap gain gives conveyorBelt.extraScrap (1) more, in \`gainScrap\`; more belts don't stack.`,
  ],
  beanenhancer: [
    `2 mana, cooldown 2: spends 1 scrap; every Bean Can on your board below maxSize (50) gains sizegain (5) Size and hpPerSize (2) × that in max hp (growHp). Refuses (nothing spent) with no scrap, no cans, or every can already at the cap.`,
  ],
  beanrecycler: [
    `0 mana, cooldown 2. **Targeted** (click it, then one of your Bean Cans): gains recycleBase (1) + floor(Size / recycleSizePerScrap (20)) scrap, then destroys the can through \`killCard\`, so the can's own onKilled gives its usual 1 scrap too (a Size 10 can: 2 scrap in all; Size 50: 4). Refuses (nothing spent) on anything but a Bean Can.`,
  ],
  beanmaterializer: [
    `1 mana, cooldown 1: spends scrapPerCan (1) scrap to make a Bean Can. Refuses (nothing spent) with no scrap or 5 cans already out. **onEnter**: brings materializerScrap (2) scrap onto the board with it (a stand-in for the Bean Factory's starting scrap).`,
  ],
  deathtocoda: [
    `**Single use** (\`uses: 1\`), 6 mana, minus \`discount_per_cultist\` (1) per other cultist on your board (\`manaCost\` hook, never below 0; the tile and the enemy AI see the lower cost). Counts N = the other cards with the cultist subtype on your board (Cultist, Cultist Swarm, Dark Ritual, Praise…). Sets each one's cooldown to 0, then gives every opponent card Burning +N×burn_per_cultist (1; stacks onto an existing fire, at least burn_turns (2) turns) and hits it for N×damage_per_cultist (5) through \`damageCard\` (armor, shields and block apply). Refuses to fire (no mana spent) with no cultists.`,
  ],
  deafeningscream: [
    `**Repeatable** (stays on the board). Hits the first 2 enemy cards (or selected) for atk (60); each one's neighbours (left, right, above, below) get stacking fear (s = stat[0]).`,
    `Cheese Dino synergy: your cheesedino cards **on the board** get ×2 atk for the battle on the first Scream, +25% more with each later one (×2.25, ×2.5…), and a cooldown reset; your Cheese Dino bleeds stat[1] (20), +10 per later Scream (30, 40…).`,
    `**uniqueinventory**: while a Scream is on your board, your other copies aren't drawn (heldUnique / uniqueLeavesPool); they're back in the pool once it leaves.`,
  ],
  cleaverdash: [
    `Needs a **Cleaver** on your board, else refused (nothing spent). Moves your Cheese Dino forward stat[0] (3) slots (fewer at the front; no Dino = no lunge, the hit still happens).`,
    `Hits the selected enemy card (or the first non-action one) for the summed atk of your first 2 Cleavers, through damageCard; the target's neighbours (±1, ±4) take stat[1] (10) each. Empty enemy grid: the player takes it (mitigated).`,
    `Repeatable: goes on cooldown (cool 3) after use.`,
    `L1 **Baited Path**: also places 2 armed Bear Traps at random slots on your board (board cap 10).`,
  ],
  reflectionofradiance: [
    `Needs the **Red Star Medallion**, else refused. Heals your Cheese Dino stat[0] (50; overflow becomes block), then +stat[1] (10) max hp (and hp).`,
    `Adds stat[2] (10) to your first Strength player effect, or starts Strength 10 for 1 turn. Single use. Loot: only with Cheese Dino + the medallion.`,
  ],
  dinosaurtooth: [
    `Needs Cheese Dino on your board and an enemy card, else refused (nothing spent). If Dino isn't bleeding he first gets Bleeding 5 (1 turn), which is then shared. The selected enemy card (or the first non-action one) gets bleeding stat[0]× (1.5×) Dino's bleed scale, its neighbours (±1, ±4) stat[1]× (0.5×), 2 turns, stacking. Dino keeps his own bleed.`,
    `Repeatable: goes on cooldown after use. uniqueinventory (one on the board at a time).`,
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
    `Wastes the draw. Can't be targeted. Each of its owner's turns it gives **Weakness I** (−25% atk, 2 turns, doesn't stack) to the cards next to it (left, right, above, below); **Level 1** (only from an L1 Ash Core; Ash has no upgrade of its own): to every card on its grid. Removed after 2 of its owner's turns.`,
    `Ash Core puts 2 in the enemy's battle deck.`,
  ],
  stonewall: ['No code. An obstacle with **Armor 15**. Not obtainable.'],
  prismbeacon: [
    'Universal Guardian starts every battle with 2 (enemy `startingcards`, placed after its health is scaled); never drawn. Can\'t die (`preventDeath` in killCard, also for the death effect and Hunter\'s Mark via `destroyCard`): at 0 hp it deactivates, stays on the board greyed out at 0 hp, can\'t be targeted or stolen, and loses its effects. While any beacon on a side is active, that side\'s player can\'t lose health (applyBoardPassives undoes any drop). A deactivated beacon counts down its owner\'s turns (`balanceRules.prismBeacon.restoreTurns`, 5); at 0, if an active beacon is on its side, it comes back at full hp. When every beacon on a side is deactivated they are all wiped from the board. Undiscardable. Not obtainable.',
  ],
  prismaticstar: [
    'Use for 1 mana: it moves to the other side of the board, armed (the enemy AI throws it once and never throws back a returned star; its intent reads "throw → your board"). At the turnover of the side it\'s on, an armed star shatters: the cards behind/in front/above/below take its current hp as damage (damageCard) and get confused (1 turn). Damaging it first shrinks the blast; you can also pay 1 mana to throw it back. Undiscardable. Not obtainable.',
  ],
  storm: [
    `No code (weather set). Not obtainable until it's built.`,
  ],
  rain: [
    `No code (weather set). Not obtainable until it's built.`,
  ],
  gold: [
    `Discard it for stat × 40 coins. Golden Shovel relic: discarding any other card for 3 mana spawns a Gold, at most 3 per battle.`,
  ],
  beartrap: [
    'Use it to arm it (activates next turn). While armed, when an adjacent card (left/right/above/below) of yours is hit: the hit is halved, the trap counter-attacks the attacker for its atk and gives it bleeding (s = stat, 2 turns) and stun (1 turn), then the trap goes on cooldown and disarms.',
    'Arms at its side\'s turnover (the end of the turn you used it), so it\'s live for the enemy\'s next turn. Can\'t be used while arming or armed (message). Board tile: dotted amber outline while arming, dashed when armed; tooltip says ARMING / ARMED. A hit on the **trap itself** also snaps it, but the counter is half its atk and the hit on the trap isn\'t reduced (beforeDamaged).',
    'The enemy arms its traps too (enemyCanUse while unarmed; intent "arm trap").',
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
    `**Hunter's Mark**: marks the selected enemy card (or the first): after 1 turn it bursts into **Bloodchunks** (its hp split as bleeding over the enemy's surviving cards, \`balanceRules.bloodchunks\`), then it and the cards in front of/behind it are destroyed and the enemy loses 70 health (\`balanceRules.huntersMarkPlayerDamage\`).`,
    `**80 hp.** When he dies he isn't lost: −2 charge, and after 4 of your turns he's shuffled back into your draw pile (no Diamond Foil loss).`,
    `Moved backwards by Deadstep; buffed by Deafening Scream.`,
  ],
  sentinel_greg: [
    `**Retired as a card** (not obtainable). **Defaulted Debts** is now Greg's innate **ultimate** (HUD panel): +1 charge per battle, needs 2, costs 6 mana. If you are in debt, deals damage equal to the debt (max 150) through the enemy cards in order; what's left after a kill carries to the next card. Not in debt: refused, nothing spent.`,
  ],
};

// Card subtypes (data.js cards[].subtypes). gen-cards-md.js lists each subtype's cards from data.js and adds this note.
// "Label only" = nothing in script.js reads it (cards that spawn others, like Soul Keeper, look for the card name, not the subtype).
const SUBTYPES = {
  basic: `Label only. Plain physical attackers.`,
  magic: `**Soul Lantern** relic: magic cards hit their target again for attr% of their atk (relicHooks.soullantern). **Enchanted Bean** relic: magic cards light AmeFire II instead of I.`,
  mechanical: `**Scrap** is a player resource for the battle (\`Game[player].scrap\`, reset each battle, shown as a badge in the stats bar; \`gainScrap\` / \`spendScrap\`). **Engineer's Wrench** relic: each discard gives you 1 scrap; your mechanical cards get +attr% (5) atk per scrap you hold (up to balanceRules.scrap.maxCounted, 10), worked out live, so cards drawn later get it and spending scrap lowers it; each scrap gained also grows mechanical cards on the board by attr% max hp. Bean machines will spend the same scrap. Enemy AI: a "discard"-type enemy never discards its mechanical cards.`,
  shoot: `**Feebolum Bullets** relic: shoot cards apply Brittle I (2 turns) to what they hit.`,
  soul: `Label only. The Soul Keeper / Spirit Staff family.`,
  shield: `Label only. Tanky cards.`,
  quincy: `Label only. Flawed Quincy clones from the Marco Labs Cloning Bay.`,
  protector: `With the **Divine Shield** relic on the defending side, a hit on any other card is redirected to that side's last protector on the board The protector takes the hit; if that kills it, only the damage it couldn't absorb carries on to the original target. See damageCard.`,
  fire: `Label only.`,
  creator: `Label only. Cards that make other cards (the made cards are \`creation\`).`,
  creation: `Label only. Cards made by a \`creator\` card.`,
  mana: `Label only. Mana makers.`,
  solar: `Label only. Solar Prism / Dyson Sphere.`,
  electricity: `Label only.`,
  light: `Label only.`,
  trick: `Label only. Disruptors (steal, swap, confuse, camouflage).`,
  cultist: `**Praise**: heals every other cultist card on your board by all the health you've cost yourself this battle.`,
  frost: `Label only.`,
  movement: `Label only.`,
  greg: `Label only. Greg's cards.`,
  bomb: `Label only. Splash and explosive cards.`,
  heal: `Label only.`,
  cosmic: `Label only. Celestial Striker and its Comet.`,
  plant: `Label only.`,
  poison: `Label only.`,
  fighting: `Label only.`,
  player_effect: `Label only. Single-use cards (uses: 1) that give their player an effect (Strength, Defense, Block).`,
  nephew: `Label only. The Nephew character's sentinel.`,
  cheesedino: `Using one gives your **Cheese Dino** +1 charge (deck card and the one on the board; capped at 8). **Deafening Scream** gives the cheesedino cards on your board ×2 atk (+25% per later Scream) and resets their cooldowns. Loot gating for these cards is \`lootrequires\`, not the subtype.`,
  beanmelon: `Label only. The unfinished beanmelon set (not obtainable).`,
};

const BUGS_INTRO = `## Known gaps

Phase 3.5a fixed the bugs listed in BALANCE.md. Still open: the 8 unfinished cards (weather and beanmelon sets, Tetrafluoresce) are not obtainable until they're built. Number tuning (⚠️/🔻/🔧 in BALANCE.md) waits for Phase 3.5b, after Phase 4.
`;

module.exports = { RULES, M, BUGS_INTRO, SUBTYPES };
