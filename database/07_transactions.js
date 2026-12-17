// =====================================================================
// 07_transactions.js
// Multi-document ACID transactions:
//   - makePledge():   insert a pledge and update the campaign totals,
//                     the reward tier counter and the backer's counter,
//                     atomically.
//   - finalizeExpiredCampaigns(): the goal-based deadline rule.
// Run after 03_seed_data.js:
//   mongosh "<atlas-connection-string>" --file 07_transactions.js
//
// Needs a replica set (Atlas provides one). The demo creates two
// temporary expired campaigns and removes them at the end.
// =====================================================================

const cf = db.getSiblingDB("crowdfund_db");
const DBNAME = "crowdfund_db";

// One pledge per backer per campaign, enforced by the database itself.
cf.pledges.createIndex({ projectId: 1, backerId: 1 }, { unique: true, name: "uniq_pledge_per_backer" });

// ---------------------------------------------------------------------
// Transaction helper: snapshot reads, majority writes, abort on error.
// ---------------------------------------------------------------------
function runInTransaction(work) {
  const session = db.getMongo().startSession();
  const sdb = session.getDatabase(DBNAME);
  session.startTransaction({ readConcern: { level: "snapshot" }, writeConcern: { w: "majority" } });
  try {
    const result = work(sdb);
    session.commitTransaction();
    return result;
  } catch (e) {
    try { session.abortTransaction(); } catch (ignored) { /* already aborted by the server */ }
    throw e;
  } finally {
    session.endSession();
  }
}

// ---------------------------------------------------------------------
// Pledge transaction. tierId = null means "pledge without a reward".
// ---------------------------------------------------------------------
function makePledge(projectId, backerId, amount, tierId) {
  return runInTransaction(function (sdb) {
    const now = new Date();
    const p = sdb.projects.findOne({ _id: projectId });
    if (!p) throw new Error("Campaign not found");
    if (p.status !== "active" || p.deadline <= now) throw new Error("Campaign is not open for pledges");
    const backerDoc = sdb.users.findOne({ _id: backerId }, { role: 1 });
    if (!backerDoc) throw new Error("User not found");
    if (backerDoc.role === "admin") throw new Error("Admin accounts cannot back campaigns");
    if (String(p.creatorId) === String(backerId)) throw new Error("Creators cannot back their own campaign");
    if (sdb.pledges.findOne({ projectId: projectId, backerId: backerId })) {
      throw new Error("Backer has already pledged to this campaign");
    }

    const update = { $inc: { amountRaised: amount, backersCount: 1 }, $set: { updatedAt: now } };
    const options = {};
    if (tierId !== null) {
      const tier = p.rewardTiers.find(function (t) { return t.tierId === tierId; });
      if (!tier) throw new Error("Reward tier does not exist");
      if (amount < tier.minPledge) throw new Error("Pledge is below the tier minimum of " + tier.minPledge);
      if (tier.limit != null && tier.claimed >= tier.limit) throw new Error("Reward tier is sold out");
      update.$inc["rewardTiers.$[t].claimed"] = 1;
      options.arrayFilters = [{ "t.tierId": tierId }];
    }

    sdb.projects.updateOne({ _id: projectId }, update, options);
    const inserted = sdb.pledges.insertOne({
      projectId: projectId, backerId: backerId, amount: amount, tierId: tierId,
      status: "pledged", paymentRef: "SIM-" + new ObjectId().toString().slice(-8), createdAt: now
    });
    sdb.users.updateOne({ _id: backerId }, { $inc: { "stats.projectsBacked": 1 } });
    return inserted.insertedId;
  });
}

// ---------------------------------------------------------------------
// Deadline finalizer: funded -> pledges collected, otherwise failed ->
// pledges cancelled. One transaction per campaign.
// ---------------------------------------------------------------------
function finalizeExpiredCampaigns() {
  const due = cf.projects.find({ status: "active", deadline: { $lte: new Date() } }).toArray();
  const results = [];
  due.forEach(function (d) {
    runInTransaction(function (sdb) {
      const p = sdb.projects.findOne({ _id: d._id });
      if (p.status !== "active") return;
      const funded = p.amountRaised >= p.goal;
      sdb.projects.updateOne({ _id: p._id }, { $set: { status: funded ? "funded" : "failed", updatedAt: new Date() } });
      const r = sdb.pledges.updateMany(
        { projectId: p._id, status: "pledged" },
        { $set: { status: funded ? "collected" : "cancelled" } });
      results.push({ title: p.title, goal: p.goal, raised: p.amountRaised,
        outcome: funded ? "funded" : "failed", pledgesUpdated: r.modifiedCount });
    });
  });
  return results;
}

function attempt(label, fn) {
  try {
    const r = fn();
    print("OK   " + label + (r ? "  -> " + r : ""));
  } catch (e) {
    print("DENIED " + label + "  -> " + e.message);
  }
}
const snapshot = function (id, label) {
  const p = cf.projects.findOne({ _id: id }, { amountRaised: 1, backersCount: 1, "rewardTiers.claimed": 1 });
  print("    " + label + ": amountRaised=" + p.amountRaised + ", backersCount=" + p.backersCount);
};

// =====================================================================
// DEMO 1: a successful pledge
// =====================================================================
print("\n##### DEMO 1: successful pledge #####");
const proj = cf.projects.findOne({ status: "active", rewardTiers: { $elemMatch: { limit: null } } });
const tier = proj.rewardTiers.find(function (t) { return t.limit == null; });
const taken = cf.pledges.distinct("backerId", { projectId: proj._id }).concat([proj.creatorId]);
const backer1 = cf.users.findOne({ role: "explorer", _id: { $nin: taken } });
const backer2 = cf.users.findOne({ role: "explorer", _id: { $nin: taken.concat([backer1._id]) } });

print("Campaign: " + proj.title + ", tier: " + tier.title + " (minimum " + tier.minPledge + ")");
snapshot(proj._id, "before");
attempt("backer 1 pledges " + tier.minPledge, function () { return makePledge(proj._id, backer1._id, tier.minPledge, tier.tierId); });
snapshot(proj._id, "after ");

// =====================================================================
// DEMO 2: pledges the database must refuse
// =====================================================================
print("\n##### DEMO 2: rejected pledges (nothing is written) #####");
const closed = cf.projects.findOne({ status: "funded" });
attempt("pledge to a campaign that has already ended", function () { return makePledge(closed._id, backer2._id, 10, null); });
attempt("same backer pledges twice to the same campaign", function () { return makePledge(proj._id, backer1._id, tier.minPledge, tier.tierId); });
attempt("pledge below the tier minimum", function () { return makePledge(proj._id, backer2._id, 1, tier.tierId); });
attempt("direct insert that bypasses the app (unique index stops it)", function () {
  cf.pledges.insertOne({ projectId: proj._id, backerId: backer1._id, amount: 5, tierId: null,
    status: "pledged", paymentRef: "SIM-DUPLICATE", createdAt: new Date() });
});

// =====================================================================
// DEMO 3: forced failure after the writes, to prove the rollback
// =====================================================================
print("\n##### DEMO 3: rollback after a simulated payment failure #####");
snapshot(proj._id, "before");
attempt("transaction writes the totals and the pledge, then fails", function () {
  return runInTransaction(function (sdb) {
    sdb.projects.updateOne({ _id: proj._id }, { $inc: { amountRaised: 999, backersCount: 1 } });
    sdb.pledges.insertOne({ projectId: proj._id, backerId: backer2._id, amount: 999, tierId: null,
      status: "pledged", paymentRef: "SIM-ROLLBACK", createdAt: new Date() });
    throw new Error("Simulated payment failure after both writes");
  });
});
snapshot(proj._id, "after ");
print("    pledge SIM-ROLLBACK exists? " + (cf.pledges.countDocuments({ paymentRef: "SIM-ROLLBACK" }) > 0));

// =====================================================================
// DEMO 4: the deadline finalizer
// =====================================================================
print("\n##### DEMO 4: goal-based finalization #####");
const demoIds = [ObjectId("6650f1a2c3b4d5e6f7a8ba10"), ObjectId("6650f1a2c3b4d5e6f7a8ba11")];
const cleanupDemo = function () {
  cf.pledges.deleteMany({ projectId: { $in: demoIds } });
  cf.projects.deleteMany({ _id: { $in: demoIds } });
};
cleanupDemo();

const demoCreator = cf.users.findOne({ role: "creator" });
const demoBackers = cf.users.find({ role: "explorer" }).limit(2).toArray();
const now = new Date();
const expired = function (id, title, goal, raised) {
  return {
    _id: id, creatorId: demoCreator._id, title: title, category: "Games",
    goal: goal, currency: "USD", amountRaised: raised, backersCount: 2,
    launchedAt: new Date(now.getTime() - 40 * 86400000),
    deadline: new Date(now.getTime() - 86400000),
    status: "active", rewardTiers: [], createdAt: new Date(now.getTime() - 45 * 86400000), updatedAt: now
  };
};
const pledgeOf = function (projectId, backerId, amount, ref) {
  return { projectId: projectId, backerId: backerId, amount: amount, tierId: null,
    status: "pledged", paymentRef: ref, createdAt: new Date(now.getTime() - 5 * 86400000) };
};

cf.projects.insertMany([
  expired(demoIds[0], "Demo Winner (goal 100, raised 150)", 100, 150),
  expired(demoIds[1], "Demo Loser (goal 1000, raised 100)", 1000, 100)
]);
cf.pledges.insertMany([
  pledgeOf(demoIds[0], demoBackers[0]._id, 75, "SIM-DEMO-W1"), pledgeOf(demoIds[0], demoBackers[1]._id, 75, "SIM-DEMO-W2"),
  pledgeOf(demoIds[1], demoBackers[0]._id, 40, "SIM-DEMO-L1"), pledgeOf(demoIds[1], demoBackers[1]._id, 60, "SIM-DEMO-L2")
]);

print("Expired but still 'active' campaigns waiting to be finalized: " +
  cf.projects.countDocuments({ status: "active", deadline: { $lte: new Date() } }));
printjson(finalizeExpiredCampaigns());
print("Pledge statuses afterwards:");
cf.pledges.find({ projectId: { $in: demoIds } }, { _id: 0, paymentRef: 1, status: 1 }).forEach(function (x) { printjson(x); });

cleanupDemo();
print("\nTransaction demonstration finished (demo campaigns removed).");
print("Note: Demo 1 left one real pledge on '" + proj.title + "'. Report 10 in 05_aggregations.js still passes.");
