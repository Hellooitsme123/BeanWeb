Your note, applied:
- Removed: the Turret ramp cap and Dark Ritual's minimum health. Turret ramps without limit again, and Ritual works at any health.
- One object for the rest: the remaining limits that aren't a single card's stat live in balanceRules in data.js, and the code reads them from there:
var balanceRules = {
    summonCaps: {soul: 4, solarprism: 3, robot: 3},
    cometSplash: 40,
    huntersMarkPlayerDamage: 40,
};
  I saved this preference to memory as well.

Balance changes now in the game:
- Attack cards:
  - Spearman L2 bleed 10 for 2 turns.
  - Wizard L1 daze chance 1 in 4, L2 makes it 1.25 mana.
  - Turret Triple Shot extras deal 50%.
  - Juggernaut cooldown 3.
  - Weakener stat 10.
  - Ethereal Guardian 30 atk / 50 hp.
  - Jester confusion lasts 1 turn.
  - Cultist Swarm costs 4 mana.
  - Reaper keeps one death mark at a time.
  - Ninja camouflage lasts 1 turn, ammo 3.
  - Oblivion is Unique.
  - Bandit steals a fixed 2 mana.
  - Tesla Coil shocks only the target and its neighbours.
  - Cannoneer splash never stuns.
  - Celestial Striker ammo 1.
  - Rotten Glob poison 10.
  - Stop Sign stuns for 1 turn.
  - Cleaver bleed 10 for 2 turns, and 2× the target's bleed as bonus
    damage. Its bleed never stacked before because of a bug in how it was
    applied; that's fixed.
- Support and action cards:
  - At most 3 Solar Prisms, 3 Robots and 4 Souls on one board.
  - Energy Capsule's permanent −1 cooldown applies once per card.
  - Bus "Evacuate" sends a card back to the top of your draw pile at full health.
  - Hot Potato destroys 1 card.
  - Enrage +50% for 1 mana.
  - Defensive Stance 25% reduction.
  - Wooden Shield 60 block, −15 per turn.
  - Deafening Scream is repeatable: ×2, then +25% with each later use; Cheese Dino's bleed grows 20 → 30 → 40; board cards only.
  - Comet hits the player and deals 40 to its 2 neighbours.
  - Hunter's Mark deals 40 to the enemy player.
- In-game descriptions of all the changed cards now match.

Needs your decision: Juggernaut's "Guard: −30% damage in slot 1". Phase 4 already made it the protector with Armor 8, and Taunt cards now exist, so I didn't stack Guard on top. Do you still want it?

Didn't need a change: Rotten Glob's healing from poisoned attackers already nets +1× the damage. Only its description was wrong.

Tests: a new balancetest.mjs passes all 17 checks, and all 16 earlier test files still pass. BALANCE.md has a status line, with the two dropped rules struck through. Your Jester and Mortar sound lines in data.js are still unstaged.