// Runs the finalizer every few minutes while the server is running.
// FINALIZER_INTERVAL_MINUTES in .env sets the interval (default 5, 0 turns it off).
// If several servers ran at once it would still be safe: the finalizer re-checks the
// campaign status inside its transaction, so each campaign is finalized exactly once.
const { finalizeExpiredCampaigns } = require("./finalizer");

let running = false;

async function runFinalizerOnce() {
  if (running) return [];          // do not start a run while the previous one is still going
  running = true;
  try {
    const done = await finalizeExpiredCampaigns();
    if (done.length) console.log("Finalizer: " + done.length + " campaign(s) processed");
    return done;
  } catch (e) {
    console.error("Finalizer run failed: " + e.message);
    return [];
  } finally {
    running = false;
  }
}

function startFinalizerSchedule() {
  const raw = process.env.FINALIZER_INTERVAL_MINUTES;
  const minutes = raw === undefined || raw === "" ? 5 : Number(raw);
  if (!(minutes > 0)) {
    console.log("Finalizer schedule is off (FINALIZER_INTERVAL_MINUTES=0). Use POST /api/admin/finalize.");
    return null;
  }
  runFinalizerOnce();
  const timer = setInterval(runFinalizerOnce, minutes * 60 * 1000);
  console.log("Finalizer runs every " + minutes + " minute(s)");
  return timer;
}

module.exports = { runFinalizerOnce, startFinalizerSchedule };
