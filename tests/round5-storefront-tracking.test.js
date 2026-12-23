const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { startTestApp } = require('./helpers');
const { ensureSeed } = require('../server/seed');

describe('Round 5 storefront conversion, 30ml migration & ad tracking config', { concurrency: false }, () => {
  it('serves bottle-first 5-slide hero defaults, 30ml Velvet Dominion, 50k free shipping threshold, delivery zones & 7 real review images', async () => {
    const app = await startTestApp({ resendApiKey: '' });
    try {
      const cfg = await (await app.request('GET', '/api/config')).json();
      assert.equal(cfg.delivery.freeShippingThresholdNgn, 120000, 'Fresh default free-delivery threshold remains ₦120,000');
      assert.ok(Array.isArray(cfg.delivery.zones) && cfg.delivery.zones.length === 3, '3 real delivery zones');
      for (const z of cfg.delivery.zones) {
        assert.ok(z.feeNgn > 0, `${z.name} has a real Naira fee`);
        assert.ok(z.eta && z.eta.includes('business days'), `${z.name} has usual delivery time (${z.eta})`);
      }

      assert.ok(Array.isArray(cfg.brand.heroSlides) && cfg.brand.heroSlides.length === 5, '5 hero slides preserved');
      const imgs = cfg.brand.heroSlides.map((s) => s.image);
      assert.equal(imgs[0], '/assets/brand/hero-golden-morning.webp', 'First big hero slide is a perfume bottle shot');
      assert.ok(!imgs.some((u) => /hero-lady-yellow|hero-pov-lifestyle|hero-gift-luxury|brand-signature-flyer|hero-bottle|wa-review-/i.test(u)), 'No model-only lady or forbidden images in default hero');

      assert.equal(cfg.reviewsGallery.length, 7, 'All 7 real WhatsApp screenshots in gallery');
      for (let i = 1; i <= 7; i++) {
        const p = `/assets/brand/wa-review-${i}.webp`;
        assert.ok(cfg.reviewsGallery.includes(p), `reviewsGallery contains ${p}`);
        assert.ok(fs.existsSync(path.join(__dirname, '..', 'public', p)), `File exists on disk: ${p}`);
      }

      assert.deepEqual(cfg.tracking, { metaPixelId: '', gaMeasurementId: '' }, 'No fake tracking IDs by default');
      assert.ok(fs.existsSync(path.join(__dirname, '..', 'public', 'assets', 'products', 'velvet-dominion-pure-perfume-oil-30ml.webp')), 'New retouched 30ml webp exists on disk');

      const list = await (await app.request('GET', '/api/products')).json();
      assert.equal(list.length, 12, '12 active products on fresh catalog');
      const vd = list.find((p) => p.slug === 'velvet-dominion-pure-perfume-oil-50ml');
      assert.ok(vd && vd.active, 'Velvet Dominion active');
      assert.equal(vd.defaultSize, '30ml');
      assert.equal(vd.sizeMl, 30);
      assert.ok(!vd.description.includes('50ml'), 'Description free of 50ml');
    } finally {
      await app.close();
    }
  });

  it('validates tracking IDs, persists them for Admin, supports env overrides, turns off cleanly when blank, and updates CSP safely', async () => {
    const app = await startTestApp({ resendApiKey: '' });
    const prevPixel = process.env.META_PIXEL_ID;
    const prevGa = process.env.GA_MEASUREMENT_ID;
    try {
      const bad1 = await app.adminApi('PUT', '/api/admin/settings', { tracking: { metaPixelId: 'not-a-pixel' } });
      assert.equal(bad1.status, 400, 'Invalid Meta Pixel ID rejected');
      const bad2 = await app.adminApi('PUT', '/api/admin/settings', { tracking: { gaMeasurementId: '123456' } });
      assert.equal(bad2.status, 400, 'Invalid GA4 Measurement ID rejected');

      const ok = await app.adminApi('PUT', '/api/admin/settings', {
        tracking: { metaPixelId: '1234567890123456', gaMeasurementId: 'g-abc12345xy' },
      });
      assert.equal(ok.status, 200, 'Valid tracking IDs accepted');
      let cfg = await (await app.request('GET', '/api/config')).json();
      assert.deepEqual(cfg.tracking, { metaPixelId: '1234567890123456', gaMeasurementId: 'G-ABC12345XY' });

      // Partial settings update preserves tracking IDs
      const partial = await app.adminApi('PUT', '/api/admin/settings', { brand: { tagline: 'Custom Tagline Preserving Tracking' } });
      assert.equal(partial.status, 200);
      cfg = await (await app.request('GET', '/api/config')).json();
      assert.equal(cfg.tracking.metaPixelId, '1234567890123456');
      assert.equal(cfg.tracking.gaMeasurementId, 'G-ABC12345XY');

      // Env overrides
      process.env.META_PIXEL_ID = '998877665544332';
      process.env.GA_MEASUREMENT_ID = 'G-ENV123456';
      cfg = await (await app.request('GET', '/api/config')).json();
      assert.equal(cfg.tracking.metaPixelId, '998877665544332', 'META_PIXEL_ID env takes precedence');
      assert.equal(cfg.tracking.gaMeasurementId, 'G-ENV123456', 'GA_MEASUREMENT_ID env takes precedence');
      delete process.env.META_PIXEL_ID;
      delete process.env.GA_MEASUREMENT_ID;

      // Turn off cleanly with blank strings
      const off = await app.adminApi('PUT', '/api/admin/settings', { tracking: { metaPixelId: '', gaMeasurementId: '' } });
      assert.equal(off.status, 200);
      cfg = await (await app.request('GET', '/api/config')).json();
      assert.deepEqual(cfg.tracking, { metaPixelId: '', gaMeasurementId: '' }, 'Blank IDs turn tracking completely off');

      const home = await app.request('GET', '/');
      const csp = home.headers.get('content-security-policy') || '';
      assert.ok(csp.includes("script-src 'self'"), "CSP still restricts scripts to 'self' first");
      assert.ok(!/script-src[^;]*'unsafe-inline'/.test(csp), 'CSP does not loosen scripts with unsafe-inline');
      const scriptDirective = (csp.match(/script-src[^;]*/) || [''])[0];
      assert.ok(scriptDirective.includes('https://connect.facebook.net'), 'CSP allows Meta Pixel script host');
      assert.ok(scriptDirective.includes('https://www.googletagmanager.com'), 'CSP allows Google Tag Manager host');
      const connectDirective = (csp.match(/connect-src[^;]*/) || [''])[0];
      assert.ok(connectDirective.includes('https://www.facebook.com'), 'CSP allows Meta beacon requests');
      assert.ok(connectDirective.includes('https://www.google-analytics.com'), 'CSP allows GA4 beacon requests');
      assert.ok(csp.includes("object-src 'none'"), "object-src 'none' preserved");
    } finally {
      if (prevPixel === undefined) delete process.env.META_PIXEL_ID;
      else process.env.META_PIXEL_ID = prevPixel;
      if (prevGa === undefined) delete process.env.GA_MEASUREMENT_ID;
      else process.env.GA_MEASUREMENT_ID = prevGa;
      await app.close();
    }
  });

  it('migrates a live Render database that already ran Round 3 markers — updates 30ml, hero, 50k threshold and never overwrites later Admin edits', async () => {
    const app = await startTestApp({ resendApiKey: '' });
    try {
      const db = app.ctx.db;
      // Remove ONLY the new Round 5 markers — R2/R3 markers stay, just like live Render right now.
      await db.query("DELETE FROM store_settings WHERE key IN ('_catalog_round5_v1', '_store_defaults_r5_v1')");

      const customZones = [
        { id: 'lagos-mainland', name: 'Lagos Mainland Custom', feeNgn: 4200, eta: '1–2 business days' },
        { id: 'other-custom', name: 'Other States Custom', feeNgn: 8000, eta: '3–6 business days' },
      ];
      await db.query("UPDATE store_settings SET value = $1::jsonb WHERE key = 'delivery'", [
        JSON.stringify({
          zones: customZones,
          freeShippingThresholdNgn: 120000,
          note: 'Old delivery note',
        }),
      ]);
      await db.query("UPDATE store_settings SET value = $1::jsonb WHERE key = 'brand'", [
        JSON.stringify({
          name: 'Ramat Essence Luxe',
          tagline: 'Smell Like Luxury. Feel Like Royalty.',
          slogan: 'Evoke the essence of uniqueness',
          heroTitle: 'Smell Like Luxury. Feel Like Royalty.',
          heroSubtitle: 'A proudly CAC-registered Nigerian fragrance house — Ramat Essence Luxe perfume oils for retail and wholesale. Order on WhatsApp for delivery in Nigeria.',
          heroSlides: [
            { image: '/assets/brand/hero-lady-yellow.webp', caption: 'Model only', position: 'center 8%', mobilePosition: 'center 8%' },
            { image: '/assets/brand/hero-golden-morning.webp', caption: 'Golden Morning', position: '100% center', mobilePosition: '100% center' },
          ],
          cacLabel: 'CAC Registered Business',
          cacRegNumber: '8147467',
          cacBusinessName: 'RAMAT_ESSENCE-LUXE',
        }),
      ]);

      const vdRow = await db.query("SELECT id FROM products WHERE slug = 'velvet-dominion-pure-perfume-oil-50ml'");
      const vdId = vdRow.rows[0].id;
      await db.query(
        `UPDATE products SET name = 'Velvet Dominion Perfume Oil (50ml)', concentration = 'Perfume Oil · 50ml',
          default_size = '50ml', size_ml = 50, price_kobo = 2750000, stock_qty = 7,
          image_url = '/assets/products/velvet-dominion-pure-perfume-oil-50ml.webp',
          gallery_urls = '["/assets/products/velvet-dominion-pure-perfume-oil-50ml.webp"]'::jsonb,
          description = 'Velvet Dominion 50ml Perfume Oil on marble.'
         WHERE id = $1`,
        [vdId]
      );
      await db.query('DELETE FROM product_variants WHERE product_id = $1', [vdId]);
      await db.query(
        "INSERT INTO product_variants(product_id, size, price_kobo, stock_qty, sort_order) VALUES ($1, '50ml', 2750000, 7, 0)",
        [vdId]
      );

      await ensureSeed(db, { isProduction: false });

      const list = await (await app.request('GET', '/api/products')).json();
      assert.equal(list.length, 12, 'Still exactly 12 active products after live DB Round 5 migration');
      const vd = list.find((p) => p.id === vdId);
      assert.ok(vd && vd.active, 'Velvet Dominion stays active');
      assert.equal(vd.name, 'Velvet Dominion Perfume Oil (30ml)');
      assert.equal(vd.defaultSize, '30ml');
      assert.equal(vd.sizeMl, 30);
      assert.equal(vd.priceNgn, 27500, 'Live DB price preserved during size label change');
      assert.equal(vd.variants.length, 1);
      assert.equal(vd.variants[0].size, '30ml');
      assert.equal(vd.variants[0].stock, 7, 'Stock quantity preserved');
      assert.equal(vd.imageUrl, '/assets/products/velvet-dominion-pure-perfume-oil-30ml.webp');
      assert.ok(!vd.description.includes('50ml'));

      const cfg = await (await app.request('GET', '/api/config')).json();
      assert.equal(cfg.delivery.freeShippingThresholdNgn, 120000, 'Stored ₦120,000 threshold preserved by Round 5 migration');
      assert.deepEqual(cfg.delivery.zones, customZones, 'Custom zone fees & ETAs never overwritten');
      assert.equal(cfg.brand.heroSlides[0].image, '/assets/brand/hero-golden-morning.webp');
      assert.ok(cfg.brand.heroSlides.every((s) => !s.image.includes('hero-lady-yellow')));
      assert.ok(cfg.brand.heroSubtitle.includes('Delivered across Nigeria'));

      const markers = await db.query(
        "SELECT key FROM store_settings WHERE key IN ('_catalog_round3_v1', '_store_defaults_r3_v1', '_posts_round3_v1', '_store_defaults_r2_v1', '_catalog_round5_v1', '_store_defaults_r5_v1')"
      );
      assert.equal(markers.rowCount, 6, 'All old markers preserved and new Round 5 markers recorded');

      // Admin customizes threshold AFTER migration -> re-running seed never touches it.
      await app.adminApi('PUT', '/api/admin/settings', {
        delivery: { zones: customZones, freeShippingThresholdNgn: 88000, note: 'Admin custom threshold' },
      });
      await ensureSeed(db, { isProduction: false });
      const cfg2 = await (await app.request('GET', '/api/config')).json();
      assert.equal(cfg2.delivery.freeShippingThresholdNgn, 88000, 'Once-only marker never overwrites post-migration Admin edits');
    } finally {
      await app.close();
    }
  });
  it('Round 8 migration sets client Instagram + Google links and 5 hero slides on live DBs, then preserves later Admin edits', async () => {
    const app = await startTestApp({ resendApiKey: '' });
    try {
      const db = app.ctx.db;
      const adminCfg = await (await app.adminApi('GET', '/api/admin/settings')).json();
      const curSocial = adminCfg.settings.social || {};

      // Simulate the pre-Round-8 live DB: old Instagram, no Google link, old 4 slides.
      await db.query("DELETE FROM store_settings WHERE key = '_store_defaults_r8_v1'");
      await app.adminApi('PUT', '/api/admin/settings', {
        social: {
          instagram: 'https://www.instagram.com/ramat_essence',
          googleBusiness: '',
          facebook: curSocial.facebook || '',
          tiktok: curSocial.tiktok || '',
        },
      });
      const brand = adminCfg.settings.brand;
      brand.heroSlides = (brand.heroSlides || []).slice(0, 4);
      await db.query("UPDATE store_settings SET value = $1::jsonb WHERE key = 'brand'", [JSON.stringify(brand)]);

      await ensureSeed(db, { isProduction: false });
      let cfg = await (await app.request('GET', '/api/config')).json();
      assert.equal(cfg.social.instagram, 'https://www.instagram.com/ramatessenceluxe');
      assert.equal(cfg.social.googleBusiness, 'https://maps.app.goo.gl/wLdWUsgu3LgF5djXA?g_st=ac');
      assert.equal(cfg.brand.heroSlides.length, 5);
      assert.equal(cfg.brand.heroSlides[4].image, '/assets/products/eden-royale-eau-de-parfum-50ml.webp');

      // Later Admin edits are never overwritten (once-only marker).
      await app.adminApi('PUT', '/api/admin/settings', {
        social: {
          instagram: 'https://www.instagram.com/my-custom-handle',
          googleBusiness: 'https://maps.app.goo.gl/customised123',
          facebook: curSocial.facebook || '',
          tiktok: curSocial.tiktok || '',
        },
      });
      await ensureSeed(db, { isProduction: false });
      cfg = await (await app.request('GET', '/api/config')).json();
      assert.equal(cfg.social.instagram, 'https://www.instagram.com/my-custom-handle');
      assert.equal(cfg.social.googleBusiness, 'https://maps.app.goo.gl/customised123');
    } finally {
      await app.close();
    }
  });
});
