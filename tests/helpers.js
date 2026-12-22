const fs = require('fs');
const os = require('os');
const path = require('path');
const bcrypt = require('bcryptjs');
const sharp = require('sharp');
const { createAppContext } = require('../server/app');

const TEST_ADMIN_EMAIL = 'test-admin@rel-local.test';
const TEST_ADMIN_PASSWORD = 'TestAdminPass123!';

function makeFixtureDist() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rel-test-dist-'));
  fs.mkdirSync(path.join(dir, 'assets'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'assets', 'bundle-test.js'), 'window.__relTestAsset = true;');
  fs.writeFileSync(
    path.join(dir, 'index.html'),
    [
      '<!doctype html><html lang="en"><head><meta charset="utf-8">',
      '<title>Default Store Title</title>',
      '<meta name="description" content="Default description">',
      '<meta property="og:title" content="Default OG">',
      '<meta property="og:description" content="Default OG desc">',
      '<meta property="og:url" content="http://placeholder/">',
      '<meta property="og:image" content="http://placeholder/img.jpg">',
      '<meta name="twitter:title" content="Default TW">',
      '<meta name="twitter:image" content="http://placeholder/img.jpg">',
      '<link rel="canonical" href="http://placeholder/">',
      '</head><body><div id="root"></div><script type="module" src="/assets/bundle-test.js"></script></body></html>',
    ].join('')
  );
  fs.writeFileSync(
    path.join(dir, 'admin.html'),
    '<!doctype html><html><head><meta charset="utf-8"><meta name="robots" content="noindex, nofollow, noarchive"><title>Admin Studio</title></head><body><div id="admin-root"></div></body></html>'
  );
  return dir;
}

async function startTestApp(extraOptions = {}) {
  const staticDir = makeFixtureDist();
  const ctx = await createAppContext({
    forcePglite: true,
    dataDir: null,
    isProduction: false,
    disableRateLimit: true,
    staticDir,
    ...extraOptions,
  });

  // Guarantee a deterministic admin user regardless of ambient env variables.
  const hash = bcrypt.hashSync(TEST_ADMIN_PASSWORD, 10);
  await ctx.db.query(
    `INSERT INTO app_users(email, password_hash, role, full_name)
     VALUES ($1, $2, 'admin', 'Test Admin')
     ON CONFLICT (email) DO UPDATE SET password_hash = $2, role = 'admin'`,
    [TEST_ADMIN_EMAIL, hash]
  );

  const server = await new Promise((resolve, reject) => {
    const s = ctx.app.listen(0, '127.0.0.1', () => resolve(s));
    s.on('error', reject);
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  const request = async (method, p, body, opts = {}) => {
    const headers = { ...(opts.headers || {}) };
    if (body !== undefined && !(body instanceof Buffer)) headers['Content-Type'] = 'application/json';
    if (opts.token) headers.Authorization = `Bearer ${opts.token}`;
    const res = await fetch(`${baseUrl}${p}`, {
      method,
      headers,
      body: body === undefined ? undefined : (body instanceof Buffer ? body : JSON.stringify(body)),
      redirect: opts.redirect || 'follow',
    });
    return res;
  };

  const adminLogin = await request('POST', '/api/auth/login', { email: TEST_ADMIN_EMAIL, password: TEST_ADMIN_PASSWORD });
  const adminData = await adminLogin.json();
  if (!adminLogin.ok) throw new Error('Failed to login test admin: ' + JSON.stringify(adminData));
  const adminToken = adminData.access_token;

  const adminApi = (method, p, body, opts) => request(method, p, body, { ...opts, token: adminToken });

  const createProduct = async (overrides = {}) => {
    const stamp = Math.random().toString(36).slice(2, 9);
    const variants = overrides.variants || [
      { size: '50ml', priceNgn: 35000, stock: 10 },
      { size: '100ml', priceNgn: 58000, stock: 5 },
    ];
    const payload = {
      name: overrides.name || `Test Extrait ${stamp}`,
      sku: overrides.sku || `SKU-${stamp.toUpperCase()}`,
      slug: overrides.slug || `test-extrait-${stamp}`,
      category: 'Eau de Parfum',
      scentFamily: 'Oud & Woody',
      gender: 'Unisex',
      defaultSize: overrides.defaultSize || variants[0].size,
      variants,
      imageUrl: overrides.imageUrl || '/assets/aistudio/1797718007222_d58ce427.jpg',
      shortDescription: 'Test concentrated extrait for automated suite.',
      description: 'A rich blend made purely for integration tests.',
      priceNgn: variants[0].priceNgn,
      active: true,
      ...overrides.bodyExtra,
    };
    const r = await adminApi('POST', '/api/admin/products', payload);
    const j = await r.json();
    if (r.status !== 201) throw new Error('createProduct failed: ' + JSON.stringify(j));
    return j.product;
  };

  const checkoutBody = (items, overrides = {}) => ({
    items,
    customerName: 'Ada Okafor',
    customerEmail: overrides.customerEmail || `buyer-${Math.random().toString(36).slice(2, 8)}@example.test`,
    customerPhone: '08030000000',
    deliveryAddress: '14 Test Street, Off Admiralty Way',
    city: 'Lagos',
    deliveryZoneId: 'lagos',
    paymentMethod: 'whatsapp',
    ...overrides,
  });

  const getVariantStock = async (productId, size) => {
    const r = await ctx.db.query('SELECT stock_qty FROM product_variants WHERE product_id = $1 AND size = $2', [productId, size]);
    return r.rowCount ? Number(r.rows[0].stock_qty) : null;
  };

  const close = async () => {
    await new Promise((resolve) => server.close(resolve));
    await ctx.db.close();
    try { fs.rmSync(staticDir, { recursive: true, force: true }); } catch (_) { /* ignore */ }
  };

  return { ctx, baseUrl, request, adminApi, adminToken, createProduct, checkoutBody, getVariantStock, close };
}

async function makePngDataUrl(rgb = { r: 180, g: 60, b: 90 }) {
  const buf = await sharp({ create: { width: 140, height: 100, channels: 3, background: rgb } }).png().toBuffer();
  return `data:image/png;base64,${buf.toString('base64')}`;
}

module.exports = { startTestApp, makePngDataUrl, TEST_ADMIN_EMAIL, TEST_ADMIN_PASSWORD };
