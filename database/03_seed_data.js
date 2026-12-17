// =====================================================================
// 03_seed_data.js
// Fills crowdfund_db with a realistic, internally consistent dataset:
//   500 users (1 admin, 60 creators, 439 explorers), 150 campaigns,
//   about 20,000 pledges, 1,000 comments, 120 creator updates.
//
// WARNING: this CLEARS users, projects, pledges, comments and updates
// first (including the smoke-test sample), then reloads everything.
//
// Run after 01_schema_setup.js:
//   mongosh "<atlas-connection-string>" --file 03_seed_data.js
//
// The random generator is seeded, so every team member who runs this
// gets exactly the same data and the same report results.
// =====================================================================

const cf = db.getSiblingDB("crowdfund_db");

const N_USERS = 500;
const N_CREATORS = 60;   // user 0 is the admin, users 1..60 are creators, the rest are explorers
const N_COMMENTS = 1000;
const N_UPDATES = 120;
const STATUS_PLAN = { draft: 10, active: 60, funded: 45, failed: 35 }; // 150 campaigns

// ---------- deterministic random helpers ----------
function mulberry32(a) {
  return function () {
    var t = a += 0x6D2B79F5;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(2026);
const randInt = function (lo, hi) { return lo + Math.floor(rand() * (hi - lo + 1)); };
const pick = function (arr) { return arr[Math.floor(rand() * arr.length)]; };
function shuffled(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const t = a[i]; a[i] = a[j]; a[j] = t;
  }
  return a;
}
const DAY = 24 * 60 * 60 * 1000;
const now = new Date();
const daysAgo = function (n) { return new Date(now.getTime() - n * DAY); };
const daysAhead = function (n) { return new Date(now.getTime() + n * DAY); };
const between = function (start, end) {
  return new Date(start.getTime() + rand() * (end.getTime() - start.getTime()));
};

// ---------- word lists ----------
const FIRST = ["Ayesha", "Bilal", "Hira", "Usman", "Sana", "Hamza", "Fatima", "Ali", "Zainab", "Omar",
  "Maryam", "Hassan", "Noor", "Saad", "Iqra", "Danish", "Amna", "Farhan", "Laiba", "Talha",
  "Sara", "Imran", "Mehwish", "Kamran", "Rabia", "Asad", "Nimra", "Waqas", "Hafsa", "Zubair"];
const LAST = ["Khan", "Ahmed", "Malik", "Baloch", "Siddiqui", "Raza", "Sheikh", "Qureshi", "Butt", "Mirza",
  "Chaudhry", "Hussain", "Ansari", "Farooq", "Javed", "Iqbal", "Rehman", "Shah", "Abbasi", "Naqvi",
  "Gill", "Lodhi", "Durrani", "Kakar", "Achakzai", "Jamali", "Rind", "Bugti", "Mengal", "Zehri"];
const PLACES = [
  { city: "Quetta", country: "Pakistan" }, { city: "Karachi", country: "Pakistan" },
  { city: "Lahore", country: "Pakistan" }, { city: "Islamabad", country: "Pakistan" },
  { city: "Dubai", country: "UAE" }, { city: "London", country: "United Kingdom" },
  { city: "New York", country: "United States" }, { city: "Toronto", country: "Canada" }
];
const CATEGORIES = ["Art", "Comics", "Crafts", "Dance", "Design", "Fashion", "Film", "Food",
  "Games", "Journalism", "Music", "Photography", "Publishing", "Technology", "Theater"];
const NOUNS = {
  Art: ["Mural", "Sculpture", "Gallery", "Print Series"],
  Comics: ["Graphic Novel", "Comic Anthology", "Manga Volume"],
  Crafts: ["Pottery Set", "Weaving Kit", "Woodwork Studio"],
  Dance: ["Dance Troupe", "Festival", "Workshop Series"],
  Design: ["Backpack", "Desk Lamp", "Notebook", "Chair"],
  Fashion: ["Jacket", "Sneaker", "Scarf Collection"],
  Film: ["Short Film", "Documentary", "Animated Feature"],
  Food: ["Spice Blend", "Cookbook", "Coffee Roastery"],
  Games: ["Board Game", "Card Game", "Puzzle Box"],
  Journalism: ["Podcast", "Investigative Report", "Newsletter"],
  Music: ["Album", "Concert Tour", "Instrument"],
  Photography: ["Photo Book", "Exhibition", "Camera Strap"],
  Publishing: ["Poetry Book", "Children's Book", "Magazine"],
  Technology: ["Solar Charger", "Smart Lamp", "Keyboard", "Drone"],
  Theater: ["Stage Play", "Musical", "Puppet Show"]
};
const ADJ = ["Compact", "Modern", "Handmade", "Smart", "Eco", "Classic", "Portable", "Community", "Open", "Bold"];
const AUDIENCES = ["students", "travellers", "families", "creators", "small businesses", "local communities"];
const TIER_NAMES = ["Supporter", "Early Bird", "Standard", "Deluxe"];
const STORY_SECTIONS = [
  ["Do more, with less", "We built this project to solve a problem we kept running into ourselves."],
  ["Features", "Durable materials, a simple design, and a focus on everyday use."],
  ["Gear you can trust", "Every prototype was tested for months before we opened the campaign."],
  ["Approximate schedule", "Production starts after the campaign ends, with delivery to backers soon after."]
];
const FAQ_POOL = [
  ["When will rewards ship?", "We expect to ship within six months of the campaign ending."],
  ["Do you ship internationally?", "Yes, shipping costs are calculated at the end of the campaign."],
  ["Can I change my pledge?", "Yes, until the campaign deadline."],
  ["What happens if the goal is not reached?", "You are not charged unless the campaign reaches its goal."]
];
const COMMENT_POOL = [
  "Looks great, backed it today!", "How long will shipping take?", "Love the design.",
  "Is there a smaller option?", "Congratulations on the launch.", "Can you share more photos?",
  "Will you ship to my country?", "This is exactly what I was looking for.",
  "Great update, thanks for the details.", "Any plans for a second edition?",
  "Just pledged, good luck.", "What materials are used?"
];
const UPDATE_POOL = [
  "Prototype photos are live", "Thank you, we passed 50% funding", "Shipping details announced",
  "Behind the scenes of production", "New stretch goal added", "Answering your questions"
];

// ---------- 0. clear old data ----------
["users", "projects", "pledges", "comments", "updates"].forEach(function (c) {
  cf.getCollection(c).deleteMany({});
});
print("Cleared old data.");

// ---------- 1. users ----------
const users = [];
for (let i = 0; i < N_USERS; i++) {
  const first = FIRST[i % FIRST.length];
  const last = LAST[Math.floor(i / FIRST.length) % LAST.length];
  const place = pick(PLACES);
  users.push({
    _id: new ObjectId(),
    name: first + " " + last,
    email: (first + "." + last + i + "@example.com").toLowerCase(),
    passwordHash: "<bcrypt hash>",
    role: i === 0 ? "admin" : (i <= N_CREATORS ? "creator" : "explorer"),
    profile: { bio: (i === 0 ? "Platform administrator" : (i <= N_CREATORS ? "Creator" : "Explorer")) + " based in " + place.city + ".", location: place.city + ", " + place.country, avatarUrl: null },
    stats: { projectsCreated: 0, projectsBacked: 0 },
    createdAt: daysAgo(randInt(300, 900))
  });
}
const creatorPool = users.filter(function (u) { return u.role === "creator"; });
const createdCount = {};
const backedCount = {};

// ---------- 2. projects and pledges ----------
const projects = [];
const pledges = [];
let pledgeCounter = 0;
let projectIndex = 0;

Object.keys(STATUS_PLAN).forEach(function (status) {
  for (let n = 0; n < STATUS_PLAN[status]; n++) {
    projectIndex++;
    const creator = pick(creatorPool);
    createdCount[creator._id] = (createdCount[creator._id] || 0) + 1;
    const category = pick(CATEGORIES);
    const adj = pick(ADJ);
    const noun = pick(NOUNS[category]);

    // reward tiers
    const k = randInt(2, 4);
    const mins = shuffled([5, 10, 25, 50, 75, 100, 150, 250, 500]).slice(0, k).sort(function (a, b) { return a - b; });
    const tiers = mins.map(function (m, j) {
      return {
        tierId: j + 1,
        title: TIER_NAMES[j],
        description: "Reward level " + (j + 1) + " for backers who pledge " + m + " or more.",
        minPledge: m,
        limit: rand() < 0.4 ? randInt(30, 120) : null,
        claimed: 0,
        estimatedDelivery: daysAhead(randInt(90, 300))
      };
    });

    // budget breakdown (sums to 100)
    const making = randInt(55, 70);
    const taxes = randInt(10, 20);

    // timeline
    let launchedAt = null, deadline;
    if (status === "draft") {
      deadline = daysAhead(randInt(30, 60));
    } else if (status === "active") {
      launchedAt = daysAgo(randInt(1, 20));
      deadline = daysAhead(randInt(3, 40));
    } else {
      launchedAt = daysAgo(randInt(60, 300));
      deadline = new Date(launchedAt.getTime() + randInt(30, 45) * DAY);
    }

    const project = {
      _id: new ObjectId(),
      creatorId: creator._id,
      collaborators: rand() < 0.3 ? [{ userId: pick(users)._id, role: "Collaborator" }] : [],
      title: adj + " " + noun,
      subtitle: "A " + adj.toLowerCase() + " " + noun.toLowerCase() + " project for " + pick(AUDIENCES) + ".",
      category: category,
      location: pick(PLACES),
      goal: 1,
      currency: "USD",
      amountRaised: 0,
      backersCount: 0,
      deadline: deadline,
      status: status,
      media: {
        coverImageUrl: "https://res.cloudinary.com/crowdfund-demo/image/upload/p" + projectIndex + ".jpg",
        videoUrl: rand() < 0.5 ? "https://res.cloudinary.com/crowdfund-demo/video/upload/p" + projectIndex + ".mp4" : null
      },
      budget: [
        { label: "Making", percent: making },
        { label: "Taxes & Fees", percent: taxes },
        { label: "Fulfilling", percent: 100 - making - taxes }
      ],
      story: STORY_SECTIONS.slice(0, randInt(3, 4)).map(function (s) { return { heading: s[0], body: s[1] }; }),
      risks: "Manufacturing or shipping delays could affect delivery dates.",
      rewardTiers: tiers,
      faqs: shuffled(FAQ_POOL).slice(0, randInt(2, 4)).map(function (f) { return { question: f[0], answer: f[1] }; }),
      badges: { projectWeLove: false },
      createdAt: launchedAt ? new Date(launchedAt.getTime() - 5 * DAY) : daysAgo(randInt(1, 10)),
      updatedAt: now
    };
    if (launchedAt) project.launchedAt = launchedAt;

    // pledges (one per backer per campaign)
    let total = 0, count = 0;
    if (status !== "draft") {
      const candidates = shuffled(users.filter(function (u) { return String(u._id) !== String(creator._id) && u.role !== "admin"; }));
      const nPledges = randInt(50, 250);
      const end = status === "active" ? now : deadline;
      const pledgeStatus = status === "active" ? "pledged" : (status === "funded" ? "collected" : "cancelled");
      for (let b = 0; b < nPledges; b++) {
        const backer = candidates[b];
        let tier = rand() < 0.15 ? null : pick(tiers);
        if (tier && tier.limit !== null && tier.claimed >= tier.limit) tier = null;
        let amount;
        if (tier) {
          tier.claimed++;
          amount = tier.minPledge + (rand() < 0.3 ? randInt(1, 5) * 5 : 0);
        } else {
          amount = randInt(1, 40);
        }
        pledgeCounter++;
        pledges.push({
          _id: new ObjectId(),
          projectId: project._id,
          backerId: backer._id,
          amount: amount,
          tierId: tier ? tier.tierId : null,
          status: pledgeStatus,
          paymentRef: "SIM-" + String(pledgeCounter).padStart(6, "0"),
          createdAt: between(launchedAt, end)
        });
        backedCount[backer._id] = (backedCount[backer._id] || 0) + 1;
        total += amount;
        count++;
      }
    }

    // goal is chosen from the total so the outcome matches the status
    if (status === "draft") project.goal = pick([2000, 5000, 10000, 25000]);
    else if (status === "funded") project.goal = Math.max(1, Math.floor(total * (0.5 + rand() * 0.45)));
    else if (status === "failed") project.goal = Math.ceil(total * (1.3 + rand() * 3));
    else project.goal = Math.ceil(total * (0.6 + rand() * 3.4));
    project.amountRaised = total;
    project.backersCount = count;
    projects.push(project);
  }
});

// ---------- 3. comments (some are replies) and updates ----------
const live = projects.filter(function (p) { return p.status !== "draft"; });
const comments = [];
const commentsByProject = {};
for (let i = 0; i < N_COMMENTS; i++) {
  const p = pick(live);
  const end = p.status === "active" ? now : p.deadline;
  const list = commentsByProject[p._id] = commentsByProject[p._id] || [];
  let parent = null;
  let createdAt = between(p.launchedAt, end);
  if (rand() < 0.15 && list.length > 0) {
    parent = pick(list);
    createdAt = new Date(Math.min(parent.createdAt.getTime() + randInt(1, 48) * 3600000, now.getTime()));
  }
  const c = {
    _id: new ObjectId(),
    projectId: p._id,
    userId: pick(users)._id,
    parentId: parent ? parent._id : null,
    text: pick(COMMENT_POOL),
    createdAt: createdAt
  };
  list.push(c);
  comments.push(c);
}

const updates = [];
for (let i = 0; i < N_UPDATES; i++) {
  const p = pick(live);
  const end = p.status === "active" ? now : p.deadline;
  updates.push({
    _id: new ObjectId(),
    projectId: p._id,
    authorId: p.creatorId,
    title: pick(UPDATE_POOL),
    body: "A short progress note from the creator of " + p.title + ".",
    createdAt: between(p.launchedAt, end)
  });
}

// ---------- 4. user counters ----------
users.forEach(function (u) {
  u.stats.projectsCreated = createdCount[u._id] || 0;
  u.stats.projectsBacked = backedCount[u._id] || 0;
});

// ---------- 5. insert ----------
function insertInBatches(coll, docs, size) {
  for (let i = 0; i < docs.length; i += size) {
    coll.insertMany(docs.slice(i, i + size), { ordered: false });
  }
}
insertInBatches(cf.users, users, 500);
insertInBatches(cf.projects, projects, 150);
insertInBatches(cf.pledges, pledges, 1000);
insertInBatches(cf.comments, comments, 500);
insertInBatches(cf.updates, updates, 500);

// ---------- 6. summary ----------
print("\n=== Seed complete ===");
["users", "projects", "pledges", "comments", "updates"].forEach(function (c) {
  print(c + ": " + cf.getCollection(c).countDocuments({}));
});
print("\nProjects by status:");
cf.projects.aggregate([{ $group: { _id: "$status", n: { $sum: 1 } } }, { $sort: { _id: 1 } }])
  .forEach(function (r) { print("  " + r._id + ": " + r.n); });
print("\nUsers by role:");
cf.users.aggregate([{ $group: { _id: "$role", n: { $sum: 1 } } }, { $sort: { _id: 1 } }])
  .forEach(function (r) { print("  " + r._id + ": " + r.n); });
