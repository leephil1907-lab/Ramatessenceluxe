const express = require('express');
const helmet = require('helmet');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs');

const { createDatabase } = require('./db');
const { migrateDatabase } = require('./migrate');
const { ensureSeed } = require('./seed');
const { createAuth } = require('./auth');
const { createEmailService } = require('./email');
const { createPaystack } = require('./paystack');
const { HttpError, h, text, isUuid, escapeHtml } = require('./util');
const { loadProductsWithVariants } = require('./dto');
const { markOrderPaid } = require('./orderService');
const { getSettingsSections, getPublicConfig, whatsappDigits } = require('./settings');

const { mountAuthRoutes } = require('./routes/authRoutes');
const { mountCatalogRoutes } = require('./routes/catalog');
const { mountOrderRoutes, findOrderForAccess, safeEqualHex } = require('./routes/orders');
const { mountAdminRoutes } = require('./routes/admin');

const DEFAULT_LOCAL_SECRET = 'local-preview-only-jwt-secret-change-me-0123456789abcdef';

function buildConfig(options = {}) {
  const isProduction = options.isProduction !== undefined
    ? Boolean(options.isProduction)
    : process.env.NODE_ENV === 'production';
  const jwtSecret = String(options.jwtSecret || process.env.JWT_SECRET || (isProduction ? '' : DEFAULT_LOCAL_SECRET));
  if (isProduction && (jwtSecret.length < 32 || jwtSecret === DEFAULT_LOCAL_SECRET)) {
    throw new Error('JWT_SECRET must be set to a strong secret (at least 32 characters) in production.');
  }

  return {
    isProduction,
    jwtSecret,
    disableRateLimit: Boolean(options.disableRateLimit),
    staticDir: options.staticDir || process.env.STATIC_DIR || path.resolve(__dirname, '..', 'dist'),
    siteUrl: options.siteUrl || process.env.SITE_URL || process.env.RENDER_EXTERNAL_URL || '',
    paystackSecretKey: options.paystackSecretKey !== undefined ? options.paystackSecretKey : (process.env.PAYSTACK_SECRET_KEY || ''),
    resendApiKey: options.resendApiKey !== undefined ? options.resendApiKey : (process.env.RESEND_API_KEY || ''),
    emailFrom: options.emailFrom || process.env.EMAIL_FROM || process.env.RESEND_FROM_EMAIL || 'Ramat Essence Luxe <onboarding@resend.dev>',
    adminEmail: options.adminEmail || process.env.ADMIN_EMAIL || '',
    adminPassword: options.adminPassword || process.env.ADMIN_PASSWORD || '',
    localAdminEmail: options.localAdminEmail || 'admin@ramatessence.local',
    localAdminPassword: options.localAdminPassword || 'Admin12345!',
    paystackFetch: options.paystackFetch,
    emailFetch: options.emailFetch,
  };
}

function normalizeMapLegitHost(h) {
  try { return new URL(h).host; } catch (_) { return ''; }
}

function createApp(options = {}) {
  if (!options.db) throw new Error('createApp requires a migrated database instance (pass { db } or use createAppContext()).');
  const db = options.db;
  const config = options.config || buildConfig(options);
  const auth = createAuth({ db, config });
  const email = createEmailService({ db, config });
  const paystack = createPaystack({ config });

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Security headers. frameguard disabled so Arena/Render preview iframes can embed the site.
  app.use(helmet({
    frameguard: false,
    crossOriginEmbedderPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", 'https://connect.facebook.net', 'https://www.googletagmanager.com'],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
        fontSrc: ["'self'", 'data:'],
        connectSrc: [
          "'self'",
          'https://www.facebook.com',
          'https://connect.facebook.net',
          'https://www.google-analytics.com',
          'https://region1.google-analytics.com',
          'https://analytics.google.com',
          'https://www.googletagmanager.com',
        ],
        mediaSrc: ["'self'", 'blob:'],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        frameSrc: ['https://www.googletagmanager.com', 'https://www.facebook.com'],
        frameAncestors: ['*'],
      },
    },
  }));

  // Never allow mixed-origin credentialed CORS; the browser app talks to same-origin /api.
  const ctx = {
    db,
    config,
    auth,
    email,
    paystack,
    origin(req) {
      if (config.siteUrl) return config.siteUrl.replace(/\/+$/, '');
      return `${req.protocol}://${req.get('host')}`;
    },
    runEmail(promise) {
      return Promise.resolve(promise).catch((err) => {
        console.error('Non-fatal email dispatch error:', err.message);
        return { sent: false, error: err.message };
      });
    },
    async receiptAccess(req, res, next) {
      try {
        const orderRef = text(req.params.idOrNumber || req.params.orderId, 120);
        const order = await findOrderForAccess(db, orderRef, req.query || {}, await auth.resolveUser(req));
        req.receiptOrder = order;
        next();
      } catch (err) {
        next(err);
      }
    },
  };
  app.locals.ctx = ctx;

  // Paystack webhook MUST read the raw body before express.json() to verify HMAC-SHA512 signature.
  app.post('/api/payments/paystack/webhook', express.raw({ type: '*/*', limit: '256kb' }), h(async (req, res) => {
    if (!paystack.secret) throw new HttpError(503, 'Paystack webhook is not configured.');
    const sig = String(req.headers['x-paystack-signature'] || '');
    const raw = Buffer.isBuffer(req.body) ? req.body : Buffer.from(req.body || '');
    const expected = crypto.createHmac('sha512', paystack.secret).update(raw).digest('hex');
    if (!safeEqualHex(expected, sig)) throw new HttpError(401, 'Invalid webhook signature.');
    let event;
    try { event = JSON.parse(raw.toString('utf8')); } catch (_) { throw new HttpError(400, 'Invalid webhook JSON.'); }

    if (event?.event === 'charge.success' && event.data?.reference) {
      const ref = String(event.data.reference).slice(0, 120);
      const r = await db.query('SELECT * FROM orders WHERE paystack_reference = $1 OR order_number = $1', [ref]);
      if (r.rowCount) {
        const order = r.rows[0];
        if (String(event.data.currency || 'NGN').toUpperCase() === 'NGN' && Number(event.data.amount) === Number(order.total_kobo)) {
          if (order.payment_status !== 'paid' && order.order_status !== 'cancelled') {
            const marked = await markOrderPaid(db, order.id, { reference: ref, eventType: 'paystack_webhook_paid', methodNote: 'Verified via signed Paystack webhook' });
            if (marked.changed && marked.order?.customerEmail) {
              try {
                const { ensureInvoiceForOrder } = require('./invoices');
                const inv = await ensureInvoiceForOrder(db, order.id);
                const sections = await getSettingsSections(db);
                const pub = await getPublicConfig(db, { ...config, email: { configured: email.configured } });
                const { paymentConfirmedEmail } = require('./email');
                const msg = paymentConfirmedEmail({ ...marked.order, invoiceNumber: inv.invoiceNumber }, { ...pub, payments: sections.payments }, ctx.origin(req));
                await ctx.runEmail(email.sendOne({ to: marked.order.customerEmail, ...msg }));
              } catch (mailErr) {
                console.warn('Post-webhook email/invoice warning:', mailErr.message);
              }
            }
          }
        } else {
          console.warn(`Paystack webhook amount/currency mismatch for ${order.order_number}`);
        }
      }
    }
    res.json({ received: true });
  }));

  app.use(express.json({ limit: '12mb' }));
  app.use(express.urlencoded({ extended: false, limit: '12mb' }));

  // Never let search engines / Google dorks index API responses (even if an API URL gets linked publicly).
  app.use('/api', (req, res, next) => {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
    if (/^\/api\/(?:admin|orders|auth|customer|account|invoices|checkout)(?:\/|$)/.test(req.originalUrl.split('?')[0])) {
      res.setHeader('Cache-Control', 'private, no-store');
    }
    next();
  });
  app.use((_req, res, next) => {
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  // CSRF / cross-site request defense for cookie-authenticated state-changing calls.
  app.use('/api', (req, res, next) => {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
    if (String(req.headers.authorization || '').startsWith('Bearer ')) return next();
    const origin = req.headers.origin;
    if (origin) {
      const reqHost = req.get('host');
      if (normalizeMapLegitHost(origin) !== reqHost) {
        return res.status(403).json({ error: 'Cross-site requests are not allowed on this API.' });
      }
      return next();
    }
    // Requests without Origin header (non-browser tools) must not piggyback on a session cookie with form bodies.
    const cookies = req.headers.cookie || '';
    if (cookies.includes('rel_session=') && !req.is('application/json')) {
      return res.status(403).json({ error: 'JSON content type required for session requests.' });
    }
    next();
  });

  mountAuthRoutes(app, ctx);
  mountCatalogRoutes(app, ctx);
  mountOrderRoutes(app, ctx);
  mountAdminRoutes(app, ctx);

  // Serve public product images streamed from Postgres BYTEA (never expose receipts here).
  app.get('/media/:id', h(async (req, res) => {
    const id = text(req.params.id, 60);
    if (!isUuid(id)) throw new HttpError(404, 'Image not found.');
    const r = await db.query(`SELECT data, mime_type FROM media_assets WHERE id = $1 AND kind = 'product'`, [id]);
    if (!r.rowCount) throw new HttpError(404, 'Image not found.');
    res.setHeader('Content-Type', r.rows[0].mime_type || 'image/webp');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.send(Buffer.isBuffer(r.rows[0].data) ? r.rows[0].data : Buffer.from(r.rows[0].data));
  }));

  // Admin verification-friendly direct receipt preview under /api/admin/orders/:orderId/receipts/:receiptId
  app.get('/api/admin/orders/:orderId/receipts/:receiptId', auth.requireAdmin, h(async (req, res) => {
    const rid = text(req.params.receiptId, 60);
    const oid = text(req.params.orderId, 60);
    if (!isUuid(rid)) throw new HttpError(404, 'Receipt not found.');
    const media = await db.query('SELECT data, mime_type FROM media_assets WHERE id = $1 AND kind = $2', [rid, 'receipt']);
    if (media.rowCount) {
      res.setHeader('Content-Type', media.rows[0].mime_type || 'image/webp');
      res.setHeader('Cache-Control', 'private, max-age=3600');
      return res.send(Buffer.isBuffer(media.rows[0].data) ? media.rows[0].data : Buffer.from(media.rows[0].data));
    }
    void oid;
    throw new HttpError(404, 'Receipt not found.');
  }));

  // Unknown API endpoints ALWAYS return JSON 404 (never index.html HTML).
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'This API endpoint does not exist.' });
  });

  // Legacy static-site URLs -> clean dynamic routes (301 permanent redirects).
  const blogMap = {
    '/blog/index.html': '/blog',
    '/blog/nigerian-weather-perfume.html': '/blog/how-to-choose-a-perfume-that-lasts-in-nigerian-weather',
    '/blog/oud-musk-amber.html': '/blog/oud-vs-musk-vs-amber-a-simple-guide',
    '/blog/perfume-gifts.html': '/blog/best-perfume-gifts-for-her-and-for-him',
  };
  const simpleHtmlMap = {
    '/index.html': '/',
    '/shop.html': '/shop',
    '/about.html': '/about',
    '/contact.html': '/contact',
    '/reviews.html': '/reviews',
    '/privacy.html': '/privacy',
    '/terms.html': '/terms',
    '/delivery-returns.html': '/delivery-returns',
    '/cart.html': '/shop',
    '/checkout.html': '/checkout',
    '/blog.html': '/blog',
    '/admin.html': '/admin',
    '/login.html': '/auth',
    '/signup.html': '/auth',
    '/wishlist.html': '/shop',
  };

  app.get(['/index.html', '/admin.html', '*.html'], h(async (req, res, next) => {
    if (req.path === '/admin.html') return res.redirect(301, '/admin');
    if (req.path === '/product.html') {
      const ref = text(req.query.id || req.query.slug, 120);
      if (ref) {
        const bySlug = await db.query('SELECT slug FROM products WHERE LOWER(slug) = LOWER($1)', [ref]);
        if (bySlug.rowCount) return res.redirect(301, `/product/${encodeURIComponent(bySlug.rows[0].slug)}`);
        if (isUuid(ref)) {
          const byId = await db.query('SELECT slug FROM products WHERE id = $1', [ref]);
          if (byId.rowCount) return res.redirect(301, `/product/${encodeURIComponent(byId.rows[0].slug)}`);
        }
      }
      return res.redirect(301, '/shop');
    }
    if (blogMap[req.path]) return res.redirect(301, blogMap[req.path]);
    if (simpleHtmlMap[req.path]) {
      const target = simpleHtmlMap[req.path];
      const qs = new URLSearchParams(req.query || {}).toString();
      return res.redirect(301, qs ? `${target}?${qs}` : target);
    }
    if (req.path.startsWith('/products/') && req.path.endsWith('.html')) {
      const name = path.basename(req.path, '.html').replace(/-\d+$/, '');
      return res.redirect(301, `/shop?search=${encodeURIComponent(name)}`);
    }
    return next();
  }));

  app.get('/boutiques', (_req, res) => res.redirect(301, '/about'));
  app.get('/boutiques/', (_req, res) => res.redirect(301, '/about'));
  app.get('/atelier', (_req, res) => res.redirect(301, '/discovery'));
  app.get('/atelier/', (_req, res) => res.redirect(301, '/discovery'));

  // Return REAL 404s (never a 200 index.html soft-hit) for Google-dork / scanner probes for
  // .git, .env, SQL dumps, source folders and config files so tools & search engines treat them as absent.
  app.use((req, res, next) => {
    if (!['GET', 'HEAD'].includes(req.method)) return next();
    let p = req.path || '';
    try { p = decodeURIComponent(p); } catch (_) { /* keep encoded */ }
    const probeExt = /\.(?:sql|sqlite3?|db|bak|backup|dump|log|env|ini|pem|key|p12|pfx|ya?ml|conf|cfg)$/i;
    const probeFile = /^\/(?:package(?:-lock)?\.json|tsconfig(?:\..*)?\.json|docker-compose(?:\..*)?)$/i;
    const probeRootDir = /^\/(?:server|db|migrations|node_modules)(?:\/|$)/i;
    const dotSegment = /(?:^|\/)\.(?!well-known(?:\/|$))[^/]+/i;
    if (probeExt.test(p) || probeFile.test(p) || probeRootDir.test(p) || dotSegment.test(p)) {
      res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
      res.setHeader('Cache-Control', 'no-store');
      return res.status(404).type('text/plain').send('Not found.');
    }
    next();
  });

  // Static assets: serve ONLY the built `dist/` folder (never repo root).
  const staticDir = path.resolve(config.staticDir);
  app.use(express.static(staticDir, {
    index: false,
    redirect: false,
    fallthrough: true,
    setHeaders(res, filePath) {
      if (/bundles/.test(filePath)) {
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      } else if (/\/assets\//.test(filePath)) {
        res.setHeader('Cache-Control', 'public, max-age=604800');
      } else {
        res.setHeader('Cache-Control', 'public, max-age=3600');
      }
    },
  }));

  // Missing files that look like asset files must return 404 — never index.html HTML.
  app.use((req, res, next) => {
    if (req.path.startsWith('/assets/') || req.path.startsWith('/bundles/') || req.path.startsWith('/media/')) {
      if (req.method === 'GET' || req.method === 'HEAD') return res.status(404).type('text/plain').send('Asset not found.');
    }
    if (/\.[a-zA-Z0-9]{1,10}$/.test(path.basename(req.path))) {
      if (req.method === 'GET' || req.method === 'HEAD') return res.status(404).type('text/plain').send('File not found.');
    }
    next();
  });

  // Dynamic SPA pages with clean HTML routes.
  app.get('*', h(async (req, res) => {
    const p = req.path;

    // Admin HTML is a separate bundle entry and must never be served for storefront routes.
    if (p === '/admin' || p === '/admin/' || p.startsWith('/admin/')) {
      const adminHtml = path.join(staticDir, 'admin.html');
      if (!fs.existsSync(adminHtml)) {
        return res.status(503).type('text').send('Admin bundle is not built yet. Run "npm run build" first.');
      }
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
      return res.sendFile(adminHtml);
    }

    const indexPath = path.join(staticDir, 'index.html');
    if (!fs.existsSync(indexPath)) {
      return res.status(503).type('text').send('Storefront bundle is not built yet. Run "npm run build" first.');
    }

    const rawHtml = fs.readFileSync(indexPath, 'utf8');
    const site = ctx.origin(req);
    let title = 'Ramat Essence Luxe – Smell Like Luxury. Feel Like Royalty.';
    let desc = 'Luxury concentrated perfume oils, extraits and gift sets in Naira (₦) with nationwide delivery across Nigeria.';
    let image = `${site}/assets/brand/share.jpg`;
    let url = `${site}${p}`;
    let ldJson = '';
    let missingDynamicSlug = false;

    try {
      const sections = await getSettingsSections(db);
      title = sections.seo?.title || `${sections.brand.name} – ${sections.brand.tagline}`;
      desc = sections.seo?.description || desc;

      const prodMatch = p.match(/^\/product\/([^/]+)\/?$/);
      const blogMatch = p.match(/^\/blog\/([^/]+)\/?$/);
      if (prodMatch) {
        const slug = decodeURIComponent(prodMatch[1]);
        const list = await loadProductsWithVariants(db, { admin: false, whereExtra: 'LOWER(p.slug) = LOWER($1)', params: [slug] });
        if (list.length) {
          const prod = list[0];
          title = `${prod.name}${prod.inspiredBy ? ` (Inspired by ${prod.inspiredBy})` : ''} — Ramat Essence Luxe`;
          desc = (prod.shortDescription || prod.description || '').slice(0, 200);
          if (prod.imageUrl) image = prod.imageUrl.startsWith('https://') ? prod.imageUrl : `${site}${prod.imageUrl}`;
          url = `${site}/product/${encodeURIComponent(prod.slug)}`;
          const ld = {
            '@context': 'https://schema.org',
            '@type': 'Product',
            name: prod.name,
            sku: prod.sku,
            description: prod.shortDescription || prod.description,
            image: [image],
            brand: { '@type': 'Brand', name: prod.brand || 'Ramat Essence Luxe' },
            offers: {
              '@type': 'Offer',
              priceCurrency: 'NGN',
              price: prod.defaultVariant.priceNgn,
              availability: prod.stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
              url,
            },
          };
          if (prod.reviewsCount > 0 && prod.rating) {
            ld.aggregateRating = { '@type': 'AggregateRating', ratingValue: prod.rating, reviewCount: prod.reviewsCount };
          }
          ldJson = `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>`;
        } else {
          missingDynamicSlug = true;
        }
      } else if (blogMatch) {
        const slug = decodeURIComponent(blogMatch[1]);
        const r = await db.query('SELECT title, meta_description, excerpt, cover_image FROM blog_posts WHERE LOWER(slug) = LOWER($1) AND published = TRUE', [slug]);
        if (r.rowCount) {
          title = `${r.rows[0].title} — Ramat Essence Luxe`;
          desc = r.rows[0].meta_description || r.rows[0].excerpt || desc;
          const cov = r.rows[0].cover_image || '/assets/brand/share.jpg';
          image = cov.startsWith('https://') ? cov : `${site}${cov}`;
          url = `${site}/blog/${encodeURIComponent(slug)}`;
        } else {
          missingDynamicSlug = true;
        }
      }

      if (!prodMatch) {
        const social = sections.social || {};
        const sameAs = [social.instagram, social.facebook, social.tiktok, social.googleBusiness].filter((u) => typeof u === 'string' && u.startsWith('https://'));
        const orgLd = {
          '@context': 'https://schema.org',
          '@type': 'OnlineStore',
          name: sections.brand?.name || 'Ramat Essence Luxe',
          url: site,
          logo: `${site}/assets/brand/medallion.png`,
          image: `${site}/assets/brand/hero-bottle.webp`,
          description: sections.seo?.description || desc,
          slogan: sections.brand?.slogan || sections.brand?.tagline || 'Evoke the essence of uniqueness',
          currenciesAccepted: 'NGN',
          email: sections.contact?.email || undefined,
          sameAs: sameAs.length ? sameAs : undefined,
        };
        Object.keys(orgLd).forEach((k) => orgLd[k] === undefined && delete orgLd[k]);
        ldJson += `<script type="application/ld+json">${JSON.stringify(orgLd).replace(/</g, '\\u003c')}</script>`;
      }
    } catch (err) {
      console.error('OG metadata lookup warning:', err.message);
    }

    const normalized = p !== '/' && p.endsWith('/') ? p.slice(0, -1) : p;
    const exactPublicRoutes = new Set([
      '/', '/shop', '/products', '/discovery', '/gifts', '/wholesale', '/reviews', '/blog',
      '/about', '/boutiques', '/atelier', '/contact', '/privacy', '/terms', '/delivery-returns',
      '/shipping-returns', '/auth', '/login', '/signin', '/account', '/reset-password', '/checkout',
      '/order-success', '/track-order', '/order-confirmation', '/payment/callback',
      '/checkout/callback', '/wishlist',
    ]);
    const isKnownSpaRoute = exactPublicRoutes.has(normalized) || /^\/(?:product|blog)\/.+/.test(normalized);
    const isNotFound = !isKnownSpaRoute || missingDynamicSlug;
    const isPrivatePage = /^\/(?:order-success|order-confirmation|track-order|checkout|reset-password)(?:\/|$)/i.test(p)
      || /^\/(?:payment|checkout\/callback)(?:\/|$)/i.test(p) || normalized === '/account';
    if (isPrivatePage || isNotFound) {
      res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
      res.setHeader('Cache-Control', 'private, no-store');
    }
    if (isNotFound) res.status(404);
    const pageTitle = isNotFound ? 'Page Not Found (404) — Ramat Essence Luxe' : title;
    const ogTitle = isNotFound ? 'Page Not Found' : title;
    if (isNotFound) { title = pageTitle; }
    let html = rawHtml
      .replace(/<title>[^<]*<\/title>/i, `<title>${escapeHtml(pageTitle)}</title>`)
      .replace(/<meta name="description"[^>]*>/i, `<meta name="description" content="${escapeHtml(desc)}" />`)
      .replace(/<meta property="og:title"[^>]*>/i, `<meta property="og:title" content="${escapeHtml(ogTitle)}" />`)
      .replace(/<meta property="og:description"[^>]*>/i, `<meta property="og:description" content="${escapeHtml(desc)}" />`)
      .replace(/<meta property="og:url"[^>]*>/i, `<meta property="og:url" content="${escapeHtml(url)}" />`)
      .replace(/<meta property="og:image"[^>]*>/i, `<meta property="og:image" content="${escapeHtml(image)}" />`)
      .replace(/<meta name="twitter:title"[^>]*>/i, `<meta name="twitter:title" content="${escapeHtml(title)}" />`)
      .replace(/<meta name="twitter:description"[^>]*>/i, `<meta name="twitter:description" content="${escapeHtml(desc)}" />`)
      .replace(/<meta name="twitter:image"[^>]*>/i, `<meta name="twitter:image" content="${escapeHtml(image)}" />`)
      .replace(/<link rel="canonical"[^>]*>/i, `<link rel="canonical" href="${escapeHtml(url)}" />`)
      .replace('</head>', `${ldJson}</head>`);
    if (isPrivatePage || isNotFound) {
      const robotsMeta = '<meta name="robots" content="noindex, nofollow, noarchive" />';
      html = /<meta name="robots"[^>]*>/i.test(html)
        ? html.replace(/<meta name="robots"[^>]*>/i, robotsMeta)
        : html.replace('</head>', `${robotsMeta}</head>`);
    }

    if (!isPrivatePage && !isNotFound) res.setHeader('Cache-Control', 'no-cache');
    res.type('html').send(html);
  }));

  // Uniform JSON error handler — logs concise info, returns clean user-facing message.
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, _next) => {
    if (err?.type === 'entity.too.large') {
      return res.status(413).json({ error: 'That file or request is too large. Please use images smaller than 4.5 MB.' });
    }
    if (err instanceof SyntaxError && 'body' in err) {
      return res.status(400).json({ error: 'Invalid request body format.' });
    }
    // PostgreSQL input type / length / constraint errors -> clean 4xx with NO SQL/table/column details leaked.
    const pgCode = String(err.code || '');
    if (['22P02', '22001', '22003', '22007', '22008', '22021'].includes(pgCode)) {
      return res.status(400).json({ error: 'One of the values you provided is invalid.' });
    }
    if (pgCode === '23503') {
      return res.status(400).json({ error: 'That item or record is unavailable or still referenced by other orders.' });
    }
    if (pgCode === '23505') {
      return res.status(409).json({ error: 'A record with these details already exists.' });
    }
    const rawStatus = Number(err.status || err.statusCode);
    const status = Number.isInteger(rawStatus) && rawStatus >= 400 && rawStatus <= 599 ? rawStatus : 500;
    if (status >= 500) console.error('Server error:', err.stack || err.message);
    if (req.path.startsWith('/api/')) {
      return res.status(status).json({ error: status >= 500 ? 'Something went wrong on our end. Please try again shortly.' : (err.message || 'Request failed.') });
    }
    res.status(status).type('text').send('Request could not be completed.');
  });

  return app;
}

async function createAppContext(options = {}) {
  const config = buildConfig(options);
  const db = options.db || await createDatabase(options.dbOptions || {
    forcePglite: options.forcePglite,
    databaseUrl: options.databaseUrl !== undefined ? options.databaseUrl : (process.env.DATABASE_URL || ''),
    dataDir: options.dataDir !== undefined ? options.dataDir : (config.isProduction ? (process.env.PGLITE_DATA_DIR || undefined) : (options.dataDir ?? undefined)),
  });
  await migrateDatabase(db);
  await ensureSeed(db, config);

  const app = createApp({ ...options, db, config });
  app.locals.closeDatabase = () => db.close();
  return { app, db, config, ...app.locals.ctx };
}

module.exports = { createApp, createAppContext, buildConfig, whatsappDigits, getPublicConfig };
