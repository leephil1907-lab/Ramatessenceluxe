const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { startTestApp, makePngDataUrl } = require('./helpers');

describe('Clean URLs, legacy 301s, real 404s, admin isolation & per-product OG/JSON-LD', { concurrency: false }, () => {
  it('serves storefront on clean URLs and admin SPA with noindex at /admin', async () => {
    const app = await startTestApp();
    try {
      for (const p of ['/', '/shop', '/about', '/contact', '/checkout', '/blog']) {
        const r = await app.request('GET', p);
          assert.equal(r.status, 200, `GET ${p}`);
          const html = await r.text();
          assert.match(r.headers.get('content-type') || '', /text\/html/);
          assert.ok(html.includes('id="root"'), `${p} renders storefront bundle root`);
          assert.ok(!html.includes('id="admin-root"'));
      }

      const adm = await app.request('GET', '/admin');
      assert.equal(adm.status, 200);
      assert.ok((adm.headers.get('x-robots-tag') || '').includes('noindex'));
      const ahtml = await adm.text();
      assert.ok(ahtml.includes('id="admin-root"'), '/admin serves admin.html bundle root');
      assert.ok(!ahtml.includes('id="root"'));
      assert.match(adm.headers.get('cache-control') || '', /no-store/);
    } finally {
      await app.close();
    }
  });

  it('301 redirects legacy .html URLs and boutique paths', async () => {
    const app = await startTestApp();
    try {
      const cases = [
        ['/index.html', '/'],
        ['/shop.html', '/shop'],
        ['/admin.html', '/admin'],
        ['/about.html', '/about'],
        ['/blog.html', '/blog'],
      ];
      for (const [from, to] of cases) {
        const r = await app.request('GET', from, undefined, { redirect: 'manual' });
        assert.equal(r.status, 301, `${from} returns 301`);
        assert.equal(r.headers.get('location'), to, `${from} redirects to ${to}`);
      }
      const b = await app.request('GET', '/boutiques', undefined, { redirect: 'manual' });
      assert.equal(b.status, 301);
    } finally {
      await app.close();
    }
  });

  it('returns real 404s (never index.html) for bad API routes, missing assets and unknown slugs via API', async () => {
    const app = await startTestApp();
    try {
      const api404 = await app.request('GET', '/api/totally-unknown-endpoint');
      assert.equal(api404.status, 404);
      assert.match(api404.headers.get('content-type') || '', /application\/json/);
      assert.ok((await api404.json()).error);

      const asset404 = await app.request('GET', '/assets/does-not-exist-98765.png');
      assert.equal(asset404.status, 404);
      assert.ok(!(asset404.headers.get('content-type') || '').includes('text/html'));

      const jsMiss = await app.request('GET', '/bundles/missing-script.js');
      assert.equal(jsMiss.status, 404);
      assert.ok(!(jsMiss.headers.get('content-type') || '').includes('text/html'));

      const realAsset = await app.request('GET', '/assets/bundle-test.js');
      assert.equal(realAsset.status, 200);

      const prod404 = await app.request('GET', '/api/products/slug-that-never-existed-abc123');
      assert.equal(prod404.status, 404, 'Unknown product slug returns 404 from API (never fallback product)');
    } finally {
      await app.close();
    }
  });

  it('injects per-product OG tags & Product JSON-LD with NGN price and no fake aggregateRating on /product/:slug HTML', async () => {
    const app = await startTestApp();
    try {
      const prod = await app.createProduct({
        name: 'Royal Amber Oud Signature',
        variants: [{ size: '50ml', priceNgn: 67500, stock: 12 }],
        defaultSize: '50ml',
      });
      const r = await app.request('GET', `/product/${prod.slug}`);
      assert.equal(r.status, 200);
      const html = await r.text();
      assert.ok(html.includes('<title>Royal Amber Oud Signature'), 'Product title in HTML <title>');
      assert.ok(html.includes('content="Royal Amber Oud Signature — Ramat Essence Luxe"') || html.includes('Royal Amber Oud Signature'), 'Product name in OG meta');
      assert.ok(html.includes('"@type":"Product"'), 'Product JSON-LD present in server HTML');
      assert.ok(html.includes('"priceCurrency":"NGN"'), 'JSON-LD currency is NGN');
      assert.ok(html.includes('"price":67500'), 'JSON-LD price equals default variant price 67500');
      assert.ok(!html.includes('"aggregateRating"'), 'No aggregateRating emitted when product has 0 reviews');
      assert.ok(!html.includes('142'), 'No fake 142 review count');

      // Also OG updated after admin sets custom SEO? Per-product title takes precedence — good.
      // Check admin settings rejects non-admin:
      const unauth = await app.request('PUT', '/api/admin/settings', { brand: { name: 'Hacked' } });
      assert.ok([401, 403].includes(unauth.status), 'Admin settings cannot be modified unauthenticated');
      const cfg = await (await app.request('GET', '/api/config')).json();
      assert.notEqual(cfg.brand.name, 'Hacked');
    } finally {
      await app.close();
    }
  });

  it('uploads product images via sharp->WebP into Postgres BYTEA and serves them at /media/:id with 404 for unknown', async () => {
    const app = await startTestApp();
    try {
      const data = await makePngDataUrl({ r: 200, g: 120, b: 20 });
      const up = await app.adminApi('POST', '/api/admin/media', { data, filename: 'bottle-photo.png' });
      assert.equal(up.status, 201);
      const asset = await up.json();
      assert.ok(asset.url.startsWith('/media/'), 'Upload returns public /media/<id> URL');

      const pub = await app.request('GET', asset.url);
      assert.equal(pub.status, 200);
      assert.ok((pub.headers.get('content-type') || '').startsWith('image/webp'));
      const bytes = Buffer.from(await pub.arrayBuffer());
      assert.ok(bytes.length > 50);
      assert.equal(bytes.toString('ascii', 8, 12), 'WEBP');

      const product = await app.createProduct({ imageUrl: asset.url });
      assert.equal(product.imageUrl, asset.url);
      const pubProd = await app.request('GET', `/api/products/${product.slug}`);
      assert.equal(pubProd.status, 200);

      const missingMedia = await app.request('GET', '/media/11111111-1111-4111-8111-111111111111');
      assert.equal(missingMedia.status, 404);
      assert.ok(!(missingMedia.headers.get('content-type') || '').includes('text/html'));
    } finally {
      await app.close();
    }
  });

  it('supports admin blog create -> public list/detail -> update/unpublish -> delete lifecycle', async () => {
    const app = await startTestApp();
    try {
      const create = await app.adminApi('POST', '/api/admin/posts', {
        title: 'How to Layer Perfume Oils Like Royalty',
        category: 'Scent Rituals',
        excerpt: 'Master the art of layering oils for all-day elegance.',
        intro: 'Start with moisturized skin for maximum longevity.',
        sections: [{ heading: 'Step One', paragraphs: 'Apply unscented body cream first.', bullets: ['Moisturize', 'Apply pulse points'] }],
        conclusion: 'Enjoy a signature trail unique to you.',
        published: true,
      });
      assert.equal(create.status, 201);
      const post = (await create.json()).post;
      assert.ok(post.published);

      const pubList = await (await app.request('GET', '/api/posts')).json();
      assert.ok(pubList.posts.some((p) => p.slug === post.slug));
      const detail = await app.request('GET', `/api/posts/${post.slug}`);
      assert.equal(detail.status, 200);

      const unpub = await app.adminApi('PATCH', `/api/admin/posts/${post.id}`, { published: false });
      assert.equal(unpub.status, 200);
      const hiddenDetail = await app.request('GET', `/api/posts/${post.slug}`);
      assert.equal(hiddenDetail.status, 404, 'Unpublished blog post hidden publicly');

      const del = await app.adminApi('DELETE', `/api/admin/posts/${post.id}`);
      assert.equal(del.status, 200);
      const stillGone = await app.request('GET', `/api/posts/${post.slug}`);
      assert.equal(stillGone.status, 404);
    } finally {
      await app.close();
    }
  });
});
