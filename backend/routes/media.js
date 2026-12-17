// Uploading images and videos.
//
// The file NEVER passes through our server. The flow is:
//   1. The browser asks us for a signature:  POST /api/media/signature
//   2. The browser uploads the file straight to Cloudinary using that signature.
//   3. Cloudinary answers with the file's link (secure_url).
//   4. The browser saves that link in the campaign:  PATCH /api/projects/:id { media: {...} }
// Our API secret stays on the server; the signature proves to Cloudinary that
// we approved this upload, and it expires after one hour.
//
// The media limits (see MEDIA_LIMITS in config/constants.js):
//   - at most 4 images and 1 video per campaign   -> checked when the links are saved
//   - videos are at most 15 seconds               -> the signature includes du_15, so Cloudinary
//                                                    cuts longer videos; the browser cannot remove it
//   - each creator may ask for a limited number of signatures per hour
const express = require("express");
const { requireAuth, requireRole } = require("../middleware/auth");
const { wrap } = require("../middleware/errors");
const { HttpError } = require("../utils/httpError");
const { isConfigured, signParams, cloudName } = require("../utils/cloudinary");
const { allow } = require("../utils/rateLimit");
const { MEDIA_LIMITS } = require("../config/constants");

const router = express.Router();

// GET /api/media/limits   (public) so the frontend can show the rules to creators
router.get("/limits", (req, res) => {
  res.json({
    maxImages: MEDIA_LIMITS.maxImages,
    maxVideos: MEDIA_LIMITS.maxVideos,
    maxVideoSeconds: MEDIA_LIMITS.maxVideoSeconds,
    imageFormats: ["jpg", "png", "webp"],
    videoFormats: ["mp4", "mov", "webm"]
  });
});

// POST /api/media/signature   body: { type: "image" | "video" }   (creators only)
router.post("/signature", requireAuth, requireRole("creator"), wrap(async (req, res) => {
  if (!isConfigured()) throw new HttpError(503, "Media uploads are not configured on the server yet");
  const type = req.body.type;
  if (type !== "image" && type !== "video") {
    return res.status(400).json({ error: 'type must be "image" or "video"' });
  }
  if (!allow("sign:" + req.user.id, MEDIA_LIMITS.signaturesPerHour, 60 * 60 * 1000)) {
    throw new HttpError(429, "Too many upload requests. Please try again in a while");
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const folder = "crowdfund/" + req.user.id; // every file is stored under its creator's folder
  const params = { folder, timestamp };
  // Videos are cut to the maximum length by Cloudinary while storing them. Because this value
  // is part of the signed text, the browser cannot change or drop it.
  if (type === "video") params.transformation = "du_" + MEDIA_LIMITS.maxVideoSeconds;

  const response = {
    uploadUrl: "https://api.cloudinary.com/v1_1/" + cloudName() + "/" + type + "/upload",
    apiKey: process.env.CLOUDINARY_API_KEY, // the key is not secret; the API secret is never sent
    timestamp,
    folder,
    signature: signParams(params, process.env.CLOUDINARY_API_SECRET)
  };
  if (params.transformation) response.transformation = params.transformation;
  res.json(response);
}));

module.exports = router;
