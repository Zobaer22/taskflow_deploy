const express = require('express');
const {
  listTasks,
  getTaskById,
  createTask,
  updateTask,
  updateTaskStatus,
  deleteTask,
} = require('../controllers/taskController');
const { authenticate, requireAdmin } = require('../middleware/auth');
const router = express.Router();
router.use(authenticate);
router.get('/', listTasks);
router.get('/:taskId', getTaskById);
router.post('/', requireAdmin, createTask);
router.put('/:taskId', requireAdmin, updateTask);
router.patch('/:taskId/status', updateTaskStatus);
router.delete('/:taskId', requireAdmin, deleteTask);
module.exports = router;