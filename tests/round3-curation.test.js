const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startTestApp } = require('./helpers');
const { ensureRound3Catalog } = require('../server/seed');

describe('Round 3 clean single-bottle shop, CAC verification fields & admin CRUD', { concurrency: false }, () => {
  let app;
  let publicProducts;

  before(async () => {
    app = await startTestApp({ resendApiKey: '' });
    const res = await app.request('GET', '/api/products');
    assert.equal(res.status, 200);
    publicProducts = await res.json();
  });

  after(async () => {
    if (app) await app.close();
  });

  it('lists only the clean curated 12 active items with single-bottle focus and zero disclaimers', () => {
    assert.equal(publicProducts.length, 12, `Expected 12 curated active products, got ${publicProducts.length}`);
    const categories = new Set(publicProducts.map((p) => p.category));
    assert.ok(!categories.has('Wholesale & Gift'), 'No Wholesale & Gift category in public shop');
    assert.ok(!categories.has('Wholesale Refills'), 'No bulk refill nozzle bottles in public shop');
    assert.ok(categories.has('Eau de Parfum'));
    assert.ok(categories.has('Perfume Oils'));
    assert.ok(categories.has('Discovery Sets'));

    for (const p of publicProducts) {
      assert.ok(!p.description.includes('not an original designer-brand bottle'), `${p.slug} still has disclaimer`);
      assert.ok(!p.shortDescription.toLowerCase().includes('not an original'));
      assert.ok(p.imageUrl.startsWith('/assets/products/') && p.imageUrl.endsWith('.webp'), `${p.slug} should use a curated local webp photo`);
      assert.ok(Array.isArray(p.variants) && p.variants.length >= 1, `${p.slug} has variants`);
      const dv = p.variants.find((v) => v.size === p.defaultSize);
      assert.ok(dv, `${p.slug} defaultSize ${p.defaultSize} exists in variants`);
      assert.equal(p.priceNgn, dv.priceNgn, `${p.slug} priceNgn matches defaultSize variant`);
      assert.ok(dv.stock > 0, `${p.slug} default variant in stock`);
      assert.ok(!/^Single(\s\d+ml)?$/i.test(dv.size), `${p.slug} uses clear named size, not vague "Single"`);
    }

    const images = publicProducts.map((p) => p.imageUrl);
    assert.equal(new Set(images).size, 12, 'All 12 visible items have distinct photos');

    // Ten products use our 10 distinct studio single-bottle marble renders.
    const studioCount = publicProducts.filter((p) => !['artisan-20ml-oil-dropper-collection', 'luxe-pink-discovery-gift-box'].includes(p.slug)).length;
    assert.equal(studioCount, 10, '10 single bottles front and centre');

    // Real ml and honest prices on label-verified studio bottles.
    const bySlug = Object.fromEntries(publicProducts.map((p) => [p.slug, p]));
    const velvet = bySlug['velvet-dominion-pure-perfume-oil-50ml'];
    assert.ok(velvet, 'Velvet Dominion stays in the active 12');
    assert.equal(velvet.priceNgn, 28000);
    assert.equal(velvet.defaultSize, '30ml');
    assert.equal(velvet.sizeMl, 30);
    assert.ok(velvet.name.includes('30ml') && !velvet.name.includes('50ml'), 'Velvet Dominion name updated to 30ml');
    assert.equal(velvet.imageUrl, '/assets/products/velvet-dominion-pure-perfume-oil-30ml.webp');
    assert.ok(velvet.variants.every((v) => v.size === '30ml'), 'Velvet Dominion variant is 30ml');
    assert.equal(bySlug['yum-boujee-marshmallow-50ml'].priceNgn, 28000);
    assert.equal(bySlug['eden-royale-eau-de-parfum-50ml'].priceNgn, 24000);
    assert.equal(bySlug['oud-inferno-concentrated-oil-20ml'].priceNgn, 16000);
    assert.equal(bySlug['oud-red-signature-30ml'].priceNgn, 21000);
    assert.equal(bySlug['coco-noir-signature-30ml'].priceNgn, 21000);
    assert.equal(bySlug['bouje-mist-sweetness-30ml'].priceNgn, 14000);
    assert.equal(bySlug['signature-yellow-cap-pure-perfume-oil-12ml'].priceNgn, 6500);

    // 6 named scents for the dropper oil tray — real names read from labels.
    const dropper = bySlug['artisan-20ml-oil-dropper-collection'];
    const sizes = dropper.variants.map((v) => v.size);
    for (const expected of ['Sugar Baby · 20ml', 'Pineapple · 20ml', 'Strawberry · 20ml', 'Club de Nuit Intense · 20ml', 'Pure Seduction · 20ml', 'Bulgari Man · 20ml']) {
      assert.ok(sizes.includes(expected), `Missing real 20ml label variant: ${expected}`);
    }
  });

  it('hides shopping-bag and uncapped nozzle refill seed items (404 on API and HTML)', async () => {
    for (const slug of ['ramat-signature-gold-gift-bags', 'wholesale-100ml-bulk-refill-oils', 'oud-maracuja-god-of-fire-reef-33']) {
      const api = await app.request('GET', `/api/products/${slug}`);
      assert.equal(api.status, 404, `${slug} must not be publicly purchasable`);
      const html = await app.request('GET', `/product/${slug}`);
      assert.equal(html.status, 404, `${slug} page must return real 404 status`);
      assert.match(html.headers.get('x-robots-tag') || '', /noindex/i);
    }
    const sm = await app.request('GET', '/sitemap.xml');
    const smText = await sm.text();
    assert.ok(!smText.includes('ramat-signature-gold-gift-bags'), 'Gift bags not in sitemap');
  });

  it('exposes verified CAC fields for public badges and never exposes TIN', async () => {
    const cfg = await (await app.request('GET', '/api/config')).json();
    assert.equal(cfg.brand.cacRegNumber, '8147467');
    assert.equal(cfg.brand.cacBusinessName, 'RAMAT_ESSENCE-LUXE');
    assert.equal(cfg.brand.cacLabel, 'CAC Registered Business');
    assert.ok(!JSON.stringify(cfg).includes('32627683'), 'TIN is kept private, never in public config');

    const homeHtml = await (await app.request('GET', '/')).text();
    assert.ok(!homeHtml.includes('32627683'), 'TIN is not in public HTML');
    assert.ok(!homeHtml.includes('not an original designer-brand bottle'), 'Old footer wording is not in HTML');
  });

  it('keeps admin product CRUD working and never re-overwrites admin edits on re-run', async () => {
    const created = await app.createProduct({
      name: 'Owner Custom Bottle Test',
      variants: [{ size: '50ml', priceNgn: 30500, stock: 7 }],
      defaultSize: '50ml',
    });
    assert.ok(created && created.id, 'Admin created a product');

    const updateRes = await app.adminApi('PUT', `/api/admin/products/${created.id}`, {
      name: 'Owner Custom Bottle Updated Name',
      imageUrl: '/assets/products/eden-royale-eau-de-parfum-50ml.webp',
      variants: [{ size: '50ml', priceNgn: 31500, stock: 9 }],
      defaultSize: '50ml',
    });
    assert.equal(updateRes.status, 200);

    // Re-running the Round 3 migration by hand must NOT touch non-seed products or overwrite curated rows twice.
    await ensureRound3Catalog(app.ctx.db);
    const afterList = await (await app.request('GET', '/api/products')).json();
    const mine = afterList.find((p) => p.id === created.id);
    assert.ok(mine, 'Admin custom product still public after round3 migration');
    assert.equal(mine.name, 'Owner Custom Bottle Updated Name');
  });

  it('supports product CRUD via snake_case image_url and gallery_urls fields too', async () => {
    const createRes = await app.adminApi('POST', '/api/admin/products', {
      name: 'Snake Case Image URL QA Bottle',
      sku: 'REL-R3-SNAKE-CRUD',
      category: 'Eau de Parfum',
      shortDescription: 'QA product testing snake_case photo fields.',
      image_url: '/assets/products/eden-royale-eau-de-parfum-50ml.webp',
      gallery_urls: ['/assets/products/eden-royale-eau-de-parfum-50ml.webp', '/assets/products/mixed-fragrance-quilted-crystal.webp'],
      defaultSize: '50ml',
      variants: [{ size: '50ml', priceNgn: 19900, stock: 6 }],
      active: true,
    });
    assert.equal(createRes.status, 201, 'POST with image_url/gallery_urls succeeds');
    const body = await createRes.json();
    const p = body.product || body;
    assert.equal(p.imageUrl, '/assets/products/eden-royale-eau-de-parfum-50ml.webp');
    assert.equal((p.gallery || []).length, 2, 'gallery_urls mapped onto gallery (2 distinct images)');
    assert.equal(p.priceNgn, 19900);

    // Public PDP and list expose the newly created active product and its image.
    const pubDetailRes = await app.request('GET', `/api/products/${p.slug}`);
    assert.equal(pubDetailRes.status, 200);
    const pubDetail = await pubDetailRes.json();
    const prodObj = pubDetail.product || pubDetail;
    assert.equal(prodObj.imageUrl, '/assets/products/eden-royale-eau-de-parfum-50ml.webp');

    const putRes = await app.adminApi('PUT', `/api/admin/products/${p.id}`, {
      image_url: '/assets/products/royal-signature-extrait.webp',
      gallery_urls: ['/assets/products/royal-signature-extrait.webp'],
      variants: [{ size: '50ml', priceNgn: 22500, stock: 4 }],
      defaultSize: '50ml',
    });
    assert.equal(putRes.status, 200, 'PUT with image_url/gallery_urls succeeds');
    const putBody = await putRes.json();
    const updated = putBody.product || putBody;
    assert.equal(updated.imageUrl, '/assets/products/royal-signature-extrait.webp');
    assert.equal(updated.priceNgn, 22500);
    assert.equal(updated.name, p.name, 'partial update keeps product name');

    const delRes = await app.adminApi('DELETE', `/api/admin/products/${p.id}`);
    assert.equal(delRes.status, 200, 'DELETE succeeds');
    assert.equal((await app.request('GET', `/api/products/${p.slug}`)).status, 404, 'Deleted product PDP returns 404');
  });
});


describe('Simulated Render live DB upgrade from Round 2 state', { concurrency: false }, () => {
  it('upgrades old Round 2 products, disclaimers and POV hero slides in one pass via ensureSeed', async () => {
    const { execSync } = require('child_process');
    const { ensureSeed } = require('../server/seed');
    const orig = JSON.parse(execSync('git show HEAD:server/seed/products.json', { encoding: 'utf8' }));
    const app = await startTestApp({ resendApiKey: '' });
    try {
      await app.ctx.db.query("DELETE FROM store_settings WHERE key IN ('_catalog_round3_v1', '_store_defaults_r3_v1', '_catalog_seed_v1', '_posts_round3_v1', '_catalog_round5_v1', '_store_defaults_r5_v1')");
      await app.ctx.db.query("DELETE FROM products WHERE sku LIKE '%-R3'");
      for (const p of orig) {
        await app.ctx.db.query(
          `UPDATE products SET name=$1, category=$2, concentration=$3, description=$4, short_description=$5,
            image_url=$6, gallery_urls=$7::jsonb, active=TRUE, featured=$8, bestseller=$9, price_kobo=$10, default_size=$11, size_ml=$12, sort_order=$13, inspired_by=$14
           WHERE LOWER(slug) = LOWER($15)`,
          [
            p.name, p.category, p.concentration,
            p.description + ' (An independent Ramat Essence Luxe inspired-by blend crafted in our own signature style — not an original designer-brand bottle.)',
            p.shortDescription, p.imageUrl, JSON.stringify([p.imageUrl]),
            Boolean(p.featured), Boolean(p.bestseller), Math.round(Number(p.variants[0].priceNgn) * 100),
            p.defaultSize, p.sizeMl || 50, Number(p.sortOrder || 0), p.inspiredBy || '', p.slug,
          ]
        );
      }
      await app.ctx.db.query(
        `INSERT INTO store_settings(key, value, is_public, updated_at) VALUES ('brand', $1::jsonb, TRUE, now())
         ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
        [JSON.stringify({
          name: 'Ramat Essence Luxe',
          tagline: 'Smell Like Luxury. Feel Like Royalty.',
          slogan: 'Evoke the essence of uniqueness',
          heroTitle: 'Smell Like Luxury. Feel Like Royalty.',
          heroSubtitle: 'Long-lasting extraits, concentrated perfume oils, and curated gift sets priced in Naira (₦), delivered nationwide across Nigeria.',
          heroSlides: [
            { image: '/assets/brand/hero-bottle.webp', caption: 'Signature Extrait', position: 'center center', mobilePosition: 'center center' },
            { image: '/assets/brand/hero-lady-yellow.webp', caption: 'The Ramat Muse', position: 'center 16%', mobilePosition: 'center top' },
            { image: '/assets/brand/hero-pov-lifestyle.webp', caption: 'POV slide', position: 'center center', mobilePosition: 'center top' },
            { image: '/assets/brand/hero-gift-luxury.webp', caption: 'Shopping bags slide', position: 'center center', mobilePosition: 'center top' },
          ],
          cacLabel: 'CAC Registered Business',
        })]
      );

      await ensureSeed(app.ctx.db, { isProduction: false });

      const publicList = await (await app.request('GET', '/api/products')).json();
      assert.equal(publicList.length, 12, 'Legacy live DB converges to the 12 clean items');
      assert.ok(publicList.every((p) => p.imageUrl.startsWith('/assets/products/')));
      assert.ok(publicList.every((p) => !p.description.includes('not an original')));

      const cfg = await (await app.request('GET', '/api/config')).json();
      const imgs = cfg.brand.heroSlides.map((s) => s.image);
      assert.ok(!imgs.some((u) => u.includes('hero-pov-lifestyle') || u.includes('hero-gift-luxury') || u.includes('brand-signature-flyer')), 'POV and shopping-bag slides removed from legacy live settings');
      assert.equal(imgs[0], '/assets/brand/hero-golden-morning.webp');
      assert.ok(!imgs.includes('/assets/brand/hero-lady-yellow.webp'), 'Model-only slide removed from Round 5 hero defaults');
      assert.ok(cfg.brand.heroSubtitle.includes('Delivered across Nigeria'), 'Business write-up refreshed to Round 5 subtext');
      assert.equal(cfg.delivery.freeShippingThresholdNgn, 50000, 'Round 5 lowers 120k free shipping default to 50k');
      const vd = publicList.find((p) => p.slug === 'velvet-dominion-pure-perfume-oil-50ml');
      assert.equal(vd.defaultSize, '30ml');
      assert.equal(cfg.brand.cacRegNumber, '8147467');
    } finally {
      await app.close();
    }
  });
});
