const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { query, withTransaction } = require('../config/database');
const { uid, generateInviteToken, isValidEmail, createHttpError } = require('../utils/helpers');
const { pickAvatarColor } = require('../utils/constants');
const { logActivity } = require('../services/activityService');
const { createNotification, notifyOrgAdmins } = require('../services/notificationService');
const { sendInvitationEmail } = require('../services/emailService');
async function listInvitations(req, res, next) {
  try {
    const { orgId } = req.user;
    const result = await query(
      `SELECT i.id, i.token, i.org_id AS "orgId", i.team_id AS "teamId",
              i.email, i.team_role AS "teamRole", i.status, i.created_at AS "createdAt",
              t.name AS "teamName"
       FROM invitations i
       LEFT JOIN teams t ON t.id = i.team_id
       WHERE i.org_id = $1 AND i.status = 'pending'
       ORDER BY i.created_at DESC`,
      [orgId]
    );
    return res.json({ invitations: result.rows });
  } catch (err) {
    return next(err);
  }
}

async function createInvitation(req, res, next) {
  try {
    const { orgId, id: adminId, name: adminName, orgName } = req.user;
    const email = String(req.body.email || '').trim().toLowerCase();
    const teamRole = String(req.body.teamRole || '').trim() || 'Team Member';
    const teamId = req.body.teamId || null;
    if (!isValidEmail(email)) throw createHttpError(400, 'Please enter a valid work email address.');
    const existingUser = await query(
      `SELECT id, name FROM users WHERE LOWER(email) = $1`,
      [email]
    );
    if (existingUser.rows.length > 0) {
      throw createHttpError(
        409,
        `${existingUser.rows[0].name} is already an active account. Switch to "Existing Member" to add them.`
      );
    }
    let teamName = null;
    if (teamId) {
      const teamRes = await query(`SELECT id, name FROM teams WHERE id = $1 AND org_id = $2`, [teamId, orgId]);
      if (teamRes.rows.length === 0) throw createHttpError(404, 'Team not found.');
      teamName = teamRes.rows[0].name;
    }

       const existingPending = await query(
      `SELECT id, token, org_id AS "orgId", team_id AS "teamId", email,
              team_role AS "teamRole", status, created_at AS "createdAt"
       FROM invitations
       WHERE org_id = $1 AND team_id IS NOT DISTINCT FROM $2 AND LOWER(email) = $3 AND status = 'pending'`,
      [orgId, teamId, email]
    );
    if (existingPending.rows.length > 0) {
      const updated = await query(
        `UPDATE invitations SET team_role = $1 WHERE id = $2
         RETURNING id, token, org_id AS "orgId", team_id AS "teamId", email,
                   team_role AS "teamRole", status, created_at AS "createdAt"`,
        [teamRole, existingPending.rows[0].id]
      );
            const inviteUrl = `${env.clientOrigin}/invite/${encodeURIComponent(updated.rows[0].token)}`;

      await sendInvitationEmail(
        email,
        inviteUrl,
        orgName,
        teamName,
        teamRole
      );

      return res.json({ invitation: { ...updated.rows[0], teamName } });
    }
    const invInsert = await query(
      `INSERT INTO invitations (id, token, org_id, team_id, email, team_role, invited_by_id, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'pending')
       RETURNING id, token, org_id AS "orgId", team_id AS "teamId", email,
                 team_role AS "teamRole", status, created_at AS "createdAt"`,
      [uid('inv'), generateInviteToken(orgName, email), orgId, teamId, email, teamRole, adminId]
    );

        await logActivity({
      orgId,
      actorId: adminId,
      text: `${adminName} sent an invite link to ${email}${teamName ? ` for ${teamName}` : ''} (${teamRole})`,
    });

    const inviteUrl = `${env.clientOrigin}/invite/${encodeURIComponent(invInsert.rows[0].token)}`;

    await sendInvitationEmail(
      email,
      inviteUrl,
      orgName,
      teamName,
      teamRole
    );

    return res.status(201).json({ invitation: { ...invInsert.rows[0], teamName } });
  } catch (err) {
    return next(err);
  }
}
async function revokeInvitation(req, res, next) {
  try {
    const { inviteId } = req.params;
    const { orgId, id: adminId, name: adminName } = req.user;
    const existing = await query(
      `SELECT id, email FROM invitations WHERE id = $1 AND org_id = $2`,
      [inviteId, orgId]
    );
    if (existing.rows.length === 0) throw createHttpError(404, 'Invitation not found.');
    await query(`DELETE FROM invitations WHERE id = $1 AND org_id = $2`, [inviteId, orgId]);
    await logActivity({
      orgId,
      actorId: adminId,
      text: `${adminName} revoked the invite link for ${existing.rows[0].email}`,
    });

        return res.json({ message: `Sign-up link for ${existing.rows[0].email} revoked.` });
  } catch (err) {
    return next(err);
  }
}
async function getInvitationByToken(req, res, next) {
  try {
    const { token } = req.params;
    const invRes = await query(
      `SELECT i.id, i.token, i.org_id AS "orgId", i.team_id AS "teamId",
              i.email, i.team_role AS "teamRole", i.status, i.created_at AS "createdAt",
              o.name AS "orgName", t.name AS "teamName"
       FROM invitations i
       JOIN organizations o ON o.id = i.org_id
       LEFT JOIN teams t ON t.id = i.team_id
       WHERE i.token = $1`,
      [token]
    );
    if (invRes.rows.length === 0) {
      return res.status(404).json({ valid: false, status: 'invalid', message: 'This invitation link is invalid or has been revoked.' });
    }

    const inv = invRes.rows[0];
    if (inv.status !== 'pending') {
      return res.status(410).json({
        valid: false,
        status: inv.status,
        message: inv.status === 'accepted'
          ? 'This invitation link has already been used. Please log in with your credentials.'
          : 'This invitation link has been revoked by the organization Admin.',
      });
    }
    return res.json({ valid: true, invitation: inv });
  } catch (err) {
    return next(err);
  }
}
async function acceptInvitation(req, res, next) {
  try {
    const { token } = req.params;
    const name = String(req.body.name || '').trim();
    const password = String(req.body.password || '');
    const confirmPassword = String(req.body.confirmPassword ?? password);
    if (!name) throw createHttpError(400, 'Please enter your full name.');
    if (password.length < 6) throw createHttpError(400, 'Password must be at least 6 characters long.');
    if (password !== confirmPassword) throw createHttpError(400, 'Passwords do not match.');
    const countRes = await query('SELECT COUNT(*)::int AS cnt FROM users');
    const passwordHash = await bcrypt.hash(password, 10);

    const createdUser = await withTransaction(async (client) => {
      const invRes = await client.query(
        `SELECT i.id, i.org_id AS "orgId", i.team_id AS "teamId", i.email,
                i.team_role AS "teamRole", i.status,
                o.name AS "orgName", t.name AS "teamName"
         FROM invitations i
         JOIN organizations o ON o.id = i.org_id
         LEFT JOIN teams t ON t.id = i.team_id
         WHERE i.token = $1
         FOR UPDATE`,
        [token]
      );
      if (invRes.rows.length === 0 || invRes.rows[0].status !== 'pending') {
        throw createHttpError(400, 'This invitation link is no longer active.');
      }
      const inv = invRes.rows[0];
      const existingEmail = await client.query(`SELECT id FROM users WHERE LOWER(email) = $1`, [inv.email.toLowerCase()]);
      if (existingEmail.rows.length > 0) {
        throw createHttpError(409, 'An account with this email already exists. Please log in instead.');
      }

       const userId = uid('usr');
      const avatarColor = pickAvatarColor(countRes.rows[0].cnt);
      const userInsert = await client.query(
        `INSERT INTO users (id, org_id, name, email, password_hash, role, job_title, avatar_color)
         VALUES ($1, $2, $3, $4, $5, 'member', $6, $7)
         RETURNING id, org_id AS "orgId", name, email, role, job_title AS "jobTitle",
                   avatar_color AS "avatarColor", created_at AS "createdAt"`,
        [userId, inv.orgId, name, inv.email.toLowerCase(), passwordHash, inv.teamRole || 'Team Member', avatarColor]
      );
      if (inv.teamId) {
        await client.query(
          `INSERT INTO team_members (id, team_id, user_id, team_role)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT (team_id, user_id) DO NOTHING`,
          [uid('tmm'), inv.teamId, userId, inv.teamRole || 'Team Member']
        );
      }
      await client.query(
        `UPDATE invitations SET status = 'accepted', accepted_at = NOW() WHERE id = $1`,
        [inv.id]
      );

          await logActivity({
        orgId: inv.orgId,
        actorId: userId,
        text: `${name} accepted their invite link and joined${inv.teamName ? ` ${inv.teamName}` : ''} as ${inv.teamRole}`,
        client,
      });
      await notifyOrgAdmins({
        orgId: inv.orgId,
        title: 'New Member Joined',
        message: `${name} (${inv.email}) completed sign-up as ${inv.teamRole}${inv.teamName ? ` in ${inv.teamName}` : ''}.`,
        type: 'team_added',
        client,
      });
      await createNotification({
        userId,
        orgId: inv.orgId,
        title: 'Welcome to TaskFlow!',
        message: `You joined${inv.teamName ? ` ${inv.teamName}` : ''} as ${inv.teamRole}. Tasks assigned to you will appear here.`,
        type: 'team_added',
        client,
      });
      return { ...userInsert.rows[0], orgName: inv.orgName };
    })

    const jwtToken = jwt.sign(
      { id: createdUser.id, orgId: createdUser.orgId, email: createdUser.email, role: createdUser.role },
      env.jwtSecret,
      { expiresIn: env.jwtExpiresIn }
    );
    return res.status(201).json({
      message: 'Account created and joined organization!',
      token: jwtToken,
      user: createdUser,
    });
  } catch (err) {
    return next(err);
  }
}
module.exports = {
  listInvitations,
  createInvitation,
  revokeInvitation,
  getInvitationByToken,
  acceptInvitation,
};