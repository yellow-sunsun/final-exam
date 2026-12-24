// Feature 3: select a site and show all supercomputers on that site
const express = require('express');
const { query } = require('../db');
const { intParam } = require('../lookups');

const router = express.Router();

// Sites whose name matches the search text (most supercomputers first)
function searchSites(text) {
  // Escape LIKE wildcards typed by the user so they are matched literally
  const pattern = `%${String(text || '').trim().replace(/[\\%_]/g, '\\$&')}%`;
  return query(
    `SELECT s.site_id, s.name, co.name AS country, COUNT(DISTINCT r.system_id) AS systems
     FROM site s
     JOIN country co ON co.country_id = s.country_id
     JOIN ranking r  ON r.site_id = s.site_id
     WHERE s.name LIKE ?
     GROUP BY s.site_id, s.name, co.name
     ORDER BY systems DESC, s.name
     LIMIT 30`,
    [pattern],
  );
}

// One site with its country
async function getSite(siteId) {
  const rows = await query(
    `SELECT s.site_id, s.name, co.name AS country
     FROM site s JOIN country co ON co.country_id = s.country_id
     WHERE s.site_id = ?`,
    [siteId],
  );
  return rows[0];
}

// Every supercomputer that has been listed at the site. For each machine we
// show its most recent entry, its best rank and how many lists it appeared in.
function getSystems(siteId) {
  return query(
    `WITH entries AS (
       SELECT r.*,
              t.list_year * 100 + t.list_month AS ym,
              ROW_NUMBER() OVER (PARTITION BY r.system_id ORDER BY t.list_year DESC, t.list_month DESC) AS newest,
              MIN(r.rank_no) OVER (PARTITION BY r.system_id) AS best_rank,
              COUNT(*)       OVER (PARTITION BY r.system_id) AS appearances,
              MIN(t.list_year * 100 + t.list_month) OVER (PARTITION BY r.system_id) AS first_ym
       FROM ranking r
       JOIN top_list t ON t.list_id = r.list_id
       WHERE r.site_id = ?
     )
     SELECT e.system_id, e.computer, m.name AS manufacturer, sg.name AS segment,
            e.total_cores, e.rmax, e.rpeak, e.rank_no AS last_rank, e.ym AS last_ym,
            e.first_ym, e.best_rank, e.appearances
     FROM entries e
     JOIN manufacturer m ON m.manufacturer_id = e.manufacturer_id
     JOIN segment sg     ON sg.segment_id = e.segment_id
     WHERE e.newest = 1
     ORDER BY e.best_rank, e.system_id`,
    [siteId],
  );
}

async function loadSite(siteId) {
  const site = await getSite(siteId);
  return site ? { site, systems: await getSystems(siteId) } : { notFound: true };
}

// Full page; ?site=ID also shows that site's supercomputers (used after a reload,
// and when another page links here). Then the search box is filled with the site's name.
router.get('/', async (req, res, next) => {
  try {
    const siteId = intParam(req.query.site, 0);
    const detail = siteId ? await loadSite(siteId) : {};
    const q = req.query.q || (detail.site ? detail.site.name : '');
    const sites = await searchSites(q);
    res.render('sites', { title: 'Sites', q, sites, ...detail });
  } catch (err) {
    next(err);
  }
});

// Search results only (HTMX active search)
router.get('/search', async (req, res, next) => {
  try {
    res.render('partials/site-list', { layout: false, sites: await searchSites(req.query.q) });
  } catch (err) {
    next(err);
  }
});

// The supercomputers of one site only (HTMX)
router.get('/:id/systems', async (req, res, next) => {
  try {
    const detail = await loadSite(intParam(req.params.id, 0));
    res.status(detail.notFound ? 404 : 200).render('partials/site-systems', { layout: false, ...detail });
  } catch (err) {
    next(err);
  }
});

module.exports = router;