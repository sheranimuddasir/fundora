// A very small "no more than N times per window" counter, kept in memory.
// It starts from zero again whenever the server restarts, which is fine for this project.
const hits = new Map(); // key -> list of timestamps (milliseconds)

function allow(key, max, windowMs, now = Date.now()) {
  const recent = (hits.get(key) || []).filter((t) => now - t < windowMs);
  if (recent.length >= max) {
    hits.set(key, recent);
    return false;
  }
  recent.push(now);
  hits.set(key, recent);
  return true;
}

function reset() {
  hits.clear();
}

module.exports = { allow, reset };
