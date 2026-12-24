const { query, withTransaction } = require('../config/database');
const { uid, normalizeSafeUrl, getHostnameLabel, createHttpError } = require('../utils/helpers');
const { VALID_STATUSES, VALID_PRIORITIES, STATUS_LABELS, PRIORITY_LABELS } = require('../utils/constants');
const { logActivity } = require('../services/activityService');
const { createNotification, notifyOrgAdmins } = require('../services/notificationService');
const { deleteStoredFile } = require('../services/storageService');
async function hydrateTasks(rows) {
  if (rows.length === 0) return [];
  const taskIds = rows.map((r) => r.id);
  const [linksRes, filesRes] = await Promise.all([
    query(
      `SELECT id, task_id AS "taskId", label, url, created_at AS "createdAt"
       FROM task_links WHERE task_id = ANY($1::text[]) ORDER BY created_at ASC`,
      [taskIds]
    ),
    query(
      `SELECT id, task_id AS "taskId", original_name AS "originalName", stored_name AS "storedName",
              mime_type AS "mimeType", size_bytes::bigint AS "sizeBytes", url, caption,
              source_type AS "sourceType", created_at AS "createdAt"
       FROM task_files WHERE task_id = ANY($1::text[]) ORDER BY created_at ASC`,
      [taskIds]
    ),
  ]);

  const linksByTask = new Map();
  for (const l of linksRes.rows) {
    if (!linksByTask.has(l.taskId)) linksByTask.set(l.taskId, []);
    linksByTask.get(l.taskId).push(l);
  }
  const filesByTask = new Map();
  for (const f of filesRes.rows) {
    if (!filesByTask.has(f.taskId)) filesByTask.set(f.taskId, []);
    filesByTask.get(f.taskId).push({ ...f, sizeBytes: Number(f.sizeBytes || 0) });
  }
  return rows.map((r) => ({
    ...r,
    referenceLinks: linksByTask.get(r.id) || [],
    images: filesByTask.get(r.id) || [],
    linkCount: (linksByTask.get(r.id) || []).length,
    imageCount: (filesByTask.get(r.id) || []).length,
  }));
}
async function listTasks(req, res, next) {
  try {
    const { orgId, id: userId, role } = req.user;
    const isAdmin = role === 'admin';
    const { search = '', status = 'all', priority = 'all', teamId = 'all' } = req.query;
    const conditions = ['t.org_id = $1'];
    const params = [orgId];

    if (!isAdmin) {
      params.push(userId);
      conditions.push(`t.assignee_id = $${params.length}`);
    }
    if (status === 'active') {
      conditions.push(`t.status IN ('in_progress', 'in_review')`);
    } else if (status && status !== 'all' && VALID_STATUSES.includes(status)) {
      params.push(status);
      conditions.push(`t.status = $${params.length}`);
    }
    if (priority && priority !== 'all' && VALID_PRIORITIES.includes(priority)) {
      params.push(priority);
      conditions.push(`t.priority = $${params.length}`);
    }
    if (teamId && teamId !== 'all') {
      params.push(teamId);
      conditions.push(`t.team_id = $${params.length}`);
    }
    const q = String(search || '').trim();
    if (q) {
      params.push(`%${q}%`);
      conditions.push(`(t.title ILIKE $${params.length} OR t.description ILIKE $${params.length} OR COALESCE(u.name, '') ILIKE $${params.length})`);
    }

    const result = await query(
      `SELECT t.id, t.org_id AS "orgId", t.team_id AS "teamId", t.title, t.description,
              t.assignee_id AS "assigneeId", t.assigned_by_id AS "assignedById",
              t.priority, t.status, TO_CHAR(t.due_date, 'YYYY-MM-DD') AS "dueDate",
              t.created_at AS "createdAt", t.updated_at AS "updatedAt",
              u.name AS "assigneeName", u.avatar_color AS "assigneeAvatarColor",
              ab.name AS "assignedByName",
              tm.name AS "teamName", tm.color AS "teamColor"
       FROM tasks t
       LEFT JOIN users u ON u.id = t.assignee_id
       LEFT JOIN users ab ON ab.id = t.assigned_by_id
       LEFT JOIN teams tm ON tm.id = t.team_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY t.created_at DESC`,
      params
    );
    const tasks = await hydrateTasks(result.rows);
    return res.json({ tasks });
  } catch (err) {
    return next(err);
  }
}
async function getTaskById(req, res, next) {
  try {
    const { taskId } = req.params;
    const { orgId, id: userId, role } = req.user;

    const result = await query(
      `SELECT t.id, t.org_id AS "orgId", t.team_id AS "teamId", t.title, t.description,
              t.assignee_id AS "assigneeId", t.assigned_by_id AS "assignedById",
              t.priority, t.status, TO_CHAR(t.due_date, 'YYYY-MM-DD') AS "dueDate",
              t.created_at AS "createdAt", t.updated_at AS "updatedAt",
              u.name AS "assigneeName", u.avatar_color AS "assigneeAvatarColor",
              ab.name AS "assignedByName",
              tm.name AS "teamName", tm.color AS "teamColor"
       FROM tasks t
       LEFT JOIN users u ON u.id = t.assignee_id
       LEFT JOIN users ab ON ab.id = t.assigned_by_id
       LEFT JOIN teams tm ON tm.id = t.team_id
       WHERE t.id = $1 AND t.org_id = $2`,
      [taskId, orgId]
    );
    if (result.rows.length === 0) throw createHttpError(404, 'Task not found.');
    const row = result.rows[0];
    if (role !== 'admin' && row.assigneeId !== userId) {
      throw createHttpError(403, 'You can only inspect tasks assigned to you.');
    }
    const [task] = await hydrateTasks([row]);
    return res.json({ task });
  } catch (err) {
    return next(err);
  }
}

async function syncTaskLinksAndImages({ client, taskId, orgId, userId, referenceLinks, images }) {
  if (Array.isArray(referenceLinks)) {
    await client.query(`DELETE FROM task_links WHERE task_id = $1`, [taskId]);
    for (const lnk of referenceLinks) {
      const safeUrl = normalizeSafeUrl(lnk.url);
      if (!safeUrl) continue;
      const label = String(lnk.label || '').trim() || getHostnameLabel(safeUrl);
      await client.query(
        `INSERT INTO task_links (id, task_id, label, url) VALUES ($1, $2, $3, $4)`,
        [uid('lnk'), taskId, label, safeUrl]
      );
    }
  }
  if (Array.isArray(images)) {
    // Preserve any uploaded files whose IDs remain attached; remove unlinked uploaded files cleanly
    const existingRes = await client.query(
      `SELECT id, stored_name AS "storedName", source_type AS "sourceType"
       FROM task_files WHERE task_id = $1`,
      [taskId]
    );
    const keepIds = new Set(images.map((i) => i.id).filter(Boolean));
    for (const old of existingRes.rows) {
      if (!keepIds.has(old.id)) {
        await client.query(`DELETE FROM task_files WHERE id = $1`, [old.id]);
        if (old.sourceType === 'upload' && old.storedName) {
          deleteStoredFile(old.storedName);
        }
      }

    }

    for (const img of images) {
      if (img.id) {
        // Attach a freshly uploaded orphan file or update caption
        const ownedRes = await client.query(
          `SELECT id, task_id AS "taskId" FROM task_files WHERE id = $1 AND org_id = $2`,
          [img.id, orgId]
        );
        if (ownedRes.rows.length > 0) {
          await client.query(
            `UPDATE task_files SET task_id = $1, caption = $2 WHERE id = $3`,
            [taskId, String(img.caption || '').trim(), img.id]
          );
          continue;
        }
      }
      const safeUrl = normalizeSafeUrl(img.url);
      if (!safeUrl) continue;
      await client.query(
        `INSERT INTO task_files (id, task_id, org_id, uploaded_by_id, original_name, stored_name, mime_type, size_bytes, url, caption, source_type)
         VALUES ($1, $2, $3, $4, $5, NULL, 'image/url', 0, $6, $7, 'external')`,
        [uid('img'), taskId, orgId, userId, String(img.caption || 'Reference image'), safeUrl, String(img.caption || 'Reference image')]
      );
    }
  }
}

async function createTask(req, res, next) {
  try {
    const { orgId, id: adminId, name: adminName } = req.user;
    const title = String(req.body.title || '').trim();
    const description = String(req.body.description || '').trim() || 'No additional instructions provided.';
    const assigneeId = req.body.assigneeId || '';
    const teamId = req.body.teamId || null;
    const priority = VALID_PRIORITIES.includes(req.body.priority) ? req.body.priority : 'medium';
    const dueDate = req.body.dueDate || null;
    const referenceLinks = req.body.referenceLinks || [];
    const images = req.body.images || [];
    if (!title) throw createHttpError(400, 'Please enter a task title.');
    if (!assigneeId) throw createHttpError(400, 'Please select a team member to assign this task to.');
    const assigneeRes = await query(`SELECT id, name FROM users WHERE id = $1 AND org_id = $2`, [assigneeId, orgId]);
    if (assigneeRes.rows.length === 0) throw createHttpError(404, 'Assignee not found in organization.');
    const assignee = assigneeRes.rows[0];
    if (teamId) {
      const teamRes = await query(`SELECT id FROM teams WHERE id = $1 AND org_id = $2`, [teamId, orgId]);
      if (teamRes.rows.length === 0) throw createHttpError(404, 'Selected team not found.');
    }
    const createdId = await withTransaction(async (client) => {
      const taskId = uid('tsk');
      await client.query(
        `INSERT INTO tasks (id, org_id, team_id, title, description, assignee_id, assigned_by_id, priority, status, due_date)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'todo', $9)`,
        [taskId, orgId, teamId, title, description, assigneeId, adminId, priority, dueDate]
      );
      await syncTaskLinksAndImages({ client, taskId, orgId, userId: adminId, referenceLinks, images });
      await logActivity({
        orgId,
        actorId: adminId,
        text: `${adminName} assigned "${title}" to ${assignee.name}`,
        client,
      });
      if (assigneeId !== adminId) {
        await createNotification({
          userId: assigneeId,
          orgId,
          title: 'New Task Assigned',
          message: `${adminName} assigned you "${title}" (${PRIORITY_LABELS[priority] || priority} priority).`,
          type: 'task_assigned',
          taskId,
          client,
        });
      }
      return taskId;
    });

    req.params.taskId = createdId;
    const taskRes = await query(
      `SELECT t.id, t.org_id AS "orgId", t.team_id AS "teamId", t.title, t.description,
              t.assignee_id AS "assigneeId", t.assigned_by_id AS "assignedById",
              t.priority, t.status, TO_CHAR(t.due_date, 'YYYY-MM-DD') AS "dueDate",
              t.created_at AS "createdAt", t.updated_at AS "updatedAt",
              u.name AS "assigneeName", u.avatar_color AS "assigneeAvatarColor",
              ab.name AS "assignedByName",
              tm.name AS "teamName", tm.color AS "teamColor"
       FROM tasks t
       LEFT JOIN users u ON u.id = t.assignee_id
       LEFT JOIN users ab ON ab.id = t.assigned_by_id
       LEFT JOIN teams tm ON tm.id = t.team_id
       WHERE t.id = $1`,
      [createdId]
    );
    const [task] = await hydrateTasks(taskRes.rows);
    return res.status(201).json({ message: `Notification sent to ${assignee.name}.`, task });
  } catch (err) {
    return next(err);
  }
}
async function updateTask(req, res, next) {
  try {
    const { taskId } = req.params;
    const { orgId, id: adminId, name: adminName } = req.user;

     const existingRes = await query(`SELECT * FROM tasks WHERE id = $1 AND org_id = $2`, [taskId, orgId]);
    if (existingRes.rows.length === 0) throw createHttpError(404, 'Task not found.');
    const existing = existingRes.rows[0];
    const title = String(req.body.title ?? existing.title).trim();
    const description = String(req.body.description ?? existing.description).trim() || 'No additional instructions provided.';
    const assigneeId = req.body.assigneeId ?? existing.assignee_id;
    const teamId = req.body.teamId === '' ? null : (req.body.teamId ?? existing.team_id);
    const priority = VALID_PRIORITIES.includes(req.body.priority) ? req.body.priority : existing.priority;
    const status = VALID_STATUSES.includes(req.body.status) ? req.body.status : existing.status;
    const dueDate = req.body.dueDate === '' ? null : (req.body.dueDate ?? existing.due_date);
    if (!title) throw createHttpError(400, 'Please enter a task title.');
    await withTransaction(async (client) => {
      await client.query(
        `UPDATE tasks
         SET title = $1, description = $2, assignee_id = $3, team_id = $4,
             priority = $5, status = $6, due_date = $7, updated_at = NOW()
         WHERE id = $8 AND org_id = $9`,
        [title, description, assigneeId, teamId, priority, status, dueDate, taskId, orgId]
      );

      await syncTaskLinksAndImages({
        client,
        taskId,
        orgId,
        userId: adminId,
        referenceLinks: req.body.referenceLinks,
        images: req.body.images,
      });
      await logActivity({
        orgId,
        actorId: adminId,
        text: `${adminName} updated task "${title}"`,
        client,
      });
      if (assigneeId && assigneeId !== adminId) {
        await createNotification({
          userId: assigneeId,
          orgId,
          title: 'Task Updated',
          message: `${adminName} updated "${title}" with the latest instructions and references.`,
          type: 'task_assigned',
          taskId,
          client,
        });
      }
    });

    const taskRes = await query(
      `SELECT t.id, t.org_id AS "orgId", t.team_id AS "teamId", t.title, t.description,
              t.assignee_id AS "assigneeId", t.assigned_by_id AS "assignedById",
              t.priority, t.status, TO_CHAR(t.due_date, 'YYYY-MM-DD') AS "dueDate",
              t.created_at AS "createdAt", t.updated_at AS "updatedAt",
              u.name AS "assigneeName", u.avatar_color AS "assigneeAvatarColor",
              ab.name AS "assignedByName",
              tm.name AS "teamName", tm.color AS "teamColor"
       FROM tasks t
       LEFT JOIN users u ON u.id = t.assignee_id
       LEFT JOIN users ab ON ab.id = t.assigned_by_id
       LEFT JOIN teams tm ON tm.id = t.team_id
       WHERE t.id = $1`,
      [taskId]
    );
    const [task] = await hydrateTasks(taskRes.rows);
    return res.json({ message: `"${title}" changes saved.`, task });
  } catch (err) {
    return next(err);
  }
}
async function updateTaskStatus(req, res, next) {
  try {
    const { taskId } = req.params;
    const { orgId, id: userId, name: userName, role } = req.user;
    const newStatus = req.body.status;
    if (!VALID_STATUSES.includes(newStatus)) {
      throw createHttpError(400, 'Invalid task status.');
    }

    const existingRes = await query(`SELECT * FROM tasks WHERE id = $1 AND org_id = $2`, [taskId, orgId]);
    if (existingRes.rows.length === 0) throw createHttpError(404, 'Task not found.');
    const task = existingRes.rows[0];
    if (role !== 'admin' && task.assignee_id !== userId) {
      throw createHttpError(403, 'You can only update tasks assigned to you.');
    }
    if (task.status === newStatus) {
      return res.json({ message: 'Status unchanged.', status: newStatus });
    }
    const oldLabel = STATUS_LABELS[task.status] || task.status;
    const newLabel = STATUS_LABELS[newStatus] || newStatus;
    await withTransaction(async (client) => {
      await client.query(
        `UPDATE tasks SET status = $1, updated_at = NOW() WHERE id = $2 AND org_id = $3`,
        [newStatus, taskId, orgId]
      );
      await logActivity({
        orgId,
        actorId: userId,
        text: `${userName} moved "${task.title}" from ${oldLabel} to ${newLabel}`,
        client,
      });

       if (role === 'member') {
        await notifyOrgAdmins({
          orgId,
          title: newStatus === 'completed' ? 'Task Completed' : 'Task Status Updated',
          message: `${userName} changed "${task.title}" to ${newLabel}.`,
          type: 'status_changed',
          taskId,
          client,
        });
      } else if (task.assignee_id && task.assignee_id !== userId) {
        await createNotification({
          userId: task.assignee_id,
          orgId,
          title: 'Task Moved',
          message: `${userName} moved "${task.title}" to ${newLabel}.`,
          type: 'status_changed',
          taskId,
          client,
        });
      }
    });
    return res.json({ message: `"${task.title}" is now ${newLabel}.`, status: newStatus });
  } catch (err) {
    return next(err);
  }
}

async function deleteTask(req, res, next) {
  try {
    const { taskId } = req.params;
    const { orgId, id: adminId, name: adminName } = req.user;
    const existingRes = await query(`SELECT id, title FROM tasks WHERE id = $1 AND org_id = $2`, [taskId, orgId]);
    if (existingRes.rows.length === 0) throw createHttpError(404, 'Task not found.');
    const task = existingRes.rows[0];
    const filesRes = await query(
      `SELECT stored_name AS "storedName" FROM task_files WHERE task_id = $1 AND source_type = 'upload'`,
      [taskId]
    );
    await withTransaction(async (client) => {
      await client.query(`DELETE FROM tasks WHERE id = $1 AND org_id = $2`, [taskId, orgId]);
      await logActivity({
        orgId,
        actorId: adminId,
        text: `${adminName} deleted task "${task.title}"`,
        client,
      });
    });
    for (const f of filesRes.rows) {
      if (f.storedName) deleteStoredFile(f.storedName);
    }

    return res.json({ message: `"${task.title}" has been removed.` });
  } catch (err) {
    return next(err);
  }
}
module.exports = {
  listTasks,
  getTaskById,
  createTask,
  updateTask,
  updateTaskStatus,
  deleteTask,
};
