const slugify = require('slugify');
const pool = require('../config/db');

// Kannada characters are not transliterated by slugify; callers should pass an English title/slug.
// If nothing usable remains we fall back to a short unique token.
function baseSlug(text, fallbackPrefix = 'item') {
  const s = slugify(String(text || ''), { lower: true, strict: true, trim: true }).slice(0, 90);
  return s || `${fallbackPrefix}-${Date.now().toString(36)}`;
}

async function uniqueSlug(table, text, { excludeId = null, fallbackPrefix = 'item' } = {}) {
  const base = baseSlug(text, fallbackPrefix);
  let candidate = base;
  let n = 1;
  // table is always a hard-coded internal name, never user input
  for (;;) {
    const [rows] = await pool.query(`SELECT id FROM \`${table}\` WHERE slug = ? ${excludeId ? 'AND id <> ?' : ''} LIMIT 1`, excludeId ? [candidate, excludeId] : [candidate]);
    if (!rows.length) return candidate;
    candidate = `${base}-${++n}`;
  }
}
module.exports = { baseSlug, uniqueSlug };
