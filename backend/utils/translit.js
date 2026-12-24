// Kannada → simple English letters, for readable URL slugs (e.g. ಧಾರವಾಡ → dharavada).
const V = { 'ಅ': 'a', 'ಆ': 'a', 'ಇ': 'i', 'ಈ': 'i', 'ಉ': 'u', 'ಊ': 'u', 'ಋ': 'ru', 'ಎ': 'e', 'ಏ': 'e', 'ಐ': 'ai', 'ಒ': 'o', 'ಓ': 'o', 'ಔ': 'au' };
const C = { 'ಕ': 'k', 'ಖ': 'kh', 'ಗ': 'g', 'ಘ': 'gh', 'ಙ': 'n', 'ಚ': 'ch', 'ಛ': 'chh', 'ಜ': 'j', 'ಝ': 'jh', 'ಞ': 'n', 'ಟ': 't', 'ಠ': 'th', 'ಡ': 'd', 'ಢ': 'dh', 'ಣ': 'n',
  'ತ': 't', 'ಥ': 'th', 'ದ': 'd', 'ಧ': 'dh', 'ನ': 'n', 'ಪ': 'p', 'ಫ': 'ph', 'ಬ': 'b', 'ಭ': 'bh', 'ಮ': 'm', 'ಯ': 'y', 'ರ': 'r', 'ಱ': 'r', 'ಲ': 'l', 'ಳ': 'l',
  'ವ': 'v', 'ಶ': 'sh', 'ಷ': 'sh', 'ಸ': 's', 'ಹ': 'h', 'ೞ': 'l', 'ೝ': 'n' };
const S = { 'ಾ': 'a', 'ಿ': 'i', 'ೀ': 'i', 'ು': 'u', 'ೂ': 'u', 'ೃ': 'ru', 'ೄ': 'ru', 'ೆ': 'e', 'ೇ': 'e', 'ೈ': 'ai', 'ೊ': 'o', 'ೋ': 'o', 'ೌ': 'au' };
const VIRAMA = '್'; const NUKTA = '಼';
function translitKn(input) {
  const s = String(input || '').normalize('NFC'); let out = '';
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (C[ch]) {
      let j = i + 1; if (s[j] === NUKTA) j++;
      const nx = s[j];
      if (S[nx]) { out += C[ch] + S[nx]; i = j; } else if (nx === VIRAMA) { out += C[ch]; i = j; } else { out += `${C[ch]}a`; i = j - 1; }
    } else if (V[ch]) out += V[ch];
    else if (S[ch]) out += S[ch];
    else if (ch === 'ಂ') { const nx = C[s[i + 1]] || ''; out += /^(p|b|m|ph|bh)/.test(nx) ? 'm' : (nx ? 'n' : 'm'); }
    else if (ch === 'ಃ') out += 'h';
    else if (ch >= '೦' && ch <= '೯') out += String(ch.charCodeAt(0) - 0x0CE6);
    else if (ch === VIRAMA || ch === NUKTA || ch === '\u200c' || ch === '\u200d') { /* skip */ }
    else out += ch;
  }
  return out;
}
// headline → url slug: lower-case English letters, digits and single hyphens
// keepKannada: keep Kannada letters as they are (ಧಾರವಾಡ-ಸಮ್ಮೇಳನ) instead of converting them
function makeSlug(text, max = 90, keepKannada = false) {
  if (keepKannada) {
    return String(text || '').normalize('NFC').toLowerCase().replace(/&/g, ' and ')
      .replace(/[^a-z0-9\u0C80-\u0CFF\u200C\u200D]+/g, '-').replace(/^-+|-+$/g, '').slice(0, max).replace(/-+$/g, '');
  }
  return translitKn(text).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, max).replace(/-+$/g, '');
}

module.exports = { translitKn, makeSlug };
