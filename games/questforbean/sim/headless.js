// Headless Quest for Bean: loads data.js, lib.js and script.js into a Node vm context with a stub DOM,
// a seeded Math.random and virtual timers, so battles run with no browser.
// The game code is used as-is; only rendering functions are swapped for no-ops after load (see MUTE_FUNCTIONS).
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const GAME_DIR = path.join(__dirname, "..");

// -- seeded randomness --
/** mulberry32, with its state readable/settable so a lookahead can rewind it. */
function makeRng(seed = 1) {
    let a = seed >>> 0;
    return {
        next() {
            a = (a + 0x6D2B79F5) >>> 0;
            let t = a;
            t = Math.imul(t ^ (t >>> 15), t | 1);
            t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        },
        get state() { return a; },
        set state(v) { a = v >>> 0; },
    };
}
// The game's structuredClone is Node's own (fast, same rules as the browser's). Its copies are objects of this realm,
// so lib.js's Array.prototype.move is copied onto this realm's arrays too (the game has no instanceof checks).
function shareArrayMove(ctx) {
    const move = vm.runInContext("Array.prototype.move", ctx);
    if (move && !Array.prototype.move) Object.defineProperty(Array.prototype, "move", { value: move, writable: true, configurable: true });
}

// -- stub DOM --
// Every element is a plain object with the methods the game calls. Anything unknown returns undefined,
// collections are empty, so loops over rendered cards do nothing.
function makeClassList() {
    const set = new Set();
    return {
        add: (...c) => c.forEach((x) => set.add(x)),
        remove: (...c) => c.forEach((x) => set.delete(x)),
        toggle: (c, force) => { const on = force ?? !set.has(c); on ? set.add(c) : set.delete(c); return on; },
        contains: (c) => set.has(c),
        replace: (a, b) => { set.delete(a); set.add(b); },
        get length() { return set.size; },
        forEach: (fn) => set.forEach(fn),
    };
}
const NOOP = function () {};
function makeElement(doc, tag = "div", id = "") {
    const attrs = {};
    const el = {
        tagName: String(tag).toUpperCase(), nodeName: String(tag).toUpperCase(),
        id, className: "", innerHTML: "", innerText: "", textContent: "", value: "", src: "", href: "",
        type: "", title: "", checked: false, disabled: false, hidden: false,
        style: { setProperty() {}, removeProperty() {}, getPropertyValue() { return ""; } },
        dataset: {}, classList: makeClassList(),
        children: [], childNodes: [], firstChild: null, lastChild: null, parentNode: null, parentElement: null,
        offsetWidth: 100, offsetHeight: 100, clientWidth: 100, clientHeight: 100, scrollTop: 0, scrollLeft: 0, scrollWidth: 100,
        getAttribute: (k) => (k == "id" ? el.id : (attrs[k] ?? null)),
        setAttribute: (k, v) => { if (k == "id") el.id = v; attrs[k] = String(v); },
        hasAttribute: (k) => k in attrs,
        removeAttribute: (k) => { delete attrs[k]; },
        addEventListener() {}, removeEventListener() {}, dispatchEvent() { return true; },
        appendChild: (c) => c, append() {}, prepend() {}, removeChild: (c) => c, remove() {},
        insertBefore: (c) => c, replaceChildren() {}, replaceWith() {},
        insertAdjacentElement: (p, c) => c, insertAdjacentHTML() {}, insertAdjacentText() {},
        cloneNode: () => makeElement(doc, tag),
        querySelector: () => null, querySelectorAll: () => [],
        getElementsByTagName: () => [], getElementsByClassName: () => [],
        getBoundingClientRect: () => ({ x: 0, y: 0, top: 0, left: 0, right: 100, bottom: 100, width: 100, height: 100 }),
        closest: () => null, contains: () => false, matches: () => false,
        focus() {}, blur() {}, click() {}, select() {}, setSelectionRange() {}, scrollIntoView() {}, scrollTo() {},
        animate: () => ({ finished: Promise.resolve(), cancel() {}, onfinish: null }),
        play: () => Promise.resolve(), pause() {}, load() {},
        getContext: () => null,
        nextElementSibling: null, previousElementSibling: null, nextSibling: null, previousSibling: null,
        firstElementChild: null, lastElementChild: null, childElementCount: 0, offsetParent: null,
    };
    // anything else the game calls (toggleAttribute, showModal...) is a no-op method
    return new Proxy(el, {
        get(target, prop) {
            if (prop in target || typeof prop == "symbol") return target[prop];
            return NOOP;
        },
    });
}
function makeDocument() {
    const byId = new Map();
    const doc = {
        getElementById(id) {
            if (id == null) return null;
            if (!byId.has(id)) byId.set(id, makeElement(doc, "div", id));
            return byId.get(id);
        },
        createElement: (tag) => makeElement(doc, tag),
        createElementNS: (ns, tag) => makeElement(doc, tag),
        createTextNode: () => makeElement(doc, "#text"),
        createDocumentFragment: () => makeElement(doc, "fragment"),
        querySelector: () => null, querySelectorAll: () => [],
        getElementsByClassName: () => [], getElementsByTagName: () => [],
        addEventListener() {}, removeEventListener() {},
        readyState: "complete",
    };
    doc.body = makeElement(doc, "body");
    doc.documentElement = makeElement(doc, "html");
    doc.head = makeElement(doc, "head");
    return doc;
}

// -- virtual timers --
function makeTimers() {
    let now = 0, nextId = 1;
    const queue = []; // {id, at, fn, args}
    return {
        setTimeout(fn, ms = 0, ...args) {
            const id = nextId++;
            if (typeof fn == "function") queue.push({ id, at: now + (Number(ms) || 0), seq: id, fn, args });
            return id;
        },
        clearTimeout(id) { const i = queue.findIndex((t) => t.id == id); if (i >= 0) queue.splice(i, 1); },
        setInterval() { return nextId++; }, // intervals (debounce counter) never fire here
        clearInterval() {},
        pending: () => queue.length,
        /** Runs queued timers in time order until none are left (or limit runs). Returns how many ran. */
        drain(limit = 10000) {
            let ran = 0;
            while (queue.length && ran < limit) {
                queue.sort((a, b) => a.at - b.at || a.seq - b.seq);
                const t = queue.shift();
                now = Math.max(now, t.at);
                t.fn(...t.args);
                ran++;
            }
            return ran;
        },
        clear() { queue.length = 0; },
    };
}

// Rendering-only functions, replaced with no-ops after load (the battle state never depends on them).
const MUTE_FUNCTIONS = [
    "renderBattleHeader", "buildBoardSlots", "renderBoardCards", "renderBoardCard", "bindBoardCard", "renderConsumables",
    "updateConsumableFades", "renderUltimatePanel", "showStatChanges", "showStats", "displayCard", "displayRelic", "displayItem",
    "displayConsumable", "indicators", "playAudio", "showEventText", "phaseText", "showIntent", "showNextCard", "showReach",
    "updateAdventureScreen", "logPoint", "magnify", "fitStatLine",
];

/**
 * Creates one game instance. Battles in it run one after another (state is reset per battle by the battle runner).
 * @returns {{ctx: object, timers: object, seed(n:number): void, run(code:string): any}}
 */
function createGame({ quiet = true } = {}) {
    const timers = makeTimers();
    const document = makeDocument();
    const rng = makeRng(1);
    const storage = new Map();
    const noisyConsole = { ...console };
    const quietConsole = { log() {}, info() {}, debug() {}, warn() {}, error() {}, table() {}, trace() {}, group() {}, groupEnd() {} };
    const sandbox = {
        console: quiet ? quietConsole : noisyConsole,
        document,
        navigator: { clipboard: { writeText: () => Promise.resolve() }, userAgent: "node" },
        screen: { width: 1920, height: 1080 },
        location: { href: "file:///sim", search: "", reload() {} },
        localStorage: {
            getItem: (k) => (storage.has(k) ? storage.get(k) : null),
            setItem: (k, v) => storage.set(k, String(v)),
            removeItem: (k) => storage.delete(k),
            clear: () => storage.clear(),
        },
        matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {} }),
        getComputedStyle: () => ({ getPropertyValue: () => "" }),
        requestAnimationFrame: (fn) => timers.setTimeout(fn, 16),
        cancelAnimationFrame: (id) => timers.clearTimeout(id),
        alert() {}, confirm: () => true, prompt: () => null,
        Audio: function () { return { play: () => Promise.resolve(), pause() {}, addEventListener() {}, cloneNode() { return this; }, volume: 1, currentTime: 0 }; },
        Image: function () { return makeElement(document, "img"); },
        ResizeObserver: function () { return { observe() {}, disconnect() {}, unobserve() {} }; },
        MutationObserver: function () { return { observe() {}, disconnect() {} }; },
        IntersectionObserver: function () { return { observe() {}, disconnect() {} }; },
        structuredClone,
        setTimeout: timers.setTimeout, clearTimeout: timers.clearTimeout,
        setInterval: timers.setInterval, clearInterval: timers.clearInterval,
        innerWidth: 1920, innerHeight: 1080, scrollX: 0, scrollY: 0,
        addEventListener() {}, removeEventListener() {}, scrollTo() {},
        __rng: () => rng.next(),
    };
    sandbox.window = sandbox;
    sandbox.self = sandbox;
    const ctx = vm.createContext(sandbox);
    vm.runInContext("Math.random = () => __rng();", ctx);
    for (const file of ["data.js", "lib.js", "script.js"]) {
        const code = fs.readFileSync(path.join(GAME_DIR, file), "utf8");
        vm.runInContext(code, ctx, { filename: file });
    }
    shareArrayMove(ctx);
    timers.drain();
    timers.clear();
    for (const name of MUTE_FUNCTIONS) {
        if (typeof ctx[name] == "function") ctx[name] = function () {};
    }
    return {
        ctx,
        timers,
        document,
        rng,
        seed(n) { rng.state = n; },
        run: (code) => vm.runInContext(code, ctx),
    };
}

module.exports = { createGame, makeRng };
