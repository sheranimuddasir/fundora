// Adds the computed fields shown on every campaign card.
const DAY = 24 * 60 * 60 * 1000;

function decorate(p) {
  return {
    ...p,
    percentFunded: p.goal ? Math.round((p.amountRaised / p.goal) * 1000) / 10 : 0,
    daysLeft: p.status === "active" ? Math.max(0, Math.ceil((new Date(p.deadline) - Date.now()) / DAY)) : 0,
    goalReached: Boolean(p.goal > 0 && p.amountRaised >= p.goal)
  };
}

module.exports = { decorate };
