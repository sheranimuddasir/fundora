// Accounts: register, login, who am I, and "become a creator".
const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { ObjectId } = require("mongodb");
const { getDb } = require("../config/db");
const { requireAuth } = require("../middleware/auth");
const { wrap } = require("../middleware/errors");

const router = express.Router();
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/; // same rule as the database validator

// New passwords need 8+ characters with lowercase, uppercase, a number and a symbol.
// Spaces do not count as the special character.
function passwordProblem(password) {
  if (password.length < 8) return "Password must be at least 8 characters long";
  if (!/[a-z]/.test(password)) return "Password must include at least one lowercase letter";
  if (!/[A-Z]/.test(password)) return "Password must include at least one uppercase letter";
  if (!/[0-9]/.test(password)) return "Password must include at least one number";
  if (!/[^A-Za-z0-9\s]/.test(password)) return "Password must include at least one special character";
  return null;
}

// The token carries the user's id and role, and expires after 7 days.
function signToken(user) {
  return jwt.sign({ role: user.role }, process.env.JWT_SECRET, {
    subject: String(user._id),
    expiresIn: "7d"
  });
}

// Never send passwordHash back to the browser.
function publicUser(u) {
  return { id: u._id, name: u.name, email: u.email, role: u.role, profile: u.profile, stats: u.stats, createdAt: u.createdAt };
}

// POST /api/auth/register   body: { name, email, password }
router.post("/register", wrap(async (req, res) => {
  const name = String(req.body.name || "").trim();
  const email = String(req.body.email || "").trim().toLowerCase();
  const password = String(req.body.password || "");

  if (name.length < 2 || name.length > 80) return res.status(400).json({ error: "Name must be 2 to 80 characters" });
  if (!EMAIL_RE.test(email)) return res.status(400).json({ error: "Enter a valid email address" });
  const passwordError = passwordProblem(password);
  if (passwordError) return res.status(400).json({ error: passwordError });

  const passwordHash = await bcrypt.hash(password, 10);
  const doc = {
    name,
    email,
    passwordHash,
    role: "explorer", // always an explorer: the role is never taken from the request
    profile: { bio: "", location: "", avatarUrl: null },
    stats: { projectsCreated: 0, projectsBacked: 0 },
    createdAt: new Date()
  };

  let result;
  try {
    result = await getDb().collection("users").insertOne(doc);
  } catch (e) {
    // The unique index uniq_email rejected a second account with the same email.
    if (e && e.code === 11000) return res.status(409).json({ error: "That email is already registered" });
    throw e;
  }
  doc._id = result.insertedId;
  res.status(201).json({ token: signToken(doc), user: publicUser(doc) });
}));

// POST /api/auth/login   body: { email, password }
router.post("/login", wrap(async (req, res) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  const password = String(req.body.password || "");
  if (!email || !password) return res.status(400).json({ error: "Email and password are required" });

  const user = await getDb().collection("users").findOne({ email }); // served by the uniq_email index
  const ok = user && (await bcrypt.compare(password, user.passwordHash));
  if (!ok) return res.status(401).json({ error: "Invalid email or password" }); // same message for both cases

  res.json({ token: signToken(user), user: publicUser(user) });
}));

// GET /api/auth/me   (needs a token)
router.get("/me", requireAuth, wrap(async (req, res) => {
  const user = await getDb().collection("users").findOne({ _id: new ObjectId(req.user.id) });
  if (!user) return res.status(404).json({ error: "Account no longer exists" });
  res.json({ user: publicUser(user) });
}));

// POST /api/auth/become-creator   (needs a token; explorers only)
// Upgrades the role in the database. The role is also stored inside the token,
// so a NEW token is returned and the browser must replace the old one.
router.post("/become-creator", requireAuth, wrap(async (req, res) => {
  const users = getDb().collection("users");
  const _id = new ObjectId(req.user.id);

  const result = await users.updateOne({ _id, role: "explorer" }, { $set: { role: "creator" } });
  if (result.matchedCount === 0) {
    return res.status(400).json({ error: "Only explorer accounts can become creators" });
  }
  const user = await users.findOne({ _id });
  res.json({ token: signToken(user), user: publicUser(user) });
}));

module.exports = router;
