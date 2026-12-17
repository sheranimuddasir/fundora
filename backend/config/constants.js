// Values shared by several files. Same category list as the validator in 01_schema_setup.js.
const CATEGORIES = [
  "Art", "Comics", "Crafts", "Dance", "Design", "Fashion", "Film", "Food",
  "Games", "Journalism", "Music", "Photography", "Publishing", "Technology",
  "Theater"
];

// The media rules of the platform. Change a number here and every check follows.
const MEDIA_LIMITS = {
  maxImages: 4,            // images per campaign
  maxVideos: 1,            // a single video per campaign (the field media.videoUrl holds one link)
  maxVideoSeconds: 15,     // longer videos are cut to this length by Cloudinary
  signaturesPerHour: 12    // upload signatures one creator may request per hour
};

module.exports = { CATEGORIES, MEDIA_LIMITS };
