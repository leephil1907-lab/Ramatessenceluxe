const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { startTestApp, makePngDataUrl } = require('./helpers');

describe('Moderated reviews & verifiedPurchase integrity', { concurrency: false }, () => {
  it('keeps reviews pending/hidden until approval and grants verifiedPurchase only from matching paid orders', async () => {
    const app = await startTestApp();
    try {
      const prod = await app.createProduct();
      // Buyer makes a bank transfer order (not yet paid) for prod
      await app.adminApi('PUT', '/api/admin/settings', { payments: { bankName: 'Test Sandbox Bank', accountName: 'Test', accountNumber: '0000000002' } });
      const co = await app.request('POST', '/api/checkout', app.checkoutBody(
        [{ productId: prod.id, size: prod.defaultSize, quantity: 1 }],
        { paymentMethod: 'bank_transfer', customerEmail: 'unpaid-buyer@example.test' }
      ));
      assert.equal(co.status, 201);

      // Submit review from unpaid order's email -> starts pending
      const r1 = await app.request('POST', '/api/reviews', {
        productSlug: prod.slug,
        customerName: 'Chidinma U.',
        customerEmail: 'unpaid-buyer@example.test',
        rating: 5,
        title: 'Beautiful scent',
        body: 'Lasts really long on my skin all day!',
      });
      assert.equal(r1.status, 201);

      // Still pending -> NOT visible publicly, summary stays 0
      let pub = await (await app.request('GET', `/api/products/${prod.slug}/reviews`)).json();
      assert.equal(pub.reviews.length, 0, 'Pending review is not shown publicly');
      assert.equal(pub.summary.count, 0);

      // Admin sees it pending and approves it
      const adminRev = await (await app.adminApi('GET', '/api/admin/reviews')).json();
      const pendingRev = adminRev.reviews.find((r) => r.body.includes('Lasts really long'));
      assert.ok(pendingRev && pendingRev.status === 'pending');
      assert.equal(pendingRev.verifiedPurchase, false, 'Unpaid order does NOT mark review verified');

      const approve1 = await app.adminApi('PATCH', `/api/admin/reviews/${pendingRev.id}`, { status: 'approved' });
      assert.equal(approve1.status, 200);
      pub = await (await app.request('GET', `/api/products/${prod.slug}/reviews`)).json();
      assert.equal(pub.reviews.length, 1, 'Approved review now visible');
      assert.equal(pub.summary.count, 1);
      assert.equal(pub.reviews[0].verifiedPurchase, false);

      // Now complete payment for that buyer's order and submit another review with another customer -> verified only from paid order!
      const ord = (await co.json()).order;
      await app.adminApi('PATCH', `/api/admin/orders/${ord.id}`, { paymentStatus: 'paid' });

      await app.request('POST', '/api/reviews', {
        productSlug: prod.slug,
        customerName: 'Chidinma U.',
        customerEmail: 'unpaid-buyer@example.test',
        rating: 4,
        title: 'Even better now',
        body: 'Order arrived safely and the scent projection is lovely.',
      });
      // And a random non-buyer review
      await app.request('POST', '/api/reviews', {
        productSlug: prod.slug,
        customerName: 'Random Person',
        customerEmail: 'stranger@example.test',
        rating: 5,
        body: 'I think this brand looks nice on social media.',
      });

      const adminRev2 = await (await app.adminApi('GET', '/api/admin/reviews')).json();
      for (const r of adminRev2.reviews.filter((x) => x.productId === prod.id)) {
        await app.adminApi('PATCH', `/api/admin/reviews/${r.id}`, { status: 'approved' });
      }
      pub = await (await app.request('GET', `/api/products/${prod.slug}/reviews`)).json();
      assert.equal(pub.reviews.length, 3);
      const paidReview = pub.reviews.find((x) => x.title === 'Even better now');
      const strangerReview = pub.reviews.find((x) => x.body.includes('social media'));
      assert.equal(paidReview.verifiedPurchase, true, 'Review from a genuinely paid order for this product is verifiedPurchase=true');
      assert.equal(strangerReview.verifiedPurchase, false, 'Review from non-buyer is verifiedPurchase=false');
      assert.equal(pub.summary.count, 3);
    } finally {
      await app.close();
    }
  });
});

describe('Honest Resend email logging (skipped vs sent/failed) & campaigns', { concurrency: false }, () => {
  it('without RESEND_API_KEY returns ok:false, records status=skipped in email_logs, and never claims sent', async () => {
    const app = await startTestApp({ resendApiKey: '' });
    try {
      const r = await app.adminApi('POST', '/api/admin/email/send', {
        to: 'customer@example.test',
        subject: 'Hello from REL',
        message: 'Line one\nLine two',
      });
      assert.equal(r.status, 200);
      const j = await r.json();
      assert.equal(j.ok, false);
      assert.match(j.message + ' ' + (j.error || ''), /RESEND_API_KEY|not configured/i);

      // Campaign mode also reports skipped and logs skipped rows
      await app.request('POST', '/api/newsletter', { email: 'sub1@example.test' });
      const camp = await app.adminApi('POST', '/api/admin/email/send', {
        mode: 'campaign',
        audience: 'subscribers',
        subject: 'Test Campaign',
        message: 'Hello subscribers',
      });
      const campJ = await camp.json();
      assert.equal(campJ.ok, false);
      assert.ok(campJ.skipped >= 1, 'Campaign reports skipped recipients when Resend is not configured');

      const logsRes = await (await app.adminApi('GET', '/api/admin/email-logs')).json();
      assert.equal(logsRes.emailConfigured, false);
      assert.ok(logsRes.logs.some((l) => l.recipient === 'customer@example.test' && l.status === 'skipped'));
      assert.ok(!logsRes.logs.some((l) => l.recipient === 'customer@example.test' && l.status === 'sent'));

      // Admin overview/settings exposure consistent
      const settingsRes = await (await app.adminApi('GET', '/api/admin/settings')).json();
      assert.equal(settingsRes.integrations.email.configured, false);
    } finally {
      await app.close();
    }
  });

  it('with RESEND_API_KEY + emailFetch sends via Resend (preserving line breaks), logs sent, and handles provider failures honestly', async () => {
    const calls = [];
    let failNext = false;
    const emailFetch = async (url, init) => {
      const parsed = JSON.parse(init.body);
      calls.push({ url, headers: init.headers, body: parsed });
      if (failNext) {
        return new Response(JSON.stringify({ message: 'Simulated Resend failure' }), { status: 403 });
      }
      return new Response(JSON.stringify({ id: `resend-id-${calls.length}` }), { status: 200 });
    };

    const app = await startTestApp({
      resendApiKey: 're_test_integration_key',
      emailFrom: 'Ramat Essence Luxe <orders@example.test>',
      emailFetch,
    });
    try {
      const r = await app.adminApi('POST', '/api/admin/email/send', {
        to: 'client@example.test',
        subject: 'Your fragrance update',
        message: 'Hello Ada,\nYour scent is ready.\n\nWarm regards,\nRamat',
      });
      assert.equal(r.status, 200);
      const j = await r.json();
      assert.equal(j.ok, true);
      assert.ok(calls.length >= 1);
      const call = calls.find((c) => c.url === 'https://api.resend.com/emails');
      assert.ok(call);
      assert.equal(call.headers.Authorization, 'Bearer re_test_integration_key');
      assert.ok(call.body.html.includes('Hello Ada,<br/>Your scent is ready.'), 'Line breaks converted to <br/> so formatting is preserved');
      assert.ok(call.body.text.includes('Your scent is ready.'));

      const logs = (await (await app.adminApi('GET', '/api/admin/email-logs')).json());
      assert.equal(logs.emailConfigured, true);
      assert.ok(logs.logs.some((l) => l.recipient === 'client@example.test' && l.status === 'sent'));

      // Provider failure -> ok:false and status=failed in logs (never faked as sent)
      failNext = true;
      const r2 = await app.adminApi('POST', '/api/admin/email/send', {
        to: 'fail@example.test',
        subject: 'Failure test',
        message: 'Should fail at provider',
      });
      assert.equal(r2.status, 200);
      const j2 = await r2.json();
      assert.equal(j2.ok, false);
      const logs2 = (await (await app.adminApi('GET', '/api/admin/email-logs')).json());
      const fl = logs2.logs.find((l) => l.recipient === 'fail@example.test');
      assert.ok(fl && fl.status === 'failed');
    } finally {
      await app.close();
    }
  });
});

describe('Settings changes immediately drive /api/config, checkout fees & contact links', { concurrency: false }, () => {
  it('updates WhatsApp number (local 0-prefix -> 234), hero text, social links, zones & free shipping threshold', async () => {
    const app = await startTestApp();
    try {
      const put = await app.adminApi('PUT', '/api/admin/settings', {
        brand: { heroTitle: 'Velvet Oud Nights Collection' },
        contact: { whatsapp: '08123456789', supportHours: 'Mon - Sat, 9am - 6pm' },
        social: { instagram: 'https://instagram.com/ramatessenceluxe.test', facebook: '' },
        delivery: {
          zones: [
            { id: 'abuja-custom', name: 'Abuja Test Zone', feeNgn: 6000 },
            { id: 'portharcourt-test', name: 'Port Harcourt Test Zone', feeNgn: 9000 },
          ],
          freeShippingThresholdNgn: 100000,
        },
        returnPolicy: 'Sealed items only, within 5 days of delivery.',
      });
      assert.equal(put.status, 200, 'Settings save succeeded: ' + JSON.stringify(await put.clone().json()));

      const cfg = await (await app.request('GET', '/api/config')).json();
      assert.equal(cfg.brand.heroTitle, 'Velvet Oud Nights Collection');
      assert.equal(cfg.contact.whatsappDigits, '2348123456789', 'Local 08123456789 converted to 2348123456789 for wa.me');
      assert.equal(cfg.social.instagram, 'https://instagram.com/ramatessenceluxe.test');
      assert.equal(cfg.delivery.freeShippingThresholdNgn, 100000);
      assert.equal(cfg.delivery.zones.length, 2);
      assert.equal(cfg.returnPolicy, 'Sealed items only, within 5 days of delivery.');

      const prod = await app.createProduct({ variants: [{ size: '50ml', priceNgn: 30000, stock: 20 }], defaultSize: '50ml' });
      const co1 = await app.request('POST', '/api/checkout', app.checkoutBody(
        [{ productId: prod.id, size: '50ml', quantity: 1 }],
        { deliveryZoneId: 'portharcourt-test' }
      ));
      assert.equal(co1.status, 201);
      const o1 = (await co1.json()).order;
      assert.equal(o1.deliveryFeeNgn, 9000, 'Uses updated custom delivery zone fee');
      assert.equal(o1.totalNgn, 39000);

      // Subtotal >= 100000 free shipping threshold -> fee 0
      const co2 = await app.request('POST', '/api/checkout', app.checkoutBody(
        [{ productId: prod.id, size: '50ml', quantity: 4 }],
        { deliveryZoneId: 'portharcourt-test' }
      ));
      assert.equal(co2.status, 201);
      assert.equal((await co2.json()).order.deliveryFeeNgn, 0, 'Free shipping threshold honored at checkout');

      // Invalid social URL (non-https) rejected by sanitizer
      const bad = await app.adminApi('PUT', '/api/admin/settings', { social: { instagram: 'http://insecure.example.com' } });
      assert.equal(bad.status, 400);
    } finally {
      await app.close();
    }
  });
});
