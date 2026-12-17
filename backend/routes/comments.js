// Writing comments (reading them is in routes/projects.js).
const express = require("express");
const { ObjectId } = require("mongodb");
const { getDb } = require("../config/db");
const { requireAuth } = require("../middleware/auth");
const { wrap } = require("../middleware/errors");
const { HttpError } = require("../utils/httpError");
const { toObjectId } = require("../utils/ids");
const { isText } = require("../utils/validate");

const router = express.Router();

// POST /api/projects/:id/comments    body: { text, parentId? }   (any logged-in user)
router.post("/:id/comments", requireAuth, wrap(async (req, res) => {
  const projectId = toObjectId(req.params.id);
  if (!projectId) return res.status(400).json({ error: "Invalid campaign id" });
  if (!isText(req.body.text, 1, 2000)) return res.status(400).json({ error: "text must be 1 to 2000 characters" });

  const db = getDb();
  const campaign = await db.collection("projects").findOne({ _id: projectId, status: { $ne: "draft" } }, { projection: { _id: 1 } });
  if (!campaign) throw new HttpError(404, "Campaign not found");

  // A reply must point to a comment on the SAME campaign.
  let parentId = null;
  if (req.body.parentId !== undefined && req.body.parentId !== null) {
    parentId = toObjectId(req.body.parentId);
    if (!parentId) return res.status(400).json({ error: "Invalid parentId" });
    const parent = await db.collection("comments").findOne({ _id: parentId, projectId }, { projection: { _id: 1 } });
    if (!parent) return res.status(400).json({ error: "The comment you are replying to was not found on this campaign" });
  }

  const doc = { projectId, userId: new ObjectId(req.user.id), parentId, text: req.body.text.trim(), createdAt: new Date() };
  const r = await db.collection("comments").insertOne(doc);
  res.status(201).json({ id: r.insertedId });
}));

module.exports = router;
