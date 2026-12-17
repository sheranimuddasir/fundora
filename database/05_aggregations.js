// =====================================================================
// 05_aggregations.js
// Twelve aggregation pipelines for reports and analysis.
// Run after 03_seed_data.js:
//   mongosh "<atlas-connection-string>" --file 05_aggregations.js
// Read-only: nothing is modified.
// =====================================================================

const cf = db.getSiblingDB("crowdfund_db");
const show = function (label, cursor) {
  print("\n--- " + label + " ---");
  printjson(cursor.toArray());
};

// ---------------------------------------------------------------------
// Report 1: funding progress of active campaigns (feed cards)
// Shows $project with computed fields, $dateDiff and $$NOW ("days to go").
// ---------------------------------------------------------------------
show("Report 1: funding progress of active campaigns", cf.projects.aggregate([
  { $match: { status: "active" } },
  { $project: {
      title: 1, category: 1, goal: 1, amountRaised: 1, backersCount: 1,
      percentFunded: { $round: [{ $multiply: [{ $divide: ["$amountRaised", "$goal"] }, 100] }, 1] },
      daysLeft: { $dateDiff: { startDate: "$$NOW", endDate: "$deadline", unit: "day" } }
  } },
  { $sort: { percentFunded: -1 } },
  { $limit: 10 }
]));

// ---------------------------------------------------------------------
// Report 2: money pledged per category ($lookup + $group)
// Cancelled pledges (from failed campaigns) are excluded.
// ---------------------------------------------------------------------
show("Report 2: pledged money per category", cf.pledges.aggregate([
  { $match: { status: { $in: ["pledged", "collected"] } } },
  { $lookup: { from: "projects", localField: "projectId", foreignField: "_id", as: "project" } },
  { $unwind: "$project" },
  { $group: {
      _id: "$project.category",
      totalPledged: { $sum: "$amount" },
      pledges: { $sum: 1 },
      avgPledge: { $avg: "$amount" }
  } },
  { $project: { totalPledged: 1, pledges: 1, avgPledge: { $round: ["$avgPledge", 2] } } },
  { $sort: { totalPledged: -1 } }
]));

// ---------------------------------------------------------------------
// Report 3: success rate by category (finished campaigns only)
// ---------------------------------------------------------------------
show("Report 3: success rate by category", cf.projects.aggregate([
  { $match: { status: { $in: ["funded", "failed"] } } },
  { $group: {
      _id: "$category",
      finished: { $sum: 1 },
      funded: { $sum: { $cond: [{ $eq: ["$status", "funded"] }, 1, 0] } }
  } },
  { $project: {
      finished: 1, funded: 1,
      successRate: { $round: [{ $multiply: [{ $divide: ["$funded", "$finished"] }, 100] }, 1] }
  } },
  { $sort: { successRate: -1 } }
]));

// ---------------------------------------------------------------------
// Report 4: top 10 backers by amount pledged
// ---------------------------------------------------------------------
show("Report 4: top backers", cf.pledges.aggregate([
  { $match: { status: { $in: ["pledged", "collected"] } } },
  { $group: { _id: "$backerId", totalPledged: { $sum: "$amount" }, campaignsBacked: { $sum: 1 } } },
  { $sort: { totalPledged: -1 } },
  { $limit: 10 },
  { $lookup: { from: "users", localField: "_id", foreignField: "_id", as: "user" } },
  { $project: { _id: 0, name: { $arrayElemAt: ["$user.name", 0] }, totalPledged: 1, campaignsBacked: 1 } }
]));

// ---------------------------------------------------------------------
// Report 5: pledges per month ($dateToString)
// ---------------------------------------------------------------------
show("Report 5: pledges per month", cf.pledges.aggregate([
  { $group: {
      _id: { $dateToString: { format: "%Y-%m", date: "$createdAt" } },
      pledges: { $sum: 1 },
      amount: { $sum: "$amount" }
  } },
  { $sort: { _id: 1 } }
]));

// ---------------------------------------------------------------------
// Report 6: the campaign page header with tab counts
// (FAQ, Updates, Comments) using $lookup with a sub-pipeline.
// ---------------------------------------------------------------------
const sample = cf.projects.findOne({ status: "active" });
show("Report 6: campaign page with creator and tab counts", cf.projects.aggregate([
  { $match: { _id: sample._id } },
  { $lookup: { from: "users", localField: "creatorId", foreignField: "_id", as: "creator" } },
  { $lookup: {
      from: "comments", let: { pid: "$_id" },
      pipeline: [{ $match: { $expr: { $eq: ["$projectId", "$$pid"] } } }, { $count: "n" }],
      as: "commentTotal"
  } },
  { $lookup: {
      from: "updates", let: { pid: "$_id" },
      pipeline: [{ $match: { $expr: { $eq: ["$projectId", "$$pid"] } } }, { $count: "n" }],
      as: "updateTotal"
  } },
  { $project: {
      _id: 0, title: 1, goal: 1, amountRaised: 1, backersCount: 1,
      creator: { $arrayElemAt: ["$creator.name", 0] },
      faqCount: { $size: { $ifNull: ["$faqs", []] } },
      commentCount: { $ifNull: [{ $arrayElemAt: ["$commentTotal.n", 0] }, 0] },
      updateCount: { $ifNull: [{ $arrayElemAt: ["$updateTotal.n", 0] }, 0] }
  } }
]));

// ---------------------------------------------------------------------
// Report 7: reward tier popularity ($unwind on the embedded array)
// ---------------------------------------------------------------------
show("Report 7: reward tier popularity", cf.projects.aggregate([
  { $match: { status: { $ne: "draft" } } },
  { $unwind: "$rewardTiers" },
  { $group: {
      _id: "$rewardTiers.title",
      campaignsOffering: { $sum: 1 },
      totalClaimed: { $sum: "$rewardTiers.claimed" },
      avgMinPledge: { $avg: "$rewardTiers.minPledge" }
  } },
  { $project: { campaignsOffering: 1, totalClaimed: 1, avgMinPledge: { $round: ["$avgMinPledge", 1] } } },
  { $sort: { totalClaimed: -1 } }
]));

// ---------------------------------------------------------------------
// Report 8: top creators by total amount raised
// ---------------------------------------------------------------------
show("Report 8: top creators", cf.projects.aggregate([
  { $match: { status: { $ne: "draft" } } },
  { $group: {
      _id: "$creatorId",
      campaigns: { $sum: 1 },
      funded: { $sum: { $cond: [{ $eq: ["$status", "funded"] }, 1, 0] } },
      totalRaised: { $sum: "$amountRaised" }
  } },
  { $sort: { totalRaised: -1 } },
  { $limit: 5 },
  { $lookup: { from: "users", localField: "_id", foreignField: "_id", as: "user" } },
  { $project: { _id: 0, name: { $arrayElemAt: ["$user.name", 0] }, campaigns: 1, funded: 1, totalRaised: 1 } }
]));

// ---------------------------------------------------------------------
// Report 9: pledge size distribution ($bucket)
// ---------------------------------------------------------------------
show("Report 9: pledge size distribution", cf.pledges.aggregate([
  { $bucket: {
      groupBy: "$amount",
      boundaries: [1, 10, 25, 50, 100, 250, 1000],
      default: "1000 or more",
      output: { pledges: { $sum: 1 }, totalAmount: { $sum: "$amount" } }
  } }
]));

// ---------------------------------------------------------------------
// Report 10: integrity audit. Every campaign's amountRaised and
// backersCount must equal the sum and count of its pledges.
// An empty result means the denormalized totals are consistent.
// ---------------------------------------------------------------------
show("Report 10: integrity audit (expected: empty list)", cf.pledges.aggregate([
  { $group: { _id: "$projectId", pledgeSum: { $sum: "$amount" }, pledgeCount: { $sum: 1 } } },
  { $lookup: { from: "projects", localField: "_id", foreignField: "_id", as: "p" } },
  { $unwind: "$p" },
  { $match: { $expr: { $or: [
      { $ne: ["$p.amountRaised", "$pledgeSum"] },
      { $ne: ["$p.backersCount", "$pledgeCount"] }
  ] } } },
  { $project: { title: "$p.title", amountRaised: "$p.amountRaised", pledgeSum: 1, backersCount: "$p.backersCount", pledgeCount: 1 } }
]));

// ---------------------------------------------------------------------
// Report 11: users by role (explorer, creator, admin)
// ---------------------------------------------------------------------
show("Report 11: users by role", cf.users.aggregate([
  { $group: {
      _id: "$role",
      users: { $sum: 1 },
      campaignsCreated: { $sum: "$stats.projectsCreated" },
      campaignsBacked: { $sum: "$stats.projectsBacked" }
  } },
  { $sort: { _id: 1 } }
]));

// ---------------------------------------------------------------------
// Report 12: who created what, from where. Campaigns per country with
// the number of distinct creators behind them.
// ---------------------------------------------------------------------
show("Report 12: campaigns by country and distinct creators", cf.projects.aggregate([
  { $match: { status: { $ne: "draft" } } },
  { $lookup: { from: "users", localField: "creatorId", foreignField: "_id", as: "creator" } },
  { $unwind: "$creator" },
  { $group: {
      _id: "$location.country",
      campaigns: { $sum: 1 },
      creators: { $addToSet: "$creator._id" },
      totalRaised: { $sum: "$amountRaised" }
  } },
  { $project: { campaigns: 1, totalRaised: 1, distinctCreators: { $size: "$creators" } } },
  { $sort: { totalRaised: -1 } }
]));
