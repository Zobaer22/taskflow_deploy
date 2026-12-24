const express = require('express');
const { uploadFile, deleteFile } = require('../controllers/fileController');
const { authenticate, requireAdmin } = require('../middleware/auth');
const { upload } = require('../middleware/upload');
const router = express.Router();
router.use(authenticate);
router.post('/upload', requireAdmin, upload.single('file'), uploadFile);
router.delete('/:fileId', requireAdmin, deleteFile);
module.exports = router;