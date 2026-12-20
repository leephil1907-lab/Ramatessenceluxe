const crypto = require('crypto');

function clean(value, max = 500) {
  return String(value ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);
}
function normalizedEmail(value) {
  return clean(value, 254).toLowerCase();
}
function validEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>'"]/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[character]));
}
function brandedEmailHtml(subject, body) {
  const configuredUrl = String(process.env.SITE_URL || 'https://ramat-essence-luxe-iilz.onrender.com');
  const safeSubject = escapeHtml(subject);
  const safeBody = escapeHtml(body).split(String.fromCharCode(10)).join('<br>');
  const siteUrl = configuredUrl.endsWith('/') ? configuredUrl.slice(0, -1) : configuredUrl;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;padding:32px 12px;background:#f7f4ed;color:#292116;font-family:Arial,Helvetica,sans-serif"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:620px;margin:0 auto;background:#fffdfa;border:1px solid #e9e1d5"><tr><td style="padding:28px 32px 20px;text-align:center;border-bottom:1px solid #e9e1d5"><img src="${siteUrl}/assets/logo.png" width="76" height="76" alt="Ramat Essence Luxe" style="display:block;width:76px;height:76px;object-fit:contain;margin:0 auto 12px"><div style="font-family:Georgia,serif;font-size:22px;letter-spacing:2px;color:#292116">RAMAT ESSENCE LUXE</div><div style="margin-top:7px;font-size:10px;letter-spacing:2px;color:#a47b2d;text-transform:uppercase">Discover your signature. Define your presence.</div></td></tr><tr><td style="padding:34px 32px"><h1 style="margin:0 0 20px;font-family:Georgia,serif;font-size:25px;font-weight:400;color:#292116">${safeSubject}</h1><div style="font-size:15px;line-height:1.8;color:#51483c">${safeBody}</div><div style="margin-top:30px;padding-top:18px;border-top:1px solid #eee5d8;font-size:12px;line-height:1.7;color:#766b5e">Thank you for choosing Ramat Essence Luxe.<br><a href="${siteUrl}" style="color:#9a7028;text-decoration:none">Visit our fragrance boutique</a></div></td></tr><tr><td style="padding:15px 24px;background:#211b14;text-align:center;color:#e9d7b0;font-size:10px;letter-spacing:1.5px">RAMAT ESSENCE LUXE · LUXURY FRAGRANCE</td></tr></table></body></html>`;
}
function invoiceNumber() {
  const day = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  return `REL-${day}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

function mountExperienceRoutes(app, { query, requireAdmin, optionalUser }) {
  // Public review feed: only moderated reviews are visible.
  app.get('/api/reviews', async (req, res) => {
    try {
      const productId = clean(req.query.product_id, 64);
      const values = [];
      let where = "r.status = 'approved'";
      if (productId) { values.push(productId); where += ' AND r.product_id = $1'; }
      const result = await query(`SELECT r.id, r.product_id, r.customer_name, r.rating, r.title, r.body, r.verified_purchase, r.created_at
        FROM product_reviews r WHERE ${where} ORDER BY r.created_at DESC LIMIT 100`, values);
      res.json(result.rows);
    } catch (error) { console.error(error); res.status(503).json({ error: 'Reviews are temporarily unavailable.' }); }
  });

  app.post('/api/reviews', optionalUser, async (req, res) => {
    try {
      const productId = clean(req.body.product_id, 64);
      const name = clean(req.body.name, 120);
      const userEmail = normalizedEmail(req.body.email);
      const rating = Number(req.body.rating);
      const title = clean(req.body.title, 120);
      const body = clean(req.body.body, 2000);
      if (!/^[0-9a-f-]{36}$/i.test(productId) || !name || !validEmail(userEmail) || !Number.isInteger(rating) || rating < 1 || rating > 5 || !title || body.length < 12) {
        return res.status(400).json({ error: 'Provide a valid product, name, email, 1–5 rating, title and review of at least 12 characters.' });
      }
      const product = await query('SELECT id FROM products WHERE id = $1 AND active = TRUE', [productId]);
      if (!product.rowCount) return res.status(404).json({ error: 'Product not found.' });
      const purchase = await query(`SELECT 1 FROM orders o JOIN order_items i ON i.order_id = o.id
        WHERE i.product_id = $1 AND lower(o.customer_email) = $2 AND o.payment_status = 'paid' LIMIT 1`, [productId, userEmail]);
      const result = await query(`INSERT INTO product_reviews(product_id,user_id,customer_name,customer_email,rating,title,body,verified_purchase)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id,status,verified_purchase,created_at`,
        [productId, req.user?.sub || null, name, userEmail, rating, title, body, Boolean(purchase.rowCount)]);
      res.status(201).json({ ...result.rows[0], message: 'Review submitted for moderation.' });
    } catch (error) { console.error(error); res.status(400).json({ error: 'The review could not be submitted.' }); }
  });

  app.post('/api/newsletter', async (req, res) => {
    try {
      const userEmail = normalizedEmail(req.body.email);
      if (!validEmail(userEmail)) return res.status(400).json({ error: 'Enter a valid email address.' });
      await query(`INSERT INTO newsletter_subscribers(email,source,status) VALUES ($1,$2,'subscribed')
        ON CONFLICT (email) DO UPDATE SET status='subscribed', source=EXCLUDED.source, updated_at=now()`,
        [userEmail, clean(req.body.source || 'storefront', 40)]);
      res.status(201).json({ ok: true, message: 'Subscription saved.' });
    } catch (error) { console.error(error); res.status(503).json({ error: 'Subscription could not be saved.' }); }
  });

  app.post('/api/wholesale-inquiry', async (req, res) => {
    try {
      const name = clean(req.body.name, 120);
      const userEmail = normalizedEmail(req.body.email);
      const message = clean(req.body.message, 3000);
      const units = Number(req.body.estimated_units || 0);
      if (!name || !validEmail(userEmail) || message.length < 10) return res.status(400).json({ error: 'Provide your name, a valid email and a short inquiry.' });
      const result = await query(`INSERT INTO wholesale_inquiries(customer_name,customer_email,message,estimated_units)
        VALUES ($1,$2,$3,$4) RETURNING id,created_at`,
        [name,userEmail,message,Number.isInteger(units) && units > 0 ? Math.min(units,100000) : null]);
      res.status(201).json({ ok: true, inquiry: result.rows[0] });
    } catch (error) { console.error(error); res.status(503).json({ error: 'Inquiry could not be saved.' }); }
  });

  app.get('/api/admin/customers', requireAdmin, async (_req, res) => {
    try {
      const result = await query(`SELECT u.id,u.email,u.full_name,u.phone,u.created_at,u.updated_at,
        COUNT(o.id)::int AS order_count, COALESCE(SUM(CASE WHEN o.payment_status='paid' THEN o.total_kobo ELSE 0 END),0)::bigint AS lifetime_value_kobo,
        MAX(o.created_at) AS last_order_at
        FROM app_users u LEFT JOIN orders o ON o.user_id=u.id
        WHERE u.role='customer' GROUP BY u.id ORDER BY u.created_at DESC LIMIT 500`);
      res.json(result.rows);
    } catch (error) { console.error(error); res.status(503).json({ error: 'Customer records are unavailable.' }); }
  });

  app.get('/api/admin/reviews', requireAdmin, async (req, res) => {
    try {
      const status = ['pending','approved','rejected'].includes(req.query.status) ? req.query.status : null;
      const values = [];
      const filter = status ? 'WHERE r.status=$1' : '';
      if (status) values.push(status);
      const result = await query(`SELECT r.*,p.name AS product_name FROM product_reviews r
        JOIN products p ON p.id=r.product_id ${filter} ORDER BY r.created_at DESC LIMIT 300`, values);
      res.json(result.rows);
    } catch (error) { console.error(error); res.status(503).json({ error: 'Review records are unavailable.' }); }
  });

  app.patch('/api/admin/reviews/:id', requireAdmin, async (req, res) => {
    try {
      const status = clean(req.body.status, 20);
      if (!['approved','rejected','pending'].includes(status)) return res.status(400).json({ error: 'Invalid moderation status.' });
      const result = await query('UPDATE product_reviews SET status=$1,updated_at=now() WHERE id=$2 RETURNING *', [status, req.params.id]);
      if (!result.rowCount) return res.status(404).json({ error: 'Review not found.' });
      res.json(result.rows[0]);
    } catch (error) { console.error(error); res.status(400).json({ error: 'Review could not be updated.' }); }
  });

  app.get('/api/admin/subscribers', requireAdmin, async (_req, res) => {
    try { const result = await query('SELECT * FROM newsletter_subscribers ORDER BY created_at DESC LIMIT 1000'); res.json(result.rows); }
    catch (error) { console.error(error); res.status(503).json({ error: 'Subscriber records are unavailable.' }); }
  });

  app.get('/api/admin/wholesale-inquiries', requireAdmin, async (_req, res) => {
    try { const result = await query('SELECT * FROM wholesale_inquiries ORDER BY created_at DESC LIMIT 500'); res.json(result.rows); }
    catch (error) { console.error(error); res.status(503).json({ error: 'Wholesale inquiries are unavailable.' }); }
  });

  app.patch('/api/admin/wholesale-inquiries/:id', requireAdmin, async (req, res) => {
    try {
      const status = clean(req.body.status, 20);
      if (!['new','contacted','closed'].includes(status)) return res.status(400).json({ error: 'Invalid inquiry status.' });
      const result = await query('UPDATE wholesale_inquiries SET status=$1,updated_at=now() WHERE id=$2 RETURNING *', [status, req.params.id]);
      if (!result.rowCount) return res.status(404).json({ error: 'Inquiry not found.' });
      res.json(result.rows[0]);
    } catch (error) { console.error(error); res.status(400).json({ error: 'Inquiry could not be updated.' }); }
  });

  app.get('/api/admin/invoices', requireAdmin, async (_req, res) => {
    try {
      const result = await query(`SELECT i.id,i.invoice_number,i.created_at,i.snapshot,o.order_number,o.customer_name,o.customer_email,o.total_kobo,o.payment_status
        FROM invoices i JOIN orders o ON o.id=i.order_id ORDER BY i.created_at DESC LIMIT 300`);
      res.json(result.rows);
    } catch (error) { console.error(error); res.status(503).json({ error: 'Invoice records are unavailable.' }); }
  });

  app.post('/api/admin/invoices/:orderId', requireAdmin, async (req, res) => {
    try {
      const orderResult = await query('SELECT * FROM orders WHERE id=$1', [req.params.orderId]);
      if (!orderResult.rowCount) return res.status(404).json({ error: 'Order not found.' });
      const order = orderResult.rows[0];
      const items = await query('SELECT product_name,brand,quantity,unit_price_kobo,line_total_kobo FROM order_items WHERE order_id=$1 ORDER BY id', [order.id]);
      const existing = await query('SELECT * FROM invoices WHERE order_id=$1', [order.id]);
      if (existing.rowCount) return res.json(existing.rows[0]);
      const snapshot = { orderNumber: order.order_number, customerName: order.customer_name, customerEmail: order.customer_email, customerPhone: order.customer_phone, address: order.delivery_address, deliveryZone: order.delivery_zone, subtotalKobo: Number(order.subtotal_kobo), deliveryFeeKobo: Number(order.delivery_fee_kobo), totalKobo: Number(order.total_kobo), paymentStatus: order.payment_status, paymentMethod: order.payment_method, items: items.rows, issuedAt: new Date().toISOString() };
      const result = await query('INSERT INTO invoices(order_id,invoice_number,snapshot) VALUES ($1,$2,$3::jsonb) RETURNING *', [order.id, invoiceNumber(), JSON.stringify(snapshot)]);
      res.status(201).json(result.rows[0]);
    } catch (error) { console.error(error); res.status(400).json({ error: 'Invoice could not be created.' }); }
  });

  app.get('/api/admin/email/logs', requireAdmin, async (_req, res) => {
    try { const result = await query('SELECT * FROM email_logs ORDER BY created_at DESC LIMIT 200'); res.json(result.rows); }
    catch (error) { console.error(error); res.status(503).json({ error: 'Email history is unavailable.' }); }
  });

  app.post('/api/admin/email/send', requireAdmin, async (req, res) => {
    const recipient = normalizedEmail(req.body.to);
    const subject = clean(req.body.subject, 180);
    const body = clean(req.body.body, 10000);
    if (!validEmail(recipient) || !subject || !body) return res.status(400).json({ error: 'Recipient, subject and message are required.' });
    const apiKey = String(process.env.RESEND_API_KEY || '');
    const from = String(process.env.EMAIL_FROM || '');
    if (!apiKey || !from) return res.status(503).json({ error: 'Email sending is not configured. Set RESEND_API_KEY and EMAIL_FROM on Render.' });
    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from, to: [recipient], subject, text: [body, 'Ramat Essence Luxe', 'Discover your signature. Define your presence.'].join(String.fromCharCode(10)), html: brandedEmailHtml(subject, body) })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || 'Email provider rejected the message.');
      const saved = await query(`INSERT INTO email_logs(recipient,subject,status,provider_id) VALUES ($1,$2,'sent',$3) RETURNING *`, [recipient,subject,data.id || null]);
      res.status(201).json({ ok: true, log: saved.rows[0] });
    } catch (error) {
      await query(`INSERT INTO email_logs(recipient,subject,status,error_message) VALUES ($1,$2,'failed',$3)`, [recipient,subject,clean(error.message,500)]).catch(() => {});
      res.status(502).json({ error: 'Email could not be sent. Check the provider configuration and logs.' });
    }
  });
}

module.exports = { mountExperienceRoutes };
