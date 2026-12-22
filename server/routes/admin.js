const { h, text, emailClean, isEmail, slugify, HttpError, multiline, validImageUrl } = require('../util');
const { isUuid, loadProductsWithVariants, attachOrderItems, reviewDto, postDto, ngnFromKobo } = require('../dto');
const { normalizeNotes } = require('../seed');
const { getSettingsSections, saveSection, sanitizeSettingsInput, getPublicConfig } = require('../settings');
const { processAndStoreImage } = require('../imageStore');
const { placeOrder, markOrderPaid, cancelOrder, restoreStockInTx } = require('../orderService');
const {
  paymentConfirmedEmail, orderStatusEmail, invoiceEmailHtml, paymentFailedEmail,
  marketingEmail, EMAIL_TEMPLATE_CATALOG, buildEventPreviewHtml, emailShell,
} = require('../email');
const { ensureInvoiceForOrder, createManualInvoice, renderPrintableInvoice, renderOrderReceipt, renderOrderInvoiceHtml, makeReceiptNumber } = require('../invoices');

const PAYMENT_STATUSES = ['pending', 'awaiting_verification', 'paid', 'failed', 'refunded'];
const ORDER_STATUSES = ['pending', 'processing', 'shipped', 'delivered', 'fulfilled', 'cancelled', 'refunded'];
const SECTION_KEYS = ['brand', 'contact', 'social', 'payments', 'delivery', 'returnPolicy', 'reviewsGallery', 'seo', 'tracking'];

function toStrList(val) {
  if (Array.isArray(val)) return val.map((v) => String(v || '').trim()).filter(Boolean).slice(0, 40);
  if (typeof val === 'string') return val.split(/[,\n]/).map((s) => s.trim()).filter(Boolean).slice(0, 40);
  return [];
}

function buildNotes(input) {
  if (input && !Array.isArray(input) && typeof input === 'object') {
    return { top: toStrList(input.top), heart: toStrList(input.heart), base: toStrList(input.base) };
  }
  return normalizeNotes(input || {});
}

function cleanVariants(input, fallbackSizeMl, fallbackPriceNgn, defaultSize) {
  let list = [];
  if (Array.isArray(input)) {
    list = input.map((v) => ({
      size: text(v?.size, 120),
      priceNgn: Math.round(Number(v?.priceNgn)),
      stock: Math.round(Number(v?.stock ?? v?.stockQty ?? 0)),
    }));
  }
  if (!list.length && Number(fallbackPriceNgn) >= 1 && fallbackPriceNgn !== undefined) {
    const sz = defaultSize ? String(defaultSize).trim() : `${Number(fallbackSizeMl || 50)}ml`;
    list = [{ size: sz, priceNgn: Math.round(Number(fallbackPriceNgn)), stock: Math.max(0, Math.round(Number(input?.stockFallback || 0))) }];
  }
  // Merge duplicates by size keeping highest stock input? Better reject duplicate sizes for clarity.
  const seen = new Set();
  for (const v of list) {
    if (!v.size) throw new HttpError(400, 'Every variant must have a size label (e.g. "50ml" or "10ml Oil").');
    const key = v.size.toLowerCase();
    if (seen.has(key)) throw new HttpError(400, `Variant size "${v.size}" is listed more than once.`);
    seen.add(key);
    if (!Number.isFinite(v.priceNgn) || v.priceNgn < 1 || v.priceNgn > 100000000) throw new HttpError(400, `Please enter a valid selling price (₦1 or higher) for size "${v.size}".`);
    if (!Number.isFinite(v.stock) || v.stock < 0 || v.stock > 1000000) throw new HttpError(400, `Please enter a stock quantity of 0 or more for size "${v.size}".`);
  }
  if (!list.length) throw new HttpError(400, 'Add at least one size variant with a price and stock quantity.');
  return list;
}

function productParams(b, existing) {
  const base = existing || {};
  const name = b.name !== undefined ? text(b.name, 180) : (base.name || '');
  if (name.length < 2) throw new HttpError(400, 'Product name is required (at least 2 characters).');

  const variantsInput = b.variants !== undefined ? b.variants : (existing ? existing.variants : undefined);
  const fallbackPrice = b.priceNgn !== undefined ? Number(b.priceNgn) : (existing ? existing.priceNgn : NaN);
  const fallbackSizeMl = b.sizeMl !== undefined ? Number(b.sizeMl) : (existing ? existing.sizeMl : 50);
  const defSize = b.defaultSize !== undefined ? text(b.defaultSize, 120) : (existing ? existing.defaultSize : '');
  const variants = cleanVariants(variantsInput, fallbackSizeMl, fallbackPrice, defSize);

  let chosenDefault = variants.find((v) => v.size === defSize);
  if (!chosenDefault) chosenDefault = variants[0];

  const sku = b.sku !== undefined ? text(b.sku, 60) : (base.sku || '');
  if (!sku || !/^[A-Za-z0-9\-_]+$/.test(sku)) throw new HttpError(400, 'SKU is required and must contain only letters, numbers, dashes, or underscores.');

  // Accept both camelCase (admin UI) and snake_case (image_url / gallery_urls API integrations).
  const imageUrlRaw = b.image_url !== undefined ? b.image_url : b.imageUrl;
  const imageUrl = imageUrlRaw !== undefined ? text(imageUrlRaw, 800) : (base.imageUrl || '');
  const galleryRaw = b.gallery_urls !== undefined ? b.gallery_urls : b.gallery;
  const rawGallery = galleryRaw !== undefined ? toStrList(galleryRaw) : (base.gallery || []);
  const gallery = Array.from(new Set([imageUrl, ...rawGallery.map((u) => String(u).trim()).filter(Boolean)].filter(Boolean))).slice(0, 12);
  if (!imageUrl) throw new HttpError(400, 'Please add at least a main product photo (upload a JPG/PNG or enter an image URL).');

  const defaultSizeNum = Number(String(chosenDefault.size).replace(/[^0-9.]/g, ''));
  const shortDescription = b.shortDescription !== undefined ? text(b.shortDescription, 600) : (base.shortDescription || '');
  const description = b.description !== undefined ? text(b.description, 6000) : (base.description || shortDescription);

  return {
    sku: sku.toUpperCase(),
    slug: b.slug ? slugify(b.slug) : (existing && !b.name ? base.slug : slugify(name)),
    name,
    brand: b.brand !== undefined ? (text(b.brand, 100) || 'Ramat Essence Luxe') : (base.brand || 'Ramat Essence Luxe'),
    inspiredBy: b.inspiredBy !== undefined ? text(b.inspiredBy, 180) : (base.inspiredBy || ''),
    category: b.category !== undefined ? (text(b.category, 80) || 'Signature Collection') : (base.category || 'Signature Collection'),
    scentFamily: b.scentFamily !== undefined ? (text(b.scentFamily, 80) || 'Amber & Gourmand') : (base.scentFamily || 'Amber & Gourmand'),
    gender: b.gender !== undefined ? (['Men', 'Women', 'Unisex'].includes(b.gender) ? b.gender : 'Unisex') : (base.gender || 'Unisex'),
    concentration: b.concentration !== undefined ? text(b.concentration, 100) : (base.concentration || ''),
    longevityHours: b.longevityHours !== undefined ? text(b.longevityHours, 60) : (base.longevityHours || ''),
    shortDescription: shortDescription || description.slice(0, 220),
    description: description || name,
    notes: b.notes !== undefined ? buildNotes(b.notes) : buildNotes(base.notes || {}),
    sizeMl: Number.isFinite(defaultSizeNum) && defaultSizeNum > 0 && defaultSizeNum < 1000 ? defaultSizeNum : (Number.isFinite(Number(fallbackSizeMl)) ? Number(fallbackSizeMl) : 50),
    priceKobo: chosenDefault.priceNgn * 100,
    imageUrl: gallery[0],
    gallery,
    stockQty: variants.reduce((s, v) => s + v.stock, 0),
    active: b.active !== undefined ? Boolean(b.active) : (base.active !== undefined ? Boolean(base.active) : true),
    featured: b.featured !== undefined ? Boolean(b.featured) : Boolean(base.featured),
    bestseller: b.bestseller !== undefined ? Boolean(b.bestseller) : Boolean(base.bestseller),
    newArrival: b.newArrival !== undefined ? Boolean(b.newArrival) : Boolean(base.newArrival),
    defaultSize: chosenDefault.size,
    badge: b.badge !== undefined ? text(b.badge, 60) : (base.badge || ''),
    sortOrder: b.sortOrder !== undefined ? Math.round(Number(b.sortOrder) || 0) : (base.sortOrder || 0),
    variants,
  };
}

async function writeVariants(client, productId, variants) {
  const sizes = variants.map((v) => v.size);
  // Remove variant sizes no longer present (only product_variants rows are deleted — order_items history is unaffected).
  const existing = await client.query('SELECT id, size FROM product_variants WHERE product_id = $1', [productId]);
  for (const row of existing.rows) {
    if (!sizes.includes(row.size)) {
      await client.query('DELETE FROM product_variants WHERE id = $1', [row.id]);
    }
  }
  for (let i = 0; i < variants.length; i++) {
    const v = variants[i];
    await client.query(
      `INSERT INTO product_variants(product_id, size, price_kobo, stock_qty, sort_order, updated_at)
       VALUES ($1, $2, $3, $4, $5, now())
       ON CONFLICT (product_id, size) DO UPDATE SET price_kobo = EXCLUDED.price_kobo, stock_qty = EXCLUDED.stock_qty, sort_order = EXCLUDED.sort_order, updated_at = now()`,
      [productId, v.size, v.priceNgn * 100, v.stock, i]
    );
  }
}

function bodyToEmailHtml(message, brandName, heading) {
  const clean = String(message || '').replace(/\r\n/g, '\n').trim();
  const paragraphs = clean.split(/\n\s*\n/).map((p) =>
    `<p style="font-size:14px;line-height:1.7;color:#2b2520;margin:0 0 14px;">${p.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])).replace(/\n/g, '<br/>')}</p>`
  ).join('');
  return emailShell({ brandName, heading: heading || brandName, bodyHtml: paragraphs });
}

function mountAdminRoutes(app, ctx) {
  const { db, config, auth, email, paystack } = ctx;
  const adminGuard = auth.requireAdmin;
  const parseJsonSafe = (v) => { try { return typeof v === 'string' ? JSON.parse(v) : (v || []); } catch { return []; } };

  const pubCfg = () => getPublicConfig(db, { ...config, email: { configured: email.configured } });

  // Dashboard overview with real database numbers.
  app.get('/api/admin/overview', adminGuard, h(async (_req, res) => {
    const [
      prodCount, ordersCount, revSum, pendingPay, reviewsPending, subs, msgCount, wholeCount,
    ] = await Promise.all([
      db.query('SELECT COUNT(*)::int AS c, COUNT(*) FILTER (WHERE active = TRUE)::int AS active FROM products'),
      db.query('SELECT COUNT(*)::int AS c, COUNT(*) FILTER (WHERE order_status = \'cancelled\' AND payment_status <> \'refunded\')::int AS cancelled FROM orders'),
      db.query(`SELECT COALESCE(SUM(total_kobo), 0)::bigint AS sum, COUNT(*)::int AS cnt FROM orders WHERE payment_status = 'paid' AND order_status NOT IN ('cancelled','refunded')`),
      db.query(`SELECT COUNT(*)::int AS c FROM orders WHERE payment_status IN ('pending','awaiting_verification') AND order_status <> 'cancelled'`),
      db.query(`SELECT COUNT(*)::int AS c FROM product_reviews WHERE status = 'pending'`),
      db.query(`SELECT COUNT(*) FILTER (WHERE status = 'subscribed')::int AS active, COUNT(*)::int AS total FROM newsletter_subscribers`),
      db.query(`SELECT COUNT(*) FILTER (WHERE status = 'new')::int AS unread, COUNT(*)::int AS total FROM contact_messages`),
      db.query(`SELECT COUNT(*) FILTER (WHERE status = 'new')::int AS unread, COUNT(*)::int AS total FROM wholesale_inquiries`),
    ]);

    const recentOrders = await db.query('SELECT * FROM orders ORDER BY created_at DESC LIMIT 8');
    const ordersWithItems = await attachOrderItems(db, recentOrders.rows);
    const lowVariants = await db.query(
      `SELECT v.id, v.size, v.price_kobo, v.stock_qty, p.id AS product_id, p.name, p.slug, p.image_url
       FROM product_variants v JOIN products p ON p.id = v.product_id
       WHERE v.stock_qty <= 3 AND p.active = TRUE ORDER BY v.stock_qty ASC, p.name ASC LIMIT 20`
    );
    const recentReviews = await db.query(
      `SELECT r.*, p.name AS product_name, p.slug AS product_slug FROM product_reviews r
       LEFT JOIN products p ON p.id = r.product_id ORDER BY r.created_at DESC LIMIT 6`
    );

    res.json({
      stats: {
        productsTotal: prodCount.rows[0].c,
        productsActive: prodCount.rows[0].active,
        ordersTotal: ordersCount.rows[0].c,
        paidOrdersCount: Number(revSum.rows[0].cnt),
        revenuePaidNgn: ngnFromKobo(revSum.rows[0].sum),
        awaitingActionOrders: pendingPay.rows[0].c,
        reviewsPending: reviewsPending.rows[0].c,
        subscribersActive: Number(subs.rows[0].active || 0),
        subscribersTotal: Number(subs.rows[0].total || 0),
        messagesUnread: Number(msgCount.rows[0].unread || 0),
        messagesTotal: Number(msgCount.rows[0].total || 0),
        wholesaleUnread: Number(wholeCount.rows[0].unread || 0),
        wholesaleTotal: Number(wholeCount.rows[0].total || 0),
      },
      recentOrders: ordersWithItems,
      lowStock: lowVariants.rows.map((r) => ({
        id: r.id, productId: r.product_id, productName: r.name, slug: r.slug, size: r.size,
        stock: r.stock_qty, priceNgn: ngnFromKobo(r.price_kobo), imageUrl: r.image_url,
      })),
      recentReviews: recentReviews.rows.map(reviewDto),
      integrations: {
        emailConfigured: email.configured,
        emailProvider: email.provider || 'Not configured (Resend API key missing)',
        paystackConfigured: paystack.configured,
      },
    });
  }));

  // ---------------- PRODUCTS ----------------
  app.get('/api/admin/products', adminGuard, h(async (_req, res) => {
    const list = await loadProductsWithVariants(db, { admin: true });
    res.json({ products: list });
  }));

  app.post('/api/admin/media', adminGuard, h(async (req, res) => {
    const b = req.body || {};
    const asset = await processAndStoreImage(db, {
      dataBase64: b.data || b.image || b.imageBase64 || b.dataUrl,
      fileName: b.filename || b.fileName || 'product.webp',
      kind: 'product',
    });
    res.status(201).json(asset);
  }));

  app.get('/api/admin/media/:id', adminGuard, h(async (req, res) => {
    const id = text(req.params.id, 60);
    if (!isUuid(id)) throw new HttpError(404, 'Media not found.');
    const r = await db.query('SELECT data, mime_type FROM media_assets WHERE id = $1', [id]);
    if (!r.rowCount) throw new HttpError(404, 'Media not found.');
    res.setHeader('Content-Type', r.rows[0].mime_type || 'image/webp');
    res.setHeader('Cache-Control', 'private, max-age=3600');
    res.send(Buffer.isBuffer(r.rows[0].data) ? r.rows[0].data : Buffer.from(r.rows[0].data));
  }));

  // Legacy base64 evidence table support (from orders placed before the media_assets migration).
  app.get('/api/admin/evidence/:id', adminGuard, h(async (req, res) => {
    const id = text(req.params.id, 60);
    if (!isUuid(id)) throw new HttpError(404, 'Evidence not found.');
    const r = await db.query('SELECT mime_type, content_base64 FROM bank_transfer_evidence WHERE id = $1', [id]);
    if (!r.rowCount) throw new HttpError(404, 'Evidence not found.');
    res.setHeader('Content-Type', r.rows[0].mime_type || 'image/jpeg');
    res.setHeader('Cache-Control', 'private, max-age=3600');
    res.send(Buffer.from(r.rows[0].content_base64, 'base64'));
  }));

  app.post('/api/admin/products', adminGuard, h(async (req, res) => {
    const clean = productParams(req.body || {}, null);
    try {
      const createdId = await db.withTransaction(async (client) => {
        let slug = clean.slug;
        let n = 1;
        while ((await client.query('SELECT 1 FROM products WHERE slug = $1', [slug])).rowCount) {
          n += 1;
          slug = `${clean.slug}-${n}`.slice(0, 95);
        }
        const ins = await client.query(
          `INSERT INTO products(
            sku, slug, name, brand, category, concentration, description, short_description, notes,
            size_ml, price_kobo, currency, image_url, gallery_urls, stock_qty, active, featured, new_arrival,
            inspired_by, scent_family, gender, longevity_hours, bestseller, default_size, sort_order, badge
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10,$11,'NGN',$12,$13::jsonb,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25) RETURNING id`,
          [
            clean.sku, slug, clean.name, clean.brand, clean.category, clean.concentration, clean.description,
            clean.shortDescription, JSON.stringify(clean.notes), clean.sizeMl, clean.priceKobo, clean.imageUrl,
            JSON.stringify(clean.gallery), clean.stockQty, clean.active, clean.featured, clean.newArrival,
            clean.inspiredBy, clean.scentFamily, clean.gender, clean.longevityHours, clean.bestseller,
            clean.defaultSize, clean.sortOrder, clean.badge,
          ]
        );
        const pid = ins.rows[0].id;
        await writeVariants(client, pid, clean.variants);
        return pid;
      });
      const items = await loadProductsWithVariants(db, { admin: true, whereExtra: 'p.id = $1', params: [createdId] });
      res.status(201).json({ product: items[0], products: await loadProductsWithVariants(db, { admin: true }) });
    } catch (err) {
      if (String(err.code || '') === '23505') {
        throw new HttpError(409, err.message.includes('products_sku_key') || err.message.includes('(sku)')
          ? `SKU "${clean.sku}" is already used by another product. Please use a unique SKU.`
          : 'A product with this slug or SKU already exists.');
      }
      throw err;
    }
  }));

  app.put('/api/admin/products/:id', adminGuard, h(async (req, res) => {
    const id = text(req.params.id, 60);
    if (!isUuid(id)) throw new HttpError(404, 'Product not found.');
    const existingRows = await loadProductsWithVariants(db, { admin: true, whereExtra: 'p.id = $1', params: [id] });
    if (!existingRows.length) throw new HttpError(404, 'Product not found.');
    const clean = productParams({ ...req.body, slug: req.body?.slug || req.body?.name || existingRows[0].slug }, existingRows[0]);
    try {
      await db.withTransaction(async (client) => {
        await client.query(
          `UPDATE products SET
            sku=$2, slug=$3, name=$4, brand=$5, category=$6, concentration=$7, description=$8, short_description=$9, notes=$10::jsonb,
            size_ml=$11, price_kobo=$12, image_url=$13, gallery_urls=$14::jsonb, stock_qty=$15, active=$16, featured=$17, new_arrival=$18,
            inspired_by=$19, scent_family=$20, gender=$21, longevity_hours=$22, bestseller=$23, default_size=$24, sort_order=$25, badge=$26, updated_at=now()
           WHERE id=$1`,
          [
            id, clean.sku, clean.slug, clean.name, clean.brand, clean.category, clean.concentration, clean.description,
            clean.shortDescription, JSON.stringify(clean.notes), clean.sizeMl, clean.priceKobo, clean.imageUrl,
            JSON.stringify(clean.gallery), clean.stockQty, clean.active, clean.featured, clean.newArrival,
            clean.inspiredBy, clean.scentFamily, clean.gender, clean.longevityHours, clean.bestseller,
            clean.defaultSize, clean.sortOrder, clean.badge,
          ]
        );
        await writeVariants(client, id, clean.variants);
      });
    } catch (err) {
      if (String(err.code || '') === '23505') throw new HttpError(409, 'That SKU or URL slug is already used by another product. Please change one of them.');
      throw err;
    }
    const items = await loadProductsWithVariants(db, { admin: true, whereExtra: 'p.id = $1', params: [id] });
    res.json({ product: items[0], products: await loadProductsWithVariants(db, { admin: true }) });
  }));

  app.patch('/api/admin/products/:id', adminGuard, h(async (req, res) => {
    req.url = `/api/admin/products/${req.params.id}`;
    // Delegate to full update logic by re-running handler pipeline via helper below:
    const id = text(req.params.id, 60);
    if (!isUuid(id)) throw new HttpError(404, 'Product not found.');
    const existingRows = await loadProductsWithVariants(db, { admin: true, whereExtra: 'p.id = $1', params: [id] });
    if (!existingRows.length) throw new HttpError(404, 'Product not found.');
    const clean = productParams(req.body || {}, existingRows[0]);
    await db.withTransaction(async (client) => {
      await client.query(
        `UPDATE products SET sku=$2, slug=$3, name=$4, brand=$5, category=$6, concentration=$7, description=$8, short_description=$9, notes=$10::jsonb,
          size_ml=$11, price_kobo=$12, image_url=$13, gallery_urls=$14::jsonb, stock_qty=$15, active=$16, featured=$17, new_arrival=$18,
          inspired_by=$19, scent_family=$20, gender=$21, longevity_hours=$22, bestseller=$23, default_size=$24, sort_order=$25, badge=$26, updated_at=now()
         WHERE id=$1`,
        [
          id, clean.sku, clean.slug, clean.name, clean.brand, clean.category, clean.concentration, clean.description,
          clean.shortDescription, JSON.stringify(clean.notes), clean.sizeMl, clean.priceKobo, clean.imageUrl,
          JSON.stringify(clean.gallery), clean.stockQty, clean.active, clean.featured, clean.newArrival,
          clean.inspiredBy, clean.scentFamily, clean.gender, clean.longevityHours, clean.bestseller,
          clean.defaultSize, clean.sortOrder, clean.badge,
        ]
      );
      await writeVariants(client, id, clean.variants);
    });
    const items = await loadProductsWithVariants(db, { admin: true, whereExtra: 'p.id = $1', params: [id] });
    res.json({ product: items[0], products: await loadProductsWithVariants(db, { admin: true }) });
  }));

  app.delete('/api/admin/products/:id', adminGuard, h(async (req, res) => {
    const id = text(req.params.id, 60);
    if (!isUuid(id)) throw new HttpError(404, 'Product not found.');
    const del = await db.query('DELETE FROM products WHERE id = $1 RETURNING id', [id]);
    if (!del.rowCount) throw new HttpError(404, 'Product not found.');
    res.json({ ok: true, deletedId: id, products: await loadProductsWithVariants(db, { admin: true }) });
  }));

  // ---------------- ORDERS ----------------
  async function getOrderDetail(orderId) {
    if (!isUuid(orderId)) throw new HttpError(404, 'Order not found.');
    const r = await db.query('SELECT * FROM orders WHERE id = $1', [orderId]);
    if (!r.rowCount) throw new HttpError(404, 'Order not found.');
    const [order] = await attachOrderItems(db, r.rows);
    const mediaReceipts = await db.query(
      `SELECT id, filename, width, height, byte_size, created_at FROM media_assets WHERE order_id = $1 AND kind = 'receipt' ORDER BY created_at DESC`,
      [orderId]
    );
    const legacyEvidence = await db.query(
      'SELECT id, file_name, mime_type, created_at FROM bank_transfer_evidence WHERE order_id = $1 ORDER BY created_at DESC',
      [orderId]
    );
    const ev = await db.query('SELECT event_type, metadata, created_at FROM order_events WHERE order_id = $1 ORDER BY created_at ASC', [orderId]);
    const inv = await db.query('SELECT id, invoice_number, created_at FROM invoices WHERE order_id = $1', [orderId]);
    return {
      order: {
        ...order,
        receipts: [
          ...mediaReceipts.rows.map((m) => ({ id: m.id, filename: m.filename, url: `/api/admin/media/${m.id}`, createdAt: m.created_at })),
          ...legacyEvidence.rows.map((m) => ({ id: m.id, filename: m.file_name, url: `/api/admin/evidence/${m.id}`, createdAt: m.created_at })),
        ],
        timeline: ev.rows.map((e) => ({ event: e.event_type, meta: e.metadata || {}, at: e.created_at })),
        invoice: inv.rowCount ? { id: inv.rows[0].id, invoiceNumber: inv.rows[0].invoice_number } : null,
      },
    };
  }

  app.get('/api/admin/orders', adminGuard, h(async (req, res) => {
    const rows = await db.query('SELECT * FROM orders ORDER BY created_at DESC LIMIT 1000');
    let orders = await attachOrderItems(db, rows.rows);
    const q = text(req.query.q || req.query.search, 120).toLowerCase();
    const ps = text(req.query.paymentStatus, 40);
    const os = text(req.query.orderStatus, 40);
    const pm = text(req.query.paymentMethod, 40);
    orders = orders.filter((o) => {
      if (ps && ps !== 'all' && o.paymentStatus !== ps) return false;
      if (os && os !== 'all' && o.orderStatus !== os) return false;
      if (pm && pm !== 'all' && o.paymentMethod !== pm) return false;
      if (q) {
        const hay = `${o.orderNumber} ${o.customerName} ${o.customerEmail} ${o.customerPhone} ${o.items.map((i) => i.name).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (orders.length) {
      const m = await db.query(`SELECT order_id, id, filename, created_at FROM media_assets WHERE kind = 'receipt' ORDER BY created_at DESC`);
      const l = await db.query('SELECT order_id, id, file_name AS filename, created_at FROM bank_transfer_evidence ORDER BY created_at DESC');
      const byOrder = new Map();
      for (const r of m.rows) {
        if (!byOrder.has(r.order_id)) byOrder.set(r.order_id, []);
        byOrder.get(r.order_id).push({ id: r.id, filename: r.filename, url: `/api/admin/media/${r.id}`, createdAt: r.created_at });
      }
      for (const r of l.rows) {
        if (!byOrder.has(r.order_id)) byOrder.set(r.order_id, []);
        byOrder.get(r.order_id).push({ id: r.id, filename: r.filename, url: `/api/admin/evidence/${r.id}`, createdAt: r.created_at });
      }
      orders = orders.map((o) => {
        const receipts = byOrder.get(o.id) || [];
        return { ...o, receiptCount: receipts.length, receipts };
      });
    }
    res.json({ orders });
  }));

  app.get('/api/admin/orders/:id', adminGuard, h(async (req, res) => {
    res.json(await getOrderDetail(text(req.params.id, 60)));
  }));

  app.patch('/api/admin/orders/:id', adminGuard, h(async (req, res) => {
    const id = text(req.params.id, 60);
    const b = req.body || {};
    const cur = await db.query('SELECT * FROM orders WHERE id = $1', [id]).catch(() => ({ rowCount: 0 }));
    if (!cur.rowCount) throw new HttpError(404, 'Order not found.');
    const before = cur.rows[0];

    let nextPay = b.paymentStatus || b.payment_status;
    let nextOrd = b.orderStatus || b.order_status;
    if (b.action === 'verify-payment') { nextPay = 'paid'; }
    if (b.action === 'reject-payment') { nextPay = b.toStatus === 'failed' ? 'failed' : 'pending'; }

    if (nextOrd === 'cancelled' && before.order_status !== 'cancelled' && before.payment_status !== 'refunded') {
      const resCancel = await cancelOrder(db, id, { reason: text(b.reason, 400) || 'Cancelled by admin', restock: b.restock !== false });
      nextOrd = resCancel.order.orderStatus;
      nextPay = resCancel.order.paymentStatus;
    }

    if (nextPay === 'refunded') {
      const changedOrd = before.order_status !== 'refunded';
      await db.withTransaction(async (client) => {
        const r = await client.query('SELECT * FROM orders WHERE id = $1 FOR UPDATE', [id]);
        if (!r.rows[0].stock_restored) {
          await restoreStockInTx(client, r.rows[0]);
          await client.query('UPDATE orders SET stock_restored = TRUE WHERE id = $1', [id]);
        }
        await client.query(`UPDATE orders SET payment_status = 'refunded', order_status = 'refunded', updated_at = now() WHERE id = $1`, [id]);
      });
      nextPay = 'refunded';
      nextOrd = 'refunded';
      void changedOrd;
    }

    if (nextPay === 'paid' && before.payment_status !== 'paid') {
      const marked = await markOrderPaid(db, id, { eventType: 'admin_payment_verified', methodNote: `Verified by ${req.authUser.email}` });
      await ensureInvoiceForOrder(db, id);
      nextPay = 'paid';
      if (!nextOrd || (nextOrd === before.order_status && marked.order.orderStatus === 'processing')) nextOrd = marked.order.orderStatus;
    }

    // Direct field updates (validated against CHECK constraints).
    const currentAfter = (await db.query('SELECT * FROM orders WHERE id = $1', [id])).rows[0];
    const finalPay = nextPay ? (PAYMENT_STATUSES.includes(nextPay) ? nextPay : before.payment_status) : currentAfter.payment_status;
    const finalOrd = nextOrd ? (ORDER_STATUSES.includes(nextOrd) ? nextOrd : currentAfter.order_status) : currentAfter.order_status;

    // Never silently un-cancel via partial side effects unless admin explicitly sets status.
    const finalDeliveredDate = ['delivered', 'fulfilled'].includes(finalOrd) ? (currentAfter.fulfilled_at || new Date()) : currentAfter.fulfilled_at;
    await db.query(
      `UPDATE orders SET payment_status = $2, order_status = $3, fulfilled_at = $4, updated_at = now() WHERE id = $1`,
      [id, finalPay, finalOrd, finalDeliveredDate]
    );

    if (finalPay !== currentAfter.payment_status || finalOrd !== currentAfter.order_status) {
      await db.query('INSERT INTO order_events(order_id, event_type, metadata) VALUES ($1, $2, $3::jsonb)', [
        id, 'status_updated', JSON.stringify({ by: req.authUser.email, paymentStatus: finalPay, orderStatus: finalOrd }),
      ]);
    }

    const detail = await getOrderDetail(id);
    const updated = detail.order;

    // Send customer notification emails honestly (never fake confirmation).
    if (b.notify !== false && updated?.customerEmail) {
      const pub = await pubCfg();
      const sections = await getSettingsSections(db);
      const mergedPub = { ...pub, brand: sections.brand, social: sections.social, contact: pub.contact, payments: pub.payments };
      const site = ctx.origin(req);
      const enriched = { ...updated, receiptNumber: makeReceiptNumber(updated.orderNumber), checkoutToken: before.checkout_token || null };
      if (nextPay === 'paid' && before.payment_status !== 'paid') {
        const msg = paymentConfirmedEmail(enriched, mergedPub, site);
        await email.sendOne({ to: updated.customerEmail, ...msg });
      } else if (finalOrd === 'cancelled' && before.order_status !== 'cancelled') {
        const msg = orderStatusEmail({ ...enriched, orderStatus: 'cancelled' }, mergedPub, site);
        await email.sendOne({ to: updated.customerEmail, ...msg });
      } else if (nextPay === 'refunded' && before.payment_status !== 'refunded') {
        const msg = orderStatusEmail({ ...enriched, paymentStatus: 'refunded', orderStatus: finalOrd === 'refunded' ? 'refunded' : finalOrd }, mergedPub, site);
        await email.sendOne({ to: updated.customerEmail, ...msg });
      } else if (finalOrd !== before.order_status) {
        const msg = orderStatusEmail(enriched, mergedPub, site);
        await email.sendOne({ to: updated.customerEmail, ...msg });
      } else if (nextPay === 'failed' && before.payment_status !== 'failed') {
        const msg = paymentFailedEmail(enriched, mergedPub, site, before.checkout_token);
        await email.sendOne({ to: updated.customerEmail, ...msg });
      } else if (nextPay && nextPay !== before.payment_status && nextPay === 'pending' && before.payment_status === 'awaiting_verification') {
        const msg = paymentFailedEmail(enriched, mergedPub, site, before.checkout_token);
        await email.sendOne({ to: updated.customerEmail, subject: `Update on payment for order ${updated.orderNumber}`, html: msg.html, text: msg.text });
      }
    }

    detail.order = (await getOrderDetail(id)).order;
    res.json({ ok: true, order: detail.order });
  }));

  // ---------------- INVOICES ----------------
  app.get('/api/admin/invoices', adminGuard, h(async (_req, res) => {
    const r = await db.query('SELECT * FROM invoices ORDER BY created_at DESC LIMIT 500');
    const out = [];
    for (const row of r.rows) {
      const s = row.snapshot || {};
      out.push({
        id: row.id,
        invoiceNumber: row.invoice_number,
        orderId: row.order_id || null,
        customerEmail: s.customerEmail || '',
        customerName: s.customerName || '',
        total: Number(s.totalNgn ?? s.total ?? 0),
        snapshot: s,
        createdAt: row.created_at,
      });
    }
    res.json({ invoices: out });
  }));

  app.post('/api/admin/invoices', adminGuard, h(async (req, res) => {
    if (req.body?.orderId) {
      const inv = await ensureInvoiceForOrder(db, text(req.body.orderId, 60), { refresh: Boolean(req.body.refresh) });
      return res.status(201).json({ invoice: inv });
    }
    if (req.body?.orderNumber && !req.body?.items) {
      const o = await db.query('SELECT id FROM orders WHERE order_number = $1', [text(req.body.orderNumber, 60).toUpperCase()]);
      if (!o.rowCount) throw new HttpError(404, 'Order not found for that order number.');
      const inv = await ensureInvoiceForOrder(db, o.rows[0].id);
      return res.status(201).json({ invoice: inv });
    }
    const inv = await createManualInvoice(db, req.body || {});
    res.status(201).json({ invoice: inv });
  }));

  app.get('/api/admin/invoices/:id/print', adminGuard, h(async (req, res) => {
    const html = await renderPrintableInvoice(db, text(req.params.id, 60), { siteUrl: ctx.origin(req) });
    res.type('html').send(html);
  }));

  app.get('/api/admin/orders/:id/receipt-document', adminGuard, h(async (req, res) => {
    const html = await renderOrderReceipt(db, text(req.params.id, 60), { siteUrl: ctx.origin(req) });
    if (req.query.raw === '1') return res.type('html').send(html);
    res.json({ ok: true, html });
  }));

  app.get('/api/admin/orders/:id/invoice-document', adminGuard, h(async (req, res) => {
    const html = await renderOrderInvoiceHtml(db, text(req.params.id, 60), { siteUrl: ctx.origin(req) });
    if (req.query.raw === '1') return res.type('html').send(html);
    res.json({ ok: true, html });
  }));

  app.post('/api/admin/invoices/:id/email', adminGuard, h(async (req, res) => {
    const id = text(req.params.id, 60);
    if (!isUuid(id)) throw new HttpError(404, 'Invoice not found.');
    const r = await db.query('SELECT * FROM invoices WHERE id = $1', [id]);
    if (!r.rowCount) throw new HttpError(404, 'Invoice not found.');
    const inv = r.rows[0];
    const to = emailClean(req.body?.to || inv.snapshot?.customerEmail);
    if (!isEmail(to)) throw new HttpError(400, 'Provide a valid customer email address to send this invoice.');
    const sections = await getSettingsSections(db);
    const msg = invoiceEmailHtml({ invoiceNumber: inv.invoice_number, snapshot: inv.snapshot }, sections, ctx.origin(req));
    const result = await email.sendOne({ to, ...msg });
    res.json({
      ok: result.sent,
      status: result.status,
      sent: result.sent,
      emailConfigured: email.configured,
      message: result.sent ? `Invoice sent to ${to}.` : (result.error || 'Invoice was not sent.'),
      error: result.error || undefined,
    });
  }));

  // ---------------- REVIEWS MODERATION ----------------
  app.get('/api/admin/reviews', adminGuard, h(async (req, res) => {
    const r = await db.query(
      `SELECT r.*, p.name AS product_name, p.slug AS product_slug FROM product_reviews r
       LEFT JOIN products p ON p.id = r.product_id ORDER BY r.created_at DESC LIMIT 1000`
    );
    const st = text(req.query.status, 30);
    const all = r.rows.map((row) => ({ ...reviewDto(row), customerEmail: row.customer_email }));
    res.json({ reviews: st && st !== 'all' ? all.filter((x) => x.status === st) : all });
  }));

  app.patch('/api/admin/reviews/:id', adminGuard, h(async (req, res) => {
    const id = text(req.params.id, 60);
    if (!isUuid(id)) throw new HttpError(404, 'Review not found.');
    const st = req.body?.status;
    if (!['approved', 'pending', 'rejected'].includes(st)) throw new HttpError(400, 'Review status must be approved, pending, or rejected.');
    const prevR = await db.query('SELECT r.*, p.name AS product_name FROM product_reviews r LEFT JOIN products p ON p.id = r.product_id WHERE r.id = $1', [id]);
    const u = await db.query('UPDATE product_reviews SET status = $2, updated_at = now() WHERE id = $1 RETURNING id', [id, st]);
    if (!u.rowCount) throw new HttpError(404, 'Review not found.');
    if (st === 'approved' && prevR.rowCount && prevR.rows[0].status !== 'approved' && prevR.rows[0].customer_email && isEmail(prevR.rows[0].customer_email)) {
      const sections = await getSettingsSections(db);
      const { reviewApprovedEmail } = require('../email');
      const msg = reviewApprovedEmail({
        customerName: prevR.rows[0].customer_name,
        rating: prevR.rows[0].rating,
        body: prevR.rows[0].body,
        productName: prevR.rows[0].product_name || 'Ramat Essence Luxe',
      }, sections, ctx.origin(req));
      await ctx.runEmail(email.sendOne({ to: prevR.rows[0].customer_email, ...msg }));
    }
    res.json({ ok: true });
  }));

  app.delete('/api/admin/reviews/:id', adminGuard, h(async (req, res) => {
    const id = text(req.params.id, 60);
    if (!isUuid(id)) throw new HttpError(404, 'Review not found.');
    await db.query('DELETE FROM product_reviews WHERE id = $1', [id]);
    res.json({ ok: true });
  }));

  // ---------------- CUSTOMERS, MESSAGES & WHOLESALE ----------------
  app.get('/api/admin/customers', adminGuard, h(async (_req, res) => {
    const r = await db.query(
      `SELECT LOWER(customer_email) AS email_key,
              (ARRAY_AGG(customer_name ORDER BY created_at DESC))[1] AS name,
              (ARRAY_AGG(customer_phone ORDER BY created_at DESC))[1] AS phone,
              COUNT(*)::int AS orders_count,
              COALESCE(SUM(total_kobo) FILTER (WHERE payment_status = 'paid' AND order_status <> 'refunded'), 0)::bigint AS paid_kobo,
              MAX(created_at) AS last_order_at
       FROM orders GROUP BY LOWER(customer_email) ORDER BY last_order_at DESC LIMIT 1000`
    );
    res.json({
      customers: r.rows.map((row) => ({
        email: row.email_key, name: row.name, phone: row.phone || '',
        ordersCount: row.orders_count, spentNgn: ngnFromKobo(row.paid_kobo), lastOrderAt: row.last_order_at,
      })),
    });
  }));

  app.get('/api/admin/contact-messages', adminGuard, h(async (_req, res) => {
    const r = await db.query('SELECT * FROM contact_messages ORDER BY created_at DESC LIMIT 1000');
    res.json({
      messages: r.rows.map((m) => ({
        id: m.id, name: m.name, email: m.email, phone: m.phone, message: m.message, status: m.status, createdAt: m.created_at,
      })),
    });
  }));

  app.patch('/api/admin/contact-messages/:id', adminGuard, h(async (req, res) => {
    const id = text(req.params.id, 60);
    const st = text(req.body?.status, 30) || 'read';
    if (!['new', 'read', 'replied', 'closed'].includes(st)) throw new HttpError(400, 'Invalid message status.');
    const u = await db.query('UPDATE contact_messages SET status = $2, updated_at = now() WHERE id = $1 RETURNING id', [id, st]);
    if (!u.rowCount) throw new HttpError(404, 'Message not found.');
    res.json({ ok: true });
  }));

  app.delete('/api/admin/contact-messages/:id', adminGuard, h(async (req, res) => {
    const id = text(req.params.id, 60);
    await db.query('DELETE FROM contact_messages WHERE id = $1', [id]);
    res.json({ ok: true });
  }));

  app.get('/api/admin/wholesale', adminGuard, h(async (_req, res) => {
    const r = await db.query('SELECT * FROM wholesale_inquiries ORDER BY created_at DESC LIMIT 1000');
    res.json({
      inquiries: r.rows.map((w) => ({
        id: w.id, customerName: w.customer_name, customerEmail: w.customer_email,
        message: w.message, estimatedUnits: w.estimated_units, status: w.status, createdAt: w.created_at,
      })),
    });
  }));

  app.patch('/api/admin/wholesale/:id', adminGuard, h(async (req, res) => {
    const id = text(req.params.id, 60);
    const st = text(req.body?.status, 30);
    if (!['new', 'contacted', 'closed'].includes(st)) throw new HttpError(400, 'Wholesale status must be new, contacted, or closed.');
    const u = await db.query('UPDATE wholesale_inquiries SET status = $2, updated_at = now() WHERE id = $1 RETURNING id', [id, st]);
    if (!u.rowCount) throw new HttpError(404, 'Wholesale inquiry not found.');
    res.json({ ok: true });
  }));

  // ---------------- NEWSLETTER & EMAIL CENTER ----------------
  app.get('/api/admin/newsletter', adminGuard, h(async (_req, res) => {
    const r = await db.query('SELECT * FROM newsletter_subscribers ORDER BY created_at DESC LIMIT 5000');
    const c = await db.query(`SELECT COUNT(*) FILTER (WHERE status = 'subscribed')::int AS subscribed, COUNT(*) FILTER (WHERE status = 'unsubscribed')::int AS unsubscribed FROM newsletter_subscribers`);
    res.json({
      subscribers: r.rows.map((s) => ({ id: s.id, email: s.email, source: s.source, status: s.status, createdAt: s.created_at })),
      counts: { subscribed: c.rows[0].subscribed || 0, unsubscribed: c.rows[0].unsubscribed || 0 },
    });
  }));

  app.post('/api/admin/newsletter', adminGuard, h(async (req, res) => {
    const mail = emailClean(req.body?.email);
    if (!isEmail(mail)) throw new HttpError(400, 'Enter a valid email address to add to the newsletter.');
    await db.query(
      `INSERT INTO newsletter_subscribers(email, source, status) VALUES ($1, 'admin', 'subscribed')
       ON CONFLICT (email) DO UPDATE SET status = 'subscribed', updated_at = now()`,
      [mail]
    );
    res.status(201).json({ ok: true });
  }));

  app.patch('/api/admin/newsletter/:id', adminGuard, h(async (req, res) => {
    const id = text(req.params.id, 60);
    const status = req.body?.status === 'unsubscribed' ? 'unsubscribed' : 'subscribed';
    const u = await db.query('UPDATE newsletter_subscribers SET status = $2, updated_at = now() WHERE id = $1 RETURNING id', [id, status]);
    if (!u.rowCount) throw new HttpError(404, 'Subscriber not found.');
    res.json({ ok: true });
  }));

  app.delete('/api/admin/newsletter/:id', adminGuard, h(async (req, res) => {
    const id = text(req.params.id, 60);
    await db.query('DELETE FROM newsletter_subscribers WHERE id = $1', [id]);
    res.json({ ok: true });
  }));

  app.get('/api/admin/email-logs', adminGuard, h(async (_req, res) => {
    const r = await db.query('SELECT * FROM email_logs ORDER BY created_at DESC LIMIT 300');
    res.json({
      emailConfigured: email.configured,
      emailProvider: email.provider || 'Resend (not configured — set RESEND_API_KEY on Render)',
      emailFrom: email.from,
      logs: r.rows.map((l) => ({
        id: l.id, recipient: l.recipient, subject: l.subject, status: l.status,
        providerId: l.provider_id, errorMessage: l.error_message, createdAt: l.created_at,
      })),
    });
  }));

  app.get('/api/admin/email/templates', adminGuard, h(async (req, res) => {
    const sections = await getSettingsSections(db);
    const site = ctx.origin(req);
    const previews = {};
    for (const t of EMAIL_TEMPLATE_CATALOG) {
      try { previews[t.key] = buildEventPreviewHtml(t.key, sections, site); } catch (_) { /* ignore single preview failure */ }
    }
    res.json({
      templates: EMAIL_TEMPLATE_CATALOG,
      previews,
      emailConfigured: email.configured,
      emailFrom: email.from,
      brandName: sections.brand.name,
      cacLabel: sections.brand.cacLabel || '',
      businessEmail: sections.contact.email || 'ramatluxeessence44@gmail.com',
      whatsapp: sections.contact.whatsapp || '',
      social: sections.social || {},
    });
  }));

  app.post('/api/admin/email/send', adminGuard, h(async (req, res) => {
    const b = req.body || {};
    const sections = await getSettingsSections(db);
    const brandName = sections.brand.name || 'Ramat Essence Luxe';
    const site = ctx.origin(req);
    const templateKey = text(b.templateKey, 60);
    const tpl = templateKey ? EMAIL_TEMPLATE_CATALOG.find((t) => t.key === templateKey) : null;

    if (b.preview === true) {
      const previewKey = text(b.previewKey || templateKey, 60);
      const useTemplate = b.useFullTemplate === true && previewKey ? buildEventPreviewHtml(previewKey, sections, site) : null;
      const subjectP = text(b.subject, 200) || tpl?.subject || useTemplate?.subject || brandName;
      const rawP = String(b.message ?? b.body ?? '').trim();
      const built = useTemplate && !rawP && !b.subject ? useTemplate : marketingEmail({
        subject: subjectP,
        heading: b.heading ? text(b.heading, 140) : (useTemplate ? useTemplate.subject.split('—')[0].trim() : subjectP),
        message: rawP || tpl?.message || 'Hello, welcome to Ramat Essence Luxe.',
        settings: sections, siteUrl: site, templateKey: previewKey,
      });
      return res.json({ ok: true, preview: true, subject: built.subject, html: built.html, text: built.text });
    }

    const subject = text(b.subject, 200) || tpl?.subject || '';
    const rawBody = String(b.message ?? b.body ?? tpl?.message ?? '').trim();
    const customHtml = typeof b.html === 'string' && b.allowHtml === true ? b.html : '';

    if (!subject) throw new HttpError(400, 'Please enter an email subject.');
    if (!rawBody && !customHtml) throw new HttpError(400, 'Please write a message to send.');
    const heading = b.heading ? text(b.heading, 140) : (tpl?.heading || subject);
    const wrapped = marketingEmail({ subject, heading, message: rawBody || subject, settings: sections, siteUrl: site, templateKey: templateKey || undefined });
    const html = customHtml || wrapped.html;
    const plainText = rawBody || wrapped.text || subject;

    // Campaign mode vs single email.
    if (b.mode === 'campaign' || b.audience) {
      let recipients = [];
      const audience = String(b.audience || 'subscribers');
      if (audience === 'subscribers') {
        const r = await db.query(`SELECT email FROM newsletter_subscribers WHERE status = 'subscribed'`);
        recipients = r.rows.map((x) => x.email);
      } else if (audience === 'customers') {
        const r = await db.query('SELECT DISTINCT LOWER(customer_email) AS email FROM orders');
        recipients = r.rows.map((x) => x.email);
      } else if (audience === 'selected' && Array.isArray(b.recipients)) {
        recipients = b.recipients.map((x) => String(x));
      }
      const result = await email.sendBatch({ subject, html, text: plainText, recipients });
      return res.json({
        ok: result.ok && result.sent > 0,
        status: result.skipped && !result.sent ? 'skipped' : (result.ok && result.sent > 0 ? 'sent' : 'partial_or_failed'),
        sent: result.sent || 0,
        failed: result.failed || 0,
        skipped: result.skipped || 0,
        total: result.recipients || 0,
        emailConfigured: email.configured,
        message: !email.configured
          ? `Campaign not sent — Resend email sending is not configured (RESEND_API_KEY missing).`
          : (result.sent ? `Sent to ${result.sent} recipient(s)` + (result.failed ? `, ${result.failed} failed.` : '.') : 'Campaign was not sent.'),
        error: result.error || undefined,
      });
    }

    const recipientsList = Array.isArray(b.recipients) && b.recipients.length
      ? b.recipients.map((x) => emailClean(x)).filter(isEmail)
      : [emailClean(b.to || b.recipient)];

    if (!recipientsList.length || recipientsList.some((e) => !isEmail(e))) {
      throw new HttpError(400, 'Please provide a valid recipient email address.');
    }

    const results = [];
    for (const to of recipientsList) {
      const r = await email.sendOne({ to, subject, html, text: plainText });
      results.push({ to, ...r });
    }
    const sentCount = results.filter((r) => r.sent).length;
    const firstOk = results.find((r) => r.sent) || results[0];
    res.json({
      ok: sentCount > 0,
      status: results[0].status,
      sent: sentCount,
      results,
      emailConfigured: email.configured,
      message: sentCount > 0
        ? `Email sent to ${sentCount === 1 ? firstOk.to : `${sentCount} recipients`}.`
        : (results[0].error || 'Email was not sent.'),
      error: sentCount > 0 ? undefined : (results[0].error || 'Email provider failed.'),
    });
  }));

  // ---------------- BLOG / JOURNAL ADMIN ----------------
  app.get('/api/admin/posts', adminGuard, h(async (_req, res) => {
    const r = await db.query('SELECT * FROM blog_posts ORDER BY published_at DESC, created_at DESC');
    res.json({ posts: r.rows.map(postDto) });
  }));

  app.post('/api/admin/posts', adminGuard, h(async (req, res) => {
    const b = req.body || {};
    const title = text(b.title, 200);
    if (title.length < 3) throw new HttpError(400, 'Article title must be at least 3 characters.');
    let slug = b.slug ? slugify(b.slug) : slugify(title);
    if (!slug) slug = `article-${Date.now()}`;
    if (!b.slug) {
      let n = 1;
      while ((await db.query('SELECT 1 FROM blog_posts WHERE slug = $1', [slug])).rowCount) {
        n += 1;
        slug = `${slug.slice(0, 85)}-${n}`;
      }
    }
    const toArr = (v) => Array.isArray(v) ? v.map(String).map((s) => s.trim()).filter(Boolean) : String(v || '').split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean);
    const sections = Array.isArray(b.sections)
      ? b.sections.map((s) => typeof s === 'string'
          ? { heading: '', paragraphs: s.split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean) }
          : {
              heading: text(s.heading, 200),
              paragraphs: toArr(s.paragraphs || s.body || ''),
              bullets: toArr(s.bullets || []),
            })
      : [];
    try {
    const ins = await db.query(
      `INSERT INTO blog_posts(slug, title, category, meta_description, excerpt, cover_image, cover_alt, author, reading_minutes, intro, sections, conclusion, published)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb,$11::jsonb,$12::jsonb,$13) RETURNING id`,
      [
        slug, title, text(b.category, 80) || 'Journal', text(b.metaDescription || b.meta_description, 300), text(b.excerpt, 600),
        validImageUrl(b.coverImage || b.cover_image) || text(b.coverImage || b.cover_image, 800) || '/assets/brand/share.jpg',
        text(b.coverAlt || b.cover_alt, 200) || title, text(b.author, 100) || 'Ramat Essence Luxe Journal',
        Math.max(1, Math.min(60, Math.round(Number(b.readingMinutes || 5)))),
        JSON.stringify(toArr(b.intro)), JSON.stringify(sections), JSON.stringify(toArr(b.conclusion)), b.published !== false,
      ]
    );
    const row = (await db.query('SELECT * FROM blog_posts WHERE id = $1', [ins.rows[0].id])).rows[0];
    return res.status(201).json({ post: postDto(row) });
    } catch (err) {
      if (String(err.message || '').includes('blog_posts_slug_key') || String(err.code || '') === '23505') {
        throw new HttpError(409, 'That URL slug is already in use — please choose a slightly different slug.');
      }
      throw err;
    }
  }));

  const updatePostHandler = h(async (req, res) => {
    const id = text(req.params.id, 60);
    if (!isUuid(id)) throw new HttpError(404, 'Blog article not found.');
    const cur = await db.query('SELECT * FROM blog_posts WHERE id = $1', [id]);
    if (!cur.rowCount) throw new HttpError(404, 'Blog article not found.');
    const prev = cur.rows[0];
    const b = req.body || {};

    const toArr = (v) => Array.isArray(v) ? v.map(String).map((x) => x.trim()).filter(Boolean) : String(v || '').split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean);

    const title = b.title !== undefined ? text(b.title, 200) : prev.title;
    if (title.length < 3) throw new HttpError(400, 'Article title must be at least 3 characters.');
    const slug = b.slug !== undefined ? (slugify(b.slug) || prev.slug) : prev.slug;

    let sectionsVal = prev.sections;
    if (b.sections !== undefined) {
      sectionsVal = Array.isArray(b.sections)
        ? b.sections.map((s) => typeof s === 'string'
            ? { heading: '', paragraphs: s.split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean), bullets: [] }
            : { heading: text(s.heading, 200), paragraphs: toArr(s.paragraphs || s.body || ''), bullets: toArr(s.bullets || []) })
        : [];
    }
    const nextPublished = b.published !== undefined ? Boolean(b.published) : Boolean(prev.published);
    const publishTimestamp = nextPublished ? (prev.published_at || new Date()) : prev.published_at;
    const coverRaw = b.coverImage !== undefined ? (b.coverImage || '') : prev.cover_image;

    try {
      await db.query(
        `UPDATE blog_posts SET slug=$2, title=$3, category=$4, meta_description=$5, excerpt=$6, cover_image=$7, cover_alt=$8,
         author=$9, reading_minutes=$10, intro=$11::jsonb, sections=$12::jsonb, conclusion=$13::jsonb, published=$14,
         published_at=$15, updated_at=now() WHERE id=$1`,
        [
          id, slug, title,
          b.category !== undefined ? (text(b.category, 80) || 'Journal') : prev.category,
          b.metaDescription !== undefined ? text(b.metaDescription, 300) : prev.meta_description,
          b.excerpt !== undefined ? text(b.excerpt, 600) : prev.excerpt,
          validImageUrl(coverRaw) || text(coverRaw, 800) || prev.cover_image,
          b.coverAlt !== undefined ? (text(b.coverAlt, 200) || title) : prev.cover_alt,
          b.author !== undefined ? (text(b.author, 100) || 'Ramat Essence Luxe Journal') : prev.author,
          b.readingMinutes !== undefined ? Math.max(1, Math.min(60, Math.round(Number(b.readingMinutes) || 5))) : prev.reading_minutes,
          JSON.stringify(b.intro !== undefined ? toArr(b.intro) : parseJsonSafe(prev.intro)),
          JSON.stringify(sectionsVal || []),
          JSON.stringify(b.conclusion !== undefined ? toArr(b.conclusion) : parseJsonSafe(prev.conclusion)),
          nextPublished, publishTimestamp,
        ]
      );
    } catch (err) {
      if (String(err.message || '').includes('blog_posts_slug_key')) {
        throw new HttpError(409, 'That URL slug is already in use by another article.');
      }
      throw err;
    }
    const row = (await db.query('SELECT * FROM blog_posts WHERE id = $1', [id])).rows[0];
    res.json({ post: postDto(row) });
  });

  app.put('/api/admin/posts/:id', adminGuard, updatePostHandler);
  app.patch('/api/admin/posts/:id', adminGuard, updatePostHandler);

  app.delete('/api/admin/posts/:id', adminGuard, h(async (req, res) => {
    const id = text(req.params.id, 60);
    if (!isUuid(id)) throw new HttpError(404, 'Blog article not found.');
    await db.query('DELETE FROM blog_posts WHERE id = $1', [id]);
    res.json({ ok: true });
  }));

  // ---------------- SETTINGS ----------------
  app.get('/api/admin/settings', adminGuard, h(async (_req, res) => {
    const sections = await getSettingsSections(db);
    res.json({
      settings: sections,
      publicConfig: await pubCfg(),
      integrations: {
        email: { configured: email.configured, provider: email.provider || 'Resend', from: email.from },
        paystack: { secretConfigured: paystack.configured, publicKeyConfigured: Boolean(sections.payments.paystackPublicKey) },
      },
      database: db.kind,
    });
  }));

  app.put('/api/admin/settings', adminGuard, h(async (req, res) => {
    const current = await getSettingsSections(db);
    const next = sanitizeSettingsInput(req.body || {}, current);
    for (const key of SECTION_KEYS) {
      await saveSection(db, key, next[key]);
    }
    const fresh = await getSettingsSections(db);
    res.json({
      ok: true,
      settings: fresh,
      publicConfig: await pubCfg(),
      message: 'Store settings saved to PostgreSQL and live on the storefront.',
    });
  }));
}

module.exports = { mountAdminRoutes };
