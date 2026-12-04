// Hand-written card mechanics, read from script.js (useCard, damageCard, turnover, drawCard, discard, update).
// gen-cards-md.js merges these into CARDS.md. Keep each line short and specific; mark bugs with "BUG:".
// "stat" means the card's own stat field (shown in CARDS.md with its upgrades).

const RULES = `## How cards work (engine rules)

**Turn flow.** Drawing a card costs 3 mana and takes the next card in your shuffled draw order (when the order runs out the deck reshuffles: "Reloading..."). Each turn you gain \`managain\` (default 5); unspent mana carries over. Cards sit on a 5x2 grid filled left→right, top→bottom. Using a card costs its \`manause\`.

**Ammo and cooldown.** Each use spends 1 ammo. At 0 ammo the card goes on cooldown for \`cool\` turns and ammo refills to \`maxammo\`. A card on cooldown, **stunned**, or **frozen** can't be used. Every Attack card also regains 1 ammo per turn (up to max).

**Default Attack.** Hits the first targetable enemy card (slot 1; **camouflaged** cards are skipped) for \`atk\` + bonuses, through \`damageCard\`. If the enemy grid is empty it hits the enemy player (block/defense/strength apply). You can select a target instead. Bonuses: Red Star Medallion (+scale × missing hp / 10), **bubbly** on the attacker (+s% atk and the attacker gains hp). If the attacker is **confused** the target is healed for 2×atk instead. Hitting a **phased** card does nothing. Hitting a **vine** hurts the attacker.

**damageCard** (every proper hit): plays the card's sound, applies **predicted**, Divine Shield redirect, then *mitigation* (attacker's player **strength** ×(100+m)%, defender's player **block** absorbs, defender's **defense** blocks the first hit fully then reduces by m%), then adjacent **beartrap** halves it and counters. Kill effects run once, on the killing hit. Dead cards go through \`killCard\` (guarded revive to 30 hp; Diamond Foil 1/4 chance to lose the card from your deck).

**Direct hp damage.** Some abilities subtract hp directly instead of using damageCard (noted per card). Those skip block/defense/strength, sounds, and on-kill effects.

**Default Healing.** Heals your selected card; else your first Attack card; else your lowest-hp card; else you (the player, capped at max health). Card heals cap at the card's max hp; overflow becomes block for you (lasts until your next turn ends). Poisoned cards can't be healed (the heal is wasted). Pink Lily item: +10% / +50% heal.

**Stat changes during a battle** are modifiers on the grid card (the deck card is untouched): they last the battle, or until the status effect that caused them ends.

**Discarding** a card removes it from the grid (1 discard per turn by default) and gives +1 mana.

### Status effects (s = scale, t = turns)
| Effect | What the code does each turn / when it matters |
|---|---|
| burning | −8×s hp per turn (Infernal Foil cards gain 14×s instead). Flame Bean relic reflects it. |
| bleeding | −s% of current hp and −s/2 per turn; s drops by 5 each turn. |
| poison | −s hp per turn; s drops by 5 each turn. Blocks healing. Rotten Glob is healed by poison instead. |
| shock | −15×s hp per turn, and atk ×1.2 per turn while shocked (wears off with the effect). |
| frozen | Can't be used. −15×s hp per turn and −5×s atk per turn while frozen. |
| fear | +s cooldown and −10 atk per turn while afraid. |
| stunned | Can't be used. |
| strength (card) | +s atk per turn while it lasts (wears off with the effect). |
| regeneration | Heals s per turn (capped at max hp). |
| bubbly | Attacker: +s% atk and gains hp. Defender: heals back s% of each hit. |
| camouflaged | Can't be targeted by default attacks (damage goes to the next card). |
| phased | Ignores the damage of a hit. |
| confused | Its attacks heal the target instead. |
| predicted | When it's used, it takes s × its damage itself and the target regains the hit. |
| harness | When this card is used, its owner's opponent gains s mana. |
| guarded | On death, revives once at 30 hp. |
| death | When it expires, the card is destroyed. |
| marked | When it expires, the card and its neighbours are destroyed and its owner loses 100 hp. |
| brittle | **BUG: never implemented** — applied by several cards but does nothing. |

Every effect also loses 1 scale per turn (if above 1) and ends when its turns run out or scale hits 0.
`;

const M = {
  // ---------------- Attack ----------------
  spearman: [
    'Default attack.',
    'L1: 1/3 chance per attack of a **Double Strike** — a second full-atk hit through damageCard. (Description says "every 3 attacks"; it is random.)',
    'L2: applies bleeding (s5, 2 turns) to the target.',
    'L3: gains strength (+10 atk per wrath card on your grid, 1 turn) when used.',
    'With **Mammoth Tusk**: if you have 3+ spearmen on the grid, an extra hit of 50% atk; with fewer than 3, the target is *healed* 30% of atk.',
    'With an enemy-side note: when a spearman dies and its owner has a **Bloodstained Spear**, every spearman gains +stat hp/atk (see Bloodstained Spear).',
  ],
  wizard: [
    'Default attack.',
    'L1: 1/3 chance to daze 3 random enemy cards: each loses atk/2 hp (direct hp, no mitigation) and gets **harness** (s = stat, 3 turns) — when they are used, you gain mana.',
    'BUG?: L3 "Soul Power" (+range per soul) has no code for Wizard; the soul-range code only applies to Spirit Staff.',
  ],
  turret: [
    'Default attack, then gains +stat atk (stacks every shot this battle).',
    'When its ammo runs out (reload): −2×stat atk. With 3 ammo that nets +stat atk per full cycle, so it ramps over a long battle.',
    'L1: 1/4 chance of **Triple Shot**: two extra full-atk hits 0.2s and 0.4s later.',
    'BUG?: L2 says "Gains 2 ammo per turn"; there is no turret-specific ammo code (all Attack cards get +1 ammo per turn).',
  ],
  sniper: [
    'Default attack (full atk to the target), plus a **pierce** through the first 4 enemy cards: stuns each (1 turn); with Feebolum Bullets also brittle.',
    'Pierce damage starts at 20 and drops by 50 per card, so **without Phaser Shot the pierce deals 0** (only stuns). With Phaser Shot: pierce 10 cards, starts at full atk, drops by the relic value per card; slots past the grid hit the player for min(dmg/5, 50).',
    'L2 **Shrapnel**: 3 random enemy cards take atk/5 (direct hp).',
    'Pierce and shrapnel are direct hp damage (no block, no on-kill effects).',
  ],
  soulkeeper: [
    'Default attack.',
    'On each kill: +0.5 mana; +round(stat×2.3) max hp while hp < 75+5×stat; +stat player hp if you are 25+ below max; +round(stat×1.3) atk while atk < 55+5×stat.',
    'L1: every 5th kill gains camouflaged (2 turns). While camouflaged, each attack also grows +atk/10 hp and +atk/20 atk.',
    'L2: after 10 kills, every 4th kill summons a Soul. Also: using a Spirit Staff summons a Soul for each L2+ Soul Keeper you have.',
  ],
  soul: [
    'Default attack. Summoned by Soul Keeper / Spirit Staff.',
    'Each soul on your grid raises an L1+ Spirit Staff\'s range (range = souls + 2).',
  ],
  juggernaut: [
    'Default attack, plus a **bash** on the first 4 enemy slots: 10 hp each (direct) and stuns slot 1; an empty slot hits the player for 20 instead.',
    'L1: 1/5 chance of **Ultra Slam**: 30 bash damage and stuns all 4.',
    'With **Divine Shield** relic: hits on your other cards are redirected to the Juggernaut / Ethereal Guardian (if it dies, the original target regains half).',
  ],
  flamethrower: [
    'Default attack + **burning** (s1, 1 turn) on the target. L2+: burning stacks instead of refreshing.',
    'With the FlameTouch mod (Ember Ring): +7 direct damage.',
    'L1: 1/16 chance of **Firebomb**: 5 hits of 10 damage.',
    'BUG?: Firebomb passes a random *enemy* card as the attacker and the target as the victim, so the attacker/victim roles look swapped.',
  ],
  charger: [
    'Every turn on the grid: +10 max hp and +22 atk (atk growth capped at +110). Note: the description says +stat (10, +5/level) per turn, but the code uses a flat 22 and never reads stat.',
    'When used: a default attack with the stored atk, ×(1 + capsule stat) for each Energy Capsule on your grid ("Charger Energized"). Then it **discharges**: atk resets to 40, and it shocks the first 4 enemy cards (s1, 1 turn) and stuns them; empty slots hit the player for atk/5.',
    'L1 exactly: 1/5 chance of **Super Charge**: 10 targets, each takes 8 direct hp, and you steal mana (targets/4, rounded to 0.5).',
    'BUG: the stun check is `if (randNum(1,3))`, which is always true, so it always stuns (comment says 50%).',
    'BUG: Super Charge only triggers at level == 1 (not 2+), and its mana steal always moves mana from p2 to p1 even when the enemy uses it.',
  ],
  solarprism: [
    'Default attack **plus** atk damage straight to the enemy player every use (direct).',
    'L1: 1/3 chance of **Solar Beam**: +25 to both the player hit and the card hit.',
    'Spawned by Dyson Sphere.',
  ],
  weakener: [
    'Default attack, then saps the first enemy Attack or Healing card: it loses 2×stat atk (or heal) for the battle, and Weakener gains +stat atk.',
    'If the enemy has no Attack/Healing card: 30 direct damage to the enemy player.',
    'L1: 1/5 chance of **Weakening Wave**: repeats on up to 5 different cards.',
    'Fixed in overhaul: Healing cards were never picked (code checked type "Heal").',
  ],
  robot: [
    'Default attack. Spawned by Factory.',
    'While turns < 5: each attack gives you +1 max health and +1 health per robot on your grid.',
  ],
  etherealguardian: [
    'When drawn: gives guarded (revive at 30 hp, 5 turns) to the first card on your grid that isn\'t guarded.',
    'With **Divine Shield** relic: takes hits aimed at your other cards (see Juggernaut).',
  ],
  jester: [
    'Default attack + makes the first enemy Attack card that isn\'t already confused **confused** (2 turns): its attacks heal instead of hurt.',
  ],
  cultist: [
    'Default attack + stat extra damage for every *other* cultist on your grid.',
    'With Red Star Medallion: +0.5 mana per use, and heals you 1/8 of its bonus damage.',
    'Summoned by Ritual.',
  ],
  cultistswarm: [
    'No card-specific code: a plain default attack. (Description says "multiple attacks" — not implemented.)',
  ],
  reaper: [
    'Default attack + puts **death** (2 turns) on the highest-hp enemy card without it — that card is destroyed when the effect expires.',
    'L1: 1/10 chance to delete that card instantly (bypasses killCard, so no guarded revive).',
  ],
  froster: [
    'Default attack + **freezes** the highest-atk enemy card that has cooldown < 2 and isn\'t frozen (2 turns): can\'t act, −15 hp and −5 atk per turn.',
    'With **Frosty Horn**: using any other card resets a Froster\'s cooldown to 0.',
  ],
  ninja: [
    'Default attack, then becomes camouflaged for 2 turns (can\'t be targeted by default attacks).',
  ],
  oblivion: [
    'Default attack. If it is **not** in slot 1 and the hit would kill the target: cooldown −1 (min 1) and mana cost −0.5 (min 0.5) permanently for this copy; at 0.5 mana / 1 cool it shows the Enraged art.',
    'In slot 1: refunds its mana and gains +1 ammo.',
    'BUG: the slot-1 branch also does `zeattacked += card.atk` (adds a number to a card object), which does nothing.',
    'Spawned by Clone Box when no card is selected.',
  ],
  bandit: [
    'Default attack + steals 20–60% of the opponent\'s mana (at least 1; opponent is left with at least 2).',
  ],
  teslacoil: [
    'Default attack, plus every enemy card takes ceil(atk/7) direct damage and gets a stacking shock (s1), then the first 2 enemy cards take a 5-damage zap (damageCard).',
  ],
  cannoneer: [
    'Default attack, stuns the target (2 turns), then a splash: 40% atk to the next enemy card (or selected cards).',
    'L1: 1/2 chance of **Super Cannon**: 3 splash hits at 70% atk, each stunning (2 turns).',
  ],
  celestialstriker: [
    'Default attack + spawns a **Comet** on the enemy grid (a timed bomb, see Comet). Not obtainable.',
  ],
  phaser: [
    'Default attack. Each turn: stat% chance (default 20) to become phased (ignores the next hit). Not obtainable (enemy card).',
  ],
  vine: [
    'Default attack. When hit, the attacker loses vine\'s stat hp (thorns). Not obtainable (enemy card). Note: description uses `thorns` but the code uses `stat`.',
  ],
  corruptedclaw: [
    'Default attack + stacking **poison** (s = card.poison, 4 turns) on the target.',
  ],
  sandstorm: [
    'When drawn: it loses stat hp, and every Sandstorm already on your grid gains +stat max hp.',
    'When something attacks it: the attacker gets poisoned (s = sandstorm poison/5, stacking).',
  ],
  bloodstainedspear: [
    'Passive: whenever one of your spearmen dies, every spearman on your grid gains +stat max hp and +stat atk.',
    'L1: each Bloodstained Spear also gains +3×stat max hp and summons a Wrath.',
  ],
  radiantfists: [
    'Default attack + **predicted** (s = stat, 1 turn) on the target: if that card is used, it takes stat × its own damage and its target regains the hit.',
  ],
  rottenglob: [
    'Default attack, then poisons 2–4 random enemy cards (s = card.poison).',
    'Poison heals it instead (+2×s hp, and its poison stat grows). Hits from poisoned attackers heal it 2× the damage instead of hurting it.',
  ],
  spiritstaff: [
    'Default attack + shock (s = stat) on the target.',
    'L1: instead hits range cards (range = souls on your grid + 2) for full atk each.',
    'Using it summons a Soul for each L2+ Soul Keeper on your grid.',
  ],
  stopsign: [
    'Default attack, then hits **every** enemy card for atk + 0–20 (damageCard), adds 0–1 cooldown and a stacking stun (2 turns) to each; the main target gets +stat cooldown.',
    'L1: also brittle (s2) on each — but brittle does nothing (BUG).',
  ],
  cleaver: [
    'Default attack; deals extra damage equal to the target\'s bleeding scale. Then applies bleeding (s = stat, 1 turn).',
  ],
  deadstep: [
    'Moves your Cheese Dino (sentinel) back stat[0] slots. For each slot it actually moved, hits the first enemy card for full atk + bleeding (s = stat[1]), or the enemy player directly (no mitigation) if their grid is empty.',
    'Without a Cheese Dino on your grid it does nothing. Doesn\'t do a normal attack.',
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
    'Heals 3 random cards on your grid (capped, overflow → block) and gives each stacking bubbly (s15, 2 turns). If it would heal you (no cards), heals you heal×3.',
    'BUG: meant to clear bad effects (checks `effect.type == "bad"` on the effect *name*), so it never cleanses anything.',
    'Costs 20% more in shops.',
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
    'Spawns a Robot on your grid each use (uses ammo/cooldown). In the Industrial custom mode, drawing gives Factories.',
  ],
  managenerator: [
    'Each use: +stat mana (uses ammo/cooldown).',
  ],
  energycapsule: [
    'Each use: your first (or selected) Attack card resets its cooldown, gains +1 ammo, and permanently (this battle) −1 cooldown (min 1).',
    'Passive: Charger deals ×(1 + stat) per capsule on your grid.',
  ],
  dysonsphere: [
    'Each use: spawns a Solar Prism and gives the first enemy card fear (1 turn) and +1 cooldown, if it isn\'t already afraid.',
  ],
  bus: [
    'Moves your first card to the back of the grid and gives it +20 hp (uses ammo/cooldown). Useful to rotate a damaged slot-1 card out.',
    'BUG: with a selected card it uses the slot id string as the card (+20 hp does nothing) and treats the 1-based slot as a 0-based index.',
  ],
  clonebox: [
    'Clones a card onto your grid (a full copy, including current stats). With no card selected it spawns an **Oblivion** instead.',
    'BUG: the selected slot number is 1-based but used as a 0-based index, so it clones the card *after* the one you picked; slot 1 can never be cloned.',
  ],
  bank: [
    'Stores +stat mana every turn on the grid. Using it cashes out all stored mana and removes the Bank.',
  ],
  umbrellar: ['No card-specific code: using it does nothing. (Description: "Shields cards from the rain" — Rain has no code either.)'],
  beanenhancer: ['No card-specific code: using it does nothing. Has stat 10 but nothing reads it.'],
  beanmaterializer: ['No card-specific code: using it does nothing.'],
  beanrecycler: ['No card-specific code: using it does nothing.'],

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
    'Consumed. Summons cultist_spawns (3) Cultists and costs you health_sacrifice (18) health — no safety, it can kill you.',
    'Fixed in overhaul: the code read `card.sacrifice` (undefined), which turned your health into NaN.',
  ],
  hotpotato: [
    'Use it to pass it to the enemy\'s grid (if their grid is full, their first card is deleted). Timer 3, counting down each turn on whichever grid holds it; at 0 that player loses 50 health, the potato is removed, and 3 random cards on that grid are destroyed (20 player damage per missing card). Can\'t be discarded.',
    'Note: the explosion is hard-coded to 50; the card\'s stat (50, "Damage dealt upon explosion") isn\'t read.',
    'Fixed in overhaul: the 3-card blast never destroyed anything before (wrote `.health` instead of `.hp`).',
  ],
  fishingrod: [
    'Steals the first enemy card (or a selected one) onto your grid. Goes on cooldown.',
    'BUG: with a selected target it passes the slot id string instead of the card.',
  ],
  enrage: ['You gain the **strength** player effect: your hits deal +stat% damage for 1 turn.'],
  defensivestance: ['You gain **defense** for 2 turns: the first hit on you/your cards is blocked fully, later hits are reduced by stat%.'],
  shield: ['You gain **block** = stat[0] + stat[1] (default 65) for 3 turns, losing stat[1] per turn. Block absorbs damage to your cards and to you.'],
  deafeningscream: [
    'Consumed. Hits the first 2 enemy cards (or selected) for atk; each one\'s neighbours (left, right, above, below) get stacking fear (s = stat[0]).',
    'Cheese Dino synergy: your Cheese Dino gets bleeding (s = stat[1]) as the cost, and every cheesedino card on your grid gets ×2 atk (battle) and cooldown reset; cheesedino cards in your battle deck get ×2 atk too.',
  ],
  tetrafluoresce: ['No card-specific code: using it does nothing.'],
  hollowcore: [
    'Each use spawns a **Memory** card (not consumed; a code comment suggests nerfing to 1 use).',
  ],
  memory: [
    'While on your grid, it remembers the last card added to your grid after it. Using it re-creates that card (a copy) and consumes the Memory. "No memories found" if nothing was added.',
  ],

  // ---------------- Object ----------------
  ash: ['No code. A dead card that clogs the deck (Ash Core puts 2 in the enemy\'s battle deck).'],
  stonewall: ['No code. An obstacle (just hp). Not obtainable.'],
  storm: ['No code. Description says "Draw a random card every turn" — not implemented.'],
  rain: ['No code. Description says "Make cards wet" — not implemented.'],
  beancan: ['No code. Just a body on the grid.'],
  gold: [
    'Discard it for stat × 40 coins. Golden Shovel relic: discarding any other card for 3 mana spawns a Gold. Not obtainable from shops.',
  ],
  beartrap: [
    'Use it to arm it (activates next turn). While armed, when an adjacent card (left/right/above/below) of yours is hit: the hit is halved, the trap counter-attacks the attacker for its atk and gives it bleeding (s = stat, 2 turns) and stun (1 turn), then the trap goes on cooldown and disarms.',
  ],

  // ---------------- Spawn ----------------
  comet: [
    'Spawned onto the *enemy* grid by Celestial Striker. When its timer hits 0: that player takes the comet\'s atk, it\'s removed, and 3 random cards on that grid are destroyed (20 player damage per missing card).',
    'Fixed in overhaul: the 3-card blast never destroyed anything before.',
  ],
  wrath: [
    'Default attack. Spawned when a spearman dies with a L1+ Bloodstained Spear. Each wrath on your grid boosts L3 Spearman (+10 strength each) and L1 Attack Potion (+10% each).',
  ],

  // ---------------- Sentinel ----------------
  sentinel_nephew: [
    'Sentinel (one per deck). Gains 1 charge at the start of every battle; ability costs 2 charge.',
    '**Unemployment**: every card currently on the enemy grid is removed from their draw pool for the rest of the battle (they stay on the grid).',
    'Fixed in overhaul: it never removed anything before.',
  ],
  sentinel_cheesedino: [
    'Sentinel. Gains 1 charge every time you use a card; ability costs 8.',
    '**Hunter\'s Mark**: marks the first enemy card (or selected): after 1 turn it and its neighbours are destroyed and the enemy loses 100 health.',
    'Moved backwards by Deadstep; buffed by Deafening Scream.',
    'BUG: the mark always targets p2 (fine for the player, wrong if an enemy ever uses it), and a selected target is looked up with the slot id string as an index.',
  ],
  sentinel_greg: [
    'Sentinel (Greg start). Gains 1 charge at the start of every battle; ability costs 2.',
    '**Default**: if you are in debt (negative coins), deals damage equal to the debt through the enemy grid in order; damage left after a kill carries to the next card.',
  ],
};

const BUGS_INTRO = `## Bugs and unimplemented features found while reading the code

Lines marked **BUG** / **BUG?** in the cards above. The biggest: **brittle does nothing**; Bubblemancer never cleanses; Sniper's pierce deals 0 without Phaser Shot; Charger always stuns; Clone Box / Bus / Fishing Rod / Cheese Dino mark mishandle a selected target; Umbrellar, Bean Enhancer, Bean Materializer, Bean Recycler, Tetrafluoresce, Storm, Rain, Cultist Swarm have no code; Hot Potato ignores its stat. (Ritual's NaN-health bug is fixed.)
`;

module.exports = { RULES, M, BUGS_INTRO };
