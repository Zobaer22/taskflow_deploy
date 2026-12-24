const express = require('express');
const { listOrgUsers } = require('../controllers/userController');
const { authenticate } = require('../middleware/auth');
const router = express.Router();
router.use(authenticate);
router.get('/', listOrgUsers);
module.exports = router;