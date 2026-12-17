// Turns a text id from the URL into an ObjectId, or null if it is not valid.
// ObjectId.isValid() also accepts any 12-character string, so we check for
// exactly 24 hexadecimal characters ourselves.
const { ObjectId } = require("mongodb");

const HEX24 = /^[0-9a-fA-F]{24}$/;

function toObjectId(value) {
  return typeof value === "string" && HEX24.test(value) ? new ObjectId(value) : null;
}

module.exports = { toObjectId };
