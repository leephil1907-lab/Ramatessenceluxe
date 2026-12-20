const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const express = require('express');
const helmet = require('helmet');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { migrate } = require('./migrate');
const { query, withTransaction, databaseUrl } = require('./db');
const { mountExperienceRoutes } = require('./experience');

const app = express();
const ROOT = path.resolve(__dirname, '..');
const PORT = Number(process.env.PORT || 10000);
const JWT_SECRET = process.env.JWT_SECRET || 'development-only-change-this-secret';
const IS_PRODUCTION = process.env.NODE_ENV === 'production';
const MAX_EVIDENCE_BYTES = 5 * 1024 * 1024;
let databaseReady = false;

const DEFAULT_CONFIG = {
  siteUrl: process.env.SITE_URL || '',
  brand: { name: 'Ramat Essence Luxe', tagline: 'Discover your signature. Define your presence.' },
  contact: { email: 'ramatluxeessence44@gmail.com', secondaryEmail: 'Kadriramat44@gmail.com', whatsapp: '' },
  social: { instagram: '', facebook: '', tiktok: '' },
  payments: { currency: 'NGN', paystackPublicKey: process.env.PUBLIC_PAYSTACK_KEY || '', bankName: '', accountName: '', accountNumber: '' },
  delivery: { zones: [] },
  seo: { title: 'Ramat Essence Luxe | Luxury fragrance store', description: 'Original branded perfumes delivered across supported locations in Nigeria.', keywords: 'original perfumes Nigeria, luxury fragrance store, perfume delivery Nigeria' },
  analytics: { ga4MeasurementId: '', googleAdsId: '', googleAdsConversionLabel: '', googleSearchConsoleVerification: '', merchantCenterId: '' },
  returnPolicy: ''
};

function clone(value) { return JSON.parse(JSON.stringify(value)); }
function merge(a, b) {
  if (!b || typeof b !== 'object' || Array.isArray(b)) return b ?? a;
  const output = { ...(a || {}) };
  for (const [key, value] of Object.entries(b)) output[key] = value && typeof value === 'object' && !Array.isArray(value) ? merge(output[key] || {}, value) : value;
  return output;
}
function json(value, fallback) {
  if (value == null) return fallback;
  if (typeof value === 'object') return value;
  try { return JSON.parse(value); } catch (_) { return fallback; }
}
function validUuid(value) { return typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value); }
function slugify(value) { return String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || `product-${Date.now()}`; }
function randomToken(bytes = 24) { return crypto.randomBytes(bytes).toString('hex'); }
function randomOrderNumber() { return `REL-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${randomToken(3).toUpperCase()}`; }
function email(value) { return String(value || '').trim().toLowerCase(); }
function publicConfig(config) {
  const result = clone(config);
  result.social = { ...(result.social || {}), tiktok: result.social?.tiktok || 'https://www.tiktok.com/@ramatessenceluxe?_r=1&_t=ZS-9CJ69UiLa0C' };
  result.contact = { ...(result.contact || {}), email: 'ramatluxeessence44@gmail.com', secondaryEmail: 'Kadriramat44@gmail.com' };
  result.backendUrl = '';
  if (!result.payments) result.payments = {};
  result.payments.paystackPublicKey = result.payments.paystackPublicKey || process.env.PUBLIC_PAYSTACK_KEY || '';
  return result;
}

async function getSettings() {
  let config = clone(DEFAULT_CONFIG);
  if (!databaseReady) return publicConfig(config);
  const result = await query('SELECT key, value FROM store_settings WHERE is_public = TRUE');
  for (const row of result.rows) config = merge(config, { [row.key]: json(row.value, {}) });
  return publicConfig(config);
}

async function getSetting(key, fallback = {}) {
  if (!databaseReady) return clone(DEFAULT_CONFIG[key] ?? fallback);
  const result = await query('SELECT value FROM store_settings WHERE key = $1', [key]);
  return result.rowCount ? json(result.rows[0].value, fallback) : clone(DEFAULT_CONFIG[key] ?? fallback);
}

async function saveSetting(key, value) {
  await query(`INSERT INTO store_settings(key, value, is_public, updated_at)
    VALUES ($1, $2::jsonb, TRUE, now())
    ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, is_public = TRUE, updated_at = now()`, [key, JSON.stringify(value)]);
}

function issueSession(user) {
  const payload = { sub: user.id, email: user.email, role: user.role };
  const accessToken = jwt.sign(payload, JWT_SECRET, { expiresIn: '7d' });
  return {
    access_token: accessToken,
    token_type: 'bearer',
    expires_in: 60 * 60 * 24 * 7,
    user: { id: user.id, email: user.email, app_metadata: { role: user.role }, user_metadata: { full_name: user.full_name || '', phone: user.phone || '' } }
  };
}

function tokenUser(req) {
  const header = String(req.headers.authorization || '');
  if (!header.startsWith('Bearer ')) return null;
  try { return jwt.verify(header.slice(7), JWT_SECRET); } catch (_) { return null; }
}
function optionalUser(req, _res, next) { req.user = tokenUser(req); next(); }
function requireUser(req, res, next) {
  req.user = tokenUser(req);
  if (!req.user) return res.status(401).json({ error: 'Sign in is required for this action.' });
  next();
}
function requireAdmin(req, res, next) {
  req.user = tokenUser(req);
  if (!req.user || req.user.role !== 'admin') return res.status(403).json({ error: 'Administrator access is required.' });
  next();
}
function errorResponse(res, error, status = 400) {
  console.error(error);
  return res.status(status).json({ error: IS_PRODUCTION && status >= 500 ? 'The server could not complete that request.' : error.message || String(error) });
}

async function ensureAdmin() {
  if (!databaseReady) return;
  const adminEmail = email(process.env.ADMIN_EMAIL);
  const adminPassword = String(process.env.ADMIN_PASSWORD || '');
  if (!adminEmail || !adminPassword) {
    console.warn('ADMIN_EMAIL and ADMIN_PASSWORD are not set; no initial admin account was created.');
    return;
  }
  const passwordHash = await bcrypt.hash(adminPassword, 12);
  await query(`INSERT INTO app_users(email, password_hash, role)
    VALUES ($1, $2, 'admin')
    ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash, role = 'admin', updated_at = now()`, [adminEmail, passwordHash]);
}

async function productRows(admin = false) {
  const result = await query(admin
    ? 'SELECT * FROM products ORDER BY created_at DESC'
    : 'SELECT * FROM products WHERE active = TRUE ORDER BY featured DESC, created_at DESC');
  return result.rows;
}

async function finalizePaidOrder(orderId, reference, eventType = 'payment_verified') {
  return withTransaction(async client => {
    const orderResult = await client.query('SELECT * FROM orders WHERE id = $1 FOR UPDATE', [orderId]);
    if (!orderResult.rowCount) throw new Error('Order was not found.');
    const order = orderResult.rows[0];
    if (order.payment_status === 'paid') return order;

    const items = await client.query('SELECT product_id, quantity FROM order_items WHERE order_id = $1', [orderId]);
    for (const item of items.rows) {
      if (!item.product_id) throw new Error('A product on this order is no longer available.');
      const product = await client.query('SELECT stock_qty FROM products WHERE id = $1 FOR UPDATE', [item.product_id]);
      if (!product.rowCount || Number(product.rows[0].stock_qty) < Number(item.quantity)) throw new Error('There is not enough stock to complete this order.');
      await client.query('UPDATE products SET stock_qty = stock_qty - $1, updated_at = now() WHERE id = $2', [item.quantity, item.product_id]);
    }

    const updated = await client.query(`UPDATE orders SET payment_status = 'paid', order_status = 'processing', paystack_reference = COALESCE($2, paystack_reference), paid_at = now(), updated_at = now() WHERE id = $1 RETURNING *`, [orderId, reference || null]);
    await client.query('INSERT INTO order_events(order_id, event_type, metadata) VALUES ($1, $2, $3::jsonb)', [orderId, eventType, JSON.stringify({ reference: reference || null })]);
    return updated.rows[0];
  });
}

async function paystackRequest(endpoint, { method = 'GET', body } = {}) {
  const secret = String(process.env.PAYSTACK_SECRET_KEY || '');
  if (!secret) throw new Error('Paystack is not configured on the Render service.');
  const response = await fetch(`https://api.paystack.co/${endpoint}`, {
    method,
    headers: { Authorization: `Bearer ${secret}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.status) throw new Error(data.message || 'Paystack request failed.');
  return data.data;
}

function productPayload(input) {
  const notes = Array.isArray(input.notes) ? input.notes.filter(Boolean).slice(0, 12) : String(input.notes || '').split(',').map(v => v.trim()).filter(Boolean).slice(0, 12);
  const gallery = Array.isArray(input.gallery_urls) ? input.gallery_urls.filter(Boolean).slice(0, 8) : [];
  const name = String(input.name || '').trim();
  const brand = String(input.brand || '').trim();
  if (!name || !brand || !String(input.sku || '').trim() || !String(input.image_url || '').trim()) throw new Error('Name, brand, SKU and product photograph are required.');
  const price = Math.round(Number(input.price_kobo || 0));
  const size = Math.round(Number(input.size_ml || 0));
  if (!price || !size || !notes.length) throw new Error('Price, size and fragrance notes are required.');
  return {
    id: validUuid(input.id) ? input.id : crypto.randomUUID(),
    sku: String(input.sku).trim(), slug: String(input.slug || slugify(name)).trim(), name, brand,
    category: String(input.category || 'unisex').trim(), concentration: String(input.concentration || '').trim() || null,
    description: String(input.description || input.short_description || '').trim() || 'Original branded perfume with verified product details.',
    short_description: String(input.short_description || '').trim() || null, notes, size_ml: size, price_kobo: price,
    image_url: String(input.image_url).trim(), gallery_urls: gallery, stock_qty: Math.max(0, Math.round(Number(input.stock_qty || 0))),
    active: Boolean(input.active), featured: Boolean(input.featured), new_arrival: Boolean(input.new_arrival)
  };
}

function productParams(p) {
  return [p.id, p.sku, p.slug, p.name, p.brand, p.category, p.concentration, p.description, p.short_description, JSON.stringify(p.notes), p.size_ml, p.price_kobo, p.image_url, JSON.stringify(p.gallery_urls), p.stock_qty, p.active, p.featured, p.new_arrival];
}

// CORS is only needed when a separately hosted frontend points at this Render API.
app.use((req, res, next) => {
  const origin = req.headers.origin;
  const allowed = String(process.env.CORS_ORIGIN || process.env.FRONTEND_URL || '').split(',').map(v => v.trim()).filter(Boolean);
  if (origin && (allowed.includes('*') || allowed.includes(origin))) res.setHeader('Access-Control-Allow-Origin', origin);
  if (origin) res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
  if (req.method === 'OPTIONS') return res.status(204).end();
  next();
});
app.use(helmet({ contentSecurityPolicy: false, crossOriginEmbedderPolicy: false }));
app.use('/api/webhooks/paystack', express.raw({ type: 'application/json', limit: '1mb' }));
app.use('/api', express.json({ limit: '8mb' }));

app.get('/api/health', async (_req, res) => {
  if (!databaseReady) return res.status(503).json({ ok: false, database: false, message: 'DATABASE_URL is not configured.' });
  try { await query('SELECT 1'); res.json({ ok: true, database: true }); } catch (error) { errorResponse(res, error, 503); }
});

app.get('/api/config', async (_req, res) => {
  if (!databaseReady) return res.json({ ...publicConfig(DEFAULT_CONFIG), databaseReady: false });
  try { res.json({ ...(await getSettings()), databaseReady: true }); } catch (error) { errorResponse(res, error, 503); }
});

app.get('/api/products', async (req, res) => {
  try {
    const admin = String(req.query.admin || '') === '1';
    if (!databaseReady) return res.json([]);
    if (admin) {
      if (!tokenUser(req) || tokenUser(req).role !== 'admin') return res.status(403).json({ error: 'Administrator access is required.' });
      return res.json(await productRows(true));
    }
    return res.json(await productRows(false));
  } catch (error) { errorResponse(res, error, 503); }
});

app.post('/api/auth/signup', async (req, res) => {
  try {
    if (!databaseReady) throw new Error('PostgreSQL is not connected.');
    const userEmail = email(req.body.email);
    const password = String(req.body.password || '');
    if (!/^\S+@\S+\.\S+$/.test(userEmail) || password.length < 8) throw new Error('Use a valid email address and a password of at least 8 characters.');
    const hash = await bcrypt.hash(password, 12);
    const result = await query('INSERT INTO app_users(email, password_hash, full_name, phone) VALUES ($1, $2, $3, $4) RETURNING id, email, role, full_name, phone', [userEmail, hash, String(req.body.full_name || '').trim() || null, String(req.body.phone || '').trim() || null]);
    res.status(201).json(issueSession(result.rows[0]));
  } catch (error) { errorResponse(res, error, error.code === '23505' ? 409 : 400); }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    if (!databaseReady) throw new Error('PostgreSQL is not connected.');
    const result = await query('SELECT id, email, password_hash, role, full_name, phone FROM app_users WHERE email = $1', [email(req.body.email)]);
    if (!result.rowCount || !(await bcrypt.compare(String(req.body.password || ''), result.rows[0].password_hash))) return res.status(401).json({ error: 'Email or password is incorrect.' });
    res.json(issueSession(result.rows[0]));
  } catch (error) { errorResponse(res, error, 400); }
});

app.get('/api/customer/orders', requireUser, async (req, res) => {
  try {
    const result = await query('SELECT * FROM orders WHERE user_id = $1 ORDER BY created_at DESC', [req.user.sub]);
    res.json({ orders: result.rows });
  } catch (error) { errorResponse(res, error, 503); }
});

app.post('/api/orders', optionalUser, async (req, res) => {
  try {
    if (!databaseReady) throw new Error('PostgreSQL is not connected.');
    const body = req.body || {};
    const customer = body.customer || {};
    const items = Array.isArray(body.items) ? body.items : [];
    const deliveryZone = String(body.delivery_zone || '').trim();
    const paymentMethod = body.payment_method === 'bank_transfer' ? 'bank_transfer' : 'paystack';
    if (!customer.name || !/^\S+@\S+\.\S+$/.test(email(customer.email)) || !customer.phone || !body.address || !deliveryZone || !items.length) throw new Error('Complete the customer, delivery and cart details before continuing.');
    const delivery = await getSetting('delivery', { zones: [] });
    const zone = (delivery.zones || []).find(item => String(item.name).trim() === deliveryZone);
    if (!zone) throw new Error('That delivery area is not currently supported.');

    const order = await withTransaction(async client => {
      const lineItems = [];
      let subtotal = 0;
      for (const requested of items) {
        if (!validUuid(requested.product_id)) throw new Error('A cart item is invalid.');
        const quantity = Math.max(1, Math.min(99, Math.round(Number(requested.quantity || 1))));
        const productResult = await client.query('SELECT id, name, brand, price_kobo, stock_qty, active FROM products WHERE id = $1 FOR SHARE', [requested.product_id]);
        if (!productResult.rowCount || !productResult.rows[0].active || Number(productResult.rows[0].stock_qty) < quantity) throw new Error('A selected product is unavailable or out of stock.');
        const product = productResult.rows[0];
        const lineTotal = Number(product.price_kobo) * quantity;
        subtotal += lineTotal;
        lineItems.push({ product, quantity, lineTotal });
      }
      const fee = Math.max(0, Math.round(Number(zone.fee_kobo ?? zone.fee ?? 0)));
      const orderNumber = randomOrderNumber();
      const checkoutToken = randomToken(32);
      const orderResult = await client.query(`INSERT INTO orders(order_number, checkout_token, user_id, customer_name, customer_email, customer_phone, delivery_address, delivery_zone, delivery_fee_kobo, subtotal_kobo, total_kobo, notes, payment_method, payment_status)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING *`, [orderNumber, checkoutToken, req.user?.sub || null, String(customer.name).trim(), email(customer.email), String(customer.phone).trim(), String(body.address).trim(), deliveryZone, fee, subtotal, subtotal + fee, String(body.notes || '').trim() || null, paymentMethod, paymentMethod === 'bank_transfer' ? 'awaiting_verification' : 'pending']);
      for (const line of lineItems) await client.query('INSERT INTO order_items(order_id, product_id, product_name, brand, quantity, unit_price_kobo, line_total_kobo) VALUES ($1,$2,$3,$4,$5,$6,$7)', [orderResult.rows[0].id, line.product.id, line.product.name, line.product.brand, line.quantity, line.product.price_kobo, line.lineTotal]);
      await client.query('INSERT INTO order_events(order_id, event_type, metadata) VALUES ($1,$2,$3::jsonb)', [orderResult.rows[0].id, 'order_created', JSON.stringify({ payment_method: paymentMethod })]);
      return orderResult.rows[0];
    });
    res.status(201).json(order);
  } catch (error) { errorResponse(res, error, 400); }
});

app.post('/api/payments/paystack/initialize', async (req, res) => {
  try {
    if (!databaseReady) throw new Error('PostgreSQL is not connected.');
    const result = await query('SELECT * FROM orders WHERE id = $1 AND checkout_token = $2', [req.body.order_id, req.body.checkout_token]);
    if (!result.rowCount) throw new Error('Order could not be verified.');
    const order = result.rows[0];
    if (order.payment_method !== 'paystack' || ['paid', 'refunded'].includes(order.payment_status)) throw new Error('This order cannot be paid again.');
    const callback = `${String(process.env.SITE_URL || req.headers.origin || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '')}/order-success.html?method=paystack`;
    const data = await paystackRequest('transaction/initialize', { method: 'POST', body: { email: order.customer_email, amount: Number(order.total_kobo), reference: order.order_number, callback_url: callback, metadata: { order_id: order.id, order_number: order.order_number } } });
    await query('UPDATE orders SET paystack_reference = $1, updated_at = now() WHERE id = $2', [data.reference || order.order_number, order.id]);
    res.json({ authorization_url: data.authorization_url, access_code: data.access_code, reference: data.reference || order.order_number });
  } catch (error) { errorResponse(res, error, 400); }
});

app.post('/api/payments/paystack/verify', async (req, res) => {
  try {
    if (!databaseReady) throw new Error('PostgreSQL is not connected.');
    const reference = String(req.body.reference || '').trim();
    if (!reference) throw new Error('A Paystack reference is required.');
    const data = await paystackRequest(`transaction/verify/${encodeURIComponent(reference)}`);
    if (data.status !== 'success') throw new Error('Paystack has not confirmed this payment.');
    const result = await query('SELECT * FROM orders WHERE paystack_reference = $1 OR order_number = $1', [reference]);
    if (!result.rowCount) throw new Error('The matching order was not found.');
    const orderRecord = result.rows[0];
    if (Number(data.amount) !== Number(orderRecord.total_kobo) || data.currency !== 'NGN') throw new Error('Paystack amount or currency does not match this order.');
    const order = await finalizePaidOrder(orderRecord.id, reference);
    res.json({ ok: true, order });
  } catch (error) { errorResponse(res, error, 400); }
});

app.post('/api/webhooks/paystack', async (req, res) => {
  try {
    const raw = Buffer.isBuffer(req.body) ? req.body : Buffer.from(JSON.stringify(req.body || {}));
    const signature = String(req.headers['x-paystack-signature'] || '');
    const secret = String(process.env.PAYSTACK_SECRET_KEY || '');
    const expected = secret ? crypto.createHmac('sha512', secret).update(raw).digest('hex') : '';
    if (!signature || !expected || signature.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return res.status(401).json({ error: 'Invalid webhook signature.' });
    const event = JSON.parse(raw.toString('utf8'));
    if (event.event === 'charge.success' && event.data?.reference) {
      const result = await query('SELECT * FROM orders WHERE paystack_reference = $1 OR order_number = $1', [event.data.reference]);
      if (result.rowCount) {
        const orderRecord = result.rows[0];
        if (Number(event.data.amount) !== Number(orderRecord.total_kobo) || event.data.currency !== 'NGN') throw new Error('Paystack webhook amount or currency does not match this order.');
        await finalizePaidOrder(orderRecord.id, event.data.reference, 'paystack_webhook_payment_verified');
      }
    }
    res.json({ received: true });
  } catch (error) { errorResponse(res, error, 400); }
});

app.post('/api/orders/evidence', async (req, res) => {
  try {
    if (!databaseReady) throw new Error('PostgreSQL is not connected.');
    const { order_id: orderId, checkout_token: checkoutToken, file_name: fileName, mime_type: mimeType, content_base64: content } = req.body || {};
    if (!orderId || !checkoutToken || !fileName || !mimeType || !content) throw new Error('Evidence details are incomplete.');
    const decodedSize = Math.floor(String(content).length * 0.75);
    if (decodedSize > MAX_EVIDENCE_BYTES) throw new Error('Evidence file must be 5 MB or smaller.');
    const result = await query('SELECT id FROM orders WHERE id = $1 AND checkout_token = $2 AND payment_method = $3', [orderId, checkoutToken, 'bank_transfer']);
    if (!result.rowCount) throw new Error('The bank-transfer order could not be verified.');
    await withTransaction(async client => {
      await client.query('INSERT INTO bank_transfer_evidence(order_id, file_name, mime_type, content_base64) VALUES ($1,$2,$3,$4)', [orderId, String(fileName).slice(0, 180), String(mimeType).slice(0, 120), String(content)]);
      await client.query("UPDATE orders SET payment_status = 'awaiting_verification', updated_at = now() WHERE id = $1", [orderId]);
      await client.query('INSERT INTO order_events(order_id, event_type, metadata) VALUES ($1,$2,$3::jsonb)', [orderId, 'bank_transfer_evidence_submitted', JSON.stringify({ file_name: fileName, mime_type: mimeType })]);
    });
    res.json({ ok: true });
  } catch (error) { errorResponse(res, error, 400); }
});

app.get('/api/admin/orders', requireAdmin, async (_req, res) => {
  try { const result = await query('SELECT * FROM orders ORDER BY created_at DESC'); res.json(result.rows); } catch (error) { errorResponse(res, error, 503); }
});

app.patch('/api/admin/orders/:id', requireAdmin, async (req, res) => {
  try {
    const allowed = {};
    if (['pending', 'processing', 'fulfilled', 'cancelled', 'refunded'].includes(req.body.order_status)) allowed.order_status = req.body.order_status;
    if (req.body.fulfilled_at) allowed.fulfilled_at = req.body.fulfilled_at;
    if (!Object.keys(allowed).length) throw new Error('No valid order update was supplied.');
    const keys = Object.keys(allowed); const values = Object.values(allowed); const set = keys.map((key, index) => `${key} = $${index + 1}`).join(', ');
    const result = await query(`UPDATE orders SET ${set}, updated_at = now() WHERE id = $${values.length + 1} RETURNING *`, [...values, req.params.id]);
    if (!result.rowCount) return res.status(404).json({ error: 'Order was not found.' });
    res.json(result.rows[0]);
  } catch (error) { errorResponse(res, error, 400); }
});

app.post('/api/admin/orders/:id/verify-bank', requireAdmin, async (req, res) => {
  try {
    const result = await query('SELECT payment_method FROM orders WHERE id = $1', [req.params.id]);
    if (!result.rowCount || result.rows[0].payment_method !== 'bank_transfer') throw new Error('This is not a bank-transfer order.');
    res.json(await finalizePaidOrder(req.params.id, null, 'bank_transfer_verified'));
  } catch (error) { errorResponse(res, error, 400); }
});

app.post('/api/admin/orders/:id/refund', requireAdmin, async (req, res) => {
  try {
    const result = await query('SELECT * FROM orders WHERE id = $1', [req.params.id]);
    if (!result.rowCount) throw new Error('Order was not found.');
    const order = result.rows[0];
    if (order.payment_method !== 'paystack' || !order.paystack_reference) throw new Error('A verified Paystack reference is required for refunds.');
    await paystackRequest('refund', { method: 'POST', body: { transaction: order.paystack_reference } });
    const updated = await query("UPDATE orders SET payment_status = 'refunded', order_status = 'refunded', updated_at = now() WHERE id = $1 RETURNING *", [order.id]);
    await query('INSERT INTO order_events(order_id, event_type, metadata) VALUES ($1,$2,$3::jsonb)', [order.id, 'paystack_refund_requested', JSON.stringify({ reference: order.paystack_reference })]);
    res.json(updated.rows[0]);
  } catch (error) { errorResponse(res, error, 400); }
});

app.post('/api/admin/products', requireAdmin, async (req, res) => {
  try {
    const product = productPayload(req.body || {});
    const result = await query(`INSERT INTO products(id, sku, slug, name, brand, category, concentration, description, short_description, notes, size_ml, price_kobo, image_url, gallery_urls, stock_qty, active, featured, new_arrival)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb,$11,$12,$13,$14::jsonb,$15,$16,$17,$18)
      ON CONFLICT (id) DO UPDATE SET sku=EXCLUDED.sku, slug=EXCLUDED.slug, name=EXCLUDED.name, brand=EXCLUDED.brand, category=EXCLUDED.category, concentration=EXCLUDED.concentration, description=EXCLUDED.description, short_description=EXCLUDED.short_description, notes=EXCLUDED.notes, size_ml=EXCLUDED.size_ml, price_kobo=EXCLUDED.price_kobo, image_url=EXCLUDED.image_url, gallery_urls=EXCLUDED.gallery_urls, stock_qty=EXCLUDED.stock_qty, active=EXCLUDED.active, featured=EXCLUDED.featured, new_arrival=EXCLUDED.new_arrival, updated_at=now()
      RETURNING *`, productParams(product));
    res.status(201).json(result.rows[0]);
  } catch (error) { errorResponse(res, error, 400); }
});

app.delete('/api/admin/products/:id', requireAdmin, async (req, res) => {
  try { await query('DELETE FROM products WHERE id = $1', [req.params.id]); res.status(204).end(); } catch (error) { errorResponse(res, error, 400); }
});

app.put('/api/admin/settings', requireAdmin, async (req, res) => {
  try {
    const allowed = ['siteUrl', 'brand', 'contact', 'social', 'payments', 'delivery', 'seo', 'analytics', 'returnPolicy'];
    const current = await getSettings();
    for (const key of allowed) if (Object.prototype.hasOwnProperty.call(req.body || {}, key)) await saveSetting(key, merge(current[key] || {}, req.body[key]));
    res.json(await getSettings());
  } catch (error) { errorResponse(res, error, 400); }
});

mountExperienceRoutes(app, { query, requireAdmin, optionalUser });

app.get('/api/merchant-feed', async (req, res) => {
  try {
    const products = databaseReady ? await productRows(false) : [];
    const site = String(process.env.SITE_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
    const xml = ['<?xml version="1.0" encoding="UTF-8"?>', '<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0"><channel>', '<title>Ramat Essence Luxe</title>', `<link>${site}</link>`];
    for (const product of products) xml.push(`<item><g:id>${escapeXml(product.id)}</g:id><g:title>${escapeXml(product.name)}</g:title><g:description>${escapeXml(product.description)}</g:description><g:link>${escapeXml(`${site}/product.html?id=${encodeURIComponent(product.slug)}`)}</g:link><g:image_link>${escapeXml(product.image_url)}</g:image_link><g:price>${(Number(product.price_kobo) / 100).toFixed(2)} NGN</g:price><g:availability>${Number(product.stock_qty) > 0 ? 'in_stock' : 'out_of_stock'}</g:availability><g:brand>${escapeXml(product.brand)}</g:brand><g:condition>new</g:condition></item>`);
    xml.push('</channel></rss>'); res.type('application/xml').send(xml.join(''));
  } catch (error) { errorResponse(res, error, 503); }
});

function escapeXml(value) { return String(value ?? '').replace(/[<>&'\"]/g, char => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[char])); }

// Never expose server code, migrations, environment files or deployment metadata through static hosting.
app.use((req, res, next) => {
  const blocked = ['/server', '/db', '/node_modules', '/.git', '/.env', '/package', '/render.yaml', '/README', '/DEPLOYMENT'];
  if (blocked.some(prefix => req.path === prefix || req.path.startsWith(`${prefix}/`))) return res.status(404).end();
  next();
});
app.use(express.static(ROOT, { dotfiles: 'deny', index: 'index.html', setHeaders: (res, filePath) => {
  if (filePath.includes(`${path.sep}assets${path.sep}`)) res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  else if (filePath.endsWith('.html')) res.setHeader('Cache-Control', 'no-cache');
} }));
app.use('/api', (_req, res) => res.status(404).json({ error: 'API route not found.' }));

async function start() {
  try {
    databaseReady = await migrate();
    await ensureAdmin();
    if (IS_PRODUCTION && !databaseReady) throw new Error('DATABASE_URL is required in production.');
    app.listen(PORT, '0.0.0.0', () => console.log(`Ramat Essence Luxe Render service listening on 0.0.0.0:${PORT}`));
  } catch (error) {
    console.error('Server startup failed:', error);
    process.exit(1);
  }
}

if (require.main === module) start();
module.exports = { app, start };
