// Applies every *.sql file in this folder once, in filename order.
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const config = require('../config');

(async () => {
  const conn = await mysql.createConnection({ ...config.db, multipleStatements: true, charset: 'utf8mb4' });
  try {
    await conn.query(`CREATE TABLE IF NOT EXISTS schema_migrations (name VARCHAR(190) PRIMARY KEY, applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP) ENGINE=InnoDB`);
    const [rows] = await conn.query('SELECT name FROM schema_migrations');
    const done = new Set(rows.map((r) => r.name));
    const files = fs.readdirSync(__dirname).filter((f) => f.endsWith('.sql')).sort();
    for (const f of files) {
      if (done.has(f)) { console.log(`skip   ${f}`); continue; }
      const sql = fs.readFileSync(path.join(__dirname, f), 'utf8');
      for (const stmt of sql.split(/;\s*(?:\r?\n|$)/).map((x) => x.trim()).filter((x) => x && !/^(--[^\n]*\n?)+$/.test(x))) {
        try { await conn.query(stmt); } catch (e) {
          console.error(`\nFailed in ${f} on:\n${stmt.slice(0, 300)}\n`);
          throw e;
        }
      }
      await conn.query('INSERT INTO schema_migrations (name) VALUES (?)', [f]);
      console.log(`applied ${f}`);
    }
    console.log('Migrations complete.');
  } catch (e) {
    console.error('Migration failed:', e.message);
    process.exitCode = 1;
  } finally {
    await conn.end();
  }
})();