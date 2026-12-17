// The seeded users have a placeholder instead of a real password hash, so nobody
// can log in as them. Run this ONCE after seeding to give every seeded user the
// password below. Then you can log in as an admin, a creator and an explorer.
//   npm run seed:passwords
require("dotenv").config();
if (process.env.DNS_SERVERS) require("node:dns").setServers(process.env.DNS_SERVERS.split(","));
const { MongoClient } = require("mongodb");
const bcrypt = require("bcryptjs");

const PASSWORD = "Demo@12345";

(async () => {
  const client = new MongoClient(process.env.MONGODB_URI);
  try {
    await client.connect();
    const users = client.db(process.env.DB_NAME || "crowdfund_db").collection("users");
    const hash = await bcrypt.hash(PASSWORD, 10);
    // Only touch users that still have the placeholder, never real registrations.
    const result = await users.updateMany({ passwordHash: "<bcrypt hash>" }, { $set: { passwordHash: hash } });
    console.log("Updated " + result.modifiedCount + " seeded users. Their password is: " + PASSWORD);
    for (const role of ["admin", "creator", "explorer"]) {
      const u = await users.findOne({ role }, { projection: { email: 1 } });
      if (u) console.log("  " + role.padEnd(9) + u.email);
    }
  } finally {
    await client.close();
  }
})().catch((e) => { console.error(e.message); process.exit(1); });
