// Usage: npm run restore -- <path-to-db-....sql.gz>
const path = require('path');
const readline = require('readline');
const backup = require('../services/backup');
const pool = require('../config/db');
(async () => {
  const file = process.argv[2];
  if (!file) { console.error('Usage: npm run restore -- <path to db-YYYY-MM-DD_HHMM.sql.gz>'); process.exit(1); }
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const answer = await new Promise((r) => rl.question('This REPLACES the current database with the backup. Type RESTORE to continue: ', r)); rl.close();
  if (answer.trim() !== 'RESTORE') { console.log('Cancelled.'); await pool.end(); return; }
  try { const r = await backup.restoreFromFile(path.resolve(file)); console.log(`Restore complete (${r.statements} statements). A safety copy of the previous data is in backups/pre-restore.`); }
  catch (e) { console.error('Restore failed:', e.message); process.exitCode = 1; } finally { await pool.end(); }
})();
