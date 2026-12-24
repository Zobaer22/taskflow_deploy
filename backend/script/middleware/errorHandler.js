const multer = require('multer');
function notFoundHandler(req, res) {
  res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl}` });
}
function errorHandler(err, _req, res, _next) {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ message: 'File exceeds maximum upload size limit.' });
    }
    return res.status(400).json({ message: err.message });
  }
  const status = err.status || 500;
  if (status >= 500) {
    console.error('[Server Error]', err);
  }
  res.status(status).json({
    message: err.message || 'Internal server error',
  });
}
module.exports = { notFoundHandler, errorHandler };