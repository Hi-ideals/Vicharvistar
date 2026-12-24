const pool = require('../config/db');
const config = require('../config');
const svc = require('./newsService');
const settings = require('./settings');
const { asyncHandler } = require('../utils/http');
const { PUBLIC_WHERE } = svc;

const esc = (s) => String(s ?? '').replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[c]));
const iso = (d) => new Date(`${String(d).replace(' ', 'T')}Z`).toISOString();
const abs = (u) => (!u ? '' : /^https?:\/\//.test(u) ? u : `${config.upload.cdnBase ? '' : config.siteUrl}${u}`);

exports.rss = asyncHandler(async (req, res) => {
  const lang = svc.normLang(req.params.lang || req.query.lang);
  const s = await settings.all();
  const { rows } = await svc.publicList({ lang, limit: 30 });
  const name = s[`site_name_${lang}`] || 'Blog';
  const items = rows.map((r) => `<item><title>${esc(r.title)}</title><link>${config.siteUrl}/${lang}/blog/${encodeURIComponent(r.slug)}</link><guid isPermaLink="true">${config.siteUrl}/${lang}/blog/${encodeURIComponent(r.slug)}</guid>
<pubDate>${new Date(iso(r.published_at)).toUTCString()}</pubDate><category>${esc(lang === 'kn' ? r.category_name_kn : r.category_name_en)}</category>
<description>${esc(r.summary || '')}</description>${r.featured_image ? `<enclosure url="${esc(abs(r.featured_image))}" type="image/webp" length="0"/>` : ''}</item>`).join('\n');
  res.type('application/rss+xml').send(`<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>${esc(name)}</title><link>${config.siteUrl}/${lang}</link>
<description>${esc(s[`tagline_${lang}`] || name)}</description><language>${lang === 'kn' ? 'kn-IN' : 'en-IN'}</language>
<atom:link xmlns:atom="http://www.w3.org/2005/Atom" href="${config.apiUrl}/rss/${lang}.xml" rel="self" type="application/rss+xml"/>${items}</channel></rss>`);
});

exports.sitemap = asyncHandler(async (_req, res) => {
  const [news] = await pool.query(`SELECT n.slug, n.updated_at, GROUP_CONCAT(t.lang) langs FROM news n JOIN news_translations t ON t.news_id = n.id WHERE ${PUBLIC_WHERE} GROUP BY n.id ORDER BY n.published_at DESC LIMIT 5000`);
  const [cats] = await pool.query('SELECT slug FROM categories WHERE is_active = 1');
  const [dists] = await pool.query('SELECT slug FROM districts WHERE is_active = 1');
  const [pages] = await pool.query('SELECT slug FROM pages WHERE is_published = 1');
  const [gals] = await pool.query('SELECT slug FROM galleries WHERE is_published = 1');
  const [vids] = await pool.query('SELECT slug FROM videos WHERE is_published = 1');
  const entry = (path, langs = ['kn', 'en'], lastmod) => langs.map((l) => `<url><loc>${config.siteUrl}/${l}${path}</loc>${lastmod ? `<lastmod>${iso(lastmod)}</lastmod>` : ''}${langs.map((a) => `<xhtml:link rel="alternate" hreflang="${a}" href="${config.siteUrl}/${a}${path}"/>`).join('')}</url>`).join('');
  const body = [entry(''), entry('/latest'), entry('/videos'), entry('/galleries'),
    ...cats.map((c) => entry(`/category/${c.slug}`)), ...dists.map((d) => entry(`/district/${d.slug}`)), ...pages.map((p) => entry(`/page/${p.slug}`)),
    ...gals.map((g) => entry(`/gallery/${g.slug}`)), ...vids.map((v) => entry(`/video/${v.slug}`)),
    ...news.map((n) => entry(`/blog/${encodeURIComponent(n.slug)}`, n.langs.split(','), n.updated_at))].join('\n');
  res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">${body}</urlset>`);
});

// Google News sitemap: articles from the last 48 hours.
exports.newsSitemap = asyncHandler(async (_req, res) => {
  const s = await settings.all();
  const rows = [];
  for (const lang of ['kn', 'en']) {
    const r = await svc.publicList({ lang, limit: 1000, sinceDays: 2, filterLang: true });
    r.rows.forEach((x) => rows.push({ ...x, lang }));
  }
  const body = rows.map((r) => `<url><loc>${config.siteUrl}/${r.lang}/blog/${encodeURIComponent(r.slug)}</loc><news:news><news:publication><news:name>${esc(s[`site_name_${r.lang}`] || 'Blog')}</news:name><news:language>${r.lang}</news:language></news:publication>
<news:publication_date>${iso(r.published_at)}</news:publication_date><news:title>${esc(r.title)}</news:title></news:news></url>`).join('\n');
  res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">${body}</urlset>`);
});

exports.robots = asyncHandler(async (_req, res) => {
  const [[row]] = await pool.query("SELECT robots_txt FROM seo_settings WHERE lang = 'kn'");
  const base = (row && row.robots_txt) || 'User-agent: *\nAllow: /';
  res.type('text/plain').send(`${base}\n\nSitemap: ${config.siteUrl}/sitemap.xml\nSitemap: ${config.siteUrl}/news-sitemap.xml\n`);
});
exports.helpers = { esc, iso, abs };
