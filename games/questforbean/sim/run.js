#!/usr/bin/env node
// Quest for Bean balance simulator. Run from games/questforbean:  node sim/run.js <command> [options]
// See sim/README.md for what each experiment answers and how to read it.
"use strict";
const fs = require("fs");
const path = require("path");
const { runJobs } = require("./pool.js");
const { createGame } = require("./headless.js");
const { enemiesByAct } = require("./acts.js");
const { BASELINE, BASELINE_SWAP_INDEX, BASELINE_ENEMIES, ARCHETYPES } = require("./decks.js");

const OUT_DIR = path.join(__dirname, "out");

// ---------- options ----------
function parseArgs(argv) {
    const [cmd = "help", ...rest] = argv;
    const opts = {};
    for (let i = 0; i < rest.length; i++) {
        const a = rest[i];
        if (!a.startsWith("--")) continue;
        const key = a.slice(2);
        const next = rest[i + 1];
        if (next == null || next.startsWith("--")) opts[key] = true;
        else { opts[key] = next; i++; }
    }
    return { cmd, opts };
}
const list = (v) => (v == null || v === true ? null : String(v).split(",").map((s) => s.trim()).filter(Boolean));
const num = (v, d) => (v == null || v === true ? d : Number(v));

// ---------- game data (read once in the main thread) ----------
let gameData = null;
function data() {
    if (gameData) return gameData;
    const { ctx } = createGame();
    const acts = enemiesByAct(ctx);
    const pool = Object.keys(ctx.cardRarity).filter((k) => ctx.shopcards[k] && ctx.shopcards[k].type != "Sentinel");
    // display names, cut to 24 characters; enemies that share a name get their key added ("Marco, the Engineer (marcounguarded)")
    const counts = {};
    Object.values(ctx.enemies).forEach((e) => (counts[e.formal] = (counts[e.formal] ?? 0) + 1));
    const cut = (t) => (t.length > 24 ? t.slice(0, 23) + "…" : t);
    const formal = (k) => {
        if (ctx.shopcards[k]) return cut(ctx.shopcards[k].formal ?? k);
        const e = ctx.enemies[k];
        if (!e) return k;
        return counts[e.formal] > 1 ? `${cut(e.formal)} (${k})` : cut(e.formal);
    };
    const unique = new Set(Object.keys(ctx.shopcards).filter((k) => ctx.shopcards[k].unique));
    gameData = { ctx, acts, pool, formal, unique, enemies: Object.keys(ctx.enemies) };
    return gameData;
}
function actList(opts) {
    const { acts } = data();
    const chosen = list(opts.acts);
    return Object.keys(acts).filter((a) => a != "other" && acts[a].length > 0 && (!chosen || chosen.includes(a)));
}

// ---------- stats ----------
const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN);
function meanSE(xs) {
    const n = xs.length;
    if (n < 2) return { mean: mean(xs), se: NaN, n };
    const m = mean(xs);
    const v = xs.reduce((s, x) => s + (x - m) ** 2, 0) / (n - 1);
    return { mean: m, se: Math.sqrt(v / n), n };
}
/** Win rate, perf, turns (wins only), health lost for a list of results (errors left out). */
function summarize(results) {
    const ok = results.filter((r) => r && r.outcome != "error");
    const wins = ok.filter((r) => r.win);
    return {
        n: ok.length,
        errors: results.length - ok.length,
        win: ok.length ? wins.length / ok.length : NaN,
        perf: mean(ok.map((r) => r.perf)),
        turns: mean(wins.map((r) => r.turns)),
        lost: mean(ok.map((r) => r.healthLost)),
    };
}
const pct = (x, d = 0) => (Number.isFinite(x) ? (x * 100).toFixed(d) + "%" : "–");
const sgn = (x, d = 1, mult = 1) => (Number.isFinite(x) ? (x >= 0 ? "+" : "") + (x * mult).toFixed(d) : "–");
const fix = (x, d = 1) => (Number.isFinite(x) ? x.toFixed(d) : "–");

function table(headers, rows, align = []) {
    const cells = [headers, ...rows].map((r) => r.map((c) => String(c)));
    const w = headers.map((_, i) => Math.max(...cells.map((r) => r[i].length)));
    const line = (r) => "| " + r.map((c, i) => (align[i] == "l" ? c.padEnd(w[i]) : c.padStart(w[i]))).join(" | ") + " |";
    const sep = "|" + w.map((x, i) => (align[i] == "l" ? ":" + "-".repeat(x + 1) : "-".repeat(x + 1) + ":")).join("|") + "|";
    return [line(cells[0]), sep, ...cells.slice(1).map(line)].join("\n");
}
function save(name, obj, csvRows) {
    fs.mkdirSync(OUT_DIR, { recursive: true });
    fs.writeFileSync(path.join(OUT_DIR, name + ".json"), JSON.stringify(obj, null, 1));
    if (csvRows) fs.writeFileSync(path.join(OUT_DIR, name + ".csv"), csvRows.map((r) => r.map((c) => (/[",\n]/.test(String(c)) ? `"${String(c).replace(/"/g, '""')}"` : c)).join(",")).join("\n"));
    console.log(`\nSaved sim/out/${name}.json${csvRows ? " and .csv" : ""}`);
}
const seedFor = (base, i) => (base * 1000003 + i * 7919) >>> 0;

// ---------- Experiment 4: extreme battles, collected from every experiment ----------
function reportFlags(name, jobs, results) {
    const flagged = [], errors = {};
    results.forEach((r, i) => {
        if (!r) return;
        const job = jobs[i];
        const repro = `node sim/run.js battle --enemy ${job.enemy} --seed ${job.seed} --deck ${job.deck.join(",")}${job.character ? " --character " + job.character : ""}`;
        if (r.outcome == "error" && !r.flags.includes("runaway")) {
            const key = r.error;
            (errors[key] ??= { n: 0, stack: r.stack, repro }).n++;
        }
        if (r.flags.length) flagged.push({ flags: r.flags, enemy: job.enemy, deck: job.deck, seed: job.seed, maxDamageTurn: r.maxDamageTurn, maxUsesTurn: r.maxUsesTurn, turns: r.turns, error: r.error, repro });
    });
    const byFlag = {};
    flagged.forEach((f) => f.flags.forEach((x) => (byFlag[x] = (byFlag[x] ?? 0) + 1)));
    console.log(`\n## Extreme battles (Experiment 4)\n`);
    if (!flagged.length) console.log("None: no turn over 500 damage, no fight of 50+ turns, no card used 20 times in a turn, no runaway loop.");
    else {
        console.log(table(["flag", "battles"], Object.entries(byFlag).sort((a, b) => b[1] - a[1]), ["l"]));
        const worst = flagged.slice().sort((a, b) => b.maxDamageTurn - a.maxDamageTurn || b.maxUsesTurn.n - a.maxUsesTurn.n).slice(0, 8);
        console.log("\nWorst examples (rerun one with its command to watch it):");
        worst.forEach((f) => console.log(`- ${f.flags.join(", ")}: ${f.maxDamageTurn} dmg in a turn, ${f.maxUsesTurn.key} ×${f.maxUsesTurn.n} in a turn, ${f.turns} turns${f.error ? " — " + f.error : ""}\n  ${f.repro}`));
    }
    const errList = Object.entries(errors).sort((a, b) => b[1].n - a[1].n);
    if (errList.length) {
        console.log(`\n## Game errors (battles that threw)\n`);
        errList.slice(0, 10).forEach(([msg, e]) => console.log(`- ×${e.n} ${msg}\n  ${e.stack ?? ""}\n  ${e.repro}`));
    }
    save(name + "-flags", { byFlag, flagged, errors });
}

// ---------- commands ----------
async function cmdBattle(opts) {
    const deck = list(opts.deck) ?? BASELINE;
    const job = { deck, enemy: opts.enemy ?? "goldslime", seed: num(opts.seed, 1), character: opts.character, relics: list(opts.relics) ?? [] };
    const { createSim, runBattle } = require("./battle.js");
    const sim = createSim();
    if (opts.log) {
        // print every card use as it happens
        const useCardNow = sim.ctx.useCardNow;
        sim.ctx.useCardNow = function (...args) {
            const side = args[1] == true ? "enemy" : "you";
            const index = args[0] != null ? Number(String(args[0].getAttribute("id")).replace("c", "")) - 1 : args[2];
            const card = sim.ctx.cardAt(args[1] == true ? "p2" : "p1", index);
            const r = useCardNow.apply(this, args);
            if (sim.counts && !sim.trial && card) console.log(`  ${side.padEnd(5)} ${card.formal ?? card.name}  → you ${Math.round(sim.ctx.Game.p1.health)}hp ${Math.round(sim.ctx.Game.p1.mana)} mana, enemy ${Math.round(sim.ctx.Game.p2.health)}hp, board ${sim.ctx.grid("p1").length} v ${sim.ctx.grid("p2").length}`);
            return r;
        };
    }
    if (opts.log) {
        // turn markers
        const oppTurn = sim.ctx.oppTurn;
        let n = 0;
        sim.ctx.oppTurn = function (...a) { console.log(`-- enemy turn ${++n}`); return oppTurn.apply(this, a); };
        console.log("-- your turn 1");
        const playerTurn = sim.ctx.playerTurn;
        sim.ctx.playerTurn = function (...a) { const r = playerTurn.apply(this, a); if (sim.ctx.turn == 1) console.log(`-- your turn ${n + 1}`); return r; };
    }
    const r = runBattle(sim, job);
    console.log(JSON.stringify({ job, result: r }, null, 1));
}

async function cmdSingle(opts) {
    const { pool, formal } = data();
    const runs = num(opts.runs, 300);
    const base = list(opts.baseline) ?? BASELINE;
    const swap = num(opts.swap, BASELINE_SWAP_INDEX);
    const enemies = list(opts.enemies) ?? BASELINE_ENEMIES;
    const cards = list(opts.cards) ?? pool;
    const seed = num(opts.seed, 1);
    const character = opts.character;
    const variants = [{ card: null, deck: base }, ...cards.map((c) => ({ card: c, deck: base.map((x, i) => (i == swap ? c : x)) }))];
    // the same seeds and enemies for every variant, so differences come from the card (paired comparison)
    const jobs = [];
    variants.forEach((v) => { for (let i = 0; i < runs; i++) jobs.push({ deck: v.deck, enemy: enemies[i % enemies.length], seed: seedFor(seed, i), character, relics: list(opts.relics) ?? [] }); });
    console.log(`# Experiment 1: one card at a time\n\nBaseline: ${base.join(", ")} (slot ${swap + 1} swapped). Enemies: ${enemies.join(", ")}. ${runs} battles per card, ${jobs.length} in all.\n`);
    const results = await runJobs(jobs, { workers: num(opts.workers) || undefined, label: "single" });
    const at = (vi) => results.slice(vi * runs, (vi + 1) * runs);
    const baseRes = at(0);
    const b = summarize(baseRes);
    console.log(`Baseline: win ${pct(b.win, 1)}, perf ${fix(b.perf, 3)}, turns to win ${fix(b.turns)}, health lost ${fix(b.lost, 0)}${b.errors ? `, ${b.errors} errors` : ""}\n`);
    const rows = variants.slice(1).map((v, k) => {
        const res = at(k + 1);
        const s = summarize(res);
        const diffs = [];
        res.forEach((r, i) => { if (r.perf != null && baseRes[i].perf != null) diffs.push(r.perf - baseRes[i].perf); });
        const d = meanSE(diffs);
        const perEnemy = {};
        enemies.forEach((e) => {
            const idx = res.map((r, i) => i).filter((i) => i % enemies.length == enemies.indexOf(e));
            perEnemy[e] = summarize(idx.map((i) => res[i])).win - summarize(idx.map((i) => baseRes[i])).win;
        });
        return { card: v.card, name: formal(v.card), ...s, dWin: s.win - b.win, dPerf: d.mean, se: d.se, dTurns: s.turns - b.turns, dLost: s.lost - b.lost, perEnemy };
    }).sort((x, y) => y.dPerf - x.dPerf);
    const show = (r) => [r.name, sgn(r.dPerf, 3), "±" + fix(2 * r.se, 3), sgn(r.dWin, 1, 100), sgn(r.dTurns), sgn(r.dLost, 0), r.errors || ""];
    const head = ["card", "Δperf", "2·SE", "Δwin pts", "Δturns", "Δhealth lost", "errors"];
    const align = ["l"];
    console.log(`\n## Ranked by Δperf (change vs baseline; perf is 0–0.5 for a loss by enemy health removed, 0.5–1 for a win by health kept)\n`);
    console.log(table(head, rows.map(show), align));
    console.log(`\n## Top 10 (balance targets: too strong?)\n`);
    console.log(table(head, rows.slice(0, 10).map(show), align));
    console.log(`\n## Bottom 10 (balance targets: too weak?)\n`);
    console.log(table(head, rows.slice(-10).reverse().map(show), align));
    console.log(`\nA Δ smaller than its 2·SE is noise.`);
    save("single", { baseline: { deck: base, swap, enemies, runs, ...b }, cards: rows },
        [["card", "name", "dPerf", "se", "dWin", "dTurns", "dLost", "win", "perf", "turns", "lost", "errors", ...enemies.map((e) => "dWin_" + e)],
            ...rows.map((r) => [r.card, r.name, r.dPerf, r.se, r.dWin, r.dTurns, r.dLost, r.win, r.perf, r.turns, r.lost, r.errors, ...enemies.map((e) => r.perEnemy[e])])]);
    reportFlags("single", jobs, results);
}

function archetypeList(opts) {
    const chosen = list(opts.decks);
    return Object.entries(ARCHETYPES).filter(([k]) => !chosen || chosen.includes(k));
}

async function cmdArchetypes(opts) {
    const { acts } = data();
    const runs = num(opts.runs, 30); // per archetype per enemy
    const seed = num(opts.seed, 1);
    const archs = archetypeList(opts);
    const actKeys = actList(opts);
    const jobs = [];
    for (const [name, a] of archs) for (const act of actKeys) for (const enemy of acts[act]) for (let i = 0; i < runs; i++) {
        jobs.push({ arch: name, act, deck: a.deck, character: a.character, relics: a.relics, enemy, seed: seedFor(seed, i) });
    }
    console.log(`# Experiment 2: archetype decks\n\n${archs.length} decks × every enemy of acts ${actKeys.join(", ")} × ${runs} battles = ${jobs.length} battles.\n`);
    const results = await runJobs(jobs, { workers: num(opts.workers) || undefined, label: "archetypes" });
    const rows = [], out = {};
    for (const [name] of archs) {
        out[name] = {};
        const row = [name];
        for (const act of actKeys) {
            const s = summarize(results.filter((r, i) => jobs[i].arch == name && jobs[i].act == act));
            out[name][act] = s;
            row.push(pct(s.win), fix(s.perf, 2), fix(s.lost, 0));
        }
        rows.push(row);
    }
    const head = ["deck", ...actKeys.flatMap((a) => [`act ${a} win`, "perf", "hp lost"])];
    console.log(table(head, rows, ["l"]));
    // outliers: an archetype far above or below the others in an act
    console.log("");
    for (const act of actKeys) {
        const perfs = archs.map(([n]) => [n, out[n][act].perf]).filter(([n]) => n != "starter");
        const m = mean(perfs.map((p) => p[1]));
        perfs.forEach(([n, p]) => {
            if (p > m + 0.15) console.log(`- act ${act}: ${n} is far ahead (perf ${fix(p, 2)} vs average ${fix(m, 2)})`);
            if (p < m - 0.15) console.log(`- act ${act}: ${n} is far behind (perf ${fix(p, 2)} vs average ${fix(m, 2)})`);
        });
    }
    save("archetypes", out, [["deck", "act", "win", "perf", "turns", "lost", "n", "errors"], ...Object.entries(out).flatMap(([n, a]) => Object.entries(a).map(([act, s]) => [n, act, s.win, s.perf, s.turns, s.lost, s.n, s.errors]))]);
    reportFlags("archetypes", jobs, results);
}

async function cmdEnemies(opts) {
    const { acts, formal } = data();
    const runs = num(opts.runs, 15); // per archetype per enemy
    const seed = num(opts.seed, 1);
    const archs = archetypeList(opts).filter(([n]) => n != "starter");
    const actKeys = actList(opts);
    const enemies = actKeys.flatMap((act) => acts[act].map((e) => ({ act, enemy: e })));
    const jobs = [];
    for (const { act, enemy } of enemies) for (const [name, a] of archs) for (let i = 0; i < runs; i++) {
        jobs.push({ act, arch: name, deck: a.deck, character: a.character, relics: a.relics, enemy, seed: seedFor(seed, i) });
    }
    console.log(`# Enemy difficulty curve\n\n${archs.length} archetype decks × ${enemies.length} enemies × ${runs} battles = ${jobs.length} battles. Enemies in data order within each act.\n`);
    const results = await runJobs(jobs, { workers: num(opts.workers) || undefined, label: "enemies" });
    const stats = enemies.map(({ act, enemy }) => ({ act, enemy, ...summarize(results.filter((r, i) => jobs[i].enemy == enemy)), tier: data().ctx.enemies[enemy].tier }));
    const maxLost = Math.max(...stats.map((s) => s.lost));
    const rows = [];
    for (const act of actKeys) {
        const inAct = stats.filter((s) => s.act == act);
        const sorted = inAct.map((s) => s.lost).sort((a, b) => a - b);
        const median = sorted[Math.floor(sorted.length / 2)];
        inAct.forEach((s) => {
            s.note = s.lost > median * 1.5 && s.lost - median > 30 ? "spike" : s.lost < median * 0.5 ? "easy" : "";
            const bar = "█".repeat(Math.round((s.lost / maxLost) * 30));
            rows.push([act, formal(s.enemy), s.tier, pct(s.win), fix(s.lost, 0), fix(s.turns), bar, s.note]);
        });
    }
    console.log(table(["act", "enemy", "tier", "win", "hp lost", "turns", "health lost per fight", "note"], rows, ["l", "l", "l", "r", "r", "r", "l", "l"]));
    console.log(`\nspike = health lost over 1.5× the act's median; easy = under half of it.`);
    save("enemies", stats, [["act", "enemy", "tier", "win", "lost", "turns", "perf", "n", "errors", "note"], ...stats.map((s) => [s.act, s.enemy, s.tier, s.win, s.lost, s.turns, s.perf, s.n, s.errors, s.note])]);
    reportFlags("enemies", jobs, results);
}

/** Random decks for experiments 3 and 4: distinct cards from the pool, at most one of each Unique. */
function randomDecks(n, { size, minSize, maxSize, seed, pool }) {
    const { makeRng } = require("./headless.js");
    const rng = makeRng(seed);
    const decks = [];
    for (let d = 0; d < n; d++) {
        const k = size ?? minSize + Math.floor(rng.next() * (maxSize - minSize + 1));
        const bag = pool.slice();
        const deck = [];
        while (deck.length < k && bag.length) deck.push(bag.splice(Math.floor(rng.next() * bag.length), 1)[0]);
        decks.push(deck);
    }
    return decks;
}

async function cmdRandom(opts) {
    const { acts, pool, formal } = data();
    const nDecks = num(opts.decks, 4000);
    const seed = num(opts.seed, 1);
    const actKeys = actList(opts);
    const enemies = list(opts.enemies) ?? actKeys.flatMap((a) => acts[a]);
    const cardPool = list(opts.pool) ?? pool;
    const decks = randomDecks(nDecks, { size: opts.size ? num(opts.size) : undefined, minSize: 6, maxSize: 10, seed, pool: cardPool });
    const jobs = decks.map((deck, i) => ({ deck, enemy: enemies[i % enemies.length], seed: seedFor(seed, i), relics: list(opts.relics) ?? [] }));
    console.log(`# Experiment 3: random decks\n\n${nDecks} random decks of 6–10 distinct cards, one battle each, enemies rotating through ${enemies.length} enemies (acts ${actKeys.join(", ")}).\n`);
    const results = await runJobs(jobs, { workers: num(opts.workers) || undefined, label: "random" });
    const ok = results.map((r, i) => ({ r, deck: jobs[i].deck })).filter((x) => x.r.outcome != "error");
    const overall = mean(ok.map((x) => x.r.perf));
    const overallWin = mean(ok.map((x) => (x.r.win ? 1 : 0)));
    // per card: decks with it − decks without it
    const has = (x, c) => x.deck.includes(c);
    const cardStats = {};
    for (const c of cardPool) {
        const w = ok.filter((x) => has(x, c)), wo = ok.filter((x) => !has(x, c));
        cardStats[c] = { card: c, name: formal(c), n: w.length, dPerf: mean(w.map((x) => x.r.perf)) - mean(wo.map((x) => x.r.perf)), dWin: mean(w.map((x) => +x.r.win)) - mean(wo.map((x) => +x.r.win)), se: Math.sqrt((meanSE(w.map((x) => x.r.perf)).se ** 2) + (meanSE(wo.map((x) => x.r.perf)).se ** 2)) };
    }
    const cardRows = Object.values(cardStats).sort((a, b) => b.dPerf - a.dPerf);
    console.log(`Overall: win ${pct(overallWin, 1)}, perf ${fix(overall, 3)} over ${ok.length} battles.\n\n## Cards: decks with it − decks without it\n`);
    const showCard = (s) => [s.name, s.n, sgn(s.dPerf, 3), "±" + fix(2 * s.se, 3), sgn(s.dWin, 1, 100)];
    console.log(table(["card", "decks", "Δperf", "2·SE", "Δwin pts"], cardRows.map(showCard), ["l"]));
    // pairs: how much more two cards win together than each alone predicts
    const minPair = num(opts["min-pair"], 25);
    const pairs = new Map();
    for (const x of ok) {
        const d = [...new Set(x.deck)].sort();
        for (let i = 0; i < d.length; i++) for (let j = i + 1; j < d.length; j++) {
            const key = d[i] + "+" + d[j];
            const p = pairs.get(key) ?? { sum: 0, n: 0, wins: 0 };
            p.sum += x.r.perf; p.n++; p.wins += x.r.win ? 1 : 0;
            pairs.set(key, p);
        }
    }
    const pairRows = [];
    for (const [key, p] of pairs) {
        if (p.n < minPair) continue;
        const [a, b] = key.split("+");
        const expected = overall + cardStats[a].dPerf + cardStats[b].dPerf;
        pairRows.push({ a, b, n: p.n, perf: p.sum / p.n, expected, lift: p.sum / p.n - expected, win: p.wins / p.n });
    }
    pairRows.sort((x, y) => y.lift - x.lift);
    const showPair = (p) => [`${formal(p.a)} + ${formal(p.b)}`, p.n, fix(p.perf, 3), fix(p.expected, 3), sgn(p.lift, 3), pct(p.win)];
    console.log(`\n## Strongest pairs (perf together − perf expected from each card alone; pairs in ${minPair}+ decks)\n`);
    console.log(table(["pair", "decks", "perf", "expected", "lift", "win"], pairRows.slice(0, 15).map(showPair), ["l"]));
    console.log(`\n## Anti-synergy pairs (worse together)\n`);
    console.log(table(["pair", "decks", "perf", "expected", "lift", "win"], pairRows.slice(-8).reverse().map(showPair), ["l"]));
    console.log(`\nPair lifts are noisy: check a strong one with  node sim/run.js single --baseline <deck with both> ...`);
    save("random", { overall, overallWin, cards: cardRows, pairs: pairRows },
        [["card", "name", "decks", "dPerf", "se", "dWin"], ...cardRows.map((s) => [s.card, s.name, s.n, s.dPerf, s.se, s.dWin])]);
    reportFlags("random", jobs, results);
}

async function cmdExploits(opts) {
    // big random decks against every enemy: the most chances for something extreme to happen
    const { acts, pool } = data();
    const nDecks = num(opts.decks, 2000);
    const seed = num(opts.seed, 7);
    const enemies = Object.values(acts).flat();
    const decks = randomDecks(nDecks, { minSize: 8, maxSize: 14, seed, pool: list(opts.pool) ?? pool });
    const jobs = decks.map((deck, i) => ({ deck, enemy: enemies[i % enemies.length], seed: seedFor(seed, i) }));
    console.log(`# Experiment 4: exploit hunting\n\n${nDecks} random decks of 8–14 cards against all ${enemies.length} enemies.`);
    const results = await runJobs(jobs, { workers: num(opts.workers) || undefined, label: "exploits" });
    reportFlags("exploits", jobs, results);
}

function help() {
    console.log(`Quest for Bean balance simulator (run from games/questforbean)

  node sim/run.js single      Experiment 1: swap each card into a baseline deck, rank by the change
      --runs 300  --baseline a,b,c  --swap 0  --enemies a,b  --cards a,b  --character nephew  --relics a,b
  node sim/run.js archetypes  Experiment 2: hand-built archetype decks (sim/decks.js) against each act
      --runs 30  --decks spearman,poison  --acts 1,2
  node sim/run.js random      Experiment 3: random decks; each card's win difference and the strongest pairs
      --decks 4000  --size 8  --acts 1  --enemies a,b  --min-pair 25
  node sim/run.js exploits    Experiment 4: big random decks against every enemy, extreme battles only
      --decks 2000
  node sim/run.js enemies     Difficulty curve: archetype decks against every enemy, act by act
      --runs 15  --acts 1,2
  node sim/run.js battle      One battle, for checking a result:  --deck a,b,c --enemy x --seed 1 [--log]
  node sim/run.js all         Every experiment with its defaults

  Every command: --seed N (same seed, same battles), --workers N (threads; default cores − 1).
  Results are printed and saved to sim/out/. Trust the comparisons, not the exact rates: the bot isn't a human.`);
}

async function main() {
    const { cmd, opts } = parseArgs(process.argv.slice(2));
    const commands = { battle: cmdBattle, single: cmdSingle, archetypes: cmdArchetypes, random: cmdRandom, exploits: cmdExploits, enemies: cmdEnemies };
    if (cmd == "all") {
        for (const c of ["archetypes", "enemies", "single", "random", "exploits"]) { await commands[c](opts); console.log("\n"); }
        return;
    }
    if (!commands[cmd]) return help();
    await commands[cmd](opts);
}
main().catch((e) => { console.error(e); process.exit(1); });
