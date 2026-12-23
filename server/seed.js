const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const {
  PUBLIC_KEYS,
  DEFAULT_SETTINGS,
  DEFAULT_DELIVERY_ZONES,
  DEFAULT_RETURN_POLICY,
  DEFAULT_HERO_SLIDES,
  DEFAULT_WHATSAPP_REVIEWS,
  getSettingsSections,
  saveSection,
  getSettingRecord,
  setSettingRecord,
  DEFAULT_HERO_SUBTITLE,
  DEFAULT_FREE_SHIPPING_THRESHOLD_NGN,
} = require('./settings');

const PRODUCTS_SEED = JSON.parse(fs.readFileSync(path.join(__dirname, 'seed', 'products.json'), 'utf8'));
const POSTS_SEED = JSON.parse(fs.readFileSync(path.join(__dirname, 'seed', 'posts.json'), 'utf8'));
const {
  PRODUCT_UPDATES,
  NEW_PRODUCTS,
  DEACTIVATED_SLUGS,
} = require('./seed/round3Catalog');

const DISCLAIMER_SNIPPET = ' (An independent Ramat Essence Luxe inspired-by blend crafted in our own signature style — not an original designer-brand bottle.)';
const OLD_DEFAULT_SUBTITLE = 'Long-lasting extraits, concentrated perfume oils, and curated gift sets priced in Naira (₦), delivered nationwide across Nigeria.';
const OLD_ROUND3_HERO_SUBTITLE = 'A proudly CAC-registered Nigerian fragrance house — Ramat Essence Luxe perfume oils for retail and wholesale. Order on WhatsApp for delivery in Nigeria.';
const VD_30ML_NAME = 'Velvet Dominion Perfume Oil (30ml)';
const VD_30ML_CONCENTRATION = 'Perfume Oil · 30ml';
const VD_30ML_SHORT = 'Pure Velvet Dominion 30ml perfume oil in quilted crystal glass with a diamond-cut cap — golden honey, amber and soft musk.';
const VD_30ML_DESC = 'Velvet Dominion is pure golden warmth — Velvet Dominion 30ml Perfume Oil. Juicy citrus and gentle saffron sparkle first, melting into honeyed amber and soft floral notes that stay close to skin for hours. Presented on white marble in our quilted-glass 30ml bottle with a jewel cap.';
const VD_30ML_IMAGE = '/assets/products/velvet-dominion-pure-perfume-oil-30ml.webp';

function parseMl(sizeText) {
  const m = String(sizeText || '').match(/(\d+)\s*ml/i);
  return m ? Number(m[1]) : 1;
}

function normalizeNotes(raw) {
  if (!raw) return { top: [], heart: [], base: [] };
  if (Array.isArray(raw)) return { top: raw.map(String).filter(Boolean).slice(0, 20), heart: [], base: [] };
  if (typeof raw === 'string') {
    try { return normalizeNotes(JSON.parse(raw)); } catch (_) { return { top: [raw].filter(Boolean), heart: [], base: [] }; }
  }
  const list = (v) => Array.isArray(v) ? v.map((x) => String(x).trim()).filter(Boolean).slice(0, 20) : (v ? String(v).split(/[,·\n]+/).map((x) => x.trim()).filter(Boolean).slice(0, 20) : []);
  return { top: list(raw.top), heart: list(raw.heart), base: list(raw.base) };
}

function productInsertParams(p, id) {
  const variants = p.variants || [];
  const totalStock = variants.reduce((sum, v) => sum + Math.max(0, Math.round(Number(v.stock) || 0)), 0);
  const notes = normalizeNotes(p.notes);
  return [
    id, p.sku, p.slug, p.name, p.brand || 'Ramat Essence Luxe', p.category || 'Eau de Parfum',
    p.concentration || '', p.description || p.shortDescription || '', p.shortDescription || '',
    JSON.stringify(notes), (p.sizeMl !== undefined && p.sizeMl !== null) ? Number(p.sizeMl) : (parseMl(p.defaultSize) || 1), Math.round(Number(p.priceNgn !== undefined ? p.priceNgn : (variants[0] ? variants[0].priceNgn : 0)) * 100),
    p.imageUrl || '', JSON.stringify(p.gallery && p.gallery.length ? p.gallery : [p.imageUrl].filter(Boolean)),
    totalStock, Boolean(p.active), Boolean(p.featured), Boolean(p.newArrival),
    p.inspiredBy || '', p.scentFamily || 'Amber & Gourmand', p.gender || 'Unisex',
    p.longevityHours || '', Boolean(p.bestseller), p.defaultSize || (variants[0] ? variants[0].size : ''),
    Math.max(0, Math.round(Number(p.sortOrder || 0))), p.badge || ''
  ];
}

const INSERT_PRODUCT_SQL = `INSERT INTO products(
  id, sku, slug, name, brand, category, concentration, description, short_description, notes,
  size_ml, price_kobo, image_url, gallery_urls, stock_qty, active, featured, new_arrival,
  inspired_by, scent_family, gender, longevity_hours, bestseller, default_size, sort_order, badge
) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb,$11,$12,$13,$14::jsonb,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26)
ON CONFLICT DO NOTHING`;

async function ensureSettingsDefaults(db) {
  const marker = await getSettingRecord(db, '_store_defaults_v2', null);
  if (marker) return;

  const current = await getSettingsSections(db);
  const keysRes = await db.query('SELECT key FROM store_settings');
  const presentKeys = new Set(keysRes.rows.map((r) => r.key));

  // Merge carefully so pre-existing non-empty settings are never overwritten.
  for (const key of PUBLIC_KEYS) {
    const isMissingRow = !presentKeys.has(key);
    let value = current[key];
    if (isMissingRow) {
      value = DEFAULT_SETTINGS[key];
    } else if (key === 'brand') {
      value = {
        ...DEFAULT_SETTINGS.brand,
        ...(current.brand || {}),
        heroTitle: current.brand.heroTitle || current.brand.tagline || DEFAULT_SETTINGS.brand.heroTitle,
        heroSubtitle: current.brand.heroSubtitle || DEFAULT_SETTINGS.brand.heroSubtitle,
        slogan: current.brand.slogan || DEFAULT_SETTINGS.brand.slogan,
      };
    } else if (key === 'contact') {
      value = {
        ...DEFAULT_SETTINGS.contact,
        ...(current.contact || {}),
        whatsapp: String(current.contact.whatsapp || '').trim() || DEFAULT_SETTINGS.contact.whatsapp,
        email: String(current.contact.email || '').trim() || DEFAULT_SETTINGS.contact.email,
        secondaryEmail: current.contact.secondaryEmail || DEFAULT_SETTINGS.contact.secondaryEmail,
      };
    } else if (key === 'delivery') {
      const zones = Array.isArray(current.delivery.zones) ? current.delivery.zones : [];
      value = {
        ...DEFAULT_SETTINGS.delivery,
        ...(current.delivery || {}),
        zones: zones.length ? zones : DEFAULT_DELIVERY_ZONES,
      };
    } else if (key === 'seo') {
      value = {
        ...DEFAULT_SETTINGS.seo,
        ...(current.seo || {}),
      };
    } else if (key === 'returnPolicy') {
      value = typeof current.returnPolicy === 'string' && current.returnPolicy.trim() ? current.returnPolicy : DEFAULT_RETURN_POLICY;
    } else if (key === 'reviewsGallery') {
      value = Array.isArray(current.reviewsGallery) ? current.reviewsGallery : [];
    }
    await saveSection(db, key, value);
  }
  // Ensure non-public returnPolicy row isn't stored empty without defaults on first run.
  const rp = await getSettingRecord(db, 'returnPolicy', undefined);
  if (rp === undefined || rp === null || rp === '') {
    await saveSection(db, 'returnPolicy', DEFAULT_RETURN_POLICY);
  }
  await setSettingRecord(db, '_store_defaults_v2', { appliedAt: new Date().toISOString() }, false);
}

async function ensureAdminUsers(db, config) {
  const envEmail = String(process.env.ADMIN_EMAIL || config.adminEmail || '').trim().toLowerCase();
  const envPassword = String(process.env.ADMIN_PASSWORD || config.adminPassword || '');

  if (envEmail && envPassword) {
    const hash = await bcrypt.hash(envPassword, 12);
    await db.query(
      `INSERT INTO app_users(email, password_hash, role, full_name)
       VALUES ($1, $2, 'admin', 'Store Administrator')
       ON CONFLICT (email) DO UPDATE SET role = 'admin'`,
      [envEmail, hash]
    );
    // Note: ON CONFLICT above never overwrites password_hash for an existing user!
  }

  // In non-production local/preview databases only: if no admin exists yet, create a local preview admin once.
  const isProduction = config.isProduction !== undefined ? config.isProduction : process.env.NODE_ENV === 'production';
  if (!isProduction) {
    const admins = await db.query("SELECT id FROM app_users WHERE role = 'admin' LIMIT 1");
    if (!admins.rowCount) {
      const localEmail = (envEmail && envPassword) ? envEmail : (config.localAdminEmail || 'admin@ramatessence.local');
      const localPass = (envEmail && envPassword) ? envPassword : (config.localAdminPassword || 'Admin12345!');
      const hash = await bcrypt.hash(localPass, 12);
      await db.query(
        `INSERT INTO app_users(email, password_hash, role, full_name)
         VALUES ($1, $2, 'admin', 'Store Administrator')
         ON CONFLICT (email) DO UPDATE SET role = 'admin'`,
        [localEmail, hash]
      );
      console.log(`Local preview admin ready: ${localEmail} (set ADMIN_EMAIL and ADMIN_PASSWORD on Render).`);
    }
  }
}

async function ensureCatalogAndContent(db) {
  const marker = await getSettingRecord(db, '_catalog_seed_v1', null);
  if (!marker) {
    await db.withTransaction(async (client) => {
      for (const p of PRODUCTS_SEED) {
        const existing = await client.query('SELECT id FROM products WHERE LOWER(slug) = LOWER($1) OR UPPER(sku) = UPPER($2)', [p.slug, p.sku]);
        if (!existing.rowCount) {
          const params = productInsertParams({ ...p, active: p.active !== false, priceNgn: p.priceNgn !== undefined ? p.priceNgn : (p.variants && p.variants[0] ? p.variants[0].priceNgn : p.priceNgn) }, require('crypto').randomUUID());
          await client.query(INSERT_PRODUCT_SQL, params);
        }
      }
      // Populate variants for every product that still has none (covers pre-existing legacy rows safely).
      const rows = await client.query('SELECT * FROM products ORDER BY created_at ASC');
      for (const row of rows.rows) {
        const seed = PRODUCTS_SEED.find((s) => s.slug === row.slug);
        const variants = seed ? seed.variants : [{ size: `${row.size_ml || 50}ml`, priceNgn: Number(row.price_kobo) / 100, stock: Number(row.stock_qty || 0) }];
        let idx = 0;
        for (const v of variants) {
          await client.query(
            `INSERT INTO product_variants(product_id, size, price_kobo, stock_qty, sort_order)
             VALUES ($1, $2, $3, $4, $5) ON CONFLICT (product_id, size) DO NOTHING`,
            [row.id, v.size, Math.round(Number(v.priceNgn) * 100), Math.max(0, Math.round(Number(v.stock) || 0)), idx++]
          );
        }
        const defaultSize = (variants.find((v) => v.size === row.default_size) ? row.default_size : null) || (variants[0] && variants[0].size) || '';
        const chosenVariant = variants.find((v) => v.size === defaultSize) || variants[0];
        await client.query(
          `UPDATE products SET default_size = $1,
            price_kobo = COALESCE($2, price_kobo)
           WHERE id = $3`,
          [defaultSize, chosenVariant ? Math.round(Number(chosenVariant.priceNgn) * 100) : null, row.id]
        );
      }
      // Journal posts seeded once into blog_posts table so they are DB-backed and editable.
      for (const post of POSTS_SEED) {
        await insertPostIfMissing(client, post);
      }
    });
    await setSettingRecord(db, '_catalog_seed_v1', { count: PRODUCTS_SEED.length }, false);
  }

  // Keep every product safe: always at least 1 variant and a valid default_size pointing to an existing variant.
  const orphaned = await db.query(`SELECT p.id, p.size_ml, p.price_kobo, p.stock_qty, p.default_size
    FROM products p WHERE NOT EXISTS (SELECT 1 FROM product_variants pv WHERE pv.product_id = p.id)`);
  for (const row of orphaned.rows) {
    const size = row.default_size || `${row.size_ml || 50}ml`;
    await db.query(
      `INSERT INTO product_variants(product_id, size, price_kobo, stock_qty, sort_order) VALUES ($1,$2,$3,$4,0) ON CONFLICT (product_id, size) DO NOTHING`,
      [row.id, size, Number(row.price_kobo), Math.max(0, Number(row.stock_qty || 0))]
    );
    await db.query('UPDATE products SET default_size = $1 WHERE id = $2', [size, row.id]);
  }
}

async function insertPostIfMissing(client, post) {
  const publishedAt = post.publishedAt && /^\d{4}-\d{2}-\d{2}/.test(post.publishedAt)
    ? new Date(`${post.publishedAt}T10:00:00Z`).toISOString()
    : new Date().toISOString();
  await client.query(
    `INSERT INTO blog_posts(slug, title, category, meta_description, excerpt, cover_image, cover_alt, author, reading_minutes, intro, sections, conclusion, published, published_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb,$11::jsonb,$12::jsonb,TRUE,$13::timestamptz)
     ON CONFLICT (slug) DO NOTHING`,
    [post.slug, post.title, post.category || 'Journal', post.metaDescription || post.excerpt || '', post.excerpt || '',
      post.coverImage || '', post.coverAlt || post.title, post.author || 'Ramat Essence Luxe Journal', post.readingMinutes || 5,
      JSON.stringify(post.intro || []), JSON.stringify(post.sections || []), JSON.stringify(post.conclusion || []), publishedAt]
  );
}

async function ensureRound2Defaults(db) {
  const marker = await getSettingRecord(db, '_store_defaults_r2_v1', null);
  if (marker) return;

  const current = await getSettingsSections(db);
  const nextBrand = {
    ...DEFAULT_SETTINGS.brand,
    ...current.brand,
    heroSlides: Array.isArray(current.brand.heroSlides) && current.brand.heroSlides.length ? current.brand.heroSlides : DEFAULT_HERO_SLIDES,
    cacLabel: current.brand.cacLabel !== undefined ? current.brand.cacLabel : 'CAC Registered Business',
  };
  await saveSection(db, 'brand', nextBrand);

  const curSocial = current.social || {};
  const nextSocial = {
    instagram: (!curSocial.instagram || /instagram\.com\/(ramat_essence|ramatessenceluxe)(\/|$|\?)/i.test(curSocial.instagram))
      ? 'https://www.instagram.com/ramatessenceluxe'
      : curSocial.instagram,
    tiktok: (!curSocial.tiktok || /@ramatessenceluxe(\b|$)/i.test(curSocial.tiktok))
      ? 'https://www.tiktok.com/@ramatesseceluxe'
      : curSocial.tiktok,
    facebook: curSocial.facebook || 'https://www.facebook.com/profile.php?id=61597999071946',
    googleBusiness: curSocial.googleBusiness || 'https://maps.app.goo.gl/wLdWUsgu3LgF5djXA?g_st=ac',
  };
  await saveSection(db, 'social', nextSocial);

  const curEmail = String(current.contact?.email || '').trim().toLowerCase();
  const keepCustomEmail = curEmail && curEmail !== 'kadriramat44@gmail.com';
  await saveSection(db, 'contact', {
    ...current.contact,
    email: keepCustomEmail ? current.contact.email : 'ramatluxeessence44@gmail.com',
    secondaryEmail: '',
  });

  if (!Array.isArray(current.reviewsGallery) || !current.reviewsGallery.length) {
    await saveSection(db, 'reviewsGallery', DEFAULT_WHATSAPP_REVIEWS);
  }

  await setSettingRecord(db, '_store_defaults_r2_v1', { appliedAt: new Date().toISOString() }, false);
}

async function ensureRound3Defaults(db) {
  const marker = await getSettingRecord(db, '_store_defaults_r3_v1', null);
  if (marker) return;

  const current = await getSettingsSections(db);
  const cleanedSlides = (Array.isArray(current.brand.heroSlides) ? current.brand.heroSlides : [])
    .filter((s) => s && typeof s.image === 'string' && !/hero-pov-lifestyle|hero-gift-luxury|brand-signature-flyer|\/wa-review-/i.test(s.image));

  // If the existing slides were just our old default bottle/muse pair, use the fresh
  // bright 3-slide set (lady in yellow first). If admin uploaded custom images,
  // keep their clean custom slides and still strip POV text-banners, shopping bags & flyers.
  const nonDefaultImages = cleanedSlides.filter(
    (s) => !['/assets/brand/hero-bottle.webp', '/assets/brand/hero-lady-yellow.webp', '/assets/brand/hero-gift-luxury.webp', '/assets/brand/brand-signature-flyer.webp'].includes(s.image)
  );
  const heroSlides = !cleanedSlides.length || !nonDefaultImages.length
    ? DEFAULT_HERO_SLIDES
    : cleanedSlides.slice(0, 12);

  const heroSubtitle = (!current.brand.heroSubtitle || current.brand.heroSubtitle === OLD_DEFAULT_SUBTITLE)
    ? DEFAULT_SETTINGS.brand.heroSubtitle
    : current.brand.heroSubtitle;

  const nextBrand = {
    ...current.brand,
    heroSlides,
    heroSubtitle,
    cacLabel: current.brand.cacLabel || 'CAC Registered Business',
    cacRegNumber: current.brand.cacRegNumber || '8147467',
    cacBusinessName: current.brand.cacBusinessName || 'RAMAT_ESSENCE-LUXE',
  };
  await saveSection(db, 'brand', nextBrand);
  await setSettingRecord(db, '_store_defaults_r3_v1', { appliedAt: new Date().toISOString() }, false);
}

async function ensureRound3Catalog(db) {
  const marker = await getSettingRecord(db, '_catalog_round3_v1', null);
  if (!marker) {
    const crypto = require('crypto');
    await db.withTransaction(async (client) => {
      // Strip the old negative disclaimer line from every product description.
      await client.query(
        `UPDATE products SET description = REPLACE(description, $1, '') WHERE description LIKE '%not an original designer-brand bottle%'`,
        [DISCLAIMER_SNIPPET]
      );

      // Curate the 4 existing seed items that get clean images (runs once).
      for (const u of PRODUCT_UPDATES) {
        const r = await client.query('SELECT id FROM products WHERE UPPER(sku) = UPPER($1)', [u.sku]);
        if (!r.rowCount) continue;
        const productId = r.rows[0].id;

        // Replace their old variant list (safe: order_items keep their own snapshots).
        await client.query('DELETE FROM product_variants WHERE product_id = $1', [productId]);
        let vi = 0;
        for (const v of u.variants) {
          await client.query(
            `INSERT INTO product_variants(product_id, size, price_kobo, stock_qty, sort_order)
             VALUES ($1, $2, $3, $4, $5) ON CONFLICT (product_id, size) DO NOTHING`,
            [productId, v.size, Math.round(Number(v.priceNgn) * 100), Math.max(0, Math.round(Number(v.stock) || 0)), vi++]
          );
        }
        const chosen = u.variants.find((v) => v.size === u.defaultSize) || u.variants[0];
        const sizeMl = (u.sizeMl !== undefined && u.sizeMl !== null) ? Number(u.sizeMl) : (parseMl(chosen.size) || 1);

        await client.query(
          `UPDATE products SET
            name = $1, category = $2, concentration = $3, short_description = $4, description = $5,
            image_url = $6, gallery_urls = $7::jsonb, scent_family = $8, gender = $9, longevity_hours = $10,
            inspired_by = $11, badge = $12, featured = $13, bestseller = $14, new_arrival = $15,
            sort_order = $16, default_size = $17, price_kobo = $18, size_ml = $19, notes = $20::jsonb,
            active = TRUE, stock_qty = $21
           WHERE id = $22`,
          [
            u.name, u.category, u.concentration, u.shortDescription, u.description,
            u.imageUrl, JSON.stringify([u.imageUrl]), u.scentFamily, u.gender, u.longevityHours,
            u.inspiredBy || '', u.badge || '', Boolean(u.featured), Boolean(u.bestseller), Boolean(u.newArrival),
            Number(u.sortOrder || 0), chosen.size, Math.round(Number(chosen.priceNgn) * 100), sizeMl,
            JSON.stringify(normalizeNotes(u.notes)),
            u.variants.reduce((sum, v) => sum + Math.max(0, Math.round(Number(v.stock) || 0)), 0),
            productId,
          ]
        );
      }

      // Insert the 8 brand-new studio single bottles (never duplicating by sku or slug).
      for (const p of NEW_PRODUCTS) {
        const found = await client.query(
          'SELECT id FROM products WHERE LOWER(slug) = LOWER($1) OR UPPER(sku) = UPPER($2)',
          [p.slug, p.sku]
        );
        let productId;
        if (!found.rowCount) {
          const id = crypto.randomUUID();
          const params = productInsertParams({ ...p, active: true, priceNgn: p.variants[0].priceNgn }, id);
          await client.query(INSERT_PRODUCT_SQL, params);
          productId = id;
          let vi = 0;
          for (const v of p.variants) {
            await client.query(
              `INSERT INTO product_variants(product_id, size, price_kobo, stock_qty, sort_order)
               VALUES ($1, $2, $3, $4, $5) ON CONFLICT (product_id, size) DO NOTHING`,
              [productId, v.size, Math.round(Number(v.priceNgn) * 100), Math.max(0, Math.round(Number(v.stock) || 0)), vi++]
            );
          }
        }
      }

      // Hide bags, uncapped nozzle refills and cluttered non-studio seed photos from public shop.
      await client.query('UPDATE products SET active = FALSE, featured = FALSE, bestseller = FALSE WHERE slug = ANY($1::text[])', [DEACTIVATED_SLUGS]);
    });
    await setSettingRecord(db, '_catalog_round3_v1', { activeTarget: 12, updatedAt: new Date().toISOString() }, false);
  }

  // Give blog cards bright white/gold/marble covers on live databases once.
  const postMarker = await getSettingRecord(db, '_posts_round3_v1', null);
  if (!postMarker) {
    const covers = [
      '/assets/brand/hero-gold-signature.webp',
      '/assets/products/velvet-dominion-pure-perfume-oil-50ml.webp',
      '/assets/products/yum-boujee-marshmallow-81-50ml.webp',
    ];
    const rows = await db.query('SELECT slug, cover_image FROM blog_posts ORDER BY created_at ASC');
    let idx = 0;
    for (const row of rows.rows) {
      if (!row.cover_image || row.cover_image.includes('aistudio') || row.cover_image.includes('hero-bottle')) {
        await db.query('UPDATE blog_posts SET cover_image = $1 WHERE slug = $2', [covers[idx % covers.length], row.slug]);
      }
      idx++;
    }
    await setSettingRecord(db, '_posts_round3_v1', { updatedAt: new Date().toISOString() }, false);
  }
}


// Round 5 storefront settings refresh (runs ONCE via its own marker, never touches old markers).
// Updates hero slides to bottle-first carousel and hero subtext. The free-delivery threshold
// stays at ₦120,000 (client decision) — any stored value (default or Admin-custom) is preserved.
async function ensureRound5Defaults(db) {
  const marker = await getSettingRecord(db, '_store_defaults_r5_v1', null);
  if (marker) return;

  const current = await getSettingsSections(db);
  const curSlides = Array.isArray(current.brand.heroSlides) ? current.brand.heroSlides : [];
  const hasCustomUploaded = curSlides.some((s) => s && typeof s.image === 'string' && s.image.startsWith('/media/'));
  const heroSlides = hasCustomUploaded
    ? curSlides.filter((s) => s && typeof s.image === 'string' && !/hero-pov-lifestyle|hero-gift-luxury|brand-signature-flyer|hero-bottle|hero-lady-yellow|\/wa-review-/i.test(s.image))
    : DEFAULT_HERO_SLIDES;

  const curSubtitle = String(current.brand.heroSubtitle || '').trim();
  const heroSubtitle = (!curSubtitle || curSubtitle === OLD_DEFAULT_SUBTITLE || curSubtitle === OLD_ROUND3_HERO_SUBTITLE)
    ? DEFAULT_HERO_SUBTITLE
    : current.brand.heroSubtitle;

  const nextBrand = {
    ...current.brand,
    heroTitle: 'Smell Like Luxury. Feel Like Royalty.',
    heroSubtitle,
    heroSlides: heroSlides.length ? heroSlides : DEFAULT_HERO_SLIDES,
  };
  await saveSection(db, 'brand', nextBrand);

  const threshold = Number(current.delivery?.freeShippingThresholdNgn);
  const nextDelivery = {
    ...current.delivery,
    zones: Array.isArray(current.delivery?.zones) && current.delivery.zones.length ? current.delivery.zones : DEFAULT_DELIVERY_ZONES,
    freeShippingThresholdNgn: Number.isFinite(threshold) && threshold > 0 ? threshold : DEFAULT_FREE_SHIPPING_THRESHOLD_NGN,
  };
  await saveSection(db, 'delivery', nextDelivery);

  await setSettingRecord(db, '_store_defaults_r5_v1', { appliedAt: new Date().toISOString() }, false);
}

// Round 8 storefront refresh (runs ONCE via its own marker, never touches old markers).
// Sets the client-provided Instagram + Google Business Profile links and expands the
// hero carousel to the 5-slide bottle set. Admin-custom uploaded (/media/) hero slides
// and any other custom Instagram handle are preserved.
const R8_INSTAGRAM_URL = 'https://www.instagram.com/ramatessenceluxe';
const R8_GOOGLE_BUSINESS_URL = 'https://maps.app.goo.gl/wLdWUsgu3LgF5djXA?g_st=ac';

async function ensureRound8Defaults(db) {
  const marker = await getSettingRecord(db, '_store_defaults_r8_v1', null);
  if (marker) return;

  const current = await getSettingsSections(db);
  const curSlides = Array.isArray(current.brand.heroSlides) ? current.brand.heroSlides : [];
  const hasCustomUploaded = curSlides.some((s) => s && typeof s.image === 'string' && s.image.startsWith('/media/'));
  if (!hasCustomUploaded) {
    await saveSection(db, 'brand', { ...current.brand, heroSlides: DEFAULT_HERO_SLIDES });
  }

  const curIg = String(current.social?.instagram || '');
  const knownIg = /instagram\.com\/(ramat_essence|ramatessenceluxe)(\/|$|\?)/i.test(curIg);
  const nextSocial = {
    ...(current.social || {}),
    instagram: (!curIg || knownIg) ? R8_INSTAGRAM_URL : curIg,
    googleBusiness: String(current.social?.googleBusiness || '').startsWith('https://') ? current.social.googleBusiness : R8_GOOGLE_BUSINESS_URL,
  };
  await saveSection(db, 'social', nextSocial);

  await setSettingRecord(db, '_store_defaults_r8_v1', { appliedAt: new Date().toISOString() }, false);
}

// Round 5 Velvet Dominion size switch (50ml -> 30ml) on existing catalog rows in place,
// keeping the product active, preserving its live price and stock, and pointing to the new
// retouched 30ML sticker image. Never deactivates or inserts extra products (keeps 12 active).
async function ensureRound5Catalog(db) {
  const marker = await getSettingRecord(db, '_catalog_round5_v1', null);
  if (marker) return;

  await db.withTransaction(async (client) => {
    const found = await client.query(
      `SELECT id, price_kobo, stock_qty, active FROM products
       WHERE LOWER(slug) = LOWER('velvet-dominion-pure-perfume-oil-50ml') OR UPPER(sku) = UPPER('REL-VD50-R3')`
    );
    for (const row of found.rows) {
      const vs = await client.query('SELECT price_kobo, stock_qty FROM product_variants WHERE product_id = $1 ORDER BY sort_order ASC, size ASC', [row.id]);
      const priceKobo = vs.rowCount ? Number(vs.rows[0].price_kobo) : Number(row.price_kobo);
      const stockQty = vs.rowCount
        ? vs.rows.reduce((sum, v) => sum + Math.max(0, Number(v.stock_qty) || 0), 0)
        : Math.max(0, Number(row.stock_qty) || 0);

      await client.query('DELETE FROM product_variants WHERE product_id = $1', [row.id]);
      await client.query(
        `INSERT INTO product_variants(product_id, size, price_kobo, stock_qty, sort_order)
         VALUES ($1, '30ml', $2, $3, 0) ON CONFLICT (product_id, size) DO NOTHING`,
        [row.id, priceKobo, stockQty]
      );
      await client.query(
        `UPDATE products SET
           name = $1, concentration = $2, short_description = $3, description = $4,
           image_url = $5, gallery_urls = $6::jsonb, default_size = '30ml', size_ml = 30,
           badge = 'Pure Perfume Oil', active = TRUE, stock_qty = $7
         WHERE id = $8`,
        [VD_30ML_NAME, VD_30ML_CONCENTRATION, VD_30ML_SHORT, VD_30ML_DESC, VD_30ML_IMAGE, JSON.stringify([VD_30ML_IMAGE]), stockQty, row.id]
      );
    }
    // Also update deactivated combo row variant text only if present (never reactivates it).
    await client.query(
      `UPDATE products SET
         short_description = REPLACE(short_description, 'Velvet Dominion (50ml perfume oil)', 'Velvet Dominion (30ml perfume oil)')
       WHERE slug = 'oud-inferno-velvet-dominion'`
    );
    await client.query(
      `UPDATE blog_posts SET cover_image = $1 WHERE cover_image = '/assets/products/velvet-dominion-pure-perfume-oil-50ml.webp'`,
      [VD_30ML_IMAGE]
    );
  });

  await setSettingRecord(db, '_catalog_round5_v1', { appliedAt: new Date().toISOString(), velvetSize: '30ml' }, false);
}

async function ensureSeed(db, config = {}) {
  await ensureSettingsDefaults(db);
  await ensureRound2Defaults(db);
  await ensureRound3Defaults(db);
  await ensureRound5Defaults(db);
  await ensureRound8Defaults(db);
  await ensureAdminUsers(db, config);
  await ensureCatalogAndContent(db);
  await ensureRound3Catalog(db);
  await ensureRound5Catalog(db);
}

module.exports = { ensureSeed, ensureRound3Defaults, ensureRound3Catalog, ensureRound5Defaults, ensureRound5Catalog, ensureRound8Defaults, parseMl, normalizeNotes, productInsertParams, insertPostIfMissing, POSTS_SEED, PRODUCTS_SEED };

if (require.main === module) {
  (async () => {
    const { createDatabase } = require('./db');
    const { migrateDatabase } = require('./migrate');
    const db = await createDatabase({});
    try {
      await migrateDatabase(db);
      await ensureSeed(db, {});
      console.log('Database migrations and seed completed.');
    } finally {
      await db.close();
    }
  })().catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  });
}
