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
| `db/init.sql` | Creates the database tables and loads the data (ETL); MySQL runs it automatically on first start |

## Database design (E-R model)

Physical model, in third normal form, with no many-to-many relationships
(the many-to-many between lists and supercomputers is resolved by the `RANKING` table).

```mermaid
erDiagram
    CONTINENT ||--o{ COUNTRY : "contains"
    REGION ||--o{ COUNTRY : "contains"
    COUNTRY ||--o{ SITE : "hosts"
    SITE ||--o{ RANKING : "is located at"
    MANUFACTURER ||--o{ RANKING : "builds"
    SEGMENT ||--o{ RANKING : "classifies"
    TOP_LIST ||--o{ RANKING : "includes"
    SUPERCOMPUTER ||--o{ RANKING : "appears in"

    CONTINENT {
        int continent_id PK
        varchar name UK
    }
    REGION {
        int region_id PK
        varchar name UK
    }
    COUNTRY {
        int country_id PK
        varchar name UK
        int region_id FK
        int continent_id FK
    }
    SITE {
        int site_id PK "SiteID from the data"
        varchar name
        int country_id FK
    }
    MANUFACTURER {
        int manufacturer_id PK
        varchar name UK
    }
    SEGMENT {
        int segment_id PK
        varchar name UK
    }
    TOP_LIST {
        int list_id PK "List from the data"
        smallint list_year
        tinyint list_month
    }
    SUPERCOMPUTER {
        int system_id PK "SystemID from the data"
    }
    RANKING {
        int list_id PK, FK
        int system_id PK, FK
        smallint rank_no UK "unique within a list"
        varchar computer
        int manufacturer_id FK
        int segment_id FK
        int site_id FK
        smallint year_appear
        int total_cores
        double rmax "GFlop/s"
        double rpeak "GFlop/s"
    }
```

### Why this design is in 1NF, 2NF and 3NF

The given data has one row per (list, supercomputer). Checking the data showed which columns
depend on what:

| Dependency found in the data | Consequence |
|---|---|
| `List → Year, Month` | Year and month are moved to `TOP_LIST` |
| `Country → Region, Continent` | Region and continent are stored once per country in `COUNTRY` |
| `Region ↛ Continent` (a region can span two continents) | The continent is stored on `COUNTRY`, not on `REGION` |
| `SiteID → Site, Country` | Site name and country are stored once per site in `SITE` |
| `(List, SystemID) → Rank, Computer, Manufacturer, Segment, SiteID, YearAppear, TotalCores, Rmax, Rpeak` | These can **change between lists for the same supercomputer**, so they belong to `RANKING`, whose key is (list, system) |
| `(List, Rank) → SystemID` | `rank_no` is unique within a list |

- **1NF**: every column holds one atomic value and every table has a primary key.
- **2NF**: the only composite key is `RANKING(list_id, system_id)`; every non-key column there
  depends on the whole key (they change from list to list), not on `system_id` alone.
- **3NF**: no non-key column depends on another non-key column. Values that did
  (`Country → Continent`, `SiteID → Country`, `List → Year`, names of manufacturers and segments)
  were moved into their own tables and replaced by foreign keys.

### Data cleaning decisions (done in the ETL)

| Problem in the given data | How it is handled |
|---|---|
| `Segment` is a number (1, 3, 4, 5, 6, 7) in the 2018–2019 lists and a name in the others | Codes are translated: 1 Academic, 3 Government, 4 Industry, 5 Others, 6 Research, 7 Vendor (found by matching the same `SystemID` across lists) |
| Some countries were renamed: `Korea, South` / `South Korea`, `Czech Republic` / `Czechia` | The current names `South Korea` and `Czechia` are used |
| Region names carry a ` (UN SDG)` suffix, except Taiwan's | The suffix is removed so the same region has one name |
| Some `SiteID`s appear with slightly different names over time | Each site keeps the name it has in its most recent list |
| The header says `TFlop/s`, but values are in GFlop/s (e.g. Summit's 122.3 PFlop/s is `122300000`) | Values are stored unchanged; the web pages display TFlop/s |

## SQL: table creation and ETL

_To be added._

## Features

_To be added._