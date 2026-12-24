const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { query, withTransaction } = require('../config/database');
const { uid, isValidEmail, createHttpError } = require('../utils/helpers');
const { pickAvatarColor } = require('../utils/constants');
const { logActivity } = require('../services/activityService');
const { createNotification } = require('../services/notificationService');
function signToken(user) {
  return jwt.sign(
    { id: user.id, orgId: user.orgId, email: user.email, role: user.role },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}
function sanitizeUser(row) {
  return {
    id: row.id,
    orgId: row.orgId,
    orgName: row.orgName,
    name: row.name,
    email: row.email,
    role: row.role,
    jobTitle: row.jobTitle,
    avatarColor: row.avatarColor,
    createdAt: row.createdAt,
  };
}

async function signupAdmin(req, res, next) {
  try {
    const orgName = String(req.body.orgName || '').trim();
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    const confirmPassword = String(req.body.confirmPassword ?? password);
    if (!orgName) throw createHttpError(400, 'Please enter your organization name.');
    if (!name) throw createHttpError(400, 'Please enter your full name.');
    if (!isValidEmail(email)) throw createHttpError(400, 'Please enter a valid work email address.');
    if (password.length < 6) throw createHttpError(400, 'Password must be at least 6 characters long.');
    if (password !== confirmPassword) throw createHttpError(400, 'Passwords do not match.');
    const existing = await query('SELECT id FROM users WHERE LOWER(email) = $1', [email]);
    if (existing.rows.length > 0) {
      throw createHttpError(409, 'An account with this email already exists. Please log in instead.');
    }
    const countRes = await query('SELECT COUNT(*)::int AS cnt FROM users');
    const passwordHash = await bcrypt.hash(password, 10);
    const created = await withTransaction(async (client) => {
      const orgId = uid('org');
      const userId = uid('usr');
      const avatarColor = pickAvatarColor(countRes.rows[0].cnt);
      await client.query(
        `INSERT INTO organizations (id, name) VALUES ($1, $2)`,
        [orgId, orgName]
      );
      const userInsert = await client.query(
        `INSERT INTO users (id, org_id, name, email, password_hash, role, job_title, avatar_color)
         VALUES ($1, $2, $3, $4, $5, 'admin', 'Organization Admin', $6)
         RETURNING id, org_id AS "orgId", name, email, role, job_title AS "jobTitle",
                   avatar_color AS "avatarColor", created_at AS "createdAt"`,
        [userId, orgId, name, email, passwordHash, avatarColor]
      );
      await logActivity({
        orgId,
        actorId: userId,
        text: `${name} created organization "${orgName}"`,
        client,
      });
      await createNotification({
        userId,
        orgId,
        title: 'Workspace Ready',
        message: `Welcome to ${orgName}! Create your first team and invite members via email link.`,
        type: 'team_added',
        client,
      });
      return { ...userInsert.rows[0], orgName };
    });
    const token = signToken(created);
    return res.status(201).json({
      message: 'Organization created successfully',
      token,
      user: sanitizeUser(created),
    });
  } catch (err) {
    return next(err);
  }
}
async function login(req, res, next) {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    if (!email || !password) {
      throw createHttpError(400, 'Please enter both your email and password.');
    }
    const userRes = await query(
      `SELECT u.id, u.org_id AS "orgId", u.name, u.email, u.password_hash AS "passwordHash",
              u.role, u.job_title AS "jobTitle", u.avatar_color AS "avatarColor",
              u.created_at AS "createdAt", o.name AS "orgName"
       FROM users u
       JOIN organizations o ON o.id = u.org_id
       WHERE LOWER(u.email) = $1`,
      [email]
    );
    if (userRes.rows.length === 0) {
      throw createHttpError(401, 'Invalid email or password.');
    }
    const user = userRes.rows[0];
    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      throw createHttpError(401, 'Invalid email or password.');
    }
    const token = signToken(user);
    return res.json({
      message: 'Login successful',
      token,
      user: sanitizeUser(user),
    });
  } catch (err) {
    return next(err);
  }
}
async function getMe(req, res) {
  return res.json({ user: sanitizeUser(req.user) });
}
async function getDemoUsers(_req, res, next) {
  try {
    if (env.nodeEnv === 'production') {
      return res.json({ users: [], pendingInvite: null });
    }

    const usersRes = await query(
      `SELECT u.id, u.name, u.email, u.role, u.job_title AS "jobTitle", u.avatar_color AS "avatarColor"
       FROM users u
       WHERE u.org_id = 'org_acme'
       ORDER BY (CASE WHEN u.role = 'admin' THEN 0 ELSE 1 END), u.created_at ASC
       LIMIT 3`
    );
    const inviteRes = await query(
      `SELECT token, email, team_role AS "teamRole"
       FROM invitations
       WHERE org_id = 'org_acme' AND status = 'pending'
       ORDER BY created_at DESC
       LIMIT 1`
    );
    return res.json({
      users: usersRes.rows,
      pendingInvite: inviteRes.rows[0] || null,
    });
  } catch (err) {
    return next(err);
  }
}

async function demoSwitchUser(req, res, next) {
  try {
    if (env.nodeEnv === 'production') {
      throw createHttpError(403, 'Demo account switching is disabled in production.');
    }
    const { userId } = req.body;
    if (!userId) throw createHttpError(400, 'userId is required.');
    const userRes = await query(
      `SELECT u.id, u.org_id AS "orgId", u.name, u.email, u.role, u.job_title AS "jobTitle",
              u.avatar_color AS "avatarColor", u.created_at AS "createdAt", o.name AS "orgName"
       FROM users u
       JOIN organizations o ON o.id = u.org_id
       WHERE u.id = $1 AND u.org_id = $2`,
      [userId, req.user.orgId]
    );
    if (userRes.rows.length === 0) {
      throw createHttpError(404, 'User not found in your organization.');
    }
    const user = userRes.rows[0];
    const token = signToken(user);
    return res.json({
      message: `Switched to ${user.name}`,
      token,
      user: sanitizeUser(user),
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = { signupAdmin, login, getMe, getDemoUsers, demoSwitchUser };