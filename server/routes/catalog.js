const crypto = require('crypto');
const { h, emailClean, isEmail, text, multiline, isUuid, rateLimit, escapeHtml, escapeXml, HttpError } = require('../util');
const { getPublicConfig, getSettingsSections } = require('../settings');
const { loadProductsWithVariants, reviewDto, postDto, toInt } = require('../dto');
const { emailShell, newsletterWelcomeEmail } = require('../email');

function unsubscribeSig(email, secret) {
  return crypto.createHmac('sha256', secret).update(String(email).toLowerCase()).digest('hex').slice(0, 32);
}

function unsubscribeUrl(origin, email, secret) {
  return `${origin.replace(/\/$/, '')}/api/newsletter/unsubscribe?email=${encodeURIComponent(email)}&sig=${unsubscribeSig(email, secret)}`;
}

async function findActiveProductByRef(db, ref) {
  const clean = text(ref, 120);
  if (!clean) return null;
  const res = isUuid(clean)
    ? await db.query('SELECT id, name, slug FROM products WHERE id = $1 AND active = TRUE', [clean])
    : await db.query('SELECT id, name, slug FROM products WHERE LOWER(slug) = LOWER($1) AND active = TRUE', [clean]);
  return res.rowCount ? res.rows[0] : null;
}

function mountCatalogRoutes(app, ctx) {
  const { db, config, email } = ctx;
  const rl = (opts) => rateLimit({ ...opts, enabled: !config.disableRateLimit });
  const limitPublic = (windowMs, max) => rl({ windowMs, max, message: 'Too many requests from this device. Please try again shortly.' });
  const publicCfg = () => getPublicConfig(db, { ...config, email: { configured: email.configured } });

  app.get('/api/health', h(async (_req, res) => {
    await db.query('SELECT 1');
    res.json({ ok: true, database: true });
  }));

  app.get('/api/config', h(async (_req, res) => {
    res.json(await publicCfg());
  }));

  app.get('/api/products', h(async (req, res) => {
    const list = await loadProductsWithVariants(db, { admin: false });
    const cat = text(req.query.category, 80);
    const family = text(req.query.family, 80);
    const q = text(req.query.q || req.query.search, 120).toLowerCase();
    const filtered = list.filter((p) => {
      if (cat && cat !== 'All' && p.category !== cat) return false;
      if (family && family !== 'All' && p.scentFamily !== family) return false;
      if (q) {
        const hay = `${p.name} ${p.shortDescription} ${p.description} ${p.category} ${p.scentFamily} ${p.inspiredBy} ${p.sku} ${p.notes.top.join(' ')} ${p.notes.heart.join(' ')} ${p.notes.base.join(' ')}`.toLowerCase();
        if (!q.split(/\s+/).every((word) => hay.includes(word))) return false;
      }
      return true;
    });
    res.json(filtered);
  }));

  app.get('/api/products/:idOrSlug', h(async (req, res) => {
    const ref = text(req.params.idOrSlug, 120);
    const found = await findActiveProductByRef(db, ref);
    if (!found) throw new HttpError(404, 'This fragrance is no longer available or does not exist.');
    const products = await loadProductsWithVariants(db, { admin: false, whereExtra: 'p.id = $1', params: [found.id] });
    if (!products.length) throw new HttpError(404, 'This fragrance is no longer available.');
    res.json(products[0]);
  }));

  app.get('/api/products/:idOrSlug/reviews', h(async (req, res) => {
    const found = await findActiveProductByRef(db, req.params.idOrSlug);
    if (!found) throw new HttpError(404, 'Product not found.');
    const r = await db.query(
      `SELECT r.*, p.name AS product_name, p.slug AS product_slug FROM product_reviews r
       LEFT JOIN products p ON p.id = r.product_id
       WHERE r.product_id = $1 AND r.status = 'approved' ORDER BY r.created_at DESC LIMIT 200`,
      [found.id]
    );
    const reviews = r.rows.map(reviewDto);
    const avg = reviews.length ? Math.round((reviews.reduce((s, x) => s + x.rating, 0) / reviews.length) * 10) / 10 : 0;
    res.json({ reviews, summary: { count: reviews.length, average: avg } });
  }));

  app.get('/api/reviews', h(async (req, res) => {
    const limit = Math.min(300, Math.max(1, Number(req.query.limit || 150)));
    const r = await db.query(
      `SELECT r.*, p.name AS product_name, p.slug AS product_slug FROM product_reviews r
       LEFT JOIN products p ON p.id = r.product_id
       WHERE r.status = 'approved' ORDER BY r.created_at DESC LIMIT $1`,
      [limit]
    );
    const reviews = r.rows.map(reviewDto);
    const distribution = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    let sum = 0;
    for (const rev of reviews) {
      distribution[rev.rating] = (distribution[rev.rating] || 0) + 1;
      sum += rev.rating;
    }
    res.json({
      reviews,
      summary: {
        count: reviews.length,
        average: reviews.length ? Math.round((sum / reviews.length) * 10) / 10 : null,
        distribution,
      },
    });
  }));

  app.post('/api/reviews', limitPublic(10 * 60 * 1000, 8), ctx.auth.optionalAuth, h(async (req, res) => {
    const b = req.body || {};
    const customerName = text(b.customerName || req.authUser?.fullName, 80);
    const customerEmail = emailClean(b.customerEmail || req.authUser?.email);
    const body = multiline(b.body || b.comment, 2000);
    const title = text(b.title, 140);
    const location = text(b.location || b.customerLocation, 80);
    const rating = Math.round(Number(b.rating));

    if (customerName.length < 2) throw new HttpError(400, 'Please enter your name (at least 2 characters).');
    if (!isEmail(customerEmail)) throw new HttpError(400, 'Please enter a valid email address for order verification (never shown publicly).');
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw new HttpError(400, 'Please choose a star rating between 1 and 5.');
    if (body.length < 5) throw new HttpError(400, 'Please write a review of at least 5 characters.');

    let productId = null;
    if (b.productId || b.productSlug) {
      const found = await findActiveProductByRef(db, b.productId || b.productSlug);
      if (!found) throw new HttpError(400, 'The selected fragrance could not be found.');
      productId = found.id;
    }

    let verified = false;
    // Only orders genuinely paid (in orders table with payment_status = 'paid') can verify a purchase.
    // Matches the reviewer's verified account or exact checkout email, never an unpaid/pending order.
    if (productId) {
      const vres = await db.query(
        `SELECT 1 FROM orders o JOIN order_items oi ON oi.order_id = o.id
         WHERE o.payment_status = 'paid'
           AND (LOWER(o.customer_email) = LOWER($1) ${req.authUser ? 'OR o.user_id = $3' : ''})
           AND oi.product_id = $2 LIMIT 1`,
        req.authUser ? [customerEmail, productId, req.authUser.id] : [customerEmail, productId]
      );
      verified = Boolean(vres.rowCount);
    } else {
      const vres = await db.query(
        `SELECT 1 FROM orders o
         WHERE o.payment_status = 'paid'
           AND (LOWER(o.customer_email) = LOWER($1) ${req.authUser ? 'OR o.user_id = $2' : ''}) LIMIT 1`,
        req.authUser ? [customerEmail, req.authUser.id] : [customerEmail]
      );
      verified = Boolean(vres.rowCount);
    }

    const ins = await db.query(
      `INSERT INTO product_reviews(product_id, user_id, customer_name, customer_email, location, rating, title, body, verified_purchase, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'pending') RETURNING id`,
      [productId, req.authUser ? req.authUser.id : null, customerName, customerEmail, location, rating, title, body, verified]
    );
    void ins;
    res.status(201).json({ ok: true, message: 'Thank you! Your review has been received and will appear publicly once approved by our team.' });
  }));

  const handleNewsletter = h(async (req, res) => {
    const mail = emailClean(req.body?.email);
    if (!isEmail(mail)) throw new HttpError(400, 'Please enter a valid email address.');
    await db.query(
      `INSERT INTO newsletter_subscribers(email, source, status) VALUES ($1, 'storefront', 'subscribed')
       ON CONFLICT (email) DO UPDATE SET status = 'subscribed', updated_at = now()`,
      [mail]
    );
    try {
      const sections = await getSettingsSections(db);
      const unsub = unsubscribeUrl(ctx.origin(req), mail, config.jwtSecret);
      const welcome = newsletterWelcomeEmail(mail, sections, ctx.origin(req), unsub);
      await ctx.runEmail(email.sendOne({ to: mail, ...welcome }));
    } catch (_) { /* non-blocking welcome */ }
    res.status(201).json({ ok: true, message: 'Thank you! You are on the list for private releases and restock updates.' });
  });
  app.post('/api/newsletter', limitPublic(10 * 60 * 1000, 8), handleNewsletter);
  app.post('/api/newsletter/subscribe', limitPublic(10 * 60 * 1000, 8), handleNewsletter);

  app.get('/api/newsletter/unsubscribe', h(async (req, res) => {
    const mail = emailClean(req.query.email);
    const sig = String(req.query.sig || '');
    const expected = isEmail(mail) ? unsubscribeSig(mail, config.jwtSecret) : '';
    const valid = sig && sig.length === expected.length && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
    if (valid) {
      await db.query(`UPDATE newsletter_subscribers SET status = 'unsubscribed', updated_at = now() WHERE email = $1`, [mail]);
    }
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>Unsubscribe — Ramat Essence Luxe</title></head><body style="background:#fbf7ef;font-family:Georgia,serif;color:#171411;text-align:center;padding:80px 20px;">
      <h1>${valid ? 'You have been unsubscribed' : 'Unsubscribe link unavailable'}</h1>
      <p style="font-family:sans-serif;font-size:14px;color:#5a524a;">${valid ? `${escapeHtml(mail)} will no longer receive our newsletter emails.` : 'This unsubscribe link is incomplete. Please use the link in your email.'}</p>
      <p><a href="/" style="color:#b98a2f;">Return to Ramat Essence Luxe</a></p></body></html>`;
    res.type('html').send(html);
  }));

  const handleWholesale = h(async (req, res) => {
    const b = req.body || {};
    const name = text(b.customer_name || b.customerName || b.name, 120);
    const mail = emailClean(b.customer_email || b.customerEmail || b.email);
    let msg = multiline(b.message, 2000);
    const phone = text(b.phone, 40);
    const unitsRaw = b.estimated_units ?? b.estimatedUnits;
    const units = unitsRaw !== undefined && unitsRaw !== null && unitsRaw !== '' ? Math.max(1, Math.min(100000, Math.round(Number(unitsRaw) || 0))) : null;
    if (phone) msg = `${msg}\nPhone / WhatsApp: ${phone}`;
    if (name.length < 2) throw new HttpError(400, 'Please enter your name or business name.');
    if (!isEmail(mail)) throw new HttpError(400, 'Please enter a valid email address.');
    if (msg.length < 10) throw new HttpError(400, 'Please describe what you need in at least 10 characters.');

    const ins = await db.query(
      `INSERT INTO wholesale_inquiries(customer_name, customer_email, message, estimated_units, status)
       VALUES ($1, $2, $3, $4, 'new') RETURNING id`,
      [name, mail, msg, units]
    );

    const sections = await getSettingsSections(db);
    const adminTo = emailClean(sections.contact.email) || 'ramatluxeessence44@gmail.com';
    const notifyHtml = emailShell({
      siteUrl: ctx.origin(req),
      heading: `New Wholesale Inquiry: ${name}`,
      bodyHtml: `<p style="font-size:14px;"><strong>Name:</strong> ${escapeHtml(name)}<br/><strong>Email:</strong> ${escapeHtml(mail)}${units ? `<br/><strong>Estimated units:</strong> ${units}` : ''}</p>
        <div style="background:#fbf7ef;padding:14px;white-space:pre-line;font-size:13px;line-height:1.6;">${escapeHtml(msg)}</div>`,
    });
    await ctx.runEmail(email.sendOne({
      to: adminTo,
      subject: `New Wholesale Inquiry — ${name}`,
      html: notifyHtml,
      text: `New wholesale inquiry from ${name} (${mail}):\n\n${msg}`,
    }));

    res.status(201).json({ ok: true, id: ins.rows[0].id, message: 'Thank you! Your wholesale inquiry has been received. Our team will review your request and contact you shortly.' });
  });

  app.post('/api/wholesale-inquiry', limitPublic(60 * 60 * 1000, 8), handleWholesale);
  app.post('/api/wholesale', limitPublic(60 * 60 * 1000, 8), handleWholesale);

  app.post('/api/contact', limitPublic(60 * 60 * 1000, 10), h(async (req, res) => {
    const name = text(req.body?.name, 120);
    const mail = emailClean(req.body?.email);
    const phone = text(req.body?.phone, 40);
    const msg = multiline(req.body?.message, 2000);
    if (name.length < 2) throw new HttpError(400, 'Please enter your name.');
    if (!isEmail(mail)) throw new HttpError(400, 'Please enter a valid email address so we can reply to you.');
    if (msg.length < 5) throw new HttpError(400, 'Please enter your message (at least 5 characters).');
    const ins = await db.query(
      `INSERT INTO contact_messages(name, email, phone, message, status) VALUES ($1, $2, $3, $4, 'new') RETURNING id`,
      [name, mail, phone, msg]
    );
    const sections = await getSettingsSections(db);
    const adminTo = emailClean(sections.contact.email) || 'ramatluxeessence44@gmail.com';
    await ctx.runEmail(email.sendOne({
      to: adminTo,
      subject: `Customer Message — ${name}`,
      html: emailShell({
        siteUrl: ctx.origin(req),
        heading: `Message from ${name}`,
        bodyHtml: `<p style="font-size:13px;"><strong>Email:</strong> ${escapeHtml(mail)}${phone ? `<br/><strong>Phone:</strong> ${escapeHtml(phone)}` : ''}</p><div style="background:#fbf7ef;padding:14px;white-space:pre-line;font-size:13px;line-height:1.6;">${escapeHtml(msg)}</div>`,
      }),
      text: `Message from ${name} (${mail}${phone ? `, ${phone}` : ''}):\n\n${msg}`,
    }));
    res.status(201).json({ ok: true, id: ins.rows[0].id, message: 'Thank you for reaching out. Your message has been received — our team will respond as soon as possible.' });
  }));

  app.get('/api/posts', h(async (_req, res) => {
    const r = await db.query('SELECT * FROM blog_posts WHERE published = TRUE ORDER BY published_at DESC, created_at DESC');
    res.json({ posts: r.rows.map(postDto) });
  }));

  app.get('/api/posts/:slug', h(async (req, res) => {
    const r = await db.query('SELECT * FROM blog_posts WHERE slug = $1 AND published = TRUE', [text(req.params.slug, 120)]);
    if (!r.rowCount) throw new HttpError(404, 'Article not found.');
    res.json(postDto(r.rows[0]));
  }));

  // Dynamic XML endpoints always reflect the current PostgreSQL catalog and posts.
  app.get('/sitemap.xml', h(async (req, res) => {
    const site = ctx.origin(req);
    const products = await loadProductsWithVariants(db, { admin: false });
    const posts = await db.query('SELECT slug, updated_at FROM blog_posts WHERE published = TRUE');
    const urls = [
      '/', '/shop', '/discovery', '/reviews', '/blog', '/about', '/contact', '/privacy', '/terms', '/delivery-returns',
      ...products.map((p) => `/product/${encodeURIComponent(p.slug)}`),
      ...posts.rows.map((p) => `/blog/${encodeURIComponent(p.slug)}`),
    ];
    const xml = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      ...urls.map((u) => `  <url><loc>${escapeXml(site + u)}</loc></url>`),
      '</urlset>',
    ].join('\n');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.type('application/xml').send(xml);
  }));

  app.get('/robots.txt', (req, res) => {
    const site = ctx.origin(req);
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.type('text/plain').send([
      'User-agent: *',
      'Allow: /',
      'Disallow: /admin',
      'Disallow: /admin/',
      'Disallow: /api/',
      'Disallow: /checkout',
      'Disallow: /order-success',
      'Disallow: /order-confirmation',
      'Disallow: /track-order',
      'Disallow: /payment/',
      'Disallow: /reset-password',
      'Disallow: /*?token=',
      'Disallow: /*&token=',
      'Disallow: /*?email=',
      'Disallow: /*&email=',
      'Disallow: /.git',
      'Disallow: /.env',
      '',
      `Sitemap: ${site}/sitemap.xml`,
      '',
    ].join('\n'));
  });

  const merchantHandler = h(async (req, res) => {
    const site = ctx.origin(req);
    const products = await loadProductsWithVariants(db, { admin: false });
    const lines = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0"><channel>',
      `<title>Ramat Essence Luxe</title><link>${escapeXml(site)}</link><description>Ramat Essence Luxe fragrance catalog</description>`,
    ];
    for (const p of products) {
      const rawImg = p.imageUrl;
      const imgUrl = rawImg.startsWith('https://') ? rawImg : (rawImg.startsWith('/') ? site + rawImg : '');
      if (!imgUrl || !imgUrl.startsWith('http')) continue;
      for (const v of p.variants) {
        lines.push(
          '<item>' +
          `<g:id>${escapeXml(`${p.sku}-${toInt(v.priceNgn)}-${encodeURIComponent(v.size)}`.slice(0, 50))}</g:id>` +
          `<g:item_group_id>${escapeXml(p.id)}</g:item_group_id>` +
          `<g:title>${escapeXml(`${p.name} (${v.size})`)}</g:title>` +
          `<g:description>${escapeXml(p.shortDescription || p.description)}</g:description>` +
          `<g:link>${escapeXml(`${site}/product/${encodeURIComponent(p.slug)}`)}</g:link>` +
          `<g:image_link>${escapeXml(imgUrl)}</g:image_link>` +
          `<g:price>${Number(v.priceNgn).toFixed(2)} NGN</g:price>` +
          `<g:availability>${v.stock > 0 ? 'in_stock' : 'out_of_stock'}</g:availability>` +
          `<g:brand>${escapeXml(p.brand || 'Ramat Essence Luxe')}</g:brand><g:condition>new</g:condition>` +
          '</item>'
        );
      }
    }
    lines.push('</channel></rss>');
    res.setHeader('Cache-Control', 'public, max-age=1800');
    res.type('application/xml').send(lines.join('\n'));
  });
  app.get('/merchant-feed.xml', merchantHandler);
  app.get('/api/merchant-feed', merchantHandler);
}

module.exports = { mountCatalogRoutes, unsubscribeUrl, unsubscribeSig };
