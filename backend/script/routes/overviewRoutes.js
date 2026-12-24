const express = require('express');
const { getOverview } = require('../controllers/overviewController');
const { authenticate } = require('../middleware/auth');
const router = express.Router();
router.use(authenticate);
router.get('/', getOverview);
module.exports = router;