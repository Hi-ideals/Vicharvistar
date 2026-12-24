const slugify = require('slugify');
const { makeSlug } = require('./translit');
const pool = require('../config/db');

// Kannada headlines are turned into English letters first (ಧಾರವಾಡ → dharavada), so URLs stay readable.
// If nothing usable remains we fall back to a short unique token.
function baseSlug(text, fallbackPrefix = 'item', keepKannada = false) {
  const s = makeSlug(text, 90, keepKannada) || slugify(String(text || ''), { lower: true, strict: true, trim: true }).slice(0, 90);
  return s || `${fallbackPrefix}-${Date.now().toString(36)}`;
}

async function uniqueSlug(table, text, { excludeId = null, fallbackPrefix = 'item', keepKannada = false } = {}) {
  const base = baseSlug(text, fallbackPrefix, keepKannada);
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
