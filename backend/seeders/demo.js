// OPTIONAL demo content for evaluating the site (npm run seed:demo). Not run by `npm run setup`.
// All articles are fictional placeholders, clearly labelled as sample content. Safe to delete from the admin panel.
const sharp = require('sharp');
const pool = require('../config/db');
const storage = require('../services/storage');
const { uniqueSlug } = require('../utils/slug');

const PALETTE = [['#c8102e', '#5b0a1a'], ['#0b6e4f', '#06281d'], ['#1d4e89', '#0a1f3a'], ['#8a5a00', '#3b2600'], ['#6b2fa0', '#25093d'], ['#007c89', '#00262b'], ['#b5446e', '#3d0f23'], ['#3a3f4b', '#0f1115']];
async function art(i, w = 1280, h = 720) {
  const [a, b] = PALETTE[i % PALETTE.length];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/>
  <circle cx="${200 + (i * 97) % 700}" cy="${150 + (i * 53) % 300}" r="${120 + (i * 31) % 120}" fill="#fff" opacity=".08"/><circle cx="${900 - (i * 61) % 500}" cy="${520 - (i * 43) % 200}" r="${180 + (i * 17) % 90}" fill="#fff" opacity=".07"/>
  <rect x="0" y="${h - 14}" width="100%" height="14" fill="#fff" opacity=".18"/></svg>`;
  const buf = await sharp(Buffer.from(svg)).webp({ quality: 78 }).toBuffer();
  const thumb = await sharp(buf).resize({ width: 480 }).webp({ quality: 70 }).toBuffer();
  const name = `demo/art-${i}`;
  const url = await storage.save(`${name}.webp`, buf, 'image/webp');
  const thumbUrl = await storage.save(`${name}-thumb.webp`, thumb, 'image/webp');
  const [r] = await pool.query("INSERT INTO media (type, filename, original_name, mime, size_bytes, width, height, url, thumb_url, alt_text) VALUES ('image', ?, ?, 'image/webp', ?, ?, ?, ?, ?, ?)", [`art-${i}.webp`, `demo-art-${i}.webp`, buf.length, w, h, url, thumbUrl, 'Sample artwork']);
  return { id: r.insertId, url, thumbUrl };
}

// [category, district, kn title, en title, kn body, en body, flags]
const NOTE_KN = '<p><em>(ಇದು ಮಾದರಿ ವಿಷಯ — ಪರಿಶೀಲನೆಗಾಗಿ ಮಾತ್ರ.)</em></p>';
const NOTE_EN = '<p><em>(This is sample content for evaluation only.)</em></p>';
const ITEMS = [
  ['karnataka', 'bidar', 'ಬೀದರ್‌ನಲ್ಲಿ ಹೊಸ ನಗರ ಉದ್ಯಾನ ಸಾರ್ವಜನಿಕರಿಗೆ ಮುಕ್ತ', 'New city park opens to the public in Bidar', 'ನಗರದ ಹೃದಯಭಾಗದಲ್ಲಿ ನಿರ್ಮಿಸಲಾದ ಹೊಸ ಉದ್ಯಾನವನವನ್ನು ಇಂದು ಸಾರ್ವಜನಿಕರ ಬಳಕೆಗೆ ತೆರೆಯಲಾಯಿತು. ನಡಿಗೆ ಪಥ, ಮಕ್ಕಳ ಆಟದ ಮೈದಾನ ಮತ್ತು ಹಸಿರು ವಲಯಗಳನ್ನು ಇಲ್ಲಿ ಒದಗಿಸಲಾಗಿದೆ.', 'A new park built in the heart of the city was opened to the public today, with walking tracks, a children’s play area and green zones.', { f: 1, tr: 1, pick: 1 }],
  ['politics', 'kalaburagi', 'ಕಲಬುರಗಿ ಜಿಲ್ಲಾ ಪಂಚಾಯತ್ ಸಭೆಯಲ್ಲಿ ಕುಡಿಯುವ ನೀರಿನ ಯೋಜನೆಗೆ ಅನುಮೋದನೆ', 'Kalaburagi district panchayat approves drinking water scheme', 'ಜಿಲ್ಲೆಯ ಗ್ರಾಮೀಣ ಭಾಗಗಳಿಗೆ ಶುದ್ಧ ಕುಡಿಯುವ ನೀರು ಪೂರೈಸುವ ಯೋಜನೆಗೆ ಸಭೆಯಲ್ಲಿ ಒಪ್ಪಿಗೆ ನೀಡಲಾಯಿತು.', 'The meeting cleared a scheme to supply clean drinking water to rural parts of the district.', { f: 1, b: 1 }],
  ['agriculture', 'raichur', 'ರಾಯಚೂರಿನಲ್ಲಿ ಭತ್ತ ಕೊಯ್ಲು ಆರಂಭ: ರೈತರಲ್ಲಿ ಸಂತಸ', 'Paddy harvest begins in Raichur, farmers upbeat', 'ಉತ್ತಮ ಮಳೆಯಿಂದಾಗಿ ಈ ಬಾರಿ ಇಳುವರಿ ಹೆಚ್ಚಾಗುವ ನಿರೀಕ್ಷೆಯಿದೆ ಎಂದು ಕೃಷಿ ಇಲಾಖೆ ತಿಳಿಸಿದೆ.', 'Officials expect a better yield this season thanks to good rainfall.', { f: 1, tr: 1 }],
  ['education', 'vijayapura', 'ವಿಜಯಪುರದಲ್ಲಿ ಶಾಲಾ ವಿದ್ಯಾರ್ಥಿಗಳಿಗೆ ವಿಜ್ಞಾನ ಮೇಳ', 'Science fair for school students held in Vijayapura', 'ಜಿಲ್ಲೆಯ ನೂರಾರು ವಿದ್ಯಾರ್ಥಿಗಳು ತಮ್ಮ ವೈಜ್ಞಾನಿಕ ಮಾದರಿಗಳನ್ನು ಪ್ರದರ್ಶಿಸಿದರು.', 'Hundreds of students from across the district showcased their science models.', { pick: 1 }],
  ['sports', 'belagavi', 'ಬೆಳಗಾವಿಯಲ್ಲಿ ಅಂತರ ಜಿಲ್ಲಾ ಕ್ರೀಡಾಕೂಟ ಮುಕ್ತಾಯ', 'Inter-district sports meet concludes in Belagavi', 'ಮೂರು ದಿನಗಳ ಕ್ರೀಡಾಕೂಟದಲ್ಲಿ ಅಥ್ಲೆಟಿಕ್ಸ್ ಮತ್ತು ಕಬಡ್ಡಿ ವಿಭಾಗಗಳಲ್ಲಿ ಸ್ಪರ್ಧೆಗಳು ನಡೆದವು.', 'The three-day meet featured athletics and kabaddi competitions.', { tr: 1 }],
  ['business', 'bengaluru', 'ಬೆಂಗಳೂರಿನಲ್ಲಿ ಸ್ಟಾರ್ಟ್‌ಅಪ್ ಉದ್ಯಮಿಗಳಿಗೆ ಹೊಸ ಕಾರ್ಯಾಗಾರ', 'New workshop for startup founders in Bengaluru', 'ಹೊಸ ಉದ್ಯಮ ಆರಂಭಿಸುವವರಿಗೆ ಹಣಕಾಸು ಮತ್ತು ಮಾರುಕಟ್ಟೆ ಕುರಿತು ಮಾರ್ಗದರ್ಶನ ನೀಡಲಾಯಿತು.', 'Founders received guidance on funding and marketing.', {}],
  ['crime', 'yadgir', 'ಯಾದಗಿರಿಯಲ್ಲಿ ರಸ್ತೆ ಸುರಕ್ಷತಾ ಅರಿವು ಅಭಿಯಾನ', 'Road safety awareness drive in Yadgir', 'ಪೊಲೀಸ್ ಇಲಾಖೆಯು ವಾಹನ ಚಾಲಕರಿಗೆ ಸಂಚಾರ ನಿಯಮಗಳ ಬಗ್ಗೆ ಅರಿವು ಮೂಡಿಸಿತು.', 'Police educated drivers about traffic rules.', {}],
  ['jobs', 'kalaburagi', 'ಕಲಬುರಗಿಯಲ್ಲಿ ಉದ್ಯೋಗ ಮೇಳ: ನೂರಾರು ಯುವಕರಿಗೆ ಅವಕಾಶ', 'Job fair in Kalaburagi offers openings to hundreds of youth', 'ವಿವಿಧ ಕಂಪನಿಗಳು ಪಾಲ್ಗೊಂಡು ಸ್ಥಳದಲ್ಲೇ ಸಂದರ್ಶನ ನಡೆಸಿದವು.', 'Several companies took part and held on-the-spot interviews.', { tr: 1 }],
  ['health', 'bagalkot', 'ಬಾಗಲಕೋಟೆಯಲ್ಲಿ ಉಚಿತ ಆರೋಗ್ಯ ತಪಾಸಣಾ ಶಿಬಿರ', 'Free health check-up camp in Bagalkot', 'ಸಾವಿರಾರು ನಾಗರಿಕರು ಶಿಬಿರದ ಪ್ರಯೋಜನ ಪಡೆದರು.', 'Thousands of residents benefited from the camp.', {}],
  ['entertainment', 'bengaluru', 'ಕನ್ನಡ ರಂಗಭೂಮಿ ಉತ್ಸವಕ್ಕೆ ಚಾಲನೆ', 'Kannada theatre festival kicks off', 'ಒಂದು ವಾರದ ಉತ್ಸವದಲ್ಲಿ ವಿವಿಧ ನಾಟಕಗಳು ಪ್ರದರ್ಶನಗೊಳ್ಳಲಿವೆ.', 'A week-long festival will stage a variety of plays.', {}],
  ['technology', 'bengaluru', 'ಗ್ರಾಮೀಣ ಶಾಲೆಗಳಿಗೆ ಡಿಜಿಟಲ್ ತರಗತಿ ಸೌಲಭ್ಯ', 'Digital classrooms for rural schools', 'ಸ್ಮಾರ್ಟ್ ಬೋರ್ಡ್ ಮತ್ತು ಇಂಟರ್ನೆಟ್ ಸೌಲಭ್ಯ ಒದಗಿಸುವ ಯೋಜನೆ ಆರಂಭವಾಗಿದೆ.', 'A scheme to provide smart boards and internet access has begun.', { tr: 1 }],
  ['articles', null, 'ಅಂಕಣ: ನಮ್ಮ ನೀರು, ನಮ್ಮ ಹೊಣೆ', 'Column: Our water, our responsibility', 'ಜಲ ಸಂರಕ್ಷಣೆ ಪ್ರತಿಯೊಬ್ಬರ ಕರ್ತವ್ಯ ಎಂಬುದನ್ನು ಈ ಅಂಕಣ ಚರ್ಚಿಸುತ್ತದೆ.', 'This column discusses why water conservation is everyone’s duty.', {}],
  ['opinion', null, 'ಸಂಪಾದಕೀಯ: ಪ್ರಾದೇಶಿಕ ಅಭಿವೃದ್ಧಿಗೆ ಸಮತೋಲನ ಬೇಕು', 'Editorial: Regional development needs balance', 'ಎಲ್ಲಾ ಜಿಲ್ಲೆಗಳಿಗೂ ಸಮಾನ ಅವಕಾಶ ದೊರೆಯಬೇಕು ಎಂಬುದು ಈ ಸಂಪಾದಕೀಯದ ಆಶಯ.', 'Every district deserves equal opportunity, argues this editorial.', {}],
  ['special-reports', 'raichur', 'ವಿಶೇಷ ವರದಿ: ತುಂಗಭದ್ರಾ ಕಾಲುವೆ ಆಧುನೀಕರಣ', 'Special report: Modernising the Tungabhadra canal', 'ಕಾಲುವೆ ದುರಸ್ತಿ ಮತ್ತು ನೀರಿನ ಹಂಚಿಕೆ ಕುರಿತ ಆಳವಾದ ನೋಟ.', 'An in-depth look at canal repair and water distribution.', { f: 1 }],
  ['national', null, 'ರಾಷ್ಟ್ರೀಯ: ಹೊಸ ರೈಲು ಮಾರ್ಗಕ್ಕೆ ಚಾಲನೆ', 'National: New railway line inaugurated', 'ಹೊಸ ಮಾರ್ಗದಿಂದ ಪ್ರಯಾಣದ ಸಮಯ ಕಡಿಮೆಯಾಗಲಿದೆ.', 'The new line will shorten travel times.', {}],
  ['international', null, 'ಅಂತರರಾಷ್ಟ್ರೀಯ: ಹವಾಮಾನ ಸಮ್ಮೇಳನ ಆರಂಭ', 'International: Climate summit begins', 'ವಿವಿಧ ದೇಶಗಳ ಪ್ರತಿನಿಧಿಗಳು ಸಮ್ಮೇಳನದಲ್ಲಿ ಭಾಗವಹಿಸಿದ್ದಾರೆ.', 'Delegates from many countries are attending the summit.', {}],
  ['karnataka', 'dharwad', 'ಧಾರವಾಡದಲ್ಲಿ ಸಾಹಿತ್ಯ ಸಮ್ಮೇಳನ', null, 'ಸ್ಥಳೀಯ ಸಾಹಿತಿಗಳು ಪಾಲ್ಗೊಂಡ ಸಮ್ಮೇಳನದಲ್ಲಿ ಪುಸ್ತಕ ಬಿಡುಗಡೆ ನಡೆಯಿತು.', null, {}],
  ['karnataka', 'koppal', null, 'Koppal fort restoration work gets underway', null, 'Restoration of the historic fort has started, officials said.', {}],
];

(async () => {
  try {
    const [[ex]] = await pool.query("SELECT COUNT(*) c FROM news WHERE slug LIKE 'demo-%'");
    if (ex.c) { console.log('Demo content already present — nothing to do.'); return; }
    const [[adm]] = await pool.query("SELECT id FROM users ORDER BY id LIMIT 1");
    const cat = async (s) => { const [[r]] = await pool.query('SELECT id FROM categories WHERE slug = ?', [s]); return r && r.id; };
    const dist = async (s) => { if (!s) return null; const [[r]] = await pool.query('SELECT id FROM districts WHERE slug = ?', [s]); return r && r.id; };
    const [rep] = await pool.query("INSERT INTO reporters (name_kn, name_en, district_id) VALUES ('ಮಾದರಿ ವರದಿಗಾರ', 'Sample Reporter', ?)", [await dist('bidar')]);
    const arts = []; for (let i = 0; i < 10; i++) arts.push(await art(i));
    let n = 0;
    for (const [c, d, tk, te, bk, be, fl] of ITEMS) {
      const a = arts[n % arts.length];
      const slug = await uniqueSlug('news', `demo-${te || tk || 'item'}-${n}`, { fallbackPrefix: 'demo' }).then((s) => (s.startsWith('demo-') ? s : `demo-${s}`));
      const when = new Date(Date.now() - n * 3.5 * 3600e3).toISOString().slice(0, 19).replace('T', ' ');
      const [r] = await pool.query(`INSERT INTO news (slug, category_id, district_id, reporter_id, created_by, featured_media_id, featured_image, image_caption, image_credit, status, is_featured, is_breaking, is_trending, is_editors_pick, priority, views, published_at)
        VALUES (?,?,?,?,?,?,?,?,?, 'published', ?,?,?,?,?,?,?)`, [slug, await cat(c), await dist(d), rep.insertId, adm.id, a.id, a.url, 'Sample artwork', 'Demo', fl.f ? 1 : 0, fl.b ? 1 : 0, fl.tr ? 1 : 0, fl.pick ? 1 : 0, fl.f ? 10 - n : 0, 200 - n * 9, when]);
      if (tk) await pool.query('INSERT INTO news_translations (news_id, lang, title, summary, content) VALUES (?,?,?,?,?)', [r.insertId, 'kn', tk, bk, `${NOTE_KN}<p>${bk}</p><p>ಹೆಚ್ಚಿನ ವಿವರಗಳು ಲಭ್ಯವಾದಂತೆ ಇಲ್ಲಿ ನವೀಕರಿಸಲಾಗುವುದು.</p>`]);
      if (te) await pool.query('INSERT INTO news_translations (news_id, lang, title, summary, content) VALUES (?,?,?,?,?)', [r.insertId, 'en', te, be, `${NOTE_EN}<p>${be}</p><p>More details will be added as they become available.</p>`]);
      n++;
    }
    // gallery
    const [g] = await pool.query("INSERT INTO galleries (slug, title_kn, title_en, event_date, cover_image) VALUES ('demo-gallery', 'ಮಾದರಿ ಗ್ಯಾಲರಿ', 'Sample gallery', CURDATE(), ?)", [arts[0].url]);
    for (let i = 0; i < 6; i++) await pool.query('INSERT INTO gallery_images (gallery_id, media_id, image_url, caption_kn, caption_en, sort_order) VALUES (?,?,?,?,?,?)', [g.insertId, arts[i].id, arts[i].url, `ಚಿತ್ರ ${i + 1}`, `Photo ${i + 1}`, i]);
    // videos (YouTube embeds; thumbnails load from YouTube when online)
    for (const [i, id] of ['M7lc1UVf-VE', 'ScMzIvxBSi4'].entries()) await pool.query("INSERT INTO videos (slug, title_kn, title_en, source, youtube_id, thumbnail, is_featured, published_at) VALUES (?,?,?, 'youtube', ?, ?, ?, UTC_TIMESTAMP())", [`demo-video-${i + 1}`, `ಮಾದರಿ ವಿಡಿಯೋ ${i + 1}`, `Sample video ${i + 1}`, id, `https://i.ytimg.com/vi/${id}/hqdefault.jpg`, i === 0 ? 1 : 0]);
    // ads
    for (const [pos, w, h, ci] of [['sidebar', 300, 250, 2], ['header', 970, 90, 5], ['between_news', 728, 90, 3], ['footer', 970, 90, 1]]) {
      const buf = await sharp({ create: { width: w, height: h, channels: 3, background: PALETTE[ci][0] } }).webp().toBuffer();
      const url = await storage.save(`demo/ad-${pos}.webp`, buf, 'image/webp');
      await pool.query('INSERT INTO advertisements (title, position, desktop_image, mobile_image, link_url) VALUES (?,?,?,?,?)', [`Demo ${pos} ad`, pos, url, url, 'https://example.com/']);
    }
    await pool.query("INSERT INTO breaking_news (headline_kn, headline_en, sort_order) VALUES ('ಮಾದರಿ ತುರ್ತು ಸುದ್ದಿ: ಇದು ಪರೀಕ್ಷಾ ಶೀರ್ಷಿಕೆ', 'Sample breaking headline: this is a test ticker item', 1)");
    console.log(`Demo content created: ${n} articles, 1 gallery, 2 videos, 4 ads.`);
  } catch (e) { console.error('Demo seed failed:', e); process.exitCode = 1; } finally { await pool.end(); }
})();
