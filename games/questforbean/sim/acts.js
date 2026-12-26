// Which enemies are fought in which act (part), read from data.js: locationplacing stages -> locations -> fights.
"use strict";

/** Enemy names a location fights (proceedspecial "fight|x", special fight {enemy}, startfight, variants...). */
function enemiesOfLocation(loc, enemies) {
    const found = new Set();
    (function scan(v, key) {
        if (typeof v == "string") {
            const m = v.match(/^fight\|(\w+)/);
            if (m && enemies[m[1]]) found.add(m[1]);
            if ((key == "enemy" || key == "startfight" || key == "fight") && enemies[v]) found.add(v);
            return;
        }
        if (v && typeof v == "object") for (const [k, x] of Object.entries(v)) scan(x, k);
    })(loc, "");
    return [...found];
}

/** Location names mentioned anywhere in a stage (sets, pools, "a,b" chains, choose tokens), plus their `then` follow-ups. */
function locationsOfStage(stage, ctx) {
    const { locations, eventPools } = ctx;
    const out = new Set();
    const add = (name) => {
        if (!locations[name] || out.has(name)) return;
        out.add(name);
        if (locations[name].then) add(locations[name].then);
    };
    (function scan(v) {
        if (typeof v == "string") {
            for (const part of v.split(/[,|:]/)) {
                add(part);
                if (eventPools[part]) scan(eventPools[part]);
            }
            return;
        }
        if (Array.isArray(v)) return v.forEach(scan);
        if (v && typeof v == "object") Object.values(v).forEach(scan);
    })(stage);
    return [...out];
}

/** {act number: [enemy names]} in data order, plus "other" for enemies placed in no act. */
function enemiesByAct(ctx) {
    const { locationplacing, locations, enemies } = ctx;
    const acts = {};
    const placed = new Set();
    for (const [part, def] of Object.entries(locationplacing)) {
        const list = new Set();
        for (const stage of Object.values(def.stages ?? {})) {
            for (const name of locationsOfStage(stage, ctx)) {
                for (const e of enemiesOfLocation(locations[name], enemies)) list.add(e);
            }
        }
        // keep the enemies table's order (roughly the run order)
        acts[part] = Object.keys(enemies).filter((e) => list.has(e) && !placed.has(e));
        acts[part].forEach((e) => placed.add(e));
    }
    acts.other = Object.keys(enemies).filter((e) => !placed.has(e));
    return acts;
}

module.exports = { enemiesByAct, locationsOfStage };
