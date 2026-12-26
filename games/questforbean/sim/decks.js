// Hand-built decks for the simulator. Edit freely: names are data.js card keys, with an optional "?query"
// ("spearman?level=1"). A Unique card can only be in a deck once (a second copy is skipped, as in the game).
"use strict";

// Experiment 1: the deck every card is swapped into. Nephew's 3 Spearmen plus two early pickups, so a swapped-in card
// replaces one Spearman (BASELINE_SWAP_INDEX) and the deck still has some damage.
const BASELINE = ["spearman", "spearman", "spearman", "turret", "healorb"];
const BASELINE_SWAP_INDEX = 0;

// Experiment 1: the fixed enemy set (a normal, an elite and a boss from each act).
const BASELINE_ENEMIES = ["goldslime", "janjo", "djneon", "cursedtome", "owllibrarian", "redstarburst"];

// Experiment 2: one deck per archetype, about 8 cards each. `character` sets stats/ultimate (default nephew).
const ARCHETYPES = {
    starter:     { deck: ["spearman", "spearman", "spearman"] },
    spearman:    { deck: ["spearman", "spearman", "spearman", "spearman", "bloodstainedspear", "longsper", "cannoneer", "atkpotion"] },
    cultist:     { deck: ["cultist", "cultist", "zealot", "wardrum", "ritual", "praise", "deathtocoda", "healorb"] },
    poison:      { deck: ["corruptedclaw", "corruptedclaw", "sandstorm", "rottenglob", "rottenglob", "healbubble", "shield", "spearman"] },
    beanfactory: { deck: ["beanfactory", "beanmaterializer", "beanmaterializer", "beanenhancer", "beanrecycler", "beantruck", "beanenchanter", "conveyorbelt", "beanpackager"] },
    protector:   { deck: ["juggernaut", "etherealguardian", "sanguinetotem", "shield", "healbubble", "bubblemancer", "spearman", "spearman"] },
    trick:       { deck: ["ninja", "skirmisher", "jester", "bandit", "mortar", "spearman", "spearman", "healorb"] },
    electric:    { deck: ["charger", "energycapsule", "teslacoil", "managenerator", "bank", "spiritstaff", "spearman", "healorb"] },
    magic:       { deck: ["wizard", "wizard", "soulkeeper", "spiritstaff", "reaper", "weakener", "atkpotion", "healorb"] },
    shooter:     { deck: ["turret", "turret", "sniper", "raygun", "factory", "supplycrate", "managenerator", "healorb"] },
    solar:       { deck: ["solarprism", "solarprism", "dysonsphere", "cannoneer", "mortar", "starfall", "healbubble", "spearman"] },
    cheesedino:  { character: "cheesedino", deck: ["sentinel_cheesedino", "cleaver", "deadstep", "beartrap", "deafeningscream", "dinosaurtooth", "cleaverdash", "reflectionofradiance"] },
};

module.exports = { BASELINE, BASELINE_SWAP_INDEX, BASELINE_ENEMIES, ARCHETYPES };
