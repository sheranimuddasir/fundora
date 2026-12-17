// Checks campaign data sent by creators. Only the fields listed in a whitelist are
// accepted, so a request can never set things like amountRaised, status or creatorId.
const { CATEGORIES, MEDIA_LIMITS } = require("../config/constants");
const { isOurMediaUrl } = require("./cloudinary");

const CURRENCIES = ["USD", "EUR", "GBP", "PKR"];

const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const text = (v, min, max) => typeof v === "string" && v.trim().length >= min && v.trim().length <= max;
const isHttps = (v) => typeof v === "string" && v.length <= 500 && /^https:\/\/\S+$/.test(v);

// Every rule returns { value } when the input is fine, or { error } when it is not.
const RULES = {
  title: (v) => text(v, 3, 120) ? { value: v.trim() } : { error: "title must be 3 to 120 characters" },
  subtitle: (v) => text(v, 0, 300) ? { value: v.trim() } : { error: "subtitle must be at most 300 characters" },
  category: (v) => CATEGORIES.includes(v) ? { value: v } : { error: "category must be one of: " + CATEGORIES.join(", ") },
  goal: (v) => Number.isInteger(v) && v >= 1 && v <= 10000000
    ? { value: v } : { error: "goal must be a whole number from 1 to 10,000,000" },
  currency: (v) => CURRENCIES.includes(v) ? { value: v } : { error: "currency must be one of: " + CURRENCIES.join(", ") },
  risks: (v) => text(v, 0, 3000) ? { value: v.trim() } : { error: "risks must be at most 3000 characters" },

  location: (v) => {
    if (!isObject(v)) return { error: "location must be an object like { city, country }" };
    const out = {};
    for (const k of ["city", "country"]) {
      if (v[k] === undefined) continue;
      if (!text(v[k], 1, 80)) return { error: "location." + k + " must be 1 to 80 characters" };
      out[k] = v[k].trim();
    }
    return { value: out };
  },

  // media: { images: [up to 4 links], videoUrl: one link or null }
  // coverImageUrl is derived from the first image. For older clients, sending only
  // coverImageUrl is treated as a list with one image.
  media: (v) => {
    if (!isObject(v)) return { error: "media must be an object like { images: [...], videoUrl }" };
    const unknown = Object.keys(v).filter((k) => !["images", "coverImageUrl", "videoUrl"].includes(k));
    if (unknown.length) return { error: "media can only contain images and videoUrl (not: " + unknown.join(", ") + ")" };

    let images = [];
    if (v.images !== undefined) {
      if (!Array.isArray(v.images)) return { error: "media.images must be a list of image links" };
      if (v.images.length > MEDIA_LIMITS.maxImages) {
        return { error: "A campaign can have at most " + MEDIA_LIMITS.maxImages + " images (you sent " + v.images.length + ")" };
      }
      images = v.images;
      if (v.coverImageUrl !== undefined && v.coverImageUrl !== null && v.coverImageUrl !== images[0]) {
        return { error: "media.coverImageUrl is set automatically from the first image, leave it out" };
      }
    } else if (v.coverImageUrl !== undefined && v.coverImageUrl !== null) {
      images = [v.coverImageUrl];
    }

    for (let i = 0; i < images.length; i++) {
      if (!isHttps(images[i])) return { error: "media.images[" + i + "] must be an https:// link" };
      if (!isOurMediaUrl(images[i])) return { error: "media.images[" + i + "] must be a file uploaded to our Cloudinary account" };
    }
    if (new Set(images).size !== images.length) return { error: "The same image was added more than once" };

    let videoUrl = null;
    if (v.videoUrl !== undefined && v.videoUrl !== null) {
      if (!isHttps(v.videoUrl)) return { error: "Only one video is allowed: media.videoUrl must be a single https:// link or null" };
      if (!isOurMediaUrl(v.videoUrl)) return { error: "media.videoUrl must be a file uploaded to our Cloudinary account" };
      videoUrl = v.videoUrl;
    }
    return { value: { images, coverImageUrl: images[0] || null, videoUrl } };
  },

  budget: (v) => {
    if (!Array.isArray(v) || v.length < 1 || v.length > 8) return { error: "budget must be a list of 1 to 8 items" };
    let sum = 0;
    const out = [];
    for (let i = 0; i < v.length; i++) {
      const b = v[i];
      if (!isObject(b) || !text(b.label, 1, 40) || !Number.isInteger(b.percent) || b.percent < 0 || b.percent > 100) {
        return { error: "budget item " + (i + 1) + " needs a label and a whole-number percent from 0 to 100" };
      }
      sum += b.percent;
      out.push({ label: b.label.trim(), percent: b.percent });
    }
    if (sum !== 100) return { error: "budget percentages must add up to 100 (they add up to " + sum + ")" };
    return { value: out };
  },

  story: (v) => {
    if (!Array.isArray(v) || v.length < 1 || v.length > 20) return { error: "story must be a list of 1 to 20 sections" };
    const out = [];
    for (let i = 0; i < v.length; i++) {
      const s = v[i];
      if (!isObject(s) || !text(s.heading, 1, 100) || !text(s.body, 1, 5000)) {
        return { error: "story section " + (i + 1) + " needs a heading (up to 100) and a body (up to 5000 characters)" };
      }
      out.push({ heading: s.heading.trim(), body: s.body.trim() });
    }
    return { value: out };
  },

  rewardTiers: (v) => {
    if (!Array.isArray(v) || v.length < 1 || v.length > 10) return { error: "rewardTiers must be a list of 1 to 10 tiers" };
    const out = [];
    for (let i = 0; i < v.length; i++) {
      const t = v[i];
      const where = "reward tier " + (i + 1);
      if (!isObject(t) || !text(t.title, 1, 60)) return { error: where + " needs a title (up to 60 characters)" };
      if (!Number.isInteger(t.minPledge) || t.minPledge < 1 || t.minPledge > 100000) return { error: where + ": minPledge must be a whole number from 1 to 100000" };
      if (t.limit !== undefined && t.limit !== null && (!Number.isInteger(t.limit) || t.limit < 1 || t.limit > 100000)) {
        return { error: where + ": limit must be null or a whole number from 1 to 100000" };
      }
      if (t.description !== undefined && !text(t.description, 0, 500)) return { error: where + ": description must be at most 500 characters" };
      const tier = {
        tierId: i + 1,                       // numbered by the server
        title: t.title.trim(),
        description: (t.description || "").trim(),
        minPledge: t.minPledge,
        limit: t.limit === undefined ? null : t.limit,
        claimed: 0                           // always starts at zero, never taken from the request
      };
      if (t.estimatedDelivery !== undefined) {
        const d = new Date(t.estimatedDelivery);
        if (isNaN(d.getTime())) return { error: where + ": estimatedDelivery is not a valid date" };
        tier.estimatedDelivery = d;
      }
      out.push(tier);
    }
    return { value: out };
  },

  faqs: (v) => {
    if (!Array.isArray(v) || v.length > 20) return { error: "faqs must be a list of at most 20 items" };
    const out = [];
    for (let i = 0; i < v.length; i++) {
      const f = v[i];
      if (!isObject(f) || !text(f.question, 1, 200) || !text(f.answer, 1, 2000)) {
        return { error: "faq " + (i + 1) + " needs a question (up to 200) and an answer (up to 2000 characters)" };
      }
      out.push({ question: f.question.trim(), answer: f.answer.trim() });
    }
    return { value: out };
  }
};

// What a creator may set while the campaign is a draft, and what may still change after launch.
const DRAFT_FIELDS = ["title", "subtitle", "category", "goal", "currency", "location", "media", "budget", "story", "risks", "rewardTiers", "faqs"];
const LIVE_FIELDS = ["subtitle", "location", "media", "story", "risks", "faqs"];

// Returns { value, errors }. Unknown fields are rejected, not silently ignored.
function validateFields(body, allowed, required = []) {
  if (!isObject(body)) return { value: {}, errors: ["The request body must be a JSON object"] };
  const errors = [];
  const value = {};

  const unknown = Object.keys(body).filter((k) => !allowed.includes(k));
  if (unknown.length) errors.push("These fields cannot be set here: " + unknown.join(", "));
  for (const key of required) {
    if (body[key] === undefined) errors.push(key + " is required");
  }
  for (const key of allowed) {
    if (body[key] === undefined) continue;
    const r = RULES[key](body[key]);
    if (r.error) errors.push(r.error); else value[key] = r.value;
  }
  return { value, errors };
}

// What a draft still needs before it may go live.
function launchReadiness(p) {
  const missing = [];
  if (!p.media || !p.media.coverImageUrl) missing.push("a cover image link (media.coverImageUrl)");
  if (!p.story || p.story.length < 1) missing.push("at least one story section");
  if (!p.rewardTiers || p.rewardTiers.length < 1) missing.push("at least one reward tier");
  return missing;
}

module.exports = { validateFields, launchReadiness, DRAFT_FIELDS, LIVE_FIELDS, isText: text };
