# TOP500 Supercomputers Explorer — SE 2026 Final Exam

A three-tier web application (HTML + CSS + Express + HTMX + MySQL) for exploring the
[TOP500](https://www.top500.org/lists/top500/) supercomputer lists from June 2018 to November 2026.

## Quick start

```bash
git clone https://github.com/yellow-sunsun/final-exam.git
cd final-exam
docker compose up
```

Then open <http://localhost:3000>.

## Files

| File | What it does |
|---|---|
| `README.md` | Project overview: how to run it, the files, the database design, the SQL and the features |
| `.gitattributes` | Tells Git to keep LF line endings, and never to change `data/data.tsv` |
| `.gitignore` | Lists what Git must not store: `node_modules/`, `.env`, log files |
| `data/data.tsv` | The given TOP500 data (un-normalized), tab-separated, 9000 rows |

## Database design (E-R model)

_To be added._

## SQL: table creation and ETL

_To be added._

## Features

_To be added._