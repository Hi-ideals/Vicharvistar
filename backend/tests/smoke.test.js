// End-to-end API smoke test. Requires a running server and a migrated + seeded database.
//   BASE=http://localhost:5000 ADMIN_EMAIL=... ADMIN_PASSWORD=... node tests/smoke.test.js
require('dotenv').config();
const sharp = require('sharp');
const BASE = (process.env.BASE || 'http://localhost:5000') + '/api/v1';
let pass = 0; const failures = [];
const ok = (name, cond, extra) => { if (cond) { pass++; console.log(`  ok   ${name}`); } else { failures.push(name); console.log(`  FAIL ${name}`, extra !== undefined ? JSON.stringify(extra).slice(0, 300) : ''); } };

async function call(method, path, { token, body, form, raw } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  let payload;
  if (form) payload = form; else if (body !== undefined) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
  const r = await fetch(BASE + path, { method, headers, body: payload, redirect: 'manual' });
  if (raw) return r;
  let json = null; try { json = await r.json(); } catch { /* empty */ }
  return { status: r.status, json };
}
const uniq = Date.now().toString(36);

(async () => {
  console.log('Auth');
  let r = await call('POST', '/auth/login', { body: { email: process.env.ADMIN_EMAIL, password: 'wrong-password-123' } });
  ok('wrong password rejected (401)', r.status === 401, r);
  r = await call('POST', '/auth/login', { body: { email: 'not-an-email', password: 'x' } });
  ok('invalid email rejected (422)', r.status === 422, r);
  r = await call('POST', '/auth/login', { body: { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD } });
  ok('admin login', r.status === 200 && r.json.token, r);
  const T = r.json.token;
  r = await call('GET', '/auth/me', { token: T });
  ok('me returns super_admin with permissions', r.json.user.role === 'super_admin' && r.json.user.permissions.length === 9, r.json);
  r = await call('GET', '/admin/dashboard/stats');
  ok('admin route without token is 401', r.status === 401);

  console.log('Taxonomy');
  r = await call('POST', '/admin/categories', { token: T, body: { name_kn: 'ಪರೀಕ್ಷೆ', name_en: `Test Cat ${uniq}`, description_en: '<script>alert(1)</script>Desc' } });
  ok('create category (slug from English name)', r.status === 201 && r.json.data.slug === `test-cat-${uniq}`, r.json);
  ok('category description stripped of HTML', r.json.data.description_en === 'Desc', r.json.data);
  const catId = r.json.data.id;
  r = await call('POST', '/admin/categories', { token: T, body: { name_kn: 'x' } });
  ok('category validation error lists missing field', r.status === 422 && r.json.details.name_en, r.json);
  r = await call('PUT', `/admin/categories/${catId}`, { token: T, body: { parent_id: catId } });
  ok('category cannot be own parent', r.status === 422, r.json);
  r = await call('GET', '/districts');
  ok('30 districts seeded and public', r.json.data.length === 30, r.json.data && r.json.data.length);
  const bidar = r.json.data.find((d) => d.slug === 'bidar');

  console.log('Reporter workflow & RBAC');
  r = await call('POST', '/admin/reporters', { token: T, body: { name_kn: 'ವರದಿಗಾರ', name_en: `Reporter ${uniq}`, district_id: bidar.id, district_ids: [bidar.id], category_ids: [catId], login_email: `rep-${uniq}@example.com`, login_password: 'ReporterPass#123' } });
  ok('create reporter with login', r.status === 201 && r.json.data.user_id, r.json);
  const repId = r.json.data.id;
  r = await call('POST', '/auth/login', { body: { email: `rep-${uniq}@example.com`, password: 'ReporterPass#123' } });
  const RT = r.json.token; ok('reporter login', r.status === 200, r.json);
  r = await call('GET', '/admin/users', { token: RT });
  ok('reporter cannot list users (403)', r.status === 403, r);
  r = await call('PUT', '/admin/settings', { token: RT, body: { site_name_en: 'Hack' } });
  ok('reporter cannot change settings (403)', r.status === 403);
  r = await call('POST', '/admin/categories', { token: RT, body: { name_kn: 'a', name_en: 'b' } });
  ok('reporter cannot create categories (403)', r.status === 403);
  r = await call('POST', '/admin/news', { token: RT, body: { category_id: catId, district_id: bidar.id, reporter_id: repId, status: 'published', is_breaking: true, priority: 50,
    translations: { kn: { title: 'ಬೀದರ್ ಅಭಿವೃದ್ಧಿ ಯೋಜನೆ', content: '<p>ಕನ್ನಡ ವಿಷಯ</p>' } } } });
  ok('reporter publish request becomes pending', r.status === 201 && r.json.data.status === 'pending' && r.json.data.is_breaking === 0 && r.json.data.priority === 0, r.json.data);
  const pendingId = r.json.data.id; const pendingSlug = r.json.data.slug;
  ok('kannada-only title gets safe fallback slug', /^news-/.test(pendingSlug), pendingSlug);
  r = await call('GET', '/news');
  ok('pending news not public', !r.json.data.some((n) => n.id === pendingId));
  r = await call('GET', `/news/${pendingSlug}`);
  ok('pending news detail 404 publicly', r.status === 404);
  r = await call('GET', '/admin/news', { token: RT });
  ok('reporter sees only own news', r.json.data.every((n) => n.created_by === r.json.data[0].created_by) && r.json.data.length >= 1);
  r = await call('PATCH', `/admin/news/${pendingId}/status`, { token: T, body: { status: 'published' } });
  ok('admin approves/publishes pending news', r.status === 200 && r.json.data.status === 'published' && r.json.data.published_at, r.json);
  r = await call('PUT', `/admin/news/${pendingId}`, { token: RT, body: { translations: { kn: { title: 'edit' } } } });
  ok('reporter cannot edit published news (403)', r.status === 403, r.json);

  console.log('News CRUD, sanitization, bilingual');
  const dirty = '<h2>Head</h2><p onclick="x()">Body <script>alert(1)</script><a href="javascript:alert(1)">bad</a></p><iframe src="https://evil.example/x"></iframe><iframe src="https://www.youtube.com/embed/dQw4w9WgXcQ"></iframe><img src="/uploads/a.webp" onerror="x()">';
  r = await call('POST', '/admin/news', { token: T, body: {
    category_id: catId, district_id: bidar.id, reporter_id: repId, status: 'published', is_featured: true, is_trending: true, is_breaking: true, is_editors_pick: true, priority: 10,
    image_caption: 'Caption', image_credit: 'Credit', tags: ['Bidar', 'ಅಭಿವೃದ್ಧಿ'], translations: {
      en: { title: `Bidar Development Project ${uniq}`, subtitle: 'Sub', summary: 'English summary text', content: dirty, meta_title: 'Meta EN' },
      kn: { title: `ಬೀದರ್ ಅಭಿವೃದ್ಧಿ ${uniq}`, summary: 'ಕನ್ನಡ ಸಾರಾಂಶ', content: '<p>ಕನ್ನಡ ವಿಷಯ ಪೂರ್ಣ ಲೇಖನ</p>' } } } });
  ok('create bilingual news', r.status === 201 && r.json.data.slug === `bidar-development-project-${uniq}`, r.json);
  const n = r.json.data; const slug = n.slug;
  const content = n.translations.en.content;
  ok('script tag removed', !/<script/i.test(content));
  ok('inline handler removed', !/onclick|onerror/i.test(content));
  ok('javascript: href removed', !/javascript:/i.test(content));
  ok('foreign iframe removed, YouTube kept', !/evil\.example/.test(content) && /youtube\.com\/embed/.test(content), content);
  ok('Kannada text preserved byte-exact', n.translations.kn.title === `ಬೀದರ್ ಅಭಿವೃದ್ಧಿ ${uniq}` && n.translations.kn.content.includes('ಕನ್ನಡ ವಿಷಯ'));
  ok('tags saved (Kannada + English)', n.tags.length === 2, n.tags);
  r = await call('GET', `/news/${slug}?lang=kn`);
  ok('public detail in Kannada', r.status === 200 && r.json.data.title.startsWith('ಬೀದರ್') && r.json.data.reading_time >= 1, r.json.data && r.json.data.title);
  r = await call('GET', `/news/${slug}?lang=en`);
  ok('public detail in English', r.json.data.title.startsWith('Bidar') && r.json.data.available_langs.length === 2);
  ok('detail has related/prev/next/seo', Array.isArray(r.json.data.related) && 'prev' in r.json.data && r.json.data.seo.meta_title === 'Meta EN', r.json.data.seo);
  r = await call('POST', `/news/${slug}/view`); ok('register view', r.status === 200);
  await call('POST', `/news/${slug}/view`);
  r = await call('GET', `/news/${slug}`);
  ok('views deduplicated per visitor/hour (=1)', r.json.data.views === 1, r.json.data.views);
  r = await call('GET', '/news?lang=en&district=bidar'); ok('filter by district', r.json.data.some((x) => x.slug === slug));
  r = await call('GET', `/news?category=test-cat-${uniq}`); ok('filter by category', r.json.data.length >= 2);
  r = await call('GET', `/news?q=Development+Project+${uniq}&lang=en`); ok('search by headline', r.json.data.length === 1, r.json.meta);
  r = await call('GET', `/news?q=${encodeURIComponent('ಅಭಿವೃದ್ಧಿ ' + uniq)}`); ok('search Kannada headline', r.json.data.length === 1, r.json.meta);
  r = await call('GET', `/news?reporter=${repId}`); ok('filter by reporter', r.json.data.length >= 2);
  r = await call('GET', `/news?filter_lang=1&lang=en`); ok('strict language filter excludes kn-only articles', !r.json.data.some((x) => x.id === pendingId));
  r = await call('GET', `/news?tag=bidar`); ok('filter by tag', r.json.data.some((x) => x.slug === slug));
  r = await call('GET', `/news/suggest?q=Bidar+Dev&lang=en`); ok('AJAX suggestions', r.json.data.length >= 1, r.json);
  r = await call('GET', '/news?limit=1&page=2'); ok('pagination meta', r.json.meta.page === 2 && r.json.meta.limit === 1 && r.json.meta.total >= 2);
  r = await call('GET', '/news/home?lang=en');
  ok('home payload has featured/latest/trending/sections', r.json.featured.length >= 1 && r.json.latest.length >= 1 && r.json.trending.length >= 1 && r.json.sections.some((s) => s.slug === `test-cat-${uniq}`), Object.keys(r.json));
  r = await call('GET', '/news/ticker?lang=en'); ok('ticker auto-includes breaking news', r.json.data.some((x) => x.slug === slug), r.json);
  r = await call('PUT', `/admin/news/${n.id}`, { token: T, body: { translations: { en: { title: `Bidar Development Project ${uniq} (updated)` } }, is_breaking: false } });
  ok('update news', r.status === 200 && r.json.data.translations.en.title.includes('updated') && r.json.data.is_breaking === 0, r.json);
  r = await call('POST', `/admin/news/${n.id}/duplicate`, { token: T });
  ok('duplicate news → draft', r.status === 201 && r.json.data.status === 'draft' && r.json.data.slug.endsWith('-copy'), r.json);
  const dupId = r.json.data.id;
  r = await call('GET', `/admin/news?status=draft&q=${uniq}`, { token: T }); ok('admin list filter status+search', r.json.data.some((x) => x.id === dupId));
  r = await call('PATCH', `/admin/news/${dupId}/status`, { token: T, body: { status: 'scheduled', scheduled_at: new Date(Date.now() - 1000).toISOString() } });
  ok('scheduling in the past rejected', r.status === 422, r.json);
  const future = new Date(Date.now() + 3600e3).toISOString();
  r = await call('PATCH', `/admin/news/${dupId}/status`, { token: T, body: { status: 'scheduled', scheduled_at: future } });
  ok('schedule news in future', r.status === 200 && r.json.data.status === 'scheduled', r.json);
  r = await call('GET', `/news/${r.json.data.slug}`); ok('scheduled news not public yet', r.status === 404);
  r = await call('PATCH', `/admin/news/${dupId}/status`, { token: T, body: { status: 'archived' } }); ok('archive news', r.json.data.status === 'archived');
  r = await call('DELETE', `/admin/news/${dupId}`, { token: T }); ok('delete news', r.status === 200);
  r = await call('POST', '/admin/news', { token: T, body: { status: 'draft' } }); ok('news without title rejected', r.status === 422);
  r = await call('POST', '/admin/news', { token: T, body: { status: 'bogus', translations: { en: { title: 'x' } } } }); ok('invalid status rejected', r.status === 422);

  console.log('Media');
  const png = await sharp({ create: { width: 1200, height: 800, channels: 3, background: { r: 200, g: 30, b: 30 } } }).png().toBuffer();
  let form = new FormData(); form.append('files', new Blob([png], { type: 'image/png' }), 'photo.png'); form.append('alt_text', 'Red');
  r = await call('POST', '/admin/media/upload', { token: T, form });
  const m = r.json.data && r.json.data[0];
  ok('image upload converted to WebP with thumbnail', r.status === 201 && m.mime === 'image/webp' && m.url.endsWith('.webp') && m.thumb_url && m.width === 1200, r.json);
  const img = await fetch(`http://localhost:5000${m.url}`); ok('uploaded file served', img.status === 200 && img.headers.get('content-type') === 'image/webp');
  form = new FormData(); form.append('files', new Blob([Buffer.from('<?php echo 1;')], { type: 'image/png' }), 'evil.png');
  r = await call('POST', '/admin/media/upload', { token: T, form }); ok('fake image (bad magic bytes) rejected', r.status === 400 && r.json.errors.length === 1, r.json);
  form = new FormData(); form.append('files', new Blob(['<svg onload=alert(1)>'], { type: 'image/svg+xml' }), 'x.svg');
  r = await call('POST', '/admin/media/upload', { token: T, form }); ok('SVG upload rejected (415)', r.status === 415, r);
  r = await call('POST', `/admin/media/${m.id}/crop`, { token: T, body: { x: 10, y: 10, width: 300, height: 200 } }); ok('crop creates new image 300x200', r.status === 201 && r.json.data.width === 300 && r.json.data.height === 200, r.json);
  r = await call('POST', `/admin/media/${m.id}/crop`, { token: T, body: { x: 1000, y: 10, width: 500, height: 200 } }); ok('out-of-bounds crop rejected', r.status === 422);
  r = await call('POST', '/admin/media-folders', { token: T, body: { name: `Folder ${uniq}` } }); const folder = r.json.data; ok('create media folder', r.status === 201);
  r = await call('PUT', `/admin/media/${m.id}`, { token: T, body: { alt_text: 'Updated alt', caption: 'Cap', folder_id: folder.id } }); ok('update alt/caption/folder', r.json.data.alt_text === 'Updated alt' && r.json.data.folder_id === folder.id);
  r = await call('GET', `/admin/media?q=Updated&folder_id=${folder.id}`, { token: T }); ok('search media by alt in folder', r.json.data.length === 1);
  r = await call('GET', '/admin/media?type=video', { token: T }); ok('media type filter', r.json.data.every((x) => x.type === 'video'));
  const mp4Path = '/tmp/smoke.mp4';
  require('child_process').execSync(`ffmpeg -y -loglevel error -f lavfi -i color=c=blue:s=320x240:d=2 -pix_fmt yuv420p ${mp4Path}`);
  form = new FormData(); form.append('files', new Blob([require('fs').readFileSync(mp4Path)], { type: 'video/mp4' }), 'clip.mp4');
  r = await call('POST', '/admin/media/upload', { token: T, form }); const vm = r.json.data && r.json.data[0];
  ok('video upload with generated thumbnail', r.status === 201 && vm.type === 'video' && vm.thumb_url, r.json);

  console.log('Galleries & videos');
  r = await call('POST', '/admin/galleries', { token: T, body: { title_kn: 'ಗ್ಯಾಲರಿ', title_en: `Gallery ${uniq}`, event_date: '2026-10-01', is_published: true } }); const gal = r.json.data; ok('create gallery', r.status === 201, r.json);
  r = await call('POST', `/admin/galleries/${gal.id}/images`, { token: T, body: { images: [{ media_id: m.id, caption_en: 'One' }, { image_url: '/uploads/x.webp', caption_kn: 'ಎರಡು' }] } }); ok('add gallery images', r.status === 201 && r.json.data.length === 2, r.json);
  r = await call('GET', `/galleries/${gal.slug}`); ok('public gallery detail with images', r.json.data.images.length === 2 && r.json.data.cover_image);
  r = await call('POST', '/admin/videos', { token: T, body: { title_kn: 'ವಿಡಿಯೋ', title_en: `Video ${uniq}`, source: 'youtube', youtube_id: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', is_featured: true } });
  ok('create YouTube video (id parsed, thumbnail auto)', r.status === 201 && r.json.data.youtube_id === 'dQw4w9WgXcQ' && r.json.data.thumbnail.includes('dQw4w9WgXcQ'), r.json);
  r = await call('POST', '/admin/videos', { token: T, body: { title_kn: 'ವಿಡಿಯೋ2', title_en: `Upload ${uniq}`, source: 'upload', media_id: vm.id } }); ok('create uploaded video from media library', r.status === 201 && r.json.data.video_url === vm.url, r.json);
  r = await call('POST', '/admin/videos', { token: T, body: { title_kn: 'bad', title_en: 'bad', source: 'youtube', youtube_id: 'nope' } }); ok('invalid YouTube id rejected', r.status === 422);
  r = await call('GET', '/videos?featured=1'); ok('public featured videos', r.json.data.length >= 1);

  console.log('Advertisements');
  r = await call('POST', '/admin/advertisements', { token: T, body: { title: `Ad ${uniq}`, position: 'sidebar', desktop_image: m.url, mobile_image: m.thumb_url, link_url: 'https://example.com/promo', is_active: true } });
  ok('create ad', r.status === 201, r.json); const ad = r.json.data;
  r = await call('POST', '/admin/advertisements', { token: T, body: { title: 'bad', position: 'nowhere' } }); ok('invalid ad position rejected', r.status === 422);
  r = await call('POST', '/admin/advertisements', { token: T, body: { title: `Expired ${uniq}`, position: 'sidebar', link_url: 'https://example.com', end_date: '2020-01-01T00:00:00Z' } }); const expired = r.json.data;
  r = await call('GET', '/advertisements?position=sidebar'); ok('public ads respect date window', r.json.data.some((a) => a.id === ad.id) && !r.json.data.some((a) => a.id === expired.id));
  await call('POST', `/advertisements/${ad.id}/impression?device=mobile`);
  r = await call('GET', `/advertisements/${ad.id}/click`, { raw: true }); ok('click tracking redirects to advertiser', r.status === 302 && r.headers.get('location') === 'https://example.com/promo');
  r = await call('GET', '/admin/advertisement-reports', { token: T }); const row = r.json.data.ads.find((a) => a.id === ad.id);
  ok('ad report shows 1 impression, 1 click, 100% CTR', row.impressions === 1 && row.clicks === 1 && row.ctr === 100, row);
  r = await call('POST', '/admin/advertisements', { token: RT, body: { title: 'x', position: 'header' } }); ok('reporter cannot manage ads (403)', r.status === 403);

  console.log('Breaking, navigation, pages, comments, newsletter');
  r = await call('POST', '/admin/breaking-news', { token: T, body: { headline_kn: 'ತುರ್ತು ಸುದ್ದಿ', headline_en: `Manual breaking ${uniq}`, news_id: n.id, is_active: true, sort_order: 1 } }); ok('create breaking headline', r.status === 201, r.json);
  const bn = r.json.data;
  r = await call('GET', '/news/ticker?lang=en'); ok('ticker shows manual headline linked to article', r.json.data.some((x) => x.title === `Manual breaking ${uniq}` && x.slug === slug), r.json);
  await call('PUT', `/admin/breaking-news/${bn.id}`, { token: T, body: { is_active: false } });
  r = await call('GET', '/news/ticker?lang=en'); ok('deactivated headline leaves ticker', !r.json.data.some((x) => x.title === `Manual breaking ${uniq}`));
  r = await call('POST', '/admin/navigation', { token: T, body: { label_kn: 'ಹೊಸ', label_en: 'New Item', link_type: 'category', target_slug: `test-cat-${uniq}`, sort_order: 99 } }); ok('add nav item', r.status === 201);
  r = await call('GET', '/navigation');
  const flat = (a) => a.flatMap((x) => [x, ...(x.children || [])]);
  ok('public nav is nested and includes the new item', flat(r.json.data).some((x) => x.label_en === 'New Item') && r.json.data.some((x) => x.children && x.children.length > 0));
  const grp = r.json.data.find((x) => x.children && x.children.length);
  const newId = r.json.data.find((x) => x.label_en === 'New Item').id;
  let rr = await call('PUT', `/admin/navigation/${newId}`, { token: T, body: { parent_id: grp.id } }); ok('item can be moved under a dropdown group', rr.status === 200 && rr.json.data.parent_id === grp.id);
  rr = await call('GET', '/navigation'); ok('moved item appears as a child', rr.json.data.find((x) => x.id === grp.id).children.some((c) => c.id === newId));
  rr = await call('POST', '/admin/navigation', { token: T, body: { label_kn: 'ಆಳ', label_en: 'Too Deep', link_type: 'custom', parent_id: newId } }); ok('third menu level rejected (422)', rr.status === 422);
  rr = await call('PUT', `/admin/navigation/${grp.id}`, { token: T, body: { parent_id: newId } }); ok('a group cannot become a child (422)', rr.status === 422);
  r = { json: { data: [{ label_en: 'New Item', id: newId }] } };
  await call('DELETE', `/admin/navigation/${r.json.data.find((x) => x.label_en === 'New Item').id}`, { token: T });
  r = await call('POST', '/admin/pages', { token: T, body: { slug: `faq-${uniq}`, translations: { en: { title: 'FAQ', content: '<p>Hi<script>x</script></p>' }, kn: { title: 'ಪ್ರಶ್ನೆಗಳು', content: '<p>ಉತ್ತರ</p>' } } } });
  ok('create page', r.status === 201 && !/script/.test(r.json.data.translations.en.content), r.json);
  r = await call('GET', `/pages/faq-${uniq}?lang=kn`); ok('public page in Kannada', r.json.data.title === 'ಪ್ರಶ್ನೆಗಳು');
  r = await call('GET', '/pages?lang=en'); ok('footer pages list includes seeded + new page', r.json.data.length >= 10 && r.json.data.some((p) => p.slug === `faq-${uniq}`), r.json.data.length);
  r = await call('POST', `/news/${slug}/comments`, { body: { author_name: 'Ravi', body: '<b>Nice</b> story' } }); ok('submit comment (pending)', r.status === 201);
  r = await call('GET', `/news/${slug}/comments`); ok('pending comment hidden', r.json.data.length === 0);
  r = await call('GET', '/admin/comments?status=pending', { token: T }); const cm = r.json.data[0];
  ok('comment HTML stripped', cm.body === 'Nice story', cm.body);
  await call('PATCH', `/admin/comments/${cm.id}`, { token: T, body: { status: 'approved' } });
  r = await call('GET', `/news/${slug}/comments`); ok('approved comment visible', r.json.data.length === 1);
  r = await call('POST', '/newsletter', { body: { email: `sub-${uniq}@example.com`, lang: 'kn' } }); ok('newsletter subscribe', r.status === 201);
  r = await call('POST', '/newsletter', { body: { email: 'bad' } }); ok('newsletter invalid email rejected', r.status === 422);

  console.log('Users, settings, SEO, logs, dashboard');
  r = await call('GET', '/admin/roles', { token: T }); ok('7 roles', r.json.data.length === 7);
  const editorRole = r.json.data.find((x) => x.slug === 'editor'); const saRole = r.json.data.find((x) => x.slug === 'super_admin'); const adminRole = r.json.data.find((x) => x.slug === 'administrator');
  r = await call('POST', '/admin/users', { token: T, body: { name: 'Ed', email: `ed-${uniq}@example.com`, role_id: editorRole.id, password: 'short' } }); ok('weak password rejected', r.status === 422);
  r = await call('POST', '/admin/users', { token: T, body: { name: 'Ed', email: `ed-${uniq}@example.com`, role_id: adminRole.id, password: 'EditorPass#12345' } }); ok('create administrator user', r.status === 201, r.json);
  const adminLogin = await call('POST', '/auth/login', { body: { email: `ed-${uniq}@example.com`, password: 'EditorPass#12345' } });
  r = await call('POST', '/admin/users', { token: adminLogin.json.token, body: { name: 'Evil', email: `evil-${uniq}@example.com`, role_id: saRole.id, password: 'EvilPass#123456' } });
  ok('administrator cannot create Super Admin (403)', r.status === 403, r.json);
  r = await call('POST', '/admin/users', { token: T, body: { name: 'Dup', email: `ed-${uniq}@example.com`, role_id: editorRole.id, password: 'EditorPass#12345' } }); ok('duplicate email → 409', r.status === 409);
  r = await call('GET', '/admin/settings', { token: T }); ok('settings readable', r.json.data.site_name_en);
  r = await call('PUT', '/admin/settings', { token: T, body: { site_name_en: 'Smoke Test News', google_analytics_id: 'G-TEST123', unknown_key: 'ignored' } }); ok('settings update (unknown keys ignored)', r.json.data.site_name_en === 'Smoke Test News' && !('unknown_key' in r.json.data));
  r = await call('GET', '/settings'); ok('public settings reflect change, hide SMTP', r.json.data.site_name_en === 'Smoke Test News' && !('smtp_host' in r.json.data));
  r = await call('PUT', '/admin/settings', { token: T, body: { maintenance_mode: '1' } });
  r = await call('GET', '/news'); ok('maintenance mode → 503 for public content', r.status === 503);
  r = await call('GET', '/settings'); ok('settings still reachable in maintenance', r.status === 200);
  await call('PUT', '/admin/settings', { token: T, body: { maintenance_mode: '0', site_name_en: 'Uttara Suddi' } });
  r = await call('PUT', '/admin/seo/en', { token: T, body: { meta_title: 'Home EN', canonical_url: 'https://example.com', robots_txt: 'User-agent: *\nDisallow: /private' } }); ok('SEO settings update', r.json.data.meta_title === 'Home EN', r.json);
  const robots = await (await fetch('http://localhost:5000/robots.txt')).text(); ok('robots.txt served from SEO settings', robots.includes('Sitemap:'));
  await call('PUT', '/admin/seo/kn', { token: T, body: { robots_txt: 'User-agent: *\nDisallow: /admin\nDisallow: /private' } });
  r = await call('GET', '/admin/audit-logs?entity=news', { token: T }); ok('audit log has news events with user', r.json.data.length >= 3 && r.json.data[0].user_email, r.json.data[0]);
  r = await call('GET', '/admin/dashboard/stats', { token: T });
  ok('dashboard stats', r.json.data.news.published >= 2 && r.json.data.totals.districts === 30 && r.json.data.popular.length >= 1 && Array.isArray(r.json.data.ads), r.json.data.news);

  console.log('Backups');
  const bkBefore = await call('GET', '/admin/backups', { token: T }); ok('backup overview with defaults', bkBefore.status === 200 && bkBefore.json.settings.backup_enabled === '1' && Array.isArray(bkBefore.json.items), bkBefore.json);
  r = await call('PUT', '/admin/backups/settings', { token: T, body: { backup_time: '25:61' } }); ok('bad backup time rejected (422)', r.status === 422);
  r = await call('PUT', '/admin/backups/settings', { token: T, body: { backup_keep_daily: '0' } }); ok('bad retention rejected (422)', r.status === 422);
  r = await call('PUT', '/admin/backups/settings', { token: T, body: { backup_time: '04:15', backup_keep_weekly: '6' } }); ok('backup schedule saved', r.json.settings.backup_time === '04:15' && r.json.settings.backup_keep_weekly === '6');
  await call('PUT', '/admin/backups/settings', { token: T, body: { backup_time: '02:00', backup_keep_weekly: '4' } });
  r = await call('POST', '/admin/backups/run', { token: T, body: {} }); ok('manual backup created', r.status === 201 && r.json.data.files.length >= 1, r.json);
  const bkName = r.json.data.files[0].name;
  r = await call('GET', '/admin/backups', { token: T }); ok('backup appears in list', r.json.items.some((i) => i.name === bkName && i.kind === 'manual' && i.size > 500));
  const dl = await fetch(`http://localhost:5000/api/v1/admin/backups/file/manual/${bkName}`, { headers: { authorization: `Bearer ${T}` } }); const dlBuf = Buffer.from(await dl.arrayBuffer());
  ok('backup downloadable and gzip-compressed', dl.status === 200 && dlBuf[0] === 0x1f && dlBuf[1] === 0x8b);
  r = await call('GET', '/admin/backups/file/manual/..%2F..%2F.env', { token: T }); ok('path traversal blocked', r.status === 400 || r.status === 404);
  r = await call('GET', '/admin/backups'); ok('backups require login', r.status === 401);
  r = await call('POST', `/admin/backups/restore/manual/${bkName}`, { token: T, body: {} }); ok('restore needs typed confirmation (422)', r.status === 422);
  const adm = await call('POST', '/admin/users', { token: T, body: { name: 'Adm', email: `adm-${uniq}@example.com`, role_id: adminRole.id, password: 'AdminPass#12345' } });
  const admLogin = await call('POST', '/auth/login', { body: { email: `adm-${uniq}@example.com`, password: 'AdminPass#12345' } });
  r = await call('POST', `/admin/backups/restore/manual/${bkName}`, { token: admLogin.json.token, body: { confirm: 'RESTORE' } }); ok('restore is Super Admin only (403)', r.status === 403, r.json);
  r = await call('DELETE', `/admin/backups/file/manual/${bkName}`, { token: T }); ok('backup deleted', r.status === 200);

  console.log('Feeds');
  const rss = await (await fetch('http://localhost:5000/rss/en.xml')).text(); ok('RSS valid & contains article', rss.startsWith('<?xml') && rss.includes(slug));
  const sm = await (await fetch('http://localhost:5000/sitemap.xml')).text(); ok('sitemap has language URLs + hreflang', sm.includes(`/kn/news/${slug}`) && sm.includes('hreflang="en"'));
  const nsm = await (await fetch('http://localhost:5000/news-sitemap.xml')).text(); ok('Google News sitemap', nsm.includes('<news:title>'));

  console.log('Scheduler');
  const sched = require('../services/scheduler'); const pool = require('../config/db');
  r = await call('POST', '/admin/news', { token: T, body: { status: 'scheduled', scheduled_at: new Date(Date.now() + 5000).toISOString(), translations: { en: { title: `Sched ${uniq}`, content: '<p>x</p>' } } } });
  const sid = r.json.data.id; const sslug = r.json.data.slug; ok('create scheduled news', r.status === 201 && r.json.data.status === 'scheduled', r.json);
  await pool.query('UPDATE news SET scheduled_at = UTC_TIMESTAMP() - INTERVAL 1 SECOND WHERE id = ?', [sid]);
  await sched.publishScheduled();
  r = await call('GET', `/news/${sslug}`); ok('scheduler publishes due article', r.status === 200);

  console.log('Session security');
  r = await call('POST', '/auth/logout', { token: RT }); ok('logout', r.status === 200);
  r = await call('GET', '/auth/me', { token: RT }); ok('token invalid after logout', r.status === 401);
  r = await call('DELETE', `/admin/categories/${catId}`, { token: T }); ok('cannot delete category in use? (nullifies news) → 200', r.status === 200);
  r = await call('GET', '/nonexistent'); ok('unknown route → 404 JSON', r.status === 404 && r.json.error);

  await pool.end();
  console.log(`\n${pass} passed, ${failures.length} failed`);
  if (failures.length) { console.log('Failed:', failures); process.exit(1); }
})().catch((e) => { console.error('Test crashed:', e); process.exit(2); });
