const { query } = require('../config/database');
const { uid, createHttpError } = require('../utils/helpers');
const { deleteStoredFile } = require('../services/storageService');
async function uploadFile(req, res, next) {
  try {
    if (!req.file) {
      throw createHttpError(400, 'Please select a file to upload.');
    }
    const { orgId, id: userId } = req.user;
    const taskId = req.body.taskId || null;
    const caption = String(req.body.caption || req.file.originalname || 'Uploaded file').trim();
    if (taskId) {
      const taskCheck = await query(`SELECT id FROM tasks WHERE id = $1 AND org_id = $2`, [taskId, orgId]);
      if (taskCheck.rows.length === 0) {
        deleteStoredFile(req.file.filename);
        throw createHttpError(404, 'Target task not found.');
      }
    }
    const fileUrl = `/uploads/${req.file.filename}`;
    const id = uid('file');

    const inserted = await query(
      `INSERT INTO task_files (id, task_id, org_id, uploaded_by_id, original_name, stored_name, mime_type, size_bytes, url, caption, source_type)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'upload')
       RETURNING id, task_id AS "taskId", org_id AS "orgId", original_name AS "originalName",
                 stored_name AS "storedName", mime_type AS "mimeType", size_bytes::bigint AS "sizeBytes",
                 url, caption, source_type AS "sourceType", created_at AS "createdAt"`,
      [id, taskId, orgId, userId, req.file.originalname, req.file.filename, req.file.mimetype, req.file.size, fileUrl, caption]
    );
    const file = { ...inserted.rows[0], sizeBytes: Number(inserted.rows[0].sizeBytes || 0) };
    return res.status(201).json({ file });
  } catch (err) {
    return next(err);
  }
}
async function deleteFile(req, res, next) {
  try {
    const { fileId } = req.params;
    const { orgId, role } = req.user;
    if (role !== 'admin') {
      throw createHttpError(403, 'Only Admins can delete uploaded files.');
    }
    const existing = await query(
      `SELECT id, stored_name AS "storedName", source_type AS "sourceType"
       FROM task_files WHERE id = $1 AND org_id = $2`,
      [fileId, orgId]
    );
    if (existing.rows.length === 0) {
      throw createHttpError(404, 'File not found.');
    }
    const file = existing.rows[0];
    await query(`DELETE FROM task_files WHERE id = $1 AND org_id = $2`, [fileId, orgId]);
    if (file.sourceType === 'upload' && file.storedName) {
      deleteStoredFile(file.storedName);
    }
    return res.json({ message: 'File deleted.' });
  } catch (err) {
    return next(err);
  }
}
module.exports = { uploadFile, deleteFile };