const bcrypt = require('bcryptjs');
const { h, emailClean, isEmail, text, escapeHtml, rateLimit, HttpError, randomToken, sha256 } = require('../util');
const { publicUser } = require('../auth');
const { attachOrderItems } = require('../dto');
const { emailShell, accountWelcomeEmail, passwordResetEmail } = require('../email');
const { getSettingsSections } = require('../settings');

function mountAuthRoutes(app, ctx) {
  const { db, config, auth, email } = ctx;
  const limitAuth = (windowMs, max, message) => rateLimit({ windowMs, max, message: message || 'Too many sign-in attempts. Please wait a few minutes and try again.', enabled: !config.disableRateLimit });

  const handleSignup = h(async (req, res) => {
    const b = req.body || {};
    const mail = emailClean(b.email);
    const password = String(b.password || '');
    const fullName = text(b.fullName || b.full_name, 120);
    const phone = text(b.phone, 40);
    const address = text(b.address, 300);
    const addressLine2 = text(b.addressLine2 || b.address_line2, 180);
    const city = text(b.city, 100);
    const state = text(b.state, 100);
    const postalCode = text(b.postalCode || b.postal_code, 24);
    const country = text(b.country, 100) || 'Nigeria';

    if (!isEmail(mail)) throw new HttpError(400, 'Please enter a valid email address.');
    if (password.length < 8 || password.length > 120) throw new HttpError(400, 'Your password must be at least 8 characters.');
    if (fullName.length < 2) throw new HttpError(400, 'Please enter your full name.');

    const existing = await db.query('SELECT id FROM app_users WHERE email = $1', [mail]);
    if (existing.rowCount) throw new HttpError(409, 'An account with this email already exists. Please sign in instead.');

    const hash = await bcrypt.hash(password, 12);
    const ins = await db.query(
      `INSERT INTO app_users(email, password_hash, role, full_name, phone, address, address_line2, city, state, postal_code, country)
       VALUES ($1, $2, 'customer', $3, $4, $5, $6, $7, $8, $9, $10) RETURNING *`,
      [mail, hash, fullName, phone || null, address, addressLine2, city, state, postalCode, country]
    );
    const user = ins.rows[0];
    const token = auth.signToken(user);
    auth.setSessionCookie(req, res, token);
    try {
      const sections = await getSettingsSections(db);
      const welcome = accountWelcomeEmail(user, sections, ctx.origin(req));
      await ctx.runEmail(email.sendOne({ to: user.email, ...welcome }));
    } catch (_) { /* welcome email must never block account creation */ }
    res.status(201).json({ user: publicUser(user), access_token: token });
  });

  app.post('/api/auth/signup', limitAuth(15 * 60 * 1000, 15), handleSignup);
  app.post('/api/auth/register', limitAuth(15 * 60 * 1000, 15), handleSignup);

  app.post('/api/auth/login', limitAuth(15 * 60 * 1000, 20), h(async (req, res) => {
    const mail = emailClean(req.body?.email);
    const password = String(req.body?.password || '');
    const r = await db.query('SELECT * FROM app_users WHERE email = $1', [mail]);
    if (!r.rowCount || !(await bcrypt.compare(password, r.rows[0].password_hash))) {
      throw new HttpError(401, 'Email or password is incorrect.');
    }
    const user = r.rows[0];
    const token = auth.signToken(user);
    auth.setSessionCookie(req, res, token);
    res.json({ user: publicUser(user), access_token: token });
  }));

  app.post('/api/auth/logout', h(async (_req, res) => {
    auth.clearSessionCookie(res);
    res.json({ ok: true });
  }));

  app.get('/api/auth/me', auth.requireAuth, h(async (req, res) => {
    res.json({ user: publicUser(req.authUser) });
  }));

  app.patch('/api/auth/me', auth.requireAuth, h(async (req, res) => {
    const b = req.body || {};
    const fullName = b.fullName !== undefined || b.full_name !== undefined ? text(b.fullName || b.full_name, 120) : (req.authUser.full_name || '');
    const phone = b.phone !== undefined ? text(b.phone, 40) : (req.authUser.phone || '');
    const address = b.address !== undefined ? text(b.address, 300) : (req.authUser.address || '');
    const addressLine2 = b.addressLine2 !== undefined || b.address_line2 !== undefined ? text(b.addressLine2 || b.address_line2, 180) : (req.authUser.address_line2 || '');
    const city = b.city !== undefined ? text(b.city, 100) : (req.authUser.city || '');
    const state = b.state !== undefined ? text(b.state, 100) : (req.authUser.state || '');
    const postalCode = b.postalCode !== undefined || b.postal_code !== undefined ? text(b.postalCode || b.postal_code, 24) : (req.authUser.postal_code || '');
    const country = b.country !== undefined ? text(b.country, 100) : (req.authUser.country || 'Nigeria');
    const r = await db.query(
      `UPDATE app_users SET full_name = $1, phone = $2, address = $3, address_line2 = $4, city = $5, state = $6, postal_code = $7, country = $8, updated_at = now() WHERE id = $9 RETURNING *`,
      [fullName || null, phone || null, address, addressLine2, city, state, postalCode, country, req.authUser.id]
    );
    res.json({ user: publicUser(r.rows[0]) });
  }));

  app.post('/api/auth/change-password', auth.requireAuth, limitAuth(15 * 60 * 1000, 15), h(async (req, res) => {
    const currentPassword = String(req.body?.currentPassword || '');
    const newPassword = String(req.body?.newPassword || '');
    if (newPassword.length < 8 || newPassword.length > 120) throw new HttpError(400, 'New password must be at least 8 characters.');
    if (!(await bcrypt.compare(currentPassword, req.authUser.password_hash))) {
      throw new HttpError(400, 'Your current password is incorrect.');
    }
    const hash = await bcrypt.hash(newPassword, 12);
    const r = await db.query(
      `UPDATE app_users SET password_hash = $1, token_version = COALESCE(token_version, 0) + 1, updated_at = now() WHERE id = $2 RETURNING *`,
      [hash, req.authUser.id]
    );
    const updated = r.rows[0];
    const token = auth.signToken(updated);
    auth.setSessionCookie(req, res, token);
    res.json({ ok: true, message: 'Password updated successfully.', access_token: token });
  }));

  app.post('/api/auth/forgot-password', limitAuth(15 * 60 * 1000, 6, 'Too many reset requests. Please try again in 15 minutes.'), h(async (req, res) => {
    const mail = emailClean(req.body?.email);
    if (!isEmail(mail)) throw new HttpError(400, 'Please enter a valid email address.');
    const u = await db.query('SELECT id, full_name FROM app_users WHERE email = $1', [mail]);
    if (u.rowCount) {
      const rawToken = randomToken(32);
      await db.query('DELETE FROM password_resets WHERE expires_at < now() - INTERVAL \'1 day\'');
      await db.query(
        `INSERT INTO password_resets(token_hash, user_id, expires_at) VALUES ($1, $2, now() + INTERVAL '30 minutes')`,
        [sha256(rawToken), u.rows[0].id]
      );
      const sections = await getSettingsSections(db);
      const link = `${ctx.origin(req)}/reset-password?token=${encodeURIComponent(rawToken)}`;
      const resetMsg = passwordResetEmail({ name: u.rows[0].full_name || '', link }, sections, ctx.origin(req));
      await ctx.runEmail(email.sendOne({ to: mail, ...resetMsg }));
    }
    res.json({
      ok: true,
      emailConfigured: email.configured,
      message: email.configured
        ? 'If an account exists for that email, a reset link has been sent to your inbox.'
        : 'Online password-reset emails are not set up yet. Please message our team on WhatsApp to reset your password.',
    });
  }));

  app.post('/api/auth/reset-password', limitAuth(15 * 60 * 1000, 10), h(async (req, res) => {
    const token = text(req.body?.token, 200);
    const password = String(req.body?.password || '');
    if (!token) throw new HttpError(400, 'Reset token is missing. Please use the link sent to your email.');
    if (password.length < 8 || password.length > 120) throw new HttpError(400, 'Your new password must be at least 8 characters.');
    const t = await db.query(
      `SELECT token_hash, user_id FROM password_resets WHERE token_hash = $1 AND used_at IS NULL AND expires_at > now()`,
      [sha256(token)]
    );
    if (!t.rowCount) throw new HttpError(400, 'This reset link is invalid or has expired. Please request a new link.');
    const hash = await bcrypt.hash(password, 12);
    await db.withTransaction(async (client) => {
      await client.query(
        `UPDATE app_users SET password_hash = $1, token_version = COALESCE(token_version, 0) + 1, updated_at = now() WHERE id = $2`,
        [hash, t.rows[0].user_id]
      );
      await client.query('UPDATE password_resets SET used_at = now() WHERE token_hash = $1', [t.rows[0].token_hash]);
    });
    res.json({ ok: true, message: 'Your password has been reset. Please sign in with your new password.' });
  }));

  // Authenticated customer endpoints (orders history & database-synced wishlist).
  app.get('/api/customer/orders', auth.requireAuth, h(async (req, res) => {
    const r = await db.query(
      `SELECT * FROM orders WHERE user_id = $1 OR LOWER(customer_email) = LOWER($2) ORDER BY created_at DESC LIMIT 200`,
      [req.authUser.id, req.authUser.email]
    );
    const orders = await attachOrderItems(db, r.rows);
    res.json({ orders });
  }));

  app.get('/api/account/wishlist', auth.requireAuth, h(async (req, res) => {
    const r = await db.query('SELECT product_id FROM wishlists WHERE user_id = $1 ORDER BY created_at DESC', [req.authUser.id]);
    res.json({ productIds: r.rows.map((row) => row.product_id) });
  }));

  app.put('/api/account/wishlist', auth.requireAuth, h(async (req, res) => {
    const ids = Array.isArray(req.body?.productIds) ? req.body.productIds.filter((x) => typeof x === 'string').slice(0, 200) : [];
    await db.withTransaction(async (client) => {
      await client.query('DELETE FROM wishlists WHERE user_id = $1', [req.authUser.id]);
      for (const pid of Array.from(new Set(ids))) {
        await client.query(
          'INSERT INTO wishlists(user_id, product_id) SELECT $1, id FROM products WHERE id = $2 ON CONFLICT DO NOTHING',
          [req.authUser.id, pid]
        );
      }
    });
    const r = await db.query('SELECT product_id FROM wishlists WHERE user_id = $1 ORDER BY created_at DESC', [req.authUser.id]);
    res.json({ productIds: r.rows.map((row) => row.product_id) });
  }));

}

module.exports = { mountAuthRoutes };
