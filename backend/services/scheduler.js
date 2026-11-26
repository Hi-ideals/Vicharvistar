const cron = require('node-cron');
const pool = require('../config/db');
const config = require('../config');

const push = require('./push');
async function publishScheduled() {
  const [due] = await pool.query("SELECT id FROM news WHERE status = 'scheduled' AND scheduled_at <= UTC_TIMESTAMP() AND is_breaking = 1");
  const [r] = await pool.query("UPDATE news SET status = 'published', published_at = COALESCE(scheduled_at, UTC_TIMESTAMP()), scheduled_at = NULL WHERE status = 'scheduled' AND scheduled_at <= UTC_TIMESTAMP()");
  if (r.affectedRows) console.log(`[scheduler] published ${r.affectedRows} scheduled article(s)`);
  due.forEach((d) => push.notifyBreaking(d.id).catch(() => {}));
  return r.affectedRows;
}
async function archiveOld() {
  if (!config.autoArchiveDays) return 0;
  const [r] = await pool.query("UPDATE news SET status = 'archived' WHERE status = 'published' AND is_featured = 0 AND published_at < UTC_TIMESTAMP() - INTERVAL ? DAY", [config.autoArchiveDays]);
  await pool.query('DELETE FROM news_views WHERE viewed_at < UTC_TIMESTAMP() - INTERVAL 400 DAY');
  if (r.affectedRows) console.log(`[scheduler] auto-archived ${r.affectedRows} article(s)`);
  return r.affectedRows;
}
function start() {
  cron.schedule('* * * * *', () => publishScheduled().catch((e) => console.error('[scheduler]', e.message)));
  cron.schedule('30 2 * * *', () => archiveOld().catch((e) => console.error('[scheduler]', e.message)));
  cron.schedule('* * * * *', () => require('./backup').tick().catch((e) => console.error('[backup]', e.message)));
  publishScheduled().catch(() => {});
}
module.exports = { start, publishScheduled, archiveOld };
