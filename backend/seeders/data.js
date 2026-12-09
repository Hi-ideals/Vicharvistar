// Reference data only (roles, permissions, taxonomy, static pages). No fake news content.
const PERMISSIONS = ['create', 'read', 'update', 'delete', 'publish', 'approve', 'manage_ads', 'manage_users', 'manage_settings'];

const ROLES = [
  { slug: 'super_admin', name: 'Super Admin', perms: PERMISSIONS },
  { slug: 'administrator', name: 'Administrator', perms: PERMISSIONS },
  { slug: 'editor', name: 'Editor', perms: ['create', 'read', 'update', 'delete', 'publish', 'approve'] },
  { slug: 'sub_editor', name: 'Sub Editor', perms: ['create', 'read', 'update', 'approve'] },
  { slug: 'reporter', name: 'Reporter', perms: ['create', 'read', 'update'] },
  { slug: 'content_manager', name: 'Content Manager', perms: ['create', 'read', 'update', 'delete', 'publish'] },
  { slug: 'ad_manager', name: 'Advertisement Manager', perms: ['read', 'manage_ads'] },
];

const DISTRICTS = [
  ['bidar', 'ಬೀದರ್', 'Bidar'], ['kalaburagi', 'ಕಲಬುರಗಿ', 'Kalaburagi'], ['yadgir', 'ಯಾದಗಿರಿ', 'Yadgir'],
  ['raichur', 'ರಾಯಚೂರು', 'Raichur'], ['vijayapura', 'ವಿಜಯಪುರ', 'Vijayapura'], ['bagalkot', 'ಬಾಗಲಕೋಟೆ', 'Bagalkot'],
  ['belagavi', 'ಬೆಳಗಾವಿ', 'Belagavi'], ['bengaluru', 'ಬೆಂಗಳೂರು', 'Bengaluru'], ['koppal', 'ಕೊಪ್ಪಳ', 'Koppal'],
  ['ballari', 'ಬಳ್ಳಾರಿ', 'Ballari'], ['dharwad', 'ಧಾರವಾಡ', 'Dharwad'], ['gadag', 'ಗದಗ', 'Gadag'],
  ['haveri', 'ಹಾವೇರಿ', 'Haveri'], ['uttara-kannada', 'ಉತ್ತರ ಕನ್ನಡ', 'Uttara Kannada'], ['vijayanagara', 'ವಿಜಯನಗರ', 'Vijayanagara'],
  ['mysuru', 'ಮೈಸೂರು', 'Mysuru'], ['mandya', 'ಮಂಡ್ಯ', 'Mandya'], ['hassan', 'ಹಾಸನ', 'Hassan'],
  ['tumakuru', 'ತುಮಕೂರು', 'Tumakuru'], ['shivamogga', 'ಶಿವಮೊಗ್ಗ', 'Shivamogga'], ['davanagere', 'ದಾವಣಗೆರೆ', 'Davanagere'],
  ['chitradurga', 'ಚಿತ್ರದುರ್ಗ', 'Chitradurga'], ['kolar', 'ಕೋಲಾರ', 'Kolar'], ['chikkaballapura', 'ಚಿಕ್ಕಬಳ್ಳಾಪುರ', 'Chikkaballapura'],
  ['ramanagara', 'ರಾಮನಗರ', 'Ramanagara'], ['chamarajanagar', 'ಚಾಮರಾಜನಗರ', 'Chamarajanagar'], ['kodagu', 'ಕೊಡಗು', 'Kodagu'],
  ['chikkamagaluru', 'ಚಿಕ್ಕಮಗಳೂರು', 'Chikkamagaluru'], ['udupi', 'ಉಡುಪಿ', 'Udupi'], ['dakshina-kannada', 'ದಕ್ಷಿಣ ಕನ್ನಡ', 'Dakshina Kannada'],
];

// [slug, kn, en, showOnHome]
const CATEGORIES = [
  ['karnataka', 'ಕರ್ನಾಟಕ', 'Karnataka', 1], ['national', 'ರಾಷ್ಟ್ರೀಯ', 'National', 1], ['international', 'ಅಂತರರಾಷ್ಟ್ರೀಯ', 'International', 1],
  ['politics', 'ರಾಜಕೀಯ', 'Politics', 1], ['crime', 'ಅಪರಾಧ', 'Crime', 1], ['education', 'ಶಿಕ್ಷಣ', 'Education', 1],
  ['jobs', 'ಉದ್ಯೋಗ', 'Jobs', 1], ['business', 'ವ್ಯಾಪಾರ', 'Business', 1], ['sports', 'ಕ್ರೀಡೆ', 'Sports', 1],
  ['entertainment', 'ಮನರಂಜನೆ', 'Entertainment', 1], ['technology', 'ತಂತ್ರಜ್ಞಾನ', 'Technology', 1], ['agriculture', 'ಕೃಷಿ', 'Agriculture', 1],
  ['health', 'ಆರೋಗ್ಯ', 'Health', 1], ['articles', 'ಅಂಕಣ', 'Articles', 1], ['opinion', 'ಅಭಿಪ್ರಾಯ', 'Opinion & Editorial', 0],
  ['special-reports', 'ವಿಶೇಷ ವರದಿ', 'Special Reports', 0], ['district-news', 'ಜಿಲ್ಲಾ ಬ್ಲಾಗ್', 'District Blogs', 1],
];

// link_type, target_slug, kn, en
const NAV = [
  ['home', null, 'ಮುಖಪುಟ', 'Home'], ['latest', null, 'ತಾಜಾ ಬ್ಲಾಗ್', 'Latest Blogs'],
  ['category', 'karnataka', 'ಕರ್ನಾಟಕ', 'Karnataka'],
  ['district', 'bidar', 'ಬೀದರ್', 'Bidar'], ['district', 'kalaburagi', 'ಕಲಬುರಗಿ', 'Kalaburagi'], ['district', 'yadgir', 'ಯಾದಗಿರಿ', 'Yadgir'],
  ['district', 'raichur', 'ರಾಯಚೂರು', 'Raichur'], ['district', 'vijayapura', 'ವಿಜಯಪುರ', 'Vijayapura'], ['district', 'bagalkot', 'ಬಾಗಲಕೋಟೆ', 'Bagalkot'],
  ['district', 'belagavi', 'ಬೆಳಗಾವಿ', 'Belagavi'], ['district', 'bengaluru', 'ಬೆಂಗಳೂರು', 'Bengaluru'],
  ['category', 'politics', 'ರಾಜಕೀಯ', 'Politics'], ['category', 'crime', 'ಅಪರಾಧ', 'Crime'], ['category', 'education', 'ಶಿಕ್ಷಣ', 'Education'],
  ['category', 'jobs', 'ಉದ್ಯೋಗ', 'Jobs'], ['category', 'business', 'ವ್ಯಾಪಾರ', 'Business'], ['category', 'sports', 'ಕ್ರೀಡೆ', 'Sports'],
  ['category', 'entertainment', 'ಮನರಂಜನೆ', 'Entertainment'], ['category', 'agriculture', 'ಕೃಷಿ', 'Agriculture'], ['category', 'articles', 'ಅಂಕಣ', 'Articles'],
];

// slug, kn title, en title
const PAGES = [
  ['about-us', 'ನಮ್ಮ ಬಗ್ಗೆ', 'About Us'], ['contact-us', 'ಸಂಪರ್ಕಿಸಿ', 'Contact Us'], ['privacy-policy', 'ಗೌಪ್ಯತಾ ನೀತಿ', 'Privacy Policy'],
  ['terms-and-conditions', 'ನಿಯಮಗಳು ಮತ್ತು ಷರತ್ತುಗಳು', 'Terms and Conditions'], ['disclaimer', 'ಹಕ್ಕು ನಿರಾಕರಣೆ', 'Disclaimer'],
  ['editorial-policy', 'ಸಂಪಾದಕೀಯ ನೀತಿ', 'Editorial Policy'], ['advertise-with-us', 'ನಮ್ಮೊಂದಿಗೆ ಜಾಹೀರಾತು ನೀಡಿ', 'Advertise With Us'],
  ['careers', 'ಉದ್ಯೋಗಾವಕಾಶ', 'Careers'], ['our-team', 'ನಮ್ಮ ತಂಡ', 'Our Team'],
];

const SETTINGS = {
  site_name_kn: 'ಉತ್ತರ ಸುದ್ದಿ', site_name_en: 'Uttara Suddi', tagline_kn: 'ಉತ್ತರ ಕರ್ನಾಟಕದ ಧ್ವನಿ', tagline_en: 'Voice of North Karnataka',
  logo: '', favicon: '', contact_email: '', contact_phone: '', contact_address: '', facebook_url: '', x_url: '', youtube_url: '',
  instagram_url: '', whatsapp_url: '', epaper_url: '', default_language: 'kn', enabled_languages: 'kn,en', google_analytics_id: '',
  search_console_verification: '', ticker_enabled: '1', ads_enabled: '1', maintenance_mode: '0', show_login_button: '1',
  show_logo_image: '1', show_logo_text: '1', logo_height: '56', logo_width: '', show_weather: '0', weather_city: 'Bidar', footer_text_kn: '', footer_text_en: '', smtp_host: '', smtp_port: '587', smtp_user: '', smtp_from: '',
  comments_enabled: '1',
};

module.exports = { PERMISSIONS, ROLES, DISTRICTS, CATEGORIES, NAV, PAGES, SETTINGS };
