const { query, withTransaction } = require('../config/database');
const { uid, generateInviteToken, isValidEmail, createHttpError } = require('../utils/helpers');
const { VALID_TEAM_COLORS } = require('../utils/constants');
const { logActivity } = require('../services/activityService');
const { createNotification } = require('../services/notificationService');
async function listTeams(req, res, next) {
  try {
    const { orgId, id: userId, role } = req.user;
    const isAdmin = role === 'admin';
    const teamsRes = isAdmin
      ? await query(
          `SELECT id, org_id AS "orgId", name, description, color, created_at AS "createdAt"
           FROM teams
           WHERE org_id = $1
           ORDER BY created_at DESC`,
          [orgId]
        )
      : await query(
          `SELECT t.id, t.org_id AS "orgId", t.name, t.description, t.color, t.created_at AS "createdAt"
           FROM teams t
           JOIN team_members tm ON tm.team_id = t.id
           WHERE t.org_id = $1 AND tm.user_id = $2
           ORDER BY t.created_at DESC`,
          [orgId, userId]
        );

         const teamIds = teamsRes.rows.map((t) => t.id);
    if (teamIds.length === 0) {
      return res.json({ teams: [] });
    }
    const [membersRes, taskStatsRes, inviteStatsRes] = await Promise.all([
      query(
        `SELECT tm.team_id AS "teamId", tm.user_id AS "userId", tm.team_role AS "teamRole",
                u.name, u.email, u.avatar_color AS "avatarColor", u.job_title AS "jobTitle"
         FROM team_members tm
         JOIN users u ON u.id = tm.user_id
         WHERE tm.team_id = ANY($1::text[])
         ORDER BY tm.joined_at ASC`,
        [teamIds]
      ),
      query(
        `SELECT team_id AS "teamId",
                COUNT(*)::int AS total,
                COUNT(*) FILTER (WHERE status = 'completed')::int AS done
         FROM tasks
         WHERE team_id = ANY($1::text[])
         GROUP BY team_id`,
        [teamIds]
      ),
      isAdmin
        ? query(
            `SELECT team_id AS "teamId", COUNT(*)::int AS cnt
             FROM invitations
             WHERE team_id = ANY($1::text[]) AND status = 'pending'
             GROUP BY team_id`,
            [teamIds]
          )
        : Promise.resolve({ rows: [] }),
    ]);

    const membersMap = new Map();
    for (const m of membersRes.rows) {
      if (!membersMap.has(m.teamId)) membersMap.set(m.teamId, []);
      membersMap.get(m.teamId).push(m);
    }
    const statsMap = new Map(taskStatsRes.rows.map((s) => [s.teamId, s]));
    const inviteMap = new Map(inviteStatsRes.rows.map((i) => [i.teamId, i.cnt]));
    const teams = teamsRes.rows.map((t) => {
      const stats = statsMap.get(t.id) || { total: 0, done: 0 };
      const progress = stats.total > 0 ? Math.round((stats.done / stats.total) * 100) : 0;
      return {
        ...t,
        members: membersMap.get(t.id) || [],
        taskCount: stats.total,
        completedTaskCount: stats.done,
        progress,
        pendingInviteCount: inviteMap.get(t.id) || 0,
      };
    });
    return res.json({ teams });
  } catch (err) {
    return next(err);
  }
}

async function getTeamDetail(req, res, next) {
  try {
    const { teamId } = req.params;
    const { orgId, id: userId, role } = req.user;
    const isAdmin = role === 'admin';
    const teamRes = await query(
      `SELECT id, org_id AS "orgId", name, description, color, created_at AS "createdAt"
       FROM teams
       WHERE id = $1 AND org_id = $2`,
      [teamId, orgId]
    );
    if (teamRes.rows.length === 0) {
      throw createHttpError(404, 'Team not found.');
    }
    const membersRes = await query(
      `SELECT tm.user_id AS "userId", tm.team_role AS "teamRole", tm.joined_at AS "joinedAt",
              u.name, u.email, u.role, u.job_title AS "jobTitle", u.avatar_color AS "avatarColor"
       FROM team_members tm
       JOIN users u ON u.id = tm.user_id
       WHERE tm.team_id = $1
       ORDER BY tm.joined_at ASC`,
      [teamId]
    );
    if (!isAdmin && !membersRes.rows.some((m) => m.userId === userId)) {
      throw createHttpError(403, 'You can only view teams you belong to.');
    }

    const allTasksRes = await query(
      `SELECT t.id, t.org_id AS "orgId", t.team_id AS "teamId", t.title, t.description,
              t.assignee_id AS "assigneeId", t.assigned_by_id AS "assignedById",
              t.priority, t.status, TO_CHAR(t.due_date, 'YYYY-MM-DD') AS "dueDate",
              t.created_at AS "createdAt", t.updated_at AS "updatedAt",
              u.name AS "assigneeName", u.avatar_color AS "assigneeAvatarColor",
              (SELECT COUNT(*)::int FROM task_links tl WHERE tl.task_id = t.id) AS "linkCount",
              (SELECT COUNT(*)::int FROM task_files tf WHERE tf.task_id = t.id) AS "imageCount"
       FROM tasks t
       LEFT JOIN users u ON u.id = t.assignee_id
       WHERE t.org_id = $1 AND t.team_id = $2
       ORDER BY t.created_at DESC`,
      [orgId, teamId]
    );
    const allTasks = allTasksRes.rows;
    const today = new Date().toISOString().split('T')[0];
    const orgStats = {
      total: allTasks.length,
      todo: allTasks.filter((t) => t.status === 'todo').length,
      in_progress: allTasks.filter((t) => t.status === 'in_progress').length,
      in_review: allTasks.filter((t) => t.status === 'in_review').length,
      completed: allTasks.filter((t) => t.status === 'completed').length,
      overdue: allTasks.filter((t) => t.dueDate && t.status !== 'completed' && t.dueDate < today).length,
    };
    orgStats.progress = orgStats.total > 0 ? Math.round((orgStats.completed / orgStats.total) * 100) : 0;

    const visibleTasks = isAdmin ? allTasks : allTasks.filter((t) => t.assigneeId === userId);
    const members = membersRes.rows.map((m) => {
      const mTasks = allTasks.filter((t) => t.assigneeId === m.userId);
      const mDone = mTasks.filter((t) => t.status === 'completed').length;
      const showStats = isAdmin || m.userId === userId;
      return {
        ...m,
        taskCount: showStats ? mTasks.length : null,
        completedTaskCount: showStats ? mDone : null,
        progress: showStats && mTasks.length > 0 ? Math.round((mDone / mTasks.length) * 100) : 0,
      };
    });
    const pendingInvites = isAdmin
      ? (
          await query(
            `SELECT id, token, org_id AS "orgId", team_id AS "teamId", email,
                    team_role AS "teamRole", status, created_at AS "createdAt"
             FROM invitations
             WHERE team_id = $1 AND status = 'pending'
             ORDER BY created_at DESC`,
            [teamId]
          )
        ).rows
      : [];

      return res.json({
      team: {
        ...teamRes.rows[0],
        stats: orgStats,
        members,
        tasks: visibleTasks,
        pendingInvites,
      },
    });
  } catch (err) {
    return next(err);
  }
}
async function createTeam(req, res, next) {
  try {
    const { orgId, id: adminId, name: adminName, orgName } = req.user;
    const name = String(req.body.name || '').trim();
    const description =
      String(req.body.description || '').trim() || 'Collaborates on assigned projects and deliverables.';
    const color = VALID_TEAM_COLORS.includes(req.body.color) ? req.body.color : 'indigo';
    const existingMembers = Array.isArray(req.body.existingMembers) ? req.body.existingMembers : [];
    const invites = Array.isArray(req.body.invites) ? req.body.invites : [];
    if (!name) throw createHttpError(400, 'Please enter a team name.');
    for (const inv of invites) {
      const em = String(inv.email || '').trim().toLowerCase();
      if (em && !isValidEmail(em)) {
        throw createHttpError(400, `Please enter a valid email address: "${em}".`);
      }
    }

    const result = await withTransaction(async (client) => {
      const teamId = uid('tm');
      const teamInsert = await client.query(
        `INSERT INTO teams (id, org_id, name, description, color)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, org_id AS "orgId", name, description, color, created_at AS "createdAt"`,
        [teamId, orgId, name, description, color]
      );
      const team = teamInsert.rows[0];
      for (const assign of existingMembers) {
        if (!assign.userId) continue;
        const userCheck = await client.query(
          `SELECT id FROM users WHERE id = $1 AND org_id = $2`,
          [assign.userId, orgId]
        );
        if (userCheck.rows.length === 0) continue;
        const teamRole = String(assign.teamRole || '').trim() || 'Team Member';
        await client.query(
          `INSERT INTO team_members (id, team_id, user_id, team_role)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT (team_id, user_id) DO UPDATE SET team_role = EXCLUDED.team_role`,
          [uid('tmm'), teamId, assign.userId, teamRole]
        );
        await createNotification({
          userId: assign.userId,
          orgId,
          title: 'Added to New Team',
          message: `${adminName} added you to "${team.name}" as ${teamRole}.`,
          type: 'team_added',
          client,
        });
      }

      const createdInvites = [];
      for (const rawInv of invites) {
        const cleanEmail = String(rawInv.email || '').trim().toLowerCase();
        if (!cleanEmail) continue;
        const cleanRole = String(rawInv.teamRole || '').trim() || 'Team Member';
        const existingUser = await client.query(
          `SELECT id FROM users WHERE LOWER(email) = $1`,
          [cleanEmail]
        );
        if (existingUser.rows.length > 0) continue;
        const invInsert = await client.query(
          `INSERT INTO invitations (id, token, org_id, team_id, email, team_role, invited_by_id, status)
           VALUES ($1, $2, $3, $4, $5, $6, $7, 'pending')
           RETURNING id, token, org_id AS "orgId", team_id AS "teamId", email,
                     team_role AS "teamRole", status, created_at AS "createdAt"`,
          [uid('inv'), generateInviteToken(orgName, cleanEmail), orgId, teamId, cleanEmail, cleanRole, adminId]
        );
        const createdInv = invInsert.rows[0];
        createdInvites.push({ ...createdInv, teamName: team.name });
        await logActivity({
          orgId,
          actorId: adminId,
          text: `${adminName} sent an invite link to ${cleanEmail} for ${team.name} (${cleanRole})`,
          client,
        });
      }

      await logActivity({
        orgId,
        actorId: adminId,
        text: `${adminName} created team ${team.name}${
          createdInvites.length > 0
            ? ` and generated ${createdInvites.length} invite link${createdInvites.length > 1 ? 's' : ''}`
            : ''
        }`,
        client,
      });
      return { team, createdInvites };
    });
    return res.status(201).json(result);
  } catch (err) {
    return next(err);
  }
}
async function deleteTeam(req, res, next) {
  try {
    const { teamId } = req.params;
    const { orgId, id: adminId, name: adminName } = req.user;
    const existing = await query(`SELECT id, name FROM teams WHERE id = $1 AND org_id = $2`, [teamId, orgId]);
    if (existing.rows.length === 0) {
      throw createHttpError(404, 'Team not found.');
    }
    const team = existing.rows[0];

    await withTransaction(async (client) => {
      await client.query(`DELETE FROM teams WHERE id = $1 AND org_id = $2`, [teamId, orgId]);
      await logActivity({
        orgId,
        actorId: adminId,
        text: `${adminName} deleted team "${team.name}"`,
        client,
      });
    });
    return res.json({ message: `Team "${team.name}" deleted.` });
  } catch (err) {
    return next(err);
  }
}
async function addMemberToTeam(req, res, next) {
  try {
    const { teamId } = req.params;
    const { orgId, id: adminId, name: adminName } = req.user;
    const { userId } = req.body;
    const teamRole = String(req.body.teamRole || '').trim();
    if (!userId) throw createHttpError(400, 'Please select a member.');
    if (!teamRole) throw createHttpError(400, 'Please enter a team role.');

    const [teamRes, memberRes] = await Promise.all([
      query(`SELECT id, name FROM teams WHERE id = $1 AND org_id = $2`, [teamId, orgId]),
      query(`SELECT id, name FROM users WHERE id = $1 AND org_id = $2`, [userId, orgId]),
    ]);
    if (teamRes.rows.length === 0) throw createHttpError(404, 'Team not found.');
    if (memberRes.rows.length === 0) throw createHttpError(404, 'Member not found.');
    const team = teamRes.rows[0];
    const member = memberRes.rows[0];
    await withTransaction(async (client) => {
      await client.query(
        `INSERT INTO team_members (id, team_id, user_id, team_role)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (team_id, user_id) DO UPDATE SET team_role = EXCLUDED.team_role`,
        [uid('tmm'), teamId, userId, teamRole]
      );
      await createNotification({
        userId,
        orgId,
        title: 'Added to Team',
        message: `${adminName} added you to "${team.name}" as ${teamRole}.`,
        type: 'team_added',
        client,
      });
      await logActivity({
        orgId,
        actorId: adminId,
        text: `${adminName} added ${member.name} to ${team.name} (${teamRole})`,
        client,
      });
    });
    return res.status(201).json({ message: `${member.name} added to ${team.name}.` });
  } catch (err) {
    return next(err);
  }
}
async function removeMemberFromTeam(req, res, next) {
  try {
    const { teamId, userId } = req.params;
    const { orgId, id: adminId, name: adminName } = req.user;
    const [teamRes, memberRes] = await Promise.all([
      query(`SELECT id, name FROM teams WHERE id = $1 AND org_id = $2`, [teamId, orgId]),
      query(`SELECT id, name FROM users WHERE id = $1 AND org_id = $2`, [userId, orgId]),
    ]);
    if (teamRes.rows.length === 0) throw createHttpError(404, 'Team not found.');
    const team = teamRes.rows[0];
    const memberName = memberRes.rows[0]?.name || 'Member';
    await withTransaction(async (client) => {
      await client.query(`DELETE FROM team_members WHERE team_id = $1 AND user_id = $2`, [teamId, userId]);
      await logActivity({
        orgId,
        actorId: adminId,
        text: `${adminName} removed ${memberName} from ${team.name}`,
        client,
      });
    });

    return res.json({ message: `${memberName} removed from ${team.name}.` });
  } catch (err) {
    return next(err);
  }
}
module.exports = {
  listTeams,
  getTeamDetail,
  createTeam,
  deleteTeam,
  addMemberToTeam,
  removeMemberFromTeam,
};