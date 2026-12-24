const { query } = require('../config/database');
async function listOrgUsers(req, res, next) {
  try {
    const { orgId } = req.user;
    const usersRes = await query(
      `SELECT u.id, u.org_id AS "orgId", u.name, u.email, u.role, u.job_title AS "jobTitle",
              u.avatar_color AS "avatarColor", u.created_at AS "createdAt",
              (SELECT COUNT(*)::int FROM notifications n WHERE n.user_id = u.id AND n.is_read = FALSE) AS "unreadCount",
              (SELECT COUNT(*)::int FROM tasks t WHERE t.assignee_id = u.id) AS "assignedTaskCount"
       FROM users u
       WHERE u.org_id = $1
       ORDER BY (CASE WHEN u.role = 'admin' THEN 0 ELSE 1 END), u.name ASC`,
      [orgId]
    );
    const membershipsRes = await query(
      `SELECT tm.user_id AS "userId", t.id AS "teamId", t.name AS "teamName", t.color AS "teamColor", tm.team_role AS "teamRole"
       FROM team_members tm
       JOIN teams t ON t.id = tm.team_id
       WHERE t.org_id = $1`,
      [orgId]
    );
    const byUser = new Map();
    for (const m of membershipsRes.rows) {
      if (!byUser.has(m.userId)) byUser.set(m.userId, []);
      byUser.get(m.userId).push({
        id: m.teamId,
        name: m.teamName,
        color: m.teamColor,
         teamRole: m.teamRole,
      });
    }
    const users = usersRes.rows.map((u) => ({
      ...u,
      teams: byUser.get(u.id) || [],
    }));
    return res.json({ users });
  } catch (err) {
    return next(err);
  }
}
module.exports = { listOrgUsers };