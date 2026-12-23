// Drivers (pg and PGlite) already decode jsonb into JS values. Only re-parse if a legacy
const { HttpError: SettingsHttpError, validImageUrl } = require('./util');
// row was double-encoded (looks like JSON text of an object/array).
function parseJson(value, fallback) {
  if (value === null || value === undefined) return fallback;
  if (typeof value === 'string' && /^\s*[[{]/.test(value)) {
    try { return JSON.parse(value); } catch (_) { return value; }
  }
  return value;
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function whatsappDigits(value) {
  let d = String(value || '').replace(/[^\d]/g, '');
  if (d.startsWith('00234')) d = d.slice(2);
  if (d.startsWith('0') && d.length === 11) d = '234' + d.slice(1);
  return d.slice(0, 16);
}

const DEFAULT_DELIVERY_ZONES = [
  { id: 'lagos', name: 'Lagos State', feeNgn: 4500, eta: '1–3 business days' },
  { id: 'abuja-southwest', name: 'Abuja & South-West (outside Lagos)', feeNgn: 6500, eta: '2–5 business days' },
  { id: 'other-states', name: 'Other Nigerian States', feeNgn: 7500, eta: '3–7 business days' },
];

const DEFAULT_RETURN_POLICY = 'Please inspect your order on delivery. If an item arrives damaged or incorrect, contact us within 3 days with your order number and a clear photo so we can make it right. Unopened items in sealed original packaging may be eligible for return; contact support before sending anything back.';

const DEFAULT_HERO_SLIDES = [
  {
    image: '/assets/brand/hero-golden-morning.webp',
    caption: 'Golden Morning · Signature Bottle',
    position: 'center center',
    mobilePosition: 'center center',
  },
  {
    image: '/assets/brand/hero-gold-signature.webp',
    caption: 'House Signature · Gold Medallion Flacon',
    position: 'center center',
    mobilePosition: 'center 32%',
  },
  {
    image: '/assets/products/velvet-dominion-pure-perfume-oil-30ml.webp',
    caption: 'Velvet Dominion · 30ml Perfume Oil',
    position: 'center center',
    mobilePosition: 'center 32%',
  },
  {
    image: '/assets/products/oud-inferno-concentrated-oil-20ml.webp',
    caption: 'Oud Inferno · 20ml Perfume Oil',
    position: 'center center',
    mobilePosition: 'center 32%',
  },
  {
    image: '/assets/products/eden-royale-eau-de-parfum-50ml.webp',
    caption: 'Eden Royale · 50ml Eau de Parfum',
    position: 'center center',
    mobilePosition: 'center 32%',
  },
];

const DEFAULT_HERO_SUBTITLE = 'Rich, long-wearing fragrances that stay with you from morning meetings to evening parties. Delivered across Nigeria.';
const DEFAULT_FREE_SHIPPING_THRESHOLD_NGN = 120000;

function cleanMetaPixelId(value) {
  const s = String(value || '').trim();
  return /^\d{8,25}$/.test(s) ? s : '';
}

function cleanGaMeasurementId(value) {
  const s = String(value || '').trim();
  return /^G-[A-Z0-9]{4,20}$/i.test(s) ? s.toUpperCase() : '';
}

function resolvePublicTracking(trackingSection) {
  const t = trackingSection && typeof trackingSection === 'object' ? trackingSection : {};
  const envPixel = process.env.META_PIXEL_ID !== undefined ? cleanMetaPixelId(process.env.META_PIXEL_ID) : '';
  const envGa = process.env.GA_MEASUREMENT_ID !== undefined
    ? cleanGaMeasurementId(process.env.GA_MEASUREMENT_ID)
    : cleanGaMeasurementId(process.env.GA4_MEASUREMENT_ID);
  return {
    metaPixelId: envPixel || cleanMetaPixelId(t.metaPixelId),
    gaMeasurementId: envGa || cleanGaMeasurementId(t.gaMeasurementId),
  };
}

const DEFAULT_WHATSAPP_REVIEWS = [
  '/assets/brand/wa-review-1.webp',
  '/assets/brand/wa-review-2.webp',
  '/assets/brand/wa-review-3.webp',
  '/assets/brand/wa-review-4.webp',
  '/assets/brand/wa-review-5.webp',
  '/assets/brand/wa-review-6.webp',
  '/assets/brand/wa-review-7.webp',
];

function cleanPosition(value, fallback) {
  const s = String(value || '').trim();
  return /^[0-9a-zA-Z%.\s-]{1,40}$/.test(s) ? s : fallback;
}

function normalizeHeroSlides(raw) {
  if (!Array.isArray(raw)) return clone(DEFAULT_HERO_SLIDES);
  const out = [];
  for (const item of raw) {
    if (typeof item === 'string') {
      const image = validImageUrl(item);
      if (image) out.push({ image, caption: '', position: 'center center', mobilePosition: 'center center' });
    } else if (item && typeof item === 'object') {
      const image = validImageUrl(item.image || item.url);
      if (image) {
        out.push({
          image,
          caption: String(item.caption || item.title || '').trim().slice(0, 160),
          position: cleanPosition(item.position, 'center center'),
          mobilePosition: cleanPosition(item.mobilePosition || item.mobile_position, 'center center'),
        });
      }
    }
    if (out.length >= 12) break;
  }
  return out.length ? out : clone(DEFAULT_HERO_SLIDES);
}

function sanitizeHeroSlidesInput(raw) {
  if (!Array.isArray(raw)) throw new SettingsHttpError(400, 'Hero slides must be a list of images.');
  if (raw.length > 12) throw new SettingsHttpError(400, 'Please keep hero slides to 12 or fewer.');
  const out = [];
  for (const item of raw) {
    const rawUrl = typeof item === 'string' ? item : item?.image || item?.url;
    const image = validImageUrl(rawUrl);
    if (!image) throw new SettingsHttpError(400, 'Each hero slide needs a valid image (/assets/..., /media/... or an https:// URL).');
    const rawCaption = typeof item === 'string' ? '' : (item.caption ?? item.title ?? '');
    out.push({
      image,
      caption: String(rawCaption || '').trim().slice(0, 160),
      position: cleanPosition(typeof item === 'object' && item ? item.position : 'center center', 'center center'),
      mobilePosition: cleanPosition(typeof item === 'object' && item ? (item.mobilePosition || item.position) : 'center center', 'center center'),
    });
  }
  if (!out.length) throw new SettingsHttpError(400, 'Keep at least one hero slide image.');
  return out;
}

const DEFAULT_SETTINGS = {
  brand: {
    name: 'Ramat Essence Luxe',
    tagline: 'Smell Like Luxury. Feel Like Royalty.',
    slogan: 'Evoke the essence of uniqueness',
    heroTitle: 'Smell Like Luxury. Feel Like Royalty.',
    heroSubtitle: DEFAULT_HERO_SUBTITLE,
    heroSlides: DEFAULT_HERO_SLIDES,
    cacLabel: 'CAC Registered Business',
    cacRegNumber: '8147467',
    cacBusinessName: 'RAMAT_ESSENCE-LUXE',
  },
  contact: {
    email: 'ramatluxeessence44@gmail.com',
    secondaryEmail: '',
    whatsapp: '2349066197997',
    supportHours: 'Monday – Saturday · 9:00 AM – 7:00 PM (WAT)',
  },
  social: {
    instagram: 'https://www.instagram.com/ramatessenceluxe',
    facebook: 'https://www.facebook.com/profile.php?id=61597999071946',
    tiktok: 'https://www.tiktok.com/@ramatesseceluxe',
    googleBusiness: 'https://maps.app.goo.gl/wLdWUsgu3LgF5djXA?g_st=ac',
  },
  payments: {
    currency: 'NGN',
    paystackPublicKey: '',
    bankName: '',
    accountName: '',
    accountNumber: '',
  },
  delivery: {
    zones: DEFAULT_DELIVERY_ZONES,
    freeShippingThresholdNgn: DEFAULT_FREE_SHIPPING_THRESHOLD_NGN,
    note: 'Delivery fees depend on your destination zone and are shown together with usual delivery times before you place an order.',
  },
  returnPolicy: DEFAULT_RETURN_POLICY,
  reviewsGallery: DEFAULT_WHATSAPP_REVIEWS,
  seo: {
    title: 'Ramat Essence Luxe – Luxury Perfume Oils & Fragrances in Nigeria',
    description: 'Shop concentrated perfume oils, luxury extraits, discovery sets and gifts from Ramat Essence Luxe, delivered nationwide across Nigeria.',
  },
  tracking: { metaPixelId: '', gaMeasurementId: '' },
};

const PUBLIC_KEYS = ['brand', 'contact', 'social', 'payments', 'delivery', 'returnPolicy', 'reviewsGallery', 'seo', 'tracking'];

function cleanUrlOrEmpty(value) {
  const s = String(value || '').trim();
  if (!s) return '';
  if (/^https:\/\//i.test(s)) return s.slice(0, 500);
  return '';
}

async function getSettingsSections(db) {
  const result = await db.query('SELECT key, value FROM store_settings WHERE is_public = TRUE');
  const sections = clone(DEFAULT_SETTINGS);
  for (const row of result.rows) {
    if (!PUBLIC_KEYS.includes(row.key)) continue;
    const parsed = parseJson(row.value, null);
    if (Array.isArray(parsed)) {
      if (row.key === 'reviewsGallery') sections[row.key] = parsed.filter((v) => typeof v === 'string');
      continue;
    }
    if (typeof parsed === 'string') {
      if (row.key === 'returnPolicy') sections.returnPolicy = parsed;
      continue;
    }
    if (!parsed || typeof parsed !== 'object') continue;
    sections[row.key] = { ...sections[row.key], ...parsed };
  }
  sections.brand.heroSlides = normalizeHeroSlides(sections.brand.heroSlides);
  sections.brand.cacLabel = String(sections.brand.cacLabel ?? '').slice(0, 80);
  sections.brand.cacRegNumber = String(sections.brand.cacRegNumber ?? '8147467').slice(0, 40);
  sections.brand.cacBusinessName = String(sections.brand.cacBusinessName ?? 'RAMAT_ESSENCE-LUXE').slice(0, 120);
  sections.tracking = {
    metaPixelId: String(sections.tracking?.metaPixelId ?? '').trim().slice(0, 40),
    gaMeasurementId: String(sections.tracking?.gaMeasurementId ?? '').trim().slice(0, 40),
  };
  return sections;
}

async function saveSection(db, key, value) {
  await db.query(
    `INSERT INTO store_settings(key, value, is_public, updated_at)
     VALUES ($1, $2::jsonb, TRUE, now())
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, is_public = TRUE, updated_at = now()`,
    [key, JSON.stringify(value)]
  );
}

async function getSettingRecord(db, key, fallback = null) {
  const r = await db.query('SELECT value FROM store_settings WHERE key = $1', [key]);
  return r.rowCount ? parseJson(r.rows[0].value, fallback) : fallback;
}

async function setSettingRecord(db, key, value, isPublic = false) {
  await db.query(
    `INSERT INTO store_settings(key, value, is_public, updated_at)
     VALUES ($1, $2::jsonb, $3, now())
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, is_public = EXCLUDED.is_public, updated_at = now()`,
    [key, JSON.stringify(value), Boolean(isPublic)]
  );
}

async function getPublicConfig(db, config) {
  const s = await getSettingsSections(db);
  const publicKey = (s.payments.paystackPublicKey || process.env.PUBLIC_PAYSTACK_KEY || process.env.PAYSTACK_PUBLIC_KEY || '').trim();
  const paystackSecret = (config.paystackSecretKey || '').trim();
  const bankReady = Boolean(s.payments.bankName && s.payments.accountName && s.payments.accountNumber);
  const emailReady = Boolean(config.email && config.email.configured);
  const wa = whatsappDigits(s.contact.whatsapp);

  return {
    currency: 'NGN',
    siteUrl: (process.env.SITE_URL || '').trim() || null,
    brand: {
      name: String(s.brand.name || 'Ramat Essence Luxe'),
      tagline: String(s.brand.tagline || ''),
      slogan: String(s.brand.slogan || ''),
      heroTitle: String(s.brand.heroTitle || s.brand.tagline || ''),
      heroSubtitle: String(s.brand.heroSubtitle || ''),
      heroSlides: normalizeHeroSlides(s.brand.heroSlides),
      cacLabel: String(s.brand.cacLabel || '').slice(0, 80),
      cacRegNumber: String(s.brand.cacRegNumber || '').slice(0, 40),
      cacBusinessName: String(s.brand.cacBusinessName || '').slice(0, 120),
    },
    contact: {
      email: 'ramatluxeessence44@gmail.com',
      secondaryEmail: '',
      whatsapp: String(s.contact.whatsapp || ''),
      whatsappDigits: wa,
      whatsappDisplay: wa ? '+' + wa : '',
      supportHours: String(s.contact.supportHours || ''),
    },
    social: {
      instagram: cleanUrlOrEmpty(s.social.instagram),
      facebook: cleanUrlOrEmpty(s.social.facebook),
      tiktok: cleanUrlOrEmpty(s.social.tiktok),
      googleBusiness: cleanUrlOrEmpty(s.social.googleBusiness),
    },
    payments: {
      currency: 'NGN',
      paystackPublicKey: publicKey,
      bankName: String(s.payments.bankName || ''),
      accountName: String(s.payments.accountName || ''),
      accountNumber: String(s.payments.accountNumber || ''),
    },
    delivery: {
      zones: Array.isArray(s.delivery.zones) ? s.delivery.zones : [],
      freeShippingThresholdNgn: Math.max(0, Number(s.delivery.freeShippingThresholdNgn || 0)),
      note: String(s.delivery.note || ''),
    },
    returnPolicy: typeof s.returnPolicy === 'string' ? s.returnPolicy : DEFAULT_RETURN_POLICY,
    reviewsGallery: Array.isArray(s.reviewsGallery) ? s.reviewsGallery.map((u) => validImageUrl(u)).filter(Boolean) : [],
    seo: {
      title: String(s.seo.title || DEFAULT_SETTINGS.seo.title),
      description: String(s.seo.description || DEFAULT_SETTINGS.seo.description),
    },
    tracking: resolvePublicTracking(s.tracking),
    integrations: {
      paystackEnabled: Boolean(publicKey && paystackSecret),
      bankTransferEnabled: bankReady,
      whatsappEnabled: Boolean(wa),
      emailEnabled: emailReady,
    },
    databaseReady: true,
  };
}

function sanitizeSettingsInput(body, currentSections) {
  const next = clone(currentSections);
  const str = (v, max = 300) => String(v ?? '').trim().slice(0, max);

  if (body.brand && typeof body.brand === 'object') {
    const b = body.brand;
    next.brand = {
      name: b.name !== undefined ? str(b.name, 80) || 'Ramat Essence Luxe' : currentSections.brand.name,
      tagline: b.tagline !== undefined ? str(b.tagline, 160) : currentSections.brand.tagline,
      slogan: b.slogan !== undefined ? str(b.slogan, 160) : currentSections.brand.slogan,
      heroTitle: b.heroTitle !== undefined ? str(b.heroTitle, 160) : currentSections.brand.heroTitle,
      heroSubtitle: b.heroSubtitle !== undefined ? str(b.heroSubtitle, 400) : currentSections.brand.heroSubtitle,
      heroSlides: b.heroSlides !== undefined ? sanitizeHeroSlidesInput(b.heroSlides) : normalizeHeroSlides(currentSections.brand.heroSlides),
      cacLabel: b.cacLabel !== undefined ? str(b.cacLabel, 80) : String(currentSections.brand.cacLabel ?? ''),
      cacRegNumber: b.cacRegNumber !== undefined ? str(b.cacRegNumber, 40) : String(currentSections.brand.cacRegNumber ?? ''),
      cacBusinessName: b.cacBusinessName !== undefined ? str(b.cacBusinessName, 120) : String(currentSections.brand.cacBusinessName ?? ''),
    };
  }
  if (body.contact && typeof body.contact === 'object') {
    const c = body.contact;
    next.contact = {
      email: c.email !== undefined ? str(c.email, 160).toLowerCase() : currentSections.contact.email,
      secondaryEmail: '',
      whatsapp: c.whatsapp !== undefined ? whatsappDigits(c.whatsapp).slice(0, 16) : currentSections.contact.whatsapp,
      supportHours: c.supportHours !== undefined ? str(c.supportHours, 120) : currentSections.contact.supportHours,
    };
    if (next.contact.email && !/^\S+@\S+\.\S+$/.test(next.contact.email)) throw new SettingsHttpError(400, 'Contact email must be a valid email address.');
  }
  if (body.social && typeof body.social === 'object') {
    const allowedKey = (v) => {
      const raw = String(v || '').trim();
      if (!raw) return '';
      const withProto = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
      if (!/^https:\/\//i.test(withProto)) throw new SettingsHttpError(400, 'Social links must be valid https URLs (or left blank).');
      try { const u = new URL(withProto); return u.toString(); } catch (_) { throw new SettingsHttpError(400, 'Invalid social URL.'); }
    };
    next.social = {
      instagram: body.social.instagram !== undefined ? allowedKey(body.social.instagram) : currentSections.social.instagram,
      facebook: body.social.facebook !== undefined ? allowedKey(body.social.facebook) : currentSections.social.facebook,
      tiktok: body.social.tiktok !== undefined ? allowedKey(body.social.tiktok) : currentSections.social.tiktok,
      googleBusiness: body.social.googleBusiness !== undefined ? allowedKey(body.social.googleBusiness) : String(currentSections.social.googleBusiness || ''),
    };
  }
  if (body.payments && typeof body.payments === 'object') {
    const p = body.payments;
    next.payments = {
      currency: 'NGN',
      paystackPublicKey: p.paystackPublicKey !== undefined ? str(p.paystackPublicKey, 160) : currentSections.payments.paystackPublicKey,
      bankName: p.bankName !== undefined ? str(p.bankName, 100) : currentSections.payments.bankName,
      accountName: p.accountName !== undefined ? str(p.accountName, 140) : currentSections.payments.accountName,
      accountNumber: p.accountNumber !== undefined ? str(p.accountNumber, 30).replace(/[^\d]/g, '') : currentSections.payments.accountNumber,
    };
  }
  if (body.delivery && typeof body.delivery === 'object') {
    const d = body.delivery;
    let zones = currentSections.delivery.zones;
    if (Array.isArray(d.zones)) {
      if (d.zones.length > 40) throw new SettingsHttpError(400, 'Please keep delivery zones to 40 or fewer.');
      const seen = new Set();
      zones = d.zones.map((z, i) => {
        const name = str(z?.name, 100);
        if (!name) throw new SettingsHttpError(400, `Delivery zone #${i + 1} needs a name.`);
        let id = str(z?.id, 60).toLowerCase().replace(/[^a-z0-9-]+/g, '-') || `zone-${i + 1}`;
        while (seen.has(id)) id = `${id}-${i + 1}`;
        seen.add(id);
        const feeNgn = Math.round(Number(z?.feeNgn ?? 0));
        if (!Number.isFinite(feeNgn) || feeNgn < 0 || feeNgn > 10000000) throw new SettingsHttpError(400, `Delivery fee for "${name}" must be a non-negative Naira amount.`);
        return { id, name, feeNgn, eta: str(z?.eta || '', 100) };
      });
    }
    const threshold = d.freeShippingThresholdNgn !== undefined
      ? Math.max(0, Math.round(Number(d.freeShippingThresholdNgn || 0)))
      : currentSections.delivery.freeShippingThresholdNgn;
    next.delivery = {
      zones,
      freeShippingThresholdNgn: Number.isFinite(threshold) ? threshold : 0,
      note: d.note !== undefined ? str(d.note, 400) : currentSections.delivery.note,
    };
  }
  if (body.returnPolicy !== undefined) next.returnPolicy = str(body.returnPolicy, 3000);
  if (body.reviewsGallery !== undefined) {
    if (!Array.isArray(body.reviewsGallery)) throw new SettingsHttpError(400, 'WhatsApp review gallery must be a list of image URLs.');
    if (body.reviewsGallery.length > 24) throw new SettingsHttpError(400, 'Please keep the review gallery to 24 screenshots or fewer.');
    next.reviewsGallery = body.reviewsGallery.map((raw) => {
      const cleaned = validImageUrl(raw);
      if (!cleaned) throw new SettingsHttpError(400, 'Each review screenshot must be a valid image (/assets/..., /media/... or an https:// URL).');
      return cleaned;
    });
  }
  if (body.tracking && typeof body.tracking === 'object') {
    const t = body.tracking;
    const metaPixelId = t.metaPixelId !== undefined ? str(t.metaPixelId, 40).replace(/\s+/g, '') : String(currentSections.tracking?.metaPixelId || '');
    const gaMeasurementId = t.gaMeasurementId !== undefined ? str(t.gaMeasurementId, 40).replace(/\s+/g, '') : String(currentSections.tracking?.gaMeasurementId || '');
    if (metaPixelId && !cleanMetaPixelId(metaPixelId)) {
      throw new SettingsHttpError(400, 'Meta Pixel ID should be only digits (typically 15–16 digits), or left blank to turn it off.');
    }
    if (gaMeasurementId && !cleanGaMeasurementId(gaMeasurementId)) {
      throw new SettingsHttpError(400, 'GA4 Measurement ID should look like G-XXXXXXXXXX, or left blank to turn it off.');
    }
    next.tracking = {
      metaPixelId: cleanMetaPixelId(metaPixelId),
      gaMeasurementId: cleanGaMeasurementId(gaMeasurementId),
    };
  }
  if (body.seo && typeof body.seo === 'object') {
    next.seo = {
      title: body.seo.title !== undefined ? str(body.seo.title, 160) : currentSections.seo.title,
      description: body.seo.description !== undefined ? str(body.seo.description, 320) : currentSections.seo.description,
    };
  }
  return next;
}

module.exports = {
  cleanMetaPixelId,
  cleanGaMeasurementId,
  DEFAULT_HERO_SUBTITLE,
  DEFAULT_FREE_SHIPPING_THRESHOLD_NGN,
  DEFAULT_SETTINGS,
  DEFAULT_RETURN_POLICY,
  DEFAULT_DELIVERY_ZONES,
  DEFAULT_HERO_SLIDES,
  DEFAULT_WHATSAPP_REVIEWS,
  normalizeHeroSlides,
  PUBLIC_KEYS,
  parseJson,
  whatsappDigits,
  getSettingsSections,
  saveSection,
  getSettingRecord,
  setSettingRecord,
  getPublicConfig,
  sanitizeSettingsInput,
};
