require('dotenv').config();

const required = ['DB_HOST', 'DB_USER', 'DB_PASSWORD', 'DB_NAME', 'JWT_SECRET'];
const missing = required.filter((k) => !process.env[k]);
if (missing.length) {
  console.error(`Missing required environment variables: ${missing.join(', ')}`);
  process.exit(1);
}
if (process.env.JWT_SECRET.length < 32) {
  console.error('JWT_SECRET must be at least 32 characters.');
  process.exit(1);
}

const path = require('path');
const num = (v, d) => (v === undefined || v === '' ? d : Number(v));

module.exports = {
  env: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  port: num(process.env.APP_PORT || process.env.PORT, 5000),
  siteUrl: (process.env.SITE_URL || 'http://localhost:5173').replace(/\/$/, ''),
  apiUrl: (process.env.API_URL || 'http://localhost:5000').replace(/\/$/, ''),
  db: {
    host: process.env.DB_HOST,
    port: num(process.env.DB_PORT, 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  },
  jwt: { secret: process.env.JWT_SECRET, expiresIn: process.env.JWT_EXPIRES_IN || '8h' },
  admin: {
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
    name: process.env.ADMIN_NAME || 'Super Admin',
  },
  upload: {
    dir: path.resolve(__dirname, '..', process.env.UPLOAD_DIR || 'uploads'),
    maxImageBytes: num(process.env.MAX_IMAGE_MB, 10) * 1024 * 1024,
    maxVideoBytes: num(process.env.MAX_VIDEO_MB, 200) * 1024 * 1024,
    driver: process.env.STORAGE_DRIVER || 'local',
    cdnBase: (process.env.CDN_BASE_URL || '').replace(/\/$/, ''),
    s3: {
      bucket: process.env.S3_BUCKET,
      region: process.env.S3_REGION,
      accessKey: process.env.S3_ACCESS_KEY,
      secretKey: process.env.S3_SECRET_KEY,
      endpoint: process.env.S3_ENDPOINT,
    },
  },
  rateLimit: {
    windowMs: num(process.env.RATE_LIMIT_WINDOW_MIN, 15) * 60 * 1000,
    max: num(process.env.RATE_LIMIT_MAX, 300),
    loginMax: num(process.env.LOGIN_RATE_LIMIT_MAX, 10),
  },
  autoArchiveDays: num(process.env.AUTO_ARCHIVE_DAYS, 365),
};
