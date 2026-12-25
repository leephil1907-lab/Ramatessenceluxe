const jwt = require('jsonwebtoken');
const { HttpError, parseCookies } = require('./util');

const COOKIE_NAME = 'rel_session';
const COOKIE_MAX_AGE = 7 * 24 * 60 * 60 * 1000;

function publicUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    email: row.email,
    role: row.role,
    fullName: row.full_name || '',
    phone: row.phone || '',
    address: row.address || '',
    addressLine2: row.address_line2 || '',
    city: row.city || '',
    state: row.state || '',
    postalCode: row.postal_code || '',
    country: row.country || 'Nigeria',
    createdAt: row.created_at,
  };
}

function createAuth({ db, config }) {
  const secret = config.jwtSecret;
  const isProduction = Boolean(config.isProduction);

  function signToken(userRow) {
    return jwt.sign(
      { sub: userRow.id, role: userRow.role, tv: Number(userRow.token_version || 0) },
      secret,
      { algorithm: 'HS256', expiresIn: '7d', issuer: 'ramat-essence-luxe' }
    );
  }

  function setSessionCookie(req, res, token) {
    const secure = isProduction || Boolean(req.secure);
    res.setHeader('Set-Cookie', [
      `${COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; Max-Age=${Math.floor(COOKIE_MAX_AGE / 1000)}; HttpOnly; SameSite=Lax${secure ? '; Secure' : ''}`,
    ]);
  }

  function clearSessionCookie(res) {
    res.setHeader('Set-Cookie', `${COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax`);
  }

  function extractToken(req) {
    const header = String(req.headers.authorization || '');
    if (header.startsWith('Bearer ')) return header.slice(7).trim();
    const cookies = parseCookies(req.headers.cookie);
    return cookies[COOKIE_NAME] || '';
  }

  async function resolveUser(req) {
    const token = extractToken(req);
    if (!token) return null;
    let decoded;
    try {
      decoded = jwt.verify(token, secret, { algorithms: ['HS256'], issuer: 'ramat-essence-luxe' });
    } catch (_) {
      return null;
    }
    const r = await db.query('SELECT * FROM app_users WHERE id = $1', [decoded.sub]);
    if (!r.rowCount) return null;
    const user = r.rows[0];
    if (Number(user.token_version || 0) !== Number(decoded.tv || 0)) return null;
    return user;
  }

  async function optionalAuth(req, _res, next) {
    try {
      req.authUser = await resolveUser(req);
      next();
    } catch (err) {
      next(err);
    }
  }

  async function requireAuth(req, _res, next) {
    try {
      req.authUser = await resolveUser(req);
      if (!req.authUser) throw new HttpError(401, 'Please sign in to continue.');
      next();
    } catch (err) {
      next(err);
    }
  }

  async function requireAdmin(req, _res, next) {
    try {
      req.authUser = await resolveUser(req);
      if (!req.authUser || req.authUser.role !== 'admin') {
        throw new HttpError(req.authUser ? 403 : 401, 'Administrator access is required.');
      }
      next();
    } catch (err) {
      next(err);
    }
  }

  return { COOKIE_NAME, publicUser, signToken, setSessionCookie, clearSessionCookie, optionalAuth, requireAuth, requireAdmin, resolveUser };
}

module.exports = { createAuth, publicUser };
