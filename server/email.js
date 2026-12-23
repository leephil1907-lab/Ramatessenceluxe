const { escapeHtml, moneyNgn, isEmail } = require('./util');

function createEmailService({ db, config }) {
  const fetchImpl = config.emailFetch || globalThis.fetch;
  const resendApiKey = config.resendApiKey !== undefined ? String(config.resendApiKey || '').trim() : String(process.env.RESEND_API_KEY || '').trim();
  const fromAddress = (config.emailFrom || process.env.EMAIL_FROM || 'Ramat Essence Luxe <onboarding@resend.dev>').trim();

  async function logEmail(recipient, subject, status, providerId = null, errorMessage = null, kind = '') {
    try {
      await db.query(
        `INSERT INTO email_logs(recipient, subject, status, provider_id, error_message) VALUES ($1, $2, $3, $4, $5)`,
        [String(recipient).slice(0, 160), String(subject).slice(0, 250), status, providerId ? String(providerId).slice(0, 180) : null, errorMessage ? String(errorMessage).slice(0, 450) : null]
      );
      void kind;
    } catch (err) {
      console.error('Failed to write email log:', err.message);
    }
  }

  async function sendOne({ to, subject, html, text }) {
    if (!isEmail(to)) return { status: 'skipped', sent: false, error: 'Invalid recipient email address.' };
    if (!resendApiKey) {
      await logEmail(to, subject, 'skipped', null, 'Email sending is not configured on the server (RESEND_API_KEY missing).');
      return { status: 'skipped', sent: false, error: 'Email sending is not configured (RESEND_API_KEY missing).' };
    }
    try {
      const res = await fetchImpl('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${resendApiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from: fromAddress, to: [to], subject, html, text }),
        signal: AbortSignal.timeout(12000),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || `Email provider returned HTTP ${res.status}`);
      await logEmail(to, subject, 'sent', data.id || 'resend');
      return { status: 'sent', sent: true, id: data.id || null };
    } catch (err) {
      const msg = err.name === 'TimeoutError' || err.name === 'AbortError' ? 'Email provider timed out.' : (err.message || 'Email provider request failed.');
      await logEmail(to, subject, 'failed', null, msg);
      return { status: 'failed', sent: false, error: msg };
    }
  }

  async function sendBatch({ subject, html, text, recipients }) {
    const cleanRecipients = Array.from(new Set((recipients || []).filter(isEmail).map((e) => e.toLowerCase())));
    if (!cleanRecipients.length) return { ok: true, sent: 0, failed: 0, recipients: 0 };
    if (!resendApiKey) {
      for (const mail of cleanRecipients.slice(0, 500)) {
        await logEmail(mail, subject, 'skipped', null, 'Email sending is not configured on the server (RESEND_API_KEY missing).');
      }
      return { ok: false, sent: 0, failed: 0, skipped: cleanRecipients.length, recipients: cleanRecipients.length, error: 'Email sending is not configured (RESEND_API_KEY missing).' };
    }

    let sent = 0;
    let failed = 0;
    let firstError = '';

    for (let i = 0; i < cleanRecipients.length; i += 100) {
      const chunk = cleanRecipients.slice(i, i + 100);
      try {
        const payload = chunk.map((email) => ({ from: fromAddress, to: [email], subject, html, text }));
        const res = await fetchImpl('https://api.resend.com/emails/batch', {
          method: 'POST',
          headers: { Authorization: `Bearer ${resendApiKey}`, 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(20000),
        });
        if (!res.ok) throw new Error(`Batch HTTP ${res.status}`);
        const data = await res.json().catch(() => ({}));
        const ids = Array.isArray(data.data) ? data.data : [];
        for (let j = 0; j < chunk.length; j++) {
          await logEmail(chunk[j], subject, 'sent', ids[j]?.id || 'resend-batch');
        }
        sent += chunk.length;
      } catch (err) {
        for (const email of chunk) {
          const r = await sendOne({ to: email, subject, html, text });
          if (r.sent) sent += 1;
          else {
            failed += 1;
            if (!firstError && r.error) firstError = r.error;
          }
        }
      }
    }

    return { ok: failed === 0, sent, failed, skipped: 0, recipients: cleanRecipients.length, error: firstError || undefined };
  }

  return {
    get configured() { return Boolean(resendApiKey); },
    get from() { return fromAddress; },
    get provider() { return resendApiKey ? 'Resend' : null; },
    sendOne,
    sendBatch,
  };
}

// ---------------------------------------------------------------------------
// Brand helpers & luxury branded email shell (gold / obsidian / warm cream)
// Works with either getPublicConfig() or getSettingsSections() shape.
// ---------------------------------------------------------------------------

function whatsappDigitsOf(raw) {
  let d = String(raw || '').replace(/[^\d]/g, '');
  if (d.startsWith('00234')) d = d.slice(2);
  if (d.startsWith('0') && d.length === 11) d = '234' + d.slice(1);
  return d.slice(0, 16);
}

function emailBrand(settingsOrBrand, siteUrl) {
  const s = settingsOrBrand || {};
  const brand = s.brand || s;
  const contact = s.contact || {};
  const social = s.social || {};
  const base = String(siteUrl || s.siteUrl || '').replace(/\/+$/, '');
  const wa = contact.whatsappDigits || whatsappDigitsOf(contact.whatsapp || brand.whatsapp || '2349066197997');
  return {
    brandName: String(brand.name || 'Ramat Essence Luxe'),
    tagline: String(brand.tagline || 'Smell Like Luxury. Feel Like Royalty.'),
    slogan: String(brand.slogan || 'Evoke the essence of uniqueness'),
    cacLabel: String(brand.cacLabel || 'CAC Registered Business'),
    siteUrl: base,
    logoUrl: `${base}/assets/brand/medallion.png`,
    shopUrl: base ? `${base}/shop` : '/shop',
    reviewsUrl: base ? `${base}/reviews` : '/reviews',
    email: String(contact.email || 'ramatluxeessence44@gmail.com'),
    whatsappDigits: wa,
    whatsappUrl: wa ? `https://wa.me/${wa}` : '',
    whatsappDisplay: contact.whatsappDisplay || (wa ? `+${wa}` : ''),
    social: {
      instagram: social.instagram !== undefined ? String(social.instagram || '') : 'https://www.instagram.com/ramatessenceluxe',
      tiktok: social.tiktok !== undefined ? String(social.tiktok || '') : 'https://www.tiktok.com/@ramatesseceluxe',
      facebook: social.facebook !== undefined ? String(social.facebook || '') : 'https://www.facebook.com/profile.php?id=61597999071946',
    },
  };
}

function textFooter(b) {
  const lines = [
    '—',
    b.brandName,
    b.tagline,
    b.slogan ? `(${b.slogan})` : '',
    b.cacLabel ? `${b.cacLabel} · Nationwide delivery in Nigeria` : 'Online store · Nationwide delivery in Nigeria',
  ];
  if (b.whatsappDisplay) lines.push(`WhatsApp: ${b.whatsappDisplay}${b.whatsappUrl ? ` (${b.whatsappUrl})` : ''}`);
  if (b.email) lines.push(`Email: ${b.email}`);
  const socials = [b.social.instagram, b.social.tiktok, b.social.facebook].filter(Boolean);
  if (socials.length) lines.push(`Follow us: ${socials.join(' | ')}`);
  if (b.siteUrl) lines.push(b.siteUrl);
  return lines.filter(Boolean).join('\n');
}

function buildText({ b, heading, paragraphs = [], details = '', trackOrCtaUrl = '', footerExtra = '' }) {
  const parts = [heading, ...paragraphs].filter((p) => String(p || '').trim().length > 0);
  let body = parts.join('\n\n').trim();
  if (details) body += `\n\n${details}`;
  if (trackOrCtaUrl) body += `\n\nOpen here: ${trackOrCtaUrl}`;
  if (footerExtra) body += `\n\n${footerExtra}`;
  return `${body}\n\n${textFooter(b)}`;
}

function buttonHtml(href, label, styleType = 'dark') {
  if (!href) return '';
  const primary = styleType === 'dark';
  const bg = primary ? '#f7bf17' : '#fff4d2';
  const color = primary ? '#1c160d' : '#6b4b11';
  return `<a href="${escapeHtml(href)}" target="_blank" style="display:inline-block;background:${bg};color:${color};padding:14px 26px;text-decoration:none;font-size:13px;font-weight:bold;letter-spacing:1px;border:1px solid ${primary ? '#c79824' : '#d9b968'};border-radius:6px;margin:4px 8px 4px 0;">${escapeHtml(label)}</a>`;
}

function emailShell(opts = {}) {
  const {
    settings, brandName: explicitBrand, heading = '', bodyHtml = '', footerNote = '', siteUrl = '',
    tagline, slogan, logoUrl, eyebrow = '', preheader = '', ctaUrl = '', ctaLabel = '', cta2Url = '', cta2Label = '',
    unsubscribeUrl = '',
  } = opts;
  const mergedBrand = settings ? {
    ...(settings.brand || settings || {}),
    name: explicitBrand || (settings.brand && settings.brand.name) || 'Ramat Essence Luxe',
  } : { name: explicitBrand || 'Ramat Essence Luxe', tagline, slogan };
  const b = emailBrand(settings ? { brand: mergedBrand, contact: settings.contact, social: settings.social } : {
    brand: { name: explicitBrand || 'Ramat Essence Luxe', tagline: tagline || 'Smell Like Luxury. Feel Like Royalty.', slogan: slogan || 'Evoke the essence of uniqueness', cacLabel: 'CAC Registered Business' },
    contact: { email: 'ramatluxeessence44@gmail.com', whatsapp: '2349066197997' },
    social: { instagram: 'https://www.instagram.com/ramatessenceluxe', tiktok: 'https://www.tiktok.com/@ramatesseceluxe', facebook: 'https://www.facebook.com/profile.php?id=61597999071946' },
  }, siteUrl);

  if (tagline !== undefined) b.tagline = tagline;
  if (slogan !== undefined) b.slogan = slogan;
  const logo = logoUrl || b.logoUrl;
  const safeBrand = escapeHtml(explicitBrand || b.brandName);

  const socialHtmlLinks = [
    b.social.instagram ? `<a href="${escapeHtml(b.social.instagram)}" target="_blank" style="color:#8a5e13;text-decoration:underline;">Instagram</a>` : '',
    b.social.tiktok ? `<a href="${escapeHtml(b.social.tiktok)}" target="_blank" style="color:#8a5e13;text-decoration:underline;">TikTok</a>` : '',
    b.social.facebook ? `<a href="${escapeHtml(b.social.facebook)}" target="_blank" style="color:#8a5e13;text-decoration:underline;">Facebook</a>` : '',
  ].filter(Boolean).join(' &nbsp;·&nbsp; ');

  const buttonsRow = (ctaUrl || cta2Url)
    ? `<div style="margin:24px 0 8px;">${buttonHtml(ctaUrl, ctaLabel || 'Open Link', 'dark')}${cta2Url ? buttonHtml(cta2Url, cta2Label || 'WhatsApp Us', 'gold') : ''}</div>`
    : '';

  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${safeBrand}</title></head>
<body style="margin:0;padding:0;background-color:#f3eee4;-webkit-text-size-adjust:100%;">
  ${preheader ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${escapeHtml(preheader)}</div>` : ''}
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f3eee4;">
    <tr>
      <td align="center" style="padding:24px 12px;">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background-color:#fffdfa;border:1px solid #e8d7ad;border-radius:12px;overflow:hidden;">
          <tr>
            <td style="background-color:#fff6dc;padding:24px 28px;border-bottom:3px solid #f7bf17;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="width:100%;">
                <tr>
                  ${logo && /^https?:\/\//i.test(logo) ? `<td style="width:64px;vertical-align:middle;padding-right:14px;">
                    <img src="${escapeHtml(logo)}" width="62" height="62" alt="${safeBrand}" style="display:block;width:62px;height:62px;object-fit:contain;border:0;outline:none;text-decoration:none;" />
                  </td>` : ''}
                  <td style="vertical-align:middle;">
                    <div style="font-family:Georgia,'Times New Roman',serif;font-size:25px;line-height:1.15;font-weight:bold;color:#8a5e13;">${safeBrand}</div>
                    <div style="font-family:Georgia,'Times New Roman',serif;font-size:13px;font-style:italic;color:#7a5618;margin-top:5px;">${escapeHtml(b.tagline)}</div>
                    <div style="font-size:10px;color:#6b5335;letter-spacing:2px;text-transform:uppercase;margin-top:5px;">${escapeHtml(b.slogan || '')}</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:30px 28px 24px;font-family:Arial,Helvetica,sans-serif;color:#171411;">
              ${eyebrow ? `<p style="margin:0 0 10px;font-size:11px;font-weight:bold;letter-spacing:2px;text-transform:uppercase;color:#b98a2f;">${escapeHtml(eyebrow)}</p>` : ''}
              <h1 style="font-family:Georgia,'Times New Roman',serif;font-size:26px;line-height:1.25;margin:0 0 18px;color:#171411;font-weight:bold;">${escapeHtml(heading)}</h1>
              <div style="font-size:14px;line-height:1.75;color:#2e2822;">
                ${bodyHtml}
              </div>
              ${buttonsRow}
            </td>
          </tr>
          <tr>
            <td style="background-color:#fff6dc;border-top:2px solid #ecd48c;color:#2e2416;padding:24px 28px;font-family:Arial,Helvetica,sans-serif;">
              <div style="font-family:Georgia,serif;font-size:17px;font-weight:bold;color:#8a5e13;margin-bottom:6px;">${safeBrand}</div>
              <div style="font-family:Georgia,serif;font-style:italic;font-size:13px;color:#7a5618;margin-bottom:12px;">“${escapeHtml(b.tagline)}”</div>
              <div style="font-size:12px;line-height:1.8;color:#4a3c28;">
                ${b.cacLabel ? `<span style="color:#8a5e13;font-weight:bold;">✓ ${escapeHtml(b.cacLabel)}</span> &nbsp;·&nbsp; ` : ''}Online store · Nationwide delivery in Nigeria<br/>
                ${b.whatsappUrl ? `<a href="${escapeHtml(b.whatsappUrl)}" target="_blank" style="color:#7a5618;text-decoration:underline;">WhatsApp: ${escapeHtml(b.whatsappDisplay || b.whatsappUrl)}</a>` : ''}
                ${b.email ? ` &nbsp;·&nbsp; <a href="mailto:${escapeHtml(b.email)}" style="color:#7a5618;text-decoration:underline;">${escapeHtml(b.email)}</a>` : ''}
                ${footerNote ? `<br/>${escapeHtml(footerNote)}` : ''}
              </div>
              ${socialHtmlLinks ? `<div style="margin-top:12px;font-size:12px;color:#6b5844;">Follow us: ${socialHtmlLinks}</div>` : ''}
              ${b.siteUrl ? `<div style="margin-top:8px;font-size:11px;"><a href="${escapeHtml(b.siteUrl)}" target="_blank" style="color:#6b5844;text-decoration:none;">${escapeHtml(b.siteUrl.replace(/^https?:\/\//, ''))}</a></div>` : ''}
              ${unsubscribeUrl ? `<div style="margin-top:10px;font-size:11px;color:#6b5844;"><a href="${escapeHtml(unsubscribeUrl)}" style="color:#6b5844;text-decoration:underline;">Unsubscribe from marketing emails</a></div>` : ''}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body></html>`;
}

function itemsTable(items) {
  const list = Array.isArray(items) ? items : [];
  const rows = list.map((it) => {
    const lineTotal = Number(it.lineTotalNgn ?? (Number(it.unitPriceNgn || 0) * Number(it.quantity || 1)));
    return `<tr>
      <td style="padding:11px 0;border-bottom:1px solid #eee5d8;font-size:13px;color:#171411;">
        <strong>${escapeHtml(it.name)}</strong>${it.size ? `<br/><span style="color:#7a7065;font-size:12px;">Size: ${escapeHtml(it.size)}</span>` : ''}
      </td>
      <td style="padding:11px 6px;border-bottom:1px solid #eee5d8;font-size:13px;text-align:center;color:#4a433d;white-space:nowrap;">×${Number(it.quantity || 1)}</td>
      <td style="padding:11px 0;border-bottom:1px solid #eee5d8;font-size:13px;text-align:right;font-weight:bold;color:#171411;white-space:nowrap;">${moneyNgn(lineTotal)}</td>
    </tr>`;
  }).join('');
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:16px 0;border-collapse:collapse;">${rows}</table>`;
}

function orderSummaryHtml(order, siteUrl, checkoutToken, opts = {}) {
  const trackUrl = orderTrackUrl(order, siteUrl, checkoutToken);
  const showTrack = opts.showTrack !== false;
  return `
    <div style="background:#fbf7ef;border:1px solid #e8dcc5;border-left:4px solid #c79a38;padding:12px 16px;margin:14px 0;font-size:13px;">
      Order Number: <strong style="color:#14100d;">${escapeHtml(order.orderNumber)}</strong>
    </div>
    ${itemsTable(order.items)}
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:13px;margin-bottom:12px;">
      <tr><td style="padding:4px 0;color:#4a433d;">Subtotal</td><td align="right">${moneyNgn(order.subtotalNgn)}</td></tr>
      <tr><td style="padding:4px 0;color:#4a433d;">Delivery (${escapeHtml(order.deliveryZone || 'Nationwide')})</td><td align="right">${moneyNgn(order.deliveryFeeNgn ?? 0)}</td></tr>
      <tr><td style="padding:10px 0;font-size:16px;font-weight:bold;border-top:2px solid #171411;color:#14100d;">Total</td><td align="right" style="font-size:16px;font-weight:bold;border-top:2px solid #171411;color:#14100d;">${moneyNgn(order.totalNgn)}</td></tr>
    </table>
    <p style="font-size:13px;color:#4a433d;line-height:1.7;margin-top:12px;">Deliver to: <strong>${escapeHtml(order.customerName || '')}</strong><br/>
      ${escapeHtml(order.deliveryAddress || '')}${order.city ? `, ${escapeHtml(order.city)}` : ''}<br/>
      ${order.customerPhone ? `Phone: ${escapeHtml(order.customerPhone)}` : ''}
    </p>
    ${showTrack && trackUrl ? `<p style="margin:16px 0 4px;font-size:12px;color:#6d655d;">Track your order status anytime at your personal tracking link below.</p>` : ''}
  `;
}

function orderTrackUrl(order, siteUrl, checkoutToken) {
  const base = String(siteUrl || '').replace(/\/+$/, '');
  if (!base) return '';
  return `${base}/order-success?order=${encodeURIComponent(order.orderNumber || '')}${checkoutToken ? `&token=${encodeURIComponent(checkoutToken)}` : ''}`;
}

function methodText(m) {
  const map = { bank_transfer: 'Bank Transfer', whatsapp: 'WhatsApp', paystack: 'Paystack Online Payment' };
  return map[m] || String(m || 'Online').replace(/_/g, ' ');
}

function orderPlacedEmail(order, settings, checkoutToken, siteUrl) {
  const b = emailBrand(settings, siteUrl);
  const trackUrl = orderTrackUrl(order, b.siteUrl, checkoutToken);
  const payments = (settings && settings.payments) || {};
  const lines = [];
  const textParts = [];
  let ctaLabel = '';
  let ctaUrl = trackUrl;
  let cta2Url = '';
  let cta2Label = '';

  if (order.paymentMethod === 'paystack') {
    lines.push('<p style="margin:0 0 14px;">Your order has been reserved and stock is held for you. Please complete your secure payment online via Paystack to confirm your order immediately.</p>');
    textParts.push('Your order is reserved. Complete payment securely via Paystack.');
  } else if (order.paymentMethod === 'bank_transfer') {
    if (payments.bankName && payments.accountName && payments.accountNumber) {
      lines.push(`<div style="background:#fbf7ef;border:1px solid #ddbd76;padding:16px;font-size:13px;line-height:1.85;margin:16px 0;">
        <div style="font-size:12px;font-weight:bold;letter-spacing:1px;color:#b98a2f;text-transform:uppercase;margin-bottom:6px;">Bank Transfer Details</div>
        <strong>Bank:</strong> ${escapeHtml(payments.bankName)}<br/>
        <strong>Account Name:</strong> ${escapeHtml(payments.accountName)}<br/>
        <strong>Account Number:</strong> <span style="font-size:17px;color:#14100d;">${escapeHtml(payments.accountNumber)}</span><br/>
        <strong>Narration / Reference:</strong> ${escapeHtml(order.orderNumber)}
      </div>`);
      textParts.push(`Bank: ${payments.bankName}\nAccount Name: ${payments.accountName}\nAccount Number: ${payments.accountNumber}\nReference: ${order.orderNumber}`);
      lines.push('<p style="margin:0 0 14px;">After making your transfer, tap <strong>Track Order</strong> below to upload a clear photo of your transfer receipt. Once our team confirms your payment on our bank account, your order moves straight into packing!</p>');
      textParts.push('After transferring, upload your receipt photo from your order tracking page. Stock is held while payment is verified.');
    } else {
      lines.push('<p style="margin:0 0 14px;">Your order is received and your items are reserved. Message us on WhatsApp or reply to this email and our team will share payment instructions right away.</p>');
      textParts.push('Our team will share payment details via WhatsApp.');
    }
    if (b.whatsappUrl) {
      cta2Url = `${b.whatsappUrl}?text=${encodeURIComponent(`Hello ${b.brandName}, I placed order ${order.orderNumber} and need assistance with payment.`)}`;
      cta2Label = 'Chat on WhatsApp';
    }
  } else {
    lines.push('<p style="margin:0 0 14px;">Your order has been received and your fragrances are reserved! You chose to complete your order on <strong>WhatsApp</strong> — tap the WhatsApp button below (or visit your tracking page) to chat with our team, confirm your items and arrange payment/delivery.</p>');
    textParts.push('Your order is reserved. Our team will assist you on WhatsApp to complete payment and delivery.');
    if (order.whatsappUrl) {
      ctaUrl = order.whatsappUrl;
      ctaLabel = 'Complete on WhatsApp';
      cta2Url = trackUrl;
      cta2Label = 'Track Order';
    } else {
      ctaLabel = 'Track My Order';
      if (b.whatsappUrl) {
        cta2Url = `${b.whatsappUrl}?text=${encodeURIComponent(`Hello ${b.brandName}, my order number is ${order.orderNumber}.`)}`;
        cta2Label = 'Chat on WhatsApp';
      }
    }
  }
  if (order.paymentMethod === 'paystack' || (order.paymentMethod === 'bank_transfer' && !order.whatsappUrl)) {
    if (trackUrl) ctaLabel = ctaLabel || 'Track Order & Upload Receipt';
  }

  const bodyHtml = `<p style="margin:0 0 12px;font-size:15px;">Hello <strong>${escapeHtml(order.customerName)}</strong>,</p>
    <p style="margin:0 0 14px;">Thank you for choosing <strong>${escapeHtml(b.brandName)}</strong> — ${escapeHtml(b.tagline)}!</p>
    ${lines.join('')}${orderSummaryHtml(order, b.siteUrl, checkoutToken, { showTrack: false })}`;

  const html = emailShell({
    settings, brandName: b.brandName, siteUrl: b.siteUrl, heading: `Order Received — ${order.orderNumber}`,
    preheader: `Order ${order.orderNumber} received. Total ${moneyNgn(order.totalNgn)}.`,
    eyebrow: `New Order · ${methodText(order.paymentMethod)}`,
    bodyHtml, ctaUrl, ctaLabel: ctaLabel || (trackUrl ? 'Track My Order' : ''),
    cta2Url: ctaUrl === trackUrl ? cta2Url : cta2Url, cta2Label,
  });

  const text = `Hello ${order.customerName},\n\nThank you for choosing ${b.brandName}. Order ${order.orderNumber} has been received.\n\n${textParts.join('\n\n')}\n\nItems:\n` +
    (order.items || []).map((i) => `- ${i.name} (${i.size || ''}) x${i.quantity} — ${moneyNgn(i.lineTotalNgn ?? Number(i.unitPriceNgn || 0) * Number(i.quantity || 1))}`).join('\n') +
    `\n\nTotal: ${moneyNgn(order.totalNgn)}\nDeliver to: ${order.deliveryAddress || ''}${order.city ? `, ${order.city}` : ''}\n\n` +
    (trackUrl ? `Track order: ${trackUrl}\n` : '') + textFooter(b);

  return { subject: `Order Received — ${order.orderNumber} | ${b.brandName}`, html, text };
}

function receiptReceivedEmail(order, settings, siteUrl, checkoutToken) {
  const b = emailBrand(settings, siteUrl);
  const trackUrl = orderTrackUrl(order, b.siteUrl, checkoutToken);
  const bodyHtml = `<p style="margin:0 0 12px;">Hello <strong>${escapeHtml(order.customerName)}</strong>,</p>
    <p>We have received your bank transfer receipt for order <strong>${escapeHtml(order.orderNumber)}</strong>.</p>
    <p>Our finance team is now verifying the payment on our bank account. Once confirmed, your payment status will update to <strong>Paid</strong> and we will send you a confirmation email with your receipt — usually the same business day.</p>
    ${orderSummaryHtml(order, b.siteUrl, checkoutToken, { showTrack: false })}`;
  return {
    subject: `Transfer Receipt Received — Order ${order.orderNumber}`,
    html: emailShell({ settings, siteUrl: b.siteUrl, eyebrow: 'Payment Verification', heading: 'We Received Your Receipt!', preheader: `Your transfer receipt for order ${order.orderNumber} is under review.`, bodyHtml, ctaUrl: trackUrl, ctaLabel: 'Track Order Status', cta2Url: b.whatsappUrl, cta2Label: 'Chat on WhatsApp' }),
    text: buildText({ b, heading: `We Received Your Receipt — ${order.orderNumber}`, paragraphs: [`Hello ${order.customerName},`, `We have received your bank transfer receipt for order ${order.orderNumber} and our team is verifying it on our bank account. You will receive another email as soon as payment is confirmed.`], details: `Order Total: ${moneyNgn(order.totalNgn)}`, trackOrCtaUrl: trackUrl }),
  };
}

function paymentConfirmedEmail(order, settings, siteUrl) {
  const b = emailBrand(settings, siteUrl);
  const trackUrl = orderTrackUrl(order, b.siteUrl);
  const receiptNo = order.receiptNumber || `RCT-${String(order.orderNumber || '').replace(/^REL-/, '')}`;
  const invoiceNo = order.invoiceNumber || `INV-${String(order.orderNumber || '').replace(/^REL-/, '')}`;
  const bodyHtml = `<p style="margin:0 0 12px;">Dear <strong>${escapeHtml(order.customerName)}</strong>,</p>
    <p style="margin:0 0 14px;">Great news! We have confirmed your payment of <strong>${moneyNgn(order.totalNgn)}</strong>. Your order is now confirmed and our team is preparing your fragrance with care.</p>
    <div style="border:2px solid #d8a934;background:#fbf7ef;padding:18px;margin:18px 0;">
      <div style="font-size:11px;letter-spacing:2px;color:#b98a2f;font-weight:bold;text-transform:uppercase;margin-bottom:10px;">Official Payment Receipt</div>
      <table role="presentation" width="100%" style="font-size:13px;color:#2e2822;">
        <tr><td style="padding:3px 0;">Receipt No.</td><td align="right"><strong>${escapeHtml(receiptNo)}</strong></td></tr>
        <tr><td style="padding:3px 0;">Order No.</td><td align="right">${escapeHtml(order.orderNumber)}</td></tr>
        <tr><td style="padding:3px 0;">Payment Method</td><td align="right">${escapeHtml(methodText(order.paymentMethod))}</td></tr>
        <tr><td style="padding:8px 0 0;border-top:1px solid #e5dccb;font-size:15px;font-weight:bold;color:#1b7a3e;">Amount Paid</td><td align="right" style="padding:8px 0 0;border-top:1px solid #e5dccb;font-size:15px;font-weight:bold;color:#1b7a3e;">${moneyNgn(order.totalNgn)}</td></tr>
      </table>
    </div>
    ${orderSummaryHtml(order, b.siteUrl, null, { showTrack: false })}
    <p style="font-size:12px;color:#6d655d;">Your order invoice reference is <strong>${escapeHtml(invoiceNo)}</strong>. You can view or print your branded receipt and invoice from your tracking page once verified.</p>`;
  return {
    subject: `Payment Confirmed — ${order.orderNumber} | ${b.brandName}`,
    html: emailShell({ settings, siteUrl: b.siteUrl, eyebrow: 'Payment Verified · Thank You', heading: 'Payment Confirmed!', preheader: `Your payment of ${moneyNgn(order.totalNgn)} for order ${order.orderNumber} is confirmed.`, bodyHtml, ctaUrl: trackUrl, ctaLabel: 'View Receipt & Track Order', cta2Url: b.whatsappUrl, cta2Label: 'WhatsApp Concierge' }),
    text: buildText({ b, heading: `Payment Confirmed — ${order.orderNumber}`, paragraphs: [`Dear ${order.customerName},`, `We have confirmed your payment of ${moneyNgn(order.totalNgn)}. Your order is confirmed and our team is preparing your fragrance.`], details: `Receipt No: ${receiptNo}\nInvoice Ref: ${invoiceNo}\nMethod: ${methodText(order.paymentMethod)}\nAmount Paid: ${moneyNgn(order.totalNgn)}\nItems:\n` + (order.items || []).map((i) => `- ${i.name} (${i.size || ''}) x${i.quantity}`).join('\n'), trackOrCtaUrl: trackUrl }),
  };
}

function orderStatusEmail(order, settings, siteUrl) {
  const b = emailBrand(settings, siteUrl);
  const st = String(order.orderStatus || 'pending');
  const trackUrl = orderTrackUrl(order, b.siteUrl);

  if (st === 'processing') {
    const bodyHtml = `<p>Hello <strong>${escapeHtml(order.customerName)}</strong>,</p><p>Beautiful choice! Our team is now carefully packing your order <strong>${escapeHtml(order.orderNumber)}</strong> (${moneyNgn(order.totalNgn)}) for dispatch.</p>${orderSummaryHtml(order, b.siteUrl, null, { showTrack: false })}`;
    return {
      subject: `Being Prepared — Order ${order.orderNumber}`,
      html: emailShell({ settings, siteUrl: b.siteUrl, eyebrow: 'Preparing Your Fragrance', heading: 'Your Order Is Being Packed With Care', preheader: `Order ${order.orderNumber} is being prepared for dispatch.`, bodyHtml, ctaUrl: trackUrl, ctaLabel: 'Track Order', cta2Url: b.whatsappUrl, cta2Label: 'Ask on WhatsApp' }),
      text: buildText({ b, heading: `Order ${order.orderNumber} — Being Prepared`, paragraphs: [`Hello ${order.customerName}, our team is now carefully packing your order (${moneyNgn(order.totalNgn)}) for dispatch.`], trackOrCtaUrl: trackUrl }),
    };
  }
  if (st === 'shipped') {
    const bodyHtml = `<p>Hello <strong>${escapeHtml(order.customerName)}</strong>,</p><p style="font-size:15px;color:#1b7a3e;font-weight:bold;">Exciting news — your fragrance is on its way to you!</p><p>Your order <strong>${escapeHtml(order.orderNumber)}</strong> has been dispatched to our delivery partner and is heading to:</p>
      <div style="background:#fbf7ef;border:1px solid #e8dcc5;padding:12px 16px;margin:14px 0;font-size:13px;"><strong>${escapeHtml(order.customerName)}</strong><br/>${escapeHtml(order.deliveryAddress || '')}${order.city ? `, ${escapeHtml(order.city)}` : ''}<br/>Phone: ${escapeHtml(order.customerPhone || '')}</div>
      ${orderSummaryHtml(order, b.siteUrl, null, { showTrack: false })}`;
    return {
      subject: `On Its Way! Order ${order.orderNumber} Has Shipped`,
      html: emailShell({ settings, siteUrl: b.siteUrl, eyebrow: 'Out for Delivery', heading: 'Your Order Is On Its Way', preheader: `Order ${order.orderNumber} has been dispatched.`, bodyHtml, ctaUrl: trackUrl, ctaLabel: 'Track Order', cta2Url: b.whatsappUrl, cta2Label: 'WhatsApp Concierge' }),
      text: buildText({ b, heading: `Order ${order.orderNumber} Is On Its Way`, paragraphs: [`Hello ${order.customerName}, great news — your order has been dispatched and is heading to ${order.deliveryAddress || ''}${order.city ? `, ${order.city}` : ''}.`], trackOrCtaUrl: trackUrl }),
    };
  }
  if (st === 'delivered' || st === 'fulfilled') {
    const waText = encodeURIComponent(`Hello ${b.brandName}! My order ${order.orderNumber} arrived — I love it!`);
    const waShare = b.whatsappUrl ? `${b.whatsappUrl}?text=${waText}` : '';
    const bodyHtml = `<p>Hello <strong>${escapeHtml(order.customerName)}</strong>,</p><p>Your Ramat Essence Luxe order <strong>${escapeHtml(order.orderNumber)}</strong> has been delivered. We hope you love how it makes you feel!</p>
      <div style="background:#fbf7ef;border:1px solid #ddbd76;padding:16px;margin:18px 0;text-align:center;">
        <div style="font-family:Georgia,serif;font-size:19px;color:#14100d;font-weight:bold;margin-bottom:6px;">Smell Like Luxury. Feel Like Royalty.</div>
        <p style="margin:0;font-size:13px;color:#4a433d;">Enjoying your scent? A quick review helps other fragrance lovers discover Ramat Essence Luxe — or tell us directly on WhatsApp!</p>
      </div>
      ${orderSummaryHtml(order, b.siteUrl, null, { showTrack: false })}`;
    return {
      subject: `Delivered! How Are You Loving Your Scent, ${String(order.customerName || '').split(' ')[0] || 'Royalty'}?`,
      html: emailShell({ settings, siteUrl: b.siteUrl, eyebrow: 'Delivered With Love', heading: 'Your Royalty Awaits — Order Delivered', preheader: `Order ${order.orderNumber} was delivered. Share your review!`, bodyHtml, ctaUrl: b.reviewsUrl, ctaLabel: 'Leave a Review', cta2Url: waShare || trackUrl, cta2Label: waShare ? 'Tell Us on WhatsApp' : 'Track Order' }),
      text: buildText({ b, heading: `Order ${order.orderNumber} Delivered!`, paragraphs: [`Hello ${order.customerName}, we hope you are loving your new fragrance! Leave a review here: ${b.reviewsUrl}`], details: `Items: ${(order.items || []).map((i) => `${i.name} (${i.size || ''})`).join(', ')}`, trackOrCtaUrl: trackUrl }),
    };
  }
  if (st === 'cancelled' || st === 'refunded' || order.paymentStatus === 'refunded') {
    const refunded = st === 'refunded' || order.paymentStatus === 'refunded';
    return refunded ? refundEmail(order, settings, siteUrl) : orderCancelledEmail(order, settings, siteUrl);
  }

  const labels = { pending: 'Order Received', awaiting_payment: 'Awaiting Payment' };
  const label = labels[st] || st.replace(/_/g, ' ');
  const bodyHtml = `<p>Hello <strong>${escapeHtml(order.customerName)}</strong>,</p><p>Here is an update on your order <strong>${escapeHtml(order.orderNumber)}</strong>: status is now <strong>${escapeHtml(label)}</strong>.</p>${orderSummaryHtml(order, b.siteUrl, null, { showTrack: false })}`;
  return {
    subject: `Order Update (${order.orderNumber}): ${label}`,
    html: emailShell({ settings, siteUrl: b.siteUrl, eyebrow: 'Order Update', heading: `Order Update — ${label}`, bodyHtml, ctaUrl: trackUrl, ctaLabel: 'Track Order' }),
    text: buildText({ b, heading: `Order Update — ${label}`, paragraphs: [`Order ${order.orderNumber} status: ${label}.`], trackOrCtaUrl: trackUrl }),
  };
}

function orderCancelledEmail(order, settings, siteUrl) {
  const b = emailBrand(settings, siteUrl);
  const trackUrl = orderTrackUrl(order, b.siteUrl);
  const bodyHtml = `<p>Hello <strong>${escapeHtml(order.customerName)}</strong>,</p>
    <p>We are writing to let you know that order <strong>${escapeHtml(order.orderNumber)}</strong> (${moneyNgn(order.totalNgn)}) has been <strong>cancelled</strong>.</p>
    ${order.paymentStatus === 'paid' ? '<p>If you have already paid for this order, please message us immediately on WhatsApp with your receipt so we can process your refund without delay.</p>' : '<p>No payment has been deducted for this cancelled order. Reserved items have been returned to available stock.</p>'}
    <p>If you would like to place a fresh order or have any questions, our concierge team is right here for you.</p>${orderSummaryHtml(order, b.siteUrl, null, { showTrack: false })}`;
  return {
    subject: `Order ${order.orderNumber} Cancelled — ${b.brandName}`,
    html: emailShell({ settings, siteUrl: b.siteUrl, eyebrow: 'Order Status Update', heading: 'Order Cancelled', preheader: `Order ${order.orderNumber} has been cancelled.`, bodyHtml, ctaUrl: b.shopUrl, ctaLabel: 'Shop Collection', cta2Url: b.whatsappUrl, cta2Label: 'Talk to Us on WhatsApp' }),
    text: buildText({ b, heading: `Order ${order.orderNumber} Cancelled`, paragraphs: [`Hello ${order.customerName}, order ${order.orderNumber} (${moneyNgn(order.totalNgn)}) has been cancelled.`], trackOrCtaUrl: trackUrl }),
  };
}

function refundEmail(order, settings, siteUrl) {
  const b = emailBrand(settings, siteUrl);
  const bodyHtml = `<p>Dear <strong>${escapeHtml(order.customerName)}</strong>,</p>
    <p>We confirm that a refund has been processed for your order <strong>${escapeHtml(order.orderNumber)}</strong>.</p>
    <div style="background:#fbf7ef;border:1px solid #ddbd76;padding:14px 18px;margin:14px 0;font-size:14px;">Amount: <strong>${moneyNgn(order.totalNgn)}</strong><br/>Status: <strong>Refunded</strong></div>
    <p>Depending on your bank, funds typically reflect in your account within a few business days. If you need further assistance, reach us on WhatsApp anytime.</p>`;
  return {
    subject: `Refund Confirmation — Order ${order.orderNumber}`,
    html: emailShell({ settings, siteUrl: b.siteUrl, eyebrow: 'Refund Processed', heading: 'Your Refund Is Confirmed', bodyHtml, ctaUrl: b.whatsappUrl, ctaLabel: 'Contact Support on WhatsApp', cta2Url: b.shopUrl, cta2Label: 'Visit Our Store' }),
    text: buildText({ b, heading: `Refund Confirmed — ${order.orderNumber}`, paragraphs: [`Hello ${order.customerName}, a refund of ${moneyNgn(order.totalNgn)} for order ${order.orderNumber} has been processed.`] }),
  };
}

function paymentFailedEmail(order, settings, siteUrl, checkoutToken) {
  const b = emailBrand(settings, siteUrl);
  const trackUrl = orderTrackUrl(order, b.siteUrl, checkoutToken);
  const bodyHtml = `<p>Hello <strong>${escapeHtml(order.customerName)}</strong>,</p>
    <p style="line-height:1.75;">We reviewed the transfer receipt submitted for order <strong>${escapeHtml(order.orderNumber)}</strong> (<strong>${moneyNgn(order.totalNgn)}</strong>), but we could not match it to a confirmed credit on our bank account just yet.</p>
    <p style="line-height:1.75;">This can happen when a transfer is still pending or an image is blurry. Please check your bank app to confirm the transfer went through, then upload a clearer receipt photo (or send your transaction reference) on your order page or WhatsApp.</p>
    ${orderSummaryHtml(order, b.siteUrl, checkoutToken, { showTrack: false })}`;
  return {
    subject: `Action Needed: Payment Check for Order ${order.orderNumber}`,
    html: emailShell({ settings, siteUrl: b.siteUrl, eyebrow: 'Payment Update', heading: 'We Could Not Confirm That Payment Yet', preheader: `Please check your transfer for order ${order.orderNumber}.`, bodyHtml, ctaUrl: trackUrl, ctaLabel: 'Upload Clearer Receipt', cta2Url: b.whatsappUrl, cta2Label: 'Message Us on WhatsApp' }),
    text: buildText({ b, heading: `Payment Check Needed — Order ${order.orderNumber}`, paragraphs: [`Hello ${order.customerName}, we reviewed the receipt submitted for order ${order.orderNumber} (${moneyNgn(order.totalNgn)}) and could not confirm it on our bank account yet.`, `Please double-check your bank app and upload a clearer receipt photo or chat with us on WhatsApp (${b.whatsappDisplay || ''}).`], trackOrCtaUrl: trackUrl }),
  };
}

function invoiceEmailHtml(inv, settings, siteUrl) {
  const b = emailBrand(settings, siteUrl);
  const sections = settings || {};
  const payments = sections.payments || {};
  const s = inv.snapshot || inv;
  const items = (s.items || []).map((it) => ({
    name: it.name || it.description || 'Item',
    size: it.size || '',
    quantity: it.quantity || 1,
    lineTotalNgn: it.lineTotalNgn ?? Math.round(Number(it.unitPriceNgn || 0) * Number(it.quantity || 1)),
  }));
  const total = Number(s.totalNgn ?? s.total ?? 0);
  const isPaid = String(s.paymentStatus || '').toLowerCase() === 'paid';
  const bodyHtml = `<p style="margin:0 0 12px;">Dear <strong>${escapeHtml(s.customerName || 'Valued Customer')}</strong>,</p>
    <p style="margin:0 0 14px;">Here is your invoice from <strong>${escapeHtml(b.brandName)}</strong>.</p>
    <div style="background:#fbf7ef;border:1px solid #ddbd76;padding:14px 18px;margin:14px 0;font-size:13px;">
      <strong>Invoice No:</strong> ${escapeHtml(inv.invoiceNumber || inv.invoice_number || '')}<br/>
      ${s.orderNumber ? `<strong>Order No:</strong> ${escapeHtml(s.orderNumber)}<br/>` : ''}
      <strong>Status:</strong> ${isPaid ? '<span style="color:#1b7a3e;">Paid in Full</span>' : 'Awaiting Payment'}
    </div>
    ${itemsTable(items)}
    <table role="presentation" width="100%" style="font-size:13px;">
      <tr><td style="padding:3px 0;">Subtotal</td><td align="right">${moneyNgn(s.subtotalNgn || items.reduce((sum, x) => sum + x.lineTotalNgn, 0))}</td></tr>
      <tr><td style="padding:3px 0;">Delivery / Shipping</td><td align="right">${moneyNgn(s.shippingNgn ?? s.deliveryFeeNgn ?? 0)}</td></tr>
      <tr><td style="padding:8px 0;font-size:17px;font-weight:bold;border-top:2px solid #14100d;">Total</td><td align="right" style="padding:8px 0;font-size:17px;font-weight:bold;border-top:2px solid #14100d;">${moneyNgn(total)}</td></tr>
    </table>
    ${!isPaid && payments.bankName && payments.accountName && payments.accountNumber ? `<div style="background:#fff;border:1px solid #e5dccb;padding:12px 16px;margin-top:16px;font-size:13px;line-height:1.8;"><strong style="color:#b98a2f;">Bank Transfer Details</strong><br/>Bank: ${escapeHtml(payments.bankName)}<br/>Account Name: ${escapeHtml(payments.accountName)}<br/>Account No: ${escapeHtml(payments.accountNumber)}</div>` : ''}
    ${s.note || s.notes ? `<p style="font-size:12px;color:#6d655d;margin-top:14px;"><strong>Note:</strong> ${escapeHtml(s.note || s.notes)}</p>` : ''}`;
  const invNo = inv.invoiceNumber || inv.invoice_number;
  return {
    subject: `Invoice ${invNo} — ${b.brandName}`,
    html: emailShell({ settings, siteUrl: b.siteUrl, eyebrow: isPaid ? 'Paid Invoice' : 'Official Invoice', heading: `Invoice ${invNo}`, preheader: `Invoice ${invNo} — Total ${moneyNgn(total)}.`, bodyHtml, ctaUrl: isPaid ? b.siteUrl : b.whatsappUrl, ctaLabel: isPaid ? 'Visit Store' : 'Arrange Payment on WhatsApp' }),
    text: buildText({ b, heading: `Invoice ${invNo}`, paragraphs: [`Dear ${s.customerName || 'Customer'}, here is your invoice from ${b.brandName}.`], details: `${items.map((i) => `- ${i.name}${i.size ? ` (${i.size})` : ''} x${i.quantity} — ${moneyNgn(i.lineTotalNgn)}`).join('\n')}\n\nTotal: ${moneyNgn(total)} (${isPaid ? 'Paid' : 'Pending'})` }),
  };
}

function adminOrderAlertEmail(order, settings, siteUrl) {
  const b = emailBrand(settings, siteUrl);
  const adminUrl = b.siteUrl ? `${b.siteUrl}/admin?tab=orders` : '';
  const bodyHtml = `<p>A new order was just placed on your store.</p>
    <div style="background:#fbf7ef;border:1px solid #ddbd76;padding:12px 16px;font-size:13px;line-height:1.8;">
      <strong>Order:</strong> ${escapeHtml(order.orderNumber)}<br/>
      <strong>Customer:</strong> ${escapeHtml(order.customerName)} (${escapeHtml(order.customerPhone || '')})<br/>
      <strong>Email:</strong> ${escapeHtml(order.customerEmail || '')}<br/>
      <strong>Payment Method:</strong> ${escapeHtml(methodText(order.paymentMethod))}<br/>
      <strong>Deliver To:</strong> ${escapeHtml(order.deliveryAddress || '')}${order.city ? `, ${escapeHtml(order.city)}` : ''}
    </div>
    ${orderSummaryHtml(order, b.siteUrl, null, { showTrack: false })}`;
  return {
    subject: `[Admin Alert] New Order ${order.orderNumber} — ${moneyNgn(order.totalNgn)}`,
    html: emailShell({ settings, siteUrl: b.siteUrl, eyebrow: 'Store Admin Notification', heading: `New Order — ${order.orderNumber}`, bodyHtml, ctaUrl: adminUrl, ctaLabel: 'Open Admin Orders' }),
    text: `New Order ${order.orderNumber}\nCustomer: ${order.customerName} (${order.customerPhone})\nEmail: ${order.customerEmail}\nTotal: ${moneyNgn(order.totalNgn)}\nMethod: ${order.paymentMethod}\nAddress: ${order.deliveryAddress}, ${order.city || ''}\n${adminUrl}`,
  };
}

function adminReceiptAlertEmail(order, settings, siteUrl) {
  const b = emailBrand(settings, siteUrl);
  const adminUrl = b.siteUrl ? `${b.siteUrl}/admin?tab=orders` : '';
  const bodyHtml = `<p>Order <strong>${escapeHtml(order.orderNumber)}</strong> (<strong>${escapeHtml(order.customerName)}</strong>, ${escapeHtml(order.customerPhone || '')}) has a new bank transfer receipt uploaded.</p>
    <p>Order total: <strong>${moneyNgn(order.totalNgn)}</strong>. Please review the uploaded slip in Admin → Orders &amp; Receipts and verify or reject payment.</p>`;
  return {
    subject: `[Admin Alert] Receipt Uploaded — Order ${order.orderNumber}`,
    html: emailShell({ settings, siteUrl: b.siteUrl, eyebrow: 'Verification Needed', heading: 'Bank Transfer Receipt Uploaded', bodyHtml, ctaUrl: adminUrl, ctaLabel: 'Review in Admin' }),
    text: `Bank Transfer Receipt Uploaded for ${order.orderNumber} (${order.customerName}, ${order.customerPhone}). Total: ${moneyNgn(order.totalNgn)}.\n${adminUrl}`,
  };
}

function reviewApprovedEmail(review, settings, siteUrl) {
  const b = emailBrand(settings, siteUrl);
  const name = review.customerName || review.customer_name || 'Valued Customer';
  const body = review.body || review.comment || '';
  const stars = Number(review.rating || 5);
  const bodyHtml = `<p>Dear <strong>${escapeHtml(name)}</strong>,</p>
    <p>Thank you for sharing your experience with <strong>${escapeHtml(b.brandName)}</strong>! Your ${stars}-star review${review.productName ? ` for <strong>${escapeHtml(review.productName)}</strong>` : ''} is now live on our website.</p>
    ${body ? `<div style="background:#fbf7ef;border-left:4px solid #c79a38;padding:12px 16px;font-family:Georgia,serif;font-style:italic;font-size:14px;color:#2e2822;margin:16px 0;">“${escapeHtml(body)}”</div>` : ''}
    <p>Every kind word helps us grow and helps fellow fragrance lovers shop with confidence.</p>`;
  return {
    subject: `Your Review Is Live — Thank You! | ${b.brandName}`,
    html: emailShell({ settings, siteUrl: b.siteUrl, eyebrow: 'Community Love', heading: 'Thank You for Sharing Your Story', bodyHtml, ctaUrl: b.reviewsUrl, ctaLabel: 'See Your Review Live' }),
    text: buildText({ b, heading: 'Your Review Is Live — Thank You!', paragraphs: [`Dear ${name}, thank you for your ${stars}-star review! It is now published on ${b.reviewsUrl}`] }),
  };
}

function newsletterWelcomeEmail(emailAddr, settings, siteUrl, unsubUrl = '') {
  const b = emailBrand(settings, siteUrl);
  const bodyHtml = `<p>Welcome to the <strong>${escapeHtml(b.brandName)}</strong> inner circle!</p>
    <p>Thank you for joining our community of fragrance lovers. You will be the first to hear about private releases, restocks of customer favourites, exclusive offers and scent styling tips.</p>
    <p>Ready to discover your next signature scent? Explore our curated collection below — priced transparently in Naira with nationwide delivery across Nigeria.</p>`;
  return {
    subject: `Welcome to the Inner Circle — ${b.brandName}`,
    html: emailShell({ settings, siteUrl: b.siteUrl, eyebrow: 'Welcome To The House', heading: 'Welcome to the Ramat Inner Circle', preheader: 'Thank you for subscribing — welcome to luxury.', bodyHtml, ctaUrl: b.shopUrl, ctaLabel: 'Explore the Collection', unsubscribeUrl: unsubUrl }),
    text: buildText({ b, heading: 'Welcome to the Ramat Inner Circle!', paragraphs: [`Thank you for subscribing with ${emailAddr}. You will be first to hear about private releases, restocks and exclusive offers.`], trackOrCtaUrl: b.shopUrl }),
  };
}

function accountWelcomeEmail(user, settings, siteUrl) {
  const b = emailBrand(settings, siteUrl);
  const name = user.full_name || user.fullName || '';
  const bodyHtml = `<p>Hello <strong>${escapeHtml(name || 'Royalty')}</strong>,</p>
    <p>Welcome to <strong>${escapeHtml(b.brandName)}</strong> — ${escapeHtml(b.tagline)}.</p>
    <p>Your customer account is ready. You can now track orders, shop faster and browse your fragrance favourites with ease.</p>`;
  return {
    subject: `Welcome to ${b.brandName}`,
    html: emailShell({ settings, siteUrl: b.siteUrl, eyebrow: 'Account Created', heading: 'Welcome To The House Of Luxury', bodyHtml, ctaUrl: b.shopUrl, ctaLabel: 'Start Shopping' }),
    text: buildText({ b, heading: `Welcome to ${b.brandName}`, paragraphs: [`Hello ${name}, welcome to Ramat Essence Luxe! Your account is ready.`], trackOrCtaUrl: b.shopUrl }),
  };
}

function passwordResetEmail(info, settings, siteUrl) {
  const b = emailBrand(settings, siteUrl);
  const link = info.link || '';
  const name = info.name || '';
  const bodyHtml = `<p style="margin:0 0 12px;">Hello ${name ? `<strong>${escapeHtml(name)}</strong>` : 'there'},</p>
    <p style="margin:0 0 12px;">We received a request to reset the password for your ${escapeHtml(b.brandName)} account. This link expires in <strong>30 minutes</strong>.</p>
    ${link ? `<p style="font-size:12px;color:#6d655d;word-break:break-all;margin-top:16px;">Or copy this link into your browser:<br/><span style="color:#b98a2f;">${escapeHtml(link)}</span></p>` : ''}
    <p style="font-size:12px;color:#6d655d;">If you did not request this, you can safely ignore this email — your password stays unchanged.</p>`;
  return {
    subject: `Reset Your Password — ${b.brandName}`,
    html: emailShell({ settings, siteUrl: b.siteUrl, eyebrow: 'Account Security', heading: 'Reset Your Password', bodyHtml, ctaUrl: link, ctaLabel: 'Choose a New Password' }),
    text: buildText({ b, heading: 'Reset Your Password', paragraphs: [`Hello ${name || ''}, we received a request to reset your password. This link expires in 30 minutes.`], trackOrCtaUrl: link }),
  };
}

function marketingEmail({ subject, heading, message, settings, siteUrl, templateKey }) {
  const b = emailBrand(settings, siteUrl);
  const clean = String(message || '').replace(/\r\n/g, '\n').trim();
  const paragraphs = clean.split(/\n\s*\n/).map((p) =>
    `<p style="font-size:14px;line-height:1.75;color:#2b2520;margin:0 0 14px;">${escapeHtml(p).replace(/\n/g, '<br/>')}</p>`
  ).join('');
  let defaultCtaUrl = '';
  let defaultCtaLabel = '';
  if (['new_arrival', 'special_offer', 'restock'].includes(templateKey)) { defaultCtaUrl = b.shopUrl; defaultCtaLabel = 'Shop Now'; }
  if (['thank_you', 'review_invite'].includes(templateKey)) { defaultCtaUrl = b.reviewsUrl; defaultCtaLabel = 'Leave a Review'; }
  if (templateKey === 'whatsapp_promo') { defaultCtaUrl = b.whatsappUrl; defaultCtaLabel = 'Chat With Us on WhatsApp'; }

  return {
    html: emailShell({
      settings, brandName: b.brandName, siteUrl: b.siteUrl,
      heading: heading || subject || b.brandName,
      eyebrow: 'From The House Of Ramat Essence Luxe',
      bodyHtml: paragraphs, ctaUrl: defaultCtaUrl, ctaLabel: defaultCtaLabel,
      cta2Url: templateKey === 'whatsapp_promo' ? '' : b.whatsappUrl, cta2Label: templateKey === 'whatsapp_promo' ? '' : 'WhatsApp Us',
    }),
    text: `${clean}\n\n${textFooter(b)}`,
  };
}

// Metadata & composer defaults for every important email event + marketing templates.
// `mode: 'auto'` means the server sends it automatically on that exact business event.
const EMAIL_TEMPLATE_CATALOG = [
  { key: 'order_placed', label: 'Order Received / Placed', category: 'Orders & Payments', mode: 'auto', triggerNote: 'Auto-sent when a customer places an order at checkout (also emailed to your store admin).', subject: `Thank You for Your Order! — Ramat Essence Luxe`, heading: 'Your Order Has Been Reserved', message: 'Dear Valued Customer,\n\nThank you for choosing Ramat Essence Luxe. Your order has been received and your fragrances are reserved.\n\nOur concierge team is reviewing the details and will guide you through payment and delivery. You can also message us anytime on WhatsApp for express help.\n\nSmell Like Luxury. Feel Like Royalty.' },
  { key: 'receipt_uploaded', label: 'Transfer Receipt Received', category: 'Orders & Payments', mode: 'auto', triggerNote: 'Auto-sent to the customer right after they upload a bank transfer receipt on their order page (admin also alerted).', subject: 'We Received Your Payment Receipt', heading: 'We Received Your Receipt', message: 'Hello,\n\nThank you for sending your transfer receipt! Our finance team is reviewing it on our bank account right now.\n\nOnce payment is confirmed, your order moves straight into packing and you will receive your official payment confirmation and receipt.\n\nWarm regards,\nRamat Essence Luxe' },
  { key: 'payment_confirmed', label: 'Payment Confirmed & Paid Receipt', category: 'Orders & Payments', mode: 'auto', triggerNote: 'Auto-sent to the customer when payment is confirmed (bank verification, Paystack checkout verify or signed Paystack webhook). Includes branded receipt summary.', subject: 'Payment Confirmed — Thank You!', heading: 'Your Payment Is Confirmed', message: 'Dear Valued Customer,\n\nGood news! Your payment has been confirmed and your Ramat Essence Luxe order is now officially confirmed.\n\nOur team is preparing your fragrance with care. Thank you for trusting us!\n\nSmell Like Luxury. Feel Like Royalty.' },
  { key: 'payment_issue', label: 'Payment Could Not Be Confirmed Yet', category: 'Orders & Payments', mode: 'auto', triggerNote: 'Auto-sent when an uploaded bank transfer receipt is rejected / could not be verified yet.', subject: 'Important Update About Your Payment', heading: 'We Could Not Confirm That Payment Yet', message: 'Hello,\n\nWe reviewed the transfer receipt sent for your order, but we could not match it to a credit on our bank account yet.\n\nPlease check your bank app to confirm the transfer was successful, then upload a clearer receipt photo or message us directly on WhatsApp so we can help right away.\n\nWith care,\nRamat Essence Luxe' },
  { key: 'order_processing', label: 'Order Being Prepared / Packed', category: 'Delivery & Order Status', mode: 'auto', triggerNote: 'Auto-sent when you change an order status to Processing (Being Prepared).', subject: 'We Are Packing Your Fragrance!', heading: 'Your Order Is Being Prepared', message: 'Hello,\n\nBeautiful choice! Our team is carefully packing your Ramat Essence Luxe order right now and preparing it for dispatch.\n\nWe will let you know as soon as it is on its way.\n\nWarmly,\nRamat Essence Luxe' },
  { key: 'order_shipped', label: 'Order Shipped / On Its Way', category: 'Delivery & Order Status', mode: 'auto', triggerNote: 'Auto-sent when you change an order status to Shipped.', subject: 'Your Fragrance Is On Its Way!', heading: 'Your Order Has Been Dispatched', message: 'Hello,\n\nExciting news — your Ramat Essence Luxe order has been dispatched and is heading to your doorstep!\n\nKeep your phone close for a delivery call. If you have any special delivery instructions, message us on WhatsApp.\n\nWith excitement,\nRamat Essence Luxe' },
  { key: 'order_delivered', label: 'Order Delivered', category: 'Delivery & Order Status', mode: 'auto', triggerNote: 'Auto-sent when you change an order status to Delivered / Fulfilled. Includes a Leave a Review call-to-action.', subject: 'Delivered! We Hope You Love Your Scent ✨', heading: 'Your Order Has Arrived!', message: 'Hello,\n\nWe are delighted to let you know your Ramat Essence Luxe order has been marked delivered! We hope you are enjoying the scent and all the compliments that come with it.\n\nWe would love to hear your honest thoughts — leave a quick review on our website or message us on WhatsApp.\n\nWith love,\nRamat Essence Luxe' },
  { key: 'order_cancelled', label: 'Order Cancelled', category: 'Delivery & Order Status', mode: 'auto', triggerNote: 'Auto-sent when an order status is changed to Cancelled.', subject: 'Order Update: Order Cancelled', heading: 'About Your Order Cancellation', message: 'Hello,\n\nWe are letting you know that your Ramat Essence Luxe order has been cancelled.\n\nIf you did not request this change or believe this is a mistake, please contact us immediately on WhatsApp and our team will sort it out with you.\n\nBest regards,\nRamat Essence Luxe' },
  { key: 'refund_issued', label: 'Refund Processed', category: 'Orders & Payments', mode: 'auto', triggerNote: 'Auto-sent when payment is marked Refunded.', subject: 'Your Refund Is Confirmed', heading: 'Refund Confirmation', message: 'Dear Valued Customer,\n\nWe confirm that your refund has been processed. Please allow a few business days for your bank to reflect the funds in your account.\n\nThank you for your understanding, and we hope to serve you again soon.\n\nSincerely,\nRamat Essence Luxe' },
  { key: 'invoice_email', label: 'Invoice Sent to Customer', category: 'Invoices & Receipts', mode: 'auto', triggerNote: 'Sent from Admin → Invoices → “Email Invoice to Customer” (and viewable by every buyer on their order tracking page).', subject: 'Your Official Invoice — Ramat Essence Luxe', heading: 'Your Ramat Essence Luxe Invoice', message: 'Dear Valued Customer,\n\nAttached below is a summary of your official invoice from Ramat Essence Luxe. Please use your order number as payment narration when transferring.\n\nFor any billing questions, reply here or chat with us on WhatsApp.\n\nThank you for your patronage!' },
  { key: 'review_approved', label: 'Customer Review Approved & Published', category: 'Reviews & Engagement', mode: 'auto', triggerNote: 'Auto-sent when you approve a customer review on the Reviews admin tab.', subject: 'Your Review Is Live — Thank You! ✨', heading: 'Thank You for Sharing Your Experience', message: 'Dear Valued Customer,\n\nThank you for sharing your honest feedback! Your review has been approved and is now live on our website to help other fragrance lovers discover Ramat Essence Luxe.\n\nWe truly appreciate your support!\n\nWarmly,\nRamat Essence Luxe' },
  { key: 'newsletter_welcome', label: 'Newsletter Welcome (Inner Circle)', category: 'Account & Community', mode: 'auto', triggerNote: 'Auto-sent when someone subscribes to the newsletter from your storefront.', subject: 'Welcome to the Ramat Inner Circle ✨', heading: 'Welcome To The Inner Circle', message: 'Welcome to the Ramat Essence Luxe Inner Circle!\n\nYou are now first in line to hear about new arrivals, back-in-stock alerts, limited offers and scent recommendations from our team.\n\nExplore our latest collection today:\nSmell Like Luxury. Feel Like Royalty.' },
  { key: 'account_welcome', label: 'New Customer Account Welcome', category: 'Account & Community', mode: 'auto', triggerNote: 'Auto-sent when a customer creates an account on your store.', subject: 'Welcome to Ramat Essence Luxe', heading: 'Welcome To The House Of Luxury', message: 'Dear Royalty,\n\nWelcome to Ramat Essence Luxe! Your account is now active.\n\nEnjoy faster checkout, easy order tracking and access to our full collection of luxury perfumes and concentrated perfume oils.\n\nEvoke the essence of uniqueness.' },
  { key: 'password_reset', label: 'Password Reset Link', category: 'Account & Community', mode: 'auto', triggerNote: 'Auto-sent when a customer clicks “Forgot Password” (includes a secure 30-minute reset link).', subject: 'Reset Your Password — Ramat Essence Luxe', heading: 'Reset Your Password', message: 'Hello,\n\nUse the link provided to choose a new password for your Ramat Essence Luxe account. The link expires in 30 minutes.\n\nIf you did not request a password change, you can safely ignore this email.' },
  { key: 'new_arrival', label: 'New Arrival Announcement', category: 'Marketing & Promotions', mode: 'manual', triggerNote: 'Campaign / one-to-one template. Select in composer and edit to feature your newest scent.', subject: 'Something New Just Landed at Ramat Essence Luxe', heading: 'A New Signature Scent Has Arrived', message: 'Hello,\n\nSomething special has arrived at Ramat Essence Luxe.\n\nOur latest fragrance blend joins the collection — crafted with rich concentrated oils for unforgettable presence on your skin.\n\nDiscover it online while stock lasts.\n\nWarm regards,\nThe Ramat Essence Luxe Team' },
  { key: 'special_offer', label: 'Special Offer / Private Sale', category: 'Marketing & Promotions', mode: 'manual', triggerNote: 'Campaign / one-to-one template for promos, bundle deals or private offers.', subject: 'A Little Luxury, Just for You', heading: 'An Exclusive Offer For You', message: 'Hello,\n\nWe appreciate you being part of the Ramat Essence Luxe community.\n\nFor a limited time, enjoy our specially curated fragrance selections — perfect for treating yourself or surprising someone special.\n\nShop online with fast nationwide delivery across Nigeria.\n\nWarmly,\nRamat Essence Luxe' },
  { key: 'restock', label: 'Restock Alert', category: 'Marketing & Promotions', mode: 'manual', triggerNote: 'Campaign / one-to-one template when bestsellers are back in stock.', subject: 'Back in Stock — The Scents You Have Been Waiting For', heading: 'They Are Back In Stock!', message: 'Hello,\n\nGood news — your favourite Ramat Essence Luxe blends are back in stock!\n\nIf you missed out last time or are ready to replenish your signature scent, now is the perfect moment to secure your bottle.\n\nSee you in the store,\nRamat Essence Luxe' },
  { key: 'thank_you', label: 'Customer Appreciation / Thank You', category: 'Marketing & Promotions', mode: 'manual', triggerNote: 'Template for thanking loyal buyers or past customers.', subject: 'Thank You for Shopping with Ramat Essence Luxe', heading: 'Thank You, From Our Heart', message: 'Dear Valued Customer,\n\nThank you for choosing Ramat Essence Luxe. It is our joy to bring a little extra luxury into your day.\n\nWe hope you are enjoying your fragrance — and if you have a moment, we would love to hear your thoughts on our Reviews page.\n\nWith gratitude,\nRamat Essence Luxe' },
  { key: 'review_invite', label: 'Review Invitation Request', category: 'Marketing & Promotions', mode: 'manual', triggerNote: 'Send manually to past buyers to invite honest website reviews or WhatsApp feedback.', subject: 'How Are You Enjoying Your Scent?', heading: 'We Would Love Your Feedback', message: 'Hello,\n\nWe hope you are enjoying your Ramat Essence Luxe fragrance!\n\nYour feedback means the world to our growing brand. Tap below to leave a review on our website — or simply reply on WhatsApp to share your experience.\n\nWith appreciation,\nRamat Essence Luxe' },
  { key: 'whatsapp_promo', label: 'WhatsApp Concierge Invitation', category: 'Marketing & Promotions', mode: 'manual', triggerNote: 'Invite customers to chat directly with your team for personal scent recommendations.', subject: 'Looking For Your Signature Scent? Let Us Help', heading: 'Personal Scent Concierge On WhatsApp', message: 'Hello,\n\nNot sure which scent suits you best? Our fragrance concierge team is online on WhatsApp and ready to give you honest, personal recommendations — for you, a partner, or a special gift.\n\nTap below to start a friendly chat!\n\nBest wishes,\nRamat Essence Luxe' },
];

function buildEventPreviewHtml(key, settings, siteUrl) {
  const b = emailBrand(settings, siteUrl);
  const sampleOrder = {
    orderNumber: 'REL-2026-1024',
    customerName: 'Adaeze Okafor',
    customerEmail: 'customer@example.com',
    customerPhone: '0801 234 5678',
    deliveryAddress: '14 Admiralty Way, Lekki Phase 1',
    city: 'Lagos',
    deliveryZone: 'Lagos State',
    paymentMethod: 'bank_transfer',
    paymentStatus: 'paid',
    orderStatus: 'shipped',
    subtotalNgn: 65000,
    deliveryFeeNgn: 4500,
    totalNgn: 69500,
    items: [
      { name: 'Oud Royale Extrait', size: '50ml', quantity: 1, lineTotalNgn: 45000 },
      { name: 'Golden Amber Perfume Oil', size: '12ml', quantity: 1, lineTotalNgn: 20000 },
    ],
  };
  const pubLike = {
    ...settings,
    payments: settings.payments || { bankName: 'GTBank', accountName: 'Ramat Essence Luxe (sample)', accountNumber: '0123456789' },
  };
  // Never put invented bank numbers in previews! Use placeholders clearly marked as sample, or omit bank account number if blank.
  if (!settings.payments || !settings.payments.accountNumber) pubLike.payments = { ...pubLike.payments, bankName: '', accountName: '', accountNumber: '' };

  switch (key) {
    case 'order_placed': return { ...orderPlacedEmail({ ...sampleOrder, paymentMethod: 'whatsapp', paymentStatus: 'pending' }, pubLike, 'sample-token', siteUrl) };
    case 'receipt_uploaded': return { ...receiptReceivedEmail(sampleOrder, settings, siteUrl) };
    case 'payment_confirmed': return { ...paymentConfirmedEmail(sampleOrder, settings, siteUrl) };
    case 'payment_issue': return { ...paymentFailedEmail({ ...sampleOrder, paymentStatus: 'pending' }, settings, siteUrl) };
    case 'order_processing': return { ...orderStatusEmail({ ...sampleOrder, orderStatus: 'processing' }, settings, siteUrl) };
    case 'order_shipped': return { ...orderStatusEmail({ ...sampleOrder, orderStatus: 'shipped' }, settings, siteUrl) };
    case 'order_delivered': return { ...orderStatusEmail({ ...sampleOrder, orderStatus: 'delivered' }, settings, siteUrl) };
    case 'order_cancelled': return { ...orderStatusEmail({ ...sampleOrder, orderStatus: 'cancelled' }, settings, siteUrl) };
    case 'refund_issued': return { ...refundEmail({ ...sampleOrder, paymentStatus: 'refunded' }, settings, siteUrl) };
    case 'invoice_email': return { ...invoiceEmailHtml({ invoiceNumber: 'INV-2026-1024', snapshot: { customerName: sampleOrder.customerName, paymentStatus: 'paid', items: sampleOrder.items.map((x) => ({ ...x, unitPriceNgn: x.lineTotalNgn })), subtotalNgn: sampleOrder.subtotalNgn, shippingNgn: sampleOrder.deliveryFeeNgn, totalNgn: sampleOrder.totalNgn, orderNumber: sampleOrder.orderNumber } }, settings, siteUrl) };
    case 'review_approved': return { ...reviewApprovedEmail({ customerName: sampleOrder.customerName, rating: 5, productName: 'Oud Royale Extrait', body: 'Smells so rich and lasted all day at work. Compliments non-stop!' }, settings, siteUrl) };
    case 'newsletter_welcome': return { ...newsletterWelcomeEmail('subscriber@example.com', settings, siteUrl) };
    case 'account_welcome': return { ...accountWelcomeEmail({ full_name: 'Adaeze Okafor' }, settings, siteUrl) };
    case 'password_reset': return { ...passwordResetEmail({ name: 'Adaeze', link: `${b.siteUrl || 'https://example.com'}/reset-password?token=sample-preview-token` }, settings, siteUrl) };
    default: {
      const def = EMAIL_TEMPLATE_CATALOG.find((t) => t.key === key) || EMAIL_TEMPLATE_CATALOG.find((t) => t.key === 'new_arrival');
      const m = marketingEmail({ subject: def.subject, heading: def.heading, message: def.message, settings, siteUrl, templateKey: def.key });
      return { ...m, subject: def.subject };
    }
  }
}

module.exports = {
  createEmailService,
  emailShell,
  emailBrand,
  textFooter,
  marketingEmail,
  orderPlacedEmail,
  receiptReceivedEmail,
  paymentConfirmedEmail,
  orderStatusEmail,
  orderCancelledEmail,
  refundEmail,
  paymentFailedEmail,
  invoiceEmailHtml,
  adminOrderAlertEmail,
  adminReceiptAlertEmail,
  reviewApprovedEmail,
  newsletterWelcomeEmail,
  accountWelcomeEmail,
  passwordResetEmail,
  EMAIL_TEMPLATE_CATALOG,
  buildEventPreviewHtml,
};
