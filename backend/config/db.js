// One MongoDB connection shared by the whole app.
// MongoClient keeps a pool of connections internally, so we connect once at
// start-up and reuse it for every request.
const { MongoClient } = require("mongodb");

let client = null;
let db = null;

async function connectDb() {
  client = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
  await client.connect();
  db = client.db(process.env.DB_NAME || "crowdfund_db");
  await db.command({ ping: 1 }); // fail early if Atlas rejects us
  return db;
}

// Routes call getDb() to reach a collection: getDb().collection("projects")
function getDb() {
  if (!db) throw new Error("Database is not connected yet");
  return db;
}

// Needed later for transactions, which start from a client session.
function getClient() {
  if (!client) throw new Error("Database is not connected yet");
  return client;
}

async function closeDb() {
  if (client) await client.close();
}

// Lets automated tests plug in a fake database.
function setDbForTests(fakeDb) {
  db = fakeDb;
}

module.exports = { connectDb, getDb, getClient, closeDb, setDbForTests };
