// Reading campaigns: the feed, one campaign page, its comments and updates.
// Creating campaigns and pledging come in the next stage.
const express = require("express");
const { getDb } = require("../config/db");
const { CATEGORIES } = require("../config/constants");
const { optionalAuth } = require("../middleware/auth");
const { wrap } = require("../middleware/errors");
const { toObjectId } = require("../utils/ids");
const { pageParams } = require("../utils/paging");
const { decorate } = require("../utils/campaignView");

const router = express.Router();

const PUBLIC_STATUSES = ["active", "funded", "failed"]; // drafts are never listed publicly
const SORTS = {
  ending: { deadline: 1 },        // ending soonest (uses the browse index)
  newest: { launchedAt: -1 },
  popular: { backersCount: -1 },
  raised: { amountRaised: -1 }
};
// GET /api/projects?category=Design&q=lamp&country=Pakistan&status=active&sort=ending&page=1&limit=12
router.get("/", wrap(async (req, res) => {
  const { category, q, country } = req.query;
  const status = PUBLIC_STATUSES.includes(req.query.status) ? req.query.status : "active";
  const sortKey = SORTS[req.query.sort] ? req.query.sort : "ending";
  const { page, limit, skip } = pageParams(req.query, 12);

  // Build the filter only from checked values. A query string such as
  // ?category[$ne]=x would otherwise become a MongoDB operator (NoSQL injection).
  const filter = { status };
  if (category !== undefined) {
    if (!CATEGORIES.includes(category)) return res.status(400).json({ error: "Unknown category" });
    filter.category = category;
  }
  if (country) filter["location.country"] = String(country);
  if (q) filter.$text = { $search: String(q) }; // uses the text index

  const projects = getDb().collection("projects");
  const [items, total] = await Promise.all([
    projects
      .find(filter, {
        projection: {
          title: 1, subtitle: 1, category: 1, location: 1, goal: 1, amountRaised: 1,
          backersCount: 1, deadline: 1, status: 1, creatorId: 1, "media.coverImageUrl": 1
        }
      })
      .sort(SORTS[sortKey])
      .skip(skip)
      .limit(limit)
      .toArray(),
    projects.countDocuments(filter)
  ]);

  res.json({ page, limit, total, pages: Math.ceil(total / limit), items: items.map(decorate) });
}));

// GET /api/projects/category-counts
// Live campaign totals for every category, in one aggregation.
router.get("/category-counts", wrap(async (req, res) => {
  const rows = await getDb().collection("projects").aggregate([
    { $match: { status: "active" } },
    { $group: { _id: "$category", count: { $sum: 1 } } }
  ]).toArray();
  const totals = Object.fromEntries(rows.map((row) => [row._id, row.count]));
  res.json({ counts: Object.fromEntries(CATEGORIES.map((category) => [category, totals[category] || 0])) });
}));

// GET /api/projects/:id   (the campaign page)
// One aggregation returns the campaign, its creator and the counts for the tabs.
router.get("/:id", optionalAuth, wrap(async (req, res) => {
  const id = toObjectId(req.params.id);
  if (!id) return res.status(400).json({ error: "Invalid campaign id" });

  const [doc] = await getDb().collection("projects").aggregate([
    { $match: { _id: id } },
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
    { $addFields: { creator: { $arrayElemAt: ["$creator", 0] } } },
    { $project: { "creator.passwordHash": 0 } },
    { $addFields: {
        creator: {
          id: "$creator._id",
          name: "$creator.name",
          location: "$creator.profile.location",
          projectsCreated: "$creator.stats.projectsCreated",
          projectsBacked: "$creator.stats.projectsBacked"
        },
        counts: {
          faqs: { $size: { $ifNull: ["$faqs", []] } },
          comments: { $ifNull: [{ $arrayElemAt: ["$commentTotal.n", 0] }, 0] },
          updates: { $ifNull: [{ $arrayElemAt: ["$updateTotal.n", 0] }, 0] }
        }
    } },
    // Counts are copied into `counts` first; the temporary lookup arrays are not public API.
    { $project: { commentTotal: 0, updateTotal: 0 } }
  ]).toArray();

  // Drafts are visible only to their creator and to admins. Everyone else gets "not found".
  const isOwnerOrAdmin = req.user && (req.user.role === "admin" || req.user.id === String(doc && doc.creatorId));
  if (!doc || (doc.status === "draft" && !isOwnerOrAdmin)) {
    return res.status(404).json({ error: "Campaign not found" });
  }

  // A backer may only pledge once per campaign, so the detail page needs to know
  // whether the current user already backed it.
  let hasPledged = false;
  if (req.user) {
    const backerId = toObjectId(req.user.id);
    if (backerId) {
      hasPledged = Boolean(
        await getDb().collection("pledges").findOne(
          { projectId: id, backerId },
          { projection: { _id: 1 } }
        )
      );
    }
  }
  res.json({ ...decorate(doc), hasPledged });
}));

// GET /api/projects/:id/comments?page=1&limit=20   (newest first)
router.get("/:id/comments", wrap(async (req, res) => {
  const id = toObjectId(req.params.id);
  if (!id) return res.status(400).json({ error: "Invalid campaign id" });
  const { page, limit, skip } = pageParams(req.query, 20);

  const comments = getDb().collection("comments");
  const [items, total] = await Promise.all([
    comments.aggregate([
      { $match: { projectId: id } },
      { $sort: { createdAt: -1 } },              // served by the comments_by_project index
      { $skip: skip },
      { $limit: limit },
      { $lookup: { from: "users", localField: "userId", foreignField: "_id", as: "user" } },
      { $project: { text: 1, parentId: 1, createdAt: 1, userId: 1, userName: { $arrayElemAt: ["$user.name", 0] } } }
    ]).toArray(),
    comments.countDocuments({ projectId: id })
  ]);
  res.json({ page, limit, total, items });
}));

// GET /api/projects/:id/updates?page=1&limit=10   (newest first)
router.get("/:id/updates", wrap(async (req, res) => {
  const id = toObjectId(req.params.id);
  if (!id) return res.status(400).json({ error: "Invalid campaign id" });
  const { page, limit, skip } = pageParams(req.query, 10);

  const updates = getDb().collection("updates");
  const [items, total] = await Promise.all([
    updates.find({ projectId: id }, { projection: { title: 1, body: 1, createdAt: 1 } })
      .sort({ createdAt: -1 }).skip(skip).limit(limit).toArray(),
    updates.countDocuments({ projectId: id })
  ]);
  res.json({ page, limit, total, items });
}));

module.exports = router;
