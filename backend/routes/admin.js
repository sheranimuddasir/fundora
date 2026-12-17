// Admin-only actions.
const express = require("express");
const { requireAuth, requireRole } = require("../middleware/auth");
const { wrap } = require("../middleware/errors");
const { finalizeExpiredCampaigns } = require("../services/finalizer");

const router = express.Router();
router.use(requireAuth, requireRole("admin")); // every route in this file is admin-only

// POST /api/admin/finalize   finalize every campaign whose deadline has passed
router.post("/finalize", wrap(async (req, res) => {
  const results = await finalizeExpiredCampaigns();
  res.json({ finalized: results.length, results });
}));

module.exports = router;
