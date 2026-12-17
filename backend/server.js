// Entry point: check settings, connect to Atlas, then start listening.
require("dotenv").config(); // loads .env into process.env (must be first)

// Optional: some networks cannot resolve the "mongodb+srv" address. If you see
// "querySrv ECONNREFUSED", add DNS_SERVERS=8.8.8.8,1.1.1.1 to .env.
if (process.env.DNS_SERVERS) require("node:dns").setServers(process.env.DNS_SERVERS.split(","));

const missing = ["MONGODB_URI", "JWT_SECRET"].filter((key) => !process.env[key]);
if (missing.length) {
  console.error("Missing in .env: " + missing.join(", "));
  process.exit(1);
}
if (process.env.JWT_SECRET.length < 16) {
  console.error("JWT_SECRET in .env is too short. Use at least 16 random characters.");
  process.exit(1);
}

const app = require("./app");
const { connectDb, closeDb } = require("./config/db");
const { ensureIndexes } = require("./config/indexes");
const { startFinalizerSchedule } = require("./services/scheduler");
const PORT = process.env.PORT || 5000;

(async () => {
  try {
    const db = await connectDb();
    await ensureIndexes(db);
    console.log("Connected to MongoDB Atlas, database: " + db.databaseName);
    app.listen(PORT, () => console.log("API running at http://localhost:" + PORT));
    startFinalizerSchedule();
  } catch (err) {
    console.error("Could not start the server: " + err.message);
    process.exit(1);
  }
})();

process.on("SIGINT", async () => { // Ctrl+C
  await closeDb();
  process.exit(0);
});
