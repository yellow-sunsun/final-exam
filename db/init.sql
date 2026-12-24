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