export const LANGS = ['kn', 'en'];

const dict = {
  kn: {
    home: 'ಮುಖಪುಟ', latest: 'ತಾಜಾ ಬ್ಲಾಗ್', breaking: 'ತುರ್ತು ಬ್ಲಾಗ್', search: 'ಹುಡುಕಿ', search_ph: 'ಬ್ಲಾಗ್ ಹುಡುಕಿ…', epaper: 'ಇ-ಪೇಪರ್', login: 'ಲಾಗಿನ್',
    read_more: 'ಇನ್ನಷ್ಟು ಓದಿ', comments_n: 'ಕಾಮೆಂಟ್‌ಗಳು', view_all: 'ಎಲ್ಲವನ್ನೂ ವೀಕ್ಷಿಸಿ', top_headlines: 'ಪ್ರಮುಖ ಬ್ಲಾಗ್‌ಗಳು', trending: 'ಟ್ರೆಂಡಿಂಗ್', most_read: 'ಹೆಚ್ಚು ಓದಿದ್ದು',
    editors_picks: 'ಸಂಪಾದಕರ ಆಯ್ಕೆ', latest_updates: 'ಇತ್ತೀಚಿನ ಅಪ್‌ಡೇಟ್‌ಗಳು', video_news: 'ವಿಡಿಯೋ ಬ್ಲಾಗ್', photo_gallery: 'ಫೋಟೋ ಗ್ಯಾಲರಿ', opinion: 'ಅಭಿಪ್ರಾಯ ಮತ್ತು ಸಂಪಾದಕೀಯ',
    special_reports: 'ವಿಶೇಷ ವರದಿಗಳು', recently_viewed: 'ಇತ್ತೀಚೆಗೆ ನೋಡಿದ್ದು', newsletter: 'ಬ್ಲಾಗ್ ಸುದ್ದಿಪತ್ರ', newsletter_text: 'ಪ್ರತಿದಿನದ ಪ್ರಮುಖ ಬ್ಲಾಗ್‌ಗಳನ್ನು ಇಮೇಲ್‌ನಲ್ಲಿ ಪಡೆಯಿರಿ.',
    email: 'ಇಮೇಲ್', subscribe: 'ಚಂದಾದಾರರಾಗಿ', subscribed: 'ಧನ್ಯವಾದಗಳು! ನೀವು ಚಂದಾದಾರರಾಗಿದ್ದೀರಿ.', follow_us: 'ನಮ್ಮನ್ನು ಅನುಸರಿಸಿ', contact: 'ಸಂಪರ್ಕ', quick_links: 'ಮುಖ್ಯ ಲಿಂಕ್‌ಗಳು',
    by: 'ಬರೆದವರು', published: 'ಪ್ರಕಟಿತ', updated: 'ಅಪ್‌ಡೇಟ್', min_read: 'ನಿಮಿಷ ಓದು', share: 'ಹಂಚಿಕೊಳ್ಳಿ', print: 'ಮುದ್ರಿಸಿ', font_size: 'ಅಕ್ಷರ ಗಾತ್ರ', related: 'ಸಂಬಂಧಿತ ಬ್ಲಾಗ್',
    prev: 'ಹಿಂದಿನ ಬ್ಲಾಗ್', next: 'ಮುಂದಿನ ಬ್ಲಾಗ್', comments: 'ಕಾಮೆಂಟ್‌ಗಳು', name: 'ಹೆಸರು', your_comment: 'ನಿಮ್ಮ ಕಾಮೆಂಟ್', post_comment: 'ಕಾಮೆಂಟ್ ಸಲ್ಲಿಸಿ',
    comment_pending: 'ನಿಮ್ಮ ಕಾಮೆಂಟ್ ಪರಿಶೀಲನೆಯ ನಂತರ ಪ್ರಕಟವಾಗುತ್ತದೆ.', no_news: 'ಯಾವುದೇ ಬ್ಲಾಗ್ ಸಿಗಲಿಲ್ಲ.', loading: 'ಲೋಡ್ ಆಗುತ್ತಿದೆ…', error: 'ದೋಷ ಸಂಭವಿಸಿದೆ.',
    page_not_found: 'ಪುಟ ಸಿಗಲಿಲ್ಲ', back_home: 'ಮುಖಪುಟಕ್ಕೆ ಹೋಗಿ', all_districts: 'ಎಲ್ಲಾ ಜಿಲ್ಲೆಗಳು', all_categories: 'ಎಲ್ಲಾ ವಿಭಾಗಗಳು', category: 'ವಿಭಾಗ', district: 'ಜಿಲ್ಲೆ', reporter: 'ವರದಿಗಾರ',
    date_from: 'ದಿನಾಂಕದಿಂದ', date_to: 'ದಿನಾಂಕದವರೆಗೆ', lang_filter: 'ಈ ಭಾಷೆಯ ಬ್ಲಾಗ್ ಮಾತ್ರ', apply: 'ಅನ್ವಯಿಸಿ', results: 'ಫಲಿತಾಂಶಗಳು', previous: 'ಹಿಂದಿನದು', next_page: 'ಮುಂದಿನದು',
    videos: 'ವಿಡಿಯೋಗಳು', galleries: 'ಫೋಟೋ ಗ್ಯಾಲರಿಗಳು', photos: 'ಫೋಟೋಗಳು', featured_video: 'ವಿಶೇಷ ವಿಡಿಯೋ', latest_videos: 'ಇತ್ತೀಚಿನ ವಿಡಿಯೋಗಳು', views: 'ವೀಕ್ಷಣೆ',
    notify: 'ತುರ್ತು ಬ್ಲಾಗ್ ಅಧಿಸೂಚನೆ', notify_on: 'ಅಧಿಸೂಚನೆ ಸಕ್ರಿಯ', maintenance: 'ಸೈಟ್ ನಿರ್ವಹಣೆಯಲ್ಲಿದೆ. ದಯವಿಟ್ಟು ಸ್ವಲ್ಪ ಸಮಯದ ನಂತರ ಬನ್ನಿ.', language: 'ಭಾಷೆ', dark: 'ಡಾರ್ಕ್ ಮೋಡ್',
    advertisement: 'ಜಾಹೀರಾತು', copyright: 'ಎಲ್ಲಾ ಹಕ್ಕುಗಳನ್ನು ಕಾಯ್ದಿರಿಸಲಾಗಿದೆ', fallback_lang: 'ಈ ಬ್ಲಾಗ್ ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿ ಮಾತ್ರ ಲಭ್ಯವಿದೆ.', tags: 'ಟ್ಯಾಗ್‌ಗಳು', rss: 'RSS',
    day: ['ಭಾನುವಾರ', 'ಸೋಮವಾರ', 'ಮಂಗಳವಾರ', 'ಬುಧವಾರ', 'ಗುರುವಾರ', 'ಶುಕ್ರವಾರ', 'ಶನಿವಾರ'],
  },
  en: {
    home: 'Home', latest: 'Latest Blogs', breaking: 'Breaking', search: 'Search', search_ph: 'Search blogs…', epaper: 'E-Paper', login: 'Login',
    read_more: 'Read more', by: 'Written By', comments_n: 'comments', view_all: 'View all', top_headlines: 'Top Headlines', trending: 'Trending', most_read: 'Most Read',
    editors_picks: "Editor's Picks", latest_updates: 'Latest Updates', video_news: 'Video Blogs', photo_gallery: 'Photo Gallery', opinion: 'Opinion & Editorial',
    special_reports: 'Special Reports', recently_viewed: 'Recently Viewed', newsletter: 'Blog Newsletter', newsletter_text: 'Get our latest blogs in your inbox.',
    email: 'Email', subscribe: 'Subscribe', subscribed: 'Thank you! You are subscribed.', follow_us: 'Follow us', contact: 'Contact', quick_links: 'Quick links',
    published: 'Published', updated: 'Updated', min_read: 'min read', share: 'Share', print: 'Print', font_size: 'Font size', related: 'Related blogs',
    prev: 'Previous story', next: 'Next story', comments: 'Comments', name: 'Name', your_comment: 'Your comment', post_comment: 'Post comment',
    comment_pending: 'Your comment will appear after moderation.', no_news: 'No blogs found.', loading: 'Loading…', error: 'Something went wrong.',
    page_not_found: 'Page not found', back_home: 'Back to home', all_districts: 'All districts', all_categories: 'All categories', category: 'Category', district: 'District', reporter: 'Reporter',
    date_from: 'From date', date_to: 'To date', lang_filter: 'Only blogs written in this language', apply: 'Apply', results: 'Results', previous: 'Previous', next_page: 'Next',
    videos: 'Videos', galleries: 'Photo Galleries', photos: 'photos', featured_video: 'Featured video', latest_videos: 'Latest videos', views: 'views',
    notify: 'Breaking blog alerts', notify_on: 'Alerts on', maintenance: 'The site is under maintenance. Please check back soon.', language: 'Language', dark: 'Dark mode',
    advertisement: 'Advertisement', copyright: 'All rights reserved', fallback_lang: 'This story is available in Kannada only.', tags: 'Tags', rss: 'RSS',
    day: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  },
};

export const t = (lang, key) => (dict[lang] && dict[lang][key]) ?? dict.en[key] ?? key;
export const pick = (obj, base, lang) => (obj ? obj[`${base}_${lang}`] || obj[`${base}_${lang === 'kn' ? 'en' : 'kn'}`] || '' : '');

const TZ = 'Asia/Kolkata';
const parse = (s) => (s ? new Date(String(s).replace(' ', 'T') + 'Z') : null);
export const fmtDateTime = (s, lang) => { const d = parse(s); return d ? new Intl.DateTimeFormat(lang === 'kn' ? 'kn-IN' : 'en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: TZ }).format(d) : ''; };
export const fmtDate = (s, lang) => { const d = parse(s); return d ? new Intl.DateTimeFormat(lang === 'kn' ? 'kn-IN' : 'en-IN', { dateStyle: 'medium', timeZone: TZ }).format(d) : ''; };
export const timeAgo = (s, lang) => {
  const d = parse(s); if (!d) return '';
  const mins = Math.round((Date.now() - d.getTime()) / 60000);
  const rtf = new Intl.RelativeTimeFormat(lang === 'kn' ? 'kn' : 'en', { numeric: 'auto' });
  if (mins < 60) return rtf.format(-Math.max(mins, 0), 'minute');
  if (mins < 1440) return rtf.format(-Math.round(mins / 60), 'hour');
  if (mins < 43200) return rtf.format(-Math.round(mins / 1440), 'day');
  return fmtDate(s, lang);
};
// datetime-local <-> UTC DB string helpers (admin forms edit in India time)
export const toLocalInput = (s) => { const d = parse(s); if (!d) return ''; const ist = new Date(d.getTime() + 330 * 60000); return ist.toISOString().slice(0, 16); };
export const fromLocalInput = (v) => (v ? new Date(new Date(`${v}:00Z`).getTime() - 330 * 60000).toISOString() : null);
