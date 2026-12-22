const { HttpError, text, emailClean, isEmail, multiline, randomToken } = require('./util');
const { getSettingsSections } = require('./settings');
const { attachOrderItems } = require('./dto');
const { isUuid } = require('./util');

function normalizeLines(rawItems) {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    throw new HttpError(400, 'Your shopping bag is empty. Please add at least one fragrance to order.');
  }
  const map = new Map();
  for (const item of rawItems.slice(0, 120)) {
    const productId = text(item?.productId || item?.id || item?.product_id, 64);
    const size = text(item?.size || item?.variantSize || item?.sizeName, 120);
    const qty = Math.round(Number(item?.quantity ?? item?.qty));
    if (!isUuid(productId)) throw new HttpError(400, 'An item in your bag is no longer valid. Please refresh your bag and re-add it.');
    if (!size) throw new HttpError(400, 'Please choose a size for each item in your bag.');
    if (!Number.isFinite(qty) || qty < 1 || qty > 99) throw new HttpError(400, 'Item quantities must be whole numbers between 1 and 99.');
    const key = `${productId}::${size}`;
    map.set(key, { productId, size, quantity: (map.get(key)?.quantity || 0) + qty });
  }
  const merged = Array.from(map.values()).sort((a, b) => `${a.productId}|${a.size}`.localeCompare(`${b.productId}|${b.size}`));
  if (merged.length > 30) throw new HttpError(400, 'Please place an order with up to 30 different items at a time.');
  for (const line of merged) {
    if (line.quantity > 99) throw new HttpError(400, 'Maximum quantity per item size is 99.');
  }
  return merged;
}

function computeDeliveryFee(subtotalNgn, zone, deliverySettings) {
  const threshold = Math.max(0, Number(deliverySettings.freeShippingThresholdNgn || 0));
  if (threshold > 0 && subtotalNgn >= threshold) return 0;
  return Math.max(0, Math.round(Number(zone?.feeNgn || 0)));
}

async function placeOrder({ db, body, authUser }) {
  const b = body || {};
  const cust = b.customer || {};
  const customerName = text(b.customerName || b.customer_name || cust.name, 120);
  const customerEmail = emailClean(b.customerEmail || b.customer_email || cust.email);
  const customerPhone = text(b.customerPhone || b.customer_phone || cust.phone, 40);
  const deliveryAddress = text(b.deliveryAddress || b.delivery_address || b.address || cust.address, 350);
  const city = text(b.city || cust.city, 80);
  const notes = multiline(b.notes || b.note || cust.notes, 1000);
  const paymentMethod = String(b.paymentMethod || b.payment_method || 'bank_transfer').trim();
  const deliveryZoneId = text(b.deliveryZoneId || b.delivery_zone_id || b.zoneId, 80);

  if (customerName.length < 2) throw new HttpError(400, 'Please enter your full name.');
  if (!isEmail(customerEmail)) throw new HttpError(400, 'Please enter a valid email address for your order confirmation.');
  if (customerPhone.replace(/\D/g, '').length < 7) throw new HttpError(400, 'Please enter a valid phone number so our courier can reach you.');
  if (deliveryAddress.length < 5) throw new HttpError(400, 'Please enter your full delivery address.');
  if (city.length < 2) throw new HttpError(400, 'Please enter your city or town.');
  if (!['paystack', 'bank_transfer', 'whatsapp'].includes(paymentMethod)) {
    throw new HttpError(400, 'Please choose a valid payment method.');
  }

  const lines = normalizeLines(b.items);
  const orderNumberCandidate = `REL-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${randomToken(4).toUpperCase()}`;
  const checkoutToken = randomToken(24);

  return db.withTransaction(async (client) => {
    const sections = await getSettingsSections(client);
    const zones = Array.isArray(sections.delivery.zones) ? sections.delivery.zones : [];

    if (paymentMethod === 'paystack') {
      const { getPublicConfig } = require('./settings');
      // Secret check also lives on caller before calling placeOrder; double-check public key here via settings/env.
      const pk = sections.payments.paystackPublicKey || process.env.PUBLIC_PAYSTACK_KEY || process.env.PAYSTACK_PUBLIC_KEY || '';
      if (!pk) throw new HttpError(400, 'Online card payment is not available right now. Please use bank transfer or order via WhatsApp.');
    }
    if (paymentMethod === 'bank_transfer') {
      if (!sections.payments.bankName || !sections.payments.accountName || !sections.payments.accountNumber) {
        throw new HttpError(400, 'Bank transfer account details are not set yet. Please choose another payment option or order via WhatsApp.');
      }
    }

    let zone = zones.find((z) => z.id === deliveryZoneId);
    if (!zone && zones.length) zone = zones[0];
    if (!zone) {
      if (paymentMethod === 'whatsapp') zone = { id: 'custom', name: 'Nationwide (confirm with team)', feeNgn: 0, eta: '' };
      else throw new HttpError(400, 'Delivery zones are being updated. Please order via WhatsApp so we can confirm delivery to your area.');
    }

    // Lock product and variant rows deterministically (sorted above) to prevent overselling.
    const lineRecords = [];
    let subtotalKobo = 0;
    for (const line of lines) {
      const pRes = await client.query('SELECT * FROM products WHERE id = $1 FOR UPDATE', [line.productId]);
      if (!pRes.rowCount || !pRes.rows[0].active) {
        throw new HttpError(400, 'One of the items in your bag is no longer available. Please remove it and try again.');
      }
      const product = pRes.rows[0];
      const vRes = await client.query(
        'SELECT * FROM product_variants WHERE product_id = $1 AND size = $2 FOR UPDATE',
        [product.id, line.size]
      );
      if (!vRes.rowCount) {
        throw new HttpError(400, `Size "${line.size}" is not available for ${product.name}. Please refresh and choose another size.`);
      }
      const variant = vRes.rows[0];
      const available = Math.max(0, Number(variant.stock_qty));
      if (available < line.quantity) {
        throw new HttpError(409, available === 0
          ? `${product.name} (${line.size}) is out of stock right now.`
          : `Only ${available} left in stock for ${product.name} (${line.size}). Please reduce the quantity.`);
      }
      const unitKobo = Math.round(Number(variant.price_kobo));
      const lineTotal = unitKobo * line.quantity;
      subtotalKobo += lineTotal;
      lineRecords.push({
        productId: product.id,
        productName: product.name,
        size: variant.size,
        quantity: line.quantity,
        unitKobo,
        lineTotalKobo: lineTotal,
        imageUrl: product.image_url || '',
        variantRowId: variant.id,
      });
    }

    const subtotalNgn = Math.round(subtotalKobo / 100);
    const deliveryFeeNgn = computeDeliveryFee(subtotalNgn, zone, sections.delivery);
    const deliveryFeeKobo = deliveryFeeNgn * 100;
    const totalKobo = subtotalKobo + deliveryFeeKobo;

    const orderIns = await client.query(
      `INSERT INTO orders(
        order_number, checkout_token, user_id, customer_name, customer_email, customer_phone,
        delivery_address, delivery_zone, delivery_zone_id, city, delivery_fee_kobo, subtotal_kobo, total_kobo,
        notes, payment_method, payment_status, order_status
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,'pending','pending') RETURNING *`,
      [
        orderNumberCandidate, checkoutToken, authUser ? authUser.id : null,
        customerName, customerEmail, customerPhone, deliveryAddress,
        zone.name, zone.id, city, deliveryFeeKobo, subtotalKobo, totalKobo,
        notes || null, paymentMethod,
      ]
    );
    const orderRow = orderIns.rows[0];

    for (const lr of lineRecords) {
      await client.query(
        `INSERT INTO order_items(order_id, product_id, product_name, brand, quantity, unit_price_kobo, line_total_kobo, variant_size, image_url)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [orderRow.id, lr.productId, lr.productName, 'Ramat Essence Luxe', lr.quantity, lr.unitKobo, lr.lineTotalKobo, lr.size, lr.imageUrl]
      );
      await client.query(
        `UPDATE product_variants SET stock_qty = stock_qty - $1, updated_at = now() WHERE id = $2 AND stock_qty >= $1`,
        [lr.quantity, lr.variantRowId]
      );
    }

    const touchedIds = Array.from(new Set(lineRecords.map((l) => l.productId)));
    for (const pid of touchedIds) {
      const sumRes = await client.query('SELECT COALESCE(SUM(stock_qty), 0)::int AS s FROM product_variants WHERE product_id = $1', [pid]);
      await client.query('UPDATE products SET stock_qty = $1, updated_at = now() WHERE id = $2', [sumRes.rows[0].s, pid]);
    }

    await client.query(
      'INSERT INTO order_events(order_id, event_type, metadata) VALUES ($1, $2, $3::jsonb)',
      [orderRow.id, 'order_placed', JSON.stringify({ paymentMethod, deliveryZone: zone.name, totalNgn: subtotalNgn + deliveryFeeNgn })]
    );

    const [dto] = await attachOrderItems(client, [orderRow]);
    return { orderRow, order: dto, checkoutToken };
  });
}

async function loadOrderItems(q, orderId) {
  const r = await q.query('SELECT * FROM order_items WHERE order_id = $1', [orderId]);
  return r.rows;
}

async function restoreStockInTx(client, orderRow) {
  if (orderRow.stock_restored) return false;
  const items = await loadOrderItems(client, orderRow.id);
  const touchedProducts = new Set();
  for (const it of items) {
    if (!it.product_id) continue;
    let vr = null;
    if (it.variant_size) {
      const bySize = await client.query('SELECT id FROM product_variants WHERE product_id = $1 AND size = $2 FOR UPDATE', [it.product_id, it.variant_size]);
      if (bySize.rowCount) vr = bySize.rows[0];
    }
    if (!vr) {
      const firstV = await client.query('SELECT id FROM product_variants WHERE product_id = $1 ORDER BY sort_order ASC, created_at ASC LIMIT 1 FOR UPDATE', [it.product_id]);
      if (firstV.rowCount) vr = firstV.rows[0];
    }
    if (vr) {
      await client.query('UPDATE product_variants SET stock_qty = stock_qty + $1, updated_at = now() WHERE id = $2', [Number(it.quantity), vr.id]);
      touchedProducts.add(it.product_id);
    }
  }
  for (const pid of touchedProducts) {
    const s = await client.query('SELECT COALESCE(SUM(stock_qty), 0)::int AS s FROM product_variants WHERE product_id = $1', [pid]);
    await client.query('UPDATE products SET stock_qty = $1, updated_at = now() WHERE id = $2', [s.rows[0].s, pid]);
  }
  return true;
}

async function markOrderPaid(db, orderId, { reference = null, eventType = 'payment_verified', methodNote = '' } = {}) {
  return db.withTransaction(async (client) => {
    const r = await client.query('SELECT * FROM orders WHERE id = $1 FOR UPDATE', [orderId]);
    if (!r.rowCount) throw new HttpError(404, 'Order not found.');
    const row = r.rows[0];
    if (row.payment_status === 'paid') {
      return { orderRow: row, order: (await attachOrderItems(client, [row]))[0], changed: false };
    }
    if (row.order_status === 'cancelled' || row.payment_status === 'refunded') {
      throw new HttpError(409, 'This order was cancelled or refunded and cannot be marked paid without reviewing it.');
    }
    const nextOrderStatus = row.order_status === 'pending' ? 'processing' : row.order_status;
    const up = await client.query(
      `UPDATE orders SET payment_status = 'paid', order_status = $2, paid_at = COALESCE(paid_at, now()),
       paystack_reference = COALESCE($3, paystack_reference), updated_at = now() WHERE id = $1 RETURNING *`,
      [row.id, nextOrderStatus, reference]
    );
    await client.query('INSERT INTO order_events(order_id, event_type, metadata) VALUES ($1, $2, $3::jsonb)', [
      row.id, eventType, JSON.stringify({ reference, note: methodNote || '' }),
    ]);
    return { orderRow: up.rows[0], order: (await attachOrderItems(client, [up.rows[0]]))[0], changed: true };
  });
}

async function cancelOrder(db, orderId, { reason = '', restock = true, eventType = 'order_cancelled' } = {}) {
  return db.withTransaction(async (client) => {
    const r = await client.query('SELECT * FROM orders WHERE id = $1 FOR UPDATE', [orderId]);
    if (!r.rowCount) throw new HttpError(404, 'Order not found.');
    const row = r.rows[0];
    if (row.order_status === 'cancelled' || row.payment_status === 'refunded') {
      return { orderRow: row, order: (await attachOrderItems(client, [row]))[0], changed: false };
    }
    if (restock) {
      const restored = await restoreStockInTx(client, row);
      if (restored) {
        await client.query('UPDATE orders SET stock_restored = TRUE WHERE id = $1', [row.id]);
      }
    }
    const nextPaymentStatus = row.payment_status === 'paid' ? 'paid' : 'failed';
    const up = await client.query(
      `UPDATE orders SET order_status = 'cancelled', payment_status = $2, updated_at = now() WHERE id = $1 RETURNING *`,
      [row.id, nextPaymentStatus]
    );
    await client.query('INSERT INTO order_events(order_id, event_type, metadata) VALUES ($1, $2, $3::jsonb)', [
      row.id, eventType, JSON.stringify({ reason, restocked: Boolean(restock && !row.stock_restored) }),
    ]);
    return { orderRow: up.rows[0], order: (await attachOrderItems(client, [up.rows[0]]))[0], changed: true };
  });
}

module.exports = { placeOrder, markOrderPaid, cancelOrder, restoreStockInTx };
