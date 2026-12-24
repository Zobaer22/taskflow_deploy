const fs = require('fs');
const path = require('path');
const env = require('../config/env');
function ensureUploadDir() {
  if (!fs.existsSync(env.uploadDir)) {
    fs.mkdirSync(env.uploadDir, { recursive: true });
  }
}
function getFilePath(storedName) {
  if (!storedName) return null;
  const safeName = path.basename(storedName);
  const fullPath = path.resolve(env.uploadDir, safeName);
  if (!fullPath.startsWith(env.uploadDir)) return null;
  return fullPath;
}
function deleteStoredFile(storedName) {
  const filePath = getFilePath(storedName);
  if (!filePath) return;
  try {
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  } catch (err) {
    console.warn(`Could not delete file "${storedName}":`, err.message);
  }
}
module.exports = { ensureUploadDir, getFilePath, deleteStoredFile };