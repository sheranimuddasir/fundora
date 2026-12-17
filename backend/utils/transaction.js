// Runs several database writes as ONE atomic unit (a transaction).
//
//   await runInTransaction(async (session) => {
//     await coll1.insertOne(doc, { session });      // every operation must pass { session }
//     await coll2.updateOne(filter, update, { session });
//   });
//
// If the function throws, MongoDB rolls back everything it wrote.
// withTransaction() also retries automatically when MongoDB reports a temporary
// conflict (for example two people pledging at the same moment).
const { getClient } = require("../config/db");

async function runInTransaction(work) {
  const session = getClient().startSession();
  try {
    let result;
    await session.withTransaction(
      async () => { result = await work(session); },
      { readConcern: { level: "snapshot" }, writeConcern: { w: "majority" } }
    );
    return result;
  } finally {
    await session.endSession();
  }
}

module.exports = { runInTransaction };
