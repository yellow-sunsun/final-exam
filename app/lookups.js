// Small queries shared by several pages (options for the drop-down lists)
const { query } = require('./db');

// All lists, newest first, with a "YYYY-MM" label
function getLists() {
  return query(`
    SELECT list_id, CONCAT(list_year, '-', LPAD(list_month, 2, '0')) AS label
    FROM top_list
    ORDER BY list_year DESC, list_month DESC`);
}

// All countries in alphabetical order
function getCountries() {
  return query(`SELECT country_id, name FROM country ORDER BY name`);
}

// Read a positive integer from the query string, or return the fallback
function intParam(value, fallback) {
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

module.exports = { getLists, getCountries, intParam };