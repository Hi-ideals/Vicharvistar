const fs = require('fs');
const pool = require('../config/db');
const config = require('../config');
const sharp = require('sharp');
const storage = require('../services/storage');
const mp = require('../services/mediaProcessor');
const { ApiError, asyncHandler, paging, pageMeta } = require('../utils/http');
const { plain } = require('../utils/sanitize');
const { audit } = require('../services/audit');

const insert = async (r, { folderId, userId, originalName, alt, caption }) => {
  const [res] = await pool.query(
    `INSERT INTO media (folder_id, uploaded_by, type, filename, original_name, mime, size_bytes, width, height, url, thumb_url, alt_text, caption)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [folderId || null, userId, r.type, r.filename, plain(originalName).slice(0, 250), r.mime, r.size, r.width, r.height, r.url, r.thumbUrl, alt || null, caption || null]);
  const [[row]] = await pool.query('SELECT * FROM media WHERE id = ?', [res.insertId]);
  return row;
};

exports.upload = asyncHandler(async (req, res) => {
  const files = req.files || [];
  if (!files.length) throw new ApiError(400, 'No files uploaded (use multipart field "files")');
  const folderId = req.body.folder_id ? Number(req.body.folder_id) : null;
  const results = []; const errors = [];
  for (const f of files) {
    try {
      const head = Buffer.alloc(16);
      const fd = await fs.promises.open(f.path, 'r');
      await fd.read(head, 0, 16, 0); await fd.close();
      const kind = mp.sniff(head);
      const declared = mp.IMAGE_MIMES.includes(f.mimetype) ? 'image' : 'video';
      if (!kind || kind !== declared) throw new ApiError(415, 'File content does not match its type');
      let r;
      if (kind === 'image') {
        if (f.size > config.upload.maxImageBytes) throw new ApiError(413, `Image exceeds ${config.upload.maxImageBytes / 1048576} MB`);
        r = await mp.saveImage(await fs.promises.readFile(f.path), f.originalname);
      } else r = await mp.saveVideo(f.path, f.originalname, f.mimetype);
      const row = await insert(r, { folderId, userId: req.user.id, originalName: f.originalname, alt: plain(req.body.alt_text || ''), caption: plain(req.body.caption || '') });
      results.push(row);
      await audit(req, 'upload', 'media', row.id, { name: f.originalname });
    } catch (e) {
      errors.push({ file: f.originalname, error: e.message });
    } finally {
      await fs.promises.unlink(f.path).catch(() => {});
    }
  }
  res.status(results.length ? 201 : 400).json({ data: results, errors });
});

exports.list = asyncHandler(async (req, res) => {
  const { page, limit, offset } = paging(req, { defaultLimit: 24 });
  const where = []; const args = [];
  if (req.query.type === 'image' || req.query.type === 'video') { where.push('type = ?'); args.push(req.query.type); }
  if (req.query.folder_id === 'none') where.push('folder_id IS NULL');
  else if (req.query.folder_id) { where.push('folder_id = ?'); args.push(Number(req.query.folder_id)); }
  if (req.query.q) { where.push('(original_name LIKE ? OR alt_text LIKE ? OR caption LIKE ?)'); const l = `%${String(req.query.q).slice(0, 80)}%`; args.push(l, l, l); }
  const w = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const [[{ total }]] = await pool.query(`SELECT COUNT(*) total FROM media ${w}`, args);
  const [rows] = await pool.query(`SELECT * FROM media ${w} ORDER BY id DESC LIMIT ? OFFSET ?`, [...args, limit, offset]);
  res.json({ data: rows, meta: pageMeta(page, limit, total) });
});

exports.update = asyncHandler(async (req, res) => {
  const b = req.valid;
  const sets = []; const args = [];
  for (const k of ['alt_text', 'caption', 'folder_id']) if (k in b) { sets.push(`${k} = ?`); args.push(b[k]); }
  if (!sets.length) throw new ApiError(400, 'Nothing to update');
  const [r] = await pool.query(`UPDATE media SET ${sets.join(', ')} WHERE id = ?`, [...args, req.id]);
  if (!r.affectedRows) throw new ApiError(404, 'Media not found');
  const [[row]] = await pool.query('SELECT * FROM media WHERE id = ?', [req.id]);
  await audit(req, 'update', 'media', req.id);
  res.json({ data: row });
});

exports.remove = asyncHandler(async (req, res) => {
  const [[m]] = await pool.query('SELECT * FROM media WHERE id = ?', [req.id]);
  if (!m) throw new ApiError(404, 'Media not found');
  await pool.query('DELETE FROM media WHERE id = ?', [req.id]);
  await storage.remove(m.url); await storage.remove(m.thumb_url);
  await audit(req, 'delete', 'media', req.id, { url: m.url });
  res.json({ ok: true });
});

// Creates a NEW media item from a cropped region of an existing image (original kept for reuse).
exports.crop = asyncHandler(async (req, res) => {
  const { x, y, width, height } = req.valid;
  const [[m]] = await pool.query("SELECT * FROM media WHERE id = ? AND type = 'image'", [req.id]);
  if (!m) throw new ApiError(404, 'Image not found');
  const buf = await mp.readByUrl(m.url);
  const meta = await sharp(buf).metadata();
  if (x + width > meta.width || y + height > meta.height) throw new ApiError(422, `Crop area exceeds image size (${meta.width}x${meta.height})`);
  const cropped = await sharp(buf).extract({ left: x, top: y, width, height }).toBuffer();
  const r = await mp.saveImage(cropped, m.original_name);
  const row = await insert(r, { folderId: m.folder_id, userId: req.user.id, originalName: `crop-${m.original_name}`, alt: m.alt_text, caption: m.caption });
  await audit(req, 'crop', 'media', row.id, { from: m.id });
  res.status(201).json({ data: row });
});

// Folders
exports.folders = asyncHandler(async (_req, res) => {
  const [rows] = await pool.query('SELECT f.*, (SELECT COUNT(*) FROM media m WHERE m.folder_id = f.id) AS item_count FROM media_folders f ORDER BY f.name');
  res.json({ data: rows });
});
exports.createFolder = asyncHandler(async (req, res) => {
  const [r] = await pool.query('INSERT INTO media_folders (name, parent_id) VALUES (?,?)', [req.valid.name, req.valid.parent_id || null]);
  await audit(req, 'create', 'media_folder', r.insertId);
  res.status(201).json({ data: { id: r.insertId, name: req.valid.name, parent_id: req.valid.parent_id || null } });
});
exports.deleteFolder = asyncHandler(async (req, res) => {
  const [r] = await pool.query('DELETE FROM media_folders WHERE id = ?', [req.id]);
  if (!r.affectedRows) throw new ApiError(404, 'Folder not found');
  await audit(req, 'delete', 'media_folder', req.id);
  res.json({ ok: true });
});
