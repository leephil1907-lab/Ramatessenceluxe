const { escapeHtml, moneyNgn, HttpError, text } = require('./util');
const { getSettingsSections } = require('./settings');
const { attachOrderItems } = require('./dto');
const { invoiceRowToJson } = require('./routes/orders');

function makeInvoiceNumber(orderNumber) {
  const clean = String(orderNumber || '').replace(/^REL-/, '').replace(/[^A-Za-z0-9-]/g, '');
  return `INV-${clean}`;
}

async function nextManualInvoiceNumber(q) {
  const countRes = await q.query('SELECT COUNT(*)::int AS c FROM invoices');
  return `INV-MAN-${new Date().getFullYear()}-${String(Number(countRes.rows[0]?.c || 0) + 1).padStart(4, '0')}`;
}

async function ensureInvoiceForOrder(db, orderId, { refresh = false } = {}) {
  const r = await db.query('SELECT * FROM orders WHERE id = $1', [orderId]);
  if (!r.rowCount) throw new HttpError(404, 'Order not found.');
  const order = r.rows[0];
  const [dto] = await attachOrderItems(db, [order]);

  const snapshot = {
    customerName: dto.customerName,
    customerEmail: dto.customerEmail,
    customerPhone: dto.customerPhone,
    deliveryAddress: dto.deliveryAddress,
    city: dto.city || '',
    deliveryZone: dto.deliveryZone,
    orderNumber: dto.orderNumber,
    paymentMethod: dto.paymentMethod,
    paymentStatus: dto.paymentStatus,
    orderStatus: dto.orderStatus,
    items: dto.items.map((it) => ({ name: it.name, size: it.size, quantity: it.quantity, unitPriceNgn: it.unitPriceNgn, lineTotalNgn: it.lineTotalNgn })),
    subtotalNgn: dto.subtotalNgn,
    shippingNgn: dto.deliveryFeeNgn,
    deliveryFeeNgn: dto.deliveryFeeNgn,
    totalNgn: dto.totalNgn,
    total: dto.totalNgn,
    orderDate: dto.createdAt,
    paidAt: dto.paidAt || null,
  };

  const existing = await db.query('SELECT * FROM invoices WHERE order_id = $1', [orderId]);
  if (existing.rowCount) {
    if (refresh) {
      const up = await db.query('UPDATE invoices SET snapshot = $2::jsonb, updated_at = now() WHERE id = $1 RETURNING *', [existing.rows[0].id, JSON.stringify(snapshot)]);
      return invoiceRowToJson(up.rows[0]);
    }
    return invoiceRowToJson(existing.rows[0]);
  }

  const invNum = makeInvoiceNumber(order.order_number);
  const ins = await db.query(
    `INSERT INTO invoices(order_id, invoice_number, snapshot) VALUES ($1, $2, $3::jsonb)
     ON CONFLICT (order_id) DO UPDATE SET snapshot = EXCLUDED.snapshot, updated_at = now() RETURNING *`,
    [orderId, invNum, JSON.stringify(snapshot)]
  );
  return invoiceRowToJson(ins.rows[0]);
}

async function createManualInvoice(db, body) {
  const b = body || {};
  const customerName = text(b.customerName, 120);
  const customerEmail = String(b.customerEmail || '').trim().slice(0, 160);
  const customerPhone = text(b.customerPhone, 40);
  const deliveryAddress = text(b.deliveryAddress, 350);
  const itemsRaw = Array.isArray(b.items) ? b.items : [];
  if (customerName.length < 2) throw new HttpError(400, 'Please enter the customer name for the invoice.');
  if (!itemsRaw.length) throw new HttpError(400, 'Add at least one line item to create an invoice.');

  const items = itemsRaw.slice(0, 50).map((it) => {
    const quantity = Math.max(1, Math.min(9999, Math.round(Number(it.quantity) || 1)));
    const unitPriceNgn = Math.max(0, Math.round(Number(it.unitPriceNgn) || 0));
    const name = text(it.name, 180) || 'Fragrance';
    return { name, size: text(it.size || it.variantSize, 60), quantity, unitPriceNgn, lineTotalNgn: quantity * unitPriceNgn };
  });
  const subtotalNgn = items.reduce((s, i) => s + i.lineTotalNgn, 0);
  const shippingNgn = Math.max(0, Math.round(Number(b.shippingNgn) || 0));
  const totalNgn = subtotalNgn + shippingNgn;
  const note = text(b.notes, 500);

  const invoiceNumber = b.invoiceNumber ? text(b.invoiceNumber, 60) : await nextManualInvoiceNumber(db);
  const snapshot = {
    customerName,
    customerEmail,
    customerPhone,
    deliveryAddress,
    items,
    subtotalNgn,
    shippingNgn,
    deliveryFeeNgn: shippingNgn,
    totalNgn,
    total: totalNgn,
    note,
    manual: true,
  };

  try {
    const ins = await db.query(
      `INSERT INTO invoices(order_id, invoice_number, snapshot) VALUES ($1, $2, $3::jsonb) RETURNING *`,
      [b.orderId || null, invoiceNumber, JSON.stringify(snapshot)]
    );
    return invoiceRowToJson(ins.rows[0]);
  } catch (err) {
    if (String(err.message || '').includes('invoices_invoice_number_key')) {
      throw new HttpError(409, `Invoice number ${invoiceNumber} already exists. Leave it blank to auto-generate one.`);
    }
    throw err;
  }
}

function makeReceiptNumber(orderNumber) {
  const clean = String(orderNumber || 'ORDER').replace(/^REL-/, '').replace(/[^A-Za-z0-9-]/g, '');
  return `RCT-${clean}`;
}

function fmtDate(value) {
  try {
    return new Date(value || Date.now()).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  } catch (_) {
    return new Date().toLocaleDateString('en-GB');
  }
}

function methodLabel(m) {
  const map = { bank_transfer: 'Bank Transfer', whatsapp: 'WhatsApp Order', paystack: 'Paystack (Card / Transfer)' };
  const raw = String(m || '').trim();
  if (!raw) return 'As Agreed';
  return map[raw] || raw.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function paymentStatusLabel(s) {
  const map = {
    paid: 'Paid in Full',
    awaiting_verification: 'Verification in Progress',
    pending: 'Payment Pending',
    failed: 'Payment Not Confirmed',
    refunded: 'Refunded',
  };
  return map[s] || String(s || 'Pending').replace(/_/g, ' ').toUpperCase();
}

function renderBrandedDocument({ kind, docNumber, dateValue, s, sections, siteUrl, titleTag }) {
  const brand = sections.brand || {};
  const contact = sections.contact || {};
  const social = sections.social || {};
  const payments = sections.payments || {};
  const brandName = brand.name || 'Ramat Essence Luxe';
  const base = String(siteUrl || '').replace(/\/+$/, '');
  const logoUrl = `${base}/assets/brand/medallion.png`;
  const waRaw = String(contact.whatsapp || contact.whatsappDigits || '').replace(/[^\d]/g, '');
  const waHref = waRaw ? `https://wa.me/${waRaw}` : '';
  const waDisplay = String(contact.whatsappDisplay || (waRaw ? `+${waRaw}` : ''));
  const isReceipt = kind === 'receipt';
  const isPaid = String(s.paymentStatus || '').toLowerCase() === 'paid';
  const totalNgn = Number(s.totalNgn ?? s.total ?? 0);
  const paidAmount = isPaid ? totalNgn : Number(s.amountPaidNgn ?? 0);
  const balanceNgn = Math.max(0, totalNgn - paidAmount);
  const badgeText = paymentStatusLabel(s.paymentStatus || (isPaid ? 'paid' : 'pending'));
  const isPaidLike = badgeText === 'Paid in Full';
  const badgeBg = isPaidLike ? '#e7f6ec' : '#fbf2d8';
  const badgeColor = isPaidLike ? '#1b7a3e' : '#8a6414';
  const badgeBorder = isPaidLike ? '#a8e0ba' : '#ebd18a';

  const items = Array.isArray(s.items) ? s.items : [];
  const rows = items.map((it) => {
    const qty = Number(it.quantity || 1);
    const unit = Number(it.unitPriceNgn || 0);
    const lineTotal = Number(it.lineTotalNgn ?? unit * qty);
    return `<tr>
      <td style="padding:12px 8px;border-bottom:1px solid #ece3d3;font-size:13px;color:#171411;vertical-align:top;word-break:break-word;">
        <strong style="font-weight:600;">${escapeHtml(it.name || it.description || 'Fragrance')}</strong>
        ${it.size ? `<div style="font-size:12px;color:#7a7065;margin-top:3px;">Size: ${escapeHtml(it.size)}</div>` : ''}
      </td>
      <td style="padding:12px 6px;border-bottom:1px solid #ece3d3;font-size:13px;color:#171411;text-align:center;vertical-align:top;white-space:nowrap;">${qty}</td>
      <td style="padding:12px 6px;border-bottom:1px solid #ece3d3;font-size:13px;color:#171411;text-align:right;vertical-align:top;white-space:nowrap;">${moneyNgn(unit)}</td>
      <td style="padding:12px 4px;border-bottom:1px solid #ece3d3;font-size:13px;color:#171411;text-align:right;font-weight:700;vertical-align:top;white-space:nowrap;">${moneyNgn(lineTotal)}</td>
    </tr>`;
  }).join('');

  const showBankBlock = !isReceipt || (!isPaid && payments.bankName && payments.accountNumber);
  const socialLinks = [
    social.instagram ? `<a href="${escapeHtml(social.instagram)}" style="color:#b98a2f;text-decoration:none;">Instagram</a>` : '',
    social.tiktok ? `<a href="${escapeHtml(social.tiktok)}" style="color:#b98a2f;text-decoration:none;">TikTok</a>` : '',
    social.facebook ? `<a href="${escapeHtml(social.facebook)}" style="color:#b98a2f;text-decoration:none;">Facebook</a>` : '',
  ].filter(Boolean).join(' &nbsp;·&nbsp; ');

  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(titleTag || `${docNumber} — ${brandName}`)}</title>
<style>
  * { box-sizing: border-box; }
  html, body { max-width: 100%; overflow-x: hidden; }
  body { margin: 0; background: #efe9de; font-family: 'Helvetica Neue', Arial, sans-serif; color: #171411; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .sheet { width: 100%; max-width: 800px; margin: 0 auto; background: #fffdfa; border: 1px solid #e5dccb; overflow: hidden; }
  .invoice-sheet .masthead { background: #211d17; color: #fff; border-bottom: 5px solid #c5a15c; }
  .invoice-sheet .brand-name, .invoice-sheet .doc-title { color: #fff; }
  .invoice-sheet .brand-tagline, .invoice-sheet .brand-slogan { color: #d7c6a2; }
  .invoice-sheet .doc-number { color: #e0c27f; }
  .receipt-sheet .masthead { background: #f2f7ef; border-bottom: 5px solid #62835e; }
  .receipt-sheet .doc-title { color: #315b38; }
  .receipt-sheet .doc-number { color: #52754d; }
  .receipt-confirmation { display:flex; align-items:center; justify-content:space-between; gap:16px; margin:0 0 24px; padding:18px 20px; background:#edf6eb; border:1px solid #c9ddc4; }
  .receipt-confirmation strong { display:block; color:#285c34; font-family:Georgia,serif; font-size:20px; }
  .receipt-confirmation span { display:block; margin-top:4px; color:#527052; font-size:11px; }
  .receipt-paid-stamp { flex-shrink:0; border:2px solid #43804c; color:#43804c; padding:7px 12px; font-size:12px; font-weight:800; letter-spacing:2px; transform:rotate(-5deg); }
  .invoice-payment-note { margin:0 0 22px; padding:14px 16px; border-left:3px solid #c5a15c; background:#f8f4eb; color:#65583f; font-size:12px; line-height:1.65; }
  .masthead { background: #fff6dc; color: #1c160d; padding: 26px 34px; border-bottom: 4px solid #f7bf17; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 16px; }
  .brand-box { display: flex; align-items: center; gap: 14px; min-width: 0; }
  .brand-logo { width: 68px; height: 68px; object-fit: contain; flex-shrink: 0; display: block; }
  .brand-name { font-family: Georgia, 'Times New Roman', serif; font-size: 25px; font-weight: bold; color: #8a5e13; line-height: 1.1; letter-spacing: 0.3px; }
  .brand-tagline { font-family: Georgia, serif; font-style: italic; font-size: 13px; color: #7a5618; margin-top: 5px; }
  .brand-slogan { font-size: 10px; color: #6b5335; letter-spacing: 1.6px; text-transform: uppercase; margin-top: 4px; }
  .doc-kind { text-align: right; }
  .doc-title { font-family: Georgia, serif; font-size: 26px; letter-spacing: 3px; color: #1c160d; font-weight: normal; text-transform: uppercase; }
  .doc-number { font-size: 13px; font-weight: bold; color: #8a5e13; margin-top: 6px; }
  .body { padding: 30px 34px; }
  .meta-grid { display: flex; justify-content: space-between; flex-wrap: wrap; gap: 20px; margin-bottom: 24px; }
  .meta-col { flex: 1 1 240px; min-width: 0; }
  .eyebrow { font-size: 10px; letter-spacing: 2px; text-transform: uppercase; color: #b98a2f; font-weight: 700; margin-bottom: 7px; }
  .muted { color: #6d655d; font-size: 12px; line-height: 1.65; word-break: break-word; }
  .badge { display: inline-block; padding: 5px 11px; border-radius: 999px; font-size: 11px; font-weight: 700; background: ${badgeBg}; color: ${badgeColor}; border: 1px solid ${badgeBorder}; margin-top: 6px; }
  .right { text-align: right; }
  .table-wrap { width: 100%; overflow-x: auto; }
  table.items { width: 100%; border-collapse: collapse; margin-top: 6px; table-layout: auto; }
  .totals-wrap { display: flex; justify-content: space-between; flex-wrap: wrap; gap: 22px; margin-top: 22px; align-items: flex-start; }
  .notes-box { flex: 1 1 260px; min-width: 0; font-size: 12px; color: #5f574e; line-height: 1.7; }
  .totals-box { width: 100%; max-width: 290px; flex-shrink: 0; }
  .t-row { display: flex; justify-content: space-between; gap: 12px; padding: 7px 0; font-size: 13px; }
  .t-total { display: flex; justify-content: space-between; gap: 12px; padding: 12px 0; margin-top: 6px; border-top: 2px solid #b98a2f; font-size: 18px; font-weight: bold; }
  .footer { margin-top: 34px; padding-top: 18px; border-top: 1px solid #e5dccb; text-align: center; font-size: 11px; color: #6d655d; line-height: 1.8; }
  .footer strong { color: #14100d; }
  .footer a { color: #b98a2f; text-decoration: none; }
  @media screen and (min-width: 820px) { body { padding: 24px 16px; } }
  @media screen and (max-width: 640px) {
    .masthead { padding: 20px 18px; gap: 12px; }
    .brand-box { width: 100%; gap: 10px; }
    .doc-kind { text-align: left; }
    .doc-title { font-size: 20px; letter-spacing: 2px; }
    .brand-name { font-size: 20px; }
    .brand-logo { width: 54px; height: 54px; }
    .body { padding: 20px 14px; }
    .meta-grid { gap: 14px; margin-bottom: 18px; }
    .meta-col.right, .right { text-align: left; }
    .totals-box { max-width: 100%; }
    table.items { font-size: 11px; }
    th, td { padding-left: 4px !important; padding-right: 4px !important; font-size: 11px !important; }
  }
  @media print {
    @page { margin: 12mm; }
    body { background: #fff; }
    .sheet { box-shadow: none; margin: 0; max-width: none; border: none; }
  }
</style></head>
<body>
  <div class="sheet ${isReceipt ? 'receipt-sheet' : 'invoice-sheet'}">
    <div class="masthead">
      <div class="brand-box">
        <img class="brand-logo" src="${escapeHtml(logoUrl)}" alt="${escapeHtml(brandName)} emblem" />
        <div>
          <div class="brand-name">${escapeHtml(brandName)}</div>
          <div class="brand-tagline">${escapeHtml(brand.tagline || 'Smell Like Luxury. Feel Like Royalty.')}</div>
          <div class="brand-slogan">${escapeHtml(brand.slogan || 'Evoke the essence of uniqueness')}</div>
        </div>
      </div>
      <div class="doc-kind">
        <div class="doc-title">${isReceipt ? 'Receipt' : 'Invoice'}</div>
        <div class="doc-number">${escapeHtml(docNumber)}</div>
        <div style="margin-top:8px;display:inline-block;padding:4px 14px;border:2px solid ${isPaid ? '#2fbf71' : '#ddbd76'};color:${isPaid ? '#3ce083' : '#f7bf17'};font-size:12px;font-weight:800;letter-spacing:2.5px;text-transform:uppercase;border-radius:3px;">${isPaid ? 'PAID' : 'AWAITING PAYMENT'}</div>
      </div>
    </div>

    <div class="body">
      ${isReceipt ? `<div class="receipt-confirmation"><div><strong>Payment received. Thank you.</strong><span>This document confirms the payment recorded for your order.</span></div><div class="receipt-paid-stamp">PAID</div></div>` : `<div class="invoice-payment-note"><strong>Payment request</strong><br/>Please review the order details and complete payment using the available payment instructions. Keep your invoice number as your payment reference.</div>`}
      <div class="meta-grid">
        <div class="meta-col">
          <div class="eyebrow">${isReceipt ? 'Customer / Received From' : 'Bill &amp; Deliver To'}</div>
          <div style="font-size:15px;font-weight:700;margin-bottom:4px;">${escapeHtml(s.customerName || 'Valued Customer')}</div>
          <div class="muted">
            ${s.deliveryAddress ? `${escapeHtml(s.deliveryAddress)}${s.city ? `, ${escapeHtml(s.city)}` : ''}<br/>` : ''}
            ${s.customerPhone ? `Phone: ${escapeHtml(s.customerPhone)}<br/>` : ''}
            ${s.customerEmail ? escapeHtml(s.customerEmail) : ''}
          </div>
        </div>
        <div class="meta-col right">
          <div class="eyebrow">Document Details</div>
          <div class="muted">
            Date Issued: <strong style="color:#171411;">${escapeHtml(fmtDate(dateValue))}</strong><br/>
            ${s.orderNumber ? `Order No: <strong style="color:#171411;">${escapeHtml(s.orderNumber)}</strong><br/>` : ''}
            ${s.paidAt ? `Date Paid: <strong style="color:#171411;">${escapeHtml(fmtDate(s.paidAt))}</strong><br/>` : ''}
            Payment Method: ${escapeHtml(methodLabel(s.paymentMethod))}<br/>
          </div>
          <div class="badge">${escapeHtml(badgeText)}</div>
        </div>
      </div>

      <div class="table-wrap">
        <table class="items">
          <thead>
            <tr style="background:#f7bf17;color:#1c160d;font-size:10px;text-transform:uppercase;letter-spacing:1px;">
              <th style="padding:11px 8px;text-align:left;font-weight:700;">Fragrance &amp; Size</th>
              <th style="padding:11px 6px;text-align:center;font-weight:700;">Qty</th>
              <th style="padding:11px 6px;text-align:right;font-weight:700;">Unit Price</th>
              <th style="padding:11px 4px;text-align:right;font-weight:700;">Line Total</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>

      <div class="totals-wrap">
        <div class="notes-box">
          ${showBankBlock && payments.bankName ? `<div style="margin-bottom:12px;padding:12px;border:1px solid #e5dccb;background:#fbf7ef;"><strong style="color:#171411;">Bank Transfer Details</strong><br/>Bank: ${escapeHtml(payments.bankName)}${payments.accountName ? `<br/>Account Name: ${escapeHtml(payments.accountName)}` : ''}${payments.accountNumber ? `<br/>Account No: <strong>${escapeHtml(payments.accountNumber)}</strong>` : ''}${s.orderNumber ? `<br/>Narration / Ref: ${escapeHtml(s.orderNumber)}` : ''}</div>` : ''}
          ${s.note ? `<div style="margin-bottom:10px;"><strong style="color:#171411;">Note:</strong> ${escapeHtml(s.note)}</div>` : ''}
          ${s.narrationNote ? `<div style="margin-bottom:10px;">${escapeHtml(s.narrationNote)}</div>` : ''}
          <div>${escapeHtml(brand.cacLabel || '')}${brand.cacLabel ? ' · ' : ''}Online store · Nationwide delivery in Nigeria</div>
        </div>
        <div class="totals-box">
          <div class="t-row"><span>Subtotal</span><strong>${moneyNgn(s.subtotalNgn ?? 0)}</strong></div>
          <div class="t-row"><span>Delivery / Shipping</span><strong>${moneyNgn(s.shippingNgn ?? s.deliveryFeeNgn ?? 0)}</strong></div>
          <div class="t-total"><span>${isReceipt ? (isPaid ? 'Total Paid' : 'Order Total') : 'Invoice Total'}</span><span>${moneyNgn(totalNgn)}</span></div>
          ${isReceipt ? `<div class="t-row"><span>${isPaid ? 'Amount Paid' : 'Amount Paid So Far'}</span><strong style="color:#1b7a3e;">${moneyNgn(paidAmount)}</strong></div>
          <div class="t-row" style="font-weight:700;"><span>Balance Due</span><strong style="color:${balanceNgn > 0 ? '#b98a2f' : '#171411'};">${moneyNgn(balanceNgn)}</strong></div>` : ''}
        </div>
      </div>

      <div class="footer">
        <strong>${escapeHtml(brand.tagline || 'Smell Like Luxury. Feel Like Royalty.')}</strong><br/>
        Thank you for choosing ${escapeHtml(brandName)}. ${escapeHtml(brand.slogan || 'Evoke the essence of uniqueness')}.<br/>
        ${contact.email ? `Email: <a href="mailto:${escapeHtml(contact.email)}">${escapeHtml(contact.email)}</a>` : ''}
        ${waHref ? ` &nbsp;·&nbsp; WhatsApp: <a href="${escapeHtml(waHref)}">${escapeHtml(waDisplay)}</a>` : ''}
        ${socialLinks ? `<br/>${socialLinks}` : ''}
      </div>
    </div>
  </div>
</body></html>`;
}

async function withLiveOrderPayment(db, orderId, snapshot = {}) {
  if (!orderId) return snapshot;
  const or = await db.query('SELECT payment_status, paid_at FROM orders WHERE id = $1', [orderId]);
  if (!or.rowCount) return snapshot;
  return {
    ...snapshot,
    paymentStatus: or.rows[0].payment_status || snapshot.paymentStatus || 'pending',
    paidAt: or.rows[0].paid_at || snapshot.paidAt || null,
  };
}

async function renderPrintableInvoice(db, invoiceId, options = {}) {
  const r = await db.query('SELECT * FROM invoices WHERE id = $1', [invoiceId]);
  if (!r.rowCount) throw new HttpError(404, 'Invoice not found.');
  const inv = invoiceRowToJson(r.rows[0]);
  const sections = await getSettingsSections(db);
  return renderBrandedDocument({
    kind: 'invoice',
    docNumber: inv.invoiceNumber,
    dateValue: inv.createdAt,
    s: await withLiveOrderPayment(db, inv.orderId, inv.snapshot || {}),
    sections,
    siteUrl: options.siteUrl || '',
    titleTag: `${inv.invoiceNumber} — Invoice`,
  });
}

async function renderOrderReceipt(db, orderId, options = {}) {
  const r = await db.query('SELECT * FROM orders WHERE id = $1', [orderId]);
  if (!r.rowCount) throw new HttpError(404, 'Order not found.');
  if (String(r.rows[0].payment_status || '').toLowerCase() !== 'paid') {
    throw new HttpError(409, 'A receipt is issued after payment has been confirmed. You can view your invoice while payment is pending.');
  }
  const [dto] = await attachOrderItems(db, [r.rows[0]]);
  const sections = await getSettingsSections(db);
  const s = {
    customerName: dto.customerName,
    customerEmail: dto.customerEmail,
    customerPhone: dto.customerPhone,
    deliveryAddress: dto.deliveryAddress,
    city: dto.city || '',
    orderNumber: dto.orderNumber,
    paymentMethod: dto.paymentMethod,
    paymentStatus: dto.paymentStatus,
    paidAt: r.rows[0].paid_at || null,
    items: dto.items.map((it) => ({ name: it.name, size: it.size, quantity: it.quantity, unitPriceNgn: it.unitPriceNgn, lineTotalNgn: it.lineTotalNgn })),
    subtotalNgn: dto.subtotalNgn,
    shippingNgn: dto.deliveryFeeNgn,
    deliveryFeeNgn: dto.deliveryFeeNgn,
    totalNgn: dto.totalNgn,
    note: dto.orderStatus === 'cancelled' ? 'This order has been cancelled.' : '',
  };
  return renderBrandedDocument({
    kind: 'receipt',
    docNumber: makeReceiptNumber(dto.orderNumber),
    dateValue: dto.createdAt,
    s,
    sections,
    siteUrl: options.siteUrl || '',
    titleTag: `${makeReceiptNumber(dto.orderNumber)} — Receipt`,
  });
}

async function renderOrderInvoiceHtml(db, orderId, options = {}) {
  const r = await db.query('SELECT * FROM invoices WHERE order_id = $1', [orderId]);
  if (r.rowCount) {
    return renderBrandedDocument({
      kind: 'invoice',
      docNumber: r.rows[0].invoice_number,
      dateValue: r.rows[0].created_at,
      s: await withLiveOrderPayment(db, orderId, r.rows[0].snapshot || {}),
      sections: await getSettingsSections(db),
      siteUrl: options.siteUrl || '',
      titleTag: `${r.rows[0].invoice_number} — Invoice`,
    });
  }
  const or = await db.query('SELECT * FROM orders WHERE id = $1', [orderId]);
  if (!or.rowCount) throw new HttpError(404, 'Order not found.');
  const row = or.rows[0];
  const [dto] = await attachOrderItems(db, [row]);
  const s = {
    customerName: dto.customerName,
    customerEmail: dto.customerEmail,
    customerPhone: dto.customerPhone,
    deliveryAddress: dto.deliveryAddress,
    city: dto.city || '',
    orderNumber: dto.orderNumber,
    paymentMethod: dto.paymentMethod,
    paymentStatus: dto.paymentStatus,
    paidAt: dto.paidAt || null,
    items: dto.items.map((it) => ({ name: it.name, size: it.size, quantity: it.quantity, unitPriceNgn: it.unitPriceNgn, lineTotalNgn: it.lineTotalNgn })),
    subtotalNgn: dto.subtotalNgn,
    shippingNgn: dto.deliveryFeeNgn,
    deliveryFeeNgn: dto.deliveryFeeNgn,
    totalNgn: dto.totalNgn,
  };
  return renderBrandedDocument({
    kind: 'invoice',
    docNumber: makeInvoiceNumber(dto.orderNumber),
    dateValue: dto.createdAt,
    s,
    sections: await getSettingsSections(db),
    siteUrl: options.siteUrl || '',
    titleTag: `${makeInvoiceNumber(dto.orderNumber)} — Invoice`,
  });
}

module.exports = { ensureInvoiceForOrder, createManualInvoice, renderPrintableInvoice, renderOrderReceipt, renderOrderInvoiceHtml, makeInvoiceNumber, makeReceiptNumber };
