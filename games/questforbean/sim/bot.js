// The simulator's player: a fixed, greedy bot. Each step it tries every move it could make on a copy of the battle,
// scores the result, and makes the best one; with no move worth making it draws, and with nothing left it ends the turn.
// It doesn't play like a human (no swaps, discards, ultimates or set-ups for later turns), but it plays the same way every
// time, which is what comparisons between cards need.
"use strict";

// How much each thing on the board is worth to the bot. A move's score is the change in this value.
const WEIGHTS = {
    enemyHealth: 1.0,    // each point of enemy player health removed
    enemyCardHp: 1.0,    // each point of enemy card hp removed (a dead card loses all of it)
    enemyCardAtk: 1.5,   // each point of enemy card atk removed (killed, weakened)
    ownHealth: 0.7,      // each point of your health (healing up to max counts, overheal is capped)
    ownCardHp: 0.4,      // each point of hp on your board
    ownCardAtk: 1.2,     // each point of atk on your board (buffs, summons)
    mana: 1.0,           // each point of mana spent
};
const MAX_ACTIONS = 30;  // per turn
const GRID_LIMIT = 8;    // the bot stops drawing at this many cards on its board
const LATER_MIN_GAIN = 1; // a move judged after the enemy's turn must end at least this much better than not making it

function boardValue(ctx) {
    const p1 = ctx.Game.p1, p2 = ctx.Game.p2;
    let v = 0;
    v -= WEIGHTS.enemyHealth * Math.max(0, p2.health);
    for (const c of ctx.grid("p2")) v -= WEIGHTS.enemyCardHp * Math.max(0, c.hp ?? 0) + WEIGHTS.enemyCardAtk * Math.max(0, c.atk ?? 0);
    v += WEIGHTS.ownHealth * Math.max(0, Math.min(p1.health, p1.maxhealth));
    for (const c of ctx.grid("p1")) v += WEIGHTS.ownCardHp * Math.max(0, c.hp ?? 0) + WEIGHTS.ownCardAtk * Math.max(0, c.atk ?? 0);
    v += WEIGHTS.mana * p1.mana;
    return v;
}

/** The moves the bot can make with the cards on its board right now. */
function candidateMoves(ctx, abilities) {
    const moves = [];
    const seen = new Set();
    const mine = ctx.grid("p1");
    mine.forEach((card) => {
        if (!ctx.canUseNow(card)) return;
        if (card.type == "Sentinel") return;
        const ability = abilities[card.name] ?? {};
        if (ability.passive) return;
        const targeted = (card.type == "Healing" && !card.healAll) || ability.targeted;
        if (!targeted) {
            // identical cards make identical moves (unless their slot matters): try one of them
            const sig = signature(card) + (card.rearguard || card.advance ? "@" + ctx.indexOfCard("p1", card) : "");
            if (seen.has(sig)) return;
            seen.add(sig);
            moves.push({ uid: card.uid });
            return;
        }
        // targets worth trying: you and your two most hurt cards (heals), the three weakest enemy cards (throws)
        if (card.type == "Healing" && !ability.targeted) {
            const hurt = mine.filter((c) => c.uid != card.uid && missingHp(ctx, c) > 0).sort((a, b) => missingHp(ctx, b) - missingHp(ctx, a)).slice(0, 2);
            const p1 = ctx.Game.p1;
            if (p1.health < p1.maxhealth) moves.push({ uid: card.uid, target: "plr" });
            hurt.forEach((c) => moves.push({ uid: card.uid, target: c.uid, side: "p1" }));
            return;
        }
        mine.forEach((other) => { if (other.uid != card.uid) moves.push({ uid: card.uid, target: other.uid, side: "p1" }); });
        if (ability.targetsEnemies) {
            ctx.grid("p2").slice().sort((a, b) => (a.hp ?? 0) - (b.hp ?? 0)).slice(0, 3).forEach((enemy) => moves.push({ uid: card.uid, target: enemy.uid, side: "p2" }));
        }
    });
    return moves;
}

function missingHp(ctx, card) {
    return Math.max(0, (ctx.maxHp(card) ?? card.hp) - card.hp);
}

/** A card's state without its identity. */
function signature(card) {
    return JSON.stringify(card, (k, v) => (k == "uid" || k == "deckUid" || k == "source" ? undefined : v));
}

function makeMove(sim, move) {
    const ctx = sim.ctx;
    const card = ctx.Game.p1.inventory[move.uid];
    if (!card) return false;
    const index = ctx.indexOfCard("p1", card);
    ctx.selectedUids = [];
    ctx.pendingHeal = null;
    const el = ctx.document.getElementById("c" + (index + 1));
    let r;
    if (move.target != null) r = ctx.useCard(el, null, null, move.target, move.side ?? "p1");
    else r = ctx.useCard(el);
    sim.drain();
    return r !== false;
}

function canDraw(ctx) {
    const p1 = ctx.Game.p1;
    return p1.mana >= ctx.drawCost("p1") && !ctx.reloading && ctx.drawableKeys(p1).length > 0 && ctx.grid("p1").length < GRID_LIMIT;
}
function draw(sim) {
    const ctx = sim.ctx;
    ctx.payDraw("p1");
    ctx.drawNextCard("p1");
    ctx.update();
    sim.drain();
}

const WIN_VALUE = 1e6;
/** Board value after fn runs (Infinity-like for a win, minus for a loss, -Infinity if the move failed). The battle is rewound after. */
function tryOut(sim, snap, fn) {
    const realCounts = sim.counts;
    sim.trial = true;
    sim.counts = { calls: 0, uses: {} }; // trial uses don't count (but a runaway on a trial still stops)
    let value;
    try {
        value = fn() === false ? -Infinity : sim.over == 1 ? WIN_VALUE : sim.over == 2 ? -WIN_VALUE : boardValue(sim.ctx);
    } catch (e) {
        if (e.constructor?.name == "RunawayError") throw e; // a loop on the trial is a loop for real
        value = -Infinity;
    }
    sim.restore(snap);
    sim.counts = realCounts;
    sim.trial = false;
    return value;
}
/** Ends the turn and plays the enemy's (used inside tryOut). */
function enemyTurn(sim) {
    sim.ctx.oppTurn();
    sim.drain();
}

/**
 * Plays your whole turn (stops early if the battle ends).
 * 1. Make the move with the best immediate score, if any scores above 0.
 * 2. Otherwise draw, if it can.
 * 3. Otherwise, for each move left (block, traps, poison, set-ups: value that shows up later), play the enemy's next turn
 *    after it, and make it if that ends better than ending the turn now.
 */
function playTurn(sim, opts = {}) {
    const ctx = sim.ctx;
    for (let step = 0; step < MAX_ACTIONS && !sim.over; step++) {
        const moves = candidateMoves(ctx, sim.abilities);
        if (moves.length == 0 && !canDraw(ctx)) break;
        const snap = sim.snapshot();
        const before = boardValue(ctx);
        let best = null;
        const later = []; // moves that are possible but score 0 or less right now
        for (const move of moves) {
            const value = tryOut(sim, snap, () => makeMove(sim, move));
            const score = value - before;
            if (opts.debug) opts.debug(ctx.Game.p1.inventory[move.uid]?.name, move.target, score, ctx.Game.p1.mana);
            if (score > (best?.score ?? 0)) best = { move, score };
            else if (score > -Infinity) later.push(move);
        }
        if (best) { makeMove(sim, best.move); continue; }
        if (canDraw(ctx)) { draw(sim); continue; }
        if (later.length == 0) break;
        const endNow = tryOut(sim, snap, () => enemyTurn(sim));
        let bestLater = null;
        for (const move of later) {
            const value = tryOut(sim, snap, () => { if (!makeMove(sim, move)) return false; if (!sim.over) enemyTurn(sim); });
            if (opts.debug) opts.debug(ctx.Game.p1.inventory[move.uid]?.name, move.target, "after enemy turn: " + (value - endNow), ctx.Game.p1.mana);
            if (value - endNow > (bestLater?.gain ?? LATER_MIN_GAIN)) bestLater = { move, gain: value - endNow };
        }
        if (!bestLater) break;
        makeMove(sim, bestLater.move);
    }
}

module.exports = { playTurn, boardValue, WEIGHTS };
