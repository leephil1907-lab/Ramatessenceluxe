import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { apiFetch, readStoreToken, saveStoreToken } from './api';
import type { CartItem, Product, PublicConfig, ResolvedCartItem, User } from './types';
import { DEFAULT_HERO_SLIDES, DEFAULT_REVIEWS_GALLERY, VERIFIED_SOCIAL } from './brandDefaults';
import { trackAddToCart } from './analytics';

const FALLBACK_CONFIG: PublicConfig = {
  currency: 'NGN',
  siteUrl: '',
  brand: {
    name: 'Ramat Essence Luxe',
    tagline: 'Smell Like Luxury. Feel Like Royalty.',
    slogan: 'Evoke the essence of uniqueness',
    heroTitle: 'Smell Like Luxury. Feel Like Royalty.',
    heroSubtitle: 'Rich, long-wearing fragrances that stay with you from morning meetings to evening parties. Delivered across Nigeria.',
    heroSlides: DEFAULT_HERO_SLIDES,
    cacLabel: 'CAC Registered Business',
    cacRegNumber: '8147467',
    cacBusinessName: 'RAMAT_ESSENCE-LUXE',
  },
  contact: {
    email: 'ramatluxeessence44@gmail.com',
    secondaryEmail: '',
    whatsapp: '2349066197997',
    whatsappDigits: '2349066197997',
    whatsappDisplay: '+234 906 619 7997',
    supportHours: 'Monday – Saturday · 9:00 AM – 7:00 PM (WAT)',
  },
  social: { ...VERIFIED_SOCIAL, googleBusiness: '' },
  payments: { currency: 'NGN', paystackPublicKey: '', bankName: '', accountName: '', accountNumber: '' },
  delivery: {
    zones: [
      { id: 'lagos', name: 'Lagos State', feeNgn: 4500, eta: '1–3 business days' },
      { id: 'abuja-southwest', name: 'Abuja & South-West (outside Lagos)', feeNgn: 6500, eta: '2–5 business days' },
      { id: 'other-states', name: 'Other Nigerian States', feeNgn: 7500, eta: '3–7 business days' },
    ],
    freeShippingThresholdNgn: 120000,
    note: 'Delivery fees depend on your destination zone and are shown together with usual delivery times before you place an order.',
  },
  returnPolicy: 'If an item arrives damaged or incorrect, contact us within 3 days with your order number and a clear photo so we can make it right.',
  reviewsGallery: DEFAULT_REVIEWS_GALLERY,
  tracking: { metaPixelId: '', gaMeasurementId: '' },
  seo: { title: 'Ramat Essence Luxe', description: '' },
  integrations: { paystackEnabled: false, bankTransferEnabled: false, whatsappEnabled: true, emailEnabled: false },
  databaseReady: false,
};

const CART_KEY = 'rel_cart_v2';
const WISH_KEY = 'rel_wishlist_v1';

function readJson<T>(key: string, fallback: T): T {
  try {
    const s = localStorage.getItem(key);
    return s ? (JSON.parse(s) as T) : fallback;
  } catch (_) {
    return fallback;
  }
}

interface ToastItem {
  id: number;
  message: string;
  kind: 'success' | 'error' | 'info';
}

export interface StoreContextValue {
  products: Product[];
  productsLoading: boolean;
  productsError: string | null;
  refreshProducts: () => Promise<void>;
  config: PublicConfig;
  configLoading: boolean;
  cart: CartItem[];
  resolvedCart: ResolvedCartItem[];
  cartCount: number;
  cartSubtotal: number;
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  addToCart: (productId: string, size?: string, quantity?: number) => boolean;
  updateCartQty: (productId: string, size: string, quantity: number) => void;
  removeFromCart: (productId: string, size: string) => void;
  clearCart: () => void;
  wishlist: string[];
  toggleWishlist: (productId: string) => void;
  user: User | null;
  authReady: boolean;
  setSession: (token: string, user: User) => void;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  toast: (message: string, kind?: 'success' | 'error' | 'info') => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function useStore(): StoreContextValue {
  const v = useContext(StoreContext);
  if (!v) throw new Error('useStore must be used inside StoreProvider');
  return v;
}

export function usePageMeta(title: string, description?: string) {
  useEffect(() => {
    document.title = title.includes('Ramat Essence') ? title : `${title} — Ramat Essence Luxe`;
    if (description) {
      let meta = document.querySelector('meta[name="description"]');
      if (meta) meta.setAttribute('content', description);
    }
  }, [title, description]);
}

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [products, setProducts] = useState<Product[]>([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [productsError, setProductsError] = useState<string | null>(null);
  const [config, setConfig] = useState<PublicConfig>(FALLBACK_CONFIG);
  const [configLoading, setConfigLoading] = useState(true);

  const [cart, setCart] = useState<CartItem[]>(() => {
    const raw = readJson<CartItem[]>(CART_KEY, []);
    return Array.isArray(raw) ? raw.filter((c) => c && typeof c.productId === 'string' && typeof c.size === 'string' && Number(c.quantity) > 0) : [];
  });
  const [cartOpen, setCartOpen] = useState(false);
  const [wishlist, setWishlist] = useState<string[]>(() => {
    const raw = readJson<string[]>(WISH_KEY, []);
    return Array.isArray(raw) ? raw.filter((x) => typeof x === 'string') : [];
  });
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastIdRef = useRef(1);
  const wishLoadedRef = useRef(false);

  const toast = useCallback((message: string, kind: 'success' | 'error' | 'info' = 'info') => {
    const id = toastIdRef.current++;
    setToasts((prev) => [...prev.slice(-3), { id, message, kind }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, kind === 'error' ? 6000 : 4200);
  }, []);

  useEffect(() => {
    try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch (_) { /* ignore */ }
  }, [cart]);

  useEffect(() => {
    try { localStorage.setItem(WISH_KEY, JSON.stringify(wishlist)); } catch (_) { /* ignore */ }
  }, [wishlist]);

  const refreshProducts = useCallback(async () => {
    setProductsLoading(true);
    setProductsError(null);
    try {
      const list = await apiFetch<Product[]>('/api/products', { timeoutMs: 25000 });
      setProducts(Array.isArray(list) ? list : []);
    } catch (err) {
      setProductsError(err instanceof Error ? err.message : 'Could not load fragrances from the store.');
    } finally {
      setProductsLoading(false);
    }
  }, []);

  const refreshConfig = useCallback(async () => {
    try {
      const cfg = await apiFetch<PublicConfig>('/api/config', { timeoutMs: 20000 });
      if (cfg && typeof cfg === 'object') {
        setConfig((prev) => ({
          ...prev,
          ...cfg,
          brand: { ...prev.brand, ...(cfg.brand || {}) },
          contact: { ...prev.contact, ...(cfg.contact || {}) },
          social: { ...prev.social, ...(cfg.social || {}) },
          payments: { ...prev.payments, ...(cfg.payments || {}) },
          delivery: { ...prev.delivery, ...(cfg.delivery || {}), zones: cfg.delivery?.zones || prev.delivery.zones },
          integrations: { ...prev.integrations, ...(cfg.integrations || {}) },
          tracking: { ...prev.tracking, ...(cfg.tracking || {}) },
          seo: { ...prev.seo, ...(cfg.seo || {}) },
        }));
      }
    } catch (_) {
      // Keep defaults; UI badges indicate connectivity via products fetching.
    } finally {
      setConfigLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshProducts();
    refreshConfig();
  }, [refreshProducts, refreshConfig]);

  const refreshUser = useCallback(async () => {
    const token = readStoreToken();
    if (!token) {
      setUser(null);
      setAuthReady(true);
      return;
    }
    try {
      const res = await apiFetch<{ user: User }>('/api/auth/me', { token });
      setUser(res.user);
      try {
        const w = await apiFetch<{ productIds: string[] }>('/api/account/wishlist', { token });
        if (Array.isArray(w.productIds) && wishLoadedRef.current) {
          setWishlist((prev) => Array.from(new Set([...prev, ...w.productIds])));
        }
      } catch (_) { /* wishlist optional */ }
      wishLoadedRef.current = true;
    } catch (_) {
      saveStoreToken('');
      setUser(null);
    } finally {
      setAuthReady(true);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  useEffect(() => {
    if (!user || !authReady) return;
    const t = readStoreToken();
    if (!t) return;
    apiFetch('/api/account/wishlist', { method: 'PUT', body: { productIds: wishlist }, token: t }).catch(() => {});
  }, [user, authReady, wishlist]);

  const setSession = useCallback((token: string, u: User) => {
    saveStoreToken(token);
    setUser(u);
    wishLoadedRef.current = true;
  }, []);

  const logout = useCallback(async () => {
    try { await apiFetch('/api/auth/logout', { method: 'POST', body: {} }); } catch (_) { /* ignore */ }
    saveStoreToken('');
    setUser(null);
  }, []);

  const resolvedCart = useMemo<ResolvedCartItem[]>(() => {
    if (!products.length || !cart.length) return [];
    const out: ResolvedCartItem[] = [];
    for (const item of cart) {
      const product = products.find((p) => p.id === item.productId);
      if (!product || !product.active) continue;
      const variant =
        product.variants.find((v) => v.size.toLowerCase() === item.size.toLowerCase()) ||
        product.defaultVariant ||
        product.variants[0];
      if (!variant) continue;
      const qty = Math.max(1, Math.min(Math.round(item.quantity), 99));
      out.push({
        product,
        size: variant.size,
        quantity: qty,
        variant,
        unitPriceNgn: variant.priceNgn,
        lineTotalNgn: variant.priceNgn * qty,
        maxStock: Math.max(0, variant.stock),
      });
    }
    return out;
  }, [cart, products]);

  const cartCount = useMemo(() => cart.reduce((s, c) => s + c.quantity, 0), [cart]);
  const cartSubtotal = useMemo(() => resolvedCart.reduce((s, r) => s + r.lineTotalNgn, 0), [resolvedCart]);

  const addToCart = useCallback((productId: string, size?: string, quantity = 1): boolean => {
    const product = products.find((p) => p.id === productId || p.slug === productId);
    if (!product) {
      toast('That fragrance is currently unavailable on the storefront.', 'error');
      return false;
    }
    const variant =
      product.variants.find((v) => v.size.toLowerCase() === String(size || product.defaultSize).toLowerCase()) ||
      product.defaultVariant ||
      product.variants[0];
    if (!variant) return false;
    if (variant.stock <= 0) {
      toast(`${product.name} (${variant.size}) is currently out of stock.`, 'error');
      return false;
    }
    const addQty = Math.max(1, Math.round(Number(quantity) || 1));
    setCart((prev) => {
      const existing = prev.find((c) => c.productId === product.id && c.size.toLowerCase() === variant.size.toLowerCase());
      if (existing) {
        const nextQty = Math.min(variant.stock, existing.quantity + addQty);
        return prev.map((c) => (c.productId === product.id && c.size.toLowerCase() === variant.size.toLowerCase() ? { ...c, quantity: nextQty } : c));
      }
      return [...prev, { productId: product.id, size: variant.size, quantity: Math.min(variant.stock, addQty) }];
    });
    setCartOpen(true);
    trackAddToCart({
      id: product.id,
      name: product.name,
      category: product.category,
      priceNgn: variant.priceNgn,
      quantity: addQty,
    });
    toast(`${product.name}${variant.size && !product.name.toLowerCase().includes(variant.size.toLowerCase()) ? ` (${variant.size})` : ''} added to your bag.`, 'success');
    return true;
  }, [products, toast]);

  const updateCartQty = useCallback((productId: string, size: string, quantity: number) => {
    const product = products.find((p) => p.id === productId);
    const variant = product?.variants.find((v) => v.size.toLowerCase() === size.toLowerCase());
    if (!variant) return;
    if (quantity <= 0) {
      setCart((prev) => prev.filter((c) => !(c.productId === productId && c.size.toLowerCase() === size.toLowerCase())));
      return;
    }
    const clamped = Math.max(1, Math.min(Math.round(quantity), Math.max(1, variant.stock), 99));
    setCart((prev) => prev.map((c) => (c.productId === productId && c.size.toLowerCase() === size.toLowerCase() ? { ...c, size: variant.size, quantity: clamped } : c)));
  }, [products]);

  const removeFromCart = useCallback((productId: string, size: string) => {
    setCart((prev) => prev.filter((c) => !(c.productId === productId && c.size.toLowerCase() === size.toLowerCase())));
  }, []);

  const clearCart = useCallback(() => setCart([]), []);

  const toggleWishlist = useCallback((productId: string) => {
    setWishlist((prev) => {
      const exists = prev.includes(productId);
      toast(exists ? 'Removed from your saved scents.' : 'Saved to your wishlist.', 'info');
      return exists ? prev.filter((id) => id !== productId) : [...prev, productId];
    });
  }, [toast]);

  const value = useMemo<StoreContextValue>(() => ({
    products,
    productsLoading,
    productsError,
    refreshProducts,
    config,
    configLoading,
    cart,
    resolvedCart,
    cartCount,
    cartSubtotal,
    cartOpen,
    setCartOpen,
    addToCart,
    updateCartQty,
    removeFromCart,
    clearCart,
    wishlist,
    toggleWishlist,
    user,
    authReady,
    setSession,
    logout,
    refreshUser,
    toast,
  }), [
    products, productsLoading, productsError, refreshProducts, config, configLoading, cart, resolvedCart,
    cartCount, cartSubtotal, cartOpen, addToCart, updateCartQty, removeFromCart, clearCart, wishlist,
    toggleWishlist, user, authReady, setSession, logout, refreshUser, toast,
  ]);

  return (
    <StoreContext.Provider value={value}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed top-24 right-4 z-[120] flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto rounded-xl border px-4 py-3 text-xs font-semibold leading-relaxed shadow-xl ${
              t.kind === 'error'
                ? 'border-red-200 bg-[#fff7f7] text-red-900'
                : t.kind === 'success'
                  ? 'border-[#e5c05a] bg-[#fff8de] text-ink'
                  : 'border-[#ecd48c] bg-white text-ink'
            }`}
          >
            {t.message}
          </div>
        ))}
      </div>
    </StoreContext.Provider>
  );
};
