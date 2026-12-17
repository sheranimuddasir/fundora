// The funding rule. When a campaign's deadline has passed:
//   goal reached      -> campaign becomes "funded", its pledges become "collected"
//   goal not reached  -> campaign becomes "failed", its pledges become "cancelled"
// Each campaign is finalized in its own transaction, so a campaign can never end up
// "funded" while its pledges are still "pledged".
const { getDb } = require("../config/db");
const { runInTransaction } = require("../utils/transaction");

async function finalizeExpiredCampaigns() {
  const db = getDb();
  const projects = db.collection("projects");
  const pledges = db.collection("pledges");

  // Served by the status_deadline index.
  const due = await projects
    .find({ status: "active", deadline: { $lte: new Date() } }, { projection: { _id: 1 } })
    .toArray();

  const results = [];
  for (const { _id } of due) {
    try {
      const outcome = await runInTransaction(async (session) => {
        const p = await projects.findOne({ _id }, { projection: { title: 1, goal: 1, amountRaised: 1, status: 1 }, session });
        if (!p || p.status !== "active") return null; // another run finalized it first

        const funded = p.amountRaised >= p.goal;
        await projects.updateOne(
          { _id, status: "active" },
          { $set: { status: funded ? "funded" : "failed", updatedAt: new Date() } },
          { session }
        );
        const r = await pledges.updateMany(
          { projectId: _id, status: "pledged" },
          { $set: { status: funded ? "collected" : "cancelled" } },
          { session }
        );
        return { id: _id, title: p.title, goal: p.goal, raised: p.amountRaised,
                 outcome: funded ? "funded" : "failed", pledgesUpdated: r.modifiedCount };
      });
      if (outcome) results.push(outcome);
    } catch (e) {
      // One broken campaign must not stop the others.
      console.error("Could not finalize campaign " + _id + ": " + e.message);
      results.push({ id: _id, error: e.message });
    }
  }
  return results;
}

module.exports = { finalizeExpiredCampaigns };
