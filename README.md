# Regional News Portal (Kannada / English)

React (Vite) + Express + MySQL. Public site, admin dashboard, RBAC (7 roles), media library, ads, SEO (sitemap, RSS, JSON-LD, server-rendered head), scheduled publishing.

```
backend/   Express API (/api/v1), migrations, seeders, tests
frontend/  React app (public site + lazy-loaded /admin)
```

## Requirements
Node 20+ (tested on 22), MySQL 8 (or MariaDB 10.6+), optional `ffmpeg` (video thumbnails).

## 1. Database
```sql
CREATE DATABASE news_portal CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'news'@'localhost' IDENTIFIED BY 'a-strong-password';
GRANT ALL ON news_portal.* TO 'news'@'localhost';
```

## 2. Backend
```bash
cd backend
cp .env.example .env      # set DB_*, JWT_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD, SITE_URL
npm install
npm run migrate           # creates all tables (tracked in schema_migrations)
npm run seed              # roles, permissions, districts, categories, nav, pages, settings, super admin
npm run seed:demo         # OPTIONAL: fictional sample articles/ads for evaluation. Skip in production.
npm run dev               # http://localhost:5000
npm test                  # API smoke tests (needs a running DB; uses the configured database)
```
Generate a secret: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`.
Log in at `/admin` with `ADMIN_EMAIL` / `ADMIN_PASSWORD`, then change the password under Profile.

## 3. Frontend (development)
```bash
cd frontend
cp .env.example .env
npm install
npm run dev               # http://localhost:5173 (proxies /api, /uploads, /rss, /sitemap to :5000)
```

## 4. Production build
```bash
cd frontend && npm run build        # outputs frontend/dist
cd ../backend && NODE_ENV=production npm start
```
When `frontend/dist` exists, Express serves it, injects per-page SEO tags + NewsArticle/BreadcrumbList JSON-LD into the HTML, and serves `/sitemap.xml`, `/news-sitemap.xml`, `/rss.xml`, `/robots.txt`. Set `SITE_URL` to the public https URL.

## 5. Deploying (Hostinger VPS / any Ubuntu server)
```bash
sudo apt install -y nginx mysql-server ffmpeg certbot python3-certbot-nginx
# install Node 22 (nodesource or nvm), then clone project to /var/www/news-portal
# follow steps 1, 2, 4 above, then run with PM2:
sudo npm i -g pm2
cd /var/www/news-portal/backend && pm2 start server.js --name news-portal && pm2 save && pm2 startup
```
Nginx (`/etc/nginx/sites-available/news-portal`):
```nginx
server {
  server_name example.com www.example.com;
  client_max_body_size 210m;            # >= MAX_VIDEO_MB
  location / {
    proxy_pass http://127.0.0.1:5000;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
  }
}
```
```bash
sudo ln -s /etc/nginx/sites-available/news-portal /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d example.com -d www.example.com     # free SSL, auto-renews
```
Apache equivalent: enable `proxy`, `proxy_http`, `headers` and add `ProxyPass / http://127.0.0.1:5000/` + `ProxyPassReverse`, `ProxyPreserveHost On`.
On shared Hostinger plans, use the Node.js app feature: startup file `backend/server.js`, add the env vars in the panel.
Set `NODE_ENV=production` and `SITE_URL=https://example.com` so CORS, sitemap and share links are correct.

## 6. Backup & restore
```bash
cd backend
npm run backup                       # -> backups/db_<ts>.sql.gz + uploads_<ts>.tar.gz
npm run restore -- backups/db_X.sql.gz backups/uploads_X.tar.gz
```
Cron example (daily 02:30): `30 2 * * * cd /var/www/news-portal/backend && npm run backup >/dev/null 2>&1`

## Roles & permissions
Super Admin, Admin, Editor, Sub Editor, Reporter, Ad Manager, Moderator — permissions `create read update delete publish approve manage_ads manage_users manage_settings`. A Reporter's "publish" is turned into *pending*; an approver publishes it.

## Notes / not covered
- S3 storage driver, browser push delivery (needs VAPID keys) were implemented but not tested against live services.
- Newsletter subscribers are collected and exportable; no mail-sending is built in.
- Social feeds sections link out to your pages; no third-party embeds are bundled.
- Keep the development `.env` values out of production; change all default credentials.
