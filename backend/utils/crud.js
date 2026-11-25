const pool = require('../config/db');
const { ApiError, asyncHandler, paging, pageMeta } = require('./http');
const { uniqueSlug } = require('./slug');
const { audit } = require('../services/audit');

/**
 * Generic admin CRUD for a flat table. Table/column names are hard-coded by the caller (never user input).
 * opts: { table, entity, fields:[cols writable], slugFrom:[fields], orderBy, search:[cols], filters:[cols], beforeSave, afterChange, select }
 */
module.exports = function crud(opts) {
  const { table, entity, fields, slugFrom, orderBy = 'id DESC', search = [], filters = [], select = '*' } = opts;
  const out = {};

  out.list = asyncHandler(async (req, res) => {
    const { page, limit, offset } = paging(req, { defaultLimit: 50, maxLimit: 200 });
    const where = []; const args = [];
    for (const f of filters) if (req.query[f] !== undefined && req.query[f] !== '') { where.push(`\`${f}\` = ?`); args.push(req.query[f]); }
    if (req.query.q && search.length) {
      where.push(`(${search.map((s) => `\`${s}\` LIKE ?`).join(' OR ')})`);
      const l = `%${String(req.query.q).slice(0, 80)}%`; search.forEach(() => args.push(l));
    }
    const w = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const [[{ total }]] = await pool.query(`SELECT COUNT(*) total FROM \`${table}\` ${w}`, args);
    const [rows] = await pool.query(`SELECT ${select} FROM \`${table}\` ${w} ORDER BY ${orderBy} LIMIT ? OFFSET ?`, [...args, limit, offset]);
    res.json({ data: rows, meta: pageMeta(page, limit, total) });
  });

  out.get = asyncHandler(async (req, res) => {
    const [[row]] = await pool.query(`SELECT * FROM \`${table}\` WHERE id = ?`, [req.id]);
    if (!row) throw new ApiError(404, `${entity} not found`);
    res.json({ data: row });
  });

  out.create = asyncHandler(async (req, res) => {
    const data = { ...req.valid };
    if (slugFrom && !data.slug) {
      const src = slugFrom.map((f) => data[f]).find((v) => v && /[a-z0-9]/i.test(v)) || data[slugFrom[0]];
      data.slug = await uniqueSlug(table, src, { fallbackPrefix: entity.toLowerCase().replace(/\s+/g, '-') });
    } else if (data.slug) data.slug = await uniqueSlug(table, data.slug, { fallbackPrefix: entity.toLowerCase() });
    if (opts.beforeSave) await opts.beforeSave(data, req, null);
    if ('created_by' in (opts.extra || {})) data.created_by = req.user.id;
    const cols = Object.keys(data).filter((k) => fields.includes(k) || k === 'slug' || k === 'created_by');
    if (!cols.length) throw new ApiError(400, 'No data');
    const [r] = await pool.query(`INSERT INTO \`${table}\` (${cols.map((c) => `\`${c}\``).join(',')}) VALUES (${cols.map(() => '?').join(',')})`, cols.map((c) => data[c]));
    await audit(req, 'create', entity, r.insertId);
    if (opts.afterChange) await opts.afterChange(req, r.insertId);
    const [[row]] = await pool.query(`SELECT * FROM \`${table}\` WHERE id = ?`, [r.insertId]);
    res.status(201).json({ data: row });
  });

  out.update = asyncHandler(async (req, res) => {
    const [[existing]] = await pool.query(`SELECT * FROM \`${table}\` WHERE id = ?`, [req.id]);
    if (!existing) throw new ApiError(404, `${entity} not found`);
    const data = { ...req.valid };
    if (data.slug && data.slug !== existing.slug) data.slug = await uniqueSlug(table, data.slug, { excludeId: req.id });
    else delete data.slug;
    if (opts.beforeSave) await opts.beforeSave(data, req, existing);
    const cols = Object.keys(data).filter((k) => fields.includes(k) || k === 'slug');
    if (cols.length) await pool.query(`UPDATE \`${table}\` SET ${cols.map((c) => `\`${c}\` = ?`).join(', ')} WHERE id = ?`, [...cols.map((c) => data[c]), req.id]);
    await audit(req, 'update', entity, req.id);
    if (opts.afterChange) await opts.afterChange(req, req.id);
    const [[row]] = await pool.query(`SELECT * FROM \`${table}\` WHERE id = ?`, [req.id]);
    res.json({ data: row });
  });

  out.remove = asyncHandler(async (req, res) => {
    const [r] = await pool.query(`DELETE FROM \`${table}\` WHERE id = ?`, [req.id]);
    if (!r.affectedRows) throw new ApiError(404, `${entity} not found`);
    await audit(req, 'delete', entity, req.id);
    if (opts.afterChange) await opts.afterChange(req, req.id);
    res.json({ ok: true });
  });
  return out;
};
