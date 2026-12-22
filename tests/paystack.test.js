const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { startTestApp } = require('./helpers');

const SECRET = 'sk_test_51ramat_test_secret_key_for_hmac_checking_9876543210';

describe('Paystack gating, amount/currency checks, HMAC webhook & idempotency', { concurrency: false }, () => {
  let app;
  // Mutable mock behavior controlled per test.
  let mockVerifyData = { status: 'success', amount: 0, currency: 'NGN' };
  let lastInitBody = null;
  let lastAuthHeader = null;

  const paystackFetch = async (url, init = {}) => {
    lastAuthHeader = (init.headers && (init.headers.Authorization || init.headers.authorization)) || null;
    if (url.endsWith('/transaction/initialize')) {
      lastInitBody = JSON.parse(init.body);
      return new Response(JSON.stringify({
        status: true,
        message: 'Authorization URL created',
        data: {
          authorization_url: `https://checkout.paystack.com/test-${lastInitBody.reference}`,
          access_code: 'access_' + lastInitBody.reference,
          reference: lastInitBody.reference,
        },
      }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    if (url.includes('/transaction/verify/')) {
      return new Response(JSON.stringify({ status: true, message: 'Verification successful', data: mockVerifyData }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    return new Response(JSON.stringify({ status: false, message: 'Unknown mock endpoint' }), { status: 404 });
  };

  before(async () => {
    app = await startTestApp({ paystackSecretKey: SECRET, paystackFetch });
    // Public key only enabled after setting it in admin settings.
  });

  after(async () => {
    if (app) await app.close();
  });

  it('keeps Paystack hidden & rejected until public key AND secret key exist, then initializes server-side amount', async () => {
    const prod = await app.createProduct({ variants: [{ size: '50ml', priceNgn: 20000, stock: 10 }], defaultSize: '50ml' });

    // Secret key set via options, but public key still blank -> disabled
    let cfg = await (await app.request('GET', '/api/config')).json();
    assert.equal(cfg.integrations.paystackEnabled, false);

    const rejected = await app.request('POST', '/api/checkout', app.checkoutBody(
      [{ productId: prod.id, size: '50ml', quantity: 1 }],
      { paymentMethod: 'paystack' }
    ));
    assert.equal(rejected.status, 400, 'Paystack rejected while public key missing');

    // Enable with public key in settings
    const put = await app.adminApi('PUT', '/api/admin/settings', { payments: { paystackPublicKey: 'pk_test_1234567890abcdef' } });
    assert.equal(put.status, 200);
    cfg = await (await app.request('GET', '/api/config')).json();
    assert.equal(cfg.integrations.paystackEnabled, true);

    // Initialize checkout
    const co = await app.request('POST', '/api/checkout', app.checkoutBody(
      [{ productId: prod.id, size: '50ml', quantity: 2 }],
      { paymentMethod: 'paystack', deliveryZoneId: 'lagos', totalNgn: 1 }
    ));
    assert.equal(co.status, 201);
    const j = await co.json();
    const expectedSubtotal = 2 * 20000; // ₦40,000 — below ₦120,000 free-delivery threshold, so Lagos ₦4,500 applies
    const expectedTotalKobo = (expectedSubtotal + 4500) * 100;
    assert.ok(j.authorizationUrl.startsWith('https://checkout.paystack.com/'));
    assert.equal(lastInitBody.amount, expectedTotalKobo, 'Paystack initialized with server-computed total in kobo, not client value');
    assert.equal(lastInitBody.currency, 'NGN');
    assert.equal(lastAuthHeader, `Bearer ${SECRET}`);
    assert.equal(j.order.paymentStatus, 'pending');
    assert.equal(await app.getVariantStock(prod.id, '50ml'), 8, 'Stock reserved once at order creation');

    // Wrong amount from Paystack verification response -> rejected
    mockVerifyData = { status: 'success', amount: 1000, currency: 'NGN' };
    const wrongAmt = await app.request('POST', '/api/payments/paystack/verify', { reference: j.order.orderNumber, token: j.checkoutToken });
    assert.equal(wrongAmt.status, 400, 'Underpaid transaction rejected');
    assert.equal((await app.adminApi('GET', `/api/admin/orders/${j.order.id}`).then((r) => r.json())).order.paymentStatus, 'pending');

    // Wrong currency -> rejected
    mockVerifyData = { status: 'success', amount: expectedTotalKobo, currency: 'USD' };
    const wrongCur = await app.request('POST', '/api/payments/paystack/verify', { reference: j.order.orderNumber, token: j.checkoutToken });
    assert.equal(wrongCur.status, 400, 'Non-NGN currency rejected');

    // Exact match -> paid once; repeat verify is idempotent (no double stock deduction)
    mockVerifyData = { status: 'success', amount: expectedTotalKobo, currency: 'NGN' };
    const ok1 = await app.request('POST', '/api/payments/paystack/verify', { reference: j.order.orderNumber, token: j.checkoutToken });
    assert.equal(ok1.status, 200);
    assert.equal((await ok1.json()).order.paymentStatus, 'paid');
    assert.equal(await app.getVariantStock(prod.id, '50ml'), 8);

    const ok2 = await app.request('POST', '/api/payments/paystack/verify', { reference: j.order.orderNumber, token: j.checkoutToken });
    assert.equal(ok2.status, 200);
    const ok2j = await ok2.json();
    assert.equal(ok2j.alreadyPaid, true);
    assert.equal(await app.getVariantStock(prod.id, '50ml'), 8);
  });

  it('verifies webhook HMAC signature, currency & amount before marking paid idempotently', async () => {
    const prod = await app.createProduct({ variants: [{ size: '50ml', priceNgn: 40000, stock: 6 }], defaultSize: '50ml' });
    const co = await app.request('POST', '/api/checkout', app.checkoutBody(
      [{ productId: prod.id, size: '50ml', quantity: 1 }],
      { paymentMethod: 'paystack', deliveryZoneId: 'lagos' }
    ));
    assert.equal(co.status, 201);
    const { order } = await co.json();
    assert.equal(await app.getVariantStock(prod.id, '50ml'), 5);

    const payload = {
      event: 'charge.success',
      data: {
        reference: order.orderNumber,
        amount: (40000 + 4500) * 100, // subtotal + lagos fee (4500) in kobo (₦40,000 is below the ₦120,000 free-delivery threshold)
        currency: 'NGN',
      },
    };
    const rawBody = JSON.stringify(payload);
    const validSig = crypto.createHmac('sha512', SECRET).update(rawBody).digest('hex');

    // 1) Invalid signature -> 401, order untouched
    const bad = await fetch(`${app.baseUrl}/api/payments/paystack/webhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-paystack-signature': 'deadbeef' },
      body: rawBody,
    });
    assert.equal(bad.status, 401);
    assert.equal(await app.getVariantStock(prod.id, '50ml'), 5);

    // 2) Valid signature but wrong amount -> NOT marked paid
    const wrongPayload = JSON.stringify({ ...payload, data: { ...payload.data, amount: 100 } });
    const wrong = await fetch(`${app.baseUrl}/api/payments/paystack/webhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-paystack-signature': crypto.createHmac('sha512', SECRET).update(wrongPayload).digest('hex') },
      body: wrongPayload,
    });
    assert.equal(wrong.status, 200);
    const detAfterWrong = await (await app.adminApi('GET', `/api/admin/orders/${order.id}`)).json();
    assert.equal(detAfterWrong.order.paymentStatus, 'pending');

    // 3) Valid signature + correct amount -> marks paid
    const good = await fetch(`${app.baseUrl}/api/payments/paystack/webhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-paystack-signature': validSig },
      body: rawBody,
    });
    assert.equal(good.status, 200);
    const det = await (await app.adminApi('GET', `/api/admin/orders/${order.id}`)).json();
    assert.equal(det.order.paymentStatus, 'paid');
    assert.equal(await app.getVariantStock(prod.id, '50ml'), 5);

    // 4) Replay webhook -> still paid once, stock unchanged
    const replay = await fetch(`${app.baseUrl}/api/payments/paystack/webhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-paystack-signature': validSig },
      body: rawBody,
    });
    assert.equal(replay.status, 200);
    assert.equal(await app.getVariantStock(prod.id, '50ml'), 5);
  });
});
