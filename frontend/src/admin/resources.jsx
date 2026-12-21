import { StatusBadge, dt } from './ui';
import { mediaUrl } from '../services/api';

const bool = (v) => (v ? <span className="badge bg-success">Yes</span> : <span className="badge bg-secondary">No</span>);
const img = (v) => (v ? <img className="thumb-sm" src={mediaUrl(v)} alt="" /> : <span className="text-muted">—</span>);
const nameOpt = { label: (d) => `${d.name_en} / ${d.name_kn}`, value: 'id' };
const KN = 'Write in Kannada';

export const categories = {
  title: 'Categories', singular: 'category', endpoint: 'categories', write: 'publish', nameKey: 'name_en', reorder: true,
  columns: [{ label: 'Kannada', key: 'name_kn' }, { label: 'English', key: 'name_en' }, { label: 'Slug', key: 'slug' }, { label: 'Parent', render: (r) => r.parent_id || '—' }, { label: 'Home', render: (r) => bool(r.show_on_home) }, { label: 'Active', render: (r) => bool(r.is_active) }],
  fields: [
    { name: 'name_kn', label: 'Name (ಕನ್ನಡ)', required: true, kn: true, half: true }, { name: 'name_en', label: 'Name (English)', required: true, half: true },
    { name: 'slug', label: 'URL slug', hint: 'Leave blank to generate from the English name', half: true }, { name: 'parent_id', label: 'Parent category', type: 'select', int: true, optionsFrom: { endpoint: 'categories', ...nameOpt }, half: true },
    { name: 'description_kn', label: 'Description (ಕನ್ನಡ)', type: 'textarea', kn: true }, { name: 'description_en', label: 'Description (English)', type: 'textarea' },
    { name: 'image', label: 'Category image', type: 'image' }, { name: 'meta_title', label: 'SEO title', half: true }, { name: 'meta_description', label: 'SEO description', half: true },
    { name: 'sort_order', label: 'Display order', type: 'number', half: true, default: 0 }, { name: 'show_on_home', label: 'Show section on homepage', type: 'bool' }, { name: 'is_active', label: 'Active', type: 'bool' },
  ],
};

export const districts = {
  title: 'Districts', singular: 'district', endpoint: 'districts', write: 'publish', nameKey: 'name_en', reorder: true,
  columns: [{ label: 'Image', render: (r) => img(r.image) }, { label: 'Kannada', key: 'name_kn' }, { label: 'English', key: 'name_en' }, { label: 'Slug', key: 'slug' }, { label: 'Active', render: (r) => bool(r.is_active) }],
  fields: [
    { name: 'name_kn', label: 'Name (ಕನ್ನಡ)', required: true, kn: true, half: true }, { name: 'name_en', label: 'Name (English)', required: true, half: true }, { name: 'slug', label: 'URL slug', half: true, hint: 'Blank = auto' },
    { name: 'sort_order', label: 'Display order', type: 'number', half: true, default: 0 },
    { name: 'description_kn', label: 'Description (ಕನ್ನಡ)', type: 'textarea', kn: true }, { name: 'description_en', label: 'Description (English)', type: 'textarea' }, { name: 'image', label: 'District image', type: 'image' },
    { name: 'meta_title', label: 'SEO title', half: true }, { name: 'meta_description', label: 'SEO description', half: true }, { name: 'is_active', label: 'Active', type: 'bool' },
  ],
};

const NAV_TYPES = [['home', 'Home'], ['latest', 'Latest blogs'], ['category', 'Category'], ['district', 'District'], ['page', 'Page'], ['custom', 'Custom URL']].map(([value, label]) => ({ value, label }));
export const navigation = {
  title: 'Navigation menu', singular: 'menu item', endpoint: 'navigation', write: 'publish', nameKey: 'label_en', reorder: true, search: false, limit: 100,
  columns: [{ label: 'Kannada', key: 'label_kn' }, { label: 'English', key: 'label_en' }, { label: 'Type', key: 'link_type' }, { label: 'Sub-menu of', render: (r) => (r.parent_id ? <span className="badge bg-light text-dark border">#{r.parent_id}</span> : <span className="text-muted">— top level</span>) }, { label: 'Target', render: (r) => r.target_slug || r.custom_url || '—' }, { label: 'Visible', render: (r) => bool(r.is_active) }],
  fields: [
    { name: 'label_kn', label: 'Label (ಕನ್ನಡ)', required: true, kn: true, half: true }, { name: 'label_en', label: 'Label (English)', required: true, half: true },
    { name: 'parent_id', label: 'Show under (sub-menu of)', type: 'select', int: true, hint: 'Leave empty for a main-menu item. Pick a top-level item to make this a dropdown entry.', optionsFrom: { endpoint: 'navigation', label: (d) => d.label_en, value: 'id' }, half: true },
    { name: 'link_type', label: 'Links to', type: 'select', options: NAV_TYPES, required: true, half: true, default: 'category' },
    { name: 'target_slug', label: 'Target slug', hint: 'Category / district / page slug (e.g. bidar)', half: true, showIf: (w) => ['category', 'district', 'page'].includes(w.link_type) },
    { name: 'custom_url', label: 'Custom URL', hint: 'https://… or /kn/videos. Leave empty on a dropdown group that only opens its sub-menu.', showIf: (w) => w.link_type === 'custom' }, { name: 'is_active', label: 'Visible in menu', type: 'bool' },
  ],
};

export const breaking = {
  title: 'Breaking blog ticker', singular: 'headline', endpoint: 'breaking-news', write: 'publish', nameKey: 'headline_en', reorder: true, search: false,
  columns: [{ label: 'Kannada headline', key: 'headline_kn' }, { label: 'English headline', key: 'headline_en' }, { label: 'Window', render: (r) => (r.start_at || r.end_at ? `${r.start_at ? dt(r.start_at) : '…'} → ${r.end_at ? dt(r.end_at) : '…'}` : 'Always') }, { label: 'Active', render: (r) => bool(r.is_active) }],
  fields: [
    { name: 'headline_kn', label: 'Headline (ಕನ್ನಡ)', required: true, kn: true }, { name: 'headline_en', label: 'Headline (English)', required: true },
    { name: 'news_id', label: 'Link to article (optional)', type: 'select', int: true, optionsFrom: { endpoint: 'news', label: (d) => d.title_en || d.title_kn }, half: true }, { name: 'link_url', label: 'Or external URL', half: true },
    { name: 'start_at', label: 'Show from (India time)', type: 'datetime', half: true }, { name: 'end_at', label: 'Hide after (India time)', type: 'datetime', half: true }, { name: 'is_active', label: 'Active', type: 'bool' },
  ],
};

export const videos = {
  title: 'Videos', singular: 'video', endpoint: 'videos', write: 'publish', nameKey: 'title_en',
  filters: [{ name: 'is_published', label: 'Any status', options: [{ value: 1, label: 'Published' }, { value: 0, label: 'Hidden' }] }],
  columns: [{ label: 'Thumb', render: (r) => img(r.thumbnail) }, { label: 'Title', render: (r) => r.title_en }, { label: 'Source', key: 'source' }, { label: 'Views', key: 'views' }, { label: 'Featured', render: (r) => bool(r.is_featured) }, { label: 'Published', render: (r) => bool(r.is_published) }],
  fields: [
    { name: 'title_kn', label: 'Title (ಕನ್ನಡ)', required: true, kn: true, half: true }, { name: 'title_en', label: 'Title (English)', required: true, half: true },
    { name: 'source', label: 'Source', type: 'select', required: true, default: 'youtube', options: [{ value: 'youtube', label: 'YouTube' }, { value: 'upload', label: 'Uploaded video' }], half: true },
    { name: 'category_id', label: 'Video category', type: 'select', int: true, optionsFrom: { endpoint: 'categories', ...nameOpt }, half: true },
    { name: 'youtube_id', label: 'YouTube URL or ID', showIf: (w) => w.source === 'youtube', hint: 'Paste the full video link; the thumbnail is fetched automatically' },
    { name: 'video_url', label: 'Video file', type: 'image', mediaType: 'video', showIf: (w) => w.source === 'upload' }, { name: 'thumbnail', label: 'Custom thumbnail (optional)', type: 'image' },
    { name: 'description_kn', label: 'Description (ಕನ್ನಡ)', type: 'textarea', kn: true }, { name: 'description_en', label: 'Description (English)', type: 'textarea' },
    { name: 'published_at', label: 'Publish at (India time)', type: 'datetime', half: true }, { name: 'is_featured', label: 'Featured video', type: 'bool' }, { name: 'is_published', label: 'Published', type: 'bool' },
  ],
};

export const ads = {
  title: 'Advertisements', singular: 'advertisement', endpoint: 'advertisements', write: 'manage_ads', nameKey: 'title',
  filters: [{ name: 'position', label: 'All positions', options: ['header', 'home_banner', 'sidebar', 'between_news', 'article', 'footer', 'mobile'].map((v) => ({ value: v, label: v })) }, { name: 'is_active', label: 'Any state', options: [{ value: 1, label: 'Active' }, { value: 0, label: 'Disabled' }] }],
  columns: [{ label: 'Banner', render: (r) => img(r.desktop_image) }, { label: 'Title', key: 'title' }, { label: 'Position', key: 'position' }, { label: 'Runs', render: (r) => `${r.start_date ? dt(r.start_date) : 'now'} → ${r.end_date ? dt(r.end_date) : 'open'}` }, { label: 'Impr.', key: 'impressions' }, { label: 'Clicks', key: 'clicks' }, { label: 'On', render: (r) => bool(r.is_active) }],
  fields: [
    { name: 'title', label: 'Title (internal)', required: true, half: true },
    { name: 'position', label: 'Position', type: 'select', required: true, half: true, default: 'sidebar', options: [['header', 'Header'], ['home_banner', 'Homepage banner'], ['sidebar', 'Sidebar'], ['between_news', 'Between blogs'], ['article', 'Article page'], ['footer', 'Footer'], ['mobile', 'Mobile only']].map(([value, label]) => ({ value, label })) },
    { name: 'desktop_image', label: 'Desktop banner', type: 'image', hint: 'Recommended: header 970×90, sidebar 300×250' }, { name: 'mobile_image', label: 'Mobile banner', type: 'image', hint: 'Shown on screens ≤ 640px, e.g. 320×100' },
    { name: 'link_url', label: 'Advertiser link (click-tracked)', hint: 'https://…' }, { name: 'html_code', label: 'Or custom HTML / ad code', type: 'textarea', hint: 'Runs in a sandboxed frame. Used instead of images when provided.' },
    { name: 'start_date', label: 'Start (India time)', type: 'datetime', half: true }, { name: 'end_date', label: 'End (India time)', type: 'datetime', half: true },
    { name: 'sort_order', label: 'Order', type: 'number', half: true, default: 0 }, { name: 'is_active', label: 'Enabled', type: 'bool' },
  ],
};

export const popups = {
  title: 'Popups', singular: 'popup', endpoint: 'popups', write: 'manage_ads', nameKey: 'title',
  filters: [{ name: 'show_on', label: 'All pages', options: [{ value: 'home', label: 'Home page only' }, { value: 'all', label: 'All pages' }, { value: 'other', label: 'Other pages only' }] }, { name: 'is_active', label: 'Any state', options: [{ value: 1, label: 'Shown' }, { value: 0, label: 'Hidden' }] }],
  columns: [{ label: 'Media', render: (r) => (r.media_type === 'youtube' ? '▶ YouTube' : r.media_type === 'video' ? '▶ Video' : img(r.image)) }, { label: 'Title', key: 'title' }, { label: 'Shown on', render: (r) => ({ home: 'Home page', all: 'All pages', other: 'Other pages' }[r.show_on]) }, { label: 'Repeat', render: (r) => ({ always: 'Every visit', session: 'Once per session', daily: 'Once a day', once: 'Once per visitor' }[r.frequency]) },
    { label: 'Runs', render: (r) => `${r.start_date ? dt(r.start_date) : 'now'} → ${r.end_date ? dt(r.end_date) : 'open'}` }, { label: 'Show', render: (r) => bool(r.is_active) }],
  fields: [
    { name: 'title', label: 'Title (internal name, e.g. “Diwali greeting”)', required: true },
    { name: 'media_type', label: 'Popup media', type: 'select', half: true, default: 'image', options: [{ value: 'image', label: 'Image' }, { value: 'youtube', label: 'YouTube video' }, { value: 'video', label: 'Uploaded video file' }], hint: 'Choose what appears at the top of the popup.' },
    { name: 'youtube_url', label: 'YouTube link', half: true, showIf: (w) => w.media_type === 'youtube', hint: 'Paste the video link, e.g. https://www.youtube.com/watch?v=…' },
    { name: 'video_url', label: 'Video file', type: 'image', mediaType: 'video', showIf: (w) => w.media_type === 'video', hint: 'Upload in Media library first, or paste a link to an .mp4 file.' },
    { name: 'image', label: 'Popup image', type: 'image', showIf: (w) => w.media_type !== 'youtube', hint: 'Wide or square pictures both work (about 800×600 is good). For an uploaded video this is the cover picture shown before it plays. Optional.' },
    { name: 'heading_kn', label: 'Heading (ಕನ್ನಡ)', half: true }, { name: 'heading_en', label: 'Heading (English)', half: true },
    { name: 'body_kn', label: 'Text (ಕನ್ನಡ)', type: 'textarea', half: true }, { name: 'body_en', label: 'Text (English)', type: 'textarea', half: true },
    { name: 'button_label_kn', label: 'Button text (ಕನ್ನಡ)', half: true }, { name: 'button_label_en', label: 'Button text (English)', half: true },
    { name: 'button_url', label: 'Button link', hint: 'https://… or a page of this site like /en/category/politics. Leave empty for no button.' },
    { name: 'show_on', label: 'Show on', type: 'select', required: true, half: true, default: 'home', options: [{ value: 'home', label: 'Home page only' }, { value: 'all', label: 'All pages (home + others)' }, { value: 'other', label: 'Other pages only (not home)' }] },
    { name: 'frequency', label: 'How often', type: 'select', required: true, half: true, default: 'session', options: [{ value: 'always', label: 'Every time a page opens' }, { value: 'session', label: 'Once per visit (browser session)' }, { value: 'daily', label: 'Once a day' }, { value: 'once', label: 'Only once per visitor' }] },
    { name: 'delay_seconds', label: 'Show after (seconds)', type: 'number', half: true, default: 2 },
    { name: 'popup_width', label: 'Popup width (pixels, 0 = auto)', type: 'number', half: true, default: 520, hint: '0 = automatic (fits the picture / text). Or 240–1200. Small ≈ 360, medium ≈ 520, large ≈ 760, extra large ≈ 1000. On phones it always fits the screen.' },
    { name: 'image_height', label: 'Image height (pixels, 0 = auto)', type: 'number', half: true, default: 0, hint: '0 = automatic (full picture, natural shape). Or type e.g. 200 / 300 / 450 to fix the height.' },
    { name: 'image_fit', label: 'Image fit', type: 'select', half: true, default: 'cover', options: [{ value: 'cover', label: 'Fill the box (may crop edges)' }, { value: 'contain', label: 'Show the whole picture (no crop)' }], hint: 'Only matters when an image height is set.' }, { name: 'sort_order', label: 'Order (lowest shows first)', type: 'number', half: true, default: 0 },
    { name: 'start_date', label: 'Show from (India time)', type: 'datetime', half: true, hint: 'Leave empty to start now' }, { name: 'end_date', label: 'Hide after (India time)', type: 'datetime', half: true, hint: 'Leave empty to keep showing' },
    { name: 'is_active', label: 'Show popup (turn off to hide)', type: 'bool' },
  ],
};

export const users = {
  title: 'Users', singular: 'user', endpoint: 'users', write: 'manage_users', nameKey: 'email',
  filters: [],
  columns: [{ label: 'Name', key: 'name' }, { label: 'Email', key: 'email' }, { label: 'Role', key: 'role_name' }, { label: 'Last login', render: (r) => (r.last_login_at ? dt(r.last_login_at) : 'never') }, { label: 'Active', render: (r) => bool(r.is_active) }],
  fields: [
    { name: 'name', label: 'Full name', required: true, half: true }, { name: 'email', label: 'Email', required: true, half: true },
    { name: 'role_id', label: 'Role', type: 'select', int: true, required: true, half: true, optionsFrom: { endpoint: 'roles', label: (d) => d.name } }, { name: 'phone', label: 'Phone', half: true },
    { name: 'password', label: 'Password', hint: 'Minimum 10 characters. On edit, leave blank to keep the current password.' }, { name: 'is_active', label: 'Account active', type: 'bool' },
  ],
};

export const reporters = {
  title: 'Authors', singular: 'author', endpoint: 'reporters', write: 'manage_users', nameKey: 'name_en',
  columns: [{ label: 'Photo', render: (r) => img(r.photo) }, { label: 'Kannada', key: 'name_kn' }, { label: 'English', key: 'name_en' }, { label: 'Base district', render: (r) => r.district_name_en || '—' }, { label: 'Login', render: (r) => r.email || <span className="text-muted">none</span> }, { label: 'Blogs', key: 'news_count' }, { label: 'Active', render: (r) => bool(r.is_active) }],
  fields: [
    { name: 'name_kn', label: 'Name (ಕನ್ನಡ)', required: true, kn: true, half: true }, { name: 'name_en', label: 'Name (English)', required: true, half: true },
    { name: 'photo', label: 'Photo', type: 'image' }, { name: 'bio', label: 'Bio', type: 'textarea' },
    { name: 'district_id', label: 'Base district', type: 'select', int: true, optionsFrom: { endpoint: 'districts', ...nameOpt }, half: true },
    { name: 'district_ids', label: 'Assigned districts', type: 'multi', optionsFrom: { endpoint: 'districts', label: (d) => d.name_en } },
    { name: 'category_ids', label: 'Assigned categories', type: 'multi', optionsFrom: { endpoint: 'categories', label: (d) => d.name_en } },
    { name: 'login_email', label: 'Login email', half: true, hint: 'Creates a login for this author (new authors only)', showIf: (w, isNew) => isNew }, { name: 'login_password', label: 'Login password (min 10)', half: true, hint: 'On edit: fill to reset the reporter’s password' },
    { name: 'is_active', label: 'Active', type: 'bool' },
  ],
  beforeSubmit: (p, row) => { const out = { ...p }; if (row) delete out.login_email; return out; },
};
