const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const env = require('../config/env');
const { ensureUploadDir } = require('../services/storageService');
const { createHttpError } = require('../utils/helpers');
ensureUploadDir();
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'image/svg+xml',
  'application/pdf',
]);
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    ensureUploadDir();
    cb(null, env.uploadDir);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase().replace(/[^a-z0-9.]/g, '') || '.bin';
    const unique = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}`;
    cb(null, `${unique}${ext}`);
  },
});

const fileFilter = (_req, file, cb) => {
  if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
    return cb(createHttpError(400, 'Unsupported file type. Upload PNG, JPG, GIF, WebP, SVG, or PDF.'));
  }
  return cb(null, true);
};
const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: env.maxUploadSizeBytes,
  },
});
module.exports = { upload, ALLOWED_MIME_TYPES };