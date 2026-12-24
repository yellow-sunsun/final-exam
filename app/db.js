// Connection pool to the MySQL database (settings come from compose.yaml)
const mysql = require('mysql2/promise');

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'top500',
  password: process.env.DB_PASSWORD || 'top500pass',
  database: process.env.DB_NAME || 'top500',
  charset: 'utf8mb4',
  waitForConnections: true,
  connectionLimit: 10,
});

// Run a parameterized query (prepared statement) and return the rows
async function query(sql, params = []) {
  const [rows] = await pool.execute(sql, params);
  return rows;
}

module.exports = { pool, query };