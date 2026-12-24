const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const compression = require('compression');
const hpp = require('hpp');
const morgan = require('morgan');
const path = require('path');
const config = require('./config');
const pool = require('./config/db');
const routes = require('./routes');
const { apiLimiter } = require('./middleware/rateLimit');
const { notFound, errorHandler } = require('./middleware/error');
const scheduler = require('./services/scheduler');
const seo = require('./services/seoRender');

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1); // behind Nginx/Apache; needed for correct client IPs in rate limiting

app.use(helmet({
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' }, // YouTube embeds fail with Error 153 when no Referer is sent
  crossOriginResourcePolicy: { policy: 'cross-origin' }, // uploads are embedded by the frontend (maybe on another origin in dev)
  contentSecurityPolicy: {
    useDefaults: true,
    directives: {
      'default-src': ["'self'"],
      'img-src': ["'self'", 'data:', 'blob:', 'https:'],
      'media-src': ["'self'", 'https:', 'blob:'],
      'frame-src': ['https://www.youtube.com', 'https://www.youtube-nocookie.com'],
      'script-src': ["'self'", 'https://www.googletagmanager.com'],
      'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      'font-src': ["'self'", 'data:', 'https://fonts.gstatic.com'],
      'connect-src': ["'self'", 'https://www.google-analytics.com', 'https://*.google-analytics.com'],
      'upgrade-insecure-requests': config.isProd ? [] : null,
    },
  },
}));
const origins = [config.siteUrl, ...(process.env.CORS_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean)];
app.use(cors({ origin: (o, cb) => cb(null, !o || origins.includes(o)), methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'], maxAge: 86400 }));
app.use(compression());
if (!config.isProd) app.use(morgan('dev'));
app.use(express.json({ limit: '2mb' }));
app.use((req, _res, next) => { if (req.body === undefined) req.body = {}; next(); }); // Express 5 leaves body undefined when absent
app.use(hpp());

app.use('/uploads', express.static(config.upload.dir, {
  maxAge: '30d', immutable: true, dotfiles: 'ignore', index: false,
  setHeaders: (res) => { res.setHeader('X-Content-Type-Options', 'nosniff'); },
}));

app.get('/api/v1/health', async (_req, res) => {
  try { await pool.query('SELECT 1'); res.json({ status: 'ok' }); } catch { res.status(503).json({ status: 'db_unavailable' }); }
});
app.use('/api/v1', apiLimiter, routes);

// Feeds & crawler files (also reachable through the reverse proxy at the site root)
app.get('/rss/:lang.xml', routes.feeds.rss);
app.get('/rss.xml', routes.feeds.rss);
app.get('/sitemap.xml', routes.feeds.sitemap);
app.get('/news-sitemap.xml', routes.feeds.newsSitemap);
app.get('/robots.txt', routes.feeds.robots);

app.use('/api', notFound);

// Production: serve the built SPA with server-rendered head tags for SEO
// Blog links moved from /kn/news/<slug> to /kn/blog/<slug>: send old links (and Google) to the new address
app.get(/^\/(kn|en)\/news\/([^/]+)\/?$/, (req, res) => res.redirect(301, `/${req.params[0]}/blog/${req.params[1]}`));

if (seo.hasBuild()) {
  app.use(express.static(seo.distDir, { index: false, maxAge: '7d', setHeaders: (res, p) => { if (p.endsWith('.html')) res.setHeader('Cache-Control', 'no-cache'); } }));
  app.get('/{*splat}', async (req, res, next) => {
    try {
      const out = await seo.render(req);
      let html = seo.template().replace('<!--SEO_HEAD-->', out.head).replace('<!--SEO_BODY-->', out.body || '');
      // Use the favicon uploaded in Website settings (falls back to the bundled /favicon.svg)
      const fav = (await require('./services/settings').all()).favicon;
      if (fav && /^(https?:\/\/|\/uploads\/)/.test(fav)) {
        const ext = (fav.split('?')[0].split('.').pop() || '').toLowerCase();
        const type = { png: 'image/png', webp: 'image/webp', ico: 'image/x-icon', svg: 'image/svg+xml', jpg: 'image/jpeg', jpeg: 'image/jpeg' }[ext];
        const href = String(fav).replace(/"/g, '&quot;');
        html = html.replace(/<link rel="icon"[^>]*>/, `<link rel="icon" href="${href}"${type ? ` type="${type}"` : ''} />`);
      }
      res.status(out.status).type('html').send(html);
    } catch (e) { next(e); }
  });
}
app.use(notFound);
app.use(errorHandler);

if (require.main === module) {
  pool.query('SELECT 1').then(() => {
    scheduler.start();
    app.listen(config.port, () => console.log(`API listening on :${config.port} (${config.env})`));
  }).catch((e) => { console.error('Cannot connect to MySQL:', e.message); process.exit(1); });
}
module.exports = app;
