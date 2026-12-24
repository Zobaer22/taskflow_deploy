const { query } = require('../config/database');
const { createHttpError } = require('../utils/helpers');
async function listNotifications(req, res, next) {
  try {
    const { id: userId } = req.user;
    const result = await query(
      `SELECT n.id, n.user_id AS "userId", n.org_id AS "orgId", n.title, n.message,
              n.type, n.task_id AS "taskId", n.is_read AS "isRead", n.created_at AS "createdAt",
              (t.id IS NOT NULL) AS "taskExists"
       FROM notifications n
       LEFT JOIN tasks t ON t.id = n.task_id
       WHERE n.user_id = $1
       ORDER BY n.created_at DESC
       LIMIT 100`,
      [userId]
    );
    const unreadCount = result.rows.filter((n) => !n.isRead).length;
    return res.json({ notifications: result.rows, unreadCount });
  } catch (err) {
    return next(err);
  }
}

async function markRead(req, res, next) {
  try {
    const { notifId } = req.params;
    const { id: userId } = req.user;
    const updated = await query(
      `UPDATE notifications SET is_read = TRUE
       WHERE id = $1 AND user_id = $2
       RETURNING id, is_read AS "isRead"`,
      [notifId, userId]
    );
    if (updated.rows.length === 0) throw createHttpError(404, 'Notification not found.');
    return res.json({ notification: updated.rows[0] });
  } catch (err) {
    return next(err);
  }
}
async function markAllRead(req, res, next) {
  try {
    const { id: userId } = req.user;
    await query(`UPDATE notifications SET is_read = TRUE WHERE user_id = $1 AND is_read = FALSE`, [userId]);
    return res.json({ message: 'All notifications marked as read.' });
  } catch (err) {
    return next(err);
  }
}
module.exports = { listNotifications, markRead, markAllRead };