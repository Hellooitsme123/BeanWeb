// Runs battle jobs across worker threads (one game instance per thread). Results come back in job order.
"use strict";
const os = require("os");
const path = require("path");
const { Worker } = require("worker_threads");

/**
 * @param {object[]} jobs runBattle options, one per battle
 * @param {{workers?: number, batch?: number, label?: string}} opts
 * @returns {Promise<object[]>}
 */
async function runJobs(jobs, { workers = Math.max(1, os.cpus().length - 1), batch = 20, label = "battles" } = {}) {
    const results = new Array(jobs.length);
    if (jobs.length == 0) return results;
    workers = Math.min(workers, Math.ceil(jobs.length / batch));
    let next = 0, done = 0;
    const started = Date.now();
    let lastPrint = 0;
    const progress = (final = false) => {
        const now = Date.now();
        if (!final && now - lastPrint < 1000) return;
        lastPrint = now;
        const secs = (now - started) / 1000;
        const rate = done / Math.max(secs, 0.001);
        const eta = rate > 0 ? Math.round((jobs.length - done) / rate) : 0;
        process.stderr.write(`\r  ${label}: ${done}/${jobs.length}  ${rate.toFixed(0)}/s  ${final ? `done in ${secs.toFixed(0)}s` : `~${eta}s left`}   ${final ? "\n" : ""}`);
    };
    await new Promise((resolve, reject) => {
        let alive = workers;
        for (let w = 0; w < workers; w++) {
            const worker = new Worker(path.join(__dirname, "worker.js"));
            const feed = () => {
                if (next >= jobs.length) { worker.terminate(); if (--alive == 0) resolve(); return; }
                const id = next;
                const slice = jobs.slice(next, next + batch);
                next += slice.length;
                worker.postMessage({ id, jobs: slice });
            };
            worker.on("message", ({ id, results: r }) => {
                r.forEach((res, i) => { results[id + i] = res; });
                done += r.length;
                progress();
                feed();
            });
            worker.on("error", reject);
            feed();
        }
    });
    progress(true);
    return results;
}

module.exports = { runJobs };
