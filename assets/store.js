/* Shared storefront data layer. Production persistence is provided by the Render API and PostgreSQL. */
(() => {
  const base = window.REL_CONFIG || {};
  const STORAGE = { config: 'rel-preview-config', products: 'rel-preview-products', cart: 'rel-cart', wishlist: 'rel-wishlist', orders: 'rel-preview-orders', session: 'rel-render-session' };
  const clone = value => JSON.parse(JSON.stringify(value));
  const read = (key, fallback) => { try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : clone(fallback); } catch (_) { return clone(fallback); } };
  const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch (_) {} };
  const merge = (a, b) => { if (!b || typeof b !== 'object' || Array.isArray(b)) return b ?? a; const output = { ...(a || {}) }; Object.keys(b).forEach(key => { output[key] = b[key] && typeof b[key] === 'object' && !Array.isArray(b[key]) ? merge(output[key] || {}, b[key]) : b[key]; }); return output; };
  const uid = () => (crypto?.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`);
  const escapeHtml = value => String(value ?? '').replace(/[&<>'"]/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[character]));
  const plain = value => String(value ?? '').replace(/<[^>]*>/g, '').trim();
  const emptyConfig = { siteUrl: '', backendUrl: '', brand: { name: 'Ramat Essence Luxe', tagline: 'Discover your signature. Define your presence.' }, contact: { email: 'ramatluxeessence44@gmail.com', secondaryEmail: 'Kadriramat44@gmail.com', whatsapp: '09066197997' }, social: { instagram: '', facebook: '', tiktok: 'https://www.tiktok.com/@ramatessenceluxe?_r=1&_t=ZS-9CJ69UiLa0C' }, payments: { currency: 'NGN', paystackPublicKey: '', bankName: '', accountName: '', accountNumber: '' }, delivery: { zones: [] }, seo: { title: 'Ramat Essence Luxe | Luxury fragrance store', description: 'Original branded perfumes delivered across supported locations in Nigeria.', keywords: 'original perfumes Nigeria, luxury fragrance store, perfume delivery Nigeria' }, analytics: { ga4MeasurementId: '', googleAdsId: '', googleAdsConversionLabel: '', googleSearchConsoleVerification: '', merchantCenterId: '' }, returnPolicy: '' };

  let config = merge(merge(emptyConfig, base), read(STORAGE.config, {}));
  let products = read(STORAGE.products, []);
  let cart = read(STORAGE.cart, []);
  let wishlist = read(STORAGE.wishlist, []);
  let session = read(STORAGE.session, null);
  let backendReady = false;
  let publicConfigPromise = null;

  const backendBase = () => String(config.backendUrl || '/api').replace(/\/$/, '');
  const apiFetch = async (path, options = {}) => {
    const headers = { ...(options.headers || {}) };
    const isForm = typeof FormData !== 'undefined' && options.body instanceof FormData;
    if (!isForm && options.body != null) headers['Content-Type'] = headers['Content-Type'] || 'application/json';
    if (session?.access_token) headers.Authorization = `Bearer ${session.access_token}`;
    const response = await fetch(`${backendBase()}${path}`, { ...options, headers });
    const text = await response.text();
    let data = {}; try { data = text ? JSON.parse(text) : {}; } catch (_) { data = { message: text }; }
    if (!response.ok) throw new Error(data.error || data.message || `Render API request failed (${response.status}).`);
    return data;
  };

  async function loadPublicConfig() {
    if (publicConfigPromise) return publicConfigPromise;
    publicConfigPromise = (async () => {
      try {
        const remote = await apiFetch('/config');
        config = merge(config, remote);
        backendReady = remote.databaseReady !== false;
      } catch (_) {
        backendReady = false;
      }
      return getConfig();
    })();
    return publicConfigPromise;
  }

  const getConfig = () => clone(config);
  const setConfig = next => { config = merge(config, next); write(STORAGE.config, config); return getConfig(); };
  const isBackendConfigured = () => backendReady;

  async function loadProducts({ admin = false } = {}) {
    if (!backendReady) return clone(products);
    try { products = await apiFetch(`/products${admin ? '?admin=1' : ''}`); return clone(products); } catch (error) { console.warn('Render catalogue unavailable; using local preview catalog.', error); return clone(products); }
  }

  async function saveProduct(product) {
    const normalized = { ...product, id: product.id || uid(), slug: product.slug || plain(product.name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') };
    if (!backendReady) { products = [normalized, ...products.filter(item => item.id !== normalized.id)]; write(STORAGE.products, products); return normalized; }
    const saved = await apiFetch('/admin/products', { method: 'POST', body: JSON.stringify(normalized) });
    products = [saved, ...products.filter(item => item.id !== saved.id)]; return saved;
  }

  async function deleteProduct(id) {
    if (!backendReady) { products = products.filter(product => product.id !== id); write(STORAGE.products, products); return; }
    await apiFetch(`/admin/products/${encodeURIComponent(id)}`, { method: 'DELETE' });
    products = products.filter(product => product.id !== id);
  }

  async function saveConfig(next) {
    setConfig(next);
    if (!backendReady) return getConfig();
    const saved = await apiFetch('/admin/settings', { method: 'PUT', body: JSON.stringify(next) });
    config = merge(config, saved); write(STORAGE.config, config); return getConfig();
  }

  function readFileAsDataUrl(file) {
    return new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = () => reject(new Error('The selected file could not be read.')); reader.readAsDataURL(file); });
  }
  async function uploadFile(file) {
    if (!file) throw new Error('Choose a file first.');
    if (file.size > 2 * 1024 * 1024) throw new Error('Product images must be 2 MB or smaller. Use an optimized HTTPS image URL for larger originals.');
    // Small admin preview images are persisted as data URLs in PostgreSQL; HTTPS URLs remain preferred for production catalogue media.
    return readFileAsDataUrl(file);
  }

  async function loadOrders() {
    if (!backendReady) return read(STORAGE.orders, []);
    return apiFetch('/admin/orders');
  }
  async function updateOrder(id, patch) {
    if (!backendReady) { const orders = read(STORAGE.orders, []); const index = orders.findIndex(order => order.id === id); if (index >= 0) { orders[index] = { ...orders[index], ...patch, updated_at: new Date().toISOString() }; write(STORAGE.orders, orders); } return; }
    return apiFetch(`/admin/orders/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(patch) });
  }
  async function verifyBankTransfer(payload) { if (!backendReady) return updateOrder(payload.order_id, { payment_status: 'paid', order_status: 'processing' }); return apiFetch(`/admin/orders/${encodeURIComponent(payload.order_id)}/verify-bank`, { method: 'POST', body: '{}' }); }
  async function refundPaystack(payload) { if (!backendReady) return updateOrder(payload.order_id, { payment_status: 'refunded', order_status: 'refunded' }); return apiFetch(`/admin/orders/${encodeURIComponent(payload.order_id)}/refund`, { method: 'POST', body: '{}' }); }

  const getProduct = idOrSlug => products.find(product => product.id === idOrSlug || product.slug === idOrSlug);
  const amountInNaira = product => Number(product.price_kobo ?? product.price ?? 0) / (product.price_kobo != null ? 100 : 1);
  const formatNaira = (value, { minor = false } = {}) => { const amount = minor ? Number(value || 0) / 100 : Number(value || 0); return new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 0 }).format(amount); };

  const getCart = () => clone(cart);
  const cartCount = () => cart.reduce((total, item) => total + Number(item.quantity || 1), 0);
  const cartSubtotal = () => cart.reduce((total, item) => total + Number(item.price_kobo || 0) * Number(item.quantity || 1), 0);
  const addToCart = (product, quantity = 1) => { const existing = cart.find(item => item.product_id === product.id); if (existing) existing.quantity += quantity; else cart.push({ product_id: product.id, slug: product.slug, name: product.name, brand: product.brand, size_ml: product.size_ml, price_kobo: product.price_kobo, image_url: product.image_url, quantity }); write(STORAGE.cart, cart); return getCart(); };
  const updateCartItem = (productId, quantity) => { const item = cart.find(entry => entry.product_id === productId); if (item) item.quantity = Math.max(0, Number(quantity) || 0); cart = cart.filter(entry => entry.quantity > 0); write(STORAGE.cart, cart); return getCart(); };
  const removeFromCart = productId => updateCartItem(productId, 0);
  const clearCart = () => { cart = []; write(STORAGE.cart, cart); };
  const getWishlist = () => clone(wishlist);
  const isWishlisted = productId => wishlist.includes(productId);
  const toggleWishlist = productId => { wishlist = wishlist.includes(productId) ? wishlist.filter(id => id !== productId) : [...wishlist, productId]; write(STORAGE.wishlist, wishlist); return isWishlisted(productId); };

  async function login(userEmail, password) {
    if (!backendReady) throw new Error('Connect the Render service and PostgreSQL to enable sign-in.');
    session = await apiFetch('/auth/login', { method: 'POST', body: JSON.stringify({ email: userEmail, password }) }); write(STORAGE.session, session); return session;
  }
  async function signUp(userEmail, password) {
    if (!backendReady) throw new Error('Connect the Render service and PostgreSQL to enable customer accounts.');
    session = await apiFetch('/auth/signup', { method: 'POST', body: JSON.stringify({ email: userEmail, password }) }); write(STORAGE.session, session); return session;
  }
  async function loadCustomerOrders() {
    if (!session?.access_token) return [];
    if (!backendReady) return read(STORAGE.orders, []).filter(order => order.customer_email === session.user?.email);
    return apiFetch('/customer/orders');
  }
  const logout = () => { session = null; write(STORAGE.session, null); };
  const isAdminAuthenticated = () => Boolean(session?.access_token && session?.user?.app_metadata?.role === 'admin');
  const isCustomerAuthenticated = () => Boolean(session?.access_token);

  async function createOrder(payload) {
    if (!backendReady) { const order = { id: uid(), order_number: `REL-PREVIEW-${Date.now().toString().slice(-6)}`, checkout_token: uid(), payment_status: 'unconfigured', order_status: 'pending', created_at: new Date().toISOString(), ...payload }; const orders = read(STORAGE.orders, []); orders.unshift(order); write(STORAGE.orders, orders); return order; }
    return apiFetch('/orders', { method: 'POST', body: JSON.stringify(payload) });
  }
  async function initializePaystack(payload) { if (!backendReady) throw new Error('Connect the Render service before initializing Paystack.'); return apiFetch('/payments/paystack/initialize', { method: 'POST', body: JSON.stringify(payload) }); }
  async function verifyPaystack(reference) { if (!backendReady) throw new Error('Connect the Render service before verifying Paystack.'); return apiFetch('/payments/paystack/verify', { method: 'POST', body: JSON.stringify({ reference }) }); }
  async function submitBankEvidence(payload) { if (!backendReady) throw new Error('Connect the Render service before submitting bank-transfer evidence.'); return apiFetch('/orders/evidence', { method: 'POST', body: JSON.stringify(payload) }); }

  function track(event, params = {}) {
    window.dataLayer = window.dataLayer || []; window.dataLayer.push({ event, ...params });
    const id = config.analytics?.ga4MeasurementId;
    if (id && !window.__relGtagLoaded) { window.__relGtagLoaded = true; const script = document.createElement('script'); script.async = true; script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`; document.head.appendChild(script); window.gtag = function(){ window.dataLayer.push(arguments); }; window.gtag('js', new Date()); window.gtag('config', id); if (config.analytics.googleAdsId) window.gtag('config', config.analytics.googleAdsId); }
    if (window.gtag) { window.gtag('event', event, params); if (config.analytics?.googleAdsId && config.analytics?.googleAdsConversionLabel && ['purchase', 'begin_checkout', 'add_to_cart'].includes(event)) window.gtag('event', 'conversion', { send_to: `${config.analytics.googleAdsId}/${config.analytics.googleAdsConversionLabel}`, value: params.value, currency: params.currency || 'NGN' }); }
  }

  window.REL = { STORAGE, escapeHtml, plain, getConfig, setConfig, saveConfig, isBackendConfigured, loadPublicConfig, loadProducts, saveProduct, deleteProduct, uploadFile, loadOrders, updateOrder, verifyBankTransfer, refundPaystack, getProduct, amountInNaira, formatNaira, getCart, cartCount, cartSubtotal, addToCart, updateCartItem, removeFromCart, clearCart, getWishlist, isWishlisted, toggleWishlist, login, signUp, loadCustomerOrders, logout, isAdminAuthenticated, isCustomerAuthenticated, createOrder, initializePaystack, verifyPaystack, submitBankEvidence, track, functionsBase: backendBase };
})();
