const { query } = require('../config/database');
async function getOverview(req, res, next) {
  try {
    const { orgId, id: userId, role } = req.user;
    const isAdmin = role === 'admin';
    const tasksRes = isAdmin
      ? await query(
          `SELECT t.id, t.org_id AS "orgId", t.team_id AS "teamId", t.title, t.description,
                  t.assignee_id AS "assigneeId", t.assigned_by_id AS "assignedById",
                  t.priority, t.status, TO_CHAR(t.due_date, 'YYYY-MM-DD') AS "dueDate",
                  t.created_at AS "createdAt", t.updated_at AS "updatedAt",
                  u.name AS "assigneeName", u.avatar_color AS "assigneeAvatarColor",
                  tm.name AS "teamName", tm.color AS "teamColor",
                  (SELECT COUNT(*)::int FROM task_links tl WHERE tl.task_id = t.id) AS "linkCount",
                  (SELECT COUNT(*)::int FROM task_files tf WHERE tf.task_id = t.id) AS "imageCount"
           FROM tasks t
           LEFT JOIN users u ON u.id = t.assignee_id
           LEFT JOIN teams tm ON tm.id = t.team_id
           WHERE t.org_id = $1
           ORDER BY t.created_at DESC`,
          [orgId]
        )
        : await query(
          `SELECT t.id, t.org_id AS "orgId", t.team_id AS "teamId", t.title, t.description,
                  t.assignee_id AS "assigneeId", t.assigned_by_id AS "assignedById",
                  t.priority, t.status, TO_CHAR(t.due_date, 'YYYY-MM-DD') AS "dueDate",
                  t.created_at AS "createdAt", t.updated_at AS "updatedAt",
                  u.name AS "assigneeName", u.avatar_color AS "assigneeAvatarColor",
                  tm.name AS "teamName", tm.color AS "teamColor",
                  (SELECT COUNT(*)::int FROM task_links tl WHERE tl.task_id = t.id) AS "linkCount",
                  (SELECT COUNT(*)::int FROM task_files tf WHERE tf.task_id = t.id) AS "imageCount"
           FROM tasks t
           LEFT JOIN users u ON u.id = t.assignee_id
           LEFT JOIN teams tm ON tm.id = t.team_id
           WHERE t.org_id = $1 AND t.assignee_id = $2
           ORDER BY t.created_at DESC`,
          [orgId, userId]
        );
    const tasks = tasksRes.rows;
    const statusBreakdown = {
      todo: tasks.filter((t) => t.status === 'todo').length,
      in_progress: tasks.filter((t) => t.status === 'in_progress').length,
      in_review: tasks.filter((t) => t.status === 'in_review').length,
      completed: tasks.filter((t) => t.status === 'completed').length,
    };
    const completionRate = tasks.length > 0 ? Math.round((statusBreakdown.completed / tasks.length) * 100) : 0;

    if (!isAdmin) {
      const myTeamsRes = await query(
        `SELECT COUNT(*)::int AS cnt FROM team_members WHERE user_id = $1`,
        [userId]
      );
      const unreadRes = await query(
        `SELECT id, title, message, type, task_id AS "taskId", is_read AS "isRead", created_at AS "createdAt"
         FROM notifications
         WHERE user_id = $1 AND is_read = FALSE
         ORDER BY created_at DESC`,
        [userId]
      );
      return res.json({
        role: 'member',
        kpis: {
          totalTasks: tasks.length,
          todoCount: statusBreakdown.todo,
          activeCount: statusBreakdown.in_progress + statusBreakdown.in_review,
          completedCount: statusBreakdown.completed,
          teamsJoined: myTeamsRes.rows[0].cnt,
          unreadNotifications: unreadRes.rows.length,
        },
        statusBreakdown,
        latestUnreadNotification: unreadRes.rows[0] || null,
        myTasks: tasks,
      });
    }

    const [teamsRes, membersRes, pendingInvitesRes, activityRes] = await Promise.all([
      query(
        `SELECT tm.id, tm.name, tm.color,
                COUNT(t.id) FILTER (WHERE t.status <> 'completed')::int AS open,
                COUNT(t.id) FILTER (WHERE t.status = 'completed')::int AS done
         FROM teams tm
         LEFT JOIN tasks t ON t.team_id = tm.id
         WHERE tm.org_id = $1
         GROUP BY tm.id, tm.name, tm.color, tm.created_at
         ORDER BY tm.created_at DESC`,
        [orgId]
      ),
      query(`SELECT COUNT(*)::int AS cnt FROM users WHERE org_id = $1 AND role = 'member'`, [orgId]),
      query(`SELECT COUNT(*)::int AS cnt FROM invitations WHERE org_id = $1 AND status = 'pending'`, [orgId]),
      query(
        `SELECT id, text, created_at AS "createdAt"
         FROM activity_logs
         WHERE org_id = $1
         ORDER BY created_at DESC
         LIMIT 6`,
        [orgId]
      ),
    ]);

    return res.json({
      role: 'admin',
      kpis: {
        totalTasks: tasks.length,
        inProgressCount: statusBreakdown.in_progress,
        activeTeams: teamsRes.rows.length,
        teamMembers: membersRes.rows[0].cnt,
        pendingInvites: pendingInvitesRes.rows[0].cnt,
        completedCount: statusBreakdown.completed,
        completionRate,
      },
      statusBreakdown,
      teamWorkload: teamsRes.rows,
      recentTasks: tasks.slice(0, 5),
      recentActivity: activityRes.rows,
    });
  } catch (err) {
    return next(err);
  }
}
module.exports = { getOverview };