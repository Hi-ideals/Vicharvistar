const pool = require('../config/db');
let cache = null; let at = 0;
const PUBLIC_KEYS = ['site_name_kn', 'site_name_en', 'tagline_kn', 'tagline_en', 'logo', 'favicon', 'contact_email', 'contact_phone', 'contact_address',
  'facebook_url', 'x_url', 'youtube_url', 'instagram_url', 'whatsapp_url', 'epaper_url', 'default_language', 'enabled_languages', 'google_analytics_id',
  'search_console_verification', 'ticker_enabled', 'ads_enabled', 'maintenance_mode', 'show_login_button', 'show_search', 'show_weather', 'weather_city',
  'footer_text_kn', 'footer_text_en', 'comments_enabled', 'show_logo_image', 'show_logo_text', 'logo_height', 'logo_width', 'ad_display', 'bg_music_enabled', 'bg_music_url', 'bg_music_volume', 'theme_config'];

async function all(force = false) {
  if (!force && cache && Date.now() - at < 30000) return cache;
  const [rows] = await pool.query('SELECT setting_key, setting_value FROM website_settings');
  cache = Object.fromEntries(rows.map((r) => [r.setting_key, r.setting_value]));
  at = Date.now();
  return cache;
}
const publicSettings = async () => { const a = await all(); return Object.fromEntries(PUBLIC_KEYS.map((k) => [k, a[k] ?? ''])); };
const invalidate = () => { cache = null; };
module.exports = { all, publicSettings, invalidate, PUBLIC_KEYS };
