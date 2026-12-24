const express = require('express');
const {
  listTeams,
  getTeamDetail,
  createTeam,
  deleteTeam,
  addMemberToTeam,
  removeMemberFromTeam,
} = require('../controllers/teamController');
const { authenticate, requireAdmin } = require('../middleware/auth');
const router = express.Router();
router.use(authenticate);
router.get('/', listTeams);
router.get('/:teamId', getTeamDetail);
router.post('/', requireAdmin, createTeam);
router.delete('/:teamId', requireAdmin, deleteTeam);
router.post('/:teamId/members', requireAdmin, addMemberToTeam);
router.delete('/:teamId/members/:userId', requireAdmin, removeMemberFromTeam);
module.exports = router;