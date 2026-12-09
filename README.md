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

## 6. Backups (automatic daily / weekly / monthly)
Backups run inside the backend, with nothing extra to install or schedule (no mysqldump or cron needed, so it works on Windows too).
Open **Admin → Backups**:
- Turn automatic backups on/off, choose the time of day (default 02:00, `BACKUP_TZ=Asia/Kolkata`) and how many daily / weekly / monthly copies to keep (older ones are deleted automatically).
- Daily = one per day. Weekly = one every 7 days. Monthly = one per calendar month. If the server was off at the scheduled time, the missed backup runs as soon as it starts again.
- **Back up now**, download, delete, and (Super Admin only) **Restore**. A restore first takes a safety copy of the current data (kept under `pre-restore`) and refuses damaged files.
- Optional: include the uploaded images/videos as a `.zip` (needs `npm install` once so the `archiver` package is present).

Files are stored in `backend/backups/{daily,weekly,monthly,manual,pre-restore}/` (change with `BACKUP_DIR`). **Keep a copy off the server**: download backups regularly or sync that folder to cloud storage.

Command line (same engine):
```bash
cd backend
npm run backup                 # database only -> backups/manual/db-YYYY-MM-DD_HHMM.sql.gz
npm run backup -- --uploads    # also zips uploads/
npm run restore -- backups/daily/db-2026-11-03_0200.sql.gz   # asks you to type RESTORE
```
To restore uploaded files, unzip the `uploads-….zip` into `backend/uploads/`.

## Roles & permissions
Super Admin, Admin, Editor, Sub Editor, Reporter, Ad Manager, Moderator — permissions `create read update delete publish approve manage_ads manage_users manage_settings`. A Reporter's "publish" is turned into *pending*; an approver publishes it.

## Notes / not covered
- S3 storage driver, browser push delivery (needs VAPID keys) were implemented but not tested against live services.
- Newsletter subscribers are collected and exportable; no mail-sending is built in.
- Social feeds sections link out to your pages; no third-party embeds are bundled.
- Keep the development `.env` values out of production; change all default credentials.
