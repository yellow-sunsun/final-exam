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

The project was built in the order below; each row lists every file of that step.

| Step | Files | What they do |
|---|---|---|
| 1. Repository | `README.md`<br>`.gitattributes`<br>`.gitignore`<br>`data/data.tsv` | Project documentation; keeps LF line endings and never changes the data file; lists what Git must not store; the given TOP500 data (9000 rows, tab-separated) |
| 2. Database & ETL | `db/init.sql` | Creates the 9 tables of the E-R model, then loads and cleans the data (Extract → Transform → Load) |
| 3. Docker | `compose.yaml` | Starts MySQL (which runs `db/init.sql` on its first start) and the web app with `docker compose up` |
| 4. Web app skeleton | `app/package.json`<br>`app/package-lock.json`<br>`app/app.js`<br>`app/db.js`<br>`app/helpers.js`<br>`app/lookups.js`<br>`app/views/layouts/main.handlebars`<br>`app/views/home.handlebars`<br>`app/views/error.handlebars`<br>`app/public/style.css` | npm packages and their exact versions; the Express app (routes, error pages); MySQL connection pool with prepared statements; number/date formatting for the views; shared drop-down queries and input checking; shared page layout with HTMX; home page; error page; style sheet |
| 5. Feature 1: average Rpeak | `app/routes/rpeak.js`<br>`app/views/rpeak.handlebars`<br>`app/views/partials/rpeak-results.handlebars` | Ordered average Rpeak per continent and per list |
| 6. Feature 2: continents | `app/routes/continents.js`<br>`app/views/continents.handlebars`<br>`app/views/partials/continents-results.handlebars` | Number of supercomputers per continent in a selected list |
| 7. Feature 3: sites | `app/routes/sites.js`<br>`app/views/sites.handlebars`<br>`app/views/partials/site-list.handlebars`<br>`app/views/partials/site-systems.handlebars` | Search a site, then show all its supercomputers |
| 8. Feature 4: countries | `app/routes/countries.js`<br>`app/views/countries.handlebars`<br>`app/views/partials/countries-results.handlebars` | Sites of a country ordered by number of supercomputers in a list |
| 9. Feature 5: rank range | `app/routes/ranks.js`<br>`app/views/ranks.handlebars`<br>`app/views/partials/ranks-results.handlebars` | Supercomputers of a list with a rank between min and max |
| 10. Feature 6 (extra): history | `app/routes/systems.js`<br>`app/views/systems.handlebars`<br>`app/views/partials/system-list.handlebars`<br>`app/views/system.handlebars` | Search a supercomputer and see its rank and performance in every list |

Every feature follows the same pattern: `app/routes/<feature>.js` handles the requests and queries the database, `app/views/<feature>.handlebars` is the full page, and `app/views/partials/<feature>-results.handlebars` is the part that HTMX replaces when a filter changes.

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
| 96 `Computer` values contain an invisible zero-width space (U+200B) | It is removed |

## SQL: table creation and ETL

All statements below are in [`db/init.sql`](db/init.sql). MySQL runs this file automatically the
first time the database container starts, so `docker compose up` creates the tables and loads the data.
The ETL works in three steps:

1. **Extract**: `LOAD DATA INFILE` copies `data/data.tsv`, unchanged, into a `staging` table.
2. **Transform**: `UPDATE` statements clean the staging data (segment codes, renamed countries, region suffixes, stray spaces).
3. **Load**: `INSERT INTO … SELECT` statements fill the normalized tables, parents first, replacing names by foreign keys.

```sql
-- =====================================================================
-- TOP500 database: table creation + ETL
-- Run automatically by the MySQL container on its first start.
-- =====================================================================

-- Use UTF-8 for this session so names such as "Universität" are stored correctly
SET NAMES utf8mb4;

-- Create the database (if it does not exist yet) and switch to it
CREATE DATABASE IF NOT EXISTS top500 CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE top500;

-- ---------------------------------------------------------------------
-- 1. Create the tables of the E-R model (parents first, then children)
-- ---------------------------------------------------------------------

-- Continents, e.g. "Asia"
CREATE TABLE continent (
    continent_id INT AUTO_INCREMENT PRIMARY KEY,
    name         VARCHAR(30) NOT NULL UNIQUE
);

-- UN SDG regions, e.g. "Eastern and South-Eastern Asia"
CREATE TABLE region (
    region_id INT AUTO_INCREMENT PRIMARY KEY,
    name      VARCHAR(80) NOT NULL UNIQUE
);

-- Countries; each country belongs to exactly one region and one continent
CREATE TABLE country (
    country_id   INT AUTO_INCREMENT PRIMARY KEY,
    name         VARCHAR(60) NOT NULL UNIQUE,
    region_id    INT NOT NULL,
    continent_id INT NOT NULL,
    FOREIGN KEY (region_id)    REFERENCES region (region_id),
    FOREIGN KEY (continent_id) REFERENCES continent (continent_id)
);

-- Sites (computing centers); site_id is the SiteID given in the data
CREATE TABLE site (
    site_id    INT PRIMARY KEY,
    name       VARCHAR(200) NOT NULL,
    country_id INT NOT NULL,
    FOREIGN KEY (country_id) REFERENCES country (country_id)
);

-- Manufacturers, e.g. "HPE"
CREATE TABLE manufacturer (
    manufacturer_id INT AUTO_INCREMENT PRIMARY KEY,
    name            VARCHAR(100) NOT NULL UNIQUE
);

-- Segments, e.g. "Research"
CREATE TABLE segment (
    segment_id INT AUTO_INCREMENT PRIMARY KEY,
    name       VARCHAR(30) NOT NULL UNIQUE
);

-- The published lists; list_id is the List number given in the data
CREATE TABLE top_list (
    list_id    INT PRIMARY KEY,
    list_year  SMALLINT NOT NULL,
    list_month TINYINT  NOT NULL,
    UNIQUE (list_year, list_month)
);

-- Supercomputers; system_id is the SystemID given in the data
CREATE TABLE supercomputer (
    system_id INT PRIMARY KEY
);

-- One row per supercomputer per list (resolves the many-to-many between
-- top_list and supercomputer). Everything that can change from one list
-- to the next for the same machine is stored here.
CREATE TABLE ranking (
    list_id         INT NOT NULL,
    system_id       INT NOT NULL,
    rank_no         SMALLINT NOT NULL,
    computer        VARCHAR(255) NOT NULL,
    manufacturer_id INT NOT NULL,
    segment_id      INT NOT NULL,
    site_id         INT NOT NULL,
    year_appear     SMALLINT NOT NULL,
    total_cores     INT NOT NULL,
    rmax            DOUBLE NOT NULL,   -- GFlop/s
    rpeak           DOUBLE NOT NULL,   -- GFlop/s
    PRIMARY KEY (list_id, system_id),
    UNIQUE (list_id, rank_no),
    FOREIGN KEY (list_id)         REFERENCES top_list (list_id),
    FOREIGN KEY (system_id)       REFERENCES supercomputer (system_id),
    FOREIGN KEY (manufacturer_id) REFERENCES manufacturer (manufacturer_id),
    FOREIGN KEY (segment_id)      REFERENCES segment (segment_id),
    FOREIGN KEY (site_id)         REFERENCES site (site_id)
);

-- ---------------------------------------------------------------------
-- 2. EXTRACT: load the raw file, unchanged, into a staging table
-- ---------------------------------------------------------------------

-- Staging table with exactly the 17 columns of data.tsv
CREATE TABLE staging (
    list_no      INT,
    year_no      SMALLINT,
    month_no     TINYINT,
    rank_no      SMALLINT,
    system_id    INT,
    manufacturer VARCHAR(100),
    computer     VARCHAR(255),
    rmax         DOUBLE,
    rpeak        DOUBLE,
    country      VARCHAR(60),
    year_appear  SMALLINT,
    total_cores  INT,
    segment      VARCHAR(30),
    site_id      INT,
    site         VARCHAR(200),
    region       VARCHAR(80),
    continent    VARCHAR(30)
);

-- Read the tab-separated file into the staging table, skipping the header line.
-- data.tsv is mounted into /data, the only folder MySQL may read (--secure-file-priv)
LOAD DATA INFILE '/data/data.tsv'
INTO TABLE staging
CHARACTER SET utf8mb4
FIELDS TERMINATED BY '\t'
LINES TERMINATED BY '\n'
IGNORE 1 LINES;

-- ---------------------------------------------------------------------
-- 3. TRANSFORM: clean the staging data
-- ---------------------------------------------------------------------

-- Lists 57-60 (2018-2019) store the segment as a number; translate the codes
-- to the names used in the other lists (found by matching the same SystemID)
UPDATE staging
SET segment = CASE segment
        WHEN '1' THEN 'Academic'
        WHEN '3' THEN 'Government'
        WHEN '4' THEN 'Industry'
        WHEN '5' THEN 'Others'
        WHEN '6' THEN 'Research'
        WHEN '7' THEN 'Vendor'
    END
WHERE segment REGEXP '^[0-9]+$';

-- Two countries were renamed between lists; use their current names
UPDATE staging SET country = 'South Korea' WHERE country = 'Korea, South';
UPDATE staging SET country = 'Czechia'     WHERE country = 'Czech Republic';

-- Remove the " (UN SDG)" suffix so every region has one single name
-- (Taiwan's region is written without the suffix)
UPDATE staging SET region = TRIM(REPLACE(region, '(UN SDG)', ''));

-- Remove leading/trailing spaces from text columns, and the invisible
-- zero-width spaces (U+200B) found in 96 computer descriptions
UPDATE staging
SET manufacturer = TRIM(manufacturer),
    computer     = TRIM(REPLACE(computer, CHAR(0xE2808B USING utf8mb4), '')),
    site         = TRIM(site);

-- ---------------------------------------------------------------------
-- 4. LOAD: fill the normalized tables from the cleaned staging data
--    (parents first so that every foreign key can be resolved)
-- ---------------------------------------------------------------------

-- Every distinct continent name
INSERT INTO continent (name)
SELECT DISTINCT continent FROM staging ORDER BY continent;

-- Every distinct region name
INSERT INTO region (name)
SELECT DISTINCT region FROM staging ORDER BY region;

-- Every distinct country, linked to its region and continent by name
INSERT INTO country (name, region_id, continent_id)
SELECT DISTINCT s.country, r.region_id, c.continent_id
FROM staging s
JOIN region    r ON r.name = s.region
JOIN continent c ON c.name = s.continent
ORDER BY s.country;

-- Every site once. A few sites were renamed over time, so each site takes
-- the name (and country) from the most recent list it appears in
INSERT INTO site (site_id, name, country_id)
SELECT s.site_id, MIN(s.site), MIN(co.country_id)
FROM staging s
JOIN (
    SELECT site_id, MAX(year_no * 100 + month_no) AS latest
    FROM staging
    GROUP BY site_id
) newest ON newest.site_id = s.site_id
        AND newest.latest  = s.year_no * 100 + s.month_no
JOIN country co ON co.name = s.country
GROUP BY s.site_id;

-- Every distinct manufacturer name
INSERT INTO manufacturer (name)
SELECT DISTINCT manufacturer FROM staging ORDER BY manufacturer;

-- Every distinct segment name (after the code translation above)
INSERT INTO segment (name)
SELECT DISTINCT segment FROM staging ORDER BY segment;

-- Every list with its year and month
INSERT INTO top_list (list_id, list_year, list_month)
SELECT DISTINCT list_no, year_no, month_no FROM staging;

-- Every supercomputer once
INSERT INTO supercomputer (system_id)
SELECT DISTINCT system_id FROM staging;

-- One ranking row per staging row; names are replaced by foreign keys
INSERT INTO ranking (list_id, system_id, rank_no, computer, manufacturer_id,
                     segment_id, site_id, year_appear, total_cores, rmax, rpeak)
SELECT s.list_no, s.system_id, s.rank_no, s.computer, m.manufacturer_id,
       sg.segment_id, s.site_id, s.year_appear, s.total_cores, s.rmax, s.rpeak
FROM staging s
JOIN manufacturer m  ON m.name  = s.manufacturer
JOIN segment      sg ON sg.name = s.segment;

-- The staging table is no longer needed once the data is loaded
DROP TABLE staging;
```

## Features

| # | Requirement | Page | How it works |
|---|---|---|---|
| 1 | Ordered average Rpeak per continent and per list | `/rpeak` | Optional list filter and a choice of ordering (by list, or by average); HTMX reloads only the table |
| 2 | Select a list → number of supercomputers per continent, descending | `/continents` | Choosing a list fetches the new table with `hx-get` |
| 3 | Select a site → all its supercomputers | `/sites` | Active search (`hx-trigger="input changed delay:300ms"`) lists matching sites; picking one loads its supercomputers and updates the URL (`hx-push-url`), so reloading the page works |
| 4 | Select a country and a list → its sites ordered by number of supercomputers | `/countries` | Two drop-downs; each site links to its page from feature 3 |
| 5 | Select a list → supercomputers with a rank between min and max | `/ranks` | Values below 1 become 1, above 500 become 500, and min/max are swapped if needed; the corrected values are written back into the boxes (`hx-swap-oob`) |
| 6 | **Extra:** supercomputer history | `/systems` | Search a machine by name or system ID and see its rank, cores, Rmax and Rpeak in every list, with a bar chart of its rank |

### Technologies

- **Presentation**: HTML + CSS, Handlebars templates, [HTMX](https://htmx.org/) (served from the npm package, no CDN). `hx-boost` makes navigation between pages use AJAX.
- **Application**: Node.js + Express 5 (`app/app.js`, one router per feature in `app/routes/`).
- **Data**: MySQL 8.4 with the normalized schema above. Every query uses placeholders (prepared statements), so user input can never change the SQL.

### Development

The app does not restart automatically. After editing a `.js` file in `app/`, run:

```bash
docker compose restart app
```

To rebuild the database from scratch (for example after changing `db/init.sql`):

```bash
docker compose down -v
docker compose up
```