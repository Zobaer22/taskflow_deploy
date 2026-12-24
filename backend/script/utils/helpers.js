const crypto = require('crypto');
function uid(prefix = 'id') {
  return `${prefix}_${crypto.randomBytes(5).toString('hex')}_${Date.now().toString(36)}`;
}
function generateInviteToken(orgName = 'org', email = 'member') {
  const orgSlug = String(orgName).toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 6) || 'org';
  const emailSlug = String(email).split('@')[0].toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8) || 'member';
  const rand = crypto.randomBytes(4).toString('hex');
  return `${orgSlug}-${emailSlug}-${rand}`;
}
function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());
}
function normalizeSafeUrl(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const lower = trimmed.toLowerCase();
  if (lower.startsWith('javascript:') || lower.startsWith('data:') || lower.startsWith('vbscript:')) {
    return null;
  }
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    if (!parsed.hostname || (!parsed.hostname.includes('.') && parsed.hostname !== 'localhost')) {
      return null;
    }
    return parsed.href;
  } catch {
    return null;
  }
}
function getHostnameLabel(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return 'External link';
  }
}
function createHttpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}
module.exports = {
  uid,
  generateInviteToken,
  isValidEmail,
  normalizeSafeUrl,
  getHostnameLabel,
  createHttpError,
};