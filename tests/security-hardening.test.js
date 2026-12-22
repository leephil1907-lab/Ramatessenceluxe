const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { startTestApp, makePngDataUrl } = require('./helpers');

function b64url(obj) {
  return Buffer.from(typeof obj === 'string' ? obj : JSON.stringify(obj)).toString('base64url');
}

describe('Google dorking defense, robots/noindex, secret-file probes & security headers', { concurrency: false }, () => {
  it('blocks .git/.env/SQL/source probes with real 404s and never serves repo data', async () => {
    const app = await startTestApp();
    try {
      const probes = [
        '/.git/config',
        '/.git/HEAD',
        '/.git/index',
        '/.env',
        '/.env.local',
        '/.ssh/id_rsa',
        '/db/migrations/001_initial.sql',
        '/server/app.js',
        '/server/db.js',
        '/package.json',
        '/package-lock.json',
        '/dump.sql',
        '/backup.bak',
        '/private.log',
        '/node_modules/express/package.json',
        '/%2e%2e/.env',
        '/db%2fmigrations%2f001_initial.sql',
      ];
      for (const p of probes) {
        const res = await app.request('GET', p, undefined, { redirect: 'manual' });
        assert.equal(res.status, 404, `${p} must return real 404 (got ${res.status})`);
        const body = await res.text();
        assert.ok(!/<!doctype html/i.test(body), `${p} must not serve SPA HTML`);
        for (const secretWord of ['DATABASE_URL', 'CREATE TABLE', 'password_hash', "require('express')"]) {
          assert.ok(!body.includes(secretWord), `${p} must not leak "${secretWord}"`);
        }
      }
    } finally {
      await app.close();
    }
  });

  it('serves clean robots.txt + clean sitemap.xml and adds noindex headers/meta on API, admin & order pages', async () => {
    const app = await startTestApp();
    try {
      const robots = await app.request('GET', '/robots.txt');
      assert.equal(robots.status, 200);
      assert.ok((robots.headers.get('content-type') || '').includes('text/plain'));
      const rTxt = await robots.text();
      for (const rule of ['Disallow: /admin', 'Disallow: /api/', 'Disallow: /order-success', 'Disallow: /track-order', 'Sitemap:']) {
        assert.ok(rTxt.includes(rule), `robots.txt contains "${rule}"`);
      }

      const sitemap = await (await app.request('GET', '/sitemap.xml')).text();
      for (const bad of ['/admin', 'order-success', 'track-order', 'token=', '.git']) {
        assert.ok(!sitemap.includes(bad), `sitemap.xml must never contain ${bad}`);
      }

      for (const p of ['/api/config', '/api/products', '/api/does-not-exist-123']) {
        const r = await app.request('GET', p);
        assert.ok((r.headers.get('x-robots-tag') || '').includes('noindex'), `${p} sends X-Robots-Tag noindex`);
      }

      for (const p of ['/order-success?order=REL-20260101-AAAA&token=SECRET-TOKEN-XYZ', '/track-order', '/checkout']) {
        const r = await app.request('GET', p);
        assert.equal(r.status, 200);
        assert.ok((r.headers.get('x-robots-tag') || '').includes('noindex'), `${p} sends X-Robots-Tag noindex`);
        const html = await r.text();
        assert.ok(/<meta name="robots" content="noindex, nofollow, noarchive"\s*\/?>/.test(html), `${p} HTML has noindex meta`);
        assert.ok(!html.includes('SECRET-TOKEN-XYZ'), 'Token query params must never be echoed into HTML canonical/meta tags');
      }

      // Non-existent URLs return real HTTP 404 (stops Google dork soft-404 indexing) while still
      // serving the storefront shell so human browsers render the styled 404 page with 'Error 404'.
      for (const fake of ['/wp-admin', '/phpmyadmin', '/admin-login', '/product/slug-that-never-existed-xyz789', '/blog/nonexistent-post-xyz789']) {
        const r = await app.request('GET', fake);
        assert.equal(r.status, 404, `${fake} returns HTTP 404`);
        assert.ok((r.headers.get('x-robots-tag') || '').includes('noindex'));
        const html = await r.text();
        assert.ok(html.includes('id="root"'), `${fake} still serves shell so browser can show friendly 404 page`);
        assert.ok(html.includes('noindex'));
      }
      // Real catalog pages still return 200
      for (const real of ['/', '/shop', '/about', '/reviews', '/contact']) {
        assert.equal((await app.request('GET', real)).status, 200, `${real} stays HTTP 200`);
      }

      // Sensitive APIs are never cached in browser caches
      for (const apiP of ['/api/admin/settings', '/api/auth/me', '/api/orders?order=X']) {
        const r = await app.request('GET', apiP);
        assert.ok((r.headers.get('cache-control') || '').includes('no-store'), `${apiP} sends Cache-Control no-store`);
      }

      const adm = await app.request('GET', '/admin');
      assert.ok((adm.headers.get('x-robots-tag') || '').includes('noindex'));

      const home = await app.request('GET', '/');
      assert.equal(home.headers.get('x-powered-by'), null, 'x-powered-by disabled');
      assert.equal(home.headers.get('x-content-type-options'), 'nosniff');
      assert.ok(home.headers.get('strict-transport-security'));
      assert.ok(home.headers.get('permissions-policy'));
      const csp = home.headers.get('content-security-policy') || '';
      assert.ok(csp.includes("object-src 'none'"));
      assert.ok(csp.includes("script-src 'self'"));
    } finally {
      await app.close();
    }
  });
});

describe('Authentication hardening (no role escalation, JWT forgery blocked, admin RBAC)', { concurrency: false }, () => {
  it('ignores role=admin in signup/profile, rejects alg:none and forged JWTs, enforces admin RBAC', async () => {
    const app = await startTestApp();
    try {
      const mail = `attacker-${Date.now()}@example.test`;
      const su = await app.request('POST', '/api/auth/signup', {
        email: mail,
        password: 'StrongPass!2026',
        fullName: 'Normal Customer',
        role: 'admin',
        isAdmin: true,
      });
      assert.equal(su.status, 201);
      const suj = await su.json();
      assert.equal(suj.user.role, 'customer', 'Signup always creates customer role');
      const custToken = suj.access_token || suj.token;
      assert.ok(custToken);

      for (const path of ['/api/admin/settings', '/api/admin/orders', '/api/admin/email-logs']) {
        assert.equal((await app.request('GET', path)).status, 401, `Anonymous ${path} is 401`);
        assert.equal((await app.request('GET', path, undefined, { token: custToken })).status, 403, `Customer token on ${path} is 403`);
      }

      const patch = await app.request('PATCH', '/api/auth/me', { role: 'admin', fullName: 'Still Customer' }, { token: custToken });
      assert.equal(patch.status, 200);
      assert.equal((await patch.json()).user.role, 'customer');

      // alg: none token forging an admin claim
      const noneJwt = `${b64url({ alg: 'none', typ: 'JWT' })}.${b64url({ sub: suj.user.id, role: 'admin', exp: Math.floor(Date.now() / 1000) + 3600, iss: 'ramat-essence-luxe' })}.`;
      assert.equal((await app.request('GET', '/api/admin/settings', undefined, { token: noneJwt })).status, 401);

      // Signed with attacker-chosen secret
      const head = b64url({ alg: 'HS256', typ: 'JWT' });
      const pay = b64url({ sub: suj.user.id, role: 'admin', exp: Math.floor(Date.now() / 1000) + 3600, iss: 'ramat-essence-luxe' });
      const forged = `${head}.${pay}.${crypto.createHmac('sha256', 'attacker-secret').update(`${head}.${pay}`).digest('base64url')}`;
      assert.equal((await app.request('GET', '/api/admin/settings', undefined, { token: forged })).status, 401);

      // Public config must never expose private keys, DB URLs or secrets
      const cfgText = await (await app.request('GET', '/api/config')).text();
      for (const secretKey of ['paystackSecretKey', 'RESEND_API_KEY', 'jwtSecret', 'postgres://']) {
        assert.ok(!cfgText.includes(secretKey), `/api/config never exposes ${secretKey}`);
      }
      const cfg = JSON.parse(cfgText);
      assert.equal(cfg.contact.email, 'ramatluxeessence44@gmail.com');
      assert.ok(!cfg.contact.secondaryEmail);
    } finally {
      await app.close();
    }
  });
});

describe('Order slip privacy, IDOR protection & payment stamp honesty', { concurrency: false }, () => {
  it('prevents cross-order slip photo access, keeps docs private and marks PAID on both receipt & invoice only after confirmation', async () => {
    const app = await startTestApp();
    try {
      const prod = await app.createProduct({ variants: [{ size: '50ml', priceNgn: 35000, stock: 20 }], defaultSize: '50ml' });
      const coA = await app.request('POST', '/api/checkout', app.checkoutBody([{ productId: prod.id, size: '50ml', quantity: 1 }], { customerEmail: 'buyer-a@example.test' }));
      const coB = await app.request('POST', '/api/checkout', app.checkoutBody([{ productId: prod.id, size: '50ml', quantity: 1 }], { customerEmail: 'buyer-b@example.test' }));
      assert.equal(coA.status, 201);
      assert.equal(coB.status, 201);
      const ja = await coA.json();
      const jb = await coB.json();

      const slipData = await makePngDataUrl({ r: 190, g: 40, b: 90 });
      const upB = await app.request('POST', `/api/orders/${jb.order.orderNumber}/receipt`, { token: jb.checkoutToken, data: slipData, filename: 'b-slip.png' });
      assert.equal(upB.status, 201);
      const slipB = (await upB.json()).receiptId;
      assert.ok(slipB);

      // Order B owner can view own slip via its own order route
      assert.equal((await app.request('GET', `/api/orders/${jb.order.orderNumber}/receipts/${slipB}?token=${jb.checkoutToken}`)).status, 200);

      // Order A token must NOT be able to fetch Order B's slip via B's slipId!
      const crossIdor = await app.request('GET', `/api/orders/${ja.order.orderNumber}/receipts/${slipB}?token=${ja.checkoutToken}`);
      assert.equal(crossIdor.status, 404, 'Cross-order slip IDOR blocked (404)');

      // No token cannot view slip
      assert.equal((await app.request('GET', `/api/orders/${jb.order.orderNumber}/receipts/${slipB}`)).status, 403);

      // Public media route never serves receipt slips
      assert.equal((await app.request('GET', `/media/${slipB}`)).status, 404);

      // Customer invoice also carries AWAITING PAYMENT stamp before confirmation (and not PAID)
      const invPre = await (await app.request('GET', `/api/orders/${jb.order.orderNumber}/invoice-document?token=${jb.checkoutToken}`)).json();
      assert.ok(invPre.html.includes('AWAITING PAYMENT'));
      assert.ok(!invPre.html.includes('>PAID<'));

      // Non-admin customer token cannot use admin receipt-doc route
      assert.equal((await app.request('GET', `/api/admin/orders/${jb.order.id}/receipt-document`)).status, 401);

      await app.adminApi('PATCH', `/api/admin/orders/${jb.order.id}`, { paymentStatus: 'paid' });
      const invPaid = await (await app.request('GET', `/api/orders/${jb.order.orderNumber}/invoice-document?token=${jb.checkoutToken}`)).json();
      assert.ok(invPaid.html.includes('>PAID<'), 'Invoice shows PAID stamp after live payment confirmation');
      const rPaid = await (await app.request('GET', `/api/orders/${jb.order.orderNumber}/receipt-document?token=${jb.checkoutToken}`)).json();
      assert.ok(rPaid.html.includes('>PAID<') && rPaid.html.includes('Paid in Full'));
    } finally {
      await app.close();
    }
  });
});

describe('XSS escaping, email preview non-execution & SQL/error detail masking', { concurrency: false }, () => {
  it('escapes HTML payloads in customer fields, preview emails and never leaks SQL internals on errors', async () => {
    const app = await startTestApp();
    try {
      const prod = await app.createProduct({ variants: [{ size: '50ml', priceNgn: 35000, stock: 20 }], defaultSize: '50ml' });
      const evilName = 'Ada <script>alert(1)</script><img src=x onerror=alert(2)>';
      const co = await app.request('POST', '/api/checkout', app.checkoutBody([{ productId: prod.id, size: '50ml', quantity: 1 }], { customerName: evilName }));
      assert.equal(co.status, 201);
      const { order, checkoutToken } = await co.json();

      for (const kind of ['receipt-document', 'invoice-document']) {
        const r = await app.request('GET', `/api/orders/${order.orderNumber}/${kind}?token=${checkoutToken}`);
        const html = (await r.json()).html;
        assert.ok(!html.includes('<script>alert(1)</script>'), `${kind} never emits raw script tag`);
        assert.ok(!html.includes('<img src=x'), `${kind} never emits injected img tag`);
        assert.ok(html.includes('&lt;script&gt;'), `${kind} HTML-escapes angle brackets`);
      }

      // Admin email live preview escapes script tags and never logs/sends
      const beforeLogs = (await (await app.adminApi('GET', '/api/admin/email-logs')).json()).logs.length;
      const prev = await app.adminApi('POST', '/api/admin/email/send', {
        preview: true,
        subject: 'Test <b>bold</b>',
        message: 'Hello <script>window.__xss=1</script> <img src="javascript:alert(1)">',
        templateKey: 'special_offer',
      });
      assert.equal(prev.status, 200);
      const pj = await prev.json();
      assert.ok(!pj.html.includes('<script>window.__xss=1</script>'));
      assert.ok(pj.html.includes('&lt;script&gt;'));
      assert.ok(pj.html.includes('http://') && pj.html.includes('medallion.png'));
      assert.ok(!pj.html.includes('<img src="/'));
      const afterLogs = (await (await app.adminApi('GET', '/api/admin/email-logs')).json()).logs.length;
      assert.equal(afterLogs, beforeLogs, 'Preview never writes to email_logs');

      // Malformed JSON returns clean 400 without stack traces
      const badJson = await fetch(`${app.baseUrl}/api/checkout`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{broken-json',
      });
      assert.equal(badJson.status, 400);
      const badText = await badJson.text();
      assert.ok(!/at\s+\w+\s*\(|SyntaxError:/.test(badText), 'Malformed JSON response has no stack trace');

      // Duplicate SKU returns clean 409 without SQL constraint/index names leaked
      const sku = `DUPLICATE-${Date.now().toString(36).toUpperCase()}`;
      await app.createProduct({ sku, variants: [{ size: '50ml', priceNgn: 30000, stock: 5 }], defaultSize: '50ml' });
      const dup = await app.adminApi('POST', '/api/admin/products', {
        name: 'Duplicate SKU Product', sku, category: 'Eau de Parfum', defaultSize: '50ml', variants: [{ size: '50ml', priceNgn: 30000, stock: 2 }], imageUrl: '/assets/a.png',
      });
      assert.equal(dup.status, 409);
      const dupErr = JSON.stringify(await dup.json());
      assert.ok(!dupErr.includes('products_sku_key') && !/duplicate key value/i.test(dupErr), 'Duplicate key error does not leak SQL constraint names');

      // SQL injection strings in query/slug/lookup never break queries or dump tables
      const sqliPaths = [
        `/api/products/${encodeURIComponent("' OR '1'='1")}`,
        `/api/products/${encodeURIComponent("'; DROP TABLE products; --")}`,
      ];
      for (const p of sqliPaths) {
        const r = await app.request('GET', p);
        assert.ok([200, 400, 404].includes(r.status), `${p} handled safely (${r.status})`);
        const t = await r.text();
        assert.ok(!/SQLITE|PGlite|relation .* does not exist|SQL syntax|Stack/i.test(t), 'No database internals in response');
      }
      const stillWorks = await app.request('GET', '/api/products');
      assert.equal(stillWorks.status, 200, 'products table still intact after SQLi attempts');
    } finally {
      await app.close();
    }
  });
});

describe('Rate limiting enabled against brute-force login attempts', { concurrency: false }, () => {
  it('throttles repeated wrong-password logins with 429 after configured limit', async () => {
    const app = await startTestApp({ disableRateLimit: false });
    try {
      let saw429 = false;
      for (let i = 0; i < 23; i++) {
        const r = await app.request('POST', '/api/auth/login', { email: 'brute-force-target@example.test', password: 'WrongPassword!' + i });
        if (r.status === 429) {
          saw429 = true;
          const j = await r.json();
          assert.ok(j.error && !/sql|database|postgres/i.test(j.error));
          break;
        }
      }
      assert.ok(saw429, 'Login brute force gets HTTP 429 rate-limited');
    } finally {
      await app.close();
    }
  });
});
