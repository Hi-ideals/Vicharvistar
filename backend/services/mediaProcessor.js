const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawn } = require('child_process');
const sharp = require('sharp');
const config = require('../config');
const storage = require('./storage');

const IMAGE_MIMES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const VIDEO_MIMES = ['video/mp4', 'video/webm', 'video/quicktime'];

// Magic-byte sniffing so a renamed file cannot slip through on its extension/mimetype alone.
function sniff(buf) {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image';
  if (buf.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image';
  if (buf.slice(0, 3).toString() === 'GIF') return 'image';
  if (buf.slice(0, 4).toString() === 'RIFF' && buf.slice(8, 12).toString() === 'WEBP') return 'image';
  if (buf.slice(4, 8).toString() === 'ftyp') return 'video';
  if (buf.slice(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]))) return 'video';
  return null;
}

const datePrefix = () => { const d = new Date(); return `${d.getUTCFullYear()}/${String(d.getUTCMonth() + 1).padStart(2, '0')}`; };
const rand = () => crypto.randomBytes(8).toString('hex');

async function processImage(buffer, { maxWidth = 1920 } = {}) {
  const base = sharp(buffer, { animated: true, failOn: 'error' }).rotate();
  const main = await base.clone().resize({ width: maxWidth, withoutEnlargement: true }).webp({ quality: 80 }).toBuffer({ resolveWithObject: true });
  const thumb = await sharp(buffer, { animated: false }).rotate().resize({ width: 480, withoutEnlargement: true }).webp({ quality: 72 }).toBuffer();
  return { main, thumb };
}

async function saveImage(buffer, originalName) {
  const { main, thumb } = await processImage(buffer);
  const name = `${rand()}`;
  const dir = datePrefix();
  const url = await storage.save(`${dir}/${name}.webp`, main.data, 'image/webp');
  const thumbUrl = await storage.save(`${dir}/${name}-thumb.webp`, thumb, 'image/webp');
  return { type: 'image', filename: `${name}.webp`, mime: 'image/webp', size: main.data.length, width: main.info.width, height: main.info.height, url, thumbUrl };
}

function ffmpegThumb(videoPath, outPath) {
  return new Promise((resolve) => {
    const p = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-ss', '00:00:01', '-i', videoPath, '-frames:v', '1', '-vf', 'scale=640:-2', outPath], { stdio: 'ignore' });
    p.on('error', () => resolve(false));
    p.on('close', (code) => resolve(code === 0));
  });
}

async function saveVideo(filePath, originalName, mime) {
  const ext = { 'video/mp4': '.mp4', 'video/webm': '.webm', 'video/quicktime': '.mov' }[mime] || '.mp4';
  const name = rand();
  const dir = datePrefix();
  const buf = await fs.promises.readFile(filePath);
  const url = await storage.save(`${dir}/${name}${ext}`, buf, mime);
  let thumbUrl = null; let width = null; let height = null;
  const tmpThumb = `${filePath}.jpg`;
  if (await ffmpegThumb(filePath, tmpThumb)) {
    const t = await fs.promises.readFile(tmpThumb);
    const out = await sharp(t).webp({ quality: 75 }).toBuffer({ resolveWithObject: true });
    thumbUrl = await storage.save(`${dir}/${name}-thumb.webp`, out.data, 'image/webp');
    width = out.info.width; height = out.info.height;
    await fs.promises.unlink(tmpThumb).catch(() => {});
  }
  return { type: 'video', filename: `${name}${ext}`, mime, size: buf.length, width, height, url, thumbUrl };
}

async function readByUrl(url) {
  if (/^https?:\/\//i.test(url)) { const r = await fetch(url); return Buffer.from(await r.arrayBuffer()); }
  return storage.read(url);
}

module.exports = { IMAGE_MIMES, VIDEO_MIMES, sniff, saveImage, saveVideo, readByUrl, processImage };
