// Builds the Express application: middleware first, then routes, then error handlers.
// Order matters: Express tries each one from top to bottom.
const express = require("express");
const cors = require("cors");
const { getDb } = require("./config/db");
const { CATEGORIES } = require("./config/constants");
const { wrap, notFound, errorHandler } = require("./middleware/errors");

const app = express();

// FRONTEND_URL may list several origins separated by commas, for example a
// production domain and a preview domain. Trailing slashes are ignored.
const allowedOrigins = (process.env.FRONTEND_URL || "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim().replace(/\/+$/, ""))
  .filter(Boolean);

app.use(cors({ origin: allowedOrigins })); // only our frontend may call us
app.use(express.json({ limit: "100kb" }));                                     // reads JSON request bodies
app.use((req, res, next) => { if (req.body === undefined) req.body = {}; next(); }); // requests without a body

app.get("/api/health", wrap(async (req, res) => {
  await getDb().command({ ping: 1 });
  res.json({ status: "ok", time: new Date() });
}));

app.get("/api/categories", (req, res) => res.json(CATEGORIES));

app.use("/api/auth", require("./routes/auth"));
app.use("/api/projects", require("./routes/projects"));   // reading
app.use("/api/projects", require("./routes/campaigns"));  // creator: create, edit, launch, delete, updates
app.use("/api/projects", require("./routes/pledges"));    // backers: pledge (transaction)
app.use("/api/projects", require("./routes/comments"));   // comments
app.use("/api/me", require("./routes/me"));               // my campaigns, my pledges
app.use("/api/media", require("./routes/media"));         // upload signatures for Cloudinary
app.use("/api/reports", require("./routes/reports"));     // admin reports
app.use("/api/admin", require("./routes/admin"));         // admin actions (finalize)

app.use(notFound);
app.use(errorHandler);

module.exports = app;
