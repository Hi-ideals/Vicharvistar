const fs = require('fs');
const backup = require('../services/backup');
const { ApiError, asyncHandler } = require('../utils/http');
const { audit } = require('../services/audit');

const wrap = (fn) => asyncHandler(async (req, res) => {
  try { await fn(req, res); } catch (e) {
    if (e.status && !(e instanceof ApiError)) throw new ApiError(e.status, e.message, e.details);
    throw e;
  }
});
const superOnly = (req) => { if (req.user.role !== 'super_admin') throw new ApiError(403, 'Only a Super Admin can do this'); };

exports.overview = wrap(async (_req, res) => {
  const [settings, items] = await Promise.all([backup.getSettings(), backup.listAll()]);
  res.json({
    settings, items, running: backup.isRunning(), last_run: backup.state.lastRun, last_error: backup.state.lastError,
    next_time: backup.nextRun(settings), timezone: backup.TZ, total_size: items.reduce((n, i) => n + i.size, 0),
    storage_path: backup.BACKUP_DIR,
  });
});

exports.saveSettings = wrap(async (req, res) => {
  const s = await backup.saveSettings(req.body || {});
  await audit(req, 'update', 'backup_settings', null, { keys: Object.keys(req.body || {}) });
  res.json({ settings: s });
});

exports.runNow = wrap(async (req, res) => {
  const r = await backup.run('manual', { includeUploads: req.body && req.body.include_uploads === true });
  await audit(req, 'create', 'backup', null, { files: r.files.map((f) => f.name) });
  res.status(201).json({ data: r });
});

exports.download = wrap(async (req, res) => {
  const p = backup.safePath(req.params.kind, req.params.name);
  if (!fs.existsSync(p)) throw new ApiError(404, 'Backup file not found');
  await audit(req, 'download', 'backup', null, { file: req.params.name });
  res.download(p, req.params.name);
});

exports.remove = wrap(async (req, res) => {
  await backup.remove(req.params.kind, req.params.name);
  await audit(req, 'delete', 'backup', null, { file: req.params.name });
  res.json({ ok: true });
});

exports.restore = wrap(async (req, res) => {
  superOnly(req);
  if (!req.params.name.startsWith('db-')) throw new ApiError(400, 'Choose a database backup to restore');
  if ((req.body || {}).confirm !== 'RESTORE') throw new ApiError(422, 'Type RESTORE to confirm', { confirm: 'Type RESTORE to confirm' });
  const r = await backup.restore(req.params.kind, req.params.name);
  // Audit table may itself have been replaced by the restore; best effort.
  await audit(req, 'restore', 'backup', null, { file: req.params.name }).catch(() => {});
  res.json({ ok: true, ...r, message: 'Database restored. You may need to sign in again.' });
});
