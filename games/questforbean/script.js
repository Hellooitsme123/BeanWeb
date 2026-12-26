/** 1 in 100: the rare menu background. */
function pickMenuBackground() {
    if (randNum(1,100) == 100) byId("menu").style.backgroundImage = "url('img/background/background2.png')";
}
// battle
var p1txt = byId("p1");
var p2txt = byId("p2");
var gametitle = byId("gametitle");
var battletitle = byId("battletitle");
var turnbtn = byId("turn");
var modebtn = byId("mode");
var modetext = byId("curmode");
// -- RUN STATE (Phase 6) --
// Everything that belongs to one run (besides the player, Game.p1) lives in Run. Save/load stores Run whole, and a new
// run is `Run = newRun()`. Add new run-wide state HERE, not as a loose global, and it is saved automatically.
// Each field is also a global name (getter/setter below), so code can keep writing `curlocationindex` or `locationsarr = ...`.
function newRun() {
    return {
        startmod: undefined,                // character
        currentmode: "Normal",              // difficulty
        customtype: "",                     // custom challenge
        locationsarr: [],                   // the stops of the current stage
        curlocationindex: 0,
        curlocationpart: 1,
        curlocationstage: "adventureStart",
        stageReturns: {},                   // where side stages return to, by "part.stage"
        shopRerollAt: null,                 // curStopKey() of the shop whose reroll was used
        shopFreeRerollAt: null,             // curStopKey() of the shop whose Quincy's Orb free reroll was used
        battleRewards: null,                // the last win's drops (rollBattleRewards), shown at the next stop until you leave it
        dropPity: {card: 0},                // card drop chance added since the last card drop (balanceRules.drops)
        treasure: 0,                        // treasure meter: % chance of an item drop, spent by what drops (rollItemDrop)
        relicChosenAt: null,                // curStopKey() of the stop where the boss relic was taken
        cardPack: null,                     // the pack opened at a Card Packs stop: {at: curStopKey(), pack, offers: [names], picked}
        skipped: false,                     // the last stop was skipped (the next one may show its alt text)
        skippedAlt: false,
        flags: {},                          // what happened this run (setFlag/hasFlag; "visited:<loc>" is set on every stop)
        usedEvents: [],                     // pool entries already rolled this run (rollPool: no repeats)
        journal: [],                        // Phase 7.12: discoveries written down this run ({title, text, at})
        storyLog: [],                       // Phase 7.12: each stop's story as it was read ({title, text})
        fightFraming: null,                 // Phase 7.14: how you set up this stop's fight ({at: curStopKey(), name}; balanceRules.fightFraming)
        laterFramings: [],                  // fight setups waiting for a named stop further on ({at: "loc:<name>", name})
    };
}
var Run = newRun();
Object.keys(Run).forEach((name) => Object.defineProperty(globalThis,name,{get: () => Run[name], set: (v) => { Run[name] = v; }, configurable: true}));
var whichturn = byId("whichturn");
var drawbtn = byId("draw");
var discardbtn = byId("discard");
var selectedUids = []; // selected board cards, by uid (selectedCards gives their current slot ids)
/** Selected cards as slot ids ("c2", "o1"), worked out from their uids, so a selection follows its card when the board shifts. */
Object.defineProperty(globalThis,"selectedCards",{
    get: () => selectedUids.map(slotIdOf).filter(Boolean).sort(compareSlotIds),
    set: (ids) => { selectedUids = [...new Set((ids ?? []).map(uidOfSlot).filter(Boolean))]; },
    configurable: true,
});
/** The slot id ("c1".."cN" for you, "o1".."oN" for the enemy) a card is in right now, or null. */
function slotIdOf(uid) {
    for (let [side,prefix] of [["p1","c"],["p2","o"]]) {
        let i = grid(side).findIndex((c) => c.uid == uid);
        if (i >= 0) return prefix+(i+1);
    }
    return null;
}
/** The uid of the card in a slot id, or null. */
function uidOfSlot(id) {
    let side = {c: "p1", o: "p2"}[String(id)[0]];
    return side ? cardAt(side,Number(String(id).slice(1))-1)?.uid ?? null : null;
}
/** Your slots first, then the enemy's, each front to back. */
function compareSlotIds(a,b) {
    return a[0] == b[0] ? Number(a.slice(1)) - Number(b.slice(1)) : (a[0] == "c" ? -1 : 1);
}
var turns = 0;
var unselectbtn = byId("endselect");
var eventText = byId("battle-event");
var eventTextDisplayTimeout;
var p1table = byId("cards");
var p2table = byId("oppcards");
var consumabletable = byId("consumables");
// menu
var playbtn = byId("play");
var menuscreen = byId("menu");
var backgroundscreen = byId("background");
var modescreen = byId("modes");
var startmodsscreen = byId("startingmods");
var characterselectscreen = byId("character-select");
var selectedCharacter = null; // character-select: the tile clicked (details stay on it when the mouse leaves)
var adventurescreen = byId("adventure");
var curvolume = 0.4;
var gamescreen = byId("game");
var sob = 1; // start or battle? 1 = start | 2 = battle
var ultrawrap = byId("ultrawrapper");
var ultrawrapimg= byId("ultrawrapperimg");
var invspecial = byId("inventoryspecialtext");
// adventure screen
var curloctxt = byId("curloc");
var curlocdesctxt = byId("curlocdesc");
//main, specials
var loretxt = byId("loretext");
var proceedtxt = byId("proceed");
var proceeddesc = byId("proceeddesc");
var travelbtn = byId("travel");
var focusedSpecial = null;
// offers
var offerwrapper = byId("offer-wrapper");
var cardoffer = byId("cardoffer");
var offeredCard = {};
var relicoffer = byId("relicoffer");
var offeredRelic = "";
var statsdiv = byId("plrstats");
var inventorydiv = byId("plrinventory");
var relicdiv = byId("plrrelics"); //
var itemdiv = byId("plritems");
var speciallock = false;
var speciallock2 = false;
var curspecials = {};
var alttravelbtn = byId("alttravel");
var textfinished = false;
var currenttext = "";
var currenttextnum = 0;
var rerolls = 0;
var freeRerolls = 0; // Quincy's Orb: free rerolls left at this stop's reward (used before the paid ones)
var rerolled = false;
// new run vars
var unlocksLoaded = false;
// CARD MODES
var cardmode = 1; // 1 == use, 2 == select;
var togglecardmode = byId("togglecardmode");
var customselect = byId("customoptions");
var deathmode = "";
var deathModeLevel = 0;
const DEATH_MODE_START = 12; // turns (each side's turn counts), so 6 rounds
const DEATH_MODE_EVERY = 4;  // a new level every 2 rounds
const DEATH_MODE_ATK = 0.1;  // +10% enemy atk per level
// -- CARD IDENTITY --
// Every card object gets a uid when it's created (deck add, grid draw, summon, clone).
// A card drawn from the deck onto the grid gets its own uid and remembers the deck card in deckUid.
// Not crypto.randomUUID(): that fails outside HTTPS/localhost. Save nextUid if save/load is added.
var nextUid = 1;
function newUid() {
    return "c" + nextUid++;
}
/** Keys of battle-deck cards that can still be drawn (not exhausted or disabled this battle, not a uniqueinventory card already on the board). */
function drawableKeys(plr) {
    return Object.keys(plr.battledeck).filter((k) => !plr.battledeck[k].exhausted && !heldUnique(plr,k));
}
/** uniqueinventory: while a card of that name is on its owner's board, no other copy can be drawn. It's back in the pool once that card leaves. */
function heldUnique(plr,key) {
    let entry = plr.battledeck?.[key];
    return !!entry?.uniqueinventory && Object.values(plr.inventory ?? {}).some((c) => c.name == entry.name);
}
/** A uniqueinventory card reached the board: its other copies leave the rest of the draw order and the queue (the "Next Card" preview stays honest). */
function uniqueLeavesPool(plr,name) {
    let held = (k) => plr.battledeck?.[k]?.name == name;
    if (plr.drawarr) plr.drawarr = [...plr.drawarr.slice(0,plr.drawarrindex), ...plr.drawarr.slice(plr.drawarrindex).filter((k) => !held(k))];
    if (plr.queuearr) plr.queuearr = plr.queuearr.filter((k) => !held(k));
    if (plr == p1 && plr.drawarr && !reloading) showNextCard();
}
/** The "Next Card" line under your board; after Drawback, the rest of the draw pile in order too. */
function showNextCard() {
    if (!p1.drawarr) return;
    let next = p1.drawarr[p1.drawarrindex];
    let html = "Next Card: "+(next ?? "reshuffling");
    if (p1.drawRevealed) {
        let pile = p1.drawarr.slice(p1.drawarrindex).map((k) => p1.battledeck[k]?.formal ?? k);
        html += `<br><span class="draw-reveal">Draw pile: ${pile.join(" → ") || "empty"}</span>`;
    }
    battletext.innerHTML = html;
}
/** The drawable part of a battle deck, as an object (for randKey). */
function drawableDeck(plr) {
    let obj = {};
    drawableKeys(plr).forEach((k) => obj[k] = plr.battledeck[k]);
    return obj;
}
/** Takes a card out of this battle's draw pool. The entry stays, so references to it keep working. */
function exhaustCard(plr,key) {
    if (plr.battledeck[key]) {
        plr.battledeck[key].exhausted = true;
    }
}
/** Fresh player state. Used for the first run and for RESTART so both stay in sync. */
function newPlayer() {
    return {
        managain: 5,
        maxdiscards: 1,
        maxhealth: 300,
        coins: 20,
        startingmana: 10,
        mods: [],
        effects: {},
        skills: [],
        // -- BATTLE STATS
        health: 300,
        mana: 10,
        discards: 1,
        inventory: {},
        order: [], // grid cards front to back, by uid
        items: {},
        deck: {},
        battledeck: {},
        relics: {},
        drawarr: [],
        drawarrindex: 0,
        // -- EVENT STATS
        agility: 0,
    };
}
var Game = {
    p1: newPlayer(),
    p2: {
        managain: 5,
        maxdiscards: 1,
        // battlestats
        health: 300,
        mana: 10,
        discards: 1,
        inventory: {},
        order: [], // grid cards front to back, by uid
        deck: {},
        battledeck: {},
        mods: [],
        effects: {},
    },
};
var turn = 1; // 1 = player's turn, 2 = opponent's turn

/* COOL LANGUAGE:

randKey(cards)[??WHERE@return.obtainable!=false~~];

*/
var importantoknowledgo = ["The select mode allows you to do more strategic moves.","Spearmen's lives are not worthless. They will get angered once destroyed enough..","Energy capsule gives charger multiplied damage.","Donating 100 or more coins to Greg might cause him to join your side.","The watch is not useless. Maybe buy it more.."];

// GET SOUNDS

function countDebounce() {
    debouncetimer++;
}
var debouncetimer = 0;
var debounceInterval = window.setInterval(countDebounce,10);
var aimode = 1;
// p1/p2 always point at the current Game.p1/Game.p2 (Game.p2 is replaced every battle, Game.p1 on restart),
// so a timer or closure can't end up holding last battle's player object.
Object.defineProperty(globalThis,"p1",{get: () => Game.p1, set: (v) => { Game.p1 = v; }, configurable: true});
Object.defineProperty(globalThis,"p2",{get: () => Game.p2, set: (v) => { Game.p2 = v; }, configurable: true});
var opptries = 0;
var oppturndone = false;
var blockoppturn = false;
var blockturnover = false;
var playerpower = 0;
var powertxt = byId("playerpower");
var embtnWrap = byId("event-modal-btn-wrapper");
var embtn = byId("event-modal-btn");
var emtitle = byId("event-modal-tab1-header");
var magnify_on = false;
var loadedUnlocks = "";
var currentUnlocks = "";
function randItem(arr) {
    return arr[Math.floor(Math.random()*arr.length)];
}
// locationplacing (the stages and their stop order) and keywords now live in data.js, so tools like docs/atlas.html can read them
// TODO: VERY IMPORTANT! SWAPPING CURLOCATIONSTAGE.
// curlocationstage is now the stage like 1.adventureStart
// curlocationpart is now 1, 2, etc. like Coda
var curlocation;

/**
 * Rolls the location list for one stage: resolves keywords (mysteryloc, anyshops...)
 * to a random pick, expands "a,b" entries, and drops "none".
 * Object entries (data-driven variety; pools are data.js eventPools or inline arrays):
 *   {gap: pool, count: n | [min,max]}    n stops rolled from the pool (default 1)
 *   {shuffle: [locs], keep: n}           n of the listed stops, in random order (default all)
 *   {choose: pool, options: n, via: loc} the player picks 1 of n rolled stops at a crossroads (see chooseToken)
 * @returns {String[]} location names in order
 */
function buildLocationSequence(part, stage) {
    let zestage = locationplacing[part].stages[stage];
    let seq = [];
    for (let i = 0; i < zestage.set.length && i < 100; i++) {
        let entry = zestage.set[i];
        let picks = typeof entry == "string" ? [entry] : resolveStageEntry(entry,zestage);
        picks.forEach((zeloc) => seq.push(...expandStageEntry(zeloc,zestage)));
    }
    return seq;
}
/** One string entry of a stage: a keyword slot becomes its random pick, "a,b" becomes [a, b], "none" becomes []. */
function expandStageEntry(zeloc,zestage) {
    if (zeloc.startsWith("choose:")) return [zeloc];
    if (arrHas(keywords,zeloc)) {
        zeloc = randItem(zestage[zeloc]);
    }
    return zeloc.split(",").map((n) => arrHas(keywords,n) ? randItem(zestage[n]) : n).filter((n) => n != "none");
}
/** An object entry of a stage ({gap}, {shuffle}, {choose}) as a list of string entries. */
function resolveStageEntry(entry,zestage) {
    if (entry.gap != undefined) {
        let [min,max] = Array.isArray(entry.count) ? entry.count : [entry.count ?? 1, entry.count ?? 1];
        return rollPool(entry.gap,randNum(min,max));
    }
    if (entry.shuffle != undefined) return shuffle(entry.shuffle).slice(0,entry.keep ?? entry.shuffle.length);
    if (entry.choose != undefined) { // 2+ options: a crossroads; 1: that stop directly; 0: nothing
        let options = rollPool(entry.choose,entry.options ?? 2) // options get the same keyword/"none" expansion as other stops
            .map((opt) => expandStageEntry(opt,zestage).join(",")).filter((opt) => opt != "");
        return options.length > 1 ? [chooseToken(entry.via ?? "crossroads",options)] : options;
    }
    console.warn("buildLocationSequence: unknown stage entry",entry);
    return [];
}
/**
 * Up to n weighted picks from a pool, without replacement. Entries: "loc" or {loc, weight = 1, when, repeat}.
 * Skips entries already rolled this run (Run.usedEvents) unless repeat, and entries whose `when` fails.
 * @param {String|Array} pool a name in eventPools, or the entries themselves
 * @returns {String[]} the picked locs (may include "none" or "a,b" chains)
 */
function rollPool(pool,n) {
    let entries = (typeof pool == "string" ? eventPools[pool] : pool) ?? [];
    let open = entries.map((e) => typeof e == "string" ? {loc: e} : e)
        .filter((e) => (e.repeat || !usedEvents.includes(e.loc)) && meetsCondition(e.when));
    let picks = [];
    while (picks.length < n && open.length > 0) {
        let total = open.reduce((sum,e) => sum + (e.weight ?? 1), 0);
        let roll = Math.random()*total;
        let at = open.findIndex((e) => (roll -= (e.weight ?? 1)) < 0);
        let [pick] = open.splice(at < 0 ? open.length-1 : at,1);
        picks.push(pick.loc);
        if (!pick.repeat) usedEvents.push(pick.loc);
    }
    return picks;
}
function createLocations() {
    locationsarr.push(...buildLocationSequence(curlocationpart, curlocationstage));
    curlocation = visitLocation(locationsarr[curlocationindex]);
    byId("locationsarr_show").innerHTML = locationsarr.join(" ");
}

/**
 * logPoint(type,success)
 * @param {String} type type of log point
 * @param {Boolean} success success or failure, can be null
 */
function logPoint(type,success=null) {
    if (logPoints[type] == undefined) {
        logPoints[type] = {console:{success:"success",failure:"failure"},active:true}
    }
    if (logPoints[type].active == true) {
        if (success != null) {
            if (success == true) {
            } else {
            }
            
        } else {
        }
        
    }
}
// -- CROSSROADS: a {choose} stop is the string "choose:<via>:<opt>|<opt>" in locationsarr, so saves keep its options --
function chooseToken(via,options) { return `choose:${via}:${options.join("|")}`; }
function parseChooseToken(name) {
    if (!String(name).startsWith("choose:")) return null;
    let [, via, opts] = name.split(":");
    return {via, options: opts.split("|")};
}
/** The map data behind a stop name (a crossroads token gives its template location). */
function locationData(name) {
    let token = parseChooseToken(name);
    return token ? locations[token.via] : locations[name];
}
function locationExists(name) {
    let token = parseChooseToken(name);
    if (!token) return locations[name] != undefined;
    return locations[token.via] != undefined && token.options.every((o) => o.split(",").every((n) => locations[n] != undefined));
}
/** "fight" / "shop" / "event" / "story" (keys of data.js locationTypes): `loctype`, else worked out from the location. */
function locationType(loc) {
    if (!loc) return "story";
    if (loc.loctype) return loc.loctype;
    if (String(loc.proceedspecial ?? "").startsWith("fight|")) return "fight";
    let specials = Object.keys(loc.special ?? {});
    if (specials.some((k) => ["buycard","buyrelic","shops","choosecard","chooserelic","cardpacks"].includes(k))) return "shop";
    return specials.length > 0 ? "event" : "story";
}
/**
 * How a stop reads as a crossroads option: its `choicelabel` / `choicedesc` if set; a fight stop names its enemy
 * (fight stops often share a place name like "Road To Coda"); otherwise its formal name and desc.
 */
function choiceText(loc) {
    let enemy = String(loc.proceedspecial ?? "").startsWith("fight|") ? enemies[loc.proceedspecial.split("|")[1]] : null;
    return {
        label: loc.choicelabel ?? enemy?.formal ?? loc.formal,
        desc: loc.choicedesc ?? (enemy ? `A fight against ${enemy.formal}.` : loc.desc ?? ""),
    };
}
/** A crossroads visit: the template location with one addloc choice per option (Travel hidden until one is picked). */
function crossroadsLocation(token) {
    let {via, options} = parseChooseToken(token);
    let loc = structuredClone(locations[via]);
    let choices = {};
    options.forEach((opt,i) => {
        let first = locations[opt.split(",")[0]];
        let type = locationTypes[locationType(first)] ?? locationTypes.story;
        let {label, desc} = choiceText(first);
        choices[i+1] = {specialheader: `${type.icon} ${label}`, specialdesc: desc, addloc: [opt]};
    });
    loc.token = token;
    loc.forceaction = true;
    loc.special = {...(loc.special ?? {}), addloc: {title: loc.choosetitle ?? "Which way?", choices}};
    return loc;
}
/**
 * The location you're at, as this visit's own copy: specials and story changes during a visit never touch the map data.
 * Arriving applies its first `variants` entry whose `when` holds ({when, ...fields} replace the location's fields),
 * then sets its `sets` flags and "visited:<name>".
 */
function visitLocation(name) {
    let loc = parseChooseToken(name) ? crossroadsLocation(name) : structuredClone(locations[name]);
    if (!loc) return loc;
    let variant = (loc.variants ?? []).find((v) => meetsCondition(v.when));
    if (variant) {
        let {when, ...fields} = variant;
        Object.assign(loc,fields);
    }
    delete loc.variants;
    if (loc.scene) startScene(loc);
    setFlag(loc.sets);
    setFlag("visited:"+loc.name);
    STORY_TEXT_FIELDS.forEach((field) => { if (typeof loc[field] == "string") loc[field] = resolveStoryText(loc[field]); });
    return loc;
}
// -- STORY TEXT (Phase 7): .IF{} conditions, resolved when you arrive --
/** Location fields that can hold .IF{} text. Choice text (h2 / p / result) is resolved when it's shown. */
const STORY_TEXT_FIELDS = ["loretext","alttext","desc","altdesc","proceedtext","actiontext"];
/**
 * `.IF{condition|text}` keeps `text` when the condition holds, else drops it. Nested .IF and other markup inside are fine.
 * Condition: meetsCondition keys as `key:value`, `!` in front negates, `&` joins.
 * @example ".IF{character:greg|The shopkeeper hides the till.}"  ".IF{!flag:labalarm&relic:rockcharm|...}"
 * A page ("||") left empty by a false condition is removed.
 */
function resolveStoryText(text) {
    let vars = (sceneStarting ?? curlocation)?.sceneVars; // a scene's numbers (the haggle's price); sceneStarting: on arrival, before curlocation is set
    let out = String(text ?? "").replace(/\.VAR\{(\w+)\}/g,(m,key) => vars?.[key] ?? "");
    let start;
    while ((start = out.indexOf(".IF{")) != -1) {
        let depth = 0, end = -1;
        for (let i = start+3; i < out.length; i++) {
            if (out[i] == "{") depth++;
            else if (out[i] == "}" && --depth == 0) { end = i; break; }
        }
        if (end == -1) { console.warn("resolveStoryText: unclosed .IF{",text); break; }
        let inner = out.slice(start+4,end);
        let bar = inner.indexOf("|");
        let keep = bar != -1 && textConditionHolds(inner.slice(0,bar));
        out = out.slice(0,start) + (keep ? inner.slice(bar+1) : "") + out.slice(end+1);
    }
    if (out.includes("||")) out = out.split("||").filter((page) => page.trim() != "").join("||");
    return out.replace(/ {2,}/g," ");
}
/** "character:greg&!flag:labalarm" → true/false. A term with no value (`loanSharkDebt`) means `true`. */
function textConditionHolds(cond) {
    return cond.split("&").every((term) => {
        term = term.trim();
        let negate = term.startsWith("!");
        if (negate) term = term.slice(1);
        let [key, ...rest] = term.split(":");
        let raw = rest.join(":");
        let value = raw == "" || raw == "true" ? true : raw == "false" ? false
            : raw.includes(",") ? raw.split(",") : (raw.trim() != "" && !isNaN(raw) ? Number(raw) : raw);
        return meetsCondition({[key]: value}) != negate;
    });
}
// -- RUN MEMORY (flags) and CONDITIONS: used by event pools, location variants and choice options --
function toList(v) { return v == null ? [] : Array.isArray(v) ? v : [v]; }
function setFlag(names) { toList(names).forEach((n) => { flags[n] = true; }); }
function clearFlag(names) { toList(names).forEach((n) => { delete flags[n]; }); }
function hasFlag(name) { return flags[name] === true; }
/**
 * True when every key in `when` holds (no `when` = true).
 * @example meetsCondition({flag: "helped_cloaked", character: "greg", minCoins: 100})
 * Keys: flag / notFlag (name or list), character / notCharacter, relic / notRelic, card (in deck), minCoins, maxCoins, stage ("part.stage"), chance (0-1),
 *       unlock (unlock code or list, e.g. "a2"), item ("name" or ["name", min]), loanSharkDebt (true/false),
 *       minHealth / maxHealth, minDeck / maxDeck (deck size), cardStat (["atk", 40]: a deck card with at least that stat).
 */
function meetsCondition(when) {
    if (!when) return true;
    const tests = {
        flag: (v) => toList(v).every(hasFlag),
        notFlag: (v) => !toList(v).some(hasFlag),
        character: (v) => startmod == v,
        notCharacter: (v) => !toList(v).includes(startmod),
        relic: (v) => Object.hasOwn(p1.relics ?? {},v),
        notRelic: (v) => !toList(v).some((r) => Object.hasOwn(p1.relics ?? {},r)),
        card: (v) => Object.values(p1.deck ?? {}).some((c) => c.name == v),
        minCoins: (v) => p1.coins >= v,
        maxCoins: (v) => p1.coins <= v,
        stage: (v) => curlocationpart+"."+curlocationstage == v,
        chance: (v) => Math.random() < v,
        unlock: (v) => toList(v).every(hasUnlock), // unlock codes in data.js unlocks, e.g. "a2" (The Insatiable)
        item: (v) => { let [name,min = 1] = toList(v); return hasItem("p1",name,min); }, // "blessing" or ["blessing", 2]
        loanSharkDebt: (v) => !!loanSharkTier() == v,
        minVar: (v) => Number(curlocation?.sceneVars?.[v[0]] ?? 0) >= v[1], // [name, n]: a scene number (the haggle's rounds)
        maxVar: (v) => Number(curlocation?.sceneVars?.[v[0]] ?? 0) <= v[1], // Greg is deep enough in debt for the Loan Shark
        minHealth: (v) => p1.health >= v,
        maxHealth: (v) => p1.health <= v,
        minDeck: (v) => Object.keys(p1.deck ?? {}).length >= v,
        maxDeck: (v) => Object.keys(p1.deck ?? {}).length <= v,
        cardStat: (v) => { let [stat,min] = toList(v); return Object.values(p1.deck ?? {}).some((c) => Number(c[stat] ?? 0) >= Number(min)); },
    };
    return Object.entries(when).every(([key,v]) => tests[key] ? tests[key](v) : (console.warn("meetsCondition: unknown key",key), false));
}
/** Index of the next stop after `from` you can visit: stops whose `requires` (meetsCondition) fails are passed over. Past the end = stage over. */
function nextStopIndex(from) {
    let i = from+1;
    while (i < locationsarr.length && !meetsCondition(locationData(locationsarr[i])?.requires)) i++;
    return i;
}
function nextLoc() {
    if (curlocation.name == "zeend") {
        curlocation = visitLocation("home");
        curlocationpart = 1;
        curlocationstage = "adventureStart"; // stage keys have no part prefix
        locationsarr = buildLocationSequence(curlocationpart, curlocationstage);
        curlocationindex = 0;
        curlocation = visitLocation(locationsarr[0]);
    }
    // `then`: the stop that always follows this one (a fight's victory). Added unless it's already next, or this stop was skipped.
    if (curlocation?.then && !skipped && locationsarr[curlocationindex+1] != curlocation.then) {
        locationsarr.splice(curlocationindex+1,0,curlocation.then);
    }
    let next = nextStopIndex(curlocationindex); // skips stops whose `requires` isn't met (blessing, power, Loan Shark...)
    if (next < locationsarr.length) {
        curlocationindex = next;
        curlocation = visitLocation(locationsarr[curlocationindex]);
    } else {
        if (tryAccess(locationplacing[curlocationpart].stages[curlocationstage],"nextStage")) {
            // "part.stage" or "part.stage:stop": the second form starts the stage at that stop (Marco Labs comes up at Feebole's Strange Tunnel)
            let [stagePath, startAt] = locationplacing[curlocationpart].stages[curlocationstage].nextStage.split(":");
            curlocationpart = stagePath.split(".")[0];
            curlocationstage = stagePath.split(".")[1];
            locationsarr = buildLocationSequence(curlocationpart, curlocationstage);
            if (startAt) {
                let at = locationsarr.indexOf(startAt);
                locationsarr = at >= 0 ? locationsarr.slice(at) : [startAt, ...locationsarr]; // not in the rolled stage: put it first
            }
            curlocationindex = nextStopIndex(-1); // its first stop may have a `requires` too
            if (curlocationindex >= locationsarr.length) {
                nextLoc();
                return;
            }
            curlocation = visitLocation(locationsarr[curlocationindex]);
        } else if (tryAccess(locationplacing[curlocationpart].stages[curlocationstage],"substage")) {
            let stageIntent = locationplacing[curlocationpart].stages[curlocationstage].successor.split(".");
            curlocationpart = stageIntent[0];
            curlocationstage = stageIntent[1];
            let back = stageReturns[curlocationpart+"."+curlocationstage];
            delete stageReturns[curlocationpart+"."+curlocationstage];
            locationsarr = back?.arr ?? buildLocationSequence(curlocationpart, curlocationstage);
            curlocationindex = nextStopIndex(back?.index ?? -1); // continue after the stop that led into the side stage
            if (curlocationindex >= locationsarr.length) {
                nextLoc();
                return; // makes sure the location isnt set after the next loc is conducted
            }
            curlocation = visitLocation(locationsarr[curlocationindex]);
        }
    }
    byId("locationsarr_show").innerHTML = locationsarr.join(" ");
    
}
function setLoc(type,data) {
    if (type == "addstage") {
        // For 'addstage', data[0] is the curlocation index, and data[1] is the stage
        // Addstage is adding a part to the current location array. This means a substage or aan extra path.
        let stage = Array.isArray(data[1]) ? randItem(data[1]) : data[1]; // (it used to overwrite the choice data with its pick)
        let stageIntent = stage.split(".");
        stageReturns[curlocationpart+"."+curlocationstage] = {arr: structuredClone(locationsarr), index: curlocationindex};
        curlocationpart = stageIntent[0];
        curlocationstage = stageIntent[1];
        let temparr = buildLocationSequence(curlocationpart, curlocationstage);

        // NEW EXPERIMENTAL SCRIPT
        locationsarr = temparr;
        curlocationindex = -1; // (travel will set to 0)
    }
    // For :addloc, data[0] is the index of the curlocation, and data[1] is the location to be added. 
    if (type == "addloc") {
        let index = data[0];
        locationsarr = locationsarr.toSpliced(index+1,0,...randItem(data[1]).split(",")); // a chain "a,b" adds both
    }
    // For 'setloc', the next location becomes data[1]: skip ahead to it if it's later in this stage,
    // otherwise insert it right after the current one (it used to do nothing for a location outside the stage, e.g. Stone Platform's shop)
    if (type == "setloc") {
        let [index, target] = data;
        // the target can also be one branch of a later crossroads: jump there and take that branch
        let branchOf = (stop) => parseChooseToken(stop)?.options.find((opt) => opt.split(",")[0] == target);
        let at = locationsarr.findIndex((stop,i) => i > index && (stop == target || branchOf(stop)));
        if (at > index) {
            let branch = branchOf(locationsarr[at]);
            locationsarr = locationsarr.toSpliced(index+1,at-index,...(branch ? branch.split(",") : [target]));
        } else {
            locationsarr = locationsarr.toSpliced(index+1,0,target);
        }
    }
}
// LOCATIONSMAXXING //
// UNIMPORTANCE //
var shopcards; // a copy of the card templates for shops and rewards (prepareCardTemplates)
/** Every card template starts at level 0 with no effects or foils; shopcards is their shop copy. */
function prepareCardTemplates() {
    shopcards = structuredClone(cards);
    for (let template of [cards, shopcards]) {
        Object.values(template).forEach((card) => {
            card.level = 0;
            card.effects = {};
            card.cardmods = [];
        });
    }
}
function changePropertiesByQuery(obj,query) {
    if (query.split("?").length > 1) {
        let attributes = query.split("?")[1];
        let attributeList = attributes.split(";");
        for (let j = 0; j < attributeList.length; j++) {
            let attributeName = attributeList[j].split("=")[0];
            let attributeValue = attributeList[j].split("=")[1];
            if (attributeName == "level") {
                if (Object.hasOwn(obj,"level") == false) {
                    obj.level = 0;
                }
                obj = levelUpDefault(obj,attributeValue); // Phase 5: default path (first available upgrade each step)
                continue;
            }
            if (attributeName == "upgrades") { // Phase 5: ?upgrades=a,b picks a specific path
                obj = takeUpgradeList(obj,attributeValue);
                continue;
            }
            obj[attributeName] = morphType(attributeValue);
        }
    }
    return obj;
}
function changeAttribute(obj,attribute,func) {
    obj = structuredClone(obj);
    obj[attribute] = func(obj[attribute]);
    return obj;
}
/** Enemy decks and relics from their data (simpledeck "name?query" entries, simplerelics). */
function buildEnemyDecks() {
    for (let k =0; k < Object.keys(enemies).length; k++) {
        let zeopp = enemies[Object.keys(enemies)[k]];
        zeopp.maxhealth = zeopp.health;
        for (let i = 0; i<zeopp.simpledeck.length; i++) {
            let query = zeopp.simpledeck[i];
            let cardName = query.split("?")[0];
            let tempCard = structuredClone(cards[cardName]);
            tempCard.level = 0;
            // prevents the card's stats from actually being affected
            tempCard = changePropertiesByQuery(tempCard,query);

            addToEnemyDeck(zeopp,tempCard);
            zeopp.battledeck = structuredClone(zeopp.deck);
        }
        zeopp.relics = {};
        for (let i =0; i <tryAccess(zeopp,"simplerelics",[]).length; i++) {
            let query = zeopp.simplerelics[i];
            let relicName = query.split("?")[0];
            let tempRelic = structuredClone(relics[relicName]);
            tempRelic = changePropertiesByQuery(tempRelic,query);
            zeopp.relics[relicName] = tempRelic;
        }
    }
}

var reloading = false;
var battletext = byId("battletext");
var keynames = ["name","formal","atk","hp","manause","ammo","maxammo","cool","coolleft","type","heal","uses","obtainable","storedmana","sound","level","stat","statdesc","cost","subtypes","shock","poison","rearguard","grow.atk","grow.hp","grow.max"];
var keyformal = ["Name","Formal Name","Attack","Health","Mana Use","Ammo","Maximum Default Ammo","Cooldown","Starting Cooldown","Card Type","Heal","Uses","Obtainable By Drawing Cards","Stored Mana","Sound","Level","Stat","Stat Description","Cost","Card Types","Shock","Poison","Rearguard","Attack Growth","Health Growth","Growth Turns"];
var openBtn = document.querySelectorAll(".open-modal-btn");
var modal = document.querySelectorAll(".modal-overlay");
var closeBtn = document.querySelectorAll(".close-modal-btn");
var modalContent = byId("modal-content");
function openModal(e) {
    byId(e.target.getAttribute("data-target")).style.background = "rgba(0,0,0,0.7)";
    byId(e.target.getAttribute("data-target")).style.top = "0px";
    byId(e.target.getAttribute("data-target").replace("-overlay","-wrapper")).style.top = "50%";
    
}
function closeModal(e, clickedOutside) {
    let target;
    if (clickedOutside) {
        target = e.target;
        if (target.classList.contains("modal-overlay"))
            target.classList.add("hide");
    } else {
        target = byId(e.target.getAttribute("data-target"));
        target.classList.add("hide");
    }
    byId(target.getAttribute("id").replace("-overlay","-wrapper")).style.top = "1000px";
}
/** Shows or hides an element with the .is-hidden class (style.css); how it displays when shown comes from the stylesheet. */
function setShown(el,shown) {
    if (!el) return;
    el.classList.toggle("is-hidden",!shown);
    el.style.display = "";
}
function openTab(evt, tabName) {
    var i, tabcontent, tablinks;
    tabcontent = document.getElementsByClassName("tabcontent");
    for (i = 0; i < tabcontent.length; i++) {
      tabcontent[i].classList.remove("open");
    }
    tablinks = document.getElementsByClassName("tablinks");
    for (i = 0; i < tablinks.length; i++) {
      tablinks[i].className = tablinks[i].className.replace(" active", "");
    }
    document.getElementById(tabName).classList.add("open");
    if (typeof evt == "string") {
        byId(evt).className += " active";
    } else {
        evt.currentTarget.className += " active";
    }
    
}
function openMiniTab(evt, tabName) {
    var i, tabcontent, tablinks;
    tabcontent = document.getElementsByClassName("minitabcontent");
    for (i = 0; i < tabcontent.length; i++) {
      tabcontent[i].classList.remove("open");
    }
    tablinks = document.getElementsByClassName("tablinks-mini");
    for (i = 0; i < tablinks.length; i++) {
      tablinks[i].className = tablinks[i].className.replace(" active", "");
    }
    document.getElementById(tabName).classList.add("open");
    evt.currentTarget.className += " active";
}
for (let i =0; i < openBtn.length; i++) {
    let elem = openBtn[i];
    elem.addEventListener("click", function(e) {
        if (elem.id == "magnify" && !magnify_on) {
            magnify_on = true;
            elem.classList.add("active");
            return;
        } else if (elem.id == "magnify" && magnify_on) {
            magnify_on = false;
            elem.classList.remove("active");
        }
        byId(e.target.getAttribute("data-target")).classList.remove("hide");
        
        window.setTimeout(openModal,1,e);
    });
}
function magnify(card) {
    magnify_on = false;
    byId("magnify").classList.remove("active");
    byId(byId("magnify").getAttribute("data-target")).classList.remove("hide");   
    openTab("overview-tablink","overviewtab") 
    byId("magnify-overlay").style.background = "rgba(0,0,0,0.7)";
    byId("magnify-overlay").style.top = "0px";
    byId("magnify-wrapper").style.top = "50%";
    displayCard(byId("magnify-overview-display"),card);
    byId("magnify-name").innerHTML = card.formal;
    byId("magnify-desc").innerHTML = card.desc;
    byId("magnify-desc").innerHTML += `<br>${fillTemplate(tryAccess(card,"advdesc",""),card)}`;
    annotateText(byId("magnify-desc"));
    byId("magnify-stats").innerHTML = "";
    Object.keys(card).forEach(function (key) {
        let val = card[key];
        let keyindex = keynames.indexOf(key);
        if (keyindex != -1) {
            let formalkeyname = keyformal[keyindex];
            if (key != "funnyname" && key != "desc" && key != "img") {
                byId("magnify-stats").innerHTML += formalkeyname+": "+val+"<br>";
            }
            // use val
        }
        
    });
    if (Object.hasOwn(card,"upgrades")) {
        let cardUpgradesList = card.upgrades;
        clearChildren(byId("magnify-upgrades-wrapper"));
        byId('upgrades-tablink').classList.remove("hide");
        // Phase 5: works for numbered upgrades and named (forking) ones; taken = green, locked out by a choice = grey
        let forks = upgradeKeys(card).some((k) => card.upgrades[k].requires != null || card.upgrades[k].excludes != null);
        upgradeKeys(card).forEach((upgradeKey, i) => {
            let cardUpgrade = cardUpgradesList[upgradeKey];
            let upgradeDiv = document.createElement("div");
            let h2 = document.createElement("h2");
            let h4 = document.createElement("h4");
            let h4a = document.createElement("h4");
            let p = document.createElement("p");
            let taken = hasUpgrade(card,upgradeKey);
            if (taken) {
                h2.classList.add("upgrade-taken");
            } else if (forks && isLockedOut(card,upgradeKey)) {
                upgradeDiv.classList.add("upgrade-locked"); // locked out by a branch you picked
            }
            let label = Number.isInteger(Number(upgradeKey)) ? `Level ${upgradeKey}: ` : "";
            h2.innerHTML = `${label}${tryAccess(cardUpgrade,"name","")}`;
            h4.innerHTML = cardUpgrade.desc ?? "";
            let reqs = cardUpgrade.requires != null ? ` · after ${asList(cardUpgrade.requires).map((r) => cardUpgradesList[r]?.name ?? r).join(" + ")}` : "";
            let excl = cardUpgrade.excludes != null ? ` · instead of ${asList(cardUpgrade.excludes).map((r) => cardUpgradesList[r]?.name ?? r).join(" / ")}` : "";
            h4a.innerHTML = "Cost: "+cardUpgrade.cost+reqs+excl;
            let statList = upgradeStatList(cardUpgrade.stats);
            for (let j = 0; j < statList.length;j++) {
                let stat = statList[j];
                let parity;
                if (stat[1] < 0) {
                    parity = "";
                } else {
                    parity = "+";
                }
                let key = stat[0];
                let keyindex = keynames.indexOf(key);
                if (keyindex != -1) {
                    let formalkeyname = keyformal[keyindex];
                    if (key != "funnyname" && key != "img") {
                        p.innerHTML += formalkeyname+`-> ${parity}`+stat[1]+"<br>";
                    }
                    // use val
                }
            }
            upgradeDiv.appendChild(h2);
            upgradeDiv.appendChild(h4);
            upgradeDiv.appendChild(h4a);
            upgradeDiv.appendChild(p);
            byId("magnify-upgrades-wrapper").appendChild(upgradeDiv);
        });
    } else {
        byId('upgrades-tablink').classList.add("hide");
    }
    if (Object.hasOwn(card,"ability")) {
        byId('abilities-tablink').classList.remove("hide");
        let cardAbility = card.ability;
        let abilityDiv = document.createElement("div");
        let h2 = document.createElement("h2");
        let h4 = document.createElement("h4");
        let h4a = document.createElement("h4");
        let p = document.createElement("p");
        h2.innerHTML = `Ability: ${tryAccess(cardAbility,"formal","")}`;
        h4.innerHTML = cardAbility.desc;
        h4a.innerHTML = "Charge Requirement: "+cardAbility.chargeuse;
        abilityDiv.appendChild(h2);
        abilityDiv.appendChild(h4);
        abilityDiv.appendChild(h4a);
        abilityDiv.appendChild(p);
        byId("magnify-abilities-wrapper").appendChild(abilityDiv);
    } else {
        byId('abilities-tablink').classList.add("hide");
    }
   
}
for (let i =0; i < closeBtn.length; i++) {
    let elem = closeBtn[i];
    elem.addEventListener("click", function(e){
        
        byId(e.target.getAttribute("data-target")).style.background = "none";
        byId(e.target.getAttribute("data-target").replace("-overlay","-wrapper")).style.top = "2000px";
        window.setTimeout(closeModal,500,e);
    });
}
for (let i =0; i < modal.length; i++) {
    let elem = modal[i];
    elem.addEventListener("click", function(e){
        if (e.target == modal) {
            e.target.style.background = "none";
            byId(e.target.getAttribute("id").replace("-overlay","-wrapper")).style.top = "2000px";
            window.setTimeout(closeModal,500,e,true);
        }
        
    });
}
// VERY USEFUL FUNCTIONS
function arrHas(arr,substr) {
    return arr.some(str => str.includes(substr));
}
/**
 * Gets the first element in an array with the given substring
 * @param {Array} arr 
 * @param {String} substr 
 * @returns {*} Item from array with given substring
 * @example const arr = ["hello","jello","he","jeopardy"];
 * arrFirst(arr,"je") -> returns "jello"
 */
function arrFirst(arr,substr) {
    return arr.filter(str => str.includes(substr))[0];
}
function morphType(str) {
    
    if (isNaN(str) == false) {
        return parseFloat(str);
    }
    if (str == "true") {
        return 1;
    }
    if (str == "false") {
        return 0;
    }
    return str;
}
function randKey(obj,con = null) {
    let keys = Object.keys(obj);
    let passedKeys = [];
    if (con) {
        for (let i =0; i < keys.length; i++) {
            let key = keys[i];
            // subobj?val=false
            // prop?val=false
            // prop?=false;
            let conditions = con.split(";");
            let keyPassed = true; // by default, let key pass
            for (let j = 0; j < conditions.length; j++) {
                let tempcon = conditions[j].split("?");
                let secondary = tempcon[1].split("=");
                secondary[1] = morphType(secondary[1]); // secondary is the property to check and value to get
                // if conditions are not met, key will be unpassed
                if (tempcon[0] == "subobj") {
                    if (obj[key][secondary[0]] == secondary[1]) {
                        keyPassed =false;
                    }
                    // check for booleans
                    if ((obj[key][secondary[0]] == true && secondary[1] == "true") || (obj[key][secondary[0]] == false && secondary[1] == "false")) {
                        keyPassed =false;
                    } 
                }
                if (tempcon[0] == "prop") {
                    if (obj[key] == secondary[0]) {
                        keyPassed =false;
                    }
                }
            }
            if (keyPassed) { // if key passed, add it to passed keys array
                passedKeys.push(key);
            }
        }
    } else {
        passedKeys = structuredClone(keys);
    }
    return obj[passedKeys[passedKeys.length * Math.random() << 0]]; // get random key from passed keys
};
/**
    * Easier method of using defaults for null values. 
    * @param vari The original variable. The function will check if this is null.
    * @param subvari The replacement variable. If {@link vari} is null, {@link subvari} will be returned.
    * @returns A value that is either {@link vari} or {@link subvari} depending on {@link vari}'s value.
*/
function ifNo(vari,subvari) {
    if (vari == undefined || vari == null) {
        return subvari;
    } else {
        return vari;
    }
}
/**
    * Gets the logarithm of a number with a custom base.
    * @param {number} x The number used to find the logarithm.
    * @param {number} base The base of the logarithm.
    * @returns {number} The logarithm of {@link x} with a base of {@link base}.
*/
Math.logb = function (x,base) {
    return Math.log(x) / Math.log(base);
}
/**
    * Finds a string inbetween two delimiters. 
    * @param {string} this The original string.
    * @param {string} delimiter1 The first delimiter, or separator. The {@link result} will be the second half of {@link string}.
    * @param {string} delimiter2 The second delimiter. The {@link result} will be the first half of the array formed by the delimiter.
    * @returns {string} A string that is between the two delimiters.
    * @example
    * // returns "first"
    * "bigobject[first][second][third]".splitTwo("[","]")
    * @example
    * // returns "StoredValue"
    * "value{StoredValue}".splitTwo("{","}")
*/
String.prototype.splitTwo = function (delimiter1,delimiter2) {
    return this.split(delimiter1)[1].split(delimiter2)[0];
}
function shuffle([...arr]) {
    let m = arr.length;
    while (m) {
        const i = Math.floor(Math.random() * m--);
        [arr[m], arr[i]] = [arr[i], arr[m]];
    }
    return arr;
};
function sample([...arr],n=1) {
    return shuffle(arr).slice(0,n);
}
function getKeyByValue(object, value) {
    return Object.keys(object).find(key => object[key] === value);
}
function reload() {
    /*Reloads the cards. The draw arr is equivalent to the deck's length */
    if (Object.keys(p1.relics).includes("lightningbean")) {
        for (let i = 0; i < grid("p1").length; i++) {
            let chosen = cardAt("p1",i);
            chosen.coolleft = 0;
        }
    }
    p1.drawarr = sample(drawableKeys(p1),drawableKeys(p1).length);
    // exhaust cards leave the pool at every reshuffle
    drawableKeys(p1).forEach((k) => {
        if (p1.battledeck[k].exhaust == true) {
            exhaustCard(p1,k);
        }
    });
    p1.queuearr = sample(drawableKeys(p1),drawableKeys(p1).length);
    // gets a shuffled version of player deck
    p1.drawarrindex = 0;
    p1.drawRevealed = false; // Drawback's reveal lasts until the reshuffle
    reloading = true;
    battletext.innerHTML = "Reloading...";
}
function playAudio(zesound) {
    let sound = new Audio(zesound);
    sound.volume = curvolume;
    sound.play();
}
function setDisplay(element,value) {
    element.style.display = value;
}
// ULTRAWRAPPER INTEGRATION
function fullSD(element,successor,t1,t2) {
    window.clearInterval(debounceInterval);
    debouncetimer = 0;
    debounceInterval = window.setInterval(countDebounce,10);
    let ultrawrapintegration = ["adventure"];
    if (ultrawrapintegration.includes(successor.getAttribute('id'))) {
        ultrawrap.display = "block";
        ultrawrapimg.style.opacity = 0.3;
        ultrawrapimg.src = "img/background/"+curlocation.locimg;
    } else {
        if (successor.getAttribute('id') != "game") {
            ultrawrap.display = "none";
            ultrawrapimg.style.opacity = 0;
        }
        
    }
    element.style.opacity = 0;
    successor.style.opacity = 1;
    document.body.dataset.screen = successor.id; // style.css: which screens keep the menu plasma (#menu-shader)
    setDisplay(successor,t2);
    window.setTimeout(setDisplay,200,element,t1);
};
/**
 * addEffect() -> adds effect to card
 * @param {*} card -> card to affect
 * @param {*} effectname -> effect's name
 * @param {{s:Number,t:Number}} attr -> Object with all the attributes
 * @param {*} u -> upgrade or not
 * @param {Object} uattr -> Object with all the attributes that you WANT to change
 * 
 * Adds given effect effectname{s,t} to card. If effect is already present, boolean u decides whether or not to scale onto the effect -> effectname{cs+1,ct+t}
 * @example addEffect(card,"Poison",{s:1,t:2},false)
 * // Adds Poison{1,2} to the opponent card. If card already has, then do nothing.
 * @example addEffect(card,"Burn",{s:1,t:2},true,{s:1})
 * // Adds Burn{1,2} to card. If card already has, increase the scale by 1.
 */
// G1: after stun/freeze/confuse ends, the card is immune to that effect for 1 turn (no permanent lockdown).
const LOCKDOWN_EFFECTS = ["stunned","frozen","confused"];
/** Status effects that hurt the card (Bubblemancer cleanses most of them; Rotten Glob L1 is immune to all but poison). */
const HARMFUL_EFFECTS = ["burning","bleeding","poison","shock","frozen","fear","stunned","confused","brittle","harness","death","predicted","marked","weakness","amefire"];
function addEffect(card,effectname,attr,u=false,uattr={s:1,t:1}) {
    if (!card || !card.effects) return card;
    if (LOCKDOWN_EFFECTS.includes(effectname) && card.immunity?.[effectname] > 0) {
        return card;
    }
    if (CARD_ABILITIES[card.name]?.blocksEffect?.(card,effectname)) return card; // Rotten Glob L1
    // Rotten Fish: poison on enemy cards is attr stronger (a fresh poisoning and a stack alike)
    if (effectname == "poison" && p1?.relics?.rottenfish && grid("p2").includes(card)) {
        let extra = p1.relics.rottenfish.attr;
        attr = {...attr, s: (attr?.s ?? 0) + extra};
        if (u == true && uattr) uattr = {...uattr, s: (uattr.s ?? 0) + extra};
    }
    if (Object.hasOwn(card.effects,effectname) && u == true) {
        let effect = card.effects[effectname];
        for (let key in uattr) {
            let val = uattr[key];
            // stacking adds to effect.attr (it used to add to the effect object itself, so nothing ever stacked)
            if (typeof val == "number") {
                effect.attr[key] = (effect.attr[key] ?? 0) + val;
            } else {
                effect.attr[key] = val;
            }
        }
    }
    if (!tryAccess(card.effects,effectname)) {
        let effect = structuredClone(effects[effectname]);
        effect.attr = attr;
        card.effects[effectname] = effect;
        // by default, the attr goes like this: effect: {attr: {s: number, t: number}}
    }
    // Charred Pan: block for every stack of burning that lands on an enemy card (a new burn, or stacks added to one)
    if (effectname == "burning" && p1?.relics?.charredpan && grid("p2").includes(card)) {
        let added = card.effects.burning?.attr === attr ? attr.s : (u == true ? uattr?.s : 0);
        if (added > 0) gainPanBlock(added*p1.relics.charredpan.attr);
    }
    // Aftershock Gauntlet: a shocked enemy card is stunned on its next turn (relicHooks.aftershockgauntlet)
    if (effectname == "shock" && p1?.relics?.aftershockgauntlet && grid("p2").includes(card)) card.aftershock = true;
    return card;
}
function addPlayerEffect(player,effectname,attr) {
    let name = distinctName(Object.keys(Game[player].effects),effectname);
    Game[player].effects[name] = structuredClone(player_effects[effectname]);
    Game[player].effects[name].attr = attr; 
}
// -- HP --
/** A grid card's max hp. Cards placed before max hp existed fall back to their current hp. */
function maxHp(card) {
    return card.maxhp ?? card.hp;
}
/**
 * Heals a card up to its max hp. Whatever doesn't fit becomes block for the card's owner.
 * @param {String} owner "p1"/"p2", whose block the overflow goes to (null = overflow is lost)
 * @returns {Number} hp actually restored
 */
function heal(card,amount,owner = null) {
    amount = Math.round(amount);
    if (!card || amount <= 0) return 0;
    if (card.healGrowsMax) { // Bean Sprout: the whole heal raises its max hp too (nothing overflows into block)
        growHp(card,amount);
        return amount;
    }
    let healed = Math.min(amount, Math.max(0, maxHp(card) - card.hp));
    card.hp += healed;
    let overflow = amount - healed;
    if (overflow > 0 && owner) {
        addBlock(owner,overflow);
    }
    return healed;
}
/** Health a player costs themselves (Ritual, Armageddon, Red Star Staff's Blood Price, Morning Glory). Tallied per battle for Praise. */
function selfDamage(plr,amount) {
    if (!(amount > 0)) return;
    plr.health -= amount;
    plr.selfDamageTaken = (plr.selfDamageTaken ?? 0) + amount;
}
/** Red Star Staff (Blood Price): what using something that costs `cost` mana would take from plr.
 *  {ok, missing, hp, reason}: missing mana is paid at the staff's attr health each, up to
 *  balanceRules.redStarStaff.maxManaPerTurn per turn, and never with your last health. Cards only (not draws, swaps or ultimates). */
function bloodPrice(plr,cost) {
    let missing = Math.max(0, (cost ?? 0) - Math.max(plr.mana ?? 0, 0));
    if (missing == 0) return {ok: true, missing: 0, hp: 0};
    let staff = plr == p1 ? p1.relics?.redstarstaff : null;
    if (!staff) return {ok: false, missing, hp: 0, reason: null};
    let hp = Math.ceil(missing*staff.attr);
    let left = balanceRules.redStarStaff.maxManaPerTurn - (plr.bloodManaThisTurn ?? 0);
    if (missing > left) return {ok: false, missing, hp, reason: left > 0 ? `The Red Star only covers ${left} more mana this turn.` : "The Red Star has taken its price this turn."};
    if (plr.health <= hp) return {ok: false, missing, hp, reason: `The Red Star wants ${hp} health. You don't have it to give.`};
    return {ok: true, missing, hp};
}
/** Spends a card's mana; with the Red Star Staff, the part you don't have is paid in health (bloodPrice). */
function payCardMana(plr,cost) {
    let price = bloodPrice(plr,cost);
    if (!(price.missing > 0)) { plr.mana -= cost ?? 0; return; }
    plr.mana = Math.min(plr.mana, 0);
    plr.bloodManaThisTurn = (plr.bloodManaThisTurn ?? 0) + price.missing;
    selfDamage(plr,price.hp);
    if (byId("battle-events")) showEventText(`Blood Price: ${price.hp} health for ${price.missing} mana.`,"danger");
}
/** Permanent hp growth (e.g. Soul Keeper kills): raises max hp along with hp. */
function growHp(card,amount) {
    card.hp += amount;
    card.maxhp = maxHp(card) + amount;
}
/** Adds to the player's overheal block, or starts one that lasts until their next turn ends. */
/** IOU: 1 mana per debtPerMana debt; after fullRateMana mana, each next one needs extraStep more debt than the last (200 ×5, then 250, 300...). */
function iouMana(debt) {
    let {debtPerMana, fullRateMana, extraStep} = balanceRules.iou;
    let mana = 0, need = debtPerMana;
    while (debt >= need) {
        debt -= need;
        mana++;
        if (mana >= fullRateMana) need += extraStep;
    }
    return mana;
}
/** Charred Pan: adds to the block you already have (only the first block effect stops damage), else starts one. */
function gainPanBlock(amount) {
    let time = balanceRules.charredPan.time;
    let key = Object.keys(p1.effects).find((k) => p1.effects[k].name == "block");
    if (key) {
        p1.effects[key].attr.block += amount;
        p1.effects[key].attr.time = Math.max(p1.effects[key].attr.time ?? 0,time);
    } else addPlayerEffect("p1","block",{block: amount, decay: 0, time});
    if (byId("battle-events")) showEventText(`Charred Pan: +${amount} block`,"block");
}
function addBlock(player,amount) {
    let key = Object.keys(Game[player].effects).find((k) => Game[player].effects[k].name == "block" && Game[player].effects[k].attr.overheal);
    if (key) {
        Game[player].effects[key].attr.block += amount;
    } else {
        addPlayerEffect(player,"block",{block: amount, decay: 0, time: 2, overheal: true});
    }
    showEventText(`+${amount} block (overheal)`,"block");
}
// -- STAT MODIFIERS --
// A grid card's atk/heal = (base + all adds) x all mults, recomputed whenever a modifier changes.
// base is captured when the card is placed (after difficulty and mod scaling), so the deck card is never touched.
// Code may READ card.atk / card.heal freely, but must change them only through addStatMod during a battle.
// until: "battle" (default) | "turn" (cleared at the owner's next turnover) | "effect:<name>" (removed when that status effect wears off)
const MODDED_STATS = ["atk","heal"];
function ensureBase(card) {
    if (!card.base) {
        card.base = {};
        MODDED_STATS.forEach((st) => { if (Object.hasOwn(card,st)) card.base[st] = card[st]; });
    }
    if (!card.statMods) card.statMods = [];
}
/** Sets card.atk / card.heal from base + statMods. Never drops a stat below 5 (or its base, if lower). */
function recalcStats(card) {
    ensureBase(card);
    MODDED_STATS.forEach((st) => {
        if (card.base[st] == undefined) return;
        let v = card.base[st];
        card.statMods.forEach((m) => { if (m.stat == st && m.add) v += m.add; });
        card.statMods.forEach((m) => { if (m.stat == st && m.mult != undefined) v *= m.mult; });
        card[st] = Math.max(Math.min(5, card.base[st]), Math.round(v));
    });
}
/**
 * Change a grid card's atk or heal for a while.
 * @example addStatMod(card,"atk",{add:10,until:"turn",source:"turret"})
 * @example addStatMod(card,"atk",{mult:1.2,until:"effect:shock"})
 * @example addStatMod(card,"atk",{add:22,source:"charger",cap:110}) // total adds from "charger" never pass +110
 */
function addStatMod(card,stat,{add = 0, mult, until = "battle", source = null, cap = null} = {}) {
    if (!card || !Object.hasOwn(card,stat)) return;
    ensureBase(card);
    if (cap != null && source != null && add > 0) {
        let soFar = card.statMods.filter((m) => m.stat == stat && m.source == source).reduce((sum,m) => sum + (m.add || 0), 0);
        add = Math.min(add, cap - soFar);
        if (add <= 0 && mult == undefined) return;
    }
    // G6: a second multiplier from the same source adds to the first (×1.5 twice = ×2, not ×2.25)
    if (mult != undefined && source != null) {
        let same = card.statMods.find((m) => m.stat == stat && m.source == source && m.until == until && m.mult != undefined);
        if (same) {
            same.mult += mult - 1;
            if (add) same.add = (same.add || 0) + add;
            recalcStats(card);
            return;
        }
    }
    let mod = {stat, add, until, source};
    if (mult != undefined) mod.mult = mult;
    card.statMods.push(mod);
    recalcStats(card);
}
/** Removes the modifiers that match, e.g. clearStatMods(card, m => m.source == "charger"). */
function clearStatMods(card,match) {
    if (!card || !card.statMods) return;
    let before = card.statMods.length;
    card.statMods = card.statMods.filter((m) => !match(m));
    if (card.statMods.length != before) recalcStats(card);
}
// -- MODS (Phase 6: parsed once) --
// A mod is {name, values}: "Tank{20}" -> {name: "Tank", values: [20]}, "FlameTouch{3,2}" -> {name: "FlameTouch", values: [3,2]}.
// Enemy data (and older saves) write the "Name{a,b}" string form; modsOf() turns those into objects when first read.
function parseMod(mod) {
    if (typeof mod != "string") return mod;
    let m = mod.match(/^([A-Za-z]+)\{(.*)\}$/);
    if (!m) return {name: mod, values: []};
    return {name: m[1], values: m[2] === "" ? [] : m[2].split(",").map(Number)};
}
/** A player's mods as objects. `player` is "p1"/"p2" or the player object. */
function modsOf(player) {
    let plr = typeof player == "string" ? Game[player] : player;
    if (!plr.mods) plr.mods = [];
    if (plr.mods.some((m) => typeof m == "string")) plr.mods = plr.mods.map(parseMod); // a new array: never the enemy template's
    return plr.mods;
}
function getMod(player,name) {
    return modsOf(player).find((m) => m.name == name) ?? null;
}
function hasMod(player,name) {
    return getMod(player,name) != null;
}
/** First number of a player's mod (Tank{20} -> 20), or null if they don't have it. */
function modValue(player,modName) {
    return getMod(player,modName)?.values[0] ?? null;
}
/** Percent stat bonus from a mod, e.g. Tank{20} gives +20% hp. Only touches stats the card has (hp always). */
function applyModBonus(player,key,modName,statField) {
    let pct = modValue(player,modName);
    if (pct == null) return;
    if (statField != "hp" && !Object.hasOwn(key,statField)) return;
    key[statField] += key[statField]*(pct/100);
    key[statField] = Math.round(key[statField]);
}
/** Adds a mod, or adds its values onto the one the player already has (each value separately). */
function addMod(player,name,values) {
    values = [].concat(values).map(Number);
    let mod = getMod(player,name);
    if (mod) values.forEach((v,i) => mod.values[i] = (mod.values[i] ?? 0) + v); // (it used to join them as text: 1 and 2 made "12")
    else modsOf(player).push({name, values});
}
/** The data tabs (cards, locations, relics, enemies) of the info window. */
function buildDataTabs() {
    for (let i = 0; i < Object.keys(cards).length;i++) {
        let para = document.createElement("p");
        para.innerHTML = "<h3>"+cards[Object.keys(cards)[i]].formal+":</h3><p>"+cards[Object.keys(cards)[i]].desc+"</p><h4>Attributes</h4>";
        Object.keys(cards[Object.keys(cards)[i]]).forEach(function (key) {
            let val = cards[Object.keys(cards)[i]][key];
            let keyindex = keynames.indexOf(key);
            let formalkeyname = keyformal[keyindex];
            if (key != "funnyname" && key != "desc" && key != "img") {
                para.innerHTML += formalkeyname+": "+val+"<br>";
            }
            // use val
        });
    
        byId("cardstab").appendChild(para);
        let img = document.createElement("img");
        img.src = "img/cards/"+cards[Object.keys(cards)[i]].name+".png";
        img.width = "140";
        img.height = "160";
        byId("cardstab").appendChild(img);
    }
    for (let i = 0; i < Object.keys(locations).length;i++) {
        let para = document.createElement("p");
        para.innerHTML = "<h3>"+locations[Object.keys(locations)[i]].formal+":</h3><p>"+locations[Object.keys(locations)[i]].desc+"</p><h4>Attributes</h4>";
        Object.keys(locations[Object.keys(locations)[i]]).forEach(function (key) {
            let val = locations[Object.keys(locations)[i]][key];
            para.innerHTML += key+": "+val+"<hr class='data-sep'>";
            // use val
        });
    
        byId("locationstab").appendChild(para);
    
    }
    for (let i = 0; i < Object.keys(relics).length;i++) {
        let para = document.createElement("p");
        para.innerHTML = "<h3>"+relics[Object.keys(relics)[i]].formal+":</h3><p>"+relics[Object.keys(relics)[i]].desc+"</p><h4>Attributes</h4>";
        Object.keys(relics[Object.keys(relics)[i]]).forEach(function (key) {
            let val = relics[Object.keys(relics)[i]][key];
            para.innerHTML += key+": "+val+"<hr class='data-sep'>";
            // use val
        });
    
        byId("relicstab").appendChild(para);
    
    }
    for (let i = 0; i < Object.keys(enemies).length;i++) {
        let para = document.createElement("p");
        para.innerHTML = "<h3>"+enemies[Object.keys(enemies)[i]].formal+":</h3><h4>Attributes</h4>";
        Object.keys(enemies[Object.keys(enemies)[i]]).forEach(function (key) {
            let val = enemies[Object.keys(enemies)[i]][key];
            if (Object.prototype.toString.call(val) == '[object Array]') {
                val = val.toString();
            }
            if (Object.prototype.toString.call(val) == '[object Object]') {
                val = "{object}";
            }
            para.innerHTML += key+": "+val+"<hr class='data-sep'>";
            // use val
        });
    
        byId("enemiestab").appendChild(para);
    
    }
}
// -- SCRAP: a player resource for the battle (Game[player].scrap), not a card stat --
// Engineer's Wrench adds 1 per discard; bean machines (Bean Materializer, Enhancer...) will spend it.
// While you have the Wrench, your mechanical cards get +attr% atk per scrap you hold (up to balanceRules.scrap.maxCounted),
// so spending scrap trades that bonus away.
function gainScrap(player,n = 1) {
    let plr = Game[player];
    if (n > 0 && grid(player).some((c) => c.name == "conveyorbelt" && !c.dying)) n += balanceRules.conveyorBelt.extraScrap; // Conveyor Belt (more belts don't stack)
    plr.scrap = (plr.scrap ?? 0) + n;
    if (player == "p1" && plr.relics?.engineerswrench) { // each scrap gained: mechanical cards on the board grow attr% max hp (kept for the battle)
        let pct = plr.relics.engineerswrench.attr / 100;
        grid(player).filter(isMechanical).forEach((c) => { for (let i = 0; i < n; i++) growHp(c,Math.round(c.hp*pct)); });
    }
    refreshScrapBonus(player);
    return plr.scrap;
}
/** Spends n scrap if you have it. @returns {boolean} false (nothing spent) when you don't */
function spendScrap(player,n = 1) {
    let plr = Game[player];
    if ((plr.scrap ?? 0) < n) return false;
    plr.scrap -= n;
    refreshScrapBonus(player);
    return true;
}
const isMechanical = (c) => c.subtypes?.includes("mechanical");
// -- BEAN FACTORY: XP kept on the deck card (card.source) so it lasts the whole run; its level works while it's on the board --
/** Where a Bean Factory's XP lives: its deck card (p1), else the card itself (a spawned or enemy copy). */
function factoryXpHolder(card) {
    return (card.source && Game.p1.deck?.[card.source]?.name == "beanfactory") ? Game.p1.deck[card.source] : card;
}
function factoryXp(card) {
    return factoryXpHolder(card).xp ?? 0;
}
function levelForXp(xp) {
    return balanceRules.beanFactory.levels.filter((need) => xp >= need).length - 1;
}
/** The best Bean Factory level on this side's board, or -1 with none. */
function factoryLevel(side) {
    return Math.max(-1, ...grid(side).filter((c) => c.name == "beanfactory" && !c.dying).map((c) => levelForXp(factoryXp(c))));
}
/** Adds XP to the Bean Factories on this side's board (each deck card once). */
function addFactoryXp(side,amount) {
    amount = Math.round(amount);
    if (amount <= 0) return;
    let holders = new Set(grid(side).filter((c) => c.name == "beanfactory" && !c.dying).map(factoryXpHolder));
    holders.forEach((h) => {
        let before = levelForXp(h.xp ?? 0);
        h.xp = (h.xp ?? 0) + amount;
        let after = levelForXp(h.xp);
        if (after > before && side == "p1") showEventText(`Bean Factory reached Level ${after}!`,"critical");
    });
}
/** Eat / throw strength from the Factory (level 3). */
/** Bean Truck: one of this side's turns has passed; deliveries that are due pay out. */
function tickBeanDeliveries(player,all = false) {
    let plr = Game[player];
    if (!plr.beanDeliveries?.length) return;
    let due = 0;
    plr.beanDeliveries.forEach((d) => { d.turns -= 1; if (all || d.turns <= 0) due += d.coins; });
    plr.beanDeliveries = all ? [] : plr.beanDeliveries.filter((d) => d.turns > 0);
    if (due > 0 && player == "p1") {
        p1.coins += due;
        showEventText(`The Bean Truck is back: +${due} coins.`,"block");
    }
}
/** Winning with a Bean Packager on your board: your biggest Bean Can becomes a Canned Goods card in your deck. */
function packAtBattleEnd() {
    if (!grid("p1").some((c) => c.name == "beanpackager" && !c.dying)) return;
    if (Object.values(p1.deck).filter((c) => c.name == "cannedgoods").length >= balanceRules.beanPackager.maxCanned) return;
    let can = grid("p1").filter((c) => c.name == "beancan" && !c.dying).sort((a,b) => (b.size ?? 0) - (a.size ?? 0))[0];
    if (!can) return;
    let key = addToDeck("p1","cannedgoods",["noclone"]);
    if (!key) return;
    Object.assign(p1.deck[key],{cansize: can.size, canenchanted: !!can.effects?.enchanted, canpackaged: !!can.packaged});
}
function factoryProgressText(card) {
    let xp = factoryXp(card), lvl = levelForXp(xp), next = balanceRules.beanFactory.levels[lvl+1];
    return `Bean Factory: Level ${lvl}, ${xp} XP` + (next != null ? ` (${next - xp} to Level ${lvl+1})` : " (max level)");
}
function beanUseMult(side) {
    return factoryLevel(side) >= 3 ? balanceRules.beanFactory.l3UseMult : 1;
}
/** Start of this side's turn: a level 2 Factory makes a free Bean Can. */
function beanFactoryTurnStart(side) {
    if (factoryLevel(side) < 2) return;
    if (summonCapped(side,"beancan")) {
        let can = grid(side).filter((c) => c.name == "beancan").pop();
        addFactoryXp(side,(can?.size ?? 0)*balanceRules.beanFactory.xpPerSize);
        if (side == "p1") showEventText("The Bean Factory made a Bean Can.","block");
    }
}
/** Engineer's Wrench atk bonus on one card, from the scrap its owner holds now. */
function applyScrapBonus(player,card) {
    if (!isMechanical(card)) return;
    clearStatMods(card,(m) => m.source == "engineerswrench");
    let wrench = Game[player].relics?.engineerswrench;
    let counted = Math.min(Game[player].scrap ?? 0, balanceRules.scrap.maxCounted);
    if (!wrench || counted <= 0) return;
    addStatMod(card,"atk",{mult: 1 + wrench.attr/100*counted, source: "engineerswrench"});
}
function refreshScrapBonus(player) {
    grid(player).forEach((c) => applyScrapBonus(player,c));
}
function showStats(player) {
    let healthBar = byId("health-bar-"+player);
    healthBar.style.width = Game[player].health/Game[player].maxhealth*120 +"px";
    byId("health-text-"+player).innerHTML = Game[player].health + " / " + Game[player].maxhealth;
    let manaText = byId("mana-text-"+player);
    manaText.innerHTML = Game[player].mana;
    let modDisplay = byId("mod-display-"+player);
    modDisplay.innerHTML = "";
    if (player == "p1" && p1.relics.glowrock) {
        // Glowrock: stack count on the rock, glowing brighter per stack (style.css .glowrock-badge[data-stacks])
        let stacks = p1.glowStacks ?? 0;
        let {maxStacks, manaPerStack} = balanceRules.glowrock;
        modDisplay.innerHTML += ` <span class='tooltipholder glowrock-badge' data-stacks='${stacks}'>${stacks}<span class='tooltip'>Glowrock: ${stacks}/${maxStacks} momentum<br><span class='text-mini'>+${stacks*manaPerStack} mana per turn. Destroy an enemy card this turn for +1, or lose 1.</span></span></span>`;
    }
    let scrap = Game[player].scrap ?? 0;
    if (scrap > 0 || (player == "p1" && p1.relics.engineerswrench)) {
        let wrench = player == "p1" ? p1.relics.engineerswrench : null;
        let bonus = wrench ? `<br>Engineer's Wrench: mechanical cards +${wrench.attr*Math.min(scrap,balanceRules.scrap.maxCounted)}% atk (${wrench.attr}% per scrap, up to ${balanceRules.scrap.maxCounted}).` : "";
        modDisplay.innerHTML += ` <span class='tooltipholder scrap-badge'>Scrap ${scrap}<span class='tooltip'>Scrap: ${scrap}<br><span class='text-mini'>Used by bean machines.${bonus}</span></span></span>`;
    }
    (Game[player].beanDeliveries ?? []).forEach((d) => {
        modDisplay.innerHTML += ` <span class='tooltipholder scrap-badge'>🚚 ${d.coins}<span class='tooltip'>Bean Truck: ${d.coins} coins arrive in ${d.turns} turn${d.turns == 1 ? "" : "s"}.</span></span>`;
    });
    if (modsOf(player).length > 0) {
        for (let i =0; i < modsOf(player).length; i++) {
            let mod = modsOf(player)[i];
            let flat = mod.name;
            let attr = mod.values.join(",");
            if (arrHas(Object.keys(modifiers),flat.toLowerCase())) {
                let zemod = modifiers[arrFirst(Object.keys(modifiers),flat.toLowerCase())];
                if (!zemod.img) { // no icon drawn (Meteor, Card Block...): a text badge instead of a broken image
                    modDisplay.innerHTML += ` <span class='tooltipholder countdown-badge'>${zemod.formal}<span class='tooltip'>${zemod.formal}<br><span class='text-mini'>${zemod.desc}<br>Mod Stats:${attr}</span></span></span>`;
                    continue;
                }
                modDisplay.innerHTML += ` <span class='tooltipholder'><img class='ico' src='img/modifiers/${zemod.img}'/><span class='tooltip'>${zemod.formal}&emsp;<img class='ico' src='img/modifiers/${zemod.img}'/><br><span class='text-mini'>${zemod.desc}<br>Mod Stats:${attr}</span></span></span>`;
            }
        }
        
    }
    Object.keys(Game[player].effects).forEach((key) => {
        let effect = Game[player].effects[key];
        let attr = effect.attr;
        if (!effect.img) { // countdowns (Armageddon): the turns left as a badge, so both sides can read it
            modDisplay.innerHTML += ` <span class='tooltipholder countdown-badge'>${effect.formal} ${attr.time}<span class='tooltip'>${effect.formal}: ${attr.time} turn${attr.time == 1 ? "" : "s"} left<br><span class='text-mini'>${effect.desc}</span></span></span>`;
            return;
        }
        let attr_str = "";
        Object.keys(attr).forEach((key) => {
            attr_str += key+": "+attr[key]+"; ";
        });
        modDisplay.innerHTML += ` <span class='tooltipholder'><img class='ico' src='img/player_effects/${effect.img}'/><span class='tooltip'>${effect.formal}&emsp;<img class='ico' src='img/player_effects/${effect.img}'/><br><span class='text-mini'>${effect.desc}<br>EFfect Stats:${attr_str}</span></span></span>`;
    });
}
function getPosition(elem) {
    if (elem == null || elem == undefined) {
        return false;
    }
    let rect = elem.getBoundingClientRect();
    return [rect.left+window.scrollX,rect.top+window.scrollY]; // page coordinates: indicators are absolute in <body>
}
/**
 * Displays a small text indicator at given pos. Can be found by using elem.x and elem.y
 * @param {[x,y]} pos The position as an array [x,y]
 * @param {String} text The text displayed
 * @param {String} type The type of design
 */
function indicators(pos,text,type="default",dy = 0) {
    if (!pos) {
        return false;
    }
    pos = [pos[0]+70,pos[1]+dy];
    let elem = document.createElement("div");
    elem.className = "indicator ind-"+type; // colours: style.css
    elem.innerHTML = text;
    elem.style.setProperty("--x",`${pos[0]}px`);
    elem.style.setProperty("--y",`${pos[1]}px`);
    document.body.appendChild(elem);
    elem.addEventListener("animationend", () => elem.remove(), { once: true });
}
/**
 * Keeps a card's stat line (mana, hp, atk, Advance, rock armor, charge...) on one row: when it's wider than the
 * card, the whole row is scaled down to fit (transform, so it's exact: a browser's minimum font size or emoji
 * widths can't make it overflow, and the layout doesn't change). Cards not on screen keep the full size.
 */
function fitStatLine(text,wrapper) {
    text.style.transform = "";
    let room = wrapper.clientWidth - 12; // 6px in from each side of the frame
    let width = text.scrollWidth; // the row at full size (a transform doesn't change it)
    if (room <= 0 || width <= room) return;
    text.style.transform = `scale(${room/width})`; // style.css: shrinks toward its bottom-left corner
}
/**
 * Card tile sizes in px. displayCard puts the size on the tile as --tile-w / --tile-h, and style.css sizes the
 * tile, its art, foils and frame (+10 wide, +20 tall) from those. Board cards are elements with class "card".
 */
const CARD_TILE_SIZES = {
    tile:        {w: 140, h: 160}, // hand picks, shop, loot, backpack, data tabs
    tileNarrow:  {w: 126, h: 144}, // the same on screens up to NARROW_SCREEN wide
    board:       {w: 126, h: 144}, // the battle board (its grid cells are 136×164)
    boardNarrow: {w: 124, h: 142}, // the smallest that keeps every stat line on one row (frame 134×162)
};
const NARROW_SCREEN = "(max-width:950px)";
function cardTileSize(elem) {
    let narrow = window.matchMedia(NARROW_SCREEN).matches;
    if (elem.classList.contains("card")) return narrow ? CARD_TILE_SIZES.boardNarrow : CARD_TILE_SIZES.board;
    return narrow ? CARD_TILE_SIZES.tileNarrow : CARD_TILE_SIZES.tile;
}
function setCardTileSize(elem) {
    let size = cardTileSize(elem);
    elem.style.setProperty("--tile-w",size.w+"px");
    elem.style.setProperty("--tile-h",size.h+"px");
}
/** Re-sizes the card tiles on screen when the window crosses NARROW_SCREEN. */
function watchCardTileSizes() {
    window.matchMedia(NARROW_SCREEN).addEventListener("change",() => document.querySelectorAll(".card-tile").forEach(setCardTileSize));
}
/** The small stat icons on card tiles (also used on the character select screen). */
const STAT_ICONS = {
    heart: "https://upload.wikimedia.org/wikipedia/commons/thumb/f/f1/Heart_coraz%C3%B3n.svg/250px-Heart_coraz%C3%B3n.svg.png",
    sword: "https://cdn-icons-png.flaticon.com/512/9774/9774388.png",
};
function displayCard(elem,card) {
    // size: CARD_TILE_SIZES above; position, border and art layout: .card-tile in style.css
    elem.classList.remove("relic-tile","consumable-tile");
    elem.classList.add("card-tile");
    setCardTileSize(elem);
    let id = elem.getAttribute("id");
    elem.classList.toggle("feebolum-coated",!!card?.feebolum); // Feebolum Coating (style.css)
    if (elem.classList.contains("feebolum-coated")) elem.title = "Coated in feebolum: +25% attack, Brittle in battle.";
    else if (elem.title.startsWith("Coated in feebolum")) elem.title = "";
    if (card != null && card != undefined) {
        
        if (Object.keys(card.effects).length > 0) {
            elem.innerHTML += "<br>";
            for (let effect in card.effects) {
                elem.innerHTML += card.effects[effect].formal+" "+card.effects[effect].attr.s;
                if (Object.keys(card.effects).length > 1) {
                    elem.innerHTML += " | ";
                }
            }
        }
        // -- CARD IMAGES //
        
        byId(elem.id+"-imgwrapper")?.remove(); // delete if image existed before
        byId(elem.id+"-timer")?.remove();
        let imgwrapper = document.createElement("img");
        imgwrapper.id = elem.id+"-imgwrapper"; // IMPORTANT FOR IMG REMOVAL
        imgwrapper.className = "card-art";
        elem.appendChild(imgwrapper);
        imgwrapper.addEventListener("error",() => imgwrapper.classList.add("is-hidden"));
        imgwrapper.alt = "";
        imgwrapper.src = `img/cards/${tryAccess(card,"img",card.name+".png")}`;
        let tempimg = "url()";
        if (card.img != "" && card.name == "oblivion" && card.manause == 1 && card.cool == 2) {
            imgwrapper.src="img/cards/enragedoblivion.png";
        }
        for (let effect in card.effects) {
            let data = card.effects[effect];
            if (Object.hasOwn(data,"img")) {
                tempimg += `, url(img/foils/${data.img})`;
            }
        }
        if (tempimg.length >= 5) {
            let extraimg = document.createElement("div");
            extraimg.className = "card-foils";
            extraimg.style.backgroundImage = tempimg; // the effects' foil art (data)
            elem.appendChild(extraimg);
        }
        if (Object.hasOwn(card,"maskeffect")) {
            elem.style.mask = "url(#"+card.maskeffect+")";
        }

        // -- CARD WRAPPER -- 
        byId(elem.id+"-cardwrapper")?.remove();
        let cardWrapper = document.createElement("div");
        cardWrapper.id = elem.id+"-cardwrapper"; // identify for removal later
        cardWrapper.className = "card-wrap";
        elem.appendChild(cardWrapper); // (position and size: .card-tile > .card-wrap)
        let cardText = document.createElement("span");
        cardText.className = "card-wrap-text";
        cardWrapper.appendChild(cardText);
        if (Object.hasOwn(card,"manause")) {
            cardText.innerHTML += `<span class='mana-display stat-mana'></span> ${manaCost(card)} &ensp;`;
        }
        if (Object.hasOwn(card,"hp")) {
            cardText.innerHTML += `<img class='stat-icon' src='${STAT_ICONS.heart}'> ${card.hp} &ensp;`;
        }
        if (Object.hasOwn(card,"atk")) {
            cardText.innerHTML += `<img class='stat-icon' src='${STAT_ICONS.sword}'> ${card.atk ?? 0} &ensp;`;
        }
        if (card.name == "beanfactory") {
            cardText.innerHTML += `<span class="card-size" title="Bean Factory level">Lv ${levelForXp(factoryXp(card))}</span> &ensp;`;
        }
        if (Object.hasOwn(card,"size")) { // Bean Can: Size
            cardText.innerHTML += `<span class="card-size" title="Size: eats for this, throws for twice this${card.packaged ? " (packaged)" : ""}">🫘 ${card.size}${card.packaged ? "📦" : ""}</span> &ensp;`;
        }
        if (card.heal > 0) { // Grand Feast (heal 0) heals to full: no number
            cardText.innerHTML += `<img class='stat-icon' src='img/other/heal.svg' alt='heal'> ${card.heal ?? 0} &ensp;`;
        }
        if (card.advance && card.advanceStacks) {
            cardText.innerHTML += `<span class="card-advance">▲+${card.advance*card.advanceStacks}</span> `;
        }
        if (card.stoneArmor > 0) {
            cardText.innerHTML += `<span class="card-stonearmor" title="Armor: takes this much off every hit">🪨${card.stoneArmor}</span> `;
        }
        if (card.ability?.chargeuse) {
            let ready = (card.charge ?? 0) >= card.ability.chargeuse;
            cardText.innerHTML += `<span class="card-charge${ready ? " ready" : ""}">⚡${card.charge ?? 0}/${card.ability.chargeuse}</span>`;
        }
        fitStatLine(cardText,cardWrapper);
        elem.classList.toggle("cooling",tryAccess(card,"coolleft") > 0); // the art fades and blurs while on cooldown
        if (tryAccess(card,"coolleft") > 0) {
            let cooldownText = document.createElement("span");
            cooldownText.className = "card-badge badge-cooldown";
            elem.append(cooldownText);
            cooldownText.innerHTML += `<img src='img/other/cooldown.png'> ${card.coolleft}`;
        } else {
            if (tryAccess(card,"timer") > 0) {
                let timerText = document.createElement("span");
                timerText.id = elem.id+"-timer";
                timerText.className = "card-badge badge-timer";
                elem.append(timerText);
                timerText.innerHTML += `<img src='img/other/timer.png'> ${card.timer}`;
            }
        }

        // TODO: change heart & sword icon in the bottom text to own art + fix hourglass design
        // -- TOOLTIP HANDLER --
       // ! deprecated to make change data, not replace byId(elem.id+"-tooltip")?.remove();
        let tooltip;
        let existed = false; // track if making new tooltip
        if (byId(elem.id+"-tooltip")) {
            
            existed = true;
            tooltip = byId(elem.id+"-tooltip")
        } else {
            tooltip = document.createElement("span");
        }
        // TODO: remove the two lines below as they are not necessary.
        tooltip.className = "card-tooltip";
        tooltip.id = elem.id+"-tooltip";
        let zehtml = `<h3 class="tip-title">${card.formal} <span class="tip-level rarity-${cardRarityOf(card.name)}">[${card.level ?? 0}]</span></h3>`;
        // stats handler
        if (card.exposed) {
            zehtml += `<p class="tip-tag tip-exposed"><b>EXPOSED</b>: targeted first until its side's next turn</p>`;
        }
        if (card.armor) {
            zehtml += `<p class="tip-tag tip-armor"><b>ARMOR ${card.armor}</b>: each hit deals ${card.armor} less</p>`;
        }
        if (card.stoneArmor > 0) {
            zehtml += `<p class="tip-tag tip-armor"><b>ROCK ARMOR ${card.stoneArmor}</b>: takes ${card.stoneArmor} off every hit; lost when the card is used</p>`;
        }
        if (card.unblockable) {
            zehtml += `<p class="tip-tag tip-unblockable"><b>UNBLOCKABLE</b>: its hits ignore camouflage, phased, armor and block</p>`;
        }
        if (card.shield) {
            zehtml += `<p class="tip-tag tip-shield"><b>SHIELD ${shieldLeft(card)}/${card.shield}</b>: blocks the first ${card.shield} hit${card.shield > 1 ? "s" : ""} each ${card.shieldcool} round${card.shieldcool > 1 ? "s": ""}</p>`;
        }
        if (card.thorns) {
            zehtml += `<p class="tip-tag tip-thorns"><b>THORNS ${card.thorns}</b>: attackers take ${card.thorns} damage</p>`;
        }
        if (card.unique) {
            zehtml += `<p class="tip-tag tip-unique"><b>UNIQUE</b>: only one copy in your deck</p>`;
        }
        if (card.uniqueinventory) {
            zehtml += `<p class="tip-tag tip-unique"><b>ONE ON BOARD</b>: no other copy is drawn while this card is on your board</p>`;
        }
        if (card.grow) {
            zehtml += `<p class="tip-tag tip-grow"><b>GROWS</b>: +${card.grow.atk} atk, +${card.grow.hp} max hp at the start of each of its turns (${card.growth ?? 0}/${card.grow.max})</p>`;
        }
        let counter = CARD_ABILITIES[card.name]?.tipText?.(card);
        if (counter) zehtml += `<p class="tip-tag tip-counter">${counter}</p>`;
        if (card.taunt) {
            zehtml += `<p class="tip-tag tip-taunt"><b>TAUNT</b>: enemy default attacks hit it first</p>`;
        }
        if (card.reach) {
            zehtml += `<p class="tip-tag tip-reach"><b>REACH</b>: ${card.reach == "pierce" ? "pierces its target and the card behind it; can't target the last card" : "only the back half of the enemy line (default: the last card)"}</p>`;
        }
        if (card.centersplash) {
            zehtml += `<p class="tip-tag tip-reach"><b>SPLASH</b>: both neighbours take 25%–60% atk, more the closer the target is to the middle</p>`;
        }
        if (card.advance) {
            zehtml += `<p class="tip-tag tip-advance"><b>ADVANCE ${card.advance}</b>: +${card.advance} atk per slot pushed forward (not swaps), max ${ADVANCE_MAX_STACKS}${card.advanceStacks ? ` — stored +${card.advance*card.advanceStacks} (${card.advanceStacks}/${ADVANCE_MAX_STACKS})` : ""}</p>`;
        }
        if (card.rearguard) {
            let side = grid("p1").includes(card) ? "p1" : "p2";
            let slots = slotsBehindFront(card,side);
            zehtml += `<p class="tip-tag tip-rearguard"><b>REARGUARD ${card.rearguard}</b>: +${card.rearguard}% atk per card in front (max ${REARGUARD_MAX_SLOTS})${grid(side).includes(card) ? ` — now +${card.rearguard*slots}%` : ""}</p>`;
        }
        if (card.overflow) {
            zehtml += `<p class="tip-tag tip-overflow"><b>OVERFLOW</b>: a kill carries extra damage to the next card</p>`;
        }
        if (card.moved) {
            zehtml += `<p class="tip-tag tip-moved"><b>MOVED</b>: can't act until your next turn</p>`;
        }
        if (card.activated) {
            zehtml += `<p class="tip-tag tip-armed"><b>ARMED</b>: snaps the next attacker of a card next to it</p>`;
        } else if (card.activating) {
            zehtml += `<p class="tip-tag tip-armed"><b>ARMING</b>: armed at the end of this turn</p>`;
        }
        zehtml += `<p class="tip-body">HP: ${card.hp}${card.maxhp != undefined ? "/"+card.maxhp : ""}`;
        if (Object.hasOwn(card,"atk")) {
            zehtml += `&ensp; ATK: ${card.atk}`;
        }
        if (Object.hasOwn(card,"heal")) {
            zehtml += `&ensp; HEAL: ${card.heal}`;
        }
        if (Object.hasOwn(card,"ammo")) {
            zehtml += `<br> AMMO: ${card.ammo}`;
            if (Object.hasOwn(card,"maxammo")) {
                zehtml += `/${card.maxammo}`;
            }
        }
        if (Object.hasOwn(card,"uses")) {
            zehtml += `<br> USES LEFT: ${card.uses}`;
        }
        if (Object.hasOwn(card,"timer")) {
            zehtml += `<br> TIMER LEFT: ${card.timer}`;
        }
        if (card.ability?.chargeuse) {
            // the charge lives on the card itself (it used to read card.ability.charge, which never exists, so it never showed)
            let ready = (card.charge ?? 0) >= card.ability.chargeuse;
            zehtml += `<br> CHARGE: ${card.charge ?? 0}/${card.ability.chargeuse}${ready ? " — READY" : ""}`;
            if (card.name == DINO) zehtml += `<br><span class="tip-tag">+1 per Cheese Dino card you use (Cleaver, Deadstep, himself)</span>`;
        }
        if (card.name == "beanfactory") {
            zehtml += `<br> ${factoryProgressText(card).replace("Bean Factory: ","").toUpperCase()}`;
        }
        if (Object.hasOwn(card,"storedmana")) {
            zehtml += `<br> STORED MANA: ${card.storedmana}`;
        }
        // info handler
        zehtml += `<p class="tip-body">${card.desc}<br>`;
        if (Object.hasOwn(card,"advdesc")) {
            zehtml += `${card.advdesc}<br>`;
        }
        zehtml += '</p>';
        // every ${key} the card has; ones it doesn't stay for annotateText (they show as [key])
        zehtml = fillTemplate(zehtml,card);
        tooltip.innerHTML = zehtml;
        annotateText(tooltip);
        elem.addEventListener("mouseenter", (e) => {
            tooltip.style.visibility = "visible";
            const offset = 14;
            let left = e.clientX + offset;
            let top = e.clientY + offset;

            const rect = tooltip.getBoundingClientRect();

            if (left + rect.width > window.innerWidth) {
                left = e.clientX - rect.width - offset;
            }

            if (top + rect.height > window.innerHeight) {
                top = e.clientY - rect.height - offset;
            }

            tooltip.style.left = left + "px";
            tooltip.style.top = top + "px";
        });
        elem.addEventListener("mousemove", (e) => {
            const offset = 14;
            let left = e.clientX + offset;
            let top = e.clientY + offset;

            const rect = tooltip.getBoundingClientRect();

            if (left + rect.width > window.innerWidth) {
                left = e.clientX - rect.width - offset;
            }

            if (top + rect.height > window.innerHeight) {
                top = e.clientY - rect.height - offset;
            }

            tooltip.style.left = left + "px";
            tooltip.style.top = top + "px";
        });

        elem.addEventListener("mouseleave", () => {
            tooltip.style.visibility = "hidden";
        });
        if (!existed) {
            
            byId("global-tooltips").appendChild(tooltip);
        }
    } else {
        elem.innerHTML = "NO CARD";
        elem.style.backgroundImage = null;  
    }
    if (selectedCards.includes(elem.id)) {
        byId(elem.id+"-cardwrapper").classList.add("selected");
    } else {
        unborder(elem.id);
    }
}
/**
 * Live parts of relic/item text: `.LIVE{name}` in data is replaced by LIVE_TEXT[name]().
 * (Replaces the old `.EXEC{code}` eval: data text never runs as code.)
 */
const LIVE_TEXT = {
    time: () => { let d = new Date(); return d.getHours()+":"+String(d.getMinutes()).padStart(2,"0"); }, // Rusty Watch
    knowledge: () => Object.hasOwn(p1.relics,"knowledgejar") ? randItem(importantoknowledgo) : "", // Jar of Knowledge
    fresh: () => p1?.relics?.prizecatch?.attr ?? "", // Prize Catch: battles until it spoils
};
/**
 * Fills ${key} in a description from obj; dotted paths reach into objects (${grow.atk}).
 * Keys obj doesn't have stay as they are (annotateText shows them as [key]).
 */
function fillTemplate(text,obj) {
    return String(text ?? "").replace(/\$\{([\w.]+)\}/g,(whole,path) => {
        let value = path.split(".").reduce((o,k) => (o == null ? undefined : o[k]),obj);
        return (value == null || typeof value == "object") ? whole : value;
    });
}
function liveText(text) {
    return String(text ?? "").replace(/\.LIVE\{(\w+)\}/g,(match,key) => LIVE_TEXT[key]?.() ?? "");
}
function displayRelic(elem,relic) {
    elem.classList.remove("card-tile","consumable-tile");
    elem.classList.add("relic-tile"); // 120×120 (style.css)
    
    elem.innerHTML = "<span class='title'>"+relic.formal+":</span><br>"+relic.rarity+" RARITY | ";
    elem.innerHTML += "<br><hr><span class='desc'>"+relic.desc+"</span>";
    elem.style.backgroundImage = relic.img != "" ? "url(img/relics/"+relic.name+".png)" : "url()";
    elem.classList.add("tooltipholder");
    let relictooltip = document.createElement("span");
    relictooltip.className = "tooltip";
    let secretdesc ="";
    if (tryAccess(p1.relics,"knowledgejar",false) != false) {
        secretdesc = `<br><i>${tryAccess(relic,"secretdesc",'')}</i>`;
    }
    relictooltip.innerHTML = `<h3 class="tip-title">${relic.formal} <span class="tip-level rarity-${relic.rarity}">[${RARITY_NAMES[relic.rarity] ?? "?"}]</span></h3><p class="tip-body">${relic.desc}<br><br>${liveText(fillTemplate(relic.advdesc,relic))}<br><br>Current relic stats: ${relic.attr.toString()}${secretdesc}</p>`;
    elem.appendChild(relictooltip);
}
function displayItem(elem,item) {
    elem.classList.remove("card-tile","consumable-tile");
    elem.classList.add("relic-tile"); // 120×120 (style.css)
    elem.innerHTML = "<span class='title'>"+item.formal+":</span>";
    elem.innerHTML += "<br><hr><span class='desc'>"+item.desc+"</span>";
    elem.style.backgroundImage = item.img != "" ? "url(img/items/"+item.name+".png)" : "url()";
    elem.classList.add("tooltipholder");
    let itemtooltip = document.createElement("span");
    itemtooltip.className = "tooltip";
    let zehtml = `<h3 class="tip-title">${item.formal}</h3><p class="tip-body">${item.desc}<br><br>${liveText(item.advdesc)}<br><br>${item.attrname}: ${item.attr.toString()}</p>`;
    itemtooltip.innerHTML = zehtml;
    elem.appendChild(itemtooltip);
}
function displayConsumable(elem,item) {
    // ! Consumables are items that are able to be used in battle. All consumables should have images.
    elem.classList.remove("card-tile","relic-tile");
    elem.classList.add("consumable-tile"); // 50×50 (style.css)
    elem.style.backgroundImage = item.img != "" ? "url(img/items/"+item.name+".png)" : "url()";
    elem.classList.add("tooltipholder");
    let itemtooltip = document.createElement("span");
    itemtooltip.className = "tooltip";
    let zehtml = `<h3 class="tip-title">${item.formal}</h3><p class="tip-body">${item.desc}<br><br>${liveText(item.advdesc)}<br><br>${item.attrname}: ${item.attr.toString()}</p>`;
    itemtooltip.innerHTML = zehtml;
    elem.appendChild(itemtooltip);
}
// BATTLE TEXT
/**
 * Phases text in/out, requiring text as it decreases/increases font size
 * @param {HTMLElement} elem Which element to fade
 * @param {Boolean} show Whether or not the text shows. True: fade the text in. False: fade out the text 
 */
function phaseText(elem,show) {
    let previousFontSize = elem.style.fontSize;
    let previousTransition = elem.style.transition;
    if (show) {
        
        elem.style.fontSize = 0; // display
        elem.style.opacity = 0;
        if (elem.style.display == "none") {
            elem.style.display = "block" // maybe allow an option to change this?
        }
        elem.style.transition = '0.5s ease-in-out';
        elem.style.opacity = 1;
        elem.style.fontSize = previousFontSize;
        window.setTimeout(function() {
            elem.style.transition = previousTransition;
        },800);
    } else {
        elem.style.opacity = 1;
        if (elem.style.display == "none") {
            elem.style.display = "block" // maybe allow an option to change this?
        }
        elem.style.transition = '0.5s ease-in-out';
        elem.style.opacity = 0;
        elem.style.fontSize = 0; // display
        
        window.setTimeout(function() {
            elem.style.display = "none";
            elem.style.transition = previousTransition;
            elem.style.fontSize = previousFontSize;
        },800);
    }
}
function showEventText(text,style) {
    let elem = document.createElement("p");
    elem.innerHTML = text;
    elem.className = "event-text ev-"+style; // colours: style.css
    byId("battle-events").appendChild(elem);
    phaseText(elem,true);
    window.setTimeout(phaseText,3000,elem,false);
    
}

// BATTLE FUNCTIONS

function checkDead() {
    if (p1.health < 1) {
        resetBattleUI();
        fullSD(gamescreen,menuscreen,"none","block");
        fullSD(adventurescreen,menuscreen,"none","block");
        fullSD(startmodsscreen,menuscreen,"none","block");
        fullSD(characterselectscreen,menuscreen,"none","block");
        sob = 2;
        gametitle.innerHTML = "You Lose..";
        setMenuAction("restart");
        clearSavedRun(); // the run is over
        openBtn.forEach((btn) => setShown(btn,false));
        
    }
}
/**
 * 
 * @param {Object} player 
 * @param {String} relic 
 * @param {*} changes 
 */
function addRelic(player,relic,changes=null) {
    let plr = Game[player];
    if (!relics[relic]) return false;
    if (Object.hasOwn(plr.relics,relic)) {
        // Phase 5: relics are unique (no more attrincrease stacking). A fixed reward you already own pays half its price instead.
        if (player == "p1") {
            let refund = Math.round(relicPrice(relic,false)/2);
            plr.coins += refund;
            if (typeof invspecial != "undefined" && invspecial) invspecial.innerHTML = `You already have ${relics[relic].formal}: +${refund} Coda Coins instead.`;
        }
        return false;
    }else {
        Game[player].relics[relic] = structuredClone(relics[relic]);
        // Phase 5: Life Capsule / Trash Can / Soul Lantern no longer give flat stats (see their reworks)
    }
    if (changes) {
        Game[player].relics[relic].attr = changes;
    }
}
/**
 * Adds item to player's inventory
 * @param {Object} player Player that gains item
 * @param {String} item Name of item
 * @param {*} attr Item attributes
 */
function addItem(player,item,attr) {
    if (tryAccess(Game[player].items,item) != false) {
        if (attr) {
            if (Array.isArray(attr) == false) {
                Game[player].items[item].attr += attr;
            } else {
                for (let i = 0; i < attr.length; i++) {
                    Game[player].items[item].attr[i] += attr[i];
                }
            }
            
        }
    } else {
        Game[player].items[item] = structuredClone(items[item]);
        if (attr) {
            if (Array.isArray(attr) == false) {
                Game[player].items[item].attr += attr;
            } else {
                for (let i = 0; i < attr.length; i++) {
                    Game[player].items[item].attr[i] += attr[i];
                }
            }
            
        }
    }
    
}
/**
 * Removes (attr of) item to player's inventory
 * @param {Object} player Player that gains item
 * @param {String} item Name of item
 * @param {*} attr Item attributes (to remove)
 */
function removeItem(player,item,attr) {
    if (tryAccess(Game[player].items,item) != false) {
        if (Array.isArray(attr) == false) {
            Game[player].items[item].attr -= attr;
            if (Game[player].items[item].attr <= 0) {
                delete Game[player].items[item];
            }
        } else {
            let all0 = true;
            for (let i = 0; i < attr.length; i++) {
                Game[player].items[item].attr[i] -= attr[i];
                if (Game[player].items[item].attr[i] > 0) {
                    all0 = false;
                }
            }
            if (all0 == true) {
                delete Game[player].items[item];
            }
        }
    }
}
function hasItem(player,item,attr) {
    if (tryAccess(Game[player].items,item) != false) {
        if (Array.isArray(attr) == false) {
            if (Game[player].items[item].attr >= attr) {
                return true;
            }
            return false;
        } else {
            for (let i = 0; i < attr.length; i++) {
                if (Game[player].items[item].attr[i] <= attr[i]) {return false;}
            }
            return true;
        }
    }
}
/** What each consumable does when used in battle: (data, side) => false to refuse (nothing is used up). */
const CONSUMABLE_EFFECTS = {
    crimsonwheatjuice(data,side) {
        grid(side).forEach((card) => { card.effects = {}; }); // remove all effects
    },
    codacola(data,side) {
        Game[side].health += data.heal ?? 40;
        if (side == "p1") capPlayerHealth();
        showEventText(`Coda Cola: +${data.heal ?? 40} health`,"heal");
    },
    manapowdersachet(data,side) {
        Game[side].mana += data.mana ?? 3;
        showEventText(`+${data.mana ?? 3} mana`,"mana");
    },
    cardmagnet(data,side) { // drawn at the start of your next turn (playerTurn)
        Game[side].magnetDraws = (Game[side].magnetDraws ?? 0) + (data.draws ?? 3);
        showEventText(`Card Magnet: ${Game[side].magnetDraws} free draws at the start of your next turn`,"block");
    },
    crimsontelescope(data,side) { // blinded this turn (no picking enemy targets), +strength% damage this turn
        let plr = Game[side];
        plr.blinded = true; // cleared at that side's turnover
        let key = arrFirst(Object.keys(plr.effects),"strength"); // only the first Strength counts in applyMitigation
        if (key) plr.effects[key].attr.multiplier += data.strength ?? 50;
        else addPlayerEffect(side,"strength",{multiplier: data.strength ?? 50, time: 1});
        if (side == "p1") selectedUids = selectedUids.filter((uid) => !Game.p2.inventory[uid]); // enemy picks are gone
        showEventText(`The Red Star burns your eyes: +${data.strength ?? 50}% damage, but no picking enemy targets this turn`,"critical");
    },
    lilysoap(data,side) {
        grid(side).forEach((c) => addEffect(c,"bubbly",{s:data.bubbly ?? 15,t:2,d:5},true,{s:data.bubbly ?? 15}));
    },
    ghostburger(data,side) { // t:2 so it lasts through the enemy's turn (it expires at your next turnover)
        grid(side).slice(0,data.cards ?? 4).forEach((c) => addEffect(c,"camouflaged",{s:1,t:2}));
    },
    photographofwind(data,side) { // the draw pile reshuffles now (you can draw at once), and Advance cards gain stacks as if they'd moved
        if (side == "p1") {
            reload();
            reloading = false; // no waiting: the new draw order is ready
            showNextCard();
        }
        let n = data.advanceStacks ?? 2;
        grid(side).filter((c) => c.advance).forEach((c) => { c.advanceStacks = Math.min(ADVANCE_MAX_STACKS, (c.advanceStacks ?? 0) + n); });
        showEventText("A gust of wind! Draw pile reshuffled, Advance +"+n,"critical");
    },
    filomeatjerky(data,side) { // your other player effects last `turns` longer (not Armageddon's countdown), then heal `heal` a turn for `turns` turns
        let turns = data.turns ?? 3;
        Object.values(Game[side].effects).forEach((e) => { if (e.name != "armageddon") e.attr.time += turns; });
        addPlayerEffect(side,"nourished",{heal: data.heal ?? 10, time: turns});
        showEventText(`Filo Meat Jerky: heal ${data.heal ?? 10} for ${turns} turns, effects last ${turns} turns longer`,"heal");
    },
    bucketoffluoresce(data,side) {
        grid(side).forEach((c) => {
            for (let effect in c.effects) {
                if (!HARMFUL_EFFECTS.includes(effect)) continue;
                delete c.effects[effect];
                clearStatMods(c,(m) => m.until == "effect:"+effect);
            }
        });
        showEventText("Bad effects washed away!","heal");
    },
};
function useConsumable(player,consumable) {
    let user = Game[player];
    let inv = user.consumables;
    let data = inv[consumable];
    let defaultUsage = (!tryAccess(data,""))
    if (CONSUMABLE_EFFECTS[data.name]?.(data,player) === false) return;
    if (defaultUsage) {data.attr -= 1;};
    // make sure to change this part in the future in case there are consumables with inf. uses
    if (data.attr <= 0) {
        removeConsumable(player,consumable);
    }
    update();
}
function removeConsumable(player,consumable) {
    delete Game[player].consumables[consumable];
    delete Game[player].items[consumable];
}
function distinctName(names,name) {
    if (names.includes(name)) {
        let i2 = 0;
        do {
            i2++;
        } while (i2 <1000 && names.includes(name));
        
        if (names.includes(name+i2) == false) {
            return name+i2;
        }
    } else {
        return name;
    }
}
// -- DIFFICULTY --
// Every difficulty number lives here. A mode missing a key uses DIFFICULTY_DEFAULTS.
// card rules: hp always applies; atk only to Attack cards; heal only to Healing cards.
// Each rule is applied in order: set, add, mult, then min.
const DIFFICULTY_DEFAULTS = {
    card: {},
    playerHealth: 1,    // multiplier on starting health/maxhealth (setStartMod)
    playerManaGain: 1,  // multiplier on managain (setStartMod)
    enemyHealth: 1,     // multiplier on enemy health (startBattle)
    deathModeHeal: 0,   // health both sides regain on each DEATH MODE step (turnover)
    cardDecay: 0,       // hp your grid cards lose every turn (turnover)
};
const DIFFICULTY = {
    Easy: {
        card: { hp: {mult: 1.5}, atk: {mult: 1.5}, heal: {mult: 1.5} },
        playerHealth: 2,
        playerManaGain: 2,
        enemyHealth: 0.7,
    },
    Hard: {
        card: { hp: {mult: 0.8, min: 5}, atk: {mult: 0.8, min: 5}, heal: {mult: 0.8, min: 5} },
        playerHealth: 0.7,
        enemyHealth: 1.2,
        deathModeHeal: 20,
    },
    Insane: {
        card: { hp: {add: -35, min: 5}, atk: {mult: 0.6, min: 5}, heal: {add: -20, min: 5} },
        deathModeHeal: 50,
    },
    Cataclysm: {
        card: { hp: {mult: 0.5, min: 5}, atk: {mult: 0.5, min: 5}, heal: {set: 0} },
        playerHealth: 0.2,
        enemyHealth: 2,
        deathModeHeal: 70,
        cardDecay: 20,
    },
};
/** A difficulty value for the current mode, e.g. difficultyScale("enemyHealth"). */
function difficultyScale(kind) {
    let mode = DIFFICULTY[currentmode] ?? {};
    return mode[kind] ?? DIFFICULTY_DEFAULTS[kind];
}
/** Scales a freshly drawn player card's hp/atk/heal for the current mode. */
function applyCardDifficulty(key) {
    let rules = difficultyScale("card");
    let applies = { hp: true, atk: key.type == "Attack", heal: key.type == "Healing" };
    for (let stat in rules) {
        if (!applies[stat]) continue;
        let r = rules[stat];
        if (r.set != undefined) key[stat] = r.set;
        if (r.add != undefined) key[stat] += r.add;
        if (r.mult != undefined) key[stat] *= r.mult;
        if (r.min != undefined && key[stat] < r.min) key[stat] = r.min;
    }
}
// -- CARDS ENTERING PLAY (Phase 6: drawCard split into one function per job) --
/** A free key in a deck-like table: name, name1, name2, ... */
function freeDeckKey(table,name) {
    if (!Object.hasOwn(table,name)) return name;
    let i = 1;
    while (Object.hasOwn(table,name+i)) i++;
    return name+i;
}
/** Stores a card in a deck-like table (deck, battledeck) under a free key; the key becomes its `source`. */
function storeInDeckTable(table,card) {
    let key = freeDeckKey(table,card.name);
    card.source = key;
    table[key] = card;
    return key;
}
/** Hp/atk/heal are whole numbers. */
function roundCardStats(card) {
    card.hp = Math.round(card.hp);
    if (Object.hasOwn(card,"atk")) card.atk = Math.round(card.atk);
    if (Object.hasOwn(card,"heal")) card.heal = Math.round(card.heal);
}
/** A deck copy of a card: permanent stats only (battle-only fields stay on board copies). */
function deckCopy(card) {
    let copy = structuredClone(card);
    copy.effects = {};
    delete copy.deckUid;
    delete copy.base;
    delete copy.statMods;
    delete copy.maxhp;
    copy.uid = newUid();
    return copy;
}
/**
 * Puts a card on the board. `card` is a name or "name?query" (your deck's version if you own one by that key, else the
 * template) or a card object (copied: a clone of a board card keeps its stats, base and modifiers, not its effects).
 * opts: {source, query, freshMods (summons: no foils), difficulty (normal draws: applyCardDifficulty)}
 */
function placeCard(player,card,opts = {}) {
    let plr = Game[player];
    if (typeof card == "string" && card.includes("?")) { // "name?query"
        let [name, inline] = card.split("?");
        return placeCard(player,name,{...opts,query:"?"+inline+(opts.query ? ";"+opts.query.replace("?","") : "")});
    }
    let template = typeof card == "string" ? (plr.deck?.[card] ?? cards[card]) : card;
    if (!template) return null;
    let key = structuredClone(template);
    if (opts.source) key.source = opts.source;
    if (!Object.hasOwn(key,"uses") && Object.hasOwn(cards[key.name] ?? {},"uses")) key.uses = cards[key.name].uses; // decks saved before a card became single use
    for (let field of ["healgain","burstpercent","bursttargets"]) { // decks saved before the Healing Orb overhaul
        if (!Object.hasOwn(key,field) && Object.hasOwn(cards[key.name] ?? {},field)) key[field] = cards[key.name][field];
    }
    key.effects = {};
    key.deckUid = key.deckUid ?? key.uid ?? null; // a clone of a board card keeps the original's deck link
    key.uid = newUid();
    insertIntoGrid(player,key);
    if (opts.freshMods) key.cardmods = [];
    if (opts.query) changePropertiesByQuery(key,opts.query);
    playAudio("sounds/draw-card.mp3");
    if (opts.difficulty) {
        applyCardDifficulty(key);
        roundCardStats(key);
    }
    onCardEntersBoard(player,key);
    roundCardStats(key);
    if (player == "p2" && deathModeLevel > 0 && !(key.statMods ?? []).some((m) => m.source == "deathmode")) {
        addStatMod(key,"atk",{mult:1+DEATH_MODE_ATK*deathModeLevel,source:"deathmode"}); // cards drawn late get the current bonus
    }
    if (key.name == "ash") applyAshWeakness(player,key);
    key.maxhp = Math.max(key.maxhp ?? 0, key.hp); // a clone keeps the original's max
    if (!key.base) { // a clone keeps the original's base and modifiers
        delete key.statMods;
        ensureBase(key);
    }
    applyScrapBonus(player,key); // cards drawn later get the current Engineer's Wrench bonus too
    for (let i = (key.growth ?? 0); i < Math.min(key.grow?.start ?? 0, key.grow?.max ?? 0); i++) growOnce(key); // Bean Sprout L1: enters already grown
    update();
    return key;
}
/** Board-entry effects: relics, cards already on the board reacting to the newcomer, run mods. */
function onCardEntersBoard(player,key) {
    if (player == "p1" && p1.relics.hammerhammer && ["factory","dysonsphere"].includes(key.name)) {
        key.manause += 1;
    }
    CARD_ABILITIES[key.name]?.onEnter?.(key,player);
    if (key.feebolum) addEffect(key,"brittle",{s: balanceRules.feebolumCoat.brittle, t: 99}); // Feebolum Coating: Brittle all battle
    // cards already on this side reacting to the newcomer (the newcomer itself included, as before)
    grid(player).forEach((c) => CARD_ABILITIES[c.name]?.onAllyEnter?.(c,key,player));
    let quickUse = modValue(player,"QuickUse");
    if (quickUse != null && tryAccess(key,"coolleft") && key.coolleft != 0) {
        key.coolleft -= quickUse;
        if (key.coolleft < 0) {
            key.coolleft = 0;
            key.hp += 15;
        }
    }
    let armorMod = modValue(player,"Armor"); // Armor{n}: every card of that side gets n armor (each hit on it deals n less)
    if (armorMod != null) key.armor = (key.armor ?? 0) + armorMod;
    applyModBonus(player,key,"Tank","hp");
    applyModBonus(player,key,"Strength","atk");
    applyModBonus(player,key,"Healing","heal");
}
/**
 * A normal draw. You: the next card of your draw order (nothing while reloading). Enemy: a random drawable
 * card of its battle deck. The card comes from your deck, or from the battle deck for cards that only exist
 * in this battle (Ash) or left the deck mid-battle (a Diamond Foil card that was destroyed).
 */
function drawNextCard(player) {
    let plr = Game[player];
    if (player == "p1" && reloading) return null;
    if (drawableKeys(plr).length < 1) return null;
    if (player != "p1") return placeCard(player,randKey(drawableDeck(plr)));
    if (p1.drawarrindex >= p1.drawarr.length) { // the rest of the order was taken out (Cheese Dino left the pool): reshuffle now
        reload();
        return null;
    }
    let deckKey = p1.drawarr[p1.drawarrindex];
    let template = p1.deck[deckKey] ?? p1.battledeck[deckKey];
    p1.drawarrindex++;
    if (p1.drawarrindex >= p1.drawarr.length) {
        reload();
    } else {
        reloading = false;
        showNextCard();
    }
    if (!template) return null;
    return placeCard("p1",template,{source:deckKey,difficulty:true});
}
/** Starting hand: a random drawable card of the battle deck (doesn't use the draw order). */
function drawStartingCard(player) {
    let plr = Game[player];
    if (drawableKeys(plr).length < 1) return null;
    return placeCard(player,randKey(drawableDeck(plr)));
}
/** Put a card on the grid for this battle. No card = normal draw from the draw order. */
function dealCard(player, card = null) {
    return card == null ? drawNextCard(player) : placeCard(player,card);
}
/**
 * Permanently adds a card to a player's deck.
 * @param {"p1"|"p2"} player
 * @param {String|Card|null} card a name, a "name?query" string, a card object (with "setcard" in extra), or null for a random shop card
 * @param {Array} extra "setcard" (copy this exact card, foils included), "doubleStats", "query?stat=value;...",
 *   "noclone" (not a card you took: relics like Quincy Amalgamation don't react to it)
 * @returns {String|false} the deck key, or false if the card isn't allowed (Unique / one Sentinel)
 */
function addToDeck(player, card, extra = []) {
    let query = arrFirst(extra,"query");
    let template;
    if (extra.includes("setcard")) {
        template = card;
    } else if (card == null) {
        template = randKey(Object.fromEntries(Object.entries(shopcards).filter(([k,c]) => c.obtainable != false && !isLocked("cards",k) && canAddToDeck(player,c)))); // (randKey returns the card)
    } else {
        let [name, inlineQuery] = String(card).split("?");
        template = shopcards[name];
        if (inlineQuery) query = "?"+inlineQuery;
    }
    if (!template || !canAddToDeck(player,template)) return false;
    let key = deckCopy(template);
    if (!extra.includes("setcard")) key.cardmods = [];
    if (randNum(1,100) == 100) key.maskeffect = randItem(["mask-1","mask-2"]); // rare special masks
    let deckKey = storeInDeckTable(Game[player].deck,key);
    if (query) changePropertiesByQuery(key,query);
    playAudio("sounds/draw-card.mp3");
    if (extra.includes("doubleStats")) {
        key.hp *= 2;
        if (Object.hasOwn(key,"atk")) key.atk *= 2;
        if (Object.hasOwn(key,"heal")) key.heal *= 2;
    }
    roundCardStats(key);
    update();
    if (player == "p1" && !extra.includes("noclone")) runRelicHooks("onCardTaken",deckKey); // Quincy Amalgamation
    return deckKey;
}
/** Your deck holds one copy of a Unique card (Phase 4.14c) and one Sentinel. */
function canAddToDeck(player,card) {
    if (player != "p1") return true;
    if (ownsUnique(card.name)) return false;
    if (card.type == "Sentinel" && Object.values(p1.deck).some((c) => c.type == "Sentinel")) return false;
    return true;
}
/** Adds a card to this battle's deck only (e.g. Ash Core's Ash): it joins the draw order at the next reshuffle. */
function addToBattleDeck(player,name) {
    let template = typeof name == "string" ? (Game[player].deck?.[name] ?? cards[name]) : name;
    if (!template) return false;
    let key = deckCopy(template);
    roundCardStats(key);
    let deckKey = storeInDeckTable(Game[player].battledeck,key);
    playAudio("sounds/draw-card.mp3");
    update();
    return deckKey;
}
/** Building an enemy's deck from its data (`enemy` is the enemy object, not "p2"). */
function addToEnemyDeck(enemy,card) {
    let key = structuredClone(card);
    key.uid = newUid();
    return storeInDeckTable(enemy.deck,key);
}
/**
 * Old all-in-one entry point, kept so older calls and test scripts still work. New code should call
 * drawNextCard, drawStartingCard, placeCard, addToDeck, addToBattleDeck or addToEnemyDeck directly.
 * @example drawCard("p1",true,"flamethrower",["query?cool=0"]) // = placeCard("p1","flamethrower",{query:"?cool=0"})
 */
function drawCard(player,specific = false,choice = null,otherargs = ["None"]) {
    let args = Array.isArray(otherargs) ? otherargs : [otherargs];
    if (args.includes("oppAddToDeck")) return addToEnemyDeck(player,choice);
    if (args.includes("addToDeck")) return addToDeck(player,specific ? choice : null,args);
    if (args.includes("addToBattleDeck")) return addToBattleDeck(player,choice);
    if (!specific) return args[0] == "None" ? drawNextCard(player) : drawStartingCard(player);
    return placeCard(player,choice,{query:arrFirst(args,"query"),freshMods:args.includes("ignoreReload")});
}

/** Board placeholders until the first battle draws them. */
function showBoardPlaceholders() {
    Array.from(document.getElementsByClassName("card")).forEach((element) => element.innerHTML = "loading...");
}
/**
 * Returns a formatted version of the effect, like values or names
 * @param {"FlatEffect"|"Attributes"} type FlatEffect - Gets the name. Attributes - returns the attributes as an array 
 * @param {*} effect Given effect to format
 * @returns 
 */
function formateffect(type,effect) {
    if (type == "FlatEffect") {
        let newfx = effect.split("{")[0];
        return newfx;
    }
    if (type == "Attributes") {
        let args = effect.split("{")[1];
        args = args.replace("}","").split(",");
        return args;
    }
}
// While a card is being used, update() only syncs inventoryorder and the board is redrawn once at the end.
var renderBatchDepth = 0;
var renderPending = false;
var renderPendingReset = null;
function batchRender(fn) {
    renderBatchDepth++;
    try {
        return fn();
    } finally {
        renderBatchDepth--;
        if (renderBatchDepth == 0 && renderPending) {
            renderPending = false;
            update(renderPendingReset);
            renderPendingReset = null;
        }
    }
}
// -- BATTLE SCREEN (Phase 6: update() split into rules → board → listeners) --
/**
 * Redraws the battle screen. Board rules that depend on the current board (dead cards, Stonefish,
 * Spirit Staff range, win/loss) run first, then the DOM is rebuilt once.
 * @param {*} reset non-null when clearing the board (skips the win/loss check)
 */
function update(reset = null) {
    syncOrder("p1");
    syncOrder("p2");
    if (renderBatchDepth > 0) {
        renderPending = true;
        renderPendingReset = renderPendingReset ?? reset;
        return;
    }
    checkHealthTriggers(); // boss abilities at health thresholds (before deaths are reaped: a slam can kill)
    reapDeadCards();
    applyBoardPassives();
    p1.consumables = Object.fromEntries(Object.entries(p1.items).filter(([, item]) => item?.consumable == true));
    showStats("p1");
    showStats("p2");
    renderBattleHeader();
    checkBattleEnd(reset);
    buildBoardSlots();
    runRelicHooks("onUpdate"); // R-14: e.g. Life Capsule releases below 25%
    if (pendingHeal != null && (turn != 1 || cardmode != 1 || !Game.p1.inventory[pendingHeal])) pendingHeal = null;
    document.querySelector("#player-div .player-bar")?.classList.toggle("heal-target",pendingHeal != null);
    renderUltimatePanel();
    renderBoardCards();
    showStatChanges();
    renderConsumables();
    if (swapbtn) swapbtn.innerHTML = `Swap (${swapCost("p1")} mana)`; // Rock Charm makes swaps dearer
}
/**
 * Floating numbers for changes since the last update: each board card's atk (net, so a bonus added and removed
 * in the same attack shows nothing) and cooldown, and each player's mana. A card's first update only records it.
 * Cooldowns ticking down at turnover and going on cooldown after use aren't shown (tickCard / useCardNow move the
 * baseline), so only effects that change a cooldown are (fear, slows, Quick Use...).
 */
var shownMana = {p1: null, p2: null};
function showStatChanges() {
    if (gamescreen.style.display == "none") return;
    for (let [side, prefix] of BOARD_SIDES) {
        grid(side).forEach((card, i) => {
            let atk = card.atk ?? null;
            let cool = card.coolleft ?? null;
            if (!card.fx) {
                card.fx = {atk, cool};
                return;
            }
            let pos = getPosition(byId(prefix+(i+1)));
            if (atk != null && card.fx.atk != null && atk != card.fx.atk) {
                let d = Math.round(atk - card.fx.atk);
                if (d != 0) indicators(pos,`⚔${d > 0 ? "+" : ""}${d}`,d > 0 ? "atkup" : "atkdown",22);
            }
            if (cool != null && card.fx.cool != null && cool != card.fx.cool) {
                let d = cool - card.fx.cool;
                indicators(pos,`⌛${d > 0 ? "+" : ""}${d}`,d > 0 ? "coolup" : "cooldrop",44);
            }
            card.fx = {atk, cool};
        });
    }
    for (let side of ["p1","p2"]) {
        let mana = Game[side]?.mana;
        if (mana == null) continue;
        let last = shownMana[side];
        shownMana[side] = mana;
        if (last == null) continue;
        let d = Math.round((mana - last)*10)/10;
        if (d != 0) indicators(getPosition(byId("mana-text-"+side)),`${d > 0 ? "+" : ""}${d}`,d > 0 ? "mana" : "manaloss");
    }
}
/** Cards that died outside an attack (burning, bleeding, decay...) go through the same death path. */
function reapDeadCards() {
    for (let side of ["p1","p2"]) {
        for (let card of grid(side).slice()) {
            if (card.hp <= 0) killCard(card,side);
        }
    }
}
/** Rules that follow the board as it is right now. */
function applyBoardPassives() {
    // Prism Beacon: while one is active on a side, that side's player can't lose health (any damage is undone here)
    for (let side of ["p1","p2"]) {
        let plr = Game[side];
        if (!plr) continue;
        grid(side).filter((c) => c.name == "prismbeacon" && c.deactivated).forEach((c) => c.hp = 0); // stays down until restored
        let shielded = grid(side).some((c) => c.name == "prismbeacon" && !c.deactivated);
        if (shielded && plr.beaconHealth != null && plr.health < plr.beaconHealth) {
            plr.health = plr.beaconHealth;
            showEventText(`Prism Beacon: ${plr.formal ?? "they"} can't be damaged!`,"block");
        }
        plr.beaconHealth = shielded ? plr.health : null;
    }
    // Stonefish (item): a card under 40hp gets +1 cooldown and Regeneration 20 for 2 turns
    if (hasItem("p1","stonefish",1)) {
        grid("p1").forEach((card) => {
            if (card.hp <= 40 && !Object.hasOwn(card.effects,"regeneration")) {
                Object.hasOwn(card,"coolleft") && card.coolleft++;
                addEffect(card,"regeneration",{s:20,t:2});
            }
        });
    }
    // Spirit Staff (upgraded): +1 range per Soul on its side, back to base when the souls are gone
    for (let side of ["p1","p2"]) {
        let souls = grid(side).filter((c) => c.name == "soul").length;
        grid(side).forEach((card) => {
            if (card.name != "spiritstaff" || !(card.level >= 1)) return;
            card.baseRange ??= card.range;
            card.range = card.baseRange + souls;
        });
    }
}
function renderBattleHeader() {
    battletitle.innerHTML = "Fight Against "+p2.formal+" "+deathmode;
    p1txt.innerHTML = "You: ";
    p2txt.innerHTML = p2.formal+": ";
    renderBossIntents();
    discardbtn.innerHTML = "Discard ("+p1.discards+" left)";
    drawbtn.innerHTML = `Draw Card (${drawCost("p1")} mana)`;
    whichturn.innerHTML = turn == 1 ? "YOUR TURN" : "OPP TURN";
}
/** Ends the battle when either side's health hits 0 (only while the battle screen is up). */
function checkBattleEnd(reset) {
    if (reset != null || adventurescreen.style.display != "none") return;
    if (p1.health <= 0) {
        gametitle.innerHTML = "YOU LOSE!!!!";
        endBattle(2);
    }
    if (p2.health <= 0) {
        gametitle.innerHTML = "YOU WIN!!!!";
        endBattle(1);
    }
}
/** Board slot ids are position-based: c1..cN for you, o1..oN for the enemy. */
const BOARD_SIDES = [["p1","c"],["p2","o"]];
const boardTable = (side) => side == "p1" ? p1table : p2table;
/** Rebuilds the empty slot elements, then tidies the tooltips and selection that pointed at the old ones. */
function buildBoardSlots() {
    for (let [side, prefix] of BOARD_SIDES) {
        let table = boardTable(side);
        table.innerHTML = "";
        grid(side).forEach((card, i) => {
            let slot = document.createElement("div");
            slot.classList.add("card");
            slot.id = prefix+(i+1);
            table.appendChild(slot);
        });
    }
    document.querySelectorAll(".card-tooltip").forEach((tip) => {
        if (!byId(tip.id.replace("-tooltip", ""))) tip.remove(); // its card is gone
        else tip.style.visibility = "hidden"; // its card element was just rebuilt, so the old mouseleave listener is gone
    });
    selectedUids = selectedUids.filter((uid) => slotIdOf(uid)); // drop cards that left the board
}
/** Fills every board slot: card face, state classes, enemy intents, listeners. */
function renderBoardCards() {
    // Intents: during your turn, the enemy's plan for its next turn (recomputed every update); during its turn, what's left of it
    let intentUids = turn == 1 ? planEnemyTurn().map((p) => p.card.uid) : enemyTurnPlan.slice();
    for (let [side, prefix] of BOARD_SIDES) {
        grid(side).forEach((card, i) => {
            let slot = byId(prefix+(i+1));
            renderBoardCard(slot, card, side, intentUids);
            bindBoardCard(slot, card, side);
        });
    }
}
function renderBoardCard(slot, card, side, intentUids) {
    displayCard(slot,card);
    slot.classList.toggle("exposed",!!card.exposed);
    slot.classList.toggle("moved",!!card.moved);
    slot.classList.toggle("deactivated",!!card.deactivated);
    slot.classList.toggle("trap-armed",!!card.activated);   // Bear Trap
    slot.classList.toggle("trap-arming",!!card.activating && !card.activated);
    slot.classList.toggle("heal-pending",pendingHeal != null && card.uid == pendingHeal);
    slot.classList.toggle("heal-target",pendingHeal != null && side == "p1" && card.uid != pendingHeal);
    slot.classList.toggle("throw-target",pendingHeal != null && side == "p2" && !!CARD_ABILITIES[Game.p1.inventory[pendingHeal]?.name]?.targetsEnemies);
    if (side == "p2") showIntent(slot,card,intentUids.includes(card.uid));
    if (selectedCards.includes(slot.id)) byId(slot.id+"-cardwrapper").classList.add("selected");
    else unborder(slot.id);
}
function bindBoardCard(slot, card, side) {
    slot.addEventListener("click",() => {
        if (turn != 1) return;
        if (cardmode == 1) useModeClick(slot);
        if (cardmode == 2) selectCard(slot);
    });
    if (side == "p1" && card.reach) {
        slot.addEventListener("mouseenter",() => showReach(card,true));
        slot.addEventListener("mouseleave",() => showReach(card,false));
    }
}
function renderConsumables() {
    consumabletable.innerHTML = "";
    setShown(byId("consumablebox"),Object.keys(p1.consumables).length > 0); // no empty bar when you have none
    Object.keys(p1.consumables).forEach((key, i) => {
        let td = document.createElement("div");
        td.classList.add("consumable");
        td.id = "player-consumables-"+i;
        td.setAttribute("data-consumable",key);
        consumabletable.appendChild(td);
        displayConsumable(td,p1.consumables[key]);
        td.addEventListener("click",() => {
            if (turn == 1) useConsumable("p1",key);
        });
    });
    updateConsumableFades();
}
/** Fades the bar's edges where more consumables are scrolled out of view. */
function updateConsumableFades() {
    let box = byId("consumablebox");
    if (!box) return;
    let max = consumabletable.scrollWidth - consumabletable.clientWidth;
    let left = consumabletable.scrollLeft;
    box.classList.toggle("more-left",left > 1);
    box.classList.toggle("more-right",left < max - 1);
}
/** The consumables bar scrolls sideways: a vertical mouse wheel scrolls it too, until it reaches an end. */
function setupConsumableScroll() {
    consumabletable.addEventListener("wheel",(e) => {
        if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return; // trackpads already scroll sideways
        let max = consumabletable.scrollWidth - consumabletable.clientWidth;
        let left = consumabletable.scrollLeft;
        if (max <= 0 || (e.deltaY < 0 && left <= 0) || (e.deltaY > 0 && left >= max)) return; // nothing to scroll: the page scrolls
        consumabletable.scrollLeft = left + e.deltaY;
        e.preventDefault();
    },{passive: false});
    consumabletable.addEventListener("scroll",updateConsumableFades,{passive: true});
    window.addEventListener("resize",updateConsumableFades);
}
function resetBattleUI(){
    clearGrid("p1");
    clearGrid("p2");
    update(true);
}
function startBattle(enemy) {
    battleRewards = null; // unclaimed drops from the last win are gone once the next fight starts
    shownMana = {p1: null, p2: null}; // mana indicators start from this battle's mana
    p1.battleStartMaxHealth = p1.maxhealth; // G7: max health gained during the battle is undone in endBattle
    p1.shovelGold = 0;
    p1.scrap = 0; // scrap is a battle resource
    p1.truckCoins = 0; // Bean Truck: coins sold this battle
    p1.beanDeliveries = [];
    p1.drawsThisTurn = 0; // the first draw of each turn is cheaper (balanceRules.draw)
    Game.p2 = {};
    deathmode = "";
    deathModeLevel = 0;
    let zeopp = enemies[enemy];
    turns = 0;
    p1.mods = [];
    battletitle.innerHTML = "Fight Against "+zeopp.formal;
    p1.mana = p1.startingmana;
    p1.battledeck = structuredClone(p1.deck);
    ultrawrapimg.src = "img/background/"+zeopp.fightimg;
    Object.assign(Game.p2,zeopp);
    // fresh per battle: these used to be the enemy template's own objects, so cards and exhaust flags leaked between fights
    Game.p2.inventory = {};
    Game.p2.battledeck = structuredClone(zeopp.battledeck ?? zeopp.deck);
    Game.p2.order = [];
    Game.p2.effects = {};
    if (!tryAccess(Game.p2,"skills")) {
        Game.p2.skills = [];
    }
    p2 = Game.p2;
    
    reload();
    reloading = false;
    showNextCard();

    ultimateBattleStart();

    dinoBattleStart();
    for (let i = 0; i < 3; i++) {
        drawStartingCard("p1");
    }
    for (let j = 0; j < 3; j++) {
        drawStartingCard("p2");
    }
    p2.health *= difficultyScale("enemyHealth");
    applyFightFraming();
    p2.health = Math.round(p2.health);
    p2.startHealth = p2.health; // health triggers are fractions of this
    p2.triggersFired = 0;
    (zeopp.startingcards ?? []).forEach((name) => placeCard("p2",name)); // after the health scaling: Prism Beacons lock it
    gamescreen.style.display = "block";
    // RELICS
    if (Object.hasOwn(p1.relics,"emberring")) {
        let relic = p1.relics["emberring"];

        addMod("p1","FlameTouch",relic.attr);
    }
    runRelicHooks("onBattleStart"); // R-14 registry (Grandfather Oak, ...)
    p1.screams = 0; // 3.5b Deafening Scream scaling is per battle
    p1.glowStacks = 0; // Glowrock momentum is per battle
    p1.selfDamageTaken = 0; p2.selfDamageTaken = 0; // Praise heals by this; per battle
    p1.rockTurns = 0; // Rock Charm's cough counts your turns this battle
    startPlayerTurnTracking(); // the battle opens on your turn
    if (Object.hasOwn(p1.relics,"redstarmedallion")) {
        let relic = p1.relics["redstarmedallion"];
        addMod("p1","RedStarMedallion",relic.attr);
    }
    if (Object.hasOwn(p1.relics,"sireeshelmet") && Object.hasOwn(p1.relics,"sireshelmet")) {
        addPlayerEffect("p1","block", {block: 15*p1.relics.sireshelmet.attr,decay: 10,time: 3,},)
    }
    // ITEMS
    p1.emberMelon = false; // Horned Ember Melon: you take triple damage this battle (applyMitigation)
    for (let key of Object.keys(p1.items)) { // a snapshot: deleting an item used to make the loop skip the next one
        let item = p1.items[key];
        if (item.attrname == "Battles Left") {
            item.attr -= 1;
            if (item.attr < 0) { // used up: gone, and no effect this battle (it used to give one battle more than it said)
                delete p1.items[key];
                continue;
            }
            if (item.name == "hornedembermelon") {
                addMod("p1","Strength",balanceRules.emberMelon.damageDealtPct);
                p1.emberMelon = true;
            }
            if (item.name == "flaming") {
                addMod("p1","FlameTouch",[2,2]);
            }
            if (item.name == "fullstomach") {
                addMod("p1","Strength",20);
                addMod("p1","QuickUse",1);
            }
            if (item.name == "moneymagic") {
                p1.mana += Math.round(p1.coins/20);
                p1.coins = Math.round(p1.coins*0.5);
            }
        }
    }
    
    update();
}
function endBattle(outcome) {
    ultimateBattleEnd();
    tickBeanDeliveries("p1",true); // the Bean Truck still pays for what it sold
    if (outcome == 1) packAtBattleEnd(); // Bean Packager: the biggest can goes into your deck
    ultrawrapimg.src = "";
    if (p1.battleStartMaxHealth != undefined && p1.maxhealth > p1.battleStartMaxHealth) {
        p1.maxhealth = p1.battleStartMaxHealth;
        p1.health = Math.min(p1.health, p1.maxhealth);
    }
    p1.drawarr = [];
    p1.queuearr = [];
    p1.drawarrindex = 0;
    // 1 == win | 2== lose
    if (outcome == 1) {
        nextLoc();
        resetBattleUI();
        fullSD(gamescreen,menuscreen,"none","block");
        sob = 2;
        gametitle.innerHTML = "Victory!";
        setMenuAction("continue");
        setShown(byId("changelog-btn"),false);
        let enemy = enemies[p2.name];
        // Phase 5: ×BATTLE_COIN_MULT so a typical shop affords about 1.5 wanted items at rarity prices
        let coinsBefore = p1.coins;
        p1.coins += Math.round((randNum(7,15)/10)*(enemy.health/10)*BATTLE_COIN_MULT);
        p1.coins += Math.round(enemy.coinsgive*BATTLE_COIN_MULT);
        relicWinRewards(); // Phase 5: Coin Sack interest, Party Hat fast-win heal
        battleRewards = rollBattleRewards(enemy,p1.coins - coinsBefore); // drop system: claimed on the next stop's reward panel

        if (enemy.name == "cheesedino") {
            p1.maxhealth += 50;
            p1.health += 50;
        }
        if (enemy.name == "janjo" && arrHas(Object.keys(p1.deck),"flamethrower")) {
            addUnlock("c1");
        } 
        saveRun(); // after the rewards; nextLoc already set the next stop
    }
    if (outcome == 2) {
        resetBattleUI();
        fullSD(gamescreen,menuscreen,"none","block");
        sob = 2;
        gametitle.innerHTML = "You Lose..";
        clearSavedRun(); // the run is over
        setMenuAction("restart"); // (the button used to be hidden here, so a lost battle had no way to restart)
        setShown(byId("changelog-btn"),false);
    }
    // ITEMS
    for (let i = 0; i < Object.keys(p1.items).length; i++) {
        let item = p1.items[Object.keys(p1.items)[i]];
        if (item.attrname == "Battles Left") {
            if (item.attr <= 0) {
                delete p1.items[Object.keys(p1.items)[i]];
            }
        }
    }
}

/**
 * @param {Object} card
 * @param {String} intention
 * @returns {Boolean} Whether or not the card is targetable based on the intended action.
 */
function targetable(card,intention,attacker = null) {
    let conditional = true;
    if (intention == "Attack" && Object.hasOwn(card.effects,"camouflaged") && !attacker?.unblockable) { // Ray Gun sees camouflaged cards
        conditional = false;
    }
    if (card.name == "ash") {
        conditional = false; // ash only wastes a draw; it isn't a free blocker
    }
    if (card.deactivated) conditional = false; // a deactivated Prism Beacon can't be hurt, so attacks go past it
    
    return conditional;
}
/**
 * Gets the first opponent card
 * @param {"p1"|"p2"} player Opponent to analyze
 * @param {Integer} startingIndex The starting point to analyze
 * @returns The first card in opponent's inventory starting from card startingInddex
 */
function firstOpp(player,startingIndex=0,attacker=null) { // attacker: the attacking card, if any (unblockable ones ignore camouflage)
    // Default attacks skip Action cards (Phase 4.7): they can only be hit deliberately
    // (a selected target, or an enemy assassin/sniper). With no non-action cards left, the player is hit.
    let cards = grid(player).filter((c) => c.type != "Action");
    if (cards.length > 0) {
        let chosen;
        // Taunt (Phase 4.14): pulls default attacks before anything else (camouflage still wins)
        let taunter = cards.slice(startingIndex).find((c) => c.taunt && targetable(c,"Attack",attacker));
        if (taunter) return taunter.uid;
        // Exposure: a card that acted since its side's last turn started is targeted first (camouflage still wins)
        let exposed = cards.slice(startingIndex).find((c) => c.exposed && targetable(c,"Attack",attacker));
        if (exposed) {
            return exposed.uid;
        }
        for (let i = startingIndex; i < cards.length; i++) {
            if (targetable(cards[i],"Attack",attacker)) {
                chosen = cards[i].uid; // the card's inventory key
                break;
            }
        }
        if (chosen == null) {
            return "Opp";
        }
        return chosen;
    } else {
        return "Opp";
    }
}
// -- TURNOVER (Phase 6: split into steps; bosses, effects and cards tick through registries) --
/**
 * Calculates all effects and events when a player's turn ends.
 * @param {"p1"|"p2"} player The player that just ended their turn
 */
function turnover(player) {
    turns++;
    advanceDeathMode();
    let plr = Game[player];
    let opp = Game[player == "p1" ? "p2" : "p1"];
    if (player == "p1") queueNextDraw();
    plr.mana = stepRound(plr.mana,0.1);
    tickAsh(player);
    grid(player).forEach((c) => clearStatMods(c,(m) => m.until == "turn")); // "turn" mods last until this side's next turnover
    plr.drawsThisTurn = 0; // next turn's first draw gets the discount again
    plr.blinded = false; // Crimson Telescope lasts this turn
    tickBeanDeliveries(player);
    if (player == "p1") runRelicHooks("onTurnover");
    if (player == "p2") bossStrike(); // a boss's own attack (turnStrike)
    BOSS_TURN_ABILITIES[plr.name]?.(plr);
    refillTurnResources(plr);
    // snapshot: cards removed mid-loop (death, marked, comet) no longer make the next card skip its tick
    for (let card of grid(player).slice()) {
        if (indexOfCard(player,card) < 0) continue;
        tickCard(card,player,plr);
    }
    tickPlayerEffects(plr,opp);
}
/**
 * Anti-stall (Phase 4.6): death mode starts at DEATH_MODE_START and gains a level every DEATH_MODE_EVERY turns.
 * Each level: every enemy card +10% atk for the battle. Every 3rd level also does the old death-mode swing.
 * (`turns` goes up on each side's turn, so 12 turns = 6 rounds.)
 */
function advanceDeathMode() {
    if (turns < DEATH_MODE_START || (turns - DEATH_MODE_START) % DEATH_MODE_EVERY != 0) return;
    deathModeLevel++;
    deathmode = "[DEATH MODE "+deathModeLevel+"]";
    grid("p2").forEach((c) => addStatMod(c,"atk",{mult:1+DEATH_MODE_ATK,source:"deathmode"}));
    if ((deathModeLevel-1) % 3 == 0) {
        p1.health += difficultyScale("deathModeHeal") - 25;
        p2.health += difficultyScale("deathModeHeal") - 50;
        p1.mana += 22;
        p2.mana += 15;
    }
    showEventText(`DEATH MODE ${deathModeLevel}! Enemies +${Math.round(deathModeLevel*DEATH_MODE_ATK*100)}% atk`,"deathmode");
}
/** Moves the next card of your shuffled queue into the draw pile (reshuffles when the queue runs out). */
function queueNextDraw() {
    reloading = false;
    showNextCard();
    let next = p1.queuearr.shift();
    // a card that left the draw pool since the queue was shuffled (Cheese Dino on the board, exhausted cards) isn't queued
    if (next != undefined && p1.battledeck?.[next] && !p1.battledeck[next].exhausted && !heldUnique(p1,next)) p1.drawarr.push(next);
    if (p1.queuearr.length < 1) p1.queuearr = sample(drawableKeys(p1),drawableKeys(p1).length);
}
/** Ash weakens nearby cards each turn and is removed after 2 of its owner's turns. */
function tickAsh(player) {
    grid(player).filter((c) => c.name == "ash").forEach((ash) => {
        ash.ashTurns = (ash.ashTurns ?? 0) + 1;
        if (ash.ashTurns >= 2) removeFromGrid(player,ash);
        else applyAshWeakness(player,ash);
    });
}
/** New turn: discards back to max, mana gain (Gambler's Dice rolls it). */
function refillTurnResources(plr) {
    plr.discards = Math.floor(plr.maxdiscards); // maxdiscards can be x.5 from trash cans
    let gain = plr.managain;
    if (plr == p1 && plr.relics.gamblersdice) {
        let dice = plr.relics.gamblersdice.attr;
        gain = Math.round((randNum(dice[0],dice[1])/100)*plr.managain);
    }
    if (plr == p1 && plr.relics.prizecatch) gain += plr.relics.prizecatch.manaGain ?? 0; // Prize Catch, while it's fresh
    if (plr == p1 && plr.relics.glowrock) gain += (plr.glowStacks ?? 0)*balanceRules.glowrock.manaPerStack; // Glowrock momentum
    plr.mana += gain;
}
/**
 * Health triggers: a boss's big moves happen when its health drops past fractions of what it started the battle with,
 * not every N turns, so a fast deck can't skip them and a slow one doesn't get hit over and over.
 * data.js enemy: healthTriggers: [{at: 0.75, ability: "meteorSlam", name: "Meteor Slam"}, ...] (highest first).
 * Each fires once; a big hit past several fires each of them. The next one shows by the enemy's name.
 */
const BOSS_HEALTH_ABILITIES = {
    meteorSlam() { // Lord K: 3 of your cards take 10-30 and are stunned; you lose a little health and 3 mana
        showEventText("METEOR SLAM!!","danger");
        for (let i = 0; i < 4; i++) {
            let card = randKey(p1.inventory);
            if (card) {
                addEffect(card,"stunned",{s:1,t:2});
                card.hp -= randNum(10,30);
            } else {
                p1.health -= 20;
            }
        }
        playAudio("sounds/bash.mp3");
        p1.health -= randNum(0,15);
        p1.mana = Math.max(0, p1.mana - 3);
    },
    stunCards(t) { // DJ Neon: t.cards of your cards are stunned
        for (let i = 0; i < (t.cards ?? 3); i++) {
            let card = randKey(p1.inventory);
            if (card) addEffect(card,"stunned",{s:1,t:3});
        }
        showEventText("Cards Stunned!","stun");
    },
};
/**
 * A boss's own attack at the end of its turn (data.js enemy `turnStrike`): not a card, so killing its cards doesn't stop it.
 * turnStrike: {name, damage, playerDamage}: hits your first card for `damage` (your block soaks it, as for card hits),
 * or you for `playerDamage` with no cards out. Shown in advance under the enemy bar (renderBossIntents).
 */
function bossStrikeTarget() { return grid("p1").find((c) => c.hp > 0 && !c.dying) ?? null; }
function bossStrike() {
    let strike = p2?.turnStrike;
    if (!strike) return;
    let target = bossStrikeTarget();
    if (target) {
        let dmg = hitAfterKeywords(target,applyMitigation(p2,p1,strike.damage,{card: true}));
        target.hp -= dmg;
        let el = byId("c"+(grid("p1").indexOf(target)+1));
        if (el) indicators(getPosition(el),`-${dmg}`,"damage");
        showEventText(`${strike.name}: ${target.formal} takes ${dmg}!`,"danger");
    } else {
        p1.health -= applyMitigation(p2,p1,strike.playerDamage);
        showEventText(`${strike.name} hits you!`,"danger");
    }
}
/** Under the enemy bar: what the boss itself will do (its strike, its next health trigger). Card intents stay on the cards. */
function renderBossIntents() {
    let box = byId("boss-intents");
    if (!box) return;
    let lines = [];
    let strike = p2?.turnStrike;
    if (strike) {
        let target = bossStrikeTarget();
        lines.push(`<p class="boss-intent">⚔️ <b>${strike.name}</b> at the end of turn: ${target ? `${target.formal} takes ${strike.damage}` : `you take ${strike.playerDamage}`}.</p>`);
    }
    if (p2?.fightRule) lines.push(`<p class="boss-intent">🎶 <b>${p2.fightRule.name}</b>: ${p2.fightRule.desc}.</p>`);
    let sched = BOSS_SCHEDULED_MOVES[p2?.name]?.();
    if (sched) lines.push(`<p class="boss-intent">⏳ <b>${sched.name}</b> ${sched.turnsLeft <= 1 ? "at the end of its next turn" : `in ${sched.turnsLeft} of its turns`}: ${sched.desc}.</p>`);
    let next = nextHealthTrigger();
    if (next && p2.startHealth > 0) {
        let at = Math.round(p2.startHealth*next.at);
        let more = (p2.healthTriggers?.length ?? 0) - (p2.triggersFired ?? 0) - 1;
        lines.push(`<p class="boss-intent">☄️ <b>${next.name}</b> at ${at} health${next.desc ? `: ${next.desc}` : ""}.${more > Number.MAX_SAFE_INTEGER ? ` <span class="boss-intent-more">(${more} more after)</span>` : ""}</p>`); // used max safe integer as more after isn't intended
    }
    box.innerHTML = lines.join("");
    setShown(box,lines.length > 0);
}
/** Boss moves on a turn schedule, for the box under the enemy bar: {name, desc, turnsLeft (its own turns)}. */
const BOSS_SCHEDULED_MOVES = {
    trafficlord() {
        let {manaDrainEvery: every, manaDrainAmount: amount} = balanceRules.trafficLord;
        let next = Math.floor(turns/every)*every + every; // its turnover runs on the turn count it lands on (turns counts both sides)
        if (turns % every == 0 && turn == 2) next = turns; // it's the Traffic Lord's turn right now and the drain is this turnover
        return {name: "Mana Drain", desc: `you lose ${amount} mana and your discards`, turnsLeft: Math.max(1,Math.ceil((next - turns)/2))};
    },
};
function nextHealthTrigger() {
    let list = p2?.healthTriggers;
    return list?.[p2.triggersFired ?? 0] ?? null;
}
function checkHealthTriggers() {
    if (!(p2?.startHealth > 0) || !(p2.health > 0) || adventurescreen.style.display != "none") return;
    let t;
    while ((t = nextHealthTrigger()) && p2.health <= p2.startHealth*t.at) {
        p2.triggersFired = (p2.triggersFired ?? 0) + 1;
        BOSS_HEALTH_ABILITIES[t.ability]?.(t);
    }
}
/** Enemy (boss) abilities at the end of their turn, keyed by the enemy's name. */
const BOSS_TURN_ABILITIES = {
    goldslime(plr) { plr.health -= 20; },
    magicapprentice(plr) { // a 3-step cycle over 6 turns
        if (turns % 6 == 0) { // WALL
            let card = cardAt("p2",0);
            if (card) card.hp += 50;
        }
        if (turns % 6 == 2) { // LOCK CARD
            for (let i = 0; i < 2; i++) {
                let card = randKey(p1.inventory);
                if (card) Object.hasOwn(card,"coolleft") && (card.coolleft += 2);
            }
        }
        if (turns % 6 == 4) { // LIGHTNING CLOUD
            for (let i = 0; i < 4; i++) {
                let card = randKey(p1.inventory);
                if (!card) continue;
                if (randNum(1,4) == 4) {
                    plr.health -= 11+(i*2);
                } else {
                    card.hp -= 11+(i*2);
                    addEffect(card,"shock",{s:2,t:2});
                }
            }
        }
    },
    janjo() {
        if (turns % 4 != 0) return;
        for (let i = 0; i < 3; i++) {
            let card = randKey(p1.inventory);
            if (card) addEffect(card,"burning",{s:1,t:1});
        }
        playAudio("sounds/burn.mp3");
    },
    wisespirits() { // a 3-step cycle over 6 turns, one per spirit
        if (turns % 6 == 0) { // AVOD
            showEventText("Enemy cards strengthen.","heal");
            for (let i = 0; i < 3; i++) {
                let card = randKey(p2.inventory);
                if (!card) continue;
                card.hp += 20;
                addStatMod(card,"atk",{add:20,source:"wisespirits"});
                addStatMod(card,"heal",{add:20,source:"wisespirits"});
                card.coolleft = 0;
                card.ammo += 2;
            }
        }
        if (turns % 6 == 2) { // LAPPUR
            showEventText("Healing time! 3 enemy cards healed!","healing");
            for (let i = 0; i < 3; i++) {
                let card = randKey(p2.inventory);
                if (card) card.hp += 20;
            }
        }
        if (turns % 6 == 4) { // PRASKIM
            showEventText("The reaper calls..","void");
            for (let i = 0; i < randNum(2,4); i++) {
                let card = randKey(p1.inventory);
                if (!card) continue;
                addEffect(card,"death",{s:1,t:2});
                card.hp -= 10;
            }
        }
    },
    trafficlord() {
        if (randNum(1,3) == 3) { // SLOW
            let card = randKey(p1.inventory);
            if (card) {
                Object.hasOwn(card,"coolleft") && (card.coolleft += 2);
                showEventText(`${card.formal} Slowed!`,"danger");
            }
        }
        if (turns % 10 == 0 && drawableKeys(p1).length > 1) { // DISABLE
            let card = randKey(drawableDeck(p1));
            if (card) {
                showEventText(`${card.formal} Disabled From Battle!`,"danger");
                exhaustCard(p1,getKeyByValue(p1.battledeck,card));
            }
        }
        let drain = balanceRules.trafficLord;
        if (turns % drain.manaDrainEvery == 0) { // MANA DRAIN: on a schedule you can see coming (it was a 1-in-6 roll every turn)
            p1.mana = Math.max(0, p1.mana - drain.manaDrainAmount);
            p1.discards = 0;
            showEventText("MANA DRAIN!","mana");
        }
    },
};
/** One card's turn tick: cooldown and decay, status effects, then its own per-turn ability. */
function tickCard(card,player,plr) {
    if (Object.hasOwn(card,"coolleft") && card.coolleft != 0) {
        card.coolleft -= 1;
        if (card.fx) card.fx.cool = card.coolleft; // the normal tick down isn't shown as a cooldown change
    }
    if (card.activating) {
        card.activating = false;
        card.activated = true;
    }
    if (player == "p1") card.hp -= (currentmode == "Custom" && customtype == "decay") ? 20 : difficultyScale("cardDecay");
    if (card.immunity) {
        for (let im in card.immunity) {
            card.immunity[im] -= 1;
            if (card.immunity[im] <= 0) delete card.immunity[im];
        }
    }
    tickCardEffects(card,player,plr);
    if (indexOfCard(player,card) < 0) return; // an effect removed it (death, marked)
    if (card.type == "Attack") {
        let regen = CARD_ABILITIES[card.name]?.ammoPerTurn?.(card) ?? 1;
        card.ammo = Math.min(card.ammo + regen, Math.max(card.ammo, card.maxammo));
    }
    if (Object.hasOwn(card,"timer")) card.timer -= 1;
    CARD_TURN_TICKS[card.name]?.(card,player,plr);
}
/**
 * What a status effect does each turn, before its scale/time tick down. `attr` = {s: scale, t: turns left}.
 * Effects not listed here only tick down (stunned, confused, phased, guarded, death, marked...).
 */
const EFFECT_TICKS = {
    burning(card,attr,player) {
        if (player == "p1" && p1.relics.flamebean) { // Flame Bean: your cards are immune to fire (the burn goes out)
            attr.t = 0;
        } else {
            card.hp -= Number(attr.s)*8; // with the Flame Bean, enemy burns never fade (permanentEffect)
        }
        if (card.cardmods.includes("infernalfoil")) card.hp += Number(attr.s)*14;
    },
    shock(card,attr) { card.hp -= 15*attr.s; }, // (the old ×1.2 atk buff for the victim is removed: BALANCE G3)
    frozen(card,attr) {
        card.hp -= Number(attr.s)*15;
        addStatMod(card,"atk",{add:-attr.s*5,until:"effect:frozen"});
    },
    bleeding(card,attr) { // scale = % of hp lost, plus half the scale flat
        card.hp = Math.round(card.hp - Math.round(card.hp*(attr.s/100)) - attr.s/2);
        attr.s -= 2; // G2: own decay only (was -4 plus the generic -1)
    },
    fear(card,attr) {
        if (Object.hasOwn(card,"coolleft")) card.coolleft += attr.s;
        addStatMod(card,"atk",{add:-10,until:"effect:fear"});
    },
    strength(card,attr) { addStatMod(card,"atk",{add:attr.s,until:"effect:strength"}); },
    regeneration(card,attr,player) { heal(card,attr.s,player); },
    amefire(card,attr) {
        if (attr.litOnTurn == turns) return; // spread this turnover: it burns from the next one (no chain wipe in one turn)
        card.hp -= balanceRules.amefire.damagePerLevel*attr.s;
    },
    poison(card,attr) {
        CARD_ABILITIES[card.name]?.onPoisonTick?.(card,attr);
        card.hp -= attr.s;
        attr.s -= 2; // G2: own decay only (was -4 plus the generic -1)
    },
};
/**
 * Enchanted Bean's AmeFire: sets the card burning at `level` (max balanceRules.amefire.maxLevel). Re-lighting keeps the
 * higher level and refreshes the turns. `owner` = the side that gets the mana when it spreads. spread = lit by a spread.
 */
function igniteAmefire(card,level,owner,spread = false) {
    if (!card?.effects) return;
    let rule = balanceRules.amefire;
    level = Math.min(level,rule.maxLevel);
    let fire = card.effects.amefire?.attr;
    if (fire) {
        fire.s = Math.max(fire.s,level);
        fire.t = Math.max(fire.t,rule.turns);
        fire.owner = owner;
    } else {
        addEffect(card,"amefire",{s: level, t: rule.turns, owner});
        fire = card.effects.amefire?.attr;
        if (!fire) return;
    }
    if (spread) fire.litOnTurn = turns;
}
/** A card died with AmeFire: the fire spreads to the cards next to it one level higher, and its owner gains mana. Call before it leaves the grid. */
function spreadAmefire(card,side) {
    let fire = card.effects?.amefire?.attr;
    if (!fire) return;
    let next = adjacentCards(side,card).filter((c) => !c.dying && c.hp > 0);
    if (next.length == 0) return;
    next.forEach((c) => igniteAmefire(c,fire.s+1,fire.owner,true));
    if (Game[fire.owner]) Game[fire.owner].mana += balanceRules.amefire.manaOnSpread;
    showEventText(`AmeFire spreads to ${next.length} card${next.length == 1 ? "" : "s"}!`,"void");
}
/** Effects that lose their own scale in EFFECT_TICKS (the rest lose 1 scale per turn down to 1). */
const SELF_DECAYING_EFFECTS = ["bleeding","poison","amefire"]; // AmeFire keeps its level; it lasts its turns (G2)
/** Tesla Coil L1 Arc Surge: a shocked card that dies passes its shock to the cards next to it, while the other side has an upgraded coil. */
function chainLightning(card,side) {
    let shock = card.effects?.shock?.attr;
    if (!shock || !(shock.s > 0)) return;
    let other = side == "p1" ? "p2" : "p1";
    if (!grid(other).some((c) => c.name == "teslacoil" && c.level >= 1)) return;
    let next = adjacentCards(side,card).filter((c) => !c.dying && c.hp > 0);
    next.forEach((c) => addEffect(c,"shock",{s:shock.s,t:Math.max(1,shock.t ?? 1)},true,{s:shock.s}));
    if (next.length) showEventText(`Chain lightning! Shock ${shock.s} jumps to ${next.length} card${next.length == 1 ? "" : "s"}`,"critical");
}
/** Destroys a card outright (death, Hunter's Mark). Cards that can't die (Prism Beacon) take their own death path instead. */
function destroyCard(player,card) {
    if (CARD_ABILITIES[card.name]?.preventDeath) {
        card.hp = 0;
        killCard(card,player);
    } else {
        removeFromGrid(player,card);
    }
}
/**
 * Hunter's Mark Bloodchunks: the marked card's hp (× hpShare) is split evenly as bleeding over the other cards
 * on its side that the mark doesn't destroy (each capped at maxBleed). balanceRules.bloodchunks.
 */
function bloodchunks(card,player,doomed) {
    let rule = balanceRules.bloodchunks;
    let others = grid(player).filter((c) => !doomed.includes(c));
    let pool = Math.max(0,card.hp)*rule.hpShare;
    if (others.length == 0 || pool <= 0) return;
    let s = Math.min(rule.maxBleed,Math.round(pool/others.length));
    if (s <= 0) return;
    others.forEach((c) => addEffect(c,"bleeding",{s:s,t:rule.turns},true,{s:s}));
    showEventText(`Bleeding ${s} on ${others.length} card${others.length == 1 ? "" : "s"}`,"critical");
}
/** What happens when an effect runs out. Return true if the card left the board (or, for a card that can't die, stopped counting). */
const EFFECT_EXPIRES = {
    death(card,player) { // Reaper L1 Reap: a mark from an upgraded Reaper summons a Soul for the other side
        let reap = card.effects.death?.attr?.reap && !CARD_ABILITIES[card.name]?.preventDeath;
        destroyCard(player,card);
        if (reap) summonCapped(player == "p1" ? "p2" : "p1","soul");
        return true;
    },
    marked(card,player,plr) { // the marked card and the cards directly in front of and behind it are destroyed
        let pos = indexOfCard(player,card);
        let doomed = [cardAt(player,pos-1),card,cardAt(player,pos+1)].filter(Boolean);
        bloodchunks(card,player,doomed);
        doomed.forEach((c) => destroyCard(player,c));
        plr.health -= balanceRules.huntersMarkPlayerDamage; // 3.5b: 40 (was 100)
        return true;
    },
};
function tickCardEffects(card,player,plr) {
    for (let effect in card.effects) {
        let attr = card.effects[effect].attr;
        let hpBefore = card.hp;
        if (!watchProcsEarly(player)) EFFECT_TICKS[effect]?.(card,attr,player,plr); // Rusty Watch: already happened at the end of your turn
        if (card.hp < hpBefore) CARD_ABILITIES[card.name]?.onStatusDamage?.(card,hpBefore - card.hp,effect,player); // Sanguine Totem
        if (permanentEffect(effect,player)) continue; // no decay, never expires
        if (attr.s > 1 && !SELF_DECAYING_EFFECTS.includes(effect)) attr.s -= 1;
        if (attr.t <= 1 || attr.s <= 0) {
            if (EFFECT_EXPIRES[effect]) {
                if (EFFECT_EXPIRES[effect](card,player,plr)) return;
                continue;
            }
            delete card.effects[effect];
            clearStatMods(card,(m) => m.until == "effect:"+effect);
            if (LOCKDOWN_EFFECTS.includes(effect)) {
                card.immunity = card.immunity ?? {};
                card.immunity[effect] = 1; // cleared at this side's next turnover: covers the opponent's next turn
            }
            continue;
        }
        if (attr.t > 1) attr.t -= 1;
    }
}
/** Rusty Watch: enemy cards' status effects do their thing when you end your turn, before the enemy acts (they still wear off on theirs). */
function watchProcsEarly(player) { return player == "p2" && !!p1?.relics?.watch; }
function procEnemyEffects() {
    for (let card of grid("p2").slice()) {
        for (let effect in card.effects) {
            let hpBefore = card.hp;
            EFFECT_TICKS[effect]?.(card,card.effects[effect].attr,"p2",p2);
            if (card.hp < hpBefore) CARD_ABILITIES[card.name]?.onStatusDamage?.(card,hpBefore - card.hp,effect,"p2");
        }
    }
}
/** Effects that don't tick down: with the Flame Bean, burning on enemy cards lasts (at full strength) until the card dies or is cleansed. */
function permanentEffect(effect,player) {
    return effect == "burning" && player == "p2" && !!p1.relics?.flamebean;
}
/** Cards with their own per-turn ability, keyed by card name. (Ammo and timers tick in tickCard.) */
const CARD_TURN_TICKS = {
    charger(card) { // +stat atk per turn (capped +90) and +10 max hp per turn (capped +50)
        if ((card.chargeHp ?? 0) < 50) {
            growHp(card,10);
            card.chargeHp = (card.chargeHp ?? 0) + 10;
        }
        addStatMod(card,"atk",{add:card.stat,source:"charger",cap:90});
    },
    healorb(card) { addStatMod(card,"heal",{add:card.healgain,source:"healorb"}); }, // grows like Charger: +healgain heal per turn (no cap)
    bank(card) { // stores its stat (1.5) mana every turn, up to maxmana; L1 Compound Interest: +10% of what's stored too
        let interest = card.level >= 1 ? card.storedmana*balanceRules.upgradeRules.bankInterestPct/100 : 0;
        card.storedmana = Math.min(card.maxmana ?? Infinity, stepRound(card.storedmana + card.stat + interest,0.1));
    },
    sniper(card) { // L1 Steady Aim: a turn it wasn't used adds an aim stack (used or not, the turn's flag resets)
        if (card.level >= 1 && !card.firedThisTurn) card.aim = Math.min((card.aim ?? 0) + 1, balanceRules.upgradeRules.sniperAimMax);
        card.firedThisTurn = false;
    },
    hotpotato(card,player,plr) {
        if (card.timer != 0) return;
        plr.health -= card.stat ?? 50;
        removeFromGrid(player,card);
        let victim = randKey(plr.inventory); // 3.5b: the blast destroys 1 random card (was 3)
        if (victim) victim.hp = 0;
        else plr.health -= 20;
    },
    comet(card,player,plr) { // 3.5b: atk to the player + cometSplash to the 2 cards next to it
        if (card.timer != 0) return;
        plr.health -= card.atk;
        let at = indexOfCard(player,card);
        let neighbours = [cardAt(player,at-1),cardAt(player,at+1)].filter(Boolean);
        removeFromGrid(player,card);
        neighbours.forEach((c) => damageCard(card,c,balanceRules.cometSplash,player,player == "p1" ? "p2" : "p1"));
    },
    prismbeacon(card,player) { // a deactivated beacon counts down; at 0 an active beacon on its side restores it to full hp
        if (!card.deactivated) return;
        card.restoreIn = (card.restoreIn ?? balanceRules.prismBeacon.restoreTurns) - 1;
        if (card.restoreIn > 0) return;
        if (!grid(player).some((c) => c.name == "prismbeacon" && !c.deactivated)) return;
        card.deactivated = false;
        delete card.restoreIn;
        card.hp = maxHp(card);
        showEventText("Prism Beacon restored!","danger");
    },
    prismaticstar(card,player) { // thrown: shatters at this side's turnover, its hp as damage + confused to the cards next to it
        if (!card.armed) return;
        let other = player == "p1" ? "p2" : "p1";
        let at = indexOfCard(player,card);
        let neighbours = [-1,1,-4,4].map((p) => cardAt(player,at+p)).filter(Boolean); // behind, front, up, down
        let damage = Math.max(0,Math.round(card.hp));
        removeFromGrid(player,card);
        showEventText("Prismatic Star shatters!","danger");
        neighbours.forEach((c) => {
            damageCard(card,c,damage,player,other);
            addEffect(c,"confused",{s:1,t:1},true,{t:1});
        });
    },
    phaser(card) { // stat% chance (base 30) to phase for a turn
        if (randNum(1,100) <= card.stat) addEffect(card,"phased",{s:1,t:1});
    },
};
/** Player-level effects (glowing, block) tick down; glowing burns every enemy card and heals you. */
function tickPlayerEffects(plr,opp) {
    Object.keys(plr.effects).forEach((key) => {
        let effect = plr.effects[key];
        if (effect.name == "nourished") { // Filo Meat Jerky
            plr.health += effect.attr.heal;
            if (plr == p1) capPlayerHealth();
        }
        if (effect.name == "glowing") {
            let totalglow = 0;
            Object.values(opp.inventory).forEach((chosen) => {
                let prehp = chosen.hp;
                chosen.hp -= effect.attr.glow;
                totalglow += prehp-Math.max(chosen.hp,0);
            });
            plr.health += Math.round(totalglow*(effect.attr.heal/100));
        }
        effect.attr.time -= 1;
        if (effect.attr.time <= 0) {
            delete plr.effects[key];
            PLAYER_EFFECT_EXPIRES[effect.name]?.(effect,plr);
            return;
        }
        if (effect.name == "block") effect.attr.block -= effect.attr.decay;
        if (effect.name == "glowing") effect.attr.glow -= effect.attr.decay;
    });
}
/** What a player effect does when its time runs out (after it's removed). */
const PLAYER_EFFECT_EXPIRES = {
    block(effect,plr) { // Wooden Shield L1 Shield Bash: block left when it runs out of time hits the first enemy card
        if (!effect?.attr?.bash || !(effect.attr.block > 0)) return;
        let side = plr == p1 ? "p1" : "p2";
        let other = side == "p1" ? "p2" : "p1";
        let target = reachPool(other)[0];
        if (!target) return;
        damageCard({name: "shield", formal: "Shield Bash", effects: {}, cardmods: []},target,Math.round(effect.attr.block),other,side);
        reapDeadCards();
        showEventText(`Shield Bash! ${Math.round(effect.attr.block)} damage`,"critical");
    },
    armageddon(effect,plr) { // every card on both boards takes the damage (direct hp: shields, armor and block don't stop it)
        let {damage} = balanceRules.armageddon;
        if (effect?.attr?.judgement && plr == p1) p2.skipNextTurn = true; // Judgement (yours only): oppTurn skips the enemy's turn
        ["p1","p2"].forEach((side) => grid(side).forEach((c) => { c.hp -= damage; }));
        showEventText(`ARMAGEDDON! ${damage} damage to every card.`,"deathmode");
        reapDeadCards();
    },
};
function unborder(id) {
    byId(id+"-cardwrapper")?.classList.remove("selected","used","chosen");
     // ? not sure if to change back to 1px solid black, dont see a reason to
    // ! deprecated because idk why its there first place
}
function unblockOpp() {
    blockoppturn = false;
    blockturnover = false;
}
/** Your turn starts: no enemy cards destroyed yet (Glowrock), none of your cards has acted yet (Rock Charm, Sleep Mask), no Blood Price paid (Red Star Staff). */
function startPlayerTurnTracking() {
    p1.killsThisTurn = 0;
    p1.bloodManaThisTurn = 0; // Red Star Staff: missing mana paid in health, per turn
    p1.cardsUsedThisTurn = 0; // Sleep Mask: a turn with no card used pays mana
    grid("p1").forEach((c) => c.actedThisTurn = false);
}
function playerTurn() {
    let prevturn = turn;
    if (prevturn == 2) {
        turn = 1;
        startPlayerTurnTracking();
        clearExposure("p1"); // your turn starts: your cards are no longer exposed
        growCards("p1");
        dinoTurnTick();
        beanFactoryTurnStart("p1"); // a level 2 Bean Factory makes a free can
        oppturndone = false;
        blockoppturn = true;
        blockturnover = true;
        window.setTimeout(unblockOpp,2000);
        turnover("p2");
        if (p1.magnetDraws > 0) { // Card Magnet: free draws at the start of this turn
            let n = p1.magnetDraws;
            p1.magnetDraws = 0;
            for (let i = 0; i < n; i++) drawNextCard("p1");
            showEventText(`Card Magnet: drew ${n} cards!`,"critical");
        }

        update();
    }
    
}
/**
 * Gets first object element in array where a subkey is a subvalue
 * @param {Array} arr 
 * @param {String} subkey
 * @param {String} subvalue 
 * @param {Boolean} object_return decides whether or not object or index is returned
 * @return {Object} first object where subkey is specified value
 */
function getFirstWithValue(arr,subkey,subvalue,object_return=false) {
    arr = objectToArray(arr);
    for (let i = 0; i < arr.length; i++) {
        // iterate through all elems in array, try to find where subkey is value
        if (tryAccess(arr[i],subkey) == subvalue) {
            if (object_return == true) {
                return arr[i];
            } else {
                return i;
            }
            
        }
    }
}
function oppAttack() {
    let tries = 0;
    let chosencard;
    let index;
    let done = false;
    do {
        chosencard = randKey(p2.inventory);
        index;
        for (let z = 0; z < Object.keys(p2.inventory).length; z++) {
            if (chosencard == cardAt("p2",z)) {
                index = z;
                if (chosencard.name == "Drawback") {
                    let chance = randNum(1,4);
                    if (chance == 4) {
                        done = true;
                    }
                    if (Object.keys(p2.inventory).length < 3) {
                        done = false;
                    }
                } else {
                    done = true;
                }
                
            }
        }
       
        tries++;
    } while (p2.mana > 0 && tries < 200 && done == false);
    if (chosencard == null) {
        return false;
    }
    useCard(null,true,index);
    return chosencard.manause;
}
function oppDraw() {
    if (Object.keys(p2.inventory).length < 10 && drawableKeys(p2).length > 0) {
        let cost = drawCost("p2");
        drawNextCard("p2");
        if (tryAccess(p2,"aitype") == "super-buff" && cardAt("p2",Object.keys(p2.inventory).length - 1).type == "Healing" && randNum(1,3) == 1) {
            update();
            window.setTimeout(useCard(null,true,getFirstWithValue(p2.inventory,"type","Healing")),300)
            
        }
        p2.mana -= cost;
        p2.drawsThisTurn = (p2.drawsThisTurn ?? 0) + 1;
        if (randNum(0,1) == 1) {
            window.setTimeout(oppAttack,350);
        }   
        logPoint("oppDraw",true);
        return true;
    } else {
        let feeling1 = randNum(1,3);
        if (feeling1 >1 && p2.mana > 7)  {
            aimode = 3;
        } else {
            aimode = 2;
        }
        logPoint("oppDraw",false);
        return false;
    }
    
}
// -- ENEMY TURN: PLAN, THEN EXECUTE (Phase 4.4) --
// The enemy decides which cards act with planEnemyTurn(), a pure function of the board. Intents show that
// plan during your turn (recomputed on every update), and the enemy turn runs the same plan, so intents are honest.
// Cards the enemy draws during its turn get the same judgement right away (planEnemyTurn({only})), with the mana left:
// the ones worth playing act that turn, without an intent shown first; the rest wait.
/** Can this card be used right now (ignoring mana)? */
function canAct(card) {
    if (!card || card.type == "Sentinel") return false;
    if (card.type == "Object" && !CARD_ABILITIES[card.name]?.enemyCanUse?.(card)) return false; // most objects never act (Prismatic Star does)
    if (tryAccess(card.effects,"stunned") != false || tryAccess(card.effects,"frozen") != false) return false;
    if (card.moved) return false;
    if (Object.hasOwn(card,"coolleft") && card.coolleft > 0) return false;
    if (tryAccess(card,"activated") || tryAccess(card,"activating")) return false;
    if (CARD_ABILITIES[card.name]?.passive) return false; // War Drum works on its own
    if (card.name == "drawback") return false; // a planning card for your draw order: the enemy draws at random
    return true;
}
/**
 * Which enemy cards will act this/next enemy turn, in order. Returns [{card}]
 * @param {{only?: Set<string>}} opts only: judge just these card uids (cards drawn mid-turn), with the mana left now
 */
function planEnemyTurn(opts = {}) {
    let aitype = tryAccess(p2,"aitype","normal");
    let mana = p2.mana;
    let cards = grid("p2").filter(canAct);
    if (opts.only) cards = cards.filter((c) => opts.only.has(c.uid));
    if (aitype == "super-buff") {
        const rank = {Healing: 0, Support: 1, Action: 2, Attack: 3, Spawn: 3};
        cards.sort((a,b) => (rank[a.type] ?? 4) - (rank[b.type] ?? 4));
    }
    cards = orderForShields(cards);
    // keep 3 mana for a draw when the grid is nearly empty
    let reserve = (grid("p2").length < 3 && drawableKeys(p2).length > 0) ? 3 : 0;
    let plan = [];
    let shields = {}; // simulated shield hits left on your cards this turn
    let mainTarget = (card) => (card.type == "Attack" && Object.hasOwn(card,"atk")) ? p1.inventory[attackTargets(card,"p1","p2")[0]] : null;
    cards.forEach((card, i) => {
        let cost = manaCost(card);
        if (mana - cost < reserve) return;
        if (card.reach && attackTargets(card,"p1","p2").length == 0) return; // nothing in reach
        let target = mainTarget(card);
        if (target) {
            // Phase 4.11: react to defensive keywords
            let left = shields[target.uid] ?? shieldLeft(target);
            let atk = card.atk + shiftBonusAtk(card,"p2");
            let dmg = left > 0 ? 0 : Math.max(0, atk - (target.armor ?? 0));
            let helpsLater = left > 0 && cards.slice(i+1).some((c) => mainTarget(c) == target && c.atk > (target.armor ?? 0));
            if (dmg == 0 && PLAIN_ATTACKERS.includes(card.name) && !helpsLater) return; // the hit would do nothing
            if ((target.thorns ?? 0) >= card.hp && dmg < target.hp) return; // thorns would kill it without killing the target
            if (left > 0) shields[target.uid] = left - 1;
        }
        plan.push({card});
        mana -= cost;
    });
    return plan;
}
// Attack cards whose hit is only damage: the enemy skips them when armor or a shield would waste the hit
const PLAIN_ATTACKERS = ["spearman","wizard","soul","robot","oblivion","phaser","vine","cultist","soulkeeper","etherealguardian","bloodstainedspear","sandstorm","securitydrone"];
/** Weakest attacker first into a shielded card, so the shield eats the small hit. Other cards keep their place. */
function orderForShields(cards) {
    let byTarget = {};
    cards.forEach((c, i) => {
        if (c.type != "Attack" || !Object.hasOwn(c,"atk")) return;
        let t = p1.inventory[attackTargets(c,"p1","p2")[0]];
        if (t && shieldLeft(t) > 0) (byTarget[t.uid] ??= []).push(i);
    });
    let out = cards.slice();
    Object.values(byTarget).forEach((idxs) => {
        let sorted = idxs.map((i) => cards[i]).sort((a,b) => a.atk - b.atk);
        idxs.forEach((i, k) => { out[i] = sorted[k]; });
    });
    return out;
}
/** Draws (or clears) the intent badge on an enemy card element. */
function showIntent(element,card,acting) {
    element.querySelector(".intent")?.remove();
    let badge = document.createElement("div");
    badge.classList.add("intent");
    if (acting) {
        let intent = describeIntent(card);
        badge.classList.add("intent-"+intent.kind);
        badge.textContent = (intent.kind == "attack" ? "⚔ " : intent.kind == "heal" ? "✚ " : "★ ") + intent.text;
    } else if (card.coolleft > 0 || card.type == "Object") {
        return; // cooldown already has the game's hourglass label; objects never act
    } else {
        badge.classList.add("intent-idle");
        badge.textContent = "idle";
    }
    element.appendChild(badge);
}
// -- ENEMY TARGETING VARIETY (Phase 4.5) --
// Only when an enemy uses these cards. Everything else uses the default (front card, or an exposed one first).
// Special targeters follow their own rule and ignore exposure.
const ENEMY_TARGETING = {
    ninja: "assassin", jester: "assassin",       // hit your last card
    juggernaut: "brute", cannoneer: "brute",     // hit your first 2 cards
    sniper: "sniper", froster: "sniper",         // hit your highest-atk card
};
const TARGETING_LABEL = {assassin: "back", brute: "×2", sniper: "max atk"};
// Action cards a deliberate enemy targeter goes for first: anything with a timer, or these high-impact ones
const HIGH_IMPACT_ACTIONS = ["armageddon","ritual","drawback","deafeningscream","fishingrod","hollowcore","memory"];
function isPriorityAction(card) {
    return card.type == "Action" && (Object.hasOwn(card,"timer") || HIGH_IMPACT_ACTIONS.includes(card.name));
}
/**
 * The uids an attacking card will hit on `targetSide` (main target first), or ["Opp"] for the player.
 * Players' own cards always use the default rule.
 */
function attackTargets(card,targetSide,userSide) {
    if (card.reach) { // Phase 4.14: cards that can only hit some cards (Lancer, Skirmisher)
        let t = reachDefault(card,targetSide);
        if (t) return [t.uid];
        return reachPool(targetSide).length == 0 ? [firstOpp(targetSide)] : [];
    }
    let rule = userSide == "p2" ? ENEMY_TARGETING[card.name] : undefined;
    // rules work over non-action cards; only deliberate targeters (assassin, sniper) may go for an action card
    let pool = grid(targetSide).filter((c) => targetable(c,"Attack",card) && c.type != "Action");
    if (rule == "assassin" || rule == "sniper") {
        let priority = grid(targetSide).find((c) => targetable(c,"Attack",card) && isPriorityAction(c));
        if (priority) return [priority.uid];
    }
    if (!rule || pool.length == 0) {
        return [firstOpp(targetSide,0,card)];
    }
    if (rule == "assassin" || rule == "sniper") {
        // deliberate targeters avoid cards their hit can't get through (shield up, or armor ≥ atk)
        let open = pool.filter((c) => hitAfterKeywords(c,card.atk ?? 0) > 0);
        if (open.length) pool = open;
    }
    if (rule == "assassin" || rule == "sniper") { // a ramping Turret (MarcoTurret-500 has no ceiling) is the first threat
        let ramped = pool.filter((c) => c.name == "turret" && (c.atk ?? 0) > (c.base?.atk ?? c.atk ?? 0));
        if (ramped.length) return [ramped.reduce((a,b) => (b.atk > a.atk ? b : a)).uid];
    }
    if (rule == "assassin") return [pool[pool.length-1].uid];
    if (rule == "brute") return pool.slice(0,2).map((c) => c.uid);
    if (rule == "sniper") {
        let withAtk = pool.filter((c) => Object.hasOwn(c,"atk"));
        let best = (withAtk.length ? withAtk : pool).reduce((a,b) => ((b.atk ?? 0) > (a.atk ?? 0) ? b : a));
        return [best.uid];
    }
    return [firstOpp(targetSide)];
}
/** What a planned card will do, for its intent badge. */
function describeIntent(card) {
    let custom = CARD_ABILITIES[card.name]?.intent?.(card);
    if (custom) return {kind: "ability", text: custom};
    if (card.type == "Attack" || card.type == "Spawn") {
        let targets = attackTargets(card,"p1","p2");
        let names = targets.map((t) => {
            if (t == "Opp") return "you";
            let c = p1.inventory[t];
            return c ? c.formal + (c.type == "Action" ? " [action]" : "") : "?";
        }).join(" + ");
        let rule = ENEMY_TARGETING[card.name];
        let tag = rule ? ` (${TARGETING_LABEL[rule]})` : "";
        let bonus = CARD_ABILITIES[card.name]?.bonusAtk?.(card) ?? 0; // Sniper L1 aim
        return {kind: "attack", text: `${card.atk + shiftBonusAtk(card,"p2") + bonus}${tag}${bonus ? " (aimed)" : ""} → ${names}`};
    }
    if (card.type == "Healing") return {kind: "heal", text: `heal ${card.heal ?? ""}`.trim()};
    return {kind: "ability", text: "ability"};
}
var enemyTurnPlan = [];
var enemyTurnDrawn = new Set();
function oppChoice(start) {
    if (blockoppturn == true) {
        return false;
    }
    if (oppturndone == true) {
        if (turn != 1) window.setTimeout(playerTurn,400);
        return;
    }
    if (start == true) {
        enemyTurnPlan = planEnemyTurn().map((p) => p.card.uid);
        enemyTurnDrawn = new Set();
        opptries = 0;
    }
    opptries++;
    if (opptries > 40) { // safety net
        oppturndone = true;
        window.setTimeout(oppChoice,350,false);
        return;
    }
    // 1. play the planned cards, front to back
    while (enemyTurnPlan.length > 0) {
        let uid = enemyTurnPlan.shift();
        let card = p2.inventory[uid];
        if (!card || !canAct(card) || p2.mana < manaCost(card)) continue; // died, got stunned, or lost mana since planning
        useCard(null,true,indexOfCard("p2",card));
        window.setTimeout(oppChoice,350,false);
        return;
    }
    // 2. draw with leftover mana; a drawn card the planner judges worth playing (affordable, in reach, not wasted) acts this turn
    let wantDraw = drawableKeys(p2).length > 0 && grid("p2").length < 10 && p2.mana >= drawCost("p2")
        && (grid("p2").length < 4 || p2.mana >= drawCost("p2") + 3);
    if (wantDraw && enemyTurnDrawn.size < 3) {
        let before = new Set(grid("p2"));
        payDraw("p2");
        drawNextCard("p2");
        let fresh = grid("p2").filter((c) => !before.has(c));
        fresh.forEach((c) => enemyTurnDrawn.add(c.uid));
        enemyTurnPlan.push(...planEnemyTurn({only: new Set(fresh.map((c) => c.uid))}).map((p) => p.card.uid));
        window.setTimeout(oppChoice,350,false);
        return;
    }
    // 3. end of turn: sometimes discard a hurt card on cooldown (or anything non-mechanical for "discard" AIs)
    let aitype = tryAccess(p2,"aitype","normal");
    if (randNum(1,3) == 1) {
        for (let i = 0; i < grid("p2").length; i++) {
            let chosen = cardAt("p2",i);
            let source = p2.deck[chosen.source];
            if (source && chosen.coolleft >= 1 && chosen.hp < source.hp*0.8) { // spawned cards have no deck entry
                discard("p2",i);
                break;
            }
            if (aitype == "discard" && tryAccess(chosen,"subtypes",[]).includes("mechanical") == false) {
                discard("p2",i);
                break;
            }
        }
    }
    oppturndone = true;
    window.setTimeout(oppChoice,350,false);
}

function oppTurn() {
    // states: spend, save, neutral
    turnover("p1");
    if (p2.skipNextTurn) { // Armageddon's Judgement: straight back to your turn
        p2.skipNextTurn = false;
        showEventText("Judgement: the enemy's turn is skipped!","critical");
        turn = 2;
        playerTurn();
        return;
    }
    if (currentmode == "Custom" && customtype == "interest") {
        p1.mana -= 3;
        p1.mana *= 1.2;
        p1.health *= 1.2;
        p1.mana = Math.ceil(p1.mana);
        p1.health = Math.ceil(p1.health);
    }

    turn = 2;
    clearExposure("p2"); // enemy turn starts: their cards are no longer exposed
    growCards("p2");
    update(true);
    oppChoice(true);
    
}

/**
 * Handles the process of killing a card.
 * @param {*} card 
 * @param {*} stropp 
 * @param {*} strmain 
 */
// -- GRID ORDER --
// A side's grid is an ordered line of cards, front (index 0, the one that gets attacked) to back.
// Game[player].order = [uid, ...] is the source of truth for that line. Game[player].inventory maps
// uid -> card; its key order is kept in step with `order` for older code that still walks the object.
// Use these helpers for anything that touches the grid.
/** The cards on a side's grid, front to back. */
function grid(player) {
    let plr = Game[player];
    return (plr.order ?? []).map((uid) => plr.inventory[uid]).filter((c) => c != undefined);
}
/** The card at position i (0 = front), or undefined. */
function cardAt(player,i) {
    return grid(player)[i];
}
/** The cards next to `card` on its grid: behind, front, up, down (the same ±1/±4 offsets as Bear Trap and Deafening Scream). */
function adjacentCards(player,card) {
    let at = indexOfCard(player,card);
    if (at < 0) return [];
    return [-1,1,-4,4].map((p) => cardAt(player,at+p)).filter((c) => c && c != card);
}
/** A card's position on its grid (0 = front), or -1. */
function indexOfCard(player,card) {
    return grid(player).indexOf(card);
}
/** Makes `order` match the inventory: drops cards that are gone, appends any added without the helpers. */
function syncOrder(player) {
    let plr = Game[player];
    let before = (plr.order ?? []).slice();
    plr.order = (plr.order ?? []).filter((uid) => Object.hasOwn(plr.inventory,uid));
    Object.keys(plr.inventory).forEach((uid) => {
        if (!plr.order.includes(uid)) plr.order.push(uid);
    });
    rebuildInventory(player);
    applyAdvance(player,before);
}
/** Re-creates the inventory object in `order`, so its key order matches the line. */
function rebuildInventory(player) {
    let plr = Game[player];
    let rebuilt = {};
    plr.order.forEach((uid) => rebuilt[uid] = plr.inventory[uid]);
    plr.inventory = rebuilt;
}
/** Sets the line to these cards, in this order (cards not on the grid are ignored). */
function setGridOrder(player,cards) {
    let plr = Game[player];
    let before = (plr.order ?? []).slice();
    plr.order = cards.map((c) => c.uid).filter((uid) => Object.hasOwn(plr.inventory,uid));
    rebuildInventory(player);
    applyAdvance(player,before); // pulls and moves (Bus, Deadstep, ...); swapCards turns this off
}
/** Takes a card off the grid (later cards shift forward). Not a death: use killCard for that. */
function removeFromGrid(player,card) {
    let plr = Game[player];
    if (!card || !Object.hasOwn(plr.inventory,card.uid) || plr.inventory[card.uid] != card) return false;
    let before = plr.order.slice();
    delete plr.inventory[card.uid];
    plr.order = plr.order.filter((uid) => uid != card.uid);
    applyAdvance(player,before); // the cards behind it step forward
    return true;
}
/** Puts a card on the grid at position index (default: the back). */
function insertIntoGrid(player,card,index = null) {
    let plr = Game[player];
    if (!card.uid) card.uid = newUid();
    if (player == "p1" && card.name == DINO) dinoLeavesPool();
    if (player == "p1" && card.uniqueinventory) uniqueLeavesPool(plr,card.name);
    plr.inventory[card.uid] = card;
    plr.order = (plr.order ?? []).filter((uid) => uid != card.uid);
    if (index == null) {
        plr.order.push(card.uid);
    } else {
        plr.order.splice(Math.max(0,Math.min(index,plr.order.length)),0,card.uid);
    }
    rebuildInventory(player);
}
/** Moves a card to position toIndex, shifting the cards in between. */
function moveCard(player,card,toIndex) {
    let cards = grid(player);
    let from = cards.indexOf(card);
    if (from < 0) return false;
    cards.splice(from,1);
    cards.splice(Math.max(0,Math.min(toIndex,cards.length)),0,card);
    setGridOrder(player,cards);
    return true;
}
/**
 * Ash gives Weakness I (-25% atk) to the cards next to it (left, right, above, below on the 4-wide grid);
 * at L1 to every card on its grid. Doesn't stack: a weakened card just has its Weakness refreshed.
 */
function applyAshWeakness(player,ash) {
    let cards = grid(player);
    let pos = cards.indexOf(ash);
    let targets = ash.level >= 1
        ? cards.filter((c) => c != ash)
        : [-1,1,-4,4].map((d) => cards[pos+d]).filter((c) => c != undefined && c != ash);
    targets.forEach((c) => {
        if (tryAccess(c.effects,"weakness")) {
            c.effects.weakness.attr.t = Math.max(c.effects.weakness.attr.t,2);
        } else {
            addEffect(c,"weakness",{s:1,t:2});
            if (c.effects.weakness) addStatMod(c,"atk",{mult:0.75,until:"effect:weakness",source:"ash"}); // (Rotten Glob L1 refuses it)
        }
    });
}
/** Exposure ends when a side's turn starts. Cards moved last turn can act again too. */
function clearExposure(player) {
    grid(player).forEach((c) => {
        delete c.exposed;
        delete c.moved;
        if (c.parryShield) { // Radiant Fists L1: the parry shield lasts until its owner's turn
            delete c.parryShield;
            if (!c.shield) delete c.shieldLeft;
        }
        if (c.shield) { // refill shield
            if (c.shieldLeft === 0) {
                if (c.shieldcoolleft === 0) {
                    c.shieldLeft = c.shield;
                } else {
                    c.shieldcoolleft -= 1;
                }
            }
        }
    });
}
// -- SHIFT KEYWORDS (Phase 4.13) --
// advance N: +N atk per slot this card is moved forward by something other than you (a card in front dies/leaves, or an effect
// pulls it), max ADVANCE_MAX_STACKS, spent on its next attack. Swaps don't count. rearguard N: +N% atk per non-action card in
// front of it, max REARGUARD_MAX_SLOTS.
const ADVANCE_MAX_STACKS = 3;
const REARGUARD_MAX_SLOTS = 4;
var advanceOff = false;
/** Gives Advance stacks to every card that ended up further forward than in `before` (a list of uids). */
function applyAdvance(player,before) {
    if (advanceOff) return;
    let order = Game[player].order ?? [];
    before.forEach((uid,i) => {
        let j = order.indexOf(uid);
        let card = Game[player].inventory[uid];
        if (j < 0 || j >= i || !card?.advance) return;
        card.advanceStacks = Math.min(ADVANCE_MAX_STACKS, (card.advanceStacks ?? 0) + (i - j));
    });
}
/** Non-action cards in front of this one (for Rearguard). */
function slotsBehindFront(card,side) {
    let cards = grid(side);
    let i = cards.indexOf(card);
    if (i < 0) return 0;
    return Math.min(REARGUARD_MAX_SLOTS, cards.slice(0,i).filter((c) => c.type != "Action").length);
}
/** Flat atk this card adds on its next attack from Advance and Rearguard. */
function shiftBonusAtk(card,side) {
    let bonus = (card.advance ?? 0) * (card.advanceStacks ?? 0);
    if (card.rearguard) bonus += Math.round((card.atk ?? 0) * card.rearguard/100 * slotsBehindFront(card,side));
    return bonus;
}
// -- DEVIL DEALS (Phase 5) -- pay DEAL_MAX_HEALTH_COST max health; your health is capped to the new max. No guardrails.
function takeDeal(option,deal) {
    if (!deal || option.classList.contains("taken")) return false;
    if (deal.kind == "relic" && Object.hasOwn(p1.relics,deal.name)) return false;
    p1.maxhealth -= DEAL_MAX_HEALTH_COST;
    p1.health = Math.min(p1.health, p1.maxhealth);
    if (deal.kind == "relic") addRelic("p1",deal.name);
    else addToDeck("p1",deal.name);
    option.classList.add("taken");
    option.querySelector(".deal-cost").innerHTML = "Taken";
    updateAdventureScreen(); // checkDead: 0 health or less ends the run
    return true;
}
// -- 3.5b balance helpers (the numbers live in data.js `balanceRules`) --
/** Spawns a card unless that side already has balanceRules.summonCaps[name] of it on the grid. */
function summonCapped(side,name,opts = {}) {
    let cap = balanceRules.summonCaps[name];
    if (cap != null && grid(side).filter((c) => c.name == name).length >= cap) return false;
    placeCard(side,name,{freshMods:true,...opts});
    return true;
}
/** Bus "Evacuate": the card leaves the board and goes on top of the draw pile (a fresh, full-health copy is drawn next). */
function evacuate(side,card) {
    let key = card.source;
    removeFromGrid(side,card);
    let plr = Game[side];
    if (key && plr.battledeck?.[key]) {
        plr.battledeck[key].exhausted = false;
        if (side == "p1" && plr.drawarr) {
            let i = plr.drawarr.indexOf(key, plr.drawarrindex);
            if (i >= 0) plr.drawarr.splice(i,1);
            plr.drawarr.splice(plr.drawarrindex,0,key);
            showNextCard();
        }
    }
    if (side == "p1") showEventText(`${card.formal} evacuated: it's your next draw.`,"block");
}
// -- RELIC REGISTRY (R-14) --
// A relic's behavior lives in one place: relicHooks[name].<event>(relic, ...args). Moved here "on touch" (the relics
// reworked in Phase 5); other relics still use scattered checks until they're edited.
// Events: onBattleStart(), onWin(), onDiscard(card, ctx), onCardDeath(card) -> true if it saved the card,
//         onAttack(card, target, ctx), onOverheal(extra), onUpdate(), onEnemyKilled(card) (an enemy card destroyed; p1.killsThisTurn already counts it).
const PARTY_HAT_TURNS = 5; // win within your first 5 turns
const relicHooks = {
    grandfatheroak: { // once per battle, the first of your cards to die comes back with 1 hp
        onBattleStart() { p1.oakUsed = false; },
        onCardDeath(relic,card) {
            if (p1.oakUsed) return false;
            p1.oakUsed = true;
            card.hp = 1;
            showEventText(`Grandfather Oak: ${card.formal} holds on with 1 hp!`,"block");
            return true;
        },
    },
    lifecapsule: { // healing past max is stored (up to attr), released below 25% health
        onOverheal(relic,extra) { p1.capsule = Math.min(relic.attr, (p1.capsule ?? 0) + Math.round(extra)); },
        onUpdate() {
            if (!(p1.capsule > 0) || !(p1.health > 0) || p1.health >= p1.maxhealth*0.25) return;
            let amount = Math.min(p1.capsule, p1.maxhealth - p1.health);
            p1.health += amount;
            p1.capsule -= amount;
            if (byId("battle-events")) showEventText(`Life Capsule releases ${amount} health!`,"block");
        },
    },
    coinsack: { // interest after a win: +1 per 10 held, up to attr
        onWin(relic) { if (p1.coins > 0) p1.coins += Math.min(relic.attr, Math.floor(p1.coins/10)); },
    },
    partyhat: { // a win within your first PARTY_HAT_TURNS turns heals attr% of max health
        onWin(relic) {
            if (playerRounds() >= PARTY_HAT_TURNS) return;
            p1.health += Math.round((relic.attr/100)*p1.maxhealth);
            capPlayerHealth();
        },
    },
    trashcan: { // a discarded card throws its atk at the first enemy card
        onDiscard(relic,card,ctx) {
            if (!((card.atk ?? 0) > 0)) return;
            let target = ctx.opponent.inventory[firstOpp(ctx.stropp)];
            if (target) damageCard(card,target,Math.round(card.atk*relic.attr),ctx.stropp,ctx.strmain);
        },
    },
    sleepmask: { // end your turn without using a card: +attr mana
        onTurnover(relic) {
            if ((p1.cardsUsedThisTurn ?? 0) > 0) return;
            p1.mana += relic.attr;
            if (byId("battle-events")) showEventText(`Sleep Mask: you rest and gain ${relic.attr} mana.`,"mana");
        },
    },
    beamturret: { // Lock-On: your attack hitting the same card as your last one halves its armor (up to attr removed per card)
        onBattleStart() { p1.beamTarget = null; },
        onAttack(relic,card,target) {
            if (!target) return;
            let repeated = p1.beamTarget == target;
            p1.beamTarget = target; // a hit on any other card breaks the lock
            if (!repeated || !(target.armor > 0)) return;
            let budget = relic.attr - (target.beamStripped ?? 0);
            let removed = Math.min(Math.ceil(target.armor/2), budget);
            if (!(removed > 0)) return;
            target.armor -= removed;
            target.beamStripped = (target.beamStripped ?? 0) + removed;
            if (byId("battle-events")) showEventText(`SXR-500 burns ${removed} armor off ${target.formal}!`,"phaser");
        },
    },
    rockcharm: { // end of your turn: each card that could have acted and didn't gains armor (capped per card); using it drops it
        onTurnover() {
            let {armorPerTurn, maxArmor} = balanceRules.rockCharm;
            grid("p1").forEach((card) => {
                // abstinence: only a card that could have been used (not on cooldown, stunned or frozen) and wasn't
                let usable = !(card.coolleft > 0) && !Object.hasOwn(card.effects,"stunned") && !Object.hasOwn(card.effects,"frozen");
                if (!usable || card.actedThisTurn) return;
                card.stoneArmor = Math.min(maxArmor, (card.stoneArmor ?? 0) + armorPerTurn);
            });
            // the cough: every coughEvery-th turn of yours this battle, a Pebble goes into your draw pile
            p1.rockTurns = (p1.rockTurns ?? 0) + 1;
            if (p1.rockTurns % balanceRules.rockCharm.coughEvery == 0) coughPebble();
        },
    },
    glowrock: { // momentum: +1 stack after a turn where you destroyed an enemy card, else -1; each stack is extra mana per turn
        onTurnover() { // runs before refillTurnResources, so the new count already pays this turn's mana
            let change = (p1.killsThisTurn ?? 0) > 0 ? 1 : -1;
            p1.glowStacks = Math.max(0, Math.min(balanceRules.glowrock.maxStacks, (p1.glowStacks ?? 0) + change));
        },
    },
    enchantedbean: { // your attacks set their target on AmeFire (magic cards: a higher level)
        onAttack(relic,card,target) {
            if (!target?.effects) return;
            let rule = balanceRules.amefire;
            igniteAmefire(target,card.subtypes?.includes("magic") ? rule.magicLevel : 1,"p1");
        },
    },
    manamodule: { // +attr mana at the start of every battle (on top of startingmana)
        onBattleStart(relic) { p1.mana += relic.attr; },
    },
    clerkquincy: { // shop discount: shopPriceMult. Sticky fingers: at each stop, a chance he pockets some coins
        onArrive(relic) {
            if (!(p1.coins > 0) || Math.random() >= (relic.stealChance ?? 0)) return;
            let [min, max] = relic.stealCoins ?? [10,30];
            let taken = Math.min(p1.coins, randNum(min,max));
            p1.coins -= taken;
            byId("aftertext").innerHTML += `<p>Clerk Quincy pocketed ${taken} of your coda coins. He says it's "inventory".</p>`;
        },
    },
    quincyamalgamation: { // every card you take (addToDeck without "noclone") comes with attr Quincy copies, each with a rolled quirk
        onCardTaken(relic,deckKey) {
            let original = p1.deck[deckKey];
            if (!original) return;
            let quirks = relic.quirks ?? relics.quincyamalgamation.quirks;
            for (let i = 0; i < (relic.attr ?? 1); i++) {
                let quirkKey = lib.weight(Object.fromEntries(Object.entries(quirks).map(([k,q]) => [k,q.weight])));
                let copyKey = addToDeck("p1",structuredClone(original),["setcard","noclone"]);
                if (!copyKey) return; // Unique / Sentinel: no copy
                let copy = p1.deck[copyKey];
                applyQuincyQuirk(copy,quirks[quirkKey]);
                copy.quincyQuirk = quirkKey;
                if (typeof invspecial != "undefined" && invspecial) invspecial.innerHTML = `A ${quirks[quirkKey].h2} Quincy copy of ${original.formal} joins your backpack!`;
            }
        },
    },
    constructshardhat: { // start every battle with attr block (fades like Siree's Helmet: balanceRules.hardHat)
        onBattleStart(relic) {
            let {decay, time} = balanceRules.hardHat;
            addPlayerEffect("p1","block",{block: relic.attr, decay, time});
        },
    },
    drippingveil: { // cultist cards cost attr less (manaCost); every battle starts with a little blood
        onBattleStart(relic) {
            let cost = relic.healthCost ?? relics.drippingveil.healthCost;
            p1.health = Math.max(1, p1.health - cost); // it never kills you by itself
            if (byId("battle-events")) showEventText(`Dripping Veil: you lose ${cost} health.`,"danger");
        },
    },
    fracturedbonemask: { // destroying more than 2 enemy cards in one turn: Fear on every other enemy card (once per turn)
        onEnemyKilled(relic) {
            if ((p1.killsThisTurn ?? 0) != balanceRules.boneMask.kills) return; // exactly when the count reaches it: once per turn
            let rest = grid("p2").filter((c) => c.hp > 0 && !c.dying);
            if (!rest.length) return;
            rest.forEach((c) => addEffect(c,"fear",{s: relic.attr, t: balanceRules.boneMask.fearTurns}));
            if (byId("battle-events")) showEventText("Fractured Bone Mask: the rest of them are afraid!","critical");
        },
    },
    watch: { // Rusty Watch: watchProcsEarly / procEnemyEffects (burn, poison, bleed, shock... hit before the enemy's turn)
        onTurnover() { procEnemyEffects(); },
    },
    charredpan: { // Janjo's starting relic: addEffect gives block for each stack of burning you put on an enemy card (gainPanBlock)
    },
    prizecatch: { // +manaGain each turn (refillTurnResources) while fresh; attr = battles left. At 0 it spoils into the Rotten Fish
        onWin(relic) {
            relic.attr -= 1;
            if (relic.attr > 0) return;
            delete p1.relics.prizecatch;
            addRelic("p1","rottenfish");
            byId("aftertext").innerHTML += "<p>Your Prize Catch has gone off. It's a Rotten Fish now.</p>";
        },
    },
    aftershockgauntlet: { // enemy cards shocked since your last turnover are stunned for their next turn (stun immunity still applies)
        onTurnover(relic) {
            grid("p2").filter((c) => c.aftershock).forEach((c) => {
                delete c.aftershock;
                if (c.hp <= 0 || c.dying) return;
                addEffect(c,"stunned",{s: 1, t: relic.attr});
                if (byId("battle-events")) showEventText(`Aftershock: ${c.formal} is stunned!`,"block");
            });
        },
    },
    beanmelonposter: { // MOVE FORWARD TOGETHER! a card added to the deck: a random deck card gets its next upgrade, free
        onCardTaken(relic) {
            for (let i = 0; i < (relic.attr ?? 1); i++) {
                let upgradable = Object.values(p1.deck).filter((c) => c.upgrades && availableUpgrades(c).length > 0);
                if (!upgradable.length) return;
                let card = randItem(upgradable);
                levelUpDefault(card,1);
                let note = `The BeanMelon poster inspires your ${card.formal}: it got an upgrade!`;
                if (byId("aftertext")) byId("aftertext").innerHTML += `<p>${note}</p>`;
            }
        },
    },
    soullantern: { // magic cards deal attr% extra (a second hit on the target)
        onAttack(relic,card,target,ctx) {
            if (!card.subtypes?.includes("magic") || !target) return;
            damageCard(card,target,Math.round(card.atk*(relic.attr/100)),ctx.stropp,ctx.strmain);
        },
    },
};
/** A Quincy Amalgamation quirk on a deck card: one stat × mult ("any" = a random stat it has), and/or a cooldown change. */
function applyQuincyQuirk(card,quirk) {
    if (quirk.coolChange) changeCardCool(card,quirk.coolChange);
    if (!quirk.stat) return;
    let stat = quirk.stat == "any" ? randItem(["hp","atk","heal"].filter((s) => card[s] > 0)) : quirk.stat;
    if (!(card[stat] > 0)) stat = "hp"; // e.g. Sharp on a card without atk
    card[stat] = Math.round(card[stat]*quirk.mult);
}
/** Changes a deck card's cooldown; a lower cooldown never goes below 1 (a card with none keeps none). */
function changeCardCool(card,change) {
    if (!Object.hasOwn(card,"cool")) return;
    card.cool = change < 0 ? Math.max(Math.min(card.cool,1), card.cool + change) : card.cool + change;
}
/** Chainsaw Quincy's flaw: stat direct damage to a random card next to it on its own side (deaths through reapDeadCards). */
function chainsawFriendlyFire(card,ctx) {
    let ally = randItem(adjacentCards(ctx.strmain,card));
    if (!ally || !(card.stat > 0)) return;
    ally.hp -= card.stat;
    showEventText(`Chainsaw Quincy nicks ${ally.formal} for ${card.stat}!`,"danger");
}
/** Runs `event` on every relic you own that has it. Returns the hooks' results. */
function runRelicHooks(event,...args) {
    let results = [];
    Object.keys(p1?.relics ?? {}).forEach((name) => {
        let fn = relicHooks[name]?.[event];
        if (fn) results.push(fn(p1.relics[name],...args));
    });
    return results;
}
/** Relic effects when you win a battle (after its coins are paid out). */
function relicWinRewards() {
    runRelicHooks("onWin");
}
/** Caps your health at max; the overflow goes to relics that want it (Life Capsule). */
function capPlayerHealth() {
    if (p1.health <= p1.maxhealth) return;
    let extra = p1.health - p1.maxhealth;
    p1.health = p1.maxhealth;
    runRelicHooks("onOverheal",extra);
}
// -- PRICES (Phase 5) -- by rarity tier (tables in data.js), ±PRICE_VARIANCE in shops, rounded to 5
const PRICE_VARIANCE = 0.10;
const BATTLE_COIN_MULT = 0.75;
function cardRarityOf(name) {
    return cardRarity[name] ?? 3;
}
function varyPrice(base) {
    return Math.max(5, Math.round(base*(1 - PRICE_VARIANCE + Math.random()*2*PRICE_VARIANCE)/5)*5);
}
/** Shop prices (vary = true) are multiplied by this: Clerk Quincy's discount. */
function shopPriceMult() {
    return p1?.relics?.clerkquincy ? 1 - p1.relics.clerkquincy.attr/100 : 1;
}
function cardPrice(card,vary = true) {
    let base = CARD_PRICES[cardRarityOf(card.name ?? card)];
    return vary ? varyPrice(base*shopPriceMult()) : base;
}
function relicPrice(name,vary = true) {
    let base = RELIC_PRICES[relics[name]?.rarity] ?? RELIC_PRICES[3];
    return vary ? varyPrice(base*shopPriceMult()) : base;
}
// -- SHOPS (Phase 5) --
// 5 card slots + 3 relic slots, nothing twice. One reroll per shop for SHOP_REROLL_COST (unsold slots only).
// Card removal in every shop: REMOVAL_BASE_COST, +REMOVAL_STEP per removal this run.
const SHOP_CARD_SLOTS = 5;
const SHOP_REROLL_COST = 50;
const REMOVAL_BASE_COST = 75;
const REMOVAL_STEP = 25;
const INSATIABLE_REROLLS = 5;
var shopOffers = {}; // slot element id -> the card copy it offers
var shopData = {};
const SHOP_RELIC_SLOTS = 3;
/** The shop / choose-a-card / boss-relic slots of the current stop (not the battle reward panel's, which use the same look). */
function eventSlots(kind) {
    return [...document.querySelectorAll(`.asp-main.asp-${kind}`)].filter((el) => !el.closest("#battle-rewards"));
}
function shopCardSlots() {
    return eventSlots("card");
}
/**
 * Builds n slots in the shop window (kind "card" -> #asp-1-flex, "relic" -> #asp-2-flex), like specials do:
 * each event decides how many it shows with `slots` in its special data (cards default 5, relics 3).
 * Ids stay shop-card-<i>-main / -tag (and shop-relic-...), so the rest of the shop code is unchanged.
 */
function buildShopSlots(kind,n) {
    let box = byId(kind == "card" ? "asp-1-flex" : "asp-2-flex");
    if (!box) return [];
    box.innerHTML = "";
    let made = [];
    for (let i = 1; i <= n; i++) {
        let id = `shop-${kind}-${i}`;
        let slot = document.createElement("div");
        slot.id = id;
        slot.className = "asp-1";
        slot.innerHTML = `<div id="${id}-main" class="asp-main asp-${kind}"></div><div id="${id}-tag" class="asp-tag"></div>`;
        let main = slot.firstElementChild;
        main.addEventListener("click",() => onShopSlotClick(main));
        box.appendChild(slot);
        made.push(main);
    }
    return made;
}
/** Colours an event slot's shadow by rarity tier (1-5, style.css .rarity-N); no tier clears it. */
function setRarityGlow(element,tier) {
    if (!element) return;
    element.classList.remove("rarity-glow",...Object.keys(RARITY_NAMES).map((t) => "rarity-"+t));
    if (RARITY_NAMES[tier]) element.classList.add("rarity-glow","rarity-"+tier);
}
function setShopCardSlots(n) {
    buildShopSlots("card",n);
}
function canPay(cost) {
    return p1.coins >= cost || startmod == "greg"; // Greg can go into debt
}
function markSold(element) {
    element.setAttribute("data-sold","1");
    element.removeAttribute("data-card");
    element.removeAttribute("data-relic");
    let tag = byId(element.id.replace("-main","-tag"));
    if (tag) tag.innerHTML = "SOLD";
    element.classList.add("sold");
}
function buyShopCard(element) {
    let card = shopOffers[element.id];
    if (!card || element.hasAttribute("data-sold")) return false;
    if (ownsUnique(card.name)) return false; // one copy only, and nothing is charged
    let cost = couponPrice(Number(element.getAttribute("data-cost")));
    if (!canPay(cost)) return false;
    p1.coins -= cost;
    spendReadyCoupon("discount");
    addToDeck("p1",structuredClone(card),["setcard"]); // exactly the version you saw
    markSold(element);
    updateAdventureScreen();
    return true;
}
function buyShopRelic(element) {
    let relic = element.getAttribute("data-relic");
    if (!relic || element.hasAttribute("data-sold") || Object.hasOwn(p1.relics,relic)) return false;
    let cost = couponPrice(Number(element.getAttribute("data-cost")));
    if (!canPay(cost)) return false;
    p1.coins -= cost;
    spendReadyCoupon("discount");
    addRelic("p1",relic);
    markSold(element);
    updateAdventureScreen();
    return true;
}
/**
 * Fills one relic shop slot. Small pools (the Collector's 5) run dry once you own their relics, so it tries, in order:
 * the shop's table without `avoid` (what a reroll replaces), the standard table without `avoid`, then both again allowing `avoid`.
 * Only when every one of those is out does the slot (frame and tag) go away.
 */
function fillShopRelicSlot(element,data,picked,avoid = []) {
    element.classList.remove("hide","sold","chosen");
    element.removeAttribute("data-sold");
    let slot = element.parentElement;
    slot?.classList.remove("hide");
    let tempLootTable = "standard";
    if (tryAccess(data,"relicloottable") && Object.hasOwn(relicLootTables,tryAccess(data,"relicloottable"))) {
        tempLootTable = data.relicloottable;
    }
    let relicName = relicPick(tempLootTable,false,[...picked,...avoid])
        ?? relicPick("standard",false,[...picked,...avoid])
        ?? relicPick(tempLootTable,false,picked)
        ?? relicPick("standard",false,picked);
    if (!relicName) { // you own everything it could offer
        element.classList.add("hide");
        slot?.classList.add("hide");
        element.removeAttribute("data-relic");
        setRarityGlow(element,null);
        return;
    }
    picked.push(relicName);
    let relic = structuredClone(relics[relicName]);
    element.setAttribute('data-relic',relic.name);
    let cost = relicPrice(relic.name); // Phase 5: by rarity tier, ±10%
    element.setAttribute("data-cost",cost);
    byId(element.getAttribute("id").replace("-main","-tag")).innerHTML = `${RARITY_NAMES[relic.rarity] ?? ""} · ${cost} Coda Coins`;
    displayRelic(element,relic);
    setRarityGlow(element,relic.rarity);
}
// -- COUPONS (rare drops; items with a `coupon` field) --
/** The readied coupon's `coupon` data ({discount} / {upgrade} / {removal}), or null. */
function readyCoupon() {
    let key = p1.readyCoupon;
    if (!key || !(p1.items?.[key]?.attr > 0)) return null;
    return items[key]?.coupon ?? null;
}
/** A shop price with the readied discount coupon applied (unchanged without one). */
function couponPrice(cost) {
    let d = readyCoupon()?.discount;
    return d ? Math.round(cost*(100-d)/100) : cost;
}
/** Uses up the readied coupon if it's of this kind ("discount", "upgrade", "removal"). */
function spendReadyCoupon(kind) {
    let data = readyCoupon();
    if (!data || data[kind] == undefined) return false;
    takeCoupon(p1.readyCoupon);
    p1.readyCoupon = null;
    return true;
}
function takeCoupon(key) {
    p1.items[key].attr -= 1;
    if (p1.items[key].attr <= 0) delete p1.items[key];
}
/** One free reroll from a used Reroll Coupon, if any are banked. */
function spendCouponReroll() {
    if (!(p1.couponRerolls > 0)) return false;
    p1.couponRerolls -= 1;
    return true;
}
/** Backpack click on a coupon: a Reroll Coupon is used straight away (2 banked free rerolls); the others are readied (click again to put away). */
function useCoupon(key) {
    let data = items[key]?.coupon;
    if (!data || !(p1.items[key]?.attr > 0)) return;
    if (data.rerolls) {
        takeCoupon(key);
        p1.couponRerolls = (p1.couponRerolls ?? 0) + data.rerolls;
        invspecial.innerHTML = `REROLL COUPON USED: your next ${p1.couponRerolls} rerolls are free.`;
    } else if (p1.readyCoupon == key) {
        p1.readyCoupon = null;
        invspecial.innerHTML = `${items[key].formal} put away.`;
    } else {
        p1.readyCoupon = key;
        invspecial.innerHTML = `${items[key].formal.toUpperCase()} READY: ${items[key].advdesc.replace(/^Click to ready it: /,"")}`;
    }
    if (typeof showShopReroll == "function" && curspecials && (curspecials.buycard || curspecials.buyrelic)) showShopReroll();
    else if (byId("reroll") && !byId("reroll").classList.contains("is-hidden")) showEventReroll();
    renderBattleRewards();
    updateAdventureScreen();
}

// -- BATTLE REWARDS (drop system: balanceRules.drops, by enemies[].tier) --
// Rolled when you win (endBattle) and kept in the run (saved), so reloading can't reroll them. They show on a panel at
// the next stop, next to that stop's own story and rewards; leaving the stop forfeits what you didn't take.
function enemyTier(enemy) {
    return balanceRules.drops[enemy?.tier] ? enemy.tier : "normal";
}
/** Card names for a card drop: from the standard table, no repeats; a boss's are rare or better when the pool allows. */
function rollCardOffers(tier,exclude = []) {
    let rules = balanceRules.drops;
    let out = [];
    for (let i = 0; i < rules.cardChoices; i++) {
        let name = null;
        for (let tries = 0; tries < 25; tries++) {
            let pick = lootPick("standard",[...exclude,...out]);
            name = pick;
            if (tier != "boss" || cardRarityOf(pick) >= rules.bossCardMinRarity) break;
        }
        if (name && !out.includes(name)) out.push(name);
    }
    return out;
}
function rollBattleRewards(enemy,coins) {
    let rules = balanceRules.drops;
    let tier = enemyTier(enemy);
    let chances = rules[tier];
    dropPity ??= {card: 0};
    let list = [];
    if (randNum(1,100) <= chances.card + dropPity.card) {
        list.push({kind: "card", offers: rollCardOffers(tier), rerolls: rules.cardRerolls, free: quincyFreeRerolls()});
        dropPity.card = 0;
    } else dropPity.card += rules.cardPity;
    let sig = enemy?.signatureRelic && !Object.hasOwn(p1.relics,enemy.signatureRelic) ? enemy.signatureRelic : null;
    if (sig || randNum(1,100) <= chances.relic) {
        let picks = sig ? [sig] : [];
        let want = sig ? rules.signatureRelicChoices : chances.relicChoices;
        while (picks.length < want) {
            let r = relicPick(rules.relicTable[tier] ?? "standard",false,picks) ?? relicPick("standard",false,picks);
            if (!r) break;
            picks.push(r);
        }
        if (picks.length) list.push({kind: "relic", choices: shuffle(picks)});
    }
    let item = rollItemDrop(chances.treasure);
    if (item) list.push({kind: "item", name: item});
    return {at: null, enemy: enemy?.formal ?? "", tier, coins, list};
}
/**
 * Treasure meter: the win adds `gain` (by tier) + 0..treasureLuck. The meter is the % chance of an item drop; the item is
 * picked from itemDropPool among those whose value fits in the meter (weight × value, so pricier items lean in as it fills),
 * and the meter is cashed in (back to 0). Harder fights, luck and dry streaks all fill it. Returns a name or null.
 */
function rollItemDrop(gain) {
    treasure = (treasure ?? 0) + gain + randNum(0,balanceRules.drops.treasureLuck);
    if (randNum(1,100) > treasure) return null;
    // what fits in the meter, weighted by weight × value, so a fuller meter leans toward the pricier items
    let fits = Object.fromEntries(Object.entries(itemDropPool).filter(([name,d]) => items[name] && d.value <= treasure).map(([name,d]) => [name,d.weight*d.value]));
    if (Object.keys(fits).length == 0) return null; // not enough treasure for anything yet: it keeps building
    let name = lib.weight(fits);
    treasure = 0; // the meter is cashed in for this item
    return name;
}
/** The reward panel at the stop after a win (the first stop shown after the battle claims it). Its cards, relics and items
 *  use the same slots as shops and choose-a-card events (asp-1 / asp-main / asp-tag), shown straight away. */
function renderBattleRewards() {
    let panel = byId("battle-rewards");
    if (!panel) return;
    let r = battleRewards;
    if (r && r.at == null) r.at = curStopKey();
    if (!r || r.at != curStopKey()) { panel.innerHTML = ""; setShown(panel,false); return; }
    setShown(panel,true);
    panel.innerHTML = `<h2>Battle Rewards <span class="rw-tier rw-${r.tier}">${r.enemy} · ${r.tier}</span></h2>`;
    if (r.coins > 0) panel.insertAdjacentHTML("beforeend",`<p class="rw-coins">+${r.coins} Coda Coins</p>`);
    r.list.forEach((entry,i) => {
        let row = document.createElement("div");
        row.className = "event-flex rw-row"; // the shop's slot strip, so the cards look and layer exactly like a shop's
        panel.appendChild(row);
        if (entry.kind == "card") renderCardReward(row,entry,i);
        if (entry.kind == "relic") renderRelicReward(row,entry,i);
        if (entry.kind == "item" || entry.kind == "coupon") renderItemReward(row,entry,i);
    });
    if (r.list.length == 0) panel.insertAdjacentHTML("beforeend",`<p class="rw-none">No other drops.</p>`);
}
/** One reward slot like a shop slot: asp-1 > asp-main (+ asp-tag). Returns the asp-main. */
function rewardSlot(row,id,kind,tag) {
    let slot = document.createElement("div");
    slot.className = "asp-1";
    slot.innerHTML = `<div id="${id}-main" class="asp-main asp-${kind}"></div><div id="${id}-tag" class="asp-tag">${tag}</div>`;
    row.appendChild(slot);
    return slot.firstElementChild;
}
/** Marks the taken slot (Taken) and greys the rest, like the boss relic choice. */
function markRewardRow(row,takenIndex) {
    row.querySelectorAll(".asp-main").forEach((el,j) => {
        if (j == takenIndex) { el.classList.add("rw-taken"); byId(el.id.replace("-main","-tag")).innerHTML = "Taken"; } // an outline, not the shop's thick "chosen" border (it squeezed the card)
        else el.classList.add("sold");
    });
}
function renderCardReward(row,entry,i) {
    entry.offers.forEach((name,j) => {
        let card = structuredClone(shopcards[name] ?? cards[name]);
        card.effects ??= {};
        let el = rewardSlot(row,`rw-card-${i}-${j}`,"card",RARITY_NAMES[cardRarityOf(name)] ?? "");
        displayCard(el,card);
        setRarityGlow(el,cardRarityOf(name));
        if (entry.taken || entry.skipped) return;
        el.addEventListener("click",() => {
            if (!addToDeck("p1",structuredClone(card),["setcard"])) { invspecial.innerHTML = "YOU CAN'T TAKE THIS CARD (UNIQUE)"; return; }
            entry.taken = name;
            entry.takenIndex = j;
            renderBattleRewards();
            updateAdventureScreen();
        });
    });
    if (entry.taken) { markRewardRow(row,entry.takenIndex ?? entry.offers.indexOf(entry.taken)); return; }
    if (entry.skipped) { markRewardRow(row,-1); return; }
    let actions = document.createElement("div");
    actions.className = "rw-actions";
    row.appendChild(actions);
    let skip = document.createElement("button");
    skip.type = "button"; skip.textContent = "Skip card";
    skip.addEventListener("click",() => { entry.skipped = true; renderBattleRewards(); });
    actions.appendChild(skip);
    if (entry.free > 0 || entry.rerolls > 0) {
        let rules = balanceRules.drops;
        let label = entry.free > 0 ? "free: Quincy's Orb" : p1.couponRerolls > 0 ? "free: Reroll Coupon" : `${rules.cardRerollCost} coda coins`;
        let rr = document.createElement("button");
        rr.type = "button"; rr.textContent = `Reroll (${label})`;
        rr.addEventListener("click",() => {
            if (entry.free > 0) entry.free -= 1;
            else {
                if (!spendCouponReroll()) {
                    if (!canPay(rules.cardRerollCost)) return;
                    p1.coins -= rules.cardRerollCost;
                }
                entry.rerolls -= 1;
            }
            unlockCounters.total_rerolls += 1;
            if (unlockCounters.total_rerolls >= INSATIABLE_REROLLS) addUnlock("a2");
            entry.offers = rollCardOffers(battleRewards.tier,entry.offers);
            renderBattleRewards();
            updateAdventureScreen();
        });
        actions.appendChild(rr);
    }
}
function renderRelicReward(row,entry,i) {
    entry.choices.forEach((name,j) => {
        if (!relics[name]) return;
        let owned = Object.hasOwn(p1.relics,name) && entry.taken != name;
        let el = rewardSlot(row,`rw-relic-${i}-${j}`,"relic",owned ? "Owned" : RARITY_NAMES[relics[name].rarity] ?? "");
        displayRelic(el,structuredClone(relics[name]));
        setRarityGlow(el,relics[name].rarity);
        if (owned) el.classList.add("sold");
        if (entry.taken || owned) return;
        el.addEventListener("click",() => {
            addRelic("p1",name);
            entry.taken = name;
            renderBattleRewards();
            updateAdventureScreen();
        });
    });
    if (entry.taken) markRewardRow(row,entry.choices.indexOf(entry.taken));
}
function renderItemReward(row,entry,i) {
    let item = items[entry.name];
    if (!item) return;
    let el = rewardSlot(row,`rw-item-${i}`,"relic",item.coupon ? "Coupon" : item.consumable ? "Potion" : "Item");
    displayItem(el,structuredClone(item));
    if (entry.taken) { markRewardRow(row,0); return; }
    el.addEventListener("click",() => {
        addItem("p1",entry.name,1);
        entry.taken = true;
        renderBattleRewards();
        updateAdventureScreen();
    });
}
// -- BOSS RELIC CHOICE (Phase 5) --
/** A free relic slot: `include` (a boss's signature relic) if given and not owned, otherwise a pick from the table. */
function fillChoiceRelicSlot(element,data,picked,include = null) {
    element.classList.remove("hide","sold","chosen");
    let name = include && !Object.hasOwn(p1.relics,include) && !picked.includes(include) ? include : relicPick(tryAccess(data,"relicloottable","boss"),false,picked);
    if (!name) { element.classList.add("hide"); element.removeAttribute("data-relic"); setRarityGlow(element,null); return; }
    picked.push(name);
    element.setAttribute("data-relic",name);
    element.removeAttribute("data-cost");
    byId(element.id.replace("-main","-tag")).innerHTML = `${RARITY_NAMES[relics[name].rarity] ?? ""} · Free`;
    displayRelic(element,structuredClone(relics[name]));
    setRarityGlow(element,relics[name].rarity);
}
/** This stop, unique across stages (the index alone repeats: DJ Neon's and Lord K's victories can share one). */
function curStopKey() {
    return `${curlocationpart}.${curlocationstage}.${curlocationindex}`;
}
function takeChoiceRelic(element) {
    if (relicChosenAt == curStopKey()) return false; // one per boss
    let name = element.getAttribute("data-relic");
    if (!name || Object.hasOwn(p1.relics,name)) return false;
    addRelic("p1",name);
    relicChosenAt = curStopKey();
    eventSlots("relic").forEach((el) => {
        if (el == element) { byId(el.id.replace("-main","-tag")).innerHTML = "Taken"; el.classList.add("chosen"); }
        else el.classList.add("sold");
    });
    updateAdventureScreen();
    return true;
}
/** Quincy's Orb: how many free rerolls you get at each place that lets you reroll (0 without it). */
function quincyFreeRerolls() {
    return p1.relics?.quincyorb ? Math.max(1, p1.relics.quincyorb.attr ?? 1) : 0;
}
function shopFreeRerollReady() {
    return quincyFreeRerolls() > 0 && shopFreeRerollAt != curStopKey();
}
function showShopReroll() {
    let btn = byId("reroll");
    let free = shopFreeRerollReady();
    btn.innerHTML = free ? "Reroll shop (free: Quincy's Orb)" : (p1.couponRerolls > 0 ? "Reroll shop (free: Reroll Coupon)" : `Reroll shop (${SHOP_REROLL_COST} coda coins)`);
    setShown(btn,free || shopRerollAt != curStopKey());
}
/** One reroll per shop: new cards/relics in the slots you didn't buy. */
function rerollShop() {
    if (shopFreeRerollReady()) { // Quincy's Orb: one extra free reroll per shop, used first
        shopFreeRerollAt = curStopKey();
    } else {
        if (shopRerollAt == curStopKey()) return false;
        if (!spendCouponReroll()) { // a Reroll Coupon makes the paid reroll free
            if (!canPay(SHOP_REROLL_COST)) return false;
            p1.coins -= SHOP_REROLL_COST;
        }
        shopRerollAt = curStopKey();
    }
    unlockCounters.total_rerolls += 1;
    if (unlockCounters.total_rerolls >= INSATIABLE_REROLLS) addUnlock("a2");
    let cardsKept = shopCardSlots().filter((el) => el.hasAttribute("data-sold")).map((el) => shopOffers[el.id]?.name).filter(Boolean);
    let relicsKept = eventSlots("relic").filter((el) => el.hasAttribute("data-sold")).map((el) => el.getAttribute("data-relic")).filter(Boolean);
    if (Object.hasOwn(curspecials,"buycard")) {
        let picked = [...cardsKept];
        shopCardSlots().filter((el) => !el.hasAttribute("data-sold")).forEach((el) => fillShopCardSlot(el,curspecials.buycard,picked));
    }
    if (Object.hasOwn(curspecials,"buyrelic")) {
        let picked = [...relicsKept];
        let unsold = eventSlots("relic").filter((el) => !el.hasAttribute("data-sold"));
        let onOffer = unsold.map((el) => el.getAttribute("data-relic")).filter(Boolean); // a reroll brings different relics when it can
        unsold.forEach((el) => fillShopRelicSlot(el,curspecials.buyrelic,picked,onOffer));
    }
    showShopReroll();
    updateAdventureScreen();
    return true;
}
function removalCost() {
    return REMOVAL_BASE_COST + REMOVAL_STEP*(p1.removals ?? 0);
}
function canRemove(key) {
    let card = p1.deck[key];
    return card && Object.keys(p1.deck).length > 1 && card.name != DINO;
}
function removeFromDeckForCoins(key) {
    let free = readyCoupon()?.removal; // Removal Coupon: free, and the next removal's price doesn't go up
    let cost = free ? 0 : removalCost();
    if (!canRemove(key)) { invspecial.innerHTML = Object.keys(p1.deck).length <= 1 ? "ONLY ONE CARD LEFT" : "THIS CARD CAN'T BE REMOVED"; return false; }
    if (!canPay(cost)) { invspecial.innerHTML = `INSUFFICIENT FUNDS, NEED ${cost}`; return false; }
    p1.coins -= cost;
    if (free) spendReadyCoupon("removal");
    else p1.removals = (p1.removals ?? 0) + 1;
    let name = p1.deck[key].formal;
    delete p1.deck[key];
    invspecial.innerHTML = `${name} REMOVED (${cost} coins). Next removal: ${removalCost()}.`;
    refreshShopServices();
    updateAdventureScreen();
    return true;
}
/** Shop upgrade (Phase 5): the card's next upgrade (or a choice, if it forks) at its listed cost + SHOP_UPGRADE_MARKUP. */
const SHOP_UPGRADE_MARKUP = 30;
function upgradeForCoins(key) {
    return offerUpgrade(p1.deck[key],(node) => node.cost + SHOP_UPGRADE_MARKUP,payShop);
}
/** The shop's backpack services/** The shop's backpack services, as option cards next to "Open Shop" (click one, then click a card in your backpack). */
function addShopServices() {
    byId("shop-services")?.remove(); // never twice
    let wrap = specialEvent.createWrapper("shopservices");
    wrap.id = "shop-services";
    refreshShopServices(wrap);
}
function refreshShopServices(wrap = byId("shop-services")) {
    if (!wrap) return;
    wrap.innerHTML = "";
    let up = specialEvent.addOption(`<h2>Upgrade a Card</h2><p>Click a card in your backpack: its next upgrade, for its upgrade price + ${SHOP_UPGRADE_MARKUP}.</p>`,"shopupgrade","focus-special",wrap);
    let rm = specialEvent.addOption(`<h2>Remove a Card</h2><p>Click a card in your backpack to remove it for ${removalCost()} coins (+${REMOVAL_STEP} each time).</p>`,"shopremove","focus-special",wrap);
    [up,rm].forEach((o) => o.classList.toggle("focused", focusedSpecial == o.getAttribute("data-choice")));
}
/** Fills one shop card slot (Phase 5): a fresh copy, rolled stats, price. `picked` = names already in this shop. */
// -- CARD PACKS (Jamodar's Cards): buy 1 of the packs on offer, open it, keep 1 of its cards --
/** Packs a Card Packs stop can sell: not obtainable:false, and with at least one card this run can get. */
function sellablePacks() {
    return Object.keys(cardPacks).filter((k) => cardPacks[k].obtainable != false
        && Object.keys(cardPackLootTables[k] ?? {}).some((n) => lootAllowed(n) && !ownsUnique(n)));
}
/** The cards in an opened pack: balanceRules.cardPacks.choices names, one of each guaranteed type the pack has, no repeats. */
function packChoices(pack) {
    let rules = balanceRules.cardPacks;
    let open = Object.fromEntries(Object.entries(cardPackLootTables[pack] ?? {}).filter(([n]) => lootAllowed(n) && !ownsUnique(n)));
    let out = [];
    let take = (test) => {
        let pool = Object.fromEntries(Object.entries(open).filter(([n]) => !out.includes(n) && test(cards[n])));
        if (Object.keys(pool).length == 0) return false;
        out.push(lib.weight(pool));
        return true;
    };
    rules.guaranteed.forEach((type) => take((c) => c.type == type));
    while (out.length < rules.choices && take(() => true));
    return shuffle(out);
}
function renderCardPackShop(data) {
    if (cardPack?.at == curStopKey()) { renderPackChoices(); return; } // already bought here
    let packs = sample(sellablePacks(),data?.packs ?? 2);
    if (packs.length == 0) { buildShopSlots("card",0); emtitle.innerHTML = "Card Packs: sold out"; return; }
    buildShopSlots("card",packs.length).forEach((element,i) => {
        let pack = cardPacks[packs[i]];
        element.setAttribute("data-pack",packs[i]);
        element.classList.add("pack-slot");
        element.innerHTML = `<span class="pack-name">${pack.formal ?? packs[i]}</span><img class="pack-art" src="${pack.img}" alt="${pack.formal ?? packs[i]}" onerror="this.remove()">`;
        byId(element.id.replace("-main","-tag")).innerHTML = `${pack.cost} Coda Coins`;
    });
}
function buyCardPack(element) {
    if (cardPack?.at == curStopKey()) return false; // one pack per stop
    let name = element.getAttribute("data-pack");
    let cost = couponPrice(cardPacks[name]?.cost ?? 0);
    if (!canPay(cost)) return false; // like the other shop slots: nothing happens without the coins
    p1.coins -= cost;
    spendReadyCoupon("discount");
    cardPack = {at: curStopKey(), pack: name, offers: packChoices(name), picked: null};
    renderPackChoices();
    updateAdventureScreen();
    return true;
}
/** The opened pack's cards in the shop slots; after a pick, the kept card is marked and the rest greyed out. */
function renderPackChoices() {
    emtitle.innerHTML = `${cardPacks[cardPack.pack]?.formal ?? "Card Pack"}: keep 1`;
    buildShopSlots("card",cardPack.offers.length).forEach((element,i) => {
        let name = cardPack.offers[i];
        let card = structuredClone(shopcards[name] ?? cards[name]);
        card.effects ??= {};
        shopOffers[element.id] = card;
        displayCard(element,card);
        setRarityGlow(element,cardRarityOf(name));
        element.setAttribute("data-card",name);
        byId(element.id.replace("-main","-tag")).innerHTML = cardPack.picked == null ? `${cards[name]?.type ?? ""}` : (cardPack.picked == i ? "Kept" : "");
        if (cardPack.picked != null) {
            if (cardPack.picked == i) element.classList.add("chosen");
            else element.classList.add("sold");
        }
    });
}
function pickPackCard(element) {
    if (!cardPack || cardPack.at != curStopKey() || cardPack.picked != null) return false;
    let offer = shopOffers[element.id];
    if (!offer) return false;
    addToDeck("p1",structuredClone(offer),["setcard"]);
    cardPack.picked = shopCardSlots().indexOf(element);
    renderPackChoices();
    updateAdventureScreen();
    return true;
}
function fillShopCardSlot(element,data,picked) {
    let tempLootTable = cardTable(data?.cardloottable) ? data.cardloottable : "standard";
    // its own copy: the stat rolls below used to change the shared shopcards template for the rest of the run
    let card = structuredClone(shopcards[lootPick(tempLootTable,picked)]);
    picked.push(card.name); // nothing twice in one shop
    let chance = randNum(1,10);
    if (chance >= 6) { // 50% chance of getting stat buff
        let chance2 = randNum(1,10);
        if (chance2 > 0) { // guaranteed to increase stats by 1-1.4x
            if (Object.hasOwn(card,"atk")) {
                card.atk *= randNum(10,14)/10;
                card.atk = Math.round(card.atk);
            }
            if (Object.hasOwn(card,"heal")) {
                card.heal *= randNum(10,14)/10;
                card.heal = Math.round(card.heal);
            }
        } 
        if (chance2 > 4) { // 60% chance of decreasing cooldown from 1-2
            let prevcool = card.cool;
            card.cool -= randNum(1,2);
            if (card.cool < 1 && prevcool != 0) {
                card.cool = 1;
            }
            card.hp *= randNum(10,14)/10; // further applies buff
            card.hp = Math.round(card.hp);
        }
        if (chance2 > 7) { // 30% chance of decreasing mana use
            let prevuse = card.manause;
            if (card.manause >= 1) {
                card.manause -= randNum(1,3)/2;
            }
            // ensures manause stays above 0.5 (cannot make below)
            if (prevuse >= 0.5 && card.manause < 0.5) {
                card.manause = 0.5;
            }
        }
    }
    element.setAttribute("data-card",card.name);
    let cost = cardPrice(card); // Phase 5: by rarity tier, ±10%
    element.setAttribute("data-cost",cost);
    
    byId(element.getAttribute("id").replace("-main","-tag")).innerHTML = `${RARITY_NAMES[cardRarityOf(card.name)]} · ${cost} Coda Coins`;
    displayCard(element,card);
    setRarityGlow(element,cardRarityOf(card.name));
    shopOffers[element.id] = card;
    element.removeAttribute("data-sold");
    element.classList.remove("sold","chosen");
    element.classList.add("tile-bordered"); // shop card slots keep their 1px border
    byId(element.id+"-cardwrapper")?.classList.remove("selected","used","chosen");
}
// -- UPGRADE PATHS (Phase 5) --
// card.upgrades is either the classic list {1: …, 2: …} (each number requires the one before) or named upgrades with
// optional `requires` (key or list) and `excludes` (key or list), for cards that fork. card.level = upgrades taken;
// card.upgradesTaken = which. The default path (?level=N) is the first available upgrade in listed order at each step.
function upgradeKeys(card) {
    return Object.keys(card?.upgrades ?? {});
}
function asList(v) {
    return v == null ? [] : [].concat(v).map(String);
}
function upgradeRequires(card,key) {
    let node = card.upgrades[key];
    if (node.requires != null) return asList(node.requires);
    let n = Number(key);
    return Number.isInteger(n) && n > 1 && Object.hasOwn(card.upgrades,String(n-1)) ? [String(n-1)] : [];
}
/** Upgrades this card has taken (older cards only stored a level: rebuilt along the default path). */
function upgradesTaken(card) {
    if (!card.upgradesTaken) {
        let taken = [];
        for (let i = 0; i < (card.level ?? 0); i++) {
            let next = upgradeKeys(card).find((k) => !taken.includes(k) && isAvailable(card,k,taken));
            if (!next) break;
            taken.push(next);
        }
        card.upgradesTaken = taken;
    }
    return card.upgradesTaken;
}
function isAvailable(card,key,taken = upgradesTaken(card)) {
    if (taken.includes(key)) return false;
    let node = card.upgrades[key];
    if (!upgradeRequires(card,key).every((r) => taken.includes(r))) return false;
    if (asList(node.excludes).some((x) => taken.includes(x))) return false;
    if (taken.some((t) => asList(card.upgrades[t]?.excludes).includes(key))) return false; // excluded by something you took
    return true;
}
/** True if a branch you already took rules this upgrade out (for display). */
function isLockedOut(card,key) {
    let taken = upgradesTaken(card);
    return asList(card.upgrades[key].excludes).some((x) => taken.includes(x)) || taken.some((t) => asList(card.upgrades[t]?.excludes).includes(key));
}
function availableUpgrades(card) {
    return upgradeKeys(card).filter((k) => isAvailable(card,k));
}
function hasUpgrade(card,key) {
    return upgradesTaken(card).includes(String(key));
}
/**
 * An upgrade's stat changes as [path, value] pairs. `stats` is shaped like the card: {atk: 5, grow: {atk: 2}} gives
 * [["atk",5],["grow.atk",2]]. Arrays are values (stat: [40,-5] adds slot by slot). The old [["atk",5]] list still works.
 */
function upgradeStatList(stats,prefix = "") {
    if (Array.isArray(stats)) return stats;
    return Object.entries(stats ?? {}).flatMap(([key,value]) =>
        (value && typeof value == "object" && !Array.isArray(value)) ? upgradeStatList(value,prefix+key+".") : [[prefix+key,value]]);
}
/** Takes one upgrade: its stat changes, level +1. */
function takeUpgrade(card,key) {
    let node = card.upgrades[key];
    upgradesTaken(card).push(String(key));
    card.level = card.upgradesTaken.length;
    upgradeStatList(node.stats).forEach(([attr,value]) => { // "grow.atk" reaches into card.grow
        let path = attr.split(".");
        let last = path.pop();
        let holder = path.reduce((o,k) => (o[k] ??= {}),card);
        holder[last] = lib.enhUpgrade(holder[last],value);
    });
    return node;
}
/** ?level=N: N upgrades along the default path. */
function levelUpDefault(card,levels) {
    if (!card.upgrades) return card;
    upgradesTaken(card);
    for (let i = 0; i < Number(levels); i++) {
        let next = availableUpgrades(card)[0];
        if (!next) break;
        takeUpgrade(card,next);
    }
    return card;
}
/** ?upgrades=a,b: these exact upgrades, in order (skips any that aren't available). */
function takeUpgradeList(card,list) {
    if (!card.upgrades) return card;
    upgradesTaken(card);
    String(list).split(",").map((k) => k.trim()).forEach((k) => { if (card.upgrades[k] && isAvailable(card,k)) takeUpgrade(card,k); });
    return card;
}
/**
 * Upgrading from the backpack (Uncle Rictor, Jamodar, the pedestal, shops). One available upgrade: bought straight away.
 * Several (a fork): a chooser appears in the backpack message line. price(node) -> cost; pay(cost) -> true if paid.
 */
function offerUpgrade(card,price,pay,onDone) {
    if (!card?.upgrades || upgradeKeys(card).length == 0) { invspecial.innerHTML = "THIS CARD HAS NO UPGRADES"; return false; }
    if (readyCoupon()?.upgrade) { // Upgrade Coupon: this upgrade is free
        let done = onDone;
        price = () => 0;
        onDone = (node) => { spendReadyCoupon("upgrade"); done?.(node); };
    }
    let options = availableUpgrades(card);
    if (options.length == 0) { invspecial.innerHTML = "CARD IS AT MAX LEVEL"; return false; }
    let buy = (key) => {
        let node = card.upgrades[key];
        let cost = price(node);
        if (!pay(cost)) { invspecial.innerHTML = `INSUFFICIENT FUNDS, NEED ${cost}`; return false; }
        takeUpgrade(card,key);
        invspecial.innerHTML = `${card.formal} UPGRADED: ${node.name ?? "Level "+card.level}${cost ? ` (${cost} coins)` : ""}`;
        onDone?.(node);
        updateAdventureScreen();
        return true;
    };
    if (options.length == 1) return buy(options[0]);
    invspecial.innerHTML = `Choose an upgrade for ${card.formal}: ` + options.map((k) =>
        `<button type="button" class="upgrade-pick" data-key="${k}" title="${(card.upgrades[k].desc ?? "").replace(/"/g,"&quot;")}">${card.upgrades[k].name ?? k} (${price(card.upgrades[k])})</button>`).join(" ");
    invspecial.querySelectorAll(".upgrade-pick").forEach((b) => b.addEventListener("click",() => buy(b.getAttribute("data-key"))));
    return "choosing";
}
function payStrict(cost) {
    if (p1.coins < cost) return false;
    p1.coins -= cost;
    return true;
}
function payShop(cost) {
    if (!canPay(cost)) return false; // Greg may go into debt
    p1.coins -= cost;
    return true;
}
// -- UNIQUE RELICS (Phase 5) --
/**
 * A weighted relic pick that leaves out relics you own (and names in `exclude`). null if nothing is left.
 * Relic tables are plain weights like card tables (higher = more common): see relicTableWeights.
 */
function relicPick(tableName,_unused = null,exclude = []) {
    let table = relicTableWeights(tableName);
    let filtered = {};
    Object.keys(table).forEach((k) => {
        if (!Object.hasOwn(p1.relics,k) && !exclude.includes(k) && relics[k] && table[k] > 0) filtered[k] = table[k];
    });
    if (Object.keys(filtered).length == 0) return null;
    return lib.weight(filtered);
}
/** A relic table as {name: weight}: `true` entries take the weight for the relic's rarity (balanceRules.relicWeights), numbers stay. */
function relicTableWeights(tableName) {
    let table = relicLootTables[tableName] ?? relicLootTables.standard;
    return Object.fromEntries(Object.entries(table).map(([k,w]) => [k, w === true ? balanceRules.relicWeights[relics[k]?.rarity ?? 3] ?? 0 : w]));
}
// -- UNIQUE + LOOT (Phase 4.14c) --
/** True if `name` is a Unique card and p1 already has it in their deck. */
function ownsUnique(name) {
    let def = cards[name];
    return !!def?.unique && Object.values(p1.deck).some((c) => c.name == name);
}
/** A weighted pick from a card loot table, leaving out Unique cards you own (and any names in `exclude`). */
/** Can this card drop at all this run? Unlock gates, and the card's own `lootrequires` (meetsCondition keys, e.g. {character: "cheesedino"}). */
function lootAllowed(name) {
    if (!cards[name]) return false; // a table entry whose card was removed (it used to crash whoever drew it)
    if (cards[name].obtainable === false) return false; // unfinished or spawn-only cards (Bean Can, unbuilt bean machines)
    return !isLocked("cards",name) && meetsCondition(cards[name]?.lootrequires);
}
/**
 * A card loot table by name: cardLootTables first, then cardPackLootTables, so an event can use a pack's table
 * (cardloottable: "chaos"). A list of names is merged into one table (weights added), e.g. ["standard","industrial"].
 * @returns {Object|null} null when no name matches
 */
function cardTable(names) {
    let list = (Array.isArray(names) ? names : [names]).map((n) => cardLootTables[n] ?? cardPackLootTables[n]).filter(Boolean);
    if (list.length == 0) return null;
    if (list.length == 1) return list[0];
    let merged = {};
    list.forEach((t) => Object.entries(t).forEach(([k,w]) => { merged[k] = (merged[k] ?? 0) + w; }));
    return merged;
}
function lootPick(tableName,exclude = []) {
    let table = cardTable(tableName) ?? cardLootTables.standard;
    let allowed = Object.fromEntries(Object.entries(table).filter(([k]) => lootAllowed(k)));
    let filtered = Object.fromEntries(Object.entries(allowed).filter(([k]) => !ownsUnique(k) && !exclude.includes(k)));
    // out of new picks: repeat an allowed card rather than hand out one this run can't have
    return lib.weight(Object.keys(filtered).length ? filtered : Object.keys(allowed).length ? allowed : Object.fromEntries(Object.entries(table).filter(([k]) => cards[k])));
}
// -- GROWERS (Phase 4.14b) --
// grow: {atk, hp, max}: at the start of its side's turn the card gains atk and max hp (healed too), up to max times. Kept after attacking.
function growCards(side) {
    grid(side).forEach((c) => {
        if (!c.grow || (c.growth ?? 0) >= c.grow.max) return;
        growOnce(c);
    });
}
function growOnce(c) {
    c.growth = (c.growth ?? 0) + 1;
    addStatMod(c,"atk",{add: c.grow.atk, source: "grow"});
    growHp(c,c.grow.hp);
}
// -- REACH, TAUNT, CENTER SPLASH (Phase 4.14) --
// reach "pierce": hits its target and the card behind it, so it can't target the last card, unless it's the only one (default: front-most valid).
// reach "backhalf": only the back half of the line (default: the last card). Positions count non-action cards only.
const REACH_TEXT = {pierce: "not the last card", backhalf: "back half only"};
function reachPool(side) {
    return grid(side).filter((c) => c.type != "Action" && targetable(c,"Attack"));
}
function reachTargets(card,side) {
    let line = reachPool(side);
    if (card.reach == "pierce") return line.length == 1 ? line : line.slice(0,-1); // a lone card is fair game (nothing to pierce into)
    if (card.reach == "backhalf") return line.slice(Math.floor(line.length/2));
    return line;
}
function reachDefault(card,side) {
    let valid = reachTargets(card,side);
    if (valid.length == 0) return null;
    if (card.reach == "backhalf") return valid[valid.length-1];
    return valid.find((c) => c.taunt) ?? valid.find((c) => c.exposed) ?? valid[0];
}
/** Mortar splash share: 60% at the exact middle of the line, down to 25% at the ends. */
function centerSplashPct(i,len) {
    let mid = (len-1)/2;
    let centrality = mid == 0 ? 1 : 1 - Math.abs(i-mid)/mid;
    return 0.25 + 0.35*centrality;
}
/** Hovering one of your reach cards outlines the enemy cards it can hit. */
function showReach(card,on) {
    let valid = on ? reachTargets(card,"p2") : [];
    grid("p2").forEach((c,i) => byId("o"+(i+1))?.classList.toggle("reach-target",valid.includes(c)));
}
// -- DEFENSIVE KEYWORDS (Phase 4.11) --
// Card stats, on either side. They act in damageCard, so every hit from a card counts (main, splash, bash, pierce, overflow);
// direct hp damage (burn, poison, bleed, Tesla's zap) ignores them.
// armor N: each hit loses N (can reach 0). shield N: the first N hits each round are blocked. thorns N: an attacker takes N.
function shieldLeft(card) {
    return card.shieldLeft ?? card.shield ?? 0;
}
/** Damage a hit of `damage` would do to `card` after its armor and shield (for the enemy AI). */
function hitAfterKeywords(card,damage) {
    if (shieldLeft(card) > 0) return 0;
    return Math.max(0, damage - (card.armor ?? 0));
}
/** Thorns: the attacking card takes the target's thorns as direct damage. */
function applyThorns(attacker,attacked,attackerSide) {
    if (!attacked.thorns || !grid(attackerSide).includes(attacker)) return;
    attacker.hp -= attacked.thorns;
    let el = byId((attackerSide == "p1" ? "c" : "o")+(grid(attackerSide).indexOf(attacker)+1));
    if (el) indicators(getPosition(el),`-${attacked.thorns}`,"damage");
}
// -- SWAPPING (Phase 4.3) --
/** Mana for this player's next draw: balanceRules.draw.cost, less firstDrawDiscount for the first draw of the turn,
 *  less the Lightning Bean's attr (p1), never under minCost. */
function drawCost(player) {
    let rules = balanceRules.draw;
    let plr = Game[player];
    let cost = rules.cost;
    if (!(plr.drawsThisTurn > 0)) cost -= rules.firstDrawDiscount;
    if (player == "p1" && plr.relics?.lightningbean) cost -= plr.relics.lightningbean.attr ?? 1;
    return Math.max(rules.minCost, cost);
}
/** Pays for one draw and counts it toward this turn's draws. */
function payDraw(player) {
    Game[player].mana -= drawCost(player);
    Game[player].drawsThisTurn = (Game[player].drawsThisTurn ?? 0) + 1;
}
const SWAP_COST = 1;
/** Mana for one swap: SWAP_COST, more while you carry the Rock Charm (stone is slow to move). */
function swapCost(player) {
    return SWAP_COST + (player == "p1" && p1.relics?.rockcharm ? balanceRules.rockCharm.swapExtraMana : 0);
}
/** Swaps two cards on a side's grid for swapCost(player) mana. Both can't act until that side's next turn. */
function swapCards(player,a,b) {
    let plr = Game[player];
    let cost = swapCost(player);
    if (!a || !b || a == b) return false;
    if (plr.mana < cost) {
        showEventText(`Swapping costs ${cost} mana!`,"danger");
        return false;
    }
    let cards = grid(player);
    let ia = cards.indexOf(a);
    let ib = cards.indexOf(b);
    if (ia < 0 || ib < 0) return false;
    cards[ia] = b;
    cards[ib] = a;
    advanceOff = true; // swapping never triggers Advance (it would be farmable with mana)
    setGridOrder(player,cards);
    advanceOff = false;
    plr.mana -= cost;
    a.moved = true;
    b.moved = true;
    return true;
}
function clearGrid(player) {
    Game[player].inventory = {};
    Game[player].order = [];
}
/**
 * The only place a grid card dies. Handles the guarded revive, Diamond Foil's 1/4 chance to lose
 * the card from the deck, and the flagship custom mode. Attacker-specific on-kill effects
 * (Soul Keeper, Bloodstained Spear) stay in damageCard because they need the attacking card.
 * @param {"p1" | "p2"} owner whose card died
 * @returns {Boolean} true if the card was removed, false if it was revived
 */
function killCard(card,owner,killer = null) { // killer: the attacking card, when an attack did it
    let plr = Game[owner];
    if (CARD_ABILITIES[card.name]?.preventDeath?.(card,owner)) return false; // Prism Beacon
    if (card.cardmods?.includes("diamondfoil") && randNum(1,4) == 4 && card.name != DINO) {
        // diamond foil cards have 1/4 chance of getting deleted after dying
        delete plr.deck[card.source];
    }
    if (tryAccess(card.effects,"guarded") != false) {
        delete card.effects["guarded"];
        card.hp = 30;
        return false;
    }
    if (owner == "p1" && runRelicHooks("onCardDeath",card).includes(true)) return false; // R-14: e.g. Grandfather Oak
    if (owner == "p2") {
        p1.killsThisTurn = (p1.killsThisTurn ?? 0) + 1; // enemy cards destroyed this turn (Glowrock); reset when your turn starts
        runRelicHooks("onEnemyKilled",card); // Fractured Bone Mask
    }
    // every real death runs it (attacks, burn/bleed/poison, decay, boss abilities...), not when Guarded or a relic saved it
    let other = owner == "p1" ? "p2" : "p1";
    if (card.dying) return false; // already on its way out: onKilled placing a card (Wrath) re-runs update -> reapDeadCards
    card.dying = true;
    CARD_ABILITIES[card.name]?.onKilled?.(card,killer,{user: Game[other], opponent: plr, strmain: other, stropp: owner});
    chainLightning(card,owner);
    spreadAmefire(card,owner); // Enchanted Bean: needs the neighbours, so before it leaves the grid
    removeFromGrid(owner,card);
    if (owner == "p1" && card.name == DINO) dinoDied();
    if (currentmode == "Custom" && customtype == "flagship" && owner == "p1") {
        plr.health = -100;
    }
    return true;
}
/**
 * Attacker's strength, then defender's block and defense. Shared by card hits (damageCard) and direct hits on a player.
 * Uses up block and the defense charge as a side effect.
 * @returns {Number} damage left after mitigation
 */
function applyMitigation(user,opponent,damage,opts = {}) { // opts.ignoreBlock: unblockable hits (Ray Gun) skip the block effect
    // Horned Ember Melon: hits on you (not on your cards: damageCard passes opts.card) do triple damage
    if (opponent == p1 && p1.emberMelon && !opts.card) damage = Math.round(damage*balanceRules.emberMelon.damageTakenMult);
    if (arrHas(Object.keys(user.effects),"strength")) {
        let key = arrFirst(Object.keys(user.effects),"strength");
        let effect = user.effects[key].attr;
        let mult = effect.multiplier;
        damage *= (100+mult)/100;
        damage = Math.round(damage);
    }
    if (arrHas(Object.keys(opponent.effects),"block") && !opts.ignoreBlock) {
        let key = arrFirst(Object.keys(opponent.effects),"block");
        let effect = opponent.effects[key].attr;
        let block = effect.block;
        let damage_diff = damage;
        effect.block -= damage;
        damage -= block;
        if (damage <= 0) {
            damage = 0;
        }
        damage_diff -= damage;
        showEventText(`${damage_diff} damage blocked!`,"block");
        if (effect.block <= 0) {
            delete opponent.effects[key];
        }
    }
    if (arrHas(Object.keys(opponent.effects),"defense")) {
        let key = arrFirst(Object.keys(opponent.effects),"defense");
        let effect = opponent.effects[key].attr;
        let mult = effect.multiplier;
        let defended = effect.defended;
        if (!defended) {
            effect.defended = true;
            damage = 0;
            showEventText("ATTACK DEFENDED!","block");
        } else {
            damage *= (100-mult)/100;
            damage = Math.round(damage);
        }
    }
    return damage;
}
/**
 * 
 * @param {Card} card The card that deals damage
 * @param {Card} attacked The card that is attacked
 * @param {Number} damage The damage dealt
 * @param {"p1" | "p2"} stropp The player who was the victim
 * @param {"p1" | "p2"} strmain The player who dealt the damage
 * @param {{overflow?: Boolean}} opts overflow: this is a main hit, so a card with `overflow` carries its excess (Phase 4.10)
 */
function damageCard(card,attacked,damage,stropp,strmain,opts = {}) {
    if (attacked == null || attacked == undefined) {
        return false;
    }
    let user = Game[strmain];
    let opponent = Game[stropp];
    if (tryAccess(Game,stropp) == false) {
        return false;
    }
    let predamagehp = attacked.hp;
    if (card.sound != undefined) {
        playAudio("sounds/"+card.sound);
    } else {
        playAudio("sounds/sword.mp3");
    }
    let unblockable = card.unblockable == true; // Ray Gun: ignores phased, armor (both kinds) and block
    if (Object.hasOwn(attacked.effects ?? {},"phased") && damage > 0 && !unblockable) return 0; // Phased: immune to damage
    if (shieldLeft(attacked) > 0 && damage > 0) {
        attacked.shieldLeft = shieldLeft(attacked) - 1;
        if (attacked.shieldLeft === 0) {
            resetShield(attacked);
        }
        showEventText(`${attacked.formal}'s shield blocked the hit!`,"block");
        applyThorns(card,attacked,strmain);
        update();
        return 0;
    }
    if (Object.hasOwn(card.effects,"predicted")) {
        // parried: the hit is undone and the attacker takes s × damage (used to crash: arrFirst on an object)
        let pattr = card.effects.predicted.attr;
        attacked.hp += damage;
        card.hp -= Math.round(pattr.s*damage);
        let parrier = pattr.parrier ? objectToArray(Game[stropp].inventory).find((c) => c.uid == pattr.parrier) : null;
        if (parrier && pattr.healOnParry) heal(parrier,pattr.healOnParry,stropp);
        if (parrier && parrier.level >= 1 && !(parrier.shieldLeft > 0)) { // L1 Guard Up: Shield 1 until its owner's next turn
            parrier.shieldLeft = 1;
            parrier.parryShield = true;
        }
        if (pattr.stunOnParry) addEffect(card,"stunned",{s:1,t:1}); // L2 Radiance
        showEventText("Parried!","block");
    }
    let hitCtx = {user, opponent, strmain, stropp};
    CARD_ABILITIES[attacked.name]?.beforeDamaged?.(attacked,card,damage,hitCtx);
    let isProtector = (c) => c.subtypes?.includes("protector"); // some cards (Stone Wall) have no subtypes
    if (tryAccess(Game,stropp) != false && grid(stropp).some(isProtector) && Object.keys(tryAccess(opponent,"relics",{})).includes("divineshield")) {
        let protector = grid(stropp).filter((c) => c != attacked && isProtector(c)).pop();
        if (protector) {
            protector.hp -= damage;
            // the protector soaks the hit; only what it couldn't take (it died) carries through to the target
            // (it used to heal the target for half the hit instead)
            damage = protector.hp < 0 ? -protector.hp : 0;
            showEventText("Divine Shield - Damage Redirected!","block");
        }
        
    }
    // PLAYER EFFECT INTERVENTION
    damage = applyMitigation(user,opponent,damage,{ignoreBlock: unblockable, card: true});
    // G4: brittle = +25% damage taken per scale
    if (tryAccess(attacked.effects,"brittle")) {
        damage = Math.round(damage*(1+0.25*attacked.effects.brittle.attr.s));
    }
    if (attacked.armor && damage > 0 && !unblockable) {
        damage = Math.max(0, damage - attacked.armor);
    }
    // CARD INTERVENTIONS
    // cards next to the one being hit can step in (Bear Trap)
    let pos = grid(stropp).indexOf(attacked);
    [-1,1,-4,4].forEach((p) => { // behind, front, up, down
        let neighbour = grid(stropp)[pos+p];
        let guard = neighbour && CARD_ABILITIES[neighbour.name]?.neighbourHit;
        if (guard) damage = guard(neighbour,attacked,card,damage,hitCtx);
    });
    if (attacked.stoneArmor > 0 && damage > 0 && !unblockable) { // Rock Charm armor: a flat cut on every hit; hits don't wear it down (only acting resets it)
        damage = Math.max(0, damage - attacked.stoneArmor);
    }
    let hpBeforeHit = attacked.hp;
    attacked.hp -= damage;
    applyThorns(card,attacked,strmain);
    if (attacked.hp > 0 && damage > 0) CARD_ABILITIES[attacked.name]?.afterDamaged?.(attacked,card,damage,hitCtx); // Security Drone
    let index = grid(stropp).indexOf(attacked)+1;
    let starter = stropp == "p1" ? "c" : "o";
    indicators(getPosition(byId(starter+index)),`-${damage}`,"damage");
    let endDamage = predamagehp-Math.max(attacked.hp,0);
    // only the hit that takes the card from alive to dead runs on-kill effects
    // (extra hits like Double Strike can land on a card that already died this attack)
    if (attacked.hp <= 0 && predamagehp > 0) {
        CARD_ABILITIES[card.name]?.onKill?.(card,attacked,hitCtx);
        pos = grid(stropp).indexOf(attacked);
        killCard(attacked,stropp,card); // runs the victim's onKilled
        if (opts.overflow) overflowDamage(card,attacked,damage - Math.max(hpBeforeHit,0),pos,stropp,strmain);
    }
    if (damage > 0 && endDamage > 0) CARD_ABILITIES[attacked.name]?.onDamaged?.(attacked,card,damage,hitCtx); // War Drum
    if (attacked.hp > 0) {
        if (user == p1 && Object.hasOwn(p1.relics,"morningglory") && turns == 0) {
            selfDamage(p1,15);
            if (p1.health < 0) {
                p1.health = 0;
            }
        }
    }
    update();
    return endDamage;
}
/**
 * Overflow (Phase 4.10): a card with `overflow` that kills with its main hit carries the excess damage
 * to the next targetable non-action card behind the victim. Carries once; never reaches the player.
 * The carried hit goes through damageCard (block/defense apply again, kills count), without on-hit effects.
 * @param {Number} pos the victim's grid index before it died
 */
function overflowDamage(card,victim,extra,pos,stropp,strmain) {
    if (!card.overflow || extra <= 0 || pos < 0) return;
    if (grid(stropp).includes(victim)) return; // revived (guarded): nothing went through
    let next = grid(stropp).slice(pos).find((c) => targetable(c,"Attack") && c.type != "Action");
    if (!next) return;
    showEventText(`Overflow! ${extra} carries to ${next.formal}`,"critical");
    damageCard(card,next,extra,stropp,strmain);
}
/**
 * Gets the first cards in a player's inventory.
 * @param {Object} pool The object that is the player's inventory. Can be p1.inventory or p2.inventory 
 * @param {Array} arr The array that has the card ids, like [c0,c1,c2]
 * @param {Integer} n The amount of cards selected.
 * @param {Boolean} alwaysArr Whether or not to return array or just return the first card. Generally false.
 * @param {[]} args Any special arguments.
 * @returns The first N cards in pool that are selected from given array.
 * @example getFirstCards(p1.inventory,[c1,c3,c5,c6],3) // -> array containing first, third, and fifth card in player 1's inventory
 */
function getFirstCards(pool,arr=null,n,alwaysArr=false,args=[]) {
    if (arr == null || arr.lenght < 1) {
        arr = [];
        for (let i =0; i < 100; i++) {
            arr.push(1);
        }
    }
    let select;
    if (args.length < 1) {
        select = arr.slice(0,n);
    } else {
        select = arr;
    }
    select = select.map((x) => {
        if (typeof x == "string") {
            return Number(x.replace(/[oc]/,""));
        } else {
            return x;
        }
    });
    let newarr = [];
    for (let c of select) {
        if (typeof c != "number") {
            console.error("Filtered index is not valid: "+c+", array given: "+arr.join(","));
        }
        let chosen = pool[Object.keys(pool)[c-1]];
        if (args.includes('attack') && !targetable(chosen,"Attack")) {
            continue;
        }
        newarr.push(chosen);
    }
    if (alwaysArr && newarr.length == 1) {
        return newarr;
    } else if (!alwaysArr && newarr.length == 1) {
        return newarr[0];
    }
    return newarr;
}
/**
 * Counts number of cards in pool with name
 * @param {Object} pool
 * @param {String} name
 * @param {Boolean} giveArray Determines whether or not to return the cards found or return the number of cards
 * @returns {Integer} The number of cards in pool with name
 */
function countCards(pool,name,giveArray=false) {
    let arr = objectToArray(pool);
    let found = [];
    let count = 0;
    for (let i = 0; i < arr.length; i++) {
        // iterate through all elems in array, try to find where subkey is value
        if (tryAccess(arr[i],"name") == name) {
            count++;
            if (giveArray) {
                found.push(arr[i]);
            }
        }
    }
    if (giveArray) {
        return found;
    }
    return count;
}
function idsToCard(pool,ids) {
    let arr = [];
    arr = ids.map((id) => {
        return pool[Object.keys(pool)[Number(id.replace(/[oc]/,""))-1]];
    });
    return arr;
}
/**
 * 
 * @param {HTMLBodyElement} element element for card
 * @param {Boolean} opp whether or not user is opponent.
 * @param {Number} index index of card/element
 * @param {Card} select selected card to use
 * @param {"p1" | "p2"} selectp selected player for used card
 * @var user - the user's object variable
 * @var opponent - the opponent's object variable
 * @var findex - the index of the selected card
 * @returns 
 */
// -- CARD ABILITIES (per-card registry) --
// Everything special about one card lives in its entry; useCardNow only runs the shared flow and calls these.
// ctx: {user, opponent, strmain, stropp, selectMain, selectOpp, selected, index,
//       extraatk (bonus damage for this attack), differentAttack (set true when the card deals its own hits),
//       firstTarget (uid the attack picked before any selection, or "Opp"), healmult (Healing cards)}
// Hooks (all optional):
//   beforeAttack(card, ctx)          Attack cards, before damage: change ctx.extraatk, buff itself...
//   onHitPlayer(card, ctx)           Attack cards, when the attack goes to the enemy player instead of a card
//   onHit(card, target, ctx)         Attack cards hitting a card, before the main damage (effects on the target, own hits)
//   whenAttacked(card, attacker, ctx) the TARGET's hook: runs when an enemy attack hits this card, before the main damage
//   afterHit(card, target, ctx)      Attack cards hitting a card, after the main damage
//   onReload(card, ctx)              Attack cards, when the last ammo is spent and the card goes on cooldown
//   onHealPlayer(card, ctx)          Healing cards, after the normal heal on your player
//   healCard(card, target, ctx)      Healing cards: replaces the normal heal on a card
//   afterHeal(card, target, ctx)     Healing cards, after the normal heal on a card
//   healsPoisoned: true              Healing cards that may heal a poisoned card
//   use(card, ctx)                   Support / Action / Object / Sentinel cards: the whole action. Return false to cancel (nothing is spent).
//   afterUse(card, ctx)              any card, after its mana is spent
//   onEnemyUse(card, used, ctx)      a card on the OTHER side, whenever the enemy uses a card
// Outside useCard (hitCtx = {user, opponent, strmain, stropp} from damageCard, attacker's side = strmain):
//   beforeDamaged(card, attacker, damage, hitCtx)  in damageCard, before protectors/mitigation (the card being hit)
//   afterDamaged(card, attacker, damage, hitCtx)   in damageCard, when the hit took hp and the card is still alive
//   onStatusDamage(card, lost, effect, side)  in tickCardEffects, when a status effect's tick took hp (Sanguine Totem)
//   manaCost(card)                   what using it costs right now, instead of card.manause (Phaser); read through manaCost()
//   onDamaged(card, attacker, damage, hitCtx)      in damageCard, after any hit that took hp, the destroying hit included (War Drum)
//   passive                          never used by clicking or by the enemy AI (canAct skips it)
//   preventDeath(card, owner)        in killCard, first: return true and the card stays (it handles its own state)
//   enemyCanUse(card)                Object cards: return true when the enemy AI may use it (objects never act otherwise)
//   intent(card)                     text for the enemy intent badge, instead of "ability"
//   neighbourHit(card, hitCard, attacker, damage, hitCtx)  a card next to the one being hit (behind/front/up/down); returns the new damage
//   onKill(card, victim, hitCtx)     the attacker, when its hit takes a card from alive to dead
//   onKilled(card, killer, hitCtx)   the card that died, before it leaves the board (killCard: any death, killer null if no attack;
//                                    not when Guarded or a relic saves it)
//   onEnter(card, side)              when the card enters the board (drawn, summoned, placed)
//   targeted / targetPrompt          p1: clicking the card arms it like a heal card; the next click picks a target
//                                    (your card, your player bar, or with targetsEnemies an enemy card): ctx.selected / ctx.selectedSide
//   onAllyEnter(card, newcomer, side) every card on that side (the newcomer included) when a card enters it
//   ammoPerTurn(card)                Attack cards: ammo regained each turn (default 1)
//   onPoisonTick(card, attr)         each turn the card is poisoned, before the poison damage
//   blocksEffect(card, name)         in addEffect: return true and the effect isn't applied (Rotten Glob L1)
//   bonusAtk(card)                   Attack cards: extra atk its next attack gets, also shown in its enemy intent (Sniper L1)
//   tipText(card)                    a line for its tooltip (counters: Spearman, Cannoneer, Sniper, Factory)
const CARD_ABILITIES = {
    // ---- Attack cards ----
    chainsawquincy: { // every swing (card or player) also takes stat hp straight from a random card next to it on its own side
        afterHit(card,target,ctx) { chainsawFriendlyFire(card,ctx); },
        onHitPlayer(card,ctx) { chainsawFriendlyFire(card,ctx); },
    },
    sleepyquincy: { // enters asleep (on cooldown) for stat turns; its first attack after waking deals atk × wakeMult
        onEnter(card) { card.coolleft = Math.max(card.coolleft ?? 0, card.stat ?? 3); },
        beforeAttack(card,ctx) {
            if (card.wokeUp) return;
            card.wokeUp = true;
            ctx.extraatk += card.atk*((card.wakeMult ?? 4) - 1);
            showEventText("Sleepy Quincy wakes up!","critical");
        },
        tipText(card) {
            if (card.wokeUp) return null;
            return card.coolleft > 0 ? `<b>ASLEEP</b>: wakes in ${card.coolleft} turn${card.coolleft == 1 ? "" : "s"}` : `<b>WIDE AWAKE</b>: next attack ×${card.wakeMult ?? 4}`;
        },
    },
    sanguinetotem: {
        onStatusDamage(card,lost,effect) { // L1 Blood Infusion: status effect damage it takes becomes atk, for the battle
            if (card.level >= 1) addStatMod(card,"atk",{add: lost, source: "bloodinfusion:"+effect, cap: balanceRules.upgradeRules.bloodInfusionPerEffect});
        },
    },
    phaser: {
        manaCost(card) { return card.level >= 1 && card.effects?.phased ? 0 : card.manause; }, // L1 The Art of Static: free while phased
    },
    securitydrone: {
        afterDamaged(card,attacker,damage,hitCtx) { // alarm: its owner gains block (stacks on the drone's own block effect)
            let rule = balanceRules.securityDrone;
            let owner = hitCtx.stropp;
            let mine = Object.values(Game[owner].effects).find((e) => e.name == "block" && e.attr.source == "securitydrone");
            if (mine) {
                mine.attr.block += rule.block;
                mine.attr.time = rule.time;
            } else {
                addPlayerEffect(owner,"block",{block: rule.block, decay: rule.decay, time: rule.time, source: "securitydrone"});
            }
            showEventText(`Security Drone alarm! +${rule.block} block`,"block");
        },
    },
    ninja: {
        onKill(card) { // L1 Vanish: a kill from hiding keeps it hidden (through the enemy's turn) and refunds the shot
            if (card.level >= 1 && Object.hasOwn(card.effects,"camouflaged")) card.vanish = true;
        },
        afterHit(card) {
            addEffect(card,"camouflaged",{s:1,t:1}); // camouflaged for 1 turn (3.5b, was 2); doesn't refresh while already camouflaged
            if (card.vanish) {
                delete card.vanish;
                card.effects.camouflaged.attr.t = Math.max(card.effects.camouflaged.attr.t ?? 1, 2);
                card.ammo = Math.min(card.ammo + 1, card.maxammo + 1); // spendAmmo takes the shot right after: net, the kill was free (never above maxammo)
                showEventText("Vanish!","critical");
            }
        },
    },
    cleaver: {
        beforeAttack(card,ctx) {
            let target = ctx.firstTarget != "Opp" ? ctx.opponent.inventory[ctx.firstTarget] : null;
            if (target && Object.hasOwn(target.effects,"bleeding")) ctx.extraatk += 2*target.effects.bleeding.attr.s; // 3.5b: 2× the target's bleed
        },
        onHit(card,target) {
            addEffect(target,"bleeding",{s:card.stat,t:2},true,{s:card.stat}); // 3.5b: 2 turns (was 1); stacks
        },
    },
    charger: {
        beforeAttack(card,ctx) {
            // +0.5× atk per Energy Capsule on the grid, additive, max +1.5× (it used to multiply per capsule: ×2, ×4, ×8...)
            // added on top of the other bonuses (it used to replace them: Red Star Medallion, bubbly, Morning Glory... did nothing for Charger)
            let capsules = countCards(ctx.user.inventory,"energycapsule",false);
            let bonus = Math.round(card.atk*Math.min(0.5*capsules,1.5));
            ctx.extraatk += bonus;
            if (bonus > 0) {
                showEventText("Charger Energized!","mana");
            }
        },
        afterHit(card,zeattacked,ctx) {
            let {user, opponent, strmain, stropp} = ctx;
            let chargeAmount = 4;
            let superCharge = false;
            let stored = (card.statMods ?? []).filter((m) => m.source == "charger").reduce((sum,m) => sum + (m.add || 0), 0);
            if (card.level >= 1 && stored >= 90) { // L1: firing at full charge (+90 stored) is a Super Charge
                superCharge = true;
                chargeAmount = 10;
                showEventText("Super Charge!","mana");
            }
            // discharge: atk goes back to base (it used to reset to 40, below its base of 50)
            clearStatMods(card,(m) => m.source == "charger" || m.source == "charger-reset");
            for (let i = 0; i < chargeAmount; i++) {
                // shocks and (50%) stuns 4 opponent cards
                let chosen = cardAt(stropp,i);
                if (chosen != undefined) {
                    if (i < 2 || superCharge) addEffect(chosen,"shock",{s:1,t:1}); // shocks the first 2 (all 10 on a Super Charge)
                    if (i == 0 && randNum(1,2) == 1) {
                        addEffect(chosen,"stunned",{s:1,t:1}); // 50% stun, first target only (the old check was always true)
                    }
                    if (superCharge) damageCard(card,chosen,8,stropp,strmain);
                } else {
                    // if no card to shock, deal 20 damage
                    opponent.health -= applyMitigation(user,opponent,Math.round(card.atk/5));
                }
            }
            if (superCharge) user.mana += 1; // a flat 1 mana (it used to steal up to 2.5)
        },
    },
    turret: {
        beforeAttack(card) {
            addStatMod(card,"atk",{add:card.stat,source:"turret"});
        },
        afterHit(card,zeattacked,ctx) {
            if (card.level >= 1 && randNum(1,4) == 1) { // 25% chance to triple shot
                // 3.5b: the two extra shots deal 50% atk (were full)
                window.setTimeout(damageCard,200,card,zeattacked,Math.round(card.atk*0.5),ctx.stropp,ctx.strmain);
                window.setTimeout(damageCard,400,card,zeattacked,Math.round(card.atk*0.5),ctx.stropp,ctx.strmain);
                showEventText("Triple Shot!","critical");
            }
        },
        onReload(card) {
            addStatMod(card,"atk",{add:-card.stat*2,source:"turret"});
        },
        ammoPerTurn(card) {
            return card.level >= 2 ? 2 : 1; // MarcoTurret-500: 2 ammo per turn
        },
    },
    celestialstriker: {
        beforeAttack(card,ctx) {
            placeCard(ctx.stropp,"comet");
        },
    },
    rottenglob: {
        blocksEffect(card,name) { // L1 Decrepit Rot: no harmful status effect except poison sticks; blocking one heals 5
            if (!(card.level >= 1) || name == "poison" || !HARMFUL_EFFECTS.includes(name)) return false;
            heal(card,5);
            return true;
        },
        beforeAttack(card,ctx) {
            for (let i =0; i < randNum(2,4); i++) {
                let chosen = randItem(grid(ctx.stropp));
                addEffect(chosen,"poison",{s:card.poison,t:1});
            }
        },
        beforeDamaged(card,attacker,damage) {
            if (Object.hasOwn(attacker.effects,"poison")) card.hp += damage*2; // a poisoned attacker heals it
        },
        onPoisonTick(card,attr) { // poison heals Rotten Glob
            card.hp += attr.s*2;
            card.poison += attr.s;
        },
    },
    spiritstaff: {
        beforeAttack(card,ctx) {
            for (let tempCard in ctx.user.inventory) {
                let cardInfo = ctx.user.inventory[tempCard];
                if (cardInfo.name == "soulkeeper" && cardInfo.level >= 2) {
                    summonCapped(ctx.strmain,"soul");
                }
            }
        },
        onHit(card,zeattacked,ctx) {
            let {opponent, strmain, stropp} = ctx;
            addEffect(zeattacked,"shock",{s:card.shock ?? 1,t:1}); // shock stacks come from `shock` (it used `stat`, the heal value)
            if (card.level >= 1) {
                // level one ability allows the card to attack 1 exstra for every soul on board
                ctx.differentAttack = true;
                getFirstCards(opponent.inventory,selectedCards,Math.min(card.range ?? 1,4),true).forEach((chosen) => {
                    damageCard(card,chosen,card.atk,stropp,strmain);
                })
            }
        },
        onEnemyUse(staff,used,ctx) {
            // heals a random ally of its own by stat whenever the other side uses a card (it sits on ctx.stropp)
            heal(randKey(ctx.opponent.inventory),staff.stat,ctx.stropp);
        },
    },
    cultist: {
        beforeAttack(card,ctx) {
            let add = -card.stat; // balance out for own cultist
            for (let i = 0; i < Object.keys(ctx.user.inventory).length; i++) { // add 8 extra damage per cultist, undodgeable
                let tempchosen = cardAt(ctx.strmain,i);
                if (tempchosen.name == "cultist") {
                    add += card.stat;
                }
            }
            ctx.extraatk += add;
        },
        afterHit(card,zeattacked,ctx) {
            let {user} = ctx;
            if (hasMod(user,"RedStarMedallion")) {
                user.mana += 0.5;
                if (ctx.extraatk > 0) {
                    user.health += ctx.extraatk/8;
                    user.health = Math.round(user.health);
                }
            }
        },
    },
    corruptedclaw: {
        beforeAttack(card,ctx) {
            let target = ctx.selectOpp?.length > 0 ? getFirstCards(ctx.opponent.inventory,ctx.selectOpp,1,false)
                : ctx.firstTarget != "Opp" ? ctx.opponent.inventory[ctx.firstTarget] : null;
            let poisoned = card.level >= 1 && !!target?.effects?.poison; // L1 Lethal Tips: poisoned targets are always crit
            if (poisoned || randNum(1,100) <= card.stat) {
                ctx.extraatk += card.atk; // stat% chance to crit for 2x
                showEventText("Critical!","critical");
            }
        },
        onHit(card,zeattacked) {
            addEffect(zeattacked,"poison",{s:card.poison,t:4},true,{s:Math.round(card.poison/2),t:1});
            // card's stat is the poison given
        },
    },
    deadstep: {
        onHit(card,zeattacked,ctx) {
            let {user, opponent, strmain, stropp} = ctx;
            let steps = 0;
            ctx.differentAttack = true;
            let dino = grid(strmain).find((c) => c.name == "sentinel_cheesedino");
            if (dino) {
                // step back up to stat[0] places (fewer if it reaches the back)
                let i1 = indexOfCard(strmain,dino);
                moveCard(strmain,dino,i1+card.stat[0]);
                steps = indexOfCard(strmain,dino)-i1;
            }
            let fullStride = card.level >= 2 && steps > 0 && steps == card.stat[0]; // L2 Sharp Swipes: a full stride doubles the last hit
            for (let i =0; i < steps; i++) {
                let hit = fullStride && i == steps-1 ? card.atk*2 : card.atk;
                let firstopp = firstOpp(stropp);
                if (firstopp != "Opp") {
                    firstopp = opponent.inventory[firstopp];
                    damageCard(card,firstopp,hit,stropp,strmain);
                    if (firstopp) {
                        addEffect(firstopp,"bleeding",{s:card.stat[1],t:1},true,{s:card.stat[1]});
                    }
                } else {
                    opponent.health -= applyMitigation(user,opponent,hit);
                }
            }
            showEventText("Cheese Dino took "+steps+" step(s) back."+(fullStride ? " Full stride!" : ""),"critical");
        },
    },
    spearman: {
        tipText(card) { return card.level >= 1 ? `<b>DOUBLE STRIKE</b>: every 3rd attack (${(card.strikeCount ?? 0) % 3}/3)` : null; },
        onHit(card,zeattacked,ctx) {
            card.strikeCount = (card.strikeCount ?? 0) + 1;
            if (card.level >= 1 && card.strikeCount % 3 == 0) {// every 3rd attack hits twice (was a random 1 in 3)
                showEventText("Double Strike!","critical");
                damageCard(card,zeattacked,card.atk,ctx.stropp,ctx.strmain);
            }
            if (card.level >= 2) {
                addEffect(zeattacked,"bleeding",{s:10,t:2}); // 3.5b: bleed 10 for 2 turns (was 5)
            }
            if (card.level >= 3) {
                let count = countCards(ctx.user.inventory,"wrath",false);
                if (count > 0) {
                    addEffect(card,"strength",{s:count*10,t:1},true,{s:count*10});
                }
            }
        },
        onKilled(card,killer,hitCtx) {
            // Bloodstained Spear: when a spearman dies, every OTHER spearman on its side gains the first spear's stat
            // in max hp and atk, and each spear gains 3x its stat in max hp (L1 Vengeance: each also makes a Wrath)
            let {stropp} = hitCtx; // the dead card's side
            let spears = grid(stropp).filter((c) => c.name == "bloodstainedspear");
            if (spears.length == 0) return;
            let y = spears[0].stat;
            grid(stropp).filter((c) => c.name == "spearman" && c != card).forEach((x) => {
                growHp(x,y);
                addStatMod(x,"atk",{add:y,source:"bloodstainedspear"});
            });
            spears.forEach((x) => growHp(x,x.stat*3)); // was L1 only; the card says every spear gets it
            if (spears.some((x) => x.level >= 1)) summonCapped(stropp,"wrath"); // L1 Vengeance: one Wrath per death, however many Spears (max 4)
        },
    },
    starfall: {
        onHitPlayer(card,ctx) {
            removeFromGrid(ctx.strmain,card); // spent even when it hits the player
        },
        onHit(card,zeattacked,ctx) {
            // Phase 4.14c: atk to each of the first 3 enemy cards (non-action), each hit with Overflow; then it's spent
            ctx.differentAttack = true;
            reachPool(ctx.stropp).slice(0,3).forEach((c) => damageCard(card,c,card.atk+ctx.extraatk,ctx.stropp,ctx.strmain,{overflow: true}));
            addPlayerEffect(ctx.strmain,"glowing",{glow: 15,heal:2,decay:5,time:2});
            removeFromGrid(ctx.strmain,card);
            showEventText("The stars..","critical");
        },
    },
    cultistswarm: {
        onHit(card,zeattacked,ctx) {
            // hits the first 3 enemy cards for atk + stat per other cultist on your grid
            ctx.differentAttack = true;
            let swarmDmg = card.atk + ctx.extraatk + card.stat*countCards(ctx.user.inventory,"cultist",false);
            let swarmTargets = grid(ctx.stropp).filter((c) => targetable(c,"Attack")).slice(0,3);
            swarmTargets.forEach((c) => damageCard(card,c,swarmDmg,ctx.stropp,ctx.strmain));
        },
    },
    cannoneer: {
        tipText(card) { return card.level >= 1 ? `<b>SUPER CANNON</b>: every ${balanceRules.upgradeRules.superCannonEvery}rd shot (${(card.shotCount ?? 0) % balanceRules.upgradeRules.superCannonEvery}/${balanceRules.upgradeRules.superCannonEvery})` : null; },
        onHit(card,zeattacked,ctx) {
            let {opponent, strmain, stropp, selectOpp} = ctx;
            addEffect(zeattacked,"stunned",{s:1,t:2});
            let attackAmount = 1;
            let attackMult = 0.4;
            card.shotCount = (card.shotCount ?? 0) + 1;
            if (card.level >= 1 && card.shotCount % balanceRules.upgradeRules.superCannonEvery == 0) { // L1: every 3rd shot (was a 1/2 chance)
                attackAmount = 3;
                attackMult = 0.7;
                showEventText("Super Cannon Shot!","critical");
            }
            // splash isn't deliberate, so it skips action cards; and it never hits the main target again (it used to: the pool started with it)
            let attackPool = grid(stropp).filter((c) => c.type != "Action" && c != zeattacked);
            if (selectOpp.length > 0) { // selected cards first, never the main target again (the selection is usually just the main target)
                let picked = getFirstCards(opponent.inventory,selectOpp,attackAmount,true).filter((c) => c && c != zeattacked);
                attackPool = [...picked, ...attackPool.filter((c) => !picked.includes(c))];
            }
            for (let i = 0; i < attackAmount; i++) {
                let chosencard = attackPool.shift();
                damageCard(card,chosencard,Math.round(card.atk*attackMult),stropp,strmain);
                // 3.5b: splash hits don't stun (only the main target is stunned)
            }
        },
    },
    bandit: {
        onKill(card,victim,hitCtx) { // L1 Plunder: a copy of what it destroyed joins your battle deck (not Sentinels, bosses or one-off spawns)
            if (!(card.level >= 1) || !cards[victim.name] || victim.type == "Sentinel" || victim.type == "Spawn" || victim.unstealable || victim.boss) return;
            let key = addToBattleDeck(hitCtx.strmain,victim.name);
            if (key && hitCtx.strmain == "p1" && p1.drawarr) p1.drawarr.splice(p1.drawarrindex + randNum(0,Math.max(0,p1.drawarr.length - p1.drawarrindex)),0,key); // shuffled into what's left of your draw pile
            if (key) showEventText(`Plunder! ${victim.formal} joins your draw pile.`,"critical");
        },
        onHit(card,zeattacked,ctx) {
            let {user, opponent, strmain} = ctx;
            // 3.5b: steals a fixed `stat` mana (2, +1 per level) instead of a random 20-60%
            let managain = Math.max(0, Math.min(card.stat, opponent.mana));
            user.mana += managain;
            opponent.mana -= managain;
            let starter = strmain == "p1" ? "c" : "o";
            let elem_id = starter+(grid(strmain).indexOf(card)+1);
            indicators(getPosition(byId(elem_id)),`+${Math.round(managain)}`,"mana");
        },
    },
    solarprism: {
        onHit(card,zeattacked,ctx) {
            let {user, opponent} = ctx;
            let beamDamage = card.atk;
            if (card.level >= 1) beamDamage += 5*grid(ctx.strmain).filter((c) => c.name == "solarprism" && c != card).length; // L1 Sunlight
            opponent.health -= applyMitigation(user,opponent,beamDamage);
        },
        onKilled(card,killer,hitCtx) { // Dyson Sphere L1 Stellar Array: losing a prism resets its cooldown
            grid(hitCtx.stropp).filter((c) => c.name == "dysonsphere" && c.level >= 1).forEach((c) => { c.coolleft = 0; });
        },
    },
    radiantfists: {
        onHit(card,zeattacked) {
            addEffect(zeattacked,"predicted",{s:card.stat,t:1,parrier:card.uid,healOnParry:card.level >= 2 ? 15 : 0,stunOnParry:card.level >= 2},true,{s:0.5,t:1});
            // predicts opponent's attack
        },
    },
    stopsign: {
        onHit(card,zeattacked,ctx) {
            let {strmain, stropp} = ctx;
            for (let i =0; i < grid(stropp).length; i++) {
                let chosen = cardAt(stropp,i);
                damageCard(card,chosen,card.atk+randNum(0,20),stropp,strmain);
                Object.hasOwn(chosen, "coolleft") && (chosen.coolleft += randNum(0,1));
                addEffect(chosen,"stunned",{s:1,t:1},true,{s:1,t:1}); // 3.5b: 1 turn (was 2), plus G1 immunity
                if (card.level >= 1) {
                    addEffect(chosen,"brittle",{s:2,t:2});
                }
            }
            Object.hasOwn(zeattacked, "coolleft") && (zeattacked.coolleft += card.stat);
        },
    },
    wizard: {
        afterHit(card,zeattacked,ctx) {
            let {user, opponent, strmain, stropp} = ctx;
            if (card.level >= 3) {
                // Soul Power: +1 extra target per Soul on your grid (max +2), 50% atk each
                let souls = Math.min(countCards(user.inventory,"soul",false),2);
                grid(stropp).filter((c) => c != zeattacked).slice(0,souls).forEach((c) => {
                    damageCard(card,c,Math.round(card.atk*0.5),stropp,strmain);
                });
            }
            if (card.level >= 1 && randNum(1,card.level >= 2 ? 3 : 4) == 1) { // daze 3 enemies (1/4; L2 Mana Mage 1/3)
                for (let i = 0; i < 3; i++) {
                    let chosencard = randKey(opponent.inventory);
                    if (chosencard) {
                        damageCard(card,chosencard,Math.round(card.atk/2),stropp,strmain); // deal half of attack
                        // harness
                        addEffect(chosencard,"harness",{s:card.stat,t:3},true,{t:2});
                    }
                }
            }
        },
    },
    weakener: {
        afterHit(card,zeattacked,ctx) {
            let {user, opponent} = ctx;
            // steals attack, if not takes 30 hp
            let chosen;
            let weakenAmount = 1;
            if (card.level >= 1 && randNum(1,5) == 5) {
                showEventText("Weakening Wave!","critical");
                weakenAmount = 5;
            }
            let gainSelf = () => addStatMod(card,"atk",{add:card.stat,source:"weakenerself",cap:balanceRules.upgradeRules.weakenerSelfGain});
            let gained = false; // a wave saps up to 5 cards, but Weakener gains one stack per use
            let sampleInventory = structuredClone(opponent.inventory);
            for (let i = 0; i< weakenAmount; i++) {
                chosen = null; // each wave stack saps a different card (it used to sap the last one again)
                for (let j = 0; j < Object.keys(sampleInventory).length; j++) {
                    let tempchosen = opponent.inventory[Object.keys(sampleInventory)[j]];
                    if (tempchosen.type == "Attack" || tempchosen.type == "Healing") {
                        chosen = tempchosen;
                        delete sampleInventory[Object.keys(sampleInventory)[j]];
                        break;
                    }
                }
                if (chosen == null) {
                    if (i > 0) break; // the wave ran out of cards
                    opponent.health -= applyMitigation(user,opponent,30);
                } else {
                    if (chosen.type == "Attack") addStatMod(chosen,"atk",{add:-Math.round(card.stat*2),source:"weakener"});
                    if (chosen.type == "Healing") addStatMod(chosen,"heal",{add:-Math.round(card.stat*2),source:"weakener"}); // was "Heal", which no card has
                    if (!gained) { gainSelf(); gained = true; }
                }
            }
        },
    },
    teslacoil: {
        afterHit(card,zeattacked,ctx) {
            let {opponent, strmain, stropp, selectOpp} = ctx;
            // every enemy card takes 1/7 of the coil's atk; 3.5b: only the main target and its neighbours get shocked
            let line = grid(stropp).slice();
            let mainAt = line.indexOf(zeattacked);
            line.forEach((c,i) => {
                damageCard(card,c,Math.ceil(card.atk/7),stropp,strmain);
                if (mainAt >= 0 && Math.abs(i - mainAt) <= 1 && indexOfCard(stropp,c) >= 0) addEffect(c,"shock",{s:1,t:1},true);
            });
            let zapped = getFirstCards(opponent.inventory,selectOpp,2,true); // (L1 Arc Surge is chain lightning: chainLightning in killCard)
            for (let chosen of zapped) {
                damageCard(card,chosen,5,stropp,strmain);
            }
        },
    },
    oblivion: {
        afterHit(card,zeattacked,ctx) {
            // (removed: Oblivion in slot 1 refunded its mana and +1 ammo, giving unlimited free hits)
            if (ctx.index != 0 && zeattacked.hp - card.atk <= 0) {
                // if oblivion is not at the front it will use less mana and cooldown
                card.cool -= 1;
                card.manause -= 0.5
                if (card.cool < 2) {
                    card.cool = 2; // floor was 1
                }
                if (card.manause < 1) {
                    card.manause = 1; // floor was 0.5
                }
            }
        },
    },
    flamethrower: {
        afterHit(card,zeattacked,ctx) {
            let {user, strmain, stropp} = ctx;
            // deals extra damage if player has flametouch
            if (hasMod(user,"FlameTouch")) {
                damageCard(card,zeattacked,7,stropp,strmain);
            }
            // add burning effect to enemy
            // L2 Fahrenheit 452: +1 burning per hit, no limit; its fire lasts 2 turns from the latest hit (it used to add a turn per hit too)
            let fahrenheit = (c) => {
                let burning = c.effects?.burning?.attr;
                if (burning) {
                    burning.s = Number(burning.s) + 1;
                    burning.t = Math.max(Number(burning.t), 2);
                } else {
                    addEffect(c,"burning",{s:1,t:2});
                }
            };
            if (card.level < 2) {
                addEffect(zeattacked,"burning",{s:1,t:1},false);
            } else {
                fahrenheit(zeattacked);
            }
            if (card.level >= 1 && randNum(1,6) == 6) {
                // Firebomb: 4 different enemy cards take 10 and catch fire (was 1/16, with attacker and victim swapped)
                sample(grid(stropp),4).forEach((chosen) => {
                    damageCard(card,chosen,10,stropp,strmain);
                    if (card.level >= 2) fahrenheit(chosen);
                    else addEffect(chosen,"burning",{s:1,t:1},true,{s:1,t:1});
                });
                showEventText("Firebomb!","critical");
            }
        },
    },
    juggernaut: {
        onDamaged(card) { if (card.level >= 1) card.slamReady = true; },
        tipText(card) { return card.level >= 1 ? `<b>ULTRA SLAM</b>: ${card.slamReady ? "ready (it was hit)" : "next attack after it takes damage"}` : null; },
        afterHit(juggernaut,zeattacked,ctx) {
            let {user, opponent, strmain, stropp} = ctx;
            let stunAmount = 1;
            let bashDamage = 10;
            if (juggernaut.level >= 1 && juggernaut.slamReady) { // L1: hit since its last attack -> Ultra Slam (was a 1/5 chance)
                juggernaut.slamReady = false;
                showEventText("Ultra Slam!","critical");
                stunAmount = 2; // G1: was 4
                bashDamage = 30;
            }
            let bashLine = grid(stropp).filter((c) => c.type != "Action"); // the bash skips action cards
            for (let i = 0; i < 4; i++) {
                let card = bashLine[i];
                if (card != undefined) {
                    if (i < stunAmount) {
                        addEffect(card,"stunned",{s:1,t:1});
                    }
                    damageCard(juggernaut,card,bashDamage,stropp,strmain); // deal bash damage
                } else {
                    opponent.health -= applyMitigation(user,opponent,8);
                }
            }
            for (let i = 0; i < Object.keys(opponent.inventory).length; i++) { // delete opponent card if dead
                let card = cardAt(stropp,i);
                if (card.hp <= 0 && card != zeattacked) {
                    killCard(card,stropp);
                }
            }
        },
    },
    soulkeeper: {
        afterHit(card) {
            if (Object.hasOwn(card.effects,"camouflaged")) {
                growHp(card,Math.round(card.stat));
            }
        },
        onKill(card,victim,hitCtx) {
            let {user, strmain} = hitCtx;
            card.killcount += 1;
            user.mana += 0.5;
            user.mana = Number(user.mana.toFixed(1));
            if (card.hp < 75+card.stat*5) {
                growHp(card,Math.round(card.stat)); // 7
            }
            if (user.health < user.maxhealth-25) {
                user.health += card.stat; // 3
            }
            if (card.atk < 55+card.stat*5) {
                addStatMod(card,"atk",{add:Math.round(card.stat),source:"soulkeeper"}); // 4
            }
            if (card.killcount % 5 == 0 && card.level >= 1) {
                addEffect(card,"camouflaged",{s:1,t:2});
            }
            let army = balanceRules.upgradeRules.soulArmy;
            if (card.level >= 2 && card.killcount > army.after && (card.killcount-army.after) % army.every == 0) { // after 5 kills, every 3rd (max 4 Souls)
                summonCapped(strmain,"soul",{query:"?keeper="});
            }
        },
    },
    sniper: {
        bonusAtk(card) { return card.level >= 1 ? Math.round(card.atk*(card.aim ?? 0)*balanceRules.upgradeRules.sniperAimPct/100) : 0; },
        tipText(card) { return card.level >= 1 ? `<b>AIM</b>: +${(card.aim ?? 0)*balanceRules.upgradeRules.sniperAimPct}% on its next shot (resets when hit)` : null; },
        beforeAttack(card,ctx) { // L1 Steady Aim: the stored aim goes into this shot
            let bonus = CARD_ABILITIES.sniper.bonusAtk(card);
            if (bonus > 0) { ctx.extraatk += bonus; showEventText(`Steady Aim! +${bonus}`,"critical"); }
            card.aim = 0;
            card.firedThisTurn = true;
        },
        onDamaged(card) { if (card.hp > 0) card.aim = 0; },
        afterHit(card,zeattacked,ctx) {
            let {user, opponent, strmain, stropp} = ctx;
            // pierce: the shot carries through the grid. Without Phaser Shot: 2 cards at 20% atk (used to be 0 damage).
            let hasPhaser = Object.hasOwn(user.relics,"phasershot");
            let pierce = hasPhaser ? 10 : 2;
            let damage = hasPhaser ? card.atk : Math.round(card.atk*0.2);
            if (hasPhaser) showEventText("Pierce Shot!","phaser");
            let pierceTargets = grid(stropp).filter((c) => c != zeattacked && c.type != "Action"); // pierce skips action cards
            for (let i = 0; i < pierce; i++) {
                if (hasPhaser) {
                    damage -= user.relics.phasershot.attr; // decrease slower with relic
                }
                if (damage <= 0) break;
                let chosen = pierceTargets[i];
                if (chosen != undefined) {
                    if (i < 2) addEffect(chosen,"stunned",{s:1,t:1}); // G1: stuns at most 2
                    damageCard(card,chosen,damage,stropp,strmain);
                    if (Object.hasOwn(user.relics,"feebolumbullets")) {
                        addEffect(chosen,"brittle",{s:1,t:2},true,{s:1});
                    }
                } else {
                    opponent.health -= applyMitigation(user,opponent,Math.min(Math.round(damage/5),50));
                    break;
                }
            }
            // shrapnel
            if (card.level >= 2) {
                for (let i = 0; i < 3; i++) {
                    let chosen = randKey(opponent.inventory);
                    if (chosen) {
                        damageCard(card,chosen,Math.round(card.atk/5),stropp,strmain);
                    }
                }
            }
            for (let i = 0; i < Object.keys(opponent.inventory).length; i++) {
                let dead = cardAt(stropp,i);
                if (dead.hp <= 0 && dead != zeattacked) {
                    killCard(dead,stropp);
                }
            }
        },
    },
    reaper: {
        afterHit(card,zeattacked,ctx) {
            let {opponent, stropp} = ctx;
            let mosthp = 0;
            let chosen;
            let tries = 0;
            // rare error found here, reason stil unknown
            do {
                mosthp = 0;
                chosen = null;
                for (let i = 0; i < Object.keys(opponent.inventory).length; i++) {
                    let tempchosen = cardAt(stropp,i);
                    if (tempchosen.hp > mosthp && tryAccess(tempchosen.effects,"death") == false) {
                        chosen = tempchosen;
                        mosthp = chosen.hp;
                    }
                }
                tries++;
            } while (tries < 50)
            // 3.5b: one active death mark per Reaper (no new mark while its last one is still alive)
            if (grid(stropp).some((c) => c.deathBy == card.uid && tryAccess(c.effects,"death") != false)) chosen = null;
            if (chosen != null) {
                chosen.deathBy = card.uid;
                addEffect(chosen,"death",{s:1,t:2,reap:card.level >= 1}); // L1 Reap: when the mark destroys it, a Soul (EFFECT_EXPIRES.death)
            }
        },
    },
    froster: {
        onKill(card,victim,hitCtx) { // L1 Shatter: a frozen card it destroys bursts onto the cards next to it
            if (!(card.level >= 1) || !victim.effects?.frozen) return;
            let shards = adjacentCards(hitCtx.stropp,victim).filter((c) => !c.dying);
            let dmg = Math.round(card.atk*balanceRules.upgradeRules.frosterShatterPct/100);
            shards.forEach((c) => damageCard(card,c,dmg,hitCtx.stropp,hitCtx.strmain));
            if (shards.length) showEventText(`Shatter! ${dmg} to ${shards.length} card${shards.length == 1 ? "" : "s"}`,"critical");
        },
        afterHit(card,zeattacked,ctx) {
            let {opponent, stropp} = ctx;
            let mostatk = 0;
            let chosen;
            let tries = 0;
            do {
                mostatk = 0;
                chosen = null;
                for (let i = 0; i < Object.keys(opponent.inventory).length; i++) {
                    let tempchosen = cardAt(stropp,i);
                    if (Object.hasOwn(tempchosen,"atk")) {
                        if (tempchosen.atk > mostatk && tempchosen.coolleft < 2 && tryAccess(tempchosen.effects,"frozen") == false) {
                            chosen = tempchosen;
                            mostatk = chosen.atk;
                        }
                    }
                }
                tries++;
            } while (tries < 50)
            if (chosen != null) {
                addEffect(chosen,"frozen",{s:1,t:2});
            }
        },
    },
    jester: {
        afterHit(card,zeattacked,ctx) {
            // confuses the first enemy Attack card that isn't confused; L1 Double Trouble confuses two
            let confuses = card.level >= 1 ? 2 : 1;
            grid(ctx.stropp).filter((c) => c.type == "Attack" && tryAccess(c.effects,"confused") == false).slice(0,confuses).forEach((c) => {
                addEffect(c,"confused",{s:1,t:1},true,{t:1}); // 3.5b: 1 turn (was 2)
            });
        },
    },
    robot: {
        afterHit(card,zeattacked,ctx) {
            let {user, strmain} = ctx;
            if (turns >= 5) return;
            let add = 0;
            for (let i = 0; i < Object.keys(user.inventory).length; i++) {
                let tempchosen = cardAt(strmain,i);
                if (tempchosen.name == "robot") {
                    add += 1;
                }
            }
            user.maxhealth += add;
            user.health += add/1;
            user.health = Math.round(user.health);
        },
    },
    soul: {
        afterUse(card,ctx) {
            // after attacking, heals a Soul Keeper on your grid by stat
            let keeper = grid(ctx.strmain).find((c) => c.name == "soulkeeper");
            if (keeper) heal(keeper,card.stat,ctx.strmain);
        },
    },
    raygun: {
        afterHit(card,zeattacked,ctx) {
            // Brittle I for 2 turns; L1 Brittle II; L2 the cards next to the target get Brittle I too. A weaker brittle already there is raised, not stacked.
            let s = card.level >= 1 ? 2 : 1;
            let make = (c,s) => {
                let brittle = c.effects?.brittle;
                if (brittle) {
                    brittle.attr.s = Math.max(brittle.attr.s, s);
                    brittle.attr.t = Math.max(brittle.attr.t, 2);
                } else {
                    addEffect(c,"brittle",{s,t:2});
                }
            };
            make(zeattacked,s);
            if (card.level >= 2) adjacentCards(ctx.stropp,zeattacked).filter((c) => !c.dying).forEach((c) => make(c,1)); // L2 Lingering Glow: neighbours Brittle I
        },
    },
    skirmisher: {
        beforeAttack(card,ctx) {
            if (randNum(1,100) <= card.stat) {
                ctx.extraatk += card.atk; // stat% chance to crit for 2x
                ctx.skirmisherCrit = true;
                showEventText("Critical!","critical");
            }
        },
        afterHit(card,zeattacked,ctx) {
            let s = 8; // stack
            let t = 1; // time
            addEffect(zeattacked,"bleeding",{s,t},true);
            if (card.level >= 1 && ctx.skirmisherCrit) { // L1 Flank Tactics: a crit also hits the whole back half for 1/4 atk, bleeding 8 on everyone hit
                let flank = reachTargets({reach: "backhalf"},ctx.stropp).filter((c) => c != zeattacked);
                flank.forEach((c) => damageCard(card,c,Math.round(card.atk/4),ctx.stropp,ctx.strmain));
                [zeattacked,...flank].filter((c) => c.hp > 0).forEach((c) => addEffect(c,"bleeding",{s:8,t:1},true,{s:8}));
                reapDeadCards();
                showEventText("Flank Tactics!","critical");
            }
        },
    },
    pebble: {
        afterUse(card,ctx) {
            removeFromGrid(ctx.strmain,card); // thrown: it's gone
        },
    },
    sandstorm: {
        onAllyEnter(card,newcomer,side) {
            heal(card,card.stat,side); // heals stat whenever a card is drawn on its side
        },
        whenAttacked(sandstorm,attacker,ctx) {
            addEffect(attacker,"poison",{s:sandstorm.poison,t:2},true,{s:sandstorm.poison,t:2}); // full poison value (was poison/5)
            if (sandstorm.level >= 1 && attacker.effects?.poison) { // L1 Dust Devil: the attacker's neighbours get half
                let half = Math.round(sandstorm.poison/2);
                adjacentCards(ctx.strmain,attacker).forEach((c) => addEffect(c,"poison",{s:half,t:2},true,{s:half,t:2}));
            }
            // worsen opponent's poison
        },
    },

    etherealguardian: {
        onEnter(card,side) {
            // guards the first unguarded card on the grid; L1 Twin Ward guards the first two
            let guards = card.level >= 1 ? 2 : 1;
            grid(side).filter((c) => c != card && tryAccess(c.effects,"guarded") == false).slice(0,guards).forEach((c) => {
                addEffect(c,"guarded",{s:1,t:5});
            });
        },
    },

    // ---- Healing cards ----
    bubblemancer: {
        healsPoisoned: true, // you cannot heal poison, only bubblemancer can fix
        onHealPlayer(card,ctx) {
            ctx.user.health += Math.round(card.heal*2*ctx.healmult);
        },
        healCard(card,zechosen,ctx) {
            let {strmain, healmult} = ctx;
            // selected (or targeted) card + 2 random others (+1 at L1): cleanse bad effects, heal, bubbly 15
            let targets = (zechosen && zechosen != "plr") ? [zechosen] : [];
            let extra = (card.level >= 1 ? 3 : 2) + (targets.length ? 0 : 1);
            targets.push(...sample(grid(strmain).filter((c) => !targets.includes(c) && c != card),extra));
            targets.forEach((chosencard) => {
                // cleanse first, so poisoned cards can be healed (it checked .type on the effect name, so it never cleansed)
                for (let effect in chosencard.effects) {
                    if (HARMFUL_EFFECTS.includes(effect) && effect != "marked" && effect != "weakness" && effect != "amefire") {
                        delete chosencard.effects[effect];
                        clearStatMods(chosencard,(m) => m.until == "effect:"+effect);
                    }
                }
                heal(chosencard,card.heal*healmult,strmain);
                let starter = strmain == "p1" ? "c" : "o";
                let elem_id = starter+(grid(strmain).indexOf(chosencard)+1);
                indicators(getPosition(byId(elem_id)),`+${Math.round(card.heal*healmult)}`,"heal");
                addEffect(chosencard,"bubbly",{s:15,t:2,d:5},true,{s:15});
            });
        },
    },
    healorb: {
        onKilled(card,killer,hitCtx) { // burst: burstpercent% of its heal to bursttargets random allied cards (overflow -> owner block)
            let owner = hitCtx.stropp;
            let amount = Math.round(card.heal*card.burstpercent/100);
            let targets = sample(grid(owner).filter((c) => c != card && !c.dying),card.bursttargets);
            if (amount <= 0 || targets.length == 0) return;
            let starter = owner == "p1" ? "c" : "o";
            targets.forEach((c) => {
                heal(c,amount,owner);
                let elem = byId(starter+(grid(owner).indexOf(c)+1));
                if (elem) indicators(getPosition(elem),`+${amount}`,"heal");
            });
            showEventText(`Healing Orb burst! +${amount}`,"heal");
        },
        afterHeal(card,zechosen) {
            if (card.level >= 1) {
                let goodeffects = ["bubbly","phased","strength","regeneration"];
                addEffect(zechosen,randItem(goodeffects),{s:15,t:2});
            }
        },
    },
    healbubble: {
        afterHeal(card,zechosen) {
            if (card.level >= 1) {
                addEffect(zechosen,"bubbly",{s:5,t:2},true,{s:5,t:2});
            }
        },
    },

    // ---- Support cards ----
    bus: { // 3.5b Evacuate: the selected (or first) other card goes back on top of your draw pile, redrawn at full health
        use(card,ctx) {
            let at = ctx.selectMain.length > 0 ? Number(ctx.selectMain[0].replace(/[co]/,""))-1 : 0;
            let target = cardAt(ctx.strmain,at);
            if (!target || target == card) return false;
            evacuate(ctx.strmain,target);
            spendAmmo(card);
        },
    },
    factory: { // summons a Robot (3.5b: max 3); Hammer Hammer summons a second one
        tipText(card) { let every = balanceRules.upgradeRules.megaRobotEvery; return card.level >= 1 ? `<b>MEGA ROBOT</b>: every ${every}rd robot (${(card.robotsMade ?? 0) % every}/${every})` : null; },
        use(card,ctx) {
            CARD_ABILITIES.factory.build(card,ctx.strmain);
            spendAmmo(card);
            if (ctx.user == p1 && p1.relics.hammerhammer) CARD_ABILITIES.factory.build(card,ctx.strmain);
        },
        build(card,side) { // stat: +% robot atk (L1 Assembly Line +25%); L1: every 3rd robot is a Mega Robot (double atk and hp)
            if (!summonCapped(side,"robot")) return;
            let robot = grid(side).filter((c) => c.name == "robot").pop();
            card.robotsMade = (card.robotsMade ?? 0) + 1;
            if (card.stat) addStatMod(robot,"atk",{mult: 1 + card.stat/100, source: "factory"});
            if (card.level >= 1 && card.robotsMade % balanceRules.upgradeRules.megaRobotEvery == 0) {
                addStatMod(robot,"atk",{mult: 2, source: "megarobot"});
                growHp(robot,robot.hp);
                robot.formal = "Mega Robot";
                showEventText("Mega Robot!","critical");
            }
        },
    },
    supplycrate: {
        use(card,ctx) {
            let chosen = pickOwnAttack(ctx);
            if (chosen == null) return false;
            let gain = Math.round((100-chosen.atk)/150*card.stat); // get 100-atk, so if atk is 80 it would be 20/150*card.stat (default 10), so 20/150*10 = 1.3 ammo. with upgrade would be 2
            // minimum 3 ammo gained
            if (gain < 3) {
                gain = 3;
            }
            let second = card.level >= 1 ? grid(ctx.strmain).find((c) => c.type == "Attack" && c != chosen) : null; // L1: split with the next Attack card
            if (second) {
                second.ammo += Math.floor(gain/2);
                gain = Math.ceil(gain/2);
            }
            chosen.ammo += gain;
            if (ctx.user == p1 && Object.hasOwn(p1.relics,"thundercrate")) energize(chosen); // Thunder Crate: also works as an Energy Capsule
        },
    },
    energycapsule: {
        use(card,ctx) {
            let chosen = pickOwnAttack(ctx);
            if (chosen == null) return false;
            energize(chosen,card.level >= 1 ? 2 : 1); // L1 Supercell: its -1 cooldown can land on the same card twice
            spendAmmo(card);
        },
    },
    wardrum: {
        passive: true,
        use(card) { // nothing to use: it works when it's hit
            showEventText(`${card.formal} can't be used: when it takes damage, you draw ${card.draws} cards.`,"danger");
            return false;
        },
        onDamaged(card,attacker,damage,hitCtx) { // every hit that takes hp (the one that destroys it too): its owner draws the next cards, free
            let owner = hitCtx.stropp;
            let drawn = 0;
            for (let i = 0; i < card.draws; i++) if (drawNextCard(owner)) drawn++;
            if (drawn > 0 && owner == "p1") showEventText(`War Drum: drew ${drawn} card${drawn == 1 ? "" : "s"}!`,"critical");
        },
    },
    zealot: {
        use(card,ctx) {
            let {strmain} = ctx;
            // sacrifice: it leaves the board (the cards behind step forward, so Advance triggers), the rest heal and hit harder this turn
            removeFromGrid(strmain,card);
            grid(strmain).forEach((c) => {
                heal(c,card.stat,strmain);
                if (Object.hasOwn(c,"atk")) addStatMod(c,"atk",{mult: 1 + card.atkboost/100, until: "turn", source: "zealot"});
            });
            showEventText(`Zealot: +${card.stat} hp and +${card.atkboost}% atk this turn!`,"critical");
        },
    },
    atkpotion: {
        use(card,ctx) {
            let chosen = pickOwnAttack(ctx);
            if (chosen == null) return false;
            let atkMult = 1+(card.stat/100);
            if (card.level >= 1) {
                let wrathCount = countCards(ctx.user.inventory,"wrath");
                atkMult += wrathCount*0.1;
            }
            addStatMod(chosen,"atk",{mult:atkMult,source:card.name});
            if (card.level >= 1 && chosen.name == "spearman") chosen.maxammo += 1; // L1 Rage Vial
            if (tryAccess(chosen.effects,"guarded") == false) {
                addEffect(chosen,"guarded",{s:1,t:3});
            }
            chosen.ammo += 1;
        },
    },
    managenerator: {
        use(card,ctx) {
            let {user, strmain} = ctx;
            let overclocked = card.level >= 1 && card.ammo < card.maxammo; // L1 Overclock: the second use each cycle wears it down
            if (overclocked) card.hp -= balanceRules.upgradeRules.managenSecondUseHp; // direct hp (no block or armor)
            user.mana += card.stat;
            let starter = strmain == "p1" ? "c" : "o";
            let elem_id = starter+(grid(strmain).indexOf(card)+1);
            indicators(getPosition(byId(elem_id)),`+${Math.round(card.stat)}`,"mana");
            spendAmmo(card);
            if (overclocked && card.hp <= 0) reapDeadCards(); // it can burn itself out
        },
    },
    dysonsphere: {
        use(card,ctx) {
            let {user, opponent, strmain, stropp} = ctx;
            let summon = () => {
                if (summonCapped(strmain,"solarprism",card.level >= 1 ? {query: "?level=1"} : {})) { // 3.5b: max 3 Prisms; L1 prisms have Sunlight
                    let prism = grid(strmain).filter((c) => c.name == "solarprism").pop();
                    if (card.stat) addStatMod(prism,"atk",{mult: 1 + card.stat/100, source: "dysonsphere"}); // L1 Stellar Array: +25% damage
                }
                let chosen = firstOpp(stropp);
                if (chosen != "Opp") {
                    chosen = opponent.inventory[chosen];
                    if (tryAccess(chosen.effects,"fear") == false) {
                        addEffect(chosen,"fear",{s:1,t:1});
                        changeAttribute(chosen,"coolleft",(x) => x + 1);
                    }
                }
            };
            summon();
            spendAmmo(card);
            if (user == p1 && Object.hasOwn(p1.relics,"hammerhammer")) { // Hammer Hammer: a second Prism (and a second ammo, with no reload check, as before)
                summon();
                card.ammo -= 1;
            }
        },
    },
    clonebox: {
        use(card,ctx) {
            let {strmain, selectMain} = ctx;
            // clones the selected card (slot ids are 1-based; it used to clone the card after it), or the first other card.
            // With no selection there's a 10% chance of an Oblivion instead.
            let toClone = null;
            if (selectMain.length > 0) {
                toClone = cardAt(strmain,Number(selectMain[0].replace(/[co]/,""))-1);
            } else if (randNum(1,10) != 1) {
                toClone = grid(strmain).find((c) => c != card && c.type != "Sentinel");
            }
            if (toClone && toClone.type != "Sentinel") {
                placeCard(strmain,toClone,{freshMods:true});
            } else {
                placeCard(strmain,"oblivion",{freshMods:true});
            }
            spendAmmo(card);
        },
    },
    bank: {
        use(card,ctx) {
            let {user, strmain} = ctx;
            if (card.storedmana > 0) {
                user.mana += card.storedmana;
                let starter = strmain == "p1" ? "c" : "o";
                let elem_id = starter+(grid(strmain).indexOf(card)+1);
                indicators(getPosition(byId(elem_id)),`+${Math.round(card.storedmana)}`,"mana");
                removeFromGrid(strmain,card);
            }
        },
    },

    // ---- Action cards ----
    praise: { // single use (uses: 1): heals every other cultist on your board by all the health you've cost yourself this battle
        use(card,ctx) {
            let amount = ctx.user.selfDamageTaken ?? 0;
            let cultists = grid(ctx.strmain).filter((c) => c != card && c.subtypes?.includes("cultist"));
            if (amount <= 0 || cultists.length == 0) {
                showEventText(amount <= 0 ? "No sacrifice has been made yet.." : "No cultists to hear the praise..","danger");
                return false;
            }
            let starter = ctx.strmain == "p1" ? "c" : "o";
            cultists.forEach((c) => {
                let healed = heal(c,amount);
                let el = byId(starter+(grid(ctx.strmain).indexOf(c)+1));
                if (healed > 0 && el) indicators(getPosition(el),`+${healed}`,"heal");
            });
            showEventText(`Praise the red star! Cultists healed by ${amount}.`,"critical");
        },
    },
    deathtocoda: { // single use: cultists' cooldowns to 0, then per cultist on your board: Burning +1 and 5 damage to every opponent card
        manaCost(card) { // 1 mana off per other cultist on its owner's board (never below 0)
            let side = ["p1","p2"].find((p) => Game[p].inventory?.[card.uid] == card);
            let n = side ? grid(side).filter((c) => c != card && c.subtypes?.includes("cultist")).length : 0;
            return Math.max(0, card.manause - n*(card.discount_per_cultist ?? 1));
        },
        use(card,ctx) {
            let cultists = grid(ctx.strmain).filter((c) => c != card && c.subtypes?.includes("cultist"));
            if (cultists.length == 0) {
                showEventText("No cultists to answer the call..","danger");
                return false;
            }
            let n = cultists.length;
            cultists.forEach((c) => { c.coolleft = 0; });
            let burn = n*(card.burn_per_cultist ?? 1);
            let damage = n*(card.damage_per_cultist ?? 5);
            [...grid(ctx.stropp)].forEach((c) => {
                let burning = c.effects?.burning;
                if (burning) { // stacks onto a fire that's already there
                    burning.attr.s = Number(burning.attr.s) + burn;
                    burning.attr.t = Math.max(Number(burning.attr.t), card.burn_turns ?? 2);
                } else {
                    addEffect(c,"burning",{s:burn,t:card.burn_turns ?? 2});
                }
                damageCard(card,c,damage,ctx.stropp,ctx.strmain);
            });
            reapDeadCards();
            showEventText(`DEATH TO CODA! ${n} cultist${n == 1 ? "" : "s"}: Burning ${burn} and ${damage} damage to every enemy card.`,"critical");
        },
    },
    // ---- Bean Factory archetype (step 1: Bean Can, Bean Materializer; scrap is Game[player].scrap) ----
    beancan: {
        onEnter(card,side) {
            let size = balanceRules.beanFactory.l1Size;
            if (factoryLevel(side) >= 1 && (card.size ?? 0) < size) { // a level 1 Factory: cans start bigger
                card.size = size;
                card.hp = size*balanceRules.beans.hpPerSize;
                card.maxhp = card.hp;
            }
        },
        targeted: true,
        targetsEnemies: true,
        targetPrompt: "Bean Can: click one of your cards or yourself to eat it, or an enemy card to throw it (Esc cancels).",
        use(card,ctx) {
            let target = ctx.selected;
            if (!target) {
                if (ctx.strmain == "p1") showEventText("Click the Bean Can, then a target: your card or yourself to eat it, an enemy card to throw it.","danger");
                return false;
            }
            let size = Math.round((card.size ?? 0)*beanUseMult(ctx.strmain)); // a level 3 Factory: +50%
            let enchanted = !!card.effects?.enchanted;
            if (ctx.selectedSide == ctx.stropp) { // throw
                let damage = Math.round(size*balanceRules.beans.throwMult*(enchanted ? balanceRules.enchanted.throwMult : 1));
                let splash = enchanted ? adjacentCards(ctx.stropp,target) : [];
                let dealt = 0;
                let hit = (c,amount) => { let before = Math.max(0,c.hp); damageCard(card,c,amount,ctx.stropp,ctx.strmain); dealt += before - Math.max(0,c.hp); };
                hit(target,damage);
                splash.forEach((c) => hit(c,size));
                addFactoryXp(ctx.strmain,dealt*balanceRules.beanFactory.xpPerDamage);
                showEventText(`Bean Can thrown for ${damage}${splash.length ? `, splashing ${size} onto ${splash.length} more` : ""}!`,"critical");
                reapDeadCards();
            } else if (target == "plr") { // eat it yourself
                if (enchanted) size = Math.round(size*balanceRules.enchanted.eatMult);
                ctx.user.health += size;
                if (ctx.user == p1) capPlayerHealth();
                showEventText(`Ate a Bean Can: +${size} health.`,"heal");
            } else { // feed it to one of your cards (extra healing becomes block, like other heals)
                if (target == card) return false;
                if (enchanted) size = Math.round(size*balanceRules.enchanted.eatMult);
                let healed = heal(target,size,ctx.strmain);
                let el = byId((ctx.strmain == "p1" ? "c" : "o")+(indexOfCard(ctx.strmain,target)+1));
                if (el) indicators(getPosition(el),`+${healed}`,"heal");
            }
            if (!card.dying) gainScrap(ctx.strmain,balanceRules.beans.scrapReturned); // (a can killed by thorns mid-throw already gave it back in onKilled)
        },
        onKilled(card,killer,ctx) {
            gainScrap(ctx.stropp,balanceRules.beans.scrapReturned); // ctx.stropp is the can's owner
        },
    },
    beanfactory: {
        onEnter(card,side) {
            gainScrap(side,balanceRules.beanFactory.startScrap); // level 0: brings scrap
        },
        use(card,ctx) { // nothing to use: clicking it shows its progress (and spends nothing)
            if (ctx.strmain == "p1") showEventText(factoryProgressText(card),"block");
            return false;
        },
    },
    beanenchanter: {
        use(card,ctx) {
            let cans = grid(ctx.strmain).filter((c) => c.name == "beancan" && !c.dying && !c.effects?.enchanted)
                .sort((a,b) => (b.size ?? 0) - (a.size ?? 0)).slice(0,card.cans ?? 2);
            if (cans.length == 0) {
                if (ctx.strmain == "p1") showEventText("No Bean Cans to enchant.","danger");
                return false;
            }
            if (!spendScrap(ctx.strmain,1)) {
                if (ctx.strmain == "p1") showEventText("Bean Enchanter needs 1 scrap.","danger");
                return false;
            }
            cans.forEach((c) => addEffect(c,"enchanted",{s:1,t:999})); // until the can is used
            card.coolleft = card.cool;
            showEventText(`${cans.length} Bean Can${cans.length == 1 ? "" : "s"} enchanted!`,"block");
        },
    },
    beantruck: {
        takesCans: true, // a Bean Can clicked first, then this card, comes here instead of being eaten
        targeted: true, // click it, then one of your Bean Cans
        targetPrompt: "Bean Truck: click one of your Bean Cans to sell it (Esc cancels).",
        use(card,ctx) {
            let can = ctx.selected;
            if (!can || can == "plr" || can.name != "beancan") {
                if (ctx.strmain == "p1") showEventText("The Bean Truck only takes Bean Cans.","danger");
                return false;
            }
            let rules = balanceRules.beanTruck;
            if (deathModeLevel > 0) { // the cap is time, not coins: once Death Mode starts, nobody's buying
                if (ctx.strmain == "p1") showEventText("Death Mode: the Bean Truck won't sell anymore.","danger");
                return false;
            }
            let coins = Math.round((can.size ?? 0)*beanUseMult(ctx.strmain)*(can.effects?.enchanted ? rules.enchantedMult : 1));
            ctx.user.truckCoins = (ctx.user.truckCoins ?? 0) + coins;
            (ctx.user.beanDeliveries ??= []).push({coins, turns: rules.turns});
            removeFromGrid(ctx.strmain,can);
            gainScrap(ctx.strmain,balanceRules.beans.scrapReturned); // a used can gives its scrap back
            addFactoryXp(ctx.strmain,coins); // coins from selling count as Factory XP
            card.coolleft = card.cool;
            showEventText(`Sold a Bean Can for ${coins} coins: they arrive in ${rules.turns} turns.`,"block");
        },
    },
    beanpackager: {
        takesCans: true, // a Bean Can clicked first, then this card, comes here instead of being eaten
        targeted: true, // click it, then one of your Bean Cans
        targetPrompt: "Bean Packager: click one of your Bean Cans to package it (Esc cancels).",
        use(card,ctx) {
            let can = ctx.selected;
            if (!can || can == "plr" || can.name != "beancan") {
                if (ctx.strmain == "p1") showEventText("The Bean Packager only takes Bean Cans.","danger");
                return false;
            }
            if (can.packaged) {
                if (ctx.strmain == "p1") showEventText("That Bean Can is already packaged.","danger");
                return false;
            }
            let gain = Math.max(1, Math.round((can.size ?? 0)*(card.sizeboost ?? 25)/100));
            can.size += gain; // may pass balanceRules.beans.maxSize: that's the Packager's job
            growHp(can,gain*balanceRules.beans.hpPerSize);
            can.packaged = true;
            card.coolleft = card.cool;
            showEventText(`Packaged: the Bean Can is now Size ${can.size}.`,"block");
        },
    },
    cannedgoods: {
        onEnter(card,side) { // opens straight into its can, then leaves the deck for good
            if (!summonCapped(side,"beancan")) return; // 5 cans already: it stays a card for now
            let can = grid(side).filter((c) => c.name == "beancan").pop();
            can.size = card.cansize ?? can.size;
            can.hp = can.size*balanceRules.beans.hpPerSize;
            can.maxhp = can.hp;
            can.packaged = !!card.canpackaged;
            if (card.canenchanted) addEffect(can,"enchanted",{s:1,t:999});
            removeFromGrid(side,card);
            if (side == "p1" && card.source && p1.deck[card.source]?.name == "cannedgoods") delete p1.deck[card.source];
            if (side == "p1") showEventText(`Canned Goods opened: a Size ${can.size} Bean Can!`,"block");
        },
    },
    conveyorbelt: {
        use(card,ctx) { // nothing to use: it works while it's on the board
            if (ctx.strmain == "p1") showEventText("Conveyor Belt: +1 scrap every time you gain scrap.","block");
            return false;
        },
    },
    beanenhancer: {
        use(card,ctx) {
            let rules = balanceRules.beans;
            let cans = grid(ctx.strmain).filter((c) => c.name == "beancan" && !c.dying && (c.size ?? 0) < rules.maxSize);
            if (cans.length == 0) {
                if (ctx.strmain == "p1") showEventText(grid(ctx.strmain).some((c) => c.name == "beancan") ? `Your Bean Cans are already at Size ${rules.maxSize}.` : "No Bean Cans to enhance.","danger");
                return false;
            }
            if (!spendScrap(ctx.strmain,1)) {
                if (ctx.strmain == "p1") showEventText("Bean Enhancer needs 1 scrap.","danger");
                return false;
            }
            cans.forEach((c) => {
                let gain = Math.min(card.sizegain ?? 5, rules.maxSize - c.size);
                c.size += gain;
                growHp(c,gain*rules.hpPerSize);
            });
            card.coolleft = card.cool;
            showEventText(`${cans.length} Bean Can${cans.length == 1 ? "" : "s"} enhanced!`,"block");
        },
    },
    consume: {
        targeted: true, // click it, then a card (yours or the enemy's)
        targetsEnemies: true,
        targetPrompt: "Consume: click a card below half its max health to eat it (Esc cancels).",
        canEat(card,target) {
            return !!target && target != "plr" && target != card && target.type != "Sentinel" && target.hp > 0
                && target.hp < maxHp(target)*card.threshold/100;
        },
        use(card,ctx) {
            let ability = CARD_ABILITIES.consume;
            let target = ctx.selected;
            let side = ctx.selectedSide ?? ctx.stropp;
            if (target == null) { // the enemy AI (no click): the weakest of your cards it can eat
                target = grid(ctx.stropp).filter((c) => ability.canEat(card,c)).sort((a,b) => a.hp/maxHp(a) - b.hp/maxHp(b))[0];
                side = ctx.stropp;
            }
            if (!ability.canEat(card,target)) {
                if (ctx.strmain == "p1") showEventText(`Consume only eats a card below ${card.threshold}% of its max health.`,"danger");
                return false;
            }
            let gain = Math.max(1, Math.round(maxHp(target)*card.gain/100)); // % of its MAX hp: it's always eaten below half, so current hp gave almost nothing
            killCard(target,side,card);
            reapDeadCards();
            growHp(card,gain);
            spendAmmo(card);
            showEventText(`${card.formal} ate ${target.formal}: +${gain} max health.`,ctx.strmain == "p1" ? "healing" : "danger");
        },
    },
    beanrecycler: {
        takesCans: true, // a Bean Can clicked first, then this card, comes here instead of being eaten
        targeted: true, // click it, then one of your Bean Cans
        targetPrompt: "Bean Recycler: click one of your Bean Cans to crush it (Esc cancels).",
        use(card,ctx) {
            let can = ctx.selected;
            if (!can || can == "plr" || can.name != "beancan") {
                if (ctx.strmain == "p1") showEventText("Bean Recycler only takes Bean Cans.","danger");
                return false;
            }
            let rules = balanceRules.beans;
            let scrap = rules.recycleBase + Math.floor((can.size ?? 0)/rules.recycleSizePerScrap)
                + (factoryLevel(ctx.strmain) >= 3 ? balanceRules.beanFactory.l3RecycleBonus : 0);
            gainScrap(ctx.strmain,scrap);
            killCard(can,ctx.strmain,card); // a destroyed can: its own onKilled gives the usual scrap back too
            reapDeadCards();
            card.coolleft = card.cool;
            showEventText(`Recycled a Size ${can.size} can for ${scrap + rules.scrapReturned} scrap.`,"block");
        },
    },
    beanmaterializer: {
        onEnter(card,side) {
            gainScrap(side,balanceRules.beans.materializerScrap); // stand-in starting scrap until the Factory exists
        },
        use(card,ctx) {
            let cap = balanceRules.summonCaps.beancan;
            if (grid(ctx.strmain).filter((c) => c.name == "beancan").length >= cap) {
                if (ctx.strmain == "p1") showEventText(`You already have ${cap} Bean Cans.`,"danger");
                return false;
            }
            if (!spendScrap(ctx.strmain,balanceRules.beans.scrapPerCan)) {
                if (ctx.strmain == "p1") showEventText(`Bean Materializer needs ${balanceRules.beans.scrapPerCan} scrap.`,"danger");
                return false;
            }
            summonCapped(ctx.strmain,"beancan");
            let can = grid(ctx.strmain).filter((c) => c.name == "beancan").pop();
            addFactoryXp(ctx.strmain,(can?.size ?? 0)*balanceRules.beanFactory.xpPerSize);
            card.coolleft = card.cool;
            showEventText("A Bean Can rolls out!","block");
        },
    },
    ritual: {
        use(card,ctx) {
            showEventText("Cultists Summoned...","danger");
            for (let i =0; i<card.cultist_spawns;i++) {
                placeCard(ctx.strmain,"cultist",{freshMods:true});
            }
            let loss = card.health_sacrifice; // was card.sacrifice (undefined), which made health NaN
            // (no safety net here: Ritual can kill you, on purpose) // ! safety removed to punish non-careful players
            selfDamage(ctx.user,loss);
        },
    },
    ashcore: {
        use(card,ctx) {
            showEventText("It's quite smoky in here..","danger");
            let ash = card.level >= 1 ? {...structuredClone(cards.ash), level: 1} : "ash"; // L1 Burnt to a Crisp: Smoked Lungs Ash
            addToBattleDeck(ctx.stropp,ash);
            addToBattleDeck(ctx.stropp,ash);
        },
    },
    drawback: {
        use(card,ctx) { // planning card: your next draw goes to the bottom, and your draw pile is shown until it reshuffles
            if (ctx.user != p1 || !p1.drawarr) return false; // the enemy draws at random: nothing to plan
            let rest = p1.drawarr.length - p1.drawarrindex;
            if (rest > 1) {
                let [top] = p1.drawarr.splice(p1.drawarrindex,1);
                p1.drawarr.push(top);
                showEventText(`${p1.battledeck[top]?.formal ?? top} sent to the bottom of your draw pile.`,"block");
            }
            p1.drawRevealed = true; // cleared by reload()
            showNextCard();
        },
    },
    armageddon: {
        use(card,ctx) { // a countdown on its user (a player effect both bars show); PLAYER_EFFECT_EXPIRES.armageddon is the blast
            let {turns, damage} = balanceRules.armageddon;
            addPlayerEffect(ctx.strmain,"armageddon",{time: turns, judgement: card.level >= 1}); // L1 Judgement: the blast skips the enemy's turn
            showEventText(`ARMAGEDDON in ${turns} turns: ${damage} damage to every card!`,"critical");
        },
        intent() { return `ARMAGEDDON (${balanceRules.armageddon.turns} turns)`; },
    },
    hotpotato: {
        use(card,ctx) {
            let newcard = structuredClone(card);
            if (Object.keys(ctx.opponent.inventory).length >= 10) {
                showEventText("Their grid is full!","danger");
                return false; // used to delete their first card to make room: a free kill
            }
            if (card.level >= 1) newcard.manause += balanceRules.upgradeRules.hotPotatoManaStep; // L1 Up the Ante: each pass costs more
            placeCard(ctx.stropp,newcard);
            removeFromGrid(ctx.strmain,card);
        },
    },
    fishingrod: {
        use(card,ctx) {
            let {opponent, strmain, stropp, selectOpp} = ctx;
            let chosenCard = selectOpp.length > 0
                ? cardAt(stropp,Number(selectOpp[0].replace(/[co]/,""))-1)
                : opponent.inventory[firstOpp(stropp)];
            if (!chosenCard || chosenCard.type == "Sentinel" || chosenCard.unstealable) {
                return false; // nothing to catch, and sentinels can't be stolen
            }
            placeCard(strmain,chosenCard,{freshMods:true});
            removeFromGrid(stropp,chosenCard);
            card.coolleft = card.cool;
        },
    },
    deafeningscream: {
        use(card,ctx) {
            let {user, opponent, strmain, stropp, selectOpp} = ctx;
            let chosens = getFirstCards(opponent.inventory,selectOpp.length > 0 ? selectOpp : [1,2,3,4,5,6],2,true);
            chosens.forEach((chosen) => {
                let positions = [-1,1,-4,4]; // behind, front, up, down
                let pos = grid(stropp).indexOf(chosen);
                positions.forEach((p) => {
                    if (grid(stropp)[pos+p] != undefined) {
                        let chosen = grid(stropp)[pos+p];
                        addEffect(chosen,"fear",{s:card.stat[0],t:1},true,{s:card.stat[0]});
                    }
                });
                damageCard(card,chosen,card.atk,stropp,strmain);
            });
            // 3.5b: repeatable. 1st Scream ×2 atk for your cheesedino cards on the grid, each later one +25% more
            // (×2.25, ×2.5…); the self-bleed on Cheese Dino grows 20 → 30 → 40. Grid cards only.
            user.screams = (user.screams ?? 0) + 1;
            if (grid(strmain).some((c) => c.name == "sentinel_cheesedino")) {
                let chosen = grid(strmain).find((c) => c.name == "sentinel_cheesedino");
                let bleed = card.stat[1] + 10*(user.screams-1);
                addEffect(chosen,"bleeding",{s:bleed,t:2},true,{s:bleed});
            }
            grid(strmain).forEach((chosen) => {
                if (chosen.subtypes?.includes("cheesedino")) {
                    let had = chosen.statMods?.some((m) => m.source == "deafeningscream");
                    addStatMod(chosen,"atk",{mult: had ? 1.25 : 2, source:"deafeningscream"}); // same-source mults add
                }
                if (chosen.subtypes?.includes("cheesedino") && Object.hasOwn(chosen,"coolleft")) {
                    chosen.coolleft = 0;
                }
            });
        },
    },
    cleaverdash: {
        use(card,ctx) {
            let {user, opponent, strmain, stropp, selectOpp} = ctx;
            let cleavers = grid(strmain).filter((c) => c.name == "cleaver").slice(0,2);
            if (cleavers.length == 0) {
                if (user == p1) showEventText("Cleaver Dash needs a Cleaver on your board.","danger");
                return false; // nothing spent
            }
            let dino = grid(strmain).find((c) => c.name == DINO);
            if (dino) {
                let from = indexOfCard(strmain,dino);
                moveCard(strmain,dino,from-card.stat[0]); // forward = toward the front (index 0); fewer if he reaches it
                showEventText(`Cheese Dino lunged ${from-indexOfCard(strmain,dino)} space(s) forward!`,"critical");
            }
            let damage = cleavers.reduce((sum,c) => sum + (c.atk ?? 0), 0);
            let target = selectOpp.length > 0 ? idsToCard(opponent.inventory,[selectOpp[0]])[0] : opponent.inventory[firstOpp(stropp)];
            if (target) {
                let neighbours = adjacentCards(stropp,target); // before the hit: a kill shifts the grid
                damageCard(card,target,damage,stropp,strmain);
                neighbours.forEach((c) => damageCard(card,c,card.stat[1],stropp,strmain));
            } else {
                opponent.health -= applyMitigation(user,opponent,damage); // empty grid: the player takes it (as Deadstep)
            }
            if (card.level >= 1) { // L1 Baited Path: 2 armed Bear Traps at random spots on your board
                for (let i = 0; i < 2 && grid(strmain).length < 10; i++) {
                    let trap = placeCard(strmain,"beartrap",{freshMods:true});
                    if (!trap) break;
                    trap.activated = true;
                    trap.activating = false;
                    moveCard(strmain,trap,randNum(0,grid(strmain).length-1));
                }
            }
            card.coolleft = card.cool;
        },
    },
    reflectionofradiance: {
        use(card,ctx) {
            let {user, strmain} = ctx;
            if (!Object.hasOwn(user.relics ?? {},"redstarmedallion")) {
                if (user == p1) showEventText("Reflection of Radiance needs the Red Star Medallion.","danger");
                return false; // nothing spent
            }
            let [healAmount, maxHpGain, strength] = card.stat;
            let dino = grid(strmain).find((c) => c.name == DINO);
            if (dino) {
                heal(dino,healAmount,strmain);
                growHp(dino,maxHpGain);
            }
            // only the first Strength effect counts in applyMitigation, so add to that one
            let key = arrFirst(Object.keys(user.effects),"strength");
            if (key) user.effects[key].attr.multiplier += strength;
            else addPlayerEffect(strmain,"strength",{multiplier:strength,time:1});
            showEventText(`Radiance reflected! +${strength} Strength`,"critical");
        },
    },
    dinosaurtooth: {
        use(card,ctx) {
            let {user, opponent, strmain, stropp, selectOpp} = ctx;
            let dino = grid(strmain).find((c) => c.name == DINO);
            if (!dino) {
                if (user == p1) showEventText("Dinosaur Tooth needs Cheese Dino on your board.","danger");
                return false; // nothing spent
            }
            let target = selectOpp.length > 0 ? idsToCard(opponent.inventory,[selectOpp[0]])[0] : opponent.inventory[firstOpp(stropp)];
            if (!target) {
                if (user == p1) showEventText("No enemy card to bite.","danger");
                return false; // checked before Dino bleeds, so a refused use costs nothing
            }
            if (!(dino.effects.bleeding?.attr?.s > 0)) addEffect(dino,"bleeding",{s:5,t:1}); // not bleeding: he bleeds 5 first
            let bleed = dino.effects.bleeding?.attr?.s ?? 0; // read after, so that new bleed is what gets shared
            let [mainShare, sideShare] = card.stat;
            let bite = (c,share) => {
                let s = Math.round(bleed*share);
                if (s > 0) addEffect(c,"bleeding",{s:s,t:2},true,{s:s});
            };
            bite(target,mainShare);
            adjacentCards(stropp,target).forEach((c) => bite(c,sideShare));
            card.coolleft = card.cool;
        },
    },
    hollowcore: {
        use(card,ctx) {
            showEventText("Memory materialized.","void");
            placeCard(ctx.strmain,"memory",{freshMods:true}); // single use (uses: 1; it used to make a Memory every turn)
        },
    },
    memory: {
        onAllyEnter(card,newcomer) {
            if (newcomer.name != "memory") card.storage = structuredClone(newcomer); // stores the last card drawn
        },
        use(card,ctx) {
            if (Object.keys(card.storage).length == 0) {
                showEventText("No memories found.","void");
                return false;
            }
            placeCard(ctx.strmain,card.storage,{freshMods:true});
            showEventText(`Memory of ${card.storage.formal} restored.`,"void");
        },
    },
    // player_effect cards: uses: 1, so useCardNow takes them off the grid after use
    enrage: {
        use(card,ctx) { addPlayerEffect(ctx.strmain,"strength",{multiplier:card.stat,time:1}); },
    },
    iou: { // Greg's: mana from your debt (balanceRules.iou), then 1 shield (a defense effect that blocks the next hit)
        use(card,ctx) {
            let debt = Math.max(0,-(ctx.user.coins ?? 0)); // only Greg can be in debt
            let mana = iouMana(debt);
            ctx.user.mana += mana;
            addPlayerEffect(ctx.strmain,"defense",{multiplier:0,time:2,defended:false});
            if (ctx.user == p1) showEventText(mana > 0 ? `IOU: +${mana} mana from ${debt} debt, and a shield!` : "IOU: no debt to cash in, but you get a shield.","mana");
        },
    },
    defensivestance: {
        use(card,ctx) { addPlayerEffect(ctx.strmain,"defense",{multiplier:card.stat,time:2,defended:false,}); },
    },
    shield: {
        use(card,ctx) { addPlayerEffect(ctx.strmain,"block",{block:card.stat[0],decay:card.stat[1],time:3,bash:card.level >= 1}); }, // 3.5b: block = stat[0] (60), −stat[1] per turn; L1 Shield Bash (PLAYER_EFFECT_EXPIRES.block)
    },

    // ---- Object cards ----
    prismbeacon: {
        preventDeath(card,owner) {
            if (card.deactivated) { card.hp = 0; return true; }
            card.deactivated = true;
            card.hp = 0;
            card.effects = {};
            card.restoreIn = balanceRules.prismBeacon.restoreTurns;
            let beacons = grid(owner).filter((c) => c.name == "prismbeacon");
            if (beacons.every((c) => c.deactivated)) {
                beacons.forEach((c) => removeFromGrid(owner,c));
                showEventText(`Every Prism Beacon is down: ${Game[owner].formal ?? "they"} can be hurt!`,"critical");
            } else {
                showEventText(`Prism Beacon deactivated! Restored in ${card.restoreIn} turns`,"danger");
            }
            return true;
        },
    },
    prismaticstar: {
        use(card,ctx) { // moves to the other side, armed to shatter at that side's turnover
            if (grid(ctx.stropp).length >= 10) {
                if (ctx.user == p1) showEventText("Their grid is full!","danger");
                return false;
            }
            let thrown = structuredClone(card);
            thrown.armed = true;
            placeCard(ctx.stropp,thrown);
            removeFromGrid(ctx.strmain,card);
        },
        enemyCanUse(card) { return !card.armed; }, // the enemy throws it once; it doesn't throw back a star you returned
        intent() { return "throw → your board"; },
    },
    beartrap: {
        use(card) { card.activating = true; }, // armed at its side's turnover (the end of the turn it was used)
        enemyCanUse(card) { return !card.activated && !card.activating; }, // the enemy arms its traps too (objects only act when allowed)
        intent() { return "arm trap"; },
        neighbourHit(trap,hitCard,attacker,damage,hitCtx) { // a card next to it is hit: halves that hit, counters for full atk
            if (trap.activated != true) return damage;
            snapTrap(trap,attacker,trap.atk,hitCtx);
            return Math.round(damage/2);
        },
        beforeDamaged(trap,attacker,damage,hitCtx) { // the trap itself is hit: counters for half atk (the hit isn't reduced)
            if (trap.activated != true || !attacker || attacker == trap) return;
            snapTrap(trap,attacker,Math.round(trap.atk/2),hitCtx);
        },
    },

    // ---- Sentinel cards (useCardNow spends the charge first) ----
    sentinel_cheesedino: {
        use(card,ctx) {
            showEventText("CARD MARKED!","critical");
            // marks the selected enemy card, or the first one (used to always look at p2 and index by the slot id string)
            let chosen = ctx.selectOpp.length > 0 ? idsToCard(ctx.opponent.inventory,[ctx.selectOpp[0]])[0] : grid(ctx.stropp)[0];
            if (chosen) addEffect(chosen,"marked",{s:1,t:1});
        },
    },
};
/** Bear Trap snaps the attacker: hits it for `damage`, bleeds (stat, 2 turns) and stuns it (1 turn), then disarms and cools down. */
function snapTrap(trap,attacker,damage,hitCtx) {
    showEventText("Bear Trap snapped!","critical");
    trap.coolleft = trap.cool;
    trap.activated = false; // disarmed first, so the counter-hit can't set it off again
    trap.activating = false;
    damageCard(trap,attacker,damage,hitCtx.strmain,hitCtx.stropp);
    addEffect(attacker,"bleeding",{s:trap.stat,t:2},true,{s:trap.stat});
    addEffect(attacker,"stunned",{s:1,t:1},true,{t:1});
}
/** The Attack card of yours a buff goes to: the first selected one, else your first Attack card. null if you have none. */
function pickOwnAttack(ctx) {
    let chosen = grid(ctx.strmain).find((c) => c.type == "Attack");
    if (chosen == null) return null;
    let picked = ctx.selectMain.length > 0 && getFirstWithValue(idsToCard(ctx.user.inventory,ctx.selectMain),"type","Attack",true);
    return picked || chosen;
}
/** Energy Capsule: the card is ready now, +1 ammo, and its cooldown drops by 1 for good (once per card). */
function energize(chosen,maxCuts = 1) {
    chosen.coolleft = 0;
    chosen.ammo += 1;
    if (chosen.cool > 1 && (chosen.capsuleCooled ?? 0) < maxCuts) { // 3.5b: the permanent -1 cooldown once per card (twice from an upgraded capsule), never below 1
        chosen.cool -= 1;
        chosen.capsuleCooled = (chosen.capsuleCooled ?? 0) + 1;
    }
}
/** Shield Destruction & Restoration */
function resetShield(card) {
    card.shieldLeft = 0;
    card.shieldcoolleft = card.shieldcool;
}
/** One use of ammo; at 0 the card goes on cooldown and reloads. Returns true when it reloaded. */
function spendAmmo(card) {
    card.ammo -= 1;
    if (card.ammo <= 0) {
        card.coolleft = card.cool;
        card.ammo = card.maxammo;
        return true;
    }
    return false;
}
/** Uses a card. One board redraw at the end, however many hits the card causes. */
function useCard(...args) {
    return batchRender(() => {
        let result = useCardNow(...args);
        ["p1","p2"].forEach((side) => grid(side).forEach((c) => clearStatMods(c,(m) => m.source == "shift")));
        return result;
    });
}
function useCardNow(element = null,opp = null,index = null,select = null,selectp) {
    let id;
    let fid;
    let findex; // first index, the index of the first selected card (if given, defaults to card 1)
    let fmain;
    let fattacked;
    let selected;
    let opponent;
    let user;
    let stropp;
    let strmain;
    let selectMain = [];
    let selectOpp = []; 
    // if there is an element, get the id and get the index then get the card
    if (element != null) {
        id = element.getAttribute("id");
        index = Number(id.replace("c",""))-1;
    } else {
        if (index != null) {
            element = document.getElementById("o"+(index+1));
            id = element.getAttribute("id");
        }
        
    }
    // apply variables to determine opponent, player, text, etcc
    if (opp == true) {
        opponent = p1;
        user = p2;
        stropp = "p1";
        strmain = "p2";
        if (select != null) { // if a selected card to attack is given, then it will handle it here. 
            selected = Game[selectp].inventory[select];
            fmain = selectp;
            findex = index;
        }
        
    } else {
        opponent = p2;
        user = p1;
        stropp = "p2";
        strmain = "p1";
        selectMain = selectedCards.filter(x => x.includes("c"));
        selectOpp = p1.blinded && user == p1 ? [] : selectedCards.filter(x => x.includes("o")); // Crimson Telescope: no enemy picks
        if (selectMain.length > 0) {
            // your own selected card (used as the heal target). It used to read the enemy grid, off by one.
            selected = cardAt("p1",Number(selectMain[0].replace("c",""))-1);
        }
        if (select == "plr") {
            selected = "plr"; // targeted heal on yourself (Phase 4.8)
        } else if (select != null) {
            selected = Game[selectp ?? "p1"].inventory[select] ?? selected; // targeted use: uid of a card (an enemy one for a thrown Bean Can)
        }
        
        if (selectedCards.length > 0) {
            findex = Number(selectedCards[0].replace(/[co]/,""));
        }

    }
    
    if (Object.keys(user.inventory).length < index+1) {
        return false;
    } else {
        let card = cardAt(strmain,index);
        let ability = CARD_ABILITIES[card.name] ?? {};
        let ctx = {user, opponent, strmain, stropp, selectMain, selectOpp, selected, selectedSide: opp == true ? null : (select != null && select != "plr" ? (selectp ?? "p1") : null), index, extraatk: 0, differentAttack: false, firstTarget: null};
        if (tryAccess(card.effects,"stunned") != false || tryAccess(card.effects,"frozen") != false) {
            return false;
        }
        if (card.moved) {
            if (user == p1) showEventText(`${card.formal} was moved this turn and can't act.`,"danger");
            return false;
        }
        let price = bloodPrice(user,manaCost(card));
        if (!price.ok && price.reason && user == p1 && !(card.coolleft > 0)) showEventText(price.reason,"danger");
        if (price.ok) {
            /// WHEN APPLYING EFFECTS: TO ALLY, DO TURN+1 | TO ENEMY, DO TURN
            if (Object.hasOwn(card,"coolleft") && card.coolleft > 0) {
                if (Object.hasOwn(card,"evadecool")) {

                } else {
                    return false;
                }
            }
            if (tryAccess(card,"activated") || tryAccess(card,"activating")) {
                if (user == p1) showEventText(`${card.formal} is already ${card.activated ? "armed" : "arming"}.`,"danger");
                return false;
            }
            if (card.type == "Attack" && card.reach) {
                // Phase 4.14: a reach card only fires at a valid target (checked before anything is spent)
                let chosen = selectOpp.length > 0 ? getFirstCards(opponent.inventory,selectOpp,1,false) : null;
                let ok = chosen ? reachTargets(card,stropp).includes(chosen) : attackTargets(card,stropp,strmain).length > 0;
                if (!ok) {
                    if (user == p1) showEventText(chosen ? `${card.formal} can't reach that card (${REACH_TEXT[card.reach]}).` : `${card.formal} has no card in reach.`,"danger");
                    return false;
                }
            }
            if (element != null) {
                // add border effect to card
                let wrapper = byId(element.id+"-cardwrapper");
                if (wrapper) wrapper.classList.add("used");
                window.setTimeout(unborder,500,id);
            }
            if (user == p1 && Object.hasOwn(p1.relics,"frostyhorn") && card.name != "froster" && p1.frostyHornTurn != turns) {
                // if you have frosty horn, immediately make froster's cooldown 0
                let chosen;
                for (let i = 0; i < Object.keys(p1.inventory).length; i++) {
                    let card = cardAt("p1",i);
                    if (card.name == "froster" && card.coolleft > 0) {
                        chosen = card;
                        break;
                    }
                }
                if (chosen != null) {
                    chosen.coolleft = 0;
                    p1.frostyHornTurn = turns; // once per turn
                    showEventText("Froster Summoned!","frost");
                }
                
            }
            if (Object.hasOwn(card.effects,"harness")) {
                // the first attribute, scale, determines mana gained
                opponent.mana += card.effects.harness.attr.s;
            }
            if (card.subtypes?.includes("cheesedino")) {
                if (Object.keys(user.deck).includes("sentinel_cheesedino")) {
                    addCharge(user.deck.sentinel_cheesedino,1);
                }
                let gridDino = grid(strmain).find((c) => c.name == "sentinel_cheesedino");
                if (gridDino) {
                    addCharge(gridDino,1);
                }
            }
            if (card.type == "Attack") {
                let shift = shiftBonusAtk(card,strmain); // Phase 4.13: Advance stacks + Rearguard, for every hit of this attack
                if (shift > 0) addStatMod(card,"atk",{add: shift, until: "turn", source: "shift"});
                card.advanceStacks = 0;
                let targetUids = attackTargets(card,stropp,strmain);
                let attacked = targetUids[0];
                let extraatk = 0;
                if (hasMod(user,"RedStarMedallion")) {
                    // deal extra damage with redstarmedallion, equivalent to scale*healthdiff/10
                    let cm = modValue(user,"RedStarMedallion");
                    let zextra;
                    if (user == p1) {
                        zextra = cm*((p1.maxhealth-p1.health)/10);
                    } else {
                        zextra = cm*((enemies[p2.name].health-p2.health)/10);
                    }
                    extraatk += Math.round(zextra);
                }
                let extracount = 0;
                for (let i = 0; i < card.effects.length; i++) {
                    
                }
                if (Object.hasOwn(card.effects,"bubbly")) {
                    // do extra atk and gain extra hp if bubbly
                    let cm = card.effects.bubbly.attr.s;
                    extraatk += Math.round(card.atk*(cm/100));
                    card.hp += Math.round(card.hp*(cm/300));
                }
                
                if (user == p1 && Object.hasOwn(p1.relics,"morningglory") && turns == 0) {
                    extraatk += Math.round(card.atk*p1.relics.morningglory.attr);
                }
                if (user == p1 && Object.hasOwn(p1.relics,"quincyspillar") && card.atk+extraatk < 45) {
                    p1.coins += p1.relics.quincyspillar.attr;
                }
                if (user == p1 && Object.hasOwn(p1.relics,"quincychainsaw") && deathModeLevel > 0) { // once death mode is active
                    extraatk += Math.round(card.atk*(p1.relics.quincychainsaw.attr/100));
                }
                // CARD POWERS THAT ARE NOT OPPONENT CARD-BASED
                if (ability.beforeAttack) {
                    ctx.extraatk = extraatk;
                    ctx.firstTarget = attacked;
                    ability.beforeAttack(card,ctx);
                    extraatk = ctx.extraatk;
                }
                // Eclipsed Toxin: a poisoned enemy card hits for less (attr% of its whole attack)
                if (user == p2 && p1.relics?.eclipsedtoxin && card.effects?.poison) {
                    extraatk -= Math.round((card.atk+extraatk)*p1.relics.eclipsedtoxin.attr/100);
                }
                // HANDLE OPP/CARD DAMAGE
                if (attacked == "Opp") {
                    if (card.sound != undefined) {
                        playAudio("sounds/"+card.sound);
                    } else {
                        playAudio("sounds/sword.mp3");
                    }
                    let damage = applyMitigation(user,opponent,card.atk+extraatk,{ignoreBlock: card.unblockable});
                    opponent.health -= damage; // used to subtract the raw atk, ignoring block/defense it had just used up
                    ability.onHitPlayer?.(card,ctx);
                } else {
                    // PRE DAMAGE EFFECTS
                    // get the attacked card
                    let zeattacked = opponent.inventory[attacked];
                    let differentAttack = false; // VARIABLE USED TO DISABLE DEFAULT FIRST SELECTED ATTACK, USED FOR CARDS THAT ATTACK MULTIPLE CARDS
                    
                    if (selectOpp.length > 0) {
                        zeattacked = getFirstCards(opponent.inventory,selectOpp,1,false);
                        attacked = Number(selectOpp[0].replace(/[co]/,""))-1;
                    }
                    // Phased: the attack passes through the main target (no damage, no effects from this attack)
                    let wasPhased = Object.hasOwn(zeattacked.effects,"phased") && !card.unblockable; // Ray Gun hits phased cards
                    let phasedHp = zeattacked.hp;
                    let phasedEffects = wasPhased ? structuredClone(zeattacked.effects) : null;
                    // heal attacked if current card is confused
                    if (Object.hasOwn(card.effects,"confused")) {
                        zeattacked.hp += card.atk*2;
                    }
                    if (hasMod(user,"FlameTouch")) {
                        let cm = getMod(user,"FlameTouch").values;
                        addEffect(zeattacked,'burning',{s:cm[0],t:cm[1]});
                    }
                    if (user == p1) runRelicHooks("onAttack",card,zeattacked,{stropp, strmain}); // R-14: e.g. Soul Lantern
                    if (tryAccess(user.relics,"feebolumbullets") && tryAccess(card,"subtypes",[]).includes("shoot")) {
                        addEffect(zeattacked,"brittle",{s:1,t:2});
                    }
                    if (ability.onHit) {
                        ctx.extraatk = extraatk;
                        ctx.differentAttack = differentAttack;
                        ability.onHit(card,zeattacked,ctx);
                        extraatk = ctx.extraatk;
                        differentAttack = ctx.differentAttack;
                    }
                    if (user == p1 && Object.hasOwn(p1.relics,"mammothtusk") && card.name == "spearman") {
                        let count = grid("p1").filter((c) => c.name == "spearman").length;
                        if (count < 3) {
                            extraatk -= Math.round(card.atk*0.25); // -25% damage with fewer than 3 spearmen (used to heal the target 30%)
                        } else {
                            damageCard(card,zeattacked,Math.round(card.atk*0.65),stropp,strmain); // +65%, as the relic says (was 50%)
                        }
                    }
                    CARD_ABILITIES[zeattacked.name]?.whenAttacked?.(zeattacked,card,ctx); // the target's own reaction (Sandstorm)
                    if (card.cardmods.includes("infernalfoil")) {
                        if (randNum(1,5) == 5) {
                            extraatk += 25;
                            addEffect(zeattacked,"burning",{s:3,t:1});
                        }
                    }
                    
                    /* MAIN DAMAGE (deals damage to opponent themselves) */

                    let line = reachPool(stropp); // non-action cards, before the hit shifts anything
                    let at = line.indexOf(zeattacked);
                    // Longsper L1 Skewer: the cards it runs through take +skewerbonus if they were already burning, then get Burning I
                    let skewered = (!differentAttack && card.reach == "pierce" && card.skewerbonus && card.level >= 1) ? [zeattacked, at >= 0 ? line[at+1] : null].filter(Boolean) : [];
                    let wasBurning = new Set(skewered.filter((c) => c.effects?.burning));
                    let skewerBonus = (c) => wasBurning.has(c) ? card.skewerbonus : 0;
                    if (!differentAttack) damageCard(card,zeattacked,card.atk+extraatk+skewerBonus(zeattacked),stropp,strmain,{overflow: true});
                    if (!differentAttack && card.reach == "pierce" && at >= 0 && line[at+1]) {
                        damageCard(card,line[at+1],card.atk+extraatk+skewerBonus(line[at+1]),stropp,strmain); // Lancer: the card behind takes a full hit
                    }
                    skewered.filter((c) => c.hp > 0).forEach((c) => addEffect(c,"burning",{s:1,t:2},true,{s:1})); // stacks: +1 on a card already burning
                    if (!differentAttack && card.centersplash && at >= 0) {
                        // Mortar: both neighbours take 25%..60% atk, more the closer the target is to the middle of the line
                        // L1 LAUNCH THE NUKES!: the neighbours' neighbours take the same splash, and everything hit gets Poison (card.poison)
                        let pct = centerSplashPct(at,line.length);
                        let nukes = card.level >= 1;
                        let splashed = (nukes ? [line[at-2],line[at-1],line[at+1],line[at+2]] : [line[at-1],line[at+1]]).filter(Boolean);
                        splashed.forEach((c) => damageCard(card,c,Math.round((card.atk+extraatk)*pct),stropp,strmain));
                        if (nukes && card.poison) [zeattacked,...splashed].filter((c) => c.hp > 0).forEach((c) => addEffect(c,"poison",{s:card.poison,t:4},true,{s:card.poison}));
                    }
                    // Brute targeting: the second card in line takes a full hit too
                    if (!differentAttack && targetUids.length > 1 && selectOpp.length == 0) {
                        let second = opponent.inventory[targetUids[1]];
                        if (second && second != zeattacked) damageCard(card,second,card.atk+extraatk,stropp,strmain,{overflow: true});
                    }
                    if (Object.hasOwn(zeattacked.effects,"bubbly")) {
                        // heal for x% of the damage taken based off of bubbly effect scale 
                        zeattacked.hp += Math.round(zeattacked.effects.bubbly.attr.s*(card.atk+extraatk)/100);
                    }

                    /* UNMAIN DAMAGE */
                    if (ability.afterHit) {
                        ctx.extraatk = extraatk;
                        ability.afterHit(card,zeattacked,ctx);
                    }
                    if (wasPhased) {
                        zeattacked.hp = phasedHp;
                        zeattacked.effects = phasedEffects; // a real copy (it used to "restore" the same object)
                        clearStatMods(zeattacked,(m) => typeof m.until == "string" && m.until.startsWith("effect:") && !phasedEffects[m.until.slice(7)]);
                    }
                }
                if (spendAmmo(card)) ability.onReload?.(card,ctx);
            }
            if (card.type == "Healing") {
                
                playAudio("sounds/heal.mp3");
                let zechosen;
                if (card.healAll) { // Phase 4.14c Grand Feast: every card of yours to full, and you +healAll
                    grid(strmain).forEach((c) => { if (c != card) heal(c,maxHp(c)-c.hp,strmain); });
                    if (user == p1) { user.health += card.healAll; capPlayerHealth(); }
                    else user.health = Math.min(enemies[p2.name]?.health ?? Infinity, user.health + card.healAll);
                    showEventText(`${card.formal}! Everything healed.`,"critical");
                    zechosen = "feast";
                } else if (selected != null) {
                    zechosen = selected;
                } else {
                    let chosen;
                    for (let i = 0; i < Object.keys(user.inventory).length; i++) {
                        let tempchosen = cardAt(strmain,i);
                        if (tempchosen.type == "Attack") {
                            chosen = tempchosen;
                            break;
                        }
                    }
                    if (chosen == null) {
                        let min = Number.POSITIVE_INFINITY;
                        for (let i = 0; i < Object.keys(user.inventory).length; i++) {
                            let tempchosen = cardAt(strmain,i);
                            if (tempchosen.hp < min) {
                                chosen = tempchosen;
                                min = chosen.hp;
                            }
                        }
                    }
                    zechosen = chosen;
                    if (zechosen == null) {
                        zechosen = "plr";
                    }
                }
                let healmult = 1;
                if (hasItem("p1","pinklily",1)) {
                    healmult += 0.1;
                }
                if (hasItem("p1","pinklily",7)) {
                    healmult += 0.4;
                }
                ctx.healmult = healmult;
                if (zechosen == "plr") {
                    user.health += Math.round(card.heal*healmult);
                    ability.onHealPlayer?.(card,ctx);
                    if (user == p1) capPlayerHealth(); // overflow goes into a Life Capsule
                } else if (zechosen != "feast") {
                    if (!tryAccess(zechosen.effects,"poison") || ability.healsPoisoned) { // you cannot heal poison (except cards marked healsPoisoned)
                        if (ability.healCard) {
                            ability.healCard(card,zechosen,ctx);
                        } else {
                            heal(zechosen,card.heal*healmult,strmain);
                            let starter = strmain == "p1" ? "c" : "o";
                            let elem_id = starter+(grid(strmain).indexOf(zechosen)+1);
                            indicators(getPosition(byId(elem_id)),`+${Math.round(card.heal*healmult)}`,"heal");
                            ability.afterHeal?.(card,zechosen,ctx);
                        }
                        if (hasItem("p1","pinklily",3)) {
                            addEffect(zechosen,"bubbly",{s:10,t:2,d:5},true,{s:10});
                            addEffect(zechosen,"regeneration",{s:10,t:2,d:5},true,{s:10});
                        }
                        if (hasItem("p1","pinklily",7)) {
                            for (let effect in zechosen.effects) {
                                if (effect.type == "bad") {
                                    delete zechosen.effects[effect];
                                }
                            }
                        }
                        if (hasItem("p1","pinklily",12)) {
                            addEffect(zechosen,"strength",{s:30,t:1});
                        }
                    }

                }

                if (!Object.hasOwn(card,"uses")) {
                    card.ammo -= 1;
                    if (card.ammo <= 0) {
                        card.coolleft = card.cool;
                        card.ammo = card.maxammo;
                    }
                } else {
                    card.uses -= 1;
                    if (card.uses <= 0) {
                        removeFromGrid(strmain,card);
                        
                    }
                }
            }
            if (card.type == "Sentinel") {
                if (card.charge < card.ability.chargeuse) {
                    return;
                }
                card.charge -= card.ability.chargeuse;
                if (card.name == DINO && user.deck[DINO]) user.deck[DINO].charge = card.charge;
            }
            if (card.type == "Support") playAudio("sounds/item.mp3");
            if (ability.use && ability.use(card,ctx) === false) return false;
            if (card.type != "Healing" && Object.hasOwn(card,"uses")) { // single-use cards (uses: 1, player_effect cards too); Healing counts its own above
                card.uses -= 1;
                if (card.uses <= 0) removeFromGrid(strmain,card);
            }
                payCardMana(user,manaCost(card)); // Red Star Staff: missing mana costs health
                card.exposed = true; // Exposure (Phase 4.2): it acted, so it's the enemy's target until our next turn
                if (user == p1) p1.cardsUsedThisTurn = (p1.cardsUsedThisTurn ?? 0) + 1; // Sleep Mask
                card.actedThisTurn = true; // Rock Charm: acting this turn means no armor at the end of it; reset when your turn starts
                card.stoneArmor = 0; // acting drops the card's Rock Charm armor
                // cards on the other side that react to this use (Spirit Staff)
                grid(stropp).forEach((c) => CARD_ABILITIES[c.name]?.onEnemyUse?.(c,card,ctx));
                ability.afterUse?.(card,ctx);
            }
        if (tryAccess(card,"exhaust")) {
            exhaustCard(user,tryAccess(card,"source",""));
        }
        if (card.fx) card.fx.cool = card.coolleft ?? null; // going on cooldown after use isn't shown as a change
    }
    update();
}
// -- TARGETED HEALING (Phase 4.8)
// In use mode, clicking a usable Healing card arms it (pendingHeal = its uid). The next click picks the target:
// one of your cards or your player bar. Clicking the heal card again, an enemy card, or pressing Escape cancels.
var pendingHeal = null;
/** Whether p1 could use this card right now (mirrors useCardNow's early checks, without side effects). */
/** What using this card costs right now (Phaser's The Art of Static: nothing while phased). */
function manaCost(card) {
    let cost = CARD_ABILITIES[card?.name]?.manaCost?.(card) ?? card?.manause ?? 0;
    // A boss's fight rule (data.js enemy fightRule.cheapTax, DJ Neon's Packed Dance Floor): your cheap cards on the board cost more
    let tax = p2?.fightRule?.cheapTax;
    if (tax && cost > 0 && cost <= tax.maxCost && p1?.inventory?.[card?.uid] == card) cost += tax.add;
    // Dripping Veil: your cultist cards cost less (never below 0)
    let veil = p1?.relics?.drippingveil;
    if (veil && card?.subtypes?.includes("cultist") && (p1.inventory?.[card.uid] == card || Object.values(p1.deck ?? {}).includes(card))) cost = Math.max(0, cost - veil.attr);
    return cost;
}
function canUseNow(card) {
    if (!card) return false;
    if (tryAccess(card.effects,"stunned") != false || tryAccess(card.effects,"frozen") != false) return false;
    if (card.moved) return false;
    if (!bloodPrice(p1,manaCost(card)).ok) return false;
    if (Object.hasOwn(card,"coolleft") && card.coolleft > 0 && !Object.hasOwn(card,"evadecool")) return false;
    if (tryAccess(card,"activated") || tryAccess(card,"activating")) return false;
    return true;
}
function cancelHeal(silent = false) {
    if (pendingHeal == null) return;
    pendingHeal = null;
    if (!silent) showEventText("Heal cancelled.","danger");
    update();
}
/** Uses the armed card on target: a card uid (yours, or the enemy's with side "p2"), or "plr". */
function fireHeal(target,side = "p1") {
    let healer = Game.p1.inventory[pendingHeal];
    pendingHeal = null;
    if (!healer) { update(); return; }
    let index = indexOfCard("p1",healer);
    useCard(byId("c"+(index+1)),null,null,target,side);
}
function useModeClick(element) {
    let id = element.id;
    if (!id.startsWith("c")) { // enemy card
        if (p1.blinded) { showEventText("Your eyes are burning: you can't pick enemy cards this turn.","danger"); if (pendingHeal != null) cancelHeal(); return; }
        let armed = pendingHeal != null ? Game.p1.inventory[pendingHeal] : null;
        let enemy = cardAt("p2",Number(id.replace("o",""))-1);
        if (armed && enemy && CARD_ABILITIES[armed.name]?.targetsEnemies) { fireHeal(enemy.uid,"p2"); return; } // a thrown Bean Can
        if (pendingHeal != null) cancelHeal();
        return;
    }
    let card = cardAt("p1",Number(id.replace("c",""))-1);
    if (!card) return;
    if (pendingHeal != null) {
        if (card.uid == pendingHeal) { cancelHeal(); return; }
        let armed = Game.p1.inventory[pendingHeal];
        if (armed?.name == "beancan" && CARD_ABILITIES[card.name]?.takesCans) {
            // can first, then the machine (Truck, Recycler, Packager): the machine takes the can (it used to be eaten by the machine)
            if (!canUseNow(card)) { cancelHeal(true); showEventText(`${card.formal} can't be used right now.`,"danger"); return; }
            pendingHeal = card.uid;
            fireHeal(armed.uid);
            return;
        }
        fireHeal(card.uid);
        return;
    }
    let targeted = CARD_ABILITIES[card.name]?.targeted;
    if (((card.type == "Healing" && !card.healAll) || targeted) && canUseNow(card)) {
        pendingHeal = card.uid;
        showEventText(CARD_ABILITIES[card.name]?.targetPrompt ?? `${card.formal}: choose one of your cards or yourself to heal (Esc cancels).`,"block");
        update();
        return;
    }
    useCard(element);
}
document.querySelector("#player-div .player-bar")?.addEventListener("click",function() {
    if (pendingHeal != null && turn == 1) fireHeal("plr");
});
document.addEventListener("keydown",function(event) {
    if (event.key == "Escape" && pendingHeal != null) cancelHeal();
});
function selectCard(element) {
    // -- NEW MULTI-SELECT
    let uid = uidOfSlot(element.id);
    if (!uid) return;
    if (p1.blinded && element.id.startsWith("o")) { showEventText("Your eyes are burning: you can't pick enemy cards this turn.","danger"); return; } // Crimson Telescope
    if (!selectedUids.includes(uid)) {
        selectedUids.push(uid);
        byId(element.id+"-cardwrapper").classList.add("selected");
    } else {
        selectedUids = selectedUids.filter((u) => u != uid);
        unborder(element.id);
    }
    
}
/**
 * Discards given card from player's inventory
 * @param {"p1"|"p2"} player The player that is discarding
 * @param {Integer} index The index of the card in the inventory that is discarded
 * @returns Card is removed.
 */
function discard(player, index = null) {
    let id;
    let opponent;
    let user;
    let stropp;
    let strmain;
    if (player == "p2") {
        opponent = p1;
        user = p2;
        stropp = "p1";
        strmain = "p2";
        element = document.getElementById("o"+(index+1));
        id = element.getAttribute("id");
    } else {
        opponent = p2;
        user = p1;
        stropp = "p2";
        strmain = "p1";
        id = selectedCards[0];
        if (id == undefined) {
            showEventText("Select a card to discard first!","danger");
            return false;
        }
        index = Number(id.replace("c",""))-1;
    }
    let card = cardAt(strmain,index);
    if (cardAt(strmain,index) != undefined) {
        if (Object.hasOwn(card,"discardable") && card.discardable == false) {
            return false
        }
        
        if (card.name == "gold") {
            user.coins += card.stat*40; // give 40*cardvalue
        }
        if (strmain == "p1") runRelicHooks("onDiscard",card,{opponent, stropp, strmain}); // R-14: e.g. Trash Can
        if (strmain == "p1" && Object.hasOwn(p1.relics,"goldenshovel") && p1.mana >= 3 && card.name != "gold" && (p1.shovelGold ?? 0) < 3) {
            // spawn gold when card is discarded (max 3 per battle, so stalling can't farm coins)
            p1.mana -= 3;
            p1.shovelGold = (p1.shovelGold ?? 0) + 1;
            dealCard("p1","gold");
        }
        if (tryAccess(user.relics,"gregsbox")) {
            user.mana += user.relics.gregsbox.attr[0];
            user.coins += user.relics.gregsbox.attr[1];
        }
        if (tryAccess(user.relics,"engineerswrench")) {
            gainScrap(strmain,balanceRules.scrap.wrenchPerDiscard); // into the player's scrap; mechanical cards read their bonus from it
        }
        removeFromGrid(strmain,card);
        user.mana += 1;
        user.discards -= 1;
        
        update();
    } else {
        
    }
    
}
// -- CHARACTER ULTIMATES (Phase 4.12) --
// p1.ultimate = {key, charge, cooldownUntil}; definitions in data.js `ultimates`. Unleashed from the HUD panel.
const IMPLEMENTED_BEANS = ["flamebean","lightningbean"]; // legendary beans with code; Bean Addiction picks from these
function ultimateDef() {
    return p1.ultimate ? ultimates[p1.ultimate.key] : undefined;
}
/** Player turns played this battle (`turns` counts both sides). */
function playerRounds() {
    return Math.floor(turns/2);
}
/** {ready, reason}: whether the ultimate can be unleashed right now (ignores whose turn it is). */
function ultimateStatus() {
    let def = ultimateDef(), u = p1.ultimate;
    if (!def) return {ready: false, reason: "No ultimate"};
    if (def.chargeuse && u.charge < def.chargeuse) return {ready: false, reason: ``}; // Charge ${u.charge}/${def.chargeuse}
    if (def.battlecool && (p1.battlesFought ?? 0) < u.cooldownUntil) {
        let left = u.cooldownUntil - (p1.battlesFought ?? 0);
        return {ready: false, reason: `Recharging: ${left} more battle${left > 1 ? "s" : ""}`};
    }
    if (def.initcool && playerRounds() < def.initcool) {
        let left = def.initcool - playerRounds();
        return {ready: false, reason: `Ready in ${left} turn${left > 1 ? "s" : ""}`};
    }
    if (p1.mana < (def.manause ?? 0)) return {ready: false, reason: `Needs ${def.manause} mana`};
    return {ready: true, reason: "Ready"};
}
/** Charge caps at what the ability needs: it can't be banked past one use. */
function addUltimateCharge(n) {
    let def = ultimateDef();
    if (!def?.chargeuse) return;
    p1.ultimate.charge = Math.min(def.chargeuse, p1.ultimate.charge + n);
}
/** Same cap for a card's own charged ability (Cheese Dino's Hunter's Mark). */
function addCharge(card,n) {
    if (!card) return;
    card.charge = Math.min(card.ability?.chargeuse ?? Infinity, (card.charge ?? 0) + n);
}
function ultimateBattleStart() {
    p1.battlesFought = (p1.battlesFought ?? 0) + 1;
    p1.tempRelics = [];
    let def = ultimateDef();
    if (def?.chargeper == "battle") addUltimateCharge(1);
}
function ultimateBattleEnd() {
    (p1.tempRelics ?? []).forEach((r) => delete p1.relics[r]); // Bean Addiction's bean lasts one battle
    p1.tempRelics = [];
}
/** Unleashes your ultimate. Returns false (and says why) if it can't. */
function useUltimate() {
    if (turn != 1) return false;
    let def = ultimateDef();
    let status = ultimateStatus();
    if (!status.ready) {
        showEventText(`${def?.formal ?? "Ultimate"}: ${status.reason}`,"danger");
        return false;
    }
    let u = p1.ultimate;
    if (def.name == "unemployment") {
        showEventText("UNEMPLOYMENT ACTIVATED!","critical");
        grid("p2").forEach((chosen) => exhaustCard(p2,chosen.source));
    }
    if (def.name == "defaulted_debts") {
        let damageDeal = Math.round(-p1.coins/2) // capped: used to be capped at 150, now unlimited but swallows up your debt
        let coinsToGain = -p1.coins;
        if (damageDeal <= 0) {
            showEventText("Defaulted Debts: you aren't in debt.","danger");
            return false;
        }
        showEventText("DEFAULTED DEBTS!","critical");
        let greg = {name: "greg", formal: "Greg", effects: {}}; // the attacker for damageCard (no card on the grid)
        let targets = grid("p2"); // snapshot: damageCard removes dead cards as we go
        for (let i = 0; i < targets.length && damageDeal > 0; i++) {
            damageDeal -= damageCard(greg,targets[i],damageDeal,"p2","p1");
        }
        p1.coins += coinsToGain-damageDeal; //regain money based on how much damage was dealt
    }
    if (def.name == "beanaddiction") {
        let pool = IMPLEMENTED_BEANS.filter((b) => !Object.hasOwn(p1.relics,b));
        if (pool.length == 0) {
            showEventText("Bean Addiction: you already have every bean.","danger");
            return false;
        }
        let bean = randItem(pool);
        addRelic("p1",bean);
        p1.tempRelics.push(bean);
        showEventText(`BEAN ADDICTION: ${relics[bean].formal} for this battle!`,"critical");
    }
    p1.mana -= def.manause ?? 0;
    if (def.chargeuse) u.charge -= def.chargeuse;
    if (def.battlecool) u.cooldownUntil = (p1.battlesFought ?? 0) + def.battlecool + 1;
    update();
    return true;
}
// -- CHEESE DINO (Phase 4.12c) --
// Only the Cheese Dino character has his card. He starts every battle on the board and is out of the draw pool while there.
// When he dies: −DINO_DEATH_CHARGE Hunter's Mark charge, and after DINO_RESPAWN_TURNS of your turns he's shuffled back into the draw pile.
const DINO = "sentinel_cheesedino";
const DINO_RESPAWN_TURNS = 4;
const DINO_DEATH_CHARGE = 2;
function dinoLeavesPool() {
    if (p1.battledeck?.[DINO]) exhaustCard(p1,DINO);
    // every copy still to come: the rest of the draw order and the queue that feeds it (queueNextDraw)
    if (p1.drawarr) p1.drawarr = [...p1.drawarr.slice(0,p1.drawarrindex), ...p1.drawarr.slice(p1.drawarrindex).filter((k) => k != DINO)];
    if (p1.queuearr) p1.queuearr = p1.queuearr.filter((k) => k != DINO);
}
function dinoBattleStart() {
    p1.dinoRespawn = 0;
    if (!p1.deck[DINO]) return;
    placeCard("p1",DINO,{freshMods:true}); // insertIntoGrid takes him out of the pool
    showNextCard();
}
function dinoDied() {
    let deckDino = p1.deck[DINO];
    if (!deckDino) return;
    deckDino.charge = Math.max(0, (deckDino.charge ?? 0) - DINO_DEATH_CHARGE);
    p1.dinoRespawn = DINO_RESPAWN_TURNS;
    showEventText(`Cheese Dino is down! −${DINO_DEATH_CHARGE} charge, back in ${DINO_RESPAWN_TURNS} turns.`,"danger");
}
/** Rock Charm's cough: a Pebble goes into what's left of your draw order (once: it never comes back in a reshuffle). */
function coughPebble() {
    let key = addToBattleDeck("p1","pebble");
    if (!key) return;
    exhaustCard(p1,key); // out of reshuffles and the queue; the one spot below is its only draw
    let at = randNum(p1.drawarrindex, p1.drawarr.length);
    p1.drawarr.splice(at,0,key);
    showNextCard();
    showEventText("*cough* You coughed up a Pebble into your draw pile.","danger");
}
function dinoTurnTick() {
    if (!(p1.dinoRespawn > 0)) return;
    p1.dinoRespawn--;
    if (p1.dinoRespawn > 0) return;
    if (!p1.battledeck?.[DINO] || grid("p1").some((c) => c.name == DINO)) return;
    p1.battledeck[DINO].exhausted = false;
    // shuffle him into what's left of the current draw order
    let at = randNum(p1.drawarrindex, p1.drawarr.length);
    p1.drawarr.splice(at,0,DINO);
    showNextCard();
    showEventText("Cheese Dino is back in your draw pile!","mana");
}
// -- UNLOCKS (localStorage) -- the copy-paste unlock code stays as export/backup
const UNLOCK_STORAGE_KEY = "questforbean.unlocks";
function storedUnlocks() {
    try { return localStorage.getItem(UNLOCK_STORAGE_KEY) ?? ""; } catch (e) { return ""; }
}
/**
 * Unlocks are only ever added: every write keeps what's already stored (another tab, or one opened before an
 * unlock was earned, can't overwrite it with an older list), and loading a code adds to what you have.
 */
function mergeUnlocks(...lists) {
    let ids = new Set();
    lists.forEach((list) => String(list ?? "").split(";").map((id) => id.trim()).filter((id) => unlocks[id]).forEach((id) => ids.add(id)));
    return [...ids].map((id) => id+";").join("");
}
function saveUnlocks() {
    loadedUnlocks = mergeUnlocks(storedUnlocks(), loadedUnlocks);
    currentUnlocks = loadedUnlocks;
    if (byId("unlocks-txt")) byId("unlocks-txt").value = loadedUnlocks;
    try { localStorage.setItem(UNLOCK_STORAGE_KEY, loadedUnlocks); } catch (e) {}
}
/** The unlock that gates this card / character (data.js unlocks[*].gates), or null. */
function gatingUnlock(kind,name) {
    return Object.keys(unlocks).find((id) => unlocks[id].gates?.[kind]?.includes(name)) ?? null;
}
/** True while the unlock that gates it hasn't been earned (R-2). */
function isLocked(kind,name) {
    let id = gatingUnlock(kind,name);
    return id != null && !hasUnlock(id);
}
/** Character tiles gated by an unlock stay locked until it is earned. */
function applyCharacterLocks() {
    document.querySelectorAll(".startmods[data-character]").forEach((el) => {
        let locked = isLocked("characters",el.getAttribute("data-character"));
        el.classList.toggle("locked",locked);
        el.querySelector(".lock-note")?.remove();
        if (locked) el.insertAdjacentHTML("afterbegin",`<p class="lock-note">🔒 Locked</p>`);
    });
    document.querySelectorAll(".character-option[data-character]").forEach((el) => {
        el.classList.toggle("locked",isLocked("characters",el.getAttribute("data-character")));
    });
    if (selectedCharacter) showCharacterDetails(selectedCharacter);
}
/** Unlocks earned in earlier runs (localStorage). */
function loadStoredUnlocks() {
    loadedUnlocks = storedUnlocks();
    currentUnlocks = loadedUnlocks;
    if (byId("unlocks-txt")) byId("unlocks-txt").value = loadedUnlocks;
}
// -- SAVE / LOAD (Phase 6) --
// The run is saved to localStorage when you arrive at a location (before you use anything there) and after
// a won battle. Reloading the page and pressing CONTINUE RUN returns you to that point. A battle in progress
// isn't saved: you go back to the location the fight started from. A save file (download/upload) is the
// same JSON plus your unlocks, for when the browser's storage is cleared.
const SAVE_STORAGE_KEY = "questforbean.run";
const SAVE_VERSION = 1;
/** The current run as a plain object. */
function serializeRun() {
    return {
        game: "questforbean",
        version: SAVE_VERSION,
        savedAt: new Date().toISOString(),
        p1: structuredClone(Game.p1),
        state: {
            ...structuredClone(Run),
            curlocation: curlocation?.token ?? curlocation?.name, // a crossroads saves its token (keeps its options)
            nextUid, unlockCounters: structuredClone(unlockCounters),
        },
    };
}
/** A save object is usable: right game and version, and every location it names exists. */
function validSave(save) {
    let st = save?.state;
    return save?.game == "questforbean" && save.version == SAVE_VERSION && save.p1?.deck && Array.isArray(st?.locationsarr)
        && st.locationsarr.every(locationExists) && locationExists(st.curlocation);
}
function saveRun() {
    try { localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(serializeRun())); } catch (e) {}
    refreshSaveUI();
}
/** The stored save, or null if there is none or it can't be used (a broken save is ignored, never fatal). */
function storedSave() {
    try {
        let save = JSON.parse(localStorage.getItem(SAVE_STORAGE_KEY));
        return validSave(save) ? save : null;
    } catch (e) {
        return null;
    }
}
function clearSavedRun() {
    try { localStorage.removeItem(SAVE_STORAGE_KEY); } catch (e) {}
    refreshSaveUI();
}
/** Puts a save's run back into the game state. */
function restoreRun(save) {
    let st = save.state;
    Game.p1 = structuredClone(save.p1);
    let run = newRun(); // fields missing from an older save keep their new-run defaults
    Object.keys(run).forEach((k) => { if (st[k] !== undefined && st[k] !== null) run[k] = structuredClone(st[k]); });
    Run = run;
    curlocation = visitLocation(st.curlocation);
    nextUid = Math.max(nextUid, st.nextUid ?? 1);
    Object.assign(unlockCounters, st.unlockCounters ?? {});
    resetStoryText();
    rerolled = false;
    speciallock = false;
    speciallock2 = false;
}
/** CONTINUE RUN: back to the saved location. */
function continueSavedRun() {
    let save = storedSave();
    if (!save) return refreshSaveUI();
    if (!unlocksLoaded) loadUnlocks();
    restoreRun(save);
    sob = 2;
    fullSD(menuscreen,adventurescreen,"none","block");
    ultrawrapimg.src = "img/background/"+curlocation.locimg;
    document.body.style.overflowY = "scroll";
    document.body.style.height = null;
    document.body.style.width = null;
    window.setTimeout(enterAdventureScreen,200);
}
/** One line describing a save, for the menu. */
function describeSave(save) {
    let who = characters[save.state.startmod]?.formal ?? save.state.startmod;
    let when = new Date(save.savedAt).toLocaleString();
    return `${who} at ${locationData(save.state.curlocation).formal}: ${save.p1.health}/${save.p1.maxhealth} health, ${save.p1.coins} Coda Coins, ${Object.keys(save.p1.deck).length} cards (saved ${when})`;
}
function refreshSaveUI() {
    let save = storedSave();
    byId("continue-run")?.classList.toggle("hide", !save || sob != 1);
    if (byId("save-status")) byId("save-status").textContent = save ? describeSave(save) : "No saved run.";
    byId("download-save")?.toggleAttribute("disabled", !save);
    byId("delete-save")?.toggleAttribute("disabled", !save);
}
/** Downloads the last autosave (plus your unlocks) as a .json file. */
function downloadSaveFile() {
    let save = storedSave();
    if (!save) return;
    save.unlocks = loadedUnlocks;
    let blob = new Blob([JSON.stringify(save,null,1)], {type: "application/json"});
    let link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `questforbean-save-${save.savedAt.slice(0,10)}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(link.href);
}
/** Reads a save file: it becomes the stored save, and its unlocks are added to yours. */
function loadSaveFile(file) {
    file.text().then((text) => {
        let save;
        try { save = JSON.parse(text); } catch (e) { save = null; }
        if (!validSave(save)) {
            if (byId("save-status")) byId("save-status").textContent = "That file isn't a Quest for Bean save (or it's from another version).";
            return;
        }
        if (typeof save.unlocks == "string") {
            let mine = new Set(loadedUnlocks.split(";").filter(Boolean));
            save.unlocks.split(";").filter((id) => unlocks[id]).forEach((id) => mine.add(id));
            loadedUnlocks = [...mine].map((id) => id+";").join("");
            currentUnlocks = loadedUnlocks;
            if (byId("unlocks-txt")) byId("unlocks-txt").value = loadedUnlocks;
            saveUnlocks();
            applyCharacterLocks();
        }
        delete save.unlocks;
        try { localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(save)); } catch (e) {}
        refreshSaveUI();
    });
}
byId("continue-run")?.addEventListener("click", continueSavedRun);
byId("download-save")?.addEventListener("click", downloadSaveFile);
byId("save-file-btn")?.addEventListener("click", downloadSaveFile);
byId("load-save")?.addEventListener("change", (e) => { if (e.target.files[0]) loadSaveFile(e.target.files[0]); e.target.value = ""; });
byId("delete-save")?.addEventListener("click", () => { if (confirm("Delete your saved run?")) clearSavedRun(); });
// -- ULTIMATE UI (Phase 4.12b) -- built here so index.html / style.css don't need to change
function ultimatePortraitHTML(def) {
    if (def.img) return `<img class="ult-face" src="${def.img}" alt="">`;
    return `<span class="ult-face letter">${def.character[0]}</span>`;
}
function ultimatePipsHTML(def) {
    let u = p1.ultimate;
    if (def.chargeuse) {
        let pips = "";
        for (let i = 0; i < def.chargeuse; i++) pips += `<span class="ult-pip${i < u.charge ? " full" : ""}"></span>`;
        return pips;
    }
    return "";
}
/** How it charges, in words (for tooltips and the backpack). */
function ultimateRuleText(def) {
    let parts = [];
    if (def.chargeper == "battle") parts.push(`+1 charge each battle, needs ${def.chargeuse}`);
    if (def.initcool) parts.push(`usable after ${def.initcool} turns in a battle`);
    if (def.battlecool) parts.push(`then recharges for ${def.battlecool} battles`);
    if (def.manause) parts.push(`costs ${def.manause} mana`);
    return parts.join(" · ");
}
function renderUltimatePanel() {
    let def = ultimateDef();
    let panel = byId("ultimate-panel");
    if (!def) { panel?.remove(); return; }
    if (!panel) {
        panel = document.createElement("div");
        panel.id = "ultimate-panel";
        document.querySelector("#player-div .player-bar")?.insertAdjacentElement("afterend",panel); // below the bar: the bar's free space is for modifiers/effects
        panel.addEventListener("click",(e) => { if (e.target.closest("#ultimate-btn")) useUltimate(); });
    }
    let status = ultimateStatus();
    let canClick = status.ready && turn == 1;
    panel.classList.toggle("ready",status.ready);
    panel.title = `${def.formal}: ${def.desc}\n${ultimateRuleText(def)}`;
    panel.innerHTML = `
        <span class="ult-portrait">${ultimatePortraitHTML(def)}</span>
        <span class="ult-name">${def.formal}</span>
        <span class="ult-pips">${ultimatePipsHTML(def)}</span>
        <span class="ult-status">${status.ready ? "READY" : status.reason}</span>
        <button type="button" id="ultimate-btn" ${canClick ? "" : "disabled"}>UNLEASH</button>`;
}
/** Read-only line for the backpack screen. */
function ultimateSummaryHTML() {
    let def = ultimateDef();
    if (!def) return "";
    let u = p1.ultimate, state;
    if (def.chargeuse) state = `charge ${u.charge}/${def.chargeuse}${u.charge >= def.chargeuse ? " (ready)" : ""}`;
    else {
        let left = Math.max(0, u.cooldownUntil - ((p1.battlesFought ?? 0) + 1));
        state = left > 0 ? `recharging: ${left} more battle${left > 1 ? "s" : ""}` : "ready next battle";
    }
    return `<p class="ult-summary" title="${def.desc}">${ultimatePortraitHTML(def)} <b>Ultimate: ${def.formal}</b> — ${state}</p>`;
}
/** Character select: each character's ultimate (and Cheese Dino's signature card). */
function describeCharacters() {
    document.querySelectorAll(".startmods[data-character]").forEach((el) => {
        let def = ultimates[el.getAttribute("data-character")];
        if (def) el.insertAdjacentHTML("beforeend",`<p class="ult-select"><b>Ultimate: ${def.formal}</b> — ${def.desc} <i>(${ultimateRuleText(def)})</i></p>`);
        if (el.getAttribute("data-character") == "cheesedino") {
            let dino = cards[DINO];
            el.insertAdjacentHTML("beforeend",`<p class="ult-select"><b>Signature card: ${dino.formal}</b> — ${dino.ability.formal}: ${dino.ability.desc} <i>(+1 charge per Cheese Dino card you use: Cleaver, Deadstep, himself; needs ${dino.ability.chargeuse}; ${dino.hp} hp; when he dies he loses ${DINO_DEATH_CHARGE} charge and returns to your draw pile after ${DINO_RESPAWN_TURNS} turns)</i></p>`);
        }
    });
}
/** Health, mana gain, coins and discards from data.js characters[mod].stats (stats left out keep the newPlayer() defaults). */
function applyCharacterStats(mod) {
    let stats = characters[mod]?.stats ?? {};
    if (stats.health != null) { p1.maxhealth = stats.health; p1.health = stats.health; }
    if (stats.discards != null) { p1.maxdiscards = stats.discards; p1.discards = stats.discards; }
    if (stats.managain != null) p1.managain = stats.managain;
    if (stats.coins != null) p1.coins = stats.coins;
}
// -- CHARACTER SELECT (#character-select), built from data.js `characters` --
function characterPortraitHTML(def) {
    if (def.img) return `<img class="character-portrait-img" src="${def.img}" alt="">`;
    return `<span class="character-portrait-letter">${def.formal[0]}</span>`;
}
/** One tile per character in the bottom bar; hover previews it, click selects it, double-click / Enter starts the run. */
function buildCharacterSelect() {
    let list = byId("character-options-list");
    if (!list) return;
    list.innerHTML = "";
    for (let key in characters) {
        let def = characters[key];
        let tile = document.createElement("div");
        tile.className = "character-option";
        tile.dataset.character = key;
        tile.tabIndex = 0;
        tile.style.setProperty("--char-color",def.color);
        tile.innerHTML = `
            <div class="character-card">
                <div class="character-card-art">${characterPortraitHTML(def)}</div>
                <h2 class="character-option-title">${def.formal}</h2>
                <span class="character-lock">🔒</span>
            </div>`;
        tile.addEventListener("mouseenter",() => showCharacterDetails(key));
        tile.addEventListener("focus",() => showCharacterDetails(key));
        tile.addEventListener("mouseleave",() => { if (selectedCharacter) showCharacterDetails(selectedCharacter); });
        tile.addEventListener("click",() => selectCharacter(key));
        tile.addEventListener("dblclick",() => chooseCharacter(key,characterselectscreen));
        tile.addEventListener("keydown",(e) => { if (e.key == "Enter") chooseCharacter(key,characterselectscreen); });
        list.appendChild(tile);
        if (window.VanillaTilt) VanillaTilt.init(tile.querySelector(".character-card"),{max: 18, speed: 400, glare: true, "max-glare": 0.35, scale: 1.04});
    }
    // Centre portrait: tilt the persistent wrapper once (data-tilt only auto-inits at page load); follows the mouse over the whole stage
    if (window.VanillaTilt) VanillaTilt.init(byId("character-portrait-tilt"),{max: 15, speed: 600, perspective: 900, scale: 1.03, "mouse-event-element": "#character-stage"});
    initPortraitShine();
    byId("character-choose")?.addEventListener("click",() => { if (selectedCharacter) chooseCharacter(selectedCharacter,characterselectscreen); });
    selectCharacter(Object.keys(characters)[0]);
}
/** Mode select -> character select. Refreshes the details so health / mana use the difficulty just picked. */
function openCharacterSelect() {
    applyCharacterLocks();
    selectCharacter(selectedCharacter ?? Object.keys(characters)[0]);
    fullSD(modescreen,characterselectscreen,"none","block");
}
/** Moves the portrait's shine band (style.css #character-portrait-art::after) with the tilt; fades it in over the stage. */
function initPortraitShine() {
    let tilt = byId("character-portrait-tilt"), stage = byId("character-stage");
    if (!tilt || !stage) return;
    tilt.addEventListener("tiltChange",(e) => {
        tilt.style.setProperty("--shine-x",`${100 - e.detail.percentageX}%`); // band moves against the cursor, like light on a card
        tilt.style.setProperty("--shine-y",`${100 - e.detail.percentageY}%`);
    });
    stage.addEventListener("mouseenter",() => tilt.style.setProperty("--shine-opacity","1"));
    stage.addEventListener("mouseleave",() => tilt.style.setProperty("--shine-opacity","0"));
}
function selectCharacter(key) {
    selectedCharacter = key;
    document.querySelectorAll(".character-option").forEach((el) => el.classList.toggle("selected",el.dataset.character == key));
    showCharacterDetails(key);
}
/** Fills the name, stat chips, description and starting kit for `key` (health scaled by the chosen difficulty). */
function showCharacterDetails(key) {
    let def = characters[key];
    if (!def) return;
    let base = newPlayer();
    let st = {...{health: base.maxhealth, managain: base.managain, coins: base.coins, discards: base.maxdiscards}, ...def.stats};
    let health = Math.round(st.health * difficultyScale("playerHealth"));
    let mana = +stepRound(st.managain * difficultyScale("playerManaGain"),0.1).toFixed(1);
    let locked = isLocked("characters",key);
    let screen = byId("character-select");
    screen.style.setProperty("--char-color",def.color);
    byId("character-portrait-art").innerHTML = characterPortraitHTML(def); // inner element only, so the tilt wrapper survives
    // The glare is clipped to the portrait's shape (style.css): the image itself, or the letter circle when there's no image
    byId("character-portrait-tilt").style.setProperty("--portrait-mask",def.img ? `url("${def.img}")` : "radial-gradient(circle closest-side, black 70%, transparent 70%)");
    byId("character-portrait").classList.toggle("locked",locked);
    byId("character-name").textContent = def.formal;
    // One line of stats with the card tiles' own icons (heart, mana orb), plus a coin and a discard card in the same style
    byId("character-stat-details").innerHTML = `
        <span class="character-stat" title="Health"><img class="stat-icon" src="${STAT_ICONS.heart}" alt="">${health}</span>
        <span class="character-stat" title="Mana: ${base.startingmana} to start each battle, +${mana} every turn"><span class="mana-display stat-mana"></span>${base.startingmana}<small>+</small>${mana}</span>
        <span class="character-stat${st.coins < 0 ? " in-debt" : ""}" title="Coda Coins"><span class="stat-coin"></span>${st.coins}</span>
        <span class="character-stat" title="Discards each turn"><span class="stat-discard"></span>${st.discards}</span>`;
    let deck = def.deckNote ?? def.deck.map((c) => cards[c]?.formal ?? c).join(", ");
    let relicsText = def.relicNote ?? def.relics.map((r) => relics[r]?.formal ?? r).join(", ");
    let ult = ultimates[key];
    let desc = byId("character-description");
    desc.innerHTML = `
        <p>${def.desc}</p>
        ${deck ? `<p class="character-kit"><b>Cards:</b> ${deck}</p>` : ""}
        ${relicsText ? `<p class="character-kit"><b>Relics:</b> ${relicsText}</p>` : ""}
        ${ult ? `<p class="character-kit"><b>Ultimate: ${ult.formal}</b> — ${ult.desc} <i>(${ultimateRuleText(ult)})</i></p>` : ""}`;
    annotateText(desc);
    let choose = byId("character-choose");
    if (choose) {
        let unlock = locked ? unlocks[gatingUnlock("characters",key)] : null;
        choose.disabled = locked || key != selectedCharacter;
        choose.textContent = locked ? `🔒 Unlock: ${unlock?.formal ?? "?"}` : (key == selectedCharacter ? `PLAY AS ${def.formal.toUpperCase()}` : "CLICK TO SELECT");
    }
}
function setStartMod(mod) {
    p1.ultimate = {key: mod, charge: 0, cooldownUntil: 0}; // Phase 4.12: innate character ultimate
    shopRerollAt = null; // Phase 5: a new run's shops each get their reroll back
    shopFreeRerollAt = null;
    relicChosenAt = null;
    p1.removals = 0;
    p1.battlesFought = 0;
    
    if (mod == "nephew") {
        addToDeck("p1","spearman");
        addToDeck("p1","spearman");
        addToDeck("p1","spearman");
    }
    if (mod == "janjo") {
        let chosen;
        let tries = 0;
        do { // one Attack card (it used to be ||, so it always drew 100 times and kept the last pick, Attack or not)
            chosen = lootPick("standard");
            tries++;
        } while (cards[chosen]?.type != "Attack" && tries < 100);
        addToDeck("p1",chosen);
        for (let i = 0; i < 5; i++) {
            let chosen = lootPick("standard");
            addToDeck("p1",chosen);
        }
        let chosenRelic = relicPick("standard",6);
        addRelic("p1",chosenRelic);
    }
    if (mod == "cheesedino") {
        addToDeck("p1",DINO);
        addToDeck("p1","cleaver");
        addToDeck("p1","deadstep");
    }
    if (mod == "janjo") addRelic("p1","charredpan"); // on top of his random relic
    if (mod == "greg") {
        addRelic("p1","gregsbox");
        addToDeck("p1",changePropertiesByQuery(structuredClone(cards.spearman),"?hp=10"),["setcard"]);
        addToDeck("p1",changePropertiesByQuery(structuredClone(cards.spearman),"?hp=10"),["setcard"]);
        addToDeck("p1","iou");
        addToDeck("p1","bandit");
        addToDeck("p1","shield");
    }
    applyCharacterStats(mod);
    p1.health *= difficultyScale("playerHealth");
    p1.maxhealth *= difficultyScale("playerHealth");
    p1.managain *= difficultyScale("playerManaGain");
    p1.health = Math.round(p1.health);
    p1.maxhealth = Math.round(p1.maxhealth);
    p1.managain = stepRound(p1.managain,0.1);
}
// -- SPECIAL EVENTS (Phase 6: one entry per event) --
// A location's `special: {name: data}` looks its event up here. An entry has:
//   title                      heading above the options (optional)
//   options                    [{h2, p, choice, className?, attrs?}] fixed options (or options(data) for text built from the
//                              location's data, e.g. prices); or
//   show(data, special)        builds the options itself (for options that depend on data)
//   choose(choice, data, element)  what clicking an option does. The event checks and sets the visit lock
//                              (speciallock) itself; handleSpecialCard does the shared parts (data.cost/heal/gain..., action text).
//                              Return false when the event isn't finished yet (a forced-action stop keeps Travel hidden).
// Prices and amounts go in the location's data (data.js), not here. Don't name them cost/heal/coins: those keys
// are applied automatically by handleSpecialCard.
// Data-driven kinds (custom, setstage, setloc, addloc, conchange, gaincard, gainrelic, shops, chooserelic,
// backpack services) are still handled in handleSpecial / handleSpecialCard.
const SPECIAL_EVENTS = {
    speedingcar: { // damage cards or take damage
        title: "What to do?",
        options: [
            {choice: 1, h2: "Run Quickly", p: "Get out of the car's way, damaging cards in the process."},
            {choice: 2, h2: "Stay Still", p: "The car can't hurt you, right?"},
        ],
        choose(choice) {
            if (speciallock != false) return;
            speciallock = true;
            if (choice == 1) { // two deck cards get weaker
                for (let i = 0; i < 2; i++) {
                    let card = randKey(p1.deck);
                    card.hp *= randNum(7,9)/10;
                    if (Object.hasOwn(card,"atk")) card.atk = Math.round(card.atk*randNum(9,9.5)/10);
                    if (Object.hasOwn(card,"heal")) card.heal = Math.round(card.heal*randNum(9,9.5)/10);
                    if (Object.hasOwn(card,"cool") && randNum(1,2) == 1) card.cool += randNum(0,1);
                    if (Object.hasOwn(card,"coolleft")) card.coolleft += randNum(0,1);
                }
            } else {
                p1.health -= 60; // hit by the car
            }
            updateAdventureScreen();
        },
    },
    redstarshrine: { // Phase 5: Red Star deals paid with max health
        show(data,special) {
            let wrap = specialEvent.createWrapper(special);
            specialEvent.setTitle("The shrine offers:",wrap);
            dealPools.redstar.forEach((deal,i) => {
                if (deal.kind == "relic" && Object.hasOwn(p1.relics,deal.name)) return; // relics are unique
                let def = deal.kind == "relic" ? relics[deal.name] : cards[deal.name];
                let blurb = liveText(deal.kind == "relic" ? def.advdesc : (def.advdesc ?? def.desc));
                let opt = specialEvent.addOption(`<h2>${def.formal}</h2><p>${blurb}</p><p class="deal-cost">−${DEAL_MAX_HEALTH_COST} max health</p>`,i,special,wrap);
                opt.classList.add("deal");
                setRarityGlow(opt,deal.kind == "relic" ? def.rarity : cardRarityOf(deal.name));
            });
        },
        choose(choice,data,element) { takeDeal(element,dealPools.redstar[choice]); },
    },
    beancandispenser: { // +gain health and max health for price CC, once per visit (it used to be repeatable: unlimited max health)
        options: (data) => [{choice: 1, h2: "Bean Dispenser", p: `+${data.gain} health and max health, at the cost of ${data.price} coda coins.`}],
        choose(choice,data) {
            if (speciallock != false || p1.coins < data.price) return;
            speciallock = true;
            p1.coins -= data.price;
            p1.health += data.gain;
            p1.maxhealth += data.gain;
            updateAdventureScreen();
        },
    },
    drinkrobot: { // good cola or fake cola
        options: [
            {choice: 1, h2: "FEEBOLE COLA", p: "A cola that many Feebolians drink. Sounds like ebola. 25 cost.", attrs: {"data-cost": 25, "data-heal": 40}},
            {choice: 2, h2: "NEON ENERGY", p: "NEON ENERGY! AMAZING FOR THE MIND! ULTIMATE ENERGY! 100 cost.", attrs: {"data-cost": 100, "data-heal": -70}},
        ],
        choose(choice,data,element) {
            if (speciallock != false) return; // one drink per visit
            if (p1.coins >= element.getAttribute("data-cost")) {
                p1.coins -= element.getAttribute("data-cost");
                p1.health += Number(element.getAttribute("data-heal"));
                capPlayerHealth();
                if (p1.health < 1) p1.health = 1;
                speciallock = true;
            }
            updateAdventureScreen();
        },
    },
    fight: { // a fight for money (fakecoins); the battle starts from the option's data-fight
        show(data,special) {
            let wrap = specialEvent.createWrapper(special);
            let opt = specialEvent.addOption(`<h2>${data.h2}</h2><p>${data.p}</p>`,1,special,wrap);
            opt.setAttribute("data-cost",-50);
            opt.setAttribute("data-fight",data.enemy);
        },
        choose() {},
    },
    loanshark: { // Greg pays something to cut his debt; deeper debt = worse tier (data.js locations.loanshark)
        show(data,special) {
            let tier = loanSharkTier(data);
            if (!tier) return;
            let debt = gregDebt();
            let cut = Math.round(debt*tier.debtCut);
            let wrap = specialEvent.createWrapper(special);
            specialEvent.setTitle(`You owe ${debt} CC. Pay up:`,wrap);
            let pool = Object.fromEntries(Object.entries(tier.choicepool).filter(([k]) => data.choices[k] && loanChoiceAllowed(data.choices[k])));
            for (let i = 0; i < data.choicecount && Object.keys(pool).length; i++) {
                let key = lib.weight(pool);
                delete pool[key];
                let c = data.choices[key];
                let opt = specialEvent.addOption(`<h2>${c.h2}</h2><p>${c.p}</p><p class="deal-cost">Clears ${Math.round(tier.debtCut*100)}% of your debt (${cut} CC)</p>`,key,special,wrap);
                opt.classList.add("deal");
            }
            Object.entries(data.alwaysChoice ?? {}).forEach(([key,c]) => {
                let opt = specialEvent.addOption(`<h2>${c.h2}</h2><p>${c.p}</p>`,key,special,wrap);
                if (c.startfight) opt.setAttribute("data-fight",c.startfight); // handleSpecialCard starts the battle
            });
        },
        choose(choice,data) {
            if (speciallock != false) return;
            let c = data.choices[choice];
            if (!c) return; // Refuse to Pay: the fight already started
            focusedSpecial = null;
            if (c.losecard == "choose") { // paid when a backpack card is clicked (backpackActions.loansharkcard)
                pendingLoanChoice = choice;
                focusedSpecial = "loansharkcard";
                invspecial.innerHTML = "Click a card in your backpack to hand it over.";
                return false; // Travel stays hidden until a card is given
            }
            payLoanShark(data,c);
        },
    },
    gainpower: { // max health 1, every deck card's stats doubled
        options: [{choice: 1, h2: "GAIN POWER", p: "BECOME THE ALMIGHTY"}],
        choose() {
            if (speciallock != false) return;
            speciallock = true;
            p1.maxhealth = 1;
            p1.health = 1;
            Object.values(p1.deck).forEach((card) => {
                card.hp *= 2;
                if (Object.hasOwn(card,"atk")) card.atk *= 2;
                if (Object.hasOwn(card,"heal")) card.heal *= 2;
            });
            addItem("p1","power",1);
            updateAdventureScreen();
        },
    },
    risk: { // every card but one is deleted; that one becomes the paragon
        options: [{choice: 1, h2: "Take the risk.", p: "???"}],
        choose() {
            if (Object.keys(p1.deck).length <= 1) return;
            let card = randKey(p1.deck);
            let boostCount = 1;
            Object.keys(p1.deck).forEach((key) => {
                if (p1.deck[key] != card) {
                    boostCount += 0.25;
                    delete p1.deck[key];
                }
            });
            card.hp *= boostCount;
            if (Object.hasOwn(card,"atk")) card.atk *= boostCount;
            if (Object.hasOwn(card,"cool")) card.cool = 1;
            addItem("p1","power",1);
            updateAdventureScreen();
        },
    },
    unclemanstatue: { // a random card and some coins for 50 health
        options: [{choice: 1, h2: "Climb the statue.", p: "Seems a little dangerous.. Surely isn't that bad.. right?"}],
        choose() {
            if (speciallock != false) return; // once per visit
            speciallock = true;
            addToDeck("p1",lootPick("standard"));
            p1.health -= 50;
            p1.coins += randNum(30,130);
            if (p1.health < 1) p1.health = 1;
            updateAdventureScreen();
        },
    },
    flamebean: { // the Flame Bean relic for 50 health
        options: [{choice: 1, h2: "Take the Bean Can.", p: "-50 health, but it must be worth it.. right?"}],
        choose() {
            if (speciallock != false) return; // once per visit
            speciallock = true;
            p1.health -= 50;
            p1.relics.flamebean = Object.assign({},relics.flamebean);
            updateAdventureScreen();
        },
    },
    celestial: { // Celestial Striker for 100 health
        options: [{choice: 1, h2: "Join.", p: "Seek a better future."}],
        choose() {
            if (speciallock != false) return; // once per visit
            p1.health -= 100;
            speciallock = true;
            addToDeck("p1","celestialstriker");
            addItem("p1","power",1);
        },
    },
    crowattack: { // lose two random cards or 80 health
        options: [
            {choice: 1, h2: "Throw cards at them!", p: "Lose 2 random cards."},
            {choice: 2, h2: "Run through the crows.", p: "Rahh!! They can't attack me!! -40 health."},
        ],
        choose(choice) {
            if (speciallock != false) return;
            speciallock = true;
            if (choice == 1 && Object.keys(p1.deck).length > 2) {
                sample(Object.keys(p1.deck),2).forEach((key) => delete p1.deck[key]);
            } else {
                p1.health -= 40;
            }
            updateAdventureScreen();
        },
    },
    suddenurge: { // intentional trick: the "free item" is a lie, stealing only costs 80 health
        options: [{choice: 1, h2: "Steal.", p: "Gain an extra item for free!"}],
        choose() {
            if (speciallock != false) return;
            speciallock = true;
            p1.health -= 80;
            updateAdventureScreen();
        },
    },
    danceclubspill: { // lose 0-1 random cards; taking the cards also gives 2 new ones
        options: [
            {choice: 1, h2: "Take the Cards", p: "Take all the cards you see, may or may not be yours."},
            {choice: 2, h2: "Leave Quickly", p: "Lose a few random cards."},
        ],
        choose(choice) {
            if (speciallock != false) return;
            speciallock = true;
            let lose = () => sample(Object.keys(p1.deck),randNum(0,1)).forEach((key) => delete p1.deck[key]);
            if (choice == 2 && Object.keys(p1.deck).length > 2) {
                lose();
            } else {
                lose();
                addToDeck("p1",lootPick("standard"));
                addToDeck("p1",lootPick("standard"));
            }
        },
    },
    cardtornado: { // two random cards or 80 health
        options: [
            {choice: 1, h2: "Block the Tornado With Your Backpack", p: "+2 random cards."},
            {choice: 2, h2: "Run Through the Tornado", p: "-60 health."},
        ],
        choose(choice) {
            if (speciallock != false) return;
            speciallock = true;
            if (choice == 1) {
                addToDeck("p1",lootPick("standard"));
                addToDeck("p1",lootPick("standard"));
            } else {
                p1.health -= 60;
            }
        },
    },
    knowledge: { // +0.5 mana gain, or +25% max health
        options: [
            {choice: 1, h2: "Book of Mana Harnessing", p: "+0.5 mana gain."},
            {choice: 2, h2: "Book of Life", p: "+25% more max health."},
        ],
        choose(choice) {
            if (speciallock != false) return; // one book per visit
            speciallock = true;
            if (choice == 1) {
                p1.managain += 0.5;
            } else if (choice == 2) {
                let am = Math.round(p1.maxhealth/4);
                p1.maxhealth += am;
                p1.health += am;
            }
            updateAdventureScreen();
        },
    },
    rest: { // hotel rooms
        options: [
            {choice: 1, h2: "Standard Room", p: "+70 health, but at the cost of 50 coda coins. Capped at max health.", attrs: {"data-cost": 50, "data-heal": 70}},
            {choice: 2, h2: "ULTRA-CHEAP Room", p: "Dirty, old mattresses for the night. It's free, but only heals 20 health.", attrs: {"data-cost": 0, "data-heal": 20}},
        ],
        choose(choice,data,element) {
            if (speciallock) return;
            if (p1.coins >= element.getAttribute("data-cost")) {
                p1.coins -= element.getAttribute("data-cost");
                p1.health += Number(element.getAttribute("data-heal"));
                capPlayerHealth();
                speciallock = true;
            }
            updateAdventureScreen();
        },
    },
    mystery: { // 120 CC: a random card with doubled stats, up to 3 times
        options: [{choice: 1, h2: "Mystery Box", p: "Lose 120 coda coins, but get a random card with DOUBLE stats."}],
        choose() {
            if (p1.coins < 120 || !(speciallock < 3)) return;
            p1.coins -= 120;
            speciallock = typeof speciallock == "boolean" ? 1 : speciallock + 1;
            addToDeck("p1",null,["doubleStats"]);
            updateAdventureScreen();
        },
    },
    donate: { // every 10th donation: a Blessing, and the Charity unlock
        options: [{choice: 1, h2: "Donate", p: "Donate 10 coda coins for the greater good"}],
        choose(choice,data) {
            if (p1.coins < 10 && startmod != "greg") return;
            data.count += 1;
            p1.coins -= 10;
            if (data.count % 10 == 0) {
                addItem("p1","blessing",1);
                addUnlock("d1");
            }
        },
    },
    jamodarcardsdealer: { // guess the number: +100 or -100 CC
        options: [
            {choice: 1, h2: "1", p: "1 is simple. 1 is not composite or prime. 1 is superior."},
            {choice: 2, h2: "2", p: "2*2 and 2+2 are the same. 2 is the only even prime. 2 is the way."},
            {choice: 3, h2: "3", p: "3 rhymes with tree. 3 is a conservationist. #TeamThrees"},
        ],
        choose(choice) {
            if (speciallock != false) return;
            speciallock = true;
            p1.coins += choice == randNum(1,3) ? 100 : -100;
        },
    },
    jamodarcardsvendingmachine: { // 50 CC: a random drink, -50..+50 health and max health
        options: [{choice: 1, h2: "Use Vending Machine", p: "Get a random drink."}],
        choose() {
            if (speciallock != false || p1.coins < 50) return;
            speciallock = true;
            p1.coins -= 50;
            let drinks = {1: 50, 2: 25, 3: null, 4: -25, 5: -50}; // 3: anything from -20 to +20
            let rand = randNum(1,5);
            let change = drinks[rand] ?? randNum(-20,20);
            p1.health += change;
            p1.maxhealth += change;
        },
    },
    strongwinds: { // lose a card and some coins, or 30 max health
        options: [
            {choice: 1, h2: "Keep Going", p: "Push further, but lose a card and a few coins along the way."},
            {choice: 2, h2: "Succumb to the Winds", p: "-30 max health."},
        ],
        choose(choice) {
            if (speciallock != false) return;
            speciallock = true;
            if (choice == 1 && Object.keys(p1.deck).length > 1) {
                delete p1.deck[randItem(Object.keys(p1.deck))];
                p1.coins = Math.max(0, p1.coins - randNum(15,70));
            } else {
                p1.maxhealth -= 30;
                if (p1.health > p1.maxhealth) p1.health = p1.maxhealth;
            }
        },
    },
    filoriver: { // the subscription costs data.toll; if you can't pay, you give the toll man a card instead
        options: [{choice: 1, h2: "Pay the Subscription", p: "Pay."}],
        choose(choice,data) {
            if (speciallock != false) return;
            if (p1.coins >= data.toll) {
                speciallock = true;
                p1.coins -= data.toll;
                return;
            }
            if (Object.keys(p1.deck).length < 2) { // your last card can't go: he takes every coin you have
                speciallock = true;
                p1.coins = 0;
                invspecial.innerHTML = `You can't pay ${data.toll} CC. The toll man takes every coin you have.`;
                return;
            }
            focusedSpecial = "givecard";
            invspecial.innerHTML = `You can't pay ${data.toll} CC. Click a card in your backpack to give it to the toll man.`;
            return false; // Travel stays hidden until a card is given
        },
    },
    filomeats: {
        options: [
            {choice: 1, h2: "Crispy BBQ Steak", className: "text-brown", p: "+50 max health & full stomach for 5 battles. Costs 100 CC"},
            {choice: 2, h2: "Honey Chicken Wings", className: "text-yell", p: "+75 max health & full stomach for 3 battles. Costs 100 CC"},
            {choice: 3, h2: "Flaming Reaper Chicken", className: "text-red", p: "-50 max health & flaming for 10 battles. Costs 50 CC"},
        ],
        choose(choice) {
            if (choice == 1 && p1.coins >= 100) {
                p1.maxhealth += 50;
                p1.health += 50;
                addItem("p1","fullstomach",5);
                p1.coins -= 100;
            } else if (choice == 2 && p1.coins >= 100) {
                p1.maxhealth += 75;
                p1.health += 75;
                addItem("p1","fullstomach",3);
                p1.coins -= 100;
            } else if (choice == 3 && p1.coins >= 50) {
                p1.maxhealth -= 50;
                p1.health -= 50;
                addItem("p1","flaming",10);
                p1.coins -= 50;
                checkDead();
            }
        },
    },
    // Marco Labs: Experiment 1 (data.js lasermanipulation). Clicking the option arms backpackActions.laserharnesser.
    laserharnesser: {
        options: [{choice: 1, h2: "Insert a Card", p: "Put one of your attack cards into the harnesser. Who knows what comes out."}],
        choose() {
            if (speciallock != false) return;
            focusedSpecial = "laserharnesser";
            invspecial.innerHTML = "Click an attack card in your backpack to put it into the harnesser.";
        },
    },
    // Marco Labs: Experiment 3 (data.js cloningbay). One flawed Quincy clone per visit, paid in health.
    cloningbay: {
        show(data,special) {
            let wrap = specialEvent.createWrapper(special);
            specialEvent.setTitle("Press a button:",wrap);
            Object.entries(data.choices).forEach(([key,c]) => {
                if (!meetsCondition(c.when)) return;
                let opt = specialEvent.addOption(`<h2>${c.h2}</h2><p>${c.p}</p><p class="deal-cost">−${c.healthPrice ?? data.healthPrice} health</p>`,key,special,wrap);
                setRarityGlow(opt,c.kind == "relic" ? relics[c.clone]?.rarity : cardRarityOf(c.clone));
            });
        },
        choose(choice,data) {
            let c = data.choices[choice];
            if (speciallock != false || !c || !meetsCondition(c.when)) return;
            let price = c.healthPrice ?? data.healthPrice;
            if (p1.health <= price) {
                invspecial.innerHTML = "You're too weak to give a sample.";
                return;
            }
            speciallock = true;
            p1.health -= price;
            if (c.consumeRelic) delete p1.relics[c.consumeRelic];
            if (c.kind == "relic") addRelic("p1",c.clone);
            else addToDeck("p1",c.clone);
            if (data.cloneFlag) setFlag(data.cloneFlag);
            invspecial.innerHTML = `The pod drains, and out steps ${(c.kind == "relic" ? relics : cards)[c.clone]?.formal}.`;
            updateAdventureScreen();
        },
    },
};
/** Builds an event's options from its entry (title + options, or its own show). */
function showSpecialEvent(special,data) {
    let event = SPECIAL_EVENTS[special];
    if (event.show) return event.show(data,special);
    let wrap = specialEvent.createWrapper(special);
    if (event.title) specialEvent.setTitle(event.title,wrap);
    let options = typeof event.options == "function" ? event.options(data) : event.options;
    options.filter((o) => meetsCondition(o.when)).forEach((o) => {
        let opt = specialEvent.addOption(`<h2${o.className ? ` class='${o.className}'` : ""}>${resolveStoryText(o.h2)}</h2><p>${resolveStoryText(o.p)}</p>`,o.choice,special,wrap);
        Object.entries(o.attrs ?? {}).forEach(([k,v]) => opt.setAttribute(k,v));
    });
}
/** A custom choice's button: title, text, and an optional `needs` label (what its `when` asks for). Text can hold .IF{}. */
function choiceOptionHtml(choice) {
    return `<h2>${resolveStoryText(choice.h2)}</h2><p>${resolveStoryText(choice.p)}</p>${choiceExtrasHtml(choice)}`;
}
/** The small print under a choice: what it needs (`needs`) and its odds (`chance`). */
function choiceExtrasHtml(choice) {
    let needs = choice.needs ? `<p class="choice-needs">${resolveStoryText(choice.needs)}</p>` : "";
    let odds = choice.chance != null ? `<p class="choice-odds" title="Chance it works">🎲 ${Math.round(choiceChance(choice)*100)}%</p>` : "";
    return odds + needs; // the odds first, then what changes them
}
/**
 * Phase 7.10: a choice's odds. `chance` (0-1) plus every `chanceBonus` entry whose `when` holds ({when, add}), e.g. better
 * odds with a strong card: chanceBonus: [{when: {cardStat: ["atk", 40]}, add: 0.25}]. Kept between 0 and 1.
 */
function choiceChance(choice) {
    let c = Number(choice.chance ?? 1) + Number(choice.chanceStep ?? 0)*Number(choice.uses ?? 0); // chanceStep: better odds each try (Wishing Well)
    if (p1?.relics?.hustlerssleeve) c += p1.relics.hustlerssleeve.attr/100; // Hustler's Sleeve: things just go your way
    (choice.chanceBonus ?? []).forEach((b) => { if (meetsCondition(b.when)) c += Number(b.add ?? 0); });
    return Math.max(0,Math.min(1,c));
}
/** Rolls a `chance` choice: the choice itself on a success, its `fail` ({result, goto, ...effects}) on a failure. */
function rollChoice(choice) {
    if (choice.chance == null || Math.random() < choiceChance(choice)) return choice;
    return {...(choice.fail ?? {}), failed: true};
}
/** The reward reroll button (card/relic rewards, card choices): free ones from Quincy's Orb first, then 15 coins each. */
function showEventReroll() {
    let btn = byId("reroll");
    btn.innerHTML = freeRerolls > 0 ? "Reroll (free: Quincy's Orb)" : (p1.couponRerolls > 0 ? "Reroll (free: Reroll Coupon)" : "Reroll (15 coda coins)");
    setShown(btn,rerolls > 0 || freeRerolls > 0);
}
function handleSpecial(special) {
    let data = curspecials[special];
    if (!rerolled && !["chooserelic","buycard","buyrelic"].includes(special)) { // those have their own rules (Phase 5)
        rerolls = tryAccess(data,"rerolls",5);
        freeRerolls = rerolls > 0 ? quincyFreeRerolls() : 0; // a reward you can't reroll gets no free one either
        rerolled = true;
    }
    if (SPECIAL_EVENTS[special]) showSpecialEvent(special,data); // one-off events (Phase 6 registry)
    if (special == "chooserelic") { // Phase 5 boss reward: pick 1 of 3 relics, free
        setShown(embtnWrap,true);
        embtn.innerHTML = "Choose a Relic";
        emtitle.innerHTML = "Choose a Relic";
        let picked = [];
        buildShopSlots("relic",tryAccess(data,"slots",SHOP_RELIC_SLOTS)).forEach((element,i) => fillChoiceRelicSlot(element,data,picked,i == 0 ? data.include : null));
    }
    if (special == "conchange") {
        if (hasUnlock(data.con) && tryAccess(data,"used") != true) {
            curlocation.loretext = data.loretext;
            if (Object.hasOwn(data,"addspecial")) {
                let newspecial = Object.keys(data.addspecial)[0];
                let newdata = data.addspecial[newspecial];
                curlocation.special[newspecial] = newdata;
                curspecials[newspecial] = newdata;
                delete curlocation.special.conchange;
                delete curspecials.conchange;
                enterAdventureScreen();
                return false;
            }
        }
    }
    if (special == "custom" && textfinished == true) {
        let specialdiv = specialEvent.createWrapper("custom");
        if (Object.hasOwn(data,"title")) {
            specialEvent.setTitle(data.title,specialdiv);
        }
        let possiblechoices = structuredClone(data.choices);
        for (let possible of Object.keys(possiblechoices)) {
            let choice = possiblechoices[possible];
            if (!meetsCondition(choice.when)) { delete possiblechoices[possible]; continue; } // Phase 7: options that need something
            if ((choice.once || choice.untilSuccess) && curlocation.usedChoices?.includes(possible)) { delete possiblechoices[possible]; continue; } // Phase 7.12: look-around options go once picked (untilSuccess: once it worked)
            if (Object.hasOwn(choice,"con")) {
                if (typeof choice.con == "string") {
                    choice.con = [choice.con]
                }
                if (choice.con.includes("disposablecard") && Object.keys(p1.deck).length < 2) {
                    delete possiblechoices[possible];
                }
                if (choice.con.includes("haverelic") && Object.keys(p1.relics).length < 1) {
                    delete possiblechoices[possible];
                }
            }
        }

        if (Object.hasOwn(data,"choicepool") && Object.hasOwn(data,"choicecount")) {
            let choices = [];
            let pool = structuredClone(data.choicepool);
            for (let sampler of Object.keys(pool)) {
                if (Object.keys(possiblechoices).includes(sampler) == false) {
                    delete pool[sampler];
                }
            }
            for (let i = 0; i < data.choicecount; i++) {
                let chosen = lib.weight(pool);
                choices.push(chosen);
                delete pool[chosen];
            }
            for (let j =0; j < choices.length; j++) {
                let choice = data.choices[choices[j]];
                let opt = specialEvent.addOption(choiceOptionHtml(choice),choices[j],special,specialdiv);
            }
        } else {
            for (let j =0; j < Object.keys(possiblechoices).length; j++) {
                let choice = data.choices[Object.keys(possiblechoices)[j]];
                let opt = specialEvent.addOption(choiceOptionHtml(choice),Object.keys(possiblechoices)[j],special,specialdiv);
            }
        }
    }
    if (special == "setstage" && textfinished == true) {
        let specialdiv = specialEvent.createWrapper("setstage");
        if (Object.hasOwn(data,"title")) {
            specialEvent.setTitle(data.title,specialdiv);
        }
        for (let j =0; j < Object.keys(data.choices).length; j++) {
            let choice = data.choices[Object.keys(data.choices)[j]];
            if (!meetsCondition(choice.when)) continue; // e.g. Construct's Hole: no jumping once you've filled it
            let opt = specialEvent.addOption(`<h2>${choice.specialheader}</h2><p>${choice.specialdesc}</p>`,Object.keys(data.choices)[j],special,specialdiv);
        }
    }
    if (special == "setloc" && textfinished == true) {
        let specialdiv = specialEvent.createWrapper("setloc");
        if (Object.hasOwn(data,"title")) {
            specialEvent.setTitle(data.title,specialdiv);
        }
        for (let j =0; j < Object.keys(data.choices).length; j++) {
            let choice = data.choices[Object.keys(data.choices)[j]];
            if (!meetsCondition(choice.when)) continue; // e.g. Construct's Hole: no jumping once you've filled it
            let opt = specialEvent.addOption(`<h2>${choice.specialheader}</h2><p>${choice.specialdesc}</p>`,Object.keys(data.choices)[j],special,specialdiv);
        }
    }
    if (special == "addloc" && textfinished == true) {
        let specialdiv = specialEvent.createWrapper("addloc");
        if (Object.hasOwn(data,"title")) {
            specialEvent.setTitle(data.title,specialdiv);
        }
        for (let j =0; j < Object.keys(data.choices).length; j++) {
            let choice = data.choices[Object.keys(data.choices)[j]];
            let opt = specialEvent.addOption(`<h2>${choice.specialheader}</h2><p>${choice.specialdesc}</p>`,Object.keys(data.choices)[j],special,specialdiv);
        }
    }
    if (special == "gaincard" && textfinished == true) {
        // New Way
        setShown(offerwrapper,true);
        cardoffer.classList.remove("hide");
        let cardName = "";
        let cardQuery = data.cardgain;
        if (cardQuery == undefined) {
            cardQuery ="";
        }
        if (data.cardloottable) {
            cardName = lootPick(data.cardloottable);
        } else {
            cardName = cardQuery.split("?")[0];
        }

        offeredCard = changePropertiesByQuery(structuredClone(cards[cardName]),cardQuery);
        displayCard(cardoffer,offeredCard);
        showEventReroll();
    }
    if (special == "gainrelic" && textfinished == true) {
        setShown(offerwrapper,true);
        relicoffer.classList.remove("hide");
        offeredRelic = data.relicgain;
        displayRelic(relicoffer,relics[offeredRelic]);
        showEventReroll();
        // (it used to also addRelic here, on top of the click, so every offered relic was given twice)
    }
    if (special == "choosecard") {
        setShown(embtnWrap,true);
        embtn.innerHTML = "Choose Card";
        emtitle.innerHTML = "Choose Card";
        
        let shopUniques = []; // names already offered here (Uniques and everything else: no repeats)
        setShopCardSlots(tryAccess(data,"slots",SHOP_CARD_SLOTS)); // the event decides (default 5)
        shopCardSlots().forEach(function(element) {
            {
                let tempLootTable = cardTable(data?.cardloottable) ? data.cardloottable : "standard";
                let card = structuredClone(shopcards[lootPick(tempLootTable,shopUniques)]); // its own copy (rolls used to change the shared template)
                shopUniques.push(card.name);
                shopOffers[element.id] = card;
                element.removeAttribute("data-sold");
                element.classList.remove("sold");
                card.effects = {};
                let chance = randNum(1,3); // 1/3 chance of increasing stats
                if (chance > 2) {
                    let chance2 = randNum(1,10);
                    if (chance2 > 0) { // guaranteed to provide 0.7-1.3x buff
                        if (Object.hasOwn(card,"atk")) {
                            card.atk *= randNum(7,13)/10;
                            card.atk = Math.round(card.atk);
                        }
                        if (Object.hasOwn(card,"heal")) {
                            card.heal *= randNum(7,13)/10;
                            card.heal = Math.round(card.heal);
                        }
                    } 
                    if (chance2 > 4) { // 60% chance of decreasing cooldown by 1
                        let prevcool = card.cool;
                        card.cool -= randNum(1,3);
                        if (card.cool < 1 && prevcool != 0) {
                            card.cool = 1;
                        }
                        if (card.cool < 0) {
                            card.cool = 0;
                        }
                        card.hp *= randNum(7,13)/10; // also further applies buff
                        card.hp = Math.round(card.hp);
                    }
                    if (chance2 > 7) { // 30% chance of decreasing manause by 0.5-1.5
                        let prevuse = card.manause;
                        if (card.manause >= 1) {
                            card.manause -= randNum(1,3)/2;
                        }
                        // ensures manause stays above 0.5 (cannot make below)
                        if (prevuse >= 0.5 && card.manause < 0.5) {
                            card.manause = 0.5;
                        }
                    }
                }
                displayCard(element,card);
                setRarityGlow(element,cardRarityOf(card.name));
                element.setAttribute("data-card",card.name);
                byId(element.getAttribute("id").replace("-main","-tag")).innerHTML = "";
            }
        });
        showEventReroll();
    }
    if (special == "cardpacks") {
        setShown(embtnWrap,true);
        embtn.innerHTML = "Open Shop";
        emtitle.innerHTML = "Card Packs";
        renderCardPackShop(data);
    }
    if (special == "buycard") {
        setShown(embtnWrap,true);
        embtn.innerHTML = "Open Shop";
        emtitle.innerHTML = "Buy Card";
        setShopCardSlots(tryAccess(data,"slots",SHOP_CARD_SLOTS));
        let picked = [];
        shopCardSlots().forEach((element) => fillShopCardSlot(element,data,picked));
        addShopServices(); // Phase 5: upgrade / remove, by clicking a backpack card
        shopData = data;
        showShopReroll();
    }
    if (special == "buyrelic") {
        let shopRelics = []; // Phase 5: no relic twice in one shop
        buildShopSlots("relic",tryAccess(data,"slots",SHOP_RELIC_SLOTS)).forEach((element) => fillShopRelicSlot(element,data,shopRelics));
        if (!Object.hasOwn(curspecials,"buycard")) addShopServices();
        shopData = data;
        showShopReroll(); // (a leftover choose-card line here hid it again: rerolls is 0 in shops)
    }
    if (Object.hasOwn(data,"showopt")) {
        let specialdiv = specialEvent.createWrapper(special);
        let info = specials[special];
        let opt1 = specialEvent.addOption(`<h2>${info.formal}</h2><p>${info.desc}</p>`,special,"focus-special",specialdiv);
    } else {
        if (["upgcard","sacrificecard","infernalfoil","energizer","destroycard","duplicatecard","diamondfoil","gamble","showcard"].includes(special)) {
            focusedSpecial = special;
        }
    }
}
// -- ADVENTURE SCREEN: entering a location (Phase 6: split into steps) --
/** Shows the current location: text, rewards, specials, travel buttons, then the backpack. */
function enterAdventureScreen() {
    if (curlocation === locations[curlocation.name]) curlocation = visitLocation(curlocation.name); // never edit the map data
    adventurescreen.style.opacity = 1;
    adventurescreen.style.display = "block";
    showLocationText();
    resetLocationUI();
    if (applySkipOutcome()) return; // the skip swapped in another location and already drew it
    renderBattleRewards();
    claimArrivalRewards();
    if (claimOncePerVisit("autosave")) saveRun(); // once per stop, before anything there is used
    setProceedPrompt();
    if (runLocationSpecials()) return; // a special swapped the location's specials and already redrew the screen
    setTravelButtons();
    showInventoryHint();
    annotateText(loretxt);
    revealNewStoryText();
    updateAdventureScreen();
}
/** Title, description and story text. Text without "||" pages is finished at once. */
function showLocationText() {
    curloctxt.innerHTML = "Current Location: "+curlocation.formal;
    curlocdesctxt.innerHTML = curlocation.desc;
    if (!curlocation.loretext.includes("||")) {
        currenttext = curlocation.loretext;
        textfinished = true;
        if (claimOncePerVisit("storyreveal")) storyRevealFrom = 0; // a one-page story types out too, once
    } else if (!textfinished && currenttext == "" && currenttextnum == 0) { // arriving: the first page shows (and types) without a Next click
        storyRevealFrom = 0;
        currenttext = curlocation.loretext.split("||")[0];
        currenttextnum = 1;
    }
    loretxt.innerHTML = curlocation.loretext;
}
/** Clears everything the previous location's specials put on screen. */
function resetLocationUI() {
    setShown(offerwrapper,false);
    setShown(byId("shop-cards-container"),false);
    setShown(byId("shop-relics-container"),false);
    byId("aftertext").innerHTML = "";
    setShown(embtnWrap,false);
    clearChildren(byId("special-wrapper"));
    setShown(byId("reroll"),false);
    focusedSpecial = null;
}
/**
 * After skipping a location, the next one either changes: the skipped location's `skipalt`
 * replaces it ("none" removes it), or it shows its own `altdesc` / `alttext`.
 * @returns {boolean} true when it swapped the location and redrew the screen.
 */
function applySkipOutcome() {
    if (skippedAlt) { skippedAlt = false; return false; }
    if (!skipped) return false;
    let prevLocation = locationData(locationsarr[curlocationindex-1]);
    let skipalt = tryAccess(prevLocation,"skipalt");
    if (skipalt && curlocation.name != skipalt) {
        if (skipalt == "none") locationsarr.splice(curlocationindex,1);
        else locationsarr.splice(curlocationindex,1,skipalt);
        skippedAlt = true;
        curlocation = visitLocation(locationsarr[curlocationindex]);
        enterAdventureScreen();
        return true;
    }
    if (!Object.hasOwn(prevLocation,"skipalt")) {
        if (tryAccess(curlocation,"altdesc")) curlocdesctxt.innerHTML = curlocation.altdesc;
        if (tryAccess(curlocation,"alttext")) {
            curlocation.loretext = curlocation.alttext;
            currenttext = curlocation.loretext;
            loretxt.innerHTML = currenttext;
        }
    }
    return false;
}
/** True the first time `key` is claimed at this stop of the run; later redraws get false. */
function claimOncePerVisit(key) {
    p1.visitClaims ??= {};
    if (p1.visitClaims[key] === curlocationindex) return false;
    p1.visitClaims[key] = curlocationindex;
    return true;
}
/** Location rewards paid on arrival (once per visit, not on every redraw). */
function claimArrivalRewards() {
    if (curlocation.arrivalcoins && claimOncePerVisit("arrivalcoins")) {
        p1.coins += curlocation.arrivalcoins;
    }
    // an item the stop hands you (Quincy's House: Quincy's Orb); waits for the story text, and a skipped stop gives none
    if (curlocation.arrivalitem && textfinished && !skipped && claimOncePerVisit("arrivalitem")) {
        addItem("p1",curlocation.arrivalitem); // owning it already changes nothing
        byId("aftertext").innerHTML += `<p>You got ${items[curlocation.arrivalitem]?.formal ?? curlocation.arrivalitem}!</p>`;
    }
    // ultimate charge waits for the story text, and a skipped stop gives none
    // relics that act once per stop (Clerk Quincy); waits for the story text, and a skipped stop doesn't count
    if (textfinished && !skipped && claimOncePerVisit("relicarrive")) runRelicHooks("onArrive");
    if (curlocation.journal && textfinished && !skipped && claimOncePerVisit("journal")) addJournal(curlocation.journal); // Phase 7.12
    // Phase 7.8: a flag only for really getting here: a declined fight still visits its victory stop, but skipped
    if (curlocation.arrivalflag && !skipped && claimOncePerVisit("arrivalflag")) setFlag(curlocation.arrivalflag);
    if (curlocation.ultimatecharge && textfinished && !skipped && p1.ultimate && claimOncePerVisit("ultimatecharge")) {
        addUltimateCharge(curlocation.ultimatecharge);
        byId("aftertext").innerHTML += `<p>Your ultimate (${ultimateDef()?.formal}) gained ${curlocation.ultimatecharge} charge.</p>`;
    }
}
/** "Travel to X" or "Begin fight with Y", plus the location's proceed text. */
function setProceedPrompt() {
    if (curlocation.proceedspecial) {
        let [type, arg] = curlocation.proceedspecial.split("|");
        if (type == "fight" && textfinished) {
            proceedtxt.innerHTML = "Begin Fight With "+enemies[arg].formal;
            setTravelAction("fight");
        }
    } else {
        let nextIndex = nextStopIndex(curlocationindex);
        let nextStop = locationData(locationsarr[nextIndex]) ?? locationData(locationsarr[locationsarr.length-1]); // past the end: the last stop, as before
        proceedtxt.innerHTML = "Travel To Next Location: "+nextStop.formal;
        setTravelAction("travel");
    }
    proceeddesc.innerHTML = curlocation.proceedtext;
}
/**
 * Builds the location's specials once its story text is finished. Skipped locations get none.
 * Returns true when a special (conchange) swapped in new specials and redrew the screen itself: the caller stops,
 * and so does this loop (it used to carry on over the old list and build the new specials' options a second time).
 */
function runLocationSpecials() {
    if (!skipped && sceneActive()) { // Phase 7.5: the conversation's replies come before the location's specials
        curspecials = {};
        if (textfinished) showSceneReplies();
        return false;
    }
    if (!Object.hasOwn(curlocation,"special") || (skipped && !curlocation.token)) { // a crossroads always shows its options (it hides Travel)
        curspecials = {};
        return;
    }
    curspecials = structuredClone(curlocation.special);
    if (typeof curspecials != "object" || !textfinished) return;
    for (let special in curspecials) {
        if (["buycard","choosecard","cardpacks"].includes(special)) setShown(byId("shop-cards-container"),true);
        if (["buyrelic","chooserelic"].includes(special)) setShown(byId("shop-relics-container"),true);
        if (handleSpecial(special) === false) return true;
    }
    return false;
}
/**
 * Styles the speaker at the start of each story page: "You: hi" -> <span class="speaker">You:</span> hi (style.css .speaker).
 * A speaker is 1-3 capitalised words (letters, digits, ' . -) or "???", then a colon, at the very start of a page
 * (text start or after <br>). "It read:" (lowercase word) and markup like ".bold{You}:" are left alone.
 */
const SPEAKER_AT_PAGE_START = /(^|<br>)(\s*)((?:[A-Z0-9][\w'.-]*|\?{2,})(?: (?:[A-Z0-9][\w'.-]*|\?{2,})){0,2}):/g;
function markSpeakers(html) {
    return String(html ?? "").replace(SPEAKER_AT_PAGE_START,(m,start,space,name) => start+space+speakerHtml(name));
}
/**
 * A round portrait. focus = [x, y, zoom] (data.js speakers): the point of the image (0-1 from its top left) that sits
 * in the middle of the circle, and how many times the circle's width the image is drawn. No focus: centred, cropped to fill.
 */
function speakerPortraitHtml(src,focus) {
    let style = focus ? ` style="--fx: ${focus[0]}; --fy: ${focus[1]}; --zoom: ${focus[2] ?? 1}"` : "";
    return `<span class="speaker-portrait${focus ? " focused" : ""}"${style}><img src="${src}" alt=""></span>`;
}
/** Phase 7.6: a speaker's name, coloured (and with a portrait) from data.js `speakers`; "You" is the current character. */
function speakerHtml(name) {
    let look = name == "You" ? characters[startmod] : speakers[name.toLowerCase().replaceAll(" ","")];
    let style = look?.color ? ` style="--speaker-color: ${look.color}"` : "";
    let img = look?.img ? speakerPortraitHtml(look.img,look.focus ?? (name == "You" ? speakers[startmod]?.focus : null)) : "";
    return `<span class="speaker${look?.color ? " has-color" : ""}"${style}>${img}${name}:</span>`;
}
/**
 * Story text a choice adds after you pick it (Phase 7: a choice's `result`; "||" = new paragraph). Kept for this stop only:
 * redraws show it again, travelling clears it.
 */
var choiceResults = {at: -1, pages: []};
function showChoiceResult(text) {
    if (!text) return;
    if (choiceResults.at !== curlocationindex) choiceResults = {at: curlocationindex, pages: []};
    let freshFrom = choiceResults.pages.length;
    choiceResults.pages.push(...resolveStoryText(text).split("||"));
    loretxt.innerHTML = markSpeakers(currenttext) + choiceResultsHtml(freshFrom);
    annotateText(loretxt);
}
/** The results as story paragraphs; pages from index `freshFrom` on fade in. */
function choiceResultsHtml(freshFrom = Infinity) {
    if (choiceResults.at !== curlocationindex) return "";
    return choiceResults.pages.map((page,i) => {
        let isNew = i >= freshFrom;
        return `<br><span class="story-result${isNew ? " story-new" : ""}">${markSpeakers(page.trim())}</span>`;
    }).join("");
}
// -- SCENES (Phase 7.5): conversations with replies --
/**
 * A location's `scene`: {start: "start", nodes: {id: {text, next, choices: [{say, p, needs, when, goto, cost, ...effects}]}}}.
 * The story box shows the conversation so far: a node's text ("||" pages, read with Next), then "You: <reply>", then the
 * next node. While the current node has replies they replace the location's specials and Travel; a reply with no `goto`
 * (or a node with no replies) ends the scene, and the location's specials appear as usual.
 * `next` chains a node straight into another. Text can hold .IF{}. A reply takes the same effects as a custom choice
 * (setflag, coins, heal, gainrelic, gaincard, gainitem...) plus `cost` (coins; hidden by `when: {minCoins}` if you like).
 */
function sceneNodeText(scene, id) {
    let pages = [], last = id, guard = 0;
    while (id && scene.nodes[id] && guard++ < 50) {
        last = id;
        pages.push(resolveStoryText(scene.nodes[id].text ?? ""));
        id = scene.nodes[id].choices ? null : scene.nodes[id].next;
    }
    return {text: pages.filter((p) => p.trim() != "").join("||"), last};
}
/** On arrival: the scene's first node becomes the story text. */
var sceneStarting = null; // the location whose scene is starting (resolveStoryText reads its sceneVars)
function startScene(loc) {
    loc.sceneVars = structuredClone(loc.scene.vars ?? {}); // numbers the replies change (vars: {price: -40}), shown with .VAR{price}
    sceneStarting = loc;
    let {text, last} = sceneNodeText(loc.scene, loc.scene.start ?? "start");
    sceneStarting = null;
    loc.loretext = text;
    loc.sceneNode = last;
}
/** The current node's replies you can pick ({reply, i}); none = the scene is over. */
function sceneReplies() {
    let node = curlocation?.scene?.nodes?.[curlocation.sceneNode];
    return (node?.choices ?? []).map((reply,i) => ({reply, i})).filter(({reply}) => meetsCondition(reply.when));
}
function sceneActive() { return sceneReplies().length > 0; }
function showSceneReplies() {
    let wrap = specialEvent.createWrapper("scene");
    wrap.classList.add("scene-replies");
    sceneReplies().forEach(({reply, i}) => {
        let p = reply.p ? `<p>${resolveStoryText(reply.p)}</p>` : "";
        specialEvent.addOption(`<h2>“${resolveStoryText(reply.say)}”</h2>${p}${choiceExtrasHtml(reply)}`,i,"scene",wrap).classList.add("scene-reply");
    });
}
// -- SHOW A CARD (Phase 7.11): your deck as something to talk about --
/**
 * Location special `showcard`: click one of your cards to show (or give) it to someone; they react to that card.
 *   showcard: {prompt: "Click a card to show the Collector.", give: false, reactions: [
 *       {card: "spearman", result: "...", coins: 10},            // this exact card
 *       {match: {minAtk: 40}, result: "..."},                     // or a card like this: minAtk, minHp, minRarity, maxRarity, minLevel
 *       {result: "Collector: A {card}? Hm."},                     // no card / match = anything else
 *   ]}
 * First reaction that fits wins; "{card}" in its text is the card's name. Reactions take choice effects (coins, heal, gainrelic,
 * setflag, journal...) and `when`. `give: true` (or a reaction's own `give`) takes the card. Once per visit.
 */
function cardMatches(card,match) {
    if (!match) return true;
    let rarity = cardRarityOf(card.name);
    const tests = {
        minAtk: (v) => Number(card.atk ?? 0) >= v, minHp: (v) => Number(card.hp ?? 0) >= v,
        minRarity: (v) => rarity >= v, maxRarity: (v) => rarity <= v, minLevel: (v) => Number(card.level ?? 0) >= v,
    };
    return Object.entries(match).every(([k,v]) => tests[k] ? tests[k](v) : (console.warn("showcard: unknown match key",k), false));
}
function showCardToSomeone(key,card) {
    let data = curspecials.showcard;
    if (!data || !card || curlocation.cardShown) return;
    let reaction = (data.reactions ?? []).find((r) => (!r.card || r.card == card.name) && cardMatches(card,r.match) && meetsCondition(r.when));
    if (!reaction) return;
    let give = reaction.give ?? data.give;
    if (give && Object.keys(p1.deck).length < 2) { invspecial.innerHTML = "Can't give away your last card!"; return; }
    curlocation.cardShown = true;
    let name = card.formal ?? card.name;
    if (give) delete p1.deck[key];
    let r = rollChoice(reaction); // a reaction can have chance / fail too (the Card Magician)
    let after = r.cardaction && p1.deck[key] ? applyCardAction(key,r.cardaction) : name; // cardaction: "upgrade" / "transform" the shown card
    applyChoiceEffects(r);
    showChoiceResult(String(r.result ?? "").replaceAll("{card}",name).replaceAll("{newcard}",after));
    focusedSpecial = null;
    invspecial.innerHTML = give ? `You gave away ${card.formal ?? card.name}.` : "";
    if (curlocation.forceaction) setShown(travelbtn,true);
    updateAdventureScreen();
}
// -- FIGHT FRAMING (Phase 7.14): what you said before a fight changes it --
/** A choice's `framing: "name"` applies balanceRules.fightFraming[name] to the fight at the same stop (then it's used up). */
function applyFightFraming() {
    let f = Run.fightFraming;
    Run.fightFraming = null;
    let here = [];
    if (f && f.at == curStopKey()) here.push(f);
    // framing: {name, at: "stop"}: set earlier, used at the first fight at that stop
    let later = Run.laterFramings ?? [];
    here.push(...later.filter((l) => l.at == "loc:"+curlocation?.name));
    Run.laterFramings = later.filter((l) => l.at != "loc:"+curlocation?.name);
    here.forEach((h) => {
        let rule = balanceRules.fightFraming?.[h.name];
        if (!rule) return console.warn("fightFraming: no balanceRules.fightFraming entry",h.name);
        if (rule.enemyHealth) p2.health = Math.round(p2.health*rule.enemyHealth);
    });
}
// -- JOURNAL (Phase 7.12): this run's story so far and what you found out --
/** Writes a discovery down ({title, text}); the same title is written once. Text can hold .IF{}. */
function addJournal(entry) {
    if (!entry?.title || Run.journal.some((e) => e.title == entry.title)) return;
    Run.journal.push({title: resolveStoryText(entry.title), text: resolveStoryText(entry.text ?? ""), at: curlocation?.formal ?? ""});
    let btn = byId("journal-btn");
    if (btn) { btn.classList.remove("journal-new"); void btn.offsetWidth; btn.classList.add("journal-new"); }
}
/** Keeps the story of the stop you're leaving, as far as you read it. */
function logStoryOfStop() {
    let text = (textfinished ? curlocation.loretext.replaceAll("||","<br>") : currenttext) + choiceResultsHtml();
    if (!String(text).trim() || skipped) return;
    let last = Run.storyLog.at(-1);
    if (last && last.title == curlocation.formal && last.text == text) return;
    Run.storyLog.push({title: curlocation.formal, text});
}
function renderJournal() {
    let found = byId("journal-discoveries"), log = byId("journal-story");
    if (!found || !log) return;
    found.innerHTML = Run.journal.length ? Run.journal.map((e) =>
        `<div class="journal-entry"><h3>${e.title}</h3><p class="journal-at">${e.at}</p><p>${e.text}</p></div>`).join("")
        : `<p class="journal-empty">Nothing written down yet.</p>`;
    log.innerHTML = Run.storyLog.length ? Run.storyLog.map((e) =>
        `<div class="journal-entry"><h3>${e.title}</h3><p>${markSpeakers(e.text)}</p></div>`).join("")
        : `<p class="journal-empty">The journey has only just begun.</p>`;
    annotateText(found);
    annotateText(log);
}
byId("journal-btn")?.addEventListener("click",() => { renderJournal(); openTab("journal-story-tablink","journalstorytab"); });
// -- TYPEWRITER (Phase 7.6): a new story page types itself out; a click on the text or Next shows it all at once --
var storyRevealFrom = null; // where in currenttext the page still to type starts (null = nothing to type)
var typewriter = null;      // the page being typed: {finish()}
const TYPEWRITER = {charsPerSecond: 90, maxSeconds: 2.5}; // long pages speed up to finish within maxSeconds
function storyHtmlWithReveal() {
    if (storyRevealFrom == null || storyRevealFrom > currenttext.length) return markSpeakers(currenttext);
    return markSpeakers(currenttext.slice(0,storyRevealFrom)) + `<span class="story-reveal">${markSpeakers(currenttext.slice(storyRevealFrom))}</span>`;
}
/** Starts typing the page marked by storyHtmlWithReveal (after annotateText has turned its markup into HTML). */
function revealNewStoryText() {
    typewriter?.finish();
    let el = loretxt.querySelector(".story-reveal");
    storyRevealFrom = null;
    if (!el) return;
    let walker = document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
    let nodes = [];
    while (walker.nextNode()) nodes.push({node: walker.currentNode, text: walker.currentNode.nodeValue});
    let total = nodes.reduce((n,t) => n+t.text.length,0);
    if (total == 0) return;
    nodes.forEach((t) => { t.node.nodeValue = ""; });
    el.querySelectorAll("img").forEach((img) => img.classList.add("typing-hidden"));
    let wrapper = byId("special-wrapper");
    wrapper.classList.add("story-typing"); // choices wait until the page is typed
    let perTick = Math.max(1,Math.ceil(total / (TYPEWRITER.maxSeconds*60)), Math.round(TYPEWRITER.charsPerSecond/60));
    let shown = 0, timer;
    const draw = () => {
        let left = shown;
        nodes.forEach((t) => { let n = Math.min(t.text.length,Math.max(0,left)); t.node.nodeValue = t.text.slice(0,n); left -= t.text.length; });
    };
    const finish = () => {
        clearInterval(timer);
        shown = total; draw();
        el.querySelectorAll("img").forEach((img) => img.classList.remove("typing-hidden"));
        wrapper.classList.remove("story-typing");
        if (typewriter?.finish === finish) typewriter = null;
    };
    timer = setInterval(() => { shown += perTick; if (shown >= total) finish(); else draw(); },1000/60);
    typewriter = {finish};
}
/** True if a page was still typing (it's now shown whole): the click that did it shouldn't also advance. */
function finishTypewriter() {
    if (!typewriter) return false;
    typewriter.finish();
    return true;
}
loretxt.addEventListener("click",() => finishTypewriter());
/** Picks reply `i`: its effects, then "You: ..." and the next node are added to the story and shown. */
function chooseSceneReply(i) {
    let node = curlocation.scene?.nodes?.[curlocation.sceneNode];
    let reply = node?.choices?.[i];
    if (!reply || !textfinished || !meetsCondition(reply.when)) return;
    let cost = typeof reply.cost == "string" ? Number(curlocation.sceneVars?.[reply.cost] ?? 0) : reply.cost; // a var name: that scene number
    if (cost) {
        if (p1.coins < cost && startmod != "greg") return; // Greg can go into debt, as in shops
        p1.coins -= cost;
    }
    let said = reply.line ?? `You: ${reply.say}`;
    reply = rollChoice(reply); // a failed `chance` reply goes to its fail.goto
    applyChoiceEffects(reply);
    playAudio("sounds/pop.mp3");
    let shownPages = curlocation.loretext.split("||").length;
    let next = reply.goto ? sceneNodeText(curlocation.scene,reply.goto) : {text: "", last: null};
    let line = resolveStoryText(said); // `line`: what you actually say, if not the button text
    let result = reply.result ? "<br>" + resolveStoryText(reply.result) : ""; // a reply's `result`: narration right after you speak
    curlocation.loretext += "||" + line + result + (next.text ? "<br>" + next.text : "");
    curlocation.sceneNode = next.last;
    currenttextnum = shownPages;
    textfinished = false;
    showNextStoryPage();
    updateAdventureScreen();
}
/** While "||" story pages remain: Next / Skip Dialogue. Afterwards: Travel (hidden by forceaction) / Skip. */
function setTravelButtons() {
    loretxt.innerHTML = storyHtmlWithReveal() + choiceResultsHtml();
    if (curlocation.loretext.includes("||") && !textfinished) {
        setTravelAction("next");
        setAltTravelAction("skipdialogue");
        setShown(alttravelbtn,true);
        for (let el of [proceedtxt, proceeddesc, byId("reroll"), embtnWrap]) setShown(el,false);
        return;
    }
    setAltTravelAction("skip");
    setShown(alttravelbtn,Object.hasOwn(curlocation,"skipallowed"));
    let forced = (Object.hasOwn(curlocation,"forceaction") && speciallock == false) // a choice must be made first
        || (!skipped && sceneActive()) // or a reply, mid-conversation
        || pendingPick != null; // or a card to pick (a choice's pickcard)
    setShown(travelbtn,!forced);
    setShown(proceedtxt,!forced); // no "Travel To Next Location" heading or its proceedtext while there's no Travel button
    setShown(proceeddesc,!forced);
}
/** Backpack hint for specials that work by clicking a deck card. Colours: style.css [data-hint]. */
const INVENTORY_HINTS = {
    destroycard: "Click a card to destroy it.",
    upgcard: "Click a card to upgrade it.",
    gamble: "Click a card to gamble.",
    energizer: "Click a card to add an energizer foil to it.",
    diamondfoil: "Click a card to apply a diamond foil.",
    duplicatecard: "Click a card to duplicate.",
    showcard: "Click a card to show it.",
};
function showInventoryHint() {
    if (Object.keys(curspecials).length == 0) return; // keep whatever the last action said
    let key = Object.keys(curspecials).find((s) => INVENTORY_HINTS[s]);
    invspecial.innerHTML = key ? (curspecials[key]?.prompt ?? INVENTORY_HINTS[key]) : ""; // a special's own `prompt` wins
    if (key) invspecial.dataset.hint = key;
    else delete invspecial.dataset.hint;
}
// -- ADVENTURE SCREEN (Phase 6: split into stats / tables / backpack actions) --
/** Redraws the backpack side of the adventure screen: stats, deck, relics, items. */
function updateAdventureScreen() {
    checkDead();
    runRelicHooks("onUpdate");
    renderAdventureStats();
    let rowlen = backpackRowLength();
    let deckKeys = Object.keys(p1.deck);
    renderTileTable(inventorydiv,"inventorytable",deckKeys,rowlen,(td,key,i) => {
        td.id = "inventorytablecard-"+i;
        td.className = "inventorytablecard";
        td.setAttribute("data-card",key);
        displayCard(td,p1.deck[key]);
        td.addEventListener("click",() => onBackpackCardClick(key));
    });
    renderTileTable(relicdiv,"relicstable",Object.keys(p1.relics),rowlen,(td,key) => {
        displayRelic(td,p1.relics[key]);
    });
    renderTileTable(itemdiv,"itemstable",Object.keys(p1.items),rowlen,(td,key) => {
        displayItem(td,p1.items[key]);
        if (items[key]?.coupon) { // coupons: click to use / ready
            td.classList.add("coupon-tile");
            td.classList.toggle("coupon-ready",p1.readyCoupon == key);
            td.addEventListener("click",() => useCoupon(key));
        }
    });
    playerpower = deckPower(p1.deck);
    powertxt.innerHTML = "POWER: "+playerpower;
}
function renderAdventureStats() {
    statsdiv.innerHTML = `
    <p>
        ${p1.health}/${p1.maxhealth} Health | ${p1.coins} Coda Coins
    </p>
    <p>
        ${p1.managain} Mana Gain | ${Math.floor(p1.maxdiscards)} Discards
    </p>
    ${p1.couponRerolls > 0 ? `<p>${p1.couponRerolls} free reroll${p1.couponRerolls == 1 ? "" : "s"} (Reroll Coupon)</p>` : ""}
    ${p1.readyCoupon && p1.items[p1.readyCoupon] ? `<p>Ready: ${items[p1.readyCoupon]?.formal}</p>` : ""}
    `;
    statsdiv.insertAdjacentHTML("beforeend",ultimateSummaryHTML());
}
/** 4 tiles per row, 3 on narrow screens. */
function backpackRowLength() {
    return (window.matchMedia(NARROW_SCREEN).matches || screen.width/screen.height < 1.5) ? 3 : 4;
}
/**
 * Builds a table of tiles (rowlen per row) inside `container`, replacing what was there.
 * fillCell(td, key, index) fills each tile. Returns the table.
 */
function renderTileTable(container,id,keys,rowlen,fillCell) {
    container.innerHTML = ""; // clear the stable container (it used to swap whole tables in and out: R-7)
    let table = document.createElement("table");
    table.id = id;
    table.className = "backpack-table";
    container.appendChild(table);
    let row;
    keys.forEach((key,i) => {
        if (i % rowlen == 0) {
            row = document.createElement("tr");
            table.appendChild(row);
        }
        let td = document.createElement("td");
        fillCell(td,key,i);
        row.appendChild(td);
    });
    return table;
}
/** A rough "power" number for the deck (shown as POWER on the adventure screen when enabled). */
function deckPower(deck) {
    let log2 = (v) => Math.max(Math.log(v*2),1);
    return Object.values(deck).reduce((total,c) => total + Math.round(
        Math.log(c.hp)*log2(ifNo(c.maxammo,1))*log2(ifNo(c.atk,1))*log2(ifNo(c.heal,1))/log2(ifNo(c.cool,1))/log2(ifNo(c.manause,1))
    ),0);
}
// -- BACKPACK ACTIONS -- clicking a deck card in the backpack: magnify, or the focused service (focusedSpecial)
function onBackpackCardClick(key) {
    if (magnify_on) {
        magnify(p1.deck[key]);
        return;
    }
    let action = backpackActions[focusedSpecial];
    if (action && p1.deck[key]) action(key,p1.deck[key]);
}
/** Bumps a location's use counter (speciallock / speciallock2 start as false, then count up). */
function countUse(lock) {
    return typeof lock == "boolean" ? 1 : lock + 1;
}
function scaleCardStats(card,mult,{hp = mult, atk = mult, heal = mult} = {}) {
    card.hp = Math.round(card.hp*hp);
    if (Object.hasOwn(card,"atk")) card.atk = Math.round(card.atk*atk);
    if (Object.hasOwn(card,"heal")) card.heal = Math.round(card.heal*heal);
}
// -- LOAN SHARK (Greg) --
var pendingLoanChoice = null;
function gregDebt() {
    return Math.max(0, -p1.coins);
}
/** The Loan Shark's tier for Greg's current debt (the highest one reached), or null below the first. */
function loanSharkTier(data = locations.loanshark?.special?.loanshark) {
    let debt = gregDebt();
    let reached = Object.values(data?.tiers ?? {}).filter((t) => debt >= t.minDebt);
    return reached.sort((a,b) => b.minDebt - a.minDebt)[0] ?? null;
}
function loanChoiceAllowed(c) {
    let cons = [].concat(c.con ?? []);
    if (cons.includes("haverelic") && Object.keys(p1.relics).length < 1) return false;
    if (cons.includes("havecommonrelic") && !Object.keys(p1.relics).some((k) => relics[k]?.rarity == 1)) return false;
    if (cons.includes("disposablecard") && Object.keys(p1.deck).length < 2) return false;
    return true;
}
/** Takes the payment, then cuts the debt by the tier's debtCut. cardKey: the card picked for losecard "choose". */
function payLoanShark(data,c,cardKey = null) {
    let tier = loanSharkTier(data);
    if (!tier) return;
    if (c.startingmana) p1.startingmana = Math.max(0, p1.startingmana + c.startingmana);
    if (c.managain) p1.managain = Math.max(1, p1.managain + c.managain);
    if (c.maxhealth) {
        p1.maxhealth = Math.max(1, p1.maxhealth + c.maxhealth);
        capPlayerHealth();
    }
    if (c.gainitem) addItem("p1",c.gainitem[0],c.gainitem[1]);
    for (let i = 0; i < (c.loserelics ?? 0); i++) {
        let owned = Object.keys(p1.relics).filter((k) => c.rarity == null || relics[k]?.rarity == c.rarity);
        if (owned.length) delete p1.relics[randItem(owned)];
    }
    if (c.losecard == "toplevel" && Object.keys(p1.deck).length > 1) {
        let top = Math.max(...Object.values(p1.deck).map((d) => d.level ?? 0));
        delete p1.deck[randItem(Object.keys(p1.deck).filter((k) => (p1.deck[k].level ?? 0) == top))];
    }
    if (cardKey) delete p1.deck[cardKey];
    document.querySelectorAll("#special-wrapper [data-fight]").forEach((el) => el.removeAttribute("data-fight")); // paid: no fight anymore
    let cut = Math.round(gregDebt()*tier.debtCut);
    p1.coins += cut;
    speciallock = true;
    invspecial.innerHTML = `The Loan Shark takes it. ${cut} CC of debt cleared.`;
    updateAdventureScreen();
}
const backpackActions = {
    loansharkcard(key) {
        if (Object.keys(p1.deck).length < 2 || pendingLoanChoice == null) return;
        let data = curlocation.special?.loanshark;
        payLoanShark(data,data.choices[pendingLoanChoice],key);
        pendingLoanChoice = null;
        focusedSpecial = null;
        setShown(travelbtn,true);
    },
    shopupgrade(key) { upgradeForCoins(key); },
    shopremove(key) { removeFromDeckForCoins(key); },
    destroycard(key,card) {
        if (Object.keys(p1.deck).length == 1) {
            invspecial.innerHTML = "ONLY ONE CARD LEFT";
            return;
        }
        if (Object.hasOwn(curlocation,"specialmax")) {
            if (speciallock == curlocation.specialmax) {
                invspecial.innerHTML = "MAX DESTROYS REACHED";
                return;
            }
            speciallock = countUse(speciallock);
        }
        if (curlocation.name == "behindtallmart") {
            p1.coins += 15;
        }
        if (curlocation.name == "roadtocoda4") {
            if (speciallock == true) return;
            speciallock = true;
            p1.coins += randNum(10,40);
            p1.health += randNum(1,2) == 1 ? 30 : -30;
            capPlayerHealth();
        }
        invspecial.innerHTML = "CARD DESTROYED!";
        if (card.name == "spearman") {
            unlockCounters.a1 += 1;
            if (unlockCounters.a1 == 3) addUnlock("a1"); // compared the whole counters object to 3 before, so it never unlocked
        }
        delete p1.deck[key];
        updateAdventureScreen();
    },
    upgcard(key,card) {
        let paid = () => { speciallock = countUse(speciallock); }; // max 3 at Uncle Rictor's / Jamodar's
        if (curlocation.name == "unclerictorappear" || curlocation.name == "jamodarcards2") {
            if (speciallock < 3) offerUpgrade(card,(node) => node.cost,payStrict,paid);
            else invspecial.innerHTML = "MAX CARD UPGRADES REACHED";
        }
        if (curlocation.name == "cosmeticshop") {
            if (speciallock2 >= 2) {
                setShown(embtnWrap,false);
                invspecial.innerHTML = "MAX CARD UPGRADES REACHED";
                return;
            }
            // two upgrades, or one if you also bought a card here
            if (speciallock == true && speciallock2 == 1) {
                invspecial.innerHTML = "MAX CARD UPGRADES REACHED";
                return;
            }
            speciallock2 = countUse(speciallock2);
            scaleCardStats(card,1.1);
            invspecial.innerHTML = "CARD UPGRADED!";
            updateAdventureScreen();
        }
    },
    sacrificecard(key,card) {
        if (curlocation.sacrificedcard != undefined) {
            // the pedestal then upgrades a card at a fifth of the price
            offerUpgrade(card,(node) => Math.round(node.cost/5),payStrict,() => {
                speciallock = countUse(speciallock);
                curlocation.sacrificedcard = undefined;
            });
            return;
        }
        if (Object.keys(p1.deck).length < 2) {
            invspecial.innerHTML = "Can't sacrifice last card!";
            return;
        }
        curlocation.sacrificedcard = card;
        delete p1.deck[key];
        invspecial.innerHTML = "CARD HAS BEEN SACRIFICED";
        updateAdventureScreen();
    },
    gamble(key,card) {
        if (p1.coins < 50) { invspecial.innerHTML = "INSUFFICIENT FUNDS"; return; }
        if (Object.keys(p1.deck).length == 1) { invspecial.innerHTML = "ONLY ONE CARD LEFT"; return; }
        p1.coins -= 50;
        if (randNum(1,5) < 3) scaleCardStats(card,1.5); // 2 in 5: ×1.5; otherwise the card is lost
        else delete p1.deck[key];
        updateAdventureScreen();
    },
    energizer(key,card) {
        if (p1.coins < 150 || speciallock2 >= 2) return;
        p1.coins -= 150;
        speciallock2 = countUse(speciallock2);
        card.cool = Math.max(1, card.cool - 2);
        card.coolleft = Math.max(0, card.coolleft - 2);
        invspecial.innerHTML = "CARD ENERGIZED!";
        updateAdventureScreen();
    },
    infernalfoil(key,card) {
        if (speciallock != false || card.cardmods.includes("infernalfoil")) return;
        if (p1.coins < 300) { invspecial.innerHTML = "Need 300 CC for Infernal Foil!"; return; }
        speciallock = true;
        p1.coins -= 300;
        card.cardmods.push("infernalfoil");
        invspecial.innerHTML = "Infernal Foil Applied!";
        updateAdventureScreen();
    },
    diamondfoil(key,card) {
        if (p1.coins < 200 || speciallock != false || card.cardmods.includes("diamondfoil")) return;
        speciallock = true;
        p1.coins -= 200;
        card.cardmods.push("diamondfoil");
        scaleCardStats(card,1,{hp: 5, atk: 2, heal: 1});
        invspecial.innerHTML = "Diamond Foil Applied!";
        updateAdventureScreen();
    },
    duplicatecard(key,card) {
        if (speciallock != false) return;
        speciallock = true;
        p1.coins += 50;
        let base = /\d/.test(key) ? key.substring(0,key.length-1) : key; // strip a trailing number
        let tries = 0;
        let newname;
        do {
            newname = base+tries; // a free key like spearman0, spearman1, ...
            tries++;
        } while (Object.hasOwn(p1.deck,newname) && tries < 50);
        p1.deck[newname] = structuredClone(card);
        invspecial.innerHTML = "Card Duplicated!";
        updateAdventureScreen();
    },
    laserharnesser(key,card) { // Marco Labs Experiment 1: one card per visit, outcome rolled from the location's data
        let data = curlocation.special?.laserharnesser;
        if (!data || speciallock != false) return;
        if (data.needs && !(card[data.needs] > 0)) {
            invspecial.innerHTML = "That card doesn't fit. It needs an attack stat.";
            return;
        }
        speciallock = true;
        focusedSpecial = null;
        // a cooldown cut can't help a card already at 1 (or 0): that roll is left out instead of wasted
        let possible = Object.entries(data.outcomes).filter(([k,o]) => !(o.coolChange < 0 && !(card.cool > 1)));
        let outcome = data.outcomes[lib.weight(Object.fromEntries(possible.map(([k,o]) => [k,o.weight])))];
        if (outcome.atkMult && Object.hasOwn(card,"atk")) card.atk = Math.round(card.atk*outcome.atkMult);
        if (outcome.hpMult) card.hp = Math.max(1, Math.round(card.hp*outcome.hpMult));
        if (outcome.coolChange) changeCardCool(card,outcome.coolChange);
        invspecial.innerHTML = `${outcome.h2}! ${card.formal}: ${outcome.p}`;
        updateAdventureScreen();
    },
    showcard(key,card) { showCardToSomeone(key,card ?? p1.deck[key]); }, // Phase 7.11
    pickcard(key) { finishCardPick(key); }, // a choice's pickcard
    givecard(key) { // e.g. Filo River's toll when you can't pay
        if (speciallock != false) return;
        if (Object.keys(p1.deck).length < 2) {
            invspecial.innerHTML = "Can't give away last card!";
            return;
        }
        speciallock = true; // (it used to lock before the last-card check, using up the visit for nothing)
        delete p1.deck[key];
        focusedSpecial = null;
        invspecial.innerHTML = "CARD HAS BEEN GIVEN AWAY!";
        setTravelButtons(); // a forced-action stop can be left now
        updateAdventureScreen();
    },
};

turnbtn.addEventListener('click',function(){
    if (turn == 1 && blockturnover == false) {
        oppTurn();
    }

});
togglecardmode.addEventListener('click',function() {
    if (cardmode == 1) {
        cardmode = 2;
        togglecardmode.innerHTML = "Toggle Card Mode (Current: Select)";
    } else {
        cardmode = 1;
        
        togglecardmode.innerHTML = "Toggle Card Mode (Current: Use)";
    }
})
drawbtn.addEventListener('click',function(){
    if (p1.mana >= drawCost("p1") && turn == 1 && reloading == false && drawableKeys(p1).length > 0) {
        payDraw("p1");
        if (currentmode == "Custom" && customtype == "industrial") {
            dealCard("p1","factory");
        } else {
            drawNextCard("p1");
        }
        
        update();
    }
    
});
// Swap button (Phase 4.3), added here so index.html doesn't need to change
var swapbtn = document.createElement("button");
swapbtn.type = "button";
swapbtn.id = "swap";
swapbtn.innerHTML = `Swap (${SWAP_COST} mana)`;
swapbtn.title = "Select two of your cards (select mode), then swap their places. Moved cards can't act this turn.";
discardbtn.insertAdjacentElement("afterend",swapbtn);
discardbtn.insertAdjacentHTML("afterend","&emsp;");
swapbtn.addEventListener('click',function() {
    if (turn != 1) return;
    let mine = selectedCards.filter((id) => id.startsWith("c"));
    if (mine.length != 2) {
        showEventText("Select exactly 2 of your cards to swap (use select mode).","danger");
        return;
    }
    let a = cardAt("p1",Number(mine[0].replace("c",""))-1);
    let b = cardAt("p1",Number(mine[1].replace("c",""))-1);
    if (swapCards("p1",a,b)) {
        selectedUids = selectedUids.filter((uid) => uid != a.uid && uid != b.uid);
        update();
    }
});
discardbtn.addEventListener('click',function(){
    if (turn == 1 && Object.keys(p1.inventory).length > 0 && p1.discards > 0) {
        discard("p1");
    }
});
unselectbtn.addEventListener('click',function() { // "Clear Select" (it used the old single-card `focused`, so it did nothing)
    selectedUids = [];
    update();
});

// -- MENU BUTTON (Phase 6: an explicit action instead of reading its label) --
var menuAction = "newrun";
const MENU_LABELS = {newrun: "PLAY", continue: "CONTINUE", restart: "RESTART"};
function setMenuAction(action) {
    menuAction = action;
    playbtn.innerHTML = MENU_LABELS[action];
    setShown(playbtn,true);
}
/** A fresh run: new player, new map, then mode and character select (first PLAY and RESTART both come here). */
function startNewRun() {
    Game.p1 = newPlayer();
    Run = newRun();
    resetStoryText();
    rerolled = false;
    rerolls = 0;
    freeRerolls = 0;
    selectedUids = [];
    gametitle.innerHTML = "QUEST FOR BEAN";
    setShown(byId("changelog-btn"),true);
    openBtn.forEach((btn) => setShown(btn,true));
    byId("continue-run")?.classList.add("hide");
    createLocations();
    sob = 2;
    setMenuAction("continue");
    fullSD(menuscreen,modescreen,"none","flex");
}
playbtn.addEventListener("click",function() {
    if (unlocksLoaded == false) loadUnlocks();
    if (menuAction == "newrun") {
        if (storedSave() && !confirm("Start a new run? Your saved run will be replaced when you reach the first location.")) return;
        return startNewRun();
    }
    if (debouncetimer <= 30) return;
    if (menuAction == "restart") return startNewRun();
    fullSD(menuscreen,adventurescreen,"none","block");
    window.setTimeout(enterAdventureScreen,200);
});
Array.from(document.getElementsByClassName("modes")).forEach(function(element) {
    element.addEventListener('click', function() {
        if (debouncetimer < 30) {
            return false;
        }
        let id = element.getAttribute("id");
        let cleaned = id.replace("mode","");
        cleaned = cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
        currentmode = cleaned;
        openCharacterSelect(); // was fullSD(modescreen,startmodsscreen,"none","flex"): the old #startingmods screen, kept for now
    });
});
Array.from(document.getElementsByClassName("startmods")).forEach(function(element) {
    window.setTimeout(annotateText,1000,element.getElementsByTagName('p')[0]);
    element.addEventListener('click', function() {
        if (debouncetimer < 30) {
            return false;
        }
        if (element.classList.contains("locked")) return false; // Phase 4.12c: locked character
        chooseCharacter(element.getAttribute("data-character"),startmodsscreen);
    });
});
/** Starts the run as this character, leaving the character screen `from` (old #startingmods or new #character-select). */
function chooseCharacter(key,from) {
    if (debouncetimer < 30) return false; // ignore the click that opened the screen
    if (isLocked("characters",key)) return false;
    startmod = key;
    setStartMod(startmod);
    curlocation = visitLocation(locationsarr[curlocationindex]); // again: the first stop was visited before the character was known (Phase 7.3 variants)
    fullSD(from,adventurescreen,"none","block");
    window.setTimeout(enterAdventureScreen,200);
    document.body.style.overflowY = "scroll";
    document.body.style.height = null;
    document.body.style.width = null;
}
Array.from(document.getElementsByClassName("reroll")).forEach(function(element) {
    element.addEventListener('click', function() {
        if (curspecials && (Object.hasOwn(curspecials,"buycard") || Object.hasOwn(curspecials,"buyrelic"))) {
            rerollShop(); // Phase 5: shops have their own single reroll
            return;
        }
        if (freeRerolls > 0 || (rerolls > 0 && (p1.couponRerolls > 0 || p1.coins >= 15 || startmod == "greg"))) {
            if (freeRerolls > 0) freeRerolls -= 1; // Quincy's Orb
            else {
                if (!spendCouponReroll()) p1.coins -= 15; // a Reroll Coupon makes it free
                rerolls -= 1;
            }
            rerolled = true;
            unlockCounters.total_rerolls += 1;
            if (unlockCounters.total_rerolls >= INSATIABLE_REROLLS) {
                addUnlock("a2");
            }
            
            if (rerolls <= 0 && freeRerolls <= 0) {
                setShown(byId("reroll"),false);
            }
            enterAdventureScreen();
        }
    });
});
/** What a choice does to the player: health, max health, coins, stats, items, cards, relics, flags (custom choices and scene replies). */
function applyChoiceEffects(data) {
    if (Object.hasOwn(data,"maxheal")) p1.maxhealth += data.maxheal; // max health first, so a heal in the same choice can use it
    if (Object.hasOwn(data,"heal")) {
        p1.health += data.heal;
        if (data.heal < 0) checkDead(); // a choice that costs health can end the run (Storage Racks)
    }
    if (data.healfull) p1.health = Math.max(p1.health,p1.maxhealth); // to full, without counting as overheal (Life Capsule)
    if (Object.hasOwn(data,"heal") || Object.hasOwn(data,"maxheal")) capPlayerHealth(); // never above max (it used to skip this with maxheal: Rictor's Garden went to 1049/315)
    if (Object.hasOwn(data,"coins")) {
        p1.coins += Array.isArray(data.coins) ? randNum(data.coins[0],data.coins[1]) : data.coins; // [min, max]: a random amount
    }
    if (Object.hasOwn(data,"managain")) {
        p1.managain += data.managain;
    }
    if (Object.hasOwn(data,"startingmana")) {
        p1.startingmana += data.startingmana;
    }
    if (Object.hasOwn(data,"maxdiscards")) {
        p1.maxdiscards += data.maxdiscards;
    }
    if (Object.hasOwn(data,"gainitem")) {
        addItem("p1",data.gainitem[0],data.gainitem[1]);
    }
    if (Object.hasOwn(data,"gaincard")) {
        addToDeck("p1",data.gaincard);
    }
    if (Object.hasOwn(data,"gainrelic")) {
        addRelic("p1",data.gainrelic);
        // relicattr: the new relic's attr (a number, or a scene var's name: the Prize Catch's freshness after the haggle)
        if (data.relicattr != null && p1.relics[data.gainrelic]) {
            p1.relics[data.gainrelic].attr = typeof data.relicattr == "string" ? Number(curlocation?.sceneVars?.[data.relicattr] ?? 0) : data.relicattr;
        }
    }
    if (data.vars && curlocation?.sceneVars) { // scene numbers: each value is added, then kept within scene.varsMin / varsMax
        let lo = curlocation.scene?.varsMin ?? {}, hi = curlocation.scene?.varsMax ?? {};
        for (let [k,v] of Object.entries(data.vars)) {
            let n = Number(curlocation.sceneVars[k] ?? 0) + v;
            if (lo[k] != null) n = Math.max(lo[k],n);
            if (hi[k] != null) n = Math.min(hi[k],n);
            curlocation.sceneVars[k] = n;
        }
    }
    if (Object.hasOwn(data,"setflag")) setFlag(data.setflag); // run memory: later stops can check it (meetsCondition)
    if (Object.hasOwn(data,"clearflag")) clearFlag(data.clearflag);
    if (Object.hasOwn(data,"loseitem")) {
        removeItem("p1",data.loseitem[0],data.loseitem[1]);
    }
    if (data.journal) addJournal(data.journal);
    if (typeof data.framing == "string") Run.fightFraming = {at: curStopKey(), name: data.framing}; // Phase 7.14: changes this stop's fight
    else if (data.framing?.at) (Run.laterFramings ??= []).push({at: "loc:"+data.framing.at, name: data.framing.name}); // or a fight further on
    applyRandomRewards(data);
    if (data.losecard) { // a card of that name leaves the deck (Ghost Warrior: bury the shield)
        let key = Object.keys(p1.deck).find((k) => p1.deck[k].name == data.losecard);
        if (key && Object.keys(p1.deck).length > 1) delete p1.deck[key];
    }
    if (data.skipnext) skipNextStop();
    if (data.gotoloc) setLoc("setloc",[curlocationindex,data.gotoloc]); // the next stop becomes this one (a fight, a hidden place)
    if (data.pickcard) startCardPick(data.pickcard);
}
/** randomcard: "table" (or true), randomrelic: "table" (or true), randomitem: n (from itemDropPool). Says what you got. */
function applyRandomRewards(data) {
    let got = [];
    if (data.randomcard) {
        let name = lootPick(data.randomcard === true ? "standard" : data.randomcard);
        if (name && addToDeck("p1",name) !== false) got.push(cards[name]?.formal ?? name);
    }
    if (data.randomrelic) {
        let name = relicPick(data.randomrelic === true ? "standard" : data.randomrelic);
        if (name) { addRelic("p1",name); got.push(relics[name]?.formal ?? name); }
    }
    for (let i = 0; i < Number(data.randomitem ?? 0); i++) {
        let pool = Object.fromEntries(Object.entries(itemDropPool).filter(([name]) => items[name]).map(([name,d]) => [name,d.weight]));
        let name = lib.weight(pool);
        if (name) { addItem("p1",name,1); got.push(items[name]?.formal ?? name); }
    }
    got.forEach((name) => { byId("aftertext").innerHTML += `<p>You got ${name}!</p>`; });
}
/** skipnext: the next stop is passed over (a fight's victory stop goes with it). */
function skipNextStop() {
    let i = nextStopIndex(curlocationindex);
    if (i >= locationsarr.length) return;
    let then = locationData(locationsarr[i])?.then;
    locationsarr.splice(i,1);
    if (then && locationsarr[i] == then) locationsarr.splice(i,1);
}
// -- PICK A CARD: a choice's `pickcard` asks you to click a backpack card --
/**
 * pickcard: {action: "remove" | "upgrade" | "transform", prompt, result, chance, fail: "transform", failResult}
 *   upgrade = the card's next upgrade (or +15% stats with none left), transform = a random other card. "{card}" = its name.
 * Travel waits until a card is picked.
 */
var pendingPick = null;
function startCardPick(pick) {
    pendingPick = pick;
    focusedSpecial = "pickcard";
    invspecial.innerHTML = pick.prompt ?? "Click a card in your backpack.";
    setTravelButtons();
}
/** Does `action` to the deck card at `key`; returns the name of the card you end up with. */
function applyCardAction(key,action) {
    let card = p1.deck[key];
    let name = card.formal ?? card.name;
    if (action == "remove") { delete p1.deck[key]; return name; }
    if (action == "upgrade") {
        let before = card.level ?? 0;
        if (card.upgrades) levelUpDefault(card,1);
        if ((card.level ?? 0) == before) scaleCardStats(card,1.15); // no upgrade left: a plain stat boost
        return name;
    }
    if (action == "coat") { // Feebolum Coating: more attack, but the card starts every battle Brittle (onCardEntersBoard)
        card.feebolum = true;
        scaleCardStats(card,1,{atk: balanceRules.feebolumCoat.atkMult});
        return name;
    }
    if (action == "transform") {
        let into = lootPick("standard",[card.name]);
        delete p1.deck[key];
        addToDeck("p1",into);
        return cards[into]?.formal ?? into;
    }
    return name;
}
function finishCardPick(key) {
    let pick = pendingPick;
    if (!pick || !p1.deck[key]) return;
    if (["remove","transform"].includes(pick.action) && Object.keys(p1.deck).length < 2) { invspecial.innerHTML = "Can't do that to your last card!"; return; }
    if (pick.action == "coat" && p1.deck[key].feebolum) { invspecial.innerHTML = "That card is already coated."; return; }
    let before = p1.deck[key].formal ?? p1.deck[key].name;
    let ok = pick.chance == null || Math.random() < pick.chance;
    let action = ok ? pick.action : pick.fail;
    let after = action ? applyCardAction(key,action) : before;
    pendingPick = null;
    focusedSpecial = null;
    invspecial.innerHTML = "";
    setTravelButtons(); // first: it redraws the story raw; showChoiceResult then adds the result and turns the markup into HTML
    showChoiceResult(String((ok ? pick.result : pick.failResult) ?? "").replaceAll("{card}",before).replaceAll("{newcard}",after));
    updateAdventureScreen();
}
function handleSpecialCard(element) {
    if (element.getAttribute("data-special") == "scene") return chooseSceneReply(Number(element.getAttribute("data-choice")));
    if (element.hasAttribute("data-fight")) {
        if (element.hasAttribute("data-cost")) {
            p1.coins -= Number(element.getAttribute("data-cost"));
        }
        startBattle(element.getAttribute("data-fight"));
        fullSD(adventurescreen,gamescreen,"none","block");
        currenttext = "";
        textfinished = false;
        currenttextnum = 0;
        rerolled = false;
        element.removeAttribute("data-fight");
    }
    let con1 = false;
    let con2 = false;
    if (Object.hasOwn(curlocation,"actiontext") && speciallock == false) {
        con1 = true;
    }
    if (Object.hasOwn(curlocation,"forceaction") && speciallock == false) {
        con2 = true;
    }
    let special = element.getAttribute("data-special");
    let choice = Number(element.getAttribute('data-choice'));
    if (isNaN(choice)) {
        choice = element.getAttribute('data-choice');
    }
    let data = tryAccess(curlocation.special,special,{});
    if (Object.hasOwn(data,"choicecap") && Object.hasOwn(data,"choicesmade")) {
        if (data.choicesmade >= data.choicecap) {
            return;
        } else {
            data.choicesmade += 1;
        }
    }
    if (special == "custom") {
        // using data.id, you can add special stuff for custom events
        data = tryAccess(curlocation.special.custom.choices,choice,{});
        if (data.once) {
            if (curlocation.usedChoices?.includes(String(choice))) return;
            (curlocation.usedChoices ??= []).push(String(choice));
            element.classList.add("used");
        }
    }
    if (special == "setstage") {
        data = tryAccess(curlocation.special.setstage.choices,choice,{});
    }
    if (special == "setloc") {
        data = tryAccess(curlocation.special.setloc.choices,choice,{});
    }
    if (special == "addloc") {
        data = tryAccess(curlocation.special.addloc.choices,choice,{});
    }
    if (data.id == "randomrelicloss") {
        delete p1.relics[randItem(Object.keys(p1.relics))];
    }
    if (data.id == "losecard") {
        delete p1.deck[Object.keys(p1.deck)[0]];
    }
    if (Object.hasOwn(data,"cost")) {
        if ((Object.hasOwn(data,"pay") || startmod == "greg") || p1.coins >= data.cost) {
            p1.coins -= data.cost;
        } else {
            return;
        }
    }
    let picked = data;
    if (special == "custom") data = rollChoice(data); // Phase 7.10: a `chance` choice can fail (its `fail` happens instead)
    if (special == "custom") {
        picked.uses = (picked.uses ?? 0) + 1; // chanceStep counts tries
        if (picked.untilSuccess && !data.failed) (curlocation.usedChoices ??= []).push(String(choice)); // tried until it worked, then gone
    }
    applyChoiceEffects(data);
    if (special == "custom") showChoiceResult(data.result); // Phase 7: what happened, as story text
    if (special == "custom") refreshCustomChoices(); // flags, odds and once-only options may have changed
    if (special == "focus-special") {
        focusedSpecial = choice;
        if (choice == "shopupgrade") invspecial.innerHTML = "Click a card in your backpack to upgrade it.";
        if (choice == "shopremove") invspecial.innerHTML = `Click a card in your backpack to remove it (${removalCost()} coins).`;
        refreshShopServices();
    }
    if (special == "setstage") {
        setLoc("addstage",[curlocationindex,data.setstage]);
        travel();
    }
    if (special == "setloc") {
        setLoc("setloc",[curlocationindex,data.setloc]);
        travel();
    }
    if (special == "addloc") {
        setLoc("addloc",[curlocationindex,data.addloc]);
        travel();
    }
    if (special == 'gaincard' && element.hasAttribute("data-card")) {
        if (curlocation.name == "cosmeticshop" && speciallock2 == 2) {
            return false;
        }
        let num = Object.keys(curspecials).includes("gaincard");
        let card = element.getAttribute("data-card");
        if (ownsUnique(card)) return false; // Phase 4.14c
        addToDeck("p1",card);
        updateAdventureScreen();
        if (num == 1) {
            speciallock = true;
        } else {
            speciallock2 = true;
        }
        
        element.classList.add("chosen");
    }
    if (special == "buycard" && element.hasAttribute("data-card") && element.hasAttribute("data-cost")) {
        buyShopCard(element);
    }
    if (special == "buyrelic" && element.hasAttribute("data-relic") && element.hasAttribute("data-cost")) {
        buyShopRelic(element);
    }
    if (SPECIAL_EVENTS[special]?.choose(choice,data,element) === false) con2 = false; // one-off events (Phase 6 registry); false = not finished
    element.classList.add("chosen");
    
    if (Object.hasOwn(data,"choices") && Object.hasOwn(data.choices[choice] ?? {},"actiontext")) { // ?? {}: Loan Shark's Refuse isn't in choices
        byId("aftertext").innerHTML += data.choices[choice].actiontext;
        annotateText(byId("aftertext"));
    }
    if (Object.hasOwn(data,"actiontext")) {
        byId("aftertext").innerHTML += data.actiontext;
        annotateText(byId("aftertext"));
    }
    if (con1) {
        byId("aftertext").innerHTML += curlocation.actiontext;
        annotateText(byId("aftertext"));
    }
    if (con2 && !pendingPick) {
        setShown(travelbtn,true);
    }
    updateAdventureScreen();
}
/**
 * Redraws a stop's choices in place (custom, setstage, setloc) after a pick: odds, `when` and `once` can have changed
 * (a custom choice can hide a setstage one: Construct's Hole). Picked ones stay marked.
 */
function refreshCustomChoices() {
    for (let kind of ["custom","setstage","setloc"]) {
        let old = document.querySelector(`#special-wrapper .special[data-special="${kind}"]`);
        if (!old || !curspecials[kind]) continue;
        let chosen = [...old.querySelectorAll(".specialcard.chosen")].map((el) => el.getAttribute("data-choice"));
        curspecials[kind] = curlocation.special[kind];
        handleSpecial(kind);
        let fresh = [...document.querySelectorAll(`#special-wrapper .special[data-special="${kind}"]`)].pop();
        if (!fresh || fresh == old) continue;
        old.replaceWith(fresh);
        fresh.querySelectorAll(".specialcard").forEach((el) => { if (chosen.includes(el.getAttribute("data-choice"))) el.classList.add("chosen"); });
        annotateText(fresh);
    }
}
/** Click on a shop / choose-card slot (Phase 5: slots are built per event by buildShopSlots). */
function onShopSlotClick(element) {
        if (curspecials && Object.hasOwn(curspecials,"cardpacks")) {
            if (element.hasAttribute("data-pack")) buyCardPack(element);
            else if (element.hasAttribute("data-card")) pickPackCard(element);
            return;
        }
        if (curspecials && Object.hasOwn(curspecials,"chooserelic") && element.hasAttribute("data-relic")) {
            takeChoiceRelic(element);
            return;
        }

        if (Object.keys(curspecials).includes("choosecard") && element.hasAttribute("data-card")) {
            if (curlocation.name == "cosmeticshop" && speciallock2 == 2) {
                return false;
            }
            let num = Object.keys(curspecials).includes("choosecard");
            if (speciallock === true) return; // one pick per visit (every slot used to give a card: Cosmetic Shop, DO NOT OPEN)
            let offer = shopOffers[element.id];
            if (offer) addToDeck("p1",structuredClone(offer),["setcard"]); // exactly the version shown
            else addToDeck("p1",element.getAttribute("data-card"));
            updateAdventureScreen();
            if (num == 1) {
                speciallock = true;
            } else {
                speciallock2 = true;
            }
            // do this to impact the card wrapper
            byId(element.id+"-cardwrapper").classList.add("chosen");
        }
        if (Object.keys(curspecials).includes("buycard") == true && element.hasAttribute("data-card") && element.hasAttribute("data-cost")) {
            buyShopCard(element);
        }
        if (Object.keys(curspecials).includes("buyrelic") == true && element.hasAttribute("data-relic") && element.hasAttribute("data-cost")) {
            buyShopRelic(element);
        }
}
Array.from(document.getElementsByClassName("asp-main")).forEach(function(element) {
    element.addEventListener("click",() => onShopSlotClick(element));
});
// -- TRAVEL BUTTONS (Phase 6: an explicit action instead of reading the button's label) --
/** What the main / alternate travel buttons do right now, and their labels. */
var travelAction = "travel";
var altTravelAction = "skip";
const TRAVEL_LABELS = {travel: "Travel", fight: "Begin Fight", next: "Next"};
const ALT_TRAVEL_LABELS = {skip: "Skip", skipdialogue: "Skip Dialogue"};
function setTravelAction(action) {
    travelAction = action;
    travelbtn.innerHTML = TRAVEL_LABELS[action];
}
function setAltTravelAction(action) {
    altTravelAction = action;
    alttravelbtn.innerHTML = ALT_TRAVEL_LABELS[action];
}
/** Story text starts over at the next location / battle. */
function resetStoryText() {
    choiceResults = {at: -1, pages: []};
    currenttext = "";
    textfinished = false;
    currenttextnum = 0;
}
function clearSpecialBorders() {
    document.querySelectorAll(".specialcard, .asp-main").forEach((el) => el.classList.remove("chosen"));
}
/**
 * Main travel button: travel to the next location, begin this location's fight, or show the next story page.
 * @param {string} action defaults to the button's current action
 */
function travel(action = travelAction) {
    if (pendingPick) return; // a card has to be picked first
    skipped = false;
    speciallock = false;
    speciallock2 = false;
    clearSpecialBorders();
    invspecial.innerHTML = "";
    playAudio("sounds/pop.mp3");
    if (curlocation.special?.custom?.choicesmade) curlocation.special.custom.choicesmade = 0;
    if (action == "travel") travelToNextLocation();
    if (action == "fight") beginLocationFight();
    if (action == "next" && !finishTypewriter()) showNextStoryPage(); // a click mid-typing just finishes the page
}
function travelToNextLocation() {
    logStoryOfStop();
    if (curlocation.name == "danceclubsign") skipped = true;
    if (curlocation.name == "trafficlordvictory") return reachCoda();
    nextLoc();
    adventurescreen.style.opacity = 0;
    ultrawrapimg.src = "img/background/"+curlocation.locimg;
    window.setTimeout(enterAdventureScreen,200);
    resetStoryText();
    rerolled = false;
    // reset offers
    cardoffer.setAttribute("data-taken","no");
    relicoffer.setAttribute("data-taken","no");
    setShown(offerwrapper,false);
    offeredCard = {};
    offeredRelic = "";
    cardoffer.classList.add("hide");
    relicoffer.classList.add("hide");
}
/** End of part 1: pay the Traffic Lord's 600 CC toll and return to the menu to continue. */
function reachCoda() {
    p1.coins -= 300;
    fullSD(adventurescreen,menuscreen,"none","block");
    sob = 2;
    gametitle.innerHTML = "Coda At Last!";
    setMenuAction("continue");
    setShown(byId("changelog-btn"),false);
    nextLoc();
    resetStoryText();
    rerolled = false;
    saveRun();
}
function beginLocationFight() {
    logStoryOfStop();
    startBattle(curlocation.proceedspecial.split("|")[1]);
    fullSD(adventurescreen,gamescreen,"none","block");
    resetStoryText();
    rerolled = false;
}
/** Adds the next "||" page of the story; the last page finishes the text. */
function showNextStoryPage() {
    if (!curlocation.loretext.includes("||") || textfinished) return;
    let pages = curlocation.loretext.split("||");
    storyRevealFrom = currenttext.length; // Phase 7.6: this page types itself out
    currenttext += (currenttextnum > 0 ? "<br>" : "") + pages[currenttextnum];
    if (currenttextnum >= pages.length-1) {
        textfinished = true;
        currenttextnum = 0;
    } else {
        currenttextnum += 1;
    }
    enterAdventureScreen();
}
travelbtn.addEventListener("click",() => travel());
/** Alternate button: skip this location (where allowed), or skip the rest of the story pages. */
function altTravel(action = altTravelAction) {
    clearSpecialBorders();
    playAudio("sounds/pop.mp3");
    if (action == "skip") {
        skipped = true;
        nextLoc();
        adventurescreen.style.opacity = 0;
        resetStoryText();
        rerolls = 0;
        freeRerolls = 0;
        window.setTimeout(enterAdventureScreen,200);
    } else {
        currenttext = curlocation.loretext.replaceAll("||","<br>");
        textfinished = true;
        currenttextnum = 0;
        enterAdventureScreen();
    }
}
alttravelbtn.addEventListener("click",() => altTravel());
cardoffer.addEventListener("click",function() {
    if (cardoffer.getAttribute("data-taken") == "no") {
        cardoffer.setAttribute("data-taken","yes");
        addToDeck("p1",offeredCard,["setcard"]);
        updateAdventureScreen();
    }
});
relicoffer.addEventListener("click",function() {
    if (relicoffer.getAttribute("data-taken") == "no") {
        relicoffer.setAttribute("data-taken","yes");
        addRelic("p1",offeredRelic);
        updateAdventureScreen();
    }
});
byId("togglevolume").addEventListener("click",function() {
    if (curvolume == 0.4) {
        curvolume = 0;
    } else {
        curvolume = 0.4;
    }
    byId("togglevolume").classList.toggle("muted",curvolume == 0);
});
/* CHANGELOG ANNOTATIONS */
var changelogtab = byId("changelogtab");
var tutorialtab = byId("tutorialtab");
var importanttab = byId("importanttab");
var annot_in = [".text-yell{",".text-blue{",".text-purp{",".text-green{",".text-red{",".text-highlight~~{",".text-linedeco~~{",".text-custom~~{",".text-woah{",".text-skewdash{",".italic{",".bold{",".text-maxi{",".plus{",".minus{",".text-number{",".text-quote{",".text-large{",".text-mini{",".text-small{",".text-white-hi{",".text-yell-hi{",".text-purp-hi{",".text-black-hi{",".text-code{",".text-feebolum{"
];
var annot_out = ["<span class='text-yell'>|||</span>","<span class='text-blue'>|||</span>","<span class='text-purp'>|||</span>","<span class='text-green'>|||</span>","<span class='text-red'>|||</span>","<mark style='background-color:zespecial;'>|||</mark>","<span style='text-decoration:zespecial;'>|||</span>","<span style='zespecial'>|||</span>","<span class='text-woah'>|||</span>","<div class='text-skewdash'><span>|||</span></div>","<span style='font-style:italic;'>|||</span>","<span style='font-weight:bolder;'>|||</span>","<span class='text-maxi'>|||</span>","<span class='text-positive'>|||</span>","<span class='text-negative'>|||</span>","<span class='text-number'>|||</span>","<span class='text-quote'>|||</span>","<span class='text-large'>|||</span>","<span class='text-mini'>|||</span>","<span class='text-small'>|||</span>","<mark class='text-white-hi'>|||</mark>","<mark class='text-yell-hi'>|||</mark>","<mark class='text-purp-hi'>|||</mark>","<mark class='text-black-hi'>|||</mark>","<span class='text-code'>|||</span>","<span class='text-feebolum'>|||</span>"];
function annotateText(element) {
    let zehtml = element.innerHTML;
    let tri = 0;
    do {
        if (zehtml.includes("${")) {
            let zefunc = zehtml.splitTwo("${","}");
            zehtml = zehtml.replace("${"+zefunc+"}","["+zefunc+"]");
            element.innerHTML = zehtml;
        }
        tri++;
    } while (tri < 20 && zehtml.includes("${"));
    for (let i =0; i < annot_in.length; i++) {
        let annot = annot_in[i];
        // textContent, not innerText: innerText leaves out text in visibility:hidden elements (card tooltips until hovered)
        if (element.textContent.includes(annot.replace("~~{","")) == false) {
            continue;
        }
        // no fixed cap (it was 20 per marker, so long text like the changelog showed the rest raw): keep going while
        // each pass converts one; stop if a pass makes no progress (a marker without its closing brace)
        // works on a string and writes the element once per marker (writing it after every conversion took ~1.7 s for the info window)
        let marker = annot.replace("~~{","");
        let html = element.innerHTML;
        let left = html.split(marker).length - 1;
        let progressed;
        do {
            let zetext = html;
            let annot1 = annot_out[i].split("|||")[0];
            let annot2 = annot_out[i].split("|||")[1];
            let zespecial;
            if (zetext.includes("~~") && annot.includes("~~")) {
                let substr = zetext.substring(zetext.indexOf("~~")+2,zetext.indexOf("{",zetext.indexOf("~~")));
                // 
                zespecial = substr.replace("{","");
            }
            if (annot2.includes("zespecial") && zespecial != null) {
                annot2 = annot2.replace("zespecial",zespecial);
            }
            let index1 = zetext.indexOf(annot);
            if (zespecial) {
                index1 = zetext.indexOf("~~"+zespecial+"{");
            }
            
            let textslice1 = zetext.substring(0,index1)
            let textslice2 = zetext.substring(index1,index1+zetext.substring(index1).indexOf("}"));

            let textslice3 = zetext.substring(index1+zetext.substring(index1).indexOf("}"));
            
            zetext = textslice1+textslice2.replace(annot,annot1)+textslice3.replace("}",annot2);
            if (zespecial) {
                zetext = textslice1.replace(annot.replace("~~{",""),"")+textslice2.replace(zespecial,annot1.replace("zespecial",zespecial)).replace("~~","").replace("{","")+textslice3.replace("}",annot2);
            }
            html = zetext;
            let nowLeft = html.split(marker).length - 1;
            progressed = nowLeft < left;
            left = nowLeft;
        } while (left > 0 && progressed);
        element.innerHTML = html;
    }
}
/** Turns the .bold{...} style markup in the info windows (changelog, data tabs, saves) into formatting. */
function annotateModals() {
    Array.from(document.getElementsByClassName("modal-content")).forEach((element) => annotateText(element));
}
/* other stuff */
var backpackactive = true;
byId("backpack-toggle").addEventListener("click",function(e) {
    backpackToggle();
});
function backpackToggle() {
    backpackactive = !backpackactive;
    adventurescreen.classList.toggle("backpack-closed",!backpackactive); // widths: style.css
}
byId("card-test-display-submit").addEventListener("click",function() {
    if (cards[byId("card-test-display-input").value.split(";")[0]] != undefined) {
        let input = byId("card-test-display-input").value;
        input = input.split(";");
        let zecard = structuredClone(cards[input[0]]);
        if (input.length > 1) {
            for (let i =0; i < input.length-1; i++) {
                let part = input[i+1].split("=");
                let part2 = part[1];
                let part1 = part[0];
                zecard[part1] = morphType(part2);
            }
        }
        
        displayCard(byId("card-test-display"),zecard);
    }
});
// hidden functions
function cheat(bool) {
    if (bool == 0) {
        byId("cheat-menu").classList.add("hide");
    } else {
        byId("cheat-menu").classList.remove("hide");
    }
}
Array.from(document.getElementsByClassName("cheat-btn")).forEach(function(element) {
    element.addEventListener("click",function() {
        let zecheat = Number(element.getAttribute("data-cheat"));
        let val = byId("cheat-input").value;
        if (zecheat == 1) {
            p2.health = 0;
            update();
        }
        if (zecheat == 2) {
            addToDeck("p1",val);
        }
        if (zecheat == 3) {
            p1.coins += Number(val);
        }
        if (zecheat == 4) {
            p1.deck[val] = levelUpDefault(p1.deck[val],1);
        }
        if (zecheat == 5) {
            addRelic("p1",val);
        }
        if (zecheat == 6) {
            if (locationsarr.includes(val)) {
                curlocationindex = locationsarr.indexOf(val)-1;
                travel("travel");
                enterAdventureScreen();
            } else {
                locationsarr.splice(curlocationindex,0,val);
                curlocationindex--;
                travel("travel");
                enterAdventureScreen();
            }
        }
        if (zecheat == 7) {
            addItem("p1",val.split(",")[0],Number(val.split(",")[1]));
        }
        updateAdventureScreen();
    });
});

function dragElement(elmnt) {
  var pos1 = 0, pos2 = 0, pos3 = 0, pos4 = 0;
  if (document.getElementById(elmnt.id + "-header")) {
    // if present, the header is where you move the DIV from:
    document.getElementById(elmnt.id + "-header").onmousedown = dragMouseDown;
  } else {
    // otherwise, move the DIV from anywhere inside the DIV:
    elmnt.onmousedown = dragMouseDown;
  }

  function dragMouseDown(e) {
    e = e || window.event;
    e.preventDefault();
    // get the mouse cursor position at startup:
    pos3 = e.clientX;
    pos4 = e.clientY;
    document.onmouseup = closeDragElement;
    // call a function whenever the cursor moves:
    document.onmousemove = elementDrag;
  }

  function elementDrag(e) {
    e = e || window.event;
    e.preventDefault();
    // calculate the new cursor position:
    pos1 = pos3 - e.clientX;
    pos2 = pos4 - e.clientY;
    pos3 = e.clientX;
    pos4 = e.clientY;
    // set the element's new position:
    elmnt.style.top = (elmnt.offsetTop - pos2) + "px";
    elmnt.style.left = (elmnt.offsetLeft - pos1) + "px";
  }

  function closeDragElement() {
    // stop moving when mouse button is released:
    document.onmouseup = null;
    document.onmousemove = null;
  }
}
var lastkey;
var keylist = [];
document.addEventListener('keydown', function(event) {
    if(event.key == "c") {
        keylist.push("c");
    }
    if (lastkey == "c" && event.key == "h") {
        keylist.push("h");
    }
    if (lastkey == "h" && event.key == "e") {
        keylist.push("e");
    }
    if (lastkey == "e" && event.key =="a") {
        keylist.push("a");
    }
    if (lastkey == "a" && event.key == "t") {
        keylist.push("t");
    }
    if (keylist.toString().replaceAll(",","") == "cheat") {
        if (byId("cheat-menu").classList.contains("hide")) {
            cheat(1);
        } else {
            cheat(0);
        }
        keylist = [];
    }
    if (["c","h","e","a","t"].includes(event.key) == false) {
        keylist = [];
    }
    if (keylist.length > 5) {
        keylist = [];
    }
    lastkey = event.key;
});
// (2^3)-(1*3)
function addUnlock(unlock) {
    loadedUnlocks = mergeUnlocks(storedUnlocks(), loadedUnlocks); // earned in another tab: no second notification
    currentUnlocks = loadedUnlocks;
    if (!hasUnlock(unlock) && Object.keys(unlocks).includes(unlock)) {
        currentUnlocks += unlock+";";
        byId("unlocks-txt").value = currentUnlocks;
        
        byId("unlock-notif").classList.remove("hide");
        byId("unlock-notif").style.top = "50%";
        byId("unlock-title").innerHTML = unlocks[unlock].formal;
        byId("unlock-desc").innerHTML = unlocks[unlock].desc;
        loadedUnlocks = currentUnlocks;
        saveUnlocks();
        applyCharacterLocks();
    }
}
function hasUnlock(unlock) {
    let text = loadedUnlocks.split(";");
    return text.includes(unlock);
}
/** Adds the unlock code in the text box (and anything stored) to your unlocks. It never removes any. */
function loadUnlocks() {
    unlocksLoaded = true;
    loadedUnlocks = mergeUnlocks(storedUnlocks(), loadedUnlocks, byId("unlocks-txt").value);
    saveUnlocks();
    applyCharacterLocks();
}
byId("load-unlocks").addEventListener("click", () => {
    loadUnlocks();
    
});
byId("save-unlocks").addEventListener("click",() => {
    let copyText = byId('unlocks-txt');
    copyText.select();
    copyText.setSelectionRange(0,99999);
    navigator.clipboard.writeText(copyText.value);
    alert("Copied text!");
});

/* RESPONSIVE LAYOUT */
function responsive() {
    if (window.matchMedia("(max-width:810px)").matches || screen.width/screen.height < 1.3) {
        let enemyDiv = byId("enemy-div");
        enemyDiv.style.position = "relative";
    }
}

// -- START-UP (R-13) --
// Everything that runs game code at load is called from here, at the very end of the file, so every function and
// const above exists first (it used to rely on function hoisting across thousands of lines). Event listeners are
// still attached where they are defined: their handlers only run later.
function init() {
    pickMenuBackground();
    prepareCardTemplates();
    buildEnemyDecks();
    buildDataTabs();
    showBoardPlaceholders();
    loadStoredUnlocks();
    refreshSaveUI();
    describeCharacters();
    buildCharacterSelect();
    applyCharacterLocks();
    annotateModals(); // after the data tabs exist, as before
    dragElement(document.getElementById("cheat-menu"));
    responsive();
    watchCardTileSizes();
    setupConsumableScroll();
}
init();
