const crypto = require('crypto');
const { h, text, emailClean, isEmail, HttpError, rateLimit } = require('../util');
const { isUuid, orderDto, attachOrderItems } = require('../dto');
const { placeOrder, markOrderPaid } = require('../orderService');
const { getPublicConfig, getSettingsSections } = require('../settings');
const { processAndStoreImage } = require('../imageStore');
const { orderPlacedEmail, paymentConfirmedEmail, receiptReceivedEmail, adminOrderAlertEmail, adminReceiptAlertEmail } = require('../email');
const { whatsappDigits } = require('../settings');

function safeEqualHex(a, b) {
  const ba = Buffer.from(String(a || ''), 'utf8');
  const bb = Buffer.from(String(b || ''), 'utf8');
  return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
}

async function findOrderForAccess(db, refParam, query, authUser) {
  const ref = text(refParam, 120);
  let r;
  if (isUuid(ref)) {
    r = await db.query('SELECT * FROM orders WHERE id = $1', [ref]);
  } else {
    r = await db.query('SELECT * FROM orders WHERE order_number = $1', [ref.toUpperCase()]);
  }
  if (!r.rowCount) throw new HttpError(404, 'We could not find that order.');
  const order = r.rows[0];
  if (authUser && (order.user_id === authUser.id || authUser.role === 'admin' || order.customer_email.toLowerCase() === authUser.email.toLowerCase())) {
    return order;
  }
  const token = text(query?.token || query?.orderToken, 120);
  if (token && order.checkout_token && safeEqualHex(token, order.checkout_token)) return order;
  throw new HttpError(403, 'Order access requires your secure order link or the account used to place it.');
}

function mountOrderRoutes(app, ctx) {
  const { db, config, paystack, email, auth } = ctx;
  const limitCheckout = (windowMs, max) => rateLimit({ windowMs, max, message: 'Too many order requests from this connection. Please try again shortly.', enabled: !config.disableRateLimit });
  const publicConfig = () => getPublicConfig(db, { ...config, email: { configured: email.configured } });

  async function sendOrderPlacedEmails(req, order, checkoutToken, whatsappUrl) {
    const sections = await getSettingsSections(db);
    const site = ctx.origin(req);
    const pub = await publicConfig();
    const msg = orderPlacedEmail({ ...order, whatsappUrl }, pub, checkoutToken, site);
    await ctx.runEmail(email.sendOne({ to: order.customerEmail, ...msg }));
    const adminTo = emailClean(sections.contact.email) || 'ramatluxeessence44@gmail.com';
    if (adminTo && adminTo !== order.customerEmail) {
      const adminMsg = adminOrderAlertEmail(order, pub, site);
      await ctx.runEmail(email.sendOne({ to: adminTo, ...adminMsg }));
    }
  }

  app.post('/api/checkout', limitCheckout(10 * 60 * 1000, 25), auth.optionalAuth, h(async (req, res) => {
    const paymentMethod = String(req.body?.paymentMethod || 'bank_transfer');
    if (paymentMethod === 'paystack' && (!paystack.configured || !(await publicConfig()).payments.paystackPublicKey)) {
      throw new HttpError(400, 'Online card payment is not enabled yet. Please choose bank transfer or WhatsApp.');
    }
    const placed = await placeOrder({ db, body: req.body, authUser: req.authUser });
    const order = placed.order;
    const checkoutToken = placed.checkoutToken;

    let whatsappUrl = null;
    if (paymentMethod === 'whatsapp') {
      const cfg = await publicConfig();
      const phone = cfg.contact.whatsappDigits || whatsappDigits(cfg.contact.whatsapp);
      const lines = order.items.map((i) => `• ${i.name} (${i.size}) x${i.quantity}`).join('\n');
      const waText = `Hello Ramat Essence Luxe, I would like to complete my order:\nOrder No: ${order.orderNumber}\n${lines}\nSubtotal: ₦${order.subtotalNgn.toLocaleString('en-NG')}\nDelivery (${order.deliveryZone}): ₦${order.deliveryFeeNgn.toLocaleString('en-NG')}\nTotal: ₦${order.totalNgn.toLocaleString('en-NG')}\nName: ${order.customerName}\nAddress: ${order.deliveryAddress}${order.city ? `, ${order.city}` : ''}\nPhone: ${order.customerPhone}`;
      whatsappUrl = `https://wa.me/${phone}?text=${encodeURIComponent(waText)}`;
    }

    await sendOrderPlacedEmails(req, order, checkoutToken, whatsappUrl);

    let authorizationUrl = null;
    let reference = null;
    if (paymentMethod === 'paystack') {
      reference = order.orderNumber;
      try {
        const init = await paystack.initializeTransaction({
          email: order.customerEmail,
          amountKobo: Math.round(Number(order.totalNgn) * 100),
          reference,
          callbackUrl: `${ctx.origin(req)}/payment/callback?reference=${encodeURIComponent(reference)}`,
          metadata: { order_id: order.id, order_number: order.orderNumber, custom_fields: [{ display_name: 'Order Number', variable_name: 'order_number', value: order.orderNumber }] },
        });
        authorizationUrl = init.authorization_url;
        await db.query('UPDATE orders SET paystack_reference = $1, updated_at = now() WHERE id = $2', [reference, order.id]);
      } catch (err) {
        // Do not leave a ghost order holding stock when Paystack initialization failed.
        const { cancelOrder } = require('../orderService');
        await cancelOrder(db, order.id, { reason: `Paystack initialization failed: ${err.message}`, restock: true, eventType: 'paystack_init_failed' });
        throw new HttpError(502, `We could not open the secure payment page: ${err.message}`);
      }
    }

    res.status(201).json({
      ok: true,
      orderId: order.id,
      orderNumber: order.orderNumber,
      order,
      totalNgn: order.totalNgn,
      checkoutToken,
      accessToken: checkoutToken,
      trackUrl: `/order-success?order=${encodeURIComponent(order.orderNumber)}&token=${encodeURIComponent(checkoutToken)}`,
      authorizationUrl,
      reference,
      whatsappUrl,
      emailConfigured: email.configured,
    });
  }));

  app.post('/api/payments/paystack/verify', limitCheckout(10 * 60 * 1000, 30), auth.optionalAuth, h(async (req, res) => {
    const reference = text(req.body?.reference || req.body?.trxref, 120);
    if (!reference) throw new HttpError(400, 'Payment reference is missing.');

    const orderRes = await db.query('SELECT * FROM orders WHERE paystack_reference = $1 OR order_number = $1', [reference]);
    if (!orderRes.rowCount) throw new HttpError(404, 'No order matches this payment reference.');
    const order = orderRes.rows[0];

    const isOwner = req.authUser && (order.user_id === req.authUser.id || order.customer_email.toLowerCase() === req.authUser.email.toLowerCase());
    const token = text(req.body?.token || req.query?.token, 120);
    const hasToken = token && order.checkout_token && safeEqualHex(token, order.checkout_token);
    if (!isOwner && !hasToken) throw new HttpError(403, 'You do not have permission to verify payment for this order.');

    if (order.payment_status === 'paid') {
      const [done] = await attachOrderItems(db, [order]);
      return res.json({ ok: true, alreadyPaid: true, status: 'paid', order: done });
    }
    if (order.order_status === 'cancelled' || order.payment_status === 'refunded') {
      throw new HttpError(409, 'This order was cancelled and cannot be paid for online. Please contact us on WhatsApp.');
    }
    if (!paystack.configured) throw new HttpError(503, 'Online payment verification is temporarily unavailable.');

    const data = await paystack.verifyTransaction(reference).catch((err) => {
      throw new HttpError(502, `Could not confirm payment with Paystack: ${err.message}`);
    });

    if (data.status !== 'success') {
      await db.query(
        `UPDATE orders SET payment_status = CASE WHEN order_status = 'pending' AND payment_method = 'paystack' THEN 'pending' ELSE payment_status END, updated_at = now() WHERE id = $1`,
        [order.id]
      );
      throw new HttpError(400, `Payment status is "${data.status}". If you were debited, please contact us with your reference ${reference}.`);
    }
    if (String(data.currency || 'NGN').toUpperCase() !== 'NGN') {
      throw new HttpError(400, 'Payment currency did not match Nigerian Naira (NGN).');
    }
    const paidKobo = Math.round(Number(data.amount || 0));
    const expectedKobo = Math.round(Number(order.total_kobo));
    if (paidKobo !== expectedKobo) {
      console.error(`Paystack amount mismatch for order ${order.order_number}: paid=${paidKobo} expected=${expectedKobo}`);
      throw new HttpError(400, 'The amount paid does not match this order total. Please contact support with your reference.');
    }

    const marked = await markOrderPaid(db, order.id, { reference, eventType: 'paystack_verified', methodNote: 'Verified with Paystack API' });
    if (marked.changed) {
      await require('../invoices').ensureInvoiceForOrder(db, order.id).catch(() => null);
      const sections = await getSettingsSections(db);
      const pub = await publicConfig();
      const msg = paymentConfirmedEmail(marked.order, pub, ctx.origin(req));
      await ctx.runEmail(email.sendOne({ to: marked.order.customerEmail, ...msg }));
      const adminTo = emailClean(sections.contact.email);
      if (adminTo) await ctx.runEmail(email.sendOne({ to: adminTo, ...msg }));
    }
    res.json({ ok: true, status: 'paid', order: marked.order });
  }));

  app.get('/api/orders', auth.optionalAuth, h(async (req, res) => {
    const ref = text(req.query.order || req.query.orderNumber || req.query.reference, 120);
    const order = await findOrderForAccess(db, ref, req.query, req.authUser);
    const [dto] = await attachOrderItems(db, [order]);
    const rRes = await db.query('SELECT id, filename, mime_type, width, height, created_at FROM media_assets WHERE order_id = $1 AND kind = \'receipt\' ORDER BY created_at DESC', [order.id]);
    const evRes = await db.query('SELECT event_type, created_at FROM order_events WHERE order_id = $1 ORDER BY created_at ASC', [order.id]);
    res.json({
      order: {
        ...dto,
        hasCheckoutToken: false,
        receipts: rRes.rows.map((row) => ({ id: row.id, createdAt: row.created_at, canView: true })),
        timeline: evRes.rows.map((e) => ({ event: e.event_type, at: e.created_at })),
      },
    });
  }));

  app.get('/api/orders/me', auth.requireAuth, h(async (req, res) => {
    const r = await db.query(
      'SELECT * FROM orders WHERE user_id = $1 OR LOWER(customer_email) = LOWER($2) ORDER BY created_at DESC LIMIT 100',
      [req.authUser.id, req.authUser.email]
    );
    res.json({ orders: await attachOrderItems(db, r.rows) });
  }));

  app.get('/api/orders/:idOrNumber/receipts/:receiptId', ctx.receiptAccess, h(async (req, res) => {
    const rid = text(req.params.receiptId, 60);
    if (!isUuid(rid)) throw new HttpError(404, 'Receipt image not found.');
    const r = await db.query(`SELECT data, mime_type FROM media_assets WHERE id = $1 AND order_id = $2 AND kind = 'receipt'`, [rid, req.receiptOrder.id]);
    if (!r.rowCount) throw new HttpError(404, 'Receipt image not found.');
    res.setHeader('Content-Type', r.rows[0].mime_type || 'image/webp');
    res.setHeader('Cache-Control', 'private, max-age=3600');
    res.send(Buffer.isBuffer(r.rows[0].data) ? r.rows[0].data : Buffer.from(r.rows[0].data));
  }));

  app.get('/api/media/:id', h(async (req, res) => {
    const id = text(req.params.id, 60);
    if (!isUuid(id)) throw new HttpError(404, 'Image not found.');
    const r = await db.query(`SELECT data, mime_type, filename FROM media_assets WHERE id = $1 AND kind = 'product'`, [id]);
    if (!r.rowCount) throw new HttpError(404, 'Image not found.');
    res.setHeader('Content-Type', r.rows[0].mime_type || 'image/webp');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.send(Buffer.isBuffer(r.rows[0].data) ? r.rows[0].data : Buffer.from(r.rows[0].data));
  }));

  app.post('/api/orders/:idOrNumber/receipt', limitCheckout(60 * 60 * 1000, 12), auth.optionalAuth, h(async (req, res) => {
    const order = await findOrderForAccess(db, req.params.idOrNumber, req.body || {}, req.authUser);
    if (order.payment_status === 'paid') throw new HttpError(409, 'Payment for this order is already confirmed.');
    if (order.order_status === 'cancelled' || order.payment_status === 'refunded') throw new HttpError(409, 'This order has been cancelled. Please place a new order.');
    if (req.body?.imageUrl) throw new HttpError(400, 'Please upload the receipt photo directly from your device.');

    const asset = await processAndStoreImage(db, {
      dataBase64: req.body?.data || req.body?.image || req.body?.dataUrl || req.body?.imageBase64,
      fileName: req.body?.filename || `receipt-${order.orderNumber}.webp`,
      kind: 'receipt',
      orderId: order.id,
    });

    await db.query(
      `UPDATE orders SET payment_status = 'awaiting_verification', updated_at = now()
       WHERE id = $1 AND payment_status <> 'paid'`,
      [order.id]
    );
    await db.query('INSERT INTO order_events(order_id, event_type, metadata) VALUES ($1, $2, $3::jsonb)', [
      order.id, 'receipt_uploaded', JSON.stringify({ mediaId: asset.id }),
    ]);

    const [updated] = await attachOrderItems(db, [{ ...order, payment_status: 'awaiting_verification' }]);
    const sections = await getSettingsSections(db);
    const pub = await publicConfig();
    const site = ctx.origin(req);
    const adminTo = emailClean(sections.contact.email) || 'ramatluxeessence44@gmail.com';
    if (adminTo) {
      const adminMsg = adminReceiptAlertEmail(updated, pub, site);
      await ctx.runEmail(email.sendOne({ to: adminTo, ...adminMsg }));
    }
    if (updated.customerEmail) {
      const custMsg = receiptReceivedEmail(updated, pub, site, req.body?.token);
      await ctx.runEmail(email.sendOne({ to: updated.customerEmail, ...custMsg }));
    }
    res.status(201).json({ ok: true, order: updated, receiptId: asset.id });
  }));

  // Branded customer receipt & invoice documents (after purchase, for every order).
  // Authorized via checkout token, signed-in owner/admin, or order number + checkout email.
  async function findOrderWithDocAccess(req) {
    const ref = text(req.params.idOrNumber, 120);
    let r;
    if (isUuid(ref)) r = await db.query('SELECT * FROM orders WHERE id = $1', [ref]);
    else r = await db.query('SELECT * FROM orders WHERE order_number = $1', [ref.toUpperCase()]);
    if (!r.rowCount) throw new HttpError(404, 'We could not find that order.');
    const order = r.rows[0];
    const user = req.authUser;
    if (user && (order.user_id === user.id || user.role === 'admin' || order.customer_email.toLowerCase() === user.email.toLowerCase())) {
      return order;
    }
    const token = text(req.query?.token || req.headers['x-order-token'], 120);
    if (token && order.checkout_token && safeEqualHex(token, order.checkout_token)) return order;
    const mail = emailClean(req.query?.email);
    if (mail && isEmail(mail) && mail.toLowerCase() === String(order.customer_email).toLowerCase()) return order;
    throw new HttpError(403, 'Please open your secure checkout link or verify with your order number and checkout email.');
  }

  app.get('/api/orders/:idOrNumber/receipt-document', limitCheckout(10 * 60 * 1000, 60), auth.optionalAuth, h(async (req, res) => {
    const order = await findOrderWithDocAccess(req);
    if (String(order.payment_status || '').toLowerCase() !== 'paid') {
      throw new HttpError(409, 'Your receipt will be available after payment has been confirmed. You can view your invoice in the meantime.');
    }
    const { renderOrderReceipt, makeReceiptNumber } = require('../invoices');
    const html = await renderOrderReceipt(db, order.id, { siteUrl: ctx.origin(req) });
    const number = makeReceiptNumber(order.order_number);
    if (req.query.raw === '1') return res.type('html').send(html);
    res.json({ ok: true, kind: 'receipt', number, paymentStatus: order.payment_status, orderNumber: order.order_number, html });
  }));

  app.get('/api/orders/:idOrNumber/invoice-document', limitCheckout(10 * 60 * 1000, 60), auth.optionalAuth, h(async (req, res) => {
    const order = await findOrderWithDocAccess(req);
    const { renderOrderInvoiceHtml, makeInvoiceNumber } = require('../invoices');
    const html = await renderOrderInvoiceHtml(db, order.id, { siteUrl: ctx.origin(req) });
    const existing = await db.query('SELECT invoice_number FROM invoices WHERE order_id = $1', [order.id]);
    const number = existing.rows[0]?.invoice_number || makeInvoiceNumber(order.order_number);
    if (req.query.raw === '1') return res.type('html').send(html);
    res.json({ ok: true, kind: 'invoice', number, paymentStatus: order.payment_status, orderNumber: order.order_number, html });
  }));

  app.post('/api/orders/lookup', limitCheckout(10 * 60 * 1000, 20), h(async (req, res) => {
    const orderNumber = text(req.body?.orderNumber || req.body?.reference, 60).toUpperCase();
    const mail = emailClean(req.body?.email || req.body?.customerEmail);
    if (!orderNumber || !isEmail(mail)) throw new HttpError(400, 'Enter both your order number and the email used at checkout.');
    const r = await db.query('SELECT * FROM orders WHERE order_number = $1 AND LOWER(customer_email) = $2', [orderNumber, mail]);
    if (!r.rowCount) throw new HttpError(404, 'No order matches that order number and email.');
    const [dto] = await attachOrderItems(db, r.rows);
    const mediaReceipts = await db.query(
      `SELECT id, created_at FROM media_assets WHERE order_id = $1 AND kind = 'receipt' ORDER BY created_at DESC`,
      [dto.id]
    );
    res.json({ order: { ...dto, receipts: mediaReceipts.rows.map((x) => ({ id: x.id, createdAt: x.created_at })) } });
  }));

  // Legacy /fallback bank transfer slip endpoint (compat with older links, stores via media_assets too).
  app.post('/api/bank-transfer/receipt', limitCheckout(60 * 60 * 1000, 12), auth.optionalAuth, h(async (req, res) => {
    const orderRef = req.body?.orderNumber || req.body?.orderId || req.body?.reference;
    const order = await findOrderForAccess(db, orderRef, req.body || {}, req.authUser);
    if (order.payment_status === 'paid') throw new HttpError(409, 'Payment for this order is already confirmed.');
    const asset = await processAndStoreImage(db, {
      dataBase64: req.body?.data || req.body?.image || req.body?.imageBase64 || req.body?.file,
      fileName: `receipt-${order.orderNumber}.webp`,
      kind: 'receipt',
      orderId: order.id,
    });
    await db.query(`UPDATE orders SET payment_status = 'awaiting_verification', updated_at = now() WHERE id = $1`, [order.id]);
    res.status(201).json({ ok: true, receiptId: asset.id, orderId: order.id, orderNumber: order.orderNumber, message: 'Receipt received. Our team will verify it shortly.' });
  }));

  app.get('/api/invoices/my', auth.requireAuth, h(async (req, res) => {
    const r = await db.query(
      `SELECT i.* FROM invoices i JOIN orders o ON o.id = i.order_id
       WHERE LOWER(o.customer_email) = LOWER($1) OR o.user_id = $2 ORDER BY i.created_at DESC LIMIT 100`,
      [req.authUser.email, req.authUser.id]
    );
    res.json({ invoices: r.rows.map(invoiceRowToJson) });
  }));
}

function invoiceRowToJson(inv) {
  const snap = inv.snapshot || {};
  return {
    id: inv.id,
    invoiceNumber: inv.invoice_number,
    orderId: inv.order_id || null,
    customerEmail: snap.customerEmail || '',
    total: Number(snap.totalNgn ?? snap.total ?? 0),
    snapshot: snap,
    createdAt: inv.created_at,
    updatedAt: inv.updated_at || inv.created_at,
  };
}

module.exports = { mountOrderRoutes, findOrderForAccess, safeEqualHex, invoiceRowToJson };
