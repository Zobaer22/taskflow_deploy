const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { query } = require('../config/database');
async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
    if (!token) {
      return res.status(401).json({ message: 'Authentication required. Please log in.' });
    }
    let payload;
    try {
      payload = jwt.verify(token, env.jwtSecret);
    } catch {
      return res.status(401).json({ message: 'Invalid or expired session. Please log in again.' });
    }
    const userRes = await query(
      `SELECT u.id, u.org_id AS "orgId", u.name, u.email, u.role, u.job_title AS "jobTitle",
              u.avatar_color AS "avatarColor", u.created_at AS "createdAt",
              o.name AS "orgName"
       FROM users u
       JOIN organizations o ON o.id = u.org_id
       WHERE u.id = $1`,
      [payload.id]
    );

    if (userRes.rows.length === 0) {
      return res.status(401).json({ message: 'User account no longer exists.' });
    }
    req.user = userRes.rows[0];
    return next();
  } catch (err) {
    return next(err);
  }
}
function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: 'Authentication required.' });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ message: 'Access denied. Admin privileges required.' });
    }
    return next();
  };
}
const requireAdmin = requireRole('admin');
module.exports = { authenticate, requireRole, requireAdmin };