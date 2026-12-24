// Feature 1: ordered average Rpeak per continent and per list
const express = require('express');
const { query } = require('../db');
const { getLists, intParam } = require('../lookups');

const router = express.Router();

// Only these ORDER BY clauses can be chosen (never put user input into SQL text)
const ORDERS = {
  list: 't.list_year DESC, t.list_month DESC, avg_rpeak DESC',
  avg: 'avg_rpeak DESC, t.list_year DESC, t.list_month DESC',
};

async function loadResults(req) {
  const listId = intParam(req.query.list, 0); // 0 = all lists
  const order = ORDERS[req.query.order] ? req.query.order : 'list';
  const rows = await query(
    `SELECT t.list_id,
            CONCAT(t.list_year, '-', LPAD(t.list_month, 2, '0')) AS label,
            ct.name AS continent,
            AVG(r.rpeak) AS avg_rpeak,
            COUNT(*) AS systems
     FROM ranking r
     JOIN top_list t   ON t.list_id = r.list_id
     JOIN site s       ON s.site_id = r.site_id
     JOIN country co   ON co.country_id = s.country_id
     JOIN continent ct ON ct.continent_id = co.continent_id
     WHERE (? = 0 OR r.list_id = ?)
     GROUP BY t.list_id, t.list_year, t.list_month, ct.continent_id, ct.name
     ORDER BY ${ORDERS[order]}`,
    [listId, listId],
  );
  const max = Math.max(0, ...rows.map((r) => Number(r.avg_rpeak)));
  return { rows, max, listId, order };
}

// Full page
router.get('/', async (req, res, next) => {
  try {
    const [lists, results] = await Promise.all([getLists(), loadResults(req)]);
    res.render('rpeak', { title: 'Average Rpeak', lists, ...results });
  } catch (err) {
    next(err);
  }
});

// Only the result table (requested by HTMX when the filters change)
router.get('/results', async (req, res, next) => {
  try {
    res.render('partials/rpeak-results', { layout: false, ...(await loadResults(req)) });
  } catch (err) {
    next(err);
  }
});

module.exports = router;