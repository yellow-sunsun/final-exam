// Feature 5: select a list and show the supercomputers whose rank is in [min, max]
const express = require('express');
const { query } = require('../db');
const { getLists, intParam } = require('../lookups');

const router = express.Router();

// Read a whole number from the query string (any sign), or return the fallback
function toInt(value, fallback) {
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) ? n : fallback;
}

// Keep a rank inside 1..500 and note the correction
function clampRank(label, value, notes) {
  if (value < 1) { notes.push(`${label} was below 1, so 1 was used.`); return 1; }
  if (value > 500) { notes.push(`${label} was above 500, so 500 was used.`); return 500; }
  return value;
}

// Read min/max from the query string and keep them inside 1..500
function readRange(q) {
  const notes = [];
  let min = clampRank('Min', toInt(q.min, 1), notes);
  let max = clampRank('Max', toInt(q.max, 10), notes);
  if (min > max) { [min, max] = [max, min]; notes.push('Min was larger than max, so they were swapped.'); }
  return { min, max, notes };
}

async function loadResults(listId, range) {
  const rows = await query(
    `SELECT r.rank_no, r.system_id, r.computer, m.name AS manufacturer,
            s.site_id, s.name AS site, co.name AS country,
            r.total_cores, r.rmax, r.rpeak
     FROM ranking r
     JOIN manufacturer m ON m.manufacturer_id = r.manufacturer_id
     JOIN site s         ON s.site_id = r.site_id
     JOIN country co     ON co.country_id = s.country_id
     WHERE r.list_id = ? AND r.rank_no BETWEEN ? AND ?
     ORDER BY r.rank_no`,
    [listId, range.min, range.max],
  );
  return { rows, listId, ...range };
}

// Full page (defaults: newest list, ranks 1-10)
router.get('/', async (req, res, next) => {
  try {
    const lists = await getLists();
    const listId = intParam(req.query.list, lists[0].list_id);
    res.render('ranks', { title: 'Rank range', lists, ...(await loadResults(listId, readRange(req.query))) });
  } catch (err) {
    next(err);
  }
});

// Only the result table (HTMX)
router.get('/results', async (req, res, next) => {
  try {
    const lists = await getLists();
    const listId = intParam(req.query.list, lists[0].list_id);
        res.render('partials/ranks-results', { layout: false, oob: true, ...(await loadResults(listId, readRange(req.query))) });
  } catch (err) {
    next(err);
  }
});

module.exports = router;