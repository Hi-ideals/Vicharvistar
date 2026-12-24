// Lightweight server-side head/body rendering for crawlers: injects meta tags, hreflang, JSON-LD and a plain-HTML copy of the
// content into the built SPA shell. React replaces #root on load, so users see the normal app.
const fs = require('fs');
const path = require('path');
const pool = require('../config/db');
const config = require('../config');
const settings = require('./settings');
const svc = require('./newsService');
const { esc, iso, abs } = require('./feeds').helpers;

const distDir = process.env.FRONTEND_DIST ? path.resolve(process.env.FRONTEND_DIST) : path.resolve(__dirname, '../../frontend/dist');
const indexPath = path.join(distDir, 'index.html');
const hasBuild = () => fs.existsSync(indexPath);
let tpl = null; let tplMtime = 0;
function template() {
  const m = fs.statSync(indexPath).mtimeMs;
  if (!tpl || m !== tplMtime) { tpl = fs.readFileSync(indexPath, 'utf8'); tplMtime = m; }
  return tpl;
}

const meta = ({ lang, title, description, url, image, type = 'website', keywords, canonical, alternates = [], jsonld = [], extra = '' }) => {
  const tags = [
    `<title>${esc(title)}</title>`,
    description && `<meta name="description" content="${esc(description)}">`,
    keywords && `<meta name="keywords" content="${esc(keywords)}">`,
    `<link rel="canonical" href="${esc(canonical || url)}">`,
    ...alternates.map((a) => `<link rel="alternate" hreflang="${a.lang}" href="${esc(a.url)}">`),
    `<meta property="og:type" content="${type}">`, `<meta property="og:title" content="${esc(title)}">`,
    description && `<meta property="og:description" content="${esc(description)}">`, `<meta property="og:url" content="${esc(url)}">`,
    `<meta property="og:locale" content="${lang === 'kn' ? 'kn_IN' : 'en_IN'}">`,
    image && `<meta property="og:image" content="${esc(abs(image))}">`,
    `<meta name="twitter:card" content="${image ? 'summary_large_image' : 'summary'}">`, `<meta name="twitter:title" content="${esc(title)}">`,
    description && `<meta name="twitter:description" content="${esc(description)}">`, image && `<meta name="twitter:image" content="${esc(abs(image))}">`,
    extra,
    ...jsonld.map((j) => `<script type="application/ld+json">${JSON.stringify(j).replace(/</g, '\\u003c')}</script>`),
  ];
  return tags.filter(Boolean).join('\n');
};

async function render(req) {
  const dec = (x) => { try { return decodeURIComponent(x); } catch { return x; } }; // Kannada slugs arrive %-encoded
  const parts = req.path.split('/').filter(Boolean).map(dec);
  const lang = ['kn', 'en'].includes(parts[0]) ? parts[0] : 'kn';
  const [section, slug] = ['kn', 'en'].includes(parts[0]) ? [parts[1], parts[2]] : [parts[0], parts[1]];
  const s = await settings.all();
  const [[seo]] = await pool.query('SELECT * FROM seo_settings WHERE lang = ?', [lang]);
  const siteName = s[`site_name_${lang}`] || 'Blog';
  const base = `${config.siteUrl}/${lang}`;
  const alt = (p) => ['kn', 'en'].map((l) => ({ lang: l, url: `${config.siteUrl}/${l}${p}` }));
  let head; let body = '';
  const ga = s.google_analytics_id ? '' : '';
  const verif = s.search_console_verification ? `<meta name="google-site-verification" content="${esc(s.search_console_verification)}">` : '';

  if ((section === 'blog' || section === 'news') && slug) {
    const n = await svc.publicBySlug(slug, lang);
    if (n) {
      const url = `${base}/blog/${encodeURIComponent(n.slug)}`; const catName = lang === 'kn' ? n.category_name_kn : n.category_name_en;
      const author = lang === 'kn' ? n.reporter_name_kn : n.reporter_name_en;
      const desc = n.seo.meta_description || n.summary || '';
      head = meta({
        lang, title: `${n.seo.meta_title || n.title} | ${siteName}`, description: desc, url, canonical: n.seo.canonical_url, image: n.seo.og_image, type: 'article', keywords: n.seo.meta_keywords,
        alternates: n.available_langs.map((l) => ({ lang: l, url: `${config.siteUrl}/${l}/blog/${encodeURIComponent(n.slug)}` })),
        extra: `<meta property="article:published_time" content="${iso(n.published_at)}"><meta property="article:modified_time" content="${iso(n.updated_at)}">${catName ? `<meta property="article:section" content="${esc(catName)}">` : ''}${verif}`,
        jsonld: [
          { '@context': 'https://schema.org', '@type': 'NewsArticle', mainEntityOfPage: url, headline: String(n.title).slice(0, 110), description: desc,
            image: n.featured_image ? [abs(n.featured_image)] : undefined, datePublished: iso(n.published_at), dateModified: iso(n.updated_at), inLanguage: n.content_lang,
            articleSection: catName || undefined, author: { '@type': 'Person', name: author || siteName }, publisher: { '@type': 'Organization', name: siteName, logo: s.logo ? { '@type': 'ImageObject', url: abs(s.logo) } : undefined } },
          { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
            { '@type': 'ListItem', position: 1, name: siteName, item: base },
            ...(catName ? [{ '@type': 'ListItem', position: 2, name: catName, item: `${base}/category/${n.category_slug}` }] : []),
            { '@type': 'ListItem', position: catName ? 3 : 2, name: n.title, item: url }] },
        ],
      });
      body = `<article><h1>${esc(n.title)}</h1>${n.subtitle ? `<h2>${esc(n.subtitle)}</h2>` : ''}${n.featured_image ? `<img src="${esc(abs(n.featured_image))}" alt="${esc(n.image_caption || n.title)}">` : ''}${n.content}</article>`;
      return { head, body, status: 200 };
    }
    head = meta({ lang, title: `Not found | ${siteName}`, url: `${base}/blog/${encodeURIComponent(slug)}`, extra: '<meta name="robots" content="noindex">' });
    return { head, body: '', status: 404 };
  }
  let title = seo && seo.meta_title ? seo.meta_title : siteName; let description = (seo && seo.meta_description) || s[`tagline_${lang}`] || ''; let p = '';
  let image = seo && seo.og_image;
  if ((section === 'category' || section === 'district') && slug) {
    const [[row]] = await pool.query(`SELECT * FROM ${section === 'category' ? 'categories' : 'districts'} WHERE slug = ?`, [slug]);
    if (row) { title = `${row.meta_title || row[`name_${lang}`]} | ${siteName}`; description = row.meta_description || row[`description_${lang}`] || description; p = `/${section}/${slug}`; image = row.image || image; }
  } else if (section === 'page' && slug) {
    const [[row]] = await pool.query('SELECT t.title, t.meta_title, t.meta_description, t.content FROM pages p JOIN page_translations t ON t.page_id = p.id WHERE p.slug = ? AND p.is_published = 1 ORDER BY t.lang = ? DESC LIMIT 1', [slug, lang]);
    if (row) { title = `${row.meta_title || row.title} | ${siteName}`; description = row.meta_description || description; p = `/page/${slug}`; body = `<article><h1>${esc(row.title)}</h1>${row.content}</article>`; }
  } else if (section) p = `/${section}${slug ? `/${slug}` : ''}`;
  head = meta({ lang, title, description, keywords: seo && seo.meta_keywords, url: `${base}${p}`, image, alternates: alt(p), extra: verif,
    jsonld: !section ? [{ '@context': 'https://schema.org', '@type': 'NewsMediaOrganization', name: siteName, url: base, logo: s.logo ? abs(s.logo) : undefined }] : [] }) + ga;
  return { head, body, status: 200 };
}

module.exports = { render, template, hasBuild, distDir };
