// Backing a campaign. This is the most important route of the project:
// a pledge changes THREE collections, and either all of it happens or none of it does.
const express = require("express");
const { ObjectId } = require("mongodb");
const { getDb } = require("../config/db");
const { requireAuth } = require("../middleware/auth");
const { wrap } = require("../middleware/errors");
const { HttpError } = require("../utils/httpError");
const { runInTransaction } = require("../utils/transaction");
const { toObjectId } = require("../utils/ids");
const { pageParams } = require("../utils/paging");

const router = express.Router();

// POST /api/projects/:id/pledges    body: { amount, tierId }   (tierId null = no reward)
router.post("/:id/pledges", requireAuth, wrap(async (req, res) => {
  const projectId = toObjectId(req.params.id);
  if (!projectId) return res.status(400).json({ error: "Invalid campaign id" });

  // 1. Check the input before touching the database.
  const { amount } = req.body;
  const tierId = req.body.tierId === undefined ? null : req.body.tierId;
  if (!Number.isInteger(amount) || amount < 1 || amount > 1000000) {
    return res.status(400).json({ error: "amount must be a whole number from 1 to 1,000,000" });
  }
  if (tierId !== null && (!Number.isInteger(tierId) || tierId < 1)) {
    return res.status(400).json({ error: "tierId must be a positive whole number or null" });
  }

  const db = getDb();
  const backerId = new ObjectId(req.user.id);

  try {
    // 2. The transaction. All reads see one consistent snapshot, and all writes
    //    are committed together or rolled back together.
    const result = await runInTransaction(async (session) => {
      const now = new Date();

      const backer = await db.collection("users").findOne({ _id: backerId }, { projection: { role: 1 }, session });
      if (!backer) throw new HttpError(401, "Your account no longer exists");
      if (backer.role === "admin") throw new HttpError(403, "Admin accounts cannot back campaigns");

      const p = await db.collection("projects").findOne({ _id: projectId }, { session });
      if (!p || p.status === "draft") throw new HttpError(404, "Campaign not found");
      if (p.status !== "active" || p.deadline <= now) throw new HttpError(409, "This campaign is not open for pledges");
      if (p.goal > 0 && p.amountRaised >= p.goal) {
        throw new HttpError(409, "This campaign has already reached its goal and is no longer accepting pledges");
      }
      if (String(p.creatorId) === String(backerId)) throw new HttpError(403, "You cannot back your own campaign");

      const already = await db.collection("pledges").findOne({ projectId, backerId }, { projection: { _id: 1 }, session });
      if (already) throw new HttpError(409, "You have already pledged to this campaign");

      // Campaign totals (and the reward tier counter, if a reward was chosen)
      const update = { $inc: { amountRaised: amount, backersCount: 1 }, $set: { updatedAt: now } };
      const options = { session, returnDocument: "after", projection: { amountRaised: 1, backersCount: 1, goal: 1 } };
      if (tierId !== null) {
        const tier = (p.rewardTiers || []).find((t) => t.tierId === tierId);
        if (!tier) throw new HttpError(400, "That reward tier does not exist");
        if (amount < tier.minPledge) throw new HttpError(400, "The minimum pledge for this tier is " + tier.minPledge);
        if (tier.limit != null && tier.claimed >= tier.limit) throw new HttpError(409, "That reward tier is sold out");
        update.$inc["rewardTiers.$[t].claimed"] = 1;
        options.arrayFilters = [{ "t.tierId": tierId }];
      }

      const updated = await db.collection("projects").findOneAndUpdate(
        {
          _id: projectId,
          status: "active",
          deadline: { $gt: now },
          $expr: { $lt: ["$amountRaised", "$goal"] }
        },
        update,
        options
      );
      if (!updated) throw new HttpError(409, "This campaign is no longer open for pledges");

      // The pledge itself, then the backer's counter
      const inserted = await db.collection("pledges").insertOne({
        projectId, backerId, amount, tierId, status: "pledged",
        paymentRef: "SIM-" + new ObjectId().toString().slice(-8), // payments are simulated in this project
        createdAt: now
      }, { session });
      await db.collection("users").updateOne({ _id: backerId }, { $inc: { "stats.projectsBacked": 1 } }, { session });

      return { pledgeId: inserted.insertedId, amountRaised: updated.amountRaised, backersCount: updated.backersCount, goal: updated.goal };
    });

    res.status(201).json({
      pledgeId: result.pledgeId,
      campaign: {
        amountRaised: result.amountRaised,
        backersCount: result.backersCount,
        percentFunded: Math.round((result.amountRaised / result.goal) * 1000) / 10
      }
    });
  } catch (e) {
    // Two requests from the same backer at the same moment: the unique index stops the second.
    if (e && e.code === 11000) throw new HttpError(409, "You have already pledged to this campaign");
    throw e;
  }
}));

// GET /api/projects/:id/pledges?page=1   the backers list: campaign creator or admin only
router.get("/:id/pledges", requireAuth, wrap(async (req, res) => {
  const projectId = toObjectId(req.params.id);
  if (!projectId) return res.status(400).json({ error: "Invalid campaign id" });
  const { page, limit, skip } = pageParams(req.query, 20);
  const db = getDb();

  const p = await db.collection("projects").findOne({ _id: projectId }, { projection: { creatorId: 1, status: 1 } });
  if (!p) throw new HttpError(404, "Campaign not found");
  const isOwner = String(p.creatorId) === req.user.id;
  if (!isOwner && req.user.role !== "admin") {
    throw p.status === "draft" ? new HttpError(404, "Campaign not found") : new HttpError(403, "Only the creator or an admin can see the backers");
  }

  const pledges = db.collection("pledges");
  const [items, byStatus] = await Promise.all([
    pledges.aggregate([
      { $match: { projectId } },
      { $sort: { createdAt: -1 } },                       // pledges_by_project index
      { $skip: skip },
      { $limit: limit },
      { $lookup: { from: "users", localField: "backerId", foreignField: "_id", as: "backer" } },
      { $project: { amount: 1, tierId: 1, status: 1, createdAt: 1, backerName: { $arrayElemAt: ["$backer.name", 0] } } }
    ]).toArray(),
    pledges.aggregate([
      { $match: { projectId } },
      { $group: { _id: "$status", pledges: { $sum: 1 }, amount: { $sum: "$amount" } } }
    ]).toArray()
  ]);
  const summary = {};
  let total = 0;
  byStatus.forEach((s) => { summary[s._id] = { pledges: s.pledges, amount: s.amount }; total += s.pledges; });
  res.json({ page, limit, total, summary, items });
}));

module.exports = router;
