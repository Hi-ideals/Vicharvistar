const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const config = require('../config');
const { ApiError, asyncHandler } = require('../utils/http');

async function loadUser(id, tokenVersion) {
  const [rows] = await pool.query(
    `SELECT u.id, u.name, u.email, u.is_active, u.token_version, r.slug AS role, r.name AS role_name
       FROM users u JOIN roles r ON r.id = u.role_id WHERE u.id = ?`, [id]);
  const u = rows[0];
  if (!u || !u.is_active || u.token_version !== tokenVersion) return null;
  const [perms] = await pool.query(
    `SELECT p.name FROM role_permissions rp JOIN permissions p ON p.id = rp.permission_id
       JOIN users u ON u.role_id = rp.role_id WHERE u.id = ?`, [id]);
  u.permissions = perms.map((p) => p.name);
  delete u.token_version;
  return u;
}

const authenticate = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) throw new ApiError(401, 'Authentication required');
  let payload;
  try { payload = jwt.verify(token, config.jwt.secret, { algorithms: ['HS256'] }); }
  catch { throw new ApiError(401, 'Invalid or expired token'); }
  const user = await loadUser(payload.sub, payload.tv);
  if (!user) throw new ApiError(401, 'Session is no longer valid');
  req.user = user;
  next();
});

// Any of the listed permissions grants access. Super Admin always passes.
const requirePerm = (...perms) => (req, _res, next) => {
  const u = req.user;
  if (!u) return next(new ApiError(401, 'Authentication required'));
  if (u.role === 'super_admin' || perms.some((p) => u.permissions.includes(p))) return next();
  next(new ApiError(403, 'You do not have permission to perform this action'));
};

const requireRole = (...roles) => (req, _res, next) =>
  roles.includes(req.user.role) ? next() : next(new ApiError(403, 'Insufficient role'));

const can = (user, perm) => user.role === 'super_admin' || user.permissions.includes(perm);

module.exports = { authenticate, requirePerm, requireRole, can };
