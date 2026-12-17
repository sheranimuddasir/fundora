// =====================================================================
// 06_indexes_and_explain.js
// Query-performance analysis with explain("executionStats").
// Run after 03_seed_data.js:
//   mongosh "<atlas-connection-string>" --file 06_indexes_and_explain.js
//
// "Before" runs force a full collection scan with hint({ $natural: 1 }),
// so nothing has to be dropped. "After" runs let the optimizer choose.
// Case D creates a real new index so you can show index creation live.
// =====================================================================

const cf = db.getSiblingDB("crowdfund_db");

// Walk down the winning plan and list its stages, e.g. "LIMIT > FETCH > IXSCAN(index_name)"
function planSummary(explained) {
  const wp = explained.queryPlanner.winningPlan;
  let node = wp.queryPlan || wp;
  const stages = [];
  while (node) {
    stages.push(node.stage + (node.indexName ? "(" + node.indexName + ")" : ""));
    node = node.inputStage || (node.inputStages && node.inputStages[0]);
  }
  return stages.join(" > ");
}

function report(label, cursor) {
  const ex = cursor.explain("executionStats");
  const s = ex.executionStats;
  print(label);
  print("    plan:           " + planSummary(ex));
  print("    keys examined:  " + s.totalKeysExamined);
  print("    docs examined:  " + s.totalDocsExamined);
  print("    docs returned:  " + s.nReturned);
  print("    time (ms):      " + s.executionTimeMillis);
}

const bigProject = cf.projects.findOne({ status: "funded" });
const aBacker = cf.pledges.findOne({ projectId: bigProject._id }).backerId;
const aPledge = cf.pledges.findOne();
const term = bigProject.title.split(" ")[1];

// ---------------------------------------------------------------------
print("\n=== Case A: all pledges of one campaign ===");
const qA = function () { return cf.pledges.find({ projectId: bigProject._id }).sort({ createdAt: -1 }); };
report("BEFORE (forced collection scan)", qA().hint({ $natural: 1 }));
report("AFTER  (index pledges_by_project)", qA());

// ---------------------------------------------------------------------
print("\n=== Case B: one backer's pledge history ===");
const qB = function () { return cf.pledges.find({ backerId: aBacker }).sort({ createdAt: -1 }); };
report("BEFORE (forced collection scan)", qB().hint({ $natural: 1 }));
report("AFTER  (index pledges_by_backer)", qB());

// ---------------------------------------------------------------------
print("\n=== Case C: browse feed, category + status, sorted by deadline ===");
const qC = function () { return cf.projects.find({ category: "Technology", status: "active" }).sort({ deadline: 1 }); };
report("BEFORE (forced collection scan)", qC().hint({ $natural: 1 }));
report("AFTER  (compound index browse_category_status_deadline)", qC());

// ---------------------------------------------------------------------
print("\n=== Case D: look up a pledge by payment reference (index created live) ===");
try { cf.pledges.dropIndex("paymentref_lookup"); } catch (e) { /* index did not exist yet */ }
const qD = function () { return cf.pledges.find({ paymentRef: aPledge.paymentRef }); };
report("BEFORE (no index on paymentRef)", qD());
cf.pledges.createIndex({ paymentRef: 1 }, { name: "paymentref_lookup" });
print("    >>> created index paymentref_lookup");
report("AFTER", qD());

// ---------------------------------------------------------------------
print("\n=== Case E: text search '" + term + "' ===");
report("Text index text_title_subtitle", cf.projects.find({ $text: { $search: term } }));

// ---------------------------------------------------------------------
print("\n=== Case F: covered query (answered from the index alone) ===");
report("Projection limited to indexed fields, docs examined should be 0",
  cf.projects.find(
    { category: "Art", status: "active" },
    { _id: 0, category: 1, status: 1, deadline: 1 }
  ));

// ---------------------------------------------------------------------
print("\n=== Case G: active campaigns located in one country ===");
const qG = function () { return cf.projects.find({ "location.country": "Pakistan", status: "active" }); };
report("BEFORE (forced collection scan)", qG().hint({ $natural: 1 }));
report("AFTER  (index projects_by_country)", qG());

// ---------------------------------------------------------------------
print("\n=== Indexes in the database ===");
["users", "projects", "pledges", "comments", "updates"].forEach(function (c) {
  print(c + ": " + cf.getCollection(c).getIndexes().map(function (i) { return i.name; }).join(", "));
});
