// Feature 2: number of supercomputers per continent in a selected list (descending)
const express = require('express');
const { query } = require('../db');
const { getLists, intParam } = require('../lookups');

const router = express.Router();

async function loadResults(listId) {
  const rows = await query(
    `SELECT ct.name AS continent, COUNT(*) AS systems
     FROM ranking r
     JOIN site s       ON s.site_id = r.site_id
     JOIN country co   ON co.country_id = s.country_id
     JOIN continent ct ON ct.continent_id = co.continent_id
     WHERE r.list_id = ?
     GROUP BY ct.continent_id, ct.name
     ORDER BY systems DESC, ct.name`,
    [listId],
  );
  const max = Math.max(0, ...rows.map((r) => Number(r.systems)));
  return { rows, max, listId };
}

// Full page (defaults to the newest list)
router.get('/', async (req, res, next) => {
  try {
    const lists = await getLists();
    const listId = intParam(req.query.list, lists[0].list_id);
    res.render('continents', { title: 'Continents', lists, ...(await loadResults(listId)) });
  } catch (err) {
    next(err);
  }
});

// Only the result table (HTMX)
router.get('/results', async (req, res, next) => {
  try {
    const lists = await getLists();
    const listId = intParam(req.query.list, lists[0].list_id);
    res.render('partials/continents-results', { layout: false, ...(await loadResults(listId)) });
  } catch (err) {
    next(err);
  }
});

module.exports = router;