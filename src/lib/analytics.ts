// CSP-safe Meta Pixel & GA4 client tracking.
// - No scripts are injected and no globals are created unless genuine IDs are provided.
// - Stubs are defined inside this 'self' bundle (never inline <script> tags), and only external
//   scripts from connect.facebook.net / googletagmanager.com are loaded.
// - Purchase fires ONLY for orders with server-confirmed paymentStatus === 'paid', deduped by order number.

type PixelFn = (...args: unknown[]) => void;

declare global {
  interface Window {
    fbq?: PixelFn & { callMethod?: (...args: unknown[]) => void; queue?: unknown[]; loaded?: boolean; version?: string; push?: unknown };
    _fbq?: PixelFn;
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

let activePixelId = '';
let activeGaId = '';
let fbBridgeCreated = false;
let gaBridgeCreated = false;
const initializedPixels = new Set<string>();
const configuredGaIds = new Set<string>();
const firedPurchaseOrders = new Set<string>();
let lastPageViewKey = '';

function validPixelId(value?: string): string {
  const s = String(value || '').trim();
  return /^\d{8,25}$/.test(s) ? s : '';
}

function validGaId(value?: string): string {
  const s = String(value || '').trim();
  return /^G-[A-Z0-9]{4,20}$/i.test(s) ? s.toUpperCase() : '';
}

function ensureFbLoaded(): void {
  const w = window;
  if (!fbBridgeCreated || !w.fbq) {
    const fbq = function (this: unknown, ...args: unknown[]) {
      if (fbq.callMethod) fbq.callMethod(...args);
      else if (fbq.queue) fbq.queue.push(args);
    } as NonNullable<Window['fbq']>;
    fbq.push = fbq;
    fbq.loaded = true;
    fbq.version = '2.0';
    fbq.queue = [];
    w.fbq = fbq;
    if (!w._fbq) w._fbq = fbq;
    fbBridgeCreated = true;
  }
  if (!document.querySelector('script[data-rel-fbq]')) {
    const s = document.createElement('script');
    s.async = true;
    s.src = 'https://connect.facebook.net/en_US/fbevents.js';
    s.setAttribute('data-rel-fbq', '1');
    (document.head || document.body).appendChild(s);
  }
}

function ensureGaLoaded(firstGaId: string): void {
  const w = window;
  if (!gaBridgeCreated) {
    w.dataLayer = w.dataLayer || [];
    w.gtag = function () {
      // Google Analytics expects arguments objects pushed into dataLayer (official gtag pattern).
      // eslint-disable-next-line prefer-rest-params
      (window as Window).dataLayer!.push(arguments);
    };
    gaBridgeCreated = true;
  }
  if (!document.querySelector('script[data-rel-gtag]')) {
    const s = document.createElement('script');
    s.async = true;
    s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(firstGaId)}`;
    s.setAttribute('data-rel-gtag', '1');
    (document.head || document.body).appendChild(s);
  }
}

export function syncTrackingIds(ids?: { metaPixelId?: string; gaMeasurementId?: string } | null): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  activePixelId = validPixelId(ids?.metaPixelId);
  activeGaId = validGaId(ids?.gaMeasurementId);

  if (activePixelId) {
    ensureFbLoaded();
    if (!initializedPixels.has(activePixelId)) {
      initializedPixels.add(activePixelId);
      window.fbq!('init', activePixelId);
    }
  }

  if (activeGaId) {
    ensureGaLoaded(activeGaId);
    if (!configuredGaIds.has(activeGaId)) {
      configuredGaIds.add(activeGaId);
      if (!configuredGaIds.has('__gtag_js__')) {
        configuredGaIds.add('__gtag_js__');
        window.gtag!('js', new Date());
      }
      window.gtag!('config', activeGaId, { send_page_view: false });
    }
  }
}

export function trackPageView(pathWithSearch: string): void {
  if (!activePixelId && !activeGaId) return;
  const path = pathWithSearch || window.location.pathname + window.location.search;
  if (lastPageViewKey === path) return;
  lastPageViewKey = path;
  if (activePixelId && window.fbq) window.fbq('track', 'PageView');
  if (activeGaId && window.gtag) {
    window.gtag('event', 'page_view', {
      page_path: path,
      page_location: window.location.href,
      page_title: document.title,
    });
  }
}

interface TrackItemInput {
  id: string;
  name: string;
  category?: string;
  priceNgn: number;
  quantity?: number;
}

function toGaItem(i: TrackItemInput) {
  const item: Record<string, unknown> = {
    item_id: i.id,
    item_name: i.name,
    price: Number(i.priceNgn) || 0,
    quantity: i.quantity || 1,
  };
  if (i.category) item.item_category = i.category;
  return item;
}

export function trackViewContent(p: { id: string; name: string; category?: string; priceNgn: number }): void {
  if (!activePixelId && !activeGaId) return;
  const value = Number(p.priceNgn) || 0;
  if (activePixelId && window.fbq) {
    window.fbq('track', 'ViewContent', {
      content_ids: [p.id],
      content_type: 'product',
      content_name: p.name,
      content_category: p.category || '',
      value,
      currency: 'NGN',
    });
  }
  if (activeGaId && window.gtag) {
    window.gtag('event', 'view_item', { currency: 'NGN', value, items: [toGaItem({ ...p, quantity: 1 })] });
  }
}

export function trackAddToCart(i: TrackItemInput): void {
  if (!activePixelId && !activeGaId) return;
  const qty = i.quantity || 1;
  const value = (Number(i.priceNgn) || 0) * qty;
  if (activePixelId && window.fbq) {
    window.fbq('track', 'AddToCart', {
      content_ids: [i.id],
      content_type: 'product',
      content_name: i.name,
      content_category: i.category || '',
      value,
      currency: 'NGN',
    });
  }
  if (activeGaId && window.gtag) {
    window.gtag('event', 'add_to_cart', { currency: 'NGN', value, items: [toGaItem({ ...i, quantity: qty })] });
  }
}

export function trackBeginCheckout(items: TrackItemInput[], valueNgn: number): void {
  if (!activePixelId && !activeGaId) return;
  const list = items || [];
  const value = Number(valueNgn) || 0;
  if (activePixelId && window.fbq) {
    window.fbq('track', 'InitiateCheckout', {
      content_ids: list.map((i) => i.id),
      content_type: 'product',
      contents: list.map((i) => ({ id: i.id, quantity: i.quantity || 1 })),
      num_items: list.reduce((s, i) => s + (i.quantity || 1), 0),
      value,
      currency: 'NGN',
    });
  }
  if (activeGaId && window.gtag) {
    window.gtag('event', 'begin_checkout', {
      currency: 'NGN',
      value,
      items: list.map((i) => toGaItem({ ...i, quantity: i.quantity || 1 })),
    });
  }
}

export function trackConfirmedPurchase(order: {
  orderNumber: string;
  paymentStatus: string;
  totalNgn: number;
  items?: { productId?: string | null; name: string; unitPriceNgn: number; quantity: number }[];
}): void {
  if (!order || order.paymentStatus !== 'paid' || !order.orderNumber) return;
  if (!activePixelId && !activeGaId) return;
  if (firedPurchaseOrders.has(order.orderNumber)) return;
  try {
    const key = `rel_trk_purchase_${order.orderNumber}`;
    if (sessionStorage.getItem(key)) {
      firedPurchaseOrders.add(order.orderNumber);
      return;
    }
    sessionStorage.setItem(key, '1');
  } catch (_) {
    // sessionStorage unavailable — in-memory Set still dedupes this page session.
  }
  firedPurchaseOrders.add(order.orderNumber);

  const value = Number(order.totalNgn) || 0;
  const items = order.items || [];
  const ids = items.map((it) => it.productId || it.name).filter(Boolean);

  if (activePixelId && window.fbq) {
    window.fbq(
      'track',
      'Purchase',
      { content_ids: ids, content_type: 'product', value, currency: 'NGN' },
      { eventID: order.orderNumber } as unknown
    );
  }
  if (activeGaId && window.gtag) {
    window.gtag('event', 'purchase', {
      transaction_id: order.orderNumber,
      currency: 'NGN',
      value,
      items: items.map((it) => ({
        item_id: it.productId || it.name,
        item_name: it.name,
        price: Number(it.unitPriceNgn) || 0,
        quantity: it.quantity || 1,
      })),
    });
  }
}
