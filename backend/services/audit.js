const pool = require('../config/db');

async function audit(req, action, entity, entityId, details) {
  try {
    await pool.query('INSERT INTO audit_logs (user_id, action, entity, entity_id, details, ip) VALUES (?,?,?,?,?,?)', [
      req.user ? req.user.id : null, action, entity, entityId == null ? null : String(entityId),
      details ? JSON.stringify(details).slice(0, 4000) : null, (req.ip || '').slice(0, 64),
    ]);
  } catch (e) { console.error('audit failed:', e.message); }
}
module.exports = { audit };
