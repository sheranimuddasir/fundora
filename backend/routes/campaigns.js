// What a CREATOR does with their own campaigns: create a draft, edit it, launch it,
// delete a draft, and post updates. Every route checks that the campaign belongs to
// the logged-in user.
const express = require("express");
const { ObjectId } = require("mongodb");
const { getDb } = require("../config/db");
const { requireAuth, requireRole } = require("../middleware/auth");
const { wrap } = require("../middleware/errors");
const { HttpError } = require("../utils/httpError");
const { runInTransaction } = require("../utils/transaction");
const { toObjectId } = require("../utils/ids");
const { validateFields, launchReadiness, isText, DRAFT_FIELDS, LIVE_FIELDS } = require("../utils/validate");
const { mediaOwnershipError } = require("../utils/cloudinary");

const router = express.Router();
const DAY = 24 * 60 * 60 * 1000;

function campaignId(req) {
  const id = toObjectId(req.params.id);
  if (!id) throw new HttpError(400, "Invalid campaign id");
  return id;
}

// Loads a campaign and makes sure the logged-in user owns it.
// Drafts of other people answer "not found" so their existence is not revealed.
async function loadOwnedProject(req, id, projection) {
  const p = await getDb().collection("projects").findOne(
    { _id: id },
    projection ? { projection: { ...projection, creatorId: 1, status: 1 } } : {}
  );
  if (!p) throw new HttpError(404, "Campaign not found");
  if (String(p.creatorId) !== req.user.id) {
    throw p.status === "draft" ? new HttpError(404, "Campaign not found") : new HttpError(403, "Only the creator can do this");
  }
  return p;
}

// POST /api/projects   (creators only) creates a DRAFT
router.post("/", requireAuth, requireRole("creator"), wrap(async (req, res) => {
  const { value, errors } = validateFields(req.body, DRAFT_FIELDS, ["title", "category", "goal"]);
  if (errors.length) return res.status(400).json({ error: "Invalid campaign data", details: errors });
  const mediaProblem = mediaOwnershipError(value.media, req.user.id); // files must be the creator's own uploads
  if (mediaProblem) return res.status(400).json({ error: "Invalid campaign data", details: [mediaProblem] });

  const db = getDb();
  const creatorId = new ObjectId(req.user.id);
  const now = new Date();

  const doc = {
    collaborators: [],
    currency: "USD",
    media: { coverImageUrl: null, videoUrl: null },
    budget: [],
    story: [],
    rewardTiers: [],
    faqs: [],
    ...value,                                   // what the creator sent (already checked)
    creatorId,                                  // the fields below are set by the SERVER and always win
    amountRaised: 0,
    backersCount: 0,
    deadline: new Date(now.getTime() + 30 * DAY), // placeholder, replaced when the campaign launches
    status: "draft",
    badges: { projectWeLove: false },
    createdAt: now,
    updatedAt: now
  };

  // Two writes that must succeed together: the campaign and the creator's counter.
  const id = await runInTransaction(async (session) => {
    const r = await db.collection("projects").insertOne(doc, { session });
    await db.collection("users").updateOne({ _id: creatorId }, { $inc: { "stats.projectsCreated": 1 } }, { session });
    return r.insertedId;
  });
  res.status(201).json({ id, status: "draft" });
}));

// PATCH /api/projects/:id   edit. Drafts: all fields. Live campaigns: only a few.
router.patch("/:id", requireAuth, wrap(async (req, res) => {
  const id = campaignId(req);
  const p = await loadOwnedProject(req, id, {});
  if (p.status !== "draft" && p.status !== "active") {
    throw new HttpError(409, "A finished campaign can no longer be edited");
  }

  const allowed = p.status === "draft" ? DRAFT_FIELDS : LIVE_FIELDS;
  const { value, errors } = validateFields(req.body, allowed);
  if (errors.length) {
    const hint = p.status === "active" ? " (after launch only these can change: " + LIVE_FIELDS.join(", ") + ")" : "";
    return res.status(400).json({ error: "Invalid campaign data" + hint, details: errors });
  }
  if (Object.keys(value).length === 0) return res.status(400).json({ error: "Nothing to update" });
  const mediaProblem = mediaOwnershipError(value.media, req.user.id); // files must be the creator's own uploads
  if (mediaProblem) return res.status(400).json({ error: "Invalid campaign data", details: [mediaProblem] });

  // The filter repeats the owner and status checks so the update itself stays safe
  // even if something changed since we loaded the campaign a moment ago.
  const r = await getDb().collection("projects").updateOne(
    { _id: id, creatorId: new ObjectId(req.user.id), status: p.status },
    { $set: { ...value, updatedAt: new Date() } }
  );
  if (r.matchedCount === 0) throw new HttpError(409, "The campaign changed while you were editing, please reload and try again");
  res.json({ updated: Object.keys(value) });
}));

// POST /api/projects/:id/launch   body: { durationDays }  (1 to 60, default 30)
router.post("/:id/launch", requireAuth, wrap(async (req, res) => {
  const id = campaignId(req);
  const days = req.body.durationDays === undefined ? 30 : req.body.durationDays;
  if (!Number.isInteger(days) || days < 1 || days > 60) {
    return res.status(400).json({ error: "durationDays must be a whole number from 1 to 60" });
  }

  const p = await loadOwnedProject(req, id);
  if (p.status !== "draft") throw new HttpError(409, "Only drafts can be launched");
  const missing = launchReadiness(p);
  if (missing.length) return res.status(400).json({ error: "The campaign is not ready to launch", details: missing });

  const now = new Date();
  const deadline = new Date(now.getTime() + days * DAY);
  const r = await getDb().collection("projects").updateOne(
    { _id: id, creatorId: new ObjectId(req.user.id), status: "draft" },
    { $set: { status: "active", launchedAt: now, deadline, updatedAt: now } }
  );
  if (r.matchedCount === 0) throw new HttpError(409, "The campaign changed, please reload and try again");
  res.json({ status: "active", launchedAt: now, deadline });
}));

// DELETE /api/projects/:id   only your own DRAFTS can be deleted
router.delete("/:id", requireAuth, wrap(async (req, res) => {
  const id = campaignId(req);
  const p = await loadOwnedProject(req, id, {});
  if (p.status !== "draft") throw new HttpError(409, "Only drafts can be deleted. Launched campaigns stay on record");

  const db = getDb();
  const creatorId = new ObjectId(req.user.id);
  await runInTransaction(async (session) => {
    const r = await db.collection("projects").deleteOne({ _id: id, creatorId, status: "draft" }, { session });
    if (r.deletedCount === 0) throw new HttpError(409, "The campaign changed, please reload and try again");
    await db.collection("users").updateOne({ _id: creatorId }, { $inc: { "stats.projectsCreated": -1 } }, { session });
  });
  res.json({ deleted: true });
}));

// POST /api/projects/:id/updates   body: { title, body }   (creator only)
router.post("/:id/updates", requireAuth, wrap(async (req, res) => {
  const id = campaignId(req);
  const { title, body } = req.body;
  if (!isText(title, 1, 150)) return res.status(400).json({ error: "title must be 1 to 150 characters" });
  if (!isText(body, 1, 10000)) return res.status(400).json({ error: "body must be 1 to 10000 characters" });

  const p = await loadOwnedProject(req, id, {});
  if (p.status === "draft") throw new HttpError(409, "Launch the campaign before posting updates");

  const doc = { projectId: id, authorId: new ObjectId(req.user.id), title: title.trim(), body: body.trim(), createdAt: new Date() };
  const r = await getDb().collection("updates").insertOne(doc);
  res.status(201).json({ id: r.insertedId });
}));

module.exports = router;
