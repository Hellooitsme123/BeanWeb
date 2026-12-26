// Worker thread: runs batches of battles in its own game instance.
"use strict";
const { parentPort } = require("worker_threads");
const { createSim, runBattle } = require("./battle.js");

const sim = createSim();
parentPort.on("message", ({ id, jobs }) => {
    const results = jobs.map((job) => runBattle(sim, job));
    parentPort.postMessage({ id, results });
});
