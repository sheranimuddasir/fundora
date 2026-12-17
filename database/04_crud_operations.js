// =====================================================================
// 04_crud_operations.js
// Demonstrates Create, Read, Update and Delete on crowdfund_db.
// Run after 03_seed_data.js:
//   mongosh "<atlas-connection-string>" --file 04_crud_operations.js
//
// It creates its own demo documents (fixed _ids) and removes them at
// the end, so the seeded data is left as it was, with one exception:
// UPDATE 6 sets the "Project We Love" badge on a few funded campaigns.
// =====================================================================

const cf = db.getSiblingDB("crowdfund_db");
const show = function (label, value) { print("\n--- " + label + " ---"); printjson(value); };

const demoUserId = ObjectId("6650f1a2c3b4d5e6f7a8ba03");
const demoProjectId = ObjectId("6650f1a2c3b4d5e6f7a8ba01");
const demoCommentId = ObjectId("6650f1a2c3b4d5e6f7a8ba02");

// start clean (in case an earlier run stopped half-way)
cf.comments.deleteMany({ $or: [{ _id: demoCommentId }, { projectId: demoProjectId }] });
cf.projects.deleteOne({ _id: demoProjectId });
cf.users.deleteOne({ _id: demoUserId });

const now = new Date();
const inDays = function (n) { return new Date(now.getTime() + n * 86400000); };
const activeProject = cf.projects.findOne({ status: "active" });

// =====================================================================
// CREATE
// =====================================================================
print("\n##### CREATE #####");

show("1. insertOne: a new account. Everyone starts as an explorer", cf.users.insertOne({
  _id: demoUserId, name: "Demo User", email: "demo.user@example.com",
  passwordHash: "<bcrypt hash>", role: "explorer",
  stats: { projectsCreated: 0, projectsBacked: 0 }, createdAt: now
}));

show("2. updateOne: the explorer clicks 'Become a creator' (role upgrade)",
  cf.users.updateOne({ _id: demoUserId, role: "explorer" }, { $set: { role: "creator" } }));

show("3. insertOne: a new campaign by that creator, in draft state (embedded tier, budget, story)",
  cf.projects.insertOne({
    _id: demoProjectId, creatorId: demoUserId,
    title: "Demo Travel Lamp", subtitle: "A foldable lamp for travellers.",
    category: "Design", goal: 5000, currency: "USD",
    amountRaised: 0, backersCount: 0, deadline: inDays(45), status: "draft",
    budget: [{ label: "Making", percent: 70 }, { label: "Taxes & Fees", percent: 15 }, { label: "Fulfilling", percent: 15 }],
    story: [{ heading: "Do more, with less", body: "One lamp, many uses." }],
    rewardTiers: [{ tierId: 1, title: "Early Bird", minPledge: 25, limit: 50, claimed: 0 }],
    location: { city: "Quetta", country: "Pakistan" },
    faqs: [], badges: { projectWeLove: false }, createdAt: now, updatedAt: now
  }));

show("4. $inc: add one to the creator's campaign counter",
  cf.users.updateOne({ _id: demoUserId }, { $inc: { "stats.projectsCreated": 1 } }));

show("5. insertOne: a comment on an active campaign", cf.comments.insertOne({
  _id: demoCommentId, projectId: activeProject._id, userId: demoUserId,
  parentId: null, text: "Demo comment: when does shipping start?", createdAt: now
}));

// =====================================================================
// READ
// =====================================================================
print("\n##### READ #####");

show("1. The feed: active Technology or Design campaigns, ending soonest",
  cf.projects.find(
    { category: { $in: ["Technology", "Design"] }, status: "active" },
    { title: 1, category: 1, goal: 1, amountRaised: 1, deadline: 1 }
  ).sort({ deadline: 1 }).limit(5).toArray());

show("2. Pagination: page 2 of the feed (5 per page)",
  cf.projects.find({ status: "active" }, { title: 1, deadline: 1 })
    .sort({ deadline: 1 }).skip(5).limit(5).toArray());

show("3. Range filter: active campaigns with a goal between 5,000 and 50,000",
  cf.projects.find(
    { status: "active", goal: { $gte: 5000, $lte: 50000 } },
    { title: 1, goal: 1 }
  ).limit(5).toArray());

const term = activeProject.title.split(" ")[1];
show("4. Text search for '" + term + "' (ranked by relevance)",
  cf.projects.find(
    { $text: { $search: term } },
    { title: 1, score: { $meta: "textScore" } }
  ).sort({ score: { $meta: "textScore" } }).limit(5).toArray());

show("5. One campaign page, returning only reward tier 1",
  cf.projects.findOne(
    { _id: activeProject._id },
    { title: 1, goal: 1, amountRaised: 1, backersCount: 1, rewardTiers: { $elemMatch: { tierId: 1 } } }
  ));

show("6. A creator's dashboard (newest first)",
  cf.projects.find({ creatorId: activeProject.creatorId }, { title: 1, status: 1 })
    .sort({ createdAt: -1 }).toArray());

const aPledge = cf.pledges.findOne();
show("7. A backer's pledge history",
  cf.pledges.find({ backerId: aPledge.backerId }, { projectId: 1, amount: 1, status: 1 })
    .sort({ createdAt: -1 }).limit(5).toArray());

show("8. Latest comments and updates of one campaign", {
  comments: cf.comments.find({ projectId: activeProject._id }, { text: 1, createdAt: 1 }).sort({ createdAt: -1 }).limit(3).toArray(),
  updates: cf.updates.find({ projectId: activeProject._id }, { title: 1, createdAt: 1 }).sort({ createdAt: -1 }).limit(3).toArray()
});

show("9. Counts and distinct values", {
  activeCampaigns: cf.projects.countDocuments({ status: "active" }),
  categoriesInUse: cf.projects.distinct("category").length
});

const pkCampaigns = cf.projects.find(
  { "location.country": "Pakistan", status: "active" },
  { title: 1, creatorId: 1, location: 1 }
).limit(3).toArray();
show("10. Who created what, from where: active campaigns located in Pakistan, with their creators",
  pkCampaigns.map(function (p) {
    const u = cf.users.findOne({ _id: p.creatorId }, { name: 1, role: 1 });
    return { campaign: p.title, city: p.location.city, creator: u.name, creatorRole: u.role };
  }));

show("11. Users by role",
  cf.users.aggregate([{ $group: { _id: "$role", users: { $sum: 1 } } }, { $sort: { _id: 1 } }]).toArray());

// =====================================================================
// UPDATE
// =====================================================================
print("\n##### UPDATE #####");

show("1. $set: publish the draft campaign",
  cf.projects.updateOne(
    { _id: demoProjectId, status: "draft" },
    { $set: { status: "active", launchedAt: now, updatedAt: now } }));

show("2. $push: add a second reward tier to the embedded array",
  cf.projects.updateOne(
    { _id: demoProjectId },
    { $push: { rewardTiers: { tierId: 2, title: "Deluxe", minPledge: 60, limit: null, claimed: 0 } } }));

show("3. Positional $ with $inc: increase 'claimed' on tier 1",
  cf.projects.updateOne(
    { _id: demoProjectId, "rewardTiers.tierId": 1 },
    { $inc: { "rewardTiers.$.claimed": 1 } }));

show("4. $push then $pull: add an FAQ, then remove it",
  [
    cf.projects.updateOne({ _id: demoProjectId }, { $push: { faqs: { question: "Is it waterproof?", answer: "Yes." } } }),
    cf.projects.updateOne({ _id: demoProjectId }, { $pull: { faqs: { question: "Is it waterproof?" } } })
  ]);

show("5. findOneAndUpdate: change the subtitle and return the new value",
  cf.projects.findOneAndUpdate(
    { _id: demoProjectId },
    { $set: { subtitle: "A foldable lamp that charges by USB-C." } },
    { returnDocument: "after", projection: { subtitle: 1 } }));

show("6. updateMany: give the 'Project We Love' badge to funded campaigns that raised over 150% of goal",
  cf.projects.updateMany(
    { status: "funded", $expr: { $gt: ["$amountRaised", { $multiply: ["$goal", 1.5] }] } },
    { $set: { "badges.projectWeLove": true } }));

// =====================================================================
// DELETE
// =====================================================================
print("\n##### DELETE #####");

show("1. deleteOne: remove the demo comment",
  cf.comments.deleteOne({ _id: demoCommentId }));

show("2. Guarded delete: only drafts may be deleted. The demo campaign is active now, so nothing is deleted",
  cf.projects.deleteOne({ _id: demoProjectId, status: "draft" }));

show("3. Cancel and remove the demo campaign and everything that points to it", {
  comments: cf.comments.deleteMany({ projectId: demoProjectId }),
  pledges: cf.pledges.deleteMany({ projectId: demoProjectId }),
  project: cf.projects.deleteOne({ _id: demoProjectId }),
  user: cf.users.deleteOne({ _id: demoUserId })
});

print("\nCRUD demonstration finished.");
