// =====================================================================
// 01_schema_setup.js
// CrowdFund database: collections, schema validation, and indexes.
//
// Run with:
//   mongosh "<atlas-connection-string>" --file 01_schema_setup.js
// or paste it into the MONGOSH pane of MongoDB Compass.
//
// Safe to run more than once: existing collections get their validator
// updated instead of being recreated.
// =====================================================================

const cf = db.getSiblingDB("crowdfund_db");

const CATEGORIES = [
  "Art", "Comics", "Crafts", "Dance", "Design", "Fashion", "Film", "Food",
  "Games", "Journalism", "Music", "Photography", "Publishing", "Technology",
  "Theater"
];

// Creates the collection with a $jsonSchema validator, or updates the
// validator if the collection already exists.
function ensureCollection(name, schema) {
  const options = {
    validator: { $jsonSchema: schema },
    validationLevel: "strict",
    validationAction: "error"
  };
  if (!cf.getCollectionNames().includes(name)) {
    cf.createCollection(name, options);
    print("created collection: " + name);
  } else {
    // collMod needs the dbAdmin role. If this fails with "not authorized",
    // add dbAdmin on crowdfund_db to the Atlas database user.
    cf.runCommand(Object.assign({ collMod: name }, options));
    print("updated validator:  " + name);
  }
}

// ---------------------------------------------------------------------
// users
// Roles: explorer (browses and backs campaigns), creator (also owns
// campaigns), admin (reports and finalization). Creators can back other
// campaigns too. The application checks that a campaign's creatorId
// belongs to a user whose role is "creator".
// ---------------------------------------------------------------------
ensureCollection("users", {
  bsonType: "object",
  required: ["name", "email", "passwordHash", "role", "createdAt"],
  properties: {
    name: { bsonType: "string", minLength: 2, maxLength: 80 },
    email: { bsonType: "string", pattern: "^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$" },
    passwordHash: { bsonType: "string" },
    role: { enum: ["explorer", "creator", "admin"] },
    profile: {
      bsonType: "object",
      properties: {
        bio: { bsonType: "string", maxLength: 500 },
        location: { bsonType: "string" },
        avatarUrl: { bsonType: ["string", "null"] }
      }
    },
    stats: {
      bsonType: "object",
      properties: {
        projectsCreated: { bsonType: "number", minimum: 0 },
        projectsBacked: { bsonType: "number", minimum: 0 }
      }
    },
    createdAt: { bsonType: "date" }
  }
});

// ---------------------------------------------------------------------
// projects  (one document = one campaign page)
// ---------------------------------------------------------------------
ensureCollection("projects", {
  bsonType: "object",
  required: [
    "creatorId", "title", "category", "goal", "currency",
    "amountRaised", "backersCount", "deadline", "status", "createdAt"
  ],
  properties: {
    creatorId: { bsonType: "objectId" },
    collaborators: {
      bsonType: "array",
      items: {
        bsonType: "object",
        required: ["userId", "role"],
        properties: {
          userId: { bsonType: "objectId" },
          role: { bsonType: "string" }
        }
      }
    },
    title: { bsonType: "string", minLength: 3, maxLength: 120 },
    subtitle: { bsonType: "string", maxLength: 300 },
    category: { enum: CATEGORIES },
    location: {
      bsonType: "object",
      properties: {
        city: { bsonType: "string" },
        country: { bsonType: "string" }
      }
    },
    goal: { bsonType: "number", minimum: 1 },
    currency: { bsonType: "string", minLength: 3, maxLength: 3 },
    amountRaised: { bsonType: "number", minimum: 0 },
    backersCount: { bsonType: "number", minimum: 0 },
    launchedAt: { bsonType: "date" },
    deadline: { bsonType: "date" },
    status: { enum: ["draft", "active", "funded", "failed"] },
    media: {
      bsonType: "object",
      properties: {
        // the platform allows at most 4 images and 1 video; the database enforces it too
        images: { bsonType: "array", maxItems: 4, items: { bsonType: "string" } },
        coverImageUrl: { bsonType: ["string", "null"] },
        videoUrl: { bsonType: ["string", "null"] }
      }
    },
    budget: {
      bsonType: "array",
      items: {
        bsonType: "object",
        required: ["label", "percent"],
        properties: {
          label: { bsonType: "string" },
          percent: { bsonType: "number", minimum: 0, maximum: 100 }
        }
      }
    },
    story: {
      bsonType: "array",
      items: {
        bsonType: "object",
        required: ["heading", "body"],
        properties: {
          heading: { bsonType: "string" },
          body: { bsonType: "string" }
        }
      }
    },
    risks: { bsonType: "string" },
    rewardTiers: {
      bsonType: "array",
      items: {
        bsonType: "object",
        required: ["tierId", "title", "minPledge", "claimed"],
        properties: {
          tierId: { bsonType: "number" },
          title: { bsonType: "string" },
          description: { bsonType: "string" },
          minPledge: { bsonType: "number", minimum: 1 },
          limit: { bsonType: ["number", "null"], minimum: 1 },
          claimed: { bsonType: "number", minimum: 0 },
          estimatedDelivery: { bsonType: "date" }
        }
      }
    },
    faqs: {
      bsonType: "array",
      items: {
        bsonType: "object",
        required: ["question", "answer"],
        properties: {
          question: { bsonType: "string" },
          answer: { bsonType: "string" }
        }
      }
    },
    badges: {
      bsonType: "object",
      properties: { projectWeLove: { bsonType: "bool" } }
    },
    createdAt: { bsonType: "date" },
    updatedAt: { bsonType: "date" }
  }
});

// ---------------------------------------------------------------------
// pledges  (referenced: grows without bound)
// tierId is null for "pledge without a reward"
// ---------------------------------------------------------------------
ensureCollection("pledges", {
  bsonType: "object",
  required: ["projectId", "backerId", "amount", "status", "createdAt"],
  properties: {
    projectId: { bsonType: "objectId" },
    backerId: { bsonType: "objectId" },
    amount: { bsonType: "number", minimum: 1 },
    tierId: { bsonType: ["number", "null"] },
    status: { enum: ["pledged", "collected", "cancelled"] },
    paymentRef: { bsonType: "string" },
    createdAt: { bsonType: "date" }
  }
});

// ---------------------------------------------------------------------
// comments  (parentId is set for replies)
// ---------------------------------------------------------------------
ensureCollection("comments", {
  bsonType: "object",
  required: ["projectId", "userId", "text", "createdAt"],
  properties: {
    projectId: { bsonType: "objectId" },
    userId: { bsonType: "objectId" },
    parentId: { bsonType: ["objectId", "null"] },
    text: { bsonType: "string", minLength: 1, maxLength: 2000 },
    createdAt: { bsonType: "date" }
  }
});

// ---------------------------------------------------------------------
// updates  (creator announcements shown on the Updates tab)
// ---------------------------------------------------------------------
ensureCollection("updates", {
  bsonType: "object",
  required: ["projectId", "authorId", "title", "body", "createdAt"],
  properties: {
    projectId: { bsonType: "objectId" },
    authorId: { bsonType: "objectId" },
    title: { bsonType: "string", minLength: 1, maxLength: 150 },
    body: { bsonType: "string", minLength: 1 },
    createdAt: { bsonType: "date" }
  }
});

// ---------------------------------------------------------------------
// Indexes
// ---------------------------------------------------------------------
// users: login lookup, and no two accounts with the same email
cf.users.createIndex({ email: 1 }, { unique: true, name: "uniq_email" });
// users: counting and listing by role
cf.users.createIndex({ role: 1 }, { name: "users_by_role" });

// projects: browse by category and status, ordered by deadline
cf.projects.createIndex(
  { category: 1, status: 1, deadline: 1 },
  { name: "browse_category_status_deadline" }
);
// projects: "ending soon" and the deadline finalizer
cf.projects.createIndex(
  { status: 1, deadline: 1 },
  { name: "status_deadline" }
);
// projects: a creator's dashboard
cf.projects.createIndex(
  { creatorId: 1, createdAt: -1 },
  { name: "creator_dashboard" }
);
// projects: campaigns by where they come from
cf.projects.createIndex(
  { "location.country": 1, status: 1 },
  { name: "projects_by_country" }
);
// projects: text search on the search bar
cf.projects.createIndex(
  { title: "text", subtitle: "text" },
  { name: "text_title_subtitle", weights: { title: 10, subtitle: 3 } }
);

// pledges: pledges of a campaign, a backer's history, and finalization
cf.pledges.createIndex({ projectId: 1, createdAt: -1 }, { name: "pledges_by_project" });
cf.pledges.createIndex({ backerId: 1, createdAt: -1 }, { name: "pledges_by_backer" });
cf.pledges.createIndex({ projectId: 1, status: 1 }, { name: "pledges_project_status" });

// comments and updates: newest first for one campaign
cf.comments.createIndex({ projectId: 1, createdAt: -1 }, { name: "comments_by_project" });
cf.updates.createIndex({ projectId: 1, createdAt: -1 }, { name: "updates_by_project" });

// ---------------------------------------------------------------------
// Summary
// ---------------------------------------------------------------------
print("\n=== crowdfund_db is ready ===");
cf.getCollectionNames().forEach(function (name) {
  print(name + ": " + cf.getCollection(name).getIndexes().map(function (i) { return i.name; }).join(", "));
});
