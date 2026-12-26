# Quest For Bean — Card Balance Pass

Based on CARDS.md (the version that reads what the code actually does). Covers all 76 cards.

**Status (2026-12-05):** 3.5a and 3.5b are applied (see MASTER_PLAN.md Phase 3.5). Dropped by the user: Turret ramp cap, Dark Ritual minimum health. Juggernaut Guard waits for a decision (Armor 8 from Phase 4 covers the protector role). Shared limits are in data.js `balanceRules`.

**Verdicts:** ✅ keep · 🔧 small tweak · ⚠️ too strong · 🔻 too weak · 🐛 bug fix needed · 🚧 unfinished (no code)

**Benchmark:** Spearman (35 dmg for 1 mana, 30 hp) is the baseline. A plain attack should deal about **30–35 damage per mana**. Every extra effect (stun, AoE, scaling) should cost damage, mana or cooldown. Remember every card also costs **3 mana to draw**.

After changing numbers, update each card's in-game description so it matches the code.

---

## Global rules (do these first; card numbers below assume them)

| # | Rule | Why |
|---|---|---|
| G1 | **Stun/freeze/confuse immunity:** when one of these ends, the card is immune to the same effect for 1 turn. Multi-target cards stun at most 1–2 cards. | Sniper, Charger, Cannoneer, Juggernaut, Froster, Jester and Stop Sign can currently lock down a whole board permanently. |
| G2 | **One decay rule for damage-over-time effects.** Poison, bleeding and burning decay only by their own rule (poison and bleed −5 per turn), *not* also the generic −1 scale per turn. | Small applications (bleed 5, poison 5) vanish almost immediately, which makes the Cheese Dino and Poison archetypes weak because of the formula, not the cards. |
| G3 | **Shock:** keep the damage at **15×s per turn** (not reduced). The victim's "atk ×1.2 per turn while shocked" is **removed** (decided). Spirit Staff's shock uses its `shock` stat (not `stat`). | Tesla Coil raises every enemy's attack if the ×1.2 stays. |
| G4 | **Implement brittle:** +25% damage taken per level, 2 turns. | Feebolum Bullets, Stop Sign L1 and Froster all reference it, but it does nothing. |
| G5 | **All damage goes through `damageCard`, and all deaths through `killCard`** (PLAN.md Phase 3). | Direct hp damage skips block, on-kill effects and guarded revive. |
| G6 | **Stacking buffs tagged by source.** The same source can't multiply itself (two Attack Potions on one card add, they don't multiply). | Prevents the ×1.5ⁿ and ×2ⁿ blowups listed below. |
| G7 | **Max health gains during a battle don't carry over** to later battles, unless a card explicitly says "permanently". | Robot and Drawback raise max health in a way that can be farmed. |
| G8 | **Upgrade prices by tier:** L1 100–150, L2 200–250, L3 300–400 coins, plus about 25% for rare cards. | Prices currently range from 50 to 500 with no pattern. |

## Fix first: infinite loops and exploits

1. **Oblivion in slot 1**: free 200-damage hits with no limit per turn.
2. **Charger + Energy Capsule**: the multiplier is applied again per capsule (×2, ×4, ×8…).
3. **Froster + Frosty Horn**: freezes the strongest enemy every turn forever.
4. **Gold + Golden Shovel**: converts leftover mana into coins every turn, so stalling a fight farms money.
5. **Greg's Default**: damage equals your debt, so going deep into debt means unlimited damage.
6. **Hollow Core**: never used up, so it makes a Memory every turn.
7. **Ash**: an Ash card on the enemy's grid is a free 10-hp shield for the enemy.

---

## Attack cards (35)

### Spearman — ✅🔧
- **Stats:** keep (35 atk / 30 hp / 1 mana). It's the benchmark.
- **L1:** make Double Strike happen **every 3rd attack** instead of a random 1 in 3, which matches the description and lets players plan around it.
- **L2:** bleed s5 → **s10, 2 turns** (with G2 it now does something).
- **Mammoth Tusk with fewer than 3 spearmen:** heals the target 30%. Change to **−25% damage**, as the relic text says.

### Wizard — 🔧
- **Stats:** keep 50 atk / 20 hp / 1.5 mana. A glass cannon is a good identity.
- **L1 daze:** 1/3 → **1/4** chance, routed through damageCard (G5).
- **L2:** mana 1.5 → 1 makes it 50 damage per mana, better than anything else. Use **1.25** instead.
- **L3 🐛** has no code. Implement it: **+1 extra target per Soul on the grid, max +2**, at 50% atk each.

### Turret — 🔧
- Ramping (+6 atk per shot) is good, but it has no ceiling in a long battle. ~~Cap the ramp at +30.~~ *(dropped by the user: no cap)*
- **L1 Triple Shot:** the two extra hits deal full (ramped) damage. Make them **50% atk**.
- **L2 🐛:** "+2 ammo per turn" has no code. Implement it, or rewrite it to "+1 extra ammo regen." Price 500 → **300**.

### Sniper — ⚠️
- 120 atk for 2 mana **plus stunning the first 4 enemy cards** is the strongest control in the game.
- **Pierce:** stun only the **first 2** cards (G1). Give pierce **20% of atk** as base damage, since it does 0 without Phaser Shot.
- **L2 Shrapnel:** route through damageCard. Cooldown 3: keep.

### Soul Keeper — ✅
- A good grower with caps already in place. Keep the stats.
- On-kill gives five separate bonuses (mana, max hp, player hp, atk, souls). Consider cutting the player heal to simplify, but it's optional.

### Soul — 🔧🐛
- 20/20 for 0 mana is fine for a summon. **Cap at 4 Souls on the grid.**
- Its `stat` (2 health to Soul Keeper after attacking) has no code. Implement it or remove it from the data.

### Juggernaut — 🔧
- **Choose the protector role.** Add "**Guard:** takes 30% less damage while in slot 1." Cooldown 4 → **3**.
- The bash on 4 slots (10 each) goes through damageCard. Keep stunning slot 1 only.
- **L1 Ultra Slam:** stun all 4 → **stun 2**.

### Flamethrower — ✅🐛
- 13 atk × 8 ammo with burn: very low overkill, and it's precise. Keep.
- **L1 Firebomb:** the code uses 1/16 but the text says 20%. Use **1/6**, and fix the swapped attacker/victim bug.

### Charger — ⚠️🐛
- The code ignores `stat` and uses a flat +22 per turn. Use **stat: base 15, +5 per level, cap +90 atk**. Also cap the +10 max hp per turn at **+50**.
- **Discharge:** atk resets to 40, which is *below* its base of 50. Reset to **base atk** instead.
- **Stun bug:** `randNum(1,3)` is always true. Make it a real **50%** chance, **first target only**. Shock only the first 2 cards.
- **Energy Capsule multiplier:** see Energy Capsule.
- **L1 Super Charge:** triggers at **level ≥ 1** (not only exactly 1). Mana steal goes to the card's *owner*.

### Solar Prism — 🔧 (decided)
- Keep **0 mana** and the **20** player hit.
- **Max 3 Prisms on the grid** (Dyson Sphere stops spawning at 3).
- L1 Solar Beam: implemented in 3.5a (50 to the player for 1.5 extra mana).

### Weakener — 🔻🔧
- `stat` 5 → **10** (−20 atk per use).
- Its fallback 30 direct damage to the player goes through mitigation (G5). L1 price 320 → **200**.

### Robot — 🔧 (decided)
- Keep **60/60** for 1 mana.
- **Max 3 Robots on the grid** (Factory stops spawning at 3).
- Max-health gain is battle-only (G7, done).

### Ethereal Guardian — ⚠️
- 50 atk for 1 mana is the best attack in the game, *and* it gives guarded when drawn. Make it a protector.
- atk 50 → **30**, hp 40 → **50**.
- **L1 🐛** has no ability. Implement it: **also guards the 2nd card**, or "guarded lasts until triggered."

### Jester — 🔧
- Confusion (enemy attacks heal for 2× atk) for 1 mana is very strong control. Duration 2 → **1 turn**, plus G1 immunity.
- **L1 🐛** has no ability. Implement it: **confuses 2 cards**.

### Cultist — ✅🔧
- Weak alone (22.5 damage per mana), strong in groups. That's the archetype working as intended.
- **Decide:** Cleaver and Deadstep have the `cultist` subtype. If Cultist counts subtypes, Cheese Dino cards boost cultists. Remove the tag unless that's intended.

### Cultist Swarm — 🚧
- No code. **Implement:** hits 3 cards for 30 + 5 per cultist each. Mana 5 → **4**.

### Reaper — 🔧 (decided)
- Keep **cooldown 1** and **death 2 turns**.
- Only change: **one active death mark at a time** (no new mark while one of its marks is alive).
- L1 instant kill goes through `killCard` (done in 3.5a). L1 price stays **300** (exception to G8).

### Froster — ✅ (decided)
- Keep **atk 70** and **freeze 2 turns** (G1 immunity still applies after it ends).
- **Frosty Horn:** one reset per turn (done in 3.5a).

### Ninja — 🔧🐛
- Camouflage refreshes every attack, so it can never be targeted, which conflicts with the exposure rule.
- Camouflage 2 → **1 turn**. Ammo 4 → **3**. **Using it while already camouflaged doesn't refresh** the camouflage.
- **L1 🐛:** check whether "+20% while camouflaged" is implemented. CARDS.md doesn't mention it.

### The Oblivion — ⚠️🐛 (fix first)
- **Slot-1 loop:** a mana refund plus +1 ammo gives unlimited free hits. **Remove it.**
- Enrage floor: mana min 0.5 → **1**, cooldown min 1 → **2**. Mark it **Unique** (one per deck).
- Remove the broken `zeattacked += card.atk` line.

### Mountain Bandit — 🔧
- Stealing 20–60% of mana is random and hurts the enemy's turn a lot. Make it **fixed: steal `stat` mana** (2, +1 per level), which also makes the L1 upgrade mean something.

### Tesla Coil — ⚠️ (after G3)
- Stacking shock on **every** enemy card each use is huge AoE damage over time.
- Shock only the **main target and its neighbors**. Keep the atk/7 spread damage.
- **L1 🐛** has no ability. Implement: **+1 shock stack** or **+2 targets**.

### Cannoneer — 🔧 (decided)
- Keep the **1/2 Super Cannon** chance.
- Splash hits **don't stun**; only the main target is stunned.

### Celestial Striker (enemy) — ⚠️
- 4 ammo means 4 Comets per cooldown, and each Comet destroys 3 random cards. Ammo 4 → **1**. See Comet.
- **L1 🐛:** no ability. Fine, since it's enemy-only.

### Phaser (enemy) — ✅
- A 20% phase chance is fine. **L1 🐛:** implement it or remove it.

### Vine (enemy) — 🐛
- The code reads `stat`, but the data uses `thorns`. Make the code use `thorns`. Otherwise fine.

### Corrupted Claw — ✅🐛
- 50 atk + poison 20 (about 50 total with G2) for 1.5 mana: good.
- **🐛:** the described 10% crit isn't implemented. Implement it.
- It's marked "not obtainable" but appears in the filo loot table. Decide which is correct.

### Sandstorm — 🐛
- The code makes it **lose** hp when drawn, but the description says it heals. Implement as described: **heals `stat` each time you draw**.
- Poison on attackers uses poison/5 = 2, which is nothing. Use the full **poison value (10)**.

### Bloodstained Spear — ✅
- A good archetype payoff. Keep.
- L1's "+1 max ammo" is unrelated to the card's theme. Consider replacing it with "+5 stat."

### Radiant Fists — ✅
- A skill-based parry. It becomes much stronger once enemy intents exist. Keep.
- **L2:** implement it, or remove it.

### Rotten Glob — 🔧
- Poison 5 → **10**, since poison 5 vanishes almost immediately.
- Healing 2× from poisoned attackers, combined with poisoning everything, makes it nearly unkillable. Lower to **1× damage**.

### Spirit Staff — ⚠️🐛
- **🐛:** shock uses `stat` (10, the healing value) instead of `shock` (5). Use `shock`.
- **🐛:** "heals a random ally when an enemy card is used" has no code. Implement it, or remove it from the description.
- **L1 range:** cap at **4 targets**.

### Stop Sign (enemy, boss card) — 🔧
- Hitting everything and stunning everything is fine as a scripted boss move, but stun → **1 turn** with G1 immunity.

### Cleaver — 🔻
- Bleed 5 for 1 turn, and the bonus damage equals that bleed, so nearly nothing.
- Bleed → **10, 2 turns**. Bonus damage = **2 × the target's bleed**. With G2, Cheese Dino's bleed combos become real.

### Deadstep — ✅
- Up to 4 hits for 2 mana, gated behind owning Cheese Dino. Good.
- The direct player hit when the grid is empty goes through mitigation (G5).

## Healing (3)

### Healing Orb — ✅
- 45 heal, single use. Keep. L1 price 50 → **100** (G8).

### Heal Bubble — ✅🐛
- Fine. It's "not obtainable" but appears in the standard loot table. Decide which.

### Bubblemancer — 🐛
- **Cleansing is its identity and is broken** (it checks `.type` on the effect's *name*). Fix it.
- Heal "selected card + 2 random," as described. Currently it's 3 random.
- **L1 🐛:** implement **+1 heal target**.

## Support (13)

### Supply Crate — ✅
- Fine. It favors low-atk cards, which is a nice niche. Resolve the "not obtainable" vs loot-table conflict.

### Attack Potion — ✅ (decided)
- Keep **0 mana** and the **guarded** part.
- Only G6: multiple potions **add** instead of multiplying (done).

### Factory — 🔧
- Fine once Robots are 40/40. **Max 3 Robots on the grid.** Give the L1 upgrade a name.

### Mana Generator — ✅
- +1 mana every other turn is modest. Keep. Name the L1 upgrade.

### Energy Capsule — ⚠️
- The permanent −1 cooldown can be repeated until everything has cooldown 1. Allow it **once per card per battle** (G6).
- **Charger bonus:** **+0.5× per capsule, additive, max +1.5×.**

### Dyson Sphere — ⚠️
- **Max 3 Prisms** (see Solar Prism). Fear on the first enemy is fine. Name the L1 upgrade.

### Transportation Bus — 🔧 (decided: new effect)
- New effect, **Evacuate:** return a selected card of yours to the **top of your draw pile at full health**. **Exhaust.**
- Replaces "move to the back, +20 hp".

### Clone Box — 🐛⚠️
- Fix the off-by-one (it clones the card *after* the one selected, and slot 1 can't be cloned).
- With no selection, it always spawns Oblivion. Change to **clone the first card; 10% chance of Oblivion instead.**

### Mana Bank — ✅
- Fine. Clarify the base max mana stored in its description (L1 raises it to 25).

### Umbrellar — 🚧
- Belongs to the unfinished weather set (needs Rain and the "floaty" effect). **Remove from loot until weather is built, or cut it.**

### Bean Enhancer / Bean Materializer / Bean Recycler — 🚧
- No code, and as designed the loop gains nothing (Materializer costs 1 scrap per can, Recycler returns about 1 scrap per can).
- If you finish the beanmelon set: Bean Cans heal 10 when used; Materializer = 1 mana + 1 scrap → 1 Bean Can; Recycler destroys a can for **2 scrap**; Enhancer gives +10 heal to all Bean Cans for the battle. Scrap comes from Engineer's Wrench and discards.
- Otherwise **remove from loot**.

## Action (13)

### Ash — 🔧 (decided)
- Drawing it wastes the draw.
- On the grid it gives **Weakness I** (new effect: −25% atk) to adjacent cards (left, right, above, below); **at L1, to all your cards**.
- **Untargetable.** **Removed after 2 turns.**

### Drawback (from Rusty Watch) — ✅ reworked
- ~~The max health gain is permanent, so it can be farmed.~~ Replaced: now a planning card (1 mana, single use). Sends your next card to the bottom of your draw pile and shows your whole draw pile until it reshuffles.

### Armageddon — ✅ reworked
- ~~+16 mana for you, +6 for the enemy, −30 health each~~: the enemy got the same benefit and it couldn't kill, so there was no risk. Now (3 mana, Exhaust): a 3-turn countdown both sides can see, then every card on both boards takes 80 (\`balanceRules.armageddon\`). Strongest against big enemy boards. ⚠️ 80 wipes most early boards: may need to scale with floor.

### Dark Ritual — 🔧 (decided)
- ~~**Can't be used below 50 health.**~~ *(dropped by the user)*

### Hot Potato — ⚠️🐛
- **🐛:** it ignores its `stat`. Read it.
- If the enemy's grid is full when you pass it, their first card is deleted, a free kill. Change to **can't pass to a full grid**.
- Explosion destroying 3 random cards is brutal. Lower to **1 random card**.

### Fishing Rod — ✅🐛
- 5 mana to steal any card: fairly priced. Fix the selected-target bug. **Can't steal sentinels or boss-unique cards.**

### Enrage — 🔻
- +30% for 1 turn for 2 mana is far worse than Attack Potion. Change to **+50%, 1 mana**.

### Defensive Stance — 🔻
- Reduction `stat` 10% → **25%**. Keep the full block on the first hit.

### Wooden Shield — 🔧
- 65 block for 1 mana is good value. Fix the stat oddity (block = stat[0] + stat[1]). Make it **block = stat[0] = 60**, losing 15 per turn.

### Deafening Scream — 🔧 (decided)
- **Repeatable.** 1st use: Cheese Dino cards get ×2 atk; each later use adds +25% more (×2.25, ×2.5, …).
- Self-bleed on your Cheese Dino grows: 20 → 30 → 40 …
- Applies to **grid cards only** (not also the battle deck).
- Damage matches the description (60).

### Tetrafluoresce — 🚧
- No code, and the design is very complex (4 branches). **Simplify** to: "Glowing for 3 turns: 10 damage to every enemy card each turn." Exhaust.

### Hollow Core — ⚠️
- Never used up. Make it **single use** (the code comment suggests this too).

### Memory — ✅
- Fine. With Hollow Core fixed, it's no longer infinite.

## Object (7)

### Ash — 🔧
- No code, so it sits on the enemy's grid as a **free 10-hp blocker**.
- Make it **untargetable and auto-discarded at the end of its owner's turn**, so it only wastes a draw. **L1 🐛:** implement Weakness I, or remove the upgrade.

### Gold — ⚠️
- Golden Shovel lets you turn leftover mana into 40 coins every turn. **Max 3 Gold per battle.**

### Stone Wall (enemy) — ✅
- A 200-hp obstacle. Fine.

### Bear Trap — ✅
- Reactive and positional, one of the best designs in the game. Keep. With G2, its bleed 15 matters more.

### Storm / Rain — 🚧
- No code. They're the weather set together with Umbrellar. **Remove from loot until it's designed.**

### Bean Can — 🚧
- No code. See the beanmelon set.

## Spawn (2)

### Comet — ⚠️
- Its explosion destroys 3 random cards. Change to **atk damage to the player + 40 to the 2 cards next to it**.
- **L1 🐛:** no ability; it's enemy-only, so fine.

### Wrath — ✅
- A synergy token. Fine.

## Sentinels (3)

Plan: move each ultimate to a **HUD button with a charge meter**. Keep Cheese Dino as a board avatar only if Deadstep and Cleaver Dash stay.

### Nephew — ✅
- Unemployment (removes the enemy grid's cards from their draw pool), usable every other battle. Fine.

### Cheese Dino — ⚠️
- Hunter's Mark destroys a card and its neighbors **and** deals 100 damage to the enemy player. Lower the player damage to **40**.
- **🐛:** it always targets p2, and the selected-target lookup is broken. Fix both.

### Greg — ⚠️
- Damage = debt, with no ceiling. **Cap at 150**, or make debt cost interest each battle so it isn't free.
