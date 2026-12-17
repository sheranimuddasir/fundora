// Makes sure the index that enforces "one pledge per backer per campaign" exists.
// Creating an index that already exists with the same definition does nothing.
async function ensureIndexes(db) {
  await db.collection("pledges").createIndex(
    { projectId: 1, backerId: 1 },
    { unique: true, name: "uniq_pledge_per_backer" }
  );
}

module.exports = { ensureIndexes };
