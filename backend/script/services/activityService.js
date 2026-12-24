const { query } = require('../config/database');
const { uid } = require('../utils/helpers');
async function logActivity({ orgId, actorId = null, text, client = null }) {
  if (!orgId || !text) return null;
  const runner = client || { query };
  const id = uid('act');
  const res = await runner.query(
    `INSERT INTO activity_logs (id, org_id, actor_id, text)
     VALUES ($1, $2, $3, $4)
     RETURNING id, org_id AS "orgId", actor_id AS "actorId", text, created_at AS "createdAt"`,
    [id, orgId, actorId, text]
  );
  return res.rows[0];
}
module.exports = { logActivity };