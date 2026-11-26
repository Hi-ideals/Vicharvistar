const mysql = require('mysql2/promise');
const config = require('./index');

const pool = mysql.createPool({
  ...config.db,
  waitForConnections: true,
  connectionLimit: 10,
  charset: 'utf8mb4',
  timezone: 'Z',
  dateStrings: true,
  namedPlaceholders: false,
});

// Every connection works in UTC so DATETIME values and UTC_TIMESTAMP() comparisons are consistent.
pool.pool.on('connection', (c) => c.query("SET time_zone = '+00:00'"));

module.exports = pool;
