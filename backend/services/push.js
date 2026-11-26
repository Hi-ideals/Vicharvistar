// Browser push (Web Push + VAPID). Disabled automatically when VAPID keys are not configured.
const webpush = require('web-push');
const pool = require('../config/db');
const config = require('../config');

const pub = process.env.VAPID_PUBLIC_KEY; const priv = process.env.VAPID_PRIVATE_KEY;
const enabled = !!(pub && priv);
if (enabled) webpush.setVapidDetails(process.env.VAPID_SUBJECT || 'mailto:admin@example.com', pub, priv);

const publicKey = () => (enabled ? pub : null);

async function notifyBreaking(newsId) {
  if (!enabled) return { sent: 0 };
  const [[n]] = await pool.query(`SELECT n.slug, COALESCE((SELECT title FROM news_translations WHERE news_id = n.id AND lang='kn'), (SELECT title FROM news_translations WHERE news_id = n.id AND lang='en')) title,
    (SELECT COUNT(*) FROM news_translations WHERE news_id = n.id AND lang='kn') has_kn FROM news n WHERE n.id = ? AND n.status = 'published'`, [newsId]);
  if (!n) return { sent: 0 };
  const [subs] = await pool.query("SELECT id, push_endpoint, push_keys FROM notifications WHERE type = 'push_subscription'");
  const payload = JSON.stringify({ title: 'ತುರ್ತು ಸುದ್ದಿ / Breaking', body: n.title, url: `${config.siteUrl}/${n.has_kn ? 'kn' : 'en'}/news/${n.slug}` });
  let sent = 0;
  await Promise.all(subs.map(async (s) => {
    try { await webpush.sendNotification({ endpoint: s.push_endpoint, keys: JSON.parse(s.push_keys || '{}') }, payload); sent++; }
    catch (e) { if (e.statusCode === 404 || e.statusCode === 410) await pool.query('DELETE FROM notifications WHERE id = ?', [s.id]); }
  }));
  return { sent };
}
module.exports = { enabled, publicKey, notifyBreaking };
