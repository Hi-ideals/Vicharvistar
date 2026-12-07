// Schemas + CRUD handlers for flat resources.
const crud = require('../utils/crud');
const pool = require('../config/db');
const settings = require('../services/settings');
const { ApiError, asyncHandler } = require('../utils/http');

const S = (max, req = false) => ({ type: 'string', max, required: req });
const T = (max = 20000) => ({ type: 'text', max });
const I = (extra = {}) => ({ type: 'int', ...extra });
const B = () => ({ type: 'bool' });
const U = (max = 400) => ({ type: 'url', max });

const schemas = {
  category: {
    slug: S(120), parent_id: I(), name_kn: S(150, true), name_en: S(150, true), description_kn: T(), description_en: T(), image: U(), sort_order: I(),
    is_active: B(), show_on_home: B(), meta_title: S(255), meta_description: S(500),
  },
  district: {
    slug: S(120), name_kn: S(150, true), name_en: S(150, true), description_kn: T(), description_en: T(), image: U(), sort_order: I(), is_active: B(),
    meta_title: S(255), meta_description: S(500),
  },
  ad: {
    title: S(200, true), position: { type: 'enum', values: ['header', 'home_banner', 'sidebar', 'between_news', 'article', 'footer', 'mobile'], required: true },
    desktop_image: U(), mobile_image: U(), link_url: { type: 'url', max: 500 }, html_code: { type: 'string', raw: true, max: 5000 }, start_date: { type: 'datetime' }, end_date: { type: 'datetime' },
    is_active: B(), sort_order: I(),
  },
  popup: {
    title: S(200, true), media_type: { type: 'enum', values: ['image', 'youtube', 'video'] }, image: U(), youtube_url: S(300), video_url: U(), heading_kn: S(300), heading_en: S(300), body_kn: T(2000), body_en: T(2000),
    button_label_kn: S(100), button_label_en: S(100), button_url: { type: 'url', max: 500 },
    show_on: { type: 'enum', values: ['home', 'all', 'other'], required: true }, frequency: { type: 'enum', values: ['always', 'session', 'daily', 'once'], required: true },
    delay_seconds: I({ min: 0, max: 120 }), popup_width: I({ min: 0, max: 1200 }), image_height: I({ min: 0, max: 900 }), image_fit: { type: 'enum', values: ['cover', 'contain'] },
    is_active: B(), start_date: { type: 'datetime' }, end_date: { type: 'datetime' }, sort_order: I(),
  },
  breaking: {
    news_id: I(), headline_kn: S(400, true), headline_en: S(400, true), link_url: U(), sort_order: I(), is_active: B(), start_at: { type: 'datetime' }, end_at: { type: 'datetime' },
  },
  nav: {
    label_kn: S(120, true), label_en: S(120, true), link_type: { type: 'enum', values: ['home', 'latest', 'category', 'district', 'page', 'custom'], required: true },
    target_slug: S(200), custom_url: U(), parent_id: I(), sort_order: I(), is_active: B(),
  },
  video: {
    slug: S(190), title_kn: S(300, true), title_en: S(300, true), description_kn: T(5000), description_en: T(5000), source: { type: 'enum', values: ['youtube', 'upload'], required: true },
    youtube_id: S(200), media_id: I(), video_url: U(), thumbnail: U(), category_id: I(), is_featured: B(), is_published: B(), published_at: { type: 'datetime' },
  },
  gallery: {
    slug: S(190), title_kn: S(300, true), title_en: S(300, true), description_kn: T(5000), description_en: T(5000), cover_image: U(), event_date: S(10), is_published: B(),
  },
};

const fieldsOf = (k) => Object.keys(schemas[k]);

exports.schemas = schemas;

exports.categories = crud({
  table: 'categories', entity: 'category', fields: fieldsOf('category'), slugFrom: ['name_en', 'name_kn'], orderBy: 'sort_order, id', search: ['name_kn', 'name_en'], filters: ['parent_id', 'is_active'],
  beforeSave: async (d, _req, existing) => {
    if (d.parent_id && existing && d.parent_id === existing.id) throw new ApiError(422, 'A category cannot be its own parent');
  },
});
exports.districts = crud({ table: 'districts', entity: 'district', fields: fieldsOf('district'), slugFrom: ['name_en', 'name_kn'], orderBy: 'sort_order, id', search: ['name_kn', 'name_en'], filters: ['is_active'] });
exports.ads = crud({ table: 'advertisements', entity: 'advertisement', fields: fieldsOf('ad'), orderBy: 'id DESC', search: ['title'], filters: ['position', 'is_active'], extra: { created_by: true } });
exports.popups = crud({ table: 'popups', entity: 'popup', fields: fieldsOf('popup'), orderBy: 'is_active DESC, sort_order, id DESC', search: ['title', 'heading_en', 'heading_kn'], filters: ['show_on', 'is_active'], extra: { created_by: true } });
exports.breaking = crud({ table: 'breaking_news', entity: 'breaking_news', fields: fieldsOf('breaking'), orderBy: 'sort_order, id DESC', filters: ['is_active'], extra: { created_by: true } });
// Menus are two levels deep: a top-level item may hold sub-items, a sub-item may not.
const navBeforeSave = async (data, req, existing) => {
  if (data.parent_id === undefined) return;
  if (!data.parent_id) { data.parent_id = null; return; }
  const id = existing ? existing.id : null;
  if (id && Number(data.parent_id) === id) throw new ApiError(422, 'Validation failed', { parent_id: 'An item cannot be its own parent' });
  const [[parent]] = await pool.query('SELECT id, parent_id FROM navigation_items WHERE id = ?', [data.parent_id]);
  if (!parent) throw new ApiError(422, 'Validation failed', { parent_id: 'Parent item does not exist' });
  if (parent.parent_id) throw new ApiError(422, 'Validation failed', { parent_id: 'Choose a top-level item as the parent (menus are two levels deep)' });
  if (id) {
    const [[kid]] = await pool.query('SELECT id FROM navigation_items WHERE parent_id = ? LIMIT 1', [id]);
    if (kid) throw new ApiError(422, 'Validation failed', { parent_id: 'This item has sub-items, so it must stay top-level' });
  }
};
exports.nav = crud({ table: 'navigation_items', entity: 'navigation_item', fields: fieldsOf('nav'), orderBy: 'sort_order, id', filters: ['is_active'], beforeSave: navBeforeSave, afterChange: async () => {} });

const ytId = (s) => { const m = String(s || '').match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{11})/); return m ? m[1] : (/^[\w-]{11}$/.test(s || '') ? s : null); };
exports.videos = crud({
  table: 'videos', entity: 'video', fields: fieldsOf('video'), slugFrom: ['title_en', 'title_kn'], orderBy: 'id DESC', search: ['title_kn', 'title_en'], filters: ['is_published', 'category_id'], extra: { created_by: true },
  beforeSave: async (d, _req, existing) => {
    const source = d.source || (existing && existing.source);
    if (source === 'youtube') {
      const id = ytId(d.youtube_id ?? (existing && existing.youtube_id));
      if (!id) throw new ApiError(422, 'Validation failed', { youtube_id: 'Provide a valid YouTube URL or 11-character video id' });
      d.youtube_id = id;
      if (!d.thumbnail && !(existing && existing.thumbnail)) d.thumbnail = `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
    } else if (source === 'upload') {
      let url = d.video_url ?? (existing && existing.video_url);
      const mid = d.media_id ?? (existing && existing.media_id);
      if (mid) {
        const [[m]] = await pool.query("SELECT url, thumb_url FROM media WHERE id = ? AND type = 'video'", [mid]);
        if (!m) throw new ApiError(422, 'Validation failed', { media_id: 'Video media not found' });
        d.video_url = m.url; url = m.url; if (!d.thumbnail && m.thumb_url) d.thumbnail = m.thumb_url;
      }
      if (!url) throw new ApiError(422, 'Validation failed', { video_url: 'Upload a video from the media library or provide a URL' });
    }
    if (!existing && d.is_published !== 0 && !d.published_at) d.published_at = new Date().toISOString().slice(0, 19).replace('T', ' ');
  },
});

exports.galleriesBase = crud({
  table: 'galleries', entity: 'gallery', fields: fieldsOf('gallery'), slugFrom: ['title_en', 'title_kn'], orderBy: 'id DESC', search: ['title_kn', 'title_en'], filters: ['is_published'], extra: { created_by: true },
  beforeSave: async (d) => { if (d.event_date && !/^\d{4}-\d{2}-\d{2}$/.test(d.event_date)) throw new ApiError(422, 'Validation failed', { event_date: 'Use YYYY-MM-DD' }); },
});

// Reorder helper for any ordered table: body { ids: [3,1,2] }
exports.reorder = (table) => asyncHandler(async (req, res) => {
  const ids = (req.body.ids || []).map(Number).filter((n) => Number.isInteger(n) && n > 0);
  if (!ids.length) throw new ApiError(400, 'ids array required');
  for (let i = 0; i < ids.length; i++) await pool.query(`UPDATE \`${table}\` SET sort_order = ? WHERE id = ?`, [i + 1, ids[i]]);
  res.json({ ok: true });
});

exports.settingsGet = asyncHandler(async (_req, res) => res.json({ data: await settings.all(true) }));
exports.settingsPut = asyncHandler(async (req, res) => {
  const allowed = new Set([...settings.PUBLIC_KEYS, 'smtp_host', 'smtp_port', 'smtp_user', 'smtp_from']);
  const entries = Object.entries(req.body || {}).filter(([k]) => allowed.has(k));
  if (!entries.length) throw new ApiError(400, 'No valid settings supplied');
  for (const [k, v] of entries) {
    const val = String(v ?? '').slice(0, 2000);
    if (['logo', 'favicon'].includes(k) && val && !/^(https?:\/\/|\/uploads\/)/.test(val)) throw new ApiError(422, 'Validation failed', { [k]: 'Must be an uploaded file or http(s) URL' });
    if (k === 'logo_height' && !/^\d{2,3}$/.test(val)) throw new ApiError(422, 'Validation failed', { [k]: 'Enter a whole number of pixels between 20 and 300' });
    if (k === 'logo_height' && (Number(val) < 20 || Number(val) > 300)) throw new ApiError(422, 'Validation failed', { [k]: 'Logo height must be between 20 and 300 px' });
    if (k === 'logo_width' && val && (!/^\d{2,3}$/.test(val) || Number(val) < 20 || Number(val) > 800)) throw new ApiError(422, 'Validation failed', { [k]: 'Logo width must be empty (automatic) or between 20 and 800 px' });
    if (k === 'bg_music_url' && val && !/^(https?:\/\/|\/uploads\/)/.test(val)) throw new ApiError(422, 'Validation failed', { [k]: 'Must be an uploaded MP3 or http(s) URL' });
    if (k === 'bg_music_volume' && (!/^\d{1,3}$/.test(val) || Number(val) > 100)) throw new ApiError(422, 'Validation failed', { [k]: 'Volume must be 0 to 100' });
    if (k === 'theme_config' && val) {
      let o; try { o = JSON.parse(val); } catch { o = null; }
      const COLORS = ['c1', 'c2', 'c3', 'gold1', 'gold2', 'bg', 'heading', 'nav1', 'nav2', 'nav3', 'foot1', 'foot2', 'foot3'];
      const RANGES = { scale: [85, 130], lineHeight: [130, 220], width: [1000, 1600], radius: [0, 30] };
      const ENUMS = { fontBody: ['default', 'serif', 'baloo', 'anek', 'tiro'], fontHead: ['default', 'sans', 'baloo', 'anek', 'tiro'], headWeight: [0, 600, 700, 800], shadow: ['flat', 'soft', 'strong'], spacing: ['compact', 'normal', 'roomy'], sidebar: ['right', 'left'],
        sNav: ['dark', 'solid', 'light', 'line'], sCard: ['3d', 'flat', 'glass', 'brutal'], sHead: ['gradbar', 'leftbar', 'rule', 'plain'], sTicker: ['gradient', 'solid', 'dark'], sFooter: ['gradient', 'solid', 'light'], sMast: ['tint', 'plain'],
        homeLayout: ['classic', 'magazine', 'newspaper', 'blog', 'tiles', 'portal'], headerLayout: ['classic', 'left', 'nameplate'], artLayout: ['sidebar', 'wide'],
        hdrStyle: ['', 'h01', 'h02', 'h03', 'h04', 'h05', 'h06', 'h07', 'h08', 'h09', 'h10', 'h11', 'h12', 'h13', 'h14', 'h15'], ftrStyle: ['', 'f01', 'f02', 'f03', 'f04', 'f05', 'f06', 'f07', 'f08', 'f09', 'f10', 'f11', 'f12', 'f13', 'f14', 'f15'] };
      const good = (key, v) => (COLORS.includes(key) ? typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v)
        : RANGES[key] ? Number.isInteger(v) && v >= RANGES[key][0] && v <= RANGES[key][1]
        : ENUMS[key] ? ENUMS[key].includes(v) : key === 'template' ? typeof v === 'string' && /^[a-z0-9-]{1,20}$/.test(v) : false);
      const ok = o && typeof o === 'object' && !Array.isArray(o) && Object.entries(o).every(([key, v]) => good(key, v));
      if (!ok) throw new ApiError(422, 'Validation failed', { [k]: 'Invalid theme settings (check colours, sizes and choices)' });
    }
    if (k === 'ad_display') {
      let o; try { o = JSON.parse(val); } catch { o = null; }
      const POS = ['header', 'home_banner', 'sidebar', 'between_news', 'article', 'footer', 'mobile'];
      const ok = o && typeof o === 'object' && !Array.isArray(o) && Object.entries(o).every(([pos, c]) => POS.includes(pos) && c && ['single', 'stack', 'slider'].includes(c.mode) && (c.seconds === undefined || (Number.isInteger(c.seconds) && c.seconds >= 2 && c.seconds <= 60)));
      if (!ok) throw new ApiError(422, 'Validation failed', { [k]: 'Invalid ad display configuration' });
    }
    await pool.query('INSERT INTO website_settings (setting_key, setting_value) VALUES (?,?) ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)', [k, val]);
  }
  settings.invalidate();
  require('../services/audit').audit(req, 'update', 'settings', null, { keys: entries.map(([k]) => k) });
  res.json({ data: await settings.all(true) });
});

exports.seoGet = asyncHandler(async (_req, res) => { const [rows] = await pool.query('SELECT * FROM seo_settings'); res.json({ data: Object.fromEntries(rows.map((r) => [r.lang, r])) }); });
exports.seoPut = asyncHandler(async (req, res) => {
  const lang = req.params.lang; if (!['kn', 'en'].includes(lang)) throw new ApiError(400, 'lang must be kn or en');
  const b = req.valid;
  const cols = Object.keys(b); if (!cols.length) throw new ApiError(400, 'No data');
  await pool.query(`INSERT INTO seo_settings (lang, ${cols.join(',')}) VALUES (?, ${cols.map(() => '?').join(',')}) ON DUPLICATE KEY UPDATE ${cols.map((c) => `${c} = VALUES(${c})`).join(', ')}`, [lang, ...cols.map((c) => b[c])]);
  require('../services/audit').audit(req, 'update', 'seo_settings', lang);
  const [[row]] = await pool.query('SELECT * FROM seo_settings WHERE lang = ?', [lang]);
  res.json({ data: row });
});
exports.seoSchema = {
  meta_title: S(255), meta_description: S(500), meta_keywords: S(500), canonical_url: { type: 'url', max: 400 }, og_image: U(), twitter_handle: S(100), facebook_app_id: S(100),
  robots_txt: { type: 'string', raw: true, max: 3000 },
};
