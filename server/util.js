const crypto = require('crypto');

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Wraps async route handlers so rejected promises always reach Express error middleware
// instead of hanging a request or crashing the Node process.
function h(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

function emailClean(value) {
  return String(value || '').trim().toLowerCase().slice(0, 160);
}

function isEmail(value) {
  return typeof value === 'string' && /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,24}$/.test(value) && value.length <= 254;
}

function text(value, max = 500) {
  return String(value ?? '').trim().slice(0, max);
}

function multiline(value, max = 3000) {
  return String(value ?? '').replace(/\r\n/g, '\n').trim().slice(0, max);
}

function slugify(value) {
  return String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 90) || `item-${Date.now().toString(36)}`;
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function escapeXml(value) {
  return String(value ?? '').replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[c]));
}

function moneyNgn(value) {
  return `₦${Number(value || 0).toLocaleString('en-NG', { maximumFractionDigits: 0 })}`;
}

function formatDate(value) {
  const d = value ? new Date(value) : new Date();
  if (Number.isNaN(d.getTime())) return String(value || '');
  return d.toISOString();
}

function isUuid(value) {
  return typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function validImageUrl(value) {
  const s = String(value || '').trim();
  if (s.startsWith('/media/') || s.startsWith('/assets/')) return s.slice(0, 500);
  if (/^https:\/\//i.test(s)) return s.slice(0, 800);
  return '';
}

function parseCookies(header) {
  const out = {};
  if (!header) return out;
  for (const part of String(header).split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    try { out[k] = decodeURIComponent(v); } catch (_) { out[k] = v; }
  }
  return out;
}

function randomToken(bytes = 24) {
  return crypto.randomBytes(bytes).toString('hex');
}

function sha256(value) {
  return crypto.createHash('sha256').update(String(value)).digest('hex');
}

// Simple in-memory fixed-window rate limiter with periodic cleanup.
function rateLimit({ windowMs, max, keyFn, message = 'Too many requests. Please try again shortly.', enabled = true }) {
  const hits = new Map();
  let lastSweep = Date.now();
  return (req, res, next) => {
    if (!enabled) return next();
    const now = Date.now();
    if (now - lastSweep > windowMs) {
      for (const [k, entry] of hits) if (entry.reset <= now) hits.delete(k);
      lastSweep = now;
    }
    const key = keyFn ? keyFn(req) : req.ip || 'unknown';
    const entry = hits.get(key);
    if (!entry || entry.reset <= now) {
      hits.set(key, { count: 1, reset: now + windowMs });
      return next();
    }
    entry.count += 1;
    if (entry.count > max) {
      res.setHeader('Retry-After', String(Math.max(1, Math.ceil((entry.reset - now) / 1000))));
      return res.status(429).json({ error: message });
    }
    next();
  };
}

module.exports = {
  HttpError, h, emailClean, isEmail, text, multiline, slugify, escapeHtml, escapeXml,
  moneyNgn, formatDate, isUuid, validImageUrl, parseCookies, randomToken, sha256, rateLimit,
};
