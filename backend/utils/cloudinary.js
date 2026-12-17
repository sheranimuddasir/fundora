// Helpers for Cloudinary, the service that stores our images and videos.
// Our database stores only the LINK to each file; the file itself lives on Cloudinary.
const crypto = require("node:crypto");

const cloudName = () => process.env.CLOUDINARY_CLOUD_NAME || "";

const IMAGE_FORMATS = ["jpg", "jpeg", "png", "webp"];
const VIDEO_FORMATS = ["mp4", "mov", "webm"];

function isConfigured() {
  return Boolean(process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET);
}

// Cloudinary's signing rule: sort the parameters by name, join them as name=value
// with "&", add the API secret at the end, and hash with SHA-1 (hex).
// (file, cloud_name, resource_type and api_key are never part of the signed text.)
function signParams(params, apiSecret) {
  const text = Object.keys(params)
    .filter((k) => params[k] !== undefined && params[k] !== null && params[k] !== "")
    .sort()
    .map((k) => k + "=" + params[k])
    .join("&");
  return crypto.createHash("sha1").update(text + apiSecret).digest("hex");
}

// True only for links to files stored in OUR Cloudinary account.
// While no cloud name is configured (early development) any https link is accepted.
function isOurMediaUrl(url) {
  const cloud = cloudName();
  if (!cloud) return true;
  return typeof url === "string" && url.startsWith("https://res.cloudinary.com/" + cloud + "/");
}

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// True only if the link is a file THIS creator uploaded through OUR signature:
//   https://res.cloudinary.com/<cloud>/<image|video>/upload/[v123/]crowdfund/<creatorId>/<name>.<format>
// The resource type must match (an image link in the video field is refused), the folder
// must be the creator's own, and the file format must be on the allowed list.
function isCreatorsFile(url, kind, userId) {
  const cloud = cloudName();
  if (!cloud) return true; // development mode: nothing to compare against
  if (typeof url !== "string") return false;
  const formats = (kind === "image" ? IMAGE_FORMATS : VIDEO_FORMATS).join("|");
  const re = new RegExp(
    "^https://res\\.cloudinary\\.com/" + escapeRegex(cloud) + "/" + kind + "/upload/(?:v\\d+/)?" +
    "crowdfund/" + escapeRegex(String(userId)) + "/[A-Za-z0-9_-]+\\.(?:" + formats + ")$"
  );
  return re.test(url);
}

// Returns a message when the media block contains a file that is not the creator's own
// upload, or null when everything is fine.
function mediaOwnershipError(media, userId) {
  if (!media) return null;
  for (const url of media.images || []) {
    if (!isCreatorsFile(url, "image", userId)) {
      return "Every image must be one you uploaded through the upload form (jpg, png or webp)";
    }
  }
  if (media.videoUrl && !isCreatorsFile(media.videoUrl, "video", userId)) {
    return "The video must be one you uploaded through the upload form (mp4, mov or webm)";
  }
  return null;
}

module.exports = { isConfigured, signParams, isOurMediaUrl, isCreatorsFile, mediaOwnershipError, cloudName, IMAGE_FORMATS, VIDEO_FORMATS };
