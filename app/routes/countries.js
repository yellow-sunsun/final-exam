// Feature 4: select a country and a list; show its sites ordered by number of supercomputers
const express = require('express');
const { query } = require('../db');
const { getLists, getCountries, intParam } = require('../lookups');

const router = express.Router();

async function loadResults(countryId, listId) {
  const rows = await query(
    `SELECT s.site_id, s.name AS site, COUNT(*) AS systems
     FROM ranking r
     JOIN site s ON s.site_id = r.site_id
     WHERE s.country_id = ? AND r.list_id = ?
     GROUP BY s.site_id, s.name
     ORDER BY systems DESC, s.name`,
    [countryId, listId],
  );
  const total = rows.reduce((sum, r) => sum + Number(r.systems), 0);
  const max = Math.max(0, ...rows.map((r) => Number(r.systems)));
  return { rows, total, max, countryId, listId };
}

// Default selection: the country with the most supercomputers in the newest list
async function defaults(req) {
  const [lists, countries] = await Promise.all([getLists(), getCountries()]);
  const listId = intParam(req.query.list, lists[0].list_id);
  let countryId = intParam(req.query.country, 0);
  if (!countryId) {
    const [top] = await query(
      `SELECT s.country_id FROM ranking r JOIN site s ON s.site_id = r.site_id
       WHERE r.list_id = ? GROUP BY s.country_id ORDER BY COUNT(*) DESC LIMIT 1`,
      [listId],
    );
    countryId = top ? top.country_id : countries[0].country_id;
  }
  return { lists, countries, listId, countryId };
}

// Full page
router.get('/', async (req, res, next) => {
  try {
    const d = await defaults(req);
    res.render('countries', { title: 'Countries', ...d, ...(await loadResults(d.countryId, d.listId)) });
  } catch (err) {
    next(err);
  }
});

// Only the result table (HTMX)
router.get('/results', async (req, res, next) => {
  try {
    const d = await defaults(req);
    res.render('partials/countries-results', { layout: false, ...(await loadResults(d.countryId, d.listId)) });
  } catch (err) {
    next(err);
  }
});

module.exports = router;