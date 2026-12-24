const { query } = require('../config/database');
const { uid } = require('../utils/helpers');
async function createNotification({ userId, orgId, title, message, type = 'task_assigned', taskId = null, client = null }) {
  if (!userId || !orgId || !title || !message) return null;
  const runner = client || { query };
  const id = uid('ntf');
  const res = await runner.query(
    `INSERT INTO notifications (id, user_id, org_id, title, message, type, task_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING id, user_id AS "userId", org_id AS "orgId", title, message, type, task_id AS "taskId", is_read AS "isRead", created_at AS "createdAt"`,
    [id, userId, orgId, title, message, type, taskId]
  );
  return res.rows[0];
}
async function notifyOrgAdmins({ orgId, title, message, type = 'status_changed', taskId = null, excludeUserId = null, client = null }) {
  const runner = client || { query };
  const adminsRes = await runner.query(
    `SELECT id FROM users WHERE org_id = $1 AND role = 'admin'`,
    [orgId]
  );
  const created = [];
  for (const row of adminsRes.rows) {
    if (excludeUserId && row.id === excludeUserId) continue;
    const n = await createNotification({ userId: row.id, orgId, title, message, type, taskId, client });
    if (n) created.push(n);
  }

  return created;
}
module.exports = { createNotification, notifyOrgAdmins };