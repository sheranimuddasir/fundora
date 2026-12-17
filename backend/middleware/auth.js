// Login check (who are you?) and role check (are you allowed?).
// The browser sends:  Authorization: Bearer <token>
const jwt = require("jsonwebtoken");

function readToken(req) {
  const header = req.headers.authorization || "";
  const [type, token] = header.split(" ");
  return type === "Bearer" && token ? token : null;
}

function decode(token) {
  const payload = jwt.verify(token, process.env.JWT_SECRET); // throws if fake or expired
  return { id: payload.sub, role: payload.role };
}

// Blocks the request unless a valid token is sent. Sets req.user.
function requireAuth(req, res, next) {
  const token = readToken(req);
  if (!token) return res.status(401).json({ error: "Login required" });
  try {
    req.user = decode(token);
    next();
  } catch (e) {
    res.status(401).json({ error: "Invalid or expired token, please log in again" });
  }
}

// Lets everyone through, but fills req.user when a valid token is present.
function optionalAuth(req, res, next) {
  const token = readToken(req);
  if (token) {
    try { req.user = decode(token); } catch (e) { /* treat as a visitor */ }
  }
  next();
}

// Use after requireAuth:  requireRole("creator", "admin")
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: "Your account type is not allowed to do this" });
    }
    next();
  };
}

module.exports = { requireAuth, optionalAuth, requireRole };
