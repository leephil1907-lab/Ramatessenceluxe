const { parseJson } = require('./settings');
const { normalizeNotes } = require('./seed');
const { formatDate, isUuid } = require('./util');

function toInt(n) {
  const v = Number(n || 0);
  return Number.isFinite(v) ? Math.round(v) : 0;
}

function ngnFromKobo(kobo) {
  return Math.round(toInt(kobo) / 100);
}

function cleanGallery(imageUrl, galleryUrls) {
  const parsed = parseJson(galleryUrls, []);
  const list = Array.isArray(parsed) ? parsed.filter((u) => typeof u === 'string' && u.trim()) : [];
  return Array.from(new Set([imageUrl, ...list].filter(Boolean)));
}

function productDto(row, variants = []) {
  const vList = variants.map((v) => ({
    size: v.size,
    priceNgn: ngnFromKobo(v.price_kobo),
    stock: Math.max(0, toInt(v.stock_qty)),
  }));
  const defaultSize = row.default_size || (vList[0] ? vList[0].size : '');
  const defaultVariant = vList.find((v) => v.size === defaultSize) || vList[0] || { size: defaultSize || `${row.size_ml || 50}ml`, priceNgn: ngnFromKobo(row.price_kobo), stock: toInt(row.stock_qty) };
  const stock = vList.length ? vList.reduce((sum, v) => sum + v.stock, 0) : Math.max(0, toInt(row.stock_qty));
  const reviewsCount = toInt(row.reviews_count);
  const avg = Number(row.avg_rating || 0);
  const gallery = cleanGallery(row.image_url, row.gallery_urls);

  return {
    id: row.id,
    sku: row.sku,
    slug: row.slug,
    name: row.name,
    brand: row.brand || 'Ramat Essence Luxe',
    inspiredBy: row.inspired_by || '',
    category: row.category,
    scentFamily: row.scent_family || 'Amber & Gourmand',
    gender: row.gender || 'Unisex',
    concentration: row.concentration || '',
    longevityHours: row.longevity_hours || '',
    priceNgn: defaultVariant.priceNgn,
    defaultSize: defaultVariant.size,
    sizeMl: toInt(row.size_ml),
    imageUrl: gallery[0] || row.image_url || '/assets/brand/placeholder-1000x1250.svg',
    gallery,
    badge: row.badge || '',
    featured: Boolean(row.featured),
    bestseller: Boolean(row.bestseller),
    newArrival: Boolean(row.new_arrival),
    active: Boolean(row.active),
    shortDescription: row.short_description || '',
    description: row.description || row.short_description || '',
    notes: normalizeNotes(parseJson(row.notes, {})),
    variants: vList.length ? vList : [{ size: defaultVariant.size, priceNgn: defaultVariant.priceNgn, stock }],
    defaultVariant: { size: defaultVariant.size, priceNgn: defaultVariant.priceNgn, stock: vList.length ? defaultVariant.stock : stock },
    stock,
    rating: reviewsCount > 0 ? Math.round(avg * 10) / 10 : null,
    reviewsCount,
    createdAt: formatDate(row.created_at),
    updatedAt: formatDate(row.updated_at),
  };
}

const PRODUCT_SELECT = `SELECT p.*,
  COALESCE(rs.cnt, 0)::int AS reviews_count,
  COALESCE(rs.avg_rating, 0)::float AS avg_rating
  FROM products p
  LEFT JOIN (
    SELECT product_id, COUNT(*)::int AS cnt, AVG(rating)::float AS avg_rating
    FROM product_reviews WHERE status = 'approved' AND product_id IS NOT NULL GROUP BY product_id
  ) rs ON rs.product_id = p.id`;

async function loadProductsWithVariants(q, { admin = false, whereExtra = '', params = [], orderBy = '' } = {}) {
  const clauses = [];
  if (!admin) clauses.push('p.active = TRUE');
  if (whereExtra) clauses.push(whereExtra);
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const order = orderBy || 'ORDER BY p.featured DESC, p.bestseller DESC, p.sort_order ASC, p.created_at DESC, p.name ASC';
  const prodRes = await q.query(`${PRODUCT_SELECT} ${where} ${order}`, params);
  const products = prodRes.rows;
  if (!products.length) return [];
  const map = new Map(products.map((p) => [p.id, []]));
  // Fetch all variants in one simple query (no array-parameter portability issues).
  const varRes = await q.query('SELECT * FROM product_variants ORDER BY sort_order ASC, created_at ASC');
  for (const v of varRes.rows) {
    if (map.has(v.product_id)) map.get(v.product_id).push(v);
  }
  return products.map((row) => productDto(row, map.get(row.id) || []));
}

function orderItemDto(item) {
  return {
    id: item.id,
    productId: item.product_id || null,
    name: item.product_name,
    size: item.variant_size || '',
    quantity: toInt(item.quantity),
    unitPriceNgn: ngnFromKobo(item.unit_price_kobo),
    lineTotalNgn: ngnFromKobo(item.line_total_kobo),
    imageUrl: item.image_url || '',
  };
}

function orderDto(order, items = []) {
  return {
    id: order.id,
    orderNumber: order.order_number,
    userId: order.user_id || null,
    customerName: order.customer_name,
    customerEmail: order.customer_email,
    customerPhone: order.customer_phone,
    deliveryAddress: order.delivery_address,
    city: order.city || '',
    deliveryZone: order.delivery_zone,
    deliveryZoneId: order.delivery_zone_id || '',
    notes: order.notes || '',
    paymentMethod: order.payment_method,
    paymentStatus: order.payment_status,
    orderStatus: order.order_status,
    paystackReference: order.paystack_reference || null,
    subtotalNgn: ngnFromKobo(order.subtotal_kobo),
    deliveryFeeNgn: ngnFromKobo(order.delivery_fee_kobo),
    totalNgn: ngnFromKobo(order.total_kobo),
    currency: 'NGN',
    paidAt: order.paid_at ? formatDate(order.paid_at) : null,
    createdAt: formatDate(order.created_at),
    updatedAt: formatDate(order.updated_at),
    stockRestored: Boolean(order.stock_restored),
    items: items.map(orderItemDto),
  };
}

async function attachOrderItems(q, orders) {
  if (!orders.length) return [];
  const result = await q.query('SELECT * FROM order_items ORDER BY id ASC');
  const byOrder = new Map(orders.map((o) => [o.id, []]));
  for (const item of result.rows) {
    if (byOrder.has(item.order_id)) byOrder.get(item.order_id).push(item);
  }
  return orders.map((o) => orderDto(o, byOrder.get(o.id) || []));
}

function reviewDto(row) {
  return {
    id: row.id,
    productId: row.product_id || null,
    productSlug: row.product_slug || null,
    productName: row.product_name || 'Ramat Essence Luxe Experience',
    customerName: row.customer_name,
    location: row.location || '',
    rating: toInt(row.rating),
    title: row.title || '',
    body: row.body,
    comment: row.body,
    verifiedPurchase: Boolean(row.verified_purchase),
    status: row.status,
    createdAt: formatDate(row.created_at),
  };
}

function postDto(row) {
  const published = row.published_at ? new Date(row.published_at) : null;
  const pubStr = published && !Number.isNaN(published.getTime()) ? published.toISOString().slice(0, 10) : String(row.published_at || '').slice(0, 10);
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    category: row.category,
    metaDescription: row.meta_description || row.excerpt || '',
    excerpt: row.excerpt || '',
    coverImage: row.cover_image || '/assets/brand/share.jpg',
    coverAlt: row.cover_alt || row.title,
    author: row.author || 'Ramat Essence Luxe Journal',
    readingMinutes: toInt(row.reading_minutes) || 5,
    publishedAt: pubStr,
    updatedAt: formatDate(row.updated_at),
    intro: parseJson(row.intro, []),
    sections: parseJson(row.sections, []),
    conclusion: parseJson(row.conclusion, []),
    published: Boolean(row.published),
  };
}

function isPostgresUuid(v) {
  return isUuid(v);
}

module.exports = {
  toInt, ngnFromKobo, productDto, PRODUCT_SELECT, loadProductsWithVariants,
  orderItemDto, orderDto, attachOrderItems, reviewDto, postDto, isPostgresUuid, isUuid,
};
