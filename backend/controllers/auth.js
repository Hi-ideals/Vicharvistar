const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const config = require('../config');
const { ApiError, asyncHandler } = require('../utils/http');
const { audit } = require('../services/audit');

// Constant-time-ish: always run a bcrypt compare so response timing does not reveal valid emails.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 12);

const publicUser = (u, permissions) => ({ id: u.id, name: u.name, email: u.email, role: u.role, role_name: u.role_name, permissions });

exports.login = asyncHandler(async (req, res) => {
  const { email, password } = req.valid;
  const [rows] = await pool.query(
    `SELECT u.*, r.slug AS role, r.name AS role_name FROM users u JOIN roles r ON r.id = u.role_id WHERE u.email = ?`, [email]);
  const u = rows[0];
  const ok = await bcrypt.compare(password, u ? u.password_hash : DUMMY_HASH);
  if (!u || !ok || !u.is_active) {
    await audit({ ip: req.ip, user: null }, 'login_failed', 'user', null, { email });
    throw new ApiError(401, 'Invalid email or password');
  }
  const [perms] = await pool.query('SELECT p.name FROM role_permissions rp JOIN permissions p ON p.id = rp.permission_id WHERE rp.role_id = ?', [u.role_id]);
  const permissions = perms.map((p) => p.name);
  const token = jwt.sign({ sub: u.id, tv: u.token_version, role: u.role }, config.jwt.secret, { algorithm: 'HS256', expiresIn: config.jwt.expiresIn });
  await pool.query('UPDATE users SET last_login_at = UTC_TIMESTAMP() WHERE id = ?', [u.id]);
  req.user = { id: u.id };
  await audit(req, 'login', 'user', u.id);
  res.json({ token, user: publicUser(u, permissions) });
});

// Bumping token_version invalidates every JWT issued earlier for this user.
exports.logout = asyncHandler(async (req, res) => {
  await pool.query('UPDATE users SET token_version = token_version + 1 WHERE id = ?', [req.user.id]);
  await audit(req, 'logout', 'user', req.user.id);
  res.json({ ok: true });
});

exports.me = asyncHandler(async (req, res) => {
  const [[rep]] = await pool.query('SELECT id FROM reporters WHERE user_id = ?', [req.user.id]);
  res.json({ user: { ...publicUser(req.user, req.user.permissions), reporter_id: rep ? rep.id : null } });
});

exports.changePassword = asyncHandler(async (req, res) => {
  const { current_password, new_password } = req.valid;
  const [[u]] = await pool.query('SELECT password_hash FROM users WHERE id = ?', [req.user.id]);
  if (!(await bcrypt.compare(current_password, u.password_hash))) throw new ApiError(401, 'Current password is incorrect');
  if (new_password.length < 10) throw new ApiError(422, 'Validation failed', { new_password: 'At least 10 characters' });
  await pool.query('UPDATE users SET password_hash = ?, token_version = token_version + 1 WHERE id = ?', [await bcrypt.hash(new_password, 12), req.user.id]);
  await audit(req, 'change_password', 'user', req.user.id);
  res.json({ ok: true, message: 'Password changed. Please log in again.' });
});
