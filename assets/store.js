/* Shared storefront, checkout and admin data layer. */
(() => {
  const base = window.REL_CONFIG || {};
  const STORAGE = {
    config: "rel-preview-config",
    products: "rel-preview-products",
    cart: "rel-cart",
    wishlist: "rel-wishlist",
    orders: "rel-preview-orders",
    session: "rel-admin-session"
  };

  const clone = value => JSON.parse(JSON.stringify(value));
  const read = (key, fallback) => { try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : clone(fallback); } catch (_) { return clone(fallback); } };
  const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch (_) {} };
  const merge = (a, b) => {
    if (!b || typeof b !== "object" || Array.isArray(b)) return b ?? a;
    const output = { ...(a || {}) };
    Object.keys(b).forEach(key => { output[key] = (b[key] && typeof b[key] === "object" && !Array.isArray(b[key])) ? merge(output[key] || {}, b[key]) : b[key]; });
    return output;
  };
  const uid = () => (crypto?.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`);
  const escapeHtml = value => String(value ?? "").replace(/[&<>'"]/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" }[character]));
  const plain = value => String(value ?? "").replace(/<[^>]*>/g, "").trim();

  const emptyConfig = {
    siteUrl: "",
    brand: { name: "Ramat Essence Luxe", tagline: "Discover your signature. Define your presence." },
    contact: { email: "", whatsapp: "" },
    social: { instagram: "", facebook: "", tiktok: "" },
    payments: { currency: "NGN", paystackPublicKey: "", bankName: "", accountName: "", accountNumber: "" },
    delivery: { zones: [] },
    seo: { title: "Ramat Essence Luxe | Luxury fragrance store", description: "Original branded perfumes delivered across supported locations in Nigeria.", keywords: "original perfumes Nigeria, luxury fragrance store, perfume delivery Nigeria" },
    analytics: { ga4MeasurementId: "", googleAdsId: "", googleAdsConversionLabel: "", googleSearchConsoleVerification: "", merchantCenterId: "" },
    returnPolicy: ""
  };

  let config = merge(merge(emptyConfig, base), read(STORAGE.config, {}));
  let products = read(STORAGE.products, []);
  let cart = read(STORAGE.cart, []);
  let wishlist = read(STORAGE.wishlist, []);
  let session = read(STORAGE.session, null);

  const getConfig = () => clone(config);
  const setConfig = next => { config = merge(config, next); write(STORAGE.config, config); return getConfig(); };
  const isSupabaseConfigured = () => Boolean(config.supabaseUrl && config.supabaseAnonKey);
  const functionsBase = () => config.supabaseFunctionsUrl || (config.supabaseUrl ? `${config.supabaseUrl.replace(/\/$/, "")}/functions/v1` : "");
  const apiHeaders = (includeAuth = false) => {
    const headers = { apikey: config.supabaseAnonKey || "", "Content-Type": "application/json" };
    if (includeAuth && session?.access_token) headers.Authorization = `Bearer ${session.access_token}`;
    return headers;
  };

  async function rest(path, options = {}) {
    if (!isSupabaseConfigured()) throw new Error("Supabase is not configured.");
    const controller = new AbortController(); const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const response = await fetch(`${config.supabaseUrl.replace(/\/$/, "")}/rest/v1/${path}`, { ...options, signal: controller.signal, headers: { ...apiHeaders(Boolean(options.auth)), ...(options.headers || {}) } });
      if (!response.ok) throw new Error(await response.text() || `Supabase request failed (${response.status}).`);
      return response.status === 204 ? null : response.json();
    } finally { clearTimeout(timeout); }
  }

  async function functionCall(name, body, includeAuth = false) {
    const root = functionsBase();
    if (!root) throw new Error("Supabase Functions are not configured.");
    const response = await fetch(`${root.replace(/\/$/, "")}/${name}`, { method: "POST", headers: { ...apiHeaders(includeAuth), ...(includeAuth && session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}) }, body: JSON.stringify(body || {}) });
    const text = await response.text();
    let data; try { data = text ? JSON.parse(text) : {}; } catch (_) { data = { message: text }; }
    if (!response.ok) throw new Error(data.error || data.message || "Request could not be completed.");
    return data;
  }

  async function loadPublicConfig() {
    if (!isSupabaseConfigured()) return getConfig();
    try {
      const rows = await rest("store_settings?select=key,value,is_public&is_public=eq.true");
      const remote = {};
      rows.forEach(row => { if (row.key && row.value) remote[row.key] = row.value; });
      config = merge(config, remote);
    } catch (error) { console.warn("Public settings unavailable; using local config.", error); }
    return getConfig();
  }

  async function loadProducts({ admin = false } = {}) {
    if (!isSupabaseConfigured()) return clone(products);
    try {
      const query = admin ? "products?select=*&order=created_at.desc" : "products?select=*&active=eq.true&order=featured.desc,created_at.desc";
      products = await rest(query, { auth: admin });
      return clone(products);
    } catch (error) { console.warn("Products unavailable; using local preview catalog.", error); return clone(products); }
  }

  async function saveProduct(product) {
    const normalized = { ...product, id: product.id || uid(), slug: product.slug || plain(product.name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") };
    if (!isSupabaseConfigured()) {
      products = [normalized, ...products.filter(item => item.id !== normalized.id)];
      write(STORAGE.products, products);
      return normalized;
    }
    const result = await rest("products", { method: "POST", auth: true, headers: { Prefer: "resolution=merge-duplicates,return=representation" }, body: JSON.stringify(normalized) });
    products = [result[0], ...products.filter(item => item.id !== normalized.id)];
    return result[0];
  }

  async function deleteProduct(id) {
    if (!isSupabaseConfigured()) { products = products.filter(product => product.id !== id); write(STORAGE.products, products); return; }
    await rest(`products?id=eq.${encodeURIComponent(id)}`, { method: "DELETE", auth: true });
    products = products.filter(product => product.id !== id);
  }

  async function saveConfig(next) {
    setConfig(next);
    if (!isSupabaseConfigured()) return getConfig();
    const publicKeys = ["siteUrl", "brand", "contact", "social", "payments", "delivery", "seo", "analytics", "returnPolicy"];
    const rows = publicKeys.map(key => ({ key, value: config[key] || {}, is_public: true, updated_at: new Date().toISOString() }));
    await rest("store_settings", { method: "POST", auth: true, headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify(rows) });
    return getConfig();
  }

  async function uploadFile(file, path, bucket = "product-images") {
    if (!isSupabaseConfigured() || !session?.access_token) throw new Error("Sign in to Supabase before uploading files.");
    const response = await fetch(`${config.supabaseUrl.replace(/\/$/, "")}/storage/v1/object/${bucket}/${path}`, { method: "POST", headers: { apikey: config.supabaseAnonKey, Authorization: `Bearer ${session.access_token}`, "Content-Type": file.type || "application/octet-stream", "x-upsert": "true" }, body: file });
    if (!response.ok) throw new Error(await response.text() || "Image upload failed.");
    return `${config.supabaseUrl.replace(/\/$/, "")}/storage/v1/object/public/${bucket}/${path}`;
  }

  async function loadOrders() {
    if (!isSupabaseConfigured()) return read(STORAGE.orders, []);
    return rest("orders?select=*,order_items(*)&order=created_at.desc", { auth: true });
  }
  async function updateOrder(id, patch) {
    if (!isSupabaseConfigured()) { const orders = read(STORAGE.orders, []); const index = orders.findIndex(order => order.id === id); if (index >= 0) { orders[index] = { ...orders[index], ...patch, updated_at: new Date().toISOString() }; write(STORAGE.orders, orders); } return; }
    await rest(`orders?id=eq.${encodeURIComponent(id)}`, { method: "PATCH", auth: true, headers: { Prefer: "return=minimal" }, body: JSON.stringify(patch) });
  }
  async function verifyBankTransfer(payload) { return functionCall("verify-bank-transfer", payload, true); }
  async function refundPaystack(payload) { return functionCall("paystack-refund", payload, true); }

  const getProduct = idOrSlug => products.find(product => product.id === idOrSlug || product.slug === idOrSlug);
  const amountInNaira = product => Number(product.price_kobo ?? product.price ?? 0) / (product.price_kobo != null ? 100 : 1);
  const formatNaira = (value, { minor = false } = {}) => {
    const amount = minor ? Number(value || 0) / 100 : Number(value || 0);
    return new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 }).format(amount);
  };

  const getCart = () => clone(cart);
  const cartCount = () => cart.reduce((total, item) => total + Number(item.quantity || 1), 0);
  const cartSubtotal = () => cart.reduce((total, item) => total + Number(item.price_kobo || 0) * Number(item.quantity || 1), 0);
  const addToCart = (product, quantity = 1) => {
    const existing = cart.find(item => item.product_id === product.id);
    if (existing) existing.quantity += quantity;
    else cart.push({ product_id: product.id, slug: product.slug, name: product.name, brand: product.brand, size_ml: product.size_ml, price_kobo: product.price_kobo, image_url: product.image_url, quantity });
    write(STORAGE.cart, cart); return getCart();
  };
  const updateCartItem = (productId, quantity) => { const item = cart.find(entry => entry.product_id === productId); if (item) item.quantity = Math.max(0, Number(quantity) || 0); cart = cart.filter(entry => entry.quantity > 0); write(STORAGE.cart, cart); return getCart(); };
  const removeFromCart = productId => updateCartItem(productId, 0);
  const clearCart = () => { cart = []; write(STORAGE.cart, cart); };
  const getWishlist = () => clone(wishlist);
  const isWishlisted = productId => wishlist.includes(productId);
  const toggleWishlist = productId => { wishlist = wishlist.includes(productId) ? wishlist.filter(id => id !== productId) : [...wishlist, productId]; write(STORAGE.wishlist, wishlist); return isWishlisted(productId); };

  async function login(email, password) {
    if (!isSupabaseConfigured()) throw new Error("Connect Supabase Auth to enable sign-in.");
    const response = await fetch(`${config.supabaseUrl.replace(/\/$/, "")}/auth/v1/token?grant_type=password`, { method: "POST", headers: apiHeaders(), body: JSON.stringify({ email, password }) });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error_description || data.msg || "Sign-in failed.");
    session = data; write(STORAGE.session, session); return session;
  }
  async function signUp(email, password) {
    if (!isSupabaseConfigured()) throw new Error("Connect Supabase Auth to enable customer accounts.");
    const response = await fetch(`${config.supabaseUrl.replace(/\/$/, "")}/auth/v1/signup`, { method: "POST", headers: apiHeaders(), body: JSON.stringify({ email, password }) });
    const data = await response.json();
    if (!response.ok) throw new Error(data.msg || data.error_description || "Account creation failed.");
    if (data.access_token) { session = data; write(STORAGE.session, session); }
    return data;
  }
  async function loadCustomerOrders() {
    if (!session?.access_token) return [];
    if (!isSupabaseConfigured()) return read(STORAGE.orders, []).filter(order => order.customer_email === session.user?.email);
    return functionCall("customer-orders", {}, true);
  }
  const logout = () => { session = null; write(STORAGE.session, null); };
  const isAdminAuthenticated = () => Boolean(session?.access_token && session?.user?.app_metadata?.role === "admin");
  const isCustomerAuthenticated = () => Boolean(session?.access_token);

  async function createOrder(payload) {
    if (isSupabaseConfigured()) return functionCall("create-order", payload);
    const order = { id: uid(), order_number: `REL-PREVIEW-${Date.now().toString().slice(-6)}`, status: "pending", payment_status: "unconfigured", created_at: new Date().toISOString(), ...payload };
    const orders = read(STORAGE.orders, []); orders.unshift(order); write(STORAGE.orders, orders); return order;
  }
  async function initializePaystack(payload) { return functionCall("paystack-initialize", payload); }
  async function verifyPaystack(reference) { return functionCall("paystack-verify", { reference }); }
  async function submitBankEvidence(payload) { return functionCall("bank-transfer-evidence", payload); }

  function track(event, params = {}) {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ event, ...params });
    const id = config.analytics?.ga4MeasurementId;
    if (id && !window.__relGtagLoaded) {
      window.__relGtagLoaded = true;
      const script = document.createElement("script"); script.async = true; script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`; document.head.appendChild(script);
      window.gtag = function(){ window.dataLayer.push(arguments); }; window.gtag("js", new Date()); window.gtag("config", id);
      if (config.analytics.googleAdsId) window.gtag("config", config.analytics.googleAdsId);
    }
    if (window.gtag) {
      window.gtag("event", event, params);
      if (config.analytics?.googleAdsId && config.analytics?.googleAdsConversionLabel && ["purchase", "begin_checkout", "add_to_cart"].includes(event)) window.gtag("event", "conversion", { send_to: `${config.analytics.googleAdsId}/${config.analytics.googleAdsConversionLabel}`, value: params.value, currency: params.currency || "NGN" });
    }
  }

  window.REL = { STORAGE, escapeHtml, plain, getConfig, setConfig, saveConfig, isSupabaseConfigured, loadPublicConfig, loadProducts, saveProduct, deleteProduct, uploadFile, loadOrders, updateOrder, verifyBankTransfer, refundPaystack, getProduct, amountInNaira, formatNaira, getCart, cartCount, cartSubtotal, addToCart, updateCartItem, removeFromCart, clearCart, getWishlist, isWishlisted, toggleWishlist, login, signUp, loadCustomerOrders, logout, isAdminAuthenticated, isCustomerAuthenticated, createOrder, initializePaystack, verifyPaystack, submitBankEvidence, track, functionsBase };
})();
