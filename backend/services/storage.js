// Storage abstraction: local disk (default) or S3-compatible (set STORAGE_DRIVER=s3).
const fs = require('fs');
const path = require('path');
const config = require('../config');

const publicUrl = (key) => {
  if (config.upload.cdnBase) return `${config.upload.cdnBase}/${key}`;
  return `/uploads/${key}`;
};

let s3 = null;
function s3Client() {
  if (s3) return s3;
  const { S3Client } = require('@aws-sdk/client-s3');
  const c = config.upload.s3;
  s3 = new S3Client({ region: c.region || 'auto', endpoint: c.endpoint || undefined, forcePathStyle: !!c.endpoint,
    credentials: { accessKeyId: c.accessKey, secretAccessKey: c.secretKey } });
  return s3;
}

async function save(key, buffer, contentType) {
  if (config.upload.driver === 's3') {
    const { PutObjectCommand } = require('@aws-sdk/client-s3');
    await s3Client().send(new PutObjectCommand({ Bucket: config.upload.s3.bucket, Key: key, Body: buffer, ContentType: contentType, CacheControl: 'public, max-age=31536000' }));
    return publicUrl(key);
  }
  const full = path.join(config.upload.dir, key);
  await fs.promises.mkdir(path.dirname(full), { recursive: true });
  await fs.promises.writeFile(full, buffer);
  return publicUrl(key);
}

async function remove(urlOrKey) {
  if (!urlOrKey) return;
  const key = String(urlOrKey).replace(/^.*\/uploads\//, '').replace(/^\/+/, '');
  if (config.upload.driver === 's3') {
    const { DeleteObjectCommand } = require('@aws-sdk/client-s3');
    await s3Client().send(new DeleteObjectCommand({ Bucket: config.upload.s3.bucket, Key: key })).catch(() => {});
    return;
  }
  const full = path.resolve(config.upload.dir, key);
  if (!full.startsWith(config.upload.dir + path.sep)) return; // path traversal guard
  await fs.promises.unlink(full).catch(() => {});
}

async function read(url) {
  const key = String(url).replace(/^.*\/uploads\//, '');
  const full = path.resolve(config.upload.dir, key);
  if (!full.startsWith(config.upload.dir + path.sep)) throw new Error('Bad path');
  return fs.promises.readFile(full);
}
module.exports = { save, remove, read, publicUrl };
