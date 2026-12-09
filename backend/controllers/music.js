// Background music: admin uploads one MP3 that the public site plays (see settings bg_music_*).
const crypto = require('crypto');
const fs = require('fs');
const multer = require('multer');
const config = require('../config');
const storage = require('../services/storage');
const settings = require('../services/settings');
const pool = require('../config/db');
const { ApiError, asyncHandler } = require('../utils/http');
const { audit } = require('../services/audit');

const MAX_BYTES = 15 * 1024 * 1024;
const parser = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_BYTES, files: 1 } }).single('file');

// multer errors become clean API errors
exports.parse = (req, res, next) => parser(req, res, (err) => {
  if (!err) return next();
  if (err.code === 'LIMIT_FILE_SIZE') return next(new ApiError(413, `Music file must be under ${MAX_BYTES / 1048576} MB`));
  return next(new ApiError(400, 'Upload failed: ' + err.message));
});

// MP3 = starts with an ID3 tag or an MPEG audio frame sync (0xFFEx). Checks the bytes, not the file name.
const isMp3 = (b) => b.length > 4 && ((b[0] === 0x49 && b[1] === 0x44 && b[2] === 0x33) || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0));

exports.upload = asyncHandler(async (req, res) => {
  if (!req.file) throw new ApiError(400, 'Choose an MP3 file (field name "file")');
  if (!isMp3(req.file.buffer)) throw new ApiError(415, 'Only MP3 audio files are allowed');
  const url = await storage.save(`music/${crypto.randomBytes(8).toString('hex')}.mp3`, req.file.buffer, 'audio/mpeg');
  // remove the previous track so old files do not pile up
  const [[old]] = await pool.query("SELECT setting_value AS v FROM website_settings WHERE setting_key = 'bg_music_url'");
  if (old && old.v && /\/uploads\/music\//.test(old.v) && old.v !== url) await storage.remove(old.v).catch(() => {});
  await pool.query("INSERT INTO website_settings (setting_key, setting_value) VALUES ('bg_music_url', ?) ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)", [url]);
  settings.invalidate();
  await audit(req, 'upload', 'music', null, { name: req.file.originalname });
  res.status(201).json({ data: { url, size: req.file.size } });
});
