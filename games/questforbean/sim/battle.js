// One battle, headless: a deck and an enemy in, a result out. The player side is played by a fixed bot (bot.js).
"use strict";
const { createGame } = require("./headless.js");
const { playTurn } = require("./bot.js");

// Battle-time globals of script.js that a lookahead must rewind besides Game and Run (top-level vars that change in a fight).
const BATTLE_GLOBALS = [
    "selectedUids", "turns", "deathmode", "deathModeLevel", "nextUid", "turn", "aimode", "opptries", "oppturndone",
    "blockoppturn", "blockturnover", "reloading", "renderBatchDepth", "renderPending", "renderPendingReset", "shownMana",
    "enemyTurnPlan", "enemyTurnDrawn", "advanceOff", "pendingHeal", "cardmode",
];

const LIMITS = {
    playerTurns: 60,          // a battle still going after this many of your turns is a stall
    callsPerTurn: 400,        // useCardNow calls in one side's turn before the turn is called a runaway loop
    timersPerTurn: 5000,      // timer callbacks in one drain
};
// Experiment 4 thresholds: a battle that crosses one is flagged.
const EXTREMES = {
    damageInTurn: 500,
    longFight: 50,            // player turns
    usesInTurn: 20,           // one card name used this many times in a turn
};

class RunawayError extends Error {}

// Card fields only the screen or the upgrade shop read. Dropped from battle cards: every lookahead step copies the battle,
// and these were over half of each card (upgrades alone is ~450 bytes).
const DISPLAY_ONLY_FIELDS = ["upgrades", "desc", "funnyname", "img"];
function slimCards(table) {
    for (const card of Object.values(table ?? {})) for (const f of DISPLAY_ONLY_FIELDS) delete card[f];
}

/** A game instance set up for simulation. Reuse one per process; battles reset the state they touch. */
function createSim() {
    const g = createGame();
    const { ctx, timers } = g;
    const pristineEnemies = ctx.structuredClone(ctx.enemies);
    const sim = { g, ctx, timers, over: 0, counts: null, abilities: g.run("CARD_ABILITIES") };

    // the battle ends through this flag instead of the menu/map flow
    ctx.checkBattleEnd = function (reset) {
        if (reset != null) return;
        if (ctx.Game.p1.health <= 0) sim.over = 2;
        else if (ctx.Game.p2.health <= 0) sim.over = 1;
    };
    ctx.endBattle = function () {};
    // count card uses per side and name, and stop runaway loops
    const useCardNow = ctx.useCardNow;
    ctx.useCardNow = function (...args) {
        const c = sim.counts;
        if (c) {
            const side = args[1] == true ? "p2" : "p1";
            const index = args[0] != null ? Number(String(args[0].getAttribute("id")).replace("c", "")) - 1 : args[2];
            const card = ctx.cardAt(side, index);
            c.calls++;
            if (c.calls > LIMITS.callsPerTurn) throw new RunawayError(`over ${LIMITS.callsPerTurn} card uses in one turn`);
            if (card) {
                const key = side + ":" + card.name + "#" + card.uid; // per card: copies of one card don't add up
                c.uses[key] = (c.uses[key] ?? 0) + 1;
            }
        }
        return useCardNow.apply(this, args);
    };

    sim.drain = function () {
        const ran = timers.drain(LIMITS.timersPerTurn);
        if (timers.pending() > 0) { timers.clear(); throw new RunawayError(`over ${LIMITS.timersPerTurn} timer callbacks in one turn`); }
        return ran;
    };
    // one structuredClone call per snapshot / restore (each call has a high fixed cost)
    sim.snapshot = function () {
        const state = { Game: ctx.Game, Run: ctx.Run, globals: {} };
        for (const k of BATTLE_GLOBALS) state.globals[k] = ctx[k];
        return { state: structuredClone(state), rng: g.rng.state, over: sim.over };
    };
    sim.restore = function (s) {
        const state = structuredClone(s.state);
        ctx.Game = state.Game;
        ctx.Run = state.Run;
        for (const k of BATTLE_GLOBALS) ctx[k] = state.globals[k];
        g.rng.state = s.rng;
        sim.over = s.over;
        timers.clear();
    };
    sim.resetEnemy = function (name) {
        ctx.enemies[name] = ctx.structuredClone(pristineEnemies[name]);
    };
    return sim;
}

/**
 * Builds a fresh player for one battle.
 * @param {object} opts deck: card names (with optional "?query", e.g. "spearman?level=1"); relics: relic names;
 *   character: stats + ultimate (default nephew); difficulty: "Normal" etc.
 */
function setupPlayer(sim, { deck, relics = [], character = "nephew", difficulty = "Normal" }) {
    const { ctx } = sim;
    ctx.Run = ctx.newRun();
    ctx.currentmode = difficulty;
    ctx.Game.p1 = ctx.newPlayer();
    const p1 = ctx.Game.p1;
    p1.ultimate = { key: character, charge: 0, cooldownUntil: 0 };
    p1.removals = 0;
    p1.battlesFought = 0;
    ctx.applyCharacterStats(character);
    p1.health = Math.round(p1.health * ctx.difficultyScale("playerHealth"));
    p1.maxhealth = Math.round(p1.maxhealth * ctx.difficultyScale("playerHealth"));
    p1.managain = ctx.stepRound(p1.managain * ctx.difficultyScale("playerManaGain"), 0.1);
    for (const r of relics) ctx.addRelic("p1", r);
    for (const name of deck) {
        if (!ctx.shopcards[String(name).split("?")[0]]) throw new Error(`unknown card "${name}"`);
        ctx.addToDeck("p1", name, ["noclone"]);
    }
    slimCards(p1.deck);
    sim.timers.clear();
}

/**
 * Plays one battle to the end.
 * @returns {{win: boolean, outcome: "win"|"loss"|"stall"|"error", turns: number, healthLost: number, healthLeft: number,
 *   enemyHealthLeft: number, maxDamageTurn: number, maxUsesTurn: {key: string, n: number}, flags: string[], error?: string,
 *   used: Object<string, number>, perf: number|null}} perf: 0..0.5 for a loss (share of enemy health removed), 0.5..1 for
 *   a win (share of your health kept); null for an error
 */
function runBattle(sim, { deck, relics, character, difficulty, enemy, seed = 1, bot = {} }) {
    const { ctx } = sim;
    if (!ctx.enemies[enemy]) throw new Error(`unknown enemy "${enemy}"`);
    sim.g.seed(seed);
    sim.over = 0;
    sim.counts = null;
    const result = { win: false, outcome: "loss", turns: 0, healthLost: 0, healthLeft: 0, enemyHealthLeft: 0, maxDamageTurn: 0, maxUsesTurn: { key: "", n: 0 }, flags: [], used: {} };
    let startHealth = 0, enemyStartHealth = 0;
    try {
        ctx.Game.p2 = { health: 1, inventory: {}, order: [], deck: {}, battledeck: {}, effects: {}, mods: [] };
        setupPlayer(sim, { deck, relics, character, difficulty });
        sim.resetEnemy(enemy);
        slimCards(ctx.enemies[enemy].deck);
        slimCards(ctx.enemies[enemy].battledeck);
        ctx.turn = 1;
        ctx.blockoppturn = false;
        ctx.blockturnover = false;
        ctx.pendingHeal = null;
        ctx.selectedUids = [];
        ctx.cardmode = 1;
        ctx.adventurescreen.style.display = "none";
        ctx.Game.p2.health = 1; // the last battle's dead enemy would end this one during setup
        sim.over = 0;
        ctx.startBattle(enemy);
        sim.drain();
        startHealth = ctx.Game.p1.health;
        enemyStartHealth = ctx.Game.p2.health;
        while (!sim.over) {
            if (result.turns >= LIMITS.playerTurns) { result.outcome = "stall"; break; }
            result.turns++;
            // your turn
            const enemyHpBefore = enemyPool(ctx);
            sim.counts = { calls: 0, uses: {} };
            playTurn(sim, bot);
            const dealt = enemyHpBefore - enemyPool(ctx);
            result.maxDamageTurn = Math.max(result.maxDamageTurn, dealt);
            noteUses(result, sim.counts.uses);
            if (sim.over) break;
            // enemy turn (oppChoice chain, back to playerTurn through timers)
            sim.counts = { calls: 0, uses: {} };
            ctx.oppTurn();
            sim.drain();
            noteUses(result, sim.counts.uses);
            sim.counts = null;
            ctx.blockoppturn = false;
            ctx.blockturnover = false;
            if (!sim.over && ctx.turn != 1) { ctx.turn = 2; ctx.playerTurn(); sim.drain(); } // safety: make sure it is your turn
        }
        if (sim.over == 1) result.outcome = "win";
        else if (sim.over == 2) result.outcome = "loss";
    } catch (e) {
        result.outcome = "error";
        result.error = (e instanceof RunawayError ? "runaway: " : "") + (e && e.message ? e.message : String(e));
        if (e instanceof RunawayError) result.flags.push("runaway");
        else result.stack = String(e && e.stack || "").split("\n").slice(0, 4).join(" | ");
    }
    sim.counts = null;
    sim.timers.clear();
    const p1 = ctx.Game.p1, p2 = ctx.Game.p2;
    result.win = result.outcome == "win";
    result.healthLeft = Math.max(0, Math.round(p1.health ?? 0));
    result.healthLost = Math.max(0, Math.round(startHealth - Math.max(0, p1.health ?? 0)));
    result.enemyHealthLeft = Math.max(0, Math.round(p2?.health ?? 0));
    // one number per battle for ranking, 0..1: a loss scores by how far it got, a win by how much health it kept
    const progress = enemyStartHealth > 0 ? Math.min(1, 1 - result.enemyHealthLeft / enemyStartHealth) : 0;
    const kept = startHealth > 0 ? result.healthLeft / startHealth : 0;
    result.perf = result.outcome == "error" ? null : result.win ? 0.5 + 0.5 * kept : 0.5 * progress;
    if (result.maxDamageTurn > EXTREMES.damageInTurn) result.flags.push("damage>" + EXTREMES.damageInTurn);
    if (result.turns >= EXTREMES.longFight) result.flags.push("turns>=" + EXTREMES.longFight);
    if (result.maxUsesTurn.n >= EXTREMES.usesInTurn) result.flags.push("uses>=" + EXTREMES.usesInTurn);
    if (result.outcome == "stall") result.flags.push("stall");
    return result;
}

/** Enemy health plus the hp on its board: what your attacks wear down. */
function enemyPool(ctx) {
    const p2 = ctx.Game.p2;
    return Math.max(0, p2.health) + ctx.grid("p2").reduce((s, c) => s + Math.max(0, c.hp ?? 0), 0);
}
function noteUses(result, uses) {
    for (const [full, n] of Object.entries(uses)) {
        const key = full.split("#")[0];
        if (key.startsWith("p1:")) result.used[key.slice(3)] = (result.used[key.slice(3)] ?? 0) + n;
        if (n > result.maxUsesTurn.n) result.maxUsesTurn = { key, n };
    }
}

module.exports = { createSim, runBattle, setupPlayer, LIMITS, EXTREMES };
