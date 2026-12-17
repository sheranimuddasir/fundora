// =====================================================================
// 02_smoke_test.js
// Inserts a small, consistent sample and proves that validation and
// indexes work. Run AFTER 01_schema_setup.js:
//   mongosh "<atlas-connection-string>" --file 02_smoke_test.js
// Safe to run more than once (it removes its own sample documents first).
// =====================================================================

const cf = db.getSiblingDB("crowdfund_db");

const id = {
  creator: ObjectId("6650f1a2c3b4d5e6f7a8b9c0"),
  backer: ObjectId("6650f1a2c3b4d5e6f7a8b9d0"),
  project: ObjectId("6650f1a2c3b4d5e6f7a8b9c1"),
  pledge: ObjectId("6650f1a2c3b4d5e6f7a8b9c2"),
  comment: ObjectId("6650f1a2c3b4d5e6f7a8b9c3"),
  update: ObjectId("6650f1a2c3b4d5e6f7a8b9c4")
};

// Remove any earlier copy of the sample documents
cf.users.deleteMany({ _id: { $in: [id.creator, id.backer] } });
cf.projects.deleteOne({ _id: id.project });
cf.pledges.deleteOne({ _id: id.pledge });
cf.comments.deleteOne({ _id: id.comment });
cf.updates.deleteOne({ _id: id.update });

const now = new Date();
const inDays = function (n) { return new Date(now.getTime() + n * 24 * 60 * 60 * 1000); };

// ---- 1. Insert valid sample data ------------------------------------
cf.users.insertMany([
  {
    _id: id.creator,
    name: "Ayesha Khan",
    email: "ayesha@example.com",
    passwordHash: "<bcrypt hash>",
    role: "creator",
    profile: { bio: "Designer of travel gear.", location: "Karachi, Pakistan", avatarUrl: null },
    stats: { projectsCreated: 1, projectsBacked: 0 },
    createdAt: now
  },
  {
    _id: id.backer,
    name: "Bilal Ahmed",
    email: "bilal@example.com",
    passwordHash: "<bcrypt hash>",
    role: "explorer",
    stats: { projectsCreated: 0, projectsBacked: 1 },
    createdAt: now
  }
]);

cf.projects.insertOne({
  _id: id.project,
  creatorId: id.creator,
  collaborators: [{ userId: id.backer, role: "Designer" }],
  title: "SolarCharge Backpack",
  subtitle: "A travel backpack with a foldable solar panel for your phone.",
  category: "Technology",
  location: { city: "Karachi", country: "Pakistan" },
  goal: 10000,
  currency: "USD",
  amountRaised: 50,
  backersCount: 1,
  launchedAt: now,
  deadline: inDays(30),
  status: "active",
  media: {
    coverImageUrl: "https://res.cloudinary.com/demo/image/upload/sample.jpg",
    videoUrl: null
  },
  budget: [
    { label: "Making", percent: 66 },
    { label: "Taxes & Fees", percent: 19 },
    { label: "Fulfilling", percent: 15 }
  ],
  story: [
    { heading: "Do more, with less", body: "One bag that charges your phone as you travel." },
    { heading: "Features", body: "Foldable panel, water-resistant fabric, laptop sleeve." },
    { heading: "Approximate schedule", body: "Production in March, shipping in May." }
  ],
  risks: "Delays in manufacturing or shipping could affect delivery dates.",
  rewardTiers: [
    { tierId: 1, title: "Early Bird", description: "One backpack at a discount.",
      minPledge: 50, limit: 100, claimed: 1, estimatedDelivery: inDays(180) },
    { tierId: 2, title: "Standard", description: "One backpack.",
      minPledge: 80, limit: null, claimed: 0, estimatedDelivery: inDays(200) }
  ],
  faqs: [
    { question: "Does the panel work in cloudy weather?", answer: "Yes, at reduced output." }
  ],
  badges: { projectWeLove: false },
  createdAt: now,
  updatedAt: now
});

cf.pledges.insertOne({
  _id: id.pledge,
  projectId: id.project,
  backerId: id.backer,
  amount: 50,
  tierId: 1,
  status: "pledged",
  paymentRef: "SIM-000001",
  createdAt: now
});

cf.comments.insertOne({
  _id: id.comment,
  projectId: id.project,
  userId: id.backer,
  parentId: null,
  text: "Looks great, how heavy is it?",
  createdAt: now
});

cf.updates.insertOne({
  _id: id.update,
  projectId: id.project,
  authorId: id.creator,
  title: "Prototype photos are live",
  body: "We have added photos of the final prototype to the campaign page.",
  createdAt: now
});

print("Inserted sample data.\n");

// ---- 2. A browse query, like the feed on the website ----------------
print("--- Active Technology campaigns, ending soonest ---");
cf.projects.find(
  { category: "Technology", status: "active" },
  { title: 1, goal: 1, amountRaised: 1, backersCount: 1, deadline: 1 }
).sort({ deadline: 1 }).limit(10).forEach(function (p) { printjson(p); });

print("--- Text search for 'backpack' ---");
cf.projects.find({ $text: { $search: "backpack" } }, { title: 1 }).forEach(function (p) { printjson(p); });

// ---- 3. Prove that bad data is rejected ------------------------------
function expectFailure(label, fn) {
  try {
    fn();
    print("FAIL (was accepted): " + label);
  } catch (e) {
    print("OK (rejected): " + label + "  ->  " + (e.codeName || e.message));
  }
}

print("\n--- Validation and unique index checks ---");

expectFailure("negative pledge amount and unknown status", function () {
  cf.pledges.insertOne({
    projectId: id.project, backerId: id.backer,
    amount: -5, status: "weird", createdAt: now
  });
});

expectFailure("project in a category that does not exist", function () {
  cf.projects.insertOne({
    creatorId: id.creator, title: "Pet Rock", category: "Pets",
    goal: 100, currency: "USD", amountRaised: 0, backersCount: 0,
    deadline: inDays(10), status: "draft", createdAt: now
  });
});

expectFailure("user with a duplicate email", function () {
  cf.users.insertOne({
    name: "Another Ayesha", email: "ayesha@example.com",
    passwordHash: "<bcrypt hash>", role: "explorer", createdAt: now
  });
});

expectFailure("user with the old role name 'member'", function () {
  cf.users.insertOne({
    name: "Role Tester", email: "role.tester@example.com",
    passwordHash: "<bcrypt hash>", role: "member", createdAt: now
  });
});

// ---- 4. Document counts ----------------------------------------------
print("\n--- Document counts ---");
["users", "projects", "pledges", "comments", "updates"].forEach(function (name) {
  print(name + ": " + cf.getCollection(name).countDocuments({}));
});
