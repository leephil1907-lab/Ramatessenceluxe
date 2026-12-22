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
} = require('./settings');

const PRODUCTS_SEED = JSON.parse(fs.readFileSync(path.join(__dirname, 'seed', 'products.json'), 'utf8'));
const POSTS_SEED = JSON.parse(fs.readFileSync(path.join(__dirname, 'seed', 'posts.json'), 'utf8'));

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
    JSON.stringify(notes), p.sizeMl || parseMl(p.defaultSize) || 1, Math.round(Number(p.priceNgn || 0) * 100),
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
          const params = productInsertParams({ ...p, active: true }, require('crypto').randomUUID());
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
        const defaultSize = row.default_size || (variants[0] && variants[0].size) || '';
        await client.query('UPDATE products SET default_size = $1 WHERE id = $2 AND (default_size IS NULL OR default_size = $3)', [defaultSize, row.id, '']);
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
    instagram: (!curSocial.instagram || /instagram\.com\/ramatessenceluxe/i.test(curSocial.instagram))
      ? 'https://www.instagram.com/ramat_essence'
      : curSocial.instagram,
    tiktok: (!curSocial.tiktok || /@ramatessenceluxe(\b|$)/i.test(curSocial.tiktok))
      ? 'https://www.tiktok.com/@ramatesseceluxe'
      : curSocial.tiktok,
    facebook: curSocial.facebook || 'https://www.facebook.com/profile.php?id=61597999071946',
    googleBusiness: curSocial.googleBusiness || '',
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

async function ensureSeed(db, config = {}) {
  await ensureSettingsDefaults(db);
  await ensureRound2Defaults(db);
  await ensureAdminUsers(db, config);
  await ensureCatalogAndContent(db);
}

module.exports = { ensureSeed, parseMl, normalizeNotes, productInsertParams, insertPostIfMissing, POSTS_SEED, PRODUCTS_SEED };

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
