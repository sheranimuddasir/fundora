// Reads ?page=2&limit=20 from the URL. Limits are capped so nobody can ask for a million rows.
function pageParams(query, defaultLimit) {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(query.limit, 10) || defaultLimit));
  return { page, limit, skip: (page - 1) * limit };
}

module.exports = { pageParams };
