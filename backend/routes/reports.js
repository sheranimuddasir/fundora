// Admin reports. Each one is an aggregation pipeline from 05_aggregations.js.
//   GET /api/reports            -> the list of reports
//   GET /api/reports/<key>      -> run one report
const express = require("express");
const { getDb } = require("../config/db");
const { requireAuth, requireRole } = require("../middleware/auth");
const { wrap } = require("../middleware/errors");
const { HttpError } = require("../utils/httpError");

const router = express.Router();
router.use(requireAuth, requireRole("admin"));

const pct = (num, den) => ({ $round: [{ $multiply: [{ $divide: [num, den] }, 100] }, 1] });
const REVENUE_STATUSES = { $in: ["pledged", "collected"] }; // cancelled pledges are not counted as money

const REPORTS = {
  "funding-progress": {
    title: "Funding progress of active campaigns", collection: "projects",
    pipeline: [
      { $match: { status: "active" } },
      { $project: { title: 1, category: 1, goal: 1, amountRaised: 1, backersCount: 1,
          percentFunded: pct("$amountRaised", "$goal"),
          daysLeft: { $dateDiff: { startDate: "$$NOW", endDate: "$deadline", unit: "day" } } } },
      { $sort: { percentFunded: -1 } },
      { $limit: 10 }
    ]
  },
  "category-totals": {
    title: "Money pledged per category", collection: "pledges",
    pipeline: [
      { $match: { status: REVENUE_STATUSES } },
      { $lookup: { from: "projects", localField: "projectId", foreignField: "_id", as: "project" } },
      { $unwind: "$project" },
      { $group: { _id: "$project.category", totalPledged: { $sum: "$amount" }, pledges: { $sum: 1 }, avgPledge: { $avg: "$amount" } } },
      { $project: { totalPledged: 1, pledges: 1, avgPledge: { $round: ["$avgPledge", 2] } } },
      { $sort: { totalPledged: -1 } }
    ]
  },
  "success-rate": {
    title: "Success rate by category (finished campaigns)", collection: "projects",
    pipeline: [
      { $match: { status: { $in: ["funded", "failed"] } } },
      { $group: { _id: "$category", finished: { $sum: 1 }, funded: { $sum: { $cond: [{ $eq: ["$status", "funded"] }, 1, 0] } } } },
      { $project: { finished: 1, funded: 1, successRate: pct("$funded", "$finished") } },
      { $sort: { successRate: -1 } }
    ]
  },
  "top-backers": {
    title: "Top 10 backers by amount pledged", collection: "pledges",
    pipeline: [
      { $match: { status: REVENUE_STATUSES } },
      { $group: { _id: "$backerId", totalPledged: { $sum: "$amount" }, campaignsBacked: { $sum: 1 } } },
      { $sort: { totalPledged: -1 } },
      { $limit: 10 },
      { $lookup: { from: "users", localField: "_id", foreignField: "_id", as: "user" } },
      { $project: { _id: 0, name: { $arrayElemAt: ["$user.name", 0] }, totalPledged: 1, campaignsBacked: 1 } }
    ]
  },
  "pledges-per-month": {
    title: "Pledges per month", collection: "pledges",
    pipeline: [
      { $group: { _id: { $dateToString: { format: "%Y-%m", date: "$createdAt" } }, pledges: { $sum: 1 }, amount: { $sum: "$amount" } } },
      { $sort: { _id: 1 } }
    ]
  },
  "tier-popularity": {
    title: "Reward tier popularity", collection: "projects",
    pipeline: [
      { $match: { status: { $ne: "draft" } } },
      { $unwind: "$rewardTiers" },
      { $group: { _id: "$rewardTiers.title", campaignsOffering: { $sum: 1 }, totalClaimed: { $sum: "$rewardTiers.claimed" }, avgMinPledge: { $avg: "$rewardTiers.minPledge" } } },
      { $project: { campaignsOffering: 1, totalClaimed: 1, avgMinPledge: { $round: ["$avgMinPledge", 1] } } },
      { $sort: { totalClaimed: -1 } }
    ]
  },
  "top-creators": {
    title: "Top 5 creators by amount raised", collection: "projects",
    pipeline: [
      { $match: { status: { $ne: "draft" } } },
      { $group: { _id: "$creatorId", campaigns: { $sum: 1 }, funded: { $sum: { $cond: [{ $eq: ["$status", "funded"] }, 1, 0] } }, totalRaised: { $sum: "$amountRaised" } } },
      { $sort: { totalRaised: -1 } },
      { $limit: 5 },
      { $lookup: { from: "users", localField: "_id", foreignField: "_id", as: "user" } },
      { $project: { _id: 0, name: { $arrayElemAt: ["$user.name", 0] }, campaigns: 1, funded: 1, totalRaised: 1 } }
    ]
  },
  "pledge-sizes": {
    title: "Pledge size distribution", collection: "pledges",
    pipeline: [
      { $bucket: { groupBy: "$amount", boundaries: [1, 10, 25, 50, 100, 250, 1000], default: "1000 or more",
          output: { pledges: { $sum: 1 }, totalAmount: { $sum: "$amount" } } } }
    ]
  },
  "integrity": {
    title: "Integrity audit (an empty list means every total is consistent)", collection: "pledges",
    pipeline: [
      { $group: { _id: "$projectId", pledgeSum: { $sum: "$amount" }, pledgeCount: { $sum: 1 } } },
      { $lookup: { from: "projects", localField: "_id", foreignField: "_id", as: "p" } },
      { $unwind: "$p" },
      { $match: { $expr: { $or: [{ $ne: ["$p.amountRaised", "$pledgeSum"] }, { $ne: ["$p.backersCount", "$pledgeCount"] }] } } },
      { $project: { title: "$p.title", amountRaised: "$p.amountRaised", pledgeSum: 1, backersCount: "$p.backersCount", pledgeCount: 1 } }
    ]
  },
  "users-by-role": {
    title: "Users by role", collection: "users",
    pipeline: [
      { $group: { _id: "$role", users: { $sum: 1 }, campaignsCreated: { $sum: "$stats.projectsCreated" }, campaignsBacked: { $sum: "$stats.projectsBacked" } } },
      { $sort: { _id: 1 } }
    ]
  },
  "campaigns-by-country": {
    title: "Campaigns by country and distinct creators", collection: "projects",
    pipeline: [
      { $match: { status: { $ne: "draft" } } },
      { $group: { _id: "$location.country", campaigns: { $sum: 1 }, creators: { $addToSet: "$creatorId" }, totalRaised: { $sum: "$amountRaised" } } },
      { $project: { campaigns: 1, totalRaised: 1, distinctCreators: { $size: "$creators" } } },
      { $sort: { totalRaised: -1 } }
    ]
  }
};

router.get("/", (req, res) => {
  res.json(Object.entries(REPORTS).map(([key, r]) => ({ key, title: r.title })));
});

router.get("/:key", wrap(async (req, res) => {
  const key = req.params.key;
  if (!Object.hasOwn(REPORTS, key)) throw new HttpError(404, "Unknown report");
  const report = REPORTS[key];
  const rows = await getDb().collection(report.collection).aggregate(report.pipeline).toArray();
  res.json({ key, title: report.title, rows });
}));

module.exports = router;
