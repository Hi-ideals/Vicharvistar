const pool = require('../config/db');
const { readingTime } = require('../utils/dates');

const other = (lang) => (lang === 'en' ? 'kn' : 'en');
const normLang = (l) => (l === 'en' ? 'en' : 'kn');

// Public lists: published, publish-time reached. Text falls back to the other language when a translation is missing.
const PUBLIC_WHERE = "n.status = 'published' AND n.published_at <= UTC_TIMESTAMP()";

function listSelect(lang) {
  const o = other(lang);
  return {
    sql: `SELECT n.id, n.slug, n.featured_image, n.show_image_home, n.show_image_single, n.image_caption, n.image_credit, n.video_url, n.show_video_home, n.show_video_single, n.is_featured, n.is_breaking, n.is_trending,
            n.is_editors_pick, n.priority, n.views, n.published_at, n.updated_at, n.status,
            COALESCE(t.title, t2.title) AS title, COALESCE(t.subtitle, t2.subtitle) AS subtitle, COALESCE(t.summary, t2.summary) AS summary,
            IF(t.id IS NULL, '${o}', '${lang}') AS content_lang,
            c.slug AS category_slug, c.name_kn AS category_name_kn, c.name_en AS category_name_en,
            d.slug AS district_slug, d.name_kn AS district_name_kn, d.name_en AS district_name_en,
            r.name_kn AS reporter_name_kn, r.name_en AS reporter_name_en,
            (SELECT COUNT(*) FROM comments cm WHERE cm.news_id = n.id AND cm.status = 'approved') AS comment_count
          FROM news n
          LEFT JOIN news_translations t ON t.news_id = n.id AND t.lang = '${lang}'
          LEFT JOIN news_translations t2 ON t2.news_id = n.id AND t2.lang = '${o}'
          LEFT JOIN categories c ON c.id = n.category_id
          LEFT JOIN districts d ON d.id = n.district_id
          LEFT JOIN reporters r ON r.id = n.reporter_id`,
    count: `SELECT COUNT(*) total FROM news n
          LEFT JOIN news_translations t ON t.news_id = n.id AND t.lang = '${lang}'
          LEFT JOIN news_translations t2 ON t2.news_id = n.id AND t2.lang = '${o}'
          LEFT JOIN categories c ON c.id = n.category_id
          LEFT JOIN districts d ON d.id = n.district_id
          LEFT JOIN reporters r ON r.id = n.reporter_id`,
  };
}

const SORTS = {
  latest: 'n.published_at DESC, n.id DESC',
  popular: 'n.views DESC, n.published_at DESC',
  priority: 'n.priority DESC, n.published_at DESC',
};

/**
 * Builds a filtered public listing. opts: lang, page/limit/offset, category (slug, includes children), district (slug),
 * reporter (id), q, from, to, filterLang (strict), flags {featured,breaking,trending,editors_pick}, exclude (id), sort, extraWhere
 */
async function publicList(opts) {
  const lang = normLang(opts.lang);
  const { sql, count } = listSelect(lang);
  const where = [PUBLIC_WHERE]; const args = [];
  if (opts.category) {
    where.push('(c.slug = ? OR c.parent_id = (SELECT id FROM categories WHERE slug = ?) OR n.id IN (SELECT nc.news_id FROM news_categories nc JOIN categories cc ON cc.id = nc.category_id WHERE cc.slug = ?))');
    args.push(opts.category, opts.category, opts.category);
  }
  if (opts.district) { where.push('d.slug = ?'); args.push(opts.district); }
  if (opts.reporter) { where.push('n.reporter_id = ?'); args.push(Number(opts.reporter)); }
  if (opts.tag) { where.push('n.id IN (SELECT nt.news_id FROM news_tags nt JOIN tags tg ON tg.id = nt.tag_id WHERE tg.slug = ?)'); args.push(opts.tag); }
  if (opts.from) { where.push('n.published_at >= ?'); args.push(opts.from); }
  if (opts.to) { where.push('n.published_at <= ?'); args.push(opts.to); }
  if (opts.filterLang) where.push('t.id IS NOT NULL');
  if (opts.exclude) { where.push('n.id <> ?'); args.push(Number(opts.exclude)); }
  for (const f of ['featured', 'breaking', 'trending', 'editors_pick']) if (opts.flags && opts.flags[f]) where.push(`n.is_${f} = 1`);
  if (opts.q) {
    const like = `%${String(opts.q).slice(0, 100)}%`;
    where.push('(t.title LIKE ? OR t2.title LIKE ? OR t.summary LIKE ? OR t2.summary LIKE ? OR t.subtitle LIKE ? OR t2.subtitle LIKE ? OR EXISTS (SELECT 1 FROM news_tags nt2 JOIN tags tg2 ON tg2.id = nt2.tag_id WHERE nt2.news_id = n.id AND (tg2.name_kn LIKE ? OR tg2.name_en LIKE ?)))');
    args.push(like, like, like, like, like, like, like, like);
  }
  if (opts.sinceDays) { where.push('n.published_at >= UTC_TIMESTAMP() - INTERVAL ? DAY'); args.push(Number(opts.sinceDays)); }
  const w = `WHERE ${where.join(' AND ')}`;
  const order = SORTS[opts.sort] || SORTS.latest;
  const limit = opts.limit || 12; const offset = opts.offset || 0;
  const [[{ total }]] = await pool.query(`${count} ${w}`, args);
  const [rows] = await pool.query(`${sql} ${w} ORDER BY ${order} LIMIT ? OFFSET ?`, [...args, limit, offset]);
  return { rows, total };
}

async function publicBySlug(slug, lang) {
  lang = normLang(lang);
  const { sql } = listSelect(lang);
  const [rows] = await pool.query(`${sql} WHERE n.slug = ? AND ${PUBLIC_WHERE}`, [slug]);
  const n = rows[0];
  if (!n) return null;
  const [trs] = await pool.query('SELECT * FROM news_translations WHERE news_id = ?', [n.id]);
  const tr = Object.fromEntries(trs.map((t) => [t.lang, t]));
  const cur = tr[lang] || tr[other(lang)] || {};
  const [tags] = await pool.query('SELECT tg.slug, tg.name_kn, tg.name_en FROM news_tags nt JOIN tags tg ON tg.id = nt.tag_id WHERE nt.news_id = ?', [n.id]);
  const [extraCats] = await pool.query('SELECT c.slug, c.name_kn, c.name_en FROM news_categories nc JOIN categories c ON c.id = nc.category_id WHERE nc.news_id = ?', [n.id]);
  const [[prev]] = await pool.query(`SELECT n2.slug, COALESCE(t.title, t2.title) title FROM news n2 LEFT JOIN news_translations t ON t.news_id = n2.id AND t.lang = ? LEFT JOIN news_translations t2 ON t2.news_id = n2.id AND t2.lang = ? WHERE n2.status='published' AND n2.published_at <= UTC_TIMESTAMP() AND (n2.published_at < ? OR (n2.published_at = ? AND n2.id < ?)) ORDER BY n2.published_at DESC, n2.id DESC LIMIT 1`, [lang, other(lang), n.published_at, n.published_at, n.id]);
  const [[next]] = await pool.query(`SELECT n2.slug, COALESCE(t.title, t2.title) title FROM news n2 LEFT JOIN news_translations t ON t.news_id = n2.id AND t.lang = ? LEFT JOIN news_translations t2 ON t2.news_id = n2.id AND t2.lang = ? WHERE n2.status='published' AND n2.published_at <= UTC_TIMESTAMP() AND (n2.published_at > ? OR (n2.published_at = ? AND n2.id > ?)) ORDER BY n2.published_at ASC, n2.id ASC LIMIT 1`, [lang, other(lang), n.published_at, n.published_at, n.id]);
  const { rows: related } = await publicList({ lang, category: n.category_slug, exclude: n.id, limit: 6 });
  return {
    ...n,
    content: cur.content || '',
    seo: { meta_title: cur.meta_title || cur.title, meta_description: cur.meta_description || cur.summary, meta_keywords: cur.meta_keywords, canonical_url: cur.canonical_url, og_image: cur.og_image || n.featured_image },
    available_langs: Object.keys(tr),
    reading_time: readingTime(cur.content),
    tags, categories: extraCats, prev: prev || null, next: next || null, related,
  };
}

module.exports = { publicList, publicBySlug, normLang, other, PUBLIC_WHERE };
