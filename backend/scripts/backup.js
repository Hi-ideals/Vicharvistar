// Usage: npm run backup            (database only)
//        npm run backup -- --uploads  (database + uploads zip)
const backup = require('../services/backup');
const pool = require('../config/db');
(async () => {
  try {
    const r = await backup.run('manual', { includeUploads: process.argv.includes('--uploads') });
    console.log(`Backup saved in ${backup.BACKUP_DIR}\\manual: ${r.files.map((f) => f.name).join(', ')}`);
  } catch (e) { console.error('Backup failed:', e.message); process.exitCode = 1; } finally { await pool.end(); }
})();
