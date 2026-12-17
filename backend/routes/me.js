// The logged-in user's own dashboards: campaigns they created, pledges they made.
const express = require("express");
const { ObjectId } = require("mongodb");
const { getDb } = require("../config/db");
const { requireAuth } = require("../middleware/auth");
const { wrap } = require("../middleware/errors");
const { pageParams } = require("../utils/paging");
const { decorate } = require("../utils/campaignView");

const router = express.Router();
router.use(requireAuth);

const STATUSES = ["draft", "active", "funded", "failed"];

// GET /api/me/projects?status=draft&page=1   (creator dashboard, drafts included)
router.get("/projects", wrap(async (req, res) => {
  const creatorId = new ObjectId(req.user.id);
  const { page, limit, skip } = pageParams(req.query, 12);
  const filter = { creatorId };
  if (STATUSES.includes(req.query.status)) filter.status = req.query.status;

  const projects = getDb().collection("projects");
  const [items, total, byStatus] = await Promise.all([
    projects.find(filter, {
      projection: { title: 1, subtitle: 1, category: 1, goal: 1, amountRaised: 1, backersCount: 1,
                    deadline: 1, status: 1, createdAt: 1, "media.coverImageUrl": 1 }
    }).sort({ createdAt: -1 }).skip(skip).limit(limit).toArray(),      // creator_dashboard index
    projects.countDocuments(filter),
    projects.aggregate([                                                 // numbers for the dashboard header
      { $match: { creatorId } },
      { $group: { _id: "$status", campaigns: { $sum: 1 }, raised: { $sum: "$amountRaised" } } }
    ]).toArray()
  ]);

  const summary = {};
  byStatus.forEach((s) => { summary[s._id] = { campaigns: s.campaigns, raised: s.raised }; });
  res.json({ page, limit, total, summary, items: items.map(decorate) });
}));

// GET /api/me/pledges?page=1   (backer dashboard, newest first)
router.get("/pledges", wrap(async (req, res) => {
  const backerId = new ObjectId(req.user.id);
  const { page, limit, skip } = pageParams(req.query, 12);
  const pledges = getDb().collection("pledges");

  const [items, byStatus] = await Promise.all([
    pledges.aggregate([
      { $match: { backerId } },
      { $sort: { createdAt: -1 } },                                     // pledges_by_backer index
      { $skip: skip },
      { $limit: limit },
      { $lookup: { from: "projects", localField: "projectId", foreignField: "_id", as: "project" } },
      { $project: {
          amount: 1, tierId: 1, status: 1, paymentRef: 1, createdAt: 1, projectId: 1,
          campaign: {
            title: { $arrayElemAt: ["$project.title", 0] },
            status: { $arrayElemAt: ["$project.status", 0] },
            deadline: { $arrayElemAt: ["$project.deadline", 0] },
            goal: { $arrayElemAt: ["$project.goal", 0] },
            amountRaised: { $arrayElemAt: ["$project.amountRaised", 0] }
          }
      } }
    ]).toArray(),
    pledges.aggregate([
      { $match: { backerId } },
      { $group: { _id: "$status", pledges: { $sum: 1 }, amount: { $sum: "$amount" } } }
    ]).toArray()
  ]);

  const summary = {};
  let total = 0;
  byStatus.forEach((s) => { summary[s._id] = { pledges: s.pledges, amount: s.amount }; total += s.pledges; });
  res.json({ page, limit, total, summary, items });
}));

module.exports = router;
