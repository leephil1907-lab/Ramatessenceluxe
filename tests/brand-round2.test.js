const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { startTestApp, makePngDataUrl } = require('./helpers');

describe('Round 2 luxury brand defaults & settings persistence', { concurrency: false }, () => {
  it('serves real brand hero slides, 7 WhatsApp screenshots, CAC label, one Gmail and exact verified socials', async () => {
    const app = await startTestApp({ resendApiKey: '' });
    try {
      const cfg = await (await app.request('GET', '/api/config')).json();
      assert.equal(cfg.brand.cacLabel, 'CAC Registered Business');
      assert.equal(cfg.brand.cacRegNumber, '8147467');
      assert.equal(cfg.brand.cacBusinessName, 'RAMAT_ESSENCE-LUXE');
      assert.ok(!JSON.stringify(cfg).includes('32627683'), 'Private TIN never exposed in public config');
      assert.ok(Array.isArray(cfg.brand.heroSlides) && cfg.brand.heroSlides.length === 5, '5 default hero slides');
      assert.deepEqual(cfg.tracking, { metaPixelId: '', gaMeasurementId: '' }, 'No fake tracking IDs by default');
      const imgs = cfg.brand.heroSlides.map((s) => s.image);
      assert.deepEqual(imgs, [
        '/assets/brand/hero-golden-morning.webp',
        '/assets/brand/hero-gold-signature.webp',
        '/assets/products/velvet-dominion-pure-perfume-oil-30ml.webp',
        '/assets/products/oud-inferno-concentrated-oil-20ml.webp',
        '/assets/products/eden-royale-eau-de-parfum-50ml.webp',
      ], 'Hero slides lead with clean perfume bottle shots, never a model-only first slide');
      assert.ok(!imgs.some((u) => u.includes('aistudio') || u.includes('wa-review') || u.includes('pov') || u.includes('gift-luxury') || u.includes('gift-bags')), 'No shopping-bag/POV/WhatsApp text shots in hero defaults');

      assert.ok(Array.isArray(cfg.reviewsGallery), 'reviewsGallery is a plain string array');
      assert.equal(cfg.reviewsGallery.length, 7);
      assert.ok(cfg.reviewsGallery.includes('/assets/brand/wa-review-6.webp'), 'wa-review-6 lives in gallery');

      assert.equal(cfg.contact.email, 'ramatluxeessence44@gmail.com');
      assert.ok(!cfg.contact.secondaryEmail, 'Only the one official Gmail is exposed');
      assert.equal(cfg.social.instagram, 'https://www.instagram.com/ramatessenceluxe');
      assert.equal(cfg.social.tiktok, 'https://www.tiktok.com/@ramatesseceluxe');
      assert.equal(cfg.social.facebook, 'https://www.facebook.com/profile.php?id=61597999071946');
      assert.equal(cfg.social.googleBusiness, 'https://maps.app.goo.gl/wLdWUsgu3LgF5djXA?g_st=ac', 'Client-provided Google Business Profile link');

      // Reviews summary is never affected by the WhatsApp screenshot gallery.
      const rev = await (await app.request('GET', '/api/reviews')).json();
      assert.equal(rev.summary.count, 0);

      // Persist custom hero slides + top-level reviewsGallery array.
      const put = await app.adminApi('PUT', '/api/admin/settings', {
        brand: {
          cacLabel: 'CAC Registered Business',
          heroSlides: [
            { image: '/assets/brand/hero-lady-yellow.webp', caption: 'The Muse', position: 'center 16%', mobilePosition: 'center top' },
            { image: '/media/not-checked.png', caption: 'Uploaded photo', position: 'center center' },
          ],
        },
        reviewsGallery: ['/assets/brand/wa-review-1.webp', '/assets/brand/wa-review-6.webp'],
      });
      // '/media/not-checked.png' is still a valid image path format, so PUT is 200:
      assert.equal(put.status, 200);
      let pub = await (await app.request('GET', '/api/config')).json();
      assert.equal(pub.brand.heroSlides.length, 2);
      assert.equal(pub.brand.heroSlides[0].caption, 'The Muse');
      assert.deepEqual(pub.reviewsGallery, ['/assets/brand/wa-review-1.webp', '/assets/brand/wa-review-6.webp']);

      // Partial brand PUT (headline only) preserves existing heroSlides.
      const partial = await app.adminApi('PUT', '/api/admin/settings', { brand: { heroTitle: 'Royalty In Every Bottle' } });
      assert.equal(partial.status, 200);
      pub = await (await app.request('GET', '/api/config')).json();
      assert.equal(pub.brand.heroTitle, 'Royalty In Every Bottle');
      assert.equal(pub.brand.heroSlides.length, 2, 'heroSlides preserved on partial brand update');

      // Invalid http:// slide or insecure/bad gallery URLs rejected with 400.
      const badSlide = await app.adminApi('PUT', '/api/admin/settings', { brand: { heroSlides: [{ image: 'http://insecure.example.com/a.jpg' }] } });
      assert.equal(badSlide.status, 400);
      const badGallery = await app.adminApi('PUT', '/api/admin/settings', { reviewsGallery: ['http://insecure.example.com/wa.png'] });
      assert.equal(badGallery.status, 400);
      assert.deepEqual(pub.reviewsGallery, (await (await app.request('GET', '/api/config')).json()).reviewsGallery);

      // Home HTML carries Organization JSON-LD with verified social sameAs and no fake rating.
      const homeHtml = await (await app.request('GET', '/')).text();
      assert.ok(homeHtml.includes('https://www.instagram.com/ramatessenceluxe'));
      assert.ok(!homeHtml.includes('aggregateRating'));
      assert.ok(!homeHtml.includes('google.com/maps'));
    } finally {
      await app.close();
    }
  });

  it('exposes 20 branded templates/previews and logs skipped honestly when Resend is unconfigured', async () => {
    const app = await startTestApp({ resendApiKey: '' });
    try {
      const r = await app.adminApi('GET', '/api/admin/email/templates');
      assert.equal(r.status, 200);
      const data = await r.json();
      assert.equal(data.templates.length, 20);
      assert.equal(data.emailConfigured, false);
      assert.ok(data.templates.filter((t) => t.mode === 'auto').length >= 14);
      assert.ok(data.templates.filter((t) => t.mode === 'manual').length >= 6);

      const sample = data.previews.payment_confirmed;
      assert.ok(sample && sample.html && sample.text);
      assert.ok(sample.html.includes('instagram.com/ramatessenceluxe'));
      assert.ok(sample.html.includes('tiktok.com/@ramatesseceluxe'));
      assert.ok(sample.html.includes('facebook.com/profile.php?id=61597999071946'));
      assert.ok(sample.html.includes('wa.me/2349066197997'));
      assert.ok(sample.html.includes('CAC Registered Business'));
      assert.ok(!sample.html.includes('<img src="/'), 'Email images are never broken root-relative URLs');
      assert.ok(sample.html.includes('</title></head>') && sample.html.trim().endsWith('</html>') && !sample.html.includes('<<body'), 'Email HTML shell is well-formed from title to closing html');

      // Preview works even without RESEND_API_KEY (no fake sending).
      const prev = await app.adminApi('POST', '/api/admin/email/send', { preview: true, templateKey: 'new_arrival' });
      assert.equal(prev.status, 200);
      const pj = await prev.json();
      assert.equal(pj.ok, true);
      assert.ok(pj.html.includes('Ramat Essence Luxe'));

      // Sending using a template key is honest when Resend is missing.
      const send = await app.adminApi('POST', '/api/admin/email/send', {
        to: 'template-reader@example.test',
        templateKey: 'special_offer',
      });
      assert.equal(send.status, 200);
      const sj = await send.json();
      assert.equal(sj.ok, false);
      assert.match(sj.message + ' ' + (sj.error || ''), /RESEND_API_KEY|not configured/i);
      const logs = await (await app.adminApi('GET', '/api/admin/email-logs')).json();
      assert.ok(logs.logs.some((l) => l.recipient === 'template-reader@example.test' && l.status === 'skipped'));
    } finally {
      await app.close();
    }
  });
});

describe('Customer branded receipts, invoices and payment lifecycle emails', { concurrency: false }, () => {
  it('generates secure receipts (PAID only after confirmation), keeps slip photos private, and logs lifecycle emails', async () => {
    const app = await startTestApp({ resendApiKey: '' });
    try {
      await app.adminApi('PUT', '/api/admin/settings', {
        payments: { bankName: 'Test Gold Bank', accountName: 'Ramat Essence Luxe', accountNumber: '0123456789' },
      });
      const prod = await app.createProduct();
      const custEmail = 'grace.musa@example.test';
      const co = await app.request('POST', '/api/checkout', app.checkoutBody(
        [{ productId: prod.id, size: prod.defaultSize, quantity: 2 }],
        { paymentMethod: 'bank_transfer', customerEmail: custEmail, customerName: 'Grace Musa' }
      ));
      assert.equal(co.status, 201);
      const coJson = await co.json();
      const order = coJson.order;
      const token = coJson.checkoutToken;
      assert.ok(order.orderNumber && token);

      // 1) Receipt is accessible right after purchase via secure token, but NOT marked PAID yet.
      const r1 = await app.request('GET', `/api/orders/${order.orderNumber}/receipt-document?token=${encodeURIComponent(token)}`);
      assert.equal(r1.status, 200);
      const r1j = await r1.json();
      assert.ok(r1j.html.includes('Grace Musa'));
      assert.ok(r1j.html.includes('medallion.png'));
      assert.ok(r1j.html.includes('Receipt'));
      assert.ok(!r1j.html.includes('>PAID<'), 'Unpaid order receipt must not carry PAID stamp');

      // Anonymous visitor without token or matching email cannot view it (403, no name leak).
      const unauth = await app.request('GET', `/api/orders/${order.orderNumber}/receipt-document`);
      assert.equal(unauth.status, 403);
      assert.ok(!(await unauth.text()).includes('Grace Musa'));

      // Order number + checkout email works too (matches customer lookup flow).
      const byEmail = await app.request('GET', `/api/orders/${order.orderNumber}/receipt-document?email=${encodeURIComponent(custEmail)}`);
      assert.equal(byEmail.status, 200);

      // 2) Upload bank slip — stored privately (never served on public /media/:id), triggers receipt emails.
      const dataUrl = await makePngDataUrl({ r: 40, g: 120, b: 200 });
      const up = await app.request('POST', `/api/orders/${order.orderNumber}/receipt`, {
        token,
        data: dataUrl,
        filename: 'transfer-slip.png',
      });
      assert.equal(up.status, 201);
      const upj = await up.json();
      const slipId = upj.receiptId;
      assert.ok(slipId);
      const pubMedia = await app.request('GET', `/media/${slipId}`);
      assert.equal(pubMedia.status, 404, 'Customer bank slips never appear in public media library');
      const privMedia = await app.request('GET', `/api/orders/${order.orderNumber}/receipts/${slipId}?token=${encodeURIComponent(token)}`);
      assert.equal(privMedia.status, 200);

      // 3) Confirm payment once -> official PAID receipt with stamp + invoice + confirmation email logged.
      const markPaid = await app.adminApi('PATCH', `/api/admin/orders/${order.id}`, { paymentStatus: 'paid' });
      assert.equal(markPaid.status, 200);
      assert.equal((await markPaid.json()).order.paymentStatus, 'paid');

      const rPaid = await (await app.request('GET', `/api/orders/${order.orderNumber}/receipt-document?token=${encodeURIComponent(token)}`)).json();
      assert.ok(rPaid.html.includes('Paid in Full'), 'Paid receipt shows Paid in Full');
      assert.ok(rPaid.html.includes('>PAID<'), 'Paid receipt carries official PAID stamp');

      const invDoc = await app.request('GET', `/api/orders/${order.orderNumber}/invoice-document?token=${encodeURIComponent(token)}`);
      assert.equal(invDoc.status, 200);
      const invj = await invDoc.json();
      assert.ok(invj.html.includes('INV-'));

      // Admin order invoice / receipt endpoints work too.
      const adminReceipt = await app.adminApi('GET', `/api/admin/orders/${order.id}/receipt-document`);
      assert.equal(adminReceipt.status, 200);

      // Verify honest skipped email logs for placement, slip upload, and payment confirmation.
      const logs = (await (await app.adminApi('GET', '/api/admin/email-logs')).json()).logs;
      assert.ok(logs.every((l) => l.status === 'skipped' || l.status === 'failed'), 'No email falsely marked sent without Resend');
      assert.ok(logs.some((l) => l.recipient === custEmail && /order/i.test(l.subject) && l.status === 'skipped'), 'Customer order confirmation attempt logged skipped');
      assert.ok(logs.some((l) => l.recipient === custEmail && /Payment Confirmed/i.test(l.subject) && l.status === 'skipped'), 'Payment confirmed attempt logged skipped');
      assert.ok(logs.some((l) => l.recipient === 'ramatluxeessence44@gmail.com' && l.status === 'skipped'), 'Admin alert attempt sent to brand Gmail and logged skipped');

      // Newsletter welcome logs skipped too without faking sent.
      const nl = await app.request('POST', '/api/newsletter', { email: 'innercircle@example.test' });
      assert.equal(nl.status, 201);
      const logs2 = (await (await app.adminApi('GET', '/api/admin/email-logs')).json()).logs;
      assert.ok(logs2.some((l) => l.recipient === 'innercircle@example.test' && l.status === 'skipped'));
    } finally {
      await app.close();
    }
  });
});
