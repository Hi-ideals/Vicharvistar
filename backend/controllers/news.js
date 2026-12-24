const crypto = require('crypto');
const pool = require('../config/db');
const { ApiError, asyncHandler, paging, pageMeta } = require('../utils/http');
const { uniqueSlug, baseSlug } = require('../utils/slug');
const { richText, plain } = require('../utils/sanitize');
const { toDbDate, nowDb } = require('../utils/dates');
const { can } = require('../middleware/auth');
const { audit } = require('../services/audit');
const svc = require('../services/newsService');
const push = require('../services/push');
const becameBreaking = (before, after) => after && after.status === 'published' && after.is_breaking && !(before && before.status === 'published' && before.is_breaking);

const STATUSES = ['draft', 'pending', 'published', 'scheduled', 'archived'];
const hasKannada = (s) => /[ಀ-೿]/.test(s);

/* ---------------------------- public ---------------------------- */
exports.publicList = asyncHandler(async (req, res) => {
  const { page, limit, offset } = paging(req);
  const q = req.query;
  const flags = {};
  for (const f of ['featured', 'breaking', 'trending', 'editors_pick']) if (q[f] === '1') flags[f] = true;
  const from = q.from ? toDbDate(q.from) : null; const to = q.to ? toDbDate(`${q.to}T23:59:59Z`.replace('ZT', 'T')) : null;
  const { rows, total } = await svc.publicList({
    lang: q.lang, limit, offset, category: q.category, district: q.district, reporter: q.reporter, tag: q.tag, q: q.q,
    from: from || undefined, to: to || undefined, filterLang: q.filter_lang === '1', flags, sort: q.sort, sinceDays: q.since_days,
    exclude: q.exclude,
  });
  res.json({ data: rows, meta: pageMeta(page, limit, total) });
});

// Home page payload in one round trip.
exports.home = asyncHandler(async (req, res) => {
  const lang = svc.normLang(req.query.lang);
  const take = (opts) => svc.publicList({ lang, ...opts }).then((r) => r.rows);
  const [featured, latest, trending, editors, mostRead, specials, opinion] = await Promise.all([
    take({ flags: { featured: true }, sort: 'priority', limit: 5 }),
    take({ limit: 12 }),
    take({ flags: { trending: true }, limit: 6 }),
    take({ flags: { editors_pick: true }, limit: 5 }),
    take({ sort: 'popular', sinceDays: 30, limit: 8 }),
    take({ category: 'special-reports', limit: 4 }),
    take({ category: 'opinion', limit: 4 }),
  ]);
  const [cats] = await pool.query('SELECT slug, name_kn, name_en FROM categories WHERE is_active = 1 AND show_on_home = 1 ORDER BY sort_order');
  const sections = [];
  for (const c of cats) {
    const items = await take({ category: c.slug, limit: 5 });
    if (items.length) sections.push({ ...c, items });
  }
  res.json({ featured, latest, trending, editors_picks: editors, most_read: mostRead, special_reports: specials, opinion, sections });
});

exports.publicOne = asyncHandler(async (req, res) => {
  const n = await svc.publicBySlug(req.params.slug, req.query.lang);
  if (!n) throw new ApiError(404, 'News not found');
  res.json({ data: n });
});

// Counts a view (one per ip-hash per article per hour) and bumps the cached counter.
exports.registerView = asyncHandler(async (req, res) => {
  const [[n]] = await pool.query("SELECT id FROM news WHERE slug = ? AND status = 'published'", [req.params.slug]);
  if (!n) throw new ApiError(404, 'News not found');
  const ipHash = crypto.createHash('sha256').update(`${req.ip}|${req.headers['user-agent'] || ''}`).digest('hex');
  const [[recent]] = await pool.query('SELECT id FROM news_views WHERE news_id = ? AND ip_hash = ? AND viewed_at > UTC_TIMESTAMP() - INTERVAL 1 HOUR LIMIT 1', [n.id, ipHash]);
  if (!recent) {
    await pool.query('INSERT INTO news_views (news_id, ip_hash, user_agent) VALUES (?,?,?)', [n.id, ipHash, String(req.headers['user-agent'] || '').slice(0, 250)]);
    await pool.query('UPDATE news SET views = views + 1 WHERE id = ?', [n.id]);
  }
  res.json({ ok: true });
});

exports.suggest = asyncHandler(async (req, res) => {
  const q = String(req.query.q || '').trim().slice(0, 60);
  if (q.length < 2) return res.json({ data: [] });
  const lang = svc.normLang(req.query.lang);
  const { rows } = await svc.publicList({ lang, q, limit: 8 });
  res.json({ data: rows.map((r) => ({ slug: r.slug, title: r.title, category_slug: r.category_slug })) });
});

exports.ticker = asyncHandler(async (req, res) => {
  const lang = svc.normLang(req.query.lang);
  const [manual] = await pool.query(
    `SELECT b.id, b.headline_kn, b.headline_en, b.link_url, n.slug AS news_slug FROM breaking_news b LEFT JOIN news n ON n.id = b.news_id
      WHERE b.is_active = 1 AND (b.start_at IS NULL OR b.start_at <= UTC_TIMESTAMP()) AND (b.end_at IS NULL OR b.end_at >= UTC_TIMESTAMP())
      ORDER BY b.sort_order, b.id DESC LIMIT 20`);
  const { rows: auto } = await svc.publicList({ lang, flags: { breaking: true }, sinceDays: 2, limit: 10 });
  const items = [
    ...manual.map((m) => ({ id: `b${m.id}`, title: m[`headline_${lang}`] || m.headline_kn || m.headline_en, slug: m.news_slug, url: m.link_url })),
    ...auto.map((a) => ({ id: `n${a.id}`, title: a.title, slug: a.slug, url: null })),
  ];
  res.json({ data: items });
});

/* ---------------------------- admin ---------------------------- */
const adminSelect = `SELECT n.id, n.slug, n.status, n.is_featured, n.is_breaking, n.is_trending, n.is_editors_pick, n.priority, n.views,
  n.published_at, n.scheduled_at, n.created_at, n.updated_at, n.featured_image, n.video_url, n.created_by,
  (SELECT title FROM news_translations WHERE news_id = n.id AND lang='kn') AS title_kn,
  (SELECT title FROM news_translations WHERE news_id = n.id AND lang='en') AS title_en,
  c.name_kn AS category_name_kn, c.name_en AS category_name_en, d.name_en AS district_name_en, d.name_kn AS district_name_kn,
  r.name_en AS reporter_name_en, r.name_kn AS reporter_name_kn, u.name AS created_by_name
  FROM news n LEFT JOIN categories c ON c.id = n.category_id LEFT JOIN districts d ON d.id = n.district_id
  LEFT JOIN reporters r ON r.id = n.reporter_id LEFT JOIN users u ON u.id = n.created_by`;

exports.adminList = asyncHandler(async (req, res) => {
  const { page, limit, offset } = paging(req, { defaultLimit: 20 });
  const q = req.query; const where = []; const args = [];
  if (STATUSES.includes(q.status)) { where.push('n.status = ?'); args.push(q.status); }
  if (q.category_id) { where.push('n.category_id = ?'); args.push(Number(q.category_id)); }
  if (q.district_id) { where.push('n.district_id = ?'); args.push(Number(q.district_id)); }
  if (q.reporter_id) { where.push('n.reporter_id = ?'); args.push(Number(q.reporter_id)); }
  for (const f of ['featured', 'breaking', 'trending']) if (q[f] === '1') where.push(`n.is_${f} = 1`);
  if (q.q) { const l = `%${String(q.q).slice(0, 100)}%`; where.push('n.id IN (SELECT news_id FROM news_translations WHERE title LIKE ? OR summary LIKE ?)'); args.push(l, l); }
  if (q.from) { where.push('n.created_at >= ?'); args.push(toDbDate(q.from)); }
  if (q.to) { where.push('n.created_at <= ?'); args.push(toDbDate(`${q.to}T23:59:59Z`)); }
  // Reporters only ever see their own submissions.
  if (!can(req.user, 'publish') && !can(req.user, 'approve') && !can(req.user, 'delete')) { where.push('n.created_by = ?'); args.push(req.user.id); }
  const w = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const sortMap = { newest: 'n.id DESC', views: 'n.views DESC', published: 'n.published_at DESC', priority: 'n.priority DESC, n.id DESC' };
  const [[{ total }]] = await pool.query(`SELECT COUNT(*) total FROM news n ${w}`, args);
  const [rows] = await pool.query(`${adminSelect} ${w} ORDER BY ${sortMap[q.sort] || sortMap.newest} LIMIT ? OFFSET ?`, [...args, limit, offset]);
  res.json({ data: rows, meta: pageMeta(page, limit, total) });
});

async function loadFull(id) {
  const [[n]] = await pool.query('SELECT * FROM news WHERE id = ?', [id]);
  if (!n) return null;
  const [trs] = await pool.query('SELECT * FROM news_translations WHERE news_id = ?', [id]);
  const [tags] = await pool.query('SELECT tg.id, tg.slug, tg.name_kn, tg.name_en FROM news_tags nt JOIN tags tg ON tg.id = nt.tag_id WHERE nt.news_id = ?', [id]);
  const [cats] = await pool.query('SELECT category_id FROM news_categories WHERE news_id = ?', [id]);
  return { ...n, translations: Object.fromEntries(trs.map((t) => [t.lang, t])), tags: tags.map((t) => t.name_kn || t.name_en), category_ids: cats.map((c) => c.category_id) };
}

function assertCanTouch(user, news) {
  const privileged = can(user, 'publish') || can(user, 'approve') || can(user, 'delete');
  if (privileged) return;
  if (news.created_by !== user.id) throw new ApiError(403, 'You can only edit your own news');
  if (!['draft', 'pending'].includes(news.status)) throw new ApiError(403, 'Published news can only be changed by an editor');
}

exports.adminOne = asyncHandler(async (req, res) => {
  const n = await loadFull(req.id);
  if (!n) throw new ApiError(404, 'News not found');
  assertCanTouch({ ...req.user, permissions: req.user.permissions }, n); // reporters: own items only
  res.json({ data: n });
});

function parseBody(body) {
  const errors = {};
  const out = {};
  const str = (k, max, req_) => { if (body[k] === undefined) return; const v = plain(body[k]); if (v.length > max) errors[k] = `Max ${max}`; out[k] = v || null; if (req_ && !v) errors[k] = 'Required'; };
  const int = (k) => { if (body[k] === undefined) return; if (body[k] === null || body[k] === '') { out[k] = null; return; } const n = Number(body[k]); if (!Number.isInteger(n) || n < 0) errors[k] = 'Invalid'; else out[k] = n; };
  const bool = (k) => { if (body[k] !== undefined) out[k] = body[k] === true || body[k] === 1 || body[k] === '1' || body[k] === 'true' ? 1 : 0; };
  str('slug', 200); str('image_caption', 500); str('image_credit', 200);
  for (const k of ['category_id', 'district_id', 'reporter_id', 'featured_media_id']) int(k);
  for (const k of ['is_featured', 'is_breaking', 'is_trending', 'is_editors_pick', 'allow_comments', 'show_image_home', 'show_image_single', 'show_video_home', 'show_video_single']) bool(k);
  if (body.priority !== undefined) { const n = Number(body.priority); if (!Number.isInteger(n) || n < -100 || n > 100) errors.priority = '-100..100'; else out.priority = n; }
  for (const k of ['featured_image', 'video_url']) {
    if (body[k] === undefined) continue;
    const v = body[k] === null ? '' : String(body[k]).trim();
    if (v && !/^(https?:\/\/|\/uploads\/)[^\s]+$/i.test(v)) errors[k] = 'Must be an http(s) URL or an uploaded file path'; else out[k] = v || null;
  }
  if (body.status !== undefined) { if (!STATUSES.includes(body.status)) errors.status = `One of: ${STATUSES.join(', ')}`; else out.status = body.status; }
  for (const k of ['published_at', 'scheduled_at']) {
    if (body[k] === undefined) continue;
    const d = toDbDate(body[k]); if (d === undefined) errors[k] = 'Invalid date'; else out[k] = d;
  }
  if (body.translations !== undefined) {
    out.translations = {};
    for (const lang of ['kn', 'en']) {
      const t = body.translations && body.translations[lang]; if (!t) continue;
      const title = plain(t.title || '');
      const hasAny = title || t.content || t.summary;
      if (!hasAny) continue;
      if (!title) { errors[`translations.${lang}.title`] = 'Title is required when content is provided'; continue; }
      if (title.length > 400) errors[`translations.${lang}.title`] = 'Max 400';
      out.translations[lang] = {
        title, subtitle: plain(t.subtitle || '').slice(0, 500) || null, summary: plain(t.summary || '').slice(0, 1000) || null,
        content: richText(t.content || ''), meta_title: plain(t.meta_title || '').slice(0, 255) || null,
        meta_description: plain(t.meta_description || '').slice(0, 500) || null, meta_keywords: plain(t.meta_keywords || '').slice(0, 500) || null,
        canonical_url: /^https?:\/\//.test(t.canonical_url || '') ? String(t.canonical_url).slice(0, 400) : null,
        og_image: /^(https?:\/\/|\/uploads\/)/.test(t.og_image || '') ? String(t.og_image).slice(0, 400) : null,
      };
    }
  }
  if (body.tags !== undefined) out.tags = (Array.isArray(body.tags) ? body.tags : String(body.tags).split(',')).map((t) => plain(t)).filter(Boolean).slice(0, 15);
  if (body.category_ids !== undefined) out.category_ids = (Array.isArray(body.category_ids) ? body.category_ids : []).map(Number).filter((n) => Number.isInteger(n) && n > 0);
  if (Object.keys(errors).length) throw new ApiError(422, 'Validation failed', errors);
  return out;
}

async function saveTags(conn, newsId, names) {
  await conn.query('DELETE FROM news_tags WHERE news_id = ?', [newsId]);
  for (const name of names) {
    const slug = baseSlug(name, 'tag') + (hasKannada(name) ? `-${crypto.createHash('md5').update(name).digest('hex').slice(0, 6)}` : '');
    const kn = hasKannada(name) ? name : null; const en = hasKannada(name) ? null : name;
    await conn.query('INSERT INTO tags (slug, name_kn, name_en) VALUES (?,?,?) ON DUPLICATE KEY UPDATE id = LAST_INSERT_ID(id)', [slug, kn, en]);
    const [[{ id }]] = await conn.query('SELECT LAST_INSERT_ID() AS id');
    await conn.query('INSERT IGNORE INTO news_tags (news_id, tag_id) VALUES (?,?)', [newsId, id]);
  }
}

// Applies role rules to the requested status/flags and resolves publish timestamps.
function applyWorkflow(user, data, existing) {
  const out = { ...data };
  const canPublish = can(user, 'publish') || can(user, 'approve');
  let note = null;
  if (!canPublish) {
    for (const f of ['is_featured', 'is_breaking', 'is_trending', 'is_editors_pick', 'priority']) delete out[f];
    if (out.status && !['draft', 'pending'].includes(out.status)) { out.status = 'pending'; note = 'Submitted for approval'; }
    delete out.published_at; delete out.scheduled_at;
  }
  const status = out.status || (existing && existing.status) || 'draft';
  if (canPublish) {
    if (status === 'published') {
      const keep = existing && existing.status === 'published' ? existing.published_at : null;
      out.published_at = out.published_at || keep || nowDb();
      out.scheduled_at = null;
      if (!existing || existing.status !== 'published') out.approved_by = user.id;
    } else if (status === 'scheduled') {
      const at = out.scheduled_at || (existing && existing.scheduled_at);
      if (!at) throw new ApiError(422, 'Validation failed', { scheduled_at: 'Required for scheduled news' });
      if (at <= nowDb()) throw new ApiError(422, 'Validation failed', { scheduled_at: 'Must be in the future' });
      out.scheduled_at = at; out.published_at = at;
    }
  }
  return { out, note };
}

exports.create = asyncHandler(async (req, res) => {
  const d = parseBody(req.body);
  if (!d.translations || !Object.keys(d.translations).length) throw new ApiError(422, 'Validation failed', { translations: 'Provide a title in Kannada or English' });
  const { out, note } = applyWorkflow(req.user, d, null);
  const t = out.translations;
  const slugSource = out.slug || (t.en && t.en.title) || (t.kn && t.kn.title) || 'news';
  const slug = await uniqueSlug('news', slugSource, { fallbackPrefix: 'blog', keepKannada: !!out.slug }); // a typed slug may be Kannada
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [r] = await conn.query(
      `INSERT INTO news (slug, category_id, district_id, reporter_id, created_by, featured_media_id, featured_image, image_caption, image_credit, video_url,
         status, is_featured, is_breaking, is_trending, is_editors_pick, priority, allow_comments, published_at, scheduled_at, approved_by, show_image_home, show_image_single, show_video_home, show_video_single)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [slug, out.category_id ?? null, out.district_id ?? null, out.reporter_id ?? null, req.user.id, out.featured_media_id ?? null, out.featured_image ?? null,
        out.image_caption ?? null, out.image_credit ?? null, out.video_url ?? null, out.status || 'draft', out.is_featured || 0, out.is_breaking || 0,
        out.is_trending || 0, out.is_editors_pick || 0, out.priority || 0, out.allow_comments ?? 1, out.published_at || null, out.scheduled_at || null, out.approved_by || null, out.show_image_home ?? 1, out.show_image_single ?? 0, out.show_video_home ?? 1, out.show_video_single ?? 0]);
    const id = r.insertId;
    for (const [lang, tr] of Object.entries(t)) {
      await conn.query(`INSERT INTO news_translations (news_id, lang, title, subtitle, summary, content, meta_title, meta_description, meta_keywords, canonical_url, og_image) VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
        [id, lang, tr.title, tr.subtitle, tr.summary, tr.content, tr.meta_title, tr.meta_description, tr.meta_keywords, tr.canonical_url, tr.og_image]);
    }
    if (out.tags) await saveTags(conn, id, out.tags);
    if (out.category_ids) for (const c of out.category_ids) await conn.query('INSERT IGNORE INTO news_categories (news_id, category_id) VALUES (?,?)', [id, c]);
    await conn.commit();
    await audit(req, 'create', 'news', id, { slug, status: out.status || 'draft' });
    const created = await loadFull(id);
    if (becameBreaking(null, created)) push.notifyBreaking(id).catch(() => {});
    res.status(201).json({ data: created, message: note || 'Created' });
  } catch (e) { await conn.rollback(); throw e; } finally { conn.release(); }
});

exports.update = asyncHandler(async (req, res) => {
  const existing = await loadFull(req.id);
  if (!existing) throw new ApiError(404, 'News not found');
  assertCanTouch(req.user, existing);
  const d = parseBody(req.body);
  const { out, note } = applyWorkflow(req.user, d, existing);
  const cols = ['category_id', 'district_id', 'reporter_id', 'featured_media_id', 'featured_image', 'image_caption', 'image_credit', 'video_url', 'status',
    'is_featured', 'is_breaking', 'is_trending', 'is_editors_pick', 'priority', 'allow_comments', 'published_at', 'scheduled_at', 'approved_by', 'show_image_home', 'show_image_single', 'show_video_home', 'show_video_single'];
  const sets = []; const args = [];
  for (const c of cols) if (c in out) { sets.push(`${c} = ?`); args.push(out[c]); }
  if (out.slug && out.slug !== existing.slug) { sets.push('slug = ?'); args.push(await uniqueSlug('news', out.slug, { excludeId: req.id, fallbackPrefix: 'blog', keepKannada: true })); }
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    if (sets.length) await conn.query(`UPDATE news SET ${sets.join(', ')} WHERE id = ?`, [...args, req.id]);
    if (out.translations) {
      for (const [lang, tr] of Object.entries(out.translations)) {
        await conn.query(`INSERT INTO news_translations (news_id, lang, title, subtitle, summary, content, meta_title, meta_description, meta_keywords, canonical_url, og_image)
          VALUES (?,?,?,?,?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE title=VALUES(title), subtitle=VALUES(subtitle), summary=VALUES(summary), content=VALUES(content),
          meta_title=VALUES(meta_title), meta_description=VALUES(meta_description), meta_keywords=VALUES(meta_keywords), canonical_url=VALUES(canonical_url), og_image=VALUES(og_image)`,
        [req.id, lang, tr.title, tr.subtitle, tr.summary, tr.content, tr.meta_title, tr.meta_description, tr.meta_keywords, tr.canonical_url, tr.og_image]);
      }
      // A language explicitly sent empty is removed (only if the other one still exists).
      for (const lang of ['kn', 'en']) {
        if (body_has(req.body, lang) && !out.translations[lang]) {
          const [[{ c }]] = await conn.query('SELECT COUNT(*) c FROM news_translations WHERE news_id = ? AND lang <> ?', [req.id, lang]);
          if (c > 0) await conn.query('DELETE FROM news_translations WHERE news_id = ? AND lang = ?', [req.id, lang]);
        }
      }
    }
    if (out.tags) await saveTags(conn, req.id, out.tags);
    if (out.category_ids) {
      await conn.query('DELETE FROM news_categories WHERE news_id = ?', [req.id]);
      for (const c of out.category_ids) await conn.query('INSERT IGNORE INTO news_categories (news_id, category_id) VALUES (?,?)', [req.id, c]);
    }
    await conn.commit();
  } catch (e) { await conn.rollback(); throw e; } finally { conn.release(); }
  await audit(req, 'update', 'news', req.id, { status: out.status });
  const updated = await loadFull(req.id);
  if (becameBreaking(existing, updated)) push.notifyBreaking(req.id).catch(() => {});
  res.json({ data: updated, message: note || 'Updated' });
});
const body_has = (b, lang) => b.translations && Object.prototype.hasOwnProperty.call(b.translations, lang);

exports.setStatus = asyncHandler(async (req, res) => {
  const existing = await loadFull(req.id);
  if (!existing) throw new ApiError(404, 'News not found');
  assertCanTouch(req.user, existing);
  const { out, note } = applyWorkflow(req.user, { status: req.body.status, scheduled_at: req.body.scheduled_at && toDbDate(req.body.scheduled_at) }, existing);
  if (!STATUSES.includes(out.status)) throw new ApiError(422, 'Invalid status');
  await pool.query('UPDATE news SET status = ?, published_at = COALESCE(?, published_at), scheduled_at = ?, approved_by = COALESCE(?, approved_by) WHERE id = ?',
    [out.status, out.published_at || null, out.scheduled_at || null, out.approved_by || null, req.id]);
  await audit(req, 'status', 'news', req.id, { from: existing.status, to: out.status });
  const changed = await loadFull(req.id);
  if (becameBreaking(existing, changed)) push.notifyBreaking(req.id).catch(() => {});
  res.json({ data: changed, message: note || 'Status updated' });
});

exports.duplicate = asyncHandler(async (req, res) => {
  const n = await loadFull(req.id);
  if (!n) throw new ApiError(404, 'News not found');
  const slug = await uniqueSlug('news', `${n.slug}-copy`, { fallbackPrefix: 'blog', keepKannada: true });
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [r] = await conn.query(
      `INSERT INTO news (slug, category_id, district_id, reporter_id, created_by, featured_media_id, featured_image, image_caption, image_credit, video_url, status, allow_comments)
       VALUES (?,?,?,?,?,?,?,?,?,?, 'draft', ?)`,
      [slug, n.category_id, n.district_id, n.reporter_id, req.user.id, n.featured_media_id, n.featured_image, n.image_caption, n.image_credit, n.video_url, n.allow_comments]);
    for (const [lang, t] of Object.entries(n.translations)) {
      await conn.query('INSERT INTO news_translations (news_id, lang, title, subtitle, summary, content, meta_title, meta_description, meta_keywords) VALUES (?,?,?,?,?,?,?,?,?)',
        [r.insertId, lang, `${t.title} (Copy)`, t.subtitle, t.summary, t.content, t.meta_title, t.meta_description, t.meta_keywords]);
    }
    await saveTags(conn, r.insertId, n.tags);
    for (const c of n.category_ids) await conn.query('INSERT IGNORE INTO news_categories (news_id, category_id) VALUES (?,?)', [r.insertId, c]);
    await conn.commit();
    await audit(req, 'duplicate', 'news', r.insertId, { from: req.id });
    res.status(201).json({ data: await loadFull(r.insertId) });
  } catch (e) { await conn.rollback(); throw e; } finally { conn.release(); }
});

exports.remove = asyncHandler(async (req, res) => {
  const [[n]] = await pool.query('SELECT id, slug, status, created_by FROM news WHERE id = ?', [req.id]);
  if (!n) throw new ApiError(404, 'News not found');
  if (!can(req.user, 'delete')) {
    if (n.created_by !== req.user.id || !['draft', 'pending'].includes(n.status)) throw new ApiError(403, 'You cannot delete this news');
  }
  await pool.query('DELETE FROM news WHERE id = ?', [req.id]);
  await audit(req, 'delete', 'news', req.id, { slug: n.slug });
  res.json({ ok: true });
});
