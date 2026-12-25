// TOP500 Explorer: Express + Handlebars + HTMX on top of the normalized MySQL database
const path = require('path');
const express = require('express');
const { engine } = require('express-handlebars');
const helpers = require('./helpers');
const { query } = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;

// View engine: Handlebars with a shared layout (views/layouts/main.handlebars)
app.engine('handlebars', engine({ helpers }));
app.set('view engine', 'handlebars');
app.set('views', path.join(__dirname, 'views'));

// Static files: our CSS, and HTMX served from its npm package (no CDN needed)
app.use(express.static(path.join(__dirname, 'public')));
app.use('/vendor/htmx', express.static(path.join(__dirname, 'node_modules', 'htmx.org', 'dist')));

// Home page: a short overview of what is in the database
app.get('/', async (req, res, next) => {
  try {
    const [stats] = await query(`
      SELECT (SELECT COUNT(*) FROM top_list)      AS lists,
             (SELECT COUNT(*) FROM supercomputer) AS systems,
             (SELECT COUNT(*) FROM site)          AS sites,
             (SELECT COUNT(*) FROM country)       AS countries,
             (SELECT COUNT(*) FROM ranking)       AS rankings`);
    const [range] = await query(`
      SELECT MIN(list_year * 100 + list_month) AS first, MAX(list_year * 100 + list_month) AS last
      FROM top_list`);
    res.render('home', { title: 'Home', stats, range });
  } catch (err) {
    next(err);
  }
});

// Feature routes (each feature lives in its own file in routes/)

app.use('/rpeak', require('./routes/rpeak'));
app.use('/continents', require('./routes/continents'));
app.use('/sites', require('./routes/sites'));
app.use('/countries', require('./routes/countries'));
app.use('/ranks', require('./routes/ranks'));
app.use('/systems', require('./routes/systems'));

// 404 for anything else
app.use((req, res) => {
  res.status(404).render('error', { title: 'Not found', message: `No page at ${req.path}` });
});

// Error handler: show a readable message instead of a stack trace
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).render('error', { title: 'Error', message: err.message });
});

app.listen(PORT, () => console.log(`TOP500 Explorer listening on http://localhost:${PORT}`));

