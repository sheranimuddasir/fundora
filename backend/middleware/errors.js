const { HttpError } = require("../utils/httpError");

// wrap(): lets async route functions send their errors to errorHandler().
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// Runs when no route matched the URL.
function notFound(req, res) {
  res.status(404).json({ error: "Route not found" });
}

// Runs when any route throws. Expected problems become clear HTTP answers.
function errorHandler(err, req, res, next) { // eslint-disable-line no-unused-vars
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message });
  }
  if (err && err.code === 11000) {
    // a unique index was hit (routes catch the cases they can explain better)
    return res.status(409).json({ error: "A record with that value already exists" });
  }
  if (err && err.code === 121) {
    // document failed the $jsonSchema validator from 01_schema_setup.js
    return res.status(400).json({ error: "The data did not pass the database validation rules" });
  }
  if (err && err.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Request body is not valid JSON" });
  }
  console.error(err);
  res.status(500).json({ error: "Server error" });
}

module.exports = { wrap, notFound, errorHandler };
