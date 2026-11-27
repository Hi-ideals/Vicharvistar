const crypto = require('crypto');
const pool = require('../config/db');
const settings = require('../services/settings');
const svc = require('../services/newsService');
const { ApiError, asyncHandler, paging, pageMeta } = require('../utils/http');
const { plain } = require('../utils/sanitize');

exports.settings = asyncHandler(async (_req, res) => res.json({ data: await settings.publicSettings() }));

exports.navigation = asyncHandler(async (_req, res) => {
  const [rows] = await pool.query('SELECT id, parent_id, label_kn, label_en, link_type, target_slug, custom_url FROM navigation_items WHERE is_active = 1 ORDER BY sort_order, id');
  const top = rows.filter((r) => !r.parent_id).map((r) => ({ ...r, children: [] }));
  const byId = new Map(top.map((r) => [r.id, r]));
  for (const r of rows) if (r.parent_id && byId.has(r.parent_id)) byId.get(r.parent_id).children.push(r);
  // A group with no visible children and no link of its own would be a dead menu entry, so hide it.
  res.json({ data: top.filter((r) => r.children.length || r.link_type !== 'custom' || r.custom_url) });
});

exports.categories = asyncHandler(async (_req, res) => {
  const [rows] = await pool.query('SELECT id, parent_id, slug, name_kn, name_en, description_kn, description_en, image, show_on_home, meta_title, meta_description FROM categories WHERE is_active = 1 ORDER BY sort_order, id');
  res.json({ data: rows });
});
exports.category = asyncHandler(async (req, res) => {
  const [[row]] = await pool.query('SELECT id, parent_id, slug, name_kn, name_en, description_kn, description_en, image, meta_title, meta_description FROM categories WHERE slug = ? AND is_active = 1', [req.params.slug]);
  if (!row) throw new ApiError(404, 'Category not found'); res.json({ data: row });
});
exports.districts = asyncHandler(async (_req, res) => {
  const [rows] = await pool.query('SELECT id, slug, name_kn, name_en, description_kn, description_en, image, meta_title, meta_description FROM districts WHERE is_active = 1 ORDER BY sort_order, id');
  res.json({ data: rows });
});
exports.district = asyncHandler(async (req, res) => {
  const [[row]] = await pool.query('SELECT id, slug, name_kn, name_en, description_kn, description_en, image, meta_title, meta_description FROM districts WHERE slug = ? AND is_active = 1', [req.params.slug]);
  if (!row) throw new ApiError(404, 'District not found'); res.json({ data: row });
});
exports.reporters = asyncHandler(async (_req, res) => {
  const [rows] = await pool.query('SELECT id, name_kn, name_en FROM reporters WHERE is_active = 1 ORDER BY name_en');
  res.json({ data: rows });
});

/* ads: served per position with date window; impression/click tracking */
exports.ads = asyncHandler(async (req, res) => {
  const where = ['is_active = 1', '(start_date IS NULL OR start_date <= UTC_TIMESTAMP())', '(end_date IS NULL OR end_date >= UTC_TIMESTAMP())'];
  const args = [];
  if (req.query.position) { where.push('position = ?'); args.push(req.query.position); }
  const [rows] = await pool.query(`SELECT id, title, position, desktop_image, mobile_image, link_url, html_code FROM advertisements WHERE ${where.join(' AND ')} ORDER BY sort_order, id`, args);
  res.json({ data: rows });
});
// Event popups: active, inside their date window, for the requested page type (home / other).
exports.popups = asyncHandler(async (req, res) => {
  const page = req.query.page === 'home' ? 'home' : 'other';
  const [rows] = await pool.query(`SELECT id, media_type, image, youtube_url, video_url, heading_kn, heading_en, body_kn, body_en, button_label_kn, button_label_en, button_url, show_on, frequency, delay_seconds, popup_width, image_height, image_fit,
      UNIX_TIMESTAMP(updated_at) AS version FROM popups
    WHERE is_active = 1 AND (start_date IS NULL OR start_date <= UTC_TIMESTAMP()) AND (end_date IS NULL OR end_date >= UTC_TIMESTAMP()) AND show_on IN ('all', ?)
    ORDER BY sort_order, id DESC LIMIT 1`, [page]);
  res.set('Cache-Control', 'public, max-age=60').json({ data: rows });
});
const ipHash = (req) => crypto.createHash('sha256').update(String(req.ip)).digest('hex');
// Site visitor counter: one row per visitor (hashed IP) per day. Returns today's and all-time unique visitors.
exports.visit = asyncHandler(async (req, res) => {
  await pool.query('INSERT IGNORE INTO site_visitors (visit_date, ip_hash) VALUES (CURDATE(), ?)', [ipHash(req)]);
  const [[r]] = await pool.query('SELECT (SELECT COUNT(*) FROM site_visitors WHERE visit_date = CURDATE()) AS today, (SELECT COUNT(DISTINCT ip_hash) FROM site_visitors) AS total');
  res.set('Cache-Control', 'no-store').json({ data: { today: Number(r.today), total: Number(r.total) } });
});
exports.adImpression = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const device = req.query.device === 'mobile' ? 'mobile' : 'desktop';
  const [r] = await pool.query("UPDATE advertisements SET impressions = impressions + 1 WHERE id = ? AND is_active = 1", [id]);
  if (r.affectedRows) await pool.query("INSERT INTO advertisement_analytics (advertisement_id, event_type, ip_hash, device) VALUES (?, 'impression', ?, ?)", [id, ipHash(req), device]);
  res.status(204).end();
});
exports.adClick = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const [[ad]] = await pool.query('SELECT id, link_url FROM advertisements WHERE id = ?', [id]);
  if (!ad || !/^https?:\/\//i.test(ad.link_url || '')) throw new ApiError(404, 'Advertisement not found');
  await pool.query('UPDATE advertisements SET clicks = clicks + 1 WHERE id = ?', [id]);
  await pool.query("INSERT INTO advertisement_analytics (advertisement_id, event_type, ip_hash, device) VALUES (?, 'click', ?, ?)", [id, ipHash(req), req.query.device === 'mobile' ? 'mobile' : 'desktop']);
  res.redirect(302, ad.link_url);
});
exports.adReport = asyncHandler(async (req, res) => {
  const days = Math.min(90, Math.max(1, Number(req.query.days) || 30));
  const [daily] = await pool.query(`SELECT DATE(created_at) day, SUM(event_type='impression') impressions, SUM(event_type='click') clicks FROM advertisement_analytics
    WHERE created_at >= UTC_TIMESTAMP() - INTERVAL ? DAY ${req.query.ad_id ? 'AND advertisement_id = ?' : ''} GROUP BY DATE(created_at) ORDER BY day`, req.query.ad_id ? [days, Number(req.query.ad_id)] : [days]);
  const [byAd] = await pool.query(`SELECT a.id, a.title, a.position, COALESCE(SUM(x.event_type='impression'),0) impressions, COALESCE(SUM(x.event_type='click'),0) clicks
    FROM advertisements a LEFT JOIN advertisement_analytics x ON x.advertisement_id = a.id AND x.created_at >= UTC_TIMESTAMP() - INTERVAL ? DAY GROUP BY a.id ORDER BY impressions DESC`, [days]);
  res.json({ data: { days, daily, ads: byAd.map((a) => ({ ...a, impressions: Number(a.impressions), clicks: Number(a.clicks), ctr: a.impressions > 0 ? +(a.clicks * 100 / a.impressions).toFixed(2) : 0 })) } });
});

/* videos */
exports.videos = asyncHandler(async (req, res) => {
  const { page, limit, offset } = paging(req, { defaultLimit: 12 });
  const where = ['v.is_published = 1', '(v.published_at IS NULL OR v.published_at <= UTC_TIMESTAMP())']; const args = [];
  if (req.query.category) { where.push('c.slug = ?'); args.push(req.query.category); }
  if (req.query.featured === '1') where.push('v.is_featured = 1');
  const w = where.join(' AND ');
  const [[{ total }]] = await pool.query(`SELECT COUNT(*) total FROM videos v LEFT JOIN categories c ON c.id = v.category_id WHERE ${w}`, args);
  const [rows] = await pool.query(`SELECT v.id, v.slug, v.title_kn, v.title_en, v.description_kn, v.description_en, v.source, v.youtube_id, v.video_url, v.thumbnail, v.is_featured, v.views, v.published_at,
    c.slug category_slug, c.name_kn category_name_kn, c.name_en category_name_en FROM videos v LEFT JOIN categories c ON c.id = v.category_id WHERE ${w} ORDER BY v.published_at DESC, v.id DESC LIMIT ? OFFSET ?`, [...args, limit, offset]);
  res.json({ data: rows, meta: pageMeta(page, limit, total) });
});
exports.video = asyncHandler(async (req, res) => {
  const [[v]] = await pool.query(`SELECT v.*, c.slug category_slug, c.name_kn category_name_kn, c.name_en category_name_en FROM videos v LEFT JOIN categories c ON c.id = v.category_id
    WHERE v.slug = ? AND v.is_published = 1`, [req.params.slug]);
  if (!v) throw new ApiError(404, 'Video not found');
  await pool.query('UPDATE videos SET views = views + 1 WHERE id = ?', [v.id]);
  const [related] = await pool.query('SELECT id, slug, title_kn, title_en, source, youtube_id, thumbnail, published_at FROM videos WHERE is_published = 1 AND id <> ? ORDER BY published_at DESC LIMIT 6', [v.id]);
  res.json({ data: { ...v, related } });
});

/* galleries */
exports.galleries = asyncHandler(async (req, res) => {
  const { page, limit, offset } = paging(req, { defaultLimit: 12 });
  const [[{ total }]] = await pool.query('SELECT COUNT(*) total FROM galleries WHERE is_published = 1');
  const [rows] = await pool.query(`SELECT g.id, g.slug, g.title_kn, g.title_en, g.description_kn, g.description_en, g.cover_image, g.event_date, g.created_at,
    (SELECT COUNT(*) FROM gallery_images gi WHERE gi.gallery_id = g.id) image_count FROM galleries g WHERE g.is_published = 1 ORDER BY g.event_date DESC, g.id DESC LIMIT ? OFFSET ?`, [limit, offset]);
  res.json({ data: rows, meta: pageMeta(page, limit, total) });
});
exports.gallery = asyncHandler(async (req, res) => {
  const [[g]] = await pool.query('SELECT * FROM galleries WHERE slug = ? AND is_published = 1', [req.params.slug]);
  if (!g) throw new ApiError(404, 'Gallery not found');
  const [images] = await pool.query('SELECT id, image_url, caption_kn, caption_en FROM gallery_images WHERE gallery_id = ? ORDER BY sort_order, id', [g.id]);
  res.json({ data: { ...g, images } });
});

/* pages */
exports.pages = asyncHandler(async (req, res) => {
  const lang = svc.normLang(req.query.lang);
  const [rows] = await pool.query(`SELECT p.slug, COALESCE(t.title, t2.title) title FROM pages p LEFT JOIN page_translations t ON t.page_id = p.id AND t.lang = ?
    LEFT JOIN page_translations t2 ON t2.page_id = p.id AND t2.lang = ? WHERE p.is_published = 1 AND p.show_in_footer = 1 ORDER BY p.sort_order`, [lang, svc.other(lang)]);
  res.json({ data: rows });
});
exports.page = asyncHandler(async (req, res) => {
  const lang = svc.normLang(req.query.lang);
  const [[p]] = await pool.query('SELECT id, slug FROM pages WHERE slug = ? AND is_published = 1', [req.params.slug]);
  if (!p) throw new ApiError(404, 'Page not found');
  const [trs] = await pool.query('SELECT * FROM page_translations WHERE page_id = ?', [p.id]);
  const tr = trs.find((t) => t.lang === lang) || trs[0];
  res.json({ data: { slug: p.slug, title: tr && tr.title, content: tr && tr.content, meta_title: tr && tr.meta_title, meta_description: tr && tr.meta_description, lang: tr && tr.lang } });
});

/* comments + newsletter + push opt-in */
exports.comments = asyncHandler(async (req, res) => {
  const [[n]] = await pool.query('SELECT id FROM news WHERE slug = ?', [req.params.slug]);
  if (!n) throw new ApiError(404, 'News not found');
  const [rows] = await pool.query("SELECT id, author_name, body, created_at FROM comments WHERE news_id = ? AND status = 'approved' ORDER BY id DESC LIMIT 100", [n.id]);
  res.json({ data: rows });
});
exports.addComment = asyncHandler(async (req, res) => {
  const s = await settings.all();
  if (s.comments_enabled !== '1') throw new ApiError(403, 'Comments are disabled');
  const [[n]] = await pool.query("SELECT id, allow_comments FROM news WHERE slug = ? AND status = 'published'", [req.params.slug]);
  if (!n || !n.allow_comments) throw new ApiError(404, 'News not found or comments closed');
  const { author_name, author_email, body } = req.valid;
  await pool.query('INSERT INTO comments (news_id, author_name, author_email, body, status) VALUES (?,?,?,?,?)', [n.id, author_name, author_email || null, body, 'pending']);
  res.status(201).json({ ok: true, message: 'Comment submitted and awaiting moderation' });
});
exports.subscribe = asyncHandler(async (req, res) => {
  await pool.query('INSERT INTO newsletter_subscribers (email, lang) VALUES (?, ?) ON DUPLICATE KEY UPDATE is_active = 1, lang = VALUES(lang)', [req.valid.email, req.body.lang === 'en' ? 'en' : 'kn']);
  res.status(201).json({ ok: true });
});
exports.pushKey = (_req, res) => res.json({ key: require('../services/push').publicKey() });
exports.pushSubscribe = asyncHandler(async (req, res) => {
  if (!require('../services/push').enabled) throw new ApiError(404, 'Push notifications are not enabled');
  const sub = req.body && req.body.subscription;
  if (!sub || !/^https:\/\//.test(sub.endpoint || '')) throw new ApiError(422, 'Invalid push subscription');
  await pool.query("DELETE FROM notifications WHERE type = 'push_subscription' AND push_endpoint = ?", [String(sub.endpoint).slice(0, 600)]);
  await pool.query("INSERT INTO notifications (user_id, type, title, push_endpoint, push_keys) VALUES (NULL, 'push_subscription', 'Browser push subscriber', ?, ?)", [String(sub.endpoint).slice(0, 600), JSON.stringify(sub.keys || {}).slice(0, 2000)]);
  res.status(201).json({ ok: true });
});
