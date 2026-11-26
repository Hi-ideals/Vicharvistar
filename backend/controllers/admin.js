const bcrypt = require('bcrypt');
const pool = require('../config/db');
const { ApiError, asyncHandler, paging, pageMeta } = require('../utils/http');
const { plain, richText } = require('../utils/sanitize');
const { audit } = require('../services/audit');
const { uniqueSlug } = require('../utils/slug');

/* ---------------- galleries: images ---------------- */
exports.galleryGet = asyncHandler(async (req, res) => {
  const [[g]] = await pool.query('SELECT * FROM galleries WHERE id = ?', [req.id]);
  if (!g) throw new ApiError(404, 'Gallery not found');
  const [images] = await pool.query('SELECT * FROM gallery_images WHERE gallery_id = ? ORDER BY sort_order, id', [req.id]);
  res.json({ data: { ...g, images } });
});
exports.galleryAddImages = asyncHandler(async (req, res) => {
  const [[g]] = await pool.query('SELECT id, cover_image FROM galleries WHERE id = ?', [req.id]);
  if (!g) throw new ApiError(404, 'Gallery not found');
  const items = Array.isArray(req.body.images) ? req.body.images : [];
  if (!items.length) throw new ApiError(400, 'images array required');
  const [[{ m }]] = await pool.query('SELECT COALESCE(MAX(sort_order),0) m FROM gallery_images WHERE gallery_id = ?', [req.id]);
  let order = m;
  for (const it of items.slice(0, 50)) {
    let url = it.image_url; let mediaId = it.media_id ? Number(it.media_id) : null;
    if (mediaId) { const [[md]] = await pool.query("SELECT url FROM media WHERE id = ? AND type='image'", [mediaId]); if (!md) continue; url = md.url; }
    if (!url || !/^(https?:\/\/|\/uploads\/)/.test(url)) continue;
    await pool.query('INSERT INTO gallery_images (gallery_id, media_id, image_url, caption_kn, caption_en, sort_order) VALUES (?,?,?,?,?,?)',
      [req.id, mediaId, url, plain(it.caption_kn || '').slice(0, 500) || null, plain(it.caption_en || '').slice(0, 500) || null, ++order]);
    if (!g.cover_image) { await pool.query('UPDATE galleries SET cover_image = ? WHERE id = ?', [url, req.id]); g.cover_image = url; }
  }
  await audit(req, 'add_images', 'gallery', req.id);
  const [images] = await pool.query('SELECT * FROM gallery_images WHERE gallery_id = ? ORDER BY sort_order, id', [req.id]);
  res.status(201).json({ data: images });
});
exports.galleryUpdateImage = asyncHandler(async (req, res) => {
  const b = req.body; const sets = []; const args = [];
  if (b.caption_kn !== undefined) { sets.push('caption_kn = ?'); args.push(plain(b.caption_kn).slice(0, 500) || null); }
  if (b.caption_en !== undefined) { sets.push('caption_en = ?'); args.push(plain(b.caption_en).slice(0, 500) || null); }
  if (b.sort_order !== undefined) { sets.push('sort_order = ?'); args.push(Number(b.sort_order) || 0); }
  if (!sets.length) throw new ApiError(400, 'Nothing to update');
  const [r] = await pool.query(`UPDATE gallery_images SET ${sets.join(', ')} WHERE id = ?`, [...args, req.id]);
  if (!r.affectedRows) throw new ApiError(404, 'Image not found');
  res.json({ ok: true });
});
exports.galleryDeleteImage = asyncHandler(async (req, res) => {
  const [r] = await pool.query('DELETE FROM gallery_images WHERE id = ?', [req.id]);
  if (!r.affectedRows) throw new ApiError(404, 'Image not found');
  res.json({ ok: true });
});

/* ---------------- pages ---------------- */
exports.pagesList = asyncHandler(async (_req, res) => {
  const [rows] = await pool.query(`SELECT p.*, (SELECT title FROM page_translations WHERE page_id = p.id AND lang='kn') title_kn,
    (SELECT title FROM page_translations WHERE page_id = p.id AND lang='en') title_en FROM pages p ORDER BY p.sort_order, p.id`);
  res.json({ data: rows });
});
async function pageFull(id) {
  const [[p]] = await pool.query('SELECT * FROM pages WHERE id = ?', [id]);
  if (!p) return null;
  const [trs] = await pool.query('SELECT * FROM page_translations WHERE page_id = ?', [id]);
  return { ...p, translations: Object.fromEntries(trs.map((t) => [t.lang, t])) };
}
exports.pageGet = asyncHandler(async (req, res) => { const p = await pageFull(req.id); if (!p) throw new ApiError(404, 'Page not found'); res.json({ data: p }); });
async function savePage(id, b) {
  for (const lang of ['kn', 'en']) {
    const t = b.translations && b.translations[lang]; if (!t) continue;
    const title = plain(t.title || ''); if (!title) throw new ApiError(422, 'Validation failed', { [`translations.${lang}.title`]: 'Required' });
    await pool.query(`INSERT INTO page_translations (page_id, lang, title, content, meta_title, meta_description) VALUES (?,?,?,?,?,?)
      ON DUPLICATE KEY UPDATE title=VALUES(title), content=VALUES(content), meta_title=VALUES(meta_title), meta_description=VALUES(meta_description)`,
    [id, lang, title, richText(t.content || ''), plain(t.meta_title || '').slice(0, 255) || null, plain(t.meta_description || '').slice(0, 500) || null]);
  }
}
exports.pageCreate = asyncHandler(async (req, res) => {
  const t = req.body.translations || {};
  const src = req.body.slug || (t.en && t.en.title) || (t.kn && t.kn.title);
  if (!src) throw new ApiError(422, 'Validation failed', { translations: 'Provide a title' });
  const slug = await uniqueSlug('pages', src, { fallbackPrefix: 'page' });
  const [r] = await pool.query('INSERT INTO pages (slug, is_published, show_in_footer, sort_order) VALUES (?,?,?,?)', [slug, req.body.is_published === false ? 0 : 1, req.body.show_in_footer === false ? 0 : 1, Number(req.body.sort_order) || 0]);
  await savePage(r.insertId, req.body);
  await audit(req, 'create', 'page', r.insertId);
  res.status(201).json({ data: await pageFull(r.insertId) });
});
exports.pageUpdate = asyncHandler(async (req, res) => {
  const p = await pageFull(req.id); if (!p) throw new ApiError(404, 'Page not found');
  const sets = []; const args = [];
  if (req.body.is_published !== undefined) { sets.push('is_published = ?'); args.push(req.body.is_published ? 1 : 0); }
  if (req.body.show_in_footer !== undefined) { sets.push('show_in_footer = ?'); args.push(req.body.show_in_footer ? 1 : 0); }
  if (req.body.sort_order !== undefined) { sets.push('sort_order = ?'); args.push(Number(req.body.sort_order) || 0); }
  if (sets.length) await pool.query(`UPDATE pages SET ${sets.join(', ')} WHERE id = ?`, [...args, req.id]);
  await savePage(req.id, req.body);
  await audit(req, 'update', 'page', req.id);
  res.json({ data: await pageFull(req.id) });
});
exports.pageDelete = asyncHandler(async (req, res) => {
  const [r] = await pool.query('DELETE FROM pages WHERE id = ?', [req.id]);
  if (!r.affectedRows) throw new ApiError(404, 'Page not found');
  await audit(req, 'delete', 'page', req.id); res.json({ ok: true });
});

/* ---------------- users & roles ---------------- */
exports.rolesList = asyncHandler(async (_req, res) => {
  const [roles] = await pool.query('SELECT * FROM roles ORDER BY id');
  const [rp] = await pool.query('SELECT rp.role_id, p.name FROM role_permissions rp JOIN permissions p ON p.id = rp.permission_id');
  res.json({ data: roles.map((r) => ({ ...r, permissions: rp.filter((x) => x.role_id === r.id).map((x) => x.name) })) });
});
exports.usersList = asyncHandler(async (req, res) => {
  const { page, limit, offset } = paging(req, { defaultLimit: 20 });
  const where = []; const args = [];
  if (req.query.role) { where.push('r.slug = ?'); args.push(req.query.role); }
  if (req.query.q) { where.push('(u.name LIKE ? OR u.email LIKE ?)'); const l = `%${String(req.query.q).slice(0, 80)}%`; args.push(l, l); }
  const w = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const [[{ total }]] = await pool.query(`SELECT COUNT(*) total FROM users u JOIN roles r ON r.id = u.role_id ${w}`, args);
  const [rows] = await pool.query(`SELECT u.id, u.name, u.email, u.phone, u.is_active, u.last_login_at, u.created_at, r.id role_id, r.slug role, r.name role_name
    FROM users u JOIN roles r ON r.id = u.role_id ${w} ORDER BY u.id DESC LIMIT ? OFFSET ?`, [...args, limit, offset]);
  res.json({ data: rows, meta: pageMeta(page, limit, total) });
});
async function assertCanAssignRole(actor, roleId) {
  const [[role]] = await pool.query('SELECT slug FROM roles WHERE id = ?', [roleId]);
  if (!role) throw new ApiError(422, 'Validation failed', { role_id: 'Role does not exist' });
  if (role.slug === 'super_admin' && actor.role !== 'super_admin') throw new ApiError(403, 'Only a Super Admin can assign the Super Admin role');
  return role;
}
exports.userGet = asyncHandler(async (req, res) => {
  const [[u]] = await pool.query(`SELECT u.id, u.name, u.email, u.phone, u.is_active, u.last_login_at, u.created_at, r.id role_id, r.slug role, r.name role_name
    FROM users u JOIN roles r ON r.id = u.role_id WHERE u.id = ?`, [req.id]);
  if (!u) throw new ApiError(404, 'User not found');
  res.json({ data: u });
});
exports.userCreate = asyncHandler(async (req, res) => {
  const b = req.valid;
  await assertCanAssignRole(req.user, b.role_id);
  if (!b.password || b.password.length < 10) throw new ApiError(422, 'Validation failed', { password: 'At least 10 characters' });
  const [r] = await pool.query('INSERT INTO users (role_id, name, email, password_hash, phone, is_active) VALUES (?,?,?,?,?,?)',
    [b.role_id, b.name, b.email, await bcrypt.hash(b.password, 12), b.phone || null, b.is_active ?? 1]);
  await audit(req, 'create', 'user', r.insertId, { email: b.email, role_id: b.role_id });
  res.status(201).json({ data: { id: r.insertId, name: b.name, email: b.email, role_id: b.role_id } });
});
exports.userUpdate = asyncHandler(async (req, res) => {
  const b = req.valid;
  const [[target]] = await pool.query('SELECT u.id, r.slug role FROM users u JOIN roles r ON r.id = u.role_id WHERE u.id = ?', [req.id]);
  if (!target) throw new ApiError(404, 'User not found');
  if (target.role === 'super_admin' && req.user.role !== 'super_admin') throw new ApiError(403, 'Only a Super Admin can modify a Super Admin');
  if (b.role_id) await assertCanAssignRole(req.user, b.role_id);
  if (req.id === req.user.id && (b.is_active === 0 || (b.role_id && target.role === 'super_admin' && b.role_id !== undefined))) {
    const [[sa]] = await pool.query("SELECT id FROM roles WHERE slug='super_admin'");
    if (b.is_active === 0 || b.role_id !== sa.id) throw new ApiError(422, 'You cannot deactivate or demote your own account');
  }
  const sets = []; const args = [];
  for (const k of ['name', 'email', 'phone', 'role_id', 'is_active']) if (k in b) { sets.push(`${k} = ?`); args.push(b[k]); }
  if (b.password) {
    if (b.password.length < 10) throw new ApiError(422, 'Validation failed', { password: 'At least 10 characters' });
    sets.push('password_hash = ?', 'token_version = token_version + 1'); args.push(await bcrypt.hash(b.password, 12));
  }
  if (b.is_active === 0) sets.push('token_version = token_version + 1');
  if (!sets.length) throw new ApiError(400, 'Nothing to update');
  await pool.query(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`, [...args, req.id]);
  await audit(req, 'update', 'user', req.id, { fields: Object.keys(b).filter((k) => k !== 'password') });
  res.json({ ok: true });
});
exports.userDelete = asyncHandler(async (req, res) => {
  if (req.id === req.user.id) throw new ApiError(422, 'You cannot delete your own account');
  const [[t]] = await pool.query('SELECT r.slug role FROM users u JOIN roles r ON r.id = u.role_id WHERE u.id = ?', [req.id]);
  if (!t) throw new ApiError(404, 'User not found');
  if (t.role === 'super_admin' && req.user.role !== 'super_admin') throw new ApiError(403, 'Only a Super Admin can delete a Super Admin');
  await pool.query('DELETE FROM users WHERE id = ?', [req.id]);
  await audit(req, 'delete', 'user', req.id); res.json({ ok: true });
});

/* ---------------- reporters ---------------- */
async function reporterFull(id) {
  const [[r]] = await pool.query(`SELECT r.*, u.email, u.is_active AS login_active FROM reporters r LEFT JOIN users u ON u.id = r.user_id WHERE r.id = ?`, [id]);
  if (!r) return null;
  const [d] = await pool.query('SELECT district_id FROM reporter_districts WHERE reporter_id = ?', [id]);
  const [c] = await pool.query('SELECT category_id FROM reporter_categories WHERE reporter_id = ?', [id]);
  const [[cnt]] = await pool.query('SELECT COUNT(*) total, SUM(status=\'published\') published FROM news WHERE reporter_id = ?', [id]);
  return { ...r, district_ids: d.map((x) => x.district_id), category_ids: c.map((x) => x.category_id), news_total: cnt.total, news_published: Number(cnt.published || 0) };
}
async function syncRel(table, col, repId, ids) {
  await pool.query(`DELETE FROM \`${table}\` WHERE reporter_id = ?`, [repId]);
  for (const id of [...new Set((ids || []).map(Number).filter((n) => Number.isInteger(n) && n > 0))]) await pool.query(`INSERT IGNORE INTO \`${table}\` (reporter_id, \`${col}\`) VALUES (?,?)`, [repId, id]);
}
exports.reportersList = asyncHandler(async (req, res) => {
  const { page, limit, offset } = paging(req, { defaultLimit: 30 });
  const w = req.query.q ? 'WHERE r.name_en LIKE ? OR r.name_kn LIKE ?' : ''; const a = req.query.q ? [`%${String(req.query.q).slice(0, 80)}%`, `%${String(req.query.q).slice(0, 80)}%`] : [];
  const [[{ total }]] = await pool.query(`SELECT COUNT(*) total FROM reporters r ${w}`, a);
  const [rows] = await pool.query(`SELECT r.*, u.email, d.name_en AS district_name_en, d.name_kn AS district_name_kn,
    (SELECT COUNT(*) FROM news n WHERE n.reporter_id = r.id) AS news_count FROM reporters r LEFT JOIN users u ON u.id = r.user_id LEFT JOIN districts d ON d.id = r.district_id ${w}
    ORDER BY r.id DESC LIMIT ? OFFSET ?`, [...a, limit, offset]);
  res.json({ data: rows, meta: pageMeta(page, limit, total) });
});
exports.reporterGet = asyncHandler(async (req, res) => { const r = await reporterFull(req.id); if (!r) throw new ApiError(404, 'Reporter not found'); res.json({ data: r }); });
exports.reporterCreate = asyncHandler(async (req, res) => {
  const b = req.valid; const body = req.body;
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    let userId = null;
    if (body.login_email) {
      const email = String(body.login_email).trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ApiError(422, 'Validation failed', { login_email: 'Invalid email' });
      if (!body.login_password || String(body.login_password).length < 10) throw new ApiError(422, 'Validation failed', { login_password: 'At least 10 characters' });
      const [[role]] = await conn.query("SELECT id FROM roles WHERE slug='reporter'");
      const [u] = await conn.query('INSERT INTO users (role_id, name, email, password_hash) VALUES (?,?,?,?)', [role.id, b.name_en, email, await bcrypt.hash(String(body.login_password), 12)]);
      userId = u.insertId;
    }
    const [r] = await conn.query('INSERT INTO reporters (user_id, name_kn, name_en, bio, photo, district_id, is_active) VALUES (?,?,?,?,?,?,?)',
      [userId, b.name_kn, b.name_en, b.bio || null, b.photo || null, b.district_id || null, b.is_active ?? 1]);
    await conn.commit();
    await syncRel('reporter_districts', 'district_id', r.insertId, body.district_ids);
    await syncRel('reporter_categories', 'category_id', r.insertId, body.category_ids);
    await audit(req, 'create', 'reporter', r.insertId);
    res.status(201).json({ data: await reporterFull(r.insertId) });
  } catch (e) { await conn.rollback(); throw e; } finally { conn.release(); }
});
exports.reporterUpdate = asyncHandler(async (req, res) => {
  const b = req.valid; const body = req.body;
  const cur = await reporterFull(req.id); if (!cur) throw new ApiError(404, 'Reporter not found');
  const sets = []; const args = [];
  for (const k of ['name_kn', 'name_en', 'bio', 'photo', 'district_id', 'is_active']) if (k in b) { sets.push(`${k} = ?`); args.push(b[k]); }
  if (sets.length) await pool.query(`UPDATE reporters SET ${sets.join(', ')} WHERE id = ?`, [...args, req.id]);
  if (cur.user_id && body.login_password) {
    if (String(body.login_password).length < 10) throw new ApiError(422, 'Validation failed', { login_password: 'At least 10 characters' });
    await pool.query('UPDATE users SET password_hash = ?, token_version = token_version + 1 WHERE id = ?', [await bcrypt.hash(String(body.login_password), 12), cur.user_id]);
  }
  if (cur.user_id && b.is_active !== undefined) await pool.query('UPDATE users SET is_active = ?, token_version = token_version + 1 WHERE id = ?', [b.is_active, cur.user_id]);
  if (body.district_ids) await syncRel('reporter_districts', 'district_id', req.id, body.district_ids);
  if (body.category_ids) await syncRel('reporter_categories', 'category_id', req.id, body.category_ids);
  await audit(req, 'update', 'reporter', req.id);
  res.json({ data: await reporterFull(req.id) });
});
exports.reporterDelete = asyncHandler(async (req, res) => {
  const cur = await reporterFull(req.id); if (!cur) throw new ApiError(404, 'Reporter not found');
  await pool.query('DELETE FROM reporters WHERE id = ?', [req.id]);
  if (cur.user_id) await pool.query('UPDATE users SET is_active = 0, token_version = token_version + 1 WHERE id = ?', [cur.user_id]);
  await audit(req, 'delete', 'reporter', req.id); res.json({ ok: true });
});

/* ---------------- comments, subscribers, audit logs ---------------- */
exports.commentsList = asyncHandler(async (req, res) => {
  const { page, limit, offset } = paging(req, { defaultLimit: 30 });
  const w = ['pending', 'approved', 'rejected'].includes(req.query.status) ? 'WHERE c.status = ?' : ''; const a = w ? [req.query.status] : [];
  const [[{ total }]] = await pool.query(`SELECT COUNT(*) total FROM comments c ${w}`, a);
  const [rows] = await pool.query(`SELECT c.*, n.slug AS news_slug, (SELECT title FROM news_translations WHERE news_id = n.id ORDER BY lang='kn' DESC LIMIT 1) AS news_title
    FROM comments c JOIN news n ON n.id = c.news_id ${w} ORDER BY c.id DESC LIMIT ? OFFSET ?`, [...a, limit, offset]);
  res.json({ data: rows, meta: pageMeta(page, limit, total) });
});
exports.commentModerate = asyncHandler(async (req, res) => {
  if (!['approved', 'rejected', 'pending'].includes(req.body.status)) throw new ApiError(422, 'Invalid status');
  const [r] = await pool.query('UPDATE comments SET status = ? WHERE id = ?', [req.body.status, req.id]);
  if (!r.affectedRows) throw new ApiError(404, 'Comment not found');
  await audit(req, 'moderate', 'comment', req.id, { status: req.body.status }); res.json({ ok: true });
});
exports.commentDelete = asyncHandler(async (req, res) => { await pool.query('DELETE FROM comments WHERE id = ?', [req.id]); await audit(req, 'delete', 'comment', req.id); res.json({ ok: true }); });

exports.subscribersList = asyncHandler(async (req, res) => {
  const { page, limit, offset } = paging(req, { defaultLimit: 50, maxLimit: 500 });
  const [[{ total }]] = await pool.query('SELECT COUNT(*) total FROM newsletter_subscribers');
  const [rows] = await pool.query('SELECT * FROM newsletter_subscribers ORDER BY id DESC LIMIT ? OFFSET ?', [limit, offset]);
  res.json({ data: rows, meta: pageMeta(page, limit, total) });
});
exports.subscriberDelete = asyncHandler(async (req, res) => { await pool.query('DELETE FROM newsletter_subscribers WHERE id = ?', [req.id]); res.json({ ok: true }); });

exports.auditLogs = asyncHandler(async (req, res) => {
  const { page, limit, offset } = paging(req, { defaultLimit: 50 });
  const where = []; const args = [];
  for (const k of ['entity', 'action']) if (req.query[k]) { where.push(`a.${k} = ?`); args.push(String(req.query[k]).slice(0, 80)); }
  if (req.query.user_id) { where.push('a.user_id = ?'); args.push(Number(req.query.user_id)); }
  const w = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const [[{ total }]] = await pool.query(`SELECT COUNT(*) total FROM audit_logs a ${w}`, args);
  const [rows] = await pool.query(`SELECT a.*, u.name AS user_name, u.email AS user_email FROM audit_logs a LEFT JOIN users u ON u.id = a.user_id ${w} ORDER BY a.id DESC LIMIT ? OFFSET ?`, [...args, limit, offset]);
  res.json({ data: rows, meta: pageMeta(page, limit, total) });
});

/* ---------------- dashboard ---------------- */
exports.dashboard = asyncHandler(async (req, res) => {
  const [[n]] = await pool.query(`SELECT COUNT(*) total, SUM(status='published') published, SUM(status='draft') draft, SUM(status='scheduled') scheduled, SUM(status='pending') pending, SUM(status='archived') archived, COALESCE(SUM(views),0) views FROM news`);
  const [[c]] = await pool.query('SELECT COUNT(*) total FROM categories');
  const [[d]] = await pool.query('SELECT COUNT(*) total FROM districts');
  const [[u]] = await pool.query('SELECT COUNT(*) total FROM users');
  const [[rp]] = await pool.query('SELECT COUNT(*) total FROM reporters');
  const [[sub]] = await pool.query('SELECT COUNT(*) total FROM newsletter_subscribers WHERE is_active = 1');
  const [[cm]] = await pool.query("SELECT COUNT(*) total FROM comments WHERE status = 'pending'");
  const [popular] = await pool.query(`SELECT n.id, n.slug, n.views, n.published_at, (SELECT title FROM news_translations WHERE news_id = n.id ORDER BY lang='kn' DESC LIMIT 1) title
    FROM news n WHERE n.status = 'published' ORDER BY n.views DESC LIMIT 8`);
  const [daily] = await pool.query(`SELECT DATE(viewed_at) day, COUNT(*) views FROM news_views WHERE viewed_at >= UTC_TIMESTAMP() - INTERVAL 14 DAY GROUP BY DATE(viewed_at) ORDER BY day`);
  const [ads] = await pool.query(`SELECT a.id, a.title, a.position, a.is_active, a.impressions, a.clicks, IF(a.impressions>0, ROUND(a.clicks*100/a.impressions,2), 0) AS ctr FROM advertisements a ORDER BY a.impressions DESC LIMIT 8`);
  const [byCat] = await pool.query(`SELECT COALESCE(c.name_en,'Uncategorised') name, COUNT(*) total FROM news n LEFT JOIN categories c ON c.id = n.category_id GROUP BY c.id ORDER BY total DESC LIMIT 8`);
  const [recent] = await pool.query(`SELECT n.id, n.slug, n.status, n.created_at, (SELECT title FROM news_translations WHERE news_id = n.id ORDER BY lang='kn' DESC LIMIT 1) title, u.name created_by_name
    FROM news n LEFT JOIN users u ON u.id = n.created_by ORDER BY n.id DESC LIMIT 8`);
  const num = (x) => Number(x || 0);
  res.json({ data: {
    news: { total: num(n.total), published: num(n.published), draft: num(n.draft), scheduled: num(n.scheduled), pending: num(n.pending), archived: num(n.archived) },
    totals: { categories: c.total, districts: d.total, users: u.total, reporters: rp.total, page_views: num(n.views), subscribers: sub.total, pending_comments: cm.total },
    popular, daily_views: daily, ads, news_by_category: byCat, recent,
  } });
});
