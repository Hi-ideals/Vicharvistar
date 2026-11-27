const express = require('express');
const { authenticate, requirePerm } = require('../middleware/auth');
const { validate, idParam } = require('../utils/validate');
const { loginLimiter, publicWriteLimiter, trackLimiter } = require('../middleware/rateLimit');
const { upload } = require('../middleware/upload');
const settings = require('../services/settings');
const { ApiError, asyncHandler } = require('../utils/http');
const feeds = require('../services/feeds');

const auth = require('../controllers/auth');
const news = require('../controllers/news');
const pub = require('../controllers/public');
const media = require('../controllers/media');
const music = require('../controllers/music');
const adm = require('../controllers/admin');
const R = require('../controllers/resources');

const router = express.Router();

/* ------------------------------ feeds (root-level, mounted separately in server.js) ------------------------------ */
router.feeds = { rss: feeds.rss, sitemap: feeds.sitemap, newsSitemap: feeds.newsSitemap, robots: feeds.robots };

/* ------------------------------ auth ------------------------------ */
router.post('/auth/login', loginLimiter, validate({ email: { type: 'email', required: true }, password: { type: 'string', raw: true, required: true, max: 200 } }), auth.login);
router.post('/auth/logout', authenticate, auth.logout);
router.get('/auth/me', authenticate, auth.me);
router.post('/auth/change-password', authenticate, validate({ current_password: { type: 'string', raw: true, required: true, max: 200 }, new_password: { type: 'string', raw: true, required: true, max: 200 } }), auth.changePassword);

/* ------------------------------ public ------------------------------ */
const pubRouter = express.Router();
pubRouter.use(asyncHandler(async (req, _res, next) => {
  if (req.path === '/settings' || req.originalUrl.startsWith('/api/v1/admin') || req.originalUrl.startsWith('/api/v1/auth')) return next();
  const s = await settings.all();
  if (s.maintenance_mode === '1') throw new ApiError(503, 'The site is under maintenance. Please check back soon.');
  next();
}));
pubRouter.get('/settings', pub.settings);
pubRouter.get('/popups', pub.popups);
pubRouter.get('/navigation', pub.navigation);
pubRouter.get('/categories', pub.categories);
pubRouter.get('/categories/:slug', pub.category);
pubRouter.get('/districts', pub.districts);
pubRouter.get('/districts/:slug', pub.district);
pubRouter.get('/reporters', pub.reporters);
pubRouter.get('/news', news.publicList);
pubRouter.get('/news/home', news.home);
pubRouter.get('/news/ticker', news.ticker);
pubRouter.get('/news/suggest', news.suggest);
pubRouter.get('/news/:slug', news.publicOne);
pubRouter.post('/news/:slug/view', trackLimiter, news.registerView);
pubRouter.post('/visit', trackLimiter, pub.visit);
pubRouter.get('/news/:slug/comments', pub.comments);
pubRouter.post('/news/:slug/comments', publicWriteLimiter, validate({ author_name: { type: 'string', max: 120, required: true }, author_email: { type: 'email' }, body: { type: 'string', max: 2000, required: true } }), pub.addComment);
pubRouter.get('/advertisements', pub.ads);
pubRouter.post('/advertisements/:id/impression', trackLimiter, pub.adImpression);
pubRouter.get('/advertisements/:id/click', trackLimiter, pub.adClick);
pubRouter.get('/videos', pub.videos);
pubRouter.get('/videos/:slug', pub.video);
pubRouter.get('/galleries', pub.galleries);
pubRouter.get('/galleries/:slug', pub.gallery);
pubRouter.get('/pages', pub.pages);
pubRouter.get('/pages/:slug', pub.page);
pubRouter.post('/newsletter', publicWriteLimiter, validate({ email: { type: 'email', required: true } }), pub.subscribe);
pubRouter.get('/push/public-key', pub.pushKey);
pubRouter.post('/push/subscribe', publicWriteLimiter, pub.pushSubscribe);
router.use('/', pubRouter);

/* ------------------------------ admin ------------------------------ */
const a = express.Router();
a.use(authenticate);

a.get('/dashboard/stats', requirePerm('read'), adm.dashboard);

// news
a.get('/news', requirePerm('read'), news.adminList);
a.post('/news', requirePerm('create'), news.create);
a.get('/news/:id', requirePerm('read'), idParam, news.adminOne);
a.put('/news/:id', requirePerm('update'), idParam, news.update);
a.patch('/news/:id/status', requirePerm('update'), idParam, news.setStatus);
a.post('/news/:id/duplicate', requirePerm('create'), idParam, news.duplicate);
a.delete('/news/:id', requirePerm('delete', 'create'), idParam, news.remove);

// taxonomy & structure (editorial staff)
const structural = requirePerm('publish');
const crudRoutes = (path, handlers, schema, { readPerm = 'read', writePerm = structural, reorderTable } = {}) => {
  a.get(`/${path}`, requirePerm(readPerm), handlers.list);
  a.get(`/${path}/:id`, requirePerm(readPerm), idParam, handlers.get);
  a.post(`/${path}`, writePerm, validate(schema), handlers.create);
  if (reorderTable) a.post(`/${path}/reorder`, writePerm, R.reorder(reorderTable));
  a.put(`/${path}/:id`, writePerm, idParam, validate(schema, { partial: true }), handlers.update);
  a.delete(`/${path}/:id`, writePerm, idParam, handlers.remove);
};
crudRoutes('categories', R.categories, R.schemas.category, { reorderTable: 'categories' });
crudRoutes('districts', R.districts, R.schemas.district, { reorderTable: 'districts' });
crudRoutes('navigation', R.nav, R.schemas.nav, { reorderTable: 'navigation_items' });
crudRoutes('breaking-news', R.breaking, R.schemas.breaking, { reorderTable: 'breaking_news' });
crudRoutes('videos', R.videos, R.schemas.video);
crudRoutes('popups', R.popups, R.schemas.popup, { writePerm: requirePerm('manage_ads') });
crudRoutes('advertisements', R.ads, R.schemas.ad, { writePerm: requirePerm('manage_ads') });

// galleries
a.get('/galleries', requirePerm('read'), R.galleriesBase.list);
a.get('/galleries/:id', requirePerm('read'), idParam, adm.galleryGet);
a.post('/galleries', structural, validate(R.schemas.gallery), R.galleriesBase.create);
a.put('/galleries/:id', structural, idParam, validate(R.schemas.gallery, { partial: true }), R.galleriesBase.update);
a.delete('/galleries/:id', structural, idParam, R.galleriesBase.remove);
a.post('/galleries/:id/images', structural, idParam, adm.galleryAddImages);
a.put('/gallery-images/:id', structural, idParam, adm.galleryUpdateImage);
a.delete('/gallery-images/:id', structural, idParam, adm.galleryDeleteImage);

// ads reports
a.get('/advertisement-reports', requirePerm('manage_ads'), pub.adReport);

// media
a.get('/media', requirePerm('read'), media.list);
a.post('/media/upload', requirePerm('create'), upload.array('files', 20), media.upload);
a.get('/media-folders', requirePerm('read'), media.folders);
a.post('/media-folders', requirePerm('create'), validate({ name: { type: 'string', max: 120, required: true }, parent_id: { type: 'int' } }), media.createFolder);
a.delete('/media-folders/:id', requirePerm('delete'), idParam, media.deleteFolder);
a.put('/media/:id', requirePerm('update'), idParam, validate({ alt_text: { type: 'string', max: 255 }, caption: { type: 'string', max: 500 }, folder_id: { type: 'int' } }, { partial: true }), media.update);
a.post('/media/:id/crop', requirePerm('create'), idParam, validate({ x: { type: 'int', min: 0, required: true }, y: { type: 'int', min: 0, required: true }, width: { type: 'int', min: 1, required: true }, height: { type: 'int', min: 1, required: true } }), media.crop);
a.delete('/media/:id', requirePerm('delete'), idParam, media.remove);

// pages
a.get('/pages', requirePerm('read'), adm.pagesList);
a.get('/pages/:id', requirePerm('read'), idParam, adm.pageGet);
a.post('/pages/reorder', structural, R.reorder('pages'));
a.post('/pages', structural, adm.pageCreate);
a.put('/pages/:id', structural, idParam, adm.pageUpdate);
a.delete('/pages/:id', structural, idParam, adm.pageDelete);

// comments & subscribers
a.get('/comments', requirePerm('approve', 'publish'), adm.commentsList);
a.patch('/comments/:id', requirePerm('approve', 'publish'), idParam, adm.commentModerate);
a.delete('/comments/:id', requirePerm('delete'), idParam, adm.commentDelete);
a.get('/subscribers', requirePerm('manage_settings'), adm.subscribersList);
a.delete('/subscribers/:id', requirePerm('manage_settings'), idParam, adm.subscriberDelete);

// people
const userSchema = { name: { type: 'string', max: 120, required: true }, email: { type: 'email', required: true }, phone: { type: 'string', max: 30 }, role_id: { type: 'int', required: true }, is_active: { type: 'bool' }, password: { type: 'string', raw: true, max: 200 } };
a.get('/roles', requirePerm('manage_users'), adm.rolesList);
a.get('/users', requirePerm('manage_users'), adm.usersList);
a.get('/users/:id', requirePerm('manage_users'), idParam, adm.userGet);
a.post('/users', requirePerm('manage_users'), validate(userSchema), adm.userCreate);
a.put('/users/:id', requirePerm('manage_users'), idParam, validate(userSchema, { partial: true }), adm.userUpdate);
a.delete('/users/:id', requirePerm('manage_users'), idParam, adm.userDelete);
const repSchema = { name_kn: { type: 'string', max: 150, required: true }, name_en: { type: 'string', max: 150, required: true }, bio: { type: 'text', max: 3000 }, photo: { type: 'url', max: 255 }, district_id: { type: 'int' }, is_active: { type: 'bool' } };
a.get('/reporters', requirePerm('read'), adm.reportersList);
a.get('/reporters/:id', requirePerm('read'), idParam, adm.reporterGet);
a.post('/reporters', requirePerm('manage_users'), validate(repSchema), adm.reporterCreate);
a.put('/reporters/:id', requirePerm('manage_users'), idParam, validate(repSchema, { partial: true }), adm.reporterUpdate);
a.delete('/reporters/:id', requirePerm('manage_users'), idParam, adm.reporterDelete);

// settings, seo, logs
// backups (daily / weekly / monthly + on-demand)
const bk = require('../controllers/backups');
a.get('/backups', requirePerm('manage_settings'), bk.overview);
a.put('/backups/settings', requirePerm('manage_settings'), bk.saveSettings);
a.post('/backups/run', requirePerm('manage_settings'), bk.runNow);
a.get('/backups/file/:kind/:name', requirePerm('manage_settings'), bk.download);
a.delete('/backups/file/:kind/:name', requirePerm('manage_settings'), bk.remove);
a.post('/backups/restore/:kind/:name', requirePerm('manage_settings'), bk.restore);

a.post('/music/upload', requirePerm('manage_settings'), music.parse, music.upload);
a.get('/settings', requirePerm('manage_settings'), R.settingsGet);
a.put('/settings', requirePerm('manage_settings'), R.settingsPut);
a.get('/seo', requirePerm('manage_settings'), R.seoGet);
a.put('/seo/:lang', requirePerm('manage_settings'), validate(R.seoSchema, { partial: true }), R.seoPut);
a.get('/audit-logs', requirePerm('manage_settings'), adm.auditLogs);

router.use('/admin', a);
module.exports = router;
