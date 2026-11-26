const fs = require('fs');
const path = require('path');
const multer = require('multer');
const crypto = require('crypto');
const config = require('../config');
const { ApiError } = require('../utils/http');
const { IMAGE_MIMES, VIDEO_MIMES } = require('../services/mediaProcessor');

const tmpDir = path.join(config.upload.dir, '.tmp');
fs.mkdirSync(tmpDir, { recursive: true });

const storage = multer.diskStorage({
  destination: tmpDir,
  filename: (_req, _file, cb) => cb(null, crypto.randomBytes(12).toString('hex')),
});

const upload = multer({
  storage,
  limits: { fileSize: config.upload.maxVideoBytes, files: 20 },
  fileFilter: (_req, file, cb) => {
    if ([...IMAGE_MIMES, ...VIDEO_MIMES].includes(file.mimetype)) return cb(null, true);
    cb(new ApiError(415, `Unsupported file type: ${file.mimetype}. Allowed: JPEG, PNG, WebP, GIF, MP4, WebM, MOV`));
  },
});
module.exports = { upload, tmpDir };
