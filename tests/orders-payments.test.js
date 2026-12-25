const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startTestApp, makePngDataUrl } = require('./helpers');

describe('Checkout, stock atomicity, settings fees & bank-transfer verification', { concurrency: false }, () => {
  let app;

  before(async () => {
    app = await startTestApp();
  });

  after(async () => {
    if (app) await app.close();
  });

  it('serves products from PostgreSQL where priceNgn matches defaultSize variant and reviews start at 0', async () => {
    const res = await app.request('GET', '/api/products');
    assert.equal(res.status, 200);
    const list = await res.json();
    assert.ok(Array.isArray(list) && list.length > 0, 'Expected non-empty products array from DB');
    for (const p of list) {
      assert.ok(Array.isArray(p.variants) && p.variants.length > 0);
      const dv = p.variants.find((v) => v.size === p.defaultSize) || p.variants[0];
      assert.equal(p.priceNgn, dv.priceNgn, `${p.slug} priceNgn must match defaultSize price`);
    }
    const prod = await app.createProduct();
    const pr = await app.request('GET', `/api/products/${prod.slug}/reviews`);
    assert.equal(pr.status, 200);
    const pj = await pr.json();
    assert.equal(pj.summary.count, 0, 'New product starts with 0 reviews');
    assert.ok(!pj.reviews.length);
  });

  it('computes prices and zone delivery fees server-side (ignoring client price/total spoofing)', async () => {
    const prod = await app.createProduct({ variants: [{ size: '50ml', priceNgn: 20000, stock: 10 }], defaultSize: '50ml' });
    const body = app.checkoutBody(
      [{ productId: prod.id, size: '50ml', quantity: 2, priceNgn: 1, lineTotalNgn: 2 }],
      {
        paymentMethod: 'whatsapp',
        deliveryZoneId: 'lagos',
        subtotalNgn: 2,
        totalNgn: 5,
        deliveryFeeNgn: 1,
      }
    );
    const r = await app.request('POST', '/api/checkout', body);
    assert.equal(r.status, 201);
    const j = await r.json();
    assert.equal(j.order.subtotalNgn, 40000, 'Subtotal uses DB variant price (below ₦120,000 free-delivery threshold)');
    assert.equal(j.order.deliveryFeeNgn, 4500, 'Delivery fee uses settings lagos zone (4500)');
    assert.equal(j.order.totalNgn, 44500, 'Total = server subtotal + server delivery fee');
    assert.ok(j.whatsappUrl && j.whatsappUrl.startsWith('https://wa.me/2349066197997?text='), 'WhatsApp URL points to configured WhatsApp number');
    assert.ok(j.checkoutToken, 'Returns checkout token for guest tracking');
    assert.equal(await app.getVariantStock(prod.id, '50ml'), 8, 'Stock decremented atomically on placement');
  });

  it('rejects overselling with 409 and never allows negative stock under concurrent requests', async () => {
    const prod = await app.createProduct({ variants: [{ size: '30ml', priceNgn: 22000, stock: 1 }], defaultSize: '30ml' });

    const mk = () => app.request('POST', '/api/checkout', app.checkoutBody([{ productId: prod.id, size: '30ml', quantity: 1 }], { paymentMethod: 'whatsapp' }));
    const results = await Promise.all([mk(), mk(), mk()]);
    const statuses = results.map((r) => r.status).sort();
    assert.deepEqual(statuses, [201, 409, 409], 'Exactly one of three concurrent buys of 1-stock item succeeds');
    assert.equal(await app.getVariantStock(prod.id, '30ml'), 0, 'Stock ends at 0, never negative');

    const r2 = await app.request('POST', '/api/checkout', app.checkoutBody([{ productId: prod.id, size: '30ml', quantity: 1 }], { paymentMethod: 'whatsapp' }));
    assert.equal(r2.status, 409, 'Out-of-stock order returns 409');
  });

  it('restores stock exactly once on cancellation (and not again on repeated cancel/refund)', async () => {
    const prod = await app.createProduct({ variants: [{ size: '50ml', priceNgn: 30000, stock: 4 }], defaultSize: '50ml' });
    const cr = await app.request('POST', '/api/checkout', app.checkoutBody([{ productId: prod.id, size: '50ml', quantity: 3 }], { paymentMethod: 'whatsapp' }));
    assert.equal(cr.status, 201);
    const order = (await cr.json()).order;
    assert.equal(await app.getVariantStock(prod.id, '50ml'), 1);

    const c1 = await app.adminApi('PATCH', `/api/admin/orders/${order.id}`, { orderStatus: 'cancelled' });
    assert.equal(c1.status, 200);
    const j1 = await c1.json();
    assert.equal(j1.order.orderStatus, 'cancelled');
    assert.equal(await app.getVariantStock(prod.id, '50ml'), 4, 'Stock restored to original 4');

    const c2 = await app.adminApi('PATCH', `/api/admin/orders/${order.id}`, { orderStatus: 'cancelled' });
    assert.equal(c2.status, 200);
    assert.equal(await app.getVariantStock(prod.id, '50ml'), 4, 'Stock NOT restored twice on repeat cancel');

    const r1 = await app.adminApi('PATCH', `/api/admin/orders/${order.id}`, { paymentStatus: 'refunded' });
    assert.equal(r1.status, 200);
    assert.equal(await app.getVariantStock(prod.id, '50ml'), 4, 'Refund after cancel does not double-restock');
  });

  it('gates bank transfer on settings, stores receipt WebP privately, verifies payment once, and auto-creates an invoice', async () => {
    // Initially bank details empty in seed.
    let cfg = await (await app.request('GET', '/api/config')).json();
    assert.equal(cfg.integrations.bankTransferEnabled, false, 'Bank transfer disabled when account fields blank');

    const prod = await app.createProduct({ variants: [{ size: '50ml', priceNgn: 28000, stock: 5 }], defaultSize: '50ml' });
    const rejected = await app.request('POST', '/api/checkout', app.checkoutBody([{ productId: prod.id, size: '50ml', quantity: 1 }], { paymentMethod: 'bank_transfer' }));
    assert.equal(rejected.status, 400, 'Bank checkout rejected until bank details configured');

    // Update bank details in admin settings (dummy test digits only, never a real bank account).
    const put = await app.adminApi('PUT', '/api/admin/settings', {
      payments: { bankName: 'Test Sandbox Bank', accountName: 'REL Test Account', accountNumber: '0000000001' },
    });
    assert.equal(put.status, 200);
    cfg = await (await app.request('GET', '/api/config')).json();
    assert.equal(cfg.integrations.bankTransferEnabled, true);
    assert.equal(cfg.payments.bankName, 'Test Sandbox Bank');
    assert.equal(cfg.payments.accountNumber, '0000000001');

    // Place guest bank_transfer order
    const co = await app.request('POST', '/api/checkout', app.checkoutBody([{ productId: prod.id, size: '50ml', quantity: 2 }], { paymentMethod: 'bank_transfer', deliveryZoneId: 'lagos' }));
    assert.equal(co.status, 201);
    const { order, checkoutToken } = await co.json();
    assert.equal(order.paymentStatus, 'pending');
    assert.equal(await app.getVariantStock(prod.id, '50ml'), 3, 'Stock deducted once when order placed');

    // Guest tracks order with token
    const track = await app.request('GET', `/api/orders?order=${encodeURIComponent(order.orderNumber)}&token=${encodeURIComponent(checkoutToken)}`);
    assert.equal(track.status, 200);

    // A customer receipt must not be issued before payment is confirmed.
    const earlyReceipt = await app.request('GET', `/api/orders/${order.orderNumber}/receipt-document?token=${encodeURIComponent(checkoutToken)}`);
    assert.equal(earlyReceipt.status, 409);

    // Upload receipt image
    const data = await makePngDataUrl({ r: 30, g: 140, b: 90 });
    const up = await app.request('POST', `/api/orders/${order.orderNumber}/receipt`, { data, filename: 'transfer-proof.png', token: checkoutToken });
    assert.equal(up.status, 201);
    const upj = await up.json();
    assert.equal(upj.order.paymentStatus, 'awaiting_verification');
    const receiptId = upj.receiptId;
    assert.ok(receiptId);

    // Receipt privacy: NOT on public /media/:id, and admin media endpoint requires admin auth
    const pubMedia = await app.request('GET', `/media/${receiptId}`);
    assert.equal(pubMedia.status, 404, 'Receipt BYTEA is not exposed on public product media route');

    const noAuthAdminMedia = await app.request('GET', `/api/admin/media/${receiptId}`);
    assert.ok([401, 403].includes(noAuthAdminMedia.status), 'Receipt endpoint blocks unauthenticated callers');

    const authMedia = await app.adminApi('GET', `/api/admin/media/${receiptId}`);
    assert.equal(authMedia.status, 200);
    assert.ok((authMedia.headers.get('content-type') || '').startsWith('image/webp'));
    const webpBytes = Buffer.from(await authMedia.arrayBuffer());
    assert.ok(webpBytes.length > 50, 'Receipt converted to WebP bytes');
    assert.equal(webpBytes.toString('ascii', 0, 4), 'RIFF');
    assert.equal(webpBytes.toString('ascii', 8, 12), 'WEBP');

    // Admin orders list shows receipt refs
    const listOrders = await (await app.adminApi('GET', '/api/admin/orders')).json();
    const found = listOrders.orders.find((o) => o.id === order.id);
    assert.ok(found && found.receipts && found.receipts.length >= 1, 'Admin orders list includes uploaded receipts');

    // Verify payment -> paid, auto invoice, no double stock deduction
    const verify = await app.adminApi('PATCH', `/api/admin/orders/${order.id}`, { paymentStatus: 'paid' });
    assert.equal(verify.status, 200);
    const vj = await verify.json();
    assert.equal(vj.order.paymentStatus, 'paid');
    assert.equal(await app.getVariantStock(prod.id, '50ml'), 3, 'Stock NOT deducted a second time on verification');

    const invList = await (await app.adminApi('GET', '/api/admin/invoices')).json();
    const inv = invList.invoices.find((i) => i.orderId === order.id);
    assert.ok(inv, 'Invoice auto-created when payment verified');
    assert.equal(inv.total, order.totalNgn);

    const printR = await app.adminApi('GET', `/api/admin/invoices/${inv.id}/print`);
    assert.equal(printR.status, 200);
    assert.match(printR.headers.get('content-type') || '', /text\/html/);
    const html = await printR.text();
    assert.ok(html.includes(inv.invoiceNumber));

    const paidReceipt = await app.request('GET', `/api/orders/${order.orderNumber}/receipt-document?token=${encodeURIComponent(checkoutToken)}`);
    assert.equal(paidReceipt.status, 200);
    const receiptDoc = await paidReceipt.json();
    assert.match(receiptDoc.html, /Payment received\. Thank you\./);
    assert.match(receiptDoc.html, /receipt-paid-stamp/);
    assert.doesNotMatch(receiptDoc.html, /invoice-payment-note/);

    // Custom manual invoice works too
    const manualInv = await app.adminApi('POST', '/api/admin/invoices', {
      customerName: 'Corporate Client Ltd',
      customerEmail: 'client@example.test',
      shippingNgn: 3000,
      notes: 'Wholesale sample invoice',
      items: [{ name: 'Discovery Bundle', size: '10ml', quantity: 2, unitPriceNgn: 15000 }],
    });
    assert.equal(manualInv.status, 201);
    const mi = (await manualInv.json()).invoice;
    assert.equal(mi.total, 33000);
  });
});
