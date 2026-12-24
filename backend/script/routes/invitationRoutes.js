const express = require('express');
const {
  listInvitations,
  createInvitation,
  revokeInvitation,
  getInvitationByToken,
  acceptInvitation,
} = require('../controllers/invitationController');
const { authenticate, requireAdmin } = require('../middleware/auth');
const router = express.Router();
// Public invite verification & signup completion
router.get('/token/:token', getInvitationByToken);
router.post('/token/:token/accept', acceptInvitation);
// Admin-only invite management
router.get('/', authenticate, requireAdmin, listInvitations);
router.post('/', authenticate, requireAdmin, createInvitation);
router.delete('/:inviteId', authenticate, requireAdmin, revokeInvitation);
module.exports = router;