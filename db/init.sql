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