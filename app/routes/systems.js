// Feature 6 (own idea): search a supercomputer and follow its history through all lists
const express = require('express');
const { query } = require('../db');
const { intParam } = require('../lookups');

const router = express.Router();

// Supercomputers whose name (in any list) contains the text, or whose ID equals it.
// Each machine is shown with its most recent name and its best rank.
function searchSystems(text) {
  const raw = String(text || '').trim();
  const pattern = `%${raw.replace(/[\\%_]/g, '\\$&')}%`;
  const id = /^\d+$/.test(raw) ? Number(raw) : 0;
  return query(
    `WITH matches AS (
       SELECT DISTINCT system_id FROM ranking WHERE computer LIKE ? OR system_id = ?
     ),
     entries AS (
       SELECT r.system_id, r.computer, s.name AS site,
              ROW_NUMBER() OVER (PARTITION BY r.system_id ORDER BY t.list_year DESC, t.list_month DESC) AS newest,
              MIN(r.rank_no) OVER (PARTITION BY r.system_id) AS best_rank,
              COUNT(*)       OVER (PARTITION BY r.system_id) AS appearances
       FROM ranking r
       JOIN matches mt ON mt.system_id = r.system_id
       JOIN top_list t ON t.list_id = r.list_id
       JOIN site s     ON s.site_id = r.site_id
     )
     SELECT system_id, computer, site, best_rank, appearances
     FROM entries
     WHERE newest = 1
     ORDER BY best_rank, system_id
     LIMIT 30`,
    [pattern, id],
  );
}

// Every list entry of one supercomputer, oldest list first
async function getHistory(systemId) {
  const rows = await query(
    `SELECT CONCAT(t.list_year, '-', LPAD(t.list_month, 2, '0')) AS label,
            r.rank_no, r.computer, m.name AS manufacturer, sg.name AS segment,
            s.site_id, s.name AS site, co.name AS country,
            r.total_cores, r.rmax, r.rpeak, r.year_appear
     FROM ranking r
     JOIN top_list t     ON t.list_id = r.list_id
     JOIN manufacturer m ON m.manufacturer_id = r.manufacturer_id
     JOIN segment sg     ON sg.segment_id = r.segment_id
     JOIN site s         ON s.site_id = r.site_id
     JOIN country co     ON co.country_id = s.country_id
     WHERE r.system_id = ?
     ORDER BY t.list_year, t.list_month`,
    [systemId],
  );
  if (!rows.length) return null;
  // Bar length for the chart: rank 1 gives the longest bar, rank 500 the shortest
  rows.forEach((r) => { r.score = 501 - r.rank_no; });
  const latest = rows[rows.length - 1];
  const best = rows.reduce((a, b) => (b.rank_no < a.rank_no ? b : a));
  return { systemId, rows, latest, best };
}

// Search page
router.get('/', async (req, res, next) => {
  try {
    const q = req.query.q || '';
    res.render('systems', { title: 'Supercomputers', q, systems: await searchSystems(q) });
  } catch (err) {
    next(err);
  }
});

// Search results only (HTMX active search)
router.get('/search', async (req, res, next) => {
  try {
    res.render('partials/system-list', { layout: false, systems: await searchSystems(req.query.q) });
  } catch (err) {
    next(err);
  }
});

// History page of one supercomputer
router.get('/:id', async (req, res, next) => {
  try {
    const history = await getHistory(intParam(req.params.id, 0));
    if (!history) {
      return res.status(404).render('error', { title: 'Not found', message: 'This supercomputer does not exist.' });
    }
    res.render('system', { title: history.latest.computer, ...history });
  } catch (err) {
    next(err);
  }
});

module.exports = router;